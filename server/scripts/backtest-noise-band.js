// Replays the Nasdaq noise-band rules (server/talonNoise.js, the same functions the live loop runs) over one-minute
// NAS100 bid bars, with T.A.L.O.N.'s own protections in the loop: guardStop (stop minimums, danger zone, ceiling), the $40
// size cut at $10 a point per lot, his Nasdaq hours, one trade at a time and the two-losses day stop.
//   node server/scripts/backtest-noise-band.js <nas_m1.f64> [--csv out.csv]
// The file: Float64 rows of [UTC ms, open, high, low, close] (built from github.com/Darthh/NasdaqBacktests' parquet
// files; the data's terms don't allow it in this repo). Costs: the measured spread by year + slippage per fill.
process.env.NAS_CONTRACT_SIZE = process.env.NAS_CONTRACT_SIZE || '10';
process.env.DATABASE_URL = process.env.DATABASE_URL || 'postgres://x:x@127.0.0.1:1/x';
const fs = require('fs');
const N = require('../talonNoise');
const { guardStop } = require('../talonBrain');
const { minStopDist, summarizeBars, riskLots } = require('../tradeLocker');
const { analyzeStructure } = require('../marketStructure');

const file = process.argv[2];
const buf = fs.readFileSync(file);
const F = new Float64Array(buf.buffer, buf.byteOffset, buf.length / 8);
const rows = F.length / 5;
const SPREAD = { 2016: 1.42, 2017: 1.42, 2018: 1.42, 2019: 1.42, 2020: 1.42, 2021: 1.41, 2022: 1.4, 2023: 1.4, 2024: 1.4, 2025: 1.15, 2026: 0.96 };

const agg = (ms) => { const out = []; let cur = null; for (let i = 0; i < rows; i++) { const t = F[i * 5], k = Math.floor(t / ms) * ms; if (!cur || cur.t !== k) { cur = { t: k, o: F[i * 5 + 1], h: F[i * 5 + 2], l: F[i * 5 + 3], c: F[i * 5 + 4], n: 0, i0: i }; out.push(cur); } cur.h = Math.max(cur.h, F[i * 5 + 2]); cur.l = Math.min(cur.l, F[i * 5 + 3]); cur.c = F[i * 5 + 4]; cur.n++; } return out; };
const m5 = agg(300e3), h1 = agg(3600e3);
const ind = N.indicators(m5);
const sess = N.sessions(m5);
const byDay = new Map(sess.map((s) => [s.day, s]));
const firstOf = new Map(); // day -> index of the 09:30 bar
m5.forEach((b, i) => { const e = N.et(b.t); if (e.min === N.OPEN && byDay.has(e.day)) firstOf.set(e.day, i); });

// The snapshot guardStop reads, as tlSnapshot builds it: 120 1H bars with the one still forming at `ms`.
let hp = 0;
function snapAt(ms, price) {
  while (hp + 1 < h1.length && h1[hp + 1].t <= ms) hp++;
  while (hp > 0 && h1[hp].t > ms) hp--;
  const bars = h1.slice(Math.max(0, hp - 119), hp);
  const f = h1[hp], cur = { t: f.t, o: f.o, h: f.o, l: f.o, c: price };
  for (let i = f.i0; i < rows && F[i * 5] < ms; i++) { cur.h = Math.max(cur.h, F[i * 5 + 2]); cur.l = Math.min(cur.l, F[i * 5 + 3]); }
  return { candles: { '1H': summarizeBars([...bars, cur].slice(-60)) }, structure: { '1H': analyzeStructure(bars) } };
}

function run(opt) {
  const o = { stop: 'guard', trail: 'atr', delay: 1, slip: 0.25, spreadX: 1, from: N.RULES.from, dayStop: true, start: '2020-01-01', end: '2027-01-01', rules: N.RULES, ...opt };
  const out = [], skips = {};
  hp = 0;
  for (const s of sess) {
    if (s.day < o.start || s.day >= o.end || s.n < 77) continue;
    const table = N.noiseTable(sess.slice(Math.max(0, sess.indexOf(s) - 30), sess.indexOf(s) + 1), s.day);
    const i0 = firstOf.get(s.day);
    if (!table || i0 == null) continue;
    let armed = true, k = i0, losses = 0;
    for (; k < m5.length; k++) {
      const e = N.et(m5[k].t), min = e.min + 5;
      if (e.day !== s.day || min > o.rules.to - 5) break;
      const bd = N.band(table, s.open, min);
      if (!armed) { if (N.inside(m5[k].c, bd)) armed = true; continue; }
      if (min < o.from || m5[k].n < 5) continue;
      const sig = N.signalAt(m5, ind, k, bd, o.rules);
      if (!sig) continue;
      if (o.dayStop && losses >= 2) { skips['day stop'] = (skips['day stop'] || 0) + 1; break; }
      // In at the open of the minute `delay` minutes after the candle closed.
      let q = m5[k].i0; const tSig = m5[k].t + 300e3 + o.delay * 60e3;
      while (q < rows && F[q * 5] < tSig) q++;
      if (q >= rows || F[q * 5] - tSig > 120e3) continue;
      const dir = sig.side === 'buy' ? 1 : -1, yr = +s.day.slice(0, 4), sp = (SPREAD[yr] || 1) * o.spreadX;
      const bid = F[q * 5 + 1], entry = dir > 0 ? bid + sp + o.slip : bid - o.slip, mid = bid + sp / 2;
      let stop = mid - dir * o.rules.stopAtr * sig.atr;
      if (o.stop === 'guard') {
        const lv = guardStop({ symbol: 'NAS100', side: sig.side, entry: mid, stopLoss: stop, takeProfit: mid + dir * 20 * o.rules.stopAtr * sig.atr * 20, snap: snapAt(F[q * 5], mid), pullIn: false });
        if (lv.skip) { const w = /ceiling/.test(lv.skip) ? 'danger zone past the ceiling' : /limit/.test(lv.skip) ? 'over $40' : 'other'; skips[w] = (skips[w] || 0) + 1; armed = false; continue; }
        stop = lv.stopLoss;
      }
      if (o.stop === 'min') { // the minimum distance alone (0.4% and 1.2x the 1H ATR), not the danger-zone part
        const m = minStopDist('NAS100', mid, o.atrMin === false ? 0 : snapAt(F[q * 5], mid).candles['1H'].atr14);
        if (Math.abs(mid - stop) < m) stop = mid - dir * m;
      }
      const dist = Math.abs(entry - stop), lots = riskLots('NAS100', Math.abs(mid - stop), 0.02, 10);
      if (!lots) { skips['over $40'] = (skips['over $40'] || 0) + 1; armed = false; continue; }
      let ext = bid, exit = null, why = 'stop', cur5 = Math.floor(F[q * 5] / 300e3), init = stop, z = q, k5 = k;
      for (; z < rows; z++) {
        const t = F[z * 5], b5 = Math.floor(t / 300e3);
        if (b5 !== cur5) { // a 5m candle closed: the trail moves
          while (k5 + 1 < m5.length && m5[k5 + 1].t < b5 * 300e3) k5++;
          cur5 = b5;
          if (o.trail !== 'none') {
            let d = o.rules.trailAtr * ind.atr[k5];
            if (o.trail === 'floor') d = Math.max(d, minStopDist('NAS100', F[z * 5 + 1], 0));
            if (o.trail === 'risk') d = Math.max(d, Math.abs(entry - init));
            const v = N.trailTo({ side: sig.side, stop, extreme: ext, dist: d });
            if (v != null) { stop = v; why = 'trail'; }
          }
        }
        const x = N.et(t);
        const lo = F[z * 5 + 3], hi = F[z * 5 + 2], op = F[z * 5 + 1];
        if (x.day !== s.day || x.min >= o.rules.flat + (o.delay ? 1 : 0)) { exit = dir > 0 ? op - o.slip : op + sp + o.slip; why = 'time'; break; }
        if (dir > 0 ? lo <= stop : hi + sp >= stop) { exit = dir > 0 ? Math.min(stop, op) - o.slip : Math.max(stop, op + sp) + o.slip; break; }
        ext = dir > 0 ? Math.max(ext, hi) : Math.min(ext, lo);
      }
      if (exit == null) break;
      const pts = (exit - entry) * dir, usd = pts * lots * 10;
      out.push({ day: s.day, side: sig.side, at: F[q * 5], out: F[z * 5], entry, stop: init, exit, dist, lots, pts, r: pts / dist, usd, why });
      if (usd < -2) losses++;
      armed = false;
      k = m5.findIndex((b, j) => j >= k && b.t + 300e3 > F[z * 5]) - 1; // resume with the first candle that closes after the exit
      if (k < i0) break;
    }
  }
  return { trades: out, skips };
}
function stat(tr) {
  const w = tr.filter((t) => t.usd > 0), l = tr.filter((t) => t.usd <= 0), sum = (a, f) => a.reduce((x, t) => x + f(t), 0);
  let eq = 0, pk = 0, dd = 0; for (const t of tr) { eq += t.usd; pk = Math.max(pk, eq); dd = Math.max(dd, pk - eq); }
  return { n: tr.length, win: tr.length ? Math.round((100 * w.length) / tr.length) : 0, usd: +sum(tr, (t) => t.usd).toFixed(0), pf: l.length ? +(sum(w, (t) => t.usd) / -sum(l, (t) => t.usd)).toFixed(2) : null, r: +sum(tr, (t) => t.r).toFixed(1), avgR: tr.length ? +(sum(tr, (t) => t.r) / tr.length).toFixed(3) : 0, avgUsd: tr.length ? +(sum(tr, (t) => t.usd) / tr.length).toFixed(2) : 0, maxDD: +dd.toFixed(0), worst: +Math.min(0, ...tr.map((t) => t.usd)).toFixed(1), stopPts: tr.length ? +(sum(tr, (t) => t.dist) / tr.length).toFixed(0) : 0 };
}
const P = [['2020-23', '2020-01-01', '2024-01-01'], ['2024-25', '2024-01-01', '2026-01-01'], ['2026', '2026-01-01', '2027-01-01'], ['2020-26', '2020-01-01', '2027-01-01']];
function show(name, opt, periods = P) {
  const r = run(opt);
  console.log(`\n${name}  skipped ${JSON.stringify(r.skips)}`);
  for (const [lab, a, b] of periods) console.log(`  ${lab}`.padEnd(11), JSON.stringify(stat(r.trades.filter((t) => t.day >= a && t.day < b))));
  return r;
}
module.exports = { run, stat, show };
if (require.main === module) {
  show('A. as published (2 ATR stop, 3.5 ATR trail, 09:40, no protections, in at once)', { stop: 'raw', from: 580, delay: 0, dayStop: false });
  show('B. as published, his hours + day stop, in a minute late', { stop: 'raw' });
  show('C. his stop minimums, 3.5 ATR trail', {});
  show('D. his stop minimums, trail never closer than the 0.4% floor', { trail: 'floor' });
  show('E. his stop minimums, trail at the trade\'s own risk', { trail: 'risk' });
  const e = show('F. his stop minimums, no trail, out at 15:55', { trail: 'none' });
  show('G. the stop minimum only, 3.5 ATR trail', { stop: 'min' });
  show('H. the stop minimum only, trail never closer than the 0.4% floor', { stop: 'min', trail: 'floor' });
  show('I. the stop minimum only, trail at the trade\'s own risk', { stop: 'min', trail: 'risk' });
  show('J. the stop minimum only, no trail, out at 15:55', { stop: 'min', trail: 'none' });
  show('K. J at once (no minute lost)', { stop: 'min', trail: 'none', delay: 0 });
  show('L. J with 1 point slippage per fill', { stop: 'min', trail: 'none', slip: 1 });
  const i = process.argv.indexOf('--csv');
  if (i > 0) fs.writeFileSync(process.argv[i + 1], ['day,side,entry_utc,exit_utc,entry,stop,exit,lots,r,usd,why', ...e.trades.map((t) => [t.day, t.side, new Date(t.at).toISOString(), new Date(t.out).toISOString(), t.entry.toFixed(2), t.stop.toFixed(2), t.exit.toFixed(2), t.lots, t.r.toFixed(3), t.usd.toFixed(2), t.why].join(','))].join('\n'));
}
