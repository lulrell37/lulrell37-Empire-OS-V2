// node server/scripts/test-city-game.js — Empire City's save and his money (server/cityGame.js).
const assert = require('assert');
const g = require('../cityGame');

let row = null;
g._setDeps({
  query: async (sql, p) => (row && p[0] === 'city_state' && p[1] === 'main' ? { rows: [{ data: row, updated_at: 5 }] } : { rows: [] }),
  upsert: async (t, id, data) => { assert.strictEqual(t, 'city_state'); assert.strictEqual(id, 'main'); row = JSON.parse(JSON.stringify(data)); },
});

(async () => {
  assert.deepStrictEqual(await g.getState(), { state: null, updated_at: 0 });
  assert(/hasn't set/.test(await g.walletLine()), 'empty wallet says so');

  // Persona tags: only A.R.A. / A.T.L.A.S., only his own words.
  assert(/refused/.test(await g.tag('SET_MONEY', 'bank | 3100', { asked: '', persona: 'ara' })));
  assert(/refused/.test(await g.tag('SET_MONEY', 'bank | 3100', { asked: '[SENT ON YOUR OWN, …]', persona: 'ara' })));
  assert(/A\.T\.L\.A\.S/.test(await g.tag('SET_MONEY', 'bank | 3100', { asked: 'bank is 3100', persona: 'talon' })));
  assert(/pocket or bank/.test(await g.tag('SET_MONEY', 'savings | 3100', { asked: 'x', persona: 'ara' })));
  assert(/isn't an amount/.test(await g.tag('SET_MONEY', 'bank | lots', { asked: 'x', persona: 'ara' })));

  let r = await g.tag('SET_MONEY', 'bank | $3,100.50 | after rent', { asked: 'my bank is 3100.50 after rent', persona: 'atlas' });
  assert(/✓ Bank set to \$3,100\.50 \(was \$0\.00\)/.test(r), r);
  r = await g.tag('SET_MONEY', 'cash | 240', { asked: 'I have 240 on me', persona: 'ara' });
  assert(/Pocket set to \$240\.00/.test(r), r);
  const m = await g.money();
  assert.deepStrictEqual([m.pocket, m.bank, m.history.length], [240, 3100.5, 2]);
  assert.strictEqual(m.history[0].by, 'atlas');
  assert(/pocket \$240\.00, bank \$3,100\.50, total \$3,340\.50/.test(await g.walletLine()));
  assert(/Last changes/.test(await g.tag('MONEY_STATUS', '', { persona: 'ara' })));

  // The game saves its whole state while a persona changed money in between: the newer money wins, history merged.
  const stale = { player: 'dion', relationships: { ara: { friend: 40 } }, money: { pocket: 100, bank: 3100.5, history: [m.history[0], { t: 1, field: 'pocket', from: 0, to: 100, by: 'game' }] } };
  const saved = await g.putState(stale);
  assert.strictEqual(saved.state.player, 'dion');
  assert.strictEqual(saved.state.money.pocket, 240, 'persona change after the game\'s last change is kept');
  assert.strictEqual(saved.state.money.history.length, 3, 'history merged, no duplicates');
  // A newer change from the game wins.
  const fresh = { ...saved.state, money: { pocket: 50, bank: 3100.5, history: [...saved.state.money.history, { t: Date.now() + 1000, field: 'pocket', from: 240, to: 50, by: 'game' }] } };
  assert.strictEqual((await g.putState(fresh)).state.money.pocket, 50);
  await assert.rejects(g.putState([1, 2]), /object/);
  await assert.rejects(g.setMoney('savings', 5), /pocket or bank/);
  console.log('city game ok');
})().catch((e) => { console.error(e); process.exit(1); });
