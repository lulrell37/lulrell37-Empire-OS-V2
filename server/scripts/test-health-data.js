// node server/scripts/test-health-data.js — the Galaxy Watch (Health Connect) data path:
// route auth + validation, storage (summaries only), H.A.V.E.N.'s checkups using it, stale / no data,
// the [HEALTH_DATA] tag, the app's day maths (src/services/healthSummary.js) and the native plugin.
const assert = require('assert');
const store = {}; let hudRow = {};
const ss = require('../syncStore');
ss.getSetting = async (k, d) => (k in store ? store[k] : d);
ss.setSetting = async (k, v) => { store[k] = v; };
ss.syncedRows = async () => [hudRow];
const hd = require('../healthData');
const hc = require('../havenCheckup');
const sent = [];
hc._setDeps({ send: async (t) => { sent.push(t); }, hud: async () => hudRow, weather: async () => null, air: async () => null, escalate: async () => {} });
const at = (iso) => new Date(iso);
const MON = '2026-12-07'; // Monday; Dec = EST (UTC-5)
const NOW = at(`${MON}T12:00:00Z`); // 7:00 AM ET

(async () => {
  // ---- route: auth and validation ----
  const http = require('http'), express = require('express');
  const app = express();
  const auth = (req, res, next) => (req.headers.authorization === 'Bearer t0k' ? next() : res.status(401).json({ error: 'no' }));
  app.use('/health', auth, express.json(), require('../routes/health'));
  const srv = http.createServer(app); await new Promise((r) => srv.listen(0, r));
  const port = srv.address().port;
  const call = (method, path, body, token = 't0k') => new Promise((resolve) => {
    const req = http.request({ port, method, path, headers: { 'content-type': 'application/json', ...(token ? { authorization: `Bearer ${token}` } : {}) } }, (res) => {
      let s = ''; res.on('data', (d) => (s += d)); res.on('end', () => resolve({ status: res.statusCode, body: s ? JSON.parse(s) : {} }));
    });
    if (body) req.write(JSON.stringify(body)); req.end();
  });
  assert.strictEqual((await call('POST', '/health/daily', { days: [] }, null)).status, 401, 'no token = refused');
  assert.strictEqual((await call('POST', '/health/daily', { days: [] }, 'bad')).status, 401);
  assert.strictEqual((await call('POST', '/health/daily', { nope: 1 })).status, 400, 'days must be a list');
  assert.strictEqual(store.watch_health, undefined, 'a refused call stores nothing');

  // ---- storage: summaries only, bad fields dropped ----
  const today = hd.dayET();
  const r = await call('POST', '/health/daily', {
    granted: ['Steps', 'SleepSession'],
    days: [
      { date: today, steps: 4321, active_kcal: 310, resting_hr: 58, samples: [1, 2, 3], hrSamples: [{ bpm: 60 }], raw: 'x', steps_extra: 9, exercise: [{ type: 'Run', minutes: 30, route: [1, 2] }] },
      { date: '2999-01-01', steps: 10 },            // future
      { date: 'yesterday', steps: 10 },              // not a date
      { date: today.replace(/\d$/, '0'), steps: -5, resting_hr: 999 }, // nothing usable
    ],
  });
  assert.strictEqual(r.status, 200); assert.deepStrictEqual(r.body.kept, [today]); assert.strictEqual(r.body.dropped.length, 3);
  const saved = JSON.parse(store.watch_health);
  const day = saved.days[today];
  assert.deepStrictEqual(Object.keys(day).sort(), ['active_kcal', 'exercise', 'exercise_min', 'resting_hr', 'steps', 'synced_at'].sort(), 'only summary fields are kept');
  assert.deepStrictEqual(day.exercise, [{ type: 'Run', minutes: 30 }]);
  assert(!JSON.stringify(saved).match(/samples|hrSamples|route|raw/), 'no raw samples stored');
  // a later sync replaces the same field and keeps others
  await hd.ingest({ days: [{ date: today, steps: 5000 }] });
  const d2 = JSON.parse(store.watch_health).days[today];
  assert.strictEqual(d2.steps, 5000); assert.strictEqual(d2.resting_hr, 58);
  // the read route
  const g = await call('GET', `/health/daily?date=${today}`);
  assert.strictEqual(g.status, 200); assert(/5,000 steps/.test(g.body.text));

  // ---- the [HEALTH_DATA] tag ----
  delete store.watch_health;
  assert(/No watch data has reached the server/.test(await hd.healthText('', NOW)), 'no data is said plainly');
  assert(/never guess/.test(await hd.healthText('', NOW)));
  const night = { sleep_min: 432, sleep_in_bed_min: 470, deep_min: 80, rem_min: 95, light_min: 257, awake_min: 38, sleep_start: '23:10', sleep_end: '06:58', resting_hr: 57, steps: 1200, active_kcal: 90 };
  await hd.ingest({ days: [{ date: MON, ...night }] }, at(`${MON}T11:30:00Z`));
  const txt = await hc.tag('HEALTH_DATA', '', { now: NOW });
  assert(/slept 7 h 12 min/.test(txt) && /deep 1 h 20 min/.test(txt) && /resting HR 57/.test(txt), txt);
  assert(/2026-12-06: no watch data/.test(txt), 'missing days say so, never invented');
  assert(/no watch data/.test(await hc.tag('HEALTH_DATA', '2026-12-01', { now: NOW })));
  assert(/Couldn't read/.test(await hc.tag('HEALTH_DATA', 'last tuesday', { now: NOW })));
  assert(hc.CHECKUP_TAGS.has('HEALTH_DATA') && hc.ARA_CAN.has('HEALTH_DATA'), 'H.A.V.E.N. and A.R.A. can read it');
  assert(!hc.ARA_CAN.has('CHECKUP_LOG'), 'A.R.A. still cannot log his check-ins');

  // ---- morning check-in uses the watch and doesn't ask hours slept ----
  const r1 = await hc.tick({ now: NOW });
  assert.strictEqual(r1.sent, 'morning');
  assert(/slept 7 h 12 min last night, resting heart rate 57/.test(sent[0]), sent[0]);
  assert(!/Hours slept\?/.test(sent[0]) && /Energy/.test(sent[0]) && /sore/.test(sent[0]) && /two things only/.test(sent[0]), sent[0]);
  assert(!/mood|stress|anxi|mental/i.test(sent[0]));
  // her prompt carries the watch line and tells her not to re-ask sleep
  const block = await hc.checkupBlock('', NOW);
  assert(/HIS WATCH \(Galaxy Watch Ultra, synced/.test(block) && /skip it when the watch line/.test(block), block);

  // ---- stale (over 36 h) or missing: falls back to asking, says so ----
  for (const k of Object.keys(store)) if (k.startsWith('haven_checkup')) delete store[k];
  sent.length = 0;
  const later = at('2026-12-09T12:00:00Z'); // two days after the last sync
  assert(!(await hd.morningLine(later)), 'stale = no watch line');
  await hc.tick({ now: later });
  assert(/Hours slept\?/.test(sent[0]) && /three things only/.test(sent[0]) && !/⌚/.test(sent[0]), sent[0]);
  assert(/STALE/.test(await hd.healthText('', later)), 'stale is labelled');
  assert(/STALE/.test(await hd.block(later)));
  // a sync with last night missing (no sleep field) also falls back
  await hd.ingest({ days: [{ date: '2026-12-09', steps: 100 }] }, at('2026-12-09T11:00:00Z'));
  assert(!(await hd.morningLine(later)), 'synced but no sleep = ask');

  // ---- 8 PM fuel check: active calories vs calories logged ----
  for (const k of Object.keys(store)) if (k.startsWith('haven_checkup')) delete store[k];
  sent.length = 0;
  const eve = at(`${MON}T01:30:00Z`.replace(MON, '2026-12-08')); // Mon 8:30 PM ET
  await hd.ingest({ days: [{ date: MON, ...night, steps: 9000, active_kcal: 620 }] }, at(`${MON}T23:00:00Z`));
  await hc.tag('MEAL_LOG', 'dinner | chicken = 600/50/5/20', { asked: 'I ate chicken', now: eve });
  await hc.tick({ now: eve });
  assert(/Active calories burned today \(watch\): 620\. Logged eaten: 600/.test(sent[0]), sent[0]);
  assert(/resting burn isn't counted/.test(sent[0]), 'honest about what is not counted');
  // no food logged: says it has nothing to weigh against
  assert(/no food logged/.test(await hd.fuelLine(null, eve)));
  // no watch calories: nothing added
  assert.strictEqual(await hd.fuelLine(500, at('2026-12-20T01:30:00Z')), '');

  // ---- Sunday review: steps, sleep and resting-HR trends ----
  for (const k of Object.keys(store)) if (k.startsWith('haven_checkup')) delete store[k];
  sent.length = 0;
  const days = ['2026-12-01', '2026-12-02', '2026-12-03', '2026-12-04', '2026-12-05', '2026-12-06', '2026-12-07'];
  await hd.ingest({ days: days.map((d, i) => ({ date: d, steps: 4000 + i * 1000, sleep_min: 420 - i * 15, resting_hr: 56 + i })) }, at('2026-12-07T23:00:00Z'));
  const wk = await hd.weekLines(at('2026-12-07T23:30:00Z'));
  assert(wk.length === 3 && /Steps \(watch\): avg 7,000\/day over 7 days; up/.test(wk[0]) && /Watch sleep:.*down/.test(wk[1]) && /Resting heart rate: avg 59 bpm.*up/.test(wk[2]), wk.join('\n'));
  const summ = hc.weeklySummary({}, at('2026-12-07T23:30:00Z'), {}, wk);
  assert(/Steps \(watch\)/.test(summ) && /no check-ins were logged/.test(summ), summ);
  const summ2 = hc.weeklySummary({ '2026-12-06': { d: 1, sleep: 7, energy: 6 } }, at('2026-12-07T23:30:00Z'), {}, wk);
  assert(/Sleep: avg 7 h/.test(summ2) && /Resting heart rate/.test(summ2));
  assert(!/Steps \(watch\)/.test(hc.weeklySummary({}, at('2026-12-07T23:30:00Z'), {}, [])), 'no watch lines when none');
  assert.deepStrictEqual(await hd.weekLines(at('2027-03-01T12:00:00Z')).then((l) => l.filter((x) => /Steps/.test(x))), [], 'nothing from before the window');

  // ---- the app's day maths ----
  const hs = require('../../src/services/healthSummary');
  assert.strictEqual(hs.etDate(Date.parse('2026-12-07T04:30:00Z')), '2026-12-06', 'ET date, not UTC');
  assert.strictEqual(new Date(hs.etMidnight('2026-12-07')).toISOString(), '2026-12-07T05:00:00.000Z');
  assert.strictEqual(new Date(hs.etMidnight('2026-07-01')).toISOString(), '2026-07-01T04:00:00.000Z', 'EDT');
  const w = hs.dayWindow('2026-03-08'); assert.strictEqual((w.end - w.start) / 3600000, 23, 'spring-forward day');
  const w2 = hs.dayWindow('2026-11-01'); assert.strictEqual((w2.end - w2.start) / 3600000, 25, 'fall-back day');
  const sess = [{ startTime: '2026-12-07T04:10:00Z', endTime: '2026-12-07T11:58:00Z', stages: [
    { startTime: '2026-12-07T04:10:00Z', endTime: '2026-12-07T05:30:00Z', stage: 5 },
    { startTime: '2026-12-07T05:30:00Z', endTime: '2026-12-07T06:00:00Z', stage: 1 },
    { startTime: '2026-12-07T06:00:00Z', endTime: '2026-12-07T08:00:00Z', stage: 4 },
    { startTime: '2026-12-07T08:00:00Z', endTime: '2026-12-07T09:35:00Z', stage: 6 },
    { startTime: '2026-12-07T09:35:00Z', endTime: '2026-12-07T11:58:00Z', stage: 4 }] }];
  const sum = hs.summarizeDay({ steps: 1234.4, activeKcal: 99.6, sleepSessions: sess,
    hrSamples: [{ beatsPerMinute: 50 }, { beatsPerMinute: 90 }, { beatsPerMinute: 0 }, { beatsPerMinute: 400 }], restingHr: [], sleepHrLow: 52,
    exercise: [{ type: 'running', startTime: '2026-12-07T20:00:00Z', endTime: '2026-12-07T20:45:00Z' }], spo2: [96, 94, 150] });
  assert.deepStrictEqual([sum.steps, sum.active_kcal, sum.sleep_in_bed_min, sum.sleep_min, sum.deep_min, sum.rem_min, sum.awake_min, sum.sleep_start, sum.sleep_end], [1234, 100, 468, 438, 80, 95, 30, '23:10', '06:58']);
  assert.deepStrictEqual([sum.hr_min, sum.hr_avg, sum.hr_max, sum.sleep_hr_min, sum.spo2_min, sum.spo2_avg], [50, 70, 90, 52, 94, 95]);
  assert.strictEqual(sum.resting_hr, undefined, 'no resting-HR record: not invented, stand-in is labelled separately');
  assert.deepStrictEqual(sum.exercise, [{ type: 'running', minutes: 45 }]);
  assert.deepStrictEqual(hs.summarizeDay({}), {}, 'nothing in, nothing out');
  assert.strictEqual(hs.summarizeDay({ restingHr: [55, 57], sleepHrLow: 50 }).resting_hr, 56);
  assert.strictEqual(hs.lowestSleepHr([{ time: '2026-12-07T05:00:00Z', beatsPerMinute: 55 }, { time: '2026-12-07T05:02:00Z', beatsPerMinute: 57 }, { time: '2026-12-07T15:00:00Z', beatsPerMinute: 40 }], sess), 56, 'only samples inside sleep');
  // the server accepts exactly what the app sends
  await hd.ingest({ days: [{ date: '2026-11-20', ...sum }] }, at(`${MON}T23:00:00Z`));
  assert(/lowest heart rate while asleep 52/.test(await hd.healthText('2026-11-20', at(`${MON}T23:10:00Z`))));

  // ---- the native plugin (manifest + MainActivity) ----
  const plug = require('../../plugins/withHealthConnect');
  const man = { 'uses-permission': [{ $: { 'android:name': 'android.permission.INTERNET' } }], queries: [{ package: [{ $: { 'android:name': 'com.spotify.music' } }] }], application: [{ activity: [{ $: { 'android:name': '.MainActivity' }, 'intent-filter': [] }] }] };
  plug.patchManifest(man); plug.patchManifest(man); // twice: no duplicates
  const perms = man['uses-permission'].map((p) => p.$['android:name']);
  for (const p of ['READ_STEPS', 'READ_ACTIVE_CALORIES_BURNED', 'READ_SLEEP', 'READ_HEART_RATE', 'READ_RESTING_HEART_RATE', 'READ_EXERCISE', 'READ_OXYGEN_SATURATION']) assert.strictEqual(perms.filter((x) => x === `android.permission.health.${p}`).length, 1, p);
  assert(perms.includes('android.permission.INTERNET'), 'existing permissions kept');
  assert.strictEqual(perms.filter((x) => x === 'android.permission.health.READ_HEALTH_DATA_IN_BACKGROUND').length, 1, 'background permission declared once');
  assert(!perms.some((p) => /HISTORY/.test(p)), 'no history permission');
  assert.strictEqual(man.queries[0].package.length, 2, 'queries block extended, not replaced');
  assert.strictEqual(man.application[0].activity[0]['intent-filter'].length, 1);
  assert.strictEqual(man.application[0]['activity-alias'].length, 1);
  assert.strictEqual(man.application[0]['activity-alias'][0].$['android:targetActivity'], '.MainActivity');
  const kt = 'package com.lulrell37.empireos\n\nimport android.os.Bundle\n\nclass MainActivity : ReactActivity() {\n  override fun onCreate(savedInstanceState: Bundle?) {\n    setTheme(R.style.AppTheme);\n    super.onCreate(null)\n  }\n}\n';
  const p1 = plug.patchMainActivity(kt);
  assert(/super\.onCreate\(null\)\n    HealthConnectPermissionDelegate\.setPermissionDelegate\(this\)/.test(p1) && /^import dev\.matinzd/m.test(p1));
  assert.strictEqual(plug.patchMainActivity(p1), p1, 'idempotent');
  assert.throws(() => plug.patchMainActivity('class X {}'), /super\.onCreate/);

  // ---- the background module (modules/health-background, Kotlin + WorkManager) ----
  const fs = require('fs'), path = require('path');
  const root = path.join(__dirname, '..', '..', 'modules', 'health-background');
  const kdir = path.join(root, 'android', 'src', 'main', 'java', 'expo', 'modules', 'healthbackground');
  const read = (f) => fs.readFileSync(path.join(kdir, f), 'utf8');
  const cfg = JSON.parse(fs.readFileSync(path.join(root, 'expo-module.config.json'), 'utf8'));
  assert.deepStrictEqual(cfg.android.modules, ['expo.modules.healthbackground.HealthBackgroundModule']);
  const worker = read('HealthSyncWorker.kt'), reader = read('HealthReader.kt'), mod = read('HealthBackgroundModule.kt');
  assert(/PeriodicWorkRequestBuilder<HealthSyncWorker>\(15, TimeUnit\.MINUTES\)/.test(worker), '15-minute periodic work');
  assert(/enqueueUniquePeriodicWork\(NAME, ExistingPeriodicWorkPolicy\.UPDATE/.test(worker), 'one unique job, never stacked');
  assert(/NetworkType\.CONNECTED/.test(worker), 'waits for network');
  assert(/\/health\/daily/.test(worker), 'posts to the same route as the open-app sync');
  assert(/catch \(e: Throwable\)/.test(worker) && /getSdkStatus/.test(worker) && /READ_HEALTH_DATA_IN_BACKGROUND/.test(reader), 'permission / missing Health Connect never crash');
  assert(/Name\("HealthBackground"\)/.test(mod));
  // every field the Kotlin reader sends is one the server keeps (drift check)
  const bgSent = new Set([...reader.matchAll(/out\.put\("(\w+)"/g)].map((m) => m[1]).concat(['exercise']));
  for (const k of bgSent) assert(k === 'exercise' || hd.cleanDay({ [k]: 50 })[k] != null || /_(start|end)$/.test(k), `server drops background field ${k}`);
  for (const k of ['steps', 'active_kcal', 'sleep_min', 'deep_min', 'hr_avg', 'resting_hr', 'sleep_hr_min', 'spo2_avg']) assert(bgSent.has(k), `background reader sends ${k}`);
  // a day posted by both paths is ONE day (upsert by date); the later numbers replace the same field
  await hd.ingest({ days: [{ date: today, steps: 1000 }] });
  await hd.ingest({ days: [{ date: today, steps: 1500, active_kcal: 90 }] });
  const dd = (await hd.load()).days;
  assert.strictEqual(dd[today].steps, 1500); assert.strictEqual(Object.keys(dd).filter((d) => d === today).length, 1);

  // ---- failure is logged for the sentinel, never thrown at the app as a crash ----
  const logs = []; const oe = console.error; console.error = (...a) => logs.push(a.join(' '));
  const orig = ss.setSetting; ss.setSetting = async () => { throw new Error('db down'); };
  const bad = await call('POST', '/health/daily', { days: [{ date: today, steps: 1 }] });
  ss.setSetting = orig; console.error = oe;
  assert.strictEqual(bad.status, 500);
  assert(logs.some((l) => /^haven health sync failed: db down/.test(l)), logs.join('|'));
  srv.close();
  console.log('test-health-data: all passed');
})().catch((e) => { console.error(e); process.exit(1); });
