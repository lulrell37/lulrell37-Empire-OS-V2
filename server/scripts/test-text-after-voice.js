// The text must arrive whenever a voice note went out (owner, 2026-12-07: "sometimes text is not
// coming through, just a voice message"). No network: fetch stubbed, waits shortened, db stubbed.
// node server/scripts/test-text-after-voice.js
const assert = require('assert');
process.env.TELEGRAM_BOT_TOKEN = 'test-token';
process.env.TELEGRAM_OWNER_ID = '1';
process.env.DATABASE_URL = process.env.DATABASE_URL || 'postgres://x:x@127.0.0.1:1/x';
const realTimeout = global.setTimeout;
global.setTimeout = (fn, ms, ...a) => realTimeout(fn, Math.min(ms, 3), ...a);
const errs = [];
const origErr = console.error; console.error = (...a) => { errs.push(a.join(' ')); };
const origWarn = console.warn; console.warn = () => {};

const tg = require('../telegram');
const bot = tg.botFor('ara');
const loud = require('../loud');
const told = [];
loud.tellAra = async (key, text) => { told.push({ key, text }); return 'telegram'; };
const db = require('../db');
let logged = 0, logThrows = false;
db.query = async () => { logged++; if (logThrows) throw new Error('db hiccup'); return { rows: [] }; };

const ok = (id = 1) => ({ status: 200, ok: true, json: async () => ({ ok: true, result: { message_id: id } }) });
const bad = (status, description) => ({ status, ok: false, json: async () => ({ ok: false, description }) });
const netErr = (code) => Object.assign(new TypeError('fetch failed'), { cause: Object.assign(new Error(code), { code }) });
let script = [], sent = [];
global.fetch = async (url, init) => {
  const m = String(url).split('/bottest-token/')[1];
  let body = {}; try { body = JSON.parse(init.body); } catch {}
  const next = script.shift();
  if (next instanceof Error) throw next;
  const res = next || ok();
  if (m === 'sendMessage' && res.ok) sent.push(body);
  return res;
};
const reset = (s) => { script = s; sent = []; errs.length = 0; told.length = 0; logged = 0; logThrows = false; };
const voiceFirst = async () => { script = [ok()]; await bot.sendVoice(1, Buffer.from('ogg')); };

(async () => {
  // 1. HTML 400 with unusual wording falls back to plain text, once.
  reset([bad(400, "Bad Request: can't find end of the entity starting at byte offset 5")]);
  await bot.sendMessage(1, 'hello <b>world', { log: false });
  assert.strictEqual(sent.length, 1); assert.strictEqual(sent[0].parse_mode, undefined); assert.ok(/hello/.test(sent[0].text));
  reset([bad(400, 'Bad Request: wholly different wording')]);
  await bot.sendMessage(1, 'hi', { log: false });
  assert.strictEqual(sent.length, 1);

  // 2. logOwn throwing never blocks the text, and it logs after the send.
  reset([]); logThrows = true;
  await bot.sendMessage(1, 'still arrives');
  assert.strictEqual(sent.length, 1);
  assert.ok(errs.some((e) => /history save failed/.test(e)));

  // 3. A connection blip ("fetch failed") is retried; success sends exactly once, history logged once.
  reset([netErr('ECONNREFUSED'), netErr('ENOTFOUND'), ok()]);
  await bot.sendMessage(1, 'retry me');
  assert.strictEqual(sent.length, 1); assert.strictEqual(logged, 1);
  // Ambiguous failure (reset mid-request) and a 504 are sent again for text too.
  reset([netErr('ECONNRESET'), bad(504, 'Gateway Timeout'), ok()]);
  await bot.sendMessage(1, 'again', { log: false });
  assert.strictEqual(sent.length, 1);

  // 4. No duplicate on plain success; chunked long text sends each part once.
  reset([]);
  await bot.sendMessage(1, 'one', { log: false });
  assert.strictEqual(sent.length, 1);
  reset([]);
  await bot.sendMessage(1, ('line of text\n').repeat(700), { log: false });
  assert.ok(sent.length >= 2 && sent.every((b) => b.text.length <= 4096));

  // 5. "message is too long" after HTML escaping: plain fallback, split if still too long.
  reset([bad(400, 'Bad Request: message is too long'), bad(400, 'Bad Request: message is too long'), ok(), ok()]);
  await bot.sendMessage(1, 'x\n'.repeat(500), { log: false });
  assert.strictEqual(sent.length, 2);

  // 6. A 429 waits and retries; a part that fails after an earlier one went does not resend the earlier one.
  reset([bad(429, 'Too Many Requests')]);
  await bot.sendMessage(1, 'rate', { log: false });
  assert.strictEqual(sent.length, 1);
  reset([ok(), netErr('ECONNRESET'), netErr('ECONNRESET'), netErr('ECONNRESET'), netErr('ECONNRESET'), netErr('ECONNRESET'), netErr('ECONNRESET')]);
  await assert.rejects(bot.sendMessage(1, ('abcdefghij\n').repeat(500), { log: false }));
  assert.strictEqual(sent.length, 1);

  // 7. Text that can't be sent right after a voice note is never silent: sentinel line + loud.tellAra, still thrown.
  reset([]); await voiceFirst(); reset([netErr('ECONNRESET'), netErr('ECONNRESET'), netErr('ECONNRESET')]);
  await assert.rejects(bot.sendMessage(1, 'lost?', { log: false }), /telegram sendMessage/);
  assert.ok(errs.some((e) => /ara failed: text after voice:/.test(e)));
  assert.strictEqual(told.length, 1); assert.strictEqual(told[0].key, 'text-after-voice:ara');

  // 8. False positive: a failure with no voice note before it is not labelled "text after voice".
  const other = tg.botFor('stephanie') || tg.botFor('jarvis');
  if (other && other.isConfigured()) {
    reset([bad(403, 'Forbidden: bot was blocked'), bad(403, 'Forbidden: bot was blocked')]);
    await assert.rejects(other.sendMessage(1, 'x', { log: false }));
    assert.ok(!errs.some((e) => /text after voice/.test(e)));
  }
  // A real refusal (403) is final and not retried.
  reset([bad(403, 'Forbidden'), bad(403, 'Forbidden')]);
  await assert.rejects(bot.sendMessage(1, 'x', { log: false }), /Forbidden/);

  // 9. Callers.
  const fs = require('fs'), path = require('path');
  const src = (f) => fs.readFileSync(path.join(__dirname, '..', f), 'utf8');
  // Morning brief: a voice that went out does not count as the brief delivered until the text did.
  assert.ok(!/if \(voiced\) mark\(true\)/.test(src('morningBrief.js')), 'morning brief must not mark delivered on voice alone');
  // The worker report voice-then-text goes through tell(), which throws on failure; tellHim and report catch and tellAra.
  const w = require('../workers');
  assert.ok(typeof w === 'object');
  assert.ok(/workers failed: couldn't report/.test(src('workers.js')));
  // No `.catch(() => {})` directly on a text sendMessage in a voice-then-text caller.
  for (const f of ['talonAlerts.js', 'morningBrief.js', 'seleneTrends.js', 'buildAgent.js']) {
    const lines = src(f).split('\n').filter((l) => /sendMessage\(telegram\.OWNER_ID, (text|ev\.text)/.test(l));
    for (const l of lines) assert.ok(!/catch\(\(\) => \{\}\)/.test(l), `${f} swallows its text send: ${l.trim()}`);
  }
  // deliver() in the Telegram route logs the failure in the sentinel's "<name> failed" shape.
  assert.ok(/failed: send:/.test(src('routes/telegram.js')));

  // 10. Voice+text flow end to end through deliver-style caller: voice ok, text blip, text arrives once.
  reset([]); await voiceFirst(); reset([netErr('ECONNRESET'), ok()]);
  await bot.sendMessage(1, 'after the voice', { log: false });
  assert.strictEqual(sent.length, 1); assert.strictEqual(told.length, 0);

  console.error = origErr; console.warn = origWarn;
  console.log('text-after-voice: all passed');
  process.exit(0);
})().catch((e) => { console.error = origErr; console.error(e); process.exit(1); });
