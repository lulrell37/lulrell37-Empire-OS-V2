// Code jobs run on Opus, with the Sonnet rerun as the backstop (owner, 2026-12-16: "go back to the old Claude
// system setup"). Reads the real worker.yml and runs its real `limit` step script on sample logs.
const assert = require('assert');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { spawnSync } = require('child_process');

const root = path.join(__dirname, '..', '..');
const yml = fs.readFileSync(path.join(root, '.github/workflows/worker.yml'), 'utf8');
const ok = (m) => console.log('ok', m);

// One step's text: from its "- id: <id>" line to the next step at the same indent.
const step = (id) => {
  const m = yml.match(new RegExp(`\\n( +)- id: ${id}\\n([\\s\\S]*?)(?=\\n\\1- |$)`));
  assert.ok(m, `step ${id} is in worker.yml`);
  return m[2];
};
const model = (s) => (s.match(/claude_args: --model (\S+)/) || [])[1];

assert.strictEqual(model(step('claude')), 'claude-opus-5-5'); ok('main code-job step runs on Opus');
assert.strictEqual(model(step('claude2')), 'claude-sonnet-5-5'); ok('backstop step runs on Sonnet');
assert.match(step('claude2'), /if: always\(\) && steps\.limit\.outputs\.hit == 'yes'/); ok('backstop runs only when the limit step says so');
assert.match(step('limit'), /if: always\(\) && steps\.claude\.outcome == 'failure'/); ok('limit step runs only after a failed main step');
// No live line of the workflow names Fable (comments may mention the history).
const live = yml.split('\n').filter((l) => !/^\s*#/.test(l)).join('\n');
assert.ok(!/fable/i.test(live), 'no Fable model in a live workflow line'); ok('no workflow step uses Fable');
assert.strictEqual((live.match(/--model /g) || []).length, 2, 'only the two steps pick a model'); ok('only two places pick a model');
// The engine's own default for code jobs is Opus, and Fable is still there to choose.
const eng = fs.readFileSync(path.join(root, 'server/jarvisEngine.js'), 'utf8');
assert.ok(eng.includes("const OPUS = 'claude-opus-5-5';") && eng.includes('modelId(process.env.JARVIS_CODE_MODEL) || OPUS'), 'CODE_MODEL defaults to Opus'); ok('engine code-job default is Opus');
assert.ok(eng.includes("const FABLE = 'claude-fable-5-2'"), 'FABLE constant kept'); ok('[ENGINE_MODEL: fable] is still available');

// Run the real limit script.
const script = (step('limit').match(/\n( +)run: \|\n([\s\S]*)$/) || [])[2];
assert.ok(script, 'limit step has a run script');
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'limit-'));
const hit = (log) => {
  const out = path.join(dir, 'out'); fs.writeFileSync(out, '');
  const env = { ...process.env, GITHUB_OUTPUT: out, LOG: '' };
  if (log !== null) { env.LOG = path.join(dir, 'log.json'); fs.writeFileSync(env.LOG, typeof log === 'string' ? log : JSON.stringify(log)); }
  const r = spawnSync('bash', ['-e', '-c', script], { env, encoding: 'utf8' });
  assert.strictEqual(r.status, 0, r.stderr);
  return /hit=yes/.test(fs.readFileSync(out, 'utf8'));
};
const result = (text) => [{ type: 'system', subtype: 'init' }, { type: 'result', is_error: true, result: text }];
if (spawnSync('jq', ['--version']).status !== 0) { console.log('skip: jq is not installed, the limit script was not run'); process.exit(0); }
assert.ok(hit(result("You've hit your weekly limit · resets Dec 10, 1am (UTC)"))); ok('weekly limit -> Sonnet rerun');
assert.ok(hit(result('Claude usage limit reached. Your limit will reset at 3am.'))); ok('usage limit -> Sonnet rerun');
assert.ok(hit(result('API Error: 429 rate_limit_error'))); ok('rate limit -> Sonnet rerun');
assert.ok(hit(result('There\'s an issue with the selected model (claude-opus-5-5). It may not exist or you may not have access to it.'))); ok('refused model id -> Sonnet rerun');
assert.ok(hit(result('API Error: 404 {"type":"error","error":{"type":"not_found_error","message":"model: claude-opus-5-5"}}'))); ok('not_found_error -> Sonnet rerun');
// Must NOT rerun: an ordinary failure, a missing or broken log.
assert.ok(!hit(result('FAILED: the test suite did not pass (3 assertions).'))); ok('ordinary failure -> no rerun');
assert.ok(!hit(result('Error: process exited with code 1 after max turns'))); ok('max turns -> no rerun');
assert.ok(!hit(null)); ok('no log -> no rerun');
assert.ok(!hit('not json at all {')); ok('unreadable log -> no rerun');
// A report that only TALKS about a model not being found, earlier in the run, with a clean last result: no rerun.
assert.ok(!hit([{ type: 'assistant', message: { content: [{ type: 'text', text: 'the model claude-x was not found in the config file' }] } }, { type: 'result', result: 'FAILED: could not finish.' }])); ok('model talk mid-run -> no rerun');
console.log('worker.yml model checks passed');
