// Character surface quality (worker #471/#473): normal + roughness maps on the FULL-DETAIL copies only, the per-body
// detail-map budget, and the app's anti-alias pass falling back safely.
//   node server/scripts/test-character-pbr.js
// The runtime part bundles src/screens/command/{characterMaterials,antiAlias}.js with three from
// scratch/office-look3/node_modules (cd scratch/office-look3 && npm ci); without that it FAILS (never skips silently).
const fs = require('fs'), path = require('path'), os = require('os'), { spawnSync } = require('child_process');
const R = (p) => path.join(__dirname, '..', '..', p);
let fail = 0;
const ok = (c, m) => { if (!c) { console.log('FAIL', m); fail++; } else console.log('ok', m); };

// ---- 1. the committed GLBs ----
function glb(f) {
  const b = fs.readFileSync(f); const len = b.readUInt32LE(12);
  const js = JSON.parse(b.slice(20, 20 + len).toString());
  const binOff = 20 + len + 8; const bin = b.slice(binOff);
  return { js, bin };
}
function imgSize(js, bin, texIndex) {
  const im = js.images[js.textures[texIndex].source]; const bv = js.bufferViews[im.bufferView];
  const d = bin.slice(bv.byteOffset || 0, (bv.byteOffset || 0) + bv.byteLength);
  if (d[0] === 0x89) return [d.readUInt32BE(16), d.readUInt32BE(20)];           // PNG
  for (let i = 2; i < d.length - 9;) {                                          // JPEG: find SOFn
    if (d[i] !== 0xff) { i++; continue; }
    const m = d[i + 1]; const l = d.readUInt16BE(i + 2);
    if (m >= 0xc0 && m <= 0xcf && m !== 0xc4 && m !== 0xc8 && m !== 0xcc) return [d.readUInt16BE(i + 7), d.readUInt16BE(i + 5)];
    i += 2 + l;
  }
  return [0, 0];
}
const specs = JSON.parse(fs.readFileSync(R('tools/characters/characters.json'), 'utf8'));
const FORMAT = +(/FORMAT_VERSION = (\d+)/.exec(fs.readFileSync(R('tools/characters/pbr_maps.py'), 'utf8')) || [])[1];
ok(FORMAT >= 2, 'pbr_maps FORMAT_VERSION is 2+ (v1 read as stucco up close)');
// Dion's family's models stay in the game workspace (.wt/game), never in git: all of them missing = said, not failed.
const fam = Object.keys(specs).filter((id) => specs[id].who === 'family');
const away = fam.every((id) => !fs.existsSync(R(`assets/models/characters/${id}.glb`))) ? fam : [];
if (away.length) console.log(`NOT CHECKED HERE (models only in the game workspace): ${away.join(', ')}`);
for (const id of Object.keys(specs).filter((x) => !away.includes(x))) {
  const { js, bin } = glb(R(`assets/models/characters/${id}.glb`));
  const skin = js.materials.find((m) => m.name === 'skin');
  ok(skin && skin.normalTexture, id + ': skin has a normal map');
  ok(skin && skin.pbrMetallicRoughness && skin.pbrMetallicRoughness.metallicRoughnessTexture, id + ': skin has a roughness map');
  ok(skin && skin.extras && skin.extras.pbr === FORMAT, id + ': maps are the current version');
  ok(skin && skin.extras && skin.extras.pbr_rough_factor > 0.3 && skin.extras.pbr_rough_factor < 0.9, id + ': skin keeps its own roughness for maps-off');
  const ns = skin && skin.normalTexture ? imgSize(js, bin, skin.normalTexture.index) : [0, 0];
  ok(ns[0] > 0 && Math.max(...ns) <= 2048, id + ': skin normal map is at most 2048 px (' + ns.join('x') + '; 4096 = 85 MB of phone GPU memory)');
  for (const m of js.materials) {
    const r = (m.pbrMetallicRoughness || {}).roughnessFactor;
    const n = (m.name || '').toLowerCase();
    if (/glasses|opticals|pearl|necklace|^eyes|hair|brow|lash/.test(n)) ok(!m.normalTexture, id + ': ' + m.name + ' carries no relief (glass, jewellery, eyes, hair)');
    else if (n.startsWith('clothes_') && r != null && r <= 0.35 && !/boot|heel|stiletto|flats|sandal|shoe|pump/.test(n))
      ok(!m.normalTexture, id + ': ' + m.name + ' (glossy, ' + r + ') left smooth, no hammered grain');
  }
  const lod = glb(R(`assets/models/characters/${id}_lod.glb`)).js;
  ok(!lod.materials.some((m) => m.normalTexture || (m.pbrMetallicRoughness || {}).metallicRoughnessTexture), id + '_lod: far copy has no detail maps');
  ok(!(lod.images || []).some((im) => (im.name || '').startsWith('pbr_')), id + '_lod: far copy has no pbr_ images');
}

// ---- 2. the pipeline wiring (code) ----
const build = fs.readFileSync(R('tools/characters/build_character.py'), 'utf8');
ok(/pbr_upgrade\.py/.test(build) && /"--lod-only" not in ARGS and "--no-pbr" not in ARGS/.test(build), 'build_character.py runs pbr_upgrade.py on the full copy after export');
ok(/CID \+ "\.glb"\), "--force"/.test(build) && !/_lod\.glb"\), "--force"/.test(build), 'the PBR step is given the full copy, never the _lod copy');
ok(/max_px=4096\)\)/.test(build), 'skin colour texture may be up to 4096 px on the full copy');
ok(/if lod:[\s\S]{0,120}> 512/.test(build), '_lod export still cuts images to 512 px');
const rig = fs.readFileSync(R('scratch/office-look3/src/rigged.js'), 'utf8');
const lodFn = rig.slice(rig.indexOf('  lod(dist){'), rig.indexOf('  setPose('));
ok(/this\.wantHi=dist<LOD_NEAR;/.test(lodFn), 'game: every body within LOD_NEAR shows full detail (the budget never pushes one back to the blurry copy)');
ok(/budget\.claim\(this/.test(lodFn) && /this\._maps\(/.test(lodFn), 'game: only the relief maps are budgeted (nearest HI_MAX)');
ok(/!sharedInUse\(this,true\)\)off\.forEach\(t=>t\.dispose/.test(rig) && /!sharedInUse\(this,false\)\)\{try\{releaseDetailTextures/.test(rig), 'game: textures another body of the same person still draws are never freed under it');
ok(/prepareDetailMaterials\(g\.scene/.test(rig), 'game: full copy goes through prepareDetailMaterials');
const oc = fs.readFileSync(R('src/screens/command/officeCharacter.js'), 'utf8');
ok(/prepareDetailMaterials\(gltf\.scene/.test(oc) && /releaseDetailTextures\(hiScene\)/.test(oc), 'app: full copy prepared on load, its textures freed when the camera leaves');
const scene = fs.readFileSync(R('src/screens/command/OfficeScene.js'), 'utf8');
ok(/msaaSamples=\{IOS_MSAA\}/.test(scene) && /createAntiAlias\(renderer/.test(scene), 'app: iOS MSAA + Android AA pass');
ok(/try\{aa=createAntiAlias/.test(scene), 'app: a failing AA setup never stops the office drawing');
for (const f of ['characterMaterials.js', 'antiAlias.js'])
  ok(!/from ['"](react-native|expo-)/.test(fs.readFileSync(R('src/screens/command/' + f), 'utf8')), f + ' stays pure three.js (the game and the viewer import it)');

// ---- 3. pbr_upgrade.py refuses the far copy and is idempotent (needs numpy + pillow) ----
const py = spawnSync('python3', ['-c', 'import numpy, PIL'], { encoding: 'utf8' });
if (py.status) { ok(false, 'python3 with numpy + pillow (pip install numpy pillow) to test pbr_upgrade.py'); }
else {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'pbr-'));
  fs.copyFileSync(R('assets/models/characters/resident1_lod.glb'), path.join(tmp, 'resident1_lod.glb'));
  fs.copyFileSync(R('assets/models/characters/resident1.glb'), path.join(tmp, 'resident1.glb'));
  const a = spawnSync('python3', [R('tools/characters/pbr_upgrade.py'), path.join(tmp, 'resident1_lod.glb'), path.join(tmp, 'resident1.glb')], { encoding: 'utf8' });
  ok(/SKIP \(far-camera/.test(a.stdout), 'pbr_upgrade.py refuses a _lod copy');
  ok(/ALREADY/.test(a.stdout), 'pbr_upgrade.py leaves an up-to-date full copy alone');
  ok(fs.readFileSync(path.join(tmp, 'resident1_lod.glb')).equals(fs.readFileSync(R('assets/models/characters/resident1_lod.glb'))), '_lod file untouched byte for byte');
  const b = spawnSync('python3', [R('tools/characters/pbr_upgrade.py'), path.join(tmp, 'resident1.glb'), '--force'], { encoding: 'utf8' });
  const before = glb(R('assets/models/characters/resident1.glb')).js, after = glb(path.join(tmp, 'resident1.glb')).js;
  ok(/UPGRADED/.test(b.stdout) && after.images.length === before.images.length, '--force redo replaces its own maps, never stacks a second set');
  fs.rmSync(tmp, { recursive: true, force: true });
}

// ---- 4. runtime: per-body maps, the budget, AA fallback (three.js) ----
const L3 = R('scratch/office-look3');
const esb = path.join(L3, 'node_modules/.bin/esbuild');
if (!fs.existsSync(esb) || !fs.existsSync(path.join(L3, 'node_modules/three'))) {
  ok(false, 'three + esbuild in scratch/office-look3/node_modules (cd scratch/office-look3 && npm ci) for the runtime checks');
} else {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'pbrrt-'));
  const entry = path.join(tmp, 'entry.mjs');
  fs.writeFileSync(entry, `export * from ${JSON.stringify(R('src/screens/command/characterMaterials.js'))};
export {createAntiAlias} from ${JSON.stringify(R('src/screens/command/antiAlias.js'))};
export * as THREE from 'three';`);
  const out = path.join(tmp, 'bundle.cjs');
  const r = spawnSync(esb, [entry, '--bundle', '--platform=node', '--format=cjs', '--outfile=' + out, '--log-level=error'], { env: { ...process.env, NODE_PATH: path.join(L3, 'node_modules') }, encoding: 'utf8' });
  ok(!r.status, 'bundled characterMaterials + antiAlias' + (r.status ? ': ' + r.stderr : ''));
  if (!r.status) {
    const { THREE, setDetailMaps, makeDetailBudget, prepareDetailMaterials, releaseDetailTextures, createAntiAlias } = require(out);
    const tex = (w) => { const t = new THREE.Texture(); t.image = { width: w, height: w }; return t; };
    const mkBody = () => {
      const nm = tex(2048), rm = tex(1024), cm = tex(2048);
      const skin = new THREE.MeshStandardMaterial({ map: cm, normalMap: nm, roughnessMap: rm, metalnessMap: rm, roughness: 1 });
      skin.userData = { pbr_rough_factor: 0.55, pbr: 2 };
      const hair = new THREE.MeshStandardMaterial({ map: tex(1024), roughness: 0.7 });
      const root = new THREE.Group(); const g = new THREE.BoxGeometry();
      root.add(new THREE.Mesh(g, skin)); root.add(new THREE.Mesh(g, hair));
      return { root, skin, hair, nm, rm, cm };
    };
    // two bodies of the same person share materials (a cached GLTF cloned twice)
    const a = mkBody(); const bRoot = a.root.clone();
    const removed = setDetailMaps(a.root, false);
    const aSkin = a.root.children[0].material, bSkin = bRoot.children[0].material;
    ok(aSkin !== a.skin, 'maps off clones the body\'s own materials first');
    ok(!aSkin.normalMap && !aSkin.roughnessMap && !aSkin.metalnessMap, 'maps off: no relief on that body');
    ok(Math.abs(aSkin.roughness - 0.55) < 1e-6, 'maps off: skin back to its own roughness (not the map\'s 1.0 factor)');
    ok(aSkin.map === a.cm, 'maps off: colour texture stays');
    ok(bSkin === a.skin && bSkin.normalMap === a.nm && bSkin.roughness === 1, 'the other body of the same person keeps its maps');
    ok(removed.includes(a.nm) && removed.includes(a.rm) && !removed.includes(a.cm), 'returns the relief textures it took off, never the colour');
    ok(setDetailMaps(a.root, false).length === 0, 'maps off twice: nothing changes');
    setDetailMaps(a.root, true);
    ok(aSkin.normalMap === a.nm && aSkin.roughnessMap === a.rm && aSkin.roughness === 1, 'maps back on: the same maps and factor');
    ok(a.root.children[1].material.roughness === 0.7 && !a.root.children[1].material.normalMap, 'a material with no maps (hair) untouched');
    // maps on before any off: nothing to clone-restore wrongly
    const c = mkBody(); setDetailMaps(c.root, true); ok(c.root.children[0].material.normalMap === c.nm, 'maps on first: maps kept');

    // budget: nearest 3 win, no flapping, stale holders dropped
    let t = 0; const B = makeDetailBudget(3, { now: () => t });
    const body = (d) => ({ lastDist: d, lastSeen: 0 });
    const ps = [body(2), body(3), body(4), body(8)]; const dropped = [];
    ps.slice(0, 3).forEach((p) => ok(B.claim(p, (h) => dropped.push(h)), 'budget: near body ' + p.lastDist + ' m gets maps'));
    ok(!B.claim(ps[3], (h) => dropped.push(h)), 'budget: 4th, farther body waits');
    const near = body(1); ok(B.claim(near, (h) => dropped.push(h)) && dropped[0] === ps[2] && !B.has(ps[2]), 'budget: a nearer body takes the farthest one\'s slot');
    const tie = body(3.8); ok(!B.claim(tie, () => {}), 'budget: a body only a little nearer (< 0.5 m) does not take a slot (no flicker)');
    t = 5000; ps[0].lastSeen = 5000; ps[1].lastSeen = 5000; // near: not refreshed (its place hidden)
    ok(B.claim(ps[3], (h) => dropped.push(h)) && dropped.includes(near), 'budget: a body nobody updates (hidden place) gives its slot back');
    B.release(ps[0]); ok(!B.has(ps[0]) && B.holders.size <= 3, 'budget: release frees the slot');

    // oversized maps dropped instead of uploading as nothing
    const big = mkBody(); big.nm.image = { width: 8192, height: 8192 }; big.rm.image = { width: 8192, height: 8192 };
    const got = prepareDetailMaterials(big.root, { maxTextureSize: 4096 });
    ok(got.dropped === 2 && !big.skin.normalMap && !big.skin.roughnessMap && !big.skin.metalnessMap && Math.abs(big.skin.roughness - 0.55) < 1e-6, 'a map over the GPU limit is dropped, roughness restored');
    ok(big.skin.normalMap === null && big.skin.map === big.cm, 'colour texture kept when maps dropped');
    const fine = mkBody(); const g2 = prepareDetailMaterials(fine.root, { maxTextureSize: 4096 });
    ok(g2.normal === 1 && g2.rough === 1 && g2.dropped === 0 && fine.nm.colorSpace === THREE.NoColorSpace, 'maps within the limit kept, normal map read as data');
    ok(releaseDetailTextures(fine.root) >= 3, 'release frees every texture of a full copy');

    // AA pass: a renderer whose offscreen draw fails falls back to drawing straight, and stays off
    const calls = []; let throwOn = true;
    const fake = {
      capabilities: { maxTextureSize: 4096 },
      getContext: () => ({ FRAMEBUFFER: 1, FRAMEBUFFER_COMPLETE: 2, MAX_RENDERBUFFER_SIZE: 3, checkFramebufferStatus: () => 2, getParameter: () => 4096 }),
      setRenderTarget: (rt) => calls.push(['target', rt ? 'rt' : null]),
      render: (s, cam) => { calls.push(['render', cam.isOrthographicCamera ? 'quad' : 'scene']); if (throwOn && calls.filter((x) => x[0] === 'target' && x[1] === 'rt').length) { throwOn = false; throw new Error('boom'); } },
    };
    const aa = createAntiAlias(fake, 1080, 2400, { scale: 1 });
    const sc = new THREE.Scene(), cam = new THREE.PerspectiveCamera();
    aa.render(sc, cam);
    ok(!aa.enabled && calls[calls.length - 1][1] === 'scene' && calls[calls.length - 2][1] === null, 'AA: a failing pass draws the scene straight to the screen');
    calls.length = 0; aa.render(sc, cam);
    ok(calls.length === 2 && calls[0][1] === null, 'AA: stays off after a failure (no retry every frame)');
    const fake2 = { ...fake, render: (s, cam) => calls.push(['render', cam.isOrthographicCamera ? 'quad' : 'scene']), getContext: () => ({ ...fake.getContext(), checkFramebufferStatus: () => 99 }) };
    calls.length = 0; const aa2 = createAntiAlias(fake2, 100, 100); aa2.render(sc, cam);
    ok(!aa2.enabled, 'AA: an incomplete framebuffer switches the pass off');
    const fake3 = { ...fake, render: (s, cam) => calls.push(['render', cam.isOrthographicCamera ? 'quad' : 'scene']) };
    calls.length = 0; const aa3 = createAntiAlias(fake3, 1080, 2400, { scale: 1 }); aa3.render(sc, cam);
    ok(aa3.enabled && calls.some((x) => x[1] === 'quad'), 'AA: a working pass draws the scene then the resolve');
    aa3.setScale(2);
    ok(Math.abs(aa3.scale - 4096 / 2400) < 1e-9, 'AA: 2x on a 1080x2400 screen is cut to fit 4096');
  }
  fs.rmSync(tmp, { recursive: true, force: true });
}
console.log(fail ? fail + ' FAILED' : 'all passed');
process.exit(fail ? 1 : 0);
