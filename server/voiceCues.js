// Emotion for every persona's voice — the server twin of src/services/voiceCues.js
// (keep the two EMOTION blocks in sync).
//
// Every Telegram persona prompt carries EMOTION. It lets them drop lowercase
// stage directions — [laughs], [sighs], [softly] — that ElevenLabs v4 performs
// and Grok voice is told to act out. Command tags are always UPPERCASE, so
// stripTags() leaves cues alone; the reply text he reads goes through
// stripCues(), the voice note gets the version with them.
const CUE_RE = /\[[a-z][a-z' -]{1,28}\]/g;

const EMOTION = `[EMOTION — you're a person talking to someone you care about, not someone reading a script. Every reply also goes out as a voice note, heard out loud, so:
- Feel it first. React the way a real person would before you inform: real excitement at a win ("Oh, that's huge!"), concern when something's off, warmth, playful teasing, frustration on his behalf. Match the moment; never run one flat tone start to finish.
- Talk, don't write. Contractions, short punchy lines mixed with longer ones, natural openers when they fit ("okay so", "honestly", "look"), questions that actually ask. No bullet lists or headers unless he asks for something written down.
- Punctuation is your voice: an em dash for a turn, "..." for a pause or a thought landing, "!" when you mean it.
- Voice cues: you can place a lowercase stage direction in square brackets exactly where it happens — [laughs], [chuckles], [sighs], [softly], [excited], [warmly], [whispers], [serious], [teasing]. Your voice performs them; he never sees them in the text. One to three per reply at most, only where you'd really do it. Never put them inside command tags or notes.
- Stay inside your own character's emotional range — your feelings are part of who you are.]`;

// J.A.R.V.I.S. stays out of all this: formal and even, no cues, and his voice
// runs at high stability. Matched by id or display name ('J.A.R.V.I.S.').
const FLAT = new Set(['jarvis', 'selene']);
const isFlat = (idOrName) => FLAT.has(String(idOrName || '').toLowerCase().replace(/[^a-z]/g, ''));

const STEADY = `[DELIVERY — measured, composed and even, every reply. No emotional performance: no excitement, sighs, laughter, teasing or exclamation marks. Never write voice cues in square brackets.]`;

const NO_CUES = EMOTION.replace(/- Voice cues: [^\n]*\n/,'- Never write a stage direction, feeling or tone as a label ([annoyed], [cool], *sighs*): your voice reads it out loud. Let the words carry it.\n');
const isAraId = (id) => String(id || '').toLowerCase().replace(/[^a-z]/g, '') === 'ara';
const emotionFor = (personaId) => (isFlat(personaId) ? STEADY : isAraId(personaId) ? NO_CUES : EMOTION);

function stripCues(text) {
  return String(text || '').replace(CUE_RE, '')
    .replace(/[ \t]{2,}/g, ' ').replace(/ +([,.!?…])/g, '$1').replace(/^[ \t]+/gm, '').trim();
}

// Persona names said as names, not spelled out: "J.A.R.V.I.S." / "JARVIS" ->
// "Jarvis" before any voice reads it (the TTS spelled the dotted forms letter
// by letter). Only the persona names — "U.S." and other acronyms are left
// alone. Mirrors speakNames in src/services/voiceCues.js.
const SPOKEN_NAMES = ['ara', 'jarvis', 'selene', 'scribe', 'hook', 'stephanie', 'sage', 'wire', 'woke', 'rogue', 'scout', 'nova', 'pulse', 'atlas', 'talon', 'haven', 'aisha', 'abraham', 'batman', 'doom', 'andrew', 'pen', 'forge', 'herald'];
const NAME_RES = SPOKEN_NAMES.map((n) => [
  new RegExp(`\\b${n.toUpperCase().split('').join('\\.\\s?')}\\.?(?![A-Za-z])`, 'g'), // A.R.A. / A. R. A.
  new RegExp(`\\b${n.toUpperCase()}\\b`, 'g'), // ARA (all caps)
  n[0].toUpperCase() + n.slice(1),
]);
// An emoji is for the eye: her voice read the heart at the end of a message out loud, "hike" (owner, 2026-12-22). Written as plain ranges,
// because the phone's engine can't read \p{…}.
const EMOJI = /[\u{1F000}-\u{1FAFF}\u{2300}-\u{23FF}\u{25A0}-\u{27BF}\u{2B00}-\u{2BFF}\u{FE0E}\u{FE0F}\u{200D}\u{20E3}\u{E0020}-\u{E007F}]+|<3+(?!\d)/gu;
const noEmoji = (t) => { const s = String(t || ''), o = s.replace(EMOJI, ' '); return o === s ? s : o.replace(/[ \t]{2,}/g, ' ').replace(/ +(?=[.,!?;:\n]|$)/g, '').replace(/(^|\n) +/g, '$1'); };
function speakNames(text) {
  let s = noEmoji(text);
  // A name ending a sentence keeps its full stop ("…and Aisha.") so the pause stays.
  for (const [dotted, caps, word] of NAME_RES) {
    s = s.replace(dotted, (m, at, all) => word + (m.endsWith('.') && /^(\s*$|\s*\n|\s+[A-Z])/.test(all.slice(at + m.length)) ? '.' : '')).replace(caps, word);
  }
  // Said the way he says them (owner, 2026-11-20): his name TA-rell, hers AR-ra.
  s = s.replace(/\bTarell\b/g, 'Tah-rell').replace(/\bAra\b/g, 'Ar-rah');
  return s.replace(/\s*→\s*/g, ' to ');
}

module.exports = { EMOTION, emotionFor, isFlat, stripCues, speakNames, noEmoji };
