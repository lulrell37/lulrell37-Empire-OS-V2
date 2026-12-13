// ElevenLabs Scribe is out of speech-to-text (owner, 2026-11-28: "no backups", OpenAI whisper-1 only). This keeps
// the name from the Scribe era and checks that even with an ElevenLabs key set, a transcription never calls ElevenLabs.
const assert = require('assert');
const ssPath = require.resolve('../syncStore');
require.cache[ssPath] = { id: ssPath, filename: ssPath, loaded: true, exports: { getSetting: async (_k, f) => f, setSetting: async () => {} } };
const usage = require('../transcribeUsage');
usage.setStore({ get: async () => '{}', set: async () => {} });
const llm = require('../llm');
const urls = [];
global.fetch = async (url) => { urls.push(String(url)); return new Response(JSON.stringify({ text: 'hi', duration: 2, segments: [{ start: 0, end: 2, text: 'hi' }], words: [{ word: 'hi', start: 0, end: 1 }] })); };
(async () => {
  process.env.OPENAI_API_KEY = 'sk-test'; process.env.ELEVENLABS_API_KEY = 'xi-test'; process.env.GROQ_API_KEY = 'gsk-test';
  await llm.transcribe(Buffer.alloc(5000, 1), 'v.ogg');
  await llm.transcribeWords(Buffer.alloc(5000, 1), 'c.mp3');
  await llm.transcribeSegments(Buffer.alloc(5000, 1), 'a.mp3', { prompt: '' });
  assert.deepStrictEqual(urls, Array(3).fill('https://api.openai.com/v1/audio/transcriptions'));
  assert.strictEqual(llm.scribeTry, undefined); assert.strictEqual(llm.mapScribe, undefined);
  console.log('no ElevenLabs / Groq in speech-to-text: all checks passed');
})().catch((e) => { console.error(e); process.exit(1); });
