// Spoken pin / unpin in his Telegram chats (owner, 2026-12-03: "I need to verbally be able to
// pin message to chat"). [PIN_MESSAGE] / [PIN_MESSAGE: last] and [UNPIN_MESSAGE] / [UNPIN_MESSAGE: last|all]
// work in every persona's own chat, on the persona's own bot, only on his own words.
// Which message: the one he is replying to (repliedTo in routes/telegram.js writes its
// "telegram message N" into the turn), else the newest message this bot sent him
// (`lastSentId`, in memory: after a restart it says so and asks him to reply to it).
// "Make a list and pin it" (owner, 2026-12-29) means the message being written right now: [PIN_MESSAGE: this] marks the turn
// (`sink.pinReply`) and sendTurnResult pins the reply once it is out. Without a reply-to, which of the two he means is read by meaning.
// Pins are silent. Server only. node server/scripts/test-pin-tags.js
const NAMES = new Set(['PIN_MESSAGE', 'UNPIN_MESSAGE']);

const PIN_TOOLS = ` - [PIN_MESSAGE] / [UNPIN_MESSAGE] — when Mr. Burrus says "pin that", "pin this message", "pin it to the chat", "unpin that", "unpin everything" (a Telegram chat pin, not a note or reminder; do NOT use it for [REMEMBER]'s "pins"). If he replied to a message it pins THAT one; otherwise your newest message to him ([PIN_MESSAGE: last]). "Make me a list and pin it" = [PIN_MESSAGE: this] in the same reply as the list: that reply is pinned as it goes out. You CAN pin; never tell him to long-press or do it himself. [UNPIN_MESSAGE: all] clears every pin in this chat. Only on his own message; report the receipt, never claim a pin without it.`;

const SYSTEM_TURN = /^\[(SENT ON YOUR OWN|The server restarted)/;
const ownerOnly = (asked) => String(asked || '').trim() && !SYSTEM_TURN.test(String(asked));
// The Telegram id of the message he replied to, if the turn carries one.
const repliedId = (asked) => { const m = String(asked || '').match(/^\[HE IS REPLYING TO [^\n]*?\(telegram message (\d+)\)/); return m ? Number(m[1]) : null; };

let deps = null;
const d = () => deps || { botFor: (id) => require('./telegram').botFor(id), ownerId: () => require('./telegram').OWNER_ID };

const WHICH = `Mr. Burrus told his assistant to pin something in their chat, and did not use Telegram's reply. NEW = he wants the thing he is asking for in this same message pinned ("make a grocery list and pin it to the chat"). EARLIER = he means a message already in the chat ("pin that", "pin this message", "pin it"). Answer exactly one word: NEW or EARLIER.`;
async function tag(name, arg, { asked = '', persona = '', sink = null } = {}) {
  if (!NAMES.has(name)) return `${name}: unknown tag`;
  if (!ownerOnly(asked)) return `${name} refused: only Mr. Burrus's own words pin or unpin. Nothing changed.`;
  const bot = d().botFor(persona); const chat = d().ownerId();
  if (!bot || !bot.isConfigured() || !chat) return `${name}: no Telegram bot for ${persona || 'this persona'}, so nothing was pinned. Nothing changed.`;
  const what = String(arg || '').trim().toLowerCase();
  try {
    if (name === 'UNPIN_MESSAGE' && /^all\b|^every/.test(what)) {
      await bot.tg('unpinAllChatMessages', { chat_id: chat });
      return '✓ Unpinned every pinned message in this chat.';
    }
    if (name === 'PIN_MESSAGE' && !repliedId(asked)) {
      const IJ = require('./intentJudge');
      const which = await IJ.choose('which message to pin', WHICH, `His message:\n"""${IJ.his(asked).slice(0, 1500)}"""\n\nNEW or EARLIER?`, ['NEW', 'EARLIER'], { fallback: /^this\b/.test(what) ? 'NEW' : 'EARLIER' });
      if (which === 'NEW') {
        if (!sink || !sink.turn) return `${name}: not pinned. On a live call there is no message to pin; tell him you'll pin it when he asks for it in the chat. Nothing changed.`;
        sink.pinReply = true;
        return '✓ The reply you are writing now gets pinned the moment it goes out. Put the whole thing he asked for in it, and say it is pinned.';
      }
    }
    const id = repliedId(asked) || (bot.lastSentId && bot.lastSentId());
    if (!id) return `${name}: I can't tell which message he means (nothing was sent since the server restarted). Ask him to reply to the message he wants ${name === 'PIN_MESSAGE' ? 'pinned' : 'unpinned'}. Nothing changed.`;
    if (name === 'PIN_MESSAGE') await bot.pinChatMessage(chat, id);
    else await bot.unpinChatMessage(chat, id);
    return `✓ ${name === 'PIN_MESSAGE' ? 'Pinned' : 'Unpinned'} ${repliedId(asked) ? 'the message he replied to' : 'my last message'} (silently).`;
  } catch (e) {
    console.error(`pin failed: ${name}: ${e.message}`);
    return `${name} failed: ${e.message}. Nothing changed.`;
  }
}

module.exports = { NAMES, PIN_TOOLS, tag, repliedId, _setDeps: (x) => { deps = x; } };
