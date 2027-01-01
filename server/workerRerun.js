// A code job that fails reruns itself (owner, 2026-12-09 8:47 PM ET: "If it fails, it needs to rerun
// until it's fixed and ready."). Pure decisions live here; server/workers.js does the dispatching.
//
// A run that ends FAILED, PARTLY DONE, with no report, or dies is dispatched again on the same branch
// and issue (the multi-run machinery: leg, CONTINUE), with a note on the issue holding the failure
// reason; worker.yml puts every earlier run's report (and that note) in the next run's prompt. No hard
// stop: it keeps going until DONE, until he stops it ([WORKER_STOP]) or switches it off (spoken switch
// "auto rerun", key worker_auto_rerun, default on). Not rerun: a job he stopped, a report that asks
// for something only he can give, integration and conflict-fix jobs (they have their own rounds), and
// browse / research jobs.
//
// Usage / rate limits are not a bad approach: the next run waits until the reset time the message
// names (plus a few minutes), else backs off 30 min -> 1 h -> 2 h. The wait is saved on the job
// (app_settings.workers), so a restart keeps it. node server/scripts/test-worker-rerun.js
const LIMIT = /\b(?:hit your (?:\w+ )?(?:usage )?limit|usage limit (?:reached|exceeded|hit)|weekly limit|session limit|limit reached|too many requests|quota (?:exceeded|reached)|credit balance is too low|overloaded_error|rate[ -]?limit(?:ed)? (?:error|exceeded|reached)|(?:error|status)[: ]*429|429 (?:too many|rate))/i;
const NOTIFY_AFTER = 5; // failed runs in a row before he hears what keeps breaking
const BACKOFF_MS = [30, 60, 120].map((m) => m * 60e3);
const MAX_WAIT_MS = 8 * 24 * 3600e3;
const MONTHS = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'];
const NO_RERUN_PURPOSE = new Set(['rebase', 'integration']);
const bufferMs = () => (Number(process.env.WORKER_RERUN_BUFFER_MIN) || 5) * 60e3;

// "resets 1am (UTC)", "resets 3:30 pm (America/New_York)", "resets Dec 11 at 1am", "resets in 2 hours".
function tzOffsetMs(date, tz) {
  const p = Object.fromEntries(new Intl.DateTimeFormat('en-US', { timeZone: tz, hourCycle: 'h23', year: 'numeric', month: 'numeric', day: 'numeric', hour: 'numeric', minute: 'numeric', second: 'numeric' }).formatToParts(date).map((x) => [x.type, x.value]));
  return Date.UTC(+p.year, +p.month - 1, +p.day, +p.hour, +p.minute, +p.second) - Math.floor(date.getTime() / 1000) * 1000;
}
function wallToUtc(y, mo, d, h, mi, tz) {
  const guess = Date.UTC(y, mo, d, h, mi);
  const t = guess - tzOffsetMs(new Date(guess), tz);
  return guess - tzOffsetMs(new Date(t), tz);
}
function parseReset(text, now = Date.now()) {
  const s = String(text || '');
  const rel = /resets?\s+in\s+(\d+(?:\.\d+)?)\s*(d(?:ays?)?|h(?:ours?|rs?)?|m(?:in(?:ute)?s?)?)\b/i.exec(s);
  if (rel) {
    const n = Number(rel[1]), u = rel[2][0].toLowerCase();
    const at = now + n * (u === 'd' ? 86400e3 : u === 'h' ? 3600e3 : 60e3) + bufferMs();
    return at - now <= MAX_WAIT_MS ? at : null;
  }
  const m = /resets?\s+(?:at\s+)?(?:(?:on\s+)?([A-Za-z]{3,9})\.?\s+(\d{1,2})(?:st|nd|rd|th)?,?\s*(?:at\s+)?)?(\d{1,2})(?::(\d{2}))?\s*([ap]\.?m\.?)?\s*(?:\(([^)]+)\))?/i.exec(s);
  if (!m) return null;
  let mon = null;
  if (m[1]) { mon = MONTHS.indexOf(m[1].slice(0, 3).toLowerCase()); if (mon < 0) return null; }
  let h = Number(m[3]); const mi = Number(m[4] || 0);
  const ap = m[5] ? m[5][0].toLowerCase() : '';
  if (mi > 59 || h > 23 || (ap && (h < 1 || h > 12))) return null;
  if (ap === 'p' && h < 12) h += 12;
  if (ap === 'a' && h === 12) h = 0;
  const tz = (m[6] || 'America/New_York').trim();
  try { new Intl.DateTimeFormat('en-US', { timeZone: tz }); } catch { return null; }
  const p = Object.fromEntries(new Intl.DateTimeFormat('en-US', { timeZone: tz, year: 'numeric', month: 'numeric', day: 'numeric' }).formatToParts(new Date(now)).map((x) => [x.type, x.value]));
  let at;
  if (mon != null) {
    at = wallToUtc(+p.year, mon, Number(m[2]), h, mi, tz);
    if (at <= now) at = wallToUtc(+p.year + 1, mon, Number(m[2]), h, mi, tz);
  } else {
    at = wallToUtc(+p.year, +p.month - 1, +p.day, h, mi, tz);
    if (at <= now) at = wallToUtc(+p.year, +p.month - 1, +p.day + 1, h, mi, tz);
  }
  at += bufferMs();
  return at > now && at - now <= MAX_WAIT_MS ? at : null;
}

// The start of a report where a usage limit shows: a real limit failure is a short message, so only the
// opening of the report counts (a long report that merely mentions a rate limit in code is not one).
function limitText(text) {
  const t = String(text || '').trim();
  const head = t.slice(0, 400);
  // The provider's own message names "hit your ... limit"; anything else must be a short report, so a long
  // report that merely discusses limits (or a task about them) is never taken for one.
  return LIMIT.test(head) && (/hit your (?:\w+ )?(?:usage )?limit/i.test(head) || t.length <= 600) ? head : '';
}
// When the next run may start after a limit: the reset the message names, else 30 min -> 1 h -> 2 h.
function limitWait(text, hits = 0, now = Date.now()) {
  const at = parseReset(text, now);
  if (at) return { at, parsed: true };
  return { at: now + BACKOFF_MS[Math.min(hits, BACKOFF_MS.length - 1)], parsed: false };
}

// Only he can give it: a code, a phone approval, his card or ID, his OK, a key he holds, or a decision.
const ONLY_HIM = /\b(?:texted|sms|text message|authenticator|2fa|captcha|government id|photo id|credit card|debit card|card number|needs? your (?:ok|decision|approval|go[ -]ahead|key|password|login)|waiting (?:on|for) (?:you|your|mr\.? burrus|him)|(?:i|we) need (?:you|your|mr\.? burrus|him)\b|only you (?:can|have|hold)|api key (?:only )?you|your decision)\b/i;
function needsHim(text, partial) {
  const t = String(text || '');
  if (ONLY_HIM.test(t.slice(0, 1500))) return true;
  // A PARTLY DONE with a risk left under NEEDS YOUR OK is waiting on him (trading / money / auth, a key only he has).
  if (partial && /—\s*NEEDS YOUR OK\b|^\s*NEEDS YOUR OK\b/im.test(t)) return true;
  return false;
}
// A job that cannot be rerun by code at all.
const SERVER_ENV = /no GITHUB_TOKEN on the server/i;

const oneLine = (t, n = 240) => String(t || '').replace(/\s+/g, ' ').trim().slice(0, n);

// The first reruns start at once; a job that keeps failing spaces them out (5, 10, then 15 min) so a broken setup never spins.
const gapMs = (streak) => (streak <= 2 ? 0 : Math.min(15, (streak - 2) * 5) * 60e3);

// Decide what happens to a finished run. out = { status, result, partial } AFTER codeStatus.
// Returns null (report it as before) or { kind: 'limit'|'failure', at, reason, parsed }.
// ctx: { on: switch state, aborted: he stopped it, now, bodyOf(text) }
function decide(w, out, ctx = {}) {
  const now = ctx.now || Date.now();
  if (ctx.on === false) return null;
  if (!w || w.kind !== 'code' || NO_RERUN_PURPOSE.has(w.purpose)) return null;
  if (ctx.aborted || out.status === 'stopped' || out.status === 'done') return null;
  if (!['failed', 'unfinished'].includes(out.status) && !(out.status === 'needs_you' && out.partial)) return null;
  const text = String(ctx.body !== undefined ? ctx.body : out.result || '');
  if (SERVER_ENV.test(text)) return null;
  // Something of it waits on him, but its own last round still found a flaw it can fix: that is fixed first (owner, 2027-01-01).
  if (needsHim(text, !!out.partial) && !require('./unfinished').stillFound(text).length) return null;
  const lim = limitText(text);
  if (lim) {
    const wait = limitWait(lim, w.limitHits || 0, now);
    return { kind: 'limit', at: wait.at, parsed: wait.parsed, reason: oneLine(lim) };
  }
  const streak = (w.failStreak || 0) + 1;
  return { kind: 'failure', at: now + gapMs(streak), reason: oneLine(text || 'it ended with no report') };
}

// The note posted on the issue before the next run: worker.yml feeds every comment that starts with
// "<!-- worker-result" into the next run's prompt, so it reads this with the earlier reports.
function issueNote(w, d, leg) {
  const head = `<!-- worker-result status=rerun-note leg=${leg} -->`;
  if (d.kind === 'limit') return `${head}\nRun ${leg} stopped on a usage limit before it could finish: "${d.reason}". That says nothing about the approach: carry on from the earlier reports and the commits on this branch.`;
  if (d.kind === 'resume') return `${head}\nRun ${leg} was put on hold and is being picked back up now. Its work is on this branch: start by reading the earlier reports and the commits, keep all of it, and carry on from what was left until it is DONE.`;
  if (d.kind === 'check') return `${head}\nRun ${leg} finished, but it was opened and checked, and sent back. ${d.reason}\nThe work is on this branch: keep everything that is right, change only what is named, prove it (paste the test output; upload a picture of anything that can be seen), and report DONE again with the whole result, not only the change.`;
  if (d.kind === 'grade') return `${head}\nRun ${leg} finished, but A.R.A. sent it back. ${d.reason}\nThe work is on this branch: keep everything that is right, change only what she named, test it, and report DONE again with the whole result, not only the change.`;
  return `${head}\nRun ${leg} did not finish (${(w.failStreak || 0) + 1} failed run(s) in a row). Reason: ${d.reason}\nThis run must try a genuinely different approach from the ones in the earlier reports: don't repeat what already failed. Read each earlier report's reason, find the root cause, and keep going until it is DONE.`;
}

function noticeText(w, reasons) {
  const quoted = reasons.slice(-NOTIFY_AFTER).map((r, i) => `${i + 1}. "${oneLine(r, 200)}"`).join('\n');
  return `🔁 I've tried "${w.title}" ${NOTIFY_AFTER} times in a row and it keeps failing. What keeps breaking:\n${quoted}\n\nI'm not stopping: I'm running it again with a different approach. Say stop on it if you want me to quit, or tell me what to change.${w.issueUrl ? `\n\nIssue: ${w.issueUrl}` : ''}`;
}

module.exports = { gapMs, parseReset, limitText, limitWait, needsHim, decide, issueNote, noticeText, NOTIFY_AFTER, NO_RERUN_PURPOSE, BACKOFF_MS };
