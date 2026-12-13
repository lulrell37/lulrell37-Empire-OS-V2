// Stop and target moves land on T.A.L.O.N.'s real position (2026-12-11, the
// wrong-position fix). Broker and database faked. node server/scripts/test-talon-position-ids.js
const assert = require('assert');

const store = require('../syncStore');
const tl = require('../tradeLocker');
const alerts = require('../talonAlerts');
const rows = {};
store.syncedRows = async (t) => (t === 'trades' ? Object.values(rows) : []);
store.upsertSyncRow = async (t, id, v) => { if (t === 'trades') rows[id] = { ...v, sync_id: id }; };
store.getSetting = async (k, d) => d;
store.setSetting = async () => {};
let positions = [], history = [], resting = [];
const modified = [];
tl.tlActiveEnv = async () => 'demo';
tl.tlPositions = async () => positions;
tl.tlOrdersHistory = async () => history;
tl.tlOrders = async () => resting;
tl.tlInstrumentsById = async () => ({ 1: 'XAUUSD' });
tl.tlModifyPosition = async (id, o) => { modified.push({ id, ...o }); return { modified: id }; };
tl.tlQuote = async () => ({ bid: 4000, ask: 4000.2, mid: 4000.1 });
tl.tlClosePosition = async () => ({});
for (const k of ['araNote', 'tradeLost', 'tradeClosed', 'tradeOpened']) alerts[k] = () => {};
const journal = require('../tradeJournal');

const now = Date.now();
const pos = (id, extra = {}) => ({ id, tradableInstrumentId: 1, side: 'buy', qty: 0.02, avgPrice: 4000, stopLossId: 's' + id, takeProfitId: 't' + id, openDate: now, unrealizedPl: 1, ...extra });
const trade = (id, extra = {}) => ({ sync_id: id, persona: 'talon', symbol: 'XAUUSD', side: 'buy', qty: 0.02, entry_ref: 4000, stop_loss: 3980, take_profit: 4040, status: 'open', auto: 1, setup: 'scalp', opened_at: now, ...extra });
const reset = () => { for (const k of Object.keys(rows)) delete rows[k]; modified.length = 0; history = []; resting = []; };

(async () => {
  // 1. His own hand position (opened by his order m1) is listed first; ours (o9) hasn't
  // reached the history yet. The old fuzzy match bound ours to HIS position.
  reset();
  positions = [pos('P1', { stopLossId: null }), pos('P2', { stopLossId: null })];
  history = [{ id: 'm1', position: 'P1', side: 'buy', status: 'Filled' }];
  rows.a = trade('a', { order_id: 'o9' });
  await journal.reconcileOpenTrades();
  assert.strictEqual(rows.a.position_id, 'P2', 'never his position');
  assert.deepStrictEqual(modified.map((m) => m.id), ['P2'], 'the stop fix hit ours, not his');

  // 2. A position opened 10 minutes before our order isn't ours.
  reset();
  positions = [pos('P3', { openDate: now - 10 * 60e3 })];
  rows.b = trade('b', { order_id: 'o10' });
  await journal.reconcileOpenTrades();
  assert.ok(!rows.b.position_id, 'opened before the order went in: not ours');
  assert.strictEqual(rows.b.misses, 1);
  // A resting limit's placement time counts, not the fill's journal time.
  reset();
  positions = [pos('P3b', { openDate: now - 10 * 60e3 })];
  rows.b2 = trade('b2', { order_id: 'o10b', placed_at: now - 30 * 60e3 });
  await journal.reconcileOpenTrades();
  assert.strictEqual(rows.b2.position_id, 'P3b', 'a limit placed 30 min ago, filled 10 min ago');

  // 3. A scalp + swing pair (same size, same price) told apart by their targets.
  reset();
  positions = [pos('P4'), pos('P5')];
  resting = [{ id: 'tP4', price: 4080 }, { id: 'tP5', price: 4040 }];
  rows.s = trade('s', { order_id: 'o11', take_profit: 4040, pair_id: 'X' });
  rows.w = trade('w', { order_id: 'o12', take_profit: 4080, pair_id: 'X', setup: 'swing' });
  await journal.reconcileOpenTrades();
  assert.strictEqual(rows.s.position_id, 'P5', 'scalp → the position with the 4040 target');
  assert.strictEqual(rows.w.position_id, 'P4', 'swing → the 4080 one');

  // 4. Can't tell: wait, never guess.
  reset();
  positions = [pos('P6'), pos('P7')];
  rows.c = trade('c', { order_id: 'o13' });
  await journal.reconcileOpenTrades();
  assert.ok(!rows.c.position_id, 'two could be it: waits');

  // 5. Its own order row names the position: that one, even if it isn't listed yet.
  reset();
  positions = [pos('P8')];
  history = [{ id: 'o14', position: 'P9', side: 'buy', status: 'Filled' }];
  rows.d = trade('d', { order_id: 'o14' });
  await journal.reconcileOpenTrades();
  assert.strictEqual(rows.d.position_id, 'P9', 'bound to its own position id, not the unrelated listed one');
  // `positionId` column name too.
  reset();
  positions = [pos('P10'), pos('P11')];
  history = [{ id: 'o15', positionId: 'P11', side: 'buy', status: 'Filled' }];
  rows.e = trade('e', { order_id: 'o15' });
  await journal.reconcileOpenTrades();
  assert.strictEqual(rows.e.position_id, 'P11');

  // 6. The swing's break-even after its scalp pays goes to the swing's own position.
  reset();
  positions = [pos('P21')];
  history = [{ id: 'close', position: 'P20', side: 'sell', status: 'Filled', avgPrice: 4040, lastModified: now }];
  rows.s = trade('s', { position_id: 'P20', pair_id: 'Y', entry_fill: 4000 });
  rows.w = trade('w', { position_id: 'P21', pair_id: 'Y', setup: 'swing', take_profit: 4080, entry_fill: 4000.5 });
  await journal.reconcileOpenTrades();
  assert.strictEqual(rows.s.status, 'closed');
  const be = modified.find((m) => m.stopLoss === 4000.5);
  assert.ok(be && be.id === 'P21', JSON.stringify(modified));

  // 7. [MOVE_STOP] with an order id finds that trade's real position.
  {
    const db = require('../db');
    db.query = async () => ({ rows: [] });
    tl.tlStatus = () => ({ connected: true, env: 'demo' });
    tl.tlAccountLine = async () => 'DEMO';
    reset();
    positions = [pos('P30'), pos('P31')];
    rows.m = trade('m', { order_id: '777', position_id: 'P31' });
    const cmd = require('../talonCommands');
    const r = await cmd.writeTag({ name: 'MOVE_STOP', arg: '777 | 3990' });
    assert.ok(r.ok && /#P31/.test(r.ok), JSON.stringify(r));
    assert.deepStrictEqual(modified.map((m) => [m.id, m.stopLoss, m.manual]), [['P31', 3990, false]]);
    const miss = await cmd.writeTag({ name: 'MOVE_STOP', arg: '12345 | 3990' });
    assert.ok(miss.warn && /no open position matches/.test(miss.warn), 'an unknown id moves nothing');
    // His own position (no journal row): moved as before, flagged manual.
    modified.length = 0;
    await cmd.writeTag({ name: 'MOVE_STOP', arg: 'P30 | 3991' });
    assert.deepStrictEqual(modified.map((m) => [m.id, m.manual]), [['P30', true]]);
  }
  console.log('talon position ids: all checks passed');
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
