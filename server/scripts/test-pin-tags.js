// node server/scripts/test-pin-tags.js — spoken pin / unpin (server/pinTags.js)
process.env.DATABASE_URL = process.env.DATABASE_URL || 'postgres://x:x@127.0.0.1:1/x';
const assert = require('assert');
const P = require('../pinTags');
const calls = [];
let last = 50;
const bot = { isConfigured: () => true, lastSentId: () => last, pinChatMessage: async (c, i) => calls.push(['pin', c, i]), unpinChatMessage: async (c, i) => calls.push(['unpin', c, i]), tg: async (m, b) => calls.push([m, b.chat_id]) };
P._setDeps({ botFor: (id) => (id === 'none' ? null : bot), ownerId: () => 7 });
(async () => {
  let r = await P.tag('PIN_MESSAGE', '', { asked: 'pin that', persona: 'ara' });
  assert.deepStrictEqual(calls.pop(), ['pin', 7, 50]); assert(/Pinned my last/.test(r));
  r = await P.tag('PIN_MESSAGE', 'last', { asked: '[HE IS REPLYING TO YOUR MESSAGE from Mon 7:00 AM ET (telegram message 33): "hi"]\npin this', persona: 'scribe' });
  assert.deepStrictEqual(calls.pop(), ['pin', 7, 33]); assert(/replied to/.test(r));
  await P.tag('UNPIN_MESSAGE', '', { asked: 'unpin that', persona: 'ara' });
  assert.deepStrictEqual(calls.pop(), ['unpin', 7, 50]);
  await P.tag('UNPIN_MESSAGE', 'all', { asked: 'unpin everything', persona: 'ara' });
  assert.deepStrictEqual(calls.pop(), ['unpinAllChatMessages', 7]);
  // not his words: bot-sent turns, relays (empty asked)
  for (const asked of ['', '[SENT ON YOUR OWN — a follow-up you promised him]', '[The server restarted]']) {
    r = await P.tag('PIN_MESSAGE', '', { asked, persona: 'ara' }); assert(/refused/.test(r)); assert.strictEqual(calls.length, 0);
  }
  // nothing known after a restart
  last = null; r = await P.tag('PIN_MESSAGE', '', { asked: 'pin that', persona: 'ara' }); assert(/can't tell which/.test(r)); assert.strictEqual(calls.length, 0);
  // no bot
  r = await P.tag('PIN_MESSAGE', '', { asked: 'pin that', persona: 'none' }); assert(/no Telegram bot/.test(r));
  // Telegram error is reported, not swallowed
  last = 9; bot.pinChatMessage = async () => { throw new Error('not enough rights'); };
  r = await P.tag('PIN_MESSAGE', '', { asked: 'pin that', persona: 'ara' }); assert(/failed: not enough rights/.test(r));
  // tag is in every prompt and doesn't collide with [REMEMBER] pins
  const src = require('fs').readFileSync(require('path').join(__dirname, '../personaRuntime.js'), 'utf8');
  assert.strictEqual((src.match(/pinTags'\)\.PIN_TOOLS/g) || []).length, 2, 'direct + relay prompt');
  assert(!/src\//.test(P.PIN_TOOLS));
  console.log('pin tags ok');
})().catch((e) => { console.error(e); process.exit(1); });
