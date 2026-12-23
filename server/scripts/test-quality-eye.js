// node server/scripts/test-quality-eye.js — A.R.A. knows good work from bad: the bar for each kind of work, his taste, facts looked up. Fake models, no network.
process.env.DATABASE_URL = process.env.DATABASE_URL || 'postgres://x:x@127.0.0.1:1/x';
const assert = require('assert'), Q = require('../qualityEye'), G = require('../araGrade');
let store, quick, web, log, now, last;
const BAR = `WHAT THE BEST DO: ${'the first line makes a claim. '.repeat(10)}\nAN A NEEDS: a claim, a detail, an end.`;
const deps = { store: { getSetting: async (k, d) => store[k] ?? d, setSetting: async (k, v) => { store[k] = v; } }, now: () => now, last: async () => last,
  quick: async (s, u) => { log.push(['quick', u]); const a = quick.shift(); if (a instanceof Error) throw a; return JSON.stringify(a); }, web: async (s, u) => { log.push(['web', u]); const a = web.shift(); if (a instanceof Error) throw a; return a; } };
const fresh = (q = [], w = []) => { store = {}; quick = q; web = w; log = []; now = 1e12; last = ''; Q._set(deps); };
const errs = []; console.error = (m) => errs.push(m);
let n = 0; const ok = (x) => { n++; console.log('ok', x); };
(async () => {
  { fresh([{ kind: 'Instagram caption for a clothing brand' }, { kind: 'instagram caption for a clothing brand' }], [BAR]);
    const a = await Q.prepare({ ask: 'write a caption' }), b = await Q.prepare({ ask: 'another caption' });
    assert.equal(a.standard, BAR); assert.equal(b.kind, a.kind, 'the same kind, not a second one'); assert.equal(log.filter((x) => x[0] === 'web').length, 1, 'looked up once');
    now += 46 * 864e5; web = [new Error('down')]; assert.equal(await Q.standard(a.kind), BAR, 'an older bar beats none'); assert.ok(errs.some((e) => /quality eye failed: looking up/.test(e))); ok('the bar is looked up once and kept'); }
  { fresh([{ kind: '' }], []); assert.deepEqual(await Q.prepare({ ask: 'what time is it' }), { kind: '', standard: '' }); assert.equal(log.length, 1); ok('an errand has no bar and costs no search');
    fresh([{ kind: 'logo' }], ['NOTHING FOUND']); assert.equal((await Q.prepare({ ask: 'x' })).standard, ''); assert.ok(!store.quality_standards, 'a bar is never made up'); ok('nothing found is nothing'); }
  { fresh(); web = ['WRONG - 40 states - it is 50 - usa.gov']; assert.ok(/WRONG/.test(await Q.facts(`There are 40 states. ${'x '.repeat(100)}`))); web = ['NO CLAIMS']; assert.equal(await Q.facts(`It is good. ${'x '.repeat(100)}`), ''); assert.equal(await Q.facts('short 5'), ''); ok('facts are looked up'); }
  { fresh([{ n: 1, verdict: 'DISLIKED', why: 'sounds like every other brand' }]); await Q.show({ who: 'scribe', kind: 'caption', grade: 'A', ask: 'a caption', work: 'Elevate your style' });
    assert.equal(await Q.heard('ara', 'nah this sound like every other brand'), 'DISLIKED'); const t = await Q.taste('caption', 'scribe'); assert.ok(/HE TURNED DOWN/.test(t) && /YOU GAVE THIS AN A AND HE TURNED IT DOWN/.test(t) && t.includes('Elevate your style'));
    assert.equal(JSON.parse(store.quality_taste).open.length, 0); assert.equal(await Q.heard('ara', 'ok next'), null); assert.equal(log.length, 1, 'nothing open, no call'); ok('what he turned down is remembered'); }
  { fresh(Array(9).fill({ n: 1, verdict: 'NEITHER', why: '' })); await Q.show({ who: 'scribe', kind: 'caption', work: 'x' }); for (let i = 0; i < 9; i++) await Q.heard('ara', `other thing ${i}`); assert.equal(log.length, 6, 'then he is on to something else'); assert.ok(!JSON.parse(store.quality_taste).list.length); ok('another subject teaches nothing'); }
  { fresh([{ n: 1, verdict: 'LIKED', why: '' }, { kind: 'caption' }]); last = 'a real caption '.repeat(30); assert.equal(await Q.heard('scribe', 'thats fire'), 'LIKED'); assert.ok(/HE LIKED/.test(await Q.taste('caption', 'scribe')));
    for (const [p, t] of [['stephanie', 'love it'], ['jarvis', 'good'], ['scribe', '[SENT ON YOUR OWN] x'], ['scribe', '/start'], ['scribe', '']]) assert.equal(await Q.heard(p, t), null); ok('his own chat with a maker counts; lessons, builds and bot turns do not'); }
  { fresh([new Error('down')]); await Q.show({ who: 'scribe', kind: 'caption', work: 'x' }); assert.equal(await Q.heard('ara', 'love it'), null); store.quality_taste = 'broken'; await Q.show({ who: 'scribe', kind: 'c', work: 'y' }); assert.equal(store.quality_taste, 'broken', 'never written over'); ok('a failure loses nothing'); }
  { // the grader is given all three, and a broken eye never stops a grade
    let got = ''; const g = (eye) => G._set({ store: deps.store, on: async () => true, ask: async (s, u) => { got = u; return '{"judged":["x"],"grade":"B","why":"plain","fix":["say it sharper"]}'; }, open: async () => ({ text: '', unopened: [] }), rules: async () => '', eye: () => eye });
    g({ prepare: async () => ({ kind: 'caption', standard: BAR }), taste: async () => 'HE LIKED: x', facts: async () => 'WRONG - y' }); const v = await G.grade({ who: 'scribe', ask: 'a caption', work: 'w' });
    assert.equal(v.grade, 'B'); assert.ok(/HIS TASTE:\nHE LIKED/.test(got) && /THE BAR \(caption/.test(got) && /FACTS LOOKED UP:\nWRONG/.test(got));
    g({ prepare: async () => { throw new Error('x'); } }); assert.equal((await G.grade({ who: 'scribe', ask: 'a', work: 'w' })).grade, 'B'); assert.ok(!/THE BAR/.test(got)); ok('the grade uses them'); }
  console.log(`quality eye: ${n} groups pass`); process.exit(0);
})().catch((e) => { console.log(e); process.exit(1); });
