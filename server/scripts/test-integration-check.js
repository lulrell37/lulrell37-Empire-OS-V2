// node server/scripts/test-integration-check.js — before a ship touches main, a worker checks the
// combined branch (owner, 2026-11-29). A clean git merge with a failing combined test ships nothing
// until it is fixed; a pass ships. GitHub mocked.
const Module = require('module');
const assert = require('assert');
const settings = {};
const load = Module._load;
Module._load = function (req, parent, ...rest) {
  if (req === './db') return { query: async () => ({ rows: [] }) };
  if (req === './syncStore') return { getSetting: async (k, f) => (k in settings ? settings[k] : f), setSetting: async (k, v) => { settings[k] = String(v); } };
  return load.call(this, req, parent, ...rest);
};
delete process.env.INTEGRATION_CHECK;
const W = require('../workers');
const realTimeout = global.setTimeout;
let redeployed = 0;
global.setTimeout = (fn, ms) => { if (ms === 60000) { redeployed++; return { unref() {} }; } return realTimeout(fn, ms); };

const mk = () => ({
  1: { id: '1', kind: 'code', title: 'One', status: 'done', branch: 'worker/1-a', pushed: 'pushed', createdAt: 1 },
  2: { id: '2', kind: 'code', title: 'Two', status: 'done', branch: 'worker/2-b', pushed: 'pushed', createdAt: 2 },
});
let calls, told, behave;
const setup = (b) => {
  for (const k of Object.keys(settings)) delete settings[k];
  settings.workers = JSON.stringify(mk());
  calls = []; told = []; behave = b;
  W._setDeps({ repo: () => ({ owner: 'o', repo: 'r' }), retryMs: 0, tell: async (t) => { told.push(t); },
    gh: async (p, o = {}) => {
      calls.push({ p, o });
      if (/\/issues$/.test(p) && o.method === 'POST') return new Promise(() => {}); // a worker's issue: stays running
      const r = behave(p, o); if (r instanceof Error) throw r; return r;
    } });
};
const base = (extra = () => undefined) => (p, o = {}) => {
  const x = extra(p, o); if (x !== undefined) return x;
  if (/\/compare\//.test(p)) return { files: [{ filename: 'server/x.js' }] };
  if (/\/git\/ref\/heads\/main$/.test(p)) return { object: { sha: 'm0' } };
  if (/\/git\/ref\/heads\/ship-preflight/.test(p)) return { object: { sha: 'combined1' } };
  if (/\/git\/refs$/.test(p)) return {};
  if (/\/git\/refs\/heads\//.test(p) && (o.method === 'DELETE' || o.method === 'PATCH')) return {};
  if (/\/merges$/.test(p)) return { sha: 'sha-' + o.body.head };
  return new Error('unexpected ' + p);
};
const patches = () => calls.filter((c) => /heads\/main$/.test(c.p) && c.o.method === 'PATCH');
const deletes = () => calls.filter((c) => /heads\/ship-preflight/.test(c.p) && c.o.method === 'DELETE');
const checkers = () => Object.values(W._list()).filter((w) => w.purpose === 'integration');
const until = async (fn) => { for (let i = 0; i < 300 && !fn(); i++) await new Promise((r) => realTimeout(r, 10)); assert.ok(fn(), 'timed out waiting'); };
const finish = (w, status, result, pushed = '') => { Object.assign(w, { status, endedAt: Date.now(), result, pushed }); W._report(w); };

(async () => {
  // 1. Clean merge: nothing touches main, a check worker starts on the combined branch, the receipt says so.
  setup(base());
  let out = await W.tag('WORKER_SHIP', '1, 2');
  assert.match(out, /^WORKER_SHIP: INTEGRATION CHECK running/);
  assert.match(out, /goes into main and redeploys by itself when the check passes/);
  assert.strictEqual(patches().length, 0, 'main untouched while checking');
  assert.strictEqual(deletes().length, 0, 'combined branch kept for the check');
  await until(() => checkers().length === 1 && checkers()[0].status === 'running');
  let fx = checkers()[0];
  assert.ok(/^ship-preflight-/.test(fx.branch), 'worker runs on the combined branch');
  assert.match(fx.task, /node --check/);
  assert.match(fx.task, /test-\*\.js/);
  assert.match(fx.task, /check-shadowed-calls/);
  assert.match(fx.task, /worker\/1-a, worker\/2-b/);
  assert.ok(!W._list()[1].shipped, 'not shipped yet');

  // 2. Combined test failing (clean git merge, logical clash) and the worker can't fix it in 2 rounds: nothing ships.
  finish(fx, 'failed', 'FAILED\ntest-market-structure.js: 1 failing — fooBar is not a function (renamed by worker/2-b, used by worker/1-a)');
  await until(() => checkers().length === 2); // one more round
  assert.strictEqual(told.length, 0, 'no message while round 2 runs');
  assert.match(checkers()[1].task, /EARLIER ROUND FAILED/);
  assert.match(checkers()[1].task, /fooBar is not a function/);
  await until(() => checkers()[1].status === 'running');
  finish(checkers()[1], 'failed', 'FAILED\ntest-market-structure.js still failing: fooBar is not a function');
  await until(() => told.length);
  assert.match(told[0], /FAILED — NOTHING was merged into main/);
  assert.match(told[0], /fooBar is not a function/);
  assert.strictEqual(checkers().length, 2, 'no third round');
  assert.strictEqual(patches().length, 0);
  assert.strictEqual(redeployed, 0);
  assert.ok(deletes().length >= 1, 'combined branch cleaned up');
  assert.ok(!W._list()[1].shipped && !W._list()[2].shipped);

  // 3. Failing first, fixed by round 2: the fixed combined branch ships, once, redeploys once.
  setup(base());
  await W.tag('WORKER_SHIP', '1, 2');
  await until(() => checkers().length === 1 && checkers()[0].status === 'running');
  finish(checkers()[0], 'failed', 'FAILED\ntest-x.js failing');
  await until(() => checkers().length === 2);
  await until(() => checkers()[1].status === 'running');
  finish(checkers()[1], 'done', 'DONE\nran 140 tests, 140 passed. Clash: both branches defined helper(); merged them.', 'pushed ship-preflight');
  await until(() => told.length);
  assert.strictEqual(patches().length, 1);
  assert.strictEqual(patches()[0].o.body.sha, 'combined1', 'main takes the checked combined branch');
  assert.strictEqual(patches()[0].o.body.force, false);
  assert.strictEqual(redeployed, 1);
  assert.match(told[0], /Integration check passed — it's live/);
  assert.match(told[0], /found a clash and fixed it/);
  assert.match(told[0], /140 passed/);
  assert.ok(W._list()[1].shipped && W._list()[2].shipped);
  assert.ok(Object.values(await W._integration()).every((b) => b.state === 'closed'));

  // 4. Passing straight away: ships, "no clash found".
  redeployed = 0;
  setup(base());
  await W.tag('WORKER_SHIP', '1, 2');
  await until(() => checkers().length === 1 && checkers()[0].status === 'running');
  finish(checkers()[0], 'done', 'DONE\n140/140 pass', 'no commits');
  await until(() => told.length);
  assert.match(told[0], /No clash found/);
  assert.strictEqual(patches().length, 1);
  assert.strictEqual(redeployed, 1);

  // 5. A single-branch ship gets the same check.
  redeployed = 0;
  setup(base());
  out = await W.tag('WORKER_SHIP', '1');
  assert.match(out, /INTEGRATION CHECK running/);
  assert.strictEqual(patches().length, 0);
  assert.strictEqual(calls.filter((c) => /\/merges$/.test(c.p) && c.o.body.base === 'main').length, 0);

  // 6. Main moved during the check: it is merged into the combined branch, then main takes it.
  setup(base());
  await W.tag('WORKER_SHIP', '1, 2');
  await until(() => checkers().length === 1 && checkers()[0].status === 'running');
  let n = 0;
  behave = base((p, o) => (/heads\/main$/.test(p) && o.method === 'PATCH' && ++n === 1 ? Object.assign(new Error('not a fast forward'), { status: 422 }) : undefined));
  finish(checkers()[0], 'done', 'DONE\nall pass', 'no commits');
  await until(() => told.length);
  assert.match(told[0], /passed — it's live/);
  assert.match(told[0], /main had moved/);

  // 7. INTEGRATION_CHECK=off and the spoken switch ship straight away, as before.
  process.env.INTEGRATION_CHECK = 'off';
  setup(base());
  out = await W.tag('WORKER_SHIP', '1, 2');
  assert.match(out, /2 branches merged together/);
  assert.strictEqual(checkers().length, 0);
  delete process.env.INTEGRATION_CHECK;
  setup(base());
  settings.switch_integration_check = 'off';
  out = await W.tag('WORKER_SHIP', '1, 2');
  assert.match(out, /2 branches merged together/);
  assert.strictEqual(checkers().length, 0);

  // 8. A git conflict still goes to the (combine) fixer, not the check.
  setup(base((p, o) => (/\/merges$/.test(p) && o.body.head === 'worker/2-b' ? Object.assign(new Error('Merge conflict'), { status: 409 }) : undefined)));
  out = await W.tag('WORKER_SHIP', '1, 2');
  assert.match(out, /started combining/);
  assert.strictEqual(checkers().length, 0);

  // 9. The verdict is read past the run header (2026-12-07: "**Worker #309 — done**" hid a FAILED, and it shipped).
  const runCheck = async (status, result) => {
    redeployed = 0;
    setup(base());
    await W.tag('WORKER_SHIP', '1, 2');
    await until(() => checkers().length === 1 && checkers()[0].status === 'running');
    finish(checkers()[0], status, result, 'no commits');
    await until(() => told.length || checkers().length === 2);
    return told[0] || '';
  };
  let msg = await runCheck('done', '**Worker #309 — done** · issue 295\n\nFAILED\n8 of 157 failing');
  assert.strictEqual(patches().length, 0, 'header line before FAILED must not ship');
  assert.strictEqual(checkers().length, 2, 'it goes round again');
  msg = await runCheck('done', 'PARTLY DONE\nran most tests');
  assert.strictEqual(patches().length, 0, 'PARTLY DONE blocks');
  msg = await runCheck('done', '**Worker #309 — done**\n\n**DONE**\n157 tests run, 149 passed.\nPRE-EXISTING (already failing on main, not caused by this batch): test-a.js (no database), test-b.js (no ffmpeg)\nRounds run: 1; the final round found nothing new.');
  assert.strictEqual(patches().length, 1, 'DONE with only pre-existing failures ships');
  assert.match(msg, /Integration check passed — it's live/);
  assert.match(msg, /Already failing before this push, not caused by it: test-a\.js/);
  assert.ok(!/FAILED/.test(msg), 'a pass message never contains FAILED');
  assert.ok(!/PRE-EXISTING/i.test(msg));
  msg = await runCheck('done', 'No verdict line at all, just prose.');
  assert.strictEqual(patches().length, 0, 'no verdict blocks the ship');
  assert.match(checkers()[0].task, /PRE-EXISTING/);
  assert.match(checkers()[0].task, /NEVER make the verdict FAILED/);

  // verdictOf: the one parser.
  const V = (t) => W.verdictOf(t).verdict;
  assert.strictEqual(V('**Worker #5 — done** x\n\nFAILED\nwhy'), 'FAILED');
  assert.strictEqual(V('Worker #5: finished\nPARTLY DONE: some'), 'PARTLY DONE');
  assert.strictEqual(V('DONE\n1 failed test noted'), 'DONE');
  assert.strictEqual(V('CONTINUE\nleft: x'), 'CONTINUE');
  assert.strictEqual(V('Done. everything fine'), 'DONE');
  assert.strictEqual(V('All good.\nFailed tests: none'), '', 'prose "Failed tests" and late words are not a verdict');
  assert.strictEqual(V('Summary\nTests\nSomething\nFAILED'), '', 'too deep to be the verdict');
  assert.strictEqual(V(''), '');
  assert.strictEqual(V(undefined), '');
  assert.strictEqual(W.codeStatus({ status: 'done', result: '**Worker #1 — done**\nFAILED\nx' }).status, 'failed');
  assert.strictEqual(W.codeStatus({ status: 'done', result: '**Worker #1 — done**\nPARTLY DONE\nx' }).status, 'unfinished');
  assert.strictEqual(W.codeStatus({ status: 'done', result: 'DONE\nx' }).status, 'done');
  assert.strictEqual(W.codeStatus({ status: 'done', result: 'DONE\nFAILED tests were pre-existing' }).status, 'done');
  assert.ok(!/worker/i.test(W._passBody('DONE only things I did')), 'wording stays first person');

  console.log('integration check: all pass');
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
