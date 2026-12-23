// The Sims-style pie menu (owner, 2026-12-13): a ring of choices around the thing or person he tapped. A choice with its own
// list (Friendly, Romance, Mean, Other) opens a second ring; the centre goes back or closes. Tapping anywhere else closes it.
// Labels are set as text (never HTML), so a name from the server can't inject anything.
const CSS = `
#pie{position:fixed;inset:0;z-index:70;display:none;touch-action:none;background:radial-gradient(circle at var(--px,50%) var(--py,50%),rgba(4,6,10,.18),rgba(4,6,10,.5) 70%);animation:piefade .18s ease-out both}
#pie .pr{position:absolute;border-radius:50%;transform:translate(-50%,-50%);pointer-events:none;
  background:radial-gradient(circle,transparent 38%,rgba(12,16,24,.55) 39%,rgba(12,16,24,.42) 62%,transparent 63%);
  box-shadow:inset 0 0 0 1px rgba(255,255,255,.06);animation:piering .22s cubic-bezier(.2,.8,.2,1) both}
#pie .pr::after{content:'';position:absolute;inset:18%;border-radius:50%;border:1px dashed rgba(242,201,76,.22)}
#pie .pc{position:absolute;width:92px;height:92px;margin:-46px 0 0 -46px;border-radius:50%;
  background:radial-gradient(circle at 50% 30%,#2a3244,#0e121a 72%);border:2px solid #f2c94c;color:#fff;
  font:800 12.5px/1.15 system-ui,-apple-system,sans-serif;letter-spacing:.01em;display:flex;align-items:center;justify-content:center;text-align:center;
  padding:8px;box-sizing:border-box;box-shadow:0 0 0 6px rgba(242,201,76,.1),0 10px 30px rgba(0,0,0,.6),inset 0 1px 0 rgba(255,255,255,.12);cursor:pointer;
  transition:transform .12s;animation:piein2 .18s cubic-bezier(.2,.8,.2,1) both}
#pie .pb{position:absolute;min-width:116px;max-width:158px;min-height:44px;box-sizing:border-box;margin:0;transform:translate(-50%,-50%);border-radius:16px;padding:9px 14px;
  background:linear-gradient(180deg,rgba(28,34,48,.94),rgba(14,18,27,.94));border:1px solid rgba(255,255,255,.12);border-bottom:2px solid var(--ac,#f2c94c);color:#f2f5f9;
  font:700 13px/1.25 system-ui,-apple-system,sans-serif;text-align:center;display:flex;flex-direction:column;align-items:center;justify-content:center;
  box-shadow:0 8px 22px rgba(0,0,0,.5),inset 0 1px 0 rgba(255,255,255,.08);cursor:pointer;animation:piein .2s cubic-bezier(.2,.8,.2,1) both;white-space:normal;
  backdrop-filter:blur(8px);-webkit-backdrop-filter:blur(8px);transition:filter .12s,border-color .12s}
#pie .pb.sub::after{content:'›';position:absolute;right:8px;top:50%;margin-top:-9px;font-size:15px;line-height:18px;color:var(--ac,#f2c94c);opacity:.9}
#pie .pb.sub{padding-right:20px}
#pie .pb small{display:block;font-weight:600;font-size:10.5px;opacity:.7;margin-top:2px;font-variant-numeric:tabular-nums}
@media (hover:hover){#pie .pb:hover{border-color:rgba(242,201,76,.6);filter:brightness(1.15)}}
#pie .pb:active,#pie .pc:active{filter:brightness(1.3)}
#pie .pc:active{transform:scale(.95)}
#pie .pb.dim{opacity:.55}
@keyframes piein{from{opacity:0;transform:translate(-50%,-50%) scale(.7)}to{opacity:1;transform:translate(-50%,-50%) scale(1)}}
@keyframes piein2{from{opacity:0;transform:scale(.7)}to{opacity:1;transform:scale(1)}}
@keyframes piering{from{opacity:0;transform:translate(-50%,-50%) scale(.6)}to{opacity:1;transform:translate(-50%,-50%) scale(1)}}
@keyframes piefade{from{opacity:0}to{opacity:1}}`;

export class Pie {
  constructor(mount = document.body) {
    if (!document.getElementById('pie-css')) { const st = document.createElement('style'); st.id = 'pie-css'; st.textContent = CSS; document.head.appendChild(st); }
    this.el = document.createElement('div'); this.el.id = 'pie'; mount.appendChild(this.el); this.open = false; this.stack = [];
    this.el.addEventListener('pointerdown', (e) => { if (e.target === this.el) { e.stopPropagation(); this.close(); } });
  }
  // show({x, y, title, items:[{label, hint?, color?, items?, ...}]}, onPick(item)) — x, y = screen point (clamped on screen)
  show(menu, onPick) { this.dlg = false; this.onPick = onPick; this.stack = [menu]; this.open = true; this.el.style.display = 'block'; this._draw(); }
  // a choice that was still loading got its list: redraw it if he's looking at it, or at the ring it is on
  update(key, change) { const it = this.open && this.stack[0].items.find((x) => x.key === key); if (!it) return; Object.assign(it, change);
    if (this.stack.length === 1) this._draw(); else if (this.stack[1].key === key) { this.stack[1].items = it.items || []; this._draw(); } }
  close() { this.open = false; this.el.style.display = 'none'; this.el.textContent = ''; this.stack = []; if (this.onClose) { const f = this.onClose; this.onClose = null; f(); } }
  // where each choice sits (exported for the tests through the instance): evenly round a circle that fits on screen
  layout(n, x, y, W = innerWidth, H = innerHeight) {
    const R = Math.max(86, Math.min(150, Math.min(W, H) * .36, 60 + n * 14));
    const cx = Math.max(R + 84, Math.min(W - R - 84, x)), cy = Math.max(R + 30, Math.min(H - R - 30, y));
    return { cx, cy, R, at: [...Array(n)].map((_, i) => { const a = -Math.PI / 2 + i * 2 * Math.PI / n; return [cx + Math.cos(a) * R, cy + Math.sin(a) * R]; }) };
  }
  _draw() {
    const m = this.stack[this.stack.length - 1], root = this.stack[0]; this.el.textContent = '';
    const L = this.layout(m.items.length, root.x, root.y);
    // the ring behind the choices (owner, 2026-12-17: modern game look); not a .pb, so labels() / pick() never see it
    const ring = document.createElement('div'); ring.className = 'pr'; const D = L.R * 2 + 132;
    ring.style.left = L.cx + 'px'; ring.style.top = L.cy + 'px'; ring.style.width = ring.style.height = D + 'px'; this.el.appendChild(ring);
    this.el.style.setProperty('--px', L.cx + 'px'); this.el.style.setProperty('--py', L.cy + 'px');
    const c = document.createElement('div'); c.className = 'pc'; c.textContent = this.stack.length > 1 ? '‹ ' + (m.title || 'Back') : (m.title || '✕');
    c.style.left = L.cx + 'px'; c.style.top = L.cy + 'px';
    c.onclick = (e) => { e.stopPropagation(); if (this.stack.length > 1) { this.stack.pop(); this._draw(); } else this.close(); };
    this.el.appendChild(c);
    m.items.forEach((it, i) => {
      const b = document.createElement('div'); b.className = 'pb' + (it.dim ? ' dim' : ''); b.textContent = it.label;
      if (it.hint) { const s = document.createElement('small'); s.textContent = it.hint; b.appendChild(s); }
      if (it.color) b.style.setProperty('--ac', it.color); if (it.items) b.classList.add('sub'); b.dataset.key = it.key || it.label;
      b.style.left = L.at[i][0] + 'px'; b.style.top = L.at[i][1] + 'px'; b.style.animationDelay = (i * .02) + 's';
      b.onclick = (e) => { e.stopPropagation(); if (it.items) { this.stack.push({ title: it.label, key: it.key, items: it.items }); this._draw(); return; }
        const f = this.onPick; this.onClose = null; this.close(); if (f) f(it); };
      this.el.appendChild(b);
    });
  }
  // for the tests: the labels on screen now
  labels() { return [...this.el.querySelectorAll('.pb')].map((b) => b.firstChild.textContent); }
  pick(label) { const b = [...this.el.querySelectorAll('.pb')].find((x) => x.firstChild.textContent === label || x.dataset.key === label); if (b) b.click(); return !!b; }
}
