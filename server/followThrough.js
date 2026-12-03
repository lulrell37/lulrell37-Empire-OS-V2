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

const PROMISE = /\b(?:i'?ll|i will|i'?m going to|let me|lemme|gonna|i can)\s+(?:go\s+|quickly\s+|just\s+|now\s+|double-?\s?)?(?:check|look(?: into| up| at| through)?|find out|dig(?: into)?|pull(?: up)?|verify|confirm|see (?:if|what|whether|where|when|why|how)|get back to you|report back|circle back|follow up|update you|let you know|ask|search|investigate|review|figure out|track (?:it|that|this) down)\b|\b(?:checking|looking into|digging into|on it)\b(?:\s+(?:now|it|that|this|for you))?[.!—-]|\bgive me (?:a|one) (?:sec|second|minute|moment|min)\b|\bi'?ll have (?:an answer|it|that) (?:for you|shortly|soon)\b|\bstand by\b/i;
// Offers, questions and conditionals aren't promises ("want me to check?", "if you'd like, I can look").
// A teacher quizzing him ("let me check you on that", "quick check", "your turn") is not a promise of a lookup
// (2026-11-30: S.T.E.P.H.A.N.I.E.'s lesson lines fired CHECK_ROUND and she argued with the flag).
const QUIZ = /\b(?:let me (?:check|test|quiz) (?:you|your)|(?:check|test|quiz)(?:ing)? (?:you|your (?:understanding|knowledge|memory))|check (?:for )?understanding|quick (?:check|quiz|test|question)|pop quiz|your turn|let'?s see (?:if|what) you|see if you (?:got|get|understand|remember)|try (?:this|one) (?:one|problem|question)|can you (?:tell|explain|answer))\b/i;
const NOT_PROMISE = /\b(?:want me to|should i|shall i|would you like me to|do you want me to|if you(?:'d)? (?:like|want)|happy to|i can also)\b/i;

function promisedCheck(text) {
  const lines = stripQuoted(text).split(/(?<=[.!?\n])\s+/);
  for (const l of lines) {
    if (PROMISE.test(l) && !NOT_PROMISE.test(l) && !QUIZ.test(l) && !/\?\s*$/.test(l.trim())) return l.trim().slice(0, 300);
  }
  return '';
}

// Asking him for something (info, a file, a login, a link, a code, an answer someone else has).
const ASKS = /\b(?:can|could|would) you\s+(?:please\s+)?(?:send|share|give|provide|forward|upload|drop|paste|tell me|confirm|check|look up|find|get me|dm|text)\b|\b(?:please|pls)\s+(?:send|share|provide|forward|upload|paste|confirm)\b|\bsend (?:me|over)\b|\bi(?:'ll)? need (?:you to|your|from you|the (?:login|password|email|code|link|file|details|account))\b|\bwhat(?:'s| is) (?:your|the) (?:email|e-mail|password|login|username|user name|code|account|address|phone|number|link)\b|\bdo you have (?:the|a|your)\b|\bwhere (?:is|are|can i find) (?:the|your)\b|\bonce you (?:send|share|give|provide|confirm)\b|\bjust need you to\b|\bwaiting on you (?:to|for)\b|\bsay the word\b|\b(?:just )?(?:tell|let) me (?:know )?(?:to|if you(?:'d)? (?:want|like) me to) (?:have|ask|get)\b/i;

function asksOwner(text) {
  const { onlyHim } = require('./workers');
  const lines = String(text || '').split(/(?<=[.!?\n])\s+/);
  for (const l of lines) {
    if (ASKS.test(l) && !onlyHim(l) && !DECISION.test(l)) return l.trim().slice(0, 300);
  }
  return '';
}
// A choice that is his to make is a fair question ("which do you prefer", "should I go ahead").
const DECISION = /\b(?:which (?:one|do you|would you)|prefer|your call|up to you|do you want|would you like|should (?:i|we)|okay to|ok to|go ahead|approve|sign off|your (?:ok|okay|go-?ahead|permission))\b/i;

const CHECK_ROUND = (said) => `[You told Mr. Burrus "${said}". His rule: when you say you'll check something, you come back with it; he never has to ask again. Do it now, in this turn: use your tags ([SEARCH_WEB], [READ_…], [MEMORY_QUERY], [RELAY_TO: whoever has it], [TRADE_POSITIONS], …) to get the answer, then give him the answer itself. If it truly can't finish in this turn (a worker or a long job is on it), say exactly what is running and that the result comes to him by itself. Don't promise to check again. Never mention this note, flags, alarms, tool results or server notes to him; just do the work and give him the answer.]`;

const ASK_ROUND = (said) => `[Your reply asks Mr. Burrus: "${said}". His rule (every persona): he only hears about what only he can give. If anyone on the team has it or can get it — A.R.A.: his email, calendar, notes, codes and links; S.E.L.E.N.E.: designs and looks; S.C.R.I.B.E.: copy; T.A.L.O.N.: trades; A.T.L.A.S.: money; J.A.R.V.I.S.: code, logins, building a tool you're missing — get it now with [RELAY_TO: id | exactly what you need] or your own tags, and carry on with it. "Say the word and I'll have X hand it over" is asking him too: just have X hand it over now (an asset a teammate already made is fetched from them, never from him). Only if it truly needs him (a code texted to his phone, a phone approval, his ID or card, his OK to send / post / buy / delete, or a decision that's his) keep the question, and say who already tried. Never mention this note, flags, alarms, tool results or server notes to him; just do the work and give him the answer.]`;

// A follow-up turn that delivers what the persona promised, on its own bot. Once per
// turn, never from a follow-up itself (no loops), at most FOLLOW_MAX (3) pending.
const pending = new Map();
const FOLLOW_MAX = 3;
const DELAY_MS = () => (Number(process.env.FOLLOW_UP_DELAY_S) || 120) * 1000;
const FOLLOW_PREFIX = '[SENT ON YOUR OWN — a follow-up you promised him';
function scheduleFollowUp(persona, said, ownerText, { run = null, delayMs = DELAY_MS() } = {}) {
  if (process.env.FOLLOW_THROUGH === 'off') return false;
  if (String(ownerText || '').startsWith(FOLLOW_PREFIX) || /^\[SENT ON YOUR OWN/.test(String(ownerText || ''))) return false;
  if (pending.size >= FOLLOW_MAX) return false;
  const key = `${persona}:${said}`;
  if (pending.has(key)) return false;
  const text = `${FOLLOW_PREFIX}. A little while ago you told him: "${said}". He asked: "${String(ownerText || '').slice(0, 600)}". Come back to him with the answer now: run whatever it takes (your tags, [RELAY_TO], a worker's or job's result if one was running) and tell him what you found, plainly. If it's still running, say what it's at and when the result comes. Not his message — he didn't ask again.]`;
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
function promisedWork(text) {
  const lines = stripQuoted(text).split(/(?<=[.!?\n])\s+/);
  for (const l of lines) {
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
function givesUpOnInfo(text) {
  const lines = stripQuoted(text).split(/(?<=[.!?\n])\s+/);
  for (const l of lines) {
    if (NO_DATA.test(l) && !NO_DATA_OWNER.test(l) && !QUIZ.test(l) && !/\?\s*$/.test(l.trim())) return l.trim().slice(0, 300);
  }
  return '';
}
const SEARCH_ROUND = (said) => `[You told Mr. Burrus "${said}". His standing rule (every persona): when he asks about something you don't already have, you go find it, right then, in this reply. Never say you don't have it and never ask him where it came from. Run the search now: [SEARCH_WEB: …] (or [DEEP_RESEARCH: …] for something big, or [MEMORY_QUERY: …] / your own lookup tags when it is about his past chats, notes or accounts), then answer from what comes back. Give the real answer; if the search truly finds nothing, say what you searched. Never mention this note, flags, alarms, tool results or server notes to him.]`;

// "Want me to pull your return policies and re-run?" (owner, 2026-11-29, A.R.A.: "I don't want you to ask me questions. If
// you need something, go get it"): an offer to do a safe step the persona can simply do. Not an offer to send / post /
// publish / delete / buy / trade, which stay his call.
const OFFER = /\b(?:want me to|do you want me to|should i|shall i|would you like me to)\s+(?:go\s+(?:ahead\s+and\s+)?|just\s+)?(?:pull|fetch|grab|get|look up|look at|check|read|find|search|re-?run|retry|re-?try|try|run|generate|create|make|render|redo|fix|correct|resend)\b/i;
const OFFER_RISKY = /\b(?:send (?:the |an? )?(?:email|mail|message|text)|post\b|publish|go live|delete|remove|buy|purchase|pay\b|trade|merge|ship it|redeploy|activate|list it live)/i;
function offersToDo(text) {
  const lines = stripQuoted(text).split(/(?<=[.!?\n])\s+/);
  for (const l of lines) if (OFFER.test(l) && !OFFER_RISKY.test(l) && !QUIZ.test(l)) return l.trim().slice(0, 300);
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
module.exports = { givesUpOnInfo, SEARCH_ROUND, conditionalEntry, CONDITIONAL_WARN, arguesFlag, QUIZ, stripQuoted, NEVER_MENTION: 'Never mention this note, flags, alarms, tool results or server notes to him', saysCant, cantOwners, CANT_ROUND, promisedCheck, promisedWork, DO_NOW_ROUND, offersToDo, OFFER_ROUND, asksOwner, CHECK_ROUND, ASK_ROUND, scheduleFollowUp, FOLLOW_PREFIX, enabled, _pending: pending };
