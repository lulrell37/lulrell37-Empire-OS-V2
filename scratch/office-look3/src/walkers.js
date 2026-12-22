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
// A clipboard with a sheet, held flat against the chest (A.R.A. on her rounds).
export function clipboard() {
  const g = new THREE.Group();
  g.add(new THREE.Mesh(new THREE.BoxGeometry(.24, .32, .012), new THREE.MeshStandardMaterial({ color: 0x8a5a35, roughness: .6 })));
  const paper = new THREE.Mesh(new THREE.PlaneGeometry(.2, .26), new THREE.MeshStandardMaterial({ color: 0xf4f1e8, roughness: .9 })); paper.position.z = .007; g.add(paper);
  const clip = new THREE.Mesh(new THREE.BoxGeometry(.09, .03, .02), new THREE.MeshStandardMaterial({ color: 0xc0c4c8, metalness: .8, roughness: .3 })); clip.position.set(0, .15, .012); g.add(clip);
  return g;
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
