// Worker #511 (2026-12-20, J.A.R.V.I.S.): asked "is everything stopped?", he answered truly that four switches were off and
// "the other scheduled jobs are still live and will fire on their normal schedule", and the reply check (server/replyCheck.js)
// called it an empty claim: the [SWITCHES] receipt only named what was OFF, and the record said "Running right now: nothing on the
// job list", which read as "nothing is live". Now the receipt names what is ON, and the record and the judge say switches aren't jobs.
const assert = require('assert');
const store = {};
const fake = { getSetting: async (k, f) => (k in store ? store[k] : f), setSetting: async (k, v) => { store[k] = String(v); } };
const sw = require('../switches');
sw._setDeps(fake);
require('../talonSwitch')._setDeps({ ...fake, cancelQuickLimits: async () => 0, trades: async () => [], tell: async () => {} });
require('./fake-intent').install({ 'all or one': {}, 'switch scope': () => 'PART' });
const RC = require('../replyCheck');

(async () => {
  for (const k of ['nightly_review', 'gap_audit']) await sw.set([k], false);
  const l = await sw.list();
  assert.match(l, /OFF now: [^\n]*nightly review/i, 'off list still there');
  const on = /ON now \([^)]*\): ([^\n]*)/.exec(l);
  assert.ok(on, 'the receipt names what is ON');
  assert.ok(!/nightly review|gap audit/i.test(on[1]), 'an off switch is not in the ON list');
  assert.ok(on[1].includes(sw.SWITCHES.stock_desk[0]), 'an on switch is in the ON list');
  assert.match(l, /runs by itself on its own schedule/, 'ON says it fires on its schedule');
  assert.ok(!/Every one he can switch/.test(l), 'no third list that repeats both');

  // All off: says so, never an empty ON list read as "nothing".
  for (const k of Object.keys(sw.SWITCHES)) await sw.set([k], false);
  assert.match(await sw.list(), /ON now \([^)]*\): nothing, everything is off/);
  for (const k of Object.keys(sw.SWITCHES)) await sw.set([k], true);
  assert.match(await sw.list(), /OFF now: nothing, everything is on/);

  // The record: an empty job list is work in progress only.
  const rec = RC.record({ tags: [{ name: 'SWITCHES' }, { name: 'JOBS' }], results: l }, () => true);
  assert.match(rec, /Jobs running right now: nothing on the job list \(that is work in progress only; scheduled desks and loops are SWITCHES, not jobs\)/);
  assert.match(rec, /ON now/, 'the ON list reaches the judge');
  assert.match(RC.record({ running: 'job 4 running' }), /Jobs running or just finished right now \(work in progress/);
  // The judge is told: a switch that is on is live and fires on schedule; an empty job list doesn't make it off.
  assert.match(RC.SYSTEM, /SWITCHES ARE NOT JOBS/);
  assert.match(RC.SYSTEM, /still live or will fire on schedule is true \(with no \[SWITCHES\] result/);
  // and it still calls a false "it's off" UNTRUE: the old rule is kept.
  assert.match(RC.SYSTEM, /is on \/ off, and the RECORD doesn't show it/);
  console.log('test-switches-are-not-jobs: ok');
})().catch((e) => { console.error(e); process.exit(1); });
