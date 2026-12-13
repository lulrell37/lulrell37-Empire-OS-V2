// S.T.E.P.H.A.N.I.E.'s idea cards (owner, 2026-12-13: "I kind of do want Stephanie to just send me short
// card. So like key ideas. Just random stuff… sporadically throughout the day"). About 5 a day on HER bot at
// random ET times inside a window (default 9 AM-9 PM), picked fresh each day with at least 60 min between cards.
// A card = one key idea from one book (2-3 lines), the title and author, and one line on how it applies to him
// or his businesses. Ideas come from her saved book reports (app_settings.book_reports done list + the Drive
// note "Book Report — <title>") and from books she hasn't covered (bookReports.SEED / her up-next list).
// Never a repeat (app_settings.idea_cards.used), paraphrase only (a quote needs "(source: …)", the same rule as
// bookReports.unsourcedQuotes). Each card goes out with her voice (voiceAll, default) and is appended to the
// Drive note "Idea Stash — S.T.E.P.H.A.N.I.E.". AWAY / HOLD skip a slot without using up an idea. Each slot is
// claimed in cron_claims (`idea_cards|<day>|<slot>|<try>`) so it runs once across processes and restarts.
// Settings app_settings.idea_cards.settings { count 5, from '09:00', to '21:00' }; tags [IDEA_CARDS] /
// [IDEA_CARDS_SET: count=N; from=9am; to=9pm] (his own words only); on/off is the spoken switch idea_cards.
// IDEA_CARDS=off stops it. Failures log `idea cards failed: why` (the sentinel sees repeats). Her book
// reports, course, drill and spelling words are untouched. node server/scripts/test-idea-cards.js
const { getSetting, setSetting } = require('./syncStore');

const TZ = 'America/New_York';
const KEY = 'idea_cards';
const STASH = 'Idea Stash — S.T.E.P.H.A.N.I.E.';
const GAP = 60;                 // minutes between cards, at least
const LATE = 45;                // a slot is sent at most 45 min after it opens, then it's missed
const MAX_TRIES = 3;            // tries per slot
const DEFAULTS = { count: 5, from: '09:00', to: '21:00' };
const MAX_COUNT = 12;
const KEEP_USED = 3000;         // ideas remembered (never repeated); oldest dropped only past this
const KEEP_DAYS = 30;
const RUN_STALE_MS = 10 * 60000;

const enabled = () => process.env.IDEA_CARDS !== 'off';
const dayET = (now = new Date()) => new Intl.DateTimeFormat('en-CA', { timeZone: TZ }).format(now);
const fmt = (now, o) => new Intl.DateTimeFormat('en-US', { timeZone: TZ, ...o }).format(now);
const minutesET = (now = new Date()) => (parseInt(fmt(now, { hour: '2-digit', hour12: false }), 10) % 24) * 60 + parseInt(fmt(now, { minute: '2-digit' }), 10);
const toMin = (hhmm) => { const [h, m] = String(hhmm).split(':').map(Number); return h * 60 + m; };
const hhmm = (m) => `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
const clock = (m) => { const h = Math.floor(m / 60) % 24; return `${((h + 11) % 12) + 1}:${String(m % 60).padStart(2, '0')} ${h < 12 ? 'AM' : 'PM'}`; };
const br = () => require('./bookReports');
const ownWords = (asked) => { const t = String(asked || '').replace(/^\[HE IS REPLYING TO[^\]]*\]\s*/, '').trim(); return !!t && !/^\[(SENT ON YOUR OWN|The server restarted|YOU SENT THIS|IN THE EMPIRE GROUP|A HAND-OFF)/i.test(t); };

let deps = null;
const D = () => deps || {
  send: async (text) => {
    const tg = require('./telegram'); const bot = tg.botFor('stephanie');
    if (!bot || !bot.isConfigured()) throw new Error("S.T.E.P.H.A.N.I.E.'s Telegram bot isn't set up (TELEGRAM_BOT_TOKEN_STEPHANIE)");
    await bot.sendMessage(tg.OWNER_ID, text, {});   // default: her voice note first, then the text (voiceAll)
  },
  generate: (system, prompt, { web } = {}) => require('./llm').claudeText(system, prompt, { maxTokens: 900, source: 'stephanie: idea card', ...(web ? { tools: [{ type: 'web_search_20250305', name: 'web_search', max_uses: 3 }] } : {}) }),
  readReport: async (title) => { const n = await require('./google').readDriveNote(`Book Report — ${title}`, { cap: 30000 }); return n && n.text ? n.text : ''; },
  stashFind: async () => {
    const f = await require('./google').driveFindByName(STASH);
    const norm = (x) => String(x || '').replace(/\.(md|txt)$/i, '').trim().toLowerCase();
    return f && norm(f.name) === norm(STASH) ? f : null;   // never append to a look-alike note
  },
  stashRead: (file) => require('./google').driveRawText(file),
  stashWrite: (file, content) => require('./google').driveUpdate({ fileId: file.id, content }),
  stashCreate: (content) => require('./google').saveDriveNote(STASH, content),
  businesses: async () => (await require('./syncStore').syncedRows('business_targets').catch(() => [])).map((b) => b.business).filter(Boolean),
  profile: () => require('./ownerProfile').profileBlock('stephanie').catch(() => ''),
  away: () => require('./away').isAway('stephanie'),          // AWAY and condition HOLDs both
  claim: (name, at) => require('./cronClaims').claimSlot(name, at),
  voiceBusy: async () => { const va = require('./voiceAll'); return va.recentlyVoiced('stephanie', require('./telegram').OWNER_ID); },
  tell: (k, t) => require('./loud').tellAra(k, t),
  random: Math.random,
  now: () => new Date(),
};

// ---- state -------------------------------------------------------------------------------------
async function load() {
  let s = {};
  try { const raw = await getSetting(KEY, ''); s = raw ? (typeof raw === 'string' ? JSON.parse(raw) : raw) : {}; } catch (e) { throw new Error(`state unreadable: ${e.message}`); }
  if (!s || typeof s !== 'object' || Array.isArray(s)) s = {};
  s.settings = { ...DEFAULTS, ...(s.settings && typeof s.settings === 'object' ? s.settings : {}) };
  s.used = Array.isArray(s.used) ? s.used : [];
  s.days = s.days && typeof s.days === 'object' ? s.days : {};
  s.stashQueue = Array.isArray(s.stashQueue) ? s.stashQueue : [];
  return s;
}
const save = (s) => {
  const days = {}; for (const k of Object.keys(s.days).sort().slice(-KEEP_DAYS)) days[k] = s.days[k];
  return setSetting(KEY, JSON.stringify({ ...s, used: s.used.slice(-KEEP_USED), days }));
};

// ---- the random schedule -----------------------------------------------------------------------
// `count` times in [from, to] (minutes), each at least GAP apart, uniformly spread: draw count points in the
// slack the gaps leave, sort, then add i*GAP. Fewer fit → as many as fit (never closer than GAP).
function planTimes(count, from, to, rnd = Math.random) {
  if (!(to >= from)) return [];
  const fit = Math.floor((to - from) / GAP) + 1;
  const n = Math.max(0, Math.min(count, fit));
  if (!n) return [];
  const slack = (to - from) - (n - 1) * GAP;
  const pts = Array.from({ length: n }, () => Math.floor(rnd() * (slack + 1))).sort((a, b) => a - b);
  return pts.map((p, i) => from + p + i * GAP);
}
// Today's plan: made on the first tick of the day (or when the settings change), only for what's left of the
// window and leaving a full GAP after the last card that went out.
function planDay(s, day, nowM, rnd) {
  const rec = s.days[day] || (s.days[day] = { slots: [] });
  rec.slots = Array.isArray(rec.slots) ? rec.slots : [];
  // Kept: history (sent / missed) and any slot already being tried (a card may be on its way right now).
  const inFlight = (x) => !x.sent && !x.missed && ((x.tries || 0) > 0 || x.sending);
  const kept = rec.slots.filter((x) => x.sent || x.missed || inFlight(x));
  const busyM = kept.filter((x) => x.sent || inFlight(x)).map((x) => (x.sent ? (x.sentM ?? x.t) : Math.max(x.t, nowM)));
  const from = Math.max(toMin(s.settings.from), nowM + 1, busyM.length ? Math.max(...busyM) + GAP : -Infinity);
  const left = Math.max(0, s.settings.count - kept.filter((x) => x.sent || inFlight(x)).length);
  const times = planTimes(left, from, toMin(s.settings.to), rnd);
  const base = rec.slots.reduce((m, x) => Math.max(m, x.i + 1), 0);   // new slots get new ids (new claim keys)
  rec.slots = [...kept, ...times.map((t, k) => ({ i: base + k, t, tries: 0 }))];
  rec.planned = true;
  return rec;
}

// ---- picking an idea ---------------------------------------------------------------------------
const words = (t) => new Set(String(t || '').toLowerCase().replace(/[^a-z0-9 ]+/g, ' ').split(/\s+/).filter((w) => w.length > 3));
function similar(a, b) {
  const A = words(a), B = words(b); if (!A.size || !B.size) return 0;
  let n = 0; for (const w of A) if (B.has(w)) n++;
  return n / Math.min(A.size, B.size);
}
// The same idea (same book, wording close enough) counts as a repeat.
function isRepeat(used, card) {
  const k = br().keyOf(card.title);
  return used.some((u) => u.book === k && (similar(u.idea, card.idea) >= 0.6 || String(u.idea).trim().toLowerCase() === String(card.idea).trim().toLowerCase()));
}

// Books to draw from: the ones she already reported on (their Drive notes are the source) and the ones she
// hasn't (seed list + her up-next list). The book with the fewest ideas used so far goes first; ties random.
async function candidates(s, rnd) {
  let rep = { list: [], done: [] };
  try { const raw = await getSetting('book_reports', ''); rep = raw ? (typeof raw === 'string' ? JSON.parse(raw) : raw) : rep; } catch {}
  const all = []; const seen = new Set();
  const add = (b, covered) => { const k = br().keyOf(b && b.title); if (!k || seen.has(k)) return; seen.add(k); all.push({ title: b.title, author: b.author || 'author not given', covered }); };
  for (const b of Array.isArray(rep.done) ? rep.done : []) add(b, true);
  const skipped = new Set((Array.isArray(rep.skipped) ? rep.skipped : []).map((b) => br().keyOf(b.title)));
  for (const b of [...(Array.isArray(rep.list) ? rep.list : []), ...br().SEED]) if (!skipped.has(br().keyOf(b.title))) add(b, false);
  const n = (b) => s.used.filter((u) => u.book === br().keyOf(b.title)).length;
  return all.map((b) => ({ ...b, n: n(b), r: rnd() })).sort((a, b) => a.n - b.n || a.r - b.r);
}

const SYSTEM = `You are S.T.E.P.H.A.N.I.E., Mr. Burrus's teacher. You send him short key-idea cards from books, a few a day, like flash cards. Plain words, direct, no filler, no flattery.
Give ONE key idea from the book you are told, one he has NOT been given before (the used ideas are listed). Work only from the book report you are given, or from what you found with web search and reliably know about the book. Never invent anything.
PARAPHRASE ONLY. Never put words in quotation marks unless you saw them in a source, and then end the quote with (source: where).
Reply with ONLY this JSON, nothing else:
{"idea": "the key idea in 2-3 short sentences", "apply": "ONE sentence on how it applies to Mr. Burrus or one of his businesses, specific and practical"}`;

const cleanText = (t) => String(t || '').replace(/\[[A-Z_]{3,}[^\]]*\]/g, '').replace(/\*\*/g, '').replace(/\s+/g, ' ').trim();
function parseCard(raw) {
  const m = String(raw || '').match(/\{[\s\S]*\}/); if (!m) return null;
  let j; try { j = JSON.parse(m[0]); } catch { return null; }
  const idea = cleanText(j.idea), apply = cleanText(j.apply);
  if (idea.length < 30 || idea.length > 700 || apply.length < 15 || apply.length > 400) return null;
  return { idea, apply };
}
// A quote with no "(source: …)" keeps its words without the quote marks (it reads as the paraphrase it is).
const safeQuotes = (t) => (br().unsourcedQuotes(t).length ? br().stripUnsourcedQuotes(t) : t);

async function makeCard(s, rnd) {
  const books = await candidates(s, rnd);
  if (!books.length) throw new Error('no books to draw ideas from');
  const [biz, profile] = await Promise.all([D().businesses().catch(() => []), D().profile().catch(() => '')]);
  const about = `His businesses: ${(biz.length ? biz : ['Empire Digital (websites for local businesses)', 'Blessed Visionary Clothing', 'Noir Zodiac Co.']).join('; ')}; plus his content and trading.${profile ? `\n${String(profile).slice(0, 3000)}` : ''}`;
  const errs = [];
  for (const book of books.slice(0, 3)) {                    // a book that won't give a fresh idea → the next one
    let source = '';
    if (book.covered) source = await D().readReport(book.title).catch((e) => { errs.push(`report note: ${e.message}`); return ''; });
    const usedHere = s.used.filter((u) => u.book === br().keyOf(book.title)).slice(-40).map((u) => `- ${u.idea}`).join('\n');
    let feedback = '';
    for (let a = 0; a < 2; a++) {
      const prompt = `Book: "${book.title}" by ${book.author}.\n${source ? `YOUR BOOK REPORT ON IT (your source):\n${source.slice(0, 20000)}\n` : 'You have not reported on this book yet: research it with web search first.\n'}IDEAS ALREADY GIVEN FROM THIS BOOK (never repeat or reword one):\n${usedHere || '(none yet)'}\n\nABOUT MR. BURRUS:\n${about}\n${feedback}`;
      let raw;
      try { raw = await D().generate(SYSTEM, prompt, { web: !source }); } catch (e) { errs.push(e.message); break; }
      const c = parseCard(raw);
      if (!c) { feedback = '\nYour last reply was not the JSON asked for. Reply with only the JSON.'; errs.push('unreadable reply'); continue; }
      const card = { title: book.title, author: book.author, idea: safeQuotes(c.idea), apply: safeQuotes(c.apply) };
      if (isRepeat(s.used, card)) { feedback = `\nThat idea was already given ("${c.idea.slice(0, 160)}"). Pick a DIFFERENT key idea.`; errs.push('repeat'); continue; }
      return card;
    }
  }
  throw new Error(`no fresh idea came back (${[...new Set(errs)].slice(0, 3).join('; ') || 'no reason given'})`);
}

const cardText = (c) => `💡 Key idea — ${c.title} (${c.author})\n\n${c.idea}\n\nFor you: ${c.apply}`;
const stashEntry = (c, day) => `${day} — ${c.title} (${c.author})\n${c.idea}\nFor you: ${c.apply}`;

// Every state change re-reads the saved state first and changes only its own part, so a settings change
// ([IDEA_CARDS_SET]) made while a card is being written is never overwritten by the tick's older copy.
async function update(fn) { const s = await load(); const r = fn(s); await save(s); return r; }
const slotOf = (s, day, i) => ((s.days[day] || {}).slots || []).find((x) => x.i === i);

// Append queued cards to the Drive note; on failure they wait in stashQueue (never lost, never doubled: only the
// entries that were written are taken off). A failing Drive is retried every STASH_RETRY_MS, or with a new card.
const STASH_RETRY_MS = 30 * 60000;
const MAX_QUEUE = 300;
async function flushStash(s0, { force = false, now = Date.now() } = {}) {
  const s = s0 || await load();
  const batch = s.stashQueue.slice();
  if (!batch.length) return { ok: true };
  if (!force && s.stashFailAt && now - s.stashFailAt < STASH_RETRY_MS) return { ok: false, error: 'waiting to retry' };
  try {
    const add = batch.join('\n\n');
    const file = await D().stashFind();
    if (file) { const cur = String(await D().stashRead(file) || '').replace(/\s+$/, ''); await D().stashWrite(file, cur ? `${cur}\n\n${add}` : add); }
    else await D().stashCreate(`${STASH}\nKey-idea cards S.T.E.P.H.A.N.I.E. sent, newest at the bottom.\n\n${add}`);
    const drop = (q) => { const left = q.slice(); for (const e of batch) { const k = left.indexOf(e); if (k >= 0) left.splice(k, 1); } return left; };
    s.stashQueue = drop(s.stashQueue); s.stashFailAt = 0;
    if (!s0) await update((f) => { f.stashQueue = drop(f.stashQueue); f.stashFailAt = 0; });
    return { ok: true };
  } catch (e) {
    console.error(`idea cards failed: drive stash: ${e.message}`);
    s.stashFailAt = now;
    if (!s0) await update((f) => { f.stashFailAt = now; });
    return { ok: false, error: e.message };
  }
}

// ---- the tick ----------------------------------------------------------------------------------
// Ticks at :00 and :30 are left to the drill (and the book report / theory of the day), so a card never lands
// on top of another of her voice notes; a card is never sent within a minute of her last voice note either.
const crowded = (nowM) => nowM % 30 === 0;
let busy = false;
async function tick({ now = D().now() } = {}) {
  if (!enabled()) return { skipped: 'off' };
  if (busy) return { skipped: 'busy' };
  busy = true;
  try {
    const day = dayET(now), nowM = minutesET(now), t = now.getTime(), rnd = D().random;
    let s = await load();
    if (s.stashQueue.length) { await flushStash(null, { now: t }); s = await load(); }
    if (!s.days[day] || !s.days[day].planned) s = await update((f) => { if (!f.days[day] || !f.days[day].planned) planDay(f, day, nowM, rnd); return f; });
    const fresh = s.running && t - s.running < RUN_STALE_MS;
    if (fresh) return { skipped: 'busy' };
    // A card whose send started but never finished (the server stopped mid-send) may well have reached him:
    // it is counted as sent, never sent again (an idea is never repeated).
    const cutDay = Object.keys(s.days).find((d) => (s.days[d].slots || []).some((x) => x.sending && !x.sent));
    const cut = cutDay && s.days[cutDay].slots.find((x) => x.sending && !x.sent);
    if (cut) {
      await update((f) => {
        const x = slotOf(f, cutDay, cut.i); if (!x || x.sent) return;
        const card = f.pending && f.pending.card;
        x.sent = true; x.sentM = x.sentM ?? x.t; x.sending = false; x.uncertain = true; x.book = card ? card.title : x.book;
        if (card && !isRepeat(f.used, card)) { f.used.push({ book: br().keyOf(card.title), title: card.title, idea: card.idea, day: cutDay }); f.stashQueue.push(stashEntry(card, cutDay)); }
        f.pending = null; f.running = null;
      });
      console.error(`idea cards failed: a card's send was cut off by a restart; counted as sent so it is never repeated`);
      await flushStash(null, { now: t });
      s = await load();
    }
    const rec = s.days[day];
    const sent = rec.slots.filter((x) => x.sent);
    const lastSent = sent.length ? Math.max(...sent.map((x) => x.sentM ?? x.t)) : -Infinity;
    let due = null; const lapse = [];
    for (const x of rec.slots) {
      if (x.sent || x.missed) continue;
      const open = Math.max(x.t, lastSent + GAP);
      if (nowM >= open + LATE || (x.tries || 0) >= MAX_TRIES) { lapse.push(x.i); continue; }
      if (nowM >= open && !due) due = x;
    }
    if (lapse.length) await update((f) => { for (const i of lapse) { const x = slotOf(f, day, i); if (x && !x.sent && !x.missed) x.missed = (x.tries || 0) >= MAX_TRIES ? 'failed' : x.away ? 'he was away' : 'late'; } });
    if (!due) return { skipped: 'not due' };
    if (await D().away().catch(() => false)) {                                    // the slot waits (or lapses); no idea used
      if (!due.away) await update((f) => { const x = slotOf(f, day, due.i); if (x) x.away = true; });
      return { skipped: 'away' };
    }
    if (crowded(nowM) || (await D().voiceBusy().catch(() => false))) return { skipped: 'waiting for a quiet minute' };
    // Claim this try of the slot (a retry is a new claim), across processes and restarts.
    const tries = await update((f) => { const x = slotOf(f, day, due.i); if (!x || x.sent || x.missed) return 0; x.tries = (x.tries || 0) + 1; return x.tries; });
    if (!tries) return { skipped: 'not due' };
    if (!(await D().claim(`${KEY}|${day}|${due.i}|${tries}`, Date.parse(`${day}T12:00:00Z`)))) return { skipped: 'claimed elsewhere' };
    await update((f) => { f.running = t; });
    const fail = async (e) => {
      console.error(`idea cards failed: ${e.message}`);
      const gaveUp = await update((f) => { f.running = null; const x = slotOf(f, day, due.i); if (!x) return false; x.sending = false; if (tries >= MAX_TRIES) { x.missed = 'failed'; return true; } return false; });
      if (gaveUp) D().tell('idea-cards-failed', `idea cards failed: S.T.E.P.H.A.N.I.E.'s ${clock(due.t)} card gave up after ${MAX_TRIES} tries — ${e.message}`).catch(() => {});
      return { failed: e.message };
    };
    let card = s.pending && s.pending.day === day ? s.pending.card : null;   // written but not sent: send it, don't rewrite
    if (!card) {
      try { card = await makeCard(await load(), rnd); } catch (e) { return fail(e); }
      await update((f) => { f.pending = { day, card }; });
    }
    await update((f) => { const x = slotOf(f, day, due.i); if (x) x.sending = true; });
    try { await D().send(cardText(card)); } catch (e) { return fail(e); }
    await update((f) => {
      const x = slotOf(f, day, due.i); if (x) { x.sent = true; x.sentM = nowM; x.book = card.title; x.sending = false; }
      f.used.push({ book: br().keyOf(card.title), title: card.title, idea: card.idea, day });
      f.pending = null; f.running = null;
      f.stashQueue.push(stashEntry(card, day));
      if (f.stashQueue.length > MAX_QUEUE) { console.error(`idea cards failed: drive stash: ${f.stashQueue.length - MAX_QUEUE} oldest cards dropped from the Drive queue (Drive has been failing)`); f.stashQueue = f.stashQueue.slice(-MAX_QUEUE); }
    });
    const st = await flushStash(null, { force: true, now: t });
    return { sent: card.title, stash: st.ok };
  } finally { busy = false; }
}

// ---- settings and tags -------------------------------------------------------------------------
function parseSet(arg) {
  const out = {}; const errs = [];
  for (const part of String(arg || '').split(/[;,]/)) {
    const m = part.match(/^\s*(count|from|to|start|end|cards?)\s*[=:]\s*(.+?)\s*$/i); if (!m) { if (part.trim()) errs.push(`didn't understand "${part.trim()}"`); continue; }
    const k = m[1].toLowerCase(), v = m[2];
    if (/^(count|cards?)$/.test(k)) { const n = parseInt(v, 10); if (!(n >= 1 && n <= MAX_COUNT)) errs.push(`count must be 1-${MAX_COUNT}`); else out.count = n; }
    else { const t = require('./havenCheckup').parseTime(v); if (!t) errs.push(`couldn't read "${v}" as a time`); else out[k === 'start' ? 'from' : k === 'end' ? 'to' : k] = t; }
  }
  return { out, errs };
}

async function statusText({ now = D().now() } = {}) {
  const s = await load(); const day = dayET(now);
  let on = true; try { on = await require('./switches').isOn('idea_cards'); } catch {}
  const rec = s.days[day];
  const today = rec && rec.planned ? rec.slots.map((x) => `${clock(x.t)} ${x.sent ? `sent (${x.book})` : x.missed ? `missed (${x.missed})` : 'coming'}`).join('; ') : 'not planned yet (planned on the first check of the day)';
  return `Idea cards: ${!enabled() ? 'OFF (IDEA_CARDS=off)' : on ? 'ON' : 'OFF (switched off; [SWITCH_ON: idea cards] turns them back on)'} — ${s.settings.count} a day at random times between ${clock(toMin(s.settings.from))} and ${clock(toMin(s.settings.to))} ET, at least ${GAP} min apart, each saved to the Drive note "${STASH}". Today: ${today}. Ideas given so far: ${s.used.length} (never repeated).${s.stashQueue.length ? ` ${s.stashQueue.length} card(s) still waiting to be added to the Drive note.` : ''}`;
}

const IDEA_TAGS = new Set(['IDEA_CARDS', 'IDEA_CARDS_SET']);
const ARA_CAN = new Set(['IDEA_CARDS']);
async function tag(name, arg, { asked = '', now = D().now() } = {}) {
  if (name === 'IDEA_CARDS') return statusText({ now });
  if (name !== 'IDEA_CARDS_SET') return '';
  if (!ownWords(asked)) return 'not changed — only on his own message';
  const { out, errs } = parseSet(arg);
  if (errs.length) return `not changed: ${errs.join('; ')}. Use [IDEA_CARDS_SET: count=5; from=9am; to=9pm]`;
  if (!Object.keys(out).length) return 'not changed: say what to change, e.g. [IDEA_CARDS_SET: count=4; from=10am; to=8pm]';
  const s = await load(); const next = { ...s.settings, ...out };
  const span = toMin(next.to) - toMin(next.from);
  if (span <= 0) return `not changed: the window must start before it ends (${clock(toMin(next.from))} to ${clock(toMin(next.to))})`;
  if ((next.count - 1) * GAP > span) return `not changed: ${next.count} cards at least ${GAP} min apart don't fit between ${clock(toMin(next.from))} and ${clock(toMin(next.to))} (at most ${Math.floor(span / GAP) + 1})`;
  s.settings = next;
  planDay(s, dayET(now), minutesET(now), D().random);       // today's open slots re-picked; sent ones stay
  await save(s);
  const left = s.days[dayET(now)].slots.filter((x) => !x.sent && !x.missed).length;
  return `✓ idea cards: ${next.count} a day between ${clock(toMin(next.from))} and ${clock(toMin(next.to))} ET; ${left} more today`;
}

const IDEA_TOOLS = ` YOUR IDEA CARDS — run themselves on your own bot: about 5 a day at random times (default 9 AM-9 PM ET, an hour apart at least), each one key idea from a book in 2-3 lines plus how it applies to him, paraphrased, never repeated, saved to the Drive note "${STASH}". Separate from your book report, course and drill (those are unchanged). Never recite a card you didn't just send.
 - [IDEA_CARDS] — status: on or off, today's times, how many ideas given.
 - [IDEA_CARDS_SET: count=5; from=9am; to=9pm] — change how many and the window, only when he asks.
 - On/off: [SWITCH_OFF: idea cards] / [SWITCH_ON: idea cards], only when he asks.`;
const ARA_LINE = ' - [IDEA_CARDS] — S.T.E.P.H.A.N.I.E.\'s key-idea cards: on/off, today\'s times.';

module.exports = { tick, tag, statusText, planTimes, planDay, isRepeat, similar, parseCard, parseSet, cardText, makeCard, candidates, flushStash, IDEA_TAGS, ARA_CAN, IDEA_TOOLS, ARA_LINE, STASH, GAP, DEFAULTS, enabled, _setDeps: (x) => { deps = x; } };
