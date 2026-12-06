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

async function load() {
  const raw = await getSetting('steph_spelling', '{}');
  try { return JSON.parse(raw) || {}; } catch { return {}; }
}

// Today's word, choosing (and recording) a new one the first time it's asked today.
async function wordForToday(now = new Date(), rand = Math.random) {
  const day = dayET(now.getTime());
  const s = await load();
  if (s.day === day && s.word) return { word: s.word, day, fresh: false };
  let used = Array.isArray(s.used) ? s.used : [];
  let restarted = false;
  let pool = WORDS.filter((w) => !used.includes(w));
  if (!pool.length) { used = []; pool = WORDS.slice(); restarted = true; }
  const word = pool[Math.floor(rand() * pool.length)];
  await setSetting('steph_spelling', JSON.stringify({ day, word, used: [...used, word], restarted: restarted || undefined }));
  return { word, day, fresh: true, restarted };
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
    return `[SPELLING WORD OF THE DAY: this IS built. Every multiplication drill set carries one 3rd-grade spelling word, one new word per day, never repeated; the CODE picks it (never invent one). Today's hasn't gone out yet: it comes with the next drill set. If he asks for spelling words or says the drill should include one, tell him plainly that it does, starting with the next set; when he spells it back, check it letter by letter. Also: "spell <word>" from him is a plain command about that word, spelled letter by letter at once, no clarifying question. Words already given: ${(s.used || []).length}.]`;
  }
  return `[SPELLING WORD OF THE DAY: "${s.word}" (3rd-grade level; it goes out with every drill set today). When he spells it back, check it letter by letter against "${s.word}", tell him if it's right, and if it's wrong show him where it slipped and a way to remember it. Never give a different word today; tomorrow's comes with the first set. That is the ONLY word of the day: never offer another word as a stand-in, and if you ever gave a different one earlier, say plainly that it was not the word of the day. SEPARATELY, when he says "spell <word>" / "how do you spell <word>", that is a plain command about a word he met: spell exactly that word letter by letter right away, with no clarifying question and no mention of the drill word. Words already given: ${(s.used || []).length}.]`;
}

module.exports = { WORDS, wordForToday, wordLine, spellingBlock, dayET };
