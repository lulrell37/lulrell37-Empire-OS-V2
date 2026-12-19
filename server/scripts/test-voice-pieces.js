// node server/scripts/test-voice-pieces.js — turn by turn in the game talks from the first sentence (owner, 2026-12-19). Runs the real
// src/services/gameVoice.js speakAs against a fake voice service (0.3 s + 4 ms a character) and a fake player.
const assert = require('assert'), fs = require('fs'), path = require('path'), vm = require('vm');
const read = (f) => fs.readFileSync(path.join(__dirname, '..', '..', f), 'utf8').replace(/^import.*$/gm, '').replace(/export (const|function|async function)/g, '$1');
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const ctx0 = {}; vm.runInNewContext(`${read('src/services/voicePieces.js')}\nthis.f=voicePieces`, ctx0); const vp = ctx0.f;
const long = 'Gold is at 3,568.11 and it is holding, Mr. Burrus. J.A.R.V.I.S. has the website. Talon closed his trade at 9 a.m. today. ' + 'He made forty dollars on it and he is watching the next level. '.repeat(8);
(async () => {
  const p = vp(long); assert.strictEqual(p.join(' '), long.trim(), 'nothing lost');
  assert.strictEqual(p[0], 'Gold is at 3,568.11 and it is holding, Mr. Burrus.'); assert.ok(p[1].startsWith('J.A.R.V.I.S. has the website.')); assert.ok(p.every((x) => x.length <= 240));
  assert.strictEqual(vp('').length, 0); assert.strictEqual(vp('Yes.').length, 1); assert.ok(vp('[laughs] Hey. ' + 'Well then. '.repeat(3)).every((x) => /[a-z]/i.test(x.replace(/\[.*?\]/g, ''))));
  const run1 = vp(`${'this one goes on and on without a stop, '.repeat(8)}then ends.`); assert.ok(run1[0].length < 160, 'a long first sentence is cut at a comma');
  const load = (o = {}) => { const log = { made: [], played: [], phone: [], scripts: 0 };
    const c = { setTimeout, clearTimeout, clearInterval, setInterval, Promise, Date, console, Audio: { RecordingOptionsPresets: { HIGH_QUALITY: { android: {}, ios: {} } } }, voicePieces: vp,
      Speech: { stop() {}, speak: (t, x) => { log.phone.push(t); setTimeout(x.onDone, 5); } }, PERSONAS: { ara: { name: 'A.R.A.', elevenlabsVoiceId: 'v' } }, stopSpeaking: async () => {}, speechRate: (x) => x,
      phoneVoiceOpts: () => ({}), phoneText: (t) => t, warmPhoneVoice: async () => {}, voiceForGender: () => ({}), araSpokenScript: async (t) => { log.scripts++; await sleep(400); return t; },
      textToSpeech: async (t) => { if (o.dieAfter !== undefined && log.made.length >= o.dieAfter) return null; const n = log.made.push(t) - 1; await sleep(300 + t.length * 4); return 'u' + n; },
      playClip: async (u) => { log.played.push([u, Date.now()]); return { stopAsync: async () => {}, unloadAsync: async () => {} }; }, playThrough: async (s, { cancelled }) => { for (let i = 0; i < 10 && !cancelled(); i++) await sleep(60); log.end = Date.now(); } };
    vm.runInNewContext(`${read('src/services/gameVoice.js')}\nthis.api={speakAs,hush}`, c); return { ...c.api, log }; };
  let g = load(), t0 = Date.now(), first = 0; let r = await g.speakAs('ara', long, '', { raw: true, onStart: () => { first = Date.now() - t0; } });
  assert.ok(r.ok); assert.ok(first < 800, `first sound after ${first} ms (whole clip would be ${300 + long.length * 4})`); assert.strictEqual(g.log.scripts, 0, 'no script pass on a call'); assert.strictEqual(g.log.played.length, p.length, 'every piece once, in order');
  assert.strictEqual(g.log.played.map((x) => x[0]).join(), p.map((_, i) => 'u' + i).join());
  console.log(`first sound: ${first} ms, whole clip at once: ${300 + long.length * 4} ms`);
  g = load(); const pr = g.speakAs('ara', long, '', { raw: true }); await sleep(900); await g.hush(); r = await pr; assert.ok(r.cut); const n = g.log.played.length; await sleep(500); assert.strictEqual(g.log.played.length, n, 'cut off: nothing more plays');
  g = load({ dieAfter: 1 }); r = await g.speakAs('ara', long, '', { raw: true }); assert.ok(r.ok && r.phone); assert.ok(g.log.phone[0].startsWith('J.A.R.V.I.S. has') && !g.log.phone[0].includes('3,568'), 'only what he has not heard');
  g = load(); await g.speakAs('ara', 'Hi there.', ''); assert.strictEqual(g.log.scripts, 1, 'outside a call her script pass stays');
  console.log('voice pieces: all passed'); process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
