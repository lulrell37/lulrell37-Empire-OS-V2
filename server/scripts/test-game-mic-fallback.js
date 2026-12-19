// The game's Telegram mic without the APK's iOS mic grant (owner, 2026-12-13: shipped with no paid APK build).
// When the page can't open the mic (WebView refuses, no getUserMedia, no MediaRecorder) the composer hands over to the
// fallback (the app's own mic, words sent as text) and never throws; the fallback's own failure is a short note.
const assert = require('assert');
const path = require('path');
const fs = require('fs');
const { pathToFileURL } = require('url');

const SRC = path.join(__dirname, '..', '..', 'scratch', 'office-look3', 'src');

function el() {
  const h = {};
  return { h, textContent: '', classList: { toggle() {}, add() {} }, style: {}, dataset: {},
    addEventListener(k, fn) { h[k] = fn; }, setPointerCapture() {}, querySelector() { return null; } };
}
function comp() {
  const mic = el(), span = el(), b = el();
  const c = el();
  c.querySelector = (q) => (q === '.mic' ? mic : q === '.recbar span' ? span : q === '.recbar b' ? b : q === '.recbar .rcx' ? el() : null);
  return { c, mic };
}
const ev = () => ({ preventDefault() {}, stopPropagation() {}, clientX: 10, pointerId: 1 });
const tick = () => new Promise((r) => setTimeout(r, 10));

(async () => {
  const T = await import(pathToFileURL(path.join(SRC, 'tgmedia.js')).href);

  // 1) the WebView refuses the mic (iPhone without the grant, or he said no): fallback gets the error, no throw
  global.window = { MediaRecorder: function () {} };
  Object.defineProperty(global, 'navigator', { value: { mediaDevices: { getUserMedia: () => Promise.reject(Object.assign(new Error('Permission denied'), { name: 'NotAllowedError' })) } }, configurable: true, writable: true });
  let fell = null, toasts = [];
  let { c, mic } = comp();
  T.tapToRecord(c, { onDone: () => assert.fail('nothing recorded'), onFallback: (e) => { fell = e || true; }, toast: (m) => toasts.push(m) });
  mic.h.click(ev()); await tick();
  assert.ok(fell && /Permission denied/.test(fell.message), 'refused mic → fallback with the reason');
  // tapping again after a refusal is not stuck "starting"
  fell = null; mic.h.click(ev()); await tick();
  assert.ok(fell, 'a second press tries again');

  // 2) no getUserMedia at all (old WebView): fallback without an error, no throw
  global.navigator = {};
  fell = null; ({ c, mic } = comp());
  T.tapToRecord(c, { onDone() {}, onFallback: (e) => { fell = e === undefined ? 'none' : e; }, toast: (m) => toasts.push(m) });
  mic.h.click(ev()); await tick();
  assert.strictEqual(fell, 'none');

  // 3) no fallback given (plain browser path): a toast, not a crash
  global.navigator = { mediaDevices: { getUserMedia: () => Promise.reject(new Error('denied')) } };
  toasts = []; ({ c, mic } = comp());
  T.tapToRecord(c, { onDone() {}, toast: (m) => toasts.push(m) });
  mic.h.click(ev()); await tick();
  assert.ok(toasts.some((m) => /Microphone blocked: denied/.test(m)));

  // 4) the game's fallback catches the app mic failing too, and says typing still works
  const ui = fs.readFileSync(path.join(SRC, 'lifeui.js'), 'utf8');
  const fb = ui.slice(ui.indexOf('onFallback: async'), ui.indexOf('this._tgFirst = true; await load()'));
  assert.ok(/await listen\(\{ long: true \}\)/.test(fb) && /catch \(e\) \{ this\.toast\(/.test(fb) && fb.includes('You can still type'), 'listen() failure is caught with a short note');
  assert.ok(/finally \{ this\._listening = false;/.test(fb), 'the mic is never left stuck listening');

  // 5) the app side stays on main: nothing in the game relies on the WebView grant being there
  assert.ok(!/mediaCapturePermissionGrantType/.test(fs.readFileSync(path.join(__dirname, '..', '..', 'src', 'screens', 'GameScreen.js'), 'utf8')),
    'GameScreen.js has no iOS mic grant in this change (no APK build)');

  // 6) the fallback has no time limit either (owner, 2026-12-13): ➤ sends, ✕ cancels, leaving sends; the app's mic waits for him
  assert.ok(/if \(this\._listening\) \{ stopListening\(false\); return; \}/.test(fb), '➤ during the app mic sends it');
  assert.ok(/onCancel: \(\) => \{ if \(this\._listening\) stopListening\(true\); \}/.test(ui), '✕ cancels the app mic');
  assert.ok(/if \(this\._listening\) stopListening\(false\);/.test(ui.slice(ui.indexOf('leaveTg() {'), ui.indexOf('leaveTg() {') + 300)), 'leaving the chat sends it');
  const appjs = fs.readFileSync(path.join(SRC, 'app.js'), 'utf8');
  assert.ok(/long \? 24 \* 3600e3 : 150e3/.test(appjs), 'a long listen waits as long as he talks');
  const gv = fs.readFileSync(path.join(__dirname, '..', '..', 'src', 'services', 'gameVoice.js'), 'utf8');
  assert.ok(/if\(long\)return done;/.test(gv), 'a long take has no time limit and no silence stop');
  assert.ok(/if\(discard==='leave'\)discard=!t\.long;/.test(gv), 'leaving the game sends a long take instead of dropping it');
  assert.ok(/numberOfChannels:1,bitRate:32000/.test(gv), 'a long take is small enough for Whisper (an hour ~14 MB)');
  const gs = fs.readFileSync(path.join(__dirname, '..', '..', 'src', 'screens', 'GameScreen.js'), 'utf8');
  assert.ok(/listen\(\{long:!!m\.long,call:!!m\.call\}\)/.test(gs) && /stopListening\('leave'\)/.test(gs), 'GameScreen passes long and leave through');
  // 7) cancel with no page recording hands over to the fallback's cancel
  global.navigator = {};
  let cancelled = 0; ({ c, mic } = comp());
  const cx = el(); c.querySelector = ((q0) => (q) => (q === '.recbar .rcx' ? cx : q0(q)))(c.querySelector);
  T.tapToRecord(c, { onDone() {}, onFallback() {}, onCancel: () => { cancelled++; }, toast() {} });
  cx.h.click(ev()); assert.strictEqual(cancelled, 1, 'Cancel reaches the app mic');

  console.log('test-game-mic-fallback: ok');
})().catch((e) => { console.error(e); process.exit(1); });
