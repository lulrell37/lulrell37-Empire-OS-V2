// node server/scripts/test-ara-grade.js — A.R.A. grades what a teammate hands back on what he told them to do; under an A it is done over
// (owner, 2026-12-23). Fake model, no network.
process.env.DATABASE_URL = process.env.DATABASE_URL || 'postgres://x:x@127.0.0.1:1/x';
const assert = require('assert');
const G = require('../araGrade');
let store = {}, answers = [], asks = [], posts = [], cancelled = [], on = true, changedText = '', tolds = [];
const deps = {
  store: { getSetting: async (k, d) => store[k] ?? d, setSetting: async (k, v) => { store[k] = v; } }, on: async () => on,
  ask: async (s, u) => { asks.push(u); const a = answers.shift(); if (a instanceof Error) throw a; return typeof a === 'string' ? a : JSON.stringify(a); },
  post: async (from, t) => { posts.push([from, t]); }, wait: async () => {}, cancel: async (id) => { cancelled.push(id); }, changed: async () => changedText, open: async () => ({ text: '', unopened: [] }), evidence: async () => ({ text: '', unopened: [] }), rules: async () => '', eye: () => null, tell: async (t) => { tolds.push(t); },
};
const fresh = (a) => { store = {}; answers = a; asks = []; posts = []; cancelled = []; on = true; changedText = ''; tolds = []; G._set(deps); return { notes: [], warnings: [], confirms: [], media: [], relayed: new Set() }; };
process.env.ARA_GRADE_REDOS = '2';
const A = { grade: 'A+', why: 'all there', fix: [] }, C = { grade: 'C', why: 'two short', fix: ['There are 5 posts and he asked for 7'] }, B = { grade: 'B', why: 'generic', fix: ['Use his real prices'] };
const go = (sink, relay, o = {}) => G.run({ who: 'selene', ask: 'Write 7 posts for the shirts', asked: 'tell Selene I want 7 posts, no emojis', sink, relay, ...o });
let n = 0; const ok = (name) => { n++; console.log('ok', name); };
(async () => {
  { // an A goes straight through, seen on the receipt and in the group
    const s = fresh([A]), sent = []; const out = await go(s, async (m, k) => { sent.push(m); k.notes.push('saved'); return 'seven posts'; });
    assert.equal(sent.length, 1); assert.ok(out.startsWith('seven posts')); assert.deepEqual(s.notes, ['saved', "I graded S.E.L.E.N.E.'s work: A+"]);
    assert.ok(asks[0].includes('no emojis') && asks[0].includes('Write 7 posts'), 'graded on his words and hers'); assert.ok(/That's an A\+/.test(posts[0][1])); ok('A passes');
  }
  { // C, then A: sent back with the reason; the first try's picture and card are dropped, what it saved is not
    const s = fresh([C, A]), sent = [];
    const out = await go(s, async (m, k) => { sent.push(m); const i = sent.length; k.media.push({ name: 'ARTWORK', arg: `pic${i}` }); k.confirms.push({ id: `c${i}`, label: 'x' }); k.notes.push(`n${i}`); return i === 1 ? "five posts\n\nWHAT S.E.L.E.N.E.'S ACTIONS ACTUALLY DID (authoritative):\n✓ saved the note Posts" : 'seven posts'; });
    assert.equal(sent.length, 2); assert.ok(sent[1].startsWith('Do it over (I gave it a C)')); assert.ok(sent[1].includes('There are 5 posts and he asked for 7'));
    assert.ok(/ALREADY DONE THE FIRST TIME[\s\S]*saved the note Posts/.test(sent[1]), 'told what already ran'); assert.ok(out.startsWith('seven posts'));
    assert.deepEqual(s.media.map((x) => x.arg), ['pic2']); assert.deepEqual(s.confirms.map((x) => x.id), ['c2']); assert.deepEqual(cancelled, ['c1']);
    assert.deepEqual(s.notes, ['n1', 'n2', "I graded S.E.L.E.N.E.'s work: C, sent back → A+"]);
    assert.ok(/That's a C\..*Do it over/.test(posts[0][1])); assert.deepEqual(JSON.parse(store.ara_grades)[0].grades, ['C', 'A+']); ok('under an A is done over');
  }
  { // never an A: two redos at most, the best one is used and she must say what is still wrong
    const s = fresh([C, B, C]); let i = 0; const out = await go(s, async () => `try${++i}`);
    assert.equal(i, 3); assert.ok(out.startsWith('try2')); assert.ok(/NOT an A\+ after 3 tries[\s\S]*Use his real prices/.test(out)); ok('stops after two redos, truthfully');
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
    let s = fresh([C]), i = 0; const out = await go(s, async () => { if (++i >= 2) throw new Error('model down'); return 'five'; }); assert.ok(out.startsWith('five') && /NOT an A\+/.test(out));
    s = fresh([]); await assert.rejects(go(s, async () => { throw new Error('boom'); }), /boom/); ok('a failed redo never loses the work');
  }
  { // J.A.R.V.I.S.'s jobs: graded on the report before he gets it
    const w = { id: 'a', title: 'Fix the shop', task: 'Make the header black\n\nWHAT CAN GO WRONG (Mr. Burrus…) xyz', said: 'make it black', askedBy: 'ara', status: 'done', kind: 'code', result: 'Made it gray' };
    fresh([C]); let g = await G.gradeJob(w); assert.ok(g.redo.includes('graded it C')); assert.ok(!asks[0].includes('xyz')); assert.deepEqual(JSON.parse(store.ara_grades).map((x) => [x.job, x.grades, x.back]), [['a', ['C'], true]], 'the grade is on the record the moment it is given'); store.ara_grades = undefined;
    fresh([C]); g = await G.gradeJob({ ...w, grades: ['C', 'B'] }); assert.equal(g.redo, ''); assert.ok(/C, sent back → B, sent back → C/.test(g.line)); assert.equal(JSON.parse(store.ara_grades).length, 1);
    fresh([C]); g = await G.gradeJob({ ...w, kind: 'browse' }); assert.equal(g.redo, ''); fresh([C]); g = await G.gradeJob(w, { mayRedo: false }); assert.equal(g.redo, '');
    // whoever started it (owner, 2027-01-01); only the inside steps of a push, and work that isn't finished, have no grade
    for (const x of [{ askedBy: '' }, { askedBy: 'selene' }, { purpose: 'review' }]) { fresh([A]); assert.equal((await G.gradeJob({ ...w, ...x })).grade, 'A+'); }
    for (const x of [{ purpose: 'rebase' }, { purpose: 'integration' }, { status: 'failed' }, { status: 'needs_you' }]) { fresh([]); assert.equal(await G.gradeJob({ ...w, ...x }), null); }
    for (const bad of [new Error('limit'), 'no json', { grade: 'NONE', why: 'waits' }]) { fresh([bad]); g = await G.gradeJob(w); assert.ok(g.down && !g.grade && !g.redo); assert.ok(!store.ara_grades, 'never a made-up grade'); }
    ok('jobs');
  }
  { fresh([]); assert.ok(/no work graded/.test(await G.tag(''))); store.ara_grades = JSON.stringify([{ at: Date.now(), who: 'selene', ask: 'posts', grades: ['C', 'A'], why: 'all there' }]); assert.ok(/S\.E\.L\.E\.N\.E\.: C, sent back → A/.test(await G.tag('Selene'))); ok('[GRADES]'); }
  { const s = fresh([C, new Error('down')]); let i = 0; const out = await go(s, async () => `t${++i}`); assert.ok(out.startsWith('t2') && /could not be graded/.test(out)); assert.deepEqual(s.notes, []); ok('an ungraded redo is said as such'); }
  { assert.ok(/sent it back[\s\S]*keep everything that is right/.test(require('../workerRerun').issueNote({}, { kind: 'grade', reason: 'x' }, 1)));
    const src = require('fs').readFileSync(require('path').join(__dirname, '../personaRuntime.js'), 'utf8'); assert.equal((src.match(/araGrade'\)\.run\(/g) || []).length, 2); ok('wiring'); }
  { // the work itself: the note is opened and read, pictures are made once, looked at, and that same picture is sent
    const E = require('../gradeEyes'), png = Buffer.from([0x89, 0x50, 0x4e, 0x47, 1, 2]), looks = []; let made = 0;
    const eyes = (o = {}) => E._set({ file: async (id) => ({ id, name: 'Shirt posts', mimeType: 'application/vnd.google-apps.document' }), text: async () => 'POST ONE: wear your faith out loud', bytes: async () => png, make: async () => { made++; return { png, filename: 'artwork.png', caption: 'cap' }; }, look: async (i, p) => { looks.push(p); return 'The word reads BLESED. Misspelled.'; }, ...o });
    const link = 'saved: [Shirt posts](https://docs.google.com/document/d/1AbCdEfGhIjKlMnOpQrStUv/edit)';
    let s = fresh([A]); G._set({ ...deps, open: (x) => E.open(x) }); eyes(); await go(s, async (m, k) => { k.media.push({ name: 'ARTWORK', arg: 'BLESSED on black' }); return link; });
    assert.ok(asks[0].includes('POST ONE: wear your faith') && asks[0].includes('reads BLESED'), 'she reads and looks'); assert.ok(looks[0].includes('BLESSED on black'));
    assert.equal(made, 1); assert.ok(Buffer.isBuffer(s.media[0].buffer)); assert.ok(!JSON.stringify(s.media).includes('buffer'), 'a picture never lands in a saved list');
    const sent = [], bot = { personaId: 'ara', sendChatAction: async () => {}, sendFile: async (...a) => { sent.push(a); } }; const w = await require('../telegramMedia').sendMedia(bot, 1, s.media); assert.deepEqual(w, []); assert.equal(sent[0][2], s.media[0].buffer); assert.equal(sent[0][3].caption, 'cap');
    s = fresh([{ grade: 'NONE', why: 'the note could not be opened' }]); G._set({ ...deps, open: (x) => E.open(x) }); eyes({ file: async () => { throw new Error('google 500'); }, make: async () => { throw new Error('openai 429'); } });
    const o = await go(s, async (m, k) => { k.media.push({ name: 'ARTWORK', arg: 'x' }); return link; }); assert.ok(/COULD NOT OPEN/.test(asks[0])); assert.equal(o, link); assert.ok(!s.media[0].buffer); assert.deepEqual(s.notes, []);
    s = fresh([C, A]); G._set({ ...deps, open: (x) => E.open(x) }); eyes({ text: async () => '' }); await go(s, async () => link); assert.ok(/it is EMPTY/.test(asks[0]));
    s = fresh([A]); G._set({ ...deps, open: async () => { throw new Error('x'); } }); assert.equal((await go(s, async () => 'seven')).startsWith('seven'), true); ok('grades the real work, not the receipt'); }
  { // his own rules are what good means; a failed read never stops a grade
    let s = fresh([A]), whose = ''; G._set({ ...deps, rules: async (w) => { whose = w; return '- [scribe] Nothing soft or generic.'; } }); await go(s, async () => 'seven');
    assert.ok(/HIS STANDING RULES[^]*Nothing soft or generic/.test(asks[0])); assert.ok(whose);
    s = fresh([A]); G._set({ ...deps, rules: async () => { throw new Error('db'); } }); assert.ok((await go(s, async () => 'seven')).startsWith('seven')); assert.ok(!/HIS STANDING RULES \(/.test(asks[0])); ok('grades on his own rules'); }
  { // an A is not an A+: done over until it is one, no limit; an honest no is finished
    let s = fresh([{ grade: 'A', why: 'one gap', fix: ['Add the price'] }, A]), i = 0; await go(s, async () => `t${++i}`); assert.equal(i, 2); assert.deepEqual(JSON.parse(store.ara_grades)[0].grades, ['A', 'A+']);
    delete process.env.ARA_GRADE_REDOS; s = fresh([...Array(80).fill(0).map((_, k) => ({ ...C, fix: [`fault ${k}`] })), A]); i = 0; const said = []; const out = await go(s, async (m) => { said.push(m); return `t${++i}`; }); assert.equal(i, 81); assert.ok(out.startsWith('t81') && /finished work/.test(out)); assert.ok(/sent back \d+ times → A\+/.test(s.notes[0])); assert.ok(/EARLIER, so they stay fixed[\s\S]*fault 1\n/.test(said[3]));
    // done over twice and going back again: he hears why and what is left, once, never the draft
    assert.equal(tolds.length, 1); assert.ok(/S\.E\.L\.E\.N\.E\. has done this over twice[\s\S]*Why:\*\* two short\.[\s\S]*left to fix:\*\*\n- fault 2\.[\s\S]*earlier:\*\*\n- fault 0\.\n- fault 1\./.test(tolds[0]), tolds[0]); assert.ok(!/\bt3\b/.test(tolds[0]));
    s = fresh([C, C, A]); i = 0; await go(s, async () => `t${++i}`); assert.equal(tolds.length, 0, 'right on the second redo: nothing to say');
    // a service that is down is tried again; down for good ends it with the truth
    const waits = []; s = fresh([C, A]); G._set({ ...deps, wait: async (k) => { waits.push(k); } }); i = 0; assert.ok((await go(s, async () => { if ([2, 3].includes(++i)) throw new Error('down'); return `t${i}`; })).startsWith('t4')); assert.deepEqual(waits, [1, 2]);
    s = fresh([C]); G._set({ ...deps, wait: async () => {} }); i = 0; const o3 = await go(s, async () => { if (++i > 1) throw new Error('down'); return 't1'; }); assert.equal(i, 6); assert.ok(/does not get it as his answer[\s\S]*ONE plain line/.test(o3)); ok('only an A+ is finished'); }
  { // the page a number came from is opened and shown to her
    const E = require('../gradeEyes'), P = require('../pageText'), got = []; E._set({ file: async () => ({ name: 'Pairs', mimeType: 'text/plain' }), text: async () => 'USDJPY: Bollinger. Source: https://ex.com/a.', page: async (u) => { got.push(u); if (/bad/.test(u)) throw new Error('it answered 403'); return 'Bollinger lost on every pair.'; } });
    const o = await E.open({ work: 'https://docs.google.com/document/d/1AbCdEfGhIjKlMnOpQrStUv/edit and [x](https://ex.com/bad)' }); assert.deepEqual(got.sort(), ['https://ex.com/a', 'https://ex.com/bad']); assert.ok(/WEB PAGE https:\/\/ex.com\/a, OPENED:\nBollinger lost/.test(o.text)); assert.deepEqual(o.unopened, ['the page https://ex.com/bad']);
    for (const ip of ['127.0.0.1', '10.1.1.1', '169.254.169.254', '192.168.0.2', '172.20.0.1', '::1', 'fd00::1', '::ffff:127.0.0.1']) assert.ok(P.inside(ip), ip); assert.ok(!P.inside('93.184.216.34'));
    const html = `<head><title>x</title></head><script>no()</script><p>PF 1.17 &amp; 1.39</p><table><tr><td>a</td><td>b</td></tr></table>${'<p>words here</p>'.repeat(30)}`, look = async () => [{ address: '93.184.216.34' }];
    const f = async (u) => (u.endsWith('/go') ? new Response('', { status: 302, headers: { location: 'http://inner.test/' } }) : new Response(html, { headers: { 'content-type': 'text/html' } }));
    const t = await P.pageText('https://ex.com/a', { fetchImpl: f, lookup: look }); assert.ok(t.startsWith('PF 1.17 & 1.39') && !/no\(\)/.test(t));
    await assert.rejects(P.pageText('https://ex.com/go', { fetchImpl: f, lookup: async (h) => [{ address: h === 'inner.test' ? '10.0.0.5' : '93.184.216.34' }] }), /public/); ok('opens the page behind a number'); }
  console.log(`ara grade: ${n} groups pass`); process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
