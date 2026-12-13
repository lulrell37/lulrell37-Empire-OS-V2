// node server/scripts/test-ship-combine.js — a batch whose branches clash gets ONE combine worker
// on ONE branch (not one worker per branch); that branch ships once with one redeploy, the
// originals count as shipped, and every ship / conflict message from J.A.R.V.I.S.'s bot is a
// voice note first, then the text. GitHub mocked.
const Module = require('module');
const assert = require('assert');
const settings = {};
const load = Module._load;
Module._load = function (req, parent, ...rest) {
  if (req === './db') return { query: async () => ({ rows: [] }) };
  if (req === './syncStore') return { getSetting: async (k, f) => (k in settings ? settings[k] : f), setSetting: async (k, v) => { settings[k] = String(v); } };
  return load.call(this, req, parent, ...rest);
};
process.env.INTEGRATION_CHECK = 'off';
delete process.env.SHIP_COMBINE;
const W = require('../workers');

const mk = () => ({
  1: { id: '1', kind: 'code', title: 'One', status: 'done', branch: 'worker/1-a', pushed: 'pushed', createdAt: 1 },
  2: { id: '2', kind: 'code', title: 'Two', status: 'done', branch: 'worker/2-b', pushed: 'pushed', createdAt: 2 },
  3: { id: '3', kind: 'code', title: 'Three', status: 'done', branch: 'worker/3-c', pushed: 'pushed', createdAt: 3 },
});
let calls, behave, told = [], order = [];
const err = (m, status) => Object.assign(new Error(m), { status });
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
const setup = (b) => {
  settings.workers = JSON.stringify(mk());
  W._setDeps({ repo: () => ({ owner: 'o', repo: 'r' }), retryMs: 0,
    tell: async (t) => { order.push('text'); told.push(t); },
    voice: async (s) => { order.push('voice:' + s); },
    gh: async (p, o = {}) => {
      calls.push({ p, o });
      if (/\/issues$/.test(p) && o.method === 'POST') return new Promise(() => {}); // a worker's issue just hangs
      const r = behave(p, o); if (r instanceof Error) throw r; return r;
    } });
  calls = []; told = []; order = []; behave = b;
  for (const k of ['ship_pending', 'workers_seq']) delete settings[k];
};
let redeployed = 0;
const realTimeout = global.setTimeout;
global.setTimeout = (fn, ms) => { if (ms === 60000) { redeployed++; return { unref() {} }; } return realTimeout(fn, ms); };
const until = async (fn) => { for (let i = 0; i < 300 && !fn(); i++) await new Promise((r) => realTimeout(r, 10)); assert.ok(fn(), 'timed out waiting'); };
const fixers = () => Object.values(W._list()).filter((w) => w.purpose === 'rebase');
const finish = async (w, status) => { Object.assign(w, { status, endedAt: Date.now(), result: status === 'done' ? 'DONE\nAll nine merged; one clash in AGENTS.md kept both sides. Tests pass.' : 'FAILED\nnpm test: 2 failing', pushed: status === 'done' ? `pushed ${w.branch}` : '' }); W._report(w); };
const conflictOn = (...heads) => base((p, o) => (/\/merges$/.test(p) && o.body.base !== 'main' && heads.includes(o.body.head) ? err('GitHub: Merge conflict', 409) : undefined));
const patches = () => calls.filter((c) => /heads\/main$/.test(c.p) && c.o.method === 'PATCH');

(async () => {
  // 1. Two branches clash -> ONE combine worker on ONE branch, listing every branch in order.
  setup(conflictOn('worker/2-b', 'worker/3-c'));
  let out = await W.tag('WORKER_SHIP', '1, 2, 3');
  assert.match(out, /NOTHING merged yet/);
  assert.match(out, /started combining/);
  await until(() => fixers().length === 1 && fixers()[0].status === 'running');
  assert.strictEqual(fixers().length, 1, 'one worker, not one per branch');
  const fx = fixers()[0];
  assert.match(fx.branch, /^worker\/combined-/);
  const t = fx.task;
  assert.ok(t.indexOf('worker/1-a') < t.indexOf('worker/2-b') && t.indexOf('worker/2-b') < t.indexOf('worker/3-c'), 'branches in order');
  assert.match(t, /never rebase|Never rebase/);
  assert.strictEqual(patches().length, 0);
  assert.strictEqual(redeployed, 0);

  // 2. It finishes: the ONE combined branch ships (one merge into main, one redeploy), originals are shipped, voice then text.
  behave = base(); calls = []; order = [];
  await finish(fx, 'done');
  await until(() => told.length);
  const mainMerges = calls.filter((c) => /\/merges$/.test(c.p));
  assert.deepStrictEqual(mainMerges.map((c) => c.o.body.head), [fx.branch], 'only the combined branch is merged');
  assert.strictEqual(mainMerges[0].o.body.base, 'main', 'merged straight into main as one branch');
  assert.strictEqual(redeployed, 1, 'one redeploy');
  assert.match(told[0], /Conflict fixed and shipped/);
  assert.match(told[0], /I merged all 3 branches/);
  assert.ok(W._list()[1].shipped && W._list()[2].shipped && W._list()[3].shipped, 'originals count as shipped');
  assert.ok(/^voice:/.test(order[0]) && order[order.length - 1] === 'text', 'voice note first, then the text: ' + order.join(' | '));
  assert.ok(!/https?:|worker\//.test(order[0]), 'the spoken version has no urls or branch names');

  // 3. A failed combine ships nothing, he's told (voice then text).
  redeployed = 0;
  setup(conflictOn('worker/1-a', 'worker/2-b'));
  await W.tag('WORKER_SHIP', '1, 2, 3');
  await until(() => fixers().length === 1 && fixers()[0].status === 'running');
  behave = base(); calls = [];
  await finish(fixers()[0], 'failed');
  await until(() => told.length);
  assert.match(told[0], /couldn't fix a conflict/);
  assert.strictEqual(patches().length, 0);
  assert.strictEqual(redeployed, 0);
  assert.ok(/^voice:/.test(order[0]) && order[order.length - 1] === 'text');

  // 4. One branch alone still gets its own fix on its own branch name.
  setup(base((p, o) => (/\/merges$/.test(p) ? err('GitHub: Merge conflict', 409) : undefined)));
  out = await W.tag('WORKER_SHIP', '2');
  assert.match(out, /I started fixing/);
  await until(() => fixers().length === 1);
  assert.strictEqual(fixers()[0].branch, 'worker/2-b');

  // 5. SHIP_COMBINE=off falls back to one worker per branch.
  process.env.SHIP_COMBINE = 'off';
  setup(conflictOn('worker/2-b', 'worker/3-c'));
  out = await W.tag('WORKER_SHIP', '1, 2, 3');
  await until(() => fixers().length === 2);
  assert.deepStrictEqual(fixers().map((w) => w.branch).sort(), ['worker/2-b', 'worker/3-c']);
  delete process.env.SHIP_COMBINE;

  // 6. The spoken note drops emoji, links, branches and ids.
  const sp = W._spokenNote('🔧 Ship stopped — a conflict could not be fixed. NOTHING was merged into main.\n\nBatch: worker/1-a, worker/2-b\n\nSee https://github.com/o/r/issues/5 for #5.');
  assert.ok(!/🔧|https|worker\/|#5/.test(sp) && /Ship stopped/.test(sp) && /merged into main/.test(sp), sp);
  const sp2 = W._spokenNote('✅ Integration check passed — live now.\n\nChecked 3 branches. One clash found and fixed. Redeploying now; the app needs a new build.\n\nBatch: worker/1-a, worker/2-b\nReport: https://github.com/o/r/issues/7');
  assert.ok(/Integration check passed/.test(sp2) && /One clash found and fixed/.test(sp2) && /new build/.test(sp2) && !/Batch|worker\/|https|✅/.test(sp2), sp2);
  const long = W._spokenNote('🔧 Ship stopped.\n\n' + 'Another full sentence here. '.repeat(100));
  assert.ok(long.length <= W.VOICE_MAX && /Another full sentence here\. The rest is in the written report\.$/.test(long), 'long note capped at about a minute, at a sentence end (owner 2026-12-13): ' + long.length);
  const short = W._spokenNote('🔧 Conflict fixed and shipped.');
  assert.ok(!/The rest is in/.test(short), 'no padding when nothing was cut');
  console.log('ship combine: ok');
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
