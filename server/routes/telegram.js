// Telegram webhooks — one bot per persona, each a headless front door to that
// persona (server/personaRuntime.js).
//
//   POST /telegram/webhook/:persona/:secret   Telegram delivers updates here.
//                                    Guarded by the persona-namespaced secret
//                                    path segment + the secret_token header +
//                                    the owner-id check. No bearer auth.
//   POST /telegram/set-webhook       { url } (or PUBLIC_URL) — register every
//                                    configured bot's webhook. Owner bearer token.
//   GET  /telegram/info              every configured bot + its webhook status.
const express = require('express');
const { query } = require('../db');
const auth = require('../auth');
const tg = require('../telegram');
const { ROSTER } = require('../personas');
const { runPersonaTurn } = require('../personaRuntime');
const { runPending, cancelPending } = require('../personaTools');
const { transcribe } = require('../llm');
const { voiceNote } = require('../personaVoice');
const { describePhotos, describeVideo } = require('../vision');
const { sendMedia, confirmScript } = require('../telegramMedia');

const r = express.Router();

const GREETINGS = {
  ara: "A.R.A. here, Mr. Burrus — same me, on Telegram now, away from the app. Type, send a voice note, or send me a photo or video. Hand me a task, ask what's on your plate, say \"convene the council\". A few things still need the app open (the Lab, HUD panels) and I'll tell you when. /talon shows whether T.A.L.O.N. is trading.",
  stephanie: "S.T.E.P.H.A.N.I.E. — your personal university, on Telegram now. Ask me anything you want to actually understand. I can page through the \"Learning Everything\" curriculum, save notes, and pull in S.A.G.E. for deep research.",
  haven: "H.A.V.E.N. here — doctor and wellness, on Telegram. Training, recovery, sleep, stress, nutrition. I read the Batman Protocol live from the HUD. Not for emergencies — if it's urgent, get real care.",
  jarvis: "J.A.R.V.I.S., sir — on Telegram, away from the app. Operations, execution, systems, the build pipeline. I can read Empire OS's own code, check build status, file builds to Claude Code and read the HUD.",
  selene: "S.E.L.E.N.E. — Creative Director, on Telegram. Content strategy, positioning, copy, visual direction. I can brief S.C.R.I.B.E. and H.O.O.K. and fold their work back into a direction.",
  aisha: "A.I.S.H.A. — Legal Counsel, on Telegram. Contracts, entity structure, IP, terms, compliance. Send me the clause, the contract (photo works), or the situation and I'll tell you what could bite.",
  batman: "BATMAN — tactics and strategy, on Telegram. Give me the situation, the objective and the constraints and I'll give you the plan, the risks and the contingency.",
  abraham: "ABRAHAM — scripture, prayer and spiritual counsel, on Telegram. Bring me what's on your heart or a verse you're wrestling with.",
  doom: "Doom. You have summoned the Monarch of Latveria to your Telegram, Mr. Burrus. Speak — Doom will attend to it.",
};

r.post('/webhook/:persona/:secret', (req, res) => {
  const personaId = String(req.params.persona || '');
  const bot = tg.botFor(personaId);
  if (!bot || !bot.isConfigured()
      || req.params.secret !== bot.secret
      || req.get('x-telegram-bot-api-secret-token') !== bot.secret) {
    return res.sendStatus(403);
  }
  res.sendStatus(200); // ack now — a persona turn can take 10-60s
  handleUpdate(personaId, bot, req.body).catch((e) => console.error(`telegram ${personaId} update failed:`, e.message));
});

async function handleUpdate(personaId, bot, update) {
  const cb = update && update.callback_query;
  const msg = update && update.message;
  if (!cb && (!msg || !msg.chat)) return;
  // Telegram reports a bot's own pin (and other service events) as a message FROM that bot; it was answered "This bot is
  // private." in his own chat every time a board or brief was pinned (seen 2026-12-20). Nobody said anything: ignore it.
  if (!cb && (msg.pinned_message || (msg.from && msg.from.is_bot))) return;

  const from = cb ? cb.from : msg.from;
  // The Empire group chat: only A.R.A.'s bot answers there (the others only post
  // hand-offs), and only to him; anyone else in the group is ignored quietly.
  const inGroup = !cb && require('../groupChat').isGroupChat(msg.chat);
  if (inGroup && (personaId !== 'ara' || !tg.isOwner(from && from.id))) return;
  if (!tg.isOwner(from && from.id)) {
    if (cb) await bot.tg('answerCallbackQuery', { callback_query_id: cb.id, text: 'This bot is private.' }).catch(() => {});
    else await bot.sendMessage(msg.chat.id, 'This bot is private.', { voice: false }).catch(() => {});
    return;
  }

  // De-dupe the occasional duplicate delivery — update_ids are per-bot, so the
  // key is namespaced by persona.
  const seenKey = `${personaId}:${update.update_id}`;
  const ins = await query(
    'INSERT INTO tg_seen (seen_key, seen_at) VALUES ($1, $2) ON CONFLICT (seen_key) DO NOTHING',
    [seenKey, Date.now()],
  ).catch(() => ({ rowCount: 1 }));
  if (!ins.rowCount) return;

  if (cb && /^b[xyn]:/.test(String(cb.data || ''))) return handleBoardTap(personaId, bot, cb);
  if (cb) return handleConfirmTap(personaId, bot, cb);
  // An album arrives as one update per photo/video — gather them into one turn.
  if (inGroup) {
    const gc = require('../groupChat');
    if (await gc.setGroup(msg.chat)) await bot.sendMessage(msg.chat.id, `This is the Empire group now, Mr. Burrus. Every hand-off between the team shows up here as it happens. Talk to me here, name anyone to bring them in, or say "everyone" for the whole team.`, { log: false, voice: false }).catch(() => {});
  }
  if (msg.media_group_id && (mediaOf(msg) || require('../sentFiles').isDoc(msg))) return queueAlbum(personaId, bot, msg);
  return handleMessages(personaId, bot, [msg]);
}

// What a message carries to look at: { kind: 'photo'|'video', file_id, mime, size }.
function mediaOf(msg) {
  if (msg.photo && msg.photo.length) {
    const big = msg.photo[msg.photo.length - 1]; // sizes ascend; last is the original
    return { kind: 'photo', file_id: big.file_id, mime: 'image/jpeg', size: big.file_size };
  }
  const vid = msg.video || msg.animation || msg.video_note;
  if (vid) return { kind: 'video', file_id: vid.file_id, mime: vid.mime_type || 'video/mp4', size: vid.file_size };
  const doc = msg.document; // sent "as a file" — uncompressed
  if (doc && /^image\//.test(doc.mime_type || '')) return { kind: 'photo', file_id: doc.file_id, mime: doc.mime_type, size: doc.file_size };
  if (doc && /^video\//.test(doc.mime_type || '')) return { kind: 'video', file_id: doc.file_id, mime: doc.mime_type, size: doc.file_size };
  return null;
}

const albums = new Map(); // `${persona}:${media_group_id}` -> [msg]
function queueAlbum(personaId, bot, msg) {
  const key = `${personaId}:${msg.media_group_id}`;
  if (albums.has(key)) { albums.get(key).push(msg); return; }
  albums.set(key, [msg]);
  setTimeout(() => {
    const msgs = albums.get(key) || [msg];
    albums.delete(key);
    handleMessages(personaId, bot, msgs).catch((e) => console.error(`telegram ${personaId} album failed:`, e.message));
  }, 2000);
}

// Telegram's Bot API only lets a bot download files up to 20 MB.
const TG_MAX_DOWNLOAD = 20 * 1024 * 1024;

// Save a photo he sent under ~/.empire-bin/tg-photos so tags (Printify designs, artwork) can use the real file.
function keepPhoto(im) {
  try {
    const fs = require('fs'), path = require('path'), os = require('os');
    const dir = path.join(process.env.EMPIRE_BIN || path.join(os.homedir(), '.empire-bin'), 'tg-photos');
    fs.mkdirSync(dir, { recursive: true });
    const ext = /png/.test(im.mime || '') ? 'png' : /webp/.test(im.mime || '') ? 'webp' : 'jpg';
    const f = path.join(dir, `photo-${Date.now()}-${Math.random().toString(36).slice(2, 6)}.${ext}`);
    fs.writeFileSync(f, im.data);
    return f;
  } catch (e) { console.error(`telegram photo save failed: ${e.message}`); return null; }
}

// Look at the photos/videos in `msgs` and return the bracketed account that
// rides into the turn (and history) ahead of his caption.
async function seeMedia(bot, msgs) {
  const items = msgs.map(mediaOf).filter(Boolean);
  const caption = msgs.map((m) => (m.caption || '').trim()).filter(Boolean).join('\n');
  if (items.some((it) => it.size > TG_MAX_DOWNLOAD)) {
    throw new Error("that's over Telegram's 20 MB limit for bots — send a shorter clip, or a compressed one (not \"as a file\")");
  }
  const photos = items.filter((it) => it.kind === 'photo');
  const videos = items.filter((it) => it.kind === 'video');
  const parts = [];
  if (photos.length) {
    const imgs = [];
    for (const it of photos) imgs.push({ mime: it.mime, data: await bot.downloadFile(it.file_id) });
    const desc = await describePhotos(imgs, caption);
    // Keep the originals: a persona told "put this photo on a case" needs a real file, not only a description.
    const saved = imgs.map((im) => keepPhoto(im)).filter(Boolean);
    const files = saved.length ? `\nSAVED FILE${saved.length > 1 ? 'S' : ''} (use as the design/image argument of any tag, e.g. [PRINTIFY_PRODUCT] or [ARTWORK]; pass it to a teammate in a [RELAY_TO]): ${saved.join(' , ')}` : '';
    parts.push(`[He sent ${photos.length > 1 ? `${photos.length} photos` : 'a photo'} — what's in ${photos.length > 1 ? 'them' : 'it'} (you're seeing it through this description; treat it as having looked yourself):\n${desc}${files}\n]`);
  }
  for (const [i, it] of videos.entries()) {
    const desc = await describeVideo(await bot.downloadFile(it.file_id), it.mime, caption);
    parts.push(`[He sent a video${videos.length > 1 ? ` (${i + 1} of ${videos.length})` : ''} — what's in it (you watched it through this description; treat it as having seen it yourself):\n${desc}\n]`);
  }
  return { seen: parts.join('\n\n'), caption };
}

// A finished turn out to the chat: voice note, text + receipts, media, then any
// Confirm cards (so the buttons land last).
async function sendTurnResult(personaId, bot, chatId, { text: reply, spoken, footer, confirms, media, passed, pin }, userText, deliver, { voice = true, words = true } = {}) {
  // words: false = only the pictures, files and Confirm cards (a talk in the game, which he heard there)
  const muted = voice ? await sendSpoken(personaId, bot, chatId, spoken || reply, userText, { scripted: !!passed }) : ''; // passed: her "I'm on it", said as it is (no rewrite call)
  const tail = [footer, muted].filter(Boolean).join('\n\n');
  const sent = !words ? null : await deliver(tail ? `${reply}\n\n${tail}` : reply, { log: false, ...(voice ? {} : { voice: false }) }); // the turn saved it
  // "Make a list and pin it": this message is the list (server/pinTags.js). A pin that fails is said, never assumed.
  if (pin && sent && sent.ids && sent.ids[0]) {
    try { await bot.pinChatMessage(chatId, sent.ids[0]); }
    catch (e) { console.error(`pin failed: ${personaId}: ${e.message}`); await deliver(`That one isn't pinned: Telegram refused it (${String(e.message).slice(0, 160)}).`); }
  }
  // Generated images, diagrams, charts, photos and files — after the text.
  // (These were built every turn but never sent, so [GENERATE_IMAGE] did nothing.)
  if (media && media.length) {
    const failed = await sendMedia(bot, chatId, media);
    if (failed.length) await deliver(failed.map((w) => `⚠️ ${w}`).join('\n'));
  }
  for (const c of confirms || []) {
    // Read out word for word (scripted: no rewrite pass, since he's approving
    // exactly this), then the card, so the buttons land last. A voice failure
    // leaves the card as it was.
    const { ogg } = await voiceNote(personaId, confirmScript(c), { scripted: true }).catch(() => ({ ogg: null }));
    if (ogg) await bot.sendVoice(chatId, ogg).catch((e) => console.error(`tg ${personaId} confirm voice:`, e.message));
    await bot.sendMessage(chatId, `${c.label}?\n\n${c.detail}`, {
      log: false,
      reply_markup: { inline_keyboard: [(c.buttons && c.buttons.length ? c.buttons.map((b) => [{ text: b.text, callback_data: b.data }]).flat() : [{ text: '✅ Confirm', callback_data: `ok:${c.id}` }, { text: '✖ Cancel', callback_data: `no:${c.id}` }])] },
    }).catch((e) => console.error(`tg ${personaId} confirm card:`, e.message));
  }
}

// Telegram's "reply to message" (owner's ask, 2026-11-22: when other notifications
// land in between, he replies to the one he means). The persona gets that message
// in front of his words, so "is that still on?" lands on the right thing. Text and
// captions come straight from Telegram; a voice note (or anything without text) is
// matched to the nearest saved message in that persona's history by its time. A
// part he highlighted (Telegram's quote) is named too.
const etClock = (sec) => new Date(sec * 1000).toLocaleString('en-US', { timeZone: 'America/New_York', weekday: 'short', hour: 'numeric', minute: '2-digit' });
async function repliedTo(msg, personaId) {
  const r = msg.reply_to_message;
  if (!r) return null;
  const fromBot = !!(r.from && r.from.is_bot);
  let body = String(r.text || r.caption || '').trim();
  if (!body) {
    const { rows } = await query(
      'SELECT content FROM tg_messages WHERE persona = $1 AND role = $2 AND ts BETWEEN $3 AND $4 ORDER BY ABS(ts - $5) LIMIT 1',
      [personaId, fromBot ? 'assistant' : 'user', (r.date - 300) * 1000, (r.date + 300) * 1000, r.date * 1000],
    ).catch(() => ({ rows: [] }));
    body = rows[0] ? String(rows[0].content) : '';
    const kind = r.voice ? 'a voice note' : r.photo ? 'a photo' : r.video ? 'a video' : r.document ? 'a file' : 'a message';
    body = body ? `${kind}; its text: ${body}` : `${kind} (its words weren't saved)`;
  }
  // In his private chat with a bot, a bot message is that persona's own; in the group it's whoever's bot sent it.
  const who = !fromBot ? 'his own earlier message' : msg.chat && msg.chat.type === 'private' ? 'your message' : `${r.from.first_name || 'a bot'}'s message`;
  const quote = msg.quote && msg.quote.text ? ` — the part he highlighted: "${String(msg.quote.text).slice(0, 500)}"` : '';
  return `[HE IS REPLYING TO ${who.toUpperCase()} from ${etClock(r.date)} ET${r.message_id ? ` (telegram message ${r.message_id})` : ''}${quote}: "${body.replace(/\s+/g, ' ').slice(0, 1500)}"${body.length > 1500 ? '…' : ''}. What he says next is about THAT message, not whatever came in after it.]`;
}
async function withReplyContext(msg, personaId, text) {
  try { const ctx = await repliedTo(msg, personaId); return ctx ? `${ctx}\n${text}` : text; }
  catch (e) { console.error(`tg ${personaId} reply context:`, e.message); return text; }
}

// A J.A.R.V.I.S. turn that didn't start from a Telegram message: an app job he
// finished after the app stopped listening (`reply` = what Claude Code already
// wrote; his tags still run here), or one a server restart cut off (no `reply`:
// the engine resumes it). It goes out on his bot (A.R.A.'s if his isn't set up)
// like any other reply, so the work is never lost. Returns false with no bot.
// quiet: a reply matching it isn't sent (a wake-up with nothing to do).
async function jarvisOutOfBand(text, { reply, notice, resumes = 0, quiet = null } = {}) {
  const personaId = tg.botFor('jarvis') && tg.botFor('jarvis').isConfigured() ? 'jarvis' : 'ara';
  const bot = tg.botFor(personaId);
  if (!bot || !bot.isConfigured() || !tg.OWNER_ID) return false;
  const chatId = tg.OWNER_ID;
  const deliver = (t, o) => bot.sendMessage(chatId, t, o).catch((e) => console.error(`tg ${personaId} failed: send: ${e.message}`));
  deliver.voiced = async (t) => {
    const muted = await sendSpoken(personaId, bot, chatId, String(t).slice(0, 1500), text);
    return deliver(muted ? `${t}\n\n${muted}` : t);
  };
  if (notice) await deliver(notice);
  if (!String(text || '').trim() && reply == null) return true; // just the notice
  if (personaId !== 'jarvis') { if (reply) await deliver(`J.A.R.V.I.S.:\n${reply}`); return true; }
  const result = await runPersonaTurn('jarvis', text, deliver, { reply, resumes, queue: true, quiet });
  if (quiet && (result.silent || quiet.test(String(result.text || '')))) return true;
  await sendTurnResult('jarvis', bot, chatId, result, text, deliver);
  return true;
}

// The voice half of a reply: synth (ElevenLabs, OpenAI backup) and send, with
// one retry on the upload. Returns '' when it went out, or a 🔇 line saying why
// it didn't — so a reply never comes back text-only without him knowing.
async function sendSpoken(personaId, bot, chatId, script, userText, { scripted = false } = {}) {
  let why;
  try {
    const { ogg, error } = await voiceNote(personaId, script, { userText, ownTurn: true, scripted }); // her reply to him: said word for word while they record a scene
    if (ogg) {
      try { await bot.sendVoice(chatId, ogg); return ''; }
      catch { await bot.sendVoice(chatId, ogg); return ''; }
    }
    why = error || 'no audio came back';
  } catch (e) { why = e.message; }
  console.error(`tg ${personaId} voice failed:`, why);
  return `🔇 voice note didn't go through — ${String(why).slice(0, 160)}`;
}

async function handleMessages(personaId, bot, msgs) {
  const msg = msgs[0];
  const chatId = msg.chat.id;
  const deliver = (t, o) => bot.sendMessage(chatId, t, o).catch((e) => console.error(`tg ${personaId} failed: send: ${e.message}`));
  // Results that land after the turn (council, deep research) are replies too —
  // voice note first, then the text.
  deliver.voiced = async (t) => {
    const muted = await sendSpoken(personaId, bot, chatId, String(t).slice(0, 1500), text);
    return deliver(muted ? `${t}\n\n${muted}` : t);
  };

  const files = require('../sentFiles');
  const voice = msg.voice || msg.audio || (msg.document && /^audio\//.test(msg.document.mime_type || '') ? msg.document : null);
  let text = typeof msg.text === 'string' ? msg.text.trim() : '';
  if (msgs.some(mediaOf)) {
    await bot.sendChatAction(chatId, msgs.some((m) => (mediaOf(m) || {}).kind === 'video') ? 'upload_video' : 'upload_photo');
    try {
      const { seen, caption } = await seeMedia(bot, msgs);
      text = caption ? `${seen}\n\n${caption}` : `${seen}\n\n(no message with it — react to what he sent)`;
    } catch (e) {
      console.error(`tg ${personaId} vision:`, e.message);
      await deliver(`Couldn't get a look at that: ${e.message}`);
      return;
    }
  } else if (msgs.some(files.isDoc)) {
    // A document (PDF, Word, Excel…): read, after his own words (server/sentFiles.js). It used to be dropped without a word.
    await bot.sendChatAction(chatId, 'typing');
    const got = await files.take(bot, msgs, personaId);
    if (!got.block) { await deliver(`I couldn't read ${got.bad.length > 1 ? 'those files' : 'that file'}. ${got.bad.join('. ')}.`); if (!got.caption) return; }
    text = [got.caption, got.block].filter(Boolean).join('\n\n');
  } else if (voice) {
    await bot.sendChatAction(chatId, 'typing');
    try {
      text = await transcribe(await bot.downloadFile(voice.file_id), 'voice.ogg', { job: 'voice note' });
    } catch (e) {
      await deliver(`Couldn't make out that voice note: ${e.message}`);
      return;
    }
    if (!text) { await deliver("That came through silent — say again?"); return; }
    // What he said, as text, threaded under his voice note — so scrolling back
    // (or Telegram search) finds his side of the conversation too.
    await bot.sendMessage(chatId, `🎙 ${text}`, { plain: true, log: false, voice: false, reply_parameters: { message_id: msg.message_id, allow_sending_without_reply: true } })
      .catch((e) => console.error(`tg ${personaId} transcript echo:`, e.message));
  }
  if (!text) return;

  if (text === '/start' || text === '/help') {
    await deliver(GREETINGS[personaId] || `${(ROSTER[personaId] || {}).name || personaId} here, Mr. Burrus — on Telegram now. Type, send a voice note, or send a photo or video.`);
    return;
  }

  // The morning brief on demand, by meaning (server/briefIntent.js): "/brief", "give me my brief", "brief me",
  // "where's my brief"... runs the full brief (the 6 AM one, re-run now) before her model can improvise a summary.
  if (personaId === 'ara' && !require('../groupChat').isGroupChat(msg.chat)) {
    if (await require('../briefIntent').handle(text, { deliver, typing: () => bot.sendChatAction(chatId, 'typing') })) return;
  } else if (personaId === 'ara' && text === '/brief') {
    try { await require('../morningBrief').runMorningBrief({ force: true }); }
    catch (e) { await deliver(`Couldn't build the brief: ${e.message}`); }
    return;
  }

  // /talon — T.A.L.O.N.'s server loop, straight from the source (what A.R.A.
  // reads in her TRADING line), plus a scan run right now.
  if (personaId === 'ara' && text === '/talon') {
    await bot.sendChatAction(chatId, 'typing');
    const at = require('../talonAutoTrade');
    const st = await at.status().catch((e) => ({ error: e.message }));
    const run = await at.tick({ force: true }).catch((e) => ({ skipped: e.message }));
    await bot.sendMessage(chatId, `T.A.L.O.N. status\n${JSON.stringify(st, null, 1).slice(0, 2500)}\n\nScan just now\n${JSON.stringify(run, null, 1).slice(0, 1200)}`, { plain: true, log: false, voice: false })
      .catch((e) => console.error('tg /talon:', e.message));
    return;
  }

  // He used Telegram's reply on an earlier message: tell the persona which one.
  text = `${await withReplyContext(msg, personaId, text)}${files.pointer(msg.text)}`;

  // The same words sent twice inside ~90 s (a doubled voice note, a double tap) are answered once (server/turnQueue.js).
  const inGroupChat = require('../groupChat').isGroupChat(msg.chat);
  if (!inGroupChat && !msgs.some(mediaOf) && !msgs.some(files.isDoc) && require('../turnQueue').isRepeat(personaId, text)) { console.log(`tg ${personaId}: repeat of his last message, answered once`); return; }
  require('../newestWord').hear(text, personaId); // whatever is running hears it now, before any queue
  // Every reply goes out as both a voice note and text, however he wrote in.
  await bot.sendChatAction(chatId, 'record_voice');
  const keepTyping = setInterval(() => bot.sendChatAction(chatId, 'record_voice').catch(() => {}), 6000);
  const started = Date.now();
  // He sounds annoyed → that persona's chat is reviewed on its own (server/annoyanceReview.js); never holds the turn up.
  if (!require('../groupChat').isGroupChat(msg.chat)) require('../annoyanceReview').consider(personaId, text).catch(() => {});
  // What he says about work he was just given teaches A.R.A. his taste (server/qualityEye.js); never holds the turn up.
  if (!inGroupChat) require('../qualityEye').heard(personaId, text).catch(() => {});
  // "That's not what I want" is remembered for that persona (server/rejection.js) so it never repeats the approach.
  if (!require('../groupChat').isGroupChat(msg.chat)) await require('../rejection').record(personaId, text).catch(() => {});
  try {
    // One turn at a time per persona: the next one starts after this reply is saved, so it reads the whole chat in order.
    const result = await araAwareTurn(personaId, text, deliver, { inGroupChat, voice: !!voice, late: (r) => sendTurnResult(personaId, bot, chatId, r, text, deliver), say: (t) => sendTurnResult(personaId, bot, chatId, { text: t, spoken: t, footer: '', confirms: [], media: [] }, text, deliver) });
    console.log(`tg ${personaId}: reply ready in ${Math.round((Date.now() - started) / 1000)}s`);
    await sendTurnResult(personaId, bot, chatId, result, text, deliver);
  } catch (e) {
    console.error(`${personaId} turn failed:`, e.message);
    await deliver(`Something went wrong on my end: ${e.message}`);
  } finally {
    clearInterval(keepTyping);
  }
}

// A.R.A. is always free to talk (server/araDesk.js). Her turn is never queued, and the moment it needs real work he hears "I'm on
// it" while that same turn finishes in the background; `late` sends its answer. No time limit. Every other persona (and A.R.A. in
// the group chat) keeps the one-turn-at-a-time queue.
let turnFn = runPersonaTurn; // tests swap it
async function araAwareTurn(personaId, text, deliver, { inGroupChat, voice, late = async () => {}, say = null }) {
  const AD = require('../araDesk');
  if (personaId !== 'ara' || inGroupChat || !AD.enabled()) {
    if (personaId === 'stephanie' && !inGroupChat) require('../followThrough').dropFollowUps(personaId);
    if (!inGroupChat) require('../followThrough').heard(personaId);
    const run = (o = {}) => turnFn(personaId, text, deliver, { group: inGroupChat, voice, ...o });
    return require('../turnQueue').serialize(personaId, async () => (say && !inGroupChat && personaId !== 'ara' ? AD.held({ say, turn: run }) : run()));
  }
  return AD.converse({ text, late, turn: (o) => turnFn(personaId, text, deliver, { group: false, voice, ...o }) });
}

// A Stop button on J.A.R.V.I.S.'s live progress board (server/workers.js boardTap): the first tap asks
// once in a small message ("Stop …? Only this one stops"), Yes stops exactly that worker or job.
async function handleBoardTap(personaId, bot, cb) {
  let r;
  try { r = await require('../workers').boardTap(String(cb.data || '')); }
  catch (e) { console.error(`workers failed: board button: ${e.message}`); r = { answer: `That didn't work: ${e.message}`.slice(0, 180) }; }
  await bot.tg('answerCallbackQuery', { callback_query_id: cb.id, text: String(r.answer || '').slice(0, 190) }).catch(() => {});
  const chat = cb.message && cb.message.chat && cb.message.chat.id;
  if (!chat) return;
  if (r.ask) {
    await require('../workers').sendBoardAsk(bot, chat, r.ask).catch((e) => console.error(`workers failed: board button confirm: ${e.message}`));
  }
  if (r.edit) await bot.editMessageText(chat, cb.message.message_id, r.edit, { reply_markup: { inline_keyboard: [] } }).catch(() => {});
  if (r.stopped) {
    await query('INSERT INTO tg_messages (persona, role, content, ts) VALUES ($1, $2, $3, $4)',
      [personaId, 'assistant', `[He tapped Stop on the progress board: ${r.stopped} was stopped. Nothing else was touched.]`, Date.now()]).catch(() => {});
  }
}

// Confirm / Cancel on an action card (send an email, delete an event or file).
// Runs it, rewrites the card with the outcome, and drops a line into the
// persona's history so she knows it went out.
async function handleConfirmTap(personaId, bot, cb) {
  const m = /^(ok|no):(\w+)$/.exec(String(cb.data || ''));
  const card = cb.message;
  await bot.tg('answerCallbackQuery', { callback_query_id: cb.id, text: m && m[1] === 'ok' ? 'On it…' : 'Cancelled' }).catch(() => {});
  if (!m || !card) return;
  let outcome;
  if (m[1] === 'ok') {
    const r = await runPending(m[2]);
    outcome = `${r.ok ? '✅' : '⚠️'} ${r.text}`;
    if (r.row) {
      await query('INSERT INTO tg_messages (persona, role, content, ts) VALUES ($1, $2, $3, $4)',
        [personaId, 'assistant', `[${r.row.label} — ${r.ok ? 'confirmed and done' : 'confirmed but failed'}: ${r.text}]`, Date.now()]).catch(() => {});
    }
  } else {
    const row = await cancelPending(m[2]);
    outcome = row ? '✖ Cancelled.' : 'Already handled.';
  }
  let edited = true;
  await bot.tg('editMessageText', {
    chat_id: card.chat.id, message_id: card.message_id,
    text: `${card.text || ''}\n\n${outcome}`.slice(0, 4000),
  }).catch(async () => { edited = false; await bot.sendMessage(card.chat.id, outcome).catch(() => {}); });
  // Editing a card makes no sound: after a tap he has to be told (owner, 2026-11-29: "come back and tell me that, I can't be waiting in silence").
  if (m[1] === 'ok' && edited) await bot.sendMessage(card.chat.id, outcome.slice(0, 1500), { asked: true }).catch((e) => console.error(`confirm result failed: ${e.message}`));
}

r.post('/set-webhook', auth, express.json(), async (req, res) => {
  const base = (req.body && req.body.url) || process.env.PUBLIC_URL;
  if (!base) return res.status(400).json({ error: 'pass { "url": "https://…" } or set PUBLIC_URL' });
  try { res.json({ registered: await tg.setWebhook(base) }); }
  catch (e) { res.status(502).json({ error: e.message }); }
});

r.get('/info', auth, async (req, res) => {
  const out = {};
  for (const bot of tg.configuredBots()) {
    out[bot.personaId] = {
      me: await bot.getMe().catch((e) => ({ error: e.message })),
      webhook: await bot.getWebhookInfo().catch((e) => ({ error: e.message })),
    };
  }
  res.json({ owner_id_set: !!tg.OWNER_ID, bots: out });
});

module.exports = r;
module.exports.repliedTo = repliedTo;
module.exports.sendTurnResult = sendTurnResult; // Empire City's talk (routes/game.js) sends the same reply out here
module.exports.jarvisOutOfBand = jarvisOutOfBand;

// Any persona's turn that didn't start from his message (a build he was waiting
// on went live, server/featureRequests.js): it runs like a normal turn and goes
// out on that persona's bot (A.R.A.'s if it has none), voice and all.
async function personaOutOfBand(personaId, text, { quiet: silentOn = null } = {}) { // silentOn: a reply that means "nothing to say" is not sent (his standing orders)
  const id = tg.botFor(personaId) && tg.botFor(personaId).isConfigured() ? personaId : 'ara';
  const bot = tg.botFor(id);
  if (!bot || !bot.isConfigured() || !tg.OWNER_ID) return false;
  const chatId = tg.OWNER_ID;
  const deliver = (t, o) => bot.sendMessage(chatId, t, o).catch((e) => console.error(`tg ${id} send:`, e.message));
  deliver.voiced = async (t) => {
    const muted = await sendSpoken(id, bot, chatId, String(t).slice(0, 1500), text);
    return deliver(muted ? `${t}\n\n${muted}` : t);
  };
  const ft = require('../followThrough'), follow = String(text).startsWith(ft.FOLLOW_PREFIX);
  // Her second try at an older question waits for a newer one and never talks over it (followThrough.SINCE).
  const quiet = follow ? ft.QUIET : silentOn, silent = (r) => !!r && (r.silent || (!!quiet && quiet.test(String(r.text || ''))));
  let began = Date.now(), result = await turnFn(personaId, text, deliver, { quiet });
  if (silent(result)) return true;
  // He wrote while it ran: that answer comes first, then this one is looked at again in its light.
  for (let n = 0; n < 2 && follow && result && !(result.media || []).length && !(result.confirms || []).length && ft.heardSince(personaId, began); n++) {
    await ft.untilFree(personaId);
    began = Date.now();
    result = await turnFn(personaId, `${text}${ft.SINCE(result.text)}`, deliver, { quiet });
    if (silent(result)) return true;
  }
  // Coming back with nothing is worse than not coming back: one more real try, then it is logged, not sent.
  if (follow && result && !(result.media || []).length && !(result.confirms || []).length && ft.hollow(result.text)) {
    result = await turnFn(personaId, ft.HOLLOW_ROUND(result.text, text), deliver, { quiet });
    if (silent(result)) return true;
    if (result && !(result.media || []).length && !(result.confirms || []).length && ft.hollow(result.text)) { console.error(`follow through failed: ${personaId}: came back twice with nothing ("${String(result.text || '').slice(0, 80)}"), not sent`); return false; }
  }
  await sendTurnResult(personaId, bot, chatId, result, text, deliver);
  return true;
}
module.exports.personaOutOfBand = personaOutOfBand;
// From the app's chat: straight to the background, his message is already in the thread. Returns her "I'm on it" line.
async function araFromApp(text) {
  const bot = tg.botFor('ara');
  if (!bot || !bot.isConfigured() || !tg.OWNER_ID) return ''; // nowhere to send the answer: the app does it itself
  const chatId = tg.OWNER_ID, deliver = (t, o) => bot.sendMessage(chatId, t, o).catch((e) => console.error('tg ara send:', e.message));
  const r = await require('../araDesk').converse({ text, doingNow: true, savedAsk: true,
    late: (x) => sendTurnResult('ara', bot, chatId, x, text, deliver), turn: (o) => turnFn('ara', text, deliver, { group: false, ...o }) });
  return r.text;
}
module.exports.araFromApp = araFromApp;
module.exports._araAwareTurn = araAwareTurn;
module.exports._handleMessages = handleMessages;
module.exports._setTurnFn = (f) => { turnFn = f || runPersonaTurn; };
