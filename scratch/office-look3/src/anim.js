// Acts: real animation clips for social actions and using things (owner, 2026-12-13: "I was pressing flirt, hug, kiss. They
// didn't do any of it. They were just standing there."). Every act is a clip from Quaternius's Universal Animation Library 1 +
// 2 (CC0, motion on the same 65-bone skeleton every photo-built body uses; pack-social-anims.mjs packs the ones listed here
// into assets/models/socialAnims.glb). Nothing here is posed by hand in code.
//
// Who plays them:
//  - the photo-built rigged people (personas, residents, Stephanie's copies): the clip runs on their own skeleton (rigged.js).
//  - the simple figures (Mr. Burrus, Dion, the laptop walkers, a crowd person stepped out of the crowd): the clip runs on an
//    invisible copy of the same skeleton and the figure's joints follow its bones (retargeted by direction: hips and spine,
//    upper and lower arm, upper and lower leg, head). The motion is the clip's, frame for frame.
//
// An act is set on a figure with play(fig, key, secs) and read by its setPose: fig.userData.act = {key, until, t}.
import * as THREE from 'three';

// key -> clip (the library's name), loop or once, and `upper` = a clip whose upper body is laid over `clip` (the hug: the
// arms of one clip over the other's standing legs). hold = once-clips that stay on their last frame (lying down, kneeling).
export const ACTS = {
  wave: { clip: 'Idle_Rail_Call' },
  talk: { clip: 'Idle_Talking_Loop', loop: true },
  listen: { clip: 'Idle_Loop', loop: true },
  laugh: { clip: 'Celebration' },
  cheer: { clip: 'Celebration' },
  nod: { clip: 'Yes' },
  no: { clip: 'Idle_No_Loop', loop: true },
  surprise: { clip: 'Surprise' },
  angry: { clip: 'Counter_Angry' },
  cry: { clip: 'Crying' },
  show: { clip: 'Counter_Show' },
  offer: { clip: 'Counter_Give' },
  foldarms: { clip: 'Idle_FoldArms_Loop', loop: true },
  phone: { clip: 'Idle_TalkingPhone_Loop', loop: true },
  hug: { clip: 'Idle_Loop', upper: 'Walk_Carry_Loop', loop: true },
  kiss: { clip: 'Idle_Loop', upper: 'Interact', hold: true },
  highfive: { clip: 'Idle_Rail_Call' },
  kneel: { clip: 'Fixing_Kneeling', hold: true },
  punch: { clip: 'Punch_Cross' },
  jab: { clip: 'Punch_Jab' },
  hook: { clip: 'Melee_Hook' },
  kick: { clip: 'Kick' },
  hit: { clip: 'Hit_Stomach' },
  knockback: { clip: 'Hit_Knockback', hold: true },
  tired: { clip: 'Idle_Tired_Loop', loop: true },
  lookaround: { clip: 'Idle_LookAround_Loop', loop: true },
  eat: { clip: 'Consume', loop: true },
  drink: { clip: 'Drink', loop: true },
  cook: { clip: 'Interact', loop: true },
  use: { clip: 'Interact', loop: true },
  scrub: { clip: 'Interact', loop: true },
  lie: { clip: 'IdleToLay', hold: true },
  getup: { clip: 'LayToIdle' },
  sitground: { clip: 'GroundSit_Idle_Loop', loop: true },
  nodsit: { clip: 'Sitting_Nodding_Loop', loop: true },
  sit: { clip: 'Sitting_Idle_Loop', loop: true },
  eatsit: { clip: 'Sitting_Idle_Loop', upper: 'Consume', loop: true },
  drinksit: { clip: 'Sitting_Idle_Loop', upper: 'Drink', loop: true },
  sittalk: { clip: 'Sitting_Talking_Loop', loop: true },
  dance: { clip: 'Dance_Loop', loop: true },
  // carrying a pan, a dish, a bag with both hands (kitchenScene.js holds it, the hands are brought onto it): walking and standing
  carry: { clip: 'Walk_Carry_Loop', loop: true },
  // in the water (swim.js): the stroke, and keeping his head up while he stays where he is
  swim: { clip: 'Swim_Fwd_Loop', loop: true },
  // Fort Empire (fortPlay.js): off the ground, hanging by his hands (the limbs are set on top), down low
  jumpair: { clip: 'Jump_Loop', loop: true },
  hang: { clip: 'Idle_Loop', loop: true },
  crouch: { clip: 'Idle_Loop', loop: true },
  crouch0: { clip: 'Idle_Loop', loop: true },
  tread: { clip: 'Swim_Idle_Loop', loop: true },
  holdout: { clip: 'Idle_Loop', upper: 'Walk_Carry_Loop', loop: true },
};
// every clip the acts need: the packer keeps these (test-social.mjs checks they are all in the pack or officeWorker.glb)
export const ACT_CLIPS = [...new Set(Object.values(ACTS).flatMap((a) => [a.clip, a.upper].filter(Boolean)))];
// bones the hug's / kiss's upper clip drives (spine_02 up, arms, hands, fingers, head)
export const UPPER = /^(spine_02|spine_03|neck_01|Head|clavicle|upperarm|lowerarm|hand|index|middle|pinky|ring|thumb)/;

let LIB = null;   // {clips, skeleton}
export function setLibrary(lib) { LIB = lib; }
export const library = () => LIB;
export function clipNamed(clips, name) { return clips && clips.find((c) => c.name === 'Armature|' + name || c.name === name) || null; }
// the upper-body-only copy of a clip (cached per clip)
const upperCache = new WeakMap();
const lowerCache = new WeakMap();
export function lowerOf(clip) { if (!clip) return null; let u = lowerCache.get(clip); if (!u) { u = new THREE.AnimationClip(clip.name + '#lower', clip.duration, clip.tracks.filter((t) => !UPPER.test(t.name.split('.')[0]))); lowerCache.set(clip, u); } return u; }
export function upperOf(clip) { if (!clip) return null; let u = upperCache.get(clip); if (!u) { u = new THREE.AnimationClip(clip.name + '#upper', clip.duration, clip.tracks.filter((t) => UPPER.test(t.name.split('.')[0]))); upperCache.set(clip, u); } return u; }

// ---- acts on a figure
export function play(fig, key, secs) {
  if (!fig || !ACTS[key]) return false;
  const now = (typeof performance !== 'undefined' ? performance.now() : Date.now()) / 1000;
  fig.userData.act = { key, until: now + (secs || 3), t: 0, n: (fig.userData.act ? fig.userData.act.n + 1 : 1) };
  return true;
}
export function stop(fig) { if (fig && fig.userData.act) { fig.userData.act = null; } }
export function current(fig) {
  const a = fig && fig.userData.act; if (!a) return null;
  const now = (typeof performance !== 'undefined' ? performance.now() : Date.now()) / 1000;
  if (now > a.until) { fig.userData.act = null; return null; } return a;
}
// a pose for setPose with the act laid in (whoever's update calls setPose keeps doing so; the act wins while it lasts)
const SEATED = { eat: 'eatsit', drink: 'drinksit', talk: 'sittalk' };   // done in the chair, never by standing up out of it
export function withAct(fig, p) { const a = current(fig); if (a && p.sit && SEATED[a.key]) return { ...p, talk: false, sitAct: SEATED[a.key], actN: a.n }; return a ? { ...p, moving: false, sit: false, talk: false, act: a.key, actN: a.n } : p; }

// ---- the retarget for the simple figures (people.js makeFigure)
const Y = new THREE.Vector3(0, 1, 0), NY = new THREE.Vector3(0, -1, 0);
const v1 = new THREE.Vector3(), v2 = new THREE.Vector3(), v3 = new THREE.Vector3(), q1 = new THREE.Quaternion(), q2 = new THREE.Quaternion(), m1 = new THREE.Matrix4();
export class Puppet {
  constructor(lib = LIB) {
    this.lib = lib; this.skel = lib.skeleton.clone(true); this.mixer = new THREE.AnimationMixer(this.skel); this.bones = {};
    this.skel.traverse((o) => { if (o.name) this.bones[o.name] = o; });
    this.key = null; this.n = 0;
    // the standing pelvis height the figure's hips height is measured against
    const idle = clipNamed(lib.clips, 'Idle_Loop'); if (idle) { const a = this.mixer.clipAction(idle); a.play(); this.mixer.update(0); }
    this.skel.updateMatrixWorld(true); this.rest = this._pos('pelvis', new THREE.Vector3()).y || 1; this.mixer.stopAllAction();
  }
  _pos(n, out) { const b = this.bones[n]; return b ? b.getWorldPosition(out) : out.set(0, 0, 0); }
  set(key, n) {
    if (this.key === key && this.n === n) return; this.key = key; this.n = n; const spec = ACTS[key]; this.mixer.stopAllAction();
    let base = clipNamed(this.lib.clips, spec.clip); if (spec.upper) base = lowerOf(base); if (base) { const a = this.mixer.clipAction(base); a.reset(); a.setLoop(spec.loop ? THREE.LoopRepeat : THREE.LoopOnce, spec.loop ? Infinity : 1); a.clampWhenFinished = true; a.play(); }
    if (spec.upper) { const u = upperOf(clipNamed(this.lib.clips, spec.upper)); if (u) { const a = this.mixer.clipAction(u); a.reset(); a.setLoop(spec.hold ? THREE.LoopOnce : THREE.LoopRepeat, spec.hold ? 1 : Infinity); a.clampWhenFinished = true; a.play(); } }
  }
  // drive the figure's joints (P from makeFigure) from the skeleton this frame
  apply(P, dt, hipsRest = .93) {
    this.mixer.update(dt); this.skel.updateMatrixWorld(true); const p = (n) => this._pos(n, new THREE.Vector3());
    const pel = p('pelvis'), neck = p('neck_01'), head = p('Head');
    // hips: up = pelvis -> neck, right = the right thigh -> the left thigh (+X is the body's left, forward = +Z)
    const up = v1.copy(neck).sub(pel).normalize(), side = v2.copy(p('thigh_l')).sub(p('thigh_r')).normalize();
    const fwd = v3.crossVectors(side, up).normalize(); side.crossVectors(up, fwd).normalize();
    m1.makeBasis(side, up, fwd); const hq = q1.setFromRotationMatrix(m1); P.hips.quaternion.copy(hq);
    const k = hipsRest / this.rest; P.hips.position.set(pel.x * k, pel.y * k, pel.z * k);
    const inv = hq.clone().invert();
    const limb = (L, a, b, c) => { const d1 = p(b).sub(p(a)).normalize().applyQuaternion(inv); L.top.quaternion.setFromUnitVectors(NY, d1);
      const tw = hq.clone().multiply(L.top.quaternion).invert(); const d2 = p(c).sub(p(b)).normalize().applyQuaternion(tw); L.knee.quaternion.setFromUnitVectors(NY, d2); };
    // the skeleton's _l side is +X; makeFigure's "R" limbs sit at +X
    limb(P.armR, 'upperarm_l', 'lowerarm_l', 'hand_l'); limb(P.armL, 'upperarm_r', 'lowerarm_r', 'hand_r');
    limb(P.legR, 'thigh_l', 'calf_l', 'foot_l'); limb(P.legL, 'thigh_r', 'calf_r', 'foot_r');
    const hd = head.clone().sub(neck).normalize().applyQuaternion(inv); P.head.quaternion.setFromUnitVectors(Y, hd);
  }
  // back to the figure's own rest (makeFigure's setPose only writes rotation.x, so the rest is cleared once)
  static reset(P) { for (const L of [P.armL, P.armR, P.legL, P.legR]) { L.top.quaternion.identity(); L.knee.quaternion.identity(); } P.hips.quaternion.identity(); P.hips.position.set(0, .93, 0); P.head.quaternion.identity(); }
}
