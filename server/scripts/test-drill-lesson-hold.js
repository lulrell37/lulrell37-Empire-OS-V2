// Build List #10 (owner, 2026-12-11/12): a drill pause ends that night; each morning the sets wait while that day's
// lesson is in progress, until it's checked off or he's been quiet in her chat for an hour. No network.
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
  // --- pure rule ---
  const lesson = { lesson: 2, startedAt: ET('07:40'), at: ET('07:50'), sections: ['a', 'b'] };
  assert(q.lessonHold({ lesson, lastHeard: ET('07:55'), now: ET('08:00') }), 'lesson in progress, he is talking: hold');
  assert.strictEqual(q.lessonHold({ lesson: null, lastHeard: ET('07:55'), now: ET('08:00') }), '', 'no lesson: sets start');
  assert.strictEqual(q.lessonHold({ lesson, lastHeard: ET('07:55'), now: ET('08:55') }), '', '60 quiet minutes: sets start');
  assert(q.lessonHold({ lesson, lastHeard: ET('08:10'), now: ET('09:00') }), 'still talking within the hour: hold');
  assert.strictEqual(q.lessonHold({ lesson: { ...lesson, startedAt: ET('20:00', '2026-12-11'), at: ET('20:30', '2026-12-11') }, lastHeard: ET('07:59'), now: ET('08:00') }), '', 'yesterday\'s lesson does not hold today');
  assert.strictEqual(q.lessonHold({ lesson, lastHeard: ET('09:00'), lastSetAt: ET('08:30'), now: ET('09:10') }), '', 'once the day\'s sets began, a lesson does not hold them');
  assert(q.lessonHold({ lesson, lastHeard: ET('07:00'), lastSetAt: ET('21:30', '2026-12-11'), now: ET('08:00') }), 'yesterday\'s last set does not count; her own LESSON_POS at 7:50 keeps it live');

  // --- tick wiring ---
  const sent = [];
  let cur = lesson, heard = ET('07:55');
  q._setDeps({ send: async (t) => sent.push(t), lesson: async () => cur, lastHeard: async () => heard });
  settings.steph_quiz_on = '1';
  settings.steph_quiz = JSON.stringify({ at: ET('21:30', '2026-12-11'), questions: [{ a: 3, b: 14, answer: 42 }], graded: 3 });
  let r = await q.tick({ now: new Date(ET('08:00')) });
  assert(/holding for the lesson/.test(r.skipped || ''), JSON.stringify(r)); assert.strictEqual(sent.length, 0);
  cur = null; // lesson checked off (saveLesson(null))
  r = await q.tick({ now: new Date(ET('08:30')) });
  assert.strictEqual(r.sent, true, JSON.stringify(r)); assert.strictEqual(sent.length, 1);
  // [QUIZ_NOW] (force) is never held.
  cur = lesson; settings.steph_quiz = JSON.stringify({ at: ET('21:30', '2026-12-11'), questions: [{ a: 3, b: 14, answer: 42 }], graded: 3 });
  r = await q.tick({ force: true, now: new Date(ET('08:00')) });
  assert.strictEqual(r.sent, true);
  // A broken lesson read never blocks the drill.
  settings.steph_quiz = JSON.stringify({ at: ET('21:30', '2026-12-11'), questions: [{ a: 3, b: 14, answer: 42 }], graded: 3 });
  q._setDeps({ send: async (t) => sent.push(t), lesson: async () => { throw new Error('db down'); }, lastHeard: async () => heard });
  const errs = []; const ce = console.error; console.error = (...a) => errs.push(a.join(' '));
  r = await q.tick({ now: new Date(ET('08:00')) });
  console.error = ce;
  assert.strictEqual(r.sent, true); assert(errs.some((e) => /stephanie quiz failed: lesson state/.test(e)));

  // --- a pause ends that night ---
  q._setDeps({ send: async (t) => sent.push(t), lesson: async () => null, lastHeard: async () => 0 });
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
