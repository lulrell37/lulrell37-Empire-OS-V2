// node server/scripts/test-sentinel-delivery.js — an alert that reached neither Telegram nor push is
// NOT recorded as told (retried next tick, logged), a check that throws is logged by name, and
// the 30-minute loops are in SCHEDULED.
const Module = require('module'); const assert = require('assert'); const path = require('path');
const settings = {}; let tg = { sent: true }, push = { sent: 1 }; const sent = [];
const stubs = {
  './syncStore': { getSetting: async (k, f) => (k in settings ? settings[k] : f), setSetting: async (k, v) => { settings[k] = String(v); } },
  './telegram': { notifyOwner: async (t) => { sent.push(t); return tg; }, configuredBots: () => [] },
  './pushSender': { pushAlert: async () => push },
  './llm': { creditStatus: () => ({}), subscriptionStatus: () => ({ enabled: false }) },
  './google': { googleStatus: async () => ({ linked: true, ok: true }) },
  './redeploy': { codeInfo: () => ({ fell_back: true }) },
  './db': { query: async () => ({ rows: [{ n: 1 }] }) },
  './cronWatch': { findings: async () => { throw new Error('boom'); } },
};
const load = Module._load;
Module._load = function (req, parent, ...r) { if (parent && parent.filename && parent.filename.endsWith('sentinel.js') && stubs[req]) return stubs[req]; return load.call(this, req, parent, ...r); };
global.fetch = async () => ({ ok: true, status: 200, text: async () => JSON.stringify({ character_count: 1, character_limit: 1000 }) });
process.env.ELEVENLABS_API_KEY = 'k';
const errs = []; console.error = (...a) => errs.push(a.join(' '));
const sentinel = require(path.join(__dirname, '..', 'sentinel'));
(async () => {
  for (const n of ['stephanie quiz', 'breaking watch', 'auto-atlas']) assert(sentinel.SCHEDULED.has(n), n);
  tg = { error: 'down' }; push = { skipped: 'no devices' };
  await sentinel.tick();
  assert(errs.some((e) => /sentinel check failed: cron watch: boom/.test(e)), 'check failure logged');
  assert(errs.some((e) => /sentinel delivery failed/.test(e)), 'delivery failure logged');
  const st = JSON.parse(settings.sentinel_state); assert.strictEqual(st.boot.told, 0, 'not marked told');
  tg = { sent: true }; const n0 = sent.length;
  await sentinel.tick();
  assert(sent.length > n0, 'retried'); assert((JSON.parse(settings.sentinel_state)).boot.told > 0);
  const n1 = sent.length; await sentinel.tick(); assert.strictEqual(sent.length, n1, 'no repeat once told');
  console.log('sentinel delivery: ok');
})().catch((e) => { console.log(e); process.exit(1); });
