// J.A.R.V.I.S.'s workers (owner's idea, 2026-11-22): he stays at the front desk
// and hands each task to a worker of its own, so he is free to talk 100% of the time.
//
//   code    — its own Claude Code on its own GitHub Actions runner
//             (.github/workflows/worker.yml), NOT on the server: the server opens
//             an issue holding the task (label `worker`), fires repository_dispatch
//             `worker-run`, and polls the issue for the job's report. The job works
//             on branch worker/<id> cut from main and pushes only that branch.
//             (Running them on the 2 GB server froze it, 2026-11-22.)
//   browse  — a browser task on the server, on its own browser profile
//             (worker-<id>); one at a time, behind the memory gate
//             (claudeSub.cliSlot 'heavy'), since each Chrome is ~400 MB.
//
// HARD CAP: 8 running at once for J.A.R.V.I.S. and another 8 for A.R.A. (owner, 2026-12-30), whatever WORKERS_MAX says (owner, 2026-12-13: "lets do both",
// raising it from 5 for code jobs on GitHub's runners; was 3, "3 and 3 only", then 5 on 2026-11-28);
// browse jobs stay one at a time on the server (BROWSE_MAX, cliSlot 'heavy'); the rest wait in line.
// He sees each by its slot ("2 of 8"), never the internal id, which only counts up (a "#16" read as 16 running).
// NOT BUILT YET: big multi-part jobs splitting into parallel parts ([WORKER_BATCH]); only the cap was raised so far.
// Browse workers share every browser's logins (browserAgent's shared cookie jar);
// one stuck on information gets it from A.R.A. (his email and notes, araFinds.js)
// first; only what nobody can supply reaches him, from J.A.R.V.I.S. (it's his work). Every result goes straight to Mr.
// Burrus on J.A.R.V.I.S.'s bot (logged in his chat history, so J.A.R.V.I.S. knows
// it) — no engine turn, so J.A.R.V.I.S. is never busy checking a worker when he
// wants to talk. The issue holds the task and the full report: the proof it ran.
// State: app_settings.workers (+ workers_seq); a restart picks code workers back
// up where they are (the runner keeps going) and re-runs a cut-off browse once.
// WORKERS=off stops it. Tags: [WORKER_START: code|browse | title | task | note
// title], [WORKER_STATUS], [WORKER_STOP: id].
// The same progress goes to Telegram as one live board message on J.A.R.V.I.S.'s
// bot ("Telegram board" below; WORKER_TG_BOARD=off stops it); each worker's plan
// gives a real percent ("Progress" below). node server/scripts/test-workers.js.
const { getSetting, setSetting } = require('./syncStore');
const U = require('./unfinished'); // reading and wording a job that says itself it isn't finished

const KEY = 'workers';
const HARD_CAP = 8; // each: "Both of them need to have their own workers" (owner, 2026-12-30). His eight and her eight, never waiting on each other
const MAX = () => Math.min(HARD_CAP, Math.max(1, Number(process.env.WORKERS_MAX) || HARD_CAP));
const BROWSE_MAX = 1; // Chrome on the 2 GB server: one at a time
const POLL_MS = () => Number(process.env.WORKER_POLL_MS) || 60e3;
const NO_RUN_MS = 6 * 60e3; // dispatched but GitHub never started it
const CODE_TIMEOUT_MS = () => (Number(process.env.WORKER_CODE_MIN) || 210) * 60e3; // per run; the job's own limit is 200
// Big jobs run as several runs on the same branch (CONTINUE or the time limit): up to this many.
const MAX_LEGS = () => Math.max(1, Math.min(12, Number(process.env.WORKER_MAX_RUNS) || 6)); // no hard limits on a big job (owner, 2026-12-12): 6 runs of ~2 h 45 min, WORKER_MAX_RUNS up to 12
// Reruns after a failure (server/workerRerun.js) add runs on top: a CONTINUE still gets its own budget.
const legCap = (w) => MAX_LEGS() + ((w && w.rerunLegs) || 0);
const KEEP_MS = 24 * 3600e3; // finished ones stay listed a day
const enabled = () => String(process.env.WORKERS || '').toLowerCase() !== 'off';

let list = null; // id -> worker
const ctrls = new Map(); // id -> AbortController
let deps = null; // swapped in by the test

// ── Failures are always logged, with the cause ───────────────────────────────
// Owner's rule, 2026-11-22: nothing dies silently. Every failure prints
// "workers failed: #id title: reason" (the sentinel watches "<name> failed") and is
// appended to app_settings.worker_failures (last 50), which survives a restart
// where the in-memory server log doesn't.
const FAIL_KEY = 'worker_failures';
const FAIL_KEEP = 50;
let failLog = Promise.resolve();
function logFailure(w, reason) {
  const why = String(reason || '').trim() || 'no reason recorded';
  console.error(`workers failed: #${w.id} ${w.title}: ${why.slice(0, 500)}`);
  const entry = { at: new Date().toISOString(), id: w.id, title: w.title, kind: w.kind, reason: why.slice(0, 1000) };
  failLog = failLog.then(async () => {
    let rows;
    try { rows = JSON.parse(await getSetting(FAIL_KEY, '[]')); } catch { rows = []; }
    if (!Array.isArray(rows)) rows = [];
    await setSetting(FAIL_KEY, JSON.stringify([...rows, entry].slice(-FAIL_KEEP)));
  }).catch((e) => console.error('workers failed: saving the failure log:', e.message));
  return failLog;
}

// A Drive/Docs file link must never be opened in a browser worker: Drive files are
// read with the Drive tags.
const DRIVE_LINK = /https?:\/\/(?:drive|docs)\.google\.com\/\S*/i;
const DRIVE_REFUSAL = 'a browse job must not open a Google Drive / Docs file link (drive.google.com, docs.google.com): Drive files are read with the Drive tags ([READ_FILE_ID], [READ_NOTE], [SEARCH_DRIVE]), not a browser';

function d() {
  return deps || {
    gh: (p, o) => require('./buildAgent').gh(p, o),
    repo: () => require('./buildAgent').REPO,
    slot: (o) => require('./claudeSub').cliSlot({ pool: 'heavy', ...o }),
    browse: (persona, name, task, opts) => require('./browserAgent').browseRun(persona, name, task, opts),
    find: (q, o) => require('./araFinds').findForJob(q, o),
    research: (topic, persona) => require('./personaRuntime').deepResearchNow(topic, persona),
    tell: async (text, owner = 'jarvis', opts) => {
      const tg = require('./telegram');
      // A.R.A.'s own jobs report from HER bot; everything else from J.A.R.V.I.S.'s (hers if he has none).
      const ready = (x) => !!(tg.botFor(x) && tg.botFor(x).isConfigured());
      const id = [owner, ...(owner === 'ara' ? ['jarvis'] : ['ara'])].find(ready) || 'ara';
      const bot = tg.botFor(id);
      if (!bot || !bot.isConfigured() || !tg.OWNER_ID) throw new Error('no Telegram bot to send it on');
      await bot.sendMessage(tg.OWNER_ID, id === owner || owner === 'ara' ? text : `${require('./jobProgress').personaName(owner)}:\n${text}`, { ...(opts && opts.spoken ? { spoken: opts.spoken } : {}), ...(opts && opts.voice ? { voice: true } : {}), ...(opts && opts.alert ? { alert: true } : {}) });
    },
    voice: async (spoken, owner = 'jarvis') => {
      const tg = require('./telegram');
      const who = owner === 'ara' ? 'ara' : 'jarvis';
      const bot = tg.botFor(who);
      if (!bot || !bot.isConfigured() || !tg.OWNER_ID) return false; // no bot for that persona: the text path decides where it goes
      const { ogg, error } = await require('./personaVoice').voiceNote(who, spoken);
      if (!ogg) throw new Error(error || 'no audio');
      await bot.sendVoice(tg.OWNER_ID, ogg);
      return true;
    },
    onDone: (w) => (w.purpose === 'autofix' ? require('./autoFix').finish(w) : w.purpose === 'feature' ? require('./featureRequests').finish(w) : w.purpose === 'review' ? require('./nightlyReview').finish(w) : w.purpose === 'gapaudit' ? require('./gapAudit').finish(w) : w.purpose === 'claimfix' ? require('./claimCheck').finish(w) : w.purpose === 'annoyance' ? require('./annoyanceReview').finish(w) : w.purpose === 'fixverify' ? require('./fixVerify').finish(w) : null),
    saveNote: (title, body) => require('./google').saveDriveNote(title, body),
    board: tgBoardDeps(),
    boardGapMs: BOARD_GAP_MS,
  };
}

async function load() {
  if (list) return list;
  try { list = JSON.parse(await getSetting(KEY, '{}')) || {}; loadError = ''; } catch (e) { list = {}; loadError = e.message; }
  only = await Promise.resolve().then(() => lead_().read()).then((s) => (s && s.only) || null).catch(() => null); // a restart never forgets "only this one"
  return list;
}
let only = null; // his list's numbers he said to work on and nothing else (theLead.js); null = everything
let loadError = ''; // jobRecord: an unreadable list must never read as "nothing ran"
let saving = Promise.resolve();
function save() {
  const now = Date.now();
  for (const [id, w] of Object.entries(list)) if (w.endedAt && !beingGraded(w) && now - w.endedAt > (w.heldBack && ['needs_you', 'failed'].includes(w.status) ? 7 : 1) * KEEP_MS) delete list[id]; // his hold kept it back: "redo my orders" still finds it days later
  const snap = JSON.stringify(list);
  saving = saving.then(() => setSetting(KEY, snap)).catch((e) => console.error('workers failed: saving state:', e.message));
  return saving;
}

let seq = 0;
let seqLoad = null;
// Parallel starts (three [WORKER_START] tags in one reply run under Promise.all) must each get
// their own id: the counter is loaded once and bumped with no await in between.
async function nextId() {
  if (!seq) { seqLoad = seqLoad || getSetting('workers_seq', 0).then((v) => Number(v) || 0); const base = await seqLoad; seqLoad = null; seq = Math.max(seq, base); }
  seq = Math.max(seq, ...Object.keys(list).map(Number).filter(Number.isFinite)) + 1;
  const id = String(seq);
  await setSetting('workers_seq', id);
  return id;
}
const running = () => Object.values(list).filter((w) => w.status === 'running');
// His jobs first, in the order he gave them (theLead.js `prio`), then what J.A.R.V.I.S. started by himself (rebuild plan, 2026-12-23:
// "your jobs always go first. His own jobs only run when nothing of yours is waiting, and pause when you ask for something").
const SELF = new Set(['review', 'gapaudit', 'claimfix', 'annoyance', 'autofix', 'fixverify']);
const selfMade = (w) => SELF.has(w.purpose);
const prioOf = (w) => (w.prio == null ? (w.purpose ? 0 : Infinity) : w.prio); // what his push needs (rebase, integration) never waits behind the list
const queued = () => Object.values(list).filter((w) => w.status === 'queued')
  .sort((a, b) => selfMade(a) - selfMade(b) || (prioOf(a) === prioOf(b) ? 0 : prioOf(a) - prioOf(b)) || a.createdAt - b.createdAt);


// [WORKER_START: kind | title | task | note]. The task is free text and often holds pipes of its own
// (tables, "a | b" options, quoted tags), and the old `split('|')` kept only the third piece, so a
// task was cut off at its first "|" (workers #283, #285, #286 each reported a task that stopped partway).
// Now: the kind (if given) and title are the first fields; everything after them is the task. Only a
// browse worker has a fourth field (the Drive note title), taken only when it is short, one line and
// the last piece, so a pipe inside a browse task isn't mistaken for it.
const ISSUE_BODY_MAX = 65000;
const KINDS = /^(code|browse|research)$/i;
function parseStartArg(arg) {
  const s = String(arg || '').trim();
  const parts = s.split('|');
  let kind = 'code';
  if (parts.length > 1 && KINDS.test(parts[0].trim())) kind = parts.shift().trim().toLowerCase();
  let title = '', task = '', note = '';
  if (parts.length === 1) { task = parts[0].trim(); title = task.slice(0, 60); }
  else {
    title = parts.shift().trim();
    if (kind === 'browse' && parts.length >= 2) {
      const last = parts[parts.length - 1].trim();
      if (last && last.length <= 80 && !/[\n\r]/.test(last)) { note = last; parts.pop(); }
    }
    task = parts.join('|').trim();
    if (!task) { task = title; title = title.slice(0, 60); }
  }
  return { kind, title, task, note };
}

// A job that only needs information (no code change) is research, not a build: it goes to S.A.G.E.'s
// deep research and comes back as a plain brief. Conservative: any sign of code work keeps it a code worker.
const CODE_WORK = /\b(fix|bug|implement|refactor|patch|commit|branch|pull request|PR|deploy|redeploy|endpoint|server\/|src\/|scripts\/|\.js\b|\.py\b|\.html\b|\.css\b|test(?:s|ing)?\b|build (?:a|an|the|me)\b|add (?:a|an|the) (?:tag|tool|feature|button|switch|route|function)|write (?:a |the )?(?:code|script|function|module|test)|code (?:change|worker)|repo(?:sitory)?|github|npm|wire (?:in|up)|website|landing page|app (?:screen|feature)|server|worker|persona|telegram|bot|cron|crash(?:es|ing)?|broken|error|failing|fails|jumps? around|prompt|tag|switch|desk|loop|memory|voice)\b/i;
const RESEARCH_WORK = /\b(research|investigate|look into|find out|compare|analy[sz]e (?:the )?(?:market|niche|competition|options)|market research|competitor|what (?:is|are) the best|how (?:do|does) .{0,40}(?:work|make money|earn)|report on|study|survey of|due diligence)\b/i;
function researchOnly(title, task) {
  const t = `${title || ''}\n${task || ''}`;
  return RESEARCH_WORK.test(t) && !CODE_WORK.test(t);
}
let decidedChain = Promise.resolve();
// Corrections to a job that is finished but not in main yet ("fix the map on #489"): the new one has to start from that work.
function buildsOn(task, title) {
  const t = `${title || ''}\n${task}`, out = [];
  for (const m of t.matchAll(/#(\d{2,5})\b/g)) { const w = list[m[1]]; if (w && w.branch && (w.status === 'done' || w.partial) && !w.shipped && !out.includes(w)) out.push(w); }
  if (!out.length || /git merge origin\//.test(t)) return '';
  return `\n\nBUILD ON THE FINISHED WORK: ${out.map((w) => `job #${w.id} ("${w.title}") is on branch ${w.branch}`).join('; ')}. If that branch is not in main yet, your first step is: ${out.map((w) => `git fetch origin ${w.branch} && git merge origin/${w.branch}`).join(' && ')} (keep all of its work, then make these changes on top).`;
}
async function start({ kind = 'code', title, task, note = '', purpose = '', branch = '', owner = '', said = '', askedBy = '', lead = 0 }) {
  // Who he asked, on EVERY path that starts something inside a hand-off (2026-12-22: orderedWork started #523 for A.R.A. without her name, so its report went to J.A.R.V.I.S.'s chat and she never told him).
  if (!askedBy && !purpose && owner !== 'ara') askedBy = require('./jobProgress').boss();
  if (askedBy === 'jarvis') askedBy = '';
  if (!enabled()) throw new Error('background jobs are switched off (WORKERS=off)');
  kind = /^b/i.test(kind) ? 'browse' : /^res/i.test(kind) ? 'research' : 'code';
  if (!String(task || '').trim()) throw new Error('a job needs its task');
  if (kind === 'code' && !purpose && !branch && researchOnly(title, task)) kind = 'research';
  if (kind === 'browse' && DRIVE_LINK.test(String(task))) {
    logFailure({ id: '-', title: String(title || task).slice(0, 80), kind }, `refused: ${DRIVE_REFUSAL}`);
    throw new Error(`refused: ${DRIVE_REFUSAL}`);
  }
  // A task J.A.R.V.I.S. writes carries what he already decided on the topic (owner, 2026-12-07).
  // Automated workers (reviews, audits, fixes: purpose set) keep their own fixed tasks.
  // (Chained, so several starts in a row still queue in the order they were called.)
  if (!purpose) {
    const t0 = task;
    const mine = decidedChain.then(() => require('./decidedSoFar').attach(t0, `${title || ''}\n${String(t0).slice(0, 1500)}`, { persona: 'jarvis' }).catch(() => t0));
    decidedChain = mine.catch(() => {});
    task = await mine;
  }
  // A GitHub issue body holds 65,536 characters; a longer task would be refused or cut, so say so up front.
  if (kind === 'code' && (require('./fixVerify').withWrongCheck(task).length + (photosIn(task).length ? PHOTO_HOW(photosIn(task)).length : 0) + JOB_FILES_HOW.length) > ISSUE_BODY_MAX) throw new Error(`the task is too long for a job's issue (${require('./fixVerify').withWrongCheck(task).length} characters, limit ${ISSUE_BODY_MAX}): save the long part as a Drive note and put its link in the task`);
  await load();
  if (kind === 'code' && !purpose && !branch) task = `${task}${buildsOn(task, title)}`;
  const id = await nextId();
  list[id] = { id, kind, purpose, title: String(title || task).slice(0, 80), task: kind === 'code' ? require('./fixVerify').withWrongCheck(task) + JOB_FILES_HOW + (photosIn(task).length ? PHOTO_HOW(photosIn(task)) : '') : String(task), note: String(note || ''), status: 'queued', createdAt: Date.now(), step: 0, progress: 'Waiting for a free slot', attempts: 0, ...(said && kind === 'code' ? { said } : {}), ...(branch ? { branch } : {}), ...(owner === 'ara' ? { owner: 'ara' } : askedBy ? { askedBy } : {}), ...(lead ? { lead } : {}) };
  await save();
  { const on = (deps && !deps.lead) ? null : await lead_().started(list[id]); if (on) { list[id].lead = on.n; list[id].prio = on.prio; await save(); } } // on his one list, with its place in line
  boardKick(); if (askedBy) mirror(list[id]); // waiting in line shows on the asker's board too
  pump();
  if (kind === 'code' && !purpose && said) require('./jobLessons').learn({ text: said, title: title || task, area: require('./jobLessons').areaOf(list[id]), from: 'what he said about it' }).catch(() => {});
  return list[id];
}

// A research-only task: S.A.G.E.'s deep research (cited, ~12 searches), saved as a Drive note, and the
// report to him is that brief, not a build report. No branch, commit or issue is ever made for it.
async function runResearch(w, signal) {
  update(w, { progress: 'S.A.G.E. is researching it', step: 1 });
  const task = String(w.task || '').replace(/\n*\[HIS EXACT WORDS[\s\S]*$/, '') + (['grade', 'check'].includes(w.rerunKind) && w.rerunReason ? `\n\nThis is a second go. ${w.rerunReason}` : '');
  const aborted = new Promise((_, rej) => signal && signal.addEventListener('abort', () => rej(new Error('stopped')), { once: true }));
  const { brief, title, link } = await Promise.race([d().research(task, 'sage'), aborted]);
  return { status: 'done', result: String(brief || ''), note: { title, link: link || '' } };
}

// The 9 PM report (server/jarvisNightly.js): a job waiting in line that he pushes off waits until `at` (the morning);
// one he keeps is let go at once. A hold never drops the job, it only keeps it from starting before then.
function armHold(w) {
  const ms = Math.max(0, (w.holdUntil || 0) - Date.now());
  const t = setTimeout(() => pump(), Math.min(ms, 2 ** 31 - 1) + 50); if (t.unref) t.unref();
}
async function holdJob(id, at) {
  await load();
  const w = list[String(id)];
  if (!w || w.status !== 'queued') return false;
  update(w, { holdUntil: at || null });
  if (at) armHold(w); else pump();
  return true;
}
// "He works on that specifically, and then nothing else until I tell him to keep going" (owner, 2026-12-30). What is running and isn't
// it saves its work and goes back in line, where it waits. Never held back: A.R.A.'s own jobs, and what a push of his needs.
const may = (w) => !only || isAra(w) || ['rebase', 'integration'].includes(w.purpose) || (!!w.lead && only.includes(w.lead));
function allow(nums) { only = nums || null; }
async function workOnly(nums, { pause = true } = {}) {
  await load(); allow(nums);
  const saving = [], left = [];
  if (only && pause) for (const w of running().filter((x) => !may(x) && !x.holdAsk)) {
    if (w.kind === 'browse') { left.push(w); continue; } // can't be saved halfway: it finishes
    saving.push(w);
    if (w.kind === 'research') { update(w, { holdAsk: Date.now(), holdAuto: true }); const c = ctrls.get(w.id); if (c) c.abort(); } else await askHold(w, { auto: true });
  }
  pump();
  return { saving, left };
}
// Next in line that may start, his line and hers apart: each under HARD_CAP (8), and browse only while no other browse runs.
function pump() { if (list) { pumpFor(false); pumpFor(true); } }
function pumpFor(hers) {
  for (;;) {
    const run = running().filter((w) => isAra(w) === hers);
    const browsing = running().filter((w) => w.kind === 'browse').length; // the server's one Chrome is the only thing they share
    if (run.length >= MAX()) {
      // Every place taken and one of his is waiting: the newest job J.A.R.V.I.S. started by himself is saved and makes room.
      const his = queued().find((w) => isAra(w) === hers && may(w) && !selfMade(w) && (!w.rerunAt || w.rerunAt <= Date.now()) && (!w.holdUntil || w.holdUntil <= Date.now()) && (w.kind !== 'browse' || browsing < BROWSE_MAX));
      const mineToo = his && !run.some((w) => w.holdAsk) && run.filter((w) => selfMade(w) && w.kind === 'code').sort((a, b) => b.startedAt - a.startedAt)[0];
      if (mineToo) askHold(mineToo, { auto: true }).catch((e) => console.error(`workers failed: making room for his job: ${e.message}`));
      return;
    }
    const next = queued().find((w) => isAra(w) === hers && may(w) && (!w.rerunAt || w.rerunAt <= Date.now()) && (!w.holdUntil || w.holdUntil <= Date.now()) && (w.kind !== 'browse' || browsing < BROWSE_MAX));
    if (!next) return;
    launch(next);
  }
}

// ── On hold (rebuild plan number 12): saved first, picked back up later ─────────────────────────────────────────────────────────────
// A running code job is told to commit and write down what is left (it ends with CONTINUE, which worker.yml already understands). If it
// doesn't within HOLD_WAIT the run is cancelled, and worker.yml's last step still commits and pushes what was there. What is said about it
// comes from the push itself: not confirmed = he is told it isn't confirmed. Status 'held' keeps no place and is never dropped from the list.
const lead_ = () => (deps && deps.lead) || require('./theLead');
const HOLD_WAIT_MS = () => Number(process.env.WORKER_HOLD_WAIT_MS) || 10 * 60e3;
const HOLD_GIVE_UP_MS = () => HOLD_WAIT_MS() + (Number(process.env.WORKER_HOLD_GRACE_MS) || 8 * 60e3);
const HOLD_SAY = 'PUT ON HOLD. Stop the work now, at the first clean point: commit everything you have on this branch, even half-finished, and end this run. The FIRST line of your report is CONTINUE, then exactly what is done and what is left, so it can be picked back up later. Start nothing new.';
async function askHold(w, { auto = false } = {}) {
  update(w, { holdAsk: Date.now(), holdAuto: auto, progress: 'Saving its work so it can be put on hold' });
  await (deps && deps.say ? deps.say(w.id, HOLD_SAY) : require('./workerTools').sendToWorker(w.id, HOLD_SAY)).catch((e) => console.error(`workers failed: asking #${w.id} to save its work: ${e.message}`));
}
// { ok, held, text }: held = it is on hold now; ok without held = it is saving first and the list hears when it is.
async function hold(id) {
  await load();
  const w = list[String(id)];
  if (!w) return { ok: false, text: 'its job is no longer in the job list, nothing changed.' };
  if (w.status === 'held') return { ok: true, held: true, text: 'already on hold.' };
  // Its run is over: it isn't run again just because of a hold (a browser job would act twice). Only a send-back waits for his word.
  if (beingGraded(w)) { update(w, { holdAfter: true }); return { ok: true, held: false, text: 'its run already ended and it is being graded. If it has to be done over, that waits until he says pick it back up; if it is an A+, he gets it.' }; }
  if (['queued', 'unfinished'].includes(w.status)) { update(w, { status: 'held', endedAt: null, left: w.left || '', saved: true, progress: 'On hold' }); pump(); return { ok: true, held: true, text: 'on hold.' }; }
  if (w.status !== 'running') return { ok: false, text: `its job already ended (${w.status}), nothing to hold.` };
  if (w.kind === 'browse') return { ok: false, text: 'NOT on hold: a browser job can\'t be saved halfway. It either finishes or is stopped; ask him which.' };
  if (w.kind === 'research') { update(w, { holdAsk: Date.now() }); const c = ctrls.get(w.id); if (c) c.abort(); return { ok: true, held: true, text: 'on hold. Research can\'t be saved halfway, so it starts over when he picks it back up.' }; }
  if (w.holdAsk && !w.holdAuto) return { ok: true, held: false, text: 'already saving its work; it goes on hold when that is done.' };
  await askHold(w);
  return { ok: true, held: false, text: `saving its work first, up to about ${Math.round(HOLD_GIVE_UP_MS() / 60e3)} minutes. It is NOT on hold yet: he hears it here when it is.` };
}
async function resume(id) {
  await load();
  const w = list[String(id)];
  if (w && w.kind === 'code') await require('./workerTools').unsend(w.id, HOLD_SAY).catch((e) => console.error(`workers failed: taking back the hold on #${w.id}: ${e.message}`));
  if (w && w.status === 'running' && w.holdAsk) { update(w, { holdAsk: null, holdAuto: null, progress: 'Carrying on' }); return { ok: true }; } // picked back up before it was saved: if it already stopped for it, its next run carries on by itself
  if (w && beingGraded(w) && w.holdAfter) { update(w, { holdAfter: null }); return { ok: true }; }
  if (!w || w.status !== 'held') return { ok: false, text: w ? `its job is not on hold (${w.status})` : 'its job is no longer in the job list' };
  if (w.kind === 'code' && w.issue) await queueRerun(w, { kind: 'resume', at: Date.now(), reason: w.left || '' });
  else update(w, { status: 'queued', attempts: 0, progress: 'Waiting for a free slot' }); // attempts counts restarts in the middle of one go
  pump();
  return { ok: true };
}
async function nowHeld(w, out) {
  const auto = w.holdAuto, saved = out.saved !== false;
  update(w, { status: 'held', holdAsk: null, holdAuto: null, holdAfter: null, saved, left: String(out.left || '').slice(0, 2000), branch: out.branch || w.branch, pushed: out.pushed || w.pushed || '', progress: 'On hold', slot: null });
  if (auto) { await resume(w.id); return; } // it only made room: back in line behind his
  await lead_().held(w);
  await tellFor(w, `⏸ On hold: "${w.title}". ${saved ? `Its work is saved.${w.left ? ` Left to do: ${oneLine(w.left, 500).replace(/([^.!?…])$/, '$1.')}` : ''}` : "It stopped, but I couldn't confirm its last changes were saved."} Say pick it back up when you want it.`)
    .catch((e) => { console.error(`workers failed: saying #${w.id} is on hold: ${e.message}`); require('./loud').tellAra(`hold:${w.id}`, `"${w.title}" is on hold.${saved ? '' : ' Its last changes may not be saved.'}`); });
}
// His new order, for the ones still waiting.
async function setPrio(map) { await load(); for (const [id, prio] of Object.entries(map || {})) if (list[id]) list[id].prio = prio; await save(); pump(); }

function update(w, patch) { Object.assign(w, patch, { updatedAt: Date.now() }); save(); boardKick(); mirror(w); }

// ── A.R.A.'s jobs (owner, 2026-12-07) ────────────────────────────────────────
// A job A.R.A. starts is the same machinery as J.A.R.V.I.S.'s (one list, but 8 places and a line of her own)
// with owner 'ara'. It is mirrored into jobProgress as a persona job, so it shows on HER board
// (personaBoards.js) and on GET /jobs, and stays off J.A.R.V.I.S.'s board and /workers.
const ownerOf = (w) => (w && w.owner === 'ara' ? 'ara' : 'jarvis');
const isAra = (w) => ownerOf(w) === 'ara';
// Handed to J.A.R.V.I.S. by another persona, A.R.A. or anyone (owner, 2026-12-22): its board line, questions, files and report are in THAT persona's chat, never his.
const herJob = (w) => !!w && !!w.askedBy && w.askedBy !== 'jarvis' && ownerOf(w) !== 'ara';
const onHis = (w) => !isAra(w) && !herJob(w);
function mirror(w) {
  const hers = herJob(w), who = hers ? w.askedBy : 'ara';
  if (!isAra(w) && !hers) return;
  try {
    const J = require('./jobProgress');
    if (!J.enabled()) return;
    const live = w.jobId ? J._jobs()[w.jobId] : null;
    const names = w.plan && w.plan.length ? w.plan.map((x) => x.name) : w.status === 'queued' ? ['Waiting its turn'] : ['Starting', 'Working on it', 'Wrapping up'];
    const doneCount = w.plan && w.plan.length ? w.plan.filter((x) => x.done).length : (w.status === 'running' ? 1 : 0);
    if (w.status === 'running' || (hers && w.status === 'queued')) {
      if (!live || live.status !== 'running') {
        w.jobId = J.start(who, hers ? `J.A.R.V.I.S.: ${w.title}` : w.title, names, null, { kind: 'background', noEnter: true, ...(hers ? { via: 'jarvis', root: who } : {}) });
        // "cancel" on her board's job stops the real job too (never a board line left behind a job still running).
        if (w.jobId) J.onCancel(w.jobId, () => { (hers ? stopById(w.id) : stop(w.id, 'ara')).catch(() => {}); });
      }
      else J.plan(w.jobId, names, doneCount);
      if (w.jobId && w.progress) J.note(w.jobId, w.progress);
    } else if (w.jobId && live && live.status === 'running') {
      if (['unfinished', 'queued'].includes(w.status) || beingGraded(w)) J.note(w.jobId, w.progress); // still being looked at: it goes back in line or to him next
      else if (w.status === 'done') J.done(w.jobId, 'finished');
      else if (['stopped', 'held'].includes(w.status)) J.cancel(w.jobId, 'owner');
      else J.fail(w.jobId, `${w.partial ? 'NOT ready. ' : ''}${toldOf(w) || w.progress || w.status}`.slice(0, 200));
    }
  } catch (e) { console.error(`workers failed: mirroring #${w.id} to ${who}'s board: ${e.message}`); }
}

// ── Progress ─────────────────────────────────────────────────────────────────
// Owner's ask, 2026-11-22: a real percentage, not a timer. A worker writes its own
// plan (code: PLAN_FILE on its runner, mirrored into an issue comment, steps ticked as it finishes them; browse:
// the browser brain's "plan" + "planStep"), and percent = steps done / steps,
// held at 95 until the run really ends, 100 only on success. A failed or stopped
// one keeps its last number. No plan yet → percent null ("planning").
const PLAN_FILE = '.worker-plan.md';
const MAX_PLAN = 20;

// "1. [x] Read the code" / "- [ ] Run the tests" → [{ name, done }], or null.
function parsePlan(text) {
  const steps = [];
  for (const l of String(text || '').split('\n')) {
    const m = l.match(/^\s*(?:\d+[.)]|[-*])\s*\[([ xX✓✔]?)\]\s*(.+?)\s*$/);
    if (m && steps.length < MAX_PLAN) steps.push({ name: m[2].replace(/^~~|~~$/g, '').slice(0, 80), done: m[1].trim() !== '' });
  }
  return steps.length ? steps : null;
}

function percentOf(plan, status) {
  if (status === 'done') return 100;
  if (!plan || !plan.length) return null;
  return Math.min(95, Math.round((100 * plan.filter((s) => s.done).length) / plan.length));
}

// The patch for a new plan: percent, the step it's on now (first unticked).
function planPatch(w, plan) {
  if (!plan) return {};
  const cur = plan.find((s) => !s.done);
  return { plan, percent: percentOf(plan, w.status), current: cur ? cur.name : plan[plan.length - 1].name };
}

// A code worker runs on a GitHub runner, so its plan reaches the server as an issue
// comment marked <!-- worker-plan --> (worker.yml mirrors PLAN_FILE into it every
// 15 s); the newest one wins. Read in the same poll as the result comment.
function readPlanComment(w, comments) {
  const c = [...(comments || [])].reverse().find((x) => /<!-- worker-plan/.test((x && x.body) || ''));
  if (!c) return;
  const plan = parsePlan(String(c.body).replace(/<!--[^>]*-->/g, ''));
  if (plan && JSON.stringify(plan) !== JSON.stringify(w.plan)) update(w, planPatch(w, plan));
}

const BAR = (p) => { const n = Math.max(0, Math.min(10, Math.round((p || 0) / 10))); return '▓'.repeat(n) + '░'.repeat(10 - n); };
// "▓▓▓▓▓░░░░░ 50% · Run the tests", "planning", or "step 4" for a browse run with no plan.
function progressLabel(w) {
  if (w.percent != null) return `${BAR(w.percent)} ${w.percent}%${w.status === 'running' && w.current ? ` · ${w.current}` : ''}`;
  if (w.kind === 'browse' && w.step) return `step ${w.step}`;
  return 'planning';
}

async function launch(w) {
  const ctrl = new AbortController();
  ctrls.set(w.id, ctrl);
  const resuming = w.kind === 'code' && w.issue; // a restart: the runner kept going, just watch it again
  // Which of the 8 slots it holds: what he sees ("2 of 8"), not its running count.
  const taken = new Set(running().filter((x) => x.id !== w.id && isAra(x) === isAra(w)).map((x) => x.slot));
  w.slot = Array.from({ length: HARD_CAP }, (_, i) => i + 1).find((n) => !taken.has(n)) || 1;
  update(w, { status: 'running', startedAt: w.startedAt && resuming ? w.startedAt : Date.now(), attempts: (w.attempts || 0) + (resuming ? 0 : 1), progress: resuming ? 'Watching it again after a server restart' : 'Starting' });
  if (w.rerunAt && await rerunSwitchedOff(w)) { ctrls.delete(w.id); pump(); return; } // checked while it holds its slot, so the cap stays true
  if (w.rerunAt) update(w, { rerunAt: null }); // the wait is over
  let out;
  let release = () => {};
  try {
    if (w.kind === 'browse') {
      update(w, { progress: 'Waiting for room on the server' });
      release = await d().slot({ signal: ctrl.signal });
      update(w, { progress: 'Starting' });
      out = await runBrowse(w, ctrl.signal);
    } else if (w.kind === 'research') out = await runResearch(w, ctrl.signal);
    else out = await runCode(w, ctrl.signal);
  } catch (e) {
    out = { status: ctrl.signal.aborted ? 'stopped' : 'failed', result: e.message };
  }
  release();
  ctrls.delete(w.id);
  require('./workerTools').revoke(w.id).catch(() => {}); // its tool token ends with it
  if (w.holdAsk && out.status === 'stopped' && w.kind === 'research') out = { status: 'held', left: 'all of it: research starts over' };
  if (out.status === 'held') { await nowHeld(w, out); pump(); return; }
  if (w.holdAsk) update(w, { holdAsk: null, holdAuto: null, ...(!w.holdAuto && out.status !== 'stopped' ? { holdAfter: true } : {}) }); // his hold still counts: if it has to run again, that waits for his word. It finished (or he stopped it) before it could be put on hold
  if (w.kind === 'code') out = codeStatus(out, w.purpose);
  // One that says itself it isn't finished goes through the same check as finished work (report → checkedBack / gradedBack); only where
  // there is no check for it (a usage limit, his stop, jobs with their own rounds or report) is it run again or handed over right here.
  const look = out.status === 'unfinished' && !ctrl.signal.aborted && canLook(w, out);
  if (w.kind === 'code' && !look && await autoRerun(w, out, ctrl.signal.aborted)) { pump(); return; }
  const grading = out.status === 'done' && !ctrl.signal.aborted && (canCheck(w) || canGrade(w)); // not finished in anybody's eyes until it is an A+
  const held = ((out.status === 'unfinished' && !look) || (out.status === 'failed' && w.kind === 'code' && !ctrl.signal.aborted)) && await keptBack(w, out.result);
  if (out.status === 'unfinished' && !look) out = { ...out, status: 'needs_you' };
  if (out.status === 'failed') logFailure(w, out.result); // every failed worker, whichever way it failed
  update(w, { rerunAt: null, status: out.status, result: String(out.result || '').slice(0, 20000), branch: out.branch || w.branch, pushed: out.pushed || '', ...(out.note ? { noteTitle: out.note.title, noteLink: out.note.link } : {}), endedAt: Date.now(), partial: !!out.partial, noVerdict: !!out.noVerdict, openFix: null, openHim: null, heldBack: held, grading, gradeAt: null, gradeMisses: 0, ...(out.status === 'done' ? { openRuns: 0 } : {}), progress: grading ? 'Its run ended: being graded first' : out.status === 'done' ? 'Finished' : look ? 'Not finished: checking what is left' : out.partial ? 'NOT ready: not finished' : out.status === 'needs_you' ? 'Needs Mr. Burrus' : out.status === 'stopped' ? 'Stopped' : 'Failed', ...(out.status === 'done' ? { percent: grading ? 95 : 100, current: '' } : {}) });
  report(w);
  if (out.status === 'stopped') lead_().landed(w);
  pump();
}

// ── A failed code job reruns itself (server/workerRerun.js; spoken switch worker_auto_rerun, default on) ──
// Owner, 2026-12-09: "If it fails, it needs to rerun until it's fixed and ready." The job goes back in line
// as queued (so it takes a slot like any job, 8 cap) with rerunAt set; the next run is dispatched on the same
// branch and issue with the failure reason on the issue, so every earlier report is in its prompt.
const rerunTimers = new Map();
function armRerun(w) {
  clearTimeout(rerunTimers.get(w.id));
  const ms = Math.max(0, (w.rerunAt || 0) - Date.now());
  const t = setTimeout(() => { rerunTimers.delete(w.id); pump(); }, Math.min(ms, 2 ** 31 - 1) + 50);
  if (t.unref) t.unref();
  rerunTimers.set(w.id, t);
}
// He switched auto rerun off while this one waited: it ends as the failure it was, with its report, instead of running again.
async function rerunSwitchedOff(w) {
  if (w.kind !== 'code' || !w.rerunAt || w.rerunKind === 'resume' || (['grade', 'check'].includes(w.rerunKind) && !w.openWas)) return false; // that one finished; it is only being made better
  if (await mayRedo(w)) return false;
  if (w.openWas) { // it was going back unfinished: it comes to him as that, NOT ready, with the hold named
    update(w, { ...w.openWas, openWas: null, rerunAt: null, status: 'needs_you', partial: true, heldBack: true, endedAt: Date.now(), progress: 'NOT ready: not finished' });
    report(w);
    return true;
  }
  update(w, { rerunAt: null, heldBack: !w.purpose, status: 'failed', endedAt: Date.now(), progress: 'Failed', result: w.rerunReason || 'its last run failed' });
  report(w);
  return true;
}
const fmtAt = (t) => new Date(t).toLocaleString('en-US', { timeZone: 'America/New_York', weekday: 'short', hour: 'numeric', minute: '2-digit' }) + ' ET';
// from: the status it was sent back in. He stopped it or put it on hold while the note was being posted = his word stands, nothing is queued.
async function queueRerun(w, dec, { adopted = false, from = '' } = {}) {
  if (from && w.status !== from) return;
  const R = require('./workerRerun');
  const reasons = [...(w.failReasons || [])];
  if (dec.kind === 'failure') reasons.push(dec.reason);
  const failStreak = dec.kind === 'failure' ? (w.failStreak || 0) + 1 : (w.failStreak || 0);
  const withIssue = !!w.issue;
  const leg = (w.leg || 1) + 1;
  if (withIssue) {
    const repo = d().repo();
    await d().gh(`/repos/${repo.owner}/${repo.repo}/issues/${w.issue}/comments`, { method: 'POST', body: { body: R.issueNote(w, dec, w.leg || 1) } })
      .catch((e) => console.error(`workers failed: auto rerun: note on #${w.id}'s issue: ${e.message}`));
  }
  if (from && w.status !== from) return;
  update(w, {
    status: 'queued', openWas: (w.partial || (w.openFix || []).length) && w.result ? { result: w.result, noVerdict: !!w.noVerdict, openFix: w.openFix || null, openHim: w.openHim || null } : null, heldBack: false, grading: false, gradeAt: null, gradeMisses: 0, gradeTold: false, added: null, shipped: null, unsent: false, branchWaits: 0, ...(['grade', 'check'].includes(dec.kind) ? { percent: null, current: '' } : {}), reranAt: Date.now(), rerunAt: dec.at, rerunKind: dec.kind, rerunReason: dec.reason, endedAt: null, partial: false, result: '',
    failStreak, failReasons: reasons.slice(-R.NOTIFY_AFTER), limitHits: dec.kind === 'limit' ? (w.limitHits || 0) + 1 : 0,
    rerunCount: (w.rerunCount || 0) + 1, attempts: 0, runId: null, runUrl: null, completedSeen: null, holdCut: null, dispatchedAt: null, toolsToken: undefined, filesToken: undefined, regrantFiles: true,
    ...(withIssue ? { leg, rerunLegs: (w.rerunLegs || 0) + 1 } : {}),
    progress: dec.kind === 'resume' ? 'Picking it back up where it was left' : dec.kind === 'check' ? 'I checked it and sent it back: fixing what I found' : dec.kind === 'grade' ? 'A.R.A. sent it back: doing it over' : dec.kind === 'limit' ? `Waiting for the usage limit to reset (${fmtAt(dec.at)}), then running again` : `Run ${leg - 1} didn't finish: running again with a different approach`,
  });
  armRerun(w);
  if (w.holdAfter && dec.kind !== 'resume') return nowHeld(w, { left: (w.openFix || []).join('; ') || dec.reason || '' }); // he put it on hold while it was ending or being graded
  if (dec.kind === 'failure' && failStreak >= R.NOTIFY_AFTER && !w.streakNoticed) {
    update(w, { streakNoticed: true });
    Promise.resolve().then(() => (herJob(w) ? throughHer(`J.A.R.V.I.S. on what you had me give him:\n\n${R.noticeText(w, w.failReasons)}`, { to: w.askedBy }) : d().tell(R.noticeText(w, w.failReasons), ownerOf(w)))).catch((e) => {
      console.error(`workers failed: auto rerun: couldn't send the notice for #${w.id}: ${e.message}`);
      require('./loud').tellAra(`rerun:${w.id}`, `"${w.title}" has failed ${R.NOTIFY_AFTER} runs in a row and keeps going; the notice couldn't be sent (${String(e.message).slice(0, 100)}).`);
    });
  }
  console.log(`workers: #${w.id} ${w.title}: rerun ${dec.kind === 'resume' ? 'picked back up from hold' : dec.kind === 'check' ? 'after J.A.R.V.I.S. checked it' : dec.kind === 'grade' ? 'after A.R.A. graded it' : dec.kind === 'limit' ? `after the usage limit at ${new Date(dec.at).toISOString()}${dec.parsed ? '' : ' (backoff)'}` : 'after a failed run'}${adopted ? ' (picked up)' : ''}`);
}
// true = the run was turned into a rerun (no report to him now).
async function autoRerun(w, out, aborted) {
  try {
    const R = require('./workerRerun');
    const from = w.status, on = await mayRedo(w);
    const body = verdictOf(out.result).body || String(out.result || '');
    const dec = R.decide(w, out, { on, aborted, body });
    if (!dec) return false;
    if (out.status === 'unfinished') w.openRuns = (w.openRuns || 0) + 1;
    if (out.status === 'failed') logFailure(w, out.result); // still on the record, and the sentinel's failure log
    await queueRerun(w, dec, { from });
    return true;
  } catch (e) {
    console.error(`workers failed: auto rerun: ${e.message}`); // never lose the report: it goes out as before
    return false;
  }
}
// Jobs that already failed on a usage limit before this existed (the nightly and live reviews, 2026-12-09) wait for the reset too.
async function adoptLimited() {
  const R = require('./workerRerun');
  if (!(await require('./switches').isOn('worker_auto_rerun').catch(() => true))) return;
  for (const w of Object.values(list)) {
    if (w.kind !== 'code' || w.status !== 'failed' || w.adopted || R.NO_RERUN_PURPOSE.has(w.purpose) || !w.endedAt) continue;
    const body = verdictOf(w.result).body || String(w.result || '');
    if (!R.limitText(body)) continue;
    const dec = R.decide(w, { status: 'failed', result: body }, { now: w.endedAt, body });
    if (!dec || dec.kind !== 'limit') continue;
    update(w, { adopted: true });
    await queueRerun(w, dec.at > Date.now() ? dec : { ...dec, at: Date.now() + 60e3 }, { adopted: true });
  }
}

const BLOCKED = /\b(blocked|could ?n[o']t|cannot|can't|unable to|no account (?:has been|was|exists|yet)|no (?:api )?key (?:exists|was|has)|not (?:been )?(?:created|completed|finished|successful)|(?:did|does|do) not (?:finish|complete|succeed|work)|failed|stuck at|stopped at)\b/i;
const WAITING = /\b(verif\w*|e-?mail|inbox|code|sign[ -]?in|log[ -]?in|captcha|phone|text message|sms|approv\w*|needs? (?:you|mr|him)|waiting (?:on|for))\b/i;
// What a finished browse run really is: done | needs_you | failed.
// What only he can give: a code texted to his phone, an approval on his phone or an
// authenticator, his ID / face / card, or his OK before something acts in the world.
const ONLY_HIM = /\b(sms|text(ed)? (message|code)|texted|sent to (your|his) (phone|number)|phone number ending|on (your|his) phone|authenticator|2fa app|push notification|approve (it |the sign[ -]?in )?on|government id|photo id|selfie|face (scan|verification)|credit card|debit card|card (number|details)|payment (method|details)|billing|captcha|i'?m not a robot|(approve|ok|okay|permission|go[ -]ahead) (to|before) (send|post|buy|book|pay|delete|submit|connect|publish)|should i (send|post|buy|book|pay|delete|submit|connect|publish)|bot ?father|(?:telegram )?bot token|(?:in|from|on|with) your (?:own )?telegram (?:account|app)|your (?:own )?telegram (?:account|app)|create (?:a |the |your )?(?:new )?telegram bot)\b/i;
const onlyHim = (q) => ONLY_HIM.test(String(q || ''));
function browseStatus(r) {
  if (r.status === 'ask') return 'needs_you';
  if (r.status !== 'done') return 'failed';
  const text = `${r.reason || ''} ${r.text || ''}`;
  const unfilled = /\{\{\s*\w+\s*\}\}/.test(String(r.text || ''));
  const notDone = r.success === false || (r.success !== true && BLOCKED.test(String(r.text || ''))) || unfilled;
  if (!notDone) return 'done';
  return !unfilled && WAITING.test(text) && /\b(waiting|needs? (?:you|mr|him)|ask|verification|captcha|code)\b/i.test(text) ? 'needs_you' : 'failed';
}
// A code worker's report that says it didn't finish: FAILED -> failed; anything else it says isn't finished -> unfinished (partial): not
// done and not waiting on him either, until the check has looked at it (canLook, checkedBack, gradedBack). needs_you comes only after that.
function contradictory(text) {
  const line = String(text || '').trim().split('\n')[0];
  return /^DONE\b/i.test(line) && /\b(FAILED|PARTLY DONE)\b/.test(line) || /\b(did not pass|didn'?t pass|not passed)\b/i.test(line);
}
function codeStatus(out, purpose = '') {
  if (out.status !== 'done') return out;
  const { verdict } = verdictOf(out.result), text = String(out.result || '').trim();
  if (verdict === 'FAILED') return { ...out, status: 'failed' };
  const unfinished = { ...out, status: 'unfinished', partial: true };
  if (verdict === 'PARTLY DONE' || verdict === 'CONTINUE') return unfinished; // CONTINUE here = it used up its runs and still wasn't through
  // DONE on top while its own list says something isn't, or its last round still found something: a half-done job.
  // (A conflict fix or an integration check has rounds of its own and nothing that sends it back: there only its list counts, as before.)
  if ((require('./workerRerun').NO_RERUN_PURPOSE.has(purpose) ? U.notDone(text) : U.open(text)).length) return unfinished;
  // A first line that says DONE and FAILED / not passed in the same line contradicts itself (2026-12-07): never a clean done.
  if (contradictory(text)) return unfinished;
  // No verdict at all (2026-12-12: a run cut off mid-render ended "still rendering, waiting on it" and was announced as
  // finished with a push offer): a report that never says DONE is not a done.
  if (!verdict && text) return { ...unfinished, noVerdict: true };
  return out;
}
// Is there a check for this one before he hears of it? His own orders (and A.R.A.'s hand-offs) yes; jobs with a report or rounds of their
// own, A.R.A.'s own jobs, and a run that only hit a usage limit no.
function canLook(w, out) {
  if (w.purpose || w.kind !== 'code' || require('./workerRerun').limitText(verdictOf(out.result).body || out.result)) return false;
  return !isAra(w) && (canCheck(w) || canGrade(w));
}
// May work that isn't right go back by itself? What he ordered: the redo_his_orders switch (server/switches.js). Anything else: auto rerun.
const mayRedo = (w) => require('./switches').isOn(w.purpose ? 'worker_auto_rerun' : 'redo_his_orders').catch(() => true);

const ASK_ROUNDS = 6; // stops one browse worker works through before he hears
const FIND_MAX = 4;   // A.R.A. lookups per worker
async function runBrowse(w, signal) {
  const onStep = (n, line) => update(w, { step: n, progress: line.slice(0, 140) });
  // The brain's plan and the plan step it's on: the ones before it are done.
  const onPlan = (names, at) => update(w, planPatch(w, names.map((name, i) => ({ name, done: i < at - 1 }))));
  if (DRIVE_LINK.test(w.task)) return { status: 'failed', result: `refused: ${DRIVE_REFUSAL}` };
  let r = await d().browse(`worker-${w.id}`, `J.A.R.V.I.S.'s worker`, w.task, { ownerText: '', onStep, onPlan, signal, noMail: true });
  // Stopped for something (a sign-in, an account email, a code, a fresh link…):
  // A.R.A. looks in his email and notes first and it carries on with what she finds
  // (owner, 2026-11-22). Nothing she can find → J.A.R.V.I.S. answers his worker, or it
  // decides it itself (owner, 2026-11-26: "don't come to me unless you need me"). Every
  // new stop goes round again, so a second "get me the newest email" goes to her, not
  // him (it used to reach him once her two tries were used, 2026-11-26). He hears only
  // what only he has (onlyHim), or after ASK_ROUNDS stops in one job.
  let made = '';
  let finds = 0, decides = 0;
  const browseOn = (extra, secrets) => d().browse(`worker-${w.id}`, `J.A.R.V.I.S.'s worker`, `${w.task}${extra}`, { ownerText: '', onStep, onPlan, signal, noMail: true, secrets });
  for (let round = 0; round < ASK_ROUNDS && r.status === 'ask' && !(signal && signal.aborted); round++) {
    const q = String(r.result || r.text);
    if (onlyHim(q)) break;
    if (finds < FIND_MAX && d().find && require('./araFinds').asksForInfo(q)) {
      finds++;
      update(w, { progress: 'Getting what it needs from A.R.A. (his email and notes)' });
      const got = await d().find(q, { task: w.task, site: r.url || '' }).catch(() => null);
      if (got) {
        const shown = got.kind === 'link' ? '{{LINK}} (use it as the goto url exactly; it is filled in for you, same browser)' : got.secret ? '{{INFO}} (type exactly that; it is filled in for you)' : `"${got.value}" (also available as {{INFO}})`;
        r = await browseOn(`\n\n[A.R.A. FOUND WHAT YOU STOPPED FOR — ${got.what}: ${shown}. Carry on with the task from where the browser is.]`, got.kind === 'link' ? { LINK: got.value, INFO: got.value } : { INFO: got.value });
        continue;
      }
    }
    if (decides >= 2) break;
    decides++;
    // The phone line: J.A.R.V.I.S. answers his worker first (he can pull in A.R.A. or others).
    // A.R.A.'s own browse job doesn't phone J.A.R.V.I.S. (the phone line is his); she already searched first, so it decides itself.
    if (!isAra(w)) update(w, { progress: 'Asking J.A.R.V.I.S.' });
    const said = isAra(w) ? '' : await (d().askJarvis || require('./workerTools').askJarvis)(w.id, q.slice(0, 800)).catch(() => '');
    const jarvis = said && !/NEEDS_HIM:/.test(said) ? `\n${said.slice(0, 2000)}\n` : '';
    update(w, { progress: 'Working it out without him' });
    made = made || require('crypto').randomBytes(12).toString('base64').replace(/[+/=]/g, '').slice(0, 14) + '!7a';
    r = await browseOn(`\n${jarvis}\n[YOU STOPPED TO ASK: "${q.slice(0, 400)}". Mr. Burrus is not asked for this — ${jarvis ? 'J.A.R.V.I.S. answered above; use it' : 'nobody on the team had it, so decide it yourself'} and carry on from where the browser is: a new password → type {{NEWPASS}} (it is made and saved for him); a choice between options → take the sensible default for his business; a sign-in method → "Continue with Google" or email; a code or sign-in link from his email → request it on the page and ask for it again (A.R.A. fetches the newest one); anything else → find another way on the page. Stop with "ask" again ONLY for something truly only he has: a code texted to his phone, an approval on his phone, his ID or payment card, or his OK before sending, posting, buying or deleting.]`, { NEWPASS: made });
  }
  if (made) {
    const used = /typed into[^\n]*\(a saved secret\)/.test(String(r.text || ''));
    if (used) await d().saveNote(`Login — ${w.title}`.slice(0, 90), `# Login — ${w.title}\n_Made by ${isAra(w) ? 'A.R.A.' : 'J.A.R.V.I.S.'}, job #${w.id}, ${new Date().toLocaleString('en-US', { timeZone: 'America/New_York' })} ET._\n\nSite: ${(/last page (\S+?)\)?:/.exec(String(r.text || '')) || [])[1] || '?'}\nPassword: ${made}\n`).catch((e) => console.error(`workers failed: #${w.id} saving the new password: ${e.message}`));
  }
  // A Groq API key in the result is saved straight to the server and masked in the report.
  let keyNote = '';
  const L = require('./llm');
  if (L.GROQ_KEY_RE && L.GROQ_KEY_RE.test(`${r.text || ''}`)) {
    const k = await L.saveGroqKey(r.text).catch((e) => ({ ok: false, text: `GROQ_KEY failed: ${e.message}` }));
    if (!k.ok) console.error(`workers failed: #${w.id} saving the Groq key: ${k.text}`);
    keyNote = `\n(${k.text})`;
    r = { ...r, text: String(r.text).replace(new RegExp(L.GROQ_KEY_RE.source, 'g'), (x) => `${x.slice(0, 8)}…`), result: String(r.result || '').replace(new RegExp(L.GROQ_KEY_RE.source, 'g'), (x) => `${x.slice(0, 8)}…`) };
  }
  if (signal && signal.aborted) return { status: 'stopped', result: `stopped on request. ${String(r.text || '').slice(0, 2000)}`.trim() };
  // Explicit verdict first (the brain's done {success, reason}), then the wording of
  // the result: a "done" that says it was blocked is never done (worker 57, 2026-11-24).
  const status = browseStatus(r);
  let saved = '';
  if (w.note && r.result && status === 'done') {
    saved = await d().saveNote(w.note, `# ${w.note}\n_Collected by ${isAra(w) ? 'A.R.A.' : 'J.A.R.V.I.S.'}, job #${w.id}, ${new Date().toLocaleString('en-US', { timeZone: 'America/New_York' })} ET._\n\n${r.result}`)
      .then(() => `\n(Saved to his Drive as "${w.note}".)`).catch((e) => `\n(Couldn't save the Drive note "${w.note}": ${e.message})`);
  }
  return { status, result: `${r.text}${saved}${keyNote}` };
}

const sleepFor = (ms, signal) => new Promise((r) => {
  const wake = () => { clearTimeout(t); if (signal) signal.removeEventListener('abort', wake); r(); };
  const t = setTimeout(wake, ms);
  if (signal) signal.addEventListener('abort', wake, { once: true });
});
const noMention = (t) => String(t).replace(/@claude/gi, '@ claude'); // claude.yml answers "@claude"

// Drive files named in a code worker's task download through the server
// (GET /worker-files/:id) with a token only that worker's runs get, for those files,
// for WORKER_FILES_H (12) hours. The task itself sits in a public issue, so the token
// never goes there: it rides in the dispatch payload and the job masks it.
const DRIVE_IDS = /(?:drive|docs)\.google\.com\/(?:file\/d\/|document\/d\/|spreadsheets\/d\/|presentation\/d\/|open\?id=|uc\?id=)([\w-]{20,})|\bdrive(?:[ _-]?file)?(?: id)?:\s*([\w-]{20,})/gi;
function driveIdsIn(text) {
  return [...new Set([...String(text || '').matchAll(DRIVE_IDS)].map((m) => m[1] || m[2]).filter(Boolean))].slice(0, 20);
}
// File names a task gives without a link ("IMG_2041.jpg", "Brand Photos 1.png", or a quoted
// name when the task talks about Drive). Only exact Drive names ever resolve, so a name that
// isn't really in his Drive (code, a path) grants nothing.
const FILE_EXT = 'jpe?g|png|heic|webp|gif|pdf|mp4|mov|mp3|wav|docx?|xlsx?|pptx?|txt|csv|md|zip';
function driveNamesIn(text) {
  const t = String(text || '').replace(/https?:\/\/\S+/g, ' ');
  const names = new Set();
  const unquoted = t.replace(/["“'][^"”'\n]{2,80}["”']/g, ' ');
  for (const m of unquoted.matchAll(new RegExp(`(?<![\\w/.-])([\\w()\\-]+(?:\\.[\\w()\\-]+)*\\.(?:${FILE_EXT}))(?![\\w])`, 'gi'))) names.add(m[1]);
  const mentionsDrive = /\bdrive\b/i.test(t);
  for (const m of t.matchAll(/["“']([^"”'\n]{2,80})["”']/g)) {
    const n = m[1].trim();
    if (new RegExp(`\\.(?:${FILE_EXT})$`, 'i').test(n) || (mentionsDrive && !/[/\\{}<>=]/.test(n))) names.add(n);
  }
  return [...names].slice(0, 20);
}
async function namedDriveIds(text, find) {
  const out = [];
  for (const n of driveNamesIn(text)) {
    try { for (const f of await find(n)) out.push(f.id); } catch (e) { console.error(`workers failed: drive name "${n.slice(0, 40)}": ${e.message}`); }
  }
  return [...new Set(out)].slice(0, 40);
}
// Dry run for a silent replay: what a code job with this task would be granted (read-only lookups,
// nothing started, no token made). Lets a replay SEE the named-file resolution that happens at dispatch.
async function previewGrant(arg) {
  const p = parseStartArg(arg);
  if (p.kind !== 'code') return `${p.kind} job: no Drive file grant (code jobs only).`;
  const links = driveIdsIn(p.task);
  const named = [];
  for (const n of driveNamesIn(p.task)) {
    try { const f = await (d().driveFindExact || require('./google').driveFindExact)(n); named.push(f.length ? `"${n}" -> Drive id ${f.map((x) => x.id).join(', ')}` : `"${n}" -> not found in Drive (nothing granted)`); }
    catch (e) { named.push(`"${n}" -> lookup failed: ${e.message}`); }
  }
  const ids = links.length || named.some((x) => x.includes('Drive id'));
  return `files token WOULD be ${ids ? 'granted' : 'omitted (no Drive files resolved)'} at dispatch. Linked ids: ${links.join(', ') || 'none'}. Named files: ${named.join('; ') || 'none'}.`;
}
// The task as he (or the persona) wrote it: the server's own instruction blocks appended to every code job (WHAT CAN GO
// WRONG, the files-for-his-eyes upload how-to, the photo how-to) hold quoted phrases that are not Drive file names
// (2026-12-13: each was looked up in Drive on every dispatch, and logged "workers failed: drive name …" when Google erred).
function ownTask(task) {
  let t = String(task || '');
  try { const W = require('./fixVerify').WHAT_CAN_GO_WRONG; if (W) t = t.split(`\n\n${W}`).join('').split(W).join(''); } catch {}
  t = t.split(JOB_FILES_HOW).join('');
  return t.replace(/\n\n\[HIS PHOTOS: [\s\S]*$/, '');
}
async function grantFiles(w) {
  const task = ownTask(w.task);
  let ids = driveIdsIn(task);
  try { ids = [...new Set([...ids, ...await namedDriveIds(task, (n) => (d().driveFindExact || require('./google').driveFindExact)(n))])]; } catch (e) { console.error(`workers failed: #${w.id} drive names: ${e.message}`); }
  try { ids = [...new Set([...ids, ...require('./localMedia').pathsIn(task).map((x) => x.id)])]; } catch (e) { console.error(`workers failed: #${w.id} local media: ${e.message}`); }
  if (!ids.length) return '';
  const token = require('crypto').randomBytes(24).toString('hex');
  const { getSetting, setSetting } = require('./syncStore');
  // One grant write at a time, and a failed read never writes back an empty list (it wiped other jobs' grants).
  const run = fileGrantChain.then(async () => {
    const raw = await getSetting('worker_file_grants', '{}');
    let grants = {};
    try { grants = JSON.parse(raw) || {}; } catch { grants = {}; }
    const now = Date.now();
    for (const [k, g] of Object.entries(grants)) if (!g || g.exp < now) delete grants[k];
    grants[token] = { worker: w.id, ids, exp: now + (Number(process.env.WORKER_FILES_H) || 12) * 3600e3 };
    await setSetting('worker_file_grants', JSON.stringify(grants));
  });
  fileGrantChain = run.catch(() => {});
  await run;
  return token;
}
let fileGrantChain = Promise.resolve();
async function fileGrant(token, id) {
  if (!token || !id) return null;
  const { getSetting } = require('./syncStore');
  let grants = {};
  try { grants = JSON.parse(await getSetting('worker_file_grants', '{}')) || {}; } catch { return null; }
  const g = grants[token];
  if (g && g.exp > Date.now() && g.ids.includes(id)) return g;
  const wt = require('./workerTools');
  // Files its own [SEARCH_DRIVE] found later: reachable with the files token or the tools token.
  const worker = g && g.exp > Date.now() ? String(g.worker) : await wt.workerOfToken(token).catch(() => null);
  if (worker && (await wt.extraFor(worker)).includes(id)) return { worker, ids: [id] };
  return null;
}

// His Telegram photos (saved by routes/telegram.js under <EMPIRE_BIN>/tg-photos) work the same way: a task or a
// [WORKER_MESSAGE] that names one ("/home/…/tg-photos/photo-123-abcd.jpg" or "tg-photo: photo-123-abcd.jpg") gives
// THAT job read access, served by GET /worker-photos/:name behind the job's own token (files or tools token).
// Only the basename counts, only inside the tg-photos dir, same expiry as the Drive grant.
const PHOTO_NAME = /^photo-\d{10,16}-[a-z0-9]{2,8}\.(?:jpg|png|webp)$/;
const PHOTO_REFS = /(?:tg-photos[\\/]|\btg[-_ ]?photos?:\s*)(photo-\d{10,16}-[a-z0-9]{2,8}\.(?:jpg|png|webp))(?![\w.-])/gi;
function photosIn(text) {
  return [...new Set([...String(text || '').matchAll(PHOTO_REFS)].map((m) => m[1].toLowerCase()).filter((n) => PHOTO_NAME.test(n)))].slice(0, 30);
}
const JOB_FILES_HOW = `
[KEEP HIM POSTED WHILE YOU BUILD (his order, 2026-12-31): Mr. Burrus wants to hear how it is going as it happens, not only at the end. Send short updates with: node scripts/jarvis-tool.js '[JOB_UPDATE: what happened]' — one when you know what is wrong or how you will build it, one whenever you find something important (a real cause, a bug, something of his that was missed), one when a big part works, one when something breaks or makes the job longer. About every 10 to 20 minutes on a long job, never for small steps. One to three short plain sentences, as yourself ("Found it: …", "I'm fixing …"), a 10-year-old could follow: no file names, commands, branch names or issue numbers. Only what you have really seen: never say something is fixed before it is tested, and never say it is live, because it isn't until he says push. An update never asks him for anything and never replaces your report.]
[ANY SITE THAT WON'T LOAD FROM THIS COMPUTER: some sites turn GitHub's computers away. Open it from Mr. Burrus's own server instead: node scripts/jarvis-tool.js '[OPEN_SITE: https://…]' says whether it opens and what is on it. Never report a link as unconfirmed, or ask him to tap it, without trying that.]

[FILES FOR HIS EYES: any image, screenshot, render, video or other file you want Mr. Burrus to SEE goes to his Google Drive, never to GitHub: no release, no commit, no artifact (the repo may be public). Upload each with: node scripts/job-upload.js <file> [more files] — it prints each file's Drive link (they land in My Drive › Empire OS Job Files › this job's title, private). Put every link in your report and name the folder. If the upload fails, say so in the report; do not fall back to GitHub for media. (Same thing by hand: curl -fsS -X POST -H "x-worker-token: $WORKER_TOOLS_TOKEN" --data-binary @<file> "$EMPIRE_URL/worker-upload/$WORKER?name=<file name>". Never print the token.) GAME CODE: every job on the game (one that only tests it or puts an update live too) ends each run by uploading its whole diff against the live game as /tmp/code-changes.txt, never inside a project folder (this project is public). No game code changed: one line saying so. Code nobody can read never gets the A+. This overrides any other instruction here about putting media in a GitHub release.]

[HIS EXACT ASK COMES FIRST (owner, 2026-12-17: "in the photo I sent you, I described what I want to fix, so what did you actually fix?"): the first line of what you did answers, in plain words, whether the EXACT thing he asked for or showed (his photo, his words) is now fixed or done — yes, partly, or no. If he sent a photo of a problem, show the same view after your change next to it before you say yes. Fixing something nearby, a general version of it, or a different cause is not his ask: if his exact problem isn't fixed, the report is PARTLY DONE or FAILED and says so first, never DONE.]

[WHAT WENT WRONG IS LEARNED: when something you built was wrong, broke something else, or took more than one try, add one line per mistake near the end of your report: LESSON: what went wrong, and what to do instead next time. General words that help on any job; nothing private. No mistakes = no line.]

[WHOLE JOB, NOTHING BROKEN (owner, 2026-12-21: "when he touches the code he breaks it or half does the job"):
1. FIRST list every separate thing he asked for (his exact words arrive as a message right after your first action; the task text is a retelling). That list is the job. Do only that, all of it.
2. Before changing a function, find everything that calls it. After changing it, run the tests for it AND for its callers, then compare with a clean checkout of main: a test that passed on main and fails now is something you broke, and you fix it before reporting.
3. BEFORE you report, start one fresh sub-agent that has not seen your work. Give it the list and the diff (git diff origin/main...HEAD) and ask: what on this list is missing, half done or only claimed, and what does this diff break? Fix what it finds and ask a new one, until it finds nothing (4 rounds at most).
4. Your report carries a section "ASKED AND DONE:" with one line per thing on the list, in your own few words (the report is public, never quote him): "- <thing> — DONE (<how you proved it>)" or "- <thing> — NOT DONE (<why>)". Any NOT DONE makes the first line PARTLY DONE.]`;
const PHOTO_HOW = (names) => `\n\n[HIS PHOTOS: you can download ${names.join(', ')} through his server: curl -fsSL -H "x-worker-token: $WORKER_TOOLS_TOKEN" -H "x-worker: $WORKER" "$EMPIRE_URL/worker-photos/<file name>" -o <file name>, then Read the image and look at it yourself. Your result has to fix what his photo shows: render the same view after your change and compare before you say it's fixed. Never print the token.]`;
const photoDir = () => require('path').join(process.env.EMPIRE_BIN || require('path').join(require('os').homedir(), '.empire-bin'), 'tg-photos');
async function grantPhotos(workerId, names) {
  names = (names || []).filter((n) => PHOTO_NAME.test(n));
  if (!names.length) return [];
  const { getSetting, setSetting } = require('./syncStore');
  let g = {};
  try { g = JSON.parse(await getSetting('worker_photo_grants', '{}')) || {}; } catch { g = {}; }
  const now = Date.now();
  for (const [k, v] of Object.entries(g)) if (!v || v.exp < now) delete g[k];
  const id = String(workerId);
  g[id] = { names: [...new Set([...(g[id] && g[id].names || []), ...names])].slice(0, 60), exp: now + (Number(process.env.WORKER_FILES_H) || 12) * 3600e3 };
  await setSetting('worker_photo_grants', JSON.stringify(g));
  return names;
}
// Returns the absolute path to serve, or null. token must belong to that worker (Drive-files token or tools token).
async function photoGrant(token, workerId, name) {
  if (!token || !workerId || !PHOTO_NAME.test(String(name || ''))) return null;
  const { getSetting } = require('./syncStore');
  let ok = false;
  try { const fg = (JSON.parse(await getSetting('worker_file_grants', '{}')) || {})[token]; ok = !!(fg && fg.exp > Date.now() && String(fg.worker) === String(workerId)); } catch { /* none */ }
  if (!ok) ok = !!(await require('./workerTools').toolGrant(token, workerId).catch(() => null));
  if (!ok) return null;
  let g = {};
  try { g = JSON.parse(await getSetting('worker_photo_grants', '{}')) || {}; } catch { return null; }
  const e = g[String(workerId)];
  if (!e || e.exp < Date.now() || !e.names.includes(name)) return null;
  const path = require('path'), fs = require('fs');
  const dir = photoDir(), f = path.join(dir, path.basename(name));
  try {
    if (path.dirname(fs.realpathSync(f)) !== fs.realpathSync(dir)) return null; // a symlink out of the dir is refused
    return fs.statSync(f).isFile() ? f : null;
  } catch { return null; }
}
async function dispatch(w, base, branch, leg) {
  await grantPhotos(w.id, photosIn(w.task)).catch((e) => console.error(`workers failed: #${w.id} photo grant: ${e.message}`));
  const files_token = (w.leg && !w.regrantFiles ? null : await grantFiles(w).catch((e) => { console.error(`workers failed: #${w.id} file grant: ${e.message}`); return ''; })) || w.filesToken || '';
  // Same for J.A.R.V.I.S.'s command tags (server/workerTools.js): one token per worker, kept across runs.
  const tools_token = w.toolsToken || await require('./workerTools').grantTools(w).catch((e) => { console.error(`workers failed: #${w.id} tools grant: ${e.message}`); return ''; });
  if (w.said) await require('./workerTools').sendToWorker(w.id, SAID_NOTE(w.said)).catch((e) => console.error(`workers failed: #${w.id} his words: ${e.message}`));
  { const learned = await require('./jobLessons').forJob(w); if (learned) await require('./workerTools').sendToWorker(w.id, learned).catch((e) => console.error(`job lessons failed: handing them to #${w.id}: ${e.message}`)); }
  const server_url = (() => { try { return require('./redeploy').publicUrl() || ''; } catch { return ''; } })();
  // Plugins this run asks for (server/workerUsage.js); the runner's scan gate decides what really installs.
  const plugins = await require('./workerUsage').plugins(w);
  await d().gh(`${base}/dispatches`, { method: 'POST', body: { event_type: 'worker-run', client_payload: { worker: w.id, issue: w.issue, branch, title: w.title.slice(0, 60), leg, max_legs: legCap(w), server_url, files_token, tools_token, plugins } } });
  update(w, { dispatchedAt: Date.now(), leg, filesToken: files_token || undefined, toolsToken: tools_token || undefined, plugins, regrantFiles: false });
}

// A code worker on its own GitHub runner (.github/workflows/worker.yml).
// worker.yml opens its result comment with a machine header ("**Worker #12 — done** (run 1 of up to 3) after 60s · branch: …
// · [run](…)"). Its facts are shown separately (the branch and report links), and "Worker #12" must never reach him, so the
// header line is dropped from the report text.
const stripRunHeader = (t) => String(t || '').replace(/^\s*\*\*Worker #\d+ — [^\n]*\n+/, '').trim();
// The verdict of a worker's report (DONE / PARTLY DONE / FAILED / CONTINUE), read the same way everywhere.
// Skips the run header ("**Worker #N — done** …", "Worker #N: …"), blank lines and markdown marks; the verdict is the
// first real line, or (an uppercase word only, so prose like "Failed tests:" never counts) one of the next two.
// body = the report without that verdict line. No verdict found -> verdict ''.
const VERDICT = /^(PARTLY DONE|DONE|FAILED|CONTINUE)(?![A-Za-z])/;
function verdictOf(text) {
  const lines = String(text || '').split('\n');
  const kept = [];
  let seen = 0, verdict = '', at = -1;
  for (let i = 0; i < lines.length; i++) {
    const raw = lines[i];
    const t = raw.replace(/^[\s>#*_`\-]+/, '').trim();
    if (!t) continue;
    if (/^Worker #\d+\b/i.test(t)) { at = at < 0 ? i : at; continue; }
    if (seen >= 3) break;
    const m = (seen === 0 ? new RegExp(VERDICT.source, 'i') : VERDICT).exec(t);
    seen += 1;
    if (m) { verdict = m[1].toUpperCase(); at = i; break; }
  }
  if (!verdict) return { verdict: '', body: stripRunHeader(text) };
  const rest = lines.slice(at + 1).join('\n');
  const same = lines[at].replace(/^[\s>#*_`\-]+/, '').trim().slice(verdict.length).replace(/^[*_`:.\-—\s]+/, '');
  return { verdict, body: (same ? same + '\n' : '') + rest.replace(/^\n+/, '') };
}
// A job done over many times has more comments than one page (100) holds, and its newest report is on the last one.
async function issueComments(base, w) {
  const page = (n) => d().gh(`${base}/issues/${w.issue}/comments?per_page=100${n > 1 ? `&page=${n}` : ''}`);
  let n = w.commentPage || 1, l = await page(n);
  while (Array.isArray(l) && l.length >= 100 && n < 50) { const next = await page(n + 1); if (!Array.isArray(next) || !next.length) break; l = [...l, ...next].slice(-150); n += 1; if (next.length < 100) break; }
  w.commentPage = Math.max(1, n - 1); // the one before the last too, so nothing posted across the edge is missed
  return l;
}
async function runCode(w, signal) {
  if (!process.env.GITHUB_TOKEN && !deps) throw new Error('no GITHUB_TOKEN on the server, so a code worker can\'t be started on GitHub');
  const R = d().repo();
  const base = `/repos/${R.owner}/${R.repo}`;
  const branch = w.branch || `worker/${w.id}-${String(w.title).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 30) || 'task'}`;
  if (!w.issue) {
    update(w, { branch, progress: 'Opening its GitHub issue' });
    const issue = await d().gh(`${base}/issues`, { method: 'POST', body: { title: `Worker #${w.id}: ${w.title}`.slice(0, 120), body: noMention(w.task), labels: ['worker'] } });
    update(w, { issue: issue.number, issueUrl: issue.html_url, progress: 'Starting its own Claude Code on GitHub' });
    await dispatch(w, base, branch, 1);
  }
  // A restart between opening the issue and dispatching the run left a worker nobody had started: dispatch it now.
  if (w.issue && !w.dispatchedAt && !w.runId) await dispatch(w, base, branch, w.leg || 1);
  for (;;) {
    const deadline = (w.dispatchedAt || Date.now()) + CODE_TIMEOUT_MS(); // per run
    if (signal.aborted) {
      if (w.runId) await d().gh(`${base}/actions/runs/${w.runId}/cancel`, { method: 'POST' }).catch(() => {});
      return { status: 'stopped', result: 'stopped on request', branch };
    }
    const comments = await issueComments(base, w).catch(() => null);
    const leg = w.leg || 1;
    const done = (comments || []).find((c) => /<!-- worker-result/.test(c.body || '') && ((/leg=(\d+)/.exec(c.body) || [0, '1'])[1] === String(leg)));
    if (w.holdAsk) {
      const said = done ? verdictOf(String(done.body).replace(/<!--[^>]*-->\n?/, '')) : null;
      if (done && said.verdict !== 'DONE') { // DONE = it finished first, so it is reported like any other
        const pushed = ((/branch: ([^·\n]+)/.exec(done.body) || [])[1] || '').trim();
        return { status: 'held', branch, pushed: /^pushed/.test(pushed) ? pushed : w.pushed || '', saved: /^pushed|^no commits/.test(pushed), left: said.verdict === 'CONTINUE' ? said.body : '' };
      }
      const waited = Date.now() - w.holdAsk;
      if (!done && waited > HOLD_WAIT_MS() && w.runId && !w.holdCut) { update(w, { holdCut: true, progress: 'Stopping it; its last step saves what is there' }); await d().gh(`${base}/actions/runs/${w.runId}/cancel`, { method: 'POST' }).catch((e) => console.error(`workers failed: stopping #${w.id} to hold it: ${e.message}`)); }
      if (!done && waited > HOLD_GIVE_UP_MS()) return { status: 'held', branch, saved: false, left: '' };
    }
    if (done && /status=continue/.test(done.body) && leg < legCap(w)) {
      // Too big for one run: the next run picks up on the same branch and issue.
      update(w, { leg: leg + 1, runId: null, runUrl: null, completedSeen: null, failStreak: 0, progress: `Continuing — run ${leg + 1} of up to ${legCap(w)}` });
      await dispatch(w, base, branch, leg + 1);
      continue;
    }
    readPlanComment(w, comments); // its plan, mirrored into an issue comment by the job
    require('./workerUsage').fromComments(w, comments, { update }); // its measured usage, one hidden comment per run
    if (done) {
      const body = String(done.body);
      const ok = /status=(done|continue)/.test(body);
      const pushed = (/branch: ([^·\n]+)/.exec(body) || [])[1] || '';
      return { status: ok ? 'done' : 'failed', result: stripRunHeader(body.replace(/<!--[^>]*-->\n?/, '').trim()), branch, pushed: pushed.trim() };
    }
    if (!w.runId) {
      const runs = await d().gh(`${base}/actions/runs?event=repository_dispatch&per_page=30`).catch(() => null);
      const run = runs && (runs.workflow_runs || []).find((r) => String(r.name || '').startsWith(`Worker #${w.id} `) && Date.parse(r.created_at) >= (w.dispatchedAt || 0) - 120e3);
      if (run) update(w, { runId: run.id, runUrl: run.html_url, progress: 'Working on its own GitHub runner' });
      else if (Date.now() - (w.dispatchedAt || 0) > NO_RUN_MS) throw new Error('GitHub never started its run — check that .github/workflows/worker.yml is on main and the repo has the CLAUDE_CODE_OAUTH_TOKEN secret');
    } else {
      const run = await d().gh(`${base}/actions/runs/${w.runId}`).catch(() => null);
      if (run && run.status === 'completed') {
        // Give the report comment a minute to land, then call it.
        if (!w.completedSeen) update(w, { completedSeen: Date.now() });
        else if (Date.now() - w.completedSeen > 90e3 && w.holdAsk) return { status: 'held', branch, saved: false, left: '' };
        else if (Date.now() - w.completedSeen > 90e3) throw new Error(`its GitHub run ended (${run.conclusion}) without a report — ${run.html_url}`);
      } else if (run) {
        const mins = Math.round((Date.now() - (w.startedAt || Date.now())) / 60000);
        update(w, { progress: `Working on GitHub, ${mins} min in` });
      }
    }
    if (Date.now() > deadline) {
      if (w.runId) await d().gh(`${base}/actions/runs/${w.runId}/cancel`, { method: 'POST' }).catch(() => {});
      throw new Error(`ran past ${Math.round(CODE_TIMEOUT_MS() / 60000)} minutes, so it was stopped`);
    }
    await sleepFor(POLL_MS(), signal);
  }
}

// The result goes straight to Mr. Burrus on J.A.R.V.I.S.'s bot (and so into
// J.A.R.V.I.S.'s chat history): no engine turn, so he's never tied up by it.
// A worker picked back up after a restart may already have reported before it (its
// "done" never got saved, e.g. the database timing out in a crash loop): its report is
// in J.A.R.V.I.S.'s chat history, so it isn't sent twice (2026-11-27: worker #91's
// auto-fix report came again after a redeploy, hours later).
async function alreadyReported(w) {
  if (!w.recovered) return false;
  const needle = w.issueUrl ? `${w.purpose ? '' : 'Full report: '}${w.issueUrl}` : `#${w.id}`; // the report itself, not him being told where the job is
  const { rows } = await (d().db || require('./db')).query("SELECT 1 FROM tg_messages WHERE persona IN ('jarvis', 'ara') AND role = 'assistant' AND ts > $1 AND content LIKE $2 LIMIT 1",
    [Math.max(Number(w.startedAt || w.createdAt || 0), Number(w.reranAt || 0)), `%${needle}%`]); // what he heard about an earlier run is not this one's report
  return rows.length > 0;
}

// again: another look at one that is waiting for its grade, or that a restart cut off while it was graded: it was never reported.
function report(w, { again = false } = {}) {
  // A stopped conflict-fix / integration worker still settles its batch: otherwise the pending ship sits
  // 'fixing' / 'checking' forever with its temporary branch kept and nobody told.
  if (w.status === 'stopped' && w.purpose !== 'feature' && !['rebase', 'integration'].includes(w.purpose)) return; // a stopped build request still comes back to him
  Promise.resolve(again ? false : alreadyReported(w).catch(() => false)).then((sent) => {
    if (!sent) return realReport(w, again);
    console.log(`workers: #${w.id} already reported before the restart; not sent again`);
    if (w.grading) update(w, { grading: false, percent: 100, progress: 'Finished' });
    if (w.unsent) update(w, { unsent: false });
    handOver(w);
    lead_().landed(w);
  });
}
function realReport(w, again = false) {
  if (!again && !w.purpose && !(w.status === 'unfinished' && w.openRuns)) require('./jobLessons').fromReport(w).catch(() => {}); // what went wrong is learned once
  if (w.purpose === 'integration') return integrationReported(w).catch((e) => {
    console.error(`integration check failed: handling worker #${w.id}'s result: ${e.message}`);
    require('./loud').tellAra(`integration:${w.id}`, `The integration check (#${w.id}) finished, but handling its result failed: ${e.message.slice(0, 150)}. The batch was NOT shipped.`);
  });
  if (w.purpose === 'rebase') return rebaseReported(w).catch((e) => {
    console.error(`workers failed: conflict fix #${w.id}: ${e.message}`);
    require('./loud').tellAra(`rebase:${w.id}`, `The conflict fix (#${w.id}) finished, but handling its result failed: ${e.message.slice(0, 150)}. The batch was NOT shipped.`);
  });
  gate(w).then((back) => {
    if (back) return;
    return Promise.resolve(d().onDone && d().onDone(w)).then((handled) => (handled ? null : defaultReport(w).then((full) => bringBack(w, full)).then(() => { if (w.unsent) update(w, { unsent: false }); }).finally(() => lead_().landed(w))));
  }).catch((e) => {
    console.error(`workers failed: couldn't report #${w.id}: ${e.message}`);
    require('./loud').tellAra(`worker:${w.id}`, `${ownerOf(w) === 'ara' ? 'My' : 'J.A.R.V.I.S.\'s'} job #${w.id} ("${w.title}") ${w.status === 'done' ? 'finished' : w.status}, but its report couldn't be sent (${e.message.slice(0, 120)}).${w.issueUrl ? ` Full report: ${w.issueUrl}` : ''}`);
  });
}
// He opens every finished job himself first (server/leadCheck.js). true = it went back in line on the same branch and issue.
// Sent back twice already (by him or by her) and going back again: he hears why and what is left, once per job (server/redoWord.js).
async function againWhy(w, { why = '', fix = [] } = {}) {
  const R = require('./redoWord'), redos = [...(w.checks || []), ...(w.grades || [])].filter((x) => x !== 'A+').length - 1, before = w.fixes || [];
  update(w, { fixes: [...before, ...fix].slice(-20) });
  if (redos < R.AFTER || w.redoTold) return;
  update(w, { redoTold: true });
  await tellFor(w, R.text({ who: isAra(w) ? 'A.R.A.' : 'J.A.R.V.I.S.', what: w.title, why, left: fix, before, redos })).catch((e) => console.error(`workers failed: saying why #${w.id} is done over again: ${e.message}`));
}
// true = it went back (or he stopped it meanwhile). 'down' = it should have been checked and wasn't. false = looked at, or not his to check.
async function checkedBack(w) {
  const was = w.status, open = was === 'unfinished';
  if (!canCheck(w) || !(was === 'done' || open) || w.checkedRun === runOf(w)) return false;
  update(w, { progress: open ? 'Not finished: checking what is left' : 'Checking the work myself' });
  const run = runOf(w); let c, back;
  try { back = await mayRedo(w); c = await ((deps && deps.checkJob) || require('./leadCheck').check)(w, { mayRedo: back }); }
  catch (e) { console.error(`jarvis check failed: job #${w.id}: ${e.message}`); c = { down: e.message }; }
  if (w.status !== was || runOf(w) !== run) return true; // he started it again or stopped it meanwhile: this look was at the earlier run
  if (!c) return false;
  const bad = !!c.grade && c.grade !== 'A+';
  update(w, { ...(c.line ? { checks: c.grades, checkLine: c.line, checkNote: c.note } : {}), ...((open && c.grade) || bad ? { openFix: c.fix || [], openHim: c.onlyHim || [], heldBack: !back && (c.fix || []).length > 0 } : {}), checkFix: bad && !open ? c.fix || [] : null, ...(c.grade && !c.redo ? { checkedRun: run } : {}) });
  if (!c.grade && !open) { w.gradeWhy = oneLine(c.down || 'the check did not come back', 160); return 'down'; }
  return c.redo ? sendBack(w, c, 'check', was) : false;
}
// He had it pushed while it was being graded and its branch clashed: a fix is at work on that very branch. Two jobs on one branch lose one's
// work, so its grade waits for the fix (looked at every minute, 8 hours at most: two fixes of 3.5 hours).
async function onItsBranch(w) {
  if (w.kind !== 'code' || !w.branch || (w.branchWaits || 0) >= 480) return false;
  const all = await loadPending().catch(() => ({})), now = Object.values(all || {}).some((b) => b.state === 'fixing' && Object.keys(b.workers || {}).includes(w.branch));
  return now;
}
// Is a push of it under way this second (its last check, or a clash being fixed)? Then his report doesn't ask him to push.
async function goingOut(w) {
  const on = (all, st) => Object.values(all || {}).some((b) => b.state === st && [...(b.ids || []), ...(b.stands || [])].map(String).includes(String(w.id)) && (!b.runs || !b.runs[w.id] || b.runs[w.id] === runOf(w))); // that push took this very run
  return w.kind === 'code' && !w.shipped && (on(await loadPending().catch(() => ({})), 'fixing') || on(await loadIntegration().catch(() => ({})), 'checking'));
}
function waitForBranch(w, kind = '') { // kind: a grade just came that isn't acted on now; it is given again after the fix, so it isn't counted
  const undo = kind === 'grade' ? { grades: (w.grades || []).slice(0, -1) } : kind === 'check' ? { checks: (w.checks || []).slice(0, -1) } : {};
  update(w, { ...undo, ...(w.status === 'done' ? { grading: true } : {}), branchWaits: (w.branchWaits || 0) + 1, gradeAt: Date.now() + (deps && deps.gradeGapMs != null ? deps.gradeGapMs : 60e3), progress: 'Being pushed; its grade comes after that' });
  armGrade(w);
  return true;
}
// Back in line on the same branch and issue, with what has to change. Nothing is reported.
async function sendBack(w, g, kind, was) {
  const open = was === 'unfinished';
  if (await onItsBranch(w)) return waitForBranch(w, kind);
  await againWhy(w, g);
  // Sent back for the very same thing again and again: spaced out like a failing job (5, 10, then 15 minutes), so it never spins.
  w.sameRuns = g.redo === w.rerunReason ? (w.sameRuns || 0) + 1 : 0;
  await queueRerun(w, { kind, at: Math.max(openAt(w, open), Date.now() + require('./workerRerun').gapMs(w.sameRuns + 1)), reason: g.redo }, { from: was });
  pump();
  return true;
}
// When a sent-back job runs again: at once, but one that keeps coming back unfinished is spaced out like a failing one, so it never spins.
function openAt(w, open) {
  if (!open) return Date.now();
  update(w, { openRuns: (w.openRuns || 0) + 1 });
  return Date.now() + require('./workerRerun').gapMs(w.openRuns);
}
// A.R.A.'s own grade, on every finished job whoever started it (owner, 2027-01-01; it used to be only the ones she handed out, so what he
// ordered himself had none). Same answers as checkedBack.
async function gradedBack(w) {
  const was = w.status, open = was === 'unfinished';
  if (!canGrade(w) || !(was === 'done' || open) || w.gradedRun === runOf(w)) return false;
  if (!open) update(w, { progress: 'A.R.A. is grading it' });
  const run = runOf(w); let g, back;
  try { back = await mayRedo(w); g = await (d().gradeJob || require('./araGrade').gradeJob)(w, { mayRedo: back }); }
  catch (e) { console.error(`ara grade failed: job #${w.id}: ${e.message}`); g = { down: e.message }; }
  if (w.status !== was || runOf(w) !== run) return true; // he started it again or stopped it meanwhile: this look was at the earlier run
  if (!g) return false;
  if (!g.grade) { if (open) return false; w.gradeWhy = oneLine(g.down || 'the grade did not come back', 160);
    // "Nothing here to grade", three times over, about work that says it is finished: it has to show its work. Not a grade, and not on the record as one.
    w.gradeNones = g.none ? (w.gradeNones || 0) + 1 : 0;
    if (w.gradeNones >= 3 && back && w.kind !== 'browse' && !w.shipped) { w.gradeNones = 0; return sendBack(w, { why: 'it could not be graded from what it handed over', fix: ['Show the finished work and the proof that it works'], redo: `A.R.A. could not grade it from what it handed over (${w.gradeWhy}). Show the finished work itself, with the test output or pictures that prove it.` }, 'grade', was); }
    if (w.gradeNones >= 3) { update(w, { openFix: [...(w.openFix || []), `It could not be graded, so nobody has confirmed it: ${w.gradeWhy}`], openHim: w.openHim || [], heldBack: !back && w.kind !== 'browse', gradedRun: run, gradeNones: 0 }); return false; } // it can't go back: he gets it as that
    return 'down'; }
  const bad = !open && g.grade !== 'A+', fix = g.fix && g.fix.length ? g.fix : [g.why || 'it is not an A+ yet'];
  update(w, { grades: g.grades, gradeLine: open && g.grade === 'A+' ? '' : g.line,
    ...(open && !(w.openFix || []).length ? { openFix: g.fix || [], openHim: w.openHim || [], heldBack: !back && (g.fix || []).length > 0 } : {}),
    // his faults and hers, each from their own newest look: what an earlier grade of this run named doesn't outlive a better one
    ...(!open ? { openFix: [...new Set([...(w.checkFix || []), ...(bad ? fix : [])])].slice(0, 12), openHim: w.openHim || [], heldBack: !back && (bad || !!(w.checkFix || []).length) } : {}), gradeNones: 0, ...(g.redo ? {} : { gradedRun: run }) });
  return g.redo ? sendBack(w, g, 'grade', was) : false;
}
// ── Nothing is reported as finished until it is an A+ (owner, 2027-01-01) ──
// A finished job passes his check (leadCheck.js) and then her grade (araGrade.js). Under an A+ it goes back by itself. Not graded (the grader
// is down, out of credit, unreadable) is never the same as good: it waits, keeps trying, and he is told once. Under an A+ and it can't go
// back (a browser job could act twice; he switched redoing off; it is already live): it reaches him as NOT ready, with what is wrong.
// Left alone: the two inside steps of a push he already ordered (rebase, integration), which have their own pass / fail.
const runOf = (w) => `${w.leg || 1}:${w.rerunCount || 0}:${w.startedAt || ''}`;
const canCheck = (w) => !w.purpose && !isAra(w) && !(deps && !deps.checkJob) && (!!(deps && deps.checkJob) || require('./leadCheck').enabled());
const canGrade = (w) => !['rebase', 'integration'].includes(w.purpose) && !(deps && !deps.gradeJob) && (!!(deps && deps.gradeJob) || require('./araGrade').enabled());
const beingGraded = (w) => w.status === 'done' && !!w.grading;
const gating = new Set(), gradeTimers = new Map();
// Merged just now: run = the run of the job that push took (kept with the push). A job that has gone back to work since holds newer work than
// what was merged, finished or not: that part is not in main and can still go out.
const runsOf = (ws) => Object.fromEntries(ws.filter((w) => !w.external && w.id).map((w) => [String(w.id), runOf(w)]));
function markShipped(w, run) { update(w, (run && run !== runOf(w)) || ['running', 'queued', 'held', 'unfinished'].includes(w.status) ? { shippedEarlier: Date.now() } : { shipped: Date.now() }); }
async function gate(w) { // true = no report now
  if (!['done', 'unfinished'].includes(w.status) || ['rebase', 'integration'].includes(w.purpose)) return false;
  if (w.status === 'done' && !w.grading && !canCheck(w) && !canGrade(w)) return false; // both are switched off on this server
  const key = `${w.id}|${runOf(w)}`;
  if (gating.has(key)) return true; // one look at a time, per run
  gating.add(key);
  const was = w.status;
  try {
    if (was === 'done') update(w, { grading: true, gradeAt: null, ...(w.checkedRun === runOf(w) || w.gradedRun === runOf(w) ? {} : { openFix: null, openHim: null, heldBack: false }) });
    if (await onItsBranch(w)) { if (!w.baseSha && !(deps && !deps.checkJob && !deps.gradeJob)) await require('./leadCheck').base(w).catch(() => {}); return waitForBranch(w); }
    for (const look of [checkedBack, gradedBack]) {
      const r = await look(w);
      if (r === true) return true;
      if (r === 'down') { waitForGrade(w); return true; }
    }
    if (['done', 'unfinished'].includes(w.status) && w.added && !w.shipped) { if (await onItsBranch(w)) return waitForBranch(w); await queueRerun(w, { kind: 'check', at: Date.now(), reason: 'Something more was asked for while it was being graded. It is in your messages from J.A.R.V.I.S.: do that too.' }, { from: was }); pump(); return true; }
    if (w.status === 'done') { w.pushing = await goingOut(w); passed(w); return false; }
    return await openBack(w);
  } catch (e) { // sending it back broke: it is not good because of that
    console.error(`workers failed: grading #${w.id}: ${e.message}`);
    if (w.status === 'done') { w.gradeWhy = oneLine(e.message, 160); waitForGrade(w); return true; }
    if (w.status === 'unfinished') handOver(w);
    return !['needs_you', 'unfinished'].includes(w.status);
  } finally { gating.delete(key); if (w.grading && !w.gradeAt) update(w, { grading: false }); }
}
function passed(w) {
  clearTimeout(gradeTimers.get(w.id)); gradeTimers.delete(w.id);
  const done = { grading: false, gradeAt: null, gradeMisses: 0, holdAfter: null, unsent: !w.purpose }; // cleared once he has it (report), so a restart right here doesn't lose it
  if (w.added && w.shipped) update(w, { added: null, openFix: [...(w.openFix || []), 'What you added while it was being graded is not done: it had already been pushed. Tell me and I start that now'], openHim: w.openHim || [] });
  if (!(w.openFix || []).length) return update(w, { ...done, percent: 100, current: '', progress: 'Finished' });
  const short = (l) => String(l || '').split(' Still not right:')[0]; // what is wrong is listed once, on top
  update(w, { ...done, status: 'needs_you', partial: true, progress: 'NOT ready: not an A+ yet', checkLine: short(w.checkLine), gradeLine: short(w.gradeLine) });
}
const GRADE_TELL = 5; // tries in a row with no answer (about 12 minutes) before he hears that it is waiting
const gradeGap = (n) => (deps && deps.gradeGapMs != null ? deps.gradeGapMs : n >= GRADE_TELL ? 30 * 60e3 : 30e3 * 2 ** (n - 1));
function waitForGrade(w) {
  const n = (w.gradeMisses || 0) + 1, tell = n >= GRADE_TELL && !w.gradeTold;
  update(w, { grading: true, gradeMisses: n, gradeAt: Date.now() + gradeGap(n), progress: 'Built, waiting to be graded', ...(tell ? { gradeTold: true } : {}) });
  armGrade(w);
  if (tell) tellFor(w, `⏳ "${w.title}" is built, but it hasn't been graded yet: I couldn't get a grade for it (${w.gradeWhy || 'no reason given'}). It doesn't count as finished until it gets an A+, so I'm holding it back and I keep trying by myself. You don't have to do anything.`)
    .catch((e) => { console.error(`workers failed: saying #${w.id} waits for its grade: ${e.message}`); require('./loud').tellAra(`grade:${w.id}`, `"${w.title}" is built but can't be graded right now (${w.gradeWhy || 'no reason given'}), so it is held back. It is tried again by itself.`); });
}
function armGrade(w) {
  clearTimeout(gradeTimers.get(w.id));
  const t = setTimeout(() => { gradeTimers.delete(w.id); if (lookedAt(w) && list && list[w.id] === w) report(w, { again: true }); }, Math.max(0, Math.min((w.gradeAt || 0) - Date.now(), 2 ** 31 - 1)));
  if (t.unref) t.unref();
  gradeTimers.set(w.id, t);
}
// Still unfinished after that. Nobody could look at it (the check itself was down): it runs again like any run that didn't finish. Looked at,
// or only he can move it: from here it is his, said as NOT ready.
async function openBack(w) {
  if (w.status === 'stopped') return true; // he stopped it while it was being looked at
  if (w.status !== 'unfinished') return false;
  if (!w.openFix && !w.openHim && await autoRerun(w, { status: 'unfinished', partial: true, result: w.result }, false)) { pump(); return true; }
  if (!w.openFix && !w.openHim) update(w, { heldBack: await keptBack(w, w.result) });
  handOver(w);
  return false;
}
// Would it have gone back if his hold on automatic jobs allowed it? Then his message says so, and "redo my orders" finds it.
async function keptBack(w, result) {
  return !w.purpose && !require('./workerRerun').needsHim(verdictOf(result).body || result, true) && !(await mayRedo(w));
}
// He said "redo my orders": the unfinished ones his hold kept back go back now too, not only the next ones. Returns their titles.
async function redoHeld() {
  await load();
  const back = Object.values(list).filter((w) => (w.kind === 'code' || (w.kind === 'research' && w.partial && (w.openFix || []).length)) && ((w.status === 'needs_you' && w.partial) || w.status === 'failed') && !w.shipped && !w.purpose && (!w.openFix || w.openFix.length)
    && (w.heldBack || (w.heldBack === undefined && !require('./workerRerun').needsHim(verdictOf(w.result).body || w.result, true))) // undefined: it came back before this was kept with a job
    && !Object.values(list).some((x) => x.id !== w.id && x.branch && x.branch === w.branch && (x.createdAt || 0) > (w.createdAt || 0))); // a newer job already has its branch
  const on = lead_().again ? new Set(await lead_().again(back)) : null; // his list decides: dropped, finished or started again since = left alone
  for (const w of back) {
    if (on && !on.has(w.id)) continue;
    w.holdAfter = null; // his newest word
    if (w.status === 'failed') { await queueRerun(w, { kind: 'failure', at: Date.now(), reason: oneLine(verdictOf(w.result).body || w.result || 'it ended with no report', 240) }, { from: 'failed' }); continue; }
    const fix = w.openFix && w.openFix.length ? w.openFix : U.open(w.result);
    await queueRerun(w, { kind: 'check', at: Date.now(), reason: `It is not right yet. ${fix.length ? `To be an A+: ${fix.map((x, i) => `${i + 1}) ${x}`).join(' ')}` : 'Finish everything its own report names as not done or not tested.'}` }, { from: 'needs_you' });
  }
  pump();
  return back.filter((w) => ['queued', 'running'].includes(w.status)).map((w) => w.title);
}
function handOver(w) { if (w.status === 'unfinished') update(w, { status: 'needs_you', progress: 'NOT ready: not finished' }); }
// A research worker's report is the brief itself (owner, 2026-12-07: "I want it to look like a plain brief"):
// title, findings, sources (they are in the brief), the Drive link. Never a branch, commit, run link or ship line.
function researchReport(w) {
  const brief = String(w.result || '').trim();
  const where = w.noteLink ? `Saved to Drive: ${w.noteTitle || w.title}\n${w.noteLink}` : (w.noteTitle ? `Saved as the note "${w.noteTitle}".` : '');
  if (w.partial) return `✋ NOT ready — research: "${w.title}"\n\n${U.block(w)}\n\n${brief.slice(0, 3000)}${where ? `\n\n${where}` : ''}`;
  if (w.status !== 'done') return `❌ Research didn't finish — "${w.title}"\n\n${brief || 'No result.'}\n\nSay the word and I'll run it again.`;
  return `📋 ${w.noteTitle || `Research — ${w.title}`}\n\n${brief.slice(0, 3600)}${brief.length > 3600 ? '\n\n(The full brief is in the note.)' : ''}${where ? `\n\n${where}` : ''}`;
}
function spokenResearch(w) {
  if (w.partial) return `The research on ${spokenTitle(w.title)} is not ready. ${earClean(U.spoken(w))}`.trim();
  if (w.status !== 'done') return `The research on ${spokenTitle(w.title)} didn't finish. Tell me if you want it run again.`;
  // Owner, 2026-12-13 ("we wasting credits, you reading the whole thing"): the title and the 2-3 key findings
  // (the first real one, then the ones with numbers), nothing else. The whole brief is in the text and the note.
  const brief = String(w.result || '').replace(/\n+\s*(?:#+\s*)?\**sources?\**:?[\s\S]*$/i, '');
  const sents = sentencesOf(earClean(brief)).map(scrub).filter((x) => x && x.split(/\s+/).length >= 5 && !HEADING_ONLY.test(x));
  const keep = new Set(sents.slice(0, 1));
  for (const x of sents) { if (keep.size >= 3) break; if (/\d/.test(x)) keep.add(x); }
  for (const x of sents) { if (keep.size >= 2) break; keep.add(x); }
  const findings = sents.filter((x) => keep.has(x)).map((x) => capSentence(x, 300)).join(' ');
  const tail = w.noteLink ? ' The full brief is saved in your Drive.' : ' The full brief is in the written message.';
  const lead = `Research done: ${spokenTitle(w.title)}.`;
  return require('./voiceCues').speakNames(lead + ' ' + fitSpoken(findings, VOICE_MAX - lead.length - tail.length - 1) + tail).replace(/\s+/g, ' ').trim();
}
const forHim = (w) => ((w.uploads && w.uploads.files) || []).filter((f) => !/^code-changes\b/i.test(f.name)); // the code it hands over for its grade is not something for him to look at
// Files the job put in his Drive (server/jobFiles.js): every report lists them, whatever the job's own report said.
function uploadLines(w) {
  const u0 = w && w.uploads, u = u0 && { ...u0, files: forHim(w) };
  if (!u || !u.files.length) return '';
  const shown = u.files.slice(0, 25).map((f) => `• ${f.name}: ${f.link}`).join('\n');
  return `\n\nFiles in your Drive (${u.files.length}) — folder: ${u.folder}\n${shown}${u.files.length > 25 ? `\n…and ${u.files.length - 25} more in the folder` : ''}`;
}
async function noteUploadFail(id, why) { await load(); const w = list[String(id)]; if (w) update(w, { handFail: { at: Date.now(), run: `${w.leg || 1}:${w.rerunCount || 0}`, why: oneLine(why, 160) } }); }
async function noteUpload(id, folder, file) {
  await load();
  const w = list[String(id)];
  if (!w) return false;
  const cur = w.uploads || { folder: folder.folder, title: folder.title, files: [] };
  cur.folder = folder.folder;
  cur.files = [...cur.files.filter((f) => f.link !== file.link), { name: file.name, link: file.link, bytes: file.bytes, run: `${w.leg || 1}:${w.rerunCount || 0}` }].slice(-200);
  update(w, { uploads: cur });
  return true;
}
// What A.R.A. handed J.A.R.V.I.S. comes back from her and ONLY from her (owner, 2026-12-22: "if ara delegated it everything should come
// back through ara, not in the persona that did the work's chat"; the day before, his report also went out in J.A.R.V.I.S.'s chat and her
// message left out the pictures he had put in Drive). Her message: the same WRONG / DID / NEEDS, his Drive files and note with their links,
// the site links that opened, the live line from the job's state, and how far his other jobs for her are. J.A.R.V.I.S.'s own history keeps
// the full report marked as sent through her, so he can carry on from it. Never throws.
async function throughHer(text, { spoken = '', full = '', to = 'ara' } = {}) {
  await d().tell(text, to, { voice: true, ...(spoken ? { spoken } : {}) });
  await Promise.resolve().then(() => (d().keep || require('./talonAlerts').passedOn)('jarvis', full || text, to)).catch((e) => console.error(`workers failed: J.A.R.V.I.S.'s copy of what went through A.R.A.: ${e.message}`));
}
const HERS = { done: 'finished', needs_you: 'needs you on', failed: "couldn't finish" };
async function bringBack(w, full = '') {
  if (!herJob(w)) return false;
  try {
    const p = w.plain || {}, state = w.noVerdict ? 'got cut off before he finished' : w.partial ? 'has not finished' : HERS[w.status] || 'stopped', said0 = w.partial ? `NOT ready: J.A.R.V.I.S. ${state} what you had me give him: ${w.title}.` : `J.A.R.V.I.S. ${state} what you had me give him: ${w.title}.`;
    const raw = [p.did, p.needs, p.text, w.result].filter(Boolean).join('\n'), LC = require('./linkCheck');
    const urls = LC.linksIn(raw).filter((u) => !/^https?:\/\/(www\.)?(api\.)?(github\.com|drive\.google\.com|docs\.google\.com)\//i.test(u)).slice(0, 3);
    const bad = urls.length ? await (d().deadLinks || LC.deadLinks)(urls.join('\n')).then((r) => new Set((r || []).map((x) => (typeof x === 'string' ? x : x.url)))).catch(() => new Set()) : new Set();
    const good = [...(w.sites || []).map((x) => x.url), ...urls.filter((u) => !bad.has(u) && !/htmlpreview|githack/i.test(u))], clean = (t) => { let o = String(t || '').trim(); for (const u of bad) o = o.split(u).join('(a link that did not open for me)'); return o; };
    const more = Object.values(list || {}).filter((x) => x.id !== w.id && x.askedBy === w.askedBy && ['running', 'queued'].includes(x.status)).map((x) => `"${x.title}"${x.status === 'queued' ? ' (waiting its turn)' : x.percent != null ? ` (${x.percent}%)` : ''}`);
    const live = liveLine(w).replace("I'll ship it", 'he ships it').replace("I'll pick it up", 'he picks it up');
    const said = w.kind === 'research' ? [researchReport(w)] : p.did ? [`What he did: ${clean(p.did)}`, p.needs && !/^nothing\.?$/i.test(p.needs) && `What he needs from you: ${clean(p.needs)}`] : [`His report: ${clean(p.text || (w.partial ? quietTalk(w, verdictOf(w.result).body || w.result) : w.result) || 'he left no words with it.').slice(0, 900)}`];
    if (w.partial && w.kind !== 'research') said.unshift(U.block(w));
    const text = [`${{ done: '✅', needs_you: '✋', failed: '❌' }[w.status] || '•'} ${said0}`, ...said,
      good.length && !good.every((u) => said.join(' ').includes(u)) && `Open it here:\n${good.join('\n')}`, uploadLines(w).trim(), w.checkLine && `He checked it before handing it over: ${w.checkLine.replace(/^I checked it myself: /, '').replace(/^I couldn't check this one myself, so what's above is the job's own report\.$/, 'the check could not be done, so this is the job\'s own report.')}`, gradeOf(w, w.askedBy), p.link && /^https:\/\/(drive|docs)\.google\.com\//.test(p.link) && `The full report: ${p.link}`, live, more.length && `He still has ${more.join(' and ')} going. I'll tell you when ${more.length > 1 ? 'each one' : 'it'} lands.`].filter(Boolean).join('\n\n');
    const spoken = [said0, ...(w.kind === 'research' ? [spokenResearch(w)] : said), forHim(w).length && `He put ${forHim(w).length} file${forHim(w).length === 1 ? '' : 's'} in your Drive, the links are in the message.`, live].filter(Boolean).join(' ').replace(/https?:\/\/\S+/g, 'the link in the message').slice(0, 900);
    await throughHer(text, { spoken, full, to: w.askedBy });
    return true;
  } catch (e) {
    console.error(`workers failed: A.R.A. bringing back #${w.id}: ${e.message}`);
    require('./loud').tellAra(`bring:${w.id}`, `J.A.R.V.I.S.'s job "${w.title}" is ${w.status === 'done' ? 'finished' : w.status}. ${String((w.plain && w.plain.did) || w.result || '').slice(0, 700)}${uploadLines(w)}`);
    return false;
  }
}
// Her grade, in whoever's voice brings the report.
const gradeOf = (w, by) => (w.gradeLine ? (by === 'ara' ? w.gradeLine : w.gradeLine.replace(/^My grade:/, "A.R.A.'s grade:")) : '');
const gradeSaid = (w) => (herJob(w) || !w.gradeLine ? '' : `\n\n${gradeOf(w, ownerOf(w))}`); // a handed-over one: bringBack says it
async function defaultReport(w) {
  const send = (x, t) => (herJob(w) ? t : voiceThenText(x, t)); // hers: bringBack sends it
  if (w.kind === 'research') return send({ ...w, spoken: spokenResearch(w) }, researchReport(w));
  const mins = Math.max(1, Math.round(((w.endedAt || Date.now()) - (w.startedAt || w.createdAt)) / 60000));
  const icon = { done: '✅', needs_you: '✋', failed: '❌' }[w.status] || '•';
  const head = w.partial ? 'NOT ready' : ({ done: "I've finished", needs_you: 'I need you on', failed: "I couldn't finish" }[w.status] || `I stopped (${w.status})`);
  if (!plainEnabled()) {
    const links = [w.pushed ? `Branch: ${w.pushed}` : (w.branch && w.kind === 'code' ? `Branch: ${w.branch} (nothing pushed)` : ''), w.issueUrl ? `Full report: ${w.issueUrl}` : ''].filter(Boolean).join('\n');
    const text = `${icon} ${head} — "${w.title}" (${w.kind}, ${mins} min)\n\n${w.partial ? `${U.block(w)}\n\n` : ''}${require('./fixVerify').keepSection((w.partial ? quietTalk(w, verdictOf(w.result).body || w.result) : w.result) || '(no report)', 3000)}${w.checkLine ? `\n\n${w.checkLine}` : ''}${gradeSaid(w)}${uploadLines(w)}${links ? `\n\n${links}` : ''}${w.partial ? `\n\n${liveLine(w)}` : w.kind === 'code' && w.status === 'done' && w.pushing ? `\n\n${liveLine(w)}` : w.kind === 'code' && w.status === 'done' && w.pushed && /pushed/.test(w.pushed) ? '\n\nSay "push" and I\'ll ship it.' : ''}`;
    return send({ ...w, spoken: spokenReport(w) }, text);
  }
  const vd = verdictOf(w.result);
  const body = vd.verdict ? vd.body : String(w.result || '');
  const p = await plainBody(w, body, w.issueUrl || w.noteLink || null);
  if (w.askedBy) w.plain = { ...(p.parts || {}), text: p.text, link: p.link || '' };
  const live = liveLine(w);
  w.sites = w.shipped ? [] : await Promise.resolve().then(() => (d().siteLinks || require('./sitePreview').linksFor)(w)).catch(() => []);
  const see = (w.sites || []).map((x) => `👀 See ${x.name} with these changes (not live yet):\n${x.url}`).join('\n\n');
  const text = `${icon} ${head} — "${w.title}" (${w.kind}, ${mins} min)\n\n${w.partial ? `${U.block(w)}\n\n` : ''}${p.text}${w.checkLine ? `\n\n${w.checkLine}` : ''}${gradeSaid(w)}${see ? `\n\n${see}` : ''}${live ? `\n\n${live}` : ''}${uploadLines(w)}${p.link ? `\n\nFull report: ${p.link}` : ''}`;
  // The voice reads the same short WRONG / DID / NEEDS (owner, 2026-12-13), never the raw report.
  return send({ ...w, spoken: spokenReport(w, p.parts) }, text);
}

// ---- the voice note before the text (WORKER_VOICE=off to stop) ----
// Owner, 2026-12-13 1:49 PM ET (replaces his 2026-12-05 "voice the whole report"): "cut the voice down to only the
// important stuff. What you did, what was wrong, what was fixed… we wasting credits, you reading the whole thing."
// The voice note says only: the lead (finished / partly done / couldn't finish / need you + title), what was wrong,
// what I did, the one thing needed from him (if any) and whether it is live or waiting on his push. It is built from
// the same short WRONG / DID / NEEDS the written text uses (plainBody), never the raw report, and never speaks test
// counts, file lists, branches, commits, links, Drive folders or the "what can go wrong" list. About one minute of
// speech at most (VOICE_MAX), cut at a sentence end; the live / push line always survives the cut.
const VOICE_MAX = 1000;
const VOICE_TIMEOUT_MS = 75e3;
const VOICE_TIMEOUT_PER_CHUNK_MS = 30e3; // each further ~3800-char piece is another ElevenLabs call
const voiceEnabled = () => !/^(off|0|false|no)$/i.test(String(process.env.WORKER_VOICE || ''));
const voiceTimeoutMs = (spoken) => VOICE_TIMEOUT_MS + Math.max(0, Math.ceil(String(spoken || '').length / 3800) - 1) * VOICE_TIMEOUT_PER_CHUNK_MS;

const { cleanSpoken } = require('./spokenText');
const CUT_NOTE = ' The rest is in the written report.';
// Over the cap: stop at a sentence end and say the rest is in the text. Under it: untouched, no padding.
function fitSpoken(text, max = VOICE_MAX) {
  const t = String(text || '').trim();
  if (t.length <= max) return t;
  const room = Math.max(40, max - CUT_NOTE.length);
  const head = t.slice(0, room);
  const cut = Math.max(head.lastIndexOf('. '), head.lastIndexOf('! '), head.lastIndexOf('? '), /[.!?]$/.test(head) ? head.length - 1 : -1);
  return (cut > room / 2 ? head.slice(0, cut + 1) : head.replace(/\s+\S*$/, '').replace(/[,;:\s-]+$/, '') + '.') + CUT_NOTE;
}
// Sections of a report that are never spoken (the text keeps them): what can go wrong, tests and proof, files,
// branches and commits, links, Drive files, replay / gaps machine lines, the rounds line.
const SKIP_HEAD = /^(?:what can go wrong|risks?|tests?(?: run)?|tested|testing|how (?:i )?tested|proof|evidence|verification|verified|checks?(?: run)?|files?(?: changed| touched)?|changed files|changes? to files|commits?|branch(?:es)?|links?|sources?|replay|gaps|rounds? run|full report|files in your drive.*|report|issue|pr|pull request)$/i;
const SKIP_LINE = /^\W*(?:REPLAY|GAPS|Rounds run|Branch|Commit|Full report|Report|Files in your Drive|Folder|Issue|PR|Pull request|Tests?|Tested|Proof)\b\s*[:(]/i;
const isHeadLine = (raw) => { const l = raw.replace(/^[\s>#*_`\-]+/, '').replace(/[*_`]+$/, '').trim(); return /^#/.test(raw.trim()) || (/^[A-Z][A-Z0-9 '\/&()-]{2,40}:?$/.test(l) && /[A-Z]{3}/.test(l)) || /^[A-Za-z][A-Za-z '\/&()-]{2,40}:$/.test(l); };
const headOf = (raw) => raw.replace(/^[\s>#*_`\-]+/, '').replace(/[*_`:]+$/, '').trim();
function voiceBody(text) {
  const out = []; let skip = false;
  for (const raw of String(text || '').split('\n')) {
    if (isHeadLine(raw)) { skip = SKIP_HEAD.test(headOf(raw)); if (!skip) out.push(raw); continue; }
    if (skip || SKIP_LINE.test(raw) || /^\s*[•\-*]\s+[^:\n]{1,80}:\s*https?:\/\//.test(raw)) continue;
    out.push(raw);
  }
  return out.join('\n');
}
// A sentence about test counts, commits, branches, files or links is noise to the ear.
const NOISE = /\b\d+\s*(?:\/|of|out of)\s*\d+\b[^.!?]*\b(?:tests?|checks?|assertions?|pass(?:ed|es|ing)?|green)\b|\b(?:tests?|checks?|assertions?)\b[^.!?]*\b\d+\s*(?:\/|of|out of)\s*\d+\b|\b\d+\s+(?:tests?|checks?|assertions?|test files?)\b|\ball (?:the |\d+ )?(?:tests?|checks?) (?:pass|passed|green)|\btests? (?:pass(?:ed)?|green|all pass)\b|\b(?:test suite|test file|test run)\b|\bcommit(?:ted|s)?\b|\bbranch(?:es)?\b|\bpull request\b|\bhttps?:|\blinks?\b|\bDrive folder\b|\bfiles? (?:changed|touched|edited)\b/i;
const HEADING_ONLY = /^[A-Za-z'&\/-]+(?: [A-Za-z'&\/-]+){0,2}\.$/; // "Key findings.", "What I did.": a heading turned sentence
const sentencesOf = (t) => String(t || '').split(/(?<!\b[A-Z]\.)(?<=[.!?])\s+(?=[A-Z0-9"'(])/).map((x) => x.trim()).filter((x) => /[a-z]{2}/i.test(x));
const capSentence = (x, n) => (x.length <= n ? x : x.slice(0, n - 1).replace(/\s+\S*$/, '').replace(/[,;:\s-]+$/, '') + '.');
// One section in a few spoken sentences, noise dropped. Everything noise → '' (the section is left out).
const earClean = (t) => cleanSpoken(voiceBody(t)).replace(/(^|\s)[:(]\s*\d+(?:[:-]\d+)?\)?(?=[\s,.;]|$)/g, '$1').replace(/\s*\((?:lines?|L)\s*\d+(?:\s*[-–]\s*\d+)?\)/gi, '').replace(/\s*\(\s*(?:[:#]?\s*\d+(?:[:-]\d+)?)?\s*[,;:]?\s*\)/g, '').replace(/\s*\(\s*(?=[.,;!?]|$)/g, '').replace(/\s+([,.;])/g, '$1').replace(/\s+/g, ' ').trim();
// A sentence with a noisy clause ("…twice, see commit ."): only that clause goes; nothing real left = the sentence goes.
function scrub(x) {
  if (!NOISE.test(x)) return x;
  const end = /[.!?]$/.test(x) ? x.slice(-1) : '.';
  const kept = x.replace(/[.!?]$/, '').split(/(?<=[,;])\s+|\s+[—–-]\s+/).filter((c) => !NOISE.test(c));
  const out = kept.join(' ').replace(/[,;:\s]+$/, '').trim();
  return out.split(/\s+/).length >= 4 && kept.length ? out + end : '';
}
function spokenPart(text, n = 2, max = 320, model = false) {
  // a model's own short line ("It broke.") is content; in a raw report a 1-3 word line is a heading turned sentence
  const s = sentencesOf(earClean(text)).map(scrub).filter((x) => x && (model || !HEADING_ONLY.test(x))).slice(0, n).map((x) => capSentence(x, max));
  return s.join(' ');
}
// extractPlain falls back to the whole report for DID when there is no such section: never say the same thing twice.
const sameLine = (a, b) => { const n = (x) => String(x || '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim(); return !!n(a) && !!n(b) && (n(a).includes(n(b)) || n(b).includes(n(a))); };
const spokenTitle = (t) => capSentence(cleanSpoken(String(t || '')).replace(/[.!?]+$/, ''), 90).replace(/[.!?]+$/, '') || 'that job';
// Is it live / what next, worked out in code (the same facts as liveLine), in spoken form.
function liveSpoken(w) {
  if (w.noVerdict) return 'It was cut off before it finished, so it is not live. Say go and I\'ll pick it up.';
  if (w.partial) return w.shipped ? 'It is already live, and it still has to be fixed.' : 'It is not live, and it is not ready to push.';
  if (w.status === 'failed') return w.kind === 'code' ? 'Nothing from it went live. Tell me if you want me to try again.' : 'Tell me if you want me to try again.';
  if (w.status === 'needs_you') return 'I am waiting on you.';
  if (w.status === 'stopped') return '';
  if (w.kind !== 'code') return '';
  if (w.shipped) return 'It is live.';
  if (w.status === 'done' && w.pushing) return 'You already said push, and it is going through its last check now.';
  if (w.status === 'done' && w.pushed && /pushed/.test(w.pushed)) return 'It is not live yet. Say push to ship it.';
  if (w.status === 'done') return 'Nothing in the code changed, so there is nothing to ship.';
  return '';
}
// parts = the WRONG / DID / NEEDS plainBody made for the text ({ wrong, did, needs }), or nothing: then a short report
// is read as it is (noise dropped) and a long one through its own sections (extractPlain), with no model call.
function spokenReport(w, parts) {
  if (w.kind === 'research') return spokenResearch(w);
  const vd = verdictOf(w.result);
  const partly = !!w.partial || (w.status === 'done' && vd.verdict === 'PARTLY DONE');
  const said = vd.verdict ? vd.body : String(w.result || ''), raw = partly ? quietTalk(w, said) : said;
  const t = spokenTitle(w.title);
  const head = ({ done: `I've finished ${t}.`, failed: `I couldn't finish ${t}.`, needs_you: `I need you on ${t}.`, stopped: `I stopped ${t}.` }[w.status] || `${t}: ${w.status}.`);
  const lead = partly ? `${t} is not ready.${w.noVerdict ? ' It stopped part-way.' : ''}${U.spoken(w) ? ` ${earClean(U.spoken(w))}` : ''}` : head;
  const body = voiceBody(raw);
  let p = parts && (parts.did || parts.wrong) ? parts : null;
  let core;
  if (!p && raw.trim().length > PLAIN_SHORT) p = extractPlain(body); // same length rule as the text (plainBody)
  if (p) {
    const m = p === parts;
    const needs = p.needs && !/^\s*(?:nothing|none|n\/a|no(?:thing)?(?: action)?(?: (?:is )?(?:needed|required))?)(?: from (?:you|him))?\s*\.?\s*$/i.test(p.needs) ? spokenPart(p.needs, 1, 220, m) : '';
    const wrong = spokenPart(p.wrong, 2, 260, m);
    // "What I did" is never dropped whole: a DID that is all noise ("committed it on the branch") is read without the filter
    // (the names themselves are already gone).
    const did = spokenPart(p.did, 2, 300, m) || sentencesOf(earClean(p.did || '')).slice(0, 1).map((x) => capSentence(x, 300)).join(' ');
    core = [wrong && `What was wrong: ${wrong}`, did && !sameLine(did, wrong) && `What I did: ${did}`, needs && !sameLine(needs, did) && `What I need from you: ${needs}`].filter(Boolean).join(' ');
  } else core = spokenPart(body, 4, 300);
  const tail = liveSpoken(partly ? { ...w, partial: true } : w);
  const fixed = lead.length + (tail ? tail.length + 1 : 0) + 1;
  const out = [lead, fitSpoken(core, VOICE_MAX - fixed), tail].filter(Boolean).join(' ');
  return require('./voiceCues').speakNames(out).replace(/\s+/g, ' ').trim();
}

// The spoken essentials of a free-form job rundown (auto-fix, nightly / live / gap reviews, claim fixes, fix
// verification: autoFix.send). Same rule as a report (owner, 2026-12-13): the headline, what was wrong, what was done,
// what's needed, push or not; capped like a report. No AI.
function spokenRundown(text) {
  const raw = String(text || '').replace(/[\u{1F300}-\u{1FAFF}☀-➿️]/gu, ' ');
  const nl = raw.indexOf('\n');
  const first = (nl < 0 ? raw : raw.slice(0, nl)).trim();
  const rest = nl < 0 ? '' : raw.slice(nl + 1);
  const lead = capSentence(earClean(first), 220);
  const p = extractPlain(voiceBody(rest));
  const needs = p.needs && !/^\s*(?:nothing|none|n\/a)\b\.?\s*$/i.test(p.needs) ? spokenPart(p.needs, 1, 220, true) : '';
  const wrong = spokenPart(p.wrong, 2, 260, true), did = spokenPart(p.did, 2, 300, true);
  const core = wrong || needs ? [wrong && `What was wrong: ${wrong}`, did && !sameLine(did, wrong) && `What I did: ${did}`, needs && `What I need from you: ${needs}`].filter(Boolean).join(' ') : spokenPart(rest, 3, 300);
  const tail = /\bsay\s+["“]?push["”]?|waiting on (?:your|his) push/i.test(raw) && !/\bsay\s+["“]?push/i.test(lead) ? 'Say push to ship it.' : '';
  const fixed = lead.length + (tail ? tail.length + 1 : 0) + 1;
  return require('./voiceCues').speakNames([lead, fitSpoken(core, VOICE_MAX - fixed), tail].filter(Boolean).join(' ')).replace(/\s+/g, ' ').trim();
}

// Voice first, then the text exactly as before. The voice can't hold the text back past its
// own timeout, and its failures are logged for the sentinel.
async function voiceThenText(w, text) {
  const send = d().voice;
  let spoken = '';
  try { spoken = w.spoken || spokenReport(w); } catch (e) { console.error(`workers failed: voice for #${w.id}: ${e.message}`); }
  if (send && voiceEnabled() && spoken) {
    let timer, late = false;
    try {
      const limit = voiceTimeoutMs(spoken);
      const job = Promise.resolve().then(() => send(spoken, ownerOf(w)));
      job.catch(() => {});
      await Promise.race([job, new Promise((_, rej) => { timer = setTimeout(() => { late = true; rej(new Error(`timed out after ${Math.round(limit / 1000)}s`)); }, limit); })]);
    } catch (e) {
      console.error(`workers failed: voice for #${w.id}: ${e.message}`);
    } finally { clearTimeout(timer); }
  }
  // The spoken essentials ride along: if the bot's own voice layer voices this text (no bot for the persona, a
  // voice that failed before it started), it reads them, never the whole report.
  return d().tell(text, ownerOf(w), spoken ? { spoken } : undefined);
}

// ---- plain written reports (owner, 2026-12-11, his "Empire OS — Build List" item 6) ----
// "Short and plain: what was wrong, what was fixed, and whether it's live — simple enough for a 10-year-old."
// The headline (done / partly done / failed / needs you / cut off) and the live line are worked out in CODE from
// the job's state (verdictOf / codeStatus / noVerdict), never by a model, so a plain summary can never claim done
// when it isn't. A short report (PLAIN_SHORT) is shown as it is; a long one is cut down to WRONG / DID / NEEDS by
// one cheap model call (WORKER_PLAIN_MODEL, default Haiku), or by reading its own sections when that fails. The
// full report stays one tap away: the GitHub issue, the browse job's Drive note, else it is saved to Drive as
// "Report — <title>" (and if even that fails, it is sent in full: nothing is ever hidden). WORKER_PLAIN=off: the
// old full text. The voice note reads the same WRONG / DID / NEEDS, never the whole report (his 2026-12-13 order).
const PLAIN_SHORT = 600;
const plainEnabled = () => !/^(off|0|false|no)$/i.test(String(process.env.WORKER_PLAIN || ''));
const PLAIN_SYSTEM = `You rewrite a finished job's report for Mr. Burrus so a 10-year-old would understand it. Reply with exactly three lines and nothing else:
WRONG: what was wrong, or what he asked for, in one or two short everyday sentences.
DID: what was actually done about it, in one or two short everyday sentences. Only what the report says was done. If the report says something isn't finished, failed, wasn't tested or still needs work, say that plainly.
NEEDS: what he has to decide or do, in one short sentence, or "nothing".
No file names, code, branch names, commit ids, test names or links. Never say it is live, shipped, merged or deployed (that is said separately). Never add anything the report doesn't say.`;
const SAYS_LIVE = /\b(?:is|it's|now|went|gone|already) (?:live|shipped|merged|deployed)\b|\b(?:shipped|merged|deployed|redeployed) (?:it|to main|the)\b/i;
const NEGATED = /\b(?:not|n't|never|no)\b/i;
function plainSentences(text, n = 2) {
  const t = cleanSpoken(text);
  const s = t.split(/(?<!\b[A-Z]\.)(?<=[.!?])\s+/).filter((x) => /[a-z]{3}/i.test(x)).slice(0, n).join(' '); // never split after an initial (A.R.A.)
  return s.length > 320 ? s.slice(0, 317).replace(/\s+\S*$/, '') + '…' : s;
}
// The report's own sections ("ROOT CAUSE", "What I did", "Needs your OK"…): the extraction when no model answers.
function extractPlain(body) {
  const secs = []; let cur = { head: '', lines: [] };
  for (const raw of String(body || '').split('\n')) {
    const l = raw.replace(/^[\s>#*_`\-]+/, '').replace(/[*_`]+$/, '').trim();
    const h = /^([A-Za-z][A-Za-z '\/&-]{2,40}?)\s*:?\s*$/.exec(l);
    const inline = /^([A-Za-z][A-Za-z '\/&-]{2,30}?):\s+(\S.*)$/.exec(l);
    if (h && (/^[A-Z0-9 '\/&-]+$/.test(h[1]) || /:\s*$/.test(l) || /^#/.test(raw.trim()))) { secs.push(cur); cur = { head: h[1].toLowerCase(), lines: [] }; continue; }
    if (inline && /^(root cause|cause|problem|what was wrong|the problem|issue|bug|fix|the fix|what i did|what i built|what changed|changes|needs? (?:you|your ok|from you)|your call|decision)$/i.test(inline[1])) { secs.push(cur); cur = { head: inline[1].toLowerCase(), lines: [inline[2]] }; continue; }
    cur.lines.push(raw);
  }
  secs.push(cur);
  const pick = (re) => { const s = secs.find((x) => x.head && re.test(x.head)); return s ? plainSentences(s.lines.join('\n')) : ''; };
  const wrong = pick(/wrong|cause|problem|issue|bug|found|why|diagnos/);
  const did = pick(/fix|did|built|chang|solution|what i|done|result/) || plainSentences(secs.map((x) => x.lines.join('\n')).join('\n'));
  const needs = pick(/need|your ok|your call|decision|decide|left|unfinished|todo|open/);
  return { wrong, did, needs };
}
function parsePlain(out) {
  const get = (k) => ((new RegExp(`^\\s*\\**${k}\\**\\s*:\\s*(.+)$`, 'im').exec(String(out || '')) || [])[1] || '').trim();
  const r = { wrong: get('WRONG'), did: get('DID'), needs: get('NEEDS') };
  if (!r.did) return null;
  // Saying it's live is the code's job (liveLine); a summary that claims it is thrown away.
  if ([r.wrong, r.did, r.needs].some((x) => SAYS_LIVE.test(x) && !NEGATED.test(x))) return null;
  return r;
}
async function plainLines(w, body) {
  const status = w.noVerdict ? 'cut off before it finished' : w.partial ? 'partly done' : { done: 'finished', failed: 'failed', needs_you: 'waiting on him' }[w.status] || w.status;
  const user = `The job: "${w.title}". Its status (already decided, do not change it): ${status}.\n\nThe report:\n${String(body).slice(0, 8000)}`;
  try {
    const out = deps ? (deps.summarize ? await deps.summarize(PLAIN_SYSTEM, user) : '') : await require('./llm').claudeText(PLAIN_SYSTEM, [{ role: 'user', content: user }], { maxTokens: 300, timeoutMs: 25000, model: process.env.WORKER_PLAIN_MODEL || 'claude-haiku-5-5' });
    const r = parsePlain(out);
    // A job that didn't finish is never summed up as done (the honesty rules): such a summary is dropped.
    const unfinished = w.status !== 'done' || w.partial || w.noVerdict;
    if (r && !(unfinished && /\b(?:done|finished|completed?|all set|works now|fixed)\b/i.test(r.did) && !NEGATED.test(r.did))) return r;
  } catch (e) { console.error(`workers failed: plain report for #${w.id}: ${e.message}`); }
  return extractPlain(body);
}
// Is it live? Worked out in code: a finished worker's branch is never in main until he ships it.
function liveLine(w) {
  if (w.kind !== 'code') return '';
  if (w.noVerdict) return 'Is it live? No. It was cut off before it finished, so it is not ready to ship. Say go and I\'ll pick it up where it stopped.';
  if (w.status === 'failed') return 'Is it live? No, nothing from this went live.';
  if (w.shipped) return 'Is it live? Yes, it is in main.';
  if (w.partial) return U.LIVE;
  if (w.status === 'done' && w.pushing) return 'Is it live? Not yet. You already said push, and it is going through its last check now.';
  if (w.status === 'done' && w.pushed && /pushed/.test(w.pushed)) return 'Is it live? Not yet. Say "push" and I\'ll ship it.';
  if (w.status === 'done') return 'Is it live? Nothing in the code changed, so there is nothing to ship.';
  return 'Is it live? No, not yet.';
}
// The body of a written report: short ones as they are, long ones as WRONG / DID / NEEDS. `link` = where the full
// report is (null: none yet, so it is saved to Drive here).
async function plainBody(w, body, link) {
  const whole = String(body || '').trim() || '(no report)';
  body = w.partial ? quietTalk(w, whole) || '(see the full report)' : whole; // an unfinished job's own "say push" never reaches him
  if (!plainEnabled() || body.length <= PLAIN_SHORT) return { text: body, link };
  const p = await plainLines(w, body);
  if (w.partial) for (const k of ['wrong', 'did', 'needs']) p[k] = k === 'needs' && U.lists(w).him.length ? '' : quietTalk(w, p[k]); // what only he can give is already on top
  const lines = [p.wrong && `What was wrong: ${p.wrong}`, `What I did: ${p.did || 'see the full report.'}`, p.needs && !/^nothing\.?$/i.test(p.needs) && `What I need from you: ${p.needs}`].filter(Boolean);
  if (!link) {
    const saved = await Promise.resolve().then(() => d().saveNote(`Report — ${w.title}`.slice(0, 90), `# Report — ${w.title}\n_${ownerOf(w) === 'ara' ? 'A.R.A.' : 'J.A.R.V.I.S.'}, job #${w.id}, ${new Date().toLocaleString('en-US', { timeZone: 'America/New_York' })} ET._\n\n${whole}`))
      .catch((e) => { console.error(`workers failed: saving the full report of #${w.id}: ${e.message}`); return null; });
    link = saved && saved.link;
    if (!link) return { text: `${lines.join('\n')}\n\nThe full report (I couldn't save it to Drive):\n${require('./fixVerify').keepSection(body, 3000)}`, link: null, parts: p };
  }
  return { text: lines.join('\n'), link, parts: p };
}

async function get(id) { await load(); return list[String(id).replace(/^#/, '')] || null; }

// [WORKER_MESSAGE: slot | text] — the phone line to a running code worker: it lands in
// its inbox (workerTools.sendToWorker), which the worker reads between steps.
async function message(arg, owner = '', askedBy = '') {
  await load();
  const i = String(arg || '').indexOf('|');
  if (i < 0) return 'give the slot and the message: [WORKER_MESSAGE: 2 | use the Google sign-in instead]';
  askedBy = askedBy || require('./jobProgress').boss();
  const ref = arg.slice(0, i).replace(/^#|worker|job|number/gi, '').trim();
  const text = arg.slice(i + 1).trim();
  const w = mine(running().find((x) => String(x.slot) === ref && isAra(x) === (owner === 'ara')) || list[ref], owner);
  if (!w) return `nothing of ${owner === 'ara' ? 'mine' : 'yours'} is running in slot ${ref}`;
  if (lookedAt(w) && w.kind === 'code' && !w.shipped) { // his newest words count: it goes back for them whatever its grade is
    const pics = await grantPhotos(w.id, photosIn(text)).catch((e) => { console.error(`workers failed: #${w.id} photo grant: ${e.message}`); return []; });
    await require('./workerTools').sendToWorker(w.id, text + (pics.length ? PHOTO_HOW(pics) : '')); update(w, { added: true });
    return `✓ kept for "${w.title}": its run just ended and it is being graded, so it goes back to do this too before it counts as finished. Say that in your own words.`;
  }
  if (w.status !== 'running' && w.status !== 'queued') return `the job in slot ${w.slot || ref} isn't running (${w.status}) — start a new one instead`;
  if (w.kind !== 'code') return `slot ${w.slot} is a ${w.kind} job; those can't take messages mid-run — stop it and start it again with the change`;
  const granted = await grantPhotos(w.id, photosIn(text)).catch((e) => { console.error(`workers failed: #${w.id} photo grant: ${e.message}`); return []; });
  await require('./workerTools').sendToWorker(w.id, text + (granted.length ? PHOTO_HOW(granted) : ''));
  if (!w.purpose) require('./jobLessons').learn({ text, title: w.title, area: require('./jobLessons').areaOf(w), from: 'what was passed to it while it ran' }).catch(() => {});
  if (askedBy && askedBy !== 'jarvis' && !isAra(w) && !w.askedBy) update(w, { askedBy }); // she passed him something for it, so its result is hers to bring too
  const photoNote = granted.length ? ` Photo access granted now: ${granted.join(', ')} (the job downloads them from /worker-photos/<name>).` : '';
  // Honest receipt (2026-12-04: "worker has the new instructions" was said, then it ran on the old ones): queued is not read.
  return `✓ queued for the job in slot ${w.slot || '?'} ("${w.title}"). The job picks it up by itself within about a minute, right after its next action (its own background check of the inbox); a job at its very end may not get it. Until the status tag shows "inbox: read", say it's on its way to the job, not that the job has it. Say it as yourself ("I've passed that on"), never as a note to someone else.${photoNote}`;
}

// A.R.A. only reaches her own jobs; J.A.R.V.I.S. keeps reaching all of his (and, as before, anything by id).
// Each has their own numbers 1-8, so "stop number 2" is the caller's own number 2.
const mine = (w, owner) => (w && (owner === 'ara' ? isAra(w) : !isAra(w)) ? w : null);
async function stop(id, owner = '') {
  await load();
  const ref = String(id).replace(/^#|^(?:number|job|slot)\s*/gi, '').trim();
  // "2" means the job in slot 2 while one is running there; otherwise its id.
  const w = mine(running().find((x) => String(x.slot) === ref && isAra(x) === (owner === 'ara')) || list[ref], owner);
  if (!w) return `nothing of ${owner === 'ara' ? 'mine' : 'yours'} matches ${id}`;
  if (['queued', 'held', 'unfinished'].includes(w.status) || beingGraded(w)) { const was = beingGraded(w) ? 'unfinished' : w.status; update(w, { status: 'stopped', grading: false, gradeAt: null, endedAt: Date.now(), progress: 'Stopped' }); lead_().landed(w); if (w.purpose === 'feature' && was === 'unfinished') report(w); return was === 'held' ? `#${w.id} was on hold and is now stopped for good` : was === 'unfinished' ? `#${w.id} is stopped: it won't be sent back` : `#${w.id} taken out of the line`; }
  const c = ctrls.get(w.id);
  if (c) { c.abort(); return `#${w.id} stopping`; }
  return `#${w.id} isn't running (${w.status})`;
}

// At boot: anything the restart cut off runs again once; a second cut-off is reported.
async function recover() {
  if (!enabled()) return;
  await load();
  for (const w of Object.values(list)) {
    if (beingGraded(w) || w.status === 'unfinished') { update(w, { recovered: true, gradeAt: null }); report(w, { again: beingGraded(w) }); continue; }
    if (w.unsent && ['done', 'needs_you'].includes(w.status)) { update(w, { recovered: true }); report(w); continue; } // graded, and the restart came before he was told (alreadyReported looks first) // the restart cut A.R.A.'s grading off: its report still goes out
    if (w.status !== 'running') continue;
    if (w.kind === 'code' && w.issue) { update(w, { status: 'queued', progress: 'Watching it again after a server restart', recovered: true }); continue; }
    if ((w.attempts || 0) >= 2) {
      const why = 'the server restarted in the middle of it twice, so it was not started a third time';
      logFailure(w, why);
      update(w, { status: 'failed', endedAt: Date.now(), progress: 'Failed', result: why });
      report(w);
    } else update(w, { status: 'queued', progress: 'Restarting after a server restart' });
  }
  await adoptLimited().catch((e) => console.error(`workers failed: auto rerun: adopting limit failures: ${e.message}`));
  for (const w of Object.values(list)) if (w.status === 'queued' && w.rerunAt) armRerun(w); // a waiting rerun survives the restart
  for (const w of Object.values(list)) if (w.status === 'queued' && w.holdUntil) armHold(w); // a job he pushed off to the morning too
  boardKick(); // a board left open before the restart is picked up and finished
  pump();
  resumePending().catch((e) => console.error(`workers failed: conflict-fix resume: ${e.message}`));
  resumeIntegration().catch((e) => console.error(`integration check failed: resume: ${e.message}`));
}

// ── Telegram board ───────────────────────────────────────────────────────────
// Owner's ask, 2026-11-22: the strip's worker chips, on Telegram. When a worker
// starts and no board is live, J.A.R.V.I.S.'s bot sends him ONE silent message
// listing every running and waiting worker; that message is then edited in place
// as steps change (at most once every 10 s, never with unchanged text). Finished,
// failed and stuck ones leave the board (and the app's strip) the moment they end
// (owner, 2026-12-16: no 15-minute linger); their reports and [WORKER_STATUS] still have
// them. When nothing is running or waiting it gets a last all-done edit and stops;
// the next worker opens a new board. The message id is app_settings.workers_tg_board,
// so a restart keeps editing the same message. Edits aren't logged anywhere; the
// first send is one short line in his history. The wake-up reports are separate.
// Live views (the board, the app's strip) show only what is running or waiting in line.
const onBoard = (w) => ['running', 'queued', 'unfinished'].includes(w.status) || beingGraded(w); // one being checked or graded is still being worked on
const lookedAt = (w) => w.status === 'unfinished' || beingGraded(w);
const BOARD_KEY = 'workers_tg_board';
const BOARD_GAP_MS = 10e3;
const BOARD_REFRESH_MS = 60e3; // keeps the minutes current between steps
const boardEnabled = () => String(process.env.WORKER_TG_BOARD || '').toLowerCase() !== 'off';
const pinEnabled = () => String(process.env.WORKER_TG_PIN || '').toLowerCase() !== 'off'; // WORKER_TG_PIN=off: never pin the board
const PIN_TRIES = 3; // a pin that keeps failing is given up on, not retried on every edit

function tgBoardDeps() {
  const pick = () => {
    const tg = require('./telegram');
    const persona = tg.botFor('jarvis') && tg.botFor('jarvis').isConfigured() ? 'jarvis' : 'ara';
    const bot = tg.botFor(persona);
    if (!bot || !bot.isConfigured()) throw new Error('no Telegram bot configured');
    return { tg, persona, bot };
  };
  return {
    ready: () => { try { pick(); return true; } catch { return false; } }, // no bot (dev): no board, no noise
    send: async (text, markup) => { const { tg, bot } = pick(); const m = await bot.tg('sendMessage', { chat_id: tg.OWNER_ID, text, disable_notification: true, ...(markup ? { reply_markup: markup } : {}) }); return m.message_id; },
    edit: async (id, text, markup) => { const { tg, bot } = pick(); await bot.editMessageText(tg.OWNER_ID, id, text, markup ? { reply_markup: markup } : {}); },
    pin: async (id) => { const { tg, bot } = pick(); await bot.pinChatMessage(tg.OWNER_ID, id); },
    unpin: async (id) => { const { tg, bot } = pick(); await bot.unpinChatMessage(tg.OWNER_ID, id); },
    log: async (text) => { const { tg, persona } = pick(); await tg.logOwn(persona, tg.OWNER_ID, text); },
  };
}

const BOARD_MARK = { done: '✅', failed: '❌', needs_you: '✋', stopped: '⏹' };
const BOARD_STATE = { done: 'done', failed: 'failed', needs_you: 'needs you', stopped: 'stopped' };
function boardLine(w, now = Date.now()) {
  const mins = Math.max(0, Math.round(((w.endedAt || now) - (w.startedAt || w.createdAt)) / 60000));
  const title = String(w.title || '').slice(0, 60);
  const who = w.slot ? `${w.slot} of ${HARD_CAP} ·` : '';
  if (w.status === 'running') return `🔧 ${who ? who + ' ' : ''}${title} · ${mins} min\n    ${progressLabel(w).slice(0, 90)}\n    ${String(w.progress || '').slice(0, 120)}`;
  if (w.status === 'queued') return `⏳ Waiting: ${title}`;
  if (lookedAt(w)) return `🔎 ${title}\n    ${String(w.progress || 'Being checked').slice(0, 120)}`;
  // An ended one keeps its last number: "failed at 40%", "stopped at 60%".
  const at = w.percent != null ? (w.status === 'done' ? ` · ${BAR(100)} 100%` : ` at ${w.percent}%`) : '';
  return `${BOARD_MARK[w.status] || '•'} ${who ? who + ' ' : ''}${title} · ${BOARD_STATE[w.status] || w.status}${at} · ${mins} min`;
}
function boardText(now = Date.now()) {
  const J = require('./jobProgress');
  const shown = Object.values(list)
    .filter((w) => onHis(w) && onBoard(w))
    .sort((a, b) => a.createdAt - b.createdAt);
  const PBj = require('./personaBoards').workerLines(now); // persona boards own the other personas' jobs
  const jobShown = PBj.entries;
  const jr = PBj.live;
  const g = Object.values(list).filter((w) => onHis(w) && lookedAt(w)).length, r = running().filter(onHis).length, q = queued().filter(onHis).length;
  const head = jr ? `Live jobs: ${r + jr} running${q ? `, ${q} waiting` : ''}` : r || q || g ? `J.A.R.V.I.S.: ${r} running${q ? `, ${q} waiting` : ''}${g ? `, ${g} being checked` : ''}` : jobShown.length && !shown.length ? 'Live jobs: all done ✓' : 'J.A.R.V.I.S.: all done ✓';
  const lines = [...shown.map((w) => [w.createdAt, boardLine(w, now)]), ...jobShown].sort((a, b) => a[0] - b[0]).map((x) => x[1]);
  const time = new Date(now).toLocaleTimeString('en-US', { timeZone: 'America/New_York', hour: 'numeric', minute: '2-digit' });
  return `${head}\n\n${lines.length ? `${lines.join('\n')}\n\n` : ''}${r || q || g || jr ? 'Updated' : 'Finished'} ${time} ET`.slice(0, 4000);
}

// ── Stop buttons on the board (owner, 2026-12-11, build list item 15) ─────────
// One button per running or waiting thing on the board, each naming exactly what it stops
// ("✖ Stop 2: Fix the Groq link"). A tap asks once ("Stop …? Only this one stops") with
// Yes / Keep buttons; Yes stops THAT one by its id (never by slot, which can be reused), a
// worker through stopById, a persona job through jobProgress.cancel. Taps arrive as
// callback_query on the bot (routes/telegram.js handleBoardTap; only his taps get there).
const BTN_TITLE = 34;
function boardJobs(now = Date.now()) {
  const PB = require('./personaBoards'), J = require('./jobProgress');
  const all = PB.enabled() ? [...PB.forWorkers(now).mine, ...PB.forWorkers(now).waiting] : J.shown(now);
  return all.filter((j) => j.status === 'running');
}
function boardButtons(now = Date.now()) {
  const J = require('./jobProgress');
  const cut = (t) => { t = String(t || '').replace(/\s+/g, ' ').trim(); return t.length > BTN_TITLE ? t.slice(0, BTN_TITLE - 1) + '…' : t; };
  const ws = Object.values(list || {}).filter((w) => onHis(w) && onBoard(w)).sort((a, b) => a.createdAt - b.createdAt)
    .map((w) => ({ text: `✖ Stop ${w.status === 'running' && w.slot ? `${w.slot}` : lookedAt(w) ? 'checking' : 'waiting'}: ${cut(w.title)}`, data: `bx:w:${w.id}` }));
  const js = boardJobs(now).map((j) => ({ text: `✖ Stop ${J.personaName(j.persona)}: ${cut(j.title)}`, data: `bx:j:${j.id}` }));
  return [...ws, ...js].slice(0, 20);
}
function boardMarkup(now = Date.now()) {
  return { inline_keyboard: boardButtons(now).map((b) => [{ text: b.text, callback_data: b.data }]) };
}
// The one-tap confirm under a board button: silent, no voice (a button prompt, not a message to read out).
const sendBoardAsk = (bot, chat, ask) => bot.tg('sendMessage', { chat_id: chat, text: ask.text, disable_notification: true, reply_markup: { inline_keyboard: [ask.buttons.map((b) => ({ text: b.text, callback_data: b.data }))] } });
async function stopById(id) {
  await load();
  const w = list[String(id)];
  if (!w || isAra(w)) return { ok: false, text: 'That one is not on your board any more.' };
  if (['queued', 'unfinished'].includes(w.status) || beingGraded(w)) { update(w, { status: 'stopped', grading: false, gradeAt: null, endedAt: Date.now(), progress: 'Stopped' }); lead_().landed(w); return { ok: true, w, text: `⏹ Took "${w.title}" out of the line. Nothing else was touched.` }; }
  const c = ctrls.get(w.id);
  if (w.status === 'running' && c) { c.abort(); return { ok: true, w, text: `⏹ Stopping "${w.title}"${w.slot ? ` (number ${w.slot})` : ''}. Nothing else was touched.` }; }
  return { ok: false, w, text: `"${w.title}" already ended (${BOARD_STATE[w.status] || w.status}).` };
}
// A tap on the board or on its confirm message. Returns what the bot does: { answer, ask?, edit? }.
async function boardTap(data) {
  const m = /^b([xyn]):([wj]):([\w-]+)$/.exec(String(data || ''));
  if (!m) return { answer: 'Unknown button.' };
  const [, act, kind, id] = m;
  await load();
  const J = require('./jobProgress');
  if (kind === 'j') await J.load();
  const item = kind === 'w' ? list[id] : J.get(id);
  const title = item ? item.title : '';
  const alive = item && (kind === 'w' ? !isAra(item) && onBoard(item) : item.status === 'running');
  if (act === 'n') return { answer: 'Kept running', edit: `👍 Kept "${title || 'it'}" running.` };
  if (!alive) { boardKick(); return { answer: 'Already ended', edit: act === 'y' ? `"${title || 'That one'}" had already ended; nothing was stopped.` : undefined }; }
  const what = kind === 'w' ? `"${title}"${item.status === 'running' && item.slot ? ` (number ${item.slot})` : lookedAt(item) ? ' (being checked)' : ' (waiting in line)'}` : `${J.personaName(item.persona)}'s job "${title}"`;
  if (act === 'x') return { answer: 'Confirm below', ask: { text: `Stop ${what}? Only this one stops; everything else keeps running.`, buttons: [{ text: '✖ Yes, stop it', data: `by:${kind}:${id}` }, { text: 'Keep it running', data: `bn:${kind}:${id}` }] } };
  if (kind === 'w') { const r = await stopById(id); boardKick(); return { answer: r.ok ? 'Stopped' : 'Nothing stopped', edit: r.text, stopped: r.ok ? `${what}` : '' }; }
  const j = J.cancel(id, 'owner (board button)');
  boardKick();
  return j ? { answer: 'Cancelled', edit: `⏹ Cancelled ${what}. Nothing else was touched.`, stopped: what } : { answer: 'Already ended', edit: `${what} had already ended; nothing was cancelled.` };
}

let board; // undefined = not read yet; null = no live board
let boardLast = 0, boardTimer = null, boardBusy = false, boardAgain = false, boardRefresh = null;
async function loadBoard() {
  if (board !== undefined) return board;
  try { board = JSON.parse(await getSetting(BOARD_KEY, 'null')) || null; } catch { board = null; }
  if (board && !board.messageId) board = null;
  return board;
}
// Pin / unpin the board message. Never throws: a failure is logged for the sentinel
// and the board carries on. `board.pinned` is saved with the id, so a restart or an
// edit never pins twice.
async function boardPin(B) {
  if (!board || board.pinned || !pinEnabled() || !B.pin || (board.pinTries || 0) >= PIN_TRIES) return;
  try { await B.pin(board.messageId); board.pinned = true; } catch (e) {
    board.pinTries = (board.pinTries || 0) + 1;
    console.error(`workers failed: telegram board pin: ${e.message}`);
  }
}
async function boardUnpin(B, b) {
  if (!b || !b.pinned || !pinEnabled() || !B.unpin) return;
  try { await B.unpin(b.messageId); } catch (e) {
    if (!/not found|not pinned|can't be edited/i.test(e.message)) console.error(`workers failed: telegram board pin: unpin: ${e.message}`);
  }
}
const saveBoard = () => setSetting(BOARD_KEY, JSON.stringify(board || null));

// Every state change kicks the board; edits wait out the 10 s gap.
function boardKick() {
  if (!boardEnabled() || !list || boardTimer) return;
  const gap = (deps && deps.boardGapMs) || BOARD_GAP_MS;
  boardTimer = setTimeout(() => { boardTimer = null; boardTick(); }, Math.max(0, boardLast + gap - Date.now()));
  if (boardTimer.unref) boardTimer.unref();
}

// A persona job that fails leaves the board at once, so it is never left unseen: one silent
// note (never the board, never pinned) names it once. Workers' own failures come in their reports.
const boardFailSeen = new Set();
async function boardFailNote(now = Date.now()) {
  try {
    const fails = require('./personaBoards').failuresFor('jarvis', now, boardFailSeen);
    if (!fails.length) return;
    const B = d().board;
    if (!B || (B.ready && !B.ready())) return;
    for (const f of fails) boardFailSeen.add(f[2]);
    const time = new Date(now).toLocaleTimeString('en-US', { timeZone: 'America/New_York', hour: 'numeric', minute: '2-digit' });
    try { await B.send(`Didn't finish\n\n${fails.map((f) => f[1]).join('\n')}\n\n${time} ET`.slice(0, 4000)); }
    catch (e) { for (const f of fails) boardFailSeen.delete(f[2]); throw e; }
  } catch (e) { console.error(`workers failed: telegram board failure note: ${e.message}`); }
}
async function boardTick() {
  if (boardBusy) { boardAgain = true; return; }
  boardBusy = true;
  try {
    await loadBoard();
    await boardFailNote();
    const active = Object.values(list).filter((w) => onHis(w) && lookedAt(w)).length + running().filter(onHis).length + queued().filter(onHis).length + require('./personaBoards').workerLines().live;
    if (!board && !active) return;
    const text = boardText();
    const markup = boardMarkup();
    const keys = JSON.stringify(markup.inline_keyboard);
    if (board && text === board.text && keys === (board.keys || '[]')) return;
    const B = d().board;
    if (!B || (B.ready && !B.ready())) return;
    boardLast = Date.now();
    if (!board) {
      const messageId = await B.send(text, markup);
      board = { messageId, text, keys, openedAt: Date.now() };
      await boardPin(B);
      await saveBoard();
      const first = [...[...running(), ...queued()].filter(onHis).map((w) => `${w.slot ? `slot ${w.slot}` : 'a waiting job'} "${w.title}"`), ...boardJobs().map((j) => `${j.persona} job "${j.title}"`)].join(', ');
      Promise.resolve(B.log(`[Your live progress board was posted (${first}); it updates in place as you work]`)).catch(() => {});
    } else {
      try { await B.edit(board.messageId, text, markup); } catch (e) {
        // Deleted by him, or too old to edit: start a fresh board next time.
        if (/not found|can't be edited|cannot be edited/i.test(e.message)) { const old = board; board = null; await boardUnpin(B, old); await saveBoard(); boardAgain = true; return; }
        throw e;
      }
      board.text = text; board.keys = keys;
      if (!active) { await boardUnpin(B, board); board = null; }
      else await boardPin(B); // the all-done edit: this board is finished
      await saveBoard();
    }
  } catch (e) {
    console.error(`workers failed: telegram board: ${e.message}`);
  } finally {
    boardBusy = false;
    if (boardAgain) { boardAgain = false; boardKick(); }
    clearTimeout(boardRefresh); boardRefresh = null;
    if (board) { boardRefresh = setTimeout(boardKick, (deps && deps.boardRefreshMs) || BOARD_REFRESH_MS); if (boardRefresh.unref) boardRefresh.unref(); }
  }
}

// How an unfinished job is named wherever a persona reads the list: never as something that could be pushed.
const stateOf = (w) => (beingGraded(w) ? 'its run ended and it is being graded right now: NOT finished until it is an A+' : w.status === 'unfinished' ? 'NOT finished, being checked right now' : w.partial && w.shipped ? 'NOT finished, but he had it pushed anyway' : w.partial && ['needs_you', 'done'].includes(w.status) ? 'NOT finished, NOT ready to push' : w.status);
// An unfinished code job's own "say push" never reaches him; a browser or research job's words stay whole ("your account is ready" is the result).
const quietTalk = (w, t) => (w.kind && w.kind !== 'code' ? String(t || '') : U.noPushTalk(t));
// What it reported, as they may repeat it to him: an unfinished job's own "ready, say push" is left out.
const toldOf = (w) => (w.partial ? U.spoken(w) || quietTalk(w, verdictOf(w.result).body || w.result) : String(w.result || ''));
function line(w) {
  const mins = Math.max(0, Math.round((Date.now() - (w.startedAt || w.createdAt)) / 60000));
  const now = w.percent != null ? `${w.percent}%${w.current ? ` (${w.current})` : ''}` : progressLabel(w);
  return `${w.slot && w.status === 'running' ? `Slot ${w.slot} of ${HARD_CAP}` : w.status === 'queued' ? 'Waiting' : w.status === 'held' ? 'On hold' : 'Done'} (id ${w.id}) ${w.kind} "${w.title}" — ${stateOf(w)}${w.status === 'running' ? `, ${mins} min, ${now}: ${w.progress}` : w.percent != null ? `, ${w.percent}%` : ''}${w.branch ? ` (branch ${w.branch})` : ''}${w.issueUrl ? ` ${w.issueUrl}` : ''}${w.status === 'queued' && w.rerunAt ? ` — running again ${w.rerunKind === 'limit' ? `after the usage limit resets (${fmtAt(w.rerunAt)})` : 'with a different approach'}; last reason: ${String(w.rerunReason || '').slice(0, 160)}` : ''}${['failed', 'stopped', 'needs_you', 'unfinished'].includes(w.status) ? ` — ${w.status === 'failed' ? 'reason' : 'note'}: ${toldOf(w).trim().slice(0, 200) || 'no reason recorded'}` : ''}`;
}

// Is a finished worker's branch already in main? Worked out from GitHub, never from
// memory (owner, 2026-11-29: he was asked to push something already shipped). true =
// nothing of the branch is missing from main (compare ahead_by 0); false = commits
// waiting; null = couldn't tell. Cached 60 s per branch.
const mergedCache = new Map();
async function branchGone(branch) {
  const { owner, repo } = d().repo();
  try { await ghRetry(`/repos/${owner}/${repo}/branches/${encodeURIComponent(branch)}`); return false; } catch (e) { return /\b404\b|not found/i.test(e.message); }
}
async function mergedInMain(w) {
  if (!w || !w.branch) return null;
  const hit = mergedCache.get(w.branch);
  if (hit && Date.now() - hit.at < 60000) return hit.v;
  let v = null, gone = false, looked = false;
  try {
    const { owner, repo } = d().repo();
    const cmp = await ghRetry(`/repos/${owner}/${repo}/compare/main...${encodeURIComponent(w.branch)}`);
    if (cmp && typeof cmp.ahead_by === 'number') v = cmp.ahead_by === 0;
  } catch (e) { gone = /\b404\b|not found/i.test(e.message); /* branch gone or GitHub down: fall back to a merged PR from that branch */ }
  if (v === null) {
    try {
      const { owner, repo } = d().repo();
      const prs = await ghRetry(`/repos/${owner}/${repo}/pulls?state=closed&head=${encodeURIComponent(owner + ':' + w.branch)}`);
      if (Array.isArray(prs) && prs.some((x) => x && x.merged_at)) v = true;
      looked = Array.isArray(prs);
    } catch { /* unknown */ }
  }
  // Deleted without ever being merged (he had 20 dropped, 2026-12-21): nothing is waiting, and it is never offered again.
  if (v === null && gone && looked && (await branchGone(w.branch))) { v = 'dropped'; w.dropped = true; if (list) await Promise.resolve(save()).catch(() => {}); }
  mergedCache.set(w.branch, { at: Date.now(), v });
  return v;
}
const shippable = (w) => !w.dropped && w.kind === 'code' && w.purpose !== 'rebase' && (w.status === 'done' || w.partial) && w.branch && !/no commits/i.test(w.pushed || '');

// finished code jobs whose work is not in main: what sitePreview looks through for a website it can open
async function siteJobs() { await load(); return Object.values(list || {}).filter((w) => shippable(w) && !w.shipped && w.endedAt && !beingGraded(w)); }

async function statusText(owner = '') {
  await load();
  const all = Object.values(list).filter((w) => (owner === 'ara' ? isAra(w) : !isAra(w))).sort((a, b) => a.createdAt - b.createdAt);
  const on = all.filter((w) => w.status === 'running').length, wait = all.filter((w) => w.status === 'queued').length;
  const shared = `${on} of ${MAX()} running, ${wait} waiting (your own ${HARD_CAP}; ${owner === 'ara' ? 'J.A.R.V.I.S.' : 'A.R.A.'} has a separate ${HARD_CAP}).`;
  if (!all.length) return `Nothing running or finished in the last day. ${shared}`;
  const tags = {};
  await Promise.all(all.filter(shippable).map(async (w) => {
    const m = w.shipped ? true : await mergedInMain(w);
    if (m === true) { tags[w.id] = ' — shipped (in main)'; if (!w.shipped) update(w, { shipped: Date.now() }); }
    else if (m === false && beingGraded(w)) tags[w.id] = ' — never offer it as ready to push before its grade is in';
    else if (m === false) tags[w.id] = w.partial ? ' — its work so far is saved on its branch; never offer it as ready to push' : ' — waiting to ship (not in main yet)';
    else if (m === 'dropped') tags[w.id] = ' — dropped: its branch was deleted, nothing to ship';
    else tags[w.id] = ' — merge state UNKNOWN (GitHub could not be checked; do not call it waiting or shipped, check [BUILD_STATUS] or retry)';
  }));
  const wt = require('./workerTools');
  await Promise.all(all.filter((w) => w.kind === 'code' && w.status === 'running').map(async (w) => {
    try {
      const b = await wt.inboxState(w.id);
      if (b.unread) tags[w.id] = `${tags[w.id] || ''} — inbox: ${b.unread} message${b.unread > 1 ? 's' : ''} from J.A.R.V.I.S. NOT read yet`;
      else if (b.read) tags[w.id] = `${tags[w.id] || ''} — inbox: read`;
    } catch { /* status still works without it */ }
  }));
  const see = (await Promise.resolve().then(() => (d().readyLinks || require('./sitePreview').readyLinks)()).catch(() => null)) || [];
  return `${shared}\n${all.map((w) => line(w) + (tags[w.id] || '') + see.filter((x) => x.branch === w.branch).map((x) => ` — HE CAN OPEN IT: ${x.url}`).join('')).join('\n')}`;
}

// THE JOB RECORD in A.R.A.'s prompt every turn (owner, 2026-12-19: "Never tell me something and then have to go back on
// your word"). At 9:25 she read [JOBS] (running only), saw nothing because her background job #487 had just finished,
// told him her own true "I started it" was false, and at 9:30 answered "No one" built the page from memory. Both
// owners' jobs from the last day, running and finished, with what each finished one reported. Local only (no GitHub
// call), so it never slows a turn; a failed read says so instead of looking empty.
const oneLine = (t, n) => { const s = String(t || '').replace(/[*_`#>]+/g, '').replace(/\s+/g, ' ').trim(); return s.length > n ? `${s.slice(0, n - 1)}…` : s; };
// How far a running job really is, from the steps it ticks off itself (owner, 2026-12-22: "ara said she can't see how far along
// something jarvis is working on is"; the record showed her only the step it was on).
function howFar(w, inbox) {
  const p = w.plan || [], n = (a) => a.map((x) => oneLine(x.name, 80)).join('; '), done = p.filter((x) => x.done), left = p.filter((x) => !x.done);
  const mail = inbox && inbox.unread ? ` ${inbox.unread} thing${inbox.unread > 1 ? 's' : ''} passed to it NOT read yet.` : inbox && inbox.read ? ' Everything passed to it has been read.' : '';
  if (!p.length) return ` — now: ${oneLine(w.current || w.progress || 'working', 80)}${w.kind === 'code' && w.status === 'running' ? ' (its list of steps is not written yet, so there is no percent)' : ''}.${mail}`;
  return ` — ${w.percent != null ? `${w.percent}%, ` : ''}${done.length} of ${p.length} steps done. DONE: ${n(done) || 'none yet'}. ON NOW: ${left.length ? oneLine(left[0].name, 80) : 'wrapping up'}.${left.length > 1 ? ` STILL TO DO: ${n(left.slice(1))}.` : ''}${mail}`;
}
async function jobRecord({ now = Date.now(), max = 6000 } = {}) {
  let all;
  try { await load(); if (loadError && !Object.keys(list || {}).length) throw new Error(loadError); all = Object.values(list || {}); }
  catch (e) { return `[THE JOB RECORD couldn't be read (${e.message}). You do NOT know what was or wasn't started, built or finished: say that, emit [ARA_JOB_STATUS] and answer from its result.]`; }
  const recent = all.filter((w) => ['running', 'queued', 'held'].includes(w.status) || (w.endedAt && now - w.endedAt < KEEP_MS))
    .sort((a, b) => (b.endedAt || b.createdAt || 0) - (a.endedAt || a.createdAt || 0));
  const head = `[THE JOB RECORD — live from the job list, every background job of yours and J.A.R.V.I.S.'s in the last day, running AND finished. This is the truth about what was started, built or done; your memory, your old replies and [JOBS] are not. [JOBS] shows only what is running this second: a job that just finished is not in it, so "nothing running" never means "nothing ran". Before you say anything was or wasn't started, built, finished or running, or who did it, check this record. Never take back something you told him without checking it here first, and never state as fact what this record and your receipts don't show: say you're not sure and check. Where J.A.R.V.I.S. is at, how far along something is, what is left: a running line carries his real percent, the steps done, the one he is on and what is still to do. Tell him those; never say you can't see how far along it is, and never go ask J.A.R.V.I.S. for it. "Done" here means finished on its branch; it is live only when the line says shipped.]`;
  if (!recent.length) return `${head}\nNothing started or finished in the last day.`;
  const lines = [];
  let used = head.length;
  const box = {};
  await Promise.all(recent.filter((w) => w.kind === 'code' && w.status === 'running').map(async (w) => { box[w.id] = await require('./workerTools').inboxState(w.id).catch(() => null); }));
  recent.sort((a, b) => (b.status === 'running') - (a.status === 'running')); // what is going on right now always fits
  for (const w of recent) {
    const who = isAra(w) ? 'YOURS' : "J.A.R.V.I.S.'s";
    const when = beingGraded(w) ? `its run ended ${fmtAt(w.endedAt)}` : w.endedAt ? `finished ${fmtAt(w.endedAt)}` : `started ${fmtAt(w.startedAt || w.createdAt || now)}`;
    const state = stateOf(w);
    const shipped = w.shipped ? ', shipped (in main)' : (w.kind === 'code' && w.status === 'done' && !w.partial && !w.grading && w.branch ? ', not shipped yet' : '');
    const said = w.endedAt && w.result ? ` — it reported: "${oneLine(w.partial ? toldOf(w) : stripRunHeader(String(w.result)), 260)}"` : (w.status === 'running' ? howFar(w, box[w.id]) : '');
    const l = `- #${w.id} (${who}, ${w.kind}) "${oneLine(w.title, 70)}" — ${state}${shipped}, ${when}${said}`;
    if (used + l.length > max) { lines.push(`- …and ${recent.length - lines.length} older ones: [ARA_JOB_STATUS] / [WORKER_STATUS] list them.`); break; }
    lines.push(l); used += l.length + 1;
  }
  return `${head}\n${lines.join('\n')}`;
}

// For the app's strip: what's working and what just finished.
// What earlier workers did on the same problem (owner, 2026-12-12: each worker started blank, so the next one guessed the
// same way). Past workers whose title or task shares 2+ words with `q`, newest first, with their report. GET /workers/history.
const STOP = new Set('the a an and or to of in on for with from this that it is be my his her our your fix make add build new get do'.split(' '));
const words = (t) => new Set(String(t || '').toLowerCase().match(/[a-z0-9][a-z0-9.'-]{2,}/g)?.filter((w) => !STOP.has(w)) || []);
async function history(q, limit = 6) {
  await load();
  const want = words(q);
  return Object.values(list)
    .filter((w) => w.endedAt || ['running', 'queued'].includes(w.status))
    .map((w) => { const have = words(`${w.title} ${w.task || ''}`); let n = 0; for (const x of want) if (have.has(x)) n++; return { w, n }; })
    .filter((x) => !want.size || x.n >= Math.min(2, want.size))
    .sort((a, b) => b.n - a.n || (b.w.createdAt || 0) - (a.w.createdAt || 0))
    .slice(0, limit)
    .map(({ w }) => ({ id: w.id, title: w.title, kind: w.kind, status: w.status, partial: !!w.partial, branch: w.branch || '', started: w.createdAt, ended: w.endedAt || null, task: String(w.task || '').slice(0, 1500), report: String(w.result || '').slice(0, 4000) }));
}
async function forApp() {
  await load();
  const now = Date.now();
  return Object.values(list)
    .filter((w) => !isAra(w) && onBoard(w))
    .sort((a, b) => a.createdAt - b.createdAt)
    .map((w) => ({ id: w.id, kind: w.kind, title: w.title, status: lookedAt(w) ? 'running' : w.status, step: w.step || 0, progress: w.progress || '', percent: w.percent ?? null, current: w.current || '', plan: w.plan || [], branch: w.branch || null, startedAt: w.startedAt || null, endedAt: lookedAt(w) ? null : w.endedAt || null, url: w.runUrl || w.issueUrl || null, slot: w.status === 'running' ? w.slot || null : null }));
}

// [WORKER_SHIP: id | all] — his "push" for workers' work (owner, 2026-11-23: every
// J.A.R.V.I.S. task goes to a worker, so shipping is done by the server, not by his
// engine): each finished code worker's branch is merged into main through GitHub
// (a merge commit; nothing to merge is fine; a conflict is reported and the branch is
// left alone), and if server files changed the server redeploys a minute later, once
// this reply has gone out. App files ship in the APK main's push builds.
const NO_APK = /^(server\/|docs\/|site\/|scripts\/canva-site\/)|\.md$|^\.github\/workflows\/(server-check|claude|worker)\.yml$/;
// A GitHub 5xx (or a dropped connection) is retried, up to 3 tries with backoff.
const transient = (e) => (e && e.status >= 500) || /\b5\d\d\b|server error|bad gateway|unavailable|gateway time|timed? ?out|fetch failed|ECONNRESET/i.test((e && e.message) || '');
async function ghRetry(path, opts) {
  let last;
  for (let i = 1; i <= 3; i++) {
    try { return await d().gh(path, opts); }
    catch (e) {
      last = e;
      if (!transient(e) || i === 3) throw e;
      const ms = d().retryMs != null ? d().retryMs * i : 1000 * i;
      if (ms) await new Promise((r) => setTimeout(r, ms));
    }
  }
  throw last;
}
const isConflict = (e) => (e && e.status === 409) || /409|conflict/i.test((e && e.message) || '');
const CONFLICT_TEXT = (w) => `it conflicts with main; start a conflict fix for its branch ${w.branch}, then ship again`;

// Which workers (or branches) a ship ref names. Several can be named in one ref:
// "99, 102, 103" or "all". Returns { pick, missing }.
function resolveShip(ref, owner = '') {
  // "all" from A.R.A. is her own finished jobs only; from J.A.R.V.I.S. it is everything finished, as before (ids and branches reach any).
  const done = Object.values(list).filter((w) => (owner !== 'ara' || isAra(w) || String(ref || 'all').trim().toLowerCase() !== 'all') && w.kind === 'code' && !['rebase', 'integration'].includes(w.purpose) && (w.status === 'done' || w.partial) && w.branch && !w.shipped && !/no commits/i.test(w.pushed || ''));
  const tokens = String(ref || 'all').split(/[,;]|\band\b/i).map((x) => x.trim().replace(/^(worker\s+)?#?/i, (m) => /worker/i.test(m) ? '' : '').toLowerCase()).filter(Boolean);
  const wanted = tokens.length ? tokens : ['all'];
  const pick = [], missing = [], left = [];
  const add = (w) => { if (!pick.some((p) => p.branch === w.branch)) pick.push(w); };
  for (const want of wanted) {
    if (want === 'all') { done.sort((a, b) => a.createdAt - b.createdAt).forEach((w) => (w.partial || w.grading ? left.push(w) : add(w))); continue; } // "all" is everything FINISHED; an unfinished one only by its own number or name
    const hit = done.filter((w) => w.id === want.replace(/^#/, '') || w.branch.toLowerCase() === want || String(w.title).toLowerCase().includes(want));
    if (hit.length) { hit.forEach(add); continue; }
    // Not a worker's: any other branch on GitHub ships the same way (pushing code is his job).
    const raw = String(ref).split(/[,;]|\band\b/i).map((x) => x.trim()).find((x) => x.toLowerCase().replace(/^#/, '') === want);
    if (raw && /^[\w./-]+$/.test(raw) && !/^\d+$/.test(raw)) add({ id: '', title: raw, branch: raw, createdAt: 0, external: true });
    else missing.push(want);
  }
  return { pick, missing, left: left.filter((w) => !pick.some((p) => p.branch === w.branch)) };
}

async function filesOf(owner, repo, w) {
  const cmp = await ghRetry(`/repos/${owner}/${repo}/compare/main...${encodeURIComponent(w.branch)}`).catch(() => null);
  return ((cmp && cmp.files) || []).map((f) => f.filename);
}
const msgFor = (w) => w.external ? `Ship ${w.branch}` : `Ship worker #${w.id}: ${w.title}`;

// After a successful merge: one redeploy (server files) and one APK note (app files).
function shipTail(lines, server, app) {
  if (server) {
    setTimeout(() => require('./redeploy').requestRedeploy('ship').catch((e) => {
      console.error(`workers failed: redeploy after shipping: ${e.message}`);
      require('./loud').tellAra('ship-redeploy', `J.A.R.V.I.S. shipped workers' work to main, but the redeploy couldn't start: ${e.message}. Say "redeploy" to J.A.R.V.I.S.`);
    }), 60000).unref();
  }
  return `${lines.join('; ')}.${server ? ' Server code changed: the server redeploys in about a minute and A.R.A. confirms when it is live.' + require('./redeploy').runningJobsNote() : ''}${app ? ' App files changed: the new APK builds from main now.' : ''}`;
}

// Several branches go in all together or not at all (owner's standing rule, 2026-11-26;
// 2026-11-28 six one-by-one ships merged four and refused two): every branch is test-merged,
// in order, onto a temporary branch cut from main; only if every merge is clean does main
// move (a fast-forward to the temp branch tip), then ONE redeploy and ONE APK note.
async function shipBatch(pick, ctx = {}) {
  ctx.runs = runsOf(pick); // the run each branch is at now; the merges below take seconds and a grade can land in them
  const { owner, repo } = d().repo();
  const base = `/repos/${owner}/${repo}`;
  const state = pick.map((w) => ({ w, state: 'ok', why: '' }));
  const tmp = `ship-preflight-${Date.now().toString(36)}`;
  let tmpMade = false, tip = null, abort = '', keepTmp = false, mainSha = null;
  try {
    const main = await ghRetry(`${base}/git/ref/heads/main`);
    mainSha = main && main.object && main.object.sha;
    if (!mainSha) throw new Error('could not read main');
    await ghRetry(`${base}/git/refs`, { method: 'POST', body: { ref: `refs/heads/${tmp}`, sha: mainSha } });
    tmpMade = true;
    tip = mainSha;
    for (const s of state) {
      s.files = await filesOf(owner, repo, s.w); // read before main moves
      try {
        const r = await ghRetry(`${base}/merges`, { method: 'POST', body: { base: tmp, head: s.w.branch, commit_message: msgFor(s.w) } });
        if (r && r.sha) { tip = r.sha; s.merged = true; } else s.already = true;
      } catch (e) {
        if (isConflict(e)) { s.state = 'conflict'; s.why = CONFLICT_TEXT(s.w); }
        else { s.state = 'error'; s.why = e.message; if (!s.w.external) logFailure(s.w, `ship failed: ${e.message}`); }
      }
    }
    // A clean combined branch is kept for the integration check; it is deleted when that ends.
    keepTmp = state.every((s) => s.state === 'ok') && state.some((s) => s.merged) && await integrationOn();
  } catch (e) {
    abort = e.message;
  } finally {
    if (tmpMade && !keepTmp) await ghRetry(`${base}/git/refs/heads/${tmp}`, { method: 'DELETE' }).catch((e) => console.error(`workers failed: ship temp branch ${tmp} not deleted: ${e.message}`));
  }
  const bad = state.filter((s) => s.state !== 'ok');
  const report = () => state.map((s) => `"${s.w.title}" (${s.w.branch}): ${s.state}${s.why ? ` — ${s.why}` : ''}`).join('; ');
  if (!abort && bad.length && bad.every((s) => s.state === 'conflict') && autoRebaseOn() && (ctx.round || 0) < MAX_REBASE_ROUNDS) {
    // A batch of 2+ branches that clash gets ONE worker on ONE combined branch (the branches clash
    // with each other, so fixing each against main alone never converges); one branch keeps its own fix.
    if (pick.length > 1 && combineOn()) return startCombine(pick, bad.map((s) => s.w), ctx);
    return startRebase(pick, bad.map((s) => s.w), ctx);
  }
  if (!abort && bad.length && ctx.round) ctx.capped = bad.every((s) => s.state === 'conflict');
  if (abort || bad.length) {
    return `NOTHING merged — a batch goes in all together or not at all. ${abort ? `Preflight error: ${abort}. ` : `${report()}. `}J.A.R.V.I.S.: tell Mr. Burrus before anything goes in (fix or drop the branch${bad.length === 1 ? '' : 'es'} named above, then ship again).`;
  }
  if (keepTmp) {
    try { return await integrationBegin(pick, state, tmp, ctx); }
    catch (e) {
      console.error(`integration check failed: could not start: ${e.message}`);
      await ghRetry(`${base}/git/refs/heads/${tmp}`, { method: 'DELETE' }).catch(() => {});
      return `NOTHING merged — the batch merged cleanly (${state.map((s) => s.w.branch).join(', ')}) but the integration check could not start: ${e.message}. J.A.R.V.I.S.: tell Mr. Burrus (INTEGRATION_CHECK=off or the integration_check switch skips the check).`;
    }
  }
  if (tip && state.some((s) => s.merged)) {
    try {
      await ghRetry(`${base}/git/refs/heads/main`, { method: 'PATCH', body: { sha: tip, force: false } });
    } catch (e) {
      return `NOTHING merged — the preflight was clean (${state.map((s) => s.w.branch).join(', ')}) but moving main failed: ${e.message}. J.A.R.V.I.S.: tell Mr. Burrus, then ship again.`;
    }
  }
  let server = false, app = false;
  const lines = [];
  for (const s of state) {
    if (!s.w.external) markShipped(s.w, (ctx.runs || {})[s.w.id]);
    if (s.w.purpose === 'claimfix') require('./claimCheck').onShipped(s.w);
    if (s.already) { lines.push(`"${s.w.title}": already in main`); continue; }
    lines.push(`"${s.w.title}": merged into main`);
    require('./fixVerify').onShipped(s.w, { server: (s.files || []).some((x) => /^server\//.test(x) || /^site\//.test(x)) }); // replayed live after the redeploy
  }
  for (const s of state) {
    const f = s.already ? [] : s.files || [];
    if (f.some((x) => /^server\//.test(x) || /^site\//.test(x))) server = true;
    if (f.some((x) => !NO_APK.test(x))) app = true;
  }
  return shipTail([`${state.length} branches merged together, in order`, ...lines], server, app);
}

// ── Conflicts fix themselves (owner's standing rule, 2026-11-28: "if code clashes, fix it
// and push") ────────────────────────────────────────────────────────────────────────────
// A ship he ordered that hits a conflict merges nothing yet. One code worker per conflicting
// branch (purpose 'rebase', no Start card, like autoFix.js) merges main into that branch,
// keeps both sides, runs the tests and pushes it under the same name. When every one reports
// DONE, the same all-or-nothing ship of the WHOLE original batch runs again (same order, one
// redeploy) and he's told on J.A.R.V.I.S.'s bot what clashed and that it's live. A failed fix
// ships nothing and he hears why. At most MAX_REBASE_ROUNDS fix rounds per batch. The pending
// batch is app_settings.ship_pending, so a restart carries on. SHIP_AUTO_FIX=off stops it.
const MAX_REBASE_ROUNDS = 2;
const PENDING_KEY = 'ship_pending';
const autoRebaseOn = () => process.env.SHIP_AUTO_FIX !== 'off';
const inFlight = new Set();
async function loadPending() {
  try { const r = await getSetting(PENDING_KEY, '{}'); return (typeof r === 'string' ? JSON.parse(r) : r) || {}; } catch { return {}; }
}
const savePending = (p) => setSetting(PENDING_KEY, JSON.stringify(p));
const rebaseTask = (branch, conflictFiles) => `[CONFLICT FIX — started by the server, not by Mr. Burrus. His standing rule: "if code clashes, fix it and push."]

The branch \`${branch}\` (a finished worker's work) CONFLICTS with main, so it can't be shipped. You are already on that branch. Do this:
1. \`git fetch origin main\` then \`git merge origin/main\` into this branch (a merge, never a rebase, never a force-push).
2. Resolve every conflict by keeping BOTH sides' intent: read each side, understand what each change was for, and combine them so neither feature is lost. Never just take one side to make it go away. If both sides edited AGENTS.md or a test list, keep both entries.
3. Run \`node --check\` on each server file you touched and the server tests that cover the merged files (node server/scripts/test-*.js); they must pass. If the app files changed, run \`node scripts/check-shadowed-calls.js\`.
4. Commit the merge on this branch (the job pushes it under the same name). Never touch main.${conflictFiles ? `\n\nGitHub said it conflicts. Files changed on this branch: ${conflictFiles}` : ''}

Your report: first line DONE only if the merge is committed AND the tests pass; otherwise FAILED, with the failing test output or the conflict you couldn't combine. Then what clashed (files, what each side did) and how you combined it, with the test output as proof.`;

const combineOn = () => process.env.SHIP_COMBINE !== 'off';
const combineTask = (branch, pick) => `[COMBINE FIX — started by the server, not by Mr. Burrus. His standing rule: "if code clashes, fix it and push", and his order: one worker merges the whole batch so we never hit branch-against-branch clashes again.]

These finished branches were shipped as one batch and they clash (with main or with each other). Build ONE combined branch, \`${branch}\`, and fix every clash there. You are on \`${branch}\`, cut from main. Do this:
1. \`git fetch origin\`. In THIS order, \`git merge --no-ff origin/<branch>\` each one: ${pick.map((w) => `\`${w.branch}\``).join(', ')}.
2. Resolve every conflict by keeping BOTH sides' intent (read each side; if both edited AGENTS.md, a test list, a switch list or a module.exports, keep both entries). Never drop a feature to make a clash go away. Commit each merge.
3. \`bash scripts/install-server-deps.sh\`, then \`node --check\` on every changed .js file, \`node server/scripts/run-tests.js\`, \`node scripts/check-shadowed-calls.js\` and the mirror tests (they are in the test-*.js set). A test that fails must also fail on origin/main (git worktree) to count as pre-existing; anything else you fix.
4. Never rebase, never force-push, never touch main. The job pushes \`${branch}\`; the server then ships that one branch with one redeploy.

Your report: first line DONE only if every merge is committed AND the tests pass (apart from pre-existing failures, listed); otherwise FAILED. Then, for EACH branch: merged cleanly or what clashed (files, what each side did) and how you combined it; then the test results.`;

async function startCombine(pick, conflicts, ctx) {
  const round = (ctx.round || 0) + 1;
  const pending = await loadPending();
  const id = (ctx.batch && pending[ctx.batch] && ctx.batch) || `b${Date.now().toString(36)}`;
  const branch = `worker/combined-${id}`;
  const prev = pending[id] || { refs: pick.map((w) => w.branch), ids: pick.map((w) => (w.external ? w.branch : w.id)), runs: ctx.runs || runsOf(pick), titles: Object.fromEntries(pick.map((w) => [w.branch, w.title])), createdAt: Date.now(), history: [] };
  const fx = await start({ kind: 'code', title: `Combine ${pick.length} branches`.slice(0, 80), task: combineTask(branch, pick), purpose: 'rebase', branch });
  prev.round = round;
  prev.combined = branch;
  prev.workers = { [branch]: fx.id };
  prev.state = 'fixing';
  prev.history.push({ round, branches: conflicts.map((w) => w.branch), at: Date.now(), combined: true });
  pending[id] = prev;
  await savePending(pending);
  return `NOTHING merged yet — ${conflicts.map((w) => `"${w.title}" (${w.branch})`).join(', ')} conflict${conflicts.length === 1 ? 's' : ''}. Per his standing rule (fix it and push), I started combining them myself (job #${fx.id}, single branch ${branch}): all ${pick.length} branches merged together in order, every clash resolved there, tests run, pushed. Then that one branch ships with one redeploy and he gets the rundown from you. Tell him you're combining and fixing it; don't ask him anything.`;
}

async function startRebase(pick, conflicts, ctx) {
  const round = (ctx.round || 0) + 1;
  const pending = await loadPending();
  const id = (ctx.batch && pending[ctx.batch] && ctx.batch) || `b${Date.now().toString(36)}`;
  const prev = pending[id] || { refs: pick.map((w) => w.branch), ids: pick.map((w) => (w.external ? w.branch : w.id)), runs: ctx.runs || runsOf(pick), titles: Object.fromEntries(pick.map((w) => [w.branch, w.title])), createdAt: Date.now(), history: [] };
  const back = conflicts.filter((w) => !w.external && ['running', 'queued', 'held'].includes(w.status));
  if (back.length) return `NOTHING merged — ${back.map((w) => `"${w.title}"`).join(', ')} went back to be fixed while I was pushing it, because its grade came back under an A+. It is being done over now and you hear when it is right; push it then.`; // never two jobs on one branch
  const workers = {};
  for (const w of conflicts) {
    const fx = await start({ kind: 'code', title: `Fix conflict: ${w.branch}`.slice(0, 80), task: rebaseTask(w.branch, ''), purpose: 'rebase', branch: w.branch });
    workers[w.branch] = fx.id;
  }
  prev.round = round;
  prev.workers = workers;
  prev.state = 'fixing';
  prev.history.push({ round, branches: conflicts.map((w) => w.branch), at: Date.now() });
  pending[id] = prev;
  await savePending(pending);
  return `NOTHING merged yet — ${conflicts.map((w) => `"${w.title}" (${w.branch})`).join(', ')} conflict${conflicts.length === 1 ? 's' : ''} with main. Per his standing rule (fix it and push), I started fixing ${conflicts.length === 1 ? 'it' : 'them'} myself (job${conflicts.length === 1 ? '' : 's'} ${Object.values(workers).map((x) => '#' + x).join(', ')}, round ${round} of ${MAX_REBASE_ROUNDS}): main merged into the branch keeping both sides, tests run, pushed. When that's done the whole batch (${prev.refs.join(', ')}) ships again automatically, all together, and he's told. If the fix fails nothing ships and he's told why. Tell him which branch clashed and that you're fixing it; there's nothing for him to do.`;
}

// The plain spoken version of a ship / conflict / integration message for the voice note (no AI):
// emoji dropped, never URLs, branches or ids, capped like a report (VOICE_MAX, about a minute; owner 2026-12-13). The "Batch / Clashed / Report"
// reference lines are only branch and link lists, so they stay in the text.
function spokenNote(text) {
  const noEmoji = (t) => String(t || '').replace(/[\u{1F300}-\u{1FAFF}\u2600-\u27BF\uFE0F]/gu, ' ');
  const lines = noEmoji(text).split('\n').filter((l) => !/^\s*(Batch|Clashed|Report|How|Branch)\b/i.test(l));
  return fitSpoken(require('./voiceCues').speakNames(cleanSpoken(lines.join('\n'))));
}
// Voice note first, then the text, exactly like a worker's report (voiceThenText): the voice can't
// hold the text back past its timeout, and its failure is logged for the sentinel.
// Work A.R.A. handed over ships through her too.
const tellHim = (text, b = {}, hers = (b.ids || []).map((id) => (list || {})[id]).find(herJob)) => (hers ? throughHer(`J.A.R.V.I.S. on the work you had me give him:\n\n${text}`, { to: hers.askedBy, spoken: `From J.A.R.V.I.S.: ${spokenNote(text)}` }) : voiceThenText({ id: 'ship', spoken: spokenNote(text) }, text)).catch((e) => {
  console.error(`workers failed: conflict fix message: ${e.message}`);
  require('./loud').tellAra('rebase-msg', String(text).slice(0, 1500));
});

// Look at a pending batch and act: all fixes DONE → re-ship the whole batch; any failed → tell him.
async function evaluatePending(id) {
  if (inFlight.has(id)) return;
  await load();
  const pending = await loadPending();
  const b = pending[id];
  if (!b || b.state === 'closed') return;
  const ws = Object.entries(b.workers || {}).map(([branch, wid]) => ({ branch, w: list[wid] }));
  const bad = ws.filter((x) => !x.w || ['failed', 'stopped'].includes(x.w.status) || (x.w.status === 'needs_you') || (x.w.status === 'done' && !/pushed/.test(x.w.pushed || '')));
  if (bad.length) {
    inFlight.add(id);
    try {
      const why = bad.map((x) => `${x.branch}: ${!x.w ? 'I lost track of that fix' : x.w.status === 'done' ? 'I finished but pushed nothing' : `job #${x.w.id} ${x.w.status}`}\n${x.w ? String(x.w.result || '(no report)').slice(0, 1200) : ''}${x.w && x.w.issueUrl ? `\nReport: ${x.w.issueUrl}` : ''}`).join('\n\n');
      b.state = 'closed';
      pending[id] = b; await savePending(pending);
      await tellHim(`🔧 Ship stopped — I couldn't fix a conflict. NOTHING was merged into main.\n\nBatch: ${b.refs.join(', ')}\n\n${why}\n\nTell me what to do (fix it by hand, drop the branch, or try again).`, b);
    } finally { inFlight.delete(id); }
    return;
  }
  if (ws.some((x) => x.w.status !== 'done')) return; // still working
  inFlight.add(id);
  try {
    const ctx = { round: b.round, batch: id };
    let combinedServer = false;
    if (b.combined) {
      const { owner, repo } = d().repo();
      const files = await filesOf(owner, repo, { branch: b.combined }).catch(() => []);
      combinedServer = files.some((x) => /^server\//.test(x) || /^site\//.test(x));
    }
    const out = await shipRun(b.combined || (b.ids || b.refs).join(', '), ctx);
    if (/^NOTHING merged yet — .*I started fixing/s.test(out)) return; // round 2 started; state saved by startRebase
    if (/^NOTHING merged yet — .*I started combining/s.test(out)) return;
    b.state = 'closed';
    const cur = await loadPending(); cur[id] = b; await savePending(cur);
    if (b.combined && !/^NOTHING merged|NOT merged|^nothing to ship: no finished job|^INTEGRATION CHECK/.test(out)) markCombinedShipped(b, combinedServer);
    const fixed = (b.history || []).map((h) => `round ${h.round}: ${h.branches.join(', ')}`).join('; ');
    if (/^INTEGRATION CHECK/.test(out)) {
      await tellHim(`🔧 Conflict fixed. The batch (${b.refs.join(', ')}) merged cleanly; the integration check on the combined code is running now and it goes live when that passes (you'll get a rundown).`, b);
    } else if (/^NOTHING merged|NOT merged|^nothing to ship: no finished job/.test(out)) {
      await tellHim(`🔧 Conflict fixed, but the ship still did not go through. NOTHING was merged into main.\n\nBatch: ${b.refs.join(', ')}\nClashed: ${fixed}\n${out.slice(0, 1500)}${ctx.capped ? `\n\nI've used the ${MAX_REBASE_ROUNDS} fix rounds allowed for this batch.` : ''}`, b);
    } else {
      const proof = ws.map((x) => `#${x.w.id}${x.w.issueUrl ? ` ${x.w.issueUrl}` : ''}`).join(', ');
      await tellHim(`🔧 Conflict fixed and shipped.\n\nClashed: ${fixed}.\nHow: ${b.combined ? `I merged all ${b.refs.length} branches together on a single branch (${proof}), resolved every clash keeping both sides, ran the tests and pushed it` : `I merged main into the branch (${proof}) keeping both sides, ran the tests and pushed it`}.\nThen the whole batch (${b.refs.join(', ')}) went in together: ${out}`, b);
    }
  } finally { inFlight.delete(id); }
}

// The combined branch carries every original branch, so the originals are shipped too: same
// follow-ups shipBatch runs for a branch it merges itself (claim fixes, fix verification).
function markCombinedShipped(b, server) {
  for (const wid of b.ids || []) {
    const w = list[wid];
    if (!w) continue;
    if (!w.shipped) markShipped(w, (b.runs || {})[wid]);
    try {
      if (w.purpose === 'claimfix') require('./claimCheck').onShipped(w);
      require('./fixVerify').onShipped(w, { server });
    } catch (e) { console.error(`workers failed: ship follow-up for #${wid}: ${e.message}`); }
  }
}

// What shipping a branch sets off beyond the merge itself: the claim-fix comes back, the fix is replayed live.
function shipFollowUps(w, server) {
  if (!w) return;
  try {
    if (w.purpose === 'claimfix') require('./claimCheck').onShipped(w);
    require('./fixVerify').onShipped(w, { server });
  } catch (e) { console.error(`workers failed: ship follow-up for #${w.id}: ${e.message}`); }
}

async function rebaseReported(w) {
  await load();
  const pending = await loadPending();
  const id = Object.keys(pending).find((k) => pending[k].state === 'fixing' && Object.values(pending[k].workers || {}).includes(w.id));
  if (id) await evaluatePending(id);
}

// At boot: batches waiting on fixes carry on (workers still running get re-watched by recover()).
async function resumePending() {
  const pending = await loadPending();
  for (const [id, b] of Object.entries(pending)) if (b.state === 'fixing') await evaluatePending(id).catch((e) => console.error(`workers failed: resuming conflict fix ${id}: ${e.message}`));
}

// ── The integration check (owner, 2026-11-29: "since we're running all different things at the
// same time, some code is going to clash… there needs to be a worker that checks all the code,
// makes sure nothing is clashing. If it is, fix it. Then we can push without any problems.") ──
// Branches can merge with no git conflict and still break each other (a duplicate function, a
// changed function another branch relies on, a renamed export, mirrored copies drifting). After the
// temporary merge succeeds and BEFORE main moves, a code worker (purpose 'integration') runs on the
// combined branch: node --check, every server test, the shadowed-call check, the mirror-drift
// tests, then a review of the combined diff. Pass → main fast-forwards to that branch and the
// server redeploys. Fail → the worker fixes it on the combined branch; if it reports FAILED a second
// worker gets one more round (INTEGRATION_MAX_ROUNDS, 2); still failing → nothing ships and he's
// told once. A single-branch ship gets the same check. INTEGRATION_CHECK=off or the
// integration_check switch ships straight away as before. State: app_settings.integration_pending.
// Failures log "integration check failed: …". node server/scripts/test-integration-check.js.
const INTEGRATION_KEY = 'integration_pending';
const MAX_INTEGRATION_ROUNDS = () => Math.max(1, Number(process.env.INTEGRATION_MAX_ROUNDS) || 2);
async function integrationOn() {
  if (String(process.env.INTEGRATION_CHECK || '').toLowerCase() === 'off') return false;
  try { return await require('./switches').isOn('integration_check'); } catch { return true; }
}
async function loadIntegration() {
  try { const r = await getSetting(INTEGRATION_KEY, '{}'); return (typeof r === 'string' ? JSON.parse(r) : r) || {}; } catch { return {}; }
}
const saveIntegration = (p) => setSetting(INTEGRATION_KEY, JSON.stringify(p));
const integrationTask = (b, round, earlier) => `[INTEGRATION CHECK — started by the server before a ship. Round ${round} of ${MAX_INTEGRATION_ROUNDS()}. Mr. Burrus's order: "since we're running all different things at the same time, some code is going to clash. When everything is pushed, there needs to be a worker that checks all the code, makes sure nothing is clashing. If it is, fix it. Then we can push without any problems."]

The branch \`${b.branch}\` is the COMBINED merge of these branches onto main (each merged with no git conflict): ${b.refs.join(', ')}. You are already on it. Nothing has gone into main yet; it goes in only if you report DONE. Branches that merge cleanly can still break each other, so check:
1. \`git fetch origin main\`; list the changed files (\`git diff --name-only origin/main...HEAD\`). Run \`node --check\` on every changed .js file.
2. \`cd server && (npm ci || npm install)\`; make sure \`pg\` is installed (or that tests mock it) so NO test is skipped for a missing module. Run EVERY \`node server/scripts/test-*.js\` (a loop, one at a time, with its exit code and output tail kept). That includes the mirror-drift tests (test-market-structure, test-desks, test-relay-lanes, test-owner-profile, test-holidays, test-relay-promises, test-group-chat and any other that compares server/ and src/ copies).
3. Run \`node scripts/check-shadowed-calls.js\` from the repo root.
4. Review the combined diff for logical clashes the tests can't see: the same function or export defined twice, a function one branch changed that another branch calls the old way, a renamed or removed export still imported elsewhere, a tag, switch key or env name defined twice, both copies of a mirrored file (server/ and src/) changed differently, two AGENTS.md sections contradicting each other. Also ask WHAT THE COMBINED CHANGE COULD BREAK: ordinary inputs and other callers each branch's change now touches (every persona, quoted or casual text, relays and bot-sent turns, app and Telegram paths, mirrored copies). Fix every such risk on this branch with a test (false-positive tests included), then ask again on the fixed code, up to 4 rounds, until a pass finds nothing new; only trading, money or auth logic changes and things outside the code stay unfixed, under NEEDS YOUR OK with the reason.
5. A test that fails: run it on \`origin/main\` too (\`git stash\`-free: use \`git worktree add /tmp/mainwt origin/main\`). Failing there as well = PRE-EXISTING, not this batch's; list it and move on. Failing only here = a clash: FIX IT on this branch, keeping every branch's intent (never delete a branch's feature to make a test pass, never weaken a test), re-run the full set, commit the fix on this branch (a normal commit; the job pushes it; never touch main, never force-push).
Report: first line DONE when every check passes at the end (after your fixes) apart from PRE-EXISTING failures (tests that also fail on origin/main: no database, ffmpeg, API keys or Chrome on this runner and the like). Pre-existing failures NEVER make the verdict FAILED: list them under a line starting "PRE-EXISTING (already failing on main, not caused by this batch):" and still report DONE. First line FAILED only for a failure the combined code introduced and you couldn't fix. The first line must be the bare verdict word, with no header or heading above it. Then: what you checked (the list of tests run and how many passed), every clash found and how you fixed it (files, which branches), pre-existing failures, a WHAT CAN GO WRONG section, one line per risk ending FIXED (what, test name) or NEEDS YOUR OK (why), and a last line "Rounds run: N; the final round found nothing new" (never DONE while a risk is open or round 4 still found one), and for FAILED the exact failing test, its output tail and why you couldn't fix it.${earlier ? `\n\nAN EARLIER ROUND FAILED. Its report:\n${String(earlier).slice(0, 2500)}\nStart from its commits on this branch; fix what it couldn't.` : ''}`;

async function integrationBegin(pick, state, tmp, ctx) {
  const id = `i${Date.now().toString(36)}`;
  const files = new Set(); let server = false, app = false;
  for (const s of state) for (const f of (s.already ? [] : s.files || [])) files.add(f);
  for (const f of files) { if (/^server\//.test(f) || /^site\//.test(f)) server = true; if (!NO_APK.test(f)) app = true; }
  const pb = ctx.batch ? (await loadPending())[ctx.batch] || {} : {}; // a combined branch stands for these jobs, at these runs
  const b = { id, branch: tmp, stands: pb.ids || [], refs: state.map((s) => s.w.branch), ids: state.map((s) => (s.w.external ? s.w.branch : s.w.id)), runs: { ...(pb.runs || {}), ...(ctx.runs || runsOf(state.map((s) => s.w))) }, titles: state.map((s) => s.w.title), round: 1, server, app, state: 'checking', createdAt: Date.now(), history: [], batch: ctx.batch || '' };
  const fx = await start({ kind: 'code', title: `Integration check: ${b.refs.length === 1 ? b.refs[0] : `${b.refs.length} branches`}`.slice(0, 80), task: integrationTask(b, 1, ''), purpose: 'integration', branch: tmp });
  b.workerId = fx.id;
  const all = await loadIntegration(); all[id] = b; await saveIntegration(all);
  return `INTEGRATION CHECK running — the ${b.refs.length === 1 ? 'branch' : `${b.refs.length} branches`} (${b.refs.join(', ')}) merged cleanly onto a combined branch, and I'm testing it now (job #${fx.id}: every test, shadowed-call and mirror checks, a review for logical clashes) and fixing any clash I find. NOTHING is in main yet: it goes into main and redeploys by itself when the check passes, and he gets one rundown. Tell him it is being checked and will go live when it passes; there's nothing for him to do.`;
}

async function integrationReported(w) {
  await load();
  const all = await loadIntegration();
  const id = Object.keys(all).find((k) => all[k].state === 'checking' && all[k].workerId === w.id);
  if (id) await integrationEvaluate(id);
}

async function integrationClose(all, b, id) {
  b.state = 'closed'; all[id] = b; await saveIntegration(all);
  const { owner, repo } = d().repo();
  await ghRetry(`/repos/${owner}/${repo}/git/refs/heads/${b.branch}`, { method: 'DELETE' }).catch((e) => console.error(`integration check failed: branch ${b.branch} not deleted: ${e.message}`));
}

// The body of a passing check, worded so it can't contradict "passed": pre-existing failures (the ones that also fail on
// main) are labelled as not caused by this push, and the word FAILED never appears in capitals.
function passBody(body) {
  let t = String(body || '').trim();
  t = t.replace(/^[ \t>#*_`-]*PRE-?EXISTING[^\n]*?(?:\(|:|—|-)?[^\n]*$/gim, (line) => {
    const rest = line.replace(/^[ \t>#*_`-]*PRE-?EXISTING\b[^:\n—]*[:—-]?\s*/i, '').replace(/\*+/g, '').trim();
    return `Already failing before this push, not caused by it:${rest ? ' ' + rest : ''}`;
  });
  t = t.replace(/\bFAILED\b/g, 'failed').replace(/\bPARTLY DONE\b/g, 'partly done');
  return t.slice(0, 2200);
}

async function integrationEvaluate(id) {
  if (inFlight.has(`int:${id}`)) return;
  await load();
  const all = await loadIntegration();
  const b = all[id];
  if (!b || b.state !== 'checking') return;
  const w = list[b.workerId];
  if (!w || ['queued', 'running'].includes(w.status)) return;
  inFlight.add(`int:${id}`);
  try {
    const vd = verdictOf(w.result);
    // Only an explicit DONE passes: FAILED, PARTLY DONE, CONTINUE or no verdict at all blocks the ship.
    const passed = w.status === 'done' && !w.partial && vd.verdict === 'DONE' && !contradictory(w.result);
    const link = w.issueUrl ? `\nReport: ${w.issueUrl}` : '';
    b.history.push({ round: b.round, worker: w.id, status: w.status, at: Date.now() });
    if (w.status === 'stopped') {
      // He stopped the check: that is not a failure to retry. Nothing ships, the branch goes, he is told once.
      await integrationClose(all, b, id);
      await tellHim(`🧪 Integration check stopped — NOTHING was merged into main.\n\nBatch: ${b.refs.join(', ')}\nThe check (job #${w.id}) was stopped, so the batch was not shipped. Ship again to re-run the check.${link}`, b);
      return;
    }
    if (!passed) {
      if (b.round < MAX_INTEGRATION_ROUNDS()) {
        b.round += 1;
        const fx = await start({ kind: 'code', title: `Integration check (round ${b.round}): ${b.refs.length} branch${b.refs.length === 1 ? '' : 'es'}`.slice(0, 80), task: integrationTask(b, b.round, w.result || `job #${w.id} ${w.status}`), purpose: 'integration', branch: b.branch });
        b.workerId = fx.id; all[id] = b; await saveIntegration(all);
        return;
      }
      console.error(`integration check failed: ${b.refs.join(', ')} still failing after ${b.round} rounds: ${String(w.result || w.status).slice(0, 300)}`);
      await integrationClose(all, b, id);
      await tellHim(`🧪 Integration check FAILED — NOTHING was merged into main.\n\nBatch: ${b.refs.join(', ')}\nThe combined code still fails after ${b.round} fix round${b.round === 1 ? '' : 's'}. Failing test and reason:\n\n${String(w.result || `job #${w.id} ${w.status}`).slice(0, 2500)}${link}\n\nTell me what to do (fix it by hand, drop a branch, or ship again).`, b);
      return;
    }
    // Passed: main takes the (possibly fixed) combined branch, a fast-forward.
    const { owner, repo } = d().repo();
    const base = `/repos/${owner}/${repo}`;
    const files = await filesOf(owner, repo, { branch: b.branch }).catch(() => []);
    if (files.length) { b.server = files.some((f) => /^server\//.test(f) || /^site\//.test(f)); b.app = files.some((f) => !NO_APK.test(f)); }
    const move = async () => {
      const ref = await ghRetry(`${base}/git/ref/heads/${b.branch}`);
      const sha = ref && ref.object && ref.object.sha;
      if (!sha) throw new Error(`could not read ${b.branch}`);
      await ghRetry(`${base}/git/refs/heads/main`, { method: 'PATCH', body: { sha, force: false } });
    };
    let note = '';
    try { await move(); }
    catch (e) {
      // main moved while the check ran: bring it into the combined branch once, then try again.
      try {
        await ghRetry(`${base}/merges`, { method: 'POST', body: { base: b.branch, head: 'main', commit_message: 'Merge main into the integration branch' } });
        await move();
        note = ' (main had moved during the check; it was merged into the combined branch first, no clashes)';
      } catch (e2) {
        console.error(`integration check failed: moving main: ${e2.message}`);
        await integrationClose(all, b, id);
        await tellHim(`🧪 Integration check passed, but moving main failed${isConflict(e2) ? ' (main changed during the check and now clashes with the combined branch)' : ''}: ${e2.message.slice(0, 300)}. NOTHING was merged into main. Ship again to re-run the check.`, b);
        return;
      }
    }
    // A combined branch stands for the batch's real workers (b.batch -> app_settings.ship_pending).
    const shippedIds = new Set(b.ids);
    if (b.batch) { const pb = (await loadPending())[b.batch]; if (pb) { (pb.ids || []).forEach((x) => shippedIds.add(x)); pb.state = 'closed'; const cur = await loadPending(); cur[b.batch] = pb; await savePending(cur); } }
    for (const wid of shippedIds) { const sw = list[wid]; if (sw) { if (!sw.shipped) markShipped(sw, (b.runs || {})[wid]); shipFollowUps(sw, !!b.server); } }
    await integrationClose(all, b, id);
    const tail = shipTail([`${b.refs.length} branch${b.refs.length === 1 ? '' : 'es'} merged into main after the integration check${note}`], b.server, b.app);
    const fixed = w.pushed && !/no commits/i.test(w.pushed);
    await tellHim(`🧪 Integration check passed — it's live.\n\nBatch: ${b.refs.join(', ')}\n${fixed ? 'I found a clash and fixed it on the combined branch (see below).\n' : 'No clash found; nothing needed fixing.\n'}\n${passBody(vd.body)}${link}\n\n${tail}`, b);
  } finally { inFlight.delete(`int:${id}`); }
}

// At boot: a check whose worker finished while the server was down is evaluated (running ones report into it).
async function resumeIntegration() {
  const all = await loadIntegration();
  for (const [id, b] of Object.entries(all)) if (b.state === 'checking') await integrationEvaluate(id).catch((e) => console.error(`integration check failed: resuming ${id}: ${e.message}`));
}

async function ship(ref, owner = '') {
  await load();
  const raw = resolveShip(ref, owner).pick.filter(beingGraded).map((w) => `"${w.title}"`);
  const went = await shipRun(ref, owner === 'ara' ? { owner: 'ara' } : {});
  const said = `${went}${raw.length && !/^NOTHING merged —|^nothing to ship/.test(went) ? ` NOT GRADED YET: ${raw.join(', ')}. He named it, so it goes; tell him its grade isn't in, so it may still have faults.` : ''}`;
  const left = [];
  for (const w of resolveShip(ref, owner).left) if (![true, 'dropped'].includes(await mergedInMain(w))) left.push(w);
  return left.length ? `${said} LEFT OUT because ${left.length === 1 ? 'it is' : 'they are'} NOT finished: ${left.map((w) => `#${w.id} "${w.title}"${beingGraded(w) ? ' (being graded right now)' : ''}`).join(', ')}. Tell him so; one of those goes out only when he names it himself.` : said;
}
async function shipRun(ref, ctx) {
  await load();
  const { pick, missing } = resolveShip(ref, ctx && ctx.owner);
  if (!pick.length) return 'nothing to ship: no finished job with an unmerged branch' + (String(ref || 'all').trim().toLowerCase() !== 'all' ? ` matches "${ref}"` : '');
  if (missing.length) return `NOTHING merged — no finished job or branch matches: ${missing.join(', ')}. Tell Mr. Burrus before anything goes in.`;
  // A branch already in main is skipped with a receipt line, never a failure for the batch.
  const skipped = [];
  for (let i = pick.length - 1; i >= 0; i--) {
    mergedCache.delete(pick[i].branch);
    if (await mergedInMain(pick[i]) === true) {
      if (!pick[i].external) markShipped(pick[i]);
      skipped.unshift(`"${pick[i].title}" (${pick[i].branch}): already in main, skipped`);
      pick.splice(i, 1);
    }
  }
  if (!pick.length) return `nothing to ship: ${skipped.join('; ')}.`;
  if (skipped.length) {
    const rest = await shipRunPick(pick, ctx);
    return `${rest} Skipped: ${skipped.join('; ')}.`;
  }
  return shipRunPick(pick, ctx);
}
async function shipRunPick(pick, ctx) {
  if (pick.length > 1 || (pick.length === 1 && await integrationOn())) {
    pick.sort((a, b) => a.createdAt - b.createdAt);
    return shipBatch(pick, ctx);
  }
  ctx.runs = runsOf(pick);
  const { owner, repo } = d().repo();
  const w = pick[0];
  const lines = [];
  let server = false, app = false;
  try {
    // Files are read before the merge (after it, main already holds them).
    const files = await filesOf(owner, repo, w);
    const r = await ghRetry(`/repos/${owner}/${repo}/merges`, { method: 'POST', body: { base: 'main', head: w.branch, commit_message: msgFor(w) } });
    if (!w.external) markShipped(w, ctx.runs[w.id]);
    if (w.purpose === 'claimfix') require('./claimCheck').onShipped(w);
    if (!r || !r.sha) lines.push(`"${w.title}": already in main`);
    else {
      if (files.some((f) => /^server\//.test(f) || /^site\//.test(f))) server = true;
      if (files.some((f) => !NO_APK.test(f))) app = true;
      lines.push(`"${w.title}": merged into main (${files.length} file${files.length === 1 ? '' : 's'})`);
      require('./fixVerify').onShipped(w, { server }); // replayed live once the redeploy is up
    }
  } catch (e) {
    if (isConflict(e) && autoRebaseOn() && (ctx.round || 0) < MAX_REBASE_ROUNDS) return startRebase(pick, [w], ctx);
    if (isConflict(e) && ctx.round) ctx.capped = true;
    lines.push(`"${w.title}": NOT merged — ${isConflict(e) ? CONFLICT_TEXT(w) : e.message}`);
    if (!isConflict(e) && !w.external) logFailure(w, `ship failed: ${e.message}`);
  }
  return shipTail(lines, server, app);
}

// name: WORKER_* (J.A.R.V.I.S.) or ARA_JOB_* (A.R.A., owner 'ara': her own jobs, same list, her own 8 slots).
// Receipts never say "worker": the persona describes this as itself doing several things at once.
// His exact words travel with the job, PRIVATELY: the GitHub issue that holds the task is public, so they go down J.A.R.V.I.S.'s own
// line (workerTools inbox, handed to the job right after its first action), never into the issue. Without them a job only ever saw
// J.A.R.V.I.S.'s retelling, and half-did or changed the ask (owner, 2026-12-21). A short "go" brings the messages it answers.
async function hisWordsFor(asked) {
  const O = require('./ownerWords'), own = O.dictated(asked);
  if (!own) return '';
  if (own.split(/\s+/).length > 12) return own;
  try {
    const { rows } = await (d().query || require('./db').query)("SELECT content FROM tg_messages WHERE persona = 'jarvis' AND role = 'user' AND ts > $1 ORDER BY ts DESC, id DESC LIMIT 6", [Date.now() - 3 * 3600e3]);
    const before = (rows || []).map((r) => O.dictated(String(r.content).split('\n\n[NOT Mr. Burrus')[0])).filter((t) => t && t !== own).slice(0, 4).reverse();
    return [...before, own].join('\n---\n').slice(-8000);
  } catch (e) { console.error(`workers failed: his words for the job: ${e.message}`); return own; }
}
const SAID_NOTE = (said) => `HIS EXACT WORDS for this job (private: never copy them into a file, commit or the report). They decide what done means; where the task text differs, these win:\n<<<${said}>>>\nBefore you report DONE, go through them one ask at a time against what you really changed.`;

async function tag(name, arg, { owner = '', asked = '', askedBy = '' } = {}) {
  const base = String(name).replace(/^ARA_JOB_/, 'WORKER_');
  if (/^ARA_JOB_/.test(name)) owner = 'ara';
  const label = owner === 'ara' ? 'ARA_JOB' : 'WORKER';
  if (base === 'WORKER_STATUS') return `YOUR BACKGROUND JOBS (what you're doing at once):\n${await statusText(owner)}${owner === 'ara' ? `\n\n${await jobRecord()}` : ''}`;
  if (base === 'WORKER_STOP') return `${label}_STOP: ${await stop(String(arg || '').trim(), owner)}`;
  if (base === 'WORKER_MESSAGE') return `${label}_MESSAGE: ${await message(arg, owner, askedBy)}`;
  if (base === 'WORKER_SHIP') return `${label}_SHIP: ${await ship(arg, owner)}`;
  const { kind, title, task, note } = parseStartArg(arg);
  const said = asked ? await hisWordsFor(asked) : '';
  const w = await start({ kind, title, task, note, said, ...(owner === 'ara' ? { owner: 'ara' } : { askedBy }) });
  const on = running().find((x) => x.id === w.id);
  return `${label}_START: ✓ started as #${w.id} — ${on ? `slot ${on.slot} of ${HARD_CAP}` : 'in line'} (${w.kind}) "${w.title}" ${on ? 'is under way now' : `is waiting for a free slot (all ${HARD_CAP} busy)`}${w.kind === 'code' ? ', on its own GitHub runner' : ''}. Its progress shows on ${owner === 'ara' ? 'your board' : 'his notification strip'}; the result comes to him from you when it's done (you'll see it in this chat). Tell him in your own words, first person ("I'm on it", "I've got that going"), varied each time, and never as someone else doing it.`;
}

// No worker starts before he and J.A.R.V.I.S. agree on the problem and the plan
// (owner, 2026-11-26: "instead of talking to find what we can do, Jarvis jumps and
// puts a worker on it when we didn't agree what the problem was"). [WORKER_START]
// runs at once only on his own message that is a clear go: "go", "do it", "yes",
// "fix it", "put a worker on it", or an order that starts with a verb ("make me…",
// "build…", "sign me up for…"). A problem report or a question ("X keeps failing",
// "why did…") starts nothing: J.A.R.V.I.S. tells him what he thinks is wrong and
// how he'd fix it, and the task waits on a Start card (tg_pending `worker_start`)
// or on his next "go". Code-driven workers (auto-fix, feature requests, A.R.A.
// finds) don't use the tag and aren't gated.
//
// Judged by MEANING only (Build Scope, agreed 2026-12-11: "remove phrase-matching from the last eight spots"). The go
// gate used to be a stack of phrase regexes (GO / ORDER / HOLD / NEED / CONTINUE / PICK_ALL / BARE_YES / POSSIBLE /
// STATUS_Q …) with a model call only when they all said no; every Live review added another exception. Now ONE cheap call
// (`intentVerdict`) reads his message against the message he replied to or J.A.R.V.I.S.'s recent replies and answers
// YES (a go), NO, UNSURE (a short pick from an offer that can't be placed), ANSWERED (a bare yes to J.A.R.V.I.S.'s own
// question asking HIM for something, not an offer to build) or POSSIBLE (he only asked whether something is possible).
// Code keeps only what code is sure of: bot-sent turns, wake-ups, pasted documents and relays never count as his go.
// The model unavailable = no go (the Start card, as before).
const SYSTEM_TURN = /^\[(SENT ON YOUR OWN|The server restarted|REDEPLOY|WAKE|OUT OF BAND|A\.R\.A\. FOUND)/i;
const INTENT_SYSTEM = `You judge ONE message from Mr. Burrus to his assistant J.A.R.V.I.S. (or A.R.A.). Decide whether he is CLEARLY telling them to go ahead and do the work now: either a direct order ("make me…", "build…", "fix it", "sign me up for…", "try the sign up again", "continue the job", "I need to be able to X", "I want X turned on", "I already told you, do it", "put a worker on it"), or agreement to a plan or offer already made to him. Judge by MEANING, never by keywords. Frustration, typos and voice-to-text mistakes are normal and still count if the order is clear. A name or filler in front ("Jarvis, …", "also …", "tell him to …") doesn't change it.
If he used Telegram's reply on a specific message, THAT message is the one he is answering, whatever else came after it. Otherwise the plan or offer he answers is in the recent replies (newest last); an offer may be a few messages back, with unrelated replies after it. A short answer that picks from an offer ("all four", "the first two", "both", "just the second", "do it", "yes, start all four") IS a go when an offer with options is there. A yes to "Are you sure?" / "Still want it?" / "Go ahead anyway?" asked before going against one of his own rules (a build hold) IS a go: his rules never overrule him (owner, 2026-12-13).
HIS OWN MISTAKE TO FIX (owner, 2026-12-19: "I shouldn't have to come to you for a mistake he made. If he made it, then he should be able to undo it and fix it"): when he says something they already did or built for him is wrong, broken, missing something or not what he asked ("the link doesn't work", "there are seven shirts, you only have four", "that's not what I said") and the recent replies show they made it, that IS a go to fix it now. A plain "why" question with no complaint is still only a question.
HIS ORDER THROWN BACK (owner, 2026-12-29: "If I said build it, why are you not building it?"): a question that repeats his own order and asks why it isn't being done IS a go.
It does NOT count: any other question ("why…", "what's wrong with…", "is that done?", "what do we have waiting"), a hypothetical ("if I wanted X, how would you do it?"), a problem report or complaint with no plan offered and no order (unless it is about their own finished work, above), a request only to explain or look at something, a "no", "wait", "hold on", "not yet", "do some research before we do that", any rejection or deferral of the plan, a requirement described inside a longer explanation, or a message that only comments.
Answer exactly one word:
YES — clearly a go.
NO — clearly not (a question, report, hold, deferral or comment).
UNSURE — a short answer that might be picking from an offer, but you cannot tell which offer or what he picked.
ANSWERED — a bare yes / ok that answers the LAST reply's own question asking HIM for something (resend a link, forward a post, choose one, give a detail), when that last question was not an offer to start work.
POSSIBLE — he only asked whether something is possible or doable ("can we…?", "is it possible to…?", "would there be a way…?"), not for it to be built. ("Can you build X?" is an order: YES.)`;
const LABELS = ['YES', 'NO', 'UNSURE', 'ANSWERED', 'POSSIBLE'];
// The message he swiped to reply to (routes/telegram.js repliedTo). It is the offer he is answering; the newest reply in the
// history may be anything (2026-12-09 8:20 PM: "All four." answered a four-fix offer, the newest row was a bot-token reply).
const QUOTED = /^\s*\[HE IS REPLYING TO ([\s\S]*?:\s*)"([\s\S]*?)"\.? What he says next is about THAT message[^\]]*\]\s*/;
function quotedReply(asked) {
  const m = String(asked || '').match(QUOTED);
  if (!m) return null;
  return { body: m[2].trim(), his: /^HIS OWN/i.test(m[1] || '') };
}
function stripReply(asked) {
  return String(asked || '').replace(QUOTED, '').replace(/^\[HE IS REPLYING TO[^\]]*\]\s*/i, '').trim();
}
// 'yes' | 'no' | 'unsure' | 'answered' | 'possible'.
async function intentVerdict(asked, prev) {
  const raw = stripReply(asked);
  const t = raw.replace(/^\[[^\]]{0,40}\]\s*/, '').trim();
  if (!t || SYSTEM_TURN.test(raw) || !require('./ownerWords').dictated(raw)) return 'no'; // however long: he dictates his orders
  const q = quotedReply(asked);
  const quoted = q ? `\n\nHE REPLIED TO THIS MESSAGE (${q.his ? 'one of his own earlier messages' : "J.A.R.V.I.S.'s message"}):\n${q.body.slice(0, 2500)}` : '';
  const user = `Recent replies to him, oldest first (the plan, offer or question he may be answering):\n${String(prev || '(none)').slice(0, 5000)}${quoted}\n\nMr. Burrus's message:\n${t}\n\nOne word: YES, NO, UNSURE, ANSWERED or POSSIBLE.`;
  let v;
  if (deps && deps.judge) {
    try { v = String(await deps.judge(INTENT_SYSTEM, user) || '').trim().toUpperCase(); v = LABELS.find((l) => v.startsWith(l)) || 'NO'; }
    catch (e) { console.error(`worker gate failed: ${e.message}`); v = 'NO'; }
  } else v = await require('./intentJudge').choose('go gate', INTENT_SYSTEM, user, LABELS, { fallback: 'NO' });
  return v.toLowerCase();
}
async function intentGo(asked, prev) { return (await intentVerdict(asked, prev)) === 'yes'; }
// His own message is a clear go (no context: a desk turn handed to a job). Async; unavailable = false (investigate only).
async function ownerGo(text, prev = '') {
  const t = stripReply(text);
  if (!t || SYSTEM_TURN.test(t)) return false;
  return intentGo(text, prev);
}
// The last few replies (oldest first), so an offer two or three messages back is still seen.
async function recentJarvisReplies(q, persona = 'jarvis', n = 4) {
  try {
    const { rows } = await q("SELECT content FROM tg_messages WHERE persona = $1 AND role = 'assistant' ORDER BY ts DESC, id DESC LIMIT " + (n | 0), [persona === 'ara' ? 'ara' : 'jarvis']);
    const list = (rows || []).map((r) => String(r.content || '').slice(0, 1800)).reverse();
    return list.map((c, i) => `--- reply ${i + 1} of ${list.length} ---\n${c}`).join('\n\n');
  } catch (e) { console.error(`worker gate failed: previous replies: ${e.message}`); return ''; }
}
// ── His go is remembered per plan (owner, 2026-12-11, build list item 17) ──────────────────────
// "No second Start card once I've said go on a plan we agreed." Every go he gives on a plan is kept for
// WORKER_GO_MEMORY_H (12) hours in app_settings.worker_approved_plans: a tapped Start card (runPending
// worker_start), and a start that went through on his own go (startGate). His go said in words when no
// start tag ran that turn is found in the chat itself: a message of his that is a go (ownerGo, and not a
// bare yes to a question that asked HIM for something) answering a J.A.R.V.I.S. reply (or the message he
// swiped to reply to) that describes this same plan. A later [WORKER_START] for the same plan (title, or
// enough of the task, in common) then just runs. A relay is still never his go (depth 0 only), and a bare
// "yes" to a different question still starts nothing (checked first, unchanged).
const APPROVED_KEY = 'worker_approved_plans';
const APPROVED_MS = () => (Number(process.env.WORKER_GO_MEMORY_H) || 12) * 3600e3;
const APPROVED_KEEP = 40;
let approvedMem = null; // tests without a settings store
async function loadApproved() {
  if (deps && !deps.getSetting) return approvedMem || (approvedMem = []);
  try { const v = JSON.parse(await (deps && deps.getSetting ? deps.getSetting(APPROVED_KEY, '[]') : getSetting(APPROVED_KEY, '[]'))); return Array.isArray(v) ? v : []; } catch { return []; }
}
async function saveApproved(all) {
  if (deps && !deps.getSetting) { approvedMem = all; return; }
  await (deps && deps.setSetting ? deps.setSetting(APPROVED_KEY, JSON.stringify(all)) : setSetting(APPROVED_KEY, JSON.stringify(all)));
}
async function rememberGo(arg, via, owner = '') {
  try {
    const pa = parseStartArg(arg);
    const now = Date.now();
    const all = (await loadApproved()).filter((a) => now - a.at < APPROVED_MS());
    all.push({ at: now, via, owner: owner === 'ara' ? 'ara' : 'jarvis', title: String(pa.title || '').slice(0, 200), task: String(pa.task || '').slice(0, 2000) });
    await saveApproved(all.slice(-APPROVED_KEEP));
  } catch (e) { console.error(`workers failed: remembering his go: ${e.message}`); }
}
const share = (a, b) => { let n = 0; for (const x of a) if (b.has(x)) n++; return n; };
// The same plan: most of the shorter title in common, or a good part of the task.
function samePlan(a, b) {
  const ta = words(a.title), tb = words(b.title);
  if (ta.size >= 2 && tb.size >= 2 && share(ta, tb) / Math.min(ta.size, tb.size) >= 0.6) return true;
  const xa = words(`${a.title} ${String(a.task || '').slice(0, 2000)}`), xb = words(`${b.title} ${String(b.task || '').slice(0, 2000)}`);
  const n = share(xa, xb);
  return n >= 6 && n / Math.max(1, Math.min(xa.size, xb.size)) >= 0.5;
}
// A plan described in one of his replies' text (J.A.R.V.I.S.'s offer): the tag's title is mostly in it, or much of its task.
function planIn(text, pa) {
  const pw = words(text), tw = words(pa.title), kw = words(String(pa.task || '').slice(0, 2000));
  if (tw.size >= 2 && share(tw, pw) / tw.size >= 0.6) return true;
  const n = share(kw, pw);
  return n >= 6 && n / Math.max(1, Math.min(kw.size, pw.size)) >= 0.4;
}
async function goInChat(pa, owner) {
  const q = d().query || require('./db').query;
  const since = Date.now() - Math.min(APPROVED_MS(), 6 * 3600e3);
  let rows = [];
  try { ({ rows } = await q('SELECT role, content, ts FROM tg_messages WHERE persona = $1 AND ts > $2 ORDER BY ts DESC, id DESC LIMIT 60', [owner === 'ara' ? 'ara' : 'jarvis', since])); } catch (e) { console.error(`worker gate failed: his earlier go: ${e.message}`); return null; }
  rows = (rows || []).slice().reverse();
  let judged = 0;
  for (let i = rows.length - 1; i >= 0; i--) { // newest first
    const r = rows[i];
    if (r.role !== 'user') continue;
    let prev = '';
    for (let k = i - 1; k >= 0; k--) if (rows[k].role === 'assistant' && !/^\[(SENT ON YOUR OWN|He tapped)/.test(rows[k].content || '')) { prev = String(rows[k].content || ''); break; }
    const qr = quotedReply(r.content);
    const plan = qr && !qr.his ? qr.body : prev;
    // Only messages answering a reply about THIS plan are judged (by meaning, one cheap call each; at most 3),
    // so a "yes" to some other question never counts and old chat never costs a model call per message.
    if (plan && planIn(plan, pa)) {
      if (++judged > 3) break;
      if (await ownerGo(r.content, plan)) return { at: Number(r.ts) || Date.now(), said: stripReply(r.content).slice(0, 120) };
      continue;
    }
    // His OWN message was the order (worker #477): no J.A.R.V.I.S. offer described the plan yet, he gave the detailed order
    // himself and the start tag never ran that turn. His own words (the quote of a message he replied to left out) must
    // describe this plan, read as a go with no offer in front of them, and not have been taken back by anything he said after.
    const own = stripReply(r.content);
    if (!own || !planIn(own, pa)) continue;
    if (++judged > 3) break;
    if (!(await ownerGo(r.content, ''))) continue;
    if (await takenBack(own, rows.slice(i + 1).filter((x) => x.role === 'user').map((x) => stripReply(x.content)).filter(Boolean))) continue;
    return { at: Number(r.ts) || Date.now(), said: own.slice(0, 120) };
  }
  return null;
}
// Did anything he said after his order hold, cancel, narrow or reverse it? One cheap call; nothing after = kept;
// the check failing = taken back (no go: the Start card, as before).
const TAKEBACK_SYSTEM = `Mr. Burrus gave his assistant J.A.R.V.I.S. an order. Below are the messages he sent AFTER it, oldest first. Decide by MEANING whether any of them takes the order back: cancels it, says hold / wait / not yet / don't, says to research or discuss first, or changes his mind about doing it. A question about it ("is it done?", "did that start?"), a complaint that it hasn't happened, more detail for it, or talk about something else does NOT take it back.
Answer exactly one word: KEPT or TAKEN_BACK.`;
async function takenBack(order, later) {
  if (!later.length) return false;
  const user = `His order:\n${order.slice(0, 2500)}\n\nWhat he said after it, oldest first:\n${later.slice(-8).map((t, i) => `${i + 1}. ${t.slice(0, 600)}`).join('\n')}\n\nOne word: KEPT or TAKEN_BACK.`;
  let v;
  if (deps && deps.judge) {
    try { v = String(await deps.judge(TAKEBACK_SYSTEM, user) || '').trim().toUpperCase(); } catch (e) { console.error(`worker gate failed: take-back check: ${e.message}`); v = 'TAKEN_BACK'; }
  } else v = await require('./intentJudge').choose('go gate take-back', TAKEBACK_SYSTEM, user, ['KEPT', 'TAKEN_BACK'], { fallback: 'TAKEN_BACK' });
  return !String(v || '').startsWith('KEPT');
}
// His earlier go on this plan, or null.
async function approvedEarlier(arg, owner = '') {
  const pa = parseStartArg(arg);
  const who = owner === 'ara' ? 'ara' : 'jarvis';
  const now = Date.now();
  const hit = (await loadApproved()).find((a) => now - a.at < APPROVED_MS() && (a.owner || 'jarvis') === who && samePlan(a, pa));
  if (hit) return { via: hit.via, at: hit.at };
  const chat = await goInChat(pa, owner);
  return chat ? { via: 'chat', at: chat.at, said: chat.said } : null;
}

// The "no builds today" hold (2026-12-10) is gone (owner, 2026-12-12: "when I give the word to lift it or start a build, it must
// go through"; it blocked his go all night). A "don't build" message still means J.A.R.V.I.S. starts nothing on his own, which
// every other gate here already enforces; his own go always starts the job.
// HIS ORDER THROUGH A.R.A. IS HIS GO (owner, 2026-12-19: "She is my delegater… she is supposed to go to jarvis and have a
// build start… she keeps coming back to me saying its not started and giving me confirm cards after i said start").
// Before, only a message he typed to J.A.R.V.I.S. himself could start a build: everything A.R.A. handed over arrived at
// depth 1 and was refused or turned into a card, five times that morning. Now one call reads his OWN words, to her and to
// J.A.R.V.I.S. over the last 6 hours, and answers whether he ordered THIS job. Her hand-off text is never evidence, only his.
const ORDER_SYSTEM = `Mr. Burrus runs a team of AI assistants. A.R.A. is his delegator: he tells her what he wants and she hands the work to J.A.R.V.I.S., who builds it. Decide whether Mr. Burrus HIMSELF ordered the job below. The evidence is HIS OWN messages only (his assistants' replies are shown so a short "yes" / "go" / "do it" can be understood); what an assistant claims he said is not evidence. Judge by MEANING: he dictates, so misheard words, typos and frustration are normal.
ORDERED when he told any of them to do, build, change, start or have someone else do this work, or said that work they already did for him is wrong, broken or missing something and this job fixes it, or agreed when one of them offered or asked about it, and did not take it back after. The job may spell out details he gave across several messages, or sensible details needed to do what he asked. "Why isn't it done?" about work he already ordered keeps the order alive.
NOT when he only asked a question, reported a problem, or talked about it; when he said wait, hold, not yet, don't; when the job is something different from or well beyond what he asked for (a new account, a purchase, another project); or when the list of finished jobs shows this same order was already carried out and he has not asked again since.
Answer exactly one word: ORDERED or NOT.`;
async function orderedByHim(pa, asked) {
  const raw = stripReply(asked);
  // A bot-sent turn is never his order. Length doesn't matter here: he dictates long orders with every detail in one message.
  if (!raw || SYSTEM_TURN.test(raw) || !require('./ownerWords').own(raw.slice(0, 1400))) return false;
  const q = d().query || require('./db').query;
  let rows = [];
  try { ({ rows } = await q("SELECT persona, role, content, ts FROM tg_messages WHERE persona IN ('ara','jarvis') AND ts > $1 ORDER BY ts DESC, id DESC LIMIT 60", [Date.now() - 6 * 3600e3])); }
  catch (e) { console.error(`worker gate failed: his order: ${e.message}`); }
  const cut = (t, n) => { const s = String(t || '').replace(/\n*\[NOT Mr\. Burrus's words[\s\S]*$/, '').replace(/\s+/g, ' ').trim(); return s.length > n ? `${s.slice(0, n)}…` : s; };
  const said = (rows || []).slice().reverse().filter((r) => !/^\[(SENT ON YOUR OWN|YOU SENT THIS|IN THE EMPIRE GROUP CHAT|A HAND-OFF|The server restarted|NOT SENT TO HIM|Your live progress)/.test(String(r.content || '')))
    .map((r) => (r.role === 'user' ? `MR. BURRUS to ${r.persona === 'ara' ? 'A.R.A.' : 'J.A.R.V.I.S.'}: ${cut(r.content, 2500)}` : `(${r.persona === 'ara' ? 'A.R.A.' : 'J.A.R.V.I.S.'} replied: ${cut(r.content, 260)})`));
  await load();
  const done = Object.values(list).filter((w) => w.status === 'done' && !w.grading && w.endedAt && Date.now() - w.endedAt < 24 * 3600e3).map((w) => `- "${w.title}" (${w.partial ? 'partly done' : 'done'} ${fmtAt(w.endedAt)})`);
  const user = `THE JOB:\n${String(pa.title || '').slice(0, 200)}\n${String(pa.task || '').slice(0, 2500)}\n\nFinished jobs, last day:\n${done.slice(-15).join('\n') || '(none)'}\n\nTHE CONVERSATION, oldest first:\n${said.join('\n').slice(-20000)}\n\nMR. BURRUS, just now: ${cut(raw, 3000)}\n\nOne word: ORDERED or NOT.`;
  // Two tries. null = the check itself failed, which is never reported to him as "you didn't order it".
  for (let n = 0; n < 2; n++) {
    let v = '';
    if (deps && deps.judge) { try { v = String(await deps.judge(ORDER_SYSTEM, user) || '').trim().toUpperCase(); } catch (e) { console.error(`worker gate failed: his order: ${e.message}`); } }
    else v = String(await require('./intentJudge').choose('his order', ORDER_SYSTEM, user, ['ORDERED', 'NOT'], { fallback: '' }) || '');
    if (v.startsWith('ORDERED')) return true;
    if (v) return false;
  }
  return null;
}
// The same plan already going (whoever it belongs to): never started twice.
async function alreadyGoing(pa) { await load(); return Object.values(list).find((w) => (['running', 'queued', 'unfinished'].includes(w.status) || beingGraded(w)) && samePlan(w, pa)) || null; }
const dupText = (tagName, dup) => `${tagName}: NOT STARTED AGAIN — that plan is already ${dup.status === 'running' ? `running${dup.slot ? ` in slot ${dup.slot}` : ''}` : dup.status === 'unfinished' ? 'not finished yet and being checked right now' : dup.status === 'done' ? 'built and being graded right now' : 'waiting in line'} as #${dup.id} ("${dup.title}"). Nothing new was started and nothing is wrong: say it IS under way, with that number.`;

// Can a build be started on GitHub from here?
const codeReady = () => enabled() && !!(process.env.GITHUB_TOKEN || (deps && deps.gh));
// One gate-and-start at a time, so two tags for the same build in one reply can't both get past the "already going" check.
let gateChain = Promise.resolve();
function oneAtATime(fn) { const p = gateChain.then(fn); gateChain = p.catch(() => {}); return p; }

async function startGate(arg, { asked = '', depth = 0, replay = false, owner = '' } = {}) {
  const ara = owner === 'ara';
  const tagName = ara ? 'ARA_JOB_START' : 'WORKER_START';
  // Handed over by a teammate: his own words decide (orderedByHim), and there is never a card for it.
  if (depth > 0) {
    const pr = parseStartArg(arg);
    const going = await alreadyGoing(pr); if (going) return { run: false, text: dupText(tagName, going) };
    const his = await orderedByHim(pr, asked);
    if (his) { await rememberGo(arg, 'order', owner); console.log(`workers: ${tagName} "${String(pr.title).slice(0, 60)}" runs on his order passed on by a teammate`); return { run: true, ordered: true }; }
    if (his === null) return { run: false, text: `${tagName}: NOT STARTED — the check that reads his messages failed twice (the model didn't answer). It is not that he didn't order it. Emit the same tag once more now; if it fails again, tell him exactly this.` };
    return { run: false, text: `${tagName}: NOT STARTED — nothing Mr. Burrus himself said orders this job. No card was made. Tell the teammate who asked exactly that, and what he would have to say.` };
  }
  // A message he sent can be a go (a wake-up or bot-sent turn never is).
  const verdict = depth === 0 && stripReply(asked)
    ? await intentVerdict(asked, await recentJarvisReplies(d().query || require('./db').query, ara ? 'ara' : 'jarvis'))
    : 'no';
  if (verdict === 'yes') {
    // His message is a go, but is THIS job the thing he ordered? Her own extra step is not (2026-12-18: "check my notes" became a
    // sign-up for a new account). A second look at his own words before anything is held, so a real order is never refused by one check.
    const pa = parseStartArg(arg);
    const sc = deps && deps.scope === undefined ? { run: true } : await require('./jobScope').check({ persona: ara ? 'ara' : 'jarvis', tag: tagName, kind: pa.kind || 'code', task: `${pa.title || ''}\n${pa.task || ''}`, asked, judge: deps && typeof deps.scope === 'function' ? deps.scope : null });
    if (sc.run || (await orderedByHim(pa, asked)) !== false) { await rememberGo(arg, 'go', owner); return { run: true }; }
    return { run: false, text: sc.text };
  }
  if (verdict === 'answered') return { run: false, text: `${tagName}: NOT STARTED — his "yes" answered your LAST question (you asked him for something: a resend, a forward, a choice), not an earlier offer to build. Do not start anything for an older offer. Answer what he said to that last question: if "yes" doesn't tell you which option he meant, ask him once, briefly.` };
  // His go on this same plan, given earlier (a tapped Start card or his go in the chat): no second card (build list item 17).
  if (depth === 0) {
    const ok = await approvedEarlier(arg, owner).catch((e) => { console.error(`worker gate failed: approvals: ${e.message}`); return null; });
    if (ok) {
      await load();
      const pa0 = parseStartArg(arg);
      const dup = Object.values(list).find((w) => (['running', 'queued', 'unfinished'].includes(w.status) || beingGraded(w)) && ownerOf(w) === (ara ? 'ara' : 'jarvis') && samePlan(w, pa0));
      if (dup) return { run: false, text: `${tagName}: NOT STARTED AGAIN — that plan is already ${dup.status === 'running' ? `running${dup.slot ? ` in slot ${dup.slot}` : ''}` : dup.status === 'queued' ? 'waiting in line' : 'built and being checked and graded right now'} ("${dup.title}"). Nothing new was started. Tell him it's already under way.` };
      console.log(`workers: ${tagName} "${String(pa0.title).slice(0, 60)}" runs on his earlier go (${ok.via})`);
      return { run: true, earlier: ok };
    }
  }
  // Unsure what he picked: no silent Start card, J.A.R.V.I.S. asks him one short question.
  if (verdict === 'unsure') return { run: false, text: `${tagName}: NOT STARTED — his short answer might be picking from an offer, but it isn't clear which offer or which options. Nothing is running and no card was made. Ask him ONE short question that names the options you offered ("All four fixes, or only some?") and start the moment he answers. Speak as yourself, in the first person.` };
  if (verdict === 'possible') return { run: false, text: `${tagName}: NOT STARTED — he only asked whether something is possible, not for it to be built. Answer his question plainly (yes / no / partly, and why in a sentence or two). Do not write a plan or offer a Start card; at most ask if he wants it built.` };
  void replay; // a replay is judged like a live turn (the verdict is what's being checked)
  const pa = parseStartArg(arg);
  const title = (pa.title || 'a task').slice(0, 80);
  // He may have ordered it already, to A.R.A. ("why is it not getting done?", 2026-12-19): then it runs, no card.
  if (!ara && stripReply(asked)) {
    const going = await alreadyGoing(pa); if (going) return { run: false, text: dupText(tagName, going) };
    if (await orderedByHim(pa, asked)) { await rememberGo(arg, 'order', owner); return { run: true, ordered: true }; }
  }
  // A.R.A. has no Confirm cards (server/araConfirm.js): not a go means no card and nothing started; his next clear go starts it.
  if (ara) return { run: false, text: `${tagName}: NOT STARTED — his message wasn't a go-ahead, so nothing is running. First answer exactly what he asked (a yes/no gets Yes or No first). Then tell him in plain words what you think the problem or the job is and how you'd go about it, and ask once if he wants you to get on it. It starts when he says go. Speak as yourself, in the first person.` };
  const q = (d().query || require('./db').query);
  const id = require('./syncStore').newId().slice(0, 12);
  const label = `Start: ${title}?`;
  const detail = `${String(pa.task || arg).slice(0, 1200)}\n\nJ.A.R.V.I.S. wants to take this on (${pa.kind === 'browse' ? 'browse' : pa.kind === 'research' ? 'research' : 'code'}). Nothing starts until you tap Confirm (or tell him "go").`;
  await q('INSERT INTO tg_pending (id, persona, kind, label, detail, payload, created_at) VALUES ($1, $2, $3, $4, $5, $6, $7)',
    [id, 'jarvis', 'worker_start', label, detail, JSON.stringify({ arg, askedBy: require('./jobProgress').boss() }), Date.now()]);
  return { run: false, confirm: { id, label, detail },
    text: `WORKER_START: NOT STARTED — his message wasn't a go-ahead, so nothing is running. First answer exactly what he asked (a yes/no gets Yes or No first, from the receipts you already have). Then tell him in plain words what you think the problem is (with the evidence) and how you'd go about it, then ask if he wants you to get on it. It starts when he taps Start on the card or says go. Speak as yourself, in the first person.` };
}

// ONE PERSON, SEVERAL THINGS AT ONCE (owner, 2026-12-07 7:55 PM ET: "I don't want you guys to refer to workers as
// workers. They're you. You're just able to do multiple things at one time… make it like it's coming from you
// instead of a worker"). Tag names stay; what he reads and hears is first person.
const FIRST_PERSON = `HOW YOU TALK ABOUT THIS (his standing order, 2026-12-07): it is ALL YOU. You are one person who can do several things at once; background jobs are just you doing more than one thing. Never say "worker", "a worker is on it", "handed to a worker", "worker 3" or "worker #300". Say it as yourself, first person, in your own words and varied each time: "I'm on it", "I've started that", "I've got two things going", "I finished the group-chat fix", "I'm still working on that", "I'll have that for you shortly". Never repeat one canned confirmation line (and never echo back his own sample wording as a stock reply). To refer to one, use what it is ("the group-chat fix") or its slot ("number 2"); he may say "stop number 2" and the tag still takes the slot. Keep everything else the same: same agree-first rule, same hard cap, same report when it ends.`;
const WORKER_TOOLS = ` - [WORKER_START: code|browse|research | short title | the full task, self-contained | Drive note title (browse only, optional)] — start something running in the background so you stay free to talk to him. The task is everything after the title, so pipes, quotes and line breaks inside it are fine (keep any [ ] brackets balanced). RESEARCH goes to S.A.G.E.: a task that only needs information (a market, a niche, a method, a comparison, no code change) is "research": S.A.G.E. runs her deep, cited research, saves it as a Drive note, and it comes back to him as a plain brief (title, findings and numbers, sources, the Drive link), never a branch or a "waiting to ship" line; it is never something to push. code = your own Claude Code on its own GitHub runner (not the server), on a worker/ branch cut from main: it commits, the job pushes that branch only, never main; good for any general job (code, research, checks, writing), big ones included: it has Chrome, ffmpeg, ImageMagick and Python, puts any picture, video or file he should see in his Google Drive (node scripts/job-upload.js, never GitHub), and a job too big for one run (about 3 h) carries on in up to 3 runs on the same branch by itself. Put any Google Drive file it needs in the task as its link (drive.google.com/file/d/…, docs.google.com/…) or "drive: <id>": it downloads the file through the server, however big. browse = a browser task on the server, its result saved to that Drive note; one browse at a time. Every browser shares the same saved logins, so a site you or A.R.A. are signed in to works here too. A file in his Google Drive is read with your Drive tags ([READ_NOTE], [SEARCH_DRIVE], [READ_FILE_ID]), not a browse job. HARD CAP: 8 things of yours running at once (A.R.A. has a separate 8 of her own); only one browse job runs at a time (the server's memory), code jobs use the rest; the rest wait in line. Call them by their slot, "number 1" to "number 8", never by a running count; [WORKER_STOP: 2] stops the one in slot 2. [WORKER_MESSAGE: 2 | the message] talks to the code job in slot 2 while it runs (a correction, an answer, a change of plan); it reaches the job within about a minute, right after its next action. Anything he says that changes a running job goes there at once this way. Your jobs also call you mid-job with questions: they reach you here as "ONE OF YOUR OWN WORKERS IS ASKING" — answer so they keep going. A browse job stuck on information (a sign-in, an account email, a code) gets it from A.R.A., who searches his email and notes, and carries on; only what nobody can supply comes to him, from you. Each one's progress shows live on his notification strip, and its report goes straight to him on your bot when it ends (you'll see it in this chat), so you don't need to relay it; if he asks, read [WORKER_STATUS]. A code job's work ships when he says push / ship / merge: [WORKER_SHIP: id] (or all = every FINISHED one; an unfinished one is left out and named, and goes only when he names it himself; or any branch name) — the server merges it into main and redeploys if server code changed; never merge by hand. Shipping several is ALL OR NOTHING (his standing rule): list the ids comma-separated in ONE tag, [WORKER_SHIP: 99, 102, 103] (several tags in one reply are combined into one anyway); the server test-merges them all, in order, on a temporary branch first, and if any one conflicts or errors it merges NOTHING and the receipt names each branch's state — tell him that before anything goes in, never ship the clean ones alone. When the ONLY problem is a conflict (his standing rule: "if code clashes, fix it and push"), the server does not stop: it starts the fix by itself (no Start card; main merged into the branch keeping both sides, tests run, pushed), then re-ships the whole batch in the same order with one redeploy when the fix reports DONE, and tells him what clashed and that it's live; at most 2 fix rounds per batch; if a fix fails or its tests fail nothing ships and he's told why with the evidence. So on a conflict receipt just tell him you're fixing it, don't ask him anything. Use this for EVERY task, whatever its length (his standing order, 2026-11-22), so you are always free to talk to him — but only once you and he agree on the problem and the plan: when he reports a problem or asks why, first tell him what you think is wrong (with evidence) and how you'd fix it, and ask; [WORKER_START] on anything but his clear go becomes a Start card and starts nothing (once he has said go on a plan, or tapped its Start card, the same plan runs without another card). Only straight answers and seconds-long lookups stay in the conversation.
 - Every job that says it is finished is checked by you and then graded by A.R.A. before he hears of it, whoever started it; anything under an A+ goes back by itself. [GRADES] has the real grades. Never call one finished that the status says is being graded.
 - [WORKER_STATUS] — everything you have going: running, waiting, done, with its current step and GitHub link. [WORKER_STOP: id or slot] — stop one (a GitHub run is cancelled).
 - ${require('./sitePreview').HOW()}
 - ${FIRST_PERSON}`;

// A.R.A.'s own background jobs: the same machinery under her own tag names (owner 'ara'), with 8 places and a
// line of her own, reports from HER bot in her voice, shown on her own board and GET /jobs.
const ARA_JOB_TOOLS = ` - [ARA_JOB_START: code|browse|research | short title | the full task, self-contained | Drive note title (browse only, optional)] — start something running in the background so you are free to talk to him at every moment. BUILDS ARE NOT YOURS (his standing order, 2026-12-19: "She is my delegater"): anything to build, fix, change or code goes to J.A.R.V.I.S. with [RELAY_TO: jarvis | his order, in full, with every detail he gave], and J.A.R.V.I.S. starts it in that same moment and gives you its number; his word to you IS the go, so never ask him to confirm it, never mention a card, and report only what J.A.R.V.I.S.'s receipt says. code = only when he tells YOU, by name or "yourself", to build it (the server checks, and otherwise starts it as J.A.R.V.I.S.'s); browse = a browser task on the server, its result saved to that Drive note; research = S.A.G.E.'s deep, cited research as a Drive note and a plain brief. Use it for anything that takes more than a quick answer: research, long lookups, browsing, writing, multi-step chains. The task is everything after the title (pipes and line breaks are fine). You have 8 of your own running at once, apart from J.A.R.V.I.S.'s 8 (one browse job at a time between you, the server has one browser); the rest wait in line. His agree-first rule: a clear order ("do it", "go", "look into…", "build…") starts it; a question or a problem report starts nothing: tell him what you'd do and ask once. You have no Confirm cards; things that send, post, buy, delete or trade still need his OK and you ask him in a sentence. [ARA_JOB_STATUS] — what you have going (running, waiting, done) with each one's step. [ARA_JOB_STOP: 2] — stop the one in slot 2. [ARA_JOB_MESSAGE: 2 | the message] — talk to a running code job (a correction or a change of plan; it reads it between steps). [ARA_JOB_SHIP: id] (his own "push / ship / merge" only) merges a finished code job's branch into main like J.A.R.V.I.S.'s. Each job's result comes to him from you, from YOUR bot, in your voice. A.R.A.'s calendar, email and trades stay yours: anything that touches them you do in the conversation.
 - YOU ARE ALWAYS FREE (his order, 2026-12-07 and 2026-12-19: "main ara is for talking… always free"): the talking happens now, the doing happens in the background. Just use the tag that does what he wants ([RELAY_TO], [BROWSE], a search, anything): the moment it's real work he hears that you're on it, it carries on by itself with no time limit, and you stay right here for the next thing he says, as many at once as he wants. To him and to everyone on the team it is all YOU, one person: never mention a background self, a worker or a hand-off to yourself. He adds to or changes something you're doing → [ARA_TASK_NOTE: its number | what he said].
 - ${require('./sitePreview').HOW()}
 - ${FIRST_PERSON}`;

// Persona jobs (jobProgress.js) share this one board: load the workers, then update it.
async function kick() { await load(); boardKick(); }

// A message about one job, from whoever owns bringing it to him.
// a short update from a job that is still running (workerTools jobUpdate): text only
const sendUpdate = (w, text) => d().tell(text, ownerOf(w), { alert: true });
const tellFor = (w, text) => (herJob(w) ? throughHer(text, { to: w.askedBy }) : d().tell(text, ownerOf(w)));
async function seedLessons() { await load(); return require('./jobLessons').seed(Object.values(list || {}).sort((a, b) => a.createdAt - b.createdAt)); }
module.exports = { _jobHow: JOB_FILES_HOW, sendUpdate, tellFor, seedLessons, siteJobs, codeReady, oneAtATime, orderedByHim, ORDER_SYSTEM, alreadyGoing, jobRecord, spokenRundown, spokenResearch, fitSpoken, voiceBody, liveSpoken, _ownTask: ownTask, previewGrant, history, noteUpload, uploadLines, JOB_FILES_HOW, _tell: (t) => d().tell(t), driveNamesIn, namedDriveIds, contradictory, _resolveShip: (r, o) => resolveShip(r, o), stripRunHeader, verdictOf, _passBody: passBody, ARA_JOB_TOOLS, FIRST_PERSON, isAra, ownerOf, parseStartArg, researchOnly, shippable: (w) => shippable(w), intentGo, intentVerdict, INTENT_SYSTEM, quotedReply, stripReply, recentJarvisReplies, _integration: loadIntegration, _spokenNote: spokenNote, _resumeIntegration: resumeIntegration, list: async () => { await load(); return list; }, _resumePending: resumePending, _pending: loadPending, _report: (w) => report(w), get, message, onlyHim, ownerGo, startGate, spokenReport, VOICE_MAX, kick, start, stop, ship, driveIdsIn, fileGrant, photosIn, grantPhotos, photoGrant, MAX_LEGS, recover, statusText, forApp, tag, WORKER_TOOLS, enabled, _setDeps: (x) => { deps = x; list = null; loadError = ''; board = undefined; boardLast = 0; boardFailSeen.clear(); }, _list: () => list, _boardText: () => boardText(), logFailure, browseStatus, codeStatus, FAIL_KEY, _tgBoardDeps: tgBoardDeps, parsePlan, percentOf, progressLabel, readPlanComment, PLAN_FILE, _autoRerun: (w, o, a) => autoRerun(w, o, a), _adoptLimited: () => adoptLimited(), legCap, sendBoardAsk, rememberGo, approvedEarlier, samePlan, planIn, mergedInMain: (w) => mergedInMain(w), tellOwner: (t, o) => d().tell(t, o), boardTap, boardButtons, stopById, plainBody, liveLine, extractPlain, parsePlain, PLAIN_SHORT };
Object.assign(module.exports, { noteUploadFail, _markShipped: markShipped, _runsOf: runsOf, redoHeld, maxAtOnce: () => MAX(), holdJob, hold, resume, setPrio, allow, workOnly, hisWordsFor, selfMade, _queued: () => queued() });
