// Empire City / office game logic (worker #405): the office layout from his photo, the relationship bars, money, family
// trees, places, breaks, the progress board, the chat bubble and Mr. Burrus's loop. Pure Node via lib-esm.
const assert = require('assert');
const { load } = require('./lib-esm');
const S = (f) => require('path').join(__dirname, '..', '..', 'src', f);
const L = load(S('screens/command/officeLayout.js'));
const P = load(S('personas/personas.js'));
const R = load(S('game/relationships.js')), M = load(S('game/money.js')), F = load(S('game/family.js'));
const PL = load(S('game/places.js')), W = load(S('game/wander.js')), B = load(S('game/officeBoard.js'));
const BU = load(S('game/bubble.js')), BF = load(S('game/burrusFlow.js')), RO = load(S('game/roster.js'));
let n = 0; const ok = (c, m) => { n++; assert.ok(c, m); };

// ---- layout: everyone has exactly one desk, inside the glass, none on top of another, every colour is the persona's own
const all = [...L.desksForFloor(1), ...L.desksForFloor(2)];
ok(all.length === P.PERSONA_LIST.length, `a desk for every persona (${all.length} vs ${P.PERSONA_LIST.length})`);
ok(new Set(all.map((d) => d.id)).size === all.length, 'no persona has two desks');
for (const d of all) {
  ok(Math.abs(d.x) <= L.ROOM.halfW - 0.5 && d.z >= L.ROOM.backZ && d.z <= L.ROOM.frontZ, `${d.id} sits inside the glass`);
  ok([0, Math.PI / 2, -Math.PI / 2].some((f) => Math.abs(d.facing - f) < 1e-9), `${d.id} faces forward or inward`);
}
for (const fl of [1, 2]) {
  const ds = L.desksForFloor(fl);
  for (let i = 0; i < ds.length; i++) for (let j = i + 1; j < ds.length; j++) ok(Math.hypot(ds[i].x - ds[j].x, ds[i].z - ds[j].z) >= 2.4 || ds[i].exec || ds[j].exec, `desks ${ds[i].id}/${ds[j].id} do not overlap`);
}
const ara = all.find((d) => d.id === 'ara'); ok(ara.exec && ara.facing === 0 && ara.x === 0, 'A.R.A. has the executive desk in the middle bay');
ok(P.getPersona('ara').color.toLowerCase() === '#00ced1', 'A.R.A. is cyan');
// ---- the elevator exists, is on the left wall at the front, and a persona can reach its stop
ok(L.ZONES.elevator && L.ZONES.elevator.x < -L.ROOM.halfW + 2 && L.ZONES.elevator.z > 3, 'elevator front-left');
ok(L.ELEVATOR_STOP.x > L.ZONES.elevator.x, 'the stop is in front of the doors');
ok(L.ZONES.breakSpots.length >= 6 && L.ZONES.breakSpots.every((s) => Math.abs(s.x) < L.ROOM.halfW && s.z < L.ROOM.frontZ), 'break spots are inside the room');

// ---- relationships: both bars, labels move, actions, fade, per-person save
let st = {}; const t0 = 1e12;
st = R.bump(st, 'ara', 'compliment', t0); st = R.bump(st, 'ara', 'joke', t0); st = R.bump(st, 'ara', 'help', t0);
ok(R.view(st.ara, t0).friendship > 0 && R.view(st.ara, t0).friendLabel !== 'enemy', 'friendship rises with kind acts');
st = R.bump(st, 'ara', 'flirt', t0); ok(R.view(st.ara, t0).romance > 0, 'flirting raises romance');
st = R.bump(st, 'talon', 'insult', t0); ok(R.view(st.talon, t0).friendship < 0 && R.view(st.talon, t0).romance < 0, 'insults lower both');
ok(R.view(st.ara, t0).friendship === R.view(R.parse(R.serialize(st)).ara, t0).friendship, 'saved and loaded');
ok(!st.jarvis, 'each person is saved separately');
const later = t0 + 10 * 86400000; ok(R.view(st.ara, later).friendship < R.view(st.ara, t0).friendship, 'bars fade without contact');
ok(R.view(st.talon, later).friendship > R.view(st.talon, t0).friendship && R.view(st.talon, later).friendship <= 0, 'negative bars fade toward 0, never past it');
const lab = (v) => R.friendLabel(v); ok(lab(-90) === 'enemy' && lab(-30) === 'disliked' && lab(-5) === 'stranger' && lab(10) === 'acquaintance' && lab(30) === 'friend' && lab(60) === 'good friend' && lab(90) === 'best friend', 'friendship labels');
ok(R.romanceLabel(35) === 'crush' && R.romanceLabel(70) === 'partner' && R.romanceLabel(95) === 'soulmate', 'romance labels');
ok(R.view(null, t0).friendFill === 0.5, 'a stranger starts in the middle');
ok(R.parse('not json').constructor === Object && Object.keys(R.parse('[1]')).length === 0, 'a bad save loads empty');
// classify: false-positive checks (questions, quotes, reported speech, long pastes, other personas' words)
ok(R.classify('you are so beautiful') === 'flirt' && R.classify('great job on that') === 'compliment' && R.classify('shut up') === 'insult', 'classify the clear ones');
ok(R.classify('lol that was funny') === 'joke' && R.classify("let me help you with that") === 'help' && R.classify("I'm sorry about earlier") === 'apologize', 'classify joke, help, sorry');
ok(R.classify('is she hot or not?') === 'chat' && R.classify('thanks?') === 'chat', 'questions do not count');
ok(R.classify('He said "shut up" to me yesterday') === 'chat' && R.classify('she told me you are stupid') === 'chat', 'quoted and reported speech do not count');
ok(R.classify('x '.repeat(400) + 'shut up') === 'chat' && R.classify('') === 'chat' && R.classify(null) === 'chat', 'pastes and empty text do not count');
ok(R.apply(null, 'nonsense', t0).friendship === 0, 'an unknown action changes nothing');

// ---- money: two balances, edited by hand, no shop
let m = M.set(null, { cash: '250', bank: '12,400' }, 5); ok(m.cash === 250 && m.bank === 12400 && M.total(m) === 12650, 'cash and bank set');
ok(M.set(m, { cash: 'abc' }) === null && m.cash === 250, 'a bad number is refused, not zeroed');
ok(M.set(m, { bank: 100 }).cash === 250, 'setting one leaves the other');
ok(JSON.stringify(M.parseTag('[SET_MONEY: cash=250; bank=12,400]')) === '{"cash":"250","bank":"12,400"}' && M.parseTag('cash 5') === null, 'tag parse');
ok(M.fmt(1234.5) === '$1,234.50' && M.fmt(-5) === '-$5', 'format');
ok(!Object.keys(M).some((k) => /buy|shop|spend|purchase|earn/i.test(k)), 'no shop, buying or auto-earning in the money module');
ok(M.parse(M.serialize(m)).bank === 12400, 'money round-trips');

// ---- family: Dion has both wives, Stephanie is linked into it, strangers get no invented family
const dion = F.treeOf('dion'); ok(dion.spouses.map((r) => r.id).sort().join() === 'dina,elisa', 'Dion is married to both Dina and Elisa');
ok(F.treeOf('diondre').parents.map((r) => r.id).sort().join() === 'dina,dion' && F.treeOf('dino').siblings[0].id === 'diondre', 'the boys: parents and brother');
ok(F.treeOf('stephanie').parents.map((r) => r.id).sort().join() === 'dion,elisa', "Elisa is Stephanie's mother, Dion her stepfather");
ok(F.treeOf('malaysia').spouses[0].id === 'stephanie', "Malaysia is Stephanie's partner");
ok(!F.treeOf('atlas').known && /no family/i.test(F.treeOf('atlas').text), 'no invented family');

// ---- places: the ones he named all exist, each person has a home, nothing is on top of the tower
for (const id of ['wayne', 'batcave', 'latveria', 'chapel', 'studio', 'mansion', 'lab', 'dionMansion', 'box', 'tower']) ok(PL.placeById(id), 'place ' + id);
ok(PL.homeOf('batman').id === 'wayne' && PL.homeOf('doom').id === 'latveria' && PL.homeOf('muse1').id === 'studio' && PL.homeOf('dion').id === 'dionMansion', 'homes');
ok(PL.placeById('lab').big && PL.placeById('mansion').under === 'lab', "Stephanie's lab is a BIG underground level under the mansion");
ok(PL.placeById('wayne').under === 'batcave', 'the Batcave is under Wayne Manor');
ok(/computer and his phone/.test(PL.placeById('box').note) && !PL.PLACES.some((p) => p.owners.includes('burrus') && p.kind === 'mansion'), 'Burrus starts in a bare box, no mansion');
for (const a of PL.PLACES) for (const b of PL.PLACES) if (a.id < b.id && a.kind !== 'underground' && b.kind !== 'underground') ok(Math.hypot(a.at[0] - b.at[0], a.at[1] - b.at[1]) > 6, `${a.id}/${b.id} are not stacked`);
ok(RO.PLAYABLE.join() === 'burrus,dion', 'two playable characters');
for (const [id, f] of Object.entries(RO.PHOTOS)) ok(/^photo-\d+-\w+\.jpg$/.test(f), 'photo file name ' + id);
ok(Object.keys(RO.PHOTOS).length === 10, 'all ten reference photos are wired to a character');
ok(RO.everyoneWithBars().includes('batman') && RO.everyoneWithBars().includes('resident3') && RO.everyoneWithBars().includes('dion'), 'everyone gets both bars');

// ---- breaks / wandering
const peers = L.desksForFloor(2).map((d) => d.id);
for (const id of ['scribe', 'jarvis']) {
  const w = W.createWanderer(id, peers, 7); let orders = [], t = 0, guard = 0;
  while (w.trips < 3 && guard++ < 20000) {
    const o = W.tick(w, 0.5, false); t += 0.5;
    if (o && o.order === 'walk') { orders.push(o.stop.kind); W.arrive(w, 'stop'); }
    else if (o && o.order === 'home') W.arrive(w, 'home');
  }
  ok(w.trips >= 3 && orders.length >= 3, id + ' goes on breaks by themselves and comes back');
  ok(orders.every((k) => ['bar', 'lounge', 'whiteboard', 'window', 'handoff'].includes(k)), 'stops are break areas, the whiteboard, windows or a door');
}
const roamer = W.createWanderer('scribe', peers, 3); const kinds = new Set();
for (let i = 0; i < 400; i++) { const p = W.nextPlan('scribe', peers, roamer.r); kinds.add(p.stop.kind); ok(Number.isFinite(p.stop.x) && Number.isFinite(p.stop.z), 'finite stop'); if (p.stop.kind === 'handoff') ok(p.stop.to !== 'scribe' && peers.includes(p.stop.to), 'hand-off goes to someone else'); }
ok(['bar', 'whiteboard', 'window', 'handoff'].every((k) => kinds.has(k)), 'a roamer visits the break area, whiteboard, windows and someone\'s door');
const busy = W.createWanderer('scribe', peers, 5); let got = null; for (let i = 0; i < 100; i++) got = got || W.tick(busy, 1, true);
ok(!got, 'a persona in the middle of a job never gets up for a break');
const held = W.createWanderer('scribe', peers, 5); W.hold(held); ok(W.tick(held, 1000, false) === null, 'a dragged persona is not sent anywhere'); W.drop(held, 1, 1, 2); ok(held.state === 'there' && W.tick(held, 3, false).order === 'home', 'dropped, stays a moment, then goes back');
ok(W.hasOwnOffice('ara') && !W.hasOwnOffice('scribe'), 'office owners vs roamers');

// ---- progress board
const rows = B.boardRows([{ personaName: 'J.A.R.V.I.S.', title: 'Fix the thing', percent: 40.4, current: 'tests', status: 'running' }, { personaName: 'R.O.G.U.E.', title: 'Clip scan', percent: null }, { title: '' }, null]);
ok(rows.rows.length === 2 && rows.rows[0].who === 'JARVIS' && rows.rows[0].percent === 40 && rows.rows[1].percent === null, 'board rows');
ok(B.boardRows([]).empty && B.boardRows(null).empty && B.boardRows(Array.from({ length: 12 }, (_, i) => ({ title: 't' + i, percent: 1 }))).more === 5, 'empty and overflow');
ok(!/worker/i.test(JSON.stringify(rows)), 'the board never says worker');

// ---- chat bubble placement: beside the persona, on screen, never covering them
const scr = { w: 390, h: 800 };
for (const a of [{ x: 40, y: 300 }, { x: 350, y: 300 }, { x: 195, y: 20 }, { x: 195, y: 790 }, { x: NaN, y: NaN }]) {
  const b = BU.placeBubble(a, scr);
  ok(b.x >= 0 && b.y >= 0 && b.x + b.w <= scr.w && b.y + b.h <= scr.h, 'bubble stays on screen for ' + JSON.stringify(a));
  if (Number.isFinite(a.x)) ok(a.x < b.x || a.x > b.x + b.w, 'bubble does not cover the persona ' + JSON.stringify(a));
}
ok(BU.bubbleMessages([{ role: 'user', content: ' hi ' }, { role: 'system', content: 'x' }, { role: 'assistant', content: '' }, { role: 'assistant', content: 'yo', id: 2 }]).length === 2, 'only real chat lines');
ok(BU.bubbleMessages(Array.from({ length: 500 }, (_, i) => ({ role: 'user', content: 'm' + i }))).length === 200, 'full conversation (long cap, scrolls)');

// ---- Mr. Burrus's loop: walk the city, take the elevator up, talk to the team, leave, go home
let b = BF.run(BF.LOOP); ok(!b.error && b.at === 'home' && b.rides === 2, 'the whole loop runs: street, elevator up, office, elevator down, street, home');
ok(BF.go(BF.create('home'), 'office').error && BF.go(BF.create('street'), 'office').error && BF.go(BF.create('office'), 'home').error, 'no teleporting: he has to use the elevator');
ok(BF.nearestTalker({ x: 0, z: 0 }, [{ id: 'a', x: 1, z: 1 }, { id: 'b', x: 9, z: 0 }]).id === 'a' && BF.nearestTalker({ x: 0, z: 0 }, [{ id: 'b', x: 9, z: 0 }]) === null && BF.nearestTalker({ x: 0, z: 0 }, null) === null, 'talk to the nearest person he passes');
console.log(`test-game-office: ${n} checks passed`);
