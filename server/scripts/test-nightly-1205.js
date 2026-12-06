// node server/scripts/test-nightly-1205.js — nightly review fixes, 2026-12-05 (worker #265).
const assert = require('assert');
const store = {};
require('../syncStore').getSetting = async (k, d) => (k in store ? store[k] : d);
require('../syncStore').setSetting = async (k, v) => { store[k] = v; };
const fs = require('fs'), path = require('path');
const read = (f) => fs.readFileSync(path.join(__dirname, '..', f), 'utf8');

(async () => {
  // 1. Etsy: what a persona reads never carries the retired name as the shop's name.
  const etsy = require('../etsy');
  assert(/Blessed Visionary/.test(etsy.SHOP_LABEL) && /retired/.test(etsy.SHOP_LABEL));
  assert.strictEqual(etsy.SHOP, 'Noir Zodiac Co'); // still how the shop is found at Etsy
  const src = read('etsy.js');
  assert(!/`[^`]*\$\{SHOP\}[^`]*`/.test(src.replace(/new RegExp\(SHOP[^\n]*/, '')), 'a text still prints ${SHOP}');
  const { PINNED } = require('../ownerProfile');
  const pins = PINNED.join('\n');
  assert(/Noir Zodiac Co\. is retired/.test(pins));
  assert(/full literal text, word for word/.test(pins));
  assert(/spell the word he said/.test(pins));
  assert(/never a go-ahead to run a live check/.test(pins));

  // 10/11. spelling block: plain "spell X" command, one word of the day only.
  const sp = require('../spellingWords');
  const b = await sp.spellingBlock();
  assert(/spell <word>/.test(b) && /no clarifying question/.test(b));
  store.steph_spelling = JSON.stringify({ day: sp.dayET(Date.now()), word: 'butter', used: ['butter'] });
  const b2 = await sp.spellingBlock();
  assert(/"butter"/.test(b2) && /ONLY word of the day/.test(b2) && /spell <word>/.test(b2));

  // 9. her lesson prompt: acknowledge his answer first.
  assert(/his answer comes first/.test(read('stephanieCourse.js')));

  // 12/13. quiz review before score, per set.
  const q = require('../stephanieQuiz');
  const qs = [{ a: 3, b: 20, answer: 60 }, { a: 10, b: 23, answer: 230 }, { a: 5, b: 28, answer: 140 }, { a: 7, b: 57, answer: 399 }, { a: 9, b: 93, answer: 837 }];
  store.steph_quiz = JSON.stringify({ at: Date.now(), level: 1, questions: qs, graded: null });
  const block = await q.quizBlock('60, 230, 140, 401, 837');
  assert(/BEFORE THE SCORE/.test(block) && /never say "already went over it"/.test(block));
  // The reply that only gives the score: flagged. One that walks through the miss: fine.
  const miss = await q.unreviewedMisses("Score's locked in, 3/5.");
  assert.strictEqual(miss.length, 1);
  assert.strictEqual((await q.unreviewedMisses("Score's locked in at 4/5, Mr. Burrus — already went over #4 with you above, so that one's done.")).length, 1);
  assert.deepStrictEqual(await q.unreviewedMisses('Here is the review: 7 × 57 = 399, split 57 into 50 and 7. Score 4/5.'), []);
  assert.deepStrictEqual(await q.unreviewedMisses('Good question about the lesson, no number talk.'), []); // no score talk: untouched
  // Old set (graded 10 minutes ago): not forced again on an unrelated later turn.
  const st = JSON.parse(store.steph_quiz); st.gradedAt = Date.now() - 10 * 60e3; store.steph_quiz = JSON.stringify(st);
  assert.deepStrictEqual(await q.unreviewedMisses('your score was 3/5'), []);
  // A fully right set has nothing to review.
  store.steph_quiz = JSON.stringify({ at: Date.now(), level: 1, questions: qs, graded: null });
  await q.quizBlock('60 230 140 399 837');
  assert.deepStrictEqual(await q.unreviewedMisses('5/5, nice.'), []);

  // 5. do-over guard exists and uses the topic check; its helper keeps on-topic answers.
  const rt = read('personaRuntime.js');
  assert(/!ft\.onTopic\(fix, userText\)/.test(rt));
  assert(/unreviewedMisses/.test(rt));
  const ft = require('../followThrough');
  assert.strictEqual(ft.onTopic('No record of your first workspace location, or specific objects.', 'Can you read the scripts back word for word, please?'), false);
  assert.strictEqual(ft.onTopic('Here are the scripts, word for word: Script one...', 'Can you read the scripts back word for word, please?'), true);
  assert.strictEqual(ft.onTopic('Done.', 'yes'), true);
  assert.strictEqual(ft.onTopic('anything', '[SENT ON YOUR OWN'), true); // bot-sent turns are never judged
  console.log('test-nightly-1205: ok');
})().catch((e) => { console.error(e); process.exit(1); });
