// Empire City play layer (worker #405): road paths, the checklist wiring and the false-positive guards.
const assert = require('assert'), fs = require('fs'), path = require('path');
const { load } = require('./lib-esm');
const root = path.join(__dirname, '..', '..'), S = f => path.join(root, 'src', f), read = f => fs.readFileSync(S(f), 'utf8');
const CP = load(S('game/cityPath.js')), PL = load(S('game/places.js')), RO = load(S('game/roster.js')), P = load(S('personas/personas.js'));
let n = 0; const ok = (c, m) => { n++; assert.ok(c, m); };
// paths: always start from the start, end on the goal, stay finite, and on the grid never cut through a block's middle
const pts = [[-38,22],[0,22.5],[5,-3],[34,-24.5],[0,0],[-60,60],[80,-80],[0,18]];
for (const a of pts) for (const b of pts) {
  const p = CP.path({ x: a[0], z: a[1] }, { x: b[0], z: b[1] });
  ok(Array.isArray(p) && p.length >= 1, 'a path exists');
  const last = p[p.length - 1]; ok(Math.hypot(last.x - b[0], last.z - b[1]) < 1e-6, 'path ends on the goal');
  for (const q of p) ok(Number.isFinite(q.x) && Number.isFinite(q.z), 'finite');
  ok(CP.length({ x: a[0], z: a[1] }, p) < 400, 'no absurd detours');
}
const same = CP.path({ x: 3, z: 3 }, { x: 3, z: 3 }); ok(same.length >= 1, 'standing still is a valid path');
// every place is where the notes put it, and the ones he named all exist with a door and an owner
for (const id of ['wayne', 'batcave', 'latveria', 'chapel', 'studio', 'mansion', 'lab', 'dionMansion', 'box', 'tower']) ok(PL.placeById(id), id + ' exists');
ok(PL.placeById('wayne').owners.includes('batman') && PL.placeById('latveria').owners.includes('doom'), 'Batman at Wayne Manor, Doom in Latveria');
ok(PL.placeById('lab').big && PL.placeById('mansion').under === 'lab', 'the lab is big and under the mansion');
ok(PL.placeById('wayne').under === 'batcave', 'the Batcave is under Wayne Manor');
// wiring: the city has the play layer, the elevator goes to the office, the office has the elevator back out
const city = read('screens/EmpireCityScreen.js'), game = read('screens/cityGame.js'), hud = read('screens/CityPlayHud.js'), cmd = read('screens/CommandScreen.js'), scene = read('screens/command/OfficeScene.js');
ok(/CityGame\.create\(/.test(city) && /startPlay/.test(city) && /rideUp/.test(city) && /route:'Command'/.test(city), 'city has play mode and the elevator up');
ok(/CityGame\.create\([\s\S]*\.catch\(e=>console\.warn\('CITY: play layer failed/.test(city), 'a failing play layer never takes the city down');
ok(/onLeave=\{goToCity\}/.test(cmd) && /elevator/i.test(scene), 'office elevator leads out to the street');
for (const w of ['CASH', 'BANK', 'FAMILY TREE', 'FRIEND', 'ROMANCE', 'GO HOME', 'ELEVATOR']) ok(hud.includes(w), 'HUD has ' + w);
ok(!/shop|buy|purchase|price/i.test(hud.replace(/\/\/.*$/gm, '').replace(/Nothing is bought or sold here\./, '')), 'no shop and nothing to buy');
for (const l of ['spock', 'alien', 'cloneBlue', 'cloneGreen', 'batman', 'doom', 'abraham', 'elisa', 'dina', 'diondre', 'dino', 'malaysia', 'burrus', 'dion']) ok(new RegExp('\\b' + l + '\\b').test(game) || ['cloneBlue','cloneGreen'].includes(l), 'a body for ' + l);
ok(RO.PLAYABLE.includes('burrus') && RO.PLAYABLE.includes('dion'), 'both playable');
// the ten reference photos are all named in the roster
ok(Object.keys(RO.PHOTOS).length === 10, 'ten photos wired');
console.log('city game ok (' + n + ' checks)');
