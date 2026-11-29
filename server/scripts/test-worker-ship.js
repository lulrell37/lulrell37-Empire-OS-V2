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
const W = require('../workers');

const mk = () => ({
  1: { id: '1', kind: 'code', title: 'One', status: 'done', branch: 'worker/1-a', pushed: 'pushed', createdAt: 1 },
  2: { id: '2', kind: 'code', title: 'Two', status: 'done', branch: 'worker/2-b', pushed: 'pushed', createdAt: 2 },
  3: { id: '3', kind: 'code', title: 'Three', status: 'done', branch: 'worker/3-c', pushed: 'pushed', createdAt: 3 },
});
let calls, behave;
const setup = (b) => {
  settings.workers = JSON.stringify(mk());
  W._setDeps({ repo: () => ({ owner: 'o', repo: 'r' }), retryMs: 0, gh: async (p, o = {}) => {
    calls.push({ p, o });
    const r = behave(p, o); if (r instanceof Error) throw r; return r;
  } });
  calls = []; behave = b;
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

  // 5. An unknown id in a list stops the whole batch.
  setup(base());
  out = await W.tag('WORKER_SHIP', '1, 99');
  assert.match(out, /NOTHING merged.*99/);
  assert.strictEqual(calls.length, 0);

  // 6. Several tags in one reply reach ship once, as one comma list.
  const PR = require('../personaRuntime');
  const real = W.tag; const seen = [];
  require.cache[require.resolve('../workers')].exports.tag = async (n, a) => { seen.push([n, a]); return 'ok'; };
  await PR.runInjections('[WORKER_SHIP: 99] [WORKER_SHIP: 102] and [WORKER_SHIP: 103]', 'jarvis', { asked: 'push it all', depth: 0 });
  require.cache[require.resolve('../workers')].exports.tag = real;
  assert.deepStrictEqual(seen, [['WORKER_SHIP', '99, 102, 103']]);

  global.setTimeout = realTimeout;
  console.log('worker ship: ok');
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
