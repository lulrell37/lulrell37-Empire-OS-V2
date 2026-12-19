// The app's mic and voice never get stuck until a restart (owner, 2026-12-19: "the voice bug still isnt fixed").
// Runs src/services/mic.js and clipPlayer.js against a fake of expo-av 14's real recorder rules (Recording.js: a module-wide
// "recorder exists" flag cleared only after a good unload) and of Android's player (play fails, or the clock stands still).
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const root = path.join(__dirname, '..', '..');
const read = (f) => fs.readFileSync(path.join(root, f), 'utf8');
const load = (f, names, extra = {}) => {
  const src = read(f).replace(/^import.*$/gm, '').replace(/export (const|function|async function)/g, '$1');
  const ctx = { setTimeout, clearTimeout, Date, Promise, console, Audio: extra.Audio || {}, playOpts: (o) => o, ...extra };
  vm.runInNewContext(`${src}\nthis.api={${names.join(',')}}`, ctx); return ctx.api;
};
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

function fakeAV({ prepMs = 1 } = {}) {
  let exists = false; const st = { native: null, opened: 0, failUnload: 0, hangUnload: 0, failStart: 0 };
  class Recording {
    async prepareToRecordAsync() { if (exists) throw new Error('Only one Recording object can be prepared at a given time.'); exists = true; await sleep(prepMs); st.native = this; this.can = true; }
    async startAsync() { if (st.failStart-- > 0) throw new Error('start failed'); st.opened++; this.on = true; }
    async stopAndUnloadAsync() {
      if (!this.can) throw new Error('Cannot unload a Recording that has not been prepared.');
      if (st.hangUnload-- > 0) return new Promise(() => {});
      if (st.failUnload-- > 0) { st.native = null; throw new Error('no recorder'); }
      st.native = null; await this._cleanupForUnloadedRecorder();
    }
    async _cleanupForUnloadedRecorder() { this.can = false; this.on = false; exists = false; if (st.native === this) st.native = null; }
    getURI() { return 'file://take'; }
  }
  return { A: { Recording, setAudioModeAsync: async () => {}, setIsEnabledAsync: async () => {} }, st, get exists() { return exists; } };
}
function fakeSound({ deadPlays = 0, deadPlayers = 0, dieAt = 0, dur = 1000 } = {}) {
  const log = { created: 0, plays: 0 };
  return { log, Audio: { setIsEnabledAsync: async () => {}, setAudioModeAsync: async () => {}, Sound: { createAsync: async () => {
    const dead = log.created++ < deadPlayers; let pos = 0, at = 0, died = false, loaded = true;
    const now = () => (at ? pos + (Date.now() - at) * 5 : pos);
    return { sound: {
      playAsync: async () => { log.plays++; if (dead || deadPlays-- > 0) throw new Error('AudioFocusNotAcquiredException'); at = Date.now(); },
      getStatusAsync: async () => { let p = now(); if (dieAt && !died && p >= dieAt) { died = true; pos = dieAt; at = 0; p = pos; }
        if (p >= dur) { at = 0; pos = dur; return { isLoaded: loaded, isPlaying: false, didJustFinish: true, positionMillis: dur, durationMillis: dur }; }
        return { isLoaded: loaded, isPlaying: !!at, positionMillis: p, durationMillis: dur }; },
      stopAsync: async () => { at = 0; }, unloadAsync: async () => { loaded = false; } } }; } } } };
}

(async () => {
  const { createMic, endpointer, phantom } = load('src/services/mic.js', ['createMic', 'endpointer', 'phantom']);
  const O = { unloadMs: 60, retryMs: 5 };
  // the bug itself, as expo-av behaves alone: one bad unload and no recording works again
  { const f = fakeAV(); f.st.failUnload = 1; const a = new f.A.Recording(); await a.prepareToRecordAsync(); await a.stopAndUnloadAsync().catch(() => {});
    await assert.rejects(new f.A.Recording().prepareToRecordAsync(), /Only one Recording/, 'the stuck mic is reproduced');
    const m = createMic(f.A, O); assert.ok(await m.start({}), 'the shared mic clears a stuck recorder and opens'); }
  for (const [k, v] of [['failUnload', 1], ['hangUnload', 1], ['failStart', 2]]) {
    const f = fakeAV(); f.st[k] = v; const m = createMic(f.A, O);
    const a = await m.start({}); assert.ok(a, k); assert.strictEqual(await m.stop(a), 'file://take');
    assert.strictEqual(f.exists, false, `${k}: released`); assert.ok(await m.start({}), `${k}: the next recording opens`);
  }
  { const f = fakeAV({ prepMs: 20 }); const m = createMic(f.A, O); let want = true; const p = m.start({}, { wanted: () => want }); await sleep(5); want = false;
    assert.strictEqual(await p, null, 'left while it opened'); assert.strictEqual(f.exists, false, 'and nothing stays open'); assert.ok(await m.start({})); }
  { const f = fakeAV(); const m = createMic(f.A, O); let lost = 0; const a = await m.start({}, { onLost: () => lost++ }); const b = await m.start({});
    assert.ok(b && lost === 1, 'another screen takes the mic, the first is told'); await m.stop(a); assert.ok(b.on, 'a late stop from the first never closes the second'); await m.stop(b); assert.strictEqual(f.exists, false); }
  { const f = fakeAV(); const m = createMic(f.A, O); for (let i = 0; i < 200; i++) { f.st.failUnload = i % 3 ? 0 : 1; const r = await m.start({}); assert.ok(r); await m.stop(r); } assert.strictEqual(f.st.opened, 200, '200 turns in a row'); }

  // end of speech follows the room, not a fixed loudness
  const run = (dbs, o) => { const e = endpointer({ silenceMs: 1300, slowMs: 2000, noVoiceMs: 8000, ...o }); for (let i = 0; i < dbs.length; i++) { const r = e.feed(dbs[i], i * 200 + 1); if (r) return [r, i * 200]; } return [null]; };
  const room = (noise, speech) => [...Array(5).fill(noise), ...Array.from({ length: 15 }, (_, i) => (i % 5 === 4 ? noise : speech)), ...Array(80).fill(noise)];
  for (const [n, s, w] of [[-70, -25, 'quiet room'], [-42, -18, 'car / fan / TV'], [-35, -12, 'loud room']]) { const [r, t] = run(room(n, s)); assert.strictEqual(r, 'end', w); assert.ok(t < 7000, `${w} ends soon after he stops (${t} ms)`); }
  assert.strictEqual(run(Array(80).fill(-42))[0], 'empty', 'only noise: nothing is sent');
  assert.strictEqual(run(Array(80).fill(null))[0], 'end', 'a phone with no loudness reading still ends the take');
  assert.ok(phantom('Thank you.') && phantom('Thanks for watching!') && !phantom('yes') && !phantom('Thank you for the report'));

  // the voice is really heard
  const { playClip, playThrough } = load('src/services/clipPlayer.js', ['playClip', 'playThrough']);
  const P = { step: 10, checks: 5 };
  { const f = fakeSound(); const s = await playClip('u', { A: f.Audio, ...P }); assert.ok(s); assert.strictEqual(f.log.created, 1); assert.strictEqual(await playThrough(s, { A: f.Audio }), true); }
  { const f = fakeSound({ deadPlays: 1 }); assert.ok(await playClip('u', { A: f.Audio, ...P }), 'speaker refused once: taken back, same clip plays'); assert.strictEqual(f.log.created, 1); }
  { const f = fakeSound({ deadPlayers: 2 }); assert.ok(await playClip('u', { A: f.Audio, ...P }), 'a dead player is replaced'); assert.strictEqual(f.log.created, 3); }
  { const f = fakeSound({ deadPlayers: 9 }); assert.strictEqual(await playClip('u', { A: f.Audio, ...P }), null, 'never plays: the caller uses the phone voice'); }
  { const f = fakeSound({ dur: 3000, dieAt: 1200 }); const s = await playClip('u', { A: f.Audio, ...P }); assert.strictEqual(await playThrough(s, { A: f.Audio }), true, 'cut off in the middle: carries on to the end'); assert.ok(f.log.plays >= 2); }

  // every recorder and every spoken reply in the app goes through the two modules
  for (const f of ['src/screens/CommandScreen.js', 'src/services/gameVoice.js', 'src/services/labVoice.js']) { const s = read(f); assert.ok(!/new Audio\.Recording\(/.test(s), `${f} makes no recorder of its own`); assert.ok(/mic\.start\(/.test(s) && /mic\.stop\(/.test(s) && /playClip\(/.test(s), f); }
  console.log('ok test-app-voice-loop');
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
