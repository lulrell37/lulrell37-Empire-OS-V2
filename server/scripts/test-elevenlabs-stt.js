// node server/scripts/test-elevenlabs-stt.js — ElevenLabs Scribe first, Groq then OpenAI behind it; mapping; usage; app mic order.
const assert = require('assert');
const ssPath = require.resolve('../syncStore');
require.cache[ssPath] = { id: ssPath, filename: ssPath, loaded: true, exports: { getSetting: async (_k, f) => f, setSetting: async () => {} } };
const usage = require('../transcribeUsage');
const llm = require('../llm');
let saved = '{}';
usage.setStore({ get: async () => saved, set: async (_k, v) => { saved = v; } });

const json = (o, status = 200, h = {}) => new Response(JSON.stringify(o), { status, headers: h });
let order = []; let eleven; let lastEleven;
const SCRIBE = {
  language_code: 'eng', text: 'Hello Ara. How are you? Fine',
  words: [
    { text: 'Hello', start: 0, end: 0.4, type: 'word' }, { text: ' ', start: 0.4, end: 0.45, type: 'spacing' },
    { text: 'Ara.', start: 0.45, end: 0.9, type: 'word' }, { text: '(laughter)', start: 0.9, end: 1.5, type: 'audio_event' },
    { text: 'How', start: 1.6, end: 1.8, type: 'word' }, { text: 'are', start: 1.8, end: 2, type: 'word' }, { text: 'you?', start: 2, end: 2.3, type: 'word' },
    { text: 'Fine', start: 4, end: 4.4, type: 'word' },
  ],
};
global.fetch = async (url, opts = {}) => {
  const u = String(url);
  if (u.includes('elevenlabs.io')) {
    order.push('elevenlabs');
    lastEleven = { key: opts.headers['xi-api-key'], model: opts.body.get('model_id'), gran: opts.body.get('timestamps_granularity'), lang: opts.body.get('language_code'), file: !!opts.body.get('file') };
    return eleven();
  }
  order.push(u.includes('groq.com') ? 'groq' : 'openai');
  if (u.includes('groq.com')) return json({ text: 'from groq', duration: 5, segments: [{ start: 0, end: 5, text: 'from groq' }], words: [{ word: 'from', start: 0, end: 1 }] });
  return json({ text: 'from openai', duration: 5, segments: [{ start: 0, end: 5, text: 'from openai' }], words: [{ word: 'hi', start: 0, end: 1 }] });
};

(async () => {
  process.env.ELEVENLABS_API_KEY = 'el-test'; process.env.GROQ_API_KEY = 'gsk-test'; process.env.OPENAI_API_KEY = 'sk-test';
  const reset = () => { order = []; saved = '{}'; llm._resetGroqPause(); };
  const settle = () => usage.record({ provider: 'openai', job: 'other', sec: 0 });
  const flush = async () => { await usage.record({ provider: 'openai', job: 'other', sec: 0 }); const d = JSON.parse(saved); d.entries.pop(); saved = JSON.stringify(d); return d.entries; };
  const buf = Buffer.alloc(5000, 1);

  // mapping
  const m = llm.mapScribe(SCRIBE);
  assert.deepStrictEqual(m.words.map((w) => w.word), ['Hello', 'Ara.', 'How', 'are', 'you?', 'Fine'], 'only type word');
  assert.strictEqual(m.segments.length, 3, 'sentence ends and a >1 s gap split segments');
  assert.deepStrictEqual(m.segments.map((s) => s.text), ['Hello Ara.', 'How are you?', 'Fine']);
  assert.ok(m.segments.every((s) => s.avg_logprob === 0 && s.no_speech_prob === 0 && s.compression_ratio === 1));
  assert.strictEqual(m.duration, 4.4);

  // success: first provider, nothing else called, wanted fields sent, usage logged
  await settle(); reset(); eleven = () => json(SCRIBE);
  const w = await llm.transcribeWords(buf, 'c.mp3', { job: 'clip captions' });
  assert.deepStrictEqual(order, ['elevenlabs']);
  assert.deepStrictEqual(lastEleven, { key: 'el-test', model: 'scribe_v1', gran: 'word', lang: null, file: true });
  assert.strictEqual(w.length, 6); assert.ok(w.every((x) => !/laughter/.test(x.word)));
  let e = await flush(); assert.strictEqual(e[0].provider, 'elevenlabs'); assert.strictEqual(e[0].fallback, false); assert.strictEqual(e[0].sec, 4.4); assert.strictEqual(e[0].job, 'clip captions');
  await settle(); reset(); assert.strictEqual(await llm.transcribe(buf, 'v.ogg'), 'Hello Ara. How are you? Fine');
  assert.strictEqual(lastEleven.lang, 'en');
  await settle(); reset(); const segs = await llm.transcribeSegments(buf, 'a.mp3'); assert.strictEqual(segs.length, 3);

  // fallbacks: ElevenLabs then Groq, then OpenAI
  for (const [name, reply, why] of [
    ['429', () => json({}, 429, { 'retry-after': '30' }), 'ElevenLabs 429'],
    ['401', () => json({ detail: 'bad key' }, 401), 'ElevenLabs 401'],
    ['402', () => json({}, 402), 'ElevenLabs 402'],
    ['500', () => json({}, 500), 'ElevenLabs 500'],
    ['timeout', () => { const x = new Error('aborted due to timeout'); x.name = 'TimeoutError'; throw x; }, 'ElevenLabs timeout'],
    ['network', () => { throw new Error('ECONNRESET'); }, 'ElevenLabs error'],
  ]) {
    await settle(); reset(); eleven = reply;
    assert.strictEqual(await llm.transcribe(buf, 'v.ogg'), 'from groq', name);
    assert.deepStrictEqual(order, ['elevenlabs', 'groq'], name);
    e = await flush(); assert.strictEqual(e[0].provider, 'groq'); assert.strictEqual(e[0].fallback, true); assert.ok(e[0].why.startsWith(why), `${name}: ${e[0].why}`);
  }
  // no words when words were asked for
  await settle(); reset(); eleven = () => json({ text: 'spoken', words: [] });
  await llm.transcribeWords(buf, 'c.mp3'); assert.deepStrictEqual(order, ['elevenlabs', 'groq']);
  // ElevenLabs and Groq both down: OpenAI
  await settle(); reset(); eleven = () => json({}, 500); process.env.GROQ_API_KEY = '';
  assert.strictEqual(await llm.transcribe(buf, 'v.ogg'), 'from openai'); assert.deepStrictEqual(order, ['elevenlabs', 'openai']);
  e = await flush(); assert.strictEqual(e[0].provider, 'openai'); assert.ok(/ElevenLabs 500.*; no Groq key/.test(e[0].why), e[0].why);
  process.env.GROQ_API_KEY = 'gsk-test';
  // a 429 pauses ElevenLabs
  await settle(); reset(); eleven = () => json({}, 429, { 'retry-after': '30' });
  await llm.transcribe(buf, 'v.ogg'); await llm.transcribe(buf, 'v.ogg');
  assert.deepStrictEqual(order, ['elevenlabs', 'groq', 'groq'], 'second call skips the paused provider');
  // no key
  await settle(); reset(); delete process.env.ELEVENLABS_API_KEY; eleven = () => json(SCRIBE);
  assert.strictEqual(await llm.transcribe(buf, 'v.ogg'), 'from groq'); assert.deepStrictEqual(order, ['groq']);
  e = await flush(); assert.strictEqual(e[0].provider, 'groq');
  process.env.ELEVENLABS_API_KEY = 'el-test';

  // usage report shows ElevenLabs hours and an estimated cost
  const NOW = Date.parse('2026-11-28T17:00:00Z');
  saved = '{}';
  await usage.record({ provider: 'elevenlabs', job: 'clip scan', sec: 7200, bytes: 1 }, NOW);
  await usage.record({ provider: 'groq', fallback: true, why: 'ElevenLabs 429', job: 'clip scan', sec: 3600, bytes: 1 }, NOW);
  const data = usage.roll(JSON.parse(saved), NOW);
  const mon = usage.summarize(data, (d) => d.slice(0, 7) === '2026-11');
  assert.strictEqual(mon.elevenSec, 7200);
  assert.ok(Math.abs(mon.cost - (2 * usage.PRICE.elevenPerHour + usage.PRICE.groqPerHour)) < 1e-9);
  const rep = usage.report(data, NOW);
  assert.ok(/ElevenLabs 2\.00 h, Groq 1\.00 h, OpenAI 0\.00 h/.test(rep) && /estimate/.test(rep) && /ElevenLabs 429 x1/.test(rep), rep);

  // app mic route: ElevenLabs, then Groq, then OpenAI (the caller sends the body on)
  let ai;
  try { ai = require('../routes/ai'); } catch (err) { console.log('skip app mic route (', err.message, ')'); }
  if (ai) {
    const form = new FormData();
    form.append('file', new Blob([buf], { type: 'audio/m4a' }), 'voice.m4a'); form.append('model', 'whisper-1'); form.append('language', 'en');
    const rq = new Request('http://x', { method: 'POST', body: form });
    const ct = rq.headers.get('content-type'); const raw = Buffer.from(await rq.arrayBuffer());
    const run = async () => {
      const res = { headersSent: false, code: 0, out: null, status(c) { this.code = c; return this; }, set() { return this; }, json(o) { this.out = o; this.headersSent = true; return this; }, send(t) { this.out = t; this.headersSent = true; return this; } };
      const req = { get: (h) => (h.toLowerCase() === 'content-type' ? ct : ''), on(ev, fn) { if (ev === 'data') setImmediate(() => fn(raw)); if (ev === 'end') setTimeout(fn, 5); return this; } };
      const body = await ai._groqFirst(req, res);
      return { res, body };
    };
    await settle(); reset(); eleven = () => json(SCRIBE);
    let r = await run(); assert.deepStrictEqual(order, ['elevenlabs']); assert.strictEqual(r.res.out.text, 'Hello Ara. How are you? Fine');
    await settle(); reset(); eleven = () => json({}, 429);
    r = await run(); assert.deepStrictEqual(order, ['elevenlabs', 'groq']); assert.ok(r.res.headersSent);
  }
  console.log('elevenlabs stt: all checks passed');
})().catch((e) => { console.error(e); process.exit(1); });
