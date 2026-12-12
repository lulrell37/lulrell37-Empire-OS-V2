// Push one garment's surface outward along its normals so the skin under it stays inside (toes poking through a shoe's
// toe box showed as dark slivers on H.A.V.E.N.'s flats, owner 2026-12-12), and optionally set its colour.
//   node tools/characters/inflate_garment.js <file.glb> <mesh name> <metres> [r g b]
// Edits the GLB in place: only that mesh's POSITION data (and its accessor min/max) and, with a colour, its material's
// baseColorFactor. Bind-pose positions, so skinning and every clip are unaffected otherwise.
const fs = require('fs');
const [file, meshName, amtS, ...rgb] = process.argv.slice(2);
if (!file || !meshName || !amtS) { console.error('usage: inflate_garment.js <file.glb> <mesh name> <metres> [r g b]'); process.exit(2); }
const amt = Number(amtS);
const buf = fs.readFileSync(file);
if (buf.readUInt32LE(0) !== 0x46546c67) throw new Error('not a GLB');
const jsonLen = buf.readUInt32LE(12);
const json = JSON.parse(buf.slice(20, 20 + jsonLen).toString('utf8'));
const binStart = 20 + jsonLen + 8;                       // after the BIN chunk header
const node = json.nodes.find((n) => n.name === meshName && n.mesh != null);
if (!node) throw new Error('no mesh node named ' + meshName);
const mesh = json.meshes[node.mesh];
const view = (acc) => { const a = json.accessors[acc], v = json.bufferViews[a.bufferView]; return { a, v, off: binStart + (v.byteOffset || 0) + (a.byteOffset || 0), stride: v.byteStride || 12 }; };
const done = new Set();
for (const p of mesh.primitives) {
  const pi = p.attributes.POSITION, ni = p.attributes.NORMAL;
  if (ni == null) throw new Error('garment has no normals');
  if (done.has(pi)) continue; done.add(pi);
  const P = view(pi), N = view(ni);
  if (P.a.componentType !== 5126 || N.a.componentType !== 5126) throw new Error('expected float positions / normals');
  const min = [Infinity, Infinity, Infinity], max = [-Infinity, -Infinity, -Infinity];
  for (let i = 0; i < P.a.count; i++) {
    for (let k = 0; k < 3; k++) {
      const po = P.off + i * P.stride + k * 4, no = N.off + i * N.stride + k * 4;
      const v = buf.readFloatLE(po) + buf.readFloatLE(no) * amt;
      buf.writeFloatLE(v, po); if (v < min[k]) min[k] = v; if (v > max[k]) max[k] = v;
    }
  }
  P.a.min = min; P.a.max = max;
  if (rgb.length === 3 && p.material != null) {
    const m = json.materials[p.material]; m.pbrMetallicRoughness = m.pbrMetallicRoughness || {};
    m.pbrMetallicRoughness.baseColorFactor = [...rgb.map(Number), 1];
  }
}
// write the JSON chunk back (same length or re-padded), BIN chunk unchanged
let js = Buffer.from(JSON.stringify(json), 'utf8'); const pad = (4 - (js.length % 4)) % 4; js = Buffer.concat([js, Buffer.alloc(pad, 0x20)]);
const bin = buf.slice(20 + jsonLen);
const out = Buffer.alloc(12 + 8 + js.length + bin.length);
out.writeUInt32LE(0x46546c67, 0); out.writeUInt32LE(2, 4); out.writeUInt32LE(out.length, 8);
out.writeUInt32LE(js.length, 12); out.writeUInt32LE(0x4e4f534a, 16); js.copy(out, 20); bin.copy(out, 20 + js.length);
fs.writeFileSync(file, out);
console.log('inflated', meshName, 'by', amt, 'm in', file, rgb.length === 3 ? 'colour ' + rgb.join(' ') : '');
