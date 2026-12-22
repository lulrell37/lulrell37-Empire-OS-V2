// "Everything from Talon should be off" means everything (owner, 2026-12-21/22: he switched T.A.L.O.N. off at 4:27 PM and got about
// 20 sudden-move alerts and charts overnight), and his "yes" to A.R.A.'s offer to have S.C.R.I.B.E. do something goes through with
// Claude out. No network, no database. node server/scripts/test-talon-quiet.js
const assert = require('assert');
const store = {}, sent = [], photos = [];
const get = async (k, f) => (k in store ? store[k] : f), put = async (k, v) => { store[k] = String(v); };
const stub = (m, x) => { const p = require.resolve(m); require.cache[p] = { id: p, filename: p, loaded: true, exports: x }; };
let bars = [], positions = [];
stub('../db', { query: async () => ({ rows: [] }) });
stub('../syncStore', { getSetting: get, setSetting: put, saveMemory: async () => {}, syncedRows: async () => [], todayET: () => '2026-12-22' });
stub('../tradeLocker', { tlStatus: () => ({ env: 'live' }), tlQuote: async () => ({ bid: 100, ask: 100, mid: 100 }), tlHistory: async () => bars, tlPositions: async () => positions, tlInstrumentsById: async () => ({ 1: 'XAUUSD' }) });
stub('../tradeJournal', { allTrades: async () => [] });
stub('../talonBrain', { SYMBOLS: ['XAUUSD', 'BTCUSD'], STRATEGY: '' });
stub('../talonChart', { buildChart: async (x) => ({ png: Buffer.from('x'), symbol: x.split(' ')[0], tf: '15m' }) });
stub('../memory', { memRemember: () => {} });
stub('../telegram', { OWNER_ID: 1, botFor: () => ({ isConfigured: () => true, sendVoice: async () => {}, sendMessage: async (_o, t) => { sent.push(t); return { ids: [1] }; }, sendFile: async () => { photos.push(1); } }) });
stub('../personaVoice', { voiceNote: async () => ({ ogg: null }), relayFrom: () => null });
const sw = require('../switches'), ts = require('../talonSwitch'), watch = require('../talonWatch'), alerts = require('../talonAlerts');
sw._setDeps({ getSetting: get, setSetting: put });
ts._setDeps({ getSetting: get, setSetting: put, cancelQuickLimits: async () => 0, trades: async () => [], tell: async () => {} });
require('./fake-intent').install({ 'switch scope': () => 'PART', 'talon switch': () => '{"intent":"on","sure":true}' });
const rest = () => new Promise((r) => setTimeout(r, 60));
const spike = () => { const t = Date.now(); bars = Array.from({ length: 20 }, (_, i) => ({ t: t - (19 - i) * 900e3, o: 100, h: 101, l: 99, c: 100 })); Object.assign(bars[19], { h: 110, l: 99, c: 109 }); };
const run = async () => { sent.length = photos.length = 0; spike(); await watch.watchTick({ marketOpen: true }); await rest(); return sent.join('\n'); };
const off = (arg, asked) => sw.tag('SWITCH_OFF', arg, { asked, persona: 'ara' });
const HIS = 'Well, stop them because I\'m telling you now, the market updates, the charts, everything from Talon should be off.';

(async () => {
  // On: alert and chart come.
  assert.match(await run(), /sudden move in Gold/); assert.ok(photos.length, 'a chart follows while he is on');

  // His words, however she writes the tag: all of it is off.
  for (const arg of ['everything from Talon', 'T.A.L.O.N.', 'all of Talon\'s stuff', 'market updates, charts and everything from Talon', 'charts; market updates; talon']) {
    for (const k of Object.keys(store)) delete store[k];
    const r = await off(arg, HIS);
    assert.match(r, /✓ OFF/, arg); assert.doesNotMatch(r, /no switch called|refused|ask him which/, `${arg}: ${r}`);
    assert.match(r, /Everything he sends is off with it/, arg);
    for (const k of ['trading', 'talon_updates', 'talon_alerts', 'trade_recap']) assert.strictEqual(await sw.isOn(k), false, `${arg}: ${k}`);
    assert.strictEqual(await run(), '', `${arg}: nothing may come`); assert.strictEqual(photos.length, 0);
    assert.strictEqual(await sw.isOn('news_wire'), true); assert.strictEqual(await sw.isOn('stock_desk'), true);
  }
  // Yesterday's order was TRADING_OFF alone: that is enough now.
  for (const k of Object.keys(store)) delete store[k];
  assert.match(await ts.tag('TRADING_OFF', 'ara', { asked: 'tuen talon off, and his charts should only comethrough when hes on from now on' }), /Everything he sends is off/);
  assert.strictEqual(await run(), '');
  assert.match(JSON.stringify(await require('../talonUpdate').runMarketUpdate()), /switched off/);

  // Real money: a position with no stop, and one that closed, still reach him; no chart.
  positions = [{ id: 7, tradableInstrumentId: 1, side: 'buy', qty: 0.02, avgPrice: 100, unrealizedPl: -3 }];
  assert.match(await run(), /NO stop on it/); assert.doesNotMatch(sent.join(), /sudden move/); positions = [];
  sent.length = 0; alerts.tradeClosed({ side: 'buy', symbol: 'XAUUSD', outcome: 'loss', entry_ref: 100, exit_price: 90, stop_loss: 90, take_profit: 120, realized_pl: -20 }); await rest();
  assert.match(sent.join(), /closed BUY/);

  // Back on: they come back with him.
  assert.match(await sw.tag('SWITCH_ON', 'talon', { asked: 'turn talon back on', persona: 'ara' }), /back with him/);
  for (const k of ['talon_updates', 'talon_alerts', 'trade_recap']) assert.strictEqual(await sw.isOn(k), true, k);

  // Only the charts and alerts: trading stays on.
  assert.deepStrictEqual(sw.match('charts'), ['talon_alerts']); assert.deepStrictEqual(sw.match('talon charts'), ['talon_alerts']); assert.deepStrictEqual(sw.match('market updates'), ['talon_updates']);
  assert.match(await off('talon charts', 'stop talon\'s charts'), /alerts and charts/);
  assert.strictEqual(await sw.isOn('trading'), true); assert.strictEqual(await sw.isOn('talon_alerts'), false); assert.strictEqual(await run(), '');
  // Off by name stays off when he comes back on, and the receipt says so.
  await off('talon', 'talon off'); assert.match(await sw.tag('SWITCH_ON', 'talon', { asked: 'turn talon on', persona: 'ara' }), /Still off, because he switched it off by name: T\.A\.L\.O\.N\.'s alerts and charts/);
  delete store.switch_talon_alerts;
  // One market off: no alerts for that one.
  store.talon_halt_markets = JSON.stringify({ XAUUSD: { at: 1 } }); const one = await run();
  assert.doesNotMatch(one, /in Gold/); delete store.talon_halt_markets;
  // Full switch names with commas in them are one switch; other lists still work.
  assert.match(await off(sw.SWITCHES.trading[0], 'stop talon'), /✓ OFF/);
  assert.match(await off('stock picks and book report', 'stop the stock picks and the book report'), /stock picks[\s\S]*book report/);

  // The order said again is not "only a question"; real questions still are.
  const { onlyQuestion } = require('../ownerWords');
  assert.strictEqual(onlyQuestion('What about the other stuff I said to turn off?'), false);
  for (const q of ['Is Talon off?', 'What about Talon?', 'Why are they still active?', 'Did you do what I told you to do?', 'What about the thing Scribe said?']) assert.strictEqual(onlyQuestion(q), true, q);

  // S.C.R.I.B.E., 2026-12-21 1:01 PM, with Claude out: his yes to her own offer goes.
  const ti = require('../teamIntent'); ti._setDeps({ claudeText: async () => { throw new Error('out of AI credits'); } });
  const offer = 'assistant: Do you want me to instruct Scribe to rewrite the remaining scripts and the one just redone to be completely general?';
  const err = console.error; console.error = () => {};
  assert.strictEqual(await ti.wantsTeam({ userText: 'Yes, please.', persona: 'ara', target: 'scribe', lastReply: offer }), true);
  assert.strictEqual(await ti.wantsTeam({ userText: 'Yes, please.', persona: 'ara', target: 'sage', lastReply: offer }), false);
  const again = await ti.wantsTeam({ userText: 'Why didn\'t you send it? I said do it. So why do you keep coming back to me without it done?', persona: 'ara', target: 'scribe', lastReply: offer });
  console.error = err;
  assert.strictEqual(again, true);
  console.error = () => {}; for (const q of ['Why did Scribe write it that way?', 'Did I say it was good?', 'I said don\'t send it.']) assert.strictEqual(await ti.wantsTeam({ userText: q, persona: 'ara', target: 'scribe', lastReply: offer }), false, q); console.error = err;
  console.log('talon quiet: all checks passed'); process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
