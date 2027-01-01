// Every message a persona bot sends him comes with a voice note (owner, 2026-12-07 7:50 AM ET:
// "everything that a persona sends needs to have speech with it. I don't know why I'm getting
// things and it's just text"). Voice used to be wired per sender, so any sender nobody wired
// (check-ins, drill sets, R.O.G.U.E.'s results, store alerts…) came as text only. Now it is the
// default at the bot level (`sendMessage` in server/telegram.js calls `plan` / `speak` / `later`):
// the voice note goes out in THAT bot's persona voice (voiceNote: A.R.A. through her script pass,
// J.A.R.V.I.S. and S.E.L.E.N.E. flat), then the text.
//
// Never twice: a bot that already sent a voice note to that chat in the last minute (turn replies,
// the morning brief, pass-offs, worker reports, trade alerts…) or whose voice just failed doesn't
// voice the text that follows. Never holds the text up: the voice has a timeout and a failure
// sends the text with a one-line note why and logs `persona voice failed: …` for the sentinel.
// Alerts (`voiceAfter: true`: loud.tellAra, the sentinel) are short notifications and go as text
// only (below). The text-first / voice-after path stays for a `voiceAfter` send that is also
// `asked` or a `report`; with the sentinel already reporting ElevenLabs out, no voice is tried
// (except A.R.A.'s: she goes out on her backup voice).
// Silent by design: boards (edited in place, `tg('sendMessage')` direct), Confirm cards
// (`reply_markup`, read out by their own card path), media, and any call with `voice: false`.
// Off: env PERSONA_VOICE_ALL=off or the spoken switch `voice_all`.
//
// Short notifications are text only (owner's build list, agreed 2026-12-11/12: "short notifications
// go back to text with no voice"; this overrides the 2026-12-07 rule for them). `shortNotification`
// is the one place that decides, used here and by A.R.A.'s pass-offs (sendFromAra in talonAlerts.js):
//   never short (keeps its voice): anything he asked for (`asked`), a report (`report`: the 9 PM
//     recap, book reports, briefs), and a turn's own messages (`log: false`);
//   always short (text only, any length): alerts (`alert`: trade opened / closed / add-on / limit
//     placed or ended / rejected / lost, watch pings, stop fixes, re-entry and retest watches,
//     day nudges) and `voiceAfter` alerts (loud.tellAra, the sentinel);
//   otherwise: a message A.R.A.'s bot sends on her own (her bot is the desk-alert channel) is short
//     when its written text is under SHORT_NOTIFY_CHARS (400); other personas' own messages
//     (check-ins, drill sets, questions to him) are conversation, not notifications, and keep voice.
const { cleanSpoken } = require('./spokenText');

const PAIR_MS = 60e3;            // a voice note this recent to the same chat already covers the text
const FAIL_MS = 120e3;           // after a failed voice, don't make the next text wait through another failure
const TIMEOUT_OVERRIDE = Number(process.env.PERSONA_VOICE_TIMEOUT_MS) || 0;
const CHUNK_CHARS = 3800;        // personaVoice's ttsChunks size: each further piece is another ElevenLabs call
// What the inner voice call may legitimately take per chunk: personaVoice.js's ElevenLabs fetch
// (AbortSignal.timeout(60000)) times the attempts primaryOgg makes (2). test-voice-everything.js
// reads those two numbers out of personaVoice.js and fails if they drift from these.
const ELEVEN_FETCH_MS = 60e3;
const ELEVEN_ATTEMPTS = 2;
const WORST_CHUNK_MS = ELEVEN_FETCH_MS * ELEVEN_ATTEMPTS;
const BACKUP_CHUNK_MS = 60e3;    // A.R.A.: time left for her backup voice (one OpenAI call a piece) after ElevenLabs hung to the end
const MARGIN_MS = 10e3;          // encode + upload slack on top of the worst case
const MAX_CHARS = 3500;          // a very long message is voiced to here, then "the rest is in the text"
const ELEVEN_CACHE_MS = 60e3;
const SHORT_NOTIFY_CHARS = 400;  // A.R.A.'s own messages under this many written characters are text only

const voiced = new Map();        // `${persona}|${chat}` -> last voice note sent
const failed = new Map();        // persona -> last failure
const pending = new Set();       // text-first voices still running (tests await idle())

const envOff = () => /^(off|0|false|no)$/i.test(String(process.env.PERSONA_VOICE_ALL || ''));
const key = (persona, chat) => `${persona}|${chat}`;
const markVoiced = (persona, chat) => voiced.set(key(persona, chat), Date.now());
const markFailed = (persona) => failed.set(persona, Date.now());
const recentlyVoiced = (persona, chat) => Date.now() - (voiced.get(key(persona, chat)) || 0) < PAIR_MS;
const recentlyFailed = (persona) => Date.now() - (failed.get(persona) || 0) < FAIL_MS;
const reset = () => { voiced.clear(); failed.clear(); elevenAt = 0; };

async function switchOn() {
  if (envOff()) return false;
  try { return await require('./switches').isOn('voice_all'); } catch { return true; }
}

let elevenAt = 0, elevenOutNow = false;
async function elevenOut() {
  if (Date.now() - elevenAt < ELEVEN_CACHE_MS) return elevenOutNow;
  try { elevenOutNow = (await require('./sentinel').status()).some((x) => x.key === 'elevenlabs' && /out of characters|no ELEVENLABS_API_KEY/.test(x.msg || '')); }
  catch { elevenOutNow = false; }
  elevenAt = Date.now();
  return elevenOutNow;
}

// What he'd hear: no URLs, paths, ids, code, command tags or emoji; "A → B" read as "A to B".
function spokenText(text, max = MAX_CHARS) {
  let t = String(text || '')
    .replace(/\[[A-Z][A-Z0-9_]{2,}(?:\s*:[^\]]*)?\]/g, ' ')            // UPPERCASE command tags
    .replace(/<\/?[a-z][^>]*>/gi, ' ')                                // stray HTML tags (not "5 < 6 and 7 > 3")
    .replace(/\s*[→➜➡]\s*/g, ' to ')
    .replace(/[\p{Extended_Pictographic}️‍]/gu, ' ');
  t = cleanSpoken(t);
  t = require('./voiceCues').speakNames(t);
  if (t.length > max) {
    const head = t.slice(0, max);
    const cut = Math.max(head.lastIndexOf('. '), head.lastIndexOf('! '), head.lastIndexOf('? '));
    t = (cut > max / 2 ? head.slice(0, cut + 1) : head.replace(/\s+\S*$/, '.')) + ' The rest is in the written message.';
  }
  return t;
}

// The outer watchdog must never be shorter than what it waits on. Worst case = every chunk
// uses all its attempts at the full fetch timeout; A.R.A.'s Grok script pass runs first.
// PERSONA_VOICE_TIMEOUT_MS, when set, is an explicit override of the whole budget (tests, ops).
const limitFor = (spoken, persona) => {
  if (TIMEOUT_OVERRIDE) return TIMEOUT_OVERRIDE;
  const chunks = Math.max(1, Math.ceil(String(spoken).length / CHUNK_CHARS));
  return chunks * WORST_CHUNK_MS + MARGIN_MS + (persona === 'ara' ? 20e3 + chunks * BACKUP_CHUNK_MS : 0);
};

// Short notification -> text only. See the rule at the top of this file.
const writtenLength = (text) => String(text || '').replace(/\*\*|__/g, '').replace(/\s+/g, ' ').trim().length;
function shortNotification(persona, text, o = {}) {
  if (o.voice === true || o.asked || o.report || o.log === false) return false;
  if (o.alert || o.voiceAfter) return true;
  if (persona !== 'ara') return false;
  return writtenLength(text) < SHORT_NOTIFY_CHARS;
}

// Decide whether this send gets a voice. null = stays as it is (text only).
async function plan(persona, chat, text, o = {}) {
  if (o.voice === false || o.reply_markup || o.noVoice) return null;
  const raw = String(text || '');
  if (!raw.trim() || /^\s*🎙/.test(raw) || raw.includes("🔇 voice note didn't go through")) return null;
  if (shortNotification(persona, raw, o)) return null;              // short notifications are text only
  if (recentlyVoiced(persona, chat) || recentlyFailed(persona)) return null;
  markVoiced(persona, chat);                                       // claim it now: two sends at once don't both speak
  const give = () => { voiced.delete(key(persona, chat)); return null; };
  if (!(await switchOn())) return give();
  // fullVoice: read the whole text, never "the rest is in the written message" (S.T.E.P.H.A.N.I.E.'s
  // book report, owner 2026-12-11/12); personaVoice's ttsChunks voices it in pieces joined into one note.
  const max = o.fullVoice ? Infinity : MAX_CHARS;
  const spoken = o.spoken != null ? spokenText(o.spoken, max) : spokenText(raw, max);
  if (spoken.replace(/[^a-z0-9]/gi, '').length < 4) return give();  // nothing a voice could say
  if (persona !== 'ara' && await elevenOut()) return give();       // the sentinel already told him; A.R.A. speaks on her backup voice (owner, 2027-01-01)
  const named = /→\s*A\.R\.A\.|^\W*(?:[A-Z]\.){3,}[A-Z.]*\s*(?:→|—|-|:)/.test(raw);
  return { spoken, after: !!o.voiceAfter, relay: persona === 'ara' && named };
}

// Make the voice. Resolves { ogg } or { error }; never throws and never outlasts its timeout.
async function synth(persona, p) {
  let timer;
  try {
    const job = require('./personaVoice').voiceNote(persona, p.spoken, { scripted: persona !== 'ara', relay: p.relay });
    job.catch(() => {});
    const r = await Promise.race([job, new Promise((_, rej) => { timer = setTimeout(() => rej(new Error(`timed out after ${Math.round(limitFor(p.spoken, persona) / 1000)}s`)), limitFor(p.spoken, persona)); })]);
    if (r && r.ogg) return { ogg: r.ogg };
    return { error: (r && r.error) || 'no audio came back' };
  } catch (e) { return { error: e.message }; }
  finally { clearTimeout(timer); }
}

// Voice first: the caller sends the voice note when ogg is set; `note` is the one line to put
// under the text when it didn't work.
async function speak(persona, p) {
  const r = await synth(persona, p);
  if (r.ogg) return { ogg: r.ogg };
  markFailed(persona);
  console.error(`persona voice failed: ${persona}: ${String(r.error).slice(0, 200)}`);
  return { note: `🔇 voice note didn't go through — ${String(r.error).slice(0, 160)}` };
}

// Text first: the voice follows the already-sent text, off the caller's path. Never throws.
function later(persona, chat, p, sendVoice) {
  const job = (async () => {
    const r = await synth(persona, p);
    if (!r.ogg) { markFailed(persona); console.error(`persona voice failed: ${persona}: ${String(r.error).slice(0, 200)}`); return; }
    await sendVoice(r.ogg);
  })().catch((e) => console.error(`persona voice failed: ${persona}: ${e.message}`)).finally(() => pending.delete(job));
  pending.add(job);
  return job;
}
const idle = () => Promise.all([...pending]);

module.exports = { shortNotification, SHORT_NOTIFY_CHARS, plan, speak, later, idle, markVoiced, markFailed, spokenText, recentlyVoiced, switchOn, reset, PAIR_MS, limitFor, WORST_CHUNK_MS, ELEVEN_FETCH_MS, ELEVEN_ATTEMPTS };
