// node server/scripts/test-ara-delegates.js — he tells A.R.A. to build, J.A.R.V.I.S. starts it at once, no card (owner,
// 2026-12-19: "She is my delegater… she keeps coming back to me saying is not started and giving me confirm cards after i
// said start"). Everything runs through the real runInjections / startGate; only the model, GitHub and database are faked.
process.env.WORKER_POLL_MS = '100000'; process.env.GITHUB_TOKEN = 'test';
const Module = require('module'); const assert = require('assert');
const settings = {}; let chat = []; const pending = [];
const query = async (sql, a) => {
  if (/INSERT INTO tg_pending/.test(sql)) { pending.push(a); return { rows: [{ id: 'p1' }] }; }
  if (/persona IN \('ara','jarvis'\)/.test(sql)) return { rows: chat.slice().reverse() };
  if (/FROM tg_messages/.test(sql)) return { rows: chat.filter((r) => r.role === 'assistant').slice(-4).reverse() };
  return { rows: [] };
};
const load = Module._load;
Module._load = function (req, parent, ...rest) {
  if (req === './db' || req === '../db') return { query };
  if (req === './syncStore') return { getSetting: async (k, f) => (k in settings ? settings[k] : f), setSetting: async (k, v) => { settings[k] = String(v); }, newId: () => 'abcdef123456789abc', getRow: async () => null, getRows: async () => [] };
  return load.call(this, req, parent, ...rest);
};
const W = require('../workers'); const R = require('../personaRuntime'); const J = require('../intentJudge');
let ordered = 'ORDERED', her = 'JARVIS', go = 'NO', down = false; const asks = [];
J._setAsk(async (system, user) => {
  asks.push({ system, user }); if (down) throw new Error('model down');
  if (system === W.ORDER_SYSTEM) return ordered;
  if (/HER or JARVIS/.test(system)) return her;
  return go;
});
const dispatched = [];
W._setDeps({ gh: async (p, o) => { dispatched.push(p); if (/\/issues$/.test(p)) return { number: 500 + dispatched.length, html_url: 'https://x/1' }; return {}; }, repo: () => ({ owner: 'x', repo: 'y' }), tell: async () => {}, voice: async () => {}, query });
const jobs = () => Object.values(W._list()); const clear = () => { for (const k of Object.keys(W._list())) delete W._list()[k]; pending.length = 0; asks.length = 0; };
const run = (text, who, o = {}) => { const sink = { confirms: [], media: [], relayed: [] }; return R.runInjections(text, who, { asked: o.asked ?? ORDER, depth: o.depth ?? 0, sink }).then((out) => ({ out: String(out), sink })); };
const ORDER = 'A.R.A., go to Jarvis and get the website list, then have him build the whole thing. Start it now.';
const T = now => [{ persona: 'ara', role: 'user', content: ORDER, ts: now - 5000 }, { persona: 'ara', role: 'assistant', content: 'Handing it to Jarvis.', ts: now - 4000 }, { persona: 'jarvis', role: 'user', content: '[A HAND-OFF from A.R.A.] He said build it', ts: now - 3000 }];

(async () => {
  const log = console.log; console.log = () => {};
  chat = T(Date.now()); await W.list();
  // 1 — handed over by A.R.A. (depth 1): starts, his job, no card
  let r = await run('[WORKER_START: code | Empire website list | Build every item on the list]', 'jarvis', { depth: 1 });
  assert.match(r.out, /✓ started as #\d+/); assert.strictEqual(jobs().length, 1); assert.ok(jobs()[0].owner !== 'ara', 'J.A.R.V.I.S.\'s job');
  assert.strictEqual(r.sink.confirms.length + pending.length, 0, 'no Confirm card'); assert.strictEqual(r.sink.started, 1);
  const q = asks.find((a) => a.system === W.ORDER_SYSTEM).user;
  assert.ok(q.includes('have him build the whole thing') && q.includes('Build every item'), 'judged on his words and the job');
  assert.ok(!q.includes('He said build it'), 'a hand-off text is never evidence of what he said');
  // 2 — the same plan again is not started twice, and is called under way
  r = await run('[WORKER_START: code | Empire website list | Build every item on the list]', 'jarvis', { depth: 1 });
  assert.match(r.out, /NOT STARTED AGAIN.*it IS under way/s); assert.strictEqual(jobs().length, 1);
  // 3 — BUILD_REQUEST from him or her is the same job, not a "File this build" card, and never runs twice
  clear(); r = await run('[BUILD_REQUEST: Empire website list\nbuild every item]', 'jarvis', { depth: 1 });
  assert.match(r.out, /^BUILD_REQUEST: ✓ started as #/); assert.strictEqual(jobs().length, 1); assert.strictEqual(pending.length, 0);
  clear(); r = await run('[BUILD_REQUEST: Empire website list build every item]\n[WORKER_START: code | Empire website list | build every item]', 'jarvis', { depth: 1 });
  assert.strictEqual(jobs().length, 1, 'both tags in one reply: one job');
  // 4 — A.R.A.'s own code tag goes to J.A.R.V.I.S. unless he told HER to build
  clear(); r = await run('[ARA_JOB_START: code | Blessed Visionary page | build the page]', 'ara');
  assert.match(r.out, /J\.A\.R\.V\.I\.S\.'s job/); assert.ok(jobs()[0].owner !== 'ara');
  clear(); her = 'HER'; go = 'YES'; r = await run('[ARA_JOB_START: code | Blessed Visionary page | build the page]', 'ara', { asked: 'No, I need YOU to build this one yourself' });
  assert.strictEqual(jobs()[0].owner, 'ara', 'told her herself: hers'); her = 'JARVIS'; go = 'NO';
  // a long dictated order with every detail counts too
  clear(); r = await run('[WORKER_START: code | Empire website list | build it]', 'jarvis', { depth: 1, asked: `${ORDER} ${'Put the Bible study link on the page. '.repeat(60)}` });
  assert.match(r.out, /✓ started/);
  // 5 — he never ordered it: nothing starts, no card, and the reason is plain
  clear(); ordered = 'NOT'; r = await run('[WORKER_START: code | New crypto site | build it]', 'jarvis', { depth: 1, asked: 'what would a crypto site cost?' });
  assert.match(r.out, /NOT STARTED.*No card was made/s); assert.strictEqual(jobs().length + pending.length, 0);
  // 6 — a bot-sent turn is never his order; a dead model starts nothing
  clear(); ordered = 'ORDERED';
  for (const asked of ['[SENT ON YOUR OWN — wake-up] build it', '', '[The server restarted]']) { r = await run('[WORKER_START: code | X site | build it]', 'jarvis', { depth: 1, asked }); assert.strictEqual(jobs().length, 0, asked); }
  const err = console.error; console.error = () => {}; down = true;
  r = await run('[WORKER_START: code | X site | build it]', 'jarvis', { depth: 1 }); assert.match(r.out, /the check that reads his messages failed/); assert.strictEqual(jobs().length, 0); down = false; console.error = err;
  // 7 — he asks J.A.R.V.I.S. why it isn't done: a question starts nothing (owner, 2026-12-19: "If I ask a question, it shouldn't
  // trigger anything. Answer my question. But if I say fix it, then they fix it"), and no card either
  clear(); r = await run('[WORKER_START: code | Empire website list | build every item]', 'jarvis', { asked: 'why is it not getting done?' });
  assert.match(r.out, /his message is a question/); assert.strictEqual(jobs().length + pending.length + r.sink.confirms.length, 0);
  clear(); r = await run('[WORKER_START: code | Empire website list | build every item]', 'jarvis', { asked: 'Why is it not getting done? Get it done.' });
  assert.match(r.out, /✓ started/); assert.strictEqual(pending.length + r.sink.confirms.length, 0);
  // 8 — a plain question with no order anywhere, to J.A.R.V.I.S. himself: still his Start card, as before
  clear(); ordered = 'NOT'; r = await run('[WORKER_START: code | Fix login | fix it]', 'jarvis', { asked: 'the login keeps failing' });
  assert.strictEqual(jobs().length, 0);
  console.log = log; console.log('test-ara-delegates: all passed'); process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
