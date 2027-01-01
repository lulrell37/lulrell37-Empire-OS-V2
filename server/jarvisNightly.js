// J.A.R.V.I.S.'s 9 PM ET status report (owner, 2026-12-11, build list item 16): every night, from his bot,
// short and plain: what finished today, what's waiting to ship (finished code jobs whose branch isn't in main,
// open pull requests), and what's running or waiting in line. Pure code from app_settings.workers
// (server/workers.js) and the persona jobs (server/jobProgress.js), plus GitHub for the merge state and open PRs.
// Always sent, even on a quiet day: it is his nightly status. Spoken switch `jarvis_nightly`
// (schedule in index.js); JARVIS_NIGHTLY=off stops it for the deployment. Failures log
// "jarvis nightly failed: …" (the sentinel's SCHEDULED). node server/scripts/test-jarvis-nightly.js.
let deps = null; // tests: { workers, jobs, prs, merged(w), tell(text), now, getSetting, setSetting, W (workers module stand-in for answer) }

const etDay = (t) => new Intl.DateTimeFormat('en-CA', { timeZone: 'America/New_York', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date(t));
const LIMIT = 8;
const cut = (t, n = 70) => { t = String(t || '').replace(/\s+/g, ' ').trim(); return t.length > n ? t.slice(0, n - 1) + '…' : t; };
function listOf(items, fmt) {
  const shown = items.slice(0, LIMIT).map((x) => `• ${fmt(x)}`);
  if (items.length > LIMIT) shown.push(`• …and ${items.length - LIMIT} more`);
  return shown.join('\n');
}
const whose = (w) => (w.owner === 'ara' ? ' (A.R.A.)' : '');

async function gather() {
  if (deps) return { workers: deps.workers || [], jobs: deps.jobs || [], prs: deps.prs, merged: deps.merged || (async () => null), now: deps.now || Date.now() };
  const W = require('./workers'), J = require('./jobProgress');
  await J.load();
  const workers = Object.values(await W.list());
  let prs = null;
  try {
    const { owner, repo } = require('./buildAgent').REPO;
    const r = await require('./buildAgent').gh(`/repos/${owner}/${repo}/pulls?state=open&per_page=50`);
    prs = Array.isArray(r) ? r.map((p) => ({ number: p.number, title: p.title, url: p.html_url, branch: (p.head && p.head.ref) || '' })) : null;
  } catch (e) { console.error(`jarvis nightly failed: open pull requests: ${e.message}`); }
  return { workers, jobs: J.all(), prs, merged: (w) => W.mergedInMain(w), now: Date.now() };
}

async function reportText() {
  const { workers, jobs, prs, merged, now } = await gather();
  const today = etDay(now);
  const endedToday = (t) => t && etDay(t) === today;
  // not finished, and not in last night's report either (it ended after 9 PM)
  // picked back up since, by a newer job on its branch: that one is what counts
  const since = (w) => !!w.branch && workers.some((x) => x.id !== w.id && x.branch === w.branch && Number(x.createdAt || 0) > Number(w.createdAt || 0));
  const unfinished = (w) => w.partial && w.status === 'needs_you' && !w.shipped && now - w.endedAt < 24 * 3600e3;
  const finished = workers.filter((w) => endedToday(w.endedAt) && w.status === 'done' && !w.partial && !w.grading).sort((a, b) => a.endedAt - b.endedAt);
  const notFinished = workers.filter((w) => endedToday(w.endedAt) && (['failed', 'needs_you'].includes(w.status) || (w.status === 'done' && w.partial)) && !w.shipped || unfinished(w)).filter((w) => !(w.partial && since(w)));
  const pushedHalf = workers.filter((w) => w.partial && w.shipped && endedToday(w.endedAt)); // he had it pushed anyway: live, and said as not finished
  const jobsDone = jobs.filter((j) => endedToday(j.endedAt) && j.status === 'done');
  const jobsFailed = jobs.filter((j) => endedToday(j.endedAt) && j.status === 'failed');
  const name = (p) => require('./jobProgress').personaName(p);

  // Waiting to ship: a finished code job with work pushed whose branch isn't in main (GitHub says so; unknown is said as unknown).
  const candidates = workers.filter((w) => require('./workers').shippable(w) && !w.partial && !w.grading && w.status !== 'unfinished' && !w.shipped && /pushed/.test(w.pushed || ''));
  const states = await Promise.all(candidates.map((w) => Promise.resolve(merged(w)).catch(() => null)));
  const waiting = candidates.filter((w, i) => states[i] === false);
  const unknown = candidates.filter((w, i) => states[i] === null);
  const branchesWaiting = new Set([...waiting, ...workers.filter((w) => w.partial && !w.shipped && !since(w))].map((w) => w.branch)); // an unfinished job's pull request is not offered either
  const openPrs = (prs || []).filter((p) => !branchesWaiting.has(p.branch));

  const running = workers.filter((w) => ['running', 'unfinished'].includes(w.status) || (w.status === 'done' && w.grading)) // one being checked or graded is still being worked on
   .sort((a, b) => (a.slot || 9) - (b.slot || 9));
  const inLine = workers.filter((w) => w.status === 'queued');
  const jobsRunning = jobs.filter((j) => j.status === 'running');

  // Decisions he makes tonight (his rule, 2026-12-10: "He says what to keep and what to push off, and get the kept ones done
  // that night"): numbered 1, 2, 3 in the order shown. Those list numbers are the only numbers he sees: never a job id or
  // pull request number (his rule, 2026-12-07: plain words, never branch or job numbers).
  const items = [];
  const pick = (kind, label, ref) => { items.push({ n: items.length + 1, kind, label, ...ref }); return `${items.length}. ${label}`; };
  const lines = (arr) => { const shown = arr.slice(0, LIMIT); if (arr.length > LIMIT) shown.push(`…and ${arr.length - LIMIT} more`); return shown.join('\n'); };

  const parts = [];
  const date = new Date(now).toLocaleDateString('en-US', { timeZone: 'America/New_York', weekday: 'long', month: 'short', day: 'numeric' });
  parts.push(`🌙 Tonight's report, ${date}`);
  const fin = [...finished.map((w) => `${cut(w.title)}${whose(w)}`), ...jobsDone.map((j) => `${name(j.persona)}: ${cut(j.title)}`)];
  parts.push(fin.length ? `✅ Finished today (${fin.length}):\n${listOf(fin, (x) => x)}` : '✅ Finished today: nothing.');
  const bad = [
    ...notFinished.map((w) => pick('retry', `${cut(w.title)} (${w.partial ? 'NOT ready, not finished' : w.status === 'needs_you' ? 'needs you' : "didn't finish"})${whose(w)}`, { id: w.id, owner: w.owner === 'ara' ? 'ara' : 'jarvis', title: w.title })),
    ...pushedHalf.map((w) => `${cut(w.title)} (you had it pushed, but it is not finished)${whose(w)}`),
    ...jobsFailed.map((j) => `${name(j.persona)}: ${cut(j.title)} (didn't finish)`),
  ];
  if (bad.length) parts.push(`❌ Didn't finish today (${bad.length}):\n${lines(bad)}`);
  const ship = [
    ...waiting.map((w) => pick('ship', `${cut(w.title)}${whose(w)}`, { id: w.id, owner: w.owner === 'ara' ? 'ara' : 'jarvis', title: w.title })),
    ...openPrs.map((p) => pick('ship', `${cut(p.title)} (open pull request)`, { branch: p.branch, title: p.title })),
  ];
  parts.push(ship.length ? `📦 Finished, waiting to ship (${ship.length}):\n${lines(ship)}` : '📦 Waiting to ship: nothing.');
  if (unknown.length) parts.push(`❔ Couldn't check GitHub for: ${unknown.map((w) => cut(w.title, 40)).join(', ')}.`);
  if (prs === null && !deps) parts.push('❔ Couldn\'t read the open pull requests from GitHub tonight.');
  const run = [
    ...running.map((w) => pick('running', `${cut(w.title)} — ${w.grading ? 'built, being graded' : w.percent != null ? `${w.percent}%` : 'planning'}${whose(w)}`, { id: w.id, title: w.title })),
    ...jobsRunning.map((j) => `${name(j.persona)}: ${cut(j.title)} — ${j.percent != null ? `${j.percent}%` : 'starting'}`),
  ];
  parts.push(run.length ? `🔧 Running now (${run.length}):\n${lines(run)}` : '🔧 Running now: nothing.');
  if (inLine.length) parts.push(`⏳ Waiting in line (${inLine.length}):\n${lines(inLine.map((w) => pick('queued', `${cut(w.title)}${whose(w)}`, { id: w.id, title: w.title })))}`);
  if (!fin.length && !bad.length && !ship.length && !run.length && !inLine.length) parts.push('A quiet day: nothing finished, nothing waiting, nothing running.');
  if (items.length) parts.push('Which do you want to keep, and which should I push off to tomorrow? Keep means I get it done tonight: finished work gets pushed, anything that didn\'t finish runs again, and what\'s running or waiting goes ahead. Push off means it waits until the morning.');
  return { text: parts.join('\n\n'), items };
}

const KEY = 'jarvis_nightly_last';
const ANSWER_WINDOW_MS = 6 * 3600e3; // his answer counts until 3 AM ET
async function getS(k, f) { return deps && deps.getSetting ? deps.getSetting(k, f) : require('./syncStore').getSetting(k, f); }
async function setS(k, v) { return deps && deps.setSetting ? deps.setSetting(k, v) : require('./syncStore').setSetting(k, v); }

async function tick() {
  const { text, items } = await reportText();
  if (deps && deps.tell) await deps.tell(text);
  else await require('./workers').tellOwner(text, 'jarvis');
  await setS(KEY, JSON.stringify({ at: deps && deps.now ? deps.now : Date.now(), items, answered: false })).catch((e) => console.error(`jarvis nightly failed: saving tonight's list: ${e.message}`));
  return { sent: true, chars: text.length, items: items.length };
}

// The next 8 AM ET after `t` (when a pushed-off job may start).
function nextMorning(t = Date.now()) {
  const day = etDay(t);
  for (let h = 1; h <= 48; h++) {
    const c = t + h * 3600e3;
    const parts = new Intl.DateTimeFormat('en-US', { timeZone: 'America/New_York', hour: 'numeric', hourCycle: 'h23' }).format(new Date(c));
    if (etDay(c) !== day && Number(parts) === 8) return c - (new Date(c).getMinutes() * 60e3) - (new Date(c).getSeconds() * 1e3);
  }
  return t + 12 * 3600e3;
}

const ANSWER_SYSTEM = `Mr. Burrus got J.A.R.V.I.S.'s numbered 9 PM report and was asked which items to KEEP (done tonight) and which to PUSH OFF to tomorrow. Read his message and decide, by MEANING, whether it answers that question, and for which item numbers. He may use the numbers, the names, "all", "everything but 2", "keep the rest", voice-to-text mistakes. An item he doesn't mention is not decided. A question, or a message about something else, is not an answer. Reply with JSON only: {"answering": true|false, "keep": [numbers], "later": [numbers]}`;

// His reply to tonight's report (J.A.R.V.I.S.'s own chat, his own top-level message). Acts on it in code and returns the
// block for J.A.R.V.I.S.'s prompt, or '' when the message isn't an answer to it.
async function answer(asked) {
  const t = require('./intentJudge').his(asked);
  if (!t) return '';
  let last;
  try { last = JSON.parse(await getS(KEY, '') || 'null'); } catch { last = null; }
  const now = deps && deps.now ? deps.now : Date.now();
  if (!last || !Array.isArray(last.items) || !last.items.length || last.answered || now - last.at > ANSWER_WINDOW_MS) return '';
  const list = last.items.map((i) => `${i.n}. ${i.label} [${i.kind === 'ship' ? 'finished, waiting to ship' : i.kind === 'retry' ? "didn't finish" : i.kind === 'running' ? 'running now' : 'waiting in line'}]`).join('\n');
  let v;
  try {
    const raw = await require('./intentJudge').ask(ANSWER_SYSTEM, `Tonight's list:\n${list}\n\nHis message:\n"""${t.slice(0, 1500)}"""`, { spot: 'nightly answer', maxTokens: 120 });
    v = JSON.parse(String(raw).slice(String(raw).indexOf('{'), String(raw).lastIndexOf('}') + 1));
  } catch (e) { console.error(`jarvis nightly failed: reading his answer: ${e.message}`); return ''; }
  if (!v || !v.answering) return '';
  const nums = (a) => (Array.isArray(a) ? a.map(Number).filter((n) => last.items.some((i) => i.n === n)) : []);
  const keep = nums(v.keep), later = nums(v.later).filter((n) => !keep.includes(n));
  if (!keep.length && !later.length) return '';
  const W = deps && deps.W ? deps.W : require('./workers');
  const done = [];
  for (const it of last.items) {
    const k = keep.includes(it.n), l = later.includes(it.n);
    if (!k && !l) continue;
    try {
      if (k && it.kind === 'ship') done.push(`kept "${it.title}": ${await W.ship(it.id || it.branch, it.owner)}`);
      else if (k && it.kind === 'retry') {
        const all = await W.list(); const w = all && all[it.id];
        if (!w) { done.push(`kept "${it.title}": couldn't find it to run again`); continue; }
        const nw = await W.start({ kind: w.kind, title: w.title, task: w.task, branch: w.branch || '', owner: w.owner === 'ara' ? 'ara' : '', askedBy: w.askedBy || '' });
        done.push(`kept "${it.title}": running it again now${nw && nw.slot ? ` (slot ${nw.slot})` : ''}`);
      } else if (k && it.kind === 'queued') { await W.holdJob(it.id, null); done.push(`kept "${it.title}": it goes ahead tonight as soon as there's room`); }
      else if (k && it.kind === 'running') done.push(`kept "${it.title}": still running, it carries on`);
      else if (l && it.kind === 'queued') { await W.holdJob(it.id, nextMorning(now)); done.push(`pushed off "${it.title}": it waits until 8 AM`); }
      else if (l && it.kind === 'running') done.push(`pushed off "${it.title}": it's already running, so it finishes, but nothing ships until he says so`);
      else if (l) done.push(`pushed off "${it.title}": left for tomorrow's report`);
    } catch (e) {
      console.error(`jarvis nightly failed: ${k ? 'keeping' : 'pushing off'} "${it.title}": ${e.message}`);
      done.push(`${k ? 'kept' : 'pushed off'} "${it.title}": FAILED — ${e.message}`);
    }
  }
  const undecided = last.items.filter((i) => !keep.includes(i.n) && !later.includes(i.n)).map((i) => `"${i.title}"`);
  await setS(KEY, JSON.stringify({ ...last, answered: true, keep, later })).catch((e) => console.error(`jarvis nightly failed: saving his answer: ${e.message}`));
  return `[TONIGHT'S REPORT — his message answers it; the code already acted on it:\n${done.map((d) => `- ${d}`).join('\n')}${undecided.length ? `\nNot decided yet: ${undecided.join(', ')} (ask him about those in one line).` : ''}\nTell him in plain words what's happening with each one, first person, no job or list numbers. Say plainly if anything FAILED.]`;
}

const enabled = () => String(process.env.JARVIS_NIGHTLY || '').toLowerCase() !== 'off';
module.exports = { tick, reportText, answer, nextMorning, KEY, enabled, _setDeps: (x) => { deps = x; } };
