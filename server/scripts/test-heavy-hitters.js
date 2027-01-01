// node server/scripts/test-heavy-hitters.js — the owner's 2026-12-21 review of A.R.A. and J.A.R.V.I.S. Nothing outside is touched.
const Module = require('module');
const assert = require('assert');
const settings = {};
const load = Module._load;
Module._load = function (req, parent, ...rest) {
  if (req === './db' || req === '../db') return { query: async () => ({ rows: [] }) };
  if (req === './syncStore' || req === '../syncStore') return { getSetting: async (k, f) => (k in settings ? settings[k] : f), setSetting: async (k, v) => { settings[k] = String(v); }, syncedRows: async () => [], syncedRow: async () => null, upsertSyncRow: async () => {}, newId: () => 'id', todayET: () => '2026-12-21' };
  return load.call(this, req, parent, ...rest);
};
const quietErr = console.error; console.error = () => {};
(async () => {
  // 1. The hand-off check is out: a plain order goes, a question or a chat doesn't.
  const TI = require('../teamIntent');
  TI._setDeps({ claudeText: async () => { throw new Error('limit'); } });
  const offer = 'Want me to send the redo to S.C.R.I.B.E.?';
  assert.strictEqual(await TI.wantsTeam({ userText: 'Yes, do it', persona: 'ara', target: 'scribe', lastReply: offer }), true);
  assert.strictEqual(await TI.wantsTeam({ userText: 'Tell him to redo all of them', persona: 'ara', target: 'scribe' }), true);
  assert.strictEqual(await TI.wantsTeam({ userText: 'Yes, do it', persona: 'ara', target: 'atlas', lastReply: offer }), false, 'only the teammate she named');
  assert.strictEqual(await TI.wantsTeam({ userText: 'Is that good?', persona: 'ara', target: 'scribe', lastReply: offer }), false);
  assert.strictEqual(await TI.wantsTeam({ userText: "Don't send it yet", persona: 'ara', target: 'scribe', lastReply: offer }), false);
  // A working NO still holds; the second look reads the hand-off itself.
  let model = '';
  TI._setDeps({ claudeText: async (sys, m, o) => { model = o.model; return /THE HAND-OFF/.test(m[0].content) ? 'YES' : 'NO'; } });
  assert.strictEqual(await TI.wantsTeam({ userText: 'redo the scripts for a general audience', persona: 'ara', target: 'scribe' }), false);
  assert.strictEqual(await TI.secondLook({ userText: 'redo the scripts for a general audience', persona: 'ara', target: 'scribe', message: 'Redo the scripts' }), true);
  assert.match(model, /sonnet/);

  // 2. One order goes once; a new message from him, a different job or a failed try goes again.
  const D = require('../delegation');
  D.noteOrder('ara', 'jarvis', 'Build the Blessed Visionary website preview with the new logo', 'have Jarvis build the site preview', 1000);
  assert.ok(D.sentAlready('ara', 'jarvis', 'Build the Blessed Visionary website preview, new logo please', 'have Jarvis build the site preview', 60e3));
  assert.strictEqual(D.sentAlready('ara', 'jarvis', 'Build the Blessed Visionary website preview', 'send it again', 60e3), null);
  assert.strictEqual(D.sentAlready('ara', 'jarvis', 'Repair the calendar reminder timing', 'have Jarvis build the site preview', 60e3), null);
  assert.strictEqual(D.sentAlready('ara', 'jarvis', 'Build the Blessed Visionary website preview', 'have Jarvis build the site preview', 11 * 60e3), null);
  D.dropOrder('ara', 'jarvis', 'have Jarvis build the site preview');
  assert.strictEqual(D.sentAlready('ara', 'jarvis', 'Build the Blessed Visionary website preview with the new logo', 'have Jarvis build the site preview', 60e3), null);

  // 3. "Stop all builds and auto fixes until further notice" holds what starts by itself; a plain stop doesn't.
  const SW = require('../stopWork'), S = require('../switches'), J = require('../intentJudge');
  const ask = J.ask; let answer = '{"stop":["w9"],"hold":true}';
  J.ask = async () => answer;
  const stopped = [];
  SW._setDeps({ items: async () => [{ id: 'w9', board: 'jarvis', title: 'Claim fix: X', mins: 1 }], stop: async (i) => { stopped.push(i.id); return true; } });
  answer = '{"stop":["w9"],"hold":false}';
  let r = await SW.tag('STOP_JOBS', 'that one', { asked: 'stop that job', persona: 'jarvis' });
  assert.match(r, /No switch/); assert.strictEqual(await S.isOn('auto_builds'), true);
  answer = '{"stop":["w9"],"hold":true}';
  r = await SW.tag('STOP_JOBS', 'all builds', { asked: 'stop all builds, all auto fixes, until further notice', persona: 'jarvis' });
  assert.match(r, /stopped 1.*HELD/s); assert.deepStrictEqual(stopped, ['w9', 'w9']);
  for (const k of ['auto_builds', 'nightly_review', 'gap_audit', 'annoyance_review', 'worker_auto_rerun', 'auto_fix_live']) assert.strictEqual(await S.isOn(k), false, k);
  for (const k of ['trading', 'morning_brief', 'news_wire', 'sentinel_x']) assert.strictEqual(await S.isOn(k), true, k);
  process.env.GITHUB_TOKEN = 'x';
  assert.strictEqual(await require('../claimCheck').file({ persona: 'ara', name: 'A.R.A.', kind: 'x', said: 'done', cause: 'bug', asked: 'do it' }), '', 'no claim fix while held');
  // Nothing running: the hold still lands.
  settings.switch_auto_builds = 'on'; SW._setDeps({ items: async () => [] }); answer = '{"stop":[],"hold":true}';
  assert.match(await SW.tag('STOP_JOBS', 'builds', { asked: 'no new builds until I say', persona: 'jarvis' }), /nothing is running.*HELD/s);
  assert.strictEqual(await S.isOn('auto_builds'), false);
  J.ask = ask;

  // 4. Past skips are history and carry what the switch is now.
  settings.cron_skips = JSON.stringify({ gap_audit: { reason: 'switch', count: 2, last: Date.now() } }); settings.switch_auto_builds = 'on';
  assert.match(await require('../cronWatch').summary(), /HISTORY.*gap_audit \(switch is ON right now\)/s);

  // 5. The truth check has no canned "I don't know".
  const RC = require('../replyCheck');
  for (const v of [RC.parse('{"verdict":"GUESSED","quote":"x"}'), RC.parse('{"verdict":"UNTRUE","guessed":true,"quote":"x"}')]) assert.doesNotMatch(RC.strip('x', v), /don't know|not sure|can't/i);
  assert.match(RC.ROUND({ verdict: 'UNTRUE', guessed: true }), /never the answer to something a tag can read/);

  // 6. A bot's own pin is never answered.
  const src = require('fs').readFileSync(require.resolve('../routes/telegram'), 'utf8');
  assert.ok(src.indexOf('msg.pinned_message') < src.indexOf("'This bot is private.'"));

  // 7. A report that says DONE over a list with NOT DONE is unfinished; a clean one is done.
  const W = require('../workers');
  const rep = (x) => ({ status: 'done', result: `DONE\nFixed it.\n\nASKED AND DONE:\n- logo — DONE (render)\n- shop button — ${x}\n\nPROOF: tests` });
  assert.strictEqual(W.codeStatus(rep('NOT DONE (no time)')).status, 'unfinished');
  assert.strictEqual(W.codeStatus(rep('DONE (clicked it)')).status, 'done');
  assert.strictEqual(W.codeStatus({ status: 'done', result: 'DONE\nNothing left NOT DONE here.' }).status, 'done');

  // 8. The "never express emotions" rule leaves every prompt; others stay.
  const P = require('../ownerProfile');
  const n = P.normalize('- [ara] Never state or express emotions in responses. (2026-12-21)\n- [selene] Selene\'s voice stays steady/flat with no emotion (2026-11-28)', '');
  assert.doesNotMatch(n, /Never state or express emotions in responses/); assert.match(n, /Selene's voice stays steady/);
  console.error = quietErr;
  console.log('heavy hitters ok'); process.exit(0);
})().catch((e) => { console.error = quietErr; console.error(e); process.exit(1); });
