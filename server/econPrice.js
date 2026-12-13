// 8:30 data desk: read PRICE, not only the surprise score (owner, 2026-12-11 7:32 AM ET: "If the news comes in and
// the numbers move the markets, we need to be in a trade. Needs to be analyzing it every 30 seconds until 8:40").
// 2026-12-11 price moved on the release, W.I.R.E. said "no reaction" and nothing traded, because the desk decided
// from actual-vs-forecast only. Pure maths here (testable); the reads go through injected functions.
//
//   baseline  — each market's price at 8:29:30 ET (live quote, else the last closed 1m bar before 8:30), saved
//               in app_settings.wire_830_baseline BEFORE any order; a restart reloads it
//   move      — price now minus baseline, measured in the market's own volatility: the average 1m range of the
//               last hour (closed bars). A move clears the bar at MOVE_MULT x that (>= MIN_ATR_FRAC x 15m ATR
//               when we have it), so a quiet minute is never a signal and a fast market needs a bigger move
//   signal    — the direction of the move. Price wins over the surprise score when they disagree.
// No volatility read = no signal for that market (stated, never guessed). A bad quote (tlQuote's badQuote guard)
// is a failed read, never a price.
const MOVE_MULT = 4;            // x average 1m range
const MIN_ATR_FRAC = 0.35;      // and at least this fraction of the 15m ATR
const VOL_BARS = 60;            // last hour of 1m bars
const num = (v) => (v == null || v === '' || !isFinite(Number(v)) ? null : Number(v));

// Average high-low range of the closed 1m bars (the open one is left out).
function avgRange(bars, nowMs = Date.now()) {
  const closed = (bars || []).filter((b) => Number(b.t) + 60e3 <= nowMs && num(b.h) != null && num(b.l) != null && Number(b.h) >= Number(b.l)).slice(-VOL_BARS);
  if (closed.length < 10) return null;
  const a = closed.reduce((s, b) => s + (Number(b.h) - Number(b.l)), 0) / closed.length;
  return a > 0 ? a : null;
}
// The bar for a minute t (closed, ends at or before `beforeMs`): last close before 8:30.
function closeBefore(bars, beforeMs) {
  const b = (bars || []).filter((x) => Number(x.t) + 60e3 <= beforeMs && num(x.c) != null && Number(x.c) > 0).slice(-1)[0];
  return b ? Number(b.c) : null;
}
// The reaction of one market. base = { price, unit, atr? }.
function reaction(base, price) {
  const p = num(price), b = num(base?.price), unit = num(base?.unit);
  if (p == null || b == null || b <= 0) return { ok: false, why: 'no price read' };
  if (unit == null) return { ok: false, why: 'no volatility read' };
  const move = p - b;
  const bar = Math.max(MOVE_MULT * unit, num(base.atr) != null ? MIN_ATR_FRAC * Number(base.atr) : 0);
  const mult = Math.abs(move) / unit;
  return { ok: true, move, pct: (move / b) * 100, mult, bar, dir: move > 0 ? 'up' : move < 0 ? 'down' : 'flat', signal: Math.abs(move) >= bar ? (move > 0 ? 'buy' : 'sell') : null };
}
const fmt = (v) => (Math.abs(v) >= 10 ? v.toFixed(2) : Math.abs(v) >= 1 ? v.toFixed(3) : v.toFixed(5));
// One plain line for the alert and the brief: how far, which way, from where.
function describe(sym, base, r) {
  if (!r || !r.ok) return `${sym}: no price reading (${r?.why || 'unavailable'})`;
  const word = r.signal ? `${r.dir === 'up' ? 'rose' : 'fell'} — a real move (${r.mult.toFixed(1)}x its average minute)` : r.dir === 'flat' ? 'unchanged' : `${r.dir === 'up' ? 'edged up' : 'edged down'} — inside its normal noise (${r.mult.toFixed(1)}x an average minute)`;
  return `${sym}: ${fmt(base.price)} -> ${fmt(base.price + r.move)} (${r.move >= 0 ? '+' : ''}${fmt(r.move)}, ${r.pct >= 0 ? '+' : ''}${r.pct.toFixed(2)}%) ${word}`;
}
// Read one market: { price, unit, atr } from injected deps (tests) or TradeLocker.
async function readBase(sym, deps = {}, nowMs = Date.now(), beforeMs = nowMs) {
  const tl = deps.tl || require('./tradeLocker');
  let bars1 = [], price = null, atr = null;
  try { bars1 = await (deps.history || tl.tlHistory)(sym, '1m', 90); } catch { /* quote may still work */ }
  // Late (a restart after 8:30): the live quote is already the move, so the baseline comes from the bars before 8:30:00,
  // and the volatility from the hour before it, never from the news bars.
  const late = beforeMs < nowMs - 5000;
  if (late) {
    price = closeBefore(bars1, beforeMs);
    if (price == null) return { error: 'no 1m bars from before 8:30 to rebuild the baseline' };
    return { price, unit: avgRange(bars1.filter((b) => Number(b.t) + 60e3 <= beforeMs), beforeMs), atr: null, late: true };
  }
  try { const q = await (deps.quote || tl.tlQuote)(sym); price = num(q.mid ?? q.bid ?? q.ask); } catch (e) { return { error: e.message }; }
  if (price == null) price = closeBefore(bars1, beforeMs);
  try { const b15 = await (deps.history || tl.tlHistory)(sym, '15m', 40); const { analyzeStructure, closedBars } = require('./marketStructure'); atr = num(analyzeStructure(closedBars(b15, '15m'))?.atr); } catch { /* optional */ }
  return { price, unit: avgRange(bars1, nowMs), atr };
}
module.exports = { MOVE_MULT, MIN_ATR_FRAC, avgRange, closeBefore, reaction, describe, readBase, fmt };
