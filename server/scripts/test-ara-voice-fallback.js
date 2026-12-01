// A.R.A.: ElevenLabs first; on failure a FEMALE OpenAI voice; Grok's voice never.
process.env.ELEVENLABS_API_KEY = 'el-test'; process.env.OPENAI_API_KEY = 'oa-test'; process.env.XAI_API_KEY = 'xai-test';
const assert = require('assert'), fs = require('fs'), path = require('path');
const { spawnSync } = require('child_process');
// The bundled ffmpeg binary may be absent (CI runner): use the system one for the test.
let ff = require('ffmpeg-static');
if (!ff || !fs.existsSync(ff)) {
  ff = 'ffmpeg';
  const id = require.resolve('ffmpeg-static');
  require.cache[id] = { id, filename: id, loaded: true, exports: ff };
}
const mp3 = spawnSync(ff, ['-v', 'error', '-f', 'lavfi', '-i', 'sine=frequency=300:duration=2', '-f', 'mp3', 'pipe:1'], { maxBuffer: 1 << 24 }).stdout;
assert(mp3.length > 1500, 'test mp3 made');
const calls = { eleven: 0, openai: [], grok: 0 };
let elevenMode = 402;
global.fetch = async (url, opts = {}) => {
  url = String(url);
  if (/elevenlabs\.io/.test(url)) {
    calls.eleven++;
    if (elevenMode === 'ok') return new Response(mp3, { status: 200 });
    return new Response('{"detail":{"status":"quota_exceeded"}}', { status: elevenMode });
  }
  if (/api\.openai\.com\/v1\/audio\/speech/.test(url)) { calls.openai.push(JSON.parse(opts.body)); return new Response(mp3, { status: 200 }); }
  if (/x\.ai/.test(url)) { calls.grok++; return new Response('{}', { status: 500 }); }
  throw new Error('unexpected fetch ' + url);
};
const { voiceNote } = require('../personaVoice');
(async () => {
  // ElevenLabs out of credits: she gets the OpenAI female voice, cues/whispers stripped.
  let r = await voiceNote('ara', 'Gold closed at [softly] 4,215 [whispers] and I like it.', { scripted: true });
  assert(r.ogg && r.ogg.length > 100, 'fallback note made');
  assert.strictEqual(r.fallback, true);
  assert(/402/.test(r.error), 'reason carried: ' + r.error);
  assert.strictEqual(calls.openai.length, 1);
  assert.strictEqual(calls.openai[0].voice, 'shimmer', 'female voice');
  assert(!/\[|whisper/i.test(calls.openai[0].input), 'cues and whispers stripped: ' + calls.openai[0].input);
  assert(/4,215/.test(calls.openai[0].input), 'facts kept');
  // persona names spoken as names
  calls.openai.length = 0;
  await voiceNote('ara', 'J.A.R.V.I.S. is done.', { scripted: true });
  assert(/Jarvis/.test(calls.openai[0].input) && !/J\.A\.R\.V\.I\.S/.test(calls.openai[0].input));
  // ElevenLabs skipped (group chat, credits known out): still a voice.
  calls.openai.length = 0;
  r = await voiceNote('ara', 'Quick one.', { scripted: true, noEleven: true });
  assert(r.ogg && r.fallback && calls.openai[0].voice === 'shimmer');
  // Both fail: no audio, with the reason, no throw.
  const real = calls.openai; global.fetch = (u, o) => (/openai/.test(u) ? Promise.resolve(new Response('no', { status: 500 })) : fetch0(u, o));
  const fetch0 = async () => new Response('x', { status: 402 });
  r = await voiceNote('ara', 'Nothing works.', { scripted: true });
  assert.strictEqual(r.ogg, null); assert(r.error);
  // ElevenLabs working: her ElevenLabs voice, OpenAI never called.
  global.fetch = async (url) => { url = String(url); if (/elevenlabs/.test(url)) { calls.eleven++; return new Response(mp3, { status: 200 }); } throw new Error('only ElevenLabs expected: ' + url); };
  r = await voiceNote('ara', 'Hello there.', { scripted: true });
  assert(r.ogg && !r.fallback && !r.error);
  // Other personas unchanged (fallback voice, own).
  global.fetch = async (url, opts = {}) => /elevenlabs/.test(url) ? new Response('x', { status: 429 }) : (calls.openai.push(JSON.parse(opts.body)), new Response(mp3, { status: 200 }));
  calls.openai.length = 0;
  r = await voiceNote('jarvis', 'Sir, done.', { scripted: true });
  assert(r.fallback && calls.openai[0].voice === 'onyx');
  assert.strictEqual(calls.grok, 0, 'Grok voice never called');
  // Source: no Grok voice import in the voice path; the Telegram line and the app fallback exist.
  const root = path.join(__dirname, '..', '..');
  const pv = fs.readFileSync(path.join(root, 'server/personaVoice.js'), 'utf8');
  assert(!/synthesizeAraVoice/.test(pv));
  assert(!/personaId === 'ara'\) return \{ ogg: null/.test(pv));
  assert(/backup voice/.test(fs.readFileSync(path.join(root, 'server/routes/telegram.js'), 'utf8')));
  assert(!/personaId==='ara'\)return;/.test(fs.readFileSync(path.join(root, 'src/services/labVoice.js'), 'utf8')), 'labVoice no longer skips ara');
  // The app's female-voice picker (pure part, ES module read as text).
  const src = fs.readFileSync(path.join(root, 'src/services/phoneVoice.js'), 'utf8');
  const pick = src.slice(src.indexOf('const FEMALE_ID'), src.indexOf('let cached')).replace('export function', 'function') + '\nreturn pickFemaleVoice;';
  const pickFemaleVoice = new Function(pick)();
  const v = (identifier, language = 'en-US', extra = {}) => ({ identifier, name: identifier, language, ...extra });
  assert.strictEqual(pickFemaleVoice([v('en-us-x-iom-local'), v('en-us-x-tpd-local'), v('en-us-x-sfg-local'), v('en-gb-x-gba-local', 'en-GB')]), 'en-us-x-sfg-local');
  assert.strictEqual(pickFemaleVoice([v('en-us-x-iol-local'), v('en-us-x-iob-network'), v('en-us-x-tpc-local')]), 'en-us-x-tpc-local', 'local preferred');
  assert.strictEqual(pickFemaleVoice([v('en-us-x-iol-local'), v('en-us-x-tpd-local')]), null, 'only male: default at pitch');
  assert.strictEqual(pickFemaleVoice([]), null);
  console.log('test-ara-voice-fallback: ok');
})().catch((e) => { console.error(e); process.exit(1); });
