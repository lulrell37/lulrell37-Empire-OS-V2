// The whole world on one map (owner, 2026-12-22: "i want the map button at the top to display the whole map of the entire world";
// then "ok cool these look good": the world plan he approved IS this map now). The Places button opens it full screen: the plan's
// land, river, lake, bay, mountains, every area (built ones solid, the ones still to build dashed and marked COMING, the ones that
// move marked MOVING HERE), the road network, the Metro, a pin for every place (tap a built one = go there; a coming one says so),
// and a gold arrow where he is, turned the way he faces. Drag to move it, pinch or the wheel to zoom, ◎ for the whole world.
// The slow part (land, water, roads: planArt.drawBase) is kept in a picture and only repainted once he stops moving; names, pins
// and his arrow are drawn fresh on top, 5 times a second. 2D canvas only: no images, no download, nothing in the 3D scene.
import { drawBase, drawMarks } from './planArt.js';
import { overRoads } from './wayfind.js';

const CSS = `#wmap{position:fixed;inset:0;z-index:60;display:none;background:#0a0d13}
#wmap canvas{position:absolute;inset:0;width:100%;height:100%;touch-action:none;cursor:grab}
#wmap .wh{position:absolute;left:max(12px,var(--sal,0px));top:max(10px,var(--sat,0px));font:800 15px system-ui;color:#f2e6c8;letter-spacing:.06em;pointer-events:none;text-shadow:0 1px 3px #000;background:rgba(8,10,15,.72);padding:7px 11px;border-radius:10px}
#wmap .wh small{display:block;font:600 11px system-ui;color:#aab4c6;letter-spacing:0;margin-top:2px}
#wmap .wb{position:absolute;right:max(10px,var(--sar,0px));display:flex;flex-direction:column;gap:6px}
#wmap .wb button{width:38px;height:38px;border-radius:50%;border:1px solid rgba(255,255,255,.18);background:rgba(20,26,38,.9);color:#e8ecf4;font:700 17px system-ui;padding:0}
#wmap .wx{top:max(10px,var(--sat,0px))}#wmap .wz{bottom:max(12px,var(--sab,0px))}
#wmap .wt{position:absolute;left:50%;bottom:max(16px,var(--sab,0px));transform:translateX(-50%);background:rgba(8,10,15,.88);color:#eef2f8;font:600 13px system-ui;padding:8px 14px;border-radius:12px;display:none;pointer-events:none;max-width:80vw;text-align:center}`;

const CORE = [-1900, -1250, 1100, 800];   // what it opens on: the city and everything round it

export class WorldMap {
  // plan: the worldPlan module; pins: [{name,icon,x,z,state,go}]; net: the game's road network (drawn inside built areas up close);
  // here(): {x,z,yaw} on the plan, or null; go(id): travel there
  constructor({ plan, pins, net, built, here, go, mark, way }) {
    Object.assign(this, { plan, pins, net, built: built || [], here, go, mark, way });
    if (!document.getElementById('wmap-css')) { const s = document.createElement('style'); s.id = 'wmap-css'; s.textContent = CSS; document.head.appendChild(s); }
    const el = this.el = document.createElement('div'); el.id = 'wmap';
    el.innerHTML = `<canvas></canvas><div class="wh">EMPIRE · THE WORLD<small>Tap anywhere to set a waypoint · dashed = coming</small></div>
<div class="wb wx"><button data-a="x" aria-label="Close map">✕</button></div><div class="wb wz"><button data-a="in" aria-label="Zoom in">＋</button><button data-a="out" aria-label="Zoom out">－</button><button data-a="fit" aria-label="The whole world">◎</button></div><div class="wt"></div>`;
    document.body.appendChild(el); this.cv = el.querySelector('canvas'); this.ctx = this.cv.getContext('2d'); this.toastEl = el.querySelector('.wt');
    this.base = document.createElement('canvas'); this.bview = null; this.far = null;
    el.querySelectorAll('[data-a]').forEach(b => b.onclick = e => { e.stopPropagation(); const a = b.dataset.a;
      if (a === 'x') this.close(); else if (a === 'fit') this.fitTo(this.plan.EXTENT); else { this.glide(a === 'in' ? 1.6 : 1 / 1.6); } });
    this.view = { cx: 0, cz: 0, s: 1 };
    this.wire(); this.onResize = () => { if (this.open_) { this.bview = null; this.draw(); } }; addEventListener('resize', this.onResize);
  }
  get isOpen() { return !!this.open_; }
  open() { this.open_ = true; this.el.style.display = 'block'; this.fitTo(CORE); this.tick(); }
  close() { this.open_ = false; this.el.style.display = 'none'; cancelAnimationFrame(this.raf); clearTimeout(this.rt); this.rt = 0; }
  toggle() { this.open_ ? this.close() : this.open(); }
  tick() { if (!this.open_) return; this.draw(); this.raf = requestAnimationFrame(() => setTimeout(() => this.tick(), 200)); }   // 5 a second: his arrow moves
  // the whole world painted once and kept: always there behind the sharp layer, so zooming out or dragging never shows black while it paints
  // (owner, 2026-12-23: "when i zoom out… its black then it fills in. i need more fluid")
  paintFar() { const [x0, z0, x1, z1] = this.plan.EXTENT, mx = (x1 - x0) * .45, mz = (z1 - z0) * .45, X0 = x0 - mx, Z0 = z0 - mz, w = x1 - x0 + 2 * mx, h = z1 - z0 + 2 * mz, s = 2200 / Math.max(w, h);
    const f = document.createElement('canvas'); f.width = Math.ceil(w * s); f.height = Math.ceil(h * s); drawBase(f.getContext('2d'), this.plan, x => (x - X0) * s, z => (z - Z0) * s, s, f.width, f.height); this.far = { cv: f, X0, Z0, s }; }
  fitTo([x0, z0, x1, z1]) { const W = innerWidth, H = innerHeight, pad = 24;
    this.view = { cx: (x0 + x1) / 2, cz: (z0 + z1) / 2, s: Math.min((W - pad * 2) / (x1 - x0), (H - pad * 2) / (z1 - z0)) };
    const [e0, f0, e1, f1] = this.plan.EXTENT; this.minS = Math.min((W - 48) / (e1 - e0), (H - 48) / (f1 - f0)) * .9; this.draw(); }
  // world → screen. North (−z) up, east (+x) right, as on the minimap and the street signs.
  sx(x, v = this.view) { return innerWidth / 2 + (x - v.cx) * v.s; }
  sz(z, v = this.view) { return innerHeight / 2 + (z - v.cz) * v.s; }
  zoomAt(f, px, py) { const v = this.view, s = Math.max(this.minS || 0, Math.min(8, v.s * f));
    const wx = v.cx + (px - innerWidth / 2) / v.s, wz = v.cz + (py - innerHeight / 2) / v.s;
    v.s = s; v.cx = wx - (px - innerWidth / 2) / s; v.cz = wz - (py - innerHeight / 2) / s; this.draw(); }
  // the buttons zoom smoothly instead of jumping
  glide(f) { const s0 = this.view.s, t0 = performance.now(); cancelAnimationFrame(this.gr); const go = () => { const k = Math.min(1, (performance.now() - t0) / 260), e = k * (2 - k); this.zoomAt(s0 * Math.pow(f, e) / this.view.s, innerWidth / 2, innerHeight / 2); if (k < 1 && this.open_) this.gr = requestAnimationFrame(go); }; go(); }
  wire() {
    const cv = this.cv, pts = new Map(); let moved = 0, pinch = 0;
    cv.addEventListener('pointerdown', e => { cv.setPointerCapture(e.pointerId); pts.set(e.pointerId, [e.clientX, e.clientY]); moved = 0;
      if (pts.size === 2) { const [a, b] = [...pts.values()]; pinch = Math.hypot(a[0] - b[0], a[1] - b[1]); } });
    cv.addEventListener('pointermove', e => { const p = pts.get(e.pointerId); if (!p) return;
      if (pts.size === 1) { const dx = e.clientX - p[0], dy = e.clientY - p[1]; moved += Math.abs(dx) + Math.abs(dy);
        this.view.cx -= dx / this.view.s; this.view.cz -= dy / this.view.s; pts.set(e.pointerId, [e.clientX, e.clientY]); this.draw(); return; }
      pts.set(e.pointerId, [e.clientX, e.clientY]); const [a, b] = [...pts.values()], d = Math.hypot(a[0] - b[0], a[1] - b[1]);
      if (pinch) { this.zoomAt(d / pinch, (a[0] + b[0]) / 2, (a[1] + b[1]) / 2); moved += 20; } pinch = d; });
    const up = e => { const had = pts.has(e.pointerId); pts.delete(e.pointerId); if (pts.size < 2) pinch = 0;
      if (had && pts.size === 0 && moved < 8) this.tap(e.clientX, e.clientY); };
    cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', e => { pts.delete(e.pointerId); pinch = 0; });
    cv.addEventListener('wheel', e => { e.preventDefault(); this.zoomAt(e.deltaY < 0 ? 1.15 : 1 / 1.15, e.clientX, e.clientY); }, { passive: false });
    addEventListener('keydown', e => { if (this.open_ && e.key === 'Escape') this.close(); });
  }
  toast(t) { const e = this.toastEl; e.textContent = t; e.style.display = 'block'; clearTimeout(this.tt); this.tt = setTimeout(() => e.style.display = 'none', 2600); }
  tap(px, py) { let best = null, bd = 26;
    for (const h of this.hits || []) { const d = Math.hypot(h.x - px, h.y - py); if (d < bd) { bd = d; best = h; } }
    // no pin there: that very spot, if it's somewhere he can get to
    if (!best) { const v = this.view, x = v.cx + (px - innerWidth / 2) / v.s, z = v.cz + (py - innerHeight / 2) / v.s; if (this.mark && this.mark(x, z)) { this.toast('Waypoint set. The mini map shows the way.'); this.draw(); } else this.toast('Nothing to get to there yet.'); return; }
    const p = best.p;
    if (p.go) { if (this.go(p.go, p) === false) this.toast(`You're already at ${p.name}.`); else { this.toast(`Waypoint: ${p.name}. The mini map shows the way.`); this.draw(); } }
    else this.toast(`${p.name}: coming soon. It's on the build list.`); }
  // the slow layer, painted for the current view into this.base
  // (with a margin of a third of the screen all round, so a drag stays sharp)
  paintBase() { const M = 1.6, W = innerWidth * M, H = innerHeight * M, dpr = Math.min(1.5, devicePixelRatio || 1), b = this.base, v = { ...this.view };
    if (b.width !== Math.round(W * dpr) || b.height !== Math.round(H * dpr)) { b.width = Math.round(W * dpr); b.height = Math.round(H * dpr); }
    const c = b.getContext('2d'); c.setTransform(dpr, 0, 0, dpr, 0, 0); c.clearRect(0, 0, W, H);
    const X = x => W / 2 + (x - v.cx) * v.s, Z = z => H / 2 + (z - v.cz) * v.s;
    drawBase(c, this.plan, X, Z, v.s, W, H);
    // up close, the game's real streets inside the areas that are built where they stand
    if (v.s > .9 && this.net) for (const e of this.net.edges || []) { const p = e.line && e.line.p; if (!p || p.length < 2) continue;
      if (!p.every(q => this.built.some(bx => q[0] >= bx[0] && q[0] <= bx[2] && q[1] >= bx[1] && q[1] <= bx[3]))) continue;
      c.beginPath(); c.moveTo(X(p[0][0]), Z(p[0][1])); for (let i = 1; i < p.length; i++) c.lineTo(X(p[i][0]), Z(p[i][1]));
      c.lineCap = c.lineJoin = 'round'; c.strokeStyle = 'rgba(40,44,52,.9)'; c.lineWidth = Math.max(1.5, (e.hw || 4) * 2 * v.s); c.stroke(); }
    this.bview = v; }
  draw() {
    const cv = this.cv, dpr = Math.min(2, devicePixelRatio || 1), W = innerWidth, H = innerHeight, v = this.view;
    if (cv.width !== Math.round(W * dpr) || cv.height !== Math.round(H * dpr)) { cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr); }
    const c = this.ctx; c.setTransform(dpr, 0, 0, dpr, 0, 0); c.fillStyle = '#41513a'; c.fillRect(0, 0, W, H);
    if (!this.far) this.paintFar(); { const F = this.far; c.drawImage(F.cv, this.sx(F.X0), this.sz(F.Z0), F.cv.width / F.s * v.s, F.cv.height / F.s * v.s); }
    const bv = this.bview, same = bv && bv.cx === v.cx && bv.cz === v.cz && bv.s === v.s;
    // sharp again once he stops moving it: never in the middle of a drag, where the repaint would make it stick
    const at = v.cx + '/' + v.cz + '/' + v.s; if (!same && at !== this.want) { this.want = at; clearTimeout(this.rt); this.rt = setTimeout(() => { this.rt = 0; this.want = null; if (this.open_) { this.paintBase(); this.draw(); } }, bv ? 170 : 30); }
    if (bv && v.s >= bv.s * .55) { const b = this.bview, k = v.s / b.s, w = W * 1.6 * k, h = H * 1.6 * k;
      c.drawImage(this.base, W / 2 + (b.cx - v.cx) * v.s - w / 2, H / 2 + (b.cz - v.cz) * v.s - h / 2, w, h); }
    const X = x => this.sx(x), Z = z => this.sz(z);
    this.hits = drawMarks(c, this.plan, X, Z, v.s, W, H, this.pins);
    // the way to his waypoint: the streets of the area he is in, or the roads of the whole map when it is in another one
    const w = this.way && this.way(); if (w) { let L = w.line || []; if (w.legs && w.legs.length) { const h = this.here && this.here(), k = h && [Math.round(h.x / 20), Math.round(h.z / 20), w.x, w.z].join(); if (h && (!this.far_ || this.far_.k !== k)) this.far_ = { k, L: overRoads(this.plan.ROADS, [h.x, h.z], [w.x, w.z]) }; if (h) L = this.far_.L; }
      if (L.length > 1) { c.lineCap = c.lineJoin = 'round'; c.beginPath(); L.forEach((p, i) => i ? c.lineTo(X(p[0]), Z(p[1])) : c.moveTo(X(p[0]), Z(p[1]))); c.strokeStyle = 'rgba(20,14,0,.85)'; c.lineWidth = 7; c.stroke(); c.strokeStyle = '#ffc93c'; c.lineWidth = 4; c.stroke(); }
      const x = X(w.x), y = Z(w.z); c.beginPath(); c.moveTo(x, y); c.bezierCurveTo(x - 4, y - 9, x - 11, y - 12, x - 11, y - 20); c.arc(x, y - 20, 11, Math.PI, 0); c.bezierCurveTo(x + 11, y - 12, x + 4, y - 9, x, y); c.fillStyle = '#ffc93c'; c.fill(); c.lineWidth = 2; c.strokeStyle = '#1a1200'; c.stroke(); c.beginPath(); c.arc(x, y - 20, 4, 0, 7); c.fillStyle = '#1a1200'; c.fill(); }
    // him: a gold arrow pointing the way he faces
    const me = this.here && this.here(); if (me && isFinite(me.x)) { const x = X(me.x), y = Z(me.z), a = me.yaw || 0;
      c.save(); c.translate(x, y); c.beginPath(); c.arc(0, 0, 16, 0, 7); c.fillStyle = 'rgba(242,201,76,.22)'; c.fill(); c.rotate(-a + Math.PI);
      c.beginPath(); c.moveTo(0, -11); c.lineTo(8, 9); c.lineTo(0, 4); c.lineTo(-8, 9); c.closePath();
      c.fillStyle = '#f2c94c'; c.fill(); c.lineWidth = 2; c.strokeStyle = '#05070b'; c.stroke(); c.restore(); }
  }
}
