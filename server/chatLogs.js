// Readable daily chat logs in Drive (owner, 2026-11-28: "build the drive daily logs for
// each persona… a different note for each persona. Just separate the days with the date
// so it keeps going."). chatBackup.js keeps the machine copy (gzip JSON per day); this is
// the one he reads: for each persona a Google Doc "Chat Log — <name>" in Drive › Empire OS
// Backups › Chat Logs. Every finished ET day is APPENDED under a date heading
//   === Saturday, November 28, 2026 ===
// then each message as "6:41 PM — Mr. Burrus: …" / "6:41 PM — A.R.A.: …" in time order
// (Telegram and the app together; desk alerts and passed-on messages left out, the same
// filter as chatBackup; voice cues and command tags stripped like the display does).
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

// ET days with readable messages for a persona between two marks: [{ day, n }]
async function daysFor(persona, fromTs, untilTs) {
  const { rows } = await d().db.query(
    `SELECT to_char((to_timestamp(ts / 1000.0) AT TIME ZONE 'America/New_York')::date, 'YYYY-MM-DD') AS day, count(*)::int AS n
       FROM tg_messages WHERE persona = $1 AND ts > $2 AND ts < $3 AND content NOT LIKE $4 AND content NOT LIKE $5
       GROUP BY 1 ORDER BY 1`, [persona, fromTs, untilTs, ...OWN_SQL]);
  return rows;
}

async function dayRows(persona, day, minId = 0) {
  const [lo, hi] = d().backup.dayBounds(day);
  const { rows } = await d().db.query('SELECT id, persona, role, content, ts FROM tg_messages WHERE persona = $1 AND ts >= $2 AND ts < $3 AND id > $4 ORDER BY ts ASC, id ASC', [persona, lo, hi, minId]);
  return rows.filter((r) => !d().backup.isAlert(r.content));
}

// One persona: new finished days since its last logged day, then late additions.
async function logPersona(folder, persona, state, until, deadline) {
  const ps = (state.personas[persona] = state.personas[persona] || { lastDay: '', parts: [], days: 0 });
  const today = d().backup.etDay(until);
  let written = 0, buf = '', bufLastDay = '', bufDays = 0;
  const flush = async () => {
    if (buf) await appendLog(folder, persona, ps, buf);
    if (bufLastDay) { ps.lastDay = bufLastDay; ps.days = (ps.days || 0) + bufDays; }
    written += bufDays; buf = ''; bufLastDay = ''; bufDays = 0;
    await saveState(state); // after each batch, so a failure part way keeps what's done
  };
  // Late additions first: past days already logged, with rows added since the last run.
  const late = (state.redo || []).filter((x) => x < today && ps.lastDay && x <= ps.lastDay);
  for (const day of late) {
    const text = section(day, await dayRows(persona, day, Number(state.maxId) || 0), persona, true);
    if (text) { buf += text; if (buf.length > FLUSH_CHARS) await flush(); }
  }
  if (buf) await flush();
  // Days after the last logged one (the first run: every day there is).
  const fromTs = ps.lastDay ? d().backup.dayBounds(ps.lastDay)[1] - 1 : 0;
  const days = (await daysFor(persona, fromTs, until)).filter((x) => x.day < today && x.day > (ps.lastDay || ''));
  let more = false;
  for (const { day } of days) {
    if (Date.now() > deadline) { more = true; break; }
    memoryRoom();
    const text = section(day, await dayRows(persona, day), persona);
    if (text) { buf += text; bufDays += 1; }
    bufLastDay = day; // days with nothing readable still move the mark
    if (buf.length > FLUSH_CHARS) await flush();
  }
  await flush();
  return { written, more };
}

async function tick({ now = Date.now(), only = null } = {}) {
  if (String(process.env.CHAT_LOGS || '').toLowerCase() === 'off') return { skipped: 'CHAT_LOGS=off' };
  const state = await readState();
  const until = d().backup.startOfTodayET(now);
  const { rows: mx } = await d().db.query('SELECT COALESCE(MAX(id), 0)::bigint AS m FROM tg_messages');
  const newMax = Number(mx[0] && mx[0].m) || 0;
  const folder = await d().backup.folderId(FOLDER);
  const deadline = Date.now() + BUDGET_MS;
  const ids = (await personasWithMessages()).filter((p) => !only || only === 'all' || p === only);
  let days = 0, more = false;
  const failures = [];
  for (const persona of ids) {
    try {
      const r = await logPersona(folder, persona, state, until, deadline);
      days += r.written; more = more || r.more;
    } catch (e) {
      failures.push(`${nameOf(persona)}: ${e.message}`);
      if (/stopped to protect/.test(e.message)) { more = true; break; }
    }
  }
  if (!failures.length) {
    // Late days are done; the id mark moves forward only when every persona got through.
    if (!more) {
      state.redo = (state.redo || []).filter((x) => x >= d().backup.etDay(until));
      state.maxId = newMax;
    }
  }
  await saveState(state);
  if (failures.length) throw new Error(failures.join('; ').slice(0, 400));
  return { days, more, personas: ids.length };
}

async function status() {
  const s = await readState();
  const lines = Object.entries(s.personas || {}).filter(([, v]) => v.lastDay).map(([p, v]) => `${nameOf(p)}: through ${v.lastDay}, ${v.days || 0} days, ${(v.parts || []).length} note${(v.parts || []).length === 1 ? '' : 's'} (${(v.parts || []).reduce((a, x) => a + x.chars, 0).toLocaleString('en-US')} chars)`);
  return lines.length ? `Daily chat logs in Drive › ${FOLDER.join(' › ')}:\n${lines.join('\n')}` : 'No chat log has been written yet (the first run is 3:25 AM ET, or [CHAT_LOG: all] now).';
}

// [CHAT_LOG] status · [CHAT_LOG: ara] / [CHAT_LOG: all] runs it now.
const CHAT_LOG_TOOLS = ` - DAILY CHAT LOGS (Drive): each persona has a readable note "Chat Log — <name>" in Empire OS Backups › Chat Logs, a new dated section per finished day (written nightly 3:25 AM ET). [CHAT_LOG] shows how far each one is; [CHAT_LOG: ara] (a persona, or all) writes the finished days now.`;
async function chatLogTag(arg) {
  const want = String(arg || '').trim().toLowerCase();
  if (!want) return status();
  let id = 'all';
  if (want !== 'all') {
    id = require('./personas').resolvePersonaId(want);
    if (!id) return `no persona called "${arg}"`;
  }
  const r = await tick({ only: id });
  return r.skipped ? `not run: ${r.skipped}` : `✓ wrote ${r.days} day${r.days === 1 ? '' : 's'} across ${r.personas} persona${r.personas === 1 ? '' : 's'}${r.more ? ' (more waiting for the next run)' : ''}\n${await status()}`;
}

module.exports = { tick, noteLate, status, chatLogTag, section, stripTagText, clean, appendLog, headingFor, CHAT_LOG_TOOLS, PART_CHARS, FOLDER, _set: (x) => { deps = x; } };
