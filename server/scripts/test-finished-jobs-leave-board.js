// node server/scripts/test-finished-jobs-leave-board.js — finished jobs leave every live progress view the
// moment they end (owner, 2026-12-16: the 15-minute linger "distracts from new jobs"): the app's strip
// (GET /jobs, GET /workers), J.A.R.V.I.S.'s worker board (code jobs included) and each persona's board.
// The finished record stays readable (jobProgress.get / all, workers' saved list and history, [WORKER_STATUS]),
// and a failure is still never left unseen (one silent note, never the board).
process.env.TELEGRAM_OWNER_ID = '1';
const Module = require('module');
const assert = require('assert');
const now = Date.now();
const code = (id, status, extra = {}) => ({ id, kind: 'code', owner: 'jarvis', title: `Job ${id} ${status}`, task: `task ${id} about the progress strip`, status, createdAt: now - 3600e3 + id, startedAt: now - 3600e3 + id, endedAt: ['running', 'queued'].includes(status) ? null : now - 1000, percent: 40, plan: [], branch: `worker/${id}-x`, result: status === 'done' ? 'DONE — fixed it' : status === 'running' ? '' : `report for ${id}`, slot: status === 'running' ? 1 : null, ...extra });
const settings = {
  switch_worker_auto_rerun: 'off',
  workers: JSON.stringify({
    1: code(1, 'running'), 2: code(2, 'queued'), 3: code(3, 'done'), 4: code(4, 'failed'), 5: code(5, 'needs_you'), 6: code(6, 'stopped'),
    7: code(7, 'queued', { rerunAt: now + 60e3, rerunReason: 'usage limit' }), // waiting to run again: still on the board
    8: code(8, 'running', { owner: 'ara' }), // A.R.A.'s: on her board, never J.A.R.V.I.S.'s
  }),
};
const load = Module._load;
Module._load = function (req, parent, ...rest) {
  if (req === './db') return { query: async () => ({ rows: [] }) };
  if (req === './syncStore') return { getSetting: async (k, f) => (k in settings ? settings[k] : f), setSetting: async (k, v) => { settings[k] = String(v); } };
  return load.call(this, req, parent, ...rest);
};
const W = require('../workers');
const J = require('../jobProgress');
const PB = require('../personaBoards');
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

(async () => {
  // ── 1. jobProgress: a job is off the live views the turn after it ends, still in the record ──
  process.env.PERSONA_TG_BOARDS = 'off';
  const boardCalls = [];
  W._setDeps({ gh: async () => ({}), repo: () => ({ owner: 'o', repo: 'r' }), slot: async () => () => {}, tell: async () => {}, saveNote: async () => {}, onDone: () => null, boardGapMs: 5, boardRefreshMs: 60e3,
    board: { ready: () => true, send: async (t) => { boardCalls.push({ op: 'send', t }); return 9; }, edit: async (id, t) => { boardCalls.push({ op: 'edit', t }); }, pin: async () => {}, unpin: async () => {}, log: async () => {} } });
  const a = J.start('rogue', 'Clip scan: stream', ['download', 'cut']);
  const b = J.start('sage', 'Deep research: pricing', ['search', 'write']);
  const c = J.start('scribe', 'Transcript: reel', ['get', 'write']);
  assert.deepStrictEqual(J.shown().map((j) => j.id).sort(), [a, b, c].sort(), 'running jobs are shown');
  J.done(a, 'three clips');
  assert.ok(!J.shown().some((j) => j.id === a), 'a done job leaves the live view at once (no 15-minute window)');
  assert.ok(!J.shown(Date.now() + 1).some((j) => j.id === a));
  assert.ok(!(await J.forApp()).some((x) => x.id === 'job-' + a), "and the app's strip");
  assert.strictEqual(J.get(a).status, 'done'); assert.strictEqual(J.get(a).result, 'three clips', 'still readable from the record');
  assert.ok(J.all().some((j) => j.id === a));
  J.fail(b, 'search refused');
  assert.ok(!J.shown().some((j) => j.id === b), 'a failed one leaves too');
  assert.strictEqual(J.get(b).reason, 'search refused');
  J.cancel(c, 'him');
  assert.ok(!J.shown().some((j) => j.id === c), 'a cancelled one leaves too');
  assert.match(await J.listText(), /nothing|no long job|running/i, '[JOBS] still works');
  assert.ok(!(await J.listText()).includes('Clip scan: stream'), '[JOBS] never lists a finished job');
  const d = J.start('ara', 'Still going', ['one']);
  assert.ok(J.shown().some((j) => j.id === d), 'a running job is NOT dropped (false-positive check)');

  // ── 2. Code jobs on J.A.R.V.I.S.'s worker board and the app strip ──
  const app = await W.forApp();
  assert.deepStrictEqual(app.map((w) => String(w.id)).sort(), ['1', '2', '7'], 'only running and waiting code jobs on the strip: ' + JSON.stringify(app.map((w) => [w.id, w.status])));
  const text = W._boardText();
  assert.match(text, /Job 1 running/); assert.match(text, /Waiting: Job 2 queued/); assert.match(text, /Waiting: Job 7 queued/);
  for (const n of [3, 4, 5, 6]) assert.ok(!text.includes(`Job ${n} `), `ended code job ${n} is off the board`);
  assert.ok(!text.includes('Job 8'), "A.R.A.'s job stays off his board");
  // Still in the saved record and history.
  const list = await W.list();
  for (const n of [3, 4, 5, 6]) assert.ok(list[n], `code job ${n} is still in the saved list`);
  const hist = await W.history('progress strip', 20);
  for (const n of ['3', '4', '5', '6']) assert.ok(hist.some((h) => String(h.id) === n), `history still has ${n}`);
  const status = await W.statusText();
  assert.match(status, /Job 3 done/, '[WORKER_STATUS] can still name a finished job');
  // A job that flips to done drops off at the next read.
  list[1].status = 'done'; list[1].endedAt = Date.now();
  assert.ok(!(await W.forApp()).some((w) => w.id === 1 || w.id === '1'), 'the turn after it completes, gone from the strip');
  assert.ok(!W._boardText().includes('Job 1 '), 'and from the board');
  list[2].status = 'running'; list[2].slot = 2;
  assert.ok((await W.forApp()).some((w) => String(w.id) === '2'), 'a waiting job that starts is still shown');
  // Everything ended: the closing edit says all done with no empty gap.
  for (const w of Object.values(list)) if (['running', 'queued'].includes(w.status) && w.owner !== 'ara') { w.status = 'done'; w.endedAt = Date.now(); }
  J.done(d, 'ok');
  const closing = W._boardText();
  assert.match(closing, /all done ✓/); assert.doesNotMatch(closing, /\n\n\n/);

  // ── 3. Persona board: the done job vanishes, the closing edit has no job lines; a failure is one note ──
  process.env.PERSONA_TG_BOARDS = '';
  J._reset();
  const calls = [];
  const last = (bot) => { const x = calls.filter((c) => c.bot === bot && (c.op === 'send' || c.op === 'edit')); return x.length ? x[x.length - 1].text : ''; };
  let mid = 100;
  const PB_DEPS = { ready: (bot) => ['ara', 'selene', 'talon'].includes(bot), gapMs: 0, refreshMs: 60e3, openAfterMs: 0, switchOn: async () => true,
    send: async (bot, text) => { calls.push({ op: 'send', bot, text }); return ++mid; }, edit: async (bot, id, text) => { calls.push({ op: 'edit', bot, id, text }); },
    pin: async (bot) => { calls.push({ op: 'pin', bot }); }, unpin: async (bot) => { calls.push({ op: 'unpin', bot }); }, log: async () => {} };
  PB._setDeps(PB_DEPS);
  const H = PB.handoff('selene', 'ara', 'Make the cover art'); H.step('Lookup: SEARCH_WEB');
  await sleep(40);
  assert.match(last('ara'), /1 running/); assert.strictEqual(last('selene'), '', 'handed-over work shows only where he asked (2026-12-22)');
  H.done('cover is made');
  await sleep(40);
  assert.match(last('ara'), /all done ✓/, 'closing edit');
  assert.doesNotMatch(last('ara'), /cover art/, 'no finished line lingers on the persona board');
  assert.doesNotMatch(last('ara'), /Waiting on/, "nor on the sender's");
  assert.strictEqual(calls.filter((c) => c.op === 'unpin').length, 1, 'the board is unpinned when it closes');
  const sentBefore = calls.filter((c) => c.op === 'send').length;
  const T = PB.handoff('talon', 'ara', 'Close gold'); T.step('Lookup: TRADE_POSITIONS'); T.fail('broker said no');
  await sleep(40);
  const notes = calls.slice(sentBefore).filter((c) => c.op === 'send');
  assert.ok(notes.some((c) => c.bot === 'ara' && /didn't finish/.test(c.text) && /broker said no/.test(c.text)), 'the failure is a one-off note: ' + JSON.stringify(notes));
  assert.ok(notes.some((c) => c.bot === 'ara' && /T\.A\.L\.O\.N\./.test(c.text)) && !notes.some((c) => c.bot === 'talon'), "only the sender's chat hears it, by name");
  assert.strictEqual(calls.filter((c) => c.op === 'pin' && c.bot === 'talon').length, 0, 'a failure note is never pinned');
  const n = calls.length; PB.kick(); await sleep(40);
  assert.strictEqual(calls.filter((c, i) => i >= n && c.op === 'send').length, 0, 'never a second note for the same failure');
  // A done or cancelled job never makes a note (false-positive check).
  const n2 = calls.length;
  const D = PB.handoff('selene', 'ara', 'quick one'); D.done('ok');
  const Cx = J.start('selene', 'Cancelled one', ['x']); J.cancel(Cx, 'him');
  await sleep(40);
  assert.ok(!calls.slice(n2).some((c) => /didn't finish/i.test(c.text || '')), 'only failures get a note');

  // A failure from before this process started (noted then, or cut off by the restart and told by
  // recover()) never gets a second note.
  const old = J.start('selene', 'Before the restart', ['x']); J.fail(old, 'cut off by a server restart');
  J.get(old).endedAt = Date.now() - 60e3;
  PB._setDeps({ ...PB_DEPS, boot: Date.now() - 1000 });
  const n3 = calls.length; PB.kick('selene'); await sleep(40);
  assert.ok(!calls.slice(n3).some((c) => /Before the restart/.test(c.text || '')), 'no note for a failure from before the restart');
  assert.deepStrictEqual(PB.failuresFor('jarvis', Date.now(), new Set()).filter((f) => f[2] === old), [], 'nor on the worker board');

  // A job the restart cut off is failed AFTER boot by jobProgress's load; recover() tells him, so no note.
  PB._setDeps({ ...PB_DEPS, boot: Date.now() - 60e3 });
  const cutId = J.start('selene', 'Cut by restart', ['x']); J.fail(cutId, 'cut off by a server restart');
  const n4 = calls.length; PB.kick('selene'); await sleep(40);
  assert.ok(!calls.slice(n4).some((c) => /Cut by restart/.test(c.text || '')), 'no note for a restart cut-off');
  assert.deepStrictEqual(PB.failuresFor('selene', Date.now(), new Set()).filter((f) => f[2] === cutId), []);

  // A.R.A.'s background-job mirror reports from her bot already (and may rerun): no extra note.
  const bg = J.start('ara', 'Her background job', ['x'], null, { kind: 'background', noEnter: true }); J.fail(bg, 'its last run failed');
  const n5 = calls.length; PB.kick('ara'); await sleep(40);
  assert.ok(!calls.slice(n5).some((c) => /Her background job/.test(c.text || '')), 'no note for a background mirror');
  assert.ok(!J.shown().some((j) => j.id === bg), 'and it is off her board');

  console.log('finished jobs leave board: all checks passed');
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
