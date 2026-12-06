// worker #258: A.R.A. reads S.T.E.P.H.A.N.I.E.'s drill record herself (no key, no "go verify").
const assert = require('assert');
const store = {};
require('../syncStore').getSetting = async (k, d) => (k in store ? store[k] : d);
const sq = require('../stephanieQuiz');
const run = async () => ({ rows: [{ role: 'user', content: '56, 144', ts: new Date() }] });
(async () => {
  assert.strictEqual(await sq.drillStatusBlock(run), '', 'no drill, no block');
  store.steph_quiz = JSON.stringify({ at: Date.now(), questions: [{ a: 14, b: 4, answer: 56 }, { a: 48, b: 3, answer: 144 }], reminders: 3, escalated: true, graded: null });
  let out = await sq.drillStatusBlock(run);
  assert(/NOT answered yet/.test(out) && /14 × 4/.test(out) && /56, 144/.test(out) && /handed to you/.test(out));
  assert(!/= 56|= 144/.test(out), 'no answer key');
  assert(/Never send him to verify/.test(out));
  store.steph_quiz = JSON.stringify({ at: Date.now(), questions: [{ a: 14, b: 4, answer: 56 }], graded: 1, gradedAt: Date.now(), results: [{ n: 1, a: 14, b: 4, answer: 56, said: 56, right: true }] });
  out = await sq.drillStatusBlock(async () => { throw new Error('db down'); });
  assert(/graded 1\/5/.test(out) && /he said 56/.test(out), 'chat read failure must not block the block');
  console.log('ok: drill status');
})().catch((e) => { console.error(e); process.exit(1); });
