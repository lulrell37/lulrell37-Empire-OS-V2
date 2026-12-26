// Touch (owner, 2026-12-17: "when characters do things like hug, they actually get close and touch to hug, not air hug. That goes
// for everything with animation, grabbing things shouldn't look like it's floating"). The clips (anim.js ACTS) are made for one
// body alone, so two people hugging each played an arms-out loop half a metre apart. After the clips have posed both skeletons
// this frame, contact():
//  - brings the two bodies together until they really meet (chest to chest for a hug, face to face for a kiss), by moving the
//    one who stepped in (the caller moves its root by the returned offset), and
//  - bends each arm with two-bone IK (shoulder → elbow → hand) onto a point on the OTHER body, read from its bones this frame:
//    round the back for a hug, the waist and shoulder for a kiss or a slow dance, palm to palm for a high five.
// Bones are the UE-style names every body here uses (pelvis, spine_01-03, neck_01, Head, upperarm/lowerarm/hand _l/_r).
import * as THREE from 'three';

const V = () => new THREE.Vector3(), _a = V(), _b = V(), _c = V(), _t = V(), _q = new THREE.Quaternion(), _q2 = new THREE.Quaternion();
const wp = (o, v = V()) => o.getWorldPosition(v);
// the simple jointed figures (people.js makeFigure: hips → shoulder joint → elbow joint, no hand bone): markers stand in for the
// bones the touch needs, made once — a hand point at the forearm's end, chest and waist points on the hips. Its "R" limbs sit at +x,
// which the skeleton calls _l (anim.js), so the names line up with the rigged bodies'. No spine to bend: the lean is skipped.
function markersOf(fig) {
  const P = fig.userData.P; if (!P || !P.hips || !P.armR) return null; if (fig.userData.cmark) return fig.userData.cmark;
  const mk = (parent, x, y, z) => { const o = new THREE.Object3D(); o.position.set(x, y, z); parent.add(o); return o; };
  const B = { pelvis: P.hips, spine_01: mk(P.hips, 0, .16, .02), spine_03: mk(P.hips, 0, .46, .02), neck_01: mk(P.hips, 0, .64, 0), Head: P.head || mk(P.hips, 0, .8, 0),
    upperarm_l: P.armR.top, lowerarm_l: P.armR.knee, hand_l: mk(P.armR.knee, 0, -.33, 0),
    upperarm_r: P.armL.top, lowerarm_r: P.armL.knee, hand_r: mk(P.armL.knee, 0, -.33, 0), simple: true };
  return (fig.userData.cmark = B);
}
export function bonesOf(fig) {
  const r = fig && fig.userData.rigged, m = r && r.active; if (!m) return fig ? markersOf(fig) : null;
  if (!m.cbones) { const B = {}; for (const n of ['pelvis', 'spine_01', 'spine_02', 'spine_03', 'neck_01', 'Head', 'clavicle_l', 'clavicle_r', 'upperarm_l', 'lowerarm_l', 'hand_l', 'upperarm_r', 'lowerarm_r', 'hand_r']) B[n] = m.root.getObjectByName(n); m.cbones = B; }
  const B = m.cbones; return B.spine_03 && B.upperarm_l && B.hand_r ? B : null;
}
// rotate a bone by a WORLD-space rotation q (keeps its children attached), then refresh its matrices
// What we add is on top of the clip's pose for THIS frame only. three's mixer leaves a bone alone while its clip holds it still, so without undoing it
// first (unturn, before the mixer runs) every frame's lean was added to the last one's and a seated man's back slowly went right round.
export function unturn(m) {
  if (!m || !m.root) return; if (!m.allBones) { m.allBones = []; m.root.traverse(o => { if (o.isBone) m.allBones.push(o); }); }
  for (const b of m.allBones) if (b.userData.preTurn) { b.quaternion.copy(b.userData.preTurn); b.userData.preTurn = null; }
}
function turnWorld(b, q) {
  if (!b.userData.preTurn) b.userData.preTurn = b.quaternion.clone();
  b.parent.getWorldQuaternion(_q2); const pw = _q2.clone(), wq = b.getWorldQuaternion(new THREE.Quaternion());
  b.quaternion.copy(pw.invert().multiply(q.clone().multiply(wq))); b.updateMatrixWorld(true);
}
// two-bone IK: a = upper arm, b = forearm, c = hand; target and pole in world space; w blends from the clip's pose (0) to the reach (1)
export function ik2(a, b, c, target, pole, w = 1) {
  if (w <= 0) return; const qa0 = a.quaternion.clone(), qb0 = b.quaternion.clone();
  const A = wp(a, _a), B = wp(b, _b), C = wp(c, _c), lab = A.distanceTo(B), lbc = B.distanceTo(C);
  const T = _t.copy(target), at = T.clone().sub(A), dist = Math.min(Math.max(at.length(), Math.abs(lab - lbc) + 1e-3), (lab + lbc) * .999);
  // 1. the elbow: bend it until shoulder-to-hand is as long as shoulder-to-target
  const ba = A.clone().sub(B), bc = C.clone().sub(B), cur = ba.angleTo(bc), want = Math.acos(THREE.MathUtils.clamp((lab * lab + lbc * lbc - dist * dist) / (2 * lab * lbc), -1, 1));
  let axis = ba.clone().cross(bc); if (axis.lengthSq() < 1e-8) axis = ba.clone().cross(pole.clone().sub(B)); axis.normalize();
  turnWorld(b, _q.setFromAxisAngle(axis, want - cur));   // about ba×bc a positive turn opens the elbow (bc away from ba)
  // 2. the shoulder: swing the arm so the hand points at the target
  const C2 = wp(c, V()); turnWorld(a, _q.setFromUnitVectors(C2.sub(A).normalize(), at.clone().normalize()));
  // 3. twist the whole arm about shoulder-to-target so the elbow points at the pole (out and down, never into the other body)
  const n = at.clone().normalize(), B2 = wp(b, V()).sub(A), P2 = pole.clone().sub(A);
  B2.sub(n.clone().multiplyScalar(B2.dot(n))); P2.sub(n.clone().multiplyScalar(P2.dot(n)));
  if (B2.lengthSq() > 1e-8 && P2.lengthSq() > 1e-8) { let ang = B2.angleTo(P2); if (B2.clone().cross(P2).dot(n) < 0) ang = -ang; turnWorld(a, _q.setFromAxisAngle(n, ang)); }
  if (w < 1) { a.quaternion.slerpQuaternions(qa0, a.quaternion.clone(), w); b.quaternion.slerpQuaternions(qb0, b.quaternion.clone(), w); a.updateMatrixWorld(true); }
}
// the hand's palm onto the surface: turn it so its forward axis lies along `along` (rough, the fingers follow the curve)
function palm(hand, faceDir, w) { if (!hand || w <= 0 || !hand.isBone) return; const cur = V().set(0, 1, 0).applyQuaternion(hand.getWorldQuaternion(new THREE.Quaternion()));
  turnWorld(hand, new THREE.Quaternion().slerp(_q.setFromUnitVectors(cur.normalize(), faceDir.clone().normalize()), w * .6)); }
// a body's frame from its own bones: where it faces, its right, up
function frame(B) {
  const L = wp(B.upperarm_l, V()), R = wp(B.upperarm_r, V()), right = R.sub(L).setY(0).normalize(), up = V().set(0, 1, 0), fwd = V().crossVectors(up, right).normalize();   // up × right = the way the body faces
  return { right, up, fwd };
}
// lean the upper body toward the other (radians), round the body's own right axis
function lean(B, F, ang) { if (!ang || B.simple || !B.spine_02) return; const ax = F.right.clone(); turnWorld(B.spine_02, _q.setFromAxisAngle(ax, ang * .55)); turnWorld(B.spine_03, _q.setFromAxisAngle(ax, ang * .45)); }

// One frame of touch between me and them. kind: 'hug' | 'kiss' | 'dance' | 'highfive' | 'hold' (holding hands).
// Returns the offset (world x, z) to move MY root by so we meet; the caller moves me (and only me).
export function contact(meFig, themFig, kind, w = 1, maxStep = null) {
  const A = bonesOf(meFig), Bb = bonesOf(themFig); if (!A || !Bb || w <= 0) return null;
  meFig.updateMatrixWorld(true); themFig.updateMatrixWorld(true);
  const FA = frame(A), FB = frame(Bb), up = FA.up;
  // how far apart, measured on the chest (spine_03) or the head: the gap the move wants, minus the gap there is now
  const want = { hug: .27, kiss: .2, dance: .3, highfive: .78, hold: .5 }[kind] || .3;
  const key = kind === 'kiss' ? 'Head' : 'spine_03', pa = wp(A[key], V()), pb = wp(Bb[key], V()), d = V().subVectors(pb, pa).setY(0), now = d.length();
  const move = now > 1e-3 ? d.normalize().multiplyScalar((now - want) * w) : V();
  if (maxStep != null && move.length() > maxStep) move.setLength(maxStep);   // step in, never snap
  if (kind === 'hug' || kind === 'kiss' || kind === 'dance') lean(A, FA, (kind === 'kiss' ? .12 : .07) * w);
  // my right is on their left, so each hand goes to the other body's matching side (measured from MY right)
  const R = FA.right, back = FB.fwd.clone().multiplyScalar(-1);
  const at = (bone, side, out, y = 0) => wp(Bb[bone], V()).addScaledVector(R, side).addScaledVector(back, out).addScaledVector(up, y);
  // a hand's target is on their body as it is; my root moves by `move` after this, carrying my hands with it, so I reach for the
  // target minus that move
  const shift = (v) => v.sub(move);
  const reach = (s, T, poleOut, poleDown) => { const sh = wp(A['upperarm_' + s], V()); const pole = sh.clone().addScaledVector(R, (s === 'r' ? 1 : -1) * poleOut).addScaledVector(up, -poleDown).addScaledVector(FA.fwd, -.15);
    const TT = shift(T); ik2(A['upperarm_' + s], A['lowerarm_' + s], A['hand_' + s], TT, pole, w); };
  if (kind === 'hug') {   // right arm over the shoulder blade, left round the small of the back, palms on the back
    reach('r', at('spine_03', .1, .11, .04), .5, .2); reach('l', at('spine_01', -.11, .12, .02), .5, .35);
    palm(A.hand_r, FB.fwd, w); palm(A.hand_l, FB.fwd, w);
  } else if (kind === 'kiss' || kind === 'dance') {   // a hand on their waist, the other on their shoulder / upper arm
    // their arm on my left side: the one whose shoulder lies furthest along -R; my hand rests on its upper part, on the outside
    const side = wp(Bb.upperarm_l, V()).dot(R) < wp(Bb.upperarm_r, V()).dot(R) ? 'l' : 'r';
    const up0 = wp(Bb['upperarm_' + side], V()), el = wp(Bb['lowerarm_' + side], V()), onArm = up0.lerp(el, .3).addScaledVector(R, -.07);
    reach('r', at('spine_01', .16, -.02, .02), .45, .4); reach('l', shift(onArm), .45, .3);
  } else if (kind === 'highfive') {   // right palms meet above and between us
    const mid = wp(A.Head, V()).add(wp(Bb.Head, V())).multiplyScalar(.5).addScaledVector(up, .28);
    reach('r', shift(mid.clone().addScaledVector(R, .05)), .4, -.3);
  } else if (kind === 'hold') {   // holding hands: my right in their left, down at our sides
    const T = wp(Bb.hand_l, V()); reach('r', shift(T), .2, .6);
  }
  return { x: move.x, z: move.z };
}
// which acts are a touch, and of what kind (social.js / gestures acts by key)
export const TOUCH = { hug: 'hug', kiss: 'kiss', slowDance: 'dance', dance2: 'dance', highfive: 'highfive', holdHands: 'hold' };

// one hand onto a thing (a fridge handle, a counter, a sink): target in world space, side 'r' or 'l', elbow out and down
export function reachTo(fig, target, w = 1, side = 'r') {
  const A = bonesOf(fig); if (!A || w <= 0) return false; fig.updateMatrixWorld(true);
  const F = frame(A), sh = wp(A['upperarm_' + side], V()), sgn = side === 'r' ? 1 : -1;
  // never reach further than the arm (no stretch): beyond it the hand stops at full reach, so the body must be close
  const pole = sh.clone().addScaledVector(F.right, sgn * .45).addScaledVector(F.up, -.5);
  ik2(A['upperarm_' + side], A['lowerarm_' + side], A['hand_' + side], target, pole, w);
  palm(A['hand_' + side], F.fwd, w); return true;
}

// a hand closed round a shaft: `at` = the middle of the fist, `dir` = down the shaft (the forefinger's side), `face` = the way the RIGHT palm looks (the left
// looks back at it, as on a golf club). The shaft lies slantwise across the fingers, the wrist goes where that fist needs it, the fingers close about it.
export function gripHand(fig,at,dir,face,side='r'){const A=bonesOf(fig);if(!A||A.simple)return reachTo(fig,at,1,side);const m=fig.userData.rigged.active,F=m.fing||(m.fing={}),B=F[side]||(F[side]=['index','middle','ring','pinky'].map(n=>[1,2,3].map(i=>m.root.getObjectByName(`${n}_0${i}_${side}`))).concat([[2,3].map(i=>m.root.getObjectByName('thumb_0'+i+'_'+side))]));
  const h=A['hand_'+side],d=dir.clone().normalize(),z=face.clone().addScaledVector(d,-face.dot(d)).normalize(),sg=side==='r'?1:-1,o=V().crossVectors(z,d),palmN=z.clone().multiplyScalar(sg);
  const along=d.clone().multiplyScalar(.72).addScaledVector(o,.69).normalize(),k=d.clone().multiplyScalar(.69).addScaledVector(o,-.72).normalize();   // wrist to knuckles; little finger to forefinger
  const wrist=at.clone().addScaledVector(along,-.088).addScaledVector(palmN,-.034);fig.updateMatrixWorld(true);const Fr=frame(A),sh=wp(A['upperarm_'+side],V()),pole=sh.clone().addScaledVector(Fr.right,sg*.3).addScaledVector(Fr.up,-.6);ik2(A['upperarm_'+side],A['lowerarm_'+side],h,wrist,pole,1);h.updateWorldMatrix(true,false);const slip=wp(h,V()).sub(wrist);   // how far short of the place the arm stopped: what he holds moves with the hand
  if(!B[0][0]||!B[3][0])return slip;for(const f of B)for(const b of f)if(b){if(!b.userData.rest)b.userData.rest=b.quaternion.clone();b.quaternion.copy(b.userData.rest);}h.updateMatrixWorld(true);   // from the open hand every frame, never on top of the last one
  const basis=(k,y)=>{const Y=y.clone().normalize(),K=k.clone().addScaledVector(Y,-k.dot(Y)).normalize();return new THREE.Matrix4().makeBasis(K,Y,V().crossVectors(K,Y));};
  const ix=wp(B[0][0],V()),pk=wp(B[3][0],V()),hp=wp(h,V()),now=basis(ix.clone().sub(pk),ix.clone().add(pk).multiplyScalar(.5).sub(hp));
  turnWorld(h,new THREE.Quaternion().setFromRotationMatrix(basis(k,along).multiply(now.invert())));
  const curl=(b,a)=>b&&turnWorld(b,new THREE.Quaternion().setFromAxisAngle(k,a*sg));for(let i=0;i<4;i++){curl(B[i][0],.75);curl(B[i][1],1.15);curl(B[i][2],.6);}return slip;}

// a hand laid flat under or on a thing (a book, a tray): `at` = the middle of the palm, `along` = wrist to knuckles, `out` = the way the palm looks, curl = how far the fingers bend
export function layHand(fig,at,along,out,side='r',curl=.25){const A=bonesOf(fig);if(!A||A.simple)return reachTo(fig,at,1,side);const m=fig.userData.rigged.active,F=m.fing||(m.fing={}),B=F[side]||(F[side]=['index','middle','ring','pinky'].map(n=>[1,2,3].map(i=>m.root.getObjectByName(`${n}_0${i}_${side}`))).concat([[2,3].map(i=>m.root.getObjectByName('thumb_0'+i+'_'+side))]));
  const h=A['hand_'+side],sg=side==='r'?1:-1,Y=along.clone().normalize(),N=out.clone().addScaledVector(Y,-out.dot(Y)).normalize(),K=V().crossVectors(Y,N).multiplyScalar(sg);
  const wrist=at.clone().addScaledVector(Y,-.085).addScaledVector(N,-.022);fig.updateMatrixWorld(true);const Fr=frame(A),sh=wp(A['upperarm_'+side],V()),pole=sh.clone().addScaledVector(Fr.right,sg*.22).addScaledVector(Fr.up,-.7);ik2(A['upperarm_'+side],A['lowerarm_'+side],h,wrist,pole,1);h.updateWorldMatrix(true,false);if(!B[0][0]||!B[3][0])return;
  for(const f of B)for(const b of f)if(b){if(!b.userData.rest)b.userData.rest=b.quaternion.clone();b.quaternion.copy(b.userData.rest);}h.updateMatrixWorld(true);
  const basis=(k,y)=>{const Y=y.clone().normalize(),K=k.clone().addScaledVector(Y,-k.dot(Y)).normalize();return new THREE.Matrix4().makeBasis(K,Y,V().crossVectors(K,Y));},ix=wp(B[0][0],V()),pk=wp(B[3][0],V()),hp=wp(h,V()),now=basis(ix.clone().sub(pk),ix.clone().add(pk).multiplyScalar(.5).sub(hp));
  turnWorld(h,new THREE.Quaternion().setFromRotationMatrix(basis(K,Y).multiply(now.invert())));for(let i=0;i<4;i++)for(const [j,a] of [[0,.8],[1,1],[2,.6]])B[i][j]&&turnWorld(B[i][j],new THREE.Quaternion().setFromAxisAngle(K,a*curl*sg));}

// let go: the fingers back as they were
export function openHands(fig){const A=bonesOf(fig),F=A&&!A.simple&&fig.userData.rigged.active.fing;if(F)for(const k in F)for(const f of F[k])for(const b of f)if(b&&b.userData.rest)b.quaternion.copy(b.userData.rest);}

// lean and turn him from the waist on top of whatever he is posed in, his head kept toward what he is watching (golfPlay.js). Radians, about world axes:
// lean = forward over his feet, turn = to his left
export function bodyTurn(fig,lean,turn,head=0){const A=bonesOf(fig);if(!A||A.simple)return false;fig.updateMatrixWorld(true);const y=fig.rotation.y,right=new THREE.Vector3(Math.cos(y),0,-Math.sin(y)),up=new THREE.Vector3(0,1,0);
  const spin=(b,axis,a)=>{if(b&&a&&b.parent)turnWorld(b,new THREE.Quaternion().setFromAxisAngle(axis,a));};
  spin(A.spine_01,right,lean*.6);spin(A.spine_02||A.spine_01,right,lean*.4);spin(A.spine_01,up,turn*.4);spin(A.spine_03,up,turn*.6);spin(A.neck_01||A.Head,up,-turn*.85);spin(A.neck_01||A.Head,right,head);return true;}

// a leg to a place (lakePlay.js: his feet on the boards of a boat), and where his hips are
export function legOn(fig,side,target,pole){const m=fig.userData.rigged&&fig.userData.rigged.active;if(!m)return false;const L=m.legb||(m.legb={}),B=L[side]||(L[side]=['thigh_','calf_','foot_'].map(n=>m.root.getObjectByName(n+side)));if(!B[0]||!B[2])return false;const q=B[2].getWorldQuaternion(new THREE.Quaternion());ik2(B[0],B[1],B[2],target,pole,1);
  B[2].quaternion.copy(B[2].parent.getWorldQuaternion(new THREE.Quaternion()).invert().multiply(q));B[2].updateMatrixWorld(true);return true;}
// a foot set flat along the way he faces, as it stood when the body was made, tipped by a (toes up is +)
export function footFlat(fig,side,yaw,a=0){const m=fig.userData.rigged&&fig.userData.rigged.active;if(!m)return false;const K=m.ftb||(m.ftb={});let F=K[side];if(!F){let s=null;m.root.traverse(o=>{if(!s&&o.isSkinnedMesh&&o.skeleton.bones.some(b=>b.name==='foot_'+side))s=o;});if(!s)return false;const i=s.skeleton.bones.findIndex(b=>b.name==='foot_'+side);
  F=K[side]={b:s.skeleton.bones[i],q:new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().extractRotation((s.skeleton.tInverses||s.skeleton.boneInverses)[i].clone().invert()))};}
  const w=new THREE.Quaternion().setFromEuler(new THREE.Euler(-a,yaw,0,'YXZ')).multiply(F.q);F.b.quaternion.copy(F.b.parent.getWorldQuaternion(new THREE.Quaternion()).invert().multiply(w));F.b.updateMatrixWorld(true);return true;}
export function hipsOf(fig){const A=bonesOf(fig);if(!A||A.simple||!A.pelvis)return null;fig.updateMatrixWorld(true);return A.pelvis.getWorldPosition(new THREE.Vector3());}

// for the tests and the picture: where each hand is and the gap between the chests (world metres)
export function touchReport(a, b) {
  const A = bonesOf(a), B = bonesOf(b); if (!A || !B) return null; a.updateMatrixWorld(true); b.updateMatrixWorld(true);
  const ca = wp(A.spine_03, V()), cb = wp(B.spine_03, V()), hr = wp(A.hand_r, V()), hl = wp(A.hand_l, V());
  // a hand touches them when it's within 12 cm of their torso line (pelvis → neck), measured as a capsule of radius ~0.16
  const seg = (p) => { const p0 = wp(B.pelvis, V()), p1 = wp(B.neck_01 || B.Head, V()), d = p1.clone().sub(p0), t = THREE.MathUtils.clamp(p.clone().sub(p0).dot(d) / d.lengthSq(), 0, 1); return p0.add(d.multiplyScalar(t)).distanceTo(p) - .16; };
  // …or on one of their upper arms (shoulder → elbow, radius ~0.06): a hand on the shoulder or arm counts as touching too
  const arm = (p, s2) => { const p0 = wp(B['upperarm_' + s2], V()), p1 = wp(B['lowerarm_' + s2], V()), d = p1.clone().sub(p0), t = THREE.MathUtils.clamp(p.clone().sub(p0).dot(d) / d.lengthSq(), 0, 1); return p0.add(d.multiplyScalar(t)).distanceTo(p) - .06; };
  const on = (p) => Math.min(seg(p), arm(p, 'l'), arm(p, 'r'));
  return { chest: Math.hypot(ca.x - cb.x, ca.z - cb.z), handR: on(hr), handL: on(hl), palms: hr.distanceTo(wp(B.hand_r, V())) };
}
