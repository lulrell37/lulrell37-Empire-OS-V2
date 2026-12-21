// node server/scripts/test-cron-watch.js — scheduled runs that are skipped are never silent
// (server/cronWatch.js, the sentinel, morning brief retry, daily briefing, claim retry).
process.env.DATABASE_URL = process.env.DATABASE_URL || 'postgres://x:x@127.0.0.1:1/x';
const Module = require('module');
const assert = require('assert');
const path = require('path');
const settings = {};
const sent = [];
const rowsDb = {};
const tgBot = { isConfigured: () => true, sendVoice: async () => {}, sendMessage: async (id, t) => { sent.push(t); } };
const stubs = {
  './syncStore': { getSetting: async (k, f) => (k in settings ? settings[k] : f), setSetting: async (k, v) => { settings[k] = String(v); } },
  './telegram': { notifyOwner: async (t) => sent.push(t), OWNER_ID: 1, botFor: () => tgBot, configuredBots: () => [] },
  './pushSender': { pushAlert: async () => {} },
  './llm': { creditStatus: () => ({}), subscriptionStatus: () => ({ enabled: false }), claudeText: async () => 'no json here' },
  './google': { googleStatus: async () => ({ linked: false }) },
  './redeploy': { codeInfo: () => ({ fell_back: false }) },
  './printify': { checkExpiry: async () => [] },
  './shopify': { checkLogin: async () => [] },
  './db': { query: async (sql, p) => {
    if (/FROM devices/.test(sql)) return { rows: [{ n: 1 }] };
    if (/SELECT data FROM sync_rows/.test(sql)) { const r = rowsDb[`${p[0]}|${p[1]}`]; return { rows: r ? [{ data: r }] : [] }; }
    if (/INSERT INTO sync_rows/.test(sql)) { if (p.length === 3) { const d = JSON.parse(p[1]); rowsDb[`app_settings|${p[0]}`] = d; } else rowsDb[`${p[0]}|${p[1]}`] = JSON.parse(p[2]); return { rows: [] }; }
    return { rows: [] };
  } },
  './switches': { SWITCHES: { morning_brief: ["A.R.A.'s morning brief"], stock_desk: ["A.T.L.A.S.'s stock picks"] }, isOn: async (k) => settings[`switch_${k}`] !== 'off' },
};
const load = Module._load;
Module._load = function (req, parent, ...rest) {
  const f = parent && parent.filename || '';
  if (stubs[req] && /server[\\/](cronWatch|sentinel|morningBrief|dailyBriefing)\.js$/.test(f)) return stubs[req];
  return load.call(this, req, parent, ...rest);
};
const errs = [];
const realErr = console.error; console.error = (...a) => { errs.push(a.join(' ')); };
console.warn = () => {};
process.env.ELEVENLABS_API_KEY = ''; // sentinel: no key -> one fixed finding, ignored below
const S = (f) => path.join(__dirname, '..', f);
const cw = require(S('cronWatch'));
const sentinel = require(S('sentinel'));

(async () => {
  const T = Date.parse('2026-12-04T11:00:00Z');
  // 1. a skipped run is recorded, once-a-day saves, counts add up
  await cw.skipped('morning_brief', 'switch', T);
  await cw.skipped('morning_brief', 'switch', T + 60e3);
  const saved = JSON.parse(settings.cron_skips);
  assert.strictEqual(saved.morning_brief.reason, 'switch');
  assert.ok(saved.morning_brief.count >= 1);
  // 2. still off + recent -> a finding; owner's own off reminds daily
  settings.switch_morning_brief = 'off'; settings.switch_morning_brief_by = 'owner';
  let f = await cw.findings(T + 3600e3);
  assert.strictEqual(f.length, 1); assert.match(f[0].msg, /switched off \(your own off\)/); assert.strictEqual(f[0].remindMs, 86400000);
  settings.switch_morning_brief_by = 'guard';
  assert.strictEqual((await cw.findings(T + 3600e3))[0].remindMs, 12 * 3600e3);
  // 3. switched back on -> nothing; stale skip (>36h) -> nothing; "away" is not a finding
  settings.switch_morning_brief = 'on';
  assert.deepStrictEqual(await cw.findings(T + 3600e3), []);
  settings.switch_morning_brief = 'off';
  assert.deepStrictEqual(await cw.findings(T + 40 * 3600e3), [], 'old skips are not reported');
  await cw.skipped('stock_desk', 'away', T);
  settings.switch_stock_desk = 'off';
  assert.ok(!(await cw.findings(T + 3600e3)).some((x) => x.key === 'switch:stock_desk'), 'away is his own words, not a gap');
  // 4. never throws when storage fails
  const bad = require(S('cronWatch'));
  bad._setDeps({ getSetting: async () => { throw new Error('db'); }, setSetting: async () => { throw new Error('db'); } });
  assert.strictEqual(await bad.skipped('x', 'switch'), null);
  assert.ok(errs.some((e) => /^cron watch failed:/.test(e)), 'the failure is logged for the sentinel');
  bad._setDeps(null);
  // 5. not scheduled at boot -> reported
  cw.notScheduled('morning_brief', "A.R.A.'s Telegram bot not configured");
  assert.ok((await cw.findings(T)).some((x) => x.key === 'notscheduled:morning_brief'));
  assert.match(await cw.summary(T + 1000), /not scheduled at boot/);
  assert.match(await cw.summary(T + 1000), /morning_brief \(switch is OFF right now\): skipped because its switch was off/);
  cw._reset();

  // 6. sentinel tells him once for a loop left off, and reads "crashed" lines
  settings.switch_morning_brief = 'off'; settings.switch_morning_brief_by = 'owner';
  await cw.skipped('morning_brief', 'switch', Date.now());
  sent.length = 0;
  await sentinel.tick();
  assert.ok(sent.some((t) => /morning brief.*switched off/i.test(t)), 'sentinel names the switched-off loop: ' + sent.join('|'));
  const n = sent.length;
  await sentinel.tick();
  assert.strictEqual(sent.length, n, 'not repeated within its reminder window');
  settings.switch_morning_brief = 'on';
  await sentinel.tick();
  assert.ok(sent.some((t) => /working again/.test(t)), 'says when it is back');
  const serverLog = require(S('serverLog')); serverLog.install();
  sent.length = 0; console.error('newswire: tick crashed boom'); console.error('newswire: tick crashed boom');
  await sentinel.tick();
  assert.ok(sent.some((t) => /newswire/.test(t)), 'a "crashed" loop line reaches the sentinel');

  // 7. morning brief: a build that dies gives the day back, a sent one doesn't
  const mb = require(S('morningBrief'));
  mb._setBuild(async () => { throw new Error('news source down'); });
  rowsDb['app_settings|morning_brief_date'] = { key: 'morning_brief_date', value: '2026-12-03' };
  await assert.rejects(mb.runMorningBrief(), /news source down/);
  assert.notStrictEqual(rowsDb['app_settings|morning_brief_date'].value, new Intl.DateTimeFormat('en-CA', { timeZone: 'America/New_York' }).format(new Date()), 'the day is given back so the retry sends it');
  mb._setBuild(async () => 'BRIEF TEXT');
  const r = await mb.runMorningBrief({ force: false }).catch((e) => ({ err: e.message }));
  // voice/script need real services; whatever happens, a second call the same day must not double-send once marked
  if (r.sent) { const again = await mb.runMorningBrief(); assert.match(again.skipped, /already sent/); }

  // 8. daily briefing: a reply with no usable word is a logged failure, not a silent skip, and needs no ANTHROPIC key
  delete process.env.ANTHROPIC_API_KEY;
  const db = require(S('dailyBriefing'));
  errs.length = 0;
  const out = await db.runDailyBriefing();
  assert.ok(!out.skipped, 'runs without ANTHROPIC_API_KEY');
  assert.deepStrictEqual(out.failed.sort(), ['fact', 'verse', 'word']);
  assert.ok(errs.some((e) => /^daily briefing failed: word:/.test(e)), 'logged where the sentinel looks');

  // 9. claim retries once on a blip, gives up (logged) after two
  const { claimSlot, _setDb } = require(S('cronClaims'));
  let calls = 0;
  _setDb({ query: async () => { if (++calls === 1) throw new Error('blip'); return { rows: [{ key: 'k' }] }; } });
  assert.strictEqual(await claimSlot('x|y', Date.now(), { retryMs: 1 }), true, 'one blip does not lose the run');
  _setDb({ query: async () => { throw new Error('down'); } });
  errs.length = 0;
  assert.strictEqual(await claimSlot('x|y', Date.now(), { retryMs: 1 }), false);
  assert.ok(errs.some((e) => /^scheduler failed:/.test(e)));
  _setDb(null);
  process.stdout.write('cron watch ok\n');
  process.exit(0);
})().catch((e) => { process.stderr.write(String(e && e.stack || e) + "\n"); process.exit(1); });
