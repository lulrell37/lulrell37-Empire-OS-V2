// The birthday cake (owner, 2026-12-17: "turn auto aging off, make it manually like sims when you make a cake and put candles on
// it you can age up"). Baked at a stove; set down on the counter; tap it to light the candles and blow them out for someone in
// the household, which ages them up one stage (sim.js ageUp); then it's eaten a slice at a time. Modelled, not blocks: turned
// (lathe) stand, tiers with rounded shoulders, piped bead borders, berries, spiral-striped candles with wicks and live flames.
import * as THREE from 'three';

const lathe = (pts, seg = 48) => new THREE.LatheGeometry(pts.map(([r, y]) => new THREE.Vector2(r, y)), seg);
// a rounded-shoulder cylinder outline: radius r, height h, shoulder radius s
function tier(r, h, s, n = 6) {
  const p = [[0, 0], [r - .004, 0], [r, .004]];
  p.push([r, h - s]);
  for (let i = 1; i <= n; i++) { const a = i / n * Math.PI / 2; p.push([r - s + Math.cos(a) * s, h - s + Math.sin(a) * s]); }
  p.push([0, h]);
  return lathe(p);
}

export class Cake {
  constructor({ candles = 6, frosting = 0xfff4f6, accent = 0xd2547a } = {}) {
    const g = this.g = new THREE.Group(); g.name = 'birthday-cake';
    const china = new THREE.MeshStandardMaterial({ color: 0xf8f8f4, roughness: .25, metalness: 0 });
    const icing = new THREE.MeshStandardMaterial({ color: frosting, roughness: .55 });
    const icing2 = new THREE.MeshStandardMaterial({ color: accent, roughness: .45 });
    const berryM = new THREE.MeshStandardMaterial({ color: 0x9e1027, roughness: .25, metalness: .05 });
    // the cake stand: foot, waisted stem, plate with a lip
    const stand = new THREE.Mesh(lathe([[0, 0], [.11, 0], [.115, .006], [.1, .014], [.035, .03], [.022, .07], [.026, .1], [.05, .112], [.17, .118], [.178, .126], [.172, .13], [0, .124]]), china);
    stand.castShadow = stand.receiveShadow = true; g.add(stand);
    const top = .126;
    // two tiers
    const t1 = new THREE.Mesh(tier(.14, .1, .018), icing); t1.position.y = top; g.add(t1);
    const t2 = new THREE.Mesh(tier(.095, .085, .016), icing); t2.position.y = top + .1; g.add(t2);
    for (const m of [t1, t2]) { m.castShadow = m.receiveShadow = true; } this.t1 = t1; this.t2 = t2;
    // piped bead borders (instanced): bottom and top of each tier
    const bead = new THREE.SphereGeometry(1, 10, 8), rings = [[.142, top + .006, .011, 44], [.13, top + .098, .009, 40], [.097, top + .104, .009, 30], [.087, top + .183, .008, 28]];
    const count = rings.reduce((a, r) => a + r[3], 0), beads = new THREE.InstancedMesh(bead, icing2, count), m4 = new THREE.Matrix4();
    let k = 0; for (const [r, y, s, n] of rings) for (let i = 0; i < n; i++) { const a = i / n * Math.PI * 2; m4.compose(new THREE.Vector3(Math.cos(a) * r, y, Math.sin(a) * r), new THREE.Quaternion(), new THREE.Vector3(s, s * .8, s)); beads.setMatrixAt(k++, m4); }
    beads.castShadow = true; g.add(beads);
    // a ring of berries on the lower tier's ledge
    const berry = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 12, 10), berryM, 12);
    for (let i = 0; i < 12; i++) { const a = (i + .5) / 12 * Math.PI * 2; m4.compose(new THREE.Vector3(Math.cos(a) * .117, top + .108, Math.sin(a) * .117), new THREE.Quaternion(), new THREE.Vector3(.011, .013, .011)); berry.setMatrixAt(i, m4); }
    g.add(berry);
    // candles: tapered, a spiral stripe in the vertex colours, a wick, a flame (additive teardrop) and its glow
    this.flames = []; const cy = top + .185;
    const flameG = lathe([[0, 0], [.004, .003], [.0062, .01], [.005, .019], [.0025, .027], [0, .033]], 16);
    const flameM = new THREE.MeshBasicMaterial({ color: 0xffc35a, transparent: true, opacity: .95, blending: THREE.AdditiveBlending, depthWrite: false });
    const coreM = new THREE.MeshBasicMaterial({ color: 0xfff6d8, transparent: true, opacity: .9, blending: THREE.AdditiveBlending, depthWrite: false });
    const wickM = new THREE.MeshStandardMaterial({ color: 0x241a14, roughness: 1 });
    const cols = [0xf2c94c, 0x6fb3e0, 0xe77fa8, 0x8bd17c];
    for (let i = 0; i < candles; i++) {
      const a = i / candles * Math.PI * 2 + .3, r = candles > 1 ? .052 : 0;
      const cg = lathe([[0, 0], [.0055, 0], [.0055, .055], [.0048, .058], [.0015, .061], [0, .061]], 14).toNonIndexed();
      const pos = cg.attributes.position, colA = new Float32Array(pos.count * 3), c1 = new THREE.Color(0xfffaf0), c2 = new THREE.Color(cols[i % cols.length]);
      for (let v = 0; v < pos.count; v++) { const ang = Math.atan2(pos.getZ(v), pos.getX(v)), s = Math.sin(ang * 2 + pos.getY(v) * 160) > .2 ? c2 : c1; colA.set([s.r, s.g, s.b], v * 3); }
      cg.setAttribute('color', new THREE.BufferAttribute(colA, 3)); cg.computeVertexNormals();
      const cm = new THREE.Mesh(cg, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .4 }));
      cm.position.set(Math.cos(a) * r, cy, Math.sin(a) * r); cm.castShadow = true; g.add(cm);
      const wick = new THREE.Mesh(lathe([[0, 0], [.0008, 0], [.0007, .006], [.0004, .0085], [0, .009]], 8), wickM); wick.position.set(cm.position.x, cy + .059, cm.position.z); g.add(wick);
      const f = new THREE.Group(); f.position.set(cm.position.x, cy + .066, cm.position.z);
      const outer = new THREE.Mesh(flameG, flameM), core = new THREE.Mesh(flameG, coreM); core.scale.setScalar(.5); core.position.y = .002;
      f.add(outer, core); f.visible = false; f.userData.ph = Math.random() * 10; g.add(f); this.flames.push(f);
    }
    this.light = new THREE.PointLight(0xffb066, 0, 1.6, 2); this.light.position.y = cy + .12; g.add(this.light);
    // smoke wisps after the candles go out
    const sc = document.createElement('canvas'); sc.width = sc.height = 64; const cx = sc.getContext('2d'), gr = cx.createRadialGradient(32, 32, 2, 32, 32, 30);
    gr.addColorStop(0, 'rgba(230,230,230,.55)'); gr.addColorStop(1, 'rgba(230,230,230,0)'); cx.fillStyle = gr; cx.fillRect(0, 0, 64, 64);
    this.smokeTex = new THREE.CanvasTexture(sc); this.smoke = [];
    this.lit = false; this.blown = false; this.slices = 6; this.t = 0; this.fade = 0;
  }
  lightCandles() { this.lit = true; this.blown = false; this.fade = 1; for (const f of this.flames) { f.visible = true; f.scale.setScalar(1); } }
  // the flames lean away, shrink and go out; a wisp of smoke rises off each wick
  blowOut() {
    if (!this.lit) return; this.lit = false; this.blown = true; this.out = .45;
    for (const f of this.flames) { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: this.smokeTex, transparent: true, depthWrite: false })); s.position.copy(f.position); s.scale.setScalar(.02); s.userData.life = 0; this.g.add(s); this.smoke.push(s); }
  }
  // eaten from the top: the candles come off with the first slice, the top tier goes at half, the bottom tier shrinks after
  eatSlice() { this.slices = Math.max(0, this.slices - 1); this.lit = false; this.flames.forEach((f) => f.visible = false); this.light.intensity = 0;
    this.g.traverse((o) => { if (o.isMesh && o.material && o.material.vertexColors) o.visible = false; });
    this.t2.visible = this.slices > 3; if (this.slices <= 3) this.t1.scale.set(.4 + this.slices * .2, 1, .4 + this.slices * .2); return this.slices; }
  update(dt) {
    this.t += dt;
    if (this.lit) { for (const f of this.flames) { const p = f.userData.ph + this.t * 11; f.scale.set(1 + Math.sin(p) * .08, 1 + Math.sin(p * 1.7) * .14, 1 + Math.cos(p) * .08); f.rotation.z = Math.sin(p * .6) * .08; } this.light.intensity = .9 + Math.sin(this.t * 17) * .12 + Math.sin(this.t * 7.3) * .08; }
    if (this.out != null) { this.out -= dt; const k = Math.max(0, this.out / .45); for (const f of this.flames) { f.scale.set(k, k * .6, k); f.rotation.z = (1 - k) * .9; if (k <= 0) f.visible = false; } this.light.intensity = k; if (this.out <= 0) this.out = null; }
    for (let i = this.smoke.length - 1; i >= 0; i--) { const s = this.smoke[i]; s.userData.life += dt; const L = s.userData.life; s.position.y += dt * .09; s.position.x += Math.sin(L * 3 + i) * dt * .02; s.scale.setScalar(.02 + L * .05); s.material.opacity = Math.max(0, .8 - L * .35); if (L > 2.3) { this.g.remove(s); s.material.dispose(); this.smoke.splice(i, 1); } }
  }
  dispose() { this.g.traverse((o) => { if (o.geometry) o.geometry.dispose(); if (o.material) [].concat(o.material).forEach((m) => m.dispose()); }); this.smokeTex.dispose(); }
}
