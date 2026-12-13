// S.T.E.P.H.A.N.I.E.'s daily book report (owner's order, 2026-12-10): he doesn't read books and wants each
// book's useful information so he understands the whole book without reading it. One detailed report a day
// on HER Telegram bot at app_settings.book_report_time (default 19:30 ET, [BOOK_REPORT_TIME: 8pm] on his own
// message): thesis, chapter / law by law (what it says + how to apply it), principles, frameworks, memorable
// examples, what to ignore, and what it means for his life and businesses. Researched on the web (claudeText
// with web search), never invented quotes (`unsourcedQuotes`: a quoted passage must carry "(source: …)" or it is
// rewritten as a paraphrase), saved as the Drive note "Book Report — <title>". A book is never repeated
// (`keyOf`, done + skipped + queued are all remembered). State: app_settings.book_reports
// { list, done, skipped, days, pending, running }. Tags (S.T.E.P.H.A.N.I.E.; A.R.A. reads and sets the time):
// [BOOKS] / [BOOK_ADD: title | author | next] / [BOOK_SKIP: title] / [BOOK_REPORT] / [BOOK_REPORT_TIME: 8pm].
// Writes only on his own message. Failures log `book reports failed: why` (sentinel SCHEDULED). Respects AWAY
// (index.js `schedule` + tick) and the spoken switch book_reports. BOOK_REPORTS=off stops it.
// node server/scripts/test-book-reports.js
const { getSetting, setSetting } = require('./syncStore');

const TZ = 'America/New_York';
const DEFAULT_TIME = '19:30';
const LATE_WINDOW_H = 3;       // a report is never sent more than 3 h after its time
const MAX_TRIES = 3;           // generation attempts per ET day
const RUN_STALE_MS = 25 * 60000;
const MIN_CHARS = 2500;        // a report shorter than this is a failed one, not a report
const KEEP_DAYS = 400;

// Starts with his three; then high-value books on money, investing, power, war, strategy, psychology.
const SEED = [
  ['The Art of War', 'Sun Tzu'], ['Atomic Habits', 'James Clear'], ['The 48 Laws of Power', 'Robert Greene'],
  ['The Psychology of Money', 'Morgan Housel'], ['Rich Dad Poor Dad', 'Robert Kiyosaki'], ['The Intelligent Investor', 'Benjamin Graham'],
  ['Thinking, Fast and Slow', 'Daniel Kahneman'], ['Influence: The Psychology of Persuasion', 'Robert Cialdini'], ['The Prince', 'Niccolò Machiavelli'],
  ['Mastery', 'Robert Greene'], ['The Laws of Human Nature', 'Robert Greene'], ['Good Strategy Bad Strategy', 'Richard Rumelt'],
  ['Zero to One', 'Peter Thiel'], ['The Almanack of Naval Ravikant', 'Eric Jorgenson'], ['$100M Offers', 'Alex Hormozi'],
  ['Never Split the Difference', 'Chris Voss'], ['Deep Work', 'Cal Newport'], ['Essentialism', 'Greg McKeown'],
  ['The Hard Thing About Hard Things', 'Ben Horowitz'], ['Principles', 'Ray Dalio'], ['The Black Swan', 'Nassim Nicholas Taleb'],
  ['Antifragile', 'Nassim Nicholas Taleb'], ['Meditations', 'Marcus Aurelius'], ['The Obstacle Is the Way', 'Ryan Holiday'],
  ['Extreme Ownership', 'Jocko Willink and Leif Babin'], ['Can\'t Hurt Me', 'David Goggins'], ['The Lean Startup', 'Eric Ries'],
  ['The Millionaire Next Door', 'Thomas J. Stanley and William D. Danko'], ['The Richest Man in Babylon', 'George S. Clason'], ['Think and Grow Rich', 'Napoleon Hill'],
  ['One Up On Wall Street', 'Peter Lynch'], ['A Random Walk Down Wall Street', 'Burton Malkiel'], ['The Little Book of Common Sense Investing', 'John C. Bogle'],
  ['Market Wizards', 'Jack D. Schwager'], ['Trading in the Zone', 'Mark Douglas'], ['Reminiscences of a Stock Operator', 'Edwin Lefèvre'],
  ['The Sovereign Individual', 'James Dale Davidson and William Rees-Mogg'], ['Shoe Dog', 'Phil Knight'], ['The Hundred-Year Marathon', 'Michael Pillsbury'],
  ['On War', 'Carl von Clausewitz'], ['Strategy', 'B. H. Liddell Hart'], ['The Book of Five Rings', 'Miyamoto Musashi'],
  ['Man\'s Search for Meaning', 'Viktor Frankl'], ['Grit', 'Angela Duckworth'], ['Outliers', 'Malcolm Gladwell'],
  ['The Compound Effect', 'Darren Hardy'], ['Hooked', 'Nir Eyal'], ['Building a StoryBrand', 'Donald Miller'],
  ['Traction', 'Gabriel Weinberg and Justin Mares'], ['The E-Myth Revisited', 'Michael E. Gerber'], ['Blue Ocean Strategy', 'W. Chan Kim and Renée Mauborgne'],
  ['Crucial Conversations', 'Kerry Patterson et al.'], ['How to Win Friends and Influence People', 'Dale Carnegie'], ['The Subtle Art of Not Giving a F*ck', 'Mark Manson'],
  ['Pre-Suasion', 'Robert Cialdini'], ['Range', 'David Epstein'], ['The Power of Habit', 'Charles Duhigg'],
  ['Skin in the Game', 'Nassim Nicholas Taleb'], ['The Coffee Can Investor', 'Robert G. Hagstrom'], ['Poor Charlie\'s Almanack', 'Charles T. Munger'],
  ['Secrets of the Millionaire Mind', 'T. Harv Eker'], ['The Total Money Makeover', 'Dave Ramsey'], ['Tools of Titans', 'Tim Ferriss'],
].map(([title, author]) => ({ title, author }));

const enabled = () => process.env.BOOK_REPORTS !== 'off';
const dayET = (now = new Date()) => new Intl.DateTimeFormat('en-CA', { timeZone: TZ }).format(now);
const fmt = (now, o) => new Intl.DateTimeFormat('en-US', { timeZone: TZ, ...o }).format(now);
const minutesET = (now = new Date()) => (parseInt(fmt(now, { hour: '2-digit', hour12: false }), 10) % 24) * 60 + parseInt(fmt(now, { minute: '2-digit' }), 10);
const hc = () => require('./havenCheckup');
const toMin = (hhmm) => { const [h, m] = String(hhmm).split(':').map(Number); return h * 60 + m; };
const clock = (hhmm) => { const m = toMin(hhmm), h = Math.floor(m / 60); return `${((h + 11) % 12) + 1}:${String(m % 60).padStart(2, '0')} ${h < 12 ? 'AM' : 'PM'}`; };

// One book = one key: "The Art of War", "art of war" and "Art of War — Sun Tzu" are the same; a subtitle after ":" doesn't make a new book.
function keyOf(title) {
  return String(title || '').toLowerCase().replace(/[’']/g, '').split(/\s[—–-]\s|:/)[0]
    .replace(/[^a-z0-9$ ]+/g, ' ').replace(/^(the|a|an)\s+/, '').replace(/\s+/g, ' ').trim();
}
const ownWords = (asked) => { const t = String(asked || '').replace(/^\[HE IS REPLYING TO[^\]]*\]\s*/, '').trim(); return !!t && !/^\[(SENT ON YOUR OWN|The server restarted)/.test(t); };

const BOOK_VOICE = { report: true, fullVoice: true };
let deps = null;
const D = () => deps || {
  send: async (text) => {
    const bot = require('./telegram').botFor('stephanie');
    if (!bot || !bot.isConfigured()) throw new Error("S.T.E.P.H.A.N.I.E.'s Telegram bot isn't set up (TELEGRAM_BOT_TOKEN_STEPHANIE)");
    // The whole report is read aloud (owner's build list, 2026-12-11/12): fullVoice lifts voiceAll's
    // 3,500-character spoken cap; personaVoice's ttsChunks voices it in pieces joined into one note.
    await bot.sendMessage(require('./telegram').OWNER_ID, text, BOOK_VOICE);
  },
  generate: (system, prompt) => require('./llm').claudeText(system, prompt, { maxTokens: 12000, source: 'stephanie: book report', tools: [{ type: 'web_search_20250305', name: 'web_search', max_uses: 10 }] }),
  save: (title, content) => require('./google').saveDriveNote(title, content),
  away: () => require('./away').isAway('stephanie'),
  tell: (key, text) => require('./loud').tellAra(key, text),
  now: () => new Date(),
};

async function load() {
  let s = {};
  try { const raw = await getSetting('book_reports', ''); s = raw ? (typeof raw === 'string' ? JSON.parse(raw) : raw) : {}; } catch (e) { throw new Error(`state unreadable: ${e.message}`); }
  if (!s || typeof s !== 'object' || Array.isArray(s)) s = {};
  s.list = Array.isArray(s.list) ? s.list : null;
  if (!s.list) s.list = SEED.map((b) => ({ ...b }));
  s.done = Array.isArray(s.done) ? s.done : [];
  s.skipped = Array.isArray(s.skipped) ? s.skipped : [];
  s.days = s.days && typeof s.days === 'object' ? s.days : {};
  return s;
}
const save = (s) => {
  const keep = Object.keys(s.days).sort().slice(-KEEP_DAYS); const days = {}; for (const k of keep) days[k] = s.days[k];
  return setSetting('book_reports', JSON.stringify({ ...s, days }));
};
const timeSetting = async () => hc().parseTime(await getSetting('book_report_time', DEFAULT_TIME)) || DEFAULT_TIME;

// Books still to do: not done, not skipped (list order = reading order).
function upcoming(s) {
  const gone = new Set([...s.done, ...s.skipped].map((b) => keyOf(b.title)));
  const seen = new Set(); const out = [];
  for (const b of s.list) { const k = keyOf(b.title); if (!k || gone.has(k) || seen.has(k)) continue; seen.add(k); out.push(b); }
  return out;
}

// ---- the report --------------------------------------------------------------------------------
const SYSTEM = `You are S.T.E.P.H.A.N.I.E., Mr. Burrus's teacher. He does not read books. Your job: give him every useful thing in the book so he understands the WHOLE book without reading it. Plain words (5th-grade reading level), direct, no filler, no flattery, no "in conclusion".
Research the book with web search first (publisher or author pages, reputable summaries and reviews, the author's own interviews). Work only from what you found and what you reliably know about the book. Never invent anything.
QUOTES: only put words in quotation marks when you actually saw them in a source, and then end the quote with (source: where). Anything you cannot source, paraphrase WITHOUT quotation marks. Never invent chapter titles, law numbers, statistics, names or stories: if a detail is uncertain, leave it out or say it is uncertain.
Write the report in this order, with these plain headings:
BOOK: title, author, year, and one line on what kind of book it is.
THE CORE THESIS: the one big idea in 3-5 sentences.
THE WHOLE BOOK, PART BY PART: go chapter by chapter (or law by law, step by step, section by section, in the book's own order). For EACH part: what it says, then "Apply it:" one concrete action.
KEY PRINCIPLES AND FRAMEWORKS: the named models, rules and checklists, each explained so he can use it.
MEMORABLE EXAMPLES: the stories and cases that make the ideas stick, told short and true.
WHAT TO IGNORE: what is weak, dated, repeated, overhyped or wrong, and any real criticism of the book.
HOW IT APPLIES TO YOU, MR. BURRUS: his life and his businesses (Empire Digital websites for local businesses, Blessed Visionary Clothing, Noir Zodiac Co., his content and trading), specific and practical.
THE ONE-MINUTE VERSION: 5 bullets he could repeat from memory.
Be thorough: a real book is covered completely; a long book gets a long report. Address him as Mr. Burrus. No command tags, no brackets other than the quote sources.`;

// A quotation of 5+ words with no "(source: …)" right after it is not trusted.
const QUOTE_RE = /["“]([^"“”\n]{20,}?)["”](?!\s*\(source:)/g;
const wordsIn = (t) => String(t).trim().split(/\s+/).filter(Boolean).length;
function unsourcedQuotes(text) { const out = []; String(text || '').replace(QUOTE_RE, (m, q) => { if (wordsIn(q) >= 5) out.push(q); return m; }); return out; }
// Last resort after one rewrite: the quote marks come off (it reads as the paraphrase it is), nothing is dropped.
function stripUnsourcedQuotes(text) { return String(text || '').replace(QUOTE_RE, (m, q) => (wordsIn(q) >= 5 ? q : m)); }
const clean = (t) => String(t || '').replace(/\[[A-Z_]{3,}[^\]]*\]/g, '').replace(/\*\*/g, '').trim();   // no command tags ever ride out of a report
function problem(text, book) {
  const t = String(text || '');
  if (t.length < MIN_CHARS) return `too short (${t.length} characters)`;
  if (!/CORE THESIS/i.test(t) || !/APPLIES TO YOU/i.test(t)) return 'missing required sections';
  return '';
}

async function makeReport(book) {
  const prompt = `Write today's book report on "${book.title}" by ${book.author}. Follow the structure exactly.`;
  let text = clean(await D().generate(SYSTEM, prompt));
  let p = problem(text, book);
  if (p) { text = clean(await D().generate(SYSTEM, `${prompt}\n\nYour last attempt was rejected: ${p}. Write the full report.`)); p = problem(text, book); if (p) throw new Error(`report for "${book.title}" ${p}`); }
  const bad = unsourcedQuotes(text);
  if (bad.length) {
    try {
      const again = clean(await D().generate(SYSTEM, `${prompt}\n\nThese quotations had no source and are not allowed: ${bad.slice(0, 8).map((q) => `"${q.slice(0, 120)}"`).join('; ')}. Rewrite the whole report with each one paraphrased (no quotation marks) unless you can end it with (source: where).`));
      if (!problem(again, book)) text = again;
    } catch { /* the strip below still makes it safe */ }
    text = stripUnsourcedQuotes(text);
  }
  return text;
}

async function deliver(s, book, text, day, now) {
  const title = `Book Report — ${book.title}`;
  let note = '';
  try { const saved = await D().save(title, `${book.title} — ${book.author}\n${day}\n\n${text}`); note = saved && saved.link ? `\n\n📒 Saved: ${saved.link}` : `\n\n📒 Saved to Drive as "${title}".`; }
  catch (e) { console.error(`book reports failed: drive note: ${e.message}`); note = '\n\n⚠️ I could not save this to Drive this time.'; }
  await D().send(`📚 Book report — ${book.title} (${book.author})\n\n${text}${note}`);
  return note;
}

// Runs the day's report (or a forced one). Everything is claimed in state BEFORE the slow work and a sent book is
// recorded the moment it goes out, so a restart, a second tick or a retry never sends or counts a book twice.
let busy = false;
async function runReport({ now = D().now(), force = false, next = false } = {}) {
  if (busy) return { skipped: 'a report is already being written' };
  busy = true;
  try {
    const day = dayET(now), t = now.getTime();
    const s = await load();
    const rec = s.days[day] || (s.days[day] = {});
    if (rec.sent && !next) return { skipped: `today's report (${rec.sent}) already went out` };
    if (s.running && t - s.running.at < RUN_STALE_MS && !force) return { skipped: 'a report is already being written' };
    if (!force && (rec.tries || 0) >= MAX_TRIES) return { skipped: 'gave up for today after 3 tries' };
    // A text that was written but failed to send is sent again, not rewritten.
    let book, text;
    if (s.pending && s.pending.day === day && !(next && rec.sent)) { book = s.pending.book; text = s.pending.text; }
    else {
      const up = upcoming(s);
      if (!up.length) { if (!rec.emptyTold) { rec.emptyTold = true; await save(s); D().tell('book-reports-empty', "S.T.E.P.H.A.N.I.E.: the book reading list is empty — every book is done or skipped. Tell her to add more with [BOOK_ADD: title | author].").catch(() => {}); } return { skipped: 'no books left' }; }
      book = up[0];
      s.running = { at: t, book: book.title }; rec.tries = (rec.tries || 0) + 1; await save(s);
      try { text = await makeReport(book); }
      catch (e) {
        s.running = null; await save(s);
        console.error(`book reports failed: ${e.message}`);
        if (rec.tries >= MAX_TRIES) D().tell('book-reports-failed', `book reports failed: gave up on "${book.title}" today after ${MAX_TRIES} tries — ${e.message}`).catch(() => {});
        return { failed: e.message };
      }
      s.pending = { day, book, text }; await save(s);
    }
    try { await deliver(s, book, text, day, now); }
    catch (e) {
      s.running = null; await save(s);
      console.error(`book reports failed: send: ${e.message}`);
      return { failed: `send: ${e.message}` };
    }
    s.done.push({ title: book.title, author: book.author, day }); s.pending = null; s.running = null;
    rec.sent = book.title;
    await save(s);
    return { sent: book.title };
  } finally { busy = false; }
}

// The cron's tick: due only from the report time until 3 h later, once a day.
async function tick({ now = D().now() } = {}) {
  if (!enabled()) return { skipped: 'off' };
  if (await D().away().catch(() => false)) return { skipped: 'away' };
  const day = dayET(now), nowM = minutesET(now), tm = toMin(await timeSetting());
  if (nowM < tm || nowM >= tm + LATE_WINDOW_H * 60) return { skipped: 'not due' };
  const s = await load();
  if ((s.days[day] || {}).sent) return { skipped: 'already sent today' };
  return runReport({ now });
}

// ---- tags --------------------------------------------------------------------------------------
const BOOK_TAGS = new Set(['BOOKS', 'BOOK_ADD', 'BOOK_SKIP', 'BOOK_REPORT', 'BOOK_REPORT_TIME']);
const ARA_CAN = new Set(['BOOKS', 'BOOK_REPORT_TIME']);
const lines = (arr) => arr.map((b, i) => `${i + 1}. ${b.title} — ${b.author}${b.day ? ` (${b.day})` : ''}`).join('\n');

async function listText() {
  const s = await load(); const up = upcoming(s);
  return `Book reports ${enabled() ? '' : '(OFF by BOOK_REPORTS=off) '}come at ${clock(await timeSetting())} ET every day, one book each, never repeated.\nDONE (${s.done.length}):\n${s.done.length ? lines(s.done.slice(-15)) : 'none yet'}\nSKIPPED (${s.skipped.length}): ${s.skipped.map((b) => b.title).join('; ') || 'none'}\nUP NEXT (${up.length}; first is tomorrow's or today's):\n${up.length ? lines(up.slice(0, 25)) + (up.length > 25 ? `\n…and ${up.length - 25} more` : '') : 'nothing left — add more with [BOOK_ADD: title | author]'}`;
}
// Finds ONE book in a list by its words; several matches = none (never guess which).
function find(list, query) {
  const q = keyOf(query); if (!q) return { none: true };
  const exact = list.filter((b) => keyOf(b.title) === q); if (exact.length === 1) return { book: exact[0] };
  const qw = q.split(' ');
  const hit = list.filter((b) => { const k = ` ${keyOf(b.title)} ${String(b.author || '').toLowerCase()} `; return qw.every((w) => k.includes(w)); });
  return hit.length === 1 ? { book: hit[0] } : hit.length > 1 ? { many: hit } : { none: true };
}

async function tag(name, arg, { asked = '', now = D().now() } = {}) {
  if (name === 'BOOKS') return listText();
  if (!ownWords(asked)) return 'not changed — only on his own message';
  if (name === 'BOOK_REPORT_TIME') {
    const t = hc().parseTime(arg); if (!t) return `couldn't read "${arg}" as a time — use something like 7:30 PM`;
    await setSetting('book_report_time', t);
    return `✓ the daily book report is now at ${clock(t)} ET (one a day; one already sent today isn't repeated)`;
  }
  if (name === 'BOOK_ADD') {
    const parts = String(arg || '').split('|').map((x) => x.trim()); const title = parts[0]; const nextFlag = parts.some((p, i) => i > 0 && /^next$/i.test(p));
    const author = parts.slice(1).find((p) => p && !/^next$/i.test(p)) || 'author not given';
    if (!title || keyOf(title).length < 2) return 'give the title: [BOOK_ADD: title | author]';
    const s = await load(); const k = keyOf(title);
    const doneHit = s.done.find((b) => keyOf(b.title) === k); if (doneHit) return `not added — "${doneHit.title}" already got its report on ${doneHit.day}; books are never repeated`;
    const skipHit = s.skipped.find((b) => keyOf(b.title) === k);
    if (skipHit) s.skipped = s.skipped.filter((b) => b !== skipHit);   // he asked for it again: skipped is not done
    const inList = s.list.find((b) => keyOf(b.title) === k);
    if (inList && !nextFlag && !skipHit) return `"${inList.title}" is already on the list`;
    s.list = s.list.filter((b) => keyOf(b.title) !== k);
    const book = { title, author: inList && author === 'author not given' ? inList.author : author };
    if (nextFlag) s.list.unshift(book); else s.list.push(book);
    await save(s);
    return `✓ added "${book.title}" (${book.author}) ${nextFlag ? 'as the very next report' : 'at the end of the list'}`;
  }
  if (name === 'BOOK_SKIP') {
    const s = await load(); const r = find(upcoming(s), arg);
    if (r.many) return `which one? ${r.many.slice(0, 5).map((b) => b.title).join(' | ')} — say the title more fully; nothing skipped`;
    if (!r.book) return `no book on the up-next list matches "${arg}" — nothing skipped`;
    s.skipped.push({ title: r.book.title, author: r.book.author, day: dayET(now) });
    if (s.pending && keyOf(s.pending.book.title) === keyOf(r.book.title)) s.pending = null;
    await save(s);
    return `✓ skipped "${r.book.title}" — it won't come up again unless you add it back`;
  }
  if (name === 'BOOK_REPORT') {
    if (!enabled()) return 'book reports are off (BOOK_REPORTS=off)';
    const next = /^\s*next\s*$/i.test(String(arg || ''));
    const s0 = await load(); const rec = s0.days[dayET(now)] || {};
    if (rec.sent && !next) return `today's report ("${rec.sent}") already went out; say "next book" ([BOOK_REPORT: next]) for another`;
    const r = await runReport({ now, force: true, next });
    if (r.sent) return `✓ "${r.sent}" report sent to him on her bot and saved to Drive; don't paste or repeat it`;
    if (r.failed) return `did NOT go out: ${r.failed}. Say so plainly.`;
    return `did not run: ${r.skipped}`;
  }
  return '';
}

const BOOK_TOOLS = ` YOUR DAILY BOOK REPORT — runs itself on your own bot at 7:30 PM ET (default): one detailed report on one book a day (thesis, chapter / law by law with how to apply each, principles, examples, what to ignore, how it applies to him and his businesses), researched on the web, never invented quotes, saved to Drive as "Book Report — <title>". He doesn't read books; this is how he gets them. A book is never repeated. Never recite a report you didn't just send.
 - [BOOKS] — the reading list: what's done, skipped and up next.
 - [BOOK_ADD: title | author] (add | next to make it the very next one) / [BOOK_SKIP: title] — only on his own message.
 - [BOOK_REPORT] — send today's report now ([BOOK_REPORT: next] for one more after today's). Only on his own message; it takes a few minutes.
 - [BOOK_REPORT_TIME: 8 PM] — change the daily time, only when he asks.`;
const ARA_LINE = ' - [BOOKS] — S.T.E.P.H.A.N.I.E.\'s daily book-report list (done, skipped, up next). [BOOK_REPORT_TIME: 8 PM] changes the time, only when he asks.';

module.exports = { BOOK_VOICE, SEED, keyOf, upcoming, unsourcedQuotes, stripUnsourcedQuotes, problem, SYSTEM, runReport, tick, tag, BOOK_TAGS, ARA_CAN, BOOK_TOOLS, ARA_LINE, enabled, DEFAULT_TIME, _setDeps: (x) => { deps = x; } };
