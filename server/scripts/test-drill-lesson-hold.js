// Build List #10 (owner, 2026-12-11/12): a drill pause ends that night; each morning the sets wait while that day's
// lesson, until it's done, he's been quiet in her chat for an hour, or 11 AM with no lesson (owner, 2026-12-17). No network.
// node server/scripts/test-drill-lesson-hold.js
const assert = require('assert');
const store = require('../syncStore');
const settings = {};
store.getSetting = async (k, d) => (k in settings ? settings[k] : d);
store.setSetting = async (k, v) => { settings[k] = String(v); };
require('../away').isAway = async () => false;
const q = require('../stephanieQuiz');

// 2026-12-12 is EST (UTC-5): 13:00Z = 8:00 AM ET.
const ET = (hhmm, day = '2026-12-12') => { const [h, m] = hhmm.split(':').map(Number); return Date.UTC(...day.split('-').map((x, i) => (i === 1 ? Number(x) - 1 : Number(x))), h + 5, m); };
const MIN = 60e3;

(async () => {
  // --- pure rule (owner, 2026-12-17: "her drills should start after our lessons… if we don't do a lesson by 11am then
  // she starts the drills") ---
  assert(q.lessonHold({ now: ET('08:00') }), 'no lesson yet at 8 AM: wait for it');
  assert(/11 AM/.test(q.lessonHold({ now: ET('10:59') })), 'still waiting at 10:59');
  assert.strictEqual(q.lessonHold({ now: ET('11:00') }), '', 'no lesson by 11 AM: sets start');
  assert(q.lessonHold({ lastHeard: ET('10:40'), now: ET('11:15') }), 'a lesson running past 11 holds');
  assert.strictEqual(q.lessonHold({ lastHeard: ET('10:00'), now: ET('11:05') }), '', 'an hour quiet after 11: sets start');
  assert.strictEqual(q.lessonHold({ lastHeard: ET('07:55'), doneDay: '2026-12-12', now: ET('08:10') }), '', 'lesson done today: sets start at once');
  assert(q.lessonHold({ doneDay: '2026-12-11', now: ET('08:10') }), 'yesterday\'s done lesson does not count');
  assert.strictEqual(q.lessonHold({ lastHeard: ET('09:00'), lastSetAt: ET('08:30'), now: ET('09:10') }), '', 'once the day\'s sets began, nothing holds them');
  assert(q.lessonHold({ lastSetAt: ET('21:30', '2026-12-11'), now: ET('08:00') }), 'yesterday\'s last set does not count');
  assert(q.lessonHold({ lastHeard: ET('21:30', '2026-12-11'), now: ET('08:00') }), 'last night\'s chat still waits for the morning lesson');

  // --- tick wiring ---
  const sent = [];
  let heard = ET('07:55'), doneDay = '';
  q._setDeps({ send: async (t) => sent.push(t), lastHeard: async () => heard, lessonDoneDay: async () => doneDay });
  settings.steph_quiz_on = '1';
  settings.steph_quiz = JSON.stringify({ at: ET('21:30', '2026-12-11'), questions: [{ a: 3, b: 14, answer: 42 }], graded: 3 });
  let r = await q.tick({ now: new Date(ET('08:00')) });
  assert(/holding for the lesson/.test(r.skipped || ''), JSON.stringify(r)); assert.strictEqual(sent.length, 0);
  doneDay = '2026-12-12'; // [LESSON_DONE] / [LESSON_END]
  r = await q.tick({ now: new Date(ET('08:30')) });
  assert.strictEqual(r.sent, true, JSON.stringify(r)); assert.strictEqual(sent.length, 1);
  // A set waiting while he is talking with her: no reminder, no hand-off to A.R.A.
  heard = ET('08:50');
  r = await q.tick({ now: new Date(ET('09:00')) });
  assert(/talking with her/.test(r.skipped || ''), JSON.stringify(r)); assert.strictEqual(sent.length, 1);
  heard = ET('08:00');
  r = await q.tick({ now: new Date(ET('09:00')) });
  assert.strictEqual(r.reminded, 1, JSON.stringify(r));
  // [QUIZ_NOW] (force) is never held.
  doneDay = ''; heard = ET('07:55');
  settings.steph_quiz = JSON.stringify({ at: ET('21:30', '2026-12-11'), questions: [{ a: 3, b: 14, answer: 42 }], graded: 3 });
  r = await q.tick({ force: true, now: new Date(ET('08:00')) });
  assert.strictEqual(r.sent, true);
  // A broken lesson read never blocks the drill after 11.
  settings.steph_quiz = JSON.stringify({ at: ET('21:30', '2026-12-11'), questions: [{ a: 3, b: 14, answer: 42 }], graded: 3 });
  q._setDeps({ send: async (t) => sent.push(t), lessonDoneDay: async () => { throw new Error('db down'); }, lastHeard: async () => 0 });
  const errs = []; const ce = console.error; console.error = (...a) => errs.push(a.join(' '));
  r = await q.tick({ now: new Date(ET('11:30')) });
  console.error = ce;
  assert.strictEqual(r.sent, true); assert(errs.some((e) => /stephanie quiz failed: lesson state/.test(e)));

  // --- the lesson side: aside, end, stale question ---
  const c = require('../stephanieCourse');
  settings.stephanie_lesson = JSON.stringify({ lesson: 4, title: 'Sync', sections: ['a', 'b', 'c', 'd', 'e'], pos: 5, question: 'Does a semaphore of 1 act like a mutex?', at: Date.now(), startedAt: Date.now() });
  assert(/paused/.test(await c.setAside('the history track')));
  let l = JSON.parse(settings.stephanie_lesson);
  assert(c.onAside(l) && !l.question, 'aside drops the old question');
  assert.strictEqual(await c.lessonProblem('Section 9 of history: the first stars'), '', 'no position fight during an aside');
  assert(/Back to the course/.test(await c.setAside('none')));
  assert(!c.onAside(JSON.parse(settings.stephanie_lesson)));
  assert.strictEqual(c.liveQuestion({ question: 'q', at: Date.now() - 4 * 3600e3 }), '', 'a question 4 hours old is dead');
  assert.strictEqual(c.liveQuestion({ question: 'q', at: Date.now() }), 'q');
  assert(/drill can start/.test(await c.endForToday()));
  assert.strictEqual(settings.stephanie_lesson_done_day, new Intl.DateTimeFormat('en-CA', { timeZone: 'America/New_York' }).format(new Date()));
  assert(/NO FILLER/.test(c.COURSE_TOOLS) && /never announce or restate how you're going to teach/.test(c.COURSE_TOOLS), 'no announcing the teaching style');
  assert(c.COURSE_TAGS.has('LESSON_ASIDE') && c.COURSE_TAGS.has('LESSON_END') && /LESSON_ASIDE/.test(c.COURSE_TOOLS) && /11 AM/.test(c.COURSE_TOOLS));
  const src = require('fs').readFileSync(require('path').join(__dirname, '..', 'stephanieCourse.js'), 'utf8');
  assert(src.includes('never tell him it didn\'t answer your question and never open with "No"'), 'no "No, that didn\'t answer" openers');

  // --- a pause ends that night ---
  q._setDeps({ send: async (t) => sent.push(t), lessonDoneDay: async () => '', lastHeard: async () => 0 });
  settings.steph_quiz_on = '1'; settings.steph_quiz_resume_day = '';
  await q.quizTag('QUIZ_OFF', '', 'pause the drills');
  assert.strictEqual(settings.steph_quiz_on, '0');
  const today = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/New_York' }).format(new Date());
  assert.strictEqual(settings.steph_quiz_resume_day, q.nextDay(today));
  assert.strictEqual(await q.isOn(), false);
  settings.steph_quiz_resume_day = today; // "tomorrow" has come
  assert.strictEqual(await q.isOn(), true); assert.strictEqual(settings.steph_quiz_on, '1');
  assert(/rest of that day/.test(q.QUIZ_TOOLS) && /morning/.test(q.QUIZ_TOOLS));
  console.log('drill lesson hold ok');
})().catch((e) => { console.error(e); process.exit(1); });
