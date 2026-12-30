// What Mr. Burrus actually said, for the gates that act only on his own words (WORKER_SHIP, the no-tap
// REDEPLOY, JOB_CANCEL, AWAY / BACK). Worker #204 (2026-12-04): those gates ran a bare regex over the
// whole `asked` string, so
//   * a message that is a Telegram reply began with `[HE IS REPLYING TO YOUR MESSAGE …: "…Say push to
//     ship worker #5…"]` — the quoted BOT text satisfied "push|ship|merge" and "cancel all";
//   * "don't push yet", "did you push it?", "what's waiting to push?" and "don't cancel that" passed;
//   * bot-sent turns other than the two the gates knew ([A HAND-OFF…], a worker's question, the group
//     frame) and pasted documents counted as his words.
// (His standing orders, server/autos.js, run as bot-sent turns; `autos.hisOrder` hands the gates his words there.)
// `own()` returns only his words ('' for anything that isn't his); `says()` is a sentence-level verb check
// that skips questions, negations and conditionals. Pure code, no AI. node server/scripts/test-owner-words.js
// Since 2026-12-11 (Build Scope: no phrase-matching for his intent) the gates ask `intentJudge.orders()` instead, by meaning;
// `says()` is only the fallback for a STOP / CANCEL when the model can't be reached (a clear stop still stops). `own()` is
// still what decides whose words a message is.
const BOT = /^\s*\[(SENT ON YOUR OWN|The server restarted|A HAND-OFF|IN THE EMPIRE GROUP CHAT|ONE OF YOUR OWN WORKERS|YOU SENT THIS TO|REDEPLOY|WAKE|OUT OF BAND|A\.R\.A\. FOUND)/i;
const REPLY = /^\s*\[HE IS REPLYING TO [\s\S]*?not whatever came in after it\.\]\s*/;
const LOOKUP = /\n*\[NOT Mr\. Burrus's words[\s\S]*$/;
const MAX = 1500; // a pasted document is not an order

// A turn the restart cut off is re-sent wrapped: "[The server restarted … His message was:]\n<his message>" (jarvisEngine.recover).
// What follows the marker is still his own words (2026-12-10: the wrapper made SET_RULE refuse "only his own message can set a rule").
const RESTART = /^\s*\[The server restarted [^\]]*?His message was:\]\s*/;
// He dictates long messages: 2026-12-30, 1:59 PM, his 3,566-character message was thrown out as "a pasted document", so every hand-off, project and
// list item in it was refused, twice. `dictated()` is his words however long, and is used ONLY where work is handed out (hand-offs, projects, jobs,
// her running list). Everything else (trading, money, switches, push, redeploy, logins, rules) keeps own()'s limit.
const LONG = 12000;
function dictated(text) { return own(text, LONG); }
function own(text, max = MAX) {
  let t = String(text || '');
  if (RESTART.test(t)) t = t.replace(RESTART, '');
  if (BOT.test(t)) return '';
  t = t.replace(REPLY, '').replace(LOOKUP, '').trim();
  if (!t || t.length > (typeof max === 'number' ? max : MAX) || BOT.test(t)) return '';
  return t;
}

// A sentence that holds him back or asks about it rather than orders it.
const HEDGE = /\b(don'?t|do not|dont|never|not (yet|now|till|until)|no need|hold (off|on)|wait|until|unless|before|if|whether|should|did|didn'?t|have|has|had|is|are|was|were|why|what|which|who|how|when|where|waiting)\b/i;
// "can you push it" / "please push" is still an order even as a question.
const POLITE = /^(?:(?:ok(?:ay)?|hey|yo|so|and|now|then|jarvis|j\.a\.r\.v\.i\.s\.?|ara|a\.r\.a\.?|[a-z.]+,)\s+)*(?:(?:can|could|will|would) you\b|please\b|go ahead\b|let'?s\b|just\b)/i;

// A clause that OPENS with the verb is an order even when an earlier clause hedges ("We don't have time, push what we have for
// all 7", 2026-12-08: the "don't" and "have" of the first half made the gate refuse his clear push). Only a clause that starts
// with the verb (after filler) counts, so "don't push yet", "wait until you push", "if you push" and "what's waiting to push"
// are still held back.
const FILLER = /^(?:(?:ok(?:ay)?|hey|yo|so|and|now|then|just|please|jarvis|j\.a\.r\.v\.i\.s\.?|ara|a\.r\.a\.?|go ahead and|go ahead|let'?s)[\s,]+)*/i;
function orderClause(sentence, re) {
  const clauses = sentence.split(/\s*(?:[,;:\u2014]|\s-\s|\bbut\b|\bso\b)\s*/i);
  for (const c of clauses) {
    const t = c.trim().replace(FILLER, '');
    const m = t.match(/^[a-z']+/i);
    if (m && re.test(m[0]) && !/^[a-z']+\s+(?:notifications?|alerts?|messages?|back|ups?|button|notes?)\b/i.test(t) && !/\b(don'?t|do not|dont|never|not|when|whenever|once|after|until|unless|if|before|whether|later|tomorrow|tonight)\b/i.test(t)) return true;
  }
  return false;
}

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
    if (orderClause(s, re)) return true;
    if (HEDGE.test(s.replace(/^(and|so|ok(?:ay)?|now|then)\s+/i, ''))) continue;
    return true;
  }
  return false;
}

// A QUESTION STARTS NOTHING (owner, 2026-12-19: "If I ask a question, it shouldn't trigger anything. Answer my question. But if I
// say fix it, then they fix it"). Pure code, no AI, so it can't be misread: true only when EVERY sentence of his message is a
// question: it ends with "?" or opens with a question word (he dictates, so "?" is often missing). "Can you / could you / will
// you / would you / please …" is a request, not a question (his ruling, kept in `POLITE`). One order anywhere ("Why is it broken?
// Fix it.") and it's not only a question.
// Wh-words always ask; a helper verb asks only when a subject follows it ("Do you…", "Is it…"), so "Do all three" and
// "Have A.R.A. send it" stay orders.
const ASK = /^(?:(?:why|what|what's|whats|how|how's|when|where|where's|who|who's|which|whose)\b|(?:is|isn't|are|aren't|was|wasn't|were|weren't|do|does|did|didn't|doesn't|have|has|had|hasn't|haven't|can|can't|could|couldn't|would|wouldn't|will|won't|should|shouldn't|shall|may|might|am)\s+(?:you|i|we|they|he|she|it|that|this|there|the|my|our|your|his|her|their|a|an|any|anything|everything|something|ara|a\.r\.a\.?|jarvis|j\.a\.r\.v\.i\.s\.?)\b)/i;
function onlyQuestion(text) {
  const t = own(text);
  if (!t) return false;
  const parts = t.split(/(?<=[.!?])\s+|\n+/).map((x) => x.trim()).filter((x) => /[a-z0-9]/i.test(x));
  if (!parts.length) return false;
  return parts.every((s) => {
    const body = s.replace(FILLER, '');
    if (POLITE.test(s) || POLITE.test(body)) return false;
    // "What about the other stuff I said to turn off?" is his order again, not a question (2026-12-22).
    if (/^(?:and\s+|so\s+|but\s+)?(?:what|how) about\b.*\bI(?:'ve| have)?\s+(?:just\s+|already\s+)?(?:said|told|asked)\b.*\bto\b/i.test(body)) return false;
    return /\?\s*$/.test(s) || ASK.test(body);
  });
}

// His own order thrown back at them: "If I said build it, why are you not building it?" (J.A.R.V.I.S., 2026-12-29: refused as a question, and
// he had to say it a third time). He quotes his order AND asks why it isn't happening; "did you do what I told you?" stays a question.
const SAID_SO = /\bI(?:'ve| have)?\s+(?:just\s+|already\s+)?(?:said|told (?:you|him|her)|asked (?:you|him|her)|ordered)\s+(?:to\s+|that\s+)?(?:go ahead and\s+|please\s+)?(?:build|make|create|fix|start|do|finish|add|change)\b/i;
const WHY_NOT = /\b(?:why|how come)\b[^?]*?(?:\bnot\b|n't\b|\bstill\b)/i;
function orderAgain(text) { const t = own(text); return !!t && SAID_SO.test(t) && WHY_NOT.test(t); }

module.exports = { own, says, onlyQuestion, orderAgain, dictated, BOT, MAX, LONG };
