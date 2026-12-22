// The whole world on one map (owner, 2026-12-22: "i want the map button at the top to display the whole map of the entire world").
// The Places button opens it full screen: the five areas tinted in their colours, every road from the game's own road network (wider
// roads drawn wider), the river and its two bridges, a pin for every place he can travel to (tap = go there, the same `travel` the
// list used), and a gold arrow where he is, turned the way he faces. Drag to move it, pinch or the wheel to zoom, ◎ to fit it again.
// Drawn on a 2D canvas from data the game already has: no images, no extra download, nothing in the 3D scene.

const CSS = `#wmap{position:fixed;inset:0;z-index:60;display:none;background:rgba(6,9,15,.94);backdrop-filter:blur(6px);-webkit-backdrop-filter:blur(6px)}
#wmap canvas{position:absolute;inset:0;width:100%;height:100%;touch-action:none;cursor:grab}
#wmap .wh{position:absolute;left:max(12px,var(--sal,0px));top:max(10px,var(--sat,0px));font:800 15px system-ui;color:#f2e6c8;letter-spacing:.06em;pointer-events:none;text-shadow:0 1px 3px #000}
#wmap .wh small{display:block;font:600 11px system-ui;color:#9aa6ba;letter-spacing:0;margin-top:2px}
#wmap .wb{position:absolute;right:max(10px,var(--sar,0px));display:flex;flex-direction:column;gap:6px}
#wmap .wb button{width:38px;height:38px;border-radius:50%;border:1px solid rgba(255,255,255,.18);background:rgba(20,26,38,.9);color:#e8ecf4;font:700 17px system-ui;padding:0}
#wmap .wx{top:max(10px,var(--sat,0px))}#wmap .wz{bottom:max(12px,var(--sab,0px))}`;

export class WorldMap {
  // areas: AREAS; net: road network; places: [{id,label,x,z,area,icon}]; river: {z0,z1}; bridges; here(): {x,z,yaw,area}; go(id)
  constructor({ areas, net, places, river, bridges, here, go }) {
    Object.assign(this, { areas, net, places, river, bridges, here, go });
    if (!document.getElementById('wmap-css')) { const s = document.createElement('style'); s.id = 'wmap-css'; s.textContent = CSS; document.head.appendChild(s); }
    const el = this.el = document.createElement('div'); el.id = 'wmap';
    el.innerHTML = `<canvas></canvas><div class="wh">EMPIRE · THE WORLD<small>Tap a place to go there</small></div>
<div class="wb wx"><button data-a="x" aria-label="Close map">✕</button></div><div class="wb wz"><button data-a="in" aria-label="Zoom in">＋</button><button data-a="out" aria-label="Zoom out">－</button><button data-a="fit" aria-label="Fit the whole map">◎</button></div>`;
    document.body.appendChild(el); this.cv = el.querySelector('canvas'); this.ctx = this.cv.getContext('2d');
    el.querySelectorAll('[data-a]').forEach(b => b.onclick = e => { e.stopPropagation(); const a = b.dataset.a;
      if (a === 'x') this.close(); else if (a === 'fit') this.fit(); else this.zoomAt(a === 'in' ? 1.4 : 1 / 1.4, innerWidth / 2, innerHeight / 2); });
    // the world's extent: every area box
    let x0 = Infinity, z0 = Infinity, x1 = -Infinity, z1 = -Infinity;
    for (const a of Object.values(areas)) { x0 = Math.min(x0, a.box[0]); z0 = Math.min(z0, a.box[1]); x1 = Math.max(x1, a.box[2]); z1 = Math.max(z1, a.box[3]); }
    this.ext = [x0, z0, x1, z1]; this.view = { cx: (x0 + x1) / 2, cz: (z0 + z1) / 2, s: 1 };
    this.wire(); this.onResize = () => { if (this.open_) this.draw(); }; addEventListener('resize', this.onResize);
  }
  get isOpen() { return !!this.open_; }
  open() { this.open_ = true; this.el.style.display = 'block'; this.fit(); this.tick(); }
  close() { this.open_ = false; this.el.style.display = 'none'; cancelAnimationFrame(this.raf); }
  toggle() { this.open_ ? this.close() : this.open(); }
  tick() { if (!this.open_) return; this.draw(); this.raf = requestAnimationFrame(() => setTimeout(() => this.tick(), 200)); }   // 5 a second: his arrow moves
  fit() { const [x0, z0, x1, z1] = this.ext, W = innerWidth, H = innerHeight, pad = 40;
    this.view = { cx: (x0 + x1) / 2, cz: (z0 + z1) / 2, s: Math.min((W - pad * 2) / (x1 - x0), (H - pad * 2 - 30) / (z1 - z0)) }; this.minS = this.view.s * .8; this.draw(); }
  // world → screen. North (−z) is up, east (+x) right, as on the minimap and the street signs.
  sx(x) { return innerWidth / 2 + (x - this.view.cx) * this.view.s; }
  sz(z) { return innerHeight / 2 + 15 + (z - this.view.cz) * this.view.s; }
  zoomAt(f, px, py) { const v = this.view, s = Math.max(this.minS || 0, Math.min(40, v.s * f));
    const wx = v.cx + (px - innerWidth / 2) / v.s, wz = v.cz + (py - innerHeight / 2 - 15) / v.s;
    v.s = s; v.cx = wx - (px - innerWidth / 2) / s; v.cz = wz - (py - innerHeight / 2 - 15) / s; this.draw(); }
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
  tap(px, py) { let best = null, bd = 26;
    for (const p of this.hits || []) { const d = Math.hypot(p.x - px, p.y - py); if (d < bd) { bd = d; best = p; } }
    if (best) { this.close(); this.go(best.id); } }
  draw() {
    const cv = this.cv, dpr = Math.min(2, devicePixelRatio || 1), W = innerWidth, H = innerHeight;
    if (cv.width !== Math.round(W * dpr) || cv.height !== Math.round(H * dpr)) { cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr); }
    const c = this.ctx, s = this.view.s; c.setTransform(dpr, 0, 0, dpr, 0, 0); c.clearRect(0, 0, W, H);
    const X = x => this.sx(x), Z = z => this.sz(z);
    // ground: each area its own tint, named
    for (const [id, a] of Object.entries(this.areas)) { const [x0, z0, x1, z1] = a.box;
      c.fillStyle = a.color + '1f'; c.fillRect(X(x0), Z(z0), (x1 - x0) * s, (z1 - z0) * s);
      c.strokeStyle = a.color + '66'; c.lineWidth = 1; c.setLineDash([5, 5]); c.strokeRect(X(x0), Z(z0), (x1 - x0) * s, (z1 - z0) * s); c.setLineDash([]); }
    // the river and its bridges
    if (this.river) { const [x0, , x1] = this.ext; c.fillStyle = '#1d4f7a'; c.fillRect(X(x0), Z(this.river.z0), (x1 - x0) * s, (this.river.z1 - this.river.z0) * s); }
    // roads, widest first so junctions read cleanly; a casing then the surface
    const edges = (this.net && this.net.edges) || [];
    for (const pass of [0, 1]) for (const e of edges) { const p = e.line && e.line.p; if (!p || p.length < 2) continue;
      const w = Math.max(1.2, (e.hw || 4) * 2 * s);
      c.beginPath(); c.moveTo(X(p[0][0]), Z(p[0][1])); for (let i = 1; i < p.length; i++) c.lineTo(X(p[i][0]), Z(p[i][1]));
      c.lineCap = c.lineJoin = 'round';
      if (pass === 0) { c.strokeStyle = '#05070b'; c.lineWidth = w + 2; } else { c.strokeStyle = e.t && e.t.style === 'city' ? '#5d6678' : e.t && e.t.style === 'estate' ? '#7a6a52' : '#4c5466'; c.lineWidth = w; }
      c.stroke(); }
    if (this.bridges && this.river) for (const b of this.bridges) { c.fillStyle = '#8a8f99'; c.fillRect(X(b.x - b.hw), Z(this.river.z0 - 1), b.hw * 2 * s, (this.river.z1 - this.river.z0 + 2) * s); }
    // road names when zoomed in enough to read them
    if (s > 2.2) { c.font = '600 10px system-ui'; c.fillStyle = '#c9d2e0'; c.textAlign = 'center'; const seen = new Set();
      for (const e of edges) { if (!e.name || seen.has(e.name) || !e.line || e.line.len < 40) continue; seen.add(e.name);
        const m = e.line.at(e.line.len / 2), x = X(m[0]), y = Z(m[1]); if (x < 0 || y < 0 || x > W || y > H) continue; c.fillText(e.name, x, y - 6); } }
    // area names: across the top of a wide area, down the strip of a narrow one; their boxes are taken first so no label lands on them
    c.textAlign = 'center'; c.textBaseline = 'middle'; const taken = [], free = (b) => !taken.some(t => b[0] < t[2] && b[2] > t[0] && b[1] < t[3] && b[3] > t[1]);
    for (const a of Object.values(this.areas)) { const [x0, z0, x1, z1] = a.box, name = a.name.toUpperCase(); c.font = '800 12px system-ui'; c.fillStyle = a.color;
      const tw = c.measureText(name).width, bw = (x1 - x0) * s, cx = X((x0 + x1) / 2);
      const pins = this.places.map(q => [X(q.x) - 11, Z(q.z) - 20, X(q.x) + 11, Z(q.z) + 4]), clear = b => !pins.some(t => b[0] < t[2] && b[2] > t[0] && b[1] < t[3] && b[3] > t[1]);
      if (tw + 10 <= bw) { let y = Math.max(14, Z(z0) + 14); if (!clear([cx - tw / 2, y - 8, cx + tw / 2, y + 8])) y = Math.min(H - 14, Z(z1) - 14);
        c.fillText(name, cx, y); taken.push([cx - tw / 2, y - 8, cx + tw / 2, y + 8]); }
      else { const y = Math.max(tw / 2 + 8, Z(z0) + tw / 2 + 8); c.save(); c.translate(cx, y); c.rotate(-Math.PI / 2); c.fillText(name, 0, 0); c.restore(); taken.push([cx - 8, y - tw / 2, cx + 8, y + tw / 2]); } }
    c.textBaseline = 'alphabetic';
    // places: a pin each, labelled
    this.hits = [];
    for (const p of this.places) { const x = X(p.x), y = Z(p.z); if (x < -20 || y < -20 || x > W + 20 || y > H + 20) continue;
      const col = (this.areas[p.area] || {}).color || '#f2c94c';
      c.beginPath(); c.arc(x, y - 9, 9, 0, Math.PI * 2); c.fillStyle = '#0c1018'; c.fill(); c.lineWidth = 2; c.strokeStyle = col; c.stroke();
      c.beginPath(); c.moveTo(x - 4, y - 2); c.lineTo(x + 4, y - 2); c.lineTo(x, y + 3); c.fillStyle = col; c.fill();
      c.font = '12px system-ui'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(p.icon || '•', x, y - 9); c.textBaseline = 'alphabetic';
      taken.push([x - 10, y - 19, x + 10, y + 3]);
      this.hits.push({ id: p.id, x, y: y - 6 }); }
    // their names after every pin is down: below the pin, else above it, else (crowded) left for when he zooms in
    c.font = '700 10.5px system-ui'; c.lineWidth = 3; c.strokeStyle = '#05070b'; c.fillStyle = '#eef2f8';
    for (const h of this.hits) { const p = this.places.find(q => q.id === h.id), tw = c.measureText(p.label).width, x = h.x, y = h.y + 6;
      for (const ly of [y + 14, y - 24]) { const b = [x - tw / 2 - 2, ly - 9, x + tw / 2 + 2, ly + 3];
        if (b[0] < 0 || b[2] > W || !free(b)) continue; c.strokeText(p.label, x, ly); c.fillText(p.label, x, ly); taken.push(b); break; } }
    // him: a gold arrow pointing the way he faces
    const me = this.here && this.here(); if (me && isFinite(me.x)) { const x = X(me.x), y = Z(me.z), a = me.yaw || 0;
      c.save(); c.translate(x, y); c.rotate(-a + Math.PI); c.beginPath(); c.moveTo(0, -11); c.lineTo(8, 9); c.lineTo(0, 4); c.lineTo(-8, 9); c.closePath();
      c.fillStyle = '#f2c94c'; c.fill(); c.lineWidth = 2; c.strokeStyle = '#05070b'; c.stroke(); c.restore(); }
  }
}
