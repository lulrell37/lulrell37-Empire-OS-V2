// node server/scripts/test-claim-check.js — empty claims (server/claimCheck.js): a reply that says something
// was run / sent / saved with no receipt behind it is caught whatever the wording, gets one CLAIM_ROUND, then a
// plain "did NOT happen" line and a filed repair worker; ship behaviour (wait for push, auto_fix_live, guarded).
const Module = require('module');
const assert = require('assert');
const settings = {}, started = [], sent = [], merged = [], redeploys = [], outOfBand = [];
let files = ['server/personaRuntime.js', 'server/scripts/test-x.js'];
const load = Module._load;
Module._load = function (req, parent, ...rest) {
  if (req === './syncStore') return { getSetting: async (k, f) => (k in settings ? settings[k] : f), setSetting: async (k, v) => { settings[k] = String(v); } };
  if (req === './workers') return { start: async (o) => { started.push(o); return { id: String(40 + started.length) }; } };
  if (req === './autoFix') return { parseReply: require('../autoFix').parseReply, send: async (t) => { sent.push(t); }, openPR: async () => ({ number: 88, url: 'https://x/pr/88' }), finish: async () => { sent.push('MERGE CARD'); } };
  if (req === './buildAgent') return { REPO: { owner: 'o', repo: 'r' }, gh: async (p) => { if (/\/files/.test(p)) return files.map((filename) => ({ filename })); if (/\/merge$/.test(p)) { merged.push(p); return { merged: true }; } throw new Error(p); } };
  if (req === './redeploy') return { requestRedeploy: async (b) => { redeploys.push(b); return 'ok'; } };
  if (req === './routes/telegram') return { personaOutOfBand: async (id, text) => { outOfBand.push({ id, text }); return true; } };
  if (req === './switches') return { isOn: async (k) => (k === 'auto_builds' ? settings.switch_auto_builds !== 'off' : settings[`switch_${k}`] === 'on') };
  return load.call(this, req, parent, ...rest);
};
process.env.GITHUB_TOKEN = 'x'; process.env.EMPIRE_SUPERVISED = '1'; process.env.CLAIM_FIX_PER_DAY = '3';
const C = require('../claimCheck');
const NONE = C.receiptsOf({});
const NAMES = ['ara', 'selene', 'S.E.L.E.N.E.', 'A.R.A.'];
const empty = async (t, r = NONE) => (await C.audit(t, r, { names: NAMES, classify: async () => false })).empty;

(async () => {
  // Real phrasings from 2026-11-29, no receipts => empty claims.
  for (const t of ['Running the create now.', 'Pulling print providers right now.', "Done, it's saved.", "I've sent it to S.E.L.E.N.E.", 'Got it. Re-running the mockup now.', 'Saving the note now.', "I've added it to your calendar.", 'The task has been created.', 'Relaying that to Atlas now.', "I'm scheduling the post."]) {
    assert.ok((await empty(t)).length, `should be caught: ${t}`);
  }
  assert.strictEqual((await empty("I've sent it to S.E.L.E.N.E.", NONE))[0].kind, 'relay');
  // With receipts behind them they are fine.
  assert.strictEqual((await empty('Running the create now.', C.receiptsOf({ tags: [{ name: 'PRINTIFY_PRODUCT' }] }))).length, 0);
  assert.strictEqual((await empty('Pulling print providers right now.', C.receiptsOf({ tags: [{ name: 'PRINTIFY_CATALOG' }] }))).length, 0);
  assert.strictEqual((await empty("I've sent it to S.E.L.E.N.E.", C.receiptsOf({ relayed: new Set(['selene']) }))).length, 0);
  assert.ok((await empty("I've sent it to S.E.L.E.N.E.", C.receiptsOf({ tags: [{ name: 'SAVE_NOTE' }] }))).length, 'a note is not a hand-off');
  assert.strictEqual((await empty("Done, it's saved.", C.receiptsOf({ notes: ['Saved note X'] }))).length, 0);
  assert.strictEqual((await empty('Here it is.', C.receiptsOf({ media: 1 }))).length, 0);
  // Not claims: offers, questions, negations, future, quotes, answers.
  for (const t of ['Want me to run the create now?', "I haven't sent it yet.", "I'll send it tomorrow.", 'Nothing was saved.', 'Gold is at 4,215 and holding.', 'Talon said "I\'ve sent it".', 'Once I send it, I will tell you.', 'It could not be saved because the tag failed.', "Your party is at 7 PM."]) {
    assert.strictEqual((await empty(t)).length, 0, `not a claim: ${t}`);
  }
  // Unsure ones ("Done.") go to the classifier, only when it says YES.
  assert.strictEqual((await C.audit('Done.', NONE, { classify: async () => false })).empty.length, 0);
  assert.strictEqual((await C.audit('Done.', NONE, { classify: async () => true })).empty.length, 1);
  const errs = [];
  const ce = console.error; console.error = (m) => errs.push(m);
  assert.strictEqual((await C.audit('Done.', NONE, { classify: async () => { throw new Error('boom'); } })).empty.length, 0);
  console.error = ce;
  assert.ok(errs.some((e) => /^claim check failed: classifier: boom/.test(e)), 'failure logged for the sentinel');
  process.env.CLAIM_CHECK = 'off';
  assert.strictEqual((await C.audit('Running the create now.', NONE)).empty.length, 0);
  delete process.env.CLAIM_CHECK;

  // The round and the notice.
  assert.match(C.CLAIM_ROUND('Running the create now.'), /you said|You said "Running the create now\."[\s\S]*nothing ran[\s\S]*\[RELAY_TO/);
  const note = C.noticeLine([{ said: 'Running the create now.' }], 'prompt');
  assert.match(note, /did NOT happen/); assert.match(note, /never went out/);
  assert.match(C.noticeLine([{ said: 'x' }], 'capability', 'job #41 is on it.'), /tool for that[\s\S]*job #41/);

  // Cause.
  assert.strictEqual(C.diagnose({ emitted: [], warnings: [], finalReply: 'Running the create now.' }).cause, 'prompt');
  assert.strictEqual(C.diagnose({ emitted: [], warnings: ['PRINTIFY_PRODUCT refused: only A.R.A. can'], finalReply: 'x' }).cause, 'bug');
  assert.strictEqual(C.diagnose({ emitted: [], warnings: [], finalReply: "I can't do that, there's no tool for it." }).cause, 'capability');
  assert.strictEqual(C.diagnose({ emitted: ['SAVE_NOTE'], warnings: [], finalReply: 'Saved.' }).cause, 'bug');

  // Filing: his own words only, deduped, capped per day.
  const ev = { persona: 'ara', name: 'A.R.A.', kind: 'write', said: 'Running the create now.', cause: 'prompt', detail: 'x', asked: 'make the phone case draft', reply: 'Running the create now.', at: Date.now(), tags: [], relayed: '', notes: '', warnings: '' };
  assert.strictEqual(await C.file({ ...ev, asked: '' }), '');
  assert.strictEqual(await C.file({ ...ev, asked: '[SENT ON YOUR OWN — x' }), '');
  assert.match(await C.file(ev), /job #41/);
  assert.strictEqual(started[0].purpose, 'claimfix');
  assert.match(started[0].task, /make the phone case draft/); assert.match(started[0].task, /Running the create now/); assert.match(started[0].task, /ROOT CAUSE/);
  assert.match(await C.file({ ...ev, said: 'Running the create now!' }), /already filed/);
  assert.strictEqual(started.length, 1);
  await C.file({ ...ev, persona: 'selene', said: 'Generating the artwork now.' });
  await C.file({ ...ev, persona: 'atlas', said: 'Logging that expense now.' });
  assert.match(await C.file({ ...ev, persona: 'scout', said: 'Emailing the lead now.' }), /already filed today|3 claim fixes/);
  assert.strictEqual(started.length, 3);

  // Reports: wait for push by default.
  const w = (id, extra = {}) => ({ id, status: 'done', pushed: 'pushed 2 commits', branch: `worker/${id}-x`, title: 'Claim fix', issueUrl: 'https://i/1', result: 'SEEN: ...\nROOT CAUSE: server/x.js:1\nFIXED: y\nCHANGES FOR HIM: z\nAUTOFIX_TITLE: Fix the claim', ...extra });
  await C.finish(w('41'));
  assert.ok(/SEEN: .*you said "make the phone case draft"/.test(sent[0]), sent[0]);
  assert.match(sent[0], /ROOT CAUSE: server\/x\.js:1/); assert.match(sent[0], /Waiting on your push/);
  assert.strictEqual(merged.length, 0); assert.strictEqual(redeploys.length, 0);
  assert.strictEqual(JSON.parse(settings.claim_repairs).find((r) => r.worker === '41').state, 'awaiting push');
  // Shipping it brings the persona back on his request.
  await C.onShipped({ id: '41', purpose: 'claimfix' }, { delayMs: 5 });
  await new Promise((r) => setTimeout(r, 60));
  assert.strictEqual(outOfBand.length, 1); assert.strictEqual(outOfBand[0].id, 'ara');
  assert.match(outOfBand[0].text, /make the phone case draft/); assert.match(outOfBand[0].text, /Running the create now/);
  // No change / failed worker: no merge, he's told.
  await C.finish(w('42', { pushed: 'no commits', result: 'nothing\nAUTOFIX_TITLE: none' }));
  assert.match(sent[sent.length - 1], /no code change|nothing to ship/i);
  // auto_fix_live ON: merges + redeploys; guarded paths get his Merge card instead.
  settings.switch_auto_fix_live = 'on';
  await C.finish(w('42'));
  assert.strictEqual(merged.length, 1); assert.deepStrictEqual(redeploys, ['feature']);
  assert.strictEqual(JSON.parse(settings.claim_repairs).find((r) => r.worker === '42').state, 'merged, going live');
  await C.followUps({ waits: [] });
  assert.strictEqual(outOfBand.length, 2); assert.strictEqual(outOfBand[1].id, 'selene');
  files = ['server/talonAutoTrade.js'];
  await C.finish(w('43'));
  assert.strictEqual(sent[sent.length - 1], 'MERGE CARD'); assert.strictEqual(merged.length, 1);

  // The switch exists, is off by default, and "turn everything on" never flips it.
  const sw = require('../switches');
  assert.ok(sw.SWITCHES.auto_fix_live);
  assert.ok(!sw.match('all').includes('auto_fix_live'));
  assert.deepStrictEqual(sw.match('auto fixes go live'), ['auto_fix_live']);
  {
    const cc = require('../claimCheck');
    const claim = { kind: 'write', said: 'Worker 1 was started in my previous step.', strong: true };
    assert.ok(!cc.covered(claim, cc.receiptsOf({})), 'no receipt this turn: empty');
    assert.ok(cc.covered(claim, cc.receiptsOf({ workerRecent: true })), 'a worker from an earlier step covers a worker claim');
    assert.ok(!cc.covered({ kind: 'write', said: 'Saved it to Drive.', strong: true }, cc.receiptsOf({ workerRecent: true })), 'only worker claims');
  }

  // 2026-11-29 A.R.A.: the action word came after a word that isn't on the list.
  for (const t of ['Shortening to "Blessed Visionary Mountain Case" and retrying now.', 'Shortening and firing the create now.']) {
    assert.ok(C.detect(t).length >= 1, `missed: ${t}`);
  }
  assert.strictEqual(C.detect('Want me to retry now?').length, 0);
  assert.strictEqual(C.detect('I will retry once I shorten it.').length, 0);

  // 2026-12-04: "everything's back on" with no switch receipt is an empty claim.
  for (const t of ["Yes, everything's back on.", 'Everything is back on, sir.', "I've turned the briefs back on.", 'All the alerts are switched on now.']) {
    const c = C.detect(t); assert.ok(c.some((x) => x.kind === 'switch'), `missed: ${t}`);
    assert.ok(!C.covered(c.find((x) => x.kind === 'switch'), C.receiptsOf({ tags: ['READ_NOTE'] })), t);
    assert.ok(C.covered(c.find((x) => x.kind === 'switch'), C.receiptsOf({ tags: ['SWITCH_ON'] })), t);
    assert.ok(C.covered(c.find((x) => x.kind === 'switch'), C.receiptsOf({ tags: ['SWITCHES'] })), t);
  }
  for (const t of ['Is everything back on?', 'Want me to turn everything back on?', 'Let me turn it on once you say so.', 'Say "everything is back on" and I will.', "Let's turn to lesson 3, the answer is on page 4.", 'Turn on the light? No, 8 x 47 = 376.']) {
    assert.ok(!C.detect(t).some((x) => x.kind === 'switch'), `false positive: ${t}`);
  }
  console.log('claim check: all passed');
})().catch((e) => { console.error(e); process.exit(1); });
