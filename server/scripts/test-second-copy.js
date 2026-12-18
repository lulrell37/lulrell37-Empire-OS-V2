// node server/scripts/test-second-copy.js — a second copy of the server (not the one answering the
// public address) never reports an outage or starts a fix job; the live server still does, and any
// doubt counts as live so a real outage is never kept quiet.
const Module = require('module');
const assert = require('assert');

process.env.PUBLIC_URL = 'https://live.example';
process.env.GITHUB_TOKEN = 'x';
delete process.env.SECOND_COPY_CHECK;
delete process.env.AUTO_FIX;

const settings = {};
const notes = []; const told = []; const started = []; const errors = [];
const stubs = {
  './syncStore': { getSetting: async (k, f) => (k in settings ? settings[k] : f), setSetting: async (k, v) => { settings[k] = v; } },
  './talonAlerts': { araNote: (t) => { notes.push(t); } },
  './loud': { tellAra: async (k, t) => { told.push({ k, t }); return 'telegram'; } },
  './workers': { enabled: () => true, start: async (o) => { started.push(o); return { id: '9' }; } },
  './buildAgent': { gh: async () => ({}), REPO: { owner: 'o', repo: 'r' } },
};
const load = Module._load;
Module._load = function (req, parent, ...rest) { return stubs[req] || load.call(this, req, parent, ...rest); };
const realErr = console.error; console.error = (...a) => { errors.push(a.join(' ')); };
const realTimeout = global.setTimeout;

const R = require('../redeploy');
const health = (booted_at, extra = {}) => ({ ok: true, json: async () => ({ ok: true, service: 'empire-os-backend', code: { booted_at, sha: 'abc123' }, ...extra }) });
const fetchOf = (answers) => { let i = 0; const f = async (u) => { f.urls.push(u); const a = answers[Math.min(i++, answers.length - 1)]; if (a instanceof Error) throw a; return a; }; f.urls = []; return f; };

(async () => {
  // ── whoIsLive ──
  const me = R.BOOTED_AT;
  let f = fetchOf([health(me)]);
  assert.deepStrictEqual(await R.whoIsLive({ fetchImpl: f }), { who: 'me' });
  assert.match(f.urls[0], /^https:\/\/live\.example\/health\?t=\d+$/, 'asks the public address, cache-busted');
  const o = await R.whoIsLive({ fetchImpl: fetchOf([health(me - 5000)]) });
  assert.strictEqual(o.who, 'other'); assert.strictEqual(o.booted_at, me - 5000); assert.strictEqual(o.sha, 'abc123');
  // Anything unreadable is "unknown", never "other".
  for (const bad of [new Error('ECONNREFUSED'), { ok: false, json: async () => ({}) }, { ok: true, json: async () => { throw new Error('html'); } },
    { ok: true, json: async () => ({ ok: true, service: 'empire-os-backend', code: {} }) }, { ok: true, json: async () => ({ ok: true, service: 'something-else', code: { booted_at: 5 } }) },
    { ok: true, json: async () => ({ ok: true, service: 'empire-os-backend', code: { booted_at: 'soon' } }) }, { ok: true, json: async () => null }, null]) {
    assert.strictEqual((await R.whoIsLive({ fetchImpl: fetchOf([bad]) })).who, 'unknown');
  }
  assert.strictEqual((await R.whoIsLive({ url: null, fetchImpl: fetchOf([health(1)]) })).who, 'unknown', 'no public address = unknown');
  assert.strictEqual((await R.whoIsLive({ fetchImpl: null })).who, 'unknown');

  // ── notLive: only when another server answers on EVERY check ──
  const seq = (list) => { let i = 0; const c = async () => list[Math.min(i++, list.length - 1)]; c.n = () => i; return c; };
  const noSleep = async () => {};
  const other = { who: 'other', booted_at: 5, sha: 'abc', url: 'https://live.example' };
  let c = seq([other]);
  assert.deepStrictEqual(await R.notLive({ check: c, sleep: noSleep }), other); assert.strictEqual(c.n(), 4, 'four checks before it believes it');
  c = seq([{ who: 'me' }]);
  assert.strictEqual(await R.notLive({ check: c, sleep: noSleep }), null); assert.strictEqual(c.n(), 1, 'the live server knows at once: no delay on a real outage');
  assert.strictEqual(await R.notLive({ check: seq([other, other, { who: 'me' }]), sleep: noSleep }), null, 'a Publish hand-over: the old server answered first, then this one');
  assert.strictEqual(await R.notLive({ check: seq([other, { who: 'unknown' }, other]), sleep: noSleep }), null, 'one unreadable answer = not sure = live');
  assert.strictEqual(await R.notLive({ check: seq([{ who: 'unknown' }]), sleep: noSleep }), null);
  assert.strictEqual(await R.notLive({ check: seq([null]), sleep: noSleep }), null);
  let slept = 0;
  await R.notLive({ check: seq([other]), sleep: async (ms) => { slept += ms; } });
  assert.strictEqual(slept, 180000, 'checks are a minute apart');
  process.env.SECOND_COPY_CHECK = 'off';
  assert.strictEqual(await R.notLive({ check: seq([other]), sleep: noSleep }), null, 'SECOND_COPY_CHECK=off skips it');
  delete process.env.SECOND_COPY_CHECK;

  // ── whereAmI never leaks the database login ──
  const w = R.whereAmI({ DATABASE_URL: 'postgres://user:s3cretpw@ep-cool-1234.us-east-2.aws.neon.tech/db?sslmode=require', REPLIT_DEPLOYMENT: '1' });
  assert.match(w, /a Replit deployment/); assert.match(w, /ep-cool-1234\.us-east-2\.aws\.neon\.tech/);
  assert.ok(!/s3cretpw|user:/.test(w), 'no password or user');
  assert.match(R.whereAmI({ REPL_ID: 'x', DATABASE_URL: 'not a url' }), /Replit workspace.*database host unknown/);
  assert.match(R.whereAmI({}), /not Replit.*database host unknown/);

  // ── onBoot, the whole path ──
  global.setTimeout = (fn) => { fn(); return { unref() {} }; };
  const stale = () => { settings.server_heartbeat = JSON.stringify({ at: Date.now() - 11 * 60000, boot: 1, sha: 'old', clean: false }); delete settings.auto_fix; notes.length = 0; told.length = 0; started.length = 0; errors.length = 0; };
  const settle = async () => { await R._lastVanished(); for (let i = 0; i < 20; i++) await new Promise((r) => setImmediate(r)); };
  const realFetch = global.fetch;

  // 1) A second copy: another server answers the public address every time.
  stale(); global.fetch = fetchOf([health(me - 3600000)]);
  await R.onBoot(); await settle();
  assert.strictEqual(notes.length, 0, 'no "the server went down" message from a copy');
  assert.strictEqual(started.length, 0, 'no fix job from a copy');
  assert.strictEqual(told.length, 1); assert.strictEqual(told[0].k, 'second-copy');
  assert.match(told[0].t, /second copy of the server/); assert.match(told[0].t, /NOT the live one/); assert.match(told[0].t, /not an outage/); assert.match(told[0].t, /https:\/\/live\.example/);
  assert.ok(errors.some((e) => /^second copy failed: /.test(e)), 'a "<name> failed" line for the sentinel and /diag');

  // 2) The live server after a real outage: reports and starts the fix as before.
  stale(); global.fetch = fetchOf([health(me)]);
  await R.onBoot(); await settle();
  assert.strictEqual(notes.length, 1); assert.match(notes[0], /went down without warning/);
  assert.strictEqual(told.length, 0);
  assert.strictEqual(started.length, 1, 'the fix job starts'); assert.strictEqual(started[0].purpose, 'autofix');

  // 3) The public address can't be read: treated as live (a real outage is never kept quiet).
  stale(); global.fetch = fetchOf([new Error('ETIMEDOUT')]);
  await R.onBoot(); await settle();
  assert.strictEqual(notes.length, 1); assert.strictEqual(started.length, 1); assert.strictEqual(told.length, 0);

  // 4) A Publish hand-over: the old server answers first, then this one.
  stale(); global.fetch = fetchOf([health(me - 1000), health(me)]);
  await R.onBoot(); await settle();
  assert.strictEqual(notes.length, 1); assert.strictEqual(told.length, 0);

  // 5) A quick restart or a clean shutdown stays quiet either way, and asks nobody.
  stale(); settings.server_heartbeat = JSON.stringify({ at: Date.now() - 60000, boot: 1 }); global.fetch = fetchOf([health(me - 1)]);
  await R.onBoot(); await settle();
  assert.strictEqual(notes.length + told.length + started.length, 0); assert.strictEqual(global.fetch.urls.length, 0);

  // 6) A copy that crashed and restarted (boot.js gave a reason) doesn't start a fix job either; the live server does.
  const AF = require('../autoFix');
  stale(); global.fetch = fetchOf([health(me - 3600000)]);
  await AF.afterRestart('crashed', 'crashed (exit 1). Last output:\nTypeError: x is undefined'); await settle();
  assert.strictEqual(started.length, 0); assert.ok(errors.some((e) => /^auto-fix failed: not started, this process is a second copy/.test(e)));
  stale(); global.fetch = fetchOf([health(me)]);
  await AF.afterRestart('crashed', 'crashed (exit 1). Last output:\nTypeError: y is undefined'); await settle();
  assert.strictEqual(started.length, 1);

  global.fetch = realFetch; global.setTimeout = realTimeout; console.error = realErr;
  console.log('second copy: all checks passed');
})().catch((e) => { console.error = realErr; console.error(e); process.exit(1); });
