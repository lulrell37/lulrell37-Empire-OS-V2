// A job must be the thing he asked for, not a persona's own extra step (owner's standing rule, 2026-11-23: "get his
// explicit approval before starting any job, worker, scan or fix — giving him a task counts as approval, but unrequested
// follow-up fixes, reruns or extra steps don't").
//
// 2026-12-18 7:24 PM ET: he asked A.R.A. only to look in two Drive notes for his X password. She read them (no password),
// then in the same turn emitted [BROWSE: Go to x.com and sign up for a new account using lulrell37@gmail.com…] and the
// browser ran for ~10 minutes filling in a brand-new account until X's bot check stopped it. Nothing gated it: [BROWSE] had
// no approval check at all, and the go gate on [ARA_JOB_START] / [WORKER_START] only asked "is his message a go?" — his
// message WAS an order (to read the notes), so any job would have passed.
//
// `check()` asks ONE more question, by meaning (server/intentJudge.js): is THIS job what he asked for (or a direct way to do
// exactly that, or something he agreed to when it was offered), or the persona's own extra step beyond it (signing up /
// creating an account, signing in somewhere new, buying, posting, changing settings, a different task)? Only ASKED runs. An
// extra step becomes a question to him (no job, no card), the same way her switches need his own words (switches.js tag()).
// Code keeps what code is sure of: only his own words count (ownerWords.own; bot-sent turns, relays' wrappers, pasted
// documents are never an order), and a job a code job of his runs from its shell (`worker`) was already approved when that
// job started. The model unavailable = not started (he is asked), never run blind.
// node server/scripts/test-job-scope.js
const SYSTEM = `You check ONE job an AI assistant (A.R.A. or J.A.R.V.I.S.) is about to start for Mr. Burrus. His standing rule: a job runs without asking him only when it IS what he asked for. Giving them a task counts as approval for that task; an extra step they decided on by themselves does not.
Decide by MEANING, never by keywords:
ASKED — the job is what his message asks for, or the direct way to do exactly that. An order to sign up, join, register, or make / create / open / get him an account or a page somewhere IS his order to create that account, however he words it ("go make a Pinterest account for the brand" = signing up for Pinterest is ASKED) (he said "find out X" and the job looks X up; he said "sign me up for X" and the job signs him up for X; he said "check the site" and the job opens the site and reads it), or he is agreeing to this job after it was offered or asked about in the assistant's last reply ("yes", "do it", "go ahead").
EXTRA — the job goes beyond what he asked: a step they invented as a means to his ask or as a next step after it. Above all: creating or signing up for a NEW account he didn't ask for, signing in to a site he didn't name, buying or paying, posting, sending or messaging anyone, changing settings or data, deleting, or a different task than the one he gave. Example: he said "check if the notes have my X password" — opening the notes is ASKED; going to x.com to sign up for a new account is EXTRA.
A question from him ("can you…?" asking for it is still an order), typos and voice-to-text mistakes are normal. If his message is only a question about something, a complaint or chat, a job doing something new is EXTRA.
Answer exactly one word: ASKED or EXTRA.`;

const FOLLOW = /^\s*\[SENT ON YOUR OWN — a follow-up[\s\S]*?He asked: "([\s\S]*?)"\. (?:His words there are his order|Come back to him)/;
const QUOTED = /^\s*\[HE IS REPLYING TO [\s\S]*?:\s*"([\s\S]*?)"\.? What he says next is about THAT message[^\]]*\]\s*/;

// His own words this turn ('' when there are none). A follow-up the persona promised him carries his original message
// ("He asked: …") — those are still his words; any other bot-sent turn has none.
function hisWords(asked) {
  const s = String(asked || '');
  const f = s.match(FOLLOW);
  if (f) return require('./ownerWords').own(f[1]).trim();
  return require('./intentJudge').his(s);
}

async function lastReply(persona) {
  try {
    const q = (deps && deps.query) || require('./db').query;
    const { rows } = await q("SELECT content FROM tg_messages WHERE persona = $1 AND role = 'assistant' ORDER BY ts DESC, id DESC LIMIT 1", [persona]);
    return String((rows && rows[0] && rows[0].content) || '').slice(-2000);
  } catch (e) { console.error(`job scope failed: last reply: ${e.message}`); return ''; }
}

let deps = null;

// { run: true } or { run: false, text } — `kind` names the job ('browse' | 'code' | 'research'), `task` is the job's words.
async function check({ persona = 'ara', tag = 'BROWSE', kind = 'browse', task = '', asked = '', worker = false, prev, judge = null } = {}) {
  if (process.env.JOB_SCOPE === 'off') return { run: true };
  if (worker) return { run: true }; // a running code job of his, calling its own tools: approved when it started
  const who = persona === 'jarvis' ? 'J.A.R.V.I.S.' : 'A.R.A.';
  const refuse = (why) => ({ run: false, scope: true, text: `${tag}: NOT STARTED — ${why} Nothing is running. Do what he actually asked with the tags you have (a note, a lookup), tell him what you found, and if you think this job is the next step, ask him in one short sentence ("Want me to …?"). It starts only when he says yes. Never say it's running.` });
  const his = hisWords(asked);
  if (!his) return refuse(`this ${kind} job wasn't asked for by Mr. Burrus in his own words this turn (a bot-sent turn, a hand-off or no message from him).`);
  const before = prev !== undefined ? prev : await lastReply(persona === 'jarvis' ? 'jarvis' : 'ara');
  const q = String(asked || '').match(QUOTED);
  const user = `${before ? `${who}'s last reply to him (an offer or question he may be answering):\n${String(before).slice(-2000)}\n\n` : ''}${q ? `He used Telegram's reply on this message:\n${q[1].slice(0, 1500)}\n\n` : ''}His message:\n"""${his.slice(0, 1500)}"""\n\nThe job ${who} is about to start (${kind}):\n"""${String(task || '').slice(0, 1500)}"""\n\nOne word: ASKED or EXTRA.`;
  let v;
  if (judge) { // a test stand-in for the model (workers._setDeps scope), its answer read the same way
    try { const raw = String(await judge(SYSTEM, user) || '').trim().toUpperCase(); v = /^EXTRA/.test(raw) ? 'EXTRA' : /^ASKED/.test(raw) ? 'ASKED' : null; }
    catch (e) { console.error(`job scope failed: ${e.message}`); v = null; }
  } else v = await require('./intentJudge').choose('job scope', SYSTEM, user, ['ASKED', 'EXTRA'], { fallback: null });
  if (v === 'ASKED') return { run: true };
  if (!v) return refuse(`I couldn't confirm this ${kind} job is what he asked for (the check didn't answer), so it waits for his yes.`);
  console.log(`job scope: ${persona} ${tag} held (not what he asked): ${String(task).replace(/\s+/g, " ").slice(0, 80)}`);
  return refuse(`this ${kind} job is a step you decided on, not what he asked for ("${his.slice(0, 160)}"). His rule: an extra step he didn't ask for (a new account, a sign-up, a sign-in somewhere new, buying, posting, a different task) needs his yes first.`);
}

module.exports = { check, hisWords, SYSTEM, _setDeps: (x) => { deps = x; } };
