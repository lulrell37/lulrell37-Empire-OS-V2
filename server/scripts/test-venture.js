// New-venture detection and the fixed order: S.A.G.E. -> A.T.L.A.S. (money) -> lane owners -> result.
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const { detectVenture } = require('../personas');
const V = require('../venture');

for (const t of ['I want to start a YouTube channel about cars', "I'm thinking about starting a clothing line", 'new business idea: junk removal', "let's launch a podcast", 'I decided to start new YouTube channels to make money', 'I want to start a newsletter'])
  assert.ok(detectVenture(t), 'should detect: ' + t);
for (const t of ['what is the gold price', 'start the timer', 'how is my business doing', 'I want to start my workout', '', 'launch the build'])
  assert.ok(!detectVenture(t), 'should not detect: ' + t);

assert.ok(V.makesMoney('numbers…\nMONEY: yes') && !V.makesMoney('x\nMONEY: no') && V.makesMoney('no line'));
const ids = V.laneOwners('I want to start a clothing brand', { money: true, asker: 'ara' }).map((l) => l.id);
assert.deepStrictEqual(ids.slice(0, 4), ['selene', 'scribe', 'aisha', 'scout']);
assert.ok(!V.laneOwners('start a channel', { money: false }).some((l) => l.id === 'scout'));
assert.ok(!ids.some((i) => ['ara', 'sage', 'atlas'].includes(i)));

(async () => {
  const calls = [];
  const relay = async (id, msg) => { calls.push({ id, msg }); return id === 'sage' ? 'Channels earn $2k/mo.\nMONEY: yes' : id + ' did it'; };
  let added = false;
  const r = await V.runVenture('I want to start a YouTube channel', { asker: 'ara', relay, businesses: async () => (calls.some((c) => c.id === 'atlas') ? (added = 'YT Channel') : null) });
  assert.strictEqual(calls[0].id, 'sage', 'S.A.G.E. first');
  assert.strictEqual(calls[1].id, 'atlas', 'A.T.L.A.S. second');
  assert.ok(/ADD_BUSINESS/.test(calls[1].msg) && /Channels earn/.test(calls[1].msg), 'atlas gets research + tag');
  assert.ok(calls.slice(2).map((c) => c.id).includes('selene') && calls.slice(2).every((c) => /Channels earn/.test(c.msg)), 'lane owners after, with research');
  assert.ok(r.money && r.added === 'YT Channel');
  const out = V.resultBlock(r, 'ara');
  assert.ok(/NEW VENTURE RESULT/.test(out) && /YT Channel/.test(out));

  // not money: no A.T.L.A.S.
  const calls2 = [];
  const r2 = await V.runVenture('I want to start a prayer journal project', { relay: async (id, m) => { calls2.push(id); return id === 'sage' ? 'free\nMONEY: no' : 'ok'; } });
  assert.ok(!calls2.includes('atlas') && !calls2.includes('scout') && !r2.money);

  // a failing step doesn't stop the rest
  const r3 = await V.runVenture('I want to start a store', { relay: async (id) => { if (id === 'atlas') throw new Error('boom'); return 'MONEY: yes'; }, businesses: async () => null });
  assert.ok(r3.steps.some((s) => s.id === 'atlas' && !s.ok) && r3.steps.some((s) => s.id === 'selene'));
  assert.ok(/did not get the business/.test(V.resultBlock(r3)));

  // wiring + sync
  const rt = fs.readFileSync(path.join(__dirname, '..', 'personaRuntime.js'), 'utf8');
  assert.ok(/ventureStep\(persona, userText/.test(rt) && /depth: 1/.test(rt) && /MAX_RELAY_DEPTH = 3/.test(rt));
  const app = fs.readFileSync(path.join(__dirname, '..', '..', 'src', 'personas', 'personas.js'), 'utf8');
  const srv = fs.readFileSync(path.join(__dirname, '..', 'personas.js'), 'utf8');
  const norm = (s) => s.replace(/\s+/g, '');
  const grab = (src, a, b) => norm(src.slice(src.indexOf(a), src.indexOf(b, src.indexOf(a))));
  assert.strictEqual(grab(app, 'const VENTURE_INTENT', 'export function detectVenture').replace(/exportfunction/g, 'function'), grab(srv, 'const VENTURE_INTENT', 'function detectVenture'), 'venture regexes drifted');
  assert.ok(require('../ownerProfile').PINNED.some((l) => /New venture: when he says/.test(l)), 'pinned');
  console.log('venture: all checks passed');
})().catch((e) => { console.error(e); process.exit(1); });

// Owner, 2026-11-28: a rename is not a new venture.
{
  const { detectVenture } = require('../personas');
  assert.strictEqual(detectVenture('this is our first business together, on Etsy we need to change the name to Blessed Visionary, I want to start fresh'), false, 'a rename never starts the venture pipeline');
}

// Existing businesses are never a new venture (2026-11-29); a genuinely new one still is.
{
  const { detectVenture } = require('../personas');
  const rename = 'Rename Noir Zodiac Co. to Blessed Visionary, I want to start using the new name on Etsy';
  assert.strictEqual(detectVenture(rename), false, 'the rename must not fire');
  assert.strictEqual(detectVenture('I want to start promoting Blessed Visionary clothing on Instagram'), false, 'promotion of an existing brand');
  assert.strictEqual(detectVenture("let's merge Norozorieko into BV Clothing, I want to start with the shop page"), false, 'merge');
  assert.strictEqual(detectVenture('I want to start a dog-walking business'), true, 'a new business fires');
  assert.strictEqual(detectVenture('I want to start a new product line under Blessed Visionary'), true, 'a genuinely new product line fires');
  assert.strictEqual(detectVenture('I want to start changing my Acme Candles shop page', ['Acme Candles']), false, 'live business_targets names count');
  assert.strictEqual(detectVenture('I want to start a candle business', ['Acme Candles']), true);
  console.log('venture: existing-business checks passed');
}

// Owner, 2026-11-29: a lane owner said "once A.I.S.H.A. finishes, S.C.R.I.B.E. gets their piece" and nothing ran,
// and the report was cut to 1400 characters. Follow-ons run in order, full texts go on, missing pieces are listed.
(async () => {
  const assert = require('assert');
  const V = require('../venture');
  const big = 'x'.repeat(5000) + ' END-OF-RESEARCH';
  const calls = [];
  const relay = async (id, msg) => {
    calls.push({ id, msg });
    if (id === 'sage') return big + '\nMONEY: yes';
    if (id === 'selene') return 'Brand done. Once A.I.S.H.A. finishes, S.C.R.I.B.E. gets her piece.';
    if (id === 'aisha') return 'AISHA-LEGAL-FULL: form an LLC.';
    if (id === 'scribe') return /AISHA-LEGAL-FULL/.test(msg) ? 'SCRIBE-COPY with legal.' : 'scribe first pass';
    return id + ' did it';
  };
  const r = await V.runVenture('I want to scale a business', { asker: 'ara', relay, businesses: async () => 'Biz' });
  const lane = calls.filter((c) => c.id === 'sage' || c.id === 'selene');
  assert.ok(/END-OF-RESEARCH/.test(calls.find((c) => c.id === 'selene').msg), 'lane owner gets the whole research, uncut');
  assert.ok(r.steps.some((s) => s.order > 3), 'a follow-on step ran');
  const out = V.resultBlock(r, 'ara', await V.fitSteps(r));
  assert.ok(/AISHA-LEGAL-FULL/.test(out), 'full text in the report');
  assert.ok(/FIRST answer what he actually asked/.test(out));

  // a promise that cannot be kept shows as missing and failed
  const r2 = await V.runVenture('I want to start a podcast', { asker: 'ara', businesses: async () => 'Biz', relay: async (id) => {
    if (id === 'sage') return 'ok\nMONEY: yes';
    if (id === 'selene') return 'Done. Once A.I.S.H.A. finishes, S.C.R.I.B.E. gets their piece.';
    if (id === 'scribe') throw new Error('scribe down');
    return 'fine';
  } });
  assert.ok(r2.steps.some((s) => s.id === 'scribe' && !s.ok), 'failed piece recorded');
  assert.ok(/FAILED/.test(V.resultBlock(r2, 'ara')));

  // never truncated; over budget uses the summariser, not slicing
  const huge = { money: false, steps: [{ order: 1, id: 'sage', what: 'research', text: 'a'.repeat(5000), ok: true }, { order: 3, id: 'selene', what: 'brand', text: 'b'.repeat(3000), ok: true }], missing: [{ id: 'scribe', from: 'selene', why: 'never ran' }] };
  const l1 = await V.fitSteps(huge, { budget: 100 });
  assert.strictEqual(l1[0].shown.length, 5000, 'no summariser: whole text kept');
  const l2 = await V.fitSteps(huge, { budget: 4000, summarise: async () => 'short' });
  assert.ok(/SUMMARY OF/.test(l2[0].shown) && l2[1].shown.length === 3000);
  assert.ok(/DID NOT LAND/.test(V.resultBlock(huge, 'ara', l1)) && /S\.C\.R\.I\.B\.E\./.test(V.resultBlock(huge, 'ara', l1)));
  console.log('venture follow-ons: all checks passed');
})().catch((e) => { console.error(e); process.exit(1); });

// Live review 2026-12-10 (worker #368): a bio sent for review is not a new venture; only A.R.A. / J.A.R.V.I.S. start one.
{
  const P = require('../personas');
  const assert2 = require('assert');
  assert2.strictEqual(P.detectVenture('Can you spell check my bio? I want to start a brand that helps young men build wealth.'), false);
  assert2.strictEqual(P.detectVenture("Doom, what do you think of this bio: I'm going to start a clothing business."), false);
  assert2.strictEqual(P.detectVenture('I want to start a clothing business.'), true); // plain order still works
  assert2.strictEqual(P.detectVenture('I am going to start a dog walking business, proofread nothing'), false); // review word present: no start, he can say it plainly
  assert2.ok(/persona !== 'ara' && persona !== 'jarvis'|VENTURE_PERSONAS = new Set\(\['ara', 'jarvis'\]\)/.test(require('fs').readFileSync(require('path').join(__dirname, '../personaRuntime.js'), 'utf8')));
  console.log('venture review/persona gate ok');
}
// Owner, 2026-12-10: only A.R.A. / J.A.R.V.I.S., and only behind a real Confirm card.
(async () => {
  const assert = require('assert');
  const fs = require('fs');
  const rt = fs.readFileSync(require('path').join(__dirname, '..', 'personaRuntime.js'), 'utf8');
  const step = rt.slice(rt.indexOf('async function ventureStep('), rt.indexOf('async function runVentureConfirmed'));
  assert.ok(step.indexOf("VENTURE_PERSONAS.has(persona)") < step.indexOf('detectVenture'), 'persona gate comes before detectVenture');
  assert.ok(!/runVenture\(/.test(step) && /venture_start/.test(step), 'ventureStep only makes a card');
  assert.ok(/VENTURE_PERSONAS = new Set\(\['ara', 'jarvis'\]\)/.test(rt));
  assert.ok(/venture_start/.test(fs.readFileSync(require('path').join(__dirname, '..', 'araConfirm.js'), 'utf8').match(/SKIP_KINDS = [^\n]*/)[0]), 'A.R.A. never settles it');
  assert.ok(/venture_start/.test(fs.readFileSync(require('path').join(__dirname, '..', 'personaTools.js'), 'utf8')), 'runPending knows it');
  const Module = require('module'); const orig = Module._load;
  Module._load = function (r, ...a) { return /(^|\/)db$/.test(r) ? { query: async () => ({ rows: [{ id: 'x', persona: 'ara', kind: 'venture_start', label: 'l', resolved: null }] }) } : orig.call(this, r, ...a); };
  const AC = require('../araConfirm');
  Module._load = orig;
  AC._setDeps({ query: async () => ({ rows: [{ id: 'x', persona: 'ara', kind: 'venture_start', label: 'l', resolved: null }] }) });
  const out = await AC.settle([{ id: 'x' }], { persona: 'ara', userText: 'I want to start a podcast' });
  assert.strictEqual(out.ask, '', 'no plain question for it');
  assert.strictEqual(out.confirms.length, 1, 'stays a real card');
  console.log('venture: persona gate + confirm card checks passed');

  // Owner, 2026-12-31: no more "Start a new venture?" cards (one came for a club in his game, one for this app's own features). Off
  // unless he says so, for both personas, and "turn everything back on" never brings them back.
  process.env.DATABASE_URL = process.env.DATABASE_URL || 'postgres://x:x@127.0.0.1:1/x';
  const db = require('../db'), sync = require('../syncStore'), sw = require('../switches'), fake = require('./fake-intent');
  const set = {}, cards = []; const q0 = db.query, g0 = sync.getSetting, s0 = sync.setSetting;
  db.query = async (sql, p) => { if (/INSERT INTO tg_pending/.test(sql)) cards.push(p[2]); return { rows: [] }; };
  sync.getSetting = async (k, d) => (k in set ? set[k] : d); sync.setSetting = async (k, v) => { set[k] = v; };
  sw._setDeps && sw._setDeps({ getSetting: sync.getSetting, setSetting: sync.setSetting });
  const judge = fake.install({ venture: { '*': 'YES' } });
  const { _ventureStep } = require('../personaRuntime');
  const say = async (p, t) => { const sink = { confirms: [] }; const r = await _ventureStep(p, t, {}, sink); assert.strictEqual(r, ''); return sink.confirms.length; };
  for (const p of ['ara', 'jarvis']) for (const t of ['I want to start a candle business', 'Build me a brand new club from scratch', 'We are going to make you into the real thing, build it', 'I want to launch a podcast']) assert.strictEqual(await say(p, t), 0, `${p}: ${t}`);
  assert.ok(!cards.length && !judge.calls.length, 'no card, and not even a check');
  assert.ok(!sw.match('everything').includes('new_ventures') && !sw.match('all').includes('new_ventures'));
  for (const w of ['new venture cards', 'the venture cards', 'new ventures', 'new_ventures']) assert.deepStrictEqual(sw.match(w), ['new_ventures'], w);
  assert.deepStrictEqual(sw.match('idea cards'), ['idea_cards']); assert.deepStrictEqual(sw.match('cards'), ['idea_cards']); assert.ok(!sw.match('news briefs').includes('new_ventures'));
  sync.getSetting = async () => { throw new Error('db down'); }; sw._setDeps && sw._setDeps({ getSetting: sync.getSetting, setSetting: sync.setSetting });
  assert.strictEqual(await say('jarvis', 'I want to start a bakery'), 0, 'settings unreadable: still no card');
  sync.getSetting = async (k, d) => (k in set ? set[k] : d); sw._setDeps && sw._setDeps({ getSetting: sync.getSetting, setSetting: sync.setSetting });
  assert.ok(/ON/.test(await sw.tag('SWITCH_ON', 'new venture cards', { asked: 'turn the new venture cards back on', persona: 'ara' })));
  assert.strictEqual(await say('ara', 'I want to start a candle shop, go'), 1, 'his own word brings them back'); assert.deepStrictEqual(cards, ['venture_start']);
  for (const f of ['server/personas.js', 'src/personas/personas.js']) assert.ok(/those cards are OFF since 2026-12-31/.test(fs.readFileSync(require('path').join(__dirname, '..', '..', f), 'utf8')), f);
  db.query = q0; sync.getSetting = g0; sync.setSetting = s0;
  console.log('venture: no cards unless he asks for them');
})().catch((e) => { console.error(e); process.exit(1); });
