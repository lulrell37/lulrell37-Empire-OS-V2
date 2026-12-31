// /game — what Empire City (the game, served at /city) reads and writes on his server
// (owner, 2026-12-12: "I want to be in game and actually doing things irl"). All behind the
// server key (auth in index.js).
//
//   GET  /game/state                 -> { state, updated_at }   the game's save (sync_rows city_state/main)
//   PUT  /game/state { state }       -> same, after saving; money history is merged (server/cityGame.js)
//   POST /game/money { field, amount, note } -> { money }  his pocket / bank, set from the game's phone
//   POST /game/talk/:persona { text, call? } -> { reply, footer } | { pending: id }   a real persona turn
//   GET  /game/talk/result/:id       -> { done, reply?, footer?, error? }
//   GET  /game/talkabout/:persona    -> { topics, items }   what you two talked about, what they sent you (server/cityTalk.js)
//   GET  /game/reacts?after=<id>     -> { last, acts }   he wrote to a persona somewhere: their figure reacts
//   GET  /game/feed?since=<ms>       -> { items, serverTime }  every notification: personas, his Telegram, his phone, the sentinel
//   GET  /game/hud                   -> the in-game HUD in one call; a failing section is { error } alone
//   POST /game/phone-notify { app, title, text, t, key } -> { ok, dup }  his phone's notifications (modules/notify-forward)
//   GET  /game/npc/:id?player=       -> { person, messages }   a person he met in the game and his texts with them
//   POST /game/npc/:id { player, contact, text, rel } -> { reply, tone, delta, person, messages } | { pending, … }   one Grok reply (server/cityTexts.js)
//   POST /game/npc/:id/first { player, contact, rel } -> { text, … } | { skipped }   they text him first (rules in code, then one Grok call)
//   /game/tg/…                       his personal Telegram (server/tgUser.js): status, login, code, logout,
//                                    dialogs, messages/:peerId, send, read, and (owner, 2026-12-13: "work like the
//                                    actual telegram… type and speak… see the profile pictures"):
//   POST /game/tg/voice/:peerId?seconds=  (raw audio body, MediaRecorder's webm/ogg/mp4) -> { ok, id, duration }
//                                    a voice message from HIS account (a persona bot handles it like one from his phone)
//   GET  /game/tg/media/:peerId/:msgId -> audio/mpeg   a voice / audio message, to play in the game
//   GET  /game/tg/photo/:peerId      -> image/jpeg | 404 { error: 'no photo' }   a chat's profile photo (small)
//   GET  /game/persona-photo/:persona -> image/jpeg | 404   that persona bot's Telegram photo (Bot API; the token
//                                    never leaves the server); 404 = the game shows the persona's own badge
// node server/scripts/test-game-route.js
const express = require('express');
const crypto = require('crypto');

const TALK_WAIT_MS = 25000;
const OWN = /^\[(SENT ON YOUR OWN|YOU SENT THIS TO MR\. BURRUS THROUGH )[^\]]*\]\s*/;

let deps = null;
const d = () => deps || {
  query: (...a) => require('../db').query(...a),
  runTurn: (...a) => require('../personaRuntime').runPersonaTurn(...a),
  tg: () => require('../telegram'),
  sendTurnResult: (...a) => require('./telegram').sendTurnResult(...a),
  serialize: (p, fn) => require('../turnQueue').serialize(p, fn),
  sentinel: () => require('../sentinel').status(),
  tgUser: () => require('../tgUser'),
  game: () => require('../cityGame'),
  texts: () => require('../cityTexts'),
  cityTalk: () => require('../cityTalk'),
  roster: () => require('../personas').ROSTER,
  syncedRows: (t) => require('../syncStore').syncedRows(t),
  getSetting: (k, f) => require('../syncStore').getSetting(k, f),
  workers: () => require('../workers').forApp(),
  jobs: () => require('../jobProgress').forApp(),
  calendar: () => require('../google').calendarList({ startISO: todayET(), days: 1 }),
  weather: () => require('../morningBrief').weatherLive(),
  fetch: (...a) => fetch(...a),
};

const TZ = 'America/New_York';
const todayET = () => new Intl.DateTimeFormat('en-CA', { timeZone: TZ, year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date());
const asObject = (v, f) => { if (v == null) return f; if (typeof v !== 'string') return v; try { return JSON.parse(v); } catch { return f; } };
const pname = (id) => { const r = d().roster()[id]; return (r && (r.name || r.display)) || String(id).toUpperCase(); };

// --- talk ------------------------------------------------------------------
const talks = new Map(); // id -> { done, reply, footer, error, at }
function sweepTalks() { const old = Date.now() - 60 * 60e3; for (const [k, v] of talks) if (v.at < old) talks.delete(k); }

async function runTalk(persona, text, { call = false, onLate = null } = {}) {
  require('../newestWord').hear(text, persona);
  const tg = d().tg();
  const botId = tg.botFor(persona) && tg.botFor(persona).isConfigured() ? persona : 'ara';
  const bot = tg.botFor(botId);
  const chatId = tg.OWNER_ID;
  const live = !!(bot && bot.isConfigured() && chatId);
  // Anything the turn sends on its own later (deep research landing, a job's result) goes to Telegram as usual.
  const deliver = live ? (t, o) => bot.sendMessage(chatId, t, o).catch((e) => console.error(`game failed: tg ${botId} send: ${e.message}`)) : async () => {};
  // call: he is on the in-game phone with them and hears the answer there (game's call.js), so it's short and spoken, and
  // nothing is copied to Telegram (below).
  const go = (o = null) => d().runTurn(persona, text, deliver, ...(call || o ? [{ ...(call ? { call: true } : {}), ...(o || {}) }] : []));
  // What is said in the game stays in the game (owner, 2026-12-19: "if i text ara in game it shoulnt show up in er tekegram messages"):
  // the turn saved it to their one thread, so they remember it everywhere, and no copy of the words goes to Telegram. Only what the
  // game has no screen for still goes there: a picture or file they made, and a card that needs his Confirm tap.
  const extras = (result) => {
    const extra = { media: (result && result.media) || [], confirms: (result && result.confirms) || [] };
    const pin = !!(result && result.pin); // he asked for it pinned in the chat, so it has to be in the chat
    if (live && (pin || extra.media.length || extra.confirms.length)) {
      d().sendTurnResult(persona, bot, chatId, { text: pin ? String(result.text || '') : '', footer: '', ...extra, ...(pin ? { pin } : {}) }, text, deliver, { voice: false, words: pin })
        .catch((e) => console.error(`game failed: telegram extras: ${e.message}`));
    }
  };
  const shape = (r) => ({ reply: String((r && r.text) || ''), ...(call && r && r.spoken ? { spoken: String(r.spoken) } : {}), footer: (r && r.footer) || '', confirms: ((r && r.confirms) || []).length });
  // A.R.A. is always free (server/araDesk.js): work goes to the background and its answer comes back through `later`.
  const AD = require('../araDesk');
  const result = persona === 'ara' && onLate && AD.enabled() ? await AD.converse({ text, late: async (r) => { extras(r); onLate(shape(r)); }, turn: go }) : ['ara', 'jarvis'].includes(persona) ? await go() : await d().serialize(persona, go);
  extras(result);
  return { ...shape(result), ...(result && result.passed ? { passed: true } : {}) };
}

// --- feed ------------------------------------------------------------------
async function feed(since, limit = 100) {
  const items = [];
  const errors = {};
  const { rows } = await d().query(
    `SELECT id, persona, content, ts FROM tg_messages
      WHERE ts > $1 AND (content LIKE '[SENT ON YOUR OWN%' OR content LIKE '[YOU SENT THIS TO MR. BURRUS THROUGH %')
      ORDER BY ts DESC LIMIT $2`, [since, limit],
  ).catch((e) => { errors.persona = e.message; return { rows: [] }; });
  let relayFrom = () => null;
  try { relayFrom = require('../personaVoice').relayFrom; } catch { /* tests */ }
  for (const r of rows) {
    const text = String(r.content || '').replace(OWN, '').trim();
    const from = relayFrom(text.replace(/\*\*/g, ''), true) || r.persona;
    items.push({ id: `p${r.id}`, t: Number(r.ts), source: 'persona', persona: r.persona, from: pname(from), title: pname(r.persona), text });
  }
  try {
    for (const m of await d().tgUser().feed(since, limit)) {
      items.push({ id: `t${m.id}`, t: Number(m.ts), source: 'telegram', from: m.sender, title: m.chat_title || m.sender, text: m.body, peerId: m.peer_id, muted: !!m.muted, group: !!m.is_group });
    }
  } catch (e) { errors.telegram = e.message; }
  const ph = await d().query('SELECT id, app, title, body, ts FROM phone_notifs WHERE ts > $1 ORDER BY ts DESC LIMIT $2', [since, limit])
    .catch((e) => { errors.phone = e.message; return { rows: [] }; });
  for (const n of ph.rows) items.push({ id: `n${n.id}`, t: Number(n.ts), source: 'phone', from: n.app || 'Phone', title: n.title || n.app || 'Phone', text: n.body || '' });
  try {
    for (const s of await d().sentinel()) {
      const t = Number(s.since) || 0;
      if (t > since) items.push({ id: `s${s.key}:${t}`, t, source: 'sentinel', from: 'Sentinel', title: s.label || s.key, text: s.msg || '' });
    }
  } catch (e) { errors.sentinel = e.message; }
  items.sort((a, b) => a.t - b.t);
  return { items: items.slice(-limit), serverTime: Date.now(), ...(Object.keys(errors).length ? { errors } : {}) };
}

// --- HUD -------------------------------------------------------------------
async function section(fn) { try { return await fn(); } catch (e) { console.error(`game failed: hud: ${e.message}`); return { error: e.message }; } }

async function hud() {
  const today = todayET();
  const hs = await section(async () => (await d().syncedRows('hud_state'))[0] || {});
  const h = hs.error ? {} : hs;
  const [tasks, businesses, trading, workers, jobs, calendar, weather, money] = await Promise.all([
    section(async () => {
      const all = await d().syncedRows('tasks');
      const open = all.filter((t) => !t.completed && !t.deleted)
        .sort((a, b) => String(a.due_date || '~').localeCompare(String(b.due_date || '~')));
      const doneToday = all.filter((t) => t.completed && String(t.completed_at || t.updated_at || '').slice(0, 10) === today).length;
      return {
        open: open.length, doneToday,
        list: open.slice(0, 25).map((t) => ({ id: t.sync_id, title: t.title || t.text || '', due: t.due_date || null, priority: t.priority || null, overdue: !!(t.due_date && String(t.due_date).slice(0, 10) < today) })),
      };
    }),
    section(async () => {
      const targets = await d().syncedRows('business_targets');
      const revenue = await d().syncedRows('revenue');
      const mp = today.slice(0, 7);
      const rev = {};
      for (const r of revenue) if ((r.type || 'income') === 'income' && String(r.date || '').startsWith(mp)) rev[r.business] = (rev[r.business] || 0) + (Number(r.amount) || 0);
      const off = (t) => [false, 0, '0', 'false'].includes(t.active);
      return targets.filter((t) => !off(t)).sort((a, b) => (Number(a.sort_order) || 0) - (Number(b.sort_order) || 0))
        .map((t) => ({ name: t.business, target: Number(t.target) || 0, revenue: Math.round((rev[t.business] || 0) * 100) / 100 }));
    }),
    section(async () => {
      const all = await d().syncedRows('trades');
      const open = all.filter((t) => t.status === 'open').map((t) => ({ symbol: t.symbol, side: t.side, qty: Number(t.qty) || 0, entry: Number(t.entry_ref) || null, stop: Number(t.stop_loss) || null, target: Number(t.take_profit) || null, setup: t.setup || null }));
      const closedToday = all.filter((t) => t.status !== 'open' && t.closed_at && new Intl.DateTimeFormat('en-CA', { timeZone: TZ }).format(new Date(Number(t.closed_at) || t.closed_at)) === today);
      const pl = closedToday.filter((t) => !t.bad_fill).reduce((s, t) => s + (Number(t.realized_pl) || 0), 0); // an impossible broker price is not money
      const halted = (await d().getSetting('talon_halt', '0')) === '1';
      return { open, closedToday: closedToday.length, plToday: Math.round(pl * 100) / 100, halted };
    }),
    section(() => d().workers()),
    section(() => d().jobs()),
    section(async () => ({ text: await d().calendar() })),
    section(async () => ({ text: await d().weather() })),
    section(() => d().game().money()),
  ]);
  const routine = (() => {
    const items = (asObject(h.morning_routine, []) || []).map((r) => (typeof r === 'string' ? { id: r, label: r } : r));
    const done = asObject(h.morning_routine_done, {}) || {};
    return { items: items.map((r) => ({ id: r.id, label: r.label, done: !!done[r.id] })), done: items.filter((r) => done[r.id]).length, total: items.length };
  })();
  const batman = (() => {
    const tpl = asObject(h.batman_template, []);
    const idx = (new Date(new Date().toLocaleString('en-US', { timeZone: TZ })).getDay() + 6) % 7;
    const day = Array.isArray(tpl) && tpl[idx] ? tpl[idx] : null;
    const prot = asObject(h.batman_protocol, {}) || {};
    return { today: day, done: !!(prot[today] || prot[idx]) };
  })();
  return {
    at: Date.now(),
    score: hs.error ? { error: hs.error } : { score: Number(h.empire_score) || 0, streak: Number(h.streak) || 0 },
    daily: hs.error ? { error: hs.error } : { word: h.word_of_day || null, phonetic: h.word_phonetic || null, def: h.word_def || null, verse: h.verse_of_day || null, verseRef: h.verse_ref || null, fact: h.fact_of_day || null },
    news: hs.error ? { error: hs.error } : { brief: h.news_brief || null, updatedAt: Number(h.news_updated_at) || null },
    routine: hs.error ? { error: hs.error } : routine,
    batman: hs.error ? { error: hs.error } : batman,
    tasks, businesses, trading, workers, jobs, calendar, weather, money,
  };
}

// --- phone notifications ---------------------------------------------------
async function phoneNotify(b) {
  const app = String(b.app || '').slice(0, 80), title = String(b.title || '').slice(0, 200), text = String(b.text || '').slice(0, 2000);
  if (!app && !title && !text) throw new Error('empty notification');
  const t = Number(b.t) > 0 ? Number(b.t) : Date.now();
  const key = String(b.key || crypto.createHash('sha1').update(`${app}|${title}|${text}|${Math.floor(t / 60000)}`).digest('hex')).slice(0, 300);
  const r = await d().query('INSERT INTO phone_notifs (n_key, app, title, body, ts) VALUES ($1, $2, $3, $4, $5) ON CONFLICT (n_key) DO NOTHING RETURNING id', [key, app, title, text, t]);
  return { ok: true, dup: !r.rows.length };
}

// --- persona bots' own Telegram photos ---------------------------------------
// getMe -> getUserProfilePhotos(its own id) -> getFile -> download, all on the server with the bot's token.
// Falls back to the bot as his personal Telegram sees it; none = 404 and the game draws the persona's badge.
const PHOTO_TTL_MS = 6 * 3600e3;
const botPhotos = new Map(); // persona -> { buf|null, exp }
async function personaPhoto(persona) {
  const hit = botPhotos.get(persona);
  if (hit && hit.exp > Date.now()) return hit.buf;
  let buf = null;
  const tg = d().tg();
  const bot = tg.botFor(persona);
  if (bot && bot.token) {
    try {
      const me = await bot.getMe();
      const ph = await bot.tg('getUserProfilePhotos', { user_id: me.id, limit: 1 });
      const sizes = (ph && ph.photos && ph.photos[0]) || [];
      const pick = sizes.filter((x) => Number(x.width) >= 150).sort((a, b) => a.width - b.width)[0] || sizes[sizes.length - 1];
      if (pick && pick.file_id) buf = await bot.downloadFile(pick.file_id);
    } catch (e) { console.error(`game failed: bot photo ${persona}: ${String(e.message).replace(/bot\d+:[\w-]+/g, 'bot…')}`); }
    if (!buf) {
      try {
        const u = d().tgUser();
        const st = u.status();
        const botId = String(bot.token).split(':')[0];
        if (st && st.status === 'connected' && /^\d+$/.test(botId)) buf = await u.photo(botId);
      } catch { /* his account can't see it either */ }
    }
  }
  if (botPhotos.size > 100) botPhotos.clear();
  botPhotos.set(persona, { buf: buf && buf.length ? buf : null, exp: Date.now() + (buf ? PHOTO_TTL_MS : 30 * 60e3) });
  return buf && buf.length ? buf : null;
}

// a JPEG is "ff d8", PNG "89 50", WebP "RIFF…WEBP": anything else isn't sent as an image
const imageType = (b) => (b[0] === 0xff && b[1] === 0xd8 ? 'image/jpeg' : b[0] === 0x89 && b[1] === 0x50 ? 'image/png' : b.slice(0, 4).toString() === 'RIFF' && b.slice(8, 12).toString() === 'WEBP' ? 'image/webp' : null);
function sendImage(res, buf) {
  const type = buf && buf.length ? imageType(buf) : null;
  if (!type) return res.status(404).json({ error: 'no photo' });
  res.set({ 'Content-Type': type, 'Cache-Control': 'private, max-age=3600', 'X-Content-Type-Options': 'nosniff' });
  res.end(buf);
}

// --- routes ----------------------------------------------------------------
const router = express.Router();
const fail = (res, e, what, code = 500) => { if (code >= 500) console.error(`game failed: ${what}: ${e.message}`); res.status(code).json({ error: e.message }); };

router.get('/state', async (req, res) => { try { res.json(await d().game().getState()); } catch (e) { fail(res, e, 'state'); } });
router.put('/state', async (req, res) => {
  try { res.json(await d().game().putState((req.body || {}).state)); }
  catch (e) { fail(res, e, 'save', /must be an object/.test(e.message) ? 400 : 500); }
});
router.post('/money', async (req, res) => {
  const b = req.body || {};
  try { res.json(await d().game().setMoney(String(b.field || ''), b.amount, b.note, 'game')); }
  catch (e) { fail(res, e, 'money', /field|amount/.test(e.message) ? 400 : 500); }
});

router.post('/talk/:persona', async (req, res) => {
  const persona = String(req.params.persona || '');
  if (!d().roster()[persona]) return res.status(404).json({ error: 'unknown persona' });
  const text = String((req.body || {}).text || '').trim();
  if (!text) return res.status(400).json({ error: 'empty message' });
  sweepTalks();
  const id = crypto.randomBytes(8).toString('hex');
  const job = { done: false, at: Date.now() };
  talks.set(id, job);
  // `later`: she's on it and free to talk; the answer is collected from /talk/result/<later> when it's ready.
  const laterId = crypto.randomBytes(8).toString('hex'), laterJob = { done: false, at: Date.now() };
  const canLater = !!(req.body || {}).later; // a game page from before this can't collect it, so it waits as it always did
  const p = runTalk(persona, text, { call: !!(req.body || {}).call, onLate: canLater ? (r) => Object.assign(laterJob, r, { done: true, at: Date.now() }) : null }).then((r) => {
    if (r.passed) { talks.set(laterId, laterJob); r = { ...r, later: laterId }; }
    return Object.assign(job, r, { done: true });
  }, (e) => {
    console.error(`game failed: talk ${persona}: ${e.message}`);
    Object.assign(job, { done: true, error: e.message });
  });
  const timer = new Promise((r) => setTimeout(r, Number(process.env.GAME_TALK_WAIT_MS) || TALK_WAIT_MS));
  await Promise.race([p, timer]);
  if (!job.done) return res.json({ pending: id });
  talks.delete(id);
  if (job.error) return res.status(500).json({ error: job.error });
  res.json({ reply: job.reply, footer: job.footer, confirms: job.confirms, ...(job.later ? { later: job.later } : {}) });
});
router.get('/talk/result/:id', (req, res) => {
  const job = talks.get(String(req.params.id));
  if (!job) return res.status(404).json({ error: 'no such reply (it expired after an hour)' });
  if (!job.done) return res.json({ done: false });
  res.json({ done: true, reply: job.reply, footer: job.footer, confirms: job.confirms, error: job.error, ...(job.later ? { later: job.later } : {}) });
});

router.get('/talkabout/:persona', async (req, res) => {
  const persona = String(req.params.persona || '');
  if (!Object.prototype.hasOwnProperty.call(d().roster(), persona)) return res.status(404).json({ error: 'unknown persona' });
  try { res.json(await d().cityTalk().menu(persona)); } catch (e) { fail(res, e, `talkabout ${persona}`); }
});
router.get('/reacts', async (req, res) => {
  const after = Number(req.query.after);
  try { res.json(await d().cityTalk().reacts(Number.isFinite(after) ? after : -1)); } catch (e) { fail(res, e, 'reacts'); }
});

// The executive meeting, as it is said (server/execTeam.js): the office plays it, and he can speak up in the room.
router.get('/meeting', async (req, res) => {
  const after = Number(req.query.after);
  try { res.json(await require('../execTeam').getLive(Number.isFinite(after) ? after : -1)); } catch (e) { fail(res, e, 'meeting'); }
});
router.post('/meeting/say', async (req, res) => {
  try { res.json(await require('../execTeam').say(req.body && req.body.text)); } catch (e) { fail(res, e, 'meeting say'); }
});

router.get('/feed', async (req, res) => {
  try { res.json(await feed(Math.max(0, Number(req.query.since) || 0), Math.max(1, Math.min(100, Number(req.query.limit) || 100)))); }
  catch (e) { fail(res, e, 'feed'); }
});
router.get('/hud', async (req, res) => { try { res.json(await hud()); } catch (e) { fail(res, e, 'hud'); } });
router.get('/persona-photo/:persona', async (req, res) => {
  const persona = String(req.params.persona || '');
  if (!Object.prototype.hasOwnProperty.call(d().roster(), persona)) return res.status(404).json({ error: 'unknown persona' });
  try { sendImage(res, await personaPhoto(persona)); } catch (e) { fail(res, e, `persona photo ${persona}`); }
});
router.post('/phone-notify', async (req, res) => {
  try { res.json(await phoneNotify(req.body || {})); }
  catch (e) { fail(res, e, 'phone notify', /empty/.test(e.message) ? 400 : 500); }
});

// Texting the people he met in the game (contacts come from the game only; personas keep /talk).
const textErr = (res, e, what) => fail(res, e, what, e.user ? 400 : 502);
router.get('/npc/:id', async (req, res) => {
  try { res.json(await d().texts().thread(req.params.id, req.query.player)); } catch (e) { textErr(res, e, 'npc thread'); }
});
router.post('/npc/:id', async (req, res) => {
  try { res.json(await d().texts().send(req.params.id, req.body || {})); } catch (e) { textErr(res, e, 'npc text'); }
});
// Someone he has a relationship with texts him first (the game picks when; every rule is in cityTexts.first).
// a live phone call with someone he met: their prompt, then each exchange into their thread
router.post('/npc/:id/call', async (req, res) => {
  const b = req.body || {}, t = d().texts();
  try { res.json(await (b.you || b.them ? t.callLog(req.params.id, b) : t.callPrompt(req.params.id, b))); } catch (e) { textErr(res, e, 'npc call'); }
});
router.post('/npc/:id/first', async (req, res) => {
  try { res.json(await d().texts().first(req.params.id, req.body || {})); } catch (e) { textErr(res, e, 'npc first text'); }
});

// His personal Telegram: his own taps in the game only.
const tgr = express.Router();
const USER_ERR = /not signed in|isn't connected|no Telegram API|phone number|no login waiting|code|password|bad chat|bad message id|empty|too long|too big|couldn't read that recording|no voice message there/;
const tgFail = (res, e) => { const user = USER_ERR.test(e.message); if (!user) console.error(`tg user failed: ${e.message}`); res.status(user ? 400 : 502).json({ error: e.message }); };
const tgCall = (fn) => async (req, res) => { try { res.json(await fn(req)); } catch (e) { tgFail(res, e); } };
tgr.get('/status', tgCall(async () => { const u = d().tgUser(); return u.check ? u.check() : u.status(); }));
tgr.post('/login', tgCall((req) => d().tgUser().login((req.body || {}).phone)));
tgr.post('/code', tgCall((req) => d().tgUser().code((req.body || {}).code, (req.body || {}).password)));
tgr.post('/logout', tgCall(() => d().tgUser().logout()));
tgr.get('/dialogs', tgCall(async (req) => ({ dialogs: await d().tgUser().dialogs(Number(req.query.limit) || 30) })));
tgr.get('/messages/:peerId', tgCall(async (req) => ({ messages: await d().tgUser().messages(req.params.peerId, Number(req.query.limit) || 40) })));
tgr.post('/send', tgCall((req) => d().tgUser().send((req.body || {}).peerId, (req.body || {}).text)));
// his tap on a message in the game's Telegram: an emoji on it from his account ('' = take his off)
tgr.post('/react', tgCall((req) => d().tgUser().react((req.body || {}).peerId, (req.body || {}).msgId, (req.body || {}).emoji)));
tgr.post('/read', tgCall((req) => d().tgUser().read((req.body || {}).peerId)));
// raw audio from the page's MediaRecorder (index.js's JSON parser leaves non-JSON bodies alone)
const rawAudio = express.raw({ type: () => true, limit: '16mb' });
tgr.post('/voice/:peerId', (req, res, next) => rawAudio(req, res, (e) => (e ? res.status(e.status || 400).json({ error: e.type === 'entity.too.large' ? 'voice message too long' : 'bad voice upload' }) : next())), tgCall((req) => {
  if (/json/.test(String(req.headers['content-type'] || ''))) throw new Error('empty voice message');
  return d().tgUser().sendVoice(req.params.peerId, Buffer.isBuffer(req.body) ? req.body : Buffer.alloc(0), Number(req.query.seconds) || 0);
}));
// A long voice message in parts (server/voiceUpload.js): no length limit, each part retried by the page, then one send.
const voiceUp = () => require('../voiceUpload');
const rawPart = express.raw({ type: () => true, limit: '9mb' });
const upFail = (res, e) => { if (e.user || USER_ERR.test(e.message)) return res.status(400).json({ error: e.message, ...(e.missing ? { missing: e.missing } : {}) }); tgFail(res, e); };
tgr.post('/voice/:peerId/part', (req, res, next) => rawPart(req, res, (e) => (e ? res.status(e.status || 400).json({ error: e.type === 'entity.too.large' ? 'voice upload part too big' : 'bad voice upload' }) : next())), (req, res) => {
  try { res.json(voiceUp().savePart(req.query.up, req.query.i, req.query.n, Buffer.isBuffer(req.body) ? req.body : Buffer.alloc(0))); }
  catch (e) { upFail(res, e); }
});
tgr.post('/voice/:peerId/done', async (req, res) => {
  try {
    const peer = req.params.peerId;
    res.json(await voiceUp().finish(req.query.up, req.query.n, req.query.seconds, (file, secs) => d().tgUser().sendVoice(peer, { file }, secs)));
  } catch (e) { upFail(res, e); }
});
tgr.get('/media/:peerId/:msgId', async (req, res) => {
  try {
    const r = await d().tgUser().media(req.params.peerId, req.params.msgId);
    res.set({ 'Content-Type': r.mime, 'Cache-Control': 'private, max-age=86400', 'X-Content-Type-Options': 'nosniff' }); res.end(r.buf);
  } catch (e) { tgFail(res, e); }
});
tgr.get('/photo/:peerId', async (req, res) => {
  try { sendImage(res, await d().tgUser().photo(req.params.peerId)); } catch (e) { tgFail(res, e); }
});
router.use('/tg', tgr);

module.exports = router;
module.exports.feed = feed;
module.exports.hud = hud;
module.exports.phoneNotify = phoneNotify;
module.exports.personaPhoto = personaPhoto;
module.exports._clearPhotos = () => botPhotos.clear();
module.exports._setDeps = (x) => { deps = x; };
