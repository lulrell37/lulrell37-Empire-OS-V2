// A reply that answers another persona's lane without that persona being consulted (worker #366, owner 2026-12-10).
//
// promisedHandoffs / delegations catch a BROKEN PROMISE to hand off. This catches the other case: no hand-off was
// ever claimed or tried, and the reply still states the substance of a topic another persona owns (J.A.R.V.I.S.
// quoting an hourly rate himself instead of getting it from A.T.L.A.S.). Owner's standing rule, 2026-12-07: no
// keyword triggers, so the detection is a judgment (one cheap model call on the reply's meaning), never a phrase or
// keyword list. Code only does the bookkeeping around it: who owns which lane (ROSTER / ARA_ROUTE), who was actually
// consulted this turn (sink.relayed), and which turns are eligible.
//
// Flow (personaRuntime.js, next to the claim check): `judge` -> lanes whose owner nobody consulted ->
// ONE LANE_ROUND ("get it from them with [RELAY_TO]") -> still unconsulted: the reply carries a plain ⚠️ line
// (`noticeLine`). Never blocks his message, never changes trading / money / login logic. Off since 2026-12-11; LANE_CHECK=on.
// node server/scripts/test-lane-check.js
// RETIRED 2026-12-11 (owner: "a persona no longer pulls teammates in on its own"): this round pulled a lane owner in on
// meaning alone, which is exactly what he stopped. Off unless LANE_CHECK=on (it's kept for reference, never wired by default).
const enabled = () => String(process.env.LANE_CHECK || '').toLowerCase() === 'on';

const MODEL = () => process.env.LANE_CHECK_MODEL || 'claude-haiku-5-5';
const MIN_CHARS = 60; // a one-liner has no room to answer a lane; not a keyword gate

// Only his own top-level message on a live turn: not relays / jobs (a relayed persona is already the consulted lane owner),
// bot-sent turns ("[SENT ON YOUR OWN…"), replays, queued / resumed turns, empty text.
function eligible({ persona, userText, reply, replay = false, topLevel = true } = {}) {
  if (!enabled() || replay || !topLevel || !persona) return false;
  if (!String(userText || '').trim() || /^\s*\[/.test(String(userText))) return false;
  return String(reply || '').replace(/\s+/g, ' ').trim().length >= MIN_CHARS;
}

const SYSTEM = (route, self) => `You audit ONE chat reply from the persona "${self}" in a team of AI personas. Each persona owns a lane (WHO OWNS WHAT): ${route}

Decide which OTHER personas' lanes the reply substantively answers itself. A reply "substantively answers" a lane when it states the specifics that lane owner would be asked for: figures, rates, prices, price strategy, budget or target numbers, positions or trade calls, legal conclusions, code diagnoses, health plans, and so on — as the persona's own knowledge, as if the question were settled.

NOT a lane answer (return nothing for these): small talk, acknowledging, asking him a question, saying it will check or pass it on, general opinions with no specifics, restating what HE said in his own message, anything that came back in the TEAMMATE RESULTS or LOOKUP RESULTS shown (that is consulted, sourced information), content in the persona's OWN lane, and an ordinary topic that crosses no clear lane. Also NOT a lane answer: teaching or explaining general knowledge (a lesson, a how-it-works), and plainly reporting facts already on record (his calendar, his logged numbers, what a desk alert said) — only a judgment, estimate, recommendation or decision about HIS situation that the owner of that lane would make counts. When unsure, return nothing: a false flag is worse than a miss.

Answer with ONLY JSON: {"lanes":[{"id":"<persona id>","said":"<the reply's own words that answer that lane, max 160 chars>"}]} or {"lanes":[]}. Use only persona ids from the list.`;

function userBlock({ userText, reply, relayedReplies = '', lookups = '', consulted = [] }) {
  return `HIS MESSAGE:\n${String(userText || '').slice(0, 1500)}\n\nTEAMMATE RESULTS this turn (consulted: ${consulted.join(', ') || 'nobody'}):\n${String(relayedReplies || '(none)').slice(0, 2500)}\n\nLOOKUP RESULTS this turn:\n${String(lookups || '(none)').slice(0, 1500)}\n\nTHE REPLY TO AUDIT:\n${String(reply || '').slice(0, 3500)}`;
}

function parse(out, ids) {
  let t = String(out || '').trim();
  const m = t.match(/\{[\s\S]*\}/);
  if (!m) return [];
  let j; try { j = JSON.parse(m[0]); } catch { return []; }
  const arr = Array.isArray(j.lanes) ? j.lanes : [];
  const seen = new Set(); const res = [];
  for (const l of arr) {
    const id = String((l && l.id) || (typeof l === 'string' ? l : '')).toLowerCase().trim();
    if (!id || seen.has(id) || !ids.includes(id)) continue; // an id that isn't a persona is ignored
    seen.add(id);
    res.push({ id, said: String((l && l.said) || '').replace(/\s+/g, ' ').slice(0, 160) });
  }
  return res;
}

// Returns [{ id, said }] — lanes the reply answers whose owner was not consulted. `ask` is injectable for tests.
async function judge(ctx, { ask = null } = {}) {
  const { ROSTER, ARA_ROUTE } = require('./personas');
  const self = ctx.persona;
  const consulted = [...new Set([...(ctx.consulted || []), self])];
  const ids = Object.keys(ROSTER);
  const call = ask || (async (system, user) => require('./llm').claudeText(system, [{ role: 'user', content: user }],
    { maxTokens: 400, model: MODEL(), timeoutMs: 25000, source: 'lane check', noGrok: true }));
  let out;
  try { out = await call(SYSTEM(ARA_ROUTE, `${(ROSTER[self] || {}).name || self} (${self})`), userBlock({ ...ctx, consulted })); }
  catch (e) { console.error(`lane check failed: ${e.message}`); return []; }
  // Code, not the model, decides who counts as unconsulted: the owner already relayed to this turn, the persona itself
  // and anyone on the relay chain never flag.
  return parse(out, ids).filter((l) => !consulted.includes(l.id) && !(ctx.chain || []).includes(l.id));
}

const LANE_ROUND = (lanes, names) => `[Your reply answers ${lanes.map((l) => `${names[l.id] || l.id}'s lane (${l.said ? `"${l.said}"` : 'their topic'})`).join(' and ')} yourself, and nobody from that lane was consulted this turn, so those specifics are your guess, not theirs. Mr. Burrus's rule: when a topic is another persona's lane, you get it from them, then answer. Do it now: emit [RELAY_TO: id | the complete question with his words and every detail they need] for each, and nothing else. Never mention this note, checks, flags or server notes to him.]`;

function noticeLine(lanes, names) {
  const who = lanes.map((l) => names[l.id] || l.id).join(' or ');
  return `this answers ${who}'s lane and ${who} was not consulted — treat the specifics as unconfirmed until they weigh in`;
}

module.exports = { enabled, eligible, judge, parse, LANE_ROUND, noticeLine, SYSTEM, userBlock };
