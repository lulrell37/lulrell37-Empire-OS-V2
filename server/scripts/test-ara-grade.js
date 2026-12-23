// node server/scripts/test-ara-grade.js — A.R.A. grades what a teammate hands back on what he told them to do; under an A it is done over
// (owner, 2026-12-23). Fake model, no network.
process.env.DATABASE_URL = process.env.DATABASE_URL || 'postgres://x:x@127.0.0.1:1/x';
const assert = require('assert');
const G = require('../araGrade');
let store = {}, answers = [], asks = [], posts = [], cancelled = [], on = true, changedText = '';
const deps = {
  store: { getSetting: async (k, d) => store[k] ?? d, setSetting: async (k, v) => { store[k] = v; } }, on: async () => on,
  ask: async (s, u) => { asks.push(u); const a = answers.shift(); if (a instanceof Error) throw a; return typeof a === 'string' ? a : JSON.stringify(a); },
  post: async (from, t) => { posts.push([from, t]); }, cancel: async (id) => { cancelled.push(id); }, changed: async () => changedText,
};
const fresh = (a) => { store = {}; answers = a; asks = []; posts = []; cancelled = []; on = true; changedText = ''; G._set(deps); return { notes: [], warnings: [], confirms: [], media: [], relayed: new Set() }; };
const A = { grade: 'A', why: 'all there', fix: [] }, C = { grade: 'C', why: 'two short', fix: ['There are 5 posts and he asked for 7'] }, B = { grade: 'B', why: 'generic', fix: ['Use his real prices'] };
const go = (sink, relay, o = {}) => G.run({ who: 'selene', ask: 'Write 7 posts for the shirts', asked: 'tell Selene I want 7 posts, no emojis', sink, relay, ...o });
let n = 0; const ok = (name) => { n++; console.log('ok', name); };
(async () => {
  { // an A goes straight through, seen on the receipt and in the group
    const s = fresh([A]), sent = []; const out = await go(s, async (m, k) => { sent.push(m); k.notes.push('saved'); return 'seven posts'; });
    assert.equal(sent.length, 1); assert.ok(out.startsWith('seven posts')); assert.deepEqual(s.notes, ['saved', "I graded S.E.L.E.N.E.'s work: A"]);
    assert.ok(asks[0].includes('no emojis') && asks[0].includes('Write 7 posts'), 'graded on his words and hers'); assert.ok(/That's an A/.test(posts[0][1])); ok('A passes');
  }
  { // C, then A: sent back with the reason; the first try's picture and card are dropped, what it saved is not
    const s = fresh([C, A]), sent = [];
    const out = await go(s, async (m, k) => { sent.push(m); const i = sent.length; k.media.push({ name: 'ARTWORK', arg: `pic${i}` }); k.confirms.push({ id: `c${i}`, label: 'x' }); k.notes.push(`n${i}`); return i === 1 ? "five posts\n\nWHAT S.E.L.E.N.E.'S ACTIONS ACTUALLY DID (authoritative):\n✓ saved the note Posts" : 'seven posts'; });
    assert.equal(sent.length, 2); assert.ok(sent[1].startsWith('Do it over (I gave it a C)')); assert.ok(sent[1].includes('There are 5 posts and he asked for 7'));
    assert.ok(/ALREADY DONE THE FIRST TIME[\s\S]*saved the note Posts/.test(sent[1]), 'told what already ran'); assert.ok(out.startsWith('seven posts'));
    assert.deepEqual(s.media.map((x) => x.arg), ['pic2']); assert.deepEqual(s.confirms.map((x) => x.id), ['c2']); assert.deepEqual(cancelled, ['c1']);
    assert.deepEqual(s.notes, ['n1', 'n2', "I graded S.E.L.E.N.E.'s work: C, sent back → A"]);
    assert.ok(/That's a C\..*Do it over/.test(posts[0][1])); assert.deepEqual(JSON.parse(store.ara_grades)[0].grades, ['C', 'A']); ok('under an A is done over');
  }
  { // never an A: two redos at most, the best one is used and she must say what is still wrong
    const s = fresh([C, B, C]); let i = 0; const out = await go(s, async () => `try${++i}`);
    assert.equal(i, 3); assert.ok(out.startsWith('try2')); assert.ok(/NOT an A after 3 tries[\s\S]*Use his real prices/.test(out)); ok('stops after two redos, truthfully');
  }
  { const s = fresh([{ grade: 'A-', why: 'one name wrong', fix: ['Fix the name'] }, A]); let i = 0; await go(s, async () => `t${++i}`); assert.equal(i, 2); ok('A- is not an A'); }
  { // nothing to grade, or the check is down: no made-up grade, no redo
    let s = fresh([{ grade: 'NONE', why: 'waits on his tap' }]), i = 0; assert.equal(await go(s, async () => { i++; return 'needs his yes'; }), 'needs his yes'); assert.equal(i, 1); assert.deepEqual(s.notes, []);
    for (const bad of [new Error('down'), 'no json here', { grade: 'Z' }]) { s = fresh([bad]); i = 0; assert.equal(await go(s, async () => { i++; return 'w'; }), 'w'); assert.equal(i, 1); assert.deepEqual(s.notes, []); assert.ok(!store.ara_grades); }
    ok('no false grades');
  }
  { // a job that only just started is not graded now
    const s = fresh([]); await go(s, async (m, k) => { k.started = (k.started || 0) + 1; return 'started it'; }, { who: 'jarvis' }); assert.equal(asks.length, 0); assert.equal(s.started, 1); ok('a started job waits for its report');
  }
  { // never a second trade, ship, or go after he stopped it or said something newer
    let i = 0, s = fresh([C]); await go(s, async () => { i++; return 'bought'; }, { who: 'talon' }); assert.equal(i, 1);
    i = 0; s = fresh([C]); await go(s, async () => { i++; return 'It shipped and went live'; }, { who: 'jarvis' }); assert.equal(i, 1);
    i = 0; s = fresh([]); await go(s, async () => { i++; return '(Mr. Burrus stopped this: S.E.L.E.N.E. did not finish it)'; }); assert.equal(i, 1); assert.equal(asks.length, 0);
    i = 0; s = fresh([C]); changedText = '[HOLD: NOTHING IN THAT REPLY RAN. he said drop the posts]'; const out = await go(s, async () => { i++; return 'five'; }); assert.equal(i, 2); assert.ok(!out.includes('HOLD')); // no turn: nothing to hold
    i = 0; s = fresh([C]); s.turn = 4; changedText = '[HOLD: NOTHING IN THAT REPLY RAN. he said drop the posts]'; const o2 = await go(s, async () => { i++; return 'five'; }); assert.equal(i, 1); assert.ok(/NOT SENT BACK[\s\S]*drop the posts/.test(o2)); ok('never acts twice');
  }
  { // off, his own question passed on, a replay: straight through
    let s = fresh([]); on = false; await go(s, async () => 'x'); s = fresh([]); await go(s, async () => 'x', { ask: 'Mr. Burrus asks you: what do you think?' }); s = fresh([]); s.replay = true; await go(s, async () => 'x'); assert.equal(asks.length, 0); ok('left alone when it should be');
  }
  { // the second try dies: the first stands; the first dying is still an error
    let s = fresh([C]), i = 0; const out = await go(s, async () => { if (++i === 2) throw new Error('model down'); return 'five'; }); assert.ok(out.startsWith('five') && /NOT an A/.test(out));
    s = fresh([]); await assert.rejects(go(s, async () => { throw new Error('boom'); }), /boom/); ok('a failed redo never loses the work');
  }
  { // J.A.R.V.I.S.'s jobs: graded on the report before he gets it
    const w = { id: 'a', title: 'Fix the shop', task: 'Make the header black\n\nWHAT CAN GO WRONG (Mr. Burrus…) xyz', said: 'make it black', askedBy: 'ara', status: 'done', kind: 'code', result: 'Made it gray' };
    fresh([C]); let g = await G.gradeJob(w); assert.ok(g.redo.includes('graded it C')); assert.ok(!asks[0].includes('xyz')); assert.ok(!store.ara_grades);
    fresh([C]); g = await G.gradeJob({ ...w, grades: ['C', 'B'] }); assert.equal(g.redo, ''); assert.ok(/C, sent back → B, sent back → C/.test(g.line)); assert.equal(JSON.parse(store.ara_grades).length, 1);
    fresh([C]); g = await G.gradeJob({ ...w, kind: 'browse' }); assert.equal(g.redo, ''); fresh([C]); g = await G.gradeJob(w, { mayRedo: false }); assert.equal(g.redo, '');
    for (const x of [{ askedBy: '' }, { purpose: 'review' }, { status: 'failed' }]) { fresh([]); assert.equal(await G.gradeJob({ ...w, ...x }), null); }
    ok('jobs');
  }
  { fresh([]); assert.ok(/no work graded/.test(await G.tag(''))); store.ara_grades = JSON.stringify([{ at: Date.now(), who: 'selene', ask: 'posts', grades: ['C', 'A'], why: 'all there' }]); assert.ok(/S\.E\.L\.E\.N\.E\.: C, sent back → A/.test(await G.tag('Selene'))); ok('[GRADES]'); }
  { const s = fresh([C, new Error('down')]); let i = 0; const out = await go(s, async () => `t${++i}`); assert.ok(out.startsWith('t2') && /could not be graded/.test(out)); assert.deepEqual(s.notes, []); ok('an ungraded redo is said as such'); }
  { assert.ok(/sent it back[\s\S]*keep everything that is right/.test(require('../workerRerun').issueNote({}, { kind: 'grade', reason: 'x' }, 1)));
    const src = require('fs').readFileSync(require('path').join(__dirname, '../personaRuntime.js'), 'utf8'); assert.equal((src.match(/araGrade'\)\.run\(/g) || []).length, 2); ok('wiring'); }
  console.log(`ara grade: ${n} groups pass`); process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
