// S.T.E.P.H.A.N.I.E.'s course tracker, off his "Learning Everything" roadmap
// (a Google Doc: one "[ ] Week N: Topic" checklist line per week, 1736 of them).
//
//   - One course at a time: a week from the roadmap. Starting one writes a Drive
//     note "Course — Week N: Topic" listing every lesson under that topic as a
//     checklist. The note is the tracker: she checks each lesson off in it.
//   - A lesson is checked off only when he says it's complete ([LESSON_DONE]);
//     the course is finished only when every lesson is checked AND he says he's
//     ready to move on ([COURSE_DONE]). Then the week is checked off in the
//     roadmap itself and the next week is picked AT RANDOM from the weeks not
//     done yet, with its own note.
//   - [ROADMAP_CHECK: N] / [ROADMAP_UNCHECK: N] tick any week in the roadmap by
//     hand (something he learned on his own).
//   - Where he left off goes in A.R.A.'s morning brief (briefSection).
//
// State: app_settings.stephanie_course (the course running) and
// stephanie_done_weeks (every week finished, kept here too in case a roadmap
// edit fails). Done = checked in the roadmap OR in that list.
const { getSetting, setSetting } = require('./syncStore');

const ROADMAP = 'Learning Everything';
const COURSE_KEY = 'stephanie_course';
const DONE_KEY = 'stephanie_done_weeks';
const WEEK_RE = /^\s*\\?\[\s*([xX✓✔]?)\s*\\?\]\s*Week\s+(\d+)\s*:\s*(.+?)\s*$/;
const LESSON_RE = /^\s*[-*]\s*\[\s*([xX]?)\s*\]\s*(?:\d+[.)]\s*)?(.+?)\s*$/;

const parseJson = (raw, d) => { try { const v = typeof raw === 'string' ? JSON.parse(raw || 'null') : raw; return v == null ? d : v; } catch { return d; } };
const google = () => require('./google');

// --- the roadmap ---------------------------------------------------------

// Every week in the roadmap: Map n -> { n, title, done }. A week listed twice
// (the PROGRESS section repeats finished ones) is done if either line is.
function parseRoadmap(text) {
  const weeks = new Map();
  for (const line of String(text || '').split(/\r?\n/)) {
    const m = line.match(WEEK_RE);
    if (!m) continue;
    const n = Number(m[2]);
    const prev = weeks.get(n);
    weeks.set(n, { n, title: prev ? prev.title : m[3].replace(/\\/g, ''), done: !!(m[1] || (prev && prev.done)) });
  }
  return weeks;
}

async function roadmapFile() {
  const file = await google().driveFindByName(ROADMAP);
  if (!file) throw new Error(`no "${ROADMAP}" note in Drive`);
  return file;
}

async function loadRoadmap() {
  const file = await roadmapFile();
  const weeks = parseRoadmap(await google().driveRawText(file));
  if (!weeks.size) throw new Error(`couldn't find any "[ ] Week N: topic" lines in "${file.name}"`);
  const extra = new Set(parseJson(await getSetting(DONE_KEY, '[]'), []).map(Number));
  for (const n of extra) { const w = weeks.get(n); if (w) w.done = true; }
  return { file, weeks };
}

// Tick (or untick) "Week N" in the roadmap. A Google Doc is edited in place
// with the Docs API (its formatting stays); a plain note is rewritten.
async function setRoadmapWeek(n, done = true) {
  const file = await roadmapFile();
  const from = done ? ['[ ]', '[  ]', '[]', '☐'] : ['[x]', '[X]', '[✓]', '[✔]', '☑'];
  const to = done ? '[x]' : '[ ]';
  if (file.mimeType === 'application/vnd.google-apps.document') {
    const requests = from.map((f) => ({ replaceAllText: { containsText: { text: `${f} Week ${n}:`, matchCase: true }, replaceText: `${to} Week ${n}:` } }));
    const r = await google().gapi(`https://docs.googleapis.com/v1/documents/${file.id}:batchUpdate`, { method: 'POST', json: { requests } });
    return (r?.replies || []).reduce((a, x) => a + (x?.replaceAllText?.occurrencesChanged || 0), 0);
  }
  if (/^application\/vnd\.google-apps\./.test(file.mimeType || '')) throw new Error(`the roadmap "${file.name}" is a ${file.mimeType} file; it must be a Google Doc or a plain note to tick weeks`);
  const text = await google().driveRawText(file);
  let changed = 0;
  const out = text.split(/\r?\n/).map((line) => {
    const m = line.match(WEEK_RE);
    if (!m || Number(m[2]) !== n || !!m[1] === done) return line;
    changed++;
    return line.replace(/\\?\[\s*[xX✓✔]?\s*\\?\]/, to);
  }).join('\n');
  if (changed) await google().driveUpdate({ fileId: file.id, content: out });
  return changed;
}

async function markWeek(n, done = true) {
  const list = new Set(parseJson(await getSetting(DONE_KEY, '[]'), []).map(Number));
  if (done) list.add(n); else list.delete(n);
  await setSetting(DONE_KEY, JSON.stringify([...list].sort((a, b) => a - b)));
  let edited = 0, err = null;
  try { edited = await setRoadmapWeek(n, done); } catch (e) { err = e.message; }
  return { edited, err };
}

// --- the course note ------------------------------------------------------

const noteTitle = (w) => `Course — Week ${w.n}: ${w.title}`.replace(/[/\\]/g, '-');

function parseLessons(text) {
  const items = [];
  for (const line of String(text || '').split(/\r?\n/)) {
    const m = line.match(LESSON_RE);
    if (m) items.push({ title: m[2], done: !!m[1] });
  }
  return items;
}

function renderNote(course, items) {
  const done = items.filter((i) => i.done).length;
  return [
    `# Course — Week ${course.week}: ${course.title}`,
    '',
    `From the Learning Everything roadmap. S.T.E.P.H.A.N.I.E. checks each lesson off when Mr. Burrus says it's complete; the week is checked off in the roadmap when every lesson is done and he's ready to move on.`,
    '',
    `Started: ${new Date(course.startedAt).toLocaleDateString('en-US', { timeZone: 'America/New_York', month: 'short', day: 'numeric', year: 'numeric' })} · Progress: ${done}/${items.length}`,
    '',
    '## Lessons',
    '',
    ...items.map((it, i) => `- [${it.done ? 'x' : ' '}] ${i + 1}. ${it.title}`),
    '',
  ].join('\n');
}

// Every lesson under a week's topic, in teaching order (one Claude call).
async function lessonsFor(w) {
  const raw = await require('./llm').claudeText(
    'You are S.T.E.P.H.A.N.I.E., Mr. Burrus\'s personal educator. Break one week of his learning roadmap into its lessons: every subtopic someone has to learn to genuinely understand the main topic, in the order to teach them, from foundations to the most advanced. 8 to 14 lessons, each a short specific title (no numbering, no descriptions). Reply with ONLY a JSON array of strings.',
    [{ role: 'user', content: `Week ${w.n}: ${w.title}` }], { maxTokens: 700 });
  const m = String(raw || '').match(/\[[\s\S]*\]/);
  const list = parseJson(m ? m[0] : null, []);
  const lessons = (Array.isArray(list) ? list : []).map((x) => String(x || '').replace(/[[\]\n]/g, ' ').trim()).filter(Boolean).slice(0, 20);
  if (lessons.length < 3) throw new Error('couldn\'t write the lesson list');
  return lessons;
}

async function readCourse() {
  const course = parseJson(await getSetting(COURSE_KEY, 'null'), null);
  if (!course || !course.week) return null;
  const note = await google().readDriveNote(course.note);
  if (!note) return { course, items: [], missing: true };
  return { course, items: parseLessons(note.text) };
}

async function writeCourse(course, items) {
  const saved = await google().saveDriveNote(course.note, renderNote(course, items));
  return saved.link || null;
}

// --- actions ---------------------------------------------------------------

// Start a course: week `n`, or a random week not done yet.
async function startCourse(n = null, { force = false } = {}) {
  const running = await readCourse();
  if (running && !force) return `A course is already running: Week ${running.course.week}: ${running.course.title}. Finish it ([COURSE_DONE] once every lesson is checked and he's said he's ready) before starting another.`;
  const { weeks } = await loadRoadmap();
  let w;
  if (n != null) {
    w = weeks.get(Number(n));
    if (!w) return `There's no Week ${n} in the roadmap.`;
  } else {
    const open = [...weeks.values()].filter((x) => !x.done && x.n !== running?.course?.week);
    if (!open.length) return 'Every week in the roadmap is checked off. Nothing left to pick.';
    w = open[Math.floor(Math.random() * open.length)];
  }
  const lessons = await lessonsFor(w);
  const course = { week: w.n, title: w.title, note: noteTitle(w), startedAt: Date.now() };
  const link = await writeCourse(course, lessons.map((title) => ({ title, done: false })));
  await setSetting(COURSE_KEY, JSON.stringify({ ...course, link }));
  await saveLesson(null).catch(() => {});
  return `NEW COURSE${n == null ? ' (picked at random from the weeks not done yet)' : ''}: Week ${w.n}: ${w.title}. Note "${course.note}" created${link ? ` (${link})` : ''} with ${lessons.length} lessons:\n${lessons.map((l, i) => `${i + 1}. ${l}`).join('\n')}\nStart with lesson 1.`;
}

function findLesson(items, ref) {
  const r = String(ref || '').trim().toLowerCase();
  if (!r) return items.findIndex((i) => !i.done);
  if (/^\d+$/.test(r)) { const i = Number(r) - 1; return i >= 0 && i < items.length ? i : -1; }
  let i = items.findIndex((x) => x.title.toLowerCase() === r);
  if (i < 0) i = items.findIndex((x) => x.title.toLowerCase().includes(r) || r.includes(x.title.toLowerCase()));
  return i;
}

async function setLesson(ref, done = true) {
  const st = await readCourse();
  if (!st) return 'No course is running. [COURSE_START] picks one.';
  if (st.missing) return `The course note "${st.course.note}" isn't in Drive anymore.`;
  const i = findLesson(st.items, ref);
  if (i < 0) return `No lesson "${ref}" in Week ${st.course.week}. The lessons: ${st.items.map((x, k) => `${k + 1}. ${x.title}`).join('; ')}`;
  st.items[i].done = done;
  await writeCourse(st.course, st.items);
  await saveLesson(null).catch(() => {}); // a new lesson starts with its own plan
  if (done) await markDoneToday().catch((e) => console.error(`stephanie course failed: lesson done day: ${e.message}`));
  const left = st.items.filter((x) => !x.done);
  if (!done) return `Unchecked lesson ${i + 1}: ${st.items[i].title}.`;
  return `Checked off lesson ${i + 1}: ${st.items[i].title} (${st.items.length - left.length}/${st.items.length} done). `
    + (left.length ? `Next: ${left[0].title}.` : `That was the last lesson of Week ${st.course.week}: ${st.course.title}. Ask him if the whole topic is complete and he's ready to move on; only on his yes, [COURSE_DONE].`);
}

// Finish the running course: every lesson checked, the week ticked in the
// roadmap, and the next week picked at random.
async function finishCourse() {
  const st = await readCourse();
  if (!st) return 'No course is running.';
  const left = st.items.filter((x) => !x.done);
  if (left.length) return `Not finished: ${left.length} lesson(s) still unchecked — ${left.map((x) => x.title).join('; ')}. Check each off when he says it's complete first.`;
  const { edited, err } = await markWeek(st.course.week, true);
  await setSetting(COURSE_KEY, 'null');
  await saveLesson(null).catch(() => {});
  const roadmap = edited ? `Week ${st.course.week} checked off in the roadmap.` : `Week ${st.course.week} recorded as done${err ? `, but the roadmap edit failed (${err})` : ', but its line in the roadmap wasn\'t found to tick'}.`;
  return `COURSE COMPLETE: Week ${st.course.week}: ${st.course.title}. ${roadmap}\n${await startCourse(null, { force: true })}`;
}

async function checkWeek(arg, done = true) {
  const n = parseInt(String(arg || '').replace(/\D+/g, ' ').trim(), 10);
  if (!n) return 'Which week? Give its number.';
  const { weeks } = await loadRoadmap();
  const w = weeks.get(n);
  if (!w) return `There's no Week ${n} in the roadmap.`;
  const { edited, err } = await markWeek(n, done);
  return `Week ${n}: ${w.title} ${done ? 'checked off' : 'unchecked'}${edited ? ' in the roadmap' : err ? ` (recorded, but the roadmap edit failed: ${err})` : ' (recorded; it was already that way in the roadmap)'}.`;
}

// --- where she is inside a lesson ------------------------------------------------
// Owner, 2026-12-07 ("we're going through the lesson and then she's jumping around"): the
// course tracks lessons only, so inside a lesson she improvised sections, claimed ones that
// were never taught ("That wraps Section 3") and asked if the lesson was complete with
// sections left. Now she writes the lesson's sections down first ([LESSON_PLAN]) and moves
// through them one at a time ([LESSON_POS]); the code keeps the position, refuses a skip and
// puts it in her prompt every turn. State: app_settings.stephanie_lesson.
const LESSON_KEY = 'stephanie_lesson';
const loadLesson = async () => { const l = parseJson(await getSetting(LESSON_KEY, 'null'), null); return l && Array.isArray(l.sections) && l.sections.length ? l : null; };
const saveLesson = (l) => setSetting(LESSON_KEY, l ? JSON.stringify(l) : 'null');

// The record of every lesson's section names, kept after the lesson is closed (owner, 2026-12-22: "what are the section names in
// lesson four?" — the plan was thrown away when the lesson was checked off, so she searched for ten minutes and made a list up).
// State: app_settings.stephanie_lesson_log = { "<week>:<lesson>": { title, sections, at } }.
const LOG_KEY = 'stephanie_lesson_log';
const loadLog = async () => { const v = parseJson(await getSetting(LOG_KEY, '{}'), {}); return v && typeof v === 'object' && !Array.isArray(v) ? v : {}; };
async function recordPlan(week, l) {
  try { const log = await loadLog(); log[`${week}:${l.lesson}`] = { title: l.title, sections: l.sections, at: Date.now() }; await setSetting(LOG_KEY, JSON.stringify(log)); }
  catch (e) { console.error(`stephanie course failed: lesson record: ${e.message}`); }
}
// Lessons planned before the record existed: the plans are still word for word in her chat ("Lesson 4 (…) planned in 5 sections:
// 1. …"). A plan saved under the wrong lesson (2026-12-22, 10:01 AM: Lesson 6's sections under Lesson 4) never wins over the one
// whose sections were really taught: the plan whose names head her own lesson messages is the right one.
const PLANNED = /Lesson (\d+) \(([^)\n]+)\) planned in \d+ sections: ([^\n]+?)\. You are on Section/g;
const words = (x) => String(x || '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
function plansIn(rows, items) {
  const found = {}, taught = rows.filter((x) => x.role !== 'user').map((x) => String(x.content || '')).join('\n').split('\n')
    .filter((x) => /^\W*(?:lesson \d+\W+)?section\s+\d+/i.test(x)).map(words);
  for (const x of rows) for (const m of String(x.content || '').matchAll(PLANNED)) {
    const i = Number(m[1]) - 1;
    if (!items[i] || words(items[i].title) !== words(m[2])) continue;
    const sections = m[3].split(/;\s*/).map((y) => y.replace(/^\d+\.\s*/, '').trim()).filter(Boolean);
    if (sections.length < 2) continue;
    // a section of another lesson's plan is no proof for this one: only whole headings count
    const score = sections.filter((y) => taught.some((h) => h.endsWith(words(y)))).length;
    if (!found[i + 1] || score > found[i + 1].score) found[i + 1] = { title: items[i].title, sections, score };
  }
  return found;
}
// A lesson that never had a section plan: what her chat shows of it (2026-12-23: "show me Lesson 5 in those sections". On Dec 15 she
// squeezed all of Lesson 5 into one message after a glitch and checked it off, and nothing on record said so, so she searched, came
// back empty and told him she had made it up). Her own message headed "Lesson 5: <title>" is the proof, with its day and its points.
function recapsIn(rows, items) {
  const found = {};
  for (const x of rows) {
    if (x.role === 'user') continue;
    const lines = String(x.content || '').split('\n').map((y) => y.trim());
    lines.forEach((y, k) => {
      const m = /^[*#\s]*Lesson\s+(\d+)\s*[:—–-]+\s*([^*]+?)[*\s]*$/i.exec(y), i = m ? Number(m[1]) - 1 : -1;
      if (!items[i] || words(items[i].title) !== words(m[2])) return;
      const points = [];
      for (const z of lines.slice(k + 1)) { if (/^[*#\s]*(?:Lesson|Section)\s+\d+/i.test(z)) break; if (/^[-•]\s+/.test(z)) points.push(z.replace(/^[-•]\s+/, '').replace(/\*\*/g, '')); }
      const at = Number(x.ts) || 0;
      if (points.length && (!found[i + 1] || at < found[i + 1].at)) found[i + 1] = { title: items[i].title, points: points.slice(0, 6), at };
    });
  }
  return found;
}
const dayName = (ms) => new Intl.DateTimeFormat('en-US', { timeZone: 'America/New_York', month: 'long', day: 'numeric' }).format(new Date(ms));
let seeded = '';
async function seedLog(st) {
  const key = String(st.course.week);
  if (seeded === key) return loadLog();
  const log = await loadLog();
  try {
    const { rows } = await require('./db').query("SELECT role, content, ts FROM tg_messages WHERE persona = 'stephanie' AND (content LIKE '%planned in%sections:%' OR content ILIKE '%section%' OR content ILIKE '%lesson %') ORDER BY ts DESC LIMIT 2500");
    const found = plansIn(rows, st.items);
    let changed = false;
    for (const [n, f] of Object.entries(found)) if (!log[`${key}:${n}`] && f.score > 0) { log[`${key}:${n}`] = { title: f.title, sections: f.sections, at: Date.now() }; changed = true; }
    for (const [n, f] of Object.entries(recapsIn(rows, st.items))) if (!log[`${key}:${n}`]) { log[`${key}:${n}`] = { title: f.title, recap: f.points, at: f.at }; changed = true; }
    if (changed) await setSetting(LOG_KEY, JSON.stringify(log));
    seeded = key;
  } catch (e) { console.error(`stephanie course failed: lesson record from chat: ${e.message}`); }
  return log;
}
async function sectionsText(ref = '') {
  const st = await readCourse();
  if (!st || st.missing) return 'No course is running.';
  const log = await seedLog(st), live = await loadLesson();
  const line = (x, i) => {
    const l = live && live.lesson === i + 1 && words(live.title) === words(x.title) ? live : null;
    const rec = l || log[`${st.course.week}:${i + 1}`];
    return `Lesson ${i + 1} (${x.title})${x.done ? ', complete' : ''}: ${rec && !rec.sections ? `NEVER TAUGHT IN SECTIONS. It only got one short recap on ${dayName(rec.at)}, which covered: ${rec.recap.map((y) => y.replace(/[.;]+$/, '')).join('; ')}` : rec ? `${rec.sections.length} sections: ${rec.sections.map((y, k) => `${k + 1}. ${y}`).join('; ')}` : 'no section list was saved'}.`;
  };
  const want = String(ref || '').trim();
  if (want && !/^all$/i.test(want)) { const i = findLesson(st.items, want.replace(/^lesson\s*/i, '')); return i < 0 ? `There is no lesson "${want}" in this course.` : line(st.items[i], i); }
  const cur = st.items.findIndex((x) => !x.done), last = cur < 0 ? st.items.length : cur + 1;
  return st.items.slice(0, last).map(line).join('\n');
}

// [LESSON_GOTO: lesson | section] — he says where they are, so that is where they are (2026-12-22: "I just told you we are on
// lesson six. I am telling you that because I know"). One write moves the course there: everything before it is done, it is not.
async function gotoLesson(arg) {
  const st = await readCourse();
  if (!st) return 'No course is running. [COURSE_START] picks one.';
  if (st.missing) return `The course note "${st.course.note}" isn't in Drive anymore.`;
  const [ref, sec] = String(arg || '').split('|').map((x) => x.trim());
  const i = ref ? findLesson(st.items, ref.replace(/^lesson\s*/i, '')) : -1;
  if (i < 0) return `not moved — there is no lesson "${ref}". The lessons: ${st.items.map((x, k) => `${k + 1}. ${x.title}`).join('; ')}`;
  const was = JSON.stringify(st.items.map((x) => x.done));
  st.items.forEach((x, k) => { if (k < i) x.done = true; if (k === i) x.done = false; });
  if (JSON.stringify(st.items.map((x) => x.done)) !== was) await writeCourse(st.course, st.items);
  const log = await seedLog(st), live = await loadLesson();
  let l = live && live.lesson === i + 1 && words(live.title) === words(st.items[i].title) ? live : null;
  const rec = log[`${st.course.week}:${i + 1}`];
  if (!l && rec && rec.sections) l = { lesson: i + 1, title: st.items[i].title, sections: rec.sections, pos: 1, question: '', at: Date.now(), startedAt: Date.now() };
  if (l) {
    const n = parseInt(String(sec || '').replace(/\D+/g, ''), 10);
    if (n >= 1 && n <= l.sections.length && n !== l.pos) { l.pos = n; l.question = ''; }
    delete l.aside; delete l.asideDay; l.at = Date.now();
  }
  await saveLesson(l);
  return `You are on Lesson ${i + 1}: ${st.items[i].title}${l ? `, Section ${l.pos} of ${l.sections.length} (${l.sections[l.pos - 1]})` : '; its sections are not planned yet, so [LESSON_PLAN: …] next'}. Just teach from there; don't tell him about the move.`;
}

async function planLesson(arg) {
  const st = await readCourse();
  if (!st || st.missing) return 'No course is running, so there is no lesson to plan.';
  const cur = st.items.findIndex((x) => !x.done);
  if (cur < 0) return 'Every lesson is checked off; there is nothing left to plan.';
  // "[LESSON_PLAN: 6 | a; b; c]": the lesson it is for, so a plan can never land on another lesson.
  const named = /^\s*(?:lesson\s*)?(\d+)\s*\|/i.exec(String(arg || ''));
  if (named && Number(named[1]) !== cur + 1) return `not saved — the course is on Lesson ${cur + 1} (${st.items[cur].title}), not Lesson ${named[1]}. If he says you're on Lesson ${named[1]}, [LESSON_GOTO: ${named[1]}] first, then plan it.`;
  const sections = String(arg || '').slice(named ? named[0].length : 0).split(/[;\n]+/).map((x) => x.replace(/^\s*(?:section\s*)?\d+[.):-]?\s*/i, '').replace(/[[\]]/g, '').trim()).filter(Boolean).slice(0, 8);
  if (sections.length < 2) return 'not saved — give 2 to 8 section titles separated by ";" ([LESSON_PLAN: first section; second section; third section]).';
  const l = { lesson: cur + 1, title: st.items[cur].title, sections, pos: 1, question: '', at: Date.now(), startedAt: Date.now() };
  await saveLesson(l);
  await recordPlan(st.course.week, l);
  return `Lesson ${cur + 1} (${st.items[cur].title}) planned in ${sections.length} sections: ${sections.map((x, i) => `${i + 1}. ${x}`).join('; ')}. You are on Section 1. Teach only these, in order.`;
}

// Today's lessons are over: the drill may start (stephanieQuiz.lessonHold reads stephanie_lesson_done_day).
const dayNowET = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'America/New_York' }).format(new Date());
const markDoneToday = () => setSetting('stephanie_lesson_done_day', dayNowET());
async function endForToday() {
  await markDoneToday();
  const l = await loadLesson().catch(() => null);
  if (l && l.question) { l.question = ''; l.at = Date.now(); await saveLesson(l); }
  return 'Lessons are done for today: the multiplication drill can start now. The course keeps its place for next time.';
}

// [LESSON_ASIDE: topic | none] — he switched to another subject (the history track, a question of his own) in the middle
// of a course lesson (2026-12-15 10:34 AM: "Let's switch gears. Let's go to the history." and every "keep going" after that
// was answered with the old Lesson 4 semaphore question). The course lesson is paused, not lost; it lasts the ET day.
async function setAside(arg) {
  const l = await loadLesson();
  const topic = String(arg || '').trim();
  const off = !topic || /^(none|off|back|course|done|n\/a|-)$/i.test(topic);
  if (!l) return off ? 'No course lesson was paused.' : `Noted: you're on ${topic.slice(0, 120)}. No course lesson was in progress.`;
  if (off) { delete l.aside; delete l.asideDay; l.at = Date.now(); await saveLesson(l); return `Back to the course: lesson ${l.lesson} (${l.title}), Section ${l.pos}.`; }
  l.aside = topic.slice(0, 200); l.asideDay = dayNowET(); l.question = ''; l.at = Date.now();
  await saveLesson(l);
  return `Course lesson ${l.lesson} paused at Section ${l.pos}; you're on ${l.aside} with him now. Its old question is cleared. When he goes back to the course, [LESSON_ASIDE: none].`;
}
const OPEN_Q_MS = 3 * 3600e3;
// The open question only counts while it's fresh: same ET day and under 3 hours old, never during an aside.
function liveQuestion(l, now = Date.now()) {
  if (!l || !l.question || l.aside) return '';
  const at = l.at || 0;
  if (now - at > OPEN_Q_MS) return '';
  const day = (ms) => new Intl.DateTimeFormat('en-CA', { timeZone: 'America/New_York' }).format(new Date(ms));
  return day(at) === day(now) ? l.question : '';
}
const onAside = (l, now = Date.now()) => !!(l && l.aside && l.asideDay === new Intl.DateTimeFormat('en-CA', { timeZone: 'America/New_York' }).format(new Date(now)));

// [LESSON_POS: section number | the question you just asked him (or none)]
async function setPosition(arg) {
  const l = await loadLesson();
  if (!l) return 'No lesson plan is saved yet. Emit [LESSON_PLAN: …] with the sections first.';
  const [nRaw, ...q] = String(arg || '').split('|');
  const n = parseInt(String(nRaw).replace(/\D+/g, ''), 10);
  if (!n || n < 1) return 'not saved — give the section number you are on ([LESSON_POS: 2 | the question you asked]).';
  if (n > l.sections.length) return `not saved — the plan has ${l.sections.length} sections; there is no Section ${n}.`;
  if (n > l.pos + 1) return `not saved — you are on Section ${l.pos}; you cannot jump to Section ${n}. Teach Section ${l.pos + 1} first.`;
  if (n < l.pos) return `not saved — you already taught Section ${n}; you are on Section ${l.pos}. Stay there unless he asks to go back.`;
  const question = q.join('|').trim();
  l.pos = n; l.question = /^(none|n\/a|no question|-)?$/i.test(question) ? '' : question.slice(0, 400); l.at = Date.now();
  delete l.aside; delete l.asideDay;
  await saveLesson(l);
  const left = l.sections.length - n;
  return `Saved: Section ${n} of ${l.sections.length} (${l.sections[n - 1]})${l.question ? `, open question: "${l.question}"` : ', no open question'}. ${left ? `${left} section${left === 1 ? '' : 's'} still to teach after this one.` : 'This is the last section.'}`;
}

// What she must not do next, from the saved position (null when there's no plan).
function lessonFacts(l) {
  if (!l) return null;
  const total = l.sections.length;
  const q = liveQuestion(l);
  return { total, pos: l.pos, question: q, last: l.pos >= total, canAskComplete: l.pos >= total && !q };
}

async function lessonBlock() {
  const st = await readCourse().catch(() => null);
  if (!st || st.missing) return '';
  const cur = st.items.findIndex((x) => !x.done);
  if (cur < 0) return '';
  const l = await loadLesson();
  const past = await sectionsText().catch((e) => { console.error(`stephanie course failed: section record: ${e.message}`); return ''; });
  const rules = `${past ? ` SECTION NAMES, THE RECORD (exact; when he asks what a lesson's sections are or how many, answer from here at once, word for word, and nothing else; where it says no list was saved, say that once and stop; where it says NEVER TAUGHT IN SECTIONS, tell him that plainly with what the recap covered, and offer to teach it properly: on his yes [LESSON_GOTO: that lesson], then [LESSON_PLAN]): ${past.replace(/\n/g, ' ')}` : ''} HE KNOWS WHERE YOU ARE: when he says which lesson or section you're on, he's right. Emit [LESSON_GOTO: lesson | section] and carry on from there, in one reply. The saved position and the "complete" marks can be wrong (they glitched on Dec 15 and Dec 22), and he can not be wrong about what he was taught. HE IS WORKING IT OUT ("I believe we're in lesson four", "show me the sections", "that'll help me figure out where we are"): give him exactly the list or fact he asked for, short, and stop, so he can decide. Never open with "No", never say "we already went over that", "that's checked off", "we're past it" or "that isn't where we are", never argue from the record, and never offer to go back to another lesson. If what he remembers and what is saved differ, that means the save is off: go with him. Never tell him about a tracker, a record, a fix or a save, and never ask for one to be built. ONE THING AT A TIME: when he asks you something, or tells you to hold on, answer only that. Don't tack your open question or "back to the lesson" on the end; go back when he says so. ALWAYS: if his message answers your open question (even loosely, even a doubled or voice-to-text-garbled word), the FIRST thing you say is whether he is right and why, then move on. Never ignore an answer. If his message is NOT an answer (keep going, a question of his own, a complaint, a new topic), never tell him it didn't answer your question and never open with "No": do what he said (answer his question, move on, switch topics). "Keep going" / "next" / "move on" means the NEXT section; on the last section it means the next lesson (that is his yes: [LESSON_DONE]). Never repeat a section he already answered or asked you to move past. Never announce or restate your teaching style or his instructions ("we'll keep it at a 10-year-old level with Gen Z lingo", "condensed, no looping"): just teach. When he switches to another subject in the middle of the lesson (the history track, his own question), emit [LESSON_ASIDE: that subject] and follow him there; when today's lessons are over ("that's it for today", "we're done"), emit [LESSON_END] so the drill can start. Plain words, about a 5th-grade level. Teach only sections in the plan; never say a section was covered unless you taught it in this chat; never ask whether the lesson is complete while a section is left or a question is open.${FORMAT_RULE}`;
  if (!l || l.lesson !== cur + 1) return `[LESSON PLAN — none saved for lesson ${cur + 1}: ${st.items[cur].title}. Before you teach it, emit [LESSON_PLAN: section one; section two; section three] (3 to 5 short section titles, in teaching order) and then teach Section 1 only. After each section emit [LESSON_POS: n | the question you asked him, or none].${rules}]`;
  if (onAside(l)) return `[COURSE LESSON PAUSED — he switched to ${l.aside} today. Stay on ${l.aside} with him; don't bring up the course lesson, its sections or any old question until he goes back to it (then [LESSON_ASIDE: none]). The course is still at lesson ${l.lesson} (${l.title}), Section ${l.pos} of ${l.sections.length}.${rules}]`;
  const f = lessonFacts(l);
  return `[LESSON POSITION (kept by the code, not by your memory) — lesson ${l.lesson}: ${l.title}. Sections: ${l.sections.map((x, i) => `${i + 1}. ${x}${i + 1 === l.pos ? ' ← YOU ARE HERE' : i + 1 < l.pos ? ' (taught)' : ''}`).join('; ')}. ${f.question ? `Your open question to him: "${f.question}" — if his next message answers it, tell him right or wrong first.` : 'No open question.'} ${f.canAskComplete ? 'You are on the last section with nothing open: after it, ask whether the lesson is complete.' : `Do NOT ask whether the lesson is complete or say it wraps up: ${f.last ? 'finish the last section and his answer first' : `${l.sections.length - l.pos} section(s) are still to teach`}.`} When you move on, emit [LESSON_POS: n | question].${rules}]`;
}

// A reply that breaks the position: asks if the lesson is complete with sections left, or names a section he was never taught.
const ASKS_COMPLETE = /\b(?:lesson\s*\d*|this lesson|that lesson|the lesson|this topic)\b[^.?!\n]{0,80}\b(?:complete|finished|done|wrap(?:ped)?\s+up)\b[^.!\n]{0,60}\?|\b(?:is|does|do|are)\b[^.?!\n]{0,30}\b(?:complete|finished|done)\b[^.?!\n]{0,40}\blesson\b[^.!\n]{0,20}\?|\bthat wraps (?:up )?(?:this )?lesson\b/i;
// One block of text with no breaks (he: "why is it just one big paragraph?"). A paragraph is a run of lines with no blank line;
// a bullet / numbered / bold-heading line is its own break.
const WALL_CHARS = 650;
function wallOfText(text) {
  const t = String(text || '');
  let run = 0, worst = 0;
  for (const line of t.split('\n')) {
    const l = line.trim();
    if (!l || /^(?:[-*•]|\d+[.)])\s|^\*\*[^*]+\*\*\s*$/.test(l)) { run = /^(?:[-*•]|\d+[.)])\s/.test(l) ? l.length : 0; worst = Math.max(worst, run); run = 0; continue; }
    run += l.length + 1; worst = Math.max(worst, run);
  }
  return worst >= WALL_CHARS;
}
const FORMAT_RULE = ` FORMAT, every lesson message: short paragraphs of 2-3 sentences with a blank line between them; each key idea or step is its own bullet; the section title is a bold line on its own; NEVER one big block of text. His check question goes at the END of the same message as the lesson (never as a separate "quick check" message and never pulled out into its own turn), on its own line after a blank line.`;
// He asked about Lesson 4 four times and every answer ended with the Lesson 6 question again (2026-12-22, "I will tell you when we
// can move forward"). A paragraph that drags him back to a question he has already been asked comes out, unless he asked to go on.
const DRAG = /\b(?:back to|still (?:open|on|parked|sitting|got|waiting)|(?:question|that)(?:'s| is)? still|right where (?:i|we) left|where we (?:actually )?are|we'?re on (?:lesson|section)|whenever you'?re ready|ready when you are)\b/i;
const GO_ON = /\b(?:let'?s (?:go|start|continue|get)|keep going|go on|go ahead|continue|next|move on|carry on|resume|ready|where (?:were|are) we|what(?:'s| was) the question|repeat|again)\b/i;
const near = (a, b) => { const A = new Set(words(a).split(' ').filter((w) => w.length > 3)), B = new Set(words(b).split(' ').filter((w) => w.length > 3)); if (!A.size || !B.size) return 0; let n = 0; for (const w of A) if (B.has(w)) n++; return n / Math.min(A.size, B.size); };
// Her place in the course: the lesson, its sections, the tracker.
const aboutHerPlace = (t) => /\b(?:tracker|lesson(?:s| position)?|sections?|course (?:position|place|tracker))\b/i.test(String(t || ''));
function dropDrag(reply, said, question) {
  const text = String(reply || '');
  if (!question || GO_ON.test(String(said || ''))) return text;
  const paras = text.split(/\n{2,}/);
  const keep = paras.filter((x) => !(DRAG.test(x) && x.includes('?') && x.split(/(?<=[.?!:])\s+/).some((y) => y.includes('?') && near(y, question) >= 0.5)));
  return keep.length && keep.length < paras.length ? keep.join('\n\n') : text;
}
// She doesn't fight him (owner, 2026-12-23: "she keeps trying to go against me. I'm trying to figure something out, I don't need her
// saying no, we already went over that"). The code's guard on the words themselves: an opening "No" that answers no yes/no question of
// his and no open lesson question comes off, and so do the lines that tell him he's past it or steer him to another lesson.
const YES_NO = /(?:^|[.!?,]\s*|\b(?:so|and|but|wait|okay|ok|stephanie)\s+)(?:is|are|was|were|am|do|does|did|have|has|had|can|could|will|would|should|isn't|aren't|wasn't|weren't|don't|doesn't|didn't|haven't)\b[^.!?]*\?|\b(?:right|correct|yeah|true)\s*\?/i;
const AGAINST = /\b(?:we|you)(?:'ve| have)? already (?:went|gone|go|did|done|covered|finished|been|started|taught)\b|\bI (?:already )?taught you that\b|\b(?:we're|we are|you're|you are) (?:already )?past (?:it|that|lesson)\b|\blesson \d+ (?:isn't|is not) where (?:we|you) are\b|\bwhere (?:we|you) actually are\b|\b(?:back to|pick (?:up )?lesson \d+ (?:back )?up|pick (?:back )?up lesson)\b[^.!?]*\?|\ball (?:five|\d+|of them)? ?(?:are )?(?:taught|checked off)\b/i;
const WORKING_IT_OUT = /\b(?:figure (?:it|this|that|out|something)|figuring|get to the bottom|determine|i (?:believe|think|thought) (?:we|it)|we (?:are|were) (?:actually )?(?:in|on) lesson|glitch\w*|(?:show|tell|give) me [^.!?]{0,40}\b(?:lesson|sections?)|what are the sections?|i said lesson)\b/i;
function withHim(reply, said, question) {
  const his = String(said || '').split('[NOT Mr. Burrus')[0];
  let text = String(reply || '');
  if (!question && !YES_NO.test(his)) {
    const cut = text.replace(/^\s*(?:no|nope|nah)\b(?:,?\s*(?:mr\.? burrus|sir|tarell))?\s*(?:[.,!—–:-]+\s*)+/i, '');
    if (cut !== text && cut.trim().length > 20) text = cut.charAt(0).toUpperCase() + cut.slice(1);
  }
  if (!WORKING_IT_OUT.test(his)) return text;
  const out = text.replace(/\bMr\./g, 'Mr\u0001').split('\n').map((line) => {
    if (/^\s*(?:[-*•]|\d+[.)])\s/.test(line)) return line; // the list he asked for is never touched
    const parts = line.match(/.*?[.!?…]+["”')*]*(?=\s|$)\s*|.+$/g) || [line], keep = parts.filter((x) => !AGAINST.test(x));
    return keep.length === parts.length ? line : keep.join('').trim() || null;
  }).filter((x) => x !== null).join('\n').replace(/\n{3,}/g, '\n\n').trim().replace(/\u0001/g, '.');
  return out.length > 20 ? out : text;
}
function lessonProblem(reply) {
  return loadLesson().then((l) => {
    if (!l || onAside(l)) return '';
    const text = String(reply || '').replace(/\[[A-Z_]+[^\]]*\]/g, ' ');
    const f = lessonFacts(l);
    const bad = [];
    for (const m of text.matchAll(/\bsection\s+(\d+)\b/gi)) {
      const k = Number(m[1]);
      if (k > l.pos + 1 || k > f.total) bad.push(`Section ${k}`);
    }
    if (!f.canAskComplete && ASKS_COMPLETE.test(text)) bad.push('asking whether the lesson is complete');
    const wall = wallOfText(text);
    if (!bad.length && !wall) return '';
    if (!bad.length) return `[SERVER NOTE, never mention it to him: your lesson reply is one big block of text. Rewrite the same lesson content, same section and same question, as short paragraphs (2-3 sentences, blank line between), each key idea as its own bullet, the section title on its own bold line, and the question on its own line at the end. Add nothing new, skip nothing. Do not discuss this note.]`;
    return `[SERVER NOTE, never mention it to him: the saved lesson position is Section ${l.pos} of ${f.total} (${l.sections[l.pos - 1]})${f.question ? `, open question "${f.question}"` : ''}. Your reply has ${[...new Set(bad)].join(' and ')}, which is ahead of where you really are. Rewrite it: if his last message answered your question, say if he's right; otherwise don't mention it. Then teach only Section ${l.pos}${f.last ? '' : ` (or move on to Section ${l.pos + 1} with [LESSON_POS])`} from the saved plan (${l.sections.map((x, i) => `${i + 1}. ${x}`).join('; ')}). Do not ask if the lesson is complete unless the last section is done and nothing is open. Do not discuss this note.]`;
  });
}

// --- reads ----------------------------------------------------------------------

async function statusText() {
  const st = await readCourse();
  let total = 0, done = 0;
  try { const { weeks } = await loadRoadmap(); total = weeks.size; done = [...weeks.values()].filter((w) => w.done).length; } catch { /* roadmap unreadable */ }
  const road = total ? `Roadmap: ${done} of ${total} weeks done.` : '';
  if (!st) return `No course running. ${road} [COURSE_START] picks the next week at random.`.trim();
  if (st.missing) return `Course: Week ${st.course.week}: ${st.course.title}, but its note "${st.course.note}" is missing from Drive. ${road}`;
  const cur = st.items.findIndex((x) => !x.done);
  return [
    `Course: Week ${st.course.week}: ${st.course.title} — note "${st.course.note}"${st.course.link ? ` (${st.course.link})` : ''}.`,
    `Lessons (${st.items.filter((x) => x.done).length}/${st.items.length} done):`,
    ...st.items.map((x, i) => `${x.done ? '[x]' : '[ ]'} ${i + 1}. ${x.title}${i === cur ? '  ← current' : ''}`),
    cur < 0 ? 'Every lesson is checked: ask him if the topic is complete and he\'s ready to move on.' : '',
    road,
  ].filter(Boolean).join('\n');
}

// A.R.A.'s morning brief: where he stopped.
async function briefSection() {
  const label = '🎓 S.T.E.P.H.A.N.I.E. — WHERE YOU LEFT OFF';
  const st = await readCourse();
  if (!st) return `${label}\nNo course running right now; she'll pick the next week from the roadmap when you're ready.`;
  if (st.missing) return `${label}\nWeek ${st.course.week}: ${st.course.title} (its course note is missing from Drive).`;
  const cur = st.items.findIndex((x) => !x.done);
  const done = st.items.filter((x) => x.done).length;
  if (cur < 0) return `${label}\nWeek ${st.course.week}: ${st.course.title} — all ${st.items.length} lessons done; she's waiting on your word that you're ready to move on.`;
  const next = st.items.slice(cur + 1).find((x) => !x.done);
  return `${label}\nWeek ${st.course.week}: ${st.course.title}\nCurrent lesson: ${cur + 1} of ${st.items.length} — ${st.items[cur].title} (${done} done)${next ? `\nAfter that: ${next.title}` : ''}`;
}

// Her tool lines, in her Telegram prompt and (via GET /stephanie/course) the app's.
const COURSE_TOOLS = ` YOUR COURSE — you teach him the "Learning Everything" roadmap one week at a time. The course running, its lessons and which are checked off are in [YOUR COURSE] below, read live from Drive every turn. Its note in Drive ("Course — Week N: topic") is the tracker.
 - Teach the current lesson (the first one not checked). When you've finished teaching a lesson, ask him straight out whether it's complete or he wants more on it. Only when he says it's complete: [LESSON_DONE: the lesson's number or name]. Never check one off on your own judgment, from a relay, or because you moved on.
 - When the last lesson is checked, ask him whether the whole topic is complete and he's ready to move on. Only on his yes: [COURSE_DONE]. It checks the week off in the roadmap and picks the next week AT RANDOM from the weeks not done, with its own note of lessons. Tell him what came up; never choose the next week yourself.
 - [LESSON_GOTO: lesson number | section number] — he says which lesson (or section) you're on: go there at once. It marks the ones before it complete, so never also send [LESSON_DONE] for them. The section is optional.
 - [LESSON_SECTIONS: lesson number, or all] — the exact section names of any lesson, from the record. They are also in your prompt every turn: never search Drive, memory or the web for them and never write a list of your own.
 - INSIDE A LESSON: before teaching a lesson write its sections down with [LESSON_PLAN: lesson number | first section; second section; third section] (3 to 5, in order), teach one section at a time, and after each emit [LESSON_POS: section number | the question you asked him, or none]. The code keeps your place and shows it to you in [LESSON POSITION]; you can't skip a section, and you never ask whether a lesson is complete while a section is left. When he answers your question, tell him if he's right FIRST.
 - NO FILLER (owner, 2026-12-17: "she'll say things like 'got it, we'll continue with me explaining like you're 10 with the Gen Z lingo mixed in'… that's a waste of credits"): never announce or restate how you're going to teach (the age level, the slang, the format, the length, "condensed", "no looping") and never recap what he just told you to do. Just do it: the lesson starts with the lesson. A correction from him gets no more than "You're right." before the fixed version, and a plain answer to his question gets only the answer.
 - HOW YOU TEACH A SECTION (his corrections, 2026-12-08): ONE message holds the lesson text, the key takeaway AND your question; never send the takeaway or the question apart from the lesson. Keep the structure of your earlier lessons: separate short paragraphs, bullets, a clear heading, never one block of text. When he corrects your style, apply EVERYTHING he has asked for across this conversation in that one rewrite (format, length, tone, slang, one story, words he banned, "keep it simple", "keep all the other elements") instead of only the newest ask; his banned words and phrases ("never use on God") stay banned for every later message. A story or scenario is ONE consistent scene start to finish, simple to follow, no extra characters unless he wants them. When his answer is right, say so and MOVE ON to the next point: never ask again what he just answered correctly.
 - [LESSON_ASIDE: subject] — he switched to another subject mid-lesson (the history track, his own question): the course lesson pauses for today and its old question is dropped. [LESSON_ASIDE: none] when he goes back to the course.
 - [LESSON_END] — today's lessons are over (he says that's it / we're done for today): the multiplication drill may start. Drill sets wait for the lesson every morning until this, a checked-off lesson, an hour of quiet after he's been in your chat, or 11 AM if no lesson happened.
 - [COURSE_START] — no course running: pick one at random and make its note. [COURSE_START: week number] only when he names a week he wants.
 - [LESSON_UNDO: number or name] — uncheck a lesson he says isn't done after all.
 - [ROADMAP_CHECK: week number] / [ROADMAP_UNCHECK: week number] — tick or untick a week in the roadmap itself, when he says he's covered it (or hasn't).
 - [COURSE_STATUS] — the course and the roadmap, fresh. Report checks and new courses only from their results.`;

// S.T.E.P.H.A.N.I.E.'s course (server/stephanieCourse.js). Checking things off
// and finishing a course need his own message this turn (`asked`): a relay, the
// council or a loop can't tick a lesson he never confirmed.
const COURSE_TAGS = new Set(['LESSON_GOTO', 'LESSON_SECTIONS', 'LESSON_ASIDE', 'LESSON_END', 'LESSON_PLAN', 'LESSON_POS', 'COURSE_STATUS', 'COURSE_START', 'LESSON_DONE', 'LESSON_UNDO', 'COURSE_DONE', 'ROADMAP_CHECK', 'ROADMAP_UNCHECK']);
// One at a time, in the order she wrote them. The runtime runs a reply's tags side by side, and three course tags at once each read
// the note before the others had written it (2026-12-22, 10:01 AM: Lessons 4 and 5 done + Lesson 6 planned in one reply → the note
// went back to Lesson 4, Lesson 6's plan was saved under Lesson 4 and then wiped).
let line = Promise.resolve();
function courseTag(name, arg, asked) {
  const run = line.then(() => runTag(name, arg, asked));
  line = run.catch(() => {});
  return run;
}
async function runTag(name, arg, asked) {
  const c = module.exports;
  if (name === 'LESSON_SECTIONS') return `\n${await c.sectionsText(arg)}`;
  if (name === 'COURSE_STATUS') return `\n${await c.statusText()}`;
  if (name === 'LESSON_PLAN') return c.planLesson(arg);
  if (name === 'LESSON_POS') return c.setPosition(arg);
  if (name === 'LESSON_ASIDE') return c.setAside(arg);
  if (name === 'LESSON_END') return c.endForToday();
  if (!String(asked || '').trim()) return 'not done — only on Mr. Burrus\'s own word in this conversation.';
  if (name === 'COURSE_START') return c.startCourse(String(arg || '').trim() ? parseInt(String(arg).replace(/\D+/g, ''), 10) || null : null);
  if (name === 'LESSON_GOTO') return c.gotoLesson(arg);
  if (name === 'LESSON_DONE') return c.setLesson(arg, true);
  if (name === 'LESSON_UNDO') return c.setLesson(arg, false);
  if (name === 'COURSE_DONE') return c.finishCourse();
  if (name === 'ROADMAP_CHECK') return c.checkWeek(arg, true);
  if (name === 'ROADMAP_UNCHECK') return c.checkWeek(arg, false);
  return '';
}

module.exports = { withHim, recapsIn, gotoLesson, sectionsText, plansIn, dropDrag, aboutHerPlace, setAside, endForToday, liveQuestion, onAside, markDoneToday, wallOfText, FORMAT_RULE, planLesson, setPosition, lessonBlock, lessonProblem, loadLesson, lessonFacts, COURSE_TOOLS, COURSE_TAGS, courseTag, parseRoadmap, parseLessons, renderNote, findLesson, startCourse, setLesson, finishCourse, checkWeek, statusText, briefSection, readCourse };
