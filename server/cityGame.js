// Empire City's save and his real money (owner, 2026-12-12: "money updated by me").
// The game's whole save is one synced row: sync_rows table `city_state`, sync_id `main`.
// Its shape belongs to the game, except `money` = { pocket, bank, history: [{ t, field, from,
// to, note, by }] }, which the server reads and writes too: he sets it in the game's phone,
// or tells A.R.A. / A.T.L.A.S. ([SET_MONEY]), and both of them see it in their context.
// node server/scripts/test-city-game.js
const TABLE = 'city_state';
const ROW = 'main';
const HISTORY_MAX = 500;
const NAMES = new Set(['SET_MONEY', 'MONEY_STATUS']);
const WHO = new Set(['ara', 'atlas']);

const MONEY_TOOLS = ` - [SET_MONEY: pocket|bank | amount | note] — when Mr. Burrus tells you what cash he has on him (pocket) or what's in his bank ("I've got $240 on me", "bank's at 3,100 after rent"). Sets the number he gave, not a change, unless he says "add"/"spent": then work out the new total from the MONEY ON HAND line and set that. Only on his own words; report the receipt. [MONEY_STATUS] reads both with the last changes. This is his real money as he reports it, shown in Empire City's phone and HUD.`;

let deps = null;
const d = () => deps || {
  row: (t, id) => require('./syncStore').syncedRow(t, id),
  upsert: (t, id, data) => require('./syncStore').upsertSyncRow(t, id, data),
  query: (...a) => require('./db').query(...a),
};

const SYSTEM_TURN = /^\[(SENT ON YOUR OWN|The server restarted)/;
const ownerOnly = (asked) => String(asked || '').trim() && !SYSTEM_TURN.test(String(asked));
const num = (v) => { const n = Number(String(v == null ? '' : v).replace(/[$,\s]/g, '')); return Number.isFinite(n) ? Math.round(n * 100) / 100 : null; };
const usd = (n) => `$${(Number(n) || 0).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

function cleanMoney(m) {
  const o = m && typeof m === 'object' ? m : {};
  return {
    pocket: num(o.pocket) || 0,
    bank: num(o.bank) || 0,
    history: Array.isArray(o.history) ? o.history.slice(-HISTORY_MAX) : [],
  };
}

// Contacts (the phone's people he met in the game, per playable character: { tarell: { id: person }, dion: … }) are
// never lost by a save from another device: the two lists are joined, and for someone in both the earlier record (the
// first meeting, the identity) wins while the newest `last` (last texted) is kept.
function mergeContacts(a, b) {
  const A = a && typeof a === 'object' && !Array.isArray(a) ? a : {}, B = b && typeof b === 'object' && !Array.isArray(b) ? b : {};
  const out = {};
  for (const player of new Set([...Object.keys(A), ...Object.keys(B)])) {
    const x = A[player] && typeof A[player] === 'object' ? A[player] : {}, y = B[player] && typeof B[player] === 'object' ? B[player] : {};
    const m = {};
    for (const id of new Set([...Object.keys(x), ...Object.keys(y)])) {
      const p = x[id], q = y[id];
      if (!p || !q) { m[id] = p || q; continue; }
      const pa = Number(p.met && p.met.at) || Infinity, qa = Number(q.met && q.met.at) || Infinity;
      const first = qa < pa ? q : p, other = first === p ? q : p;
      m[id] = { ...other, ...first, last: Math.max(Number(p.last) || 0, Number(q.last) || 0) || undefined, lastIn: Math.max(Number(p.lastIn) || 0, Number(q.lastIn) || 0) || undefined };
    }
    out[player] = m;
  }
  return out;
}

// Relationships (rel: { "<player>:<person id>": { friend, romance, family, last, t, … } }) are joined the same way, never
// replaced: a save from a copy of the game that holds fewer people or older numbers (a fresh WebView that couldn't load the
// server, another device) used to overwrite every relationship he had built (owner, 2026-12-13). Per person the newer change
// wins (`t`, else `last`); a person in only one of the two is kept. Mirrors scratch/office-look3/src/life.js mergeRel.
const relStamp = (r) => (r && typeof r === 'object' ? Math.max(Number(r.t) || 0, Number(r.last) || 0) : -1);
function mergeRel(a, b) {
  const A = a && typeof a === 'object' && !Array.isArray(a) ? a : {}, B = b && typeof b === 'object' && !Array.isArray(b) ? b : {};
  const out = {};
  for (const k of new Set([...Object.keys(A), ...Object.keys(B)])) {
    const x = A[k], y = B[k];
    const okx = x && typeof x === 'object', oky = y && typeof y === 'object';
    if (!okx || !oky) { if (okx || oky) out[k] = okx ? x : y; continue; }
    out[k] = relStamp(x) > relStamp(y) ? x : y;
  }
  return out;
}

// Create-A-Empire SIM (scratch/office-look3/src/simSpec.js mergeSims, the same rule; server/scripts/test-city-sims.js keeps them
// in step): his characters, { id: spec }. A save from another device never loses one: per sim the newest edit (`edited`) wins,
// a deleted sim is a tombstone { id, deleted, edited } that also wins a tie, and a sim on only one side is kept.
function mergeSims(a, b) {
  const obj = (v) => (v && typeof v === 'object' && !Array.isArray(v) ? v : {});
  const A = obj(a), B = obj(b), out = {};
  for (const id of new Set([...Object.keys(A), ...Object.keys(B)])) {
    const ok = (x) => x && typeof x === 'object' && !Array.isArray(x) && x.id === id;
    const p = ok(A[id]) ? A[id] : null, q = ok(B[id]) ? B[id] : null;
    if (!p && !q) continue;
    const pe = Number(p && p.edited) || 0, qe = Number(q && q.edited) || 0;
    out[id] = !p ? q : !q ? p : qe > pe ? q : qe < pe ? p : (q.deleted ? q : p);
  }
  return out;
}

async function getState() {
  const { rows } = await d().query('SELECT data, updated_at FROM sync_rows WHERE table_name = $1 AND sync_id = $2 AND deleted = false', [TABLE, ROW]);
  if (!rows[0]) return { state: null, updated_at: 0 };
  const data = rows[0].data || {};
  return { state: data.state || null, updated_at: Number(rows[0].updated_at) || 0 };
}

// The game saves its whole state. Money moves the persona tags made while the game
// was open would be lost by a blind overwrite, so history is merged by entry and the
// newest money entry decides the totals.
async function putState(state) {
  if (!state || typeof state !== 'object' || Array.isArray(state)) throw new Error('state must be an object');
  const cur = (await getState()).state || {};
  const next = { ...state };
  if (cur.money || next.money) {
    const a = cleanMoney(cur.money), b = cleanMoney(next.money);
    const seen = new Set();
    const history = [...a.history, ...b.history]
      .filter((h) => { const k = `${h.t}|${h.field}|${h.to}|${h.by}`; if (seen.has(k)) return false; seen.add(k); return true; })
      .sort((x, y) => (Number(x.t) || 0) - (Number(y.t) || 0))
      .slice(-HISTORY_MAX);
    const lastA = a.history.length ? Number(a.history[a.history.length - 1].t) || 0 : 0;
    const lastB = b.history.length ? Number(b.history[b.history.length - 1].t) || 0 : 0;
    const base = lastA > lastB ? a : b;
    next.money = { pocket: base.pocket, bank: base.bank, history };
  }
  if (cur.contacts || next.contacts) next.contacts = mergeContacts(cur.contacts, next.contacts);
  if (cur.rel || next.rel) {
    const before = cur.rel && typeof cur.rel === 'object' ? Object.keys(cur.rel).length : 0;
    const incoming = next.rel && typeof next.rel === 'object' ? Object.keys(next.rel).length : 0;
    next.rel = mergeRel(cur.rel, next.rel);
    if (before && incoming < before) console.warn(`city game: a save carried ${incoming} relationships against ${before} stored; kept all ${Object.keys(next.rel).length}`);
  }
  if (cur.sims || next.sims) next.sims = mergeSims(cur.sims, next.sims);
  await d().upsert(TABLE, ROW, { state: next, saved_at: Date.now() });
  return getState();
}

async function money() {
  return cleanMoney(((await getState()).state || {}).money);
}

async function setMoney(field, amount, note = '', by = 'game') {
  if (!['pocket', 'bank'].includes(field)) throw Object.assign(new Error('field must be pocket or bank'), { user: true });
  const to = num(amount);
  if (to == null) throw Object.assign(new Error(`"${amount}" isn't an amount`), { user: true });
  const cur = (await getState()).state || {};
  const m = cleanMoney(cur.money);
  const entry = { t: Date.now(), field, from: m[field], to, note: String(note || '').slice(0, 200), by };
  m[field] = to;
  m.history = [...m.history, entry].slice(-HISTORY_MAX);
  await d().upsert(TABLE, ROW, { state: { ...cur, money: m }, saved_at: Date.now() });
  return { money: m, entry };
}

// The line A.R.A. and A.T.L.A.S. carry every turn.
async function walletLine() {
  try {
    const m = await money();
    if (!m.history.length && !m.pocket && !m.bank) return '[MONEY ON HAND: he hasn\'t set his pocket cash or bank balance yet (Empire City\'s phone, or tell you and you [SET_MONEY]).]';
    const last = m.history[m.history.length - 1];
    const when = last ? new Date(last.t).toLocaleString('en-US', { timeZone: 'America/New_York', month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' }) : '';
    return `[MONEY ON HAND — as he reports it: pocket ${usd(m.pocket)}, bank ${usd(m.bank)}, total ${usd(m.pocket + m.bank)}${last ? ` (last change ${when} ET by ${last.by === 'game' ? 'him in Empire City' : last.by})` : ''}. Quote these; never guess his balance.]`;
  } catch (e) {
    console.error(`city game failed: money line: ${e.message}`);
    return '';
  }
}

async function tag(name, arg, { asked = '', persona = '' } = {}) {
  if (!NAMES.has(name)) return `${name}: unknown tag`;
  if (!WHO.has(persona)) return `${name}: that's A.R.A.'s and A.T.L.A.S.'s. Hand it over with [RELAY_TO: atlas | …].`;
  try {
    if (name === 'MONEY_STATUS') {
      const m = await money();
      const recent = m.history.slice(-5).reverse().map((h) => `  ${new Date(h.t).toLocaleString('en-US', { timeZone: 'America/New_York', month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' })}: ${h.field} ${usd(h.from)} → ${usd(h.to)}${h.note ? ` (${h.note})` : ''} — ${h.by === 'game' ? 'him in Empire City' : h.by}`);
      return `MONEY ON HAND: pocket ${usd(m.pocket)}, bank ${usd(m.bank)}, total ${usd(m.pocket + m.bank)}.${recent.length ? `\nLast changes:\n${recent.join('\n')}` : '\nNo changes recorded yet.'}`;
    }
    if (!ownerOnly(asked)) return 'SET_MONEY refused: only his own words set his money. Nothing changed.';
    const [f, amt, ...rest] = String(arg || '').split('|').map((s) => s.trim());
    const field = /^bank/i.test(f) ? 'bank' : /^(pocket|cash|wallet|on me)/i.test(f) ? 'pocket' : null;
    if (!field) return 'SET_MONEY: say pocket or bank first, e.g. [SET_MONEY: bank | 3100 | after rent]. Nothing changed.';
    const { money: m, entry } = await setMoney(field, amt, rest.join(' | '), persona);
    return `✓ ${field === 'bank' ? 'Bank' : 'Pocket'} set to ${usd(entry.to)} (was ${usd(entry.from)}). Now pocket ${usd(m.pocket)}, bank ${usd(m.bank)}.`;
  } catch (e) {
    if (!e.user) console.error(`city game failed: ${name}: ${e.message}`);
    return `${name} failed: ${e.message}. Nothing changed.`;
  }
}

module.exports = { TABLE, ROW, NAMES, MONEY_TOOLS, getState, putState, money, setMoney, walletLine, tag, cleanMoney, mergeContacts, mergeRel, mergeSims, _setDeps: (x) => { deps = x; } };
