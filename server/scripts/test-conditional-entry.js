// node server/scripts/test-conditional-entry.js — 2026-11-30: "buy on the retest" became a Confirm card for an immediate buy.
const assert = require('assert');
const ft = require('../followThrough');
for (const t of ['enter a buy on the retest in bitcoin', 'Update: do not buy Bitcoin right now. Watch for the retest into the 1H bullish OB.',
  "When bitcoin goes down to retest the trend it's in right now, buy. Stop at 58210. Pick a TP.", "Well, I kind of want him to watch for the retest. Right now, it's going up. I don't want him to buy right now."])
  assert.ok(ft.conditionalEntry(t), t);
for (const t of ['buy bitcoin now, stop 58210', 'Enter a buy on gold, stop 3500, target 3600'])
  assert.ok(!ft.conditionalEntry(t), t);
(async () => {
  const rt = require('../personaRuntime');
  const fx = await rt.applyEffects('[TRADE_ENTER: BTCUSD | buy | 58210 | 60070]', async () => {}, 'talon', { full: true, orderText: "When bitcoin goes down to retest the trend its in right now buy and make the stop 58210" });
  assert.ok(fx.warnings.some((w) => /not placed/.test(w)) && !fx.confirms.length, JSON.stringify(fx));
  console.log('ok'); process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
