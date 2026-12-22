// node server/scripts/test-no-emoji-voice.js — no emoji is ever read out loud (owner, 2026-12-22: the heart came out as "hike").
const assert = require('assert'), fs = require('fs'), path = require('path');
process.env.DATABASE_URL = process.env.DATABASE_URL || 'postgres://x:x@127.0.0.1:1/x'; process.env.ELEVENLABS_API_KEY = 'k';
const V = require('../voiceCues'), app = fs.readFileSync(path.join(__dirname, '../../src/services/voiceCues.js'), 'utf8');
const pick = (re) => { const m = re.exec(app); assert.ok(m, 'the app has its copy'); return m[1]; };
const EMOJI = eval(pick(/const EMOJI = (.+);\n/)); const appNo = eval(`(${pick(/export const noEmoji=(.+);\n/)})`); assert.ok(EMOJI && !/\\p\{/.test(String(EMOJI)));
for (const no of [V.noEmoji, appNo]) {
  assert.strictEqual(no('Nothing goes live until you say push. ❤️'), 'Nothing goes live until you say push.'); assert.strictEqual(no('✅ Done, 👨‍👩‍👧 look 👍🏽!'), 'Done, look!'); assert.strictEqual(no('I love you <3'), 'I love you');
  assert.strictEqual(no('Gold 4,215 → 4,230, 50% at 9:30 & 1<30. "Go"… [laughs] it’s 72°, café'), 'Gold 4,215 → 4,230, 50% at 9:30 & 1<30. "Go"… [laughs] it’s 72°, café', 'words and numbers are untouched'); assert.strictEqual(no('two  spaces'), 'two  spaces'); assert.strictEqual(no('❤️\nNext line ❤️\nEnd'), '\nNext line\nEnd');
}
assert.strictEqual(V.speakNames('A.R.A. is here ❤️'), 'Ar-rah is here'); assert.match(app, /export function speakNames\(text\)\{\n  let s=noEmoji\(text\);/);
// the last step before ElevenLabs drops them too, and only an emoji makes no voice note at all
(async () => {
  const sent = []; global.fetch = async (u, o) => { if (/elevenlabs/.test(u)) sent.push(JSON.parse(o.body).text); return { ok: false, status: 500, text: async () => 'x', json: async () => ({}) }; }; console.error = () => {}; console.warn = () => {};
  const P = require('../personaVoice'); await P.voiceNote('ara', 'I love it ❤️🔥', { scripted: true }).catch(() => {}); await P.voiceNote('selene', 'Here it is 🎨', {}).catch(() => {}); assert.ok(sent.length >= 2); assert.ok(sent.every((t) => /^(I love it|Here it is)$/.test(t)), JSON.stringify(sent));
  sent.length = 0; assert.strictEqual((await P.voiceNote('ara', '❤️', { scripted: true })).ogg, null); assert.strictEqual(sent.length, 0);
  console.log('no emoji in any voice: all pass'); process.exit(0);
})().catch((e) => { console.log(e); process.exit(1); });
