// node server/scripts/test-quiz-grading.js — S.T.E.P.H.A.N.I.E. grades in code and goes over every miss.
const assert = require('assert');
const store = {};
let dbDown = false;
require('../syncStore').getSetting = async (k, dflt) => { if (dbDown) throw new Error('db timeout'); return k in store ? store[k] : dflt; };
require('../syncStore').setSetting = async (k, v) => { store[k] = v; };
const q = require('../stephanieQuiz');
const qs = [{ a: 7, b: 23, answer: 161 }, { a: 8, b: 47, answer: 376 }, { a: 12, b: 14, answer: 168 }, { a: 6, b: 38, answer: 228 }, { a: 15, b: 26, answer: 390 }];

assert.deepStrictEqual(q.readAnswers(qs, '161, 366, 168, 228, 380'), [161, 366, 168, 228, 380]);
assert.deepStrictEqual(q.readAnswers(qs, '1. 161\n2. 366\n3. 168'), [161, 366, 168, null, null]);
assert.deepStrictEqual(q.readAnswers(qs, '8 x 47 = 366, 7 × 23 = 161'), [161, 366, null, null, null]);
assert.deepStrictEqual(q.readAnswers(qs, '1,064 2 3 4 5'), [1064, 2, 3, 4, 5]);
assert.strictEqual(q.readAnswers(qs, 'call me at 5 about the 3 invoices for the client tomorrow'), null);
assert.strictEqual(q.breakdown(8, 47), '8 × 47 = 8 × 40 + 8 × 7 = 320 + 56 = 376');

(async () => {
  store.steph_quiz = JSON.stringify({ at: Date.now(), level: 1, questions: qs, graded: null });
  const block = await q.quizBlock('161, 366, 168, 228, 380');
  assert(/GRADED IN CODE/.test(block));
  assert(/8 × 47: he said 366 ✗ \(right answer 376; work it: 8 × 47 = 8 × 40 \+ 8 × 7/.test(block), block);
  assert(/GO OVER EVERY ✗/.test(block) && /Don't give him any extra problems/.test(block) && !/similar problem/.test(block));
  assert(/\[QUIZ_SCORE: 3\]/.test(block));
  const saved = JSON.parse(store.steph_quiz);
  assert.strictEqual(saved.graded, 3);
  assert.strictEqual(saved.missedToday.length, 2);

  // Later turn: the misses and his answers are still in front of her.
  const later = await q.quizBlock('go over the ones I got wrong');
  assert(/THE ONES HE GOT WRONG TODAY/.test(later) && /8 × 47 = 376 \(he said 366/.test(later), later);
  assert(/HIS ANSWERS TO THIS SET/.test(later));
  // Not graded twice.
  assert(!/GRADED IN CODE/.test(await q.quizBlock('161, 376, 168, 228, 390')));

  // All right.
  store.steph_quiz = JSON.stringify({ at: Date.now(), level: 1, questions: qs, graded: null });
  assert(/All right/.test(await q.quizBlock('161 376 168 228 390')));
  // Database not answering: no fresh set on top of the waiting one (2026-11-27).
  const sends = [];
  q._setDeps({ send: async (t) => { sends.push(t); }, lastHeard: async () => 0, lessonDoneDay: async () => '' });
  dbDown = true;
  await assert.rejects(() => q.tick({ force: false, now: new Date('2026-11-27T15:00:00Z') }), /db timeout/);
  assert.strictEqual(sends.length, 0, 'nothing sent when the state cannot be read');
  dbDown = false;
  // Short set: matched by value, never by position (2026-11-29: 255 was right for 15 x 17).
  {
    const set = [{ a: 53, b: 6, answer: 318 }, { a: 15, b: 17, answer: 255 }, { a: 7, b: 23, answer: 161 }, { a: 12, b: 14, answer: 168 }, { a: 8, b: 47, answer: 376 }];
    const ok = q.readAnswers(set, '318, 255, 161, 168');
    assert.deepStrictEqual(Array.from(ok), [318, 255, 161, 168, null], 'values land on their questions');
    assert.ok(!ok.ambiguous, 'all placed');
    const skip2 = q.readAnswers(set, '318, 161, 168, 376');
    assert.deepStrictEqual(Array.from(skip2), [318, null, 161, 168, 376]);
    const amb = q.readAnswers(set, '318, 999, 161, 168');
    assert.deepStrictEqual(amb.ambiguous, [999], 'a number that fits nothing is not paired by position');
    store.steph_quiz = JSON.stringify({ at: Date.now(), questions: set, graded: null });
    const blk = await q.quizBlock('318, 999, 161, 168');
    assert.match(blk, /did NOT grade by position/);
    assert.match(blk, /ask which question he skipped/);
    assert.strictEqual(JSON.parse(store.steph_quiz).results, undefined, 'nothing saved as wrong');
  }
  console.log('quiz grading ok');
})().catch((e) => { console.error(e); process.exit(1); });
