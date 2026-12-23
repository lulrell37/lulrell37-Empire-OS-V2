// node server/scripts/test-money-fix.js — correcting the money log (moneyFix.js): on his order only, one entry at a time, always undoable.
process.env.DATABASE_URL = process.env.DATABASE_URL || 'postgres://x@localhost/x';
const assert = require('assert'), ss = require('../syncStore'), J = require('../intentJudge'), PT = require('../personaTools');
const store = {}; let rev, yes = true, seen = [];
ss.getSetting = async (k, d) => (k in store ? store[k] : d); ss.setSetting = async (k, v) => { store[k] = v; };
ss.syncedRows = async (t) => (t === 'revenue' ? rev.map((r) => ({ ...r })) : [{ business: 'Empire Digital' }, { business: 'Upwork Freelance Income' }]);
ss.upsertSyncRow = async (t, id, d) => { rev = [...rev.filter((r) => r.sync_id !== id), { ...d, sync_id: id }]; };
PT.deleteSyncRow = async (t, id) => { rev = rev.filter((r) => r.sync_id !== id); };
J.orders = async (spot, asked, a, o) => { seen.push(o.context); return yes; };
assert.strictEqual(typeof require('../routes/chat').thread, 'function', 'the real chat reader is there to be stood in for');   // 2026-12-23: it wasn't, and this stand-in hid it
require('../routes/chat').thread = async () => [{ role: 'assistant', content: 'Want me to take the doubled Replit charge out?' }];
const M = require('../moneyFix'), D = ss.todayET(), E = (id, amount, type, business, note, x = {}) => ({ sync_id: id, amount, type, business, note: `auto · ${note}`, date: D, auto: true, ...x });
const reset = () => { rev = [E('aaaaaa11-x', 21.19, 'expense', 'Empire Digital', 'Google Play · Replit Core'), E('aaaaaa22-x', 21.19, 'expense', 'Empire Digital', 'Cash App · Replit Core via Google Play', { source_email: 'mail1' }), E('bbbbbb33-x', 10.59, 'income', 'Upwork Freelance Income', 'Upwork · Payment received')]; yes = true; for (const k of Object.keys(store)) delete store[k]; };
const run = (n, a, asked = 'fix the bad numbers') => M.tag(n, a, { asked, persona: 'atlas' });
(async () => {
  reset(); let t = await run('MONEY_LOG', 'replit'); assert(/2 entries/.test(t) && /\[aaaaaa1\]/.test(t) && /\[aaaaaa2\]/.test(t), t);
  // the real December mistakes
  t = await run('MONEY_FIX', 'aaaaaa2 | remove | same Replit Core charge, emailed by Cash App and Google Play'); assert(/✓ fix 1: taken out/.test(t) && /\$10\.59 in, \$21\.19 out/.test(t), t); assert.strictEqual(rev.length, 2);
  assert(JSON.parse(store.money_sweep_seen).includes('mail1'), 'its email is never logged again');
  t = await run('MONEY_FIX', 'bbbbbb | type=out; note=Upwork connects bought | he said they bought credits, no job was paid'); assert(/✓ fix 2/.test(t) && /\$0\.00 in, \$31\.78 out/.test(t), t); assert.strictEqual(rev.find((r) => r.sync_id[0] === 'b').type, 'expense');
  t = await run('MONEY_UNDO', '1'); assert(/✓ fix 1 undone/.test(t)); assert.strictEqual(rev.length, 3); assert.strictEqual(rev.find((r) => r.sync_id === 'aaaaaa22-x').source_email, 'mail1', 'back whole');
  assert(/already undone/.test(await run('MONEY_UNDO', '1'))); assert(/✓ fix 2 undone/.test(await run('MONEY_UNDO', 'last'))); assert(/nothing to undo/.test(await run('MONEY_UNDO', '')));
  // refusals change nothing
  reset(); const before = JSON.stringify(rev);
  for (const a of ['aaaaaa | remove | which one?', 'zzzzzz | remove | not there', 'aaaaaa1 | remove', 'aaaaaa1 | amount=-5 | wrong sign', 'aaaaaa1 | amount=abc | nope nope', 'aaaaaa1 | business=Nope Inc | moved it', 'aaaaaa1 | date=2026-02-31 | bad date', 'aaaaaa1 | date=2099-01-01 | future', 'aaaaaa1 | owner=me | what is this', 'aaaaaa1 |  | nothing given']) { t = await run('MONEY_FIX', a); assert(/NOT done/.test(t), a + ' -> ' + t); }
  yes = false; assert(/NOT done/.test(await run('MONEY_FIX', 'aaaaaa1 | remove | doubled charge'))); yes = true;
  assert(/NOT done/.test(await run('MONEY_FIX', 'aaaaaa1 | remove | doubled charge', ''))); assert(/NOT done/.test(await run('MONEY_FIX', 'aaaaaa1 | remove | doubled charge', '[SENT ON YOUR OWN, 9 AM ET] fix it')));
  assert.strictEqual(JSON.stringify(rev), before); assert(seen.some((c) => /Want me to take the doubled/.test(c)), 'a yes is read against her offer');
  // two at once both stay undoable; a failed write is not listed as a fix
  await Promise.all([run('MONEY_FIX', 'aaaaaa1 | amount=20 | one'), run('MONEY_FIX', 'aaaaaa1 | amount=20 | first test'), run('MONEY_FIX', 'bbbbbb | business=personal | second test')]); assert.strictEqual((await M.load()).list.length, 2);
  assert(/undo that one first|undone/.test(await run('MONEY_UNDO', '1')));
  const up = ss.upsertSyncRow; ss.upsertSyncRow = async () => { throw new Error('db down'); }; assert(/NOT done, db down/.test(await run('MONEY_FIX', 'aaaaaa2 | amount=5 | testing failure'))); ss.upsertSyncRow = up; assert.strictEqual((await M.load()).list.length, 2);
  assert(require('fs').readFileSync(require('path').join(__dirname, '../routes/shared.js'), 'utf8').includes("'MONEY_FIX'")); assert(/MONEY_FIX/.test(await require('../execTeam').block('atlas')) && /MONEY_FIX/.test(await require('../execTeam').block('ara')));
  console.log('ALL PASS'); process.exit(0);
})().catch((e) => { console.error('FAIL', e); process.exit(1); });
