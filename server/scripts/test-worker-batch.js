// node server/scripts/test-worker-batch.js — one job in parts ([WORKER_BATCH], owner 2026-12-13: "lets do both",
// the cap to 8 AND splitting big jobs): parsing, parts under the shared cap and line, one heading on the board, one
// Stop-all button plus each part's own, status lines, ONE combined report when the last part ends (none when he
// stopped it all), ship by batch id, and one go / one Start card for the whole batch. All stubbed.
process.env.WORKER_POLL_MS = '10';
process.env.TELEGRAM_BOT_TOKEN_JARVIS = 'test-token';
process.env.TELEGRAM_OWNER_ID = '1';
const Module = require('module');
const assert = require('assert');
const settings = { switch_worker_auto_rerun: 'off' }; // a failed part reports instead of rerunning (reruns: test-worker-rerun.js)
const load = Module._load;
Module._load = function (req, parent, ...rest) {
  if (req === './db') return { query: async () => ({ rows: [] }) };
  if (req === './syncStore') return { getSetting: async (k, f) => (k in settings ? settings[k] : f), setSetting: async (k, v) => { settings[k] = String(v); }, newId: () => 'card00000000abc' };
  return load.call(this, req, parent, ...rest);
};
const W = require('../workers');
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

function fakeGitHub() {
  const gh = { issues: {}, dispatched: [], runs: [], cancelled: [], n: 100 };
  gh.call = async (p, o = {}) => {
    if (/\/issues$/.test(p) && o.method === 'POST') { const number = ++gh.n; gh.issues[number] = { body: o.body.body, title: o.body.title, comments: [] }; return { number, html_url: `https://github.com/x/y/issues/${number}` }; }
    if (/\/dispatches$/.test(p)) {
      const c = o.body.client_payload; gh.dispatched.push(c);
      gh.runs.push({ id: 900 + gh.runs.length, name: `Worker #${c.worker} — ${c.title}`, created_at: new Date().toISOString(), status: 'in_progress', html_url: 'https://github.com/run', issue: c.issue });
      return {};
    }
    if (/\/actions\/runs\?/.test(p)) return { workflow_runs: gh.runs };
    let m = /\/actions\/runs\/(\d+)\/cancel$/.exec(p);
    if (m) { gh.cancelled.push(Number(m[1])); return {}; }
    m = /\/actions\/runs\/(\d+)$/.exec(p);
    if (m) return gh.runs.find((r) => r.id === Number(m[1]));
    m = /\/issues\/(\d+)\/comments/.exec(p);
    if (m) return gh.issues[m[1]].comments;
    throw new Error(`unexpected ${p}`);
  };
  gh.finish = (worker, status = 'done', text = 'DONE\nBuilt it, tests pass.') => {
    const c = gh.dispatched.find((x) => x.worker === String(worker));
    gh.issues[c.issue].comments.push({ body: `<!-- worker-result status=${status} -->\n**Worker #${worker} — ${status}** after 60s · branch: pushed \`${c.branch}\` (1 commit(s) ahead of main) · [run](x)\n\n${text}` });
    const r = gh.runs.find((x) => x.issue === c.issue); r.status = 'completed'; r.conclusion = status === 'done' ? 'success' : 'failure';
  };
  return gh;
}
const NOREF = (t) => t.replace(/worker\/[\w.\/-]+/g, '');

(async () => {
  const log = console.log; console.log = () => {};
  // ── parsing ──
  const B = W.parseBatchArg('Rebuild the website | Plain HTML, keep his colours, tests for each page | PART: Home page — rebuild index.html; keep the "a | b" menu | PART 2: Contact page — the form posts to /api/form | PART: About page\nnew copy from his note');
  assert.strictEqual(B.title, 'Rebuild the website');
  assert.match(B.shared, /keep his colours/);
  assert.deepStrictEqual(B.parts.map((p) => p.title), ['Home page', 'Contact page', 'About page']);
  assert.match(B.parts[0].task, /"a \| b" menu/, 'a pipe inside a part task stays in it');
  assert.match(B.parts[2].task, /new copy from his note/);
  assert.throws(() => W.parseBatchArg('Just one | shared | PART: only — one part'), /at least 2 parts/);
  assert.throws(() => W.parseBatchArg('Too many | x | ' + Array.from({ length: 9 }, (_, i) => `PART: p${i} — t${i}`).join(' | ')), /at most 8 parts/);
  assert.throws(() => W.parseBatchArg('No parts here | just a task'), /no PART/);

  // ── parts share the cap of 8 and the line with ordinary jobs ──
  const gh = fakeGitHub();
  const told = [];
  W._setDeps({ gh: gh.call, repo: () => ({ owner: 'o', repo: 'r' }), slot: async () => () => {}, browse: null, tell: async (t) => told.push(t), saveNote: async () => ({ link: 'https://drive/x' }), onDone: () => null });
  for (let i = 1; i <= 6; i++) await W.tag('WORKER_START', `code | solo ${i} | do solo job ${i}`);
  const r = await W.tag('WORKER_BATCH', 'Rebuild the website | Plain HTML, keep his colours | PART: Home page — rebuild index.html | PART: Contact page — the form | PART: About page — new copy');
  assert.match(r, /^WORKER_BATCH: ✓ started "Rebuild the website" as one job in 3 parts at once — 2 running now, 1 waiting/);
  assert.match(r, /never call them workers/, 'the receipt reminds J.A.R.V.I.S. to talk first person');
  const bid = /Batch (b[a-z0-9]+)/.exec(r)[1];
  await sleep(60);
  let parts = W.batchParts(bid);
  assert.strictEqual(parts.length, 3);
  assert.deepStrictEqual(parts.map((p) => p.status), ['running', 'running', 'queued'], 'the cap of 8 holds: the third part waits');
  assert.ok(parts.every((p) => p.kind === 'code' && p.batchTitle === 'Rebuild the website' && p.parts === 3));
  // every part has its own issue, branch and the shared brief + its own task
  const issues = parts.filter((p) => p.issue).map((p) => gh.issues[p.issue]);
  assert.strictEqual(issues.length, 2);
  assert.match(issues[0].body, /you are part 1 of 3 of "Rebuild the website"/); assert.match(issues[0].body, /SHARED BRIEF[\s\S]*keep his colours/); assert.match(issues[0].body, /YOUR PART: Home page\nrebuild index.html/);
  assert.notStrictEqual(parts[0].branch, parts[1].branch, 'each part on its own branch');

  // board: one heading, part lines, a Stop-all button and each part's own button
  const board = W.boardText();
  const btns = W.boardButtons();
  assert.match(board, /🧩 Rebuild the website · 3 parts at once, 0 done/); assert.match(board, /part 1\/3: Home page/);
  assert.ok(btns.some((b) => b.data === `bx:b:${bid}` && /Stop all parts: Rebuild the website/.test(b.text)), 'one Stop-all button');
  assert.ok(btns.some((b) => b.data === `bx:w:${parts[0].id}` && /part 1: Home page/.test(b.text)), 'each part keeps its own button');
  // status says which part of which job each is
  const st = await W.statusText();
  assert.match(st, new RegExp(`part 2 of 3 of the job "Rebuild the website", batch ${bid}`));

  // ── ONE combined report when the last part ends ──
  for (let i = 1; i <= 6; i++) gh.finish(i);
  await sleep(120);
  const soloReports = told.length;
  assert.strictEqual(soloReports, 6, 'the ordinary jobs report as before');
  parts = W.batchParts(bid);
  gh.finish(parts[0].id);
  await sleep(80);
  assert.strictEqual(told.length, soloReports, 'no report while other parts still run');
  parts = W.batchParts(bid);
  assert.strictEqual(parts[2].status, 'running', 'the waiting part started once a slot freed');
  gh.finish(parts[1].id, 'failed', 'FAILED\nThe contact form test would not pass.');
  gh.finish(parts[2].id);
  await sleep(120);
  assert.strictEqual(told.length, soloReports + 1, 'exactly one report for the whole job');
  const rep = told[told.length - 1];
  assert.match(rep, /^⚠️ "Rebuild the website": 2 of 3 parts finished/);
  assert.match(rep, /✅ Part 1: Home page/); assert.match(rep, /❌ Part 2: Contact page/); assert.match(rep, /✅ Part 3: About page/);
  assert.match(rep, /contact form test would not pass/);
  assert.match(rep, /Say "push" and I'll ship the 2 finished parts together/);
  assert.doesNotMatch(NOREF(rep), /\bworker/i, 'first person, never "worker"');
  // a restart doesn't send it twice
  await W.recover().catch(() => {}); await sleep(40);
  assert.strictEqual(told.length, soloReports + 1);

  // ship by batch id picks every finished part
  const pick = W._resolveShip(bid).pick;
  assert.deepStrictEqual(pick.map((p) => p.part).sort(), [1, 3], 'ship all finished parts by the batch id');

  // all done -> ✅ all N parts
  const r2 = await W.tag('WORKER_BATCH', 'Two desks | same rules | PART: Gold desk — a | PART: Bitcoin desk — b');
  const bid2 = /Batch (b[a-z0-9]+)/.exec(r2)[1];
  await sleep(60);
  for (const p of W.batchParts(bid2)) gh.finish(p.id);
  await sleep(120);
  assert.match(told[told.length - 1], /^✅ I've finished "Two desks": all 2 parts/);
  assert.match(told[told.length - 1], /Say "push" and I'll ship all 2 parts together/);

  // ── stop: the batch id stops every part, no report; a part's own id stops only it ──
  const before = told.length;
  const r3 = await W.tag('WORKER_BATCH', 'Three screens | x | PART: A — a | PART: B — b | PART: C — c');
  const bid3 = /Batch (b[a-z0-9]+)/.exec(r3)[1];
  await sleep(60);
  const one = W.batchParts(bid3)[0];
  assert.match(await W.tag('WORKER_STOP', one.id), /stopping/);
  await sleep(60);
  assert.strictEqual(W.batchParts(bid3)[0].status, 'stopped');
  assert.ok(W.batchParts(bid3).slice(1).every((p) => p.status === 'running'), 'only that part stopped');
  // the board button asks once, then stops the rest
  const ask = await W.boardTap(`bx:b:${bid3}`);
  assert.match(ask.ask.text, /Stop all 2 parts of "Three screens" still going\? Nothing else stops/);
  const done = await W.boardTap(`by:b:${bid3}`);
  assert.match(done.edit, /Stopping all 2 parts of "Three screens"/);
  await sleep(80);
  assert.ok(W.batchParts(bid3).every((p) => p.status === 'stopped'));
  assert.strictEqual(told.length, before, 'he stopped it all: no report');
  // [WORKER_STOP: <batch id>]
  const r4 = await W.tag('WORKER_BATCH', 'Two more | x | PART: A — a | PART: B — b');
  const bid4 = /Batch (b[a-z0-9]+)/.exec(r4)[1];
  await sleep(40);
  assert.match(await W.tag('WORKER_STOP', bid4), /"Two more": all 2 parts still going are stopping/);
  await sleep(80);
  assert.ok(W.batchParts(bid4).every((p) => p.status === 'stopped'));

  // a malformed batch starts nothing
  assert.match(await W.tag('WORKER_BATCH', 'Only one | x | PART: a — b'), /NOT STARTED — a batch needs at least 2 parts/);

  // ── the go gate: one go / one Start card for the whole batch ──
  const cards = [];
  W._setDeps({ gh: gh.call, repo: () => ({ owner: 'o', repo: 'r' }), slot: async () => () => {}, browse: null, tell: async (t) => told.push(t), saveNote: async () => ({}), onDone: () => null,
    query: async (sql, args) => { if (/INSERT INTO tg_pending/.test(sql)) cards.push(args); return { rows: [] }; },
    judge: async (sys, user) => (/Mr\. Burrus's message:\ngo ahead\n/.test(user) ? 'YES' : 'NO'),
    getSetting: async (k, f) => (k in settings ? settings[k] : f), setSetting: async (k, v) => { settings[k] = String(v); } });
  const ARG = 'Split the city | same look rules | PART: Streets — roads | PART: Estates — houses';
  let g = await W.startGate(ARG, { asked: 'the city is too slow', depth: 0, batch: true });
  assert.strictEqual(g.run, false); assert.strictEqual(cards.length, 1, 'one card for the whole batch');
  assert.match(g.text, /^WORKER_BATCH: NOT STARTED/);
  assert.match(cards[0][3], /Start: Split the city \(2 parts at once\)\?/);
  assert.match(cards[0][4], /Part 1: Streets\nPart 2: Estates/);
  assert.deepStrictEqual(JSON.parse(cards[0][5]), { arg: ARG, batch: true });
  g = await W.startGate(ARG, { asked: 'go ahead', depth: 0, batch: true });
  assert.strictEqual(g.run, true, 'his go starts every part');
  g = await W.startGate(ARG, { asked: 'how is the city doing?', depth: 0, batch: true });
  assert.strictEqual(g.run, true, 'remembered: no second card for the same batch');
  assert.strictEqual(cards.length, 1);
  assert.match((await W.startGate('Bad | x | PART: one — only', { asked: 'go ahead', depth: 0, batch: true })).text, /NOT STARTED — a batch needs at least 2 parts/);
  // a relay is never his go
  assert.strictEqual((await W.startGate('Other job | x | PART: a — 1 | PART: b — 2', { asked: 'go ahead', depth: 1, batch: true })).run, false);

  // tool lines + wiring
  assert.match(W.WORKER_TOOLS, /\[WORKER_BATCH: short title \| what every part shares/);
  assert.match(W.ARA_JOB_TOOLS, /\[ARA_JOB_BATCH: short title/);
  const fs = require('fs');
  assert.ok(/'WORKER_BATCH'/.test(fs.readFileSync(require.resolve('../personaRuntime'), 'utf8')));
  assert.ok(/pl\.batch/.test(fs.readFileSync(require.resolve('../personaTools'), 'utf8')), 'the Start card runs a batch');
  assert.ok(require('../araDesk').NAMES.has('ARA_JOB_BATCH'));
  console.log = log;
  console.log('test-worker-batch: ok');
  process.exit(0);
})().catch((e) => { console.log = console.info; console.error(e); process.exit(1); });
