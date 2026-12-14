// The phone's Telegram, like the real one (owner, 2026-12-13: "The telegram app in the game needs to work like the actual
// telegram… I need to be able to type and speak… can I see the profile pictures of the telegram people?").
//  • Avatars: every chat's real Telegram photo (GET /game/tg/photo/:peerId through his account; a persona bot's own photo
//    GET /game/persona-photo/:id), else the persona's badge (its colour + initials) or the contact's initials, like Telegram.
//  • Hold the mic to record (MediaRecorder in the page), let go to send, slide left to cancel. It goes up to his server
//    (POST /game/tg/voice/:peerId), which sends it from HIS Telegram account as a real voice note: a persona bot handles
//    it exactly like one from his phone (Whisper, the turn, its spoken reply back).
//  • Voice bubbles: ▶ plays a voice or audio message (GET /game/tg/media/:peerId/:msgId, MP3), with its length and progress.
// Photos and audio are fetched with the server key and shown as blob: URLs, so nothing is public. Server text stays escaped.

const esc = (v) => String(v == null ? '' : v).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
export const fmtDur = (s) => { s = Math.max(0, Math.round(Number(s) || 0)); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; };
// "Tarell Burrus" -> "TB", "A.R.A." -> "A", "Mom" -> "M"
export const initials = (name) => { if (/^\s*(\p{L}\.){2,}/u.test(String(name || ''))) return String(name).trim()[0].toUpperCase(); const w = String(name || '').replace(/[^\p{L}\p{N}\s]/gu, ' ').trim().split(/\s+/).filter(Boolean); return ((w[0] || '?')[0] + (w.length > 1 ? w[w.length - 1][0] : '')).toUpperCase(); };
const PALETTE = ['#e17076', '#7bc862', '#e5ca77', '#65aadd', '#a695e7', '#ee7aae', '#6ec9cb', '#faa774'];   // Telegram's own initials colours
export const colorFor = (key) => { let h = 0; for (const c of String(key)) h = (h * 31 + c.charCodeAt(0)) | 0; return PALETTE[Math.abs(h) % PALETTE.length]; };

export const CSS = `
.av{width:40px;height:40px;border-radius:50%;flex:none;display:inline-flex;align-items:center;justify-content:center;font-weight:700;font-size:15px;color:#fff;background-size:cover;background-position:center;overflow:hidden}
.av.sm{width:30px;height:30px;font-size:12px}.av.img{color:transparent}
#phone .li.tgl{display:flex;gap:10px;align-items:center}#phone .li.tgl .tx{flex:1;min-width:0}
#phone .hd .av{margin-left:2px}
#phone .comp .mic{width:42px;min-width:42px;height:42px;border-radius:50%;padding:0;font-size:18px;touch-action:none;-webkit-user-select:none;user-select:none;-webkit-touch-callout:none}
#phone .comp .mic.rec{background:#e03131;color:#fff;animation:micp 1s infinite}@keyframes micp{50%{box-shadow:0 0 0 7px rgba(224,49,49,.25)}}
#phone .comp .recbar{flex:1;display:none;align-items:center;gap:8px;font-size:13px;color:#ffb4b4;padding:0 6px}#phone .comp.recording .recbar{display:flex}#phone .comp.recording input{display:none}#phone .comp.recording .snd{display:none}
#phone .comp .recbar i{width:9px;height:9px;border-radius:50%;background:#e03131;animation:micp 1s infinite}#phone .comp .recbar span{flex:1;text-align:right;color:#8aa4c0;font-size:11px}
.vb{display:flex;align-items:center;gap:8px;min-width:170px}.vb button{width:34px;height:34px;min-width:34px;border-radius:50%;border:0;padding:0;font-size:14px;background:#fff;color:#1f6feb;cursor:pointer}
.mg.them .vb button{background:#3a8ee6;color:#fff}.vb .wv{flex:1;height:22px;display:flex;align-items:center;gap:2px;position:relative}.vb .wv b{flex:1;background:currentColor;opacity:.45;border-radius:1px}
.vb .wv b.on{opacity:1}.vb em{font-style:normal;font-size:11px;opacity:.8;min-width:30px;text-align:right}
`;

// ---- avatars -----------------------------------------------------------------------------------------------------
export class Avatars {
  constructor(api) { this.api = api; this.urls = new Map(); this.wait = new Map(); this.q = []; this.running = 0; }
  // key: 'tg:<peerId>' or 'p:<persona>'; color/text are the fallback badge until (or unless) a photo arrives
  // noPhoto: the server already knows this chat has none (no request, just the badge)
  html(key, name, color, cls = '', noPhoto = false) {
    const u = this.urls.get(key);
    return `<span class="av ${cls}${u ? ' img' : ''}"${noPhoto ? '' : ` data-av="${esc(key)}"`} style="background-color:${esc(color || colorFor(key))}${u ? `;background-image:url(${u})` : ''}">${esc(initials(name))}</span>`;
  }
  // fill every avatar under root that hasn't got its photo yet; at most 4 downloads at once
  fill(root) {
    if (!this.api.linked || !root) return;
    root.querySelectorAll('[data-av]').forEach((el) => {
      const key = el.dataset.av;
      if (this.urls.has(key)) return this.paint(el, this.urls.get(key));
      this.load(key).then((u) => { if (u && el.isConnected) this.paint(el, u); });
    });
  }
  paint(el, u) { if (!u) return; el.style.backgroundImage = `url(${u})`; el.classList.add('img'); }
  load(key) {
    if (this.urls.has(key)) return Promise.resolve(this.urls.get(key));
    if (this.wait.has(key)) return this.wait.get(key);
    const p = new Promise((res) => { this.q.push({ key, res }); this.pump(); });
    this.wait.set(key, p);
    return p;
  }
  pump() {
    while (this.running < 4 && this.q.length) {
      const { key, res } = this.q.shift(); this.running++;
      const [kind, id] = [key.slice(0, key.indexOf(':')), key.slice(key.indexOf(':') + 1)];
      const path = kind === 'p' ? `/game/persona-photo/${encodeURIComponent(id)}` : `/game/tg/photo/${encodeURIComponent(id)}`;
      this.api.raw('GET', path, null, 20000).then((b) => (b && b.size && /^image\//.test(b.type) ? URL.createObjectURL(b) : null), (e) => {
        if (e && e.status && e.status !== 404 && e.status !== 400) console.warn('photo', key, e.message);   // 404 = no photo, keep the badge
        if (!(e && (e.status === 404 || e.status === 400))) { setTimeout(() => { this.wait.delete(key); }, 60e3); return undefined; }   // a blip: try again later
        return null;
      }).then((u) => { if (u !== undefined) { this.urls.set(key, u); this.wait.delete(key); } res(u || null); })
        .finally(() => { this.running--; this.pump(); });
    }
  }
}

// ---- voice messages: playing -------------------------------------------------------------------------------------
const BARS = 26;
// a steady-looking waveform per message (Telegram's own isn't sent to the page): seeded by the message id
const wave = (seed) => { let x = (Number(seed) || 1) * 9301 + 49297; return Array.from({ length: BARS }, () => { x = (x * 9301 + 49297) % 233280; return 25 + Math.round((x / 233280) * 75); }); };
export function voiceHtml(peerId, msg) {
  const a = msg.audio || {};
  return `<div class="vb" data-vb="${esc(peerId)}:${esc(msg.id)}" data-d="${esc(a.duration || 0)}"><button aria-label="Play">▶</button><div class="wv">${wave(msg.id).map((h) => `<b style="height:${h}%"></b>`).join('')}</div><em>${fmtDur(a.duration)}</em></div>`;
}
export class VoicePlayer {
  constructor(api, toast) { this.api = api; this.toast = toast; this.blobs = new Map(); this.audio = null; this.key = null; this.raf = 0; }
  // wire every voice bubble under root (call again after each redraw: the playing one keeps its state)
  wire(root) {
    root.querySelectorAll('[data-vb]').forEach((el) => {
      el.querySelector('button').onclick = (e) => { e.stopPropagation(); this.toggle(el.dataset.vb); };
      if (el.dataset.vb === this.key) this.paint();
    });
  }
  async toggle(key) {
    if (this.key === key && this.audio) { if (this.audio.paused) this.audio.play().catch(() => {}); else this.audio.pause(); return this.paint(); }
    this.stop();
    this.key = key; this.paint(true);
    const [peer, mid] = key.split(':');
    try {
      let url = this.blobs.get(key);
      if (!url) { const b = await this.api.raw('GET', `/game/tg/media/${encodeURIComponent(peer)}/${encodeURIComponent(mid)}`, null, 60000); url = URL.createObjectURL(b); this.blobs.set(key, url); if (this.blobs.size > 40) { const [k0, u0] = this.blobs.entries().next().value; if (k0 !== key) { URL.revokeObjectURL(u0); this.blobs.delete(k0); } } }
      if (this.key !== key) return;   // he tapped another one meanwhile
      const au = new Audio(url); this.audio = au;
      au.onended = () => { this.paint(); this.key = null; this.audio = null; this.paintAll(); };
      au.onpause = au.onplay = () => this.paint();
      await au.play();
      const loop = () => { this.paint(); if (this.audio === au && !au.paused) this.raf = requestAnimationFrame(loop); }; loop();
    } catch (e) { if (this.key === key) { this.key = null; this.audio = null; this.paintAll(); } this.toast("Couldn't play it: " + e.message, 4000); }
  }
  stop() { cancelAnimationFrame(this.raf); if (this.audio) { this.audio.onended = this.audio.onpause = this.audio.onplay = null; this.audio.pause(); } const k = this.key; this.audio = null; this.key = null; if (k) this.paintAll(); }
  paintAll() { document.querySelectorAll('[data-vb]').forEach((el) => this.paintEl(el, false)); }
  paint(loading = false) { document.querySelectorAll('[data-vb]').forEach((el) => this.paintEl(el, el.dataset.vb === this.key, loading)); }
  paintEl(el, mine, loading) {
    const btn = el.querySelector('button'), em = el.querySelector('em'), bars = el.querySelectorAll('.wv b'), d = Number(el.dataset.d) || 0;
    const au = mine ? this.audio : null;
    btn.textContent = mine && loading && !au ? '…' : au && !au.paused ? '❚❚' : '▶';
    const frac = au && au.duration ? au.currentTime / au.duration : 0;
    bars.forEach((b, i) => b.classList.toggle('on', mine && i / bars.length < frac));
    em.textContent = au ? fmtDur(au.paused && !au.currentTime ? d : au.currentTime) : fmtDur(d);
  }
}

// ---- voice messages: recording (hold the mic) ------------------------------------------------------------------
const MIN_MS = 600, MAX_MS = 5 * 60e3, CANCEL_PX = 80;
export function pickMime() {
  const MR = typeof window !== 'undefined' && window.MediaRecorder;
  if (!MR) return null;
  for (const t of ['audio/webm;codecs=opus', 'audio/ogg;codecs=opus', 'audio/webm', 'audio/mp4', 'audio/aac']) { try { if (MR.isTypeSupported && MR.isTypeSupported(t)) return t; } catch (e) {} }
  return '';
}
export const canRecord = () => !!(typeof navigator !== 'undefined' && navigator.mediaDevices && navigator.mediaDevices.getUserMedia && typeof window !== 'undefined' && window.MediaRecorder);

// comp: the composer element (has .mic, .recbar span); onDone(blob, seconds) sends it; onFallback() when the page can't record
export function holdToRecord(comp, { onDone, onFallback, toast, status }) {
  const hint = status || toast;   // "hold the mic" is part of recording: a status line, not a phone alert
  const mic = comp.querySelector('.mic'), label = comp.querySelector('.recbar span'), time = comp.querySelector('.recbar b');
  let rec = null, stream = null, chunks = [], t0 = 0, x0 = 0, timer = 0, cancelled = false, starting = false, held = false;
  const ui = (on) => { comp.classList.toggle('recording', on); mic.classList.toggle('rec', on); };
  const tick = () => { const s = (Date.now() - t0) / 1000; time.textContent = fmtDur(s); if (Date.now() - t0 >= MAX_MS) finish(false); };
  const cleanup = () => { clearInterval(timer); ui(false); if (stream) stream.getTracks().forEach((tr) => tr.stop()); stream = null; rec = null; };
  async function begin(e) {
    e.preventDefault(); held = true;
    if (rec || starting) return;
    if (!canRecord()) return onFallback ? onFallback() : toast('This browser can\'t record voice.', 4000);
    starting = true; cancelled = false; x0 = e.clientX || 0;
    try { stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true } }); }
    catch (err) { starting = false; return onFallback ? onFallback(err) : toast('Microphone blocked: ' + (err && err.message || err), 5000); }
    starting = false;
    if (!held) { stream.getTracks().forEach((tr) => tr.stop()); stream = null; return hint('Hold the 🎤 to record, let go to send.', 3000); }   // let go before the mic opened
    const mime = pickMime();
    try { rec = mime ? new MediaRecorder(stream, { mimeType: mime }) : new MediaRecorder(stream); }
    catch (err) { cleanup(); return toast("Couldn't start recording: " + err.message, 4000); }
    chunks = [];
    rec.ondataavailable = (ev) => { if (ev.data && ev.data.size) chunks.push(ev.data); };
    rec.onstop = () => {
      const ms = Date.now() - t0, type = (rec && rec.mimeType) || mime || 'audio/webm';
      const blob = new Blob(chunks, { type: type.split(';')[0] });
      cleanup();
      if (cancelled) return;
      if (ms < MIN_MS || blob.size < 200) return hint('Hold the 🎤 to record, let go to send.', 3000);
      onDone(blob, ms / 1000);
    };
    t0 = Date.now(); rec.start(250); ui(true); label.textContent = '‹ slide to cancel'; tick(); timer = setInterval(tick, 250);
  }
  function finish(cancel) { held = false; if (!rec) return; cancelled = cancelled || cancel; try { rec.state !== 'inactive' ? rec.stop() : cleanup(); } catch (e) { cleanup(); } }
  function move(e) { if (!rec) return; const dx = (e.clientX || 0) - x0; if (dx < -CANCEL_PX) { cancelled = true; label.textContent = 'release to cancel'; } else if (cancelled && dx > -CANCEL_PX / 2) { cancelled = false; label.textContent = '‹ slide to cancel'; } }
  // the game moves the camera on drags: the mic's own presses never reach it
  const own = (fn) => (e) => { e.stopPropagation(); fn(e); };
  mic.addEventListener('pointerdown', own((e) => { try { mic.setPointerCapture(e.pointerId); } catch (er) {} begin(e); }));
  mic.addEventListener('pointermove', own(move));
  mic.addEventListener('pointerup', own(() => finish(false)));
  mic.addEventListener('pointercancel', own(() => finish(true)));
  mic.addEventListener('contextmenu', (e) => e.preventDefault());
  return { cancel: () => finish(true), get recording() { return !!rec; } };
}
