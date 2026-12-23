// His car (owner, 2026-12-13: "Have a car, drive."): a real model (Khronos glTF sample "Car Concept", CC-BY 4.0, fetched by
// fetch-city-assets.mjs, never a box), parked outside his house (or Dion's), drivable with a chase camera: arrow keys / WASD on a
// computer, the on-screen pedals and wheel on a phone. It drives where people can walk or cars drive (the city's nav grid), so it
// can't go through buildings or across an area border; Park leaves it where it stopped, saved in the sim (sim.js park()).
import * as THREE from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {gltfLoader} from './gltf.js';
import {floatGeo} from './matCache.js';
import {fetchBuf} from './stream.js';
import {CARS} from './sim.js';
import {dionStalls} from './hillsLayout.js';

export const CAR_PATH = 'assets/city/car/CarConcept.glb';
export const CAR_LEN = 4.6;   // metres, nose to tail
// where each household's car waits when it has never been parked: the street in front of the house
// (his car waits on the street in front of his penthouse tower downtown since 2026-12-17)
export const HOME_SPOT = { tarell: { area: 'city', x: 68, z: -52.5, yaw: Math.PI / 2 }, dion: { area: 'empirewood', ...dionStalls()[2] } };
// The model is 109 loose parts (every pedal and door panel its own draw). Everything but the wheels is fixed to the body, so parts of one
// material become one mesh: the same triangles in about 30 draws (owner, 2026-12-18: "fix the slowness").
// Each wheel is fused on its own: what rolls together, and the brake caliper, which only steers (drive.js carWheels tells them by name).
// loose: the doors and the hood stay their own pieces too (carControls.js opens them)
const SWING = /^Body(Door[LR]Color1|Hood)$/;
export function fuse(root, loose = false) {
  root.updateMatrixWorld(true); const by = new Map();
  root.traverse((o) => { if (!o.isMesh || Array.isArray(o.material)) return; let W = root, pad = '';
    for (let p = o; p && p !== root; p = p.parent) { if (/BrakePad/.test(p.name || '')) pad = 'BrakePad-'; if (/^Wheel(Front|Rear)[LR]$/.test(p.name || '') || (loose && SWING.test(p.name || ''))) { W = p; break; } }
    const k = W.uuid + pad + o.material.uuid + Object.keys(o.geometry.attributes).sort() + !!o.geometry.index; let e = by.get(k); if (!e) by.set(k, e = { W, pad: W === root ? '' : pad, list: [] }); e.list.push(o); });
  for (const { W, pad, list: all } of by.values()) { const list = all.filter((o) => o !== W); if (list.length < 2 || list.some((o) => o === W && W === root)) continue; const inv = new THREE.Matrix4().copy(W.matrixWorld).invert();
    const geos = list.map((o) => { const m = new THREE.Matrix4().multiplyMatrices(inv, o.matrixWorld), g = floatGeo(o.geometry.clone()).applyMatrix4(m); if (m.determinant() < 0 && g.index) { const a = g.index.array; for (let i = 0; i < a.length; i += 3) { const t = a[i]; a[i] = a[i + 1]; a[i + 1] = t; } } return g; });
    const one = mergeGeometries(geos); if (!one) continue; const m = new THREE.Mesh(one, list[0].material); m.name = pad + 'fused-' + (list[0].material.name || ''); W.add(m);
    for (const o of list) { if (o.children.length) { const g = new THREE.Group(); g.name = o.name; g.position.copy(o.position); g.quaternion.copy(o.quaternion); g.scale.copy(o.scale); for (const c of [...o.children]) g.add(c); o.parent.add(g); } o.removeFromParent(); } }
}
const protos = {};
export function loadProto(loose = false) {
  const id = loose ? 'loose' : 'whole';
  if (!protos[id]) protos[id] = (async () => {
    const buf = await fetchBuf(CAR_PATH);
    const g = await new Promise((res, rej) => gltfLoader().parse(buf, '', res, rej));
    const root = g.scene; root.updateMatrixWorld(true);
    const box = new THREE.Box3().setFromObject(root), size = box.getSize(new THREE.Vector3());
    // lay it nose-forward along +z, wheels on the ground, CAR_LEN long
    const wrap = new THREE.Group(); const inner = new THREE.Group(); inner.add(root);
    if (size.x > size.z) inner.rotation.y = Math.PI / 2;
    wrap.add(inner); wrap.updateMatrixWorld(true);
    const b2 = new THREE.Box3().setFromObject(wrap), s2 = b2.getSize(new THREE.Vector3()), c2 = b2.getCenter(new THREE.Vector3());
    const k = CAR_LEN / Math.max(s2.x, s2.z); inner.scale.setScalar(k); inner.position.set(-c2.x * k, -b2.min.y * k, -c2.z * k);
    fuse(root, loose);
    root.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.frustumCulled = true; } });
    return wrap;
  })().catch((e) => { delete protos[id]; throw e; });
  return protos[id];
}

// The life sim's handle on his car (lifeplay.js: the tap menu, Drive / lock / unlock, the patrol checks). Since 2026-12-18 there is
// one car system (owner: "unify the cars"): drive.js drives it, draws it and parks it, in the sim's own car record (sim.js cars,
// the model bought in Life › Homes & Car); this only asks it. main.js sets driveRef once the Drive exists.
export class PlayerCar {
  constructor(c) { Object.assign(this, c); const self = this; this.g = { get visible() { const m = self.mesh(); return !!(m && m.visible); }, traverse(f) { const m = self.mesh(); if (m) m.traverse(f); } }; }
  get D() { return this.driveRef ? this.driveRef() : null; }
  who() { return this.sim.me; }
  mesh() { const d = this.D; return d ? d.meshes[this.who()] : null; }
  // where it is parked (a garage entry has no x / z: it is in his garage)
  spot() { const d = this.D; if (d) return d.raw(this.who()); const c = this.sim.car(); if (!c) return null; return c.parked || { area: 'suburbs', ...(HOME_SPOT[this.who()] || HOME_SPOT.tarell) }; }
  get driving() { const d = this.D; return !!(d && d.driving); }
  near(px, pz, r = 4) { const s = this.spot(); return !!s && isFinite(s.x) && this.g.visible && Math.hypot(s.x - px, s.z - pz) < r; }
  update() {}
  enter() { const d = this.D; if (!d) return this.toast('The car is not ready yet.'); return d.enterParked(); }
  park() { const d = this.D; return !!(d && d.getOut()); }
  leave() { const d = this.D; return !!(d && d.getOut({ keepP: true, quiet: true })); }
}
