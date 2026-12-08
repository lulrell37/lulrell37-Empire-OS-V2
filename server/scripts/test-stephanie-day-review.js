// node server/scripts/test-stephanie-day-review.js — fixes from the 2026-12-07 chat review (worker #299).
const assert = require('assert');
const store = {}; let now = Date.UTC(2026, 11, 7, 17, 0);
const S = require('../syncStore');
S.getSetting = async (k, d) => (k in store ? store[k] : d);
S.setSetting = async (k, v) => { store[k] = v; };
const q = require('../stephanieQuiz');
const sp = require('../spellingWords');
const away = require('../away');
away._setDeps({ getSetting: S.getSetting, setSetting: S.setSetting, now: () => now });
const set = [{ a: 2, b: 19, answer: 38 }, { a: 17, b: 4, answer: 68 }, { a: 16, b: 8, answer: 128 }, { a: 8, b: 37, answer: 296 }, { a: 5, b: 27, answer: 135 }];
(async () => {
  // 1. "116,135" without a space is two answers; real thousands still join.
  assert.deepStrictEqual(Array.from(q.readAnswers(set, '38, 68, 128, 116,135')), [38, 68, 128, 116, 135]);
  assert.deepStrictEqual(Array.from(q.readAnswers(set, '38,68,128,116,135')), [38, 68, 128, 116, 135]);
  assert.deepStrictEqual(Array.from(q.readAnswers(qs1(), '1,064 2 3 4 5')), [1064, 2, 3, 4, 5]);
  assert.deepStrictEqual(Array.from(q.readAnswers(set, '38, 68, 1,128, 296, 135')), [38, 68, 1128, 296, 135], 'joined when the count already fits');
  // 2. A short answer is remembered: no reminder lands on it, and her prompt says so.
  store.steph_quiz = JSON.stringify({ at: now - 3600e3, questions: set, graded: null, reminders: 0 });
  const blk = await q.quizBlock('38, 68, 128, 999');
  assert.match(blk, /did NOT grade by position/);
  assert.ok(JSON.parse(store.steph_quiz).shortAt);
  assert.match(await q.quizBlock('which one'), /ALREADY ANSWERED THIS SET/);
  const sent = []; q._setDeps({ send: async (t) => { sent.push(t); } });
  const r = await q.tick({ now: new Date(now) });
  assert.ok(r.skipped && /short set/.test(r.skipped) && !sent.length, JSON.stringify(r));
  // once graded, nothing of it lingers
  await q.quizBlock('38, 68, 128, 296, 135');
  assert.strictEqual(JSON.parse(store.steph_quiz).graded, 5);
  assert.doesNotMatch(await q.quizBlock('hi'), /ALREADY ANSWERED/);
  // 3. A 3rd-grade word locked in before the level rose is replaced; a 5th-grade one stays.
  store.steph_spelling = JSON.stringify({ day: '2026-12-07', word: 'after', used: ['after'] });
  const w = await sp.wordForToday(new Date(now));
  assert.ok(sp.WORDS5.includes(w.word) && w.word !== 'after' && w.fresh);
  assert.strictEqual((await sp.wordForToday(new Date(now))).word, w.word, 'stays once on the list');
  // 4. "start a fifth grade word" is done by the code, from the list; non-orders do nothing.
  assert.ok(sp.wordIntent("I don't care what's locked in. Unlock it and start a fifth grade word."));
  assert.ok(sp.wordIntent('give me a new word') && sp.wordIntent('Can you give me a different word?'));
  for (const t of ['Are we on a fifth grade level? The word after is not fifth grade.', 'why are you still giving me this word?', 'Spell prophesying.',
    'what is the word of the day?', 'I said give me a new word', 'if you give me a new word I will spell it', '"give me a new word"', '[SENT ON YOUR OWN — new word]', 'the multiplication drills and the words.'])
    assert.strictEqual(sp.wordIntent(t), false, t);
  const note = await sp.applyWordIntent('start a fifth grade word', new Date(now));
  const nw = JSON.parse(store.steph_spelling).word;
  assert.ok(sp.WORDS5.includes(nw) && note.includes(`"${nw}"`));
  assert.strictEqual(await sp.applyWordIntent('Spell prophesying.', new Date(now)), '');
  // 5. "Don't send me nothing else for the rest of the day" really silences her until midnight ET, and survives him writing.
  assert.strictEqual(away.quietIntent("Just shut the fuck up. Don't send me nothing else for the rest of the day because you're pissing me off."), true);
  for (const t of ['stop messaging me', 'shut up', "what if I said don't send me anything for the rest of the day?", "don't shut up today", 'if you keep messaging me I will shut up today?',
    'he said "leave me alone today"', '[SENT ON YOUR OWN — shut up for the rest of the day]', 'Did I say stop sending me stuff today?', 'x'.repeat(500) + " shut up today"])
    assert.strictEqual(away.quietIntent(t), false, t);
  for (const t of ["don't send me that email today", 'stop texting me about the drill today', "Don't send me the invoice until tomorrow", 'stop sending me those today'])
    assert.strictEqual(away.quietIntent(t), false, t);
  assert.strictEqual(away.quietIntent("Please stop messaging me for the rest of the day"), true);
  assert.strictEqual(await away.isAway('stephanie'), false);
  const n = await away.applyQuiet('stephanie', "Shut up. Don't send me anything else for the rest of the day.");
  assert.match(n, /STAY QUIET/);
  assert.strictEqual(await away.isAway('stephanie'), true);
  assert.strictEqual(await away.keyAway('stephanie_quiz'), true);
  assert.strictEqual(await away.isAway('haven'), false, 'only the persona he was talking to');
  assert.strictEqual(await away.noteContact('stephanie'), false, 'his next message does not end a quiet day');
  assert.strictEqual(await away.isAway('stephanie'), true);
  assert.match(await away.awayBlock('stephanie'), /does not end it/);
  q._setDeps({ send: async (t) => { sent.push(t); } });
  assert.ok((await q.tick({ now: new Date(now) })).skipped, 'drill silent');
  const end = away.endOfDayET(now); assert.ok(end > now && end - now <= 24 * 3600e3);
  assert.strictEqual(new Intl.DateTimeFormat('en-US', { timeZone: 'America/New_York', hour: 'numeric', hour12: false }).format(new Date(end)).replace('24', '00'), '00');
  now = end + 60e3; assert.strictEqual(await away.isAway('stephanie'), false, 'ends at midnight ET');
  // a normal "I'm busy" pause is still ended by his next message
  await away.tag('AWAY', 'stephanie', { asked: 'busy', persona: 'stephanie' });
  assert.strictEqual(await away.noteContact('stephanie'), true);
  console.log('stephanie day review ok');
})().catch((e) => { console.error(e); process.exit(1); });
function qs1() { return [{ a: 1, b: 1, answer: 1 }, { a: 1, b: 2, answer: 2 }, { a: 1, b: 3, answer: 3 }, { a: 1, b: 4, answer: 4 }, { a: 1, b: 5, answer: 5 }]; }
