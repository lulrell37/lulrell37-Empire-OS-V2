// BUILD HOLD (owner, 2026-12-10 5:09 PM ET: "Do not build anything else until I say to. I don't care what it is, an automatic
// check, nightly review, nothing gets built until I say so."). It was saved as a prompt rule only, so the automatic triggers
// (live review, nightly review, claim fix, gap audit, auto-fix, feature requests, fix-verify) kept starting code jobs; the
// live review that fired right after was one of them, and he had to repeat himself. Now it is a code gate:
// `app_settings.build_hold` = { since, why }, set from his own words (`apply`, run on every persona's turn) and lifted only by his
// words. While it is on, `workers.start` refuses every AUTOMATIC code job (`purpose` set) except the ship machinery he ordered
// himself (rebase / integration), queued automatic jobs wait, and failed ones don't rerun. His own clear order to build
// something ("build X", "go") is him saying so and still starts. HOLD=off: env BUILD_HOLD=off. node server/scripts/test-build-hold.js
const { getSetting, setSetting } = require('./syncStore');
const KEY = 'build_hold';
let deps = null;
const d = () => deps || { getSetting, setSetting };
let cache = null; // sync view for the queue pump: null = not read yet (treated as not held)
const enabled = () => process.env.BUILD_HOLD !== 'off';
// Purposes that are part of shipping something he already ordered pushed.
const EXEMPT = new Set(['rebase', 'integration']);

const BUILDISH = /\b(?:build(?:s|ing|ed)?|built|workers?|code jobs?|background jobs?|nightly review|live review|claim fix(?:es)?|gap audit|auto[- ]?fix(?:es)?)\b/i;
const HOLD = [
  /\b(?:do(?:n'?t| not)|never|stop|no more)\s+(?:build(?:ing)?|start(?:ing)?\s+(?:any\s+)?(?:more\s+)?(?:builds?|workers?|jobs?|code)|run(?:ning)?\s+(?:any\s+)?(?:builds?|workers?|jobs?))\b/i,
  /\bnothing\s+(?:gets|is|should|will|can|else)\s+(?:be\s+)?(?:built|build)\b/i,
  /\b(?:hold|pause|freeze|halt|suspend)\s+(?:all\s+|every\s+|any\s+)?(?:the\s+)?(?:builds?|building|workers?|code jobs?|background jobs?)\b/i,
  /\bno\s+(?:more\s+)?(?:builds?|building)\b/i,
];
const LIFT = [
  /\b(?:you can|you may|go ahead and|ok(?:ay)? to|feel free to)\s+(?:start\s+)?build(?:ing)?\s+(?:again|now|anything)\b/i,
  /\b(?:resume|lift|release|end|clear|remove)\s+(?:the\s+|all\s+)?(?:build\s+)?(?:hold|builds?|building)\b/i,
  /\b(?:start|begin)\s+building\s+again\b/i,
  /\bbuilds?\s+(?:are|is)\s+(?:back\s+)?on\b/i,
];
// A sentence that reports, asks or conditions rather than orders.
const SKIP = /\?\s*$|\b(?:if|unless|whether|when i say|what if|should|why|how|did|do you|can you|could you|would you|i (?:said|told)|told you|thought i)\b/i;

function detect(text) {
  const raw = require('./ownerWords').own(text);
  if (!raw || raw.length > 600) return null;
  const body = raw.replace(/["“”][^"“”]*["“”]/g, ' ');
  let out = null;
  for (const s of body.split(/(?<=[.!?\n])\s+/)) {
    const x = s.trim();
    if (!x || SKIP.test(x)) continue;
    if (LIFT.some((re) => re.test(x))) out = { lift: true };
    else if (BUILDISH.test(x) && HOLD.some((re) => re.test(x))) out = { hold: true, why: x.slice(0, 200) };
  }
  return out;
}

async function get() {
  if (!enabled()) { cache = null; return null; }
  try {
    const v = await d().getSetting(KEY, '');
    cache = v && typeof v === 'object' ? v : (v ? JSON.parse(String(v)) : null);
    if (cache && !cache.since) cache = null;
  } catch { /* unreadable: keep the last view */ }
  return cache;
}
async function set(why) {
  const v = { since: new Date().toISOString(), why: String(why || '').slice(0, 200) };
  await d().setSetting(KEY, JSON.stringify(v));
  cache = v;
  return v;
}
async function clear() {
  await d().setSetting(KEY, '');
  cache = null;
  try { await require('./workers').kick(); require('./workers')._pump && require('./workers')._pump(); } catch { /* the queue picks up on its next pass */ }
}

// Does the hold stop a job started for this purpose? Own orders (no purpose) and ship machinery pass.
const heldPurpose = (purpose) => !!purpose && !EXEMPT.has(purpose);
async function blocks(purpose) {
  if (!heldPurpose(purpose)) return '';
  const h = await get();
  return h ? `build hold is on since ${h.since} (he said: "${h.why}")` : '';
}
const heldNow = (w) => !!(enabled() && cache && w && w.kind === 'code' && heldPurpose(w.purpose));

// Run on his own words every turn (every persona, Telegram and the app's /shared path). Returns a line for the receipt or ''.
async function apply({ userText, depth = 0 } = {}) {
  if (!enabled() || depth) return '';
  const r = detect(userText);
  if (!r) return '';
  if (r.hold) {
    await set(r.why);
    return 'build hold ON: no code job starts on its own (nightly / live review, claim fixes, gap audit, auto-fix, feature requests) until he says to build again; his own clear orders still start';
  }
  if (r.lift && await get()) { await clear(); return 'build hold OFF: automatic code jobs can start again'; }
  return '';
}
async function line() {
  const h = await get();
  return h ? `BUILD HOLD IS ON (since ${h.since}; his words: "${h.why}"): nothing builds on its own; only his own clear order starts a code job.` : '';
}

module.exports = { detect, apply, get, set, clear, blocks, heldNow, heldPurpose, line, enabled, EXEMPT, _setDeps: (x) => { deps = x; cache = null; } };
