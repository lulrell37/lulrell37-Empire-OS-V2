// node server/scripts/test-ara-brings-back.js — a job A.R.A. handed J.A.R.V.I.S. comes back through her too (owner, 2026-12-22).
const Module = require('module');
const assert = require('assert');
const fs = require('fs'), path = require('path');
const settings = {}, load = Module._load;
Module._load = function (req, parent, ...rest) {
  if (req === './db') return { query: async () => ({ rows: [] }) };
  if (req === './syncStore') return { getSetting: async (k, f) => (k in settings ? settings[k] : f), setSetting: async (k, v) => { settings[k] = String(v); } };
  if (req === './decidedSoFar') return { attach: async (t) => t };
  if (req === './loud') return { tellAra: async (k, t) => loud.push(t) };
  return load.call(this, req, parent, ...rest);
};
const loud = []; process.env.WORKER_TG_BOARD = 'off'; process.env.GITHUB_TOKEN = '';
const W = require('../workers'), wait = (ms = 60) => new Promise((r) => setTimeout(r, ms));
const told = [], voiced = [], kept = [];
const deps = (x = {}) => ({ keep: async (id, t) => { kept.push({ id, t }); }, tell: async (t, o, opt) => { told.push({ t, o: o || 'jarvis', opt }); }, voice: async (t, o) => { voiced.push(o || 'jarvis'); }, onDone: () => false, saveNote: async () => null, gradeJob: async () => null, // no real grading here: it went to the network and raced the 60 ms wait
 
  deadLinks: async (t) => (/dead\.example/.test(t) ? [{ url: 'https://dead.example/page', why: '404' }] : []), code: () => new Promise(() => {}), ...x });
const job = (o) => ({ id: '9', kind: 'code', title: 'Fix the preview', status: 'done', createdAt: Date.now() - 6e4, endedAt: Date.now(), pushed: 'worker/9 pushed', issueUrl: 'https://github.com/x/y/issues/9', result: 'DONE\nThe preview opens now: https://good.example/site', ...o });
const run = async (w) => { told.length = 0; voiced.length = 0; W._report(w); await wait(); return { ara: told.filter((x) => x.o === 'ara'), jarvis: told.filter((x) => x.o !== 'ara') }; };

(async () => {
  W._setDeps(deps()); await W.list();
  // she asked for it: nothing in his chat, one text from her with the link and the live line; his history keeps the full report
  let r = await run(job({ askedBy: 'ara' }));
  assert.strictEqual(r.jarvis.length, 0, 'nothing in his chat'); assert.deepStrictEqual(voiced, [], 'and no voice note there'); assert.strictEqual(r.ara.length, 1);
  assert.strictEqual(kept.length, 1); assert.strictEqual(kept[0].id, 'jarvis'); assert.match(kept[0].t, /I've finished — "Fix the preview"/);
  assert.match(r.ara[0].t, /J\.A\.R\.V\.I\.S\. finished what you had me give him: Fix the preview/); assert.match(r.ara[0].t, /https:\/\/good\.example\/site/); assert.match(r.ara[0].t, /Not yet\. Say "push" and he ships it/);
  assert.strictEqual(r.ara[0].opt.voice, true); assert.ok(r.ara[0].opt.spoken && !/https?:/.test(r.ara[0].opt.spoken), 'she says it, no web address read out'); assert.ok(!/worker|github\.com/i.test(r.ara[0].t), r.ara[0].t);
  // he ordered it from J.A.R.V.I.S. himself, or it is her own job: nothing extra
  assert.strictEqual((await run(job({}))).ara.length, 0); assert.strictEqual((await run(job({ owner: 'ara', askedBy: 'ara' }))).ara.length, 1);
  // a dead link never reaches him through her
  r = await run(job({ askedBy: 'ara', result: 'DONE\nPreview: https://dead.example/page' }));
  assert.ok(!r.ara[0].t.includes('dead.example')); assert.match(r.ara[0].t, /did not open for me/);
  // the pictures he put in Drive come from her, each with its link, also when it is research (its note and link)
  r = await run(job({ askedBy: 'ara', uploads: { folder: 'https://drive.google.com/drive/folders/F1', title: 't', files: [{ name: 'home.png', link: 'https://drive.google.com/file/d/A1' }] } }));
  assert.match(r.ara[0].t, /home\.png: https:\/\/drive\.google\.com\/file\/d\/A1/); assert.match(r.ara[0].t, /folders\/F1/); assert.match(r.ara[0].opt.spoken, /He put 1 file in your Drive/);
  r = await run(job({ askedBy: 'ara', kind: 'research', result: 'Cotton is up 4% this year.', noteTitle: 'Research — Cotton', noteLink: 'https://drive.google.com/file/d/N1' }));
  assert.strictEqual(r.jarvis.length, 0); assert.match(r.ara[0].t, /Cotton is up 4%[\s\S]*file\/d\/N1/);
  // a job he gave J.A.R.V.I.S. himself still reports in J.A.R.V.I.S.'s chat, and single messages about a job follow the same rule
  assert.strictEqual((await run(job({}))).jarvis.length, 1);
  told.length = 0; await W.tellFor(job({ askedBy: 'ara' }), 'x'); await W.tellFor(job({}), 'y'); await W.tellFor(job({ owner: 'ara' }), 'z'); assert.deepStrictEqual(told.map((x) => x.o), ['ara', 'jarvis', 'ara']);
  // failed and cut off are said as such
  r = await run(job({ askedBy: 'ara', status: 'failed', pushed: '', result: 'FAILED\nThe build broke.' })); assert.match(r.ara[0].t, /^❌ J\.A\.R\.V\.I\.S\. couldn't finish/); assert.match(r.ara[0].t, /nothing from this went live/);
  r = await run(job({ askedBy: 'ara', status: 'needs_you', partial: true, noVerdict: true })); assert.match(r.ara[0].t, /cut off before he finished/); assert.ok(!/S\. finished/.test(r.ara[0].t));
  // what she still has out with him is named; others' jobs are not
  Object.assign(W._list(), { 21: { id: '21', title: 'Donation button', status: 'running', askedBy: 'ara', kind: 'code', createdAt: Date.now(), percent: 50, plan: [{ name: 'Read the page', done: true }, { name: 'Wire the button', done: false }, { name: 'Test it', done: false }] }, 22: { id: '22', title: 'Something else', status: 'running' } });
  r = await run(job({ askedBy: 'ara' })); assert.match(r.ara[0].t, /He still has "Donation button" \(50%\) going/);
  // she can see how far along he is: percent, steps done, on now, still to do
  const rec = await W.jobRecord(); assert.match(rec, /50%, 1 of 3 steps done\. DONE: Read the page\. ON NOW: Wire the button\. STILL TO DO: Test it/); assert.match(rec, /never say you can't see how far along/);
  assert.match(await W.tag('ARA_JOB_STATUS', ''), /ON NOW: Wire the button/); assert.ok(!/Something else/.test(r.ara[0].t));
  for (const k of ['21', '22']) delete W._list()[k];
  // a send that fails is never silent
  W._setDeps(deps({ tell: async (t, o) => { if (o === 'ara') throw new Error('telegram down'); } })); await W.list(); loud.length = 0; W._report(job({ askedBy: 'ara' })); await wait(); assert.strictEqual(loud.length, 1); assert.match(loud[0], /Fix the preview" is finished\. .*good\.example/s);
  // she grades it first (server/araGrade.js, 2026-12-23): under an A it goes back in line and he hears nothing yet; then it comes with the grade
  { const g = [{ grade: 'C', grades: ['C'], line: 'My grade: C.', redo: 'A.R.A. graded it C. To be an A+: 1) make it black' }, { grade: 'A+', grades: ['C', 'A+'], line: 'My grade: C, sent back → A+.', redo: '' }];
    let asked2 = ''; W._setDeps(deps({ gradeJob: async () => g.shift(), research: (t) => { asked2 = t; return new Promise(() => {}); } })); await W.list(); const w = job({ id: '31', askedBy: 'ara', kind: 'research', task: 'find the price', attempts: 1 }); W._list()[31] = w;
    r = await run(w); assert.strictEqual(told.length, 0, 'nothing to him yet'); assert.ok(['queued', 'running'].includes(w.status), w.status); assert.match(w.rerunReason, /make it black/); assert.strictEqual(w.grading, false); assert.match(asked2, /find the price[\s\S]*make it black/, 'the second go knows what to change');
    Object.assign(w, { status: 'done', result: 'DONE\nIt is black now.' }); r = await run(w); assert.strictEqual(r.ara.length, 1); assert.match(r.ara[0].t, /My grade: C, sent back → A\+\./); delete W._list()[31];
{ let k = 0; W._setDeps(deps({ gradeGapMs: 80, gradeJob: async () => { if (!k++) throw new Error('down'); return { grade: 'A+', grades: ['A+'], line: 'My grade: A+.', redo: '' }; } })); await W.list(); const x = job({ id: '32', askedBy: 'ara' }); W._list()[32] = x; r = await run(x); assert.strictEqual(r.ara.length, 0, 'not graded is not finished (owner, 2027-01-01)'); await wait(160); assert.strictEqual(told.length, 1, 'it comes the moment it is graded'); delete W._list()[32]; } }
  // the job remembers who asked, through a real start tag
  W._setDeps(deps()); await W.list();
  await W.tag('WORKER_START', 'code | Asked by her | do the thing', { askedBy: 'ara' }).catch(() => {}); await W.tag('WORKER_START', 'code | Asked by him | do the other thing').catch(() => {});
  const all = Object.values(W._list()); assert.strictEqual(all.find((x) => x.title === 'Asked by her').askedBy, 'ara'); assert.ok(!all.find((x) => x.title === 'Asked by him').askedBy);
  // the wiring: every way she can hand him a build carries her name
  const src = fs.readFileSync(path.join(__dirname, '../personaRuntime.js'), 'utf8');
  assert.ok((src.match(/askedBy: chain\[0\]/g) || []).length >= 5);
  require('../personaBoards')._setDeps({ ready: () => true, send: async () => 1, edit: async () => {}, pin: async () => {}, unpin: async () => {} });
  // 2026-12-22, #523: a start inside a hand-off that forgets to say who asked still comes back through her; another persona's comes back through that persona
  const J = require('../jobProgress'), PB = require('../personaBoards');
  for (const who of ['ara', 'selene']) {
    const w = await J.withBoss(who, () => J.withBoss('scribe', () => W.start({ kind: 'code', title: `Forgot for ${who}`, task: 'x' }))); assert.strictEqual(w.askedBy, who);
    told.length = 0; voiced.length = 0; W._report({ ...job({ title: w.title }), askedBy: who }); await wait(); assert.deepStrictEqual(told.map((x) => x.o), [who]); assert.deepStrictEqual(voiced, []);
    assert.strictEqual(kept[kept.length - 1].id, 'jarvis');
    // its progress is on the asker's board, never his
    const m = Object.values(J._jobs()).find((x) => x.title === `J.A.R.V.I.S.: Forgot for ${who}`); assert.ok(m, 'on the board'); assert.strictEqual(m.persona, who); assert.strictEqual(m.via, 'jarvis');
    assert.ok(!(await J.forApp()).some((x) => x.title === m.title), 'not listed twice in the app');
  }
  assert.ok(!/Forgot for|Asked by her/.test(W._boardText ? W._boardText() : ''));
  assert.strictEqual((await W.start({ kind: 'code', title: 'His own', task: 'x' })).askedBy || '', '');
  // her "I'm on it" is spoken, as it is, and the real tell hands her voice on to the bot
  const tgs = fs.readFileSync(path.join(__dirname, '../routes/telegram.js'), 'utf8'); assert.ok(!/if \(passed\) voice = false/.test(tgs)); assert.match(tgs, /scripted: !!passed/);
  assert.match(fs.readFileSync(path.join(__dirname, '../workers.js'), 'utf8'), /opts\.voice \? \{ voice: true \}/);
  console.log('A.R.A. brings back what she handed J.A.R.V.I.S.: all pass'); process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
