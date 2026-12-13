// Stops the follow-through checks from re-running J.A.R.V.I.S.'s engine (a full Claude Code turn, ~$6)
// for text that is already true (owner approved, 2026-12-09: the usage report found 4 engine turns for one
// message, three of them false "you said X but emitted no tag" rounds):
//
//  - A promise / description is COVERED when this turn emitted a WORKER_START / WORKER_SHIP / WORKER_MESSAGE
//    (or ARA_JOB_*) that really started or queued, when a job of that persona started / is running in the last
//    30 minutes, or when the sentence describes what a job will do ("it goes live when you say push").
//  - A capability answer to a can-it / is-it-possible question ("I can send deep questions to ChatGPT") is not a promise.
//  - Anything needing his own Telegram account, phone or BotFather is onlyHim (workers.ONLY_HIM).
//  - An engine turn gets at most ONE extra round in total (`roundBudget`).
// Real empty claims stay caught: with no receipt and no job, a bare "I'll check the calendar" still forces its round.
// node server/scripts/test-round-guard.js
const { stripQuoted } = require('./followThrough');

const JOB_TAG = /^(?:WORKER_START|WORKER_BATCH|WORKER_SHIP|WORKER_MESSAGE|ARA_JOB_START|ARA_JOB_BATCH|ARA_JOB_SHIP|ARA_JOB_MESSAGE)$/;
const WINDOW_MS = 30 * 60 * 1000;

// Did this turn start / queue / pass a note to a job? `tags` = every tag emitted in any round, `looked` = the lookup receipts.
function turnJobReceipt(tags, looked = '') {
  const names = (tags || []).map((t) => (typeof t === 'string' ? t : t.name)).filter(Boolean);
  if (!names.some((n) => JOB_TAG.test(n))) return false;
  const text = String(looked || '');
  // A start that came back "NOT STARTED" (Start card, not a go) is not a receipt.
  if (/NOT STARTED/.test(text) && !/(?:started|queued|running)\b[^\n]{0,80}(?:slot|#\d)/i.test(text.replace(/NOT STARTED[^\n]*/g, ''))) return false;
  return true;
}
// A job of this persona's started in the last 30 min or is still running/queued (workers.list() rows).
function recentJob(list, persona, now = Date.now()) {
  // workers.list() is an id -> worker object, not an array; take either.
  const rows = Array.isArray(list) ? list : Object.values(list && typeof list === 'object' ? list : {});
  return rows.some((w) => {
    if (!w) return false;
    const mine = persona === 'ara' ? w.owner === 'ara' : w.owner !== 'ara';
    if (!mine || (persona !== 'ara' && persona !== 'jarvis')) return false;
    if (/^(?:running|queued)$/.test(String(w.status || ''))) return true;
    return now - Number(w.startedAt || w.createdAt || 0) < WINDOW_MS;
  });
}

// A sentence saying what a running / queued job will do or when it goes live.
const JOB_DESC = [
  /\bwhen you say (?:push|ship|go|so)\b/i,
  /\bonce (?:it|that|this|the (?:job|fix|build|change|work))\s+(?:ships?|lands?|finish(?:es)?|is (?:done|live|shipped|finished)|completes?|goes? live)\b/i,
  /\b(?:the|that|this|my|a)\s+(?:background\s+)?(?:job|task|build|run)\s+(?:will|is going to|should|then|'ll)\b/i,
  /\b(?:it|that|this)(?:'ll| will| goes| gets)\s+(?:go live|ship|land|be live|go out)\b/i,
  /\bgoes? live (?:when|once|after)\b/i,
];
const describesJob = (s) => JOB_DESC.some((re) => re.test(String(s || '')));

// "Can it / can you / is it possible …" asked of him.
const CAN_Q = /\b(?:can (?:you|he|she|it|we|j\.?a\.?r\.?v\.?i\.?s|jarvis)|could (?:you|he|she|it|we)|are you able to|is (?:it|there (?:a way|any way)) (?:possible|to)|is it possible|would it be possible|does (?:it|he|she) (?:support|work|do|let)|do you (?:have a way|know how)|is (?:he|she|it) able to|how (?:can|could|would) (?:you|we|it))\b/i;
const capabilityQuestion = (userText) => {
  const t = String(userText || '').replace(/^\[[^\]]{0,200}\]\s*/, '');
  return CAN_Q.test(t) && /\?/.test(t);
};
// "I can …" / "It can …" with no now-word: an answer about ability, not a promise to act.
const CAN_ANS = /^\W*(?:yes\W*\s*)?(?:i|we|it|he|she)\s+(?:can|could)(?!n)(?!['’]t)(?!\s+(?:not|never)\b)\b(?!\s+(?:now|right now|do that now|get (?:that|it|this) (?:now|done)))/i;
const NOW_WORD = /\b(?:right now|now|immediately|in a (?:sec|second|moment|minute)|one (?:sec|second|moment|minute)|hold on|give me|shortly|going to|i'?ll|i will|let me)\b/i;
function capabilityAnswer(sentence, userText) {
  const s = String(sentence || '').trim();
  return capabilityQuestion(userText) && CAN_ANS.test(s) && !NOW_WORD.test(s);
}

const sentences = (text) => stripQuoted(text).split(/(?<=[.!?\n])\s+/).map((x) => x.trim()).filter(Boolean);

// The reply with every sentence the checks must ignore taken out. ctx: { jobCovered, userText }.
//  - promises: sentences a job receipt / job description / capability answer covers.
function dropCovered(text, ctx = {}) {
  const keep = [];
  for (const s of sentences(text)) {
    if (describesJob(s)) continue;
    if (capabilityAnswer(s, ctx.userText)) continue;
    // this turn started / queued a job: its promises are covered. Only a job from the last 30 minutes: just the sentences that talk
    // about the job's output ("show you the results", "report back") — an unrelated "I'll check the logs" is still a promise.
    if (ctx.jobCovered && PROMISY.test(s) && !/\?\s*$/.test(s) && (ctx.jobCovered !== 'recent' || JOBISH.test(s))) continue;
    keep.push(s);
  }
  return keep.join('\n');
}
// Sentences that promise or offer work (what a started job covers). Info give-ups and asks of him are not covered by a job.
const JOBISH = /\b(?:background|job|slot|worker|show you|bring (?:you|it|that) back|report back|come back with|once it|when it(?:'s| is)|results?|answers?)\b/i;
const PROMISY = /\b(?:i'?ll|i will|i'?m going to|let me|lemme|gonna|i can|i'?m (?:on|starting|running|pulling|checking|looking|working)|going to|will (?:have|bring|show|send|report|come back))\b/i;

// An engine turn gets one extra round in total (hand-off round included); other models are not capped.
// `isEngine` may be a function: a turn that fell back to the plain model mid-way is no longer capped.
function roundBudget(isEngine, max = Number(process.env.JARVIS_EXTRA_ROUNDS) || 1) {
  let used = 0;
  const on = () => (typeof isEngine === 'function' ? !!isEngine() : !!isEngine);
  return { allow: () => !on() || used < max, use: () => { used++; }, get used() { return used; } };
}

module.exports = { turnJobReceipt, recentJob, describesJob, capabilityQuestion, capabilityAnswer, dropCovered, roundBudget, JOB_TAG, WINDOW_MS };
