// node server/scripts/test-empire-newsletter.js — the daily newsletter list (server/newsletter.js) on a real
// database: saved once, the same private link for life, off when they leave, back only when they ask.
// Needs a Postgres it may use: EMPIRE_TEST_DB=postgres://… ; without one the same steps run on a small stand-in.
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const real = process.env.EMPIRE_TEST_DB;
process.env.DATABASE_URL = real || process.env.DATABASE_URL || 'postgres://x@127.0.0.1:1/x';
const db = require('../db');
if (!real) { // answers exactly the statements newsletter.js uses; anything else fails loudly
  const rows = new Map();
  db.query = async (sql, a = []) => {
    if (/^SELECT status, confirmed_at FROM newsletter_subscribers WHERE email/.test(sql)) return { rows: rows.has(a[0]) ? [{ ...rows.get(a[0]) }] : [] };
    if (/^INSERT INTO newsletter_subscribers[\s\S]*ON CONFLICT \(email\) DO UPDATE SET status = 'active'/.test(sql)) { const r = rows.get(a[0]) || { token: a[1] }; if (r.status !== 'active') r.confirmed_at = null; r.status = 'active'; rows.set(a[0], r); return { rows: [{ token: r.token }] }; }
    if (/^UPDATE newsletter_subscribers SET status = 'left'/.test(sql)) { const e = [...rows].find(([, r]) => r.token === a[0]); if (e) e[1].status = 'left'; return { rows: e ? [{ email: e[0] }] : [] }; }
    if (/^UPDATE newsletter_subscribers SET confirmed_at/.test(sql)) { rows.get(a[0]).confirmed_at = a[1]; return { rows: [] }; }
    if (/^SELECT status, COUNT/.test(sql)) { const c = {}; for (const r of rows.values()) c[r.status] = (c[r.status] || 0) + 1; return { rows: Object.entries(c).map(([status, n]) => ({ status, n })) }; }
    if (/^INSERT INTO newsletter_subscribers[\s\S]*FROM sync_rows[\s\S]*ON CONFLICT \(email\) DO NOTHING$/.test(sql)) return { rows: [] };
    throw new Error(`unknown statement: ${sql.slice(0, 80)}`);
  };
  console.log('NOT CHECKED HERE: the statements against a real Postgres (set EMPIRE_TEST_DB)');
}
const N = require('../newsletter');
(async () => {
  const table = /CREATE TABLE IF NOT EXISTS newsletter_subscribers \([\s\S]*?\);/.exec(fs.readFileSync(path.join(__dirname, '..', 'schema.sql'), 'utf8'));
  assert.ok(table, 'the table is in schema.sql, so it is made at the next start');
  assert.ok(!/INSERT INTO newsletter_subscribers/.test(fs.readFileSync(path.join(__dirname, '..', 'schema.sql'), 'utf8')), 'moving people over is not part of starting the server');
  if (real) { await db.query('DROP TABLE IF EXISTS newsletter_subscribers'); await db.query(table[0]); await db.query("DELETE FROM sync_rows WHERE table_name = 'site_leads'"); }
  const a = await N.subscribe(' Jay@Example.com ', '/empire/');
  assert.ok(a.isNew && a.email === 'jay@example.com' && N.TOKEN.test(a.token));
  const twice = await Promise.all([N.subscribe('jay@example.com'), N.subscribe('JAY@example.com')]);
  assert.ok(twice.every((x) => !x.isNew && x.token === a.token), 'signing up again keeps one row and the same link');
  assert.ok(a.owed && twice.every((x) => x.owed), 'until an email has gone out they are still owed one');
  await N.emailed('jay@example.com'); assert.strictEqual((await N.subscribe('jay@example.com')).owed, false, 'then not again');
  const b = await N.subscribe('b@x.co'); assert.notStrictEqual(b.token, a.token);
  assert.deepStrictEqual(await N.counts(), { active: 2, left: 0 });
  for (const bad of ['', null, 'x', 'a@b', 'a@b.co, c@d.co', 'a@b.co\r\nBcc: v@x.co', `${'a'.repeat(200)}@x.co`]) await assert.rejects(N.subscribe(bad), /not an email/, `refused: ${bad}`);
  for (const bad of ['', null, 'nope', "' OR 1=1 --", 'f'.repeat(40)]) assert.strictEqual(await N.unsubscribe(bad), false);
  assert.strictEqual(await N.unsubscribe(a.token), true); assert.strictEqual(await N.unsubscribe(a.token), true, 'leaving twice is fine');
  assert.deepStrictEqual(await N.counts(), { active: 1, left: 1 });
  { const back = await N.subscribe('jay@example.com'); assert.ok(back.isNew && back.owed, 'coming back always sends the email, so nobody is put back without hearing'); }
  assert.deepStrictEqual(await N.counts(), { active: 2, left: 0 });
  process.env.EMPIRE_NEWS_PER_HOUR = '5'; N._reset(); // a script with a new address every time
  let full = 0; for (let i = 0; i < 9; i++) await N.subscribe(`bot${i}@x.co`).catch((e) => { assert.ok(e.full); full++; });
  assert.strictEqual(full, 4); assert.strictEqual((await N.subscribe('jay@example.com')).isNew, false, 'someone already on it is still answered');
  if (real) { // the old footer form's sign-ups come along the first time the list is used, and never bring back one who left
    await N.unsubscribe(b.token);
    const old = [['1', { kind: 'newsletter', email: 'Old@X.co ' }], ['2', { kind: 'newsletter', email: 'old@x.co' }], ['3', { kind: 'newsletter', email: 'b@x.co' }], ['4', { kind: 'newsletter', site: 'blessed', email: 'shirt@x.co' }], ['5', { kind: 'contact', email: 'c@x.co' }], ['6', { kind: 'newsletter', email: 'junk' }]];
    for (const [id, d] of old) await db.query("INSERT INTO sync_rows (table_name, sync_id, data, updated_at) VALUES ('site_leads', $1, $2, 1)", [id, JSON.stringify(d)]);
    for (let i = 0; i < 2; i++) { N._reset(); await N.counts(); }
    const { rows } = await db.query("SELECT email, status, token FROM newsletter_subscribers WHERE email IN ('old@x.co','b@x.co','shirt@x.co','c@x.co','junk') ORDER BY email");
    assert.deepStrictEqual(rows.map((r) => [r.email, r.status]), [['b@x.co', 'left'], ['old@x.co', 'active']]); assert.ok(N.TOKEN.test(rows[1].token));
  }
  { // that step failing never stops a sign-up, and it is tried again
    const go = db.query, said = [], ce = console.error; console.error = (...a) => said.push(a.join(' ')); N._reset();
    db.query = async (s, a) => { if (/FROM sync_rows/.test(s)) throw new Error('test'); return go(s, a); };
    assert.strictEqual((await N.subscribe('fine@x.co')).isNew, true); console.error = ce; db.query = go; assert.match(said[0], /empire site failed: bringing over/);
  }
  console.log(`empire newsletter: all checks passed${real ? ' (real Postgres)' : ''}`);
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
