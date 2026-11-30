// T.A.L.O.N. enters on a RETEST when Mr. Burrus orders it (2026-11-30: "have Talon enter a buy
// on the retest in bitcoin" did nothing: [TRADE_ENTER] is a market order and nothing waited).
//
//   [TRADE_RETEST: SYMBOL | buy|sell | stop | target | level]   stop, target and level optional
//
// His own order, so the 15m chart is read for THIS order only (the automatic playbook is not touched):
//   level  — his number, else the last 15m structure break in the trade's direction
//            (BOS/CHoCH level: broken resistance is the support a buy retests)
//   enter  — a CLOSED 15m candle after the watch started touched the level (within RETEST_TOL_ATR
//            of the 15m ATR) and closed back on the trade's side of it
//   end    — a 15m close more than BREAK_ATR past the level the wrong way (the retest failed), or
//            the watch ran RETEST_HOURS without one, or he cancelled it
//   stop   — his, else past the retest candle's extreme by STOP_BUFFER_ATR (15m ATR); the main stop
//            rule's minimum and the $40 sizing apply in tlPlaceOrder like any hand order
// A hand order: it goes in even if the market is switched off (the switched-off card already asked him).
// Live account: the tap that created the watch is the OK; tlPlaceOrder still refuses unless live is armed.
// Runs on the 5-min tick, no AI. State: app_settings.talon_retests. TALON_RETEST=off to stop.
const { getSetting, setSetting, newId } = require('./syncStore');
const tl = require('./tradeLocker');
const { closedBars, analyzeStructure, roundPrice } = require('./marketStructure');

const RETEST_HOURS = 8;
const RETEST_TOL_ATR = 0.3;
const BREAK_ATR = 0.75;
const STOP_BUFFER_ATR = 0.2;
const CHASE_ATR = 1.5; // price this far past the level without a retest is a chase: keep waiting
const CRYPTO = /^(BTC|ETH|SOL|XRP|LTC|DOGE|ADA|BNB)/;
const enabled = () => String(process.env.TALON_RETEST || '').toLowerCase() !== 'off';
const num = (v) => (v == null || v === '' || !isFinite(Number(v)) ? null : Number(v));
const M15 = 15 * 60e3;

// The level to retest, from the 15m chart: the newest structure break in the trade's direction.
function levelFrom15m(side, bars) {
  const st = analyzeStructure(bars);
  if (!st) return { error: 'not enough 15m candles to read a level' };
  const dir = side === 'buy' ? 1 : -1;
  const ev = (st.events || []).filter((e) => e.dir === dir).slice(-1)[0];
  if (!ev) return { error: `no 15m ${dir > 0 ? 'break up' : 'break down'} to retest — give me a level` };
  return { level: ev.level, why: `15m ${ev.type} at ${roundPrice(ev.level)}`, atr: st.atr };
}

// Pure decision. bars = closed 15m bars, price = current price.
// -> { wait } | { end, why } | { enter: { stop, bar } }
function retestCheck({ watch: w, bars, price, now = Date.now() }) {
  if (now - w.armedAt > RETEST_HOURS * 3600e3) return { end: 'expired', why: `no 15m retest of ${w.level} within ${RETEST_HOURS} hours` };
  const dir = w.side === 'buy' ? 1 : -1;
  const st = analyzeStructure(bars);
  const atr = Number(st?.atr);
  if (!(atr > 0)) return { wait: 'no 15m ATR yet' };
  const since = (bars || []).filter((b) => Number(b.t) >= w.armedAt - M15 + 1 && Number(b.t) + M15 > w.armedAt);
  for (const b of since) {
    if ((Number(b.c) - w.level) * dir < -BREAK_ATR * atr) return { end: 'failed', why: `a 15m candle closed ${b.c}, well ${dir > 0 ? 'under' : 'over'} ${w.level} — the level broke instead of holding` };
  }
  const hit = since.find((b) => {
    const touched = dir > 0 ? Number(b.l) <= w.level + RETEST_TOL_ATR * atr : Number(b.h) >= w.level - RETEST_TOL_ATR * atr;
    return touched && (Number(b.c) - w.level) * dir > 0;
  });
  const px = Number(price);
  if (!hit) return { wait: `no closed 15m candle has retested ${w.level} and held yet${isFinite(px) ? ` (price ${px})` : ''}` };
  if (!isFinite(px) || (px - w.level) * dir <= 0) return { wait: `price ${price} isn't back ${dir > 0 ? 'above' : 'below'} ${w.level}` };
  if ((px - w.level) * dir > CHASE_ATR * atr) return { wait: `price ${px} already ran ${CHASE_ATR}× the 15m ATR past ${w.level} after the retest — not chasing` };
  const stop = w.stop ?? roundPrice((dir > 0 ? Math.min(Number(hit.l), w.level) : Math.max(Number(hit.h), w.level)) - dir * STOP_BUFFER_ATR * atr);
  if ((px - stop) * dir <= 0) return { wait: `stop ${stop} is on the wrong side of price ${px}` };
  return { enter: { stop, bar: hit } };
}

async function load() { try { return JSON.parse(await getSetting('talon_retests', '{}')) || {}; } catch { return {}; } }
async function save(s) {
  const cut = Date.now() - 3 * 24 * 3600e3;
  for (const [k, w] of Object.entries(s)) if (w.status !== 'watching' && (w.endedAt || w.armedAt) < cut) delete s[k];
  await setSetting('talon_retests', JSON.stringify(s));
}

// Start a watch (called when his order runs: directly on demo, on his tap on live / switched-off).
async function arm({ symbol, side, stop, target, level }) {
  let lv = num(level), why = 'his level';
  if (lv == null) {
    const r = levelFrom15m(side, closedBars(await tl.tlHistory(symbol, '15m', 200), '15m'));
    if (r.error) throw new Error(r.error);
    lv = r.level; why = r.why;
  }
  const state = await load();
  for (const w of Object.values(state)) if (w.status === 'watching' && w.symbol === symbol && w.side === side) { w.status = 'replaced'; w.endedAt = Date.now(); }
  const id = newId().slice(0, 8);
  state[id] = { id, symbol, side, level: lv, levelWhy: why, stop: num(stop), target: num(target), armedAt: Date.now(), status: 'watching' };
  await save(state);
  return `watching ${symbol} on the 15m for a retest of ${roundPrice(lv)} (${why}); I buy/sell only after a closed 15m candle touches it and holds${num(stop) == null ? ', stop just past the retest candle' : `, stop ${stop}`}${num(target) != null ? `, target ${target}` : ''}. Nothing is placed until then; it ends if the level breaks or after ${RETEST_HOURS} hours. Checked every 5 minutes.`;
}

async function cancel(ref) {
  const state = await load();
  const r = String(ref || '').trim();
  const hit = Object.values(state).filter((w) => w.status === 'watching' && (!r || /^all$/i.test(r) || w.id === r || w.symbol === r.toUpperCase()));
  for (const w of hit) { w.status = 'cancelled'; w.endedAt = Date.now(); }
  await save(state);
  return hit.length ? `cancelled ${hit.length} retest watch${hit.length > 1 ? 'es' : ''}` : 'no retest watch was running';
}

async function statusText() {
  const w = Object.values(await load()).filter((x) => x.status === 'watching');
  if (!w.length) return 'No retest watches running.';
  return w.map((x) => `#${x.id} ${x.side.toUpperCase()} ${x.symbol} — retest of ${x.level} (${x.levelWhy}), stop ${x.stop ?? 'past the retest candle'}, target ${x.target ?? 'none'}, ${Math.round((Date.now() - x.armedAt) / 60000)} min in${x.lastWait ? ` · ${x.lastWait}` : ''}`).join('\n');
}

async function retestTick({ marketOpen = true } = {}) {
  if (!enabled()) return;
  const state = await load();
  let changed = false;
  const alerts = require('./talonAlerts');
  for (const w of Object.values(state)) {
    if (w.status !== 'watching') continue;
    if (!marketOpen && !CRYPTO.test(w.symbol)) continue;
    let bars, price;
    try {
      bars = closedBars(await tl.tlHistory(w.symbol, '15m', 120), '15m');
      const q = await tl.tlQuote(w.symbol);
      price = w.side === 'buy' ? q.ask ?? q.mid : q.bid ?? q.mid;
    } catch (e) { console.error(`talon-retest failed: ${w.symbol} market data — ${e.message}`); continue; }
    const d = retestCheck({ watch: w, bars, price });
    if (d.wait) { if (w.lastWait !== d.wait) { w.lastWait = d.wait; changed = true; } continue; }
    if (d.end) {
      w.status = d.end; w.why = d.why; w.endedAt = Date.now(); changed = true;
      alerts.araNote(`T.A.L.O.N. → A.R.A.: the ${w.side} ${w.symbol} retest watch ended without a trade — ${d.why}.`);
      continue;
    }
    w.status = 'entering'; await save(state); // one try, recorded before the order
    try {
      const { recordTradeOpen } = require('./tradeJournal');
      const r = await tl.tlPlaceOrder({ symbol: w.symbol, side: w.side, stopLoss: d.enter.stop, takeProfit: w.target, manual: true });
      const entry = num(price);
      await recordTradeOpen({ symbol: w.symbol, side: w.side, qty: r.qty, entry, stopLoss: r.stopLoss, takeProfit: r.takeProfit,
        rationale: `his retest order: 15m candle retested ${w.level} and held`, orderId: r.orderId, setup: 'manual', auto: 0, alert: false });
      w.status = 'entered'; w.enteredAt = Date.now(); w.endedAt = Date.now();
      alerts.araNote(`🎯 T.A.L.O.N. → A.R.A.: your retest order filled. A 15m candle retested ${w.level} on ${w.symbol} and held, so I went ${w.side.toUpperCase()} ${r.qty} at about ${entry}, stop ${r.stopLoss}${r.takeProfit != null ? `, target ${r.takeProfit}` : ''}.`);
    } catch (e) {
      w.status = 'failed'; w.why = e.message; w.endedAt = Date.now();
      console.error(`talon-retest failed: ${w.symbol} order — ${e.message}`);
      alerts.orderRejected({ symbol: w.symbol, side: `${w.side} (retest order)`, error: e.message });
    }
    changed = true;
  }
  if (changed) await save(state);
}

module.exports = { arm, cancel, statusText, retestTick, retestCheck, levelFrom15m, RETEST_HOURS, RETEST_TOL_ATR, BREAK_ATR };
