// The Empire's daily newsletter: the list of people who asked for it (owner, 2026-12-22: "I need it to work").
// One row per address in `newsletter_subscribers` (schema.sql), written the moment someone signs up on the site
// (routes/empireSite.js), with a private token for the one-tap unsubscribe link in every email. An address
// that leaves stays on file as 'left'. Signing up again brings it back, and always sends that address the email with
// its way off, so nobody is put back without hearing about it.
// Nothing here sends the daily issue yet: that waits for his word on the plan (site-empire/README.md).
const crypto = require('crypto');
const q = (sql, args) => require('./db').query(sql, args);

const EMAIL = /^[A-Za-z0-9._%+-]{1,64}@[A-Za-z0-9-]+(\.[A-Za-z0-9-]+)*\.[A-Za-z]{2,}$/;
const clean = (e) => { const v = String(e || '').trim().toLowerCase(); return v.length <= 160 && EMAIL.test(v) ? v : null; };
const TOKEN = /^[a-f0-9]{40}$/;

// Anyone who signed up through the old footer form (kept in site_leads) comes along, once each; one who has left stays
// off. Tried the first time the list is used after a start; a failure is logged and never stops a sign-up.
const BRING = `INSERT INTO newsletter_subscribers (email, status, token, source, created_at, updated_at)
  SELECT DISTINCT ON (lower(trim(data->>'email'))) lower(trim(data->>'email')), 'active',
         replace(gen_random_uuid()::text, '-', '') || left(replace(gen_random_uuid()::text, '-', ''), 8), 'site_leads', updated_at, updated_at
    FROM sync_rows
   WHERE table_name = 'site_leads' AND deleted = false AND data->>'kind' = 'newsletter' AND COALESCE(data->>'site', '') = ''
     AND trim(data->>'email') ~* '^[a-z0-9._%+-]+@[a-z0-9.-]+\\.[a-z]{2,}$'
ON CONFLICT (email) DO NOTHING`;
let brought = null;
const bringOver = () => (brought = brought || q(BRING, []).catch((e) => { brought = null; console.error('empire site failed: bringing over the earlier sign-ups:', e.message); }));

// New addresses in an hour, from everyone together: far past any real morning, short of a script filling the list.
const HOUR_MAX = () => Number(process.env.EMPIRE_NEWS_PER_HOUR) || 300;
let hour = { at: 0, n: 0 };
// -> { email, token, isNew, owed } (isNew: wasn't on the list a moment ago; owed: no confirmation email has reached them
// for this sign-up yet). Throws when it could not be saved; .full when too many came at once.
async function subscribe(email, source = '') {
  const to = clean(email);
  if (!to) throw new Error('not an email address');
  await bringOver();
  const now = Date.now();
  const before = (await q('SELECT status, confirmed_at FROM newsletter_subscribers WHERE email = $1', [to])).rows[0];
  const isNew = !before || before.status !== 'active';
  if (isNew) {
    if (now - hour.at > 3600e3) hour = { at: now, n: 0 };
    if (++hour.n > HOUR_MAX()) throw Object.assign(new Error(`more than ${HOUR_MAX()} new sign-ups in an hour`), { full: true });
  }
  const { rows } = await q(
    `INSERT INTO newsletter_subscribers (email, status, token, source, created_at, updated_at)
       VALUES ($1, 'active', $2, $3, $4, $4)
     ON CONFLICT (email) DO UPDATE SET status = 'active', confirmed_at = CASE WHEN newsletter_subscribers.status = 'active' THEN newsletter_subscribers.confirmed_at END, updated_at = EXCLUDED.updated_at
     RETURNING token`,
    [to, crypto.randomBytes(20).toString('hex'), String(source).slice(0, 120), now],
  );
  if (!rows[0]) throw new Error('the list did not take it');
  return { email: to, token: rows[0].token, isNew, owed: isNew || !before.confirmed_at };
}
const emailed = (email) => q('UPDATE newsletter_subscribers SET confirmed_at = $2 WHERE email = $1', [clean(email), Date.now()]);
// true when that link belongs to someone (leaving twice is fine)
async function unsubscribe(token) {
  if (!TOKEN.test(String(token || ''))) return false;
  const { rows } = await q("UPDATE newsletter_subscribers SET status = 'left', updated_at = $2 WHERE token = $1 RETURNING email", [token, Date.now()]);
  return rows.length > 0;
}
async function counts() {
  await bringOver();
  const { rows } = await q('SELECT status, COUNT(*)::int AS n FROM newsletter_subscribers GROUP BY status');
  const of = (s) => (rows.find((r) => r.status === s) || { n: 0 }).n;
  return { active: of('active'), left: of('left') };
}

module.exports = { subscribe, emailed, unsubscribe, counts, clean, TOKEN, _reset: () => { hour = { at: 0, n: 0 }; brought = null; } };
