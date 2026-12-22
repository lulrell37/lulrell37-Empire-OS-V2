// The Empire's daily newsletter: the list of people who asked for it (owner, 2026-12-22: "I need it to work").
// One row per address in `newsletter_subscribers` (schema.sql), written the moment someone signs up on the site
// (routes/empireSite.js), with a private token for the one-tap unsubscribe link in every email. An address
// that leaves stays on file as 'left', so nothing can quietly put it back; signing up again brings it back.
// Nothing here sends the daily issue yet: that waits for his word on the plan (site-empire/README.md).
const crypto = require('crypto');
const q = (sql, args) => require('./db').query(sql, args);

const EMAIL = /^[A-Za-z0-9._%+-]{1,64}@[A-Za-z0-9-]+(\.[A-Za-z0-9-]+)*\.[A-Za-z]{2,}$/;
const clean = (e) => { const v = String(e || '').trim().toLowerCase(); return v.length <= 160 && EMAIL.test(v) ? v : null; };
const TOKEN = /^[a-f0-9]{40}$/;

// -> { email, token, isNew } (isNew: wasn't on the list a moment ago). Throws when it could not be saved.
async function subscribe(email, source = '') {
  const to = clean(email);
  if (!to) throw new Error('not an email address');
  const now = Date.now();
  const before = (await q('SELECT status FROM newsletter_subscribers WHERE email = $1', [to])).rows[0];
  const { rows } = await q(
    `INSERT INTO newsletter_subscribers (email, status, token, source, created_at, updated_at)
       VALUES ($1, 'active', $2, $3, $4, $4)
     ON CONFLICT (email) DO UPDATE SET status = 'active', updated_at = EXCLUDED.updated_at
     RETURNING token`,
    [to, crypto.randomBytes(20).toString('hex'), String(source).slice(0, 120), now],
  );
  if (!rows[0]) throw new Error('the list did not take it');
  return { email: to, token: rows[0].token, isNew: !before || before.status !== 'active' };
}
// true when that link belongs to someone (leaving twice is fine)
async function unsubscribe(token) {
  if (!TOKEN.test(String(token || ''))) return false;
  const { rows } = await q("UPDATE newsletter_subscribers SET status = 'left', updated_at = $2 WHERE token = $1 RETURNING email", [token, Date.now()]);
  return rows.length > 0;
}
async function counts() {
  const { rows } = await q('SELECT status, COUNT(*)::int AS n FROM newsletter_subscribers GROUP BY status');
  const of = (s) => (rows.find((r) => r.status === s) || { n: 0 }).n;
  return { active: of('active'), left: of('left') };
}

module.exports = { subscribe, unsubscribe, counts, clean, TOKEN };
