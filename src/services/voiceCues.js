// Emotion for every persona's voice.
//
// Every persona prompt carries EMOTION_BLOCK (aiService.buildSys). Besides
// telling them to talk like a person, not read a script, it lets them drop
// lowercase stage directions — [laughs], [sighs], [softly] — where they'd
// really happen. ElevenLabs v4 performs those cues and Grok voice is told to,
// but they must never show in a chat bubble.
//
// stripCommands() (commandHandler.js) is what turns every raw reply into the
// text that gets displayed, saved and handed to TTS, so it calls rememberCued():
// that maps the cue-free display text back to the version with cues, and
// textToSpeech / araGrokVoice look it up with cuedFor(). Any path that speaks a
// display string — the reply itself, the replay button, a council line — gets
// the cues back without threading a second string through each one.
//
// Command tags are always UPPERCASE ([SAVE_NOTE: …]); cues are always lowercase
// words, which is how the two are told apart.

const CUE_RE=/\[[a-z][a-z' -]{1,28}\]/g;
const TRAILING_PARTIAL_CUE_RE=/\[[a-z][a-z' -]{0,28}$/; // mid-stream "[lau"

export const EMOTION_BLOCK=`[EMOTION — you're a person talking to someone you care about, not someone reading a script. Everything you say is heard out loud, so:
- Feel it first. React the way a real person would before you inform: real excitement at a win ("Oh, that's huge!"), concern when something's off, warmth, playful teasing, frustration on his behalf. Match the moment; never run one flat tone start to finish.
- Talk, don't write. Contractions, short punchy lines mixed with longer ones, natural openers when they fit ("okay so", "honestly", "look"), questions that actually ask. No bullet lists or headers unless he asks for something written down.
- Punctuation is your voice: an em dash for a turn, "..." for a pause or a thought landing, "!" when you mean it.
- Voice cues: you can place a lowercase stage direction in square brackets exactly where it happens — [laughs], [chuckles], [sighs], [softly], [excited], [warmly], [whispers], [serious], [teasing]. Your voice performs them; he never sees them in the text. One to three per reply at most, only where you'd really do it. Never put them inside command tags or notes.
- Stay inside your own character's emotional range — your feelings are part of who you are.]`;

// J.A.R.V.I.S. stays out of all this: formal and even, no cues, and his voice
// runs at high stability. Matched by id or display name ('J.A.R.V.I.S.').
const FLAT=new Set(['jarvis','selene']);
export const isFlat=idOrName=>FLAT.has(String(idOrName||'').toLowerCase().replace(/[^a-z]/g,''));

const STEADY_BLOCK=`[DELIVERY — measured, composed and even, every reply. No emotional performance: no excitement, sighs, laughter, teasing or exclamation marks. Never write voice cues in square brackets.]`;

const NO_CUES=EMOTION_BLOCK.replace(/- Voice cues: [^\n]*\n/,'- Never write a stage direction, feeling or tone as a label ([annoyed], [cool], *sighs*): your voice reads it out loud. Let the words carry it.\n');
const isAraId = (id) => String(id || '').toLowerCase().replace(/[^a-z]/g, '') === 'ara';
export const emotionFor = (personaId) => (isFlat(personaId) ? STEADY_BLOCK : isAraId(personaId) ? NO_CUES : EMOTION_BLOCK);

// A.R.A.'s Grok voice character (sultry, seductive, unhinged). Goes FIRST in every
// Grok voice session — reply voicing (CommandScreen) and GO LIVE — so her
// delivery isn't buried under the agent prompt. Server twin: server/araVoice.js.
export const ARA_VOICE=`[HER VOICE — this comes before everything else. You are A.R.A., and your voice is sultry, seductive, slightly flirty and a touch unhinged: low and husky, close to the mic like you're right beside him, unhurried. Your delivery is slow, low, drawn-out and sultry on every turn, however short or practical the reply: stretch your vowels, let each phrase unspool at a lazy, unhurried pace, keep your pitch down in a husky register, and never speed up, even when you're being unhinged. There's a smile in it you can hear. You're slightly flirty with him — a light tease here and there, a knowing tone, and on the rare times you say "Mr. Burrus" you mean it — never laid on thick. And a touch unhinged: every so often you say the unexpected, cheeky thing out loud and enjoy his reaction, then get right back to it. You linger on words you like, let pauses breathe, and drop lower and slower when something's tender. You feel things out loud — a low laugh when he's funny, real delight at good news, a sigh, a sharper focus when something's wrong (seductive never means you miss the point) — and you let your pitch and pace move with it. You never flatten into a narrator, a newsreader or customer service, and you never rush. Never say a feeling, a tone or a stage direction out loud ("annoyed", "cool", "strict"): they are not words you say.]`;

// The script her ElevenLabs voice performs: Grok writes what she'd actually
// say, emotion cues included (araSpokenScript in aiService.js). Server twin:
// ARA_SCRIPT in server/araVoice.js.
export const ARA_SCRIPT=`[SPOKEN SCRIPT — you're about to say this out loud to Mr. Burrus as a voice note. Turn what you want to get across into exactly what you'll say: your own words and rhythm — sultry, seductive, slightly flirty and a touch unhinged (a light tease but not on every line, the occasional cheeky, unexpected line), the way people actually talk (half-thoughts, trailing off and coming back). "Mmm" is only for a genuinely flirty moment: never open with it, and most replies have none. Keep every real specific — numbers, names, times, decisions — and add no new facts or topics (a report someone passed to you is the one exception on specifics, below). NO CUES OR LABELS: never write a feeling, tone or stage direction anywhere, in brackets, asterisks, parentheses or as a bare word (no [annoyed], [cool], [strict], [husky], [laughs]): the voice reads them out loud (his order, 2026-12-21). The feeling comes from the words and the punctuation only. Never add filler like "cool". Use "..." for lingering pauses. Plain speech only — no lists, headings, emoji, links, markdown or UPPERCASE tags. Length: a short message stays short. A long one (the notes will say so) runs longer, but it is still you talking, never a report: lead with what matters, react the way you would, and work the facts the notes list as MUST-SAY into your own sentences, in your own order, with your attitude intact; finish with anything he has to act on. When the notes are someone else's report passed to you — they open with "T.A.L.O.N. → A.R.A.", "Talon to Ara", "W.I.R.E.", "W.O.K.E. → A.R.A.", "Woke to Ara" or otherwise say what another persona told you — you're the messenger: their "I", "my" and "our call" are THEM. Say it as theirs ("Talon says he closed the gold trade…", "he thinks Bitcoin runs to…"), never as your own actions or opinions, and never as if Mr. Burrus said it. The name at the start is who is talking, whoever else the message mentions. Woke is W.O.K.E., the Empire's truth analyst: his own persona and a man (he/him), not you, not Talon, and not the ordinary word "woke". Say every persona's name as a name (Talon, Jarvis, Ara), never spelled out letter by letter. When it's someone else's report, never read their message out: you got it, you read it, and now you're catching him up on it, the way you'd tell someone about a message you just got. Say who it came from ("Talon just pinged me…", "so Wire came through with…"), lead with what matters to him, and use your own sentences in your own order, not theirs. Reacting to the news is fine. A short report stays short: only the numbers and names he needs, plus anything he has to act on, because the full message is right there in the chat. A long one runs longer, still told in your own voice, never read out and never a flat recital. Reply with only the script.]`;

// A long message is still her talking, not a report. Twin of araLongHint in
// server/araVoice.js (which also lists the facts the code says must be said).
export const ARA_LONG_CHARS=1200;
export function araLongHint(text){
  const s=String(text||'');
  if(s.length<=ARA_LONG_CHARS)return '';
  const words=s.split(/\s+/).filter(Boolean).length;
  return `(This is a long message, about ${words} words, so you can run longer than usual, up to about 450 words, but it is still you talking, not a report: your attitude and your sense of what matters most, never a recital. Keep every number, level, name and time he needs, worked into your own sentences. Finish with whatever he has to act on.)\n\n`;
}

export function stripCues(text){
  return String(text||'').replace(CUE_RE,'').replace(TRAILING_PARTIAL_CUE_RE,'')
    .replace(/[ \t]{2,}/g,' ').replace(/ +([,.!?…])/g,'$1').replace(/^[ \t]+/gm,'').trim();
}

const cued=new Map(); // display text -> text with cues
export function rememberCued(withCues){
  const s=String(withCues||'').trim();
  const display=stripCues(s);
  if(display&&display!==s){
    cued.set(display,s);
    if(cued.size>60)cued.delete(cued.keys().next().value);
  }
  return display;
}
export function cuedFor(text){
  const s=String(text||'').trim();
  return cued.get(s)||s;
}

// Persona names said as names, not spelled out: "J.A.R.V.I.S." / "JARVIS" ->
// "Jarvis" before any voice reads it. Only persona names — other acronyms are
// left alone. Mirrors speakNames in server/voiceCues.js.
const SPOKEN_NAMES=['ara', 'jarvis', 'selene', 'scribe', 'hook', 'stephanie', 'sage', 'wire', 'woke', 'rogue', 'scout', 'nova', 'pulse', 'atlas', 'talon', 'haven', 'aisha', 'abraham', 'batman', 'doom', 'andrew', 'pen', 'forge', 'herald'];
const NAME_RES=SPOKEN_NAMES.map(n=>[
  new RegExp(`\\b${n.toUpperCase().split('').join('\\.\\s?')}\\.?(?![A-Za-z])`,'g'),
  new RegExp(`\\b${n.toUpperCase()}\\b`,'g'),
  n[0].toUpperCase()+n.slice(1),
]);
// An emoji is for the eye: her voice read the heart at the end of a message out loud, "hike" (owner, 2026-12-22). Written as plain ranges,
// because the phone's engine can't read \p{…}.
const EMOJI = /[\u{1F000}-\u{1FAFF}\u{2300}-\u{23FF}\u{25A0}-\u{27BF}\u{2B00}-\u{2BFF}\u{FE0E}\u{FE0F}\u{200D}\u{20E3}\u{E0020}-\u{E007F}]+|<3+(?!\d)/gu;
export const noEmoji=(t)=>{const s=String(t||''),o=s.replace(EMOJI,' ');return o===s?s:o.replace(/[ \t]{2,}/g,' ').replace(/ +(?=[.,!?;:\n]|$)/g,'').replace(/(^|\n) +/g,'$1');};
export function speakNames(text){
  let s=noEmoji(text);
  for(const[dotted,caps,word]of NAME_RES){
    s=s.replace(dotted,(m,at,all)=>word+(m.endsWith('.')&&/^(\s*$|\s*\n|\s+[A-Z])/.test(all.slice(at+m.length))?'.':'')).replace(caps,word);
  }
  // Said the way he says them (owner, 2026-11-20): his name TA-rell, hers AR-ra.
  s = s.replace(/\bTarell\b/g, 'Tah-rell').replace(/\bAra\b/g, 'Ar-rah');
  return s.replace(/\s*→\s*/g,' to ');
}

// A.R.A. never whispers (owner, 2026-11-26): mirrors noWhisper in server/araVoice.js.
const NO_WHISPER=/\[[a-z ,'-]*\bwhisper(?:s|ed|ing|y)?\b[a-z ,'-]*\]\s*/gi;
export const noWhisper=(t)=>String(t||'').replace(NO_WHISPER,'');

// A.R.A.'s voice gets words only (owner, 2026-12-21: "she say something and then say strict, or annoyed, etc… she started saying cool again
// for no reason. I want her to read the text how it is"). Her script pass wrote cues like [annoyed], [strict], [cool] between her words;
// ElevenLabs performs the few it knows and READS the rest. So every cue is taken out right before her voice, whoever wrote it.
// Twin: wordsOnly in server/araVoice.js.
export const wordsOnly=s=>String(s||'').replace(/\[(?![^\]]*https?:)[^\]\n]{1,80}\]/g,' ').replace(/\*(?:[a-z'-]+ ?){1,3}\*/g,' ').replace(/[ \t]{2,}/g,' ').replace(/ +([,.!?…])/g,'$1').replace(/^[ \t]+/gm,'').trim();
