// His car (owner, 2026-12-13: "Have a car, drive."): a real model (Khronos glTF sample "Car Concept", CC-BY 4.0, fetched by
// fetch-city-assets.mjs, never a box), parked outside his house (or Dion's), drivable with a chase camera: arrow keys / WASD on a
// computer, the on-screen pedals and wheel on a phone. It drives where people can walk or cars drive (the city's nav grid), so it
// can't go through buildings or across an area border; Park leaves it where it stopped, saved in the sim (sim.js park()).
import * as THREE from 'three';
import {GLTFLoader} from 'three/examples/jsm/loaders/GLTFLoader.js';
import {fetchBuf} from './stream.js';
import {CARS} from './sim.js';

export const CAR_PATH = 'assets/city/car/CarConcept.glb';
export const CAR_LEN = 4.6;   // metres, nose to tail
// where each household's car waits when it has never been parked: the street in front of the house
export const HOME_SPOT = { tarell: { x: 58, z: 146.5, yaw: Math.PI / 2 }, dion: { x: 70, z: 154, yaw: -Math.PI / 2 } };
let proto = null;
function loadProto() {
  if (!proto) proto = (async () => {
    const buf = await fetchBuf(CAR_PATH);
    const g = await new Promise((res, rej) => new GLTFLoader().parse(buf, '', res, rej));
    const root = g.scene; root.updateMatrixWorld(true);
    const box = new THREE.Box3().setFromObject(root), size = box.getSize(new THREE.Vector3());
    // lay it nose-forward along +z, wheels on the ground, CAR_LEN long
    const wrap = new THREE.Group(); const inner = new THREE.Group(); inner.add(root);
    if (size.x > size.z) inner.rotation.y = Math.PI / 2;
    wrap.add(inner); wrap.updateMatrixWorld(true);
    const b2 = new THREE.Box3().setFromObject(wrap), s2 = b2.getSize(new THREE.Vector3()), c2 = b2.getCenter(new THREE.Vector3());
    const k = CAR_LEN / Math.max(s2.x, s2.z); inner.scale.setScalar(k); inner.position.set(-c2.x * k, -b2.min.y * k, -c2.z * k);
    root.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.frustumCulled = true; } });
    return wrap;
  })().catch((e) => { proto = null; throw e; });
  return proto;
}

export class PlayerCar {
  // c: { scene, sim, P, world, groundY, areaOf(x,z), area(), toast, cam, setPlayerHidden(bool), mount }
  constructor(c) {
    Object.assign(this, c); this.g = new THREE.Group(); this.g.name = 'player-car'; this.scene.add(this.g); this.g.visible = false;
    this.model = null; this.modelFor = null; this.driving = false; this.speed = 0; this.steer = 0; this.keys = {}; this.wheels = [];
    // typing in the phone (a text, an address) never steers the car; a key held when the window loses focus is let go
    const typing = (e) => { const t = e.target; return !!t && (t.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName || '')); };
    addEventListener('keydown', (e) => { if (this.driving && !typing(e)) { this.keys[e.key.toLowerCase()] = true; if (e.key.startsWith('Arrow') || e.key === ' ') e.preventDefault(); } });
    addEventListener('keyup', (e) => { this.keys[e.key.toLowerCase()] = false; });
    addEventListener('blur', () => { this.keys = {}; });
    // the phone's controls (shown only while driving)
    const pad = this.pad = document.createElement('div'); pad.id = 'drivePad';
    pad.innerHTML = '<style>#drivePad{position:fixed;inset:auto 0 max(10px,env(safe-area-inset-bottom)) 0;display:none;justify-content:space-between;padding:0 12px;z-index:26;pointer-events:none}#drivePad div{display:flex;gap:10px;pointer-events:auto}#drivePad button{width:64px;height:64px;border-radius:50%;border:2px solid rgba(255,255,255,.35);background:rgba(10,16,28,.75);color:#fff;font-size:24px;touch-action:none;-webkit-user-select:none;user-select:none}#drivePad .park{width:auto;border-radius:16px;padding:0 16px;font-size:15px}</style>' +
      '<div><button data-k="arrowleft">◀</button><button data-k="arrowright">▶</button></div><div><button class="park" data-park>🅿️ Park</button><button data-k="arrowdown">⏬</button><button data-k="arrowup">⏫</button></div>';
    (this.mount || document.body).appendChild(pad);
    pad.querySelectorAll('[data-k]').forEach((b) => { const on = (v) => (e) => { e.preventDefault(); this.keys[b.dataset.k] = v; }; b.onpointerdown = on(true); b.onpointerup = b.onpointerleave = b.onpointercancel = on(false); });
    pad.querySelector('[data-park]').onclick = () => this.park();
  }
  who() { return this.sim.me; }
  spot() { const c = this.sim.car(); if (!c) return null; return c.parked || { area: 'suburbs', ...(HOME_SPOT[this.who()] || HOME_SPOT.tarell) }; }
  async ensureModel() {
    const c = this.sim.car(); if (!c) return null;
    if (this.model && this.modelFor === c.model) return this.model;
    const base = await loadProto(); if (this.model) this.g.remove(this.model);
    const m = base.clone(true); const col = new THREE.Color((CARS[c.model] || CARS.sedan).color);
    this.wheels = [];
    m.traverse((o) => { if (o.isMesh) { const mats = Array.isArray(o.material) ? o.material : [o.material]; o.material = mats.map((x) => { if (x && /^Paint/.test(x.name || '')) { const y = x.clone(); y.color = col.clone(); return y; } return x; }); if (o.material.length === 1) o.material = o.material[0]; } if (/^Wheel(Front|Rear)[LR]$/.test(o.name)) this.wheels.push(o); });
    this.model = m; this.modelFor = c.model; this.g.add(m); return m;
  }
  near(px, pz, r = 4) { const s = this.spot(); return !!s && this.g.visible && Math.hypot(s.x - px, s.z - pz) < r; }
  // shown when it's parked in the area he's in, out in the open
  update(dt) {
    const P = this.P, s = this.spot();
    if (!this.driving) {
      const show = !!s && P.mode === 'city' && s.area === this.area();
      if (show && !this.model && !this.loading) { this.loading = true; this.ensureModel().catch((e) => console.warn('car failed', e && e.message)).finally(() => { this.loading = false; }); }
      if (show && this.model && this.modelFor !== (this.sim.car() || {}).model && !this.loading) { this.loading = true; this.ensureModel().finally(() => { this.loading = false; }); }
      this.g.visible = show && !!this.model; if (this.g.visible) { this.g.position.set(s.x, this.groundY(s.x, s.z), s.z); this.g.rotation.y = s.yaw || 0; }
      return;
    }
    // driving. If something moved him out of the car (Places, Home, a door, a loading screen) it stays parked where it stood.
    if (P.mode !== 'city' || this.area() !== this.driveArea || Math.hypot(P.x - this.x, P.z - this.z) > 1) return this.leave();
    const k = this.keys, up = k.arrowup || k.w, down = k.arrowdown || k.s, left = k.arrowleft || k.a, right = k.arrowright || k.d, top = ((CARS[(this.sim.car() || {}).model] || CARS.sedan).speed);
    if (up) this.speed += 9 * dt; else if (down) this.speed -= (this.speed > 0 ? 16 : 6) * dt; else this.speed *= Math.max(0, 1 - 1.6 * dt);
    if (k[' ']) this.speed *= Math.max(0, 1 - 6 * dt);
    this.speed = Math.max(-6, Math.min(top, this.speed));
    const want = (left ? 1 : 0) - (right ? 1 : 0); this.steer += (want - this.steer) * Math.min(1, dt * 6);
    this.yaw += this.steer * dt * 1.9 * Math.min(1, Math.abs(this.speed) / 6) * Math.sign(this.speed || 1);
    const nx = this.x + Math.sin(this.yaw) * this.speed * dt, nz = this.z + Math.cos(this.yaw) * this.speed * dt;
    // the nose has to stay on open ground, in this area: a wall or a border stops the car dead
    const fx = nx + Math.sin(this.yaw) * Math.sign(this.speed || 1) * 2.1, fz = nz + Math.cos(this.yaw) * Math.sign(this.speed || 1) * 2.1;
    if (this.world.nav.at(fx, fz) && this.world.nav.at(nx, nz) && this.areaOf(fx, fz) === this.area()) { this.x = nx; this.z = nz; }
    else { if (Math.abs(this.speed) > 8) this.toast('Bump.', 900); this.speed = 0; }
    for (const w of this.wheels) w.rotation.x += this.speed * dt / .34;
    this.g.position.set(this.x, this.groundY(this.x, this.z), this.z); this.g.rotation.y = this.yaw;
    P.x = this.x; P.z = this.z; P.yaw = this.yaw; P.path = null;   // he is in the car: the area, streaming and the save follow it
    // chase camera behind the car
    const cam = this.cam; let dy = (this.yaw + Math.PI) - cam.yaw; dy = Math.atan2(Math.sin(dy), Math.cos(dy)); cam.yaw += dy * Math.min(1, dt * 3);
    cam.pitch += (.32 - cam.pitch) * Math.min(1, dt * 3); cam.dist += (12 - cam.dist) * Math.min(1, dt * 3);
  }
  async enter() {
    const s = this.spot(); if (!s) return this.toast('No car. Life › Homes & Car.');
    if (this.P.mode !== 'city' || s.area !== this.area()) return this.toast(`Your car is parked in ${s.area === 'city' ? 'Empire City' : s.area === 'suburbs' ? 'The Suburbs' : s.area}. Go there first.`, 3200);
    try { await this.ensureModel(); } catch (e) { return this.toast("The car couldn't load: " + (e && e.message), 3200); }
    this.driving = true; this.driveArea = this.area(); this.x = s.x; this.z = s.z; this.yaw = s.yaw || 0; this.P.x = s.x; this.P.z = s.z; this.P.path = null; this.speed = 0; this.g.visible = true; this.setPlayerHidden(true);
    this.pad.style.display = 'flex'; this.toast('Driving. Arrow keys / WASD (or the pedals), 🅿️ to park.', 3600);
  }
  // he left the car some other way than Park: it is parked where it stopped, in the area he drove it in, and he is
  // shown again wherever the game put him (not moved back beside the car)
  leave() {
    if (!this.driving) return; this.driving = false; this.speed = 0; this.keys = {}; this.pad.style.display = 'none';
    this.sim.park({ area: this.driveArea, x: +this.x.toFixed(2), z: +this.z.toFixed(2), yaw: +this.yaw.toFixed(3) });
    this.g.visible = false; this.setPlayerHidden(false); this.cam.pitch = .95; this.cam.dist = 34;
  }
  park() {
    if (!this.driving) return; this.driving = false; this.speed = 0; this.keys = {}; this.pad.style.display = 'none';
    this.sim.park({ area: this.area(), x: +this.x.toFixed(2), z: +this.z.toFixed(2), yaw: +this.yaw.toFixed(3) });
    // he steps out beside the driver's door, on open ground
    const sx = this.x + Math.cos(this.yaw) * 1.8, sz = this.z - Math.sin(this.yaw) * 1.8, n = this.world.nav.nearest(sx, sz, 8) || [this.x, this.z];
    this.P.x = n[0]; this.P.z = n[1]; this.setPlayerHidden(false); this.cam.pitch = .95; this.cam.dist = 34; this.toast('Parked.');
  }
}
