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
  assert.ok(/await listen\(\)/.test(fb) && /catch \(e\) \{ this\.toast\(/.test(fb) && fb.includes('You can still type'), 'listen() failure is caught with a short note');
  assert.ok(/finally \{ this\._listening = false; \}/.test(fb), 'the mic is never left stuck listening');

  // 5) the app side stays on main: nothing in the game relies on the WebView grant being there
  assert.ok(!/mediaCapturePermissionGrantType/.test(fs.readFileSync(path.join(__dirname, '..', '..', 'src', 'screens', 'GameScreen.js'), 'utf8')),
    'GameScreen.js has no iOS mic grant in this change (no APK build)');

  console.log('test-game-mic-fallback: ok');
})().catch((e) => { console.error(e); process.exit(1); });
