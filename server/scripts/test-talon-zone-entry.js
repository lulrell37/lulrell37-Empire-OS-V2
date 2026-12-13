// T.A.L.O.N.'s zone-edge entries, resting setup limits, the mid-zone fill check and
// the sizing ceiling, no network (owner, 2026-12-11).
// node server/scripts/test-talon-zone-entry.js
const assert = require('assert');

// Stubs before anything destructures them at require time.
const store = require('../syncStore');
const tl = require('../tradeLocker');
const alerts = require('../talonAlerts');
const settings = {};
const rows = {}; // trades by sync_id
store.getSetting = async (k, d) => (k in settings ? settings[k] : d);
store.setSetting = async (k, v) => { settings[k] = v; };
store.saveMemory = async () => {};
store.syncedRows = async (t) => (t === 'trades' ? Object.values(rows) : []);
store.upsertSyncRow = async (t, id, v) => { if (t === 'trades') rows[id] = { ...v, sync_id: id }; };
tl.tlActiveEnv = async () => 'demo';
const placed = [], cancelled = [], said = [];
let orderSeq = 0;
tl.tlPlaceOrder = async (o) => { placed.push(o); if (o.symbol === 'FAIL') throw new Error('nope'); return { orderId: `o${++orderSeq}`, qty: 0.02, side: o.side, symbol: o.symbol, stopLoss: o.stopLoss, takeProfit: o.takeProfit, limitPrice: o.limitPrice ?? null }; };
let states = {};
tl.tlOrderState = async (id) => states[id] || { state: 'pending' };
let cancelFails = false;
tl.tlCancelOrder = async (id) => { if (cancelFails) throw new Error('busy'); cancelled.push(id); return { cancelled: id }; };
let quote = { mid: 3994, bid: 3993.9, ask: 3994.1 };
tl.tlQuote = async () => quote;
for (const k of ['tradeOpened', 'limitPlaced', 'limitEnded', 'orderRejected', 'araNote', 'addedOn']) alerts[k] = (...a) => { said.push([k, ...a]); };

const zone = require('../talonZoneEntry');
const { enterSetup, ownBreakevenIds } = require('../talonAutoTrade');
const journal = require('../tradeJournal');

const snapAt = (mid, extra = {}) => ({
  symbol: 'XAUUSD', quote: { mid, bid: mid - 0.1, ask: mid + 0.1 },
  candles: { '1D': { trend: 'up' }, '4H': { trend: 'up' }, '1H': { atr14: 20, sma20: 3980 } },
  structure: {
    '1H': { n: 100, swings: [], events: [], sweeps: [], fvgs: [{ dir: 1, low: 3990, high: 3996, status: 'open' }, { dir: -1, low: 4030, high: 4040, status: 'open' }], orderBlocks: [], trendLines: [] },
    '15m': { n: 100, sweeps: extra.sweeps || [] },
  },
});

(async () => {
  // --- 1. zonePlan: buys at the bottom, sells at the top, stop past the swept level ---
  {
    let p = zone.zonePlan({ side: 'buy', price: 3994, snap: snapAt(3994) });
    assert.strictEqual(p.limit, 3990, 'a buy inside the FVG rests at its bottom');
    assert.strictEqual(p.entry, 3990);
    assert.strictEqual(p.stopLoss, 3986, 'stop just past the zone bottom + 0.2 × 1H ATR (20) = 3986');
    assert.strictEqual(p.zone.edge, 3990);
    // A held sell-side sweep under the zone: the stop goes past its wick.
    const sweeps = [{ side: 'sell', implied: 1, held: true, wick: 3982, level: 3985, i: 95 }];
    p = zone.zonePlan({ side: 'buy', price: 3994, snap: snapAt(3994, { sweeps }) });
    assert.strictEqual(p.stopLoss, 3978, 'past the swept wick 3982 − 4');
    assert.strictEqual(p.swept.wick, 3982);
    // A sweep that failed, is old, or points the other way doesn't count.
    for (const bad of [{ ...sweeps[0], held: false }, { ...sweeps[0], i: 50 }, { ...sweeps[0], implied: -1 }, { ...sweeps[0], wick: 3940 }]) {
      assert.strictEqual(zone.zonePlan({ side: 'buy', price: 3994, snap: snapAt(3994, { sweeps: [bad] }) }).stopLoss, 3986, JSON.stringify(bad));
    }
    // Price already at / under the bottom: in at once, no limit.
    p = zone.zonePlan({ side: 'buy', price: 3989, snap: snapAt(3989) });
    assert.strictEqual(p.limit, null, 'already past the edge = market now');
    assert.strictEqual(p.entry, 3989);
    assert.strictEqual(p.stopLoss, 3985, 'stop under the price when price is below the zone');
    // A sell inside the bearish FVG rests at its top.
    p = zone.zonePlan({ side: 'sell', price: 4033, snap: snapAt(4033) });
    assert.strictEqual(p.limit, 4040);
    assert.strictEqual(p.stopLoss, 4044);
    // Still no chasing.
    assert.ok(zone.zonePlan({ side: 'buy', price: 4020, snap: snapAt(4020) }).skip, 'mid-move is still refused');
    // A single level has no height: the location band stands in (0.5 × ATR).
    p = zone.zonePlan({ side: 'buy', price: 3983, snap: { ...snapAt(3983), structure: { '1H': { n: 10, events: [], fvgs: [], orderBlocks: [] } } } });
    assert.strictEqual(p.limit, 3980, 'rests at the SMA20');
    assert.strictEqual(p.zone.height, 10);
  }

  // --- 2. enterSetup: a resting limit, guarded, sized by tlPlaceOrder, alerts ---
  {
    const decisions = [];
    const dec = { action: 'enter', side: 'buy', stopLoss: 3940, takeProfit: 4050, rationale: 'FVG CE' };
    const r = await enterSetup({ sym: 'XAUUSD', dec, snap: snapAt(3994), decisions });
    assert.ok(r.entered && r.limit, JSON.stringify(r) + decisions.join(' | '));
    assert.strictEqual(placed.length, 1);
    const o = placed[0];
    assert.strictEqual(o.limitPrice, 3990, 'limit at the zone bottom');
    // guardStop: min stop = max($10, 1.2 × 20) = 24 from 3990 → 3966 (the SMA20 3980 is cleared too).
    assert.strictEqual(o.stopLoss, 3966, `stop ${o.stopLoss}`);
    assert.ok(o.stopLoss > dec.stopLoss, 'tighter than the brain\'s 3940: less to lose');
    assert.strictEqual(o.qty, tl.MAX_QTY, 'base size 0.02 asked; tlPlaceOrder only ever cuts it down');
    assert.ok(!o.manual, 'never a hand order');
    const pend = await zone.loadPending();
    assert.strictEqual(pend.length, 1);
    assert.strictEqual(pend[0].legs.length, 1);
    assert.ok(said.some(([k, a]) => k === 'limitPlaced' && a.kind === 'setup' && a.limit === 3990));
    assert.ok(!said.some(([k]) => k === 'tradeOpened'), 'nothing journaled or alerted as opened until it fills');
    assert.strictEqual(Object.keys(rows).length, 0);
    // A second setup on the same market waits while one rests.
    const again = await enterSetup({ sym: 'XAUUSD', dec: { ...dec }, snap: snapAt(3994), decisions });
    assert.ok(!again.entered && /already resting/.test(decisions[decisions.length - 1]));

    // --- 3. pendingTick: fill → journal (with the zone) + one alert ---
    states = { o1: { state: 'filled', avgPrice: 3990.2, positionId: '901' } };
    await zone.pendingTick();
    const t = Object.values(rows)[0];
    assert.ok(t && t.status === 'open' && t.auto === 1 && t.order_id === 'o1');
    assert.strictEqual(t.zone_edge, 3990);
    assert.strictEqual(t.zone_height, 10, 'FVG 6 high, under the 0.5 × ATR band = 10');
    assert.ok(t.placed_at, 'placement time kept for the position match');
    assert.strictEqual(t.entry_ref, 3990.2);
    assert.ok(said.some(([k, a]) => k === 'tradeOpened' && a.limitFilled && a.entry === 3990.2));
    assert.strictEqual((await zone.loadPending()).length, 0, 'done = off the list');
  }

  // --- 4. expiry and price running away cancel it; a failed cancel is kept ---
  {
    said.length = 0;
    const plan = zone.zonePlan({ side: 'buy', price: 3994, snap: snapAt(3994) });
    await zone.placeSetupLimits({ sym: 'XAUUSD', side: 'buy', plan, lv: { stopLoss: 3966, takeProfit: 4050, swingTakeProfit: 4100 }, setupId: 'S2', rationale: 'x', marketPrice: 3994 });
    let pend = await zone.loadPending();
    assert.strictEqual(pend[0].legs.length, 2, 'scalp + swing legs');
    assert.strictEqual(await zone.pendingPairs('XAUUSD'), 1, 'a resting pair holds its MAX_PAIRS slot');
    quote = { mid: 4051 };
    cancelFails = true;
    await zone.pendingTick();
    assert.strictEqual((await zone.loadPending()).length, 1, 'cancel failed: kept to look again');
    cancelFails = false;
    await zone.pendingTick();
    assert.strictEqual((await zone.loadPending()).length, 0);
    assert.ok(said.some(([k, a]) => k === 'limitEnded' && /target 4050/.test(a.why)), JSON.stringify(said));
    // expiry
    quote = { mid: 3994 };
    await zone.placeSetupLimits({ sym: 'XAUUSD', side: 'buy', plan, lv: { stopLoss: 3966, takeProfit: 4050 }, setupId: 'S3', rationale: 'x', marketPrice: 3994 });
    await zone.pendingTick({ now: Date.now() + (zone.SETUP_LIMIT_MIN + 1) * 60e3 });
    assert.strictEqual((await zone.loadPending()).length, 0);
    assert.ok(said.some(([k, a]) => k === 'limitEnded' && /not filled in/.test(a.why)));
    // [TRADING_OFF] cancels resting setup limits too.
    await zone.placeSetupLimits({ sym: 'BTCUSD', side: 'buy', plan, lv: { stopLoss: 3966, takeProfit: 4050 }, setupId: 'S4', rationale: 'x', marketPrice: 3994 });
    assert.strictEqual(await zone.cancelResting(['XAUUSD']), 0, 'only the markets named');
    assert.strictEqual(await zone.cancelResting(), 1);
    assert.strictEqual((await zone.loadPending()).length, 0);
  }

  // --- 5. price already at the edge: market now, journaled with the zone ---
  {
    placed.length = 0;
    for (const k of Object.keys(rows)) delete rows[k];
    const r = await enterSetup({ sym: 'XAUUSD', dec: { action: 'enter', side: 'buy', stopLoss: 3940, takeProfit: 4050 }, snap: snapAt(3989), decisions: [] });
    assert.ok(r.entered && !r.limit);
    assert.strictEqual(placed[0].limitPrice, undefined, 'market order');
    const t = Object.values(rows)[0];
    assert.strictEqual(t.zone_edge, 3990);
  }

  // --- 6. mid-zone fill check (item 12) ---
  {
    const base = { side: 'buy', zone_edge: 3990, zone_height: 10, auto: 1, setup: 'scalp', symbol: 'XAUUSD', stop_loss: 3966, take_profit: 4050 };
    assert.strictEqual(journal.midZone({ ...base, entry_fill: 3992 }), null, '20% of the zone: fine');
    assert.ok(journal.midZone({ ...base, entry_fill: 3993 }), '30% above the bottom: mid-zone');
    assert.strictEqual(journal.midZone({ ...base, entry_fill: 3985 }), null, 'filled better than the edge: fine');
    assert.ok(journal.midZone({ ...base, side: 'sell', zone_edge: 4040, entry_fill: 4036 }), 'a sell 40% under the top');
    said.length = 0;
    let out = journal.checkFill({ ...base, setup_id: 'A', entry_fill: 3994 });
    assert.strictEqual(out.fill_checked, 1);
    assert.ok(said.some(([k, text, , o]) => k === 'araNote' && /filled mid-zone/.test(text) && o && o.chart && o.chart.symbol === 'XAUUSD'), JSON.stringify(said));
    said.length = 0;
    journal.checkFill({ ...base, setup_id: 'A', sync_id: 'other leg', entry_fill: 3994 });
    assert.strictEqual(said.length, 0, 'once per setup, not per leg');
    assert.deepStrictEqual(journal.checkFill({ ...base, setup: 'manual', auto: 0, setup_id: 'B', entry_fill: 3999 }), {}, 'his hand orders are never checked');
  }

  // --- 7. sizing: $40 is a ceiling, never a target (every market) ---
  {
    const cap = (sym, q = tl.MAX_QTY) => tl.sizingCap(sym, q, null);
    // Nasdaq contract 1 ($1 a point a lot): a 50-point stop at 0.02 loses $1 — stays 0.02, never sized up toward $40.
    assert.strictEqual(tl.riskLots('NAS100', 50, cap('NAS100'), 1), 0.02);
    assert.strictEqual(tl.riskLots('EURUSD', 0.0020, cap('EURUSD'), 100000), 0.02, 'a 20-pip EUR/USD stop: 0.02 ($4), not 0.2 ($40)');
    assert.strictEqual(tl.riskLots('USDJPY', 0.30, cap('USDJPY'), 100000, 150), 0.02);
    assert.strictEqual(tl.riskLots('XAUUSD', 15, cap('XAUUSD'), 100), 0.02);
    assert.strictEqual(tl.riskLots('XAUUSD', 30, cap('XAUUSD'), 100), 0.01, 'gold over $20 cut to 0.01');
    // Only cut down when the stop would lose more than $40.
    assert.strictEqual(tl.riskLots('EURUSD', 0.03, cap('EURUSD'), 100000), 0.01, '300 pips at 0.02 = $60 → 0.01 ($30)');
    assert.strictEqual(tl.riskLots('NAS100', 2500, cap('NAS100'), 1), 0.01);
  }

  // --- 8. break-even ids: only his own setups, never Mr. Burrus's positions ---
  {
    const trades = [
      { status: 'open', auto: 1, position_id: '1', setup: 'scalp' },
      { status: 'open', auto: 0, position_id: '2', setup: 'manual' },
      { status: 'open', auto: 1, position_id: '3', setup: 'quick' },
    ];
    assert.deepStrictEqual(ownBreakevenIds(['1', '2', '3', '4'], trades), ['1']);
  }
  console.log('talon zone entry: all checks passed');
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
