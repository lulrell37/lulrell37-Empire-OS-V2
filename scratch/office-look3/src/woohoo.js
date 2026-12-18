// Getting intimate, the base-Sims way (owner, 2026-12-17: "can we have it show like base sims, i dont want it to fade to
// black"): the two of them get into the bed, a duvet comes up over both, it wiggles and bunches while hearts and sparkles
// float up, then they get out. Nothing is modelled under the covers: the bodies keep their clothes / underwear and only the
// heads show. Adults only (sim.js canRomance gates the option before it ever gets here).
import * as THREE from 'three';

let heartTex = null;
function heartTexture() {
  if (heartTex) return heartTex;
  const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d');
  g.translate(32, 34); g.scale(1.6, 1.6);
  g.beginPath(); g.moveTo(0, 10); g.bezierCurveTo(-18, -2, -10, -18, 0, -8); g.bezierCurveTo(10, -18, 18, -2, 0, 10); g.closePath();
  const gr = g.createRadialGradient(-4, -6, 1, 0, 0, 16); gr.addColorStop(0, '#ffd1e4'); gr.addColorStop(.45, '#ff4f8b'); gr.addColorStop(1, '#c4134f');
  g.fillStyle = gr; g.fill(); g.lineWidth = 1.2; g.strokeStyle = 'rgba(255,255,255,.7)'; g.stroke();
  heartTex = new THREE.CanvasTexture(c); heartTex.colorSpace = THREE.SRGBColorSpace; return heartTex;
}
let sparkTex = null;
function sparkTexture() {
  if (sparkTex) return sparkTex;
  const c = document.createElement('canvas'); c.width = c.height = 32; const g = c.getContext('2d');
  const gr = g.createRadialGradient(16, 16, 0, 16, 16, 16); gr.addColorStop(0, 'rgba(255,255,240,1)'); gr.addColorStop(.25, 'rgba(255,230,160,.8)'); gr.addColorStop(1, 'rgba(255,200,120,0)');
  g.fillStyle = gr; g.fillRect(0, 0, 32, 32); g.fillStyle = 'rgba(255,255,255,.9)'; g.fillRect(15, 2, 2, 28); g.fillRect(2, 15, 28, 2);
  sparkTex = new THREE.CanvasTexture(c); sparkTex.colorSpace = THREE.SRGBColorSpace; return sparkTex;
}
const headOf = (fig) => { let h = null; fig.traverse((o) => { if (!h && o.isBone && /head/i.test(o.name) && !/end|top/i.test(o.name)) h = o; }); return h; };

// box = the bed's [x0, y0, z0, x1, y1, z1] (y from the floor), floorY = that floor's height in the world.
// Returns where the two of them lie: a = his spot, b = the partner's, yaw along the bed, lift = mattress height.
export function bedLayout(box, floorY) {
  const x0 = Math.min(box[0], box[3]), x1 = Math.max(box[0], box[3]), z0 = Math.min(box[2], box[5]), z1 = Math.max(box[2], box[5]);
  const alongX = (x1 - x0) > (z1 - z0), cx = (x0 + x1) / 2, cz = (z0 + z1) / 2;
  const width = alongX ? z1 - z0 : x1 - x0, len = alongX ? x1 - x0 : z1 - z0, off = Math.min(.36, width * .2);
  const lift = Math.max(.42, Math.min(.66, (Math.max(box[1], box[4]) - Math.min(box[1], box[4])) * .45));
  const a = alongX ? { x: cx, z: cz - off } : { x: cx - off, z: cz }, b = alongX ? { x: cx, z: cz + off } : { x: cx + off, z: cz };
  return { a, b, cx, cz, alongX, width, len, lift, floorY, yaw: alongX ? Math.PI / 2 : 0 };
}

export class Woohoo {
  constructor(scene) { this.scene = scene; this.on = null; }
  get active() { return !!this.on; }
  // start: the layout, the two figures (his is posed by the game itself; the partner's is pinned here each frame)
  start(L, partnerFig, secs = 8) {
    this.stop();
    const g = new THREE.Group(); this.scene.add(g);
    this.on = { L, fig: partnerFig, g, t: 0, secs, hearts: [], spawn: 0, blanket: null, built: false };
    return this.on;
  }
  // the duvet, once both are lying down: from the foot end up to just under their chins (their head bones say which end)
  build(heads) {
    const o = this.on; if (!o || o.built) return; o.built = true; const L = o.L;
    // which end are the heads at: + or - along the bed (default +)
    let sgn = 1; if (heads.length) { const m = heads.reduce((s, p) => s + (L.alongX ? p.x - L.cx : p.z - L.cz), 0) / heads.length; sgn = m >= 0 ? 1 : -1; }
    const headAt = heads.length ? Math.max(...heads.map((p) => sgn * (L.alongX ? p.x - L.cx : p.z - L.cz))) : L.len * .38;
    const top = Math.min(L.len / 2 - .05, headAt - .22), bottom = -L.len / 2 - .02, coverLen = top - bottom;
    const wid = L.width + .42, SU = 40, SV = 24;
    const geo = new THREE.PlaneGeometry(coverLen, wid, SU, SV); geo.rotateX(-Math.PI / 2);
    const pos = geo.attributes.position; o.base = new Float32Array(pos.array.length);
    const half = L.width / 2, sep = Math.min(.36, L.width * .2);
    for (let i = 0; i < pos.count; i++) {
      const u = pos.getX(i), v = pos.getZ(i);   // u along the bed (-coverLen/2..), v across
      const along = bottom + (u + coverLen / 2);   // metres from the bed's centre toward the heads
      let y;
      if (Math.abs(v) > half) { const over = Math.abs(v) - half; y = -Math.min(.42, over * 2.2); }   // hangs down the sides
      else {
        // two bodies under it: a soft ridge each, higher at hips and shoulders
        const body = (c) => Math.exp(-Math.pow((v - c) / .19, 2)) * (.13 + .05 * Math.exp(-Math.pow((along - headAt + .55) / .3, 2)) + .04 * Math.exp(-Math.pow((along - headAt + 1.05) / .25, 2)));
        y = .03 + body(-sep) + body(sep) + .015 * Math.sin(u * 9 + v * 7);
      }
      pos.setY(i, y);
    }
    o.base.set(pos.array); geo.computeVertexNormals();
    const mat = new THREE.MeshStandardMaterial({ color: 0xf1e6d6, roughness: .82, metalness: 0, side: THREE.DoubleSide });
    // a faint woven stripe so it reads as fabric, not a sheet of plastic
    { const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d'); x.fillStyle = '#f3e9da'; x.fillRect(0, 0, 128, 128);
      for (let i = 0; i < 128; i += 4) { x.fillStyle = i % 16 ? 'rgba(180,160,130,.06)' : 'rgba(170,140,110,.14)'; x.fillRect(0, i, 128, 1); }
      const tx = new THREE.CanvasTexture(c); tx.wrapS = tx.wrapT = THREE.RepeatWrapping; tx.repeat.set(3, 3); tx.colorSpace = THREE.SRGBColorSpace; mat.map = tx; }
    const mesh = new THREE.Mesh(geo, mat); mesh.castShadow = true; mesh.receiveShadow = true;
    const mid = (top + bottom) / 2;
    mesh.position.set(L.cx + (L.alongX ? sgn * mid : 0), L.floorY + L.lift + .02, L.cz + (L.alongX ? 0 : sgn * mid));
    mesh.rotation.y = L.alongX ? (sgn > 0 ? 0 : Math.PI) : (sgn > 0 ? -Math.PI / 2 : Math.PI / 2);
    o.g.add(mesh); o.blanket = mesh; o.sgn = sgn;
  }
  // every frame, before the render: pin the partner into the bed, wiggle the duvet, float hearts
  update(dt, heads) {
    const o = this.on; if (!o) return; o.t += dt; const L = o.L;
    if (o.fig) { o.fig.position.set(L.b.x, L.floorY + L.lift, L.b.z); o.fig.rotation.y = L.yaw; }
    if (!o.built && o.t > .7) this.build(heads ? heads() : []);
    if (o.blanket) {
      const pos = o.blanket.geometry.attributes.position, b = o.base, t = o.t, k = Math.min(1, (o.t - .7) / .6) * Math.max(0, Math.min(1, (o.secs - o.t) / .8));
      for (let i = 0; i < pos.count; i++) {
        const u = b[i * 3], v = b[i * 3 + 2], y0 = b[i * 3 + 1]; if (y0 < 0) { pos.setY(i, y0); continue; }
        const w = Math.sin(t * 7.3 + u * 3.1) * .035 + Math.sin(t * 11.1 + v * 6 + u) * .018 + Math.sin(t * 4.2 - u * 2.3 + v * 3) * .025;
        pos.setY(i, y0 + w * k * Math.min(1, y0 * 6));
      }
      pos.needsUpdate = true; o.blanket.geometry.computeVertexNormals();
    }
    o.spawn -= dt;
    if (o.t > .9 && o.t < o.secs - .6 && o.spawn <= 0) {
      o.spawn = .22 + Math.random() * .25; const spark = Math.random() < .35;
      const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: spark ? sparkTexture() : heartTexture(), transparent: true, depthWrite: false }));
      const r = .6 * Math.random(), a = Math.random() * Math.PI * 2;
      sp.position.set(L.cx + Math.cos(a) * r, L.floorY + L.lift + .35, L.cz + Math.sin(a) * r); const s = spark ? .14 : .2 + Math.random() * .12; sp.scale.set(s, s, s);
      sp.userData = { v: .45 + Math.random() * .35, life: 0, max: 1.6 + Math.random() * .8, drift: (Math.random() - .5) * .3, s };
      o.g.add(sp); o.hearts.push(sp);
    }
    for (const h of o.hearts) { const u = h.userData; u.life += dt; h.position.y += u.v * dt; h.position.x += u.drift * dt;
      const f = u.life / u.max; h.material.opacity = f < .15 ? f / .15 : Math.max(0, 1 - (f - .15) / .85); const sc = u.s * (1 + .25 * Math.sin(u.life * 9)); h.scale.set(sc, sc, sc); }
    o.hearts = o.hearts.filter((h) => { if (h.userData.life < h.userData.max) return true; o.g.remove(h); h.material.dispose(); return false; });
  }
  done() { return !!this.on && this.on.t >= this.on.secs; }
  stop() { const o = this.on; if (!o) return; this.scene.remove(o.g);
    o.g.traverse((m) => { if (m.geometry) m.geometry.dispose(); if (m.material) { if (m.material.map && m.material.map !== heartTex && m.material.map !== sparkTex) m.material.map.dispose(); m.material.dispose(); } });
    this.on = null; }
}
export { headOf };
