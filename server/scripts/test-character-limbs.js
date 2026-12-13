// Worker #416: no distorted limbs. (1) officeCharacter.js never gives a bone a NON-uniform scale (it shears rotated children = bent forearms / hands);
// (2) every Sims-style character GLB: a vertex that mostly follows a hand bone follows it rigidly (no finger-bone weight), because the old
// build copied finger weights from the mannequin's FIST onto an open hand and the hands collapsed when the clips curled the fingers.
const fs = require('fs'), path = require('path');
const root = path.join(__dirname, '..', '..');
let fail = 0; const ok = (c, m) => { if (!c) { fail++; console.log('FAIL', m); } else console.log('ok  ', m); };
const src = fs.readFileSync(path.join(root, 'src/screens/command/officeCharacter.js'), 'utf8');
ok(!/LIMB_BONES\.forEach\([^)]*scale\.set\([^)]*limbX/.test(src), 'no non-uniform limb scale (set(limbX,1,limbZ)) in officeCharacter.js');
ok(/LIMB_BONES\.forEach\(n=>\{[^}]*setScalar\(us\)/.test(src), 'limb bones use a uniform scale');
ok(/isCharBody\(bodyModel\)\)\{const us/.test(src), 'photo-built char_* bodies get no limb scale at all');
// false-positive guard: the torso uniform scale must still be there (slim/heavy builds keep working)
ok(/TORSO_BONES\.forEach\(n=>\{[^}]*setScalar\(bs\.torso\)/.test(src), 'torso build scale untouched');
function glb(file) {
  const b = fs.readFileSync(file); const jl = b.readUInt32LE(12); const j = JSON.parse(b.slice(20, 20 + jl).toString());
  const bin = b.slice(20 + jl + 8); return { j, bin };
}
function acc(g, i) {
  const a = g.j.accessors[i], bv = g.j.bufferViews[a.bufferView]; const n = a.count, comp = { SCALAR: 1, VEC4: 4 }[a.type];
  const T = { 5121: [Uint8Array, 1], 5123: [Uint16Array, 2], 5126: [Float32Array, 4] }[a.componentType];
  const off = (bv.byteOffset || 0) + (a.byteOffset || 0), stride = bv.byteStride || comp * T[1];
  const out = new Array(n); const dv = new DataView(g.bin.buffer, g.bin.byteOffset + off, g.bin.length - off);
  for (let k = 0; k < n; k++) { const row = []; for (let c = 0; c < comp; c++) { const p = k * stride + c * T[1]; row.push(T[1] === 1 ? dv.getUint8(p) : T[1] === 2 ? dv.getUint16(p, true) : dv.getFloat32(p, true)); } out[k] = a.normalized ? row.map(x => x / (T[1] === 1 ? 255 : 65535)) : row; }
  return out;
}
const dir = process.env.CHAR_DIR || path.join(root, 'assets/models/characters');
for (const f of fs.readdirSync(dir).filter(x => x.endsWith('.glb')).sort()) {
  const g = glb(path.join(dir, f)); const skin = g.j.skins[0]; const names = skin.joints.map(i => g.j.nodes[i].name);
  const hand = names.map((n, i) => /^hand_[lr]$/.test(n) ? i : -1).filter(i => i >= 0);
  const fing = new Set(names.map((n, i) => /^(index|middle|ring|pinky|thumb)_/.test(n) ? i : -1).filter(i => i >= 0));
  let handVerts = 0, bad = 0;
  g.j.meshes.forEach(m => m.primitives.forEach(p => {
    if (p.attributes.JOINTS_0 === undefined) return; const J = acc(g, p.attributes.JOINTS_0), W = acc(g, p.attributes.WEIGHTS_0);
    for (let v = 0; v < J.length; v++) { let h = 0, fw = 0; for (let k = 0; k < 4; k++) { if (hand.includes(J[v][k])) h += W[v][k]; if (fing.has(J[v][k])) fw += W[v][k]; }
      if (h + fw > 0.5) { handVerts++; if (fw > 0.001) bad++; } }
  }));
  ok(handVerts > 100 && bad === 0, `${f}: ${handVerts} hand vertices, ${bad} with finger-bone weight`);
}
// privacy: the committed GLBs hold no photo-derived face texture (those stay in his Drive; tools/characters/build_faces.sh rebuilds them)
if (!process.env.CHAR_DIR) for (const f of fs.readdirSync(dir).filter(x => x.endsWith('.glb'))) ok(!fs.readFileSync(path.join(dir, f)).includes('skin_face'), `${f}: no baked photo face in the committed asset`);
// the python tools must at least parse
const { spawnSync } = require('child_process');
for (const py of ['fix_rig.py', 'bake_face.py', 'face_atlas.py']) { const r = spawnSync('python3', ['-c', `import ast,sys;ast.parse(open(sys.argv[1]).read())`, path.join(root, 'tools/characters', py)]); ok(r.status === 0, `${py} parses`); }
process.exit(fail ? 1 : 0);
