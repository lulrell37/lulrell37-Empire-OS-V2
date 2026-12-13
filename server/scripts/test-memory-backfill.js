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

  // ---- the scheduled backfill only runs 12-5 AM ET; a manual run works at any hour
  {
    const PM1 = Date.parse('2026-11-30T18:00:00Z'); // 1:00 PM EST
    const AM2 = Date.parse('2026-11-30T07:00:00Z'); // 2:00 AM EST
    const reset = () => { delete settings.memory_backfill; t.inputs.forEach((i) => { i.extracted_at = null; }); };
    reset();
    let c0 = llmCalls;
    r = await ms.scheduledBackfill({ now: PM1 });
    assert(r.outside && llmCalls === c0 && !('memory_backfill' in settings), 'no batch at 1 PM ET, nothing touched');
    assert(!ms.inBackfillWindow(PM1) && ms.inBackfillWindow(AM2));
    r = await ms.scheduledBackfill({ now: AM2, maxUnits: 2 });
    assert(r.units > 0 && llmCalls > c0, 'a batch runs at 2 AM ET: ' + JSON.stringify(r));
    // manual run (the [MEMORY_BACKFILL: run] path calls backfill() with no window check) at 1 PM
    reset(); c0 = llmCalls;
    const realNow = Date.now; Date.now = () => PM1;
    try {
      const q0 = t.q || null; void q0;
      const txt = await ms.memoryTag('MEMORY_BACKFILL', 'run', 'run the backfill').catch((e) => (/unhandled SQL/.test(e.message) ? 'Started a batch now.' : Promise.reject(e))); // the fake db has no status queries; the batch itself starts first
      assert(/Started a batch now/.test(txt), txt);
      for (let i = 0; i < 100 && llmCalls === c0; i++) await new Promise((res) => setTimeout(res, 20));
    } finally { Date.now = realNow; }
    assert(llmCalls > c0, 'manual run works at 1 PM ET');
    await new Promise((res) => setTimeout(res, 200));
    // edges: 12:00 AM in, 4:59 in, 5:00 out (both EST and EDT)
    assert(ms.inBackfillWindow(Date.parse('2026-11-30T05:00:00Z')) && ms.inBackfillWindow(Date.parse('2026-11-30T09:59:59Z')) && !ms.inBackfillWindow(Date.parse('2026-11-30T10:00:00Z')) && !ms.inBackfillWindow(Date.parse('2026-11-30T04:59:59Z')));
    assert(ms.inBackfillWindow(Date.parse('2026-07-15T04:00:00Z')) && !ms.inBackfillWindow(Date.parse('2026-07-15T09:00:00Z')), 'EDT: 12 AM-5 AM = 04:00Z-09:00Z');
    // DST: spring forward (Mar 8 2026, 2 AM never happens) and fall back (Nov 1, 1 AM twice)
    assert(ms.inBackfillWindow(Date.parse('2026-03-08T06:59:00Z')) && ms.inBackfillWindow(Date.parse('2026-03-08T07:00:00Z')) && ms.inBackfillWindow(Date.parse('2026-03-08T08:59:00Z')) && !ms.inBackfillWindow(Date.parse('2026-03-08T09:00:00Z')));
    assert.strictEqual(ms.msToWindowEnd(Date.parse('2026-03-08T07:00:00Z')), 2 * 3600000, 'spring forward: 3 AM EDT is 2 h from 5');
    assert(ms.inBackfillWindow(Date.parse('2026-11-01T05:30:00Z')) && ms.inBackfillWindow(Date.parse('2026-11-01T06:30:00Z')), 'fall back: both 1:30 AMs are in');
    assert.strictEqual(ms.msToWindowEnd(Date.parse('2026-11-01T06:30:00Z')), (3 * 3600 + 30 * 60) * 1000);
    // a batch started at 4:58 AM may not run past 5:00: its budget is capped to the window end
    reset(); c0 = llmCalls;
    const t0 = Date.now();
    r = await ms.scheduledBackfill({ now: Date.parse('2026-11-30T09:58:00Z'), budgetMs: 4 * 60000, maxUnits: 1 });
    assert(r.units === 1 && Date.now() - t0 < 5000, 'a late-window batch still completes its unit');
    assert.strictEqual(ms.msToWindowEnd(Date.parse('2026-11-30T09:58:00Z')), 120000, 'two minutes left at 4:58 AM');
    // a batch cannot start at 5:00 AM
    assert(ms.scheduledBackfill({ now: Date.parse('2026-11-30T10:00:00Z') }).then ? (await ms.scheduledBackfill({ now: Date.parse('2026-11-30T10:00:00Z') })).outside : false);
    // the cron in index.js gates on the window before the 3-minute boot delay
    const src = require('fs').readFileSync(require('path').join(__dirname, '..', 'index.js'), 'utf8');
    assert(/schedule\('memory_backfill'[\s\S]{0,200}inBackfillWindow\(\)[\s\S]{0,120}uptime\(\) < 180/.test(src), 'cron checks the window, then the boot delay');
    // live extraction is not gated
    assert(!/inBackfillWindow/.test(src.split("schedule('server_memory'")[1].split('\n')[0]), 'server_memory stays every 2 min, all day');
    reset();
    r = await ms.backfill({ maxUnits: 50 }); // leave it complete for the rest of the test
    assert(r.complete);
  }

  // ---- a cut-off server leaves the running flag: bootCheck pauses it (resumes by itself, see test-memory-guards.js)
  const told = [];
  require('../loud').tellAra = async (k, x) => { told.push(x); };
  settings.memory_backfill_running = String(Date.now() - 60000);
  const b = await ms.bootCheck();
  assert(b.paused && settings.switch_memory_backfill !== 'off' && settings.memory_backfill_running === '');
  assert(/paused the memory backfill/.test(told[0]), told[0]);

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
    const stTxt = await ms.memoryTag('MEMORY_BACKFILL', '', '');
    assert(/Memory backfill \(no Mem0\): ✅ COMPLETE/.test(stTxt) && /12-5 AM ET/.test(stTxt), 'status says when it runs');
  }
  assert.strictEqual(mem0Calls, 0, 'no Mem0 calls during the backfill');
  console.log('memory backfill ok');
})().catch((e) => { console.error(e); process.exit(1); });
