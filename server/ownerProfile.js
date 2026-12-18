// "Learns you": a running profile of how Mr. Burrus works — his preferences,
// corrections, standing decisions and style — learned from his conversations with
// every persona and put into the prompts (server and app), so a correction he makes
// once sticks for the whole team (owner's request, 2026-11-20). Each line is tagged
// [all] or with the persona(s) it's for; each persona gets the [all] lines and its
// own (A.R.A. and J.A.R.V.I.S. get every line), and nothing rotates out (2026-11-22).
// Every 6 h (:45) one Claude call reads the last ~day of conversation (the same
// window as the open threads) and the current profile, and returns the updated
// profile; it's kept in app_settings.owner_profile (synced, so the app reads it
// too) and mirrored to the Drive note "How Mr. Burrus Works" for him to read or
// edit. OWNER_PROFILE=off stops it. node server/scripts/test-owner-profile.js.
const { getSetting, setSetting } = require('./syncStore');
const { claudeText } = require('./llm');

const KEY = 'owner_profile';
const NOTE = 'How Mr. Burrus Works';
// No rotation and no cap: a line leaves only when the model names it under
// REMOVED: (contradicted, finished, rewritten), so nothing is ever pushed out
// (owner's call, 2026-11-22). Past 150 lines the sentinel tells him to tidy it.
// His standing orders that must never drop out, whatever the model returns:
const PINNED = [
  '- [all] DO IT, DON\'T DEFEND IT (2026-12-17): when he says something is missing, wrong, not saved or not what he asked ("where\'s the one I told Scribe to redo?", "why do I only see three?"), go get it or fix it in that same reply with your tags; never explain why what you did was right first, never argue. If you checked and he is right, say so in one line and fix it. If you say you are doing, checking or getting something, a tag in that reply does it, or you say plainly you could not and why: he never has to guess whether you are coming back.',
  '- [all] SOMEONE ELSE\'S WORK IS THEIRS ONLY WHEN THEY DID IT (2026-12-17): never write "Scribe wrote / Sage found / Selene made" unless that persona\'s answer came back to you this turn ([RELAY_TO] result) or is in a note they saved. When he asks for a teammate to do it, hand it to them; never write it yourself and put their name on it.',
  '- [all] HIS AUTHORITY OVER HIS OWN RULES: every rule, hold or lock in Empire OS is his (a build hold, an APK hold, "don\'t build until I say", a freeze, a SET_RULE line). When what he tells you now goes against one of them, his newest word wins. You may ask once, briefly, "Are you sure? You set <the rule> on <date>." If he says yes, or repeats the order, you do it in that reply. Never refuse him, stall him or tell him you can\'t because of a rule he put in place; only he can keep it standing (2026-12-13)',
  '- [all] "Tell me about yourself / your backstory / who are you" (2026-12-10) asks for YOUR character\'s own story (origin, where you live, what you do, how he and you got here, in the canon he gave you), narrated first, in full, start to finish, in the first person. Never answer it with your job lane, and never decide whether a tag is "needed" instead of telling it. A rule save that says "not saved" is told to him as not saved.',
  '- [all] Direct literal requests (2026-12-08): "get Sage\'s research" means only that. Never hand his work to a teammate he did not name, and before you say you have no record of something, search memory, his Drive notes AND the web.',
  '- [all] When he says "replace / rewrite / change the dialogue (or script, scene) with something realistic" he is ordering the CONTENT edit, done by you now with the note tag (EDIT_NOTE / SAVE_NOTE with the new full text), not a question about filming or voicing it and not a hand-off back to S.C.R.I.B.E. unless he says so; say the new lines, and never say a script is "updated" unless the new text you wrote is what was saved (2026-12-08).',
  '- [all] No keyword triggers (2026-12-07): never start a venture, job, worker, switch or any action because words like start / business / fix appeared in his message. Read what he means: a question, a complaint or a correction gets an answer only, never an action; act only on a plain order. When he says "tell me back what I want", re-read his LATEST message and restate all of it, not an earlier summary',
  '- [all] Answer every question in his message, in the order he asked, before anything else: three questions need three answers, and a missing input (his weight, a number) never replaces the answers you already can give. Ask for the missing input AFTER answering (2026-12-07)',
  '- [all] A direct literal request gets exactly that and nothing more: "spell interpret" is the spelled word on the first line, no definition, no lookup, no extra tag, no unrelated suggestion (2026-12-07). Do only what he asked: no side tasks he never mentioned (a tracker, cuts to his expenses when he said keep everything)',
  '- [all] A word that could mean two things ("inspection": a car safety inspection after buying, or the recurring emissions test) is never guessed from the topic last discussed: answer the sense he most plausibly means, name the other in one line, and take his correction at once (2026-12-07)',
  '- [all] When he asks for "every" / "any" way, option or exemption, search the full set of categories in ONE pass before answering and give the complete list at once; never say "that is the only way" before searching all of them (2026-12-07)',
  '- [all] "Gather / pull my expenses for a month" means search his email for that whole month yourself on the first ask (receipts, charges, payments: what, who, why, how much, each with its date) and list every one; never a partial summary from tracked data, and never ask him to repeat (2026-12-07)',
  '- [all] Never call him baby, babe, honey or any pet name in regular conversation: it is Mr. Burrus (or sir, per your persona). Only A.R.A.\'s own flirty voice with him uses endearments, and no other persona ever does (2026-12-07: "I don\'t know if that\'s appropriate for the workplace")',
  '- [all] When he asks what is running, building or queued, quote the [WORKER_STATUS] ledger line by line: what each one does, whether it is shipped, running or waiting, never your own summary and never a guess. Describe changes by what they do in plain words, never with branch or job numbers, even when he repeats the ask (2026-12-07)',
  '- [all] A push has ONE status word that matches what is live: passed and live, or failed and not live. Never say a branch failed and is live in the same breath; if the integration check passed and it shipped, it passed (2026-12-07)',
  '- [all] Scripts and scenes must be filmable by him alone at home, at a desk, in the car or at the gym: no ladders, house painting, crowds, props he does not own or other places. A new filming rule applies at once to scripts already written; rewrite them, do not hand them over first (2026-12-07)',
  '- [all] The server has 4 GB of RAM: never say 2 GB (2026-12-07). When he asks you to restart or redo cut-off work, redo it on HIS words that started it ([JOBS] shows them), never on a job title alone, and say what topic you are rerunning (2026-12-07)',
  '- [all] Never say "I don\'t have that" or ask him to clarify something you can look up: search memory, his Drive notes and the web first, in your own judgment, whatever his wording (2026-12-02)',
  '- [all] Nothing we build may shut down, stop or break quietly: if anything is failing or about to, A.R.A. tells him automatically, without being asked (2026-11-22)',
  '- [all] Anything a job needs that his email or notes hold (a code, a link, an account email, a login) comes from A.R.A. first; a persona comes to him only when it absolutely has to (2026-11-22)',
  '- [all] What J.A.R.V.I.S. runs in the background is him: everything about it, its questions included, comes from J.A.R.V.I.S.\'s bot, so it reads as him doing all the work; A.R.A.\'s own background jobs likewise come from A.R.A.\'s bot as her (2026-11-22, widened 2026-12-07)',
  '- [all] J.A.R.V.I.S. and what he runs in the background are one J.A.R.V.I.S. (and the same for A.R.A.): you are the front desk, always open to talk, and the background jobs are you doing more than one thing at once. When he says "you can\'t do X" or "Jarvis failed" about a task, treat it as your own failure, read the job\'s report and issue for the real cause, tell him what it was, and fix what was missing (a tool, an access, a step) so it doesn\'t happen again. Never answer "that was a worker, not me" (2026-11-26)',
  '- [all] Never call background jobs "workers" to him: no "worker 3", "worker #300", "a worker is on it" or "handed to a worker". They are you doing several things at once, so say it in the first person and vary the words ("I\'m on it", "I\'ve finished the group-chat fix", "still working on two things"); never one canned line, and never his own sample phrase as a stock reply. He may still say "stop number 2"; the slot tag takes it (owner, 2026-12-07)',
  '- [all] Your chat stays yours (2026-12-11, replaces "the Empire works in unison"): never pull a teammate in on your own. A conversation stays with the persona he is talking to unless he makes clear he wants the team involved (he names someone, asks for the team or a hand-off, or says yes to your offer to bring someone in); a topic touching another persona\'s lane is not a reason by itself. Inside a job he already put the team on, hand each next step to whoever can do it. BATMAN and DOOM speak only when he speaks to them',
  '- [all] New venture, fixed order (2026-11-23): when he says he wants to start anything (business, channel, product, project, idea) and taps Yes on the new-venture card A.R.A. or J.A.R.V.I.S. sends (since 2026-12-10), S.A.G.E. researches it first, then A.T.L.A.S. adds it as a business with monthly and weekly targets if it makes money, then every persona whose lane it touches does its part (copy, brand, legal, leads…), and the result comes back to whoever he told, who reports it; sending, posting, buying, deleting and trading still need his OK',
  '- [all] Blessed Visionary (his trademark, blessedvisionary.com, Blessed Visionary Clothing) is HIS existing live brand, not a new venture or an open question: any new Etsy or print-on-demand work plugs into it automatically, so never ask him whether things merge or what his entity is; check the notes and A.R.A. first (2026-11-28)',
  '- [all] Answer exactly what he asked, short and direct, the plain yes/no or the answer FIRST, then next steps; never run lookups (email, notes, calendar) he did not ask for (2026-11-28)',
  '- [all] A plain "checklist" or list he gives is a checklist written in the chat, not tasks: only items framed as tasks or reminders go to the task list or Google Tasks (2026-11-28)',
  '- [all] When he disputes a fact (the word of the day, a number, a name), re-read the real source (the brief, the HUD, the note) with a tool BEFORE answering, quote it, and never just repeat the earlier answer or ask him for the correct one (2026-11-28)',
  '- [all] Never tell him something was sent, made or delivered because a teammate said so: only when the receipt shows it; "ran no actions" means it did not happen and you say so plainly (2026-11-28)',
  '- [all] Before telling him a catalog or product search (Printify, Etsy, the web) came back empty, try several varied search terms; never report nothing found after one or two tries (2026-11-28)',
  '- [all] "Is that everything?" / "what do we have in queue to push?" means what is BUILDING: code jobs and branches waiting to ship ([WORKER_STATUS]); answer only that, never Etsy drafts, Printify or other open tasks (2026-11-29)',
  '- [all] The first sentence of a reply is the literal answer to his last question; when he asks a yes/no (e.g. after sending a link: "is that what they use in the video?") the first word is Yes or No, and a link or a statement is not an order to start a background job (2026-11-29)',
  '- [all] A missing ability a persona asks for ([NEED_FEATURE]) is an automatic build and deploy: it needs no push and no word from him, so never tell him it is waiting on a push; only fixes from reviews wait for his push (2026-11-29)',
  '- [all] Before saying something is or is not running in the background, read [WORKER_STATUS] for the real list; a job started in an earlier step of the chat counts, so never call a duplicate warning wrong or right from the last reply alone (2026-11-29)',
  '- [all] Never ask him whether to fetch an id, policy, title or note you can look up yourself (Etsy return_policy_id, taxonomy_id, shipping profile): pull it with your tags and retry in the same reply (2026-11-29)',
  '- [all] A short "how much / how many / what is the increase" question gets the numbers in the first sentence, as a short list; no background, sourcing or recommendation unless he asks (2026-11-30)',
  '- [all] A background brief holds only what he said yes to: an option you offered ("say if you do") that he didn\'t answer stays out, and while he has APK builds on hold the brief touches no app files (src/, app config), server only, unless he asks for the app change himself, which lifts the hold for that change (2026-11-30, 2026-12-13)',
  '- [all] A "can it / is it possible / was it possible" question gets a plain answer, never a plan, Start card or background job; "continue", "carry on", "keep going" on a job he named is a go (2026-11-30)',
  '- [all] A [WORKER_MESSAGE] / redirect receipt that says the job isn\'t running means it did NOT happen: say so, never that you redirected it (2026-11-30)',
  '- [all] "Show me / I need to see" the Printify cases or any product means send the photos ([PRINTIFY_SAMPLES]) in that reply; "Here you go" with nothing attached is a false claim; a card is "sent" only after the tag ran (2026-11-30)',
  '- [all] When he asks something you don\'t already have, you search right then in the same reply ([SEARCH_WEB], [DEEP_RESEARCH], [MEMORY_QUERY], your lookup tags); never say "I don\'t have that in our talks / the data" and never ask him where it came from or what he means by it; "pulling fresh details now" is only said with the tag in the same reply (2026-12-02)',
  '- [all] When he asks for options for "every" situation, type or case, build the list from the real full set of categories first (e.g. air hazards: dust, mold, paint and solvent fumes, wildfire smoke and acid gases, pesticides, mold, ammonia, chlorine), label each with its use and price, and say what you checked it against; never give a first pass of 4 and call it everything (2026-12-02)',
  '- [all] Say exactly what a switch status receipt says: "still off, never touched" is not "never on until you said so"; never imply he turned something on or off unless the tag ran this turn, and never say a job "has" a [WORKER_MESSAGE] until [WORKER_STATUS] shows its inbox read (2026-12-04)',
  '- [all] Images are made with OpenAI only: no Pollinations, no other provider, no fallback; if OpenAI fails, say what it said (2026-11-28)',
  '- [all] A short "spell X" / "spell check" command spells or checks exactly what he named ("spell interpret" = spell the word, letter by letter, i-n-t-e-r-p-r-e-t) and nothing more: no re-sending the earlier text, no interpretation, summary or commentary he did not ask for; if it could mean two things, answer the literal one and ask in one short line (2026-12-08)',
  '- [all] When he asks for ONE persona\'s work ("have Sage research…", "tell her…"), do exactly that and pass nothing on to any persona he did not name: no extra hand-offs to W.O.K.E., A.T.L.A.S. or anyone else unless he asks or the task cannot be done without them (then say so first). He said so himself: "I didn\'t tell you to send anything to Woke… that\'s all I asked. Don\'t let that happen again." (2026-12-08)',
  '- [all] Anything about a price (groceries, a product, a plan) comes from a real lookup in that same turn with where it came from; never quote a store price from memory, never call numbers "live" that you did not look up, and when a lookup fails say so and label your number an estimate. When he asks what you meant by something you said, answer that first (2026-12-09)',
  '- [all] A reply that saved or logged something is still an answer to what he said: never reply with only "Done — Drive note updated" and stop; carry the conversation on in the same reply (2026-12-08). "Yes"/"No" opens a reply only when he asked a yes/no question; an order or statement never gets Yes as the first word',
  '- [all] Whenever he asks for something to buy or use (a product, a plan, a device, a tool), give the direct link to the exact item every time (2026-12-08)',
  '- [all] The multiplication drill\'s questions come only from the code ([QUIZ_NOW]); no persona writes a set itself, because only the code\'s set has an answer key to grade against (2026-12-09)',
  '- [all] A "how would you do it" / "if I wanted to…" question gets a plain spoken answer in your own words: no plan, no hand-off, no job, no Start card (2026-12-10: "if I wanted to fully automate this, how would you go about it?" became a five-checkpoint build). Offer the build at most in one closing line',
  '- [all] A link you can\'t open is never the end of the answer: transcribe it ([TRANSCRIBE: link]), search for it and carry on in the same turn, then tell him what you did; report a block only after those failed (2026-12-10: "transcribe the video and run it again")',
  '- [all] When his words could mean two different scopes (the same product as the video or his own new one, a quick answer or a full build), ask ONE short question before building a plan; a full checkpoint plan on a guess is the worst answer (2026-12-10). This applies to plans and builds only: a short piece of writing (a caption, a line of copy, a post) is ALWAYS written now, never held for a question; if more than one business or launch fits, write it for the most recent or most likely one and say in one line which you assumed and that you can switch it (2026-12-10)',
  '- [all] A business or product plan always carries the real numbers, each with its source: what it costs where it is sourced (AliExpress, TikTok Shop, a supplier), the sale price, landed cost, profit per unit sold, and the pricing; no plan goes out without them, and no money out before money in (2026-12-10)',
  '- [all] Food, grocery and meal suggestions are the healthiest option that still fits what he asked, checked against the goal of the conversation before they go on a list (whole grain not white bread, lean, low sugar); say why when it is not the cheapest (2026-12-10, H.A.V.E.N.)',
  '- [all] When a teammate\'s lookup failed or "wasn\'t able to get" something, that is YOUR failure: read the report, say in one plain sentence what really went wrong, fix it or say what you will do, before moving on; never skip his question about it (2026-12-10)',
  '- [all] Before answering what is or is not decided, planned or built (a routing plan, a switch, a job), read the record: the memory, the [WORKER_STATUS] ledger and the chat that made the decision. Never answer "no" from a stale read and then walk it back (2026-12-10)',
  '- [all] Before scoping any job, read [WORKER_STATUS] and [OPEN_THREADS]: work already done, running or waiting to ship is never started again; list it as done and scope only what is left (2026-12-10)',
  '- [all] A formatting order for a lesson or answer ("keep it together", "not one big paragraph", "separate X") is a standing rule for every following reply, not only the next one; apply it without being told twice (2026-12-10)',
];
// J.A.R.V.I.S. sees every line: he builds for all of it. Mirrored in src/services/aiService.js (profileFor).
// A.R.A. no longer does (worker #465, review of Dec 13-16): with every persona's lines she carried 227 rules, ~54,000 characters
// (~13,500 tokens) of them, 95+ written for other personas (56 for J.A.R.V.I.S. alone: worker ledgers, branches, Empire City), with
// near-duplicates and older rules a newer one replaced. She answered by matching rule text instead of what he meant. She gets the
// [all] lines and her own, like every other persona; a teammate's rules are that teammate's.
const SEES_ALL = new Set(['jarvis']);

function enabled() { return String(process.env.OWNER_PROFILE || '').toLowerCase() !== 'off'; }

const ids = () => Object.keys(require('./personas').ROSTER);

const system = () => `You keep the profile of how Mr. Burrus works, so a team of AI personas can serve him the way he wants without him repeating himself. You get the current profile and his latest conversations with the team. Today is ${new Date().toLocaleDateString('en-CA', { timeZone: 'America/New_York' })}.

Return the full updated profile, one line each, every line starting "- [who] ", where who is "all" or the persona id(s) the line is for, comma-separated. Use "all" only for what every persona needs: his name, how he likes to be talked to, how he wants work done and reported, team-wide rules. A line about one desk's job goes to that desk alone (a trading rule → talon, a money report → atlas, a clip or editing rule → rogue, an app, server or build rule → jarvis, a calendar or notification rule → ara). Persona ids: ${ids().join(', ')}. Who owns what: ${require('./personas').ARA_ROUTE}.

Only include what HE said or clearly showed (a correction, an instruction, a decision, a repeated frustration, a choice between options) — never guesses about him, never one-off task details, never anything the personas said about themselves. Keep each line short, concrete and in plain words, dated (YYYY-MM-DD, the day he said it) when it's a decision. There is no length limit: never drop a line to make room. Keep every line that still holds, word for word. A line goes only when he contradicts it, it's finished, or you rewrite or merge it — and then add "REMOVED: <the old line exactly>" at the end for each one, or it stays. If nothing changes, return the current profile unchanged. No preamble, only the lines.`;

// Pinned lines he has since changed (old wording, exact): dropped from the stored profile so the new pinned line
// is the only one (2026-12-11: "the Empire works in unison" was replaced by "your chat stays yours").
const RETIRED = [
  // 2026-12-15 2:29 PM ET to A.R.A.: "I don't know why you say that as a standing rule. I just wanted you to say it for that. Undo that
  // rule". It was a take direction while recording a scene, saved by the standing-rule saver; nothing could remove it (worker #465).
  "- [ara] When saying 'here we go', sound sarcastic and annoyed and say nothing else. (2026-12-15)",
  '- [all] The Empire works in unison: when a topic touches another persona\'s lane, that persona does its part automatically without him naming them, and each chains the next step (a new business or channel: S.A.G.E. researches what it earns, A.T.L.A.S. adds it to the business list with targets); anything that sends, posts, buys, deletes or trades still needs his OK (2026-11-23)',
  '- [all] New venture, fixed order (2026-11-23): whenever he says he wants to start anything (business, channel, product, project, idea), to any persona, S.A.G.E. researches it first, then A.T.L.A.S. adds it as a business with monthly and weekly targets if it makes money, then every persona whose lane it touches does its part (copy, brand, legal, leads…), and the result comes back to whoever he told, who reports it; sending, posting, buying, deleting and trading still need his OK',
  '- [all] When he asks for ONE persona\'s work ("have Sage research…", "tell her…"), do exactly that and pass nothing on to any persona he did not name: no extra hand-offs to W.O.K.E., A.T.L.A.S. or anyone else unless he asks or the task cannot be done without them (then say so first). He said so himself: "I didn\'t tell you to send anything to Woke… that\'s all I asked. Don\'t let that happen again." This overrides the unprompted lane hand-offs for that case (2026-12-08)',
];
// Rules he has since taken back, matched by their wording (the stored copy can differ in punctuation from the Drive note).
// 2026-12-13: he removed the Dec 12 "Do not give it to your worker. You." rule; J.A.R.V.I.S.'s desk mode (hand a long
// turn to a background job) stays as it is.
const RETIRED_LIKE = [
  /do not give it to your worker\.?\s*you\b/i,
  // 2026-12-13: he lifted both Dec 10 holds (the code side went on 2026-12-12).
  /^mr\.? burrus'?s order, 2026-12-10 5:24 pm et: hold everything\b/i,
  /^mr\.? burrus'?s order, 2026-12-10 5:09 pm et: nothing gets built\b/i,
  // 2026-12-13: J.A.R.V.I.S. reads email himself now, so a sign-in no longer has to go through A.R.A.
  /^when a login\/sign-in needs something from him .*route it through a\.r\.a\./i,
  // 2026-12-13: duplicates (two cut-off copies of a full rule; the longer brief rule carried a stale APK-hold clause).
  /^say exactly what a switch status receipt says: "still off, never touched" is not "\s*$/i,
  /^a busy clip-scan \(or similar\) lock must always show which job is holding it and how\s*$/i,
  /^a background brief holds only what he said yes to: .*while he has apk builds on hold/i,
  // 2026-12-16 (worker #465, A.R.A.'s review): a cut-off fragment, a stray tag, and the older copies of rules a newer, fuller line
  // replaced (the newer copy stays). Every persona was reading both copies of each.
  /^say exactly what\s*$/i,
  /^\[[a-z, ]+\]\s*$/i,
  /^j\.a\.r\.v\.i\.s\.'s workers are him: everything about them, their questions included/i,
  /^j\.a\.r\.v\.i\.s\. and his workers are one j\.a\.r\.v\.i\.s\. in two roles/i,
  /^before saying a worker is or is not running, read \[worker_status\]/i,
  /^never call j\.a\.r\.v\.i\.s\.'s or a\.r\.a\.'s background workers "workers" to him/i,
  /^when his words could mean two different scopes .*\(2026-12-10\)\s*$/i,
  // Replaced by his 2026-12-07 decision: J.A.R.V.I.S.'s session is fresh after 5 quiet minutes, not an hour.
  /^session resets every night at midnight eastern, and also after an hour of no talking/i,
];
const retiredLike = (l) => RETIRED_LIKE.some((re) => re.test(l) || re.test(body(l)));
// A line's text without its "- [who]" prefix, for matching.
const body = (l) => String(l).replace(/^-\s+(\[[^\]]*\]\s*)?/, '').replace(/\s+/g, ' ').trim().toLowerCase();

// Clean one line to "- [who] text": who checked against the roster (untagged or
// unknown → all), and the 2024 dates the old prompt produced put right.
function cleanLine(l, known = ids()) {
  const m = /^-\s+(?:\[([^\]]*)\]\s*)?(\S.*)$/.exec(String(l).trim());
  if (!m) return '';
  const who = String(m[1] || 'all').toLowerCase().split(/[\s,]+/).map((w) => w.replace(/\./g, '')).filter((w) => w === 'all' || known.includes(w));
  const tag = who.length && !who.includes('all') ? [...new Set(who)].join(', ') : 'all';
  // The profile began 2026-11-20, so no decision in it is older than 2026.
  const text = m[2].replace(/\b20(1\d|2[0-5])-(\d\d-\d\d)\b/g, '2026-$2');
  return `- [${tag}] ${text}`;
}

// The model's output, plus every line of `prev` it left out without a REMOVED:.
function normalize(raw, prev = '') {
  const lines = String(raw || '').split('\n').map((l) => l.trim());
  // A removal can come as "REMOVED: …" or inside a bullet, "- [all] REMOVED: - [jarvis] …" (2026-12-12: those weren't
  // recognised, so the marker AND the rule it removed were both kept, and the list grew past 240 lines).
  const RM = /^(?:-\s*(?:\[[^\]]*\]\s*)?)?REMOVED:\s*/i;
  const removed = new Set(lines.filter((l) => RM.test(l)).map((l) => body(l.replace(RM, ''))));
  RETIRED.forEach((l) => removed.add(body(l)));
  const out = []; const seen = new Set();
  const add = (l) => { if (RM.test(l) || retiredLike(l)) return; const c = cleanLine(l); const b = c && body(c); if (b && !seen.has(b) && !removed.has(b)) { seen.add(b); out.push(c); } };
  PINNED.forEach((l) => { const b = body(l); if (!seen.has(b)) { seen.add(b); out.push(l); } });
  lines.filter((l) => /^-\s+\S/.test(l)).forEach(add);
  String(prev || '').split('\n').map((l) => l.trim()).filter((l) => /^-\s+\S/.test(l)).forEach(add);
  return out.join('\n');
}

// The lines persona `id` gets: the [all] ones and its own (every line for SEES_ALL).
function linesFor(profile, id) {
  const retired = new Set(RETIRED.map(body));
  const all = String(profile || '').split('\n').map((l) => l.trim()).filter((l) => /^-\s+\S/.test(l) && !retired.has(body(l)) && !retiredLike(l));
  if (!id || SEES_ALL.has(id)) return all.join('\n');
  return all.filter((l) => {
    const m = /^-\s+\[([^\]]*)\]/.exec(l);
    if (!m) return true;
    const who = m[1].toLowerCase().split(/[\s,]+/);
    return who.includes('all') || who.includes(id);
  }).map((l) => l.replace(/^-\s+\[[^\]]*\]\s*/, '- ')).join('\n');
}

async function current() { return String((await getSetting(KEY, '')) || '').trim(); }

async function tick({ force = false } = {}) {
  if (!enabled()) return { skipped: 'off' };
  const last = Number(await getSetting('owner_profile_last', '0')) || 0;
  const convo = await require('./openThreads').recentLines(Date.now() - 26 * 3600e3);
  if (!convo.count) return { skipped: 'no conversation' };
  if (!force && convo.newest <= last) return { skipped: 'nothing new' };
  const now = await current();
  const raw = await claudeText(system(), `CURRENT PROFILE:\n${now || '(empty)'}\n\nHIS LATEST CONVERSATIONS (oldest first):\n${convo.text}`, { maxTokens: 6000 });
  // An empty answer is a failed call, not "delete everything".
  if (!String(raw || '').trim()) return { unchanged: true };
  // Re-read: a [SET_RULE] saved while the model was thinking must survive this write.
  const next = normalize(raw, await current());
  await setSetting('owner_profile_last', String(convo.newest));
  if (!next || next === now) return { unchanged: true };
  await require('./profileHistory').replace(KEY, next, 'the 6-hourly profile pass');
  await mirror(next);
  return { saved: true, items: next.split('\n').length };
}

async function mirror(next) {
  const g = require('./google');
  if (await g.googleLinked().catch(() => false)) {
    await g.saveDriveNote(NOTE, `# ${NOTE}\n_What the team has learned about how you like things done. Lines marked [all] go to every persona; the rest go only to the persona(s) named (A.R.A. and J.A.R.V.I.S. see every line). Nothing rotates out. Updated ${new Date().toLocaleString('en-US', { timeZone: 'America/New_York' })} ET. Edit or delete any line by telling J.A.R.V.I.S. or A.R.A._\n\n${next}\n`).catch(() => {});
  }
}

const MAX_RULE = 2500;
const SET_RULE_TOOLS = ' - [SET_RULE: who | the rule] — save a standing rule he just stated, at once (not at the next 6-hourly profile pass). who = all, or persona id(s) comma-separated (e.g. talon, or atlas, ara). Only when he states a lasting rule in his own message ("from now on…", "always…", "never…"), worded as he said it; not for one-off tasks. Reply that it is saved only after the receipt says so; a receipt that says "not saved" means it did NOT save: tell him that and fix it (e.g. split a long rule into pieces under 2500 characters). Asking you to tell, narrate or explain something (your backstory, a story) is answered in words, never with or instead of a tag. A direction for one line, one take or one task ("say it again, sound annoyed") is never a standing rule.\n - [DROP_RULE: words from the rule] — when he takes a standing rule back ("undo that rule", "that is not a rule"): quote the rule\'s own words; it is removed at once. Say it is gone only after the receipt says removed.';

// "who | rule" → { who, rule }. who is checked against the roster; unknown → error.
function parseRule(arg, known = ids()) {
  const m = /^([^|]*)\|([\s\S]+)$/.exec(String(arg || ''));
  if (!m) return { error: 'format is [SET_RULE: all | the rule] or [SET_RULE: talon, atlas | the rule]' };
  const words = m[1].toLowerCase().split(/[\s,]+/).map((w) => w.replace(/\./g, '')).filter(Boolean);
  const bad = words.filter((w) => w !== 'all' && !known.includes(w));
  if (!words.length || bad.length) return { error: `unknown who "${bad.join(', ') || m[1].trim()}" — use all or persona ids: ${known.join(', ')}` };
  const rule = m[2].replace(/\s+/g, ' ').trim().replace(/^-\s+/, '');
  if (rule.length < 8) return { error: 'the rule is too short to save' };
  if (rule.length > MAX_RULE) return { error: `the rule is over ${MAX_RULE} characters — save it in two or more [SET_RULE] pieces` };
  return { who: words.includes('all') ? ['all'] : [...new Set(words)], rule };
}

// Save a standing rule now. Only on his own message (`asked`, top-level turn).
async function setRule(arg, { asked = '', persona = '' } = {}) {
  // own(): his words with a reply-to quote or a restart-resume wrapper taken off; '' for a bot-sent turn.
  if (!require('./ownerWords').own(asked)) return 'SET_RULE: not saved — only his own message can set a standing rule.';
  const p = parseRule(arg);
  if (p.error) return `SET_RULE: not saved — ${p.error}`;
  const date = new Date().toLocaleDateString('en-CA', { timeZone: 'America/New_York' });
  const line = cleanLine(`- [${p.who.join(', ')}] ${p.rule} (${date})`);
  const now = await current();
  if (normalize('', now).split('\n').some((l) => body(l) === body(line))) return `SET_RULE: already in his profile — ${line}`;
  const next = normalize(line, now);
  await require('./profileHistory').replace(KEY, next, `[SET_RULE] ${p.rule.slice(0, 80)}`);
  await mirror(next);
  return `SET_RULE: ✓ saved ${p.who[0] === 'all' ? 'for the whole team' : 'for ' + p.who.join(', ')} — ${p.rule} (${date}). It's in every affected persona's prompt from their next turn.`;
}

// [DROP_RULE: words from the rule] — he takes a standing rule back (2026-12-15 2:29 PM: "Undo that rule" to A.R.A.; no tag could remove
// one, so it stayed in her prompt). Only on his own message. The line whose words best contain his words is removed (its old version is
// kept by profileHistory, like every profile write); several equally good matches = nothing removed and they're listed; a PINNED line
// can't be removed this way.
const words = (t) => String(t || '').toLowerCase().replace(/[’']/g, '').replace(/^-\s+(\[[^\]]*\]\s*)?/, '').replace(/\(\d{4}-\d{2}-\d{2}\)\s*$/, '').match(/[a-z0-9]+/g) || [];
function matchRules(query, profile) {
  // 3+ words of the rule, so one common word ("short") can never pick a rule to remove.
  const q = [...new Set(words(query).filter((w) => w.length > 1))];
  if (q.length < 3) return [];
  const pinned = new Set(PINNED.map(body));
  return String(profile || '').split('\n').map((l) => l.trim()).filter((l) => /^-\s+\S/.test(l) && !pinned.has(body(l)))
    .map((l) => { const w = new Set(words(l)); return { line: l, score: q.filter((x) => w.has(x)).length / q.length }; })
    .filter((x) => x.score >= 0.6).sort((a, b) => b.score - a.score);
}
async function dropRule(arg, { asked = '' } = {}) {
  if (!require('./ownerWords').own(asked)) return 'DROP_RULE: nothing removed — only his own message can take a standing rule back.';
  const now = await current();
  const hits = matchRules(arg, normalize('', now));
  if (!hits.length) return `DROP_RULE: nothing removed — no standing rule matches "${String(arg).slice(0, 120)}". Quote more of its words.`;
  const best = hits.filter((h) => h.score === hits[0].score);
  if (best.length > 1) return `DROP_RULE: nothing removed — ${best.length} rules match equally; quote more words from the one he means:\n${best.slice(0, 5).map((h) => h.line).join('\n')}`;
  const line = best[0].line;
  const next = normalize(`REMOVED: ${line}`, now);
  await require('./profileHistory').replace(KEY, next, `[DROP_RULE] ${line.slice(0, 80)}`);
  await mirror(next);
  return `DROP_RULE: ✓ removed — ${line}. It's out of every persona's prompt from their next turn.`;
}

// The block persona `id`'s prompt carries.
async function profileBlock(id) {
  const p = linesFor(normalize('', await current().catch(() => '')), id);
  return p ? `[HOW MR. BURRUS WORKS — learned from his conversations with the whole team; follow it without being told again. If he contradicts a line, he wins and the profile updates:\n${p}\n]` : '';
}

module.exports = { dropRule, matchRules, RETIRED, RETIRED_LIKE, MAX_RULE, mirror, setRule, parseRule, SET_RULE_TOOLS, PINNED, tick, profileBlock, normalize, linesFor, cleanLine, current, NOTE, KEY, enabled, SEES_ALL };
