// Why EUR/USD kept losing its stops, reproduced with the broker faked (2026-12-11).
// TradeLocker's instrument list didn't carry pricePrecision, the fallback was 2 decimals,
// and a buy at 1.0870 with its stop at 1.0860 went out with a stop of 1.09 — above the
// entry, so the broker drops the stop while the market order fills, and ensureStop then
// re-sent the same 1.09 every 5 minutes. node server/scripts/test-eurusd-stops.js
const assert = require('assert');
const path = require('path');

function stub(file, exports) {
  const id = require.resolve(path.join('..', file));
  require.cache[id] = { id, filename: id, loaded: true, exports };
}
const settings = { talon_account: 'demo' };
stub('db', { query: async (sql) => (/FROM trade_creds/.test(sql) ? { rows: [{ id: 2, email: 'e', password: 'p', server: 's', env: 'demo' }] } : { rows: [] }) });
stub('syncStore', {
  getSetting: async (k, f) => (k in settings ? settings[k] : f), setSetting: async (k, v) => { settings[k] = String(v); },
  syncedRows: async () => [], upsertSyncRow: async () => {}, saveMemory: async () => {}, todayET: () => '2026-12-11',
});
stub('talonSwitch', { blocked: async () => '', isBlockMessage: () => false });
stub('talonAlerts', new Proxy({}, { get: () => () => {} }));

const sent = [];
global.fetch = async (url, opts = {}) => {
  const ok = (body) => ({ ok: true, status: 200, headers: { get: () => null }, text: async () => JSON.stringify(body), json: async () => body });
  if (/auth\/jwt\/token/.test(url)) return ok({ accessToken: 't', refreshToken: 'r' });
  if (/all-accounts/.test(url)) return ok({ accounts: [{ id: 'acct', accNum: 1 }] });
  // No pricePrecision in the list — what the broker sends for these.
  if (/accounts\/acct\/instruments/.test(url)) return ok({ d: { instruments: [{ name: 'EURUSD', tradableInstrumentId: 7, routes: [{ type: 'TRADE', id: 1 }, { type: 'INFO', id: 2 }] }, { name: 'XAUUSD', tradableInstrumentId: 8, routes: [{ type: 'TRADE', id: 1 }, { type: 'INFO', id: 2 }] }] } });
  if (/\/quotes/.test(url)) return ok({ d: /tradableInstrumentId=8/.test(url) ? { bp: 3999.9, ap: 4000.1 } : { bp: 1.0869, ap: 1.0871 } });
  if (/\/history/.test(url)) return ok({ d: { barDetails: [] } });
  if (/\/orders/.test(url) && opts.method === 'POST') { sent.push({ kind: 'order', body: JSON.parse(opts.body) }); return ok({ d: { orderId: '555' } }); }
  if (/\/positions\//.test(url) && opts.method === 'PATCH') { sent.push({ kind: 'modify', url, body: JSON.parse(opts.body) }); return ok({ s: 'ok' }); }
  return ok({ d: {} });
};
process.env.FX_CONTRACT_SIZE = '100000';
const tl = require('../tradeLocker');

(async () => {
  const origErr = console.error; console.error = () => {}; process.on("exit", () => { console.error = origErr; }); global.__origErr = origErr; // the missing contract-size line
  // The old rounding, for the record: 1.0860 → 1.09, above a 1.0870 entry; 1.0850 → 1.08, 70 pips away.
  assert.strictEqual(+Number(1.086).toFixed(2), 1.09);
  assert.strictEqual(+Number(1.085).toFixed(2), 1.08);

  // --- his setup's order (not manual): the stop keeps its 5 decimals, below the entry ---
  const r = await tl.tlPlaceOrder({ symbol: 'EURUSD', side: 'buy', qty: 0.02, stopLoss: 1.0851, takeProfit: 1.0920 });
  const o = sent.find((x) => x.kind === 'order').body;
  assert.ok(o.stopLoss < 1.0870, `stop ${o.stopLoss} must be under the 1.0870 entry`);
  assert.strictEqual(o.stopLoss, 1.085, 'pushed out to the 1.0850 round number, kept to its decimals');
  assert.strictEqual(o.takeProfit, 1.092);
  assert.strictEqual(o.stopLossType, 'absolute');
  assert.strictEqual(o.qty, 0.02, '0.02: a 20-pip stop loses $4, nowhere near the $40 ceiling — never sized up');
  assert.strictEqual(r.stopLoss, 1.085);

  // --- ensureStop / break-even / swing BE / MOVE_STOP on his trades: 5 decimals ---
  sent.length = 0;
  await tl.tlModifyPosition('7001', { stopLoss: 1.08495, symbol: 'EURUSD' });
  assert.strictEqual(sent[0].body.stopLoss, 1.08495);
  assert.match(sent[0].url, /positions\/7001$/);
  await tl.tlModifyPosition('7001', { stopLoss: 1.08495 }); // no symbol known: still by the price's size
  assert.strictEqual(sent[1].body.stopLoss, 1.08495);
  // Gold, Bitcoin, the Nasdaq and USD/JPY round exactly as before (2 decimals from 100 up).
  assert.strictEqual(tl.roundPx(null, 3985.375), 3985.38);
  assert.strictEqual(tl.roundPx(null, 156.237), 156.24);
  assert.strictEqual(tl.roundPx({ pricePrecision: 3 }, 156.2374), 156.237, 'the broker\'s own precision wins when it sends one');
  // No position id = no modify (never a PATCH to /positions/undefined).
  await assert.rejects(() => tl.tlModifyPosition(undefined, { stopLoss: 1.08 }), /no broker position id/);
  await assert.rejects(() => tl.tlModifyPosition('', { stopLoss: 1.08 }), /no broker position id/);
  assert.strictEqual(sent.length, 2);

  // --- his hand orders get the same fix (owner OK'd it, 2026-12-13) ---
  sent.length = 0;
  await tl.tlPlaceOrder({ symbol: 'EURUSD', side: 'buy', qty: 0.02, stopLoss: 1.0851, takeProfit: 1.0920, manual: true });
  assert.strictEqual(sent[0].body.stopLoss, 1.085, 'his own order: a real price below the entry (widened by the main stop rule), not 1.08');
  assert.strictEqual(sent[0].body.takeProfit, 1.092);
  await tl.tlModifyPosition('7002', { stopLoss: 1.0860, symbol: 'EURUSD', manual: true });
  assert.strictEqual(sent[1].body.stopLoss, 1.086, 'his own position: moved to the real price, not 1.09');
  console.error = origErr;
  console.log('eurusd stops: all checks passed');
  process.exit(0);
})().catch((e) => { (global.__origErr || console.error)(e); process.exit(1); });
