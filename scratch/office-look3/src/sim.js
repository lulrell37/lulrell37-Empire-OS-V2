// The life sim on top of life.js (owner, 2026-12-13: "Like Sims, you can create, you can have a character, go talk to people,
// build relationships, live together, have kids, raise them... get a job, sell drugs, steal, rob... Have a car, drive." and
// "Dion is supposed to have two wives. Elisa and Dina. And he has two children, DeAndre and Dino, which is Dina's children.
// Stephanie is Elisa's daughter."). Pure data and rules, no three.js and no DOM, so node tests run it as is
// (node server/scripts/test-city-life-sim.js). Everything lives in life.s.sim, part of the one game save.
//
// MONEY RULE: life.s.money is his real pocket and bank (he or A.R.A. / A.T.L.A.S. sets it). Nothing here ever reads it to
// pay or writes it. Jobs, crime, houses and cars use `cash`: Empire City dollars, the game's own money, per character.

export const STAGES = [
  // id, label, life days in this stage, years shown at its start and end, scale of the body, needs that apply
  { id: 'baby', label: 'Baby', days: 2, y0: 0, y1: 1, scale: 0.32 },
  { id: 'toddler', label: 'Toddler', days: 3, y0: 1, y1: 4, scale: 0.5 },
  { id: 'child', label: 'Child', days: 7, y0: 4, y1: 13, scale: 0.64 },
  { id: 'teen', label: 'Teen', days: 7, y0: 13, y1: 20, scale: 0.88 },
  { id: 'youngadult', label: 'Young adult', days: 14, y0: 20, y1: 35, scale: 1 },
  { id: 'adult', label: 'Adult', days: 20, y0: 35, y1: 65, scale: 1 },
  { id: 'elder', label: 'Elder', days: Infinity, y0: 65, y1: 99, scale: 0.97 },
];
export const STAGE_IDS = STAGES.map((s) => s.id);
export const STAGE_NEEDS = {
  baby: ['hunger', 'energy', 'hygiene', 'social'],
  toddler: ['hunger', 'energy', 'hygiene', 'fun', 'social'],
  child: ['hunger', 'energy', 'bladder', 'hygiene', 'fun', 'social'],
};
const ADULTISH = new Set(['youngadult', 'adult', 'elder']);
export const isAdult = (p) => !!p && ADULTISH.has(p.stage);
export const canRomance = (p) => !!p && (ADULTISH.has(p.stage));
// Auto aging speed: real milliseconds per life day. Manual = only on a birthday (cake).
export const AGING = { slow: 7 * 864e5, normal: 864e5, fast: 36e5 };
const DAY = 864e5;

// ---- people. Bodies are the photo-built rigged ones (assets/models/characters); `body` names the GLB, scaled by stage.
// Personas keep their own office body; family members have their own.
const CANON = [
  { id: 'tarell', name: 'Mr. Burrus', gender: 'm', stage: 'adult', playable: true, home: 'tarell' },
  { id: 'dion', name: 'Dion', gender: 'm', stage: 'adult', playable: true, home: 'dion' },
  { id: 'elisa', name: 'Elisa', gender: 'f', stage: 'adult', home: 'dion', body: 'elisa' },
  { id: 'dina', name: 'Dina', gender: 'f', stage: 'adult', home: 'dion', body: 'dina' },
  { id: 'deandre', name: 'DeAndre', gender: 'm', stage: 'teen', home: 'dion', body: 'deandre', parents: ['dion', 'dina'] },
  { id: 'dino', name: 'Dino', gender: 'm', stage: 'child', home: 'dion', body: 'dino', parents: ['dion', 'dina'] },
  { id: 'stephanie', name: 'S.T.E.P.H.A.N.I.E.', gender: 'f', stage: 'youngadult', persona: 'stephanie', home: 'mansion', body: 'stephanie', parents: ['elisa'] },
  // Dec 11 canon (worker #405-408's family.js): Malaysia is her girlfriend, living with her in the mansion
  { id: 'malaysia', name: 'Malaysia', gender: 'f', stage: 'youngadult', home: 'mansion' },
];
// Dion is married to both (owner, 2026-12-11: "a three-way relationship"); Elisa and Dina are each other's sister-wives.
// Elisa and Dina are partners in it too (living together; married to Dion, not to each other).
const CANON_BONDS = [['dion', 'elisa', 'married'], ['dion', 'dina', 'married'], ['elisa', 'dina', 'steady'], ['stephanie', 'malaysia', 'steady']];
export const BOND_STAGES = ['none', 'dating', 'steady', 'engaged', 'married'];
const BOND_LABEL = { none: '', dating: 'Dating', steady: 'Going steady', engaged: 'Engaged', married: 'Married' };

// ---- careers: pay is Empire City dollars per shift; four levels each
export const CAREERS = {
  office: { name: 'Empire Digital', where: 'Empire Tower', start: 9, end: 17, skill: 'logic', levels: [['Intern', 90], ['Associate', 160], ['Manager', 260], ['Director', 420]] },
  barista: { name: 'Coffee bar', where: 'downtown', start: 6, end: 14, skill: 'charisma', levels: [['Barista', 70], ['Shift lead', 110], ['Manager', 170], ['Owner', 280]] },
  mechanic: { name: 'Auto shop', where: 'downtown', start: 8, end: 16, skill: 'mechanical', levels: [['Apprentice', 85], ['Mechanic', 150], ['Master tech', 240], ['Shop owner', 390]] },
  security: { name: 'Security', where: 'downtown', start: 18, end: 2, skill: 'fitness', levels: [['Guard', 95], ['Supervisor', 150], ['Chief', 230], ['Head of security', 360]] },
  lab: { name: "S.T.E.P.H.A.N.I.E.'s lab", where: 'Empire Wood', start: 10, end: 18, skill: 'science', levels: [['Lab assistant', 110], ['Researcher', 190], ['Lead scientist', 320], ['Director of research', 520]] },
  chef: { name: 'Restaurant', where: 'downtown', start: 15, end: 23, skill: 'cooking', levels: [['Line cook', 80], ['Sous chef', 140], ['Head chef', 230], ['Celebrity chef', 380]] },
};
export const SKILLS = ['logic', 'charisma', 'fitness', 'science', 'cooking', 'mechanical', 'street'];
// ---- property for sale (Empire City dollars). Owned houses can be moved into; homes 'tarell' and 'dion' already exist.
export const PROPERTY = {
  starter: { name: 'Starter home, The Suburbs', price: 18000, area: 'suburbs' },
  townhouse: { name: 'Downtown townhouse', price: 42000, area: 'city' },
  family: { name: 'Family house with a yard, The Suburbs', price: 65000, area: 'suburbs' },
  estate: { name: 'Estate in Empire Wood', price: 240000, area: 'empirewood' },
  corner: { name: 'Corner store, downtown (rental income)', price: 30000, area: 'city', income: 120 },
};
export const CARS = {
  sedan: { name: 'Sedan', price: 0, speed: 26, color: '#1c2233' },
  coupe: { name: 'Sports coupe', price: 38000, speed: 34, color: '#b0121b' },
  suv: { name: 'SUV', price: 26000, speed: 24, color: '#2d2f33' },
};

// ---- aspirations (Sims-style life goals): milestones are checked from the state; each pays aspiration points
export const ASPIRATIONS = {
  family: { name: 'Big Happy Family', icon: '👨‍👩‍👧‍👦', reward: 'Nurturer: kids learn skills twice as fast',
    steps: [['partner', 'Be in a relationship'], ['movein', 'Live with your partner'], ['married', 'Get married'], ['baby', 'Have a baby'], ['raise', 'Raise a child to a teen'], ['three', 'Have three children']] },
  romance: { name: 'Soulmate', icon: '💞', reward: 'Charmer: romance moves faster',
    steps: [['date', 'Go on a date'], ['steady', 'Go steady'], ['engaged', 'Get engaged'], ['married', 'Get married'], ['house', 'Buy a house together']] },
  career: { name: 'Top of the Ladder', icon: '💼', reward: 'Workaholic: +25% pay',
    steps: [['job', 'Get a job'], ['shift5', 'Work 5 shifts'], ['promo1', 'Get promoted'], ['top', 'Reach the top level']] },
  wealth: { name: 'Mansion Baron', icon: '💰', reward: 'Investor: +10% on property income',
    steps: [['k10', 'Have $10,000 Empire City dollars'], ['own', 'Own a property'], ['k100', 'Have $100,000'], ['estate', 'Own an estate']] },
  street: { name: 'Street Empire', icon: '🌃', reward: 'Kingpin: less heat from every job',
    steps: [['first', 'Pull off a street job'], ['rep25', 'Street rep 25'], ['rep60', 'Street rep 60'], ['clean', 'Make $20,000 on the street'], ['boss', 'Street rep 100']] },
  hero: { name: "Gotham's Finest", icon: '🦇', reward: 'Vigilante: patrols pay double hero points',
    steps: [['patrol', 'Patrol with Batman'], ['stop3', 'Stop 3 crimes'], ['fit5', 'Fitness skill 5'], ['stop15', 'Stop 15 crimes'], ['legend', 'Hero rep 100']] },
  science: { name: 'Mad Scientist', icon: '🧪', reward: 'Genius: experiments never blow up',
    steps: [['exp1', 'Run an experiment with S.T.E.P.H.A.N.I.E.'], ['sci3', 'Science skill 3'], ['exp10', 'Run 10 experiments'], ['break', 'Make a breakthrough'], ['sci10', 'Science skill 10']] },
};

// ---- the street (owner's words: "sell drugs, steal, rob"). Pure game mechanics: no real-world how-to anywhere.
export const STREET = {
  sell: { label: '💊 Sell product on the corner', pay: [120, 420], heat: 14, rep: 3, risk: 0.10, night: true },
  steal: { label: '👜 Steal (pickpocket)', pay: [40, 220], heat: 9, rep: 2, risk: 0.14 },
  car: { label: '🚗 Break into a car', pay: [150, 600], heat: 18, rep: 4, risk: 0.18 },
  rob: { label: '🔫 Rob a store', pay: [800, 3200], heat: 38, rep: 9, risk: 0.30, minRep: 15 },
  heist: { label: '💎 Pull a heist', pay: [6000, 22000], heat: 70, rep: 22, risk: 0.45, minRep: 55 },
};
// Lab experiments with S.T.E.P.H.A.N.I.E. (owner: "Do experiments in the lab with Stephanie")
export const EXPERIMENTS = {
  chem: { label: '⚗️ Chemistry: mix a compound', skill: 'science', hours: 1, lines: ['The flask turns gold. S.T.E.P.H.A.N.I.E. writes it down.', 'A clean reaction. "Textbook," she says.', 'It foams over the bench. She laughs and hands you a towel.'] },
  bio: { label: '🧬 Biology: study the samples', skill: 'science', hours: 1, lines: ['Under the scope the cells divide. She explains every step.', 'You catalog six samples. She checks your notes and nods.'] },
  physics: { label: '⚛️ Physics: run the accelerator', skill: 'logic', hours: 1.5, lines: ['The ring hums up to speed. Clean data on the first run.', 'A spike on the readout. "Run it again," she says. Second run: perfect.'] },
  robot: { label: '🤖 Robotics: program a drone', skill: 'mechanical', hours: 1.5, lines: ['The drone lifts off and holds a hover. She high-fives you.', 'It crashes into a shelf. "Data is data," she says.'] },
  serum: { label: '💉 Serum trial (advanced)', skill: 'science', hours: 2, minSkill: 4, lines: ['The serum glows blue. Promising.', 'Not stable yet. She makes a note for tomorrow.'] },
};
// Patrol with Batman (owner: "Maybe I can fight crime with Batman")
export const CRIMES = [
  ['Mugging in an alley', 'A man is being robbed at knifepoint.'], ['Car theft', 'Someone is jimmying a car door.'],
  ['Store robbery', 'A clerk has their hands up behind the counter.'], ['Street fight', 'A brawl is spilling into the road.'],
  ['Break-in', 'A window is smashed on a dark townhouse.'], ['Hostage standoff', 'A gunman is holding a hostage on a rooftop.'],
];

// ---- where things happen in the world (owner, 2026-12-13: jobs and crime out in the city, not only from the panel). Each `at`
// is snapped to the nearest walkable point of its area when the game builds the sign; the Life panel still works anywhere.
export const WORKPLACES = {
  office: { area: 'city', at: [33, -4], sign: '💼 EMPIRE DIGITAL · STAFF' },
  barista: { area: 'city', at: [16, 6], sign: '☕ COFFEE BAR · NOW HIRING' },
  mechanic: { area: 'city', at: [76, 6], sign: '🔧 AUTO SHOP · NOW HIRING' },
  security: { area: 'city', at: [-54, -25], sign: '🛡 SECURITY OFFICE' },
  chef: { area: 'city', at: [36, 6], sign: '🍽 RESTAURANT · KITCHEN DOOR' },
  lab: { area: 'empirewood', at: [433, 15], sign: "🧪 S.T.E.P.H.A.N.I.E.'S LAB · STAFF" },
};
export const STREET_SPOTS = [
  { id: 'corner', area: 'city', at: [4, 46], sign: '🌃 THE CORNER', kinds: ['sell'] },
  { id: 'plaza', area: 'city', at: [-46, -3], sign: '👜 BUSY SIDEWALK', kinds: ['steal'] },
  { id: 'lot', area: 'city', at: [97, 22], sign: '🚗 PARKING LOT', kinds: ['car'] },
  { id: 'store', area: 'city', at: [117, 6], sign: '🏪 CORNER STORE', kinds: ['rob'] },
  { id: 'jeweler', area: 'city', at: [25, -104], sign: '💎 JEWELER', kinds: ['heist'] },
  { id: 'suburb', area: 'suburbs', at: [30, 150], sign: '🌙 BACK STREET', kinds: ['sell', 'steal', 'car'] },
];
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const rnd = (r, a, b) => Math.round(a + r() * (b - a));
const key2 = (a, b) => [a, b].sort().join('|');
// ids come from the game (npc:<name>, actor:<id>, persona ids); never an object's own key names
const SAFE_ID = /^(?!(__proto__|constructor|prototype)$)[\w:. '-]{1,60}$/;

export function blankSim(now = Date.now()) {
  const people = {};
  for (const p of CANON) people[p.id] = mkPerson(p, now);
  const bonds = {};
  for (const [a, b, st] of CANON_BONDS) bonds[key2(a, b)] = { stage: st, since: now, livesTogether: true, canon: true };
  return {
    v: 1, canonV: 1, settings: { aging: 'manual', speed: 'normal' }, people, bonds, pregnancies: [],
    cash: { tarell: 500, dion: 500 }, jobs: {}, street: {}, hero: {}, goals: { tarell: { asp: 'family', done: {}, points: 0 }, dion: { asp: 'family', done: {}, points: 0 } },
    stats: {}, property: [], cars: { tarell: { model: 'sedan', parked: null }, dion: { model: 'suv', parked: null } }, log: [], lastTick: now,
  };
}
function mkPerson(p, now) {
  const st = STAGES.find((s) => s.id === p.stage) || STAGES[4];
  return { id: p.id, name: p.name, gender: p.gender, stage: st.id, stageDay: Math.floor(st.days === Infinity ? 0 : st.days / 3), bornAt: now,
    parents: p.parents || [], home: p.home || null, body: p.body || null, persona: p.persona || null, playable: !!p.playable,
    skills: {}, kid: STAGE_IDS.indexOf(st.id) <= 2 ? { fed: 80, homework: 0, grade: 'C' } : null, canon: p.canon !== false };
}

// Bring an old or partial save up to date: canon people and Dion's marriages are always there (a save from before this
// change, or one that lost them, gets them back; his own later choices about them are kept).
export function ensureSim(s, now = Date.now()) {
  const b = blankSim(now);
  if (!s || typeof s !== 'object' || Array.isArray(s)) return b;
  const out = { ...b, ...s };
  for (const k of ['settings', 'cash', 'jobs', 'street', 'hero', 'goals', 'stats', 'cars']) out[k] = { ...b[k], ...(s[k] && typeof s[k] === 'object' && !Array.isArray(s[k]) ? s[k] : {}) };
  out.people = { ...(s.people && typeof s.people === 'object' ? s.people : {}) };
  for (const [id, p] of Object.entries(b.people)) if (!out.people[id] || typeof out.people[id] !== 'object') out.people[id] = p;
  for (const p of Object.values(out.people)) { if (!STAGE_IDS.includes(p.stage)) p.stage = 'adult'; p.parents = Array.isArray(p.parents) ? p.parents : []; p.skills = p.skills && typeof p.skills === 'object' ? p.skills : {}; }
  out.bonds = { ...(s.bonds && typeof s.bonds === 'object' ? s.bonds : {}) };
  for (const [k, v] of Object.entries(b.bonds)) if (!out.bonds[k]) out.bonds[k] = v;
  for (const k of ['pregnancies', 'property', 'log']) out[k] = Array.isArray(s[k]) ? s[k] : [];
  if (!['auto', 'manual'].includes(out.settings.aging)) out.settings.aging = 'manual';
  if (!AGING[out.settings.speed]) out.settings.speed = 'normal';
  return out;
}

// Two saves of the sim (this device and the server) joined: nobody is ever lost (a baby born on the phone stays when the
// computer saves), and for the rest the newer save wins.
export function mergeSim(a, b) {
  if (!a) return b; if (!b) return a;
  const newer = (Number(b.lastTick) || 0) >= (Number(a.lastTick) || 0) ? b : a, older = newer === a ? b : a;
  const out = { ...newer, people: { ...(older.people || {}), ...(newer.people || {}) }, bonds: { ...(older.bonds || {}), ...(newer.bonds || {}) } };
  const seen = new Set(); out.log = [...(older.log || []), ...(newer.log || [])].filter((e) => { const k = e.t + '|' + e.text; if (seen.has(k)) return false; seen.add(k); return true; }).sort((x, y) => x.t - y.t).slice(-200);
  return out;
}

export class Sim {
  constructor(life, opts = {}) {
    this.life = life; this.now = opts.now || (() => Date.now()); this.rand = opts.rand || Math.random; this.listeners = new Set();
    this.s = life.s.sim = ensureSim(life.s.sim, this.now());
  }
  // after life.load() replaced life.s
  reload() { this.s = this.life.s.sim = ensureSim(this.life.s.sim, this.now()); this.emit(); }
  on(f) { this.listeners.add(f); return () => this.listeners.delete(f); }
  emit() { for (const f of this.listeners) { try { f(this); } catch (e) {} } }
  save() { this.s.lastTick = this.now(); this.life.touch(); this.life.save(true); this.emit(); }
  note(text, who = this.me) { this.s.log.push({ t: this.now(), who, text }); this.s.log = this.s.log.slice(-200); return text; }
  get me() { return this.life.s.player; }
  person(id) { return this.s.people[id] || null; }
  name(id) { const p = this.person(id); if (p) return p.name; const r = this.life.s.rel[`${this.me}:${id}`]; return (r && r.name) || id; }
  // Make sure someone the player met (a persona, a city person) has a person record so they can be dated, married, have kids.
  adopt(id, name, gender) {
    if (!SAFE_ID.test(String(id || ''))) return null;
    if (this.s.people[id]) return this.s.people[id];
    const g = gender === 'f' || gender === 'female' ? 'f' : gender === 'm' || gender === 'male' ? 'm' : 'x';
    this.s.people[id] = { ...mkPerson({ id, name: String(name || id).slice(0, 40), gender: g, stage: 'youngadult' }, this.now()), canon: false };
    return this.s.people[id];
  }

  // ---- money: the game's own Empire City dollars, never his real money
  cash(who = this.me) { return Math.round(this.s.cash[who] || 0); }
  pay(who, amount) { this.s.cash[who] = Math.round((this.s.cash[who] || 0) + amount); }
  spend(who, amount) { if (this.cash(who) < amount) return false; this.pay(who, -amount); return true; }

  // ---- ages and stages
  stage(id) { const p = this.person(id); return STAGES.find((s) => s.id === (p && p.stage)) || STAGES[4]; }
  years(id) { const p = this.person(id); if (!p) return null; const st = this.stage(id); const f = st.days === Infinity ? Math.min(1, (p.stageDay || 0) / 30) : clamp((p.stageDay || 0) / st.days, 0, 1); return Math.floor(st.y0 + (st.y1 - st.y0) * f); }
  // One birthday: the next stage (the cake, or auto aging when a stage's days run out)
  ageUp(id) {
    const p = this.person(id); if (!p) return null;
    const i = STAGE_IDS.indexOf(p.stage); if (i < 0 || i >= STAGE_IDS.length - 1) return this.note(`${p.name} is already an elder.`);
    p.stage = STAGE_IDS[i + 1]; p.stageDay = 0;
    if (STAGE_IDS.indexOf(p.stage) <= 2) p.kid = p.kid || { fed: 80, homework: 0, grade: 'C' }; else if (p.kid) { p.grad = p.kid.grade; p.kid = null; }
    const st = this.stage(id);
    this.check();
    return this.note(`🎂 Happy birthday, ${p.name}! Now a${/^[aeiou]/i.test(st.label) ? 'n' : ''} ${st.label.toLowerCase()}.`);
  }
  // Called often (every few seconds) with the real time. Auto aging moves everyone along; pregnancies progress in real time
  // either way; the street heat cools; jail time runs out; property pays rent once a day.
  tick() {
    const now = this.now(), last = Number(this.s.lastTick) || now; const dt = Math.max(0, Math.min(now - last, 30 * DAY));
    this.s.lastTick = now; const out = [];
    if (this.s.settings.aging === 'auto' && dt > 0) {
      const per = AGING[this.s.settings.speed] || AGING.normal;
      for (const p of Object.values(this.s.people)) {
        p.ageAcc = (p.ageAcc || 0) + dt / per;
        while (p.ageAcc >= 1) { p.ageAcc -= 1; p.stageDay = (p.stageDay || 0) + 1; const st = this.stage(p.id); if (p.stageDay >= st.days) out.push(this.ageUp(p.id)); }
      }
    }
    for (const preg of this.s.pregnancies) if (!preg.ready && now >= preg.due) { preg.ready = true; out.push(this.note(`🤰 ${this.name(preg.mother)} is ready to have the baby. Open Life › Family.`, preg.mother)); }
    for (const [who, st] of Object.entries(this.s.street)) { st.heat = Math.max(0, (st.heat || 0) - dt / 36e5 * 6); if (st.jailUntil && now >= st.jailUntil) { st.jailUntil = 0; out.push(this.note(`🔓 ${this.name(who)} is out of jail.`, who)); } }
    const day = Math.floor(now / DAY);
    if (this.s.rentDay !== day) { if (this.s.rentDay != null) for (const pr of this.s.property) { const d = PROPERTY[pr.kind]; if (d && d.income) { const share = Math.round(d.income * (this.has(pr.owners[0], 'wealth') ? 1.1 : 1)); this.pay(pr.owners[0], share); } } this.s.rentDay = day; }
    for (const kid of Object.values(this.s.people)) if (kid.kid) kid.kid.fed = clamp((kid.kid.fed || 0) - dt / 36e5 * 4, 0, 100);
    if (out.length) this.check();
    return out.filter(Boolean);
  }
  setAging(mode, speed) { if (['auto', 'manual'].includes(mode)) this.s.settings.aging = mode; if (speed && AGING[speed]) this.s.settings.speed = speed; this.note(`Aging is ${this.s.settings.aging}${this.s.settings.aging === 'auto' ? ' (' + this.s.settings.speed + ')' : ' (birthday cakes)'}.`); return this.s.settings; }

  // ---- bonds: the relationship path. Romance and friendship numbers stay in life.js (the bars); the stage is here.
  bond(a, b) { const k = key2(a, b); return this.s.bonds[k] || (this.s.bonds[k] = { stage: 'none', since: 0, livesTogether: false }); }
  bondLabel(a, b) { const bd = this.s.bonds[key2(a, b)]; return bd ? BOND_LABEL[bd.stage] || '' : ''; }
  partners(id) { return Object.entries(this.s.bonds).filter(([k, v]) => v.stage !== 'none' && k.split('|').includes(id)).map(([k, v]) => ({ id: k.split('|').find((x) => x !== id) || id, ...v })); }
  related(a, b) {
    // blood family never date: parents, children, siblings, grandparents (a step-family isn't blood, but Dion's household
    // is still off limits to his own play: stepdad / stepchild too)
    const A = this.person(a), B = this.person(b); if (!A || !B) return false;
    const par = (p) => p.parents || [];
    if (par(A).includes(b) || par(B).includes(a)) return true;
    if (par(A).some((x) => par(B).includes(x))) return true;
    if (par(A).some((x) => par(this.person(x) || {}).includes(b)) || par(B).some((x) => par(this.person(x) || {}).includes(a))) return true;
    const spouses = (id) => this.partners(id).filter((q) => q.stage === 'married').map((q) => q.id);
    if (spouses(a).some((s) => par(B).includes(s)) || spouses(b).some((s) => par(A).includes(s))) return true;
    return false;
  }
  // Romance options for the social menu: each needs the stage before it and the numbers from life.js.
  romanceOptions(target) {
    const me = this.me, P = this.person(target.id) || null, r = this.life.rel(target.id), bd = this.s.bonds[key2(me, target.id)] || { stage: 'none' };
    const ok = !(P && !canRomance(P)) && !(P && this.related(me, target.id)) && !r.family && canRomance(this.person(me));
    if (!ok) return [];
    const o = [], at = BOND_STAGES.indexOf(bd.stage);
    if (at < 1 && r.romance >= 30) o.push({ label: '🌹 Ask on a date', rom: 'date' });
    if (at === 1 && r.romance >= 50) o.push({ label: '💕 Go steady', rom: 'steady' });
    if (at >= 2 && at < 3 && r.romance >= 70 && r.friend >= 45) o.push({ label: '💍 Propose', rom: 'propose' });
    if (at === 3) o.push({ label: '💒 Get married', rom: 'marry' });
    if (at >= 2 && !bd.livesTogether) o.push({ label: '🏠 Move in together', rom: 'movein' });
    if (at >= 2) o.push({ label: '🌙 Get intimate', rom: 'intimate' }, { label: '👶 Try for a baby', rom: 'baby' });
    if (at >= 1) o.push({ label: '💔 Break up', rom: 'breakup' });
    return o;
  }
  // Runs one step on the path; returns { ok, text, fade } (fade = the screen goes dark, Sims style: nothing explicit is shown)
  romance(target, step) {
    const me = this.me, id = target.id; if (!this.romanceOptions(target).some((o) => o.rom === step)) return { ok: false, text: "That isn't an option right now." };
    this.adopt(id, target.name, target.gender);
    const r = this.life.rel(id), bd = this.bond(me, id), mood = this.life.mood();
    const chance = clamp(0.45 + r.romance / 250 + r.friend / 500 + (mood.score > 0 ? 0.08 : mood.score < -3 ? -0.12 : 0) + (this.has(me, 'romance') ? 0.1 : 0), 0.05, 0.97);
    const roll = this.rand() < chance, n = target.name;
    const fx = (friend, rom, moodlet) => { r.friend = clamp(r.friend + friend, -100, 100); r.romance = clamp(r.romance + rom, 0, 100); if (moodlet) this.life.addMoodlet(moodlet); };
    let res;
    switch (step) {
      case 'date': if (roll) { bd.stage = 'dating'; bd.since = this.now(); fx(4, 10, 'flirt'); this.stat(me, 'dates'); res = { ok: true, text: `${n} says yes. You two are dating.` }; } else { fx(-2, -4, 'rejected'); res = { ok: false, text: `${n} isn't ready to date yet.` }; } break;
      case 'steady': if (roll) { bd.stage = 'steady'; fx(5, 10, 'kiss'); res = { ok: true, text: `It's official: you and ${n} are going steady.` }; } else { fx(-2, -5, 'rejected'); res = { ok: false, text: `"Let's slow down." ${n} wants more time.` }; } break;
      case 'propose': if (roll) { bd.stage = 'engaged'; fx(8, 12, 'kiss'); res = { ok: true, text: `💍 ${n} says YES. You're engaged.` }; } else { fx(-6, -10, 'rejected'); res = { ok: false, text: `${n} says "not yet." It stings.` }; } break;
      case 'marry': bd.stage = 'married'; bd.since = this.now(); bd.livesTogether = true; fx(10, 10, 'kiss'); res = { ok: true, fade: true, text: `💒 You and ${n} are married. The whole family came.` }; break;
      case 'movein': if (roll || bd.stage !== 'steady') { bd.livesTogether = true; const p = this.person(id); if (p && !p.playable) p.home = this.person(me).home; fx(4, 4, 'hugged'); res = { ok: true, text: `🏠 ${n} moves in with you.` }; } else { fx(-1, -3, 'rejected'); res = { ok: false, text: `${n} wants to wait before moving in.` }; } break;
      case 'intimate': fx(3, 6, 'kiss'); this.life.fill({ fun: 25, social: 20, energy: -10 }); res = { ok: true, fade: true, text: `🌙 You and ${n} spend the night together.` }; break;
      case 'baby': { fx(3, 6, 'kiss'); this.life.fill({ fun: 20, social: 20, energy: -10 });
        const P = this.person(id), M = this.person(me);
        const mother = M.gender === 'f' ? me : P && P.gender === 'f' ? id : null, father = mother === me ? id : me;
        if (!mother) { res = { ok: true, fade: true, text: `🌙 You and ${n} spend the night together. (Two dads: adopt a baby from Life › Family.)` }; break; }
        if (this.s.pregnancies.some((q) => q.mother === mother)) { res = { ok: true, fade: true, text: `🌙 A quiet night together. ${this.name(mother)} is already expecting.` }; break; }
        const elder = this.person(mother).stage === 'elder';
        if (!elder && this.rand() < 0.6) { this.s.pregnancies.push({ mother, father, start: this.now(), due: this.now() + 2 * DAY, ready: false }); this.stat(me, 'babiesTried'); res = { ok: true, fade: true, text: `🌙 A night together… and later, a positive test. ${this.name(mother)} is pregnant! The baby is due in 2 days (Life › Family).` }; }
        else res = { ok: true, fade: true, text: `🌙 A night together. No baby this time; try again another night.` };
        break; }
      case 'breakup': bd.stage = 'none'; bd.livesTogether = false; fx(-25, -40, 'argued'); res = { ok: true, text: `💔 You and ${n} are over.` }; break;
      default: return { ok: false, text: '' };
    }
    this.note(res.text); this.check(); this.save(); return res;
  }
  // Birth (or adoption). The baby joins the family tree, the parents' home and the goals.
  haveBaby(motherId, name, gender) {
    const i = this.s.pregnancies.findIndex((q) => q.mother === motherId && (q.ready || this.now() >= q.due));
    if (i < 0) return { ok: false, text: 'Not due yet.' };
    const q = this.s.pregnancies.splice(i, 1)[0];
    return this.newKid([q.mother, q.father], name, gender, `👶 ${this.name(q.mother)} had a baby`);
  }
  adoptBaby(parents, name, gender) { if (!this.spend(this.me, 500)) return { ok: false, text: 'Adoption costs $500 Empire City dollars.' }; return this.newKid(parents, name, gender, '👶 You adopted a baby'); }
  newKid(parents, name, gender, how) {
    const g = gender === 'f' ? 'f' : gender === 'm' ? 'm' : this.rand() < 0.5 ? 'f' : 'm';
    const nm = String(name || '').trim().slice(0, 30) || (g === 'f' ? 'Baby girl' : 'Baby boy');
    let id = 'kid_' + nm.toLowerCase().replace(/[^a-z0-9]+/g, '').slice(0, 16); if (id === 'kid_') id = 'kid_baby'; while (this.s.people[id]) id += Math.floor(this.rand() * 10);
    const home = (this.person(parents[0]) || {}).home || this.person(this.me).home;
    this.s.people[id] = { ...mkPerson({ id, name: nm, gender: g, stage: 'baby', parents: parents.filter(Boolean), home }, this.now()), canon: false, stageDay: 0, body: g === 'f' ? 'resident3' : 'dino' };
    for (const p of parents) this.stat(p, 'kids');
    const text = this.note(`${how}: ${nm}, a ${g === 'f' ? 'girl' : 'boy'}. Welcome to the family!`);
    this.check(); this.save(); return { ok: true, id, text };
  }
  // ---- raising kids (owner: "have kids, raise them"): feed, homework, teach a skill, play
  raiseOptions(kidId) {
    const k = this.person(kidId); if (!k || !k.kid) return [];
    const st = k.stage, o = [{ label: '🍼 Feed', raise: 'feed' }];
    if (st === 'baby') o.push({ label: '🤱 Cuddle', raise: 'cuddle' });
    if (st === 'toddler') o.push({ label: '🗣 Teach to talk', raise: 'talk' }, { label: '🚶 Teach to walk', raise: 'walk' }, { label: '🧸 Play', raise: 'play' });
    if (st === 'child') o.push({ label: '📚 Help with homework', raise: 'homework' }, { label: '🎓 Teach a skill', raise: 'teach' }, { label: '⚽ Play', raise: 'play' });
    return o;
  }
  raise(kidId, what) {
    const k = this.person(kidId); if (!k || !k.kid || !this.raiseOptions(kidId).some((o) => o.raise === what)) return { ok: false, text: "Can't do that now." };
    const me = this.me, fast = this.has(me, 'family') ? 2 : 1, r = this.life.rel(kidId); r.name = k.name; r.family = true; r.friend = clamp(r.friend + 4, -100, 100);
    let text;
    switch (what) {
      case 'feed': k.kid.fed = 100; text = `You feed ${k.name}. Happy and full.`; break;
      case 'cuddle': text = `${k.name} falls asleep on your chest.`; this.life.addMoodlet('hugged'); break;
      case 'talk': this.skill(kidId, 'charisma', 0.5 * fast); text = `${k.name} says a new word!`; break;
      case 'walk': this.skill(kidId, 'fitness', 0.5 * fast); text = `${k.name} takes a few wobbly steps.`; break;
      case 'play': this.life.fill({ fun: 15, social: 10 }); text = `You and ${k.name} play until you're both laughing.`; break;
      case 'homework': k.kid.homework = clamp((k.kid.homework || 0) + 34 * fast, 0, 100); k.kid.grade = k.kid.homework >= 90 ? 'A' : k.kid.homework >= 60 ? 'B' : 'C'; this.skill(kidId, 'logic', 0.4 * fast); text = `Homework done. ${k.name}'s grade: ${k.kid.grade}.`; break;
      case 'teach': { const sk = ['logic', 'charisma', 'fitness', 'science', 'cooking'][Math.floor(this.rand() * 5)]; this.skill(kidId, sk, 0.8 * fast); text = `You teach ${k.name} ${sk}. Level ${this.skillLv(kidId, sk)}.`; break; }
      default: return { ok: false, text: '' };
    }
    this.stat(me, 'raised'); this.note(text); this.check(); this.save(); return { ok: true, text };
  }
  // ---- skills (0..10)
  skill(who, sk, by) { const p = this.person(who); if (!p) return 0; p.skills[sk] = clamp((p.skills[sk] || 0) + by, 0, 10); return p.skills[sk]; }
  skillLv(who, sk) { const p = this.person(who); return Math.floor((p && p.skills[sk]) || 0); }
  stat(who, k, by = 1) { const st = this.s.stats[who] || (this.s.stats[who] = {}); st[k] = (st[k] || 0) + by; return st[k]; }

  // ---- jobs
  job(who = this.me) { return this.s.jobs[who] || null; }
  apply(career, who = this.me) {
    const c = CAREERS[career]; if (!c) return { ok: false, text: 'No such job.' };
    if (!isAdult(this.person(who)) && this.person(who).stage !== 'teen') return { ok: false, text: 'Too young to work.' };
    this.s.jobs[who] = { career, level: 0, perf: 0, shifts: 0, lastDay: null }; this.check(); this.save();
    return { ok: true, text: this.note(`💼 Hired: ${c.levels[0][0]} at ${c.name}. Shift ${hr(c.start)}-${hr(c.end)}.`) };
  }
  quit(who = this.me) { const j = this.job(who); if (!j) return { ok: false, text: 'No job to quit.' }; delete this.s.jobs[who]; this.save(); return { ok: true, text: this.note(`You quit ${CAREERS[j.career].name}.`) }; }
  onShift(hour, who = this.me) { const j = this.job(who); if (!j) return false; const c = CAREERS[j.career]; return c.start < c.end ? hour >= c.start - 1 && hour < c.end : hour >= c.start - 1 || hour < c.end; }
  // One shift (a Sims "rabbit hole": the screen fades while he's at work). Pay, performance, promotion.
  work(hour, who = this.me) {
    const j = this.job(who); if (!j) return { ok: false, text: 'Get a job first (Life › Job).' };
    if (this.inJail(who)) return { ok: false, text: "Can't work from a cell." };
    const day = Math.floor(this.now() / DAY); if (j.lastDay === day) return { ok: false, text: 'Already worked today. Come back tomorrow.' };
    if (!this.onShift(hour, who)) { const c = CAREERS[j.career]; return { ok: false, text: `Your shift is ${hr(c.start)}-${hr(c.end)}.` }; }
    const c = CAREERS[j.career], mood = this.life.mood(), sk = this.skillLv(who, c.skill);
    const gain = clamp(18 + sk * 3 + (mood.score > 0 ? 8 : mood.score < -3 ? -10 : 0), 4, 45);
    j.perf = clamp(j.perf + gain, 0, 100); j.shifts++; j.lastDay = day;
    const pay = Math.round(c.levels[j.level][1] * (this.has(who, 'career') ? 1.25 : 1)); this.pay(who, pay); this.skill(who, c.skill, 0.35);
    this.life.fill({ energy: -30, hunger: -25, fun: -15, social: 8 }, 'work');
    let text = `Shift done at ${c.name}: +$${pay}. Performance ${Math.round(j.perf)}%.`;
    if (j.perf >= 100 && j.level < c.levels.length - 1) { j.level++; j.perf = 20; text += ` 🎉 Promoted to ${c.levels[j.level][0]}!`; this.stat(who, 'promos'); }
    this.note(text, who); this.check(); this.save(); return { ok: true, text, hours: (c.end - c.start + 24) % 24 || 8 };
  }

  // What a workplace sign offers (tap it in the city): work your shift if it's your job, else apply. Pure: {text, opts}.
  workplaceMenu(career, hour, who = this.me) {
    const c = CAREERS[career]; if (!c) return { text: '', opts: [] };
    const p = this.person(who), j = this.job(who), shift = `Shift ${hr(c.start)}-${hr(c.end)}, $${c.levels[0][1]} a shift to start.`;
    if (!p || (!isAdult(p) && p.stage !== 'teen')) return { text: `${c.name}. Too young to work here.`, opts: [] };
    if (this.inJail(who)) return { text: `${c.name}. Can't come in from a cell.`, opts: [] };
    if (j && j.career === career) {
      const lvl = c.levels[j.level][0], day = Math.floor(this.now() / DAY);
      if (j.lastDay === day) return { text: `${c.name}: you already worked today, ${lvl}. Come back tomorrow.`, opts: [] };
      if (!this.onShift(hour, who)) return { text: `${c.name}: your shift as ${lvl} is ${hr(c.start)}-${hr(c.end)}.`, opts: [] };
      return { text: `${c.name}: you're on the clock, ${lvl}.`, opts: [{ label: '💼 Start your shift', k: 'work' }] };
    }
    return { text: `${c.name} is hiring. ${shift}${j ? ` (You'd leave ${CAREERS[j.career].name}.)` : ''}`, opts: [{ label: `📝 Apply here (${c.levels[0][0]})`, k: 'apply' }] };
  }
  // What a street spot offers (only the jobs that fit that spot; night-only ones say so).
  spotMenu(spotId, hour, where, who = this.me) {
    const sp = STREET_SPOTS.find((x) => x.id === spotId); if (!sp) return { text: '', opts: [] };
    const p = this.person(who);
    if (!p || (!isAdult(p) && p.stage !== 'teen')) return { text: 'Not a kid.', opts: [] };
    if (this.inJail(who)) return { text: 'You are in jail. Life › Street to pay bail.', opts: [] };
    const st = this.street(who), opts = this.streetOptions(hour, who).filter((o) => sp.kinds.includes(o.k));
    const locked = sp.kinds.filter((k) => STREET[k].minRep && st.rep < STREET[k].minRep).map((k) => `${STREET[k].label} needs street rep ${STREET[k].minRep}.`);
    return { text: `${sp.sign.replace(/^\S+\s/, '')}. Street rep ${Math.round(st.rep)}, police heat ${Math.round(st.heat)}.${locked.length ? ' ' + locked.join(' ') : ''}`, opts: opts.map((o) => ({ label: o.label, k: 'crime', v: o.k, off: o.off })) };
  }
  // How far along a pregnancy is (0..1), for the body's bump; 0 when not expecting.
  bump(id) { const q = this.s.pregnancies.find((x) => x.mother === id); if (!q) return 0; if (q.ready) return 1; const span = Math.max(1, (q.due || 0) - (q.start || 0)); return clamp((this.now() - (q.start || 0)) / span, 0.05, 1); }
  // Everyone the game draws living in a house he can walk into ('tarell' or 'dion'): canon family and the kids born or adopted.
  household() { return Object.values(this.s.people).filter((p) => (p.home === 'dion' || p.home === 'tarell') && !p.persona && !p.playable && !String(p.id).startsWith('npc:') && !String(p.id).startsWith('actor:')).map((p) => p.id); }

  // ---- the street (in-game crime with police, jail and reputation)
  street(who = this.me) { return this.s.street[who] || (this.s.street[who] = { rep: 0, heat: 0, jailUntil: 0, earned: 0, busts: 0, jobs: 0 }); }
  inJail(who = this.me) { const st = this.s.street[who]; return !!(st && st.jailUntil && this.now() < st.jailUntil); }
  streetOptions(hour, who = this.me) {
    const st = this.street(who), night = hour >= 20 || hour < 5;
    return Object.entries(STREET).filter(([, d]) => (!d.minRep || st.rep >= d.minRep)).map(([k, d]) => ({ k, label: d.label + (d.night && !night ? ' (night only)' : ''), off: !!(d.night && !night) }));
  }
  crime(kind, hour, where, who = this.me) {
    const d = STREET[kind]; if (!d) return { ok: false, text: '' };
    if (!isAdult(this.person(who)) && this.person(who).stage !== 'teen') return { ok: false, text: 'Not a kid.' };
    if (this.inJail(who)) return { ok: false, text: 'You are in jail.' };
    if (where !== 'city' && where !== 'suburbs') return { ok: false, text: 'Do it out on the streets.' };
    const st = this.street(who); if (d.minRep && st.rep < d.minRep) return { ok: false, text: `Need street rep ${d.minRep}.` };
    if (d.night && !(hour >= 20 || hour < 5)) return { ok: false, text: 'Only after dark.' };
    const kingpin = this.has(who, 'street') ? 0.7 : 1;
    const caught = this.rand() < clamp(d.risk + st.heat / 250 - this.skillLv(who, 'street') * 0.015, 0.03, 0.9);
    st.heat = clamp(st.heat + d.heat * kingpin, 0, 100); st.jobs++;
    if (caught) {
      const hours = Math.round(2 + d.heat / 10 + st.busts); st.busts++; st.jailUntil = this.now() + hours * 36e5; st.rep = clamp(st.rep + 1, 0, 100);
      const fine = Math.min(this.cash(who), Math.round(d.pay[0] / 2)); this.pay(who, -fine); this.life.addMoodlet('argued');
      const text = this.note(`🚓 Police! ${this.name(who)} got caught and is in jail for ${hours} hours (fine $${fine}). Pay bail to get out sooner.`, who);
      this.save(); return { ok: false, caught: true, hours, text };
    }
    const take = rnd(this.rand, d.pay[0], d.pay[1]); this.pay(who, take); st.earned += take; st.rep = clamp(st.rep + d.rep, 0, 100); this.skill(who, 'street', 0.4);
    const text = this.note(`${d.label.split(' ')[0]} Got away with $${take}. Street rep ${Math.round(st.rep)}, heat ${Math.round(st.heat)}.`, who);
    this.check(); this.save(); return { ok: true, take, text };
  }
  bail(who = this.me) {
    if (!this.inJail(who)) return { ok: false, text: 'Not in jail.' };
    const st = this.street(who), hours = Math.ceil((st.jailUntil - this.now()) / 36e5), cost = 150 * hours;
    if (!this.spend(who, cost)) return { ok: false, text: `Bail is $${cost}; you have $${this.cash(who)}.` };
    st.jailUntil = 0; this.save(); return { ok: true, text: this.note(`Bail paid ($${cost}). ${this.name(who)} walks out.`, who) };
  }

  // ---- hero: patrols with Batman
  heroOf(who = this.me) { return this.s.hero[who] || (this.s.hero[who] = { rep: 0, stops: 0, patrols: 0, patrol: null }); }
  startPatrol(hour, who = this.me) {
    const h = this.heroOf(who); if (h.patrol) return { ok: false, text: 'Already on patrol.' };
    if (this.inJail(who)) return { ok: false, text: 'Batman does not bail people out.' };
    if (!isAdult(this.person(who))) return { ok: false, text: 'Batman says: when you are older.' };
    h.patrol = { started: this.now(), crimes: [] }; h.patrols++;
    const n = hour >= 19 || hour < 5 ? 3 : 2;
    for (let i = 0; i < n; i++) { const c = CRIMES[Math.floor(this.rand() * CRIMES.length)]; h.patrol.crimes.push({ id: i, title: c[0], text: c[1], spot: i, done: false }); }
    this.check(); this.save(); return { ok: true, crimes: h.patrol.crimes, text: this.note(`🦇 Patrol with Batman: ${n} crimes on the scanner. Get to each marker.`, who) };
  }
  stopCrime(i, who = this.me) {
    const h = this.heroOf(who), c = h.patrol && h.patrol.crimes.find((x) => x.id === i); if (!c || c.done) return { ok: false, text: 'Nothing there.' };
    const win = this.rand() < clamp(0.55 + this.skillLv(who, 'fitness') * 0.05 + h.rep / 400, 0.1, 0.97);
    c.done = true; this.skill(who, 'fitness', win ? 0.5 : 0.25); this.life.fill({ energy: -15, fun: 20 });
    const mult = this.has(who, 'hero') ? 2 : 1;
    if (win) { h.stops++; h.rep = clamp(h.rep + 6 * mult, 0, 100); const st = this.s.street[who]; if (st) st.heat = Math.max(0, st.heat - 10); }
    const text = win ? `🦇 ${c.title}: stopped. Batman nods. Hero rep ${Math.round(h.rep)}.` : `🦇 ${c.title}: they got away. Batman: "Again tomorrow."`;
    let end = '';
    if (h.patrol.crimes.every((x) => x.done)) { h.patrol = null; end = ' Patrol over.'; }
    this.note(text + end, who); this.check(); this.save(); return { ok: win, text: text + end, over: !!end };
  }
  endPatrol(who = this.me) { const h = this.heroOf(who); h.patrol = null; this.save(); return { ok: true, text: 'Patrol ended.' }; }

  // ---- lab with S.T.E.P.H.A.N.I.E.
  experimentOptions(who = this.me) { return Object.entries(EXPERIMENTS).filter(([, e]) => !e.minSkill || this.skillLv(who, e.skill) >= e.minSkill).map(([k, e]) => ({ k, label: e.label })); }
  experiment(kind, who = this.me) {
    const e = EXPERIMENTS[kind]; if (!e) return { ok: false, text: '' };
    if (e.minSkill && this.skillLv(who, e.skill) < e.minSkill) return { ok: false, text: `Needs ${e.skill} ${e.minSkill}.` };
    const lv = this.skill(who, e.skill, 0.6); const n = this.stat(who, 'experiments');
    const r = this.life.rel('stephanie'); r.name = r.name || 'S.T.E.P.H.A.N.I.E.'; r.friend = clamp(r.friend + 3, -100, 100);
    this.life.fill({ fun: 12, energy: -8, social: 8 }, 'work');
    let text = e.lines[Math.floor(this.rand() * e.lines.length)];
    if (lv >= 5 && this.rand() < 0.15) { this.stat(who, 'breakthroughs'); this.pay(who, 1500); text += ' 💡 BREAKTHROUGH! The lab sells the patent: +$1,500.'; }
    text += ` (${e.skill} ${Math.floor(lv)}, ${n} experiments)`;
    this.note(text, who); this.check(); this.save(); return { ok: true, text, hours: e.hours };
  }

  // ---- property and moving in
  buy(kind, withId = null, who = this.me) {
    const d = PROPERTY[kind]; if (!d) return { ok: false, text: '' };
    if (this.s.property.some((p) => p.kind === kind && p.owners.includes(who))) return { ok: false, text: 'You already own that.' };
    const owners = [who];
    if (withId) { const bd = this.s.bonds[key2(who, withId)]; if (!bd || BOND_STAGES.indexOf(bd.stage) < 2) return { ok: false, text: 'Buy together once you are going steady.' }; owners.push(withId); }
    if (!this.spend(who, d.price)) return { ok: false, text: `${d.name} costs $${d.price.toLocaleString()}; you have $${this.cash(who).toLocaleString()} Empire City dollars.` };
    this.s.property.push({ kind, owners, at: this.now() });
    if (withId) { this.bond(who, withId).livesTogether = true; this.stat(who, 'houseTogether'); }
    this.check(); this.save(); return { ok: true, text: this.note(`🔑 Bought: ${d.name}${withId ? ' with ' + this.name(withId) : ''}.`, who) };
  }
  // ---- cars
  car(who = this.me) { return this.s.cars[who] || null; }
  buyCar(model, who = this.me) {
    const d = CARS[model]; if (!d) return { ok: false, text: '' };
    if (!isAdult(this.person(who)) && this.person(who).stage !== 'teen') return { ok: false, text: 'Too young to drive.' };
    if (d.price && !this.spend(who, d.price)) return { ok: false, text: `The ${d.name} costs $${d.price.toLocaleString()}.` };
    const old = this.s.cars[who]; this.s.cars[who] = { model, parked: old ? old.parked : null }; this.save(); return { ok: true, text: this.note(`🚗 New ride: ${d.name}.`, who) };
  }
  park(spot, who = this.me) { const c = this.car(who); if (!c) return; c.parked = spot; this.save(); }

  // ---- goals (aspirations)
  goal(who = this.me) { return this.s.goals[who] || (this.s.goals[who] = { asp: 'family', done: {}, points: 0 }); }
  setAspiration(asp, who = this.me) { if (!ASPIRATIONS[asp]) return; const g = this.goal(who); g.asp = asp; this.check(); this.save(); }
  // has the reward trait: the aspiration finished
  has(who, asp) { const g = this.s.goals[who]; return !!(g && g.done && g.done['__' + asp]); }
  progress(who = this.me) {
    const g = this.goal(who), A = ASPIRATIONS[g.asp];
    return A.steps.map(([k, label]) => ({ k, label, done: !!g.done[g.asp + ':' + k] }));
  }
  // Every milestone of every aspiration is checked for each playable character; only the chosen aspiration pays points,
  // but progress toward the others is kept, so switching never loses what was done.
  check() {
    for (const who of Object.keys(this.s.goals)) {
      const g = this.goal(who), st = this.s.stats[who] || {}, mine = this.partners(who), job = this.s.jobs[who], street = this.s.street[who] || {}, hero = this.s.hero[who] || {};
      const kids = Object.values(this.s.people).filter((p) => p.parents.includes(who));
      const owns = (k) => this.s.property.some((p) => p.owners.includes(who) && (!k || p.kind === k));
      const cash = this.cash(who), lv = (s) => this.skillLv(who, s);
      const has = {
        family: { partner: mine.length > 0, movein: mine.some((m) => m.livesTogether), married: mine.some((m) => m.stage === 'married'), baby: kids.length > 0, raise: kids.some((k) => STAGE_IDS.indexOf(k.stage) >= 3), three: kids.length >= 3 },
        romance: { date: mine.length > 0 || !!st.dates, steady: mine.some((m) => BOND_STAGES.indexOf(m.stage) >= 2), engaged: mine.some((m) => BOND_STAGES.indexOf(m.stage) >= 3), married: mine.some((m) => m.stage === 'married'), house: !!st.houseTogether },
        career: { job: !!job, shift5: !!job && job.shifts >= 5, promo1: !!st.promos, top: !!job && job.level >= CAREERS[job.career].levels.length - 1 },
        wealth: { k10: cash >= 10000, own: owns(), k100: cash >= 100000, estate: owns('estate') },
        street: { first: (street.jobs || 0) > 0, rep25: (street.rep || 0) >= 25, rep60: (street.rep || 0) >= 60, clean: (street.earned || 0) >= 20000, boss: (street.rep || 0) >= 100 },
        hero: { patrol: (hero.patrols || 0) > 0, stop3: (hero.stops || 0) >= 3, fit5: lv('fitness') >= 5, stop15: (hero.stops || 0) >= 15, legend: (hero.rep || 0) >= 100 },
        science: { exp1: !!st.experiments, sci3: lv('science') >= 3, exp10: (st.experiments || 0) >= 10, break: !!st.breakthroughs, sci10: lv('science') >= 10 },
      };
      for (const [asp, steps] of Object.entries(has)) {
        for (const [k, ok] of Object.entries(steps)) { const id = asp + ':' + k; if (ok && !g.done[id]) { g.done[id] = this.now(); if (asp === g.asp) { g.points += 100; this.note(`⭐ Milestone: ${ASPIRATIONS[asp].steps.find((x) => x[0] === k)[1]} (+100 points)`, who); } } }
        if (!g.done['__' + asp] && Object.keys(steps).every((k) => g.done[asp + ':' + k])) { g.done['__' + asp] = this.now(); if (asp === g.asp) { g.points += 500; this.note(`🏆 ${ASPIRATIONS[asp].name} complete! Reward: ${ASPIRATIONS[asp].reward}.`, who); } }
      }
    }
  }

  // ---- the family tree: everyone with their parents, partners and children, for the panel
  tree() {
    const nodes = Object.values(this.s.people).map((p) => ({ id: p.id, name: p.name, gender: p.gender, stage: p.stage, years: this.years(p.id), parents: p.parents.filter((x) => this.s.people[x]), persona: p.persona, playable: p.playable }));
    const unions = Object.entries(this.s.bonds).filter(([, v]) => v.stage !== 'none').map(([k, v]) => { const [a, b] = k.split('|'); return { a, b, stage: v.stage, together: !!v.livesTogether }; }).filter((u) => this.s.people[u.a] && this.s.people[u.b]);
    return { nodes, unions };
  }
  // How someone is related to someone else, in words (for the tree's cards): "stepdad", "stepbrother", "mother", ...
  relation(of, to) {
    const A = this.person(of), B = this.person(to); if (!A || !B || of === to) return '';
    const par = (p) => p.parents || [], gend = (p, m, f, x) => p.gender === 'm' ? m : p.gender === 'f' ? f : x;
    if (par(B).includes(of)) return gend(A, 'father', 'mother', 'parent');
    if (par(A).includes(to)) return gend(A, 'son', 'daughter', 'child');
    const shared = par(A).filter((x) => par(B).includes(x));
    if (shared.length) return shared.length >= Math.max(par(A).length, par(B).length) ? gend(A, 'brother', 'sister', 'sibling') : gend(A, 'half-brother', 'half-sister', 'half-sibling');
    const bd = this.s.bonds[key2(of, to)];
    if (bd && bd.stage === 'married') return gend(A, 'husband', 'wife', 'spouse');
    if (bd && bd.stage === 'engaged') return gend(A, 'fiancé', 'fiancée', 'fiancé');
    if (bd && bd.stage !== 'none') return 'partner';
    const spouses = (id) => this.partners(id).filter((q) => q.stage === 'married').map((q) => q.id);
    if (spouses(of).some((s) => par(B).includes(s))) return gend(A, 'stepdad', 'stepmom', 'step-parent');
    if (spouses(to).some((s) => par(A).includes(s))) return gend(A, 'stepson', 'stepdaughter', 'stepchild');
    // step-siblings: a parent of one married to a parent of the other
    if (par(A).some((x) => spouses(x).some((s) => par(B).includes(s)))) return gend(A, 'stepbrother', 'stepsister', 'step-sibling');
    if (par(B).some((x) => (this.person(x) || { parents: [] }).parents.includes(of))) return gend(A, 'grandfather', 'grandmother', 'grandparent');
    if (par(A).some((x) => (this.person(x) || { parents: [] }).parents.includes(to))) return gend(A, 'grandson', 'granddaughter', 'grandchild');
    return '';
  }
}
export const hr = (h) => { const x = ((h % 24) + 24) % 24; return `${((x + 11) % 12) + 1}${x >= 12 ? 'pm' : 'am'}`; };
