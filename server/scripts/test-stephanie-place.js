// S.T.E.P.H.A.N.I.E., 2026-12-22 9:57-10:17 AM: the course jammed when she moved two lessons in one reply, she couldn't name Lesson 4's
// sections, dragged him back to the Lesson 6 question after every answer, and came back with "On it." and corrections.
// node server/scripts/test-stephanie-place.js
const assert = require('assert');
const google = require('../google'), store = require('../syncStore'), db = require('../db');
const settings = {}, slow = () => new Promise((r) => setTimeout(r, 5));
store.getSetting = async (k, d) => { await slow(); return k in settings ? settings[k] : d; };
store.setSetting = async (k, v) => { await slow(); settings[k] = v; };
const NOTE = 'Course — Week 1260: OS', T = ['Structures', 'Process and Thread Models', 'CPU Scheduling', 'Process Synchronization and Critical Sections', 'Classic Synchronization Problems and Deadlocks', 'Memory Management and Address Translation', 'Virtual Memory'];
const note = (n) => T.map((t, i) => `- [${i < n ? 'x' : ' '}] ${i + 1}. ${t}`).join('\n');
let text = note(3), writes = 0;
google.readDriveNote = async (t) => { await slow(); return { name: t, text }; };
google.saveDriveNote = async (t, c) => { await slow(); writes++; text = c; return { link: 'x' }; };
settings.stephanie_course = JSON.stringify({ week: 1260, title: 'OS', note: NOTE, startedAt: 1 });
const FOUR = ['The race condition problem', 'Critical sections and mutual exclusion', 'Locks (mutexes)', 'Semaphores', 'Real-world synchronization problems'];
const num = (a) => a.map((x, i) => `${i + 1}. ${x}`).join('; ');
// The real rows: the right plan (Dec 11), her headings, and the plan that landed on the wrong lesson (Dec 22).
const rows = [
  { role: 'user', content: `Go\n\n[NOT Mr. Burrus's words\nLESSON_PLAN "x": Lesson 4 (${T[3]}) planned in 5 sections: ${num(FOUR)}. You are on Section 1. Teach only these, in order.\n]` },
  { role: 'assistant', content: '**Section 3: Locks (mutexes)**\nA lock…' }, { role: 'assistant', content: '**Section 4: Semaphores**\n…' }, { role: 'assistant', content: '**Section 5: Real-world synchronization problems**\n…' },
  { role: 'assistant', content: '**Lesson 6, Section 1: Logical vs Physical Addresses**\n…' },
  { role: 'user', content: `x\nLESSON_PLAN "y": Lesson 4 (${T[3]}) planned in 5 sections: ${num(['Why programs need memory management', 'Logical vs physical addresses', 'The MMU', 'Base and limit registers', 'Paging basics'])}. You are on Section 1. Teach only these, in order.` },
];
db.query = async () => ({ rows });
const c = require('../stephanieCourse'), ft = require('../followThrough'), rt = require('fs').readFileSync(`${__dirname}/../personaRuntime.js`, 'utf8');
const asked = "I just told you we are on lesson six.", PLAN = 'What memory management does; Logical vs physical addresses; Address translation; Paging; The TLB';

(async () => {
  // Her 10:01 reply, tags side by side: every one lands, in order.
  const out = await Promise.all([['LESSON_DONE', '4'], ['LESSON_DONE', '5'], ['LESSON_PLAN', PLAN], ['LESSON_POS', '1 | what would happen?']].map(([n, a]) => c.courseTag(n, a, asked)));
  assert(/5\/7 done/.test(out[1]), out[1]); assert(/^Lesson 6 .*5 sections/.test(out[2]), out[2]); assert(/^Saved: Section 1 of 5/.test(out[3]), out[3]);
  assert.strictEqual(text.match(/\[x\]/g).length, 5); assert.strictEqual((await c.loadLesson()).lesson, 6);
  // one failing tag never blocks the next
  const keep = google.readDriveNote; google.readDriveNote = async () => { throw new Error('drive down'); };
  await assert.rejects(c.courseTag('COURSE_STATUS', '', asked)); google.readDriveNote = keep;
  assert(/Lesson 4/.test(await c.courseTag('LESSON_SECTIONS', '4', '')));

  // Lesson 4's names come from the record, exactly, not the misfiled plan.
  assert.strictEqual(await c.sectionsText('4'), `Lesson 4 (${T[3]}), complete: 5 sections: ${num(FOUR)}.`);
  assert(/no section list was saved/.test(await c.sectionsText('lesson 5')), 'a lesson with no list says so');
  assert(/There is no lesson/.test(await c.sectionsText('19')));
  const b = await c.lessonBlock(); assert(b.includes(num(FOUR)) && /What memory management does/.test(b) && /LESSON_GOTO/.test(b));
  // The record stays when the lesson is closed.
  await c.courseTag('LESSON_DONE', '6', 'yes'); assert(/What memory management does/.test(await c.sectionsText('6')));

  // "We're on lesson 6": one tag, one write, its plan back.
  text = note(3); settings.stephanie_lesson = 'null'; writes = 0;
  assert(/^You are on Lesson 6.*Section 3 of 5/.test(await c.courseTag('LESSON_GOTO', '6 | 3', asked)));
  assert.strictEqual(writes, 1); assert.strictEqual(text.match(/\[x\]/g).length, 5);
  assert(/^You are on Lesson 4.*Section 1 of 5/.test(await c.courseTag('LESSON_GOTO', 'lesson 4', 'go back to lesson 4')));
  assert(/no lesson "40"/.test(await c.courseTag('LESSON_GOTO', '40', asked)));
  assert(/^not done/.test(await c.courseTag('LESSON_GOTO', '6', '')), 'only on his own word');
  assert(/^not saved — the course is on Lesson 4/.test(await c.courseTag('LESSON_PLAN', `6 | ${PLAN}`, asked)), 'a plan never lands on another lesson');

  // The old question isn't tacked on.
  const Q = 'If two apps were allowed to write into the same spot in RAM with no landlord stopping them, what would happen to their data?';
  const said = `Lesson 4 had 5 sections.\n\nWe're good there. Back to Lesson 6, Section 1 — still got that question sitting open: if two apps wrote into the same spot in RAM with no landlord stopping them, what would happen to their data?`;
  assert.strictEqual(c.dropDrag(said, 'how many sections are in lesson four?', Q), 'Lesson 4 had 5 sections.');
  assert.strictEqual(c.dropDrag(said, 'Lesson six. Let\'s go.', Q), said, 'he asked to go on: it stays');
  assert.strictEqual(c.dropDrag(said, 'how many?', ''), said);
  const lesson = `**Section 1**\n\nThink of RAM like a building.\n\n${Q}`; assert.strictEqual(c.dropDrag(lesson, 'explain it simpler', Q), lesson, 'a lesson with its own question is left alone');
  const only = `Still open: ${Q}`; assert.strictEqual(c.dropDrag(only, 'hm', Q), only, 'never an empty reply');

  // Follow-ups: dropped when he writes again; an empty one is caught.
  let ran = 0; ft.scheduleFollowUp('stephanie', 'a', 'x', { run: () => ran++, delayMs: 15 }); ft.scheduleFollowUp('ara', 'a', 'x', { run: () => { ran += 10; }, delayMs: 15 });
  assert.strictEqual(ft.dropFollowUps('stephanie'), 1); await new Promise((r) => setTimeout(r, 40)); assert.strictEqual(ran, 10, 'only hers');
  for (const t of ['On it.', '', "I'm on it.", "I don't have it yet. Give me a couple minutes, I'll pull it up."]) assert(ft.hollow(t), t);
  for (const t of [`Lesson 4's five sections:\n1. ${FOUR.join('\n1. ')}`, 'The note says the rent is $1,200, due on the 5th.', 'I opened the course note and your chat; neither has it.']) assert(!ft.hollow(t), t);
  assert(ft.HOLLOW_ROUND('x').startsWith(ft.FOLLOW_PREFIX), 'never schedules another');

  // Nothing is built or filed over her place in the course.
  assert(c.aboutHerPlace("Course tracker won't advance to Lesson 6")); assert(!c.aboutHerPlace('she has no way to send audio books'));
  assert(/aboutHerPlace\(arg\)/.test(rt) && /aboutHerPlace\(aud\.empty\[0\]\.said\)/.test(rt) && /dropDrag\(reply, userText, wasOpen\)/.test(rt) && /courseFacts &&/.test(rt));
  assert(/dropFollowUps\(personaId\)/.test(require('fs').readFileSync(`${__dirname}/../routes/telegram.js`, 'utf8')));
  console.log('PASS stephanie knows where she is'); process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
