// A.R.A.'s voice: ElevenLabs first, OpenAI female voice when it fails, Grok never.
const assert = require('assert'), fs = require('fs'), path = require('path');
const { spawnSync } = require('child_process');
process.env.ELEVENLABS_API_KEY = 'el-test';
process.env.OPENAI_API_KEY = 'oa-test';
// The bundled binary may be missing on a runner (postinstall download blocked): use the system one then.
let ffmpeg = require('ffmpeg-static');
if (!ffmpeg || !fs.existsSync(ffmpeg)) {
  ffmpeg = 'ffmpeg';
  const id = require.resolve('ffmpeg-static');
  require.cache[id] = { id, filename: id, loaded: true, exports: 'ffmpeg' };
}
const mp3 = spawnSync(ffmpeg, ['-loglevel', 'error', '-f', 'lavfi', '-i', 'sine=frequency=440:duration=3', '-f', 'wav', 'pipe:1'], { maxBuffer: 1 << 24 }).stdout;
assert(mp3 && mp3.length > 1500, 'made a test mp3');

const calls = [];
let elStatus = 402;
global.fetch = async (url, opts = {}) => {
  const u = String(url);
  calls.push({ url: u, body: opts.body ? String(opts.body) : '' });
  if (/api\.x\.ai/.test(u)) throw new Error('Grok must never be called');
  if (/elevenlabs\.io/.test(u)) {
    if (elStatus !== 200) return { ok: false, status: elStatus, text: async () => '{"detail":"quota_exceeded"}' };
    return { ok: true, status: 200, arrayBuffer: async () => mp3 };
  }
  if (/api\.openai\.com\/v1\/audio\/speech/.test(u)) return { ok: true, status: 200, arrayBuffer: async () => mp3 };
  throw new Error('unexpected fetch ' + u);
};
const WebSocketOrig = global.WebSocket;
global.WebSocket = function () { throw new Error('Grok realtime must never be opened'); };

const { voiceNote } = require('../personaVoice');
(async () => {
  // 1. ElevenLabs out of credits -> OpenAI female voice, with the reason
  let r = await voiceNote('ara', 'Quick update, sir. [laughs] [whispers] Gold is at 4,215.', { scripted: true });
  assert(r.ogg && r.ogg.length > 100, 'voice note made');
  assert.strictEqual(r.fallback, true, 'marked fallback');
  assert(/402/.test(r.error), 'reason carried: ' + r.error);
  const oa = calls.filter((c) => /openai\.com/.test(c.url));
  assert(oa.length >= 1, 'OpenAI used');
  const b = JSON.parse(oa[0].body);
  assert(['nova', 'shimmer'].includes(b.voice), 'female voice: ' + b.voice);
  assert(!/\[|whisper/i.test(b.input), 'cues and whispers stripped: ' + b.input);
  assert(/4,215/.test(b.input), 'words kept');

  // 2. ElevenLabs working -> ElevenLabs, no OpenAI
  calls.length = 0; elStatus = 200;
  r = await voiceNote('ara', 'Good morning.', { scripted: true });
  assert(r.ogg && !r.fallback, 'her own voice');
  assert(calls.some((c) => /elevenlabs\.io/.test(c.url)) && !calls.some((c) => /openai\.com/.test(c.url)), 'ElevenLabs only');

  // 3. Other personas unchanged: male persona keeps a male backup
  calls.length = 0; elStatus = 402;
  r = await voiceNote('jarvis', 'Sir, all clear.', { scripted: true });
  assert(r.fallback && JSON.parse(calls.find((c) => /openai\.com/.test(c.url)).body).voice === 'onyx', 'jarvis backup unchanged');

  // 4. Both down -> no audio, error says why (no crash)
  calls.length = 0;
  const f = global.fetch;
  global.fetch = async (url, o) => (/openai\.com/.test(String(url)) ? { ok: false, status: 500, text: async () => 'boom' } : f(url, o));
  r = await voiceNote('ara', 'Hello.', { scripted: true });
  assert(!r.ogg && /402/.test(r.error), 'both failed -> reported');
  global.fetch = f;

  // 5. No Grok voice anywhere in the call and message paths
  assert(!calls.some((c) => /x\.ai/.test(c.url)), 'Grok never called');
  const pv = fs.readFileSync(path.join(__dirname, '..', 'personaVoice.js'), 'utf8');
  assert(!/synthesizeAraVoice\(/.test(pv.replace(/require\([^)]*\)/g, '').replace(/^const \{[^}]*synthesizeAraVoice[^}]*\}.*$/m, '')), 'no Grok voice call in personaVoice');
  const tg = fs.readFileSync(path.join(__dirname, '..', 'routes', 'telegram.js'), 'utf8');
  assert(/backup voice/.test(tg), 'Telegram line says backup voice');

  // 6. App: no ara early-return, female pick
  const lab = fs.readFileSync(path.join(__dirname, '..', '..', 'src', 'services', 'labVoice.js'), 'utf8');
  assert(!/if\(personaId==='ara'\)return;/.test(lab), 'labVoice no longer skips her');
  assert(/getAvailableVoicesAsync/.test(lab) && /en-us-x-sfg/.test(lab));
  global.WebSocket = WebSocketOrig;
  console.log('test-ara-voice-fallback: ok');
})().catch((e) => { console.error(e); process.exit(1); });
