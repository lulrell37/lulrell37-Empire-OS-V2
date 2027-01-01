// node server/scripts/test-ara-backup-voice.js — A.R.A. on Telegram gets the same stock backup voice as every other persona when
// ElevenLabs fails (owner, 2027-01-01), and nobody else's voice changed. The real telegram.js, voiceAll.js, personaVoice.js and ffmpeg
// run; only the three web addresses (Telegram, ElevenLabs, OpenAI) are stood in for.
process.env.TELEGRAM_BOT_TOKEN = 'T-ara';
process.env.TELEGRAM_BOT_TOKEN_JARVIS = 'T-jarvis';
process.env.TELEGRAM_BOT_TOKEN_HAVEN = 'T-haven';
process.env.TELEGRAM_OWNER_ID = '42';
process.env.ELEVENLABS_API_KEY = 'el';
process.env.OPENAI_API_KEY = 'oa';
process.env.ARA_REWORD = 'off';
delete process.env.PERSONA_VOICE_ALL; delete process.env.PERSONA_VOICE_TIMEOUT_MS;
const assert = require('assert');
const path = require('path');
const { execFileSync } = require('child_process');
const root = path.join(__dirname, '..');
const stub = (rel, exports) => { const f = require.resolve(path.join(root, rel)); require.cache[f] = { id: f, filename: f, loaded: true, exports }; };

let elevenOut = false, scene = null;
stub('db.js', { query: async () => ({ rows: [] }) });
stub('memory.js', { memRemember: () => {} });
stub('sentinel.js', { status: async () => (elevenOut ? [{ key: 'elevenlabs', msg: 'out of characters (1 of 1 used)' }] : []) });
stub('araScene.js', { active: async () => scene });
stub('recall.js', { recall: async () => ({}), recallBlock: () => '' });
const store = require('../syncStore'); store.getSetting = async (k, d) => (k === 'ara_voice' ? 'grok' : d); store.setSetting = async () => {};
require('../switches')._setDeps({ getSetting: async (k, d) => d, setSetting: async () => {} });
// Her old Grok voice: any use of it is a failure.
const ARA = require('../araVoice'); let grok = 0; ARA.synthesizeAraVoice = async () => { grok++; return Buffer.from('grok'); };
const llm = require('../llm'); llm.chatAs = async () => "Haven says the recall on the spinach is real, check the fridge tonight.";

// A real spoken-length MP3, so the real ffmpeg makes a real voice note out of it.
const mp3 = execFileSync(require('ffmpeg-static'), ['-hide_banner', '-loglevel', 'error', '-f', 'lavfi', '-i', 'sine=frequency=300:duration=2', '-f', 'mp3', 'pipe:1'], { maxBuffer: 1e8 });
const tg = [], tts = [];
let eleven = 'fail', openai = 'ok';
const J = (o) => ({ ok: true, status: 200, json: async () => o, text: async () => JSON.stringify(o) });
const no = (status, t) => ({ ok: false, status, text: async () => t, json: async () => ({}) });
const sound = () => ({ ok: true, status: 200, arrayBuffer: async () => mp3.buffer.slice(mp3.byteOffset, mp3.byteOffset + mp3.length) });
global.fetch = async (url, init = {}) => {
  url = String(url);
  if (/api\.telegram\.org/.test(url)) {
    const m = /bot(T-[a-z]+)\/(\w+)/.exec(url); let voice = null, text = '';
    if (init.body && typeof init.body.get === 'function') { const f = init.body.get('voice'); if (f) voice = Buffer.from(await f.arrayBuffer()); } else if (init.body) text = JSON.parse(init.body).text;
    tg.push({ bot: m[1].slice(2), method: m[2], voice, text });
    return J({ ok: true, result: { message_id: tg.length } });
  }
  if (/api\.elevenlabs\.io/.test(url)) { tts.push({ who: 'eleven' }); if (eleven === 'hang') return new Promise((_, rej) => init.signal.addEventListener('abort', () => rej(init.signal.reason))); return eleven === 'ok' ? sound() : no(401, '{"detail":{"code":"quota_exceeded","message":"You have 0 credits remaining"}}'); }
  if (/api\.openai\.com\/v1\/audio\/speech/.test(url)) { const b = JSON.parse(init.body); tts.push({ who: 'openai', voice: b.voice, input: b.input, model: b.model }); return openai === 'ok' ? sound() : no(429, 'insufficient_quota'); }
  throw new Error(`unexpected address ${url}`);
};
const log = []; console.error = (...a) => log.push(a.join(' ')); console.warn = (...a) => log.push(a.join(' '));

const P = require('../personaVoice'), VA = require('../voiceAll'), telegram = require('../telegram'), alerts = require('../talonAlerts');
const loud = require('../loud'); const told = []; loud.tellAra = async (k, t) => { told.push([k, t]); return 'telegram'; };
const reset = () => { tg.length = tts.length = told.length = log.length = 0; VA.reset(); eleven = 'fail'; openai = 'ok'; elevenOut = false; scene = null; };
const kinds = () => tg.filter((c) => /^send/.test(c.method)).map((c) => (c.method === 'sendVoice' ? 'V' : 'T')).join('');
const stock = () => tts.filter((x) => x.who === 'openai');
const isOgg = (b) => Buffer.isBuffer(b) && b.slice(0, 4).toString() === 'OggS' && b.length > 1000;

(async () => {
  // 1. His exact case: ElevenLabs refuses, and a real voice note in the stock voice still goes out on her bot, then the text.
  reset();
  const { sendTurnResult } = require('../routes/telegram');
  const bot = telegram.botFor('ara');
  await sendTurnResult('ara', bot, '42', { text: 'Your 3 PM moved to 4, Mr. Burrus. ❤️', media: [], confirms: [] }, 'what about my 3pm?', (t, o) => bot.sendMessage('42', t, { log: false, ...o }));
  assert.strictEqual(kinds(), 'VT', 'voice note, then the text');
  assert.ok(tts.some((x) => x.who === 'eleven'), 'her own voice was tried first');
  assert.ok(isOgg(tg.find((c) => c.method === 'sendVoice').voice), 'a real OGG voice note reached Telegram');
  assert.deepStrictEqual(stock().map((x) => x.voice), ['shimmer'], "the stock voice already set for her");
  assert.ok(/3 PM moved to 4/.test(stock()[0].input) && !/❤/.test(stock()[0].input), 'her words, no emoji read out');
  assert.ok(!tg.some((c) => /🔇/.test(c.text || '')), 'no "voice note didn\'t go through" line');
  assert.strictEqual(told.length, 0, "no alarm: she has a voice");

  // 2. Every other way she speaks on Telegram: a card read out, a scene, something passed to her, the group (told ElevenLabs is out), her own long message.
  const good = async (label, f) => { const r = await f(); assert.ok(r && isOgg(r.ogg) && r.fallback, label); assert.ok(/quota_exceeded|skipped/.test(r.error), `${label}: still says why it wasn't her own voice`); };
  reset(); await good('scripted', () => P.voiceNote('ara', 'Send the email to Dion?', { scripted: true }));
  reset(); scene = { what: 'x' }; await good('scene', () => P.voiceNote('ara', 'See what!?', { ownTurn: true })); assert.strictEqual(stock()[0].input, 'See what!?');
  reset(); await good('group', () => P.voiceNote('ara', 'Atlas, the numbers by noon.', { noEleven: true })); assert.ok(!tts.some((x) => x.who === 'eleven'));
  reset(); await alerts.sendFromAra(`🩺 **H.A.V.E.N. → A.R.A.** ${'The spinach recall touches the store he shops at. '.repeat(12)}`); assert.strictEqual(kinds(), 'VT', 'a pass-off'); assert.match(stock()[0].input, /Haven says/);
  reset(); const longText = 'Here is where the two projects stand tonight and what is next. '.repeat(10);
  await bot.sendMessage('42', longText); assert.strictEqual(kinds(), 'VT', 'a long message of her own');
  reset(); elevenOut = true; await bot.sendMessage('42', longText); assert.strictEqual(kinds(), 'VT', 'also while ElevenLabs is already reported empty');
  reset(); await good('long', () => P.voiceNote('ara', 'This is one sentence of her summary. '.repeat(300), { scripted: true })); assert.ok(stock().length === 3 && stock().every((x) => x.input.length <= 3800), 'long text in pieces, nothing cut');
  reset(); await good('cues', () => P.voiceNote('ara', '[husky] Good morning. *laughs* Coffee first.', { scripted: true })); assert.ok(!/husky|laughs|\[|\*/.test(stock()[0].input), 'no cue is read out');

  // 3. What must not change: her own voice whenever it works; short alerts stay text; voice off stays off.
  reset(); eleven = 'ok'; const own = await P.voiceNote('ara', 'Good morning.', { scripted: true }); assert.ok(isOgg(own.ogg) && !own.fallback && !stock().length, 'her own voice when it works, no stock voice');
  reset(); await bot.sendMessage('42', '⏰ Call mom'); assert.strictEqual(kinds(), 'T', 'a short notification is still text');
  reset(); await bot.sendMessage('42', longText, { alert: true }); assert.strictEqual(kinds(), 'T', 'an alert is still text');
  reset(); process.env.PERSONA_VOICE_ALL = 'off'; await bot.sendMessage('42', longText); assert.strictEqual(kinds(), 'T'); delete process.env.PERSONA_VOICE_ALL;

  // 4. Nobody else changed: same stock voices, and their own messages are still text while ElevenLabs is reported empty.
  for (const [id, v] of Object.entries({ jarvis: 'onyx', selene: 'nova', stephanie: 'coral', haven: 'sage', aisha: 'fable', rogue: 'coral', talon: 'ash', atlas: 'sage', scout: 'nova', wire: 'shimmer', sage: 'sage', woke: 'echo' })) {
    reset(); const r = await P.voiceNote(id, 'Good morning, sir.'); assert.ok(isOgg(r.ogg) && r.fallback, id); assert.deepStrictEqual(stock().map((x) => x.voice), [v], id);
  }
  reset(); elevenOut = true; await telegram.botFor('haven').sendMessage('42', 'How many hours did you sleep last night?'); assert.strictEqual(kinds(), 'T');
  reset(); openai = 'fail'; assert.strictEqual((await P.voiceNote('jarvis', 'Good morning, sir.')).ogg, null); assert.strictEqual(told.length, 0);
  assert.ok(VA.limitFor('hi', 'jarvis') === VA.WORST_CHUNK_MS + 10e3, "the others' time limit is the same");
  assert.ok(VA.limitFor('hi', 'ara') >= VA.WORST_CHUNK_MS + 60e3, 'room for her backup after ElevenLabs hangs');

  // 5. Both voices down: text with the reason, and he's told. Never silent, never Grok.
  reset(); openai = 'fail'; await bot.sendMessage('42', longText);
  assert.strictEqual(kinds(), 'T'); assert.match(tg.find((c) => c.method === 'sendMessage').text, /🔇 voice note didn't go through — elevenlabs 401/);
  assert.strictEqual(told.length, 1); assert.match(told[0][1], /no voice right now.*quota_exceeded.*openai tts 429/);
  assert.ok(log.some((l) => /^ara fallback voice failed: openai tts 429/.test(l)), 'logged for the sentinel');
  reset(); delete process.env.OPENAI_API_KEY; assert.strictEqual((await P.voiceNote('ara', 'Hi.', { scripted: true })).ogg, null); assert.match(told[0][1], /OPENAI_API_KEY not set/); process.env.OPENAI_API_KEY = 'oa';
  reset(); assert.strictEqual((await P.voiceNote('ara', ' ❤️ ')).ogg, null); assert.ok(!tts.length && !told.length, 'nothing to say = nothing tried, no alarm');
  assert.strictEqual(grok, 0, 'her Grok voice was never used');

  // 5b. ElevenLabs hangs instead of refusing (the clock runs 200x faster): her own job report still comes with ONE voice note, before its
  // text, and so does a plain message of hers. And a voice that comes back after the limit is dropped, never sent on top.
  const W = require('../workers'), realSet = global.setTimeout, realAbort = AbortSignal.timeout;
  AbortSignal.timeout = (ms) => { const c = new AbortController(); realSet(() => c.abort(new Error('The operation was aborted due to timeout')), ms / 200); return c.signal; };
  global.setTimeout = (f, ms, ...a) => realSet(f, ms > 2000 ? ms / 200 : ms, ...a);
  const report = `DONE\n${'I fixed the calendar page and checked every link on it. '.repeat(12)}`;
  const job = { id: '9', owner: 'ara', title: 'Calendar page', kind: 'code', status: 'done', spoken: "I've finished the calendar page." };
  reset(); eleven = 'hang'; await W._voiceThenText(job, report); await new Promise((r) => realSet(r, 700));
  assert.strictEqual(kinds(), 'VT', 'a hang: one voice note, then her report'); assert.deepStrictEqual(stock().map((x) => x.voice), ['shimmer']);
  reset(); eleven = 'hang'; await bot.sendMessage('42', longText); assert.strictEqual(kinds(), 'VT', 'a hang: her own message');
  // A job of hers that isn't finished, with ElevenLabs down: the backup voice says NOT ready too, and never "push it" (unfinished.js).
  const open = { ...job, status: 'needs_you', partial: true, pushed: 'pushed `x`', result: 'PARTLY DONE\nReady to push.\nASKED AND DONE:\n- The links — NOT DONE (no time)' }; delete open.spoken;
  reset(); await W._voiceThenText({ ...open, spoken: W.spokenReport(open) }, `NOT ready — "${open.title}"`); assert.strictEqual(kinds(), 'VT', 'an unfinished job of hers');
  assert.match(stock()[0].input, /is not ready\. Still broken: The links/); assert.ok(!/say push|ready to push\.?$/i.test(stock()[0].input.replace(/not ready to push/gi, '')), stock()[0].input);
  const limitFor = VA.limitFor; VA.limitFor = () => 4000; // 20 ms here: the limit passes first
  reset(); eleven = 'hang'; await W._voiceThenText({ ...job }, 'DONE, short report.'); await new Promise((r) => realSet(r, 700));
  assert.strictEqual((kinds().match(/V/g) || []).length <= 1, true); assert.ok(!/TV/.test(kinds()), `no voice note after its text: ${kinds()}`);
  VA.limitFor = limitFor; global.setTimeout = realSet; AbortSignal.timeout = realAbort;

  // 6. The old saved rule that said the opposite is out of every prompt; other lines about her voice stay.
  const O = require('../ownerProfile');
  const old = "- [jarvis] A.R.A.'s backup voice when ElevenLabs fails must be a regular Android voice only (no OpenAI voice, no Grok voice) — he rejected the OpenAI fallback (2026-11-30)";
  const keep = '- [jarvis] A.R.A. never whispers in a voice note (2026-11-26)';
  const lines = O.linesFor(`${old}\n${keep}`, 'jarvis'); assert.ok(!/Android voice only/.test(lines) && /never whispers/.test(lines));
  assert.ok(!/Android voice only/.test(O.normalize('', `${old}\n${keep}`)) && /never whispers/.test(O.normalize('', `${old}\n${keep}`)));
  console.log('ara backup voice: all passed');
  process.exit(0);
})().catch((e) => { process.stderr.write(`${e.stack}\n${log.slice(-8).join('\n')}\n`); process.exit(1); });
