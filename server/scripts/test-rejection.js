// node server/scripts/test-rejection.js — "that's not what I want" is remembered (server/rejection.js).
process.env.DATABASE_URL = process.env.DATABASE_URL || 'postgres://u:p@127.0.0.1:1/x';
const assert = require('assert');
const rj = require('../rejection');
const mem = {}; let replies = ['Sure, I searched the web for it. [SEARCH_WEB: gold news]'];
rj.setDeps({
  store: { getSetting: async (k, def) => (k in mem ? mem[k] : def), setSetting: async (k, v) => { mem[k] = v; } },
  db: { query: async () => ({ rows: replies.map((content) => ({ content })) }) },
  now: () => NOW,
});
let NOW = Date.parse('2026-11-30T12:00:00-05:00');
const hit = (t) => rj.detect(t).hit;
for (const t of ["that's not what I want", 'no, you misunderstood', "that's not it", 'not like that', "I didn't say that", 'wrong', "that's the wrong way", "no, that's not what I asked, use the calendar", "you got that wrong"]) assert(hit(t), `should fire: ${t}`);
for (const t of ['', 'push it', "what's not what I want?", "if that's not what you want, say so", 'why is that wrong?', 'is that not what you wanted?', '"that\'s not it" is what Talon said', '[SENT ON YOUR OWN — a follow-up] that\'s not it', "let's do lesson 3, which one is wrong?", 'x'.repeat(600) + " that's not it", 'thanks, that is exactly what I wanted']) assert(!hit(t), `should not fire: ${t.slice(0, 40)}`);

(async () => {
  assert.strictEqual(await rj.block('ara'), '', 'nothing in force yet');
  assert.strictEqual(await rj.record('ara', 'what time is dinner'), null, 'no rejection, nothing stored');
  const e = await rj.record('ara', "no, that's not what I want, I wanted my calendar not the web");
  assert(e && e.summary.includes('searched the web') && e.summary.includes('SEARCH_WEB'), 'summary of the rejected reply and its tags');
  const b = await rj.block('ara');
  assert(/REJECTED/.test(b) && /not what I want/.test(b) && /searched the web/.test(b) && /NEED_FEATURE/.test(b) && /DIFFERENT/.test(b));
  assert.strictEqual(await rj.block('talon'), '', 'only that persona carries it');
  // the same message twice (the app) doesn't count twice
  await rj.record('ara', "no, that's not what I want, I wanted my calendar not the web");
  assert.strictEqual((await rj.current('ara')).times, 1);
  // rejected again on the same thing: both ways are on the list
  NOW += 5 * 60000; replies = ['Here is the weather instead. [WEATHER: x]'];
  await rj.record('ara', 'wrong');
  const e2 = await rj.current('ara');
  assert.strictEqual(e2.times, 2); assert(e2.earlier.length === 1 && /searched the web/.test(e2.earlier[0]));
  assert(/2 times/.test(await rj.block('ara')));
  // topic change: two unrelated messages in a row end it; a related one doesn't
  NOW += 60000; await rj.record('ara', 'tell me about the calendar tomorrow please');
  assert(await rj.current('ara'), 'related message keeps it');
  await rj.record('ara', 'how is the stock market doing this morning');
  assert(await rj.current('ara'), 'one off-topic message is not yet a change');
  await rj.record('ara', 'what is the capital city of france please');
  assert.strictEqual(await rj.current('ara'), null, 'two off-topic messages in a row end it');
  // 24 h
  await rj.record('jarvis', "that's not it"); assert(await rj.current('jarvis'));
  NOW += 25 * 3600000; assert.strictEqual(await rj.block('jarvis'), '', 'expires after 24 h');
  // switch
  process.env.REJECTION = 'off'; assert.strictEqual(await rj.record('ara', "that's not it"), null); assert.strictEqual(await rj.block('ara'), ''); delete process.env.REJECTION;
  console.log('rejection ok');
})().catch((e) => { console.error(e); process.exit(1); });
