// Create-A-Empire SIM: real body and face shaping on the mesh (J.A.R.V.I.S., 2026-12-17, for Mr. Burrus: "Sims 4-level depth ... every
// combination reachable, including non-standard body types like slim-thick"). The bone sliders (simSpec.js boneScales) change
// lengths and overall size; these change the flesh itself: thigh, calf, arm thickness, waist, belly, bust, glutes, hip width,
// shoulder width, neck, and the face's structure (jaw, chin, cheeks, nose, lips, forehead, eyes).
//
// How: every vertex of every mesh on the body (skin, clothes, hair, brows, eyes) is moved in the BIND pose, before the relaxed
// stand measures the body, by a field built from the shared skeleton (identical bind pose in every photo-built body):
//  - thickness: away from each bone's own segment, weighted by the vertex's own skin weights, so joints blend smoothly and a
//    garment (weights transferred from the body) moves with the skin under it;
//  - belly / bust / glutes / hips: the same, but only along forward / back / sideways, on that side of the body;
//  - face: soft spheres around landmarks found on THIS body's head mesh (nose tip, the eyes) so each body's own face is shaped.
// The skin texture rides on the vertices, so the photo detail and the baked face stay. Pure three.js, no network.
import * as THREE from 'three';

import {SHAPE_SLIDERS} from './simSpec.js';
export const SHAPE_KEYS = new Set(SHAPE_SLIDERS.map((s) => s[0]));
const val = (spec, k) => { const v = spec && spec.body && spec.body[k]; return Number.isFinite(v) ? v : 1; };
export const hasShape = (spec) => SHAPE_SLIDERS.some(([k]) => val(spec, k) !== 1);

// each bone's segment (head -> the child that continues the limb)
const NEXT = { pelvis: 'spine_01', spine_01: 'spine_02', spine_02: 'spine_03', spine_03: 'neck_01', neck_01: 'Head',
  clavicle_l: 'upperarm_l', upperarm_l: 'lowerarm_l', lowerarm_l: 'hand_l', clavicle_r: 'upperarm_r', upperarm_r: 'lowerarm_r', lowerarm_r: 'hand_r',
  thigh_l: 'calf_l', calf_l: 'foot_l', thigh_r: 'calf_r', calf_r: 'foot_r' };
const sm = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

// everything measured once per root, in root space, bind pose
function frame(root) {
  root.updateMatrixWorld(true);
  const inv = new THREE.Matrix4().copy(root.matrixWorld).invert(), P = {};
  root.traverse((o) => { if (o.isBone && !P[o.name]) P[o.name] = new THREE.Vector3().setFromMatrixPosition(o.matrixWorld).applyMatrix4(inv); });
  if (!P.pelvis || !P.neck_01 || !P.thigh_l || !P.thigh_r || !P.Head) return null;
  const up = P.neck_01.clone().sub(P.pelvis).normalize(), side = P.thigh_l.clone().sub(P.thigh_r).normalize();
  const fwd = new THREE.Vector3().crossVectors(side, up).normalize();
  if (P.ball_l && P.foot_l && P.ball_l.clone().sub(P.foot_l).dot(fwd) < 0) fwd.negate();
  side.crossVectors(up, fwd).normalize();
  const seg = {};
  for (const [b, n] of Object.entries(NEXT)) if (P[b] && P[n]) seg[b] = [P[b], P[n]];
  // the face, found on this body's own head skin: the nose tip (furthest forward near the middle, between the head joint and
  // the top of the head), the eyes (centre of each eyeball mesh)
  let nose = null, top = -Infinity;
  const headBones = new Set(['Head']), mid = P.Head;
  root.traverse((o) => {
    if (!o.isSkinnedMesh || o.name !== 'body' && !(o.parent && o.parent.name === 'body')) return;
    const g = o.geometry, pa = g.attributes.position, si = g.attributes.skinIndex, sw = g.attributes.skinWeight, bones = o.skeleton.bones;
    const m = new THREE.Matrix4().multiplyMatrices(inv, o.matrixWorld), v = new THREE.Vector3();
    for (let i = 0; i < pa.count; i++) {
      let best = -1, bw = 0; for (let k = 0; k < 4; k++) { const w = sw.getComponent(i, k); if (w > bw) { bw = w; best = si.getComponent(i, k); } }
      if (!bones[best] || !headBones.has(bones[best].name)) continue;
      v.fromBufferAttribute(pa, i).applyMatrix4(m); const d = v.clone().sub(mid);
      top = Math.max(top, d.dot(up));
      if (Math.abs(d.dot(side)) < 0.012 && d.dot(up) > 0.03 && (!nose || d.dot(fwd) > nose.clone().sub(mid).dot(fwd))) nose = v.clone();
    }
  });
  const eyes = [];
  root.traverse((o) => {
    if (!o.isSkinnedMesh || !/^eyes_/.test(o.name) && !(o.parent && /^eyes_/.test(o.parent.name))) return;
    const pa = o.geometry.attributes.position, m = new THREE.Matrix4().multiplyMatrices(inv, o.matrixWorld), v = new THREE.Vector3(), L = new THREE.Vector3(), R = new THREE.Vector3(); let nl = 0, nr = 0;
    for (let i = 0; i < pa.count; i++) { v.fromBufferAttribute(pa, i).applyMatrix4(m); if (v.clone().sub(mid).dot(side) > 0) { L.add(v); nl++; } else { R.add(v); nr++; } }
    if (nl) eyes.push(L.divideScalar(nl)); if (nr) eyes.push(R.divideScalar(nr));
  });
  return { P, up, side, fwd, seg, inv, nose, eyes, headTop: top };
}

// closest point on a segment
const proj = (p, a, b, out) => { const ab = _t1.copy(b).sub(a), t = Math.max(0, Math.min(1, _t2.copy(p).sub(a).dot(ab) / Math.max(1e-9, ab.lengthSq()))); return out.copy(a).addScaledVector(ab, t); };
const _t1 = new THREE.Vector3(), _t2 = new THREE.Vector3();

// Move every vertex of every skinned mesh under root. Each mesh gets its own geometry (the GLB's is shared by everyone using it);
// returns the meshes it gave new geometry to (the caller frees them).
export function shapeRoot(root, spec) {
  if (!hasShape(spec)) return [];
  const F = frame(root); if (!F) return [];
  const { up, side, fwd, seg, P, nose, eyes } = F;
  const v = (k) => val(spec, k);
  // thickness factor per bone
  const thick = { thigh_l: v('thighs'), thigh_r: v('thighs'), calf_l: v('calves'), calf_r: v('calves'), upperarm_l: v('upperArms'), upperarm_r: v('upperArms'),
    lowerarm_l: v('forearms'), lowerarm_r: v('forearms'), spine_01: v('waist'), spine_02: 1 + (v('waist') - 1) * 0.5, neck_01: v('neckW'),
    pelvis: 1 + (v('waist') - 1) * 0.3 };
  const waistY = P.spine_02.clone().sub(P.pelvis).dot(up), chestY = P.spine_03.clone().sub(P.pelvis).dot(up);
  const out = [], tmp = new THREE.Vector3(), q = new THREE.Vector3(), d = new THREE.Vector3(), add = new THREE.Vector3();
  const faceOn = nose && ['jaw', 'chin', 'chinFwd', 'cheeks', 'noseW', 'noseLen', 'noseSize', 'lips', 'forehead', 'eyeSize', 'eyeGap'].some((k) => v(k) !== 1);
  const mouth = nose && nose.clone().addScaledVector(up, -0.032).addScaledVector(fwd, -0.006);
  root.traverse((o) => {
    if (!o.isSkinnedMesh || !o.geometry || !o.geometry.attributes.position || !o.geometry.attributes.skinIndex) return;
    const g0 = o.geometry, pa0 = g0.attributes.position, si = g0.attributes.skinIndex, sw = g0.attributes.skinWeight, bones = o.skeleton.bones;
    const m = new THREE.Matrix4().multiplyMatrices(F.inv, o.matrixWorld), mi = m.clone().invert();
    const pa = pa0.clone(); let moved = false;
    for (let i = 0; i < pa.count; i++) {
      const p = tmp.fromBufferAttribute(pa0, i).applyMatrix4(m); add.set(0, 0, 0);
      const rel = q.copy(p).sub(P.pelvis), y = rel.dot(up), x = rel.dot(side), z = rel.dot(fwd);
      let wHead = 0;
      for (let k = 0; k < 4; k++) {
        const w = sw.getComponent(i, k); if (w <= 0) continue; const b = bones[si.getComponent(i, k)]; if (!b) continue; const n = b.name;
        if (n === 'Head') wHead += w;
        const f = thick[n];
        if (f != null && f !== 1 && seg[n]) { proj(p, seg[n][0], seg[n][1], d); add.addScaledVector(d.sub(p).negate(), w * (f - 1)); }
        // the torso's own shape: on that side of the body, along that direction only
        if (n === 'pelvis' || n === 'spine_01' || n === 'spine_02' || n === 'spine_03' || n === 'thigh_l' || n === 'thigh_r') {
          const seat = n.startsWith('thigh') ? 1 - sm(-0.05, -0.28, y) : 1;   // only the top of the thigh is part of the hips
          if (v('belly') !== 1 && z > 0 && (n === 'spine_01' || n === 'spine_02' || n === 'pelvis')) add.addScaledVector(fwd, w * z * (v('belly') - 1) * sm(waistY + 0.18, waistY, y) * sm(-0.12, 0.02, y));
          if (v('glutes') !== 1 && z < 0 && (n === 'pelvis' || n.startsWith('thigh'))) add.addScaledVector(fwd, w * z * (v('glutes') - 1) * seat * sm(0.16, 0.0, y));
          if (v('hipW') !== 1 && (n === 'pelvis' || n.startsWith('thigh'))) add.addScaledVector(side, w * x * (v('hipW') - 1) * seat * sm(0.2, 0.0, y));
          if (v('bust') !== 1 && z > 0 && (n === 'spine_02' || n === 'spine_03')) add.addScaledVector(fwd, w * z * (v('bust') - 1) * sm(waistY + 0.04, chestY - 0.02, y) * sm(chestY + 0.22, chestY + 0.08, y));
        }
        if (v('shoulderW') !== 1 && (n === 'spine_03' || n.startsWith('clavicle') || n.startsWith('upperarm'))) add.addScaledVector(side, w * Math.sign(x) * Math.min(Math.abs(x), 0.2) * (v('shoulderW') - 1) * sm(chestY - 0.05, chestY + 0.12, y));
      }
      // the arms follow the shoulders out (rigidly, so they keep their shape): the rest of the arm moves as the shoulder does
      if (v('shoulderW') !== 1) { let wa = 0; for (let k = 0; k < 4; k++) { const b = bones[si.getComponent(i, k)]; if (b && /^(lowerarm|hand|index|middle|ring|pinky|thumb)/.test(b.name)) wa += sw.getComponent(i, k); } if (wa) add.addScaledVector(side, wa * Math.sign(x) * 0.2 * (v('shoulderW') - 1)); }
      if (faceOn && wHead > 0.3) faceMove(p, add, wHead);
      if (add.lengthSq() > 0) { p.add(add).applyMatrix4(mi); pa.setXYZ(i, p.x, p.y, p.z); moved = true; }
    }
    if (!moved) return;
    const g = new THREE.BufferGeometry();
    for (const [k, a] of Object.entries(g0.attributes)) g.setAttribute(k, k === 'position' ? pa : a);
    if (g0.index) g.setIndex(g0.index); for (const gr of g0.groups) g.addGroup(gr.start, gr.count, gr.materialIndex);
    g.morphAttributes = g0.morphAttributes; g.computeBoundingSphere();
    if (o.userData.ownGeo) o.geometry.dispose();
    o.geometry = g; o.userData.ownGeo = true; out.push(o);
  });
  return out;

  // the face, in soft spheres around this head's own landmarks
  function faceMove(p, add, w) {
    const r = d.copy(p).sub(nose), u = r.dot(side), h = r.dot(up), f = r.dot(fwd);
    const ball = (c, rad) => { const dd = p.distanceTo(c); return 1 - sm(rad * 0.55, rad, dd); };
    // nose: width, length (out), overall size about its middle
    const nb = ball(nose.clone().addScaledVector(fwd, -0.012).addScaledVector(up, -0.006), 0.034);
    if (nb > 0) { add.addScaledVector(side, w * nb * u * (v('noseW') - 1)); add.addScaledVector(fwd, w * nb * Math.max(0, f + 0.022) * (v('noseLen') - 1));
      const c = nose.clone().addScaledVector(fwd, -0.014); add.addScaledVector(p.clone().sub(c), w * nb * (v('noseSize') - 1)); }
    // lips
    const lb = ball(mouth, 0.03); if (lb > 0 && f > -0.03) add.addScaledVector(fwd, w * lb * (f + 0.03) * (v('lips') - 1) * 0.8);
    // jaw: the lower face, wider or narrower
    const below = sm(-0.02, -0.06, h); if (below > 0 && f > -0.11) add.addScaledVector(side, w * below * u * (v('jaw') - 1));
    // chin: down and forward under the mouth, in the middle
    const chinZone = sm(-0.045, -0.07, h) * (1 - sm(0.025, 0.05, Math.abs(u))) * sm(-0.09, -0.03, f);
    if (chinZone > 0) { add.addScaledVector(up, -w * chinZone * 0.035 * (v('chin') - 1)); add.addScaledVector(fwd, w * chinZone * 0.025 * (v('chinFwd') - 1)); }
    // cheeks: out to the side under the eyes
    const ck = sm(0.012, 0.05, Math.abs(u)) * (1 - sm(0.06, 0.1, Math.abs(u))) * sm(-0.05, -0.012, h) * (1 - sm(0.01, 0.04, h)) * sm(-0.08, -0.025, f);
    if (ck > 0) add.addScaledVector(side, w * ck * Math.sign(u) * 0.02 * (v('cheeks') - 1) * 2);
    // forehead: forward above the brows
    const fh = sm(0.045, 0.08, h) * sm(-0.06, -0.02, f); if (fh > 0) add.addScaledVector(fwd, w * fh * 0.02 * (v('forehead') - 1) * 2);
    // eyes: each eye's region (the eyeball, lids and lashes) grows about its centre, and moves apart or together
    for (const e of eyes) { const eb = ball(e, 0.03); if (eb <= 0) continue; const core = 1 - sm(0.016, 0.026, p.distanceTo(e));
      add.addScaledVector(p.clone().sub(e), w * core * (v('eyeSize') - 1)); add.addScaledVector(side, w * eb * e.clone().sub(P.Head).dot(side) * (v('eyeGap') - 1)); }
  }
}
