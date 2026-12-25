// What cooking looks like (owner, 2026-12-21: "i should actually see characters getting what they need to cook, pans etc, doing the
// animations like prepping depending on the food and putting food, cooking it and actually putting it on a plate… and i should
// actually see him put it in the fridge"). Real models (tools/interiors/kitchenware.py) set down on the counter and the stove,
// and carried in a person's real hands: each frame, after the clip has posed the body (main.js render → afterPose), a one-hand
// thing sits in the hand bone, and a two-hand thing (a pan, the baking dish, a grocery bag) is held out in front at waist height
// with both hands brought onto its sides by the same two-bone reach the fridge and the hug use (contact.js). Steam rises off a
// pan while it cooks. No blocks or cylinders: everything shown is a modelled piece.
import * as THREE from 'three';
import {instance} from './estateProps.js';
import {bonesOf, reachTo} from './contact.js';

const _a = new THREE.Vector3(), _b = new THREE.Vector3(), _c = new THREE.Vector3(), _f = new THREE.Vector3(), _r = new THREE.Vector3();

// steam: soft round puffs rising, swelling and fading (one shared texture)
let steamTex = null;
function steamTexture() {
  if (steamTex) return steamTex;
  const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d');
  const gr = g.createRadialGradient(32, 32, 2, 32, 32, 31); gr.addColorStop(0, 'rgba(255,255,255,.55)'); gr.addColorStop(.5, 'rgba(255,255,255,.22)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = gr; g.fillRect(0, 0, 64, 64); steamTex = new THREE.CanvasTexture(c); steamTex.colorSpace = THREE.SRGBColorSpace; return steamTex;
}
class Steam {
  constructor(scene, x, y, z, r = .1) {
    this.g = new THREE.Group(); this.g.position.set(x, y, z); scene.add(this.g); this.r = r; this.p = []; this.t = 0; this.rate = 9;
    for (let i = 0; i < 14; i++) { const m = new THREE.Sprite(new THREE.SpriteMaterial({ map: steamTexture(), transparent: true, depthWrite: false, opacity: 0 })); m.visible = false; this.g.add(m); this.p.push({ m, life: -1 }); }
  }
  update(dt) {
    this.t += dt; const want = Math.floor(this.t * this.rate);
    for (const q of this.p) { if (q.life < 0 && want > (this.n || 0)) { this.n = (this.n || 0) + 1; q.life = 0; q.x = (Math.random() - .5) * this.r * 1.4; q.z = (Math.random() - .5) * this.r * 1.4; q.dx = (Math.random() - .5) * .04; q.dz = (Math.random() - .5) * .04; q.m.visible = true; }
      if (q.life < 0) continue; q.life += dt; const k = q.life / 1.8; if (k >= 1) { q.life = -1; q.m.visible = false; continue; }
      q.m.position.set(q.x + q.dx * q.life, .02 + k * .42, q.z + q.dz * q.life); const s = .06 + k * .2; q.m.scale.set(s, s, s); q.m.material.opacity = .5 * Math.sin(Math.PI * k); }
  }
  dispose() { this.g.removeFromParent(); for (const q of this.p) q.m.material.dispose(); }
}

// what he's handling never fades: furniture is dithered out between the camera and him (textures.js cutaway), but a pan he's cooking
// in or a plate in his hands should stay solid, so kitchen things get plain copies of their materials (one copy per material)
const SOLID = new WeakMap();
function solid(mt) { if (!mt) return mt; let c = SOLID.get(mt); if (!c) { c = mt.clone(); c.userData = { ...(mt.userData || {}), cutaway: null }; c.side = THREE.DoubleSide; SOLID.set(mt, c); } return c; }   // both sides: thin lathed pans and bowls
export class KitchenScene {
  constructor(scene) { this.scene = scene; this.items = new Set(); this.carried = new Map(); this.steams = new Set(); this.pending = new Map(); }
  // a model put down at (x, y, z) turned by yaw; returns a handle at once (the model appears when loaded)
  put(key, x, y, z, yaw = 0) {
    const h = { key, o: null, x, y, z, yaw, gone: false, remove: () => this.remove(h), move: (nx, ny, nz, nyaw) => { h.x = nx; h.y = ny; h.z = nz; if (nyaw != null) h.yaw = nyaw; if (h.o) { h.o.position.set(nx, ny, nz); h.o.rotation.y = h.yaw; } } };
    this.items.add(h);
    h.ready = instance(key, { origin: /^(kw_(skillet|saucepan|pan_)|lw_(burner|glovebox|sequencer|ray|bot$|bot_))/.test(key) }).then((o) => { if (!o || h.gone) return null; o.position.set(h.x, h.y, h.z); o.rotation.y = h.yaw; o.traverse((m) => { if (m.isMesh) { m.castShadow = true; m.receiveShadow = true; m.material = Array.isArray(m.material) ? m.material.map(solid) : solid(m.material); } }); this.scene.add(o); h.o = o; return o; });
    return h;
  }
  remove(h) { if (!h || h.gone) return; h.gone = true; this.items.delete(h); for (const [f, c] of this.carried) if (c === h) this.carried.delete(f); if (h.o) h.o.removeFromParent(); }
  // a person picks something up: two hands (pans, dishes, bags) or one (food, the knife, a spoon); returns the handle
  carry(fig, keyOrHandle, hands = 'both') {
    const h = typeof keyOrHandle === 'string' ? this.put(keyOrHandle, fig.position.x, fig.position.y + 1, fig.position.z) : keyOrHandle;
    h.hands = hands; h.held = fig; h.w = 0; this.carried.set(fig, h); return h;
  }
  // he sets what he holds down at (x, y, z); returns the handle (still in the world)
  setDown(fig, x, y, z, yaw) { const h = this.carried.get(fig); if (!h) return null; this.carried.delete(fig); h.held = null; h.move(x, y, z, yaw != null ? yaw : h.yaw); return h; }
  // the same person in another body (he switched to or from them): what they hold goes along
  rekey(from, to) { const h = this.carried.get(from); if (h) { this.carried.delete(from); this.carried.set(to, h); h.held = to; } }
  holding(fig) { return this.carried.get(fig) || null; }
  // the held thing gone (into the fridge, eaten, in the bin)
  drop(fig) { const h = this.carried.get(fig); if (h) this.remove(h); }
  steam(x, y, z, r) { const s = new Steam(this.scene, x, y, z, r); this.steams.add(s); return { stop: () => { s.dispose(); this.steams.delete(s); } }; }
  clear() { for (const h of [...this.items]) this.remove(h); for (const s of this.steams) s.dispose(); this.steams.clear(); this.carried.clear(); }
  // after the bodies are posed this frame
  afterPose(dt) {
    for (const s of this.steams) s.update(dt);
    for (const [fig, h] of this.carried) {
      if (!h.o) continue; const B = bonesOf(fig); h.o.visible = fig.visible;
      if (!B) { h.o.position.set(fig.position.x, fig.position.y + 1, fig.position.z); continue; }
      fig.updateMatrixWorld(true); h.w = Math.min(1, (h.w || 0) + dt * 4);
      const yaw = fig.rotation.y; _f.set(Math.sin(yaw), 0, Math.cos(yaw)); _r.set(Math.cos(yaw), 0, -Math.sin(yaw));
      if (h.hands === 'both') {
        // held out in front at the waist, level, its long side across him; both hands on its two sides
        const size = h.o.userData.size || _c.set(.3, .1, .3), half = Math.max(size.x, size.z) / 2;
        B.spine_01.getWorldPosition(_a); const y = Math.max(fig.position.y + .78, _a.y + .05);
        h.o.position.set(fig.position.x + _f.x * (.3 + Math.min(size.x, size.z) / 2), y - size.y * .35, fig.position.z + _f.z * (.3 + Math.min(size.x, size.z) / 2));
        h.o.rotation.y = yaw;
        const mid = _b.copy(h.o.position).setY(h.o.position.y + size.y * .45);
        reachTo(fig, _c.copy(mid).addScaledVector(_r, -half), h.w, 'r');
        reachTo(fig, _c.copy(mid).addScaledVector(_r, half), h.w, 'l');
      } else {
        const hand = B[h.hands === 'l' ? 'hand_l' : 'hand_r']; if (!hand) continue;
        hand.getWorldPosition(_a); const size = h.o.userData.size; h.o.position.set(_a.x + _f.x * .03, _a.y - (size ? size.y * .45 : .03), _a.z + _f.z * .03); h.o.rotation.y = yaw;
      }
    }
  }
}
