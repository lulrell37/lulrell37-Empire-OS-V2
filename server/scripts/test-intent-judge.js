// His intent judged by meaning (server/intentJudge.js; Build Scope agreed 2026-12-11: "Remove phrase-matching from the last
// eight spots, including T.A.L.O.N.'s on/off switch"). No network: the model is faked (scripts/fake-intent.js).
process.env.DATABASE_URL = process.env.DATABASE_URL || 'postgres://x:x@127.0.0.1:1/x';
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const J = require('../intentJudge');
const fake = require('./fake-intent');

(async () => {
  // --- the shared judgment --------------------------------------------------
  let f = fake.install({ s: { 'push it': ' yes.', 'what is waiting to push?': 'NO', 'weird': 'MAYBE' } });
  assert.strictEqual(await J.choose('s', 'sys', 'His message:\n"""push it"""', ['YES', 'NO']), 'YES', 'answer read case- and punctuation-free');
  assert.strictEqual(await J.choose('s', 'sys', 'His message:\n"""weird"""', ['YES', 'NO'], { fallback: 'NO' }), 'NO', 'off-list answer = fallback');
  const n = f.calls.length;
  await J.choose('s', 'sys', 'His message:\n"""push it"""', ['YES', 'NO']);
  assert.strictEqual(f.calls.length, n, 'same question within a minute is asked once');
  // whose words: bot-sent turns, wake-ups, pasted documents and empty text never reach the model
  assert.strictEqual(J.his('[SENT ON YOUR OWN, 3 PM] push it'), '');
  assert.strictEqual(J.his('push it ' + 'x'.repeat(2000)), '');
  assert.strictEqual(J.his('[HE IS REPLYING TO YOUR MESSAGE from Wed (telegram message 1): "Say push to ship it". What he says next is about THAT message, not whatever came in after it.] looks good'), 'looks good');
  f = fake.install({ push: { 'push it': 'YES', 'what is waiting to push?': 'NO', 'looks good': 'NO' } });
  assert.strictEqual(await J.orders('push', 'push it', 'push code'), true);
  assert.strictEqual(await J.orders('push', 'what is waiting to push?', 'push code'), false);
  assert.strictEqual(await J.orders('push', '[SENT ON YOUR OWN] push it', 'push code'), false);
  assert.strictEqual(f.calls.length, 2, 'the bot-sent turn never reached the model');
  // model unavailable: the caller's fallback (false for acting; the old literal check for a stop), and a log line for the sentinel
  f.down = true; J._clear();
  const errs = []; const oe = console.error; console.error = (m) => errs.push(String(m));
  assert.strictEqual(await J.orders('push', 'push it', 'push code'), false, 'model out: no push');
  assert.strictEqual(await J.orders('job cancel', 'cancel it', 'cancel a job', { fallback: (t) => /cancel/.test(t) }), true, 'model out: a clear stop still stops');
  console.error = oe;
  assert.ok(errs.some((m) => /^intent judge failed: push: /.test(m)));

  // --- the eight spots use it (by meaning, no phrase list deciding) ----------------------------
  // 1. T.A.L.O.N.'s on switch: every request is judged; no keyword fast path is exported or used.
  const ts = require('../talonSwitch');
  assert.strictEqual(ts.ownerStarts, undefined); assert.strictEqual(ts.ownerStops, undefined);
  const store = {};
  ts._setDeps({ getSetting: async (k, d) => (k in store ? store[k] : d), setSetting: async (k, v) => { store[k] = String(v); }, cancelQuickLimits: async () => 0, trades: async () => [], tell: async () => {} });
  f = fake.install({ 'talon switch': (m) => (/^(bring him back online|start trading)$/i.test(m) ? '{"intent":"on","sure":true}' : '{"intent":"other","sure":true}') });
  store.talon_halt = '1';
  assert.match(await ts.tag('TRADING_ON', 'ara', { asked: 'bring him back online' }), /back ON/);
  assert.strictEqual(store.talon_halt, '0');
  store.talon_halt = '1';
  assert.match(await ts.tag('TRADING_ON', 'ara', { asked: 'is he on?' }), /refused/); assert.strictEqual(store.talon_halt, '1');
  f.down = true; J._clear();
  assert.match(await ts.tag('TRADING_ON', 'ara', { asked: 'start trading' }), /refused for now[\s\S]*ONE short question/, 'model out: never on, one question');
  assert.strictEqual(store.talon_halt, '1');
  assert.match(await ts.tag('TRADING_OFF', 'ara', { asked: 'stop trading' }), /switched OFF/, 'a stop never waits on the model');
  // 2. "turn everything back on" (trading included)
  f = fake.install({ 'talon switch everything on': { 'flip it all back on': 'YES', 'is it all on?': 'NO' } });
  assert.strictEqual(await ts.ownerEverythingOn('flip it all back on'), true);
  assert.strictEqual(await ts.ownerEverythingOn('is it all on?'), false);
  // 3. "all" for SWITCH_OFF / AWAY / HOLD
  const sw = require('../switches');
  f = fake.install({ 'all or one': { 'shut the whole operation down': 'YES', 'stop that': 'NO' } });
  assert.strictEqual(await sw.saysAll('shut the whole operation down'), true, 'no all-word needed');
  assert.strictEqual(await sw.saysAll('stop that'), false);
  // 4 + 5. the go gate and its yes-to-his-question / can-it cases: covered in test-worker-gate.js; one call, labels below.
  const W = require('../workers');
  for (const l of ['YES —', 'NO —', 'UNSURE —', 'ANSWERED —', 'POSSIBLE —']) assert.ok(W.INTENT_SYSTEM.includes(l), l);
  // 6. push / ship / merge, redeploy, cancel, cancel all, style restore, engine model: orders() by meaning
  const rt = fs.readFileSync(path.join(__dirname, '../personaRuntime.js'), 'utf8');
  // says() only as a fallback when the judge can't be reached: JOB_CANCEL, and WORKER_SHIP since 2026-12-19 ("then push it" went nowhere)
  assert.strictEqual((rt.match(/ownerWords'\)\.says\(/g) || []).length, 2, 'only the two fallbacks');
  assert.strictEqual((rt.match(/fallback: \(t\) => require\('\.\/ownerWords'\)\.says\(/g) || []).length, 2, 'both really are fallbacks');
  for (const s of ["orders('push', asked", "orders('job cancel', asked", "orders('engine model', asked", "orders('redeploy', ownerText"]) assert.ok(rt.includes(s), s);
  assert.ok(fs.readFileSync(path.join(__dirname, '../jobProgress.js'), 'utf8').includes("orders('cancel all jobs', asked"));
  assert.ok(fs.readFileSync(path.join(__dirname, '../profileHistory.js'), 'utf8').includes("orders('style restore', asked"));
  // 7. S.T.E.P.H.A.N.I.E.'s drill
  const q = require('../stephanieQuiz');
  f = fake.install({ 'stephanie drill': { 'give the math a rest': 'PAUSE', 'not today, stephanie': 'PAUSE_DAY', 'bring the sets back': 'RESUME', 'ok': 'NONE' } });
  assert.deepStrictEqual(await q.drillJudged('give the math a rest'), { want: 'off', until: 'ask' });
  assert.deepStrictEqual(await q.drillJudged('not today, stephanie'), { want: 'off', until: 'day' });
  assert.deepStrictEqual(await q.drillJudged('bring the sets back'), { want: 'on' });
  assert.strictEqual(await q.drillJudged('ok'), null);
  // 8. the new-venture card
  const V = require('../venture');
  f = fake.install({ venture: { 'Thinking a candle line could be my next thing, set it up': 'YES', 'I want to start promoting Blessed Visionary': 'NO' } });
  assert.strictEqual(await V.ventureIntent('Thinking a candle line could be my next thing, set it up', ['Blessed Visionary']), true, 'no venture keyword needed');
  assert.strictEqual(await V.ventureIntent('I want to start promoting Blessed Visionary', ['Blessed Visionary']), false);
  assert.ok(/EXISTING businesses \(never new\): Blessed Visionary/.test(f.calls[f.calls.length - 1].system), 'his businesses are named to the judgment');
  assert.strictEqual(await V.ventureIntent('[SENT ON YOUR OWN] I want to start a business'), false);
  f.down = true; J._clear();
  assert.strictEqual(await V.ventureIntent('Thinking a candle line could be my next thing, set it up'), false, 'model out: no card');
  assert.ok(rt.includes('await V.ventureIntent(text, known)') && !/V\.detectVenture\(/.test(rt), 'ventureStep asks by meaning');
  console.log('test-intent-judge: ok');
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
