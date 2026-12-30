// Where a Claude call came from (worker #293, owner 2026-12-07: "usage is going down way too fast").
// Every subscription CLI call (claudeSub.js) and every J.A.R.V.I.S. engine turn is recorded per SOURCE
// per ET day (workerUsage.recordCli). The source is, in order: an explicit `source` option on claudeText,
// the async context set by `withSource` (a persona turn sets "<persona>: <round>"), the file that called
// claudeText when that file is in FILE_SOURCES, else "unlabeled" (the calling file is counted and logged
// so the next label is easy to add). Measuring only: nothing here changes what runs.
const { AsyncLocalStorage } = require('async_hooks');
const path = require('path');
const als = new AsyncLocalStorage();

const withSource = (label, fn) => als.run({ label: clean(label) }, fn);
// Is he waiting on this right now? His own message's turn, and everything in it, goes first (claudeSub.cliSlot; owner, 2026-12-23:
// "bro i need working tools": 1-4 minutes a reply behind background work). A meeting or desk it sets off runs with live = false.
const liveAls = new AsyncLocalStorage();
const withLive = (on, fn, { talk = false } = {}) => liveAls.run({ live: !!on, talk: !!on && talk }, fn);
const isLive = () => !!(liveAls.getStore() || {}).live;
// A.R.A. talking to him has a place of her own (claudeSub `talk`). The moment her turn becomes background work it is work like any
// other: it gives up his place in line, or a few of them took every spot and she couldn't answer his next message for up to 90 s
// (owner, 2026-12-30: "if I talk to her, she's supposed to be talking back while the things are still working").
const isTalk = () => !!(liveAls.getStore() || {}).talk;
const background = () => { const s = liveAls.getStore(); if (s) { s.live = false; s.talk = false; } };
const current = () => { const s = als.getStore(); return s && s.label ? s.label : null; };
const clean = (s) => String(s || '').replace(/\s+/g, ' ').trim().slice(0, 60);

// calling file -> label, for the claudeText call sites that don't pass one
const FILE_SOURCES = {
  'claimCheck.js': 'claim check classifier', 'laneCheck.js': 'lane check', 'followThrough.js': 'follow-through classifier',
  'talonSwitch.js': 'talon switch intent', 'workers.js': 'worker go intent', 'briefIntent.js': 'brief intent',
  'ownerProfile.js': 'owner profile', 'openThreads.js': 'open threads', 'araList.js': 'running list', 'nightlyReview.js': 'nightly review',
  'memoryStore.js': 'memory extraction', 'newsWire.js': 'news wire / breaking watch', 'atlasInvest.js': 'stock desk',
  'moneyWatch.js': 'money watch', 'morningBrief.js': 'morning brief', 'dayNudge.js': 'day nudge',
  'siteDesk.js': 'website desk', 'councilMeeting.js': 'council', 'wokeRead.js': 'woke read', 'wokeTheory.js': 'woke theory', 'havenHealth.js': 'haven health',
  'aishaPolitics.js': 'aisha politics', 'talonBrain.js': 'talon brain', 'talonUpdate.js': 'talon update', 'talonQuick.js': 'talon quick scalp',
  'araEscalate.js': 'ara escalation', 'araFinds.js': 'ara finds', 'scribeVoice.js': 'scribe voice', 'stephanieCourse.js': 'stephanie course',
  'clipScan.js': 'clip scan', 'rawEdit.js': 'raw edit', 'browserAgent.js': 'browser agent', 'siteLogins.js': 'site logins',
  'fixVerify.js': 'fix verify judge', 'dailyBriefing.js': 'daily briefing',
  // worker #333: files that showed up unlabeled (persona turns and relays carry their own context label first)
  'personaRuntime.js': 'persona runtime (memory query / deep research / other)', 'personaVoice.js': 'ara voice script',
  'scribeMonday.js': 'monday scripts', 'autoAtlas.js': 'atlas auto review', 'inboundScan.js': 'inbound scan', 'autoScout.js': 'scout signals',
  'seleneTrends.js': 'instagram watch', 'scoutOutreach.js': 'scout outreach',
  'araDeep.js': 'ara deep / router', 'teamIntent.js': 'team intent', 'bookReports.js': 'stephanie book report', 'ideaCards.js': 'stephanie idea cards', 'bookFollow.js': 'stephanie book quiz', 'execTeam.js': 'exec team', 'execProjects.js': 'exec team', 'standingRule.js': 'standing rule',
  'intentJudge.js': 'owner intent judge',
  'cityTalk.js': 'city talk', 'replyCheck.js': 'reply check', 'stopWork.js': 'stop jobs', 'jobScope.js': 'job scope', 'jobLessons.js': 'job lessons', 'araGrade.js': 'ara grade', 'araTalk.js': 'ara in her words', 'leadCheck.js': 'jarvis check', 'qualityEye.js': 'quality eye', 'secondBrain.js': 'second brain',
};
// First stack frame outside llm.js / claudeSub.js / this file: { file, label|null }.
function fromStack(stack = new Error().stack) {
  for (const line of String(stack).split('\n').slice(1)) {
    const m = /\(?((?:\/|[A-Za-z]:\\)[^():]+\.js):\d+:\d+\)?\s*$/.exec(line.trim());
    if (!m) continue;
    const file = path.basename(m[1]);
    if (['llm.js', 'claudeSub.js', 'claudeSource.js'].includes(file)) continue;
    return { file, label: FILE_SOURCES[file] || null };
  }
  return { file: 'unknown', label: null };
}
// What to record for a call: an explicit label wins, then the context, then the file, then "unlabeled".
function resolve(explicit, stack) {
  const lab = clean(explicit) || current();
  if (lab) return { source: lab, file: null };
  const f = fromStack(stack);
  return f.label ? { source: f.label, file: null } : { source: 'unlabeled', file: f.file };
}
module.exports = { withLive, isLive, isTalk, background, withSource, current, resolve, fromStack, FILE_SOURCES, clean };
