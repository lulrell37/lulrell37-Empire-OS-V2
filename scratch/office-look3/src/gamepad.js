// PS5 DualSense (any "standard" gamepad) in the game (owner, 2026-12-17: "i want to be able to use my ps5 controller to play").
// The browser Gamepad API; the DualSense in standard mapping:
//   buttons 0 ✕  1 ○  2 □  3 △  4 L1  5 R1  6 L2  7 R2  8 create  9 options  10 L3  11 R3  12-15 d-pad ↑↓←→  16 PS  17 touchpad
//   axes 0/1 left stick, 2/3 right stick
// On foot: left stick walks (relative to the camera, a full push runs), right stick turns the camera, L1 / R1 zoom, ✕ uses the
// nearest thing or talks to the nearest person, □ opens his own actions, △ the phone, ○ closes whatever is open, R3 recentres.
// In the car: R2 gas, L2 brake / reverse, left stick steers. In ANY menu (pie, dialogue, phone, panels): the d-pad or the left stick
// moves a gold focus ring between the buttons on screen (to the nearest one in that direction), ✕ presses it, ○ goes back.
// h: { P, cam, step hooks… } — everything the game owns is passed in, nothing here reaches into main.js.
const CSS = `.padfocus{outline:3px solid #d4a017!important;outline-offset:2px!important;box-shadow:0 0 0 6px rgba(212,160,23,.28),0 0 22px rgba(212,160,23,.55)!important;transform:scale(1.05);transition:transform .12s}`;
const DEAD = .18;
export class Gamepad {
  constructor(h) {
    this.h = h; this.prev = []; this.focus = null; this.rep = {}; this.connected = false; this.navT = 0;
    if (!document.getElementById('pad-css')) { const s = document.createElement('style'); s.id = 'pad-css'; s.textContent = CSS; document.head.appendChild(s); }
    addEventListener('gamepadconnected', (e) => { this.connected = true; h.toast && h.toast('🎮 Controller connected' + (e.gamepad && /DualSense|054c/i.test(e.gamepad.id) ? ' (DualSense)' : '') + '. ✕ use · ○ back · △ phone · □ actions'); });
    addEventListener('gamepaddisconnected', () => { this.connected = false; this.blur(); h.toast && h.toast('🎮 Controller disconnected'); });
  }
  pad() { const L = navigator.getGamepads ? navigator.getGamepads() : []; for (const g of L) if (g && g.connected) return g; return null; }
  // the buttons a finger could tap right now, in whatever is open on top (menus first; the HUD only when nothing is open)
  targets() {
    const vis = (el) => { if (!el || !el.getClientRects().length) return false; const s = getComputedStyle(el); if (s.visibility === 'hidden' || s.display === 'none' || s.pointerEvents === 'none') return false; /* opacity is left out: menus fade in */ const r = el.getBoundingClientRect(); return r.width > 4 && r.height > 4 && r.bottom > 0 && r.right > 0 && r.top < innerHeight && r.left < innerWidth; };
    const SEL = 'button,.pb,.pc,[data-pad],a[href],input[type=range],input[type=checkbox]';
    const layers = this.h.layers ? this.h.layers() : [];
    // a layer counts when anything in it shows (the pie's own box has no size: its options are placed round it)
    for (const l of layers) { const b = [...l.querySelectorAll(SEL)].filter(vis); if (b.length) return b; }
    return [...document.querySelectorAll(SEL)].filter(vis);
  }
  menuOpen() { return !!(this.h.menuOpen && this.h.menuOpen()); }
  blur() { if (this.focus) this.focus.classList.remove('padfocus'); this.focus = null; }
  setFocus(el) { if (this.focus === el) return; this.blur(); if (el) { el.classList.add('padfocus'); el.scrollIntoView && el.scrollIntoView({ block: 'nearest', inline: 'nearest' }); } this.focus = el; }
  // move the ring to the nearest button whose centre lies in that direction (a cone, distance weighted by how far off-axis)
  move(dx, dy) {
    const T = this.targets(); if (!T.length) return this.blur();
    // the first press lands on a real choice, never the close / back button in the middle of the pie
    if (!this.focus || !T.includes(this.focus)) return this.setFocus(T.find((el) => !el.matches('.pc') && !/^\s*(✕|×|‹)/.test(el.textContent || '')) || T[0]);
    const c = (el) => { const r = el.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; }, [fx, fy] = c(this.focus);
    let best = null, bs = Infinity;
    for (const el of T) { if (el === this.focus) continue; const [x, y] = c(el), vx = x - fx, vy = y - fy, along = vx * dx + vy * dy; if (along <= 2) continue;
      const off = Math.abs(vx * dy - vy * dx), sc = along + off * 2.2; if (sc < bs) { bs = sc; best = el; } }
    if (best) this.setFocus(best);
  }
  press(el) { if (!el) return; el.classList.remove('padfocus'); const r = el.getBoundingClientRect(), o = { bubbles: true, cancelable: true, clientX: r.left + r.width / 2, clientY: r.top + r.height / 2 };
    try { el.dispatchEvent(new PointerEvent('pointerdown', o)); el.dispatchEvent(new PointerEvent('pointerup', o)); } catch (e) {}
    if (typeof el.click === 'function') el.click(); else el.dispatchEvent(new MouseEvent('click', o)); this.focus = null; }
  // edge: pressed this frame (not last); held repeats after .4 s every .13 s (for the d-pad in long menus)
  edge(g, i, dt, repeat = false) { const on = !!(g.buttons[i] && g.buttons[i].pressed), was = !!this.prev[i];
    if (on && !was) { this.rep[i] = .4; return true; } if (on && repeat) { this.rep[i] -= dt; if (this.rep[i] <= 0) { this.rep[i] = .13; return true; } } return false; }
  keep(g) { this.prev = g.buttons.map((b) => b.pressed); }
  // a sport, a boat, a course (pause.js KEYS): its own keys, held for as long as the button is
  sport(G, g, lx, ly, dt) {
    const key = (i, code) => { const on = !!(g.buttons[i] && (g.buttons[i].pressed || g.buttons[i].value > .5)), was = !!this.prev[i]; if (on !== was) dispatchEvent(new KeyboardEvent(on ? 'keydown' : 'keyup', { code, bubbles: true, cancelable: true })); };
    key(0, 'Space'); if (G.key === 'tennis') key(2, 'KeyL'); if (G.key === 'golf') key(2, 'KeyC'); if (G.key === 'fort') key(6, 'ShiftLeft');
    if (G.key === 'golf') { const t = G.g.at ? (lx < -.3 ? 1 : lx > .3 ? -1 : 0) : 0; if (t || this.golfT) G.g.turn = t; this.golfT = t; }
    else if (lx || ly) this.h.walk && this.h.walk(lx, ly, Math.hypot(lx, ly) > .92, dt);
  }
  update(dt) {
    const g = this.pad(); if (!g) return null; const h = this.h, ax = (i) => { const v = g.axes[i] || 0; return Math.abs(v) < DEAD ? 0 : (v - Math.sign(v) * DEAD) / (1 - DEAD); };
    const val = (i) => (g.buttons[i] ? g.buttons[i].value : 0);
    const lx = ax(0), ly = ax(1), rx = ax(2), ry = ax(3);
    const menu = this.menuOpen();
    if (menu) { const q = h.quest && h.quest(); if (q) q.pb = g.buttons.map((b) => b.pressed || b.value > .5);   // the press that closes a menu is not also a blow
      // menus: d-pad / left stick move the ring, ✕ presses, ○ backs out
      let dx = 0, dy = 0; if (this.edge(g, 12, dt, true)) dy = -1; if (this.edge(g, 13, dt, true)) dy = 1; if (this.edge(g, 14, dt, true)) dx = -1; if (this.edge(g, 15, dt, true)) dx = 1;
      this.navT -= dt; if (!dx && !dy && (Math.abs(lx) > .6 || Math.abs(ly) > .6) && this.navT <= 0) { this.navT = .22; if (Math.abs(lx) > Math.abs(ly)) dx = Math.sign(lx); else dy = Math.sign(ly); }
      if (dx || dy) this.move(dx, dy);
      if (this.edge(g, 0, dt)) { if (this.focus && this.targets().includes(this.focus)) this.press(this.focus); else this.move(0, 1); }
      if (this.edge(g, 1, dt)) { this.blur(); h.back && h.back(); }
      if (rx || ry) h.scroll && h.scroll(ry * dt * 900);
    } else if (h.quest && h.quest()) { this.blur(); if (this.edge(g, 9, dt)) { this.keep(g); h.pause && h.pause(); return; } h.quest().pad(g, lx, ly); if (rx || ry) h.look && h.look(rx * dt * 2.6, ry * dt * 1.4); this.keep(g); return;
    } else if (h.game && h.game()) { this.blur(); this.sport(h.game(), g, lx, ly, dt); if (this.edge(g, 9, dt)) h.pause && h.pause(); if (rx || ry) h.look && h.look(rx * dt * 2.6, ry * dt * 1.4); this.keep(g); return { lx, ly, rx, ry };
    } else if (h.fly && h.fly()) {   // the free camera (main.js flyBy)
      this.blur(); const on = (i) => !!(g.buttons[i] && g.buttons[i].pressed); h.flyBy(lx, ly, (on(12) ? 1 : 0) - (on(13) ? 1 : 0), val(7) > .4, dt);
      if (this.edge(g, 11, dt) || this.edge(g, 1, dt)) h.setFly(false);
    } else if (h.build && h.build()) {
      // build mode in a home (houseBuild.js): the stick moves the view and what he holds, L1 / R1 turn it, L2 / R2 zoom
      this.blur(); const B = h.build(); let k = null; for (const [i, n] of [[0, 'use'], [1, 'back'], [2, 'sell'], [3, 'shop'], [4, 'left'], [5, 'right']]) if (this.edge(g, i, dt)) k = n;
      if (k || lx || ly) B.pad(k, lx, ly, dt); if (rx || ry) h.look && h.look(rx * dt * 2.6, ry * dt * 1.4); const z = val(7) - val(6); if (Math.abs(z) > .1) h.zoom && h.zoom(1 - z * dt * 1.4);
      this.prev = g.buttons.map((b) => b.pressed); return { lx, ly, rx, ry };
    } else {
      this.blur();
      if (h.driving && h.driving()) h.drive && h.drive(val(7) - val(6), lx);
      else if (lx || ly) h.walk && h.walk(lx, ly, Math.hypot(lx, ly) > .92, dt);
      // weapons (arms.js): L1 held = the wheel (the right stick picks), L2 aims, R2 fires, □ reloads, R1 swaps the two long guns
      const A = !(h.driving && h.driving()) && h.arms && h.arms(), got = !!A && A.any() && A.h.can(), gun = got && !!A.held();
      if (got || (A && A.wheel)) { if (this.edge(g, 4, dt)) A.openWheel(); if (A.wheel) { if (Math.hypot(rx, ry) > .45) A.point(rx, -ry); if (!(g.buttons[4] && g.buttons[4].pressed) && !A.tap) A.closeWheel(); this.prev = g.buttons.map((b) => b.pressed); return { lx, ly, rx, ry }; } }
      if (gun) { const aim = val(6) > .35, fire = val(7) > .35; if (aim !== !!this.wasAim) A.setAim(aim); this.wasAim = aim; if (fire !== !!this.wasFire) A.trigger(fire); this.wasFire = fire;
        if (this.edge(g, 5, dt)) A.swap(); if (this.edge(g, 2, dt)) A.reload(); if (A.wantAim && (rx || ry)) A.turn(rx * dt * 1.5, ry * dt * 1.1); }
      else if (this.edge(g, 7, dt) && !(h.driving && h.driving())) h.stepIn && h.stepIn();
      if (this.edge(g, 0, dt)) h.use && h.use();
      if (!gun && this.edge(g, 2, dt)) h.selfMenu && h.selfMenu();
      if (this.edge(g, 3, dt)) h.phone && h.phone();
      if (this.edge(g, 9, dt)) h.places && h.places();
      if (this.edge(g, 11, dt)) h.setFly && h.setFly(true);
    }
    const A2 = h.arms && h.arms(), aiming = A2 && A2.wantAim, l1 = A2 && A2.any() && A2.h.can(), r1 = l1 && A2.held();
    if (!aiming && (!menu || !(rx || ry))) { if (rx || ry) h.look && h.look(rx * dt * 2.6, ry * dt * 1.4); }
    if (!l1 && g.buttons[4] && g.buttons[4].pressed) h.zoom && h.zoom(1 + dt * 1.6); if (!r1 && g.buttons[5] && g.buttons[5].pressed) h.zoom && h.zoom(1 / (1 + dt * 1.6));
    this.prev = g.buttons.map((b) => b.pressed);
    return { lx, ly, rx, ry };
  }
}
