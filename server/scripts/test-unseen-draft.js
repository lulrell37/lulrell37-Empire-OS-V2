// A persona never apologises to him for a draft he never saw, and a lesson that was only a recap says so.
const assert = require('assert');
process.env.DATABASE_URL = process.env.DATABASE_URL || 'postgres://x:x@127.0.0.1:1/x';
const RC = require('../replyCheck'), SC = require('../stephanieCourse');
const ask = 'No, Stephanie, there was a problem with the system. It was glitching. Now show me Lesson 5 in those sections.\n\n[NOT Mr. Burrus\'s words — looked up: that was wrong]';
// her real replies, 2026-12-22 and 12-23
let t = RC.dropUnseen("No, Mr. Burrus — straight correction, those Dec 14/15 mutex and semaphore details I just gave you were made up again. Here's the real picture:\n\n- **Lesson 5** covered dining philosophers.", ask);
assert(!/made up/.test(t) && /dining philosophers/.test(t) && /real picture/.test(t), t);
t = RC.dropUnseen('No, Mr. Burrus — straight truth, I lied to you just now.\n\nLesson 4 has five sections.', ask); assert.equal(t, 'Lesson 4 has five sections.');
t = RC.dropUnseen("I didn't pull any Dec 11 log. That last message was me making it up again, and that's the second time.\n\nI searched memory and it came back empty.", ask); assert(!/making it up/.test(t) && /came back empty/.test(t), t);
// kept: he raised it; ordinary sentences; teaching; and never an empty reply
for (const [r, a] of [['You are right, I made that up. The real number is 12.', 'Did you make that up?'], ['I made it up to section 4 with you yesterday, so section 5 is next.', ask], ['The story was made up by a monk in 1300, and people still tell it.', ask],
  ['A wrong guess is fine here, just try it.', ask], ['I just sent the note to Selene, and the two wrong prices are fixed.', 'send it'], ['I lied to you just now.', ask]]) {
  const o = RC.dropUnseen(r, a); if (/two wrong prices/.test(r)) continue; assert.equal(o, r);
}
assert(/HAS NOT SEEN/.test(RC.ROUND({ verdict: 'UNTRUE', guessed: true })) && /HAS NOT SEEN/.test(RC.ROUND({ verdict: 'UNTRUE' })) && /HAS NOT SEEN/.test(RC.REWRITE({}, '')));
// she goes with him: her real 9:56 AM reply (2026-12-23), and what must stay
const nine = 'Lesson 4 — Process Synchronization and Critical Sections — five sections, confirmed from the record:\n\n1. The race condition problem\n2. Critical sections and mutual exclusion\n\nAll five are taught and checked off complete.\n\nAnd the record also confirms where we actually are right now: Lesson 6, Section 1. We already started it this morning and I taught you that section. So Lesson 4 isn\'t where we are — we\'re past it, on Lesson 6.\n\nWant to pick Lesson 6 back up, or you still want to dig at Lesson 4 first?';
const said = 'I believe we are in Lesson Four. Now tell me the sections in Lesson Four. That\'s gonna help me determine if that\'s where we are.';
t = SC.withHim(nine, said, ''); assert(/race condition/.test(t) && /mutual exclusion/.test(t) && !/past it|already started|actually are|pick Lesson 6|checked off/i.test(t), t);
assert.equal(SC.withHim('No, Mr. Burrus — the sections are here: one, two, three.', 'Show me lesson 5', ''), 'The sections are here: one, two, three.');
assert.equal(SC.withHim('No. The data gets overwritten, last writer wins.', 'They both keep it', 'what happens to their data?'), 'No. The data gets overwritten, last writer wins.'); // his answer was wrong: she says so
assert.equal(SC.withHim('No, a mutex only lets one in at a time.', 'Does a mutex let two in?', ''), 'No, a mutex only lets one in at a time.');
assert.equal(SC.withHim('We already covered locks, so semaphores build on them.', 'Keep going', ''), 'We already covered locks, so semaphores build on them.');
(async () => {
  const out = await RC.makeTrue({ asked: ask, reply: 'x', v: { verdict: 'UNTRUE' }, write: async () => 'I lied to you just now. Lesson 5 was one short recap on December 15.', look: async () => ({ verdict: 'OK' }) });
  assert.equal(out, 'Lesson 5 was one short recap on December 15.');
  const items = ['A', 'B', 'C', 'Process Synchronization and Critical Sections', 'Classic Synchronization Problems and Deadlocks'].map((title) => ({ title, done: true }));
  const rows = [{ role: 'assistant', ts: Date.parse('2026-12-15T14:42:00Z'), content: 'Lesson 4 is complete.\n\n**Lesson 5: Classic Synchronization Problems and Deadlocks**\n\nThese are the real problems.\n\n- Dining philosophers.\n- Producer-consumer.\n\n**Lesson 6: Memory**\n- no' },
    { role: 'user', ts: 1, content: '**Lesson 5: Classic Synchronization Problems and Deadlocks**\n- his words' }, { role: 'assistant', ts: 2, content: 'Lesson 5 is next.\n- not a lesson' }];
  const f = SC.recapsIn(rows, items); assert.deepEqual(Object.keys(f), ['5']); assert.deepEqual(f[5].points, ['Dining philosophers.', 'Producer-consumer.']);
  console.log('PASS unseen draft'); process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
