// node server/scripts/test-haven-meals.js — H.A.V.E.N.'s food log (calories / macros).
const assert = require('assert');
const store = {};
const ss = require('../syncStore');
ss.getSetting = async (k, d) => (k in store ? store[k] : d);
ss.setSetting = async (k, v) => { store[k] = v; };
ss.syncedRows = async () => [{}];
const hc = require('../havenCheckup');
const sent = [];
hc._setDeps({ send: async (t) => { sent.push(t); }, hud: async () => ({}), weather: async () => { throw new Error('x'); }, air: async () => { throw new Error('x'); } });
const NOW = new Date('2026-12-07T15:00:00Z'); // Mon 10 AM ET
const own = { asked: 'two eggs, toast and a coffee', now: NOW };

(async () => {
  // parse
  const p = hc.parseMealItems('breakfast | two eggs = 140/12/1/10; toast = 80 cal/3/14/1; coffee = 5/0/1/0');
  assert.strictEqual(p.label, 'breakfast'); assert.strictEqual(p.items.length, 3); assert.strictEqual(p.items[1].cal, 80);
  assert.deepStrictEqual(hc.totalOf([{ items: p.items }]), { cal: 225, p: 15, c: 16, f: 11 });
  assert.strictEqual(hc.parseMealItems('banana = 100/1/27').items.length, 0, 'three numbers is not an item');
  assert.strictEqual(hc.parseMealItems('x = 99999/1/1/1').bad.length, 1, 'absurd item refused');
  assert.strictEqual(hc.parseMealItems('x = -5/1/1/1').items.length, 0);

  // log + computed total
  const r = await hc.tag('MEAL_LOG', 'breakfast | two eggs = 140/12/1/10; toast = 80/3/14/1; coffee = 5/0/1/0', own);
  assert(/logged #1/.test(r) && /225 cal/.test(r) && /15 g protein/.test(r) && /estimates/.test(r), r);
  const r2 = await hc.tag('MEAL_LOG', 'lunch | chipotle chicken bowl = 740/52/70/28', { asked: 'chipotle bowl', now: NOW });
  assert(/#2/.test(r2) && /965 cal/.test(r2) && /67 g protein/.test(r2), r2);
  // partly bad input: good items logged, bad named
  const r3 = await hc.tag('MEAL_LOG', 'snack | apple = 95/0/25/0; mystery', { asked: 'apple', now: NOW });
  assert(/apple/.test(r3) && /NOT logged/.test(r3) && /mystery/.test(r3));
  // nothing valid
  assert(/nothing recorded/.test(await hc.tag('MEAL_LOG', 'lunch | pizza', { asked: 'pizza', now: NOW })));
  // only his own words
  assert(/only from his own/.test(await hc.tag('MEAL_LOG', 'a = 1/1/1/1', { asked: '', now: NOW })));
  assert(/only from his own/.test(await hc.tag('MEAL_LOG', 'a = 1/1/1/1', { asked: '[SENT ON YOUR OWN — x]', now: NOW })));
  assert(/only on his own/.test(await hc.tag('MEAL_UNDO', 'last', { asked: '', now: NOW })));
  assert(/only on his own/.test(await hc.tag('MEAL_TARGET', 'calories=2000', { asked: '' })));
  // yesterday, future day refused
  assert(/2026-12-06/.test(await hc.tag('MEAL_LOG', 'dinner | day=yesterday | steak = 600/50/0/40', { asked: 'steak last night', now: NOW })));
  assert(/couldn't read day/.test(await hc.tag('MEAL_LOG', 'day=2027-01-01 | a = 1/1/1/1', { asked: 'x', now: NOW })));
  assert(/couldn't read day/.test(await hc.tag('MEAL_LOG', 'day=someday | a = 1/1/1/1', { asked: 'x', now: NOW })));
  const stored = JSON.parse(store.haven_meals);
  assert.strictEqual(stored['2026-12-07'].length, 3); assert.strictEqual(stored['2026-12-06'].length, 1);
  // ET day, not UTC: 11 PM ET Dec 7 = Dec 8 04:00Z still logs to Dec 7
  await hc.tag('MEAL_LOG', 'snack | chips = 150/2/15/10', { asked: 'chips', now: new Date('2026-12-08T04:00:00Z') });
  assert.strictEqual(JSON.parse(store.haven_meals)['2026-12-07'].length, 4);

  // read
  const m = await hc.tag('MEALS', '', { now: NOW });
  assert(/#1 breakfast: two eggs/.test(m) && /Total \(computed\)/.test(m) && /1,?\d{3} cal|\d{4} cal/.test(m), m);
  assert(/2026-12-06: 600 cal/.test(await hc.tag('MEALS', 'week', { now: NOW })));
  assert(/steak/.test(await hc.tag('MEALS', 'yesterday', { now: NOW })));
  assert(/nothing logged/.test(await hc.tag('MEALS', '2026-11-01', { now: NOW })));
  assert(/couldn't read/.test(await hc.tag('MEALS', 'purple', { now: NOW })));

  // undo
  assert(/removed #4/.test(await hc.tag('MEAL_UNDO', 'last', { asked: 'remove the chips', now: NOW })));
  assert(/removed #2/.test(await hc.tag('MEAL_UNDO', '2', { asked: 'x', now: NOW })));
  assert(/no meal #9/.test(await hc.tag('MEAL_UNDO', '9', { asked: 'x', now: NOW })));
  assert(/nothing logged on 2026-12-01/.test(await hc.tag('MEAL_UNDO', 'last | day=2026-12-01', { asked: 'x', now: NOW })));

  // targets
  assert(/calories=2400/.test(await hc.tag('MEAL_TARGET', 'calories=2400; protein=160', { asked: 'set 2400' })));
  const tgt = JSON.parse(store.haven_targets);
  assert.strictEqual(tgt.calories, 2400); assert.strictEqual(tgt.protein_g, 160);
  assert(/nothing changed/.test(await hc.tag('MEAL_TARGET', 'calories=abc', { asked: 'x' })));
  assert(/left/.test(await hc.tag('MEALS', '', { now: NOW })), 'calorie target shows what is left');
  assert(/protein 1[0-9]\/160/.test(await hc.tag('MEALS', '', { now: NOW })) || /protein \d+\/160/.test(await hc.tag('MEALS', '', { now: NOW })));

  // existing check-in data untouched: meals and check-ins are separate stores
  await hc.tag('CHECKUP_LOG', 'sleep=7', { asked: 'x', now: NOW });
  assert.deepStrictEqual(JSON.parse(store.haven_checkups)['2026-12-07'], { sleep: 7 });
  assert(!('haven_meals' in JSON.parse(store.haven_checkups)));

  // prompt block: tag, today's computed total, no guilt, checkup block still has its rules
  const blk = await hc.checkupBlock('', NOW);
  assert(/\[MEAL_LOG:/.test(blk) && /Eaten so far today/.test(blk) && /no guilt/i.test(blk) && /NEVER ask about mood/.test(blk) && /\[CHECKUP_LOG:/.test(blk));
  assert(/never what he plans to/.test(blk));
  // 2026-12-10: "the amount of calories or protein I need" must be answered from the record, first sentence
  assert(/YOUR TARGETS FOR HIM/.test(blk) && /protein 160 g/.test(blk) && /2400 calories/.test(blk) && /FIRST sentence/.test(blk));
  assert(/Never invent his weight/.test(blk) && /whole-grain bread, not white/.test(blk));
  { const saved = store.haven_targets; delete store.haven_targets;
    const b2 = await hc.checkupBlock('', NOW);
    assert(/protein 150 g/.test(b2) && /NO calorie target is saved/.test(b2) && /ask what number/.test(b2), 'no calorie target: says so, never invents one');
    store.haven_targets = saved; }

  // evening check carries the food total (no meals => unchanged text)
  store.haven_checkup_state = '{}'; sent.length = 0;
  await hc.tick({ now: new Date('2026-12-08T01:30:00Z'), force: true }); // Mon 8:30 PM ET: morning window passed, evening due
  const ev = sent.find((t) => /Evening check/.test(t));
  assert(ev && /From what you told me you ate today/.test(ev) && /protein/.test(ev) && !/mood|stress/i.test(ev), String(ev));
  store.haven_meals = '{}'; store.haven_checkup_state = '{}'; sent.length = 0;
  await hc.tick({ now: new Date('2026-12-08T01:30:00Z'), force: true });
  assert(!/ate today/.test(sent.join('')), 'no meals: no food line');

  // Sunday summary: food line only when logged; old call shape still works
  assert(/Food \(estimates/.test(hc.weeklySummary({ '2026-12-05': { sleep: 7 } }, NOW, { '2026-12-06': [{ id: 1, items: [{ name: 'a', cal: 2000, p: 100, c: 1, f: 1 }] }] })));
  assert(!/Food/.test(hc.weeklySummary({ '2026-12-05': { sleep: 7 } }, NOW)));
  assert(/no check-ins were logged/.test(hc.weeklySummary({}, NOW, { '2026-12-06': [{ id: 1, items: [{ name: 'a', cal: 2000, p: 100, c: 1, f: 1 }] }] })));
  assert(/nothing was logged/.test(hc.weeklySummary({}, NOW)));

  // wiring: H.A.V.E.N. logs; A.R.A. may only read; nobody else
  assert(hc.CHECKUP_TAGS.has('MEAL_LOG') && hc.ARA_CAN.has('MEALS') && !hc.ARA_CAN.has('MEAL_LOG') && !hc.ARA_CAN.has('MEAL_UNDO') && !hc.ARA_CAN.has('MEAL_TARGET'));
  const rt = require('fs').readFileSync(require('path').join(__dirname, '../personaRuntime.js'), 'utf8');
  assert(rt.includes("persona === 'haven' ||") && rt.includes('ARA_CAN.has(name)'));
  assert(hc.CHECKUP_TOOLS.includes('MEAL_LOG'));
  // a persona that isn't H.A.V.E.N. / A.R.A. (e.g. teaching words) never reaches the handler: gate is persona-based, not text-based
  console.log('test-haven-meals: all passed');
})().catch((e) => { console.error(e); process.exit(1); });
