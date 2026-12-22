// The hologram table in S.T.E.P.H.A.N.I.E.'s lab (owner, 2026-12-17: "instead of meshy… why don't we just use blender",
// "we'll put it in stephanies lab"). Holograms are built in Blender on his server's runner (server/holograms.js) from the
// app's Lab or the HUD; the newest finished one floats over the science lab's table here as a turning gold-and-cyan hologram,
// with its name. Until one exists (or with no server link) the old wireframe stays. Loaded when he walks into the lab, from
// the server's own URL with the job's view key (GET /holograms/latest).
import * as THREE from 'three';
import {GLTFLoader} from 'three/examples/jsm/loaders/GLTFLoader.js';

const FIT = 3.2;   // the model's longest side, metres, over a 10 m table

function holoMaterial() {
  return new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, toneMapped: false,
    uniforms: { t: { value: 0 } },
    vertexShader: `varying vec3 vN; varying vec3 vV; varying float vY;
      void main(){ vec4 w = modelMatrix * vec4(position,1.); vY = w.y; vN = normalize(normalMatrix * normal);
        vec4 mv = viewMatrix * w; vV = normalize(-mv.xyz); gl_Position = projectionMatrix * mv; }`,
    fragmentShader: `uniform float t; varying vec3 vN; varying vec3 vV; varying float vY;
      void main(){ float rim = pow(1. - abs(dot(normalize(vN), normalize(vV))), 2.2);
        float scan = .55 + .45 * smoothstep(.4, 1., sin(vY * 38. - t * 4.));
        vec3 c = mix(vec3(.25,.9,1.), vec3(1.,.82,.35), rim);
        gl_FragColor = vec4(c * (.25 + rim * 1.4) * scan, .22 + rim * .65); }`,
  });
}

export class HoloTable {
  constructor({ api, lab, labelSprite, group }) {
    this.api = api; this.lab = lab; this.labelSprite = labelSprite; this.group = group;
    this.shown = null; this.model = null; this.label = null; this.busy = false; this.mat = holoMaterial(); this.t = 0;
  }
  async refresh() {
    if (this.busy || !this.api.linked || !this.lab) return;
    this.busy = true;
    try {
      const j = await this.api.req('GET', '/holograms/latest', null, 15000);
      const h = j && j.hologram;
      if (!h || !h.model || h.id === this.shown) return;
      const buf = await fetch(h.model).then((r) => { if (!r.ok) throw new Error('model ' + r.status); return r.arrayBuffer(); });
      const gltf = await new Promise((res, rej) => new GLTFLoader().parse(buf, '', res, rej));
      this.place(gltf.scene, h);
    } catch (e) { console.warn('holo table: ' + (e.message || e)); }
    finally { this.busy = false; }
  }
  place(obj, h) {
    if (this.model) { this.group.remove(this.model); this.model.traverse((o) => { if (o.geometry) o.geometry.dispose(); }); }
    if (this.label) { this.group.remove(this.label); this.label = null; }
    obj.traverse((o) => { if (o.isMesh) { o.material = this.mat; o.castShadow = false; o.receiveShadow = false; } });
    const box = new THREE.Box3().setFromObject(obj), size = box.getSize(new THREE.Vector3()), c = box.getCenter(new THREE.Vector3());
    const FIT_ = this.lab.fit || FIT, s = FIT_ / Math.max(size.x, size.y, size.z, 1e-3);
    const pivot = new THREE.Group(); obj.position.sub(c); pivot.add(obj); pivot.scale.setScalar(s);
    const [x, z] = this.lab.at; pivot.position.set(x, (this.lab.base || 1.0) + size.y * s / 2 + .25, z);
    this.group.add(pivot); this.model = pivot; this.shown = h.id;
    if (this.lab.ico) this.lab.ico.visible = false;
    if (this.labelSprite) { this.label = this.labelSprite(String(h.title || 'Hologram').slice(0, 40), '#9fe8ff'); this.label.position.set(x, pivot.position.y + FIT_ / 2 + (this.lab.fit ? .45 : .9), z); this.group.add(this.label); }
  }
  tick(dt) { if (!this.model) return; this.t += dt; this.mat.uniforms.t.value = this.t; this.model.rotation.y += dt * .35; this.model.position.y += Math.sin(this.t * 1.3) * .0015; }
}
