// BATMAN and ABRAHAM get their own Telegram bots; [BOT_TOKEN] checks, saves and registers, never echoes.
// node server/scripts/test-bot-token.js   (no network, no database: fetch and syncStore are stubbed)
const assert = require('assert');
process.env.TELEGRAM_OWNER_ID = '1';
process.env.SYNC_TOKEN = 'sync';
process.env.PUBLIC_URL = 'https://example.test';
delete process.env.TELEGRAM_BOT_TOKEN_BATMAN; delete process.env.TELEGRAM_BOT_TOKEN_ABRAHAM;
process.env.DATABASE_URL = process.env.DATABASE_URL || 'postgres://x:x@127.0.0.1:1/x';

const store = {};
const syncStore = require('../syncStore');
syncStore.getSetting = async (k, f) => (k in store ? store[k] : f);
syncStore.setSetting = async (k, v) => { store[k] = String(v); };

const TOK = '123456789:AAAbbbCCCdddEEEfffGGGhhhIIIjjjKKK12';
const calls = [];
global.fetch = async (url, o) => {
  const u = String(url); calls.push(u);
  if (u.includes('/getMe')) return { status: 200, ok: true, json: async () => (u.includes('BAD') ? { ok: false, description: 'Unauthorized' } : { ok: true, result: { username: 'batman_bot' } }) };
  return { status: 200, ok: true, json: async () => ({ ok: true, result: true }) };
};

const telegram = require('../telegram');
const bt = require('../botToken');
const { ROSTER } = require('../personas');

(async () => {
  // Both personas have a bot object; unconfigured until a token exists.
  for (const id of ['batman', 'abraham']) { assert(telegram.botFor(id), id); assert(!telegram.botFor(id).isConfigured()); assert(ROSTER[id] && ROSTER[id].voiceId, `${id} voice`); }
  // Other personas untouched.
  assert.deepStrictEqual(Object.keys(telegram.BOT_TOKENS), ['ara', 'stephanie', 'haven', 'jarvis', 'selene', 'aisha', 'batman', 'abraham', 'doom']);
  assert(telegram.botFor('batman').secret !== telegram.botFor('abraham').secret);

  const mine = { persona: 'jarvis', asked: `here: ${TOK}`, depth: 0 };
  // Who may run it, and only on his own words.
  assert(/only J\.A\.R\.V\.I\.S\. and A\.R\.A\./.test(await bt.tag(`batman | ${TOK}`, { ...mine, persona: 'selene' })));
  assert(/not run/.test(await bt.tag(`batman | ${TOK}`, { ...mine, asked: '' })), 'no words of his');
  assert(/not run/.test(await bt.tag(`batman | ${TOK}`, { ...mine, asked: '[SENT ON YOUR OWN, Mon] ' + TOK })), 'bot-sent turn');
  assert(/not run/.test(await bt.tag(`batman | ${TOK}`, { ...mine, asked: 'no token in my words' })), 'token not his');
  assert(/not run/.test(await bt.tag(`batman | ${TOK}`, { ...mine, depth: 2 })), 'deep relay');
  assert(/which persona/.test(await bt.tag(`selene | ${TOK}`, mine)));
  assert(/no BotFather token/.test(await bt.tag('batman | nonsense', { ...mine, asked: 'nonsense' })));
  assert.strictEqual(calls.length, 0, 'nothing reached Telegram for refused runs');

  // A refused token saves nothing.
  const BAD = '999999999:BAD' + 'x'.repeat(32);
  const bad = await bt.tag(`batman | ${BAD}`, { ...mine, asked: BAD });
  assert(/refused/.test(bad) && !bad.includes(BAD) && !('telegram_token_batman' in store));

  // Good token: checked, saved, bot live, webhook registered, token never echoed.
  const out = await bt.tag(`Batman | ${TOK}`, mine);
  assert(/@batman_bot/.test(out) && /webhook registered/.test(out), out);
  assert(!out.includes(TOK) && !out.includes('AAAbbb'), 'token echoed');
  assert.strictEqual(store.telegram_token_batman, TOK);
  const b = telegram.botFor('batman');
  assert(b.isConfigured() && b.token === TOK);
  assert(calls.some((c) => c.includes(`/bot${TOK}/setWebhook`)));
  assert(!telegram.botFor('abraham').isConfigured() && !telegram.botFor('ara').isConfigured());
  assert(telegram.configuredBots().some((x) => x.personaId === 'batman'));

  // Saved tokens come back after a restart.
  telegram.useToken('abraham', 'x:y'); // then simulate a fresh boot with only the store
  store.telegram_token_abraham = '555555555:' + 'Z'.repeat(35);
  const loaded = await telegram.loadSavedTokens();
  assert(loaded.includes('abraham') && telegram.botFor('abraham').token === store.telegram_token_abraham);

  // A failed webhook still saves, and the message never leaks.
  global.fetch = async (u) => String(u).includes('getMe') ? { status: 200, json: async () => ({ ok: true, result: { username: 'x_bot' } }) } : { status: 400, json: async () => ({ ok: false, description: `bad ${TOK}` }) };
  const T2 = '222222222:' + 'Q'.repeat(35);
  const o2 = await bt.tag(`abraham | ${T2}`, { ...mine, asked: T2 });
  assert(/saved, but the webhook failed/.test(o2) && !o2.includes(T2) && !o2.includes(TOK), o2);

  // Replay 2026-12-10: two "<token> <persona>" pairs in one message, only one tag emitted.
  { const A = '444444444:' + 'A'.repeat(35), B = '555555555:' + 'B'.repeat(35);
    assert.deepStrictEqual(bt.pairsIn(`${A} batman ${B} Abraham`).map((x) => x.who), ['batman', 'abraham']);
    assert.deepStrictEqual(bt.pairsIn(`batman ${A}`).map((x) => x.who), ['batman']);
    global.fetch = async (u) => ({ status: 200, ok: true, json: async () => ({ ok: true, result: { username: 'x_bot' } }) });
    const r = await bt.tag(`batman | ${A}`, { ...mine, asked: `${A} batman ${B} Abraham` });
    assert(/batman/.test(r) && store.telegram_token_abraham === B && store.telegram_token_batman === A, r);
    assert(!r.includes(A) && !r.includes(B));
    const same = await bt.tag(`batman | ${A}`, { ...mine, asked: `${A} batman ${A} Abraham` });
    assert(/same token/.test(same) && store.telegram_token_abraham === B, same);
    assert(!/same token/.test(await bt.tag(`batman | ${A}`, { ...mine, asked: `my token is ${A} for batman` })));
    assert(/not run/.test(await bt.tag(`batman | ${A}`, { ...mine, asked: `[SENT ON YOUR OWN] ${A} batman ${B} abraham` })));
  }
  // scrub masks tokens anywhere in text.
  assert(!bt.scrub(`x ${TOK} y`).includes('AAAbbb'));
  assert.strictEqual(bt.scrub('Hello 12:34 there'), 'Hello 12:34 there');
  // His own reply-to turn (prefixed by the server) still counts as his words.
  const T3 = '333333333:' + 'R'.repeat(35);
  assert(/checked and saved/.test(await bt.tag(`batman | ${T3}`, { ...mine, asked: `[HE IS REPLYING TO your message: "send the token"]\n${T3}` })));
  // Chat history never keeps a pasted token.
  const src = require('fs').readFileSync(require('path').join(__dirname, '../personaRuntime.js'), 'utf8');
  assert(/async function saveMessage[\s\S]{0,200}botToken'\)\.scrub\(content\)/.test(src));
  const tools = require('../personaRuntime');
  // Offered only to J.A.R.V.I.S. and A.R.A.
  const rt = require('../personaRuntime');
  console.log('bot-token tests passed');
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
