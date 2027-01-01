// node server/scripts/test-lead-check.js — J.A.R.V.I.S. opens a finished job before Mr. Burrus hears "done" (server/leadCheck.js): what he
// opens, A+ or back it goes, at most twice, never a made-up grade, and "built" is not "seen working".
process.env.DATABASE_URL = process.env.DATABASE_URL || 'postgres://x:x@127.0.0.1:1/x';
process.env.WORKER_POLL_MS = '5';
const assert = require('assert');
const C = require('../leadCheck');
let seen = '', answer = '', boom = {}, pics = 0;
const ok = (o) => JSON.stringify({ judged: ['x'], why: 'w', fix: [], not_seen: [], ...o });
let own; const set = () => C._set(own = { repo: () => ({ owner: 'o', repo: 'r' }),
  gh: async (p) => { if (boom.door && p === '/repos/lulrell37/empire-city-models') return { full_name: 'lulrell37/empire-city-models' }; if (boom.gh) throw new Error(boom.gh); assert.match(p, /compare\/main\.\.\.worker%2F1-map/); return { files: [{ filename: 'server/site-empire/index.html', status: 'modified', additions: 2, deletions: 1, patch: '+<div id="map">' }, { filename: 'big.js', additions: 9, deletions: 0 }] }; },
  look: async ({ work }) => ({ text: /pic\.png/.test(work) ? 'PICTURE "pic.png", LOOKED AT:\nNO FAULTS' : '', unopened: boom.file ? ['"clip.mp4"'] : [] }),
  sites: async () => [{ name: 'tarellbempire.com', url: 'https://x.replit.app/preview/empire/1/' }], page: async () => ({ text: 'OPENS: yes', media: [{ buffer: Buffer.from('x') }] }), see: async () => { pics++; return 'a map. NO FAULTS'; },
  text: async () => { if (boom.text === 1) throw new Error('google 500'); if (boom.text) return boom.text; return '+const hit = outline'; }, drive: async () => (boom.drive ? { ok: false, error: 'no Google account linked' } : { ok: true }), rules: async () => 'RULE: no gradients', ask: async (s, u) => { seen = u; if (boom.ask) throw new Error('limit'); return answer; } });
const w = (o = {}) => ({ id: '1', kind: 'code', title: 'Map', task: 'Fix the map\n\nWHAT CAN GO WRONG (Mr. Burrus…', said: 'make the map 3D', status: 'done', result: 'DONE\nall good', branch: 'worker/1-map', pushed: 'pushed `x`', uploads: { files: [{ name: 'pic.png', link: 'https://drive.google.com/file/d/aaaaaaaaaaaaaaaaaaaaaaa' }] }, ...o });
(async () => {
  set(); answer = ok({ grade: 'A+' }); let r = await C.check(w());
  for (const t of ['make the map 3D', '<div id="map">', 'big.js', 'pic.png', 'WEBSITE tarellbempire.com', 'a map. NO FAULTS', 'no gradients']) assert.ok(seen.includes(t), t);
  assert.ok(!seen.includes('WHAT CAN GO WRONG (Mr'), 'only the order, not the standing instructions'); assert.strictEqual(pics, 1);
  assert.deepStrictEqual([r.redo, r.line], ['', 'I checked it myself: A+.']);
  // built is not works
  answer = ok({ grade: 'A+', not_seen: ['the map on a phone'] }); r = await C.check(w()); assert.match(r.line, /nobody has seen it work yet: the map on a phone\./); assert.strictEqual(r.redo, '');
  // under an A+ goes back, an A too; and again, with no limit (owner, 2026-12-30)
  answer = ok({ grade: 'A', fix: ['Make it turn.'] }); r = await C.check(w()); assert.match(r.redo, /is A, not an A\+ yet.*1\) Make it turn\./);
  assert.ok((await C.check(w({ checks: Array(30).fill('A') }))).redo); process.env.JARVIS_CHECK_REDOS = '2'; r = await C.check(w({ checks: ['B', 'A'] })); delete process.env.JARVIS_CHECK_REDOS; assert.strictEqual(r.redo, ''); assert.match(r.line, /B, sent back → A, sent back → A\. Still not right: Make it turn\./);
  for (const x of [w({ kind: 'browse' }), w({ shipped: 1 })]) assert.strictEqual((await C.check(x)).redo, ''); assert.strictEqual((await C.check(w(), { mayRedo: false })).redo, '');
  for (const x of [w({ purpose: 'review' }), w({ status: 'needs_you' })]) assert.strictEqual(await C.check(x), null);
  // never made up: model out, unreadable, or a low grade with no reason = "couldn't check", said out loud, nothing sent back
  for (const a of ['great job', ok({ grade: 'B' }), ok({ grade: 'S' })]) { answer = a; r = await C.check(w()); assert.match(r.line, /couldn't check this one myself/); assert.strictEqual(r.redo, ''); }
  boom = { ask: 1 }; assert.match((await C.check(w())).line, /couldn't check/); boom = { file: 1 }; answer = ok({ grade: 'A+' }); r = await C.check(w()); assert.match(seen, /COULD NOT OPEN: "clip\.mp4"/); assert.match(r.line, /I couldn't open "clip\.mp4"/);
  // code nobody could open is never an A+: GitHub not answering = not checked, tried again; the branch not being there is the job's fault and is shown as that
  boom = { gh: '502' }; r = await C.check(w()); assert.match(r.down, /its code could not be opened: 502/); assert.strictEqual(r.grade, '');
  boom = { gh: 'GitHub 404: Not Found' }; r = await C.check(w()); assert.match(seen, /GitHub has no such branch/); assert.strictEqual(r.down, undefined);
  // the private game project closed to this server: never an A+ on the report alone; the job is told to hand its code over, and then that is read
  const game = { task: 'Run bash scripts/game-code.sh, then fix the door', pushed: 'no commits' }, up = (...n) => ({ uploads: { files: n.map((name) => ({ name, link: `https://drive.google.com/file/d/${name.replace(/\W/g, '').padEnd(24, 'a')}/view`, run: '1:0' })) } });
  for (const e of ['GitHub: 403 Forbidden', '404 Not Found', 'GitHub: Resource not accessible by personal access token']) { boom = { gh: e }; r = await C.check(w(game)); assert.strictEqual(r.grade, 'A', e); assert.match(r.redo, /save the whole diff as \/tmp\/code-changes\.txt \(never inside a project folder\)[^]*If no game code was changed, the file holds one line saying so/); assert.match(r.line, /I couldn't open the game's code/);
    r = await C.check(w({ ...game, ...up('pic.png', 'a.png', 'b.png', 'c.png', 'd.png', 'code-changes.txt') })); assert.strictEqual(r.grade, 'A+', e); assert.match(seen, /handed over by the job itself as code-changes\.txt:\n+\+const hit = outline/); assert.ok(!/couldn't open the game/.test(r.line)); }
  boom = { gh: '404', text: 1 }; r = await C.check(w({ ...game, ...up('code-changes.txt') })); assert.match(r.down, /its code changes could not be opened: google 500/);
  // one handed over in an earlier run shows older code: not counted
  boom = { gh: '404' }; for (const o of [{ leg: 2, rerunCount: 1 }, { rerunCount: 1 }]) { r = await C.check(w({ ...game, ...up('code-changes.txt'), ...o })); assert.strictEqual(r.grade, 'A'); assert.match(r.redo, /this run's code changes/); }
  // the project opens and the job has no branch there (it only tested, or only put an update live): nothing unread, no loop
  boom = { gh: '404', door: 1 }; r = await C.check(w(game)); assert.strictEqual(r.grade, 'A+'); assert.match(seen, /this job has nothing new on a branch there, so it changed none of the game's code/); assert.ok(!/couldn't open/.test(r.line));
  // it opens, its branch shows nothing, and the report says an update was put up: that code is somewhere nobody looked
  r = await C.check(w({ ...game, result: 'DONE\nStaged version 20270101203036.' })); assert.strictEqual(r.grade, 'A'); r = await C.check(w({ ...game, result: 'DONE\nStaged version 20270101203036.', ...up('code-changes.txt') })); assert.strictEqual(r.grade, 'A+');
  // a job that only put an update live (or back) has no code of its own: never sent round again after it acted, door open or shut
  for (const door of [0, 1]) { boom = { gh: '404', door }; r = await C.check(w({ pushed: 'no commits', task: 'Run bash scripts/game-code.sh, then publish 20270101203036 --his-yes "push it"', result: 'DONE\nLIVE: version 20270101203036. Tell him to close the game everywhere and open it again.' })); assert.strictEqual(r.grade, 'A+'); assert.match(seen, /put an update live or back/);
    for (const t of ['Staged version 20270101203036. Nothing he plays has changed.', 'Version 20270101203036 is staged and waiting for his yes.', 'Version 20270101203036 is up for your yes.', 'STAGED version 20270101203036', 'LIVE: version 20261230101010. Tell him later.\nVersion 20270101203036 is staged.']) assert.strictEqual((await C.check(w({ pushed: 'no commits', task: 'Run bash scripts/game-code.sh and fix the car doors. Do not run publish --his-yes until he has seen the list', result: `DONE\n${t}` }))).grade, 'A', `${door} ${t}`); }
  boom = { gh: '404', door: 1 }; r = await C.check(w({ ...game, result: 'DONE\nI publish version 20270101203036 when you say yes.' })); assert.strictEqual(r.grade, 'A', 'an offer to publish is not a publish');
  for (const door of [0, 1]) { boom = { gh: '404', door }; for (const o of [{ result: 'DONE\nLIVE: version 20261230101010, built from abc.\nWAITING FOR HIS YES: version 20270101203036\nTHIS BRANCH CHANGES\n src/main.js | 40 ++++' }, { task: 'Run bash scripts/game-code.sh. Do NOT publish version 20270101203036, stage a new one', result: 'DONE\nVersion 20270101213036 is up for your yes.' }, { task: 'In the game, put back the old car sounds that version 20261230101010 took out', result: 'DONE\nThey are back in version 20270101203036.' }, { task: 'Run bash scripts/game-code.sh; never run publish --his-yes', result: 'DONE\nStaged version 20270101203036.' }]) assert.strictEqual((await C.check(w({ pushed: 'no commits', ...(o.task ? {} : game), ...o }))).grade, 'A', `${door} ${o.result}`); }
  // one big file handed over: all of it is shown, not its edges
  boom = { gh: '404', text: `diff --git a/src/main.js b/src/main.js\n${'+const a = 1;\n'.repeat(1400)}+THE BAD LINE\n${'+const b = 2;\n'.repeat(1400)}` }; await C.check(w({ ...game, ...up('code-changes.txt') })); assert.match(seen, /THE BAD LINE/); boom.text += 'diff --git a/t.mjs b/t.mjs\n+1\n'; await C.check(w({ ...game, ...up('code-changes.txt') })); assert.match(seen, /THE BAD LINE/, 'a small file beside it takes none of its room');
  // whatever its size, every file is really shown (a very long one with its middle cut), also beside a big change in this project
  const big = (n, k) => `diff --git a/${n}.js b/${n}.js\n+TOP_${n}\n${'+const a = 1;\n'.repeat(Math.floor(k * 1000 / 14))}+END_${n}\n`;
  for (const l of [[['a', 59]], [['a', 61]], [['a', 90]], [['a', 40], ['b', 40]], [['a', 25], ['b', 25], ['c', 25]], [['a', 90], ['b', 1]], [['a', 30], ['b', 5], ['c', 5]]]) for (const both of [0, 1]) { boom = { gh: both ? 0 : '404', text: l.map(([n, k]) => big(n, k)).join('') }; if (both) C._set({ ...own, gh: async (p) => { if (/empire-city-models/.test(p)) throw new Error('404'); return { files: Array.from({ length: 5 }, (_, k) => ({ filename: `p${k}.js`, status: 'modified', additions: 1, deletions: 0, patch: '+z'.repeat(4400) })) }; } });
    await C.check(w({ ...game, ...(both ? { pushed: 'pushed `x`' } : {}), ...up('code-changes.txt') })); for (const [n] of l) assert.ok(seen.includes(`+TOP_${n}`) && seen.includes(`+END_${n}`), `${JSON.stringify(l)} ${both} ${n}`); if (both) { assert.match(seen, /p4\.js/); set(); } }
  // it can't go back: he reads plain words, not an order for the job
  boom = { gh: '404' }; r = await C.check(w({ ...game, shipped: 1 })); assert.strictEqual(r.redo, ''); assert.match(r.line, /nobody has read that code yet/); assert.ok(!/code-changes/.test(r.line)); assert.ok(!/code-changes/.test((await C.check(w(game), { mayRedo: false })).line));
  // a big hand-over: every file is shown or named; an empty one is not one
  boom = { gh: '404', text: ['a', 'b', 'c'].map((n) => `diff --git a/${n}.js b/${n}.js\n${'+x = 1;\n'.repeat(5000)}`).join('').concat(...Array.from({ length: 12 }, (_, k) => `diff --git a/m${k}.js b/m${k}.js\n${'+y = 2;\n'.repeat(1200)}`)) }; r = await C.check(w({ ...game, ...up('code-changes.txt') })); for (const n of ['a.js', 'b.js', 'c.js', ...Array.from({ length: 12 }, (_, k) => `m${k}.js`)]) assert.ok(seen.includes(n), n); assert.match(seen, /--- m11\.js \(changed, \+1200 -0\)/);
  boom = { gh: '404', text: ' \n' }; r = await C.check(w({ ...game, ...up('code-changes.txt') })); assert.match(r.down, /the file is empty/);
  // any mix of sizes: every file shown (up to 40 of them), and the view stays near its room
  for (let k = 0; k < 150; k++) { const n = 1 + (k * 7) % 40, l = Array.from({ length: n }, (_, q) => [`f${q}`, ((k * 13 + q * 29) % 97) * (q % 5 ? 0.3 : 1)]); boom = { gh: '404', text: l.map(([x, z]) => big(x, z)).join('') }; await C.check(w({ ...game, ...up('code-changes.txt') })); for (const [x] of l) assert.ok(seen.includes(`+TOP_${x}\n`) && seen.includes(`+END_${x}`), `${k} ${x}`); assert.ok(seen.length < 75000, `${k} ${seen.length}`); }
  // Drive refused the file in this run: it waits; hours later, or for an older run, it goes back for it
  boom = { gh: '404' }; r = await C.check(w({ ...game, handFail: { run: '1:0', at: Date.now(), why: 'storage is full' } })); assert.match(r.down, /storage is full/); for (const hf of [{ run: '1:0', at: Date.now() - 3 * 3600e3, why: 'x' }, { run: '2:1', at: Date.now(), why: 'x' }]) assert.ok((await C.check(w({ ...game, handFail: hf }))).redo);
  // part of it pushed here, part in the game's project that nobody could open
  boom = { gh: '404' }; for (const t of ["The game's part is saved in the private game project.", 'I changed world.js in ../empire-game.']) assert.strictEqual((await C.check(w({ pushed: 'no commits', result: `DONE\n${t}` }))).grade, 'A', t);
  // Drive is down, so nothing can be handed over: it waits, it isn't run again for nothing
  boom = { gh: '404', drive: 1 }; r = await C.check(w(game)); assert.match(r.down, /can't be handed over while Google Drive is not working: no Google account/); assert.strictEqual(r.redo, '');
  // the graders open the newest files, and never an older run's code as if it were a picture of the work
  assert.deepStrictEqual(C.seenFiles(up('code-changes.txt', '1.png', '2.png', '3.png', '4.png', '5.png')).map((x) => x.name), ['2.png', '3.png', '4.png', '5.png']);
  // a game order that never names the game's code
  boom = { gh: '404' }; for (const o of [{ title: 'Club door', task: 'In Empire City the club door will not open' }, { title: 'Door', task: 'fix the door', said: 'the door in the game is stuck' }]) assert.strictEqual((await C.check(w({ pushed: 'no commits', ...o }))).grade, 'A', o.task); boom = {}; r = await C.check(w({ said: 'telegram in the game is slow' })); assert.strictEqual(r.grade, 'A+'); assert.match(C.SYSTEM, /never quote code of the private game project/);
  // known as a game job by what it put up, even when the order never names the game's code; other jobs are not
  for (const [o, want] of [[{ task: 'fix the dribble', pushed: 'no commits', result: 'DONE\nIt waits for your yes as version 20270101203036.' }, 'A'], [{ task: 'fix the map', pushed: 'no commits', result: 'DONE\nCall 2025551234 on 2027-01-01' }, 'A+']]) { boom = { gh: '404' }; r = await C.check(w(o)); assert.strictEqual(r.grade, want); }
  for (const e of ['503', '403 API rate limit exceeded', 'timeout']) { boom = { gh: e }; r = await C.check(w(game)); assert.ok(r.down, e); }
  boom = {};

  // in the job machinery: nothing is reported until it passes, the redo is the same branch and issue, and the report carries the check
  const Module = require('module'), load = Module._load, settings = {};
  Module._load = function (q, p, ...x) { return q === './syncStore' ? { getSetting: async (k, f) => (k in settings ? settings[k] : f), setSetting: async (k, v) => { settings[k] = String(v); } } : load.call(this, q, p, ...x); };
  const W = require('../workers'), told = [], issue = [], sent = [], grades = ['B', 'A+'];
  W._setDeps({ repo: () => ({ owner: 'o', repo: 'r' }), tell: async (t) => { told.push(t); }, voice: null, onDone: () => null, siteLinks: async () => [], checkJob: async (x) => { const g = grades.shift(); return { grade: g, grades: [...(x.checks || []), g], note: '', line: `I checked it myself: ${g}.`, why: 'It is flat', fix: g === 'B' ? ['Turn it'] : [], redo: g === 'B' ? `It is B. 1) Turn it.${(x.checks || []).length ? ` (${x.checks.length})` : ''}` : '' }; },
    gh: async (p, o = {}) => { if (/\/issues$/.test(p)) return { number: 5, html_url: 'u' }; if (/comments/.test(p)) { if (o.method === 'POST') issue.push(o.body); return issue; }
      if (/dispatches/.test(p)) { const c = o.body.client_payload; sent.push(c); issue.push({ body: `<!-- worker-result status=done leg=${c.leg} -->\n**Worker #${c.worker} — done** · branch: pushed \`${c.branch}\`\n\nDONE\nrun ${c.leg}` }); return {}; } return { workflow_runs: [] }; } });
  await W.start({ kind: 'code', title: 'Map', task: 'fix the server map' }); for (let i = 0; i < 300 && !told.length; i++) await new Promise((r2) => setTimeout(r2, 5));
  assert.strictEqual(told.length, 1, 'one message, only after it passed'); assert.match(told[0], /run 2[\s\S]*I checked it myself: A\+\./); assert.strictEqual(sent.length, 2); assert.strictEqual(sent[0].branch, sent[1].branch);
  assert.ok(issue.some((c) => /it was opened and checked, and sent back\. It is B\. 1\) Turn it\./.test(c.body)));
  // sent back twice and going back again: he hears why and what is left, once, and it still ends as an A+
  told.length = sent.length = issue.length = 0; grades.push('B', 'B', 'B', 'B', 'A+');
  await W.start({ kind: 'code', title: 'Door', task: 'fix the server door' }); for (let i = 0; i < 600 && told.length < 2; i++) await new Promise((r2) => setTimeout(r2, 5));
  assert.strictEqual(told.length, 2, told.join('\n---\n')); assert.match(told[0], /done this over twice[\s\S]*Door[\s\S]*Why:\*\* It is flat\.[\s\S]*- Turn it\./); assert.match(told[1], /A\+/); assert.strictEqual(sent.length, 5);
  console.log('lead check: all passed'); process.exit(0);
})().catch((e) => { console.error('FAIL', e); process.exit(1); });
