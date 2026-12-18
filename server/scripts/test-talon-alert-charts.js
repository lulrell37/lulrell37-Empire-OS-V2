// The marked-up chart comes after every trade-opened message and every heads-up,
// and never blocks or delays the text (owner, 2026-12-11). No network.
// node server/scripts/test-talon-alert-charts.js
const assert = require('assert');
const path = require('path');

function stub(file, exports) {
  const id = require.resolve(path.join('..', file));
  require.cache[id] = { id, filename: id, loaded: true, exports };
}
const log = [];
stub('telegram', {
  OWNER_ID: 1,
  botFor: () => ({
    isConfigured: () => true,
    sendVoice: async () => { log.push('voice'); },
    sendMessage: async (_c, text) => { log.push(`text:${text.slice(0, 30)}`); },
    sendFile: async (_c, kind, buf, opts) => { log.push(`${kind}:${opts.caption}`); },
  }),
});
stub('personaVoice', { voiceNote: async () => ({ ogg: Buffer.from('x') }), relayFrom: () => null });
stub('memory', { memRemember: () => {} });
stub('db', { query: async () => ({ rows: [] }) });
let build = async (arg) => ({ png: Buffer.from('png'), symbol: arg.split('|')[0].trim(), tf: arg.split('|')[1].trim() });
const asked = [];
stub('talonChart', { buildChart: (arg) => { asked.push(arg); return build(arg); } });
stub('syncStore', { getSetting: async (k, d) => d, setSetting: async () => {}, saveMemory: async () => {}, syncedRows: async () => [], todayET: () => '2026-12-11' });

const alerts = require('../talonAlerts');
const errors = [];
const origErr = console.error;
console.error = (...a) => { errors.push(a.join(' ')); };

(async () => {
  // 1. trade opened: text, then the 1H chart photo.
  await alerts.araNote('📈 T.A.L.O.N. just opened', undefined, { chart: { symbol: 'XAUUSD', tf: '1H' } });
  log.length = 0; asked.length = 0;
  alerts.tradeOpened({ symbol: 'XAUUSD', side: 'buy', qty: 0.02, entry: 3990, stopLoss: 3966, takeProfit: 4044, setup: 'scalp' });
  await new Promise((r) => setTimeout(r, 20));
  assert.deepStrictEqual(asked, ['XAUUSD | 1H']);
  // A trade alert is a short notification: text only, no voice (2026-12-13), then the chart.
  assert.ok(!log.includes('voice'), 'no voice note on a trade alert');
  assert.match(log[0], /^text:/);
  assert.match(log[1], /^photo:T\.A\.L\.O\.N\.'s XAUUSD 1H chart/);

  // 2. A slow chart never delays the text: the text is out while the chart is still building.
  log.length = 0;
  let release;
  build = () => new Promise((r) => { release = () => r({ png: Buffer.from('p'), symbol: 'BTCUSD', tf: '15m' }); });
  const p = alerts.araNote('⚡ sudden move', undefined, { chart: { symbol: 'BTCUSD', tf: '15m' } });
  await new Promise((r) => setTimeout(r, 20));
  assert.deepStrictEqual(log.map((x) => x.split(':')[0]), ['text'], 'text already sent');
  release();
  await p;
  assert.match(log[1], /^photo:.*BTCUSD 15m/);

  // 3. A failing chart: the text still goes, and it logs `talon chart failed`.
  log.length = 0; errors.length = 0;
  build = async () => { throw new Error('kroki 503: down'); };
  await alerts.araNote('⚠️ going against me', undefined, { chart: { symbol: 'EURUSD', tf: '1H' } });
  assert.deepStrictEqual(log.map((x) => x.split(':')[0]), ['text']);
  assert.ok(errors.some((e) => /^talon chart failed: EURUSD 1H: kroki 503/.test(e)), errors.join('\n'));

  // 4. No chart asked, or TALON_CHARTS=off: nothing built. His hand orders never get one.
  log.length = 0; asked.length = 0;
  build = async (arg) => ({ png: Buffer.from('png'), symbol: 'XAUUSD', tf: '1H' });
  await alerts.araNote('plain note');
  process.env.TALON_CHARTS = 'off';
  await alerts.araNote('note', undefined, { chart: { symbol: 'XAUUSD', tf: '1H' } });
  delete process.env.TALON_CHARTS;
  alerts.tradeOpened({ symbol: 'XAUUSD', side: 'buy', qty: 0.02, entry: 1, stopLoss: 0.5, takeProfit: 2, setup: 'manual' });
  await new Promise((r) => setTimeout(r, 20));
  assert.deepStrictEqual(asked, []);
  assert.ok(!log.some((x) => x.startsWith('photo')));

  // 5. The watch's heads-ups ask for a chart (near stop / spike / broken call).
  const src = require('fs').readFileSync(path.join(__dirname, '..', 'talonWatch.js'), 'utf8');
  assert.strictEqual((src.match(/, true, \{ symbol: /g) || []).length, 3, 'nearStops, spikes and brokenPredictions send a chart');
  console.error = origErr;
  console.log('talon alert charts: all checks passed');
  process.exit(0);
})().catch((e) => { console.error = origErr; console.error(e); process.exit(1); });
