// node server/scripts/test-gap-audit-trading.js — weekly gap audit 2026-12-06 (worker #264)
const assert = require('assert');
process.env.DATABASE_URL = process.env.DATABASE_URL || 'postgres://x:x@127.0.0.1:1/x';
const alerts = require('../talonAlerts');
const sent = []; alerts.araNote = (t) => sent.push(t);
const j = require('../tradeJournal');
(async () => {
  const origErr = console.error; console.error = () => {};
  // open position with no broker stop and no journal stop: told once, not silent, not repeated
  await j.ensureStop({ symbol: 'XAUUSD', side: 'buy', stop_loss: null }, { id: 77, stopLossId: null });
  await j.ensureStop({ symbol: 'XAUUSD', side: 'buy', stop_loss: null }, { id: 77, stopLossId: null });
  assert.strictEqual(sent.length, 1); assert(/NO stop/.test(sent[0]));
  // a position that has a stop says nothing
  await j.ensureStop({ symbol: 'XAUUSD', side: 'buy', stop_loss: null }, { id: 78, stopLossId: '5' });
  assert.strictEqual(sent.length, 1);
  console.error = origErr;
  console.log('gap audit trading ok');
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
