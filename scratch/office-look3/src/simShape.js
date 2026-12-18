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
const SEAT_BONES = new Set(['pelvis', 'thigh_l', 'thigh_r', 'spine_01']);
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
  // the chin: the lowest point of the face's middle line that is still at the front (heads differ by centimetres), and how far forward
  let chin = null;
  if (nose) { const L = []; root.traverse((o) => {
    if (!o.isSkinnedMesh || o.name !== 'body' && !(o.parent && o.parent.name === 'body')) return;
    const g = o.geometry, pa = g.attributes.position, si = g.attributes.skinIndex, sw = g.attributes.skinWeight, bones = o.skeleton.bones, m = new THREE.Matrix4().multiplyMatrices(inv, o.matrixWorld), v = new THREE.Vector3();
    for (let i = 0; i < pa.count; i++) { let w = 0; for (let k = 0; k < 4; k++) { const b = bones[si.getComponent(i, k)]; if (b && b.name === 'Head') w += sw.getComponent(i, k); } if (w < 0.3) continue;
      const d = v.fromBufferAttribute(pa, i).applyMatrix4(m).sub(nose); if (Math.abs(d.dot(side)) > 0.01) continue; const h = d.dot(up), f = d.dot(fwd); if (h < -0.03 && h > -0.14 && f > -0.045) L.push([h, f]); } });
    if (L.length) { const h = Math.min(...L.map((a) => a[0])); chin = { h, f: Math.max(...L.filter((a) => a[0] < h + 0.018).map((a) => a[1])) }; } }
  chin = chin || { h: -0.08, f: -0.02 };
  let ear = null;                                            // how far out, and where, the ears are: the widest skin beside the eyes
  const eyes = [];
  root.traverse((o) => {
    if (!o.isSkinnedMesh || !/^eyes_/.test(o.name) && !(o.parent && /^eyes_/.test(o.parent.name))) return;
    const pa = o.geometry.attributes.position, m = new THREE.Matrix4().multiplyMatrices(inv, o.matrixWorld), v = new THREE.Vector3(), L = new THREE.Vector3(), R = new THREE.Vector3(); let nl = 0, nr = 0;
    for (let i = 0; i < pa.count; i++) { v.fromBufferAttribute(pa, i).applyMatrix4(m); if (v.clone().sub(mid).dot(side) > 0) { L.add(v); nl++; } else { R.add(v); nr++; } }
    if (nl) eyes.push(L.divideScalar(nl)); if (nr) eyes.push(R.divideScalar(nr));
  });
  if (nose && eyes.length) { const eh = eyes[0].clone().sub(mid).dot(up); root.traverse((o) => {
    if (!o.isSkinnedMesh || o.name !== 'body' && !(o.parent && o.parent.name === 'body')) return;
    const g = o.geometry, pa = g.attributes.position, si = g.attributes.skinIndex, sw = g.attributes.skinWeight, bones = o.skeleton.bones, m = new THREE.Matrix4().multiplyMatrices(inv, o.matrixWorld), v = new THREE.Vector3();
    for (let i = 0; i < pa.count; i++) { let w = 0; for (let k = 0; k < 4; k++) { const b = bones[si.getComponent(i, k)]; if (b && b.name === 'Head') w += sw.getComponent(i, k); } if (w < 0.6) continue;
      const d = v.fromBufferAttribute(pa, i).applyMatrix4(m).sub(mid), h = d.dot(up), x = Math.abs(d.dot(side)); if (h < eh - 0.07 || h > eh + 0.04) continue; if (!ear || x > ear.x) ear = { x, h, f: d.dot(fwd) }; } }); }
  // the seat, found on this body's own skin: how far back its glutes reach and at what height (the shaping below is centred
  // on it, so every base body, slim or full, gets glutes that grow out of its own)
  let gz = 0, gy = -0.04;
  root.traverse((o) => {
    if (!o.isSkinnedMesh || o.name !== 'body' && !(o.parent && o.parent.name === 'body')) return;
    const g = o.geometry, pa = g.attributes.position, si = g.attributes.skinIndex, sw = g.attributes.skinWeight, bones = o.skeleton.bones;
    if (!si || !sw) return;
    const m = new THREE.Matrix4().multiplyMatrices(inv, o.matrixWorld), v = new THREE.Vector3();
    for (let i = 0; i < pa.count; i++) {
      let ws = 0; for (let k = 0; k < 4; k++) { const b = bones[si.getComponent(i, k)]; if (b && SEAT_BONES.has(b.name)) ws += sw.getComponent(i, k); }
      if (ws < 0.5) continue;
      const d = v.fromBufferAttribute(pa, i).applyMatrix4(m).sub(P.pelvis), x = Math.abs(d.dot(side)), y = d.dot(up), z = d.dot(fwd);
      if (x > 0.02 && x < 0.16 && y > -0.18 && y < 0.06 && z < gz) { gz = z; gy = y; }
    }
  });
  // nothing found (a body with no skin there): the shared rig's own numbers
  const seat = gz < -0.08 && gz > -0.35 ? { y: gy, z: gz } : { y: -0.04, z: -0.17 };
  return { P, up, side, fwd, seg, inv, nose, eyes, headTop: top, seat, ear, chin };
}

// closest point on a segment
const proj = (p, a, b, out) => { const ab = _t1.copy(b).sub(a), t = Math.max(0, Math.min(1, _t2.copy(p).sub(a).dot(ab) / Math.max(1e-9, ab.lengthSq()))); return out.copy(a).addScaledVector(ab, t); };
const _t1 = new THREE.Vector3(), _t2 = new THREE.Vector3();

// Move every vertex of every skinned mesh under root. Each mesh gets its own geometry (the GLB's is shared by everyone using it);
// returns the meshes it gave new geometry to (the caller frees them).
export function shapeRoot(root, spec) {
  if (!hasShape(spec)) return [];
  const F = frame(root); if (!F) return [];
  const { up, side, fwd, seg, P, nose, eyes, chin } = F;
  const v = (k) => val(spec, k);
  // thickness factor per bone
  const thick = { thigh_l: v('thighs'), thigh_r: v('thighs'), calf_l: v('calves'), calf_r: v('calves'), upperarm_l: v('upperArms'), upperarm_r: v('upperArms'),
    lowerarm_l: v('forearms'), lowerarm_r: v('forearms'), spine_01: v('waist'), spine_02: 1 + (v('waist') - 1) * 0.5, neck_01: v('neckW'),
    pelvis: 1 + (v('waist') - 1) * 0.3 };
  const waistY = P.spine_02.clone().sub(P.pelvis).dot(up), chestY = P.spine_03.clone().sub(P.pelvis).dot(up);
  const out = [], tmp = new THREE.Vector3(), q = new THREE.Vector3(), d = new THREE.Vector3(), add = new THREE.Vector3();
  const seatOn = v('glutes') !== 1 || v('gluteRound') !== 1 || v('hipW') !== 1;
  const faceOn = nose && ['jaw', 'chin', 'chinFwd', 'cheeks', 'noseW', 'noseLen', 'noseSize', 'lips', 'forehead', 'eyeSize', 'eyeGap'].some((k) => v(k) !== 1);
  const on = (...k) => k.some((x) => v(x) !== 1), D = (k) => v(k) - 1;
  const trunkOn = on('traps', 'delts', 'back', 'ribs', 'bustH', 'bustGap', 'flanks', 'gluteH', 'gluteW', 'thighIn'), jointOn = on('delts', 'knees', 'ankles', 'elbows', 'wrists'), digitOn = on('footW', 'fingerW');
  const face2On = nose && eyes.length && on('temples', 'browH', 'browTilt', 'browOut', 'eyeOpen', 'eyeTilt', 'eyeH', 'eyeIn', 'bridge', 'noseTip', 'nostrils', 'mouthW', 'mouthH', 'mouthUp', 'lipUp', 'lipLow', 'cheekB', 'cheekLow', 'jawAng', 'chinW', 'earSize', 'earOut');
  const hairOn = on('hairVol', 'hairLen'), eyeUp = nose && eyes.length ? eyes[0].clone().sub(nose).dot(up) : 0.04;
  const nameOf = (o) => (/^(hair_|eyes_)/.test(o.name) ? o.name : (o.parent && o.parent.name) || '');
  const JOINTS = []; for (const s of ['l', 'r']) for (const [k, b, a, c, rad] of [['delts', 'upperarm', 'clavicle', 'lowerarm', 0.12], ['elbows', 'lowerarm', 'upperarm', 'hand', 0.09], ['wrists', 'hand', 'lowerarm', 'middle_01', 0.095], ['knees', 'calf', 'thigh', 'foot', 0.13], ['ankles', 'foot', 'calf', 'ball', 0.085]]) {
    const A = P[a + '_' + s], B = P[b + '_' + s], C = P[c + '_' + s] || P['middle_01_' + s]; if (v(k) !== 1 && A && B && C) JOINTS.push({ k, A, B, C, rad, re: new RegExp('^(' + [a, b, c, 'hand', 'ball'].join('|') + ').*_' + s + '$') }); }
  const DIGIT = {}; for (const s of ['l', 'r']) for (const n of ['index', 'middle', 'ring', 'pinky', 'thumb']) for (const j of [1, 2, 3]) { const A = P[`${n}_0${j}_${s}`], B = P[`${n}_0${j + 1}_${s}`] || P[`${n}_04_leaf_${s}`]; if (A && B) DIGIT[`${n}_0${j}_${s}`] = [A, B]; }
  const mouth = nose && nose.clone().addScaledVector(up, -0.032).addScaledVector(fwd, -0.006);
  // the skin first: the seat's push on each garment is the push of the skin right under it (a field evaluated at the garment's own
  // point differs where the curve is steep, and the skin came through the shorts under a big seat)
  const meshes = []; root.traverse((o) => { if (o.isSkinnedMesh && o.geometry && o.geometry.attributes.position && o.geometry.attributes.skinIndex) meshes.push(o); });
  const isSkin = (o) => o.name === 'body' || !!(o.parent && o.parent.name === 'body');
  meshes.sort((a, b) => (isSkin(b) ? 1 : 0) - (isSkin(a) ? 1 : 0));
  const skinGrid = seatOn ? new Map() : null, CELL = 0.03, seatAdd = new THREE.Vector3(), under = new THREE.Vector3();
  const cell = (x, y, z) => Math.floor(x / CELL) + ',' + Math.floor(y / CELL) + ',' + Math.floor(z / CELL);
  const remember = (p, a, wt) => { const k = cell(p.x, p.y, p.z); let l = skinGrid.get(k); if (!l) skinGrid.set(k, l = []); l.push(p.x, p.y, p.z, a.x, a.y, a.z, wt); };
  // the skin's push near p (weighted by closeness, within REACH); how much to trust it (1 right on the skin, 0 past REACH)
  const REACH = 0.04; let nearW = null;
  const skinPush = (p, out) => {
    const cx = Math.floor(p.x / CELL), cy = Math.floor(p.y / CELL), cz = Math.floor(p.z / CELL); let ws = 0, dmin = Infinity; out.set(0, 0, 0);
    for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) for (let k = -1; k <= 1; k++) {
      const l = skinGrid.get((cx + i) + ',' + (cy + j) + ',' + (cz + k)); if (!l) continue;
      for (let n = 0; n < l.length; n += 7) { const dd = Math.hypot(l[n] - p.x, l[n + 1] - p.y, l[n + 2] - p.z); if (dd > REACH) continue;
        if (dd < dmin) { dmin = dd; nearW = l[n + 6]; } const w = 1 / (dd * dd + 1e-5); ws += w; out.x += w * l[n + 3]; out.y += w * l[n + 4]; out.z += w * l[n + 5]; }
    }
    if (!ws) return 0; out.divideScalar(ws); return 1 - sm(REACH * 0.5, REACH, dmin);
  };
  const skins = [], cloths = [];
  for (const o of meshes) {
    const skin = isSkin(o);
    const bones = o.skeleton.bones, m = new THREE.Matrix4().multiplyMatrices(F.inv, o.matrixWorld), mi = m.clone().invert();
    // the seat's garments are often coarse (a pair of shorts can be under 300 points): too few to carry a curve, so a big glute came
    // out as flat panels with the skin poking through. Where the seat is reshaped, the mesh is split finer first (crack-free).
    let g0 = o.geometry; const fine = seatOn ? refine(g0, m, bones, F, inSeat) : null; if (fine) g0 = fine;
    const pa0 = g0.attributes.position; let si = g0.attributes.skinIndex, sw = g0.attributes.skinWeight, wOwn = false;
    const part = nameOf(o), hairy = /^hair_/.test(part), ball0 = /^eyes_/.test(part), lit = new Uint8Array(pa0.count), was = new THREE.Vector3();
    const pa = pa0.clone(), shifted = new Uint8Array(pa.count); let moved = false, dr = null;
    for (let i = 0; i < pa.count; i++) {
      const p = tmp.fromBufferAttribute(pa0, i).applyMatrix4(m); add.set(0, 0, 0);
      const rel = q.copy(p).sub(P.pelvis), y = rel.dot(up), x = rel.dot(side), z = rel.dot(fwd);
      let wHead = 0, wSeat = 0;
      for (let k = 0; k < 4; k++) {
        const w = sw.getComponent(i, k); if (w <= 0) continue; const b = bones[si.getComponent(i, k)]; if (!b) continue; const n = b.name;
        if (n === 'Head') wHead += w;
        if (SEAT_BONES.has(n)) wSeat += w;
        const f = thick[n];
        if (f != null && f !== 1 && seg[n]) { proj(p, seg[n][0], seg[n][1], d); add.addScaledVector(d.sub(p).negate(), w * (f - 1)); }
        // the torso's own shape: on that side of the body, along that direction only
        if (n === 'pelvis' || n === 'spine_01' || n === 'spine_02' || n === 'spine_03' || n === 'thigh_l' || n === 'thigh_r') {
          if (v('belly') !== 1 && z > 0 && (n === 'spine_01' || n === 'spine_02' || n === 'pelvis')) add.addScaledVector(fwd, w * z * (v('belly') - 1) * sm(waistY + 0.18, waistY, y) * sm(-0.12, 0.02, y));
          if (v('bust') !== 1 && z > 0 && (n === 'spine_02' || n === 'spine_03')) add.addScaledVector(fwd, w * z * (v('bust') - 1) * sm(waistY + 0.04, chestY - 0.02, y) * sm(chestY + 0.22, chestY + 0.08, y));
        }
        if (v('shoulderW') !== 1 && (n === 'spine_03' || n.startsWith('clavicle') || n.startsWith('upperarm'))) add.addScaledVector(side, w * Math.sign(x) * Math.min(Math.abs(x), 0.2) * (v('shoulderW') - 1) * sm(chestY - 0.05, chestY + 0.12, y));
      }
      // the arms follow the shoulders out (rigidly, so they keep their shape): the rest of the arm moves as the shoulder does
      if (v('shoulderW') !== 1) { let wa = 0; for (let k = 0; k < 4; k++) { const b = bones[si.getComponent(i, k)]; if (b && /^(lowerarm|hand|index|middle|ring|pinky|thumb)/.test(b.name)) wa += sw.getComponent(i, k); } if (wa) add.addScaledVector(side, wa * Math.sign(x) * 0.2 * (v('shoulderW') - 1)); }
      if (seatOn) {
        d.copy(add); if (wSeat > 0) seatMove(x, y, z, add, wSeat); seatAdd.subVectors(add, d);
        if (skin) { if (seatAdd.lengthSq() > 0) remember(p.clone(), seatAdd.clone(), [0, 1, 2, 3].map((k) => [si.getComponent(i, k), sw.getComponent(i, k)])); }
        else { const t = skinPush(p, under); if (t > 0) { add.sub(seatAdd); seatAdd.lerp(under, t); add.add(seatAdd);
          // and it bends with the skin under it: pushed this far from the bones, a garment point weighted even slightly
          // differently from the skin swings apart from it in every pose (the skin came through the shorts standing up)
          if (t > 0.5 && nearW && seatAdd.lengthSq() > 1e-6) { if (!wOwn) { wOwn = true; si = si.clone(); sw = sw.clone(); }
            for (let k = 0; k < 4; k++) { si.setComponent(i, k, nearW[k][0]); sw.setComponent(i, k, nearW[k][1]); } } } }
        if (seatAdd.lengthSq() > 1e-10) shifted[i] = 1;
        if (!skin) { if (!dr) dr = { X: new Float32Array(pa.count), Y: new Float32Array(pa.count), Z: new Float32Array(pa.count), B: new Float32Array(pa.count) };
          dr.X[i] = x; dr.Y[i] = y; dr.Z[i] = z; dr.B[i] = -seatAdd.dot(fwd); }
      }
      was.copy(add);
      if (trunkOn) trunkMove(x, y, z, add, i, bones, si, sw);
      if (jointOn || digitOn) limbMove(p, add, i, bones, si, sw);
      if (faceOn && wHead > 0.3) faceMove(p, add, wHead);
      if (face2On && wHead > 0.3 && !hairy) face2Move(p, add, wHead, ball0);
      if (hairOn && hairy) hairMove(p, add);
      if (was.sub(add).lengthSq() > 1e-9) lit[i] = 1;
      if (add.lengthSq() > 0) { p.add(add).applyMatrix4(mi); pa.setXYZ(i, p.x, p.y, p.z); moved = true; }
    }
    const draped = !!(dr && drape(dr, pa, m, mi, shifted)); if (draped) moved = true;
    if (!moved && !fine) continue;
    const g = new THREE.BufferGeometry();
    for (const [k, a] of Object.entries(g0.attributes)) g.setAttribute(k, k === 'position' ? pa : k === 'skinIndex' ? si : k === 'skinWeight' ? sw : a);
    // the shading follows the seat's new shape (the old normals kept the bulge lit as if it were still the flat body). Only where
    // the seat moved: the other sliders keep their normals as before.
    if (g0.attributes.normal && g0.index) g.setAttribute('normal', reshade(pa, pa0, g0.attributes.normal, g0.index, seatOn ? shifted.map((q, i) => q || lit[i]) : lit));
    if (g0.index) g.setIndex(g0.index); for (const gr of g0.groups) g.addGroup(gr.start, gr.count, gr.materialIndex);
    g.morphAttributes = g0.morphAttributes; g.computeBoundingSphere();
    if (o.userData.ownGeo) o.geometry.dispose();
    o.geometry = g; o.userData.ownGeo = true; out.push(o);
    if (seatOn) (skin ? skins : cloths).push({ o, pa, m, mi, shifted, n: g.attributes.normal, draped });
  }
  // whatever is worn under a hanging garment (H.A.V.E.N.'s pants under her coat) under it, then the skin under every garment
  // (the skin against the inner garments and the hanging ones apart: against all at once its nearest point was often the coat's,
  // and the pants just pulled in under the coat came out of the skin at the slider maximums)
  if (seatOn) { const inner = cloths.filter((e) => !e.draped), hang = cloths.filter((e) => e.draped);
    keepInside(inner, hang, 0.02, 0.05); keepInside(skins, inner, 0.012); keepInside(skins, hang, 0.012); }
  return out;

  // Last, the skin under a garment is kept just inside it where the seat moved (the skin is finer than most garments, so on a
  // big, steep curve it could still peek between a garment's points; it is pulled back under the garment along its normal).
  // margin: how far inside it is kept. 12 mm for the skin (on the big seat, the skin and a garment swing a few mm apart in the
  // standing pose, and at 4 mm the skin came through the shorts' lower cheek at the slider maximums)
  function keepInside(skins, cloths, margin, reach = 0.025) {
    if (!skins.length || !cloths.length) return;
    const G = new Map(), C = 0.03, a = new THREE.Vector3(), nrm = new THREE.Vector3(), nm = new THREE.Matrix3(), c = new THREE.Vector3();
    const sy = F.seat.y - 0.015;
    for (const e of cloths) {
      nm.getNormalMatrix(e.m);
      for (let i = 0; i < e.pa.count; i++) { if (!e.shifted[i] || !e.n) continue;
        a.fromBufferAttribute(e.pa, i).applyMatrix4(e.m); nrm.fromBufferAttribute(e.n, i).applyMatrix3(nm).normalize();
        // facing out of the body: away from the nearer glute's centre
        const r = a.clone().sub(P.pelvis), x = r.dot(side); c.copy(P.pelvis).addScaledVector(side, Math.sign(x || 1) * 0.075).addScaledVector(up, sy).addScaledVector(fwd, F.seat.z * 0.4);
        if (nrm.dot(a.clone().sub(c)) < 0) nrm.negate();
        const k = Math.floor(a.x / C) + ',' + Math.floor(a.y / C) + ',' + Math.floor(a.z / C); let l = G.get(k); if (!l) G.set(k, l = []); l.push(a.x, a.y, a.z, nrm.x, nrm.y, nrm.z); }
    }
    if (!G.size) return;
    for (const e of skins) {
      let fixed = false;
      for (let i = 0; i < e.pa.count; i++) { if (!e.shifted[i]) continue;
        a.fromBufferAttribute(e.pa, i).applyMatrix4(e.m);
        const cx = Math.floor(a.x / C), cy = Math.floor(a.y / C), cz = Math.floor(a.z / C); let best = Infinity, bi = null, bl = null;
        for (let u = -1; u <= 1; u++) for (let w = -1; w <= 1; w++) for (let t = -1; t <= 1; t++) { const l = G.get((cx + u) + ',' + (cy + w) + ',' + (cz + t)); if (!l) continue;
          for (let j = 0; j < l.length; j += 6) { const dd = (l[j] - a.x) ** 2 + (l[j + 1] - a.y) ** 2 + (l[j + 2] - a.z) ** 2; if (dd < best) { best = dd; bi = j; bl = l; } } }
        if (!bl || best > reach * reach) continue;
        const off = (a.x - bl[bi]) * bl[bi + 3] + (a.y - bl[bi + 1]) * bl[bi + 4] + (a.z - bl[bi + 2]) * bl[bi + 5];
        if (off > -margin) { a.x -= (off + margin) * bl[bi + 3]; a.y -= (off + margin) * bl[bi + 4]; a.z -= (off + margin) * bl[bi + 5];
          a.applyMatrix4(e.mi); e.pa.setXYZ(i, a.x, a.y, a.z); fixed = true; }
      }
      if (fixed) { e.pa.needsUpdate = true; e.o.geometry.computeBoundingSphere(); }
    }
  }

  // A long garment hangs from the seat (owner's slim-thick, 2026-12-17 check: H.A.V.E.N.'s long lab coat shrink-wrapped each cheek
  // and pinched back in under them, leaving a jagged ridge across the coat). A garment that reaches well below the seat at the
  // back is cloth hanging off the curve: under each point of the seat's widest band it is pushed back at least as far as that
  // band (a curtain falling from the peak, easing a little toward the hem), and across the middle it bridges the two cheeks
  // instead of following the cleft. It only ever pushes the cloth further out (never into the skin). Shorts, tight skirts and
  // anything ending above the seat's fold keep following the body.
  function drape(D, pa, m, mi, shifted) {
    const sy = F.seat.y, n = D.Y.length, BIN = 0.02, NB = 24;   // side bins from -0.24 to 0.24 m
    // hanging = it covers the middle of the back well below the seat (a coat, dress or long skirt). Trousers reach as low but split
    // into two legs, with nothing in the middle under the crotch: they keep following the body.
    let low = Infinity; for (let i = 0; i < n; i++) if (D.Z[i] < -0.02 && Math.abs(D.X[i]) < 0.035 && D.Y[i] < low) low = D.Y[i];
    if (!(low < sy - 0.3)) return false;
    const bin = (x) => Math.max(0, Math.min(NB - 1, Math.floor((x + 0.24) / BIN)));
    const peak = new Float32Array(NB), peakY = new Float32Array(NB).fill(-Infinity);
    for (let i = 0; i < n; i++) { const y = D.Y[i]; if (D.Z[i] > -0.02 || Math.abs(D.X[i]) > 0.24 || y > sy + 0.06 || y < sy - 0.16) continue;
      const k = bin(D.X[i]); if (D.B[i] > peak[k]) { peak[k] = D.B[i]; peakY[k] = y; } }
    // bridge the cleft: each bin at least the smaller of the biggest push within 10 cm either side; then smooth
    const br = new Float32Array(NB);
    for (let k = 0; k < NB; k++) { let l = 0, r = 0; for (let j = Math.max(0, k - 5); j <= k; j++) l = Math.max(l, peak[j]); for (let j = k; j <= Math.min(NB - 1, k + 5); j++) r = Math.max(r, peak[j]); br[k] = Math.max(peak[k], Math.min(l, r)); }
    const P = new Float32Array(NB); for (let k = 0; k < NB; k++) { let s = 0, w = 0; for (let j = -1; j <= 1; j++) { const q = k + j; if (q < 0 || q >= NB) continue; const ww = j ? 0.5 : 1; s += ww * br[q]; w += ww; } P[k] = s / w; }
    // down each column the cloth hangs from the furthest-out point above it (a running maximum from the seat's band down: no dip
    // back in under the cheeks, which left a crease across the coat), easing a little toward the hem
    const YC = 0.01, top = sy + 0.06, NY = Math.max(1, Math.ceil((top - low) / YC) + 1), cellMax = new Float32Array(NB * NY);
    const yc = (y) => Math.max(0, Math.min(NY - 1, Math.floor((top - y) / YC)));
    for (let i = 0; i < n; i++) { if (D.Z[i] > -0.02 || Math.abs(D.X[i]) > 0.24 || D.Y[i] > top) continue; const c = bin(D.X[i]) * NY + yc(D.Y[i]); if (D.B[i] > cellMax[c]) cellMax[c] = D.B[i]; }
    const env = new Float32Array(NB * NY);
    for (let k = 0; k < NB; k++) { const py = Number.isFinite(peakY[k]) ? peakY[k] : sy - 0.06; let e = P[k];
      for (let j = yc(py); j < NY; j++) { e = Math.max(e, cellMax[k * NY + j]); env[k * NY + j] = e; } }
    const envS = new Float32Array(NB * NY);   // smoothed across the columns
    for (let k = 0; k < NB; k++) for (let j = 0; j < NY; j++) { let s = 0, w = 0; for (let q = -1; q <= 1; q++) { const kk = k + q; if (kk < 0 || kk >= NB) continue; const ww = q ? 0.5 : 1; s += ww * env[kk * NY + j]; w += ww; } envS[k * NY + j] = s / w; }
    let any = false; const a = new THREE.Vector3();
    for (let i = 0; i < n; i++) {
      const x = D.X[i], y = D.Y[i], z = D.Z[i]; if (z > 0.02 || Math.abs(x) > 0.24) continue;
      const k = bin(x); const py = Number.isFinite(peakY[k]) ? peakY[k] : sy - 0.06;
      if (y > py) continue;
      // read smoothly between the grid's centres (a nearest-cell read stepped between neighbouring points where the hang changes
      // fast, at the sides: a column of dark dots down the coat)
      const fx = Math.max(0, Math.min(NB - 1.001, (x + 0.24) / BIN - 0.5)), fy = Math.max(0, Math.min(NY - 1.001, (top - y) / YC - 0.5));
      const k0 = Math.floor(fx), j0 = Math.floor(fy), tx = fx - k0, ty = fy - j0, at = (kk, jj) => envS[Math.min(NB - 1, kk) * NY + Math.min(NY - 1, jj)];
      const E = (at(k0, j0) * (1 - tx) + at(k0 + 1, j0) * tx) * (1 - ty) + (at(k0, j0 + 1) * (1 - tx) + at(k0 + 1, j0 + 1) * tx) * ty;
      if (!(E > 0.002)) continue;
      // E is at least every push in its cell, lining and outer face alike, so across the back every layer hangs by the same E (a
      // max with each point's own push left the lining, a few mm closer to the skin and pushed further by it, poking through the
      // outer face as dark dots). Round the sides it eases back to each point's own push, by angle (as seatMove does, so layers
      // a few mm apart get the same weight)
      const ang = -z / (Math.hypot(x * 0.8, z) || 1), wb = sm(0.05, 0.55, ang);
      const extra = wb * (Math.max(E, D.B[i]) - D.B[i]); if (!(extra > 0.0005)) continue;
      a.fromBufferAttribute(pa, i).applyMatrix4(m).addScaledVector(fwd, -extra).applyMatrix4(mi); pa.setXYZ(i, a.x, a.y, a.z);
      shifted[i] = 1; any = true;
    }
    return any;
  }

  // where the seat shaping can reach (in the root's frame, relative to the pelvis): split finer there
  function inSeat(x, y, z, wSeat, push) {
    const sy = F.seat.y;
    const yes = wSeat > 0.05 && y < sy + 0.24 && y > sy - 0.36 && (z < 0.04 || (v('hipW') !== 1 && Math.abs(x) > 0.07));
    if (yes) seatMove(x, y, z, push, wSeat);
    return yes;
  }

  // Glutes and hips (owner, 2026-12-16: the old push moved the whole seat straight back and straight out in proportion to how far
  // back or out each point already was: a flat stretch with a shelf under the waistband, "a botched BBL"). Now each glute is a
  // mass of its own: a soft, egg-shaped field around a centre inside the body, behind each hip joint at this body's own glute
  // height, that pushes the skin out along its own curve (back at the middle, back-and-down underneath, a little out at the
  // side), fading smoothly into the lower back above and tucking in at the fold under it. 'glutes' is how much mass; 'gluteRound'
  // is how round it is: higher pushes more along the curve (fuller underneath and at the sides, a rounder profile), lower pushes
  // more straight back (flatter). Hip width is a curve too: widest at the hip bones, nothing at the waist, easing down the thigh.
  function seatMove(x, y, z, add, wSeat) {
    // a gate, not a scale: the skin and the garment over it carry slightly different weights, and a push scaled by them came out
    // different (the skin poked through); anything that is mostly hips / thighs / lower back gets the whole push, the arms none
    const w = sm(0.05, 0.4, wSeat);
    const G = v('glutes') - 1, R = v('gluteRound') - 1, H = v('hipW') - 1, sy = F.seat.y;
    if (G !== 0 || R !== 0) {
      const amt = 0.085 * G + 0.03 * R, rb = Math.max(0.15, Math.min(1, 0.65 + 0.35 * R)), cy = sy - 0.015;
      for (const s of [1, -1]) {
        const dx = x - s * 0.075, dy = y - cy;
        const ry = dy > 0 ? 0.17 : 0.105 + 0.02 * Math.max(0, R);          // a long slope up into the back, a tighter fold under
        const e = Math.sqrt((dx / 0.12) ** 2 + (dy / ry) ** 2);
        // how far round the back of the body this point is (by angle, so the skin and the garment over it, a few mm further out
        // along the same line, get the very same push and nothing pokes through)
        const ang = -z / (Math.hypot(x * 0.8, z) || 1), fall = 1 - sm(0.3, 1, e), back = sm(-0.15, 0.45, ang);
        if (fall <= 0 || back <= 0) continue;
        // the curve's own direction: out from the centre, less up (the lower back doesn't rise), less sideways (also from the
        // point's height and side only, for the same reason)
        let ux = dx * 0.55, uy = dy > 0 ? dy * 0.3 : dy * (1 + 0.5 * Math.max(0, R)), uz = -0.1; const l = Math.hypot(ux, uy, uz) || 1; ux /= l; uy /= l; uz /= l;
        // blended with straight back (and a touch down)
        let bx = ux * rb, by = uy * rb - 0.15 * (1 - rb), bz = uz * rb - (1 - rb); const bl = Math.hypot(bx, by, bz) || 1;
        const k = w * amt * fall * back / bl;
        add.addScaledVector(side, k * bx).addScaledVector(up, k * by).addScaledVector(fwd, k * bz);
      }
    }
    if (H !== 0) {
      // out by how far out the point is, but no further than the hips' own skin: a loose garment hanging past it (an untucked
      // shirt) moves with the hip under it instead of flaring out like a tutu
      const hy = sy - 0.06, bell = sm(hy + 0.24, hy, y) * sm(hy - 0.22, hy, y);
      if (bell > 0) add.addScaledVector(side, w * Math.sign(x) * Math.min(Math.abs(x), 0.2) * H * bell);
    }
  }

  // ---- every other part of the body (owner, 2026-12-18: "Every part of the body should have sliders"). All from the point's own
  // place, so the skin and whatever is worn over it, a few mm apart, get the same push.
  function trunkMove(x, y, z, add, i, bones, si, sw) {
    let wT = 0, wU = 0, wL = 0; for (let k = 0; k < 4; k++) { const b = bones[si.getComponent(i, k)]; if (!b) continue; const w = sw.getComponent(i, k), n = b.name;
      if (n === 'spine_02' || n === 'spine_03') wU += w; if (/^(spine|pelvis|thigh)/.test(n)) wT += w; if (/^(spine_03|neck|clavicle|upperarm)/.test(n)) wL += w; }
    const ax = Math.abs(x), sx = Math.sign(x), neckY = P.neck_01.clone().sub(P.pelvis).dot(up), r = Math.hypot(x * 0.8, z) || 1, gU = sm(0.1, 0.6, wU), gT = sm(0.1, 0.6, wT);
    if (D('traps') && wL > 0) add.addScaledVector(up, sm(0.1, 0.6, wL) * 0.022 * D('traps') * sm(0.025, 0.06, ax) * (1 - sm(0.1, 0.17, ax)) * sm(neckY - 0.1, neckY - 0.02, y) * (1 - sm(neckY + 0.02, neckY + 0.08, y)));
    const mid = sm(waistY - 0.06, waistY + 0.08, y) * (1 - sm(chestY + 0.06, chestY + 0.2, y));
    if (D('ribs') && wU > 0) add.addScaledVector(side, gU * mid * x * D('ribs')).addScaledVector(fwd, gU * mid * z * 0.6 * D('ribs'));
    if (D('back') && wU > 0) { const bk = sm(-0.1, 0.5, -z / r); add.addScaledVector(side, gU * mid * bk * x * D('back')).addScaledVector(fwd, gU * mid * bk * Math.min(0, z) * 0.5 * D('back')); }
    if ((D('bustH') || D('bustGap')) && wU > 0) { const by = chestY + 0.02, fr = gU * sm(0.2, 0.75, z / r) * (1 - sm(0.05, 0.15, Math.abs(y - by))) * (1 - sm(0.11, 0.18, ax));
      add.addScaledVector(up, fr * 0.035 * D('bustH')); add.addScaledVector(side, fr * sx * sm(0.01, 0.06, ax) * 0.02 * D('bustGap')); }
    if (D('flanks') && wT > 0) { const fy = waistY * 0.45, f = gT * (1 - sm(0.02, 0.1, Math.abs(y - fy))) * sm(0.55, 0.9, ax / (Math.hypot(x, z) || 1)); add.addScaledVector(side, f * sx * 0.03 * D('flanks')); }
    if ((D('gluteH') || D('gluteW')) && wT > 0) { const f = gT * sm(0.1, 0.65, -z / r) * (1 - sm(0.06, 0.17, Math.abs(y - F.seat.y))); add.addScaledVector(up, f * 0.04 * D('gluteH')); add.addScaledVector(side, f * sx * sm(0.015, 0.08, ax) * 0.035 * D('gluteW')); }
    if (D('thighIn') && wT > 0) { const ty = P.thigh_l.clone().sub(P.pelvis).dot(up), lx = Math.abs(P.thigh_l.clone().sub(P.pelvis).dot(side)), f = gT * sm(ty - 0.34, ty - 0.2, y) * (1 - sm(ty - 0.1, ty - 0.02, y)) * sm(0.2, 0.9, (lx - ax) / 0.07); add.addScaledVector(side, -f * sx * Math.min(0.02, ax * 0.8) * D('thighIn')); }
  }
  function limbMove(p, add, i, bones, si, sw) {
    for (const J of JOINTS) { const dd = p.distanceTo(J.B); if (dd > J.rad) continue; let w = 0; for (let k = 0; k < 4; k++) { const b = bones[si.getComponent(i, k)]; if (b && J.re.test(b.name)) w += sw.getComponent(i, k); } if (w <= 0) continue;
      proj(p, J.A, J.B, d); const a2 = d.clone(); proj(p, J.B, J.C, d); if (a2.distanceToSquared(p) < d.distanceToSquared(p)) d.copy(a2);
      add.addScaledVector(d.sub(p).negate(), w * (1 - sm(J.rad * 0.35, J.rad, dd)) * D(J.k)); }
    if (!digitOn) return;
    for (let k = 0; k < 4; k++) { const w = sw.getComponent(i, k), b = w > 0 && bones[si.getComponent(i, k)]; if (!b) continue;
      if (D('fingerW') && DIGIT[b.name]) { proj(p, DIGIT[b.name][0], DIGIT[b.name][1], d); add.addScaledVector(d.sub(p).negate(), w * D('fingerW')); }
      if (D('footW') && /^(foot|ball)/.test(b.name)) { const c = P['foot_' + b.name.slice(-1)]; if (c) add.addScaledVector(side, w * d.copy(p).sub(c).dot(side) * D('footW')); } }
  }
  // the rest of the face: brows, eye shape, bridge and tip, mouth, cheekbones, jaw corners, ears
  function face2Move(p, add, w, isBall) {
    const r = d.copy(p).sub(nose), u = r.dot(side), h = r.dot(up), f = r.dot(fwd), au = Math.abs(u), su = Math.sign(u), eh = eyeUp, bell = (x, c, a, b) => 1 - sm(a, b, Math.abs(x - c));
    const put = (dir, k) => { if (k) add.addScaledVector(dir, w * k); }, front = sm(-0.1, -0.05, f);
    if (!isBall) {
      const bb = sm(eh + 0.006, eh + 0.016, h) * (1 - sm(eh + 0.032, eh + 0.06, h)) * front * (1 - sm(0.055, 0.075, au));
      if (bb > 0) { put(up, bb * 0.007 * D('browH')); put(up, bb * 0.006 * D('browTilt') * Math.max(-1, Math.min(1, (au - 0.032) / 0.022))); put(fwd, bb * 0.008 * D('browOut')); }
      put(side, su * 0.01 * D('temples') * sm(0.035, 0.06, au) * bell(h, eh + 0.025, 0.012, 0.045));
      put(fwd, 0.008 * D('bridge') * bell(h, eh * 0.62, 0.006, 0.026) * (1 - sm(0.004, 0.018, au)) * front);
      const tip = 1 - sm(0.008, 0.026, r.length()); put(up, tip * 0.008 * D('noseTip'));
      const nb = bell(h, -0.004, 0.005, 0.018) * bell(au, 0.013, 0.007, 0.018) * sm(-0.04, -0.028, f); put(side, nb * u * 0.8 * D('nostrils'));
      put(side, su * 0.009 * D('cheekB') * bell(au, 0.055, 0.012, 0.032) * bell(h, eh - 0.018, 0.008, 0.028) * front); put(fwd, 0.006 * D('cheekB') * bell(au, 0.045, 0.012, 0.03) * bell(h, eh - 0.018, 0.008, 0.026) * front);
      const cl = bell(au, 0.045, 0.012, 0.032) * bell(h, -0.025, 0.012, 0.036) * front; put(side, su * cl * 0.01 * D('cheekLow')); put(fwd, cl * 0.004 * D('cheekLow'));
      const ja = sm(0.03, 0.055, au) * bell(h, -0.05, 0.014, 0.04) * bell(f, -0.085, 0.02, 0.05); put(side, su * ja * 0.012 * D('jawAng')); put(up, -ja * 0.005 * D('jawAng'));
      put(side, u * D('chinW') * sm(chin.h + 0.035, chin.h + 0.015, h) * (1 - sm(0.028, 0.05, au)) * sm(chin.f - 0.055, chin.f - 0.015, f));
    }
    // the mouth: its line is measured from the nose as the older lip slider does
    const mh = h + 0.032, mz = sm(-0.05, -0.028, f), mb = mz * (1 - sm(0.022, 0.05, Math.hypot(u * 0.8, mh * 1.2)));
    if (mb > 0) { put(side, mb * u * D('mouthW')); put(up, mb * 0.009 * D('mouthH')); put(up, mb * 0.009 * D('mouthUp') * sm(0.008, 0.026, au));
      const lipz = (1 - sm(0.018, 0.03, au)) * mz, hi = lipz * bell(mh, 0.006, 0.003, 0.01), lo = lipz * bell(mh, -0.008, 0.004, 0.012);
      put(fwd, hi * 0.005 * D('lipUp')); put(up, hi * 0.0035 * D('lipUp')); put(fwd, lo * 0.005 * D('lipLow')); put(up, -lo * 0.0035 * D('lipLow')); }
    for (const e of eyes) { const q2 = p.clone().sub(e), dd = q2.length(); if (dd > 0.034) continue; const b = 1 - sm(0.016, 0.034, dd), q3 = Math.sign(e.clone().sub(nose).dot(side));
      put(up, b * 0.009 * D('eyeH')); put(fwd, b * 0.006 * D('eyeIn')); put(up, b * q2.dot(side) * q3 * 0.35 * D('eyeTilt'));
      // the lids slide round the eyeball (up and down over its curve), so they never cut into it or lift off it
      if (!isBall && D('eyeOpen')) { const a = q2.dot(up), c = q2.dot(fwd); if (c > 0) { const R = Math.hypot(a, c), t = Math.atan2(a, c), t2 = t + t * D('eyeOpen') * b * (1 - sm(0.5, 1.3, Math.abs(t))); put(up, R * Math.sin(t2) - a); put(fwd, R * Math.cos(t2) - c); } } }
    if (F.ear && !isBall && (D('earSize') || D('earOut'))) { const t = d.copy(p).sub(P.Head), x = Math.abs(t.dot(side)), y = t.dot(up) - F.ear.h, z = t.dot(fwd) - F.ear.f, g = sm(F.ear.x - 0.026, F.ear.x - 0.012, x) * (1 - sm(0.035, 0.055, Math.hypot(y, z)));
      if (g > 0) { put(up, g * y * D('earSize')); put(fwd, g * z * D('earSize')); put(side, su * g * (x - F.ear.x + 0.026) * (D('earSize') + 1.1 * D('earOut'))); } }
  }
  // hair: fuller (away from the head, the roots hardly), longer or shorter (what hangs below the eyes, straight down)
  function hairMove(p, add) {
    const c = P.Head.clone().addScaledVector(up, nose ? nose.clone().sub(P.Head).dot(up) + eyeUp + 0.02 : 0.1), r = p.clone().sub(c), h = r.dot(up), l = r.length() || 1;
    if (D('hairVol')) { const o = h < 0 ? r.addScaledVector(up, -h) : r, n = o.length() || 1; add.addScaledVector(o, (0.004 + Math.max(0, Math.min(l, 0.22) - 0.085) * 0.75) * D('hairVol') / n); }
    if (D('hairLen') && h < -0.02) add.addScaledVector(up, (h + 0.02) * D('hairLen'));
  }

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
    const chinZone = sm(chin.h + 0.035, chin.h + 0.01, h) * (1 - sm(0.025, 0.05, Math.abs(u))) * sm(chin.f - 0.06, chin.f - 0.015, f);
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

// ---- split a skinned mesh finer where `want` says (red-green: an edge is halved when either end is wanted and it is longer than
// MAX_EDGE; a triangle with 1, 2 or 3 halved edges becomes 2, 3 or 4, so no cracks open). Every attribute is carried over: the
// skin weights of a new point are the two ends' merged (the 4 strongest kept), normals renormalised. Returns null when nothing
// needed splitting. Up to three rounds.
const MAX_EDGE = 0.02;
export function refine(g, m, bones, F, want) {
  if (!g.index || !g.attributes.skinIndex || !g.attributes.skinWeight) return null;
  let geo = g, changed = false;
  for (let round = 0; round < 3; round++) { const r = refineOnce(geo, m, bones, F, want); if (!r) break; geo = r; changed = true; }
  return changed ? geo : null;
}
function refineOnce(g, m, bones, F, want) {
  const pa = g.attributes.position, si = g.attributes.skinIndex, sw = g.attributes.skinWeight, n = pa.count, idx = g.index.array;
  const P = new Float32Array(n * 3), flag = new Uint8Array(n), v = new THREE.Vector3(), push = new THREE.Vector3();
  // lengths are judged on the shape it is about to take (a seat pushed out stretches its triangles), so the finished curve is fine
  for (let i = 0; i < n; i++) {
    v.fromBufferAttribute(pa, i).applyMatrix4(m);
    let ws = 0; for (let k = 0; k < 4; k++) { const b = bones[si.getComponent(i, k)]; if (b && SEAT_BONES.has(b.name)) ws += sw.getComponent(i, k); }
    const d = push.copy(v).sub(F.P.pelvis); push.set(0, 0, 0);
    flag[i] = want(d.dot(F.side), d.dot(F.up), d.dot(F.fwd), ws, push) ? 1 : 0;
    P[i * 3] = v.x + push.x; P[i * 3 + 1] = v.y + push.y; P[i * 3 + 2] = v.z + push.z;
  }
  const len = (a, b) => Math.hypot(P[a * 3] - P[b * 3], P[a * 3 + 1] - P[b * 3 + 1], P[a * 3 + 2] - P[b * 3 + 2]);
  const mids = new Map(), pairs = [];
  const mid = (a, b) => {
    if (!flag[a] && !flag[b] || len(a, b) <= MAX_EDGE) return -1;
    const key = a < b ? a * n + b : b * n + a; let k = mids.get(key);
    if (k == null) { k = n + pairs.length / 2; pairs.push(a, b); mids.set(key, k); }
    return k;
  };
  const tri = [];
  for (let t = 0; t < idx.length; t += 3) {
    const V = [idx[t], idx[t + 1], idx[t + 2]], M = [mid(V[0], V[1]), mid(V[1], V[2]), mid(V[2], V[0])], c = M.filter((x) => x >= 0).length;
    if (!c) { tri.push(V[0], V[1], V[2]); continue; }
    if (c === 3) { tri.push(V[0], M[0], M[2], M[0], V[1], M[1], M[2], M[1], V[2], M[0], M[1], M[2]); continue; }
    // rotate so the pattern starts at edge 0
    let r = 0;
    if (c === 1) r = M.findIndex((x) => x >= 0); else r = (M.findIndex((x) => x < 0) + 1) % 3;
    const a = V[r], b = V[(r + 1) % 3], cc = V[(r + 2) % 3], mab = M[r], mbc = M[(r + 1) % 3];
    if (c === 1) tri.push(a, mab, cc, mab, b, cc);
    else tri.push(mab, b, mbc, a, mab, mbc, a, mbc, cc);
  }
  if (!pairs.length) return null;
  const total = n + pairs.length / 2, out = new THREE.BufferGeometry();
  for (const [key, at] of Object.entries(g.attributes)) {
    const sz = at.itemSize, arr = new at.array.constructor(total * sz); arr.set(at.array.subarray(0, n * sz));
    const na = new THREE.BufferAttribute(arr, sz, at.normalized);
    for (let j = 0; j < pairs.length; j += 2) {
      const a = pairs[j], b = pairs[j + 1], o = n + j / 2;
      if (key === 'skinIndex' || key === 'skinWeight') continue;
      for (let k = 0; k < sz; k++) na.setComponent(o, k, (at.getComponent(a, k) + at.getComponent(b, k)) / 2);
      if (key === 'normal') { v.fromBufferAttribute(na, o); if (v.lengthSq() > 0) { v.normalize(); na.setXYZ(o, v.x, v.y, v.z); } }
    }
    out.setAttribute(key, na);
  }
  // skin weights: both ends' influences merged, the 4 strongest kept, renormalised
  const SI = out.attributes.skinIndex, SW = out.attributes.skinWeight;
  for (let j = 0; j < pairs.length; j += 2) {
    const a = pairs[j], b = pairs[j + 1], o = n + j / 2, acc = new Map();
    for (const e of [a, b]) for (let k = 0; k < 4; k++) { const w = sw.getComponent(e, k); if (w > 0) { const bi = si.getComponent(e, k); acc.set(bi, (acc.get(bi) || 0) + w / 2); } }
    const top = [...acc.entries()].sort((x, y) => y[1] - x[1]).slice(0, 4), sum = top.reduce((x, e) => x + e[1], 0) || 1;
    for (let k = 0; k < 4; k++) { SI.setComponent(o, k, top[k] ? top[k][0] : 0); SW.setComponent(o, k, top[k] ? top[k][1] / sum : 0); }
  }
  out.setIndex(new THREE.BufferAttribute(total > 65535 ? new Uint32Array(tri) : new Uint16Array(tri), 1));
  for (const gr of g.groups) out.addGroup(gr.start, gr.count, gr.materialIndex);   // (the character meshes have none)
  out.morphAttributes = {};
  if (g !== out && g.userData && g.userData.refined) g.dispose();
  out.userData.refined = true;
  return out;
}
// normals from the moved shape. The change the move made to each face's direction (welded: points at the same place and facing
// the same way share one) is added to the normal the point was made with, so the authored shading stays and a point that hardly
// moved keeps its own normal (no seam between moved and unmoved parts); a bulge now lights as a bulge.
export function reshade(pa, pa0, n0, index, shifted) {
  const nn = n0.clone(), idx = index.array, accN = new Map(), acc0 = new Map(), keyOf = new Array(pa.count);
  // same place AND facing roughly the same way: a garment's inside and outside layers (same points, opposite normals) stay apart
  const q = (x) => Math.round(x * 1e5), o = (x) => Math.round(x * 1.5);
  for (let i = 0; i < pa.count; i++) keyOf[i] = q(pa0.getX(i)) + ',' + q(pa0.getY(i)) + ',' + q(pa0.getZ(i)) + '|' + o(n0.getX(i)) + ',' + o(n0.getY(i)) + ',' + o(n0.getZ(i));
  const a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3();
  const face = (P, i0, i1, i2) => { a.fromBufferAttribute(P, i0); b.fromBufferAttribute(P, i1); c.fromBufferAttribute(P, i2); return c.sub(b).cross(a.sub(b)).normalize(); };
  const put = (map, i, f) => { const k = keyOf[i]; let s = map.get(k); if (!s) { s = [0, 0, 0]; map.set(k, s); }
    // each face counted the way the corner's own normal faces (garments are often wound inconsistently: a face added the other
    // way round would cancel its neighbours)
    const sg = f.x * n0.getX(i) + f.y * n0.getY(i) + f.z * n0.getZ(i) < 0 ? -1 : 1; s[0] += sg * f.x; s[1] += sg * f.y; s[2] += sg * f.z; };
  for (let t = 0; t < idx.length; t += 3) {
    const i0 = idx[t], i1 = idx[t + 1], i2 = idx[t + 2];
    if (!shifted[i0] && !shifted[i1] && !shifted[i2]) continue;
    const f0 = face(pa0, i0, i1, i2).clone(), f1 = face(pa, i0, i1, i2).clone();
    if (!Number.isFinite(f0.x) || !Number.isFinite(f1.x)) continue;   // a face with no area
    for (const i of [i0, i1, i2]) { put(acc0, i, f0); put(accN, i, f1); }
  }
  const unit = (s) => { const l = Math.hypot(s[0], s[1], s[2]); return l > 1e-9 ? [s[0] / l, s[1] / l, s[2] / l] : null; };
  for (let i = 0; i < pa.count; i++) {
    if (!shifted[i]) continue; const k = keyOf[i], A = acc0.get(k) && unit(acc0.get(k)), B = accN.get(k) && unit(accN.get(k)); if (!A || !B) continue;
    const x = n0.getX(i) + B[0] - A[0], y = n0.getY(i) + B[1] - A[1], z = n0.getZ(i) + B[2] - A[2], l = Math.hypot(x, y, z);
    if (l > 1e-6) nn.setXYZ(i, x / l, y / l, z / l);
  }
  return nn;
}
