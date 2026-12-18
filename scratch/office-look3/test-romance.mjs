// node test-romance.mjs : deeper romance (owner, 2026-12-17). Pure logic, no browser: types and attraction, flirting styles,
// dates at places that suit them, the spark fading and coming back, cheating found out, other people's love lives, and the
// age rule (romance only 18+).
import {Life} from './src/life.js';
import {Sim, canRomance} from './src/sim.js';
import {appealOf, attraction, STYLES, VENUES, bestVenues, npcLoveDay, flirtChance} from './src/romance.js';
let fails = 0; const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) fails++; };
globalThis.localStorage = { getItem: () => null, setItem: () => {} };
let T = Date.UTC(2026, 11, 17, 15), seed = 7; const rand = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
const life = new Life(); const sim = new Sim(life, { now: () => T, rand });
const me = sim.me, DAY = 864e5;
// 1 a person's type is steady and readable
const a1 = sim.appeal('kiara'), a2 = sim.appeal('kiara');
ok(JSON.stringify(a1) === JSON.stringify(a2) && a1.has.length === 3 && a1.likes.length === 2 && STYLES[a1.style], 'each person has a steady type: three traits, two turn-ons, a favourite flirt style ' + JSON.stringify(a1));
const att = sim.attractionTo('kiara'); ok(typeof att.v === 'number' && att.word && Array.isArray(att.why), `attraction has a number, a word and reasons (${att.v}, ${att.word})`);
// 2 their favourite style beats the one they hate
const ap = appealOf('zoe'); ok(flirtChance(ap.style, ap, 0, 30) > flirtChance(ap.hate, ap, 0, 30) + .3, 'their favourite flirt style works far better than the one they hate');
// 3 flirting in the game: a new person met on the street (adult)
const t = { id: 'npc:zoe', name: 'Zoe', gender: 'f' };
sim.adopt(t.id, t.name, 'f'); const P = sim.person(t.id); if (P) { P.stage = 'youngadult'; P.stageDay = 3; }
const fl = sim.romanceOptions(t).filter((o) => o.group === 'flirt');
ok(fl.length >= 4, 'the social menu offers the flirt styles: ' + fl.map((o) => o.label).join(', '));
if (sim.appeal(t.id).style === 'bold') life.rel(t.id).romance = 25;   // the bold move unlocks once they're a little interested
let wins = 0; const r0 = life.rel(t.id).romance; for (let i = 0; i < 12; i++) { const r = sim.romance(t, 'flirt:' + sim.appeal(t.id).style); if (r.ok) wins++; }
ok(wins >= 4 && life.rel(t.id).romance > r0, `flirting her way works (${wins}/12, romance ${r0} → ${life.rel(t.id).romance})`);
// 4 dating: date venues appear, cost money, change the spark
life.rel(t.id).romance = 60; sim.romance(t, 'date'); for (let i = 0; i < 5 && sim.bond(me, t.id).stage === 'none'; i++) sim.romance(t, 'date');
ok(sim.bond(me, t.id).stage === 'dating', 'they start dating');
const dates = sim.romanceOptions(t).filter((o) => o.group === 'date');
ok(dates.length === 3 && dates.every((o) => VENUES[o.rom.split(':')[1]]), 'three date places that suit her are offered: ' + dates.map((o) => o.label).join(', '));
sim.pay(me, 1000); const cash0 = sim.cash(me), d = sim.romance(t, dates[0].rom);
ok(sim.cash(me) < cash0 && /amazing|good|awkward/.test(d.grade) && d.fade, `a date costs money and goes ${d.grade}: "${d.text}"`);
// 5 the spark fades without romance and breaks things off when it goes cold
const bd = sim.bond(me, t.id); bd.spark = 70; bd.lastRom = T; T += 6 * DAY; sim.tick();
ok(bd.spark < 50, `six quiet days cool the spark (70 → ${Math.round(bd.spark)}, ${sim.spark(me, t.id)?.word})`);
// 6 cheating: someone else while dating Zoe → found out sooner or later
const u = { id: 'npc:maya', name: 'Maya', gender: 'f' }; sim.adopt(u.id, u.name, 'f'); Object.assign(sim.person(u.id), { stage: 'youngadult', stageDay: 4 });
bd.spark = 80; life.rel(t.id).romance = 80; seed = 11; for (let i = 0; i < 8; i++) sim.romance(u, 'flirt:' + sim.appeal(u.id).style);
for (let i = 0; i < 20 && !(sim.s.stats[me] || {}).caught; i++) { T += DAY; sim.tick(); }
ok((sim.s.stats[me] || {}).caught > 0, 'flirting with someone else while dating gets found out');
ok(bd.stage === 'none' || bd.spark < 80, `getting caught costs the relationship (stage ${bd.stage}, spark ${Math.round(bd.spark)})`);
// 7 other people's love lives move on their own
const ppl = Array.from({ length: 14 }, (_, i) => ({ id: 'p' + i, name: 'Person ' + i, adult: true })); const bonds = {}; const k2 = (a, b) => [a, b].sort().join('|');
let news = []; for (let dI = 0; dI < 40; dI++) news.push(...npcLoveDay(ppl, bonds, k2, rand, T + dI * DAY));
ok(news.some((n) => /started dating/.test(n)), 'people start dating on their own: ' + (news.find((n) => /dating/.test(n)) || ''));
ok(news.length > 3, `their love lives keep moving (${news.length} things happened in 40 days, e.g. "${news[news.length - 1]}")`);
ok(!npcLoveDay([{ id: 'k', name: 'Kid', adult: false }, { id: 'k2', name: 'Kid2', adult: false }], {}, k2, () => 0, T).length, 'children are never paired up');
// 8 the age rule
ok(!canRomance({ stage: 'teen', stageDay: 3 }) && canRomance({ stage: 'teen', stageDay: 5.5 }) && canRomance({ stage: 'youngadult' }), 'romance only 18+: a 16-year-old no, an 18-year-old teen yes, a young adult yes');
const kid = { id: 'npc:kid', name: 'Kid', gender: 'f' }; sim.adopt(kid.id, kid.name, 'f'); Object.assign(sim.person(kid.id), { stage: 'teen', stageDay: 2 });
ok(sim.romanceOptions(kid).length === 0, 'nobody under 18 gets any romance option, flirting included');
console.log(fails ? fails + ' FAILED' : 'ALL PASS'); process.exit(fails ? 1 : 0);
