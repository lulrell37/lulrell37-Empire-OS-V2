// The Sims-style pie menu (owner, 2026-12-13: "Sims-style pie/radial menus across more objects and situations"): a ring of
// choices around the person or thing he tapped, a title in the middle. A choice can open another ring (a group of social
// actions); ◀ goes back a ring; a tap anywhere else closes it. Plain DOM over the canvas, one at a time.
let el = null, styled = false, stack = [], center = null;
const CSS = `#pie{position:fixed;inset:0;z-index:30;pointer-events:auto;background:radial-gradient(ellipse at var(--cx) var(--cy),rgba(4,8,16,.6),rgba(4,8,16,.25) 70%)}
#pie .pc{position:absolute;transform:translate(-50%,-50%);max-width:120px;text-align:center;font-weight:700;font-size:12px;color:#ffd24a;
  background:rgba(8,14,24,.85);border:1px solid rgba(212,160,23,.6);border-radius:50%;width:74px;height:74px;display:flex;align-items:center;justify-content:center;padding:4px;box-sizing:border-box;line-height:1.1;pointer-events:none}
#pie .pi{position:absolute;transform:translate(-50%,-50%) scale(.6);opacity:0;transition:transform .16s ease-out,opacity .16s;white-space:nowrap;font-size:13px;padding:7px 11px;border-radius:16px;background:rgba(20,34,52,.92)}
#pie.on .pi{transform:translate(-50%,-50%) scale(1);opacity:1}
#pie .pi.grp{border-color:#d4a017}#pie .pi.back{background:rgba(40,40,52,.92)}
body.pieon .hud{opacity:.22;transition:opacity .15s}body.pieon #dlg{visibility:hidden}`;
export const pieOpen = () => !!el;
export function closePie() { if (el) { el.remove(); el = null; } stack = []; center = null; document.body.classList.remove('pieon'); }
// openPie({x, y, title, items: [{label, pick: () => void | {title, items}, group, back}]})
// A pick that returns {title, items} opens that ring in place (with ◀ Back to this one); anything else closes the menu.
export function openPie(menu) {
  if (!styled) { const s = document.createElement('style'); s.textContent = CSS; document.head.appendChild(s); styled = true; }
  closePie(); center = { x: menu.x, y: menu.y }; draw(menu);
}
function draw(menu) {
  if (el) el.remove();
  el = document.createElement('div'); el.id = 'pie';
  const W = window.innerWidth, H = window.innerHeight;
  const items = [...menu.items];
  if (stack.length) items.push({ label: '◀ Back', back: true, pick: () => { const prev = stack.pop(); draw(prev); return 'stay'; } });
  // an oval: wide enough that labels at the top and bottom don't overlap, low enough to fit a phone held sideways
  const n = items.length, R = Math.max(70, 34 + n * 13), ry = Math.max(60, Math.min(R, H / 2 - 26)), rx = Math.max(ry, Math.min(W / 2 - 78, R * 1.15 + (n > 7 ? 90 : 0)));
  // keep the whole ring on screen
  const cx = Math.min(Math.max(center.x, rx + 70), W - rx - 70), cy = Math.min(Math.max(center.y, ry + 22), H - ry - 22);
  el.style.setProperty('--cx', cx + 'px'); el.style.setProperty('--cy', cy + 'px');
  const c = document.createElement('div'); c.className = 'pc'; c.textContent = menu.title || ''; c.style.left = cx + 'px'; c.style.top = cy + 'px'; el.appendChild(c);
  items.forEach((it, i) => {
    const a = -Math.PI / 2 + i * 2 * Math.PI / n, b = document.createElement('button');
    b.className = 'pi' + (it.group ? ' grp' : '') + (it.back ? ' back' : ''); b.textContent = it.label;
    b.style.left = (cx + Math.cos(a) * rx) + 'px'; b.style.top = (cy + Math.sin(a) * ry) + 'px';
    b.onclick = (e) => {
      e.stopPropagation();
      const r = it.pick ? it.pick() : null;
      if (r === 'stay') return;
      if (r && r.items) { stack.push(menu); draw(r); return; }
      closePie();
    };
    el.appendChild(b);
  });
  el.onclick = () => closePie();
  el.addEventListener('pointerdown', (e) => e.stopPropagation());
  el.addEventListener('touchstart', (e) => e.stopPropagation(), { passive: true });
  document.body.appendChild(el); document.body.classList.add('pieon');
  requestAnimationFrame(() => el && el.classList.add('on'));
}
