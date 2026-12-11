// Empire City office round (worker #396): every chair faces its desk, A.R.A. has her own desk, every office
// colour comes from the persona's own colour (A.R.A. cyan), the Quaternius bodies sit IN the chair, and the
// wiring + false-positive checks around them. Pure Node: the seat rules are loaded from officeSeat.js (no imports).
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const root = path.join(__dirname, '..', '..');
const read = f => fs.readFileSync(path.join(root, f), 'utf8');
function load(file, names) { // evaluate a dependency-free ESM file
  const src = read(file).replace(/^export\s+/gm, '');
  return new Function(src + '\nreturn {' + names.join(',') + '};')();
}
const S = load('src/screens/command/officeSeat.js', ['CHAIR_BACK', 'chairPose', 'laptopYaw', 'frontOf', 'scaleClipPositions', 'ARMATURE_SCALE_FIX']);

// ---- layout: desks from the real file (facing, scale, exec)
const layoutSrc = read('src/screens/command/officeLayout.js');
const araRec = /\{id:'ara',x:(-?[\d.]+),z:(-?[\d.]+),facing:(-?[\d.]+),scale:([\d.]+),exec:true\}/.exec(layoutSrc);
assert.ok(araRec, 'A.R.A.\'s desk record is marked exec:true');
assert.ok(/facing:0,scale:1\}\)\);/.test(layoutSrc), 'every row desk is built facing 0 (the convention the chair rule assumes)');

// ---- Fix 1: every chair faces its desk. Desk top is toward +facing of the seated person; the chair's front
// (seat side) must point along facing, and the chair must sit on the person's side (behind the desk edge).
const desks = [
  { id: 'a', x: 0, z: 5, facing: 0, scale: 1 }, { id: 'b', x: -6, z: 1, facing: 0, scale: 1 },
  { id: 'c', x: 3, z: -3, facing: Math.PI / 2, scale: 1 }, { id: 'd', x: 3, z: -3, facing: Math.PI, scale: 1.3 },
  { id: 'e', x: 3, z: -3, facing: -Math.PI / 4, scale: 1 },
];
for (const d of desks) {
  const p = S.chairPose(d), f = S.frontOf(p.yaw), want = S.frontOf(d.facing);
  assert.ok(Math.abs(f.x - want.x) < 1e-9 && Math.abs(f.z - want.z) < 1e-9, 'chair front points at the desk for facing ' + d.facing);
  const dot = f.x * want.x + f.z * want.z;
  assert.ok(dot > 0.999, 'chair is not turned away (dot ' + dot + ')');
  // the chair stays within 0.2 of the seated person's x/z (under the hips), never a metre away
  assert.ok(Math.hypot(p.x - d.x, p.z - d.z) <= 0.2 * d.scale + 1e-9, 'chair is under the seated person');
  // the laptop faces the person, i.e. opposite the desk's own facing direction
  const l = S.frontOf(S.laptopYaw(d));
  assert.ok(l.x * want.x + l.z * want.z < -0.999, 'laptop screen faces the person');
}
// the old bug, pinned: facing + PI would have given dot -1
assert.ok(S.frontOf(Math.PI).z < -0.999 && S.chairPose(desks[0]).yaw === 0, 'chair yaw is the desk facing, not facing + PI');
const propsSrc = read('src/screens/command/officeProps.js');
assert.ok(/chairPose\(d\)/.test(propsSrc) && !/d\.facing\+Math\.PI,'chair'/.test(propsSrc), 'dressRoom uses chairPose, not facing+PI');
assert.ok(/laptopYaw\(d\)/.test(propsSrc), 'dressRoom turns the laptops with laptopYaw');

// ---- Fix 3: colour comes from the persona table; A.R.A. is cyan
const pSrc = read('src/personas/personas.js');
const colorOf = id => { const m = new RegExp("^  " + id + ":\\{id:'" + id + "'[^\\n]*?color:'(#[0-9A-Fa-f]{6})'", 'm').exec(pSrc); return m && m[1]; };
const ara = colorOf('ara');
assert.ok(ara, 'read A.R.A.\'s colour from personas.js');
const hue = hex => { const n = parseInt(hex.slice(1), 16), r = (n >> 16) / 255, g = ((n >> 8) & 255) / 255, b = (n & 255) / 255;
  const mx = Math.max(r, g, b), mn = Math.min(r, g, b), d = mx - mn; if (!d) return 0;
  const h = mx === r ? ((g - b) / d) % 6 : mx === g ? (b - r) / d + 2 : (r - g) / d + 4; return (h * 60 + 360) % 360; };
assert.ok(hue(ara) > 165 && hue(ara) < 200, 'A.R.A.\'s persona colour is cyan, hue ' + hue(ara));
const sel = colorOf('selene');
assert.ok(sel && (hue(sel) > 300 || hue(sel) < 345) && Math.abs(hue(sel) - hue(ara)) > 90, 'S.E.L.E.N.E. stays pink and is not mistaken for A.R.A.');
const execSrc = read('src/screens/command/officeExec.js');
const roomSrc = read('src/screens/command/officeRoom.js');
assert.ok(/buildExecutiveDesk\(d,persona\.color\)/.test(propsSrc), 'her desk is built from persona.color');
assert.ok(!/0xEC4899|0xFF69B4|#FF69B4|#EC4899/i.test(execSrc), 'no hard-coded pink in her desk');
assert.ok(!/(^|[^\w])(0x00CED1|#00CED1)/i.test(execSrc + propsSrc), 'her cyan is read from the persona, not typed again');
// every desk colour in dressRoom / buildRoom comes from persona.color (mat, monitor, nameplate, mug)
assert.ok((propsSrc.match(/persona\.color/g) || []).length >= 2, 'desk mat and exec desk use persona.color');
assert.ok((roomSrc.match(/persona\.color/g) || []).length >= 3, 'monitor, nameplate, mug use persona.color');
assert.ok(/CEIL_LIGHT_BOSS=0xC8F6F7/.test(roomSrc), 'the light over her desk is a cool cyan-white, not warm yellow');
const CL = /CEIL_LIGHT_BOSS=0x([0-9A-F]{6})/.exec(roomSrc)[1];
assert.ok(hue('#' + CL) > 165 && hue('#' + CL) < 200, 'her light shares her hue');
// the exec desk's accent elements (trim, nameplate, screens, mug, credenza trim, rug) all take the colour argument
for (const n of ['execTrim', 'execNameplate', 'execScreen', 'execMug', 'execCredenzaTrim', 'execRug']) {
  assert.ok(new RegExp(n).test(execSrc), n + ' exists');
}
assert.ok(!/0x[0-9A-Fa-f]{6}[^;\n]*execTrim|execTrim[^;\n]*0x[0-9A-Fa-f]{6}/.test(execSrc), 'trim colour is the argument');

// ---- Fix 2: A.R.A.'s own desk: exists, replaces the metal desk, hides the primitive set, screens face her
assert.strictEqual(+araRec[4], 1, 'A.R.A.\'s desk record no longer scales the metal desk 1.6x (floating monitors)');
assert.ok(/d\.exec/.test(propsSrc) && /continue;/.test(propsSrc), 'dressRoom builds the executive set for exec desks and skips the metal desk');
for (const t of ['execTop', 'execReturn', 'execPedestal', 'execCredenza', 'execMonitor', 'execNameplate', 'execRug', 'execModesty']) assert.ok(execSrc.includes("'" + t + "'"), 'exec desk has ' + t);
assert.ok(/scr\.rotation\.y=Math\.PI/.test(execSrc), 'her monitors face her (-Z), not the visitor');
for (const n of ['bezel', 'screen', 'np']) assert.ok(new RegExp(n + "\\.userData\\.primitive='desk'").test(roomSrc), 'primitive ' + n + ' is hidden once her real desk is built');
assert.ok(/theme==='exec'\)m\.userData\.primitive='desk'/.test(roomSrc), 'the exec-theme clutter is hidden too');
// only A.R.A. is exec
assert.strictEqual([...layoutSrc.matchAll(/exec:true/g)].length, 1, 'only one exec desk');
// the reception counter no longer stands in front of her desk (x-offset away from x=0)
assert.ok(/RECEPTION_X=5\.5/.test(roomSrc) && (roomSrc.match(/-RECEPTION_X/g) || []).length >= 3, 'reception counter moved out of her sight line');
// exec desk fits inside the room: x range 0.5±2.0, z up to d.z+1.3 < frontZ
const frontZ = +/frontZ:([\d.]+)/.exec(layoutSrc)[1], halfW = +/halfW:([\d.]+)/.exec(layoutSrc)[1];
assert.ok(+araRec[2] + 1.6 < frontZ && Math.abs(+araRec[1]) + 2.6 < halfW, 'executive desk set fits the room');

// ---- bodies sit in the chair: alt-body clips get position tracks x100, shared clip untouched, mannequin raw
const mkClip = tracks => ({ tracks, clone() { return mkClip(this.tracks.map(t => ({ name: t.name, values: t.values.slice ? t.values.slice() : Array.from(t.values) }))); } });
const base = mkClip([{ name: 'pelvis.position', values: new Float32Array([0.0033, 0.0054, 0.0001]) }, { name: 'pelvis.quaternion', values: [0, 0, 0, 1] }, { name: 'spine_01.position', values: [0.001, 0.002] }]);
const fixed = S.scaleClipPositions(base);
assert.ok(Math.abs(fixed.tracks[0].values[0] - 0.33) < 1e-4, 'pelvis 0.0033 becomes 0.33 m');
assert.deepStrictEqual(Array.from(fixed.tracks[1].values), [0, 0, 0, 1], 'rotation tracks are not scaled');
assert.ok(Math.abs(fixed.tracks[2].values[1] - 0.2) < 1e-9, 'every position track scales');
assert.ok(Math.abs(base.tracks[0].values[0] - 0.0033) < 1e-6, 'the shared base clip is not edited');
const empty = S.scaleClipPositions(mkClip([]));
assert.strictEqual(empty.tracks.length, 0, 'a clip with no tracks is fine');
const charSrc = read('src/screens/command/officeCharacter.js');
assert.ok(/const clips=isMannequin\?baseGLTF\.animations:altClips\(bodyModel\)/.test(charSrc), 'mannequin keeps the raw clips, alt bodies get the scaled copy');
assert.ok(/findByName\(clips,name\)/.test(charSrc), 'actions are built from the per-body clips');

// ---- wiring / no regressions
const sceneSrc = read('src/screens/command/OfficeScene.js');
assert.ok(/dressRoom\(room,officeProps\)/.test(sceneSrc), 'office still dressed');
assert.ok(/chair\.scale\.setScalar\(d\.exec\?1\.2:d\.scale\)/.test(propsSrc), 'her chair is sized for her');
assert.ok(!/Roblox|TextToSpeech|Speech\./.test(execSrc + read('src/screens/command/officeSeat.js')), 'no voice import');
// the earlier rules test still passes on the same files (label height uses d.scale: 1 for her now)
assert.ok(/2\.05\*d\.scale/.test(sceneSrc), 'name label height follows desk scale');
console.log('office round ok (chairs face desks, A.R.A. exec desk, personas colours, bodies seated)');
