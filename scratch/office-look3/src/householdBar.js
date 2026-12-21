// The household along the bottom, like The Sims (owner, 2026-12-21: "all members should be at the bottom just like sims, and i can
// switch between them when clicked. It should just switch the camera to that person, not take me to a black screen… the only reason
// that should happen is if they are in different places away from the house"). One portrait per member who can be played (children
// and up, never a persona): their own face (the Households panel's studio portrait of their own body), their first name,
// a ring in their mood's colour, the one he plays outlined in gold. A tap plays them (main.js switchPlayer: in the same place the
// camera glides over; somewhere else, the loading screen).

const CSS = `#hhbar{position:fixed;left:50%;bottom:max(8px,var(--sab,0px));transform:translateX(-50%);display:flex;gap:8px;z-index:29;padding:6px 10px 5px;border-radius:18px;
background:rgba(10,13,20,.55);border:1px solid rgba(255,255,255,.1);backdrop-filter:blur(8px);-webkit-backdrop-filter:blur(8px);box-shadow:0 6px 20px rgba(0,0,0,.4)}
#hhbar:empty{display:none}
@media (max-width:1100px){body:has(#hhbar:not(:empty)) #hint{bottom:calc(max(10px,var(--sab,0px)) + 70px)}body:has(#hhbar:not(:empty)) #queue{bottom:calc(max(10px,var(--sab,0px)) + 118px)}}
#hhbar .m{display:flex;flex-direction:column;align-items:center;gap:2px;cursor:pointer;width:52px}
#hhbar .f{width:46px;height:46px;border-radius:50%;background:#20283a center/cover no-repeat;border:3px solid var(--mood,#6c7a92);box-sizing:border-box;transition:transform .12s;position:relative}
#hhbar .m.me .f{outline:2px solid #f2c94c;outline-offset:2px}
#hhbar .m:active .f{transform:scale(.94)}
#hhbar .m .f b{position:absolute;inset:0;display:flex;align-items:center;justify-content:center;font:800 18px system-ui;color:#fff}
#hhbar .m span{font:700 10px/1.1 system-ui;color:#e8ecf4;text-shadow:0 1px 2px #000;white-space:nowrap;max-width:56px;overflow:hidden;text-overflow:ellipsis}
#hhbar .m.away span::after{content:' ↗';opacity:.7}`;

export class HouseholdBar {
  // members() -> [{id, name, me, away, mood}], figFor(id) -> Object3D, onPick(id)
  constructor({ members, portrait, onPick }) {
    this.members = members; this.portrait = portrait; this.onPick = onPick; this.sig = '';
    if (!document.getElementById('hhbar-css')) { const s = document.createElement('style'); s.id = 'hhbar-css'; s.textContent = CSS; document.head.appendChild(s); }
    this.el = document.createElement('div'); this.el.id = 'hhbar'; document.body.appendChild(this.el);
    this.t = 0;
  }
  // their face: the same studio picture the Households panel uses (main.js portraitOf: their own body at their life stage, built
  // off screen once and cached); while it's being made the initial shows, and the bar redraws when it's ready
  face(id) { const u = this.portrait(id, () => { this.sig = ''; this.t = 0; }); return u || null; }
  refresh() { this.sig = ''; this.t = 0; }
  // called often; redraws only when someone, who he plays, mood or away changed
  update(dt = 0) {
    this.t -= dt; if (this.t > 0) return; this.t = .5;
    const L = this.members() || []; const sig = L.map((m) => [m.id, m.me, m.away, m.mood, !!this.face(m.id)].join(':')).join('|');
    if (sig === this.sig) return; this.sig = sig; this.el.textContent = '';
    for (const m of L) {
      const d = document.createElement('div'); d.className = 'm' + (m.me ? ' me' : '') + (m.away ? ' away' : ''); d.title = m.me ? m.name + ' (playing)' : 'Play ' + m.name + (m.away ? ' (somewhere else)' : '');
      const f = document.createElement('div'); f.className = 'f'; f.style.setProperty('--mood', m.mood || '#6c7a92');
      const url = this.face(m.id); if (url) f.style.backgroundImage = `url(${url})`; else { const b = document.createElement('b'); b.textContent = (m.name || '?')[0]; f.appendChild(b); }
      const s = document.createElement('span'); s.textContent = (m.name || '').split(' ')[0];
      d.append(f, s); d.addEventListener('pointerdown', (e) => { e.stopPropagation(); if (!m.me) this.onPick(m.id); }); this.el.appendChild(d);
    }
  }
}
