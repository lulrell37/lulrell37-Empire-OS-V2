// Etsy shop Noir Zodiac Co. through Etsy's official Open API v3 (owner, 2026-11-28).
// Auth (developers.etsy.com/documentation/essentials/authentication): OAuth 2.0 authorization
// code + PKCE (S256). authorize https://www.etsy.com/oauth/connect, token
// https://api.etsy.com/v3/public/oauth/token. Every v3 call carries `x-api-key: keystring:shared_secret`
// (the shared secret is part of the header now) and `Authorization: Bearer <access_token>`.
// Access token lives 1 h; the refresh token ~90 days and a refresh hands out a NEW one, so every
// refresh is saved and a 30-min cron keeps the chain alive. Scopes: listings_r listings_w shops_r
// transactions_r (listings_w only ever runs after his Confirm tap).
// Keys and tokens live in app_settings (etsy_key, etsy_secret, etsy_tokens, etsy_pending), never in the
// repo, receipts or logs: errors are scrubbed (scrub) and nothing prints a token.
// Sales: sync() logs each new paid receipt to the synced `revenue` table (business Noir Zodiac Co,
// etsy_receipt_id) and A.R.A. alerts him. It skips a receipt money-watch already caught from Gmail
// (alreadyLogged), and money-watch skips Etsy income while this is connected (moneyWatch.js), so a sale
// is counted once. ETSY=off stops the cron. node server/scripts/test-etsy.js.
const crypto = require('crypto');
const sync = () => require('./syncStore');

const AUTH_URL = 'https://www.etsy.com/oauth/connect';
const TOKEN_URL = 'https://api.etsy.com/v3/public/oauth/token';
const API = 'https://api.etsy.com/v3/application';
// Every scope Etsy's v3 spec lists for a write or read endpoint (checked against the OpenAPI document,
// 2026-11-29): shops_w (shop, sections, shipping, return policies, processing), listings_d (delete a
// listing), transactions_w (mark shipped, tracking). The first four are what he signed in with before.
const OLD_SCOPES = 'listings_r listings_w shops_r transactions_r';
const SCOPES = 'listings_r listings_w listings_d shops_r shops_w transactions_r transactions_w';
const SHOP = 'Noir Zodiac Co'; // the shop's name at Etsy, used only to find it
// What anyone is told (2026-12-05: A.R.A. said "the Noir Zodiac Co. shop" and he had to correct her): the brand is Blessed Visionary.
const SHOP_LABEL = 'Blessed Visionary (Etsy shop; Noir Zodiac Co. is the retired old name, never use it)';
const KEY_RE = /\b[a-z0-9]{20,32}\b/;
const MAX_SEEN = 1000;

const enabled = () => String(process.env.ETSY || '').toLowerCase() !== 'off';
const b64url = (b) => Buffer.from(b).toString('base64').replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');

// ---- pure helpers ----------------------------------------------------------------------------
function pkce() {
  const verifier = b64url(crypto.randomBytes(32));
  return { verifier, challenge: b64url(crypto.createHash('sha256').update(verifier).digest()), state: b64url(crypto.randomBytes(18)) };
}
function redirectUri() {
  const base = process.env.ETSY_REDIRECT_URI || process.env.PUBLIC_URL || (process.env.REPLIT_DOMAINS ? `https://${String(process.env.REPLIT_DOMAINS).split(',')[0]}` : '');
  if (/\/etsy\/callback$/.test(base)) return base;
  return base ? `${base.replace(/\/+$/, '')}/etsy/callback` : '';
}
function authorizeUrl({ keystring, challenge, state, redirect }) {
  const q = new URLSearchParams({ response_type: 'code', client_id: keystring, redirect_uri: redirect, scope: SCOPES, state, code_challenge: challenge, code_challenge_method: 'S256' });
  return `${AUTH_URL}?${q.toString().replace(/\+/g, '%20')}`;
}
// "[ETSY_KEY: keystring]", "keystring:secret", "keystring | secret", "secret=…" (secret alone, key already saved).
function parseKey(arg) {
  const s = String(arg || '').trim();
  const sec = /secret\s*[=:]\s*([A-Za-z0-9]{6,})/i.exec(s);
  const rest = s.replace(/secret\s*[=:]\s*[A-Za-z0-9]+/i, ' ');
  const key = KEY_RE.exec(rest);
  let secret = sec ? sec[1] : '';
  if (!secret && key) {
    const after = rest.slice(key.index + key[0].length).replace(/^[\s:|,;]+/, '').trim().split(/\s+/)[0];
    if (/^[A-Za-z0-9]{6,}$/.test(after)) secret = after;
  }
  return { keystring: key ? key[0] : '', secret };
}
const userIdOf = (access) => String(access || '').split('.')[0].replace(/\D/g, '');
const mask = (k) => (k ? `${String(k).slice(0, 4)}…` : '(none)');
function scrub(text, extra = []) {
  let t = String(text || '');
  for (const s of extra) if (s && String(s).length > 5) t = t.split(String(s)).join('…');
  return t.replace(/\b\d{5,}\.[A-Za-z0-9_-]{20,}\b/g, '…').replace(/x-api-key[^\n,]*/gi, 'x-api-key …');
}
const money = (m) => (m && Number(m.divisor) ? Number(m.amount) / Number(m.divisor) : 0);
const usd = (n) => `$${Number(n).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
// A paid receipt as a revenue entry (null when unpaid, free, or not USD).
function receiptEntry(r) {
  if (!r || !r.receipt_id || r.was_paid === false) return null;
  const g = r.grandtotal || r.total_price;
  const amount = Math.round(money(g) * 100) / 100;
  const cur = String((g && g.currency_code) || 'USD').toUpperCase();
  if (!(amount > 0)) return null;
  const items = (r.transactions || []).map((t) => t.title).filter(Boolean).slice(0, 2).map((t) => String(t).slice(0, 40));
  return { id: String(r.receipt_id), amount, currency: cur, ts: Number(r.created_timestamp || r.create_timestamp || 0) * 1000, buyer: r.name || '', items, subtotal: Math.round(money(r.subtotal) * 100) / 100 };
}
// Did money-watch already log this sale from Gmail? An auto Etsy income row of the same amount (the
// order total or its subtotal) within 4 days that isn't one of ours.
function alreadyLogged(rows, e) {
  const day = 4 * 86400e3;
  return (rows || []).some((r) => r && r.auto && !r.etsy_receipt_id && r.type === 'income' && /etsy/i.test(`${r.note || ''}`)
    && [e.amount, e.subtotal].some((a) => a > 0 && Math.abs(Number(r.amount) - a) < 0.015)
    && (!e.ts || !r.created_at || Math.abs(Number(r.created_at) - e.ts) <= day));
}
// money-watch asks this once Etsy is linked: its Etsy income entries are covered by the API.
const isEtsyIncome = (e) => !!e && e.direction === 'in' && /etsy/i.test(`${e.source || ''} ${e.note || ''}`);

// ---- storage -----------------------------------------------------------------------------------
const getJ = async (k, d) => { try { return JSON.parse(await sync().getSetting(k, '')) || d; } catch { return d; } };
const setJ = (k, v) => sync().setSetting(k, JSON.stringify(v));
async function creds() {
  const s = sync();
  const keystring = process.env.ETSY_KEYSTRING || String(await s.getSetting('etsy_key', '') || '').trim();
  const secret = process.env.ETSY_SHARED_SECRET || String(await s.getSetting('etsy_secret', '') || '').trim();
  return { keystring, secret };
}
const apiKeyHeader = (c) => (c.secret ? `${c.keystring}:${c.secret}` : c.keystring);
async function connected() { const t = await getJ('etsy_tokens', null); return !!(t && t.refresh); }

// ---- HTTP --------------------------------------------------------------------------------------
async function http(url, opts, c, extraScrub = []) {
  const r = await fetch(url, { ...opts, signal: AbortSignal.timeout(20000) }).catch((e) => { throw new Error(scrub(e.message, [c.keystring, c.secret, ...extraScrub])); });
  const text = await r.text();
  let j = null; try { j = JSON.parse(text); } catch {}
  if (!r.ok) throw new Error(`Etsy ${r.status}: ${scrub((j && (j.error_description || j.error)) || text, [c.keystring, c.secret, ...extraScrub]).slice(0, 200)}`);
  return j;
}

// [ETSY_KEY: keystring (:secret)] — checked against Etsy's openapi-ping before it is saved.
async function saveKey(arg) {
  const p = parseKey(arg);
  const cur = await creds();
  const keystring = p.keystring || cur.keystring;
  const secret = p.secret || cur.secret;
  if (!keystring) return 'ETSY_KEY: no keystring in that (Etsy keystrings are 24 letters/numbers). Not saved.';
  try { await http(`${API}/openapi-ping`, { headers: { 'x-api-key': secret ? `${keystring}:${secret}` : keystring } }, { keystring, secret }); }
  catch (e) {
    return `ETSY_KEY: Etsy refused that key (${e.message})${secret ? '' : ' — Etsy now wants the shared secret too: [ETSY_KEY: keystring:secret]'}. Not saved.`;
  }
  await sync().setSetting('etsy_key', keystring);
  if (secret) await sync().setSetting('etsy_secret', secret);
  return `ETSY_KEY: ✓ saved (${mask(keystring)}, shared secret ${secret ? 'saved' : 'NOT set — send [ETSY_KEY: keystring:secret]'}), Etsy accepted it. Next: [ETSY_CONNECT] for the one-tap sign-in.`;
}

// ---- OAuth -------------------------------------------------------------------------------------
async function connectLink() {
  const c = await creds();
  if (!c.keystring) return { error: 'no Etsy key saved yet — [ETSY_KEY: keystring:secret] first' };
  const redirect = redirectUri();
  if (!redirect) return { error: 'the server has no public URL (PUBLIC_URL) to receive Etsy\'s redirect' };
  const p = pkce();
  await setJ('etsy_pending', { state: p.state, verifier: p.verifier, redirect, ts: Date.now(), scopes: SCOPES });
  return { url: authorizeUrl({ keystring: c.keystring, challenge: p.challenge, state: p.state, redirect }), redirect };
}
async function saveTokens(j, extra = {}) {
  const old = await getJ('etsy_tokens', {});
  const t = { ...old, access: j.access_token, refresh: j.refresh_token || old.refresh, expires_at: Date.now() + (Number(j.expires_in) || 3600) * 1000, user_id: userIdOf(j.access_token) || old.user_id, refreshed_at: Date.now(), ...extra };
  await setJ('etsy_tokens', t);
  return t;
}
async function exchange(code, state) {
  const c = await creds();
  const pend = await getJ('etsy_pending', null);
  if (!pend || !state || pend.state !== state) throw new Error('unknown or reused sign-in link (state mismatch) — ask for a new [ETSY_CONNECT]');
  if (Date.now() - pend.ts > 30 * 60e3) throw new Error('that sign-in link expired — ask for a new [ETSY_CONNECT]');
  await setJ('etsy_pending', {}); // single use
  const j = await http(TOKEN_URL, { method: 'POST', headers: { 'content-type': 'application/x-www-form-urlencoded' }, body: new URLSearchParams({ grant_type: 'authorization_code', client_id: c.keystring, redirect_uri: pend.redirect, code, code_verifier: pend.verifier }) }, c, [code, pend.verifier]);
  let t = await saveTokens(j, { scopes: pend.scopes || SCOPES });
  try { t = await saveTokens(j, await findShop(t)); } catch (e) { console.error(`etsy failed: shop lookup: ${scrub(e.message)}`); }
  return t;
}
let refreshing = null;
async function accessToken({ force = false } = {}) {
  const t = await getJ('etsy_tokens', null);
  if (!t || !t.refresh) throw new Error('Etsy is not connected — [ETSY_CONNECT]');
  if (!force && t.access && t.expires_at - Date.now() > 5 * 60e3) return t.access;
  if (!refreshing) refreshing = (async () => {
    const c = await creds();
    const j = await http(TOKEN_URL, { method: 'POST', headers: { 'content-type': 'application/x-www-form-urlencoded' }, body: new URLSearchParams({ grant_type: 'refresh_token', client_id: c.keystring, refresh_token: t.refresh }) }, c, [t.refresh, t.access]);
    return (await saveTokens(j)).access;
  })().finally(() => { refreshing = null; });
  return refreshing;
}
// body = form fields; json = a JSON body; multipart = a FormData (file uploads).
async function api(path, { method = 'GET', body = null, query = null, json = null, multipart = null } = {}) {
  const c = await creds();
  const go = async (tok) => http(`${API}${path}${query ? `?${new URLSearchParams(query)}` : ''}`, {
    method,
    headers: { 'x-api-key': apiKeyHeader(c), authorization: `Bearer ${tok}`, ...(json ? { 'content-type': 'application/json' } : body ? { 'content-type': 'application/x-www-form-urlencoded' } : {}) },
    body: multipart || (json ? JSON.stringify(json) : body ? new URLSearchParams(body) : undefined),
  }, c, [tok]);
  try { return await go(await accessToken()); }
  catch (e) { if (/Etsy 401/.test(e.message)) return go(await accessToken({ force: true })); throw e; }
}
async function findShop(t) {
  const uid = t.user_id || userIdOf(t.access);
  const j = await api(`/users/${uid}/shops`);
  const shops = j && j.shop_id ? [j] : (j && j.results) || [];
  const s = shops.find((x) => new RegExp(SHOP.replace(/\s+/g, '\\s*'), 'i').test(`${x.shop_name}`)) || shops[0];
  if (!s) throw new Error('no shop on that Etsy account');
  return { shop_id: String(s.shop_id), shop_name: s.shop_name };
}
// What this sign-in was granted. Tokens saved before the wider request carry no list: they have the old four.
async function grantedScopes() {
  const t = await getJ('etsy_tokens', {});
  return String(t.scopes || OLD_SCOPES).split(/\s+/).filter(Boolean);
}
const missingScopes = (need, have) => [...need].filter((x) => !have.includes(x));
// Asks Etsy what the live token can do (POST /scopes) and saves the answer.
async function checkScopes() {
  const t = await getJ('etsy_tokens', {});
  const c = await creds();
  const j = await http(`${API}/scopes`, { method: 'POST', headers: { 'x-api-key': apiKeyHeader(c), 'content-type': 'application/x-www-form-urlencoded' }, body: new URLSearchParams({ token: await accessToken() }) }, c, [t.access]);
  const list = Array.isArray(j) ? j : (j && (j.scopes || j.results)) || [];
  const scopes = list.map((x) => (typeof x === 'string' ? x : x.scope || x.name)).filter(Boolean).join(' ');
  if (scopes) await setJ('etsy_tokens', { ...(await getJ('etsy_tokens', {})), scopes });
  return scopes ? scopes.split(' ') : await grantedScopes();
}
async function shopId() {
  const t = await getJ('etsy_tokens', {});
  if (t.shop_id) return t.shop_id;
  const s = await findShop(t); await setJ('etsy_tokens', { ...t, ...s }); return s.shop_id;
}

// ---- shop reads --------------------------------------------------------------------------------
async function listings({ limit = 100, state = 'active' } = {}) {
  const id = await shopId();
  const j = await api(`/shops/${id}/listings`, { query: { state, limit: String(limit), includes: 'Images' } });
  return (j && j.results) || [];
}
const fmtListing = (l) => `• #${l.listing_id} ${String(l.title || '').slice(0, 80)} — ${l.price ? usd(money(l.price)) : '?'} · ${l.quantity ?? '?'} in stock · ${l.views ?? 0} views · ${l.num_favorers ?? 0} favs · ${(l.images || []).length} photos · tags: ${(l.tags || []).join(', ') || 'none'}`;
const ALL_STATES = ['active', 'draft', 'inactive']; // a plain read covers these; expired / sold_out only when asked for
let readListings = listings; // swappable in tests
let isConnected = () => connected();
// Every state at once: { active: [...], draft: [...], inactive: [...] }. One state failing is noted, all failing throws.
async function listingsByState() {
  const out = {}; const failed = []; let lastErr = null;
  await Promise.all(ALL_STATES.map(async (st) => {
    try { out[st] = await readListings({ state: st }); } catch (e) { out[st] = []; failed.push(st); lastErr = e; }
  }));
  if (failed.length === ALL_STATES.length) throw lastErr;
  return { by: out, failed };
}
async function listingsText(state) {
  if (state) { // one explicit state: only that state
    const ls = await readListings({ state });
    if (!ls.length) return `ETSY: no ${state} listings.`;
    const views = ls.reduce((a, l) => a + (l.views || 0), 0);
    return `ETSY — ${SHOP_LABEL}: ${ls.length} ${state} listings, ${views} total views.\n${ls.map(fmtListing).join('\n')}`;
  }
  const { by, failed } = await listingsByState();
  const total = ALL_STATES.reduce((a, st) => a + by[st].length, 0);
  const note = failed.length ? `\n(couldn't read: ${failed.join(', ')} — try [ETSY_LISTINGS: ${failed[0]}] again)` : '';
  if (!total) return `ETSY — ${SHOP_LABEL}: no listings in any state (active, draft or inactive).${note}`;
  const counts = ALL_STATES.map((st) => `${by[st].length} ${st}`).join(', ');
  const groups = ALL_STATES.filter((st) => by[st].length).map((st) => `${st.toUpperCase()} (${by[st].length}):\n${by[st].map(fmtListing).join('\n')}`);
  return `ETSY — ${SHOP_LABEL}: ${total} listings (${counts}).\n${groups.join('\n')}${note}\n(Expired and sold-out listings: [ETSY_LISTINGS: expired|sold_out].)`;
}

// A.R.A.'s always-on view of the shop (every state, cached ~2 min, cleared after any Etsy write).
let shopCache = { at: 0, text: '' };
const SHOP_TTL_MS = 120000;
const SHOP_RULE = 'Any question about the shop, a listing, a product or the case / shirt photos is answered from THIS list, quoting ids, states and photo counts. A DRAFT is a real listing that exists but isn\'t live yet. Never say a listing doesn\'t exist or that there are none without checking every state here; if it isn\'t on this list, emit [ETSY_LISTINGS] (plain, all states) before saying so.';
function shopFresh() { shopCache.at = 0; }
async function shopBlock() {
  if (!enabled()) return `[HIS ETSY SHOP: the Etsy link is switched off on the server. Say so if he asks about the shop.]`;
  try {
    if (!(await isConnected())) return `[HIS ETSY SHOP (${SHOP_LABEL}): Etsy isn't connected, so no listings could be read. For any shop question, emit [ETSY_LISTINGS] (or [ETSY_CONNECT] if it says not connected) before answering; never claim there are no listings.]`;
    if (Date.now() - shopCache.at > SHOP_TTL_MS || !shopCache.text) {
      const { by, failed } = await listingsByState();
      const rows = ALL_STATES.flatMap((st) => by[st].map((l) => `• #${l.listing_id} [${st}] ${String(l.title || '').slice(0, 70)} — ${l.price ? usd(money(l.price)) : '?'} · ${(l.images || []).length} photos`));
      const counts = ALL_STATES.map((st) => `${by[st].length} ${st}`).join(', ');
      shopCache = { at: Date.now(), text: `${rows.length ? `${rows.length} listings (${counts}):\n${rows.join('\n')}` : 'No listings in any state (active, draft or inactive).'}${failed.length ? `\n(couldn't read ${failed.join(', ')} this time — emit [ETSY_LISTINGS: ${failed[0]}] before saying anything about those)` : ''}` };
      if (failed.length) shopCache.at = Date.now() - SHOP_TTL_MS + 15000; // retry sooner
    }
    return `[HIS ETSY SHOP — ${SHOP_LABEL}, live, read this turn:\n${shopCache.text}\n${SHOP_RULE}]`;
  } catch (e) {
    return `[HIS ETSY SHOP (${SHOP_LABEL}): couldn't be read this turn (${scrub(e.message)}). For any shop or listing question, emit [ETSY_LISTINGS] before answering; don't say a listing doesn't exist.]`;
  }
}
async function receipts({ since = 0, limit = 100 } = {}) {
  const id = await shopId();
  const q = { limit: String(limit), sort_on: 'created', sort_order: 'desc' };
  if (since) q.min_created = String(Math.floor(since / 1000));
  const j = await api(`/shops/${id}/receipts`, { query: q });
  return (j && j.results) || [];
}
async function salesText(days = 7) {
  const rs = (await receipts({ since: Date.now() - days * 86400e3 })).map(receiptEntry).filter(Boolean);
  if (!rs.length) return `ETSY: no paid sales in the last ${days} days.`;
  return `ETSY sales, last ${days} days: ${rs.length} orders, ${usd(rs.reduce((a, e) => a + e.amount, 0))}\n` + rs.slice(0, 10).map((e) => `• ${new Date(e.ts).toISOString().slice(0, 10)} ${usd(e.amount)} #${e.id}${e.items.length ? ` — ${e.items.join('; ')}` : ''}`).join('\n');
}

// ---- sales -> revenue + A.R.A. -----------------------------------------------------------------
async function syncSales() {
  if (!enabled() || !(await connected())) return { skipped: 'not connected' };
  const st = await getJ('etsy_sales_state', null);
  if (!st) { await setJ('etsy_sales_state', { since: Date.now(), seen: [] }); return { started: true }; } // no back catalog
  const seen = new Set(st.seen || []);
  const fresh = (await receipts({ since: st.since - 3600e3 })).map(receiptEntry).filter((e) => e && !seen.has(e.id)).reverse();
  if (!fresh.length) return { logged: 0 };
  const rows = await sync().syncedRows('revenue').catch(() => []);
  const businesses = [...new Set((await sync().syncedRows('business_targets').catch(() => [])).map((b) => b.business).filter(Boolean))];
  const business = require('./moneyWatch').matchBusiness(SHOP, businesses);
  const lines = []; let dupes = 0; let logged = 0;
  for (const e of fresh) {
    seen.add(e.id);
    if (e.currency !== 'USD') { lines.push(`+${e.amount} ${e.currency} · order #${e.id} (not USD, not logged — add it by hand)`); continue; }
    if (alreadyLogged(rows, e)) { dupes++; lines.push(`+${usd(e.amount)} · order #${e.id} (money-watch already logged this one from Gmail)`); continue; }
    const now = Date.now();
    await sync().upsertSyncRow('revenue', sync().newId(), { business, amount: e.amount, type: 'income', note: `auto · Etsy order #${e.id}${e.items.length ? ` · ${e.items[0]}` : ''}`, etsy_receipt_id: e.id, auto: true, date: sync().todayET(), created_at: now, updated_at: now });
    logged++; lines.push(`+${usd(e.amount)} · ${business} · order #${e.id}${e.items.length ? ` — ${e.items.join('; ')}` : ''}`);
  }
  await setJ('etsy_sales_state', { since: Date.now(), seen: [...seen].slice(-MAX_SEEN) });
  await require('./talonAlerts').araNote(`🛍️ Etsy (${SHOP_LABEL}) → A.R.A.: ${fresh.length} new sale${fresh.length > 1 ? 's' : ''} —\n${lines.join('\n')}`, undefined, { remember: true });
  return { logged, dupes };
}

// Keeps the refresh-token chain alive (the old one dies after ~90 days) and pulls sales.
async function tick() {
  if (!enabled() || !(await connected())) return { skipped: 'not connected' };
  await accessToken();
  return syncSales();
}

// ---- propose-only edits ------------------------------------------------------------------------
// [ETSY_PROPOSE: listing_id | title=…; tags=a, b, c; description=…] -> a Confirm card; nothing changes until his tap.
function parseProposal(arg) {
  const [id, ...rest] = String(arg || '').split('|');
  const listing = String(id).replace(/\D/g, '');
  const body = rest.join('|');
  const changes = {};
  const re = /(title|tags|description)\s*=\s*([\s\S]*?)(?=;\s*(?:title|tags|description)\s*=|$)/gi;
  let m;
  while ((m = re.exec(body))) changes[m[1].toLowerCase()] = m[2].trim().replace(/;$/, '').trim();
  if (changes.title && changes.title.length > 140) throw new Error('Etsy titles are 140 characters at most');
  if (changes.tags) {
    const tags = changes.tags.split(',').map((t) => t.trim()).filter(Boolean);
    if (tags.length > 13) throw new Error('Etsy allows 13 tags at most');
    if (tags.some((t) => t.length > 20)) throw new Error('each Etsy tag is 20 characters at most');
    changes.tags = tags.join(',');
  }
  if (!listing || !Object.keys(changes).length) throw new Error('use [ETSY_PROPOSE: listing id | title=…; tags=a, b; description=…]');
  return { listing, changes };
}
async function propose(persona, arg) {
  if (!(await connected())) return { text: 'ETSY_PROPOSE: Etsy is not connected yet — [ETSY_CONNECT].' };
  const { listing, changes } = parseProposal(arg);
  const tools = require('./personaTools');
  const detail = Object.entries(changes).map(([k, v]) => `${k}: ${String(v).slice(0, 300)}`).join('\n');
  const r = await tools.propose(persona, 'etsy_listing', `Update Etsy listing #${listing} (${Object.keys(changes).join(', ')})`, detail, { listing, changes });
  return { confirm: r.confirm, text: `ETSY_PROPOSE: card sent for listing #${listing} (${Object.keys(changes).join(', ')}). Nothing changes on Etsy until he taps Confirm.` };
}
async function applyUpdate(pl) {
  shopFresh();
  const id = await shopId();
  const body = {};
  for (const k of ['title', 'tags', 'description']) if (pl.changes && pl.changes[k]) body[k] = pl.changes[k];
  await api(`/shops/${id}/listings/${pl.listing}`, { method: 'PATCH', body });
  return `Etsy listing #${pl.listing} updated (${Object.keys(body).join(', ')}).`;
}

// ---- status ------------------------------------------------------------------------------------
async function status() {
  const c = await creds();
  const t = await getJ('etsy_tokens', null);
  const lines = [`ETSY — ${SHOP_LABEL}`, `Key: ${c.keystring ? `saved (${mask(c.keystring)})` : 'NOT saved'}; shared secret: ${c.secret ? 'saved' : 'NOT saved'}`];
  if (!t || !t.refresh) lines.push('Connection: not connected — [ETSY_CONNECT] sends him the one-tap sign-in link.');
  else {
    const mins = Math.round((t.expires_at - Date.now()) / 60000);
    lines.push(`Connection: connected${t.shop_name ? ` as shop ${t.shop_name}` : ''}. Access token ${mins > 0 ? `valid ~${mins} min` : 'expired (refreshes on the next call)'}; last refreshed ${t.refreshed_at ? new Date(t.refreshed_at).toISOString().slice(0, 16).replace('T', ' ') + ' UTC' : 'never'} (refresh token lasts ~90 days and renews each refresh).`);
    try { await accessToken(); lines.push('Token health: refresh works.'); const have = await grantedScopes(); const miss = missingScopes(SCOPES.split(' '), have); lines.push(miss.length ? `Permissions: ${have.join(', ')} — MISSING ${miss.join(', ')} for full shop control: [ETSY_CONNECT] sends one fresh sign-in link.` : `Permissions: all (${have.join(', ')}).`); } catch (e) { lines.push(`Token health: PROBLEM — ${e.message}. Reconnect with [ETSY_CONNECT].`); }
    try { lines.push(await salesText(7)); } catch (e) { lines.push(`Recent sales: couldn't read (${e.message})`); }
  }
  return lines.join('\n');
}

// ---- tags --------------------------------------------------------------------------------------
const READERS = { ETSY_LISTINGS: ['jarvis', 'ara', 'selene', 'scribe', 'atlas'], ETSY_SALES: ['jarvis', 'ara', 'atlas'], ETSY_STATUS: ['jarvis', 'ara'] };
const TAGS = new Set(['ETSY_KEY', 'ETSY_CONNECT', 'ETSY_STATUS', 'ETSY_LISTINGS', 'ETSY_SALES', 'ETSY_SYNC', 'ETSY_PROPOSE']);
async function tag(name, arg, { persona = 'ara' } = {}) {
  if (['ETSY_KEY', 'ETSY_CONNECT', 'ETSY_SYNC'].includes(name) && !['jarvis', 'ara'].includes(persona)) return `${name}: only J.A.R.V.I.S. and A.R.A. set up Etsy.`;
  if (READERS[name] && !READERS[name].includes(persona)) return `${name}: not yours — ask A.R.A. or J.A.R.V.I.S.`;
  if (name === 'ETSY_PROPOSE' && !['jarvis', 'ara', 'selene', 'scribe'].includes(persona)) return 'ETSY_PROPOSE: only S.E.L.E.N.E., S.C.R.I.B.E., J.A.R.V.I.S. and A.R.A. can propose listing changes.';
  if (name === 'ETSY_KEY') return saveKey(arg);
  if (name === 'ETSY_CONNECT') {
    const r = await connectLink();
    if (r.error) return `ETSY_CONNECT: ${r.error}`;
    await require('./talonAlerts').araNote(`🛍️ Etsy sign-in for ${SHOP_LABEL} — tap, log in as the shop owner and press Allow (this asks for full shop control: listings, shop settings, shipping, returns, orders; nothing changes on Etsy without your Confirm tap):\n${r.url}\n(link good for 30 minutes; Etsy's app must list ${r.redirect} as its redirect URI)`);
    return `ETSY_CONNECT: ✓ the sign-in link went to him on Telegram. It only works if his Etsy app lists ${r.redirect} as a redirect URI. Say once he taps Allow, then check [ETSY_STATUS].`;
  }
  if (name === 'ETSY_STATUS') return status();
  if (name === 'ETSY_LISTINGS') return listingsText(/^(draft|inactive|expired|sold_out|active)$/i.test(String(arg).trim()) ? String(arg).trim().toLowerCase() : '');
  if (name === 'ETSY_SALES') return salesText(Number(arg) || 7);
  if (name === 'ETSY_SYNC') return JSON.stringify(await syncSales());
  return null;
}

const ETSY_TOOLS = ` NOIR ZODIAC CO. ON ETSY (official Open API):
 - [ETSY_STATUS] — connection, token health, last 7 days of sales (J.A.R.V.I.S., A.R.A.).
 - [ETSY_LISTINGS] (a plain call covers EVERY state — active, draft and inactive — grouped with counts; add [ETSY_LISTINGS: draft|inactive|active|expired|sold_out] only to see one state) — listings with price, stock, views, favorites, tags, photo count (J.A.R.V.I.S., A.R.A., S.E.L.E.N.E., S.C.R.I.B.E., A.T.L.A.S.). [ETSY_SALES: days] — paid orders.
 - [ETSY_PROPOSE: listing id | title=…; tags=a, b, c; description=…] — propose a change to a listing's title, tags or description: it becomes a Confirm card and NOTHING changes on Etsy until he taps.
 - [ETSY_CONNECT] sends him the one-tap Etsy sign-in link; [ETSY_KEY: keystring:sharedsecret] saves the app key (J.A.R.V.I.S., A.R.A.; never repeat a key back). New sales arrive from A.R.A. and are logged as revenue by themselves.`;

module.exports = { api, shopId, grantedScopes, missingScopes, checkScopes, getJ, OLD_SCOPES, tag, TAGS, ETSY_TOOLS, tick, syncSales, shopBlock, shopFresh, listingsByState, ALL_STATES, __test: { setReader: (f) => { readListings = f || listings; shopFresh(); }, setConnected: (f) => { isConnected = f || (() => connected()); } }, saveKey, connectLink, exchange, applyUpdate, propose, status, accessToken, connected, enabled,
  pkce, authorizeUrl, parseKey, parseProposal, receiptEntry, alreadyLogged, isEtsyIncome, userIdOf, scrub, redirectUri, SCOPES, SHOP, SHOP_LABEL };
