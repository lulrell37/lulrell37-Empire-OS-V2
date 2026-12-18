// DECIDED SO FAR (owner's standing rule, 2026-12-07): whenever anyone passes a task or
// information to another persona or a worker, the hand-off carries everything already
// scoped and decided with him on that topic (chosen tools, platforms, methods, budget,
// what he ruled out), so nobody researches or plans against options he already settled
// (the affiliate ads use ElevenLabs, not Higgsfield, and S.A.G.E. wasn't told).
// Built in code, no AI call, from three places: his own recent messages on the topic
// (any persona's chat), recall's memory facts, and his owner-profile lines that match.
// Bounded, time-capped, never invents: nothing found says so. `DECIDED_SO_FAR=off` stops it.
const { query } = require('./db');

const MARK = '[DECIDED SO FAR';
const MAX_CHARS = Number(process.env.DECIDED_MAX_CHARS) || 3500;
const MS = Number(process.env.DECIDED_MS) || 6000;
const DAYS = 45;
const TZ = 'America/New_York';
// Command tags inside quoted history are defanged so a replayed word can never run as a tag.
const flat = (s, n) => String(s || '').replace(/\[([A-Z][A-Z_]{2,})/g, '($1').replace(/\s+/g, ' ').trim().slice(0, n);
const when = (ms) => new Date(Number(ms)).toLocaleDateString('en-US', { timeZone: TZ, month: 'short', day: 'numeric' });
const enabled = () => !/^(off|0|false)$/i.test(String(process.env.DECIDED_SO_FAR || ''));
const has = (text) => String(text || '').includes(MARK);
// Messages the bots sent on their own, or pasted documents, are never his words.
const botSent = (c) => /^\s*\[(SENT ON YOUR OWN|YOU SENT THIS|The server restarted|IN THE EMPIRE GROUP|A HAND-OFF|sent him)/i.test(String(c || ''));

// His own messages, any persona's chat, sharing the topic's words (2+ when the topic has 3+).
async function hisMessages(ws, limit = 6) {
  if (!ws.length) return [];
  const need = ws.length >= 3 ? 2 : 1;
  const params = [Date.now() - DAYS * 864e5, ...ws.map((w) => `%${w}%`)];
  const { rows } = await query(
    `SELECT persona, content, ts FROM tg_messages WHERE role = 'user' AND ts > $1
       AND (${ws.map((_, i) => `content ILIKE $${i + 2}`).join(' OR ')})
     ORDER BY ts DESC, id DESC LIMIT 150`, params,
  ).catch(() => ({ rows: [] }));
  const seen = new Set();
  return rows
    .filter((r) => !botSent(r.content) && String(r.content || '').length < 1500)
    .map((r) => { const c = String(r.content || '').toLowerCase(); return { ...r, hits: ws.filter((w) => c.includes(w)).length }; })
    .filter((r) => r.hits >= need)
    .filter((r) => { const k = flat(r.content, 120).toLowerCase(); if (seen.has(k)) return false; seen.add(k); return true; })
    .sort((a, b) => b.hits - a.hits || Number(b.ts) - Number(a.ts))
    .slice(0, limit)
    .sort((a, b) => Number(a.ts) - Number(b.ts));
}

// Owner-profile lines (his standing decisions) sharing a topic word. The always-on PINNED
// rules are in every prompt already, so they're left out here.
async function profileLines(ws, persona, limit = 6) {
  if (!ws.length) return [];
  const op = require('./ownerProfile');
  const norm = (l) => flat(String(l).replace(/^-\s+(\[[^\]]*\]\s*)?/, ''), 400).toLowerCase();
  const pinned = new Set((op.PINNED || []).map(norm));
  const lines = op.linesFor(op.normalize('', await op.current().catch(() => '')), persona).split('\n').filter(Boolean);
  const need = ws.length >= 4 ? 2 : 1;
  return lines
    .filter((l) => !pinned.has(norm(l)))
    .map((l) => ({ l, hits: ws.filter((w) => l.toLowerCase().includes(w)).length }))
    .filter((x) => x.hits >= need)
    .sort((a, b) => b.hits - a.hits).slice(0, limit).map((x) => flat(x.l, 400));
}

const capped = (p, ms) => { let t; return Promise.race([p, new Promise((r) => { t = setTimeout(() => r(null), ms); })]).finally(() => clearTimeout(t)); };

// -> { chats, facts, profile } (all arrays; empty on any failure)
async function gather(topic, { persona = '', also = [] } = {}) {
  const empty = { chats: [], facts: [], profile: [] };
  const { words, recall } = require('./recall');
  const ws = words(String(topic || '').slice(0, 2500), 8);
  if (!ws.length) return empty;
  const run = async () => {
    const [chats, profile, r] = await Promise.all([
      hisMessages(ws).catch(() => []),
      profileLines(ws, persona).catch(() => []),
      recall(persona || 'ara', ws.join(' '), { also: ['ara', ...also], chats: 0, recent: 0, facts: 8, ms: MS }).catch(() => ({ facts: [] })),
    ]);
    return { chats, profile, facts: (r.facts || []).map((f) => ({ who: f.who, line: flat(f.line, 350) })).slice(0, 12) };
  };
  try { return (await capped(run(), MS)) || empty; } catch { return empty; }
}

function render(g) {
  const nm = (id) => { try { return require('./personas').ROSTER[id].name; } catch { return id; } };
  const L = [];
  if (g.profile.length) L.push(`His standing decisions on this:\n${g.profile.map((x) => `  ${x}`).join('\n')}`);
  if (g.chats.length) L.push(`His own words on this (oldest first):\n${g.chats.map((c) => `  [${when(c.ts)}, to ${nm(c.persona)}] "${flat(c.content, 400)}"`).join('\n')}`);
  if (g.facts.length) L.push(`From memory:\n${g.facts.map((f) => `  - ${flat(f.line, 350)}`).join('\n')}`);
  if (!L.length) return `${MARK} — nothing found in his recent messages, memory or standing decisions on this topic. Do not assume any tool, platform, budget or method was settled, and do not make one up; if a choice matters, say so and offer options.]`;
  const rule = 'Treat what is listed here as FIXED: the tools, platforms, methods, budget and anything he ruled out are settled. Research and plan inside them, never against them, and do not re-open them unless he asks. If it conflicts with what you were just told, say so plainly instead of picking silently. Never invent a decision that is not listed.';
  let out = `${MARK} on this topic, from his own messages, memory and standing decisions — ${rule}\n${L.join('\n')}\n]`;
  if (out.length > MAX_CHARS) out = `${out.slice(0, MAX_CHARS - 40).replace(/\s+\S*$/, '')}\n(more cut for length)\n]`;
  return out;
}

// The block for a topic ('' when off). Never throws.
async function block(topic, opts = {}) {
  if (!enabled()) return '';
  try { return render(await gather(topic, opts)); } catch { return ''; }
}

// message + block, unless it already carries one (venture steps, chained relays) or it's off.
async function attach(message, topic, opts = {}) {
  const m = String(message || '');
  if (!enabled() || has(m)) return m;
  const b = await block(topic == null ? m : topic, opts);
  return b ? `${m}\n\n${b}` : m;
}

module.exports = { block, attach, gather, render, has, hisMessages, profileLines, enabled, MARK };
