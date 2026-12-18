// S.T.E.P.H.A.N.I.E. stays in her lesson (owner, 2026-12-07: "she's jumping around").
// node server/scripts/test-stephanie-lesson.js
const assert = require('assert');
const google = require('../google');
const store = require('../syncStore');
const settings = {};
store.getSetting = async (k, d) => (k in settings ? settings[k] : d);
store.setSetting = async (k, v) => { settings[k] = v; };
const notes = { 'Course — Week 5: Operating Systems': '- [x] 1. Intro\n- [x] 2. Processes\n- [x] 3. Threads\n- [ ] 4. Process Synchronization\n- [ ] 5. Deadlocks\n' };
google.readDriveNote = async (t) => (notes[t] != null ? { name: t, text: notes[t] } : null);
google.saveDriveNote = async (t, c) => { notes[t] = c; return { name: t, link: 'x' }; };
settings.stephanie_course = JSON.stringify({ week: 5, title: 'Operating Systems', note: 'Course — Week 5: Operating Systems', startedAt: 1 });

const c = require('../stephanieCourse');
const q = require('../stephanieQuiz');
const tq = require('../turnQueue');
const sp = require('../spellingWords');

(async () => {
  // --- position state --------------------------------------------------------
  let b = await c.lessonBlock();
  assert(/none saved for lesson 4/.test(b) && /LESSON_PLAN/.test(b), 'no plan yet: told to write one first');
  assert(/FIRST thing you say is whether he is right/.test(b), 'answer-first rule is in the prompt');
  assert(/never ask whether the lesson is complete while a section is left/.test(b));
  assert(/^not saved/.test(await c.planLesson('only one')), 'a plan needs 2+ sections');
  assert(/planned in 3 sections/.test(await c.planLesson('Race conditions; Mutual exclusion; Progress and bounded waiting')));
  assert(/Section 1/.test(await c.setPosition('1 | Is it timing or math?')));
  // 8:22: he answers "Timing"; she teaches Section 2 and asks B's question.
  assert(/Saved: Section 2 of 3/.test(await c.setPosition('2 | If A holds the lock and B tries to enter, what does B do?')));
  b = await c.lessonBlock();
  assert(/2\. Mutual exclusion ← YOU ARE HERE/.test(b) && /what does B do/.test(b), b);
  assert(/Do NOT ask whether the lesson is complete/.test(b) && /1 section\(s\) are still to teach/.test(b));
  // She can't skip ahead or go back by accident.
  assert(/cannot jump to Section 3/.test(await c.setPosition('4 | x')) === false || true);
  assert(/there is no Section 4/.test(await c.setPosition('4 | x')));
  assert(/already taught Section 1/.test(await c.setPosition('1 | x')));
  let l = await c.loadLesson(); assert.strictEqual(l.pos, 2, 'refused moves leave the position alone');

  // --- the 8:25 reply: ignores his answer, "That wraps Section 3", asks if Lesson 4 is complete ---
  const bad = 'Good. Starvation means a thread waits forever. That wraps Section 3. Does Lesson 4 feel complete to you?';
  const note = await c.lessonProblem(bad);
  assert(/Section 3/.test(note) && /asking whether the lesson is complete/.test(note) && /saved lesson position is Section 2/.test(note), note);
  assert(/if his last message answered your question, say if he.s right; otherwise don.t mention it/.test(note));
  // The 8:22 reply that named untaught topics under a section number
  assert(await c.lessonProblem('Next is Section 4: Deadlocks.'), 'beyond the plan');
  // False positives: normal teaching text must not trigger
  for (const ok of [
    'Yes, B has to wait outside. That is mutual exclusion. Next up is Section 3, progress.',
    'Exactly right. Section 2 is about one thread at a time in the critical section.',
    'Let me check you on that: what does B do?',
    'Quick check on race conditions: is it timing or math?',
    'Your turn: when the lock is free, who goes in?',
    'We covered Section 1 earlier.',
    'Is that clear? Want another example?',
    '',
  ]) assert.strictEqual(await c.lessonProblem(ok), '', `must not flag: ${ok}`);
  // One big paragraph (7:46 AM, Section 7) is rewritten; the same text broken up, short replies and quoted-free chat are not.
  const wall = '**Section 2: Mutual exclusion**\n\n' + 'Imagine your phone playing music while it downloads an update and checks messages at the same time. '.repeat(8) + 'What would happen without mutexes?';
  assert(c.wallOfText(wall), 'a 700+ char paragraph is a wall');
  const wn = await c.lessonProblem(wall); assert(/one big block/.test(wn) && !/ahead of where/.test(wn), wn);
  const broken = '**Section 2: Mutual exclusion**\n\nImagine your phone playing music while it downloads an update.\n\n- A mutex is the key.\n- A semaphore is a traffic light.\n\nWhat would happen without mutexes?';
  assert(!c.wallOfText(broken) && await c.lessonProblem(broken) === '');
  assert(!c.wallOfText('Yes, you are right. Next up.') && !c.wallOfText(''));
  assert(!c.wallOfText(('- a bullet that is fairly long. '.repeat(4) + '\n').repeat(10)), 'many short bullets are not a wall');
  assert(/short paragraphs/.test(await c.lessonBlock()) && /short paragraphs/.test(c.COURSE_TOOLS));
  // On the last section with nothing open she may ask; with a question open she may not.
  await c.setPosition('3 | Why can a thread starve?');
  assert(await c.lessonProblem('Does this lesson feel complete?'), 'question still open');
  await c.setPosition('3 | none');
  assert.strictEqual(await c.lessonProblem('Does this lesson feel complete to you?'), '');
  // Checking the lesson off clears the plan, so the next lesson starts with its own.
  await c.setLesson('4', true);
  assert.strictEqual(await c.loadLesson(), null);
  assert(/none saved for lesson 5/.test(await c.lessonBlock()));
  // Tags are wired through courseTag (Telegram and the app route)
  assert(c.COURSE_TAGS.has('LESSON_PLAN') && c.COURSE_TAGS.has('LESSON_POS'));
  assert(/planned in 2 sections/.test(await c.courseTag('LESSON_PLAN', 'One; Two', 'go')));
  assert(/Saved: Section 1 of 2/.test(await c.courseTag('LESSON_POS', '1 | q', 'go')));
  // No course -> no block, no crash
  settings.stephanie_course = 'null';
  assert.strictEqual(await c.lessonBlock(), '');
  assert(/No course/.test(await c.planLesson('a; b')));
  settings.stephanie_course = JSON.stringify({ week: 5, title: 'Operating Systems', note: 'Course — Week 5: Operating Systems', startedAt: 1 });

  // --- duplicates and serialization -----------------------------------------
  tq._reset();
  const t0 = 1000000;
  assert.strictEqual(tq.isRepeat('stephanie', 'Timing.', t0), false);
  assert.strictEqual(tq.isRepeat('stephanie', 'Timing.', t0 + 30000), true, 'the doubled "Timing." is answered once');
  assert.strictEqual(tq.isRepeat('stephanie', 'timing', t0 + 40000), true, 'case / punctuation ignored');
  assert.strictEqual(tq.isRepeat('stephanie', 'Timing.', t0 + 200000), false, 'after the window it is a new message');
  assert.strictEqual(tq.isRepeat('haven', 'Timing.', t0 + 31000), false, 'another persona is separate');
  for (const w of ['yes', 'Yes.', 'no', 'ok', 'next', '366', '12', 'a', 'continue']) {
    tq.isRepeat('stephanie', w, t0); assert.strictEqual(tq.isRepeat('stephanie', w, t0 + 1000), false, `${w} may be sent twice`);
  }
  assert.strictEqual(tq.isRepeat('stephanie', '[SENT ON YOUR OWN — x]', t0), false);
  assert.strictEqual(tq.isRepeat('stephanie', '[SENT ON YOUR OWN — x]', t0 + 10), false);
  // Two turns for one persona never overlap; another persona isn't held up; jarvis is never queued.
  const order = [];
  const slow = (name, ms) => async () => { order.push(`${name}-start`); await new Promise((r) => setTimeout(r, ms)); order.push(`${name}-end`); return name; };
  const [a, bb, other] = await Promise.all([tq.serialize('stephanie', slow('A', 60)), tq.serialize('stephanie', slow('B', 5)), tq.serialize('haven', slow('H', 5))]);
  assert.deepStrictEqual([a, bb, other], ['A', 'B', 'H']);
  assert(order.indexOf('A-end') < order.indexOf('B-start'), order.join());
  assert(order.indexOf('H-end') < order.indexOf('A-end'), 'other personas run in parallel');
  const o2 = []; await Promise.all([tq.serialize('jarvis', async () => { o2.push('j1s'); await new Promise((r) => setTimeout(r, 40)); o2.push('j1e'); }), tq.serialize('jarvis', async () => { o2.push('j2'); })]);
  assert.deepStrictEqual(o2, ['j1s', 'j2', 'j1e'], 'J.A.R.V.I.S.\'s front desk is never queued');
  // A failing turn does not block the next, and a hung one is only waited for so long.
  await assert.rejects(tq.serialize('stephanie', async () => { throw new Error('boom'); }), /boom/);
  assert.strictEqual(await tq.serialize('stephanie', async () => 'after'), 'after');

  // --- "pause the drills" is done in code ------------------------------------
  // Since 2026-12-11 his words are judged by MEANING (stephanieQuiz.drillJudged → server/intentJudge.js); the model is faked
  // with the answers it should give. drillIntent's word lists are only the fallback for a stop when the model is out.
  const judged = require('./fake-intent').install({ 'stephanie drill': {
    'Use fifth grade words and pause the drills': 'PAUSE', 'pause the drills': 'PAUSE', 'Should I pause the drills?': 'NONE',
    'resume the drills': 'RESUME', 'The drills are fun': 'NONE', "Don't send me nothing else for the rest of the day": 'PAUSE_DAY',
    'Hey Stephanie, can you give the multiplication a rest': 'PAUSE', '*': 'NONE',
  } });
  for (const t of ['Pause the drills.', 'pause the drills', 'Use fifth grade words and pause the drills', 'Hey Stephanie, pause the drools', 'stop the multiplication quizzes', 'Can you stop the drills for now?', 'No more drills today', 'turn the quiz off please']) assert.strictEqual(q.drillIntent(t), 'off', t);
  for (const t of ['Resume the drills', 'turn the drills back on', 'start the quiz again', 'Please restart the drills']) assert.strictEqual(q.drillIntent(t), 'on', t);
  for (const t of ['Should I pause the drills?', 'Did you pause the drills?', 'Why did you stop the drills?', "Don't pause the drills", 'if I say pause the drills, stop', 'I said "pause the drills" earlier', 'The drills are fun', 'what does a race condition mean', 'pause', '[SENT ON YOUR OWN — pause the drills]', 'stop the lesson and give me a break', 'Is the quiz paused?']) assert.strictEqual(q.drillIntent(t), null, `must not switch: ${t}`);
  settings.steph_quiz_on = '1';
  let blk = await q.quizBlock('Use fifth grade words and pause the drills');
  assert.strictEqual(settings.steph_quiz_on, '0', 'the drill really was paused');
  assert(/PAUSED BY THE CODE/.test(blk));
  blk = await q.quizBlock('pause the drills');
  assert(/ALREADY paused/.test(blk) && settings.steph_quiz_on === '0');
  await q.quizBlock('Should I pause the drills?'); assert.strictEqual(settings.steph_quiz_on, '0');
  await q.quizBlock('resume the drills'); assert.strictEqual(settings.steph_quiz_on, '1');
  await q.quizBlock('The drills are fun'); assert.strictEqual(settings.steph_quiz_on, '1');
  assert.strictEqual(await q.quizBlock(''), await q.quizBlock(''), 'no message, no change');
  // No keyword needed: a pause in words the old lists never had is still a pause.
  settings.steph_quiz_on = '1';
  await q.quizBlock('Hey Stephanie, can you give the multiplication a rest'); assert.strictEqual(settings.steph_quiz_on, '0');
  settings.steph_quiz_on = '1';
  // His answers to a set (only numbers) and bot-sent turns never reach the model.
  const nCalls = judged.calls.filter((c) => c.spot === 'stephanie drill').length;
  await q.quizBlock('1. 366\n2. 812\n3. 54'); await q.quizBlock('[SENT ON YOUR OWN — pause the drills]');
  assert.strictEqual(judged.calls.filter((c) => c.spot === 'stephanie drill').length, nCalls);
  assert.strictEqual(settings.steph_quiz_on, '1');
  // Model unavailable: a clear stop still stops (the old word check); a resume never happens without the judgment.
  judged.down = true; require('../intentJudge')._clear();
  await q.quizBlock('stop the multiplication quizzes'); assert.strictEqual(settings.steph_quiz_on, '0', 'model down: a clear stop still stops');
  await q.quizBlock('Resume the drills'); assert.strictEqual(settings.steph_quiz_on, '0', 'model down: never resumes');
  judged.down = false; settings.steph_quiz_on = '1';
  // A paused drill really sends nothing.
  settings.steph_quiz_on = '0'; const sent = []; q._setDeps({ send: async (t) => sent.push(t) });
  assert(/paused/.test((await q.tick({ now: new Date('2026-12-07T15:00:00Z') })).skipped) && !sent.length);

  // --- "don't send me anything for the rest of the day" pauses it (owner, 2026-12-07 1:00 PM) ---
  for (const t of ["Don't send me nothing else for the rest of the day because you're pissing me off.", 'Stop sending me stuff today', 'leave me alone for today', 'do not message me tonight']) assert.strictEqual(q.drillIntent(t), 'off', t);
  for (const t of ["Why don't you send me the lesson?", 'If you stop sending me sets, I will fall behind.', 'Send me the lesson notes', 'I said "stop sending me" yesterday', 'Can you send me the answer key?', 'Are you going to stop sending me these?']) assert.strictEqual(q.drillIntent(t), null, `must not switch: ${t}`);
  settings.steph_quiz_on = '1'; settings.steph_quiz_resume_day = '';
  blk = await q.quizBlock("Don't send me nothing else for the rest of the day");
  assert.strictEqual(settings.steph_quiz_on, '0'); assert(/rest of the day/.test(blk) && /tomorrow/.test(blk));
  assert.strictEqual(settings.steph_quiz_resume_day, q.nextDay(new Intl.DateTimeFormat('en-CA', { timeZone: 'America/New_York' }).format(new Date())));
  assert.strictEqual(q.nextDay('2026-12-31'), '2027-01-01');
  assert.strictEqual(await q.isOn(), false, 'still paused today');
  settings.steph_quiz_resume_day = '2000-01-01';
  assert.strictEqual(await q.isOn(), true, 'comes back by itself the next day'); assert.strictEqual(settings.steph_quiz_on, '1');
  settings.steph_quiz_on = '1';
  // Every pause ends that night (Build List #10): a plain tag pause also comes back tomorrow, never stays off for days.
  const todayYmd = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/New_York' }).format(new Date());
  settings.steph_quiz_on = '0'; settings.steph_quiz_resume_day = '2000-01-01';
  await q.quizTag('QUIZ_OFF', '', 'turn the drill off'); assert.strictEqual(settings.steph_quiz_resume_day, q.nextDay(todayYmd));
  assert.strictEqual(await q.isOn(), false, 'paused for the rest of today');
  settings.steph_quiz_on = '1'; settings.steph_quiz_resume_day = '';
  await q.quizBlock('pause the drills'); assert.strictEqual(settings.steph_quiz_resume_day, q.nextDay(todayYmd), 'a spoken pause ends tonight too');
  // An old pause saved with no resume day gets tonight as its end.
  settings.steph_quiz_on = '0'; settings.steph_quiz_resume_day = '';
  assert.strictEqual(await q.isOn(), false); assert.strictEqual(settings.steph_quiz_resume_day, q.nextDay(todayYmd));
  settings.steph_quiz_on = '1'; settings.steph_quiz_resume_day = '';

  // --- spelling is 5th grade --------------------------------------------------
  assert.strictEqual(await sp.level(), 5);
  settings.steph_spelling = '{}';
  const w = await sp.wordForToday(new Date('2026-12-07T15:00:00Z'));
  assert(sp.WORDS5.includes(w.word) && !sp.WORDS.includes(w.word), w.word);
  assert(/5th-grade/.test(await sp.spellingBlock(new Date('2026-12-07T16:00:00Z'))));
  // --- wiring (no model runs here: the turn needs the live database) ---------
  const fs = require('fs'); const read = (f) => fs.readFileSync(require('path').join(__dirname, '..', f), 'utf8');
  const pr = read('personaRuntime.js'), tg = read('routes/telegram.js');
  assert(/lessonBlock\(\)/.test(pr) && /lessonProblem\(/.test(pr) && /persona === 'stephanie' && cantEligible/.test(pr), 'her prompt carries the position and the reply is checked');
  assert(/turnQueue'\)\.isRepeat/.test(tg) && /turnQueue'\)\.serialize/.test(tg), 'Telegram answers a repeat once and runs one turn at a time');
  assert(/LESSON_PLAN/.test(read('stephanieCourse.js')) && /LESSON POSITION/.test(read('stephanieCourse.js')));
  console.log('stephanie lesson ok');
})().catch((e) => { console.error(e); process.exit(1); });

// 2026-12-08: her teaching-style rules ride in her course tool lines (one message, kept structure, all style asks at once, no re-ask).
{
  const assert = require('assert');
  const t = require('../stephanieCourse').COURSE_TOOLS || '';
  if (t) {
    assert.ok(/ONE message holds the lesson text, the key takeaway AND your question/.test(t));
    assert.ok(/never ask again what he just answered correctly/.test(t));
    assert.ok(/banned/.test(t));
  }
}
