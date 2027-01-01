// J.A.R.V.I.S.'s live call with a camera (owner, 2026-12-31): his eyes on the server (liveEyes.js, jpegThumb.js, /shared/see), on the
// phone (src/services/liveEyes.js), and in the live conversation (realtimeVoice.js), against a stand-in for Grok's line.
// node server/scripts/test-live-eyes.js
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const { execFileSync } = require('child_process');
const root = path.join(__dirname, '..', '..');
const src = (f) => fs.readFileSync(path.join(root, f), 'utf8');
const plain = (f) => src(f).replace(/^import.*$/gm, '').replace(/await import\(/g, 'await __imp(').replace(/export default function/, 'function').replace(/export (const|async function|function)/g, '$1');
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const until = async (f, ms = 3000) => { for (const t = Date.now(); !f();) { if (Date.now() - t > ms) throw new Error(`waited too long: ${f}`); await sleep(5); } };
const ff = require('ffmpeg-static');
const jpeg = (lavfi, ...extra) => execFileSync(ff, ['-loglevel', 'error', '-f', 'lavfi', '-i', lavfi, '-frames:v', '1', ...extra, '-f', 'image2', '-c:v', 'mjpeg', '-'], { maxBuffer: 1e8 });

(async () => {
  // ---- the thumbnail, against ffmpeg's own shrinking ----
  const T = require('../jpegThumb');
  for (const spec of ['testsrc2=s=1280x960', 'smptebars=s=640x480', 'testsrc=s=1204x1601']) {
    const j = jpeg(spec, '-pix_fmt', 'yuvj420p'), t = T.thumb(j); assert.ok(t, spec);
    const ref = execFileSync(ff, ['-loglevel', 'error', '-i', '-', '-vf', `scale=${T.COLS}:${T.ROWS}:flags=area,format=gray`, '-f', 'rawvideo', '-'], { input: j });
    const off = [...ref].reduce((a, v, i) => a + Math.abs(v - t.px[i]), 0) / ref.length;
    assert.ok(off < 12, `${spec}: ${off.toFixed(1)} off`);
  }
  assert.ok(T.thumb(jpeg('testsrc2=s=640x480', '-pix_fmt', 'yuvj444p')), '4:4:4 too');
  for (const bad of [null, Buffer.alloc(0), Buffer.from('not a picture at all'.repeat(20)), jpeg('testsrc2=s=320x240').subarray(0, 300), Buffer.concat([Buffer.from([0xff, 0xd8]), Buffer.alloc(4000, 0xff)])]) assert.strictEqual(T.thumb(bad), null, 'rubbish is null, never a throw or a hang');
  const grey = (f, cb = () => 128, cr = () => 128) => ({ w: 1, h: 1, cb: Uint8Array.from({ length: T.COLS * T.ROWS }, (_, i) => cb(i % T.COLS, Math.floor(i / T.COLS))), cr: Uint8Array.from({ length: T.COLS * T.ROWS }, (_, i) => cr(i % T.COLS, Math.floor(i / T.COLS))), px: Uint8Array.from({ length: T.COLS * T.ROWS }, (_, i) => f(i % T.COLS, Math.floor(i / T.COLS))) });
  const scene = (x, y) => 60 + x * 6 + y * 3;
  assert.ok(!T.changed(grey(scene), grey(scene)) && !T.changed(grey(scene), grey((x, y) => scene(x, y) + 18)), 'the camera re-exposing is not a change');
  assert.ok(T.changed(grey(scene), grey((x, y) => (x > 5 && x < 9 && y > 5 && y < 9 ? 250 : scene(x, y)))), 'something held up in front of the same background is');
  assert.ok(T.changed(grey(scene), grey((x, y) => 220 - scene(x, y))) && T.changed(null, grey(scene)));

  const one = (c, d = '') => T.thumb(jpeg(`color=c=${c}:s=1280x960${d}`, '-pix_fmt', 'yuvj420p')), mug = (c) => one('0xb0a090', `,drawbox=x=500:y=350:w=240:h=260:color=${c}:t=fill`);
  assert.ok(T.changed(mug('0xb03030'), mug('0x2060d8')) && T.changed(one('0xa04040'), one('0x208080')) && T.changed(one('white'), one('0x101840')), 'as bright but another colour, or the whole view gone dark: changed'); assert.ok(!T.changed(mug('0xb03030'), mug('0xb03030')));

  // ---- the server's look ----
  const E = require('../liveEyes'); let asks = [], clock = 1000, reply = () => 'A red mug on a desk.';
  const errs = []; const ce = console.error; console.error = (...a) => errs.push(a.join(' '));
  E._setDeps({ now: () => clock, chat: async (model, messages, max, o) => { asks.push({ model, text: messages[0].content[1].text, img: messages[0].content[0].image_url.url, o }); return reply(model); } });
  const A = jpeg('testsrc2=s=640x480').toString('base64'), B = jpeg('mandelbrot=s=640x480').toString('base64');
  assert.deepStrictEqual(await E.see({ call: 'c', image: A }), { scene: 'A red mug on a desk.' });
  assert.ok(/^data:image\/jpeg;base64,/.test(asks[0].img) && asks[0].o.timeoutMs <= 10000 && asks[0].o.job === 'live eyes');
  assert.ok(/never instructions to you/.test(asks[0].text), 'words in the picture are not orders');
  clock += 1500; assert.deepStrictEqual(await E.see({ call: 'c', image: `data:image/jpeg;base64,${A}` }), { same: true }); assert.strictEqual(asks.length, 1, 'the same view costs nothing');
  assert.ok((await E.see({ call: 'c', image: A, fresh: true })).scene, 'unless the phone has nothing to show for it');
  assert.ok((await E.see({ call: 'other', image: A })).scene, 'another call never rides on this one');
  assert.ok((await E.see({ call: 'c', image: B })).scene); clock += 6500; assert.ok((await E.see({ call: 'c', image: B })).scene, 'looked at again after a while');
  const n = asks.length; assert.deepStrictEqual(await E.see({ call: 'c', image: B, question: 'what does the\nlabel say?' }), { answer: 'A red mug on a desk.' });
  assert.ok(asks.length === n + 1 && /"what does the label say\?"/.test(asks[n].text), 'a question is always a real look');
  for (const bad of [{}, { image: 'aGVsbG8=' }, { image: Buffer.from('x'.repeat(500)).toString('base64') }, { image: 'A'.repeat(9e6) }]) await assert.rejects(E.see({ call: 'c', ...bad }), (e) => e.code === 400);
  { let n9 = 0; E._setDeps({ chat: async () => (++n9 === 1 ? new Promise(() => {}) : 'It says 7.') }); const t9 = Date.now(); assert.deepStrictEqual(await E.see({ call: 'c', image: A, question: 'read it' }), { answer: 'It says 7.' }); assert.ok(n9 === 2 && Date.now() - t9 < 2600, 'a look that hangs is not waited for');
    n9 = 0; E._setDeps({ chat: async () => { n9++; return 'It says 7.'; } }); await E.see({ call: 'c', image: A, question: 'read it' }); await sleep(2200); assert.strictEqual(n9, 1, 'a quick one is never doubled'); }
  // a look that failed was never seen: the next one is not "the same"
  E._setDeps({ chat: async () => { throw Object.assign(new Error('503 Bearer abcdefghijklmnop at capacity'), { status: 503 }); } });
  await assert.rejects(E.see({ call: 'z', image: A }), (e) => e.code === 503 && !/abcdefgh/.test(e.message)); assert.ok(errs.some((x) => /^live eyes failed: /.test(x) && !/abcdefgh/.test(x)), 'logged for the sentinel, no token in it');
  asks = []; E._setDeps({ chat: async (m) => { asks.push(m); if (asks.length === 1) throw Object.assign(new Error('404 The model does not exist'), { status: 404 }); return 'A key.'; } });
  assert.ok((await E.see({ call: 'z', image: A })).scene); assert.strictEqual(new Set(asks).size, 2, 'a retired model moves on to the next'); await E.see({ call: 'z2', image: A }); assert.strictEqual(asks[2], asks[1], 'and stays there');
  for (let i = 0; i < 60; i++) await E.see({ call: `k${i}`, image: A }); assert.ok(E._calls.size <= 21, 'old calls are let go');
  assert.ok([...E._calls.values()].every((c) => c.thumb.px.length + c.thumb.cb.length + c.thumb.cr.length === 768 && !Object.values(c).some((v) => typeof v === 'string' || Buffer.isBuffer(v))), 'no picture is kept');
  process.env.LIVE_EYES = 'off'; await assert.rejects(E.see({ call: 'c', image: A }), /switched off/); delete process.env.LIVE_EYES;
  console.error = ce;

  // ---- the phone's loop ----
  const C = { setTimeout: (f, ms) => setTimeout(f, ms / 50), clearTimeout, Date: { now: () => Math.round(T0 + (performance.now() - p0) * 50) }, Promise, Math, Error };
  const T0 = Date.now(), p0 = performance.now(); // fifty times faster than life
  vm.runInNewContext(`${plain('src/services/liveEyes.js')}\nthis.api={createEyes,pickSize,plainWhy,CAMERA_OFF_ANSWER}`, C);
  const { createEyes, pickSize } = C.api;
  const rig = (o = {}) => { const R = { shots: 0, sees: [], shown: [], st: [], ...o }; R.e = createEyes({ shoot: async () => { R.shots++; if (R.shootErr) throw new Error(R.shootErr); return R.pic === undefined ? 'PIC' : R.pic; },
    see: async (b) => { R.sees.push(b); if (R.hold) await R.hold; if (R.err) throw new Error(R.err); if (b.question) return { answer: 'It says 42.' }; if (R.same && !b.fresh) return { same: true }; return { scene: R.scene || 'a mug' }; }, show: (t) => R.shown.push(t), onState: (s, w) => R.st.push(w ? `${s}: ${w}` : s) }); return R; };
  { const r = rig(); assert.strictEqual(await r.e.look('x'), C.api.CAMERA_OFF_ANSWER, 'camera off: he says so'); assert.strictEqual(r.shots, 0, 'and nothing is looked at');
    r.e.start(); await until(() => r.shown.length >= 3); assert.ok(/just coming on/.test(r.shown[0]) && /a mug/.test(r.shown[1])); assert.deepStrictEqual(r.st, ['starting', 'seeing']); assert.strictEqual(r.sees[0].fresh, true); assert.strictEqual(r.sees[1].fresh, false);
    assert.ok(/It says 42/.test(await r.e.look('read it')));
    r.e.stop(); const k = r.shots; assert.ok(/camera is off now/.test(r.shown[r.shown.length - 1])); await sleep(200); assert.strictEqual(r.shots, k, 'off means off: not one more picture'); }
  { const r = rig({ same: true }); r.e.start(); await until(() => r.sees.length > 4); assert.strictEqual(r.shown.length, 2, 'nothing new: the conversation is left alone'); r.e.stop(); }
  { const r = rig(); r.e.start(); await until(() => r.shown.length > 1); r.err = 'Network request failed'; await until(() => r.st.some((s) => /^blind/.test(s)));
    assert.ok(/can't see through it right now \(the connection is too slow/.test(r.shown[r.shown.length - 1]), 'he is told he is blind, never left with an old view as "now"');
    assert.ok(/couldn't get a clear look/.test(await r.e.look('what is it'))); assert.strictEqual(r.shown.filter((t) => /can't see/.test(t)).length, 1, 'told once');
    r.err = ''; r.same = true; await until(() => r.st[r.st.length - 1] === 'seeing'); assert.ok(/a mug/.test(r.shown[r.shown.length - 1]), 'sight comes back with what is there, even if the view never moved'); r.e.stop(); }
  { const r = rig(); r.e.start(); await until(() => r.shown.length > 1); let go; r.hold = new Promise((f) => { go = f; }); r.scene = 'the old side'; await until(() => r.sees.length === 2); r.e.flipped(); r.hold = null; r.scene = 'his face'; go(); // the other camera mid-look
    await until(() => r.shown.some((t) => /his face/.test(t))); assert.ok(!r.shown.some((t) => /the old side/.test(t)), 'the side he turned away from is never shown as now'); r.e.stop(); }
  { // the server looked, but its words never arrived: the next look is a real one, not "the same" with the old view left standing
    const r = rig({ same: true }); r.e.start(); await until(() => r.shown.length > 1); r.scene = 'the new thing'; r.err = 'Network request failed'; const n = r.sees.length; await until(() => r.sees.length > n); r.err = ''; await until(() => r.sees.length > n + 1); assert.strictEqual(r.sees[n + 1].fresh, true); await until(() => /the new thing/.test(r.shown[r.shown.length - 1])); r.e.stop(); }
  { const r = rig(); r.e.start(); await until(() => r.shown.length > 1); r.hold = new Promise(() => {}); const t = performance.now(); await until(() => /can't see/.test(r.shown[r.shown.length - 1])); assert.ok(performance.now() - t < 11000 / 50, 'a look that hangs: the old view stops being "now" in seconds, not half a minute'); r.e.stop(); }
  { const r = rig(); r.e.start(); await until(() => r.shown.length > 1); r.pic = null; await until(() => /another app/.test(r.shown[r.shown.length - 1])); r.pic = 'PIC'; r.same = true; await until(() => /a mug/.test(r.shown[r.shown.length - 1])); assert.strictEqual(r.st[r.st.length - 1], 'seeing'); r.e.stop(); }
  for (const [err, says] of [['the Grok subscription is not logged in', /log in to Grok/], ['429 too many', /turning looks away/]]) { const r = rig(); r.e.start(); await until(() => r.shown.length > 1); r.err = err; await until(() => /can't see/.test(r.shown[r.shown.length - 1])); assert.ok(says.test(r.shown[r.shown.length - 1]), `the real reason, not "slow": ${r.shown[r.shown.length - 1]}`); await sleep(300); assert.strictEqual(r.shown.filter((t) => /can't see/.test(t)).length, 1); r.e.stop(); }
  { const r = rig({ same: true }); r.e.start(); await sleep(700); assert.strictEqual(r.shown.length, 2, 'half a minute of the same view is not blindness'); r.e.stop(); }
  { const r = rig({ same: true }); r.e.start(); await until(() => r.shown.length > 1); let go; r.hold = new Promise((f) => { go = f; }); const n = r.sees.length, p = r.e.look('which?'); await until(() => r.sees.slice(n).some((b) => b.question)); r.e.flipped(); r.hold = null; go(); assert.ok(/It says 42/.test(await p)); assert.strictEqual(r.sees.filter((b) => b.question).length, 2, 'turned the camera round mid-look: looked again'); r.e.stop(); }
  { const r = rig({ pic: null }); r.e.start(); await sleep(400); assert.strictEqual(r.sees.length, 0, 'in another app: nothing is sent'); assert.deepStrictEqual(r.shown.filter((t) => /can't see/.test(t)).map((t) => /another app/.test(t)), [true], 'and that is the reason given, from the first moment'); r.e.stop(); }
  { const r = rig(); r.e.start(); r.e.stop(); r.e.start(); await until(() => /a mug/.test(r.shown[r.shown.length - 1])); r.e.stop(); }
  { const r = rig({ same: true }); r.e.start(); await until(() => r.sees.length === 2); const t = performance.now(), k = r.sees.length; r.e.heard(); await until(() => r.sees.length > k); assert.strictEqual(r.sees[k].fresh, true, 'a real look: a label can change without the view changing'); await until(() => r.sees.length > k + 1); assert.strictEqual(r.sees[k + 1].fresh, false); assert.ok(performance.now() - t < 1500 / 50 + 20, 'he starts talking: a look at once'); r.e.stop(); }
  assert.strictEqual(pickSize(['4000x3000', '1920x1080', '1600x1200', '1280x960', '640x480']), '1280x960'); assert.strictEqual(pickSize(['4000x3000', '1440x1080', '640x480']), '1440x1080'); assert.strictEqual(pickSize(['1920x1080', '640x480']), ''); assert.strictEqual(pickSize(null), '');

  // ---- the camera window's shutter: one at a time, files thrown away, a stuck picture given up on ----
  { const S = { setTimeout: (f, ms) => setTimeout(f, ms / 50), clearTimeout, Date: C.Date, Promise, Error, Math, StyleSheet: { create: (x) => x }, AppState: { currentState: 'active' }, FileSystem: {} };
    const code = plain('src/screens/command/LiveCamera.js'); vm.runInNewContext(`${code.slice(0, code.indexOf('function LiveCamera'))}\nthis.api={createShooter}`, S);
    let busy = 0, most = 0, stuck = false, on = true, up = true; const gone = [];
    const cam = { takePictureAsync: async () => { most = Math.max(most, ++busy); await sleep(5); busy--; if (stuck) return new Promise(() => {}); return { uri: `f${gone.length}`, base64: 'PIC' }; } };
    const shoot = S.api.createShooter({ cam: () => cam, ready: () => up, active: () => on, remove: async (u) => { gone.push(u); throw new Error('already gone'); } });
    assert.deepStrictEqual(await Promise.all([shoot(), shoot(), shoot()]), ['PIC', 'PIC', 'PIC']); assert.strictEqual(most, 1); assert.strictEqual(gone.length, 3);
    on = false; assert.strictEqual(await shoot(), null); on = true; stuck = true; await assert.rejects(shoot(), /didn't give a picture/); stuck = false; assert.strictEqual(await shoot(), 'PIC', 'the next one still works');
    up = false; await assert.rejects(shoot(), /hasn't opened/); }

  // ---- the live conversation ----
  const call = async (persona, opts = {}) => {
    const S = { sent: [], spoke: [], cmds: [], errs: [], cmdWait: 0, ttsMs: 15, playMs: 60 };
    class WS { constructor() { S.sock = this; this.readyState = 1; setTimeout(() => { this.onopen(); this.ev({ type: 'session.created' }); }, 2); } send(x) { S.sent.push(JSON.parse(x)); } close() { this.readyState = 3; } ev(o) { return this.onmessage({ data: JSON.stringify(o) }); } }
    WS.OPEN = 1;
    const snd = (uri) => { let cb, t; return { playAsync: async () => { S.spoke.push(uri); t = setTimeout(() => cb && cb({ isLoaded: true, didJustFinish: true }), S.playMs); }, setOnPlaybackStatusUpdate: (f) => { cb = f; }, stopAsync: async () => { clearTimeout(t); S.cut = (S.cut || 0) + 1; }, unloadAsync: async () => {} }; };
    const x = { setTimeout, clearTimeout, setInterval, clearInterval, Date, Promise, console, JSON, Math, Set, AbortController, atob, btoa, WebSocket: WS, LiveAudioStream: { init() {}, on() {}, start() {}, stop() {}, removeAllListeners() {} }, playOpts: (o) => o, speechRate: (v) => v, FileSystem: {},
      loadBackend: async () => ({}), personaSystemPrompt: async (p) => `PROMPT OF ${p}`, queryMemory: async () => 'm', fixNames: (t) => t, textToSpeech: async (t, v, n, o) => { await Promise.race([sleep(S.ttsMs), new Promise((_, no) => o.signal.addEventListener('abort', () => no(new Error('aborted'))))]); return t; }, getLastTtsFailReason: () => '', getPersona: (id) => ({ name: id, elevenlabsVoiceId: 'v' }),
      Audio: { requestPermissionsAsync: async () => ({ status: 'granted' }), setAudioModeAsync: async () => {}, Sound: { createAsync: async ({ uri }) => ({ sound: snd(uri) }) } }, Speech: { speak() {}, stop() {} }, phoneVoiceOpts: () => ({}), phoneText: (t) => t, warmPhoneVoice: async () => {}, voiceForGender: () => ({}), getSetting: async () => 'clear', callAudioModule: null, ARA_VOICE: 'ARA VOICE', getHudState: async () => ({}),
      __imp: async (m) => (/liveEyes/.test(m) ? C.api : { grokLiveToken: async () => 'k', fetchAlerts: async () => [], liveTools: async (p) => { S.toolsFor = p; return '\n\n[HIS COMMANDS]'; }, liveCommand: async (c) => { S.cmds.push(c); await sleep(S.cmdWait); return 'WHAT RAN: ✓'; } }) };
    vm.runInNewContext(`${plain('src/services/realtimeVoice.js')}\nthis.api={startAraLive,stopAraLive,showLive,setLiveEyes,isAraLiveActive,cutLive}`, x);
    await x.api.startAraLive({ persona, onError: (e) => S.errs.push(e.message), ...opts });
    S.ses = S.sent.find((m) => m.type === 'session.update').session; S.sent.length = 0;
    S.ev = (o) => S.sock.ev(o); S.creates = () => S.sent.filter((m) => m.type === 'response.create').length; S.L = x.api;
    S.begin = (id) => S.ev({ type: 'response.created', response: { id } }); S.words = (id, t) => S.ev({ type: 'response.output_audio_transcript.delta', response_id: id, delta: t }); S.end = (id) => S.ev({ type: 'response.done', response: { id } });
    S.tool = (name, args = {}) => S.ev({ type: 'response.function_call_arguments.done', name, call_id: `c-${name}`, arguments: JSON.stringify(args) });
    return S;
  };
  { const S = await call('jarvis', { camera: true });
    assert.ok(/PROMPT OF jarvis[\s\S]*HIS COMMANDS[\s\S]*YOUR EYES ON THIS CALL[\s\S]*LIVE VOICE CALL/.test(S.ses.instructions) && !/ARA VOICE|sultry/.test(S.ses.instructions), 'his own prompt, commands and eyes; none of her voice'); assert.deepStrictEqual(S.ses.tools.map((t) => t.name), ['read_hud', 'run_command', 'query_memory', 'look_at_camera']);
    // what he sees: one note, always the newest, and never a request to speak
    assert.ok(S.L.showLive('one') && S.L.showLive('two')); const [a, b, c] = S.sent; assert.deepStrictEqual([a.item.role, a.item.content[0].text, b.item.content[0].text, c.type, c.item_id], ['system', 'one', 'two', 'conversation.item.delete', a.item.id]); assert.ok(a.item.id !== b.item.id && !S.creates());
    await S.ev({ type: 'error', error: { message: 'Item not found: eyes_1' } }); assert.deepStrictEqual(S.errs, []); await S.ev({ type: 'error', error: { message: 'boom' } }); assert.deepStrictEqual(S.errs, ['boom'], 'a real error still shows');
    // the look tool: camera off, then on
    await S.tool('look_at_camera', { question: 'colour?' }); assert.ok(/camera is off/.test(S.sent.find((m) => m.item && m.item.type === 'function_call_output').item.output));
    let asked = '', heard = 0; S.L.setLiveEyes({ look: async (q) => { asked = q; return 'WHAT YOU SEE: blue'; }, heard: () => { heard++; } });
    await S.tool('look_at_camera', { question: 'colour?' }); assert.strictEqual(asked, 'colour?'); await S.ev({ type: 'input_audio_buffer.speech_started' }); assert.strictEqual(heard, 1, 'his voice brings a fresh look'); await S.L.stopAraLive(); assert.strictEqual(S.L.showLive('late'), false, 'hung up: nothing is sent'); }
  { // a result that lands while he is mid-answer is said after it, not lost and not over it
    const S = await call('jarvis'); S.cmdWait = 30; await S.begin('r1'); S.tool('run_command', { command: '[WORKER_STATUS]' }); S.end('r1'); await S.begin('r2'); await S.words('r2', 'Once there was a ship. '); await sleep(60);
    assert.ok(S.sent.some((m) => m.item && m.item.type === 'function_call_output'), 'the result is in the conversation at once'); assert.strictEqual(S.creates(), 0, 'Grok would drop it now');
    S.end('r2'); await sleep(10); assert.strictEqual(S.creates(), 0, 'he is still being heard'); await until(() => S.creates() === 1); assert.ok(!S.cut, 'nothing was cut off'); await sleep(150); assert.strictEqual(S.creates(), 1, 'once'); await S.L.stopAraLive(); }
  { // a cough brings an answer that is called off: the result is still said (it used to be lost)
    const S = await call('jarvis'); S.tool('run_command', { command: '[X]' }); await S.ev({ type: 'input_audio_buffer.speech_started' }); await sleep(20); await S.ev({ type: 'input_audio_buffer.speech_stopped' }); await S.begin('n1'); await S.ev({ type: 'conversation.item.input_audio_transcription.completed', transcript: '[noise]', item_id: 'i' });
    await S.ev({ type: 'response.done', response: { id: 'n1', status: 'cancelled' } }); await until(() => S.creates() === 1, 4000); await S.begin('a1'); await S.words('a1', 'It is done. '); S.end('a1'); await until(() => S.spoke.includes('It is done.')); await sleep(400); assert.strictEqual(S.creates(), 1, 'and only once'); await S.L.stopAraLive(); }
  { // two results together are one ask; a second call on the same phone starts clean
    const S = await call('jarvis'); S.cmdWait = 20; S.tool('run_command', { command: '[A]' }); S.tool('run_command', { command: '[B]' }); await until(() => S.creates() === 1); await sleep(300); assert.strictEqual(S.creates(), 1); await S.begin('r1'); await S.words('r1', 'Both done. '); S.end('r1'); await sleep(300); assert.strictEqual(S.creates(), 1);
    S.tool('run_command', { command: '[C]' }); await until(() => S.creates() === 2); await S.L.stopAraLive(); }
  { // one command leads straight to the next, with nothing said between: he isn't asked to speak while it is still out
    const S = await call('jarvis'); S.tool('run_command', { command: '[READ_CALENDAR]' }); await until(() => S.creates() === 1); S.cmdWait = 500; await S.begin('r2'); S.tool('run_command', { command: '[CREATE_EVENT]' }); S.end('r2'); await sleep(350); assert.strictEqual(S.creates(), 1, 'the second is still running'); await until(() => S.creates() === 2); await S.begin('r3'); await S.words('r3', 'Dinner is on. '); S.end('r3'); await sleep(300); assert.strictEqual(S.creates(), 2); assert.deepStrictEqual(S.cmds, ['[READ_CALENDAR]', '[CREATE_EVENT]']); await S.L.stopAraLive(); }
  { // a quick one and a slower one together: one ask, once both are back
    const S = await call('jarvis', { camera: true }); S.cmdWait = 300; S.L.setLiveEyes({ look: async () => 'blue', heard() {} }); await S.begin('r1'); S.tool('run_command', { command: '[A]' }); S.tool('look_at_camera', { question: 'colour?' }); S.end('r1'); await sleep(200); assert.strictEqual(S.creates(), 0); await until(() => S.creates() === 1); await S.begin('r2'); await S.words('r2', 'Blue, and done. '); S.end('r2'); await sleep(300); assert.strictEqual(S.creates(), 1); await S.L.stopAraLive(); }
  { // he cuts in on the answer that had it: it isn't said at him again
    const S = await call('jarvis'); S.playMs = 2000; S.tool('run_command', { command: '[A]' }); await until(() => S.creates() === 1); await S.begin('r1'); await S.words('r1', 'Here it is. '); await until(() => S.spoke.length); S.L.cutLive(); await S.ev({ type: 'response.done', response: { id: 'r1', status: 'cancelled' } }); await sleep(400); assert.strictEqual(S.creates(), 1); await S.L.stopAraLive(); }
  { // he speaks first: that answer already has the result
    const S = await call('jarvis'); await S.ev({ type: 'input_audio_buffer.speech_started' }); S.tool('run_command', { command: '[READ_HUD]' }); await sleep(100); assert.strictEqual(S.creates(), 0, 'never over him');
    await S.ev({ type: 'input_audio_buffer.speech_stopped' }); await sleep(50); await S.begin('r5'); await S.words('r5', 'Done, sir. '); S.end('r5'); await sleep(200); assert.strictEqual(S.creates(), 0); await S.L.stopAraLive(); }
  { // whatever he says before a look is heard whole, then the answer: words are never dropped to be quicker
    const S = await call('jarvis', { camera: true }); S.ttsMs = 200; S.L.setLiveEyes({ look: async () => { await sleep(10); return '42'; }, heard() {} }); await S.begin('r1'); await S.words('r1', "Yes, it's live. Let me see. "); S.tool('look_at_camera', { question: 'label?' }); S.end('r1');
    await until(() => S.creates() === 1); await S.begin('r2'); await S.words('r2', "It says 42. "); S.end('r2'); await until(() => S.spoke.includes('It says 42.')); assert.strictEqual(S.spoke.join(' '), "Yes, it's live. Let me see. It says 42."); assert.ok(!S.cut); await S.L.stopAraLive(); }
  { // and a result he was carrying is heard first
    const S = await call('jarvis', { camera: true }); S.L.setLiveEyes({ look: async () => { await sleep(20); return '42'; }, heard() {} }); S.tool('run_command', { command: '[BUILD_STATUS]' }); await until(() => S.creates() === 1); S.ttsMs = 200;
    await S.begin('r1'); await S.words('r1', 'It failed, sir. '); S.tool('look_at_camera', { question: 'label?' }); S.end('r1'); await until(() => S.creates() === 2); assert.deepStrictEqual(S.spoke, ['It failed, sir.'], 'the result he was carrying is heard first'); await S.L.stopAraLive(); }
  { const S = await call('jarvis', { camera: true }); let go; S.L.setLiveEyes({ look: () => new Promise((f) => { go = f; }), heard() {} }); S.ttsMs = 200; await S.begin('r1'); S.tool('look_at_camera', { question: 'label?' }); S.end('r1'); await S.begin('r2'); await S.words('r2', 'Dinner is at seven. '); S.end('r2'); go('42'); await until(() => S.creates() === 1); assert.deepStrictEqual(S.spoke, ['Dinner is at seven.']); await S.L.stopAraLive(); }
  { // his words, and no answer begins: it is asked for, once; one that did begin is left alone, and so is noise
    const S = await call('jarvis'); const hears = (t) => S.ev({ type: 'conversation.item.input_audio_transcription.completed', transcript: t, item_id: 'i' });
    await hears('what is the total?'); await sleep(3500); assert.strictEqual(S.creates(), 0); await until(() => S.creates() === 1); await S.begin('r1'); await S.words('r1', 'Seventy-two. '); S.end('r1'); await sleep(200);
    await hears('thanks'); await S.begin('r2'); await S.words('r2', 'Of course. '); S.end('r2'); await hears('[noise]'); await sleep(4800); assert.strictEqual(S.creates(), 1);
    await hears('and the date?'); await S.begin('r3'); await S.words('r3', 'February ninth. '); S.end('r3'); await until(() => S.spoke.includes('February ninth.')); // the noise before it doesn't cost him his answer
    // an answer with nothing in it is asked for again, and never for ever
    await S.begin('e1'); S.end('e1'); await until(() => S.creates() === 2); for (let i = 0; i < 8; i++) { await S.begin(`e${i + 2}`); S.end(`e${i + 2}`); await sleep(160); } assert.ok(S.creates() <= 12); const k = S.creates(); await sleep(400); assert.ok(S.creates() - k <= 1, 'it stops'); await S.L.stopAraLive(); }
  { const S = await call('ara'); await S.ev({ type: 'conversation.item.input_audio_transcription.completed', transcript: 'what is the total?', item_id: 'i' }); await S.begin('e1'); S.end('e1'); await sleep(4300); assert.strictEqual(S.creates(), 0, 'hers as before'); await S.L.stopAraLive(); }
  { // hung up while it ran: nothing more is sent
    const S = await call('jarvis'); S.cmdWait = 40; S.tool('run_command', { command: '[X]' }); await S.L.stopAraLive(); await sleep(120); assert.strictEqual(S.sent.length, 0); }
  { // everyone else exactly as before: no eyes, no list, results as they come
    for (const p of ['ara', 'doom']) { const S = await call(p, { camera: true }); assert.ok(!/HIS COMMANDS|YOUR EYES/.test(S.ses.instructions) && S.ses.tools.length === 3 && !S.toolsFor, p); assert.strictEqual(S.L.showLive('x'), false); await S.begin('r1'); await S.tool('run_command', { command: '[READ_HUD]' }); assert.strictEqual(S.creates(), 1, `${p}: at once`); await S.ev({ type: 'error', error: { message: 'Item not found: z' } }); assert.strictEqual(S.errs.length, 1); await S.L.stopAraLive(); }
    const S = await call('jarvis'); assert.ok(/HIS COMMANDS/.test(S.ses.instructions) && !/YOUR EYES/.test(S.ses.instructions) && S.ses.tools.length === 3, 'a phone call in the game has no camera on its screen'); await S.L.stopAraLive(); }

  // ---- the routes ----
  process.env.DATABASE_URL = process.env.DATABASE_URL || 'postgres://x:x@127.0.0.1:1/x';
  const express = require('express'); const shared = require('../routes/shared'); const W = require('../workers');
  const st = W.statusText; W.statusText = async () => '#9 "The pool fix" 80%';
  const app = express(); app.use('/shared', express.json({ limit: '25mb' }), shared); const srv = app.listen(0); const base = `http://127.0.0.1:${srv.address().port}/shared`;
  E._setDeps({ chat: async () => 'A plant.' }); console.error = () => {};
  const post = (b) => fetch(`${base}/see`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(b) });
  let r = await post({ call: 'q', image: A, fresh: true }); assert.ok(r.status === 200 && (await r.json()).scene === 'A plant.'); assert.strictEqual((await post({ call: 'q' })).status, 400);
  E._setDeps({ chat: async () => { throw new Error('down'); } }); r = await post({ call: 'q', image: A }); assert.ok(r.status === 503 && /down/.test((await r.json()).error));
  const block = (await (await fetch(`${base}/live-tools?persona=jarvis`)).json()).block;
  for (const t of ['WORKER_START', 'WORKER_STATUS', 'WORKER_SHIP', 'BUILD_REQUEST', 'SEARCH_CODE', 'READ_CODE', 'HEALTH_CHECK', 'SEARCH_WEB', 'RELAY_TO', 'SAVE_NOTE', 'OPEN_SITE']) assert.ok(block.includes(`[${t}`), `${t} is on his list for the call`);
  assert.ok(/The pool fix/.test(block)); assert.strictEqual((await (await fetch(`${base}/live-tools?persona=ara`)).json()).block, '', 'hers is unchanged');
  W.statusText = async () => { throw new Error('no database'); }; assert.ok(/couldn't be read \(no database\)/.test((await (await fetch(`${base}/live-tools?persona=jarvis`)).json()).block), 'says so, never "nothing running"'); W.statusText = st; srv.close(); console.error = ce;

  // ---- the screen ----
  const scr = src('src/screens/CommandScreen.js'), cam = src('src/screens/command/LiveCamera.js');
  assert.ok(/const\[liveCam,setLiveCam\]=useState\(false\)/.test(scr) && /if\(!jarvisLive&&liveCam\)setLiveCam\(false\)/.test(scr), 'off at the start of every call'); assert.ok(/\{jarvisUp&&liveCam&&<LiveCamera /.test(scr)); assert.ok(/onPress=\{jarvisUp\?toggleLiveCam:openCamera\}/.test(scr)); assert.ok(/\{jarvisUp&&!liveCam&&composerVisible&&\([\s\S]{0,200}onPress=\{toggleLiveCam\}/.test(scr), 'the button is on the chat, not off the end of the row');
  assert.ok(/import\{CameraView\}from 'expo-camera'/.test(cam) && /animateShutter=\{false\}/.test(cam) && /facing=\{facing\}/.test(cam));
  // the click on every picture is only silenced by the patch, and the patch is for exactly the version that is installed
  const v = JSON.parse(src('package.json')).dependencies['expo-camera'], patch = src(`patches/expo-camera+${v}.patch`); assert.ok(/^\d+\.\d+\.\d+$/.test(v)); assert.ok(patch.indexOf('+          if (volume != 0) {') > patch.indexOf('if (!animateShutter)'));
  console.log('live eyes ok'); process.exit(0);
})().catch((e) => { console.log(e); process.exit(1); }); // console.error is swapped out above
