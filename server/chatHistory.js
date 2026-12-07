// [CHAT_HISTORY: persona | day | from | to] — read-only. Mr. Burrus's real conversation with
// one persona (tg_messages: Telegram and the app together), his messages and that persona's
// direct replies only: desk alerts, pass-offs, relays and receipts are left out by
// chatFilter.conversation, tags and voice cues stripped like the Drive chat logs. Exists so a
// code worker (which can't query the database) can review a chat (2026-11-29: worker #130
// read the Drive log, which held only alerts). Day: YYYY-MM-DD, today or yesterday (ET;
// default today). from/to: "10:04 AM", "14:30" or "now" (ET; default whole day).
// node server/scripts/test-chat-history.js
const TZ = 'America/New_York';
let deps = null;
const d = () => deps || {
  db: require('./db'), backup: require('./chatBackup'), filter: require('./chatFilter'),
  logs: require('./chatLogs'), roster: () => require('./personas').ROSTER,
};
const MAX_CHARS = 60000;
const CHAT_HISTORY_TOOLS = ' - [CHAT_HISTORY: persona | day | from | to | group] — read-only (add "group" as the 5th field to also see the Empire-group and hand-off exchanges stored in that persona\'s history; use it to check a group-chat complaint, never say they are hidden): his real conversation with one persona (Telegram and app), his messages and the persona\'s direct replies only, no alerts or pass-offs, in time order. day = YYYY-MM-DD / today / yesterday (ET); from / to like "10:04 AM" or "now". Use this, not the Drive chat log, to review a chat.';

function parseClock(s, day, backup) {
  const t = String(s || '').trim().toLowerCase();
  if (!t) return null;
  if (t === 'now') return Date.now();
  const m = t.match(/^(\d{1,2})(?::(\d{2}))?\s*(am|pm)?$/);
  if (!m) throw new Error(`can't read the time "${s}" (use like 10:04 AM or 14:30)`);
  let h = Number(m[1]); const min = Number(m[2] || 0);
  if (m[3] === 'pm' && h < 12) h += 12;
  if (m[3] === 'am' && h === 12) h = 0;
  if (h > 23 || min > 59) throw new Error(`can't read the time "${s}"`);
  const hh = String(h).padStart(2, '0'), mm = String(min).padStart(2, '0');
  for (const off of [4, 5]) { // ET is UTC-4 or -5: keep the one that lands on that clock time
    const ms = Date.parse(`${day}T${hh}:${mm}:00Z`) + off * 3600000;
    const back = new Intl.DateTimeFormat('en-GB', { timeZone: TZ, hour: '2-digit', minute: '2-digit', hour12: false }).format(new Date(ms));
    if (backup.etDay(ms) === day && back === `${hh}:${mm}`) return ms;
  }
  return Date.parse(`${day}T${hh}:${mm}:00Z`) + 5 * 3600000;
}

async function chatHistory(arg) {
  const x = d();
  const [pRaw, dayRaw, fromRaw, toRaw, modeRaw] = String(arg || '').split('|').map((s) => s.trim());
  const roster = x.roster();
  const q = String(pRaw || '').toLowerCase().replace(/[^a-z]/g, '');
  const persona = Object.keys(roster).find((id) => id === q || String(roster[id].name || '').toLowerCase().replace(/[^a-z]/g, '') === q);
  if (!persona) return `Say which persona: [CHAT_HISTORY: ara | 2026-11-29 | 10:04 AM | now].`;
  const now = Date.now();
  let day = String(dayRaw || 'today').toLowerCase();
  if (day === 'today') day = x.backup.etDay(now);
  else if (day === 'yesterday') day = x.backup.etDay(now - 86400000);
  else if (!/^\d{4}-\d{2}-\d{2}$/.test(day)) return `Day must be YYYY-MM-DD, today or yesterday.`;
  const dayStart = parseClock('12:00 am', day, x.backup);
  const dayEnd = parseClock('11:59 pm', day, x.backup) + 60000;
  let from, to;
  try { from = parseClock(fromRaw, day, x.backup) ?? dayStart; to = parseClock(toRaw, day, x.backup) ?? dayEnd; } catch (e) { return e.message; }
  from = Math.max(from, dayStart); to = Math.min(to, dayEnd);
  const { rows } = await x.db.query('SELECT id, persona, role, content, ts FROM tg_messages WHERE persona = $1 AND ts >= $2 AND ts < $3 ORDER BY ts ASC, id ASC', [persona, from, to]);
  const kept = x.filter.conversation(rows, false).kept;
  // "group" / "handoffs": also the Empire-group and hand-off exchanges stored in that persona's
  // history (the default view hides them), so a stuck group-chat complaint can be checked (worker #273).
  const withGroup = /^(group|handoffs?|all)$/i.test(String(modeRaw || '').trim());
  const extra = withGroup ? rows.filter((r) => /^\[(IN THE EMPIRE GROUP CHAT|A HAND-OFF)/.test(String(r.content || '').trim())).map((r) => ({ ...r, content: String(r.content).trim(), group: true })) : [];
  if (extra.length) { kept.push(...extra); kept.sort((a, b) => Number(a.ts) - Number(b.ts) || a.id - b.id); }
  const name = (roster[persona] && roster[persona].name) || persona.toUpperCase();
  const fmt = (ms) => new Intl.DateTimeFormat('en-US', { timeZone: TZ, hour: 'numeric', minute: '2-digit' }).format(new Date(ms)).replace(/ /g, ' ');
  const lines = [];
  for (const r of kept) {
    const text = r.group ? r.content : x.logs.clean(r.content);
    if (text) lines.push(`${fmt(Number(r.ts))} — ${r.group ? `${name} (group / hand-off)` : r.role === 'user' ? 'Mr. Burrus' : name}: ${text}`);
  }
  const head = `CHAT HISTORY — ${name}, ${day} ET ${fmt(from)} to ${fmt(to)}: ${lines.length} message${lines.length === 1 ? '' : 's'} (${rows.length - kept.length + (extra.length ? 0 : 0)} alert / system rows left out${withGroup ? `; ${extra.length} group / hand-off rows included` : ''})`;
  if (!lines.length) return `${head}\nNo conversation in that window.`;
  let body = lines.join('\n\n');
  if (body.length > MAX_CHARS) body = `${body.slice(0, MAX_CHARS)}\n\n[cut at ${MAX_CHARS} characters — ask again with a later "from" time to read the rest; last shown message above]`;
  return `${head}\n\n${body}`;
}

module.exports = { chatHistory, CHAT_HISTORY_TOOLS, parseClock, _set: (v) => { deps = v; } };
