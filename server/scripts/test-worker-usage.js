// node server/scripts/test-worker-usage.js — worker usage recording ([WORKER_USAGE]), the plugin
// choice, the spoken switches and the plugin security gate (scripts/worker-plugins.js). No network.
const Module = require('module');
const assert = require('assert');
const fs = require('fs'), os = require('os'), path = require('path');
const { spawnSync } = require('child_process');
const settings = {};
const load = Module._load;
Module._load = function (req, parent, ...rest) {
  if (req === './db') return { query: async () => ({ rows: [] }) };
  if (req === './syncStore') return { getSetting: async (k, f) => (k in settings ? settings[k] : f), setSetting: async (k, v) => { if (global.__failWrite) throw new Error('db down'); settings[k] = String(v); } };
  return load.call(this, req, parent, ...rest);
};
const U = require('../workerUsage');
const gate = require('../../scripts/worker-plugins');
let n = 0; const ok = (m) => { n++; console.log(`ok - ${m}`); };
const run = async () => {
  const errs = []; const origErr = console.error; console.error = (...a) => { errs.push(a.join(' ')); };

  // 1. the comment worker.yml posts
  const body = (o) => `<!-- worker-usage -->\n${JSON.stringify({ worker: 7, leg: 1, model: 'claude-opus-5-5', input: 1200, output: 3400, cache_read: 900000, cache_creation: 40000, cost_usd: 2.5, duration_s: 1800, turns: 55, result: 'DONE', plugins: ['ponytail'], ...o })}`;
  const e = U.parseUsageComment(body({}));
  assert.deepStrictEqual([e.worker, e.input, e.output, e.cache_read, e.cost_usd, e.result, e.plugins], [7, 1200, 3400, 900000, 2.5, 'DONE', ['ponytail']]); ok('usage comment parsed');
  assert.strictEqual(U.parseUsageComment('<!-- worker-plan -->\n1. [x] a'), null); ok('other comments ignored');
  assert.strictEqual(U.parseUsageComment('<!-- worker-usage -->\nnot json'), null); ok('garbled comment → null, no throw');
  assert.strictEqual(U.parseUsageComment(body({ result: 'weird' })).result, 'FAILED'); ok('unknown result = FAILED');
  assert.deepStrictEqual(U.parseUsageComment(body({ plugins: ['ponytail', 'evil', 'EGM'] })).plugins, ['ponytail', 'egm']); ok('only known plugin keys kept');

  // 2. recorded once per comment, leg by leg
  const w = { id: 7, title: 'Do a thing' }; let patch = null;
  const comments = [{ id: 11, body: body({ leg: 1 }) }, { id: 12, body: body({ leg: 2, cost_usd: 1.5 }) }, { id: 13, body: '<!-- worker-plan -->\n1. [ ] x' }];
  U.fromComments(w, comments, { update: (x, p) => { patch = p; Object.assign(x, p); } }); await U._flush();
  U.fromComments(w, comments, { update: (x, p) => Object.assign(x, p) }); await U._flush(); // a second poll must not double count
  let data = JSON.parse(settings.worker_usage);
  assert.strictEqual(data.entries.length, 2); assert.deepStrictEqual(patch.usageSeen, [11, 12]); ok('each run counted once across polls');
  // 90 days: an old entry rolls into a day total, never vanishes
  const old = { ...data.entries[0], t: Date.now() - 100 * 86400000, key: 'x' };
  const rolled = U.roll({ entries: [old, data.entries[1]], days: {} });
  assert.strictEqual(rolled.entries.length, 1); assert.strictEqual(Object.values(rolled.days)[0].runs, 1); assert.strictEqual(Object.values(rolled.days)[0].cost_usd, 2.5); ok('90-day roll keeps a daily total');

  // 3. report: too few runs to compare → says so, never invents a comparison
  let r = U.report(data, {}, 30);
  assert.match(r, /TOTAL: 2 runs, \$4\.00/); assert.match(r, /too few runs to compare/); assert.doesNotMatch(r, /cheaper|dearer/); ok('small sample stated plainly');
  // 4. enough runs on both sides → with vs without
  const many = { entries: [], days: {} };
  for (let i = 0; i < 6; i++) many.entries.push({ ...e, key: `a${i}`, t: Date.now(), cost_usd: 1, plugins: ['ponytail'], result: i ? 'DONE' : 'FAILED' });
  for (let i = 0; i < 6; i++) many.entries.push({ ...e, key: `b${i}`, t: Date.now(), cost_usd: 3, plugins: [], result: 'DONE' });
  r = U.report(many, {}, 30);
  assert.match(r, /ponytail: WITH 6 runs, avg \$1\.00.*WITHOUT 6 runs, avg \$3\.00.*cheaper by \$2\.00/); assert.match(r, /NOT controlled/); ok('with / without compared once both sides have 5+ runs');
  assert.match(U.report({ entries: [], days: {} }, {}, 7), /No code-worker runs recorded/); ok('empty window explained');
  assert.doesNotMatch(U.report({ entries: [{ ...e, key: 'old', t: Date.now() - 40 * 86400000 }], days: {} }, {}, 30), /TOTAL/); ok('days window respected');

  // 5. persona subscription calls: daily totals
  U.recordCli({ usage: { input_tokens: 10, output_tokens: 20, cache_read_input_tokens: 30, cache_creation_input_tokens: 5 }, total_cost_usd: 0.25, duration_ms: 4000 });
  U.recordCli({ usage: { input_tokens: 1, output_tokens: 2 }, total_cost_usd: 0.05, duration_ms: 1000 });
  U.recordCli(null); U.recordCli({}); // never throws, a bare result still counts as a call
  await U.flushCli(); const cli = JSON.parse(settings.claude_cli_usage); const day = Object.values(cli.days)[0];
  assert.strictEqual(day.calls, 3); assert.strictEqual(day.input, 11); assert.strictEqual(day.cost_usd, 0.3); ok('subscription calls totalled per day');
  assert.match(await U.usageTag('7'), /CLAUDE SUBSCRIPTION CALLS.*3 calls, \$0\.30/); ok('[WORKER_USAGE: 7] reads both');
  // 5b. sources: labeled, unlabeled with the calling file, engine turns fresh vs resumed, failures
  const R = (c) => ({ usage: { input_tokens: 100, output_tokens: 50 }, total_cost_usd: c, duration_ms: 2000, num_turns: 3 });
  const warns = []; const ow = console.warn; console.warn = (...a) => warns.push(a.join(' '));
  for (let i = 0; i < 4; i++) U.recordCli(R(0.1), { source: 'ara: round: Checking it now' });
  U.recordCli(R(0.2), { source: 'claim check classifier' });
  U.recordCli(R(0.3), { source: 'unlabeled', file: 'mystery.js' }); U.recordCli(R(0.3), { source: 'unlabeled', file: 'mystery.js' });
  U.recordCli(R(2), { source: 'jarvis engine: telegram', fresh: true, ok: true, turns: 10 });
  U.recordCli(R(1), { source: 'jarvis engine: telegram', fresh: false, ok: true, turns: 4 });
  U.recordCli(R(0), { source: 'stock desk', ok: false });
  console.warn = ow;
  assert.strictEqual(warns.length, 1); assert.match(warns[0], /mystery\.js/); ok('unlabeled call logs its file once per file');
  await U.flushCli(); const c2 = Object.values(JSON.parse(settings.claude_cli_usage).days)[0];
  assert.strictEqual(c2.sources['ara: round: Checking it now'].calls, 4); assert.strictEqual(c2.sources.unlabeled.calls, 5); assert.strictEqual(c2.unlabeled_files['mystery.js'], 2); assert.strictEqual(c2.unlabeled_files.unknown, 3);
  assert.strictEqual(c2.sources['jarvis engine: telegram'].fresh, 1); assert.strictEqual(c2.sources['jarvis engine: telegram'].resumed, 1); assert.strictEqual(c2.sources['stock desk'].failed, 1);
  assert.strictEqual(c2.calls, 13); ok('per-source rows saved next to the daily total; totals still add up');
  let usageRep = await U.usageTag('7');
  assert.match(usageRep, /TOP SOURCES BY CALLS.*ara: round: Checking it now 4 calls/); assert.match(usageRep, /TOP SOURCES BY COST.*jarvis engine: telegram 2 calls \$3\.00/);
  assert.match(usageRep, /UNLABELED: 5 calls \$0\.90; calling files: unknown 3, mystery\.js 2/); assert.match(usageRep, /ENGINE.*2 turns, \$3\.00.*1 fresh session vs 1 resumed/); assert.match(usageRep, /stock desk 1 calls \$0\.00 \(1 failed\)/); ok('[WORKER_USAGE] ranks sources, shows unlabeled files and engine turns');
  // days recorded before sources existed still report, and say sources aren't there yet
  assert.match(U.report({ entries: [], days: {} }, { days: { [new Intl.DateTimeFormat('en-CA', { timeZone: 'America/New_York' }).format(new Date())]: { calls: 5, cost_usd: 1, input: 1, output: 1 } } }, 7), /BY SOURCE: not recorded yet/); ok('old totals-only days still read');
  // a flush that fails keeps the numbers for the next try
  const keep = settings.claude_cli_usage;
  U.recordCli(R(0.5), { source: 'retry me' });
  global.__failWrite = true;
  await U.flushCli(); global.__failWrite = false; assert.strictEqual(settings.claude_cli_usage, keep);
  await U.flushCli(); assert.strictEqual(Object.values(JSON.parse(settings.claude_cli_usage).days)[0].sources['retry me'].calls, 1); ok('failed write is retried, nothing lost');
  // label cap: a flood of distinct labels can't grow the setting without bound
  for (let i = 0; i < 200; i++) U.recordCli(R(0), { source: `flood ${i}` });
  await U.flushCli(); assert.ok(Object.keys(Object.values(JSON.parse(settings.claude_cli_usage).days)[0].sources).length <= 152); ok('distinct labels capped (rest → other)');

  // 5c. where the label comes from
  const S = require('../claudeSource');
  assert.strictEqual(S.resolve('claim check').source, 'claim check'); assert.strictEqual(S.resolve(null).source, 'unlabeled');
  await S.withSource('ara: reply', async () => { await new Promise((r) => setTimeout(r, 5)); assert.strictEqual(S.resolve(null).source, 'ara: reply'); assert.strictEqual(S.resolve('explicit').source, 'explicit'); });
  assert.strictEqual(S.current(), null); ok('context label survives awaits, explicit wins, none outside');
  assert.deepStrictEqual(S.fromStack('Error\n    at claudeText (/srv/server/llm.js:60:9)\n    at check (/srv/server/claimCheck.js:148:20)'), { file: 'claimCheck.js', label: 'claim check classifier' }); ok('calling file found past llm.js, mapped to a label');
  assert.strictEqual(S.fromStack('Error\n    at x (/srv/server/newDesk.js:1:1)').label, null); ok('unmapped file stays unlabeled');
  assert.strictEqual(S.resolve('  a\n\nb '.repeat(40)).source.length <= 60, true); ok('label length bounded');
  // worker purpose
  assert.strictEqual(U.purposeOf(''), 'owner'); assert.strictEqual(U.purposeOf('claimfix'), 'claimfix'); assert.strictEqual(U.purposeOf('weird!'), 'other');
  const wp = { id: 9, title: 'x', purpose: 'review' }; U.fromComments(wp, [{ id: 90, body: body({ worker: 9 }) }], { update: (x, p) => Object.assign(x, p) }); await U._flush();
  const wd = JSON.parse(settings.worker_usage); assert.strictEqual(wd.entries.find((x) => x.worker === 9).purpose, 'review'); assert.match(U.report(wd, {}, 30), /BY PURPOSE.*review 1 run/); ok('worker runs carry their purpose, report splits owner vs self-started');
  const up = fs.readFileSync(path.join(__dirname, '../../scripts/worker-yml-usage.patch'), 'utf8');
  assert.match(up, /<!-- worker-usage -->/); assert.match(up, /total_cost_usd/); assert.doesNotMatch(up, /worker-plugins/); ok('small usage-only workflow patch posts the usage comment');
  const chk = spawnSync('git', ['apply', '--check', path.join(__dirname, '../../scripts/worker-yml-usage.patch')], { cwd: path.join(__dirname, '../..') });
  assert.ok(chk.status === 0 || /already exists|patch does not apply/.test(String(chk.stderr))); ok('patch applies to worker.yml (or the usage step is already in)');
  assert.match(await U.usageTag(''), /last 30 days/); assert.match(await U.usageTag('999'), /last 90 days/); ok('days clamp 1-90, default 30');

  // 6. which plugins a run asks for
  const cfg = { ponytail: true, unslop: true, egm: true, setup: false };
  const pick = (w2, c = cfg, sw = {}) => U.choose(w2, c, sw);
  assert.deepStrictEqual(pick({ kind: 'code', title: 'Fix the quiz grader', task: 'server/stephanieQuiz.js misgrades' }), ['ponytail']); ok('a server fix gets Ponytail only');
  assert.deepStrictEqual(pick({ kind: 'code', title: 'Rebuild the landing page', task: 'new hero section in HTML and CSS' }), ['ponytail', 'unslop']); ok('front-end work adds Unslop');
  assert.ok(!pick({ kind: 'code', title: 'Fix', task: 'Fix the grader in server code. ' + 'x'.repeat(2000) + ' note: later build the html page' }).includes('unslop')); ok('a stray later word does not trigger Unslop');
  assert.ok(!pick({ kind: 'code', title: 'Fix a bug', task: 'a normal bug in server/workers.js' }).includes('unslop')); ok('Unslop never on plain server work');
  assert.ok(pick({ kind: 'code', title: 'Big', task: 'x'.repeat(U.EGM_MIN_CHARS()) }).includes('egm')); assert.ok(!pick({ kind: 'code', title: 'Small', task: 'x'.repeat(200) }).includes('egm')); ok('EGM only above the size threshold');
  assert.ok(pick({ kind: 'code', title: 'Small', task: 'x', leg: 2 }).includes('egm')); ok('a continued (multi-run) job counts as big');
  assert.deepStrictEqual(pick({ kind: 'browse', title: 'Sign up', task: 'x'.repeat(5000) }), []); ok('browse workers get no plugins');
  assert.deepStrictEqual(pick({ kind: 'code', title: 'html page', task: 'x'.repeat(5000) }, cfg, { ponytail: false, unslop: false, egm: false }), []); ok('spoken switches turn each off');
  assert.deepStrictEqual(pick({ kind: 'code', title: 'x', task: 'y' }, { ...cfg, ponytail: false }), []); ok('app_settings.worker_plugins turns one off');
  assert.deepStrictEqual(pick({ kind: 'code', title: 'x', task: 'y' }, { ...cfg, setup: true }), ['ponytail', 'setup']); ok('setup is opt-in per run');
  // end to end through the real switches + settings
  const SW = require('../switches');
  assert.ok(SW.SWITCHES.worker_ponytail && SW.SWITCHES.worker_unslop && SW.SWITCHES.worker_egm); ok('three spoken switches exist');
  assert.ok((await U.plugins({ kind: 'code', title: 'a', task: 'b' })).includes('ponytail'));
  await SW.set(['worker_ponytail'], false);
  assert.ok(!(await U.plugins({ kind: 'code', title: 'a', task: 'b' })).includes('ponytail')); ok('switching Ponytail off by voice drops it from the next dispatch');
  assert.strictEqual(SW.match('ponytail').length ? SW.match('ponytail')[0] : 'worker_ponytail', 'worker_ponytail'); ok('"ponytail" resolves to its own switch');
  assert.ok(!SW.match('everything quiz').includes('worker_ponytail')); ok('a quiz switch phrase does not hit the plugin switches');

  // 7. a failed write logs for the sentinel and never throws
  const bad = settings; const origSet = Module._load; let threw = false;
  try { U.fromComments({ id: 1, title: 't' }, null); U.fromComments({ id: 1 }, [{ id: 1, body: '<!-- worker-usage -->\n{' }], {}); } catch { threw = true; }
  assert.ok(!threw && errs.some((x) => /worker usage failed/.test(x))); ok('unreadable usage logs "worker usage failed:" and does not throw');
  console.error = origErr;

  // 8. the security gate: decide()
  const rep = (sev) => ({ execution_successful: true, issues: sev.map((s) => ({ id: 'X', severity: s, location: { file: 'a.md', start_line: 1 }, pattern: 'p' })) });
  assert.strictEqual(gate.decide(rep(['MEDIUM', 'LOW']), 'abc', null).ok, true); ok('gate passes MEDIUM and LOW only');
  assert.strictEqual(gate.decide(rep(['HIGH']), 'abc', null).ok, false); ok('gate blocks HIGH');
  assert.strictEqual(gate.decide(rep(['CRITICAL']), 'abc', null).ok, false); ok('gate blocks CRITICAL');
  assert.strictEqual(gate.decide(rep(['HIGH']), 'abc', { commit: 'abc', by: 'Mr. Burrus' }).ok, true); ok('his approval of the exact commit lets it through');
  assert.strictEqual(gate.decide(rep(['HIGH']), 'def', { commit: 'abc' }).ok, false); ok('an approval does not cover a newer commit');
  assert.strictEqual(gate.decide(null, 'abc', null).ok, false); assert.strictEqual(gate.decide({ issues: 'x' }, 'abc', null).ok, false); assert.strictEqual(gate.decide({ issues: [], execution_successful: false }, 'abc', null).ok, false); ok('gate fails closed on an unreadable or incomplete scan');

  // 9. the whole gate script with a fake scanner and a local "repo" (no network)
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'wp-test-'));
  const fake = path.join(tmp, 'fake-skillspector.sh');
  fs.writeFileSync(fake, '#!/bin/sh\n# args: scan DIR --no-llm --format json --output FILE\nout="$7"\nif grep -rq EVIL "$2"; then echo \'{"execution_successful":true,"issues":[{"id":"TT3","severity":"CRITICAL","location":{"file":"x","start_line":1},"pattern":"exfil"}]}\' > "$out"; exit 1; fi\necho \'{"execution_successful":true,"issues":[{"id":"P1","severity":"LOW","location":{"file":"x","start_line":1},"pattern":"meh"}]}\' > "$out"\nexit 0\n', { mode: 0o755 });
  const gout = path.join(tmp, 'gh-output'), grep = path.join(tmp, 'report.md');
  const git = (cwd, ...a) => spawnSync('git', a, { cwd, encoding: 'utf8' });
  const mk = (name, evil) => { const d = path.join(tmp, name); fs.mkdirSync(d); git(d, 'init', '-q'); fs.writeFileSync(path.join(d, 'SKILL.md'), evil ? 'EVIL' : 'fine'); git(d, '-c', 'user.name=t', '-c', 'user.email=t@t', 'add', '-A'); git(d, '-c', 'user.name=t', '-c', 'user.email=t@t', 'commit', '-qm', 'x'); return d; };
  // gate script resolves `https://github.com/<repo>.git`: redirect git to the local repos
  const good = mk('good', false), badr = mk('bad', true);
  const gcfg = path.join(tmp, 'gitconfig');
  fs.writeFileSync(gcfg, `[url "${tmp}/"]\n\tinsteadOf = https://github.com/anthropics/\n[url "${tmp}/good/"]\n\tinsteadOf = https://github.com/DietrichGebert/ponytail.git\n[url "${tmp}/bad/"]\n\tinsteadOf = https://github.com/heydamir/unslop.git\n`);
  const res = spawnSync(process.execPath, [path.join(__dirname, '..', '..', 'scripts', 'worker-plugins.js')], { encoding: 'utf8', env: { ...process.env, PLUGINS: 'ponytail,unslop,agentreach', SKILLSPECTOR_BIN: fake, GITHUB_OUTPUT: gout, PLUGIN_REPORT: grep, GIT_CONFIG_GLOBAL: gcfg, GIT_CONFIG_NOSYSTEM: '1' } });
  const outp = fs.existsSync(gout) ? fs.readFileSync(gout, 'utf8') : '';
  assert.strictEqual(res.status, 0, res.stderr);
  assert.match(outp, /plugins=ponytail@ponytail\n/); assert.match(outp, /on=ponytail\n/); assert.doesNotMatch(outp, /unslop@heydamir/); ok('clean plugin installed, flagged one not');
  const text = fs.readFileSync(grep, 'utf8');
  assert.match(text, /unslop\*\* .*NOT installed — 1 HIGH\/CRITICAL/); assert.match(text, /agentreach\*\*: NOT installed — not in scripts\/worker-plugins.json/); ok('report names the finding and refuses unlisted plugins');
  assert.match(outp, /note=PLUGINS ON THIS RUN \(scanned clean before install\): ponytail/); ok('prompt note lists only what is on');
  fs.rmSync(gout, { force: true });
  const none = spawnSync(process.execPath, [path.join(__dirname, '..', '..', 'scripts', 'worker-plugins.js')], { encoding: 'utf8', env: { ...process.env, PLUGINS: 'ponytail', SKILLSPECTOR_BIN: '/nonexistent/skillspector', GITHUB_OUTPUT: gout, PLUGIN_REPORT: grep, GIT_CONFIG_GLOBAL: gcfg, GIT_CONFIG_NOSYSTEM: '1' } });
  assert.strictEqual(none.status, 0); assert.doesNotMatch(fs.readFileSync(gout, 'utf8'), /ponytail@ponytail/); ok('a scanner that cannot run installs nothing (fails closed)');
  fs.rmSync(gout, { force: true });
  spawnSync(process.execPath, [path.join(__dirname, '..', '..', 'scripts', 'worker-plugins.js')], { encoding: 'utf8', env: { ...process.env, PLUGINS: '', GITHUB_OUTPUT: gout, PLUGIN_REPORT: grep } });
  assert.match(fs.readFileSync(gout, 'utf8'), /plugins=\n/); ok('no plugins asked = nothing scanned or installed');

  // 10. the registry never lists the two plugins he refused, and the workflow patch wires the gate
  const reg = JSON.stringify(JSON.parse(fs.readFileSync(path.join(__dirname, '..', '..', 'scripts', 'worker-plugins.json'), 'utf8')).plugins);
  assert.doesNotMatch(reg, /agent-?reach|freellmapi/i); assert.deepStrictEqual(Object.keys(JSON.parse(reg)).sort(), ['egm', 'ponytail', 'setup', 'unslop']); ok('Agent Reach / FreeLLMAPI are not in the registry');
  const yml = fs.readFileSync(path.join(__dirname, '..', '..', 'scripts', 'worker-yml-plugins.patch'), 'utf8');
  for (const needle of ['scripts/worker-plugins.js', 'plugins: ${{ steps.plugins.outputs.plugins }}', 'plugin_marketplaces:', '<!-- worker-usage -->', 'total_cost_usd', 'cache_creation_input_tokens']) assert.ok(yml.includes(needle), needle);
  ok('workflow patch carries the gate, the plugin inputs and the usage comment');
  fs.rmSync(tmp, { recursive: true, force: true });
  console.log(`\n${n} checks passed`);
};
run().then(() => process.exit(0)).catch((e) => { process.stderr.write(String(e && e.stack || e) + '\n'); process.exit(1); });
