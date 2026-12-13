// Shopify store, through the GraphQL Admin API (owner's order, 2026-11-30: "Printify and Etsy and
// wire in shopify also"). Built the way server/printify.js and server/etsyEdit.js do their stores.
// node server/scripts/test-shopify.js
//
// API (shopify.dev, checked 2026-11-30): POST https://<shop>.myshopify.com/admin/api/<version>/graphql.json,
// header X-Shopify-Access-Token. Versions are quarterly; latest stable is 2026-10 (SHOPIFY_API_VERSION
// or app_settings.shopify_api_version overrides). Rate limit is a cost bucket: a THROTTLED error
// comes back inside the 200 body, so it is retried once after a short wait.
// Where the token comes from (he does this once in Shopify):
//   A) a custom app in the store admin (Settings > Apps > Develop apps) gives an Admin API token
//      that starts with shpat_ (give the webhook signing secret too if he wants order alerts);
//   B) a Dev Dashboard app installed on the store gives a client id + secret; this module trades them
//      for a token (grant_type=client_credentials, expires_in ~24 h) and renews it itself.
//
// Tags (parsed in personaRuntime.runInjections, tag() below):
//   [SHOPIFY_KEY: shop | shpat_token | webhook secret?]   or   [SHOPIFY_KEY: shop | client id | client secret]
//        J.A.R.V.I.S., A.R.A. — checked against the shop before saving (app_settings.shopify_*)
//   [SHOPIFY_STATUS]  [SHOPIFY_PRODUCTS: search?]  [SHOPIFY_ORDERS: search?]   reads, no card
//   [SHOPIFY_PRODUCT: title | design image URL | description | price | tags | type]
//        J.A.R.V.I.S., A.R.A., S.E.L.E.N.E. — creates a DRAFT product (never live)
//   [SHOPIFY_PRODUCT_EDIT: product | title=; description=; tags=; type=; vendor=; price=]  Confirm tap
//   [SHOPIFY_PUBLISH: product | active|draft|archived]                                     Confirm tap
//   [SHOPIFY_WEBHOOKS]   registers orders/create, orders/paid, fulfillments/create alerts
// Anything that changes a live product waits on his Confirm tap (tg_pending `shopify_edit`).
// There is no order-placing, refunding or deleting tag. Secrets are never logged: everything goes through mask().
const crypto = require('crypto');
const { getSetting, setSetting, newId } = require('./syncStore');

const DEFAULT_VERSION = '2026-10';
const WEBHOOK_TOPICS = [['ORDERS_CREATE', 'orders/create'], ['ORDERS_PAID', 'orders/paid'], ['FULFILLMENTS_CREATE', 'fulfillments/create']];
const TOKEN_RE = /\bshp(?:at|ca|ua|pa)_[A-Za-z0-9]{16,}\b/g;

let httpFetch = (...a) => fetch(...a); // tests swap this
const _setFetch = (f) => { httpFetch = f; };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let sleepFn = sleep; const _setSleep = (f) => { sleepFn = f; };

// ---- secrets ---------------------------------------------------------------------------------
function mask(text, ...secrets) {
  let s = String(text == null ? '' : text).replace(TOKEN_RE, (x) => `${x.slice(0, 6)}…`);
  for (const t of secrets) if (t && String(t).length > 8) s = s.split(String(t)).join(`${String(t).slice(0, 4)}…`);
  return s;
}
// "my-store", "my-store.myshopify.com", "https://my-store.myshopify.com/admin" -> "my-store.myshopify.com"
function normShop(v) {
  let s = String(v || '').trim().toLowerCase().replace(/^https?:\/\//, '').split('/')[0].split('?')[0];
  if (!s) return '';
  if (!s.includes('.')) s += '.myshopify.com';
  return /^[a-z0-9][a-z0-9-]*\.myshopify\.com$/.test(s) ? s : '';
}
const version = async () => process.env.SHOPIFY_API_VERSION || String(await getSetting('shopify_api_version', '') || '') || DEFAULT_VERSION;

async function creds() {
  const shop = normShop(process.env.SHOPIFY_SHOP || await getSetting('shopify_shop', ''));
  const token = String(process.env.SHOPIFY_TOKEN || await getSetting('shopify_token', '') || '').trim();
  const clientId = String(await getSetting('shopify_client_id', '') || '');
  const clientSecret = String(await getSetting('shopify_client_secret', '') || '');
  return { shop, token, clientId, clientSecret };
}

// Client-credentials token, cached in app_settings.shopify_cc ({ token, exp }) and renewed 5 min early.
async function exchange(shop, clientId, clientSecret) {
  let res;
  try {
    res = await httpFetch(`https://${shop}/admin/oauth/access_token`, {
      method: 'POST', headers: { 'content-type': 'application/x-www-form-urlencoded', accept: 'application/json' },
      body: new URLSearchParams({ grant_type: 'client_credentials', client_id: clientId, client_secret: clientSecret }).toString(),
      signal: AbortSignal.timeout(30000),
    });
  } catch (e) { throw new Error(mask(`Shopify unreachable: ${e.message}`, clientSecret)); }
  const raw = await res.text(); let j; try { j = JSON.parse(raw); } catch { j = {}; }
  if (!res.ok || !j.access_token) throw new Error(mask(`Shopify refused the client id and secret (${res.status}): ${String(j.error_description || j.error || raw).slice(0, 200)}`, clientSecret));
  return { token: j.access_token, exp: Date.now() + (Number(j.expires_in) || 86399) * 1000 };
}
async function accessToken(c, force) {
  if (c.token) return c.token;
  if (!c.clientId || !c.clientSecret) throw new Error('no Shopify token saved — give it to me with [SHOPIFY_KEY: shop | shpat_token] (or shop | client id | client secret)');
  const cached = await getSetting('shopify_cc', null);
  if (!force && cached && cached.token && cached.exp - Date.now() > 5 * 60e3) return cached.token;
  const t = await exchange(c.shop, c.clientId, c.clientSecret);
  await setSetting('shopify_cc', t);
  return t.token;
}

// One GraphQL call. Retries once on THROTTLED (waits for the bucket) and once on 401 with a fresh client-credentials token.
async function gql(query, variables, override) {
  const c = override || await creds();
  if (!c.shop) throw new Error('no Shopify store saved — give it to me with [SHOPIFY_KEY: shop | token]');
  const v = await version();
  let tok = await accessToken(c);
  let renewed = false;
  for (let attempt = 0; attempt < 3; attempt++) {
    let res;
    try {
      res = await httpFetch(`https://${c.shop}/admin/api/${v}/graphql.json`, {
        method: 'POST',
        headers: { 'x-shopify-access-token': tok, 'content-type': 'application/json', accept: 'application/json' },
        body: JSON.stringify({ query, variables: variables || {} }), signal: AbortSignal.timeout(60000),
      });
    } catch (e) { throw new Error(mask(`Shopify unreachable: ${e.message}`, tok, c.clientSecret)); }
    if (res.status === 401 && !renewed && !c.token && c.clientId) { renewed = true; tok = await accessToken(c, true); continue; }
    if (res.status === 429 && attempt < 2) { await sleepFn(2000); continue; }
    const raw = await res.text(); let j; try { j = raw ? JSON.parse(raw) : {}; } catch { j = { raw }; }
    if (!res.ok) throw new Error(mask(`Shopify ${res.status}: ${String(j.errors && typeof j.errors === 'string' ? j.errors : JSON.stringify(j.errors || j).slice(0, 300))}`, tok, c.clientSecret));
    const errs = Array.isArray(j.errors) ? j.errors : [];
    if (errs.some((e) => e.extensions && e.extensions.code === 'THROTTLED') && attempt < 2) { await sleepFn(2000); continue; }
    if (errs.length) throw new Error(mask(`Shopify: ${errs.map((e) => e.message).join('; ').slice(0, 300)}`, tok, c.clientSecret));
    return j.data || {};
  }
  throw new Error('Shopify is rate limiting — try again in a minute');
}
const userErr = (r, what) => {
  const e = r && r.userErrors;
  if (e && e.length) throw new Error(`${what}: ${e.map((x) => `${(x.field || []).join('.') ? `${(x.field || []).join('.')}: ` : ''}${x.message}`).join('; ').slice(0, 300)}`);
  return r;
};

// ---- key -------------------------------------------------------------------------------------
async function saveKey(text) {
  const parts = String(text || '').split('|').map((x) => x.trim()).filter(Boolean);
  const shop = normShop(parts[0]);
  if (!shop) return { ok: false, text: 'SHOPIFY_KEY: first the store, like my-store or my-store.myshopify.com' };
  const a = parts[1] || ''; const b = parts[2] || '';
  const isToken = /^shp(?:at|ca|ua|pa)_/.test(a);
  const probe = isToken ? { shop, token: a } : { shop, clientId: a, clientSecret: b };
  if (!a || (!isToken && !b)) return { ok: false, text: 'SHOPIFY_KEY: need the store and either an Admin API token (shpat_…) or a client id and client secret' };
  let info;
  if (!isToken) await setSetting('shopify_cc', null); // never probe a new client id with an old cached token
  try { info = (await gql('{ shop { name myshopifyDomain currencyCode plan { displayName } } }', {}, probe)).shop; }
  catch (e) { return { ok: false, text: `SHOPIFY_KEY: Shopify refused that — not saved (${mask(e.message, a, b)})` }; }
  await setSetting('shopify_shop', shop);
  if (isToken) {
    await setSetting('shopify_token', a); await setSetting('shopify_client_id', ''); await setSetting('shopify_client_secret', '');
    if (b) await setSetting('shopify_webhook_secret', b);
  } else {
    await setSetting('shopify_token', ''); await setSetting('shopify_client_id', a); await setSetting('shopify_client_secret', b);
    await setSetting('shopify_webhook_secret', b);
    // the token the check just got stays cached (accessToken saved it)
  }
  if (isToken) await setSetting('shopify_cc', null);
  return { ok: true, text: `SHOPIFY_KEY: ✓ saved for ${info.name} (${info.myshopifyDomain}, ${info.currencyCode}${info.plan ? `, ${info.plan.displayName}` : ''}). ${isToken ? (b ? 'Webhook secret saved too.' : 'No webhook secret given: order alerts need it ([SHOPIFY_KEY: shop | token | the app\'s API secret]).') : 'Using a client id and secret: tokens renew themselves.'}` };
}

// Sentinel check: a saved login Shopify no longer accepts. Cheap (one tiny query), once per tick.
async function checkLogin() {
  const c = await creds();
  if (!c.shop || (!c.token && !c.clientId)) return [];
  try { await gql('{ shop { name } }'); return []; }
  catch (e) { return [{ key: 'shopify_token', label: 'Shopify login', msg: `Shopify is refusing the saved login (${mask(e.message)}): save a new one with [SHOPIFY_KEY: shop | token]` }]; }
}

// ---- helpers ---------------------------------------------------------------------------------
const money = (m) => (m ? `${m.currencyCode === 'USD' ? '$' : `${m.currencyCode} `}${Number(m.amount).toFixed(2)}` : '');
const gidTail = (g) => String(g || '').split('/').pop();
const gid = (kind, v) => { const s = String(v || '').trim(); return /^gid:\/\//.test(s) ? s : (/^\d+$/.test(s) ? `gid://shopify/${kind}/${s}` : ''); };
const esc = (s) => String(s).replace(/[\\"]/g, '\\$&');

// "product" can be a numeric id, a gid, a handle, or words of the title.
async function resolveProduct(ref) {
  const r = String(ref || '').trim();
  if (!r) throw new Error('which product? give its id or name ([SHOPIFY_PRODUCTS] lists them)');
  const direct = gid('Product', r);
  if (direct) {
    const d = await gql('query($id: ID!) { product(id: $id) { id title status handle } }', { id: direct });
    if (!d.product) throw new Error(`no product ${r}`);
    return d.product;
  }
  const d = await gql('query($q: String!) { products(first: 6, query: $q) { nodes { id title status handle } } }', { q: /^[\w-]+$/.test(r) ? `handle:${r} OR title:*${r}*` : `title:*${esc(r)}*` });
  const n = d.products.nodes;
  if (!n.length) throw new Error(`no product matches "${r}"`);
  const exact = n.find((p) => p.title.toLowerCase() === r.toLowerCase() || p.handle === r.toLowerCase());
  if (exact) return exact;
  if (n.length > 1) throw new Error(`"${r}" matches several: ${n.map((p) => `${p.title} (${gidTail(p.id)})`).join(', ')} — use the id`);
  return n[0];
}

// ---- reads -----------------------------------------------------------------------------------
async function statusText() {
  const c = await creds();
  if (!c.shop) return 'SHOPIFY_STATUS: no store saved yet. Give me [SHOPIFY_KEY: shop | Admin API token] (Shopify admin > Settings > Apps and sales channels > Develop apps > create an app, give it read/write products and read orders, install it, copy the Admin API access token).';
  const d = await gql('{ shop { name myshopifyDomain currencyCode plan { displayName } } productsCount { count } }');
  const hooks = await getSetting('shopify_webhooks', null);
  return `SHOPIFY_STATUS: ✓ ${d.shop.name} (${d.shop.myshopifyDomain}, ${d.shop.currencyCode}${d.shop.plan ? `, ${d.shop.plan.displayName}` : ''}), ${d.productsCount ? d.productsCount.count : '?'} products, login ${c.token ? 'Admin API token' : 'client id + secret (auto-renewing)'}, API ${await version()}, order alerts ${hooks && hooks.length ? 'on' : 'off ([SHOPIFY_WEBHOOKS] turns them on)'}.`;
}
async function productsText(search) {
  const q = String(search || '').trim();
  const d = await gql('query($q: String) { products(first: 30, query: $q, sortKey: UPDATED_AT, reverse: true) { nodes { id title status handle totalInventory priceRangeV2 { minVariantPrice { amount currencyCode } maxVariantPrice { amount currencyCode } } } } }', { q: q ? `title:*${esc(q)}*` : null });
  const n = d.products.nodes;
  return `SHOPIFY PRODUCTS${q ? ` matching "${q}"` : ''} (${n.length}${n.length === 30 ? '+' : ''}):\n${n.map((p) => `- ${gidTail(p.id)}: ${p.title} — ${p.status}${p.status === 'DRAFT' ? ' (not live)' : ''}, ${money(p.priceRangeV2.minVariantPrice)}${p.priceRangeV2.maxVariantPrice.amount !== p.priceRangeV2.minVariantPrice.amount ? `–${money(p.priceRangeV2.maxVariantPrice)}` : ''}, stock ${p.totalInventory == null ? '?' : p.totalInventory}`).join('\n') || 'none'}`;
}
async function ordersText(search) {
  const q = String(search || '').trim();
  const d = await gql('query($q: String) { orders(first: 20, query: $q, sortKey: CREATED_AT, reverse: true) { nodes { id name createdAt displayFinancialStatus displayFulfillmentStatus totalPriceSet { shopMoney { amount currencyCode } } lineItems(first: 5) { nodes { title quantity } } } } }', { q: q || null });
  const n = d.orders.nodes;
  return `SHOPIFY ORDERS (${n.length}, newest first):\n${n.map((o) => `- ${o.name}: ${money(o.totalPriceSet.shopMoney)}, ${o.displayFinancialStatus}, ${o.displayFulfillmentStatus}, ${o.createdAt.slice(0, 10)} — ${o.lineItems.nodes.map((l) => `${l.quantity}× ${l.title}`).join(', ')}`).join('\n') || 'none'}\n(Read only: no tag places, refunds or cancels orders.)`;
}

// ---- draft product (no card: it can't be seen by customers) -------------------------------------
const num = (v, what) => { const n = Number(String(v).replace(/[$,]/g, '')); if (!Number.isFinite(n) || n < 0) throw new Error(`${what} must be a number (got "${v}")`); return n; };
const tagList = (v) => String(v || '').split(',').map((x) => x.trim()).filter(Boolean);
const html = (t) => String(t || '').split(/\n{2,}/).map((p) => `<p>${p.replace(/[<>&]/g, (c) => ({ '<': '&lt;', '>': '&gt;', '&': '&amp;' }[c])).replace(/\n/g, '<br>')}</p>`).join('');

async function setPrice(productId, price) {
  const d = await gql('query($id: ID!) { product(id: $id) { variants(first: 100) { nodes { id } } } }', { id: productId });
  const vs = d.product.variants.nodes;
  if (!vs.length) return 0;
  const r = await gql('mutation($pid: ID!, $v: [ProductVariantsBulkInput!]!) { productVariantsBulkUpdate(productId: $pid, variants: $v) { userErrors { field message } } }', { pid: productId, v: vs.map((x) => ({ id: x.id, price: price.toFixed(2) })) });
  userErr(r.productVariantsBulkUpdate, 'price');
  return vs.length;
}
async function createDraft(arg) {
  const [title, design = '', description = '', price = '', tags = '', type = ''] = String(arg || '').split('|').map((x) => x.trim());
  if (!title) return 'SHOPIFY_PRODUCT needs: title | design image URL | description | price | tags | type';
  if (design && !/^https?:\/\//i.test(design)) throw new Error(`the design must be a direct image URL (got "${design.slice(0, 60)}"); upload it somewhere public first`);
  const p = price ? num(price, 'price') : null;
  const input = { title, descriptionHtml: html(description), status: 'DRAFT', tags: tagList(tags) };
  if (type) input.productType = type;
  const r = await gql('mutation($p: ProductCreateInput!, $m: [CreateMediaInput!]) { productCreate(product: $p, media: $m) { product { id title status handle } userErrors { field message } } }',
    { p: input, m: design ? [{ originalSource: design, mediaContentType: 'IMAGE', alt: title }] : [] });
  const made = userErr(r.productCreate, 'create').product;
  let priced = '';
  if (p != null) { try { const n = await setPrice(made.id, p); priced = `, priced $${p.toFixed(2)}${n > 1 ? ` on ${n} variants` : ''}`; } catch (e) { priced = `, but the price did not set (${e.message})`; } }
  return `SHOPIFY_PRODUCT: ✓ DRAFT created: "${made.title}" (product ${gidTail(made.id)})${design ? ', image attached' : ', no image'}${priced}. It is NOT live (status ${made.status}). To go live: [SHOPIFY_PUBLISH: ${gidTail(made.id)} | active] (needs his Confirm tap).`;
}

// ---- card-gated changes ----------------------------------------------------------------------
const EDIT_FIELDS = ['title', 'description', 'tags', 'type', 'vendor', 'price'];
function parseKV(str) {
  const out = {}; const re = /(?:^|;|\n)\s*([a-z][a-z0-9_]*)\s*=\s*([\s\S]*?)(?=(?:;|\n)\s*[a-z][a-z0-9_]*\s*=|$)/gi; let m;
  while ((m = re.exec(String(str || '')))) out[m[1].toLowerCase()] = m[2].trim().replace(/;$/, '').trim();
  return out;
}
async function card(persona, kind, label, detail, payload) {
  const id = newId().slice(0, 12);
  await require('./db').query('INSERT INTO tg_pending (id, persona, kind, label, detail, payload, created_at) VALUES ($1, $2, $3, $4, $5, $6, $7)', [id, persona, kind, label, detail, JSON.stringify(payload), Date.now()]);
  return { id, label, detail };
}
async function proposeEdit(arg, persona) {
  const i = String(arg || '').indexOf('|');
  if (i < 0) return { text: 'SHOPIFY_PRODUCT_EDIT needs: product | title=; description=; tags=; type=; vendor=; price=' };
  const prod = await resolveProduct(arg.slice(0, i));
  const kv = parseKV(arg.slice(i + 1));
  const bad = Object.keys(kv).filter((k) => !EDIT_FIELDS.includes(k));
  if (bad.length) return { text: `SHOPIFY_PRODUCT_EDIT: can't change ${bad.join(', ')} — only ${EDIT_FIELDS.join(', ')}` };
  if (!Object.keys(kv).length) return { text: `SHOPIFY_PRODUCT_EDIT: nothing to change — use ${EDIT_FIELDS.map((f) => f + '=').join('; ')}` };
  if (kv.price) num(kv.price, 'price');
  const detail = `Changes "${prod.title}" (${prod.status}, product ${gidTail(prod.id)}): ${Object.entries(kv).map(([k, v]) => `${k} → ${v.slice(0, 120)}`).join('; ')}.${prod.status === 'ACTIVE' ? ' It is LIVE, so customers see this at once.' : ''}`;
  const c = await card(persona, 'shopify_edit', `Change "${prod.title.slice(0, 50)}" on Shopify?`, detail, { op: 'edit', product: prod.id, title: prod.title, fields: kv });
  return { confirm: c, text: `SHOPIFY_PRODUCT_EDIT: NOT changed yet — waiting on his Confirm tap for "${prod.title}". Tell him it's waiting.` };
}
async function proposePublish(arg, persona) {
  const [ref, st = 'active'] = String(arg || '').split('|').map((x) => x.trim());
  const status = { active: 'ACTIVE', live: 'ACTIVE', publish: 'ACTIVE', draft: 'DRAFT', unpublish: 'DRAFT', archived: 'ARCHIVED', archive: 'ARCHIVED' }[st.toLowerCase()];
  if (!ref || !status) return { text: 'SHOPIFY_PUBLISH needs: product | active (or draft / archived)' };
  const prod = await resolveProduct(ref);
  if (prod.status === status) return { text: `SHOPIFY_PUBLISH: "${prod.title}" is already ${status}.` };
  const label = `${status === 'ACTIVE' ? 'Put' : 'Move'} "${prod.title.slice(0, 50)}" ${status === 'ACTIVE' ? 'live on' : `to ${status.toLowerCase()} on`} Shopify?`;
  const detail = `Sets Shopify product ${gidTail(prod.id)} ("${prod.title}") from ${prod.status} to ${status}.${status === 'ACTIVE' ? ' Customers can buy it as soon as it is active.' : ''}`;
  const c = await card(persona, 'shopify_edit', label, detail, { op: 'status', product: prod.id, title: prod.title, status });
  return { confirm: c, text: `SHOPIFY_PUBLISH: NOT changed — waiting on his Confirm tap for "${prod.title}" → ${status}. Tell him it's waiting.` };
}
// Runs after his tap (personaTools.runPending, kind shopify_edit).
async function run(pl) {
  if (pl.op === 'status') {
    const r = await gql('mutation($p: ProductUpdateInput!) { productUpdate(product: $p) { product { id status } userErrors { field message } } }', { p: { id: pl.product, status: pl.status } });
    userErr(r.productUpdate, 'status');
    return `Shopify "${pl.title}" is now ${pl.status}.`;
  }
  if (pl.op === 'edit') {
    const f = pl.fields || {}; const p = { id: pl.product }; const done = [];
    if (f.title) p.title = f.title;
    if (f.description) p.descriptionHtml = html(f.description);
    if (f.tags) p.tags = tagList(f.tags);
    if (f.type) p.productType = f.type;
    if (f.vendor) p.vendor = f.vendor;
    if (Object.keys(p).length > 1) {
      const r = await gql('mutation($p: ProductUpdateInput!) { productUpdate(product: $p) { product { id } userErrors { field message } } }', { p });
      userErr(r.productUpdate, 'edit'); done.push(Object.keys(p).filter((k) => k !== 'id').join(', '));
    }
    if (f.price) { const n = await setPrice(pl.product, num(f.price, 'price')); done.push(`price $${num(f.price).toFixed(2)} on ${n} variant(s)`); }
    return `Shopify "${pl.title}" updated: ${done.join('; ') || 'nothing'}.`;
  }
  throw new Error(`unknown Shopify change "${pl.op}"`);
}

// ---- webhooks --------------------------------------------------------------------------------
function publicUrl() {
  const u = process.env.PUBLIC_URL || (process.env.REPLIT_DOMAINS ? `https://${process.env.REPLIT_DOMAINS.split(',')[0]}` : '');
  return u.replace(/\/$/, '');
}
async function registerWebhooks() {
  const base = publicUrl();
  if (!base) throw new Error('no PUBLIC_URL / REPLIT_DOMAINS on the server, so there is no address to give Shopify');
  const secret = await getSetting('shopify_webhook_secret', '');
  if (!secret) throw new Error('no webhook signing secret saved: with a custom-app token give the app\'s API secret as the third part of [SHOPIFY_KEY: shop | token | secret]');
  const url = `${base}/shopify/webhook`;
  const have = (await gql('{ webhookSubscriptions(first: 50) { nodes { id topic endpoint { __typename ... on WebhookHttpEndpoint { callbackUrl } } } } }')).webhookSubscriptions.nodes;
  const out = [];
  for (const [topic, name] of WEBHOOK_TOPICS) {
    if (have.some((w) => w.topic === topic && w.endpoint && w.endpoint.callbackUrl === url)) { out.push(`${name} (kept)`); continue; }
    const r = await gql('mutation($t: WebhookSubscriptionTopic!, $s: WebhookSubscriptionInput!) { webhookSubscriptionCreate(topic: $t, webhookSubscription: $s) { webhookSubscription { id } userErrors { field message } } }', { t: topic, s: { callbackUrl: url, format: 'JSON' } });
    userErr(r.webhookSubscriptionCreate, name); out.push(name);
  }
  await setSetting('shopify_webhooks', out);
  return `SHOPIFY_WEBHOOKS: ✓ ${out.join(', ')} → ${url}`;
}
// Shopify signs the raw body with the app's secret: HMAC-SHA256, base64, X-Shopify-Hmac-Sha256.
function verifySignature(raw, header, secret) {
  if (!raw || !header || !secret) return false;
  const want = Buffer.from(crypto.createHmac('sha256', secret).update(raw).digest('base64'));
  const got = Buffer.from(String(header).trim());
  return want.length === got.length && crypto.timingSafeEqual(want, got);
}
function eventText(topic, d, shop) {
  const where = shop ? ` (${shop})` : '';
  const total = d.total_price != null ? ` — $${Number(d.total_price).toFixed(2)}` : '';
  if (topic === 'orders/create') return `🛍 Shopify: new order ${d.name || `#${d.order_number || d.id}`}${where}${total}${d.line_items && d.line_items.length ? `: ${d.line_items.slice(0, 3).map((l) => `${l.quantity}× ${l.title}`).join(', ')}` : ''}.`;
  if (topic === 'orders/paid') return `💳 Shopify: order ${d.name || `#${d.order_number || d.id}`}${where} paid${total}.`;
  if (topic === 'fulfillments/create') return `📦 Shopify: an order${where} shipped${d.tracking_number ? ` (${d.tracking_company || 'carrier'} ${d.tracking_number})` : ''}.`;
  return null;
}
const seen = new Map();
async function webhook(req, send = defaultSend) {
  const raw = Buffer.isBuffer(req.body) ? req.body : Buffer.from(typeof req.body === 'string' ? req.body : JSON.stringify(req.body || {}));
  const secret = String(await getSetting('shopify_webhook_secret', '') || '');
  if (!verifySignature(raw, req.headers['x-shopify-hmac-sha256'], secret)) return 401;
  let d; try { d = JSON.parse(raw.toString()); } catch { return 400; }
  const id = req.headers['x-shopify-webhook-id'] || crypto.createHash('sha1').update(raw).digest('hex');
  const now = Date.now();
  for (const [k, t] of seen) if (now - t > 10 * 60e3) seen.delete(k);
  if (seen.has(id)) return 200;
  seen.set(id, now);
  const text = eventText(String(req.headers['x-shopify-topic'] || ''), d, String(req.headers['x-shopify-shop-domain'] || '').replace('.myshopify.com', ''));
  if (text) await send(text).catch((e) => { console.error(`shopify failed: alert not sent: ${mask(e.message)}`); try { require('./loud').tellAra('shopify-webhook', `⚠️ Shopify sent an event but the alert couldn't go out on Telegram (${mask(e.message)}), and Shopify won't resend it:\n${text}`.slice(0, 1500)).catch(() => {}); } catch {} });
  return 200;
}
async function defaultSend(text) {
  const telegram = require('./telegram');
  const ara = telegram.botFor('ara');
  if (!ara || !ara.isConfigured()) throw new Error('A.R.A.\'s bot isn\'t configured');
  await ara.sendMessage(telegram.OWNER_ID, text);
}

// ---- tag entry point -------------------------------------------------------------------------
const WHO = { SHOPIFY_KEY: ['jarvis', 'ara'], SHOPIFY_WEBHOOKS: ['jarvis', 'ara'], SHOPIFY_PRODUCT: ['jarvis', 'ara', 'selene'], SHOPIFY_PRODUCT_EDIT: ['jarvis', 'ara', 'selene'], SHOPIFY_PUBLISH: ['jarvis', 'ara'] };
const NAMES = new Set(['SHOPIFY_KEY', 'SHOPIFY_STATUS', 'SHOPIFY_PRODUCTS', 'SHOPIFY_ORDERS', 'SHOPIFY_PRODUCT', 'SHOPIFY_PRODUCT_EDIT', 'SHOPIFY_PUBLISH', 'SHOPIFY_WEBHOOKS']);
async function tag(name, arg, { persona = 'jarvis', sink } = {}) {
  const allowed = WHO[name] || ['jarvis', 'ara', 'selene', 'atlas'];
  if (!allowed.includes(persona)) return `${name}: not yours — ask J.A.R.V.I.S. or A.R.A.`;
  try {
    switch (name) {
      case 'SHOPIFY_KEY': return (await saveKey(arg)).text;
      case 'SHOPIFY_STATUS': return await statusText();
      case 'SHOPIFY_PRODUCTS': return await productsText(arg);
      case 'SHOPIFY_ORDERS': return await ordersText(arg);
      case 'SHOPIFY_PRODUCT': return await createDraft(arg);
      case 'SHOPIFY_WEBHOOKS': return await registerWebhooks();
      case 'SHOPIFY_PRODUCT_EDIT':
      case 'SHOPIFY_PUBLISH': {
        const r = name === 'SHOPIFY_PUBLISH' ? await proposePublish(arg, persona) : await proposeEdit(arg, persona);
        if (r.confirm && sink && sink.confirms) sink.confirms.push(r.confirm);
        return r.text;
      }
      default: return null;
    }
  } catch (e) {
    const c = await creds().catch(() => ({}));
    const msg = mask(e.message, c.token, c.clientSecret);
    console.error(`shopify failed: ${name}: ${msg}`);
    return `${name} failed: ${msg}`;
  }
}

const SHOPIFY_TOOLS = ` SHOPIFY STORE (GraphQL Admin API):
 - [SHOPIFY_STATUS] — is the store connected, how many products, are order alerts on. [SHOPIFY_PRODUCTS: search] and [SHOPIFY_ORDERS: search] — what's in the store and its orders (read only; no tag places, refunds or cancels an order).
 - [SHOPIFY_PRODUCT: title | design image URL | description | price | tags | type] (J.A.R.V.I.S., A.R.A., S.E.L.E.N.E.) — creates a DRAFT product, never live. The design must be a direct image URL. Never write "creating it now" without the tag in the same reply.
 - [SHOPIFY_PRODUCT_EDIT: product | title=; description=; tags=; type=; vendor=; price=] and [SHOPIFY_PUBLISH: product | active|draft|archived] — change a product or put it live; each is ONE Confirm card and nothing changes until his tap. "product" is the id from [SHOPIFY_PRODUCTS] or its name.
 - [SHOPIFY_WEBHOOKS] — has Shopify tell A.R.A. about new, paid and shipped orders. [SHOPIFY_KEY: store | Admin API token | app secret] (J.A.R.V.I.S., A.R.A.) — saves the login after checking it (or store | client id | client secret). He makes the token once in Shopify admin > Settings > Apps and sales channels > Develop apps (read/write products, read orders).`;

module.exports = { tag, NAMES, saveKey, checkLogin, checkExpiry: checkLogin, mask, normShop, gql, run, proposeEdit, proposePublish, createDraft, registerWebhooks, webhook, verifySignature, eventText, accessToken, creds, SHOPIFY_TOOLS, DEFAULT_VERSION, _setFetch, _setSleep };
