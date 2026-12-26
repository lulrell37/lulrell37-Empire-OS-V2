// Create-A-Empire SIM (owner, 2026-12-14, confirmed 2026-12-16): the data side of the in-game character creator. Pure, no three.js,
// so the save, the server's merge (server/cityGame.js mergeSims, kept in step by server/scripts/test-city-sims.js) and the tests
// all read the same rules.
//
// A sim is built ON one of the photo-built bodies (rigged.js CHAR_IDS: same 65-bone Quaternius rig, same bind pose, a full-detail
// and a light copy each), so it renders with exactly their up-close detail and distance level of detail. What he changes:
//   base    the body it starts from (its own shape, face and outfit)
//   face    whose face / skin texture it wears (any body: the MakeHuman base mesh shares one UV layout, so the bake fits)
//   body    proportions, as bone scales (uniform per bone, so nothing shears when the clips rotate the joints; only the head,
//           a leaf bone, takes width / length / depth) plus the whole figure's height and build
//   colours skin, eyes, brows, hair, every piece of clothing
//   hair    any body's hairstyle (or none)
//   layers  any garment from any body worn on top, each with its own colour and a "fit" push-out so it clears a bigger body
// Nothing here caps how many sims he makes or how many layers one wears; the numbers are clamped only to what the rig can show.
import { cleanWho } from './simWho.js';
import { cleanLook, blankLook } from './simLook.js';
export const BASES = {
  haven: { name: 'H.A.V.E.N.', sex: 'f' }, ara: { name: 'A.R.A.', sex: 'f' }, selene: { name: 'S.E.L.E.N.E.', sex: 'f' },
  muse1: { name: 'Jackie', sex: 'f' }, stephanie: { name: 'S.T.E.P.H.A.N.I.E.', sex: 'f' }, aisha: { name: 'A.I.S.H.A.', sex: 'f' },
  resident1: { name: 'Resident 1', sex: 'f' }, resident2: { name: 'Resident 2', sex: 'f' }, resident3: { name: 'Resident 3', sex: 'f' },
  resident4: { name: 'Resident 4', sex: 'f' },
  // Dion's family's photo bodies (2026-12-17): the first men (DeAndre a young adult, Dino a boy), so a man he creates is built
  // on a man's body, not a woman's or a child's. Same 65-bone rig and bind pose as the rest.
  elisa: { name: 'Joanne', sex: 'f' }, dina: { name: 'Dina', sex: 'f' }, deandre: { name: 'DeAndre', sex: 'm' }, dino: { name: 'Dino', sex: 'm', child: true },
  // people of the story with bodies of their own (tools/characters/characters.json): drawn like anyone, never offered in Create a Sim
  wm_alfred: { name: 'Alfred', sex: 'm', npc: true }, wm_bruce: { name: 'Bruce', sex: 'm', npc: true }, wm_selina: { name: 'Selina', sex: 'f', npc: true },
  wm_damian: { name: 'Damian', sex: 'm', child: true, npc: true }, wm_helena: { name: 'Helena', sex: 'f', npc: true }, wm_cass: { name: 'Cassandra', sex: 'f', npc: true },
  // the same seven in their suits (tools/characters/suit.py)
  wb_bruce: { name: 'Batman', sex: 'm', npc: true }, wb_selina: { name: 'Selina', sex: 'f', npc: true }, wb_helena: { name: 'Huntress', sex: 'f', npc: true }, wb_damian: { name: 'Robin', sex: 'm', child: true, npc: true },
  wb_cass: { name: 'Batgirl', sex: 'f', npc: true }, wb_kate: { name: 'Batwoman', sex: 'f', npc: true }, wb_dick: { name: 'Nightwing', sex: 'm', npc: true },
  // the people of the street (tools/characters/street_cast.py)
  st_marcus: { name: 'Marcus', sex: 'm', npc: true }, st_otis: { name: 'Otis', sex: 'm', npc: true }, st_ray: { name: 'Ray', sex: 'm', npc: true }, st_kenji: { name: 'Kenji', sex: 'm', npc: true }, st_luis: { name: 'Luis', sex: 'm', npc: true }, st_walter: { name: 'Walter', sex: 'm', npc: true }, st_darnell: { name: 'Darnell', sex: 'm', npc: true }, st_james: { name: 'James', sex: 'm', npc: true }, st_arjun: { name: 'Arjun', sex: 'm', npc: true }, st_cruz: { name: 'Cruz', sex: 'm', npc: true }, st_naomi: { name: 'Naomi', sex: 'f', npc: true }, st_mei: { name: 'Mei', sex: 'f', npc: true }, st_claire: { name: 'Claire', sex: 'f', npc: true }, st_gloria: { name: 'Gloria', sex: 'f', npc: true }, st_hannah: { name: 'Hannah', sex: 'f', npc: true }, st_imani: { name: 'Imani', sex: 'f', npc: true }, st_rosa: { name: 'Rosa', sex: 'f', npc: true },
  wm_dick: { name: 'Dick', sex: 'm', npc: true }, wm_kate: { name: 'Kate', sex: 'f', npc: true },
};
export const ANY_IDS = Object.keys(BASES), BASE_IDS = ANY_IDS.filter(k => !BASES[k].npc);

// [key, label, min, max, default, group] — bone sliders (lengths and overall size; live). Wide on purpose (J.A.R.V.I.S. for Mr.
// Burrus, 2026-12-17: "full slider range ... no caps like vanilla Sims"): the limits are only where the rig stops looking human.
export const BONE_SLIDERS = [
  ['height', 'Height', 0.7, 1.3, 1, 'body'], ['build', 'Build (slim ↔ heavy)', 0.7, 1.6, 1, 'body'],
  ['chest', 'Upper body size', 0.75, 1.35, 1, 'body'], ['hips', 'Pelvis size', 0.75, 1.45, 1, 'body'],
  ['arms', 'Arm length', 0.75, 1.3, 1, 'body'], ['hands', 'Hands', 0.75, 1.3, 1, 'body'],
  ['legs', 'Leg length', 0.75, 1.3, 1, 'body'], ['feet', 'Feet', 0.75, 1.3, 1, 'body'], ['neck', 'Neck length', 0.7, 1.4, 1, 'body'],
  ['head', 'Head size', 0.8, 1.3, 1, 'face'], ['headW', 'Head width', 0.8, 1.25, 1, 'face'],
  ['headL', 'Head length', 0.8, 1.25, 1, 'face'], ['headD', 'Head depth', 0.8, 1.25, 1, 'face'],
  ['torso', 'Torso length', 0.8, 1.25, 1, 'body'], ['fingers', 'Finger size', 0.75, 1.3, 1, 'body'],
];
// mesh sliders (simShape.js: the flesh itself, thickness and face structure; a change rebuilds the body), all 1 = as built
export const SHAPE_SLIDERS = [
  ['shoulderW', 'Shoulder width', 0.7, 1.45, 1, 'body'], ['bust', 'Bust / chest', 0.55, 2.3, 1, 'body'], ['waist', 'Waist', 0.55, 1.7, 1, 'body'],
  ['belly', 'Belly', 0.5, 2.4, 1, 'body'], ['hipW', 'Hip width', 0.7, 1.7, 1, 'body'], ['glutes', 'Glutes', 0.5, 2.4, 1, 'body'],
  ['gluteRound', 'Glute roundness', 0.3, 2.2, 1, 'body'],
  ['thighs', 'Thighs', 0.5, 2, 1, 'body'], ['calves', 'Calves', 0.55, 1.9, 1, 'body'], ['upperArms', 'Upper arms', 0.55, 2, 1, 'body'],
  ['forearms', 'Forearms', 0.6, 1.8, 1, 'body'], ['neckW', 'Neck thickness', 0.65, 1.7, 1, 'body'],
  ['jaw', 'Jaw width', 0.7, 1.45, 1, 'face'], ['chin', 'Chin length', 0.5, 1.8, 1, 'face'], ['chinFwd', 'Chin forward', 0.4, 1.9, 1, 'face'],
  ['cheeks', 'Cheeks', 0.6, 1.6, 1, 'face'], ['noseW', 'Nose width', 0.6, 1.7, 1, 'face'], ['noseLen', 'Nose length', 0.5, 1.9, 1, 'face'],
  ['noseSize', 'Nose size', 0.65, 1.6, 1, 'face'], ['lips', 'Lips', 0.5, 2.1, 1, 'face'], ['forehead', 'Forehead', 0.6, 1.6, 1, 'face'],
  ['eyeSize', 'Eye size', 0.75, 1.3, 1, 'face'], ['eyeGap', 'Eye spacing', 0.8, 1.25, 1, 'face'],
  // every other part (owner, 2026-12-18: "Every part of the body should have sliders and customizabiliy"); simShape.js partMove
  ['traps', 'Traps', 0.3, 2.2, 1, 'body'], ['delts', 'Shoulder caps', 0.7, 1.6, 1, 'body'], ['back', 'Back width', 0.75, 1.4, 1, 'body'],
  ['ribs', 'Ribcage', 0.8, 1.35, 1, 'body'], ['bustH', 'Bust height', 0.4, 1.6, 1, 'body'], ['bustGap', 'Bust spacing', 0.3, 1.7, 1, 'body'],
  ['flanks', 'Love handles', 0.4, 2, 1, 'body'], ['gluteH', 'Glute height', 0.4, 1.6, 1, 'body'], ['gluteW', 'Glute width', 0.5, 1.6, 1, 'body'],
  ['thighIn', 'Inner thighs', 0.4, 1.5, 1, 'body'], ['knees', 'Knees', 0.75, 1.45, 1, 'body'], ['ankles', 'Ankles', 0.75, 1.5, 1, 'body'], ['footW', 'Foot width', 0.8, 1.3, 1, 'body'],
  ['elbows', 'Elbows', 0.75, 1.45, 1, 'body'], ['wrists', 'Wrists', 0.75, 1.45, 1, 'body'], ['fingerW', 'Finger thickness', 0.75, 1.45, 1, 'body'],
  ['temples', 'Temple width', 0.4, 1.7, 1, 'face'], ['browH', 'Brow height', 0.2, 1.8, 1, 'face'], ['browTilt', 'Brow angle', 0, 2, 1, 'face'], ['browOut', 'Brow ridge', 0.2, 2, 1, 'face'],
  ['eyeOpen', 'Eye openness', 0.75, 1.3, 1, 'face'], ['eyeTilt', 'Eye tilt', 0, 2, 1, 'face'], ['eyeH', 'Eye height', 0.3, 1.7, 1, 'face'], ['eyeIn', 'Eye depth', 0.3, 1.7, 1, 'face'],
  ['bridge', 'Nose bridge', 0.2, 1.9, 1, 'face'], ['noseTip', 'Nose tip', 0.2, 1.8, 1, 'face'], ['nostrils', 'Nostrils', 0.7, 1.5, 1, 'face'],
  ['mouthW', 'Mouth width', 0.75, 1.35, 1, 'face'], ['mouthH', 'Mouth height', 0.3, 1.7, 1, 'face'], ['mouthUp', 'Mouth corners', 0, 2, 1, 'face'],
  ['lipUp', 'Upper lip', 0.4, 1.9, 1, 'face'], ['lipLow', 'Lower lip', 0.4, 1.9, 1, 'face'],
  ['cheekB', 'Cheekbones', 0.2, 2, 1, 'face'], ['cheekLow', 'Cheek fullness', 0.2, 2, 1, 'face'], ['jawAng', 'Jaw corners', 0.2, 2, 1, 'face'], ['chinW', 'Chin width', 0.7, 1.5, 1, 'face'],
  ['earSize', 'Ear size', 0.7, 1.4, 1, 'face'], ['earOut', 'Ears stick out', 0.4, 1.9, 1, 'face'],
  ['hairVol', 'Volume', 0.6, 1.8, 1, 'hair'], ['hairLen', 'Length', 0.6, 1.4, 1, 'hair'],
].map((s) => [...s, 'mesh']);
export const SLIDERS = [...BONE_SLIDERS, ...SHAPE_SLIDERS];
// how the screen groups them: one tap per part of the body
export const PARTS = {
  body: [['Overall', ['height', 'build', 'torso', 'chest', 'hips']], ['Neck & shoulders', ['neck', 'neckW', 'traps', 'shoulderW', 'delts']],
    ['Chest & back', ['bust', 'bustH', 'bustGap', 'ribs', 'back']], ['Waist', ['waist', 'belly', 'flanks']], ['Hips & glutes', ['hipW', 'glutes', 'gluteRound', 'gluteH', 'gluteW']],
    ['Legs', ['legs', 'thighs', 'thighIn', 'knees', 'calves', 'ankles']], ['Arms', ['arms', 'upperArms', 'elbows', 'forearms', 'wrists']], ['Hands & feet', ['hands', 'fingers', 'fingerW', 'feet', 'footW']]],
  face: [['Head', ['head', 'headW', 'headL', 'headD', 'temples']], ['Brows', ['browH', 'browTilt', 'browOut', 'forehead']], ['Eyes', ['eyeSize', 'eyeOpen', 'eyeGap', 'eyeTilt', 'eyeH', 'eyeIn']],
    ['Nose', ['noseSize', 'noseW', 'noseLen', 'bridge', 'noseTip', 'nostrils']], ['Cheeks', ['cheeks', 'cheekB', 'cheekLow']], ['Mouth', ['lips', 'lipUp', 'lipLow', 'mouthW', 'mouthH', 'mouthUp']],
    ['Jaw & chin', ['jaw', 'jawAng', 'chin', 'chinFwd', 'chinW']], ['Ears', ['earSize', 'earOut']]],
  hair: [['Shape', ['hairVol', 'hairLen']]],
};
// a child's body never takes the adult figure sliders (not on the screen, not from a save, not from a preset)
const ADULT_ONLY = new Set(['bust', 'bustH', 'bustGap', 'hipW', 'glutes', 'gluteRound', 'gluteH', 'gluteW', 'thighIn']);
export const allowed = (base, k) => !(BASES[base] && BASES[base].child && ADULT_ONLY.has(k));
export const SLIDER = Object.fromEntries(SLIDERS.map((s) => [s[0], s]));
export const BODY_PRESETS = {
  Average: {}, Slim: { build: 0.86, waist: 0.85, thighs: 0.85, upperArms: 0.85, legs: 1.03 },
  // owner, 2026-12-16 ("a botched BBL ... flat, but all the way out"): a rounded, lifted seat (simShape.js), hips that curve out
  // from a small waist, full but not ballooned thighs; tuned against his reference photo's proportions
  'Slim-thick': { waist: 0.76, belly: 0.85, hipW: 1.18, glutes: 1.5, gluteRound: 1.3, thighs: 1.15, calves: 1.05, bust: 1.15 },
  Athletic: { build: 1.02, shoulderW: 1.15, upperArms: 1.3, forearms: 1.2, thighs: 1.2, calves: 1.2, waist: 0.9, neckW: 1.15 },
  Curvy: { hipW: 1.22, glutes: 1.35, gluteRound: 1.15, bust: 1.35, thighs: 1.2, waist: 0.92 },
  Heavy: { build: 1.25, belly: 1.9, waist: 1.35, thighs: 1.35, upperArms: 1.35, neckW: 1.3, bust: 1.3 },
  Bodybuilder: { shoulderW: 1.35, upperArms: 1.8, forearms: 1.5, thighs: 1.6, calves: 1.5, neckW: 1.5, waist: 0.85, bust: 1.4 },
  Tall: { height: 1.15, legs: 1.1 }, Petite: { height: 0.85, build: 0.92, hands: 0.92, feet: 0.92 },
};
export const SKIN_TONES = ['#f6dcc7', '#ecc3a1', '#d9a57c', '#c68a62', '#a86c48', '#8a5a3a', '#6e4329', '#55321e', '#3e2416', '#2b1810'];
export const HAIR_COLORS = ['#0e0b09', '#2b1b10', '#4a2c18', '#6b4426', '#8c5a2b', '#b07a3e', '#d4a55a', '#e8cf9a', '#a33a22', '#8c8c8c', '#e8e8e8', '#5a2a7a', '#1f6feb', '#ff6fae'];
export const EYE_COLORS = ['#3b2414', '#5a3a1e', '#7a5a2a', '#4f6b2f', '#3d6f8f', '#6f8fa8', '#555555'];
export const CLOTH_COLORS = ['#05060a', '#ffffff', '#1c2233', '#2f3a2f', '#7a1f2b', '#c2255c', '#d4a017', '#1f6feb', '#0b7285', '#5f3dc4', '#8c8c8c', '#b8892b', '#e8d9c0', '#ff6fae'];

const HEX = /^#[0-9a-f]{6}$/i;
const MESH = /^[\w.\- ]{1,80}$/;
const clampN = (v, a, b, d) => { const n = Number(v); return Number.isFinite(n) ? Math.max(a, Math.min(b, n)) : d; };
const hex = (v) => (typeof v === 'string' && HEX.test(v.trim()) ? v.trim().toLowerCase() : null);
const text = (v, max) => String(v == null ? '' : v).replace(/[\u0000-\u001f<>]/g, '').trim().slice(0, max);
export const newId = () => 'sim-' + Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
export const FIT_MAX = 0.04; // metres a borrowed layer can be pushed out

export function blankSpec(base = 'resident1', name = '') {
  const b = ANY_IDS.includes(base) ? base : 'resident1';
  return normalizeSpec({ id: newId(), name: name || 'New Sim', base: b, face: b, hair: b, body: {}, colors: {}, clothes: {}, layers: [], created: Date.now(), edited: Date.now() });
}

// a new person from one of the two bases
export function blankPerson(sex = 'f', name = '') {
  return normalizeSpec({ id: newId(), name: name || 'New Sim', base: sex === 'm' ? 'deandre' : 'ara', look: blankLook(sex), who: { pronouns: sex === 'm' ? 'he' : 'she' }, shape: {}, created: Date.now(), edited: Date.now() });
}

// Anything that comes from the save (this browser, the server, another device) goes through here: unknown fields dropped,
// numbers clamped to what the rig can show, ids checked against the real bodies, colours must be #rrggbb, names plain text.
export function normalizeSpec(s) {
  if (!s || typeof s !== 'object' || Array.isArray(s)) return null;
  const id = text(s.id, 60);
  if (!/^sim-[\w-]{3,56}$/.test(id)) return null;
  const edited = Number(s.edited) || 0;
  if (s.deleted) return { id, deleted: true, edited };
  const base = ANY_IDS.includes(s.base) ? s.base : 'resident1';
  const face = ANY_IDS.includes(s.face) ? s.face : base;
  const hair = s.hair === 'none' || ANY_IDS.includes(s.hair) ? s.hair : base;
  const body = {};
  for (const [k, , a, b2, d] of SLIDERS) { if (!allowed(base, k)) continue; const v = clampN(s.body && s.body[k], a, b2, d); if (v !== d) body[k] = Math.round(v * 1000) / 1000; }
  const colors = {};
  for (const k of ['skin', 'eyes', 'brows', 'hair']) { const c = hex(s.colors && s.colors[k]); if (c) colors[k] = c; }
  const clothes = {};
  if (s.clothes && typeof s.clothes === 'object') for (const [m, v] of Object.entries(s.clothes)) {
    if (!MESH.test(m) || !v || typeof v !== 'object') continue;
    const o = {}; const c = hex(v.color); if (c) o.color = c; if (v.hidden && /glass|optical/i.test(m)) o.hidden = true;   // only glasses come off: other garments cover skin the builder removed
    if (Object.keys(o).length) clothes[m] = o;
  }
  const layers = [];
  if (Array.isArray(s.layers)) for (const l of s.layers) {
    if (!l || typeof l !== 'object' || !ANY_IDS.includes(l.from) || !MESH.test(String(l.mesh || ''))) continue;
    const o = { from: l.from, mesh: String(l.mesh) }; const c = hex(l.color); if (c) o.color = c;
    const fit = clampN(l.fit, 0, FIT_MAX, 0); if (fit) o.fit = Math.round(fit * 10000) / 10000;
    layers.push(o);
  }
  const out = { id, name: text(s.name, 40) || 'Sim', base, face, hair, body, colors, clothes, layers, created: Number(s.created) || edited || 0, edited };
  if (s.who && typeof s.who === 'object') out.who = cleanWho(s.who);      // name, age, voice, walk, personality, family (simWho.js)
  if (s.shape && typeof s.shape === 'object' && !Array.isArray(s.shape)) {   // the new sliders (shapeKit.js): each stops where the skin would fold, checked by the kit when it is worn
    const w = {}; let n = 0;
    for (const [k, v] of Object.entries(s.shape)) { const x = Number(v); if (/^[a-z][\w:/-]{0,59}$/.test(k) && Number.isFinite(x) && Math.abs(x) > 1e-3 && n++ < 900) w[k] = Math.round(Math.max(-20, Math.min(20, x)) * 1000) / 1000; }
    if (n) out.shape = w;
  }
  if (s.look) { const l = cleanLook(s.look); if (l) out.look = l; }          // one of the new people (human.js): built from the man's or the woman's base, not from a photo body
  const p = s.placed;
  if (p && typeof p === 'object' && Number.isFinite(Number(p.x)) && Number.isFinite(Number(p.z))) {
    out.placed = { x: Math.round(Number(p.x) * 100) / 100, z: Math.round(Number(p.z) * 100) / 100, yaw: clampN(p.yaw, -7, 7, 0), mode: ['city', 'office', 'home'].includes(p.mode) ? p.mode : 'city', home: p.home === 'dion' ? 'dion' : 'tarell' };
  }
  return out;
}

// Join two sims lists ({ id: spec }) from two saves: per sim the newest edit wins, a deleted sim stays deleted (a tombstone
// with its time) unless it was edited again after that, and a sim on only one side is kept. Never drops one.
export function mergeSims(a, b) {
  const A = a && typeof a === 'object' && !Array.isArray(a) ? a : {}, B = b && typeof b === 'object' && !Array.isArray(b) ? b : {};
  const out = {};
  for (const id of new Set([...Object.keys(A), ...Object.keys(B)])) {
    const p = normalizeSpec(A[id]), q = normalizeSpec(B[id]);
    if (!p && !q) continue;
    const win = !p ? q : !q ? p : (q.edited || 0) > (p.edited || 0) ? q : (q.edited || 0) < (p.edited || 0) ? p : q.deleted ? q : p;
    if (win.id === id) out[id] = win;
  }
  return out;
}

// What the 3D side does with a spec's sliders: bone -> uniform scale, worked out so each slider changes only its own part
// (a parent's scale is divided back out of its children). Head gets [w, l, d].
export function boneScales(spec) {
  const v = (k) => (spec && spec.body && Number.isFinite(spec.body[k]) ? spec.body[k] : SLIDER[k][4]);
  const chest = v('chest'), hips = v('hips'), arms = v('arms'), hands = v('hands'), legs = v('legs'), feet = v('feet'), neck = v('neck'), head = v('head'), T = v('torso'), fin = v('fingers');
  const out = {
    spine_03: chest, clavicle_l: 1 / chest, clavicle_r: 1 / chest, neck_01: neck / chest,
    pelvis: hips, spine_01: 1 / hips, thigh_l: legs / hips, thigh_r: legs / hips,
    foot_l: feet / legs, foot_r: feet / legs,
    upperarm_l: arms, upperarm_r: arms, hand_l: hands / arms, hand_r: hands / arms,
  };
  // a longer torso: both lower spine segments stretch along themselves, and everything above keeps its own size
  if (T !== 1) { out.spine_01 = [1 / hips, T / hips, 1 / hips]; out.spine_03 = [chest, chest / T, chest]; }
  if (fin !== 1) for (const n of ['index', 'middle', 'ring', 'pinky', 'thumb']) for (const s of ['l', 'r']) out[`${n}_01_${s}`] = fin;
  const h = head / neck;
  out.Head = [h * v('headW'), h * v('headL'), h * v('headD')];
  return out;
}
// The figure as a whole: [x, y, z] (height uniform, build widens and deepens).
export const figureScale = (spec) => { const v = (k) => (spec && spec.body && Number.isFinite(spec.body[k]) ? spec.body[k] : 1); const h = v('height'), b = v('build'); return [h * b, h, h * b]; };
