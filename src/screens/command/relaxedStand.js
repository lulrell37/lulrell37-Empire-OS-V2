// Relaxed stand for the photo-built (char_*) bodies.
//
// The game's standing clips (Idle_Loop / Idle_Talking_Loop, from the shared Quaternius library) are a
// fighter's ready stance: legs wide, knees bent, fists forward. On the mannequin that reads as a stance; on a
// fuller photo-built body the hands land on the belly and the knees splay. This layer runs after the mixer each
// frame and, weighted by how much a standing clip is playing, replaces the legs and arms with a relaxed stand
// built from the body's own bind pose (straight legs under the hips, feet flat, arms hanging at the sides, clear
// of that body's own hips), while the spine, neck and head keep the clip's breathing and head motion.
//
// Pure three.js (no React Native imports) so the render harness can use the same code as the app.
import * as THREE from 'three';

const SIDES = ['l', 'r'];
const FINGERS = ['index', 'middle', 'pinky', 'ring', 'thumb'];
const _q = new THREE.Quaternion(), _q2 = new THREE.Quaternion(), _v = new THREE.Vector3(), _v2 = new THREE.Vector3();
const _m = new THREE.Matrix4();

function worldQ(o, out) { o.updateWorldMatrix(true, false); o.matrixWorld.decompose(_v2, out, _v); return out; }
function worldP(o, out) { o.updateWorldMatrix(true, false); return out.setFromMatrixPosition(o.matrixWorld); }

// Principal axis (root space, bind pose) of the body-mesh vertices each arm bone mostly drives. A hand's set includes
// its fingers. Returns { upperarm_l: Vector3, ... }; empty when the mesh carries no skin weights.
function meshAxes(root, rootInv) {
  const out = {};
  for (const [k, a] of Object.entries(armPoints(root, rootInv))) { const L = pca(a); if (L) out[k] = L.a; }
  return out;
}
function pca(a) {
  const n = a.length / 3; if (n < 30) return null;
  const c = [0, 0, 0]; for (let i = 0; i < a.length; i += 3) { c[0] += a[i]; c[1] += a[i + 1]; c[2] += a[i + 2]; }
  c[0] /= n; c[1] /= n; c[2] /= n;
  const C = [0, 0, 0, 0, 0, 0, 0, 0, 0];
  for (let i = 0; i < a.length; i += 3) {
    const d = [a[i] - c[0], a[i + 1] - c[1], a[i + 2] - c[2]];
    for (let r = 0; r < 3; r++) for (let q = 0; q < 3; q++) C[r * 3 + q] += d[r] * d[q];
  }
  const x = new THREE.Vector3(1, 0.3, 0.2).normalize();
  for (let it = 0; it < 40; it++) x.set(C[0] * x.x + C[1] * x.y + C[2] * x.z, C[3] * x.x + C[4] * x.y + C[5] * x.z, C[6] * x.x + C[7] * x.y + C[8] * x.z).normalize();
  return { c: new THREE.Vector3(c[0], c[1], c[2]), a: x };
}
function armPoints(root, rootInv) {
  // The body's own skin only. Sleeves don't follow the arm's centre line (hoods, flared cuffs) and put the shoulder
  // pivot in the wrong place; where clothes cover the arms the builder deleted the skin under them (A.R.A.'s shirt),
  // so that body has no arm points and its joints are left where they are (which renders fine). A body built with its joints
  // already inside its limbs says so (userData.fitted, tools/characters/ara_hq/to_game.py) and is left alone too.
  const meshes = [];
  root.traverse((o) => { if (o.isSkinnedMesh && o.name === 'body' && !o.userData?.fitted && o.geometry?.attributes?.skinIndex) meshes.push(o); });
  if (!meshes.length) return {};
  const key = (name) => {
    const m = /^(upperarm|lowerarm|hand)_([lr])$/.exec(name); if (m) return name;
    const f = /^(index|middle|pinky|ring|thumb)_0\d_([lr])$/.exec(name); if (f) return 'hand_' + f[2];
    return null;
  };
  const sets = {};
  const m = new THREE.Matrix4(), v = new THREE.Vector3();
  for (const body of meshes) {
    const g = body.geometry, pa = g.attributes.position, si = g.attributes.skinIndex, sw = g.attributes.skinWeight, bones = body.skeleton.bones;
    body.updateWorldMatrix(true, false);
    m.multiplyMatrices(rootInv, body.matrixWorld);
    for (let i = 0; i < pa.count; i++) {
      let best = -1, bw = 0;
      for (let k = 0; k < 4; k++) { const w = sw.getComponent(i, k); if (w > bw) { bw = w; best = si.getComponent(i, k); } }
      if (bw < 0.6 || best < 0) continue;
      const k2 = key(bones[best]?.name || ''); if (!k2) continue;
      v.fromBufferAttribute(pa, i).applyMatrix4(m);
      (sets[k2] = sets[k2] || []).push(v.x, v.y, v.z);
    }
  }
  return sets;
}

// Move the shoulder, elbow and wrist joints onto the centre line of THIS body's own arm mesh (bind pose), so the arm
// turns about its own middle instead of a point ~10 cm above and behind it (which kinked bare shoulders). Only joint
// POSITIONS move (orientations untouched) and the game's clips animate only rotations on these bones, so every clip
// still plays as authored. The skin's bone inverses are recomputed so the bind pose renders exactly as before.
export function fitArmJoints(root) {
  root.updateMatrixWorld(true);
  const rootInv = new THREE.Matrix4().copy(root.matrixWorld).invert();
  const lines = meshLines(root, rootInv);
  const moved = [];
  for (const s of SIDES) {
    for (const [n, seg] of [['upperarm_' + s, 'upperarm_' + s], ['lowerarm_' + s, 'lowerarm_' + s], ['hand_' + s, 'lowerarm_' + s]]) {
      const b = root.getObjectByName(n), L = lines[seg];
      if (!b || !L) continue;
      const head = worldP(b, new THREE.Vector3()).applyMatrix4(rootInv);
      const t = head.clone().sub(L.c).dot(L.a);
      const onLine = L.c.clone().addScaledVector(L.a, t);
      if (onLine.distanceTo(head) > 0.2) continue;                                      // implausible: leave this joint alone
      const world = onLine.applyMatrix4(root.matrixWorld);
      b.parent.updateWorldMatrix(true, false);
      b.position.copy(b.parent.worldToLocal(world));
      b.updateMatrixWorld(true);
      moved.push(n);
    }
  }
  if (!moved.length) return moved;
  root.updateMatrixWorld(true);
  root.traverse((o) => {
    if (!o.isSkinnedMesh) return;
    // inverse(bindMatrix), not bindMatrixInverse: in three's default 'attached' mode that one tracks the mesh's CURRENT
    // world matrix, which is wrong as soon as the character has been turned or moved before this runs.
    const sk = o.skeleton, meshToBind = new THREE.Matrix4().multiplyMatrices(o.matrixWorld, o.bindMatrix.clone().invert());
    sk.bones.forEach((bn, i) => { sk.boneInverses[i].copy(bn.matrixWorld).invert().multiply(meshToBind); });
  });
  return moved;
}

// Centroid + principal axis (root space, bind pose) of the body-mesh vertices each arm bone mostly drives.
function meshLines(root, rootInv) {
  const pts = armPoints(root, rootInv), out = {};
  for (const [k, a] of Object.entries(pts)) { const L = pca(a); if (L) out[k] = L; }
  return out;
}

// How seated a character is right now, 0..1, from its actions: the sitting loops count fully, sitting down / getting up by how
// far through they are. Used for the shoe lift (lift = 1 - seated).
export function seatedAmount(actions) {
  const w = (a) => (a && a.isRunning() ? a.getEffectiveWeight() : 0);
  const frac = (a) => { const d = a && a.getClip().duration; return d ? Math.min(1, a.time / d) : 0; };
  let s = w(actions.sitIdle) + w(actions.sitTalk);
  if (actions.sitIn) s += w(actions.sitIn) * frac(actions.sitIn);
  if (actions.sitOut) s += w(actions.sitOut) * (1 - frac(actions.sitOut));
  return Math.min(1, s);
}

function meshesOf(root) { const out = []; root.traverse((o) => { if (o.isSkinnedMesh && o.geometry?.attributes?.position && !/^(hair|eyes|eyebrows|eyelashes)/.test(o.name)) out.push(o); }); return out; }

// root: the character's scene root (the object the mixer animates). opts.armOutDeg overrides the measured arm angle.
export function makeRelaxedStand(root, opts = {}) {
  const byName = {};
  root.traverse((o) => { if (o.isBone && !byName[o.name]) byName[o.name] = o; });
  const bone = (n) => byName[n];                                                    // looked up once, not per frame
  const need = ['pelvis', 'spine_01', 'spine_02', 'spine_03', 'thigh_l', 'calf_l', 'foot_l', 'ball_l', 'thigh_r', 'calf_r', 'foot_r', 'ball_r',
    'clavicle_l', 'upperarm_l', 'lowerarm_l', 'hand_l', 'clavicle_r', 'upperarm_r', 'lowerarm_r', 'hand_r'];
  const B = {};
  for (const n of need) { B[n] = bone(n); if (!B[n]) return null; }
  const fitted = opts.fitJoints === false ? [] : fitArmJoints(root);

  // Everything below is measured in root space, in the bind pose (call before any clip has played).
  root.updateMatrixWorld(true);
  const rootQ = worldQ(root, new THREE.Quaternion()), rootQi = rootQ.clone().invert();
  const rootInv = new THREE.Matrix4().copy(root.matrixWorld).invert();
  const rp = (o) => worldP(o, new THREE.Vector3()).applyMatrix4(rootInv);         // position in root space
  const rq = (o) => rootQi.clone().multiply(worldQ(o, new THREE.Quaternion()));   // orientation in root space
  const bind = {};
  root.traverse((o) => { if (o.isBone) bind[o.name] = { local: o.quaternion.clone(), rq: rq(o), pos: o.position.clone() }; });

  // Character axes from the bind pose: up = pelvis -> neck, side = right hip -> left hip, forward = up x side... checked against the toes.
  const up = rp(bone('neck_01') || B.spine_03).sub(rp(B.pelvis)).normalize();
  const side = rp(B.thigh_l).sub(rp(B.thigh_r)).normalize();                      // points to the character's left
  let fwd = new THREE.Vector3().crossVectors(side, up).normalize();
  const toes = rp(B.ball_l).sub(rp(B.foot_l)); if (toes.dot(fwd) < 0) fwd.negate();
  side.crossVectors(up, fwd).normalize();                                           // re-orthogonalise (still the left)
  const down = up.clone().negate();

  // Arm angle: wide enough that the hands hang clear of THIS body's hips (clothes included), measured from its meshes.
  const shoulderL = rp(B.upperarm_l), handL = rp(B.hand_l), elbowL = rp(B.lowerarm_l);
  const armLen = shoulderL.distanceTo(elbowL) + elbowL.distanceTo(handL);
  const hipY = rp(B.thigh_l).dot(up);
  const handY = shoulderL.dot(up) - armLen * 0.92;
  const centre = rp(B.pelvis);
  let hipHalf = 0;
  root.traverse((o) => {
    if (!o.isSkinnedMesh || !o.geometry?.attributes?.position) return;
    const pa = o.geometry.attributes.position, step = Math.max(1, Math.floor(pa.count / 6000));
    o.updateWorldMatrix(true, false);
    _m.multiplyMatrices(rootInv, o.matrixWorld);
    for (let i = 0; i < pa.count; i += step) {
      _v.fromBufferAttribute(pa, i).applyMatrix4(_m);
      const y = _v.dot(up);
      if (y < handY - 0.12 || y > Math.max(hipY, handY) + 0.12) continue;
      const x = Math.abs(_v.clone().sub(centre).dot(side));
      if (x > hipHalf && x < 0.6) hipHalf = x;
    }
  });
  const shoulderX = Math.abs(shoulderL.clone().sub(centre).dot(side));
  const reach = hipHalf + 0.035 - shoulderX;                                        // 3.5 cm of air between hand and hip
  const armOut = opts.armOutDeg != null ? THREE.MathUtils.degToRad(opts.armOutDeg)
    : THREE.MathUtils.clamp(Math.asin(THREE.MathUtils.clamp(reach / Math.max(armLen, 0.1), -1, 1)), THREE.MathUtils.degToRad(5), THREE.MathUtils.degToRad(24));

  // Target directions (root space), per side: sgn +1 = left.
  const dir = (sgn, outRad, fwdAmt) => down.clone().multiplyScalar(Math.cos(outRad)).addScaledVector(side, sgn * Math.sin(outRad)).addScaledVector(fwd, fwdAmt).normalize();
  const legOut = THREE.MathUtils.degToRad(2.5);
  const targets = {};
  for (const s of SIDES) {
    const sgn = s === 'l' ? 1 : -1;
    targets['thigh_' + s] = { child: 'calf_' + s, dir: dir(sgn, legOut, 0.0) };
    targets['calf_' + s] = { child: 'foot_' + s, dir: dir(sgn, legOut * 0.4, -0.02) };
    targets['upperarm_' + s] = { child: 'lowerarm_' + s, dir: dir(sgn, armOut, 0.03) };
    targets['lowerarm_' + s] = { child: 'hand_' + s, dir: dir(sgn, armOut * 0.7, 0.16) };   // a soft elbow, forearm a little forward
  }
  // The photo-built meshes don't sit exactly on the shared skeleton: in the bind pose the arm mesh hangs ~10 cm under
  // and in front of the arm bones, and the hand mesh is bent forward of its bone. So the arms are aimed by the MESH's
  // own segment direction (principal axis of the vertices each bone mostly drives), not the bone's.
  const meshAxis = meshAxes(root, rootInv, (n) => n);
  for (const s of SIDES) targets['hand_' + s] = { child: null, dir: dir(s === 'l' ? 1 : -1, armOut * 0.5, 0.05) };
  // Root-space orientation each target bone should have: the bind orientation swung so its segment points along the target.
  const goal = {}, fromDir = {};
  for (const [n, t] of Object.entries(targets)) {
    const boneDir = t.child ? rp(bone(t.child)).sub(rp(bone(n))).normalize() : null;
    let from = boneDir;
    const ax = meshAxis[n];
    if (ax && (n.startsWith('upperarm') || n.startsWith('lowerarm') || n.startsWith('hand'))) {
      from = ax.clone();
      const along = boneDir || rp(bone(n.replace('hand', 'hand'))).sub(rp(bone(n.replace('hand', 'lowerarm')))).normalize();
      if (from.dot(along) < 0) from.negate();
    }
    if (!from) continue;
    fromDir[n] = from;
    goal[n] = new THREE.Quaternion().setFromUnitVectors(from, t.dir).multiply(bind[n].rq);
  }
  const footY = Math.min(rp(B.foot_l).dot(up), rp(B.foot_r).dot(up));

  // Set bone `n` to root-space orientation `g`, blended from its current pose by w.
  const rootWQ = new THREE.Quaternion(), _g = new THREE.Quaternion();
  function setRootQ(n, g, w) {
    const b = B[n] || bone(n);
    const parentQ = worldQ(b.parent, _q2);
    _q.copy(parentQ).invert().multiply(_g.copy(rootWQ).multiply(g));
    b.quaternion.slerp(_q, w);
    b.updateMatrixWorld(true);
  }
  function toBind(n, w) { const b = bone(n); if (!b || !bind[n]) return; b.quaternion.slerp(bind[n].local, w); b.updateMatrixWorld(true); }

  // Root-space orientation that points bone n's segment (mesh axis for arms) along d, from the bind pose.
  const _gq = new THREE.Quaternion();
  const goalToward = (n, d) => _gq.setFromUnitVectors(fromDir[n], d).multiply(bind[n].rq).clone();
  // Current root-space direction from bone a to bone b.
  const _pa = new THREE.Vector3(), _pb = new THREE.Vector3(), _ri = new THREE.Matrix4();
  function curDir(a, b) { _ri.copy(root.matrixWorld).invert(); worldP(bone(a), _pa).applyMatrix4(_ri); worldP(bone(b), _pb).applyMatrix4(_ri); return _pb.sub(_pa).normalize().clone(); }
  // Swing bone n (whose child is c) from where the clip has it to point along d (root space), keeping the clip's twist.
  function aimFromCurrent(n, c, d, w) {
    const cur = curDir(n, c), b = bone(n);
    const swingW = new THREE.Quaternion().setFromUnitVectors(cur, d);                   // root space
    const bw = worldQ(b, new THREE.Quaternion()), rq = rootWQ.clone().invert().multiply(bw);   // bone in root space
    const tgt = swingW.multiply(rq);                                                     // swung, root space
    setRootQ(n, tgt, w);
  }

  // WALK: the library walks carry the forearms out in front like a tray. Arms hang as in the stand and swing against the
  // legs (read from the clip's own thighs, so they stay in step at any speed): an arm goes forward with the opposite leg.
  function walk(w) {
    if (w <= 0.001) return;
    worldQ(root, rootWQ); dirty = true;
    for (const s of SIDES) {
      const sgn = s === 'l' ? 1 : -1, o = s === 'l' ? 'r' : 'l';
      const ang = (x) => { const t = curDir('thigh_' + x, 'calf_' + x); return Math.atan2(t.dot(fwd), t.dot(down)); };   // + = that leg forward
      // the difference between the legs (the clip leans both thighs a little forward): this arm forward when the OPPOSITE leg leads
      const swing = THREE.MathUtils.clamp((ang(o) - ang(s)) * 0.5, -0.5, 0.5);
      const hang = dir(sgn, armOut * 0.8, 0);
      const fixUp = hang.clone().multiplyScalar(Math.cos(swing)).addScaledVector(fwd, Math.sin(swing)).normalize();   // tilt toward forward by the swing
      const bend = 0.08 + Math.max(0, swing) * 0.5;                                     // a little more elbow going forward
      const lower = fixUp.clone().addScaledVector(fwd, bend).normalize();
      toBind('clavicle_' + s, w * 0.6);
      setRootQ('upperarm_' + s, goalToward('upperarm_' + s, fixUp), w);
      setRootQ('lowerarm_' + s, goalToward('lowerarm_' + s, lower), w);
      if (fromDir['hand_' + s]) setRootQ('hand_' + s, goalToward('hand_' + s, lower.clone().addScaledVector(fwd, 0.05).normalize()), w);
      for (const f of FINGERS) for (const k of ['01', '02', '03']) toBind(`${f}_${k}_${s}`, w * 0.7);
    }
  }

  // SIT: the library sit spreads the knees and angles the shins in. Thighs go parallel (knees over the hips, a touch apart),
  // shins straight down to flat feet. The clip keeps the hips, seat height, back and the hands on the lap.
  function sit(w) {
    if (w <= 0.001) return;
    worldQ(root, rootWQ); dirty = true;
    for (const s of SIDES) {
      const sgn = s === 'l' ? 1 : -1;
      const th = curDir('thigh_' + s, 'calf_' + s);
      const lat = th.dot(side), along = th.clone().addScaledVector(side, -lat);         // drop the sideways splay
      const d = along.addScaledVector(side, sgn * 0.04).normalize();
      aimFromCurrent('thigh_' + s, 'calf_' + s, d, w);
      aimFromCurrent('calf_' + s, 'foot_' + s, down.clone().addScaledVector(fwd, 0.06).addScaledVector(side, sgn * 0.02).normalize(), w);
      setRootQ('foot_' + s, bind['foot_' + s].rq, w);
      toBind('ball_' + s, w);
    }
    handsOnLap(w);
  }

  // Hands rest ON the thighs: the library's hands sit at the mannequin's slimmer legs and sink into a fuller one. The thigh's own
  // thickness along its length is measured once off the body's skin (none showing = left as it is); a hand or finger inside it
  // turns the forearm about the elbow just until it is clear.
  let thighR = null;
  const BINS = 8, CLEAR = 0.012;
  function measureThighs() {
    thighR = {};
    for (const s of SIDES) thighR[s] = null;
    root.traverse((o) => {
      if (!o.isSkinnedMesh || o.name !== 'body' || !o.geometry?.attributes?.skinIndex) return;
      const g = o.geometry, pa = g.attributes.position, si = g.attributes.skinIndex, sw = g.attributes.skinWeight, bones = o.skeleton.bones, inv = o.skeleton.boneInverses;
      for (const s of SIDES) {
        const b = bones.indexOf(B['thigh_' + s]), c = bones.indexOf(B['calf_' + s]); if (b < 0 || c < 0) continue;
        const a = new THREE.Vector3().setFromMatrixPosition(_m.copy(inv[b]).invert()), e = new THREE.Vector3().setFromMatrixPosition(_m.copy(inv[c]).invert());
        const ab = e.clone().sub(a), len2 = ab.lengthSq(), bins = Array.from({ length: BINS }, () => []), v = new THREE.Vector3();
        for (let i = 0; i < pa.count; i++) {
          let w = 0; for (let k = 0; k < 4; k++) if (si.getComponent(i, k) === b) w += sw.getComponent(i, k);
          if (w < 0.5) continue;
          v.fromBufferAttribute(pa, i).applyMatrix4(o.bindMatrix).sub(a); const t = v.dot(ab) / len2; if (t < 0 || t > 1.05) continue;
          bins[Math.min(BINS - 1, Math.floor(t * BINS))].push(v.addScaledVector(ab, -t).length());
        }
        const r = bins.map((x) => (x.length > 5 ? x.sort((p, q) => p - q)[Math.floor(x.length * 0.8)] : 0));
        if (r.some((x) => x)) { for (let i = BINS - 2; i >= 0; i--) if (!r[i]) r[i] = r[i + 1]; for (let i = 1; i < BINS; i++) if (!r[i]) r[i] = r[i - 1]; thighR[s] = r; }
      }
    });
  }
  function handsOnLap(w) {
    if (!thighR) measureThighs();
    const k = root.matrixWorld.getMaxScaleOnAxis();
    for (const s of SIDES) {
      const el = B['lowerarm_' + s]; if (!el) continue;
      const pts = ['hand_' + s, `middle_01_${s}`, `middle_02_${s}`, `middle_03_${s}`, `index_03_${s}`, `pinky_03_${s}`].map(bone).filter(Boolean);
      for (let pass = 0; pass < 2; pass++) {
        const E = worldP(el, new THREE.Vector3()); let best = 0, axis = null;
        for (const p of pts) {
          const P = worldP(p, new THREE.Vector3());
          for (const t of SIDES) {
            const R = thighR[t]; if (!R) continue;
            const a = worldP(B['thigh_' + t], new THREE.Vector3()), ab = worldP(B['calf_' + t], new THREE.Vector3()).sub(a), q = P.clone().sub(a).dot(ab) / ab.lengthSq();
            if (q < 0 || q > 1.1) continue;
            const off = P.clone().sub(a).addScaledVector(ab, -q), d = off.length(), need = (R[Math.min(BINS - 1, Math.floor(q * BINS))] + CLEAR) * k - d;
            if (need <= 0) continue;
            const upW = up.clone().applyQuaternion(rootWQ), arm2 = P.clone().sub(E), ang = Math.min(0.6, need / arm2.length());
            if (ang > best) { best = ang; axis = arm2.normalize().cross(upW).normalize(); }   // always lifted up off the leg, never pushed through it
          }
        }
        if (!axis || axis.lengthSq() < 0.5) break;
        _q.setFromAxisAngle(axis, best * w); worldQ(el, _q2); _q2.premultiply(_q); worldQ(el.parent, _q).invert(); el.quaternion.copy(_q.multiply(_q2)); el.updateMatrixWorld(true);
      }
    }
  }

  // legsW / armsW in 0..1: how much of the relaxed stand replaces the clip this frame.
  function apply(legsW, armsW = legsW) {
    if (legsW <= 0.001 && armsW <= 0.001) return;
    worldQ(root, rootWQ);
    if (legsW > 0.001) {
      // straighten the stance: half of the clip's forward lean goes too
      for (const n of ['spine_01', 'spine_02']) toBind(n, legsW * 0.5);
      for (const s of SIDES) {
        setRootQ('thigh_' + s, goal['thigh_' + s], legsW);
        setRootQ('calf_' + s, goal['calf_' + s], legsW);
        setRootQ('foot_' + s, bind['foot_' + s].rq, legsW);                           // feet flat, toes forward
        toBind('ball_' + s, legsW);
      }
      // straight legs are longer than bent ones: lift the pelvis so the feet stand on the floor where they did
      const rInv = _m.copy(root.matrixWorld).invert();
      const fy = Math.min(worldP(B.foot_l, new THREE.Vector3()).applyMatrix4(rInv).dot(up), worldP(B.foot_r, new THREE.Vector3()).applyMatrix4(rInv).dot(up));
      const dy = (footY - fy);
      if (Math.abs(dy) > 1e-5) {
        const p = B.pelvis, par = p.parent;
        const wp = worldP(p, new THREE.Vector3());
        const shift = up.clone().applyQuaternion(worldQ(root, new THREE.Quaternion())).multiplyScalar(dy * root.matrixWorld.getMaxScaleOnAxis());
        const lp = par.worldToLocal(wp.add(shift));
        p.position.copy(lp);
        p.updateMatrixWorld(true);
      }
    }
    if (armsW > 0.001) {
      for (const s of SIDES) {
        toBind('clavicle_' + s, armsW * 0.8);
        setRootQ('upperarm_' + s, goal['upperarm_' + s], armsW);
        setRootQ('lowerarm_' + s, goal['lowerarm_' + s], armsW);
        if (goal['hand_' + s]) setRootQ('hand_' + s, goal['hand_' + s], armsW);         // the hand mesh hangs along the forearm
        else toBind('hand_' + s, armsW);
        for (const f of FINGERS) for (const k of ['01', '02', '03']) toBind(`${f}_${k}_${s}`, armsW * 0.7);   // loose hand, not a fist
      }
    }
  }
  // Every bone apply() can touch, back to its rest rotation. Call BEFORE mixer.update(): a bone the playing clip
  // doesn't key (spine_01, ball_*, some fingers) would otherwise keep the stand's change after the stand fades out.
  const touched = Object.keys(bind).filter((n) => /^(spine_0[12]|thigh_|calf_|foot_|ball_[lr]$|clavicle_|upperarm_|lowerarm_|hand_|(index|middle|pinky|ring|thumb)_0[123]_)/.test(n));
  let dirty = false;
  let armRest = null;   // set below: puts the shoe lift back to zero so the stand measures the feet from the bare pose
  const _apply = apply;
  // ... but a bone the clip DOES key goes back to what the clip last gave it, not to rest: three's mixer only writes a bone whose
  // value changed, so on a held pose (a seated loop's legs) the rest rotation stayed and the legs hung straight down through the
  // floor. Call keep(mixer) right after mixer.update() to have the clip's own values remembered; without it, as before.
  const last = {}; let keyed = null; const clipBones = new Map(), lastHip = new THREE.Vector3(); let hipKept = false;
  const bonesOf = (clip) => { let k = clipBones.get(clip); if (!k) { k = new Set(clip.tracks.filter((t) => t.name.endsWith('.quaternion')).map((t) => t.name.slice(0, t.name.lastIndexOf('.')).split('/').pop())); clipBones.set(clip, k); } return k; };
  function keep(mixer) {
    keyed = new Set();
    for (let i = 0; i < (mixer._nActiveActions || 0); i++) { const a = mixer._actions[i]; if (a.enabled && a.getEffectiveWeight() > 0) for (const n of bonesOf(a.getClip())) keyed.add(n); }
    for (const n of touched) if (keyed.has(n)) (last[n] || (last[n] = new THREE.Quaternion())).copy(bone(n).quaternion);
    lastHip.copy(B.pelvis.position); hipKept = true;
  }
  function reset() {
    if (armRest) armRest(); if (!dirty) return;
    for (const n of touched) bone(n).quaternion.copy(keyed && keyed.has(n) && last[n] ? last[n] : bind[n].local);
    if (hipKept) B.pelvis.position.copy(lastHip);
    dirty = false;
  }
  function applyTracked(legsW, armsW = legsW) { if (legsW > 0.001 || armsW > 0.001) dirty = true; _apply(legsW, armsW); }
  // Shoes: the builder stood the BARE body on the floor and ignored the shoes, so heels and soles reach below it (A.R.A.'s
  // booties 22 cm, others ~16 cm) and sink through the floor. lift(w) raises the whole body by that much, w = 1 standing /
  // walking, 0 seated (a seat is a seat, shoes or not); the caller eases it across sitting down / getting up.
  let lowest = 0;
  for (const o of meshesOf(root)) { o.updateWorldMatrix(true, false); _m.multiplyMatrices(rootInv, o.matrixWorld); const pa = o.geometry.attributes.position;
    for (let i = 0; i < pa.count; i += 3) { const y = _v.fromBufferAttribute(pa, i).applyMatrix4(_m).dot(up); if (y < lowest) lowest = y; } }
  const shoeLift = lowest < -0.03 ? -lowest : 0;
  const arm = bone('root') && bone('root').parent, armY0 = arm ? arm.position.clone() : null;
  const liftDir = arm ? up.clone() : null;
  if (arm && shoeLift) armRest = () => arm.position.copy(armY0);
  function lift(w) {
    if (!arm || !shoeLift) return;
    // up (root space) into the armature's parent space, scaled to that space's units
    const par = arm.parent; par.updateWorldMatrix(true, false);
    const pInv = new THREE.Matrix4().copy(par.matrixWorld).invert().multiply(root.matrixWorld);
    const a = new THREE.Vector3(0, 0, 0).applyMatrix4(pInv), b = liftDir.clone().multiplyScalar(shoeLift * Math.max(0, Math.min(1, w))).applyMatrix4(pInv);
    arm.position.copy(armY0).add(b.sub(a));
  }
  return { apply: applyTracked, walk, sit, reset, keep, lift, shoeLift, fitted, armOutDeg: THREE.MathUtils.radToDeg(armOut), hipHalf, shoulderX };
}
