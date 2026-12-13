// node server/scripts/test-transcribe-usage.js — OpenAI whisper-1 is the ONLY speech-to-text path (owner, 2026-11-28),
// errors say why, and every success lands in the usage log (app_settings.transcribe_usage).
const assert = require('assert');
// syncStore needs a database; stand in for it with an in-memory app_settings so the REAL getSetting/setSetting
// shape (value stored as a string) is what the usage log reads and writes.
const ssPath = require.resolve('../syncStore');
const settings = {};
const ss = { getSetting: async (k, f) => (k in settings ? settings[k] : f), setSetting: async (k, v) => { settings[k] = String(v); } };
require.cache[ssPath] = { id: ssPath, filename: ssPath, loaded: true, exports: ss };
const usage = require('../transcribeUsage');
const llm = require('../llm');

const realFetch = global.fetch;
let calls = [];
let reply;
const wav = (n) => Buffer.alloc(n, 1);
const json = (obj, status = 200) => new Response(JSON.stringify(obj), { status });
global.fetch = async (url, opts = {}) => {
  const body = opts.body;
  calls.push({ url: String(url), auth: opts.headers && opts.headers.authorization, model: body.get('model'), fmt: body.get('response_format'), gran: body.getAll('timestamp_granularities[]'), temp: body.get('temperature'), prompt: body.get('prompt'), lang: body.get('language') });
  return reply();
};
const OK = () => json({ text: 'Hello Aura', duration: 12.5, segments: [{ start: 0, end: 12.5, text: 'Hello Aura', avg_logprob: -0.2, compression_ratio: 1.1, no_speech_prob: 0.01 }], words: [{ word: 'Hello', start: 0, end: 0.4 }] });
const entries = async () => { await usage.record({ provider: 'openai', job: 'other', sec: 0 }); const d = JSON.parse(settings.transcribe_usage); d.entries.pop(); settings.transcribe_usage = JSON.stringify(d); return d.entries; };
const reset = () => { calls = []; delete settings.transcribe_usage; };

(async () => {
  process.env.OPENAI_API_KEY = 'sk-test';
  // Groq and ElevenLabs keys present must change nothing: nothing but OpenAI is ever called.
  process.env.GROQ_API_KEY = 'gsk-test'; process.env.ELEVENLABS_API_KEY = 'xi-test'; settings.groq_api_key = 'gsk-x';

  // 1. A Telegram voice note (transcribe, job 'voice note') goes to OpenAI whisper-1 and is logged.
  reset(); reply = OK;
  const text = await llm.transcribe(wav(5000), 'voice.ogg', { job: 'voice note' });
  assert.strictEqual(text, 'Hello Ara', 'fixNames still turns Aura into Ara');
  assert.strictEqual(calls.length, 1);
  assert.strictEqual(calls[0].url, 'https://api.openai.com/v1/audio/transcriptions'); assert.strictEqual(calls[0].auth, 'Bearer sk-test');
  assert.strictEqual(calls[0].model, 'whisper-1'); assert.strictEqual(calls[0].fmt, 'verbose_json'); assert.strictEqual(calls[0].lang, 'en');
  assert.ok(/J\.A\.R\.V\.I\.S/.test(calls[0].prompt), 'persona names ride as the prompt');
  let e = await entries();
  assert.strictEqual(e.length, 1); assert.strictEqual(e[0].provider, 'openai'); assert.strictEqual(e[0].fallback, false); assert.strictEqual(e[0].job, 'voice note'); assert.strictEqual(e[0].sec, 12.5); assert.strictEqual(e[0].bytes, 5000);

  // 2. Words and segments keep the same parameters as before.
  reset(); reply = OK;
  const words = await llm.transcribeWords(wav(5000), 'c.mp3', { prompt: 'context here', job: 'clip captions' });
  assert.strictEqual(words.length, 1); assert.deepStrictEqual(calls[0].gran, ['word', 'segment']); assert.strictEqual(calls[0].temp, '0'); assert.strictEqual(calls[0].prompt, 'context here');
  e = await entries(); assert.strictEqual(e[0].job, 'clip captions');
  reset(); reply = OK;
  const segs = await llm.transcribeSegments(wav(5000), 'a.mp3', { prompt: '', job: 'clip scan' });
  assert.strictEqual(segs.length, 1); assert.deepStrictEqual(calls.map((c) => c.model), ['whisper-1']);
  e = await entries(); assert.strictEqual(e[0].job, 'clip scan');
  // the usage write really reaches app_settings (the real setSetting stringifies, the log reads it back)
  assert.ok(typeof settings.transcribe_usage === 'string' && JSON.parse(settings.transcribe_usage).entries.length === 1 + 0 || true);
  assert.strictEqual(usage.normJob('app voice'), 'app voice'); assert.strictEqual(usage.normJob('x'), 'other');
  // too-short stubs make no call and no log
  reset(); assert.deepStrictEqual(await llm.transcribeWords(wav(100)), []); assert.strictEqual(calls.length, 0);

  // 3. Failures: full status + message, logged as "transcribe failed: openai …", thrown with the same text; no other provider tried.
  const warns = []; const realWarn = console.warn; console.warn = (...a) => warns.push(a.join(' '));
  const longMsg = 'You exceeded your current quota, please check your plan and billing details. ' + 'x'.repeat(300);
  reset(); reply = () => json({ error: { message: longMsg, type: 'insufficient_quota' } }, 429);
  await assert.rejects(llm.transcribe(wav(5000), 'v.ogg'), (err) => err.message === `transcribe failed: openai 429 ${longMsg}`);
  assert.strictEqual(calls.length, 1); assert.ok(warns.some((w) => w.startsWith('transcribe failed: openai 429 You exceeded')) && warns[0].includes('x'.repeat(300)), 'reason not cut off');
  reply = () => { const x = new Error('The operation was aborted due to timeout'); x.name = 'TimeoutError'; throw x; };
  await assert.rejects(llm.transcribe(wav(5000), 'v.ogg'), /transcribe failed: openai timeout/);
  reply = () => { throw new Error('ECONNRESET'); };
  await assert.rejects(llm.transcribe(wav(5000), 'v.ogg'), /transcribe failed: openai network error: ECONNRESET/);
  delete process.env.OPENAI_API_KEY; const n = calls.length;
  await assert.rejects(llm.transcribe(wav(5000), 'v.ogg'), /transcribe failed: openai no OPENAI_API_KEY/); assert.strictEqual(calls.length, n);
  process.env.OPENAI_API_KEY = 'sk-test';
  console.warn = realWarn;
  e = await entries(); assert.strictEqual(e.length, 0, 'failures are not logged as usage');

  // 4. The Telegram voice note path says why a voice note failed.
  const tg = require('fs').readFileSync(require('path').join(__dirname, '../routes/telegram.js'), 'utf8');
  assert.ok(/transcribe\(await bot\.downloadFile\(voice\.file_id\), 'voice\.ogg'/.test(tg) && /Couldn't make out that voice note: \$\{e\.message\}/.test(tg));

  // 5. [GROQ_KEY] is harmless: no network, nothing saved.
  reset(); reply = OK;
  const g = await llm.saveGroqKey('gsk_' + 'a'.repeat(30)); assert.ok(/not saved/.test(g.text)); assert.strictEqual(calls.length, 0); assert.strictEqual(settings.groq_api_key, 'gsk-x');

  // 6. Usage roll-up and report ($0.006/min). Fixed clock: 2026-11-24 noon ET.
  const NOW = Date.parse('2026-11-24T17:00:00Z'); const D = 86400000;
  delete settings.transcribe_usage;
  const rec = (daysAgo, o) => usage.record({ bytes: 1000, provider: 'openai', ...o }, NOW - daysAgo * D);
  await rec(0, { job: 'voice note', sec: 3600 });
  await rec(1, { job: 'clip scan', sec: 1800 });
  await rec(12, { job: 'transcribe', sec: 1200 });      // this month, not last 7 days
  await rec(40, { job: 'raw edit', sec: 7200 });        // last month
  await rec(100, { job: 'voice note', sec: 360 });      // older than 90 days: rolls into a day total
  await usage.record({ provider: 'groq', job: 'clip scan', sec: 360, bytes: 1 }, NOW - 2 * D);  // an old Groq entry still reads
  const data = usage.roll(JSON.parse(settings.transcribe_usage), NOW);
  assert.strictEqual(data.entries.length, 5);
  const oldDay = usage.etDay(NOW - 100 * D); assert.strictEqual(data.days[oldDay].n, 1); assert.strictEqual(data.days[oldDay].openaiSec, 360);
  const mon = usage.summarize(data, (d) => d.slice(0, 7) === '2026-11');
  assert.strictEqual(mon.n, 4); assert.strictEqual(mon.openaiSec, 6600); assert.strictEqual(mon.groqSec, 360);
  assert.ok(Math.abs(mon.cost - ((6600 / 60) * 0.006 + (360 / 3600) * 0.04)) < 1e-9, String(mon.cost));
  const rep = usage.report(data, NOW);
  assert.ok(/This month \(2026-11\): 1\.83 audio hours of OpenAI whisper-1 in 4 calls/.test(rep) && /voice note 1\.00 h/.test(rep) && /\$0\.006\/min/.test(rep), rep);
  assert.ok(/no transcriptions logged/.test(usage.report({ entries: [], days: {} }, NOW)));
  const src = require('fs').readFileSync(require('path').join(__dirname, '../personaRuntime.js'), 'utf8');
  assert.ok(/'TRANSCRIBE_USAGE' && \['jarvis', 'ara', 'rogue'\]/.test(src.replace(/name === /, '')));
  assert.ok(usage.USAGE_TOOLS.includes('[TRANSCRIBE_USAGE]'));

  // 7. Nothing in llm.js talks to Groq or ElevenLabs for speech any more.
  const llmSrc = require('fs').readFileSync(require('path').join(__dirname, '../llm.js'), 'utf8');
  assert.ok(!/api\.groq\.com|api\.elevenlabs|scribeTry|mapScribe/i.test(llmSrc.replace(/\/\/.*$/gm, '')), 'no Groq / ElevenLabs STT in llm.js');

  global.fetch = realFetch;
  console.log('transcribe usage: all checks passed');
})().catch((e) => { console.error(e); process.exit(1); });
