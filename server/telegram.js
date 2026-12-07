// Telegram Bot API — one bot per persona, each a headless front door to that
// persona's server-side runtime (server/personaRuntime.js). Every bot is a
// single private chat with the owner, locked to his numeric Telegram id.
//
// A persona's bot is live only when its token env var is set:
//   ara       -> TELEGRAM_BOT_TOKEN            (the original)
//   stephanie -> TELEGRAM_BOT_TOKEN_STEPHANIE
//   haven     -> TELEGRAM_BOT_TOKEN_HAVEN
//   jarvis    -> TELEGRAM_BOT_TOKEN_JARVIS
//   selene    -> TELEGRAM_BOT_TOKEN_SELENE
//   aisha     -> TELEGRAM_BOT_TOKEN_AISHA
// TELEGRAM_OWNER_ID is shared across all of them.
const crypto = require('crypto');
const { toTelegramHtml } = require('./telegramMedia');

const OWNER_ID = String(process.env.TELEGRAM_OWNER_ID || '').trim();
const SYNC_TOKEN = process.env.SYNC_TOKEN || '';

// personaId -> token env var. Add a row here (and a BotFather bot + env token) to
// put another persona on Telegram.
const BOT_TOKENS = {
  ara: process.env.TELEGRAM_BOT_TOKEN || '',
  stephanie: process.env.TELEGRAM_BOT_TOKEN_STEPHANIE || '',
  haven: process.env.TELEGRAM_BOT_TOKEN_HAVEN || '',
  jarvis: process.env.TELEGRAM_BOT_TOKEN_JARVIS || '',
  selene: process.env.TELEGRAM_BOT_TOKEN_SELENE || '',
  aisha: process.env.TELEGRAM_BOT_TOKEN_AISHA || '',
};

const isOwner = (id) => OWNER_ID && String(id) === OWNER_ID;

// Anything a bot sends him on its own (alerts, clip results, briefs, reminders,
// the sentinel, build news...) is saved in that persona's Telegram history, so
// "what happened?" right after one is about that message. Replies to his turns
// are saved by runPersonaTurn and pass { log: false }.
const OWN_MARK = '[SENT ON YOUR OWN';
function ownLine(text, ts = Date.now()) {
  const when = new Date(ts).toLocaleString('en-US', { timeZone: 'America/New_York', weekday: 'short', hour: 'numeric', minute: '2-digit' });
  const t = String(text || '').trim();
  return `${OWN_MARK}, ${when} ET — not a reply to him]\n${t}`; // whole, never cut (owner, 2026-11-27: "I don't want anything left out")
}
// remember: the meaningful ones (clip results, failures, recaps, reports) also go
// to Mem0, labeled as this persona's message so it's never taken for his words.
// Routine traffic (trade alerts, watch alerts, news, reminders) stays out of it.
function mem0Line(personaId, text) {
  return `[Sent by the Empire OS persona "${personaId}" to Mr. Burrus automatically, ${new Date().toLocaleDateString('en-CA', { timeZone: 'America/New_York' })} — NOT his words, not something he said or decided]\n${String(text)}`;
}
async function logOwn(personaId, chatId, text, { remember } = {}) {
  if (!isOwner(chatId) || !String(text || '').trim()) return;
  if (remember) require('./mem0').mem0Remember(personaId, mem0Line(personaId, text), { source: 'auto' });
  try {
    await require('./db').query('INSERT INTO tg_messages (persona, role, content, ts) VALUES ($1, $2, $3, $4)', [personaId, 'assistant', ownLine(text), Date.now()]);
  } catch (e) { console.error(`tg ${personaId} history save failed:`, e.message); }
}

// Per-bot webhook secret — unguessable path segment + secret_token header,
// derived from SYNC_TOKEN so there's no extra secret to set. Namespaced by
// persona so each bot has a distinct one.
function secretFor(personaId) {
  return SYNC_TOKEN
    ? crypto.createHash('sha256').update(`telegram-webhook:${personaId}:${SYNC_TOKEN}`).digest('hex').slice(0, 40)
    : 'unset';
}

// Telegram caps a message at 4096 chars; split on line boundaries when long.
// Each chunk goes out as HTML (links, bold…) and falls back to plain text if
// Telegram rejects the markup, so nothing in a reply can break the send.
function chunk(text, max = 3900) {
  const s = String(text || '').trim();
  if (s.length <= max) return s ? [s] : [];
  const out = [];
  let buf = '';
  for (const line of s.split('\n')) {
    if (buf.length + line.length + 1 > max) {
      if (buf) out.push(buf);
      buf = '';
      if (line.length > max) {
        for (let i = 0; i < line.length; i += max) out.push(line.slice(i, i + max));
        continue;
      }
    }
    buf += (buf ? '\n' : '') + line;
  }
  if (buf) out.push(buf);
  return out;
}

// Build the API surface for one bot token.
// Retries for Telegram's blips (see tg() below): 3 tries, ~1s then ~2.5s apart.
const TG_TRIES = 3;
// editMessageText is safe too: editing the same message twice lands the same text.
const SENT_METHODS = new Set(['sendMessage', 'sendVoice', 'sendPhoto', 'sendDocument', 'sendVideo', 'sendAudio']);
const SAFE_METHODS = new Set(['getFile', 'getMe', 'getWebhookInfo', 'sendChatAction', 'setWebhook', 'answerCallbackQuery', 'editMessageText', 'pinChatMessage', 'unpinChatMessage']);
const retryDelay = (attempt) => [1000, 2500, 5000][attempt] || 5000;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

function makeBot(personaId, token) {
  const API = token ? `https://api.telegram.org/bot${token}` : null;
  const secret = secretFor(personaId);

  // Telegram has short blips (502/503/504, timeouts). Reads that change nothing
  // (SAFE_METHODS) are retried on any of them; a send is retried only on 429
  // ("too many requests" = it wasn't delivered), since a timed-out send may have
  // gone through and a retry would send it twice.
  let lastSent = null; // the newest message this bot sent (a spoken "pin that" with no reply, server/pinTags.js)
  async function tg(method, params) {
    if (!API) throw new Error(`telegram bot "${personaId}" has no token`);
    const safe = SAFE_METHODS.has(method);
    let last;
    for (let attempt = 0; attempt < TG_TRIES; attempt++) {
      let res, d;
      try {
        res = await fetch(`${API}/${method}`, {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify(params || {}),
          signal: safe ? AbortSignal.timeout(30000) : undefined,
        });
        d = await res.json().catch(() => ({}));
      } catch (e) {
        last = new Error(`telegram ${method}: ${e.name === 'TimeoutError' ? 'timed out' : e.message}`);
        if (!safe) throw last;
        await sleep(retryDelay(attempt));
        continue;
      }
      if (d.ok) {
        if (SENT_METHODS.has(method) && d.result && d.result.message_id) lastSent = { id: d.result.message_id, at: Date.now() };
        return d.result;
      }
      last = new Error(`telegram ${method}: ${d.description || res.status}`);
      const wait = res.status === 429 ? Math.min(15000, (Number(d.parameters && d.parameters.retry_after) || 1) * 1000) : null;
      if (wait != null) { await sleep(wait); continue; }
      if (safe && res.status >= 500) { await sleep(retryDelay(attempt)); continue; }
      throw last;
    }
    throw last;
  }

  async function sendChatAction(chatId, action = 'typing') {
    try { await tg('sendChatAction', { chat_id: chatId, action }); } catch {}
  }

  async function sendMessage(chatId, text, opts = {}) {
    const { plain, log, remember, voice, spoken, voiceAfter, noVoice, ...rest } = opts;
    // Voice by default (server/voiceAll.js): the voice note first, then the text; alerts text first.
    const VA = require('./voiceAll');
    let vp = null;
    try { vp = await VA.plan(personaId, chatId, text, { voice, spoken, voiceAfter, noVoice, reply_markup: rest.reply_markup }); } catch (e) { console.error(`persona voice failed: ${personaId}: ${e.message}`); }
    if (vp && !vp.after) {
      const r = await VA.speak(personaId, vp);
      if (r.ogg) { try { await sendVoice(chatId, r.ogg); } catch (e) { VA.markFailed(personaId); console.error(`persona voice failed: ${personaId}: send ${e.message}`); text = `${text}\n\n🔇 voice note didn't go through — ${e.message.slice(0, 160)}`; } }
      else if (r.note) text = `${text}\n\n${r.note}`;
    }
    if (log !== false) await logOwn(personaId, chatId, text, { remember });
    const ids = []; // Telegram ids of the messages sent, in order (the morning brief pins the first)
    const note = (r) => { if (r && r.message_id) ids.push(r.message_id); };
    for (const part of chunk(text)) {
      if (plain) { note(await tg('sendMessage', { chat_id: chatId, text: part, ...rest })); continue; }
      try {
        note(await tg('sendMessage', { chat_id: chatId, text: toTelegramHtml(part), parse_mode: 'HTML', ...rest }));
      } catch (e) {
        if (!/parse|entit|tag/i.test(e.message)) throw e;
        note(await tg('sendMessage', { chat_id: chatId, text: part, ...rest }));
      }
    }
    if (vp && vp.after) VA.later(personaId, chatId, vp, (ogg) => sendVoice(chatId, ogg));
    return { ids };
  }

  // Edit a message the bot sent, in place (J.A.R.V.I.S.'s live worker board).
  // Telegram's "message is not modified" (same text) counts as done. Never logged.
  async function editMessageText(chatId, messageId, text, opts = {}) {
    try {
      return await tg('editMessageText', { chat_id: chatId, message_id: messageId, text: String(text).slice(0, 4096), ...opts });
    } catch (e) {
      if (/message is not modified/i.test(e.message)) return true;
      throw e;
    }
  }

  // Pin / unpin one message in a chat (J.A.R.V.I.S.'s live worker board). Pinning is
  // silent unless opts say otherwise; pinning twice or unpinning twice is harmless.
  const pinChatMessage = (chatId, messageId, opts = {}) => tg('pinChatMessage', { chat_id: chatId, message_id: messageId, disable_notification: true, ...opts });
  const unpinChatMessage = (chatId, messageId) => tg('unpinChatMessage', { chat_id: chatId, message_id: messageId });

  // Photo / document / video / audio. `src` is a URL or a Buffer. A URL Telegram
  // can't fetch itself (or won't take as that type) is downloaded here and
  // uploaded; a photo Telegram rejects (too big, odd format) goes as a document.
  async function sendFile(chatId, kind, src, opts = {}) {
    if (!API) throw new Error(`telegram bot "${personaId}" has no token`);
    const method = { photo: 'sendPhoto', video: 'sendVideo', audio: 'sendAudio', document: 'sendDocument' }[kind] || 'sendDocument';
    const field = method === 'sendDocument' ? 'document' : kind;
    const caption = opts.caption ? String(opts.caption).slice(0, 1000) : undefined;
    if (opts.log !== false && !opts.logged) await logOwn(personaId, chatId, `[sent him a ${kind}${caption ? `: ${caption}` : ''}]`);
    if (typeof src === 'string') {
      try { return await tg(method, { chat_id: chatId, [field]: src, caption }); } catch (e) {
        const res = await fetch(src, { headers: { 'user-agent': 'Mozilla/5.0 (EmpireOS bot)' } });
        if (!res.ok) throw new Error(`${e.message}; download ${res.status}`);
        const name = decodeURIComponent((new URL(src).pathname.split('/').pop() || '')) || `${kind}`;
        return sendFile(chatId, kind, Buffer.from(await res.arrayBuffer()), { ...opts, filename: opts.filename || name, logged: true });
      }
    }
    const upload = async (m, f) => {
      const form = new FormData();
      form.append('chat_id', String(chatId));
      form.append(f, new Blob([src]), opts.filename || `${kind}${kind === 'photo' ? '.png' : ''}`);
      if (caption) form.append('caption', caption);
      const res = await fetch(`${API}/${m}`, { method: 'POST', body: form });
      const d = await res.json().catch(() => ({}));
      if (!d.ok) throw new Error(`telegram ${m}: ${d.description || res.status}`);
      return d.result;
    };
    try { return await upload(method, field); } catch (e) {
      if (method === 'sendDocument') throw e;
      return upload('sendDocument', 'document');
    }
  }

  async function sendVoice(chatId, oggBuffer, opts = {}) {
    if (!API) throw new Error(`telegram bot "${personaId}" has no token`);
    const form = new FormData();
    form.append('chat_id', String(chatId));
    form.append('voice', new Blob([oggBuffer], { type: 'audio/ogg' }), `${personaId}.ogg`);
    if (opts.caption) form.append('caption', opts.caption);
    const res = await fetch(`${API}/sendVoice`, { method: 'POST', body: form });
    const d = await res.json().catch(() => ({}));
    if (!d.ok) throw new Error(`telegram sendVoice: ${d.description || res.status}`);
    require('./voiceAll').markVoiced(personaId, chatId);
    return d.result;
  }

  async function downloadFile(fileId) {
    const f = await tg('getFile', { file_id: fileId });
    let last;
    for (let attempt = 0; attempt < TG_TRIES; attempt++) {
      try {
        const res = await fetch(`https://api.telegram.org/file/bot${token}/${f.file_path}`, { signal: AbortSignal.timeout(60000) });
        if (res.ok) return Buffer.from(await res.arrayBuffer());
        last = new Error(`telegram file download ${res.status}`);
        if (res.status < 500 && res.status !== 429) throw last;
      } catch (e) {
        if (e === last) throw e;
        last = new Error(`telegram file download: ${e.name === 'TimeoutError' ? 'timed out' : e.message}`);
      }
      await sleep(retryDelay(attempt));
    }
    throw last;
  }

  async function setWebhook(baseUrl) {
    const url = `${String(baseUrl).replace(/\/+$/, '')}/telegram/webhook/${personaId}/${secret}`;
    const result = await tg('setWebhook', {
      url, secret_token: secret,
      allowed_updates: ['message', 'callback_query'], // callback_query = Confirm / Cancel taps
      drop_pending_updates: false,
    });
    return { persona: personaId, url, result };
  }

  return {
    personaId, token, secret,
    isConfigured: () => !!(API && OWNER_ID),
    lastSentId: () => (lastSent ? lastSent.id : null),
    tg, sendMessage, editMessageText, pinChatMessage, unpinChatMessage, sendFile, sendVoice, sendChatAction, downloadFile, setWebhook,
    getMe: () => tg('getMe'),
    getWebhookInfo: () => tg('getWebhookInfo'),
  };
}

// personaId -> bot. Every persona in BOT_TOKENS gets an entry; unconfigured ones
// report isConfigured() === false and no-op.
const bots = {};
for (const [personaId, token] of Object.entries(BOT_TOKENS)) {
  bots[personaId] = makeBot(personaId, token);
}

const configuredBots = () => Object.values(bots).filter((b) => b.isConfigured());
const botFor = (personaId) => bots[personaId] || null;

// Any bot live at all? (index.js uses this to decide whether to auto-register.)
const isConfigured = () => configuredBots().length > 0;

// Fire-and-forget DM to the owner from A.R.A.'s bot — the nightly council and the
// nudge sender use this. Never throws.
async function notifyOwner(text, opts = {}) {
  const ara = bots.ara;
  if (!ara || !ara.isConfigured()) return { skipped: 'telegram not configured' };
  try {
    await ara.sendMessage(OWNER_ID, text, opts);
    return { sent: true };
  } catch (e) {
    console.error('telegram notifyOwner failed:', e.message);
    return { error: e.message };
  }
}

// Register the webhook for every configured bot. Returns one result per bot.
async function setWebhook(baseUrl) {
  const out = [];
  for (const b of configuredBots()) {
    try { out.push(await b.setWebhook(baseUrl)); }
    catch (e) { out.push({ persona: b.personaId, error: e.message }); }
  }
  return out;
}

module.exports = {
  ownLine, OWN_MARK, mem0Line, logOwn,
  OWNER_ID, isOwner,
  bots, botFor, configuredBots, isConfigured,
  notifyOwner, setWebhook,
};
