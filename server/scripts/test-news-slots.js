// W.I.R.E.'s two scheduled briefs (06:15 and 20:00 ET) and breaking-only between, no network.
// node server/scripts/test-news-slots.js
const assert = require('assert');
const store = require('../syncStore');
const llm = require('../llm');
const settings = {};
store.getSetting = async (k, d) => (k in settings ? settings[k] : d);
store.setSetting = async (k, v) => { settings[k] = v; };
store.saveMemory = async () => {};
let hud = {};
store.syncedRow = async () => hud;
store.upsertSyncRow = async (t, id, row) => { hud = row; };
const sent = [];
const alerts = require('../talonAlerts');
alerts.sendFromAra = async (text) => { sent.push(text); return true; };
alerts.araNote = () => {};
const pushes = [];
require('../pushSender').pushAlert = async (k, t) => { pushes.push(t); };
// claims in memory
const claimed = new Set();
const claims = require('../cronClaims');
claims.claimSlot = async (n, now) => { const k = `${n}|${Math.floor(now / 60000)}`; if (claimed.has(k)) return false; claimed.add(k); return true; };
claims.release = async (n, now) => { claimed.delete(`${n}|${Math.floor(now / 60000)}`); };
const today = require('../syncStore').todayET;
let briefFails = false, briefCalls = 0;
llm.webResearch = async () => 'wires';
llm.chatAs = async () => {
  briefCalls++;
  if (briefFails) throw new Error('boom');
  const d = settings._day;
  return `TOP — thing happened\n===HEADLINES===\nTOP|${d}|Something happened today\n===MARKETIMPACT===\n`;
};
const sw = require('../switches');
sw.isOn = async () => false; // keep the fan-out desks quiet
const nw = require('../newsWire');
const errs = []; const ce = console.error; console.error = (...a) => { errs.push(a.join(' ')); };

// ET instants: Dec 2026 is EST (UTC-5), Jul is EDT (UTC-4)
const at = (y, mo, d, h, mi) => Date.UTC(y, mo - 1, d, h, mi);
const est = (h, mi) => at(2026, 12, 7, h + 5, mi);
const D = '2026-12-07';

(async () => {
  // parsing
  assert.deepStrictEqual(nw.parseTimes('6:15, 21:00'), ['06:15', '21:00']);
  assert.deepStrictEqual(nw.parseTimes('9 PM and 6:15 am'), ['06:15', '21:00']);
  assert.strictEqual(nw.parseTimes('25:00'), null);
  assert.strictEqual(nw.parseTimes('banana'), null);
  assert.strictEqual(nw.parseTimes('1,2,3,4,5'), null);
  assert.deepStrictEqual(await nw.briefTimes(), ['06:15', '20:00'], 'default');
  settings.news_brief_times = 'junk';
  assert.deepStrictEqual(await nw.briefTimes(), ['06:15', '20:00'], 'bad setting falls back to the default');
  delete settings.news_brief_times;

  // dueSlots (pure)
  const T = ['06:15', '20:00'];
  assert.deepStrictEqual(nw.dueSlots({ times: T, now: est(6, 14) }), []);
  assert.deepStrictEqual(nw.dueSlots({ times: T, now: est(6, 15) }), ['06:15']);
  assert.deepStrictEqual(nw.dueSlots({ times: T, now: est(12, 0) }), [], 'between: nothing');
  assert.deepStrictEqual(nw.dueSlots({ times: T, now: est(15, 30) }), [], 'no 2-hourly slots');
  assert.deepStrictEqual(nw.dueSlots({ times: T, now: est(20, 5) }), ['20:00']);
  assert.deepStrictEqual(nw.dueSlots({ times: T, now: est(23, 5) }), [], 'past the 3 h catch-up window');
  assert.deepStrictEqual(nw.dueSlots({ times: T, now: est(6, 15), done: ['06:15'] }), []);
  // waits up to 30 min for the morning brief, then goes anyway
  assert.deepStrictEqual(nw.dueSlots({ times: T, now: est(6, 20), morningSent: false }), []);
  assert.deepStrictEqual(nw.dueSlots({ times: T, now: est(6, 45), morningSent: false }), ['06:15']);
  assert.deepStrictEqual(nw.dueSlots({ times: T, now: est(20, 5), morningSent: false }), ['20:00'], 'evening never waits on the morning brief');
  // DST: 20:00 ET is 00:00 UTC in EDT (summer) and 01:00 UTC in EST
  assert.deepStrictEqual(nw.dueSlots({ times: T, now: at(2026, 7, 8, 0, 5) }), ['20:00'], 'EDT');
  assert.deepStrictEqual(nw.dueSlots({ times: T, now: at(2026, 7, 7, 23, 55) }), [], 'EDT: 7:55 PM not yet');
  assert.deepStrictEqual(nw.dueSlots({ times: T, now: at(2026, 12, 8, 0, 5) }), [], 'EST: 7:05 PM not yet');
  assert.deepStrictEqual(nw.dueSlots({ times: T, now: at(2026, 12, 8, 1, 5) }), ['20:00'], 'EST');
  // spring-forward day (Mar 8 2026): 6:15 EDT = 10:15 UTC
  assert.deepStrictEqual(nw.dueSlots({ times: T, now: at(2026, 3, 8, 10, 20) }), ['06:15'], 'DST change day');

  // runScheduled end to end (system clock is irrelevant: now is passed in, but refreshNewsBrief's
  // freshness check uses todayET(), so write the real today into the stub)
  settings._day = today();
  const real = today();
  // Fake "now" on the real date so the brief's own date check agrees.
  const [ry, rm, rd] = real.split('-').map(Number);
  const onReal = (h, mi) => { const base = Date.UTC(ry, rm - 1, rd, 0, 0); for (let k = 0; k < 2 * 1440; k++) { const t = base + k * 60000; const p = nw.etParts(t); if (p.date === real && p.min === h * 60 + mi) return t; } throw new Error('no instant'); };

  assert.deepStrictEqual((await nw.runScheduled(onReal(12, 0))).skipped, 'no slot due');
  assert.strictEqual(briefCalls, 0, 'no brief between the slots');
  settings.morning_brief_date = real;
  let r = await nw.runScheduled(onReal(6, 16));
  assert.strictEqual(r.slot, '06:15', JSON.stringify(r));
  assert.strictEqual(sent.length, 1);
  assert.match(sent[0], /morning news brief/);
  assert.strictEqual(pushes.length, 0, 'no phone push for a scheduled brief');
  // once per day
  assert.strictEqual((await nw.runScheduled(onReal(6, 40))).skipped, 'no slot due');
  assert.strictEqual(sent.length, 1);
  // a second process that lost the claim
  const saved = settings.news_slots_done; settings.news_slots_done = JSON.stringify({ date: real, done: [] });
  assert.strictEqual((await nw.runScheduled(onReal(6, 41))).skipped, 'slot already claimed');
  settings.news_slots_done = saved;
  // restart inside the evening window: catches up once
  r = await nw.runScheduled(onReal(21, 30));
  assert.strictEqual(r.slot, '20:00');
  assert.match(sent[1], /evening news brief/);
  assert.strictEqual((await nw.runScheduled(onReal(21, 40))).skipped, 'no slot due');
  assert.strictEqual(sent.length, 2);
  // a new day starts fresh
  assert.deepStrictEqual(JSON.parse(settings.news_slots_done).done, ['06:15', '20:00']);

  // failure gives the slot back (retries) and logs 'news wire failed'
  settings.news_slots_done = '{}'; claimed.clear(); sent.length = 0; briefFails = true; errs.length = 0;
  r = await nw.runScheduled(onReal(6, 16));
  assert.ok(r.retry && r.error, JSON.stringify(r));
  assert.ok(errs.some((e) => /^news wire failed: morning news brief/.test(e)), errs.join('|'));
  assert.deepStrictEqual(JSON.parse(settings.news_slots_done).done, [], 'given back');
  briefFails = false;
  r = await nw.runScheduled(onReal(6, 26));
  assert.strictEqual(r.slot, '06:15', 'retry works');

  // switch off: nothing, slot not consumed
  settings.news_slots_done = '{}'; claimed.clear(); settings.news_wire = '0'; briefCalls = 0;
  assert.strictEqual((await nw.runScheduled(onReal(6, 16))).skipped, 'off');
  assert.strictEqual(briefCalls, 0);
  settings.news_wire = '1';

  // the poll is gone: tick on a mid-day instant never briefs; breaking still sends at any hour
  assert.strictEqual(typeof nw.tick, 'function');
  briefCalls = 0; sent.length = 0;
  const raw = JSON.stringify({ breaking: true, key: 'dc-event', headline: 'Big thing in DC', detail: 'confirmed', source: 'AP', severity: 'major', dmv: true });
  for (const h of [3, 14]) {
    delete settings.breaking_seen;
    const b = await nw.breakingWatch({ search: async () => raw, now: Date.now() + h * 1e9 });
    assert.ok(b.sent, `breaking sends at any hour (${h})`);
  }
  assert.ok(sent.some((t) => /BREAKING/.test(t)));
  await new Promise((r2) => setTimeout(r2, 200));

  // NEWS_TIMES: his own message only
  assert.match(await nw.setTimesTag('6:15, 21:00', ''), /only on his own message/);
  assert.match(await nw.setTimesTag('6:15, 21:00', '[SENT ON YOUR OWN — a note'), /only on his own message/);
  assert.strictEqual(settings.news_brief_times, undefined);
  assert.match(await nw.setTimesTag('', ''), /breaking news any hour/); // reading needs no message from him
  assert.match(await nw.setTimesTag('7:00, 21:30', 'move the news to 7 and 9:30pm'), /07:00, 21:30/);
  assert.strictEqual(settings.news_brief_times, '07:00,21:30');
  assert.match(await nw.setTimesTag('nonsense', 'x'), /couldn't read/);
  assert.strictEqual(settings.news_brief_times, '07:00,21:30', 'bad input changes nothing');
  assert.match(await nw.setTimesTag('', 'when is the news'), /07:00, 21:30/);

  // changing times never fires a brief by itself: a new time already passed today starts tomorrow
  settings.news_slots_done = JSON.stringify({ date: nw.etParts().date, done: [] });
  const nowMin = nw.etParts().min;
  const past = `${String(Math.floor(Math.max(nowMin - 1, 0) / 60)).padStart(2, '0')}:${String(Math.max(nowMin - 1, 0) % 60).padStart(2, '0')}`;
  const msg = await nw.setTimesTag(past, 'set the news to then');
  assert.ok(JSON.parse(settings.news_slots_done).done.includes(past), msg);

  // a breaking brief already running: the slot is given back, not lost, and not counted as a failure
  settings.news_slots_done = '{}'; claimed.clear(); delete settings.news_brief_times; sent.length = 0;
  settings.morning_brief_date = real;
  const hold = (async () => { await nw.refreshNewsBrief({ force: true, trigger: 'poll', breaking: 'x' }); })();
  r = await nw.runScheduled(onReal(6, 16));
  await hold;
  assert.ok(r.retry && r.skipped === 'busy', JSON.stringify(r));
  assert.deepStrictEqual(JSON.parse(settings.news_slots_done).done, []);
  r = await nw.runScheduled(onReal(6, 21));
  assert.strictEqual(r.slot, '06:15');

  // The replay: "what time are the news briefs?" — A.R.A.'s context carries the times and breaking-any-hour
  delete settings.news_brief_times;
  const blk = await require('../personaRuntime').newsBlock();
  assert.match(blk, /6:15 AM and 8:00 PM ET/);
  assert.match(blk, /breaking news comes any hour/);

  console.error = ce;
  console.log('news slots: ok');
  process.exit(0);
})().catch((e) => { console.error = ce; console.error(e); process.exit(1); });
