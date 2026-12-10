// A.R.A. is always free to talk (owner, 2026-12-07 7:55 PM ET: "I can't wait for her to do something. I need her
// here at all times"). The same three things J.A.R.V.I.S. has, adapted to her:
//   1. FRONT DESK: while one of her Telegram turns is running (relays, research, browsing, venture steps),
//      a new message from him is NOT queued behind it (turnQueue exempts her) and NOT cancelling it: it is answered
//      at once, a short reply that knows what she is already working on. begin / end / current track the running turn.
//   2. BACKGROUND JOBS: [ARA_JOB_START / STATUS / STOP / MESSAGE / SHIP] (server/workers.js owner 'ara'): the same
//      machinery, the same 5-slot hard cap and queue as J.A.R.V.I.S., reports from HER bot, shown on her own
//      persona board and GET /jobs. Same agree-first gate as his (workers.startGate): a clear order starts it, a
//      question or a problem report does not; she has no Confirm cards (araConfirm.js), so there is no Start card.
//   3. DESK CAP: a turn that runs past ARA_DESK_MIN (4) minutes is handed to a background job (handToJob) so she
//      never goes silent; she says so in the first person.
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

// A turn that ran past the cap becomes a background job; returns the first-person line he is told.
async function handToJob(ownerText, partial = '') {
  const W = require('./workers');
  const ask = String(ownerText || '').replace(/^\[[^\]]*\]\s*/, '').trim();
  const title = ask.replace(/\s+/g, ' ').slice(0, 60) || 'Task from Mr. Burrus';
  const go = W.ownerGo(ownerText);
  const task = `Mr. Burrus asked A.R.A.:\n${ask}${partial ? `\n\nWhat she had so far (a start, not the answer):\n${String(partial).slice(0, 3000)}` : ''}\n\nHer own turn was still running after ${Math.round(capMs() / 60000)} minutes, so this was handed to a background job. Her turn may already have done part of it (a receipt, a note, a relay): check before redoing any of it, and never redo something that sends, posts, buys, deletes or trades.\n\n` +
    (go ? 'Do the whole task. Report what you did and what he needs to decide.'
      : 'He has NOT agreed on a fix yet. Investigate only: find the real answer with evidence, and propose the next step. Do not change or commit code. Your report ends with the question of whether to go ahead.');
  const w = await W.start({ kind: W.researchOnly(title, ask) ? 'research' : 'code', title: go ? title : `Look into: ${title}`.slice(0, 60), task, owner: 'ara' });
  const going = w.slot && w.status === 'running';
  if (!W.isAra(w) && w.kind === 'code') return `That's code work, so I've passed it to J.A.R.V.I.S. and he's on it${going ? '' : ' as soon as a slot frees'}. I'm still right here.`;
  const lines = go
    ? (going
      ? [`That's more than a quick answer, so I've moved it to the background (slot ${w.slot} of 5) and I'm still right here. I'll bring you the result when it's done.`,
        `This one needs real time, so I've got it going on the side and I'm free to talk. I'll come back with the result.`]
      : [`That's more than a quick answer, so I've lined it up in the background; it starts the moment one of my five slots frees. I'm still right here.`])
    : [`That needs a proper look, so I'm digging into it on the side (investigating only). I'll come back with what I find, and nothing changes until you say go.`];
  return lines[Math.floor(Math.random() * lines.length)];
}

// Her tag names → workers.tag with owner 'ara'.
const NAMES = new Set(['ARA_JOB_START', 'ARA_JOB_STATUS', 'ARA_JOB_STOP', 'ARA_JOB_MESSAGE', 'ARA_JOB_SHIP']);

module.exports = { STALE_MS, enabled, capMs, begin, end, current, frontDeskBlock, handToJob, short, NAMES, _reset: () => { turns.clear(); }, _setDeps: (d) => { deps = d; } };
