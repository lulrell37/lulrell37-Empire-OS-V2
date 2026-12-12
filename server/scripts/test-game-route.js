// node server/scripts/test-game-route.js — Empire City's API (server/routes/game.js), over real HTTP with mocked deps.
const assert = require('assert');
const express = require('express');
const game = require('../routes/game');
const g = require('../cityGame');

const ROSTER = { ara: { name: 'A.R.A.' }, talon: { name: 'T.A.L.O.N.' }, haven: { name: 'H.A.V.E.N.' } };
const now = Date.now();
const tgRows = [
  { id: 1, persona: 'ara', content: '[SENT ON YOUR OWN, Thu 9:00 AM ET — not a reply to him]\n📈 T.A.L.O.N. opened gold', ts: now - 5000 },
  { id: 2, persona: 'haven', content: '[YOU SENT THIS TO MR. BURRUS THROUGH A.R.A., Thu — it\'s yours]\nDrink water', ts: now - 4000 },
];
const phone = [];
const sent = [];
let turnDelay = 0;
let saved = null;
g._setDeps({ query: async () => (saved ? { rows: [{ data: saved, updated_at: 1 }] } : { rows: [] }), upsert: async (t, id, data) => { saved = data; } });

game._setDeps({
  roster: () => ROSTER,
  game: () => g,
  query: async (sql, p) => {
    if (/FROM tg_messages/.test(sql)) return { rows: tgRows.filter((r) => r.ts > p[0]).sort((a, b) => b.ts - a.ts) };
    if (/INSERT INTO phone_notifs/.test(sql)) { if (phone.some((x) => x.n_key === p[0])) return { rows: [] }; phone.push({ id: phone.length + 1, n_key: p[0], app: p[1], title: p[2], body: p[3], ts: p[4] }); return { rows: [{ id: phone.length }] }; }
    if (/FROM phone_notifs/.test(sql)) return { rows: phone.filter((x) => x.ts > p[0]) };
    throw new Error(`unexpected sql ${sql}`);
  },
  tgUser: () => ({ feed: async (since) => [{ id: 9, peer_id: '55', chat_title: null, sender: 'Mom', body: 'Call me', is_group: false, muted: false, ts: now - 3000 }].filter((m) => m.ts > since) }),
  sentinel: async () => [{ key: 'elevenlabs', label: 'ElevenLabs', msg: 'out of characters', since: now - 2000 }, { key: 'old', label: 'Old', msg: 'x', since: 1 }],
  runTurn: async (persona, text) => { await new Promise((r) => setTimeout(r, turnDelay)); return { text: `${persona} heard: ${text}`, footer: '✓ saved', confirms: [] }; },
  serialize: (p, fn) => fn(),
  tg: () => ({ OWNER_ID: 42, botFor: (id) => (id === 'ara' || id === 'haven' ? { isConfigured: () => true, sendMessage: async (c, t) => { sent.push({ id, t }); } } : null) }),
  sendTurnResult: async (persona, bot, chat, result) => { await bot.sendMessage(chat, result.text); },
  syncedRows: async (t) => ({
    hud_state: [{ empire_score: 72, streak: 4, word_of_day: 'Grit', morning_routine: JSON.stringify([{ id: 'r1', label: 'Pray' }, { id: 'r2', label: 'Run' }]), morning_routine_done: JSON.stringify({ r1: true }), batman_template: '[]', news_brief: 'Brief' }],
    tasks: [{ sync_id: 't1', title: 'File taxes', due_date: '2000-01-01', completed: false }, { sync_id: 't2', title: 'Done', completed: true, completed_at: new Intl.DateTimeFormat('en-CA', { timeZone: 'America/New_York' }).format(new Date()) }],
    business_targets: [{ business: 'Empire Digital', target: 5000, sort_order: 1 }],
    revenue: [{ business: 'Empire Digital', amount: 497, date: new Intl.DateTimeFormat('en-CA', { timeZone: 'America/New_York' }).format(new Date()), type: 'income' }],
  }[t] || (t === 'trades' ? (() => { throw new Error('trades table down'); })() : [])),
  getSetting: async () => '0',
  workers: async () => [{ id: 'w1', title: 'Fix', percent: 50 }],
  jobs: async () => [],
  calendar: async () => '9 AM Dentist',
  weather: async () => '41°F clear',
});

const app = express();
app.use(express.json());
app.use('/game', game);
const srv = app.listen(0);
const base = `http://127.0.0.1:${srv.address().port}/game`;
const call = async (path, opts = {}) => { const r = await fetch(base + path, { headers: { 'content-type': 'application/json' }, ...opts, body: opts.body ? JSON.stringify(opts.body) : undefined }); return { status: r.status, body: await r.json() }; };

(async () => {
  // Save / load, money from the phone.
  assert.strictEqual((await call('/state', { method: 'PUT', body: { state: [1] } })).status, 400);
  let r = await call('/state', { method: 'PUT', body: { state: { player: 'tarell', relationships: { ara: { friend: 10, romance: 0 } } } } });
  assert.strictEqual(r.body.state.player, 'tarell');
  r = await call('/money', { method: 'POST', body: { field: 'pocket', amount: '120', note: 'payday' } });
  assert.strictEqual(r.body.money.pocket, 120);
  assert.strictEqual(r.body.entry.by, 'game');
  assert.strictEqual((await call('/money', { method: 'POST', body: { field: 'x', amount: 1 } })).status, 400);
  r = await call('/state');
  assert.strictEqual(r.body.state.relationships.ara.friend, 10, 'money set kept the rest of the save');

  // Talk: quick reply inline; the exchange also goes out on Telegram.
  assert.strictEqual((await call('/talk/nobody', { method: 'POST', body: { text: 'hi' } })).status, 404);
  assert.strictEqual((await call('/talk/ara', { method: 'POST', body: { text: '  ' } })).status, 400);
  r = await call('/talk/haven', { method: 'POST', body: { text: 'how much water today?' } });
  assert.strictEqual(r.body.reply, 'haven heard: how much water today?');
  await new Promise((x) => setTimeout(x, 30));
  assert(/🎮 You, in Empire City: "how much water today\?"/.test(sent[0].t) && sent[1].t === 'haven heard: how much water today?', JSON.stringify(sent));
  // A persona with no bot goes out on A.R.A.'s, named.
  sent.length = 0;
  await call('/talk/talon', { method: 'POST', body: { text: 'gold?' } });
  await new Promise((x) => setTimeout(x, 30));
  assert(sent.every((s) => s.id === 'ara') && /\(to T\.A\.L\.O\.N\.\)/.test(sent[0].t));
  // A long turn: pending, then the result.
  process.env.GAME_TALK_WAIT_MS = '20'; turnDelay = 80;
  r = await call('/talk/ara', { method: 'POST', body: { text: 'long one' } });
  assert(r.body.pending, JSON.stringify(r.body));
  assert.strictEqual((await call(`/talk/result/${r.body.pending}`)).body.done, false);
  await new Promise((x) => setTimeout(x, 120));
  r = await call(`/talk/result/${r.body.pending}`);
  assert.deepStrictEqual([r.body.done, r.body.reply], [true, 'ara heard: long one']);
  assert.strictEqual((await call('/talk/result/nope')).status, 404);

  // Phone notifications: stored once.
  assert.strictEqual((await call('/phone-notify', { method: 'POST', body: {} })).status, 400);
  r = await call('/phone-notify', { method: 'POST', body: { app: 'Cash App', title: 'You received $50', text: 'From Dion', t: now - 1000, key: 'k1' } });
  assert.deepStrictEqual(r.body, { ok: true, dup: false });
  assert.strictEqual((await call('/phone-notify', { method: 'POST', body: { app: 'Cash App', key: 'k1', title: 'again' } })).body.dup, true);

  // Feed: personas, his Telegram, phone, sentinel; oldest first; since filters.
  r = await call('/feed?since=0');
  assert.deepStrictEqual(r.body.items.map((i) => i.source), ['sentinel', 'persona', 'persona', 'telegram', 'sentinel', 'phone'], 'first load: still-open findings too');
  r.body.items.shift();
  assert.strictEqual(r.body.items[0].text, '📈 T.A.L.O.N. opened gold', 'marker removed');
  assert.strictEqual(r.body.items[1].title, 'H.A.V.E.N.');
  assert.strictEqual(r.body.items[2].from, 'Mom');
  r = await call(`/feed?since=${now - 2500}`);
  assert.deepStrictEqual(r.body.items.map((i) => i.source), ['sentinel', 'phone']);

  // HUD: every section, a failing one alone.
  r = await call('/hud');
  const h = r.body;
  assert.deepStrictEqual(h.score, { score: 72, streak: 4 });
  assert.deepStrictEqual([h.routine.done, h.routine.total], [1, 2]);
  assert.deepStrictEqual([h.tasks.open, h.tasks.doneToday, h.tasks.list[0].overdue], [1, 1, true]);
  assert.deepStrictEqual(h.businesses, [{ name: 'Empire Digital', target: 5000, revenue: 497 }]);
  assert(/trades table down/.test(h.trading.error), 'a failing section is its own error');
  assert.strictEqual(h.calendar.text, '9 AM Dentist');
  assert.strictEqual(h.money.pocket, 120);
  assert.strictEqual(h.daily.word, 'Grit');
  srv.close();
  console.log('game route ok');
})().catch((e) => { console.error(e); srv.close(); process.exit(1); });
