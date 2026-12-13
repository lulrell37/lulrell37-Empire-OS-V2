// A token he sends with [BOT_TOKEN] wins over a TELEGRAM_BOT_TOKEN_BATMAN / _ABRAHAM env value, live and after a restart.
// node server/scripts/test-bot-token-env.js   (no network, no database)
const assert = require('assert');
process.env.TELEGRAM_OWNER_ID = '1'; process.env.SYNC_TOKEN = 'sync'; process.env.PUBLIC_URL = 'https://example.test';
const OLD = '111111111:' + 'O'.repeat(35), NEW = '123456789:' + 'N'.repeat(35);
process.env.TELEGRAM_BOT_TOKEN_BATMAN = OLD; process.env.TELEGRAM_BOT_TOKEN_ABRAHAM = OLD;
process.env.DATABASE_URL = process.env.DATABASE_URL || 'postgres://x:x@127.0.0.1:1/x';
const store = {};
const syncStore = require('../syncStore');
syncStore.getSetting = async (k, f) => (k in store ? store[k] : f);
syncStore.setSetting = async (k, v) => { store[k] = String(v); };
global.fetch = async (u) => ({ status: 200, ok: true, json: async () => (String(u).includes('/getMe') ? { ok: true, result: { username: 'b_bot' } } : { ok: true, result: true }) });
const telegram = require('../telegram'); const bt = require('../botToken');
(async () => {
  assert.strictEqual(telegram.botFor('batman').token, OLD, 'env token is the default');
  const out = await bt.tag(`batman | ${NEW}`, { persona: 'ara', asked: NEW, depth: 0 });
  assert(/checked and saved/.test(out) && /wins over/.test(out) && !out.includes(NEW), out);
  assert.strictEqual(telegram.botFor('batman').token, NEW, 'saved token live at once');
  assert.strictEqual(telegram.botFor('abraham').token, OLD, 'other persona untouched');
  // restart: env still set, saved token still wins; a persona with none saved keeps env
  telegram.useToken('batman', OLD);
  const loaded = await telegram.loadSavedTokens();
  assert.deepStrictEqual(loaded, ['batman']);
  assert.strictEqual(telegram.botFor('batman').token, NEW);
  assert.strictEqual(telegram.botFor('abraham').token, OLD);
  // blank saved value never replaces env
  store.telegram_token_abraham = '   ';
  await telegram.loadSavedTokens();
  assert.strictEqual(telegram.botFor('abraham').token, OLD);
  // other personas never take a saved token
  assert.throws(() => telegram.useToken('ara', NEW));
  console.log('bot-token env tests passed'); process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
