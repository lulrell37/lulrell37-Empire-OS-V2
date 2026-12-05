// node server/scripts/test-haven-checkup.js — H.A.V.E.N.'s daily checkup.
const assert = require('assert');
const store = {}; let hudRow = {};
const ss = require('../syncStore');
ss.getSetting = async (k, d) => (k in store ? store[k] : d);
ss.setSetting = async (k, v) => { store[k] = v; };
ss.syncedRows = async () => [hudRow];
const hc = require('../havenCheckup');
const away = require('../away');
const sw = require('../switches');

const TEMPLATE = [
  { day: 'Mon', label: 'Strength — push', desc: 'bench, dips' },
  { day: 'Tue', label: 'Run', desc: '5k conditioning outside' },
  { day: 'Wed', label: 'Rest', desc: '' },
];
const sent = [];
let wx = async () => ({ place: 'Waldorf, MD', hi: 88, lo: 70, feelsMax: 97, feelsMin: 70, rainProb: 60, windMax: 12 });
let air = async () => ({ aqi: 120 });
hc._setDeps({ send: async (t) => { sent.push(t); }, hud: async () => hudRow, weather: (...a) => wx(...a), air: (...a) => air(...a) });
const et = (iso) => new Date(iso); // Dec = EST, UTC-5
const MON = '2026-12-07', TUE = '2026-12-08', SUN = '2026-12-06';

(async () => {
  hudRow = { batman_template: JSON.stringify(TEMPLATE) };

  // time parsing + default + change
  assert.strictEqual(hc.parseTime('7:30'), '07:30');
  assert.strictEqual(hc.parseTime('6:45 pm'), '18:45');
  assert.strictEqual(hc.parseTime('7am'), '07:00');
  assert.strictEqual(hc.parseTime('12am'), '00:00');
  assert.strictEqual(hc.parseTime('25:00'), null);
  assert.strictEqual(hc.parseTime('breakfast'), null);

  // before the default 7:00 ET: nothing; at 7:00: one check-in (Monday, strength: no weather)
  assert(!(await hc.tick({ now: et(`${MON}T11:50:00Z`) })).sent); // 6:50 ET
  const r1 = await hc.tick({ now: et(`${MON}T12:00:00Z`) }); // 7:00 ET
  assert.strictEqual(r1.sent, 'morning');
  assert(/slept/.test(sent[0]) && /Energy/.test(sent[0]) && /sore/.test(sent[0]));
  assert(!/mood|stress|anxi|mental/i.test(sent[0]), 'no mental-health questions');
  assert(/Strength — push/.test(sent[0]) && !/Air quality|weather/i.test(sent[0]), 'indoor day has no weather');
  assert(/protein ~150 g/.test(sent[0]) && /water ~100 oz/.test(sent[0]));
  // no double check-in on the next tick
  const r2 = await hc.tick({ now: et(`${MON}T12:10:00Z`) });
  assert(!r2.sent && !r2.reminded && sent.length === 1);
  // one gentle reminder after 90 min, then quiet
  assert.strictEqual((await hc.tick({ now: et(`${MON}T13:40:00Z`) })).reminded, 'morning');
  assert.strictEqual(sent.length, 2);
  assert(!(await hc.tick({ now: et(`${MON}T15:00:00Z`) })).reminded);
  assert.strictEqual(sent.length, 2);
  // evening on top of an unanswered morning: never stacked
  const rE = await hc.tick({ now: et(`${MON}T01:30:00Z`.replace(MON, TUE)) }); // Mon 8:30 PM ET
  assert(/unanswered/.test(rE.skipped || ''), JSON.stringify(rE));
  assert.strictEqual(sent.length, 2);

  // answer logging: his own message only, only the known fields
  assert(/not recorded/.test(await hc.tag('CHECKUP_LOG', 'sleep=6.5', { asked: '', now: et(`${MON}T14:00:00Z`) })));
  assert(/not recorded/.test(await hc.tag('CHECKUP_LOG', 'sleep=6.5', { asked: '[SENT ON YOUR OWN — x]', now: et(`${MON}T14:00:00Z`) })));
  const rec = await hc.tag('CHECKUP_LOG', 'sleep=6.5; energy=7; sore=left knee; mood=sad; stress=high; energy_x=3', { asked: 'slept 6.5, energy 7, left knee', now: et(`${MON}T14:00:00Z`) });
  assert(/recorded/.test(rec));
  let logs = JSON.parse(store.haven_checkups);
  assert.deepStrictEqual(logs[MON], { sleep: 6.5, energy: 7, sore: 'left knee' }, 'only the allowed fields');
  assert.strictEqual((await hc.tag('CHECKUP_LOG', 'energy=99; sleep=40', { asked: 'x', now: et(`${MON}T14:00:00Z`) })).startsWith('nothing recorded'), true);
  // answered => the evening check goes out now
  assert.strictEqual((await hc.tick({ now: et(`${TUE}T01:30:00Z`) })).sent, 'evening');
  assert(/protein/.test(sent[2]) && /water/.test(sent[2]) && !/mood|stress/i.test(sent[2]));
  assert(!(await hc.tick({ now: et(`${TUE}T01:40:00Z`) })).sent);
  await hc.tag('CHECKUP_LOG', 'protein=yes; water=partly; trained=yes', { asked: 'yes yes', now: et(`${TUE}T02:00:00Z`) });
  assert.deepStrictEqual(JSON.parse(store.haven_checkups)[MON], { sleep: 6.5, energy: 7, sore: 'left knee', protein: 'yes', water: 'partly', trained: 'yes' });
  assert(!(await hc.tick({ now: et(`${TUE}T03:30:00Z`) })).reminded, 'answered: no evening reminder');

  // Batman day read live from hud_state, with the day names, never a schedule in code
  assert.strictEqual(hc.batmanToday({ batman_template: TEMPLATE }, et(`${MON}T15:00:00Z`)).label, 'Strength — push');
  assert.strictEqual(hc.batmanToday({ batman_template: TEMPLATE }, et(`${TUE}T15:00:00Z`)).outdoor, true);
  assert.strictEqual(hc.batmanToday({ batman_template: [{ day: 'Monday', label: 'Ruck' }] }, et(`${MON}T15:00:00Z`)).outdoor, true);
  assert.strictEqual(hc.batmanToday({ batman_template: TEMPLATE }, et(`2026-12-10T15:00:00Z`)), null); // Thursday: not in it
  assert.strictEqual(hc.batmanToday({}, et(`${MON}T15:00:00Z`)), null);
  hudRow = { batman_template: JSON.stringify([{ day: 'Mon', label: 'Swim', desc: 'laps' }]) };
  sent.length = 0; delete store.haven_checkup_state;
  await hc.tick({ now: et(`${MON}T12:00:00Z`) });
  assert(/Swim/.test(sent[0]), 'a changed HUD changes the read');
  hudRow = { batman_template: JSON.stringify(TEMPLATE) };

  // outdoor day: weather + air quality + plain warnings
  sent.length = 0;
  await hc.tick({ now: et(`${TUE}T12:00:00Z`) });
  assert(/Waldorf/.test(sent[0]) && /AQI/.test(sent[0]));
  assert(/Hot|heat/i.test(sent[0]) && /Rain likely/.test(sent[0]) && /unhealthy for sensitive/.test(sent[0]), sent[0]);
  assert(hc.outdoorWarnings({ feelsMin: 10, feelsMax: 30, windMax: 30, rainProb: 0, aqi: 160 }).length === 3);
  assert.deepStrictEqual(hc.outdoorWarnings({ feelsMin: 55, feelsMax: 70, windMax: 5, rainProb: 10, aqi: 30 }), []);
  // weather failure never blocks the check-in
  sent.length = 0; delete store.haven_checkup_state;
  wx = async () => { throw new Error('boom'); };
  assert.strictEqual((await hc.tick({ now: et(`${TUE}T12:00:00Z`) })).sent, 'morning');
  assert(/couldn't read the weather/.test(sent[0]) && /AQI/.test(sent[0]) && /slept/.test(sent[0]));
  sent.length = 0; delete store.haven_checkup_state; air = async () => { throw new Error('down'); };
  await hc.tick({ now: et(`${TUE}T12:00:00Z`) });
  assert(/couldn't read the weather/.test(sent[0]) && /couldn't read the air quality/.test(sent[0]));
  // HUD unreadable: still sends
  hc._setDeps({ send: async (t) => { sent.push(t); }, hud: async () => { throw new Error('hud'); }, weather: wx, air });
  sent.length = 0; delete store.haven_checkup_state;
  assert.strictEqual((await hc.tick({ now: et(`${TUE}T12:00:00Z`) })).sent, 'morning');
  hc._setDeps({ send: async (t) => { sent.push(t); }, hud: async () => hudRow, weather: (...a) => wx(...a), air: (...a) => air(...a) });

  // time change: later time waits, then goes once; not repeated if already sent today
  delete store.haven_checkup_state; sent.length = 0;
  assert(/7:30 AM/.test(await hc.tag('HAVEN_CHECKUP_TIME', '7:30', { asked: 'make it 7:30' })));
  assert.strictEqual(store.haven_checkup_time, '07:30');
  assert(!(await hc.tick({ now: et(`${MON}T12:10:00Z`) })).sent); // 7:10
  assert.strictEqual((await hc.tick({ now: et(`${MON}T12:30:00Z`) })).sent, 'morning');
  await hc.tag('HAVEN_CHECKUP_TIME', '6:00', { asked: 'make it 6' });
  assert(!(await hc.tick({ now: et(`${MON}T12:40:00Z`) })).sent && sent.length === 1, 'earlier time after it already went: no repeat');
  assert(/only on his own/.test(await hc.tag('HAVEN_CHECKUP_TIME', '5:00', { asked: '' })));
  assert(/only on his own/.test(await hc.tag('HAVEN_CHECKUP_TIME', '5:00', { asked: '[SENT ON YOUR OWN — x]' })));
  assert(/couldn't read/.test(await hc.tag('HAVEN_CHECKUP_TIME', 'soon', { asked: 'x' })));
  assert.strictEqual(store.haven_checkup_time, '06:00');
  // a restart far past the window doesn't send a stale morning check-in
  delete store.haven_checkup_state; sent.length = 0;
  assert(!(await hc.tick({ now: et(`${MON}T20:00:00Z`) })).sent); // 3 PM

  // Sunday review: from logs, and from none
  sent.length = 0; delete store.haven_checkup_state; store.haven_checkups = '{}';
  const rNone = await hc.tick({ now: et(`${SUN}T00:30:00Z`.replace(SUN, '2026-12-07')) }); // Sun 7:30 PM ET
  assert.strictEqual(rNone.sent, 'sunday');
  assert(/nothing was logged/.test(sent[0]));
  const L = {};
  [['2026-12-01', 5, 3, 'left knee', 'yes'], ['2026-12-02', 5.5, 4, 'left knee', 'yes'], ['2026-12-03', 6, 4, 'none', 'no'], ['2026-12-04', 7.5, 7, 'none', 'yes'], ['2026-12-05', 8, 8, 'none', 'yes']]
    .forEach(([d, sl, en, so, tr]) => { L[d] = { sleep: sl, energy: en, sore: so, trained: tr }; });
  store.haven_checkups = JSON.stringify(L);
  const sum = hc.weeklySummary(L, et('2026-12-06T23:00:00Z'));
  assert(/5 days logged/.test(sum) && /Sleep: avg 6\.4/.test(sum) && /up \(/.test(sum), sum);
  assert(/3 done, 1 not done/.test(sum) || /4 done, 1 not done/.test(sum), sum);
  assert(/low energy \(4 or under\) on 3 days/.test(sum) && /"left knee" came up 2 days/.test(sum), sum);
  assert(!/mood|stress/i.test(sum));
  sent.length = 0; delete store.haven_checkup_state;
  assert.strictEqual((await hc.tick({ now: et('2026-12-07T00:30:00Z') })).sent, 'sunday');
  assert(/Sunday review/.test(sent[0]) && /left knee/.test(sent[0]));
  assert(!(await hc.tick({ now: et('2026-12-07T00:40:00Z') })).sent, 'review once');
  assert(!/Sunday review/.test(sent.join('')) || sent.length === 1);
  // not on a weekday
  sent.length = 0; delete store.haven_checkup_state;
  assert(!(await hc.tick({ now: et('2026-12-09T00:30:00Z') })).sent || !/Sunday review/.test(sent[0] || ''));

  // [CHECKUPS] read
  const ck = await hc.tag('CHECKUPS', '', { now: et('2026-12-06T23:00:00Z') });
  assert(/2026-12-05: sleep=8/.test(ck) && /nothing logged/.test(ck));

  // the prompt block: open check-in state, live HUD entry, no mental-health questions, record tag
  delete store.haven_checkup_state; sent.length = 0;
  await hc.tick({ now: et(`${TUE}T12:00:00Z`) });
  const blk = await hc.checkupBlock('', et(`${TUE}T13:00:00Z`));
  assert(/MORNING check-in/.test(blk) && /\[CHECKUP_LOG:/.test(blk) && /Run — 5k conditioning/.test(blk) && /NEVER ask about mood/.test(blk), blk);

  // switch off + away + env off
  sent.length = 0; delete store.haven_checkup_state;
  assert(sw.SWITCHES.haven_checkup, 'spoken switch exists');
  assert.strictEqual(away.KEY_PERSONA.haven_checkup, 'haven');
  const A = require('../away');
  const awayNow = await A.keyAway('haven_checkup'); assert.strictEqual(awayNow, false);
  A._setDeps({ getSetting: async (k, d) => (k === 'owner_away' ? JSON.stringify({ personas: { haven: { since: 1, why: 'busy' } } }) : d), setSetting: async () => {}, now: () => Date.now() });
  assert.strictEqual(await A.keyAway('haven_checkup'), true, 'cron skipped while away');
  assert(/away/.test((await hc.tick({ now: et(`${TUE}T12:00:00Z`) })).skipped), 'tick itself also holds');
  assert.strictEqual(sent.length, 0);
  A._setDeps(null);
  process.env.HAVEN_CHECKUP = 'off';
  assert(/off/.test((await hc.tick({ now: et(`${TUE}T12:00:00Z`) })).skipped));
  delete process.env.HAVEN_CHECKUP;
  assert(require('fs').readFileSync(require('path').join(__dirname, '../sentinel.js'), 'utf8').includes("'haven checkup'"));
  assert(require('fs').readFileSync(require('path').join(__dirname, '../index.js'), 'utf8').includes("schedule('haven_checkup'"));
  console.log('test-haven-checkup: all passed');
})().catch((e) => { console.error(e); process.exit(1); });
