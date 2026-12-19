// A.R.A. is always free to talk (owner, 2026-12-07 7:55 PM ET: "I can't wait for her to do something. I need her
// here at all times"). The same three things J.A.R.V.I.S. has, adapted to her:
//   1. FRONT DESK: while one of her Telegram turns is running (relays, research, browsing, venture steps),
//      a new message from him is NOT queued behind it (turnQueue exempts her) and NOT cancelling it: it is answered
//      at once, a short reply that knows what she is already working on. begin / end / current track the running turn.
//   2. BACKGROUND JOBS: [ARA_JOB_START / STATUS / STOP / MESSAGE / SHIP] (server/workers.js owner 'ara'): the same
//      machinery, the same 5-slot hard cap and queue as J.A.R.V.I.S., reports from HER bot, shown on her own
//      persona board and GET /jobs. Same agree-first gate as his (workers.startGate): a clear order starts it, a
//      question or a problem report does not; she has no Confirm cards (araConfirm.js), so there is no Start card.
//   3. DESK CAP: a turn past ARA_DESK_MIN (4) minutes tells him she's still on it, keeps going, and its answer goes out when
//      it's ready (2026-12-19; it used to be handed to a build job of hers).
//   4. BUILDS ARE J.A.R.V.I.S.'S (sheBuilds): a code job of hers starts as his unless he told HER to build it.
// Everything he reads or hears is first person ("I'm on it"), never "worker" (workers.FIRST_PERSON).
// ARA_FRONT_DESK=off puts her back in the one-at-a-time queue. node server/scripts/test-ara-desk.js
const enabled = () => process.env.ARA_FRONT_DESK !== 'off';
let deps = null;
const capMs = () => (deps && deps.capMs != null ? deps.capMs : Math.max(0, Number(process.env.ARA_DESK_MIN == null ? 4 : process.env.ARA_DESK_MIN)) * 60e3);

const turns = new Map(); // id -> { what, startedAt }
let seq = 0;
function begin(text, now = Date.now()) {
  const id = ++seq;
  turns.set(id, { what: short(text), startedAt: now });
  return id;
}
const end = (id) => { turns.delete(id); };
// The oldest running full turn, or null.
// A turn that has been "running" for over STALE_MS is a hung one: it no longer makes every later message a front-desk reply.
const STALE_MS = 30 * 60e3;
function current(now = Date.now()) {
  let best = null;
  for (const [id, t] of turns) {
    if (now - t.startedAt > STALE_MS) { turns.delete(id); continue; }
    if (!best || t.startedAt < best.startedAt) best = t;
  }
  return best;
}
function short(t, n = 90) {
  const w = String(t || '').replace(/^\[[^\]]{0,60}\]\s*/, '').replace(/\[[^\]]*\]/g, ' ').replace(/\s+/g, ' ').trim();
  return w.length > n ? `${w.slice(0, n - 1).replace(/\s+\S*$/, '')}…` : w;
}

// The block a front-desk turn carries.
function frontDeskBlock(onJob, now = Date.now()) {
  const mins = Math.max(1, Math.round((now - onJob.startedAt) / 60000));
  return `[FRONT DESK — you are already in the middle of something for him: "${onJob.what}" (${mins} min in). It keeps going; you do NOT stop or redo it. This new message from him gets a quick, short answer from you right now (a few sentences, in your own voice, no research or tools beyond a lookup that takes seconds). Say briefly what you're on if it helps. If he gives you a new task, start it in the background with [ARA_JOB_START: …] when it is a clear order (agree first otherwise) and tell him in one line that you've started it. A change to what you're already doing → tell him you'll fold it in when that finishes. Never say you're unavailable, and never say you're stuck behind anything.]`;
}

// A turn past the cap keeps running and its real answer goes out when it's ready; meanwhile he is told she's still on it.
// (Until 2026-12-19 it became a build under her name: "get the list from Jarvis and have him build the site" turned into
// job #487, which built the site herself while her real answer, the list, was never sent.)
const STILL = [
  "This one's taking me a minute. I'm still on it, and I'm right here if you need anything else. You'll get the full answer as soon as it's ready.",
  "Still working on that for you. Keep talking to me if you want, I'll send the answer the second I have it.",
];
const stillOnIt = () => STILL[Math.floor(Math.random() * STILL.length)];

// She delegates, J.A.R.V.I.S. builds (owner, 2026-12-19: "I tell ara to build something she is to go to jarvis always unless i
// tell her i need her to build something"). True only when his own message tells HER to do the building herself.
const HER_SYSTEM = `Mr. Burrus is talking to A.R.A., his assistant and delegator. Building work (websites, code, app changes, fixes) goes to J.A.R.V.I.S. by default, even when he says it to her as "build me…" or "fix…". Decide whether in THIS message he clearly wants A.R.A. HERSELF to do the building, not J.A.R.V.I.S. or anyone else: "you build it", "A.R.A., I need YOU to build this", "do it yourself, don't give it to Jarvis". A plain order to build, or telling her to have someone else do it, is NOT that. Judge by meaning. Answer exactly one word: HER or JARVIS.`;
async function sheBuilds(asked) {
  const IJ = require('./intentJudge'), t = IJ.his(asked);
  if (!t) return false;
  return (await IJ.choose('who builds', HER_SYSTEM, `His message:\n"${t.slice(0, 1500)}"\n\nHER or JARVIS?`, ['HER', 'JARVIS'], { fallback: 'JARVIS' })) === 'HER';
}

// Her tag names → workers.tag with owner 'ara'.
const NAMES = new Set(['ARA_JOB_START', 'ARA_JOB_STATUS', 'ARA_JOB_STOP', 'ARA_JOB_MESSAGE', 'ARA_JOB_SHIP']);

module.exports = { STALE_MS, enabled, capMs, begin, end, current, frontDeskBlock, stillOnIt, sheBuilds, short, NAMES, _reset: () => { turns.clear(); }, _setDeps: (d) => { deps = d; } };
