// S.T.E.P.H.A.N.I.E.'s multiplication drill (owner, 2026-11-26: "I want stephanie
// to send me 5 multiplication questions every 30 minutes").
//
// Every 30 min, 8 AM-10 PM ET, her own Telegram bot sends him 5 questions. Pure
// code, no AI: a mix from 1-digit × 2-digit up to 2-digit × 2-digit, a little
// harder each set he gets all right, a little easier after a miss. The last set
// (questions + answer key) is app_settings.steph_quiz; her prompt carries it every
// turn (quizBlock), so when he replies with answers she grades them.
// [QUIZ_OFF] / [QUIZ_ON] (her, on his own message) pause and resume it
// (app_settings.steph_quiz_on). STEPH_QUIZ=off stops the cron.
//
// Unanswered (owner, 2026-11-26: "I want Stephanie to know if I didn't answer the
// questions from before, so the next time she'd send more questions she'd just remind
// me, and continue to do so if I don't answer them; then after a few attempts she goes
// to Ara and Ara tells me, but she should be angry"): while the last set isn't graded,
// each 30-min turn re-sends THAT set as a reminder (firmer each time) instead of a new
// one. After REMIND_MAX (3) reminders the next turn hands it to A.R.A., who tells him
// off on her bot, furious (all out, araEscalate HEAT) (an out-of-band A.R.A. turn, posted in the group as the hand-off).
// Then she stays quiet until he answers; a new day starts with a fresh set.
// node server/scripts/test-stephanie-quiz.js.
const { getSetting, setSetting } = require('./syncStore');
const spelling = require('./spellingWords');

const TZ = 'America/New_York';
const START_HOUR = 8;
const END_HOUR = 22; // last set goes out at 9:30 PM
const LEVELS = [
  // [a range, b range]
  [[2, 9], [11, 19]],
  [[3, 9], [12, 49]],
  [[4, 9], [21, 99]],
  [[11, 19], [11, 19]],
  [[12, 29], [13, 49]],
  [[13, 49], [21, 99]],
];

const enabled = () => process.env.STEPH_QUIZ !== 'off';
const hourET = (now = new Date()) => parseInt(new Intl.DateTimeFormat('en-US', { timeZone: TZ, hour: '2-digit', hour12: false }).format(now), 10) % 24;
// His own settings (server/knobs.js): the hours, how often, how many reminders. The numbers above are the built-in ones.
const knob = (k) => require('./knobs').get(k);
const hour12 = (h) => `${h % 12 || 12} ${h % 24 < 12 ? 'AM' : 'PM'}`;
const inWindow = (now = new Date()) => { const h = hourET(now); return h >= knob('quiz_from_hour') && h < knob('quiz_to_hour'); };
const dueNow = (now = new Date()) => { const K = require('./knobs'), m = K.toMin(K.etClock(+now)) - knob('quiz_from_hour') * 60; return inWindow(now) && m >= 0 && (m - (m % 5)) % knob('quiz_every_min') === 0; };
const timeET = (ms) => new Date(ms).toLocaleTimeString('en-US', { timeZone: TZ, hour: 'numeric', minute: '2-digit' });

function between(rand, [lo, hi]) { return lo + Math.floor(rand() * (hi - lo + 1)); }

// 5 questions at a level (0..LEVELS.length-1). Pure apart from `rand`.
function makeQuiz(level = 0, rand = Math.random) {
  const lv = Math.max(0, Math.min(LEVELS.length - 1, level | 0));
  const out = [];
  const seen = new Set();
  while (out.length < 5) {
    // One a level easier, three at the level, one a level harder: a mix, not a wall.
    const at = out.length === 0 ? Math.max(0, lv - 1) : out.length === 4 ? Math.min(LEVELS.length - 1, lv + 1) : lv;
    const [ra, rb] = LEVELS[at];
    let a = between(rand, ra), b = between(rand, rb);
    if (a % 10 === 0 || b % 10 === 0) continue; // ×10s are too easy
    if (rand() < 0.5) [a, b] = [b, a];
    const k = `${Math.min(a, b)}x${Math.max(a, b)}`;
    if (seen.has(k)) continue;
    seen.add(k);
    out.push({ a, b, answer: a * b });
  }
  return out;
}

function quizText(qs, word) {
  return `🧮 **5 quick ones, Mr. Burrus** — no calculator.\n\n${qs.map((q, i) => `${i + 1}. ${q.a} × ${q.b} = ?`).join('\n')}\n\nReply with your answers (just the numbers, in order) and I'll grade them.${spelling.wordLine(word)}`;
}

// A database that doesn't answer throws here (the tick then sends nothing and logs
// it), instead of looking like "no set waiting" and sending a fresh one on top of the
// unanswered set (2026-11-27). Only unreadable JSON counts as no set.
async function load() {
  const raw = await getSetting('steph_quiz', '{}');
  try { return JSON.parse(raw) || {}; } catch { return {}; }
}

const remindMax = () => knob('quiz_reminders');
const dayET = (ms) => new Intl.DateTimeFormat('en-CA', { timeZone: TZ }).format(new Date(ms));

function reminderText(qs, n, at, word) {
  const list = qs.map((q, i) => `${i + 1}. ${q.a} × ${q.b} = ?`).join('\n');
  const lead = n === 1
    ? `⏰ You haven't answered the ones I sent at ${timeET(at)}, Mr. Burrus. No new set until these are done:`
    : n < remindMax()
      ? `⏰ Still waiting on these from ${timeET(at)}. Five numbers, that's all I need:`
      : `⏰ Last reminder. These have been sitting since ${timeET(at)}. Answer them, or the next one goes to A.R.A.:`;
  return `${lead}\n\n${list}\n\nJust the numbers, in order.${spelling.wordLine(word)}`;
}

let deps = null;
const d = () => ({
  send: async (text) => {
    const bot = require('./telegram').botFor('stephanie');
    if (!bot || !bot.isConfigured()) throw new Error("S.T.E.P.H.A.N.I.E.'s Telegram bot isn't set up (TELEGRAM_BOT_TOKEN_STEPHANIE)");
    await bot.sendMessage(require('./telegram').OWNER_ID, text);
  },
  // A.R.A. tells him, angry, in her own words and voice. Falls back to a plain text from her bot.
  // A.R.A. writes the telling-off herself (angry, her voice), then it goes out as a
  // pass-off like every other (owner, 2026-11-27: "Stephanie send to Ara" was missing):
  // voice + text from her bot, in her activity tab with ▶ in the app, into her memory
  // and S.T.E.P.H.A.N.I.E.'s, and into S.T.E.P.H.A.N.I.E.'s own chat history.
  escalate: (text, plain) => require('./araEscalate').escalate({
    persona: 'stephanie', brief: text, plain,
    why: 'he ignored his multiplication drill three times and Stephanie had to come to me',
    heading: '😤 **A.R.A. — S.T.E.P.H.A.N.I.E. came to me about your drill**',
    failName: 'stephanie quiz', tellKey: 'steph-quiz-ignored',
  }),
  // His last message in her chat (Telegram and the app share tg_messages), for the morning lesson hold.
  lastHeard: async () => {
    const { rows } = await require('./db').query("SELECT MAX(ts) AS ts FROM tg_messages WHERE persona = 'stephanie' AND role = 'user' AND content NOT LIKE '[SENT ON YOUR OWN%' AND content NOT LIKE '[The server restarted%'");
    return Number(rows && rows[0] && rows[0].ts) || 0;
  },
  lesson: () => require('./stephanieCourse').loadLesson(),
  lessonDoneDay: () => require('./syncStore').getSetting('stephanie_lesson_done_day', ''),
  ...(deps || {}),
});

// A.R.A.'s telling-off lives in araEscalate.js (shared with H.A.V.E.N.).
const araScold = (brief) => require('./araEscalate').araScold(brief);

const SHORT_QUIET_MS = 90 * 60e3;
// Every pause he gives ends that night (owner, 2026-12-11/12, Build List #10): a pause comes back by itself the next
// ET day (steph_quiz_resume_day), so it never stays off silently.
const nextDay = (ymd) => { const d = new Date(`${ymd}T12:00:00Z`); d.setUTCDate(d.getUTCDate() + 1); return d.toISOString().slice(0, 10); };
async function pauseForToday() {
  await setSetting('steph_quiz_on', '0');
  await setSetting('steph_quiz_resume_day', nextDay(dayET(Date.now())));
}
async function isOn() {
  const on = (await getSetting('steph_quiz_on', '1').catch(() => '1')) !== '0';
  if (on) return true;
  const until = await getSetting('steph_quiz_resume_day', '').catch(() => '');
  // A pause from before this rule (no resume day saved) ends tonight too.
  if (!until) { await setSetting('steph_quiz_resume_day', nextDay(dayET(Date.now()))).catch(() => {}); return false; }
  if (dayET(Date.now()) >= until) {
    await setSetting('steph_quiz_on', '1'); await setSetting('steph_quiz_resume_day', '');
    console.log('stephanie quiz resumed: his pause ended last night');
    return true;
  }
  return false;
}

// The lesson comes first, every morning (Build List #10; owner, 2026-12-17: "her drills should start after our lessons…
// if we don't do a lesson by 11am then she starts the drills"). Before 2026-12-17 the hold only applied when a
// [LESSON_PLAN] was saved TODAY, so most mornings (a lesson carried over from yesterday, the history track, no plan tag)
// the 8 AM set went out first; on Dec 15 it came mid-lesson and was handed to A.R.A. at 10:30 while he was still studying.
// Until the day's first set has gone out:
//  - today's lessons are marked done ([LESSON_DONE] / [LESSON_END], stephanie_lesson_done_day) → sets start;
//  - he wrote in her chat in the last LESSON_QUIET_MIN (60) minutes → a lesson is going, hold (any hour);
//  - before LESSON_BY_HOUR (11 AM ET) → hold, waiting for the lesson;
//  - otherwise sets start. Pure: lastHeard = ms of his last message to her, doneDay = 'YYYY-MM-DD'.
const LESSON_QUIET_MS = (Number(process.env.STEPH_LESSON_QUIET_MIN) || 60) * 60e3;
const LESSON_BY_HOUR = Number(process.env.STEPH_LESSON_BY_HOUR) || 11;
function lessonHold({ lastHeard = 0, lastSetAt = 0, doneDay = '', now = Date.now() }) {
  const today = dayET(now);
  if (lastSetAt && dayET(lastSetAt) === today) return ''; // sets already began today
  if (doneDay === today) return ''; // today's lessons are done
  if (lastHeard && dayET(lastHeard) === today && now - lastHeard < LESSON_QUIET_MS) return `holding for the lesson (he's been in her chat in the last ${Math.round(LESSON_QUIET_MS / 60e3)} minutes; sets start when it's done)`;
  if (hourET(new Date(now)) < knob('lesson_by_hour')) return `holding for the lesson until ${hour12(knob('lesson_by_hour'))} ET (no lesson done yet today)`;
  return '';
}
// He's talking with her right now (a lesson, a question): no drill reminders or hand-offs to A.R.A. on top of that.
const BUSY_MS = 30 * 60e3;
const talkingNow = (lastHeard, now) => !!lastHeard && now - lastHeard < BUSY_MS;

// The cron: one set, if it's waking hours and the drill is on.
async function tick({ force = false, now = new Date() } = {}) {
  if (!enabled()) return { skipped: 'STEPH_QUIZ=off' };
  if (!force && !inWindow(now)) return { skipped: `outside ${hour12(knob('quiz_from_hour'))}-${hour12(knob('quiz_to_hour'))} ET` };
  if (!force && !(await isOn())) return { skipped: 'paused ([QUIZ_ON] resumes it)' };
  if (!force && await require('./away').isAway('stephanie').catch(() => false)) return { skipped: 'he told her he is busy (away)' };
  const last = await load();
  let heardAt = 0;
  if (!force) {
    let heard = 0, doneDay = '';
    try { heard = await d().lastHeard(); } catch (e) { console.error(`stephanie quiz failed: last message: ${e.message}`); }
    try { doneDay = await d().lessonDoneDay(); } catch (e) { console.error(`stephanie quiz failed: lesson state: ${e.message}`); }
    // "Every hour" is an hour after the last one, not the next full hour (2026-12-23: set at 11:46, a set came at 12:00, 30 minutes after the 11:30 one).
    const lastOut = Math.max(last.at || 0, last.remindedAt || 0), every = knob('quiz_every_min');
    if (lastOut && now.getTime() >= lastOut && now.getTime() - lastOut < (every - 5) * 60000) return { skipped: `the last one went out ${Math.round((now.getTime() - lastOut) / 60000)} minutes ago; he wants ${every} between them` };
    const hold = lessonHold({ lastHeard: heard, lastSetAt: last.at, doneDay, now: now.getTime() });
    if (hold) return { skipped: hold };
    heardAt = heard;
  }
  // Level moves with how he did on the last set he answered (graded by her).
  let level = Number.isFinite(last.level) ? last.level : 0;
  if (last.graded != null) level += last.graded === 5 ? 1 : last.graded <= 2 ? -1 : 0;
  level = Math.max(0, Math.min(LEVELS.length - 1, level));
  const t = now.getTime();
  // The last set is still unanswered (and from today): remind, then A.R.A., then quiet.
  const pendingSet = last.questions && last.graded == null && !last.skipped && last.at && dayET(last.at) === dayET(t);
  if (pendingSet && !force && heardAt > last.at && talkingNow(heardAt, t)) return { skipped: 'he is in her chat right now, talking with her; the reminder waits' };
  if (pendingSet && !force) {
    // He sent a short answer set a little while ago and it is still being sorted out: no reminder, no telling-off.
    if (last.shortAt && t - last.shortAt < SHORT_QUIET_MS) return { skipped: 'he answered it (short set); waiting for him to say which one he skipped' };
    const reminders = last.reminders || 0;
    if (last.escalated) return { skipped: 'waiting on his answers (A.R.A. already told him)' };
    if (reminders < remindMax()) {
      await d().send(reminderText(last.questions, reminders + 1, last.at, last.word));
      await setSetting('steph_quiz', JSON.stringify({ ...last, reminders: reminders + 1, remindedAt: t }));
      return { reminded: reminders + 1 };
    }
    const mins = Math.round((t - last.at) / 60000);
    const plain = `S.T.E.P.H.A.N.I.E. → A.R.A.: Mr. Burrus hasn't answered the multiplication set I sent at ${timeET(last.at)} (${mins} minutes ago). I reminded him ${reminders} times. Please tell him.`;
    await d().escalate(`[SENT ON YOUR OWN — S.T.E.P.H.A.N.I.E. came to you: "${plain}" The questions: ${last.questions.map((q) => `${q.a} × ${q.b}`).join(', ')}. ${require('./araEscalate').HEAT} Name how long it's been and that Stephanie had to come to you. Tell him to answer her now (in her chat) and list the five questions. Not his message — he didn't write to you.]`, plain);
    await setSetting('steph_quiz', JSON.stringify({ ...last, reminders, escalated: t }));
    return { escalated: true };
  }
  const questions = makeQuiz(level);
  // One spelling word a day rides with every set; a failure to pick one never blocks the drill.
  let word = null;
  try { word = (await spelling.wordForToday(now)).word; } catch (e) { console.error(`stephanie quiz failed: spelling word: ${e.message}`); }
  await d().send(quizText(questions, word));
  const unanswered = last.questions && last.graded == null && !last.skipped ? (last.unanswered || 0) + 1 : 0;
  await setSetting('steph_quiz', JSON.stringify({ at: t, level, questions, graded: null, unanswered, reminders: 0, word }));
  return { sent: true, level, word };
}

// Grading in code (owner, 2026-11-27: "stephanie is not going over the ones i get
// wrong"). His reply -> the numbers he gave, in question order. "7 x 23 = 161" lines
// are matched by their factors; otherwise the numbers in order, list numbers
// ("1." / "2)") dropped. null when the message isn't answers.
function readAnswers(questions, text) {
  const raw = String(text || '');
  // "1,064" is one number, but "116,135" typed without a space is two answers (2026-12-07: read as 116135, the set looked
  // one short). Joining a thousands group is kept unless leaving it apart is what makes the count match the set.
  const joined = raw.replace(/(\d),(\d{3})\b/g, '$1$2');
  const count = (x) => (x.replace(/(^|\s)[1-5][.)](?=\s)/g, ' ').match(/\d+/g) || []).length;
  const t = joined !== raw && count(joined) !== questions.length && count(raw) === questions.length ? raw : joined;
  const out = Array(questions.length).fill(null);
  let eq = 0;
  for (const m of t.matchAll(/(\d+)\s*(?:x|×|\*|times)\s*(\d+)\s*(?:=|is|equals|:)?\s*(\d+)/gi)) {
    const [a, b, n] = [Number(m[1]), Number(m[2]), Number(m[3])];
    const i = questions.findIndex((q, k) => out[k] == null && ((q.a === a && q.b === b) || (q.a === b && q.b === a)));
    if (i >= 0) { out[i] = n; eq++; }
  }
  if (eq) return out;
  // Numbered lines ("2. 366") say which question they answer: that is position he chose, so honor it.
  const labelled = [...t.matchAll(/(?:^|\n)\s*([1-9])\s*[.)]\s*(\d+)\s*(?=\n|$)/g)];
  if (labelled.length >= 2 && labelled.every((m) => Number(m[1]) <= questions.length)) {
    labelled.forEach((m) => { out[Number(m[1]) - 1] = Number(m[2]); });
    return out;
  }
  const cleaned = t.replace(/(^|\s)[1-5][.)](?=\s)/g, ' ');
  const nums = (cleaned.match(/\d+/g) || []).map(Number);
  const words = (cleaned.replace(/\d+/g, ' ').match(/[a-z]{2,}/gi) || []).length;
  // Answers, not a message that happens to have numbers in it.
  if (!nums.length || nums.length > questions.length || (nums.length < 3 && words > 3)) return null;
  if (nums.length === questions.length) { nums.forEach((n, i) => { out[i] = n; }); return out; }
  // A short set (2026-11-29: 4 answers to 5 questions, 255 graded against 53 × 6 when it was 15 × 17): never by
  // position. Each number goes to an unanswered question whose key it equals; any left over can't be placed, so
  // the set is marked `ambiguous` and nothing is graded wrong until he says which one he skipped.
  const left = [];
  for (const n of nums) {
    const i = questions.findIndex((q, k) => out[k] == null && q.answer === n);
    if (i >= 0) out[i] = n; else left.push(n);
  }
  if (left.length) Object.defineProperty(out, 'ambiguous', { value: left, enumerable: false });
  return out;
}

// How to work one out, for her to walk him through: split the bigger number.
function breakdown(a, b) {
  const [x, y] = a >= b ? [b, a] : [a, b]; // y is the one to split
  if (y < 10) return `${x} × ${y} = ${x * y}`;
  const tens = Math.floor(y / 10) * 10, ones = y % 10;
  if (x < 10) return `${x} × ${y} = ${x} × ${tens} + ${x} × ${ones} = ${x * tens} + ${x * ones} = ${x * y}`;
  const xt = Math.floor(x / 10) * 10, xo = x % 10;
  return `${x} × ${y} = ${x} × ${tens} + ${x} × ${ones} = ${x * tens} + ${x * ones} = ${x * y}  (and ${x} × ${tens} = ${xt} × ${tens} + ${xo} × ${tens} = ${xt * tens} + ${xo * tens})`;
}

// Where a wrong answer probably went wrong, in a few words.
function slip(right, said) {
  const diff = Math.abs(right - said);
  if (diff && diff % 100 === 0) return 'off by hundreds: a carry into the hundreds slipped';
  if (diff && diff % 10 === 0) return 'off by tens: a carry slipped';
  if (String(right).split('').sort().join('') === String(said).split('').sort().join('')) return 'right digits, swapped around';
  if (diff < 10) return 'off in the ones place';
  return '';
}

function grade(questions, answers) {
  return questions.map((q, i) => {
    const said = answers[i];
    const right = said != null && Number(said) === q.answer;
    return { n: i + 1, a: q.a, b: q.b, answer: q.answer, said, right, how: right || said == null ? '' : breakdown(q.a, q.b), slip: right || said == null ? '' : slip(q.answer, Number(said)) };
  });
}

// His answers this turn (from his own message) -> graded and saved, so the misses
// are on record for "go over the ones I got wrong" later. null when it isn't answers.
async function gradeTurn(text) {
  const q = await load();
  if (!q.questions || !q.questions.length || q.graded != null) return null;
  const answers = readAnswers(q.questions, text);
  if (!answers) return null;
  if (answers.ambiguous && answers.ambiguous.length) {
    // Nothing graded: she asks which one he skipped (see quizBlock). Remember he DID answer, so a reminder or a new
    // set doesn't land on top of it (2026-12-07 12:30 PM) and her prompt can say so.
    await setSetting('steph_quiz', JSON.stringify({ ...q, shortAt: Date.now(), shortGiven: answers.ambiguous.concat(answers.filter((x) => x != null)) }));
    return { short: true, given: answers.ambiguous.concat(answers.filter((x) => x != null)), matched: answers.map((x, i) => (x != null ? i + 1 : null)).filter(Boolean), unplaced: answers.ambiguous, total: q.questions.length, questions: q.questions };
  }
  const results = grade(q.questions, answers);
  const answered = results.filter((r) => r.said != null);
  const score = answered.filter((r) => r.right).length;
  const next = { ...q, answers, results, graded: answered.length === q.questions.length ? score : q.graded, gradedAt: Date.now(), unanswered: 0 };
  if (results.some((r) => r.said != null && !r.right)) {
    const day = dayET(Date.now());
    const prior = (q.missedDay === day && Array.isArray(q.missedToday)) ? q.missedToday : [];
    next.missedDay = day;
    next.missedToday = [...prior, ...results.filter((r) => r.said != null && !r.right).map((r) => ({ a: r.a, b: r.b, answer: r.answer, said: r.said }))].slice(-30);
  }
  await setSetting('steph_quiz', JSON.stringify(next));
  return { results, score, answered: answered.length, total: q.questions.length };
}

function gradedLines(results) {
  return results.map((r) => (r.said == null ? `${r.n}. ${r.a} × ${r.b}: not answered`
    : r.right ? `${r.n}. ${r.a} × ${r.b}: he said ${r.said} ✓`
      : `${r.n}. ${r.a} × ${r.b}: he said ${r.said} ✗ (right answer ${r.answer}; work it: ${r.how}${r.slip ? `; likely slip: ${r.slip}` : ''})`)).join('\n');
}


// "Pause the drills" in his words, done in code (owner, 2026-12-07: he asked her to pause the drills, she said done and
// asked about the lesson again, nothing had run: pausing depended on the model writing [QUIZ_OFF]). His own message only;
// voice-to-text "drools" / "drills" / "quizzes" count; questions, negations, conditionals and quotes never switch anything.
// Since 2026-12-11 the decision is `drillJudged` (by meaning); these word lists are only its fallback for a stop when the model is out.
const DRILL = /\b(?:drills?|drools?|dr[iu]ll?s|quiz(?:zes)?|multiplication(?: (?:drills?|questions|sets?|problems))?|math (?:questions|problems|drills?))\b/i;
const PAUSE_VERBS = /\b(?:pause|stop|hold off|hold|cut off|turn(?:ed|ing)? (?:\w+ ){0,3}off|switch(?:ed|ing)? (?:\w+ ){0,3}off|no more|quit|cancel|skip|silence|mute|disable)\b/i;
const RESUME_VERBS = /\b(?:resume|restart|start (?:\w+ ){0,3}again|turn(?:ed|ing)? (?:\w+ ){0,3}on|switch(?:ed|ing)? (?:\w+ ){0,3}on|back on|unpause|un-pause|bring (?:\w+ )?back|enable)\b/i;
const NOT_A_COMMAND = /\b(?:if|when|unless|whenever|should|would|did|didn'?t|do not|don'?t|never|not|said|says|told|why|how|what|which|who)\b[^.!?\n]{0,40}\b(?:pause|stop|hold|cut|turn|switch|no more|quit|cancel|skip|resume|restart|start|unpause|enable|disable|mute)/i;
// "Don't send me nothing else for the rest of the day" (owner, 2026-12-07 1:00 PM, to S.T.E.P.H.A.N.I.E.): no drill word, so
// nothing paused, and A.R.A. told him off for the drill an hour later. In her chat, an order to stop sending him anything is a pause.
const QUIET = /\b(?:(?:do ?n[o']?t|never|stop)\s+(?:be\s+)?(?:send(?:ing)?|messag(?:e|ing)|text(?:ing)?|bother(?:ing)?|ping(?:ing)?)\s+me\b|(?:leave|let) me (?:alone|be)\b|no more (?:messages|texts|questions|sets))/i;
const QUIET_DAY = /\b(?:rest of (?:the|today)|for today|today|tonight|the day)\b/i;
function quietIntent(text) {
  const raw = String(text || '').trim();
  if (!raw || raw.length > 400 || /^\[/.test(raw)) return null;
  for (const s of raw.replace(/["“”][^"“”]*["“”]/g, ' ').split(/(?<=[.!?\n])\s+/)) {
    const x = s.trim();
    if (!x || /\?\s*$/.test(x)) continue;
    if (/\b(?:if|when|unless|whenever|should|would|said|says|told|why|how)\b[^.!?\n]{0,40}\b(?:send|message|text|leave|bother|ping)/i.test(x)) continue;
    if (QUIET.test(x)) return { until: QUIET_DAY.test(raw) ? 'day' : 'ask' };
  }
  return null;
}
function drillIntent(text) {
  const raw = String(text || '').trim();
  if (!raw || raw.length > 600 || /^\[/.test(raw)) return null;
  const sentences = raw.replace(/["“”][^"“”]*["“”]/g, ' ').split(/(?<=[.!?\n])\s+/);
  let found = null;
  if (quietIntent(raw)) found = 'off';
  for (const s of sentences) {
    const x = s.trim();
    if (!x || !DRILL.test(x)) continue;
    if (/\?\s*$/.test(x) && !/^(?:can|could|will|would) you\b/i.test(x) && !/\bplease\b/i.test(x)) continue; // a question about it, not an order
    const negated = /\b(?:don'?t|do not|never|not|no need to|without)\s+(?:\w+\s+){0,2}(?:pause|stop|hold|cut|turn|switch|skip|quit|cancel)/i.test(x) || (NOT_A_COMMAND.test(x) && !/^(?:can|could|will|would) you\b/i.test(x) && !/^(?:please\s+)?(?:hey\s+\w+,?\s+)?(?:pause|stop|hold|turn|switch|no more|cut|resume|restart|start)/i.test(x));
    if (negated) continue;
    const off = PAUSE_VERBS.test(x), on = RESUME_VERBS.test(x);
    if (off && !on) found = 'off'; else if (on && !off) found = 'on';
  }
  return found;
}
// Her own "next set" is never graded: the key is the code's. 2026-12-09 10:13 AM: "Continue the drills" and she wrote 7×18, 9×24…
// herself; his answers were then graded against the OLD saved set (0/5) until he said "re-grade".
const NO_OWN_SET = 'If he wants a set now, emit [QUIZ_NOW] (the code makes the questions and the answer key and sends them); NEVER write multiplication questions yourself, because only a set the code made can be graded.';
// Questions in a reply that are not the saved set: 3+ "a × b" lines, fewer than 3 of them in the key.
function inventedSet(reply, q) {
  const pairs = [...String(reply || '').matchAll(/(?:^|\n)\s*(?:\d+[.)]\s*)?\**(\d{1,3})\s*[×xX*]\s*(\d{1,3})\s*(?:=\s*\??\s*)?\**\s*(?=$|\n)/g)].map((m) => [Number(m[1]), Number(m[2])]);
  if (pairs.length < 3) return false;
  const key = ((q && q.questions) || []).map((x) => `${Math.min(x.a, x.b)}x${Math.max(x.a, x.b)}`);
  const inKey = pairs.filter(([a, b]) => key.includes(`${Math.min(a, b)}x${Math.max(a, b)}`)).length;
  return inKey < 3;
}
const OWN_SET_ROUND = `[You just wrote a multiplication set yourself, but the code did not make it, so it has no answer key and his answers would be graded against an older set. Do it again the right way: emit [QUIZ_NOW] so the code sends a real set, and in your reply do NOT list any questions (the set is already in the chat). Do not mention this note.]`;
// Judged by MEANING (Build Scope, agreed 2026-12-11: no phrase lists for his intent): one cheap model call reads his message
// in S.T.E.P.H.A.N.I.E.'s chat and answers PAUSE_DAY (pause, and nothing else from her today), PAUSE, RESUME or NONE. Code keeps
// out what can't be an order: empty text, bot-sent turns, pasted documents, and a message that is only numbers (his answers
// to a set). Model out = the old word check, and only its "pause" side (a clear stop still stops; the drill never comes back
// on without the judgment).
const DRILL_SYSTEM = () => `You read ONE message Mr. Burrus sent S.T.E.P.H.A.N.I.E., his tutor. Every 30 minutes she sends him a multiplication drill (and spelling words). Decide what he is telling her about the drills and her messages. ${require('./intentJudge').COMMON}
Answer exactly one word:
PAUSE_DAY — he wants the drills (or all her messages) stopped for the rest of today ("don't send me nothing else for the rest of the day", "leave me alone today").
PAUSE — he wants the drills paused / stopped / no more sets, with no time limit, or "stop sending me stuff".
RESUME — he wants the drills started again / turned back on.
NONE — anything else: answers to a set, lesson talk, a question about the drills, a "don't pause it", a conditional.`;
async function drillJudged(asked) {
  const J = require('./intentJudge');
  const t = J.his(asked);
  if (!t || t.length > 600 || /^\[/.test(t)) return null;
  if (/^[\d\s.,;:!?#()×xX*=+\-/]+$/.test(t)) return null; // only numbers: his answers, never an order
  const v = await J.choose('stephanie drill', DRILL_SYSTEM(), `His message:\n"""${t}"""\n\nOne word: PAUSE_DAY, PAUSE, RESUME or NONE.`, ['PAUSE_DAY', 'PAUSE', 'RESUME', 'NONE']);
  if (v === 'PAUSE_DAY') return { want: 'off', until: 'day' };
  if (v === 'PAUSE') return { want: 'off', until: 'ask' };
  if (v === 'RESUME') return { want: 'on' };
  if (v === 'NONE') return null;
  // Model unavailable: only a clear stop in the old word check still stops.
  if (drillIntent(t) === 'off') { const qi = quietIntent(t); return { want: 'off', until: qi ? qi.until : 'ask' }; }
  return null;
}
async function applyDrillIntent(asked) {
  const j = await drillJudged(asked);
  if (!j) return '';
  const want = j.want;
  const now = await isOn();
  if (want === 'off') {
    if (!now) return '[DRILL: he asked you to pause the drills and they are ALREADY paused for the rest of today (the code checked). Say so in a few words; nothing to do.]';
    await pauseForToday();
    if (j.until === 'day') return '[DRILL PAUSED BY THE CODE just now because he asked you not to send him anything for the rest of the day: no sets, reminders or telling-off from A.R.A. today; the drill comes back by itself tomorrow (after the morning lesson, or when he says to start it). This is done (no tag needed); tell him that in a few words.]';
    return '[DRILL PAUSED BY THE CODE just now because he asked: no more sets for the rest of today. A pause always ends tonight: tomorrow the drill waits for the morning lesson (until it is done, an hour of quiet, or 11 AM ET if no lesson happened) and then starts again by itself. This is done (no tag needed); tell him in a few words and go on with the lesson.]';
  }
  if (now) return '';
  await setSetting('steph_quiz_on', '1'); await setSetting('steph_quiz_resume_day', '');
  return `[DRILL RESUMED BY THE CODE just now because he asked: a set every 30 min, 8 AM-10 PM ET. ${NO_OWN_SET} Tell him in a few words.]`;
}

// For her prompt every turn: the last set and its answer key. With `asked` (his
// message this turn) answers to the open set are graded in code first.
async function quizBlock(asked = '') {
  const g = asked ? await gradeTurn(asked).catch((e) => { console.error(`stephanie quiz failed: grading: ${e.message}`); return null; }) : null;
  const q = await load();
  const spell = await spelling.spellingBlock().catch(() => '');
  const drill = asked ? await applyDrillIntent(asked).catch((e) => { console.error(`stephanie quiz failed: pause by words: ${e.message}`); return ''; }) : '';
  const word = asked ? await spelling.applyWordIntent(asked).catch((e) => { console.error(`stephanie quiz failed: spelling word change: ${e.message}`); return ''; }) : '';
  const out = await quizBlockCore(g, q);
  return [drill, out, word || spell].filter(Boolean).join('\n');
}

// A.R.A.'s view of the drill (never the answer key): the code-checked on/off state, so she never tells him off for a drill he
// paused, and never re-lists questions from an old set (2026-12-07 2:01 PM, worker #313).
async function araDrillBlock() {
  const on = await isOn();
  if (!on) return "[THE MULTIPLICATION DRILL IS PAUSED (the code checked, just now). He paused it himself, so it is NOT something he is ignoring: never tell him off for it, never list its questions, never push him to answer. If a hand-off about it is in your history, it is out of date.]";
  const q = await load().catch(() => null);
  if (!q || !q.questions || !q.questions.length) return '';
  if (q.graded == null && q.escalated) return "[THE MULTIPLICATION DRILL IS ON and his last set is still unanswered (S.T.E.P.H.A.N.I.E. already handed it to you). If he says he answered, paused or handled it, check with [RELAY_TO: stephanie | …] before arguing; never repeat the questions from memory.]";
  return '';
}

function quizBlockCore(g, q) {
  if (!q.questions || !q.questions.length) return '';
  if (g && g.short) {
    const key = g.questions.map((x, i) => `${i + 1}. ${x.a} × ${x.b}`).join('\n');
    return `[HE SENT ${g.given.length} ANSWER${g.given.length === 1 ? '' : 's'} (${g.given.join(', ')}) TO A ${g.total}-QUESTION SET, and ${g.unplaced.length} of them (${g.unplaced.join(', ')}) match no question's answer, so the code did NOT grade by position and nothing is scored yet. The set:\n${key}\nDo NOT mark anything wrong and do NOT guess which one he skipped. Tell him the set is short and ask which question he skipped (or to resend the answers with the question numbers). Don't emit [QUIZ_SCORE] yet and never show the answer key.]`;
  }
  if (g) {
    const misses = g.results.filter((r) => r.said != null && !r.right).length;
    return `[HIS ANSWERS TO YOUR DRILL, GRADED IN CODE just now — use this, not your own arithmetic:\n${gradedLines(g.results)}\nScore: ${g.score}/${g.answered}${g.answered < g.total ? ` (he answered ${g.answered} of ${g.total})` : ''}.\n${misses ? `GO OVER EVERY ✗ — this is the point of the drill, never skip it or just give the score: for each one, the right answer, then walk him through working it out step by step (use the "work it" line above, in your own words), the trick that makes that kind easy (split the bigger number, round and adjust, double and halve…), and where his answer likely went wrong. Don't give him any extra problems: the next set comes on its own. ` : 'All right: tell him so, short and glad. '}${g.answered === g.total ? `Emit [QUIZ_SCORE: ${g.score}].` : 'Ask him for the ones he skipped.'}]`;
  }
  const key = q.questions.map((x, i) => `${i + 1}. ${x.a} × ${x.b} = ${x.answer}`).join('\n');
  const shortNote = q.graded == null && q.shortAt && Date.now() - q.shortAt < SHORT_QUIET_MS
    ? `\nHE ALREADY ANSWERED THIS SET (short, ${(q.shortGiven || []).join(', ')}), so it is NOT unanswered: no reminder is due. When he says which one he skipped or resends, grade it; if you grade it from his earlier answers, emit [QUIZ_SCORE: n] so it is recorded.` : '';
  const misses = q.missedDay === dayET(Date.now()) && Array.isArray(q.missedToday) && q.missedToday.length
    ? `\nTHE ONES HE GOT WRONG TODAY (he may ask you to go over them; walk each through step by step):\n${q.missedToday.map((m) => `  ${m.a} × ${m.b} = ${m.answer} (he said ${m.said}; ${breakdown(m.a, m.b)})`).join('\n')}` : '';
  const last = q.results && q.graded != null ? `\nHIS ANSWERS TO THIS SET:\n${gradedLines(q.results)}` : '';
  const state = q.graded != null ? `already graded: ${q.graded}/5` : `NOT answered yet${q.reminders ? `; you've reminded him ${q.reminders} time${q.reminders === 1 ? '' : 's'}${q.escalated ? ' and handed it to A.R.A., who told him off' : ''}, so when he answers, be glad he's back, grade them, and let it go` : ''}`;
  return `[YOUR MULTIPLICATION DRILL — you sent him this set at ${timeET(q.at)} ET (${state}). ANSWER KEY (never show it before he answers):\n${key}\n${last}${misses}${shortNote}\nWhen his message is his answers to it (numbers, in order), grade each one against the key: right ✓; for each wrong ✗, go over it: the right answer, walk it through step by step (split the bigger number), the trick, where he likely slipped. No extra problems. Never just give the score. Then the score, and emit [QUIZ_SCORE: n] with how many he got right (it sets the next set's difficulty). If he only answered some, grade those. Answers to an older set: say this is the newest one. [QUIZ_OFF] pauses the drill and [QUIZ_ON] resumes it, only when he asks.]`;
}

// [QUIZ_SCORE: n] / [QUIZ_OFF] / [QUIZ_ON] / [QUIZ_NOW]
async function quizTag(name, arg, asked = '') {
  if (name === 'QUIZ_SCORE') {
    const n = Math.max(0, Math.min(5, parseInt(arg, 10)));
    if (!Number.isFinite(n)) return 'give the number right, 0-5';
    const q = await load();
    if (!q.questions) return 'no drill on record';
    await setSetting('steph_quiz', JSON.stringify({ ...q, graded: n, unanswered: 0 }));
    return `✓ scored ${n}/5`;
  }
  if (!String(asked || '').trim()) return 'not done — only on his own message';
  if (name === 'QUIZ_OFF') { await pauseForToday(); return '✓ drill paused for the rest of today — it comes back by itself tomorrow, after the morning lesson'; }
  if (name === 'QUIZ_ON') { await setSetting('steph_quiz_on', '1'); await setSetting('steph_quiz_resume_day', ''); return '✓ drill back on — a set every 30 min, 8 AM-10 PM ET. For a set right now use [QUIZ_NOW]; never write questions yourself'; }
  if (name === 'QUIZ_NOW') { const r = await tick({ force: true }); return r.sent ? '✓ a new set just went out (it\'s already in the chat, don\'t repeat it)' : `not sent: ${r.skipped}`; }
  return '';
}

const QUIZ_TAGS = new Set(['QUIZ_SCORE', 'QUIZ_OFF', 'QUIZ_ON', 'QUIZ_NOW']);
const QUIZ_TOOLS = ` - MULTIPLICATION DRILL — you send him 5 multiplication questions every 30 min, 8 AM-10 PM ET, on your own, and each set carries that day's 5th-grade spelling word (one new word a day, never repeated; the code picks it, you check his spelling of it). If he hasn't answered a set, the next turns remind him of it instead of sending new ones (${remindMax()} reminders), then you hand it to A.R.A. and she tells him; after that you wait for his answers. [QUIZ_SCORE: n] records how many he got right after you grade a set. [QUIZ_NOW] sends a new set now; [QUIZ_OFF] / [QUIZ_ON] pause and resume the drill — only when he asks. A pause lasts the rest of that day only; each morning the code holds the sets for the lesson: until a lesson is checked off or you emit [LESSON_END], or he's been quiet in your chat for an hour, or 11 AM ET if no lesson happened; then they start. While he's talking with you, an unanswered set gets no reminders and isn't handed to A.R.A. If he says he won't do it UNTIL something ("until our lesson is finished", "after I eat"), that's not off: emit [HOLD: stephanie | the drill | his condition] so the sets, reminders and A.R.A.'s telling-off wait, and end it yourself with [HOLD_END: id] when his condition is met.`;

module.exports = { dueNow, lessonHold, LESSON_BY_HOUR, talkingNow, pauseForToday, LESSON_QUIET_MS, inventedSet, OWN_SET_ROUND, NO_OWN_SET, araDrillBlock, nextDay, isOn, quietIntent, drillIntent, applyDrillIntent, readAnswers, grade, breakdown, gradeTurn, get REMIND_MAX() { return remindMax(); }, reminderText, _setDeps: (x) => { deps = x; }, makeQuiz, quizText, tick, quizBlock, quizTag, QUIZ_TAGS, QUIZ_TOOLS, inWindow, LEVELS, enabled, drillJudged };
