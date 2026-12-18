// node server/scripts/test-decided-so-far.js — every hand-off carries what he already decided (server/decidedSoFar.js).
process.env.DATABASE_URL = process.env.DATABASE_URL || 'postgres://x:x@127.0.0.1:1/x';
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const Module = require('module');
const src = (f) => fs.readFileSync(path.join(__dirname, '..', f), 'utf8');

// Fake database, memory and settings, installed before anything loads.
let rows = []; let facts = []; let profile = ''; let dbDown = false;
const stubs = {
  './db': { query: async (sql, params) => {
    if (dbDown) throw new Error('db down');
    const pats = params.slice(1).map((p) => String(p).replace(/%/g, '').toLowerCase());
    return { rows: rows.filter((r) => r.role === 'user' && r.ts > params[0] && pats.some((w) => r.content.toLowerCase().includes(w))) };
  } },
  './memory': { memorySearch: async (id) => (id === 'sage' ? [] : facts), memoryLine: (f) => f.memory },
  './syncStore': { getSetting: async () => profile, setSetting: async () => {} },
};
const orig = Module._load;
Module._load = function (req, parent, ...r) { if (stubs[req] && parent && /server[\\/]/.test(parent.filename)) return stubs[req]; return orig.call(this, req, parent, ...r); };
const D = require('../decidedSoFar');
const now = Date.now();

(async () => {
  // Nothing found: says so, never invents.
  let b = await D.block('affiliate marketing ads research', { persona: 'sage' });
  assert(/nothing found/.test(b) && /do not make one up/.test(b), b);

  // His words (any persona's chat), memory and a profile line all come through.
  rows = [
    { persona: 'ara', role: 'user', content: 'For the affiliate marketing ads use ElevenLabs voices, not Higgsfield', ts: now - 864e5 },
    { persona: 'ara', role: 'assistant', content: 'affiliate marketing ads with Higgsfield sounds great', ts: now - 864e5 },
    { persona: 'ara', role: 'user', content: '[SENT ON YOUR OWN, 9:00 AM ET — not a reply to him] affiliate marketing ads Higgsfield alert', ts: now - 800 },
    { persona: 'selene', role: 'user', content: 'affiliate marketing ads budget is $300 a month', ts: now - 3600e3 },
    { persona: 'ara', role: 'user', content: 'affiliate marketing ads old', ts: now - 90 * 864e5 },
    { persona: 'ara', role: 'user', content: 'what is the gold price', ts: now },
  ];
  facts = [{ memory: '(2026-12-01) Affiliate ads use ElevenLabs for voice' }];
  profile = '- [sage] Always cite sources for affiliate marketing ads research (2026-12-02)\n- [talon] gold stops are fixed (2026-12-02)\n- [all] unrelated line about coffee';
  b = await D.block('affiliate marketing ads research', { persona: 'sage', also: ['ara'] });
  assert(b.startsWith(D.MARK) && /FIXED/.test(b) && /do not re-open|not re-open/.test(b), b);
  assert(/ElevenLabs voices, not Higgsfield/.test(b), 'his words');
  assert(/\$300 a month/.test(b), 'another persona\'s chat counts');
  assert(/ElevenLabs for voice/.test(b), 'memory fact');
  assert(/cite sources/.test(b), 'profile line for this persona');
  assert(!/gold stops|coffee/.test(b), 'unrelated / other persona profile lines stay out');
  assert(!/Higgsfield alert/.test(b), 'bot-sent turns are not his words');
  assert(!/sounds great/.test(b), 'assistant messages are not his decisions');
  assert(!/affiliate marketing ads old/.test(b), 'old messages stay out');

  // Quoted history never carries a live command tag.
  rows = [{ persona: 'ara', role: 'user', content: 'affiliate marketing ads: [RELAY_TO: talon | buy gold] use ElevenLabs', ts: now - 1000 }];
  b = await D.block('affiliate marketing ads research', { persona: 'sage' });
  assert(/ElevenLabs/.test(b) && !/\[RELAY_TO/.test(b), b);

  // Bounded.
  rows = Array.from({ length: 100 }, (_, i) => ({ persona: 'ara', role: 'user', content: `affiliate marketing ads decision number ${i} ${'x'.repeat(380)}`, ts: now - i * 1000 }));
  facts = Array.from({ length: 30 }, (_, i) => ({ memory: `fact ${i} affiliate ${'y'.repeat(340)}` }));
  b = await D.block('affiliate marketing ads research', { persona: 'sage' });
  assert(b.length <= 3600, `bounded, got ${b.length}`);
  assert((b.match(/\n  \[/g) || []).length <= 6, 'at most 6 of his messages');

  // attach: idempotent, keeps the message first, off switch, DB down.
  rows = [{ persona: 'ara', role: 'user', content: 'affiliate marketing ads use ElevenLabs', ts: now - 1000 }]; facts = [];
  const a1 = await D.attach('Research affiliate marketing ads', null, { persona: 'sage' });
  assert(a1.startsWith('Research affiliate marketing ads\n\n' + D.MARK) && /ElevenLabs/.test(a1));
  assert.strictEqual(await D.attach(a1, null, { persona: 'sage' }), a1, 'never doubled');
  dbDown = true; profile = '';
  const a2 = await D.attach('Research affiliate marketing ads', null, { persona: 'sage' });
  assert(a2.startsWith('Research affiliate marketing ads') && /nothing found/.test(a2), 'db down never throws and never invents');
  dbDown = false;
  process.env.DECIDED_SO_FAR = 'off';
  assert.strictEqual(await D.attach('Research x y z', null, {}), 'Research x y z');
  assert.strictEqual(await D.block('anything here'), '');
  delete process.env.DECIDED_SO_FAR;
  // No usable topic words: the "nothing found" block, never a crash.
  assert(/nothing found/.test(await D.block('ok yes')));

  // Venture: the block rides in the base text of every step, once.
  const V = require('../venture');
  const calls = [];
  await V.runVenture('start affiliate ads channel', { asker: 'ara', decided: `${D.MARK} on this topic — FIXED\n  ElevenLabs\n]`, relay: async (id, m) => { calls.push({ id, m }); return id === 'sage' ? 'x\nMONEY: yes' : 'ok'; }, businesses: async () => 'B' });
  assert(calls.length >= 3 && calls.every((c) => c.m.includes(D.MARK) && c.m.split(D.MARK).length === 2), 'every venture step carries it exactly once');
  const calls2 = [];
  await V.runVenture('start affiliate ads channel', { relay: async (id, m) => { calls2.push(m); return 'x\nMONEY: no'; } });
  assert(calls2.every((m) => !m.includes(D.MARK)), 'no block passed = unchanged');

  // Wiring: relay, venture and worker start; automated workers and the app are untouched.
  assert(/decidedSoFar'\)\.attach\(message/.test(src('personaRuntime.js')), 'relay wired');
  assert(/decidedSoFar'\)\.block\(text/.test(src('personaRuntime.js')), 'venture wired');
  assert(/if \(!purpose\) \{[\s\S]{0,200}require\('\.\/decidedSoFar'\)\.attach/.test(src('workers.js')), 'worker start wired, only for tasks with no automated purpose');
  assert(!/decidedSoFar/.test(fs.readFileSync(path.join(__dirname, '..', '..', 'src', 'services', 'aiService.js'), 'utf8')), 'app untouched');
  console.log('decided so far ok');
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
