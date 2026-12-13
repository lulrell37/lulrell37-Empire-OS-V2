// node server/scripts/test-ship-machinery-gaps.js — gaps found auditing the build-and-ship machinery (worker #206, 2026-12-04):
//  1. an integration-checked ship never set off the live replay / claim-fix follow-ups;
//  2. a stopped integration check restarted itself as a "failed" round, a stopped conflict fixer left its batch hanging;
//  3. fixVerify: an entry stuck 'verifying' after a restart, and a replay pass overwriting entries filed meanwhile;
//  4. autoFix: a run lost to a restart inside its delay counted as "already looked into";
//  5. feature requests: a follow-up cut off mid-way ('answering') was never retried.
const Module = require('module');
const assert = require('assert');
const settings = {};
const followed = [], claimed = [];
const load = Module._load;
Module._load = function (req, parent, ...rest) {
  if (req === './db') return { query: async () => ({ rows: [] }) };
  if (req === './syncStore') return { getSetting: async (k, f) => (k in settings ? settings[k] : f), setSetting: async (k, v) => { settings[k] = String(v); } };
  if (req === './fixVerify' && parent && /workers\.js$/.test(parent.filename)) {
    const real = load.call(this, req, parent, ...rest);
    return { ...real, onShipped: (w, o) => { followed.push({ id: w.id, server: o && o.server }); } };
  }
  if (req === './claimCheck' && parent && /workers\.js$/.test(parent.filename)) return { onShipped: (w) => { claimed.push(w.id); } };
  return load.call(this, req, parent, ...rest);
};
delete process.env.INTEGRATION_CHECK;
const W = require('../workers');
const realTimeout = global.setTimeout;
global.setTimeout = (fn, ms) => (ms === 60000 ? { unref() {} } : realTimeout(fn, ms));

let calls, told;
const base = (p, o = {}) => {
  if (/\/compare\//.test(p)) return { files: [{ filename: 'server/x.js' }] };
  if (/\/git\/ref\/heads\/main$/.test(p)) return { object: { sha: 'm0' } };
  if (/\/git\/ref\/heads\/ship-preflight/.test(p)) return { object: { sha: 'combined1' } };
  if (/\/git\/refs$/.test(p)) return {};
  if (/\/git\/refs\/heads\//.test(p) && (o.method === 'DELETE' || o.method === 'PATCH')) return {};
  if (/\/merges$/.test(p)) return { sha: 'sha-' + o.body.head };
  return new Error('unexpected ' + p);
};
const setup = () => {
  for (const k of Object.keys(settings)) delete settings[k];
  settings.workers = JSON.stringify({
    1: { id: '1', kind: 'code', title: 'One', status: 'done', branch: 'worker/1-a', pushed: 'pushed', createdAt: 1, result: 'DONE\nREPLAY: ara | do it | works' },
    2: { id: '2', kind: 'code', title: 'Two', purpose: 'claimfix', status: 'done', branch: 'worker/2-b', pushed: 'pushed', createdAt: 2 },
  });
  calls = []; told = []; followed.length = 0; claimed.length = 0;
  W._setDeps({ repo: () => ({ owner: 'o', repo: 'r' }), retryMs: 0, tell: async (t) => { told.push(t); },
    gh: async (p, o = {}) => { calls.push({ p, o }); if (/\/issues$/.test(p) && o.method === 'POST') return new Promise(() => {}); const r = base(p, o); if (r instanceof Error) throw r; return r; } });
};
const patches = () => calls.filter((c) => /heads\/main$/.test(c.p) && c.o.method === 'PATCH');
const checkers = () => Object.values(W._list()).filter((w) => w.purpose === 'integration');
const until = async (fn) => { for (let i = 0; i < 300 && !fn(); i++) await new Promise((r) => realTimeout(r, 10)); assert.ok(fn(), 'timed out waiting'); };
const finish = (w, status, result, pushed = '') => { Object.assign(w, { status, endedAt: Date.now(), result, pushed }); W._report(w); };

(async () => {
  // 1. A passing integration check sets off the same follow-ups a direct merge does.
  setup();
  await W.tag('WORKER_SHIP', '1, 2');
  await until(() => checkers().length === 1 && checkers()[0].status === 'running');
  finish(checkers()[0], 'done', 'DONE\nall pass', 'no commits');
  await until(() => told.length);
  assert.strictEqual(patches().length, 1);
  assert.deepStrictEqual(followed.map((f) => f.id).sort(), ['1', '2'], 'every shipped worker is queued for the live replay');
  assert.ok(followed.every((f) => f.server === true), 'server files changed -> awaiting the redeploy');
  assert.deepStrictEqual(claimed, ['2'], 'a claim-fix comes back to its persona');

  // 2. He stops the integration check: nothing ships, no second round, he is told once, branch removed.
  setup();
  await W.tag('WORKER_SHIP', '1, 2');
  await until(() => checkers().length === 1 && checkers()[0].status === 'running');
  finish(checkers()[0], 'stopped', 'stopped on request');
  await until(() => told.length);
  assert.match(told[0], /Integration check stopped — NOTHING was merged/);
  assert.strictEqual(checkers().length, 1, 'a stop is not a failed round');
  assert.strictEqual(patches().length, 0);
  assert.strictEqual(followed.length, 0);
  assert.ok(calls.some((c) => /heads\/ship-preflight/.test(c.p) && c.o.method === 'DELETE'), 'temporary branch deleted');
  assert.ok(Object.values(await W._integration()).every((b) => b.state === 'closed'));
  // a normal worker he stops still reports nothing (unchanged)
  const plain = { id: '9', kind: 'code', title: 'x', status: 'stopped', purpose: '' };
  told.length = 0; W._report(plain); await new Promise((r) => realTimeout(r, 50));
  assert.strictEqual(told.length, 0, 'a plain stopped worker is still quiet');

  // 3. fixVerify: stale 'verifying' goes back in line; a pass never drops an entry filed while it ran.
  const fv = require('../fixVerify');
  const store = { list: [
    { id: 'fv-1', worker: 1, title: 'a', state: 'verifying', server: false, persona: 'ara', message: 'm', expect: 'e', shipped_at: 1, tries: 0 },
    { id: 'fv-2', worker: 2, title: 'b', state: 'pending', server: false, persona: 'ara', message: 'm2', expect: 'e', shipped_at: 1, tries: 0 },
  ] };
  const sent = [];
  fv._set({ get: async () => JSON.parse(JSON.stringify(store.list)), set: async (l) => { store.list = JSON.parse(JSON.stringify(l)); }, on: async () => true,
    run: async () => { store.list.push({ id: 'fv-3', worker: 3, title: 'c', state: 'pending', server: false, shipped_at: 2, tries: 0 }); return { text: 'ok', replay: { tags: [{ name: 'X' }] } }; },
    claude: async () => JSON.stringify({ pass: true, reason: 'ran' }), startWorker: async () => ({ id: 1 }), send: async (t) => { sent.push(t); },
    roster: () => require('../personas').ROSTER, now: () => 10, bootedAt: () => 100, fellBack: () => '' });
  await fv.verifyDue();
  assert.ok(store.list.some((e) => e.id === 'fv-3'), 'an entry filed during a replay survives');
  assert.deepStrictEqual(store.list.filter((e) => e.id !== 'fv-3').map((e) => e.state), ['verified', 'verified'], 'the stale verifying entry was replayed too');

  // 4. autoFix: scheduled-but-never-started doesn't block the next run.
  const af = require('../autoFix');
  const now = Date.now();
  assert.ok(af.shouldRun({ last_at: now - 3600e3, sig: 's', started: false }, 's', now), 'lost run (restart in the delay) is retried');
  assert.ok(!af.shouldRun({ last_at: now - 3600e3, sig: 's', started: true }, 's', now), 'a started run still blocks the same incident');
  assert.ok(!af.shouldRun({ last_at: now - 60e3, sig: 's', started: false }, 's', now), 'still inside its delay: not a lost run');
  assert.ok(!af.shouldRun({ last_at: now - 3600e3, sig: 's' }, 's', now), 'old state without the flag behaves as before');

  // 5. feature requests: 'answering' (cut off) is picked up again; a stale list never drops a newly filed request.
  const fr = require('../featureRequests');
  settings.feature_requests = JSON.stringify([{ at: 1, persona: 'ara', need: 'n', asked: 'q', worker: 5, state: 'answering', merged_at: Date.now() - 60e3 }]);
  delete process.env.FEATURE_REQUESTS;
  const routes = require('../routes/telegram');
  let asked = 0; routes.personaOutOfBand = async () => { asked++; return true; };
  await fr.followUps({ waits: [] });
  assert.strictEqual(asked, 1, 'the cut-off follow-up goes out again');
  assert.strictEqual(JSON.parse(settings.feature_requests)[0].state, 'answered');
  console.log('test-ship-machinery-gaps: ok');
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
