// node server/scripts/test-newest-word.js — what he says while A.R.A. works counts before she acts, and she knows how a Printify sale is paid (owner, 2026-12-22).
const assert = require('assert'); process.env.DATABASE_URL = process.env.DATABASE_URL || 'postgres://x:x@127.0.0.1:1/x';
const A = require('../araDesk'), B = require('../blessedShop'); let verdict = 'CHANGES', asks = []; const saved = { v: '[]' };
A._setDeps({ store: { get: async () => saved.v, set: async (v) => { saved.v = v; } }, choose: async (s, sys, u, labels, { fallback }) => { asks.push(u); return verdict || fallback; } });
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
(async () => {
  // the real one: "We don't need Stripe" goes to the background; he takes it back; the order must not go out
  let go; const gate = new Promise((r) => { go = r; }); const out = []; let hold;
  const r = await A.converse({ text: "We don't need Stripe. It goes through Printify.", late: async (x) => out.push(x), turn: async ({ onDoing }) => { const o = onDoing(); await gate; hold = await A.changed(o.id, "We don't need Stripe. It goes through Printify.", '[RELAY_TO: jarvis | Cancel any Stripe Checkout plan]'); const again = await A.changed(o.id, 'x', '[RELAY_TO: jarvis | y]'); return { text: 'done', again }; } });
  assert.ok(r.passed); const front = await A.converse({ text: 'Actually, I recant my last statement. We might need Stripe.', late: async () => {}, turn: async () => ({ text: 'Understood.' }) }); assert.strictEqual(front.text, 'Understood.');
  go(); await wait(50);
  assert.match(hold, /NOTHING IN THAT REPLY RAN[\s\S]*I recant my last statement[\s\S]*Taken back = send nothing/); assert.match(asks[0], /We don't need Stripe[\s\S]*recant[\s\S]*RELAY_TO: jarvis/); assert.strictEqual(out[0].again, '', 'held once, not forever'); assert.strictEqual(asks.length, 1);
  // something unrelated never holds it; nothing said = no call; no judge = held (one more round, never a wrong order); a finished turn is left alone
  const run = async (v, extra) => { verdict = v; asks = []; const id = A.begin('order the thing'); if (extra) await A.converse({ text: extra, late: async () => {}, turn: async () => ({ text: 'ok' }) }); const h = await A.changed(id, 'order the thing', '[X]'); A.end(id); return h; };
  assert.strictEqual(await run('SAME', 'what is the weather'), ''); assert.strictEqual(await run('CHANGES', ''), ''); assert.strictEqual(asks.length, 0); assert.match(await run(null, 'wait, not that one'), /HOLD/); assert.strictEqual(await A.changed(9999, 'a', 'b'), '');
  // the wiring, and the facts are in front of both of them every turn
  const src = require('fs').readFileSync(require('path').join(__dirname, '../personaRuntime.js'), 'utf8'); assert.ok(src.indexOf("araDesk').changed(sink.passed.id") < src.indexOf('await Promise.all(tags.map(one))')); assert.match(src, /HIS NEWEST WORD WINS/); assert.strictEqual((src.match(/blessedShop'\)\.SELLING_FACTS/g) || []).length, 2); assert.strictEqual((src.match(/blessedShop'\)\.CHECK_FIRST/g) || []).length, 2);
  assert.match(B.SELLING_FACTS, /can NOT take the customer's money[\s\S]*Pop-Up Store/); assert.match(B.CHECK_FIRST, /Never turn a wrong fact into an order/);
  console.log('his newest word wins: all pass'); process.exit(0);
})().catch((e) => { console.log(e); process.exit(1); });
