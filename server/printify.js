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
//   [PRINTIFY_SAMPLES: search | ids]  numbered sample photos sent to him; [PRINTIFY_PROVIDERS: id|pick N]; [PRINTIFY_MOCKUPS: shop | product]
//   [PRINTIFY_COLORWAY: shop | source product | new title | color | variant colors | position]  a recolored DRAFT copy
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
    const bpd = await blueprintById(a).catch(() => ({}));
    return `PRINT PROVIDERS for blueprint ${a}${bpd.title ? ` (${bpd.title})` : ''}${imgLine(bpd)}:\n${list.map((x) => `- ${x.id}: ${x.title}${x.location && x.location.country ? ` (${x.location.country})` : ''}`).join('\n') || 'none'}\nNext: [PRINTIFY_PROVIDERS: ${a}] for price, shipping and models; [PRINTIFY_CATALOG: ${a} | provider id] for its variants.`;
  }
  const { hits, tried } = await searchBlueprints(a);
  if (!hits.length) return `PRINTIFY CATALOG: nothing matched "${a}" (also tried: ${tried.slice(1).join(', ') || 'nothing else'}).`;
  return `PRINTIFY BLUEPRINTS matching "${tried[tried.length - 1]}":\n${hits.map((b) => `- ${b.id}: ${b.title} (${b.brand || ''} ${b.model || ''})${imgLine(b)}`).join('\n')}\nNext: [PRINTIFY_SAMPLES: ${hits.slice(0, 3).map((b) => b.id).join(', ')}] sends him the sample photos; [PRINTIFY_PROVIDERS: blueprint id] gives providers with price and phone models.`;
}

// Printify's catalog returns an `images` array (sample photos) on every blueprint. First n URLs.
const sampleImages = (b, n = 3) => (Array.isArray(b && b.images) ? b.images : []).map((x) => (typeof x === 'string' ? x : x && (x.src || x.url))).filter((u) => /^https?:\/\//i.test(String(u || ''))).slice(0, n);
const imgLine = (b) => { const i = sampleImages(b); return i.length ? `\n    photos: ${i.join(' ')}` : ''; };

// Varied terms so one empty search never proves nothing exists.
const FALLBACK_TERMS = ['iphone case', 'phone case', 'tough case', 'snap case', 'clear case', 'case'];
let blueprintCache = { at: 0, list: null };
async function allBlueprints() {
  if (blueprintCache.list && Date.now() - blueprintCache.at < 10 * 60e3) return blueprintCache.list;
  const r = await api('GET', '/catalog/blueprints.json');
  blueprintCache = { at: Date.now(), list: Array.isArray(r) ? r : [] };
  return blueprintCache.list;
}
// The search words as given, then (when empty or nothing found) each fallback term, then single words.
async function searchBlueprints(q, limit = 15) {
  const all = await allBlueprints();
  const find = (term) => {
    const words = String(term).toLowerCase().split(/\s+/).filter(Boolean);
    return words.length ? all.filter((b) => words.every((w) => `${b.title} ${b.brand} ${b.model}`.toLowerCase().includes(w))) : [];
  };
  const base = String(q || '').trim();
  const phoneish = !base || /case|phone|iphone|samsung|galaxy|pixel/i.test(base);
  const terms = [base, ...(phoneish ? FALLBACK_TERMS : []), ...base.toLowerCase().split(/\s+/).filter((w) => w.length > 3)].filter(Boolean);
  const tried = [];
  for (const t of [...new Set(terms)]) {
    tried.push(t);
    const h = find(t);
    if (h.length) return { hits: h.slice(0, limit), tried };
  }
  return { hits: [], tried };
}

// ---- sample photos he can choose from --------------------------------------------------------
const today = () => new Date().toLocaleDateString('en-CA', { timeZone: 'America/New_York' });
async function savedPicks() {
  const v = await getSetting('printify_picks', null).catch(() => null);
  return v && v.day === today() && Array.isArray(v.items) ? v.items : [];
}
async function blueprintById(id) { return api('GET', `/catalog/blueprints/${id}.json`); }

async function samplesTag(arg, sink) {
  const a = String(arg || '').trim();
  const ids = a.match(/^\s*\d+(?:\s*[, ]\s*\d+)*\s*$/) ? a.split(/[\s,]+/).filter(Boolean) : null;
  let bps = []; let tried = [];
  if (ids) {
    for (const id of ids.slice(0, 10)) { try { bps.push(await blueprintById(id)); } catch (e) { bps.push({ id, title: `(blueprint ${id} not found: ${String(e.message).slice(0, 80)})`, images: [] }); } }
  } else {
    const r = await searchBlueprints(a, 10);
    bps = r.hits; tried = r.tried;
    // The list call may omit images; fill them from the blueprint itself.
    for (const b of bps) if (!sampleImages(b).length) { try { Object.assign(b, { images: (await blueprintById(b.id)).images }); } catch { /* shown without a photo */ } }
  }
  if (!bps.length) return `PRINTIFY_SAMPLES: nothing in the catalog matched "${a}" even after trying ${tried.join(', ')}. Tell him that plainly.`;
  const items = []; const lines = [];
  for (const b of bps) {
    const img = sampleImages(b, 1)[0];
    if (!img) { lines.push(`- (no sample photo from Printify) ${b.id}: ${b.title}`); continue; }
    const n = items.length + 1;
    items.push({ n, id: Number(b.id), title: b.title, brand: b.brand || '', model: b.model || '', image: img });
    lines.push(`- pick ${n}: blueprint ${b.id}: ${b.title}${b.brand ? ` (${b.brand})` : ''}`);
  }
  if (!items.length) return `PRINTIFY_SAMPLES: Printify returned no sample photos for ${bps.map((b) => b.id).join(', ')}. Say so, and say you'll need a way to get them (emit [NEED_FEATURE: …]).`;
  await setSetting('printify_picks', { day: today(), at: Date.now(), items });
  if (sink && sink.media) {
    for (const it of items) sink.media.push({ name: 'SEND_PHOTO', url: it.image, caption: `#${it.n} — blueprint ${it.id}: ${it.title}${it.brand ? ` (${it.brand})` : ''}`.slice(0, 1000) });
  }
  return `PRINTIFY_SAMPLES: ${sink && sink.media ? `${items.length} sample photo(s) go to him right after your reply, each numbered` : `${items.length} found (photos can only be sent from a chat turn)`}:\n${lines.join('\n')}\nSaved for today: when he says "number 3" or "pick 3", use [PRINTIFY_PROVIDERS: pick 3] and tell him the price. Don't paste the photo links.`;
}

// "pick 3" / "number 3" / "#3" -> the saved blueprint; a plain number is a blueprint id.
async function resolveBlueprint(ref) {
  const r = String(ref || '').trim();
  const m = /^(?:pick|number|no\.?|#)\s*#?(\d+)$/i.exec(r) || /^#(\d+)$/.exec(r);
  if (m) {
    const it = (await savedPicks()).find((x) => x.n === Number(m[1]));
    if (!it) throw new Error(`no saved pick ${m[1]} for today — run [PRINTIFY_SAMPLES: …] first`);
    return { id: String(it.id), title: it.title };
  }
  if (/^\d+$/.test(r)) return { id: r, title: '' };
  throw new Error('give a blueprint id or "pick N"');
}

// Providers with plain-words price, shipping and phone models.
const phoneModel = (title) => String(title || '').split('/')[0].trim();
async function providersText(arg) {
  const { id } = await resolveBlueprint(arg);
  const bp = await blueprintById(id).catch(() => ({}));
  const list = await api('GET', `/catalog/blueprints/${id}/print_providers.json`);
  const provs = (Array.isArray(list) ? list : []).slice(0, 8);
  if (!provs.length) return `PRINTIFY_PROVIDERS: blueprint ${id} has no print providers.`;
  const out = [];
  for (const p of provs) {
    let vs = []; let ship = '';
    try { vs = (await api('GET', `/catalog/blueprints/${id}/print_providers/${p.id}/variants.json`)).variants || []; } catch { /* listed without variants */ }
    try {
      const s = await api('GET', `/catalog/blueprints/${id}/print_providers/${p.id}/shipping.json`);
      const us = (s.profiles || []).find((x) => (x.countries || []).includes('US')) || (s.profiles || [])[0];
      if (us && us.first_item) ship = `shipping ${money(us.first_item.cost)} for the first item, ${money((us.additional_items || {}).cost)} each extra`;
    } catch { /* shipping is a bonus */ }
    const models = [...new Set(vs.map((v) => phoneModel(v.title)).filter(Boolean))];
    const costs = vs.map((v) => Number(v.cost)).filter((c) => c > 0);
    const price = costs.length ? `base cost ${money(Math.min(...costs))}${Math.max(...costs) !== Math.min(...costs) ? `–${money(Math.max(...costs))}` : ''}` : 'base cost not in Printify\'s catalog (it shows on the draft once made)';
    out.push(`- provider ${p.id}: ${p.title}${p.location && p.location.country ? ` (${p.location.country})` : ''} — ${price}; ${ship || 'shipping not listed'}; ${vs.length} options${models.length ? `, models/options: ${models.slice(0, 14).join(', ')}${models.length > 14 ? `, +${models.length - 14} more` : ''}` : ''}`);
  }
  return `PRINTIFY PROVIDERS for blueprint ${id}${bp.title ? ` (${bp.title})` : ''}:\n${out.join('\n')}\nTell him the cost of the one he picks in plain words. Next: [PRINTIFY_CATALOG: ${id} | provider id] for every variant.`;
}

async function productsText(shopRef) {
  const shop = await resolveShop(shopRef);
  const r = await api('GET', `/shops/${shop.id}/products.json?limit=50`);
  const list = r.data || [];
  return `PRINTIFY PRODUCTS in ${shop.title} (${r.total != null ? r.total : list.length}):\n${list.map((p) => `- ${p.id}: ${p.title} — ${p.visible ? 'published' : 'DRAFT'}, ${(p.variants || []).filter((v) => v.is_enabled).length} variants on${mockupLine(p)}`).join('\n') || 'none'}\nTo show him a product's mockups: [PRINTIFY_MOCKUPS: shop | product id] sends the photos.`;
}
const mockupUrls = (p, n = 3) => { const im = (Array.isArray(p && p.images) ? p.images : []).slice().sort((x, y) => (y.is_default ? 1 : 0) - (x.is_default ? 1 : 0)); return [...new Set(im.map((x) => x && x.src).filter((u) => /^https?:\/\//i.test(String(u || ''))))].slice(0, n); };
const mockupLine = (p) => { const u = mockupUrls(p); return u.length ? `\n    mockups: ${u.join(' ')}` : ''; };
async function mockupsTag(arg, sink) {
  const [shopRef, pid] = String(arg || '').split('|').map((x) => x.trim());
  if (!pid) return 'PRINTIFY_MOCKUPS needs: shop | product id';
  const shop = await resolveShop(shopRef);
  const p = await api('GET', `/shops/${shop.id}/products/${pid}.json`);
  const urls = mockupUrls(p, 10);
  if (!urls.length) return `PRINTIFY_MOCKUPS: Printify has no mockup images for "${p.title}" yet (they can take a minute after a draft is made).`;
  if (sink && sink.media) urls.forEach((u, i) => sink.media.push({ name: 'SEND_PHOTO', url: u, caption: `${p.title} — mockup ${i + 1}`.slice(0, 1000) }));
  return `PRINTIFY_MOCKUPS: ${sink && sink.media ? `${urls.length} mockup photo(s) of "${p.title}" go to him right after your reply` : `${urls.length} mockups: ${urls.join(' ')}`}.`;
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
  // Printify calls a new product "visible" before it's published, so it goes on the draft list by id: that keeps it off the
  // Blessed Visionary site until [PRINTIFY_PUBLISH] (job #520).
  let idNote = '';
  try { await markDraft({ id: String(made.id), at: Date.now() }); }
  catch (e) { console.error(`printify failed: PRINTIFY_PRODUCT: saving draft id ${made.id}: ${e.message}`); idNote = ' ⚠️ It could not be saved to the draft list: if its title starts with "Blessed Visionary" or "Mark 11:24" it can show on the Blessed Visionary site already.'; }
  // Now that the product exists its variants carry `cost`: price = cost × markup.
  const priced = (made.variants || []).filter((v) => v.is_enabled !== false && v.cost != null);
  let pricing = '';
  if (priced.length) {
    await api('PUT', `/shops/${shop.id}/products/${made.id}.json`, { variants: priced.map((v) => ({ id: v.id, price: priceFor(v.cost, mk), is_enabled: true })) });
    const lo = Math.min(...priced.map((v) => v.cost)); const hi = Math.max(...priced.map((v) => v.cost));
    pricing = ` Base cost ${money(lo)}${hi !== lo ? `–${money(hi)}` : ''}, priced at ${mk}× (${money(priceFor(lo, mk))}${hi !== lo ? `–${money(priceFor(hi, mk))}` : ''}).`;
  } else pricing = ' Printify gave no per-variant cost, so prices are a placeholder $30.00 — set them before publishing.';
  return `PRINTIFY_PRODUCT: ✓ DRAFT created in ${shop.title}: "${title}" (product ${made.id}), ${vs.length} variants${total > vs.length ? ` (first ${MAX_VARIANTS} of ${total})` : ''}, design on ${position}.${pricing}${idNote} It is NOT published. To go live: [PRINTIFY_PUBLISH: ${shop.id} | ${made.id}] (needs his Confirm tap).`;
}

// ---- a new colorway of an existing product (draft) ---------------------------------------------
// [PRINTIFY_COLORWAY: shop | source product id | new title | color | variant colors | position]
// Owner, 2026-12-20: the gray-head Blessed Visionary Basic Tee is the green-head one (6b246f67…, Black) with the head
// in gray. Copies the source exactly (blueprint, print provider, every placement's x / y / scale / angle, the variants
// he picks with their same prices, description, tags), recolors the design on `position` (default back) with
// pngRecolor, uploads it and creates a DRAFT. Never published here: the id goes into app_settings.printify_drafts, which
// keeps it off the Blessed Visionary site until [PRINTIFY_PUBLISH] (his tap) puts it live. The same title twice is refused.
const DRAFTS_KEY = 'printify_drafts';
const normTitle = (t) => String(t || '').toLowerCase().replace(/\s+/g, ' ').trim();
async function draftIds() {
  const v = JSON.parse(String(await getSetting(DRAFTS_KEY, '') || '[]'));
  return Array.isArray(v) ? v.filter((x) => x && (x.id || x.title)) : [];
}
// One change at a time: a reply that makes several drafts runs them side by side, and only the last used to stay on the list.
let draftQ = Promise.resolve();
const oneByOne = (fn) => { const run = draftQ.then(fn, fn); draftQ = run.catch(() => {}); return run; };
const markDraft = (entry) => oneByOne(async () => {
  const list = (await draftIds()).filter((x) => !(entry.id && String(x.id) === String(entry.id)) && !(entry.title && x.title && normTitle(x.title) === normTitle(entry.title)));
  list.push(entry);
  await setSetting(DRAFTS_KEY, JSON.stringify(list.slice(-200)));
});
const clearDraft = (id, title = '') => oneByOne(async () => {
  const list = await draftIds();
  const next = list.filter((x) => String(x.id) !== String(id) && !(title && x.title && normTitle(x.title) === normTitle(title)));
  if (next.length !== list.length) await setSetting(DRAFTS_KEY, JSON.stringify(next));
});
const MAX_DESIGN_BYTES = 80 * 1024 * 1024;
async function download(url) {
  if (!/^https:\/\//i.test(String(url || ''))) throw new Error('the design has no https address to download');
  const res = await httpFetch(url, { signal: AbortSignal.timeout(120000) });
  if (!res.ok) throw new Error(`downloading the design: ${res.status}`);
  const len = Number(res.headers && res.headers.get && res.headers.get('content-length'));
  if (len > MAX_DESIGN_BYTES) throw new Error('the design file is over 80 MB');
  const buf = Buffer.from(await res.arrayBuffer());
  if (buf.length > MAX_DESIGN_BYTES) throw new Error('the design file is over 80 MB');
  return buf;
}
// The original upload (its full size, from Printify's upload record), never a smaller preview: a print file that
// came back at another size than Printify recorded is refused, so the gray print is never lower quality.
async function designFile(img) {
  const up = await api('GET', `/uploads/${img.id}.json`).catch(() => null);
  const url = (img && /^https:\/\//i.test(String(img.src || '')) && img.src) || (up && (up.preview_url || up.src)) || '';
  return { url, width: Number(up && up.width) || 0, height: Number(up && up.height) || 0, mime: String(up && up.mime_type || '') };
}
async function listAll(shopId) {
  const out = [];
  for (let page = 1; page <= 20; page++) {
    const r = await api('GET', `/shops/${shopId}/products.json?limit=50&page=${page}`);
    const data = Array.isArray(r) ? r : (r && Array.isArray(r.data) ? r.data : []);
    out.push(...data);
    if (data.length < 50 || (r && r.last_page && page >= r.last_page)) break;
  }
  return out;
}
let colorwayBusy = false; // one at a time: two at once could both pass the same-title check
async function createColorway(arg) {
  if (colorwayBusy) return 'PRINTIFY_COLORWAY: another colorway is being made right now; nothing new was started. Try again in a minute.';
  colorwayBusy = true;
  try { return await makeColorway(arg); } finally { colorwayBusy = false; }
}
async function makeColorway(arg) {
  const [shopRef, srcId, title, color, filter = '', position = 'back'] = String(arg || '').split('|').map((x) => x.trim());
  if (!srcId || !title || !color) return 'PRINTIFY_COLORWAY needs: shop | source product id | new title | color (gray, light gray, dark gray or #rrggbb) | optional variant colors (e.g. Black) | optional print position (default back)';
  const PR = require('./pngRecolor');
  if (!PR.parseColor(color)) return `PRINTIFY_COLORWAY: "${color}" isn't a color I know: use gray, light gray, dark gray or #rrggbb. Nothing was made.`;
  const shop = await resolveShop(shopRef);
  const src = await api('GET', `/shops/${shop.id}/products/${srcId}.json`);
  if (!src || !src.id || src.is_deleted) return `PRINTIFY_COLORWAY: product ${srcId} isn't in ${shop.title}. Nothing was made.`;
  const same = (await listAll(shop.id)).find((p) => p && !p.is_deleted && normTitle(p.title) === normTitle(title));
  if (same) return `PRINTIFY_COLORWAY: "${same.title}" already exists in ${shop.title} (product ${same.id}). Nothing new was made; use that one.`;
  const want = filter.split(',').map((x) => x.trim().toLowerCase()).filter(Boolean);
  const optName = new Map();
  for (const o of (src.options || [])) for (const v of (o.values || [])) optName.set(v.id, String(v.title || '').toLowerCase());
  const variantColors = (v) => [String(v.title || '').toLowerCase().split('/')[0].trim(), ...(v.options || []).map((id) => optName.get(id)).filter(Boolean)];
  const chosen = (src.variants || []).filter((v) => v && v.is_enabled !== false && (!want.length || want.some((w) => variantColors(v).includes(w))));
  if (!chosen.length) return `PRINTIFY_COLORWAY: no enabled variant of "${src.title}" is ${want.join(' or ')}. Nothing was made.`;
  const ids = new Set(chosen.map((v) => Number(v.id)));
  const done = new Map(); // source image id → recolored upload
  let recolored = null;
  const areas = [];
  for (const a of (src.print_areas || [])) {
    const vids = (a.variant_ids || []).map(Number).filter((id) => ids.has(id));
    if (!vids.length) continue;
    const placeholders = [];
    for (const ph of (a.placeholders || [])) {
      const images = [];
      for (const im of (ph.images || [])) {
        let id = im.id;
        if (String(ph.position) === position) {
          if (!done.has(im.id)) {
            const f = await designFile(im);
            if (f.mime && !/png/i.test(f.mime)) throw new Error(`the ${position} design is a ${f.mime} file; only a PNG can be recolored`);
            const r = PR.recolor(await download(f.url), color);
            if (f.width && f.height && (r.width !== f.width || r.height !== f.height)) throw new Error(`Printify gave the ${position} design at ${r.width}x${r.height}, not its original ${f.width}x${f.height}; refusing to print a smaller copy`);
            const up = await api('POST', '/uploads/images.json', { file_name: `${String(title).replace(/[^\w.-]+/g, '-').slice(0, 60)}.png`, contents: r.png.toString('base64') });
            if (!up || !up.id) throw new Error('Printify took the recolored design but gave back no image id');
            done.set(im.id, up.id);
            recolored = recolored || r;
          }
          id = done.get(im.id);
        }
        const keep = { id, x: im.x, y: im.y, scale: im.scale, angle: im.angle || 0 };
        if (im.pattern) keep.pattern = im.pattern;
        images.push(keep);
      }
      placeholders.push({ position: ph.position, images });
    }
    areas.push({ variant_ids: vids, placeholders });
  }
  if (!recolored) return `PRINTIFY_COLORWAY: "${src.title}" has no design on its ${position} for those variants, so there is nothing to recolor. Nothing was made.`;
  const body = {
    title, description: src.description || title, blueprint_id: Number(src.blueprint_id), print_provider_id: Number(src.print_provider_id),
    variants: chosen.map((v) => ({ id: Number(v.id), price: Number(v.price), is_enabled: true })),
    print_areas: areas,
  };
  if (Array.isArray(src.tags) && src.tags.length) body.tags = src.tags;
  if (src.print_details && typeof src.print_details === 'object') body.print_details = src.print_details;
  // Marked a draft by its title BEFORE it exists, so the site can never show it even if saving its id fails later.
  await markDraft({ title, shop: String(shop.id), from: String(src.id), at: Date.now() });
  let made;
  try { made = await api('POST', `/shops/${shop.id}/products.json`, body); } catch (e) { await clearDraft('', title).catch(() => {}); throw e; }
  if (!made || !made.id) { await clearDraft('', title).catch(() => {}); throw new Error('Printify made no product (no id came back)'); }
  let idNote = '';
  try { await markDraft({ id: String(made.id), shop: String(shop.id), title, from: String(src.id), at: Date.now() }); }
  catch (e) { console.error(`printify failed: PRINTIFY_COLORWAY: saving draft id ${made.id}: ${e.message}`); idNote = ' (Its id could not be saved to the draft list, but it is held off the site by its title.)'; }
  const prices = chosen.map((v) => Number(v.price));
  const lo = Math.min(...prices); const hi = Math.max(...prices);
  return `PRINTIFY_COLORWAY: ✓ DRAFT created in ${shop.title}: "${title}" (product ${made.id}), a copy of "${src.title}" (${src.id}): same blueprint ${src.blueprint_id}, print provider ${src.print_provider_id} and placement, ${chosen.length} variant(s) (${[...new Set(chosen.map((v) => String(v.title || '').split('/')[0].trim()))].join(', ')}) at the same prices (${money(lo)}${hi !== lo ? `–${money(hi)}` : ''}), the ${position} design recolored ${recolored.from} → ${recolored.to} (${recolored.width}x${recolored.height}). It is NOT published and stays off the Blessed Visionary site until it is.${idNote} Mockups take a minute: [PRINTIFY_MOCKUPS: ${shop.id} | ${made.id}]. To go live: [PRINTIFY_PUBLISH: ${shop.id} | ${made.id}] (his Confirm tap).`;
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
    [id, persona, 'printify_publish', label, detail, JSON.stringify({ shop: shop.id, product: pid, title: String(prod.title || '') }), Date.now()]);
  return { confirm: { id, label, detail }, text: `PRINTIFY_PUBLISH: NOT published — waiting on his Confirm tap for "${prod.title}". Tell him it's waiting.` };
}
async function runPublish(pl) {
  await api('POST', `/shops/${pl.shop}/products/${pl.product}/publish.json`, { title: true, description: true, images: true, variants: true, tags: true, keyFeatures: true, shipping_template: true });
  await clearDraft(pl.product, pl.title || '').catch((e) => console.error(`printify failed: clearing draft ${pl.product}: ${e.message}`));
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
  if (text) await send(text).catch((e) => { console.error(`printify failed: alert not sent: ${mask(e.message)}`); try { require('./loud').tellAra('printify-webhook', `⚠️ Printify sent an event but the alert couldn't go out on Telegram (${mask(e.message)}), and Printify won't resend it:\n${text}`.slice(0, 1500)).catch(() => {}); } catch {} });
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
const WHO = { PRINTIFY_KEY: ['jarvis', 'ara'], PRINTIFY_PRODUCT: ['jarvis', 'ara', 'selene'], PRINTIFY_COLORWAY: ['jarvis', 'ara', 'selene'], PRINTIFY_PUBLISH: ['jarvis', 'ara', 'selene'] };
async function tag(name, arg, { persona = 'jarvis', sink } = {}) {
  const allowed = WHO[name] || ['jarvis', 'ara', 'selene', 'atlas'];
  if (!allowed.includes(persona)) return `${name}: not yours — ask J.A.R.V.I.S. or A.R.A.`;
  try {
    switch (name) {
      case 'PRINTIFY_KEY': return (await saveKey(arg)).text;
      case 'PRINTIFY_SHOPS': return await shopsText();
      case 'PRINTIFY_CATALOG': return await catalogText(arg);
      case 'PRINTIFY_SAMPLES': return await samplesTag(arg, sink);
      case 'PRINTIFY_PROVIDERS': return await providersText(arg);
      case 'PRINTIFY_MOCKUPS': return await mockupsTag(arg, sink);
      case 'PRINTIFY_PRODUCTS': return await productsText(arg);
      case 'PRINTIFY_ORDERS': return await ordersText(arg);
      case 'PRINTIFY_PRODUCT': return await createDraft(arg);
      case 'PRINTIFY_COLORWAY': return await createColorway(arg);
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
const NAMES = new Set(['PRINTIFY_KEY', 'PRINTIFY_SHOPS', 'PRINTIFY_CATALOG', 'PRINTIFY_PRODUCTS', 'PRINTIFY_ORDERS', 'PRINTIFY_PRODUCT', 'PRINTIFY_COLORWAY', 'PRINTIFY_PUBLISH', 'PRINTIFY_WEBHOOKS', 'PRINTIFY_SAMPLES', 'PRINTIFY_PROVIDERS', 'PRINTIFY_MOCKUPS']);

const PRINTIFY_TOOLS = ` PRINT ON DEMAND (Printify, for Blessed Visionary Clothing shirts and Noir Zodiac Co. phone cases):
 - [PRINTIFY_SHOPS] — his Printify shops. [PRINTIFY_CATALOG: search] — blueprints (before saying a search found nothing, try several terms: e.g. "iPhone case", "iphone", "phone case", "tough case", "snap case", "clear case"; one empty search proves nothing) (products Printify can print); [PRINTIFY_CATALOG: blueprint id] — its print providers; [PRINTIFY_CATALOG: blueprint id | provider id] — variants and shipping.
 - WHEN HE ASKS TO SEE, COMPARE OR CHOOSE cases or products: send the PHOTOS, never just a list of names. [PRINTIFY_SAMPLES: search words or blueprint ids, up to 10] sends Printify's real sample photos on Telegram, each numbered with its blueprint id and name, and remembers the numbers for the day. When he picks a number ("number 3"), run [PRINTIFY_PROVIDERS: pick 3] (or a blueprint id): each provider's price, shipping and the phone models it covers, then tell him the cost in plain words. If a search finds nothing, try other words before saying so. If you truly can't show something, say so once and emit [NEED_FEATURE: …]; never answer "here you go" with nothing attached, and never resend a list of names after he asked for pictures.
 - [PRINTIFY_PRODUCTS: shop] — lists products with their mockup image links; [PRINTIFY_MOCKUPS: shop | product id] sends a product's mockups as photos. [PRINTIFY_PRODUCTS: shop] and [PRINTIFY_ORDERS: shop] — what's in the shop and its orders (read only; orders come from a connected sales channel and Printify fulfils them, you place none).
 - [PRINTIFY_PRODUCT: shop | blueprint id | provider id | title | design image URL | description | optional colors/sizes filter] — uploads the design and creates a DRAFT (priced from the base cost × his markup). Never published by this. DESIGN IMAGE: a photo he sent shows a SAVED FILE path in his message: pass that path as the design image (a server file works, no URL needed). Look up the shop, blueprint and provider ids yourself with [PRINTIFY_SHOPS] / [PRINTIFY_CATALOG] (several lookups in one reply are fine); never answer "no URL" or "ids aren't in context", and never write "pulling it now" without the tag in the same reply.
 - [PRINTIFY_COLORWAY: shop | source product id | new title | color | variant colors | position] — a new colorway of a product he already has: copies it exactly (blueprint, provider, placement, the same prices), recolors its design on that position (default back) to gray / light gray / dark gray / #rrggbb, and makes a DRAFT (e.g. the gray-head Basic Tee: [PRINTIFY_COLORWAY: 27648841 | 6b246f67df0a4e984902be41 | Blessed Visionary Basic Tee Gray Head | gray | Black]). Only on his ask. A draft stays off the Blessed Visionary site until it is published.
 - [PRINTIFY_PUBLISH: shop | product id] — puts a draft live; he confirms with a tap first. [PRINTIFY_WEBHOOKS: shop] — has Printify tell A.R.A. about new and shipped orders.
 - [PRINTIFY_KEY: token] (J.A.R.V.I.S., A.R.A.) — saves a Printify token after checking it.`;

module.exports = { tag, NAMES, createColorway, draftIds, clearDraft, markDraft, DRAFTS_KEY, saveKey, checkExpiry, jwtExp, mask, api, webhook, verifySignature, runPublish, proposePublish, createDraft, catalogText, samplesTag, providersText, mockupsTag, resolveBlueprint, searchBlueprints, sampleImages, registerWebhooks, eventText, priceFor, token, PRINTIFY_TOOLS, WEBHOOK_TOPICS, _setFetch };
