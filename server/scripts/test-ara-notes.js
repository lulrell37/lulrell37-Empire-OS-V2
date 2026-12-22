// A.R.A.'s "Things to note" line (server/araNotes.js; owner, 2026-12-22). node server/scripts/test-ara-notes.js
process.env.DATABASE_URL = process.env.DATABASE_URL || 'postgres://x:x@127.0.0.1:1/x';
const assert = require('assert');
const store = {}; let down = false;
require.cache[require.resolve('../syncStore')] = { id: 'x', loaded: true, exports: { getSetting: async (k, d) => { if (down) throw new Error('database down (test)'); return store[k] ?? d; }, setSetting: async (k, v) => { if (down) throw new Error('database down (test)'); store[k] = v; } } };
const N = require('../araNotes'), RC = require('../replyCheck'), J = require('../intentJudge');
const now = Date.now; let skew = 0; Date.now = () => now() + skew; const H = 3600e3;
(async () => {
  assert.ok(/ONE last line/.test(await N.block()), 'she is offered the line');
  const r1 = await N.finish('Done, it is on the calendar.\n\n**Things to note:** the Etsy fee is due Friday; your passport runs out in March.');
  assert.strictEqual(r1, 'Done, it is on the calendar.\n\nThings to note: the Etsy fee is due Friday; your passport runs out in March.');
  assert.ok(/none on this reply/.test(await N.block()), 'not after every response');
  assert.strictEqual(await N.finish('Sure.\n\nThings to note: rent is due.'), 'Sure.', 'and the code takes one out if she adds it anyway');
  assert.ok(!store[N.KEY].includes('rent'), 'one he never saw is not counted as told');
  skew = 4 * H;
  assert.strictEqual(await N.finish('Sure.\n\nThings to note:\n- Etsy fee due on Friday\n- rent is due tomorrow'), 'Sure.\n\nThings to note: rent is due tomorrow.', 'the same point waits, a new one goes');
  // he deals with one: the reply check says so, in its one call
  let sent = '';
  J._setAsk(async (sys, user) => { sent = user; return '{"verdict":"OK","settled":[1]}'; });
  const open = await N.open(); assert.strictEqual(open.length, 3);
  const v = await RC.judge({ persona: 'ara', asked: 'I paid the Etsy fee', reply: 'Good, one less thing.', rec: 'nothing ran', notes: open });
  assert.ok(/1\. the Etsy fee is due Friday/.test(sent) && v.settled[0] === 'the Etsy fee is due Friday' && v.verdict === 'OK');
  await N.settle(v.settled);
  skew = 60 * H;
  assert.strictEqual(await N.finish('Morning.\n\nThings to note: Etsy fee is due Friday; your passport runs out in March.'), 'Morning.\n\nThings to note: your passport runs out in March.', 'dealt with = never again; an open one may come back later');
  assert.ok(/he dealt with it/.test(await N.block()) && !(await N.open()).includes('the Etsy fee is due Friday'));
  // plain replies and trouble
  for (const t of ['There are a few things to note about the lease, and I listed them.', 'Things to note: the only line']) assert.strictEqual(await N.finish(t), t);
  assert.deepStrictEqual(RC.trimExtra('Yes.\n\nThings to note: rent is due.', ['Did you train?']), 'Yes.\n\nThings to note: rent is due.');
  down = true; assert.strictEqual(await N.finish('Hi.\n\nThings to note: x y z.'), 'Hi.'); assert.strictEqual(await N.block(), ''); assert.deepStrictEqual(await N.open(), []);
  console.log('ALL PASS'); process.exit(0);
})().catch((e) => { console.error('FAIL', e); process.exit(1); });
