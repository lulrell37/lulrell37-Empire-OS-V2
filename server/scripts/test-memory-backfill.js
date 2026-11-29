// node server/scripts/test-memory-backfill.js — the memory backfill (server/memoryStore.js
// backfill()): chunking, alerts skipped, resume after a cut-off, the memory guard stop,
// no Mem0 calls, readiness check. In-memory fake database (no DATABASE_URL needed).
const assert = require('assert');
// No Postgres driver or database needed: the real db module is replaced by a stub.
require.cache[require.resolve('../db')] = { id: 'db', filename: require.resolve('../db'), loaded: true, exports: { query: async () => { throw new Error('stub'); } } };
const ms = require('../memoryStore');

const NOW = Date.parse('2026-11-20T15:00:00Z');
const D = 86400000;
const mkdb = () => {
  const t = { inputs: [], msgs: [], mem: [] };
  let mid = 0;
  const q = async (sql, p = []) => {
    sql = sql.replace(/\s+/g, ' ').trim();
    if (/^SELECT id, persona, text, meta, ts, extracted_at/.test(sql)) return { rows: t.inputs.filter((r) => r.id > p[0]).sort((a, b) => a.id - b.id).slice(0, 1).map((r) => ({ tries: 0, ...r })) };
    if (/^UPDATE memory_inputs SET extracted_at/.test(sql)) { t.inputs.find((r) => r.id === p[1]).extracted_at = p[0]; return { rows: [] }; }
    if (/^UPDATE memory_inputs SET tries/.test(sql)) { t.inputs.find((r) => r.id === p[1]).tries = p[0]; return { rows: [] }; }
    if (/^SELECT id, role, content, ts FROM tg_messages/.test(sql)) {
      return { rows: t.msgs.filter((m) => m.persona === p[0] && (m.ts > p[1] || (m.ts === p[1] && m.id > p[2]))).sort((a, b) => a.ts - b.ts || a.id - b.id).slice(0, p[3]) };
    }
    if (/^SELECT id, mem0_id, memory, date, meta FROM memories WHERE persona = \$1 AND NOT deleted AND \(/.test(sql)) return { rows: [] };
    if (/^INSERT INTO memories/.test(sql)) { const r = { id: ++mid, persona: p[0], memory: p[1], date: p[2], origin: 'server', source_input: p[4], deleted: false, embedding: null }; t.mem.push(r); return { rows: [{ id: r.id }] }; }
    if (/^SELECT id FROM memories WHERE persona/.test(sql)) return { rows: t.mem.filter((r) => r.persona === p[0] && String(r.id) === p[2] && !r.deleted).map((r) => ({ id: r.id })) };
    if (/^UPDATE memories SET deleted = true, superseded_by/.test(sql)) { const r = t.mem.find((x) => x.id === p[2]); r.deleted = true; r.superseded_by = p[0]; return { rows: [] }; }
    if (/^UPDATE memories SET embedding/.test(sql)) { t.mem.find((x) => x.id === p[1]).embedding = p[0]; return { rows: [] }; }
    if (/^SELECT id, memory FROM memories WHERE embedding IS NULL/.test(sql)) return { rows: t.mem.filter((r) => !r.embedding && !r.deleted).slice(0, p[0]) };
    if (/CREATE EXTENSION|ALTER TABLE memories|UPDATE memories SET vec|CREATE INDEX/.test(sql)) throw new Error('no pgvector');
    throw new Error(`fake db: unhandled SQL: ${sql.slice(0, 90)}`);
  };
  return { t, q };
};

(async () => {
  const settings = {};
  const { t, q } = mkdb();
  const allSeen = [];
  let mem0Calls = 0, llmCalls = 0, failLlm = 0, seen = [];
  const mem0 = new Proxy({ splitForMem0: require('../mem0').splitForMem0 }, { get: (o, k) => (k in o ? o[k] : () => { mem0Calls++; throw new Error('Mem0 must not be called'); }) });
  global.fetch = async () => { mem0Calls++; throw new Error('network'); };
  ms._set({
    db: { query: q }, roster: { ara: { name: 'A.R.A.' }, talon: { name: 'T.A.L.O.N.' } }, mem0,
    embedKey: () => '', fetch: async () => { mem0Calls++; throw new Error('no network'); },
    getSetting: async (k) => settings[k] ?? null, setSetting: async (k, v) => { settings[k] = v; },
    llm: async (sys, prompt) => { llmCalls++; seen.push(prompt); allSeen.push(prompt); if (failLlm > 0) { failLlm--; throw new Error('boom'); } return `{"ops":[{"op":"add","fact":"fact ${llmCalls}"}]}`; },
  });

  // ---- chunking
  const rows = [
    { id: 1, ts: NOW, role: 'user', content: 'a'.repeat(60) },
    { id: 2, ts: NOW + 1000, role: 'assistant', content: 'b'.repeat(60) },
    { id: 3, ts: NOW + 2000, role: 'user', content: 'c'.repeat(60) },
    { id: 4, ts: NOW + D, role: 'user', content: 'next day' },
  ];
  const ch = ms.chunkChat('ara', rows, 200);
  assert.strictEqual(ch.length, 3, 'size split + day split');
  assert.deepStrictEqual(ch.map((c) => c.day), ['2026-11-20', '2026-11-20', '2026-11-21']);
  assert.deepStrictEqual(ch[0].last, { ts: NOW + 1000, id: 2 });
  assert(/Mr\. Burrus: a+/.test(ch[0].text) && /A\.R\.A\.: b+/.test(ch[0].text));

  // ---- data: inputs (one before the engine switch, one extracted already), chats with alerts
  t.inputs.push({ id: 1, persona: 'ara', text: 'old input', meta: { date: '2025-01-01' }, ts: 1 },
    { id: 2, persona: 'ara', text: 'already done', meta: {}, ts: 2, extracted_at: 5 },
    { id: 3, persona: 'talon', text: 'newer input', meta: {}, ts: NOW });
  let id = 0;
  const msg = (persona, role, content, ts) => t.msgs.push({ id: ++id, persona, role, content, ts });
  msg('ara', 'user', 'Thanksgiving is at 6 at my house', NOW);
  msg('ara', 'assistant', 'Noted, sir.', NOW + 1000);
  msg('ara', 'assistant', '[SENT ON YOUR OWN, 3:00 PM ET — not a reply to him] gold alert', NOW + 2000);
  msg('ara', 'assistant', '[YOU SENT THIS TO MR. BURRUS THROUGH A.R.A. — T.A.L.O.N.] stop 4215', NOW + 3000);
  msg('ara', 'user', 'Second day talk', NOW + D);
  msg('ara', 'assistant', 'Sure.', NOW + D + 1000);
  msg('talon', 'user', 'Trade gold only', NOW);

  // ---- batch 1 stops after 2 units; resume continues; nothing twice
  let r = await ms.backfill({ maxUnits: 2 });
  assert.strictEqual(r.units, 2); assert.strictEqual(r.inputs, 2, 'old input + newer one? ' + JSON.stringify(r));
  assert(!seen.some((p) => p.includes('already done')), 'an input extractTick already did is skipped');
  assert(seen.some((p) => p.includes('old input')), 'inputs older than memory_engine_since are included');
  assert.strictEqual(settings.memory_backfill_running, '', 'running flag cleared');
  let st = JSON.parse(settings.memory_backfill);
  assert.strictEqual(st.inputsLastId, 3); assert(!st.complete);

  r = await ms.backfill({ maxUnits: 1 });
  assert.strictEqual(r.chunks, 1, 'first chat chunk');
  st = JSON.parse(settings.memory_backfill);
  assert.strictEqual(st.chat.ara.id, 2, 'resume mark is the last message of the chunk');
  const callsBefore = llmCalls;

  // ---- cut off mid-batch (the AI fails on the second chunk): resumes at that chunk, not before
  failLlm = 1;
  seen = [];
  r = await ms.backfill({ maxUnits: 5 });
  st = JSON.parse(settings.memory_backfill);
  assert.strictEqual(st.chat.ara.tries, 1, 'a failed chunk is counted, mark stays');
  assert(!st.chat.ara.done);
  r = await ms.backfill({ maxUnits: 10 });
  assert(r.complete, JSON.stringify(r));
  assert(seen.some((p) => p.includes('Second day talk')) && seen.some((p) => p.includes('Trade gold only')));
  assert(!seen.some((p) => /gold alert|stop 4215/.test(p)), 'desk alerts and pass-offs never reach the extractor');
  assert(allSeen.filter((p) => p.includes('Thanksgiving is at 6')).length === 1, 'a finished chunk is not run twice');
  st = JSON.parse(settings.memory_backfill);
  assert(st.complete && st.chat.ara.done && st.chat.talon.done);
  const total = llmCalls;
  r = await ms.backfill();
  assert(r.skipped && llmCalls === total, 'complete: later runs do nothing');

  // ---- facts are real rows, never erased
  assert(t.mem.length >= 5 && t.mem.every((m) => m.origin === 'server'));

  // ---- the memory guard stops it and it resumes
  delete settings.memory_backfill; // start over
  t.inputs.forEach((i) => { i.extracted_at = null; });
  process.env.MEMORY_MIRROR_MIN_FREE_MB = String(1e9);
  const before = llmCalls;
  r = await ms.backfill({ maxUnits: 5 });
  assert(/stopped to protect the server/.test(r.stopped || ''), JSON.stringify(r));
  assert.strictEqual(llmCalls, before, 'no AI work while memory is short');
  assert.strictEqual(settings.memory_backfill_running, '');
  delete process.env.MEMORY_MIRROR_MIN_FREE_MB;
  r = await ms.backfill({ maxUnits: 50 });
  assert(r.complete && llmCalls > before, 'resumes once there is room');

  // ---- a cut-off server leaves the running flag: bootCheck switches it off
  const told = [];
  require('../loud').tellAra = async (k, x) => { told.push(x); };
  settings.memory_backfill_running = String(Date.now() - 60000);
  const b = await ms.bootCheck();
  assert(b.paused && settings.switch_memory_backfill === 'off' && settings.memory_backfill_running === '');
  assert(/memory backfill off/.test(told[0]), told[0]);

  // ---- readiness: empty-vs-empty is not ready; complete + facts + Mem0 unreadable is
  {
    const f = mkdb();
    const base = f.q;
    const live = () => f.t.mem.filter((m) => !m.deleted);
    f.q = async (sql, p) => {
      sql = sql.replace(/\s+/g, ' ');
      if (/count\(\*\) AS total, count\(\*\) FILTER \(WHERE id <=/.test(sql)) return { rows: [{ total: f.t.inputs.length, done: 0 }] };
      if (/count\(DISTINCT/.test(sql)) return { rows: [] };
      if (/AS live, count\(\*\) AS every/.test(sql)) return { rows: live().length ? [{ persona: 'ara', live: live().length, every: live().length, vecs: 0 }] : [] };
      if (/AS live, count\(\*\) FILTER \(WHERE origin/.test(sql)) return { rows: live().length ? [{ persona: 'ara', live: live().length, own: live().length }] : [] };
      if (/origin = 'mem0'/.test(sql)) return { rows: [] };
      return base(sql, p);
    };
    const bf = { complete: false };
    let m0 = async () => { throw new Error('monthly limit reached'); };
    ms._set({ db: { query: f.q }, roster: { ara: { name: 'A.R.A.' } }, mem0: { apiAll: (...a) => m0(...a), splitForMem0: mem0.splitForMem0 }, embedKey: () => '',
      getSetting: async (k) => (k === 'memory_backfill' ? JSON.stringify({ ...bf, chat: {}, skipped: [], inputsLastId: 0 }) : null), setSetting: async () => {} });
    m0 = async () => [];
    assert(!(await ms.check()).ok, 'empty vs empty (Mem0 readable, nothing anywhere) is not ready');
    m0 = async () => { throw new Error('monthly limit reached'); };
    assert(!(await ms.check()).ok, 'Mem0 unreadable and no facts: not ready');
    f.t.mem.push({ id: 1, persona: 'ara', memory: 'x', origin: 'server', deleted: false });
    let c = await ms.check();
    assert(!c.ok && /isn't ready/.test(c.text), 'facts but backfill not complete: not ready: ' + c.text);
    bf.complete = true;
    c = await ms.check();
    assert(c.ok && c.backfillComplete && /server's own 1/.test(c.text), 'complete + facts + Mem0 unreadable: ready: ' + c.text);
    // and [MEMORY_ENGINE: server] goes through, without switching on its own
    const set = {};
    ms._set({ db: { query: f.q }, roster: { ara: { name: 'A.R.A.' } }, mem0: { apiAll: (...a) => m0(...a), splitForMem0: mem0.splitForMem0 }, embedKey: () => '',
      getSetting: async (k) => (k === 'memory_backfill' ? JSON.stringify({ complete: true, chat: {}, skipped: [], inputsLastId: 0 }) : set[k] ?? null), setSetting: async (k, v) => { set[k] = v; } });
    assert(/only on his own message/.test(await ms.memoryTag('MEMORY_ENGINE', 'server', '')));
    assert(/✓ every persona now uses/.test(await ms.memoryTag('MEMORY_ENGINE', 'server', 'switch memory to the server')));
    assert(/Memory backfill \(no Mem0\): ✅ COMPLETE/.test(await ms.memoryTag('MEMORY_BACKFILL', '', '')));
  }
  assert.strictEqual(mem0Calls, 0, 'no Mem0 calls during the backfill');
  console.log('memory backfill ok');
})().catch((e) => { console.error(e); process.exit(1); });
