// Puts worker #475's tapered "skin under clothes" inset into character GLBs that were fixed with the old flat 8 mm one (the
// notch at waistbands / cuffs / hems). Only the body mesh's positions and normals change; textures, shoes, weights untouched.
//   BLENDER=/path/to/blender node tools/characters/retaper.js [ids... | all] [--dir assets/models/characters]
//     builds each id raw (build_character.py, needs MPFB2 + the asset packs), then retapers <id>.glb and <id>_lod.glb in place.
//   node tools/characters/retaper.js --patch <file.glb> <map.json>      (the in-place step on its own)
// A GLB already retapered, or one whose body isn't the same build, is refused and left as it is. Re-run it after any ship that
// replaces the character GLBs with ones made before this fix (e.g. a PBR or A.R.A. rebuild branch).
const fs = require('fs'), path = require('path'), os = require('os'), { spawnSync } = require('child_process');
const HERE = __dirname, REPO = path.resolve(HERE, '../..');

function readGlb(file) {
  const buf = fs.readFileSync(file);
  if (buf.readUInt32LE(0) !== 0x46546c67) throw new Error(file + ': not a GLB');
  const jsonLen = buf.readUInt32LE(12);
  return { buf, jsonLen, json: JSON.parse(buf.slice(20, 20 + jsonLen).toString('utf8')), binStart: 20 + jsonLen + 8 };
}

function writeGlb(file, g) {
  let js = Buffer.from(JSON.stringify(g.json), 'utf8');
  const pad = (4 - (js.length % 4)) % 4; js = Buffer.concat([js, Buffer.alloc(pad, 0x20)]);
  const rest = g.buf.slice(20 + g.jsonLen);                 // BIN chunk header + data, unchanged length
  const head = Buffer.alloc(20); head.writeUInt32LE(0x46546c67, 0); head.writeUInt32LE(2, 4);
  head.writeUInt32LE(20 + js.length + rest.length, 8); head.writeUInt32LE(js.length, 12); head.writeUInt32LE(0x4e4f534a, 16);
  const tmp = file + '.tmp'; fs.writeFileSync(tmp, Buffer.concat([head, js, rest])); fs.renameSync(tmp, file);
}

// Pure: apply a map {verts: [[oldPos(3), newPos(3), newNormal(3), oldNormal(3)], ...]} to positions / normals arrays (Float32).
// Every position must find its old position in the map (within tol), else it throws and nothing is written. Vertices no triangle
// uses (`used` set; e.g. the feet transplant_shoes.js hides) are left as they are: Blender drops them on import.
function applyMap(pos, nrm, map, tol = 3e-5, used = null) {
  const cell = 1e-3, grid = new Map(), key = (x, y, z) => `${Math.floor(x / cell)},${Math.floor(y / cell)},${Math.floor(z / cell)}`;
  map.verts.forEach((e, i) => { const k = key(e[0], e[1], e[2]); if (!grid.has(k)) grid.set(k, []); grid.get(k).push(i); });
  const n = pos.length / 3; let moved = 0;
  const out = Float32Array.from(pos), outN = nrm ? Float32Array.from(nrm) : null;
  for (let i = 0; i < n; i++) {
    const x = pos[i * 3], y = pos[i * 3 + 1], z = pos[i * 3 + 2];
    let best = -1, bd = Infinity;
    const cx = Math.floor(x / cell), cy = Math.floor(y / cell), cz = Math.floor(z / cell);
    for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) for (let c = -1; c <= 1; c++) {
      for (const j of grid.get(`${cx + a},${cy + b},${cz + c}`) || []) {
        const e = map.verts[j]; let d = (e[0] - x) ** 2 + (e[1] - y) ** 2 + (e[2] - z) ** 2;
        if (nrm && d <= tol * tol) d -= 1e-12 * ((e[9] * nrm[i * 3] + e[10] * nrm[i * 3 + 1] + e[11] * nrm[i * 3 + 2]));  // same spot: closest normal wins
        if (d < bd) { bd = d; best = j; }
      }
    }
    if ((best < 0 || bd > tol * tol) && used && !used.has(i)) continue;
    if (best < 0 || bd > tol * tol) throw new Error(`body vertex ${i} (${x.toFixed(4)}, ${y.toFixed(4)}, ${z.toFixed(4)}) is not in the map: not the same build`);
    const e = map.verts[best];
    for (let k = 0; k < 3; k++) out[i * 3 + k] = e[3 + k];
    if (Math.hypot(e[3] - x, e[4] - y, e[5] - z) > 1e-6) moved++;
    if (outN) {   // a split (hard-edge) normal that isn't the smooth one Blender gave is left alone
      const same = e[9] * nrm[i * 3] + e[10] * nrm[i * 3 + 1] + e[11] * nrm[i * 3 + 2];
      if (same > 0.995) for (let k = 0; k < 3; k++) outN[i * 3 + k] = e[6 + k];
    }
  }
  return { pos: out, nrm: outN, moved };
}

function patch(file, mapFile) {
  const map = JSON.parse(fs.readFileSync(mapFile, 'utf8')), g = readGlb(file), { json, buf, binStart } = g;
  const node = json.nodes.find((nd) => nd.name === (map.body || 'body') && nd.mesh != null);
  if (!node) throw new Error(file + ': no body mesh');
  const acc = (i) => { const a = json.accessors[i], v = json.bufferViews[a.bufferView]; return { a, off: binStart + (v.byteOffset || 0) + (a.byteOffset || 0), stride: v.byteStride || 12 }; };
  const read = (A) => { const f = new Float32Array(A.a.count * 3); for (let i = 0; i < A.a.count; i++) for (let k = 0; k < 3; k++) f[i * 3 + k] = buf.readFloatLE(A.off + i * A.stride + k * 4); return f; };
  const jobs = [], seen = new Set();
  for (const p of json.meshes[node.mesh].primitives) {      // all checked before anything is written
    const pi = p.attributes.POSITION, ni = p.attributes.NORMAL;
    if (seen.has(pi)) continue; seen.add(pi);
    const P = acc(pi), N = ni != null ? acc(ni) : null;
    if (P.a.componentType !== 5126 || (N && N.a.componentType !== 5126)) throw new Error(file + ': expected float positions / normals');
    let used = null;
    if (p.indices != null) {
      const I = json.accessors[p.indices], v = json.bufferViews[I.bufferView], off = binStart + (v.byteOffset || 0) + (I.byteOffset || 0);
      const sz = { 5121: 1, 5123: 2, 5125: 4 }[I.componentType]; used = new Set();
      for (let i = 0; i < I.count; i++) used.add(sz === 1 ? buf.readUInt8(off + i) : sz === 2 ? buf.readUInt16LE(off + i * 2) : buf.readUInt32LE(off + i * 4));
      for (const q of json.meshes[node.mesh].primitives) if (q !== p && q.attributes.POSITION === pi && q.indices != null) used = null;  // shared positions: be strict
    }
    jobs.push({ P, N, r: applyMap(read(P), N ? read(N) : null, map, 3e-5, used) });
  }
  let moved = 0;
  for (const { P, N, r } of jobs) {
    const min = [Infinity, Infinity, Infinity], max = [-Infinity, -Infinity, -Infinity];
    for (let i = 0; i < P.a.count; i++) for (let k = 0; k < 3; k++) {
      const v = r.pos[i * 3 + k]; buf.writeFloatLE(v, P.off + i * P.stride + k * 4);
      if (v < min[k]) min[k] = v; if (v > max[k]) max[k] = v;
      if (N) buf.writeFloatLE(r.nrm[i * 3 + k], N.off + i * N.stride + k * 4);
    }
    P.a.min = min; P.a.max = max; moved += r.moved;
  }
  json.asset = json.asset || {}; json.asset.extras = { ...(json.asset.extras || {}), skinInset: 'tapered-475' };
  writeGlb(file, g);
  return moved;
}

function run(cmd, args) {
  const r = spawnSync(cmd, args, { encoding: 'utf8', maxBuffer: 1 << 28 });
  const out = (r.stdout || '') + (r.stderr || '');
  if (r.status !== 0) throw new Error(`${path.basename(args[2] || cmd)} failed:\n` + out.split('\n').filter((l) => /REFUSED|Error|error/.test(l)).slice(-6).join('\n'));
  return out;
}

function main(argv) {
  if (argv[0] === '--patch') { console.log('patched', argv[1], patch(argv[1], argv[2]), 'vertices moved'); return; }
  const di = argv.indexOf('--dir'), dir = path.resolve(REPO, di >= 0 ? argv[di + 1] : 'assets/models/characters');
  let ids = argv.filter((a, i) => !a.startsWith('--') && (di < 0 || i !== di + 1));
  const spec = JSON.parse(fs.readFileSync(path.join(HERE, 'characters.json'), 'utf8'));
  if (!ids.length || ids.includes('all')) ids = Object.keys(spec);
  const B = process.env.BLENDER || 'blender', tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'retaper-'));
  let bad = 0;
  for (const id of ids) {
    if (!spec[id]) { console.log(id, 'SKIPPED: not in characters.json'); bad++; continue; }
    try {
      run(B, ['-b', '--python', path.join(HERE, 'build_character.py'), '--', id, tmp]);
      for (const lod of ['', '_lod']) {
        const file = path.join(dir, id + lod + '.glb');
        if (!fs.existsSync(file)) { console.log(id + lod, 'SKIPPED: no', file); continue; }
        const g = readGlb(file);
        if (g.json.asset && g.json.asset.extras && g.json.asset.extras.skinInset === 'tapered-475') { console.log(id + lod, 'already retapered'); continue; }
        const mapFile = path.join(tmp, id + lod + '.json');
        const out = run(B, ['-b', '--python', path.join(HERE, 'retaper.py'), '--', file, path.join(tmp, id + lod + '.glb'), mapFile]);
        console.log(id + lod, (out.match(/INSET .*/) || [''])[0], '| moved', patch(file, mapFile));
      }
    } catch (e) { bad++; console.log(id, 'FAILED:', e.message); }
  }
  fs.rmSync(tmp, { recursive: true, force: true });
  if (bad) process.exitCode = 1;
}

module.exports = { applyMap, patch, readGlb };
if (require.main === module) main(process.argv.slice(2));
