// T.A.L.O.N.'s playbook setups enter at the edge of their zone (owner, 2026-12-11:
// "the least loss and the most gain"). His own trades only: his hand orders
// ([TRADE_ENTER], setup 'manual', the app's own orders) never come through here.
//
//   - The zone is the 1H value area the location gate (entryLocation, talonBrain.js)
//     matched: an FVG, order block, breaker, the OTE band, a trend line zone, or a
//     single level (SMA20, a broken high/low, the range edge).
//   - A BUY enters at the BOTTOM of the zone, a SELL at the TOP. Price already at or
//     past that edge = market order now; otherwise a resting GTC limit at the edge.
//   - The stop goes just past the swept level: the zone's far side, or a recent sweep
//     wick beyond it on the 15m / 1H that is still holding (within one 1H ATR of the
//     zone), plus STOP_BUFFER_ATR (0.2x) the 1H ATR. guardStop (talonBrain.js) then
//     applies the main stop rule's minimum, the danger zone and the ceiling, and the
//     $40-per-position check, exactly as before. tlPlaceOrder sizes it: 0.02, cut down
//     only when the stop would lose more than $40 ($40 is a ceiling, never a target).
//   - A resting limit lives SETUP_LIMIT_MIN (60) minutes, and is cancelled sooner if
//     price reaches the scalp target or the stop without it (pendingTick, on the
//     5-min tick). A.R.A. tells him when one goes in (limitPlaced), fills (tradeOpened,
//     limitFilled) and ends unfilled (limitEnded). Journaled only on the fill.
//   - The zone and its edge ride on the journal row (zone_edge / zone_height), so a fill
//     that lands mid-zone is reported (checkFill in tradeJournal.js).
// State: app_settings.talon_setup_pending. node server/scripts/test-talon-zone-entry.js.
const { getSetting, setSetting, saveMemory } = require('./syncStore');
const tl = require('./tradeLocker');
const { roundPrice } = require('./marketStructure');

const STOP_BUFFER_ATR = 0.2;
const SWEEP_REACH_ATR = 1; // a sweep wick further than this past the zone isn't this zone's
const SWEEP_RECENT_BARS = 15;
const SETUP_LIMIT_MIN = Number(process.env.TALON_SETUP_LIMIT_MIN) || 60;
const KEY = 'talon_setup_pending';

// The entry and stop for a setup at `price` (pure). -> { skip } | { entry, limit|null, stopLoss, zone: { name, low, high, edge, height }, swept }
function zonePlan({ side, price, snap }) {
  const { entryLocation, LOCATION_ATR } = require('./talonBrain');
  const loc = entryLocation({ side, entry: price, snap });
  if (loc.skip) return { skip: loc.skip };
  const px = Number(price);
  const dir = side === 'buy' ? 1 : -1;
  const atr = Number(snap?.candles?.['1H']?.atr14);
  const z = loc.zone;
  if (!z || !(atr > 0)) return { skip: 'no zone / 1H ATR to place the entry at' };
  const edge = dir > 0 ? z.low : z.high;
  // A single level has no height: the band the location gate allows around it stands in.
  const height = Math.max(z.high - z.low, LOCATION_ATR * atr);
  const atEdge = (px - edge) * dir <= 0;
  const entry = atEdge ? px : roundPrice(edge);
  // The swept level: the zone's far side (or the entry, if price is already past it),
  // pushed out to any recent sweep wick beyond it that is still holding.
  let extreme = dir > 0 ? Math.min(z.low, entry) : Math.max(z.high, entry);
  let swept = null;
  for (const tf of ['15m', '1H']) {
    const st = snap?.structure?.[tf];
    for (const sw of st?.sweeps || []) {
      if (!sw.held || sw.implied !== dir || (st.n - 1 - sw.i) > SWEEP_RECENT_BARS) continue;
      const wick = Number(sw.wick);
      if (!isFinite(wick) || (extreme - wick) * dir <= 0) continue; // not beyond the zone
      if ((extreme - wick) * dir > SWEEP_REACH_ATR * atr) continue; // too far to be this zone's
      if (!swept || (swept.wick - wick) * dir > 0) swept = { tf, wick, level: Number(sw.level) };
    }
  }
  if (swept) extreme = swept.wick;
  const stopLoss = roundPrice(extreme - dir * STOP_BUFFER_ATR * atr);
  return { entry, limit: atEdge ? null : entry, stopLoss, swept, zone: { name: z.name, low: z.low, high: z.high, edge: roundPrice(edge), height } };
}

// --- resting setup limits ---------------------------------------------------------

async function loadPending() {
  const raw = await getSetting(KEY, '[]');
  try { const l = Array.isArray(raw) ? raw : JSON.parse(raw || '[]'); return Array.isArray(l) ? l : []; } catch { return []; }
}
const savePending = (list) => setSetting(KEY, JSON.stringify(list));
const legOpen = (l) => !l.done;

async function hasPending(sym) {
  return (await loadPending().catch(() => [])).some((p) => p.sym === sym && p.legs.some(legOpen));
}
// Resting scalp + swing pairs count toward MAX_PAIRS like open ones.
async function pendingPairs(sym) {
  return (await loadPending().catch(() => [])).filter((p) => p.sym === sym && p.legs.some((l) => l.pairId && legOpen(l))).length;
}

// Puts the setup's legs (a scalp, and its swing when there is one, per copy) in as
// limits at the edge. -> { placed, legs } | { error }
async function placeSetupLimits({ sym, side, plan, lv, copies = 1, rationale, setupId, trend, marketPrice }) {
  const { orderRejected, limitPlaced } = require('./talonAlerts');
  const legs = [];
  let lastErr = null;
  for (let copy = 0; copy < copies; copy++) {
    const pairId = lv.swingTakeProfit != null ? `${setupId}-${copy}` : null;
    for (const [setup, tp] of [['scalp', lv.takeProfit], ...(pairId ? [['swing', lv.swingTakeProfit]] : [])]) {
      try {
        const s = await tl.tlPlaceOrder({ symbol: sym, side, qty: tl.MAX_QTY, stopLoss: lv.stopLoss, takeProfit: tp, limitPrice: plan.limit });
        legs.push({ orderId: s.orderId, setup, takeProfit: s.takeProfit ?? tp, stopLoss: s.stopLoss ?? lv.stopLoss, qty: s.qty, pairId, limit: s.limitPrice ?? plan.limit });
      } catch (e) {
        lastErr = e;
        if (!(e.halted || e.tooWide || e.goldTooWide)) orderRejected({ symbol: sym, side: setup === 'swing' ? `${side} (swing half)` : side, error: e.message });
        if (setup === 'scalp') break; // no swing without its scalp
      }
    }
  }
  if (!legs.length) return { error: lastErr ? lastErr.message : 'no order placed' };
  const now = Date.now();
  const entry = {
    id: setupId, sym, side, limit: legs[0].limit, marketPrice, stopLoss: legs[0].stopLoss, takeProfit: lv.takeProfit,
    swingTakeProfit: legs.some((l) => l.setup === 'swing') ? lv.swingTakeProfit : null,
    zone: plan.zone, rationale, trend: trend || null, placedAt: now, expiresAt: now + SETUP_LIMIT_MIN * 60e3, legs,
  };
  const list = await loadPending().catch(() => []);
  list.push(entry);
  await savePending(list);
  limitPlaced({ symbol: sym, side, qty: legs[0].qty, limit: entry.limit, marketPrice, stopLoss: entry.stopLoss, takeProfit: entry.takeProfit,
    swingTarget: entry.swingTakeProfit, rationale, minutes: SETUP_LIMIT_MIN, kind: 'setup', zone: `the ${plan.zone.name}` });
  console.log(`talon-zone: ${side.toUpperCase()} LIMIT ${sym} @ ${entry.limit} (${plan.zone.name}, price ${marketPrice}) · SL ${entry.stopLoss} TP ${entry.takeProfit}${entry.swingTakeProfit != null ? ` + swing ${entry.swingTakeProfit}` : ''} · ${legs.length} leg(s)`);
  return { placed: true, legs };
}

// Every 5-min tick: each leg is filled (journal + alert), gone, or still waiting —
// cancelled at expiry, or once price has reached the scalp target or the stop.
// A cancel that fails is looked at again next tick (it may have filled meanwhile).
async function pendingTick({ now = Date.now() } = {}) {
  const list = await loadPending();
  if (!list.length) return list;
  const { recordTradeOpen, journalFailed, TRADER_ID } = require('./tradeJournal');
  const alerts = require('./talonAlerts');
  const keep = [];
  for (const p of list) {
    const dir = p.side === 'buy' ? 1 : -1;
    const filledNow = [];
    for (const l of p.legs.filter(legOpen)) {
      let st;
      try { st = await tl.tlOrderState(l.orderId); } catch (e) { console.error(`talon-zone: limit ${l.orderId} check failed —`, e.message); continue; }
      if (st.state === 'filled') {
        const fill = st.avgPrice ?? l.limit;
        l.done = 'filled'; l.fill = fill;
        await recordTradeOpen({ symbol: p.sym, side: p.side, qty: l.qty, entry: fill, stopLoss: l.stopLoss, takeProfit: l.takeProfit, rationale: p.rationale,
          orderId: l.orderId, setup: l.setup, auto: true, pairId: l.pairId, setupId: p.id, trend: p.trend, zone: p.zone, placedAt: p.placedAt, alert: false }).catch(journalFailed);
        filledNow.push(l);
      } else if (st.state === 'gone') {
        l.done = 'gone'; l.why = st.status;
      }
    }
    if (filledNow.length) {
      const scalps = filledNow.filter((l) => l.setup === 'scalp');
      const head = scalps[0] || filledNow[0];
      const swing = filledNow.find((l) => l.setup === 'swing');
      alerts.tradeOpened({ symbol: p.sym, side: p.side, qty: head.qty, entry: head.fill, stopLoss: head.stopLoss, takeProfit: head.takeProfit,
        swingTarget: swing && scalps.length ? swing.takeProfit : null, rationale: p.rationale, setup: head.setup, copies: Math.max(1, scalps.length), limitFilled: true });
      await saveMemory(TRADER_ID, `[auto-trade] limit filled ${p.side} ${p.sym} @ ${head.fill} at the edge of the ${p.zone?.name || 'zone'} · SL ${head.stopLoss} TP ${p.takeProfit}${swing ? ` + swing ${swing.takeProfit}` : ''} — ${p.rationale}`).catch(() => {});
      console.log(`talon-zone: limit ${p.side} ${p.sym} filled @ ${head.fill} (${filledNow.length} leg(s))`);
    }
    const open = p.legs.filter(legOpen);
    if (!open.length) {
      if (!p.legs.some((l) => l.done === 'filled')) alerts.limitEnded({ symbol: p.sym, side: p.side, limit: p.limit, why: `the broker shows it ${String(p.legs[0].why || 'cancelled').toLowerCase()}, unfilled` });
      continue;
    }
    let why = now >= p.expiresAt ? `not filled in ${SETUP_LIMIT_MIN} minutes` : null;
    if (!why) {
      const q = await tl.tlQuote(p.sym).catch(() => null);
      const px = Number(q?.mid);
      if (isFinite(px) && isFinite(Number(p.takeProfit)) && (px - p.takeProfit) * dir >= 0) why = `price reached the target ${p.takeProfit} without it`;
      else if (isFinite(px) && isFinite(Number(p.stopLoss)) && (p.stopLoss - px) * dir >= 0) why = `price hit the stop ${p.stopLoss} before it filled`;
    }
    if (!why) { keep.push(p); continue; }
    let failed = false;
    for (const l of open) {
      try { await tl.tlCancelOrder(l.orderId); l.done = 'cancelled'; }
      catch (e) { failed = true; console.error(`talon-zone: cancel ${l.orderId} failed —`, e.message); }
    }
    if (failed) { keep.push(p); continue; }
    if (!p.legs.some((l) => l.done === 'filled')) alerts.limitEnded({ symbol: p.sym, side: p.side, limit: p.limit, why: `cancelled, ${why}` });
    console.log(`talon-zone: limit ${p.side} ${p.sym} @ ${p.limit} cancelled — ${why}`);
  }
  await savePending(keep).catch((e) => console.error('talon-zone failed: pending save —', e.message));
  return keep;
}

// [TRADING_OFF] / a market switched off / done for the day: cancel resting setup
// limits (all, or `only` these markets). One that won't cancel stays, so a fill is
// still journaled. -> number cancelled
async function cancelResting(only = null) {
  const list = await loadPending().catch(() => []);
  let n = 0;
  const keep = [];
  for (const p of list) {
    if (only && !only.includes(String(p.sym).toUpperCase())) { keep.push(p); continue; }
    let failed = false;
    for (const l of p.legs.filter(legOpen)) {
      try { await tl.tlCancelOrder(l.orderId); l.done = 'cancelled'; n++; }
      catch (e) { failed = true; console.error(`talon switch failed: cancelling setup limit ${l.orderId}: ${e.message}`); }
    }
    if (failed) keep.push(p);
  }
  if (list.length) await savePending(keep);
  return n;
}

module.exports = { zonePlan, placeSetupLimits, pendingTick, cancelResting, hasPending, pendingPairs, loadPending, STOP_BUFFER_ATR, SETUP_LIMIT_MIN };
