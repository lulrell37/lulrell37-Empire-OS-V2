// THE LEAD (owner's J.A.R.V.I.S. rebuild plan, numbers 8, 9, 12 and 14; "this is exactly how i want jarvis to work. it seems like you
// are the deligator and the workers do the work", 2026-12-27; built on his word 2026-12-29).
//
//   8  ONE LIST   what he wants finished, by project, kept in app_settings.jarvis_lead: working on, next, on hold, waiting on him, built,
//                 live. A job he orders that isn't on it is put on it by itself, so the list is never behind what is really going on.
//   9  HIS ORDER  every item has a number that never changes and a place in line that does. [WORK_ORDER: 3, 7, 6, 9] = those first, then
//                 the rest as they were. Waiting jobs are started in that order (workers.pump reads `prio`).
//   12 HOLD       the work is saved first (workers.hold), what is left is written down, and it is picked back up on the same branch.
//   14 KEEPS GOING whatever he gives is worked on, right away, with no "go" and no switch ("He needs to work on whatever I give him",
//                 2026-12-30). When something finishes the next one starts, and every half hour he looks in on everything.
//   ONLY THIS     [WORK_ONLY: 4] = that and nothing else: the rest saves its work and waits until he says keep going ([WORK_GO]).
//                 Something new he gives meanwhile is worked on too: it is his newest word. `only` = the numbers; null = everything.
//
// What it never does: push, ship or redeploy (that stays his own word), or start anything he didn't give. "Built" and "live" are two
// different things here: live is read from GitHub, never assumed.
// JARVIS_LEAD=off. Failures log `jarvis lead failed: why`. node server/scripts/test-the-lead.js
const KEY = 'jarvis_lead';
const enabled = () => process.env.JARVIS_LEAD !== 'off';
const KEEP_CLOSED_MS = 14 * 24 * 3600e3; // live and dropped ones leave the list after two weeks
const QUIET_MS = 60 * 60e3; // a running job whose steps haven't moved for this long gets asked how it is going
const TELL_MS = 2 * 60 * 60e3; // still nothing by then: he hears about it, once

let deps = null, chain = Promise.resolve();
const D = () => deps || {
  store: require('./syncStore'), W: require('./workers'),
  own: (t) => require('./ownerWords').own(t), question: (t) => require('./ownerWords').onlyQuestion(t),
  atOnce: () => require('./workers').maxAtOnce() /* every place there is, no smaller limit (owner, 2026-12-30) */, now: () => Date.now(),
  ask: (id, text) => require('./workerTools').sendToWorker(id, text),
};

// ---- the list -------------------------------------------------------------------------------------------------------------------------
// One change at a time: two jobs ending together must not write over each other. A list that can't be read is never written over.
function change(fn) {
  const run = chain.then(async () => {
    const st = await read();
    const out = await fn(st);
    const now = D().now();
    st.items = st.items.filter((i) => !(CLOSED.includes(i.status) && now - (i.closedAt || now) > KEEP_CLOSED_MS));
    await D().store.setSetting(KEY, JSON.stringify(st));
    return out;
  });
  chain = run.catch(() => {});
  return run;
}
async function read() {
  const raw = await D().store.getSetting(KEY, '');
  if (!raw) return { seq: 0, items: [], only: null };
  const st = typeof raw === 'string' ? JSON.parse(raw) : raw;
  if (!st || !Array.isArray(st.items)) throw new Error('the saved list is damaged, so it was left alone');
  return st;
}
// The same thing: the exact same title, or the job machinery's own test for one plan said twice.
const norm = (t) => String(t || '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
const same = (i, x) => (norm(i.title) !== '' && norm(i.title) === norm(x.title)) || D().W.samePlan({ title: i.title, task: i.task || i.title }, x);
const byPos = (a, b) => a.pos - b.pos;
const CLOSED = ['live', 'finished', 'dropped'];
const OPEN = ['working', 'next', 'hold', 'needs_you', 'stuck'];
const isOpen = (i) => OPEN.includes(i.status);
const short = (t, n = 300) => { const s = String(t || '').replace(/\s+/g, ' ').trim(); return s.length > n ? `${s.slice(0, n - 1)}…` : s; };
const lastPos = (st) => st.items.reduce((m, i) => Math.max(m, i.pos), 0);
function put(st, x) {
  const it = { n: ++st.seq, pos: lastPos(st) + 1, project: '', kind: 'code', task: '', status: 'next', note: '', jobs: [], addedAt: D().now(), ...x };
  st.items.push(it);
  return it;
}
// "3", "#3", "3, 7 and 6", "1-4", "all" → numbers. Words that are not numbers = null, never a guess.
function numbers(arg) {
  const s = String(arg || '').toLowerCase().replace(/#|\bnumbers?\b|\bitems?\b/g, ' ').replace(/\b(?:then the rest|and the rest|the rest)\b.*/, ' ').trim();
  if (!s) return null;
  const out = [];
  for (const p of s.split(/\s*(?:,|;|\band\b|\s)\s*/).filter(Boolean).join(' ').replace(/(\d+)\s*(?:-|–|to|through)\s*(\d+)/g, '$1-$2').split(' ')) {
    const r = /^(\d{1,4})-(\d{1,4})$/.exec(p);
    if (r) { const a = +r[1], b = +r[2]; if (b < a || b - a > 100) return null; for (let i = a; i <= b; i++) out.push(i); continue; }
    if (!/^\d{1,4}$/.test(p)) return null;
    out.push(+p);
  }
  return out.length ? [...new Set(out)] : null;
}

// ---- what he reads --------------------------------------------------------------------------------------------------------------------
const GROUPS = [['working', 'WORKING ON'], ['next', 'NEXT, in your order'], ['needs_you', 'WAITING ON YOU'], ['stuck', 'STOPPED, not moving'], ['hold', 'ON HOLD'], ['built', 'BUILT, NOT LIVE (say push)'], ['live', 'LIVE'], ['finished', 'FINISHED (nothing to push)']];
function lineOf(i, jobs, only) {
  const rest = !!only && !only.includes(i.n);
  const j = jobs && jobs[i.jobs[i.jobs.length - 1]];
  const far = i.status === 'working' && j ? (j.status === 'queued' ? (rest ? ' (saved, waiting for you to say keep going)' : ' (waiting for a free place)') : j.percent != null ? ` (${j.percent}%${j.current ? `, on: ${short(j.current, 60)}` : ''})` : '') : '';
  const note = i.status === 'hold' ? (i.left ? ` — left to do: ${short(i.left)}` : i.note ? ` — ${short(i.note)}` : '') : i.status !== 'working' && i.note ? ` — ${short(i.note)}` : '';
  return `#${i.n} ${i.title}${far}${note}${!CLOSED.includes(i.status) ? require('./pushAhead').tagText(i.ahead ? { ahead: i.ahead, status: 'queued' } : j || {}) : ''}`;
}
function render(st, jobs, { project = '', live = 5 } = {}) {
  const want = String(project || '').trim().toLowerCase();
  const items = st.items.filter((i) => i.status !== 'dropped' && (!want || i.project.toLowerCase().includes(want)));
  if (!items.length) return want ? `Nothing on the list for "${project}".` : 'The list is empty.';
  const names = [...new Set(items.map((i) => i.project))];
  const block = (list) => GROUPS.map(([k, head]) => {
    let l = list.filter((i) => i.status === k).sort(CLOSED.includes(k) ? (a, b) => (b.closedAt || 0) - (a.closedAt || 0) : byPos);
    if (CLOSED.includes(k)) l = l.slice(0, live);
    return l.length ? `${head}:\n${l.map((i) => `- ${lineOf(i, jobs, st.only)}`).join('\n')}` : '';
  }).filter(Boolean).join('\n');
  const body = names.map((p) => { const b = block(items.filter((i) => i.project === p)); return b && (names.length > 1 || p) ? `${(p || 'Everything else').toUpperCase()}\n${b}` : b; }).filter(Boolean).join('\n\n');
  return `${body}\n\n${goLine(st)}`;
}
const nums = (l) => l.map((n) => `#${n}`).join(', ');
const goLine = (st) => `${!st.only ? 'I work on everything on this list, in this order.' : st.only.length ? `HE SAID TO WORK ON ${nums(st.only)} AND NOTHING ELSE. Everything else waits until he says keep going.` : 'He said stop: nothing new starts until he says keep going.'} Nothing is pushed without his word.`;
// Something he gives or picks up himself is his newest word, so it joins the ones being worked on.
const join = (st, n) => { if (st.only && !st.only.includes(n)) st.only.push(n); if (D().W.allow) D().W.allow(st.only); };

async function jobsNow() { try { return await D().W.list() || {}; } catch (e) { console.error(`jarvis lead failed: reading the jobs: ${e.message}`); return {}; } }

// ---- keeping it true: what the jobs really are -------------------------------------------------------------------------------------------
async function sync() {
  const jobs = await jobsNow(), merged = {};
  const seen = await read();
  await Promise.all(seen.items.filter((i) => i.status === 'built' && i.branch).map(async (i) => { merged[i.n] = await D().W.mergedInMain({ branch: i.branch }).catch(() => null); }));
  const now = D().now();
  return change((st) => {
    for (const i of st.items) {
      const j = jobs[i.jobs[i.jobs.length - 1]];
      if (i.status === 'built' && ((j && j.shipped) || merged[i.n] === true)) Object.assign(i, { status: 'live', closedAt: now, note: '' });
      else if (i.status === 'working' && !j && now - (i.startedAt || i.addedAt) > 5 * 60e3) Object.assign(i, { status: 'stuck', note: 'its job is gone from the job list, so I can\'t say how it ended; it has to be looked at or started again' });
      else if (i.status === 'working' && j && j.status === 'held') Object.assign(i, { status: 'hold', left: j.left || i.left });
      else if (i.status === 'working' && j && j.endedAt) settle(i, j, now); // it ended while nobody was listening (a restart)
    }
    return st;
  });
}
function settle(i, w, now) {
  const says = short((w.plain && w.plain.needs) || w.result, 240);
  if (w.status === 'done') {
    const code = w.kind === 'code' && w.pushed && /pushed/.test(w.pushed);
    Object.assign(i, code && !w.shipped ? { status: 'built', branch: w.branch, note: w.checkNote || '' } : { status: code ? 'live' : 'finished', closedAt: now, note: '' }, { endedAt: now });
  } else if (w.status === 'stopped') Object.assign(i, { status: 'stuck', note: 'you stopped it', endedAt: now });
  else if (w.status === 'needs_you') Object.assign(i, { status: 'needs_you', note: says, branch: w.branch || i.branch, endedAt: now });
  else Object.assign(i, { status: 'stuck', note: `it failed: ${says}`, branch: w.branch || i.branch, endedAt: now });
}

// ---- the jobs tell the list ------------------------------------------------------------------------------------------------------------
// Every job of his goes on the list. Its place in line comes back for the queue.
async function started(w) {
  if (!enabled() || !w || w.purpose || w.owner === 'ara') return null;
  return change((st) => {
    let near = '', i = w.lead ? st.items.find((x) => x.n === w.lead) : null;
    if (!i) { i = st.items.filter((x) => ['next', 'hold', 'stuck', 'needs_you'].includes(x.status)).sort(byPos); // One he said "push it when it's done" about is only ever THIS job by its exact name: a job that merely sounds like it never gets that word.
      const word = (x) => !!x.ahead, all = i; i = all.find((x) => norm(x.title) === norm(w.title) && (!word(x) || w.kind === 'code')) || all.find((x) => !word(x) && same(x, w));
      near = (i ? null : all.find((x) => word(x) && same(x, w))) || ''; }
    if (!i) i = put(st, { title: w.title, kind: w.kind, task: '' });
    Object.assign(i, { status: 'working', startedAt: D().now(), endedAt: null, note: '', left: '', asked: 0, told: 0, steps: '' });
    if (!i.jobs.includes(w.id)) i.jobs.push(w.id);
    join(st, i.n);
    const ahead = i.ahead || null; i.ahead = null; // "push it when it's done", said while it was only on the list: on the job from here on, whoever starts it
    return { n: i.n, prio: i.pos, ahead, near: near && { n: near.n, title: near.title } };
  }).catch((e) => { console.error(`jarvis lead failed: putting #${w.id} on the list: ${e.message}`); return null; });
}
async function landed(w) {
  if (!enabled() || !w || w.purpose || w.owner === 'ara') return;
  await change((st) => { const i = st.items.find((x) => x.jobs.includes(w.id) && x.jobs[x.jobs.length - 1] === w.id); if (i && i.status !== 'dropped') settle(i, w, D().now()); })
    .catch((e) => console.error(`jarvis lead failed: #${w.id} ended: ${e.message}`));
  await work();
  await onlyDone(w);
}
// What he named is finished: the rest stays put, and he hears once that it is waiting for him.
async function onlyDone(w) {
  const did = await change((st) => {
    if (!st.only || !st.only.length || st.onlyTold) return null;
    const its = st.items.filter((i) => st.only.includes(i.n));
    if (its.some((i) => ['working', 'next'].includes(i.status))) return null;
    if (!st.items.some((i) => ['working', 'next'].includes(i.status))) return null; // nothing is waiting
    st.onlyTold = true; return its;
  }).catch((e) => { console.error(`jarvis lead failed: what he named is through: ${e.message}`); return null; });
  if (did) await D().W.tellFor(w, `I'm through with what you had me on: ${did.map((i) => `#${i.n} "${i.title}" (${{ built: 'built, not live', live: 'live', finished: 'finished', needs_you: 'needs you', stuck: 'stopped', hold: 'on hold' }[i.status] || i.status})`).join(', ')}. Everything else is waiting. Say keep going and I'm back on it.`).catch((e) => console.error(`jarvis lead failed: telling him the rest is waiting: ${e.message}`));
}
async function held(w) {
  if (!enabled() || !w || w.purpose || w.owner === 'ara') return;
  await change((st) => { const i = st.items.find((x) => x.jobs[x.jobs.length - 1] === w.id); if (i) Object.assign(i, { status: 'hold', left: w.left || '', note: w.saved ? '' : 'I could not confirm its last changes were saved', branch: w.branch || i.branch }); })
    .catch((e) => console.error(`jarvis lead failed: holding #${w.id}: ${e.message}`));
  await work();
}

// ---- starting the next one ---------------------------------------------------------------------------------------------------------------
let working = null;
function work() { if (!working) working = workNow().catch((e) => { console.error(`jarvis lead failed: starting the next one: ${e.message}`); return { started: [] }; }).finally(() => { working = null; }); return working; }
async function workNow() {
  if (!enabled()) return { started: [], why: 'off' };
  const out = [];
  for (let k = 0; k < 20; k++) {
    const st = await read(), mine = (i) => !st.only || st.only.includes(i.n);
    if (st.items.filter((i) => i.status === 'working' && mine(i)).length >= D().atOnce()) return { started: out, why: 'every worker is busy' };
    const next = st.items.filter((i) => i.status === 'next' && mine(i)).sort(byPos)[0];
    if (!next) return { started: out, why: 'nothing is waiting to start' };
    const r = await begin(next.n);
    if (r.ok) out.push(next.n);
  }
  return { started: out };
}
async function begin(n) {
  const i = (await read()).items.find((x) => x.n === n);
  if (!i) return { ok: false, text: `there is no #${n}` };
  // Taken before the slow part, so the same one is never started twice.
  const mine = await change((st) => { const x = st.items.find((y) => y.n === n); if (!x || x.status === 'working') return false; Object.assign(x, { status: 'working', startedAt: D().now() }); return true; });
  if (!mine) return { ok: false, text: `#${n} is already under way` };
  try {
    const last = i.jobs[i.jobs.length - 1], old = last && (await jobsNow())[last];
    if (old && old.status === 'held') { const r = await D().W.resume(last); if (!r.ok) throw new Error(r.text); return { ok: true, job: last, resumed: true }; }
    const more = i.branch ? `\n\nEARLIER WORK ON THIS is on this branch already: keep it and carry on from it.${i.left ? ` What was left: ${i.left}` : ''}` : '';
    const w = await D().W.start({ kind: i.kind || 'code', title: i.title, task: `${i.task || i.title}${more}`, said: i.said || '', askedBy: i.askedBy || '', lead: n, ...(i.branch && i.kind === 'code' ? { branch: i.branch } : {}) });
    const late = ((await read()).items.find((x) => x.n === n) || {}).ahead; // on the job from here on, also when he said it while the job was being started
    if (late) { await require('./pushAhead')._engine().setAhead?.(w.id, late); await change((st) => { const x = st.items.find((y) => y.n === n); if (x) x.ahead = null; }); }
    if (w.pushLost) { w.pushSaid = ''; w.receipt = ''; await D().W.tellFor(w, `I've started "${w.title}". If you want it pushed by itself when it's done, say that once more: I couldn't read it from your order, so it isn't saved.`).catch((e) => console.error(`push ahead failed: telling him about "${w.title}": ${e.message}`)); } // nobody may be talking to him right now
    return { ok: true, job: w.id };
  } catch (e) {
    console.error(`jarvis lead failed: starting #${n}: ${e.message}`);
    await change((st) => { const x = st.items.find((y) => y.n === n); if (x) Object.assign(x, { status: 'stuck', note: `it would not start: ${short(e.message, 160)}` }); });
    return { ok: false, text: `#${n} would not start: ${e.message}` };
  }
}

// Waiting on the list with no job yet, because every place is taken (pressing.js reads these next to the waiting jobs).
const waitingItems = async () => { const st = await read(); return st.items.filter((i) => i.status === 'next' && (!st.only || st.only.includes(i.n))).sort(byPos); };
require('./pressing').lead({ waitingItems, begin });
// "When the map fix is done, push it", said while it is only on the list: kept on the item, and the job it starts carries it (pushAhead.js).
const noJobYet = async () => (await read()).items.filter((i) => ['next', 'hold'].includes(i.status) && i.kind === 'code' && !i.jobs.length);
async function sayAhead(n, a) {
  const job = await change((st) => { const i = st.items.find((x) => x.n === n); if (!i) return ''; if (i.jobs.length) return i.jobs[i.jobs.length - 1]; i.ahead = a ? { ...a, state: 'waiting' } : null; return ''; });
  if (job) await require('./pushAhead')._engine().setAhead(job, a); // its job began while his words were being read
}
require('./pushAhead').lead({ noJobYet, sayAhead });

// ---- the half-hour look ------------------------------------------------------------------------------------------------------------------
async function tick() {
  if (!enabled()) return { skipped: 'off' };
  await sync();
  const jobs = await jobsNow(), now = D().now(), ask = [], tell = [];
  await change((st) => {
    for (const i of st.items.filter((x) => x.status === 'working')) {
      const j = jobs[i.jobs[i.jobs.length - 1]];
      if (!j || j.status !== 'running' || j.kind !== 'code') { i.steps = ''; continue; }
      const at = `${j.id}:${j.leg || 1}:${(j.plan || []).map((p) => (p.done ? 1 : 0)).join('')}:${j.current || ''}`;
      if (i.steps !== at) { Object.assign(i, { steps: at, stepsAt: now, asked: 0, told: 0 }); continue; }
      const quiet = now - (i.stepsAt || now);
      if (quiet >= TELL_MS && !i.told) { i.told = now; tell.push([i, j, quiet]); } else if (quiet >= QUIET_MS && !i.asked) { i.asked = now; ask.push(j); }
    }
  });
  for (const j of ask) await D().ask(j.id, 'Checking in: your steps have not moved for an hour. Tick off what is finished in .worker-plan.md, commit what works, and if one step is stuck try a different way or ask with [ASK_JARVIS]. If something is simply still running, carry on.').catch((e) => console.error(`jarvis lead failed: checking in on #${j.id}: ${e.message}`));
  for (const [i, j, quiet] of tell) await D().W.tellFor(j, `#${i.n} "${i.title}" has not moved in about ${Math.round(quiet / 3600e3)} hours. It is still running${j.current ? `, on "${short(j.current, 80)}"` : ''}. I asked it what is going on and it hasn't ticked anything off since. I'm leaving it running; say stop or hold if you want it off.`).catch((e) => console.error(`jarvis lead failed: telling him about #${i.n}: ${e.message}`));
  if (!deps) await require('./pushAhead')._engine().resumeAhead().catch((e) => console.error(`push ahead failed: the half-hour look: ${e.message}`)); // one that was waiting behind another, or that a restart cut off
  const w = await work();
  return { asked: ask.length, told: tell.length, started: w.started.length };
}

// ---- tags ----------------------------------------------------------------------------------------------------------------------------------
const NAMES = new Set(['WORK_LIST', 'WORK_ADD', 'WORK_LATER', 'WORK_ONLY', 'WORK_ORDER', 'WORK_GO', 'WORK_HOLD', 'WORK_RESUME', 'WORK_DONE', 'WORK_DROP']);
const shown = async (project = '') => render(await sync(), await jobsNow(), { project });
async function tag(name, arg = '', { asked = '', askedBy = '' } = {}) {
  if (!enabled()) return `${name}: the list is switched off.`;
  arg = String(arg || '').trim();
  if (name === 'WORK_LIST') return `HIS LIST (the real one, read just now):\n${await shown(arg)}`;
  if (!D().own(asked)) return `${name}: NOTHING changed — only his own message changes his list.`;

  const give = async (later) => { // project | kind | title | everything he asked for -> its number
    const p = arg.split('|').map((x) => x.trim());
    let kind = 'code'; if (/^(code|browse|research)$/i.test(p[1] || '')) kind = p.splice(1, 1)[0].toLowerCase();
    if (p.length < 2 || !p[1]) return null;
    const [project, title] = p, task = p.slice(2).join(' | ') || title;
    const said = await Promise.resolve().then(() => (D().words || D().W.hisWordsFor)(asked)).catch(() => D().own(asked));
    return change((st) => {
      const dup = st.items.find((i) => isOpen(i) && norm(i.title) === norm(title)); // only the very same title: two alike things are two things
      const it = dup || put(st, { project: short(project, 60), title: short(title, 80), kind, task, said, askedBy, ...(later ? { status: 'hold', note: 'for later' } : {}) });
      if (!later) join(st, it.n);
      return { it: { ...it }, dup: !!dup };
    });
  };
  const fresh = async (n, all) => { const i = (await read()).items.find((x) => x.n === n), j = i && (await jobsNow())[i.jobs[i.jobs.length - 1]]; return j && D().now() - j.createdAt < 3 * 60e3 ? (all ? j.receipt : j.pushSaid) || '' : ''; }; // what its start read in his words (push it when it's done, first in line)
  const how = (n, st, r) => { const i = st.items.find((x) => x.n === n); return i.status === 'working' ? 'he is on it now' : i.status === 'next' ? `it starts by itself as soon as a worker is free (${r.why})` : `it did NOT start: ${i.note || i.status}`; };
  if (name === 'WORK_ADD' || name === 'WORK_LATER') {
    const later = name === 'WORK_LATER', g = await give(later);
    if (!g) return `${name}: nothing added. Use [${name}: project | short title | everything he asked for].`;
    if (later) return g.dup ? `WORK_LATER: already on the list as #${g.it.n} "${g.it.title}" (${g.it.status}). Nothing changed.` : `WORK_LATER: ✓ saved for later as #${g.it.n} "${g.it.title}". It has NOT started, because he said later.`;
    if (g.dup && !['working', 'next'].includes(g.it.status)) await begin(g.it.n);
    await D().W.setPrio({}); // one that was waiting behind "only this" goes too
    const r = await work();
    const first = deps && !deps.pressing ? '' : await require('./pressing').item(g.it.n, asked); // every place is taken and this is what he keeps pushing on: it doesn't wait on the list
    return `WORK_ADD: ✓ #${g.it.n} "${g.it.title}"${g.dup ? ' was already on the list' : ''}: ${first ? `it goes first.${first}` : `${how(g.it.n, await read(), r)}.`}${await fresh(g.it.n, !first)}`;
  }
  if (name === 'WORK_ORDER') {
    const ns = numbers(arg);
    if (!ns) return 'WORK_ORDER: nothing moved. Give the numbers in his order: [WORK_ORDER: 3, 7, 6, 9].';
    const r = await change((st) => {
      const missing = ns.filter((n) => !st.items.some((i) => i.n === n && isOpen(i)));
      if (missing.length) return { missing };
      const first = ns.map((n) => st.items.find((i) => i.n === n)), rest = st.items.filter((i) => !ns.includes(i.n)).sort(byPos);
      [...first, ...rest].forEach((i, k) => { i.pos = k + 1; });
      return { prio: Object.fromEntries(st.items.flatMap((i) => i.jobs.map((id) => [id, i.pos]))) };
    });
    if (r.missing) return `WORK_ORDER: nothing moved. ${r.missing.map((n) => `#${n}`).join(', ')} ${r.missing.length > 1 ? 'are' : 'is'} not open on the list. Ask him which one he means:\n${await shown()}`;
    await D().W.setPrio(r.prio);
    return `WORK_ORDER: ✓ ${ns.map((n) => `#${n}`).join(', ')} first, then the rest as they were. What is already running keeps running; the line follows this order.\n${await shown()}`;
  }
  // "Work on this and nothing else." By number, or something that isn't on the list yet. No judge in between: what he says happens.
  const all = !arg || /^(all|everything|the list|on|keep going)$/i.test(arg);
  if (name === 'WORK_ONLY' || (name === 'WORK_GO' && !all && !/^(off|stop|pause|no)$/i.test(arg))) {
    let ns = numbers(arg);
    if (!ns && arg.includes('|')) { const g = await give(false); ns = g && [g.it.n]; }
    if (!ns) return `${name}: nothing changed. Use the numbers, [WORK_ONLY: 4], or for something new [WORK_ONLY: project | short title | everything he asked for].`;
    const st0 = await read(), gone = ns.filter((n) => !st0.items.some((i) => i.n === n && isOpen(i)));
    if (gone.length) return `${name}: nothing changed. ${nums(gone)} ${gone.length > 1 ? 'are' : 'is'} not open on the list. Ask him which one he means:\n${await shown()}`;
    await change((st) => { st.only = ns; st.onlyTold = false; });
    const p = await D().W.workOnly(ns);
    for (const n of ns) if (['hold', 'stuck', 'needs_you'].includes(st0.items.find((i) => i.n === n).status)) await begin(n);
    const r = await work(), st = await read();
    return `${name}: ✓ only ${nums(ns)}, nothing else until he says keep going. ${ns.map((n) => `#${n} "${st.items.find((i) => i.n === n).title}": ${how(n, st, r)}`).join('; ')}.${p.saving.length ? ` Saving their work first, then they wait: ${p.saving.map((w) => `"${w.title}"`).join(', ')}.` : ''}${p.left.length ? ` Can't be saved halfway, so it finishes first: ${p.left.map((w) => `"${w.title}"`).join(', ')}.` : ''}`;
  }
  if (name === 'WORK_GO') {
    if (!all) { const jobs = await jobsNow(), on = await change((st) => { st.onlyTold = false; st.only = st.items.filter((i) => i.status === 'working' && (jobs[i.jobs[i.jobs.length - 1]] || {}).status === 'running').map((i) => i.n); return st.only; }); await D().W.workOnly(on, { pause: false }); return 'WORK_GO: ✓ nothing new starts until he says keep going. What is running finishes.'; }
    await change((st) => { st.only = null; st.onlyTold = false; });
    (D().projects || (() => setImmediate(() => require('./execProjects').tick().catch((e) => console.error(`exec team failed: ${e.message}`)))))(); // the team's projects go on now, not at the next ten minutes
    await D().W.workOnly(null);
    const r = await work();
    return `WORK_GO: ✓ back on everything, all ${D().atOnce()} workers. ${r.started.length ? `Started now: ${nums(r.started)}.` : `Nothing new to start (${r.why}).`}\n${await shown()}`;
  }

  const ns = numbers(arg.split('|')[0]);
  if (!ns) return `${name}: nothing changed. Give the number from the list, like [${name}: 4].`;
  const st = await sync(), out = [];
  for (const n of ns) {
    const i = st.items.find((x) => x.n === n), id = i && i.jobs[i.jobs.length - 1];
    if (!i || i.status === 'dropped') { out.push(`#${n}: not on the list, nothing changed.`); continue; }
    if (name === 'WORK_HOLD') out.push(`#${n}: ${await holdOne(i, id)}`);
    else if (name === 'WORK_RESUME') { if (i.status === 'working') { await change((s) => join(s, n)); await D().W.setPrio({}); out.push(`#${n}: already under way.`); } else if (['built', 'live', 'finished'].includes(i.status)) out.push(`#${n}: already finished, there is nothing to pick back up.`); else { await change((s) => join(s, n)); const r = await begin(n); out.push(r.ok ? `#${n}: ✓ ${r.resumed ? 'picked back up where it was left' : 'started'}.` : r.text); } }
    else if (name === 'WORK_DONE') { if (i.status === 'working') out.push(`#${n}: its job is still running; stop or hold it first.`); else { await close(n, 'finished', 'you marked it finished'); out.push(`#${n}: ✓ marked finished.`); } }
    else if (name === 'WORK_DROP') { if (i.status === 'working' && id) out.push(`#${n}: its job is still running, so it stays on the list. Stop or hold it first.`); else { await close(n, 'dropped', ''); out.push(`#${n}: ✓ off the list.${i.branch ? ` Its unfinished work is kept on ${i.branch}.` : ''}`); } }
  }
  return `${name}:\n${out.join('\n')}`;
}
// "Pause" (owner, 2026-12-30: "i just want her to pause when i say pause"; the executive team's project had started again minutes after). One pause for
// every kind of work: his list, the jobs, and the team's projects (execProjects.js asks `stopped`), until he says keep going.
async function stopped() { return !!(await read()).only; }
// A build hold (the auto_builds switch) is separate (owner, same day: "build holds are seperate"): neither pause nor keep going ever touches it.
async function pause() {
  await change((st) => { st.only = []; st.onlyTold = false; });
  return D().W.workOnly([]);
}
const close = (n, status, note) => change((st) => { const i = st.items.find((x) => x.n === n); if (i) Object.assign(i, { status, note, closedAt: D().now() }); });
async function holdOne(i, id) {
  if (i.status === 'hold') return 'already on hold.';
  if (['built', 'live', 'finished'].includes(i.status)) return 'already finished, there is nothing to hold.';
  if (i.status === 'working' && id) { const r = await D().W.hold(id); if (!r.ok || !r.held) return r.text; }
  await change((st) => { const x = st.items.find((y) => y.n === i.n); if (x) Object.assign(x, { status: 'hold', note: i.status === 'working' ? '' : 'not started yet' }); });
  return '✓ on hold. It won\'t start until he says so.';
}

// In J.A.R.V.I.S.'s and A.R.A.'s prompt every turn. From memory of the last look at GitHub: it never slows a reply.
async function block() {
  if (!enabled()) return '';
  try {
    const st = await read();
    if (!st.items.some((i) => i.status !== 'dropped')) return '[HIS LIST (what he wants finished) is empty. Whatever he gives you to do, [WORK_ADD] puts it on and starts it.]';
    const t = render(st, await jobsNow(), { live: 3 });
    return `[HIS LIST — what he wants finished, kept by J.A.R.V.I.S. This is the truth about what is being worked on, next, on hold and built; your memory is not. "Built" is not live, and "live" only means it shipped.\n${t.length > 5000 ? `${t.slice(0, 5000)}\n(more: [WORK_LIST])` : t}]`;
  } catch (e) { console.error(`jarvis lead failed: reading the list: ${e.message}`); return `[HIS LIST couldn't be read (${e.message}). Do not guess what is on it: say so and try [WORK_LIST].]`; }
}
const TOOLS = ` - HIS LIST, what he wants finished. J.A.R.V.I.S. is the lead: he keeps it, runs the jobs, checks each one himself and brings back the result. Every item has a number that never changes.
   [WORK_LIST] or [WORK_LIST: project] shows it. [WORK_ADD: project | code|browse|research | short title | everything he asked for on it, in his words] = he gave you something to do: it goes on the list AND starts, no "go" needed, never ask him for one (several things in one message = one tag each). An older hold on builds never stops something he gives you himself now: his newest word wins. A job started with a start tag goes on it by itself, so never do both. [WORK_LATER: same fields] only when he says it is for later: saved, not started. [WORK_ONLY: 4], or [WORK_ONLY: project | code|browse|research | short title | everything he asked for] when it isn't on the list yet = "work on this and nothing else", "just the map", "only do 1 to 4": it starts now, everything else saves its work and waits. [WORK_GO] = "keep going", "go back to the rest", "work on everything"; it also ends a pause. "Pause", "pause all work", "stop everything" = [STOP_JOBS: pause everything], never this one. [WORK_ORDER: 3, 7, 6, 9] = those first, then the rest. [WORK_GO: off] = he says start nothing new; what runs finishes. [WORK_HOLD: 4] ("drop 4 for now", "put 4 on hold") saves the work and what is left; [WORK_RESUME: 4] picks it back up. [WORK_DONE: 4], [WORK_DROP: 4] (off the list for good).
   "Finish 1 to 4, push, then keep going" = [WORK_ONLY: 1-4]; the push still waits for his word when they are done, so tell him that. "Stop" is stop, "hold" / "for now" / "come back to it" is hold.
   How to talk about it: plain words, what passed, what failed, what is still being checked. "Built" and "works" are two different things: if nobody has seen it work, say so. Say what went wrong without being asked, and what you did about it. Ask only for what is his to decide, one question at a time.`;

module.exports = { stopped, pause, tag, NAMES, TOOLS, KEY, enabled, block, tick, started, landed, held, work, sync, read, render, numbers, _set: (x) => { deps = x; chain = Promise.resolve(); working = null; } };
