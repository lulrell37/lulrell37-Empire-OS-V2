// J.A.R.V.I.S.'s engine never drops a job without a word (server/jarvisEngine.js):
// running turns are logged to disk, the session is saved as soon as Claude Code
// reports it, an app job the app stopped listening to is handed to Telegram, and
// a turn a restart cut off is reported and resumed once.
//
//   node server/scripts/test-jarvis-engine.js
// Uses a fake Claude Code CLI (no tokens spent) and a stub Telegram sender.
const fs = require('fs');
const os = require('os');
const path = require('path');
const assert = require('assert');

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'jarvis-engine-test-'));
const fake = path.join(tmp, 'fake-claude.js');
fs.writeFileSync(fake, `#!/usr/bin/env node
let input = '';
require('fs').appendFileSync(__dirname + '/args.log', JSON.stringify(process.argv.slice(2)) + '\\n');
process.stdin.on('data', (d) => { input += d; });
process.stdin.on('end', () => {
  const say = (o) => process.stdout.write(JSON.stringify(o) + '\\n');
  say({ type: 'system', subtype: 'init', session_id: 'sess-1' });
  const wait = /SLOW/.test(input) ? 600 : 50;
  setTimeout(() => {
    say({ type: 'assistant', message: { content: [{ type: 'text', text: 'working' }] }, session_id: 'sess-1' });
    say({ type: 'result', subtype: 'success', is_error: false, result: 'Done, sir: ' + input.trim().slice(0, 40), session_id: 'sess-1', num_turns: 2 });
    process.exit(0);
  }, wait);
});
`);
fs.chmodSync(fake, 0o755);

process.env.CLAUDE_CLI_PATH = fake;
process.env.JARVIS_WORKDIR = tmp;
process.env.CLAUDE_CODE_OAUTH_TOKEN = 'test';
delete process.env.GITHUB_TOKEN; // read-only: no clone
delete process.env.JARVIS_ENGINE;

// Stub the Telegram side before the engine requires it.
const sent = [];
const tgPath = require.resolve('../routes/telegram');
require.cache[tgPath] = { id: tgPath, filename: tgPath, loaded: true, exports: {
  jarvisOutOfBand: async (text, opts = {}) => { sent.push({ text, ...opts }); return true; },
} };

const engine = require('../jarvisEngine');
const turnsFile = path.join(tmp, 'turns.json');
const sessionFile = path.join(tmp, 'session.json');
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const readTurns = () => { try { return JSON.parse(fs.readFileSync(turnsFile, 'utf8')); } catch { return {}; } };

const mainDone = (async () => {
  // 1. A running turn is on disk, its session saved before it ends; gone after.
  const p = engine.turn('SLOW fix the reveal', { source: 'telegram', ownerText: 'fix the reveal' });
  await sleep(300);
  const mid = Object.values(readTurns());
  assert.strictEqual(mid.length, 1, 'running turn is logged');
  assert.strictEqual(mid[0].text, 'fix the reveal');
  assert.strictEqual(JSON.parse(fs.readFileSync(sessionFile, 'utf8')).id, 'sess-1', 'session saved mid-turn');
  assert.match(await p, /^Done, sir/);
  assert.deepStrictEqual(readTurns(), {}, 'finished turn is unlogged');

  // 1b. The 5-minute gap end to end: a quiet session is not resumed, a turn resumed after a
  // restart is, and a turn's end restarts the quiet time.
  const argLog = path.join(tmp, 'args.log');
  const lastArgs = () => JSON.parse(fs.readFileSync(argLog, 'utf8').trim().split('\n').pop());
  const age = (min) => { const j = JSON.parse(fs.readFileSync(sessionFile, 'utf8')); j.at = Date.now() - min * 60000; fs.writeFileSync(sessionFile, JSON.stringify(j)); };
  age(3); await engine.turn('within gap', { ownerText: 'x' });
  assert.ok(lastArgs().includes('--resume'), '3 min quiet resumes the session');
  age(8); await engine.turn('past gap', { ownerText: 'x', recent: 'him: earlier' });
  assert.ok(!lastArgs().includes('--resume'), '8 min quiet starts a fresh session');
  age(8); await engine.turn('cut off by a restart', { ownerText: 'x', resumes: 1 });
  assert.ok(lastArgs().includes('--resume'), 'a turn resumed after a restart keeps its session');
  age(8); await engine.turn('SLOW again', { ownerText: 'x', resumes: 1 });
  assert.ok(Date.now() - JSON.parse(fs.readFileSync(sessionFile, 'utf8')).at < 5000, 'quiet time starts when the turn ends');
  // A queued turn behind a running one resumes the same session, however long the first took.
  age(8);
  const first = engine.turn('SLOW first', { ownerText: 'x', resumes: 1 });
  const second = engine.turn('queued second', { ownerText: 'x' });
  await first; await second;
  assert.ok(lastArgs().includes('--resume'), 'a queued turn resumes right after the running one');

  // 2. An app job the app keeps polling is not sent to Telegram.
  const watched = engine.startJob('quick one', 'persona');
  for (let i = 0; i < 20 && engine.jobStatus(watched).status === 'running'; i++) await sleep(50);
  assert.strictEqual(engine.jobStatus(watched).status, 'done');
  await sleep(50);
  assert.strictEqual(sent.length, 0, 'a collected answer stays in the app');

  // 3. Detached (he left the chat): it keeps running and the answer goes to Telegram.
  const left = engine.startJob('SLOW rebuild the chart', 'persona');
  await sleep(100);
  assert.ok(engine.detachJob(left));
  assert.strictEqual(sent.length, 0, 'nothing sent while still working');
  for (let i = 0; i < 40 && sent.length === 0; i++) await sleep(50);
  assert.strictEqual(sent.length, 1, 'detached job answered on Telegram');
  assert.strictEqual(sent[0].text, 'SLOW rebuild the chart');
  assert.match(sent[0].reply, /^Done, sir/);
  sent.length = 0;

  // 4. The stop button cancels: nothing is sent.
  const stopped = engine.startJob('SLOW never mind', 'persona');
  await sleep(100);
  engine.cancelJob(stopped);
  await sleep(200);
  assert.strictEqual(engine.jobStatus(stopped).status, 'cancelled');
  assert.strictEqual(sent.length, 0, 'a cancelled job is not sent anywhere');

  // 5. A restart: a leftover turn is reported and resumed once; a second time only reported.
  fs.writeFileSync(turnsFile, JSON.stringify({
    a: { id: 'a', text: 'fix gold trading', source: 'app', startedAt: Date.now() - 5 * 60000, resumes: 0 },
    b: { id: 'b', text: 'the thing that died twice', source: 'telegram', startedAt: Date.now(), resumes: 1 },
  }));
  const rec = await engine.recover();
  await sleep(20);
  assert.deepStrictEqual(rec.map((r) => r.resumed).sort(), [false, true]);
  const resume = sent.find((x) => x.text);
  assert.ok(resume, 'cut-off turn resumed');
  assert.strictEqual(resume.resumes, 1);
  assert.match(resume.text, /restarted[\s\S]*fix gold trading/);
  assert.match(resume.notice, /Picking it back up/);
  const twice = sent.find((x) => !x.text);
  assert.match(twice.notice, /twice/);
  assert.deepStrictEqual(readTurns(), {}, 'recover clears the log');

  console.log('test-jarvis-engine: all checks passed');
  fs.rmSync(tmp, { recursive: true, force: true });
})().catch((e) => { console.error(e); process.exit(1); });

// A fresh session after 5 minutes with no turns (default since 2026-12-07), the
// app_settings override, env precedence, and the turn-in-flight / recover cases.
(async () => {
  await mainDone;
  const assert2 = require('assert');
  const os2 = require('os'), fs2 = require('fs'), path2 = require('path');
  const prev = process.env.JARVIS_WORKDIR, prevGap = process.env.JARVIS_SESSION_GAP_MIN;
  delete process.env.JARVIS_SESSION_GAP_MIN;
  process.env.JARVIS_WORKDIR = fs2.mkdtempSync(path2.join(os2.tmpdir(), 'jv-'));
  const E = require('../jarvisEngine');
  const M = 60000;
  const sf = path2.join(process.env.JARVIS_WORKDIR, 'session.json');
  const fresh = () => { E._setGap(null); E.resetSession(); E.saveSession('abc'); return JSON.parse(fs2.readFileSync(sf, 'utf8')); };
  // Stay inside one ET day: age the saved session instead of moving "now" across midnight.
  const aged = (min) => { const s = JSON.parse(fs2.readFileSync(sf, 'utf8')); s.at = Date.now() - min * M; fs2.writeFileSync(sf, JSON.stringify(s)); };

  fresh(); aged(4);
  assert2.strictEqual(E.loadSession(), 'abc', '4 min quiet resumes');
  aged(6);
  assert2.strictEqual(E.loadSession(), null, '6 min quiet starts fresh (default 5)');
  fresh(); aged(30);
  assert2.strictEqual(E.loadSession(), null, '30 min used to resume; now fresh');

  // Setting override (minutes), read at runtime.
  fresh(); aged(20);
  E._setGap('30');
  assert2.strictEqual(E.loadSession(), 'abc', 'setting 30 min: 20 min quiet resumes');
  E._setGap('abc'); // junk falls back to the default
  assert2.strictEqual(E.loadSession(), null, 'junk setting falls back to 5');
  E._setGap('0'); assert2.strictEqual(E.loadSession(), null, 'zero setting falls back to 5');
  E._setGap(null);

  // Env wins over the setting when set.
  fresh(); aged(20);
  E._setGap('30'); process.env.JARVIS_SESSION_GAP_MIN = '10';
  assert2.strictEqual(E.loadSession(), null, 'env 10 beats setting 30: 20 min is fresh');
  aged(8); assert2.strictEqual(E.loadSession(), 'abc', 'env 10: 8 min resumes');
  process.env.JARVIS_SESSION_GAP_MIN = 'nonsense';
  E._setGap('30'); aged(20);
  assert2.strictEqual(E.loadSession(), 'abc', 'junk env is ignored, setting applies');
  delete process.env.JARVIS_SESSION_GAP_MIN; E._setGap(null);

  // Nightly fresh session unchanged: a session from yesterday is dropped even when recent.
  fresh();
  { const s = JSON.parse(fs2.readFileSync(sf, 'utf8')); s.day = '2000-01-01'; fs2.writeFileSync(sf, JSON.stringify(s)); }
  assert2.strictEqual(E.loadSession(), null, 'a new ET day is still fresh');

  // A turn that ran longer than the gap: the quiet time starts when it ENDED.
  fresh(); aged(25); // saved at turn start, turn ran 25 min
  E.touchSession();
  assert2.strictEqual(E.loadSession(), 'abc', 'the next turn after a long turn resumes (queued / out-of-band)');
  // touch keeps id and day, and does nothing without a session.
  assert2.strictEqual(JSON.parse(fs2.readFileSync(sf, 'utf8')).day, new Date().toLocaleDateString('en-CA', { timeZone: 'America/New_York' }));
  E.resetSession(); E.touchSession();
  assert2.ok(!fs2.existsSync(sf), 'touch never creates a session');

  // recover(): a cut-off turn resumed after a long restart keeps its session.
  fresh(); aged(40);
  assert2.strictEqual(E.loadSession(Date.now(), { keepAlive: true }), 'abc', 'resumed turn keeps the session');
  assert2.strictEqual(E.loadSession(), null, 'but an ordinary turn does not');
  { const s = JSON.parse(fs2.readFileSync(sf, 'utf8')); s.day = '2000-01-01'; fs2.writeFileSync(sf, JSON.stringify(s)); }
  assert2.strictEqual(E.loadSession(Date.now(), { keepAlive: true }), null, 'keepAlive still honours the nightly reset');

  // App turns (no `recent` from the app) get the thread as carry-over when the session is fresh.
  {
    const chat = require('../routes/chat');
    chat._test.setDb({ query: async () => ({ rows: [
      { id: 3, role: 'user', content: 'push it', ts: 3 },
      { id: 2, role: 'assistant', content: 'Worker 2 is done, sir.', ts: 2 },
      { id: 1, role: 'user', content: '[SENT ON YOUR OWN — x] alert', ts: 1 }] }) });
    fresh(); aged(1);
    assert2.strictEqual(await E.appRecent('hello'), '', 'a live session needs no carry-over');
    aged(9);
    const r = await E.appRecent('push it');
    assert2.match(r, /J\.A\.R\.V\.I\.S\.: Worker 2 is done/, 'fresh session gets the thread');
    assert2.ok(!/push it/.test(r) && !/alert/.test(r), 'current message and alerts left out');
    chat._test.setDb({ query: async () => { throw new Error('db down'); } });
    assert2.strictEqual(await E.appRecent('x'), '', 'a failing database never blocks the turn');
    chat._test.setDb(null);
  }

  // refreshGap reads the real setting; a failing database keeps the last value.
  const store = require('../syncStore');
  const orig = store.getSetting;
  store.getSetting = async () => '15'; await E.refreshGap();
  fresh(); aged(12); E._setGap('15');
  assert2.strictEqual(E.loadSession(), 'abc', 'setting 15 via refreshGap');
  store.getSetting = async () => { throw new Error('db down'); }; await E.refreshGap();
  assert2.strictEqual(E.loadSession(), 'abc', 'a failed read keeps the last value');
  store.getSetting = async () => null; await E.refreshGap();
  assert2.strictEqual(E.loadSession(), null, 'setting cleared goes back to 5');
  store.getSetting = orig;

  if (prev === undefined) delete process.env.JARVIS_WORKDIR; else process.env.JARVIS_WORKDIR = prev;
  if (prevGap !== undefined) process.env.JARVIS_SESSION_GAP_MIN = prevGap;
  console.log('jarvis engine: idle reset checks passed');
})().catch((e) => { console.error(e); process.exit(1); });
