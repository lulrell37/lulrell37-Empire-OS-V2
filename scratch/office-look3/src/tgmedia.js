// The phone's Telegram, like the real one (owner, 2026-12-13: "The telegram app in the game needs to work like the actual
// telegram… I need to be able to type and speak… can I see the profile pictures of the telegram people?").
//  • Avatars: every chat's real Telegram photo (GET /game/tg/photo/:peerId through his account; a persona bot's own photo
//    GET /game/persona-photo/:id), else the persona's badge (its colour + initials) or the contact's initials, like Telegram.
//  • Tap the mic to record (MediaRecorder in the page; a timer runs, no length limit), tap ➤ to send, ✕ to cancel. It goes
//    up to his server in parts (POST /game/tg/voice/:peerId/part, /done; retried, kept with Retry if it can't go), which sends it from HIS Telegram account as a real voice note: a persona bot handles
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
#phone .comp .recbar .rcx{flex:none;border:0;border-radius:12px;padding:5px 10px;font-size:12px;background:#2c3a4e;color:#ffd0d0;cursor:pointer}
.mg.vfail{background:#5a1f24!important}.mg.vfail button{margin-top:6px;border:0;border-radius:10px;padding:5px 10px;font-size:12px;background:#fff;color:#a32;cursor:pointer}
#phone .comp .recbar i{width:9px;height:9px;border-radius:50%;background:#e03131;animation:micp 1s infinite}#phone .comp .recbar span{flex:1;text-align:right;color:#8aa4c0;font-size:11px}
.vb{display:flex;align-items:center;gap:8px;min-width:170px}.vb button{width:34px;height:34px;min-width:34px;border-radius:50%;border:0;padding:0;font-size:14px;background:#fff;color:#1f6feb;cursor:pointer}
.mg.them .vb button{background:#3a8ee6;color:#fff}.vb .wv{flex:1;height:22px;display:flex;align-items:center;gap:2px;position:relative}.vb .wv b{flex:1;background:currentColor;opacity:.45;border-radius:1px}
.vb .wv b.on{opacity:1}.vb em{font-style:normal;font-size:11px;opacity:.8;min-width:30px;text-align:right}
.mg[data-mid]{cursor:pointer}.rx{display:flex;flex-wrap:wrap;gap:4px;margin-top:5px}.rx button{border:0;border-radius:11px;padding:2px 8px;font-size:13px;background:rgba(255,255,255,.14);color:inherit;cursor:pointer}.rx button.mine{background:#ffd24a;color:#1a1a1a}
.rxbar{display:flex;flex-wrap:wrap;gap:2px;background:#22303f;border-radius:20px;padding:4px 8px;max-width:270px;box-shadow:0 6px 18px rgba(0,0,0,.45)}.rxbar.me{align-self:flex-end}.rxbar.them{align-self:flex-start}.rxbar button{border:0;background:none;font-size:21px;padding:4px 5px;cursor:pointer;border-radius:10px}.rxbar button.mine{background:rgba(255,210,74,.35)}
`;

// ---- reactions (owner, 2026-12-19: "telegram in the game should be able to react to messages") --------------------
// Emoji every Telegram account may use. One reaction of his per message, as in the real app; the same one again takes it off.
export const REACTIONS = ['👍', '❤', '🔥', '🤣', '😁', '👏', '🙏', '💯', '🎉', '🤔', '😢', '👎'];
export const reactHtml = (rs) => (rs && rs.length ? `<div class="rx">${rs.map((r) => `<button data-rx="${esc(r.emoji)}" class="${r.mine ? 'mine' : ''}">${esc(r.emoji)}${r.count > 1 ? ' ' + esc(r.count) : ''}</button>`).join('')}</div>` : '');
export function reacted(rs, emoji) {
  const had = (rs || []).find((r) => r.mine), out = (rs || []).map((r) => (r.mine ? { ...r, mine: false, count: r.count - 1 } : { ...r })).filter((r) => r.count > 0);
  if (had && had.emoji === emoji) return out;
  const r = out.find((x) => x.emoji === emoji); if (r) { r.count++; r.mine = true; } else out.push({ emoji, count: 1, mine: true });
  return out;
}
export function wireReactions(box, msgs, pick) {
  const by = (el) => msgs.find((m) => String(m.id) === el.dataset.mid);
  box.querySelectorAll('.mg[data-mid]').forEach((el) => { el.onclick = (e) => {
    const m = by(el); if (!m) return;
    const chip = e.target.closest('[data-rx]'); if (chip) { e.stopPropagation(); return pick(m, chip.dataset.rx); }
    if (e.target.closest('button') || String(getSelection && getSelection() || '')) return;
    const open = box.querySelector('.rxbar'), same = open && open.previousElementSibling === el; if (open) open.remove(); if (same) return;
    const bar = document.createElement('div'); bar.className = 'rxbar ' + (m.out ? 'me' : 'them'); const mine = ((m.reactions || []).find((r) => r.mine) || {}).emoji;
    bar.innerHTML = REACTIONS.map((x) => `<button data-e="${x}" class="${x === mine ? 'mine' : ''}">${x}</button>`).join('');
    el.after(bar); bar.scrollIntoView({ block: 'nearest' }); bar.querySelectorAll('button').forEach((b) => { b.onclick = (ev) => { ev.stopPropagation(); bar.remove(); pick(m, b.dataset.e); }; });
  }; });
}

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

// ---- voice messages: recording (tap to start, tap to send) ------------------------------------------------------
// Owner's standing rule (2026-12-13): one tap to start (never hold), a timer while recording, one tap to send and a cancel
// button. No length limit ("There should be no limit to how long I talk"): nothing stops a recording but his own tap on
// send or cancel (or leaving the chat, which keeps nothing).
const MIN_MS = 600;
export function pickMime() {
  const MR = typeof window !== 'undefined' && window.MediaRecorder;
  if (!MR) return null;
  for (const t of ['audio/webm;codecs=opus', 'audio/ogg;codecs=opus', 'audio/webm', 'audio/mp4', 'audio/aac']) { try { if (MR.isTypeSupported && MR.isTypeSupported(t)) return t; } catch (e) {} }
  return '';
}
export const canRecord = () => !!(typeof navigator !== 'undefined' && navigator.mediaDevices && navigator.mediaDevices.getUserMedia && typeof window !== 'undefined' && window.MediaRecorder);

// comp: the composer element (has .mic, .recbar b (timer), .recbar .rcx (cancel)); onDone(blob, seconds) sends it;
// onFallback() when the page can't record. The mic button turns into Send (➤) while recording.
export function tapToRecord(comp, { onDone, onFallback, onCancel, toast, status }) {
  const hint = status || toast;   // "too short" is part of recording: a status line, not a phone alert (job #443)
  const mic = comp.querySelector('.mic'), time = comp.querySelector('.recbar b'), cx = comp.querySelector('.recbar .rcx');
  let rec = null, stream = null, chunks = [], t0 = 0, timer = 0, cancelled = false, starting = false;
  const idle = mic.textContent || '🎤';
  const ui = (on) => { comp.classList.toggle('recording', on); mic.classList.toggle('rec', on); mic.textContent = on ? '➤' : idle; mic.title = on ? 'Send voice message' : 'Tap to record a voice message'; };
  const tick = () => { time.textContent = fmtDur((Date.now() - t0) / 1000); };
  const cleanup = () => { clearInterval(timer); timer = 0; ui(false); if (stream) stream.getTracks().forEach((tr) => tr.stop()); stream = null; rec = null; };
  async function begin() {
    if (rec || starting) return;
    if (!canRecord()) return onFallback ? onFallback() : toast('This browser can\'t record voice.', 4000);
    starting = true; cancelled = false;
    try { stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true } }); }
    catch (err) { starting = false; return onFallback ? onFallback(err) : toast('Microphone blocked: ' + (err && err.message || err), 5000); }
    starting = false;
    if (cancelled) { stream.getTracks().forEach((tr) => tr.stop()); stream = null; return; }   // he left before the mic opened
    const mime = pickMime();
    try { rec = mime ? new MediaRecorder(stream, { mimeType: mime }) : new MediaRecorder(stream); }
    catch (err) { cleanup(); return toast("Couldn't start recording: " + err.message, 4000); }
    chunks = [];
    const mine = rec;
    rec.ondataavailable = (ev) => { if (ev.data && ev.data.size) chunks.push(ev.data); };
    rec.onstop = () => {
      const ms = Date.now() - t0, type = (mine && mine.mimeType) || mime || 'audio/webm';
      const blob = new Blob(chunks, { type: type.split(';')[0] });
      chunks = [];
      cleanup();
      if (cancelled) return;
      if (ms < MIN_MS || blob.size < 200) return hint('Too short to send. Tap 🎤, talk, then tap ➤.', 3000);
      onDone(blob, ms / 1000);
    };
    // the recorder or the mic dying (another app took it, the WebView paused) still sends what was recorded
    rec.onerror = () => finish(false);
    stream.getTracks().forEach((tr) => { tr.onended = () => finish(false); });
    t0 = Date.now(); rec.start(1000); ui(true); tick(); timer = setInterval(tick, 500);
  }
  function finish(cancel) { if (cancel) cancelled = true; if (!rec) return; try { rec.state !== 'inactive' ? rec.stop() : cleanup(); } catch (e) { cleanup(); } }
  // the game moves the camera on drags: the mic's own presses never reach it
  const own = (fn) => (e) => { e.preventDefault(); e.stopPropagation(); fn(e); };
  mic.addEventListener('pointerdown', (e) => e.stopPropagation());
  mic.addEventListener('click', own(() => (rec ? finish(false) : begin())));
  if (cx) { cx.addEventListener('pointerdown', (e) => e.stopPropagation()); cx.addEventListener('click', own(() => (rec || starting ? finish(true) : onCancel && onCancel()))); }
  mic.addEventListener('contextmenu', (e) => e.preventDefault());
  return { cancel: () => finish(true), send: () => finish(false), get recording() { return !!rec; } };
}

// ---- voice messages: uploading (any length) -------------------------------------------------------------------
// A recording goes up in PART bytes at a time (each part retried), then the server joins and sends it
// (POST /game/tg/voice/:peer/part, /done; server/voiceUpload.js). Retrying the whole thing with the same `up` never sends
// twice and only re-sends the parts the server is missing. Throws when it couldn't send; the chat shows Retry.
export const PART = 2 * 1024 * 1024;
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
export const newUploadId = () => (Date.now().toString(36) + Math.random().toString(36).slice(2, 10)).slice(0, 24);
async function tries(fn, n, gap) {
  let last;
  for (let k = 0; k < n; k++) {
    try { return await fn(); } catch (e) { last = e; if (e && e.status >= 400 && e.status < 500 && e.status !== 408 && e.status !== 429) throw e; if (k < n - 1) await wait(gap * (k + 1)); }
  }
  throw last;
}
export async function uploadVoice(api, peerId, blob, secs, up, onProgress = () => {}, opts = {}) {
  const gap = opts.gap == null ? 1500 : opts.gap;
  const n = Math.max(1, Math.ceil(blob.size / PART));
  const base = `/game/tg/voice/${encodeURIComponent(peerId)}`;
  const sendPart = (i) => tries(() => api.raw('POST', `${base}/part?up=${up}&i=${i}&n=${n}`, blob.slice(i * PART, Math.min(blob.size, (i + 1) * PART), 'application/octet-stream'), 120000), 4, gap);
  const skip = new Set(opts.have || []);
  for (let i = 0; i < n; i++) { if (!skip.has(i)) await sendPart(i); onProgress((i + 1) / n); }
  // converting an hour of talk takes the server a few minutes: wait for it; a retry joins the same send
  const done = () => api.raw('POST', `${base}/done?up=${up}&n=${n}&seconds=${encodeURIComponent((Number(secs) || 0).toFixed(1))}`, null, 20 * 60e3);
  for (let round = 0; ; round++) {
    try { return await tries(done, 3, gap); }
    catch (e) {
      const miss = e && e.status === 400 && /missing part/.test(e.message) ? (e.missing || null) : null;
      if (!miss || round >= 2) throw e;
      for (const i of (miss.length ? miss : [...Array(n).keys()])) await sendPart(i);   // the server lost some: send them again
    }
  }
}
