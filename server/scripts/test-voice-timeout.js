// node server/scripts/test-voice-timeout.js — the outer voice watchdog (voiceAll.limitFor) is never
// shorter than the worst case of the inner ElevenLabs calls it waits on (personaVoice.js).
delete process.env.PERSONA_VOICE_TIMEOUT_MS;
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const VA = require('../voiceAll');
const src = fs.readFileSync(path.join(__dirname, '..', 'personaVoice.js'), 'utf8');

// The numbers voiceAll assumes are the ones personaVoice really uses.
const fetchMs = Number((src.match(/AbortSignal\.timeout\((\d+)\)/) || [])[1]);
const attempts = Number((src.match(/for \(let attempt = 0; attempt < (\d+); attempt\+\+\)/) || [])[1]);
const chunk = Number((src.match(/ttsChunks\s*\(\s*text\s*,\s*(\d+)/) || [])[1]) || 3800;
assert.strictEqual(fetchMs, VA.ELEVEN_FETCH_MS, 'ElevenLabs fetch timeout drifted from voiceAll');
assert.strictEqual(attempts, VA.ELEVEN_ATTEMPTS, 'primaryOgg attempts drifted from voiceAll');

const worst = (len) => Math.max(1, Math.ceil(len / chunk)) * fetchMs * attempts;
for (const persona of ['jarvis', 'stephanie', 'ara']) {
  for (const len of [1, 200, 3800, 3801, 7600, 12000]) {
    const lim = VA.limitFor('x'.repeat(len), persona);
    assert.ok(lim > worst(len), `${persona} ${len} chars: ${lim} must exceed inner worst case ${worst(len)}`);
  }
}
assert.ok(VA.limitFor('hi', 'ara') > VA.limitFor('hi', 'jarvis'), 'A.R.A. keeps her script-pass allowance');
assert.ok(VA.limitFor('x'.repeat(7700), 'jarvis') > VA.limitFor('x'.repeat(100), 'jarvis'), 'multi-chunk still scales');
console.log('voice timeout: all checks passed');
