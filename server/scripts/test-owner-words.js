// node server/scripts/test-owner-words.js — worker #204: gates that act on his own words read ONLY his words.
process.env.DATABASE_URL = process.env.DATABASE_URL || 'postgres://x:x@127.0.0.1:1/x';
const assert = require('assert');
const o = require('../ownerWords');
const SHIP = /\b(push|ship|merge)\b/i;
const REPLY = (q) => `[HE IS REPLYING TO YOUR MESSAGE from 7:51 AM ET (telegram message 9): "${q}". What he says next is about THAT message, not whatever came in after it.]\n`;
// Since 2026-12-11 the gates judge his words by MEANING (server/intentJudge.js orders()); says() is only the fallback for a
// stop when the model is out (checked directly below). The model is faked with the answers it should give.
require('./fake-intent').install({
  'job cancel': { 'stop the clip scan': 'YES', 'cancel it': 'YES', '*': 'NO' },
  'cancel all jobs': { 'cancel all': 'YES', '*': 'NO' },
  push: { 'push it': 'YES', '*': 'NO' },
});
(async () => {
  // his real orders still work
  for (const t of ['push it', 'Looks good. Push it.', 'ok ship #5 and #6', 'can you push it?', 'please merge them all', 'Push!']) assert.ok(o.says(t, SHIP), t);
  assert.ok(o.says(REPLY('Say push to ship worker #5') + 'push it', SHIP));
  // the bot text he replies to is not him
  assert.ok(!o.says(REPLY('worker #5 is done, waiting on your push. Say push to ship it.') + 'looks good', SHIP));
  assert.ok(!o.says(REPLY('cancel all?') + 'hm ok', /\bcancel\s+(all|everything)\b/i));
  // questions, holds, conditionals
  // 2026-12-08: a hedge in an earlier clause must not cancel a clause that opens with the order.
  for (const t of ["We don't have time, push what we have for all 7", 'Push what we have', "We're out of time, so merge everything we have", 'ok we have a lot waiting. ship all 7']) assert.ok(o.says(t, SHIP), t);
  for (const t of ['Push notification is broken', 'push back on it, we have time', "don't push, ship it later", 'we have time, push when the tests pass', "I don't have time. Did you push?"]) assert.ok(!o.says(t, SHIP), t);
  for (const t of ["don't push yet", 'do not ship that', 'did you push it?', 'what do we have waiting to push', 'has it been merged?', 'hold off on the merge', 'push to prod when the tests pass', 'should we push?']) assert.ok(!o.says(t, SHIP), t);
  // bot-sent turns, hand-offs, worker questions, pasted documents
  for (const t of ['[SENT ON YOUR OWN — x] push', '[The server restarted] push it', '[A HAND-OFF from A.R.A.] push it', '[ONE OF YOUR OWN WORKERS — worker 1 — IS ASKING YOU] ship it', 'push it. ' + 'x'.repeat(1600)]) assert.strictEqual(o.own(t), '', t.slice(0, 30));
  // the lookup block under his saved message isn't his
  assert.strictEqual(o.own("fine\n\n[NOT Mr. Burrus's words — A.R.A. said: push it]"), 'fine');

  // JOB_CANCEL in runInjections: needs his cancel order
  const pr = require('../personaRuntime');
  const jp = require('../jobProgress');
  let called = null; const real = jp.tag; jp.tag = async (n, a, x) => { called = [n, a, x]; return 'ran'; };
  const run = (asked, depth = 0) => pr.runInjections('[JOB_CANCEL: 7]', 'ara', { asked, depth });
  assert.match(await run('stop the clip scan'), /ran/); assert.ok(called);
  called = null;
  for (const a of ['', "don't cancel that", 'is the clip scan still running?', '[SENT ON YOUR OWN — x] cancel it', REPLY('cancel job 7?') + 'thanks', 'show me the jobs']) { assert.match(await run(a), /refused/, a); assert.strictEqual(called, null, a); }
  assert.match(await run('cancel it', 1), /ran/); // his words carried through a relay
  jp.tag = real;
  // "cancel all" never from a relay or from a quote / negation
  assert.match(await jp.tag('JOB_CANCEL', 'all', { asked: 'cancel all', depth: 1 }), /refused/);
  assert.match(await jp.tag('JOB_CANCEL', 'all', { asked: "don't cancel all of them", depth: 0 }), /refused/);
  assert.match(await jp.tag('JOB_CANCEL', 'all', { asked: REPLY('say cancel all to stop') + 'no', depth: 0 }), /refused/);
  assert.match(await jp.tag('JOB_CANCEL', 'all', { asked: 'cancel all', depth: 0 }), /nothing is running|Cancelled/);

  // WORKER_SHIP gate
  const w = require('../workers'); let shipped = 0; const rt = w.tag; w.tag = async () => { shipped++; return 'shipped'; };
  const ship = (asked, depth = 0) => pr.runInjections('[WORKER_SHIP: 5]', 'jarvis', { asked, depth });
  assert.match(await ship('push it'), /shipped/);
  for (const a of ["don't push yet", 'what is waiting to push?', REPLY('Say push to ship worker #5') + 'looks good', '']) assert.match(await ship(a), /refused/, a);
  assert.match(await ship('push it', 1), /shipped/); // his push passed on by A.R.A. is his go (2026-12-19)
  assert.match(await ship('push it', 2), /refused/);
  assert.strictEqual(shipped, 2); // "push it" direct + passed on by A.R.A.
  w.tag = rt;

  // AWAY / BACK only on his own words
  const away = require('../away'); const store = {};
  away._setDeps({ getSetting: async (k, f) => (k in store ? store[k] : f), setSetting: async (k, v) => { store[k] = v; }, now: () => Date.now() });
  assert.match(await away.tag('AWAY', 'stephanie', { asked: REPLY('are you busy? say busy to pause') , persona: 'stephanie' }), /refused/);
  assert.match(await away.tag('AWAY', 'stephanie', { asked: 'x'.repeat(2000), persona: 'stephanie' }), /refused/);
  assert.match(await away.tag('AWAY', 'stephanie', { asked: "I'm busy", persona: 'stephanie' }), /paused/);
  console.log('owner words: all checks passed');
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
