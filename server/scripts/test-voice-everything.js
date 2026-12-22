// node server/scripts/test-voice-everything.js — every message a persona bot sends him comes with a
// voice note (server/voiceAll.js, called from sendMessage in server/telegram.js). Owner, 2026-12-07:
// "everything that a persona sends needs to have speech with it." No network: Telegram's API and the
// voice engine are stubbed.
process.env.TELEGRAM_BOT_TOKEN = 'T-ara';
process.env.TELEGRAM_BOT_TOKEN_HAVEN = 'T-haven';
process.env.TELEGRAM_BOT_TOKEN_STEPHANIE = 'T-stephanie';
process.env.TELEGRAM_BOT_TOKEN_SELENE = 'T-selene';
process.env.TELEGRAM_OWNER_ID = '42';
delete process.env.PERSONA_VOICE_ALL;
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const root = path.join(__dirname, '..');

// ---- stubs ----
const calls = [];                      // { bot, method, text? } in order
const voiceReq = [];                   // { persona, text, opts }
let voiceMode = 'ok';                  // ok | fail | hang
let elevenOut = false;
let switchVal = 'on';
const stub = (rel, exports) => { const f = require.resolve(path.join(root, rel)); require.cache[f] = { id: f, filename: f, loaded: true, exports }; };
stub('db.js', { query: async () => { throw new Error('no db in test'); } });
stub('memory.js', { memRemember: () => {} });
stub('sentinel.js', { status: async () => (elevenOut ? [{ key: 'elevenlabs', msg: 'out of characters (1 of 1 used)' }] : []) });
stub('personaVoice.js', {
  voiceNote: async (persona, text, opts) => {
    voiceReq.push({ persona, text, opts });
    if (voiceMode === 'hang') return new Promise(() => {});
    if (voiceMode === 'fail') { require('../voiceAll').markFailed(persona); return { ogg: null, error: 'ElevenLabs 401' }; }
    return { ogg: Buffer.from('ogg') };
  },
});
const switches = require('../switches');
switches._setDeps({ getSetting: async (k, def) => (k === 'switch_voice_all' ? switchVal : def), setSetting: async () => {} });
global.fetch = async (url, init = {}) => {
  const m = /bot(T-[a-z]+)\/(\w+)/.exec(String(url));
  let body = {};
  try { body = typeof init.body === 'string' ? JSON.parse(init.body) : {}; } catch {}
  calls.push({ bot: m[1].slice(2), method: m[2], text: body.text });
  return { ok: true, status: 200, json: async () => ({ ok: true, result: { message_id: calls.length } }) };
};
process.env.PERSONA_VOICE_TIMEOUT_MS = '150';

const telegram = require('../telegram');
const VA = require('../voiceAll');
const loud = require('../loud');
const kinds = (since = 0) => calls.slice(since).map((c) => c.method === 'sendVoice' ? 'V' : c.method === 'sendMessage' ? 'T' : c.method);
const reset = () => { calls.length = 0; voiceReq.length = 0; VA.reset(); voiceMode = 'ok'; elevenOut = false; switchVal = 'on'; };
const send = (bot, text, o = {}) => telegram.botFor(bot).sendMessage('42', text, { log: false, ...o });

(async () => {
  // 1. Senders that used to be text only now come with voice first, in that bot's own voice.
  for (const [bot, text] of [
    ['haven', 'Good morning. How many hours did you sleep, and what is your energy 1-10?'],
    ['stephanie', 'Quick set: 1) 8 x 47 2) 23 x 12 3) 9 x 36 4) 7 x 54 5) 12 x 18'],
    ['ara', '🎬 **R.O.G.U.E. → A.R.A.**\nClip scan done: 3 clips, best is 0:42-1:10.\n' + 'Clip one is the best laugh of the stream and lands in the first second. '.repeat(6)],
    ['selene', 'The cover is ready for the Monday reel.'],
  ]) {
    reset(); await send(bot, text);
    assert.deepStrictEqual(kinds(), ['V', 'T'], `${bot}: voice then text (${text.slice(0, 20)})`);
    assert.strictEqual(calls[0].bot, bot, `${bot}'s own bot sends the voice`);
    assert.strictEqual(voiceReq[0].persona, bot, 'voiced as that persona');
  }
  // 1b. Short notifications from A.R.A.'s bot are text only again (build list, 2026-12-11/12).
  for (const text of ['🛒 New Printify order from Jane. Total $27.00.', '🛍 Shopify order #1042 paid, $54.']) {
    reset(); await send('ara', text, { log: undefined });
    assert.deepStrictEqual(kinds(), ['T'], `short notification is text only: ${text}`);
    assert.strictEqual(voiceReq.length, 0);
  }

  // 2. Spoken form is clean: no URL, path, command tag, emoji; names spoken; relays flagged for A.R.A.
  reset();
  await send('ara', '📝 **R.O.G.U.E. → A.R.A.** Saved https://docs.google.com/x/abc [SAVE_NOTE: a | b] to server/index.js, see J.A.R.V.I.S. #123', { report: true });
  const said = voiceReq[0].text;
  assert.ok(!/https?:|\[SAVE_NOTE|server\/|📝|#123|\*\*/.test(said), said);
  assert.ok(/Jarvis/.test(said) && /Rogue to Ar-rah/.test(said), said);
  assert.strictEqual(voiceReq[0].opts.relay, true, "A.R.A. catches him up on a teammate's message");
  reset(); await send('ara', 'Your 3 PM meeting moved to 4.', { asked: true });
  assert.strictEqual(voiceReq[0].opts.relay, false, 'her own words are not a relay');
  // long text is capped, with a pointer, never cut mid-word
  reset(); await send('haven', 'Sentence number one is here. '.repeat(400));
  assert.ok(voiceReq[0].text.length < 3700 && /The rest is in the written message\.$/.test(voiceReq[0].text));
  // an explicit spoken line replaces a long body (transcripts)
  reset(); await send('ara', 'x '.repeat(5000), { spoken: 'The transcript is ready.' });
  assert.strictEqual(voiceReq[0].text, 'The transcript is ready.');

  // text with comparison signs keeps its words
  reset(); await send('haven', 'Energy was 5 < 6 today and sleep 7 > 6 hours, good.');
  assert.match(voiceReq[0].text, /Energy was 5 < 6 today and sleep 7 6 hours/);

  // 3. Never twice.
  reset(); await Promise.all([send('haven', 'Two messages at once, first.'), send('haven', 'Two messages at once, second.')]);
  assert.strictEqual(calls.filter((c) => c.method === 'sendVoice').length, 1, 'concurrent sends are voiced once');
  reset(); await telegram.botFor('ara').sendVoice('42', Buffer.from('o')); await send('ara', 'Reply text that was already voiced.');
  assert.deepStrictEqual(kinds(), ['V', 'T'], 'text after a voice note is not voiced again');
  assert.strictEqual(voiceReq.length, 0);
  reset(); await send('haven', 'First message.'); await send('haven', 'Second message right after.');
  assert.deepStrictEqual(kinds(), ['V', 'T', 'T'], 'one voice covers the pair; a follow-up text within a minute is not voiced');
  // a failed voice's own note and the turn's 🔇 line never retry
  reset(); await send('ara', `Reply\n\n🔇 voice note didn't go through — boom`);
  assert.deepStrictEqual(kinds(), ['T']);
  // real already-voiced paths use sendVoice then sendMessage: simulate workers / alerts / brief

  // 4. Stays silent: Confirm cards, plain echoes, media failures with voice:false, boards (direct tg, edits), media sends.
  reset(); await send('ara', 'Send the email?\n\nTo: x', { reply_markup: { inline_keyboard: [[{ text: 'ok', callback_data: 'ok:1' }]] } });
  assert.deepStrictEqual(kinds(), ['T'], 'Confirm cards stay silent (own read-out)');
  reset(); await send('ara', '🎙 what he said', { plain: true }); assert.deepStrictEqual(kinds(), ['T'], 'transcript echo of his own words');
  reset(); await send('ara', 'group line', { voice: false }); assert.deepStrictEqual(kinds(), ['T'], 'voice:false opt-out (group chat has its own voices)');
  reset(); await send('ara', '👍'); assert.deepStrictEqual(kinds(), ['T'], 'nothing a voice could say');
  reset(); await telegram.botFor('ara').tg('sendMessage', { chat_id: '42', text: 'Worker 1/5 board' }); await telegram.botFor('ara').editMessageText('42', 5, 'Worker 1/5 board 50%');
  assert.deepStrictEqual(kinds(), ['T', 'editMessageText'], 'boards go direct and are edited in place: no voice');
  reset(); await telegram.botFor('ara').sendFile('42', 'photo', Buffer.from('p'), { log: false }).catch(() => {});
  assert.ok(!kinds().includes('V'), 'media sends are not voiced');

  // 5. Voice failure / hang: the text still goes, on time, with a one-line note; a sentinel-visible log line.
  const errs = []; const ce = console.error; console.error = (...a) => { errs.push(a.join(' ')); };
  reset(); voiceMode = 'fail'; await send('haven', 'Evening check-in: protein and water today?');
  assert.deepStrictEqual(kinds(), ['T']);
  assert.match(calls[0].text, /🔇 voice note didn't go through — ElevenLabs 401/);
  assert.ok(errs.some((e) => /persona voice failed: haven: ElevenLabs 401/.test(e)), 'logged for the sentinel');
  await send('haven', 'Second text right after the failure.');
  assert.strictEqual(voiceReq.length, 1, 'no second wait through the same failure');
  reset(); voiceMode = 'hang'; const t0 = Date.now(); await send('stephanie', 'Set of five questions here for you today.');
  assert.ok(Date.now() - t0 < 2000, 'a hanging voice never holds the text past its timeout');
  assert.deepStrictEqual(kinds(), ['T']); assert.match(calls[0].text, /timed out/);
  console.error = ce;

  // 6. Alerts are short notifications: text only, never a voice (build list, 2026-12-11/12).
  reset(); await loud.tellAra('k1', 'worker #3 finished but its report could not be sent'); await VA.idle();
  assert.deepStrictEqual(kinds(), ['T'], 'loud.tellAra: text only');
  assert.match(calls[0].text, /^⚠️ worker #3/);
  assert.strictEqual(voiceReq.length, 0);
  reset(); await telegram.notifyOwner('Sentinel: Google is failing', { voiceAfter: true }); await VA.idle();
  assert.deepStrictEqual(kinds(), ['T'], 'sentinel alert: text only');
  reset(); await telegram.notifyOwner('⏰ Reminder, Mr. Burrus: call mom'); await VA.idle();
  assert.deepStrictEqual(kinds(), ['T'], 'a short reminder: text only');
  reset(); await telegram.notifyOwner('📈 T.A.L.O.N. just opened a trade. ' + 'Why: the 4H trend and the 1H retest agree. '.repeat(12), { alert: true });
  assert.deepStrictEqual(kinds(), ['T'], 'an alert is text only at any length');
  // Longer or asked-for messages from A.R.A. keep their voice.
  reset(); await send('ara', '📰 W.I.R.E. — news brief, Mr. Burrus. ' + 'A long story with every detail worth hearing about today. '.repeat(10), { log: undefined });
  assert.deepStrictEqual(kinds(), ['V', 'T'], 'a long brief keeps its voice');
  reset(); await send('ara', 'Done, it is on the calendar.', { asked: true, log: undefined });
  assert.deepStrictEqual(kinds(), ['V', 'T'], 'something he asked for keeps its voice');

  // 7. Off switches restore text only.
  reset(); switchVal = 'off'; await send('haven', 'Check-in: how did you sleep last night?');
  assert.deepStrictEqual(kinds(), ['T'], 'spoken switch voice_all off');
  reset(); process.env.PERSONA_VOICE_ALL = 'off'; await send('haven', 'Check-in: how did you sleep last night?');
  assert.deepStrictEqual(kinds(), ['T'], 'PERSONA_VOICE_ALL=off'); delete process.env.PERSONA_VOICE_ALL;
  reset(); await send('haven', 'Check-in: how did you sleep last night?'); assert.deepStrictEqual(kinds(), ['V', 'T'], 'back on');
  const sw = require('../switches'); assert.ok(sw.SWITCHES.voice_all, 'voice_all is a named switch'); assert.deepStrictEqual(sw.match('voice notes'), ['voice_all']);
  assert.ok(sw.match('everything').includes('voice_all'), '"turn everything off" covers it too');

  // 8. Every sendMessage in server/ voices by default unless it is on the silent list below.
  const silent = { 'routes/telegram.js': 5 /* private notice, group welcome, 🎙 echo, /talon status, the text copy of a phone call in the game (he heard it there) */, 'routes/game.js': 1 /* the same phone call: his line, and asking for that text copy */, 'groupChat.js': 2 /* has its own voices */, 'liveLogin.js': 1 /* a one-time sign-in link can't be read aloud */ };
  const bad = [];
  const walk = (d) => fs.readdirSync(d, { withFileTypes: true }).flatMap((e) => e.isDirectory() ? (['scripts', 'node_modules', 'site-empire'].includes(e.name) ? [] : walk(path.join(d, e.name))) : e.name.endsWith('.js') ? [path.join(d, e.name)] : []);
  const counts = {};
  for (const f of walk(root)) {
    const rel = path.relative(root, f);
    const src = fs.readFileSync(f, 'utf8');
    const n = (src.match(/voice:\s*false/g) || []).length;
    if (n) counts[rel] = n;
    if (/\.tg\('sendMessage'/.test(src) && !['workers.js', 'personaBoards.js'].includes(rel)) bad.push(`${rel}: direct tg('sendMessage') bypasses the voice layer`);
  }
  for (const [rel, n] of Object.entries(counts)) if (silent[rel] !== n && rel !== 'voiceAll.js' && rel !== 'telegram.js') bad.push(`${rel}: ${n} voice:false (expected ${silent[rel] || 0})`);
  assert.deepStrictEqual(bad, []);

  console.log('voice everything: all checks passed');
})().catch((e) => { console.error(e); process.exit(1); });
