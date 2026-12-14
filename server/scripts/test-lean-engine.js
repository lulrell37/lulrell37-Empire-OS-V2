// Lighter, cheaper engine turns (owner approved 2026-12-09): Sonnet front desk with an Opus retry, no CLAUDE.md
// auto-load (a section index instead), per-turn cost from a session's running total, and a usage limit noticed at once.
//   DATABASE_URL=x node server/scripts/test-lean-engine.js   (fake Claude Code CLI, no tokens spent)
const fs = require('fs');
const os = require('os');
const path = require('path');
const assert = require('assert');

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'lean-engine-'));
const fake = path.join(tmp, 'fake-claude.js');
fs.writeFileSync(fake, `#!/usr/bin/env node
const fs = require('fs');
let input = '';
const args = process.argv.slice(2);
const model = args[args.indexOf('--model') + 1];
fs.appendFileSync(__dirname + '/calls.log', JSON.stringify({ model, lean: process.env.CLAUDE_CODE_DISABLE_CLAUDE_MDS || '', resume: args.includes('--resume'), brief: fs.readFileSync(args[args.indexOf('--append-system-prompt-file') + 1], 'utf8') }) + '\\n');
process.stdin.on('data', (d) => { input += d; });
process.stdin.on('end', () => {
  const say = (o) => process.stdout.write(JSON.stringify(o) + '\\n');
  say({ type: 'system', subtype: 'init', session_id: 'sess-1' });
  const sonnet = /sonnet/.test(model);
  if (/LIMIT/.test(input)) { say({ type: 'result', subtype: 'success', is_error: true, result: "You've hit your weekly limit · resets Dec 10, 1am (UTC)", session_id: 'sess-1', total_cost_usd: 0.1 }); process.exit(1); }
  if (/BROKEN/.test(input) && sonnet) { say({ type: 'result', subtype: 'error_during_execution', is_error: true, result: 'overloaded_error', session_id: 'sess-1', total_cost_usd: 0.2 }); process.exit(1); }
  const n = fs.readFileSync(__dirname + '/calls.log', 'utf8').trim().split('\\n').length;
  say({ type: 'assistant', message: { content: [{ type: 'text', text: 'ok' }] }, session_id: 'sess-1' });
  say({ type: 'result', subtype: 'success', is_error: false, result: 'Done ' + model, session_id: 'sess-1', num_turns: 1, total_cost_usd: 1.5 + 0.06 * (n - 1) });
  process.exit(0);
});
`);
fs.chmodSync(fake, 0o755);

process.env.CLAUDE_CLI_PATH = fake;
process.env.JARVIS_WORKDIR = tmp;
process.env.CLAUDE_CODE_OAUTH_TOKEN = 'test';
delete process.env.GITHUB_TOKEN; delete process.env.JARVIS_ENGINE; delete process.env.JARVIS_ENGINE_MODEL; delete process.env.JARVIS_LEAN;
const syncStore = require('../syncStore');
const settings = {};
syncStore.getSetting = async (k, d) => (k in settings ? settings[k] : d);
syncStore.setSetting = async (k, v) => { settings[k] = v; };
const engine = require('../jarvisEngine');
const claudeSub = require('../claudeSub');
const calls = () => { try { return fs.readFileSync(path.join(tmp, 'calls.log'), 'utf8').trim().split('\n').map((l) => JSON.parse(l)); } catch { return []; } };
const idx = require('../agentsIndex');
const root = path.resolve(__dirname, '..', '..');

(async () => {
  // 1. Front desk: Sonnet by default, lean (no CLAUDE.md auto-load), the brief carries the section index and his rules.
  assert.strictEqual(engine.FRONT_MODEL(), 'claude-sonnet-5');
  assert.strictEqual(engine.CODE_MODEL(), 'claude-opus-5-5', 'code jobs stay on Opus');
  const persona = "[J.A.R.V.I.S.] STANDING RULE: sir. FRONT DESK RULE: stay open.";
  assert.match(await engine.turn('hello', { persona, source: 'telegram', ownerText: 'hello' }), /claude-sonnet-5/);
  let c = calls();
  assert.strictEqual(c.length, 1);
  assert.strictEqual(c[0].model, 'claude-sonnet-5');
  assert.strictEqual(c[0].lean, '1', 'CLAUDE.md auto-load is off for the front desk');
  assert.ok(c[0].brief.includes('BUILD NOTES INDEX') && c[0].brief.includes('FRONT DESK RULE'), 'index and the front desk rule are in the brief');
  assert.ok(c[0].brief.includes(persona), 'the whole persona prompt rides along untouched');
  assert.ok(c[0].brief.length < 40000, `brief is light (${c[0].brief.length} chars)`);

  // 2. Switch with the tag (his own words only), no redeploy.
  await engine.refreshModel();
  assert.match(await engine.setModelTag('opus', false), /refused/, 'a bot-sent turn can not switch it');
  assert.strictEqual(settings.jarvis_engine_model, undefined);
  assert.match(await engine.setModelTag('opus', true), /claude-opus-5-5/);
  assert.strictEqual(engine.FRONT_MODEL(), 'claude-opus-5-5');
  await engine.turn('on opus', { persona, source: 'telegram', ownerText: 'x' });
  assert.strictEqual(calls().pop().model, 'claude-opus-5-5');
  assert.match(await engine.setModelTag('banana', true), /isn't sonnet, opus or fable/);
  assert.match(await engine.setModelTag('', true), /claude-opus-5-5/, 'bare tag shows it');
  assert.match(await engine.setModelTag('fable', true), /fable \(claude-fable-5-1\)/, '[ENGINE_MODEL: fable] works');
  assert.strictEqual(engine.FRONT_MODEL(), 'claude-fable-5-1');
  assert.strictEqual(engine.modelId('Fable'), 'claude-fable-5-1');
  assert.match(await engine.setModelTag('fable', false), /refused/, 'fable also needs his own words');
  await engine.setModelTag('sonnet', true);
  process.env.JARVIS_ENGINE_MODEL = 'opus';
  assert.strictEqual(engine.FRONT_MODEL(), 'claude-opus-5-5', 'env wins over the setting');
  delete process.env.JARVIS_ENGINE_MODEL;
  assert.strictEqual(engine.FRONT_MODEL(), 'claude-sonnet-5');

  // 3. Sonnet fails -> once more on Opus, logged.
  const errs = []; const oe = console.error; console.error = (...a) => { errs.push(a.join(' ')); };
  const before = calls().length;
  assert.match(await engine.turn('BROKEN please', { persona, source: 'telegram', ownerText: 'BROKEN' }), /claude-opus-5-5/);
  const after = calls().slice(before);
  assert.deepStrictEqual(after.map((x) => x.model), ['claude-sonnet-5', 'claude-opus-5-5'], 'sonnet then one opus retry');
  assert.ok(errs.some((e) => /jarvis engine failed: sonnet: /.test(e)), 'logged as jarvis engine failed: sonnet: why');

  // 4. A usage limit is noticed: no Opus retry, the shared subscription state is parked, the next turn doesn't start a CLI.
  const b2 = calls().length;
  await assert.rejects(() => engine.turn('LIMIT now', { persona, source: 'telegram', ownerText: 'LIMIT' }), (e) => e.kind === 'limit');
  assert.strictEqual(calls().length - b2, 1, 'no Opus retry on a limit');
  assert.ok(claudeSub.limitedNow(), 'the weekly-limit text parks the subscription');
  const b3 = calls().length;
  await assert.rejects(() => engine.turn('anything', { persona, source: 'telegram', ownerText: 'x' }), /usage limit/);
  assert.strictEqual(calls().length, b3, 'no CLI is started while limited');
  console.error = oe;
  assert.ok(errs.some((e) => /jarvis engine failed: limit: /.test(e)), 'failure reason is named in the log');

  // 5. Cost per turn from a session's running total.
  const mk = (total, sid = 'S') => ({ total_cost_usd: total, session_id: sid });
  fs.rmSync(path.join(tmp, 'cost-marks.json'), { force: true });
  const cd = engine._costDelta;
  assert.strictEqual(cd(mk(1.58), null), 1.58, 'fresh session: whole');
  assert.strictEqual(cd(mk(1.66), 'S'), 0.08, 'resumed: the difference');
  assert.strictEqual(cd(mk(3.26), 'S'), 1.6, 'cold cache turn');
  assert.strictEqual(cd(mk(0.5, 'T'), 'S'), 0.5, 'a new session id counts whole');
  assert.strictEqual(cd(mk(0.3, 'T'), 'T'), 0.3, 'total went down (reset): whole');
  assert.strictEqual(cd(mk(2, 'U'), 'unknown-session'), 2, 'no mark: whole');
  // the session in the 2026-12-09 server log: 16 turns, $1.576 -> $11.403 is $11.4 spent, not the sum of the totals
  const log = [1.576, 1.657, 1.716, 1.775, 3.264, 3.318, 3.363, 4.877, 6.387, 6.443, 7.956, 9.503, 9.566, 11.283, 11.352, 11.403];
  fs.rmSync(path.join(tmp, 'cost-marks.json'), { force: true });
  let sum = 0, prevId = null;
  for (const t of log) { sum += cd(mk(t, 'L'), prevId); prevId = 'L'; }
  assert.ok(Math.abs(sum - 11.403) < 0.01, `summed deltas = ${sum}`);
  assert.ok(log.reduce((a, b) => a + b, 0) > 90, 'the old way would have counted ~$98');

  // 6. The section index: every ## heading with its real line number, light, and the whole file is unchanged.
  const agents = fs.readFileSync(path.join(root, 'AGENTS.md'), 'utf8');
  const text = idx.index(root);
  const lines = agents.split('\n');
  const heads = lines.map((l, i) => [i + 1, l]).filter(([, l]) => /^## /.test(l));
  assert.ok(heads.length > 50 && text.includes(`L${heads[3][0]} `), 'headings are indexed with line numbers');
  assert.ok(text.length < agents.length / 20, `index ${text.length} chars vs notes ${agents.length}`);
  assert.strictEqual(idx.index('/nonexistent'), '', 'no AGENTS.md: empty, never throws');
  assert.ok(engine.engineBrief('P', { dir: root, notesIndex: 'IDX' }).includes('IDX\n\nHis command tags'), 'index sits before the tags');
  assert.ok(!engine.engineBrief('P', { dir: root }).includes('BUILD NOTES INDEX'), 'workers: no index in their own brief');

  // 7. Failure reasons.
  assert.strictEqual(engine._failKind("You've hit your weekly limit · resets Dec 10, 1am (UTC)"), 'limit');
  assert.strictEqual(engine._failKind('No conversation found with session ID'), 'resume');
  assert.strictEqual(engine._failKind('overloaded_error'), 'overloaded');
  assert.strictEqual(engine._failKind('something odd'), 'other');
  console.log('lean engine: all checks passed');
})().catch((e) => { console.error(e); process.exit(1); });
