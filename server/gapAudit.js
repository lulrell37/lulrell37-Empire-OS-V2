// Weekly code gap audit (owner, 2026-12-04: "Let's make this code search for gaps a routine
// thing… every Sunday… at night, it does a code search between 12 and 5, just like the memory
// thing… just find any gaps.").
//
// Every Sunday between 12:00 and 4:59 AM ET (ET hour and weekday read with Intl, so DST never
// moves it) `tick` starts FOUR code workers (workers.start, purpose 'gapaudit', no Start card,
// like nightlyReview.js / autoFix.js), one per area of the manual audits of 2026-12-04. Each
// looks at what changed in main since the last audit first (git log since `last_sha`), then the
// whole area, and skips gaps already reported (fingerprints in app_settings.gap_audit.seen, 120
// days). It never changes trading, money or auth logic (those go under NEEDS YOUR OK).
// NOTHING SHIPS ON ITS OWN: each report comes from J.A.R.V.I.S.'s bot waiting on his push; when
// all four reported he also gets one summary line.
//
// Once per ET date: `areas` in the state records each worker as soon as it starts, so a restart
// mid-window or a second tick never starts one twice; a worker that can't start leaves its area
// open and the next tick in the window retries only that one. `last_day` is set when all four
// are started. GAP_AUDIT=off stops it, spoken switch `gap_audit`. Failures log
// `gap audit failed: why` (sentinel SCHEDULED). node server/scripts/test-gap-audit.js.
const KEY = 'gap_audit';
const TZ = 'America/New_York';
const WINDOW_START_H = 0, WINDOW_END_H = 5; // ET, end exclusive
const SEEN_DAYS = 120;
const PAST_IN_TASK = 40;

const COMMON = `Server only, touch no app files (src/, app config); APK builds are on hold. This is the WEEKLY gap audit Mr. Burrus ordered (2026-12-04): "any gap in the code. I need it looked at, checked, fixed." His standing rule since 2026-11-22: nothing shuts down, stops or breaks quietly; A.R.A. tells him.`;

const AREAS = [
  { key: 'tags', title: 'Gap audit 1: tags, switches, gates and false claims', task: `YOUR AREA: every command tag and gate a persona can trigger: server/personaRuntime.js (runInjections, applyEffects, REPLAY_SAFE, relay gates), server/personaTools.js, server/switches.js, server/away.js, server/araConfirm.js, server/claimCheck.js, server/followThrough.js, server/talonSwitch.js (read only), server/workerTools.js GATED list, server/jobProgress.js cancel. Look for: (a) a tag whose scope can be wider than his words (one word acting on everything, fuzzy matches hitting several targets, all-or-nothing batches where one refusal blocks the rest); (b) a persona able to say something happened without a receipt (claims that claimCheck/followThrough miss); (c) gates that should need his own message but accept relays, bot-sent turns, replays or pasted text, or the reverse, blocking his real words; (d) tags in a prompt tool line that have no handler, or handlers no prompt mentions; (e) state that is changed and never reported back.` },
  { key: 'loops', title: 'Gap audit 2: loops, desks and silent failures', task: `YOUR AREA: every scheduled loop, desk and cron: server/index.js (schedule, crons), server/sentinel.js (SCHEDULED list, checks), server/loud.js, server/cronClaims.js, server/morningBrief.js, newsWire.js, wokeRead.js, havenHealth.js, aishaPolitics.js, autoAtlas.js, moneyWatch.js, atlasInvest.js, seleneTrends.js, scribeMonday.js, scoutOutreach.js, autoScout.js, siteDesk.js, autoClip.js, dayNudge.js, openThreads.js, ownerProfile.js, chatLogs.js, chatBackup.js, nightlyReview.js, gapAudit.js, stephanieQuiz.js, etsy.js cron. Look for: (a) a loop that can stop, skip or be switched off with nobody told (a skip because a switch is off should be visible to him, at least once a day or when he asks why something didn't come); (b) failures that don't log as "<name> failed: why", or that the sentinel doesn't cover; (c) catch blocks that swallow errors; (d) crons not going through schedule() or missing a switch key; (e) state that can be lost or double-sent across a restart; (f) a thing he asks for on demand being blocked by its scheduled switch. Also check the 5:10 AM briefing and A.R.A.'s morning brief end to end.` },
  { key: 'workers', title: 'Gap audit 3: workers, shipping, redeploys, memory and jobs', task: `YOUR AREA: the machinery he relies on to build and ship: server/workers.js (start, startGate, ownerGo, intentGo, ship, shipBatch, startCombine, integration check, mergedInMain, recover, the Telegram board), server/redeploy.js, server/boot.js, server/autoFix.js, server/featureRequests.js, server/fixVerify.js, server/annoyanceReview.js, server/jobProgress.js, server/memoryStore.js, server/memory.js, server/recall.js, server/jarvisEngine.js, .github/workflows/worker.yml (read only; changes go as a patch file under scripts/). Look for: (a) anything that can tell him something shipped, merged, is live or is running when it isn't; (b) a worker, job or ship that can be lost, run twice or reported twice across a restart; (c) a step that waits forever with nobody told; (d) a gate that starts work he didn't approve or blocks work he did; (e) memory that can be dropped, duplicated or never written; (f) a merge path that skips the integration check or the all-or-nothing rule.` },
  { key: 'money', title: 'Gap audit 4: trading, money, stores and logins (find, fix only what\'s safe)', task: `YOUR AREA: server/talonAutoTrade.js, talonBrain.js, talonQuick.js, talonReentry.js, talonRetest.js, talonCommands.js, talonSwitch.js, talonStrategies.js, talonAlerts.js, talonWatch.js, tradeLocker.js, tradeJournal.js, moneyWatch.js, etsy.js, etsyEdit.js, printify.js, shopify.js, google.js, siteLogins.js, browserAgent.js. Look for: (a) an order that can go in when a switch, the day-loss stop or live arming says it shouldn't, or be refused when he ordered it himself; (b) a position that can end up without a stop, or be sized past the $40 limit; (c) money counted twice or missed; (d) a store change that can happen without his Confirm tap; (e) a token or login that can expire or leak with nobody told; (f) alerts that can be lost. STRICT: do NOT change any trading rule, strategy, sizing, stop logic or live arming, and no money or auth logic, on your own. Fix only plain bugs that change no behaviour he chose (a missing log line, an unhandled error, a crash), with tests. Everything else goes under NEEDS YOUR OK with file:line, the concrete way it misfires and the fix you'd make.` },
];

let deps = null;
const d = () => deps || {
  store: require('./syncStore'),
  workers: require('./workers'),
  send: (text) => require('./autoFix').send(text),
  gh: (p, o) => require('./buildAgent').gh(p, o),
  now: () => Date.now(),
};
const enabled = () => String(process.env.GAP_AUDIT || '').toLowerCase() !== 'off';
let running = false;

async function readState() {
  try { const s = JSON.parse((await d().store.getSetting(KEY)) || '{}') || {}; return { last_day: '', last_sha: '', seen: {}, areas: {}, runs: [], ...s }; } catch { return { last_day: '', last_sha: '', seen: {}, areas: {}, runs: [] }; }
}
const saveState = (s) => d().store.setSetting(KEY, JSON.stringify(s));

// ET date, hour and weekday via Intl (DST-proof; a 23/25-hour day changes nothing here).
function etParts(now) {
  const p = Object.fromEntries(new Intl.DateTimeFormat('en-US', { timeZone: TZ, hourCycle: 'h23', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', weekday: 'short' }).formatToParts(new Date(now)).map((x) => [x.type, x.value]));
  return { day: `${p.year}-${p.month}-${p.day}`, h: Number(p.hour) % 24, sunday: p.weekday === 'Sun' };
}
const inWindow = (now) => { const p = etParts(now); return p.sunday && p.h >= WINDOW_START_H && p.h < WINDOW_END_H; };

const norm = (t) => String(t || '').toLowerCase().replace(/[^a-z0-9 ]+/g, ' ').replace(/\s+/g, ' ').trim();
const fingerprint = (area, text) => `${area}|${norm(text).slice(0, 90)}`;

// The newest commit on main (for "what changed since the last audit").
async function mainSha() {
  try { const c = await d().gh('/repos/lulrell37/lulrell37-Empire-OS-V2/commits/main'); return (c && c.sha) || ''; } catch (e) { console.error(`gap audit failed: couldn't read main's sha: ${e.message}`); return ''; }
}

function taskText(area, state, day, sha) {
  const past = Object.entries(state.seen).filter(([fp]) => fp.startsWith(`${area.key}|`)).slice(-PAST_IN_TASK).map(([, v]) => `- ${v.summary}`).join('\n');
  const since = state.last_sha
    ? `FIRST look at what changed in main since the last audit: run \`git fetch origin main && git log --stat ${state.last_sha}..origin/main -- server/\` (main is at ${sha || 'unknown'} now) and read those changes in your area for new gaps. THEN go through the whole area.`
    : `This is the FIRST scheduled audit (no earlier sha), so go through the whole area. Main is at ${sha || 'unknown'}.`;
  return `[WEEKLY GAP AUDIT ${day} — started by the server, not by Mr. Burrus. He is asleep; he reads your report on Telegram.]

${COMMON}

${since}

${area.task}

${past ? `ALREADY REPORTED IN EARLIER AUDITS (skip these unless the code changed and the gap is back):\n${past}\n\n` : ''}For each gap: file:line, how it fails (a concrete message or state), the fix, and a test in server/scripts. Fix what is safe and test it (bash scripts/install-server-deps.sh; node server/scripts/run-tests.js; node --check on what you changed). Commit on your branch. Never touch main, never merge. NEVER change trading (T.A.L.O.N.), money (A.T.L.A.S., payments, revenue) or auth / login logic on your own: list those under NEEDS YOUR OK with the evidence and the fix you'd make. Nothing ships until he says push; do not say it is live.

Report to a phone: short, plain words, a ranked list (fixed / needs his OK / left alone and why), then WHAT CAN GO WRONG (fix every risk in your fixes until a pass finds nothing new, max 4 rounds; one line per risk ending FIXED (what, test) or NEEDS YOUR OK (why); last line "Rounds run: N; the final round found nothing new"). END the report with these lines, exactly (the server reads them): one \`GAP: <one short line>\` per gap you found (fixed or not), and last \`GAPS: found=N fixed=N needs_ok=N\`. A clean area is \`GAPS: found=0 fixed=0 needs_ok=0\`.
${require('./fixVerify').REPLAY_INSTRUCTION}`;
}

const rx = (t, re) => { const m = String(t || '').match(re); return m ? Number(m[1]) : null; };
function parseCounts(text) {
  const t = String(text || '');
  const found = rx(t, /GAPS:\s*found=(\d+)/i), fixed = rx(t, /GAPS:[^\n]*fixed=(\d+)/i), ok = rx(t, /GAPS:[^\n]*needs_ok=(\d+)/i);
  return { found: found || 0, fixed: fixed || 0, needsOk: ok || 0, parsed: found !== null };
}
const parseGaps = (text) => [...String(text || '').matchAll(/^\s*GAP:\s*(.+)$/gim)].map((m) => m[1].trim().slice(0, 160)).filter(Boolean);

// What the cron calls. Returns what happened; throws only when nothing at all could start.
async function tick({ now = d().now(), force = false } = {}) {
  if (!enabled()) return { skipped: 'GAP_AUDIT=off' };
  if (!force && !inWindow(now)) return { skipped: 'outside Sunday 12-5 AM ET', outside: true };
  if (running) return { skipped: 'already running' };
  running = true;
  try {
    const { day } = etParts(now);
    const state = await readState();
    if (!force && state.last_day === day) return { skipped: 'already started this week', day };
    if (state.current && state.current.day !== day) state.current = null;
    const cur = state.current || (state.current = { day, sha: await mainSha(), areas: {} });
    const started = [], errors = [];
    for (const a of AREAS) {
      if (cur.areas[a.key]) continue; // started by an earlier tick or before a restart
      try {
        const w = await d().workers.start({ kind: 'code', title: a.title, task: taskText(a, state, day, cur.sha), purpose: 'gapaudit' });
        cur.areas[a.key] = { worker: w.id, at: now, reported: false };
        started.push(a.key);
        await saveState(state); // saved per worker so a crash right here can't start it twice
      } catch (e) { errors.push(`${a.key}: ${e.message}`); console.error(`gap audit failed: couldn't start "${a.title}": ${e.message}`); }
    }
    if (Object.keys(cur.areas).length === AREAS.length) {
      state.last_day = day;
      state.runs = [...state.runs, { day, at: now, workers: Object.values(cur.areas).map((x) => x.worker) }].slice(-30);
      await saveState(state);
    }
    if (errors.length && !started.length && !Object.keys(cur.areas).length) throw new Error(`no worker could start (${errors[0].slice(0, 160)})`);
    return { day, started, retry: errors.length ? errors : undefined, complete: state.last_day === day };
  } finally { running = false; }
}

// A gap-audit worker reported (workers.report → onDone). Returns true: handled here.
async function finish(w) {
  const body = require('./fixVerify').keepSection(String(w.result || '').trim(), 3200);
  const head = `🔎 ${w.title} (job #${w.id})`;
  const link = w.issueUrl ? `\n\nFull report: ${w.issueUrl}` : '';
  let text;
  if (w.status !== 'done') text = `${head}\n\n${require('./unfinished').notReady(w) || `⚠️ I didn't finish (${w.status}). Nothing was changed.`}${link}`;
  else if (!/pushed/.test(w.pushed || '')) text = `${head}\n\n${body}\n\nNo code change, so there's nothing to ship.${link}`;
  else text = `${head}\n\n${body}${link}\n\nNothing is live. Say "push" to ship #${w.id}.`;
  try { await d().send(text); } catch (e) { console.error(`gap audit failed: send report #${w.id}: ${e.message}`); }
  try { await record(w); } catch (e) { console.error(`gap audit failed: record #${w.id}: ${e.message}`); }
  return true;
}

// Remember the report's gaps (fingerprints) and, when all four are in, send the summary line.
async function record(w) {
  const state = await readState();
  const cur = state.current;
  const entry = cur && Object.entries(cur.areas).find(([, v]) => v.worker === w.id);
  if (!entry) return;
  const [key, v] = entry;
  if (v.reported) return; // a report handled twice (restart) counts once
  const counts = w.status === 'done' ? parseCounts(w.result) : { found: 0, fixed: 0, needsOk: 0, parsed: false };
  v.reported = true; v.status = w.status; v.counts = counts;
  if (w.status === 'done') for (const g of parseGaps(w.result)) state.seen[fingerprint(key, g)] = { at: Date.now(), worker: w.id, summary: g };
  const cutoff = Date.now() - SEEN_DAYS * 86400000;
  for (const [k, s] of Object.entries(state.seen)) if (s.at < cutoff) delete state.seen[k];
  const all = AREAS.every((a) => cur.areas[a.key] && cur.areas[a.key].reported);
  if (all) {
    const tot = Object.values(cur.areas).reduce((t, x) => ({ found: t.found + x.counts.found, fixed: t.fixed + x.counts.fixed, ok: t.ok + x.counts.needsOk, bad: t.bad + (x.status !== 'done' ? 1 : 0), unparsed: t.unparsed + (x.status === 'done' && !x.counts.parsed ? 1 : 0) }), { found: 0, fixed: 0, ok: 0, bad: 0, unparsed: 0 });
    if (!tot.bad) state.last_sha = cur.sha || state.last_sha; // an area that failed isn't covered: next week looks again from the older sha
    const extra = [tot.bad ? `${tot.bad} worker${tot.bad === 1 ? '' : 's'} didn't finish` : '', tot.unparsed ? `${tot.unparsed} report${tot.unparsed === 1 ? '' : 's'} had no count line` : ''].filter(Boolean).join('; ');
    state.current = null;
    await saveState(state);
    await d().send(`Sunday gap audit: ${tot.found} gaps found, ${tot.fixed} fixed and waiting on your push, ${tot.ok} need your OK.${extra ? ` (${extra}.)` : ''}`);
    return;
  }
  await saveState(state);
}

module.exports = { tick, finish, record, taskText, parseCounts, parseGaps, fingerprint, inWindow, etParts, enabled, AREAS, KEY, readState, _set: (x) => { deps = x; running = false; } };
