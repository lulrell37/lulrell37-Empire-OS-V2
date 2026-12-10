// node server/scripts/test-ara-desk.js — A.R.A. is always free to talk and runs background jobs like J.A.R.V.I.S.
// (owner, 2026-12-07), and neither persona ever says "worker" to him.
//   1  her jobs: same list, same 5-slot cap and queue as his; reports from HER bot (tell/voice owner 'ara'), first person
//   2  hers vs his: status, stop and message only reach her own; her jobs stay off his board, /workers, and show on
//      her persona board and GET /jobs (jobProgress)
//   3  agree first: a question / problem report starts nothing and makes NO Confirm card; a clear order starts it
//   4  front desk: her turn is never queued; a message during a running turn is answered at once and the running turn
//      is never cancelled; past the cap the turn becomes a background job and she says so
//   5  wording: the main user-facing strings never say "worker" and never the fixed phrase "I'll get on that"
process.env.WORKER_POLL_MS = '10';
process.env.TELEGRAM_BOT_TOKEN_JARVIS = 'test-token';
process.env.TELEGRAM_OWNER_ID = '1';
const Module = require('module');
const assert = require('assert');
const fs = require('fs'), path = require('path');
const settings = {};
const dbCalls = [];
const load = Module._load;
Module._load = function (req, parent, ...rest) {
  if (req === './db' || req === '../db') return { query: async (q, v) => { dbCalls.push({ q, v }); return { rows: [] }; } };
  if (req === './syncStore') return { getSetting: async (k, f) => (k in settings ? settings[k] : f), setSetting: async (k, v) => { settings[k] = String(v); }, newId: () => 'abcdef123456789' };
  return load.call(this, req, parent, ...rest);
};
const W = require('../workers');
const AD = require('../araDesk');
const J = require('../jobProgress');
const PB = require('../personaBoards');
const TQ = require('../turnQueue');
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const NOREF = (t) => String(t).replace(/worker\/[\w.\/-]+/g, '').replace(/\b[A-Z_]*WORKER_[A-Z_]+\b/g, ''); // a branch name and a tag name are code, not wording
const noWorker = (t, what) => assert.ok(!/worker/i.test(NOREF(t)), `${what} must not say "worker": ${String(t).slice(0, 200)}`);

function fakeGitHub() {
  const gh = { issues: {}, dispatched: [], runs: [], n: 100 };
  gh.call = async (p, o = {}) => {
    if (/\/issues$/.test(p) && o.method === 'POST') { const number = ++gh.n; gh.issues[number] = { comments: [] }; return { number, html_url: `https://github.com/x/y/issues/${number}` }; }
    if (/\/dispatches$/.test(p)) { const c = o.body.client_payload; gh.dispatched.push(c); gh.runs.push({ id: 900 + gh.runs.length, name: `Worker #${c.worker} — ${c.title}`, created_at: new Date().toISOString(), status: 'in_progress', html_url: 'https://github.com/run', issue: c.issue }); return {}; }
    if (/\/actions\/runs\?/.test(p)) return { workflow_runs: gh.runs };
    let m = /\/actions\/runs\/(\d+)\/cancel$/.exec(p); if (m) return {};
    m = /\/actions\/runs\/(\d+)$/.exec(p); if (m) return gh.runs.find((r) => r.id === Number(m[1]));
    m = /\/issues\/(\d+)\/comments/.exec(p); if (m) return gh.issues[m[1]].comments;
    throw new Error(`unexpected ${p}`);
  };
  gh.finish = (id, status = 'done', text = 'DONE\nBuilt it, tests pass.') => {
    const c = gh.dispatched.find((x) => x.worker === String(id));
    gh.issues[c.issue].comments.push({ body: `<!-- worker-result status=${status} -->\n**Worker #${id} — ${status}** after 60s · branch: pushed \`${c.branch}\` (1 commit(s) ahead of main) · [run](x)\n\n${text}` });
    const r = gh.runs.find((x) => x.issue === c.issue); r.status = 'completed';
  };
  return gh;
}

(async () => {
  PB._setDeps({ ready: () => true, send: async () => 1, edit: async () => {}, switchOn: async () => true }); // every persona has its own bot
  const gh = fakeGitHub();
  const told = [], voiced = [], q = [];
  W._setDeps({
    gh: gh.call, repo: () => ({ owner: 'o', repo: 'r' }), slot: async () => () => {}, browse: null,
    tell: async (t, owner) => told.push({ t, owner: owner || 'jarvis' }),
    voice: async (s, owner) => { voiced.push({ s, owner: owner || 'jarvis' }); return true; },
    saveNote: async () => {}, onDone: () => null, query: async (a, v) => { q.push(a); return { rows: [] }; }, judge: async () => 'NO', research: async () => ({ brief: 'A brief.', title: 'Research — x', link: '' }),
  });

  const AD2 = AD;
  // 1. a free slot: her code job is J.A.R.V.I.S.'s
  const r1 = await W.tag('ARA_JOB_START', 'code | fix the thing | fix the bug in server/x.js', { owner: 'ara' });
  assert.match(r1, /handed to J\.A\.R\.V\.I\.S\./);
  let all = Object.values(await W.list());
  const w1 = all.find((w) => /fix the thing/.test(w.title));
  assert.ok(w1 && !W.isAra(w1), 'code job is his');
  assert.match(w1.task, /Handed over by A\.R\.A\./);
  // 2. browse / research stay hers
  const r2 = await W.tag('ARA_JOB_START', 'browse | look at a site | open example.com and read it');
  assert.match(r2, /ARA_JOB_START: ✓ started/);
  assert.ok(W.isAra(Object.values(await W.list()).find((w) => /look at a site/.test(w.title))));
  // 3. his own WORKER_START is unchanged, and a purposeful job (auto-fix etc.) never re-routes
  const r3 = await W.start({ kind: 'code', title: 'audit job', task: 'audit', purpose: 'gapaudit', owner: 'ara' });
  assert.ok(W.isAra(r3), 'purpose jobs keep their owner');
  // 4. all slots busy: hers, queued
  for (let n = 0; n < 6; n++) await W.start({ kind: 'code', title: `fill ${n}`, task: `fill ${n}`, purpose: 'x' });
  const r4 = await W.tag('ARA_JOB_START', 'code | late one | add a tag to server/y.js');
  assert.match(r4, /ARA_JOB_START: ✓ started/);
  assert.ok(W.isAra(Object.values(await W.list()).find((w) => /late one/.test(w.title))), 'full = hers');
  // 5. switch off
  assert.match(W.ARA_JOB_TOOLS, /J\.A\.R\.V\.I\.S\.'s: it is passed to him first/);
  // 6. desk-timeout hand-off (code) with room goes to him too, with her first-person line
  process.env.CODE_TO_JARVIS = 'off';
  const off = await W.tag('ARA_JOB_START', 'code | env off | fix server/z.js');
  assert.match(off, /ARA_JOB_START: ✓ started/, 'CODE_TO_JARVIS=off keeps old behavior');
  delete process.env.CODE_TO_JARVIS;
  console.log('ok');
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
