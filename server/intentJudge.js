// Mr. Burrus's intent, judged by MEANING (owner's Build Scope, agreed 2026-12-11: "Remove phrase-matching from the last
// eight spots, including T.A.L.O.N.'s on/off switch"). Before this, whether his message was a go, a stop, a start-trading,
// a "turn everything off", a pause of the drill, a push / cancel / redeploy order or a new venture was decided by keyword
// and phrase regexes, which kept missing plain orders ("All four", "Turn T.A.L.O.N. on") and firing on questions,
// quotes and complaints that merely used the words.
//
// Every one of those spots now asks ONE short, cheap model call (Claude Haiku by default, `INTENT_JUDGE_MODEL`) that
// answers with a single label. Code still does what code is sure of: whose words these are (`ownerWords.own`: bot-sent
// turns, relays' wrappers, a reply-to quote and pasted documents are never his order), and what happens on each label.
// When the model can't be reached each caller has its own safe fallback (never switch trading on, never push or start a
// job; a clear stop still stops). Failures log `intent judge failed: <spot>: why` so the sentinel sees them.
// node server/scripts/test-intent-judge.js
const MODEL = () => process.env.INTENT_JUDGE_MODEL || 'claude-haiku-5-5';
const TTL_MS = 60 * 1000; // the same question about the same words within a minute is asked once
const cache = new Map();
let hook = null; // tests: async (system, user, { spot }) => 'YES'

async function ask(system, user, { spot = 'intent', maxTokens = 8, timeoutMs = 20000, model = MODEL() } = {}) {
  if (hook) return hook(system, user, { spot });
  return require('./llm').claudeText(system, [{ role: 'user', content: user }], { maxTokens, model, timeoutMs, source: `intent judge: ${spot}` });
}

// One label out of `labels` (upper case), or `fallback` when the model is unavailable or answers off-list.
async function choose(spot, system, user, labels, { fallback = null, maxTokens = 8 } = {}) {
  const key = `${spot}\n${system}\n${user}`;
  const hit = cache.get(key);
  if (hit && Date.now() - hit.at < TTL_MS) return hit.out;
  try {
    const raw = String(await ask(system, user, { spot, maxTokens }) || '').trim().toUpperCase().replace(/^[^A-Z_]+/, '');
    const out = labels.find((l) => new RegExp(`^${l}(?![A-Z_])`).test(raw));
    if (!out) throw new Error(`answer "${raw.slice(0, 40)}" is not one of ${labels.join('/')}`);
    cache.set(key, { at: Date.now(), out });
    if (cache.size > 500) cache.delete(cache.keys().next().value);
    return out;
  } catch (e) {
    console.error(`intent judge failed: ${spot}: ${e.message}`);
    return fallback;
  }
}

// The part of `asked` that is his own words ('' for a bot-sent turn, a wake-up, a pasted document, empty text).
function his(asked) {
  return require('./ownerWords').own(asked).replace(/^\[[^\]]{0,40}\]\s*/, '').trim(); // a "[Mon 3:00 PM]" stamp in front
}

const COMMON = 'Judge by MEANING, never by keywords. He types fast or uses voice-to-text, so typos and misheard words are normal ("drools" = drills, "Talin" = T.A.L.O.N.) and still count when the meaning is clear. A question about it, a negation ("don\'t … yet"), a conditional ("if … then"), a future or later time, a quote or report of someone else\'s words, a complaint that only mentions it, or pasted text he asks about is NOT an order. A polite order ("can you push it?", "please turn it off") IS an order.';

// Is HIS message (already his own words) an order to do `action` now? YES / NO. Fallback when the model is out: `fallback`
// (a boolean or a function of the text, e.g. the old literal check for a stop).
async function orders(spot, asked, action, { fallback = false, context = '' } = {}) {
  const t = his(asked);
  if (!t) return false;
  const system = `You read ONE message Mr. Burrus sent his AI team and decide whether he is, himself, telling them to ${action} now. ${COMMON}\nAnswer exactly one word: YES or NO.`;
  const user = `${context ? `${context}\n\n` : ''}His message:\n"""${t.slice(0, 1500)}"""\n\nIs he telling them to ${action} now? YES or NO.`;
  const v = await choose(spot, system, user, ['YES', 'NO']);
  if (v) return v === 'YES';
  return typeof fallback === 'function' ? !!fallback(t) : !!fallback;
}

module.exports = { ask, choose, orders, his, COMMON, MODEL, _setAsk: (fn) => { hook = fn; cache.clear(); }, _clear: () => cache.clear() };
