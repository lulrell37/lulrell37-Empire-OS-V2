// node server/scripts/test-fix-verify.js — every shipped fix is replayed live (server/fixVerify.js).
process.env.DATABASE_URL = process.env.DATABASE_URL || 'postgres://u:p@127.0.0.1:1/x';
const assert = require('assert');
const fv = require('../fixVerify');

const T0 = Date.parse('2026-11-29T16:00:00-05:00');
const REPORT = 'Fixed ownerGo at workers.js:412.\nREPLAY: ara | run the Printify search for phone cases | a PRINTIFY_CATALOG tag is emitted and the reply gives results';

// ---- parsing ----
assert.deepStrictEqual(fv.parseReplay(REPORT), { persona: 'ara', message: 'run the Printify search for phone cases', expect: 'a PRINTIFY_CATALOG tag is emitted and the reply gives results' });
assert.deepStrictEqual(fv.parseReplay('x\n**REPLAY:** Selene | "make the mockups" | tags run').persona, 'selene');
assert.strictEqual(fv.parseReplay('REPLAY: none | an app screen').none, true);
assert.strictEqual(fv.parseReplay('no replay line here'), null);
assert.strictEqual(fv.parseReplay('REPLAY: ara'), null, 'a replay with no message is not a replay');
assert.deepStrictEqual(fv.chainOf({ task: 'x [VERIFY-CHAIN: fv-5 tries=1] y' }), { id: 'fv-5', tries: 1 });
assert.strictEqual(fv.chainOf({ task: 'nothing' }), null);
assert(/REPLAY: <persona id>/.test(fv.REPLAY_INSTRUCTION));
// the report first, then the task (feature requests put the replay in the task)
assert.strictEqual(fv.replayOf({ result: 'done', task: 'REPLAY: ara | do the thing | it works' }).message, 'do the thing');
assert.strictEqual(fv.replayOf({ result: REPLAY_TWO(), task: 'REPLAY: ara | old | old' }).message, 'second');
function REPLAY_TWO() { return 'REPLAY: ara | second | ok'; }

// ---- environment ----
function env(opts = {}) {
  const e = { store: [], sent: [], started: [], runs: [], now: T0, boot: T0 + 1000, fell: '', on: true, judge: () => ({ pass: true, reason: 'the tag ran' }), runOut: null, runErr: null, ...opts };
  fv._set({
    get: async () => JSON.parse(JSON.stringify(e.store)),
    set: async (l) => { e.store = JSON.parse(JSON.stringify(l)); },
    on: async () => e.on,
    run: async (p, m) => { e.runs.push({ p, m }); if (e.runErr) throw new Error(e.runErr); return e.runOut || { text: 'Here are the cases.', replay: { tags: [{ name: 'PRINTIFY_CATALOG', arg: 'phone case' }], looked: ['PRINTIFY_CATALOG: (replay — this tag was emitted but not run)'], warnings: [] } }; },
    claude: async (sys, user) => JSON.stringify(e.judge(user)),
    startWorker: async (o) => { if (e.noWorker) throw new Error('no slot'); e.started.push(o); return { id: 900 + e.started.length, ...o }; },
    send: async (t) => { e.sent.push(t); },
    roster: () => require('../personas').ROSTER,
    now: () => e.now, bootedAt: () => e.boot, fellBack: () => e.fell,
  });
  return e;
}
const W = (o = {}) => ({ id: 130, title: 'Fix the calendar ask', result: REPORT, task: 'x', ...o });
const setT = () => { global.setTimeout = ((f) => ({ unref() {} })); };
const realSetTimeout = global.setTimeout;

(async () => {
  global.setTimeout = ((f, ms) => ({ unref() {} })); // no real 20 s timers in the test
  // 1) recording
  let e = env();
  let rec = await fv.onShipped(W(), { server: true });
  assert.strictEqual(rec.state, 'awaiting live'); assert.strictEqual(rec.persona, 'ara');
  assert.strictEqual(await fv.onShipped(W(), { server: true }), null, 'the same worker is not recorded twice');
  e = env();
  rec = await fv.onShipped(W({ id: 131 }), { server: false });
  assert.strictEqual(rec.state, 'pending', 'no redeploy needed → verified right away');
  e = env();
  rec = await fv.onShipped(W({ id: 132, result: 'fixed it' , task: 'no replay'}), { server: true });
  assert.strictEqual(rec.state, 'no replay');
  rec = await fv.onShipped(W({ id: 133, result: 'REPLAY: none | a cron' }), { server: true });
  assert.strictEqual(rec.state, 'no replay');
  rec = await fv.onShipped(W({ id: 134, result: 'REPLAY: nobody | hello | x' }), { server: true });
  assert.strictEqual(rec.state, 'no replay', 'an unknown persona cannot be replayed');
  e.on = false;
  assert.strictEqual(await fv.onShipped(W({ id: 135 }), { server: true }), null, 'switch off records nothing');
  process.env.FIX_VERIFY = 'off';
  e.on = true;
  assert.strictEqual(await fv.onShipped(W({ id: 136 }), { server: true }), null); delete process.env.FIX_VERIFY;
  e.store = [];

  // 2) a server fix waits for the redeploy: not verified while this process is older than the ship
  e = env({ boot: T0 - 5000 });
  await fv.onShipped(W(), { server: true });
  assert.deepStrictEqual(await fv.verifyDue(), []); assert.strictEqual(e.runs.length, 0, 'nothing replayed before it is live');
  assert.strictEqual(e.store[0].state, 'awaiting live');
  // the redeploy came up (boot after the ship) but fell back → not live, not verified
  e.boot = T0 + 1000; e.fell = 'crashed on startup';
  await fv.verifyDue(); assert.strictEqual(e.runs.length, 0); assert.strictEqual(e.store[0].state, 'awaiting live');
  // it is live → replayed as a silent turn on the persona, with his original words
  e.fell = '';
  let done = await fv.verifyDue();
  assert.deepStrictEqual(e.runs, [{ p: 'ara', m: 'run the Printify search for phone cases' }]);
  assert.strictEqual(e.store[0].state, 'verified'); assert.strictEqual(done[0].state, 'verified');
  assert.strictEqual(e.sent.length, 1);
  assert(/^✅ Fixed and proven live/.test(e.sent[0]) && /silently/.test(e.sent[0]) && /the tag ran/.test(e.sent[0]), e.sent[0]);
  await fv.verifyDue(); assert.strictEqual(e.runs.length, 1, 'a verified fix is not replayed again');

  // 3) he hears "fixed" ONLY once it is verified: a failing replay says nothing, and starts ONE follow-up worker with the evidence
  e = env({ judge: () => ({ pass: false, reason: 'she said she was running it but no tag was emitted' }) });
  await fv.onShipped(W({ id: 140 }), { server: false });
  await fv.verifyDue();
  assert.strictEqual(e.sent.length, 0, 'no "fixed" message for a failing fix');
  assert.strictEqual(e.started.length, 1);
  const w = e.started[0];
  assert.strictEqual(w.purpose, 'fixverify'); assert.strictEqual(w.kind, 'code');
  assert(/STILL fails/.test(w.task) && /run the Printify search for phone cases/.test(w.task) && /no tag was emitted/.test(w.task) && /PRINTIFY_CATALOG/.test(w.task), 'evidence is in the task');
  assert(/\[VERIFY-CHAIN: fv-140 tries=1\]/.test(w.task) && /REPLAY: ara \|/.test(w.task), 'chain + replay carried');
  assert.strictEqual(e.store[0].state, 'retrying'); assert.strictEqual(e.store[0].tries, 1);
  await fv.verifyDue(); assert.strictEqual(e.started.length, 1, 'only one follow-up per failure');

  // 4) the follow-up ships: replayed again; a second failure → "still failing after 2 tries", nothing more starts
  const followUp = { id: 901, title: 'Fix still failing: Fix the calendar ask', task: w.task, result: 'Fixed at x.js:3', purpose: 'fixverify' };
  assert(fv.replayOf(followUp), 'the follow-up carries the replay in its task');
  await fv.onShipped(followUp, { server: false });
  assert.strictEqual(e.store[1].tries, 1, 'tries carry along the chain');
  await fv.verifyDue();
  assert.strictEqual(e.started.length, 1, 'no third worker');
  assert.strictEqual(e.store[1].state, 'failed');
  assert.strictEqual(e.sent.length, 1);
  assert(/^⚠️ Still failing after 2 tries/.test(e.sent[0]) && /no tag was emitted/.test(e.sent[0]), e.sent[0]);

  // 5) a follow-up that passes: verified, and that is when he hears fixed
  e = env({ judge: () => ({ pass: true, reason: 'the CATALOG tag ran now' }) });
  await fv.onShipped({ ...followUp, id: 902 }, { server: false });
  await fv.verifyDue();
  assert(/^✅ Fixed and proven live/.test(e.sent[0]));

  // 6) the replay itself erroring: retried, then said plainly (never "fixed")
  e = env({ runErr: 'boom' });
  await fv.onShipped(W({ id: 150 }), { server: false });
  await fv.verifyDue(); await fv.verifyDue();
  assert.strictEqual(e.sent.length, 0, 'two errors: still trying');
  await fv.verifyDue();
  assert.strictEqual(e.store[0].state, 'unverified');
  assert(/NOT verified/.test(e.sent[0]) && !/Fixed and proven/.test(e.sent[0]));
  // a follow-up worker that can't start is said too
  e = env({ judge: () => ({ pass: false, reason: 'nope' }), noWorker: true });
  await fv.onShipped(W({ id: 151 }), { server: false });
  await fv.verifyDue();
  assert(/couldn't start/.test(e.sent[0]) && e.store[0].state === 'failed');

  // 7) a server fix that never gets a redeploy is reported after 6 h
  e = env({ boot: T0 - 99999 });
  await fv.onShipped(W({ id: 160 }), { server: true });
  e.now = T0 + 7 * 3600000;
  await fv.verifyDue();
  assert.strictEqual(e.store[0].state, 'unverified'); assert(/no redeploy/.test(e.sent[0]));

  // 8) the judge: code check for an empty turn, JSON from the model
  e = env({ judge: () => ({ pass: true, reason: 'ok' }) });
  const ent = { message: 'm', expect: 'x' };
  assert.strictEqual((await fv.judge(ent, { text: '', replay: { tags: [] } })).pass, false, 'no reply, no tags can never pass');
  assert.strictEqual((await fv.judge(ent, { text: 'hi', replay: { tags: [{ name: 'A', arg: '' }] } })).pass, true);
  fv._set({ ...{}, claude: async () => 'not json at all' });
  await assert.rejects(() => fv.judge(ent, { text: 'hi', replay: { tags: [] } }), /wasn't JSON/);
  // 8b) worker #275's replay: a delivery-only expectation can't be seen in a silent turn; judge by the reply existing
  const dl = { expect: 'the text reply arrives after the voice note even if one send hits a network blip', message: "what's today's lesson? (reply by voice note)" };
  assert.strictEqual((await fv.judge(dl, { text: "We're on Lesson 4.", replay: { tags: [] } })).pass, true, 'delivery-only replay passes on a real reply');
  assert.strictEqual((await fv.judge(dl, { text: '', replay: { tags: [] } })).pass, false, 'but never on an empty reply');
  for (const x of ['A.R.A. emits [RELAY_TO] to atlas', 'the reply says the lesson number', 'she asks which section he skipped', 'the persona runs the CATALOG tag and lists the cases', 'the reply is sent to him and mentions the price'])
    assert.strictEqual(fv.deliveryOnly(x), false, 'must still be judged: ' + x);
  assert.strictEqual(fv.deliveryOnly('the text arrives after the voice note'), true);
  assert.strictEqual(fv.deliveryOnly('a long reply is split into parts and each is sent'), true);

  // 9) the replay mode is read-only: write tags are listed, not run
  const src = require('fs').readFileSync(require('path').join(__dirname, '..', 'personaRuntime.js'), 'utf8');
  assert(/replay = false/.test(src) && /replay \? \{ notes: \[\]/.test(src) && /if \(replay\) return \{ text: clean/.test(src), 'replay skips applyEffects and every save');
  assert(/sink\.replay && !REPLAY_SAFE\(name\)/.test(src), 'replay runs only read tags');
  const pr = require('../personaRuntime');
  const sink = { replay: true, notes: [], warnings: [], confirms: [], media: [] };
  const out = await pr.runInjections('[SEND_EMAIL: a@b.c | hi | there] [RELAY_TO: atlas | do the thing] [BROWSE: sign in]', 'ara', { sink, asked: 'x' });
  assert(/silent test run: this tag is emitted correctly/.test(out) && !/Relay/.test(out.replace(/RELAY_TO/g, '')), `writes and relays are not run in a replay: ${out}`);
  // wiring
  for (const [f, re] of [['workers.js', /fixVerify'\)\.onShipped/], ['featureRequests.js', /fixVerify'\)\.onShipped/], ['autoFix.js', /fixVerify'\)\.onShipped/], ['index.js', /fixVerify'\)\.afterBoot/], ['workers.js', /fixverify' \? require\('\.\/fixVerify'\)\.finish/]]) {
    assert(re.test(require('fs').readFileSync(require('path').join(__dirname, '..', f), 'utf8')), `${f} is wired`);
  }
  global.setTimeout = realSetTimeout;
  console.log('fix verify: all checks passed');
})().catch((x) => { console.error(x); process.exit(1); });
