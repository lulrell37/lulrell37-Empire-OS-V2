// node server/scripts/test-empire-newsletter.js — the daily newsletter list (server/newsletter.js) on a real
// database: saved once, the same private link for life, off when they leave, back only when they ask.
// Needs a Postgres it may use: EMPIRE_TEST_DB=postgres://… ; without one the same steps run on a small stand-in.
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const real = process.env.EMPIRE_TEST_DB;
process.env.DATABASE_URL = real || process.env.DATABASE_URL || 'postgres://x@127.0.0.1:1/x';
const db = require('../db');
if (!real) { // answers exactly the four statements newsletter.js uses; anything else fails loudly
  const rows = new Map();
  db.query = async (sql, a = []) => {
    if (/^SELECT status FROM newsletter_subscribers WHERE email/.test(sql)) return { rows: rows.has(a[0]) ? [{ status: rows.get(a[0]).status }] : [] };
    if (/^INSERT INTO newsletter_subscribers[\s\S]*ON CONFLICT \(email\) DO UPDATE SET status = 'active'/.test(sql)) { const r = rows.get(a[0]) || { token: a[1] }; r.status = 'active'; rows.set(a[0], r); return { rows: [{ token: r.token }] }; }
    if (/^UPDATE newsletter_subscribers SET status = 'left'/.test(sql)) { const e = [...rows].find(([, r]) => r.token === a[0]); if (e) e[1].status = 'left'; return { rows: e ? [{ email: e[0] }] : [] }; }
    if (/^SELECT status, COUNT/.test(sql)) { const c = {}; for (const r of rows.values()) c[r.status] = (c[r.status] || 0) + 1; return { rows: Object.entries(c).map(([status, n]) => ({ status, n })) }; }
    throw new Error(`unknown statement: ${sql.slice(0, 80)}`);
  };
  console.log('NOT CHECKED HERE: the statements against a real Postgres (set EMPIRE_TEST_DB)');
}
const N = require('../newsletter');
(async () => {
  const table = /CREATE TABLE IF NOT EXISTS newsletter_subscribers \([\s\S]*?\);/.exec(fs.readFileSync(path.join(__dirname, '..', 'schema.sql'), 'utf8'));
  assert.ok(table, 'the table is in schema.sql, so it is made at the next start');
  if (real) { await db.query('DROP TABLE IF EXISTS newsletter_subscribers'); await db.query(table[0]); }
  const a = await N.subscribe(' Jay@Example.com ', '/empire/');
  assert.ok(a.isNew && a.email === 'jay@example.com' && N.TOKEN.test(a.token));
  const twice = await Promise.all([N.subscribe('jay@example.com'), N.subscribe('JAY@example.com')]);
  assert.ok(twice.every((x) => !x.isNew && x.token === a.token), 'signing up again keeps one row and the same link');
  const b = await N.subscribe('b@x.co'); assert.notStrictEqual(b.token, a.token);
  assert.deepStrictEqual(await N.counts(), { active: 2, left: 0 });
  for (const bad of ['', null, 'x', 'a@b', 'a@b.co, c@d.co', 'a@b.co\r\nBcc: v@x.co', `${'a'.repeat(200)}@x.co`]) await assert.rejects(N.subscribe(bad), /not an email/, `refused: ${bad}`);
  for (const bad of ['', null, 'nope', "' OR 1=1 --", 'f'.repeat(40)]) assert.strictEqual(await N.unsubscribe(bad), false);
  assert.strictEqual(await N.unsubscribe(a.token), true); assert.strictEqual(await N.unsubscribe(a.token), true, 'leaving twice is fine');
  assert.deepStrictEqual(await N.counts(), { active: 1, left: 1 });
  assert.strictEqual((await N.subscribe('jay@example.com')).isNew, true, 'coming back counts as new: they get the email again');
  assert.deepStrictEqual(await N.counts(), { active: 2, left: 0 });
  console.log(`empire newsletter: all checks passed${real ? ' (real Postgres)' : ''}`);
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
