import { gesturePose } from './gestures.js';
// S.C.O.U.T. and P.U.L.S.E. with laptops (owner, 2026-12-13: first "out on the streets", then "put Scout and Pulse back in the
// office"): they walk the office floor now (main.js passes the office's nav, floor height and spots). Before that they walked downtown, working the leads and
// the numbers; tapping one opens that part of the app (Leads, Analytics). They wander between spots near the tower and the
// Studio on the city's own nav, stop now and then to type, and turn to face him when he comes close.
import * as THREE from 'three';

// A laptop held open in front of the chest, screen lit; parent = the figure's hips group (makeFigure's P.hips).
export function laptop(color) {
  const g = new THREE.Group(), shell = new THREE.MeshStandardMaterial({ color: 0x2b2f36, roughness: .35, metalness: .6 });
  const base = new THREE.Mesh(new THREE.BoxGeometry(.36, .022, .25), shell); g.add(base);
  const lid = new THREE.Group(); lid.position.set(0, .011, -.12); lid.rotation.x = -1.85; g.add(lid);
  const back = new THREE.Mesh(new THREE.BoxGeometry(.36, .018, .25), shell); back.position.z = .125; lid.add(back);
  const scr = new THREE.Mesh(new THREE.PlaneGeometry(.32, .21), new THREE.MeshBasicMaterial({ color: new THREE.Color(color).lerp(new THREE.Color('#ffffff'), .55), toneMapped: false }));
  scr.position.set(0, .011, .125); scr.rotation.x = -Math.PI / 2; lid.add(scr);
  g.position.set(0, .36, .3); g.rotation.x = .25; return g;
}
// A.R.A.'s tablet on her rounds (owner, 2026-12-22: "i think ara has a cli board, lets chage that to a talet"): an 11-inch slate,
// 178 x 248 mm and 6 mm thick, rounded aluminium shell, black glass edge to edge, a lit screen with the floor's check-ins, the
// camera on the back. Its middle is the group's origin, the screen faces +z, its top is +y. holdTablet puts it in her hands.
function slab(w, h, r, d, bev) {
  const s = new THREE.Shape(), x = w / 2 - bev, y = h / 2 - bev;
  s.moveTo(-x + r, -y); s.lineTo(x - r, -y); s.absarc(x - r, -y + r, r, -Math.PI / 2, 0); s.lineTo(x, y - r); s.absarc(x - r, y - r, r, 0, Math.PI / 2);
  s.lineTo(-x + r, y); s.absarc(-x + r, y - r, r, Math.PI / 2, Math.PI); s.lineTo(-x, -y + r); s.absarc(-x + r, -y + r, r, Math.PI, Math.PI * 1.5);
  const g = new THREE.ExtrudeGeometry(s, { depth: d - 2 * bev, bevelEnabled: bev > 0, bevelThickness: bev, bevelSize: bev, bevelSegments: 4, curveSegments: 10 }); g.translate(0, 0, -(d - 2 * bev) / 2); return g;
}
function tabletScreen() {
  const c = document.createElement('canvas'); c.width = 512; c.height = 728; const x = c.getContext('2d');
  const bg = x.createLinearGradient(0, 0, 0, 728); bg.addColorStop(0, '#1b1426'); bg.addColorStop(1, '#0c0f18'); x.fillStyle = bg; x.fillRect(0, 0, 512, 728);
  const rr = (a, b, w, h, r, f) => { x.fillStyle = f; x.beginPath(); x.roundRect(a, b, w, h, r); x.fill(); }, t = (s, a, b, f, k = '#f2ecf6', al = 'left') => { x.fillStyle = k; x.font = f; x.textAlign = al; x.fillText(s, a, b); };
  t('EMPIRE', 28, 34, '600 16px sans-serif', '#a99bb8'); rr(448, 21, 34, 15, 4, '#a99bb8'); rr(451, 24, 24, 9, 2, '#1b1426');
  t('Floor check-ins', 28, 88, '700 38px sans-serif'); t('Today', 30, 118, '400 20px sans-serif', '#a99bb8');
  [['J.A.R.V.I.S.', 'Builds', '#5ec8ff', 1], ['S.E.L.E.N.E.', 'Design', '#ff8fc4', 1], ['A.T.L.A.S.', 'Money', '#7fe0a0', 1], ['S.C.R.I.B.E.', 'Scripts', '#ffc96b', 0], ['R.O.G.U.E.', 'Video', '#ff7a6b', 0], ['W.I.R.E.', 'News', '#b79bff', 0]].forEach(([n, r, k, ok], i) => {
    const y = 142 + i * 78; rr(24, y, 464, 66, 14, 'rgba(255,255,255,.07)'); x.fillStyle = k; x.beginPath(); x.arc(60, y + 33, 18, 0, 7); x.fill();
    t(n, 94, y + 30, '600 22px sans-serif'); t(r, 94, y + 53, '400 17px sans-serif', '#a99bb8');
    x.lineWidth = 3; x.strokeStyle = ok ? '#7fe0a0' : '#5b5168'; x.beginPath(); x.arc(452, y + 33, 14, 0, 7); x.stroke(); if (ok) { x.beginPath(); x.moveTo(445, y + 33); x.lineTo(450, y + 39); x.lineTo(460, y + 27); x.stroke(); } });
  rr(24, 624, 464, 76, 18, '#b23a78'); t('Next desk', 256, 671, '700 27px sans-serif', '#fff', 'center');
  const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 4; return tex;
}
export function tablet() {
  const g = new THREE.Group(); g.name = 'araTablet'; const alu = new THREE.MeshStandardMaterial({ color: 0x8d9097, metalness: .85, roughness: .34 }), glass = new THREE.MeshStandardMaterial({ color: 0x07080a, roughness: .08, metalness: .1 });
  const add = (geo, m, x = 0, y = 0, z = 0) => { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); g.add(o); return o; };
  add(slab(.178, .248, .014, .006, .0016), alu); add(slab(.1745, .2445, .0135, .0008, 0), glass, 0, 0, .0031);
  const scr = add(new THREE.PlaneGeometry(.1625, .231), new THREE.MeshBasicMaterial({ map: tabletScreen(), color: 0xd8d8d8, toneMapped: false }), 0, 0, .0038); scr.name = 'tabletScreen';
  add(slab(.024, .024, .006, .002, .0005), alu, .07, .105, -.0036); const lens = add(new THREE.CylinderGeometry(.0075, .0075, .0012, 20), glass, .07, .105, -.005); lens.rotation.x = Math.PI / 2;
  add(new THREE.BoxGeometry(.018, .0014, .0026), alu, .06, .1243, 0); return g;
}
// How she holds it: the left forearm out under it, the right hand over the glass, tapping now and then; it also plays while she walks.
export function tabletHold(t, moving) {
  const tap = moving ? 0 : Math.max(0, Math.sin(t * 5)) * (Math.sin(t * .9) > 0 ? 1 : 0);
  return { w: 1, headPitch: moving ? .1 : .26, L: { u: [.14, -.93, .24], l: [-.42, .16, .88] }, R: moving ? null : { u: [.16, -.9, .3], l: [-.5, .66 - .1 * tap, .8] } };
}
// lays the tablet on the hand under it (the photo body's own left hand; a plain figure gets the same place by measure)
const _h = new THREE.Vector3();
export function holdTablet(tab, fig) {
  const b = fig.userData.rigged, m = b && b.active, hand = m && m.bones && m.plusX && m.bones['hand_' + (m.plusX === 'l' ? 'r' : 'l')];
  if (hand) { hand.getWorldPosition(_h); fig.worldToLocal(_h); tab.position.set(_h.x + .075, _h.y + .092, _h.z + .085); } else tab.position.set(-.06, 1.12, .36);
  tab.rotation.set(-1.02, Math.PI, 0, 'YXZ');   // the screen up and back to her eyes, its top away from her
}

const WHO = {
  scout: { name: 'S.C.O.U.T.', role: 'Lead Scout & Outbound', color: '#2E86FF', app: 'leads', skin: '#b57a52', hair: '#16110d', shirt: '#2E86FF', pants: '#22262e', at: [-8, -3],
    lines: { hi: 'Mr. Burrus. Working the pipeline on the move — three warm ones since lunch.', a: 'Signals from job posts and review spikes. I qualify them, score the heat, and the hot ones get a first touch.', b: 'Want to see the board? Everything I found is in the leads.', go: 'Pulling up the leads for you, sir.' } },
  pulse: { name: 'P.U.L.S.E.', role: 'Analytics Tracker', color: '#8FB7C9', app: 'analytics', skin: '#e0b08a', hair: '#3a2416', shirt: '#8FB7C9', pants: '#2a2f38', at: [40, -1],
    lines: { hi: 'Numbers are live, Mr. Burrus. I keep the whole Empire on one screen.', a: 'Revenue against target, the content pipeline, the trading record, the outreach funnel and the Empire Score.', b: 'The analytics are one tap away if you want the full picture.', go: 'Opening the analytics, sir.' } },
};
// where they wander: sidewalks and plazas around the tower, the Studio and the main avenue
const SPOTS = [[-8, -3], [8, -3], [25, -6], [40, -1], [-25, -6], [-40, -2], [0, -20], [0, 10], [-25, 3], [25, 4], [50, -20], [-50, -20]];

export class Walkers {
  constructor(scene, nav, makeFigure, { y = 0, mode = 'city', spots = SPOTS } = {}) {
    this.nav = nav; this.list = []; this.y = y; this.mode = mode; this.spots = spots;
    for (const [id, w] of Object.entries(WHO)) {
      const fig = makeFigure({ shirt: w.shirt, pants: w.pants, skin: w.skin, hair: w.hair, label: w.name, labelColor: w.color, sub: w.role, big: true }); fig.userData.look = { skin: w.skin, hair: w.hair };
      const P = fig.userData.P; P.hips.add(laptop(w.color)); scene.add(fig);
      const at = spots === SPOTS ? w.at : spots[id === 'scout' ? 0 : spots.length - 1], st = nav.nearest(at[0], at[1], 20) || at;
      this.list.push({ id, persona: id, name: w.name, role: w.role, app: w.app, lines: w.lines, fig, x: st[0], z: st[1], yaw: 0, path: null, wait: 2 + Math.random() * 6, mode: this.mode, y: this.y, group: fig, speed: 1.5 });
    }
  }
  // the walker near a tap on the ground (h = {x, z}), or null
  pick(h) { let best = null, bd = 1.5; for (const w of this.list) { const d = Math.hypot(w.x - h.x, w.z - h.z); if (d < bd) { bd = d; best = w; } } return best; }
  // hold one still while he talks to them
  hold(w, s = 30) { w.path = null; w.wait = s; }
  update(dt, P, visible) {
    for (const w of this.list) {
      w.fig.visible = visible; if (!visible) continue;
      let moving = false;
      if (w.path && w.path.length) { const t = w.path[0], dx = t[0] - w.x, dz = t[1] - w.z, d = Math.hypot(dx, dz);
        if (d < .25) { w.path.shift(); if (!w.path.length) { w.path = null; w.wait = 6 + Math.random() * 12; } }
        else { const s = Math.min(w.speed * dt, d); w.x += dx / d * s; w.z += dz / d * s; w.yaw = Math.atan2(dx, dz); moving = true; } }
      else { w.wait -= dt;
        const near = P.mode === this.mode && Math.hypot(P.x - w.x, P.z - w.z) < 6; if (near) { w.yaw = Math.atan2(P.x - w.x, P.z - w.z); w.wait = Math.max(w.wait, 2); }
        if (w.wait <= 0) { for (let k = 0; k < 6 && !w.path; k++) { const s = this.spots[Math.floor(Math.random() * this.spots.length)], n = this.nav.nearest(s[0] + (Math.random() - .5) * 6, s[1] + (Math.random() - .5) * 4, 12);
            if (n) { const pa = this.nav.path(w.x, w.z, n[0], n[1]); if (pa && pa.length && pa.length < 90) w.path = pa; } } if (!w.path) w.wait = 3; } }
      w.fig.position.set(w.x, this.y, w.z); let df = ((w.yaw - w.fig.rotation.y + Math.PI) % (Math.PI * 2) + Math.PI * 2) % (Math.PI * 2) - Math.PI; w.fig.rotation.y += df * Math.min(1, dt * 8);
      w.fig.userData.setPose({ moving, speed: w.speed * 1.4, typing: !moving && !w.gesture, gesture: moving ? null : gesturePose(w.gesture) }, dt);
      // arms forward, holding the laptop (typing when standing still)
      const A = w.fig.userData.P, ty = moving ? 0 : Math.sin(performance.now() * .018 + w.x) * .07;
      A.armL.top.rotation.x = -.95 + ty; A.armR.top.rotation.x = -.95 - ty; A.armL.knee.rotation.x = -.75; A.armR.knee.rotation.x = -.75;
      A.armL.top.rotation.z = .18; A.armR.top.rotation.z = -.18;
    }
  }
}
