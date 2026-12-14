// The life sim in the world (owner, 2026-12-13): Dion's family living in his house (Elisa, Dina, DeAndre, Dino, on the photo-
// built rigged bodies, sized by life stage), the Life panel and its top-bar button, the social menu's relationship path and
// raising kids, Batman patrols with crime markers in the city, the lab with S.T.E.P.H.A.N.I.E., jail, and the car.
// main.js passes in what it owns (scene, player state, fades, travel); the rules are sim.js, the panel simui.js.
import * as THREE from 'three';
import {Sim, STAGES, mergeSim, ensureSim} from './sim.js';
import {SimUI, simOptions} from './simui.js';
import {RiggedBody} from './rigged.js';
import {PlayerCar} from './car.js';

const LINES = {
  elisa: { hi: 'Hey, sweetheart. Dinner\'s almost ready.', a: 'Same as always: keeping this house running and keeping Dion in line.', b: 'Stephanie called. That girl never sleeps; she lives in that lab.' },
  dina: { hi: 'Hey! Come in, come in.', a: 'Chasing the boys around, what else.', b: 'DeAndre has a test Friday. Help him study if you get a minute.' },
  deandre: { hi: 'Yo, what\'s up.', a: 'Just gaming. Or homework. Mostly gaming.', b: 'You think Steph would let me in the lab? She says I\'d blow it up.' },
  dino: { hi: 'Hi! Wanna see my drawing?', a: 'I\'m playing superheroes. I\'m Batman.', b: 'Mom says I can have a snack after homework.' },
};
const ROLE = { elisa: "Dion's wife · Stephanie's mom", dina: "Dion's wife · DeAndre and Dino's mom", deandre: "Dion and Dina's son · Stephanie's stepbrother", dino: "Dion and Dina's youngest · Stephanie's stepbrother" };
const COLOR = { elisa: '#ffb3c9', dina: '#ffd9a8', deandre: '#7fd3ff', dino: '#9fe0a8' };

export class LifePlay {
  // c: { scene, life, toast, fadeTo, later, sky, world, homes, places, P, area(), home(), groundY, areaAt, anims, labelSprite, camera, travel(id), top }
  constructor(c) {
    Object.assign(this, c); this.members = []; this.crimeMarks = []; this.tickT = 0;
    this.sim = new Sim(this.life);
    // another device's life (a baby born on the phone, a job taken on the computer) is joined in, never overwritten
    this.life.addJoiner((other) => { if (other && other.sim && typeof other.sim === 'object') { this.life.s.sim = ensureSim(mergeSim(other.sim, this.life.s.sim), Date.now()); this.sim.s = this.life.s.sim; } });
    this.ui = new SimUI({ sim: this.sim, life: this.life, toast: this.toast, where: () => this.where(), fade: (t, ms, fn) => this.fade(t, ms, fn),
      travel: (id) => this.travel && this.travel(id), drive: () => this.drive && this.drive(), patrol: (cr) => this.setPatrol(cr), goCrime: (i) => this.goCrime(i), jail: (h) => this.toast('🚔 Locked up for ' + h + ' hours. Life › Street to pay bail.', 4200) });
    if (this.top) { const b = document.createElement('button'); b.textContent = '⭐ Life'; b.id = 'bLife'; b.onclick = () => this.ui.toggle(); this.top.appendChild(b); }
    this.g = new THREE.Group(); this.g.name = 'life-family'; this.scene.add(this.g);
    this.markG = new THREE.Group(); this.markG.name = 'life-crimes'; this.scene.add(this.markG);
    this.car = new PlayerCar({ scene: this.scene, sim: this.sim, P: this.P, world: this.world, groundY: this.groundY, areaOf: this.areaAt, area: this.area, toast: this.toast, cam: this.cam,
      setPlayerHidden: (v) => { if (v) this.P.act = { hide: true, drive: true }; else if (this.P.act && this.P.act.drive) this.P.act = null; } });
    this.drive = () => this.tapCar();
  }
  // walk to the car (if it's here), then get in
  tapCar() {
    const s = this.car.spot(); if (!s) return this.toast('No car yet. Life › Homes & Car.');
    if (this.P.mode !== 'city' || s.area !== this.area()) return this.car.enter();
    if (Math.hypot(s.x - this.P.x, s.z - this.P.z) < 4 || !this.walkTo) return this.car.enter();
    if (!this.walkTo(s.x, s.z, () => this.car.enter(), 2.4)) this.car.enter(); else this.toast('Walking to your car…');
  }
  where() { const P = this.P; return { mode: P.mode, area: this.area(), hour: this.sky.hour, home: P.home }; }
  fade(text, ms, then) { if (text) this.toast(text, Math.max(1600, ms)); this.fadeTo(1, 400); this.later(() => { try { then && then(); } finally { this.fadeTo(0, 650); } }, ms); }
  loaded() { this.sim.reload(); this.spawnFamily(); if (this.sim.heroOf().patrol) this.setPatrol(this.sim.heroOf().patrol.crimes); }

  // ---- Dion's household: one rigged body each, inside his house; the boys play in the front yard in the daytime
  async spawnFamily() {
    if (!this.anims) return;
    const s = this.sim;
    for (const id of ['elisa', 'dina', 'deandre', 'dino']) {
      if (this.members.find((m) => m.id === id)) continue;
      const p = s.person(id); if (!p) continue;
      const fig = new THREE.Group(); fig.name = 'family-' + id;
      const lab = this.labelSprite(p.name.toUpperCase(), COLOR[id] || '#9fc3e6', '', .5); lab.position.y = 2.1; fig.add(lab);
      const h = this.homes.dion, start = h.nav.nearest(h.ox + (this.members.length - 1.5) * 1.6, h.oz - 1, 12) || [h.ox, h.oz];
      const m = { id, fig, lab, x: start[0], z: start[1], yaw: Math.PI, path: null, wait: 1 + Math.random() * 4, body: null, inside: true, name: p.name, role: ROLE[id], lines: LINES[id], family: true, mode: 'home', speed: 1.1 };
      this.g.add(fig); this.members.push(m);
      try { const b = new RiggedBody(p.body || id, this.anims, { casual: true }); await b.init(); fig.add(b.group); m.body = b; }
      catch (e) { console.warn('family body failed', id, e && e.message); m.missing = true; fig.visible = false; }   // never a blocky stand-in
    }
  }
  // Where each one is: inside Dion's house, or (the boys, daytime, if he's out in the suburbs) the front yard.
  updateFamily(dt) {
    const P = this.P, h = this.homes.dion, s = this.sim, day = this.sky.hour > 8 && this.sky.hour < 19;
    for (const m of this.members) {
      const p = s.person(m.id); if (!p || m.missing) { m.fig.visible = false; continue; }
      const st = STAGES.find((x) => x.id === p.stage) || STAGES[4];
      const outside = day && ['child', 'teen'].includes(p.stage) && p.home === 'dion';
      const nav = outside ? this.world.nav : h.nav;
      if (outside !== !m.inside) { m.inside = !outside; m.path = null; const sp = outside ? nav.nearest(64 + (m.id === 'dino' ? -3 : 3), 157, 10) : nav.nearest(h.ox, h.oz, 12); if (sp) { m.x = sp[0]; m.z = sp[1]; } }
      // only drawn where he can see them: in Dion's house while he's in it, the yard while he's in the suburbs
      const vis = p.home === 'dion' && (m.inside ? P.mode === 'home' && P.home === 'dion' : P.mode === 'city' && this.area() === 'suburbs');
      m.fig.visible = vis; if (!vis) continue;
      m.mode = m.inside ? 'home' : 'city';
      const near = Math.hypot(P.x - m.x, P.z - m.z) < 2.4;
      if (near) { m.path = null; m.yaw = Math.atan2(P.x - m.x, P.z - m.z); }
      else if (m.path && m.path.length) { const t = m.path[0], dx = t[0] - m.x, dz = t[1] - m.z, d = Math.hypot(dx, dz); if (d < .3) m.path.shift(); else { const sp = m.speed * dt * (st.scale < .7 ? .8 : 1); m.x += dx / d * Math.min(sp, d); m.z += dz / d * Math.min(sp, d); m.yaw = Math.atan2(dx, dz); } }
      else { m.wait -= dt; if (m.wait <= 0) { m.wait = 3 + Math.random() * 6; const r = m.inside ? 4.5 : 7, cx = m.inside ? h.ox : 64, cz = m.inside ? h.oz : 156; for (let k = 0; k < 8; k++) { const x = cx + (Math.random() - .5) * 2 * r, z = cz + (Math.random() - .5) * 2 * r; if (nav.at(x, z)) { const pa = nav.path(m.x, m.z, x, z); if (pa && pa.length) { m.path = pa; break; } } } } }
      m.y = m.inside ? 0 : this.groundY(m.x, m.z);
      m.fig.position.set(m.x, m.y, m.z); m.fig.rotation.y = m.yaw;
      if (m.body) { m.body.group.scale.setScalar(st.scale); m.lab.position.y = 2.1 * st.scale + .15; m.body.lod(this.camera.position.distanceTo(m.fig.position)); m.body.setPose({ moving: !!(m.path && m.path.length), speed: m.speed, talk: near }, dt); }
    }
  }
  // for main.js pickWalker: tappable like the city's residents (k 'actor' opens the same menu: Social, lines, Goodbye)
  pickables() { const c = this.car, s = c.spot(), car = s && c.g.visible && !c.driving ? [{ k: 'car', p: null, x: s.x, z: s.z, y: this.groundY(s.x, s.z), r: 2.3, h: 1.6 }] : [];
    return car.concat(this.members.filter((m) => m.fig.visible).map((m) => ({ k: 'actor', p: m, x: m.x, z: m.z, y: m.y || 0, r: .5, h: 2 * ((STAGES.find((x) => x.id === (this.sim.person(m.id) || {}).stage) || {}).scale || 1) }))); }

  // ---- the social menu: extra steps from the sim, and running them
  socialExtra(t) { try { return simOptions(this.sim, this.life, t); } catch (e) { console.warn('sim options failed', e && e.message); return { opts: [], target: t }; } }
  socialPick(t, op) {
    const s = this.sim;
    if (op.rom) { const tt = this.socialExtra(t).target; const r = s.romance(tt, op.rom); if (r.fade) this.fade('', 1700, () => {}); return r.text; }
    if (op.raise) return s.raise(t.id, op.raise).text;
    if (op.team === 'patrol') { const r = s.startPatrol(this.sky.hour); if (r.ok) this.setPatrol(r.crimes); return r.text; }
    if (op.team === 'lab') { if (this.P.mode !== 'lab') return '"Meet me down in the lab," she says. (Empire Wood › the mansion › the hatch.)'; const opts = s.experimentOptions(); const k = opts[Math.floor(Math.random() * opts.length)].k; const r = s.experiment(k); this.fade('🧪 Working in the lab…', 1500, () => {}); return r.text; }
    return '';
  }

  // ---- Batman patrols: red markers in Empire City; walking up to one stops the crime (Batman drops in)
  setPatrol(crimes) {
    for (const m of this.crimeMarks) this.markG.remove(m.obj); this.crimeMarks = [];
    if (!crimes) return;
    const nav = this.world.nav, P = this.P;
    // spots: real walkable points downtown, near enough to reach on foot, apart from each other
    const cx = this.area() === 'city' && P.mode === 'city' ? P.x : 25, cz = this.area() === 'city' && P.mode === 'city' ? P.z : -3;
    for (const c of crimes) {
      if (c.done) continue;
      let spot = c.at; for (let k = 0; !spot && k < 40; k++) { const a = Math.random() * 6.28, r = 25 + Math.random() * 55, x = cx + Math.cos(a) * r, z = cz + Math.sin(a) * r; const n = nav.nearest(x, z, 8); if (n && this.areaAt(n[0], n[1]) === 'city' && !this.crimeMarks.some((q) => Math.hypot(q.x - n[0], q.z - n[1]) < 15)) spot = n; }
      if (!spot) spot = nav.nearest(cx, cz, 20) || [cx, cz]; c.at = spot;
      const obj = new THREE.Group();
      const col = new THREE.Mesh(new THREE.CylinderGeometry(.9, .9, 14, 16, 1, true), new THREE.MeshBasicMaterial({ color: 0xff2a2a, transparent: true, opacity: .28, depthWrite: false, side: THREE.DoubleSide, fog: false }));
      col.position.y = 7; obj.add(col);
      const lab = this.labelSprite('🚨 ' + c.title, '#ff6b6b', '', .7); lab.position.y = 3.2; obj.add(lab);
      obj.position.set(spot[0], this.groundY(spot[0], spot[1]), spot[1]); this.markG.add(obj);
      this.crimeMarks.push({ id: c.id, x: spot[0], z: spot[1], obj, col });
    }
  }
  goCrime(i) { const m = this.crimeMarks.find((q) => q.id === i); if (!m) return; if (this.area() !== 'city' || this.P.mode !== 'city') { if (this.travel) this.travel('city'); return this.toast('Heading downtown. The markers are red pillars.'); } if (this.walkTo) this.walkTo(m.x, m.z, null, 1); }
  updatePatrol(dt, t) {
    this.markG.visible = this.P.mode === 'city' && this.area() === 'city';
    for (const m of this.crimeMarks) { m.col.material.opacity = .2 + .12 * Math.sin(t * 4 + m.id); m.col.material.color.setHex(Math.sin(t * 6) > 0 ? 0xff2a2a : 0x2a5aff); }
    if (!this.markG.visible || this.busyCrime) return;
    const m = this.crimeMarks.find((q) => Math.hypot(q.x - this.P.x, q.z - this.P.z) < 3.2); if (!m) return;
    this.busyCrime = true;
    this.fade('🦇 Batman drops in from the rooftops…', 1800, () => { const r = this.sim.stopCrime(m.id); this.markG.remove(m.obj); this.crimeMarks = this.crimeMarks.filter((q) => q !== m); this.toast(r.text, 4200); this.busyCrime = false; });
  }

  update(dt, t) {
    this.tickT -= dt; if (this.tickT <= 0) { this.tickT = 5; for (const e of this.sim.tick()) this.toast(e, 4200); }
    this.updateFamily(dt); this.updatePatrol(dt, t); this.car.update(dt);
  }
}
