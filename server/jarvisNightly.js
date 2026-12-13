// J.A.R.V.I.S.'s 9 PM ET status report (owner, 2026-12-11, build list item 16): every night, from his bot,
// short and plain: what finished today, what's waiting to ship (finished code jobs whose branch isn't in main,
// open pull requests), and what's running or waiting in line. Pure code from app_settings.workers
// (server/workers.js) and the persona jobs (server/jobProgress.js), plus GitHub for the merge state and open PRs.
// Always sent, even on a quiet day: it is his nightly status. Spoken switch `jarvis_nightly`
// (schedule in index.js); JARVIS_NIGHTLY=off stops it for the deployment. Failures log
// "jarvis nightly failed: …" (the sentinel's SCHEDULED). node server/scripts/test-jarvis-nightly.js.
let deps = null; // tests: { workers, jobs, prs, merged(w), tell(text), now }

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
  const finished = workers.filter((w) => endedToday(w.endedAt) && (w.status === 'done' || w.partial)).sort((a, b) => a.endedAt - b.endedAt);
  const notFinished = workers.filter((w) => endedToday(w.endedAt) && !(w.status === 'done' || w.partial) && ['failed', 'needs_you'].includes(w.status));
  const jobsDone = jobs.filter((j) => endedToday(j.endedAt) && j.status === 'done');
  const jobsFailed = jobs.filter((j) => endedToday(j.endedAt) && j.status === 'failed');
  const name = (p) => require('./jobProgress').personaName(p);

  // Waiting to ship: a finished code job with work pushed whose branch isn't in main (GitHub says so; unknown is said as unknown).
  const candidates = workers.filter((w) => require('./workers').shippable(w) && !w.shipped && /pushed/.test(w.pushed || ''));
  const states = await Promise.all(candidates.map((w) => Promise.resolve(merged(w)).catch(() => null)));
  const waiting = candidates.filter((w, i) => states[i] === false);
  const unknown = candidates.filter((w, i) => states[i] === null);
  const branchesWaiting = new Set(waiting.map((w) => w.branch));
  const openPrs = (prs || []).filter((p) => !branchesWaiting.has(p.branch));

  const running = workers.filter((w) => w.status === 'running').sort((a, b) => (a.slot || 9) - (b.slot || 9));
  const inLine = workers.filter((w) => w.status === 'queued');
  const jobsRunning = jobs.filter((j) => j.status === 'running');

  const parts = [];
  const date = new Date(now).toLocaleDateString('en-US', { timeZone: 'America/New_York', weekday: 'long', month: 'short', day: 'numeric' });
  parts.push(`🌙 Tonight's report, ${date}`);
  const fin = [...finished.map((w) => `${cut(w.title)}${w.partial ? ' (partly done)' : ''}${whose(w)}`), ...jobsDone.map((j) => `${name(j.persona)}: ${cut(j.title)}`)];
  parts.push(fin.length ? `✅ Finished today (${fin.length}):\n${listOf(fin, (x) => x)}` : '✅ Finished today: nothing.');
  const bad = [...notFinished.map((w) => `${cut(w.title)} (${w.status === 'needs_you' ? 'needs you' : 'failed'})${whose(w)}`), ...jobsFailed.map((j) => `${name(j.persona)}: ${cut(j.title)} (failed)`)];
  if (bad.length) parts.push(`❌ Didn't finish today (${bad.length}):\n${listOf(bad, (x) => x)}`);
  const ship = [...waiting.map((w) => `${cut(w.title)} (number ${w.id} — say "push ${w.id}")${whose(w)}`), ...openPrs.map((p) => `Pull request ${p.number}: ${cut(p.title)}`)];
  parts.push(ship.length ? `📦 Waiting to ship (${ship.length}):\n${listOf(ship, (x) => x)}` : '📦 Waiting to ship: nothing.');
  if (unknown.length) parts.push(`❔ Couldn't check GitHub for: ${unknown.map((w) => cut(w.title, 40)).join(', ')}.`);
  if (prs === null && !deps) parts.push('❔ Couldn\'t read the open pull requests from GitHub tonight.');
  const run = [...running.map((w) => `${cut(w.title)} — ${w.percent != null ? `${w.percent}%` : 'planning'}${whose(w)}`), ...jobsRunning.map((j) => `${name(j.persona)}: ${cut(j.title)} — ${j.percent != null ? `${j.percent}%` : 'starting'}`)];
  parts.push(run.length ? `🔧 Running now (${run.length}):\n${listOf(run, (x) => x)}` : '🔧 Running now: nothing.');
  if (inLine.length) parts.push(`⏳ Waiting in line (${inLine.length}):\n${listOf(inLine, (w) => `${cut(w.title)}${whose(w)}`)}`);
  if (!fin.length && !bad.length && !ship.length && !run.length && !inLine.length) parts.push('A quiet day: nothing finished, nothing waiting, nothing running.');
  return parts.join('\n\n');
}

async function tick() {
  const text = await reportText();
  if (deps && deps.tell) await deps.tell(text);
  else await require('./workers').tellOwner(text, 'jarvis');
  return { sent: true, chars: text.length };
}

const enabled = () => String(process.env.JARVIS_NIGHTLY || '').toLowerCase() !== 'off';
module.exports = { tick, reportText, enabled, _setDeps: (x) => { deps = x; } };
