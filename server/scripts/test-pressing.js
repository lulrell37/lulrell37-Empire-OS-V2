// node server/scripts/test-pressing.js — what he keeps pushing on goes to the front of the line (server/pressing.js, workers.toFront / pumpFor).
// Eight jobs running, he has been on one subject for an hour, the job for it is filed: it goes first, the job that started last saves its work and picks
// back up by itself. An ordinary new request waits its turn. GitHub, the database and the model are stand-ins.
const Module = require('module');
const assert = require('assert');
const settings = {};
let rows = [];
const fakeQuery = async (sql, p = []) => (/FROM tg_messages/.test(sql) && /persona IN \('jarvis','ara'\)/.test(sql) ? { rows: rows.filter((m) => m.ts > p[0]).sort((a, b) => b.ts - a.ts) } : { rows: [] });
const load = Module._load;
Module._load = function (req, parent, ...rest) {
  if (/(^|\/)db$/.test(req)) return { query: fakeQuery };
  if (/(^|\/)syncStore$/.test(req)) return { newId: () => `id${Math.random()}`, getSetting: async (k, f) => (k in settings ? settings[k] : f), setSetting: async (k, v) => { settings[k] = String(v); } };
  if (/(^|\/)decidedSoFar$/.test(req)) return { attach: async (t) => t };
  if (/(^|\/)jobLessons$/.test(req)) return { learn: async () => {}, areaOf: () => '', forJob: async () => '', fromReport: async () => {} };
  return load.call(this, req, parent, ...rest);
};
process.env.WORKER_POLL_MS = '5';
const W = require('../workers'), PR = require('../pressing'), PA = require('../pushAhead');
Object.assign(W, PA._engine(), PR._engine());
const errors = []; console.error = (...a) => errors.push(a.join(' ')); console.log = ((l) => (...a) => (/^(workers|test-pressing|ok )/.test(String(a[0])) && !/^(test-pressing|ok )/.test(String(a[0])) ? undefined : l(...a)))(console.log);
const NOW = Date.now(), MIN = 60e3;
let asked, said, front, comments, issue;
async function setup({ run = 8, answer = () => [], extra = [] } = {}) {
  for (const k of Object.keys(settings)) delete settings[k];
  rows = []; asked = []; said = []; comments = {}; issue = 500; errors.length = 0; front = answer;
  const mk = (i, x = {}) => ({ id: String(i), kind: 'code', title: `Running ${i}`, task: 't', status: 'queued', createdAt: NOW - (300 - i) * MIN, startedAt: NOW - (300 - i) * MIN, issue: i, branch: `worker/${i}-x`, dispatchedAt: NOW, runId: i, prio: 0, ...x });
  const list = {}; for (let i = 1; i <= run; i++) list[i] = mk(i); for (const x of extra) list[x.id] = mk(x.id, x);
  settings.workers = JSON.stringify(list); settings.workers_seq = '100';
  W._setDeps({ reads: true, repo: () => ({ owner: 'o', repo: 'r' }), retryMs: 0, tell: async (t) => { said.push(['told', t]); }, lead: { started: async () => null, landed: async () => {}, held: async () => {}, read: async () => null }, say: async (id, t) => { said.push([id, t]); },
    gh: async (p, o = {}) => {
      if (/\/issues$/.test(p)) return { number: ++issue, html_url: `https://x/${issue}` };
      const c = /\/issues\/(\d+)\/comments/.exec(p); if (c) { if (o.method === 'POST') return {}; return comments[c[1]] || []; }
      if (/\/actions\/runs\/\d+$/.test(p)) return { status: 'in_progress' };
      if (/\/actions\/runs\?/.test(p)) return { workflow_runs: [] };
      return {};
    } });
  PA._set({ W, query: fakeQuery, now: Date.now, ask: async () => '{"push":false,"message":0}' });
  PR._set({ W, query: fakeQuery, now: Date.now, ask: async (s, u) => { asked.push(u); const a = front(u); if (a instanceof Error) throw a; return typeof a === 'string' ? a : JSON.stringify({ front: a }); } });
  await W.list(); await W.setPrio({}); // pump: the running ones take their places
}
const L = () => W._list(), on = () => Object.values(L()).filter((w) => w.status === 'running').map((w) => w.title);
const until = async (fn, what) => { for (let i = 0; i < 600 && !fn(); i++) await new Promise((r) => setTimeout(r, 5)); assert.ok(fn(), `timed out: ${what}\n${errors.slice(-5).join('\n')}`); };
const waitsId = (u, re) => (new RegExp(`\\[id (\\d+)\\] "${re}"`).exec(u) || [])[1];
let n = 0; const ok = (w) => { n++; if (process.env.VERBOSE) console.log(`ok ${w}`); };
const TALK = [ // the same shape as the real afternoon, in other words
  [70, 'user', 'Why do I still get half finished work sent to me as ready?'], [70, 'assistant', 'It is a gap in how the reports are routed.'], [64, 'user', 'You can pause something, so why does the fix for that sit behind eight others?'], [25, 'user', 'When that one is through, push it.'],
  [24, 'assistant', 'I will push it on that word.'], [4, 'user', 'You already had my word. Why are you asking me to say push again?'], [3, 'assistant', 'The gate needs the word in the newest message.']];
const talk = () => { rows = TALK.map(([m, role, content], i) => ({ persona: 'jarvis', role, content, ts: Date.now() - m * MIN + i })); };
const ORDER = "That's what I want changed: a go-ahead I gave you earlier has to count. Get it done.";

(async () => {
  // ── the real case: eight running, an hour on this, the job for it is filed → first in line, and the newest running one makes room.
  await setup({ answer: (u) => [waitsId(u, 'Early go-ahead counts')] }); talk();
  assert.strictEqual(on().length, 8);
  let r = await W.tag('WORKER_START', 'code | Early go-ahead counts | make it hold', { asked: ORDER });
  assert.match(r, /in line/); assert.match(r, /"Early go-ahead counts" is what he has been on, so it is now FIRST in line: "Running 8", the one that started last, is saving its work to give up its place/);
  assert.match(asked[0], /MR\. BURRUS: You already had my word/); assert.match(asked[0], /a go-ahead I gave you earlier has to count/, 'what he is saying right now is in it');
  assert.ok(L()[8].holdAsk && L()[8].holdAuto); assert.deepStrictEqual(said.map((x) => x[0]), ['8'], 'only that one is asked to save');
  assert.match(said[0][1], /commit everything you have/); assert.strictEqual(on().length, 8, 'never more than eight, and nothing is stopped');
  comments[8] = [{ body: '<!-- worker-result status=continue leg=1 -->\n**Worker #8 — continue** · branch: pushed worker/8-x\nCONTINUE\nhalf of it is left' }];
  const id = Object.values(L()).find((w) => w.title === 'Early go-ahead counts').id;
  await until(() => L()[id].status === 'running', 'it takes the place'); assert.strictEqual(on().length, 8);
  assert.strictEqual(L()[8].status, 'queued', 'saved and back in line, not stopped'); assert.strictEqual(L()[8].paused, 1); assert.strictEqual(L()[8].leg, 2); assert.ok(!said.some((x) => x[0] === 'told'), 'no message about it on its own');
  // a place frees: the paused one picks back up
  comments[3] = [{ body: '<!-- worker-result status=done leg=1 -->\n**Worker #3 — done** · branch: pushed worker/3-x\nDONE\nok' }];
  await until(() => L()[8].status === 'running', 'the paused one picks back up by itself'); ok('the real case');

  // ── an ordinary new request waits its turn, and nobody gives up a place.
  await setup({ answer: () => [] }); rows = [{ persona: 'jarvis', role: 'user', content: 'Good morning', ts: Date.now() - 5 * MIN }];
  r = await W.tag('WORKER_START', 'code | New hats | add hats', { asked: 'Add some new hats to the store.' });
  assert.doesNotMatch(r, /FIRST in line/); assert.strictEqual(Object.values(L()).filter((w) => w.holdAsk).length, 0); assert.ok(!Object.values(L()).some((w) => w.front)); ok('an ordinary request');
  // a free place: it just starts, no question asked
  await setup({ run: 3, answer: () => ['101'] }); r = await W.tag('WORKER_START', 'code | New hats | add hats', { asked: 'Add hats.' }); assert.match(r, /under way now/); assert.strictEqual(asked.length, 0); ok('a free place');

  // ── it was filed already and he comes back to it: his next message moves it.
  await setup({ extra: [{ id: '50', title: 'Voice backup', issue: undefined, runId: undefined, dispatchedAt: undefined }, { id: '51', title: 'Hats', issue: undefined, runId: undefined, dispatchedAt: undefined }], answer: (u) => [waitsId(u, 'Hats')] });
  let note = await PR.turn('Why are the hats still waiting? I need those now.', 'jarvis');
  assert.match(note, /MOVED TO THE FRONT[\s\S]*"Hats" is what he has been on[\s\S]*"Running 8"[\s\S]*Never stop a job to make room/); assert.deepStrictEqual(W._queued().map((w) => w.title), ['Hats', 'Voice backup']);
  assert.strictEqual(await PR.turn('thanks', 'jarvis').then((x) => (/"Hats"/.test(x) ? 'again' : '')), '', 'already first: not moved twice'); ok('his next message');

  // ── who gives up a place: never one he is on, never two at once; the next time it's another one's turn; his own jobs started by me go before his.
  await setup({ run: 7, extra: [{ id: '40', title: 'My review', purpose: 'review', createdAt: NOW - 900 * MIN, startedAt: NOW - 900 * MIN }, { id: '60', title: 'Needed', status: 'held', issue: undefined, runId: undefined, dispatchedAt: undefined }], answer: (u) => [waitsId(u, 'Needed')] }); L()[60].status = 'queued';
  await PR.turn('I need that now', 'jarvis'); assert.deepStrictEqual(Object.values(L()).filter((w) => w.holdAsk).map((w) => w.title), ['My review'], 'what I started by myself gives way first');
  await setup({ extra: [{ id: '60', title: 'Needed', issue: undefined, runId: undefined, dispatchedAt: undefined }], answer: (u) => [waitsId(u, 'Needed')] }); L()[8].paused = 1; L()[7].wasFront = Date.now();
  await PR.turn('I need that now', 'jarvis'); assert.deepStrictEqual(Object.values(L()).filter((w) => w.holdAsk).map((w) => w.title), ['Running 6']);
  await setup({ extra: [{ id: '60', title: 'Needed', issue: undefined, runId: undefined, dispatchedAt: undefined }], answer: (u) => [waitsId(u, 'Needed')] }); for (let i = 1; i <= 8; i++) L()[i].wasFront = Date.now();
  note = await PR.turn('I need that now', 'jarvis'); assert.match(note, /FIRST in line and takes the next free place/); assert.strictEqual(Object.values(L()).filter((w) => w.holdAsk).length, 0); ok('who gives up a place');

  // ── his own later order wins, and what he put off is left alone.
  await setup({ extra: [{ id: '60', title: 'Needed', issue: undefined, runId: undefined, dispatchedAt: undefined, front: NOW, prio: 9, status: 'held' }, { id: '61', title: 'Other', status: 'held', issue: undefined, runId: undefined, dispatchedAt: undefined, prio: 8 }] }); L()[60].status = L()[61].status = 'queued'; assert.deepStrictEqual(W._queued().map((w) => w.title), ['Needed', 'Other']);
  await W.setPrio({ 60: 2, 61: 1 }); assert.deepStrictEqual(W._queued().map((w) => w.title), ['Other', 'Needed']);
  await setup({ extra: [{ id: '60', title: 'Tomorrow', issue: undefined, runId: undefined, dispatchedAt: undefined, holdUntil: NOW + 3600e3 }, { id: '61', title: 'Review', purpose: 'review', issue: undefined, runId: undefined, dispatchedAt: undefined }, { id: '62', title: 'Hers', owner: 'ara', status: 'held', issue: undefined, runId: undefined, dispatchedAt: undefined }], answer: () => ['60', '61', '62'] });
  assert.strictEqual(await PR.turn('I need it now', 'jarvis'), ''); assert.strictEqual(asked.length, 0, 'nothing of his is waiting, so nothing is asked'); ok('his order');

  // ── it is on his list and has no job yet, because every place is taken: it gets its job, at the front
  await setup({ answer: (u) => [waitsId(u, 'Map fix')] }); let begun = [];
  const lead = { waitingItems: async () => [{ n: 4, title: 'Map fix', task: 'fix the map', addedAt: NOW }, { n: 5, title: 'Hats', task: 'hats', addedAt: NOW }], begin: async (n) => { begun.push(n); const w = await W.start({ kind: 'code', title: 'Map fix', task: 'fix the map' }); return { ok: true, job: w.id }; } };
  PR._set({ W, query: fakeQuery, now: Date.now, lead, ask: async (s, u) => { asked.push(u); return JSON.stringify({ front: front(u) }); } });
  note = await PR.turn('Why is the map fix still waiting, I need it now', 'jarvis'); assert.deepStrictEqual(begun, [4]); assert.match(note, /"Map fix" is what he has been on, so it is now FIRST in line: "Running 8"/); assert.strictEqual(W._queued()[0].title, 'Map fix');
  front = () => []; begun = []; assert.strictEqual(await PR.item(5, 'add hats some time'), ''); assert.deepStrictEqual(begun, []); front = (u) => [waitsId(u, 'Hats')]; assert.match(await PR.item(5, 'hats now, I keep telling you'), /FIRST in line/); ok('on his list');

  // ── A.R.A.'s own line: the one of hers that makes room is saved and picks back up too, never ended by its board line closing
  await setup({ run: 0, extra: Array.from({ length: 8 }, (_, k) => ({ id: String(k + 1), title: `Hers ${k + 1}`, owner: 'ara', prio: 0, createdAt: NOW - (300 - k) * MIN, startedAt: NOW - (300 - k) * MIN })).concat([{ id: '70', title: 'Her urgent one', owner: 'ara', status: 'held', issue: undefined, runId: undefined, dispatchedAt: undefined }]), answer: (u) => [waitsId(u, 'Her urgent one')] });
  for (let k = 1; k <= 8; k++) L()[k].issue = k; L()[70].status = 'queued'; note = await PR.turn('Ara I need that one now', 'ara'); assert.match(note, /"Hers 8"/); comments[8] = [{ body: '<!-- worker-result status=continue leg=1 -->\nCONTINUE\nrest' }];
  await until(() => L()[70].status === 'running', 'hers takes the place'); assert.strictEqual(L()[8].status, 'queued', 'saved and waiting, not stopped'); ok("A.R.A.'s line");

  // filed straight into her own line on his words: read the same way
  await setup({ run: 0, extra: Array.from({ length: 8 }, (_, k) => ({ id: String(k + 1), title: `Hers ${k + 1}`, owner: 'ara', prio: 0 })), answer: (u) => [waitsId(u, 'Hat prices')] });
  r = await W.tag('ARA_JOB_START', 'code | Hat prices | look them up', { owner: 'ara', heard: 'For the fourth time, I need that right now' }); assert.match(r, /FIRST in line/); assert.ok(!Object.values(L()).find((w) => w.title === 'Hat prices').said, 'his words are only read, as before nothing more is sent to her job');
  // a restart in the second it was giving up its place: it still goes back in line
  await setup({ run: 1, extra: [{ id: '30', title: 'Made room', status: 'held', backSoon: true }, { id: '31', title: 'He put it on hold', status: 'held' }] }); await W.recover(); await until(() => L()[30].status === 'running', 'back by itself'); assert.ok(!L()[30].backSoon); assert.strictEqual(L()[31].status, 'held');

  // ── first once, not for good: sent back to be redone much later, it waits its turn and nobody gives up a place for it
  await setup({ extra: [{ id: '60', title: 'Needed', issue: undefined, runId: undefined, dispatchedAt: undefined }], answer: (u) => [waitsId(u, 'Needed')] });
  await PR.turn('I need that now', 'jarvis'); comments[8] = [{ body: '<!-- worker-result status=continue leg=1 -->\nCONTINUE\nrest' }]; await until(() => L()[60].status === 'running', 'it got its place'); assert.ok(!L()[60].front && L()[60].wasFront); ok('first once');

  // he paused everything, or said to work on one thing only: nothing jumps, and nobody says it will
  await setup({ extra: [{ id: '60', title: 'Needed', status: 'held', issue: undefined, runId: undefined, dispatchedAt: undefined }], answer: () => ['60'] }); W.allow([]); L()[60].status = 'queued';
  assert.strictEqual(await PR.turn('I need that now', 'jarvis'), ''); assert.ok(!L()[60].front); W.allow(null); ok('paused');

  // ── the model out, a made-up id, prose, bot-sent and quoted words, other personas: the line stays as it was.
  const waiting = [{ id: '60', title: 'Needed', issue: undefined, runId: undefined, dispatchedAt: undefined }];
  for (const a of [() => new Error('limit'), () => ['999'], () => 'I think the hats', () => '{"front":"60"}']) { await setup({ extra: waiting, answer: a }); assert.strictEqual(await PR.turn('I need it now', 'jarvis'), ''); assert.ok(!L()[60].front); }
  await setup({ extra: waiting, answer: () => ['60'] });
  for (const t of ['[SENT ON YOUR OWN — a follow-up] I need it now', '[A HAND-OFF] I need it now', '', '   ']) assert.strictEqual(await PR.turn(t, 'jarvis'), '', t);
  for (const p of ['stephanie', 'selene', 'talon']) assert.strictEqual(await PR.turn('I need it now', p), '', p);
  assert.strictEqual(asked.length, 0); assert.match(await PR.turn('I need it now', 'jarvis', { save: false }), /would go first/); assert.ok(!L()[60].front, 'a silent replay moves nothing');
  process.env.PRESSING = 'off'; assert.strictEqual(await PR.turn('I need it now', 'jarvis'), ''); delete process.env.PRESSING; ok('left alone');
  console.log(`test-pressing: all ${n} groups passed`);
  process.exit(0);
})().catch((e) => { process.stderr.write(`${e.stack}\n${errors.slice(-8).join('\n')}\n`); process.exit(1); });
