// node server/scripts/test-engine-claim-check.js — empty claims on J.A.R.V.I.S.'s ENGINE replies (2026-12-09, issue #326:
// at 8:11 PM he said "all five are running now" and nothing proved the jobs started, because the claim check skipped
// engine replies). Telegram path: the whole runPersonaTurn with the engine, the plain model and the job desk stubbed.
// App path: followClaims (/shared/follow). Detector cases: negations, offers, questions, future, quotes, Start cards.
const Module = require('module');
const assert = require('assert');
process.env.DATABASE_URL = process.env.DATABASE_URL || 'postgres://x:x@localhost/x';
process.env.CLAIM_FIX_PER_DAY = '3';
// A claim fix starts a code job on GitHub, so file() needs the server's GitHub token (claimCheck.js); GitHub runners
// always have one, which is why this test passed there and failed anywhere else. Set it here; section 8 checks the no-token case.
const HAD_TOKEN = process.env.GITHUB_TOKEN;
process.env.GITHUB_TOKEN = 'test-token';
const S = { engine: [], plain: [], plainPrompts: [], filed: [], engineScript: [], plainScript: [], jobs: [], gate: { run: true }, tagOut: 'WORKER_START: started #7 (slot 1).' };
const load = Module._load;
Module._load = function (req, parent, ...rest) {
  if (req === './db' || req === '../db') return { query: async () => ({ rows: [] }), pool: { query: async () => ({ rows: [] }) }, init: async () => {} };
  if (req === './jarvisEngine') return { enabled: () => true, current: () => null, turn: async (t) => { S.engine.push(t); return S.engineScript.shift() || 'ok'; } };
  if (req === './workers') {
    const real = load.call(this, req, parent, ...rest);
    return new Proxy(real, { get: (t, k) => k === 'list' ? async () => S.jobs : k === 'start' ? async (o) => { S.filed.push(o); return { id: '90' }; }
      : k === 'startGate' ? async () => S.gate : k === 'tag' ? async (name) => (/^WORKER_START/.test(name) ? S.tagOut : 'ok') : t[k] });
  }
  const m = load.call(this, req, parent, ...rest);
  if (req === './llm') return new Proxy(m, { get: (t, k) => k === 'chatAs' ? async (api, model, sys, msgs) => { S.plainPrompts.push(String(msgs[msgs.length - 1].content)); S.plain.push(1); return S.plainScript.shift() || 'plain reply'; } : k === 'claudeText' ? async () => 'NO' : t[k] });
  return m;
};
const rt = require('../personaRuntime');
const C = require('../claimCheck');
const sh = require('../routes/shared');
const reset = () => { S.engine = []; S.plain = []; S.plainPrompts = []; S.filed = []; S.engineScript = []; S.plainScript = []; S.jobs = []; S.gate = { run: true }; S.tagOut = 'WORKER_START: started #7 (slot 1).'; };
const turn = (text, opts) => rt.runPersonaTurn('jarvis', text, async () => {}, opts);
const warns = (r) => String(r.footer || '');
const START5 = Array.from({ length: 5 }, (_, i) => `[WORKER_START: code | job ${i + 1} | do thing ${i + 1}]`).join('\n');

(async () => {
  let out0;
  // 1. Engine claims "all five are running now" with no WORKER_START behind it: one round on the PLAIN model, then ⚠️.
  reset();
  S.engineScript = ['All five are running now, sir.'];
  S.plainScript = ['They are all running now, sir.']; // still claims after the round
  let r = await turn('go put all five on it');
  assert.strictEqual(S.engine.length, 1, 'the engine is never re-entered for the claim round');
  assert.ok(S.plain.length >= 1, 'the claim rounds run on the plain model');
  assert.match(S.plainPrompts[0], /nothing ran/);
  assert.match(S.plainPrompts[0], /Never mention this note, flags, alarms, tool results or server notes/, 'round never talks about checks or flags');
  assert.ok(!/running now/i.test(r.text + warns(r)) && /not been done/.test(r.text), 'still empty -> only the truth goes out: ' + r.text);
  assert.doesNotMatch(warns(r), /Claude Code/, 'the plain model wrote the final reply: no engine tick');
  assert.strictEqual(S.filed.length, 1, 'repair filed on his own top-level message');
  assert.strictEqual(S.filed[0].purpose, 'claimfix');

  // 1b. The round fixes it (plain model says nothing was started): no notice, no repair.
  reset();
  S.engineScript = ['All five are running now, sir.'];
  S.plainScript = ["Correction, sir: nothing is running yet. Say go and I'll start all five."];
  r = await turn('go put all five on it');
  assert.doesNotMatch(warns(r), /did NOT happen/);
  assert.strictEqual(S.filed.length, 0);
  assert.match(r.text, /nothing is running yet/);

  // 1c. Not his own top-level message (an out-of-band job result handed in as `reply`): round and notice yes, no repair filed.
  reset();
  S.plainScript = ['Running them now, sir.'];
  r = await turn('[SENT ON YOUR OWN — an app job]', { reply: 'All five are running now, sir.', queue: true });
  assert.ok(/not been done/.test(r.text) && !/did NOT happen/.test(warns(r)), 'only the truth goes out: ' + r.text);
  assert.strictEqual(S.filed.length, 0, 'no repair from a bot-sent / given turn');
  assert.strictEqual(S.engine.length, 0, 'the app job reply path never re-enters the engine either');

  // 2. A TRUE claim: five WORKER_STARTs ran -> no round, no notice, engine keeps the tick.
  reset();
  S.engineScript = [`On it.\n${START5}`, 'All five are running now, sir.'];
  r = await turn('go start all five');
  assert.strictEqual(S.plain.length, 0, 'no claim round when the receipts are there');
  assert.doesNotMatch(warns(r), /did NOT happen/);
  assert.match(warns(r), /Claude Code/);
  assert.strictEqual(S.filed.length, 0);

  // 3. A job of his running (or started in the last 30 min) covers a true "still working on it".
  reset();
  S.jobs = [{ id: '3', status: 'running', startedAt: Date.now() - 5 * 60e3 }];
  S.engineScript = ["I've got it going in the background, sir, still working on it."];
  r = await turn('how is that fix going?');
  assert.strictEqual(S.plain.length, 0);
  assert.doesNotMatch(warns(r), /did NOT happen/);
  reset();
  S.jobs = [{ id: '3', status: 'done', startedAt: Date.now() - 20 * 60e3 }]; // started 20 min ago: still counts
  S.engineScript = ['All five are running now, sir.'];
  r = await turn('status?');
  assert.strictEqual(S.plain.length, 0, 'a job started in the last 30 minutes covers a running claim');
  reset();
  S.jobs = [{ id: '3', status: 'done', startedAt: Date.now() - 3 * 3600e3 }]; // long finished: does not
  S.engineScript = ['All five are running now, sir.']; S.plainScript = ['All five are running now.'];
  r = await turn('status?');
  assert.ok(/not been done/.test(r.text) && !/did NOT happen/.test(warns(r)), 'only the truth goes out: ' + r.text);

  // 4. A Start card (his message wasn't a go) is NOT a "started / running" receipt, but is one for "I've put up a Start card".
  reset();
  S.gate = { run: false, confirm: { id: 'c1', label: 'Start: fix?', detail: 'x' }, text: 'WORKER_START: NOT STARTED — card up.' };
  S.engineScript = ['[WORKER_START: code | fix | do it]', "I've started it, sir, and it's running now."];
  S.plainScript = ["I've started it and it's running now."];
  r = await turn('the chart is broken');
  assert.ok(S.plain.length >= 1, 'a card is not a started job: claim round');
  assert.ok(/not been done/.test(r.text) && !/did NOT happen/.test(warns(r)), 'only the truth goes out: ' + r.text);
  reset();
  S.gate = { run: false, confirm: { id: 'c1', label: 'Start: fix?', detail: 'x' }, text: 'WORKER_START: NOT STARTED — card up.' };
  S.engineScript = ['[WORKER_START: code | fix | do it]', "I've put up a Start card for it, sir; it's waiting on your go."];
  r = await turn('the chart is broken');
  assert.strictEqual(S.plain.length, 0, 'the card claim is backed by the card');
  assert.doesNotMatch(warns(r), /did NOT happen/);

  // 5. Detector: what must NOT be flagged (negations, status quoted from the ledger, offers, questions, future, quotes).
  const none = C.receiptsOf({ started: 0, startCards: 0 });
  const flagged = async (t, rc = none) => (await C.audit(t, rc, { names: ['ara'], classify: async () => false, jobs: true })).empty.length > 0;
  for (const t of [
    'Nothing is running right now, sir.', 'None of it is live until you say push.', 'No jobs are running.', "They aren't running yet.",
    'Do you want me to start all five? They would be running in a minute.', 'Want me to get all five going?', 'Are all five running?',
    "I'll start all five when you say go.", 'Once I start them, all five will be running.', 'The ledger said "all five are running now" an hour ago.',
    'Job 4 was shipped yesterday and is live.'.replace('and is live', 'and not running'), 'They are running on the VM, not on your phone.',
    'Both are running Node 20.', 'All five are not running.',
  ]) assert.ok(!(await flagged(t)), `not a claim: ${t}`);
  for (const t of ['All five are running now.', "They're all running now, sir.", 'Both are running in the background.', "I've started all five."]) assert.ok(await flagged(t), `claim with no receipt: ${t}`);
  assert.ok(!(await flagged('All five are running now.', C.receiptsOf({ started: 5 }))));
  assert.ok(!(await flagged('All five are running now.', C.receiptsOf({ started: 0, workerRecent: true }))));
  assert.ok(await flagged("I've started it.", C.receiptsOf({ started: 0, startCards: 1, confirms: 1 })), 'a card alone does not back "started"');
  assert.ok(!(await flagged("I've put up a Start card for it.", C.receiptsOf({ started: 0, startCards: 1, confirms: 1 }))));
  // Old callers (no started count) keep the old behavior: a WORKER_START tag counts.
  assert.ok(!(await flagged('All five are running now.', C.receiptsOf({ tags: ['WORKER_START'] }))));
  // Other personas' ordinary text is untouched by the new running pattern.
  for (const t of ["That's all five lessons, and they're running about 20 minutes each.", 'Both are running late today.']) assert.ok(!(await flagged(t)), `ordinary text: ${t}`);

  // Other personas are untouched by the running-jobs pattern.
  assert.strictEqual((await C.audit('All five are running now.', none, { names: ['ara'], classify: async () => false })).empty.length, 0);
  out0 = await sh.followClaims('selene', 'Both are running now.', 'x', false, []);
  assert.strictEqual(out0.claim, '');

  // 6. App path (/shared/follow): J.A.R.V.I.S.'s engine reply, tags = what the app's reply carried.
  let out = await sh.followClaims('jarvis', 'All five are running now, sir.', 'go start all five', false, []);
  assert.match(out.claim, /nothing ran/, 'app: empty claim -> the claim round for the client');
  out = await sh.followClaims('jarvis', 'All five are running now, sir.', 'go start all five', false, ['WORKER_START']);
  assert.strictEqual(out.claim, '', 'app: backed by the tag');
  out = await sh.followClaims('jarvis', 'Nothing is running yet, sir.', 'status', false, []);
  assert.strictEqual(out.claim, '');
  S.jobs = [{ id: '1', status: 'running', startedAt: Date.now() }];
  out = await sh.followClaims('jarvis', 'All five are running now, sir.', 'status', false, []);
  assert.strictEqual(out.claim, '', 'app: a running job covers it');
  S.jobs = []; S.filed = [];
  out = await sh.followClaims('jarvis', 'All five are running now, sir.', 'go start all five', true, []);
  assert.ok(/not been done/.test(out.replace) && /not been done/.test(out.notice), 'app final: the true text takes its place');

  // 7. The source says engine turns are audited and the engine isn't re-entered.
  const src = require('fs').readFileSync(require('path').join(__dirname, '../personaRuntime.js'), 'utf8');
  assert.ok(!/cc\.enabled\(\) && !engineUsed/.test(src));
  assert.ok(/plainOnly/.test(src));
  // 8. No GitHub token on the server: nothing is filed (a code job could not start).
  delete process.env.GITHUB_TOKEN;
  S.filed = [];
  assert.strictEqual(await C.file({ persona: 'jarvis', name: 'J.A.R.V.I.S.', kind: 'job', said: 'Started the token-less job now.', asked: 'start the token-less job', at: Date.now() }), '');
  assert.strictEqual(S.filed.length, 0, 'no token: no claim-fix job');
  if (HAD_TOKEN !== undefined) process.env.GITHUB_TOKEN = HAD_TOKEN;
  console.log('engine claim check tests ok');
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
