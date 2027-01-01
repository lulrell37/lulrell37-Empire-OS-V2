// The rest of a persona's toolkit on the server — everything the app's
// commandHandler.js / googleCommands.js can do that doesn't physically need the
// phone: Gmail, Calendar, Drive, Sheets, Google Tasks, HUD edits, task edits,
// revenue, business targets, the leads pipeline, and A.R.A.'s client-project
// coordination (THE FIRM). personaRuntime.js calls in here.
//
//   readTag(tag, persona)            -> string | null   feeds a result back before she answers
//   writeTag(tag, persona)           -> { ok, warn, confirm } | null   side effects after the reply
//   runPending(id) / cancelPending(id)   the owner's Confirm / Cancel tap on Telegram
//
// Anything outward-facing or destructive (send an email, delete an event or a
// Drive file) is never fired straight off a model reply — it becomes a
// tg_pending row and the bot asks for a tap, the same rule the app enforces
// with its confirmation card.
const { query } = require('./db');
const builds = require('./buildAgent');
const { syncedRow, syncedRows, upsertSyncRow, getSetting, setSetting, newId, todayET } = require('./syncStore');
const g = require('./google');
const { addLead, updateLead, appendLeadLog, leadHasContact } = require('./scoutLeads');

const money = (n) => `$${Math.round(Number(n) || 0).toLocaleString()}`;
const parts = (arg) => String(arg || '').split('|').map((s) => s.trim());
// Everything after the first n "|" separators, untouched — for free text (an
// email body, a note) that may itself contain a pipe.
function rest(arg, n) {
  let s = String(arg || '');
  for (let i = 0; i < n; i++) {
    const k = s.indexOf('|');
    if (k < 0) return '';
    s = s.slice(k + 1);
  }
  return s.trim();
}
function asObject(v, fallback) {
  if (v == null) return fallback;
  if (typeof v !== 'string') return v;
  try { return JSON.parse(v); } catch { return fallback; }
}

// "Title | 2" / "Title | all" -> { ref, page }. Anything else is part of the name.
function splitPageArg(raw) {
  const s = String(raw || '').trim();
  const m = s.match(/^(.*?)\s*\|\s*(\d+|all)\s*$/i);
  return m ? { ref: m[1].trim(), page: m[2].toLowerCase() } : { ref: s, page: 1 };
}


// --- business list changes (owner, 2026-11-29: the list isn't set in stone) ---
const isRetired = (b) => b && (b.active === false || b.active === 0 || b.active === '0' || b.active === 'false');
const sameName = (a, b) => String(a || '').trim().toLowerCase() === String(b || '').trim().toLowerCase();
// Every change is logged so every persona's context can say what changed and when.
async function logBusinessChange(text) {
  const cur = asObject(await getSetting('business_changes'), []);
  const list = (Array.isArray(cur) ? cur : []).concat({ at: Date.now(), date: todayET(), text }).slice(-30);
  await setSetting('business_changes', JSON.stringify(list));
}
async function findBusiness(name) {
  const rows = await syncedRows('business_targets');
  return rows.find((x) => sameName(x.business, name)) || null;
}
async function revenueRows(name) {
  return (await syncedRows('revenue')).filter((r) => sameName(r.business, name));
}
const monthIncome = (rows) => {
  const mp = todayET().slice(0, 7);
  return rows.filter((r) => (r.type || 'income') === 'income' && String(r.date || '').startsWith(mp)).reduce((t, r) => t + (Number(r.amount) || 0), 0);
};

async function deleteSyncRow(table, syncId) {
  await query(
    `UPDATE sync_rows SET deleted = true, data = '{}'::jsonb, updated_at = $3, server_seq = nextval('sync_seq')
      WHERE table_name = $1 AND sync_id = $2`,
    [table, syncId, Date.now()],
  );
}

// --- HUD (the synced hud_state singleton) ---------------------------------

// Merge, never replace — the row carries the whole HUD, and the persona
// context + council read every field of it.
async function hudPatch(patch) {
  const cur = (await syncedRow('hud_state', 'singleton')) || {};
  await upsertSyncRow('hud_state', 'singleton', { ...cur, ...patch, updated_at: Date.now() });
}
async function routine() {
  const h = (await syncedRow('hud_state', 'singleton')) || {};
  const items = (asObject(h.morning_routine, []) || []).map((r) => (typeof r === 'string' ? { id: r, label: r } : r));
  return { items, done: asObject(h.morning_routine_done, {}) || {} };
}
function findRoutineItem(items, ref) {
  const q = String(ref || '').toLowerCase().trim();
  return items.find((i) => i.id === ref) || items.find((i) => i.label.toLowerCase() === q) || items.find((i) => i.label.toLowerCase().includes(q));
}
const routineId = (i = 0) => `r_${Date.now().toString(36)}${i.toString(36)}${Math.random().toString(36).slice(2, 5)}`;

// --- tasks (the app's synced list; Google Tasks mirrored best-effort) -----

async function findTask(name) {
  const q = String(name || '').toLowerCase();
  return (await syncedRows('tasks')).find((t) => !t.completed && String(t.title || '').toLowerCase().includes(q)) || null;
}

async function findLeadRow(ref) {
  const q = String(ref || '').toLowerCase().trim();
  if (!q) return null;
  const rows = (await syncedRows('leads')).sort((a, b) => (b.updated_at || 0) - (a.updated_at || 0));
  return rows.find((l) => l.sync_id === ref)
    || rows.find((l) => String(l.name || '').toLowerCase().includes(q))
    || rows.find((l) => String(l.business || '').toLowerCase().includes(q))
    || null;
}

// --- THE FIRM ---------------------------------------------------------------

const PROJECT_ROLES = {
  jarvis: 'Architecture & build feasibility',
  selene: 'Brand direction & visual identity',
  rogue: 'Video editing, copy & content strategy',
  atlas: 'Pricing structure & payment systems',
  aisha: 'Legal, compliance, terms & privacy',
  stephanie: 'Training & educational content',
  haven: 'Health & wellness protocol content',
  sage: 'Research, evidence & competitive analysis',
};
async function activeProject() {
  return asObject(await getSetting('active_project', ''), null);
}

// ---------------------------------------------------------------------------
// Reads — the result goes back to the persona before she answers.
// ---------------------------------------------------------------------------

async function readTag({ name, arg }, persona) {
  switch (name) {
    case 'READ_EMAIL':
    {
      const list = await g.gmailList(arg ? { q: arg } : {});
      // A search that finds something also reads the newest match in full, links and all
      // (the list is only a subject and a 150-character snippet).
      const id = arg && (String(list).match(/\[id:([\w-]+)\]/) || [])[1];
      if (!id) return list;
      const full = await g.gmailRead(id).catch((e) => `(couldn't read it: ${e.message})`);
      return `${list}\n\nNEWEST MATCH, READ IN FULL:\n${full}`;
    }
    case 'READ_EMAIL_ID':
      return g.gmailRead(arg);
    case 'READ_BUSINESS': {
      const rows = await syncedRows('business_targets');
      const q = String(arg || '').trim();
      const pick = q ? rows.filter((x) => String(x.business || '').toLowerCase().includes(q.toLowerCase())) : rows;
      if (!pick.length) return q ? `no business matches "${q}"` : 'no businesses on the list';
      const revenue = await syncedRows('revenue');
      return pick.map((b) => {
        const mine = revenue.filter((r) => sameName(r.business, b.business));
        const total = mine.filter((r) => (r.type || 'income') === 'income').reduce((t, r) => t + (Number(r.amount) || 0), 0);
        return `${b.business} [${isRetired(b) ? `RETIRED ${b.retired_at || ''}${b.retired_reason ? `: ${b.retired_reason}` : ''}` : 'active'}] target ${money(b.target)}/mo, ${money(b.week_goal)}/wk; month-to-date ${money(monthIncome(mine))}; all-time income ${money(total)} (${mine.length} entries)${b.notes ? `\n  note: ${b.notes}` : ''}`;
      }).join('\n');
    }
    case 'READ_CALENDAR': {
      if (!arg) return g.calendarList();
      const p = parts(arg);
      if (p.length >= 2) return g.calendarList({ startISO: p[0], days: parseInt(p[1], 10) || 30 });
      if (/^\d+$/.test(p[0])) return g.calendarList({ days: parseInt(p[0], 10) });
      return g.calendarList({ startISO: p[0] });
    }
    case 'LIST_NOTES':
      return g.driveList(arg || 30);
    case 'SEARCH_DRIVE':
      return arg ? searchDrive(arg) : null;
    case 'READ_FILE_ID': {
      const { ref, page } = splitPageArg(arg);
      return g.driveRead({ fileId: ref, page });
    }
    case 'READ_NOTE': {
      const { ref, page } = splitPageArg(arg);
      try {
        return await g.driveRead({ name: ref, page });
      } catch (e) {
        // Drive-first, then the app's own synced notes — same as the app.
        const q = ref.toLowerCase();
        const local = (await syncedRows('notes')).find((n) => String(n.title || '').toLowerCase() === q)
          || (await syncedRows('notes')).find((n) => String(n.title || '').toLowerCase().includes(q));
        if (local) return `Note "${local.title}" (app notes, not Drive):\n${String(local.content || '').slice(0, 16000)}`;
        throw e;
      }
    }
    case 'READ_TASKS': {
      const open = (await syncedRows('tasks')).filter((t) => !t.completed);
      const app = open.length ? `App tasks:\n${open.map((t) => `• ${t.title}${t.due_date ? ` (due ${t.due_date})` : ''}`).join('\n')}` : 'App tasks: none open.';
      const gt = await g.gTasksList().catch((e) => `Google Tasks: unavailable — ${e.message}`);
      return `${app}\n\n${gt}`;
    }
    case 'LEADS':
    case 'LEAD_LIST': {
      const stage = (arg || '').toLowerCase();
      const rows = (await syncedRows('leads'))
        .filter((l) => !stage || (l.stage || 'new') === stage)
        .sort((a, b) => (Number(b.heat) || 0) - (Number(a.heat) || 0) || (b.updated_at || 0) - (a.updated_at || 0))
        .slice(0, 25);
      if (!rows.length) return `Pipeline: no leads${stage ? ` at "${stage}"` : ''}.`;
      return `Pipeline (${rows.length}${stage ? ` · ${stage}` : ''}, hottest first):\n` + rows.map((l) =>
        `• ${l.name}${l.business ? ` — ${l.business}` : ''} [${l.stage || 'new'}${l.heat != null ? ` · heat ${l.heat}` : ''}]${l.contact ? ` ${l.contact}` : ''}${l.next_action ? `\n   next: ${l.next_action}${l.next_touch ? ` (${l.next_touch})` : ''}` : ''}`).join('\n');
    }
    case 'EXPENSE_SUMMARY': {
      const mp = todayET().slice(0, 7);
      const rows = (await syncedRows('expenses')).filter((e) => String(e.date || '').startsWith(mp));
      if (!rows.length) return `Expenses: nothing logged for ${mp}.`;
      const by = {};
      let total = 0;
      for (const e of rows) { const a = Number(e.amount) || 0; by[e.category || 'general'] = (by[e.category || 'general'] || 0) + a; total += a; }
      return `Expenses ${mp} — ${money(total)} across ${rows.length}:\n` + Object.entries(by).sort((a, b) => b[1] - a[1]).map(([k, v]) => `• ${k}: ${money(v)}`).join('\n');
    }
    default:
      return null;
  }
}

// ---------------------------------------------------------------------------
// Writes — run once after the reply. Return { ok } for a receipt, { warn } when
// it failed or landed somewhere other than asked, { confirm } when it needs the
// owner's tap first. null = not a tag this module owns.
// ---------------------------------------------------------------------------

async function propose(persona, kind, label, detail, payload) {
  const id = newId().slice(0, 12);
  await query(
    'INSERT INTO tg_pending (id, persona, kind, label, detail, payload, created_at) VALUES ($1, $2, $3, $4, $5, $6, $7)',
    [id, persona, kind, label, detail, JSON.stringify(payload), Date.now()],
  );
  return { confirm: { id, label, detail } };
}

// ---------------------------------------------------------------------------
// Notes — one create / edit / append path for every persona, every tag.
// Drive first; when Google is down, the app's own synced `notes` table (edited
// in place by title, never duplicated). Every result says where it landed, so a
// receipt can never claim Drive when it was the app.
// ---------------------------------------------------------------------------

// Drive's text search lags a fresh note by minutes to hours (2026-12-14 2:50 PM: "No 3ddamien transcripts turned up
// anywhere" an hour after she put three of them in "PS2 Style Transcripts"). When it finds nothing, the newest notes
// (last 7 days, up to 15) are read and searched word for word before anyone says it doesn't exist.
async function searchDrive(kw) {
  const first = await g.driveSearch(kw);
  if (!/nothing matches/.test(String(first))) return first;
  try {
    const want = String(kw).toLowerCase().trim();
    const since = new Date(Date.now() - 7 * 864e5).toISOString();
    const data = await g.gapi('/drive/v3/files', { query: { q: `trashed=false and modifiedTime > '${since}' and (mimeType='text/plain' or mimeType='text/markdown' or mimeType='application/vnd.google-apps.document')`, orderBy: 'modifiedTime desc', pageSize: 15, fields: 'files(id,name,mimeType,modifiedTime)' } });
    const hits = [];
    for (const f of (data && data.files) || []) {
      if (String(f.name || '').toLowerCase().includes(want)) { hits.push(`• ${f.name}  [id:${f.id}] (name)`); continue; }
      const text = await g.driveRawText(f).catch(() => '');
      const i = text.toLowerCase().indexOf(want);
      if (i >= 0) hits.push(`• ${f.name}  [id:${f.id}] — "…${text.slice(Math.max(0, i - 60), i + 80).replace(/\s+/g, ' ')}…"`);
    }
    if (hits.length) return `Drive matches for "${kw}" (found by reading the newest notes; Drive's own search hadn't indexed them yet):\n${hits.join('\n')}`;
  } catch (e) { console.error(`drive search failed: recent notes: ${e.message}`); }
  return `${first} (Drive's search and the 15 newest notes of the last 7 days were checked. Try other words he used, [LIST_NOTES], and [MEMORY_QUERY] before saying it doesn't exist.)`;
}

// A Drive file id is one long run of [A-Za-z0-9_-]; a title has spaces or is short.
const looksLikeFileId = (s) => /^[A-Za-z0-9_-]{20,}$/.test(String(s || '').trim());

async function appNote(ref) {
  const q = String(ref || '').trim().toLowerCase();
  if (!q) return null;
  const rows = await syncedRows('notes');
  return rows.find((n) => String(n.title || '').trim().toLowerCase() === q)
    || rows.find((n) => String(n.title || '').toLowerCase().includes(q))
    || null;
}

async function saveAppNote(title, content, persona) {
  const now = Date.now();
  const hit = await appNote(title);
  if (hit && String(hit.title || '').trim().toLowerCase() === title.trim().toLowerCase()) {
    const { sync_id: id, ...data } = hit;
    await upsertSyncRow('notes', id, { ...data, content, updated_at: now });
    return false;
  }
  await upsertSyncRow('notes', newId(), { title, content, persona, created_at: now, updated_at: now });
  return true;
}

// NOTES ARE NEVER WIPED BY AN EDIT (owner, 2026-12-17: "when I have her edit a note she erases everything and just
// adds the one thing I told her to edit, so I end up losing the entire note"). Writing over an existing note with
// text much shorter than what's there is refused: a change goes through [NOTE_REPLACE] (only that part changes),
// an addition through [APPEND_NOTE], and only his explicit "replace the whole note" through [REPLACE_NOTE_ALL].
const SHRINK_MIN = 200; // a note this short can be rewritten freely
function shrinkWarn(name, oldText, newText) {
  const a = String(oldText || '').trim().length;
  const b = String(newText || '').trim().length;
  if (a < SHRINK_MIN || b >= a * 0.6) return null;
  return `NOT SAVED — writing that would have erased most of "${name}" (it has ${a} characters, the new text ${b}); the note is unchanged. To change one part use [NOTE_REPLACE: ${name} | the exact text to change ==> the new text]; to add, [APPEND_NOTE: ${name} | text]; to rewrite it, [READ_NOTE: ${name} | all] and send the WHOLE note with the change in it. Only if he said to replace the whole note: [REPLACE_NOTE_ALL: ${name} | content]`;
}
async function currentText(hit) {
  if (!hit) return '';
  // A note that can't be read is never written over: an empty answer here used to pass for an empty note.
  if (hit.kind === 'drive') return g.driveRawText(hit.file).catch((e) => { throw new Error(`the note "${hit.file.name || hit.file.id}" couldn't be read just now (${e.message}), so it was left as it was`); });
  return String(hit.row.content || '');
}
const exactName = (hit, ref) => {
  const n = hit && (hit.kind === 'drive' ? hit.file.name : hit.row.title);
  const clean = (x) => String(x || '').replace(/\.(md|txt)$/i, '').trim().toLowerCase();
  return !!n && clean(n) === clean(ref);
};
// A short piece written over a long note is worked into it and saved, never refused and never at the cost of the rest (server/noteMerge.js).
async function mergeInto(hit, name, content, ask) {
  const cur = await currentText(hit);
  if (!shrinkWarn(name, cur, content)) return null;
  if (!String(content || '').trim()) return { warn: shrinkWarn(name, cur, content) };
  const M = require('./noteMerge');
  const m = await M.merge({ cur, piece: content, ask, title: name });
  if (m.how !== 'same') await putText(hit, m.text);
  return { ok: `saved in your note ${hit.kind === 'drive' && hit.file.webViewLink ? `[${name}](${hit.file.webViewLink})` : `"${name}"`}: ${M.SAID[m.how]}` };
}
async function putText(hit, text) {
  if (hit.kind === 'drive') return g.driveUpdate({ fileId: hit.file.id, content: text });
  const { sync_id: id, ...data } = hit.row;
  return upsertSyncRow('notes', id, { ...data, content: text, updated_at: Date.now() });
}

// [NOTE_REPLACE: title | old text ==> new text] — change one part of a note, the rest kept word for word.
function replaceInNote(ref, spec, opts = {}) { return withNoteLock(ref, () => replaceInNoteNow(ref, spec, opts)); }
async function replaceInNoteNow(ref, spec, { ask = '' } = {}) {
  const m = /^([\s\S]*?)\s*==>\s*([\s\S]*)$/.exec(String(spec || ''));
  if (!m || !m[1].trim()) return { warn: 'NOTE_REPLACE needs "old text ==> new text"' };
  const hit = await findNote(ref);
  if (!hit) return { warn: `NOTE_REPLACE: no note named "${ref}"` };
  if (hit.kind === 'drive' && notWritable(hit.file)) return notWritableWarn(hit.file);
  const cur = await currentText(hit);
  const find = m[1].trim();
  let next;
  if (cur.includes(find)) next = cur.split(find).join(m[2].trim());
  else {
    // Same words, different spacing / line breaks: match on the words.
    const esc = find.split(/\s+/).map((w) => w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('\\s+');
    const re = new RegExp(esc, 'g');
    if (re.test(cur)) next = cur.replace(new RegExp(esc, 'g'), () => m[2].trim());
    else next = await require('./noteMerge').find({ cur, old: find, next: m[2].trim(), ask, title: hit.kind === 'drive' ? hit.file.name : hit.row.title });
    if (next == null) return { warn: `NOTE_REPLACE: "${find.slice(0, 80)}" isn't in "${hit.kind === 'drive' ? hit.file.name : hit.row.title}" — the note is unchanged; [READ_NOTE] it and quote the text exactly` };
  }
  if (hit.kind === 'drive') {
    await g.driveUpdate({ fileId: hit.file.id, content: next });
    return { ok: `Drive note changed (only that part): ${hit.file.name || hit.file.id}` };
  }
  const { sync_id: id, ...data } = hit.row;
  await upsertSyncRow('notes', id, { ...data, content: next, updated_at: Date.now() });
  return { ok: `app note changed (only that part): ${data.title}` };
}

// Create-or-overwrite by title. -> { ok } or { warn } (landed in app notes).
async function saveNote(title, content, persona, { all = false, ask = '' } = {}) {
  const t = String(title || '').trim();
  if (!t) return { warn: 'a note needs a title' };
  const hit = await findNote(t).catch(() => null);
  const same = hit && exactName(hit, t);
  if (same && !all && !(hit.kind === 'drive' && notWritable(hit.file))) { const done = await mergeInto(hit, t, content, ask); if (done) return done; }
  if (same && hit.kind === 'drive' && !notWritable(hit.file)) {
    // The note it found (a fresh one Drive's search can't see yet included) is the one written: never a second copy.
    try {
      await g.driveUpdate({ fileId: hit.file.id, content: content || '' });
      return { ok: `Drive note updated: ${hit.file.webViewLink ? `[${hit.file.name}](${hit.file.webViewLink})` : hit.file.name} ` };
    } catch { /* fall through to the save-by-title path */ }
  }
  try {
    const r = await g.saveDriveNote(t, content || '');
    rememberNote(t, r.id);
    return { ok: `Drive note ${r.created ? 'created' : 'updated'}: ${r.link ? `[${r.name}](${r.link})` : r.name} ` };
  } catch (e) {
    const created = await saveAppNote(t, content || '', persona);
    return { warn: `"${t}" is NOT in Drive (${e.message}) — ${created ? 'created' : 'updated'} in the app's Notes instead` };
  }
}

// Find a note by Drive file id or by title -> { kind: 'drive', file } | { kind: 'app', row } | null.
// Notes made in the last 30 min, by title: Drive's search lags a fresh file by seconds to minutes, so the next
// append to "PS2 Style Transcripts" didn't find it and made a second note of the same name (2026-12-14).
const recentNotes = new Map();
const noteKey = (t) => String(t || '').replace(/\.(md|txt)$/i, '').trim().toLowerCase();
function rememberNote(title, id) { if (id) recentNotes.set(noteKey(title), { id, at: Date.now() }); }
async function findNote(ref) {
  const r = String(ref || '').trim();
  if (!r) return null;
  const fresh = recentNotes.get(noteKey(r));
  if (fresh && Date.now() - fresh.at < 30 * 60000) {
    try { const file = await g.driveFile(fresh.id); if (file && !file.trashed) return { kind: 'drive', file }; } catch { /* gone: search below */ }
  }
  try {
    if (looksLikeFileId(r)) return { kind: 'drive', file: await g.driveFile(r) };
    const file = await g.driveFindByName(r);
    if (file) return { kind: 'drive', file };
  } catch { /* Drive down — try the app's notes */ }
  const row = await appNote(r);
  return row ? { kind: 'app', row } : null;
}

// Docs Editors files other than a Google Doc (Sheets, Slides, Drawings, shortcuts…) can be READ
// as text now, but writing text over them would corrupt them: never write those.
const notWritable = (file) => /^application\/vnd\.google-apps\./.test((file && file.mimeType) || '') && file.mimeType !== 'application/vnd.google-apps.document';
const notWritableWarn = (file) => ({ warn: `"${file.name || file.id}" is a ${String(file.mimeType).replace('application/vnd.google-apps.', 'Google ')} file; I can read it but not write text into it (a shortcut: edit the original)` });

// Replace a note's whole content. Unknown title -> created, so an "edit" of a
// note that doesn't exist yet still lands somewhere instead of vanishing.
function editNote(ref, content, persona, opts = {}) { return withNoteLock(ref, () => editNoteNow(ref, content, persona, opts)); }
async function editNoteNow(ref, content, persona, { all = false, ask = '' } = {}) {
  const hit = await findNote(ref);
  if (!hit) {
    if (looksLikeFileId(ref)) return { warn: `no note with id ${ref}` };
    const r = await saveNote(ref, content, persona, { all, ask });
    return r.ok ? { ok: `${r.ok} (there was no note named "${ref}", so it's new)` } : r;
  }
  if (hit.kind === 'drive' && notWritable(hit.file)) return notWritableWarn(hit.file);
  if (!all) { const done = await mergeInto(hit, String((hit.kind === 'drive' ? hit.file.name : hit.row.title) || ref).replace(/\.(md|txt)$/i, ''), content, ask); if (done) return done; }
  if (hit.kind === 'drive') {
    await g.driveUpdate({ fileId: hit.file.id, content: content || '' });
    return { ok: `Drive note updated: ${hit.file.name || hit.file.id}` };
  }
  const { sync_id: id, ...data } = hit.row;
  await upsertSyncRow('notes', id, { ...data, content: content || '', updated_at: Date.now() });
  return { ok: `app note updated: ${data.title}` };
}

// One write at a time per note: two fast appends both read the old text and the second wiped the first's addition.
const noteLocks = new Map();
function withNoteLock(ref, fn) {
  const k = String(ref || '').replace(/\.(md|txt)$/i, '').trim().toLowerCase();
  const prev = noteLocks.get(k) || Promise.resolve();
  const run = prev.catch(() => {}).then(fn);
  const tail = run.catch(() => {});
  noteLocks.set(k, tail);
  tail.then(() => { if (noteLocks.get(k) === tail) noteLocks.delete(k); });
  return run;
}

// Add text to the end of a note (created if it doesn't exist).
function appendNote(ref, text, persona) { return withNoteLock(ref, () => appendNoteNow(ref, text, persona)); }
async function appendNoteNow(ref, text, persona) {
  const add = String(text || '').trim();
  if (!add) return { warn: 'APPEND_NOTE needs text to add' };
  const hit = await findNote(ref);
  if (!hit) {
    const r = await saveNote(ref, add, persona);
    return r.ok ? { ok: `${r.ok} (new — there was no note named "${ref}" to add to)` } : r;
  }
  if (hit.kind === 'drive') {
    const { file } = hit;
    if (notWritable(file)) return notWritableWarn(file);
    const cur = (await g.driveRawText(file)).replace(/\s+$/, '');
    await g.driveUpdate({ fileId: file.id, content: cur ? `${cur}\n\n${add}` : add });
    return { ok: `added to Drive note: ${file.name || file.id}` };
  }
  const { sync_id: id, ...data } = hit.row;
  const cur = String(data.content || '').replace(/\s+$/, '');
  await upsertSyncRow('notes', id, { ...data, content: cur ? `${cur}\n\n${add}` : add, updated_at: Date.now() });
  return { ok: `added to app note: ${data.title}` };
}

async function writeTag({ name, arg }, persona, { ask = '' } = {}) {
  const p = parts(arg);
  const now = Date.now();
  switch (name) {
    // --- Google ---
    case 'CREATE_EVENT':
    case 'ADD_EVENT': {
      // [CREATE_EVENT: title | when | minutes | location | notes] — "when" may be
      // split across two fields (date | time); a time-looking third field joins it.
      if (!p[0] || !p[1]) return { warn: `${name} needs a title and a start time` };
      let when = p[1];
      let i = 2;
      if (p[2] && /(:\d{2}|\b\d{1,2}\s*(am|pm)\b|\bnoon\b|^\d{1,2}$)/i.test(p[2]) && !/^\d{2,3}$/.test(p[2])) { when = `${p[1]} ${p[2]}`; i = 3; }
      const minutes = parseInt(String(p[i] || '').replace(/[^\d]/g, ''), 10) || 60;
      const hrs = /h(ou)?r/i.test(p[i] || '') ? minutes * 60 : minutes;
      return { ok: await g.calendarCreate({ title: p[0], startISO: when, minutes: hrs, location: p[i + 1] || undefined, notes: p[i + 2] || undefined,
        onMade: (ev) => require('./calendarGate').made(ev, p[0]) }) }; // hers: she can take it back off herself
    }
    case 'REDEPLOY':
      return propose(persona, 'redeploy', 'Redeploy the server onto the latest main', 'Restarts the backend (about 1-2 minutes): Telegram bots, T.A.L.O.N. and the crons pause and come back on the newest merged code. If it fails to start, it falls back to the current version. A.R.A. confirms when it\'s live.', {});
    case 'MOVE_NOTE':
    case 'MOVE_FILE':
      if (!p[0] || !p[1]) return { warn: 'MOVE_NOTE needs the note and the folder' };
      return { ok: await g.driveMoveNote(p[0], rest(arg, 1)) };
    case 'EDIT_EVENT':
    case 'UPDATE_EVENT':
    case 'MOVE_EVENT': {
      // [EDIT_EVENT: event title or id | title=…; start=2026-11-05T15:00; minutes=90; location=…; notes=…]
      if (!p[0]) return { warn: `${name} needs the event's title or id` };
      const ch = {};
      for (const kv of rest(arg, 1).split(';')) {
        const i = kv.indexOf('=');
        if (i < 0) { if (kv.trim() && !ch.start) ch.start = kv.trim(); continue; } // a bare time = new start
        const k = kv.slice(0, i).trim().toLowerCase();
        const v = kv.slice(i + 1).trim();
        if (/^(title|name|summary)$/.test(k)) ch.title = v;
        else if (/^(start|time|when|date)$/.test(k)) ch.start = v;
        else if (/^(minutes|duration|length|mins)$/.test(k)) ch.minutes = parseInt(v, 10);
        else if (/^(location|where|place)$/.test(k)) ch.location = v;
        else if (/^(notes|description|details)$/.test(k)) ch.notes = v;
      }
      return { ok: await g.calendarUpdate(p[0], ch) };
    }
    case 'SAVE_NOTE':
    case 'CREATE_NOTE':
      if (!p[0]) return null;
      return saveNote(p[0], rest(arg, 1), persona, { ask });
    case 'EDIT_NOTE':
      if (!p[0]) return null;
      return editNote(p[0], rest(arg, 1), persona, { ask });
    case 'APPEND_NOTE':
      if (!p[0]) return null;
      return appendNote(p[0], rest(arg, 1), persona);
    case 'NOTE_REPLACE':
      if (!p[0]) return null;
      return replaceInNote(p[0], rest(arg, 1), { ask });
    case 'REPLACE_NOTE_ALL':
      if (!p[0]) return null;
      return editNote(p[0], rest(arg, 1), persona, { all: true });
    case 'CREATE_SHEET':
      if (!p[0]) return null;
      return {
        ok: await g.sheetCreate({
          title: p[0],
          columns: (p[1] || '').split(',').map((s) => s.trim()).filter(Boolean),
          values: (p[2] || '').split(',').map((s) => s.trim()).filter(Boolean),
        }),
      };
    case 'SET_REMINDER':
      if (!p[0] || !p[1]) return null;
      await upsertSyncRow('important_dates', newId(), { label: p[0], date: p[1], note: '', created_at: now, updated_at: now });
      return { ok: `reminder saved: ${p[0]} — ${p[1]}` };
    case 'REMIND_ME':
      if (!p[0] || !p[1]) return { warn: 'REMIND_ME needs what | YYYY-MM-DD HH:MM' };
      return require('./reminders').addReminder(p[0], p[1], persona);
    case 'SEND_EMAIL': {
      const [to, subject] = p;
      const body = rest(arg, 2);
      if (!to || !subject || !body) return { warn: 'SEND_EMAIL needs to | subject | body' };
      return propose(persona, 'send_email', 'Send email', `To: ${to}\nSubject: ${subject}\n\n${body.slice(0, 1500)}`, { to, subject, body });
    }
    case 'DELETE_EVENT':
      if (!arg) return null;
      { // one she added by mistake comes off now; any other is asked about by name (server/calendarGate.js)
        const u = await require('./calendarGate').undo(arg, { said: ask });
        if (u.ok || u.warn) return u;
        return propose(persona, 'delete_event', u.label, `Event id: ${u.id}`, { id: u.id });
      }
    case 'DELETE_FILE':
      if (!arg) return null;
      return propose(persona, 'delete_file', 'Move Drive file to trash', `File id: ${arg}`, { id: arg });
    case 'LEAD_EMAIL': {
      const lead = await findLeadRow(p[0]);
      if (!lead) return { warn: `no lead matches "${p[0]}"` };
      const email = (String(lead.contact || '').match(/[^\s@,;<>]+@[^\s@,;<>]+\.[a-z]{2,}/i) || [])[0];
      if (!email) return { warn: `no email on file for ${lead.name}` };
      const body = rest(arg, 2);
      if (!p[1] || !body) return { warn: 'LEAD_EMAIL needs lead | subject | body' };
      return propose(persona, 'lead_email', 'Send outreach email', `To: ${lead.name} <${email}>\nSubject: ${p[1]}\n\n${body.slice(0, 1500)}`,
        { to: email, subject: p[1], body, leadId: lead.sync_id, stage: lead.stage || 'new' });
    }

    // --- tasks ---
    case 'CREATE_TASK': {
      if (!p[0]) return null;
      const due = /^\d{4}-\d{2}-\d{2}$/.test(p[2] || '') ? p[2] : null;
      await upsertSyncRow('tasks', newId(), { title: p[0], notes: p[1] || '', due_date: due, priority: 'normal', completed: 0, created_at: now, updated_at: now });
      const gt = await g.gTaskCreate({ title: p[0], notes: p[1], due }).catch((e) => `Google Tasks copy failed — ${e.message}`);
      return /failed/.test(gt) ? { warn: `task added to the app, but ${gt}` } : { ok: `task added: ${p[0]} (app + Google Tasks)` };
    }
    case 'TASK_EDIT': {
      const t = await findTask(p[0]);
      if (!t || !p[1]) return { warn: `no open task matches "${p[0]}"` };
      const { sync_id: sid, ...data } = t;
      await upsertSyncRow('tasks', sid, { ...data, title: p[1], updated_at: now });
      return { ok: `task renamed: ${t.title} → ${p[1]}` };
    }
    case 'DELETE_TASK': {
      const t = await findTask(arg);
      const gt = await g.gTaskDelete(arg).catch(() => null);
      if (!t && !gt) return { warn: `no open task matches "${arg}"` };
      if (t) await deleteSyncRow('tasks', t.sync_id);
      return { ok: `task deleted: ${t ? t.title : arg}` };
    }

    // --- money ---
    case 'ADD_REVENUE': {
      const amount = parseFloat(String(p[1] || '').replace(/[^0-9.\-]/g, ''));
      if (!p[0] || isNaN(amount)) return { warn: 'ADD_REVENUE needs business | amount' };
      await upsertSyncRow('revenue', newId(), { business: p[0], amount, type: (p[2] || 'income').toLowerCase(), note: p[3] || '', date: todayET(), created_at: now, updated_at: now });
      return { ok: `${(p[2] || 'income').toLowerCase()} logged: ${money(amount)} ${p[0]}` };
    }
    case 'ADD_BUSINESS': {
      // A new business or income stream, with its targets (synced row keyed by the business name, like the app's addBusiness).
      const name = String(p[0] || '').trim();
      if (!name) return { warn: 'ADD_BUSINESS needs a name | monthly | weekly | note' };
      const rows = await syncedRows('business_targets');
      const hit = rows.find((x) => String(x.business || '').toLowerCase() === name.toLowerCase());
      const monthly = parseFloat(String(p[1] || '').replace(/[^0-9.\-]/g, ''));
      const weekly = parseFloat(String(p[2] || '').replace(/[^0-9.\-]/g, ''));
      const note = rest(arg, 3);
      if (hit) {
        const { sync_id: sid, ...data } = hit;
        await upsertSyncRow('business_targets', sid, { ...data, target: isNaN(monthly) ? hit.target : monthly, week_goal: isNaN(weekly) ? hit.week_goal : weekly, notes: note || hit.notes || '', updated_at: now });
        return { ok: `${hit.business} was already on the list — targets updated: ${money(isNaN(monthly) ? hit.target || 0 : monthly)}/mo` };
      }
      const order = rows.reduce((m, x) => Math.max(m, Number(x.sort_order) || 0), -1) + 1;
      await upsertSyncRow('business_targets', name, { business: name, target: isNaN(monthly) ? 0 : monthly, week_goal: isNaN(weekly) ? 0 : weekly, sort_order: order, notes: note || '', updated_at: now });
      return { ok: `business added: ${name}, target ${money(isNaN(monthly) ? 0 : monthly)}/mo` };
    }
    case 'BUSINESS_RENAME': {
      const oldN = String(p[0] || '').trim();
      const newN = String(p[1] || '').trim();
      if (!oldN || !newN) return { warn: 'BUSINESS_RENAME needs old name | new name' };
      const b = await findBusiness(oldN);
      if (!b) return { warn: `no business named "${oldN}" on the list` };
      if (!sameName(oldN, newN) && await findBusiness(newN)) return { warn: `"${newN}" is already on the list — use BUSINESS_MERGE to combine them` };
      const { sync_id: sid, ...data } = b;
      const rev = await revenueRows(b.business);
      // New row first, then relink, then drop the old key: a failure part-way leaves the old row intact.
      await upsertSyncRow('business_targets', newN, { ...data, business: newN, updated_at: now });
      for (const r of rev) { const { sync_id: rid, ...rd } = r; await upsertSyncRow('revenue', rid, { ...rd, business: newN, updated_at: now }); }
      if (sid !== newN) await deleteSyncRow('business_targets', sid);
      await logBusinessChange(`'${b.business}' was renamed '${newN}' — same business, same targets and revenue`);
      return { ok: `Renamed '${b.business}' to '${newN}' — ${rev.length} revenue entries relinked.` };
    }
    case 'BUSINESS_MERGE': {
      const absorbed = String(p[0] || '').trim();
      const into = String(p[1] || '').trim();
      if (!absorbed || !into) return { warn: 'BUSINESS_MERGE needs name being absorbed | into this name' };
      if (sameName(absorbed, into)) return { warn: 'BUSINESS_MERGE needs two different businesses' };
      const a = await findBusiness(absorbed);
      const k = await findBusiness(into);
      if (!a) return { warn: `no business named "${absorbed}" on the list` };
      if (!k) return { warn: `no business named "${into}" on the list` };
      const aRev = await revenueRows(a.business);
      const moved = monthIncome(aRev);
      const before = monthIncome(await revenueRows(k.business));
      for (const r of aRev) { const { sync_id: rid, ...rd } = r; await upsertSyncRow('revenue', rid, { ...rd, business: k.business, updated_at: now }); }
      const { sync_id: ksid, ...kd } = k;
      await upsertSyncRow('business_targets', ksid, { ...kd, notes: [k.notes, `(absorbed ${a.business} on ${todayET()})`].filter(Boolean).join('\n'), updated_at: now });
      await deleteSyncRow('business_targets', a.sync_id);
      await logBusinessChange(`'${a.business}' was merged into '${k.business}'`);
      return { ok: `Merged '${a.business}' into '${k.business}' — ${money(moved)} month-to-date moved (${aRev.length} entries); '${k.business}' is now ${money(before + moved)} this month (was ${money(before)}); its targets are unchanged.` };
    }
    case 'BUSINESS_RETIRE': {
      // Never deleted: flagged inactive with the reason and date; revenue history stays.
      const b = await findBusiness(p[0]);
      if (!b) return { warn: `no business named "${p[0]}" on the list` };
      const { sync_id: sid, ...data } = b;
      const reason = rest(arg, 1);
      await upsertSyncRow('business_targets', sid, { ...data, active: false, retired_reason: reason, retired_at: todayET(), updated_at: now });
      await logBusinessChange(`'${b.business}' was retired${reason ? ` (${reason})` : ''}`);
      return { ok: `Retired '${b.business}'${reason ? ` — ${reason}` : ''}. Its revenue history is kept; [BUSINESS_RESTORE: ${b.business}] brings it back.` };
    }
    case 'BUSINESS_RESTORE': {
      const b = await findBusiness(p[0]);
      if (!b) return { warn: `no business named "${p[0]}" on the list` };
      const { sync_id: sid, retired_reason, retired_at, ...data } = b;
      await upsertSyncRow('business_targets', sid, { ...data, active: true, updated_at: now });
      await logBusinessChange(`'${b.business}' is active again`);
      return { ok: `'${b.business}' is back on the active list.` };
    }
    case 'BUSINESS_NOTE': {
      // [BUSINESS_NOTE: name | text] replaces the note.
      const b = await findBusiness(p[0]);
      if (!b) return { warn: `no business named "${p[0]}" on the list` };
      const { sync_id: sid, ...data } = b;
      await upsertSyncRow('business_targets', sid, { ...data, notes: rest(arg, 1), updated_at: now });
      return { ok: `note updated: ${b.business}` };
    }
    case 'SET_TARGET': {
      const q = String(p[0] || '').toLowerCase();
      const b = (await syncedRows('business_targets')).find((x) => String(x.business || '').toLowerCase().includes(q));
      if (!b) return { warn: `no business matches "${p[0]}"` };
      const monthly = parseFloat(p[1]);
      const weekly = p[2] != null ? parseFloat(p[2]) : NaN;
      const { sync_id: sid, ...data } = b;
      await upsertSyncRow('business_targets', sid, {
        ...data, target: isNaN(monthly) ? b.target : monthly, week_goal: isNaN(weekly) ? b.week_goal : weekly, updated_at: now,
      });
      return { ok: `target set: ${b.business} ${money(isNaN(monthly) ? b.target : monthly)}/mo` };
    }

    // --- HUD ---
    case 'UPDATE_SCORE': {
      const n = parseInt(arg, 10);
      if (isNaN(n)) return null;
      await hudPatch({ empire_score: n });
      return { ok: `Empire Score → ${n}%` };
    }
    case 'UPDATE_HUD':
      if (!p[0] || p[1] == null) return null;
      await hudPatch({ [p[0]]: rest(arg, 1) });
      return { ok: `HUD ${p[0]} updated` };
    case 'SET_WORD':
      if (!p[0]) return null;
      await hudPatch({ word_of_day: p[0], word_phonetic: p[1] || '', word_def: p[2] || '' });
      return { ok: `word of the day: ${p[0]}` };
    case 'SET_VERSE':
      if (!p[0]) return null;
      await hudPatch({ verse_of_day: p[0], verse_ref: p[1] || '' });
      return { ok: 'verse of the day set' };
    case 'SET_FACT':
      if (!arg) return null;
      await hudPatch({ fact_of_day: arg });
      return { ok: 'fact of the day set' };
    case 'ROUTINE_DONE': {
      const { items, done } = await routine();
      const hit = [];
      for (const ref of String(arg).split(',').map((s) => s.trim()).filter(Boolean)) {
        const it = findRoutineItem(items, ref);
        if (it) { done[it.id] = true; hit.push(it.label); }
      }
      if (!hit.length) return { warn: `no routine item matches "${arg}"` };
      await hudPatch({ morning_routine_done: JSON.stringify(done) });
      return { ok: `routine checked: ${hit.join(', ')}` };
    }
    case 'ROUTINE_ADD': {
      if (!arg) return null;
      const { items } = await routine();
      await hudPatch({ morning_routine: JSON.stringify([...items, { id: routineId(items.length), label: arg }]) });
      return { ok: `routine item added: ${arg}` };
    }
    case 'ROUTINE_REMOVE': {
      const { items, done } = await routine();
      const it = findRoutineItem(items, arg);
      if (!it) return { warn: `no routine item matches "${arg}"` };
      delete done[it.id];
      await hudPatch({ morning_routine: JSON.stringify(items.filter((i) => i.id !== it.id)), morning_routine_done: JSON.stringify(done) });
      return { ok: `routine item removed: ${it.label}` };
    }
    case 'ROUTINE_RENAME': {
      const { items } = await routine();
      const it = findRoutineItem(items, p[0]);
      if (!it || !p[1]) return { warn: `no routine item matches "${p[0]}"` };
      const was = it.label;
      it.label = p[1];
      await hudPatch({ morning_routine: JSON.stringify(items) });
      return { ok: `routine item renamed: ${was} → ${p[1]}` };
    }
    case 'BATMAN_SET': {
      const h = (await syncedRow('hud_state', 'singleton')) || {};
      const t = asObject(h.batman_template, []);
      const key = String(p[0] || '').toLowerCase().slice(0, 3);
      const d = Array.isArray(t) ? t.find((x) => String(x.day || '').toLowerCase().slice(0, 3) === key) : null;
      if (!d) return { warn: `Batman Protocol has no day "${p[0]}" yet — set the template up in the app first` };
      if (p[1] != null) d.label = p[1];
      if (p[2] != null) d.desc = p[2];
      await hudPatch({ batman_template: JSON.stringify(t) });
      return { ok: `Batman Protocol ${d.day}: ${d.label}` };
    }

    // --- leads ---
    case 'LEAD_ADD': {
      const [lname, business, website, contact, bottleneck, segment] = p;
      if (!lname) return null;
      if (!/inbound[\s-]?signal/i.test(segment || '') && !leadHasContact(contact)) return { warn: `lead "${lname}" not added — needs a phone or email` };
      await addLead({ name: lname, business: business || '', website: website || '', contact: contact || '', bottleneck: bottleneck || '', segment: segment || '' });
      return { ok: `lead added: ${lname}` };
    }
    case 'LEAD_UPDATE': {
      const lead = await findLeadRow(p[0]);
      if (!lead) return { warn: `no lead matches "${p[0]}"` };
      const patch = {};
      for (const pair of rest(arg, 1).split(';')) {
        const eq = pair.indexOf('=');
        if (eq < 0) continue;
        const k = pair.slice(0, eq).trim().toLowerCase();
        const v = pair.slice(eq + 1).trim();
        if (k === 'log') await appendLeadLog(lead.sync_id, v);
        else if (['name', 'business', 'website', 'contact', 'bottleneck', 'segment', 'value', 'stage', 'next_action', 'next_touch'].includes(k)) patch[k] = v;
      }
      if (Object.keys(patch).length) await updateLead(lead.sync_id, patch);
      return { ok: `lead updated: ${lead.name}` };
    }
    case 'LEAD_LOG': {
      const lead = await findLeadRow(p[0]);
      if (!lead) return { warn: `no lead matches "${p[0]}"` };
      await appendLeadLog(lead.sync_id, rest(arg, 1));
      return { ok: `logged on ${lead.name}` };
    }

    // --- THE FIRM ---
    case 'PROJECT_START': {
      if (!p[0]) return null;
      const target = (p[2] || '').toLowerCase();
      let repo = null;
      let mode = 'new';
      if (target.includes('/')) { const [o, r] = target.split('/'); repo = { owner: o.trim(), repo: r.trim() }; mode = 'existing'; }
      else if (target === 'empire') { repo = { owner: 'lulrell37', repo: 'lulrell37-Empire-OS-V2' }; mode = 'empire'; }
      await setSetting('active_project', JSON.stringify({ name: p[0], brief: p[1] || '', target: mode, repo, contributions: [], startedAt: now }));
      return { ok: `project opened: ${p[0]}${mode === 'new' ? ' (its repo is created from the app when the first build is filed)' : ''}` };
    }
    case 'PROJECT_DONE':
    case 'PROJECT_CLOSE':
    case 'PROJECT_COMPLETE':
    case 'PROJECT_END': {
      const proj = await activeProject();
      await setSetting('active_project', '');
      return { ok: proj ? `project closed: ${proj.name}` : 'no project was open' };
    }
    case 'BUILD_REQUEST': {
      // With GITHUB_TOKEN on the server it files to Claude Code (after his tap,
      // same as the app). Without it, keep the spec safe in Drive (or the app's
      // notes) so it can be filed from the app.
      const proj = await activeProject();
      if (builds.configured()) {
        const first = String(arg).trim().split('\n')[0].slice(0, 90);
        return propose(persona, 'build_request', 'File this build to Claude Code', `${first}\n\n${String(arg).trim().slice(0, 1200)}`, { spec: arg, projectName: proj ? proj.name : null });
      }
      const title = `Build Spec — ${proj ? proj.name : todayET()}`;
      try {
        await g.saveDriveNote(title, arg);
        return { warn: `build spec saved to Drive as "${title}" — filing it to GitHub still needs the app open` };
      } catch {
        await upsertSyncRow('notes', newId(), { title, content: arg, persona, created_at: now, updated_at: now });
        return { warn: `build spec saved to the app's Notes as "${title}" — filing it to GitHub still needs the app open` };
      }
    }
    case 'BUILD_REPLY': {
      const [ref, ...rest] = arg.split('|');
      const n = parseInt(String(ref).replace(/\D/g, ''), 10);
      const answer = rest.join('|').trim();
      if (!n || !answer) return { warn: 'BUILD_REPLY needs #issue | answer' };
      if (!builds.configured()) return { warn: 'answering Claude Code needs GITHUB_TOKEN on the server — answer it from the app' };
      await builds.replyToBuild(n, answer);
      return { ok: `answer sent to Claude Code on #${n}` };
    }
    case 'BUILD_MERGE': {
      const n = parseInt(String(arg).replace(/\D/g, ''), 10);
      if (!n) return { warn: 'BUILD_MERGE needs an issue number' };
      if (!builds.configured()) return { warn: 'merging needs GITHUB_TOKEN on the server — merge it from the app' };
      return propose(persona, 'build_merge', `Merge build #${n} into main and start the APK build`, `Ships build #${n}: squash-merges its PR into main, which kicks off the Android build.`, { n });
    }
    case 'BUILD_CANCEL': {
      const n = parseInt(String(arg).replace(/\D/g, ''), 10);
      if (!n) {
        // No number: say what is really open instead of a bare error next to a reply that claims a cancel (2026-12-10).
        const open = (await syncedRows('build_jobs').catch(() => [])).filter((j) => j.state && !['pushed', 'failed', 'cancelled'].includes(j.state));
        if (!open.length) return { warn: 'BUILD_CANCEL: nothing was cancelled because no build is open (nothing was filed, so there is nothing to drop)' };
        return { warn: `BUILD_CANCEL needs an issue number — nothing was cancelled. Open builds: ${open.map((j) => `#${j.issue_number || '?'} ${String(j.title || j.spec || '').slice(0, 50)}`).join('; ')}` };
      }
      if (!builds.configured()) return { warn: 'cancelling needs GITHUB_TOKEN on the server — cancel it from the app' };
      return { ok: await builds.cancelBuild(n) };
    }
    default:
      return null;
  }
}

// --- confirmations -----------------------------------------------------------

async function takePending(id) {
  const { rows } = await query("UPDATE tg_pending SET resolved = 'running' WHERE id = $1 AND resolved IS NULL RETURNING *", [id]);
  return rows[0] || null;
}
async function resolvePending(id, state) {
  await query('UPDATE tg_pending SET resolved = $2 WHERE id = $1', [id, state]);
}

// Run a confirmed action. Returns { ok, text, row } — row null when it was
// already handled (a double tap) or never existed.
async function runPending(id) {
  const row = await takePending(id);
  if (!row) return { ok: false, text: 'Already handled.', row: null };
  const pl = row.payload || {};
  try {
    let text;
    if (row.kind === 'send_email') {
      await g.gmailSend(pl);
      text = `Sent to ${pl.to}.`;
    } else if (row.kind === 'lead_email') {
      await g.gmailSend(pl);
      await appendLeadLog(pl.leadId, `Emailed: ${pl.subject}`);
      if (pl.stage === 'new') await updateLead(pl.leadId, { stage: 'contacted' });
      text = `Sent to ${pl.to} — logged on the lead.`;
    } else if (row.kind === 'delete_event') {
      text = await g.calendarDelete(pl.id);
    } else if (row.kind === 'delete_file') {
      text = await g.driveTrash(pl.id);
    } else if (row.kind === 'build_request') {
      const r = await builds.fileBuildRequest(pl.spec, { projectName: pl.projectName });
      text = `Filed as #${r.issueNumber} — Claude Code is on it (${r.url}). I'll tell you when it has a question or a PR.`;
    } else if (row.kind === 'build_merge') {
      text = await builds.mergeBuild(pl.n);
    } else if (row.kind === 'autofix_merge') {
      text = await require('./autoFix').mergeFix(pl.pr, pl.worker);
    } else if (row.kind === 'redeploy') {
      text = await require('./redeploy').requestRedeploy(row.persona);
    } else if (row.kind === 'etsy_listing') {
      // A listing change S.E.L.E.N.E. / S.C.R.I.B.E. / others proposed (server/etsy.js); he tapped Confirm.
      text = await require('./etsy').applyUpdate(pl);
    } else if (row.kind === 'etsy_edit') {
      // A planned set of Etsy changes (server/etsyEdit.js); he tapped Confirm.
      text = await require('./etsyEdit').run(pl.plan);
    } else if (row.kind === 'venture_start') {
      // The new-venture order he tapped Yes on (server/personaRuntime.js ventureStep); a card left for 30 min is dropped.
      if (Date.now() - Number(row.created_at) > 30 * 60 * 1000) throw new Error('that card expired; say it again if you still want it');
      text = await require('./personaRuntime').runVentureConfirmed(pl);
    } else if (row.kind === 'worker_start') {
      // A worker J.A.R.V.I.S. proposed; he tapped Start (server/workers.js startGate).
      await require('./workers').rememberGo(pl.arg, 'card'); // his tap is his go on this plan: no second card for it
      text = await require('./workers').tag('WORKER_START', pl.arg, { askedBy: pl.askedBy || '', tapped: true });
    } else if (row.kind === 'shopify_edit') {
      // A Shopify product change he has tapped Confirm on (server/shopify.js proposeEdit / proposePublish).
      text = await require('./shopify').run(pl);
    } else if (row.kind === 'eleven_create') {
      // An ElevenLabs video / ad / MCP generation he has tapped Confirm on (server/elevenCreative.js propose).
      text = await require('./elevenCreative').runConfirmed(pl);
    } else if (row.kind === 'printify_publish') {
      // A draft he has tapped Confirm on (server/printify.js proposePublish).
      text = await require('./printify').runPublish(pl);
    } else if (row.kind === 'worker_tag') {
      // A code worker's tag (server/workerTools.js) he has now tapped Confirm on.
      text = await require('./workerTools').runConfirmed(pl);
    } else if (String(row.kind).startsWith('talon_')) {
      // T.A.L.O.N. on his order (server/talonCommands.js) — a live-account trade
      // action or the switch to live.
      text = `T.A.L.O.N.: ${await require('./talonCommands').runAction(row.kind.slice(6), pl)}`;
    } else {
      throw new Error(`unknown action ${row.kind}`);
    }
    await resolvePending(id, 'done');
    return { ok: true, text, row };
  } catch (e) {
    await resolvePending(id, 'failed');
    return { ok: false, text: `Failed — ${e.message}`, row };
  }
}
async function cancelPending(id) {
  const row = await takePending(id);
  if (row) await resolvePending(id, 'cancelled');
  // A card with several buttons (T.A.L.O.N.'s "switched off" choice): cancel closes the others too.
  if (row && row.payload && row.payload.group) await query("UPDATE tg_pending SET resolved = 'cancelled' WHERE resolved IS NULL AND payload->>'group' = $1", [row.payload.group]).catch(() => {});
  return row;
}

// Tags readTag / writeTag own, for the caller's routing.
const READ_TAGS = new Set(['READ_EMAIL', 'READ_EMAIL_ID', 'READ_CALENDAR', 'LIST_NOTES', 'SEARCH_DRIVE', 'READ_FILE_ID', 'READ_NOTE', 'READ_TASKS', 'LEADS', 'LEAD_LIST', 'EXPENSE_SUMMARY', 'READ_BUSINESS']);

module.exports = { propose, readTag, writeTag, saveNote, editNote, appendNote, replaceInNote, shrinkWarn, runPending, cancelPending, READ_TAGS, PROJECT_ROLES, activeProject, deleteSyncRow };
