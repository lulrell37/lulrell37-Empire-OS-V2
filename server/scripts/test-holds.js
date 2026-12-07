// node server/scripts/test-holds.js — condition holds (owner, 2026-12-07).
process.env.DATABASE_URL = process.env.DATABASE_URL || 'postgres://x:x@localhost/x';
const assert = require('assert');
const holds = require('../holds');
const away = require('../away');
const store = {}; let now = Date.UTC(2026, 11, 7, 14, 0);
const deps = { getSetting: async (k, f) => (k in store ? store[k] : f), setSetting: async (k, v) => { store[k] = v; }, now: () => now };
holds._setDeps(deps); away._setDeps(deps);
const HIS = 'I am not doing the multiplication drill until our lesson is finished';
(async () => {
  assert.strictEqual(await away.isAway('stephanie'), false);
  // refused without his words (bot-sent, empty, relay depth)
  for (const a of ['', '[SENT ON YOUR OWN — x]']) assert.ok(/refused/.test(await holds.tag('HOLD', 'stephanie | drill | lesson done', { asked: a, persona: 'stephanie' })));
  // needs a condition
  assert.ok(/say what he's waiting for/.test(await holds.tag('HOLD', 'stephanie | drill', { asked: HIS, persona: 'stephanie' })));
  // sets, and the drill/escalation gates see it
  let r = await holds.tag('HOLD', 'stephanie | the multiplication drill | our lesson is finished', { asked: HIS, persona: 'stephanie' });
  assert.ok(/✓ #1 stephanie/.test(r), r);
  assert.strictEqual(await away.isAway('stephanie'), true);
  assert.strictEqual(await away.keyAway('stephanie_quiz'), true);
  assert.strictEqual(await away.isAway('haven'), false, 'other personas unaffected');
  assert.strictEqual(await require('../araEscalate').escalate({ persona: 'stephanie', brief: 'x', plain: 'x', why: 'x', heading: 'x', failName: 'x', tellKey: 'x' }), false);
  // him talking does not end it (away's noteContact is separate)
  await away.noteContact('stephanie');
  assert.strictEqual(await away.isAway('stephanie'), true);
  // persona sees it; A.R.A. sees it as someone else's; haven sees nothing
  assert.ok(/A HOLD IS ON YOU/.test(await holds.block('stephanie')));
  assert.ok(/HOLDS ON OTHERS: stephanie/.test(await holds.block('ara')));
  assert.strictEqual(await holds.block('haven'), '');
  // a persona can't hold another one or the team
  assert.ok(/only A.R.A./.test(await holds.tag('HOLD', 'all | x | y', { asked: 'everyone hold', persona: 'haven' })));
  r = await holds.tag('HOLD', 'atlas | nudges | tomorrow', { asked: 'hold atlas', persona: 'haven' });
  assert.ok(/haven/.test(r) && !(await away.isAway('atlas')));
  // A.R.A. holds the team only on his "everyone"
  assert.ok(/refused/.test(await holds.tag('HOLD', 'all | x | later', { asked: 'hold the nudges', persona: 'ara' })));
  // quiz counters restart on release
  store.steph_quiz = JSON.stringify({ questions: [{ a: 3, b: 4, answer: 12 }], graded: null, reminders: 3, escalated: now, at: now });
  r = await holds.tag('HOLD_END', '1', { asked: 'ok lesson is done', persona: 'stephanie' });
  assert.ok(/ended #1/.test(r), r);
  const q = JSON.parse(store.steph_quiz); assert.strictEqual(q.reminders, 0); assert.ok(!q.escalated);
  assert.strictEqual(await away.isAway('stephanie'), false);
  // another persona can't end stephanie's
  await holds.tag('HOLD', 'stephanie | drill | lesson', { asked: HIS, persona: 'stephanie' });
  assert.ok(/no hold of yours/.test(await holds.tag('HOLD_END', 'stephanie', { asked: 'x', persona: 'haven' })));
  // a time condition expires by itself; a free condition lapses after 24 h
  await holds.tag('HOLD_END', 'stephanie', { asked: 'resume', persona: 'stephanie' });
  await holds.tag('HOLD', 'haven | check-ins | for 2 hours', { asked: 'hold check-ins for 2 hours', persona: 'haven' });
  assert.strictEqual(await away.isAway('haven'), true); now += 121 * 60e3; assert.strictEqual(await away.isAway('haven'), false);
  await holds.tag('HOLD', 'haven | check-ins | after I get off work', { asked: 'no check-ins after I get off work', persona: 'haven' });
  now += 23 * 3600e3; assert.strictEqual(await away.isAway('haven'), true); now += 2 * 3600e3; assert.strictEqual(await away.isAway('haven'), false);
  assert.ok(/none/.test(await holds.tag('HOLDS', '', {})));
  // wiring: tag, tools and block are in the persona prompts
  const src = require('fs').readFileSync(require('path').join(__dirname, '..', 'personaRuntime.js'), 'utf8');
  assert.ok(/holds'\)\.NAMES\.has\(name\)/.test(src) && /holds'\)\.block\(persona\)/.test(src) && (src.match(/HOLD_TOOLS/g) || []).length >= 2);
  console.log('holds: ok');
})().catch((e) => { console.error(e); process.exit(1); });
