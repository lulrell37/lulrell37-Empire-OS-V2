// node server/scripts/test-city-contacts-rel-talk.js — Empire City bug fixes (worker #444, finished by #466):
// relationships are joined, never wiped (server cityGame.mergeRel + the game's life.js mirror), looking at someone never
// makes or changes an entry (social.js), the People list only changes family on his button, and the person he talks to
// stays in front of him until the talk ends (talkhold.js). Residents carry a gender so they go in Contacts.
const assert = require('assert');
const path = require('path');
const fs = require('fs');
const { pathToFileURL } = require('url');
const g = require('../cityGame');
const SRC = path.join(__dirname, '..', '..', 'scratch', 'office-look3', 'src');
const imp = (f) => import(pathToFileURL(path.join(SRC, f)).href);

let row = null;
g._setDeps({
  query: async (sql, p) => (row && p[0] === 'city_state' && p[1] === 'main' ? { rows: [{ data: row, updated_at: 5 }] } : { rows: [] }),
  upsert: async (t, id, data) => { row = JSON.parse(JSON.stringify(data)); },
});
const rel = (o) => ({ friend: 0, romance: 0, family: false, last: 0, count: 0, notes: [], ...o });

(async () => {
  const life = await imp('life.js');
  const social = await imp('social.js');
  const th = await imp('talkhold.js');

  // ---- mergeRel: server and game agree on every case
  const cases = [
    [{ 'tarell:a': rel({ friend: 40, romance: 30, last: 100 }) }, {}],                                     // fresh copy with nobody
    [{}, { 'tarell:a': rel({ friend: 40, last: 100 }) }],
    [{ 'tarell:a': rel({ friend: 40, last: 100 }) }, { 'tarell:a': rel({ friend: 50, last: 200 }) }],      // newer wins
    [{ 'tarell:a': rel({ friend: 50, last: 200 }) }, { 'tarell:a': rel({ friend: 40, last: 100 }) }],      // older incoming loses
    [{ 'tarell:a': rel({ friend: 40, romance: 60, last: 100 }) }, { 'tarell:a': rel({ t: 0 }) }],          // a just-looked-at blank never beats a real one
    [{ 'tarell:a': rel({ friend: 40, last: 100 }) }, { 'tarell:a': rel({ friend: 40, family: true, last: 100, t: 300 }) }], // family marked later wins
    [{ 'tarell:a': rel({ last: 1 }), 'tarell:b': rel({ last: 2 }) }, { 'tarell:c': rel({ last: 3 }) }],    // nobody dropped
    [{ 'tarell:a': 'junk', 'tarell:b': rel({ last: 2 }) }, { 'tarell:a': rel({ last: 1 }) }],               // garbage replaced by a real entry
    [null, ['x']], ['str', undefined],
  ];
  for (const [a, b] of cases) {
    const s = g.mergeRel(a, b), c = life.mergeRel(a, b);
    assert.deepStrictEqual(c, s, 'game and server mergeRel agree: ' + JSON.stringify([a, b]));
  }
  assert.strictEqual(g.mergeRel(...cases[0])['tarell:a'].romance, 30, 'a save with no relationships keeps the stored ones');
  assert.strictEqual(g.mergeRel(...cases[2])['tarell:a'].friend, 50);
  assert.strictEqual(g.mergeRel(...cases[3])['tarell:a'].friend, 50);
  assert.strictEqual(g.mergeRel(...cases[4])['tarell:a'].romance, 60);
  assert.strictEqual(g.mergeRel(...cases[5])['tarell:a'].family, true);
  assert.deepStrictEqual(Object.keys(g.mergeRel(...cases[6])).sort(), ['tarell:a', 'tarell:b', 'tarell:c']);
  assert.deepStrictEqual(g.mergeRel(null, ['x']), {});

  // ---- the server's save: a save carrying fewer relationships never erases the others
  row = null;
  await g.putState({ savedAt: 1, rel: { 'tarell:npc:1': rel({ friend: 30, romance: 40, last: 10, name: 'Kim' }), 'tarell:npc:2': rel({ friend: 10, last: 11 }) } });
  const warn = console.warn; let warned = ''; console.warn = (m) => { warned += m; };
  await g.putState({ savedAt: 2, rel: { 'tarell:npc:2': rel({ friend: 12, last: 20 }) } });
  await g.putState({ savedAt: 3 });                       // a save with no rel at all
  console.warn = warn;
  const st = (await g.getState()).state;
  assert.strictEqual(st.rel['tarell:npc:1'].romance, 40, 'romance he built is kept');
  assert.strictEqual(st.rel['tarell:npc:2'].friend, 12, 'the newer change is kept');
  assert(/kept all 2/.test(warned), 'a short save is logged: ' + warned);

  // ---- the game side: Life.load / save join the server's copy in
  global.localStorage = { _: {}, getItem(k) { return this._[k] || null; }, setItem(k, v) { this._[k] = v; } };
  const server = { state: { savedAt: 50, rel: { 'tarell:npc:1': rel({ friend: 30, romance: 40, last: 10 }) }, contacts: { tarell: { 'npc:1': { id: 'npc:1', name: 'Kim', gender: 'female' } } } } };
  const puts = [];
  const api = { linked: true, get: async () => JSON.parse(JSON.stringify(server)), put: async (p, b) => { puts.push(JSON.parse(JSON.stringify(b.state))); } };
  // a copy of the game that saved (newer) before it ever loaded, with nobody in it
  localStorage.setItem('empire-city-life', JSON.stringify({ savedAt: 99, rel: {}, player: 'tarell' }));
  const L = new life.Life(api, () => {});
  await L.load();
  assert.strictEqual(L.s.rel['tarell:npc:1'].romance, 40, 'a newer empty local copy still takes the server relationships');
  assert(L.contacts()['npc:1'], 'and the server contacts');
  // looking at Kim (bars, social choices) creates or changes nothing
  const before = JSON.stringify(L.s.rel);
  social.relBars(L, 'npc:9', 'Nobody'); social.socialOptions(L, { id: 'npc:9', name: 'Nobody' });
  social.relBars(L, 'npc:1', 'Kim'); social.socialOptions(L, { id: 'npc:1', name: 'Kim' });
  assert.strictEqual(JSON.stringify(L.s.rel), before, 'looking never makes or changes a relationship');
  assert.strictEqual(L.peekRel('npc:9'), null);
  // a real interaction stamps it
  L.mood = () => ({ score: 0, feel: '' }); L.fill = () => {};
  social.doSocial(L, { id: 'npc:1', name: 'Kim' }, 'chat');
  assert(L.s.rel['tarell:npc:1'].t > 1000, 'an interaction stamps t');
  // family keeps romance (hidden, not wiped) and unmarking brings it back
  L.setFamily('npc:1', true);
  assert.strictEqual(L.s.rel['tarell:npc:1'].family, true);
  assert.strictEqual(L.s.rel['tarell:npc:1'].romance, 40, 'marking family keeps romance');
  L.setFamily('npc:1', false);
  assert.strictEqual(L.s.rel['tarell:npc:1'].romance, 40);
  await new Promise((r) => setTimeout(r, 20));
  assert(puts.length && puts.every((p) => p.rel && p.rel['tarell:npc:1']), 'every save carries the relationship');

  // ---- the People list: a tap alone changes nothing
  const ui = fs.readFileSync(path.join(SRC, 'lifeui.js'), 'utf8');
  const people = ui.slice(ui.indexOf('  app_people('), ui.indexOf('  // Browser: real internet.'));
  assert(people.includes('setFamily'), 'family goes through setFamily');
  assert(!/romance\s*=\s*0/.test(people), 'the People list never zeroes romance');
  assert(!/L\.rel\(/.test(people), 'the People list never creates entries');
  assert(/data-fam/.test(people) && /e\.target\.closest\('button'\)/.test(people), 'family changes only on its own button');

  // ---- residents carry a gender (they go in Contacts; cityTexts refuses a person with none)
  const rigged = fs.readFileSync(path.join(SRC, 'rigged.js'), 'utf8');
  const def = rigged.match(/const RES_DEF=\{([^\n]*)\};/)[1];
  for (const id of ['muse1', 'resident1', 'resident2', 'resident3', 'resident4']) assert(new RegExp(id + ":\\{[^}]*gender:'(female|male)'").test(def), id + ' has a gender');
  assert(/gender:RES_DEF\[id\]\.gender/.test(rigged), 'the gender reaches the resident');
  const main = fs.readFileSync(path.join(SRC, 'main.js'), 'utf8');
  assert(/ACTOR_GENDER\[a\.id\]\|\|a\.gender/.test(main), 'meetActor uses the resident gender');

  // ---- talk hold: stays in front of him while the talk is on, released after it ends; one at a time
  const hold = new th.TalkHold();
  const n = { x: 0, z: 0, yaw: 0, path: [[5, 5]], talking: 0 };
  hold.begin(n, th.crowdKeeper(n));
  hold.tick({ x: 0, z: 3 }, true, 0.1);
  assert.strictEqual(n.path, null, 'walk stopped');
  assert(n.talking >= 1, 'held');
  assert(Math.abs(n.yaw - 0) < 1e-9, 'faces him (he is straight ahead on +z)');
  for (let i = 0; i < 100; i++) hold.tick({ x: 3, z: 0 }, true, 0.1);   // ten seconds of talk
  assert(hold.active && n.talking >= 1, 'still held after 10 s of talk (the old 14 s timer is gone)');
  assert(Math.abs(n.yaw - Math.PI / 2) < 1e-9, 'turns to follow him');
  hold.tick(null, false, 0.3); assert(hold.active, 'a short gap does not end it');
  hold.tick(null, false, 0.3); assert(!hold.active, 'the talk ending releases them');
  assert(n.talking <= 1.5, 'released back to their walk');
  // a second person replaces the first and only the named target is ended
  const a = { x: 0, z: 0, state: 'walk', path: [[1, 1]], wait: 0, act: 'x' }, b = { x: 1, z: 1, path: [[2, 2]], talking: 0 };
  hold.begin(a, th.personaKeeper(a)); hold.tick({ x: 0, z: 2 }, true, 0);
  assert.strictEqual(a.state, 'idle'); assert.strictEqual(a.path, null);
  hold.begin(b, th.crowdKeeper(b));
  assert.strictEqual(hold.target, b);
  assert.strictEqual(hold.end(a), false, 'ending someone else leaves the current hold');
  assert.strictEqual(hold.end(b), true);
  // someone he is dragging around is left alone; a keeper that throws ends the hold instead of freezing the game
  const held = { x: 0, z: 0, state: 'held', path: null };
  hold.begin(held, th.personaKeeper(held)); hold.tick({ x: 1, z: 1 }, true, 0);
  assert.strictEqual(held.state, 'held');
  hold.begin({}, { keep() { throw new Error('boom'); }, release() {} });
  const w2 = console.warn; console.warn = () => {}; hold.tick({ x: 0, z: 0 }, true, 0); console.warn = w2;
  assert(!hold.active, 'a failing keeper ends the hold');

  console.log('test-city-contacts-rel-talk: ok');
})().catch((e) => { console.error(e); process.exit(1); });
