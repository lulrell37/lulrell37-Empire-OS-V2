// Give one photo character another's shoes (all bodies share the 65-bone skeleton, same joint order), owner 2026-12-12:
// "give selene heels to match her dress". MakeHuman heels have no foot inside: the builder deletes the foot skin and the
// shoe sits under the ankle. So this hides the target's own feet (body triangles whose vertices the foot / ball bones drive)
// and adds the shoe, moved so its collar sits around the target's ankle, in a new colour.
//   node tools/characters/transplant_shoes.js <from.glb> <to.glb> <shoe mesh name> --dx 0.0155 --dy 0.074 --dz -0.015
//        [--color r g b] [--rough 0.3] [--metal 0.1]
// dx moves each shoe toward the middle (mirrored for the right foot); dy up; dz forward; --fit 0.85 narrows each shoe
// (x and z, about its own centre) so a collar made for a wider ankle closes around this one. Edits <to.glb> in place.
const fs = require('fs');
const args = process.argv.slice(2);
const [fromF, toF, meshName] = args;
const opt = (k, d) => { const i = args.indexOf('--' + k); return i < 0 ? d : Number(args[i + 1]); };
const optN = (k, n) => { const i = args.indexOf('--' + k); return i < 0 ? null : args.slice(i + 1, i + 1 + n).map(Number); };
if (!fromF || !toF || !meshName) { console.error('usage: transplant_shoes.js <from.glb> <to.glb> <shoe mesh> --dx .. --dy .. --dz .. [--color r g b]'); process.exit(2); }
const dx = opt('dx', 0), dy = opt('dy', 0), dz = opt('dz', 0), fit = opt('fit', 1), color = optN('color', 3), rough = opt('rough', 0.3), metal = opt('metal', 0.1);

function load(f) {
  const b = fs.readFileSync(f); if (b.readUInt32LE(0) !== 0x46546c67) throw new Error(f + ': not a GLB');
  const n = b.readUInt32LE(12); const j = JSON.parse(b.slice(20, 20 + n).toString('utf8'));
  const binLen = b.readUInt32LE(20 + n); return { j, bin: Buffer.from(b.slice(20 + n + 8, 20 + n + 8 + binLen)) };
}
const SIZE = { 5120: 1, 5121: 1, 5122: 2, 5123: 2, 5125: 4, 5126: 4 }, COMP = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4, MAT4: 16 };
// read an accessor as a tightly packed Buffer (handles byteStride)
function accBytes(g, i) {
  const a = g.j.accessors[i], v = g.j.bufferViews[a.bufferView], es = SIZE[a.componentType] * COMP[a.type];
  const st = v.byteStride || es, base = (v.byteOffset || 0) + (a.byteOffset || 0), out = Buffer.alloc(es * a.count);
  for (let k = 0; k < a.count; k++) g.bin.copy(out, k * es, base + k * st, base + k * st + es);
  return { a, data: out, es };
}
const src = load(fromF), dst = load(toF);
const jn = (g) => g.j.skins[0].joints.map((i) => g.j.nodes[i].name).join(',');
if (jn(src) !== jn(dst)) throw new Error('skeletons differ: joint order must match');

let bin = dst.bin;
function append(data, target) {             // new bufferView at the end of BIN (4-byte aligned)
  const pad = (4 - (bin.length % 4)) % 4; bin = Buffer.concat([bin, Buffer.alloc(pad), data]);
  dst.j.bufferViews.push({ buffer: 0, byteOffset: bin.length - data.length, byteLength: data.length, ...(target ? { target } : {}) });
  return dst.j.bufferViews.length - 1;
}
function addAccessor(a, data, target) {
  const bv = append(data, target); const n = { ...a, bufferView: bv }; delete n.byteOffset; delete n.sparse;
  dst.j.accessors.push(n); return dst.j.accessors.length - 1;
}

// 1) hide the target's feet: drop body triangles touching a vertex the foot / ball bones mostly drive
const joints = dst.j.skins[0].joints.map((i) => dst.j.nodes[i].name);
const FOOT = new Set(['foot_l', 'ball_l', 'foot_r', 'ball_r', 'ball_leaf_l', 'ball_leaf_r'].map((n) => joints.indexOf(n)).filter((x) => x >= 0));
const body = dst.j.nodes.find((n) => n.name === 'body'); if (!body) throw new Error('target has no body mesh');
let hidden = 0;
for (const p of dst.j.meshes[body.mesh].primitives) {
  const J = accBytes(dst, p.attributes.JOINTS_0), W = accBytes(dst, p.attributes.WEIGHTS_0), I = accBytes(dst, p.indices);
  const jr = J.a.componentType === 5121 ? (i, k) => J.data.readUInt8(i * 4 + k) : (i, k) => J.data.readUInt16LE(i * 8 + k * 2);
  const isFoot = (i) => { let bw = -1, bj = -1; for (let k = 0; k < 4; k++) { const w = W.data.readFloatLE(i * 16 + k * 4); if (w > bw) { bw = w; bj = jr(i, k); } } return FOOT.has(bj); };
  const ir = I.a.componentType === 5125 ? (t) => I.data.readUInt32LE(t * 4) : (t) => I.data.readUInt16LE(t * 2);
  const keep = [];
  for (let t = 0; t < I.a.count; t += 3) { const a = ir(t), b = ir(t + 1), c = ir(t + 2); if (isFoot(a) || isFoot(b) || isFoot(c)) { hidden++; continue; } keep.push(a, b, c); }
  const big = I.a.componentType === 5125, nb = Buffer.alloc(keep.length * (big ? 4 : 2));
  keep.forEach((v, k) => (big ? nb.writeUInt32LE(v, k * 4) : nb.writeUInt16LE(v, k * 2)));
  p.indices = addAccessor({ componentType: I.a.componentType, count: keep.length, type: 'SCALAR' }, nb, 34963);
}

// 2) the shoe: copy every attribute, move the positions, new material
const sNode = src.j.nodes.find((n) => n.name === meshName && n.mesh != null); if (!sNode) throw new Error('no ' + meshName + ' in ' + fromF);
const sMesh = src.j.meshes[sNode.mesh], prims = [];
for (const p of sMesh.primitives) {
  const attrs = {};
  for (const [k, i] of Object.entries(p.attributes)) {
    const { a, data } = accBytes(src, i);
    if (k === 'POSITION') {
      const min = [Infinity, Infinity, Infinity], max = [-Infinity, -Infinity, -Infinity];
      // each shoe's own centre (x, z), so --fit narrows it in place
      const cen = { l: [0, 0, 0], r: [0, 0, 0] };
      for (let v = 0; v < a.count; v++) { const x = data.readFloatLE(v * 12), c = cen[x > 0 ? 'l' : 'r']; c[0] += x; c[1] += data.readFloatLE(v * 12 + 8); c[2]++; }
      for (const c of Object.values(cen)) if (c[2]) { c[0] /= c[2]; c[1] /= c[2]; }
      for (let v = 0; v < a.count; v++) {
        const x0 = data.readFloatLE(v * 12), z0 = data.readFloatLE(v * 12 + 8), c = cen[x0 > 0 ? 'l' : 'r'];
        const x = c[0] + (x0 - c[0]) * fit, zf = c[1] + (z0 - c[1]) * fit;
        const nx = x + (x0 > 0 ? -dx : dx), ny = data.readFloatLE(v * 12 + 4) + dy, nz = zf + dz;
        data.writeFloatLE(nx, v * 12); data.writeFloatLE(ny, v * 12 + 4); data.writeFloatLE(nz, v * 12 + 8);
        [nx, ny, nz].forEach((c, q) => { if (c < min[q]) min[q] = c; if (c > max[q]) max[q] = c; });
      }
      attrs[k] = addAccessor({ componentType: a.componentType, count: a.count, type: a.type, min, max }, data, 34962);
    } else attrs[k] = addAccessor({ componentType: a.componentType, count: a.count, type: a.type, ...(a.normalized ? { normalized: true } : {}) }, data, 34962);
  }
  const I = accBytes(src, p.indices);
  const indices = addAccessor({ componentType: I.a.componentType, count: I.a.count, type: 'SCALAR' }, I.data, 34963);
  const m = JSON.parse(JSON.stringify(src.j.materials[p.material])); m.name = meshName + '_transplant';
  m.pbrMetallicRoughness = m.pbrMetallicRoughness || {};
  if (color) { m.pbrMetallicRoughness.baseColorFactor = [...color, 1]; delete m.pbrMetallicRoughness.baseColorTexture; }
  m.pbrMetallicRoughness.roughnessFactor = rough; m.pbrMetallicRoughness.metallicFactor = metal;
  dst.j.materials.push(m);
  prims.push({ attributes: attrs, indices, material: dst.j.materials.length - 1, ...(p.mode != null ? { mode: p.mode } : {}) });
}
dst.j.meshes.push({ name: meshName, primitives: prims });
dst.j.nodes.push({ name: meshName, mesh: dst.j.meshes.length - 1, skin: 0 });
const ni = dst.j.nodes.length - 1;
const parent = dst.j.nodes.find((n) => (n.children || []).includes(dst.j.nodes.indexOf(body)));
if (parent) parent.children.push(ni); else dst.j.scenes[dst.j.scene || 0].nodes.push(ni);

// 3) compact: keep only the accessors / bufferViews still used (the replaced body indices would otherwise stay in the file)
{
  const usedAcc = new Set();
  for (const m of dst.j.meshes) for (const p of m.primitives) { Object.values(p.attributes).forEach((i) => usedAcc.add(i)); if (p.indices != null) usedAcc.add(p.indices); (p.targets || []).forEach((t) => Object.values(t).forEach((i) => usedAcc.add(i))); }
  for (const sk of dst.j.skins || []) if (sk.inverseBindMatrices != null) usedAcc.add(sk.inverseBindMatrices);
  for (const an of dst.j.animations || []) for (const sm of an.samplers) { usedAcc.add(sm.input); usedAcc.add(sm.output); }
  const accMap = new Map(), accs = [];
  dst.j.accessors.forEach((a, i) => { if (usedAcc.has(i)) { accMap.set(i, accs.length); accs.push(a); } });
  const usedBV = new Set(accs.map((a) => a.bufferView).filter((x) => x != null));
  (dst.j.images || []).forEach((im) => { if (im.bufferView != null) usedBV.add(im.bufferView); });
  const bvMap = new Map(), bvs = [], parts = []; let off = 0;
  dst.j.bufferViews.forEach((v, i) => { if (!usedBV.has(i)) return; const pad = (4 - (off % 4)) % 4; if (pad) { parts.push(Buffer.alloc(pad)); off += pad; }
    parts.push(bin.slice(v.byteOffset || 0, (v.byteOffset || 0) + v.byteLength)); bvMap.set(i, bvs.length); bvs.push({ ...v, byteOffset: off }); off += v.byteLength; });
  bin = Buffer.concat(parts);
  accs.forEach((a) => { if (a.bufferView != null) a.bufferView = bvMap.get(a.bufferView); });
  (dst.j.images || []).forEach((im) => { if (im.bufferView != null) im.bufferView = bvMap.get(im.bufferView); });
  for (const m of dst.j.meshes) for (const p of m.primitives) { for (const k of Object.keys(p.attributes)) p.attributes[k] = accMap.get(p.attributes[k]); if (p.indices != null) p.indices = accMap.get(p.indices);
    (p.targets || []).forEach((t) => { for (const k of Object.keys(t)) t[k] = accMap.get(t[k]); }); }
  for (const sk of dst.j.skins || []) if (sk.inverseBindMatrices != null) sk.inverseBindMatrices = accMap.get(sk.inverseBindMatrices);
  for (const an of dst.j.animations || []) for (const sm of an.samplers) { sm.input = accMap.get(sm.input); sm.output = accMap.get(sm.output); }
  dst.j.accessors = accs; dst.j.bufferViews = bvs;
}

// 4) write
dst.j.buffers[0].byteLength = bin.length;
let js = Buffer.from(JSON.stringify(dst.j), 'utf8'); js = Buffer.concat([js, Buffer.alloc((4 - (js.length % 4)) % 4, 0x20)]);
const binPad = Buffer.concat([bin, Buffer.alloc((4 - (bin.length % 4)) % 4)]);
const out = Buffer.alloc(12 + 8 + js.length + 8 + binPad.length);
out.writeUInt32LE(0x46546c67, 0); out.writeUInt32LE(2, 4); out.writeUInt32LE(out.length, 8);
out.writeUInt32LE(js.length, 12); out.writeUInt32LE(0x4e4f534a, 16); js.copy(out, 20);
out.writeUInt32LE(binPad.length, 20 + js.length); out.writeUInt32LE(0x004e4942, 24 + js.length); binPad.copy(out, 28 + js.length);
fs.writeFileSync(toF, out);
console.log(`${toF}: hid ${hidden} foot triangles, added ${meshName} from ${fromF} (moved ${dx}/${dy}/${dz})${color ? ', colour ' + color.join(' ') : ''}`);
