// Front-desk engine turns: Sonnet by default (Opus for code jobs), Opus retry, lean prompt, limit breaker, per-turn cost.
process.env.DATABASE_URL = process.env.DATABASE_URL || 'postgres://x@localhost/x';
const assert = require('assert');
const fs = require('fs'); const os = require('os'); const path = require('path');
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'eng-'));
const logFile = path.join(tmp, 'calls.jsonl');
const script = path.join(tmp, 'fake-claude.js');
// A fake `claude`: records argv + env flag; behaviour from FAKE_MODE (file) so each call can differ.
fs.writeFileSync(script, `#!/usr/bin/env node
const fs=require('fs');const a=process.argv.slice(2);const model=a[a.indexOf('--model')+1];
let inp='';process.stdin.on('data',d=>inp+=d);process.stdin.on('end',()=>{
 const modes=JSON.parse(fs.readFileSync(${JSON.stringify(path.join(tmp, 'modes.json'))},'utf8'));
 const n=fs.existsSync(${JSON.stringify(logFile)})?fs.readFileSync(${JSON.stringify(logFile)},'utf8').trim().split('\\n').filter(Boolean).length:0;
 const mode=modes[Math.min(n,modes.length-1)];
 fs.appendFileSync(${JSON.stringify(logFile)},JSON.stringify({model,noMds:process.env.CLAUDE_CODE_DISABLE_CLAUDE_MDS||'',resume:a.includes('--resume')?a[a.indexOf('--resume')+1]:null,tools:a.includes('--tools'),prompt:inp.slice(0,40)})+'\\n');
 const sid='sess-1';
 if(mode.startsWith('ok')){const total=Number(mode.split(':')[1]||1);console.log(JSON.stringify({type:'result',subtype:'success',is_error:false,result:'fine',session_id:sid,total_cost_usd:total,num_turns:1,usage:{}}));}
 else{console.log(JSON.stringify({type:'result',subtype:'error',is_error:true,result:mode.slice(5),session_id:sid,total_cost_usd:0.01,usage:{}}));process.exit(1);}
});`, { mode: 0o755 });
process.env.CLAUDE_CLI_PATH = script;
process.env.JARVIS_WORKDIR = path.join(tmp, 'work');
process.env.CLAUDE_CODE_OAUTH_TOKEN = 'x';
delete process.env.GITHUB_TOKEN; delete process.env.JARVIS_ENGINE_MODEL;
const modes = (m) => fs.writeFileSync(path.join(tmp, 'modes.json'), JSON.stringify(m));
const calls = () => (fs.existsSync(logFile) ? fs.readFileSync(logFile, 'utf8').trim().split('\n').filter(Boolean).map((l) => JSON.parse(l)) : []);
const reset = () => { try { fs.writeFileSync(logFile, ''); } catch {} };
const eng = require('../jarvisEngine');
const usage = require('../workerUsage');
const recorded = [];
const origRec = usage.recordCli; usage.recordCli = (r, o) => { recorded.push({ r, o }); };
const errs = []; const oe = console.error; console.error = (...a) => errs.push(a.join(' '));
const ol = console.log; console.log = () => {};

(async () => {
  // model names
  assert.strictEqual(eng.modelName('sonnet'), 'claude-sonnet-5'); assert.strictEqual(eng.modelName('OPUS'), 'claude-opus-5-5'); assert.strictEqual(eng.modelName('rm -rf'), '');
  assert.strictEqual(eng.MODEL(), 'claude-sonnet-5', 'default is Sonnet');
  assert.strictEqual(eng.CODE_MODEL(), 'claude-opus-5-5', 'code jobs stay on Opus');
  // [ENGINE_MODEL]: his own message only
  const syncStore = require('../syncStore'); const saved = {};
  syncStore.setSetting = async (k, v) => { saved[k] = v; }; syncStore.getSetting = async (k, d) => (k in saved ? saved[k] : d);
  assert.ok(/not changed — only on his own message/.test(await eng.setModelTag('opus', '[SENT ON YOUR OWN, 3 PM ET — not a reply] x')));
  assert.ok(/not changed — only on his own message/.test(await eng.setModelTag('opus', '')));
  assert.ok(/isn't a model I know/.test(await eng.setModelTag('gpt', 'switch to gpt')));
  assert.strictEqual(saved.jarvis_engine_model, undefined);
  assert.ok(/now run on opus/.test(await eng.setModelTag('opus', 'switch the engine to opus')));
  assert.strictEqual(saved.jarvis_engine_model, 'claude-opus-5-5'); assert.strictEqual(eng.MODEL(), 'claude-opus-5-5');
  assert.ok(/now run on sonnet/.test(await eng.setModelTag('sonnet', 'back to sonnet')));
  assert.ok(/runs on sonnet/.test(await eng.setModelTag('', '')), 'no argument shows it');
  process.env.JARVIS_ENGINE_MODEL = 'opus'; assert.strictEqual(eng.MODEL(), 'claude-opus-5-5', 'env wins'); delete process.env.JARVIS_ENGINE_MODEL;
  await eng.refreshModel();

  // Lean prompt: index in the brief, the FRONT DESK RULE and standing rules whole, CLAUDE.md auto-load off.
  const idx = eng.agentsIndex(path.resolve(__dirname, '..', '..'));
  assert.ok(idx.split('\n').length > 100 && idx.length < 15000, `index is short (${idx.length})`);
  assert.ok(/Agents?\.md|AGENTS\.md/.test(idx) && /Grep/.test(idx));
  const brief = eng.engineBrief('PERSONA-X', { readOnly: false, dir: '/d', checkout: 'abc', index: idx });
  for (const must of ['FRONT DESK RULE', 'AGENT FIRST'.replace('AGENT', 'AGREE'), 'NEVER "I CAN\'T"', 'ANSWER ONLY WHAT HE ASKED', 'PERSONA-X', idx.slice(0, 60)]) assert.ok(brief.includes(must), `brief keeps: ${must}`);
  assert.ok(brief.length < 30000, 'lean brief is small');

  // A front-desk turn: Sonnet, no CLAUDE.md load.
  reset(); modes(['ok:1.5']);
  assert.strictEqual(await eng.turn('hello', { persona: 'P', source: 'telegram' }), 'fine');
  let c = calls();
  assert.strictEqual(c[0].model, 'claude-sonnet-5'); assert.strictEqual(c[0].noMds, '1'); assert.ok(c[0].tools, 'desk tools');
  // Cost is this turn's, not the session's running total: resume with total 1.5 then 1.62 -> 0.12.
  eng.saveSession('sess-1'); recorded.length = 0; reset(); modes(['ok:1.62']);
  await eng.turn('again', { persona: 'P', source: 'telegram' });
  assert.ok(Math.abs(recorded[0].o.cost - 0.12) < 1e-6, `delta cost ${recorded[0].o.cost}`);
  // First turn of a session counts its whole total.
  eng.resetSession(); try { fs.writeFileSync(path.join(tmp, 'work', 'session-cost.json'), '{}'); } catch {}
  recorded.length = 0; reset(); modes(['ok:2.0']);
  await eng.turn('fresh', { persona: 'P', source: 'telegram' });
  assert.strictEqual(recorded[0].o.cost, 2.0);

  // Sonnet fails -> ONE retry on Opus, logged "jarvis engine failed: sonnet: why".
  reset(); errs.length = 0; modes(['fail:something broke', 'ok:1']);
  assert.strictEqual(await eng.turn('x', { persona: 'P', source: 'telegram' }), 'fine');
  c = calls(); assert.deepStrictEqual(c.map((x) => x.model), ['claude-sonnet-5', 'claude-opus-5-5']);
  assert.ok(errs.some((m) => /^jarvis engine failed: sonnet: claude code: something broke/.test(m)), errs.join('|'));
  // Both fail: the error comes out (so the front-desk fallback runs), only two spawns.
  reset(); modes(['fail:boom', 'fail:boom2']);
  await assert.rejects(eng.turn('x', { persona: 'P', source: 'telegram' }), /boom2/);
  assert.strictEqual(calls().length, 2);
  // Opus chosen: no second try.
  saved.jarvis_engine_model = 'claude-opus-5-5'; reset(); modes(['fail:boom']);
  await assert.rejects(eng.turn('x', { persona: 'P', source: 'telegram' }), /boom/); assert.strictEqual(calls().length, 1);
  // Fable chosen ([ENGINE_MODEL: fable]): a failing turn (e.g. the id refused) gets ONE Opus retry, logged "fable".
  saved.jarvis_engine_model = 'claude-fable-5-1'; reset(); errs.length = 0; modes(['fail:issue with the selected model', 'ok:1']);
  assert.strictEqual(await eng.turn('x', { persona: 'P', source: 'telegram' }), 'fine');
  assert.deepStrictEqual(calls().map((x) => x.model), ['claude-fable-5-1', 'claude-opus-5-5'], 'fable then one opus retry');
  assert.ok(errs.some((m) => /^jarvis engine failed: fable: /.test(m)), errs.join('|'));
  delete saved.jarvis_engine_model; await eng.refreshModel();
  // A code job (own dir) stays on Opus and keeps CLAUDE.md.
  reset(); modes(['ok:1']);
  await eng.spawnTurn({ prompt: 'p', persona: 'P', dir: tmp, brief: 'B', ownSession: false });
  c = calls(); assert.strictEqual(c[0].model, 'claude-opus-5-5'); assert.strictEqual(c[0].noMds, '');

  // The weekly limit: the first answer blocks that model until its reset; later turns spawn nothing.
  const msg = "You've hit your weekly limit · resets Dec 10, 1am (UTC)";
  assert.ok(eng.LIMIT_RE.test(msg));
  assert.strictEqual(new Date(eng.limitReset(msg, Date.UTC(2026, 11, 9, 12))).toISOString(), '2026-12-10T01:00:00.000Z');
  assert.ok(eng.limitReset('weird', 1000) === 1000 + 30 * 60000, 'unknown reset = 30 min');
  assert.ok(eng.limitReset('resets Mar 1, 1am (UTC)', Date.UTC(2026, 11, 9)) <= Date.UTC(2026, 11, 9) + 36 * 3600000, 'capped at 36 h');
  reset(); modes([`fail:${msg}`, `fail:${msg}`]);
  await assert.rejects(eng.turn('x', { persona: 'P', source: 'telegram' }), /weekly limit/);
  assert.strictEqual(calls().length, 1, 'a plain weekly limit is the whole subscription: no Opus retry (merged with #338)');
  assert.ok(eng.limitError('claude-sonnet-5') && eng.limitError('claude-opus-5-5'));
  reset(); modes(['ok:1']);
  await assert.rejects(eng.turn('y', { persona: 'P', source: 'telegram' }), /limited until/);
  assert.strictEqual(calls().length, 0, 'no process started while blocked');
  // Only Sonnet limited: Opus still answers; an ordinary error never blocks.
  for (const k of Object.keys(eng._limits)) eng._limits[k] = 0;
  eng._limits['claude-sonnet-5'] = Date.now() + 1e6;
  reset(); modes(['ok:1']);
  assert.strictEqual(await eng.turn('z', { persona: 'P', source: 'telegram' }), 'fine');
  assert.deepStrictEqual(calls().map((x) => x.model), ['claude-opus-5-5']);
  for (const k of Object.keys(eng._limits)) eng._limits[k] = 0;
  assert.strictEqual(eng.noteLimit('claude-sonnet-5', 'TypeError: x is not a function'), false);

  // A model id the CLI refuses is parked for an hour (not retried every turn); sessions' totals are kept apart.
  const badMsg = 'There\'s an issue with the selected model (claude-sonnet-5). It may not exist or you may not have access to it.';
  assert.strictEqual(eng.noteLimit('claude-sonnet-5', badMsg), true);
  assert.ok(eng.limitError('claude-sonnet-5'));
  assert.ok(errs.some((m) => /the CLI doesn't accept this model/.test(m)));
  for (const k of Object.keys(eng._limits)) eng._limits[k] = 0;
  assert.strictEqual(eng.turnCost('a', 'a', 5), 5, 'unknown history counts the whole total');
  assert.ok(Math.abs(eng.turnCost('a', 'a', 5.5) - 0.5) < 1e-9);
  assert.strictEqual(eng.turnCost(null, 'w1', 3), 3, 'a worker session starts from zero');
  assert.ok(Math.abs(eng.turnCost('a', 'a', 5.75) - 0.25) < 1e-9, 'a worker turn in between does not reset the front desk');
  console.error = oe; console.log = ol; usage.recordCli = origRec;
  console.log('test-engine-lean-model: ok');
  process.exit(0);
})().catch((e) => { console.error = oe; console.log = ol; console.error(e); process.exit(1); });
