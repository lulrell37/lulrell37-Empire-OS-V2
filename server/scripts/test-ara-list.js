// node server/scripts/test-ara-list.js — his running list (araList.js). Fake model, no network.
process.env.DATABASE_URL = process.env.DATABASE_URL || 'postgres://x@localhost/x';
const assert = require('assert'), L = require('../araList'); let old = '', store, say, notes, chased, asks, t = Date.parse('2026-12-30T15:00:00Z');
const reset = () => { store = '[]'; notes = []; chased = []; asks = []; L._setDeps({ now: () => t, old: async () => { if (old instanceof Error) throw old; return old; }, get: async () => store, set: async (v) => { store = v; }, ask: async (s, u) => { asks.push(u); if (say instanceof Error) throw say; return typeof say === 'string' ? say : JSON.stringify(say); }, drive: async (x) => { notes.push(x); }, own: (x) => (/^\[/.test(x) ? '' : x), chase: (s, a, o) => { chased.push(s); L._o = o; return true; } }); };
const by = () => Object.fromEntries(JSON.parse(store).map((x) => [x.text, x.s]));
(async () => {
  reset(); say = { new: [{ text: 'Find a big carton of eggs' }, { text: 'A funnel for every item' }, { text: 'What time it is', done: true }] };
  await L.after({ asked: 'find me eggs and funnels', reply: 'on it' }); assert.deepStrictEqual(by(), { 'Find a big carton of eggs': 'open', 'A funnel for every item': 'open', 'What time it is': 'done' });
  let b = await L.block(); assert(/big carton of eggs/.test(b) && /funnel for every/.test(b) && !/What time/.test(b) && /never ask him which one comes first/.test(b)); assert(/## Open[\s\S]*\[ \] Find a big[\s\S]*## Done[\s\S]*\[x\] What time/.test(notes[0]));
  // she put it on hold by herself: it stays open and is picked up, one follow-up at a time; after two tries he hears why once, and it goes on
  say = { left: [1] }; const go = async (min) => { t += min * 60e3; await L.after({ asked: 'talk to me', reply: 'I paused the eggs while we talk' }); }; const t0 = t;
  for (let i = 0; i < 5; i++) await go(0); assert.strictEqual(chased.length, 1, 'never a flood'); assert(!/second try/.test(L._o.extra) && /say nothing about it/.test(L._o.extra));
  await go(31); assert.strictEqual(chased.length, 2); assert(/second try for: Find a big carton/.test(L._o.extra) && /exactly why/.test(L._o.extra)); assert(/tried more than twice/.test(await L.block()));
  await go(31); assert.strictEqual(chased.length, 3, 'never given up on'); assert(!/second try for/.test(L._o.extra) && L._o.delayMs > 60 * 60e3, 'slower, and he is told only once');
  { say = { left: [1, 2] }; await go(600); assert(/eggs[\s\S]*funnel|funnel[\s\S]*eggs/i.test(chased[3]), 'several things, one follow-up'); say = { left: [1] }; } t = t0; assert.strictEqual(by()['Find a big carton of eggs'], 'open');
  // a turn she started herself can check off, never add, hold or drop
  say = { new: [{ text: 'made up' }], done: [1], hold: [2], dropped: [2] }; await L.after({ asked: '[a turn the server started]', reply: 'here are the eggs' }); assert.deepStrictEqual(by(), { 'Find a big carton of eggs': 'done', 'A funnel for every item': 'open', 'What time it is': 'done' });
  say = { reopen: [1], hold: [2], changed: [{ id: 1, text: 'Pasture-raised eggs, 24 or more' }] }; await L.after({ asked: 'wrong eggs. hold the funnels', reply: 'ok' }); assert.deepStrictEqual(by(), { 'Pasture-raised eggs, 24 or more': 'open', 'A funnel for every item': 'hold', 'What time it is': 'done' }); assert(/HE put these on hold/.test(await L.block()));
  // the check is down or talks nonsense: the list is untouched
  const was = store, E = console.error; console.error = () => {}; for (const x of [new Error('down'), 'no json']) { say = x; assert.strictEqual(await L.after({ asked: 'hi', reply: 'x' }), null); assert.strictEqual(store, was); } console.error = E;
  { // the hand-typed list is taken over before its note is ever written again
    reset(); store = ''; old = 'OPEN: 1) Eggs check to A+. DONE: Deodorant'; const E2 = console.error; console.error = () => {}; say = {}; await L.after({ asked: 'hi', reply: 'x' }); assert.strictEqual(notes.length, 0); assert.strictEqual(store, '');
    const keep = old; old = new Error('google 500'); await L.after({ asked: 'hi', reply: 'x' }); assert.strictEqual(notes.length, 0); console.error = E2; old = keep;
    say = { new: [{ text: 'Eggs check to A+' }, { text: 'Deodorant', done: true }] }; await L.after({ asked: '[bot]', reply: 'x' }); assert(asks[asks.length - 1].includes(keep)); assert.deepStrictEqual(by(), { 'Eggs check to A+': 'open', Deodorant: 'done' }); say = {}; await L.after({ asked: 'hi', reply: 'x' }); assert(!asks[asks.length - 1].includes('KEPT BY HAND')); old = ''; }
  const n = asks.length; say = {}; store = '[]'; await L.after({ asked: '[bot]', reply: 'x' }); assert.strictEqual(asks.length, n, 'nothing open and nothing said: no model call'); assert.strictEqual(await L.block(), '');
  process.env.ARA_LIST = 'off'; await L.after({ asked: 'x', reply: 'y' }); assert.strictEqual(asks.length, n); console.log('ara list: all pass'); process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
