// node server/scripts/test-finished-jobs.js — finished jobs leave the running strip at once (owner, 2026-12-13:
// "Why do I still see things in the progress bar from old jobs that are already done?"). Covers: a job that ends is
// gone from forApp (workers and persona jobs) the moment it ends and is on the separate Finished list; a stale
// "running" entry whose GitHub run already ended is swept to its REAL end state; real running work is never swept;
// the Telegram boards, [WORKER_STATUS] and [JOBS] keep finished work under its own heading; the app's helpers
// (src/services/stripJobs.js) keep the strip and the phone's own watch / clip / build rows to work still going.
process.env.WORKER_POLL_MS = '10';
process.env.TELEGRAM_OWNER_ID = '1';
const Module = require('module');
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const settings = { switch_worker_auto_rerun: 'off' };
const load = Module._load;
Module._load = function (req, parent, ...rest) {
  if (req === './db') return { query: async () => ({ rows: [] }) };
  if (req === './syncStore') return { getSetting: async (k, f) => (k in settings ? settings[k] : f), setSetting: async (k, v) => { settings[k] = String(v); } };
  return load.call(this, req, parent, ...rest);
};
const W = require('../workers');
const J = require('../jobProgress');
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const HOUR = 3600e3;

// The app's pure helper, run in Node like test-model-pick runs its app copy.
function appStrip() {
  let src = fs.readFileSync(path.join(__dirname, '../../src/services/stripJobs.js'), 'utf8');
  const names = [...src.matchAll(/^export (?:const|function) ([A-Za-z_]+)/gm)].map((m) => m[1]);
  src = src.replace(/^export (const|function)/gm, '$1') + `\nmodule.exports={${names.join(',')}};`;
  const mod = new Module('app-stripjobs'); mod._compile(src, path.join(__dirname, 'app-stripjobs-virtual.js'));
  return mod.exports;
}

(async () => {
  // ── workers: a finished job is gone from the strip at once, on the Finished list instead ─────────────
  const now = Date.now();
  const told = [];
  const comments = { 101: [{ body: '<!-- worker-result status=done leg=1 -->\n**Worker #7 — done** · branch: pushed `worker/7-x` (1 commit(s) ahead of main)\n\nDONE\nFixed the strip.' }], 102: [] };
  const runs = { 900: { id: 900, status: 'completed', conclusion: 'success', html_url: 'https://github.com/run/900' }, 901: { id: 901, status: 'in_progress', html_url: 'https://github.com/run/901' } };
  const gh = async (p) => {
    let m = /\/issues\/(\d+)\/comments/.exec(p); if (m) return comments[m[1]] || [];
    m = /\/actions\/runs\/(\d+)$/.exec(p); if (m) return runs[m[1]];
    if (/\/actions\/runs\?/.test(p)) return { workflow_runs: [] };
    if (/\/compare\//.test(p)) return { ahead_by: 1 };
    if (/\/pulls\?/.test(p)) return [];
    throw new Error(`unexpected ${p}`);
  };
  settings.workers = JSON.stringify({
    // Marked running, but nothing runs it (the server restarted and recover() never picked it up); its GitHub run
    // ended an hour ago with a DONE report.
    7: { id: '7', kind: 'code', title: 'Stale strip job', task: 't', status: 'running', slot: 1, issue: 101, issueUrl: 'https://github.com/x/y/issues/101', runId: 900, dispatchedAt: now - 2 * HOUR, branch: 'worker/7-x', createdAt: now - 2 * HOUR, startedAt: now - 2 * HOUR, updatedAt: now - HOUR, percent: 95, leg: 1 },
    // Ended 2 minutes ago: must not be on the strip, must be on the Finished list.
    8: { id: '8', kind: 'code', title: 'Just finished', status: 'done', percent: 100, createdAt: now - HOUR, startedAt: now - HOUR, endedAt: now - 2 * 60e3, updatedAt: now - 2 * 60e3, branch: 'worker/8-y' },
    9: { id: '9', kind: 'browse', title: 'Failed browse', status: 'failed', createdAt: now - HOUR, startedAt: now - HOUR, endedAt: now - 60e3, updatedAt: now - 60e3, result: 'site down' },
    // Waiting in line and a job A.R.A. owns: neither is swept; hers never shows on his lists.
    10: { id: '10', kind: 'code', title: 'Waiting job', status: 'queued', createdAt: now - 60e3, updatedAt: now - 3 * HOUR, holdUntil: now + 10 * HOUR },
    11: { id: '11', kind: 'code', title: 'Her finished job', owner: 'ara', status: 'done', createdAt: now - HOUR, endedAt: now - 60e3 },
    // Running with no controller but touched a moment ago: too fresh to sweep (a launch in progress).
    12: { id: '12', kind: 'browse', title: 'Fresh browse', status: 'running', createdAt: now - 60e3, updatedAt: now - 10e3, attempts: 1 },
    // Cut off twice with nothing running it: ends as failed, reported, never started a third time.
    13: { id: '13', kind: 'browse', title: 'Twice cut browse', status: 'running', createdAt: now - 3 * HOUR, updatedAt: now - HOUR, attempts: 2 },
  });
  W._setDeps({ gh, repo: () => ({ owner: 'o', repo: 'r' }), slot: async () => () => {}, tell: async (t) => told.push(t), voice: async () => false, saveNote: async () => {}, onDone: () => null, db: { query: async () => ({ rows: [] }) }, board: null, browse: async () => new Promise(() => {}) });
  W._recovered(false);

  let app = await W.forApp();
  assert.deepStrictEqual(app.map((x) => x.id).sort(), ['10', '12', '13', '7'], 'the strip: only running and waiting (before the boot recovery nothing is swept)');
  assert.ok(!app.some((x) => ['done', 'failed', 'stopped', 'needs_you'].includes(x.status)), 'no ended job on the strip');
  let fin = await W.finishedForApp();
  assert.deepStrictEqual(fin.map((x) => x.id), ['9', '8'], 'Finished list: newest first, his only (A.R.A.\'s job is hers)');
  assert.strictEqual(fin[1].percent, 100);

  // ── the stale sweep, once recover() has run ──────────────────────────────────────────────────────────
  W._recovered(true);
  W.sweepStale();
  await sleep(120);
  const L = W._list();
  assert.strictEqual(L[7].status, 'done', 'the stale running job whose GitHub run ended got its REAL end state from its report');
  assert.ok(L[7].endedAt, 'with an end time');
  assert.match(L[7].result, /Fixed the strip/);
  assert.strictEqual(L[13].status, 'failed', 'cut off twice: failed, not started a third time');
  assert.match(L[13].result, /cut off twice/);
  assert.strictEqual(L[12].status, 'running', 'a fresh entry is not swept');
  assert.strictEqual(L[10].status, 'queued', 'a held job in line is not touched');
  app = await W.forApp();
  assert.ok(!app.some((x) => x.id === '7' || x.id === '13'), 'ended jobs left the strip at once');
  fin = await W.finishedForApp();
  assert.ok(fin.some((x) => x.id === '7' && x.status === 'done'), 'the swept job is on the Finished list');
  assert.ok(fin.some((x) => x.id === '13' && x.status === 'failed'));
  assert.ok(told.some((t) => /Twice cut browse/.test(t)), 'the failure was reported to him');

  // A still-running GitHub job that lost its controller is watched again, not ended.
  settings.workers = JSON.stringify({ 20: { id: '20', kind: 'code', title: 'Still going', task: 't', status: 'running', slot: 1, issue: 102, runId: 901, dispatchedAt: Date.now() - 60e3, createdAt: Date.now() - HOUR, startedAt: Date.now() - HOUR, updatedAt: Date.now() - HOUR, leg: 1 } });
  W._setDeps({ gh, repo: () => ({ owner: 'o', repo: 'r' }), slot: async () => () => {}, tell: async (t) => told.push(t), voice: async () => false, saveNote: async () => {}, onDone: () => null, db: { query: async () => ({ rows: [] }) }, board: null });
  W._recovered(true);
  await W.forApp();
  await sleep(60);
  assert.strictEqual(W._list()[20].status, 'running', 'its run is still going on GitHub: it stays running, now watched again');
  assert.ok(W._ctrls().has('20'), 'something runs it now');
  assert.strictEqual(W.sweepStale(), 0, 'and the next sweep leaves it alone');
  await W.stop('20').catch(() => {});
  await sleep(60);

  // ── [WORKER_STATUS] keeps finished work, under its own heading ─────────────────────────────────────────
  settings.workers = JSON.stringify({
    30: { id: '30', kind: 'browse', title: 'Live one', status: 'queued', createdAt: Date.now() - 60e3, holdUntil: Date.now() + HOUR },
    31: { id: '31', kind: 'browse', title: 'Done one', status: 'done', createdAt: Date.now() - HOUR, endedAt: Date.now() - 60e3 },
  });
  W._setDeps({ gh, repo: () => ({ owner: 'o', repo: 'r' }), slot: async () => () => {}, tell: async () => {}, saveNote: async () => {}, onDone: () => null, board: null });
  const st = await W.statusText();
  assert.match(st, /Running \/ waiting now:\nWaiting \(id 30\)[^\n]*Live one/);
  assert.match(st, /Finished in the last day:\n[^\n]*Done one/);
  assert.ok(st.indexOf('Live one') < st.indexOf('Finished in the last day'), 'running first, finished after its heading');

  // The Telegram board: ended lines under "Finished:", never mixed in with running ones.
  settings.workers = JSON.stringify({
    40: { id: '40', kind: 'code', title: 'Board done', status: 'done', percent: 100, createdAt: Date.now() - 2 * HOUR, startedAt: Date.now() - 2 * HOUR, endedAt: Date.now() - 60e3 },
    41: { id: '41', kind: 'code', title: 'Board waiting', status: 'queued', createdAt: Date.now() - HOUR, holdUntil: Date.now() + HOUR },
  });
  W._setDeps({ gh, repo: () => ({ owner: 'o', repo: 'r' }), slot: async () => () => {}, tell: async () => {}, saveNote: async () => {}, onDone: () => null, board: null });
  await W.list();
  const bt = W._boardText();
  assert.match(bt, /⏳ Waiting: Board waiting\n\nFinished:\n✅ Board done · done/, 'board: waiting first, then a Finished heading');

  // ── persona jobs (GET /jobs) ───────────────────────────────────────────────────────────────────────────
  delete settings.jobs; J._reset(); await J.load();
  const a = J.start('rogue', 'Clip scan: a', ['one', 'two']);
  const b = J.start('sage', 'Deep research: b', ['one']);
  assert.strictEqual((await J.forApp()).length, 2);
  J.done(a, 'clips ready');
  let items = await J.forApp();
  assert.deepStrictEqual(items.map((x) => x.id), ['job-' + b], 'a done job is gone from the strip the moment it ends');
  let jf = await J.finishedForApp();
  assert.deepStrictEqual(jf.map((x) => [x.id, x.status]), [['job-' + a, 'done']], 'and on the Finished list');
  J.cancel(b);
  assert.strictEqual((await J.forApp()).length, 0, 'a cancelled job leaves at once too');
  assert.strictEqual((await J.finishedForApp())[0].status, 'cancelled', 'newest first');
  const jobsText = await J.tag('JOBS');
  assert.match(jobsText, /nothing is running right now/);
  assert.match(jobsText, /FINISHED IN THE LAST DAY \(not running; newest first\):\n#\d+ · S\.A\.G\.E\. · "Deep research: b" · cancelled/, '[JOBS] still lists finished work, separately');

  // A job that went silent for hours (a code path that forgot done/fail) is ended; a working one and A.R.A.'s
  // mirrored background job are not.
  const c = J.start('jarvis', 'Website: stuck', ['one']);
  const e = J.start('rogue', 'Raw edit: working', ['one']);
  const g = J.start('ara', 'Her background job', ['one'], null, { kind: 'background', noEnter: true });
  const jobs = J._jobs();
  jobs[c].updatedAt = Date.now() - 7 * HOUR; jobs[g].updatedAt = Date.now() - 7 * HOUR;
  const err = console.error; const logs = []; console.error = (m) => logs.push(String(m));
  assert.strictEqual(J.sweepStale(), 1);
  console.error = err;
  assert.strictEqual(jobs[c].status, 'failed'); assert.match(jobs[c].reason, /never reported an end/);
  assert.ok(logs.some((l) => /^jobs failed: .*Website: stuck/.test(l)), 'logged for the sentinel');
  assert.strictEqual(jobs[e].status, 'running', 'a job still reporting is untouched');
  assert.strictEqual(jobs[g].status, 'running', 'A.R.A.\'s background job follows its worker, not this sweep');
  items = await J.forApp();
  assert.deepStrictEqual(items.map((x) => x.id).sort(), ['job-' + e, 'job-' + g].sort());
  jf = await J.finishedForApp();
  assert.ok(jf.some((x) => x.id === 'job-' + c && x.status === 'failed'));
  // Finished more than a day ago: off the Finished list too.
  jobs[a].endedAt = Date.now() - 25 * HOUR;
  assert.ok(!(await J.finishedForApp()).some((x) => x.id === 'job-' + a));

  // The persona boards: ended lines under their own heading.
  const PB = require('../personaBoards');
  const t = PB.textFor('ara');
  if (t) assert.ok(!/✅[\s\S]*🔧/.test(t.split('Finished:')[0] || ''), 'no finished line above the Finished heading');

  // ── the app's helpers ──────────────────────────────────────────────────────────────────────────────────
  const S = appStrip();
  const mixed = [{ id: 1, status: 'running' }, { id: 2, status: 'done', endedAt: 5 }, { id: 3, status: 'queued' }, { id: 4, status: 'failed', endedAt: 9 }, { id: 5, status: 'cancelled', endedAt: 7 }, { id: 6, status: 'needs_you', endedAt: 1 }, null];
  assert.deepStrictEqual(S.liveItems(mixed).map((x) => x.id), [1, 3], 'strip: running and waiting only, even from an older server that still sends finished ones');
  assert.deepStrictEqual(S.finishedItems(mixed).map((x) => x.id), [4, 5, 2, 6], 'Finished list: newest first');
  assert.deepStrictEqual(S.liveItems(undefined), []);
  const T = 1e12;
  const rows = S.stripLocalRows({
    watch: [{ id: 'w1', status: 'watching', updated_at: T - 60e3 }, { id: 'w2', status: 'done', updated_at: T }, { id: 'w3', status: 'queued', updated_at: T - 3 * HOUR }],
    clip: [{ id: 'c1', status: 'editing', created_at: T - 60e3 }, { id: 'c2', status: 'failed', updated_at: T }],
    build: [{ id: 'b1', state: 'working', updated_at: T }, { id: 'b2', state: 'pr_open', updated_at: T }, { id: 'b3', state: 'question', updated_at: T }, { id: 'b4', state: 'pushed', updated_at: T }, { id: 'b5', state: 'merging', updated_at: T }],
  }, T);
  assert.deepStrictEqual(rows.watch.map((r) => r.id), ['w1'], 'a done or hours-silent watch is not "working"');
  assert.deepStrictEqual(rows.clip.map((r) => r.id), ['c1']);
  assert.deepStrictEqual(rows.build.map((r) => r.id), ['b1', 'b5'], 'a PR waiting or a question is not "building"');
  // The poller's stale rule holds even when GitHub can't be reached.
  const p = S.staleLocalPatch({ status: 'watching', updated_at: T - 50 * 60e3 }, { active: ['queued', 'watching'], now: T, what: 'the watch agent' });
  assert.strictEqual(p.status, 'failed'); assert.match(p.note, /No word from the watch agent for 50 min/);
  assert.strictEqual(S.staleLocalPatch({ status: 'watching', updated_at: T - 10 * 60e3 }, { active: ['queued', 'watching'], now: T }), null, 'recent: left alone');
  assert.strictEqual(S.staleLocalPatch({ status: 'done', updated_at: 1 }, { active: ['queued', 'watching'], now: T }), null, 'already ended: left alone');
  assert.deepStrictEqual(S.staleLocalPatch({ state: 'working', updated_at: T - HOUR }, { active: ['queued', 'working'], field: 'state', now: T }), { state: 'failed' }, 'builds get only a state');
  assert.strictEqual(S.staleLocalPatch({ status: 'queued' }, { active: ['queued'], now: T }), null, 'no time at all: never guessed');
  // The panels: running first, finished after a FINISHED label.
  const po = S.panelOrder([{ id: 'd', status: 'done', updated_at: 2 }, { id: 'r', status: 'queued' }, { id: 'f', status: 'failed', updated_at: 5 }], (x) => x.status === 'queued');
  assert.deepStrictEqual(po.rows.map((x) => x.id), ['r', 'f', 'd']); assert.strictEqual(po.firstDone, 1);
  assert.strictEqual(S.panelOrder([{ status: 'queued' }], (x) => x.status === 'queued').firstDone, -1, 'no FINISHED label with nothing finished');

  // Every app file that builds the strip or a panel uses the filters (a future edit can't put done ones back).
  const read = (f) => fs.readFileSync(path.join(__dirname, '../..', f), 'utf8');
  assert.match(read('src/services/sentinel.js'), /return liveItems\(\[\.\.\.w,\.\.\.j\]\)/);
  assert.match(read('src/screens/command/NudgeBar.js'), /liveItems\(workers\)\.map/);
  assert.match(read('src/screens/CommandScreen.js'), /stripLocalRows\(\{watch:w,clip:c,build:b\}\)/);
  for (const f of ['WatchPanel', 'ClipPanel', 'BuildPanel']) assert.match(read(`src/screens/command/${f}.js`), /ordered\.firstDone&&<Text style=\{s\.finished\}>FINISHED<\/Text>/, f);
  for (const f of ['watchJobs', 'clipJobs', 'buildJobs']) assert.match(read(`src/services/${f}.js`), /staleLocalPatch\(job,/, f);
  // The routes exist.
  const idx = read('server/index.js');
  assert.ok(idx.indexOf("app.get('/workers/finished'") < idx.indexOf("app.get('/workers',"), '/workers/finished is its own route');
  assert.match(idx, /app\.get\('\/jobs\/finished'/);

  console.log('finished jobs: all ok');
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
