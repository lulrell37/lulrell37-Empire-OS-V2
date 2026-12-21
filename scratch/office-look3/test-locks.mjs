// node test-locks.mjs : home door and car locks (src/locks.js), no browser.
import * as L from './src/locks.js';
let fails = 0; const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) fails++; };
const s = {};
ok(!L.doorLocked(s, 'tarell') && !L.carLocked(s, 'tarell'), 'everything starts unlocked');
ok(L.toggleDoor(s, 'tarell') === true && L.doorLocked(s, 'tarell'), 'lock his door');
ok(JSON.stringify(s.locks) === '{"doors":{"tarell":true},"cars":{}}', 'saved in the life save');
ok(L.tryDoor(s, 'tarell', { resident: true }).ok && L.tryDoor(s, 'tarell', { resident: true }).unlocked, 'his own locked door: his key opens it');
const k = L.tryDoor(s, 'tarell', { resident: false, someoneHome: true });
ok(!k.ok && k.knock, 'someone else at a locked door with people home: knock');
ok(!L.tryDoor(s, 'tarell', { resident: false }).ok && L.tryDoor(s, 'tarell', {}).knock, 'nobody home: he still knocks first');
{ const u = L.tryDoor(s, 'dion', { resident: false, someoneHome: true }); ok(!u.ok && u.knock, "someone else's unlocked door with people home: he still knocks first"); }
ok(L.tryDoor(s, 'dion', { resident: true }).ok, 'his own unlocked door just opens');
L.toggleCar(s, 'tarell');
ok(L.breakInRisk({ locked: true, area: 'gotham', hour: 2 }) === 0, 'a locked car is never broken into');
ok(L.breakInRisk({ locked: false, inGarage: true, area: 'gotham', hour: 2 }) === 0, 'a car in a garage is safe');
const day = L.breakInRisk({ locked: false, area: 'city', hour: 13 }), night = L.breakInRisk({ locked: false, area: 'city', hour: 23 });
ok(night > day && day > 0, 'night is riskier than day');
ok(L.breakInRisk({ locked: false, area: 'gotham', hour: 13 }) > L.breakInRisk({ locked: false, area: 'suburbs', hour: 13 }), 'Gotham riskier than the suburbs');
const bad = { locks: 'x' }; L.ensure(bad);
ok(typeof bad.locks === 'object' && bad.locks.doors && bad.locks.cars, 'a broken save is repaired');
console.log(fails ? `${fails} FAILED` : 'ALL PASS'); process.exit(fails ? 1 : 0);
