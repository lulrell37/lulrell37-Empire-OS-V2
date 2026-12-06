// node server/scripts/test-gap-tags-gates.js — weekly gap audit 2026-12-06 (tags and gates).
const assert = require('assert');
const store = {};
const fake = { getSetting: async (k, f) => (k in store ? store[k] : f), setSetting: async (k, v) => { store[k] = String(v); } };
const sw = require('../switches'); sw._setDeps(fake);
const away = require('../away'); let now = Date.UTC(2026, 11, 6, 15, 0);
away._setDeps({ ...fake, now: () => now });
(async () => {
  // Switch gate: his own words only (hand-offs, group frames, replies quoting bot text, pasted docs).
  for (const asked of ['[A HAND-OFF from A.R.A.] stop the stock picks', '[IN THE EMPIRE GROUP CHAT] stop the stock picks', 'x '.repeat(900) + ' stop the stock picks']) {
    assert.match(await sw.tag('SWITCH_OFF', 'stock picks', { asked, persona: 'ara' }), /refused/, asked.slice(0, 30));
  }
  assert.notStrictEqual(store.switch_stock_desk, 'off');
  // quoted bot text in a reply doesn't count as "all"; his own words do
  const quoted = '[HE IS REPLYING TO YOUR MESSAGE from 3:00 PM ET: "turn everything off". Treat his words as the message, not whatever came in after it.] stop the quiz';
  assert.match(await sw.tag('SWITCH_OFF', 'everything', { asked: quoted, persona: 'ara' }), /refused/);
  // a tie is a question, not a yes to each
  const tie = await sw.tag('SWITCH_OFF', 'haven', { asked: 'stop haven', persona: 'ara' });
  assert.match(tie, /changed NOTHING/, tie);
  assert.notStrictEqual(store.switch_haven_checkup, 'off'); assert.notStrictEqual(store.switch_haven_health, 'off');
  // normal single-switch and "all of them" still work
  assert.match(await sw.tag('SWITCH_OFF', 'stock picks', { asked: 'stop the stock picks', persona: 'ara' }), /✓ OFF/);
  assert.match(await sw.tag('SWITCH_OFF', 'haven', { asked: 'turn off all of haven\'s desks, everything', persona: 'ara' }), /✓ OFF/);
  assert.match(await sw.tag('SWITCH_ON', 'stock picks', { asked: 'turn the stock picks back on', persona: 'jarvis' }), /✓ ON/);
  // BACK for one persona never claims back while everyone is paused
  await away.tag('AWAY', 'all | busy', { asked: 'I am busy, pause everyone', persona: 'ara' });
  const b = await away.tag('BACK', 'stephanie', { asked: 'stephanie, I am back', persona: 'stephanie' });
  assert.match(b, /EVERYONE is still paused/, b);
  assert.strictEqual(await away.isAway('stephanie'), true);
  assert.match(await away.tag('BACK', 'all', { asked: 'I am back', persona: 'ara' }), /✓ everyone back on/);
  assert.strictEqual(await away.isAway('stephanie'), false);
  console.log('ok');
})().catch((e) => { console.error(e); process.exit(1); });
