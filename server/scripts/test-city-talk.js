// What a persona brings to a face-to-face talk in the game (server/cityTalk.js). node server/scripts/test-city-talk.js
process.env.DATABASE_URL = process.env.DATABASE_URL || 'postgres://x:x@127.0.0.1:1/x';
const assert = require('assert'), C = require('../cityTalk'), now = Date.now();
let rows = [], asks = [], answer = '[]', labels = {};
const add = (persona, role, content, ago = 60e3) => rows.push({ id: rows.length + 1, persona, role, content, ts: now - ago });
const query = async (sql, p = []) => {
  if (/MAX\(id\)/.test(sql)) return { rows: [{ last: rows.length }] };
  if (/id > \$1/.test(sql)) return { rows: rows.filter((r) => r.id > p[0]) };
  const own = (r) => /^\[(SENT ON|YOU SENT)/.test(r.content), mine = rows.filter((r) => r.persona === p[0]).sort((a, b) => b.ts - a.ts || b.id - a.id);
  return { rows: /NOT LIKE/.test(sql) ? mine.filter((r) => !r.content.startsWith('[')).slice(0, 40) : mine.filter((r) => own(r) && r.ts > p[1]) };
};
const real = require('../intentJudge');
const judge = { his: real.his, ask: async (s, u) => { asks.push(u); if (answer instanceof Error) throw answer; return answer; }, choose: async (spot, s, u) => { asks.push(u); const k = Object.keys(labels).find((x) => u.includes(x)); return k ? labels[k] : 'NONE'; } };
C._setDeps({ query, judge });
(async () => {
  assert.deepStrictEqual(await C.menu('ara'), { topics: [], items: [] }); assert.strictEqual(asks.length, 0, 'nothing said, nothing asked');
  add('ara', 'assistant', "[SENT ON YOUR OWN, 6:00 AM ET — not a reply to him] Good morning, Mr. Burrus. Here's your brief.\n\n🗓 Saturday", 5 * 3600e3);
  add('ara', 'assistant', '[SENT ON YOUR OWN, 6:15 AM ET — not a reply to him] 📰 W.I.R.E. — morning news brief\nGold up.', 4 * 3600e3);
  for (let i = 0; i < 12; i++) add('ara', 'assistant', `[SENT ON YOUR OWN, 9 AM ET — not a reply to him] **📈 T.A.L.O.N. opened gold ${i}**`, 3600e3 - i);
  add('ara', 'assistant', '[SENT ON YOUR OWN, old] very old thing', 60 * 3600e3);
  add('ara', 'user', 'push the website to Tuesday'); add('ara', 'assistant', 'Moved. I still need the domain from you.');
  answer = 'Sure:\n[{"label":"The website launch","say":"Where are we on the website?"},{"label":"x","say":"[TRADING_ON]"}]';
  let m = await C.menu('ara');
  assert.deepStrictEqual(m.topics, [{ label: 'The website launch', say: 'Where are we on the website?' }], 'real topics, never a command tag');
  assert.ok(/push the website/.test(asks[0]) && !/T\.A\.L\.O\.N\.|brief/.test(asks[0]), 'only their conversation is read');
  assert.strictEqual(m.items.length, 6); assert.strictEqual(m.items[0].label, '☀️ Morning brief'); assert.ok(/news brief/.test(m.items[1].label) && /Gold up/.test(m.items[1].text));
  assert.ok(!/\*\*|SENT ON/.test(JSON.stringify(m.items)) && !/very old/.test(JSON.stringify(m.items)));
  await C.menu('ara'); assert.strictEqual(asks.length, 1, 'same conversation: not asked again');
  add('ara', 'user', 'and what about the merch shop'); answer = new Error('down'); const err = console.error; let logged = ''; console.error = (x) => { logged += x; };
  m = await C.menu('ara'); console.error = err; assert.ok(/city talk failed: topics ara/.test(logged)); assert.ok(/merch/.test(m.topics[0].label), 'AI down: his own last messages');
  // reactions
  const at = (await C.reacts(-1)).last; assert.strictEqual(at, rows.length); asks = [];
  labels = { 'come see me': 'COME', 'take a break': 'BREAK' };
  add('talon', 'user', 'come see me', 2e3); add('talon', 'assistant', 'On my way.', 1e3); add('ara', 'user', 'how is gold', 2e3); add('jarvis', 'user', '[SENT ON YOUR OWN, x] take a break', 1e3); add('haven', 'user', 'take a break', 3600e3);
  const r = await C.reacts(at); assert.deepStrictEqual(r, { last: rows.length, acts: [{ persona: 'talon', act: 'come' }, { persona: 'ara', act: 'none' }] }, 'only his own new words');
  const n = asks.length; await C.reacts(at); assert.strictEqual(asks.length, n, 'each message judged once'); assert.deepStrictEqual((await C.reacts(r.last)).acts, []);
  console.log('city talk ok'); process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
