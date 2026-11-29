// Printify (print on demand) for Blessed Visionary Clothing shirts and Noir Zodiac Co. phone
// cases, through Printify's official REST API v1 (https://api.printify.com/v1, Bearer personal
// access token, a User-Agent on every request, 600 requests/min globally, catalog 100/min).
// Owner's order, 2026-11-28. node server/scripts/test-printify.js
//
// Tags (T.A.L.O.N.-style: parsed in personaRuntime.runInjections, tag() below):
//   [PRINTIFY_KEY: token]        J.A.R.V.I.S., A.R.A. — checked with GET /shops.json, saved to
//                                app_settings.printify_token (env PRINTIFY_TOKEN overrides)
//   [PRINTIFY_SHOPS]  [PRINTIFY_CATALOG: search | blueprint id | blueprint id | provider id]
//   [PRINTIFY_PRODUCTS: shop]  [PRINTIFY_ORDERS: shop]      reads, no card
//   [PRINTIFY_PRODUCT: shop | blueprint id | provider id | title | design image | description | colors/sizes filter]
//        J.A.R.V.I.S., A.R.A., S.E.L.E.N.E. — uploads the design and creates a DRAFT product (never published)
//   [PRINTIFY_PUBLISH: shop | product id]   Confirm tap first (tg_pending `printify_publish`), then publishes
//   [PRINTIFY_WEBHOOKS: shop]               registers order:created / order:updated / order:shipment:created
// There is no order-placing tag: Printify fulfils orders that arrive from a connected sales channel.
// The token is never logged, echoed or committed: every message goes through mask().
const crypto = require('crypto');
const fs = require('fs');
const { getSetting, setSetting, newId } = require('./syncStore');

const BASE = 'https://api.printify.com/v1';
const UA = 'EmpireOS/1.0 (Node.js)';
const WARN_DAYS = 14;
const MAX_VARIANTS = 100;
const DEFAULT_MARKUP = 2.5;
const WEBHOOK_TOPICS = ['order:created', 'order:updated', 'order:shipment:created'];

let httpFetch = (...a) => fetch(...a); // tests swap this
const _setFetch = (f) => { httpFetch = f; };

async function token() {
  if (process.env.PRINTIFY_TOKEN) return process.env.PRINTIFY_TOKEN.trim();
  try { return String(await getSetting('printify_token', '') || '').trim(); } catch { return ''; }
}

// Anything that looks like a token (a JWT, or the saved one) is shown as its first 6 characters.
const JWT_RE = /eyJ[A-Za-z0-9_-]{5,}\.[A-Za-z0-9_-]{5,}\.[A-Za-z0-9_-]{5,}/g;
function mask(text, tok) {
  let s = String(text == null ? '' : text).replace(JWT_RE, (x) => `${x.slice(0, 6)}…`);
  if (tok && tok.length > 12) s = s.split(tok).join(`${tok.slice(0, 6)}…`);
  return s;
}

function jwtExp(tok) {
  try {
    const p = JSON.parse(Buffer.from(String(tok).split('.')[1], 'base64url').toString());
    return p && p.exp ? Number(p.exp) * 1000 : null;
  } catch { return null; }
}

async function api(method, path, body, tok) {
  tok = tok || await token();
  if (!tok) throw new Error('no Printify token saved — give it to me with [PRINTIFY_KEY: token]');
  for (let attempt = 0; attempt < 2; attempt++) {
    let res;
    try {
      res = await httpFetch(BASE + path, {
        method,
        headers: { authorization: `Bearer ${tok}`, 'user-agent': UA, 'content-type': 'application/json', accept: 'application/json' },
        body: body === undefined ? undefined : JSON.stringify(body),
        signal: AbortSignal.timeout(60000),
      });
    } catch (e) { throw new Error(mask(`Printify unreachable: ${e.message}`, tok)); }
    if (res.status === 429 && attempt === 0) {
      const wait = Math.min(Number(res.headers && res.headers.get && res.headers.get('retry-after')) || 5, 30);
      await new Promise((r) => setTimeout(r, wait * 1000));
      continue;
    }
    const raw = await res.text();
    let data; try { data = raw ? JSON.parse(raw) : {}; } catch { data = { raw }; }
    if (!res.ok) throw new Error(mask(`Printify ${res.status} on ${method} ${path.split('?')[0]}: ${String(data.errors ? JSON.stringify(data.errors) : data.message || data.error || raw).slice(0, 300)}`, tok));
    return data;
  }
  throw new Error('Printify rate limit — try again in a minute');
}

// ---- key -------------------------------------------------------------------------------------
async function saveKey(text) {
  const t = String(text || '').trim();
  const m = t.match(JWT_RE);
  const tok = m ? m[0] : (/^[A-Za-z0-9._-]{40,}$/.test(t) ? t : '');
  if (!tok) return { ok: false, text: 'PRINTIFY_KEY: no Printify token in that' };
  let shops;
  try { shops = await api('GET', '/shops.json', undefined, tok); }
  catch (e) { return { ok: false, text: `PRINTIFY_KEY: Printify refused that token — not saved (${mask(e.message, tok)})` }; }
  await setSetting('printify_token', tok);
  const exp = jwtExp(tok);
  const list = (Array.isArray(shops) ? shops : []).map((s) => `${s.title} (${s.id}, ${s.sales_channel || 'no channel'})`).join('; ') || 'no shops yet';
  return { ok: true, text: `PRINTIFY_KEY: ✓ saved (${tok.slice(0, 6)}…) — shops: ${list}.${exp ? ` Token expires ${new Date(exp).toISOString().slice(0, 10)}; I'll warn ${WARN_DAYS} days before.` : ''}` };
}

// Sentinel check: the token's own expiry (JWT exp), 14 days ahead.
async function checkExpiry(now = Date.now()) {
  const tok = await token();
  const exp = tok ? jwtExp(tok) : null;
  if (!exp) return [];
  const days = Math.floor((exp - now) / 86400e3);
  if (exp <= now) return [{ key: 'printify_token', label: 'Printify token', msg: 'the access token has expired: print on demand is down until a new one is saved with [PRINTIFY_KEY: token]' }];
  if (days <= WARN_DAYS) return [{ key: 'printify_token', label: 'Printify token', severity: 'warn', msg: `the access token expires in ${days} day(s) (${new Date(exp).toISOString().slice(0, 10)}): make a new one on Printify and save it with [PRINTIFY_KEY: token]` }];
  return [];
}

// ---- reads -----------------------------------------------------------------------------------
const money = (c) => `$${(Number(c) / 100).toFixed(2)}`;

async function shopsList() { const r = await api('GET', '/shops.json'); return Array.isArray(r) ? r : []; }
async function resolveShop(ref) {
  const shops = await shopsList();
  if (!shops.length) throw new Error('no Printify shop on the account yet');
  const q = String(ref || '').trim().toLowerCase();
  if (!q) { if (shops.length === 1) return shops[0]; throw new Error(`which shop? ${shops.map((s) => `${s.title} (${s.id})`).join(', ')}`); }
  const hit = shops.find((s) => String(s.id) === q) || shops.find((s) => String(s.title).toLowerCase().includes(q));
  if (!hit) throw new Error(`no shop matches "${ref}": ${shops.map((s) => `${s.title} (${s.id})`).join(', ')}`);
  return hit;
}

async function shopsText() {
  const s = await shopsList();
  return s.length ? `PRINTIFY SHOPS:\n${s.map((x) => `- ${x.title} — id ${x.id}, channel ${x.sales_channel || 'none'}`).join('\n')}` : 'PRINTIFY SHOPS: none on the account yet (connect a sales channel in Printify).';
}

async function catalogText(arg) {
  const a = String(arg || '').trim();
  let m;
  if ((m = /^(\d+)\s*\|\s*(\d+)$/.exec(a))) {
    const [, bp, pp] = m;
    const v = await api('GET', `/catalog/blueprints/${bp}/print_providers/${pp}/variants.json`);
    const vs = v.variants || [];
    let ship = '';
    try {
      const s = await api('GET', `/catalog/blueprints/${bp}/print_providers/${pp}/shipping.json`);
      const f = (s.profiles || [])[0];
      if (f && f.first_item) ship = `\nShipping (${(f.countries || []).slice(0, 3).join(',')}…): first item ${money(f.first_item.cost)}, each extra ${money((f.additional_items || {}).cost)}`;
    } catch { /* shipping is a bonus */ }
    const rows = vs.slice(0, 40).map((x) => `- ${x.id}: ${x.title}${x.cost != null ? ` — base cost ${money(x.cost)}` : ''}`);
    return `PRINTIFY VARIANTS (blueprint ${bp}, provider ${pp}, ${vs.length} total${vs.length > 40 ? ', first 40' : ''}):\n${rows.join('\n')}${ship}\nPrintify's catalog doesn't list a per-variant base cost: the exact cost per variant shows on the draft product after [PRINTIFY_PRODUCT] creates it, and the price is set from it.`;
  }
  if (/^\d+$/.test(a)) {
    const p = await api('GET', `/catalog/blueprints/${a}/print_providers.json`);
    const list = Array.isArray(p) ? p : [];
    return `PRINT PROVIDERS for blueprint ${a}:\n${list.map((x) => `- ${x.id}: ${x.title}${x.location && x.location.country ? ` (${x.location.country})` : ''}`).join('\n') || 'none'}\nNext: [PRINTIFY_CATALOG: ${a} | provider id] for its variants.`;
  }
  const all = await api('GET', '/catalog/blueprints.json');
  const words = a.toLowerCase().split(/\s+/).filter(Boolean);
  const hits = (Array.isArray(all) ? all : []).filter((b) => words.every((w) => `${b.title} ${b.brand} ${b.model}`.toLowerCase().includes(w))).slice(0, 15);
  if (!hits.length) return `PRINTIFY CATALOG: nothing matched "${a}".`;
  return `PRINTIFY BLUEPRINTS matching "${a}":\n${hits.map((b) => `- ${b.id}: ${b.title} (${b.brand || ''} ${b.model || ''})`).join('\n')}\nNext: [PRINTIFY_CATALOG: blueprint id] for its print providers.`;
}

async function productsText(shopRef) {
  const shop = await resolveShop(shopRef);
  const r = await api('GET', `/shops/${shop.id}/products.json?limit=50`);
  const list = r.data || [];
  return `PRINTIFY PRODUCTS in ${shop.title} (${r.total != null ? r.total : list.length}):\n${list.map((p) => `- ${p.id}: ${p.title} — ${p.visible ? 'published' : 'DRAFT'}, ${(p.variants || []).filter((v) => v.is_enabled).length} variants on`).join('\n') || 'none'}`;
}

async function ordersText(shopRef) {
  const shop = await resolveShop(shopRef);
  const r = await api('GET', `/shops/${shop.id}/orders.json?limit=20`);
  const list = r.data || [];
  return `PRINTIFY ORDERS in ${shop.title} (${r.total != null ? r.total : list.length}, newest first):\n${list.map((o) => `- ${o.id}${o.label ? ` (#${o.label})` : ''}: ${o.status}, ${(o.line_items || []).length} item(s), ${o.created_at || ''}${o.total_price != null ? `, ${money(o.total_price)}` : ''}`).join('\n') || 'none'}\n(Read only: orders come in from a connected sales channel and Printify fulfils them; Empire OS places none.)`;
}

// ---- draft product ---------------------------------------------------------------------------
async function uploadDesign(design) {
  // TODO: when S.E.L.E.N.E.'s finished-design renderer (worker 99, server/designRender.js) is on main,
  // accept its output here directly. Until then: an image URL or a file path on the server.
  const d = String(design || '').trim();
  if (!d) throw new Error('no design image given (a direct image URL)');
  const file_name = decodeURIComponent((d.split('?')[0].split('/').pop() || 'design.png')).slice(0, 80) || 'design.png';
  const body = /^https?:\/\//i.test(d) ? { file_name, url: d }
    : fs.existsSync(d) ? { file_name, contents: fs.readFileSync(d).toString('base64') }
    : null;
  if (!body) throw new Error(`design "${d.slice(0, 60)}" isn't an image URL or a file on the server`);
  return api('POST', '/uploads/images.json', body);
}

const markup = async () => { const n = Number(await getSetting('printify_markup', '')); return n > 0 ? n : DEFAULT_MARKUP; };
// price in cents from the fulfilment cost: cost × markup, rounded up to the next dollar minus a cent.
const priceFor = (cost, mk) => Math.max(100, Math.ceil((Number(cost) * mk) / 100) * 100 - 1);

async function createDraft(arg) {
  const p = String(arg || '').split('|').map((x) => x.trim());
  const [shopRef, bp, pp, title, design, description = '', filter = ''] = p;
  if (!bp || !pp || !title || !design) return 'PRINTIFY_PRODUCT needs: shop | blueprint id | provider id | title | design image | description | optional colors/sizes filter';
  const shop = await resolveShop(shopRef);
  const cat = await api('GET', `/catalog/blueprints/${bp}/print_providers/${pp}/variants.json`);
  let vs = cat.variants || [];
  const fl = filter.split(',').map((x) => x.trim().toLowerCase()).filter(Boolean);
  if (fl.length) vs = vs.filter((v) => fl.some((f) => String(v.title).toLowerCase().includes(f)));
  if (!vs.length) return `PRINTIFY_PRODUCT: no variants of blueprint ${bp} / provider ${pp} match "${filter}".`;
  const total = vs.length;
  vs = vs.slice(0, MAX_VARIANTS);
  const img = await uploadDesign(design);
  const position = ((vs[0].placeholders || [])[0] || {}).position || 'front';
  const mk = await markup();
  const body = {
    title, description: description || title, blueprint_id: Number(bp), print_provider_id: Number(pp),
    variants: vs.map((v) => ({ id: v.id, price: 3000, is_enabled: true })),
    print_areas: [{ variant_ids: vs.map((v) => v.id), placeholders: [{ position, images: [{ id: img.id, x: 0.5, y: 0.5, scale: 1, angle: 0 }] }] }],
  };
  const made = await api('POST', `/shops/${shop.id}/products.json`, body);
  // Now that the product exists its variants carry `cost`: price = cost × markup.
  const priced = (made.variants || []).filter((v) => v.is_enabled !== false && v.cost != null);
  let pricing = '';
  if (priced.length) {
    await api('PUT', `/shops/${shop.id}/products/${made.id}.json`, { variants: priced.map((v) => ({ id: v.id, price: priceFor(v.cost, mk), is_enabled: true })) });
    const lo = Math.min(...priced.map((v) => v.cost)); const hi = Math.max(...priced.map((v) => v.cost));
    pricing = ` Base cost ${money(lo)}${hi !== lo ? `–${money(hi)}` : ''}, priced at ${mk}× (${money(priceFor(lo, mk))}${hi !== lo ? `–${money(priceFor(hi, mk))}` : ''}).`;
  } else pricing = ' Printify gave no per-variant cost, so prices are a placeholder $30.00 — set them before publishing.';
  return `PRINTIFY_PRODUCT: ✓ DRAFT created in ${shop.title}: "${title}" (product ${made.id}), ${vs.length} variants${total > vs.length ? ` (first ${MAX_VARIANTS} of ${total})` : ''}, design on ${position}.${pricing} It is NOT published. To go live: [PRINTIFY_PUBLISH: ${shop.id} | ${made.id}] (needs his Confirm tap).`;
}

// ---- publish (gated) -------------------------------------------------------------------------
async function proposePublish(arg, persona = 'jarvis') {
  const [shopRef, pid] = String(arg || '').split('|').map((x) => x.trim());
  if (!pid) return { text: 'PRINTIFY_PUBLISH needs: shop | product id' };
  const shop = await resolveShop(shopRef);
  const prod = await api('GET', `/shops/${shop.id}/products/${pid}.json`);
  const id = newId().slice(0, 12);
  const label = `Publish "${String(prod.title).slice(0, 60)}" live on ${shop.title}?`;
  const detail = `Publishes Printify product ${pid} ("${prod.title}", ${(prod.variants || []).filter((v) => v.is_enabled).length} variants) to the connected storefront in ${shop.title}. Customers can buy it as soon as it syncs.`;
  await require('./db').query('INSERT INTO tg_pending (id, persona, kind, label, detail, payload, created_at) VALUES ($1, $2, $3, $4, $5, $6, $7)',
    [id, persona, 'printify_publish', label, detail, JSON.stringify({ shop: shop.id, product: pid }), Date.now()]);
  return { confirm: { id, label, detail }, text: `PRINTIFY_PUBLISH: NOT published — waiting on his Confirm tap for "${prod.title}". Tell him it's waiting.` };
}
async function runPublish(pl) {
  await api('POST', `/shops/${pl.shop}/products/${pl.product}/publish.json`, { title: true, description: true, images: true, variants: true, tags: true, keyFeatures: true, shipping_template: true });
  return `Printify product ${pl.product} is publishing to the storefront.`;
}

// ---- webhooks --------------------------------------------------------------------------------
async function webhookSecret() {
  let s = String(await getSetting('printify_webhook_secret', '') || '');
  if (!s) { s = crypto.randomBytes(24).toString('hex'); await setSetting('printify_webhook_secret', s); }
  return s;
}
function publicUrl() {
  const u = process.env.PUBLIC_URL || (process.env.REPLIT_DOMAINS ? `https://${process.env.REPLIT_DOMAINS.split(',')[0]}` : '');
  return u.replace(/\/$/, '');
}
async function registerWebhooks(shopRef) {
  const base = publicUrl();
  if (!base) throw new Error('no PUBLIC_URL / REPLIT_DOMAINS on the server, so there is no address to give Printify');
  const shop = await resolveShop(shopRef);
  const url = `${base}/printify/webhook`;
  const secret = await webhookSecret();
  const have = await api('GET', `/shops/${shop.id}/webhooks.json`).catch(() => []);
  const out = [];
  for (const topic of WEBHOOK_TOPICS) {
    const ex = (Array.isArray(have) ? have : []).find((w) => w.topic === topic && w.url === url);
    if (ex) { await api('PUT', `/shops/${shop.id}/webhooks/${ex.id}.json`, { url, secret }).catch(() => {}); out.push(`${topic} (kept)`); continue; }
    await api('POST', `/shops/${shop.id}/webhooks.json`, { topic, url, secret });
    out.push(topic);
  }
  return `PRINTIFY_WEBHOOKS: ✓ ${shop.title}: ${out.join(', ')} → ${url}`;
}

function verifySignature(raw, header, secret) {
  if (!raw || !header || !secret) return false;
  const want = crypto.createHmac('sha256', secret).update(raw).digest('hex');
  const got = String(header).replace(/^sha256=/i, '').trim();
  const a = Buffer.from(want); const b = Buffer.from(got);
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}

function eventText(ev, shopTitle) {
  const r = ev.resource || {}; const d = r.data || {};
  const where = shopTitle ? ` for ${shopTitle}` : '';
  const id = r.id || ev.id || '?';
  switch (ev.type) {
    case 'order:created': return `🧾 Printify: new order #${d.label || id}${where}${d.total_price != null ? ` — ${money(d.total_price)}` : ''}.`;
    case 'order:shipment:created': return `📦 Printify: order #${d.label || id}${where} shipped${d.carrier && d.carrier.tracking_number ? ` (${d.carrier.code || 'carrier'} ${d.carrier.tracking_number})` : ''}.`;
    case 'order:updated': return d.status ? `🧾 Printify: order #${d.label || id}${where} is now ${d.status}.` : null;
    default: return null;
  }
}
const seen = new Map();
// Express handler; `req.body` is the raw Buffer (express.raw). Returns the status to send.
async function webhook(req, send = defaultSend) {
  const raw = Buffer.isBuffer(req.body) ? req.body : Buffer.from(typeof req.body === 'string' ? req.body : JSON.stringify(req.body || {}));
  const secret = String(await getSetting('printify_webhook_secret', '') || '');
  if (!verifySignature(raw, req.headers['x-pfy-signature'], secret)) return 401;
  let ev; try { ev = JSON.parse(raw.toString()); } catch { return 400; }
  const key = crypto.createHash('sha1').update(raw).digest('hex');
  const now = Date.now();
  for (const [k, t] of seen) if (now - t > 10 * 60e3) seen.delete(k);
  if (seen.has(key)) return 200;
  seen.set(key, now);
  let title = '';
  try { const sid = ev.resource && ev.resource.data && ev.resource.data.shop_id; if (sid) title = ((await shopsList()).find((s) => String(s.id) === String(sid)) || {}).title || ''; } catch { /* alert without the name */ }
  const text = eventText(ev, title);
  if (text) await send(text).catch((e) => console.error(`printify failed: alert not sent: ${mask(e.message)}`));
  return 200;
}
async function defaultSend(text) {
  // A.R.A.'s bot, text only (logged in her history by sendMessage), the way trade alerts go.
  const telegram = require('./telegram');
  const ara = telegram.botFor('ara');
  if (!ara || !ara.isConfigured()) throw new Error('A.R.A.\'s bot isn\'t configured');
  await ara.sendMessage(telegram.OWNER_ID, text);
}

// ---- tag entry point -------------------------------------------------------------------------
const WHO = { PRINTIFY_KEY: ['jarvis', 'ara'], PRINTIFY_PRODUCT: ['jarvis', 'ara', 'selene'], PRINTIFY_PUBLISH: ['jarvis', 'ara', 'selene'] };
async function tag(name, arg, { persona = 'jarvis', sink } = {}) {
  const allowed = WHO[name] || ['jarvis', 'ara', 'selene', 'atlas'];
  if (!allowed.includes(persona)) return `${name}: not yours — ask J.A.R.V.I.S. or A.R.A.`;
  try {
    switch (name) {
      case 'PRINTIFY_KEY': return (await saveKey(arg)).text;
      case 'PRINTIFY_SHOPS': return await shopsText();
      case 'PRINTIFY_CATALOG': return await catalogText(arg);
      case 'PRINTIFY_PRODUCTS': return await productsText(arg);
      case 'PRINTIFY_ORDERS': return await ordersText(arg);
      case 'PRINTIFY_PRODUCT': return await createDraft(arg);
      case 'PRINTIFY_WEBHOOKS': return await registerWebhooks(arg);
      case 'PRINTIFY_PUBLISH': {
        const r = await proposePublish(arg, persona);
        if (r.confirm && sink && sink.confirms) sink.confirms.push(r.confirm);
        return r.text;
      }
      default: return null;
    }
  } catch (e) {
    const msg = mask(e.message, await token().catch(() => ''));
    console.error(`printify failed: ${name}: ${msg}`);
    return `${name} failed: ${msg}`;
  }
}
const NAMES = new Set(['PRINTIFY_KEY', 'PRINTIFY_SHOPS', 'PRINTIFY_CATALOG', 'PRINTIFY_PRODUCTS', 'PRINTIFY_ORDERS', 'PRINTIFY_PRODUCT', 'PRINTIFY_PUBLISH', 'PRINTIFY_WEBHOOKS']);

const PRINTIFY_TOOLS = ` PRINT ON DEMAND (Printify, for Blessed Visionary Clothing shirts and Noir Zodiac Co. phone cases):
 - [PRINTIFY_SHOPS] — his Printify shops. [PRINTIFY_CATALOG: search] — blueprints (before saying a search found nothing, try several terms: e.g. "iPhone case", "iphone", "phone case", "tough case", "snap case", "clear case"; one empty search proves nothing) (products Printify can print); [PRINTIFY_CATALOG: blueprint id] — its print providers; [PRINTIFY_CATALOG: blueprint id | provider id] — variants and shipping.
 - [PRINTIFY_PRODUCTS: shop] and [PRINTIFY_ORDERS: shop] — what's in the shop and its orders (read only; orders come from a connected sales channel and Printify fulfils them, you place none).
 - [PRINTIFY_PRODUCT: shop | blueprint id | provider id | title | design image URL | description | optional colors/sizes filter] — uploads the design and creates a DRAFT (priced from the base cost × his markup). Never published by this. DESIGN IMAGE: a photo he sent shows a SAVED FILE path in his message: pass that path as the design image (a server file works, no URL needed). Look up the shop, blueprint and provider ids yourself with [PRINTIFY_SHOPS] / [PRINTIFY_CATALOG] (several lookups in one reply are fine); never answer "no URL" or "ids aren't in context", and never write "pulling it now" without the tag in the same reply.
 - [PRINTIFY_PUBLISH: shop | product id] — puts a draft live; he confirms with a tap first. [PRINTIFY_WEBHOOKS: shop] — has Printify tell A.R.A. about new and shipped orders.
 - [PRINTIFY_KEY: token] (J.A.R.V.I.S., A.R.A.) — saves a Printify token after checking it.`;

module.exports = { tag, NAMES, saveKey, checkExpiry, jwtExp, mask, api, webhook, verifySignature, runPublish, proposePublish, createDraft, catalogText, registerWebhooks, eventText, priceFor, token, PRINTIFY_TOOLS, WEBHOOK_TOPICS, _setFetch };
