// One conversation per persona, wherever he talks to them (owner, 2026-12-19): a run of alerts never pushes it out of what they
// remember or what the chat shows, and the app reads the newest of it before each answer. node server/scripts/test-one-thread.js
process.env.DATABASE_URL = process.env.DATABASE_URL || 'postgres://x:x@127.0.0.1:1/x';
const assert = require('assert'), fs = require('fs'), path = require('path'), vm = require('vm');
const rows = [];
const like = (c, pats) => pats.some((p) => c.startsWith(p.replace(/%$/, '')));
const query = async (sql, p) => {
  let r = rows.filter((x) => x.persona === p[0]).sort((a, b) => b.ts - a.ts || b.id - a.id);
  if (/LIKE ANY/.test(sql)) r = r.filter((x) => like(x.content, p[2]) !== /NOT \(content/.test(sql));
  else for (const m of sql.matchAll(/NOT LIKE '([^']+)'/g)) r = r.filter((x) => !like(x.content, [m[1]]));
  return { rows: r.slice(0, p[1]) };
};
require.cache[require.resolve('../db')] = { id: 'db', filename: require.resolve('../db'), loaded: true, exports: { query, pool: {} } };
const add = (role, content) => rows.push({ id: rows.length + 1, persona: 'stephanie', role, content, ts: 1e12 + rows.length * 1000 });
for (let i = 0; i < 25; i++) { add('user', `his words ${i}`); add('assistant', `her answer ${i}`); }
for (let i = 0; i < 200; i++) add('assistant', `[SENT ON YOUR OWN, 8:00 AM ET — not a reply to him] drill ${i}`);
(async () => {
  const src = fs.readFileSync(path.join(__dirname, '../personaRuntime.js'), 'utf8');
  const part = (from, to) => { const i = src.indexOf(from); assert(i > 0, from); return src.slice(i, src.indexOf(to, i)); };
  const ctx = { query, shortMomentET: () => 'Sat 9:00 AM', String, Number, Promise };
  vm.runInNewContext(`${part('const HISTORY_TURNS', '\nconst SIDE_ROWS')}\n${part('const SIDE_ROWS', '\n')}\n${part('async function loadHistory', '\n// The last few turns')}\nthis.load=loadHistory`, ctx);
  const h = await ctx.load('stephanie');
  assert.strictEqual(h.filter((m) => /his words|her answer/.test(m.content)).length, 40, '40 of their conversation behind 200 drills');
  assert.ok(/drill 199/.test(h[h.length - 1].content) && h.filter((m) => /drill/.test(m.content)).length === 14, 'and the newest alerts, in order');
  assert.ok(h[0].role === 'user');
  const t = await require('../routes/chat')._test.thread('stephanie', 24);
  assert.deepStrictEqual([t.length, t[23].content, t[0].content], [24, 'her answer 24', 'his words 13'], 'the chat is never empty behind alerts');
  // the app: the shared thread is read before the answer, his new message isn't doubled, anything not on the server yet stays
  const app = fs.readFileSync(path.join(__dirname, '../../src/screens/CommandScreen.js'), 'utf8');
  const fn = app.slice(app.indexOf('async function freshThread'), app.indexOf('  // Live thread (owner')).replace("await import('../services/sharedChat')", '__s');
  let reply; const c2 = { __s: { fetchThread: async () => reply }, setTimeout, Promise, Set, String };
  vm.runInNewContext(`${fn}\nthis.f=freshThread`, c2);
  const here = [{ id: 's1', role: 'user', content: 'old' }, { id: '9', role: 'assistant', content: 'only on the phone' }];
  reply = [{ role: 'user', content: 'old' }, { role: 'assistant', content: 'said on Telegram a minute ago' }, { role: 'user', content: 'now' }];
  assert.deepStrictEqual([...await c2.f('ara', 'now', here)].map((m) => m.content), ['old', 'said on Telegram a minute ago', 'only on the phone']);
  reply = null; assert.strictEqual(await c2.f('ara', 'now', here), here, 'no server: what the phone has');
  console.log('one thread ok'); process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
