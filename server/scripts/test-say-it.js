// "If I say something it should actually work instead of having to go back to code" (owner, 2026-12-23): standing orders
// (server/autos.js), settings and desk notes (server/knobs.js). No network, no database.
const assert = require('assert'), fs = require('fs'), path = require('path');
const K = require('../knobs'), A = require('../autos'), store = {};
const db = { getSetting: async (k, f) => (k in store ? store[k] : f), setSetting: async (k, v) => { store[k] = String(v); } };
const sync = require('../syncStore'); sync.getSetting = db.getSetting; sync.setSetting = db.setSetting;
K._setDeps(db);
const ME = 'change it please';
// 2026-12-23 is a Wednesday; ET is UTC-5
const at = (d, hm) => Date.parse(`${d}T${hm}:00-05:00`);
let now = at('2026-12-23', '10:00'), ran = [], told = [], away = false, answer = true, wants = true, ctx = '';
A._setDeps({ ...db, now: () => now, isAway: async () => away, tell: async (k, t) => { told.push(t); }, wants: async (_, c) => { ctx = c; return wants; },
  run: async (p, t) => { ran.push([p, t, A.blocked('TRADE_ENTER'), A.hisOrder(t)]); if (answer instanceof Error) throw answer; return answer; } });
const autos = () => JSON.parse(store.autos || '{"list":[]}').list;
(async () => {
  // ---- settings
  const set = (a, asked = ME) => K.tag('SETTING', a, { asked });
  assert.strictEqual(K.get('times_jarvis_nightly'), '21:00');
  assert.match(await set('jarvis nightly report time | 10 PM'), /✓.*10:00 PM ET \(it was 9:00 PM ET\)/); assert.strictEqual(K.get('times_jarvis_nightly'), '22:00');
  assert.ok(K.isTime('times_jarvis_nightly', at('2026-12-23', '22:00')) && !K.isTime('times_jarvis_nightly', at('2026-12-23', '21:00')));
  assert.match(await set('jarvis nightly report time | 10'), /NOTHING changed/, '10 could be morning or night');
  assert.match(await set('day nudges | 9am and 5:30 pm'), /✓.*9:00 AM, 5:30 PM/);
  assert.match(await set('morning brief time | 9 PM'), /can be from/); assert.match(await set('morning brief time | 7:15am'), /✓/);
  assert.match(await set('voice speed | 1.2'), /✓.*1\.2 \(it was 1\)/); assert.match(await set('voice speed | 9'), /outside that, so NOTHING changed/);
  assert.match(await set('minutes between multiplication sets | every 2 hours'), /✓.*120 minutes/); assert.match(await set('the hour multiplication sets end | 7am'), /can't|can be/);
  await set('voice speed | default'); assert.match(await set('voice speed | a little faster'), /✓.*1\.08/); assert.match(await set('voice speed | slower'), /✓/); assert.ok(K.get('voice_speed') < 1); assert.match(await set('minutes between breaking-news checks | faster'), /couldn't read/); assert.match(await set('minutes between breaking-news checks | more often'), /✓.*24 minutes/); await set('minutes between breaking-news checks | default'); await set('voice speed | 1.2');
  assert.match(await set('weather place | Atlanta, GA'), /✓.*Atlanta, GA/); assert.match(await set('weather place | default'), /✓.*Waldorf/);
  assert.match(await set('scout | 3'), /could be/); assert.match(await set('gold max loss | 400'), /nothing is called/); assert.strictEqual(store.gold_max_loss, undefined);
  for (const not of ['', '[SENT ON YOUR OWN, 3 PM ET — not a reply to him] x']) assert.match(await set('voice speed | 1.5', not), /only his own message/);
  assert.strictEqual(K.get('voice_speed'), 1.2); assert.match(K.changedLine(), /10:00 PM/);
  assert.match(await K.tag('SETTINGS', 'scout emails'), /emails a day: 20/);
  assert.match(await set('morning brief parts | weather, my calendar and money'), /✓/); assert.strictEqual(K.get('brief_parts'), 'weather,calendar,money'); assert.match(await set('morning brief parts | add news'), /✓/); assert.match(await set('morning brief parts | without weather'), /✓/); assert.strictEqual(K.get('brief_parts'), 'calendar,money,news');
  assert.match(await set('morning brief parts | horoscope'), /no part called/); assert.match(await set('morning brief parts | default'), /✓/); assert.ok(!K.get('brief_parts').includes('money'));
  assert.match(await K.tag('DESK_NOTE', 'morning brief | shorter', { asked: ME }), /NOT changed yet/); await K.tag('DESK_NOTE', 'morning brief | clear', { asked: ME });
  for (const k of Object.keys(K.KNOBS)) assert.deepStrictEqual(K.find(K.KNOBS[k].name.replace(/^the /, '')), [k], `the name personas are given finds it: ${k}`);
  store.voice_speed = 'junk'; await K.load(); assert.strictEqual(K.get('voice_speed'), 1, 'a broken stored value falls back');
  assert.match(await set('news brief times | 7am, 9pm'), /W\.I\.R\.E\./); assert.strictEqual(store.news_brief_times, '07:00,21:00', 'its own module changed it');
  store.exec_team = JSON.stringify({ time: 600 }); assert.match(await K.tag('SETTINGS', 'executive meeting time'), /10:00 AM ET/);
  assert.match(await set('book report time | 8pm'), /✓/); assert.strictEqual(store.book_report_time, '20:00');
  // the drill obeys its hours and gap
  const Q = require('../stephanieQuiz'); assert.ok(Q.dueNow(new Date(at('2026-12-23', '10:00'))) && !Q.dueNow(new Date(at('2026-12-23', '10:30'))), 'every 2 hours from 8');
  await set('minutes between multiplication sets | default'); assert.ok(Q.dueNow(new Date(at('2026-12-23', '10:30'))) && !Q.dueNow(new Date(at('2026-12-23', '07:30'))) && !Q.dueNow(new Date(at('2026-12-23', '22:00'))));

  // ---- how a desk writes
  assert.match(await K.tag('DESK_NOTE', 'news briefs | only markets and Maryland', { asked: ME }), /✓/);
  assert.match(K.deskSystem('SYS', 'newsWire.js'), /only markets and Maryland/); assert.strictEqual(K.deskSystem('SYS', 'talonBrain.js'), 'SYS'); assert.strictEqual(K.deskSystem('SYS', 'bookReports.js'), 'SYS');
  const once = K.deskSystem('SYS', 'newsWire.js'); assert.strictEqual(K.deskSystem(once, 'newsWire.js'), once, 'never twice');
  assert.ok(!['talonBrain.js', 'talonQuick.js', 'moneyWatch.js', 'personaRuntime.js'].some((f) => K.BY_FILE[f]), 'no trade or money call carries a note');
  for (const f of Object.keys(K.BY_FILE)) assert.ok(fs.existsSync(path.join(__dirname, '..', f)), f);
  assert.match(await K.tag('DESK_NOTE', 'multiplication drill | shorter', { asked: ME }), /NOTHING was saved/);
  assert.match(await K.tag('DESK_NOTE', 'news briefs | clear', { asked: ME }), /back to how it was/); assert.strictEqual(K.deskSystem('SYS', 'newsWire.js'), 'SYS');

  // ---- when
  const w = (t) => { const r = A.parseWhen(t, now); return r.err ? `ERR ${r.err}` : A.whenText(r.when); };
  assert.strictEqual(w('every day 8am'), 'every day at 8:00 AM ET'); assert.strictEqual(w('weekdays 7:30am and 5 pm'), 'every weekday at 7:30 AM, 5:00 PM ET');
  assert.strictEqual(w('every Friday at 6pm'), 'every Friday at 6:00 PM ET'); assert.strictEqual(w('mon, thu 9am'), 'every Monday and Thursday at 9:00 AM ET'); assert.strictEqual(w('Saturdays and Tuesdays at noon'), 'every Tuesday and Saturday at 12:00 PM ET');
  assert.strictEqual(w('every 2 hours 9am-9pm'), 'every 2 hours, 9:00 AM to 9:00 PM ET'); assert.match(w('every 45 minutes'), /every 45 minutes, 8:00 AM to 10:00 PM/); assert.match(w('every 5 minutes'), /ERR/);
  assert.strictEqual(w('monthly on the 1st 9am'), 'day 1 of every month at 9:00 AM ET'); assert.match(w('the last day of every month 8pm'), /last day/);
  assert.match(w('once tomorrow 3pm'), /once, Thu, Dec 24.*3:00/); assert.match(w('dec 28 at noon'), /Dec 28/); assert.match(w('today 9am'), /ERR.*passed/);
  assert.strictEqual(w('when I say good night'), 'whenever he says "good night"'); for (const bad of ['when i say yes', 'every day', '8', 'every day at 8', 'sometimes 8am']) assert.match(w(bad), /ERR/, bad);

  // ---- standing orders
  const T = (n, a, o = {}) => A.tag(n, a, { asked: ME, persona: 'ara', ...o });
  assert.match(await T('AUTO_SET', 'Sales check | every Friday 6pm | tell me what sold this week'), /✓ saved, #1/);
  assert.match(await T('AUTO_SET', 'Orders | every 2 hours 9am-9pm | check the Etsy orders, only tell me if there is a new one | atlas'), /A\.T\.L\.A\.S\./);
  assert.match(await T('AUTO_SET', 'x | every day 8am | y', { asked: '' }), /only his own message/); wants = false; assert.match(await T('AUTO_SET', 'x | every day 8am | y', { convo: 'he: hi' }), /did not ask/); assert.match(ctx, /he: hi/); wants = true;
  assert.match(await T('AUTO_SET', 'x | every day | y'), /NOT saved/); assert.strictEqual(autos().length, 2);
  await A.tick(); assert.strictEqual(ran.length, 0, 'the 9 AM slot was before he set it');
  now = at('2026-12-23', '11:00'); await A.tick(); await A.tick(); now += 60000; await A.tick(); assert.strictEqual(ran.length, 1, 'once per slot'); assert.strictEqual(ran[0][0], 'atlas');
  assert.match(ran[0][1], /^\[SENT ON YOUR OWN — his standing order #2[^\]]*:\]\ncheck the Etsy orders/); assert.match(ran[0][2], /NOT run/); assert.strictEqual(ran[0][3], 'check the Etsy orders, only tell me if there is a new one', 'the gates read his order');
  assert.strictEqual(A.blocked('TRADE_ENTER'), '', 'nothing is held back in his own chats'); assert.strictEqual(require('../ownerWords').own(ran[0][1]), '');
  assert.ok(A.QUIET.test('NOTHING.') && !A.QUIET.test('Nothing new, but…'));
  ran = []; now = at('2026-12-25', '18:03'); await A.tick(); assert.strictEqual(ran.filter((x) => x[0] === 'ara').length, 1, 'Friday, a few minutes late'); ran = [];
  now = at('2027-01-01', '19:00'); await A.tick(); assert.strictEqual(ran.filter((x) => x[0] === 'ara').length, 0, 'an hour late has lapsed');
  // away, failing, one-time
  ran = []; away = true; now = at('2027-01-08', '18:00'); await A.tick(); assert.strictEqual(ran.length, 0); away = false;
  answer = new Error('boom'); now = at('2027-01-15', '18:00'); await T('AUTO_STOP', '2'); await A.tick(); assert.strictEqual(told.length, 0); now += 60000; await A.tick(); assert.strictEqual(ran.length, 2, 'tried once more'); assert.match(told[0], /didn't run \(boom\)/); now += 60000; await A.tick(); assert.strictEqual(ran.length, 2, 'then left'); answer = true;
  await T('AUTO_SET', 'Call | once tomorrow 3pm | remind me with the details of the client'); ran = []; now = at('2027-01-16', '15:00'); await A.tick(); await A.tick(); assert.strictEqual(ran.length, 1); assert.ok(!autos().some((a) => a.title === 'Call'), 'a one-time order is gone after it ran');
  // change
  assert.match(await T('AUTO_CHANGE', 'sales check | when=every Monday 9am'), /every Monday at 9:00 AM/); assert.match(await T('AUTO_CHANGE', '1 | when=whenever'), /NOTHING changed/); assert.match(await T('AUTO_STOP', '99'), /no number 99/);
  // his phrase
  assert.match(await T('AUTO_SET', 'Night | when I say good night or shut it down | turn the news briefs off and read me tomorrow'), /✓/);
  assert.match(await A.expand('ara', 'Good night, Ara.'), /By that I mean[^:]*: turn the news briefs off/); assert.match(await A.expand('ara', 'A.R.A. shut it down please'), /turn the news/);
  for (const t of ['I had a good night', 'Good night was a good movie', '[SENT ON YOUR OWN, x] good night']) assert.strictEqual(await A.expand('ara', t), t); assert.strictEqual(await A.expand('sage', 'good night'), 'good night');
  assert.match(await T('AUTO_SET', 'Other | when I say good night | x'), /already means/);
  store.switch_autos = 'off'; assert.strictEqual(await A.expand('ara', 'good night'), 'good night'); assert.match(await T('AUTOS', ''), /switched OFF/); store.switch_autos = 'on';
  assert.deepStrictEqual(require('../switches').match('standing orders'), ['autos']);
  // what they are told
  const b = await A.block('ara'); assert.match(b, /HE SAYS IT, IT HAPPENS/); assert.match(b, /Sales check/); assert.ok(!/Sales check/.test(await A.block('selene')));

  // ---- wired: every persona's turn runs the tags, and a standing order can't trade even through a hand-off
  const rt = require('../personaRuntime');
  const out = await rt.runInjections('[SETTING: idea cards | 2]\n[AUTOS]', 'haven', { asked: 'make it two idea cards a day', sink: { notes: [], warnings: [], confirms: [], media: [] } });
  assert.match(out, /idea cards a day: ✓|idea cards a day/); assert.match(out, /Sales check/);
  assert.match(await rt.runInjections('[AUTO_STOP: 1]', 'ara', { asked: 'what are my standing orders?' }), /question/); assert.ok(autos().some((a) => a.id === 1));
  let inside; A._setDeps({ ...db, now: () => now, isAway: async () => false, tell: async () => {}, wants: async () => true, run: async (p, t) => { inside = await rt.runInjections('[TRADE_ENTER: XAUUSD | buy]\n[AUTO_SET: a | every day 8am | b]', 'talon', { depth: 1, asked: t, chain: ['ara'] }); return true; } });
  await A.tag('AUTO_RUN', '1', { asked: 'run it now' }); await new Promise((r) => setTimeout(r, 50));
  assert.match(inside, /TRADE_ENTER: NOT run/); assert.match(inside, /AUTO_SET: NOT run/);
  // llm.js gives a desk's own call his note
  const L = fs.readFileSync(path.join(__dirname, '..', 'llm.js'), 'utf8'); assert.strictEqual((L.match(/= hisNotes\(system/g) || []).length, 3);
  // the app knows every tag
  const app = fs.readFileSync(path.join(__dirname, '../../src/services/sharedDesk.js'), 'utf8'), shared = require('../routes/shared').SHARED;
  for (const t of [...A.TAGS, ...K.TAGS]) { assert.ok(shared.has(t), t); assert.strictEqual(app.split(`${t}|`).length > 2, true, t); }
  console.log('say it and it works: all passed'); process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
