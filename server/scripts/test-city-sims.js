// node server/scripts/test-city-sims.js — Create-A-Empire SIM in the game's save (server/cityGame.js mergeSims): a save from
// another device never loses a sim, a deleted sim stays deleted, the newest edit wins, other keys of the save are untouched;
// and the game's own copy of the rule (scratch/office-look3/src/simSpec.js) chooses the same sim every time.
const assert = require('assert');
const path = require('path');
const g = require('../cityGame');

let row = null;
g._setDeps({
  query: async (sql, p) => (row && p[0] === 'city_state' && p[1] === 'main' ? { rows: [{ data: row, updated_at: 5 }] } : { rows: [] }),
  upsert: async (t, id, data) => { row = JSON.parse(JSON.stringify(data)); },
});
const sim = (id, edited, extra = {}) => ({ id, name: 'S ' + id, base: 'ara', face: 'ara', hair: 'ara', body: {}, colors: {}, clothes: {}, layers: [], created: 1, edited, ...extra });

(async () => {
  // device A saves two sims
  await g.putState({ savedAt: 1, sims: { 'sim-aaa': sim('sim-aaa', 100), 'sim-bbb': sim('sim-bbb', 100) }, contacts: { tarell: { 'npc:3': { id: 'npc:3', name: 'Tomás', met: { at: 5 } } } }, money: { pocket: 5, bank: 0, history: [{ t: 1, field: 'pocket', from: 0, to: 5, by: 'game' }] } });
  // device B, with an old save (no sims at all), saves: nothing is lost
  await g.putState({ savedAt: 2, chars: {} });
  let st = (await g.getState()).state;
  assert.deepStrictEqual(Object.keys(st.sims).sort(), ['sim-aaa', 'sim-bbb'], 'a save without sims keeps them');
  // B edits aaa (newer) and adds ccc; A's older copy of aaa then arrives: B's edit stays
  await g.putState({ sims: { 'sim-aaa': sim('sim-aaa', 200, { name: 'Kim' }), 'sim-ccc': sim('sim-ccc', 150) } });
  await g.putState({ sims: { 'sim-aaa': sim('sim-aaa', 100) } });
  st = (await g.getState()).state;
  assert.strictEqual(st.sims['sim-aaa'].name, 'Kim', 'the newest edit wins over an older save');
  assert(st.sims['sim-ccc'] && st.sims['sim-bbb'], 'sims from both devices are kept');
  // a delete is a tombstone: an older copy can't bring it back, a tie goes to the delete
  await g.putState({ sims: { 'sim-bbb': { id: 'sim-bbb', deleted: true, edited: 300 } } });
  await g.putState({ sims: { 'sim-bbb': sim('sim-bbb', 250) } });
  assert((await g.getState()).state.sims['sim-bbb'].deleted, 'an older copy does not undelete');
  await g.putState({ sims: { 'sim-ccc': { id: 'sim-ccc', deleted: true, edited: 150 } } });
  assert((await g.getState()).state.sims['sim-ccc'].deleted, 'a delete with the same time wins the tie');
  // edited again after the delete (he made it again on another device): it comes back
  await g.putState({ sims: { 'sim-bbb': sim('sim-bbb', 400, { name: 'Back' }) } });
  assert.strictEqual((await g.getState()).state.sims['sim-bbb'].name, 'Back');
  // junk is ignored: wrong id under a key, arrays, strings
  await g.putState({ sims: { 'sim-zzz': sim('sim-other', 999), 'sim-yyy': 'x', 'sim-xxx': [1] } });
  st = (await g.getState()).state;
  assert(!st.sims['sim-zzz'] && !st.sims['sim-yyy'] && !st.sims['sim-xxx'], 'malformed sims are dropped');
  assert(st.sims['sim-aaa'], 'and the real ones stay');
  // money and contacts are untouched by the sims merge
  assert(st.money && st.money.pocket === 5 && st.contacts.tarell['npc:3'], 'money and contacts still kept as before');
  // lots of sims: no limit
  const many = {}; for (let i = 0; i < 2000; i++) many['sim-n' + i] = sim('sim-n' + i, 10 + i);
  await g.putState({ sims: many });
  assert.strictEqual(Object.keys((await g.getState()).state.sims).length, 2000 + 3, 'two thousand sims all kept');

  // the game's copy of the rule picks the same sim (valid specs)
  const spec = await import(path.resolve(__dirname, '../../scratch/office-look3/src/simSpec.js'));
  const cases = [
    [{ 'sim-aaa': sim('sim-aaa', 1) }, { 'sim-aaa': sim('sim-aaa', 2, { name: 'Two' }) }],
    [{ 'sim-aaa': sim('sim-aaa', 5, { name: 'Five' }) }, { 'sim-aaa': sim('sim-aaa', 2) }],
    [{ 'sim-aaa': sim('sim-aaa', 5) }, { 'sim-aaa': { id: 'sim-aaa', deleted: true, edited: 5 } }],
    [{ 'sim-aaa': { id: 'sim-aaa', deleted: true, edited: 5 } }, { 'sim-aaa': sim('sim-aaa', 6, { name: 'Six' }) }],
    [{ 'sim-aaa': sim('sim-aaa', 1) }, { 'sim-bbb': sim('sim-bbb', 1) }],
    [null, { 'sim-aaa': sim('sim-aaa', 1) }],
  ];
  for (const [a, b] of cases) {
    const s = g.mergeSims(a, b), c = spec.mergeSims(a, b);
    assert.deepStrictEqual(Object.keys(s).sort(), Object.keys(c).sort());
    for (const id of Object.keys(s)) assert.deepStrictEqual([!!s[id].deleted, s[id].edited, s[id].name], [!!c[id].deleted, c[id].edited, c[id].name], 'server and game agree on ' + id);
  }
  // the game also cleans what it loads: numbers clamped, colours checked, names plain text
  const n = spec.normalizeSpec({ ...sim('sim-qqq', 1), name: '<b>Kim</b>', body: { height: 99, legs: 'x' }, colors: { skin: 'red', hair: '#A33A22' }, layers: [{ from: 'haven', mesh: 'clothes_x', fit: 9 }, { from: 'nobody', mesh: 'y' }] });
  assert.strictEqual(n.name, 'bKim/b');
  assert.strictEqual(n.body.height, spec.SLIDER.height[3], 'height clamped to the slider');
  assert(!('legs' in n.body) && !n.colors.skin && n.colors.hair === '#a33a22');
  assert.deepStrictEqual(n.layers, [{ from: 'haven', mesh: 'clothes_x', fit: spec.FIT_MAX }]);
  assert.strictEqual(spec.normalizeSpec({ id: '../etc', name: 'x' }), null, 'bad ids are refused');
  console.log('test-city-sims: all passed');
})().catch((e) => { console.error(e); process.exit(1); });
