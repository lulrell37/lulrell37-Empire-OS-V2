// node server/scripts/test-ara-desk.js — A.R.A. is always free to talk and runs background jobs like J.A.R.V.I.S.
// (owner, 2026-12-07), and neither persona ever says "worker" to him.
//   1  her jobs: same list, her own 8 slots and line, apart from his (2026-12-30); reports from HER bot (tell/voice owner 'ara'), first person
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
    saveNote: async () => {}, onDone: () => null, query: async (a, v) => { q.push(a); return { rows: [] }; }, judge: async (sys, user) => ({ 'go fix it': 'YES', 'is it possible to build a weather panel?': 'POSSIBLE', 'go fix the thing': 'YES', 'go research x': 'YES' })[(user.match(/Mr\. Burrus's message:\n([\s\S]*?)\n\nOne word/) || [])[1]] || 'NO', /* his go, judged by meaning (faked model) */ research: async () => ({ brief: 'A brief.', title: 'Research — x', link: '' }),
  });

  // ── 1 + 2: each their own eight, owners, reports from her bot ──
  const r1 = await W.tag('ARA_JOB_START', 'code | group chat fix | fix the group chat thing, @claude');
  assert.match(r1, /^ARA_JOB_START: ✓ started as #\d+ — slot 1 of 8/); noWorker(r1, 'start receipt');
  for (let i = 1; i <= 9; i++) await W.tag('WORKER_START', `code | his job ${i} | do ${i}`); // his ninth waits; hers never do
  await W.tag('ARA_JOB_START', 'code | hers two | two');
  await W.tag('ARA_JOB_START', 'code | hers three | three');
  await sleep(60);
  const all = Object.values(W._list());
  assert.strictEqual(all.filter((w) => w.status === 'running').length, 11, 'his eight and her three: neither takes the other\'s place');
  assert.strictEqual(all.filter((w) => w.status === 'queued').length, 1, 'only his own ninth waits');
  assert.strictEqual(all.filter((w) => w.owner === 'ara').length, 3);
  assert.strictEqual(all.filter((w) => w.owner !== 'ara').length, 9);
  assert.deepStrictEqual(all.filter((w) => w.owner === 'ara').map((w) => w.slot), [1, 2, 3], 'her own numbers');
  const aStatus = await W.tag('ARA_JOB_STATUS', '');
  assert.match(aStatus, /group chat fix/); const own = aStatus.split('\n\n[THE JOB RECORD')[0]; assert.doesNotMatch(own, /his job/); noWorker(own, 'her status');
  assert.match(aStatus, /J\.A\.R\.V\.I\.S\.'s, code\) "his job/, 'and how far his are, labelled his (owner, 2026-12-22)');
  assert.match(aStatus, /3 of 8 running, 0 waiting \(your own 8; J\.A\.R\.V\.I\.S\. has a separate 8\)/);
  const jStatus = await W.tag('WORKER_STATUS', '');
  assert.match(jStatus, /his job 1/); assert.doesNotMatch(jStatus, /group chat fix/); noWorker(jStatus, 'his status');
  // she can't reach his, he keeps his
  const hisSlot = 8; // his number 8: she has no 8 running
  assert.match(await W.tag('ARA_JOB_STOP', String(hisSlot)), /nothing of mine matches/);
  assert.match(await W.tag('ARA_JOB_MESSAGE', `${hisSlot} | hello`), /nothing of mine is running in slot/);
  const mineSlot = Object.values(W._list()).find((w) => w.owner === 'ara' && w.status === 'running').slot;
  assert.match(await W.tag('ARA_JOB_MESSAGE', 'no bar'), /give the slot and the message/);
  // boards: hers is on her persona board and GET /jobs, not on his
  assert.doesNotMatch(W._boardText(), /group chat fix/, 'her jobs stay off J.A.R.V.I.S.\'s board');
  assert.ok(!(await W.forApp()).some((x) => /group chat fix/.test(x.title)), 'and off /workers');
  const jobs = Object.values(J._jobs()).filter((j) => j.persona === 'ara' && j.kind === 'background');
  assert.ok(jobs.some((j) => /group chat fix/.test(j.title) && j.status === 'running'), 'mirrored as her persona job');
  assert.ok((await J.forApp()).some((x) => x.persona === 'ara' && /group chat fix/.test(x.title)), 'GET /jobs lists it');
  const board = PB.textFor('ara');
  assert.match(board, /group chat fix/, 'on her own board'); noWorker(board, 'her board');
  // finish: report from HER bot, in her voice, first person
  gh.finish(1);
  await sleep(120);
  const rep = told.find((x) => /group chat fix/.test(x.t));
  assert.ok(rep && rep.owner === 'ara', 'her report goes out on her bot');
  assert.match(rep.t, /^✅ I've finished — "group chat fix"/); noWorker(rep.t, 'her report');
  assert.ok(voiced.some((v) => v.owner === 'ara' && /I've finished group chat fix/.test(v.s)), 'and is voiced in her voice');
  assert.ok(!(await J.forApp()).some((x) => /group chat fix/.test(x.title) && x.status === 'running'), 'mirror closed');
  gh.finish(2);
  await sleep(120);
  const hisRep = told.find((x) => /his job 1/.test(x.t));
  assert.ok(hisRep && hisRep.owner === 'jarvis', 'his reports still go out on his bot');
  noWorker(hisRep.t, 'his report'); assert.match(hisRep.t, /Say "push" and I'll ship it/);
  // her stop works on hers
  const hers2 = Object.values(W._list()).find((w) => w.owner === 'ara' && w.status === 'running');
  assert.match(await W.tag('ARA_JOB_STOP', String(hers2.slot)), /stopping|taken out/);

  // ── 3: agree first, no cards ──
  const g1 = await W.startGate('code | x | y', { asked: "why does the brief keep coming in late?", depth: 0, owner: 'ara' });
  assert.strictEqual(g1.run, false); assert.ok(!g1.confirm, 'A.R.A. has no Confirm cards'); noWorker(g1.text, 'not-a-go receipt');
  assert.ok(!q.some((x) => /INSERT INTO tg_pending/.test(x)), 'no tg_pending row for her');
  const g2 = await W.startGate('code | x | y', { asked: 'go fix it', depth: 0, owner: 'ara' });
  assert.strictEqual(g2.run, true, 'a clear order starts it');
  const g3 = await W.startGate('code | x | y', { asked: 'is it possible to build a weather panel?', depth: 0, owner: 'ara' });
  assert.strictEqual(g3.run, false); noWorker(g3.text, 'possibility receipt');
  // J.A.R.V.I.S. still gets his card
  const g4 = await W.startGate('code | x | y', { asked: 'the brief keeps failing', depth: 0 });
  assert.ok(g4.confirm && /^Start: /.test(g4.confirm.label)); noWorker(g4.confirm.label + g4.confirm.detail, 'Start card'); noWorker(g4.text, 'his not-a-go receipt');

  // ── 4: front desk ──
  process.env.TURN_QUEUE = 'on';
  TQ._reset();
  const order = [];
  const slow = TQ.serialize('ara', async () => { order.push('a1'); await sleep(60); order.push('a2'); });
  const fast = TQ.serialize('ara', async () => { order.push('b'); });
  await Promise.all([slow, fast]);
  assert.deepStrictEqual(order, ['a1', 'a2', 'b'], 'the group chat (and every other path through the queue) is still one turn at a time');
  const o2 = [];
  const s1 = TQ.serialize('stephanie', async () => { o2.push('1'); await sleep(40); o2.push('2'); });
  const s2 = TQ.serialize('stephanie', async () => { o2.push('3'); });
  await Promise.all([s1, s2]);
  assert.deepStrictEqual(o2, ['1', '2', '3'], 'other personas still one at a time');

  const TG = require('../routes/telegram');
  const seen = [];
  let release;
  const gate = new Promise((r) => { release = r; });
  TG._setTurnFn(async (id, text, deliver, opts) => {
    seen.push({ text, front: opts.frontDesk || null });
    if (/long/.test(text)) { await gate; return { text: 'long answer', spoken: 'long answer' }; }
    return { text: `quick: ${text}`, spoken: 'quick' };
  });
  const longP = TG._araAwareTurn('ara', 'long research please', async () => {}, { inGroupChat: false, voice: false, query: async () => ({ rows: [] }) });
  await sleep(20);
  assert.ok(AD.current() && /long research/.test(AD.current().what), 'the running turn is tracked');
  const quick = await TG._araAwareTurn('ara', 'hey what time is it', async () => {}, { inGroupChat: false, voice: false, query: async () => ({ rows: [] }) });
  assert.strictEqual(quick.text, 'quick: hey what time is it', 'answered at once while the long turn runs');
  assert.ok(seen[1].front && /long research/.test(seen[1].front.what), 'the quick reply knows what she is on');
  assert.match(AD.frontDeskBlock(seen[1].front), /do NOT stop it, redo it/); noWorker(AD.frontDeskBlock(seen[1].front), 'front desk block');
  release();
  const longRes = await longP;
  assert.strictEqual(longRes.text, 'long answer', 'the running turn was never cancelled');
  assert.strictEqual(AD.current(), null, 'free again');
  // The moment it's real work he hears she's on it; the same turn carries on and its answer comes when ready. No time limit.
  let db = '[]'; AD._setDeps({ store: { get: async () => db, set: async (v) => { db = v; } } });
  let release2; const gate2 = new Promise((r) => { release2 = r; });
  TG._setTurnFn(async (id, text, deliver, o) => { if (/market/.test(text)) { o.onDoing(); await gate2; return { text: `market done${AD.takeNotes(AD.current() ? AD.current().id : 0).map((n) => ` + ${n}`).join('')}`, spoken: 'x' }; } return { text: 'hi', front: o.frontDesk }; });
  const before = Object.keys(W._list()).length, lateOut = [], late = async (r) => { lateOut.push(r); };
  const t0 = Date.now(), up = await TG._araAwareTurn('ara', 'go and research the whole market for me', async () => {}, { inGroupChat: false, voice: false, late });
  assert.ok(up.passed && Date.now() - t0 < 500 && /on it|working on it|doing it|in motion/i.test(up.text), 'he is answered at once: ' + up.text); noWorker(up.text, 'on-it line');
  for (let k = 0; k < 40; k++) noWorker(AD.onIt(), 'on-it line');
  await AD._saved(); assert.match(db, /whole market/, 'saved, so a restart cannot lose it');
  assert.strictEqual(Object.keys(W._list()).length, before, 'no second job for the same request');
  const hi = await TG._araAwareTurn('ara', 'hey', async () => {}, { inGroupChat: false, voice: false, late });
  assert.ok(hi.text === 'hi' && /whole market/.test(AD.frontDeskBlock(hi.front)), 'she is free, and knows what she is on');
  assert.match(AD.note(`${up.passed} | x`, 'only gold though'), /✓ it's in/, 'what he adds reaches it');
  assert.strictEqual(lateOut.length, 0);
  release2(); await sleep(10); await AD._saved();
  assert.deepStrictEqual(lateOut.map((r) => r.text), ['market done + only gold though'], 'the answer goes out when ready');
  assert.ok(AD.current() === null && db === '[]', 'free again, nothing left over');
  assert.match(AD.note('1 | x', 'y'), /NOT passed on/, 'a finished one is never said to have taken a change');
  TG._setTurnFn(async (id, text, deliver, o) => { o.onDoing(); await sleep(20); throw new Error('brain down'); });
  await TG._araAwareTurn('ara', 'go and do it', async () => {}, { inGroupChat: false, voice: false, late });
  await sleep(50);
  assert.match(lateOut[1].text, /couldn't finish.*brain down/, 'a failure says what stopped it');
  TG._setTurnFn(async (id, text, deliver, o) => { o.onDoing(); await sleep(5); return { text: 'Stopped.', stopped: true }; });
  await TG._araAwareTurn('ara', 'go', async () => {}, { inGroupChat: false, voice: false, late }); await sleep(30);
  assert.strictEqual(lateOut.length, 2, 'stopped: nothing more comes out of it');
  // quick things she answers herself; work goes
  for (const [n, r, w] of [[['READ_CALENDAR'], 1, false], [['TOOLS'], 3, false], [['SAVE_NOTE'], 1, false], [['SEARCH_WEB'], 1, false], [['RELAY_TO'], 1, true], [['BROWSE'], 1, true], [['SEARCH_WEB', 'SEARCH_WEB'], 1, true], [['READ_NOTE'], 2, true]]) assert.strictEqual(AD.needsDoing(n, r), w, n.join());
  // a restart: picked up once, with his own words; too old or failing = he is told
  const ran = [], toldCut = [], mk = (x) => JSON.stringify([{ id: 4, boot: 'old', text: 'find me a hotel', at: Date.now() - 6e4, ...x }]);
  AD._setDeps({ store: { get: async () => db, set: async (v) => { db = v; } }, tell: async (k, t) => { toldCut.push(t); } });
  db = mk(); await AD.recover({ run: async (t) => { ran.push(t); } }); await AD.recover({ run: async (t) => { ran.push(t); } });
  assert.ok(ran.length === 1 && require('../ownerWords').own(ran[0]) === 'find me a hotel', 'picked up once, still his order');
  db = mk({ at: Date.now() - 9 * 3600e3 }); await AD.recover({ run: async () => { throw new Error('no'); } }); assert.match(toldCut[0], /find me a hotel.*6 hours/);
  AD._setDeps(null);
  // group chat: she is still queued one at a time
  const og = [];
  TG._setTurnFn(async (id, text) => { og.push(`${text}1`); await sleep(40); og.push(`${text}2`); return { text: 'ok' }; });
  await Promise.all([TG._araAwareTurn('ara', 'g1', async () => {}, { inGroupChat: true, voice: false }), TG._araAwareTurn('ara', 'g2', async () => {}, { inGroupChat: true, voice: false })]);
  assert.deepStrictEqual(og, ['g11', 'g12', 'g21', 'g22'], 'group chat keeps the queue');
  // ARA_FRONT_DESK=off: back to one at a time everywhere
  process.env.ARA_FRONT_DESK = 'off';
  const oo = [];
  TG._setTurnFn(async (id, text) => { oo.push(`${text}1`); await sleep(40); oo.push(`${text}2`); return { text: 'ok' }; });
  await Promise.all([TG._araAwareTurn('ara', 'x', async () => {}, { inGroupChat: false, voice: false }), TG._araAwareTurn('ara', 'y', async () => {}, { inGroupChat: false, voice: false })]);
  assert.deepStrictEqual(oo, ['x1', 'x2', 'y1', 'y2'], 'ARA_FRONT_DESK=off queues her again');
  delete process.env.ARA_FRONT_DESK;
  // a hung turn can't make every later message a front-desk reply forever
  const idStale = AD.begin('hung', Date.now() - AD.STALE_MS - 1000);
  assert.strictEqual(AD.current(), null, 'a turn running for over 30 minutes is treated as hung');
  AD.end(idStale);
  const jh = await require('../jarvisEngine').handToWorker('go fix the thing', '');
  noWorker(jh, 'his desk hand-off line');


  // ── what-can-go-wrong checks ──
  // a bot-sent turn can never start her job; neither can a hand-off from a teammate (depth > 0)
  const gb = await W.startGate('code | x | y', { asked: '[SENT ON YOUR OWN — a follow-up you promised him] go do it', depth: 0, owner: 'ara' });
  assert.strictEqual(gb.run, false, 'a bot-sent turn is not his go');
  const gd = await W.startGate('code | x | y', { asked: 'go fix it', depth: 1, owner: 'ara' });
  assert.strictEqual(gd.run, false, 'a relayed turn is not his go');
  // each has their own numbers: "stop number N" reaches only the caller's own job in that slot
  await W.tag('ARA_JOB_START', 'code | slot probe | probe');
  await sleep(40);
  const probe = Object.values(W._list()).find((w) => w.title === 'slot probe');
  if (probe && probe.status === 'running') { // the same number on his side is his own job, never hers
    const his = Object.values(W._list()).find((w) => w.owner !== 'ara' && w.status === 'running' && w.slot === probe.slot);
    assert.match(await W.tag('WORKER_STOP', String(probe.slot)), his ? new RegExp(`#${his.id} stopping`) : /nothing of yours matches/); await sleep(20);
    assert.strictEqual(Object.values(W._list()).find((w) => w.id === probe.id).status, 'running', 'hers is untouched');
  }
  // cancel on her board's job stops the real job (never a board line left behind a job still running)
  const live = Object.values(W._list()).find((w) => w.owner === 'ara' && w.status === 'running');
  if (live) {
    const jid = live.jobId; assert.ok(jid, 'mirrored');
    J.cancel(jid, 'owner');
    await sleep(60);
    assert.ok(['stopped', 'queued'].includes(W._list()[live.id].status) || W._list()[live.id].status !== 'running', 'cancelling her board job stops the real job');
  }
  // "ship all" from her ships only her own finished branches
  const Wl = W._list();
  Wl.s1 = { id: 's1', kind: 'code', title: 'mine done', status: 'done', branch: 'worker/s1-a', pushed: 'pushed', createdAt: 1, owner: 'ara' };
  Wl.s2 = { id: 's2', kind: 'code', title: 'his done', status: 'done', branch: 'worker/s2-b', pushed: 'pushed', createdAt: 2 };
  assert.ok(W._resolveShip('all', 'ara').pick.every((x) => W._list()[x.id].owner === 'ara') && W._resolveShip('all', 'ara').pick.some((x) => x.id === 's1'), 'her "all" is her own');
  assert.ok(['s1', 's2'].every((id) => W._resolveShip('all', '').pick.some((x) => x.id === id)), 'his "all" is everything finished, as before');
  assert.deepStrictEqual(W._resolveShip('s2', 'ara').pick.map((x) => x.id), ['s2'], 'a named one is still reachable');
  // the empty-claim check: "I'm on it" with no tag is NOT covered by an unrelated recent job; "still working in the background" is
  const CC = require('../claimCheck');
  assert.ok(!CC.covered({ kind: 'write', said: "I'm on it." }, CC.receiptsOf({ workerRecent: true })), 'a bare "I\'m on it" with no tag stays an empty claim');
  assert.ok(CC.covered({ kind: 'write', said: "I'm still working on that in the background." }, CC.receiptsOf({ workerRecent: true })));
  assert.ok(!CC.covered({ kind: 'write', said: "I'm still working on that in the background." }, CC.receiptsOf({ workerRecent: false })));

  // ── 5: wording ──
  const sample = { id: '9', slot: 2, title: 'Fix thing', kind: 'code', createdAt: 1, startedAt: 1, endedAt: 60001, status: 'done', pushed: 'pushed', branch: 'worker/9-x', issueUrl: 'https://i/1', result: 'DONE\nIt works.' };
  for (const [status, partial] of [['done', false], ['failed', false], ['needs_you', false], ['done', true]]) {
    const w = { ...sample, status, partial, result: `${status === 'done' ? 'DONE' : 'FAILED'}\nSomething happened.` };
    noWorker(W.spokenReport(w), `spoken ${status}${partial ? ' partly' : ''}`);
  }
  for (const [status, partial] of [['done', false], ['failed', false], ['needs_you', false], ['done', true]]) {
    for (const owner of ['', 'ara']) {
      const n0 = told.length, v0 = voiced.length;
      await W._report({ ...sample, status, partial, ...(owner ? { owner } : {}), result: `${status === 'done' ? 'DONE' : 'FAILED'}\nSomething happened.` });
      await sleep(30);
      const out = [...voiced.slice(v0).map((x) => x.s), ...told.slice(n0).map((x) => x.t)];
      assert.ok(out.length >= 2, 'voice then text');
      for (const t of out) noWorker(t, `report ${status}${partial ? ' partly' : ''}`);
    }
  }
  const line = W._boardText();
  noWorker(line, 'board');
  noWorker(await W.statusText(), 'status text'); noWorker(await W.statusText('ara'), 'her status text');
  noWorker(await W.tag('WORKER_STOP', '77'), 'stop receipt'); noWorker(await W.tag('WORKER_MESSAGE', '77 | x'), 'message receipt');
  noWorker(W._spokenNote('🔧 Conflict fixed and shipped.\n\nClashed: round 1.\nHow: I merged main into the branch.'), 'ship note');
  noWorker(W.stripRunHeader('**Worker #12 — done** (run 1 of up to 3) after 60s · branch: x\n\nDONE\nok'), 'report body header');
  assert.strictEqual(W.stripRunHeader('**Worker #12 — done** after 60s\n\nDONE\nok'), 'DONE\nok');
  // the prompts that tell them how to describe this work: first person, never "worker", never the canned line
  assert.match(W.FIRST_PERSON, /first person/); assert.match(W.ARA_JOB_TOOLS, /ARA_JOB_START/); assert.match(W.WORKER_TOOLS, /Never say "worker"/);
  const brief = fs.readFileSync(path.join(__dirname, '../jarvisEngine.js'), 'utf8');
  assert.match(brief, /Never say "worker"/);
  // never a fixed canned confirmation: his own sample phrase is not hard-coded anywhere in the server
  const bad = [];
  for (const f of fs.readdirSync(path.join(__dirname, '..')).filter((x) => x.endsWith('.js')).concat(fs.readdirSync(path.join(__dirname, '../routes')).map((x) => 'routes/' + x))) {
    const src = fs.readFileSync(path.join(__dirname, '..', f), 'utf8');
    if (/i['’]ll get on (that|it)/i.test(src)) bad.push(f);
  }
  assert.deepStrictEqual(bad, [], `the canned phrase must not be a fixed string anywhere: ${bad}`);
  // and the confirmation lines vary
  const lines = new Set();
  for (let i = 0; i < 40; i++) { lines.add(AD.onIt()); }
  assert.ok(lines.size >= 2, 'her still-on-it line is varied');
  await W.start({ kind: 'research', title: 'the whole market', task: 'research the whole market', owner: 'ara' });
  await sleep(150);
  for (const x of told) noWorker(x.t, 'every report sent in this run');
  for (const x of voiced) noWorker(x.s, 'every voiced line sent in this run');
  assert.ok(told.some((x) => /^📋/.test(x.t) && x.owner === 'ara'), 'her research job reports as a plain brief from her bot');
  console.log('ara desk: all checks passed');
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
