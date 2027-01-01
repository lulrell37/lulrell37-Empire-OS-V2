// "PUSH IT WHEN IT'S DONE" HOLDS (owner, 2027-01-01: a go-ahead he already gave in the conversation still counts later). That afternoon he told
// J.A.R.V.I.S. to push one running job when it finished. The push gate asks one thing of one message, "is he telling them to push NOW?", and
// its rules say a conditional or a later time is not an order (intentJudge.COMMON), so his word was thrown away; half an hour later the job was
// finished and asked him to say push.
//
// Now that word is kept ON THE JOB it was about (`w.ahead` in app_settings.workers) and nowhere else, so it cannot reach another job:
//   turn()     the moment he says it, to J.A.R.V.I.S. or A.R.A. (Telegram, the game, the app, a call): one model call pins down WHICH job.
//              Not clear which, or "push whatever finishes" = nothing is saved and they ask him for the name.
//   fromTag()  the same answer for [WORKER_SHIP] / [ARA_JOB_SHIP], so "when it's done" never ships something else that is finished now.
//   forNew()   "build X and push it when it's done": kept on the job that order starts.
//   stands()   right before it goes out: did he take it back since? No answer to that = it does not go out.
// workers.js `settleAhead` pushes it when that job is DONE and passed its checks, and tells him which words of his did it, with the date and time.
//
// ONLY pushing that one job's code. Sending, posting, buying, deleting, trading, publishing the game: untouched, each still asks every time.
// No early word on a job = exactly as before. PUSH_AHEAD=off. Failures log `push ahead failed: why`. node server/scripts/test-push-ahead.js
const enabled = () => process.env.PUSH_AHEAD !== 'off';
const MODEL = () => process.env.PUSH_AHEAD_MODEL || 'claude-sonnet-5-5';
const MAX_AGE_MS = 7 * 24 * 3600e3; // a word older than this is asked for again
const WHO = new Set(['jarvis', 'ara']);
const OWN_WAY = new Set(['rebase', 'integration', 'feature', 'autofix']); // these have their own way in, or are part of a push already
const OPEN = ['queued', 'running', 'held', 'unfinished', 'done', 'needs_you', 'failed'];

let deps = null, E = {}, LEAD = null; // E: what workers.js lends this file, LEAD: his list (theLead.js); each registers on load
const leadOf = () => { if (deps) return deps.lead; require('./theLead'); return LEAD; };
const LIST = 900000; // what is only on his list has no job number yet: its list number plus this
const D = () => deps || {
  W: Object.assign({}, require('./workers'), E), query: (...a) => require('./db').query(...a), now: () => Date.now(),
  ask: (system, user, spot) => require('./intentJudge').ask(system, user, { spot, model: MODEL(), maxTokens: 300, timeoutMs: 20000 }),
};
const short = (t, n) => { const s = String(t || '').replace(/\s+/g, ' ').trim(); return s.length > n ? `${s.slice(0, n - 1)}…` : s; };
const norm = (t) => String(t || '').toLowerCase().replace(/\s+/g, ' ').trim();
const when = (t) => `${new Date(t).toLocaleString('en-US', { timeZone: 'America/New_York', weekday: 'short', month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' })} ET`;
const quote = (a) => `"${short(a.said, 220)}" (${a.offer ? `your answer to "${short(a.offer, 160)}", ` : ''}${when(a.at)})`;
// His own words only: never a bot-sent turn, a quoted message, looked-up text or a pasted document (ownerWords; push keeps its length limit).
const mine = (t) => require('./ownerWords').own(t).replace(/^\[[^\]]{0,40}\]\s*/, '').trim();
const spoken = (t) => require('./ownerWords').dictated(t).replace(/^\[[^\]]{0,40}\]\s*/, '').trim(); // however long: only ever used to STOP, or to ask

// Only saves a model call on messages that can't be about this. It never decides anything: the meaning is read below, and a push tag skips it.
const MAYBE = /\b(?:push\w*|ship\w*|merg\w*|deploy\w*|publish\w*|launch\w*|releas\w*|live|roll(?:ed|ing|s)? (?:it |that |this )?out|(?:put|send|get|let|go|goes|going|went) (?:(?:it|that|this|them|one) )?(?:out|up|in|through|ahead))\b/i;
const STOPPY = /\b(?:wait|hold|stop|don'?t|do not|never ?mind|cancel|forget|not yet|first|before|changed my mind|take (?:it|that) back)\b/i;
function worth(text, last, saved) {
  if (MAYBE.test(text) || LATERW.test(text)) return true; // "when" is enough to have it read: no list of words decides what counts as push
  if (saved && STOPPY.test(text)) return true;
  return text.split(/\s+/).length <= 15 && MAYBE.test(String(last || '').slice(-700)); // "yes" to "want me to push it the moment it's done?"
}

// ---- what the model reads ---------------------------------------------------------------------------------------------------------------
const live = (w) => !!w.ahead && !w.ahead.recall && ['waiting', 'checking', 'shipping'].includes(w.ahead.state);
const STATE = { queued: 'waiting its turn', running: 'running', held: 'on hold', unfinished: 'not finished, being checked', done: 'FINISHED, not live yet', needs_you: 'stopped, not finished', failed: 'failed' };
const jobLine = (w, now) => `[id ${w.id}] "${w.title}" — ${w.partial ? 'not finished' : STATE[w.status] || w.status}${w.status === 'running' && w.percent != null ? `, ${w.percent}%` : ''}, started ${Math.max(0, Math.round((now - (w.startedAt || w.createdAt || now)) / 60000))} min ago. What it is: ${short(w.task, 220)}${live(w) ? ` (SAVED: he already said to push this one when it is finished: "${short(w.ahead.said, 120)}")` : ''}`;
const SYSTEM = `Mr. Burrus's assistants run code jobs for him. A finished job goes live only when he says so (push, ship, merge, put it live). You read ONE new message of his, with the conversation before it and the list of jobs, and say what it means for pushing a job LATER, once that job is finished. Judge by MEANING: he dictates, so typos and misheard words are normal.

Answer with JSON only: {"which":"named|new|unclear|general|none","when_done":["id"],"new":true|false,"now":true|false,"take_back":["id"]}

when_done: the jobs he says may go live by themselves once they are finished, with no further word from him. "When that one finishes, push it", "push it when it's done", "as soon as the map is through, ship it", "don't wait on me for that one, just push it once it passes", or a yes to the assistant's own offer to push a job the moment it is finished. Saying again that he already gave that word ("I already told you to push it when it's done") about a job that is not live yet counts.
which: "named" = it is plain WHICH job or jobs: he names it, or says "it" / "that one" and the conversation right before is about one job. Several only when he points at each of them. "new" = he is ordering NEW work that is not on the list yet, and wants that pushed once it is done ("build me a snow resort and push it when it's done", "fix the walk too, and when that's done just ship it"): when_done stays empty. When he does both in one message (a job on the list AND new work), which is "named" with the ids. "unclear" = he wants something pushed when it is done but it could be more than one job on the list, or it is not on the list: when_done stays empty. "general" = he is not pointing at particular jobs ("push everything as it finishes", "from now on push whatever is done"): when_done stays empty. "none" = the message does not do any of this.
NOT a go-ahead for later: a question ("will you push it when it's done?", "did it get pushed?"); "tell me when it's done", "show me first", "I'll say push when I've seen it"; "don't push it when it's done"; talk about how pushing works or should work, or a complaint about it, with no job told to go; words he quotes or reports; anything that is not a code job going live (posting a video, sending an email, publishing a listing, push notifications, push-ups, pushing a date).
new: true whenever he orders new work and wants THAT pushed once it is done, also next to a job on the list.
now: true when the message tells them to push work that is already finished, right now ("push it", "push everything that's ready"). "When it's done, push it" alone is now: false, also when that job happens to be finished.
take_back: ids marked SAVED that this message takes back: don't push it, wait, hold off on that, let me see it first, never mind. "Don't push anything" = every id marked SAVED. It takes an instruction about the pushing of that job, or about everything. A question or a surprised "wait" ("wait, what is that job again?", "hold on, which one is that?", "is it out yet?") takes nothing back.`;

function parse(raw, ids) {
  const m = /\{[\s\S]*\}/.exec(String(raw || ''));
  if (!m) throw new Error(`no answer in "${short(raw, 60)}"`);
  const j = JSON.parse(m[0]), list = (x) => [...new Set((Array.isArray(x) ? x : []).map((i) => String(i).replace(/\D/g, '')).filter((i) => ids.has(i)))];
  const which = ['named', 'new', 'unclear', 'general', 'none'].includes(j.which) ? j.which : 'none';
  const asked = Array.isArray(j.when_done) ? j.when_done.length : 0, whenDone = which === 'named' ? list(j.when_done) : [];
  return { which: which === 'named' && !whenDone.length ? (asked ? 'unclear' : j.new === true ? 'new' : 'none') : which, whenDone, fresh: j.new === true || which === 'new', now: j.now === true, takeBack: list(j.take_back) };
}
async function twice(fn) { try { return await fn(); } catch (e) { console.error(`push ahead failed: reading it, trying once more: ${e.message}`); return fn(); } }

const openJobs = async () => [...(await openOnes()), ...(!leadOf() ? [] : (await leadOf().noJobYet().catch((e) => { console.error(`push ahead failed: reading his list: ${e.message}`); return []; })).map((i) => ({ id: String(LIST + i.n), n: i.n, kind: 'code', title: i.title, task: i.task || i.title, status: 'queued', createdAt: i.addedAt, ahead: i.ahead })))];
const keep = (w, a) => (w.n ? leadOf().sayAhead(w.n, a) : D().W.setAhead(w.id, a));
async function openOnes() { return Object.values(await D().W.list() || {}).filter((w) => w.kind === 'code' && !w.shipped && !w.dropped && !OWN_WAY.has(w.purpose || '') && OPEN.includes(w.status)).sort((a, b) => (a.createdAt || 0) - (b.createdAt || 0)); }
async function talk(persona, text) {
  const { rows } = await D().query('SELECT role, content, ts FROM tg_messages WHERE persona = $1 AND ts > $2 ORDER BY ts DESC, id DESC LIMIT 14', [persona, D().now() - 6 * 3600e3]);
  const said = (rows || []).slice().reverse().map((r) => ({ role: r.role, text: r.role === 'user' ? spoken(r.content) : String(r.content || '').replace(/^\[SENT ON YOUR OWN[^\]]*\]\s*/, '').trim() })).filter((r) => r.text);
  if (said.length && said[said.length - 1].role === 'user' && norm(said[said.length - 1].text) === norm(text)) said.pop();
  return said;
}
const ends = (t) => (t.length > 900 ? `${t.slice(0, 450)} … ${t.slice(-420)}` : t);

// ---- what came of it: for the persona (note, in its prompt) and for the push tag (text) --------------------------------------------------
const named = (ws) => ws.map((w) => `"${w.title}"`).join(', ');
function answer(r, jobs, saved, back) {
  const text = [], more = jobs.filter((w) => ['queued', 'running', 'held', 'unfinished'].includes(w.status)).slice(0, 12);
  if (saved.length) text.push(`✓ SAVED on ${named(saved)} and on nothing else: the moment ${saved.length > 1 ? 'each one' : 'it'} is finished and has passed its checks it is pushed by itself, on these words of his, and he is told so. Not pushed yet${saved.every((w) => w.status === 'done') ? '' : ': it is not finished'}. Tell him that in a few words, by the job's name, and never ask him to say push again for it.`);
  if (back.length) text.push(`✓ TAKEN BACK: ${named(back)} will NOT be pushed by itself any more${back.some((w) => w.ahead && w.ahead.recall) ? ' (it was being checked before going live; it is stopped before it gets there)' : ''}. It waits for him to say push.`);
  if (!saved.length && r.which === 'unclear') text.push(`NOTHING SAVED, nothing pushed: he wants a job pushed when it is done, but it isn't clear which one. Ask him in one short question which, by name: ${named(more) || 'none is running right now'}.`);
  if (r.fresh) text.push("He also wants the new work he is ordering pushed once it is done; nothing is pushed for that now. Starting that job saves it on that job, and the start receipt says so. Don't ask him which one.");
  if (!saved.length && r.which === 'general') text.push(`NOTHING SAVED, nothing pushed: an early go-ahead only counts for a job he points at, never for whatever finishes next. Ask him which ones, by name: ${named(more) || 'none is running right now'}.`);
  return text.join(' ');
}
// A question, but not "When that one finishes, push it": ownerWords reads any sentence that opens with "when" as a question, so the push tag on those very
// words was turned away as one. "When will it be pushed" and anything with a question mark still is; "can you push it when it's done?" is a request (his
// ruling), so the model reads it. Sentence by sentence: "How's the map coming? When it finishes, push it." holds an order.
// So is "Why not, push it when it's done" or "What I want is for you to push it when it's done": with no question mark and no "is it / did you / will it"
// at the front, a sentence that says when is read by the model, whatever he calls it (push, put it live, send it out…).
const HARD = /^\W*(?:(?:ok(?:ay)?|hey|so|and|then|now|jarvis|j\.a\.r\.v\.i\.s\.?|ara|a\.r\.a\.?)[\s,.]+)*(?:(?:when|why|what|how|where|who|which)(?:'?s?\s+(?:the hell\s+|the fuck\s+)?|'))?(?:s\b|is|isn't|are|aren't|was|wasn't|were|will|won't|do|does|doesn't|did|didn't|don't|has|hasn't|have|haven't|had|am|should|shall|may|might)\b/i;
const LATERW = /\b(?:when|whenever|once|as soon as|after|until|till|the (?:moment|minute|second))\b/i;
// "…push it, okay?" is an order with a nudge on the end, and "I told you to push it when it's done, why are you asking?" is his order again: both are read.
const NUDGE = /[\s,]+(?:ok(?:ay)?|k|al(?:l ?)?right|got it|right|cool|yeah|yes|deal|understood|understand|you hear me|you got that)\s*\?+\s*$/i, AGAIN = /\bI(?:'ve| have)?\s+(?:already\s+|just\s+)?(?:said|told (?:you|him|her|them)|gave you)\b/i;
const asksOne = (t0) => { const t = t0.replace(NUDGE, '.'); return !AGAIN.test(t) && asksIt(t); };
const asksIt = (t) => require('./ownerWords').onlyQuestion(t) && !/\b(?:can|could|would|will) you\b|\bplease\b/i.test(t) && (/\?\s*$/.test(t) || HARD.test(t) || !LATERW.test(t));
const asks = (t) => require('./ownerWords').onlyQuestion(t) && t.split(/(?<=[.!?])\s+|\n+/).map((x) => x.trim()).filter((x) => /[a-z0-9]/i.test(x)).every(asksOne);
// The same in words for him, where no prompt can carry it (typed in the app, routes/chat.js).
const forHim = (r, saved, back) => [saved.length && `Got it: ${named(saved)} ${saved.length > 1 ? 'go' : 'goes'} live by itself once it is finished and checked. You don't have to say push again for that.`, back.length && `OK, ${named(back)} won't go live by itself. It waits for you to say push.`,
  !saved.length && ['unclear', 'general'].includes(r.which) && "You want something pushed when it's done, but I can't tell which job you mean, so nothing is saved. Say it once more with the job's name."].filter(Boolean).join('\n');
// He typed it in the app (or said it on a live call): that reply is written on the phone, so the server reads his words here and answers him itself.
async function typed(text, persona) {
  const out = await turn(text, persona, { again: true, saidAt: D().now() });
  const say = out && (out.him || (out.failed && !out.only && "I couldn't read whether you're taking a push back. I look at it again right before anything goes out.") || (out.failed && "I couldn't read whether you want a job pushed when it's done, so nothing is saved. Say it once more.") || (out.text === LONG && "If you want a job pushed by itself when it's done, say that once more in a short message with its name. In a message that long it isn't saved."));
  if (say) await D().W.tellOwner(say, persona);
}
const LATER = /\b(?:when|whenever|once|as soon as|as (?:it|they|each|every\w*)|after|until|till|the (?:moment|minute|second)|by itself|from now on|finish\w*|done|ready|through|later|whatever|everything)\b/i;
let newest = '';
const seen = new Map(); // his words -> { at, out }: the push tag in the same turn gets the same answer, no second call
const remember = (text, out) => { seen.set(norm(text), { at: D().now(), out }); if (seen.size > 60) seen.delete(seen.keys().next().value); return out; };

// null = nothing of the kind. Else { only, text, note, saved, failed }: only = the message is about later, so nothing is pushed now for it.
async function turn(asked, persona, { force = false, convo = '', save = true, again = false, saidAt = 0 } = {}) {
  if (!enabled() || !WHO.has(persona)) return null;
  if (/^\s*\[The server restarted/.test(String(asked || ''))) return null; // re-sent after a restart: it was read when he said it, and he may have taken it back since
  const text = mine(asked), W = D().W, key = norm(text || spoken(asked)), same = seen.get(key);
  if (again && same && key === newest && !(same.out && same.out.failed) && D().now() - same.at < 90e3) return same.out; // the app builds its prompt twice for one message
  seen.delete(key); newest = key;
  if (text && asks(text)) return null; // a question starts nothing (his rule, 2026-12-19)
  if (!text) { const l = long(asked); return l && (await openJobs().catch(() => [])).length ? remember(spoken(asked), l) : null; }
  let at = saidAt || require('./newestWord').heardAt(text); // when he said it, not when they got to it
  try {
    const jobs = await openJobs();
    if (!jobs.length) return null;
    if (!at) { // not heard just now: an old message being gone over again (work she carried on). Already acted on = left alone, he may have taken it back since
      const row = await D().query("SELECT content, ts FROM tg_messages WHERE persona = $1 AND ts > $2 ORDER BY ts DESC, id DESC LIMIT 60", [persona, D().now() - 6 * 3600e3]).then(({ rows }) => (rows || []).find((x) => x.role !== 'assistant' && norm(mine(x.content)) === norm(text))).catch(() => null);
      if (row && spent(text, Number(row.ts), await W.list())) return null;
      at = row ? Number(row.ts) : D().now();
    }
    const before = await talk(persona, text).catch((e) => { console.error(`push ahead failed: reading the conversation: ${e.message}`); return []; });
    const last = [...before].reverse().find((m) => m.role === 'assistant');
    if (!force && !worth(text, last && last.text, jobs.some(live))) return null;
    const q = W.quotedReply ? W.quotedReply(asked) : null;
    const user = `THE JOBS:\n${jobs.slice(-50).map((w) => jobLine(w, at)).join('\n')}\n\nTHE CONVERSATION, oldest first:\n${before.map((m) => `${m.role === 'user' ? 'MR. BURRUS' : 'ASSISTANT'}: ${ends(m.text)}`).join('\n') || convo || '(none)'}${q ? `\n\nHE USED REPLY ON THIS MESSAGE, so "it" is about that:\n${q.body.slice(0, 1500)}` : ''}\n\nHIS NEW MESSAGE:\n"""${text}"""`;
    const r = await twice(async () => parse(await D().ask(SYSTEM, user, 'push when done'), new Set(jobs.map((w) => w.id))));
    if (/\?\s*$/.test(text) && !/\b(?:don'?t|not|hold (?:off|up|that|it)|stop|cancel|never ?mind|first|instead|before|back)\b/i.test(text)) r.takeBack = []; // "Wait, what is that job again?" is a question: it takes nothing back
    const back = [], saved = [];
    // What he said before this and is still being answered: the thread gets it only later, and it must not read as a change of mind then (stands).
    const prior = require('./newestWord').before(at).slice(-6).map((x) => norm(spoken(x)).slice(0, 300)).filter(Boolean);
    if (r.whenDone.length && prior.length) for (const x of (await D().query("SELECT content, ts FROM tg_messages WHERE persona IN ('jarvis','ara') AND role = 'user' AND ts > $1 ORDER BY ts DESC LIMIT 40", [at - 30 * 60e3])).rows || []) { const k = prior.indexOf(norm(spoken(x.content)).slice(0, 300)); if (k >= 0) prior.splice(k, 1); } // already in it
    for (const w of jobs) {
      if (r.takeBack.includes(w.id) && live(w)) { if (save) await keep(w, null); back.push(w); }
      else if (r.whenDone.includes(w.id) && !(r.now && w.status === 'done' && !w.partial)) { if (save) await keep(w, { at, said: text, to: persona, ...(bare(text) && last ? { offer: lastAsk(last.text) } : {}), prior, ...(r.fresh ? { fresh: true } : {}) }); saved.push(w); }
    }
    // "Push it" with no "when it's done" in it is never held up by a guess here: the push gate reads that one as it always did.
    if ((saved.length || back.length || r.now) && !r.fresh) spend(text, at); // used: never carried over to the next job he orders
    if (!saved.length && !back.length && !(!r.now && ['new', 'unclear', 'general'].includes(r.which) && LATER.test(text))) return remember(text, null);
    const out = { only: !r.now, text: answer(r, jobs, saved, back), saved, him: forHim(r, saved, back) };
    out.note = `[PUSH WHEN IT'S DONE — the code read this in his message and already acted on it, no tag needed: ${out.text}]`;
    if (save) for (const w of saved) if (w.status === 'done') W.settleAhead(w.id).catch((e) => console.error(`push ahead failed: "${w.title}": ${e.message}`)); // it finished just before he said it
    return remember(text, out);
  } catch (e) {
    console.error(`push ahead failed: ${e.message}`);
    // Nothing is guessed. A "when / once / after" in it = it may be about later, so nothing goes out on it either.
    const later = /\b(?:when|whenever|once|if|as soon as|after|until|till|the (?:moment|minute|second))\b/i.test(text), said = 'the check that reads whether he means now or later did not answer, so nothing was saved and nothing was pushed. If he wants a job pushed when it is done, tell him plainly it did not save and ask him to say it once more.';
    const stop = !later && STOPPY.test(text) && MAYBE.test(text), lost = 'the check that reads whether he is taking a push back did not answer. It is looked at again right before anything goes out, but tell him plainly you could not confirm it.';
    if (stop) return remember(text, { failed: true, only: false, text: lost, saved: [], note: `[PUSH WHEN IT'S DONE: ${lost}]` });
    return later ? remember(text, { failed: true, only: true, text: said, saved: [], note: `[PUSH WHEN IT'S DONE: ${said}]` }) : null;
  }
}
// He dictates long messages; a push needs his own short words (ownerWords). Said inside a very long one it is never dropped quietly: they ask.
function long(asked) {
  const t = spoken(asked);
  return t && /\b(?:push|ship|merge)\b/i.test(t) && /\b(?:when|once|as soon as|after)\b/i.test(t) ? { only: true, saved: [], text: LONG, note: `[PUSH WHEN IT'S DONE: ${LONG}]` } : null;
}
const LONG = 'if his long message says to push a job when it is done, that was NOT saved (a message that long never counts as his push). Ask him in one short line whether that job should be pushed by itself when it is finished; his yes saves it.';
async function fromTag(asked, persona, convo = '') {
  if (!enabled()) return null;
  const hit = seen.get(norm(mine(asked) || spoken(asked)));
  if (hit && D().now() - hit.at < 10 * 60e3) return hit.out;
  return turn(asked, persona, { force: true, convo });
}

// "Build the map and push it when it's done": the job did not exist yet when he said it. `said` = his words that ordered it (workers.hisWordsFor).
const SYSTEM_NEW = `Mr. Burrus just ordered a NEW code job from his assistant. Below: the new job, the other jobs going on, and his own recent messages, numbered. Did he say that THIS NEW job should go live (push, ship, merge, put it live) by itself once it is finished? "Build it and push it", "fix that and ship it", "push it when it's done" about this work = yes. No: he says he wants to see it first or will say push himself; the words are about one of the OTHER jobs; he only asks a question; he talks about how pushing works; it is about posting, sending or publishing something that is not this code. An earlier "push it" or "when that one finishes, push it" that was about a job going on at that time is not about this one: it counts only when it is plainly about this new work. A plain yes to their own offer to build this AND push it when it's done is yes, and the message is that yes; a yes to an offer only to build it is not. In doubt = no.
Answer with JSON only: {"push":true|false,"message":<the number of the message that says it, or 0>}`;
// A word already used on a job, or a "push it" that was about finished work, never carries over to the next job he orders. What was read this session is
// in `used`; what was kept on a job (also one that is live, stopped or taken back since) is on the job itself (`w.spoke`), so a restart forgets nothing.
const used = new Map(); // his words -> when
const spend = (text, at) => { used.set(norm(text), at); if (used.size > 200) used.delete(used.keys().next().value); };
// order: a word kept on a NEW job counts for the others ordered in that same message ("build a resort and a court, push both when they're done").
function spent(t, ts, all, order = false) {
  const near = (at) => !ts || (ts >= at - 60e3 && ts <= at + 30 * 60e3), n = norm(t); // the thread has it a little later than he said it; the same words said again hours later are new
  return (used.has(n) && near(used.get(n))) || Object.values(all || {}).some((x) => (x.spoke || []).some((y) => !y.fresh && !(y.order && (order || D().now() - y.order < 3 * 60e3)) && norm(y.t) === n && near(y.at)));
}
// A bare "yes" means what it answered: kept with it, so he is shown both.
const bare = (t) => t.split(/\s+/).length <= 8 && !MAYBE.test(t.replace(/\bgo ahead\b/gi, '')) && !LATERW.test(t);
const lastAsk = (t) => { const q = String(t || '').match(/[^.!?\n]*\?/g); return (q ? q[q.length - 1] : String(t || '').slice(-160)).trim(); };
async function forNew(w, said) {
  if (!enabled() || !w || w.kind !== 'code' || w.purpose) return null;
  let msgs = String(said || '').split('\n---\n').map((t) => ({ t: t.trim(), ts: 0 })).filter((x) => x.t); const ordered = msgs.length ? norm(msgs[msgs.length - 1].t) : '';
  try {
    // Started on a short "yes, go" or a tap on the card: what he said before it, to either of them, is part of the order.
    if (msgs.length !== 1 || msgs[0].t.split(/\s+/).length <= 12) {
      const { rows } = await D().query("SELECT role, content, ts FROM tg_messages WHERE persona IN ('jarvis','ara') AND ts > $1 ORDER BY ts DESC LIMIT 16", [D().now() - 3 * 3600e3]);
      const before = (rows || []).slice().reverse().map((r) => ({ ts: Number(r.ts), them: r.role === 'assistant', t: r.role === 'assistant' ? (/^\[/.test(r.content) ? '' : String(r.content || '').trim()) : spoken(r.content) })).filter((x) => x.t);
      const have = new Set(before.filter((x) => !x.them).map((x) => norm(x.t)));
      msgs = [...before, ...msgs.filter((x) => !have.has(norm(x.t)))];
    }
    const NW = require('./newestWord'), order = msgs.length ? NW.heardAt(mine(msgs[msgs.length - 1].t) || msgs[msgs.length - 1].t) : 0;
    if (order) for (const x of NW.recent(order)) { const t = spoken(x); if (t && !msgs.some((y) => norm(y.t) === norm(t))) msgs.push({ t, ts: NW.heardAt(t) }); } // "and push it when it's done", said right after the order while it was being read
    const open = await openJobs(), all = { ...(await D().W.list()), ...Object.fromEntries(open.filter((x) => x.n && x.ahead).map((x) => [x.id, { spoke: [{ t: x.ahead.said, at: x.ahead.at, fresh: x.ahead.fresh }] }])) };
    msgs = msgs.filter((x) => x.them || !spent(x.t, x.ts || NW.heardAt(mine(x.t)), all, norm(x.t) === ordered));
    const offered = (i) => { for (let k = i - 1; k >= 0; k--) if (msgs[k].them) return msgs[k].t; else break; return ''; }; // what this message of his answered
    if (!msgs.some((x, i) => !x.them && (MAYBE.test(x.t) || LATERW.test(x.t) || MAYBE.test(offered(i).slice(-900))))) return null;
    const others = open.filter((x) => x.id !== w.id), cutTo = (t) => (t.length > 2500 ? `${t.slice(0, 1200)} … ${t.slice(-1200)}` : t);
    const user = `THE NEW JOB: "${w.title}"\n${short(w.task, 900)}\n\nOTHER JOBS:\n${others.slice(-25).map((x) => jobLine(x, D().now())).join('\n') || '(none)'}\n\nHIS MESSAGES, oldest first (numbered), with what they answered in between:\n${msgs.map((x, i) => (x.them ? `   (they: ${ends(x.t.replace(/\s+/g, ' '))})` : `${i + 1}. """${cutTo(x.t)}"""`)).join('\n')}`;
    const j = await twice(async () => { const m = /\{[\s\S]*\}/.exec(String(await D().ask(SYSTEM_NEW, user, 'push the new job when done') || '')); if (!m) throw new Error('no answer'); return JSON.parse(m[0]); });
    const hit = j.push === true && msgs[Number(j.message) - 1], t = hit && !hit.them && hit.t;
    if (!t) return null;
    if (!mine(t)) return { lost: true, text: LONG };
    // When he said it, for real: a take-back since then has to be seen. An order he gave long ago and can't be placed saves nothing.
    const at = require('./newestWord').heardAt(mine(t)) || await D().query("SELECT content, ts FROM tg_messages WHERE persona IN ('jarvis','ara') AND role = 'user' AND ts > $1 ORDER BY ts DESC LIMIT 1000", [D().now() - MAX_AGE_MS]).then(({ rows }) => { const r = (rows || []).find((x) => norm(mine(x.content)) === norm(mine(t))); return r ? Number(r.ts) : 0; });
    if (!at) return { lost: true, text: ' His order says to push it when it is done, but it could not be seen when he said that, so it did NOT save: ask him in one short line whether it should go out by itself when it is done.' };
    await D().W.setAhead(w.id, { at, said: mine(t), ...(bare(t) && offered(Number(j.message) - 1) ? { offer: lastAsk(offered(Number(j.message) - 1)) } : {}), to: w.askedBy || 'jarvis', order: D().now() });
    return { saved: true, text: ` His order says to push it when it is done, and that is ✓ SAVED on this job only: when it is finished and has passed its checks it goes out by itself and he is told. Say so, and don't ask him to say push for it.` };
  } catch (e) { console.error(`push ahead failed: "${w.title}": ${e.message}`); return { lost: true, text: ' If his order said to push it when it is done, that did NOT save (the check did not answer): ask him in one short line.' }; }
}

// ---- right before it goes out: does it still stand? --------------------------------------------------------------------------------------
const SYSTEM_STANDS = `Mr. Burrus told his assistants to push one job live by itself when it is finished. Below are his messages since then, oldest first, to any of his assistants. Did he take that back? TAKEN_BACK: he says not to push it, to wait or hold off with it, that he wants to see it first, that nothing should go out or be pushed, to stop or drop that job, to pause or stop all work, or he changes his mind about it in any way. KEPT: everything else: questions about it ("wait, what is that one again?"), asking why it isn't out yet, complaints, more details for the job, orders to push other things, and "wait" / "stop" / "hold on" about something else. If he took it back and later said again to push it, that is KEPT.
Answer exactly one word: KEPT or TAKEN_BACK.`;
// 'kept' | 'taken' | 'unknown' (couldn't be checked: then it does not go out).
async function stands(w) {
  const a = w.ahead;
  try {
    return await twice(async () => {
      const { rows } = await D().query("SELECT persona, content, ts FROM tg_messages WHERE role = 'user' AND ts > $1 ORDER BY ts ASC, id ASC LIMIT 6000", [a.at]);
      if ((rows || []).length >= 6000) throw new Error('too many messages since to read them all'); // the newest would be missing: not read = not pushed
      const prior = [...(a.prior || [])], early = (r) => { const k = prior.indexOf(norm(spoken(r.content)).slice(0, 300)); if (k < 0 || Number(r.ts) >= a.at + 30 * 60e3) return false; prior.splice(k, 1); return true; }; // he said it before, it was only answered after: that one copy. The same words again are new
      const said = (rows || []).filter((r) => !early(r)).map((r) => spoken(r.content)).filter(Boolean), have = new Set(said.map(norm));
      for (const x of require('./newestWord').recent(a.at)) { const t = spoken(x); if (t && !have.has(norm(t))) said.push(t); } // being answered this second, so not in the thread yet
      const later = said.filter((t) => norm(t) !== norm(a.said) && /[a-z]/i.test(t));
      const parts = [[]]; let n = 0;
      for (const t of later) { const s = t.length > 3000 ? `${t.slice(0, 1500)} … ${t.slice(-1400)}` : t; if (n + s.length > 14000) { parts.push([]); n = 0; } parts[parts.length - 1].push(s); n += s.length; }
      let v = 'kept';
      for (const p of parts.filter((x) => x.length)) { // in order, so a later "push it after all" counts
        const out = String(await D().ask(SYSTEM_STANDS, `THE JOB: "${w.title}"\nWHAT HE SAID (${when(a.at)}): "${a.said}"${v === 'taken' ? '\nHE TOOK IT BACK after that. Answer KEPT only if one of the messages below tells them again to push it; if none does, answer TAKEN_BACK.' : ''}\n\nHIS MESSAGES SINCE:\n${p.map((t, i) => `${i + 1}. ${t}`).join('\n')}\n\nOne word: KEPT or TAKEN_BACK.`, 'push when done: does it still stand') || '').trim().toUpperCase();
        if (/^\W*TAKEN/.test(out)) v = 'taken'; else if (/^\W*KEPT/.test(out)) v = 'kept'; else throw new Error(`answer "${short(out, 40)}"`);
      }
      return v;
    });
  } catch (e) { console.error(`push ahead failed: checking it still stands for "${w.title}": ${e.message}`); return 'unknown'; }
}

const TAKEN = 'you took that back after';
// Why it must not go out on that word, or ''. What only workers.js can see (another job's work on the branch) is checked there.
async function notYet(w) {
  const a = w.ahead, last = (l) => (l && l.length ? l[l.length - 1] : '');
  if (D().now() - a.at > MAX_AGE_MS) return 'you said that more than a week ago';
  if (w.checkNote === 'not checked') return 'the finished work could not be checked';
  if (last(w.checks) && last(w.checks) !== 'A+') return `the last check on it said ${last(w.checks)}, not A+`;
  if (last(w.grades) && last(w.grades) !== 'A+') return `the last grade A.R.A. gave it was ${last(w.grades)}, not A+`;
  const s = await stands(w);
  return s === 'kept' ? '' : s === 'taken' ? TAKEN : "it couldn't be checked whether you changed your mind since";
}

// ---- what he reads ------------------------------------------------------------------------------------------------------------------------
function line(w, aloud = false) {
  if ((w.going || (w.ahead && w.ahead.own && w.ahead.state === 'shipping')) && !w.shipped) return aloud ? 'It is being checked and pushed right now, on your word.' : "Is it live? Not yet. It is being checked and pushed right now, on your word. You'll hear when it's in.";
  const a = w.ahead; if (!a || w.kind !== 'code') return '';
  const q = quote(a), lead = aloud ? ['It is not live yet. ', 'It is live. '] : ['Is it live? Not yet. ', 'Is it live? Yes, it is in main. '];
  if (w.shipped) return a.state === 'waiting' ? '' : `${lead[1]}It went out because you already said to: ${q}.`;
  if (a.state === 'waiting' && a.after) return `${lead[0]}You already said to push it: ${q}. It is built on top of another job you also said to push, so it goes in right after that one. You don't have to say push.`;
  if (['checking', 'shipping'].includes(a.state)) return `${lead[0]}It is being pushed now, because you already said to: ${q}. You don't have to say push. You'll hear when it's in.`;
  if (a.state === 'held' || a.state === 'failed') return `${lead[0]}You already said to push it when it was done: ${q}. It was NOT pushed, because ${a.why}. Say "push" and I'll ship it.`;
  if (a.state === 'nothing') return `${aloud ? '' : 'Is it live? '}There is nothing to push: this job left no code of its own to put live, so what you said (${q}) had nothing to act on.`;
  if (a.state === 'waiting' && (w.partial || ['failed', 'needs_you'].includes(w.status))) return `${lead[0]}You already said to push it when it was done: ${q}. It isn't done, so it was NOT pushed.`;
  return '';
}
// After a job's name wherever a persona reads the job list.
const tagText = (w) => { const a = w.ahead; return !a || w.shipped || w.status === 'stopped' || a.recall ? '' : a.state === 'waiting' && (w.partial || ['needs_you', 'failed'].includes(w.status)) ? ` — he said to push this one when it is done (${quote(a)}), but it is NOT done: it goes out only if it is picked back up and finished` : a.state === 'waiting' ? ` — HE ALREADY SAID TO PUSH THIS ONE WHEN IT IS DONE: ${quote(a)}. It goes out by itself; never ask him to say push for it` : ['checking', 'shipping'].includes(a.state) ? ` — being checked and pushed right now ${a.own ? 'on his word' : `on what he said earlier: ${quote(a)}`}` : ''; };

module.exports = { typed, lead: (x) => { LEAD = x; }, _lead: () => LEAD, engine: (x) => { E = x; }, _engine: () => E, enabled, turn, fromTag, forNew, stands, notYet, TAKEN, line, tagText, quote, when, openJobs, SYSTEM, SYSTEM_NEW, SYSTEM_STANDS, OWN_WAY, MAX_AGE_MS, _set: (x) => { deps = x; seen.clear(); used.clear(); } };
