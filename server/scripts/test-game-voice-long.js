// node server/scripts/test-game-voice-long.js — the game's Telegram voice notes (owner, 2026-12-13: "it sent before I was
// finished... it didn't even send... There should be no limit to how long I talk, and it should go through either way").
// 1) tap to start / tap to send / cancel, a timer, no length limit (tgmedia.js tapToRecord)
// 2) any length goes up in parts, each retried, sent once (tgmedia.js uploadVoice + api.js + routes/game.js + voiceUpload.js)
// 3) a long recording converts and sends with no length cap (tgUser.sendVoice on a file)
// 4) a voice note that still can't go stays in the chat with Retry (lifeui.js tgChat)
const assert = require('assert');
const fs = require('fs');
const os = require('os');
const path = require('path');
const express = require('express');
const { pathToFileURL } = require('url');

process.env.TG_VOICE_UP_DIR = fs.mkdtempSync(path.join(os.tmpdir(), 'voice-up-test-'));
const SRC = path.join(__dirname, '..', '..', 'scratch', 'office-look3', 'src');
const t = require('../tgUser');
const game = require('../routes/game');
const vu = require('../voiceUpload');

const ORIG_ERR = console.error;
const tick = (ms = 5) => new Promise((r) => setTimeout(r, ms));

// ---- fake browser pieces for the recorder --------------------------------------------------------------------
function el() {
  const h = {};
  return { h, textContent: '', title: '', classList: { on: new Set(), toggle(k, v) { v ? this.on.add(k) : this.on.delete(k); }, add(k) { this.on.add(k); } }, style: {}, dataset: {},
    addEventListener(k, fn) { (h[k] = h[k] || []).push(fn); }, fire(k) { (h[k] || []).forEach((f) => f({ preventDefault() {}, stopPropagation() {}, clientX: 0, pointerId: 1 })); } };
}
function composer() {
  const mic = el(), b = el(), cx = el(), c = el();
  mic.textContent = '🎤';
  c.querySelector = (q) => (q === '.mic' ? mic : q === '.recbar b' ? b : q === '.recbar .rcx' ? cx : null);
  return { c, mic, b, cx };
}
let recorders = [];
class FakeRecorder {
  constructor(stream, o) { this.stream = stream; this.mimeType = (o && o.mimeType) || 'audio/webm'; this.state = 'inactive'; recorders.push(this); }
  static isTypeSupported(t) { return t === 'audio/webm;codecs=opus'; }
  start(slice) { this.state = 'recording'; this.slice = slice; }
  stop() { this.state = 'inactive'; this.ondataavailable({ data: new Blob([Buffer.alloc(5000, 3)]) }); setTimeout(() => this.onstop(), 0); }
}
let tracks = [];
const fakeStream = () => { const tr = { stopped: false, stop() { this.stopped = true; } }; tracks.push(tr); return { getTracks: () => [tr] }; };

// ---- the server: game routes over a fake Telegram account -----------------------------------------------------
let sent = [], ffArgs = [], ffFail = null, ffSecs = '00:00:03.48', ffDelay = 0;
class FakeClient {
  constructor() { this.session = { save: () => 'S' }; }
  setLogLevel() {} async connect() { this.connected = true; } async disconnect() { this.connected = false; } async checkAuthorization() { return true; } addEventHandler() {}
  async getMe() { return { firstName: 'Tarell' }; }
  async sendFile(peer, o) { sent.push({ peer: String(peer), o }); return { id: 100 + sent.length }; }
}
const Api = { DocumentAttributeAudio: function (o) { Object.assign(this, o); } };
const CustomFile = function (name, size, p, buffer) { Object.assign(this, { name, size, path: p, buffer }); };
t._setDeps({
  query: async (sql) => (/SELECT session/.test(sql) ? { rows: [{ session: 'S' }] } : { rows: [] }),
  getSetting: async () => JSON.stringify({ id: 12345, hash: 'a'.repeat(32) }),
  setSetting: async () => {}, isOn: async () => true, tellAra: () => {}, bots: () => ({}),
  ffmpeg: async (args, input, opts) => {
    ffArgs.push({ args, input, opts, bytes: input && input.file ? fs.readFileSync(input.file) : input });
    if (ffDelay) await tick(ffDelay);
    if (ffFail) throw new Error(ffFail);
    return { out: Buffer.alloc(500, 1), log: `size= 9kB time=${ffSecs} bitrate` };
  },
  lib: () => ({ TelegramClient: FakeClient, Api, StringSession: function () {}, NewMessage: function () {}, computeCheck: async () => '', getPeerId: (p) => p, CustomFile }),
});
game._setDeps({ roster: () => ({}), tg: () => ({ botFor: () => null }), tgUser: () => t });

// a flaky proxy in front of the parts route: fail the Nth part request once with a 502
let failNext = 0, partHits = 0, dropPart = null;
const app = express();
app.use(express.json({ limit: '25mb' }));
app.use('/game/tg/voice/:peer/part', (req, res, next) => { partHits++; if (failNext > 0) { failNext--; return res.status(502).json({ error: 'bad gateway' }); } next(); });
app.use('/game', game);
const srv = app.listen(0);
const base = `http://127.0.0.1:${srv.address().port}`;

(async () => {
  console.error = () => {};
  const T = await import(pathToFileURL(path.join(SRC, 'tgmedia.js')).href);
  global.location = { hash: '', protocol: 'file:', pathname: '/' };
  global.history = { replaceState() {} };
  const { Api: GameApi } = await import(pathToFileURL(path.join(SRC, 'api.js')).href);
  const api = new GameApi(new URLSearchParams()); api.setLink(base, 'tok');
  await t.connect();

  // ---------- 1) recorder: one tap starts, timer, one tap sends, cancel discards, no cap ----------
  global.window = { MediaRecorder: FakeRecorder };
  global.MediaRecorder = FakeRecorder;
  Object.defineProperty(global, 'navigator', { value: { mediaDevices: { getUserMedia: async () => fakeStream() } }, configurable: true, writable: true });
  const realNow = Date.now; let now = 1e12; Date.now = () => now;
  let done = [], toasts = [];
  let { c, mic, b, cx } = composer();
  const r = T.tapToRecord(c, { onDone: (blob, s) => done.push({ blob, s }), toast: (m) => toasts.push(m) });
  mic.fire('pointerdown');                              // pressing alone does nothing (never hold-to-record)
  await tick(); assert.strictEqual(recorders.length, 0, 'a press is not a recording');
  mic.fire('click'); await tick();
  assert.strictEqual(recorders.length, 1, 'one tap starts it'); assert.ok(r.recording);
  assert.ok(c.classList.on.has('recording') && mic.textContent === '➤', 'the mic becomes Send while recording');
  now += 2 * 3600e3;                                    // two hours of talk: nothing stops it by itself
  await tick(600);
  assert.ok(r.recording && recorders[0].state === 'recording', 'no length limit');
  assert.strictEqual(b.textContent, '120:00', 'the timer shows how long');
  mic.fire('click'); await tick();
  assert.strictEqual(done.length, 1, 'one tap sends'); assert.ok(done[0].s >= 7200, 'its length goes with it');
  assert.ok(!r.recording && mic.textContent === '🎤' && tracks[0].stopped, 'mic closed after sending');
  // cancel throws it away
  mic.fire('click'); await tick(); now += 30e3; cx.fire('click'); await tick();
  assert.strictEqual(done.length, 1, 'Cancel never sends'); assert.ok(!r.recording && tracks[1].stopped);
  // a tap-tap under a second is not sent, and says why
  mic.fire('click'); await tick(); now += 200; mic.fire('click'); await tick();
  assert.strictEqual(done.length, 1); assert.ok(toasts.some((m) => /Too short/.test(m)));
  // the mic dying mid-recording (another app took it) still sends what was said
  mic.fire('click'); await tick(); now += 60e3; tracks[tracks.length - 1].onended(); await tick();
  assert.strictEqual(done.length, 2, 'a dropped mic still sends the recording');
  // leaving the chat mid-recording: send() (lifeui.leaveTg) delivers it
  mic.fire('click'); await tick(); now += 5e3; r.send(); await tick();
  assert.strictEqual(done.length, 3, 'leaving the chat sends, never drops');
  Date.now = realNow;

  // ---------- 2) any size goes up in parts, a failed part is retried, sent once ----------
  const big = new Blob([Buffer.alloc(T.PART * 9 + 12345, 7)], { type: 'audio/webm' });   // ~18 MB: over the old 16 MB wall
  const up = T.newUploadId();
  failNext = 1;                                          // the first part hits a 502 once
  const pct = [];
  let res = await T.uploadVoice(api, '777001', big, 3900, up, (f) => pct.push(f), { gap: 1 });
  assert.strictEqual(sent.length, 1, 'sent once'); assert.strictEqual(res.ok, true);
  assert.strictEqual(pct[pct.length - 1], 1, 'progress reaches 100%');
  assert.ok(ffArgs[0].input.file, 'the server converts from disk, not one huge request');
  assert.strictEqual(ffArgs[0].bytes.length, big.size, 'every byte arrived, in order');
  assert.ok(ffArgs[0].bytes.equals(Buffer.from(await big.arrayBuffer())), 'parts joined in order');
  assert.ok(ffArgs[0].opts.timeoutMs > 90e3, 'a long recording gets longer to convert');
  assert.strictEqual(sent[0].o.voiceNote, true);
  // asking again with the same id (the phone timed out waiting, then Retry) answers without a second send
  res = await T.uploadVoice(api, '777001', big, 3900, up, () => {}, { gap: 1 });
  assert.strictEqual(sent.length, 1, 'a retry of a sent upload never sends twice');

  // ---------- 3) an hour+ converts with no length cap ----------
  ffSecs = '01:05:00.00';
  sent = []; ffArgs = [];
  res = await T.uploadVoice(api, '777001', new Blob([Buffer.alloc(50000, 2)]), 3900, T.newUploadId(), () => {}, { gap: 1 });
  assert.strictEqual(res.duration, 3900, 'an hour and five minutes is sent');
  assert.strictEqual(sent[0].o.attributes[0].duration, 3900);

  // ---------- 4) it can't go: the error comes back, the parts stay, Retry sends it once ----------
  ffSecs = '00:00:10.00'; sent = []; ffArgs = [];
  ffFail = 'ffmpeg 1: something broke';
  const up2 = T.newUploadId(), blob2 = new Blob([Buffer.alloc(T.PART + 10, 5)]);
  await assert.rejects(T.uploadVoice(api, '777001', blob2, 10, up2, () => {}, { gap: 1 }), /couldn't read that recording/);
  assert.strictEqual(sent.length, 0);
  ffFail = null; const hitsBefore = partHits;
  res = await T.uploadVoice(api, '777001', blob2, 10, up2, () => {}, { gap: 1, have: [0, 1] });
  assert.strictEqual(sent.length, 1, 'Retry sends it'); assert.strictEqual(partHits, hitsBefore, 'parts were kept: nothing re-uploaded');
  // the server lost a part: done says which, the page re-sends only that one
  const up3 = T.newUploadId();
  const blob3 = new Blob([Buffer.alloc(T.PART * 3, 9)]);
  for (let i = 0; i < 3; i++) await api.raw('POST', `/game/tg/voice/777001/part?up=${up3}&i=${i}&n=3`, blob3.slice(i * T.PART, (i + 1) * T.PART));
  fs.rmSync(path.join(process.env.TG_VOICE_UP_DIR, up3, '1'));
  sent = []; const h2 = partHits;
  await T.uploadVoice(api, '777001', blob3, 30, up3, () => {}, { gap: 1, have: [0, 1, 2] });
  assert.strictEqual(sent.length, 1); assert.strictEqual(partHits - h2, 1, 'only the missing part went again');
  // two finishes at once (a retry while the first is still converting) = one send
  sent = []; ffDelay = 50;
  const up4 = T.newUploadId();
  await api.raw('POST', `/game/tg/voice/777001/part?up=${up4}&i=0&n=1`, new Blob([Buffer.alloc(3000, 1)]));
  const [a1, a2] = await Promise.all([api.raw('POST', `/game/tg/voice/777001/done?up=${up4}&n=1&seconds=3`), api.raw('POST', `/game/tg/voice/777001/done?up=${up4}&n=1&seconds=3`)]);
  assert.strictEqual(sent.length, 1, 'never sent twice'); assert.strictEqual(a1.id, a2.id); ffDelay = 0;

  // ---------- 5) bad input is refused plainly (never a crash, never a send) ----------
  for (const [q, re] of [['up=..%2F..&i=0&n=1', /bad voice upload id/], ['up=abcdefgh12&i=5&n=2', /part number/], ['up=abcdefgh12&i=0&n=0', /part count/]]) {
    await assert.rejects(api.raw('POST', `/game/tg/voice/777001/part?${q}`, new Blob([Buffer.alloc(300)])), (e) => e.status === 400 && re.test(e.message));
  }
  await assert.rejects(api.raw('POST', `/game/tg/voice/777001/part?up=abcdefgh13&i=0&n=1`, new Blob([Buffer.alloc(9.5 * 1024 * 1024)])), (e) => (e.status === 400 || e.status === 413) && /too big/.test(e.message));
  await assert.rejects(api.raw('POST', `/game/tg/voice/777001/done?up=zzzzzzzzzz&n=2`), (e) => e.status === 400 && /missing parts 0, 1/.test(e.message) && Array.isArray(e.missing));
  // old one-request upload (an older page) still works
  sent = [];
  const old = await fetch(`${base}/game/tg/voice/777001?seconds=3`, { method: 'POST', headers: { 'content-type': 'audio/webm' }, body: Buffer.alloc(4000, 7) });
  assert.strictEqual(old.status, 200); assert.strictEqual(sent.length, 1);
  // sweep removes only old uploads
  const oldDir = path.join(process.env.TG_VOICE_UP_DIR, 'oldoldoldold'); fs.mkdirSync(oldDir); fs.writeFileSync(path.join(oldDir, '0'), 'x');
  const past = (Date.now() - vu.KEEP_MS - 60e3) / 1000; fs.utimesSync(oldDir, past, past);
  const keep = path.join(process.env.TG_VOICE_UP_DIR, 'newnewnewnew'); fs.mkdirSync(keep);
  vu.sweep(); assert.ok(!fs.existsSync(oldDir) && fs.existsSync(keep), 'old uploads swept, fresh kept');

  // ---------- 6) the chat: tap-to-record wired, failures kept with Retry, leaving sends ----------
  const ui = fs.readFileSync(path.join(SRC, 'lifeui.js'), 'utf8');
  const tm = fs.readFileSync(path.join(SRC, 'tgmedia.js'), 'utf8');
  assert.ok(!/holdToRecord/.test(ui + tm), 'no hold-to-record left');
  assert.ok(!/MAX_MS/.test(tm), 'no recording time limit');
  assert.ok(/this\.rec = tapToRecord\(comp/.test(ui) && /class="rcx">✕ Cancel</.test(ui), 'tap to record + a Cancel button');
  assert.ok(/didn't send: \$\{esc\(x\.err\)\}<br><button class="vretry">↻ Retry<\/button>/.test(ui), 'a failed voice note stays in the chat with Retry');
  assert.ok(/uploadVoice\(this\.api, id, x\.blob, x\.secs, x\.up/.test(ui), 'Retry reuses the same upload id (never sent twice)');
  assert.ok(/leaveTg\(\) \{ if \(this\.rec\) \{ if \(this\.rec\.recording\) this\.rec\.send\(\)/.test(ui), 'leaving the chat sends the recording');

  console.error = ORIG_ERR;
  srv.close(); fs.rmSync(process.env.TG_VOICE_UP_DIR, { recursive: true, force: true });
  console.log('test-game-voice-long: ok');
})().catch((e) => { console.error = ORIG_ERR; console.error(e); srv.close(); process.exit(1); });
