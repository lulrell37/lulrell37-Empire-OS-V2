// What Mr. Burrus actually said, for the gates that act only on his own words (WORKER_SHIP, the no-tap
// REDEPLOY, JOB_CANCEL, AWAY / BACK). Worker #204 (2026-12-04): those gates ran a bare regex over the
// whole `asked` string, so
//   * a message that is a Telegram reply began with `[HE IS REPLYING TO YOUR MESSAGE …: "…Say push to
//     ship worker #5…"]` — the quoted BOT text satisfied "push|ship|merge" and "cancel all";
//   * "don't push yet", "did you push it?", "what's waiting to push?" and "don't cancel that" passed;
//   * bot-sent turns other than the two the gates knew ([A HAND-OFF…], a worker's question, the group
//     frame) and pasted documents counted as his words.
// `own()` returns only his words ('' for anything that isn't his); `says()` is a sentence-level verb check
// that skips questions, negations and conditionals. Pure code, no AI. node server/scripts/test-owner-words.js
const BOT = /^\s*\[(SENT ON YOUR OWN|The server restarted|A HAND-OFF|IN THE EMPIRE GROUP CHAT|ONE OF YOUR OWN WORKERS|YOU SENT THIS TO|REDEPLOY|WAKE|OUT OF BAND|A\.R\.A\. FOUND)/i;
const REPLY = /^\s*\[HE IS REPLYING TO [\s\S]*?not whatever came in after it\.\]\s*/;
const LOOKUP = /\n*\[NOT Mr\. Burrus's words[\s\S]*$/;
const MAX = 1500; // a pasted document is not an order

function own(text) {
  let t = String(text || '');
  if (BOT.test(t)) return '';
  t = t.replace(REPLY, '').replace(LOOKUP, '').trim();
  if (!t || t.length > MAX || BOT.test(t)) return '';
  return t;
}

// A sentence that holds him back or asks about it rather than orders it.
const HEDGE = /\b(don'?t|do not|dont|never|not (yet|now|till|until)|no need|hold (off|on)|wait|until|unless|before|if|whether|should|did|didn'?t|have|has|had|is|are|was|were|why|what|which|who|how|when|where|waiting)\b/i;
// "can you push it" / "please push" is still an order even as a question.
const POLITE = /^(?:(?:ok(?:ay)?|hey|yo|so|and|now|then|jarvis|j\.a\.r\.v\.i\.s\.?|ara|a\.r\.a\.?|[a-z.]+,)\s+)*(?:(?:can|could|will|would) you\b|please\b|go ahead\b|let'?s\b|just\b)/i;

function says(text, verb) {
  const t = own(text);
  if (!t) return false;
  const re = verb instanceof RegExp ? new RegExp(verb.source, verb.flags.replace('g', '')) : new RegExp(`\\b(?:${verb})\\b`, 'i');
  for (const raw of t.split(/(?<=[.!?])\s+|\n+/)) {
    const s = raw.trim();
    if (!s || !re.test(s)) continue;
    const q = /\?\s*$/.test(s);
    if (POLITE.test(s) && !/\b(don'?t|do not|dont|never|not)\b/i.test(s)) return true;
    if (q) continue;
    if (HEDGE.test(s.replace(/^(and|so|ok(?:ay)?|now|then)\s+/i, ''))) continue;
    return true;
  }
  return false;
}

module.exports = { own, says, BOT, MAX };
