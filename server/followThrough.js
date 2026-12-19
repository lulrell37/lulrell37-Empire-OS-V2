// Two of his standing rules, checked on every persona's Telegram reply
// (owner, 2026-11-26), the way promisedHandoffs checks "relaying it to Atlas now":
//
// 1. "If a persona says they will check something they must come back; I shouldn't
//    have to say anything else." promisedCheck() finds "I'll check / let me look /
//    I'll get back to you". runPersonaTurn then gives the persona one more round to
//    actually do it now with its tools. If the reply still promises it (the work
//    really runs longer), a follow-up turn is scheduled (scheduleFollowUp) that runs
//    the check and sends him the answer on that persona's bot without him asking.
//
// 2. "I only hear about what actually needs me" — for every persona, not just
//    J.A.R.V.I.S.'s workers. asksOwner() finds a reply asking him for something
//    (send me, what's your email, can you share…) that isn't onlyHim (a code texted
//    to his phone, a phone approval, his ID or card, his OK to act, a decision that's
//    his). The persona gets one round to get it from whoever on the team has it
//    ([RELAY_TO], its own tags) and carry on; the question reaches him only if that fails.
//
// node server/scripts/test-follow-through.js.


// 2026-12-09: one 8:10 PM message cost four engine turns. Three of the rounds were false "you said X but emitted no tag" hits on
// lines that only DESCRIBE what a job just started (or queued) will do ("I'll try it on a few real deep questions first and show
// you her answers, and it goes live when you say push"), or that answer a can-it question ("I can send deep questions to
// ChatGPT…"). Those are covered, never promises. ctx = { userText, job }: `job` is true when this turn or the last 30 minutes holds
// a WORKER_START / WORKER_SHIP / WORKER_MESSAGE (or the ARA_JOB_ twins) receipt. A bare "Running the create now" with no job
// behind it is still an empty claim.
const JOB_TAG = /^(?:WORKER_START|WORKER_SHIP|WORKER_MESSAGE|ARA_JOB_START|ARA_JOB_SHIP|ARA_JOB_MESSAGE)$/;
const jobTagIn = (tags) => (tags || []).some((t) => JOB_TAG.test(typeof t === 'string' ? t : (t && t.name) || ''));
const JOB_WILL = /\b(?:it|that|this|she|he|they|the (?:job|fix|build|run|test|check|change|work|update))\s+(?:will|'?ll|goes|gets|comes|ships|lands|reports|runs|shows|should)\b|\bwhen you say (?:push|go|ship)\b|\bonce (?:it|that|the (?:job|fix|build)|you say)\b|\band (?:it|that) (?:goes|ships|lands|comes|reports)\b|\b(?:first and|first,? then|then) (?:show|send|bring|tell|report)\b|\bshow you (?:her|his|its|their|the) (?:answers?|results?|output|numbers)\b|\b(?:in|on) the background\b|\bwhile (?:it|that|the job) runs?\b|\bwhen (?:it|that|the job) (?:finishes|is done|lands|reports)\b|\bi'?ll (?:have|bring|get) (?:that|it|the result|the answer)s? (?:back |to you |for you )?(?:when|once|after|as soon as)\b/i;
const describesJob = (s) => JOB_WILL.test(String(s || ''));
// "can it / can you / is it possible …?" (his words) answered with "I can …": a capability, not a promise.
const CAN_Q = /^(?:\W*(?:hey|ok(?:ay)?|so|and|but|also|um|jarvis|j\.a\.r\.v\.i\.s\.?|ara|a\.r\.a\.?)\b[\s,.!:-]*)*(?:can|could|would|will|is it possible|is there a way|are you able|do you (?:have|support))\b[^]*\?/i;
const stripHis = (t) => String(t || '').replace(/^\s*\[HE IS REPLYING TO[\s\S]*?not whatever came in after it\.\]\s*/, '').replace(/^\s*\[[^\]]{0,40}\]\s*/, '').trim();
function isCapability(s, userText) {
  if (!/^(?:(?:yes|yeah|yep|sure|absolutely|definitely)\b[,.!\s—-]*)?(?:i|we)\s+can\b|^(?:yes|yeah|yep)[,.!]?\s+(?:it|that|she|he)\s+can\b/i.test(String(s || '').trim())) return false;
  const q = stripHis(userText);
  return !!q && (CAN_Q.test(q) || /\bis (?:it|that) possible\b/i.test(q));
}
// true = skip this sentence (it is a description of running work or a capability answer, not a promise to run a tag now).
function skipSentence(s, ctx) {
  if (!ctx) return false;
  if (isCapability(s, ctx.userText)) return true;
  return !!ctx.job && describesJob(s);
}

const PROMISE = /\b(?:i'?ll|i will|i'?m going to|let me|lemme|gonna|i can)\s+(?:go\s+|quickly\s+|just\s+|now\s+|double-?\s?)?(?:check|look(?: into| up| at| through)?|find out|dig(?: into)?|pull(?: up)?|verify|confirm|see (?:if|what|whether|where|when|why|how)|get back to you|report back|circle back|follow up|update you|let you know|ask|search|investigate|review|figure out|track (?:it|that|this) down)\b|\b(?:checking|looking into|digging into|on it)\b(?:\s+(?:now|it|that|this|for you))?[.!—-]|\bgive me (?:a|one) (?:sec|second|minute|moment|min)\b|\bi'?ll have (?:an answer|it|that) (?:for you|shortly|soon)\b|\bstand by\b/i;
// Offers, questions and conditionals aren't promises ("want me to check?", "if you'd like, I can look").
// A teacher quizzing him ("let me check you on that", "quick check", "your turn") is not a promise of a lookup
// (2026-11-30: S.T.E.P.H.A.N.I.E.'s lesson lines fired CHECK_ROUND and she argued with the flag).
const QUIZ = /\b(?:let me (?:check|test|quiz) (?:you|your)|(?:check|test|quiz)(?:ing)? (?:you|your (?:understanding|knowledge|memory))|check (?:for )?understanding|quick (?:check|quiz|test|question)|pop quiz|your turn|let'?s see (?:if|what) you|see if you (?:got|get|understand|remember)|try (?:this|one) (?:one|problem|question)|can you (?:tell|explain|answer))\b/i;
const NOT_PROMISE = /\b(?:want me to|should i|shall i|would you like me to|do you want me to|if you(?:'d)? (?:like|want)|happy to|i can also)\b/i;

function promisedCheck(text, ctx) {
  const lines = stripQuoted(text).split(/(?<=[.!?\n])\s+/);
  for (const l of lines) {
    if (skipSentence(l, ctx)) continue;
    if (PROMISE.test(l) && !NOT_PROMISE.test(l) && !QUIZ.test(l) && !/\?\s*$/.test(l.trim())) return l.trim().slice(0, 300);
  }
  return '';
}

// A promise to check something he never raised (2026-12-05, J.A.R.V.I.S.: "let's try the Instagram login now" was answered,
// plus an unrequested "I'll find out what that HEALTH_CHECK line refers to", which forced a do-over turn about Gemini credits).
// With his latest message in hand, a check promise counts only when it shares a topic word with what he asked. His message
// with no topic words ("yes", "is that done?"), a bot-sent turn or no message at all can't be judged, so the promise counts as before.
const STOP = new Set('that this with have from your what when where which about there their then them they were been being will would could should just like want need please tell make sure into over than also more some very much does done doing know look check thing things still back again right now going gonna lets let\'s'.split(' '));
function topicWords(t) {
  const out = new Set();
  for (const w of String(t || '').toLowerCase().replace(/[^a-z0-9\s]/g, ' ').split(/\s+/)) {
    if (w.length >= 4 && !STOP.has(w)) out.add(w.slice(0, 5));
  }
  return out;
}
function onTopic(sentence, asked) {
  const a = String(asked || '');
  if (!a.trim() || a.trim().startsWith('[')) return true;
  const aw = topicWords(a);
  if (!aw.size) return true;
  for (const w of topicWords(sentence)) if (aw.has(w)) return true;
  return false;
}
// { said, side }: `said` = a promise about what he asked (forces CHECK_ROUND / a follow-up); `side` = the full sentence of a
// promise about something he never raised (dropped from the reply, never forced).
function checkFor(text, asked, ctx) {
  const lines = stripQuoted(text).split(/(?<=[.!?\n])\s+/);
  let side = '';
  for (const l of lines) {
    if (skipSentence(l, ctx)) continue;
    if (PROMISE.test(l) && !NOT_PROMISE.test(l) && !QUIZ.test(l) && !/\?\s*$/.test(l.trim())) {
      if (onTopic(l, asked)) return { said: l.trim().slice(0, 300), side };
      if (!side) side = l.trim();
    }
  }
  return { said: '', side };
}
function dropSide(reply, side) {
  const r = String(reply || '');
  if (!side || !r.includes(side)) return r;
  return r.replace(side, '').replace(/[ \t]{2,}/g, ' ').replace(/\n{3,}/g, '\n\n').trim();
}

// Asking him for something (info, a file, a login, a link, a code, an answer someone else has).
const ASKS = /\b(?:can|could|would) you\s+(?:please\s+)?(?:send|share|give|provide|forward|upload|drop|paste|tell me|confirm|check|look up|find|get me|dm|text)\b|\b(?:please|pls)\s+(?:send|share|provide|forward|upload|paste|confirm)\b|\bsend (?:me|over)\b|\bi(?:'ll)? need (?:you to|your|from you|the (?:login|password|email|code|link|file|details|account))\b|\bwhat(?:'s| is) (?:your|the) (?:email|e-mail|password|login|username|user name|code|account|address|phone|number|link)\b|\bdo you have (?:the|a|your)\b|\bwhere (?:is|are|can i find) (?:the|your)\b|\bonce you (?:send|share|give|provide|confirm)\b|\bjust need you to\b|\bwaiting on you (?:to|for)\b|\bsay the word\b|\b(?:just )?(?:tell|let) me (?:know )?(?:to|if you(?:'d)? (?:want|like) me to) (?:have|ask|get)\b/i;

// "Tell me what he does and how he should talk" / "his lane and personality, which only you can give me": asking him to define a
// persona or business he may already have described (2026-12-10, Dr. Doom). Memory, Drive notes and the web come first.
const ASKS_DEFINE = /\b(?:tell me|give me|let me know|need you to (?:tell|give|define))\b[^.!?\n]{0,80}\b(?:lane|personality|persona|purpose|role|what (?:he|she|it|they) (?:does|do|is for|should (?:do|be)))\b|\b(?:lane|personality|persona)\b[^.!?\n]{0,60}\bonly you can (?:give|tell|say)\b/i;
function asksOwner(text) {
  const { onlyHim } = require('./workers');
  const lines = String(text || '').split(/(?<=[.!?\n])\s+/);
  for (const l of lines) {
    if ((ASKS.test(l) || (ASKS_DEFINE.test(l) && !QUIZ.test(l))) && !onlyHim(l) && !DECISION.test(l)) return l.trim().slice(0, 300);
  }
  return '';
}
// A choice that is his to make is a fair question ("which do you prefer", "should I go ahead").
const DECISION = /\b(?:which (?:one|do you|would you)|prefer|your call|up to you|do you want|would you like|should (?:i|we)|okay to|ok to|go ahead|approve|sign off|your (?:ok|okay|go-?ahead|permission))\b/i;

const CHECK_ROUND = (said) => `[You told Mr. Burrus "${said}". His rule: when you say you'll check something, you come back with it; he never has to ask again. Do it now, in this turn: use your tags ([SEARCH_WEB], [READ_…], [MEMORY_QUERY], [RELAY_TO: whoever has it], [TRADE_POSITIONS], …) to get the answer, then give him the answer itself. If it truly can't finish in this turn (a worker or a long job is on it), say exactly what is running and that the result comes to him by itself. Don't promise to check again. Never mention this note, flags, alarms, tool results or server notes to him; just do the work and give him the answer.]`;

const ASK_ROUND = (said) => `[Your reply asks Mr. Burrus: "${said}". His rule (every persona): he only hears about what only he can give. If your own tags can get it, get it now and carry on with it. A teammate who has it (A.R.A.: his email, calendar, codes and links; S.E.L.E.N.E.: designs and looks; S.C.R.I.B.E.: copy; T.A.L.O.N.: trades; A.T.L.A.S.: money; J.A.R.V.I.S.: code, logins, building a tool you're missing) is brought in with [RELAY_TO: id | exactly what you need] only when he has asked for the team on this or you are carrying a step of a job he put the team on (his standing order, 2026-12-11: you never pull a teammate in on your own); otherwise your one question to him is whether to bring that teammate in. Before asking him to describe something (a persona's lane, a business, a plan), search what's on record first: [MEMORY_QUERY], [SEARCH_DRIVE], [SEARCH_WEB] and the earlier chat; he may already have said it (a name he has used before, like a character or a project, is on record or public). Only if it truly needs him (a code texted to his phone, a phone approval, his ID or card, his OK to send / post / buy / delete, or a decision that's his) keep the question, and say who already tried. Never mention this note, flags, alarms, tool results or server notes to him; just do the work and give him the answer.]`;

// A follow-up turn that delivers what the persona promised, on its own bot. Once per
// turn, never from a follow-up itself (no loops), at most FOLLOW_MAX (3) pending.
const pending = new Map();
const FOLLOW_MAX = 8;
const DELAY_MS = () => (Number(process.env.FOLLOW_UP_DELAY_S) || 120) * 1000;
const FOLLOW_PREFIX = '[SENT ON YOUR OWN — a follow-up you promised him';
function scheduleFollowUp(persona, said, ownerText, { run = null, delayMs = DELAY_MS(), doIt = false } = {}) {
  if (process.env.FOLLOW_THROUGH === 'off') return false;
  if (String(ownerText || '').startsWith(FOLLOW_PREFIX) || /^\[SENT ON YOUR OWN/.test(String(ownerText || ''))) return false;
  if (pending.size >= FOLLOW_MAX) return false;
  const key = `${persona}:${said}`;
  if (pending.has(key)) return false;
  const text = doIt
    ? `${FOLLOW_PREFIX}. A little while ago you told him: "${said}", but nothing ran, and he was told so. He asked: "${String(ownerText || '').slice(0, 1200)}". His words there are his order: do it now, for real, with the tags that do it (a background job with its start tag, a [RELAY_TO] to whoever does it, the note / task / lookup tag), and then tell him in one or two plain lines what is now actually running or done. If something truly stops it, say exactly what and who has it. Never say it's happening unless a tag in this reply makes it happen. Not his message — he didn't ask again.]`
    : `${FOLLOW_PREFIX}. A little while ago you told him: "${said}". He asked: "${String(ownerText || '').slice(0, 600)}". Come back to him with the answer now: run whatever it takes (your tags, [RELAY_TO], a worker's or job's result if one was running) and tell him what you found, plainly. If it's still running, say what it's at and when the result comes. Not his message — he didn't ask again.]`;
  const t = setTimeout(() => {
    pending.delete(key);
    const go = run || ((p, m) => require('./routes/telegram').personaOutOfBand(p, m));
    Promise.resolve(go(persona, text)).catch((e) => console.error(`follow through failed: ${persona}: ${e.message}`));
  }, delayMs);
  if (t.unref) t.unref();
  pending.set(key, t);
  return true;
}

// A relayed persona that says it WILL do the work ("I'll promptly generate the mockups",
// "let me proceed with this now") but emitted no tag at all (2026-11-29: S.E.L.E.N.E. on
// A.R.A.'s 7:08 AM hand-off). relayToPersona gives one do-it-now round, never more.
const WORK = /\b(?:i'?ll|i will|i'?m going to|let me|lemme|gonna|i can)\s+(?:now\s+|promptly\s+|go\s+ahead\s+and\s+|just\s+|quickly\s+|immediately\s+|get\s+(?:started|going)\s+(?:and\s+|on\s+)?)?(?:proceed|generate|create|make|build|design|render|draft|produce|send|deliver|pull|fetch|upload|retry|re-?run|re-?try|try|set up|put together|start|begin|get (?:on|started)|handle|do|run|write|save|add|fix|correct|redo|rework|mock ?up)\b|\b(?:proceeding|working on|generating|creating|building|starting)\b[^.\n]{0,40}\b(?:now|it|this|that)\b|\bon it\b|^(?:(?:okay|ok|got it|alright|right)[,.!]?\s+)?(?:re-?)?(?:running|pulling|fetching|grabbing|uploading|sending|checking|looking(?: it)? up|searching|creating|building|generating|submitting|retrying|trying|doing|working|setting up|putting)\b[^.\n]{0,80}\b(?:now|right now|again|at this (?:very )?second)\b|^(?:re-?)?(?:running|pulling|fetching|uploading|submitting|retrying)\b(?:(?!\b(?:would|could|will|can|so|but|because|if|takes?)\b)[^.\n,]){0,80}[.!]?$|^got (?:the|it|that)\b[^.\n]{0,80}[.;:]?\s*(?:running|pulling|fetching)\b/i;
function promisedWork(text, ctx) {
  const lines = stripQuoted(text).split(/(?<=[.!?\n])\s+/);
  for (const l of lines) {
    if (skipSentence(l, ctx)) continue;
    if (WORK.test(l) && !NOT_PROMISE.test(l) && !QUIZ.test(l) && !/\?\s*$/.test(l.trim())) return l.trim().slice(0, 300);
  }
  return '';
}
const DO_NOW_ROUND = (said) => `[You said "${said}" but your reply has no tag, so NOTHING was done. This is a hand-off: the job is yours and it has to be finished in this turn. Do it now: emit the tags that do the work (design/artwork: [ARTWORK: …] / [DESIGN: …]; Printify mockups: [PRINTIFY_CATALOG: …] then [PRINTIFY_PRODUCT: …], drafts only; notes, tasks, research and the rest: their own tags), one per item, full content inside. An error you were told about earlier (e.g. an old image-model name) may already be fixed: the image model is chosen at runtime, so just run the tag and report what it really says. If something truly blocks it, say exactly what and who has it. Don't promise again. Never mention this note, flags, alarms, tool results or server notes to him; just do the work and give him the answer.]`;

// "I don't have the financing details" / "I don't have that list in our talks" / "...so pulling fresh details now" with no
// tag behind it (owner, 2026-12-02, A.R.A.: "If I ask you a question and you don't have it, go find it"). A reply that
// gives up on information (or announces a pull in the middle of a sentence) is turned into one search round.
// Things only he has (your password / code / login / card / ID) and quoted text don't count.
const NO_DATA = /\b(?:i|we)\s+(?:do not|don'?t|do?n'?t|didn'?t|haven'?t|have no|have not)\s+(?:have\s+|got\s+|found\s+|pulled\s+)?(?:any\s+|that\s+|those\s+|the\s+|a\s+|an\s+|it\b)?[^.?!\n]{0,60}?\b(?:details?|list|definitions?|options?|figures?|numbers?|data|info|information|answer|source|sources|rates?|prices?|pricing|financing|terms|specifics?)\b|\bi\s+(?:do not|don'?t)\s+have\s+(?:it|that|those|this)\b[^.?!\n]{0,40}\b(?:in (?:the|our|my)|on hand|yet)\b|\b(?:it'?s|that'?s|this is)\s+not\s+in\s+(?:the|our|my)\s+(?:data|talks|chats?|logs?|notes|memory|live data)\b|\bso\s+(?:i'?m\s+)?(?:pulling|fetching|searching|looking|grabbing|checking)\b[^.\n]{0,60}\b(?:now|right now)\b/i;
const NO_DATA_OWNER = /\b(?:your|you)\s+(?:password|passcode|code|login|pin|card|ssn|id\b|face|phone number|email address)|\bdon'?t have (?:a |any )?(?:time|way to know what you)/i;
function givesUpOnInfo(text, ctx) {
  const lines = stripQuoted(text).split(/(?<=[.!?\n])\s+/);
  for (const l of lines) {
    if (skipSentence(l, ctx)) continue;
    if (NO_DATA.test(l) && !NO_DATA_OWNER.test(l) && !QUIZ.test(l) && !/\?\s*$/.test(l.trim())) return l.trim().slice(0, 300);
  }
  return '';
}

// "Want me to pull your return policies and re-run?" (owner, 2026-11-29, A.R.A.: "I don't want you to ask me questions. If
// you need something, go get it"): an offer to do a safe step the persona can simply do. Not an offer to send / post /
// publish / delete / buy / trade, which stay his call.
const OFFER = /\b(?:want me to|do you want me to|should i|shall i|would you like me to)\s+(?:go\s+(?:ahead\s+and\s+)?|just\s+)?(?:pull|fetch|grab|get|look up|look at|check|read|find|search|re-?run|retry|re-?try|try|run|generate|create|make|render|redo|fix|correct|resend)\b/i;
const OFFER_RISKY = /\b(?:send (?:the |an? )?(?:email|mail|message|text)|post\b|publish|go live|delete|remove|buy|purchase|pay\b|trade|merge|ship it|redeploy|activate|list it live)/i;
function offersToDo(text, ctx) {
  const lines = stripQuoted(text).split(/(?<=[.!?\n])\s+/);
  for (const l of lines) if (!skipSentence(l, ctx) && OFFER.test(l) && !OFFER_RISKY.test(l) && !QUIZ.test(l)) return l.trim().slice(0, 300);
  return '';
}
const OFFER_ROUND = (said) => `[You asked Mr. Burrus "${said}". His rule: never ask him whether to do a step you can just do. Do it now: emit the tags (the read first, then the retry), report what they really returned, and don't ask again. Keep a question only if the step sends, posts, publishes, deletes, buys or trades. Never mention this note, flags, alarms, tool results or server notes to him; just do the work and give him the answer.]`;

// 3. "I can't do that" (owner, 2026-11-29): a persona that tells him it can't do something,
// or that it's outside its lane, hands it to whoever owns that lane first. Before this the hand-off
// depended only on the prompt (INITIATIVE / ARA_ROUTE / LANES). saysCant() finds the refusal
// (offers, questions, quoted text and things only he can do don't count); cantOwners() picks the
// teammates from LANES on his words and on the reply; runPersonaTurn gives ONE CANT_ROUND.
const CANT = /\b(?:i|i'?m|we)\s*(?:can'?t|cannot|can not|won'?t be able to|am not able to|'?m not able to|am unable to|'?m unable to|am not capable of|'?m not capable of)\b|\bi (?:do not|don'?t) have (?:access|the (?:ability|tools?|means|capability|permission)|a way)\b|\bi have no (?:access|way|ability|tools?)\b|\b(?:that|this|it)(?:'s| is) (?:not something i can|not something i'?m able|beyond what i can|beyond me|outside (?:of )?my (?:lane|scope|abilities|ability|reach|access)|not in my lane|not my lane|not within my)\b|\boutside (?:of )?my (?:lane|scope|abilities|reach|access)\b|\bnot (?:in|within) my (?:lane|scope|abilities)\b|\b(?:isn'?t|is not) (?:something i can|in my lane|my lane|within my)\b|\bnot something i can (?:do|help|handle)\b/i;
// "I can't wait", "I can't believe", "can't tell you how" are figures of speech, not refusals.
const CANT_IDIOM = /\b(?:can'?t|cannot) (?:wait|believe|help but|thank you enough|stress enough|tell you how|overstate|say enough|imagine|blame|argue|deny|complain|recommend (?:it |this )?enough)\b/i;
const stripQuoted = (t) => String(t || '')
  .replace(/```[\s\S]*?```/g, ' ').replace(/`[^`]*`/g, ' ')
  .replace(/^\s*>.*$/gm, ' ')
  .replace(/"[^"\n]*"|“[^”\n]*”|‘[^’\n]*’/g, ' ');
function saysCant(text) {
  const { onlyHim } = require('./workers');
  const lines = stripQuoted(text).split(/(?<=[.!?\n])\s+/);
  for (const l of lines) {
    const t = l.trim();
    if (!t || /\?\s*$/.test(t)) continue;
    if (!CANT.test(t) || CANT_IDIOM.test(t) || NOT_PROMISE.test(t)) continue;
    if (onlyHim(t) || DECISION.test(t)) continue; // a code to his phone, his OK: fair to say
    return t.slice(0, 300);
  }
  return '';
}
// Teammates who own the lane of his words or of the reply (LANES, server/personas.js), his words first.
// A.R.A. owns his calendar and email. With no lane found, J.A.R.V.I.S. is the one who builds a missing tool.
const ARA_LANE = /\b(calendar|e-?mails?|gmail|inbox|schedule|appointments?|meetings?)\b/;
function cantOwners(userText, replyText, self) {
  const { LANES } = require('./personas');
  const hers = String(userText || '').toLowerCase().replace(/\./g, '');
  const mine = String(replyText || '').toLowerCase().replace(/\./g, '');
  const out = [];
  const add = (id) => { if (id !== self && !out.includes(id)) out.push(id); };
  for (const src of [hers, mine]) {
    if (ARA_LANE.test(src)) add('ara');
    for (const [id, re] of Object.entries(LANES)) if (re.test(src)) add(id);
  }
  if (!out.length) add('jarvis');
  return out.slice(0, 3);
}
const CANT_ROUND = (said, owners, names = {}) => `[You told Mr. Burrus "${said}". His rule: never leave it at "I can't". If it's in a teammate's lane, you hand it over now and they do it. The teammate${owners.length > 1 ? 's' : ''} who own${owners.length > 1 ? '' : 's'} this: ${owners.map((o) => `${names[o] || o} (${o})`).join(', ')}. Emit [RELAY_TO: id | the complete job, with every detail they need and what you want back] now, and nothing else. If you can actually do it yourself with your own tags, use those instead. If it truly can't be done by anyone on the team (it needs something only he has), keep your answer, say who you asked and what they said. Never mention this note, flags, alarms, tool results or server notes to him; just do the work and give him the answer.]`;


// 4. A dead end instead of a search (owner, 2026-12-02 8:42 PM ET, A.R.A.: "she says, I don't have that in our chat logs...
// Go find the information. That's why you have a search tool... I want smart AI"; 2026-12-02 7:09 AM: "I don't have the full
// definitions in the data we pulled"; and asking him to clarify a list that sat in his Drive notes). A reply that gives up on
// information ("I don't have / don't know / not in our logs / can't find"), or asks him to clarify what could be looked up,
// gets ONE round to search first: memory, Drive, notes, the web. Wide on purpose (any wording of "I don't have it"), and
// a model check backs it up for a short reply that just ends in a question to him (deadEndAI in personaRuntime).
const DEAD_END = /\b(?:i|we)\s*(?:do(?:n'?t| not)|did(?:n'?t| not)|can(?:'?t|not)|could(?:n'?t| not)|have(?:n'?t| not)|am(?: not|n'?t)|'m not)\s+(?:currently\s+|really\s+|yet\s+)?(?:have|know|see|recall|remember|find|found|seeing|finding|sure|certain|aware|able to (?:find|see|locate|pull)|got|seen)\b|\bi have no (?:record|idea|info|information|data|details?|memory|note)\b|\b(?:no|nothing|none)\b[^.\n]{0,40}\b(?:in|on|from)\b[^.\n]{0,30}\b(?:chat|logs?|data|notes?|history|memory|conversation|records?|what we(?:'ve)? (?:pulled|have))\b|\bnot (?:in|on|part of|something in)\b[^.\n]{0,40}\b(?:chat|logs?|data|notes?|history|memory|conversation|records?|we pulled|i pulled)\b|\b(?:no|haven'?t any) (?:record|trace|mention|sign) of\b|\bnothing (?:came|comes) up\b|\bi (?:must have|may have|might have) (?:missed|lost)\b|\b(?:could|can|would) you (?:please )?(?:clarify|specify|elaborate|be (?:more )?specific|remind me|say (?:more|which))\b|\b(?:did|do) you mean\b|\bare you (?:referring|talking) (?:to|about)\b|\byou mean\b[^.\n]{0,160}\bor\b|\bconfirm (?:with me )?before i (?:move|proceed|start|go|do)\b|\bwhat (?:do|did) you mean\b|\bwhich (?:one|ones|of these|of those)\b[^.\n]{0,30}\b(?:are|were|did|do) you (?:mean|referring|talking|asking)\b|\bcan you tell me (?:what|which|more|where|who|when)\b|\bi(?:'m| am) (?:not sure|unsure) (?:what|which|where|who|when|how|if|whether)\b/i;
// Things only he can supply or decide, teaching lines, and offers aren't a dead end.
const DEAD_OK = /\b(?:your (?:password|login|code|card|id|ssn)|texted|text message|phone approval|on your phone|your (?:ok|okay|permission|call|decision)|prefer|up to you|your preference|want me to|should i)\b/i;
function deadEnd(text) {
  const { onlyHim } = require('./workers');
  const lines = stripQuoted(text).split(/(?<=[.!?\n])\s+/);
  for (const l of lines) {
    const t = l.trim();
    if (!t || !DEAD_END.test(t) || QUIZ.test(t) || DEAD_OK.test(t) || onlyHim(t) || NOT_PROMISE.test(t)) continue;
    return t.slice(0, 300);
  }
  return '';
}
// A short reply that ends by asking him something is a candidate for the model check (no regex hit needed).
function endsAsking(text) {
  const t = stripQuoted(text).trim();
  return t.length > 0 && t.length < 700 && /\?\s*$/.test(t) && !DEAD_OK.test(t) && !QUIZ.test(t);
}
// A video link in his message (2026-12-06, A.R.A.: an Instagram reel link and "game?" got "you mean is the reel itself a game…
// Confirm before I move"). The link is the thing to look at: [TRANSCRIBE: link] first, then answer from what it says.
const LINK_RE = /https?:\/\/[^\s<>"')\]]+/gi;
function videoLinks(userText) {
  let clip; try { clip = require('./clipScan'); } catch { return []; }
  return (String(userText || '').match(LINK_RE) || []).map((u) => u.replace(/[.,!?]+$/, '')).filter((u) => clip.isSocialVideo(u) || clip.isYouTube(u));
}
// A reply that says a video link can't be opened / fetched / read ("no tool or persona here can access … an Instagram share link",
// 2026-12-10 8:29 AM) when [TRANSCRIBE] was never run on it. Wrong: [TRANSCRIBE] reads Instagram, TikTok, X, YouTube and share links.
const LINK_GIVEUP = /\b(?:no|not|n'?t|unable|nothing|nobody|none|neither|cannot|can'?t)\b[^.\n]{0,80}\b(?:access(?:ible|ing)?|fetch(?:ing)?|open(?:ing)?|read(?:ing)?|pull(?:ing)?|reach(?:ing)?|see(?:ing)?|view(?:ing)?|load(?:ing)?|watch(?:ing)?|get)\b[^.\n]{0,80}\b(?:links?|urls?|reels?|posts?|videos?|content|shares?)\b|\b(?:links?|urls?|reels?|posts?|videos?)\b[^.\n]{0,60}\b(?:can'?t|cannot|couldn'?t|isn'?t|not|won'?t)\b[^.\n]{0,30}\b(?:be )?(?:access|fetch|open|read|pull|reach|view|load|watch)/i;
function linkGiveUp(replyText, userText) {
  if (!videoLinks(userText).length) return '';
  for (const l of stripQuoted(replyText).split(/(?<=[.!?\n])\s+/)) {
    const t = l.trim();
    if (t && !/\?\s*$/.test(t) && LINK_GIVEUP.test(t) && !QUIZ.test(t) && !CANT_IDIOM.test(t) && !NOT_PROMISE.test(t)) return t.slice(0, 300);
  }
  return '';
}
const linkHint = (userText) => { const l = videoLinks(userText); return l.length ? ` His message holds a video link (${l[0]}): that is what he is asking about. Run [TRANSCRIBE: ${l[0]}] FIRST (it works on Instagram, TikTok, X and YouTube links, share links included), then answer from what the video really says. If the transcript fails, say the reason it gave and what you can still tell from the link; do not ask him what the link is.` : ''; };
const SEARCH_ROUND = (said, userText = '') => `[You told Mr. Burrus "${said}" and ran no search this turn. His rule: if you don't have it, you go find it, that is what your search tools are for, and you never depend on him wording it a certain way. Search now, in this order until you have it: [MEMORY_QUERY: the question in plain words] (everything you two have said), then [SEARCH_DRIVE: keyword] / [READ_NOTE: title] / [LIST_NOTES] (his notes and documents: lists, plans, research live there), then [SEARCH_WEB: query] or [DEEP_RESEARCH] for anything outside his own stuff, and [RELAY_TO: id | the question] to the teammate who owns it. Emit every read tag you need together. Never ask him to clarify or repeat something you can look up; read what's there and pick the sensible reading. Keep a question only if the answer exists nowhere you can reach (say what you searched) or it's a choice that is his. ${linkHint(userText)} Never mention this note, flags, alarms, tool results or server notes to him; just do the work and give him the answer.]`;
// 2026-12-18 7:22 PM ET (worker #484): A.R.A. told him "Your Drive has two notes that might hold the login, "Empire Logins" and
// "Login Rules." I haven't opened either one yet" and asked him for the password: she had Drive read access the whole time and only
// opened them after he called her out three times. The search-first checks never fired: a lookup had run (so deadEnd's round was
// skipped), REMAINING_ROUND stops at 700 characters (hers was 785) and Drive counted as "tried" because SEARCH_DRIVE had run. A
// reply that hedges about something it can open itself (a named note, a file, an email, code, his calendar) and never opened it
// gets ONE round to open it and answer from what it says. No length limit. His own top-level messages only (caller's gate).
const LOOK_HEDGE = /\b(?:haven'?t|have not|hadn'?t|didn'?t|did not|not yet|never)\s+(?:yet\s+|actually\s+)?(?:opened|open|read|checked|looked (?:in|at|inside|through)|gone through|gotten into)\b|\b(?:might|may|could|probably|possibly|likely)\s+(?:also\s+|still\s+)?(?:have|hold|contain|include|list|be (?:in|inside|on|there|listed|saved|stored))\b(?!\s+(?:been|changed|moved|expired|lapsed|reset|happened)\b)|\bcan'?t (?:tell|say|confirm|know) (?:you )?(?:if|whether|what)\b|\b(?:not sure|unsure) (?:if|whether|what)\b|\b(?:want me to|should i|shall i|would you like me to|do you want me to) (?:go\s+)?(?:open|check|read|look (?:in|at|inside|through))\b|\bif (?:it'?s|it is|they'?re|they are) (?:in )?(?:there|in (?:it|them|one))\b/i;
const NOTE_NOUN = /\b(?:notes?|docs?|documents?|files?|drive|sheets?|either one|either of them|both of them|in there|those two)\b/i;
const EMAIL_NOUN = /\b(?:e-?mails?|inbox|gmail)\b/i;
const HIS_NOTE = /\b(?:notes?|docs?|documents?|google docs?|spreadsheets?|sheets?|(?:my|the|your|in|on|to|from|our) drive|drive (?:notes?|files?|folder|docs?))\b/i;
const YOU_HEDGE = /\byou(?:'?ve|'?d)?\s+(?:might|may|could|probably|possibly|likely)\b/i;
const CODE_NOUN = /\b(?:code|repo|function|\w+\.(?:js|ts|json|md|yml))\b/i;
const CAL_NOUN = /\bcalendar\b/i;
const normTitle = (t) => String(t || '').toLowerCase().replace(/\.(?:md|txt|gdoc|docx?)\b/g, '').replace(/[^a-z0-9]+/g, ' ').trim();
const QUOTED = /"([^"\n]{2,80})"|“([^”\n]{2,80})”/g;
// Note titles a listing returned this turn (SEARCH_DRIVE / LIST_NOTES lines: "• 2026-12-08  Title  [id:…]").
function listedTitles(lookups) {
  const out = []; const re = /^\s*•\s+\d{4}-\d{2}-\d{2}\s+(.+?)\s+\[id:([^\]\s]+)\]/gm; let m;
  while ((m = re.exec(String(lookups || '')))) out.push({ title: m[1].trim(), id: m[2] });
  return out;
}
// Quoted titles in a text, in a sentence that talks about notes / files (or that match a listed title).
function quotedTitles(text, listed) {
  const out = [];
  for (const sent of String(text || '').split(/(?<=[.!?\n])\s+(?=[A-Z"“])/)) {
    const bare = sent.replace(/"[^"\n]{2,80}"|“[^”\n]{2,80}”/g, ' ');
    for (const m of sent.matchAll(QUOTED)) {
      const t = (m[1] || m[2]).replace(/[.,;:!?]+$/, '').trim();
      if (!t || t.split(/\s+/).length > 8) continue;
      if (NOTE_NOUN.test(bare) || listed.some((l) => normTitle(l.title) === normTitle(t))) out.push(t);
    }
  }
  return out;
}
// tags: [{ name, arg }] every tag that ran this turn (or tag names only, from the app); lookups: the receipts text.
function unopenedLook(replyText, userText, { tags = [], lookups = '', persona = '', engineLooks = 0 } = {}) {
  const reply = String(replyText || '').replace(/```[\s\S]*?```/g, ' ').replace(/^\s*>.*$/gm, ' ');
  if (!reply.trim()) return null;
  const hisRaw = String(userText || '');
  if (/^\s*\[(?:SENT ON YOUR OWN|The server restarted|YOU SENT THIS)/.test(hisRaw)) return null;
  const his = hisRaw.replace(/\n\n\[NOT Mr\. Burrus's words[\s\S]*$/, '');
  const T = (tags || []).map((t) => (typeof t === 'string' ? { name: t.toUpperCase(), arg: '' } : { name: String(t.name || '').toUpperCase(), arg: String(t.arg || '') }));
  const ran = (n) => T.some((t) => t.name === n);
  const listed = listedTitles(lookups);
  const readIds = new Set(T.filter((t) => t.name === 'READ_FILE_ID').map((t) => t.arg.split('|')[0].trim()));
  const read = new Set();
  for (const t of T) if (t.name === 'READ_NOTE' && t.arg) read.add(normTitle(t.arg.split('|')[0]));
  for (const l of listed) if (readIds.has(l.id)) read.add(normTitle(l.title));
  { const re = /\bNote "([^"\n]+)"/g; let m; while ((m = re.exec(String(lookups || '')))) read.add(normTitle(m[1])); }
  const anyNoteRead = ran('READ_NOTE') || ran('READ_FILE_ID') || read.size > 0;
  const namesOnly = (tags || []).length > 0 && (tags || []).every((t) => typeof t === 'string'); // the app sends tag names, no args
  const isRead = (t) => { if (namesOnly && anyNoteRead) return true; const n = normTitle(t); return !!n && [...read].some((r) => r === n || (r.length > 3 && (r.includes(n) || n.includes(r)))); };
  // Titles he or the reply named, plus listed titles either of them mentions by name.
  const named = [...quotedTitles(reply, listed), ...quotedTitles(his, listed)];
  const low = (s) => ` ${normTitle(s)} `;
  for (const l of listed) { const n = normTitle(l.title); if (n.length > 3 && (low(reply).includes(` ${n} `) || low(his).includes(` ${n} `))) named.push(l.title); }
  const seen = new Set(); const unread = [];
  for (const t of named) { const n = normTitle(t); if (!n || seen.has(n)) continue; seen.add(n); if (!isRead(t)) unread.push(t); }
  // A note she just wrote this turn is in front of her: a generic "if it's in there" after a save is not a maybe about its contents.
  const wroteNote = ['SAVE_NOTE', 'APPEND_NOTE', 'EDIT_NOTE', 'NOTE_REPLACE', 'REPLACE_NOTE_ALL'].some(ran);
  const hisAboutNotes = !wroteNote && (HIS_NOTE.test(his) || listed.length > 0);
  const canEmail = persona === 'ara' || !persona; // his email is A.R.A.'s alone; others relay to her
  const kinds = new Set(); let said = '';
  for (const raw of reply.split(/(?<=[.!?\n])\s+/)) {
    const s = raw.trim(); if (!s) continue;
    const plain = stripQuoted(s);
    if (!LOOK_HEDGE.test(plain) || QUIZ.test(plain)) continue;
    const titleHere = unread.some((t) => low(s).includes(` ${normTitle(t)} `));
    if (YOU_HEDGE.test(plain) && !titleHere) continue; // advice about his own things ("you might have the files on your laptop")
    let hit = false;
    if (titleHere || (NOTE_NOUN.test(plain) && (unread.length || (!anyNoteRead && hisAboutNotes)))) { kinds.add('note'); hit = true; }
    if (EMAIL_NOUN.test(plain) && EMAIL_NOUN.test(his) && !ran('READ_EMAIL') && !ran('READ_EMAIL_ID')) { kinds.add(canEmail ? 'email' : 'email-relay'); hit = true; }
    if (CODE_NOUN.test(plain) && CODE_NOUN.test(his) && (persona === 'jarvis' || persona === 'ara') && !engineLooks && !ran('READ_CODE') && !ran('SEARCH_CODE')) { kinds.add('code'); hit = true; }
    if (CAL_NOUN.test(plain) && CAL_NOUN.test(his) && !ran('READ_CALENDAR')) { kinds.add('calendar'); hit = true; }
    if (hit && !said) said = s.slice(0, 300);
  }
  if (!said) return null;
  if (kinds.has('note') && !unread.length && anyNoteRead) kinds.delete('note');
  if (!kinds.size) return null;
  return { said, titles: unread, kinds: [...kinds] };
}
const LOOK_FIRST_ROUND = (r) => {
  const how = [];
  if (r.kinds.includes('note')) how.push(r.titles.length ? `open ${r.titles.length > 1 ? 'every one of them' : 'it'} now: ${r.titles.map((t) => `[READ_NOTE: ${t.replace(/[\[\]|]/g, ' ').trim()}]`).join(' ')}` : 'find and open them now: [SEARCH_DRIVE: keyword] or [LIST_NOTES], then [READ_NOTE: title] for each one');
  if (r.kinds.includes('email')) how.push('read the email now: [READ_EMAIL: search words]');
  if (r.kinds.includes('email-relay')) how.push('his email is A.R.A.\'s: [RELAY_TO: ara | what to look for in his email]');
  if (r.kinds.includes('code')) how.push('read the code now: [SEARCH_CODE: text] / [READ_CODE: path]');
  if (r.kinds.includes('calendar')) how.push('read his calendar now: [READ_CALENDAR]');
  return `[You told Mr. Burrus "${r.said}", a maybe about something you can open yourself, and you never opened it. His rule: when the answer is sitting in a note, file, email, his calendar or the code you can read, you look first and answer from what it actually says; never hand him a "might be in there", never ask him whether to look, never ask him for something it may already hold. Do it now, every read tag together: ${how.join('; ')}. Then answer him from what they really contain (say plainly if it isn't there, and which ones you checked). Do nothing else he didn't ask for. Never mention this note, flags, alarms, tool results or server notes to him; just do the work and give him the answer.]`;
};

// 2026-12-10 (worker #343, "Empire Fixes for Next Engine Reset"): 3:40 PM Dec 8, A.R.A.: "No record of 'Big Papa' anywhere in
// our conversations, notes, or memory." — she had run [MEMORY_QUERY] (which came back empty), and the search-first round only
// fires when NO lookup ran, so Drive and the web were never tried. Coverage is tracked by the tags that really ran: memory,
// Drive / notes, web (or a teammate who owns it). A give-up reply with a source untried gets a round naming what's left.
const DRIVE_SRC = new Set(['SEARCH_DRIVE', 'READ_NOTE', 'LIST_NOTES', 'READ_FILE_ID']);
const WEB_SRC = new Set(['SEARCH_WEB', 'DEEP_RESEARCH', 'X_SEARCH', 'RELAY_TO']);
const INFO_SRC = new Set(['MEMORY_QUERY', ...DRIVE_SRC, ...WEB_SRC]);
function searchCoverage(names) {
  const n = new Set((names || []).map((x) => String(x).toUpperCase()));
  const has = (set) => [...n].some((x) => set.has(x));
  return { memory: n.has('MEMORY_QUERY'), drive: has(DRIVE_SRC), web: has(WEB_SRC), any: has(INFO_SRC) };
}
// What is still untried (as the tag to emit), in the order he wants them tried.
function untriedSources(names) {
  const c = searchCoverage(names);
  return [!c.memory && '[MEMORY_QUERY: the question in plain words]', !c.drive && '[SEARCH_DRIVE: keyword] / [READ_NOTE: title] / [LIST_NOTES]', !c.web && '[SEARCH_WEB: query] / [DEEP_RESEARCH]'].filter(Boolean);
}
const REMAINING_ROUND = (said, left, asked = '') => `[You told Mr. Burrus "${said}", but this turn you only searched part of what you can reach. His rule: you never say you don't have something until memory, his Drive notes and the web have ALL been tried, and you come back with what they found. Still untried: ${left.join(', ')}. Emit those read tags now, together, with a precise query from his message${asked ? ` ("${String(asked).replace(/\s+/g, ' ').slice(0, 200)}")` : ''}; try the name or term in a couple of spellings if it is a name. Then answer from what they returned. If all three come back empty, say that plainly in one sentence (what you searched) and offer the next real step. Never mention this note, flags, alarms, tool results or server notes to him.]`;
// By meaning, not wording: does the reply fail to give him information (says it's missing, unrecorded, unsaved, unknown, or asks
// him for what a search could find)? Called only for a short reply after a lookup that left a source untried.
async function classifyNoInfo(reply, asked, call) {
  const claude = call || ((sys, user, o) => require('./llm').claudeText(sys, user, o));
  const out = await claude(
    'You check one chat reply from an assistant that has search tools (memory, his Drive notes, the web). Answer exactly YES or NO. YES = the reply tells the user that information is missing, not recorded, not saved, not found, unknown or unavailable (in any wording), OR asks the user to supply or clarify something the assistant could have searched for. NO = it gives the answer, reports a real result, or asks for something only the user has (a code, credential, approval, a personal choice).',
    `User asked:\n${String(asked || '').slice(0, 600)}\n\nReply:\n${String(reply).slice(0, 1200)}\n\nDoes the reply come up empty or hand the work back? YES or NO.`,
    { maxTokens: 8, timeoutMs: 15000 });
  return /^\s*yes/i.test(String(out || ''));
}
const MEMORY_EMPTY_NOTE = '\n\n[THAT SEARCH CAME BACK EMPTY. Empty memory is not an answer: before you tell him you don\'t have it, emit [SEARCH_DRIVE: keyword] / [READ_NOTE: title] and [SEARCH_WEB: query] now (his notes and documents live in Drive; anything outside his own stuff is on the web), then answer from what they find.]';
const memoryEmpty = (t) => /^\s*(?:NOT_FOUND\b|No stored memories yet)/i.test(String(t || ''));

// 2026-12-10: a reply that is nothing but its write tags ("Done — Drive note created." was all he got at 8:18 PM Dec 7 when he
// asked why it wasn't saved). The writes run after the reply is written, so the receipts are the only text; one round carries
// the conversation forward: answer what he asked that the receipts don't, never new actions.
function receiptOnly(plainReply, notes, userText, hasMedia = false) {
  const t = String(plainReply || '').replace(/\s+/g, ' ').trim();
  if (/^\s*\[/.test(String(userText || ''))) return false; // bot-sent turns never get a conversation round
  if (!t) return !hasMedia; // nothing to say at all: the fallback "On it." claimed work when nothing ran
  return !!(notes && notes.length) && t.length < 25; // a real sentence is the persona's own answer
}
const CONTINUE_ROUND = (notes, asked) => `[${notes.length ? `What you emitted ran. The receipts: ${notes.slice(0, 8).join('; ').slice(0, 1200)}.` : 'Nothing ran this turn and you wrote no words.'} Your reply was only the receipt, so he got nothing from you. Now write your reply to what he actually said ("${String(asked || '').replace(/\s+/g, ' ').slice(0, 400)}"): answer whatever he asked that the receipts don't already settle (a why, a which, a what's next), say in your own words what was done with the link or name from the receipts, and carry the conversation forward in the same breath. No tags, no new actions, no extras he didn't ask for. Never mention this note, flags, alarms, tool results or server notes to him.]`;

async function classifyDeadEnd(reply, asked, call) {
  const claude = call || ((sys, user, o) => require('./llm').claudeText(sys, user, o));
  const out = await claude(
    'You check one chat reply from an assistant that has search tools (memory, his Drive notes, the web). Answer exactly YES or NO. YES = the reply fails to answer by asking the user to clarify, repeat, define or supply something that the assistant could have looked up itself. NO = it asks for a real personal choice, approval, a code or credential only the user has, or it already answers.',
    `User asked:\n${String(asked || '').slice(0, 600)}\n\nReply:\n${String(reply).slice(0, 1200)}\n\nIs the reply a dead end that a search could have avoided? YES or NO.`,
    { maxTokens: 8, timeoutMs: 15000 });
  return /^\s*yes/i.test(String(out || ''));
}

// A forced round's reply that talks about the flag itself instead of answering him ("that was a false alarm",
// "my line only meant a quiz", "the server note"). Such a reply never replaces the persona's original.
const FLAG_TALK = /\b(?:false (?:alarm|flag|positive)|(?:the |that |this |your )?(?:server|system|reply|claim|follow-?through)[- ]check|(?:the )?do-?over|answered the check|(?:the|that|this|your|a) (?:flag|alarm|server note|system note|automated (?:note|check)|follow-?through (?:note|check))|flagged (?:it|that|this|me)|(?:was|is|got) flagged|(?:the |that |this )?(?:note|check) (?:said|says|claims?|flagged)|tool results?|hidden (?:note|instruction)|(?:i|my line) (?:only|just) meant|(?:wasn'?t|was not|isn'?t|is not) (?:a )?(?:promise|promising)|i (?:wasn'?t|was not) (?:promising|going to (?:look|check)))\b/i;
const arguesFlag = (t) => FLAG_TALK.test(String(t || ''));
const enabled = () => process.env.FOLLOW_THROUGH !== 'off';

// A hand order that waits for price ("buy on the retest", "when bitcoin goes down to retest, buy",
// "don't buy right now, watch for the pullback"). [TRADE_ENTER] is a market order and nothing watches
// a pinned note, so such an order must not become a Confirm card for an immediate buy (2026-11-30).
const COND_TRIGGER = /\b(?:on|at|upon|when|once|if|after|until|wait(?:s|ing)?\s+for|watch(?:es|ing)?\s+for|look(?:s|ing)?\s+for)\b[^.?!\n]{0,80}?\b(?:re-?test(?:s|ed)?|pull-?back|dip|reclaim|goes?\s+(?:down|back|up|to)|drops?|comes?\s+(?:down|back)|hits?|reaches|touches)\b/i;
const NOT_NOW = /\b(?:do(?:n't| not)\s+(?:want\s+(?:him\s+)?to\s+)?(?:buy|sell|enter)\b|not\s+(?:right\s+)?now)\b/i;
const MARKET_NOW = /\b(?:market order|buy now|sell now|enter now|immediately)\b/i;
function conditionalEntry(text) {
  const t = stripQuoted(String(text || ''));
  if (NOT_NOW.test(t) && /\b(?:re-?test|pull-?back|dip|watch|wait)/i.test(t)) return true;
  return COND_TRIGGER.test(t) && !MARKET_NOW.test(t);
}
const CONDITIONAL_WARN = 'TRADE_ENTER not placed — he asked for an entry that waits for price (a retest / pullback), and [TRADE_ENTER] is a market order that would buy or sell NOW. Use [TRADE_RETEST: market | buy or sell | stop | target | level] instead: it watches the 15m chart and enters when a closed candle retests and holds. A pinned note triggers nothing, so never say it is pinned; say the watch started only if the [TRADE_RETEST] receipt says so.';

// 2026-12-07: "read me Scribe's scripts" had the note read back to her by READ_NOTE and she answered with a
// recap of an earlier topic (a Bible tracker) instead. He asked to hear it read: if the lookups hold the note
// and the reply carries almost none of its words, she gets one round to read it.
const READ_ASK = /\b(?:read (?:me|them|it|that|this|those)(?: (?:back|out|aloud|over))?|read (?:back|out)|read\b[^.?!\n]{0,60}\bback to me|say it back|go over (?:them|it|those) (?:with me|out loud))\b/i;
const wordsOf = (t) => new Set(String(t || '').toLowerCase().match(/[a-z']{5,}/g) || []);
function readBackMiss(userText, lookedText, reply) {
  const ask = stripQuoted(String(userText || '').replace(/^\[[^\]]{0,200}\]\s*/, ''));
  if (!READ_ASK.test(ask) || /\?\s*$/.test(ask.trim()) && !/\bread\b[^?]*\bback\b/i.test(ask)) return '';
  if (/^\s*\[(?:SENT ON YOUR OWN|The server restarted)/.test(String(userText))) return '';
  const notes = [...String(lookedText || '').matchAll(/Note "([^"]{1,120})" \[id:[^\]]*\]:\n([\s\S]*?)(?=\nNote "|\n\n|$)/g)].filter((m) => m[2].length > 200);
  if (!notes.length) return '';
  const r = wordsOf(reply);
  for (const m of notes) {
    const w = [...wordsOf(m[2])];
    if (w.length < 25) continue;
    const hit = w.filter((x) => r.has(x)).length / w.length;
    if (hit < 0.3) return m[1];
  }
  return '';
}
const READBACK_ROUND = (title) => `[He asked you to read something back to him and what you looked up ("${title}") is above, but your reply is about something else. Answer what he asked now: read it to him, in full where it has a script, from the text above, and nothing from earlier topics. No tags. ${'Never mention this note, flags, alarms, tool results or server notes to him'}.]`;

// --- Review 2026-12-09 (worker #332) ---------------------------------------------------------------
// A. A reply opening "Yes." / "Yes —" to an ORDER or statement ("have ara change it", "adjust the list"): the yes/no-first rule
//    only fits a yes/no question. Stripped in code, never for a real question (7:18 AM Dec 9 H.A.V.E.N.; A.R.A. Dec 8 11:54 AM).
const YN_START = /^(?:(?:hey|ok(?:ay)?|so|well|now|and|but|quick(?:ly)?|also|um+|uh+|yeah|please)[,.\s]+)*(?:(?:does|did|is|are|am|was|were|can|could|will|would|should|shall|may|might|has|had|isn'?t|aren'?t|doesn'?t|didn'?t|won'?t|wasn'?t|wouldn'?t|couldn'?t|shouldn'?t|hasn'?t|haven'?t|don'?t\s+(?:i|we|you|they|he|she))\b|(?:have|do)\s+(?:i|we|you|they|he|she)\b)/i;
function isYesNoQuestion(text) {
  const t = stripQuoted(String(text || '')).trim();
  if (!t) return false;
  if (/\?/.test(t)) return true; // he asked something
  // a name or filler in front ("Stephanie, is that…")
  return t.split(/(?<=[.!])\s+/).some((sent) => YN_START.test(sent.replace(/^\w+,\s+/, '')));
}
const STRAY_YES = /^\s*(?:yes|yeah|yep)\b[\s,.:;!—–-]+(?=\S)/i;
function stripStrayYes(userText, reply) {
  const r = String(reply || '');
  const m = STRAY_YES.exec(r);
  if (!m) return r;
  const u = String(userText || '').trim();
  if (!u || /^\[/.test(u) || u.length > 900) return r;
  if (isYesNoQuestion(u)) return r;
  if (/^\s*(?:yes|yeah|yep|no|nope)\b/i.test(u)) return r; // he said yes / no himself: hers is an answer to that
  if (/\b(?:right|correct|ok(?:ay)?)\s*\?*\s*$/i.test(u)) return r;
  const rest = r.slice(m[0].length).replace(/^[a-z]/, (c) => c.toUpperCase());
  return rest.trim().length >= 12 ? rest : r;
}
// The voice script keeps lowercase cues in front ("[softly] Yes. ..."): peel them, strip, put them back.
function stripStrayYesSpoken(userText, spoken) {
  const m = /^((?:\s*\[[a-z][a-z ,'-]{0,30}\])*\s*)([\s\S]*)$/.exec(String(spoken || ''));
  return m ? m[1] + stripStrayYes(userText, m[2]) : String(spoken || '');
}

// B. Grocery / store prices quoted from nowhere: a store name or brand + 2 or more dollar amounts, with no lookup this turn
//    (H.A.V.E.N. Dec 9: "Marketside organic 93% ... $30", then "using the live prices" with no search).
const STORE = /\b(?:walmart|great value|marketside|kroger|aldi|costco|sam'?s club|publix|safeway|wegmans|trader joe'?s)\b/i;
const MARKETS = /\b(?:stop|entry|target|shares?|ticker|stocks?|eps|earnings|zone|resistance|support|r:r|\d(?:\.\d)?R)\b/i; // a stock call that names a retailer, not a shopping list
function quotesPricesUnlooked(reply, lookedCount = 0) {
  if (lookedCount > 0) return '';
  const t = stripQuoted(String(reply || ''));
  if (!STORE.test(t) || MARKETS.test(t)) return '';
  const amounts = t.match(/\$\s?\d[\d,]*(?:\.\d{1,2})?/g) || [];
  if (amounts.length < 2) return '';
  const line = t.split('\n').find((l) => STORE.test(l) && /\$\s?\d/.test(l)) || t.split('\n').find((l) => /\$\s?\d/.test(l)) || '';
  return line.trim().slice(0, 200);
}
const PRICE_ROUND = (said, userText = '') => `[You gave Mr. Burrus store prices ("${said}") and ran no lookup this turn, so they came from memory, not from the store. His rule: a price comes from a real lookup. Run [SEARCH_WEB: the exact item and store, current price] for the items you quoted (one search per item or group is fine), then answer his message from what came back: the real price with where it came from. If a price can't be found, say plainly that you couldn't find it and give your estimate labeled as an estimate; never say "live prices" for numbers you did not look up. If he asked you a question about an earlier answer ("what do you mean she couldn't get it?"), answer that question first. ${module.exports.NEVER_MENTION}.]`;

// C. A reply that held only a tag (a note save) and no words: what he reads must still be an answer to him, not "Done — Drive note updated"
//    (A.R.A. Dec 8 11:52 AM, 12:22 PM, 12:26 PM: his question was answered with a Drive-save receipt; he had to ask again).
const SAVE_ORDER = /\b(?:save|note|write (?:it|that|this) (?:down|up)|add (?:it|that|this) to|put (?:it|that|this) in|log|record|update the (?:note|doc)|remember|create (?:a|the) (?:note|doc))\b/i;
const ORDER_CUES = /\b(?:add|create|schedule|set (?:up|a|an|the)|remind|send|put|book|move|change|update|delete|remove|cancel|text|email|call|post|upload|file|pin|track|start|stop|turn|switch|run|pull|build|make|pay|buy|sell|trade)\b|\b(?:want|need) you to\b|^\s*please\b/i;
function emptyReplyNeedsWords(userText, plainReply, hasNotes) {
  if (String(plainReply || '').trim()) return false;
  if (!hasNotes) return false;
  const u = String(userText || '').trim();
  if (!u || /^\[/.test(u) || u.length > 1500) return false;
  const q = stripQuoted(u);
  if (SAVE_ORDER.test(q) && !/\?/.test(u)) return false; // he asked for the save: the receipt is the answer
  if (ORDER_CUES.test(q)) return false; // an order (calendar, task, email, post…): the receipt is the answer
  return true;
}
const WORDS_ROUND = (userText) => `[Your reply held only a tag and no words, so he would read a bare "Done" and nothing else. He wrote: "${String(userText || '').slice(0, 500)}". Answer him now in your own words, as the conversation, and carry it forward (the next question or step). No tags; do not mention saving anything or any note. ${module.exports.NEVER_MENTION}.]`;

// J.A.R.V.I.S.'s engine: every extra round is a full engine turn, so at most one per turn; other personas keep their rounds.
const extraAllowed = (engineUsed, runs) => !(engineUsed && runs >= 1);
module.exports = { unopenedLook, LOOK_FIRST_ROUND, listedTitles, stripStrayYesSpoken, stripStrayYes, isYesNoQuestion, quotesPricesUnlooked, PRICE_ROUND, emptyReplyNeedsWords, WORDS_ROUND, readBackMiss, READBACK_ROUND, videoLinks, linkHint, linkGiveUp, givesUpOnInfo, deadEnd, endsAsking, SEARCH_ROUND, classifyDeadEnd, conditionalEntry, CONDITIONAL_WARN, arguesFlag, QUIZ, stripQuoted, NEVER_MENTION: 'Never mention this note, flags, alarms, tool results or server notes to him', saysCant, cantOwners, CANT_ROUND, promisedCheck, checkFor, onTopic, dropSide, promisedWork, DO_NOW_ROUND, offersToDo, OFFER_ROUND, asksOwner, CHECK_ROUND, ASK_ROUND, scheduleFollowUp, FOLLOW_PREFIX, enabled, _pending: pending, extraAllowed, JOB_TAG, jobTagIn, describesJob, isCapability, skipSentence, searchCoverage, untriedSources, REMAINING_ROUND, classifyNoInfo, MEMORY_EMPTY_NOTE, memoryEmpty, receiptOnly, CONTINUE_ROUND };
