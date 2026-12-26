// Proof that the LIVE loop trades what the backtest measured: the real server/talonAutoTrade.js + talonPaper.js + tradeLocker.js +
// tradeJournal.js run against a stand-in broker fed with the recorded NAS100 minutes, tick by tick, and its trades are compared with
// server/scripts/backtest-noise-band.js.   node server/scripts/replay-paper-live.js <nas_m1.f64> 2026-02-01 2026-11-28
const fs = require('fs');
const [,, file, from, to] = process.argv;
const buf = fs.readFileSync(file), F = new Float64Array(buf.buffer, buf.byteOffset, buf.length / 8);
const t0 = Date.parse(from) - 45 * 864e5, t1 = Date.parse(to) + 864e5, bars = [];
for (let i = 0; i < F.length; i += 5) if (F[i] >= t0 && F[i] < t1) bars.push({ t: F[i], o: F[i + 1], h: F[i + 2], l: F[i + 3], c: F[i + 4] });
const B = require('./fake-broker').install({ bars, spread: 0.96, slip: 0.25, feePerLot: 5, balance: 986.7 });
const quiet = console.log; const lines = []; console.log = (...a) => lines.push(a.join(' '));
const errs = {}; console.error = (...a) => { const k = String(a.join(' ')).replace(/[\d.]+/g, '#').slice(0, 120); errs[k] = (errs[k] || 0) + 1; };
(async () => {
  B.now = Date.parse(from);
  B.set('talon_account', 'demo'); B.set('talon_halt', '1'); B.set('auto_trade', '0');
  const paper = require('../talonPaper'), auto = require('../talonAutoTrade'), N = require('../talonNoise');
  await paper.seed();
  const st = await paper.tag('PAPER_TEST_START', { persona: 'ara' });
  quiet(st);
  for (let t = Math.floor(Date.parse(from) / 3e5) * 3e5; t < Date.parse(to); t += 3e5) {
    const e = N.et(t); if (!N.fullSession(e.day) || e.min < 570 || e.min > 965) continue;
    B.to(t + 7e3); await paper.tick();
    B.to(t + 20e3); const r = await auto.tick(); if (r && r.skipped && /crash/.test(r.skipped)) quiet('CRASH', r.skipped);
  }
  const live = B.trades().sort((a, b) => a.opened_at - b.opened_at);
  const bt = require('./backtest-noise-band');
  const want = bt.run({ stop: 'min', trail: 'none', delay: 0, slip: 0.25, start: from, end: to }).trades;
  const key = (day, side, at) => `${day} ${side} ${Math.floor(at / 3e5)}`;
  const A = new Map(live.map((t) => [key(N.et(t.opened_at).day, t.side, t.opened_at), t])), W = new Map(want.map((t) => [key(t.day, t.side, t.at), t]));
  const both = [...A.keys()].filter((k) => W.has(k));
  quiet(`live loop ${A.size} trades, backtest ${W.size}, the same trade in both: ${both.length}`);
  for (const k of A.keys()) if (!W.has(k)) quiet('  only live:', k, A.get(k).entry_fill, A.get(k).stop_loss, A.get(k).realized_pl);
  for (const k of W.keys()) if (!A.has(k)) quiet('  only backtest:', k, W.get(k).entry.toFixed(1), W.get(k).stop.toFixed(1), W.get(k).usd.toFixed(2));
  const sum = (a, f) => a.reduce((x, y) => x + f(y), 0).toFixed(2);
  quiet(`P/L before commission on the shared ones: live ${sum(both, (k) => Number(A.get(k).realized_pl))}, backtest ${sum(both, (k) => W.get(k).usd)}`);
  quiet(`count: ${JSON.stringify(await paper.counted(await paper.load()))}`);
  quiet(`account: ${B.balance.toFixed(2)} (started 986.70), positions left open: ${B.positions.length}`);
  quiet(await paper.statusText());
  quiet('notes to him:'); for (const n of B.notes) quiet('  ', String(n).replace(/\n/g, ' / ').slice(0, 420));
  quiet('errors:', JSON.stringify(errs, null, 1));
  process.exit(0);
})();
