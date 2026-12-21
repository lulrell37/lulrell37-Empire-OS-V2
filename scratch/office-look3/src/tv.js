// TVs that really turn on (owner, 2026-12-21: "the tv should actually turn on if i watch tv… tv should turn on and have channels").
// A TV is a spot (amenities.js / neighborPlans.js 'tv': x, z, box, go). On, a lit picture sits on its glass: the screen is found in
// the scene (the model's 'tv_screen' part inside the spot's box), and a picture plane is laid 3 mm in front of it, the exact size of
// the glass, on the side that faces the room. The plane is its own mesh, so the light/full furniture swap (estateProps.js) never
// loses it. The picture is drawn on a canvas, 15 times a second while the TV is in view: each channel is its own programme, with the
// station's mark in the corner, and the channel number for two seconds after a change. Turning on: the picture opens from a line.
import * as THREE from 'three';

export const CHANNELS = [
  { id: 'news', n: 2, name: 'W.I.R.E. News', menu: '📰 W.I.R.E. News' },
  { id: 'sports', n: 4, name: 'Empire Sports', menu: '🏈 Empire Sports' },
  { id: 'toons', n: 7, name: 'Toon Town', menu: '🎨 Cartoons' },
  { id: 'cook', n: 9, name: 'The Kitchen', menu: '🍳 Cooking show' },
  { id: 'nature', n: 11, name: 'Wild Earth', menu: '🏔 Nature' },
  { id: 'music', n: 13, name: 'Empire Beats', menu: '🎵 Music videos' },
];
export const GAME = { id: 'game', n: 0, name: 'Console', menu: '🎮 Video games' };
const W = 320, H = 180;
const HEADS = ['Markets steady as the week opens', 'City council approves new transit line', 'Storm system moves up the coast tonight',
  'Local business owners see strong holiday sales', 'Tech stocks lead a late rally', 'Weekend forecast: clear and cool'];

export class TVs {
  constructor(scene) { this.scene = scene; this.on = new Map(); this.t = 0; this.headlines = HEADS.slice(); }
  key(s) { return Math.round(s.x * 10) + ':' + Math.round(s.z * 10); }
  isOn(s) { return this.on.has(this.key(s)); }
  channelOf(s) { const o = this.on.get(this.key(s)); return o ? o.ch : null; }
  // the TV's glass: the screen part of a TV model inside its box (any part whose material is called *screen*), as its world box
  glass(s, baseY = 0) {
    const b = s.box; if (!b) return null; const lo = new THREE.Vector3(Math.min(b[0], b[3]) - .3, baseY + Math.min(b[1], b[4]) - .3, Math.min(b[2], b[5]) - .3),
      hi = new THREE.Vector3(Math.max(b[0], b[3]) + .3, baseY + Math.max(b[1], b[4]) + 1.2, Math.max(b[2], b[5]) + .3), area = new THREE.Box3(lo, hi);
    let best = null; const bb = new THREE.Box3();
    this.scene.traverse((o) => {
      if (!o.isMesh || !o.visible && !o.parent) return; const m = o.material; if (!m || Array.isArray(m) || !/screen/i.test(m.name || '')) return;
      bb.setFromObject(o); if (bb.isEmpty() || !area.intersectsBox(bb)) return; const sz = bb.getSize(new THREE.Vector3()); const a = sz.x * sz.y + sz.z * sz.y;
      if (!best || a > best.a) best = { box: bb.clone(), a };
    });
    if (best) return best.box;
    // a TV with no screen part: the front of its box, the upper three-quarters (a set with a stand)
    const y0 = baseY + Math.min(b[1], b[4]), y1 = baseY + Math.max(b[1], b[4]); return new THREE.Box3(new THREE.Vector3(Math.min(b[0], b[3]) + .05, y0 + (y1 - y0) * .3, Math.min(b[2], b[5])), new THREE.Vector3(Math.max(b[0], b[3]) - .05, y1 - .05, Math.max(b[2], b[5])));
  }
  turnOn(s, ch = 'news', baseY = 0) {
    const k = this.key(s); let o = this.on.get(k);
    if (!o) {
      const g = this.glass(s, baseY); if (!g) return false;
      const c = document.createElement('canvas'); c.width = W; c.height = H; const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 4;
      const mat = new THREE.MeshBasicMaterial({ map: tex, toneMapped: false, polygonOffset: true, polygonOffsetFactor: -2 });
      const sz = g.getSize(new THREE.Vector3()), c0 = g.getCenter(new THREE.Vector3()), alongX = sz.x >= sz.z;
      const plane = new THREE.Mesh(new THREE.PlaneGeometry(alongX ? sz.x : sz.z, sz.y), mat); plane.name = 'tv-picture'; plane.renderOrder = 2;
      // which face looks into the room: toward where you stand to watch it (the spot's go point)
      const gx = s.go ? s.go[0] : c0.x, gz = s.go ? s.go[1] : c0.z + 1;
      if (alongX) { const f = Math.sign(gz - c0.z) || 1; plane.position.set(c0.x, c0.y, c0.z + f * (sz.z / 2 + .003)); plane.rotation.y = f > 0 ? 0 : Math.PI; }
      else { const f = Math.sign(gx - c0.x) || 1; plane.position.set(c0.x + f * (sz.x / 2 + .003), c0.y, c0.z); plane.rotation.y = f > 0 ? Math.PI / 2 : -Math.PI / 2; }
      this.scene.add(plane); o = { s, plane, c, ctx: c.getContext('2d'), tex, ch, since: this.t, chAt: this.t, seed: Math.random() * 1000, last: -1 };
      this.on.set(k, o);
    } else if (o.ch !== ch) { o.ch = ch; o.chAt = this.t; }
    o.ch = ch; this.draw(o, true); return true;
  }
  setChannel(s, ch) { const o = this.on.get(this.key(s)); if (!o || o.ch === ch) return; o.ch = ch; o.chAt = this.t; }
  next(s, dir = 1) { const o = this.on.get(this.key(s)); if (!o) return null; const L = CHANNELS, i = L.findIndex((c) => c.id === o.ch); const n = L[((i < 0 ? 0 : i + dir) + L.length) % L.length]; this.setChannel(s, n.id); return n; }
  turnOff(s) { const k = this.key(s), o = this.on.get(k); if (!o) return; this.scene.remove(o.plane); o.plane.geometry.dispose(); o.plane.material.dispose(); o.tex.dispose(); this.on.delete(k); }
  offAll() { for (const o of [...this.on.values()]) this.turnOff(o.s); }
  // every frame: redraw the lit screens near the camera, 15 times a second
  update(dt, cam, me) {
    this.t += dt;
    for (const o of this.on.values()) {
      const pp = o.plane.position; if (cam && pp.distanceTo(cam.position) > 40 && !(me && Math.hypot(pp.x - me.x, pp.z - me.z) < 30)) continue;   // out of view: not redrawn
      if (this.t - o.last < 1 / 15) continue; this.draw(o);
    }
  }
  draw(o, force) {
    o.last = this.t; const x = o.ctx, t = this.t - o.since + o.seed, ch = o.ch;
    x.save(); x.clearRect(0, 0, W, H);
    (PROG[ch] || PROG.news)(x, t, this);
    // the station's mark, and the number after a change
    const info = ch === 'game' ? GAME : CHANNELS.find((c) => c.id === ch);
    if (info && ch !== 'game') { x.globalAlpha = .55; x.fillStyle = '#fff'; x.font = 'bold 9px sans-serif'; x.textAlign = 'right'; x.fillText(info.name.toUpperCase(), W - 8, 14); x.globalAlpha = 1; }
    if (info && this.t - o.chAt < 2 && ch !== 'game') { x.fillStyle = '#7CFC9A'; x.font = 'bold 26px monospace'; x.textAlign = 'left'; x.shadowColor = '#000'; x.shadowBlur = 4; x.fillText(String(info.n).padStart(2, '0'), 12, 30); x.shadowBlur = 0; }
    // power-on: the picture opens out of a bright line in the first half second
    const age = this.t - o.since; if (age < .5) { const k = age / .5, h = Math.max(2, H * k * k); x.fillStyle = '#000'; x.fillRect(0, 0, W, (H - h) / 2); x.fillRect(0, (H + h) / 2, W, (H - h) / 2); x.fillStyle = `rgba(255,255,255,${(1 - k) * .8})`; x.fillRect(0, (H - h) / 2, W, h); }
    // the glass: a faint sheen across the top
    const g = x.createLinearGradient(0, 0, W * .6, H); g.addColorStop(0, 'rgba(255,255,255,.07)'); g.addColorStop(.5, 'rgba(255,255,255,0)'); x.fillStyle = g; x.fillRect(0, 0, W, H);
    x.restore(); o.tex.needsUpdate = true;
  }
}

const rnd = (n) => { const s = Math.sin(n * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); };
// ---- the programmes. Each draws one frame of its channel at time t (seconds).
const PROG = {
  news(x, t, tv) {
    // the studio: a deep blue set with a city skyline behind the desk, the anchor at the desk, a lower third and a ticker
    let g = x.createLinearGradient(0, 0, 0, H); g.addColorStop(0, '#0b1d3a'); g.addColorStop(1, '#16335f'); x.fillStyle = g; x.fillRect(0, 0, W, H);
    for (let i = 0; i < 26; i++) { const bx = i * 13 - 4, bh = 30 + rnd(i) * 55; x.fillStyle = '#0e274b'; x.fillRect(bx, 118 - bh, 11, bh); x.fillStyle = 'rgba(255,214,120,.5)'; for (let w = 0; w < bh / 7; w++) if (rnd(i * 31 + w) > .45) x.fillRect(bx + 2 + (w % 2) * 5, 118 - bh + 4 + w * 6, 2, 2); }
    x.fillStyle = 'rgba(30,140,255,.25)'; x.fillRect(0, 60, W, 2);
    // the anchor: head, shoulders and suit, softly breathing; mouth moving while speaking
    const cx = 160, br = Math.sin(t * 1.6) * .8; x.fillStyle = '#1b1f2a'; x.beginPath(); x.ellipse(cx, 136 + br, 46, 30, 0, Math.PI, 0); x.fill();
    x.fillStyle = '#f2f2f2'; x.beginPath(); x.moveTo(cx - 9, 108 + br); x.lineTo(cx + 9, 108 + br); x.lineTo(cx, 126 + br); x.fill(); x.fillStyle = '#8b1e2b'; x.fillRect(cx - 2, 112 + br, 4, 13);
    x.fillStyle = '#8d5a3b'; x.fillRect(cx - 6, 96 + br, 12, 12); x.beginPath(); x.ellipse(cx, 86 + br, 14, 17, 0, 0, Math.PI * 2); x.fill();
    x.fillStyle = '#1a1210'; x.beginPath(); x.ellipse(cx, 75 + br, 14.5, 8, 0, Math.PI, 0); x.fill();
    x.fillStyle = '#20140f'; const m = (Math.sin(t * 11) * Math.sin(t * 3.7) + 1) * 1.6; x.fillRect(cx - 4, 94 + br, 8, 1 + m);
    x.fillStyle = '#fff'; x.fillRect(cx - 7, 84 + br, 4, 2); x.fillRect(cx + 3, 84 + br, 4, 2);
    // the desk
    g = x.createLinearGradient(0, 128, 0, 150); g.addColorStop(0, '#d9e2ef'); g.addColorStop(1, '#7d8ea8'); x.fillStyle = g; x.fillRect(60, 128, 200, 20);
    // lower third and ticker
    const head = tv.headlines[Math.floor(t / 7) % tv.headlines.length];
    x.fillStyle = '#c8102e'; x.fillRect(0, 140, 62, 16); x.fillStyle = '#fff'; x.font = 'bold 10px sans-serif'; x.textAlign = 'left'; x.fillText('BREAKING', 6, 152);
    x.fillStyle = 'rgba(245,245,250,.95)'; x.fillRect(62, 140, W - 62, 16); x.fillStyle = '#0b1d3a'; x.font = 'bold 9.5px sans-serif'; x.fillText(head, 68, 151.5, W - 74);
    x.fillStyle = '#0a0f1c'; x.fillRect(0, 158, W, 22); x.fillStyle = '#ffd24a'; x.font = '9px sans-serif';
    const tick = tv.headlines.join('   •   ') + '   •   '; const tw = x.measureText(tick).width, off = (t * 40) % tw; x.fillText(tick + tick, 4 - off, 172);
  },
  sports(x, t) {
    // a football field from the stands: green stripes in perspective, yard lines, players running a play, a score bug
    x.fillStyle = '#1f3d18'; x.fillRect(0, 0, W, 40); for (let i = 0; i < 60; i++) { x.fillStyle = `hsl(${rnd(i) * 360},40%,${30 + rnd(i + 9) * 30}%)`; x.fillRect(rnd(i + 3) * W, 6 + rnd(i + 5) * 28, 3, 4); }
    for (let r = 0; r < 14; r++) { const y0 = 40 + r * r * .72, y1 = 40 + (r + 1) * (r + 1) * .72; x.fillStyle = r % 2 ? '#2f7d2a' : '#348a2e'; x.fillRect(0, y0, W, y1 - y0 + 1); }
    x.strokeStyle = 'rgba(255,255,255,.8)'; x.lineWidth = 1; const pan = Math.sin(t * .2) * 30;
    for (let i = -6; i < 7; i++) { const xb = 160 + i * 52 + pan; x.beginPath(); x.moveTo(160 + i * 20 + pan * .4, 40); x.lineTo(xb, H); x.stroke(); }
    for (let p = 0; p < 22; p++) { const team = p < 11, ph = t * .5 + p, px = 160 + pan * .7 + (rnd(p) - .5) * 220 + Math.sin(ph) * 14 + (team ? 1 : -1) * ((t * 6) % 60 - 30) * .4, py = 70 + rnd(p + 40) * 90;
      const s = .5 + (py - 40) / 140; x.fillStyle = team ? '#f2f2f2' : '#b3121c'; x.fillRect(px - 2 * s, py - 7 * s, 4 * s, 7 * s); x.fillStyle = team ? '#c9a227' : '#eeeeee'; x.beginPath(); x.arc(px, py - 8.5 * s, 2 * s, 0, 7); x.fill(); x.fillStyle = '#222'; x.fillRect(px - 2 * s, py, 1.5 * s, 3 * s); x.fillRect(px + .5 * s, py, 1.5 * s, 3 * s); }
    x.fillStyle = 'rgba(8,12,24,.9)'; x.fillRect(8, 150, 170, 20); x.fillStyle = '#fff'; x.font = 'bold 10px sans-serif'; x.textAlign = 'left';
    const q = Math.floor(t / 60) % 4 + 1, clk = 900 - Math.floor(t * 3) % 900; x.fillText(`EMP  ${14 + (Math.floor(t / 23) % 3) * 7}   DMV  ${10 + (Math.floor(t / 31) % 2) * 3}   Q${q}  ${Math.floor(clk / 60)}:${String(clk % 60).padStart(2, '0')}`, 14, 163);
  },
  toons(x, t) {
    // a bright cartoon: rolling hills, a sun with a face, two round characters chasing across, bouncing
    let g = x.createLinearGradient(0, 0, 0, H); g.addColorStop(0, '#6ec6ff'); g.addColorStop(1, '#c9ecff'); x.fillStyle = g; x.fillRect(0, 0, W, H);
    x.fillStyle = '#ffd400'; x.beginPath(); x.arc(270, 34, 18, 0, 7); x.fill(); x.fillStyle = '#222'; x.beginPath(); x.arc(264, 31, 2, 0, 7); x.arc(276, 31, 2, 0, 7); x.fill(); x.strokeStyle = '#222'; x.lineWidth = 1.5; x.beginPath(); x.arc(270, 36, 7, .2, Math.PI - .2); x.stroke();
    for (let i = 0; i < 3; i++) { x.fillStyle = 'rgba(255,255,255,.95)'; const cx = ((t * 12 + i * 120) % 380) - 30; x.beginPath(); x.arc(cx, 30 + i * 10, 10, 0, 7); x.arc(cx + 12, 26 + i * 10, 13, 0, 7); x.arc(cx + 26, 30 + i * 10, 9, 0, 7); x.fill(); }
    x.fillStyle = '#5cc35a'; x.beginPath(); x.moveTo(0, H); for (let i = 0; i <= W; i += 8) x.lineTo(i, 128 + Math.sin(i * .03 + 1) * 10); x.lineTo(W, H); x.fill();
    x.fillStyle = '#3fa63f'; x.beginPath(); x.moveTo(0, H); for (let i = 0; i <= W; i += 8) x.lineTo(i, 146 + Math.sin(i * .05 + 3) * 7); x.lineTo(W, H); x.fill();
    const run = (t * 70) % 420 - 50, ch = (c, col, d, sz) => { const bx = run - d, by = 132 - Math.abs(Math.sin(t * 8 + d)) * 18; x.fillStyle = 'rgba(0,0,0,.15)'; x.beginPath(); x.ellipse(bx, 150, sz * .9, 3, 0, 0, 7); x.fill();
      x.fillStyle = col; x.beginPath(); x.arc(bx, by, sz, 0, 7); x.fill(); x.fillStyle = '#fff'; x.beginPath(); x.arc(bx + sz * .35, by - sz * .25, sz * .32, 0, 7); x.fill(); x.fillStyle = '#111'; x.beginPath(); x.arc(bx + sz * .45, by - sz * .25, sz * .14, 0, 7); x.fill();
      x.strokeStyle = '#111'; x.lineWidth = 1.4; x.beginPath(); x.arc(bx + sz * .2, by + sz * .2, sz * .35, .1, Math.PI * .8); x.stroke(); };
    ch(0, '#ff5f7e', 0, 13); ch(1, '#8a5cff', 55, 10);
  },
  cook(x, t) {
    // a cooking show: tiled wall, the host's hands at a pan on the hob, steam and sizzle, a title card now and then
    x.fillStyle = '#efe7da'; x.fillRect(0, 0, W, H); x.strokeStyle = '#dcd2c2'; for (let i = 0; i < W; i += 20) { x.beginPath(); x.moveTo(i, 0); x.lineTo(i, 100); x.stroke(); } for (let j = 0; j < 100; j += 10) { x.beginPath(); x.moveTo(0, j); x.lineTo(W, j); x.stroke(); }
    let g = x.createLinearGradient(0, 100, 0, H); g.addColorStop(0, '#5a4a3a'); g.addColorStop(1, '#3a2e24'); x.fillStyle = g; x.fillRect(0, 100, W, 80);
    x.fillStyle = '#1b1b1b'; x.beginPath(); x.ellipse(160, 138, 70, 20, 0, 0, 7); x.fill(); x.fillStyle = '#ff4b1f'; x.globalAlpha = .5 + Math.sin(t * 9) * .15; x.beginPath(); x.ellipse(160, 140, 56, 14, 0, 0, 7); x.fill(); x.globalAlpha = 1;
    x.fillStyle = '#2b2b2f'; x.beginPath(); x.ellipse(160, 128, 58, 15, 0, 0, 7); x.fill(); x.fillStyle = '#3b3b40'; x.beginPath(); x.ellipse(160, 126, 52, 12, 0, 0, 7); x.fill(); x.fillStyle = '#222'; x.fillRect(214, 122, 60, 7);
    for (let i = 0; i < 9; i++) { const a = rnd(i) * 6.28, r = 10 + rnd(i + 3) * 30, jx = Math.sin(t * 7 + i) * 1.5; x.fillStyle = ['#e8b04a', '#3e8e41', '#d9461e', '#f2e6b8'][i % 4]; x.beginPath(); x.ellipse(160 + Math.cos(a) * r + jx, 126 + Math.sin(a) * r * .25, 6, 3, a, 0, 7); x.fill(); }
    for (let i = 0; i < 10; i++) { const p = (t * .6 + i / 10) % 1; x.fillStyle = `rgba(255,255,255,${.35 * (1 - p)})`; x.beginPath(); x.arc(140 + rnd(i) * 40 + Math.sin(p * 6 + i) * 6, 118 - p * 90, 6 + p * 14, 0, 7); x.fill(); }
    const hx = 160 + Math.sin(t * 2.2) * 20; x.fillStyle = '#7a4a2e'; x.beginPath(); x.ellipse(hx, 104, 13, 8, -.3, 0, 7); x.fill(); x.fillStyle = '#fff'; x.fillRect(hx - 30, 92, 24, 10); x.fillStyle = '#c9a227'; x.fillRect(hx + 4, 96, 34, 3);
    if (Math.floor(t / 9) % 3 === 0) { x.fillStyle = 'rgba(160,30,30,.9)'; x.fillRect(0, 12, 150, 22); x.fillStyle = '#fff'; x.font = 'bold 11px serif'; x.textAlign = 'left'; x.fillText('Tonight: Shrimp Stir-Fry', 8, 27); }
  },
  nature(x, t) {
    // a slow nature film: a mountain range at golden hour, mist, an eagle gliding, a river below
    let g = x.createLinearGradient(0, 0, 0, H); g.addColorStop(0, '#f6b26b'); g.addColorStop(.5, '#f9d9a6'); g.addColorStop(1, '#8fb3c9'); x.fillStyle = g; x.fillRect(0, 0, W, H);
    x.fillStyle = 'rgba(255,240,200,.9)'; x.beginPath(); x.arc(230, 70, 16, 0, 7); x.fill();
    const pan = t * 3, ridge = (col, base, amp, f, sh) => { x.fillStyle = col; x.beginPath(); x.moveTo(0, H); for (let i = 0; i <= W; i += 4) { const u = (i + pan * sh) * f; x.lineTo(i, base - (Math.abs(Math.sin(u)) * amp + Math.sin(u * 3.1) * amp * .25)); } x.lineTo(W, H); x.fill(); };
    ridge('#9b8fb0', 100, 46, .018, .2); ridge('#6f6a8a', 120, 38, .027, .45); ridge('#3f4f5a', 140, 30, .04, .8);
    x.fillStyle = 'rgba(255,255,255,.18)'; for (let i = 0; i < 5; i++) x.fillRect(0, 112 + i * 6, W, 3);
    x.fillStyle = '#2d4a3a'; x.fillRect(0, 150, W, 30); x.fillStyle = 'rgba(150,200,230,.8)'; x.beginPath(); x.moveTo(0, 168); for (let i = 0; i <= W; i += 8) x.lineTo(i, 164 + Math.sin(i * .05 + t) * 2); x.lineTo(W, 176); x.lineTo(0, 176); x.fill();
    const ex = (t * 18) % 400 - 40, ey = 50 + Math.sin(t * .7) * 8, wf = Math.sin(t * 4) * 3; x.strokeStyle = '#2a1f16'; x.lineWidth = 2; x.beginPath(); x.moveTo(ex - 12, ey - wf); x.quadraticCurveTo(ex - 5, ey - 3, ex, ey); x.quadraticCurveTo(ex + 5, ey - 3, ex + 12, ey - wf); x.stroke();
  },
  music(x, t) {
    // a music video: stage lights sweeping a dark stage, a singer at the mic, an equaliser along the bottom
    x.fillStyle = '#07040c'; x.fillRect(0, 0, W, H);
    for (let i = 0; i < 4; i++) { const a = Math.sin(t * (.7 + i * .2) + i) * .6, hue = (t * 40 + i * 90) % 360; x.fillStyle = `hsla(${hue},90%,60%,.22)`; x.beginPath(); x.moveTo(40 + i * 80, 0); x.lineTo(40 + i * 80 + Math.sin(a) * 160 - 40, H); x.lineTo(40 + i * 80 + Math.sin(a) * 160 + 40, H); x.fill(); }
    const beat = Math.abs(Math.sin(t * 4)), sx = 160 + Math.sin(t * 1.3) * 8; x.fillStyle = '#111'; x.beginPath(); x.ellipse(sx, 136, 22, 34, 0, Math.PI, 0); x.fill(); x.fillRect(sx - 14, 120, 28, 40);
    x.fillStyle = '#6b4226'; x.beginPath(); x.arc(sx, 92 - beat * 2, 11, 0, 7); x.fill(); x.fillStyle = '#0d0d0d'; x.beginPath(); x.arc(sx, 87 - beat * 2, 11.5, Math.PI, 0); x.fill();
    x.strokeStyle = '#aaa'; x.lineWidth = 1.5; x.beginPath(); x.moveTo(sx + 10, 100); x.lineTo(sx + 18, 160); x.stroke(); x.fillStyle = '#333'; x.beginPath(); x.arc(sx + 9, 99, 3, 0, 7); x.fill();
    for (let i = 0; i < 32; i++) { const h = 6 + Math.abs(Math.sin(t * 6 + i * .7) * Math.sin(t * 2.3 + i * .3)) * 26; x.fillStyle = `hsl(${280 - i * 6},90%,60%)`; x.fillRect(i * 10 + 1, H - h, 8, h); }
    if (Math.floor(t / 12) % 2 === 0) { x.fillStyle = 'rgba(255,255,255,.85)'; x.font = 'bold 10px sans-serif'; x.textAlign = 'left'; x.fillText('NOVA — "Midnight in the Empire"', 10, 22); }
  },
  game(x, t) {
    // the console: a racing game. A road running into the distance, the stripes rushing by, other cars, his car, speed and lap
    let g = x.createLinearGradient(0, 0, 0, 80); g.addColorStop(0, '#2a6fdb'); g.addColorStop(1, '#a9d3ff'); x.fillStyle = g; x.fillRect(0, 0, W, 80);
    x.fillStyle = '#4a6b3a'; x.beginPath(); x.moveTo(0, 80); for (let i = 0; i <= W; i += 10) x.lineTo(i, 70 - Math.abs(Math.sin(i * .02 + t * .1)) * 18); x.lineTo(W, 80); x.fill();
    const curve = Math.sin(t * .4) * 60; x.fillStyle = '#3c7d2b'; x.fillRect(0, 80, W, 100);
    for (let r = 0; r < 40; r++) { const z = r / 40, y = 80 + z * z * 100, w = 20 + z * z * 300, cx = 160 + curve * (1 - z) * (1 - z), band = Math.floor(z * z * 30 - t * 14) % 2 === 0;
      x.fillStyle = band ? '#d9d9d9' : '#c0392b'; x.fillRect(cx - w / 2 - w * .06, y, w * 1.12, 3.2); x.fillStyle = '#505055'; x.fillRect(cx - w / 2, y, w, 3.2); if (band) { x.fillStyle = '#f5f5f5'; x.fillRect(cx - w * .01, y, w * .02, 3.2); } }
    for (let i = 0; i < 3; i++) { const z = ((t * .25 + i / 3) % 1), y = 80 + z * z * 100, s = .2 + z * z * 1.4, cx = 160 + curve * (1 - z) * (1 - z) + (i - 1) * 40 * s; x.fillStyle = ['#e67e22', '#8e44ad', '#16a085'][i]; x.fillRect(cx - 12 * s, y - 8 * s, 24 * s, 9 * s); x.fillStyle = '#111'; x.fillRect(cx - 12 * s, y, 5 * s, 3 * s); x.fillRect(cx + 7 * s, y, 5 * s, 3 * s); }
    const sway = Math.sin(t * 1.7) * 10; x.fillStyle = '#c0141c'; x.beginPath(); x.moveTo(140 + sway, 172); x.lineTo(180 + sway, 172); x.lineTo(176 + sway, 152); x.lineTo(144 + sway, 152); x.fill(); x.fillStyle = '#3a1013'; x.fillRect(148 + sway, 154, 24, 6); x.fillStyle = '#111'; x.fillRect(136 + sway, 166, 8, 8); x.fillRect(176 + sway, 166, 8, 8);
    x.fillStyle = 'rgba(0,0,0,.55)'; x.fillRect(W - 92, H - 34, 84, 26); x.fillStyle = '#7CFC9A'; x.font = 'bold 14px monospace'; x.textAlign = 'right'; x.fillText(String(Math.round(168 + Math.sin(t * .9) * 22)) + ' mph', W - 14, H - 15);
    x.fillStyle = '#fff'; x.font = 'bold 10px sans-serif'; x.textAlign = 'left'; x.fillText(`LAP ${Math.floor(t / 40) % 3 + 1}/3   POS ${Math.floor(t / 17) % 4 + 1}/8`, 10, 18);
  },
};
