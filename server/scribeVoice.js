// S.C.R.I.B.E.'s learned voice profile: how Mr. Burrus really talks, built from the word
// transcripts R.O.G.U.E.'s [STYLE_LEARN] already makes of his own reels (no extra downloads or
// Instagram requests). Saved in app_settings.scribe_voice_learned; injected next to the static
// SCRIBE_VOICE (server/personas.js) in his Telegram turns, relays and the Monday scripts.
const { getSetting, setSetting } = require('./syncStore');

const KEY = 'scribe_voice_learned';
const MIN_WORDS = 12;            // a reel with fewer spoken words is music / b-roll, skipped for voice
const PER_REEL_CHARS = 3500;     // one reel's transcript in the prompt
const TOTAL_CHARS = 40000;

const wordCount = (t) => (String(t || '').match(/[A-Za-z']+/g) || []).length;
const hasSpeech = (t) => wordCount(t) >= MIN_WORDS;

async function read() {
  try { const r = await getSetting(KEY, ''); const v = typeof r === 'string' ? (r ? JSON.parse(r) : null) : r; return v && v.summary ? v : null; } catch { return null; }
}

// transcripts: [{ url, text }] -> { summary, from, at, used, total } or null (nothing with speech).
async function build(transcripts) {
  const list = (transcripts || []).filter((t) => t && hasSpeech(t.text));
  if (!list.length) return null;
  const { claudeText } = require('./llm');
  const per = Math.max(600, Math.min(PER_REEL_CHARS, Math.floor(TOTAL_CHARS / list.length)));
  const sys = 'You are S.C.R.I.B.E., the Empire\'s script writer. Below are word-for-word transcripts of Mr. Burrus talking in his own videos. Build a VOICE profile so you can write scripts that sound exactly like him. Cover: how he opens and hooks, phrasing, sentence length and rhythm, words and phrases he leans on, how he builds and lands a point, how he closes, and the overall tone. Describe the PATTERNS (do not just list lines), then give 6-10 short real example lines quoted EXACTLY from the transcripts. Only what the transcripts show; where they differ, go with the majority. Plain text, under 450 words, no JSON.';
  const body = list.map((t, i) => `VIDEO ${i + 1} of ${list.length}:\n${String(t.text).slice(0, per)}`).join('\n\n');
  const raw = await claudeText(sys, body, { maxTokens: 1400 });
  const summary = String(raw || '').trim().slice(0, 4000);
  if (!summary) throw new Error('empty voice profile');
  return { summary, from: list.map((t) => t.url), at: Date.now(), used: list.length };
}

async function save(p) { await setSetting(KEY, JSON.stringify({ summary: p.summary, from: p.from, at: p.at })); }

// Prompt text, appended after the static SCRIBE_VOICE; '' when nothing learned yet.
async function block() {
  const v = await read();
  if (!v) return '';
  return `WHAT HIS REAL VIDEOS SOUND LIKE (learned ${new Date(v.at).toISOString().slice(0, 10)} from ${(v.from || []).length} of his own reels; the static voice above is the base, this is the measured detail; match the patterns, never recycle his lines):\n${v.summary}`;
}

async function tag() {
  const v = await read();
  if (!v) return 'No voice profile has been built yet. Tell him exactly that, in one plain sentence: nothing has been learned or pulled yet, and you are NOT building it now. It is built only when R.O.G.U.E. runs [STYLE_LEARN] on his own reels (S.C.R.I.B.E. reads those transcripts), which he has to ask R.O.G.U.E. for (A.R.A. can pass it on). Do not emit [STYLE_LEARN] yourself, do not relay to start it unless he asks, and never say it was done, pulled or built. Until then the static voice in your prompt is all there is.';
  return `S.C.R.I.B.E.'s learned voice profile (built ${new Date(v.at).toISOString().slice(0, 10)} from ${(v.from || []).length} reels):\n${v.summary}\n\nFrom: ${(v.from || []).join(', ')}`;
}

const VOICE_TOOLS = ' - [VOICE_PROFILE] — shows S.C.R.I.B.E.\'s learned profile of how he talks in his own videos (patterns and exact example lines), built from the transcripts [STYLE_LEARN] makes of his reels.';

module.exports = { KEY, MIN_WORDS, hasSpeech, wordCount, read, build, save, block, tag, VOICE_TOOLS };
