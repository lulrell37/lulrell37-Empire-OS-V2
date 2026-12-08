// One turn at a time per persona, and a repeat of his message answered once
// (owner, 2026-12-07: S.T.E.P.H.A.N.I.E. "jumping around" in a lesson). His
// "Timing." arrived twice inside a minute; both ran as separate turns at once,
// the second against a history that did not have the first one's reply yet, so
// she answered a stale state and ran ahead of the lesson.
//   serialize(persona, fn)   runs fn after that persona's earlier turn finished
//                            (at most SERIAL_WAIT_MS of waiting, so one hung turn
//                            can never freeze a chat). J.A.R.V.I.S. is never queued:
//                            his front desk answers while his engine works. A.R.A.'s own (non-group) turns skip this queue too
//                            (server/araDesk.js via routes/telegram.js, owner 2026-12-07): a new message is
//                            answered at once while her long turn runs; in the group chat she is still queued.
//   isRepeat(persona, text)  true when he sent the same words to the same persona
//                            in the last DUP_WINDOW_MS (default 90 s). Bare yes / no /
//                            numbers / "next" are never repeats (a real second answer).
const SERIAL_WAIT_MS = Number(process.env.TURN_SERIAL_WAIT_MS || 240000);
const DUP_WINDOW_MS = Number(process.env.TURN_DUP_WINDOW_MS || 90000);
const tails = new Map();   // persona -> promise of the last queued turn
const recent = new Map();  // persona -> [{ key, at }]

const enabled = () => process.env.TURN_QUEUE !== 'off';
const key = (t) => String(t || '').toLowerCase().replace(/^\[[^\]]{0,60}\]\s*/, '').replace(/[^a-z0-9]+/g, ' ').trim();
const EXEMPT = /^(yes|yeah|yep|no|nope|ok|okay|next|continue|go|more|again|sure|done|stop|thanks|thank you|\d+(\.\d+)?|[a-d])$/;

function isRepeat(persona, text, now = Date.now()) {
  if (!enabled()) return false;
  const raw = String(text || '');
  if (/^\[(SENT ON YOUR OWN|The server restarted)/.test(raw)) return false;
  const k = key(raw);
  if (!k || k.length < 2 || EXEMPT.test(k) || /^[\d\s.,x×*+-]+$/.test(k)) return false; // empty, bare confirmations, numbers
  const list = (recent.get(persona) || []).filter((r) => now - r.at < DUP_WINDOW_MS);
  const dup = list.some((r) => r.key === k);
  if (!dup) list.push({ key: k, at: now });
  recent.set(persona, list);
  return dup;
}

async function serialize(persona, fn) {
  if (!enabled() || persona === 'jarvis') return fn();
  const prev = tails.get(persona) || Promise.resolve();
  let release;
  const mine = new Promise((r) => { release = r; });
  const tail = prev.then(() => mine);
  tails.set(persona, tail);
  let timer;
  await Promise.race([prev, new Promise((r) => { timer = setTimeout(r, SERIAL_WAIT_MS); })]);
  clearTimeout(timer);
  try { return await fn(); }
  finally { release(); if (tails.get(persona) === tail) tails.delete(persona); }
}

const _reset = () => { tails.clear(); recent.clear(); };
module.exports = { serialize, isRepeat, enabled, key, DUP_WINDOW_MS, _reset };
