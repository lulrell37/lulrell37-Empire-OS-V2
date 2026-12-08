// S.C.R.I.B.E.'s source of truth about Mr. Burrus's life: the Drive note
// "Mr. Burrus — Real Story (S.C.R.I.B.E. Source)" (his interview, word for word; each section
// ends with KEY FACTS FOR S.C.R.I.B.E.). Read live (cached a few minutes). It is the ONLY source
// of personal facts in the Monday scripts and in S.C.R.I.B.E.'s turns. `inventedHistory` is the
// code check: a script that states a past year, a "first check", money he made, and so on that
// the note doesn't hold is rejected (one rewrite round in scribeMonday.js). Pure code, no AI.
const NOTE = 'Mr. Burrus — Real Story (S.C.R.I.B.E. Source)';
const TTL_MS = 5 * 60 * 1000;
const CAP = 100000;
let cache = null; // { at, text }

const NO_INVENTING = `NEVER INVENT HIS LIFE. Any personal story, timeline, year or date range about his past, win, check, income figure, job, employer or event that is not in the real story note is FORBIDDEN, however good it would sound. Where a script needs a personal beat the note doesn't cover, use what the note does say or leave that beat out. A script with no personal story at all is fine.`;
const TONE = `TONE (his standing rule): nothing soft or generic. When writing in his voice, lean toward Andrew Tate's hard, direct, uncompromising content style: blunt, certain, no hedging, no apologies. Take the style only: no copying Tate and none of his phrasing. It stays HIS words and his faith, and the target is always the viewer's excuses.`;

// The note, live. Throws when it can't be read (the caller says why and goes on with no personal beats).
async function load({ force = false } = {}) {
  if (!force && cache && Date.now() - cache.at < TTL_MS) return cache.text;
  const { readDriveNote } = require('./google');
  const n = await readDriveNote(NOTE, { cap: CAP });
  if (!n) throw new Error(`the note "${NOTE}" wasn't found in Drive (or Google isn't linked)`);
  const text = String(n.text || '').trim();
  if (text.length < 40) throw new Error(`the note "${NOTE}" is empty`);
  if (/\[brief truncated at \d+ chars\]/.test(text)) throw new Error(`the note "${NOTE}" was cut short while reading`);
  cache = { at: Date.now(), text };
  return text;
}
function resetCache() { cache = null; }

// The KEY FACTS FOR S.C.R.I.B.E. part of each section; the whole note if it has none marked.
function keyFacts(text) {
  const t = String(text || '');
  const re = /^[ \t#*_>-]*KEY FACTS FOR S\.?C\.?R\.?I\.?B\.?E\.?[^\n]*$/gim;
  const marks = [...t.matchAll(re)];
  if (!marks.length) return t.trim();
  const heads = /^[ \t#*_>-]*(?:SECTION|PART|CHAPTER)\b[^\n]*$|^={3,}[^\n]*$/gim;
  const out = [];
  for (const m of marks) {
    const start = m.index;
    heads.lastIndex = start + m[0].length;
    const next = heads.exec(t);
    const end = next && marks.every((o) => o.index !== next.index) ? next.index : t.length;
    out.push(t.slice(start, end).trim());
  }
  return out.join('\n\n');
}

function blockFor(text, { full = false } = {}) {
  const body = full ? String(text).trim() : keyFacts(text);
  return `REAL STORY (his interview, from Drive: "${NOTE}"). This is the ONLY source of facts about his life.\n${body}\n\n${NO_INVENTING}\n\n${TONE}`;
}
const missingBlock = (why) => `REAL STORY: the note couldn't be read (${why}). Write NO personal-story beats about his life: no past, no timeline, no wins, no checks, no income. Use ideas, faith and the viewer's excuses instead.\n\n${NO_INVENTING}\n\n${TONE}`;

// For S.C.R.I.B.E.'s Telegram turns and relays: the key facts, cached.
async function block() {
  try { return blockFor(await load()); } catch (e) {
    console.error(`monday scripts failed: real story note: ${e.message}`);
    return missingBlock(e.message);
  }
}

const norm = (s) => String(s || '').toLowerCase().replace(/[’‘]/g, "'").replace(/[“”]/g, '"').replace(/\s+/g, ' ');
const has = (note, frag) => norm(note).includes(norm(frag));

const YEAR = '(?:19[5-9]\\d|20[0-3]\\d)';
const CTX_YEAR = new RegExp(`(?:\\b(?:in|since|from|until|till|during|around|by|of|year|back in)\\s+|[-–—]\\s*|\\bto\\s+)(${YEAR})\\b(?!\\s*(?:push|pull|sit|rep|calor|word|meter|mile|step|dollar|pound|lb|people|view|follower|like|sub))`, 'gi');
const RANGE = new RegExp(`\\b(${YEAR})\\s*(?:-|–|—|to|through|until)\\s*(${YEAR}|present|now|today)\\b`, 'gi');
const FIRSTS = /\bfirst\s+(?:(?:small|real|big|huge|major|actual|proper)\s+)?(?:win|check|cheque|paycheck|sale|client|customer|dollar|payout|commission|thousand|million|\$\d[\d,.]*\s?[kmKM]?|job|business|company|deal)\b/gi;
const MONEY_WORDS = /\b(?:made|earn(?:ed|ing|s)?|making|grossed|cleared|revenue|income|salary|profit|payout|paycheck|commission|sold|per month|a month|\/mo|a year|per year|a week|net(?:ted)?)\b/i;
const DOLLAR = /\$\s?\d[\d,]*(?:\.\d+)?\s?(?:[kKmM]\b|thousand|million)?/g;
const LIFE_EVENTS = [
  [/\bI\s+(?:got|was|am)\s+(?:fired|laid off|let go)\b/i, /\b(?:fired|laid off|let go)\b/i],
  [/\bI\s+quit\s+(?:my|the)\b/i, /\bquit\b/i],
  [/\bI\s+dropped out\b/i, /\bdropped out\b/i],
  [/\bI\s+(?:went|was)\s+(?:broke|bankrupt|homeless)\b/i, /\b(?:broke|bankrupt|homeless)\b/i],
  [/\bI\s+lost everything\b/i, /\blost everything\b/i],
  [/\bI\s+(?:worked|was working)\s+(?:at|for)\s+[A-Z]/, /\bworked\b/i],
  [/\bI\s+(?:started|founded|launched|built)\s+my\s+(?:first|own)\b/i, /\b(?:started|founded|launched|built)\b/i],
];
const YEARS_OF = /\b(\d{1,2}|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|fifteen|twenty)\s+years?\s+(?:ago|of\b|straight|in a row|later)/gi;
const AGE = /\b(?:when I was|at the age of|at age|at)\s+(\d{1,2})(?:\s+years? old)?\b(?=[^.]*\b(?:I|my)\b)|\bat\s+(\d{1,2})\s+years? old\b/gi;

// Does this script invent his past? Returns { ok: true } or { why, found: [...] }. Pure.
// `note` is the real story note text; empty note = nothing is "in the note".
function inventedHistory(body, note = '') {
  // Placeholder beats and the structure lines aren't story claims; quoted scripture isn't his history.
  const text = String(body || '')
    .replace(/\(your story here:[^)]*\)/gi, ' ')
    .replace(/^\s*(?:AREA|TYPE)\s*:.*$/gim, ' ')
    .replace(/\b(?:(?:[1-3]\s)?[A-Z][a-z]+(?:\s+of\s+[A-Z][a-z]+)?)\s+\d{1,3}:\d{1,3}(?:[-–]\d{1,3})?/g, ' '); // John 3:16
  const found = [];
  const add = (kind, frag) => { if (!found.some((f) => f.frag === frag)) found.push({ kind, frag }); };
  const sentences = text.split(/(?<=[.!?\n])\s+/);

  for (const m of text.matchAll(RANGE)) if (!has(note, m[1]) || !has(note, m[2])) add('years', m[0].trim());
  for (const m of text.matchAll(CTX_YEAR)) {
    const y = Number(m[1]);
    if (y >= new Date().getFullYear()) continue; // this year or a goal, not his past
    if (!has(note, m[1])) add('year', `${m[0].trim()}`);
  }
  for (const m of text.matchAll(FIRSTS)) if (!has(note, m[0])) add('first', m[0]);
  for (const s of sentences) {
    if (!MONEY_WORDS.test(s)) continue;
    for (const d of s.match(DOLLAR) || []) if (!has(note, d.replace(/\s+/g, '')) && !has(note, d)) add('money', `${d.trim()} (${s.trim().slice(0, 60)})`);
  }
  for (const [re, inNote] of LIFE_EVENTS) { const m = text.match(re); if (m && !inNote.test(note)) add('event', m[0]); }
  for (const m of text.matchAll(YEARS_OF)) if (!has(note, m[0].replace(/\s+(?:ago|of|straight|in a row|later)\b.*$/i, '')) ) add('span', m[0]);
  for (const m of text.matchAll(AGE)) { const n = m[1] || m[2]; if (!new RegExp(`\\b${n}\\b`).test(note)) add('age', m[0]); }

  if (!found.length) return { ok: true };
  return { why: `invents his past (${found.slice(0, 4).map((f) => `"${f.frag}"`).join(', ')}) — not in the real story note`, found };
}

module.exports = { NOTE, NO_INVENTING, TONE, load, resetCache, keyFacts, blockFor, missingBlock, block, inventedHistory };
