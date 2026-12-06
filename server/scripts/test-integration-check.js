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
  assert.match(told[0], /Integration check passed — merged into main/);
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
  assert.match(told[0], /passed — merged into main/);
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
  assert.match(out, /combine worker/);
  assert.strictEqual(checkers().length, 0);

  // 9. A check whose worker record is gone is closed and he is told, never left "checking" forever.
  setup(base());
  await W.tag('WORKER_SHIP', '1, 2');
  await until(() => checkers().length === 1);
  const gone = checkers()[0];
  delete W._list()[gone.id];
  await W._resumeIntegration();
  assert.ok(told.length === 1 && /Integration check lost — NOTHING was merged/.test(told[0]), 'told: ' + told[0]);
  assert.strictEqual(patches().length, 0);
  assert.ok(Object.values(await W._integration()).every((b) => b.state === 'closed'));
  await W._resumeIntegration();
  assert.strictEqual(told.length, 1, 'told once');

  console.log('integration check: all pass');
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
