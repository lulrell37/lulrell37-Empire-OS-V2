// node server/scripts/test-away.js — "I'm busy" pause for every persona.
const assert = require('assert');
const away = require('../away');
const store = {}; let now = Date.UTC(2026, 10, 29, 15, 0);
away._setDeps({ getSetting: async (k, f) => (k in store ? store[k] : f), setSetting: async (k, v) => { store[k] = v; }, now: () => now });
(async () => {
  assert.strictEqual(await away.isAway('stephanie'), false);
  // refused without his own words
  assert.ok(/refused/.test(await away.tag('AWAY', 'stephanie', { asked: '', persona: 'stephanie' })));
  assert.ok(/refused/.test(await away.tag('AWAY', 'all', { asked: '[SENT ON YOUR OWN — x]', persona: 'ara' })));
  // she pauses herself
  let r = await away.tag('AWAY', 'stephanie | in a meeting | 30 minutes', { asked: "I'm busy, can't do the drill", persona: 'stephanie' });
  assert.ok(/paused/.test(r), r);
  assert.strictEqual(await away.isAway('stephanie'), true);
  assert.strictEqual(await away.isAway('haven'), false);
  assert.strictEqual(await away.keyAway('stephanie_quiz'), true);
  assert.strictEqual(await away.keyAway('news_wire'), false);
  now += 31 * 60e3; // until passes
  assert.strictEqual(await away.isAway('stephanie'), false);
  // another persona can't pause the team or someone else
  assert.ok(/only A.R.A./.test(await away.tag('AWAY', 'all', { asked: 'tell everyone', persona: 'haven' })));
  r = await away.tag('AWAY', 'atlas', { asked: 'pause atlas', persona: 'haven' });
  assert.ok(/haven/.test(r) && !(await away.isAway('atlas')));
  await away.tag('BACK', 'haven', { asked: "i'm back", persona: 'haven' });
  // A.R.A. pauses everyone; trading/sentinel never paused
  r = await away.tag('AWAY', 'all | busy today', { asked: 'tell everyone I am busy', persona: 'ara' });
  assert.ok(/everyone/.test(r));
  for (const id of ['talon', 'haven', 'selene']) assert.strictEqual(await away.isAway(id), true);
  assert.strictEqual(await away.keyAway('sentinel'), false);
  assert.strictEqual(await away.keyAway('trading'), false);
  assert.ok(/EVERYONE/.test(await away.status()));
  assert.ok(/HE TOLD YOU/.test(await away.awayBlock('haven')));
  await away.tag('BACK', 'all', { asked: "I'm back", persona: 'ara' });
  assert.strictEqual(await away.isAway('talon'), false);
  // his message to one persona ends only its pause
  await away.tag('AWAY', 'stephanie', { asked: 'busy', persona: 'stephanie' });
  assert.strictEqual(await away.noteContact('stephanie'), true);
  assert.strictEqual(await away.isAway('stephanie'), false);
  assert.strictEqual(away.who('Stephanie')[0], 'stephanie');
  console.log('away ok');
})().catch((e) => { console.error(e); process.exit(1); });
