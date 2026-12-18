// node server/scripts/test-etsy-all-states.js — a plain [ETSY_LISTINGS] covers draft + inactive, A.R.A.'s ETSY block, cache, fallbacks.
process.env.DATABASE_URL = process.env.DATABASE_URL || 'postgres://x:x@127.0.0.1:1/x';
const assert = require('assert');
const E = require('../etsy');
const L = (id, title, extra = {}) => ({ listing_id: id, title, price: { amount: 2999, divisor: 100 }, quantity: 50, views: 3, num_favorers: 1, images: [], tags: ['case'], ...extra });
const data = { active: [L(1, 'Leo Tee', { images: [{}, {}] })], draft: [L(4628223731, 'Mark 11:24 Mountain Case')], inactive: [] };
let calls = [];
E.__test.setReader(async ({ state }) => { calls.push(state); return data[state] || []; });
(async () => {
  let t = await E.tag('ETSY_LISTINGS', '', { persona: 'ara' });
  assert.ok(/4628223731/.test(t) && /DRAFT \(1\)/.test(t) && /ACTIVE \(1\)/.test(t) && /1 draft/.test(t) && /0 photos/.test(t) && /\$29\.99/.test(t) && /50 in stock/.test(t) && /tags: case/.test(t), t);
  assert.ok(!/INACTIVE \(/.test(t), 'empty state not listed as a group');
  t = await E.tag('ETSY_LISTINGS', 'active', { persona: 'ara' });
  assert.ok(/Leo Tee/.test(t) && !/4628223731/.test(t), 'explicit active = active only');
  t = await E.tag('ETSY_LISTINGS', 'draft', { persona: 'ara' }); assert.ok(/4628223731/.test(t) && !/Leo Tee/.test(t));
  t = await E.tag('ETSY_LISTINGS', 'inactive', { persona: 'ara' }); assert.ok(/no inactive listings/.test(t));
  t = await E.tag('ETSY_LISTINGS', 'whatever', { persona: 'ara' }); assert.ok(/4628223731/.test(t) && /Leo Tee/.test(t), 'unknown arg = plain');
  const saved = { ...data }; data.active = []; data.draft = [];
  t = await E.tag('ETSY_LISTINGS', '', { persona: 'ara' }); assert.ok(/no listings in any state/.test(t), t);
  Object.assign(data, saved);
  // one state failing is said, not hidden
  E.__test.setReader(async ({ state }) => { if (state === 'inactive') throw new Error('boom'); return data[state] || []; });
  t = await E.tag('ETSY_LISTINGS', '', { persona: 'ara' }); assert.ok(/couldn't read: inactive/.test(t) && /4628223731/.test(t));
  E.__test.setReader(async ({ state }) => { calls.push(state); return data[state] || []; });

  // the block
  E.__test.setConnected(async () => false);
  let b = await E.shopBlock();
  assert.ok(/isn't connected/.test(b) && /\[ETSY_LISTINGS\]/.test(b) && !/no active listings/i.test(b), b);
  E.__test.setConnected(async () => true); E.shopFresh();
  calls = []; b = await E.shopBlock();
  assert.ok(/4628223731\] ?|#4628223731 \[draft\]/.test(b) && /Mountain Case/.test(b) && /0 photos/.test(b) && /never say a listing doesn't exist|Never say a listing/i.test(b), b);
  const n = calls.length; await E.shopBlock(); assert.strictEqual(calls.length, n, 'cached for ~2 min');
  data.draft = [L(4628223731, 'Mark 11:24 Mountain Case', { images: [{}] })];
  await E.shopBlock(); assert.strictEqual(calls.length, n, 'still cached');
  E.shopFresh(); b = await E.shopBlock(); assert.ok(/#4628223731 \[draft\].*1 photos/.test(b) && calls.length > n, 'cleared by a write');
  // a write tag through the runtime clears it
  assert.ok(/etsy'\)\.shopFresh\(\)/.test(require('fs').readFileSync(require('path').join(__dirname, '..', 'personaRuntime.js'), 'utf8')));
  assert.ok(/shopFresh\(\)/.test(require('fs').readFileSync(require('path').join(__dirname, '..', 'etsyEdit.js'), 'utf8')));
  // read failure -> fallback, never "none"
  E.__test.setReader(async () => { throw new Error('etsy 500'); }); E.shopFresh();
  b = await E.shopBlock(); assert.ok(/couldn't be read/.test(b) && /\[ETSY_LISTINGS\]/.test(b) && !/No listings in any state/.test(b), b);
  // empty shop says so plainly
  E.__test.setReader(async () => []); E.shopFresh();
  assert.ok(/No listings in any state/.test(await E.shopBlock()));
  process.env.ETSY = 'off'; assert.ok(/switched off/.test(await E.shopBlock())); delete process.env.ETSY;

  // A.R.A.'s prompt and shared context carry it; other personas don't
  const src = require('fs').readFileSync(require('path').join(__dirname, '..', 'personaRuntime.js'), 'utf8');
  assert.ok(/toolGroups\.includes\('shops'\)\) sys = `\$\{sys\}\\n\\n\$\{await etsyBlock\(\)\}`/.test(src), 'etsyBlock in A.R.A.\'s turn');
  const sh = require('fs').readFileSync(require('path').join(__dirname, '..', 'routes', 'shared.js'), 'utf8');
  assert.ok(/persona === 'ara'\) parts\.push\(await Promise\.resolve\(\)\.then\(\(\) => d\(\)\.runtime\.etsyBlock/.test(sh));
  assert.ok(!/persona !== 'ara'.*etsyBlock/.test(src));
  assert.ok(/EVERY state/.test(E.ETSY_TOOLS));
  console.log('etsy all states: ok');
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
