// node server/scripts/test-memory-store.js — the server's memory (server/memoryStore.js): inputs saved word for word,
// search vectors filled in for facts without one. Real database (DATABASE_URL), a throwaway persona, fake embeddings.
require('dotenv').config();
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const db = require('../db');
const ms = require('../memoryStore');

const P = 'zz_memtest';
let embedCalls = 0;
ms._set({
  db, roster: { [P]: {} },
  getSetting: async () => null, setSetting: async () => {},
  embedKey: () => 'k',
  fetch: async (url, o) => {
    const { input, dimensions } = JSON.parse(o.body); embedCalls += input.length;
    assert.strictEqual(dimensions, 512);
    return { ok: true, json: async () => ({ data: input.map((_, i) => ({ index: i, embedding: Array(512).fill(i / 10) })) }) };
  },
});

(async () => {
  // Only the two new tables from schema.sql.
  const sql = fs.readFileSync(path.join(__dirname, '..', 'schema.sql'), 'utf8');
  await db.query(sql.slice(sql.indexOf('CREATE TABLE IF NOT EXISTS memory_inputs')));
  const clean = () => Promise.all([db.query('DELETE FROM memories WHERE persona = $1', [P]), db.query('DELETE FROM memory_inputs WHERE persona = $1', [P])]);
  await clean();
  try {
    await ms.recordInput(P, 'YOU: what time is dinner\nA.R.A.: six', { source: 'telegram' });
    const inp = await db.query('SELECT text, meta FROM memory_inputs WHERE persona = $1', [P]);
    assert.strictEqual(inp.rows.length, 1);
    assert.strictEqual(inp.rows[0].meta.source, 'telegram');

    const add = (id, memory, date) => db.query('INSERT INTO memories (persona, mem0_id, memory, date, meta, created_at, updated_at) VALUES ($1, $2, $3, $4, $5, $6, $6)', [P, id, memory, date, '{}', Date.now()]);
    await add('zzm1', 'He is hosting Thanksgiving', '2026-11-25');
    await add('zzm2', 'Gold stops at $10 or more', '2026-11-20');
    let r = await ms.tick();
    assert.strictEqual(r.embedded >= 2, true, JSON.stringify(r));
    const rows = (await db.query('SELECT mem0_id, memory, date, embedding FROM memories WHERE persona = $1 ORDER BY mem0_id', [P])).rows;
    assert.strictEqual(rows[0].date, '2026-11-25');
    assert.strictEqual(rows[0].embedding.length, 512);
    embedCalls = 0;
    r = await ms.tick();
    assert.strictEqual(embedCalls, 0, 'nothing embedded twice');
    assert(/facts/.test(await ms.status()));
    assert.strictEqual(typeof ms.mirrorPersona, 'undefined', 'no Mem0 copy any more');
    assert.deepStrictEqual(ms.splitText('a'.repeat(25), 10).map((x) => x.length), [10, 10, 5]);
    console.log('memory store ok');
  } finally { await clean(); }
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
