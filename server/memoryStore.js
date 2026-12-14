// The server's own copy of every memory, alongside Mem0 (step 1 of moving memory onto
// the server; owner, 2026-11-27: "push it and start step 1"). Nothing reads from it
// yet, so Mem0 stays the memory every persona uses; this makes sure nothing in it
// exists only at Mem0.
//
//   memory_inputs: everything the server hands Mem0 to remember (mem0Remember), word
//     for word, saved first, even with no Mem0 key or when Mem0 refuses it. The app's
//     own adds go from the phone straight to Mem0; the mirror below picks those up.
//   memories: Mem0's extracted facts for every persona, copied every 6 h (:20,
//     `MEMORY_MIRROR=off`, spoken switch `memory_mirror`) and kept up to date by Mem0's
//     id, each with a 512-number search vector (OpenAI text-embedding-3-small,
//     OPENAI_API_KEY; without it the facts are copied and vectors wait). Step 2 adds
//     the search and switches the personas over.
// A failure logs `memory mirror failed: …` for the sentinel (SCHEDULED).
// node server/scripts/test-memory-store.js.
const EMBED_MODEL = 'text-embedding-3-small';
const EMBED_DIMS = 512;
const EMBED_BATCH = 100;

let deps = null;
const d = () => ({
  db: require('./db'), mem0: require('./mem0'), roster: require('./personas').ROSTER,
  embedKey: () => process.env.OPENAI_API_KEY || '', fetch: (...a) => fetch(...a),
  getSetting: (...a) => require('./syncStore').getSetting(...a),
  setSetting: (...a) => require('./syncStore').setSetting(...a),
  llm: (system, prompt, opts) => require('./llm').claudeText(system, prompt, opts),
  ...(deps || {}),
});

const today = () => new Date().toLocaleDateString('en-CA', { timeZone: 'America/New_York' });

// Saved before Mem0 ever sees it. Never throws.
async function recordInput(persona, text, meta = {}) {
  const t = String(text || '').trim();
  if (!persona || !t) return;
  // One retry: a blip in the database must not be what keeps a message out of the server's own memory.
  for (let i = 0; i < 2; i++) {
    try {
      await d().db.query('INSERT INTO memory_inputs (persona, text, meta, ts) VALUES ($1, $2, $3, $4)',
        [persona, t, JSON.stringify({ date: today(), ...meta }), Date.now()]);
      return;
    } catch (e) {
      console.error('memory mirror failed: saving an input:', e.message);
      if (i === 0) await new Promise((r) => setTimeout(r, 1500));
    }
  }
}

// texts -> vectors (null when there's no key). Throws on an API error.
async function embed(texts) {
  const key = d().embedKey();
  if (!key || !texts.length) return null;
  const res = await d().fetch('https://api.openai.com/v1/embeddings', {
    method: 'POST',
    headers: { Authorization: `Bearer ${key}`, 'content-type': 'application/json' },
    body: JSON.stringify({ model: EMBED_MODEL, input: texts.map((t) => String(t).slice(0, 8000)), dimensions: EMBED_DIMS }),
  });
  if (!res.ok) throw new Error(`embeddings ${res.status}: ${(await res.text()).slice(0, 160)}`);
  const j = await res.json();
  return (j.data || []).sort((a, b) => a.index - b.index).map((x) => x.embedding);
}

const factDate = (f) => {
  const md = f && f.metadata && /^\d{4}-\d{2}-\d{2}/.test(String(f.metadata.date || '')) ? String(f.metadata.date).slice(0, 10) : '';
  return md || String((f && (f.created_at || f.updated_at)) || '').slice(0, 10) || null;
};

// One persona's Mem0 facts -> memories (new ones added, changed text updated; a
// changed fact gets a fresh vector). -> { seen, added, changed }
// With the server's memory on, facts Mem0 made from the server's own adds
// (metadata.via 'server') are skipped: the server made its own from the same text.
// The app's direct adds (an older APK) still come over.
async function mirrorPersona(persona) {
  // Everything, no cap: the copy has to be complete before step 2 can rely on it.
  const serverOn = await useServer();
  let added = 0, changed = 0, seen = 0;
  // One page at a time: holding every fact of every persona at once ran the VM out
  // of memory 5 min after boot (2026-11-27 9:45 AM ET).
  const take = async (facts) => {
    memoryRoom(); // throws when the server is short of memory: the copy stops, resumes next run
    seen += facts.length;
    for (const f of facts) {
      const memory = String((f && f.memory) || '').trim();
      if (!f || !f.id || !memory) continue;
      if (serverOn && f.metadata && f.metadata.via === 'server') continue;
      const { rows } = await d().db.query(
        `INSERT INTO memories (persona, mem0_id, memory, date, meta, created_at, updated_at)
         VALUES ($1, $2, $3, $4, $5, $6, $6)
         ON CONFLICT (mem0_id) DO ${serverOn ? 'NOTHING' : `UPDATE SET memory = EXCLUDED.memory, date = EXCLUDED.date, meta = EXCLUDED.meta, updated_at = EXCLUDED.updated_at,
           embedding = CASE WHEN memories.memory = EXCLUDED.memory THEN memories.embedding ELSE NULL END
         WHERE memories.memory IS DISTINCT FROM EXCLUDED.memory OR memories.date IS DISTINCT FROM EXCLUDED.date`}
         RETURNING (xmax = 0) AS inserted`,
        [persona, String(f.id), memory, factDate(f), JSON.stringify({ categories: f.categories || [], metadata: f.metadata || {} }), Date.now()],
      );
      if (rows[0]) rows[0].inserted ? added++ : changed++;
    }
  };
  const rest = await d().mem0.apiAll(persona, { max: Infinity, onPage: take });
  if (rest && rest.length) await take(rest);
  return { seen, added, changed };
}

// The copy never runs the server out of memory (2026-11-27: the VM went down 5 min
// after boot, during the first copy). Under MEMORY_MIRROR_MIN_FREE_MB (400) free, or
// the process past MEMORY_MIRROR_MAX_RSS_MB (900), the copy stops where it is; facts
// are upserted, so the next run carries on.
function memoryRoom() {
  const os = require('os');
  const freeMb = Math.round(os.freemem() / 1048576), rssMb = Math.round(process.memoryUsage().rss / 1048576);
  const minFree = Number(process.env.MEMORY_MIRROR_MIN_FREE_MB) || 400, maxRss = Number(process.env.MEMORY_MIRROR_MAX_RSS_MB) || 900;
  if (freeMb < minFree || rssMb > maxRss) throw new Error(`stopped to protect the server: ${freeMb} MB free, process at ${rssMb} MB`);
}

// Vectors for every fact that has none yet. -> count embedded
async function embedMissing({ max = 2000 } = {}) {
  if (!d().embedKey()) return 0;
  let done = 0;
  while (done < max) {
    const { rows } = await d().db.query('SELECT id, memory FROM memories WHERE embedding IS NULL ORDER BY id LIMIT $1', [EMBED_BATCH]);
    if (!rows.length) break;
    const vecs = await embed(rows.map((r) => r.memory));
    if (!vecs || vecs.length !== rows.length) throw new Error('embeddings came back short');
    for (let i = 0; i < rows.length; i++) await setVector(rows[i].id, vecs[i]);
    memoryRoom();
    done += rows.length;
  }
  return done;
}

async function tick({ force = false, now = Date.now() } = {}) {
  if (String(process.env.MEMORY_MIRROR || '').toLowerCase() === 'off') return { skipped: 'MEMORY_MIRROR=off' };
  if (!d().mem0.mem0Enabled()) return { skipped: 'no MEM0_API_KEY: only the inputs are being saved' };
  if (!force) { const g = await guardGate('mirror', now); if (g.blocked) return { skipped: g.why, paused: true }; }
  const out = { personas: 0, seen: 0, added: 0, changed: 0, embedded: 0, failed: [] };
  // Crash-loop breaker: marked while a copy runs, cleared when it ends. A mark left by
  // a server that went down mid-copy is found at the next boot (bootCheck).
  await d().setSetting('memory_mirror_running', String(Date.now())).catch(() => {});
  try {
  for (const id of Object.keys(d().roster)) {
    try {
      const r = await mirrorPersona(id);
      out.personas++; out.seen += r.seen; out.added += r.added; out.changed += r.changed;
    } catch (e) { out.failed.push(`${id}: ${e.message}`); }
  }
  // A fact whose text changed lost its vector above; clear its indexed copy too.
  if (await vectorReady()) await d().db.query('UPDATE memories SET vec = NULL WHERE embedding IS NULL AND vec IS NOT NULL').catch(() => {});
  try { out.embedded = await embedMissing(); } catch (e) { out.failed.push(`vectors: ${e.message}`); }
  } finally { await d().setSetting('memory_mirror_running', '').catch(() => {}); }
  await guardClean('mirror');
  if (out.failed.length) console.error(`memory mirror failed: ${out.failed.join('; ').slice(0, 400)}`);
  if (!d().embedKey()) out.note = 'no OPENAI_API_KEY: facts copied, search vectors wait';
  return out;
}

async function status() {
  const { rows } = await d().db.query(`SELECT
      (SELECT count(*) FROM memory_inputs) AS inputs,
      (SELECT count(*) FROM memories) AS facts,
      (SELECT count(*) FROM memories WHERE embedding IS NOT NULL) AS vectors,
      (SELECT max(updated_at) FROM memories) AS last`);
  const r = rows[0] || {};
  return `Server memory copy: ${r.facts || 0} facts (${r.vectors || 0} searchable), ${r.inputs || 0} saved inputs${r.last ? `, last copied ${new Date(Number(r.last)).toLocaleString('en-US', { timeZone: 'America/New_York' })} ET` : ''}.`;
}


// ---------------------------------------------------------------------------
// Step 2: the server's own memory (owner, 2026-11-27: "yes start on step 2").
// app_settings.memory_engine: 'mem0' (default, Mem0 answers every search) or
// 'server' (this file does: search, the whole history, and pulling facts out of
// each exchange). Mem0 still gets every add either way, as the safety net, until
// its key is removed. [MEMORY_ENGINE: server|mem0] (J.A.R.V.I.S., his own message)
// flips it; [MEMORY_CHECK] compares the copy with Mem0 before he does.
// Facts are never deleted: one that's replaced or contradicted is kept, marked
// superseded (deleted = true, superseded_by), so nothing is ever lost.

let engineCache = { at: 0, v: 'mem0' };
let engineSeen = false; // engine() has read the setting at least once in this process
async function engine() {
  if (Date.now() - engineCache.at < 30000) return engineCache.v;
  const env = String(process.env.MEMORY_ENGINE || '').toLowerCase();
  // A failed read keeps the engine last read (a database blip must not flip the server engine to Mem0).
  let failed = false;
  let v = env === 'server' || env === 'mem0' ? env : String((await d().getSetting('memory_engine').catch(() => { failed = true; return null; })) || 'mem0').toLowerCase();
  if (failed && engineSeen) return engineCache.v;
  if (v !== 'server') v = 'mem0';
  engineCache = { at: Date.now(), v };
  engineSeen = true;
  return v;
}
// The engine as last read, without waiting (null = not read yet in this process). For sync
// callers like personaRuntime.memoryLine; runPersonaTurn reads engine() first each turn.
function engineNow() { return engineSeen ? engineCache.v : null; }
async function useServer() { return (await engine()) === 'server'; }
async function setEngine(v) {
  const next = String(v || '').toLowerCase() === 'server' ? 'server' : 'mem0';
  await d().setSetting('memory_engine', next);
  if (next === 'server') {
    // Exchanges before this moment were already turned into facts by Mem0 (and
    // copied); only newer ones are pulled out here.
    const prev = Number(await d().getSetting('memory_engine_since').catch(() => 0)) || 0;
    if (!prev) await d().setSetting('memory_engine_since', String(Date.now()));
  }
  engineCache = { at: 0, v: next };
  return next;
}

// pgvector when the database has it (fast, indexed); otherwise vectors are compared
// in code. Checked once per process.
let vecReady = null;
async function vectorReady() {
  if (vecReady !== null) return vecReady;
  try {
    await d().db.query('CREATE EXTENSION IF NOT EXISTS vector');
    await d().db.query(`ALTER TABLE memories ADD COLUMN IF NOT EXISTS vec vector(${EMBED_DIMS})`);
    await d().db.query('UPDATE memories SET vec = embedding::vector WHERE vec IS NULL AND embedding IS NOT NULL');
    await d().db.query('CREATE INDEX IF NOT EXISTS memories_vec_idx ON memories USING hnsw (vec vector_cosine_ops)');
    vecReady = true;
  } catch (e) {
    console.warn(`server memory: no pgvector (${e.message}); searching in code`);
    vecReady = false;
  }
  return vecReady;
}
async function setVector(id, v) {
  await d().db.query('UPDATE memories SET embedding = $1 WHERE id = $2', [v, id]);
  if (await vectorReady()) await d().db.query('UPDATE memories SET vec = embedding::vector WHERE id = $1', [id]);
}

const asFact = (r, score) => ({
  id: String(r.mem0_id || `s${r.id}`), memory: r.memory, score,
  metadata: { ...((r.meta && r.meta.metadata) || {}), date: r.date || undefined },
  categories: (r.meta && r.meta.categories) || [], created_at: r.date || '',
});
const cosine = (a, b) => { let x = 0, y = 0, z = 0; for (let i = 0; i < a.length; i++) { x += a[i] * b[i]; y += a[i] * a[i]; z += b[i] * b[i]; } return y && z ? x / Math.sqrt(y * z) : 0; };
const STOPW = new Set('what when where which about that this with from have your were they them then than there their tell know does just like into over more some also been would could should'.split(' '));

// Same shape as Mem0's search results.
async function search(persona, query, { topK = 16, threshold = 0.05 } = {}) {
  const q = String(query || '').trim();
  if (!persona || !q) return [];
  const vec = d().embedKey() ? (await embed([q.slice(0, 8000)]).catch((e) => { console.error(`server memory failed: query vector: ${e.message}`); return null; })) : null;
  if (vec && vec[0]) {
    if (await vectorReady()) {
      const { rows } = await d().db.query(
        `SELECT id, mem0_id, memory, date, meta, 1 - (vec <=> $2::vector) AS score FROM memories
         WHERE persona = $1 AND NOT deleted AND vec IS NOT NULL ORDER BY vec <=> $2::vector LIMIT $3`,
        [persona, `[${vec[0].join(',')}]`, topK]);
      const hits = rows.filter((r) => Number(r.score) >= threshold).map((r) => asFact(r, Number(r.score)));
      if (hits.length) return hits;
    } else {
      const { rows } = await d().db.query('SELECT id, mem0_id, memory, date, meta, embedding FROM memories WHERE persona = $1 AND NOT deleted AND embedding IS NOT NULL', [persona]);
      const hits = rows.map((r) => ({ r, s: cosine(vec[0], r.embedding) })).filter((x) => x.s >= threshold)
        .sort((a, b) => b.s - a.s).slice(0, topK).map((x) => asFact(x.r, x.s));
      if (hits.length) return hits;
    }
  }
  // No vectors (no key, or none made yet): the facts sharing the most words.
  const words = [...new Set(q.toLowerCase().match(/[a-z0-9]{4,}/g) || [])].filter((w) => !STOPW.has(w)).slice(0, 8);
  if (!words.length) return [];
  const { rows } = await d().db.query(
    `SELECT id, mem0_id, memory, date, meta FROM memories WHERE persona = $1 AND NOT deleted AND (${words.map((_, i) => `memory ILIKE $${i + 2}`).join(' OR ')}) LIMIT 500`,
    [persona, ...words.map((w) => `%${w}%`)]);
  return rows.map((r) => ({ r, n: words.filter((w) => r.memory.toLowerCase().includes(w)).length }))
    .sort((a, b) => b.n - a.n || String(b.r.date || '').localeCompare(String(a.r.date || ''))).slice(0, topK)
    .map((x) => asFact(x.r, x.n / words.length));
}

// Every current fact, newest first by date (same shape as Mem0's list). No cap by default.
async function all(persona, { max = Infinity } = {}) {
  const { rows } = await d().db.query(
    `SELECT id, mem0_id, memory, date, meta FROM memories WHERE persona = $1 AND NOT deleted ORDER BY date DESC NULLS LAST, id DESC${Number.isFinite(max) ? ` LIMIT ${Math.max(1, max | 0)}` : ''}`, [persona]);
  return rows.map((r) => asFact(r));
}

// Pulling facts out of one exchange: one AI call, given the related facts it may
// update. JSON back: {"ops":[{"op":"add","fact":"…"},{"op":"update","id":12,"fact":"…"},{"op":"remove","id":7}]}.
const EXTRACT_SYSTEM = `You keep the long-term memory of one persona on Mr. Burrus's team (his AI assistants). Read the new text and write down every durable fact worth remembering about him, his life, his businesses, his people, his plans, decisions, preferences, commitments, dates and numbers. Write each fact as one short third-person sentence ("He is hosting Thanksgiving at 6 PM at his house."), keeping every name, number, date, time, place and amount exactly. One fact per thing: split a message about five things into five facts. Skip small talk and anything that only matters for a few minutes.
Lines from a persona, a desk alert or anything marked NOT his words are not his decisions: record them as what that persona said or reported ("T.A.L.O.N. reported a gold stop at 4215"), never as his choice.
You also get EXISTING facts that may be related, each with an id. If the new text changes one (a new time, a different decision), "update" it with the full corrected fact. If it shows one is no longer true, "remove" it (it is kept on record as superseded, never lost). Never add a fact that is already there in other words.
Reply with JSON only: {"ops":[{"op":"add","fact":"..."},{"op":"update","id":12,"fact":"..."},{"op":"remove","id":7}]}. Nothing worth keeping: {"ops":[]}.`;

// Complete {...} objects inside the "ops" array, string-aware, so a reply cut off
// mid-fact (token limit) or with one broken op still yields every op before the break.
function salvageOps(t) {
  const m = /"ops"\s*:\s*\[/.exec(t);
  if (!m) return [];
  const out = [];
  let i = m.index + m[0].length, depth = 0, start = -1, inStr = false, esc = false;
  for (; i < t.length; i++) {
    const c = t[i];
    if (inStr) { if (esc) esc = false; else if (c === '\\') esc = true; else if (c === '"') inStr = false; continue; }
    if (c === '"') { inStr = true; continue; }
    if (c === '{') { if (depth === 0) start = i; depth++; }
    else if (c === '}') {
      if (depth > 0 && --depth === 0 && start >= 0) { try { out.push(JSON.parse(t.slice(start, i + 1))); } catch { /* skip this op */ } start = -1; }
    } else if (c === ']' && depth === 0) break;
  }
  return out;
}

function parseOps(text) {
  const t = String(text || '');
  const s = t.indexOf('{'), e = t.lastIndexOf('}');
  if (s < 0 || e <= s) throw new Error('no JSON in the reply');
  let ops;
  try {
    const j = JSON.parse(t.slice(s, e + 1));
    ops = Array.isArray(j.ops) ? j.ops : [];
  } catch (err) {
    ops = salvageOps(t.slice(s));
    if (!ops.length && !/"ops"\s*:\s*\[\s*\]/.test(t)) throw err;
    console.warn(`server memory: reply was not clean JSON (${err.message}); kept ${ops.length} complete fact change(s)`);
  }
  return ops.filter((o) => o && ['add', 'update', 'remove'].includes(o.op));
}

async function addFact(persona, fact, date, inputId) {
  // The same fact already on record (a retried input whose first try added some facts before it failed) is
  // never stored twice.
  const dup = await d().db.query('SELECT id FROM memories WHERE persona = $1 AND memory = $2 AND NOT deleted LIMIT 1', [persona, fact]);
  if (dup && dup.rows && dup.rows[0]) return dup.rows[0].id;
  const { rows } = await d().db.query(
    "INSERT INTO memories (persona, memory, date, meta, origin, source_input, created_at, updated_at) VALUES ($1, $2, $3, $4, 'server', $5, $6, $6) RETURNING id",
    [persona, fact, date, JSON.stringify({ metadata: { date } }), inputId, Date.now()]);
  return rows[0].id;
}

// The one place a text becomes facts (extractTick for new inputs, backfill for the
// history). { persona, text, date, id } -> { added, updated, removed }
async function extractText(row) {
  const date = row.date || today();
  const related = (await search(row.persona, row.text, { topK: 12, threshold: 0.3 }).catch(() => []));
  const ids = new Map();
  const existing = related.map((f, i) => { ids.set(i + 1, f.id); return `${i + 1}. (${(f.metadata && f.metadata.date) || ''}) ${f.memory}`; }).join('\n');
  const { splitForMem0 } = d().mem0;
  const pieces = splitForMem0 ? splitForMem0(row.text, 30000) : [row.text];
  const out = { added: 0, updated: 0, removed: 0 };
  for (const piece of pieces) {
    const reply = await d().llm(EXTRACT_SYSTEM, `PERSONA: ${row.persona}\nDATE: ${date}\n\nEXISTING FACTS (ids for update/remove):\n${existing || '(none)'}\n\nNEW TEXT:\n${piece}`, { maxTokens: 4000 });
    for (const o of parseOps(reply)) {
      const fact = String(o.fact || '').replace(/\s+/g, ' ').trim();
      const target = o.id != null ? ids.get(Number(o.id)) : null;
      const oldId = target ? (await d().db.query('SELECT id FROM memories WHERE persona = $1 AND (mem0_id = $2 OR id::text = $3) AND NOT deleted LIMIT 1', [row.persona, target, String(target).replace(/^s/, '')])).rows[0] : null;
      if (o.op === 'add' && fact) {
        const id = await addFact(row.persona, fact, date, row.id); out.added++;
        const v = await embed([fact]).catch(() => null); if (v && v[0]) await setVector(id, v[0]);
      } else if (o.op === 'update' && fact && oldId) {
        const id = await addFact(row.persona, fact, date, row.id);
        if (String(id) === String(oldId.id)) continue; // the "new" wording is the old fact: keep it, never delete the only copy
        await d().db.query('UPDATE memories SET deleted = true, superseded_by = $1, updated_at = $2 WHERE id = $3', [id, Date.now(), oldId.id]);
        const v = await embed([fact]).catch(() => null); if (v && v[0]) await setVector(id, v[0]);
        out.updated++;
      } else if (o.op === 'remove' && oldId) {
        await d().db.query('UPDATE memories SET deleted = true, updated_at = $1 WHERE id = $2', [Date.now(), oldId.id]);
        out.removed++;
      }
    }
  }
  return out;
}
const extractOne = (row) => extractText({ persona: row.persona, text: row.text, date: row.meta && row.meta.date, id: row.id });

// Every saved input since the switch that hasn't been pulled apart yet, oldest
// first, a few at a time. Runs on each new input and every 2 minutes, so one cut
// off by a restart is picked up again. A failed one is retried on the next pass
// (up to 5 tries, then logged and left on record, never dropped silently).
let extracting = false;
let lastRevive = 0;
async function extractTick({ max = 20 } = {}) {
  if (!(await useServer()) || extracting) return { skipped: true };
  extracting = true;
  const out = { done: 0, failed: 0, added: 0, updated: 0, removed: 0 };
  try {
    const since = Number(await d().getSetting('memory_engine_since').catch(() => 0)) || 0;
    const { rows } = await d().db.query('SELECT id, persona, text, meta, tries FROM memory_inputs WHERE extracted_at IS NULL AND ts >= $1 AND COALESCE(tries, 0) < 5 ORDER BY id LIMIT $2', [since, max]);
    // An outage (credits, Claude down) used up all 5 tries of every input in ~10 minutes, and they were never looked at
    // again. Once an hour, inputs from the last week that ran out of tries get another round.
    if (!rows.length && Date.now() - lastRevive > 3600e3) {
      lastRevive = Date.now();
      const rv = await d().db.query('UPDATE memory_inputs SET tries = 0 WHERE extracted_at IS NULL AND COALESCE(tries, 0) >= 5 AND ts >= $1 AND ts >= $2', [since, Date.now() - 7 * 86400e3]);
      if (rv && rv.rowCount) console.error(`server memory failed: ${rv.rowCount} input(s) that ran out of tries are being retried`);
    }
    for (const r of rows) {
      try {
        const x = await extractOne(r);
        await d().db.query('UPDATE memory_inputs SET extracted_at = $1 WHERE id = $2', [Date.now(), r.id]);
        out.done++; out.added += x.added; out.updated += x.updated; out.removed += x.removed;
      } catch (e) {
        out.failed++;
        await d().db.query('UPDATE memory_inputs SET tries = COALESCE(tries, 0) + 1 WHERE id = $1', [r.id]).catch(() => {});
        console.error(`server memory failed: pulling facts from input #${r.id} (${r.persona}, try ${(r.tries || 0) + 1} of 5): ${e.message}`);
      }
    }
  } finally { extracting = false; }
  return out;
}
let kickTimer = null;
function kick() {
  if (kickTimer) return;
  kickTimer = setTimeout(() => { kickTimer = null; extractTick().catch((e) => console.error(`server memory failed: ${e.message}`)); }, 3000);
  if (kickTimer.unref) kickTimer.unref();
}

// ---------------------------------------------------------------------------
// Backfill: the server's own memory made from data the server already has, with NO
// Mem0 calls (owner, 2026-11-29: Mem0 ran out of monthly reads, so the 6-hourly copy
// copies nothing and `memories` was empty). Sources: every memory_inputs row (also the
// ones older than memory_engine_since, which extractTick skips) and his direct
// conversations in tg_messages (server/chatFilter.js keeps only him and that persona's
// direct replies: no desk alerts, pass-offs, relays or receipts), cut into per-persona,
// per-day chunks of up to BACKFILL_CHUNK_CHARS. Each goes through extractText, the same
// extraction new inputs use; a replaced fact is kept (deleted, superseded_by).
// Resumable: app_settings.memory_backfill holds the last input id and, per persona, the
// last (ts, id) of a chat chunk done. A batch is bounded (BACKFILL_MAX_UNITS 6 per
// run, BACKFILL_BUDGET_MS 4 min) and stops when memoryRoom() says the VM is short of
// memory. memory_backfill_running is set while it works; bootCheck treats a mark left
// over like memory_mirror_running. Runs every 5 min, 12-5 AM ET only (switch `memory_backfill`), until
// complete. Failures log `memory backfill failed: …` (sentinel SCHEDULED).
// Order: all inputs first, then each persona's conversations oldest first; a fact
// from a later source can update one from an earlier one, never the other way round.
// node server/scripts/test-memory-backfill.js.
const CHUNK_CHARS = () => Number(process.env.BACKFILL_CHUNK_CHARS) || 12000;
const MAX_UNITS = () => Number(process.env.BACKFILL_MAX_UNITS) || 6;
const BUDGET_MS = () => Number(process.env.BACKFILL_BUDGET_MS) || 4 * 60 * 1000;
const CHAT_PAGE = 400;
const TZ = 'America/New_York';
const etDay = (ms) => new Intl.DateTimeFormat('en-CA', { timeZone: TZ, year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date(Number(ms)));
const personaName = (id) => (d().roster[id] && d().roster[id].name) || id;

// rows (one persona, oldest first, already his conversation) -> chunks
// [{ day, text, last: {ts, id}, n }]: one ET day each, split at a message boundary
// when over the size; one huge message is split at lines by splitForMem0.
function chunkChat(persona, rows, maxChars = CHUNK_CHARS()) {
  const name = personaName(persona);
  const out = [];
  let cur = null;
  const flush = () => { if (cur && cur.lines.length) out.push({ day: cur.day, text: cur.lines.join('\n\n'), last: cur.last, n: cur.lines.length }); cur = null; };
  for (const r of rows) {
    const day = etDay(r.ts);
    const time = new Date(Number(r.ts)).toLocaleTimeString('en-US', { timeZone: TZ, hour: 'numeric', minute: '2-digit' });
    const who = r.role === 'user' ? 'Mr. Burrus' : name;
    const line = `${time} — ${who}: ${r.content}`;
    if (cur && (cur.day !== day || cur.size + line.length > maxChars)) flush();
    if (!cur) cur = { day, lines: [], size: 0, last: null };
    cur.lines.push(line); cur.size += line.length + 2; cur.last = { ts: Number(r.ts), id: Number(r.id) };
  }
  flush();
  return out.map((c) => ({ ...c, text: `Conversation between Mr. Burrus and ${name} on ${c.day} (Eastern time). Only what is said here; ${name}'s lines are ${name}'s words, not his decisions.\n\n${c.text}` }));
}

async function bfState() {
  const raw = await d().getSetting('memory_backfill').catch(() => null);
  let st = {};
  try { st = typeof raw === 'string' ? JSON.parse(raw || '{}') : (raw || {}); } catch (e) { st = {}; }
  return { inputsLastId: 0, chat: {}, skipped: [], complete: false, ...st };
}
const bfSave = (st) => d().setSetting('memory_backfill', JSON.stringify(st));

let backfilling = false;
// One bounded batch. -> { units, inputs, chunks, added, updated, removed, embedded, stopped?, complete }
async function backfill({ maxUnits = MAX_UNITS(), budgetMs = BUDGET_MS() } = {}) {
  if (backfilling) return { skipped: 'a batch is already running' };
  if (extracting) return { skipped: 'fact extraction is running' };
  backfilling = true; extracting = true;
  const t0 = Date.now();
  const out = { units: 0, inputs: 0, chunks: 0, added: 0, updated: 0, removed: 0, embedded: 0, complete: false };
  const st = await bfState();
  if (st.complete) { backfilling = false; extracting = false; return { ...out, complete: true, skipped: 'already complete' }; }
  await d().setSetting('memory_backfill_running', String(Date.now())).catch(() => {});
  const room = () => out.units >= maxUnits || Date.now() - t0 > budgetMs;
  const add = (x) => { out.added += x.added; out.updated += x.updated; out.removed += x.removed; out.units++; };
  try {
    // 1. Every saved input, oldest first, whether or not it's before the switch.
    if (!st.inputsDone) {
      while (!room()) {
        memoryRoom();
        const { rows } = await d().db.query('SELECT id, persona, text, meta, ts, extracted_at, COALESCE(tries, 0) AS tries FROM memory_inputs WHERE id > $1 ORDER BY id LIMIT 1', [st.inputsLastId]);
        if (!rows.length) { st.inputsDone = true; break; }
        const r = rows[0];
        const meta = typeof r.meta === 'string' ? JSON.parse(r.meta || '{}') : (r.meta || {});
        if (r.extracted_at == null) {
          try {
            add(await extractText({ persona: r.persona, text: r.text, date: meta.date || etDay(r.ts || Date.now()), id: r.id }));
            await d().db.query('UPDATE memory_inputs SET extracted_at = $1 WHERE id = $2', [Date.now(), r.id]);
            out.inputs++;
          } catch (e) {
            const tries = Number(r.tries) + 1;
            await d().db.query('UPDATE memory_inputs SET tries = $1 WHERE id = $2', [tries, r.id]).catch(() => {});
            console.error(`memory backfill failed: input #${r.id} (${r.persona}, try ${tries} of 3): ${e.message}`);
            if (tries < 3) break; // retried next run, in order
            st.skipped.push(`input #${r.id}`); // left on record, listed in [MEMORY_BACKFILL]
          }
        }
        st.inputsLastId = Number(r.id);
        await bfSave(st);
      }
    }
    // 2. His conversations, per persona, oldest first.
    if (st.inputsDone) {
      const { conversation } = require('./chatFilter');
      for (const persona of Object.keys(d().roster)) {
        const ps = st.chat[persona] = st.chat[persona] || { ts: 0, id: 0, carry: false, done: false, tries: 0 };
        while (!ps.done && !room()) {
          memoryRoom();
          const { rows } = await d().db.query('SELECT id, role, content, ts FROM tg_messages WHERE persona = $1 AND (ts > $2 OR (ts = $2 AND id > $3)) ORDER BY ts, id LIMIT $4', [persona, ps.ts, ps.id, CHAT_PAGE]);
          if (!rows.length) { ps.done = true; await bfSave(st); break; }
          const { kept, carry } = conversation(rows, ps.carry);
          const pageEnd = { ts: Number(rows[rows.length - 1].ts), id: Number(rows[rows.length - 1].id) };
          const chunks = chunkChat(persona, kept);
          if (!chunks.length) { Object.assign(ps, pageEnd, { carry }); await bfSave(st); continue; }
          let failed = false;
          for (let i = 0; i < chunks.length && !room(); i++) {
            const c = chunks[i];
            try {
              memoryRoom();
              add(await extractText({ persona, text: c.text, date: c.day, id: null }));
              out.chunks++; ps.tries = 0;
              Object.assign(ps, c.last); // resume point: the last message of this chunk
              ps.carry = false;
              await bfSave(st);
            } catch (e) {
              if (/stopped to protect the server/.test(e.message)) throw e;
              ps.tries = (ps.tries || 0) + 1;
              console.error(`memory backfill failed: ${persona} ${c.day} (try ${ps.tries} of 3): ${e.message}`);
              if (ps.tries >= 3) { st.skipped.push(`${persona} ${c.day}`); Object.assign(ps, c.last); ps.tries = 0; await bfSave(st); continue; }
              failed = true; await bfSave(st); break;
            }
          }
          if (failed) break;
          // Every chunk of this page done: move past the page's non-conversation tail too.
          if (i_all(chunks, ps)) { Object.assign(ps, pageEnd, { carry }); await bfSave(st); }
          else break; // out of units mid-page: the chunk mark is the resume point
        }
        if (room()) break;
      }
      if (Object.keys(d().roster).every((p) => st.chat[p] && st.chat[p].done)) st.complete = true;
    }
    // 3. Search vectors for what this batch made (no Mem0).
    try { out.embedded = await embedMissing({ max: 500 }); } catch (e) {
      if (/stopped to protect/.test(e.message)) out.stopped = e.message; else console.error(`memory backfill failed: vectors: ${e.message}`);
    }
  } catch (e) {
    out.stopped = e.message;
    if (!/stopped to protect the server/.test(e.message)) console.error(`memory backfill failed: ${e.message}`);
  } finally {
    await bfSave(st).catch((e) => console.error(`memory backfill failed: saving progress: ${e.message}`));
    await d().setSetting('memory_backfill_running', '').catch(() => {});
    backfilling = false; extracting = false;
  }
  await guardClean('backfill');
  out.complete = !!st.complete;
  if (out.stopped && /stopped to protect/.test(out.stopped)) console.error(`memory backfill failed: ${out.stopped} (resumes next run)`);
  return out;
}
// The page is finished when the last chunk's mark reached the last chunk of the page.
const i_all = (chunks, ps) => chunks.length > 0 && ps.ts === chunks[chunks.length - 1].last.ts && ps.id === chunks[chunks.length - 1].last.id;

// The scheduled backfill only runs 12:00 AM-4:59 AM ET (owner, 2026-11-30: what's happening
// now comes first, older stuff is for the night). The ET hour is read with Intl, so DST
// shifts (23- and 25-hour days) never move the window. A manual [MEMORY_BACKFILL: run]
// ignores it.
const WINDOW_START_H = 0, WINDOW_END_H = 5; // ET, end exclusive
function etParts(now = Date.now()) {
  const p = Object.fromEntries(new Intl.DateTimeFormat('en-US', { timeZone: 'America/New_York', hourCycle: 'h23', hour: '2-digit', minute: '2-digit', second: '2-digit' }).formatToParts(new Date(now)).map((x) => [x.type, x.value]));
  return { h: Number(p.hour) % 24, m: Number(p.minute), s: Number(p.second) };
}
const inBackfillWindow = (now = Date.now()) => { const { h } = etParts(now); return h >= WINDOW_START_H && h < WINDOW_END_H; };
// ms left until 5:00 AM ET (0 outside the window).
function msToWindowEnd(now = Date.now()) {
  if (!inBackfillWindow(now)) return 0;
  const { h, m, s } = etParts(now);
  return ((WINDOW_END_H - h) * 3600 - m * 60 - s) * 1000;
}
// What the 5-minute cron calls: outside the window it returns at once (no log, no work);
// inside, one batch whose time budget never runs past 5:00 AM ET.
async function scheduledBackfill({ now = Date.now(), ...opts } = {}) {
  if (!inBackfillWindow(now)) return { skipped: 'outside the 12-5 AM ET window', outside: true };
  const g = await guardGate('backfill', now);
  if (g.blocked) return { skipped: g.why, paused: true };
  const budgetMs = Math.min(opts.budgetMs || BUDGET_MS(), Math.max(1000, msToWindowEnd(now)));
  return backfill({ ...opts, budgetMs });
}

// Progress for [MEMORY_BACKFILL].
async function backfillStatus() {
  const st = await bfState();
  const q = async (sql, p = []) => (await d().db.query(sql, p)).rows;
  const [inp] = await q('SELECT count(*) AS total, count(*) FILTER (WHERE id <= $1) AS done FROM memory_inputs', [st.inputsLastId]);
  const days = await q(`SELECT persona, count(DISTINCT (to_timestamp(ts / 1000.0) AT TIME ZONE 'America/New_York')::date) AS total FROM tg_messages GROUP BY persona`);
  const lines = [];
  let dayTotal = 0, dayDone = 0;
  for (const r of days) {
    const ps = st.chat[r.persona] || { ts: 0 };
    const [dn] = await q(`SELECT count(DISTINCT (to_timestamp(ts / 1000.0) AT TIME ZONE 'America/New_York')::date) AS n FROM tg_messages WHERE persona = $1 AND ts <= $2`, [r.persona, ps.ts || 0]);
    dayTotal += Number(r.total); dayDone += ps.done ? Number(r.total) : Number(dn.n);
  }
  const facts = await q('SELECT persona, count(*) FILTER (WHERE NOT deleted) AS live, count(*) AS every, count(*) FILTER (WHERE embedding IS NOT NULL AND NOT deleted) AS vecs FROM memories GROUP BY persona ORDER BY persona');
  for (const f of facts) lines.push(`${f.persona}: ${f.live} facts${Number(f.every) > Number(f.live) ? ` (+${Number(f.every) - Number(f.live)} replaced, kept)` : ''}, ${f.vecs} searchable`);
  const running = Number(await d().getSetting('memory_backfill_running').catch(() => 0)) || 0;
  const guard = await guardText();
  return {
    complete: !!st.complete, skipped: st.skipped, facts: facts.reduce((a, f) => a + Number(f.live), 0),
    text: `Memory backfill (no Mem0): ${st.complete ? '✅ COMPLETE' : running ? 'working now' : 'in progress'}${guard.backfill} It runs on its own 12-5 AM ET only (live conversations come first); [MEMORY_BACKFILL: run] starts a batch at any hour.\nInputs: ${st.inputsDone ? inp.total : inp.done}/${inp.total}. Chat days: ${st.complete ? dayTotal : dayDone}/${dayTotal}.\n${lines.join('\n') || '(no facts yet)'}${st.skipped.length ? `\nGave up after 3 tries (still on record): ${st.skipped.slice(-10).join(', ')}` : ''}${guard.log}`,
  };
}

// Before switching: per persona, the server's own facts, and how many facts Mem0 has vs
// the copy. Ready = the backfill is complete and the server has facts, and either Mem0
// can't be read (it's out of reads: the old empty-vs-empty match no longer counts) or
// what it holds is copied. Mem0 readable but not copied: not ready until the backfill is
// complete (the server then made its own facts from the same conversations).
async function check() {
  const lines = [];
  let mem0Ok = true, unreadable = 0;
  const bs = await backfillStatus().catch(() => ({ complete: false, facts: 0, text: '' }));
  const mine = new Map((await d().db.query("SELECT persona, count(*) FILTER (WHERE NOT deleted) AS live, count(*) FILTER (WHERE origin = 'server' AND NOT deleted) AS own FROM memories GROUP BY persona")).rows.map((r) => [r.persona, r]));
  for (const id of Object.keys(d().roster)) {
    const own = mine.get(id);
    const ownTxt = `server's own ${own ? own.own : 0} (${own ? own.live : 0} in all)`;
    let m0 = null;
    try {
      m0 = [];
      const keep = (fs) => { memoryRoom(); for (const f of fs) if (f && f.id && String(f.memory || '').trim()) m0.push({ id: f.id }); };
      const rest = await d().mem0.apiAll(id, { max: Infinity, onPage: keep });
      if (rest && rest.length) keep(rest);
    }
    catch (e) { lines.push(`${id}: couldn't read Mem0 (${String(e.message).slice(0, 80)}); ${ownTxt}`); unreadable++; continue; }
    const { rows } = await d().db.query("SELECT mem0_id, embedding IS NOT NULL AS v FROM memories WHERE persona = $1 AND origin = 'mem0'", [id]);
    const have = new Set(rows.map((r) => r.mem0_id));
    const missing = m0.filter((f) => !have.has(String(f.id))).length;
    const noVec = rows.filter((r) => !r.v).length;
    if (!m0.length && !rows.length && !own) continue;
    if (missing || noVec) mem0Ok = false;
    lines.push(`${id}: Mem0 ${m0.length}, copied ${rows.length}${missing ? `, ${missing} NOT copied yet` : ''}${noVec ? `, ${noVec} without search vectors` : ''}; ${ownTxt}`);
  }
  const gt = await guardText();
  const hasFacts = bs.facts > 0;
  // Needs real facts and a finished backfill when Mem0 can't be read; never empty-vs-empty.
  const ok = hasFacts && ((mem0Ok && unreadable === 0) || bs.complete);
  const head = ok ? '✅ The server\'s own memory is ready'
    + (unreadable ? ` (Mem0 can't be read, the backfill is complete: ${bs.facts} facts).` : '.')
    : `⚠️ The server's memory isn't ready: ${!hasFacts ? 'it has no facts yet' : !bs.complete && unreadable ? 'Mem0 can\'t be read and the backfill isn\'t complete' : 'it doesn\'t match Mem0 yet'}.`;
  return { ok, backfillComplete: bs.complete, text: `${head}\n${lines.join('\n') || '(no memories anywhere yet)'}\nBackfill: ${bs.complete ? 'complete' : 'not complete (say [MEMORY_BACKFILL] for progress)'}.${gt.lines.length ? `\nGuard: ${gt.lines.join('; ')}.` : ''}${gt.log}\nMemory engine now: ${await engine()}.` };
}

// [MEMORY_ENGINE: server|mem0] / [MEMORY_CHECK] (J.A.R.V.I.S.; A.R.A. can check).
const MEMORY_TOOLS = ` - MEMORY ENGINE: [MEMORY_CHECK] compares the server's own copy of memory with Mem0, persona by persona. [MEMORY_ENGINE: server] switches every persona to the server's own memory (search, history, and pulling facts out of each conversation itself; Mem0 still gets every add as a safety net); [MEMORY_ENGINE: mem0] switches back. [MEMORY_BACKFILL] shows how far the server's own memory has been built from its saved inputs and conversations (no Mem0 reads); [MEMORY_BACKFILL: run] starts a batch now at any hour (on its own it runs every 5 min between 12 and 5 AM ET until complete). Switch only on his own message asking for it, and run [MEMORY_CHECK] first: if it doesn't match, tell him what's missing instead of switching.`;
async function memoryTag(name, arg, asked = '') {
  if (name === 'MEMORY_CHECK') return (await check()).text;
  if (name === 'MEMORY_BACKFILL') {
    let head = '';
    if (/^\s*run\b/i.test(arg || '')) {
      const st = await bfState();
      if (st.complete) head = 'Already complete.\n';
      else if (backfilling || extracting) head = 'A batch is already running.\n';
      else { backfill().then((r) => console.log('memory backfill:', JSON.stringify(r))).catch((e) => console.error(`memory backfill failed: ${e.message}`)); head = 'Started a batch now.\n'; }
    }
    return head + (await backfillStatus()).text;
  }
  if (name === 'MEMORY_ENGINE') {
    if (!String(asked || '').trim()) return 'not done — only on his own message';
    const want = String(arg || '').trim().toLowerCase();
    if (!['server', 'mem0'].includes(want)) return 'say server or mem0';
    if (want === 'server') {
      const c = await check();
      if (!c.ok && !/\bforce\b|anyway/i.test(asked)) return `not switched — the server's memory isn't ready:\n${c.text}\n(He can say to switch anyway.)`;
    }
    const v = await setEngine(want);
    if (v === 'server') kick();
    return v === 'server' ? '✓ every persona now uses the server\'s own memory (Mem0 still gets every add as the safety net)' : '✓ back on Mem0 for memory (the server keeps its copy)';
  }
  return '';
}
const MEMORY_TAGS = new Set(['MEMORY_CHECK', 'MEMORY_ENGINE', 'MEMORY_BACKFILL']);

// ---- Crash guard: pause, resume by itself, give up loudly (owner, 2026-12-03: "it needs to be
// able to turn itself back on... nothing fails in silent"). A job still marked running at boot
// means the server went down in it. That PAUSES it (`memory_backfill_pause` / `memory_mirror_pause`
// = { at, until, crashes, why, gaveUp?, lastRemind? }): the backfill until its next 12-5 AM ET
// window, the copy until its next 6-hourly run; it then resumes by itself from its saved
// progress. A clean run resets the count. MEMORY_CRASH_MAX (3) crashes in a row = it stays off
// (`switch_<key>` off, `switch_<key>_by` = guard) and A.R.A. reminds him once a day. His own
// switch-off (`_by` = owner) always wins: the guard never switches anything on. Every
// pause / resume / give-up goes through loud.tellAra, a server line, and `memory_guard_log`.
const GUARDS = {
  backfill: { flag: 'memory_backfill_running', pause: 'memory_backfill_pause', sw: 'memory_backfill', what: 'building the server\'s memory from its saved conversations', label: 'memory backfill', log: 'memory backfill', key: 'memory-backfill' },
  mirror: { flag: 'memory_mirror_running', pause: 'memory_mirror_pause', sw: 'memory_mirror', what: 'copying memory from Mem0', label: 'memory copy', log: 'memory mirror', key: 'memory-mirror' },
};
const CRASH_MAX = () => Math.max(1, Number(process.env.MEMORY_CRASH_MAX) || 3);
const LOG_KEEP = 20;
const etWhen = (t) => new Date(t).toLocaleString('en-US', { timeZone: 'America/New_York', month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' }) + ' ET';
const readJson = async (k) => { try { const v = await d().getSetting(k); return v ? (typeof v === 'string' ? JSON.parse(v) : v) : null; } catch { return null; } };
const writeJson = (k, v) => d().setSetting(k, v ? JSON.stringify(v) : '').catch((e) => console.error(`${k.includes('mirror') ? 'memory mirror' : 'memory backfill'} failed: saving guard state: ${e.message}`));
const switchState = async (g) => ({ on: String(await d().getSetting(`switch_${g.sw}`).catch(() => 'on') || 'on') !== 'off', by: String(await d().getSetting(`switch_${g.sw}_by`).catch(() => '') || '') });
// ms from `now` to the next midnight ET (the next backfill window).
function msToNextWindow(now) { const { h, m, s } = etParts(now); return ((24 - h) * 3600 - m * 60 - s) * 1000; }

// Tell him (loud.tellAra), log a plain line, keep the entry. -> the entry
async function guardNote(kind, event, why, text, now = Date.now(), level = 'error') {
  const g = GUARDS[kind];
  const line = `${g.log} ${event}: ${why}`;
  if (level === 'error') console.error(`${g.log} failed: ${event}: ${why}`); else console.log(line);
  let sent = 'no';
  try { const r = await require('./loud').tellAra(`${g.key}-${event.replace(/\s/g, '-')}`, text); sent = r === 'telegram' || r === 'push' || r === 'deduped' ? r : 'no'; } catch { sent = 'no'; }
  const entry = { at: now, kind, event, why: String(why).slice(0, 300), sent };
  const log = (await readJson('memory_guard_log')) || [];
  log.push(entry);
  await writeJson('memory_guard_log', log.slice(-LOG_KEEP));
  return entry;
}

// Is the job allowed to run now? A pause ends by itself (resume noted); a give-up stays.
async function guardGate(kind, now = Date.now()) {
  const g = GUARDS[kind];
  const p = await readJson(g.pause);
  if (!p) return { blocked: false };
  if (p.gaveUp) return { blocked: true, why: `off after ${p.crashes} crashes in a row (${p.why}); say "turn the ${g.label} back on"` };
  if (now < p.until) return { blocked: true, why: `paused after a crash until ${etWhen(p.until)}` };
  if (!p.resumed) {
    p.resumed = now; await writeJson(g.pause, p);
    await guardNote(kind, 'resumed', `back on its own after the crash at ${etWhen(p.at)} (${p.crashes} in a row)`, `The ${g.label} is running again on its own after the server went down in it at ${etWhen(p.at)}. It picks up from its saved progress. If it goes down again it pauses once more (${CRASH_MAX() - p.crashes} more before I stop it and tell you every day).`, now, 'log');
  }
  return { blocked: false };
}
// A run that finished without the server dying: the crash count starts over.
async function guardClean(kind) {
  const g = GUARDS[kind];
  const p = await readJson(g.pause);
  if (p && !p.gaveUp && p.resumed) await writeJson(g.pause, null);
}

async function bootCheck({ now = Date.now() } = {}) {
  const out = { ok: true };
  for (const kind of Object.keys(GUARDS)) {
    const g = GUARDS[kind];
    const mark = Number(await d().getSetting(g.flag).catch(() => 0)) || 0;
    if (!mark) continue;
    await d().setSetting(g.flag, '').catch(() => {});
    const prev = (await readJson(g.pause)) || {};
    const crashes = (prev.gaveUp ? 0 : prev.crashes || 0) + 1;
    const when = etWhen(mark);
    const why = `the server went down during ${g.what} (started ${when})`;
    const sw = await switchState(g);
    out.paused = true; out.ok = false;
    if (!sw.on && sw.by !== 'guard') { await writeJson(g.pause, { at: now, until: now, crashes, why }); continue; } // his own off wins; nothing to pause or tell
    if (crashes >= CRASH_MAX()) {
      await writeJson(g.pause, { at: now, until: now, crashes, why, gaveUp: true, lastRemind: today() });
      await d().setSetting(`switch_${g.sw}`, 'off').catch(() => {});
      await d().setSetting(`switch_${g.sw}_by`, 'guard').catch(() => {});
      await guardNote(kind, 'gave up', `${crashes} crashes in a row, the last: ${why}`, `The server went down ${crashes} times in a row while ${g.what} (the last one started ${when}), so I've switched the ${g.label} off and it will stay off. I'll remind you once a day until you say "turn the ${g.label} back on" or a fix ships. Mem0 is untouched and every persona's memory works as before.`, now);
      continue;
    }
    const until = kind === 'backfill' ? now + msToNextWindow(now) : now + 6 * 3600e3;
    await writeJson(g.pause, { at: now, until, crashes, why });
    await guardNote(kind, 'paused', `${why}; crash ${crashes} of ${CRASH_MAX()}, resumes ${kind === 'backfill' ? 'in its next 12-5 AM ET window' : 'at its next scheduled run'}`, `The server went down while it was ${g.what} (started ${when}), so I've paused the ${g.label} (crash ${crashes} of ${CRASH_MAX()}). It turns itself back on ${kind === 'backfill' ? 'tonight at midnight ET' : 'at its next run'} and carries on from where it was. Mem0 is untouched and every persona's memory works as before.`, now);
  }
  return out;
}

// Once a day while a job stays off after giving up (called by an hourly cron that isn't gated by
// the job's own switch). He turned it back on himself = the guard state is cleared.
async function guardReminders({ now = Date.now() } = {}) {
  const sent = [];
  for (const kind of Object.keys(GUARDS)) {
    const g = GUARDS[kind];
    const p = await readJson(g.pause);
    if (!p || !p.gaveUp) continue;
    const sw = await switchState(g);
    if (sw.on) { await writeJson(g.pause, null); await guardNote(kind, 'cleared', 'switched back on by him', `The ${g.label} is back on (you switched it on). Its crash count starts over.`, now, 'log'); continue; }
    if (sw.by !== 'guard') continue; // his own off: not ours to nag about
    const day = new Date(now).toLocaleDateString('en-CA', { timeZone: 'America/New_York' });
    if (p.lastRemind === day) continue;
    p.lastRemind = day; await writeJson(g.pause, p);
    await guardNote(kind, 'reminder', `still off after ${p.crashes} crashes: ${p.why}`, `Reminder: the ${g.label} is still OFF. It went down the server ${p.crashes} times in a row (${p.why}). Say "turn the ${g.label} back on" once it's been looked at, or it stays off until a fix ships.`, now);
    sent.push(kind);
  }
  return sent;
}

// For [MEMORY_BACKFILL] / [MEMORY_CHECK].
async function guardText() {
  const out = { backfill: '.', log: '', mirror: '' };
  const lines = [];
  for (const kind of Object.keys(GUARDS)) {
    const g = GUARDS[kind];
    const p = await readJson(g.pause);
    if (!p) continue;
    const sw = await switchState(g);
    const txt = p.gaveUp ? `${g.label}: OFF after ${p.crashes} crashes in a row${sw.by === 'guard' ? ' (reminder daily)' : ''}` : Date.now() < p.until ? `${g.label}: paused until ${etWhen(p.until)} (crash ${p.crashes} of ${CRASH_MAX()})` : `${g.label}: resumed after crash ${p.crashes} of ${CRASH_MAX()}`;
    if (kind === 'backfill') out.backfill = ` (${txt}).`; else out.mirror = txt;
    lines.push(txt);
  }
  const log = (await readJson('memory_guard_log')) || [];
  out.lines = lines;
  out.log = log.length ? `\nGuard history (last ${Math.min(log.length, 8)}): ${log.slice(-8).map((e) => `${etWhen(e.at)} ${e.kind} ${e.event} (Telegram: ${e.sent})`).join('; ')}` : '';
  return out;
}


module.exports = {
  bootCheck, guardReminders, guardGate, guardText, memoryRoom,
  recordInput, embed, mirrorPersona, embedMissing, tick, status, EMBED_DIMS,
  engine, engineNow, useServer, setEngine, search, all, extractOne, extractText, extractTick, backfill, scheduledBackfill, inBackfillWindow, msToWindowEnd, backfillStatus, chunkChat, kick, check, parseOps,
  MEMORY_TOOLS, MEMORY_TAGS, memoryTag, EXTRACT_SYSTEM,
  _set: (x) => { deps = x; vecReady = null; engineCache = { at: 0, v: 'mem0' }; engineSeen = false; },
};
