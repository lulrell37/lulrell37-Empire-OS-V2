// Every persona's memory: the front door all callers use. It is the server's own (server/memoryStore.js): facts pulled out
// of what each persona is told to remember, searched by meaning. Mem0 (the hosted memory before) was removed on
// 2026-12-17 (owner: "let's cut Mem0 out of the code entirely since we are using server memory now").
//   remember(persona, text, meta)   save word for word, facts pulled out shortly after. Never throws.
//   memorySearch(persona, query, { topK, threshold })   the facts most relevant to the query. [] on failure.
//   memoryAll(persona, { max })     every current fact, newest first.
//   memoryLine(fact)                "(2026-07-17) He wants …"
//   memoryHealth()                  { ok, error? } from the last read.
const ms = () => require('./memoryStore');

let health = { ok: true, at: 0, error: '' };
const note = (ok, error = '') => { health = { ok, at: Date.now(), error }; };
function memoryHealth() { return health.ok ? { configured: true, ok: true, at: health.at } : { configured: true, ok: false, error: `the server's memory couldn't be read (${health.error})`, at: health.at }; }

async function remember(personaId, text, meta = {}) {
  const t = String(text || '').trim();
  if (!personaId || !t) return;
  try {
    await ms().recordInput(personaId, t, meta);
    ms().kick();
  } catch (e) { console.error(`server memory failed: remember: ${e.message}`); }
}

async function memorySearch(personaId, query, opts = {}) {
  if (!personaId || !String(query || '').trim()) return [];
  try { const r = await ms().search(personaId, query, opts); note(true); return r; }
  catch (e) { note(false, e.message); console.error(`server memory failed: search: ${e.message}`); return []; }
}
async function memoryAll(personaId, opts = {}) {
  if (!personaId) return [];
  try { const r = await ms().all(personaId, opts); note(true); return r; }
  catch (e) { note(false, e.message); console.error(`server memory failed: all: ${e.message}`); return []; }
}

// One fact as a prompt line, dated by when it was made (metadata.date, else created_at).
function memoryLine(f) {
  const t = String((f && f.memory) || '').replace(/\s+/g, ' ').trim();
  const md = f && f.metadata && /^\d{4}-\d{2}-\d{2}/.test(String(f.metadata.date || '')) ? String(f.metadata.date).slice(0, 10) : '';
  const d = md || String((f && (f.created_at || f.updated_at)) || '').slice(0, 10);
  return d ? `(${d}) ${t}` : t;
}

module.exports = { remember, memRemember: remember, memorySearch, memoryAll, memoryLine, memoryHealth };
