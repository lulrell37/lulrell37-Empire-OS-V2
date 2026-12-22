// What happens after a book report (owner, 2026-12-22: "I hear the reports, right? But is that just it after that?" … "I think I
// like all three. Let's implement all of them"). S.T.E.P.H.A.N.I.E. told him all three were active; only a rule was saved, and a rule
// runs nothing. This is what runs them:
//   1. KEY IDEAS: each report's one-minute version goes, by code, into the one Drive note "Book Key Ideas — S.T.E.P.H.A.N.I.E.".
//   2. QUIZ: the day after a report (12:30 PM ET, up to 5 PM, at latest 3 days after) two questions on it, from the report itself.
//   3. USE IT: in the same message he says how he'd use the book in one of his real businesses. Her prompt carries the answer key and
//      tells her to push back once on a weak answer; what he settles on is saved with [BOOK_QUIZ_DONE] and added to the note.
// One quiz a day, never a reminder, never while he is in her chat, never when he's away or the switch book_follow is off.
// State: app_settings.book_follow { noted: [key], quiz: [{ key, title, author, day, questions, answers, apply, sentAt, tries, score, plan }] }.
// Tags (S.T.E.P.H.A.N.I.E.): [BOOK_QUIZ] / [BOOK_QUIZ_DONE: right | his plan] / [BOOK_IDEAS]. Failures: `book follow failed: why`.
// BOOK_FOLLOW=off stops it. node server/scripts/test-book-follow.js
const { getSetting, setSetting } = require('./syncStore');
const TZ = 'America/New_York', KEY = 'book_follow', NOTE = 'Book Key Ideas — S.T.E.P.H.A.N.I.E.';
const FROM = 12 * 60 + 30, TO = 17 * 60, MAX_AGE = 3, MAX_TRIES = 3, OPEN_MS = 48 * 3600e3, QUIET_MS = 30 * 60e3;
const enabled = () => process.env.BOOK_FOLLOW !== 'off';
const br = () => require('./bookReports');
const dayET = (n = new Date()) => new Intl.DateTimeFormat('en-CA', { timeZone: TZ }).format(n);
const minsET = (n = new Date()) => { const [h, m] = new Intl.DateTimeFormat('en-GB', { timeZone: TZ, hour: '2-digit', minute: '2-digit' }).format(n).split(':').map(Number); return (h % 24) * 60 + m; };
const daysApart = (a, b) => Math.round((Date.parse(`${b}T12:00:00Z`) - Date.parse(`${a}T12:00:00Z`)) / 864e5);
const own = (t) => { const s = String(t || '').trim(); return !!s && !/^\[(SENT ON YOUR OWN|The server restarted|YOU SENT THIS|IN THE EMPIRE GROUP|A HAND-OFF)/i.test(s); };

let deps = null;
const D = () => deps || {
  now: () => new Date(),
  report: async (title) => { const n = await require('./google').readDriveNote(`Book Report — ${title}`, { cap: 60000 }); return n && n.text ? n.text : ''; },
  generate: (sys, prompt) => require('./llm').claudeText(sys, prompt, { maxTokens: 900, source: 'stephanie: book quiz' }),
  send: async (text) => {
    const tg = require('./telegram'), bot = tg.botFor('stephanie');
    if (!bot || !bot.isConfigured()) throw new Error("S.T.E.P.H.A.N.I.E.'s Telegram bot isn't set up");
    await bot.sendMessage(tg.OWNER_ID, text, {});
  },
  find: async () => { const f = await require('./google').driveFindByName(NOTE), n = (x) => String(x || '').replace(/\.(md|txt)$/i, '').trim().toLowerCase(); return f && n(f.name) === n(NOTE) ? f : null; },
  read: (f) => require('./google').driveRawText(f),
  write: (f, content) => require('./google').driveUpdate({ fileId: f.id, content }),
  create: (content) => require('./google').saveDriveNote(NOTE, content),
  away: () => require('./away').isAway('stephanie'),
  heardAt: async () => { const { rows } = await require('./db').query("SELECT max(ts) AS ts FROM tg_messages WHERE persona = 'stephanie' AND role = 'user' AND content NOT LIKE '[SENT ON YOUR OWN%'"); return Number(rows[0] && rows[0].ts) || 0; },
};
async function load() {
  const raw = await getSetting(KEY, ''); let s = raw ? (typeof raw === 'string' ? JSON.parse(raw) : raw) : {};
  if (!s || typeof s !== 'object' || Array.isArray(s)) s = {};
  s.noted = Array.isArray(s.noted) ? s.noted : []; s.quiz = Array.isArray(s.quiz) ? s.quiz : []; return s;
}
const save = (s) => setSetting(KEY, JSON.stringify({ ...s, quiz: s.quiz.slice(-400) }));
const reported = async () => { const raw = await getSetting('book_reports', ''); const r = raw ? (typeof raw === 'string' ? JSON.parse(raw) : raw) : {}; return Array.isArray(r.done) ? r.done.filter((b) => b && b.title && b.day) : []; };

// The report's last section, "THE ONE-MINUTE VERSION": its bullets, word for word.
function ideasIn(text) {
  const t = String(text || ''), i = t.toUpperCase().lastIndexOf('ONE-MINUTE VERSION'); if (i < 0) return [];
  return t.slice(i).split('\n').slice(1).map((x) => x.replace(/^\s*(?:[-*•]|\d+[.)])\s*/, '').replace(/\[\[?\d+\]?\]\([^)]*\)/g, '').replace(/\*\*/g, '').trim()).filter((x) => x.length > 12 && !/^(?:📒|⚠️|saved:)/i.test(x)).slice(0, 8);
}
async function append(block) {
  const f = await D().find();
  if (!f) return D().create(`${NOTE}\nThe main ideas from every book report, and how Mr. Burrus said he'd use them. Newest at the bottom.\n\n${block}`);
  const cur = String(await D().read(f) || '').trimEnd();
  if (cur.includes(block)) return null;
  return D().write(f, `${cur}\n\n${block}`);
}
async function noteIdeas(s) {
  const b = (await reported()).find((x) => !s.noted.includes(br().keyOf(x.title))); if (!b) return null;
  const ideas = ideasIn(await D().report(b.title));
  if (!ideas.length) { console.error(`book follow failed: no one-minute version in the report on "${b.title}"`); s.noted.push(br().keyOf(b.title)); await save(s); return null; }
  await append(`${b.day} — ${b.title} (${b.author})\n${ideas.map((x) => `- ${x}`).join('\n')}`);
  s.noted.push(br().keyOf(b.title)); await save(s);
  return b.title;
}

const SYSTEM = `You are S.T.E.P.H.A.N.I.E., Mr. Burrus's teacher. He heard your report on a book. Write a short check on it, only from the report you are given. Plain words, 5th-grade level. Two questions on the ideas that matter most, each answerable in one or two sentences by someone who heard the report, never about a page, date or name nobody would remember. Then one line asking how he would use the book's main idea in ONE of his real businesses (Empire Digital websites, Blessed Visionary Clothing, Noir Zodiac Co., his content, his trading), tied to this book.
Answer with JSON only: {"questions":["…","…"],"answers":["…","…"],"apply":"…"}`;
function parseQuiz(raw) {
  const m = /\{[\s\S]*\}/.exec(String(raw || '')); if (!m) return null;
  let j; try { j = JSON.parse(m[0]); } catch { return null; }
  const c = (x) => String(x || '').replace(/\[[A-Z_]{3,}[^\]]*\]/g, '').replace(/\s+/g, ' ').trim(), q = (j.questions || []).map(c).filter(Boolean).slice(0, 2), a = (j.answers || []).map(c).filter(Boolean).slice(0, 2);
  return q.length === 2 && a.length === 2 && c(j.apply) ? { questions: q, answers: a, apply: c(j.apply) } : null;
}
const quizText = (x) => `📖 **${x.title}: did it stick?**\n\n1. ${x.questions[0]}\n\n2. ${x.questions[1]}\n\n**Now use it:** ${x.apply}`;

let busy = false;
async function tick({ now = D().now(), force = false } = {}) {
  if (!enabled()) return { skipped: 'off' };
  if (busy) return { skipped: 'busy' };
  busy = true;
  try {
    const s = await load(), out = {};
    try { out.noted = await noteIdeas(s); } catch (e) { console.error(`book follow failed: key ideas note: ${e.message}`); }
    const day = dayET(now), m = minsET(now);
    if (!force && (m < FROM || m > TO)) return { ...out, skipped: 'not quiz time' };
    if (!force && await D().away().catch(() => false)) return { ...out, skipped: 'away' };
    if (!force && s.quiz.some((x) => x.sentDay === day)) return { ...out, skipped: 'one a day' };
    if (!force && now.getTime() - await D().heardAt() < QUIET_MS) return { ...out, skipped: 'he is in her chat' };
    const sent = new Set(s.quiz.filter((x) => x.sentAt || (x.tries || 0) >= MAX_TRIES).map((x) => x.key));
    const b = (await reported()).filter((x) => { const n = daysApart(x.day, day); return (force ? n >= 0 : n >= 1) && n <= (force ? 30 : MAX_AGE) && !sent.has(br().keyOf(x.title)); }).sort((p, q) => (p.day < q.day ? 1 : -1))[0];
    if (!b) return { ...out, skipped: 'no report waiting for its quiz' };
    const key = br().keyOf(b.title); let x = s.quiz.find((y) => y.key === key);
    if (!x) s.quiz.push(x = { key, title: b.title, author: b.author, day: b.day, tries: 0 });
    x.tries = (x.tries || 0) + 1; await save(s);
    try {
      if (!x.questions) {
        const text = await D().report(b.title); if (!text) throw new Error(`the report on "${b.title}" isn't in Drive`);
        const z = parseQuiz(await D().generate(SYSTEM, `THE REPORT:\n${text}`)); if (!z) throw new Error(`no usable questions for "${b.title}"`);
        Object.assign(x, z);
      }
      // Marked before it goes out: a restart in between never sends it twice.
      x.sentAt = now.getTime(); x.sentDay = day; await save(s);
      try { await D().send(quizText(x)); } catch (e) { delete x.sentAt; delete x.sentDay; await save(s); throw e; }
      return { ...out, sent: b.title };
    } catch (e) { console.error(`book follow failed: quiz: ${e.message}`); return { ...out, failed: e.message }; }
  } finally { busy = false; }
}

const openQuiz = (s, now) => [...s.quiz].reverse().find((x) => x.sentAt && x.score == null && now - x.sentAt < OPEN_MS);
async function block({ now = D().now() } = {}) {
  if (!enabled()) return '';
  const x = openQuiz(await load(), now.getTime()); if (!x) return '';
  return `[BOOK QUIZ you sent him on ${x.title}, not answered yet. 1. ${x.questions[0]} (right answer: ${x.answers[0]}) 2. ${x.questions[1]} (right answer: ${x.answers[1]}) Then: ${x.apply} — If this message answers it, say right or wrong for each first and why in a line. His plan has to name the business, one real step and when; if it's vague, push back once with a sharper question, then take what he gives. When you have both, emit [BOOK_QUIZ_DONE: how many right of 2 | his plan in one line]. If his message is about something else, don't bring the quiz up.]`;
}
const BOOK_FOLLOW_TAGS = new Set(['BOOK_QUIZ', 'BOOK_QUIZ_DONE', 'BOOK_IDEAS']);
async function tag(name, arg, { asked = '', now = D().now() } = {}) {
  if (name === 'BOOK_IDEAS') { const f = await D().find(); return f ? `The note "${NOTE}"${f.webViewLink ? ` (${f.webViewLink})` : ''}:\n${String(await D().read(f) || '').slice(-9000)}` : `The note "${NOTE}" isn't there yet; the first report goes in within ten minutes of the server starting.`; }
  if (!own(asked)) return 'not done — only on his own message.';
  if (name === 'BOOK_QUIZ') { const r = await tick({ now, force: true }); return r.sent ? `✓ the quiz on "${r.sent}" went to him as its own message; don't repeat it` : `did NOT go out: ${r.failed || r.skipped}.`; }
  const s = await load(), x = openQuiz(s, now.getTime()); if (!x) return 'no book quiz is waiting on him.';
  const [n, ...p] = String(arg || '').split('|'), right = Math.max(0, Math.min(2, parseInt(n, 10))), plan = p.join('|').trim();
  if (!Number.isFinite(right)) return 'not saved — [BOOK_QUIZ_DONE: how many right of 2 | his plan].';
  if (plan) await append(`${dayET(now)} — How I'll use ${x.title}: ${plan}`);
  x.score = right; x.plan = plan; await save(s);
  return `✓ saved: ${right} of 2 on ${x.title}${plan ? ', and his plan is in the key ideas note' : ''}.`;
}
const BOOK_FOLLOW_TOOLS = ` AFTER A BOOK REPORT — runs by itself: the day after each report, around 12:30 PM ET, you send two questions on it and ask how he'd use it in one of his businesses; every report's main ideas go into the Drive note "${NOTE}".
 - [BOOK_QUIZ] — send the next one now, only when he asks. [BOOK_QUIZ_DONE: right of 2 | his plan] — when he has answered. [BOOK_IDEAS] — read the key ideas note.`;
module.exports = { tick, block, tag, ideasIn, parseQuiz, quizText, BOOK_FOLLOW_TAGS, BOOK_FOLLOW_TOOLS, NOTE, enabled, _setDeps: (x) => { deps = x; } };
