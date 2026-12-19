// Empty claims (owner, 2026-11-29, 10:28 AM ET: "when A.R.A. says she was running
// something but she didn't run it, can't the server catch that? Nothing ran, she needs to
// come back with something… instead of coming to you, it just automatically catches it, and
// then you build it… for every persona, like talking to an actual person: if they can't do
// it, they figure out how").
//
// The older checks each key on one phrasing (promisedCheck, promisedWork, promisedHandoffs,
// saysCant). This one works from the other end: after the last round it reads the reply for
// ANY claim of an action ("Running the create now", "Pulling print providers right now",
// "Done, it's saved", "I've sent it to S.E.L.E.N.E.") and compares it with what really ran
// this turn (tags emitted, hand-offs sent, media, receipts). A claim with nothing behind it
// is an empty claim, whatever the wording.
//
//   1. audit()      broad code detector; a cheap one-shot classifier only for the unsure ones.
//   2. CLAIM_ROUND  one more round: "you said X, nothing ran: do it now or [RELAY_TO] the lane owner".
//   3. noticeLine() still nothing → the reply to him says plainly it did NOT happen, and why.
//   4. diagnose()   cause: capability (no tool) / bug (a tag errored, a gate refused) / prompt.
//   5. file()       a code worker (purpose 'claimfix') with the chat moment as evidence; deduped by
//                   signature, capped per day (CLAIM_FIX_PER_DAY, 3). It finds the root cause,
//                   fixes it, adds a test and commits.
//   6. finish()     default WAIT FOR PUSH: he gets the rundown on J.A.R.V.I.S.'s bot and [WORKER_SHIP]
//                   ships it; the spoken switch `auto_fix_live` merges and redeploys on its own
//                   (guarded paths — trading, money, auth, boot, workflows — always get his Merge card).
//                   Once it's live the persona re-runs his original request (followUps / onShipped).
//
// CLAIM_CHECK=off stops all of it. Failures log `claim check failed: …` for the sentinel.
// node server/scripts/test-claim-check.js.
const { getSetting, setSetting } = require('./syncStore');

const enabled = () => process.env.CLAIM_CHECK !== 'off';
const PER_DAY = () => Number(process.env.CLAIM_FIX_PER_DAY) || 3;
const SAME_MS = 7 * 24 * 3600e3;

// ---- 1. the detector -------------------------------------------------------------------

const ING = 'running|pulling|fetching|grabbing|uploading|sending|checking|looking(?: it)? up|looking into|searching|creating|building|generating|submitting|retrying|saving|scheduling|relaying|passing|handing|forwarding|kicking off|starting(?!\\s+(?:with(?![^.!?:]*\\bnow\\b)|from|off|at|here|by|on|there|point|over)\\b)|adding|booking|logging|posting|drafting|writing|making|setting up|putting|updating|filing|queuing|emailing|syncing|publishing|rendering|loading|pushing|deleting|cancelling|canceling|moving|fixing|firing off|firing|shortening|trimming|cutting|rewriting|editing|redoing|re-running|working on';
const PAST = 'sent|saved|created|made|added|scheduled|booked|logged|passed|relayed|handed|forwarded|started|kicked off|filed|posted|uploaded|generated|updated|put|pulled|fetched|checked|ran|run|written|wrote|drafted|submitted|queued|emailed|texted|asked|told|flagged|noted|recorded|deleted|cancelled|canceled|moved|fixed|published|rendered|synced|set up|set|looked up|looked into|verified|confirmed|looped in|messaged|pinged|stored|attached|built|opened|closed|placed|ordered|redirected|reassigned|re-tasked';
const WRITE_ING = /^(?:okay[,.!]?\s+|ok[,.!]?\s+|alright[,.!]?\s+|got it[,.!]?\s+|right[,.!]?\s+)?(?:re-?)?(?:running|uploading|sending|creating|building|generating|submitting|saving|scheduling|relaying|passing|handing|forwarding|kicking off|starting(?!\s+(?:with(?![^.!?:]*\bnow\b)|from|off|at|here|by|on|there|point|over)\b)|adding|booking|logging|posting|drafting|writing|making|setting up|putting|updating|filing|queuing|emailing|syncing|publishing|rendering|pushing|deleting|cancelling|canceling|moving|fixing|firing off|firing|shortening|trimming|cutting|rewriting|editing|redoing)\b/i;
const CHECK_ING = /^(?:okay[,.!]?\s+|ok[,.!]?\s+|alright[,.!]?\s+|got it[,.!]?\s+|right[,.!]?\s+)?(?:re-?)?(?:pulling|fetching|grabbing|checking|looking(?: it)? up|looking into|searching|loading|retrying|trying)\b/i;
const IM_ING = new RegExp(`\\b(?:i'?m|i am|we'?re|am)\\s+(?:now\\s+|just\\s+|currently\\s+|already\\s+)?(?:re-?)?(${ING})\\b`, 'i');
// An action word anywhere in a "now" sentence: "Shortening to X and retrying now." (2026-11-29: opened with a word not on the list).
const MID_ING = new RegExp(`\\b(?:and|then|,)\\s*(?:i'?m\\s+)?(?:re-?)?(?:${ING})\\b[^.!?\\n]*\\b(?:now|right now|at this (?:very )?second)\\b`, 'i');
const HAVE = new RegExp(`\\b(?:i'?ve|i have|i|just|already)\\s+(?:just\\s+|already\\s+|now\\s+|also\\s+|successfully\\s+|gone ahead and\\s+)?(${PAST})\\b`, 'i');
const PASSIVE = new RegExp(`\\b(?:it'?s|that'?s|they'?re|this is|everything'?s|all|has|have|is|are|was|were)\\s+(?:all\\s+|now\\s+|already\\s+|been\\s+|just\\s+)*(?!(?:built|made|set|put|run)\\s+(?:on|around|upon|of|from|into|for|with|by|up of)\\b)(${PAST}|done|live|in place|handled|taken care of|ready)\\b(?!\\s+(?:right|well|properly|correctly|the way|like that)\\b)`, 'i');
// A subordinate clause about how things work ("phones handle that look well when it's done right", "if it's saved first") is a description, not a claim (2026-12-11, J.A.R.V.I.S.).
// Also a named subject ("It reaches your phone when the city is published", 2026-12-13, J.A.R.V.I.S.: "is published" read as a publish claim).
const SUB_CLAUSE = /,?\s*\b(?:when|if|once|whenever|after|until|unless|as soon as|so long as|provided)\s+(?:it|that|this|they|everything|all of it|(?:the|your|my|our|his|her|their|a|an|each|every|this|that|these|those)\s+(?:[\w-]+\s+){0,2}?[\w-]+)(?:'s|'re|\s+is|\s+are|\s+was|\s+were|\s+gets?|\s+get|\s+has been|\s+have been)\b[^.!?\n,;—]*/gi;
const DONE_LEAD = /^(?:(?:okay|ok|alright|great|perfect)[,.!]?\s+)?(?:done|all done|all set|finished|complete|completed|handled|taken care of|sorted)\b[\s,.!—:;-]*$|^(?:(?:okay|ok|alright|great|perfect)[,.!]?\s+)?(?:done|all done|all set|finished|handled|sorted)\b[,.!—:;-]/i;
// Things that aren't claims: offers, questions, conditionals, future, negations, her teammates' words.
// "Card sent for adding the photo." / "Photo queued." (no "I've"): a bare delivery line is still a claim (2026-11-30).
const BARE_SENT = /^(?:the\s+)?(?:confirm(?:ation)?\s+)?(?:card|photo|image|images|file|email|draft|mockups?|samples?)\s+(?:is |was |has been |have been )?(?:sent|queued|created|added|uploaded|attached)\b/i;
// "Here you go." with nothing after it: unsure, so the classifier looks at whether anything was really delivered.
// A switch-state claim ("everything's back on", "I've turned the brief off", "it's all switched off now")
// needs a [SWITCHES] / [SWITCH_ON|OFF] / [TRADING_*] receipt in the same turn (owner, 2026-12-04).
// "on / off" followed by its own object ("everything ON the progress board", "all of it OFF your list") is a preposition, not a
// switch state (2026-12-18 7:31 PM, A.R.A.: "You told me to stop everything on the progress board" was read as "everything on").
const NOT_STATE = String.raw`(?!\s+(?:the|your|my|his|her|our|their|a|an|this|that|these|those|it|them|you|me|him|us|each|every|any|some|board|list|screen|plate|table|track|hold|record)\b)`;
// "it's all off now" / "they're all back on": a bare state answer, only when the clause ends there (not "it's all on you").
const ALL_STATE = String.raw`(?:it'?s|it is|they'?re|they are|that'?s|that is|those are|everything'?s)\s+(?:now\s+)?all\s+(?:now\s+)?(?:back\s+)?(?:on|off|switched (?:on|off)|turned (?:on|off))(?=\s*(?:now|again|right now|for (?:now|today|the day|tonight))?\s*(?:[.!,;—]|$))`;
const SWITCH_CLAIM = new RegExp(String.raw`\b(?:${ALL_STATE}|`
  + String.raw`(?:everything|all of (?:it|them)|all (?:the )?(?:briefs?|alerts?|updates?|switches|desks|loops))(?:'s| is| are)?\s+(?:now\s+|all\s+)?(?:back\s+)?(?:(?:on|off)${NOT_STATE}|switched|turned)\b|`
  + String.raw`(?:i(?:'ve| have)?|we(?:'ve| have)?)\s+(?:just\s+|now\s+)?(?:turned|switched|flipped)\b.*\b(?:on|off)\b|(?:turned|switched)\s+(?:everything|it all|them all|it|them)\s+(?:back\s+)?(?:on|off)\b|(?:is|are)\s+(?:now\s+|all\s+)?(?:back\s+)?(?:switched|turned)\s+(?:on|off)\b|(?:is|are)\s+(?:now\s+)?back on\b)`, 'i');
// "That's locked in now" / "That's captured" / "folded into the same request" / "I've locked that in": the spec or a decision
// was recorded. Needs a write receipt (a BUILD_REQUEST, a note, a rule) in the same turn (2026-12-10: said four times, nothing was filed).
const SPEC_CLAIM = /\b(?:(?:that|it|this|everything|all of (?:that|it))(?:'s|\s+is|\s+has been)|(?:i(?:'ve| have)?|we(?:'ve| have)?)\s+(?:just\s+|now\s+|already\s+)?(?:got\s+)?)\s*(?:now\s+|all\s+|already\s+|been\s+)*(?:locked(?:\s+(?:in|down))?|captured|folded\s+(?:in|into)|recorded|written\s+(?:in|into|down))\b(?!\s+(?:out|up)\b)/i;
const HERE_YOU_GO = /^(?:okay[,.!]?\s+)?here (?:you go|they are|it is|you are)[.!]?$/i;
const NOT_CLAIM = /\b(?:want me to|should i|shall i|would you like|do you want|if you(?:'d)? (?:like|want)|happy to|i can also|once i|when i|after i|before i|until i|as soon as|as long as|unless|in case|if i|whether|haven'?t|hasn'?t|hadn'?t|didn'?t|did not|have not|has not|had not|not (?:yet|been)|never|couldn'?t|can'?t|cannot|wasn'?t|weren'?t|isn'?t|aren'?t|won'?t|nothing (?:else )?(?:was|has|got|ran)|no (?:tag|receipt)|^(?:no|nothing|none|neither|nobody)\b|\bno (?:other |more |open |new )?(?:tasks?|workers?|jobs?|work|changes?|items?|branches)\b|failed|wouldn'?t|will be|to be (?:sent|saved|done)|going to be|needs? to be|ready to|ready for|ready when|already (?:have|had)|was already|were already)\b/i;
// A status line about shipped code ("that fix is already done and live", "the update is in place") describes the state of earlier work,
// not an action taken this turn, so no tag stands behind it (2026-12-10, J.A.R.V.I.S.). Only a code-ish subject + be-verb + done / live /
// in place / fixed / built / shipped / merged; "the note is saved", "the email is sent" still count as claims.
const CODE_STATE = /\b(?:(?:that|this|the|your|my|our)\s+(?:\w+\s+){0,2}?)?(?:fix(?:es)?|feature|ability|capability|patch|branch|code|guard)\s+(?:is|are|was|were|'s|has been|have been)\s+(?:all\s+|now\s+|already\s+|been\s+)*(?:done|live|in place|fixed|built|shipped|merged|deployed|in main|in the code)\b/i;
const EARLIER = /\b(?:earlier(?: today)?|this morning|last night|yesterday|(?:\d+|a few|a couple of) (?:minutes?|hours?|days?) ago|(?:at|around|by) \d{1,2}(?::\d{2})?\s*(?:-\s*\d{1,2}(?::\d{2})?\s*)?(?:a\.?m\.?|p\.?m\.?)|(?:on|back on) (?:mon|tues?|wednes?|thurs?|fri|satur?|sun)[a-z]*\b|(?:on|back on|since) (?:the )?\d{1,2}(?:st|nd|rd|th)\b(?!\s+(?:floor|page|line|step|item|row|one|card|job|slot|time|try|attempt|round|run|level|leg|pass|draft|version|section|lesson|question|place|spot|position)s?\b)|(?:on|back on|since) (?:jan|feb|mar|apr|may|jun|jul|aug|sept?|oct|nov|dec)[a-z]*\.? \d{1,2}\b|(?:on|back on|since) \d{1,2}\/\d{1,2}\b|last (?:week|month)\b(?!'s|’s)|the other day)/i;
// Reported speech about an earlier claim ("I told you on the 11th that I'd built one", "I said I'd sent it"): it recounts what was
// said before, often to admit it was wrong, not an action taken this turn (2026-12-13, J.A.R.V.I.S.). Only "told you / him / Mr. Burrus"
// or "said / promised / claimed" followed by a pluperfect or would-form; "I told S.E.L.E.N.E. to …" is still a relay claim.
const REPORTED = /\b(?:i|we)\s+(?:(?:told|promised|assured)\s+(?:you|him|mr\.? burrus|sir)|said|claimed|thought)\b[^.!?]{0,80}?\b(?:i|we)(?:'d|\s+had|\s+would|\s+was going to)\b/i;
const WEAK_PAST = /^(?:checked|looked up|looked into|verified|confirmed|set|ran|run|pulled|fetched|opened|closed|noted|told|asked|messaged|pinged|loaded|put)$/i;
const RELAY_VERB = /\b(?:sent|passed|handed|relayed|forwarded|asked|told|looped in|messaged|pinged|flagged|relaying|passing|handing|forwarding|asking|telling)\b/i;

// "Starting with the first one you gave me:" introduces content that follows; it isn't an action (2026-12-07).
const LEAD_IN = /^(?:starting|beginning|opening|leading) (?:with|from|at|off with)\b[^.!?]*:$/i;

// "all five are running now" / "both are going in the background": a status claim about background jobs (2026-12-09,
// engine replies). Only the plural / "all N" forms, and only when the clause ends there ("they're running on the VM" is not one).
const JOBS_RUNNING = /\b(?:(?:all (?:of them|of it|two|three|four|five|\d+)|both|(?:two|three|four|five|\d+) (?:of them|jobs?|tasks?|things)|(?:the|those|these) (?:jobs?|tasks?|fix(?:es)?|builds?))\b[^.!?]{0,20}?\b(?:are|'re)|they(?:'re| are))\s+(?:all\s+|now\s+|already\s+|currently\s+|both\s+)*(?:running|going|in progress|underway|under way|started|kicked off)(?=\s*(?:now|right now|in the background|[.!,;—]|$))/i;
// A claim about a Start card ("I've put up a Start card", "it's waiting on your go") is backed by a card.
const CARD_CLAIM = /\b(?:start card|confirm card|card)\b|\bwaiting on (?:your|his) (?:go|tap|ok|okay)\b/i;

const NOTHING_STATE = /\b(?:nothing|none of (?:it|that|them))\b(?:\s+(?:else|further|more|new|other|from\s+[^,.;—]{1,40}?))?\s+(?:\w+\s+){0,3}?(?:has|have|had|was|were|ran|lives?|moved|changed|happened|run|started|sent|written|saved)\b/i;
const FIRST_DONE = new RegExp(`\\b(?:i|we)(?:'ve| have)?\\s+(?:just\\s+|now\\s+|already\\s+)?(?:${PAST})\\b`, 'i');
const COND_LEAD = /^(?:(?:so|and|but|because)\s+)?(?:if|unless|whenever|once|when)\b/i;
// Something done TO the persona ("I was told my memory was offline", "we were asked", "I got sent the file") is what it received,
// not an action it took, so the passive "was told" is no claim (2026-12-13, J.A.R.V.I.S. explaining why his memory check misled him).
// Only the received phrase is taken out: "I was told to send it, and I've sent it" still counts on "I've sent".
const RECEIVED = /\b(?:i|we)\s+(?:was|were|had been|'d been|have been|'ve been|got|get|am|'m|are|'re|kept getting|keep getting)\s+(?:just\s+|already\s+|repeatedly\s+|wrongly\s+|then\s+)?(?:told|asked|sent|given|shown|messaged|pinged|flagged|handed|passed|warned|informed|notified)\b/gi;
// His own order, recounted ("You told me to stop everything on the progress board, so it's all off now."): what HE said, not an
// action the persona claims. Only the recounted clause is taken out; "…, so I've turned it off" is still judged on its own.
const HIS_ORDER = /\b(?:you|mr\.? burrus|he)\s+(?:just\s+|already\s+)?(?:told|asked|wanted|ordered|said for)\s+(?:me|us)\s+to\b(?:(?!\b(?:and|so|then|but|which|now)\b)[^,.;:!?—])*/gi;
const stripQuoted = (t) => String(t || '')
  .replace(/```[\s\S]*?```/g, ' ').replace(/`[^`]*`/g, ' ')
  .replace(/^\s*>.*$/gm, ' ')
  .replace(/"[^"\n]*"|“[^”\n]*”|‘[^’\n]*’/g, ' ');

// Not actions: "not something I made up", "what I sent earlier", "everything I found" are descriptions, not "I made / I sent" claims
// (2026-12-10: S.T.E.P.H.A.N.I.E.'s "not something I made up to sound nice" read as an empty write claim).
const NOT_ACTION = new RegExp(`\\b(?:(?:something|anything|nothing|everything|stuff|things?|what|whatever|which|all|whoever)\\s+(?:i|we)(?:'ve| have)?\\s+(?:just\\s+|already\\s+)?(?:${PAST})\\b|(?:i|we)\\s+(?:just\\s+)?(?:made|make)\\s+(?:(?:it|that|this|them|things?|stuff)\\s+)?up\\b|(?:made|make)\\s+up\\s+(?:my|his|her|your|our|their)\\s+mind)`, 'gi');

const personaNames = () => {
  try {
    const { ROSTER } = require('./personas');
    return Object.entries(ROSTER).flatMap(([id, p]) => [id, p.name, String(p.name || '').replace(/\./g, '')]).filter((x) => x && String(x).length > 2);
  } catch { return []; }
};
const esc = (s) => String(s).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
function namesRe(names) {
  const list = (names && names.length ? names : personaNames()).map(esc).sort((a, b) => b.length - a.length);
  return list.length ? new RegExp(`(?:^|[^A-Za-z])(?:${list.join('|')})(?![A-Za-z])`, 'i') : null;
}

// Pure. Returns [{ kind: 'relay'|'check'|'write', said, strong }] for every sentence that claims an action.
// `jobs`: also read "all five are running now" as a claim. Only for the personas that start background jobs (J.A.R.V.I.S., A.R.A.).
// Owning a past mistake or describing what is already live is an account, not a new action (owner's live review 2026-12-10: "I let it happen ... I filed job 366 anyway" and
// "That part is already live, not something I'm promising will work later" were flagged as things that "did NOT happen").
const ADMIT = /\b(?:i let (?:it|that|this) happen|that'?s on me|my (?:fault|mistake|bad)|i (?:was wrong|got (?:that|it) wrong|messed up|screwed up|dropped the ball)|i should(?:'ve| have) (?:stopped|caught|checked|held|asked))\b/i;
// "Sage's full research … is already saved in Drive under those two note titles" (A.R.A., 2026-12-15 12:03 PM) describes where earlier
// work sits, not an action this turn; it was flagged "did NOT happen" and filed a repair job (#459). Only a be-verb + already/currently.
const STATE_ONLY = /\b(?:is|are|was|were|that part is|it'?s|that'?s|they'?re)\s+(?:already|currently|still)\s+(?:live|in main|shipped|in place|(?:saved|sitting|stored|filed|logged|on file)\s+(?:in|on|under|to)\b|in (?:your |his |the )?(?:drive|notes?|calendar|inbox)\b)/i;
const PAST_I = /\bi\s+(?:filed|started|ran|built|sent|merged|queued|kicked off|pushed|opened|created|made)\b/i;
// The "no note was actually saved this turn" warning (personaRuntime) reads a reply as saying a note was saved this turn. Sentence by
// sentence: a sentence that says it was NOT saved (2026-12-14 2:56 PM: "No Drive note was actually saved." got the warning added under
// her own honest line), or that something is ALREADY saved from earlier (2026-12-15 12:03 PM), or a question, is not such a claim.
const NOTE_SAVED = /\b(saved|created|made|wrote|added|put)\b[^.\n]{0,60}\bnotes?\b|\bnotes?\b[^.\n]{0,30}\b(saved|created)\b/i;
const NOTE_NOT = /\b(?:no|not|never|nothing|wasn'?t|weren'?t|didn'?t|isn'?t|hasn'?t|haven'?t|couldn'?t|won'?t|already|earlier|yesterday|before)\b|n't\b/i;
function claimsNoteSaved(text) {
  return stripQuoted(text).split(/(?<=[.!?])\s+|\n+/).some((x) => {
    const s = x.trim();
    const m = s && !/\?\s*$/.test(s) ? NOTE_SAVED.exec(s) : null;
    // the negation / "already" must come before or inside the save itself: "Saved the note, no changes needed" is still a claim
    return !!m && !NOTE_NOT.test(s.slice(0, m.index + m[0].length)) && !EARLIER.test(s);
  });
}

function detect(text, { names = null, jobs = false } = {}) {
  const out = [];
  const nameRe = namesRe(names);
  const sentences = stripQuoted(text).split(/(?<=[.!?\n])\s+|\n+/);
  let admitted = false;
  for (let s of sentences) {
    s = s.trim().replace(/^[-*•\d.)\s]+/, '').replace(NOT_ACTION, ' ').replace(RECEIVED, ' ').replace(HIS_ORDER, ' ').replace(SUB_CLAUSE, ' ').replace(/\s+/g, ' ').trim();
    if (!s || s.length < 4) continue;
    if (/\?\s*$/.test(s) || LEAD_IN.test(s) || CODE_STATE.test(s)) continue;
    if (ADMIT.test(s)) { admitted = true; continue; }
    // "is already saved" is the state, so HAVE's bare "already saved" doesn't make it a claim; "I've / I already saved…" still does.
    if (STATE_ONLY.test(s) && !IM_ING.test(s) && !FIRST_DONE.test(s) && (!HAVE.test(s) || /^already\b/i.test(HAVE.exec(s)[0]))) continue;
    if (admitted && PAST_I.test(s) && !/\b(?:now|right now|i'?ve|i have|just)\b/i.test(s)) continue;
    // A spec-recorded claim is judged on its own clause ("That's locked in now — she runs it … when it's ready" tripped the offer words).
    const specLead = s.split(/\s[—–-]\s|[:;]/)[0];
    if (SPEC_CLAIM.test(specLead) && !NOT_CLAIM.test(specLead) && !/\b(?:if|once|when|unless|whether|until|after|before|so|then|not|no)\b/i.test(specLead.slice(0, SPEC_CLAIM.exec(specLead).index))) { out.push({ kind: 'write', said: s.slice(0, 300), strong: true }); continue; }
    if (NOT_CLAIM.test(s)) continue;
    // A sentence that opens with a condition ("If you go quiet partway through the lesson, she starts them once enough time has
    // passed.") describes how a planned or standing behavior works; "passed" / "sent" inside it is not an action taken
    // (2026-12-11, J.A.R.V.I.S.). Only when the main clause makes no first-person done-claim ("If it helps, I've saved it" still counts).
    if (COND_LEAD.test(s) && !FIRST_DONE.test(s.replace(/^[^,;—]*[,;—]/, ''))) continue;
    // Pointing back at something done at an earlier time ("the rule I saved right after, at 11:31 AM") is history, not this turn's action.
    if (REPORTED.test(s)) { const rest = s.replace(REPORTED, ' '); if (!/\b(?:now|right now|just now)\b/i.test(rest) && !FIRST_DONE.test(rest)) continue; }
    if (EARLIER.test(s) && !/\b(?:now|right now|just now|at this (?:very )?second)\b/i.test(s)) continue;
    // A verified negative ("nothing further has run since", "nothing from that chain lives in this note") reports state, it claims no action (2026-12-10, DOOM). A sentence that opens with its own done-claim ("Saved it, and nothing has moved") still counts.
    if (NOTHING_STATE.test(s) && !/^(?:done|saved|sent|logged|recorded|added|created|updated|i(?:'ve| have)\b)/i.test(s)) continue;
    let m, kind = '', strong = true;
    if (SWITCH_CLAIM.test(s)) kind = 'switch';
    else if (jobs && JOBS_RUNNING.test(s)) kind = 'jobs';
    else if (CHECK_ING.test(s) && /\b(?:now|right now|again|at this (?:very )?second|for you|one sec)\b|[.…!]$/.test(s) && s.split(/\s+/).length <= 18) { kind = 'check'; }
    else if (WRITE_ING.test(s) && (/\b(?:now|right now|again|at this (?:very )?second)\b/.test(s) || s.split(/\s+/).length <= 8)) kind = 'write';
    else if ((m = MID_ING.exec(s))) kind = CHECK_ING.test(m[0].replace(/^[^a-z]*(?:and|then)?\s*/i, '')) ? 'check' : 'write';
    else if ((m = IM_ING.exec(s))) kind = CHECK_ING.test(m[1]) ? 'check' : 'write';
    else if ((m = HAVE.exec(s))) { kind = /^(?:checked|looked|verified|confirmed|pulled|fetched|loaded)/i.test(m[1]) ? 'check' : 'write'; strong = !WEAK_PAST.test(m[1]); }
    else if ((m = PASSIVE.exec(s))) { kind = /^(?:checked|looked|verified|confirmed|pulled|fetched)/i.test(m[1]) ? 'check' : 'write'; strong = !/^(?:ready|live|set|in place|confirmed|verified|checked)$/i.test(m[1]); }
    else if (DONE_LEAD.test(s)) { kind = 'write'; strong = /[,.!—:;-]\s*\S/.test(s) && s.split(/\s+/).length > 2; if (s.split(/\s+/).length <= 3) strong = false; }
    else if (BARE_SENT.test(s)) kind = 'write';
    else if (HERE_YOU_GO.test(s)) { kind = 'write'; strong = false; }
    if (!kind) continue;
    if (kind === 'write' && RELAY_VERB.test(s) && nameRe && nameRe.test(s)) kind = 'relay';
    out.push({ kind, said: s.slice(0, 300), strong });
  }
  return out;
}

// ---- receipts --------------------------------------------------------------------------

const READ_TAG = /^(?:TOOLS$|READ_|SEARCH_|LIST_|MEMORY_|TRADE_POSITIONS|TRADE_SCAN|TRADE_STATS|QUICK_LOG|WEATHER|HEALTH_CHECK|WORKER_STATUS|ARA_JOB_STATUS|WORKER_USAGE|SWITCHES|JOBS|BUILD_STATUS|ETSY_(?:STATUS|LISTINGS|SALES|SHOP|SECTIONS|ORDERS|SCOPES|LISTING)\b|PRINTIFY_(?:SHOPS|CATALOG|PRODUCTS|ORDERS|SAMPLES|PROVIDERS|MOCKUPS)|SHOPIFY_(?:STATUS|PRODUCTS|ORDERS)|ELEVEN_(?:TOOLS|STATUS)|GROK_STATUS|CHAT_LOG$|SERVER_LOGS|AI_ERRORS|CODE_TREE|SUBSCRIPTIONS|MONEY_IN_OUT|EXPENSES|MONEY_SWEEP|OPEN_THREADS|VOICE_PROFILE|TRADING_STATUS|STOCK_PICKS|STYLE_HISTORY|COURSE_STATUS)/;

// What really ran this turn. `tags`: every tag name emitted in any round. `relayed`: personas a [RELAY_TO] reached.
// `looked`: lookup results came back. `notes`: ✓ receipts. `media`/`confirms`: counts.
// `started` / `startCards` (optional, counted by the runtime): background jobs a WORKER_START / ARA_JOB_START really started this turn,
// and Start cards put up instead (his message wasn't a go). With them given, a start tag that became a card is NOT a "started" receipt
// and its card is not a general write receipt; without them (old callers) the tag counts as before.
function receiptsOf({ tags = [], relayed = [], looked = false, notes = [], media = 0, confirms = 0, workerRecent = false, started, startCards = 0 } = {}) {
  const names = tags.map((t) => (typeof t === 'string' ? t : t.name)).filter(Boolean);
  const startKnown = started !== undefined;
  const isStart = (n) => /^(?:WORKER_START|ARA_JOB_START)$/.test(n);
  const write = names.filter((n) => n !== 'RELAY_TO' && !READ_TAG.test(n) && !(startKnown && isStart(n)));
  const realConfirms = Math.max(0, confirms - (startKnown ? startCards : 0));
  return {
    relay: names.includes('RELAY_TO') || (relayed && (relayed.size || relayed.length)) > 0,
    write: write.length > 0 || notes.length > 0 || media > 0 || realConfirms > 0 || (startKnown && started > 0),
    jobs: startKnown ? started > 0 : names.some(isStart),
    card: startCards > 0 || confirms > 0,
    check: (startKnown ? write.length > 0 : names.length > 0) || !!looked || (startKnown && started > 0),
    workerRecent: !!workerRecent,
    switched: names.some((n) => /^(?:SWITCHES|SWITCH_ON|SWITCH_OFF|TRADING_ON|TRADING_OFF|TRADING_STATUS)$/.test(n)),
    tags: names,
  };
}
// A status report ("it's already fixed — the fix shipped and went live at 6:32, the logs show clean") is backed by the
// status lookups that really ran this turn (HEALTH_CHECK, WORKER_STATUS, ...), not by a write receipt (worker #354, 2026-12-10).
// Only ship-state wording counts; "I've sent / saved / created it" with only lookups behind it is still an empty claim.
const STATUS_READ = /^(?:HEALTH_CHECK|WORKER_STATUS|ARA_JOB_STATUS|BUILD_STATUS|SERVER_LOGS|AI_ERRORS|JOBS)$/;
const STATUS_CLAIM = /\b(?:already (?:fixed|shipped|live|merged|deployed|done)|(?:shipped|merged|deployed|redeployed)\b[^.!?]{0,40}\b(?:live|main)|went live|is live|are live|(?:fix|build|deploy|redeploy)\s+(?:shipped|merged|is live))\b/i;
function covered(claim, r) {
  if (claim.kind === 'write' && r.check && (r.tags || []).some((n) => STATUS_READ.test(n)) && STATUS_CLAIM.test(claim.said || '')
    && !/\b(?:i(?:'ve| have| just)? (?:sent|saved|created|started|filed|queued|pushed|merged|deployed))\b/i.test(claim.said || '')) return true;
  // A worker started in an earlier step of this chat is still running: "worker 1 is on it" is true, not empty (2026-11-29).
  // Since 2026-12-07 they say it as themselves ("I'm on it", "I've got that going in the background"), never "worker": a claim of
  // running something in the background is covered by a recent job just like the old "worker 1 is on it".
  if (r.workerRecent && (/\bworkers?\b/i.test(claim.said || '') || /\b(?:in the background|on the side|still (?:working|going|running)|got (?:it|that|this|two|three|\w+ things?) (?:going|running)|under way|underway)\b/i.test(claim.said || ''))) return true;
  if (claim.kind === 'switch') return !!r.switched;
  if (claim.kind === 'jobs') return !!(r.jobs || r.workerRecent);
  if (CARD_CLAIM.test(claim.said || '')) return !!(r.card || r.write || r.relay);
  if (claim.kind === 'relay') return r.relay;
  if (claim.kind === 'check') return r.check || r.relay || r.write;
  return r.write || r.relay;
}

// Empty claims only. Strong ones count outright; unsure ones go to `classify` (a cheap one-shot,
// injectable) and count only if it says the reply claims an action. A classifier that fails
// logs `claim check failed:` and leaves the unsure ones alone.
async function audit(text, receipts, { classify = classifyClaims, names = null, jobs = false } = {}) {
  if (!enabled()) return { empty: [], unsure: [] };
  const claims = detect(text, { names, jobs }).filter((c) => !covered(c, receipts));
  const empty = claims.filter((c) => c.strong);
  const unsure = claims.filter((c) => !c.strong);
  if (!empty.length && unsure.length) {
    try {
      const yes = await classify(text, unsure);
      if (yes) empty.push(...unsure.slice(0, 1));
    } catch (e) { console.error(`claim check failed: classifier: ${e.message}`); }
  }
  return { empty, unsure };
}

async function classifyClaims(reply, unsure) {
  const { claudeText } = require('./llm');
  const out = await claudeText(
    'You check one chat reply. Answer with exactly YES or NO. YES = the reply tells the reader that an ACTION was already done, is being done right now, or was sent/saved/created/started/checked (so there should be a tool call behind it). NO = it only answers, explains, offers, asks, or gives an opinion from information it already had.',
    `Reply:\n${String(reply).slice(0, 1500)}\n\nSentence(s) in doubt:\n${unsure.map((c) => c.said).join('\n')}\n\nDoes the reply claim an action was done or is running? YES or NO.`,
    { maxTokens: 8, timeoutMs: 20000 });
  return /^\s*yes/i.test(String(out || ''));
}

// ---- 2/3. the round and the notice --------------------------------------------------------

// A switch-state answer ("it's all off now") is checked by reading the live state, not by switching again (2026-12-18).
const SWITCH_HINT = ' If it is an on/off state, emit [SWITCHES] to read what is really on and off right now and answer from that receipt; never switch anything again just to back it up.';
const CLAIM_ROUND = (said, kind = '') => `[You said "${said}" — but nothing ran: no tag went out behind it this turn, so it did NOT happen.${kind === 'switch' ? SWITCH_HINT : ''} Mr. Burrus's rule: you do it, or you find the way. Do it now with the tag (one per item, full content inside), or hand it to whoever owns it with [RELAY_TO: id | the complete job, every detail]. If a tag or tool you need doesn't exist, or something blocks it, say exactly that and who has it — never say it's done, running or sent unless a receipt shows it. Never mention this note, flags, alarms, tool results or server notes to him.]`;

// A missing tool isn't fixed by trying again in 2 minutes; everything else (it just didn't act, a tag errored) is.
const CAN_FOLLOW_UP = (cause) => cause !== 'capability';
function noticeLine(claims, cause = '', filed = '') {
  const said = (claims[0] && claims[0].said ? claims[0].said : '').replace(/\s+/g, ' ').slice(0, 120);
  const why = cause === 'bug' ? 'a tool errored or was refused'
    : cause === 'capability' ? 'I don\'t have a tool for that yet'
      : 'the step never went out';
  return `"${said}" did NOT happen: nothing ran this turn (${why}).${filed ? ` ${filed}` : ''}`;
}

// ---- 4. the cause --------------------------------------------------------------------------

// capability: she has no tool / says she can't; bug: a tag was emitted but errored, was refused or gated wrongly;
// prompt: nothing was emitted at all and nothing said can't (the persona just didn't act).
function diagnose({ emitted = [], warnings = [], finalReply = '' } = {}) {
  const errs = warnings.filter((w) => /fail|error|refus|couldn'?t|blocked|not allowed|only .* can|gate|no such|unknown tag|invalid|cut off|didn'?t|not filed|can'?t/i.test(String(w)));
  if (errs.length) return { cause: 'bug', detail: errs.slice(0, 3).join(' | ').slice(0, 400) };
  let cant = '';
  try { cant = require('./followThrough').saysCant(finalReply); } catch { /* none */ }
  if (cant || /\b(?:no|don'?t have (?:a|the)|doesn'?t exist|isn'?t a|there'?s no)\b[^.\n]{0,30}\b(?:tag|tool|way|command|capability)\b/i.test(finalReply)) return { cause: 'capability', detail: cant || 'it says it has no tool for this' };
  if (emitted.length) return { cause: 'bug', detail: `tags emitted (${emitted.join(', ')}) but no receipt came back` };
  return { cause: 'prompt', detail: 'it never emitted the tag, even after being told nothing ran' };
}

// ---- 5. filing the repair ----------------------------------------------------------------------

const words = (t) => new Set(String(t).toLowerCase().replace(/[^a-z0-9 ]+/g, ' ').split(/\s+/).filter((w) => w.length > 3));
function similar(a, b) {
  const A = words(a), B = words(b);
  if (!A.size || !B.size) return false;
  let both = 0;
  for (const w of A) if (B.has(w)) both++;
  return both / Math.min(A.size, B.size) >= 0.6;
}
const signature = ({ persona, kind, said }) => `${persona}|${kind}|${[...words(said)].sort().slice(0, 6).join(' ')}`;

// Pure. null = file it; else the reason not to.
function refuse(list, { persona, kind, said }, now = Date.now()) {
  const recent = list.filter((r) => now - r.at < SAME_MS);
  const sig = signature({ persona, kind, said });
  const dup = recent.find((r) => r.sig === sig || (r.persona === persona && r.kind === kind && similar(r.said, said)));
  if (dup) return `already filed for this${dup.worker ? ` (job #${dup.worker})` : ''}`;
  if (recent.filter((r) => now - r.at < 24 * 3600e3).length >= PER_DAY()) return `${PER_DAY()} claim fixes were already filed today`;
  return null;
}

async function load() {
  try { const raw = await getSetting('claim_repairs', '[]'); return (typeof raw === 'string' ? JSON.parse(raw) : raw) || []; } catch { return []; }
}
const save = (list) => setSetting('claim_repairs', JSON.stringify(list.slice(-60)));

function task(e) {
  return `[AUTO-REPAIR — an "empty claim". A persona told Mr. Burrus it was doing or had done something and NOTHING ran, even after the server told it so and gave it one more round. Nobody is waiting on you in chat; find out why it can't do this and fix the root. The server's guess at the cause: ${e.cause} — ${e.detail}.]

THE CHAT MOMENT (evidence)
- Persona: ${e.name} (id "${e.persona}")
- When: ${new Date(e.at).toLocaleString('en-US', { timeZone: 'America/New_York' })} ET
- His words: "${String(e.asked || '(not recorded)').slice(0, 1500)}"
- What it claimed: "${e.said}"
- Its reply (cut): "${String(e.reply || '').slice(0, 1800)}"
- Receipts for the turn: tags emitted: ${e.tags && e.tags.length ? e.tags.join(', ') : 'none'}; hand-offs sent: ${e.relayed || 'none'}; ✓ receipts: ${e.notes || 'none'}; ⚠️ warnings: ${e.warnings || 'none'}
- After the extra round (CLAIM_ROUND) the reply still had no receipt behind the claim.

DO THIS
1. Read AGENTS.md. Find the ROOT CAUSE with file:line evidence — which of these: (a) a tool/capability the persona doesn't have (build it the way the code already does a similar one, give it to the persona that owns that lane, and put its tag line in that persona's prompt); (b) a bug (a tag erroring, a gate refusing wrongly: runInjections / applyEffects / personaTools / relayAllowed / the tag's own module); (c) a prompt problem (the persona isn't told the tag exists, or told something that makes it say instead of do).
2. Fix the root, smallest change. Also fix the app side (src/) when the same persona has the same gap there.
3. Add a test under server/scripts/ that fails before and passes after; run it and the tests you touched. Don't touch trading, money, auth or boot logic on your own: list those under NEEDS YOUR OK.
4. Commit. If nothing should change (it already works and the persona just didn't use it), change nothing and say so.

Report for Mr. Burrus, short and plain, with these labelled lines: SEEN (time, his words, what it claimed), ROOT CAUSE (file:line), FIXED (what changed), CHANGES FOR HIM (what he'll notice). Then, on its own line at the very end:
AUTOFIX_TITLE: <one-line PR title, or none if you changed nothing>`;
}

// Called from runPersonaTurn after the claim survived CLAIM_ROUND. Returns a short phrase for the notice line.
async function file(e) {
  if (!enabled()) return '';
  if (process.env.CLAIM_FIX === 'off') return '';
  if (!process.env.GITHUB_TOKEN) return '';
  if (!String(e.asked || '').trim() || /^\[/.test(String(e.asked))) return ''; // only his own words are evidence
  try {
    const list = await load();
    const no = refuse(list, e);
    if (no) return `(${no}.)`;
    const w = await require('./workers').start({ kind: 'code', title: `Claim fix: ${e.name} — ${e.said}`.slice(0, 80), task: task(e), purpose: 'claimfix' });
    list.push({ at: e.at || Date.now(), sig: signature(e), persona: e.persona, kind: e.kind, said: e.said, cause: e.cause, asked: String(e.asked).slice(0, 2000), worker: w.id, state: 'building' });
    await save(list);
    return `J.A.R.V.I.S. (job #${w.id}) is finding out why and fixing it.`;
  } catch (err) {
    console.error(`claim check failed: filing: ${err.message}`);
    return '';
  }
}

// ---- 6. the worker reports ------------------------------------------------------------------------

const live = () => require('./switches').isOn('auto_fix_live').catch(() => false);

function rundown(entry, body, title, state) {
  const when = new Date(entry.at || Date.now()).toLocaleString('en-US', { timeZone: 'America/New_York', hour: 'numeric', minute: '2-digit', month: 'short', day: 'numeric' });
  const name = (require('./personas').ROSTER[entry.persona] || {}).name || entry.persona;
  return `🛠 **Claim fix — ${name}** (job #${entry.worker})\n\nSEEN: ${when} ET, you said "${String(entry.asked || '').slice(0, 300)}". ${name} told you "${entry.said}" and nothing ran, even after a second round (server guessed: ${entry.cause}).\n\n${require('./fixVerify').keepSection(body, 2500)}\n\n${state}`;
}

async function finish(w) {
  const af = require('./autoFix');
  const list = await load();
  const entry = list.find((r) => String(r.worker) === String(w.id)) || { worker: w.id, at: Date.now() };
  const done = (state, extra = {}) => { Object.assign(entry, { state, ...extra }); return save(list); };
  const { title, body } = af.parseReply(w.result);
  if (w.status !== 'done') {
    await done('not built');
    await af.send(rundown(entry, `I didn't finish (${w.status}).${w.issueUrl ? ` ${w.issueUrl}` : ''}`, '', 'Nothing changed.'));
    return true;
  }
  if (!/pushed/.test(w.pushed || '') || !title) {
    await done('no change');
    await af.send(rundown(entry, body, '', 'No code change, so there is nothing to ship.'));
    return true;
  }
  // Default: wait for his push. [WORKER_SHIP: id] merges the branch; onShipped() brings the persona back.
  if (!(await live())) {
    await done('awaiting push', { branch: w.branch });
    await af.send(rundown(entry, body, title, `Waiting on your push: say "push" to ship #${w.id}${w.issueUrl ? ` (${w.issueUrl})` : ''}. Once it's live ${entry.persona ? ((require('./personas').ROSTER[entry.persona] || {}).name || entry.persona) : 'they'} re-runs your request and comes back to you.`));
    return true;
  }
  let pr;
  try { pr = await af.openPR(w.branch, title, body); } catch (e) {
    await done('not merged');
    await af.send(rundown(entry, body, title, `Fixed on ${w.branch}, but the pull request couldn't be opened: ${e.message.slice(0, 200)}`));
    return true;
  }
  const { GUARDED } = require('./featureRequests');
  const { gh, REPO } = require('./buildAgent');
  const files = await gh(`/repos/${REPO.owner}/${REPO.repo}/pulls/${pr.number}/files?per_page=100`).then((f) => f.map((x) => x.filename)).catch(() => []);
  if (!files.length || files.some((f) => GUARDED.test(f))) {
    await done('waiting for his tap', { pr: pr.number });
    await af.finish(w, 'Claim fix'); // trading / money / auth / boot / workflows: always his Merge card
    return true;
  }
  try {
    const r = await gh(`/repos/${REPO.owner}/${REPO.repo}/pulls/${pr.number}/merge`, { method: 'PUT', body: { merge_method: 'squash' } });
    if (!r || !r.merged) throw new Error((r && r.message) || 'GitHub refused the merge');
  } catch (e) {
    await done('not merged', { pr: pr.number });
    await af.send(rundown(entry, body, title, `PR #${pr.number} (${pr.url}) is ready but merging failed: ${e.message.slice(0, 200)}`));
    return true;
  }
  const server = files.some((f) => f.startsWith('server/'));
  await af.send(rundown(entry, body, title, `Merged (PR #${pr.number}) — auto fixes go live is ON.${server ? ' Redeploying the server now.' : ' App-only: it arrives with the next APK.'}`)).catch(() => {});
  if (server && process.env.EMPIRE_SUPERVISED === '1') {
    await done('merged, going live', { pr: pr.number, merged_at: Date.now() });
    await require('./redeploy').requestRedeploy('feature');
    return true;
  }
  await done('answered', { pr: pr.number, merged_at: Date.now() });
  await rerun(entry, server ? 'The fix is merged but the server could not redeploy itself yet' : '');
  return true;
}

// The persona re-runs his original request now that the fix is live and reports back (personaOutOfBand).
async function rerun(entry, note = '', waits = [2 * 60e3, 10 * 60e3]) {
  const ask = `[SENT ON YOUR OWN — Mr. Burrus did not send this. Earlier he asked you: "${entry.asked}". You told him "${entry.said}" but nothing ran, so J.A.R.V.I.S. found out why and fixed it${note ? ` (${note})` : ' and it is live now'}. Do his original request now, for real, with your tags, then tell him what you did from the receipts. Open with a few words that you're coming back to it.]`;
  for (let i = 0; ; i++) {
    const ok = await require('./routes/telegram').personaOutOfBand(entry.persona, ask).then((x) => x !== false).catch((e) => { console.error(`claim check failed: re-run: ${e.message}`); return false; });
    if (ok) return true;
    if (i >= waits.length) {
      const name = (require('./personas').ROSTER[entry.persona] || {}).name || entry.persona;
      await require('./loud').tellAra(`claimfix:${entry.worker}`, `${name} couldn't come back to you about "${String(entry.asked).slice(0, 200)}". The fix for why it didn't run is in; ask again.`);
      return false;
    }
    await new Promise((r) => setTimeout(r, waits[i]));
  }
}

// [WORKER_SHIP] merged a claim-fix branch (workers.js): the persona re-runs his request once it's live.
async function onShipped(w, { delayMs = 5 * 60e3 } = {}) {
  if (!w || w.purpose !== 'claimfix') return;
  try {
    const list = await load();
    const r = list.find((x) => String(x.worker) === String(w.id));
    if (!r || r.state === 'answered') return;
    Object.assign(r, { state: 'merged, going live', merged_at: Date.now() });
    await save(list);
    // A server change restarts the server and followUps() answers after boot; an app-only change doesn't restart anything.
    const t = setTimeout(async () => {
      const l = await load();
      const x = l.find((y) => String(y.worker) === String(w.id));
      if (x && x.state === 'merged, going live' && Date.now() - x.merged_at >= delayMs - 1000) {
        x.state = 'answering'; await save(l);
        const ok = await rerun(x, 'it may arrive with the next APK');
        x.state = ok ? 'answered' : 'follow-up failed'; await save(l);
      }
    }, delayMs);
    if (t.unref) t.unref();
  } catch (e) { console.error(`claim check failed: onShipped: ${e.message}`); }
}

// At boot: fixes this restart put live get their persona back on the request.
async function followUps(opts = {}) {
  if (!enabled()) return;
  const list = await load();
  const due = list.filter((r) => r.state === 'merged, going live' && r.merged_at && Date.now() - r.merged_at < 3 * 3600e3);
  const fellBack = process.env.EMPIRE_FALLBACK_ERROR;
  for (const r of due) {
    r.state = 'answering'; await save(list);
    const ok = await rerun(r, fellBack ? 'the new code crashed on startup and the server went back to the old version, so it is NOT live yet — do not claim it is' : '', opts.waits);
    r.state = ok ? (fellBack ? 'merged, not live' : 'answered') : 'follow-up failed';
    await save(list);
  }
}

module.exports = { claimsNoteSaved, STATE_ONLY, CAN_FOLLOW_UP, enabled, detect, receiptsOf, covered, audit, classifyClaims, CLAIM_ROUND, noticeLine, diagnose, refuse, signature, similar, task, file, finish, rerun, onShipped, followUps, rundown };
