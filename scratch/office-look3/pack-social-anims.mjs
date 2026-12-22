// node pack-social-anims.mjs : the social and everyday-life animation clips (owner, 2026-12-13: "I was pressing flirt, hug,
// kiss. They didn't do any of it. They were just standing there."). Real motion-captured / hand-keyed clips from Quaternius's
// Universal Animation Library 1 + 2 full sets (CC0, the same 65-bone skeleton officeWorker.glb and every photo-built body use),
// taken from a public CC0 mirror pinned to one commit. Only the clips the game plays are kept, as an animation-only GLB (no
// mesh): ../../assets/models/socialAnims.glb. Written in officeWorker.glb's convention so rigged.js loads both the same way:
// clip names "Armature|<name>", position keys in 1/100 m (the libraries' full sets are in metres), no root-bone tracks, and a
// track whose keys never change is stored as one key.
import fs from 'fs';import path from 'path';

const SRC = 'https://raw.githubusercontent.com/tilakpatell/tilakverse-assets/85064399bbdacc0e8cc50807179490314bc4ff1c/quaternius/';
const FILES = { ual1: 'universal-animation-library/Unreal-Godot/UAL1.glb', ual2: 'universal-animation-library-2/Unreal-Godot/UAL2.glb' };
// [library, clip name in the library]. Keep in step with SOCIAL_CLIPS in src/rigged.js (test-social.mjs checks it).
export const PICK = [
  ['ual1', 'Celebration'], ['ual1', 'Crying'], ['ual1', 'Counter_Angry'], ['ual1', 'Counter_Give'], ['ual1', 'Counter_Show'],
  ['ual1', 'Drink'], ['ual1', 'Idle_LookAround_Loop'], ['ual1', 'Idle_Tired_Loop'], ['ual1', 'Sitting_Nodding_Loop'],
  ['ual1', 'Hit_Stomach'], ['ual1', 'Kick'], ['ual1', 'PunchKick_Enter'], ['ual1', 'Punch_Jab'], ['ual1', 'Punch_Cross'],
  ['ual1', 'GroundSit_Idle_Loop'], ['ual1', 'Idle_Rock'], ['ual1', 'Idle_Paper'],
  ['ual2', 'Yes'], ['ual2', 'Idle_No_Loop'], ['ual2', 'Surprise'], ['ual2', 'Idle_FoldArms_Loop'], ['ual2', 'Idle_TalkingPhone_Loop'],
  ['ual2', 'Idle_Rail_Call'], ['ual2', 'Idle_Rail_Loop'], ['ual2', 'Consume'], ['ual2', 'IdleToLay'], ['ual2', 'LayToIdle'],
  ['ual2', 'Melee_Hook'], ['ual2', 'Hit_Knockback'], ['ual2', 'Walk_Carry_Loop'], ['ual2', 'Chest_Open'], ['ual2', 'LiftAir_Idle_Loop'],
  ['ual2', 'Farm_Watering'], ['ual2', 'Mining_Loop'],
  ['ual1', 'Swim_Fwd_Loop'], ['ual1', 'Swim_Idle_Loop'],   // swimming (src/swim.js, 2026-12-22)
];
const OUT = path.join(path.dirname(new URL(import.meta.url).pathname), '../../assets/models/socialAnims.glb');
const CACHE = process.env.UAL_CACHE || '/tmp/ual';

export function readGlb(buf) {
  const len = buf.readUInt32LE(12); const json = JSON.parse(buf.slice(20, 20 + len).toString());
  const binLen = buf.readUInt32LE(20 + len); const bin = buf.slice(28 + len, 28 + len + binLen); return { json, bin };
}
function accData(g, i) {
  const a = g.json.accessors[i], bv = g.json.bufferViews[a.bufferView]; if (a.componentType !== 5126) throw new Error('only float accessors');
  const n = { SCALAR: 1, VEC3: 3, VEC4: 4 }[a.type]; const o = (bv.byteOffset || 0) + (a.byteOffset || 0);
  const stride = bv.byteStride || n * 4; const out = new Float32Array(a.count * n);
  for (let k = 0; k < a.count; k++) for (let c = 0; c < n; c++) out[k * n + c] = g.bin.readFloatLE(o + k * stride + c * 4);
  return { data: out, n, type: a.type };
}
export function pack(libs, pick = PICK) {
  const first = libs[pick[0][0]], skin = first.json.skins[0];
  const names = skin.joints.map((i) => first.json.nodes[i].name);
  // skeleton nodes only (names and rest TRS; the clips target them by name)
  const idx = new Map(skin.joints.map((j, k) => [j, k]));
  const nodes = skin.joints.map((j) => { const s = first.json.nodes[j]; const n = { name: s.name };
    for (const k of ['translation', 'rotation', 'scale']) if (s[k]) n[k] = s[k];
    const ch = (s.children || []).filter((c) => idx.has(c)).map((c) => idx.get(c)); if (ch.length) n.children = ch; return n; });
  const roots = nodes.map((_, k) => k).filter((k) => !nodes.some((n) => (n.children || []).includes(k)));
  const chunks = [], accessors = [], views = [], animations = []; let off = 0;
  const put = (f32, type, minmax) => { const b = Buffer.from(f32.buffer, f32.byteOffset, f32.byteLength); chunks.push(b); views.push({ buffer: 0, byteOffset: off, byteLength: b.length });
    off += b.length; const a = { bufferView: views.length - 1, componentType: 5126, count: f32.length / ({ SCALAR: 1, VEC3: 3, VEC4: 4 }[type]), type };
    if (minmax) { a.min = [Math.min(...f32)]; a.max = [Math.max(...f32)]; } accessors.push(a); return accessors.length - 1; };
  for (const [lib, name] of pick) {
    const g = libs[lib]; const a = g.json.animations.find((x) => x.name === name || x.name === 'Armature|' + name);
    if (!a) throw new Error(`clip ${name} not in ${lib}`);
    const anim = { name: 'Armature|' + name, channels: [], samplers: [] }; const inputs = new Map();
    for (const ch of a.channels) {
      const nm = g.json.nodes[ch.target.node].name; if (nm === 'root' || ch.target.path === 'scale' || !names.includes(nm)) continue;
      const s = a.samplers[ch.sampler]; const inp = accData(g, s.input).data; const out = accData(g, s.output);
      const vals = ch.target.path === 'translation' ? out.data.map((v) => v / 100) : out.data;
      // a track that never moves keeps one key
      let still = true; for (let k = out.n; k < vals.length && still; k++) if (Math.abs(vals[k] - vals[k % out.n]) > 1e-5) still = false;
      const keyT = still ? new Float32Array([inp[0]]) : inp, keyV = still ? vals.slice(0, out.n) : vals;
      const ik = still ? 'still' : s.input; let ia = inputs.get(ik); if (ia == null) { ia = put(keyT, 'SCALAR', true); inputs.set(ik, ia); }
      const oa = put(Float32Array.from(keyV), out.type);
      anim.samplers.push({ input: ia, output: oa, interpolation: s.interpolation || 'LINEAR' });
      anim.channels.push({ sampler: anim.samplers.length - 1, target: { node: names.indexOf(nm), path: ch.target.path } });
    }
    animations.push(anim);
  }
  const bin = Buffer.concat(chunks);
  const json = { asset: { version: '2.0', generator: 'empire pack-social-anims (Quaternius UAL1/UAL2, CC0)' }, scene: 0, scenes: [{ nodes: roots }], nodes, animations, accessors, bufferViews: views, buffers: [{ byteLength: bin.length }] };
  let js = Buffer.from(JSON.stringify(json)); js = Buffer.concat([js, Buffer.alloc((4 - js.length % 4) % 4, 0x20)]);
  const pb = Buffer.concat([bin, Buffer.alloc((4 - bin.length % 4) % 4)]);
  const head = Buffer.alloc(12); head.writeUInt32LE(0x46546c67, 0); head.writeUInt32LE(2, 4); head.writeUInt32LE(12 + 8 + js.length + 8 + pb.length, 8);
  const c1 = Buffer.alloc(8); c1.writeUInt32LE(js.length, 0); c1.writeUInt32LE(0x4e4f534a, 4);
  const c2 = Buffer.alloc(8); c2.writeUInt32LE(pb.length, 0); c2.writeUInt32LE(0x004e4942, 4);
  return Buffer.concat([head, c1, js, c2, pb]);
}

if (import.meta.url === 'file://' + process.argv[1]) {
  fs.mkdirSync(CACHE, { recursive: true }); const libs = {};
  for (const [k, f] of Object.entries(FILES)) { const p = path.join(CACHE, path.basename(f));
    if (!fs.existsSync(p)) { const r = await fetch(SRC + f); if (!r.ok) throw new Error(f + ' ' + r.status); fs.writeFileSync(p, Buffer.from(await r.arrayBuffer())); }
    libs[k] = readGlb(fs.readFileSync(p)); }
  const out = pack(libs); fs.writeFileSync(OUT, out); console.log(`wrote ${OUT} (${(out.length / 1e6).toFixed(2)} MB, ${PICK.length} clips)`);
}
