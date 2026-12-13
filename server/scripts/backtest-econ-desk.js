// Backtest of the 8:30 data desk's PRICE path (Build List item 18, 2026-12-11) over past mornings.
//
//   node server/scripts/backtest-econ-desk.js --fetch            pull the last ~29 days of 1m bars from Yahoo, then run
//   node server/scripts/backtest-econ-desk.js --data <dir>       run on saved bars (<dir>/<SYMBOL>.json = { bars: [{t,o,h,l,c}] })
//   options: --days release|all (default release)  --stops structure|min (default structure)  --json
//            --nas-contract <dollars per point per lot> (default 1, the CFD size is unknown here)
//
// What it replays, with the desk's own code (nothing re-implemented that the desk exports):
//   baseline   the 8:29 bar's close (stands in for the 8:29:30 quote), volatility = econPrice.avgRange of the hour before
//   reads      every 30 s from 8:30:00 to 8:39:30: at :00 the previous 1m bar's close, at :30 the midpoint of the
//              current bar's open and close (1m bars have no 30-s prices; this is an approximation)
//   signal     econPrice.reaction (4x the average 1m range and 0.35x the 15m ATR), ext tracked as deskPriceTick does,
//              one desk trade per market per day, a print 10%+ off the baseline ignored
//   level      newsWire.deskLevel (halfway back from the extreme, never past price)
//   levels     newsTradeLevels is an AI call and can't be replayed. Stand-in (--stops structure): the stop past the
//              pre-release extreme (8:00-8:29, or the baseline) by one 1H ATR14, as its prompt asks, or the minimum
//              stop if that is farther; the real guardStop (min stop, danger zone, $40 check, 2R, 10% pull-in) on the
//              level; target 2R from the stop guardStop settles on. --stops min: start from the tightest stop allowed.
//   entry      NEW: talonRetest.quickCheck on closed 1m bars at every 30-s read to 8:40, then every 5 min for 2 h.
//              OLD (for comparison): talonRetest.retestCheck on closed 15m bars every 5 min (what #377 shipped).
//   order      tlPlaceOrder's stop minimum at the real entry price, then riskLots from 0.02 (the $40 ceiling)
//   exit       the first 1m bar that reaches the stop or target (both in one bar = the stop), held up to 24 h, else
//              marked at the last price. Round-turn cost (spread) taken off every trade.
// NOT replayed: the report path (actual vs forecast from BLS / the web read: past forecasts aren't stored), the
// account's switches / day stop on those days, broker fills and news-time spread widening beyond the flat cost.
process.env.NAS_CONTRACT_SIZE = process.env.NAS_CONTRACT_SIZE || '1';
const fs = require('fs');
const path = require('path');
const os = require('os');

const args = process.argv.slice(2);
const opt = (k, d) => { const i = args.indexOf(`--${k}`); return i >= 0 ? (args[i + 1] && !args[i + 1].startsWith('--') ? args[i + 1] : true) : d; };
const nasContract = Number(opt('nas-contract', '')) || null;
if (nasContract) process.env.NAS_CONTRACT_SIZE = String(nasContract);

const econPrice = require('../econPrice');
const { deskLevel } = require('../newsWire');
const rt = require('../talonRetest');
const { guardStop } = require('../talonBrain');
const tl = require('../tradeLocker');
const { analyzeStructure } = require('../marketStructure');

const MARKETS = ['XAUUSD', 'EURUSD', 'GBPUSD', 'USDJPY', 'NAS100', 'BTCUSD'];
// Yahoo stand-ins. EURUSD=X / GBPUSD=X 1m bars come back flat (high = low), so the CME futures are used for them.
const YAHOO = { XAUUSD: 'GC=F', EURUSD: '6E=F', GBPUSD: '6B=F', USDJPY: 'JPY=X', NAS100: 'NQ=F', BTCUSD: 'BTC-USD' };
const COST = { XAUUSD: 0.4, EURUSD: 0.00012, GBPUSD: 0.00015, USDJPY: 0.015, NAS100: 2, BTCUSD: 30 }; // round turn, price units
const M1 = 60e3, M5 = 300e3, M15 = 900e3, H1 = 3600e3;

// ET wall clock helpers (DST-safe through Intl).
function etParts(ms) {
  const p = Object.fromEntries(new Intl.DateTimeFormat('en-US', { timeZone: 'America/New_York', hourCycle: 'h23', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit', weekday: 'short' }).formatToParts(new Date(ms)).map((x) => [x.type, x.value]));
  return { day: `${p.year}-${p.month}-${p.day}`, sec: +p.hour * 3600 + +p.minute * 60 + +p.second, wd: p.weekday };
}
// The UTC ms of `day` at ET seconds `sec` (search the two possible offsets).
function etMs(day, sec) {
  for (const off of [4, 5]) { const ms = Date.parse(`${day}T00:00:00Z`) + (sec + off * 3600) * 1000; const e = etParts(ms); if (e.day === day && e.sec === sec) return ms; }
  return null;
}

async function fetchYahoo(dir) {
  fs.mkdirSync(dir, { recursive: true });
  const now = Math.floor(Date.now() / 1000);
  for (const sym of MARKETS) {
    const t = YAHOO[sym], bars = new Map();
    // Yahoo serves 1m bars in 7-day requests, ~30 days back.
    const spans = [0, 1, 2, 3].map((k) => [now - (k + 1) * 7 * 86400, now - k * 7 * 86400]).concat([[now - 29 * 86400 - 72000, now - 28 * 86400]]);
    for (const [p1, p2] of spans) {
      const r = await fetch(`https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(t)}?interval=1m&period1=${p1}&period2=${p2}`, { headers: { 'User-Agent': 'Mozilla/5.0' } });
      if (!r.ok) { console.error(`backtest: ${t} ${p1}-${p2} answered ${r.status}`); continue; }
      const res = (await r.json())?.chart?.result?.[0];
      const q = res?.indicators?.quote?.[0];
      if (!res?.timestamp || !q) continue;
      res.timestamp.forEach((ts, i) => { const b = { t: ts * 1000, o: q.open[i], h: q.high[i], l: q.low[i], c: q.close[i] }; if ([b.o, b.h, b.l, b.c].every((v) => v != null && isFinite(v))) bars.set(b.t, b); });
    }
    const arr = [...bars.values()].sort((a, b) => a.t - b.t);
    fs.writeFileSync(path.join(dir, `${sym}.json`), JSON.stringify({ symbol: sym, source: `Yahoo Finance ${t} 1m`, fetchedAt: new Date().toISOString(), bars: arr }));
    console.error(`backtest: ${sym} (${t}) ${arr.length} bars${arr.length ? ` ${new Date(arr[0].t).toISOString()} → ${new Date(arr.at(-1).t).toISOString()}` : ''}`);
  }
  return dir;
}

// Aggregate 1m bars into tf buckets (aligned to UTC, as the broker's are), only buckets that closed by `beforeMs`.
function aggregate(bars, ms, beforeMs) {
  const out = []; let cur = null;
  for (const b of bars) {
    if (b.t >= beforeMs) break;
    const k = Math.floor(b.t / ms) * ms;
    if (!cur || cur.t !== k) { if (cur) out.push(cur); cur = { t: k, o: b.o, h: b.h, l: b.l, c: b.c }; } else { cur.h = Math.max(cur.h, b.h); cur.l = Math.min(cur.l, b.l); cur.c = b.c; }
  }
  if (cur && cur.t + ms <= beforeMs) out.push(cur);
  return out;
}

// Price "read" at time T: at :00 the previous bar's close, at :30 the midpoint of the open bar's open and close.
function readAt(byT, T) {
  const sec = Math.round((T % M1) / 1000);
  if (sec === 0) { const b = byT.get(T - M1); return b ? b.c : null; }
  const b = byT.get(T - (T % M1)); return b ? (b.o + b.c) / 2 : null;
}

function dollarsPerPoint(sym, price) {
  const c = tl.contractKnown(sym);
  if (!(c > 0)) return null;
  return sym === 'USDJPY' ? c / price : c;
}

// One market, one morning. -> { sym, day, signal?, armed?, skipped?, trade? } for each entry rule.
function runMorning(sym, day, all, byT, mode, stops) {
  const res = { sym, day };
  const t830 = etMs(day, 8 * 3600 + 30 * 60), baseT = t830 - 30e3;
  const pre = all.filter((b) => b.t < t830);
  const b829 = byT.get(t830 - M1);
  if (!b829) return { ...res, skipped: 'no 8:29 bar' };
  const unit = econPrice.avgRange(pre, baseT);
  if (!unit) return { ...res, skipped: 'no 1m volatility (flat or missing bars)' };
  const m15 = aggregate(all, M15, t830), h1 = aggregate(all, H1, t830);
  const atr15 = Number(analyzeStructure(m15.slice(-192))?.atr) || null;
  const base = { price: b829.c, unit, atr: atr15, ext: b829.c };
  if (h1.length < 24) res.thinHistory = true;
  // 30-s reads to 8:39:30
  let sig = null;
  for (let T = t830; T < t830 + 10 * M1; T += 30e3) {
    const px = readAt(byT, T);
    if (!(px > 0) || Math.abs(px - base.price) / base.price > 0.1) continue;
    if (px > base.price && px > base.ext) base.ext = px;
    if (px < base.price && (base.ext >= base.price || px < base.ext)) base.ext = px;
    const r = econPrice.reaction(base, px);
    res.maxMult = Math.max(res.maxMult || 0, r.ok ? r.mult : 0);
    if (r.ok && r.signal) { sig = { T, px, side: r.signal, mult: r.mult, ext: base.ext }; break; }
  }
  if (!sig) return { ...res, signal: null };
  res.signal = { at: etClock(sig.T), side: sig.side, px: sig.px, mult: +sig.mult.toFixed(1) };
  const dir = sig.side === 'buy' ? 1 : -1;
  const level = deskLevel({ side: sig.side, base: base.price, ext: sig.ext, price: sig.px });
  // Stand-in for newsTradeLevels + the snapshot guardStop reads.
  const h1s = tl.summarizeBars(h1.slice(-60));
  const snap = { candles: { '1H': h1s }, structure: { '1H': analyzeStructure(h1.slice(-120)) } };
  const atr1h = Number(h1s?.atr14) || 0;
  const zone = all.filter((b) => b.t >= t830 - 30 * M1 && b.t < t830); // 8:00-8:29
  const minStop = level - dir * tl.minStopDist(sym, level, atr1h);
  let stop0 = minStop;
  if (stops !== 'min') {
    const structural = (dir > 0 ? Math.min(...zone.map((b) => b.l), base.price) : Math.max(...zone.map((b) => b.h), base.price)) - dir * atr1h;
    if ((structural - minStop) * dir < 0) stop0 = structural; // the farther of the structural stop and the minimum
  }
  // The target: 2R from wherever guardStop leaves the stop (a dry run with a far target finds it), as the
  // levels prompt asks ("a first target at least 2x the stop distance").
  const dry = guardStop({ symbol: sym, side: sig.side, entry: level, stopLoss: stop0, takeProfit: level + dir * 50 * Math.abs(level - stop0), snap });
  if (dry.skip) return { ...res, skipped: `guardStop: ${dry.skip}` };
  const tp0 = level + dir * 2.05 * Math.abs(level - dry.stopLoss); // 2R plus a hair, so rounding never trips the 2R check
  const g = guardStop({ symbol: sym, side: sig.side, entry: level, stopLoss: dry.stopLoss, takeProfit: tp0, snap });
  if (g.skip) return { ...res, skipped: `guardStop: ${g.skip}` };
  res.armed = { level: +level.toFixed(5), stop: g.stopLoss, target: g.takeProfit };
  const watch = { side: sig.side, level, stop: g.stopLoss, target: g.takeProfit, base: base.price, unit, armedAt: sig.T, hours: 2, desk: true };
  // checks: NEW = 30-s reads to 8:40 then every 5 min; OLD = every 5 min on 15m closes
  const checks = [];
  if (mode === 'new') for (let T = sig.T + 30e3; T < t830 + 10 * M1; T += 30e3) checks.push(T);
  for (let T = Math.ceil((Math.max(sig.T + 1, mode === 'new' ? t830 + 10 * M1 : sig.T + 1)) / M5) * M5; T <= sig.T + 2 * H1 + M5; T += M5) checks.push(T);
  let entry = null;
  for (const T of checks) {
    const px = readAt(byT, T);
    if (!(px > 0)) continue;
    const d = mode === 'new'
      ? rt.quickCheck({ watch, bars: all.filter((b) => b.t >= sig.T - 2 * H1 && b.t + M1 <= T), price: px, now: T })
      : rt.retestCheck({ watch, bars: aggregate(all.filter((b) => b.t >= T - 3 * 86400e3), M15, T), price: px, now: T });
    if (d.end) return { ...res, ended: `${d.end}: ${d.why}` };
    if (d.enter) { entry = { T, px, stop: d.enter.stop }; break; }
  }
  if (!entry) return { ...res, ended: 'expired: no entry within 2 h' };
  // tlPlaceOrder: stop minimum at the real entry, then size to the $40 ceiling from 0.02
  let stop = entry.stop;
  const min = tl.minStopDist(sym, entry.px, atr1h);
  if ((entry.px - stop) * dir < min) stop = entry.px - dir * min;
  const dist = Math.abs(entry.px - stop);
  const lots = tl.riskLots(sym, dist, tl.sizingCap(sym, tl.MAX_QTY), tl.contractKnown(sym), entry.px);
  if (lots == null) return { ...res, skipped: 'no contract size' };
  if (!lots) return { ...res, skipped: `stop too wide for the $${tl.maxLossFor(sym)} ceiling at the smallest size` };
  const dpp = dollarsPerPoint(sym, entry.px);
  const tgt = g.takeProfit;
  // exit walk
  const startT = entry.T % M1 === 0 ? entry.T : entry.T - (entry.T % M1) + M1;
  let exit = null;
  for (const b of all) {
    if (b.t < startT) continue;
    if (b.t > entry.T + 24 * H1) break;
    const hitStop = dir > 0 ? b.l <= stop : b.h >= stop;
    const hitTp = dir > 0 ? b.h >= tgt : b.l <= tgt;
    if (hitStop) { exit = { T: b.t, px: stop, why: hitTp ? 'stop (stop and target in one bar: counted as the stop)' : 'stop' }; break; }
    if (hitTp) { exit = { T: b.t, px: tgt, why: 'target' }; break; }
    exit = { T: b.t + M1, px: b.c, why: 'open at the end of the data (marked)' };
  }
  if (!exit) return { ...res, skipped: 'no bars after entry' };
  const gross = (exit.px - entry.px) * dir * lots * dpp;
  const cost = COST[sym] * lots * dpp;
  const risk = dist * lots * dpp;
  res.trade = { entryAt: etClock(entry.T), entry: +entry.px.toFixed(5), stop: +stop.toFixed(5), target: tgt, lots, riskUsd: +risk.toFixed(2), exitAt: `${etParts(exit.T).day} ${etClock(exit.T)}`, exit: +exit.px.toFixed(5), why: exit.why, pnl: +(gross - cost).toFixed(2), r: +((gross - cost) / risk).toFixed(2) };
  return res;
}
function etClock(ms) { const s = etParts(ms).sec; return `${String(Math.floor(s / 3600)).padStart(2, '0')}:${String(Math.floor((s % 3600) / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`; }

// Release mornings: every Thursday (jobless claims; the Wednesday before Thanksgiving instead) plus any weekday whose
// 8:30 bar on gold or USD/JPY ran 4x+ its average minute (a release the data shows). --days all = every weekday.
function releaseDays(data, which) {
  const days = new Set();
  for (const b of data.XAUUSD || []) { const e = etParts(b.t); if (!/Sat|Sun/.test(e.wd)) days.add(e.day); }
  const list = [...days].sort();
  if (which === 'all') return list.map((d) => ({ day: d, why: 'weekday' }));
  const out = [];
  for (const day of list) {
    const wd = etParts(etMs(day, 12 * 3600)).wd;
    const t830 = etMs(day, 8 * 3600 + 30 * 60);
    const spikes = ['XAUUSD', 'USDJPY'].filter((s) => {
      const bars = data[s] || []; const bt = new Map(bars.map((b) => [b.t, b]));
      const u = econPrice.avgRange(bars.filter((b) => b.t < t830), t830 - 30e3); const b = bt.get(t830);
      return u && b && (b.h - b.l) >= 4 * u;
    });
    const thanksgivingWed = /^\d{4}-11-(2[2-8])$/.test(day) && wd === 'Wed' && (() => { const th = new Date(`${day}T12:00:00Z`); th.setUTCDate(th.getUTCDate() + 1); return th.getUTCDate() >= 22 && th.getUTCDate() <= 28; })();
    if (wd === 'Thu' && !/^\d{4}-11-(2[2-8])$/.test(day)) out.push({ day, why: 'Thursday (jobless claims)' });
    else if (thanksgivingWed) out.push({ day, why: 'Wednesday before Thanksgiving (claims moved up)' });
    else if (spikes.length) out.push({ day, why: `8:30 bar 4x+ its average minute on ${spikes.join(', ')}` });
  }
  return out;
}

(async () => {
  let dir = opt('data', null);
  if (opt('fetch', false)) dir = await fetchYahoo(typeof dir === 'string' ? dir : path.join(os.tmpdir(), 'econ-backtest-data'));
  if (!dir || dir === true) { console.error('usage: --data <dir> or --fetch'); process.exit(2); }
  const data = {}, source = {};
  for (const sym of MARKETS) {
    const f = path.join(dir, `${sym}.json`);
    if (!fs.existsSync(f)) continue;
    const j = JSON.parse(fs.readFileSync(f, 'utf8'));
    data[sym] = (j.bars || []).map((b) => ({ t: +b.t, o: +b.o, h: +b.h, l: +b.l, c: +b.c })).sort((a, b) => a.t - b.t);
    source[sym] = j.source || 'unknown';
  }
  if (!data.XAUUSD) { console.error('backtest: no XAUUSD.json in', dir); process.exit(2); }
  const days = releaseDays(data, opt('days', 'release'));
  const stops = opt('stops', 'structure');
  const byT = Object.fromEntries(Object.entries(data).map(([s, bars]) => [s, new Map(bars.map((b) => [b.t, b]))]));
  const results = { new: [], old: [] };
  for (const mode of ['new', 'old']) for (const { day } of days) for (const sym of MARKETS) {
    if (!data[sym]) continue;
    results[mode].push(runMorning(sym, day, data[sym], byT[sym], mode, stops));
  }
  if (opt('json', false)) { console.log(JSON.stringify({ dir, source, days, stops, results }, null, 1)); return; }
  console.log(`8:30 desk backtest — data: ${dir}`);
  for (const s of MARKETS) if (source[s]) console.log(`  ${s}: ${source[s]}`);
  console.log(`mornings (${days.length}): ${days.map((d) => `${d.day} [${d.why}]`).join('; ')}`);
  console.log(`stops: ${stops}; NAS100 $${process.env.NAS_CONTRACT_SIZE}/point/lot (assumed); costs per round turn: ${JSON.stringify(COST)}`);
  for (const mode of ['new', 'old']) {
    const rs = results[mode];
    console.log(`\n=== ${mode === 'new' ? 'NEW: quick 1m rejection, checked every 30 s to 8:40' : 'OLD (#377): 15m close retest, 5-min tick'} ===`);
    const trades = rs.filter((r) => r.trade);
    for (const r of rs) {
      if (r.signal === null) continue;
      if (!r.signal && r.skipped) { console.log(`${r.day} ${r.sym}: ${r.skipped}`); continue; }
      const head = `${r.day} ${r.sym}: ${r.signal.side.toUpperCase()} signal ${r.signal.at} (${r.signal.mult}x)`;
      if (r.trade) console.log(`${head} → entry ${r.trade.entryAt} @ ${r.trade.entry} stop ${r.trade.stop} tgt ${r.trade.target} ${r.trade.lots} lot (risk $${r.trade.riskUsd}) → ${r.trade.why} ${r.trade.exitAt} @ ${r.trade.exit}: ${r.trade.pnl >= 0 ? '+' : ''}$${r.trade.pnl} (${r.trade.r}R)${r.thinHistory ? ' [thin 1H history]' : ''}`);
      else console.log(`${head} → ${r.skipped || r.ended}`);
    }
    const won = trades.filter((t) => t.trade.pnl > 0).length;
    const pnl = trades.reduce((s, t) => s + t.trade.pnl, 0);
    const maxRisk = Math.max(0, ...trades.map((t) => t.trade.riskUsd));
    const signals = rs.filter((r) => r.signal).length;
    console.log(`signals ${signals}, trades ${trades.length}, won ${won}, lost ${trades.length - won}, net ${pnl >= 0 ? '+' : ''}$${pnl.toFixed(2)}, largest risk at the stop $${maxRisk.toFixed(2)} (ceiling $40)`);
  }
})().catch((e) => { console.error(e); process.exit(1); });
