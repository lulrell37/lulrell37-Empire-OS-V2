// node server/scripts/test-spelling-word.js — one spelling word a day rides with the drill.
const assert = require('assert');
process.env.STEPH_LESSON_BY_HOUR = '8'; // these sets go at 10 AM ET; the lesson-first hold is tested in test-drill-lesson-hold.js
const store = {};
require('../syncStore').getSetting = async (k, d) => (k in store ? store[k] : d);
require('../syncStore').setSetting = async (k, v) => { store[k] = v; };
const sp = require('../spellingWords');
const q = require('../stephanieQuiz');
(async () => {
  assert.strictEqual(new Set(sp.WORDS).size, sp.WORDS.length, 'no duplicate words');
  assert(sp.WORDS.every((w) => /^[a-z]+$/.test(w)));
  assert.strictEqual(new Set(sp.WORDS5).size, sp.WORDS5.length, 'no duplicate 5th-grade words');
  assert(sp.WORDS5.length >= 150 && sp.WORDS5.every((w) => /^[a-z]+$/.test(w)));
  assert.strictEqual(await sp.level(), 5, 'default level is 5th grade (owner 2026-12-07)');
  const sent = [];
  q._setDeps({ send: async (t) => { sent.push(t); }, lastHeard: async () => 0, lessonDoneDay: async () => '' });
  const d1 = new Date('2026-12-06T15:00:00Z'), d1b = new Date('2026-12-06T15:30:00Z'), d2 = new Date('2026-12-07T15:00:00Z');
  const r1 = await q.tick({ now: d1 });
  assert(r1.word && sent[0].includes(`Spelling word of the day: ${r1.word}`), sent[0]);
  // Same day: same word, even on a fresh set after he answered.
  store.steph_quiz = JSON.stringify({ ...JSON.parse(store.steph_quiz), graded: 5 });
  const r1b = await q.tick({ now: d1b });
  assert.strictEqual(r1b.word, r1.word);
  // Unanswered set's reminder carries it too.
  await q.tick({ now: new Date('2026-12-06T16:00:00Z') });
  assert(sent[2].includes(r1.word) && /Still|haven't/.test(sent[2]));
  // Next day: a new word.
  const r2 = await q.tick({ now: d2 });
  assert.notStrictEqual(r2.word, r1.word);
  // Never repeats until the list runs out.
  const seen = new Set();
  store.steph_spelling = '{}';
  for (let i = 0; i < sp.WORDS5.length; i++) {
    const w = await sp.wordForToday(new Date(Date.UTC(2027, 0, 1 + i, 15)));
    assert(w.fresh && !seen.has(w.word) && sp.WORDS5.includes(w.word)); seen.add(w.word);
  }
  const again = await sp.wordForToday(new Date(Date.UTC(2028, 0, 1, 15)));
  assert(again.restarted, 'restarts only after every word was given');
  // Prompt block: today's word only; quiet other days; quiz block still works without a set.
  store.steph_spelling = JSON.stringify({ day: '2026-12-06', word: 'garden', used: ['garden'] });
  assert(/"garden"/.test(await sp.spellingBlock(d1)));
  // No word yet today: she still knows the feature is built (replay of his request must not read as "can't").
  const none = await sp.spellingBlock(d2);
  assert(/this IS built/.test(none) && /next drill set/.test(none) && /never invent/.test(none), none);
  assert(/this IS built/.test(await q.quizBlock('')), 'quizBlock carries it even with no set today');
  assert.strictEqual(sp.wordLine(null), '');
  // Spelling storage failing never blocks the drill.
  const real = sp.wordForToday; sp.wordForToday = async () => { throw new Error('db'); };
  sent.length = 0; store.steph_quiz = '{}';
  const bad = await q.tick({ now: new Date('2026-12-08T15:00:00Z') });
  assert(bad.sent && sent.length === 1 && !/Spelling word/.test(sent[0]));
  sp.wordForToday = real;
  console.log('spelling word ok');
})().catch((e) => { console.error(e); process.exit(1); });
