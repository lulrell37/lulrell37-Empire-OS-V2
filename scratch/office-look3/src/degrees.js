// Degrees at Empire University (2026-12-22). Pure code: what is taught, the questions, and the record kept in the sim's save
// (sim.s.study[who]). He earns it himself: enrol at Founders Hall, sit in the right room, answer the class's own questions, pass the
// final, collect the diploma from the president. A degree starts him higher in the jobs it fits and pays more there.
export const CLASSES = 8, PER_CLASS = 4, FINAL_Q = 10, PASS = 0.6, PER_DAY = 3, TUITION = 60, DEGREE_PAY = 1.2, DAY = 864e5;
export const HOUSES = [{ id: 'hallA', name: 'Northstar Hall' }, { id: 'hallB', name: 'Oakhurst Hall' }];
// [question, right answer, wrong, wrong]
export const MAJORS = {
  business: { name: 'Business', icon: '📈', room: 'the School of Business, upstairs in Founders Hall', use: 'unbiz', skill: 'logic', jobs: ['office', 'chef', 'ware'], q: [
    ['What is profit?', 'Money left after costs are paid', 'All the money that comes in', 'Money borrowed from a bank'],
    ['What does a balance sheet show?', 'What a business owns and owes on one day', 'Every sale made this year', 'The staff rota'],
    ['A shirt costs $10 and sells for $25. What is the gross profit on one?', '$15', '$25', '$35'],
    ['What is cash flow?', 'Money moving in and out over time', 'The price of a share', 'The cash in the till at noon'],
    ['Demand goes up and supply stays the same. What usually happens to the price?', 'It rises', 'It falls', 'Nothing'],
    ['What is a fixed cost?', 'One that stays the same whatever you sell, like rent', 'One that grows with every sale', 'A cost you can skip'],
    ['What does breaking even mean?', 'Income exactly covers costs', 'Sales have doubled', 'All loans are repaid'],
    ['What is equity in a company?', 'A share of its ownership', 'Its yearly tax bill', 'Its unpaid invoices'],
    ['What is a target market?', 'The people most likely to buy', 'The nearest shopping street', 'The stock exchange'],
    ['$100 grows 10% a year for two years, compounded. What is it now?', '$121', '$120', '$110'],
    ['What does an invoice do?', 'Asks a customer to pay', 'Proves a tax refund', 'Hires someone'],
    ['What is inflation?', 'Prices rising across the economy', 'A company growing fast', 'A bigger workforce'],
    ['What is a liability?', 'Something the business owes', 'Something the business owns', 'A loyal customer'],
    ['Why spread investments across different things?', 'So one bad result hurts less', 'To avoid all taxes', 'To guarantee a profit'],
    ['Revenue is $500 and costs are $620. What is the result?', 'A $120 loss', 'A $120 profit', 'A $620 loss'],
    ['What does return on investment compare?', 'The gain with what was put in', 'Two employees', 'Price with weight']] },
  law: { name: 'Law', icon: '⚖️', room: 'the School of Law, upstairs in Founders Hall', use: 'unlaw', skill: 'charisma', jobs: ['security'], q: [
    ['In a U.S. criminal trial, who has to prove the case?', 'The prosecution', 'The defendant', 'The jury'],
    ['What is the standard of proof in a U.S. criminal trial?', 'Beyond a reasonable doubt', 'More likely than not', 'A strong hunch'],
    ['Which amendment protects freedom of speech?', 'The First', 'The Fourth', 'The Tenth'],
    ['Which amendment guards against unreasonable searches?', 'The Fourth', 'The Second', 'The Sixth'],
    ['What does a contract need besides an offer and acceptance?', 'Something of value given by each side', 'A judge’s signature', 'Three witnesses'],
    ['How many justices sit on the U.S. Supreme Court?', 'Nine', 'Seven', 'Twelve'],
    ['What is a tort?', 'A civil wrong that harms someone', 'A type of prison', 'A law passed by a city'],
    ['What is the highest law of the United States?', 'The Constitution', 'The Declaration of Independence', 'A presidential speech'],
    ['What is precedent?', 'An earlier decision that guides later ones', 'The first witness', 'A fine paid early'],
    ['Who is the plaintiff?', 'The person bringing the lawsuit', 'The person being sued', 'The court reporter'],
    ['The right to remain silent comes from which amendment?', 'The Fifth', 'The First', 'The Eighth'],
    ['What does an appeals court mostly review?', 'Whether the law was applied correctly', 'Brand new witnesses', 'The jury’s wages'],
    ['Which branch of government writes federal laws?', 'Congress', 'The courts', 'The president alone'],
    ['What is perjury?', 'Lying under oath', 'Missing a court date', 'Copying a book'],
    ['What does a trademark protect?', 'A brand’s name or logo', 'An invention', 'A private letter'],
    ['What is bail?', 'Money or a promise given so someone will return to court', 'The final sentence', 'A lawyer’s fee']] },
  arts: { name: 'Arts', icon: '🎨', room: 'the School of Arts, upstairs in Founders Hall', use: 'unarts', skill: 'charisma', jobs: ['barista'], q: [
    ['Which three are the painter’s traditional primary colors?', 'Red, yellow and blue', 'Green, orange and purple', 'Black, white and gray'],
    ['Who painted the Mona Lisa?', 'Leonardo da Vinci', 'Michelangelo', 'Vincent van Gogh'],
    ['What color sits opposite blue on the painter’s color wheel?', 'Orange', 'Green', 'Yellow'],
    ['What makes far things look farther away in a drawing?', 'Perspective', 'Varnish', 'A thicker frame'],
    ['Who painted The Starry Night?', 'Vincent van Gogh', 'Claude Monet', 'Pablo Picasso'],
    ['What is fresco?', 'Painting on wet plaster', 'Carving in marble', 'Printing on silk'],
    ['How many keys does a standard piano have?', '88', '76', '100'],
    ['How many lines are in a sonnet?', '14', '10', '20'],
    ['Which movement is Claude Monet known for?', 'Impressionism', 'Cubism', 'Pop art'],
    ['What does chiaroscuro play with?', 'Strong light and dark', 'Repeated words', 'Folded paper'],
    ['Which artist painted the ceiling of the Sistine Chapel?', 'Michelangelo', 'Raphael', 'Donatello'],
    ['What is a self-portrait?', 'A picture the artist makes of themselves', 'A picture with no people', 'A painting done in one day'],
    ['Aaron Douglas and Langston Hughes belong to which movement?', 'The Harlem Renaissance', 'The Baroque', 'Surrealism'],
    ['In music, what does piano written on a score mean?', 'Play softly', 'Play fast', 'Play louder'],
    ['What are the empty areas around a subject called?', 'Negative space', 'Dead color', 'The vanishing point'],
    ['What is bronze mostly made of?', 'Copper', 'Iron', 'Silver']] },
  science: { name: 'Science', icon: '🧬', room: 'the lecture theatre in the Science Hall', use: 'unsci', skill: 'science', jobs: ['lab'], q: [
    ['What is the chemical symbol for gold?', 'Au', 'Gd', 'Ag'],
    ['Which part of a cell holds most of its DNA?', 'The nucleus', 'The membrane', 'The ribosome'],
    ['Water is made of which two elements?', 'Hydrogen and oxygen', 'Carbon and oxygen', 'Hydrogen and nitrogen'],
    ['What do plants take in from the air to make sugar?', 'Carbon dioxide', 'Nitrogen', 'Helium'],
    ['What is the pH of pure water at room temperature?', 'About 7', 'About 1', 'About 12'],
    ['Which particle has a negative charge?', 'The electron', 'The proton', 'The neutron'],
    ['Which planet has the largest rings we can see?', 'Saturn', 'Mars', 'Venus'],
    ['How many chromosomes are in most human cells?', '46', '23', '64'],
    ['Which gas makes up most of our air?', 'Nitrogen', 'Oxygen', 'Carbon dioxide'],
    ['What do red blood cells carry?', 'Oxygen', 'Electricity', 'Bile'],
    ['What is a control in an experiment?', 'The part left unchanged to compare with', 'The person in charge', 'The final result'],
    ['Ammonites are the fossils of what?', 'Sea animals', 'Flying reptiles', 'Trees'],
    ['Which rock forms from cooled lava?', 'Igneous', 'Sedimentary', 'Metamorphic'],
    ['What is the center of an atom called?', 'The nucleus', 'The shell', 'The orbit'],
    ['What gives the Moon its light?', 'It reflects the Sun', 'It burns gas', 'It glows by itself'],
    ['Which organ makes insulin?', 'The pancreas', 'The heart', 'The lungs']] },
  engineering: { name: 'Engineering', icon: '⚙️', room: 'the physics boards, upstairs in the Science Hall', use: 'uneng', skill: 'mechanical', jobs: ['mechanic', 'plant', 'docks'], q: [
    ['Force equals mass times what?', 'Acceleration', 'Speed', 'Height'],
    ['What unit is force measured in?', 'Newtons', 'Watts', 'Volts'],
    ['Voltage equals current times what?', 'Resistance', 'Time', 'Weight'],
    ['A 12 volt battery drives 2 amps. What is the power?', '24 watts', '6 watts', '14 watts'],
    ['Why are triangles used in bridges?', 'They hold their shape under load', 'They use no steel', 'They stop rust'],
    ['A small gear drives one twice its size. What happens to the turning force?', 'It doubles, at half the speed', 'It halves, at twice the speed', 'Nothing changes'],
    ['What does a capacitor do?', 'Stores electric charge', 'Makes heat only', 'Measures distance'],
    ['What is friction?', 'Resistance when surfaces rub', 'Stored sunlight', 'The weight of air'],
    ['Concrete is strong when squeezed. What is added so it can take stretching?', 'Steel bars', 'Salt', 'Glass'],
    ['A car goes 120 miles in 2 hours. What is its average speed?', '60 mph', '240 mph', '30 mph'],
    ['What do we call energy due to motion?', 'Kinetic energy', 'Chemical energy', 'Potential energy'],
    ['Metal usually does what when it heats up?', 'Expands', 'Shrinks', 'Turns to wood'],
    ['What carries the engine’s power to the wheels?', 'The drivetrain', 'The radiator', 'The exhaust'],
    ['A lever makes a job easier by trading force for what?', 'Distance', 'Color', 'Temperature'],
    ['What is torque?', 'A twisting force', 'Straight-line speed', 'Fuel pressure'],
    ['Which carries current best?', 'Copper', 'Rubber', 'Glass']] },
};
const dayOf = (sim) => Math.floor(sim.now() / DAY);
export const letter = (p) => (p >= 0.9 ? 'A' : p >= 0.8 ? 'B' : p >= 0.7 ? 'C' : p >= PASS ? 'D' : 'F');
export function record(sim, who = sim.me) { const all = sim.s.study && typeof sim.s.study === 'object' ? sim.s.study : (sim.s.study = {}); return all[who] || (all[who] = { major: null, done: 0, right: 0, asked: 0, day: null, today: 0, prep: 0, ready: false, degrees: [], hall: null, room: null }); }
export const grade = (r) => (r.asked ? r.right / r.asked : 0);
export const hasDegreeFor = (sim, career, who = sim.me) => { const r = sim.s.study && sim.s.study[who]; return !!(r && (r.degrees || []).some((d) => MAJORS[d.major] && MAJORS[d.major].jobs.includes(career))); };
export function enrol(sim, major, who = sim.me) {
  const r = record(sim, who), M = MAJORS[major]; if (!M) return { ok: false, text: 'No such course.' };
  if (r.degrees.some((d) => d.major === major)) return { ok: false, text: `You already hold a degree in ${M.name}.` };
  if (r.major === major) return { ok: false, text: `You are already studying ${M.name}: ${r.done} of ${CLASSES} classes done.` };
  Object.assign(r, { major, done: 0, right: 0, asked: 0, prep: 0, ready: false });
  if (!r.hall) { const h = HOUSES[Math.floor(sim.rand() * HOUSES.length)]; r.hall = h.id; r.room = 201 + Math.floor(sim.rand() * 14); }
  sim.save(); return { ok: true, text: sim.note(`${M.icon} Enrolled in ${M.name}. Class is in ${M.room}.`, who) };
}
export function leave(sim, who = sim.me) { const r = record(sim, who); if (!r.major) return { ok: false, text: 'You are not enrolled.' }; const n = MAJORS[r.major].name; Object.assign(r, { major: null, done: 0, right: 0, asked: 0, prep: 0, ready: false }); sim.save(); return { ok: true, text: sim.note(`You left the ${n} course.`, who) }; }
export function study(sim, who = sim.me) { const r = record(sim, who); if (!r.major) return ''; r.prep = Math.min(3, r.prep + 1); sim.save(); return `You are ready for ${r.prep} hard question${r.prep > 1 ? 's' : ''} in your next class.`; }
// may he sit this class? -> {ok, text, final, cost}
export function canSit(sim, use, who = sim.me) {
  const r = record(sim, who), M = MAJORS[r.major], here = Object.keys(MAJORS).find((k) => MAJORS[k].use === use);
  if (!M) return { ok: false, text: 'This class is for students. Admissions is just inside Founders Hall, under the clock tower.' };
  if (here !== r.major) return { ok: false, text: `This is ${MAJORS[here].name}. Your class is in ${M.room}.` };
  if (r.ready) return { ok: false, text: 'You passed your final. The president has your diploma, on the ground floor of Founders Hall.' };
  if (r.day === dayOf(sim) && r.today >= PER_DAY) return { ok: false, text: 'That is three classes today. Rest, study, and come back tomorrow.' };
  const cost = r.asked && grade(r) >= 0.9 ? 0 : TUITION;
  if (sim.cash(who) < cost) return { ok: false, text: `A class is $${cost} and you have $${sim.cash(who)}. An A average sits for free.` };
  return { ok: true, final: r.done >= CLASSES, cost };
}
// The class itself: ask() gives the question on the board, answer(i) marks it. Nothing is charged or kept until the last answer.
export class Class {
  constructor(sim, use, who = sim.me) {
    const c = canSit(sim, use, who); Object.assign(this, { sim, who, ...c, i: 0, right: 0 }); if (!c.ok) return;
    const r = record(sim, who), M = MAJORS[r.major], all = M.q, n = c.final ? FINAL_Q : PER_CLASS;
    this.M = M; const from = c.final ? 0 : (r.done * PER_CLASS) % all.length, order = c.final ? this.mix(all.map((_, i) => i)) : all.map((_, i) => (from + i) % all.length);
    this.qs = order.slice(0, n).map((i) => { const [q, a, ...w] = all[i]; return { q, a, opts: this.mix([a, ...w]) }; });
    this.prep = c.final ? 0 : r.prep;
  }
  mix(a) { a = [...a]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(this.sim.rand() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }
  // studying first takes one wrong answer off the board
  ask() { const q = this.qs[this.i]; if (this.prep > this.i && q.opts.length === 3) q.opts = q.opts.filter((o, k, all) => o === q.a || o !== all.find((x) => x !== q.a)); return { n: this.i + 1, of: this.qs.length, q: q.q, opts: q.opts }; }
  answer(o) { const q = this.qs[this.i++], ok = o === q.a; if (ok) this.right++; return { ok, a: q.a, over: this.i >= this.qs.length }; }
  finish() {
    if (this.ended || this.i < this.qs.length) return null; this.ended = true;
    const { sim, who, M } = this, r = record(sim, who), d = dayOf(sim), p = this.right / this.qs.length;
    if (this.cost) sim.pay(who, -this.cost); if (r.day !== d) { r.day = d; r.today = 0; } r.today++; sim.skill(who, M.skill, 0.25);
    let text;
    if (this.final) { if (p >= PASS) { r.ready = true; r.right += this.right; r.asked += this.qs.length; text = `🎓 Final exam: ${this.right} of ${this.qs.length}. You passed! The president has your diploma, on the ground floor of Founders Hall.`; } else text = `Final exam: ${this.right} of ${this.qs.length}. You need ${Math.ceil(PASS * this.qs.length)} to pass. Study, and sit it again.`; }
    else { r.right += this.right; r.asked += this.qs.length; r.prep = 0; const pass = p >= 0.5; if (pass) r.done++; text = `${this.right} of ${this.qs.length} right, a ${letter(p)}. ${pass ? `Class ${r.done} of ${CLASSES} done.${r.done >= CLASSES ? ' Next time you sit down, it is the final.' : ''}` : 'That one has to be taken again.'}`; }
    sim.note(text, who); sim.check && sim.check(); sim.save(); return { text, pass: p >= 0.5 };
  }
}
export function diploma(sim, who = sim.me) {
  const r = record(sim, who); if (!r.ready || !MAJORS[r.major]) return null; const M = MAJORS[r.major], g = letter(grade(r));
  r.degrees.push({ major: r.major, grade: g, at: sim.now() }); Object.assign(r, { major: null, done: 0, right: 0, asked: 0, prep: 0, ready: false }); sim.stat(who, 'degrees'); sim.save();
  return { text: sim.note(`🎓 Graduated from Empire University: ${M.name}, grade ${g}.`, who), M, g };
}
export function report(sim, who = sim.me) {
  const r = record(sim, who), h = HOUSES.find((x) => x.id === r.hall), out = [];
  if (r.major) out.push(`${MAJORS[r.major].name}: ${r.done} of ${CLASSES} classes${r.asked ? `, average ${letter(grade(r))}` : ''}.${r.ready ? ' Final passed: your diploma is waiting.' : ''} Class is in ${MAJORS[r.major].room}.`);
  if (h && r.room) out.push(`Your room: ${r.room}, ${h.name}.`); if (r.degrees.length) out.push(`Degrees: ${r.degrees.map((d) => `${MAJORS[d.major].name} (${d.grade})`).join(', ')}.`);
  return out.join(' ');
}
