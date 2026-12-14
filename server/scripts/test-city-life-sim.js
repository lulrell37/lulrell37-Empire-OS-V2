// node server/scripts/test-city-life-sim.js — Empire City's life sim (scratch/office-look3/src/sim.js): the family tree and
// Dion's canon family, the relationship-to-family path, pregnancy and birth, life stages and aging (auto + manual), raising
// kids, goals, jobs, the street path, Batman patrols, the lab, property, cars, and the money rule (the game's own cash only).
const assert = require('assert');
const path = require('path');
const { pathToFileURL } = require('url');
const SRC = path.join(__dirname, '..', '..', 'scratch', 'office-look3', 'src');
const imp = (f) => import(pathToFileURL(path.join(SRC, f)).href);

(async () => {
  const S = await imp('sim.js');
  const { Life } = await imp('life.js');
  let T = 1_800_000_000_000; const now = () => T;
  let rolls = []; const rand = () => (rolls.length ? rolls.shift() : 0.5);
  const mk = (state) => { const L = new Life({ linked: false }, () => {}); if (state) L.merge(state); return { L, sim: new S.Sim(L, { now, rand }) }; };
  let { L, sim } = mk();
  const realMoney = JSON.stringify(L.s.money);

  // ---- canon: Dion married to Elisa and Dina; DeAndre and Dino are Dina's and Dion's; Stephanie is Elisa's daughter
  const rel = (a, b) => sim.relation(a, b);
  assert.strictEqual(rel('dion', 'elisa'), 'husband'); assert.strictEqual(rel('elisa', 'dion'), 'wife'); assert.strictEqual(rel('dina', 'dion'), 'wife');
  assert.strictEqual(rel('dina', 'deandre'), 'mother'); assert.strictEqual(rel('dion', 'dino'), 'father'); assert.strictEqual(rel('deandre', 'dino'), 'brother');
  assert.strictEqual(rel('elisa', 'stephanie'), 'mother'); assert.strictEqual(rel('stephanie', 'elisa'), 'daughter');
  assert.strictEqual(rel('dion', 'stephanie'), 'stepdad', 'Dion is Stephanie\'s stepdad');
  assert.strictEqual(rel('stephanie', 'dion'), 'stepdaughter');
  assert.strictEqual(rel('deandre', 'stephanie'), 'stepbrother', 'DeAndre is her stepbrother'); assert.strictEqual(rel('dino', 'stephanie'), 'stepbrother');
  assert.strictEqual(rel('stephanie', 'dino'), 'stepsister');
  assert.strictEqual(rel('tarell', 'dion'), '', 'no invented relation');
  for (const id of ['elisa', 'dina', 'deandre', 'dino']) assert.strictEqual(sim.person(id).home, 'dion', id + ' lives with Dion in the suburbs');
  assert.strictEqual(sim.person('deandre').stage, 'teen'); assert.strictEqual(sim.person('dino').stage, 'child');
  const tree = sim.tree(); assert(tree.nodes.length >= 8 && tree.unions.some((u) => u.a === 'dina' && u.b === 'dion' && u.stage === 'married'));
  // blood and step family never get romance options
  L.s.player = 'dion'; assert.deepStrictEqual(sim.romanceOptions({ id: 'stephanie', name: 'S' }), [], 'stepdad / stepdaughter: no romance');
  L.s.player = 'tarell';
  assert.deepStrictEqual(sim.romanceOptions({ id: 'dino', name: 'Dino' }), [], 'a child: never');

  // ---- an old save (no sim) gets the canon family; a save that lost someone gets them back, his own changes kept
  const old = S.ensureSim(undefined, T); assert(old.people.elisa && old.bonds['dina|dion']);
  const partial = S.ensureSim({ people: { dino: { id: 'dino', name: 'Dino', gender: 'm', stage: 'teen', parents: ['dion', 'dina'] } }, settings: { aging: 'auto' } }, T);
  assert.strictEqual(partial.people.dino.stage, 'teen', 'his aged-up Dino kept'); assert(partial.people.elisa, 'Elisa restored');
  assert.strictEqual(partial.settings.aging, 'auto');
  assert.strictEqual(S.ensureSim({ settings: { aging: 'nonsense', speed: 'warp' } }).settings.aging, 'manual', 'bad settings fall back');
  // two devices: a baby born on one is never lost when the other saves
  const a = S.ensureSim({}, T), b = S.ensureSim({}, T + 5); a.people.kid_x = { id: 'kid_x', name: 'X', stage: 'baby', parents: [] }; a.lastTick = T; b.lastTick = T + 5;
  assert(S.mergeSim(a, b).people.kid_x, 'merge keeps everyone');

  // ---- the path: date -> steady -> propose -> marry -> move in -> baby -> birth
  const target = { id: 'resident1', name: 'Kayla', gender: 'female' };
  let r = L.rel('resident1'); r.friend = 20; r.romance = 10;
  assert.deepStrictEqual(sim.romanceOptions(target), [], 'no romance before a spark');
  r.romance = 35; assert(sim.romanceOptions(target).some((o) => o.rom === 'date'));
  assert.strictEqual(sim.romance(target, 'propose').ok, false, 'cannot skip to proposing');
  rolls = [0.01]; assert(sim.romance(target, 'date').ok); assert.strictEqual(sim.bondLabel('tarell', 'resident1'), 'Dating');
  assert.strictEqual(sim.person('resident1').gender, 'f', 'the person she was is adopted into the sim with her gender');
  r.romance = 60; rolls = [0.01]; assert(sim.romance(target, 'steady').ok);
  r.romance = 80; r.friend = 60; rolls = [0.01]; assert(sim.romance(target, 'propose').ok);
  const m = sim.romance(target, 'marry'); assert(m.ok && m.fade, 'wedding fades the screen');
  assert.strictEqual(rel('tarell', 'resident1'), 'husband');
  rolls = [0.5, 0.9]; let bb = sim.romance(target, 'baby'); assert(bb.fade && !sim.s.pregnancies.length, 'no baby on a miss');
  rolls = [0.5, 0.1]; bb = sim.romance(target, 'baby'); assert(/pregnant/.test(bb.text)); assert.strictEqual(sim.s.pregnancies[0].mother, 'resident1');
  assert(/already expecting/.test(sim.romance(target, 'baby').text), 'one pregnancy at a time');
  assert.strictEqual(sim.haveBaby('resident1', 'Nova', 'f').ok, false, 'not due yet');
  T += 2 * 864e5 + 1; const ev = sim.tick(); assert(ev.some((e) => /ready to have the baby/.test(e)));
  const born = sim.haveBaby('resident1', 'Nova <b>', 'f'); assert(born.ok);
  const baby = sim.person(born.id); assert.strictEqual(baby.stage, 'baby'); assert.deepStrictEqual(baby.parents, ['resident1', 'tarell']);
  assert.strictEqual(baby.name, 'Nova <b>', 'name stored raw; the panel escapes it');
  assert.strictEqual(rel('tarell', born.id), 'father');
  assert(sim.goal().done['family:baby'] && sim.goal().done['family:married'], 'family goals ticked');
  // same-sex couple: no pregnancy, adoption instead
  L.s.player = 'tarell'; const t2 = { id: 'npc_m', name: 'Marcus', gender: 'male' }; const r2 = L.rel('npc_m'); r2.romance = 40; r2.friend = 30;
  rolls = [0.01]; sim.romance(t2, 'date'); r2.romance = 60; rolls = [0.01]; sim.romance(t2, 'steady'); rolls = [0.01];
  assert(/adopt/.test(sim.romance(t2, 'baby').text));
  assert.strictEqual(sim.romanceOptions({ id: '../../x', name: 'x' }).length >= 0, true);
  assert.strictEqual(sim.adopt('../bad id', 'x'), null, 'unsafe ids refused');

  // ---- life stages, manual and auto aging
  assert.strictEqual(sim.s.settings.aging, 'manual', 'manual by default: canon ages stay put');
  T += 30 * 864e5; sim.tick(); assert.strictEqual(sim.person('dino').stage, 'child', 'manual: nobody ages on the clock');
  assert(/toddler/.test(sim.ageUp(born.id))); assert.strictEqual(sim.person(born.id).stage, 'toddler');
  sim.setAging('auto', 'fast'); T += 3 * 36e5 + 10; sim.tick(); assert.strictEqual(sim.person(born.id).stage, 'child', 'auto: 3 life days on fast = child');
  sim.setAging('manual'); const e = sim.person('tarell'); e.stage = 'elder'; assert(/already an elder/.test(sim.ageUp('tarell'))); e.stage = 'adult';
  for (const st of S.STAGES) assert(st.scale > 0 && st.scale <= 1);

  // ---- raising kids
  const kid = born.id; assert(sim.raiseOptions(kid).some((o) => o.raise === 'homework'));
  for (let i = 0; i < 3; i++) sim.raise(kid, 'homework'); assert.strictEqual(sim.person(kid).kid.grade, 'A');
  assert.strictEqual(sim.raise('tarell', 'feed').ok, false, 'adults are not raised');
  sim.ageUp(kid); assert(sim.goal().done['family:raise'], 'raised to a teen');

  // ---- jobs: game cash only
  const cash0 = sim.cash(); assert.strictEqual(sim.work(10).ok, false);
  assert(sim.apply('office').ok); assert.strictEqual(sim.work(20).ok, false, 'off shift');
  let w = sim.work(10); assert(w.ok && sim.cash() === cash0 + 90, w.text);
  assert.strictEqual(sim.work(11).ok, false, 'once a day');
  for (let i = 0; i < 6; i++) { T += 864e5; sim.work(10); } assert(sim.job().level >= 1, 'promoted');
  assert.strictEqual(sim.apply('nope').ok, false);
  assert(sim.onShift(1, 'tarell') === false); sim.apply('security'); assert(sim.onShift(1) && sim.onShift(19) && !sim.onShift(10), 'overnight shift wraps');

  // ---- the street: police, jail, rep, heat; only out on the street, not for kids
  assert.strictEqual(sim.crime('sell', 12, 'city').ok, false, 'night only');
  assert.strictEqual(sim.crime('steal', 12, 'office').ok, false, 'not in the office');
  assert.strictEqual(sim.crime('rob', 12, 'city').ok, false, 'needs rep');
  rolls = [0.99, 0.5]; let c = sim.crime('steal', 12, 'city'); assert(c.ok && c.take > 0);
  rolls = [0.0]; c = sim.crime('steal', 12, 'city'); assert(c.caught && sim.inJail());
  assert.strictEqual(sim.work(10).ok, false, 'no work from a cell');
  sim.pay('tarell', 5000); assert(sim.bail().ok && !sim.inJail());
  rolls = [0.0]; sim.crime('steal', 12, 'city'); T += 30 * 36e5; assert(sim.tick().some((x) => /out of jail/.test(x)));
  const heat = sim.street().heat; T += 10 * 36e5; sim.tick(); assert(sim.street().heat < heat || heat === 0, 'heat cools');
  L.s.player = 'tarell'; const kidPlayer = sim.person('tarell'); kidPlayer.stage = 'child'; assert.strictEqual(sim.crime('steal', 12, 'city').ok, false, 'kids do not do crime'); kidPlayer.stage = 'adult';

  // ---- Batman patrols and the lab
  rolls = [0, 0, 0, 0]; const pt = sim.startPatrol(22); assert(pt.ok && pt.crimes.length === 3);
  assert.strictEqual(sim.startPatrol(22).ok, false, 'one patrol at a time');
  for (const cr of pt.crimes) { rolls = [0.01]; sim.stopCrime(cr.id); }
  assert(!sim.heroOf().patrol && sim.heroOf().stops === 3); assert(sim.s.goals.tarell.done['hero:stop3']);
  assert.strictEqual(sim.experiment('serum').ok, false, 'advanced needs skill');
  for (let i = 0; i < 12; i++) assert(sim.experiment('chem').ok);
  assert(sim.skillLv('tarell', 'science') >= 7 && sim.experimentOptions().some((o) => o.k === 'serum'));
  assert(L.rel('stephanie').friend > 0, 'working with her builds the friendship');

  // ---- property and cars
  sim.s.cash.tarell = 100; assert.strictEqual(sim.buy('starter').ok, false, 'not enough');
  sim.s.cash.tarell = 100000; assert(sim.buy('family', 'resident1').ok); assert(sim.s.goals.tarell.done['romance:house']);
  assert.strictEqual(sim.buy('family', 'resident1').ok, false, 'no double buy');
  assert.strictEqual(sim.buy('estate', 'dina').ok, false, 'buy together only with a partner');
  sim.pay('tarell', 60000); assert(sim.buyCar('coupe').ok && sim.car().model === 'coupe');
  sim.park({ area: 'suburbs', x: 1, z: 2, yaw: 0 }); assert.strictEqual(sim.car().parked.x, 1);
  const rent0 = sim.cash(); sim.buy('corner'); const rent1 = sim.cash(); T += 864e5; sim.tick(); assert(sim.cash() > rent1 && rent1 < rent0, 'rental income');

  // ---- goals: switching keeps progress
  sim.setAspiration('hero'); assert(sim.progress().find((p) => p.k === 'stop3').done);
  sim.setAspiration('nope'); assert.strictEqual(sim.goal().asp, 'hero');

  // ---- THE MONEY RULE: his real pocket and bank never moved
  assert.strictEqual(JSON.stringify(L.s.money), realMoney, 'real money untouched by jobs, crime, houses, cars, bail');
  const src = require('fs').readFileSync(path.join(SRC, 'sim.js'), 'utf8');
  assert(!/\.money\b|setMoney/.test(src.replace(/^\/\/.*$/gm, '')), 'sim.js never touches life.s.money');
  // the save round-trips as JSON
  const again = mk(JSON.parse(JSON.stringify(L.s))); assert.strictEqual(again.sim.person(born.id).name, 'Nova <b>');
  // the panel's persona genders match the app's table
  const app = require('fs').readFileSync(path.join(__dirname, '..', '..', 'src', 'personas', 'personas.js'), 'utf8').match(/PERSONA_GENDER=(\{[^}]*\})/)[1];
  const ui = require('fs').readFileSync(path.join(SRC, 'simui.js'), 'utf8').match(/PERSONA_GENDER = (\{[^}]*\})/)[1];
  assert.strictEqual(ui, app, 'simui.js PERSONA_GENDER drifted from src/personas/personas.js');
  console.log('test-city-life-sim: all passed');
})().catch((e) => { console.error(e); process.exit(1); });
