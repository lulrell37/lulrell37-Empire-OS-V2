// The life sim on top of life.js (owner, 2026-12-13: "Like Sims, you can create, you can have a character, go talk to people,
// build relationships, live together, have kids, raise them... get a job, sell drugs, steal, rob... Have a car, drive." and
// "Dion is supposed to have two wives. Joanne and Dina. And he has two children, DeAndre and Dino, which is Dina's children.
// Stephanie is Joanne's daughter."). Pure data and rules, no three.js and no DOM, so node tests run it as is
// (node server/scripts/test-city-life-sim.js). Everything lives in life.s.sim, part of the one game save.
//
// MONEY (owner, 2026-12-26: "there should be only 2 money option and they are both for in game. forget taht oter rule"): everyone has
// pocket cash (s.cash) and a bank account (s.bank), Empire City dollars, and the game spends both: cash first, then the bank card. The
// household he makes shares one purse (acct). life.s.money (the real-life numbers he typed before) moved in once and isn't used again.

import {PROPERTIES} from './eastsidePlan.js';
import { hasDegreeFor, DEGREE_PAY } from './degrees.js';import {canGoUp,dayWorked,homeFrom,goUp,mark,ladder,offToday,careerTick,next as nextStep} from './career.js';
import { tiesOf } from './families.js';
import { HERO_CARS,WORK_CARS, okPaint } from './heroList.js';
import {normalizeSpec} from './simSpec.js';import {skillRate,appealFrom} from './simWho.js';
import {TRAITS as APPEAL_TRAITS, appealOf, attraction, attractionWord, STYLES, VENUES, flirtChance, dateScore, bestVenues, bumpSpark, sparkWord, SPARK_DECAY, SECRET_ODDS, caughtEffects, npcLoveDay} from './romance.js';

export const STAGES = [
  // id, label, life days in this stage, years shown at its start and end, scale of the body, needs that apply
  { id: 'baby', label: 'Baby', days: 2, y0: 0, y1: 1, scale: 0.32 },
  { id: 'toddler', label: 'Toddler', days: 3, y0: 1, y1: 4, scale: 0.5 },
  { id: 'child', label: 'Child', days: 7, y0: 4, y1: 13, scale: 0.64 },
  { id: 'teen', label: 'Teen', days: 7, y0: 13, y1: 20, scale: 0.88 },   // 13-19; 18 and 19 are adults all the same (canRomance)
  { id: 'youngadult', label: 'Young adult', days: 14, y0: 20, y1: 35, scale: 1 },   // from 20 (owner, 2026-12-17)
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
// romance, intimacy and babies only between adults: a young adult or older, or a teen who is 18 or 19 (owner, 2026-12-17: "18 is
// an adult"; the teen stage runs 13-19, young adult starts at 20). Age comes from the stage and how far into it they are.
const ageOf = (p) => { const st = STAGES.find((x) => x.id === p.stage); if (!st || st.days === Infinity) return st ? st.y0 : 0; return st.y0 + (st.y1 - st.y0) * Math.min(1, Math.max(0, (p.stageDay || 0) / st.days)); };
export const canRomance = (p) => !!p && (ADULTISH.has(p.stage) || (p.stage === 'teen' && ageOf(p) >= 18));
// Auto aging speed: real milliseconds per life day. Manual = only on a birthday (cake).
export const AGING = { slow: 7 * 864e5, normal: 864e5, fast: 36e5 };
const DAY = 864e5;
const TRI = DAY;   // one trimester (owner, 2026-12-17: "trimesters like the sims"): three of them, a day each
// Debt (owner, 2026-12-17: "you can acquire debt"). Game money only. Each loan grows by its daily rate; a minimum payment comes
// out of cash once a day; a missed one costs credit score, three missed in a row = collections (the card / bank) or Kobe's crew
// coming round (the street loan). Bills a player can't cover go on the card while the card has room.
export const LOANS = {
  card: { label: 'Credit card', rate: 0.006, min: 0.03, floor: 25 },
  bank: { label: 'Bank loan', rate: 0.002, min: 0.02, floor: 50, minCredit: 600 },
  shark: { label: "Street loan (Kobe's crew)", rate: 0.04, min: 0.1, floor: 50 },
};
export const cardLimit = (credit) => credit >= 580 ? Math.round((credit - 500) * 25 / 100) * 100 : 500;
export const bankLimit = (credit) => credit >= 600 ? Math.round((credit - 550) * 200 / 1000) * 1000 : 0;

// ---- people. Bodies are the photo-built rigged ones (assets/models/characters); `body` names the GLB, scaled by stage.
// Personas keep their own office body; family members have their own.
const CANON = [
  { id: 'tarell', name: 'Tarell Burrus', first: 'Tarell', last: 'Burrus', gender: 'm', stage: 'youngadult', day: 4.7, playable: true, home: 'tarell' },   // 25 (owner, 2026-12-17)
  { id: 'dion', name: 'Dion', gender: 'm', stage: 'adult', playable: true, home: 'dion', last: 'Lyman' },
  { id: 'elisa', name: 'Joanne', last: 'Lyman', gender: 'f', stage: 'adult', home: 'dion', body: 'elisa' },
  { id: 'dina', name: 'Dina', last: 'Lyman', gender: 'f', stage: 'adult', home: 'dion', body: 'dina' },
  // Owner, 2026-12-17: "DeAndre, he's a young adult. He has a girlfriend… they live in an apartment… and they have a child, an
  // infant baby girl… I don't remember their names, so just throw something in there." Payton and Kasey are placeholders he can rename.
  { id: 'deandre', name: 'DeAndre', last: 'Lyman', gender: 'm', stage: 'youngadult', home: 'apt_deandre', body: 'deandre', parents: ['dion', 'dina'] },
  { id: 'kiara', name: 'Payton', last: 'Forte', gender: 'f', stage: 'youngadult', home: 'apt_deandre', parents: ['denise'], dad: 'forte', twin: 'kiana' },
  { id: 'amara', name: 'Kasey', last: 'Forte-Lyman', gender: 'f', stage: 'baby', home: 'apt_deandre', parents: ['deandre', 'kiara'] },
  { id: 'dino', name: 'Dino', last: 'Lyman', gender: 'm', stage: 'child', home: 'dion', body: 'dino', parents: ['dion', 'dina'] },
  { id: 'stephanie', name: 'S.T.E.P.H.A.N.I.E.', gender: 'f', stage: 'youngadult', persona: 'stephanie', home: 'mansion', body: 'stephanie', last: 'Lyman', parents: ['elisa', 'mook'] },
  // Dec 11 canon (worker #405-408's family.js): Malaysia is her girlfriend, living with her in the mansion
  { id: 'malaysia', name: 'Malaysia', gender: 'f', stage: 'youngadult', home: 'mansion' },
  // The rest of the two families (his notes of 2026-12-17; in the game's family from 2026-12-22). Kobe's four have their apartment since 2026-12-24;
  // nobody of these walks around without the face he wants (FACELESS): that is the people stage.
  { id: 'koby', name: 'Kobe', last: 'Lyman', gender: 'm', stage: 'adult', home: 'apt_koby', sibs: ['dion'] },
  { id: 'india', name: 'India', last: 'Livingston', gender: 'f', stage: 'youngadult', home: 'apt_koby' },
  // India's little sister, 18, lives with them (owner, 2026-12-22). Liz is a placeholder name he can change.
  { id: 'imani', name: 'Liz', last: 'Livingston', gender: 'f', stage: 'teen', day: 5.4, home: 'apt_koby', sibs: ['india'] },
  { id: 'isaiah', name: 'Isaiah', last: 'Lyman', gender: 'm', stage: 'toddler', home: 'apt_koby', parents: ['koby', 'india'] },
  { id: 'mook', name: 'Marcus "Mook" Reynolds', last: 'Reynolds', gender: 'm', stage: 'adult' },
  { id: 'denise', name: 'Millie Cortes', last: 'Cortes', gender: 'f', stage: 'adult' },
  { id: 'kiana', name: 'Tayran', last: 'Forte', gender: 'f', stage: 'youngadult', parents: ['denise'], dad: 'forte', twin: 'kiara' },
  // Owner, 2026-12-25 (names and new people). The twins share a father; Hande, their baby sister, has another one (`dad` tells full from half).
  { id: 'hande', name: 'Hande', last: 'Cortes', gender: 'f', stage: 'toddler', parents: ['denise'], dad: 'other' },
  // Marceline is a vampire; Tala is her daughter, not by blood, and not a vampire yet; Marceline turned Prisha. The rest of her crew has no names yet.
  { id: 'marceline', name: 'Marceline', last: 'Abadeer', gender: 'f', stage: 'adult', vampire: true },
  { id: 'tala', name: 'Tala', last: 'Abadeer', gender: 'f', stage: 'child', parents: ['marceline'], adopted: true },
  { id: 'prisha', name: 'Prisha', gender: 'f', stage: 'youngadult', vampire: true, turnedBy: 'marceline' },
  // Joaquin produces at Dion's record label. Alysha is his daughter with Rubi Rose; Caitlyn, his wife, doesn't know (HUSH).
  { id: 'joaquin', name: 'Joaquin', last: 'le Chien', gender: 'm', stage: 'adult', work: 'Producer at Dion’s record label' },
  { id: 'caitlyn', name: 'Caitlyn', last: 'le Chien', gender: 'f', stage: 'adult' },
  { id: 'rubi', name: 'Rubi', last: 'Rose', gender: 'f', stage: 'adult' },
  { id: 'alysha', name: 'Alysha', last: 'Rose', gender: 'f', stage: 'toddler', parents: ['joaquin', 'rubi'] },
];
// Dion is married to both (owner, 2026-12-11: "a three-way relationship"); Joanne and Dina are each other's sister-wives.
// Joanne and Dina are partners in it too (living together; married to Dion, not to each other).
// A body for someone with no photo of their own (Payton, babies grown up, anyone he creates): a Create-A-SIM body built on a real
// photo body of the right kind (a man's for a man, a boy's for a boy), with their own skin, hair and build, picked once from their
// id so they always look the same on every device. Never a block figure (owner, 2026-12-17: "no blocks and cylinders at all").
// A person can carry their own Create-A-SIM look (p.look, from the creator) which wins.
const SKINS = ['#3b2417', '#4a2c1c', '#5a3622', '#6b4129', '#7c4d31', '#8d5a3a', '#a36b47', '#b97f57', '#c98f68', '#dca383'];
const HAIRS = ['#0f0b08', '#1a120c', '#24180f', '#3a2616', '#4a2f1b', '#6b4426', '#2b1b10'];
const EYES = ['#2a1a10', '#3b2414', '#4a3020', '#3d6f8f', '#4f6b3a'];
const F_BASES = ['resident1', 'resident2', 'resident3', 'resident4', 'dina', 'elisa'];
// each base's garments (read from the character files), so a person gets their own colour on every piece, not the base body's outfit
const GARMENTS = {
  deandre: { top: ['clothes_elvs_male_logo_tshirt1'], bottom: ['clothes_punkduck_male_classic_jeans'], shoes: ['clothes_punkduck_tennis_shoes'] },
  dino: { top: ['clothes_elvs_crude_t-shirt_male'], bottom: ['clothes_punkduck_male_classic_jeans'], shoes: ['clothes_punkduck_running_shoes_01'] },
  dina: { top: ['clothes_punkduck_v_neck_top'], shoes: ['clothes_punkduck_comfortable_sneakers'] },
  elisa: { top: ['clothes_punkduck_lace_up_blouse'], bottom: ['clothes_punkduck_female_tight_jeans'], shoes: ['clothes_toigo_flats'] },
  resident1: { dress: ['clothes_elvs_simple_fashion_dress_1'] },
  resident2: { top: ['clothes_toigo_camisole_top'], bottom: ['clothes_cortu_jeans_shorts'] },
  resident3: { dress: ['clothes_elvs_halter_dress_mini'], shoes: ['clothes_dressupdoc_sandals1'] },
  resident4: { top: ['clothes_janexx_old_female_sweater'], bottom: ['clothes_toigo_wool_pants'] },
};
const WEAR = {
  top: ['#1f2a3a', '#7a1f2b', '#2f4a3a', '#e8e2d6', '#3a3a3a', '#5b4a8a', '#b8862b', '#244c7a', '#8a3d1e', '#f4f1ea', '#0f1115'],
  bottom: ['#1d2027', '#2b3445', '#4a3a2a', '#3a3a3a', '#20304a', '#6a6a60', '#c9b99a'],
  dress: ['#7a1f2b', '#1f2a3a', '#2f4a3a', '#5b4a8a', '#0f1115', '#b8862b', '#c94f6d'],
  shoes: ['#f2f2f2', '#1a1a1a', '#6b4a2e', '#2a2a3a'],
};
const LOOKS = { kiara: { base: 'resident2', colors: { skin: '#7c4d31', hair: '#1a120c', eyes: '#3b2414' }, body: { height: 0.98, hips: 1.08 } } };
function hash(t) { let h = 2166136261; for (const c of String(t)) { h ^= c.charCodeAt(0); h = Math.imul(h, 16777619); } return h >>> 0; }
export function lookSpec(p) {
  if (!p) return null;
  const pick = (arr, k) => arr[hash(p.id + ':' + k) % arr.length], r = (k, lo, hi) => lo + (hash(p.id + ':' + k) % 1000) / 999 * (hi - lo);
  const young = ['baby', 'toddler', 'child'].includes(p.stage);
  const auto = p.gender === 'm' ? { base: young ? 'dino' : 'deandre' } : { base: pick(F_BASES, 'base') };
  const look = p.look || LOOKS[p.id] || { ...auto, colors: { skin: pick(SKINS, 'skin'), hair: pick(HAIRS, 'hair'), eyes: pick(EYES, 'eyes') },
    body: { height: +r('h', 0.95, 1.06).toFixed(3), build: +r('b', 0.92, 1.18).toFixed(3) } };
  const base = look.base || auto.base;
  const clothes = look.clothes || {};
  if (!look.clothes) for (const [kind, names] of Object.entries(GARMENTS[base] || {})) for (const n of names) clothes[n] = { color: pick(WEAR[kind], 'wear-' + kind) };
  return normalizeSpec({ id: 'sim-life-' + String(p.id).replace(/[^\w-]/g, '').slice(0, 40), name: p.name, base, face: look.face || base, hair: look.hair || base, body: look.body || {}, colors: look.colors || {},
    clothes, layers: look.layers || [], created: 1, edited: 1 });
}

const CANON_BONDS = [['dion', 'elisa', 'married'], ['dion', 'dina', 'married'], ['elisa', 'dina', 'steady'], ['stephanie', 'malaysia', 'steady'], ['deandre', 'kiara', 'steady'], ['koby', 'india', 'steady'], ['joaquin', 'caitlyn', 'married']];
// What somebody has not been told: playing as them, the game never shows that these two have anything to do with each other.
export const HUSH = { caitlyn: [['joaquin', 'rubi'], ['joaquin', 'alysha'], ['caitlyn', 'alysha'], ['caitlyn', 'rubi']] };
export const hushed = (viewer, a, b) => (HUSH[viewer] || []).some(([x, y]) => (x === a && y === b) || (x === b && y === a));
// Households, like The Sims (owner, 2026-12-17): who lives together, by `home`. Names for the canon homes; a household he makes
// gets its own entry in s.households.
export const HOUSEHOLD_NAMES = { tarell: 'The Burrus household', dion: "Dion's household", apt_deandre: "DeAndre's household", apt_koby: "Kobe's household", mansion: "S.T.E.P.H.A.N.I.E.'s household" };
const HOUSEHOLD_ORDER = ['tarell', 'dion', 'apt_deandre', 'apt_koby', 'mansion'];
export const FACELESS = new Set(['koby', 'india', 'imani', 'isaiah', 'mook', 'denise', 'kiana', 'hande', 'marceline', 'tala', 'prisha', 'joaquin', 'caitlyn', 'rubi', 'alysha']);
export const CANON_V = 7;
// the names before 2026-12-25: a save that still has the old one gets the new one; a name he typed himself stays
const OLD_NAMES = { kiara: ['Kiara', 'Carter'], amara: ['Amara', ''], kiana: ['Kiana', 'Carter'], denise: ['Denise Carter', 'Carter'], koby: ['Koby', 'Lyman'], imani: ['Imani', ''], india: ['India', ''], elisa: ['Elisa', 'Lyman'] };
const FACTS = ['dad', 'twin', 'adopted', 'vampire', 'turnedBy', 'work'];
export const BOND_STAGES = ['none', 'dating', 'steady', 'engaged', 'married'];
const BOND_LABEL = { none: '', dating: 'Dating', steady: 'Going steady', engaged: 'Engaged', married: 'Married' };

// ---- careers: pay is Empire City dollars per shift; four levels each
export const CAREERS = {
  office: { name: 'Empire Digital', where: 'Empire Tower', start: 9, end: 17, skill: 'logic', levels: [['Intern', 90], ['Associate', 160], ['Manager', 260], ['Director', 420]] },
  barista: { name: 'Coffee bar', where: 'downtown', start: 6, end: 14, skill: 'charisma', levels: [['Barista', 70], ['Shift lead', 110], ['Manager', 170], ['Owner', 280]] },
  mechanic: { name: 'Auto shop', where: 'downtown', start: 8, end: 16, skill: 'mechanical', levels: [['Apprentice', 85], ['Mechanic', 150], ['Master tech', 240], ['Shop owner', 390]] },
  security: { name: 'Security', where: 'downtown', start: 18, end: 2, skill: 'fitness', levels: [['Guard', 95], ['Supervisor', 150], ['Chief', 230], ['Head of security', 360]] },
  lab: { name: "S.T.E.P.H.A.N.I.E.'s lab", where: 'Empire Hills', start: 10, end: 18, skill: 'science', levels: [['Lab assistant', 110], ['Researcher', 190], ['Lead scientist', 320], ['Director of research', 520]] },
  chef: { name: 'Restaurant', where: 'downtown', start: 15, end: 23, skill: 'cooking', levels: [['Line cook', 80], ['Sous chef', 140], ['Head chef', 230], ['Celebrity chef', 380]] },
  // the port: worked for real, job by job (shifts.js), from the time clock inside
  docks: { name: "Dockworkers' Local 214", where: 'the port', start: 6, end: 14, skill: 'fitness', real: "the Dockworkers' Hall", levels: [['Dockhand', 130], ['Lasher', 200], ['Crane operator', 320], ['Port foreman', 480]] },
  plant: { name: 'Empire Works', where: 'the port', start: 7, end: 16, skill: 'mechanical', real: 'Empire Works', levels: [['Line worker', 120], ['Welder', 185], ['Line lead', 280], ['Plant manager', 440]] },
  // Fort Empire: three duties done with his own hands (fortPlay.js), reported at the duty board
  army: { name: 'Fort Empire', where: 'Fort Empire', start: 6, end: 18, skill: 'fitness', real: 'Fort Empire', levels: [['Private', 115], ['Corporal', 180], ['Sergeant', 280], ['Captain', 450]] },
  ware: { name: 'Warehouse 7', where: 'the port', start: 13, end: 22, skill: 'fitness', real: 'Warehouse 7', levels: [['Picker', 100], ['Forklift driver', 155], ['Shift lead', 235], ['Warehouse manager', 370]] },
};
export const SKILLS = ['logic', 'charisma', 'fitness', 'science', 'cooking', 'mechanical', 'street', 'painting', 'music', 'craft'];
// ---- property for sale (Empire City dollars). Owned houses can be moved into; homes 'tarell' and 'dion' already exist.
// an amount he typed: "$1,000" -> 1000, anything else -> NaN
const typed = (v) => { const t = String(v == null ? '' : v).replace(/[$,\s]/g, ''); return /^\d+(\.\d+)?$/.test(t) ? Math.round(Number(t)) : NaN; };
export const START_MONEY = 20000;   // what a household he makes starts with
export const PROPERTY = {
  // Eastside's rows with a sign in front (eastsidePlan.js): walk up to one, or buy it here by phone. Rented out, they pay by the day
  ...PROPERTIES,
  // the houses he can live in are put on this list by homes.js (`live`). These four are from before that: kept for whoever owns one, not sold any more (`old`)
  starter: { name: 'Starter home, The Suburbs', price: 18000, area: 'suburbs', old: 1 },
  townhouse: { name: 'Downtown townhouse', price: 42000, area: 'city', old: 1 },
  family: { name: 'Family house with a yard, The Suburbs', price: 65000, area: 'suburbs', old: 1 },
  estate: { name: 'Estate in Empire Hills', price: 240000, area: 'empirewood', old: 1 },
  corner: { name: 'Corner store, downtown (rental income)', price: 30000, area: 'city', income: 120 },
};
export const CARS = {
  sedan: { name: 'Sedan', price: 0, speed: 58.12, color: '#1c2233' },
  coupe: { name: 'Sports coupe', price: 38000, speed: 69.29, color: '#b0121b' },
  suv: { name: 'SUV', price: 26000, speed: 58.12, color: '#2d2f33' },
  ...WORK_CARS,...HERO_CARS,   // the dealerships' cars (2026-12-25): real models of their own, in the colour he picks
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
    steps: [['k10', 'Have $10,000'], ['own', 'Own a property'], ['k100', 'Have $100,000'], ['estate', 'Own an estate']] },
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
  lab: { area: 'empirewood', at: [433 - 1417, 15 - 760], sign: "🧪 S.T.E.P.H.A.N.I.E.'S LAB · STAFF" },
  docks: { area: 'port', at: [1112.6, 251], sign: '⚓ LOCAL 214 · HIRING HALL' },
  army: { area: 'fort', at: [1216, -1217.4], sign: '🪖 FORT EMPIRE · ENLIST HERE' },
  plant: { area: 'port', at: [952, 224.5], sign: '🏭 EMPIRE WORKS · NOW HIRING' },
  ware: { area: 'port', at: [1042, 205], sign: '📦 WAREHOUSE 7 · NOW HIRING' },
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
    v: 1, canonV: CANON_V, households: {}, settings: { aging: 'manual', speed: 'normal' }, people, bonds, pregnancies: [],
    cash: { tarell: 500, dion: 500 }, bank: {}, jobs: {}, street: {}, hero: {}, goals: { tarell: { asp: 'family', done: {}, points: 0 }, dion: { asp: 'family', done: {}, points: 0 } },
    study: { stephanie: { major: null, done: 0, right: 0, asked: 0, day: null, today: 0, prep: 0, ready: false, degrees: [{ major: 'science', grade: 'A', level: 'Doctorate', at: 0 }], hall: null, room: null } },
    stats: {}, property: [], garage: {}, cars: { tarell: { model: 'sedan', parked: null }, dion: { model: 'suv', parked: null } }, log: [], lastTick: now,
  };
}
function mkPerson(p, now) {
  const st = STAGES.find((s) => s.id === p.stage) || STAGES[4];
  return { id: p.id, name: p.name, gender: p.gender, stage: st.id, stageDay: p.day != null ? p.day : Math.floor(st.days === Infinity ? 0 : st.days / 3), bornAt: now,
    parents: p.parents || [], ...(p.sibs ? { sibs: p.sibs } : {}), ...(p.last ? { last: p.last } : {}), ...Object.fromEntries(FACTS.filter((k) => p[k]).map((k) => [k, p[k]])), home: p.home || null, body: p.body || null, persona: p.persona || null, playable: !!p.playable,
    skills: {}, kid: STAGE_IDS.indexOf(st.id) <= 2 ? { fed: 80, homework: 0, grade: 'C' } : null, canon: p.canon !== false };
}

// Bring an old or partial save up to date: canon people and Dion's marriages are always there (a save from before this
// change, or one that lost them, gets them back; his own later choices about them are kept).
export function ensureSim(s, now = Date.now()) {
  const b = blankSim(now);
  if (!s || typeof s !== 'object' || Array.isArray(s)) return b;
  const out = { ...b, ...s };
  for (const k of ['settings', 'cash', 'bank', 'jobs', 'street', 'hero', 'goals', 'stats', 'cars', 'garage', 'debt']) out[k] = { ...b[k], ...(s[k] && typeof s[k] === 'object' && !Array.isArray(s[k]) ? s[k] : {}) };
  out.people = { ...(s.people && typeof s.people === 'object' ? s.people : {}) };
  for (const [id, p] of Object.entries(b.people)) if (!out.people[id] || typeof out.people[id] !== 'object') out.people[id] = p;
  for (const p of Object.values(out.people)) { if (!STAGE_IDS.includes(p.stage)) p.stage = 'adult'; p.parents = Array.isArray(p.parents) ? p.parents : []; p.skills = p.skills && typeof p.skills === 'object' ? p.skills : {}; }
  out.bonds = { ...(s.bonds && typeof s.bonds === 'object' ? s.bonds : {}) };
  for (const [k, v] of Object.entries(b.bonds)) if (!out.bonds[k]) out.bonds[k] = v;
  for (const k of ['pregnancies', 'property', 'log']) out[k] = Array.isArray(s[k]) ? s[k] : [];
  for (const p of out.property) if (p && p.home) { const d = PROPERTY[p.kind]; if (!d) PROPERTY[p.kind] = { ...p.home }; else if (!d.live && p.home.live) { d.live = p.home.live; d.beds = p.home.beds; } }
  out.households = s.households && typeof s.households === 'object' && !Array.isArray(s.households) ? { ...s.households } : {};
  // what stands on each suburb lot (build mode, buildmode.js): {lotKey: {design, seed} | null for bulldozed}; a missing key = the street's own home
  out.lots = s.lots && typeof s.lots === 'object' && !Array.isArray(s.lots) ? { ...s.lots } : {};
  // canon 2 (2026-12-17): DeAndre is a young adult in his own apartment with Payton and their baby, Kasey. An older save had him as
  // a teen in Dion's house: he grows up and moves out once; whatever happened to him since (a later move, a job) is kept.
  if ((Number(s.canonV) || 1) < 2) {
    const d = out.people.deandre;
    if (d) { if (['baby', 'toddler', 'child', 'teen'].includes(d.stage)) { d.stage = 'youngadult'; d.stageDay = 0; d.kid = null; } if (!d.home || d.home === 'dion') d.home = 'apt_deandre'; }
    for (const [id, p] of Object.entries(b.people)) if (['kiara', 'amara'].includes(id) && out.people[id] === p) out.people[id] = p;
  }
  // canon 3 (2026-12-17): he is 25, a young adult, and nobody ages by the clock any more: only a birthday cake ages anyone up
  // (owner: "turn auto aging off, make it manually like sims when you make a cake"). Once, on an older save.
  if ((Number(s.canonV) || 1) < 3) {
    const t = out.people.tarell; if (t && t.stage === 'adult') { t.stage = 'youngadult'; t.stageDay = 4.7; }
    out.settings.aging = 'manual';
  }
  // canon 4 (2026-12-17): his name in the game is Tarell (Burrus); only the office personas call him Mr. Burrus
  if ((Number(s.canonV) || 1) < 4) { const t = out.people.tarell; if (t && (!t.name || t.name === 'Mr. Burrus' || t.name === 'Tarell')) { t.name = 'Tarell Burrus'; t.first = 'Tarell'; t.last = 'Burrus'; } }
  // canon 5 (2026-12-22): the Lymans, Kobe's family, Mook, and Payton's twin and mom are on the tree; Stephanie holds a doctorate
  if ((Number(s.canonV) || 1) < 5) for (const c of CANON) { const p = out.people[c.id]; if (!p) continue; if (c.last && !p.last) p.last = c.last; if (c.parents) p.parents = [...new Set([...p.parents, ...c.parents])].slice(0, 2); }
  // canon 6 (2026-12-24): Kobe, India, Liz and Isaiah live in their apartment downtown; whoever has moved somewhere since stays there
  if ((Number(s.canonV) || 1) < 6) for (const id of ['koby', 'india', 'imani', 'isaiah']) { const p = out.people[id]; if (p && !p.home) p.home = 'apt_koby'; }
  // canon 7 (2026-12-25): his new names, and what the tree needs to tell a twin from a half-sister
  if ((Number(s.canonV) || 1) < 7) for (const c of CANON) { const p = out.people[c.id], old = OLD_NAMES[c.id]; if (!p) continue;
    if (old && p.name === old[0]) { p.name = c.name; if (c.last && (p.last || '') === old[1] || c.last && !p.last) p.last = c.last; }
    for (const k of FACTS) if (c[k] && p[k] == null) p[k] = c[k]; }
  out.study = s.study && typeof s.study === 'object' && !Array.isArray(s.study) ? { ...s.study } : {};
  if (!out.study.stephanie) out.study.stephanie = { ...b.study.stephanie };
  out.canonV = Math.max(Number(s.canonV) || 1, CANON_V);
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
  // a dog adopted on the phone is not lost when the computer's save is the newer one
  if (older.pets && older.pets.all) { const n = newer.pets || { all: {}, seq: 0, gone: [] }, gone = [...(n.gone || []), ...(older.pets.gone || [])].filter((g, i, L) => !g.id || L.findIndex((q) => q.id === g.id) === i), all = { ...older.pets.all, ...n.all }; for (const g of gone) if (g.id) delete all[g.id]; out.pets = { ...n, all, gone }; }
  if (older.wild || newer.wild) out.wild = [...new Set([...(older.wild || []), ...(newer.wild || [])])];   // the wild animals he has spotted
  // a diary page or a memory written on either is kept; the rest of everyday life is the newer save's
  if (older.more) { const n = newer.more || older.more, me = { ...(n.me || {}) }, un = (x, y) => [...(x || []), ...(y || [])].filter((e, i, L) => L.findIndex((q) => q.t === e.t && q.text === e.text) === i).sort((x1, y1) => x1.t - y1.t); for (const [k, o] of Object.entries(older.more.me || {})) me[k] = me[k] ? { ...me[k], diary: un(o.diary, me[k].diary).slice(-120), mem: un(o.mem, me[k].mem).slice(-60) } : o; out.more = { ...n, me }; }
  // nor a business opened on the phone; one sold on either is sold on both
  if (older.stand && older.stand.biz) { const n = newer.stand || { fame: {}, biz: [], seq: 0, match: {} }, sold = [...new Set([...(n.sold || []), ...(older.stand.sold || [])])].slice(-60), biz = [...(n.biz || []), ...older.stand.biz].filter((b, i, L) => !sold.includes(b.id) && L.findIndex((q) => q.id === b.id) === i); out.stand = { ...n, biz, sold, fame: { ...older.stand.fame, ...n.fame } }; }
  // who works at Dion's club and its books, when the newer save has never had them
  if (older.night && older.night.staff && !(newer.night && newer.night.staff)) out.night = older.night;
  return out;
}

export class Sim {
  constructor(life, opts = {}) {
    this.life = life; this.now = opts.now || (() => Date.now()); this.rand = opts.rand || Math.random; this.listeners = new Set();
    this.s = life.s.sim = ensureSim(life.s.sim, this.now()); this.realMoneyIn(); life.bill = (who, n, what) => { if (!this.charge(who, n, what)) this.pay(who, -Math.min(n, Math.max(0, this.cash(who)))); };
  }
  // after life.load() replaced life.s
  reload() { this.s = this.life.s.sim = ensureSim(this.life.s.sim, this.now()); this.realMoneyIn(); this.emit(); }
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

  // ---- households (owner, 2026-12-17: "I need a household button that shows households… play as different households…
  // I should be able to create characters")
  householdName(home) { return (this.s.households[home] && this.s.households[home].name) || HOUSEHOLD_NAMES[home] || 'Household'; }
  // Every household: the canon ones first, then the ones he made, each with its members (eldest first). Personas and city people
  // he only met have no household.
  households() {
    const by = {};
    for (const p of Object.values(this.s.people)) {
      if (!p || !p.home || p.gone || String(p.id).startsWith('npc:') || String(p.id).startsWith('actor:')) continue;
      (by[p.home] = by[p.home] || []).push(p.id);
    }
    for (const h of Object.keys(this.s.households)) by[h] = by[h] || [];
    const order = [...HOUSEHOLD_ORDER.filter((h) => by[h]), ...Object.keys(by).filter((h) => !HOUSEHOLD_ORDER.includes(h)).sort()];
    const age = (id) => -STAGE_IDS.indexOf(this.person(id).stage);
    return order.map((home) => ({ id: home, name: this.householdName(home), members: by[home].sort((a, b) => age(a) - age(b) || this.name(a).localeCompare(this.name(b))) }));
  }
  // Who he can play: everyone (owner, 2026-12-24: "every character should be playable"). inGame (cast.js) knows the ones with no record yet.
  canPlay(id) {
    if (this.guest && id === 'tarell') return false;   // a visitor is never him (guest.js)
    if ((this.person(id) || {}).gone) return false;
    return !!(this.person(id) || this.inGame && this.inGame(id));
  }
  // A character he makes: a new person, in a household he picks or a new one of their own.
  createCharacter({ name, gender, stage, home, household } = {}) {
    const nm = String(name || '').trim().slice(0, 40); if (!nm) return { ok: false, why: 'Give them a name.' };
    const g = gender === 'f' ? 'f' : gender === 'm' ? 'm' : 'x', st = STAGE_IDS.includes(stage) ? stage : 'youngadult';
    let h = home;
    if (!h || h === 'new') {
      let n = 1; while (this.s.households['hh' + n]) n++; h = 'hh' + n;
      this.s.households[h] = { name: String(household || '').trim().slice(0, 40) || `The ${nm.split(/\s+/).pop()} household`, created: this.now() };
    }
    let base = nm.toLowerCase().replace(/[^a-z0-9]+/g, '').slice(0, 16) || 'sim', id = 'c_' + base, i = 2;
    while (this.s.people[id]) id = 'c_' + base + i++;
    this.s.people[id] = { ...mkPerson({ id, name: nm, gender: g, stage: st, home: h }, this.now()), canon: false };
    this.note(`${nm} joined ${this.householdName(h)}.`);
    this.save();
    return { ok: true, id, home: h };
  }
  // ---- a household he makes (owner, 2026-12-26: "create a household if i want to add more than 1 person", "You start with 20,000", "first have you pick
  // somewhere to live"): the people first, then a house, one purse between them
  makeHousehold(name, people = []) { let n = 1; while (this.s.households['hh' + n]) n++; const h = 'hh' + n, last = String((people[0] || {}).name || '').trim().split(/\s+/).pop();
    this.s.households[h] = { name: String(name || '').trim().slice(0, 40) || (last ? `The ${last} household` : 'New household'), created: this.now(), purse: 1 };
    this.s.cash[h] = 500; this.s.bank[h] = START_MONEY - 500; for (const p of people) this.join(h, p); this.save(); return h; }
  join(h, { id, name, gender, stage }) { const p = this.adopt(id, name, gender); if (!p) return null; const was = p.home; p.name = String(name || p.name).slice(0, 40); p.home = h;
    if (was && was !== h && this.s.households[was] && !this.s.households[was].place && !Object.values(this.s.people).some((q) => q.home === was)) { delete this.s.households[was]; delete this.s.cash[was]; delete this.s.bank[was]; }
    p.canon = false; if (STAGE_IDS.includes(stage)) p.stage = stage; this.note(`${p.name} joined ${this.householdName(h)}.`, id); this.save(); return p; }
  nameHousehold(h, name) { const q = this.s.households[h], n = String(name || '').trim().slice(0, 40); if (!q || !n) return false; q.name = n; this.save(); return true; }
  // the house a household lives in (homes.js), and who lives in that house
  placeOf(who = this.me) { const p = this.person(who), h = p && this.s.households[p.home]; return h && h.place && PROPERTY[h.place] && PROPERTY[h.place].live ? { kind: h.place, ...PROPERTY[h.place] } : null; }
  livedIn(kind) { return Object.keys(this.s.households).find((h) => this.s.households[h].place === kind) || null; }
  homeless(who = this.me) { const p = this.person(who), h = p && this.s.households[p.home]; return !!(h && !h.place); }
  moveIn(h, kind) { const q = this.s.households[h], d = PROPERTY[kind]; if (!q || !d || !d.live) return { ok: false, text: '' };
    const folk = Object.values(this.s.people).filter((p) => p.home === h && !p.gone), grown = folk.filter((p) => ['youngadult', 'adult', 'elder'].includes(p.stage)).map((p) => p.id), who = grown[0]; if (!folk.length) return { ok: false, text: 'Make somebody to live there first.' }; if (!who) return { ok: false, text: 'Somebody grown has to live there too.' };
    const o = this.owned(kind); if (o && !o.owners.some((x) => grown.includes(x))) return { ok: false, text: `${this.name(o.owners[0])} owns that one.` }; if (d.fix && !(o && o.fixed) ) return { ok: false, text: 'Nobody can live there until it is fixed up.' };
    if (!o) { const r = this.buy(kind, null, who); if (!r.ok) return r; this.owned(kind).owners = grown; }
    { const pk = Math.max(0, Math.min(500, this.cash(who)) - this.pocket(who)); if (pk) this.moveMoney('out', pk, who); }   // the house comes out of the bank: some of what is left is on them
    q.place = kind; this.check(); this.save(); return { ok: true, who, text: `🔑 ${q.name} moved in: ${d.name}. $${this.cash(who).toLocaleString()} left.` }; }
  // somebody he made is deleted: out of the household, and an empty household is gone with its house
  unmake(id) { const p = this.s.people[id]; if (!p) return; const h = p.home; delete this.s.people[id]; delete this.s.cash[id]; delete this.s.bank[id]; for (const k of Object.keys(this.s.bonds)) if (k.split('|').includes(id)) delete this.s.bonds[k];
    for (const q of Object.values(this.s.people)) if (q.parents) q.parents = q.parents.filter((x) => x !== id);
    const left = Object.values(this.s.people).filter((q) => q.home === h); for (const q of this.s.property) q.owners = q.owners.filter((x) => x !== id);
    this.s.property = this.s.property.filter((q) => { if (q.owners.length) return true; if (this.s.households[h] && this.s.households[h].place === q.kind && left.length) { q.owners = [left[0].id]; return true; } return false; });
    if (this.s.households[h] && !left.length) { delete this.s.households[h]; delete this.s.cash[h]; delete this.s.bank[h]; } this.save(); }
  // people he made before there were homes to pick: a household with its $20,000, so they show up with everybody else's
  settleMade(list) { let n = 0; for (const s of list) { const p = this.person(s.id); if (p && p.home && this.s.households[p.home] && !this.s.households[p.home].purse) { const h = p.home, folk = Object.values(this.s.people).filter((q) => q.home === h);
        const had = folk.reduce((a, q) => a + Math.round(this.s.cash[q.id] || 0) + Math.round(this.s.bank[q.id] || 0), 0); for (const q of folk) { this.s.cash[q.id] = 0; this.s.bank[q.id] = 0; }
        this.s.households[h].purse = 1; this.s.cash[h] = 500; this.s.bank[h] = Math.max(0, START_MONEY - 500 + Math.max(0, had - 500 * folk.length)); n++; } else if (!p || !p.home) { this.makeHousehold('', [s]); n++; } }
    if (n) this.save(); return n; }
  // someone he made in Create-A-Sim, the first time he plays them: a household of their own, like a character made here
  settle(id, name, gender, stage) {
    const p = this.adopt(id, name, gender); if (!p || p.home) return p; if (STAGE_IDS.includes(stage)) p.stage = stage; this.makeHousehold('', [{ id, name, gender, stage }]); return p;
  }
  // Someone's family: everyone joined to them by blood (parents, children, siblings and on out) or by a partner they're married to
  // or together with, and those people's families, so the tree he sees while playing as someone is that person's family only
  // (owner, 2026-12-17: "the only family tree it should show is… if I'm playing as that character, that person's family tree").
  // brothers and sisters: a shared parent, or named as such when their parents aren't on record (Dion and Kobe)
  sibs(id) { const p = this.person(id); if (!p) return []; return Object.values(this.s.people).filter((q) => q.id !== id && ((q.sibs || []).includes(id) || (p.sibs || []).includes(q.id) || (p.parents || []).some((x) => (q.parents || []).includes(x)))).map((q) => q.id); }
  // how they get along with their own people, closest first
  ties(id) { return tiesOf(id).filter((t) => this.person(t.id) && !hushed(this.me, id, t.id)).map((t) => ({ ...t, name: this.name(t.id), rel: this.relation(t.id, id) })); }
  familyOf(id) {
    const seen = new Set(); if (!this.person(id)) return seen;
    const kids = {}; for (const p of Object.values(this.s.people)) for (const par of p.parents || []) (kids[par] = kids[par] || []).push(p.id);
    const partners = {};
    for (const [k, v] of Object.entries(this.s.bonds)) { if (!v || !['married', 'steady', 'engaged'].includes(v.stage)) continue; const [a, b] = k.split('|'); (partners[a] = partners[a] || []).push(b); (partners[b] = partners[b] || []).push(a); }
    const q = [id];
    while (q.length) {
      const x = q.shift(); if (seen.has(x) || !this.person(x)) continue; seen.add(x);
      for (const y of [...(this.person(x).parents || []), ...(kids[x] || []), ...(partners[x] || []), ...this.sibs(x)]) if (!seen.has(y) && !hushed(this.me, x, y)) q.push(y);
    }
    return seen;
  }

  // ---- money: pocket and bank. cash() is all they can spend
  // whose purse: a household he made shares one
  acct(who = this.me) { const p = this.s.people[who], h = p && p.home && this.s.households[p.home]; return h && h.purse ? p.home : who; }
  pocket(who = this.me) { return Math.round(this.s.cash[this.acct(who)] || 0); }
  bank(who = this.me) { return Math.round(this.s.bank[this.acct(who)] || 0); }
  cash(who = this.me) { return this.pocket(who) + this.bank(who); }
  // money in goes to the pocket (or straight to the bank: wages, a loan, a house sold); money out leaves the pocket first, then the bank
  pay(who, amount, to = 'pocket') { const a = this.acct(who), c = this.s.cash, b = this.s.bank; amount = Math.round(amount) || 0;
    if (amount >= 0) { const m = to === 'bank' ? b : c; m[a] = Math.round((m[a] || 0) + amount); return; }
    const p = Math.max(0, Math.round(c[a] || 0)), out = -amount, fromP = Math.min(p, out), rest = out - fromP, fromB = Math.min(Math.max(0, Math.round(b[a] || 0)), rest);
    c[a] = Math.round((c[a] || 0) - fromP - (rest - fromB)); if (fromB) b[a] = Math.round(b[a] - fromB); }
  spend(who, amount) { if (this.cash(who) < amount) return false; this.pay(who, -amount); return true; }
  // he gives whoever he is playing money by typing it in (owner, 2026-12-30: "i need to be able to give my charceter moeny"): the numbers become exactly these. Never for a visitor
  setPurse(pocket, bank, who = this.me) { if (this.guest) return { ok: false, text: '' };
    const p = typed(pocket), b = typed(bank);
    if (!(p <= 1e12 && b <= 1e12)) return { ok: false, text: 'Enter numbers.' };
    const a = this.acct(who); this.s.cash[a] = p; this.s.bank[a] = b; this.save(); return { ok: true, text: `💵 ${this.name(who)} has $${(p + b).toLocaleString()} now.` }; }
  // give any of his characters money, whoever he is playing (owner, 2026-12-30: "give everyone a give money feature, all my characters not visitors"); into their bank, on top of what they have
  giveTo() { return this.guest ? [] : this.households().flatMap((h) => h.members.filter((id) => !['baby', 'toddler'].includes(this.person(id).stage)).map((id) => ({ id, name: this.name(id), house: h.name }))); }
  giveMoney(who, amount) { if (!this.giveTo().some((q) => q.id === who)) return { ok: false, text: '' };
    const n = typed(amount); if (!(n > 0 && this.cash(who) + n <= 1e12)) return { ok: false, text: 'Enter an amount.' };
    this.pay(who, n, 'bank'); const t = this.note(`🎁 ${this.name(who)} was given $${n.toLocaleString()}.`, who); this.save(); return { ok: true, text: t }; }
  // between the two: 'in' = pocket to bank, 'out' = bank to pocket
  moveMoney(dir, amount, who = this.me) { const a = this.acct(who), have = Math.max(0, dir === 'in' ? this.pocket(who) : this.bank(who)), n = amount === 'all' ? have : Math.round(Number(amount) || 0);
    if (n <= 0) return { ok: false, text: have ? 'Enter an amount.' : dir === 'in' ? 'Your pocket is empty.' : 'Nothing in the bank.' }; if (n > have) return { ok: false, text: `You have $${have.toLocaleString()} ${dir === 'in' ? 'on you' : 'in the bank'}.` };
    const k = dir === 'in' ? 1 : -1; this.s.cash[a] = this.pocket(who) - k * n; this.s.bank[a] = this.bank(who) + k * n; this.save(); return { ok: true, text: dir === 'in' ? `🏦 $${n.toLocaleString()} put in the bank.` : `👛 $${n.toLocaleString()} taken out.` }; }
  // the numbers he once typed in as his real money are game money now: moved in one time, on top of what he had
  realMoneyIn() { if (this.s.moneyIn) return; const m = this.life.s.money; if (!m || !this.s.people.tarell) return; this.s.moneyIn = 1;
    for (const [k, to] of [['pocket', this.s.cash], ['bank', this.s.bank]]) { const n = Math.round(Number(m[k]) || 0); if (n > 0) to.tarell = Math.round((to.tarell || 0) + n); } }
  // ---- debt
  debtState(who = this.me) { if (!this.s.debt) this.s.debt = {}; const d = this.s.debt[who] || (this.s.debt[who] = { credit: 680, loans: [], missed: 0, seq: 0 }); if (!Array.isArray(d.loans)) d.loans = []; return d; }
  credit(who = this.me) { return Math.round(this.debtState(who).credit); }
  debtTotal(who = this.me) { return Math.round(this.debtState(who).loans.reduce((a, l) => a + l.balance, 0)); }
  loanRoom(who, kind) { const d = this.debtState(who), owed = d.loans.filter((l) => l.kind === kind).reduce((a, l) => a + l.balance, 0);
    const cap = kind === 'card' ? cardLimit(d.credit) : kind === 'bank' ? bankLimit(d.credit) : 5000; return Math.max(0, Math.round(cap - owed)); }
  addLoan(who, kind, amount, why) { const d = this.debtState(who); let l = kind === 'card' && d.loans.find((x) => x.kind === 'card');
    if (!l) { l = { id: 'L' + (++d.seq), kind, balance: 0, start: this.now(), last: Math.floor(this.now() / DAY), why: why || '' }; d.loans.push(l); }
    l.balance = Math.round(l.balance + amount); return l; }
  borrow(kind, amount) { const who = this.me, L = LOANS[kind]; amount = Math.round(Number(amount) || 0);
    if (!L) return { ok: false, text: 'No such loan.' }; if (amount < 50) return { ok: false, text: 'Borrow at least $50.' };
    const d = this.debtState(who); if (L.minCredit && d.credit < L.minCredit) return { ok: false, text: `The bank turned you down: credit score ${this.credit(who)} (needs ${L.minCredit}).` };
    const room = this.loanRoom(who, kind); if (amount > room) return { ok: false, text: room ? `${L.label}: you can borrow up to $${room} right now.` : `${L.label}: no room left.` };
    this.addLoan(who, kind, amount, 'borrowed'); this.pay(who, amount, kind === 'shark' ? 'pocket' : 'bank'); if (kind === 'shark') this.stat(who, 'sharkLoans');
    const text = this.note(`💳 ${L.label}: borrowed $${amount}. ${kind === 'shark' ? 'Kobe\'s crew expects it back, with interest (4% a day).' : `Interest ${(L.rate * 100).toFixed(1)}% a day.`}`, who);
    this.save(); return { ok: true, text }; }
  repay(loanId, amount) { const who = this.me, d = this.debtState(who), l = d.loans.find((x) => x.id === loanId); if (!l) return { ok: false, text: 'No such loan.' };
    const want = amount === 'all' ? l.balance : Math.round(Number(amount) || 0), pay = Math.min(want, l.balance, this.cash(who));
    if (pay <= 0) return { ok: false, text: 'Not enough money.' }; this.pay(who, -pay); l.balance -= pay;
    if (l.balance <= 0) { d.loans = d.loans.filter((x) => x !== l); d.credit = Math.min(850, d.credit + 8); }
    const free = !d.loans.length; if (free && this.life.s.chars[who]) this.life.addMoodlet('debtfree', who);
    const text = this.note(`💵 Paid $${pay} on the ${LOANS[l.kind].label.toLowerCase()}.${l.balance > 0 ? ` $${l.balance} left.` : ' Paid off!'}${free ? ' Debt free!' : ''}`, who);
    this.save(); return { ok: true, text }; }
  // a bill: cash first, the rest on the card while it has room; returns false only when neither covers it
  // the policies he pays for take their part of a bill first (moreLife.js)
  charge(who, amount, what) { if (this.more) { const n = this.more.bill(who, amount, what); if (n < amount) { this.note(`🩹 Insurance covered $${amount - n} of ${what}.`, who); amount = n; } } const c = this.cash(who); if (c >= amount) { this.pay(who, -amount); return 'cash'; }
    const rest = amount - Math.max(0, c), room = this.loanRoom(who, 'card'); if (rest > room) return false;
    if (c > 0) this.pay(who, -c); this.addLoan(who, 'card', rest, what); this.note(`💳 $${rest} of ${what} went on the credit card.`, who); return 'card'; }
  // once a day: interest, then the minimum payment
  debtDay(who, days, out) { const d = this.debtState(who); if (!d.loans.length) return;
    for (const l of d.loans) { const L = LOANS[l.kind]; l.balance = Math.round(l.balance * Math.pow(1 + L.rate, days));
      const due = Math.min(l.balance, Math.max(L.floor, Math.round(l.balance * L.min)));
      if (this.cash(who) >= due) { this.pay(who, -due); l.balance -= due; l.missed = 0; d.credit = Math.min(850, d.credit + 1); }
      else { l.missed = (l.missed || 0) + 1; d.credit = Math.max(300, d.credit - (l.kind === 'shark' ? 0 : 20));
        if (l.missed >= 3) { if (l.kind === 'shark') { out.push(this.note(`🚪 Kobe's crew came by about the $${l.balance} you owe them. Pay it back soon.`, who)); this.stat(who, 'sharkVisits'); const st = this.s.street[who]; if (st) st.rep = Math.max(0, (st.rep || 0) - 5); }
          else out.push(this.note(`📞 Collections: ${LOANS[l.kind].label.toLowerCase()} is ${l.missed} payments behind ($${l.balance}). Credit score ${Math.round(d.credit)}.`, who));
          if (this.life.s.chars[who]) this.life.addMoodlet('collectors', who); }
        else out.push(this.note(`⚠️ Missed a $${due} payment on the ${LOANS[l.kind].label.toLowerCase()}. Credit score ${Math.round(d.credit)}.`, who)); } }
    d.loans = d.loans.filter((l) => l.balance > 0);
    if (this.debtTotal(who) > 5000 && this.life.s.chars[who]) this.life.addMoodlet('debt', who); }
  trimester(id) { const q = this.s.pregnancies.find((x) => x.mother === id); if (!q) return 0; if (q.ready) return 3; return Math.min(3, 1 + Math.floor((this.now() - (q.start || 0)) / Math.max(1, ((q.due || 0) - (q.start || 0)) / 3))); }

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
      for (const p of Object.values(this.s.people)) { if (p.gone) continue;
        p.ageAcc = (p.ageAcc || 0) + dt / per;
        while (p.ageAcc >= 1) { p.ageAcc -= 1; p.stageDay = (p.stageDay || 0) + 1; const st = this.stage(p.id); if (p.stageDay >= st.days) out.push(this.ageUp(p.id)); }
      }
    }
    for (const preg of this.s.pregnancies) { const tr = this.trimester(preg.mother), m = preg.mother, here = !!this.life.s.chars[m];
      if (!preg.ready && tr > (preg.tri || 1)) { preg.tri = tr;
        out.push(this.note(tr === 2 ? `🤰 ${this.name(m)} is in the second trimester: the bump is showing now.` : `🤰 ${this.name(m)} is in the third trimester: tired, uncomfortable, and nearly there. Get the nursery ready.`, m));
        if (here) this.life.addMoodlet(tr === 3 ? 'thirdtri' : 'babyglow', m); }
      if (!preg.ready && (preg.tri || 1) === 1 && here && this.rand() < 0.04) this.life.addMoodlet('morningsick', m); }
    for (const preg of this.s.pregnancies) if (!preg.ready && now >= preg.due) { preg.ready = true; out.push(this.note(`🤰 ${this.name(preg.mother)} is ready to have the baby. Open Life › Family.`, preg.mother)); }
    for (const [who, st] of Object.entries(this.s.street)) { st.heat = Math.max(0, (st.heat || 0) - dt / 36e5 * 6); if (st.jailUntil && now >= st.jailUntil) { st.jailUntil = 0; out.push(this.note(`🔓 ${this.name(who)} is out of jail.`, who)); } }
    const day = Math.floor(now / DAY);
    if (this.s.debtDay !== day) { const days = this.s.debtDay == null ? 0 : Math.min(30, day - this.s.debtDay); this.s.debtDay = day; if (days > 0) for (const who of Object.keys(this.s.debt || {})) this.debtDay(who, days, out); }
    if (this.s.rentDay !== day) { if (this.s.rentDay != null) for (const pr of this.s.property) { const d = PROPERTY[pr.kind]; if (d && !this.livedIn(pr.kind) && (d.income || pr.fixed && d.fix)) { const share = Math.round((pr.fixed && d.fix ? d.fix.rent : d.income) * (this.has(pr.owners[0], 'wealth') ? 1.1 : 1)); this.pay(pr.owners[0], share); } } this.s.rentDay = day; }
    if (this.s.loveDay == null) this.s.loveDay = Math.floor(last / DAY);   // first run: count from the last tick, not from now
    if (this.s.loveDay !== day) {
      {
        const days = Math.min(30, day - this.s.loveDay);
        for (const [k, bd] of Object.entries(this.s.bonds)) if (bd.stage !== 'none' && k.split('|').includes(this.me)) {
          const quiet = (now - (bd.lastRom || bd.since || now)) / DAY; if (quiet > 1) bumpSpark(bd, -SPARK_DECAY * Math.min(days, quiet), now);
          if ((bd.spark || 60) < 15 && bd.stage !== 'married' && this.rand() < .25) { const o = k.split('|').find((x) => x !== this.me); bd.stage = 'none'; bd.livesTogether = false; out.push(this.note(`💔 ${this.name(o)} ended things: it had gone cold between you.`)); }
        }
        const keep = [];
        for (const sc of this.s.secrets || []) { const bd = this.s.bonds[key2(sc.who, sc.partner)]; if (!bd || bd.stage === 'none') continue;
          if (this.rand() < (SECRET_ODDS[sc.what] || .12) * days) out.push(this.caught(sc.who, sc.partner, sc.what, sc.with)); else if (now - sc.t < 14 * DAY) keep.push(sc); }
        this.s.secrets = keep;
        const ppl = Object.values(this.s.people).map((p) => ({ id: p.id, name: p.name, playable: p.playable, adult: canRomance(p) }));
        for (const line of npcLoveDay(ppl, this.s.bonds, key2, this.rand, now, (a, b) => this.related(a, b)).slice(0, 3)) out.push(this.note(line));
      }
      this.s.loveDay = day;
    }
    for (const kid of Object.values(this.s.people)) if (kid.kid) kid.kid.fed = clamp((kid.kid.fed || 0) - dt / 36e5 * 4, 0, 100);
    if (this.days) out.push(...this.days.tick());
    if (this.pets) out.push(...this.pets.tick());
    if (this.occ) out.push(...this.occ.tick());
    if (this.stand) out.push(...this.stand.tick());
    out.push(...careerTick(this, CAREERS));
    if (this.more) out.push(...this.more.tick());
    if (out.length) this.check();
    return out.filter(Boolean);
  }
  setAging(mode, speed) { if (['auto', 'manual'].includes(mode)) this.s.settings.aging = mode; if (speed && AGING[speed]) this.s.settings.speed = speed; this.note(`Aging is ${this.s.settings.aging}${this.s.settings.aging === 'auto' ? ' (' + this.s.settings.speed + ')' : ' (birthday cakes)'}.`); return this.s.settings; }

  // ---- bonds: the relationship path. Romance and friendship numbers stay in life.js (the bars); the stage is here.
  bond(a, b) { const k = key2(a, b); return this.s.bonds[k] || (this.s.bonds[k] = { stage: 'none', since: 0, livesTogether: false }); }
  bondLabel(a, b) { const bd = this.s.bonds[key2(a, b)]; return bd ? BOND_LABEL[bd.stage] || '' : ''; }
  partners(id) { return Object.entries(this.s.bonds).filter(([k, v]) => v.stage !== 'none' && k.split('|').includes(id)).map(([k, v]) => ({ id: k.split('|').find((x) => x !== id) || id, ...v })); }
  // an uncle or aunt: a brother or sister of a parent, or of the step-parent who raised them
  uncleOf(u, n) { const N = this.person(n); if (!N) return false; const up = new Set(N.parents || []); for (const x of N.parents || []) for (const q of this.partners(x)) if (q.stage === 'married') up.add(q.id); return !up.has(u) && [...up].some((x) => this.sibs(x).includes(u)); }
  related(a, b) {
    // blood family never date: parents, children, siblings, grandparents (a step-family isn't blood, but Dion's household
    // is still off limits to his own play: stepdad / stepchild too)
    const A = this.person(a), B = this.person(b); if (!A || !B) return false;
    const par = (p) => p.parents || [];
    if (par(A).includes(b) || par(B).includes(a)) return true;
    if (par(A).some((x) => par(B).includes(x))) return true;
    if (par(A).some((x) => par(this.person(x) || {}).includes(b)) || par(B).some((x) => par(this.person(x) || {}).includes(a))) return true;
    if (this.sibs(a).includes(b) || par(A).some((x) => this.sibs(x).some((y) => y === b || par(B).includes(y))) || par(B).some((x) => this.sibs(x).includes(a))) return true;
    const spouses = (id) => this.partners(id).filter((q) => q.stage === 'married').map((q) => q.id);
    if (this.uncleOf(a, b) || this.uncleOf(b, a)) return true;
    if (spouses(a).some((s) => par(B).includes(s)) || spouses(b).some((s) => par(A).includes(s))) return true;
    return false;
  }
  // Romance options for the social menu: each needs the stage before it and the numbers from life.js.
  romanceOptions(target) {
    const me = this.me, P = this.person(target.id) || null, r = this.life.rel(target.id), bd = this.s.bonds[key2(me, target.id)] || { stage: 'none' };
    const ok = !(P && !canRomance(P)) && !(P && this.related(me, target.id)) && !r.family && canRomance(this.person(me));
    if (!ok) return [];
    const o = [], at = BOND_STAGES.indexOf(bd.stage);
    // flirting: five styles (their favourite works best, the one they hate backfires); dates at places that suit them
    for (const [k, st] of Object.entries(STYLES)) if (k !== 'bold' || r.romance >= 15) o.push({ label: st.label, rom: 'flirt:' + k, group: 'flirt' });
    if (at >= 1) for (const v of bestVenues(this.appeal(target.id))) o.push({ label: VENUES[v].label, rom: 'outing:' + v, group: 'date' });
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
    const other = this.partners(me).filter((q) => q.id !== id && q.stage !== 'none');   // someone he's already with
    if (step.startsWith('flirt:') || step.startsWith('outing:')) {
      const kind = step.split(':')[0], k = step.split(':')[1], ap = this.appeal(id), att = attraction(this.appeal(me), ap).v;
      if (kind === 'flirt') {
        const st = STYLES[k], ch = flirtChance(k, ap, att, r.romance, mood.score), win = this.rand() < ch, line = st.lines[Math.floor(this.rand() * st.lines.length)];
        if (win) { fx(2, ap.style === k ? 9 : 6, 'flirt'); bumpSpark(bd, 6, this.now()); res = { ok: true, anim: [st.me, st.ok], line, text: `${line} ${n} ${ap.style === k ? 'lights up: that is exactly their thing.' : 'smiles back.'}` }; }
        else { fx(ap.hate === k ? -4 : -1, ap.hate === k ? -8 : ap.style === k ? 0 : -3, ap.style === k ? null : 'rejected'); res = { ok: false, anim: [st.me, st.no], line, text: `${line} ${n} ${ap.hate === k ? 'is not into that at all.' : 'laughs it off.'}` }; }
        this.stat(me, 'flirts');
      } else {
        const v = VENUES[k]; if (!this.spend(me, v.cost)) return { ok: false, text: `A ${v.label.replace(/^\S+\s/, '').toLowerCase()} costs §${v.cost}. Not enough cash.` };
        const sc = dateScore(k, ap, att, bd.spark == null ? 60 : bd.spark, this.rand);
        const g = { amazing: [8, 16, 30, 'kiss', `An amazing night: ${n} didn't want it to end.`], good: [5, 8, 14, 'hugged', `A good date. ${n} had fun.`], awkward: [-1, -3, -6, null, `An awkward date. ${n} checked their phone a lot.`] }[sc.grade];
        fx(g[0], g[1], g[3]); bumpSpark(bd, g[2], this.now()); this.stat(me, 'dates'); this.life.fill({ fun: sc.grade === 'awkward' ? 5 : 25, social: 25 });
        res = { ok: sc.grade !== 'awkward', fade: true, venue: k, area: v.area, grade: sc.grade, text: `${v.label}: ${g[4]}` };
      }
      if (other.length) this.cheat(me, other, kind === 'outing' ? 'date' : k === 'bold' ? 'bold' : 'flirt', id, res);
      this.note(res.text); this.check(); this.save(); return res;
    }
    switch (step) {
      case 'date': if (roll) { bd.stage = 'dating'; bd.since = this.now(); fx(4, 10, 'flirt'); this.stat(me, 'dates'); res = { ok: true, text: `${n} says yes. You two are dating.` }; } else { fx(-2, -4, 'rejected'); res = { ok: false, text: `${n} isn't ready to date yet.` }; } break;
      case 'steady': if (roll) { bd.stage = 'steady'; fx(5, 10, 'kiss'); res = { ok: true, text: `It's official: you and ${n} are going steady.` }; } else { fx(-2, -5, 'rejected'); res = { ok: false, text: `"Let's slow down." ${n} wants more time.` }; } break;
      case 'propose': if (roll) { bd.stage = 'engaged'; fx(8, 12, 'kiss'); res = { ok: true, text: `💍 ${n} says YES. You're engaged.` }; } else { fx(-6, -10, 'rejected'); res = { ok: false, text: `${n} says "not yet." It stings.` }; } break;
      case 'marry': bd.stage = 'married'; bd.since = this.now(); bd.livesTogether = true; fx(10, 10, 'kiss'); res = { ok: true, fade: true, text: `💒 You and ${n} are married. The whole family came.` }; break;
      case 'movein': if (roll || bd.stage !== 'steady') { bd.livesTogether = true; const p = this.person(id); if (p && !p.playable) p.home = this.person(me).home; fx(4, 4, 'hugged'); res = { ok: true, text: `🏠 ${n} moves in with you.` }; } else { fx(-1, -3, 'rejected'); res = { ok: false, text: `${n} wants to wait before moving in.` }; } break;
      case 'intimate': bumpSpark(bd, 12, this.now()); fx(3, 6, 'kiss'); this.life.fill({ fun: 25, social: 20, energy: -10 }); res = { ok: true, fade: true, text: `🌙 You and ${n} spend the night together.` }; break;
      case 'baby': { fx(3, 6, 'kiss'); this.life.fill({ fun: 20, social: 20, energy: -10 });
        const P = this.person(id), M = this.person(me);
        const mother = M.gender === 'f' ? me : P && P.gender === 'f' ? id : null, father = mother === me ? id : me;
        if (!mother) { res = { ok: true, fade: true, text: `🌙 You and ${n} spend the night together. (Two dads: adopt a baby from Life › Family.)` }; break; }
        if (this.s.pregnancies.some((q) => q.mother === mother)) { res = { ok: true, fade: true, text: `🌙 A quiet night together. ${this.name(mother)} is already expecting.` }; break; }
        const elder = this.person(mother).stage === 'elder';
        if (!elder && this.rand() < 0.6) { this.s.pregnancies.push({ mother, father, start: this.now(), due: this.now() + 3 * TRI, ready: false, tri: 1 }); if (this.life.s.chars[mother]) this.life.addMoodlet('babyglow', mother); this.stat(me, 'babiesTried'); res = { ok: true, fade: true, text: `🌙 A night together… and later, a positive test. ${this.name(mother)} is pregnant! Three trimesters, a day each: the baby is due in 3 days (Life › Family).` }; }
        else res = { ok: true, fade: true, text: `🌙 A night together. No baby this time; try again another night.` };
        break; }
      case 'breakup': bd.stage = 'none'; bd.livesTogether = false; fx(-25, -40, 'argued'); res = { ok: true, text: `💔 You and ${n} are over.` }; break;
      default: return { ok: false, text: '' };
    }
    if (['intimate', 'baby'].includes(step) && other.length) this.cheat(me, other, 'intimate', id, res);
    if (['date', 'steady', 'propose', 'marry', 'movein'].includes(step) && res.ok) bumpSpark(bd, 10, this.now());
    this.note(res.text); this.check(); this.save(); return res;
  }
  // ---- deeper romance (romance.js): each person's type, how drawn they are to him, the spark, secrets and getting caught
  appeal(id) { const own = (this.s.appeal || {})[id], w = !own && this.life.sims && (this.life.sims()[id] || {}).who; return appealOf(id, own || (w && appealFrom(w, Object.keys(APPEAL_TRAITS))) || undefined); }
  setAppeal(id, a) { (this.s.appeal || (this.s.appeal = {}))[id] = a; this.save(); }
  attractionTo(id) { const a = attraction(this.appeal(this.me), this.appeal(id)); return { ...a, word: attractionWord(a.v) }; }
  spark(a, b) { const bd = this.s.bonds[key2(a, b)]; return bd && bd.stage !== 'none' ? { v: Math.round(bd.spark == null ? 60 : bd.spark), word: sparkWord(bd.spark == null ? 60 : bd.spark) } : null; }
  // romance with someone else while committed: seen at once now and then, else a secret that may come out later
  cheat(me, others, what, withId, res) {
    for (const o of others) {
      if (this.rand() < .18) { const e = this.caught(me, o.id, what, withId); res.text += ' ' + e; }
      else (this.s.secrets || (this.s.secrets = [])).push({ who: me, partner: o.id, with: withId, what, t: this.now() });
    }
  }
  caught(me, partnerId, what, withId) {
    const bd = this.bond(me, partnerId), e = caughtEffects(bd.stage, what, this.rand), r = this.life.rel(partnerId), nm = this.name(partnerId), w = this.name(withId);
    bumpSpark(bd, e.spark, this.now()); r.romance = clamp(r.romance + e.romance, 0, 100); r.friend = clamp(r.friend + e.friend, -100, 100); this.life.addMoodlet('argued');
    this.stat(me, 'caught');
    if (e.leave) { bd.stage = 'none'; bd.livesTogether = false; return this.note(`💔 ${nm} found out about you and ${w}. It's over: ${nm} left you.`); }
    return this.note(`😠 ${nm} found out about you and ${w}. A huge fight; things are ${sparkWord(bd.spark).replace(/^\S+\s/, '').toLowerCase()} now.`);
  }
  // Birth (or adoption). The baby joins the family tree, the parents' home and the goals.
  // where: 'hospital' (owner, 2026-12-17: "you should go to the hospital to give birth or do a home birth"): Empire General's
  // maternity ward, a $250 bill paid by whoever is playing when they can (no one is ever turned away), or 'home' with a midwife
  haveBaby(motherId, name, gender, where = 'hospital') {
    const i = this.s.pregnancies.findIndex((q) => q.mother === motherId && (q.ready || this.now() >= q.due));
    if (i < 0) return { ok: false, text: 'Not due yet.' };
    const q = this.s.pregnancies.splice(i, 1)[0];
    const home = where === 'home';
    const paid = home ? null : this.charge(this.me, 250, 'the hospital bill'); const bill = paid === 'cash' ? ' (hospital bill $250)' : paid === 'card' ? ' (the $250 bill went on the credit card)' : '';
    const r = this.newKid([q.mother, q.father], name, gender, home ? `🏠 ${this.name(q.mother)} had a home birth with a midwife` : `🏥 ${this.name(q.mother)} had the baby at Empire General${bill}`);
    if (r.ok && this.s.people[r.id]) this.s.people[r.id].born = home ? 'home' : 'hospital';
    this.save(); return { ...r, where: home ? 'home' : 'hospital' };
  }
  adoptBaby(parents, name, gender) { if (!this.spend(this.me, 500)) return { ok: false, text: 'Adoption costs $500.' }; return this.newKid(parents, name, gender, '👶 You adopted a baby'); }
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
  skill(who_, sk, by) { const p = this.person(who_); if (!p) return 0; const who = by > 0 && this.life.sims && (this.life.sims()[who_] || {}).who; p.skills[sk] = clamp((p.skills[sk] || 0) + by * (who ? skillRate(who, sk) : 1) * (by > 0 && (sk === 'logic' || sk === 'science') && this.s.more && ((this.s.more.me[who_] || {}).t || {}).glasses ? 1.12 : 1), 0, 10); return p.skills[sk]; }
  skillLv(who, sk) { const p = this.person(who); return Math.floor((p && p.skills[sk]) || 0); }
  stat(who, k, by = 1) { const st = this.s.stats[who] || (this.s.stats[who] = {}); st[k] = (st[k] || 0) + by; return st[k]; }

  // ---- jobs
  job(who = this.me) { return this.s.jobs[who] || null; }
  apply(career, who = this.me) {
    const c = CAREERS[career]; if (!c) return { ok: false, text: 'No such job.' };
    if (!isAdult(this.person(who)) && this.person(who).stage !== 'teen') return { ok: false, text: 'Too young to work.' };
    const deg = hasDegreeFor(this, career, who) ? 1 : 0; // a degree in the field starts him one step up (degrees.js)
    this.s.jobs[who] = { career, level: deg, perf: 0, shifts: 0, lastDay: null }; this.check(); this.save();
    return { ok: true, text: this.note(`💼 Hired: ${c.levels[deg][0]} at ${c.name}. Shift ${hr(c.start)}-${hr(c.end)}.`) };
  }
  quit(who = this.me) { const j = this.job(who); if (!j) return { ok: false, text: 'No job to quit.' }; delete this.s.jobs[who]; this.save(); return { ok: true, text: this.note(`You quit ${CAREERS[j.career].name}.`) }; }
  onShift(hour, who = this.me) { const j = this.job(who); if (!j) return false; const c = CAREERS[j.career]; return c.start < c.end ? hour >= c.start - 1 && hour < c.end : hour >= c.start - 1 || hour < c.end; }
  // One shift (a Sims "rabbit hole": the screen fades while he's at work). Pay, performance, promotion.
  // may he start now? (the time clock at the port asks before he does the work)
  canWork(hour, who = this.me) {
    const j = this.job(who); if (!j) return { ok: false, text: 'Get a job first (Life › Job).' };
    if (this.inJail(who)) return { ok: false, text: "Can't work from a cell." };
    if (this.life && this.life.refusesWork && this.life.refusesWork(who === this.me ? undefined : who)) return { ok: false, text: "Too bored and tense to work. Have some fun first (TV, a game, a night out)." };
    const day = Math.floor(this.now() / DAY); if (j.lastDay === day) return { ok: false, text: 'Already worked today. Come back tomorrow.' }; if (offToday(this, who)) return { ok: false, text: 'You called off today. Back tomorrow.' };
    if (!this.onShift(hour, who)) { const c = CAREERS[j.career]; return { ok: false, text: `Your shift is ${hr(c.start)}-${hr(c.end)}.` }; }
    return { ok: true, j };
  }
  // done: {part, score} = a shift worked for real (shifts.js): paid for the part he did, judged on how well
  work(hour, who = this.me, done = null) {
    let j = this.job(who);
    if (done) { if (!j) return { ok: false, text: 'No job.' }; } else { const ok = this.canWork(hour, who); if (!ok.ok) return ok; j = ok.j; if (CAREERS[j.career].real) return { ok: false, text: `This one is worked for real. Clock in at the time clock inside ${CAREERS[j.career].real}.` }; }
    const day = Math.floor(this.now() / DAY), c = CAREERS[j.career], mood = this.life.mood(), sk = this.skillLv(who, c.skill);
    const gain = clamp(18 + sk * 3 + (mood.score > 0 ? 8 : mood.score < -3 ? -10 : 0), 4, 45) * (done ? done.part * (.3 + .9 * done.score) : 1);
    j.perf = clamp(j.perf + gain + dayWorked(this, c, who), 0, 100); j.shifts++; j.lastDay = day; mark(j, day, 'w');
    const L = ladder(c, j), pay = Math.round(L[j.level][1] * (this.has(who, 'career') ? 1.25 : 1) * (hasDegreeFor(this, j.career, who) ? DEGREE_PAY : 1) * (done ? done.part : 1)); this.pay(who, pay, 'bank'); if (this.more) this.more.earned(who, pay); this.skill(who, c.skill, 0.35);
    this.life.fill(done ? { social: 8 } : (() => { const f = { energy: -30, hunger: -25, fun: -15, social: 8 }, h = homeFrom(j); for (const k in h) f[k] += h[k]; if (j.how === 'people') this.skill(who, 'charisma', .15); return f; })(), 'work');
    let text = `Shift done at ${c.name}: +$${pay}. Performance ${Math.round(j.perf)}%.`;
    const up = j.perf >= 100 && nextStep(this, c, who);
    if (up && canGoUp(this, c, who)) text += goUp(this, c, who);
    else if (up) text += up.skillOk ? ' The road splits here: pick your way up on the Career page.' : ` For ${up.title} they want ${up.skill} ${up.want}.`;
    this.note(text, who); this.check(); this.save(); return { ok: true, text, hours: (c.end - c.start + 24) % 24 || 8 };
  }

  // What a workplace sign offers (tap it in the city): work your shift if it's your job, else apply. Pure: {text, opts}.
  workplaceMenu(career, hour, who = this.me) {
    const c = CAREERS[career]; if (!c) return { text: '', opts: [] };
    const deg = hasDegreeFor(this, career, who) ? 1 : 0, p = this.person(who), j = this.job(who), shift = `Shift ${hr(c.start)}-${hr(c.end)}, $${Math.round(c.levels[deg][1] * (deg ? DEGREE_PAY : 1))} a shift to start.`;
    if (!p || (!isAdult(p) && p.stage !== 'teen')) return { text: `${c.name}. Too young to work here.`, opts: [] };
    if (this.inJail(who)) return { text: `${c.name}. Can't come in from a cell.`, opts: [] };
    if (j && j.career === career) {
      const lvl = ladder(c, j)[j.level][0], day = Math.floor(this.now() / DAY);
      if (j.lastDay === day) return { text: `${c.name}: you already worked today, ${lvl}. Come back tomorrow.`, opts: [] };
      if (!this.onShift(hour, who)) return { text: `${c.name}: your shift as ${lvl} is ${hr(c.start)}-${hr(c.end)}.`, opts: [] };
      if (c.real) return { text: `${c.name}: it's your shift, ${lvl}. Clock in at the time clock inside ${c.real}.`, opts: [] };
      return { text: `${c.name}: you're on the clock, ${lvl}.`, opts: [{ label: '💼 Start your shift', k: 'work' }] };
    }
    return { text: `${c.name} is hiring. ${shift}${j ? ` (You'd leave ${CAREERS[j.career].name}.)` : ''}`, opts: [{ label: `📝 Apply here (${c.levels[deg][0]})`, k: 'apply' }] };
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
  household() { return Object.values(this.s.people).filter((p) => (p.home === 'dion' || p.home === 'tarell') && p.id !== this.me && !p.persona && !p.playable && !String(p.id).startsWith('npc:') && !String(p.id).startsWith('actor:')).map((p) => p.id); }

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
  // sit out the sentence in the cell (the precinct's "Do the time"): out at once, but hungry, tired and unwashed
  serve(who = this.me) {
    if (!this.inJail(who)) return { ok: false, hours: 0, text: 'Not in jail.' };
    const st = this.street(who), hours = Math.max(1, Math.ceil((st.jailUntil - this.now()) / 36e5)); st.jailUntil = 0; st.heat = Math.max(0, st.heat - 4 * hours);
    this.life.fill({ hunger: -Math.min(60, hours * 6), hygiene: -Math.min(60, hours * 6), fun: -Math.min(70, hours * 8), social: -Math.min(40, hours * 4) });
    this.save(); return { ok: true, hours, text: this.note(`🔓 ${this.name(who)} did ${hours} hours and is out.`, who) };
  }
  // the front desk: settle what is owed and the police ease off ($10 a point of heat)
  payFines(who = this.me) {
    const st = this.street(who), cost = Math.round(st.heat) * 10; if (cost < 10) return { ok: false, text: 'Nothing owed.' };
    if (!this.spend(who, cost)) return { ok: false, text: `You owe $${cost}; you have $${this.cash(who)}.` };
    st.heat = 0; this.save(); return { ok: true, text: this.note(`Fines paid ($${cost}). The police ease off.`, who) };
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
    c.done = true; if (win && this.stand) this.stand.deed('saved', 1, who); this.skill(who, 'fitness', win ? 0.5 : 0.25); this.life.fill({ energy: -15, fun: 20 });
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
    { const o = this.owned(kind); if (o) return { ok: false, text: o.owners.includes(who) ? 'You already own that.' : `${this.name(o.owners[0])} already owns that one.` }; }
    const owners = [who];
    if (withId) { const bd = this.s.bonds[key2(who, withId)]; if (!bd || BOND_STAGES.indexOf(bd.stage) < 2) return { ok: false, text: 'Buy together once you are going steady.' }; owners.push(withId); }
    if (!this.spend(who, d.price)) return { ok: false, text: `${d.name} costs $${d.price.toLocaleString()}; you have $${this.cash(who).toLocaleString()}.` };
    this.s.property.push({ kind, owners, at: this.now(), ...(d.live ? { home: { ...d } } : {}) });   // the house goes with the record: the list of houses is made fresh each time
    if (withId) { this.bond(who, withId).livesTogether = true; this.stat(who, 'houseTogether'); }
    this.check(); this.save(); return { ok: true, text: this.note(`🔑 Bought: ${d.name}${withId ? ' with ' + this.name(withId) : ''}.`, who) };
  }
  owned(kind) { return this.s.property.find((p) => p.kind === kind) || null; }
  // a boarded-up house made good: the work is paid for once, then it can be rented
  fixUp(kind, who = this.me) {
    const p = this.owned(kind), d = PROPERTY[kind]; if (!p || !p.owners.includes(who) || !d.fix || p.fixed) return { ok: false, text: '' };
    if (!this.spend(who, d.fix.cost)) return { ok: false, text: `The work costs $${d.fix.cost.toLocaleString()}; you have $${this.cash(who).toLocaleString()}.` };
    p.fixed = this.now(); this.check(); this.save(); return { ok: true, text: this.note(`🔨 Fixed up: ${d.name}. It rents for $${d.fix.rent} a day.`, who) };
  }
  // sold back through the agent, less the agent's share
  worth(kind) { const p = this.owned(kind), d = PROPERTY[kind]; return d ? Math.round((d.price + (p && p.fixed && d.fix ? d.fix.cost * 1.6 : 0)) * .94) : 0; }
  sellHome(kind, who = this.me) {
    const p = this.owned(kind), d = PROPERTY[kind]; if (!p || !d || !p.owners.includes(who)) return { ok: false, text: '' };
    const lived = this.livedIn(kind); if (lived) delete this.s.households[lived].place;
    const n = this.worth(kind); this.s.property.splice(this.s.property.indexOf(p), 1); for (const o of p.owners) this.pay(o, Math.floor(n / p.owners.length), 'bank');
    this.save(); return { ok: true, text: this.note(`🏷️ Sold: ${d.name} for $${n.toLocaleString()}.`, who) };
  }
  // ---- cars
  car(who = this.me) { return this.s.cars[who] || null; }
  // every car he owns that he isn't using now (2026-12-25: buying one no longer makes the old one vanish)
  carsOf(who = this.me) { const g = this.s.garage || (this.s.garage = {}); return Array.isArray(g[who]) ? g[who] : (g[who] = []); }
  // take another of his cars: the one he was using goes in its place, where it stands
  useCar(i, who = this.me) {
    const L = this.carsOf(who), n = L[i]; if (!n || !CARS[n.model]) return { ok: false, text: '' };
    const old = this.s.cars[who]; if (old) L[i] = old; else L.splice(i, 1);
    this.s.cars[who] = n; this.save(); return { ok: true, text: this.note(`🚗 Now driving the ${CARS[n.model].name}.`, who) };
  }
  buyCar(model, who = this.me, color = null) {
    const d = CARS[model]; if (!d) return { ok: false, text: '' };
    if (!isAdult(this.person(who)) && this.person(who).stage !== 'teen') return { ok: false, text: 'Too young to drive.' };
    if (this.carsOf(who).length >= 24) return { ok: false, text: 'Every space you have is taken. That is 25 cars.' };
    if (d.price && !this.spend(who, d.price)) return { ok: false, text: `The ${d.name} costs $${d.price.toLocaleString()}.` };
    const old = this.s.cars[who], n = { model, parked: null }; if (okPaint(color)) n.color = color.toLowerCase();
    // his old car stays his; the free starter is only swapped, as before
    if (old && CARS[old.model] && (CARS[old.model].price || old.model === 'sedan') && old.model !== model) this.carsOf(who).push(old); else if (old) n.parked = old.parked;
    this.s.cars[who] = n; this.save(); return { ok: true, text: this.note(`🚗 New ride: ${d.name}.`, who) };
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
        wealth: { k10: cash >= 10000, own: owns(), k100: cash >= 100000, estate: owns('estate') || this.s.property.some((p) => p.owners.includes(who) && /^est_/.test(p.kind)) },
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
    const A = this.person(of), B = this.person(to); if (!A || !B || of === to || hushed(this.me, of, to)) return '';
    const par = (p) => p.parents || [], gend = (p, m, f, x) => p.gender === 'm' ? m : p.gender === 'f' ? f : x;
    if (par(B).includes(of)) return gend(A, 'father', 'mother', 'parent');
    if (par(A).includes(to)) return gend(A, 'son', 'daughter', 'child');
    const shared = par(A).filter((x) => par(B).includes(x));
    if (shared.length && A.twin === to) return gend(A, 'twin brother', 'twin sister', 'twin');
    if (shared.length) return !(A.dad && B.dad && A.dad !== B.dad) && shared.length >= Math.max(par(A).length, par(B).length) ? gend(A, 'brother', 'sister', 'sibling') : gend(A, 'half-brother', 'half-sister', 'half-sibling');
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
    if (this.sibs(of).includes(to)) return gend(A, 'brother', 'sister', 'sibling');
    if (this.uncleOf(of, to)) return gend(A, 'uncle', 'aunt', 'uncle'); if (this.uncleOf(to, of)) return gend(A, 'nephew', 'niece', 'nephew');
    if (par(A).some((x) => this.uncleOf(x, to)) || par(B).some((x) => this.uncleOf(x, of))) return 'cousin';
    if (spouses(to).some((s) => this.sibs(s).includes(of)) || spouses(of).some((s) => this.sibs(s).includes(to))) return gend(A, 'brother-in-law', 'sister-in-law', 'in-law');
    return '';
  }
}
export const hr = (h) => { const x = ((h % 24) + 24) % 24; return `${((x + 11) % 12) + 1}${x >= 12 ? 'pm' : 'am'}`; };
