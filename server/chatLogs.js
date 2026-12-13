// Readable daily chat logs in Drive (owner, 2026-11-28: "build the drive daily logs for
// each persona… a different note for each persona. Just separate the days with the date
// so it keeps going."). chatBackup.js keeps the machine copy (gzip JSON per day); this is
// the one he reads: for each persona a Google Doc "Chat Log — <name>" in Drive › Empire OS
// Backups › Chat Logs. Every finished ET day is APPENDED under a date heading
//   === Saturday, November 28, 2026 ===
// then each message as "6:41 PM — Mr. Burrus: …" / "6:41 PM — A.R.A.: …" in time order
// (Telegram and the app together; ONLY his direct conversation with that persona: briefs,
// pass-offs, desk alerts, hand-offs, group lines, receipts and lookup blocks are left out,
// see chatFilter.js; voice cues and command tags stripped like the display does).
//
// Days are never written twice: `app_settings.chat_logs` keeps each persona's last logged
// day. A past day that gets messages later (the phone's imported history, chatBackup's
// `redoDays` → `noteLate`) is not rewritten; its new messages (rows past the id mark of the
// last run) are appended under "=== <date> (late additions) ===". A Google Doc holds about
// a million characters, so a note is closed at PART_CHARS (900,000) and the log goes on in
// "Chat Log — <name> (Part 2)", and so on. The backfill of all past days goes in batches
// (days are joined into appends of up to FLUSH_CHARS, one day read at a time, a time
// budget per run, and `memoryRoom` stops it when the VM is short of RAM; the next run
// carries on from the last saved day).
//
// 3:25 AM ET, after the nightly backup (`CHAT_LOGS=off`, spoken switch `chat_logs`).
// Failures log `chat logs failed: …` (sentinel SCHEDULED). `[CHAT_LOG]` shows the status,
// `[CHAT_LOG: ara]` (or `all`) runs it now. node server/scripts/test-chat-logs.js.
const FOLDER = ['Empire OS Backups', 'Chat Logs'];
const DOC_MIME = 'application/vnd.google-apps.document';
const PART_CHARS = Number(process.env.CHAT_LOG_PART_CHARS) || 900000;
const FLUSH_CHARS = 150000;
const BUDGET_MS = (Number(process.env.CHAT_LOGS_BUDGET_MIN) || 25) * 60 * 1000;
const SETTING = 'chat_logs';
const TZ = 'America/New_York';

let deps = null;
const d = () => deps || {
  db: require('./db'), google: require('./google'), store: require('./syncStore'),
  backup: require('./chatBackup'), roster: () => require('./personas').ROSTER,
  stripCues: (t) => require('./voiceCues').stripCues(t),
};

const qEsc = (s) => String(s).replace(/\\/g, '\\\\').replace(/'/g, "\\'");
const OWN_SQL = ["[SENT ON YOUR OWN%", "[YOU SENT THIS TO MR. BURRUS THROUGH A.R.A.%"];

// Command tags are UPPERCASE in square brackets, with nested brackets inside the argument.
function stripTagText(text) {
  const s = String(text || '');
  const head = /\[[A-Z][A-Z0-9_]{2,}(?=[:\]])/g;
  let out = '', at = 0, m;
  while ((m = head.exec(s))) {
    if (m.index < at) continue;
    let depth = 0, end = -1;
    for (let i = m.index; i < s.length; i++) {
      if (s[i] === '[') depth++;
      else if (s[i] === ']' && --depth === 0) { end = i + 1; break; }
    }
    if (end < 0) end = s.length; // a tag cut off mid-note runs to the end
    out += s.slice(at, m.index); at = end; head.lastIndex = end;
  }
  return (out + s.slice(at)).replace(/[ \t]+\n/g, '\n').replace(/\n{3,}/g, '\n\n').trim();
}

const clean = (t) => stripTagText(d().stripCues(stripTagText(t)));
const nameOf = (id) => { const r = d().roster()[id]; return (r && r.name) || String(id).toUpperCase(); };
const timeET = (ms) => new Intl.DateTimeFormat('en-US', { timeZone: TZ, hour: 'numeric', minute: '2-digit' }).format(new Date(ms)).replace(/\u202f/g, ' ');
const headingFor = (day, late) => `=== ${new Intl.DateTimeFormat('en-US', { timeZone: TZ, weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' }).format(new Date(`${day}T12:00:00Z`))}${late ? ' (late additions)' : ''} ===`;

// One day's section, or '' when nothing readable is left.
function section(day, rows, persona, late = false) {
  const lines = [];
  for (const r of rows) {
    const text = clean(r.content);
    if (!text) continue;
    lines.push(`${timeET(Number(r.ts))} — ${r.role === 'user' ? 'Mr. Burrus' : nameOf(persona)}: ${text}`);
  }
  return lines.length ? `${headingFor(day, late)}\n\n${lines.join('\n\n')}\n\n\n` : '';
}

async function readState() {
  try { const s = JSON.parse((await d().store.getSetting(SETTING)) || '{}') || {}; return { personas: {}, redo: [], ...s }; } catch { return { personas: {}, redo: [] }; }
}
const saveState = (s) => d().store.setSetting(SETTING, JSON.stringify({ ...s, at: Date.now() }));

// chatBackup.redoDays calls this: past days that got messages after they were logged.
async function noteLate(days) {
  const s = await readState();
  s.redo = [...new Set([...(s.redo || []), ...days])].sort();
  await saveState(s);
}

function memoryRoom() {
  const os = require('os');
  const freeMb = Math.round(os.freemem() / 1048576), rssMb = Math.round(process.memoryUsage().rss / 1048576);
  const minFree = Number(process.env.CHAT_LOGS_MIN_FREE_MB) || 400, maxRss = Number(process.env.CHAT_LOGS_MAX_RSS_MB) || 900;
  if (freeMb < minFree || rssMb > maxRss) throw new Error(`stopped to protect the server: ${freeMb} MB free, process at ${rssMb} MB`);
}

const partName = (persona, n) => `Chat Log — ${nameOf(persona)}${n > 1 ? ` (Part ${n})` : ''}`;

// The Doc for part n of a persona's log: from state, else found by name, else made.
async function docFor(folder, persona, ps, n) {
  const { gapi } = d().google;
  ps.parts = ps.parts || [];
  if (ps.parts[n - 1]) return ps.parts[n - 1];
  const name = partName(persona, n);
  const hit = await gapi('/drive/v3/files', { query: { q: `trashed=false and mimeType='${DOC_MIME}' and name='${qEsc(name)}' and '${folder}' in parents`, pageSize: 1, fields: 'files(id)' } });
  let id = hit && hit.files && hit.files[0] && hit.files[0].id, chars = 0;
  if (id) {
    const doc = await gapi(`https://docs.googleapis.com/v1/documents/${id}`, { query: { fields: 'body/content/endIndex' } });
    const c = (doc && doc.body && doc.body.content) || [];
    chars = Math.max(0, ((c[c.length - 1] && c[c.length - 1].endIndex) || 1) - 1);
  } else {
    id = (await gapi('/drive/v3/files', { method: 'POST', json: { name, mimeType: DOC_MIME, parents: [folder] }, query: { fields: 'id' } })).id;
  }
  ps.parts[n - 1] = { id, name, chars };
  return ps.parts[n - 1];
}

async function appendText(docId, text) {
  await d().google.gapi(`https://docs.googleapis.com/v1/documents/${docId}:batchUpdate`, { method: 'POST', json: { requests: [{ insertText: { endOfSegmentLocation: {}, text } }] } });
}

// Text goes to the persona's newest part; a part that would pass PART_CHARS is closed and
// the log continues in the next. A block is cut at a blank line to fit, never mid-message.
async function appendLog(folder, persona, ps, text) {
  ps.parts = ps.parts || [];
  let n = Math.max(1, ps.parts.length);
  let rest = text;
  while (rest) {
    const part = await docFor(folder, persona, ps, n);
    const room = PART_CHARS - part.chars;
    let piece = rest;
    if (piece.length > room) {
      const cut = rest.lastIndexOf('\n\n', room);
      if (cut > 0) piece = rest.slice(0, cut + 2);
      else piece = part.chars > 0 ? '' : rest.slice(0, room); // nothing fits: the next part
    }
    if (!piece) { n += 1; continue; }
    await appendText(part.id, piece);
    part.chars += piece.length;
    rest = rest.slice(piece.length);
    if (rest) n += 1;
  }
}

async function personasWithMessages() {
  const { rows } = await d().db.query('SELECT DISTINCT persona FROM tg_messages ORDER BY persona');
  return rows.map((r) => r.persona);
}

const PAGE_ROWS = 2000;
// Rows of a persona after an id mark, oldest id first (alerts are left out by the caller).
async function rowsAfter(persona, afterId) {
  const { rows } = await d().db.query('SELECT id, persona, role, content, ts FROM tg_messages WHERE persona = $1 AND id > $2 ORDER BY id ASC LIMIT $3', [persona, afterId, PAGE_ROWS]);
  return rows;
}

// Text for a batch of rows, by ET day in order. `ps.lastDay` is the newest day with a
// heading in the note: a newer day gets its heading (the first message of a day), the same
// day just continues, an older day (imported history) goes under "(late additions)".
function batchText(rows, persona, ps) {
  const byDay = new Map();
  for (const r of rows.slice().sort((a, b) => Number(a.ts) - Number(b.ts) || Number(a.id) - Number(b.id))) {
    const day = d().backup.etDay(Number(r.ts));
    if (!byDay.has(day)) byDay.set(day, []);
    byDay.get(day).push(r);
  }
  let out = '', days = 0;
  for (const day of [...byDay.keys()].sort()) {
    const block = section(day, byDay.get(day), persona, day < (ps.lastDay || ''));
    if (!block) continue;
    if (day === ps.lastDay) out += block.replace(/^=== .* ===\n\n/, '').replace(/\n\n\n$/, '\n\n'); // same day: no new heading
    else { out += block; days += 1; }
    if (day > (ps.lastDay || '')) ps.lastDay = day;
  }
  return { text: out, days };
}

// One persona: every readable message past its id mark goes to the note, in batches; the
// mark moves only after a batch is in Drive, so nothing is written twice or skipped.
async function logPersona(folder, persona, state, deadline) {
  const ps = (state.personas[persona] = state.personas[persona] || { lastDay: '', parts: [], days: 0 });
  // Notes written by the nightly-only version: everything up to the last global mark is in.
  if (ps.lastId == null) ps.lastId = ps.lastDay ? Number(state.maxId) || 0 : 0;
  let carry = !!ps.carry, written = 0, more = false, buf = '', bufId = ps.lastId, bufDays = 0, bufLastDay = ps.lastDay || '';
  const flush = async () => {
    if (buf) await appendLog(folder, persona, ps, buf);
    ps.lastId = bufId; ps.lastDay = bufLastDay; ps.carry = carry; ps.days = (ps.days || 0) + bufDays; ps.at = Date.now();
    written += bufDays; buf = ''; bufDays = 0;
    await saveState(state);
  };
  for (;;) {
    if (Date.now() > deadline) { more = true; break; }
    memoryRoom();
    const page = await rowsAfter(persona, bufId);
    if (!page.length) break;
    const probe = { lastDay: bufLastDay };
    const conv = require('./chatFilter').conversation(page, carry);
    carry = conv.carry;
    const { text, days } = batchText(conv.kept, persona, probe);
    buf += text; bufDays += days; bufLastDay = probe.lastDay;
    bufId = Number(page[page.length - 1].id);
    if (buf.length > FLUSH_CHARS || page.length < PAGE_ROWS) await flush();
    if (page.length < PAGE_ROWS) break;
  }
  if (bufId !== ps.lastId || buf) await flush();
  return { written, more };
}

// ---- rebuild: empty every existing note of a persona, start its log over ------------
// Used once when the filter changes (FILTER_V) and by [CHAT_LOG: rebuild]. Part 1 is
// emptied (kept, so its link stays); Part 2+ are trashed; the persona's state is reset so
// the next run writes the whole history again through the current filter.
async function emptyDoc(id) {
  const { gapi } = d().google;
  const doc = await gapi(`https://docs.googleapis.com/v1/documents/${id}`, { query: { fields: 'body/content/endIndex' } });
  const c = (doc && doc.body && doc.body.content) || [];
  const end = ((c[c.length - 1] && c[c.length - 1].endIndex) || 1) - 1;
  if (end > 1) await gapi(`https://docs.googleapis.com/v1/documents/${id}:batchUpdate`, { method: 'POST', json: { requests: [{ deleteContentRange: { range: { startIndex: 1, endIndex: end } } }] } });
}
async function resetPersona(folder, persona, state) {
  const { gapi } = d().google;
  const base = partName(persona, 1);
  const hit = await gapi('/drive/v3/files', { query: { q: `trashed=false and mimeType='${DOC_MIME}' and '${folder}' in parents`, pageSize: 1000, fields: 'files(id,name)' } });
  const files = (hit && hit.files) || [];
  const ps = state.personas[persona];
  const before = ps ? (ps.parts || []).reduce((a, x) => a + x.chars, 0) : 0;
  for (const f of files) {
    if (f.name === base) await emptyDoc(f.id);
    else if (new RegExp(`^${base.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')} \\(Part \\d+\\)$`).test(f.name)) await gapi(`/drive/v3/files/${f.id}`, { method: 'PATCH', json: { trashed: true } });
  }
  state.personas[persona] = { lastDay: '', parts: [], days: 0, lastId: 0, carry: false };
  return before;
}
const FILTER_V = 2;
async function rebuildAll(folder, state, ids) {
  state.rebuilt = state.rebuilt || {};
  for (const persona of ids) state.rebuilt[persona] = { before: await resetPersona(folder, persona, state), at: Date.now() };
  state.filterV = FILTER_V; state.maxId = 0;
  await saveState(state);
}

// One writer at a time: the state is one blob and a Doc's end moves with every append.
let chain = Promise.resolve();
const locked = (fn) => { const run = chain.then(fn, fn); chain = run.catch(() => {}); return run; };

const isOff = () => String(process.env.CHAT_LOGS || '').toLowerCase() === 'off';
async function switchedOff() { try { return !(await require('./switches').isOn('chat_logs')); } catch { return false; } }

// `only`: a persona id or 'all'. Live flushes and the 3:25 AM catch-up share this.
function tick({ only = null, live = false } = {}) {
  if (isOff()) return Promise.resolve({ skipped: 'CHAT_LOGS=off' });
  return locked(async () => {
    if (live && await switchedOff()) return { skipped: 'switched off' };
    const state = await readState();
    const folder = await d().backup.folderId(FOLDER);
    const deadline = Date.now() + BUDGET_MS;
    if (state.filterV !== FILTER_V || (only === 'rebuild')) {
      const all = (await personasWithMessages());
      await rebuildAll(folder, state, all);
      if (only === 'rebuild') only = 'all';
    }
    const ids = live && only && only !== 'all' ? [only] : (await personasWithMessages()).filter((p) => !only || only === 'all' || p === only);
    let days = 0, more = false;
    const failures = [];
    for (const persona of ids) {
      try {
        const r = await logPersona(folder, persona, state, deadline);
        days += r.written; more = more || r.more;
      } catch (e) {
        failures.push(`${nameOf(persona)}: ${e.message}`);
        if (/stopped to protect/.test(e.message)) { more = true; break; }
      }
    }
    state.redo = []; // late days are picked up by id now
    state.maxId = Math.max(0, ...Object.values(state.personas).map((p) => p.lastId || 0));
    await saveState(state);
    if (failures.length) throw new Error(failures.join('; ').slice(0, 400));
    return { days, more, personas: ids.length };
  });
}

// ---- live: called after a message is saved to tg_messages -----------------------------
// Debounced per persona so a burst is one Drive write; never throws, never waits.
const DEBOUNCE_MS = () => (Number(process.env.CHAT_LOG_DEBOUNCE_S) || 45) * 1000;
const RETRY_MS = () => (Number(process.env.CHAT_LOG_RETRY_S) || 60) * 1000;
const MAX_TRIES = 5;
const timers = new Map();
function arm(persona, ms, tries) {
  if (timers.has(persona)) return;
  const t = setTimeout(async () => {
    timers.delete(persona);
    try {
      await tick({ only: persona, live: true });
    } catch (e) {
      console.error(`chat logs failed: live ${persona}: ${e.message}`);
      if (tries + 1 < MAX_TRIES) arm(persona, RETRY_MS() * (tries + 1), tries + 1); // else the 3:25 AM run catches up
    }
  }, ms);
  if (t.unref) t.unref();
  timers.set(persona, t);
}
function notify(persona) {
  try { if (persona && !isOff()) arm(String(persona), DEBOUNCE_MS(), 0); } catch (e) { console.error('chat logs failed: notify:', e.message); }
}

async function status() {
  const s = await readState();
  const lines = Object.entries(s.personas || {}).filter(([, v]) => v.lastDay).map(([p, v]) => `${nameOf(p)}: through ${v.lastDay}, ${v.days || 0} days, ${(v.parts || []).length} note${(v.parts || []).length === 1 ? '' : 's'} (${(v.parts || []).reduce((a, x) => a + x.chars, 0).toLocaleString('en-US')} chars)`);
  return lines.length ? `Daily chat logs in Drive › ${FOLDER.join(' › ')}:\n${lines.join('\n')}` : 'No chat log has been written yet (it starts a few minutes after boot, or [CHAT_LOG: all] now).';
}

// [CHAT_LOG] status · [CHAT_LOG: ara] / [CHAT_LOG: all] runs it now.
const CHAT_LOG_TOOLS = ` - DAILY CHAT LOGS (Drive): each persona has a readable note "Chat Log — <name>" in Empire OS Backups › Chat Logs, a new dated section per finished day (appended within about a minute of each message, plus a 3:25 AM ET catch-up). [CHAT_LOG] shows how far each one is; [CHAT_LOG: ara] (a persona, or all) writes the finished days now.`;
async function chatLogTag(arg) {
  const want = String(arg || '').trim().toLowerCase();
  if (!want) return status();
  if (want === 'rebuild') { const r = await tick({ only: 'rebuild' }); return r.skipped ? `not run: ${r.skipped}` : `✓ rebuilt every log through the conversation-only filter\n${await status()}`; }
  let id = 'all';
  if (want !== 'all') {
    id = require('./personas').resolvePersonaId(want);
    if (!id) return `no persona called "${arg}"`;
  }
  const r = await tick({ only: id });
  return r.skipped ? `not run: ${r.skipped}` : `✓ wrote ${r.days} day${r.days === 1 ? '' : 's'} across ${r.personas} persona${r.personas === 1 ? '' : 's'}${r.more ? ' (more waiting for the next run)' : ''}\n${await status()}`;
}

module.exports = { tick, rebuildAll, notify, noteLate, status, chatLogTag, section, stripTagText, clean, appendLog, headingFor, CHAT_LOG_TOOLS, PART_CHARS, FOLDER, _set: (x) => { deps = x; }, _timers: timers };
