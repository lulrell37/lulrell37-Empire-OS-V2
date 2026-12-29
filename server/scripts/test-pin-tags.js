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
  // "make a list and pin it" (2026-12-29): the reply being written is the one pinned; "pin that" stays the earlier one; a call has nothing to pin
  let say = 'NEW'; require('../intentJudge')._setAsk(async (sys, u, { spot }) => { assert.strictEqual(spot, 'which message to pin'); return say; });
  let sink = { turn: {} }; last = 50; calls.length = 0;
  r = await P.tag('PIN_MESSAGE', 'this', { asked: 'make a grocery list and pin it to the chat', persona: 'ara', sink }); assert(sink.pinReply === true && !calls.length && /gets pinned/.test(r));
  r = await P.tag('PIN_MESSAGE', 'this', { asked: 'make another grocery list and pin it', persona: 'ara', sink: {} }); assert(/not pinned/.test(r));
  say = 'EARLIER'; sink = { turn: {} }; bot.pinChatMessage = async (c, i) => calls.push(['pin', c, i]); await P.tag('PIN_MESSAGE', '', { asked: 'pin that one please', persona: 'ara', sink }); assert(!sink.pinReply); assert.deepStrictEqual(calls.pop(), ['pin', 7, 50]);
  // his order thrown back at them starts it; a plain question still starts nothing
  const O = require('../ownerWords');
  for (const t of ['If I said build it, why are you not building it?', "I told you to fix it, why isn't it fixed?", 'I already said start the keyboard. Why is it still not started?']) assert(O.orderAgain(t), t);
  for (const t of ['Did you do what I told you to do?', 'Why is it broken?', 'What did I say to build?', 'Can it be built?', '[SENT ON YOUR OWN] I said build it, why not?']) assert(!O.orderAgain(t), t);
  // what is left of a half-done order is carried; only for UNDONE
  const RC = require('../replyCheck');
  assert.strictEqual(RC.parse('{"verdict":"UNDONE","why":"x","left":"the pictures for the materials list"}').left, 'the pictures for the materials list.'); assert(!RC.parse('{"verdict":"UNLOOKED","why":"x","left":"y"}').left);
  console.log('pin tags ok');
})().catch((e) => { console.error(e); process.exit(1); });
