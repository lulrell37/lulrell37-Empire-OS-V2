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

// --- The 8:30 desk's watch: a QUICK REJECTION at the level, not a 15m close (owner's Build List item 18,
// 2026-12-11: "Enters on a quick rejection at the level instead of waiting for a 15-minute close").
// Read on the CLOSED 1m chart, every 30 s inside the 8:30-8:40 window (newsWire's deskPriceTick) and on the
// 5-min tick after that, for the watch's 2 h life. unit = the market's average 1m range before the release
// (stored on the watch when the desk arms it; else measured from the 1m bars before arming).
//   reject — a closed 1m candle that closed after arming touched the level (within QUICK_TOL_UNIT x unit),
//            closed back on the trade's side of it, and closed in the trade's half of its own range (a wick
//            pushed away from the level). A later 1m close back through the level cancels that candle (wait
//            for a new one).
//   end    — a 1m close through the stop, or back through the pre-release baseline (the move fully reversed).
//   enter  — only while price is still on the trade's side of the level, no more than QUICK_CHASE_UNIT x unit
//            past it, and the target still pays QUICK_MIN_R at that price. Otherwise wait.
// Stop and target are the ones the desk set (newsTradeLevels + guardStop at the level); tlPlaceOrder still
// applies the stop minimum, the $40 sizing and every switch. Pure; the backtest replays it.
const QUICK_TOL_UNIT = 1;
const QUICK_CHASE_UNIT = 3;
const QUICK_MIN_R = 1.5;
const M1 = 60e3;
function avgRange1m(bars, beforeMs) {
  const b = (bars || []).filter((x) => Number(x.t) + M1 <= beforeMs && Number(x.h) >= Number(x.l)).slice(-60);
  if (b.length < 10) return null;
  const a = b.reduce((s, x) => s + (Number(x.h) - Number(x.l)), 0) / b.length;
  return a > 0 ? a : null;
}
function quickCheck({ watch: w, bars, price, now = Date.now() }) {
  const hrs = Number(w.hours) > 0 ? Number(w.hours) : 2;
  if (now - w.armedAt > hrs * 3600e3) return { end: 'expired', why: `no quick rejection of ${w.level} within ${hrs} hours` };
  const dir = w.side === 'buy' ? 1 : -1;
  const unit = num(w.unit) || avgRange1m(bars, w.armedAt);
  if (!(unit > 0)) return { wait: 'no 1m volatility read yet' };
  const lv = Number(w.level), stop0 = num(w.stop), base = num(w.base);
  const since = (bars || []).filter((b) => Number(b.t) + M1 > w.armedAt && Number(b.t) + M1 <= now);
  let hit = null;
  for (const b of since) {
    const c = Number(b.c);
    if (stop0 != null && (c - stop0) * dir <= 0) return { end: 'failed', why: `a 1m candle closed ${c}, through the stop ${stop0}` };
    if (base != null && (c - base) * dir < 0) return { end: 'failed', why: `a 1m candle closed ${c}, back through the pre-release price ${base} — the move reversed` };
    const touched = dir > 0 ? Number(b.l) <= lv + QUICK_TOL_UNIT * unit : Number(b.h) >= lv - QUICK_TOL_UNIT * unit;
    const range = Number(b.h) - Number(b.l);
    const strong = range <= 0 || (dir > 0 ? c - Number(b.l) : Number(b.h) - c) >= 0.5 * range;
    if (touched && (c - lv) * dir > 0 && strong) hit = b;
    else if (hit && (c - lv) * dir <= 0) hit = null;
  }
  const px = Number(price);
  if (!hit) return { wait: `no 1m candle has rejected ${w.level} yet${isFinite(px) ? ` (price ${px})` : ''}` };
  if (!isFinite(px) || (px - lv) * dir <= 0) return { wait: `price ${price} isn't back ${dir > 0 ? 'above' : 'below'} ${w.level}` };
  if ((px - lv) * dir > QUICK_CHASE_UNIT * unit) return { wait: `price ${px} is already ${QUICK_CHASE_UNIT}x an average minute past ${w.level} — not chasing` };
  const stop = stop0 ?? roundPrice((dir > 0 ? Math.min(Number(hit.l), lv) : Math.max(Number(hit.h), lv)) - dir * unit);
  if ((px - stop) * dir <= 0) return { wait: `stop ${stop} is on the wrong side of price ${px}` };
  const tgt = num(w.target);
  if (tgt != null && (tgt - px) * dir < QUICK_MIN_R * (px - stop) * dir) return { wait: `target ${tgt} pays under ${QUICK_MIN_R}R from ${px} — waiting for a better price` };
  return { enter: { stop, bar: hit } };
}

// One state writer at a time in this process (the 30-s desk loop, the 5-min tick and arming can overlap).
let lockChain = Promise.resolve();
function locked(fn) { const p = lockChain.then(fn, fn); lockChain = p.catch(() => {}); return p; }

async function load() { try { return JSON.parse(await getSetting('talon_retests', '{}')) || {}; } catch { return {}; } }
async function save(s) {
  const cut = Date.now() - 3 * 24 * 3600e3;
  for (const [k, w] of Object.entries(s)) if (w.status !== 'watching' && (w.endedAt || w.armedAt) < cut) delete s[k];
  await setSetting('talon_retests', JSON.stringify(s));
}

// Start a watch (called when his order runs: directly on demo, on his tap on live / switched-off).
function arm(o) { return locked(() => armNow(o)); }
async function armNow({ symbol, side, stop, target, level, desk = false, hours = null, note = '', unit = null, base = null }) {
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
  state[id] = { id, symbol, side, level: lv, levelWhy: why, stop: num(stop), target: num(target), armedAt: Date.now(), status: 'watching', ...(desk ? { desk: true, quick: true, unit: num(unit), base: num(base), hours: Number(hours) > 0 ? Number(hours) : 2, note: String(note).slice(0, 200) } : {}) };
  await save(state);
  if (desk) return `watching ${symbol} for a quick rejection of ${roundPrice(lv)} (${why}); I go ${side} on the first closed 1m candle that touches it and closes back ${side === 'buy' ? 'above' : 'below'} it${num(stop) == null ? '' : `, stop ${stop}`}${num(target) != null ? `, target ${target}` : ''}. Nothing is placed until then; it ends if a 1m candle closes through the stop or back past the pre-release price, or after ${Number(hours) > 0 ? Number(hours) : 2} hours. Checked every 30 seconds to 8:40, then every 5 minutes.`;
  return `watching ${symbol} on the 15m for a retest of ${roundPrice(lv)} (${why}); I buy/sell only after a closed 15m candle touches it and holds${num(stop) == null ? ', stop just past the retest candle' : `, stop ${stop}`}${num(target) != null ? `, target ${target}` : ''}. Nothing is placed until then; it ends if the level breaks or after ${desk ? (Number(hours) > 0 ? Number(hours) : 2) : RETEST_HOURS} hours. Checked every 5 minutes.`;
}

function cancel(ref) { return locked(() => cancelNow(ref)); }
async function cancelNow(ref) {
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

// deskOnly: the 8:30 desk's 30-s loop checks only its own watches. `now` is for tests.
function retestTick(o = {}) { return locked(() => tickNow(o)); }
async function tickNow({ marketOpen = true, deskOnly = false, now = Date.now() } = {}) {
  if (!enabled()) return;
  const state = await load();
  let changed = false;
  const alerts = require('./talonAlerts');
  const etDay = (ms) => new Date(ms).toLocaleDateString('en-CA', { timeZone: 'America/New_York' });
  for (const w of Object.values(state)) {
    if (w.status !== 'watching') continue;
    if (deskOnly && !w.desk) continue;
    if (!marketOpen && !CRYPTO.test(w.symbol)) continue;
    let bars, price;
    try {
      // The desk's watch reads the 1m chart (a quick rejection); his own retest orders the 15m.
      bars = w.desk ? closedBars(await tl.tlHistory(w.symbol, '1m', 180), '1m', now) : closedBars(await tl.tlHistory(w.symbol, '15m', 120), '15m');
      const q = await tl.tlQuote(w.symbol);
      price = w.side === 'buy' ? q.ask ?? q.mid : q.bid ?? q.mid;
    } catch (e) { console.error(`talon-retest failed: ${w.symbol} market data — ${e.message}`); continue; }
    const d = w.desk ? quickCheck({ watch: w, bars, price, now }) : retestCheck({ watch: w, bars, price });
    if (d.wait) { if (w.lastWait !== d.wait) { w.lastWait = d.wait; changed = true; } continue; }
    if (d.end) {
      w.status = d.end; w.why = d.why; w.endedAt = now; changed = true;
      alerts.araNote(`T.A.L.O.N. → A.R.A.: the ${w.desk ? '8:30 ' : ''}${w.side} ${w.symbol} retest watch ended without a trade — ${d.why}.`, undefined, { alert: true });
      continue;
    }
    if (w.desk) {
      // The 8:30 desk's watch obeys every switch at the moment of entry, not only when it was armed.
      const sw = require('./talonSwitch');
      let why = await sw.blocked(w.symbol).catch((e) => `the switch check failed (${e.message}), so no order on a guess`);
      if (!why && (await sw.haltedMarkets().catch(() => ({})))[w.symbol]) why = 'that market is switched off';
      if (!why && (await getSetting('news_wire_trades', '1').catch(() => '0')) !== '1') why = 'news trades are off';
      // One desk trade per market per day, whatever else happened to the state.
      if (!why && Object.values(state).some((o) => o !== w && o.desk && o.symbol === w.symbol && (o.status === 'entered' || o.status === 'entering') && etDay(o.enteredAt || o.armedAt) === etDay(now))) why = 'the desk already traded this market today';
      if (why) { w.status = 'blocked'; w.why = why; w.endedAt = now; changed = true; alerts.araNote(`T.A.L.O.N. → A.R.A.: the 8:30 ${w.side} ${w.symbol} retest watch ended without a trade — ${why}.`, undefined, { alert: true }); continue; }
    }
    w.status = 'entering'; w.enteredAt = now; await save(state); // one try, recorded before the order
    const how = w.desk ? `a 1m candle rejected ${w.level} on ${w.symbol}` : `a 15m candle retested ${w.level} on ${w.symbol} and held`;
    try {
      const { recordTradeOpen, journalFailed } = require('./tradeJournal');
      const r = await tl.tlPlaceOrder({ symbol: w.symbol, side: w.side, stopLoss: d.enter.stop, takeProfit: w.target, manual: !w.desk });
      const entry = num(price);
      await recordTradeOpen({ symbol: w.symbol, side: w.side, qty: r.qty, entry, stopLoss: r.stopLoss, takeProfit: r.takeProfit,
        rationale: w.desk ? `8:30 data move: ${w.note || ''} 1m candle rejected ${w.level}`.slice(0, 180) : `his retest order: 15m candle retested ${w.level} and held`, orderId: r.orderId, setup: w.desk ? 'news' : 'manual', auto: w.desk ? 1 : 0, alert: false }).catch(journalFailed);
      w.status = 'entered'; w.endedAt = now;
      alerts.araNote(`🎯 T.A.L.O.N. → A.R.A.: ${w.desk ? 'the 8:30 data-move entry filled' : 'your retest order filled'}. ${how[0].toUpperCase()}${how.slice(1)}, so I went ${w.side.toUpperCase()} ${r.qty} at about ${entry}, stop ${r.stopLoss}${r.takeProfit != null ? `, target ${r.takeProfit}` : ''}.`, undefined, { alert: true });
    } catch (e) {
      w.status = 'failed'; w.why = e.message; w.endedAt = now;
      console.error(`talon-retest failed: ${w.symbol} order — ${e.message}`);
      alerts.orderRejected({ symbol: w.symbol, side: `${w.side} (retest order)`, error: e.message });
    }
    changed = true;
  }
  if (changed) await save(state);
}
// How many of the desk's watches are still waiting (the 8:30 loop keeps reading while any is).
async function deskWatching() { return Object.values(await load()).filter((w) => w.desk && w.status === 'watching').length; }

module.exports = { quickCheck, avgRange1m, deskWatching, QUICK_TOL_UNIT, QUICK_CHASE_UNIT, QUICK_MIN_R, checkLevel, levelSideOk, validLevelFrom15m, arm, cancel, statusText, retestTick, retestCheck, levelFrom15m, RETEST_HOURS, RETEST_TOL_ATR, BREAK_ATR };
