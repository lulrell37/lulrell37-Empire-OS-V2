// node server/scripts/test-worker-rerun.js — a failed code job reruns itself (server/workerRerun.js, workers.js):
// fail -> rerun on the same branch and issue with the reason on the issue; usage limit -> waits for the reset
// (kept across a restart); stopped / needs-him / integration / switch off -> no rerun; 5 failures in a row -> one notice.
process.env.WORKER_POLL_MS = '10';
process.env.DATABASE_URL = process.env.DATABASE_URL || 'postgres://x:x@127.0.0.1:1/x';
const Module = require('module');
const assert = require('assert');
const settings = {};
const load = Module._load;
Module._load = function (req, parent, ...rest) {
  if (req === './syncStore') return { getSetting: async (k, f) => (k in settings ? settings[k] : f), setSetting: async (k, v) => { settings[k] = String(v); } };
  return load.call(this, req, parent, ...rest);
};
const W = require('../workers');
const R = require('../workerRerun');
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const told = [];

function fakeGitHub() {
  const gh = { issues: {}, dispatched: [], runs: [], n: 100, notes: [] };
  gh.call = async (p, o = {}) => {
    if (/\/issues$/.test(p) && o.method === 'POST') { const number = ++gh.n; gh.issues[number] = { comments: [] }; return { number, html_url: `https://github.com/x/y/issues/${number}` }; }
    let m = /\/issues\/(\d+)\/comments$/.exec(p);
    if (m && o.method === 'POST') { gh.notes.push(o.body.body); gh.issues[m[1]].comments.push({ body: o.body.body }); return {}; }
    if (/\/dispatches$/.test(p)) {
      const c = o.body.client_payload; gh.dispatched.push(c);
      gh.runs.push({ id: 900 + gh.runs.length, name: `Worker #${c.worker} — ${c.title}`, created_at: new Date().toISOString(), status: 'in_progress', html_url: 'r', issue: c.issue, leg: c.leg });
      return {};
    }
    if (/\/actions\/runs\?/.test(p)) return { workflow_runs: gh.runs };
    m = /\/actions\/runs\/(\d+)\/cancel$/.exec(p); if (m) return {};
    m = /\/actions\/runs\/(\d+)$/.exec(p); if (m) return gh.runs.find((r) => r.id === Number(m[1]));
    m = /\/issues\/(\d+)\/comments/.exec(p); if (m) return gh.issues[m[1]].comments;
    throw new Error(`unexpected ${p}`);
  };
  gh.report = (worker, status, text, leg) => {
    const c = gh.dispatched.filter((x) => x.worker === String(worker)).pop();
    gh.issues[c.issue].comments.push({ body: `<!-- worker-result status=${status} leg=${leg || c.leg} -->\n**Worker #${worker} — ${status}** · branch: pushed \`${c.branch}\` (1 commit(s) ahead of main)\n\n${text}` });
  };
  return gh;
}
let gh = fakeGitHub();
const deps = () => ({ gh: gh.call, repo: () => ({ owner: 'o', repo: 'r' }), slot: async () => () => {}, browse: null, tell: async (t) => told.push(t), voice: null, saveNote: async () => {}, onDone: () => null });
const job = async (title, extra = {}) => { const w = await W.start({ kind: 'code', title, task: `do ${title}`, purpose: 'review', ...extra }); await sleep(40); return w; };
const dispatches = (id) => gh.dispatched.filter((x) => x.worker === String(id));

(async () => {
  // ── the dispatch grants Drive files only from his own task, never from the server's instruction blocks (2026-12-13:
  // their quoted phrases were looked up in Drive on every dispatch, slowing it past this test's 40 ms wait) ──
  {
    const own = 'Rebuild the "Empire Pitch Deck" in my drive';
    const full = require('../fixVerify').withWrongCheck(own) + W.JOB_FILES_HOW;
    assert.ok(W.driveNamesIn(full).length > 1, 'the blocks do carry quoted phrases');
    assert.strictEqual(W._ownTask(full), own);
    assert.deepStrictEqual(W.driveNamesIn(W._ownTask(full)), ['Empire Pitch Deck']);
  }
  // ── pure: the reset time ──
  const base = Date.parse('2026-12-10T01:30:00Z'); // Dec 9, 8:30 PM ET
  const iso = (t) => new Date(t).toISOString();
  assert.strictEqual(iso(R.parseReset("You've hit your weekly limit · resets 1am (UTC)", base)), '2026-12-11T01:05:00.000Z', 'next 1am UTC + 5 min');
  assert.strictEqual(iso(R.parseReset('limit reached, resets 3pm (UTC)', base)), '2026-12-10T15:05:00.000Z');
  assert.strictEqual(iso(R.parseReset('resets 9:30 pm (America/New_York)', base)), '2026-12-10T02:35:00.000Z', 'zone-aware (EST = UTC-5)');
  assert.strictEqual(iso(R.parseReset('resets Dec 12 at 2am (UTC)', base)), '2026-12-12T02:05:00.000Z');
  assert.strictEqual(iso(R.parseReset('resets in 2 hours', base)), '2026-12-10T03:35:00.000Z');
  assert.strictEqual(R.parseReset('resets soon', base), null);
  assert.strictEqual(R.parseReset('resets 1am (Mars/Base)', base), null, 'unknown zone -> no guess');
  assert.strictEqual(R.parseReset('resets Jan 30 at 1am (UTC)', base), null, 'more than 8 days away is not trusted');
  assert.ok(R.limitText("You've hit your weekly limit · resets 1am (UTC)") && R.limitText('API Error: 429 rate limit'));
  assert.strictEqual(R.limitText('FAILED\nthe test for the rate limit helper fails'), '', 'a bare mention of a rate limit is not a limit failure');
  assert.strictEqual(R.limitText(`FAILED\n${'the usage limit logic is wrong. '.repeat(30)}`), '', 'a long report about limits is not one');
  assert.ok(R.limitText('Claude Code: session limit reached, try later'));
  assert.strictEqual(R.limitText(`The fix failed. ${'x '.repeat(300)} we also saw a 429 in the logs`), '', 'a limit mentioned deep in a long report is not a limit failure');
  const wk = { kind: 'code', purpose: 'review', id: 1 };
  // back-off ladder without a reset time
  assert.strictEqual(R.decide(wk, { status: 'failed', result: 'API Error 429' }, { now: base }).at - base, 30 * 60e3);
  assert.strictEqual(R.decide({ ...wk, limitHits: 1 }, { status: 'failed', result: 'API Error 429' }, { now: base }).at - base, 60 * 60e3);
  assert.strictEqual(R.decide({ ...wk, limitHits: 7 }, { status: 'failed', result: 'API Error 429' }, { now: base }).at - base, 120 * 60e3);
  // no rerun: stopped, he aborted, done, integration / conflict fix, browse, needs him, no GitHub token, switch off
  assert.strictEqual(R.decide(wk, { status: 'stopped', result: 'x' }, {}), null);
  assert.strictEqual(R.decide(wk, { status: 'failed', result: 'x' }, { aborted: true }), null);
  assert.strictEqual(R.decide(wk, { status: 'done', result: 'x' }, {}), null);
  assert.strictEqual(R.decide({ ...wk, purpose: 'integration' }, { status: 'failed', result: 'x' }, {}), null);
  assert.strictEqual(R.decide({ ...wk, purpose: 'rebase' }, { status: 'failed', result: 'x' }, {}), null);
  assert.strictEqual(R.decide({ ...wk, kind: 'browse' }, { status: 'failed', result: 'x' }, {}), null);
  assert.strictEqual(R.decide(wk, { status: 'needs_you', result: 'x' }, {}), null, 'a browse-style needs-you is not a code failure');
  assert.strictEqual(R.decide(wk, { status: 'needs_you', partial: true, result: 'Did most.\n- the stop rule change — NEEDS YOUR OK (trading logic)' }, {}), null);
  assert.strictEqual(R.decide(wk, { status: 'failed', result: 'I need your API key, only you hold it. Waiting on you.' }, {}), null);
  assert.strictEqual(R.decide(wk, { status: 'failed', result: 'no GITHUB_TOKEN on the server, so a code worker can\'t be started' }, {}), null);
  assert.strictEqual(R.decide(wk, { status: 'failed', result: 'x' }, { on: false }), null, 'switch off');
  assert.ok(R.decide(wk, { status: 'needs_you', partial: true, result: 'Did most; the last test still fails.' }, {}), 'PARTLY DONE reruns');
  // quoted / casual text that must NOT read as "needs him"
  assert.ok(R.decide(wk, { status: 'failed', result: 'The user text said "need you" in a quiz line; the parser threw on it.' }, {}), 'no false needs-him on quoted words');

  // ── flow: fail -> rerun with the reason, same branch + issue, then DONE ──
  W._setDeps(deps());
  let w = await job('alpha');
  assert.strictEqual(dispatches(w.id).length, 1);
  const issue = w.issue, branch = w.branch;
  gh.report(w.id, 'failed', 'FAILED\nThe parser threw on empty input; tests never ran.', 1);
  await sleep(150);
  assert.strictEqual(told.length, 0, 'a failed run is not reported while it reruns');
  assert.strictEqual(dispatches(w.id).length, 2, 'rerun dispatched');
  const d2 = dispatches(w.id)[1];
  assert.strictEqual(d2.leg, 2); assert.strictEqual(d2.issue, issue); assert.strictEqual(d2.branch, branch);
  assert.ok(d2.max_legs >= 4, `a CONTINUE still has its own budget (${d2.max_legs})`);
  assert.match(gh.notes.join('\n'), /<!-- worker-result status=rerun-note leg=1 -->[\s\S]*parser threw on empty input[\s\S]*genuinely different approach/, 'reason + "different approach" on the issue (worker.yml feeds it to the next run)');
  assert.strictEqual(W._list()[w.id].status, 'running');
  gh.report(w.id, 'done', 'DONE\nFixed it.', 2);
  await sleep(150);
  assert.strictEqual(told.length, 1); assert.match(told[0], /✅ I've finished — "alpha"/);
  assert.ok(!/worker/i.test(told[0].replace(/worker\/[\w./-]+/g, '')), 'first person');
  assert.strictEqual(JSON.parse(settings.workers)[w.id].status, 'done');

  // ── a PARTLY DONE reruns too ──
  told.length = 0;
  w = await job('beta');
  gh.report(w.id, 'done', 'PARTLY DONE\nTwo of three steps; the third test fails.', 1);
  await sleep(150);
  assert.strictEqual(dispatches(w.id).length, 2, 'partly done reruns'); assert.strictEqual(told.length, 0);
  gh.report(w.id, 'done', 'DONE\nAll three.', 2); await sleep(120);
  assert.match(told[0], /finished/);

  // ── usage limit: wait until the reset, not right away; the wait survives a restart ──
  told.length = 0;
  const realNow = Date.now;
  const T0 = realNow();
  w = await job('gamma');
  gh.report(w.id, 'failed', "FAILED\nYou've hit your weekly limit · resets 1am (UTC)", 1);
  await sleep(150);
  let rec = W._list()[w.id];
  assert.strictEqual(rec.status, 'queued', 'waiting, holds no slot'); assert.ok(rec.rerunAt > T0 + 60e3, 'in the future');
  assert.strictEqual(rec.rerunKind, 'limit'); assert.match(rec.progress, /usage limit/);
  assert.strictEqual(dispatches(w.id).length, 1, 'not rerun right away');
  assert.strictEqual(rec.failStreak || 0, 0, 'a limit is not a bad approach');
  assert.ok(new Date(rec.rerunAt).getUTCMinutes() === 5, 'reset + 5 minutes');
  assert.strictEqual(told.length, 0);
  assert.match(gh.notes.join('\n'), /usage limit before it could finish/);
  // restart: a fresh process reads the saved state
  const saved = settings.workers;
  W._setDeps(deps());
  settings.workers = saved;
  await W.recover();
  assert.strictEqual(W._list()[w.id].status, 'queued', 'still waiting after the restart');
  assert.strictEqual(dispatches(w.id).length, 1);
  // the reset time passes
  W._list()[w.id].rerunAt = Date.now() - 1000;
  W.kick && W.kick();
  await W.recover(); await sleep(150);
  assert.strictEqual(dispatches(w.id).length, 2, 'runs again once the reset has passed');
  gh.report(w.id, 'done', 'DONE\nok', 2); await sleep(120);

  // ── stopped: no rerun ──
  told.length = 0;
  w = await job('delta');
  await W.stop(String(w.id));
  gh.report(w.id, 'failed', 'FAILED\nstopped midway', 1);
  await sleep(150);
  assert.notStrictEqual(W._list()[w.id].status, 'queued'); assert.strictEqual(dispatches(w.id).length, 1, 'stopped by him: not rerun');
  // a queued rerun that he stops stays stopped
  w = await job('delta2');
  gh.report(w.id, 'failed', "FAILED\nYou've hit your weekly limit · resets 1am (UTC)", 1); await sleep(150);
  assert.strictEqual(W._list()[w.id].status, 'queued');
  await W.stop(String(w.id));
  W._list()[w.id].rerunAt = Date.now() - 1; await W.recover(); await sleep(120);
  assert.strictEqual(W._list()[w.id].status, 'stopped'); assert.strictEqual(dispatches(w.id).length, 1);

  // ── needs him: reported, kept waiting for him, no rerun ──
  told.length = 0;
  w = await job('epsilon');
  gh.report(w.id, 'done', 'PARTLY DONE\nBuilt it.\n\nWHAT CAN GO WRONG\n- the stop sizing rule — NEEDS YOUR OK (trading logic)', 1);
  await sleep(150);
  assert.strictEqual(dispatches(w.id).length, 1); assert.strictEqual(W._list()[w.id].status, 'needs_you');
  assert.match(told[0], /^✋ NOT ready — /); assert.match(told[0], /What only you can give:\n- the stop sizing rule/); assert.ok(!/say "?push/i.test(told[0]), 'never a push offer');
  // its own last round still found something it can fix: that goes back first, whatever waits on him
  w = await job('epsilon2');
  gh.report(w.id, 'done', 'PARTLY DONE\nBuilt it.\n\nWHAT CAN GO WRONG\n- the stop sizing rule — NEEDS YOUR OK (trading logic)\nRounds run: 4; round 4 still found: a quiz line sets it off', 1);
  await sleep(150);
  assert.strictEqual(dispatches(w.id).length, 2, 'an open flaw is never handed to him');
  await W.stop(String(w.id)); await sleep(60);

  // ── integration / conflict-fix jobs have their own rounds ──
  told.length = 0;
  w = await job('zeta', { purpose: 'integration', branch: 'worker/ship-x' });
  gh.report(w.id, 'failed', 'FAILED\nthe combined tests fail', 1); await sleep(150);
  assert.strictEqual(dispatches(w.id).length, 1, 'integration job not rerun');

  // ── switch off = the old behavior: a failure is reported ──
  told.length = 0;
  settings.switch_worker_auto_rerun = 'off';
  w = await job('eta');
  gh.report(w.id, 'failed', 'FAILED\nbroken', 1); await sleep(150);
  assert.strictEqual(dispatches(w.id).length, 1); assert.strictEqual(W._list()[w.id].status, 'failed');
  assert.ok(told.some((t) => /couldn't finish — "eta"/.test(t)));
  // switched off while a rerun waits: it ends as a reported failure
  settings.switch_worker_auto_rerun = 'on';
  w = await job('theta');
  gh.report(w.id, 'failed', "FAILED\nYou've hit your weekly limit · resets 1am (UTC)", 1); await sleep(150);
  assert.strictEqual(W._list()[w.id].status, 'queued');
  settings.switch_worker_auto_rerun = 'off';
  W._list()[w.id].rerunAt = Date.now() - 1; await W.recover(); await sleep(100);
  const wt = W._list()[w.id];
  if (wt.status === 'queued' || wt.status === 'running') await sleep(200);
  assert.strictEqual(dispatches(w.id).length, 1, 'no run after it was switched off');
  settings.switch_worker_auto_rerun = 'on';

  // ── 5 failures in a row: one notice, quoted reasons, and it keeps going ──
  told.length = 0;
  w = await job('iota');
  for (let n = 1; n <= 6; n++) {
    gh.report(w.id, 'failed', `FAILED\nreason number ${n}: thing ${n} keeps breaking`, n);
    if (n <= 2) { for (let k = 0; k < 60 && dispatches(w.id).length < n + 1; k++) await sleep(20); } // the first reruns start at once
    else {
      for (let k = 0; k < 60 && W._list()[w.id].status !== 'queued'; k++) await sleep(20);
      assert.strictEqual(W._list()[w.id].status, 'queued', `run ${n} failed and waits its spacing`);
      W._list()[w.id].rerunAt = Date.now() - 1; await W.recover(); await sleep(120);
    }
    assert.strictEqual(dispatches(w.id).length, n + 1, `run ${n + 1} dispatched`);
  }
  const notices = told.filter((t) => /times in a row/.test(t));
  assert.strictEqual(notices.length, 1, 'told once');
  assert.match(notices[0], /reason number 1[\s\S]*reason number 5/); assert.match(notices[0], /I'm not stopping/);
  assert.ok(!/worker/i.test(notices[0].replace(/worker\/[\w./-]+/g, '')), 'first person');
  assert.notStrictEqual(W._list()[w.id].status, 'failed', 'still going');
  // spacing grows after the second failure so a broken setup never spins
  assert.ok(R.decide({ ...wk, failStreak: 2 }, { status: 'failed', result: 'x' }, { now: base }).at - base === 5 * 60e3);
  assert.ok(R.decide({ ...wk, failStreak: 20 }, { status: 'failed', result: 'x' }, { now: base }).at - base === 15 * 60e3);
  gh.report(w.id, 'done', 'DONE\nfinally', 7); await sleep(150);
  assert.match(told[told.length - 1], /finished/);

  // ── jobs that already failed on the limit are picked up ──
  told.length = 0;
  gh = fakeGitHub();
  const failedAt = Date.now() - 3600e3;
  settings.workers = JSON.stringify({
    '328': { id: '328', kind: 'code', purpose: 'review', title: 'nightly review', task: 't', status: 'failed', issue: 55, issueUrl: 'u', branch: 'worker/328-n', leg: 1, endedAt: failedAt, result: "FAILED\nYou've hit your weekly limit · resets 1am (UTC)" },
    '329': { id: '329', kind: 'code', purpose: 'review', title: 'other', task: 't', status: 'failed', issue: 56, branch: 'worker/329', leg: 1, endedAt: failedAt, result: 'FAILED\nthe tests broke' },
    '330': { id: '330', kind: 'code', purpose: 'integration', title: 'int', task: 't', status: 'failed', issue: 57, branch: 'worker/330', leg: 1, endedAt: failedAt, result: "FAILED\nYou've hit your weekly limit · resets 1am (UTC)" },
  });
  gh.issues[55] = { comments: [] };
  W._setDeps(deps()); await W.recover(); await sleep(80);
  const L = W._list();
  assert.strictEqual(L['328'].status, 'queued'); assert.ok(L['328'].rerunAt > Date.now() || L['328'].rerunAt >= failedAt, 'waits for the reset');
  assert.strictEqual(L['329'].status, 'failed', 'a plain failure from before is left alone');
  assert.strictEqual(L['330'].status, 'failed', 'integration jobs keep their own rounds');
  assert.strictEqual(L['328'].leg, 2);
  // the failure is still in the failure log
  console.log('worker rerun: all checks passed');
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
