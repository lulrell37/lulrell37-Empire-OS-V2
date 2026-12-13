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

// Which side of price a retest level may sit on: a BUY retests support (level at or below price),
// a SELL retests resistance (level at or above price). tol = RETEST_TOL_ATR × 15m ATR, so a level
// price is sitting right on still counts. (2026-12-01: a "retest" buy above price was presented.)
function levelSideOk(side, level, price, atr) {
  const dir = side === 'buy' ? 1 : -1;
  const tol = RETEST_TOL_ATR * (Number(atr) > 0 ? Number(atr) : 0);
  return (Number(price) - Number(level)) * dir >= -tol;
}
// Newest 15m break in the trade's direction whose level is on the correct side of price.
function validLevelFrom15m(side, bars, price) {
  const st = analyzeStructure(bars);
  if (!st) return { error: 'not enough 15m candles to read a level' };
  const dir = side === 'buy' ? 1 : -1;
  const evs = (st.events || []).filter((e) => e.dir === dir && levelSideOk(side, e.level, price, st.atr));
  const ev = evs.slice(-1)[0];
  if (!ev) return { error: `no 15m ${dir > 0 ? 'break up' : 'break down'} sits ${dir > 0 ? 'below' : 'above'} price ${roundPrice(price)}, so there is nothing to retest`, atr: st.atr };
  return { level: ev.level, why: `15m ${ev.type} at ${roundPrice(ev.level)}`, atr: st.atr };
}
// Live price (same quote path as retestTick; tlQuote refuses impossible broker prices) + 15m bars.
async function readPrice(symbol, side) {
  const bars = closedBars(await tl.tlHistory(symbol, '15m', 200), '15m');
  const q = await tl.tlQuote(symbol);
  const price = num(side === 'buy' ? q.ask ?? q.mid : q.bid ?? q.mid);
  if (price == null) throw new Error(`no live ${symbol} price to check the retest level against, so nothing was queued`);
  return { bars, price };
}
// His stated level against price. -> { ok: true } | { ok: false, text }
async function checkLevel({ symbol, side, level }) {
  const lv = num(level);
  if (lv == null) return { ok: true };
  const { bars, price } = await readPrice(symbol, side);
  const st = analyzeStructure(bars);
  if (levelSideOk(side, lv, price, st?.atr)) return { ok: true };
  const alt = validLevelFrom15m(side, bars, price);
  const where = side === 'buy' ? 'above' : 'below';
  return { ok: false, text: `retest level ${roundPrice(lv)} is ${where} current price ${roundPrice(price)}, so it can't be a retest for a ${side} (a ${side} retests support ${side === 'buy' ? 'under' : 'over'} price). Nothing was queued. ${alt.error ? `The 15m chart: ${alt.error}.` : `The 15m chart shows a valid ${side} retest level at ${roundPrice(alt.level)} (${alt.why}) — say the word and I'll watch that one.`}` };
}

// Pure decision. bars = closed 15m bars, price = current price.
// -> { wait } | { end, why } | { enter: { stop, bar } }
function retestCheck({ watch: w, bars, price, now = Date.now() }) {
  const hrs = Number(w.hours) > 0 ? Number(w.hours) : RETEST_HOURS;
  if (now - w.armedAt > hrs * 3600e3) return { end: 'expired', why: `no 15m retest of ${w.level} within ${hrs} hours` };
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
async function arm({ symbol, side, stop, target, level, desk = false, hours = null, note = '' }) {
  let lv = num(level), why = 'his level';
  const { bars, price } = await readPrice(symbol, side);
  if (lv == null) {
    const r = levelFrom15m(side, bars);
    if (r.error) throw new Error(r.error);
    if (levelSideOk(side, r.level, price, r.atr)) { lv = r.level; why = r.why; }
    else {
      // the newest break is on the wrong side of price: look back for the newest one that isn't
      const v = validLevelFrom15m(side, bars, price);
      if (v.error) throw new Error(`the latest 15m ${r.why} is ${side === 'buy' ? 'above' : 'below'} price ${roundPrice(price)}, not a retest for a ${side}, and ${v.error}. Nothing was queued.`);
      lv = v.level; why = `${v.why} (the newer break was ${side === 'buy' ? 'above' : 'below'} price)`;
    }
  } else if (!levelSideOk(side, lv, price, analyzeStructure(bars)?.atr)) {
    const c = await checkLevel({ symbol, side, level: lv });
    throw new Error(c.text || `level ${lv} is on the wrong side of price ${price}; nothing was queued`);
  }
  const state = await load();
  for (const w of Object.values(state)) if (w.status === 'watching' && w.symbol === symbol && w.side === side && !!w.desk === !!desk) { w.status = 'replaced'; w.endedAt = Date.now(); }
  const id = newId().slice(0, 8);
  state[id] = { id, symbol, side, level: lv, levelWhy: why, stop: num(stop), target: num(target), armedAt: Date.now(), status: 'watching', ...(desk ? { desk: true, hours: Number(hours) > 0 ? Number(hours) : 2, note: String(note).slice(0, 200) } : {}) };
  await save(state);
  return `watching ${symbol} on the 15m for a retest of ${roundPrice(lv)} (${why}); I buy/sell only after a closed 15m candle touches it and holds${num(stop) == null ? ', stop just past the retest candle' : `, stop ${stop}`}${num(target) != null ? `, target ${target}` : ''}. Nothing is placed until then; it ends if the level breaks or after ${desk ? (Number(hours) > 0 ? Number(hours) : 2) : RETEST_HOURS} hours. Checked every 5 minutes.`;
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
      alerts.araNote(`T.A.L.O.N. → A.R.A.: the ${w.side} ${w.symbol} retest watch ended without a trade — ${d.why}.`, undefined, { alert: true });
      continue;
    }
    if (w.desk) {
      // The 8:30 desk's watch obeys every switch at the moment of entry, not only when it was armed.
      const sw = require('./talonSwitch');
      const why = await sw.blocked().catch(() => '') || ((await sw.haltedMarkets().catch(() => ({})))[w.symbol] ? 'that market is switched off' : '');
      if (why) { w.status = 'blocked'; w.why = why; w.endedAt = Date.now(); changed = true; alerts.araNote(`T.A.L.O.N. → A.R.A.: the 8:30 ${w.side} ${w.symbol} retest watch ended without a trade — ${why}.`, undefined, { alert: true }); continue; }
    }
    w.status = 'entering'; await save(state); // one try, recorded before the order
    try {
      const { recordTradeOpen, journalFailed } = require('./tradeJournal');
      const r = await tl.tlPlaceOrder({ symbol: w.symbol, side: w.side, stopLoss: d.enter.stop, takeProfit: w.target, manual: !w.desk });
      const entry = num(price);
      await recordTradeOpen({ symbol: w.symbol, side: w.side, qty: r.qty, entry, stopLoss: r.stopLoss, takeProfit: r.takeProfit,
        rationale: w.desk ? `8:30 data move, retest: ${w.note || ''} 15m candle retested ${w.level} and held`.slice(0, 180) : `his retest order: 15m candle retested ${w.level} and held`, orderId: r.orderId, setup: w.desk ? 'news' : 'manual', auto: w.desk ? 1 : 0, alert: false }).catch(journalFailed);
      w.status = 'entered'; w.enteredAt = Date.now(); w.endedAt = Date.now();
      alerts.araNote(`🎯 T.A.L.O.N. → A.R.A.: ${w.desk ? 'the 8:30 data-move retest filled' : 'your retest order filled'}. A 15m candle retested ${w.level} on ${w.symbol} and held, so I went ${w.side.toUpperCase()} ${r.qty} at about ${entry}, stop ${r.stopLoss}${r.takeProfit != null ? `, target ${r.takeProfit}` : ''}.`, undefined, { alert: true });
    } catch (e) {
      w.status = 'failed'; w.why = e.message; w.endedAt = Date.now();
      console.error(`talon-retest failed: ${w.symbol} order — ${e.message}`);
      alerts.orderRejected({ symbol: w.symbol, side: `${w.side} (retest order)`, error: e.message });
    }
    changed = true;
  }
  if (changed) await save(state);
}

module.exports = { checkLevel, levelSideOk, validLevelFrom15m, arm, cancel, statusText, retestTick, retestCheck, levelFrom15m, RETEST_HOURS, RETEST_TOL_ATR, BREAK_ATR };
