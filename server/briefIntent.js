// A.R.A.'s morning brief on demand, by meaning (owner, 2026-12-04: "give me the brief, give me my brief,
// give me my morning brief. No exact phrasing"). Before this only the exact text "/brief" ran the full
// brief; any other wording was an ordinary turn and she improvised a summary from W.I.R.E.'s news.
//   wants(text)  -> 'yes' | 'no' | 'unsure'  (broad regex fast path, then ONE cheap claudeText yes/no)
//   run()        -> the same full brief as 6 AM (voice note + text), skipping the once-a-day guard and the
//                   morning_brief switch: only the scheduled cron obeys those.
//   tag(...)     -> the [MORNING_BRIEF] tag (A.R.A., J.A.R.V.I.S.; also /shared/tags for the app).
const BRIEF = 'br(?:ie|ei)f(?:ing|s)?';
const NOT_BRIEF_NOUN = '(?!\\s+(?:answer|summary|overview|explanation|description|version|reply|moment|pause|note|history|for|on|about|of|from)\\b)';
const VERB = '(?:give|send|read|run|do|get|pull|play|show|tell|bring|start|make|build|deliver|hit|hear|fire\\s+off|kick\\s+off|gimme)';
const QUAL = '(?:(?:morning|daily|full|whole|complete|usual|regular|entire)\\s+)*';
const R_VERB = new RegExp(`\\b${VERB}\\s+(?:me|us|him)?\\s*(?:over\\s+)?(?:the|my|today'?s|a|that|this)?\\s*${QUAL}${BRIEF}\\b${NOT_BRIEF_NOUN}`, 'i');
const R_WANT = new RegExp(`\\b(?:i\\s+(?:want|need|would\\s+like|'d\\s+like|wanna)|let\\s+me\\s+(?:have|get|hear))\\s+(?:to\\s+(?:hear|get|have|see)\\s+)?(?:the|my)\\s+${QUAL}${BRIEF}\\b${NOT_BRIEF_NOUN}`, 'i');
const R_BRIEF_ME = /\bbr(?:ie|ei)f\s+me\b/i;
const R_WHERE = new RegExp(`\\bwhere(?:'?s|\\s+is|\\s+are)?\\s+(?:the|my)\\s+${QUAL}${BRIEF}\\b`, 'i');
// The bare noun phrase on its own: "my morning brief", "the brief please", "morning brief?".
const R_BARE = new RegExp(`^(?:please\\s+)?(?:(?:the|my)\\s+)?${QUAL}${BRIEF}(?:\\s+(?:please|now|today))?$`, 'i');
const ANY_BRIEF = new RegExp(`\\b${BRIEF}\\b`, 'i');
// Never a request: a negation, a quote, or someone's reported words.
const HARD_NO = /\b(don'?t|do\s+not|dont|never|no\s+more|stop|skip|cancel|without|not|quit)\b|["“”]|\b(told|said|says|asked|asking)\b/i;
// A question about the brief, or a complaint: only the AI can tell if he wants it now.
const QUESTIONISH = /\b(why|what|what'?s|when|how|which|who|did|didn'?t|does|doesn'?t|is|isn'?t|are|aren'?t|was|wasn'?t|has|hasn'?t|haven'?t)\b/i;
const MAX_FAST = 220;

const strip = (t) => String(t || '')
  .replace(/^\[HE IS REPLYING TO[^\]]*\]\s*/i, '')
  .replace(/^(?:\s*(?:hey|hi|hello|yo|ok|okay|alright|so|now|and|also|ara|aura|a\.?r\.?a\.?|please)\b[\s,.!:-]*)+/i, '')
  .replace(/[\s.!?]+$/, '')
  .trim();
const isBotTurn = (t) => /^\[(SENT ON YOUR OWN|The server restarted|A HAND-OFF|IN THE EMPIRE GROUP)/.test(String(t || '').trim());

const INTENT_SYSTEM = `You read ONE message Mr. Burrus typed or said to A.R.A., his chief of staff (voice-to-text, so words may be misheard). Every morning she gives him "the brief" / "my morning brief": his full daily briefing. Decide whether he is ASKING HER TO GIVE / RUN / SEND HIM THAT BRIEFING NOW.
- yes: any wording that asks for it ("give me the brief", "brief me", "can I get my morning brief", "where's my brief", "I didn't get my brief, send it").
- no: a question ABOUT the brief ("what time is the brief?", "why didn't the brief include gold?"), telling her NOT to send it, a quote or report of someone else's words, a different kind of brief (creative brief, project brief, a brief answer, "keep it brief"), a news brief from W.I.R.E., or anything else.
Answer with only JSON: {"intent":"yes"|"no","sure":true|false}. sure=false when you genuinely can't tell.`;

let deps = {};
const d = () => deps;
function _setDeps(x) { deps = x || {}; }

async function intentAI(text) {
  const out = await require('./llm').claudeText(INTENT_SYSTEM, [{ role: 'user', content: String(text).slice(0, 400) }], { maxTokens: 60, timeoutMs: 20000 });
  const m = String(out || '').match(/\{[\s\S]*?\}/);
  if (!m) throw new Error('no JSON in the intent reply');
  const j = JSON.parse(m[0]);
  if (!['yes', 'no'].includes(j.intent)) throw new Error(`bad intent "${j.intent}"`);
  return { intent: j.intent, sure: j.sure !== false };
}

// Sync fast path: 'yes' (plain request), 'no' (clearly not), or null (needs the AI).
function fast(text) {
  const raw = String(text || '').trim();
  if (!raw || raw.length > 1500 || isBotTurn(raw)) return 'no';
  const x = strip(raw);
  if (!x || !ANY_BRIEF.test(x)) return 'no';
  if (x.length > MAX_FAST) return 'no'; // a long message that mentions a brief is not an order for one
  if (HARD_NO.test(x)) return 'no';
  if (R_WHERE.test(x) || R_BARE.test(x)) return 'yes';
  // Wh-words / is / did: a question about it or a complaint. "can you give me…" is still a request.
  const asks = /^(?:can|could|would|will)\s+(?:you|i|we)\b/i.test(x);
  if (!asks && QUESTIONISH.test(x)) return null;
  if (R_VERB.test(x) || R_WANT.test(x) || R_BRIEF_ME.test(x)) return 'yes';
  return null;
}

// 'yes' | 'no' | 'unsure'. His own message only; the AI is asked only when a brief is mentioned and the regex can't settle it.
async function wants(text) {
  const f = fast(text);
  if (f) return f;
  try {
    const r = await (d().intent || intentAI)(strip(text));
    if (r.intent !== 'yes') return 'no';
    return r.sure ? 'yes' : 'unsure';
  } catch (e) {
    console.error(`brief intent failed: ${e.message}`);
    return 'unsure';
  }
}

// The full brief, now. Not gated by the morning_brief switch or the once-a-day guard (those are the cron's).
async function run() {
  const mb = d().morningBrief || require('./morningBrief');
  return mb.runMorningBrief({ force: true });
}

function describe(r) {
  if (r && r.sent) return { ok: true, text: 'MORNING_BRIEF: ✓ the full brief (voice note + every section as text) is already on its way to him from your bot. It IS the answer: reply with ONE short line (e.g. that it is coming through now), never your own summary of it, and never re-read it.' };
  return { ok: false, text: `MORNING_BRIEF: it did NOT go out (${(r && (r.skipped || r.error)) || 'no result'}). Tell him that plainly and the reason; do not summarize a brief of your own.` };
}

const TOOL = ` - [MORNING_BRIEF] — the FULL morning brief, voice note + text, from your bot, same as the 6 AM one. Emit it whenever he asks for the brief in ANY words ("give me the brief", "brief me", "my morning brief", "where's my brief"), even if it was already sent today or the switch is off. NEVER improvise a brief or summary yourself: emit the tag, then reply with one short line. Not for questions about the brief or "don't send it".`;

async function tag(name, arg, { asked = '', persona = 'ara' } = {}) {
  if (!['ara', 'jarvis'].includes(persona)) return 'MORNING_BRIEF: only A.R.A. gives the brief — hand it to her with [RELAY_TO: ara | …].';
  const a = String(asked || '').trim();
  if (!a || isBotTurn(a)) return 'MORNING_BRIEF: refused — the brief goes out on his own message (or the 6 AM schedule), not on a bot-sent turn.';
  try { return describe(await run()).text; }
  catch (e) { console.error(`morning brief failed: on demand: ${e.message}`); return `MORNING_BRIEF failed: ${e.message}. Tell him plainly; do not summarize a brief of your own.`; }
}

// The direct Telegram path (routes/telegram.js): true when this message was a brief request and has been handled.
async function handle(text, { deliver, typing } = {}) {
  if (text !== '/brief' && (await wants(text)) !== 'yes') return false;
  try { if (typing) await typing(); } catch (_) { /* cosmetic */ }
  try {
    const r = await run();
    if (!(r && r.sent)) await deliver(`Couldn't send the brief: ${(r && (r.skipped || r.error)) || 'no result'}`);
  } catch (e) {
    console.error(`morning brief failed: on demand: ${e.message}`);
    await deliver(`Couldn't build the brief: ${e.message}`);
  }
  return true;
}

module.exports = { wants, fast, run, tag, handle, describe, TOOL, strip, isBotTurn, _setDeps };
