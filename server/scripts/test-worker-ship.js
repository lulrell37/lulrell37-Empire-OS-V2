// node server/scripts/test-worker-ship.js — [WORKER_SHIP] with several branches is all or
// nothing (owner's rule 2026-11-26; 2026-11-28 a one-by-one ship merged 4 of 6). GitHub mocked.
const Module = require('module');
const assert = require('assert');
const settings = {};
const load = Module._load;
Module._load = function (req, parent, ...rest) {
  if (req === './db') return { query: async () => ({ rows: [] }) };
  if (req === './syncStore') return { getSetting: async (k, f) => (k in settings ? settings[k] : f), setSetting: async (k, v) => { settings[k] = String(v); } };
  return load.call(this, req, parent, ...rest);
};
process.env.INTEGRATION_CHECK = 'off'; // these cases are the plain ship; the check is in test-integration-check.js
process.env.SHIP_COMBINE = 'off'; // these cases are the per-branch fix path (the fallback); the combined path is in test-ship-combine.js
const W = require('../workers');

const mk = () => ({
  1: { id: '1', kind: 'code', title: 'One', status: 'done', branch: 'worker/1-a', pushed: 'pushed', createdAt: 1 },
  2: { id: '2', kind: 'code', title: 'Two', status: 'done', branch: 'worker/2-b', pushed: 'pushed', createdAt: 2 },
  3: { id: '3', kind: 'code', title: 'Three', status: 'done', branch: 'worker/3-c', pushed: 'pushed', createdAt: 3 },
});
let calls, behave, told = [];
const setup = (b) => {
  settings.workers = JSON.stringify(mk());
  W._setDeps({ repo: () => ({ owner: 'o', repo: 'r' }), retryMs: 0, tell: async (t) => { told.push(t); },
    gh: async (p, o = {}) => {
      calls.push({ p, o });
      // A conflict-fix worker opening its issue just hangs: it stays "running" until the test reports it.
      if (/\/issues$/.test(p) && o.method === 'POST') return new Promise(() => {});
      const r = behave(p, o); if (r instanceof Error) throw r; return r;
    } });
  calls = []; told = []; behave = b;
  for (const k of ['ship_pending', 'workers_seq']) delete settings[k];
};
const base = (extra = () => undefined) => (p, o) => {
  const x = extra(p, o); if (x !== undefined) return x;
  if (/\/compare\//.test(p)) return { files: [{ filename: 'server/x.js' }] };
  if (/\/git\/ref\/heads\/main$/.test(p)) return { object: { sha: 'm0' } };
  if (/\/git\/refs$/.test(p)) return {};
  if (/\/git\/refs\/heads\/ship-preflight/.test(p) && o.method === 'DELETE') return {};
  if (/\/git\/refs\/heads\/main$/.test(p) && o.method === 'PATCH') return {};
  if (/\/merges$/.test(p)) return { sha: 'sha-' + o.body.head };
  return new Error('unexpected ' + p);
};
const err = (m, status) => Object.assign(new Error(m), { status });
const redeploys = () => redeployed;
let redeployed = 0;
const realTimeout = global.setTimeout;
global.setTimeout = (fn, ms) => { if (ms === 60000) { redeployed++; return { unref() {} }; } return realTimeout(fn, ms); };
const patches = () => calls.filter((c) => /heads\/main$/.test(c.p) && c.o.method === 'PATCH');
const mainMerges = () => calls.filter((c) => /\/merges$/.test(c.p) && c.o.body.base === 'main');

(async () => {
  // 1. All clean: preflight on a temp ref, one fast-forward of main, ONE redeploy, ONE APK note.
  setup(base((p, o) => (/\/compare\//.test(p) ? { files: [{ filename: 'server/x.js' }, { filename: 'src/a.js' }] } : undefined)));
  let out = await W.tag('WORKER_SHIP', '1, 2, 3');
  assert.match(out, /3 branches merged together, in order/);
  assert.strictEqual(redeployed, 1);
  assert.strictEqual((out.match(/APK builds/g) || []).length, 1);
  assert.strictEqual((out.match(/redeploys in about a minute/g) || []).length, 1);
  const tmpMerges = calls.filter((c) => /\/merges$/.test(c.p));
  assert.deepStrictEqual(tmpMerges.map((c) => c.o.body.head), ['worker/1-a', 'worker/2-b', 'worker/3-c']);
  assert.ok(tmpMerges.every((c) => /^ship-preflight-/.test(c.o.body.base)), 'merged on the temp branch only');
  assert.strictEqual(patches().length, 1);
  assert.strictEqual(patches()[0].o.body.sha, 'sha-worker/3-c');
  assert.ok(calls.some((c) => /heads\/ship-preflight/.test(c.p) && c.o.method === 'DELETE'), 'temp ref deleted');
  assert.strictEqual(JSON.parse(settings.workers)[1].shipped > 0, true);

  process.env.SHIP_AUTO_FIX = 'off'; // cases 2 and 4 are the plain, pre-auto-fix receipts
  // 2. One conflict: nothing merged, temp ref still cleaned up, receipt names each branch.
  redeployed = 0;
  setup(base((p, o) => (/\/merges$/.test(p) && o.body.head === 'worker/2-b' ? err('GitHub: Merge conflict', 409) : undefined)));
  out = await W.tag('WORKER_SHIP', 'all');
  assert.match(out, /NOTHING merged/);
  assert.match(out, /"One" \(worker\/1-a\): ok/);
  assert.match(out, /"Two" \(worker\/2-b\): conflict/);
  assert.match(out, /"Three" \(worker\/3-c\): ok/);
  assert.match(out, /tell Mr\. Burrus before anything goes in/);
  assert.strictEqual(patches().length, 0);
  assert.strictEqual(mainMerges().length, 0);
  assert.strictEqual(redeployed, 0);
  assert.ok(calls.some((c) => /heads\/ship-preflight/.test(c.p) && c.o.method === 'DELETE'));
  assert.ok(!W._list()[1].shipped, 'nothing marked shipped');

  // 3. A 500 then success on retry; and a 500 that never clears is an error, nothing merged.
  let hit = 0;
  setup(base((p, o) => (/\/merges$/.test(p) && o.body.head === 'worker/2-b' && ++hit === 1 ? err('GitHub: Server Error', 500) : undefined)));
  out = await W.tag('WORKER_SHIP', '1,2');
  assert.match(out, /2 branches merged together/);
  assert.strictEqual(hit, 2);
  setup(base((p, o) => (/\/merges$/.test(p) && o.body.head === 'worker/2-b' ? err('GitHub: Bad Gateway', 502) : undefined)));
  out = await W.tag('WORKER_SHIP', '1,2');
  assert.match(out, /NOTHING merged/);
  assert.match(out, /"Two" \(worker\/2-b\): error — GitHub: Bad Gateway/);
  assert.strictEqual(calls.filter((c) => /\/merges$/.test(c.p) && c.o.body.head === 'worker/2-b').length, 3, 'three tries');
  assert.strictEqual(patches().length, 0);

  // 4. Single-branch ship still works, with the 5xx retry.
  redeployed = 0; hit = 0;
  setup(base((p, o) => (/\/merges$/.test(p) && ++hit === 1 ? err('GitHub: Server Error', 503) : undefined)));
  out = await W.tag('WORKER_SHIP', '3');
  assert.match(out, /"Three": merged into main/);
  assert.strictEqual(mainMerges().length, 2); // the failed try and the retry
  assert.strictEqual(redeployed, 1);
  // A single conflict is reported as before.
  setup(base((p, o) => (/\/merges$/.test(p) ? err('GitHub: Merge conflict', 409) : undefined)));
  out = await W.tag('WORKER_SHIP', '1');
  assert.match(out, /"One": NOT merged — it conflicts with main/);

  delete process.env.SHIP_AUTO_FIX;
  // 5. An unknown id in a list stops the whole batch.
  setup(base());
  out = await W.tag('WORKER_SHIP', '1, 99');
  assert.match(out, /NOTHING merged.*99/);
  assert.strictEqual(calls.length, 0);

  // 6. Several tags in one reply reach ship once, as one comma list.
  const PR = require('../personaRuntime');
  const real = W.tag; const seen = [];
  require.cache[require.resolve('../workers')].exports.tag = async (n, a) => { seen.push([n, a]); return 'ok'; };
  require('./fake-intent').install({ push: { 'push it all': 'YES', '*': 'NO' } }); // his push, judged by meaning (faked model)
  await PR.runInjections('[WORKER_SHIP: 99] [WORKER_SHIP: 102] and [WORKER_SHIP: 103]', 'jarvis', { asked: 'push it all', depth: 0 });
  require.cache[require.resolve('../workers')].exports.tag = real;
  assert.deepStrictEqual(seen, [['WORKER_SHIP', '99, 102, 103']]);

  // ── Conflict auto-fix ──────────────────────────────────────────────────────────────
  const until = async (fn) => { for (let i = 0; i < 200 && !fn(); i++) await new Promise((r) => realTimeout(r, 10)); assert.ok(fn(), 'timed out waiting'); };
  const fixers = () => Object.values(W._list()).filter((w) => w.purpose === 'rebase');
  // Finish a conflict-fix worker the way workers.js does when its run ends, then report it.
  const finishFix = async (w, status, extra = {}) => { Object.assign(w, { status, endedAt: Date.now(), result: status === 'done' ? 'DONE\nmerged main, tests pass' : 'FAILED\nnpm test: 2 failing', pushed: status === 'done' ? 'pushed worker/x' : '', ...extra }); W._report(w); };
  const conflictOn = (...heads) => base((p, o) => (/\/merges$/.test(p) && heads.includes(o.body.head) ? err('GitHub: Merge conflict', 409) : undefined));
  const waitStarted = async (n) => { await until(() => fixers().length >= n && fixers()[n - 1].status === 'running'); };

  // 7. Conflict -> worker started on its own (same branch name, no card), nothing merged; on DONE the
  //    WHOLE batch ships again, same order, one redeploy, and he is told.
  redeployed = 0;
  setup(conflictOn('worker/2-b'));
  out = await W.tag('WORKER_SHIP', '1, 2, 3');
  assert.match(out, /NOTHING merged yet/);
  assert.match(out, /started fixing it myself \(job #4/);
  assert.strictEqual(patches().length, 0);
  assert.strictEqual(redeployed, 0);
  await waitStarted(1);
  let fx = fixers()[0];
  assert.strictEqual(fx.branch, 'worker/2-b', 'pushes under the same branch name');
  assert.strictEqual(fx.kind, 'code');
  assert.match(fx.task, /merge origin\/main/);
  assert.strictEqual(JSON.parse(settings.ship_pending)[Object.keys(JSON.parse(settings.ship_pending))[0]].state, 'fixing');
  behave = base(); calls = []; // the fix landed: main takes the merge now
  await finishFix(fx, 'done');
  await until(() => told.length);
  assert.strictEqual(patches().length, 1);
  assert.deepStrictEqual(calls.filter((c) => /\/merges$/.test(c.p)).map((c) => c.o.body.head), ['worker/1-a', 'worker/2-b', 'worker/3-c']);
  assert.strictEqual(redeployed, 1);
  assert.match(told[0], /Conflict fixed and shipped/);
  assert.match(told[0], /worker\/2-b/);
  assert.ok(W._list()[1].shipped && W._list()[2].shipped && W._list()[3].shipped);
  assert.ok(Object.values(JSON.parse(settings.ship_pending)).every((b) => b.state === 'closed'));

  // 8. A failed fix (or failing tests) ships nothing and he's told why.
  redeployed = 0;
  setup(conflictOn('worker/1-a'));
  await W.tag('WORKER_SHIP', 'all');
  await waitStarted(1);
  fx = fixers()[0]; calls = [];
  await finishFix(fx, 'failed');
  await until(() => told.length);
  assert.match(told[0], /NOTHING was merged/);
  assert.match(told[0], /2 failing/);
  assert.strictEqual(patches().length, 0);
  assert.strictEqual(calls.filter((c) => /\/merges$/.test(c.p)).length, 0, 'no re-ship attempted');
  assert.strictEqual(redeployed, 0);
  assert.ok(!W._list()[1].shipped);
  // DONE but nothing pushed counts as failed too.
  setup(conflictOn('worker/1-a'));
  await W.tag('WORKER_SHIP', 'all');
  await waitStarted(1);
  await finishFix(fixers()[0], 'done', { pushed: '' });
  await until(() => told.length);
  assert.match(told[0], /pushed nothing/);

  // 9. Two rounds at most per batch: still clashing after round 2 -> stop, tell him, no third worker.
  setup(conflictOn('worker/2-b'));
  await W.tag('WORKER_SHIP', '1, 2');
  await waitStarted(1);
  await finishFix(fixers()[0], 'done');
  await until(() => fixers().length === 2); // round 2 started on its own
  assert.ok(!told.length, 'no message yet, round 2 is running');
  await waitStarted(2);
  await finishFix(fixers()[1], 'done');
  await until(() => told.length);
  assert.strictEqual(fixers().length, 2, 'no third round');
  assert.match(told[0], /NOTHING merged/);
  assert.match(told[0], /2 fix rounds/);
  assert.strictEqual(patches().length, 0);
  // 2 rounds, the second clean: ships.
  setup(conflictOn('worker/2-b'));
  await W.tag('WORKER_SHIP', '1, 2');
  await waitStarted(1);
  await finishFix(fixers()[0], 'done');
  await until(() => fixers().length === 2);
  behave = base(); await waitStarted(2);
  await finishFix(fixers()[1], 'done');
  await until(() => told.length);
  assert.match(told[0], /Conflict fixed and shipped/);
  assert.match(told[0], /round 1: worker\/2-b; round 2: worker\/2-b/);

  // 10. A restart carries on: pending batch + a fix that finished while the server was down.
  setup(conflictOn('worker/3-c'));
  await W.tag('WORKER_SHIP', '2, 3');
  await waitStarted(1);
  const fid = fixers()[0].id;
  const pendingSaved = settings.ship_pending;
  const pendingBefore = () => pendingSaved;
  const saved = JSON.parse(settings.workers);
  Object.assign(saved[fid], { status: 'done', pushed: 'pushed worker/3-c', result: 'DONE', endedAt: Date.now() });
  settings.workers = JSON.stringify(saved);
  setup(base()); settings.workers = JSON.stringify(saved); // new process: fresh deps and memory, same database
  settings.ship_pending = JSON.stringify(Object.fromEntries(Object.entries(JSON.parse(pendingBefore())).map(([k, v]) => [k, v])));
  await W._resumePending();
  await until(() => told.length);
  assert.match(told[0], /Conflict fixed and shipped/);
  assert.strictEqual(patches().length, 1);
  assert.deepStrictEqual(calls.filter((c) => /\/merges$/.test(c.p)).map((c) => c.o.body.head), ['worker/2-b', 'worker/3-c']);
  // And a fix still running at restart: nothing happens until it reports.
  setup(conflictOn('worker/3-c'));
  await W.tag('WORKER_SHIP', '2, 3');
  await waitStarted(1);
  const pend = settings.ship_pending, wk = settings.workers;
  setup(base()); settings.ship_pending = pend; settings.workers = wk;
  await W._resumePending();
  assert.strictEqual(told.length, 0);
  assert.strictEqual(calls.length, 0);

  global.setTimeout = realTimeout;
  console.log('worker ship: ok');
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
