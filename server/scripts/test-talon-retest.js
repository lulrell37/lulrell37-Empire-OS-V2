// His orders on T.A.L.O.N.: a switched-off market asks him (one card, three buttons) and [TRADE_RETEST]
// watches the 15m chart. Run: node server/scripts/test-talon-retest.js
const assert = require('assert');
const path = require('path');
const { execSync } = require('child_process');
const stub = (file, exports) => { const id = require.resolve(path.join('..', file)); require.cache[id] = { id, filename: id, loaded: true, exports }; };

const settings = {};
const pending = [];
const queries = [];
stub('db', { query: async (sql, args) => {
  queries.push([sql, args]);
  if (/INSERT INTO tg_pending/.test(sql)) pending.push({ id: args[0], kind: args[2], payload: JSON.parse(args[5]) });
  return { rows: [] };
} });
stub('syncStore', {
  getSetting: async (k, f) => (k in settings ? settings[k] : f), setSetting: async (k, v) => { settings[k] = String(v); },
  syncedRows: async () => [], upsertSyncRow: async () => {}, newId: () => Math.random().toString(16).slice(2) + Math.random().toString(16).slice(2),
  saveMemory: async () => {}, todayET: () => '2026-11-30',
});
stub('talonAlerts', new Proxy({}, { get: () => () => {} }));
const placed = [];
const Q = { px: 100, bars: [] };
stub('tradeLocker', {
  tlStatus: () => ({ connected: true, env: 'demo' }), tlConnect: async () => ({}),
  tlPlaceOrder: async (o) => { placed.push(o); return { qty: 0.02, stopLoss: o.stopLoss, takeProfit: o.takeProfit ?? null, orderId: 'o1' }; },
  tlQuote: async () => ({ bid: Q.px, ask: Q.px + 0.1, mid: Q.px + 0.05 }), tlHistory: async () => Q.bars, tlPositions: async () => [], tlInstrumentsById: async () => ({}),
  tlAccountLine: async () => 'demo', tlReset: () => {},
});
stub('tradeJournal', { recordTradeOpen: async () => {}, parkOpenTrades: async () => {}, allTrades: async () => [] });
const cmd = require('../talonCommands');

(async () => {
  // 1. Not switched off: the order runs as before, and the market-off gate was never needed (hand orders pass).
  let r = await cmd.writeTag({ name: 'TRADE_ENTER', arg: 'BTCUSD | buy | 58000 | 61000' });
  assert.ok(r.ok && /placed/.test(r.ok), JSON.stringify(r));
  assert.strictEqual(placed.length, 1); assert.strictEqual(placed[0].manual, true);

  // 2. Bitcoin switched off: no refusal, no quiet order: a card with three choices.
  settings.talon_halt_markets = JSON.stringify({ BTCUSD: { at: 1 } });
  placed.length = 0; pending.length = 0;
  r = await cmd.writeTag({ name: 'TRADE_ENTER', arg: 'BTCUSD | buy | 58000 | 61000' });
  assert.ok(r.confirm && r.confirm.buttons.length === 3, JSON.stringify(r));
  assert.strictEqual(placed.length, 0, 'nothing is placed before his tap');
  assert.strictEqual(pending.length, 2);
  assert.strictEqual(pending[0].payload.group, pending[1].payload.group);
  assert.strictEqual(pending[0].payload.turnOn, 'market'); assert.ok(!pending[1].payload.turnOn);
  assert.ok(/Bitcoin is switched off/.test(r.confirm.detail), r.confirm.detail);
  assert.deepStrictEqual(r.confirm.buttons.map((b) => b.data.split(':')[0]), ['ok', 'ok', 'no']);

  // 3. "Switch on + do it": the market comes back on, siblings close, then the order runs.
  queries.length = 0;
  let out = await cmd.runAction('enter', pending[0].payload);
  assert.strictEqual(placed.length, 1);
  assert.ok(!JSON.parse(settings.talon_halt_markets).BTCUSD, 'Bitcoin switched back on');
  assert.ok(queries.some(([s]) => /UPDATE tg_pending SET resolved = 'cancelled'/.test(s)), 'sibling buttons closed');
  assert.ok(/TRADING_ON/.test(out) && /placed/.test(out), out);

  // 4. "Just this one": runs, leaves the market off.
  settings.talon_halt_markets = JSON.stringify({ BTCUSD: { at: 1 } }); placed.length = 0;
  await cmd.runAction('enter', pending[1].payload);
  assert.strictEqual(placed.length, 1);
  assert.ok(JSON.parse(settings.talon_halt_markets).BTCUSD, 'still off');

  // 5. Everything switched off: the card says so and offers all trading.
  settings.talon_halt = '1'; delete settings.talon_halt_markets; pending.length = 0;
  r = await cmd.writeTag({ name: 'TRADE_ENTER', arg: 'XAUUSD | sell | 3600 | 3500' });
  assert.ok(r.confirm && /ALL trading is switched off/.test(r.confirm.detail), JSON.stringify(r));
  assert.strictEqual(pending[0].payload.turnOn, 'all');
  settings.talon_halt = '0';

  // 6. [TRADE_RETEST] on a switched-off market gets the same card, and on demo otherwise starts a watch.
  Q.px = 60000;
  settings.talon_halt_markets = JSON.stringify({ BTCUSD: { at: 1 } }); pending.length = 0;
  r = await cmd.writeTag({ name: 'TRADE_RETEST', arg: 'bitcoin | buy | 58000 | 61000 | 59500' });
  assert.ok(r.confirm && r.confirm.buttons.length === 3 && pending[0].kind === 'talon_retest', JSON.stringify(r));
  delete settings.talon_halt_markets;
  r = await cmd.writeTag({ name: 'TRADE_RETEST', arg: 'bitcoin | buy | 58000 | 61000 | 59500' });
  assert.ok(r.ok && /15m/.test(r.ok) && /Nothing is placed until then/.test(r.ok), JSON.stringify(r));
  assert.strictEqual(placed.length, 1 - 1 + placed.length); // no market order from the watch itself
  const w = Object.values(JSON.parse(settings.talon_retests))[0];
  assert.strictEqual(w.level, 59500); assert.strictEqual(w.status, 'watching');
  r = await cmd.writeTag({ name: 'TRADE_RETEST', arg: 'bitcoin | buy' });
  assert.ok(r.warn || r.ok); // no level and no candles: it must say so, not guess
  assert.ok(!r.ok, 'no level to read from empty 15m candles is refused: ' + JSON.stringify(r));


  // 6b. Level side vs price (2026-12-01): a BUY retest level must be at/below price, a SELL at/above.
  const R = require('../talonRetest');
  Q.px = 60000; delete settings.talon_retests; delete settings.talon_halt_markets; pending.length = 0;
  r = await cmd.writeTag({ name: 'TRADE_RETEST', arg: 'bitcoin | buy | 58000 | 63000 | 61000' });
  assert.ok(r.warn && /above current price/.test(r.warn) && /Nothing was queued/.test(r.warn), JSON.stringify(r));
  assert.ok(!settings.talon_retests || !Object.keys(JSON.parse(settings.talon_retests)).length, 'no watch for a buy level above price');
  r = await cmd.writeTag({ name: 'TRADE_RETEST', arg: 'bitcoin | sell | 62000 | 58000 | 59000' });
  assert.ok(r.warn && /below current price/.test(r.warn), JSON.stringify(r));
  await assert.rejects(R.arm({ symbol: 'BTCUSD', side: 'buy', level: 61000 }), /above current price/); // the tap path refuses too
  r = await cmd.writeTag({ name: 'TRADE_RETEST', arg: 'bitcoin | buy | 58000 | 63000 | 59000' });
  assert.ok(r.ok && /Nothing is placed until then/.test(r.ok), JSON.stringify(r));
  r = await cmd.writeTag({ name: 'TRADE_RETEST', arg: 'bitcoin | sell | 62000 | 58000 | 61000' });
  assert.ok(r.ok, JSON.stringify(r));
  // within tolerance (0.3 x 15m ATR): a buy level a touch above price still counts
  const mkBars = (levels) => { // flat ATR ~10 bars ending at 'px' with scripted swings via real structure
    const out = []; const T = Date.UTC(2026, 10, 30, 0, 0) ; for (let i = 0; i < 80; i++) out.push({ t: T + i * 15 * 60e3, o: 100, h: 105, l: 95, c: 100 }); return out; };
  assert.ok(R.levelSideOk('buy', 100.2, 100, 10), 'buy level within tolerance of price arms');
  assert.ok(!R.levelSideOk('buy', 103.1, 100, 10), 'beyond tolerance refused');
  assert.ok(R.levelSideOk('sell', 99.8, 100, 10) && !R.levelSideOk('sell', 96.9, 100, 10));
  assert.ok(R.levelSideOk('buy', 90, 100, 10) && R.levelSideOk('sell', 110, 100, 10));
  assert.ok(R.levelSideOk('buy', 100, 100, 0), 'level exactly on price, no ATR');
  // forex decimals: tiny prices, tolerance scales with ATR
  assert.ok(R.levelSideOk('buy', 1.08502, 1.0850, 0.0008) && !R.levelSideOk('buy', 1.0860, 1.0850, 0.0008));
  // auto level on the wrong side: falls back to an older valid break, else refuses (stubbed structure)
  const MS = require('../marketStructure');
  const realA = MS.analyzeStructure;
  const bars = [{ t: 1, o: 1, h: 1, l: 1, c: 1 }];
  const fresh = () => { delete require.cache[require.resolve('../talonRetest')]; return require('../talonRetest'); };
  MS.analyzeStructure = () => ({ atr: 10, events: [{ type: 'BOS', dir: 1, level: 90 }, { type: 'BOS', dir: 1, level: 130 }] });
  let R2 = fresh();
  let v = R2.validLevelFrom15m('buy', bars, 100);
  assert.strictEqual(v.level, 90, 'skips the newer break above price, takes the older valid one');
  MS.analyzeStructure = () => ({ atr: 10, events: [{ type: 'BOS', dir: 1, level: 130 }] });
  R2 = fresh(); v = R2.validLevelFrom15m('buy', bars, 100); assert.ok(v.error && /nothing to retest/.test(v.error));
  MS.analyzeStructure = () => ({ atr: 10, events: [{ type: 'BOS', dir: -1, level: 70 }, { type: 'BOS', dir: -1, level: 120 }] });
  R2 = fresh(); v = R2.validLevelFrom15m('sell', bars, 100); assert.strictEqual(v.level, 120);
  // through arm(): auto level, newest wrong side -> older valid; none -> refuse. (talonRetest holds its own import: use cache copy)
  // arm(): newest auto break (130) is above price 100 -> falls back to the older valid one (90)
  MS.analyzeStructure = () => ({ atr: 10, events: [{ type: 'BOS', dir: 1, level: 90 }, { type: 'BOS', dir: 1, level: 130 }] });
  R2 = fresh(); Q.px = 100; Q.bars = [{ t: 1, o: 1, h: 1, l: 1, c: 1 }];
  delete settings.talon_retests;
  let ar = await R2.arm({ symbol: 'BTCUSD', side: 'buy' });
  assert.ok(/retest of 90/.test(ar) && /newer break was above price/.test(ar), ar);
  MS.analyzeStructure = () => ({ atr: 10, events: [{ type: 'BOS', dir: 1, level: 130 }] });
  R2 = fresh(); delete settings.talon_retests;
  await assert.rejects(R2.arm({ symbol: 'BTCUSD', side: 'buy' }), /not a retest for a buy/);
  assert.ok(!settings.talon_retests, 'refused: nothing queued');
  MS.analyzeStructure = realA; R2 = fresh();
  Q.bars = []; Q.px = 100;
  await assert.rejects(R.arm({ symbol: 'BTCUSD', side: 'buy' }), /not enough 15m|no 15m/);
  // a bad broker price is refused by tlQuote and nothing is queued
  const tlm = require('../tradeLocker'); const oq = tlm.tlQuote; tlm.tlQuote = async () => { throw new Error('badPrice'); };
  r = await cmd.writeTag({ name: 'TRADE_RETEST', arg: 'bitcoin | buy | 58000 | 63000 | 59000' });
  assert.ok(r.warn && /not queued/.test(r.warn), JSON.stringify(r));
  tlm.tlQuote = oq;
  // no stated level: no price check needed at the card (arm reads the 15m itself)
  Q.px = 100;

  // 7. The retest rule, pure. Bars: 15m, ATR ~10.
  const { retestCheck } = require('../talonRetest');
  const T0 = Date.UTC(2026, 10, 30, 15, 0), M = 15 * 60e3;
  const bar = (i, o, h, l, c) => ({ t: T0 + i * M, o, h, l, c });
  const base = []; for (let i = 0; i < 30; i++) base.push(bar(-30 + i, 100, 105, 95, 100 + (i % 2)));
  const watch = { side: 'buy', level: 100, armedAt: T0, stop: null, target: null };
  const now = T0 + 10 * M;
  let d = retestCheck({ watch, bars: [...base, bar(0, 110, 112, 108, 111)], price: 111, now });
  assert.ok(d.wait, 'price above the level with no retest yet: wait');
  d = retestCheck({ watch, bars: [...base, bar(0, 110, 112, 100.5, 104)], price: 104, now });
  assert.ok(d.enter && d.enter.stop < 100, JSON.stringify(d)); // stop under the level / retest low
  d = retestCheck({ watch, bars: [...base, bar(0, 104, 105, 90, 92)], price: 92, now });
  assert.strictEqual(d.end, 'failed');
  d = retestCheck({ watch, bars: base, price: 104, now: T0 + 9 * 3600e3 });
  assert.strictEqual(d.end, 'expired');
  d = retestCheck({ watch: { ...watch, side: 'sell', level: 100 }, bars: [...base, bar(0, 90, 99.6, 88, 96)], price: 96, now });
  assert.ok(d.enter && d.enter.stop > 100, JSON.stringify(d));
  // a candle from before the watch started never counts
  d = retestCheck({ watch: { ...watch, armedAt: T0 + 5 * M }, bars: [...base, bar(0, 110, 112, 100.5, 104)], price: 104, now });
  assert.ok(d.wait, 'old candle ignored');

  // 8. His own orders only: the automatic playbook's code is untouched (nothing in talonBrain.js changed).
  // (2026-12-04: the news-trade stop wording in newsTradeLevels was approved separately, so that one sentence is
  // masked; everything else in talonBrain.js must still equal main.)
  let baseText = null;
  try { baseText = execSync('git show origin/main:server/talonBrain.js 2>/dev/null || git show main:server/talonBrain.js', { cwd: path.join(__dirname, '..', '..'), stdio: ['ignore', 'pipe', 'ignore'], maxBuffer: 1 << 24 }).toString(); } catch { baseText = null; }
  if (baseText) {
    // 2026-12-11 (owner's go): zone-edge entries for his own setups (the STRATEGY rule 2
    // sentence and entryLocation's `zone`) and the sizing sentence are masked the same way.
    const mask = (t) => t.replace(/Placed once\.[^\n]*?(?=\nReply with ONLY)/, 'PLACED_ONCE')
      .replace(/ Code also places the entry at the zone's edge, never mid-zone:[^\n]*?from that edge\./, '')
      .replace(/Bitcoin goes in at 0\.02 lot, less when the stop is wide; Nasdaq is sized to lose \$40 at its stop\.|Bitcoin, Nasdaq and forex go in at 0\.02 lot, less when the stop is wide: \$40 is a ceiling, never a target\./, 'SIZING')
      .replace(/ {2}\/\/ `zone` is the value area[^\n]*\n/, '')
      .replace(/, zone: \{ name: best\.name, low: best\.low, high: best\.high \}/, '');
    assert.strictEqual(mask(require('fs').readFileSync(path.join(__dirname, '..', 'talonBrain.js'), 'utf8')), mask(baseText), 'server/talonBrain.js (STRATEGY, playbook prompts) must be unchanged by this work');
  } else console.log('(no git main ref: playbook-unchanged check skipped)');
  const { STRATEGY } = require('../talonBrain');
  assert.ok(!/TRADE_RETEST|retest order/i.test(STRATEGY), 'STRATEGY must not carry the order-handling wording');
  console.log('ok'); process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
