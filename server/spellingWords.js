// S.T.E.P.H.A.N.I.E.'s spelling word (owner, 2026-12-05: "one word per day, 3rd grade
// level to start, sent with each quiz set so he can study it and spell it back").
// One word per ET day, the same word on every set that day (and its reminders), a
// new one the next day, never a word already given: `used` is kept in
// app_settings.steph_spelling until the list runs out, then the list starts over and
// the receipt says so. Pure code, no AI. node server/scripts/test-spelling-word.js
const { getSetting, setSetting } = require('./syncStore');

const TZ = 'America/New_York';
const dayET = (ms) => new Intl.DateTimeFormat('en-CA', { timeZone: TZ }).format(new Date(ms));

// 3rd-grade list (common grade-3 spelling words, no proper nouns, all lowercase).
const WORDS = ('about above across address after again against almost along already always animal another answer around balance beautiful because before behind believe between bicycle bridge brother brought busy butter camera careful caught century certain chicken children circle clothes colony country couple cousin covered crayon crowd daughter decide different dinner doctor double dragon during early earth enough every example family favorite february field flower forest friend garden gather ghost giant great ground guess happen heavy history holiday honest hospital hundred idea island jungle kitchen knife knock laugh library lightning listen machine magic marry measure minute mirror mountain mystery neighbor nickel notice number ocean office orange paper parent people picture piece planet pocket popcorn potato pretty promise puppy question quiet rabbit remember river school science second secret shadow sister special spider story strange street student summer surprise swimming teacher thought through together tomorrow toward treasure uncle until usually valley vegetable village visit voice watch weather whale whisper window winter wonder worry would write yellow young').split(' ');

// 5th-grade list (owner, 2026-12-07: "5th-grade words"): the level is app_settings.steph_spelling_level, default 5;
// 3 gives the older list back. Words already given (`used`) are never repeated across levels.
const WORDS5 = ('accommodate accomplish accurate acquire advertise agriculture ancient appreciate argument atmosphere audience available awkward beginning boundary calendar campaign capital category cemetery ceremony challenge character chemical climate column committee community compare complete conclusion conscience consider continent convenient courage criticize curiosity customer decision definite democracy dependent describe determine develop dictionary disappear discipline discover disease distance economy education effort electricity element embarrass emergency emphasize encourage energy environment equipment especially establish evidence exaggerate excellent exercise experience experiment explanation extreme familiar fascinate financial foreign fortunate frequent generation government grammar guarantee harass height hospitality humorous immediately important independent individual influence information instrument intelligent interrupt invitation jealous judgment knowledge language leisure liberty license literature lightning maintain marvelous mathematics medicine memorize mischievous necessary neighborhood nuisance obstacle occasion opportunity original parallel particular permanent persuade physical pollution possess potential prejudice pressure privilege probably pronounce publicly receipt recognize recommend reference relevant religion responsible restaurant rhythm sacrifice schedule scissors secretary separate sergeant signature similar sincere souvenir stomach strength succeed suggest symbol technology temperature temporary thorough tragedy unique vacuum vehicle vengeance volunteer weird wilderness').split(' ');
const level = async () => { const n = Number(process.env.STEPH_SPELLING_LEVEL || await getSetting('steph_spelling_level', '5').catch(() => '5')); return n <= 3 ? 3 : 5; };
const listFor = (lv) => (lv === 3 ? WORDS : WORDS5);

async function load() {
  const raw = await getSetting('steph_spelling', '{}');
  try { return JSON.parse(raw) || {}; } catch { return {}; }
}

// Today's word, choosing (and recording) a new one the first time it's asked today.
async function wordForToday(now = new Date(), rand = Math.random) {
  const day = dayET(now.getTime());
  const s = await load();
  const lv = await level();
  // Today's word stands unless the level was raised after it was picked and it isn't on that list (2026-12-07 12:57 PM:
  // "after", a 3rd-grade word, stayed locked in after he asked for 5th grade).
  if (s.day === day && s.word && listFor(lv).includes(s.word)) return { word: s.word, day, fresh: false };
  let used = Array.isArray(s.used) ? s.used : [];
  let restarted = false;
  let pool = listFor(lv).filter((w) => !used.includes(w));
  if (!pool.length) { used = []; pool = listFor(lv).slice(); restarted = true; }
  const word = pool[Math.floor(rand() * pool.length)];
  await setSetting('steph_spelling', JSON.stringify({ day, word, used: [...used, word], restarted: restarted || undefined }));
  return { word, day, fresh: true, restarted };
}

// "Unlock it and start a fifth grade word" / "give me a new word" / "a different word", his own words, done by the code
// (2026-12-07: she invented "dialectic", not a 5th-grade word, with nothing behind it). Questions, negations,
// conditionals, quotes and reports of what he said never change it. Returns the note for her prompt, '' when it isn't a request.
const WORD_ASK = /\b(?:new|different|another|next|other|fifth[- ]?grade|5th[- ]?grade|change|switch|swap|replace|unlock|reroll|re-?pick|pick|start|give me|get me)\b[^.!?\n]{0,40}\bwords?\b/i;
const WORD_ASK2 = /\bwords?\b[^.!?\n]{0,25}\b(?:new|different|changed?|unlock(?:ed)?|swapped|replaced)\b/i;
function wordIntent(text) {
  const raw = String(text || '').trim();
  if (!raw || raw.length > 400 || /^\[/.test(raw)) return false;
  for (const x of raw.replace(/["“”][^"“”]*["“”]/g, ' ').split(/(?<=[.!?\n])\s+/)) {
    const t = x.trim();
    if (!t || !(WORD_ASK.test(t) || WORD_ASK2.test(t))) continue;
    if (/\?\s*$/.test(t) && !/^(?:can|could|will|would) you\b/i.test(t) && !/\bplease\b/i.test(t)) continue;
    if (/\b(?:don'?t|do not|never|not|no need|without|stop|if|when|unless|should|did|didn'?t|said|says|told|why|how|what|which|who|is|isn'?t|was)\b/i.test(t) && !/^(?:can|could|will|would) you\b/i.test(t) && !/^(?:please\s+)?(?:hey\s+\w+,?\s+)?(?:unlock|change|switch|swap|replace|start|give|get|pick|new|another)/i.test(t)) continue;
    if (!/\b(?:spell|spelling|word|words)\b/i.test(t)) continue;
    return true;
  }
  return false;
}
async function applyWordIntent(asked, now = new Date()) {
  if (!wordIntent(asked)) return '';
  const day = dayET(now.getTime());
  const s = await load();
  const used = Array.isArray(s.used) ? s.used : [];
  const lv = await level();
  let pool = listFor(lv).filter((w) => !used.includes(w));
  if (!pool.length) pool = listFor(lv).slice();
  const word = pool[Math.floor(Math.random() * pool.length)];
  await setSetting('steph_spelling', JSON.stringify({ day, word, used: [...used, word] }));
  return `[SPELLING WORD CHANGED BY THE CODE just now because he asked: today's word is now "${word}" (${lv}th-grade level; it goes out with the next drill set). This is done, no tag needed. Tell him the word, and that it's from the ${lv}th-grade list. Never make up a word yourself.]`;
}

// The line added under the questions.
function wordLine(word) {
  return word ? `\n\n📝 **Spelling word of the day: ${word}.** Study it, then spell it back to me, letter by letter.` : '';
}

// For her prompt: today's word and how to handle his spelling it back.
async function spellingBlock(now = new Date()) {
  const s = await load();
  if (!s.word || s.day !== dayET(now.getTime())) {
    // No word picked yet today (the first set of the day picks it): she still knows the feature exists, so a request
    // for spelling words gets a real answer, never a "can't" and never a word she made up (the code picks it).
    return `[SPELLING WORD OF THE DAY: this IS built. Every multiplication drill set carries one 5th-grade spelling word, one new word per day, never repeated; the CODE picks it (never invent one). Today's hasn't gone out yet: it comes with the next drill set. If he asks for spelling words or says the drill should include one, tell him plainly that it does, starting with the next set; when he spells it back, check it letter by letter. Words already given: ${(s.used || []).length}.]`;
  }
  return `[SPELLING WORD OF THE DAY: "${s.word}" (5th-grade level; it goes out with every drill set today). When he spells it back, check it letter by letter against "${s.word}", tell him if it's right, and if it's wrong show him where it slipped and a way to remember it. Never give a different word today; tomorrow's comes with the first set. Words already given: ${(s.used || []).length}.]`;
}

module.exports = { wordIntent, applyWordIntent, WORDS5, level, WORDS, wordForToday, wordLine, spellingBlock, dayET };
