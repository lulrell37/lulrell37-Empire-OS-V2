// The Sims-style pie menu (owner, 2026-12-13): a ring of choices around the thing or person he tapped. A choice with its own
// list (Friendly, Romance, Mean, Other) opens a second ring; the centre goes back or closes. Tapping anywhere else closes it.
// Labels are set as text (never HTML), so a name from the server can't inject anything.
const CSS = `
#pie{position:fixed;inset:0;z-index:70;display:none;touch-action:none}
#pie .pc{position:absolute;width:84px;height:84px;margin:-42px 0 0 -42px;border-radius:50%;background:radial-gradient(circle at 35% 30%,#2b3a52,#101826);
  border:2px solid #ffd24a;color:#fff;font:600 12px/1.15 system-ui,sans-serif;display:flex;align-items:center;justify-content:center;text-align:center;
  padding:6px;box-sizing:border-box;box-shadow:0 4px 18px #000a;cursor:pointer}
#pie .pb{position:absolute;min-width:112px;max-width:150px;margin:0;transform:translate(-50%,-50%);border-radius:22px;padding:9px 13px;
  background:linear-gradient(#1d2a3e,#121b2a);border:2px solid #6fb3ff;color:#eef5ff;font:600 13px/1.2 system-ui,sans-serif;text-align:center;
  box-shadow:0 4px 16px #0009;cursor:pointer;animation:piein .16s ease-out both;white-space:normal}
#pie .pb small{display:block;font-weight:500;font-size:10.5px;opacity:.75;margin-top:2px}
#pie .pb:active,#pie .pc:active{filter:brightness(1.35)}
#pie .pb.dim{opacity:.6}
@keyframes piein{from{opacity:0;transform:translate(-50%,-50%) scale(.6)}to{opacity:1;transform:translate(-50%,-50%) scale(1)}}`;

export class Pie {
  constructor(mount = document.body) {
    if (!document.getElementById('pie-css')) { const st = document.createElement('style'); st.id = 'pie-css'; st.textContent = CSS; document.head.appendChild(st); }
    this.el = document.createElement('div'); this.el.id = 'pie'; mount.appendChild(this.el); this.open = false; this.stack = [];
    this.el.addEventListener('pointerdown', (e) => { if (e.target === this.el) { e.stopPropagation(); this.close(); } });
  }
  // show({x, y, title, items:[{label, hint?, color?, items?, ...}]}, onPick(item)) — x, y = screen point (clamped on screen)
  show(menu, onPick) { this.onPick = onPick; this.stack = [menu]; this.open = true; this.el.style.display = 'block'; this._draw(); }
  close() { this.open = false; this.el.style.display = 'none'; this.el.textContent = ''; this.stack = []; if (this.onClose) { const f = this.onClose; this.onClose = null; f(); } }
  // where each choice sits (exported for the tests through the instance): evenly round a circle that fits on screen
  layout(n, x, y, W = innerWidth, H = innerHeight) {
    const R = Math.max(86, Math.min(150, Math.min(W, H) * .36, 60 + n * 14));
    const cx = Math.max(R + 60, Math.min(W - R - 60, x)), cy = Math.max(R + 30, Math.min(H - R - 30, y));
    return { cx, cy, R, at: [...Array(n)].map((_, i) => { const a = -Math.PI / 2 + i * 2 * Math.PI / n; return [cx + Math.cos(a) * R, cy + Math.sin(a) * R]; }) };
  }
  _draw() {
    const m = this.stack[this.stack.length - 1], root = this.stack[0]; this.el.textContent = '';
    const L = this.layout(m.items.length, root.x, root.y);
    const c = document.createElement('div'); c.className = 'pc'; c.textContent = this.stack.length > 1 ? '‹ ' + (m.title || 'Back') : (m.title || '✕');
    c.style.left = L.cx + 'px'; c.style.top = L.cy + 'px';
    c.onclick = (e) => { e.stopPropagation(); if (this.stack.length > 1) { this.stack.pop(); this._draw(); } else this.close(); };
    this.el.appendChild(c);
    m.items.forEach((it, i) => {
      const b = document.createElement('div'); b.className = 'pb' + (it.dim ? ' dim' : ''); b.textContent = it.label;
      if (it.hint) { const s = document.createElement('small'); s.textContent = it.hint; b.appendChild(s); }
      if (it.color) b.style.borderColor = it.color; b.dataset.key = it.key || it.label;
      b.style.left = L.at[i][0] + 'px'; b.style.top = L.at[i][1] + 'px'; b.style.animationDelay = (i * .02) + 's';
      b.onclick = (e) => { e.stopPropagation(); if (it.items) { this.stack.push({ title: it.label, items: it.items }); this._draw(); return; }
        const f = this.onPick; this.onClose = null; this.close(); if (f) f(it); };
      this.el.appendChild(b);
    });
  }
  // for the tests: the labels on screen now
  labels() { return [...this.el.querySelectorAll('.pb')].map((b) => b.firstChild.textContent); }
  pick(label) { const b = [...this.el.querySelectorAll('.pb')].find((x) => x.firstChild.textContent === label || x.dataset.key === label); if (b) b.click(); return !!b; }
}
