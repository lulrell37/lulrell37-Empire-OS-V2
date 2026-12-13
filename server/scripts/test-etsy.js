// node server/scripts/test-etsy.js — Etsy shop link: PKCE, URL, key parsing, receipts, dedupe, proposals, token scrubbing (no network).
const assert = require('assert');
const crypto = require('crypto');
const E = require('../etsy');

const p = E.pkce();
assert.ok(/^[A-Za-z0-9_-]{43,128}$/.test(p.verifier), 'verifier 43-128 url-safe');
assert.strictEqual(p.challenge, crypto.createHash('sha256').update(p.verifier).digest('base64').replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''));
assert.notStrictEqual(E.pkce().state, p.state);
const u = new URL(E.authorizeUrl({ keystring: 'abc123abc123abc123abc123', challenge: p.challenge, state: p.state, redirect: 'https://x.test/etsy/callback' }));
assert.strictEqual(u.origin + u.pathname, 'https://www.etsy.com/oauth/connect');
assert.strictEqual(u.searchParams.get('code_challenge_method'), 'S256');
assert.strictEqual(u.searchParams.get('response_type'), 'code');
assert.strictEqual(u.searchParams.get('scope'), 'listings_r listings_w listings_d shops_r shops_w transactions_r transactions_w');
assert.ok(!u.search.includes('+'), 'spaces encoded %20');
process.env.PUBLIC_URL = 'https://x.test/';
assert.strictEqual(E.redirectUri(), 'https://x.test/etsy/callback');

const key = 'abcdefghij0123456789abcd';
assert.deepStrictEqual(E.parseKey(key), { keystring: key, secret: '' });
assert.deepStrictEqual(E.parseKey(`${key}:s3cr3tzz9x`), { keystring: key, secret: 's3cr3tzz9x' });
assert.deepStrictEqual(E.parseKey(`${key} | s3cr3tzz9x`), { keystring: key, secret: 's3cr3tzz9x' });
assert.deepStrictEqual(E.parseKey('secret=s3cr3tzz9x'), { keystring: '', secret: 's3cr3tzz9x' });
assert.strictEqual(E.userIdOf('12345678.abcDEF_ghi'), '12345678');

const rcp = { receipt_id: 991, was_paid: true, name: 'Pat', created_timestamp: 1790000000, grandtotal: { amount: 2599, divisor: 100, currency_code: 'USD' }, subtotal: { amount: 2200, divisor: 100 }, transactions: [{ title: 'Leo Zodiac Tee' }] };
const e = E.receiptEntry(rcp);
assert.strictEqual(e.amount, 25.99); assert.strictEqual(e.id, '991'); assert.strictEqual(e.subtotal, 22);
assert.strictEqual(E.receiptEntry({ ...rcp, was_paid: false }), null);
assert.strictEqual(E.receiptEntry({ ...rcp, grandtotal: { amount: 0, divisor: 100 } }), null);

// money-watch already caught it from Gmail -> not logged twice; our own rows and other amounts don't match
const gm = { auto: true, type: 'income', amount: 25.99, note: 'auto · Etsy order', created_at: e.ts + 3600e3 };
assert.ok(E.alreadyLogged([gm], e));
assert.ok(E.alreadyLogged([{ ...gm, amount: 22 }], e), 'subtotal match');
assert.ok(!E.alreadyLogged([{ ...gm, etsy_receipt_id: '991' }], e));
assert.ok(!E.alreadyLogged([{ ...gm, amount: 30 }], e));
assert.ok(!E.alreadyLogged([{ ...gm, created_at: e.ts + 30 * 86400e3 }], e));
assert.ok(!E.alreadyLogged([{ ...gm, note: 'auto · PayPal' }], e));
assert.ok(E.isEtsyIncome({ direction: 'in', source: 'Etsy' }) && !E.isEtsyIncome({ direction: 'out', source: 'Etsy' }) && !E.isEtsyIncome({ direction: 'in', source: 'PayPal' }));

const pr = E.parseProposal('4455 | title=Leo Zodiac Tee; tags=leo, zodiac shirt, astrology; description=Soft cotton; roar');
assert.strictEqual(pr.listing, '4455'); assert.strictEqual(pr.changes.title, 'Leo Zodiac Tee');
assert.strictEqual(pr.changes.tags, 'leo,zodiac shirt,astrology'); assert.ok(/^Soft cotton/.test(pr.changes.description));
assert.throws(() => E.parseProposal('4455 | tags=' + Array.from({ length: 14 }, (_, i) => 't' + i).join(',')), /13/);
assert.throws(() => E.parseProposal('4455 | tags=' + 'x'.repeat(21)), /20/);
assert.throws(() => E.parseProposal('4455 | price=5'), /use \[ETSY_PROPOSE/);

const leak = E.scrub('bad token 12345678.abcdefghijklmnopqrstuvwxyz and ' + key + ' x-api-key: ' + key, [key]);
assert.ok(!leak.includes(key) && !/12345678\.abc/.test(leak), leak);
assert.ok(E.TAGS.has('ETSY_PROPOSE') && E.TAGS.has('ETSY_KEY'));
console.log('etsy: ok');
