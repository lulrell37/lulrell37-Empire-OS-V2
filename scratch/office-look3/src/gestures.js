// Gestures: what a body does during a social action or a self action (owner, 2026-12-13: "I was pressing flirt, hug, kiss.
// They didn't do any of it. They were just standing there."). One description per gesture drives every kind of body:
//  - people.js procedural figures (Mr. Burrus, Dion, the personas without a photo body, Batman, the laptop walkers),
//  - rigged.js photo-built bodies (bones aimed after the clip and the relaxed stand),
//  - the instanced street crowd (whole-body lean / bob / sway only, they have no limbs).
// Pure maths on plain arrays (no three.js), so node tests can check it.
//
// Character space: +z forward, +y up, x = OUTWARD for the arm in question (each arm mirrors it to its own side).
// An arm is {u: upper-arm direction, l: forearm direction}. Body: lean (rad, + forward), head pitch (+ down) / roll (tilt) /
// yaw, bob (m up), sway (rad of yaw), kneel (0..1), clip (rigged clip to play under it: talk, dance, punch, hit, kneel, interact).

const S = Math.sin, C = Math.cos;
const HANG = { u: [0.12, -1, 0.02], l: [0.05, -1, 0.1] };
// arm poses
const A = {
  hugHigh: { u: [0.3, -0.05, 0.95], l: [-0.92, 0.05, 0.4] },
  hugLow: { u: [0.32, -0.35, 0.88], l: [-0.92, -0.12, 0.38] },
  highUp: { u: [0.18, 0.62, 0.76], l: [0.04, 1, 0.22] },
  fist: { u: [0.12, -0.25, 0.96], l: [-0.08, 0.08, 1] },
  hip: { u: [0.62, -0.74, -0.12], l: [-0.72, -0.32, 0.22] },
  up: { u: [0.32, 0.95, 0.02], l: [0.22, 1, 0.02] },
  point: { u: [0.08, 0.04, 1], l: [0.04, 0.06, 1] },
  shrug: { u: [0.3, -0.92, 0.12], l: [0.62, 0.12, 0.78] },
  face: { u: [0.16, -0.55, 0.62], l: [-0.32, 0.9, 0.22] },
  ear: { u: [0.26, -0.62, 0.38], l: [-0.12, 0.96, -0.12] },
  cross: { u: [0.1, -0.95, 0.24], l: [-0.95, 0.06, 0.3] },
  shoulder: { u: [0.22, 0.28, 0.92], l: [-0.42, 0.22, 0.85] },
  waist: { u: [0.3, -0.45, 0.8], l: [-0.9, -0.05, 0.4] },
  open: { u: [0.42, -0.72, 0.5], l: [0.35, -0.1, 0.94] },
  ring: { u: [0.1, -0.1, 1], l: [0.02, 0.3, 1] },
  stop: { u: [0.12, -0.15, 0.98], l: [0.02, 0.85, 0.5] },
  shove: { u: [0.14, -0.05, 1], l: [0.04, 0.1, 1] },
  chin: { u: [0.12, -0.8, 0.45], l: [-0.25, 0.92, 0.2] },
};
const mix = (a, b, k) => ({ u: a.u.map((v, i) => v + (b.u[i] - v) * k), l: a.l.map((v, i) => v + (b.l[i] - v) * k) });

// Each gesture: fn(t) -> pose; secs = how long it plays; close = how near the two stand (m) when it is a two-person move.
export const GESTURES = {
  wave: { secs: 2.4, f: (t) => ({ R: { u: [0.5, 0.85, 0.15], l: [0.1 + S(t * 9) * 0.55, 1, 0.12] }, headRoll: 0.06 }) },
  talk: { secs: 2.8, f: (t) => ({ clip: 'talk', R: mix(HANG, A.open, 0.35 + 0.3 * S(t * 3)), L: mix(HANG, A.open, 0.2 + 0.2 * S(t * 2.3 + 1)), headPitch: -0.04 + 0.05 * S(t * 4) }) },
  listen: { secs: 2.8, f: (t) => ({ headPitch: 0.06 + 0.07 * Math.max(0, S(t * 3.4)), headRoll: 0.05 }) },
  laugh: { secs: 2.6, f: (t) => ({ clip: 'talk', lean: -0.2 + 0.08 * S(t * 14), headPitch: -0.42, headRoll: 0.1 * S(t * 3), bob: 0.05 * Math.abs(S(t * 14)), R: mix(HANG, A.waist, 0.9), L: mix(HANG, A.waist, 0.9), sway: 0.08 * S(t * 5) }) },
  tellJoke: { secs: 2.6, f: (t) => ({ clip: 'talk', R: mix(A.open, A.shrug, 0.5 + 0.5 * S(t * 4)), L: mix(HANG, A.open, 0.4), headRoll: 0.08 * S(t * 3) }) },
  happy: { secs: 2.4, f: (t) => ({ bob: 0.05 * Math.abs(S(t * 7)), headRoll: 0.12, headPitch: -0.08, R: mix(HANG, A.face, 0.3), L: mix(HANG, A.face, 0.3) }) },
  blush: { secs: 2.4, f: (t) => ({ headPitch: 0.22, headRoll: 0.15, headYaw: 0.25 * S(t * 1.5), R: mix(HANG, A.face, 0.75), L: mix(HANG, A.face, 0.55), sway: 0.06 * S(t * 2) }) },
  compliment: { secs: 2.6, f: (t) => ({ clip: 'talk', R: A.open, L: mix(HANG, A.open, 0.6), lean: 0.06, headRoll: 0.06 * S(t * 2) }) },
  hug: { secs: 3.2, close: 0.42, f: (t) => ({ R: A.hugHigh, L: A.hugLow, lean: 0.12, headRoll: 0.25, headYaw: 0.2, sway: 0.07 * S(t * 2.2) }) },
  hugBack: { secs: 3.2, close: 0.42, f: (t) => ({ R: A.hugLow, L: A.hugHigh, lean: 0.12, headRoll: -0.25, headYaw: -0.2, sway: 0.07 * S(t * 2.2) }) },
  highFive: { secs: 2.2, close: 0.85, f: (t) => (t < 1 ? { R: A.highUp, lean: 0.05 } : { R: mix(A.highUp, A.up, Math.min(1, (t - 1) * 2)), L: mix(HANG, A.up, Math.min(1, (t - 1) * 2)), bob: 0.06 * Math.abs(S(t * 9)) }) },
  fistBump: { secs: 2, close: 0.8, f: (t) => ({ R: t < 1 ? A.fist : mix(A.fist, A.hip, Math.min(1, (t - 1) * 2)), lean: 0.06, headPitch: -0.06 }) },
  flirt: { secs: 3, f: (t) => ({ clip: 'talk', R: A.hip, L: mix(HANG, A.chin, 0.4), headRoll: 0.2, headPitch: 0.05, sway: 0.1 * S(t * 2.2), lean: 0.05 }) },
  flirtBack: { secs: 3, f: (t) => ({ R: mix(HANG, A.face, 0.6), L: A.hip, headRoll: -0.2, headPitch: 0.12, sway: 0.1 * S(t * 2.2 + 1) }) },
  cheekKiss: { secs: 2.6, close: 0.48, f: (t) => ({ R: A.waist, L: mix(HANG, A.waist, 0.6), lean: 0.22, headYaw: 0.35, headRoll: 0.2 }) },
  kiss: { secs: 3.2, close: 0.4, f: (t) => ({ R: A.shoulder, L: A.waist, lean: 0.16, headPitch: 0.1, headRoll: 0.3, sway: 0.04 * S(t * 1.6) }) },
  kissBack: { secs: 3.2, close: 0.4, f: (t) => ({ R: A.waist, L: A.shoulder, lean: 0.16, headPitch: -0.12, headRoll: -0.3, sway: 0.04 * S(t * 1.6) }) },
  slowDance: { secs: 5, close: 0.42, f: (t) => ({ R: A.shoulder, L: A.waist, sway: 0.3 * S(t * 1.4), bob: 0.02 * S(t * 2.8), headRoll: 0.18 }) },
  dance: { secs: 5, f: (t) => ({ clip: 'dance', R: { u: [0.4, 0.3 * S(t * 6), 0.6], l: [0, 1, 0.3] }, L: { u: [0.4, -0.3 * S(t * 6), 0.6], l: [0, 1, 0.3] }, bob: 0.07 * Math.abs(S(t * 6)), sway: 0.25 * S(t * 3) }) },
  // at a microphone: one hand on it, the other keeping time, weight going side to side
  sing: { secs: 60, f: (t) => ({ clip: 'talk', R: mix(HANG, A.chin, 0.92), L: mix(HANG, A.open, 0.45 + 0.4 * S(t * 1.1)), headPitch: -0.12 + 0.08 * S(t * 2.1), headRoll: 0.08 * S(t * 1.05), sway: 0.12 * S(t * 2.1), bob: 0.02 * Math.abs(S(t * 4.2)) }) },
  cheer: { secs: 2.4, f: (t) => ({ R: A.up, L: A.up, bob: 0.1 * Math.abs(S(t * 8)), headPitch: -0.2 }) },
  propose: { secs: 4.5, close: 0.9, f: (t) => ({ kneel: 1, clip: 'kneel', R: A.ring, L: mix(HANG, A.ring, 0.4), headPitch: -0.25 }) },
  surprised: { secs: 4.5, close: 0.9, f: (t) => ({ R: A.face, L: A.face, lean: -0.1, headPitch: -0.1, bob: t > 2.4 ? 0.06 * Math.abs(S(t * 8)) : 0 }) },
  ask: { secs: 2.6, f: (t) => ({ clip: 'talk', R: A.open, L: A.open, headRoll: 0.12, lean: 0.06 }) },
  think: { secs: 2.6, f: (t) => ({ R: A.chin, L: A.cross, headPitch: 0.1, headRoll: 0.12 }) },
  shrug: { secs: 2.2, f: (t) => ({ R: A.shrug, L: A.shrug, headRoll: 0.15, bob: 0.04 * Math.max(0, S(t * 5)) }) },
  reject: { secs: 2.6, f: (t) => ({ R: A.stop, L: A.cross, lean: -0.14, headYaw: 0.35, headPitch: -0.05 }) },
  sad: { secs: 2.8, f: (t) => ({ R: mix(HANG, A.cross, 0.2), L: mix(HANG, A.cross, 0.2), headPitch: 0.4, lean: 0.08 }) },
  argue: { secs: 3.2, f: (t) => ({ clip: 'talk', clipScale: 1.6, R: mix(A.point, A.shrug, 0.5 + 0.5 * S(t * 7)), L: A.hip, lean: 0.14, headPitch: -0.08 * S(t * 7) }) },
  angry: { secs: 3.2, f: (t) => ({ R: A.cross, L: A.cross, lean: -0.05, headPitch: -0.05, headYaw: 0.1 * S(t * 4) }) },
  insult: { secs: 2.6, f: (t) => ({ clip: 'talk', R: A.point, L: A.hip, lean: 0.1, headRoll: -0.1 }) },
  hurt: { secs: 2.6, f: (t) => ({ clip: t < 0.8 ? 'hitHead' : null, lean: -0.18, headPitch: 0.2, R: mix(HANG, A.face, 0.5), L: HANG }) },
  shove: { secs: 2.2, close: 0.75, f: (t) => ({ R: t < 0.7 ? A.shove : HANG, L: t < 0.7 ? A.shove : HANG, lean: t < 0.7 ? 0.2 : 0 }) },
  punch: { secs: 2.8, close: 0.8, f: (t) => ({ clip: 'punch', R: S(t * 8) > 0 ? A.shove : A.fist, L: S(t * 8) > 0 ? A.fist : A.shove, lean: 0.1 }) },
  hit: { secs: 2.8, close: 0.8, f: (t) => ({ clip: 'hit', lean: -0.2 * Math.abs(S(t * 8)), headPitch: -0.15, R: A.cross, L: A.cross }) },
  apologize: { secs: 2.8, f: (t) => ({ clip: 'talk', R: A.open, L: A.open, headPitch: 0.25, lean: 0.08 }) },
  forgive: { secs: 2.6, f: (t) => ({ headPitch: 0.1 * Math.max(0, S(t * 4)), R: mix(HANG, A.open, 0.5), headRoll: 0.08 }) },
  phone: { secs: 4, f: (t) => ({ R: A.ear, headRoll: 0.18, headPitch: 0.05, sway: 0.06 * S(t * 1.4) }) },
  stretch: { secs: 3, f: (t) => ({ R: A.up, L: A.up, lean: -0.12 * S(Math.min(1, t / 1.5) * Math.PI), headPitch: -0.3 }) },
  pushups: { secs: 4, f: (t) => ({ kneel: 1, clip: 'kneel', lean: 0.5, R: A.shove, L: A.shove, bob: -0.05 * Math.abs(S(t * 4)) }) },
  // the kitchen (kitchenScene.js / main.js cookJob; owner, 2026-12-21: "doing the animations like prepping depending on the food"):
  // eyes on the work, leaning over the counter. chop = the knife hand rocking down on the board while the other holds the food;
  // crack = both hands together over the pan; stir = one hand circling the spoon in the pan, the other on the handle;
  // plate = serving onto the plate with a spoon; wash = both hands scrubbing in the sink; season = a shaker over the pan.
  chop: { secs: 4, f: (t) => ({ lean: 0.18, headPitch: 0.42, R: { u: [0.12, -0.55, 0.82], l: [-0.32, -0.15 - 0.55 * Math.abs(S(t * 7.5)), 0.85] }, L: { u: [0.1, -0.62, 0.78], l: [0.42, -0.32, 0.86] } }) },
  crack: { secs: 3, f: (t) => ({ lean: 0.14, headPitch: 0.38, R: { u: [0.1, -0.5, 0.86], l: [-0.55, 0.05 + 0.25 * Math.max(0, S(t * 4)), 0.8] }, L: { u: [0.1, -0.5, 0.86], l: [-0.55, 0.05 + 0.25 * Math.max(0, S(t * 4)), 0.8] } }) },
  stir: { secs: 5, f: (t) => ({ lean: 0.1, headPitch: 0.34, R: { u: [0.14, -0.55, 0.8], l: [-0.3 + 0.22 * C(t * 4.2), -0.35, 0.85 + 0.2 * S(t * 4.2)] }, L: { u: [0.2, -0.65, 0.7], l: [-0.1, -0.3, 0.95] } }) },
  plate: { secs: 4, f: (t) => ({ lean: 0.14, headPitch: 0.4, R: { u: [0.1, -0.5, 0.85], l: [-0.35, -0.2 + 0.25 * Math.max(0, S(t * 3)), 0.9] }, L: { u: [0.14, -0.6, 0.76], l: [0.25, -0.3, 0.92] } }) },
  wash: { secs: 4, f: (t) => ({ lean: 0.16, headPitch: 0.4, R: { u: [0.1, -0.6, 0.78], l: [-0.4 + 0.12 * C(t * 6), -0.45, 0.8 + 0.1 * S(t * 6)] }, L: { u: [0.1, -0.6, 0.78], l: [-0.4 + 0.12 * C(t * 6 + 2), -0.45, 0.8 + 0.1 * S(t * 6 + 2)] } }) },
  season: { secs: 2.4, f: (t) => ({ lean: 0.06, headPitch: 0.3, R: { u: [0.2, -0.3, 0.9], l: [-0.2, 0.3 + 0.25 * S(t * 14), 0.9] }, L: { u: [0.2, -0.65, 0.7], l: [-0.1, -0.3, 0.95] } }) },
  // over a workbench with the hands busy (labScene.js puts the hands on the thing itself)
  bench: { secs: 4, f: (t) => ({ lean: 0.13, headPitch: 0.3 + 0.03 * S(t * 1.3), headYaw: 0.06 * S(t * 0.9) }) },
  meditate: { secs: 4, f: (t) => ({ kneel: 1, clip: 'kneel', R: A.waist, L: A.waist, headPitch: 0.2 }) },
};
export const gestureSecs = (k) => (GESTURES[k] && GESTURES[k].secs) || 0;
export const gestureClose = (k) => (GESTURES[k] && GESTURES[k].close) || 0;

// A running gesture is { kind, t0, secs }: start one on anything (a crowd person, a resident, the player state P, a persona).
export function startGesture(ent, kind, now = clock.t, secs) {
  if (!ent || !GESTURES[kind]) return null;
  ent.gesture = { kind, t0: now, secs: secs || GESTURES[kind].secs };
  return ent.gesture;
}
// The pose of a running gesture at `now` (null when there is none or it ended), with w = how much of it shows (fades in
// and out so it never snaps).
// the game's clock (main.js sets clock.t every frame), so every body reads gestures on the same time line
export const clock = { t: 0 };
export function gesturePose(g, now = clock.t) {
  if (!g || !GESTURES[g.kind]) return null;
  const t = now - g.t0; if (!(t >= 0) || t > g.secs) return null;
  const w = Math.min(1, t / 0.3, (g.secs - t) / 0.35);
  const p = GESTURES[g.kind].f(t);
  return { ...p, w: Math.max(0, w), kind: g.kind, t };
}
export const gestureLive = (ent, now = clock.t) => !!(ent && gesturePose(ent.gesture, now));

// Arm channel in a body's own space for one side (side = +1 for the arm at +x, -1 for the one at -x): returns unit
// vectors {u, l} or null when the pose leaves that arm alone. R is the +x arm, L the -x one.
export function armDirs(p, side) {
  const a = side > 0 ? p.R : p.L; if (!a) return null;
  const n = (v) => { const d = Math.hypot(v[0], v[1], v[2]) || 1; return [v[0] * side / d, v[1] / d, v[2] / d]; };
  return { u: n(a.u), l: n(a.l) };
}

// What each social action looks like (social.js keys): who does what on success and on a no.
// me = the one doing it (Mr. Burrus or Dion), them = the person, close = step in this near first.
export const SOCIAL_ANIM = {
  wave: { me: 'wave', them: 'wave', no: 'shrug' },
  chat: { me: 'talk', them: 'listen', no: 'shrug' },
  joke: { me: 'tellJoke', them: 'laugh', no: 'shrug' },
  compliment: { me: 'compliment', them: 'happy', no: 'shrug' },
  day: { me: 'ask', them: 'talk', no: 'shrug' },
  deep: { me: 'talk', them: 'think', no: 'shrug' },
  secret: { me: 'talk', them: 'surprised', no: 'reject' },
  advice: { me: 'ask', them: 'think', no: 'shrug' },
  highfive: { me: 'highFive', them: 'highFive', no: 'reject' },
  fistbump: { me: 'fistBump', them: 'fistBump', no: 'shrug' },
  hug: { me: 'hug', them: 'hugBack', no: 'reject' },
  dance: { me: 'dance', them: 'dance', no: 'shrug' },
  flirt: { me: 'flirt', them: 'flirtBack', no: 'reject' },
  looks: { me: 'compliment', them: 'blush', no: 'shrug' },
  cheek: { me: 'cheekKiss', them: 'blush', no: 'reject' },
  kiss: { me: 'kiss', them: 'kissBack', no: 'reject' },
  slowdance: { me: 'slowDance', them: 'slowDance', no: 'reject' },
  date: { me: 'ask', them: 'cheer', no: 'shrug' },
  partner: { me: 'ask', them: 'cheer', no: 'reject' },
  propose: { me: 'propose', them: 'surprised', no: 'sad' },
  tease: { me: 'tellJoke', them: 'angry', no: 'laugh' },
  insult: { me: 'insult', them: 'hurt', no: 'angry' },
  argue: { me: 'argue', them: 'argue', no: 'argue' },
  shove: { me: 'shove', them: 'hit', no: 'angry' },
  fight: { me: 'punch', them: 'hit', no: 'punch' },
  apologize: { me: 'apologize', them: 'forgive', no: 'angry' },
};
// What the other person plays (and how near they stand) for one social key and outcome.
export function socialAnim(key, ok) {
  const a = SOCIAL_ANIM[key] || SOCIAL_ANIM.chat;
  const me = a.me, them = ok ? a.them : a.no;
  // a two-person move only steps in when it is accepted (a refused hug doesn't walk into them)
  const close = ok ? Math.max(gestureClose(me), gestureClose(them)) : 0;
  return { me, them, close, secs: Math.max(gestureSecs(me), gestureSecs(them)) };
}
// Self actions (tap his own character): key, label, gesture, needs filled.
export const SELF_ACTS = [
  { key: 'phone', label: '📱 Check phone', g: 'phone', fx: { fun: 6 } },
  { key: 'dance', label: '💃 Dance', g: 'dance', fx: { fun: 15 }, moodlet: 'laugh' },
  { key: 'stretch', label: '🙆 Stretch', g: 'stretch', fx: { energy: 4 } },
  { key: 'think', label: '🤔 Think', g: 'think', fx: {} },
  { key: 'pushups', label: '💪 Push-ups', g: 'pushups', fx: { energy: -6, fun: 5 } },
  { key: 'meditate', label: '🧘 Meditate', g: 'meditate', fx: { energy: 6, fun: 4 } },
];
