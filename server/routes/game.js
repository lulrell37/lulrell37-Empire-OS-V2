// /game — what Empire City (the game, served at /city) reads and writes on his server
// (owner, 2026-12-12: "I want to be in game and actually doing things irl"). All behind the
// server key (auth in index.js).
//
//   GET  /game/state                 -> { state, updated_at }   the game's save (sync_rows city_state/main)
//   PUT  /game/state { state }       -> same, after saving; money history is merged (server/cityGame.js)
//   POST /game/money { field, amount, note } -> { money }  his pocket / bank, set from the game's phone
//   POST /game/talk/:persona { text } -> { reply, footer } | { pending: id }   a real persona turn
//   GET  /game/talk/result/:id       -> { done, reply?, footer?, error? }
//   GET  /game/feed?since=<ms>       -> { items, serverTime }  every notification: personas, his Telegram, his phone, the sentinel
//   GET  /game/hud                   -> the in-game HUD in one call; a failing section is { error } alone
//   POST /game/phone-notify { app, title, text, t, key } -> { ok, dup }  his phone's notifications (modules/notify-forward)
//   GET  /game/npc/:id?player=       -> { person, messages }   a person he met in the game and his texts with them
//   POST /game/npc/:id { player, contact, text } -> { reply, person, messages } | { pending, … }   one Grok reply (server/cityTexts.js)
//   /game/tg/…                       his personal Telegram (server/tgUser.js): status, login, code, logout,
//                                    dialogs, messages/:peerId, send, read
// node server/scripts/test-game-route.js
const express = require('express');
const crypto = require('crypto');

const TALK_WAIT_MS = 25000;
const OWN = /^\[(SENT ON YOUR OWN|YOU SENT THIS TO MR\. BURRUS THROUGH A\.R\.A\.)[^\]]*\]\s*/;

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
  roster: () => require('../personas').ROSTER,
  syncedRows: (t) => require('../syncStore').syncedRows(t),
  getSetting: (k, f) => require('../syncStore').getSetting(k, f),
  workers: () => require('../workers').forApp(),
  jobs: () => require('../jobProgress').forApp(),
  calendar: () => require('../google').calendarList({ startISO: todayET(), days: 1 }),
  weather: () => require('../morningBrief').weatherLive(),
};

const TZ = 'America/New_York';
const todayET = () => new Intl.DateTimeFormat('en-CA', { timeZone: TZ, year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date());
const asObject = (v, f) => { if (v == null) return f; if (typeof v !== 'string') return v; try { return JSON.parse(v); } catch { return f; } };
const pname = (id) => { const r = d().roster()[id]; return (r && (r.name || r.display)) || String(id).toUpperCase(); };

// --- talk ------------------------------------------------------------------
const talks = new Map(); // id -> { done, reply, footer, error, at }
function sweepTalks() { const old = Date.now() - 60 * 60e3; for (const [k, v] of talks) if (v.at < old) talks.delete(k); }

async function runTalk(persona, text) {
  const tg = d().tg();
  const botId = tg.botFor(persona) && tg.botFor(persona).isConfigured() ? persona : 'ara';
  const bot = tg.botFor(botId);
  const chatId = tg.OWNER_ID;
  const live = !!(bot && bot.isConfigured() && chatId);
  // Anything the turn sends on its own later (deep research landing, a job's result) goes to Telegram as usual.
  const deliver = live ? (t, o) => bot.sendMessage(chatId, t, o).catch((e) => console.error(`game failed: tg ${botId} send: ${e.message}`)) : async () => {};
  const go = () => d().runTurn(persona, text, deliver);
  const result = ['ara', 'jarvis'].includes(persona) ? await go() : await d().serialize(persona, go);
  // The same exchange on his Telegram: bots can't post as him, so a short line says what he asked in the game.
  if (live) {
    (async () => {
      const quoted = text.length > 500 ? `${text.slice(0, 500)}…` : text;
      await bot.sendMessage(chatId, `🎮 You, in Empire City${botId !== persona ? ` (to ${pname(persona)})` : ''}: "${quoted}"`, { log: false });
      await d().sendTurnResult(persona, bot, chatId, result, text, deliver);
    })().catch((e) => console.error(`game failed: telegram copy: ${e.message}`));
  }
  return { reply: String((result && result.text) || ''), footer: (result && result.footer) || '', confirms: ((result && result.confirms) || []).length };
}

// --- feed ------------------------------------------------------------------
async function feed(since, limit = 100) {
  const items = [];
  const errors = {};
  const { rows } = await d().query(
    `SELECT id, persona, content, ts FROM tg_messages
      WHERE ts > $1 AND (content LIKE '[SENT ON YOUR OWN%' OR content LIKE '[YOU SENT THIS TO MR. BURRUS THROUGH A.R.A.%')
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
      const pl = closedToday.reduce((s, t) => s + (Number(t.realized_pl) || 0), 0);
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
  const p = runTalk(persona, text).then((r) => Object.assign(job, r, { done: true }), (e) => {
    console.error(`game failed: talk ${persona}: ${e.message}`);
    Object.assign(job, { done: true, error: e.message });
  });
  const timer = new Promise((r) => setTimeout(r, Number(process.env.GAME_TALK_WAIT_MS) || TALK_WAIT_MS));
  await Promise.race([p, timer]);
  if (!job.done) return res.json({ pending: id });
  talks.delete(id);
  if (job.error) return res.status(500).json({ error: job.error });
  res.json({ reply: job.reply, footer: job.footer, confirms: job.confirms });
});
router.get('/talk/result/:id', (req, res) => {
  const job = talks.get(String(req.params.id));
  if (!job) return res.status(404).json({ error: 'no such reply (it expired after an hour)' });
  if (!job.done) return res.json({ done: false });
  res.json({ done: true, reply: job.reply, footer: job.footer, confirms: job.confirms, error: job.error });
});

router.get('/feed', async (req, res) => {
  try { res.json(await feed(Math.max(0, Number(req.query.since) || 0), Math.max(1, Math.min(100, Number(req.query.limit) || 100)))); }
  catch (e) { fail(res, e, 'feed'); }
});
router.get('/hud', async (req, res) => { try { res.json(await hud()); } catch (e) { fail(res, e, 'hud'); } });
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

// His personal Telegram: his own taps in the game only.
const tgr = express.Router();
const tgCall = (fn) => async (req, res) => {
  try { res.json(await fn(req)); }
  catch (e) { const user = /not signed in|isn't connected|no Telegram API|phone number|no login waiting|code|password|bad chat|empty/.test(e.message); if (!user) console.error(`tg user failed: ${e.message}`); res.status(user ? 400 : 502).json({ error: e.message }); }
};
tgr.get('/status', tgCall(async () => d().tgUser().status()));
tgr.post('/login', tgCall((req) => d().tgUser().login((req.body || {}).phone)));
tgr.post('/code', tgCall((req) => d().tgUser().code((req.body || {}).code, (req.body || {}).password)));
tgr.post('/logout', tgCall(() => d().tgUser().logout()));
tgr.get('/dialogs', tgCall(async (req) => ({ dialogs: await d().tgUser().dialogs(Number(req.query.limit) || 30) })));
tgr.get('/messages/:peerId', tgCall(async (req) => ({ messages: await d().tgUser().messages(req.params.peerId, Number(req.query.limit) || 40) })));
tgr.post('/send', tgCall((req) => d().tgUser().send((req.body || {}).peerId, (req.body || {}).text)));
tgr.post('/read', tgCall((req) => d().tgUser().read((req.body || {}).peerId)));
router.use('/tg', tgr);

module.exports = router;
module.exports.feed = feed;
module.exports.hud = hud;
module.exports.phoneNotify = phoneNotify;
module.exports._setDeps = (x) => { deps = x; };
