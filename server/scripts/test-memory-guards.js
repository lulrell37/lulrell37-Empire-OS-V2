// node server/scripts/test-memory-guards.js — the memory copy can't take the server down
// (2026-11-27 crash): paged copy, repeated-page stop, low-memory stop, crash-loop breaker.
const assert = require('assert');
const ms = require('../memoryStore');
const mem0 = require('../mem0');

(async () => {
  // Mem0 handing back the same page forever: the list stops instead of looping 1,000 pages.
  process.env.MEM0_API_KEY = 'k';
  let calls = 0;
  global.fetch = async () => { calls++; return { ok: true, json: async () => ({ next: 'more', results: Array.from({ length: 100 }, (_, i) => ({ id: `same${i}`, memory: 'x' })) }) }; };
  const pages = [];
  await mem0.apiAll('ara', { max: Infinity, onPage: async (b) => { pages.push(b.length); } });
  assert.strictEqual(calls, 2, `stopped on the repeat (${calls} calls)`);
  assert.deepStrictEqual(pages, [100]);

  // Pages are handed over, not kept.
  let n = 0;
  global.fetch = async (u, o) => { const { page } = JSON.parse(o.body); n++; const last = page === 3; return { ok: true, json: async () => ({ next: last ? null : 'more', results: Array.from({ length: last ? 7 : 100 }, (_, i) => ({ id: `p${page}-${i}`, memory: 'x' })) }) }; };
  let seen = 0;
  const kept = await mem0.apiAll('ara', { max: Infinity, onPage: async (b) => { seen += b.length; } });
  assert.strictEqual(seen, 207); assert.strictEqual(kept.length, 0);

  // Low memory: the guard throws (the copy stops there and resumes next run).
  process.env.MEMORY_MIRROR_MIN_FREE_MB = String(1e9);
  assert.throws(() => ms.memoryRoom(), /stopped to protect the server/);
  delete process.env.MEMORY_MIRROR_MIN_FREE_MB;
  assert.doesNotThrow(() => ms.memoryRoom());

  // ---- Crash guard (2026-12-03): pause, resume by itself, give up loudly. ----
  const MIN = 60000, HOUR = 3600e3;
  const et = (y, mo, da, h, mi = 0) => { // an instant that is h:mi ET on that day (EST/EDT tried)
    for (const off of [4, 5]) { const t = Date.UTC(y, mo - 1, da, h + off, mi); const hh = Number(new Intl.DateTimeFormat('en-US', { timeZone: 'America/New_York', hourCycle: 'h23', hour: '2-digit' }).format(t)); if (hh === h) return t; }
  };
  const mk = () => {
    const settings = {}; const told = []; let tellResult = 'telegram';
    require('../loud').tellAra = async (k, t) => { told.push({ k, t }); return tellResult; };
    ms._set({ getSetting: async (k, d) => (settings[k] === undefined ? (d ?? null) : settings[k]), setSetting: async (k, v) => { settings[k] = v; } });
    return { settings, told, setTell: (v) => { tellResult = v; } };
  };
  const logOf = (S) => JSON.parse(S.settings.memory_guard_log || '[]');
  const origErr = console.error; const errs = []; console.error = (...a) => errs.push(a.join(' '));

  // 1. Crash -> paused (NOT switched off) -> blocked tonight's window -> resumes next window by itself.
  let S = mk();
  const crashAt = et(2026, 12, 3, 2, 30); // 2:30 AM ET, inside the window
  S.settings.memory_backfill_running = String(crashAt - 5 * MIN);
  let b = await ms.bootCheck({ now: crashAt });
  assert(b.paused);
  assert.notStrictEqual(S.settings.switch_memory_backfill, 'off', 'a crash does not switch the job off');
  assert.strictEqual(S.settings.memory_backfill_running, '');
  let pause = JSON.parse(S.settings.memory_backfill_pause);
  assert.strictEqual(pause.crashes, 1); assert.strictEqual(pause.at, crashAt);
  assert(/paused the memory backfill/.test(S.told[0].t) && /Mem0 is untouched/.test(S.told[0].t));
  assert(errs.some((l) => /memory backfill failed: paused/.test(l)), 'plain server line for the sentinel');
  assert.deepStrictEqual(await ms.bootCheck({ now: crashAt }), { ok: true }, 'nothing to report twice');
  let g = await ms.guardGate('backfill', crashAt + HOUR); // later the same night
  assert(g.blocked && /paused after a crash/.test(g.why));
  const sb = await ms.scheduledBackfill({ now: crashAt + HOUR });
  assert(sb.paused && /paused/.test(sb.skipped), 'tonight\'s window stays paused');
  g = await ms.guardGate('backfill', et(2026, 12, 4, 0, 5)); // next midnight
  assert(!g.blocked, 'next window: runs again');
  let log = logOf(S);
  assert.deepStrictEqual(log.map((e) => e.event), ['paused', 'resumed']);
  assert(log.every((e) => e.sent === 'telegram' && e.at && e.why));
  assert(/running again on its own/.test(S.told[1].t));
  await ms.guardGate('backfill', et(2026, 12, 4, 0, 10));
  assert.strictEqual(logOf(S).length, 2, 'resume is noted once');
  // a clean run afterwards resets the count (calls through the real backfill end via guardClean)
  S.settings.memory_backfill = JSON.stringify({ complete: true, inputsLastId: 0, inputsDone: true, chat: {}, skipped: [] });
  // 1b. The mirror pauses until its next 6-hourly run.
  S = mk();
  S.settings.memory_mirror_running = String(crashAt - MIN);
  await ms.bootCheck({ now: crashAt });
  assert.notStrictEqual(S.settings.switch_memory_mirror, 'off');
  assert((await ms.guardGate('mirror', crashAt + 5 * HOUR)).blocked);
  assert(!(await ms.guardGate('mirror', crashAt + 6 * HOUR + MIN)).blocked);

  // 2. Three crashes in a row: stays off, tells him, reminds once a day until switched on.
  S = mk();
  let t = et(2026, 12, 3, 1, 0);
  for (let i = 1; i <= 3; i++) {
    S.settings.memory_backfill_running = String(t - MIN);
    await ms.bootCheck({ now: t });
    if (i < 3) { assert.notStrictEqual(S.settings.switch_memory_backfill, 'off'); await ms.guardGate('backfill', t + 24 * HOUR); } // it resumed, then crashed again
    t += 24 * HOUR;
  }
  assert.strictEqual(S.settings.switch_memory_backfill, 'off'); assert.strictEqual(S.settings.switch_memory_backfill_by, 'guard');
  pause = JSON.parse(S.settings.memory_backfill_pause);
  assert(pause.gaveUp && pause.crashes === 3);
  assert(/3 times in a row/.test(S.told[S.told.length - 1].t) && /every day|once a day/.test(S.told[S.told.length - 1].t));
  assert(errs.some((l) => /memory backfill failed: gave up/.test(l)));
  assert(logOf(S).some((e) => e.event === 'gave up'));
  assert((await ms.guardGate('backfill', t)).blocked, 'a give-up never opens by itself');
  const before = S.told.length; const day2 = et(2026, 12, 5, 9, 0);
  assert.deepStrictEqual(await ms.guardReminders({ now: day2 }), ['backfill']);
  assert.deepStrictEqual(await ms.guardReminders({ now: day2 + 2 * HOUR }), [], 'once a day');
  assert.strictEqual(S.told.length, before + 1);
  assert.deepStrictEqual(await ms.guardReminders({ now: day2 + 24 * HOUR }), ['backfill'], 'next day again');
  assert(/Reminder/.test(S.told[S.told.length - 1].t));
  // his switch-on clears the guard (switches.set writes on + by '')
  S.settings.switch_memory_backfill = 'on'; S.settings.switch_memory_backfill_by = '';
  await ms.guardReminders({ now: day2 + 48 * HOUR });
  assert.strictEqual(S.settings.memory_backfill_pause, '');
  assert(!(await ms.guardGate('backfill', day2 + 49 * HOUR)).blocked);
  // MEMORY_CRASH_MAX is respected
  S = mk(); process.env.MEMORY_CRASH_MAX = '1';
  S.settings.memory_mirror_running = String(Date.now() - MIN);
  await ms.bootCheck({ now: Date.now() });
  assert.strictEqual(S.settings.switch_memory_mirror, 'off'); delete process.env.MEMORY_CRASH_MAX;

  // 3. His own SWITCH_OFF wins: nothing is told, switched or reminded about.
  S = mk();
  S.settings.switch_memory_backfill = 'off'; S.settings.switch_memory_backfill_by = 'owner';
  S.settings.memory_backfill_running = String(Date.now() - MIN);
  await ms.bootCheck({ now: Date.now() });
  assert.strictEqual(S.settings.switch_memory_backfill, 'off'); assert.strictEqual(S.settings.switch_memory_backfill_by, 'owner');
  assert.strictEqual(S.told.length, 0, 'no notice for something he switched off');
  S.settings.memory_backfill_pause = JSON.stringify({ gaveUp: true, crashes: 3, why: 'x', lastRemind: '2000-01-01' });
  assert.deepStrictEqual(await ms.guardReminders({ now: Date.now() }), [], 'no reminder for his own off');
  // switches.set records who: off = owner, on = cleared
  const sw = require('../switches'); const st = {};
  sw._setDeps({ getSetting: async (k) => st[k], setSetting: async (k, v) => { st[k] = v; } });
  await sw.set(['memory_backfill'], false, { by: 'ara' });
  assert.strictEqual(st.switch_memory_backfill, 'off'); assert.strictEqual(st.switch_memory_backfill_by, 'owner');
  await sw.set(['memory_backfill'], true);
  assert.strictEqual(st.switch_memory_backfill_by, '');
  sw._setDeps(null);

  // 4. Log: last 20 only; records whether the Telegram send worked (push / no).
  S = mk(); S.setTell('failed');
  for (let i = 0; i < 25; i++) { S.settings.memory_mirror_running = String(Date.now() - MIN); S.settings.memory_mirror_pause = ''; await ms.bootCheck({ now: Date.now() + i }); }
  log = logOf(S);
  assert.strictEqual(log.length, 20); assert(log.every((e) => e.sent === 'no'), 'a failed send is recorded as not sent');
  S.setTell('push'); S.settings.memory_mirror_running = String(Date.now() - MIN); S.settings.memory_mirror_pause = '';
  await ms.bootCheck({ now: Date.now() });
  assert.strictEqual(logOf(S).pop().sent, 'push');
  // the log shows up in the status text
  const gt = await ms.guardText();
  assert(/Guard history/.test(gt.log) && /memory copy: paused/.test(gt.lines.join(' ')));
  // 5. Nothing crashed: no marks, nothing written, nothing told.
  S = mk();
  assert.deepStrictEqual(await ms.bootCheck(), { ok: true });
  assert.strictEqual(S.told.length, 0); assert.strictEqual(S.settings.memory_guard_log, undefined);
  assert(!(await ms.guardGate('backfill', Date.now())).blocked && !(await ms.guardGate('mirror', Date.now())).blocked);
  console.error = origErr;
  console.log('memory guards ok');
})().catch((e) => { process.stderr.write(String(e.stack || e) + '\n'); process.exit(1); });
