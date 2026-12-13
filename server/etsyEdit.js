// Full write coverage of Etsy's Open API v3 for Noir Zodiac Co. (owner, 2026-11-28: "add everything
// possible that could be changed in there so I don't have to wait anymore"). Built from Etsy's own
// OpenAPI document (https://www.etsy.com/openapi/generated/oas/3.0.0.json, 2026-11-29): every field
// list below is that spec's.
//
// How it works: a tag is parsed into a PLAN (build*, pure, no network: an ordered list of requests),
// the plan becomes ONE Confirm card (propose), and only his tap runs it (run). Reads run at once.
// Nothing here changes Etsy without the tap.
//
// What Etsy's API does NOT offer (so no tag can do it; say so, don't pretend): vacation mode, shop
// featured listings / featured rank, renewing a listing by itself (set state=active on an expired
// one), a listing's `styles` after it is created, setting price/quantity through updateListing (they
// live in the inventory, which ETSY_LISTING_EDIT price= / quantity= handles for you), changing a
// shop's name, banner or logo, and buying/refunding anything.
//
// Tags (all in ETSY_EDIT_TOOLS below): ETSY_SHOP_EDIT, ETSY_SECTION, ETSY_LISTING_CREATE,
// ETSY_LISTING_EDIT, ETSY_LISTING_STATE, ETSY_INVENTORY, ETSY_IMAGE, ETSY_VIDEO, ETSY_FILE,
// ETSY_SHIPPING, ETSY_RETURN, ETSY_PROCESSING, ETSY_HOLIDAY, ETSY_PERSONALIZATION, ETSY_TRANSLATE,
// ETSY_SHIP_ORDER, ETSY_RECEIPT_EDIT, ETSY_API; reads ETSY_SHOP, ETSY_SECTIONS, ETSY_SHIPPING_PROFILES,
// ETSY_RETURN_POLICIES, ETSY_PROCESSING_LIST, ETSY_TAXONOMY, ETSY_LISTING, ETSY_ORDERS, ETSY_SCOPES.
const etsy = () => require('./etsy');

const SHOP_FIELDS = ['title', 'announcement', 'sale_message', 'digital_sale_message', 'policy_additional'];
const LISTING_COMMON = ['title', 'description', 'materials', 'should_auto_renew', 'shipping_profile_id', 'return_policy_id', 'shop_section_id',
  'item_weight', 'item_length', 'item_width', 'item_height', 'item_weight_unit', 'item_dimensions_unit', 'is_taxable', 'taxonomy_id', 'tags',
  'who_made', 'when_made', 'is_supply', 'production_partner_ids', 'type', 'image_ids',
  'ecgt_garan_brand', 'ecgt_garan_years', 'ecgt_garan_model', 'ecgt_garan_guarantee_details', 'ecgt_other_commercial_guarantee_details', 'ecgt_after_sales_service_info', 'ecgt_software_update_details',
  'gpsr_manufacturer_type', 'gpsr_manufacturer_id', 'gpsr_responsible_person_type', 'gpsr_responsible_person_id', 'gpsr_serial_number', 'gpsr_safety_warnings'];
const CREATE_FIELDS = [...LISTING_COMMON, 'quantity', 'price', 'processing_min', 'processing_max', 'readiness_state_id', 'styles', 'is_customizable'];
const EDIT_FIELDS = [...LISTING_COMMON, 'state'];
// Convenience fields of ETSY_LISTING_EDIT that live in the inventory, not in updateListing.
const INVENTORY_FIELDS = ['price', 'quantity', 'sku'];
const SHIP_PROFILE = ['title', 'origin_country_iso', 'primary_cost', 'secondary_cost', 'min_processing_time', 'max_processing_time', 'processing_time_unit', 'destination_country_iso', 'destination_region', 'origin_postal_code', 'shipping_carrier_id', 'mail_class', 'min_delivery_days', 'max_delivery_days'];
const SHIP_PROFILE_UPDATE = ['title', 'origin_country_iso', 'min_processing_time', 'max_processing_time', 'processing_time_unit', 'origin_postal_code'];
const SHIP_DEST = ['primary_cost', 'secondary_cost', 'destination_country_iso', 'destination_region', 'shipping_carrier_id', 'mail_class', 'min_delivery_days', 'max_delivery_days'];
const SHIP_UPGRADE = ['type', 'upgrade_name', 'price', 'secondary_price', 'shipping_carrier_id', 'mail_class', 'min_delivery_days', 'max_delivery_days'];
const RETURN_FIELDS = ['accepts_returns', 'accepts_exchanges', 'return_deadline'];
const READINESS_FIELDS = ['readiness_state', 'min_processing_time', 'max_processing_time', 'processing_time_unit'];
const SHIPMENT_FIELDS = ['tracking_code', 'carrier_name', 'send_bcc', 'note_to_buyer', 'mail_class', 'weight', 'weight_units', 'length', 'width', 'height', 'dimension_units', 'shipping_label_cost', 'shipping_label_currency', 'revenue_eligibility', 'ship_from_country', 'ship_to_country', 'incoterm', 'customs_data', 'duty_amount', 'duty_currency', 'ship_date'];
const BOOLS = new Set(['should_auto_renew', 'is_taxable', 'is_supply', 'is_customizable', 'accepts_returns', 'accepts_exchanges', 'is_working', 'was_shipped', 'was_paid', 'send_bcc']);
const WRITERS_ALL = ['jarvis', 'ara'];
const WRITERS_CONTENT = ['jarvis', 'ara', 'selene', 'scribe'];

// ---- parsing ---------------------------------------------------------------------------------
// "a=1; b=two; c=x; y" -> { a:'1', b:'two', c:'x; y' } (a value runs to the next "; word=").
function parseKV(str) {
  const s = String(str || '');
  const out = {};
  const re = /(?:^|;|\n)\s*([a-z][a-z0-9_]*)\s*=\s*([\s\S]*?)(?=(?:;|\n)\s*[a-z][a-z0-9_]*\s*=|$)/gi;
  let m;
  while ((m = re.exec(s))) out[m[1].toLowerCase()] = m[2].trim().replace(/;$/, '').trim();
  return out;
}
const list = (v) => String(v || '').split(',').map((x) => x.trim()).filter(Boolean);
const num = (v, name) => { const n = Number(String(v).replace(/[$,]/g, '')); if (!Number.isFinite(n)) throw new Error(`${name} must be a number (got "${v}")`); return n; };
const bool = (v) => (/^(true|yes|y|on|1)$/i.test(String(v)) ? 'true' : /^(false|no|n|off|0)$/i.test(String(v)) ? 'false' : (() => { throw new Error(`"${v}" must be true or false`); })());
const ID = (v, what) => { const s = String(v == null ? '' : v).replace(/\D/g, ''); if (!s) throw new Error(`${what} needs a numeric id`); return s; };
// Validates a field map against what the endpoint takes and normalizes values for Etsy's form encoding.
function pickFields(kv, allowed, where) {
  const out = {};
  for (const [k, v] of Object.entries(kv)) {
    if (!allowed.includes(k)) throw new Error(`${where}: "${k}" isn't a field Etsy takes here. It takes: ${allowed.join(', ')}`);
    if (BOOLS.has(k)) out[k] = bool(v);
    else if (k === 'tags') {
      const t = list(v);
      if (t.length > 13) throw new Error('Etsy allows 13 tags at most');
      if (t.some((x) => x.length > 20)) throw new Error('each Etsy tag is 20 characters at most');
      out[k] = t.join(',');
    } else if (k === 'materials' || k === 'styles') out[k] = list(v).join(',');
    else if (k === 'image_ids' || k === 'production_partner_ids') out[k] = list(v).map((x) => ID(x, k)).join(',');
    else if (k === 'title' && where.startsWith('listing') && v.length > 140) throw new Error(`Etsy listing titles are 140 characters at most; the title you gave is ${v.length} (${v.length - 140} too many): "${v}". Shorten THAT title yourself (cut words from its end or tighten it, keep its meaning, never invent a new one) and run the tag again now; don't ask him`);
    else if (['price', 'primary_cost', 'secondary_cost', 'secondary_price'].includes(k)) out[k] = String(num(v, k));
    else out[k] = String(v);
  }
  return out;
}
const needFields = (o, req, where) => { const miss = req.filter((k) => !(k in o)); if (miss.length) throw new Error(`${where} needs: ${miss.join(', ')}`); };
const parts = (arg, n) => { const a = String(arg || '').split('|').map((x) => x.trim()); return n && a.length > n ? [...a.slice(0, n - 1), a.slice(n - 1).join('|').trim()] : a; };

// A request in a plan. {shop} and {listing} are filled in when the plan runs.
const req = (label, method, path, o = {}) => ({ label, method, path, ...o });
const plan = (title, items, scopes) => ({ title, items, scopes: [...new Set(scopes)] });

// ---- plan builders (pure) ----------------------------------------------------------------------
function shopEdit(arg) {
  const f = pickFields(parseKV(arg), SHOP_FIELDS, 'shop');
  if (!Object.keys(f).length) throw new Error(`ETSY_SHOP_EDIT: use [ETSY_SHOP_EDIT: ${SHOP_FIELDS.map((x) => `${x}=…`).join('; ')}]. (Etsy's API has no vacation mode, banner or logo: those are Shop Manager only.)`);
  if (f.title && f.title.length > 55) throw new Error('the shop title (the line under the shop name) is 55 characters at most');
  return plan(`Edit the shop (${Object.keys(f).join(', ')})`, [req('shop', 'PUT', '/shops/{shop}', { form: f })], ['shops_r', 'shops_w']);
}
function section(arg) {
  const [op, a, b] = parts(arg, 3);
  if (op === 'create') { if (!a) throw new Error('ETSY_SECTION: create | title'); return plan(`Create shop section "${a}"`, [req('section', 'POST', '/shops/{shop}/sections', { form: { title: a } })], ['shops_w']); }
  if (op === 'update') { if (!b) throw new Error('ETSY_SECTION: update | section id | new title'); return plan(`Rename section #${ID(a, 'section')} to "${b}"`, [req('section', 'PUT', `/shops/{shop}/sections/${ID(a, 'section')}`, { form: { title: b } })], ['shops_w']); }
  if (op === 'delete') return plan(`Delete shop section #${ID(a, 'section')}`, [req('section', 'DELETE', `/shops/{shop}/sections/${ID(a, 'section')}`)], ['shops_w']);
  throw new Error('ETSY_SECTION: create | title · update | id | title · delete | id');
}
// Image / video / file sources: a URL, a Drive link or "drive:<id>".
function srcList(v) { return list(v); }
function uploadItems(kind, src, extra = {}) {
  return req(`${kind} ${String(src).slice(0, 60)}`, 'POST', `/shops/{shop}/listings/{listing}/${kind === 'image' ? 'images' : kind === 'video' ? 'videos' : 'files'}`,
    { upload: { kind, src, field: kind, extra } });
}
function listingCreate(arg) {
  const kv = parseKV(arg);
  const media = { images: kv.images, video: kv.video, file: kv.file, files: kv.files }; // handled after the create
  for (const k of Object.keys(media)) delete kv[k];
  const f = pickFields(kv, CREATE_FIELDS, 'listing create');
  needFields(f, ['title', 'description', 'price', 'quantity', 'who_made', 'when_made', 'taxonomy_id'], 'ETSY_LISTING_CREATE');
  if (f.type !== 'download' && !f.shipping_profile_id) throw new Error('ETSY_LISTING_CREATE needs shipping_profile_id for a physical item (see [ETSY_SHIPPING_PROFILES]); digital items set type=download');
  if (!('is_supply' in f)) f.is_supply = 'false';
  const items = [req('draft listing', 'POST', '/shops/{shop}/listings', { form: f, capture: 'listing_id' })];
  srcList(media.images).forEach((s, i) => items.push(uploadItems('image', s, { rank: String(i + 1) })));
  if (media.video) items.push(uploadItems('video', media.video, {}));
  [...srcList(media.file), ...srcList(media.files)].forEach((s, i) => items.push(uploadItems('file', s, { rank: String(i + 1) })));
  return plan(`Create DRAFT listing "${f.title.slice(0, 60)}" (${f.price}, qty ${f.quantity}; stays a draft until you publish it)`, items, ['listings_w']);
}
function listingEdit(arg) {
  const [id, rest] = parts(arg, 2);
  const lid = ID(id, 'ETSY_LISTING_EDIT');
  const kv = parseKV(rest);
  const inv = {};
  for (const k of INVENTORY_FIELDS) if (k in kv) { inv[k] = kv[k]; delete kv[k]; }
  const f = pickFields(kv, EDIT_FIELDS, 'listing edit');
  if (f.state && !/^(active|inactive|draft)$/.test(f.state)) throw new Error('state is active or inactive (a draft can only be published, use active)');
  const items = [];
  if (Object.keys(f).length) items.push(req('listing', 'PATCH', `/shops/{shop}/listings/${lid}`, { form: f }));
  if (Object.keys(inv).length) {
    const o = {};
    if ('price' in inv) o.price = num(inv.price, 'price');
    if ('quantity' in inv) o.quantity = Math.round(num(inv.quantity, 'quantity'));
    if ('sku' in inv) o.sku = String(inv.sku);
    items.push(req('inventory (every variation)', 'INVENTORY', `/listings/${lid}/inventory`, { inventory: { all: o } }));
  }
  if (!items.length) throw new Error(`ETSY_LISTING_EDIT: use [ETSY_LISTING_EDIT: listing id | field=value; …]. Fields: ${[...EDIT_FIELDS, ...INVENTORY_FIELDS].join(', ')}`);
  return plan(`Edit listing #${lid} (${[...Object.keys(f), ...Object.keys(inv)].join(', ')})`, items, ['listings_w']);
}
function listingState(arg) {
  const [id, st] = parts(arg, 2);
  const lid = ID(id, 'ETSY_LISTING_STATE');
  const s = String(st || '').toLowerCase();
  if (s === 'delete') return plan(`DELETE listing #${lid} for good`, [req('listing', 'DELETE', `/listings/${lid}`)], ['listings_d']);
  if (s === 'renew') return plan(`Reactivate/renew listing #${lid} (sets it active; Etsy charges its usual listing fee)`, [req('listing', 'PATCH', `/shops/{shop}/listings/${lid}`, { form: { state: 'active' } })], ['listings_w']);
  if (s === 'draft') throw new Error('Etsy cannot move a listing back to draft through the API; use inactive');
  if (!/^(active|inactive)$/.test(s)) throw new Error('ETSY_LISTING_STATE: listing id | active · inactive · renew · delete');
  return plan(`Set listing #${lid} ${s === 'active' ? 'ACTIVE (live on Etsy, listing fee applies)' : 'inactive'}`, [req('listing', 'PATCH', `/shops/{shop}/listings/${lid}`, { form: { state: s } })], ['listings_w']);
}
// price/quantity/sku for every variation; one variation by sku; or Etsy's own products JSON.
function inventory(arg) {
  const [id, rest] = parts(arg, 2);
  const lid = ID(id, 'ETSY_INVENTORY');
  const t = String(rest || '').trim();
  if (/^\{[\s\S]*\}$/.test(t)) {
    let j; try { j = JSON.parse(t); } catch (e) { throw new Error(`ETSY_INVENTORY: that JSON doesn't parse (${e.message})`); }
    if (!Array.isArray(j.products) || !j.products.length) throw new Error('ETSY_INVENTORY: the JSON needs a "products" list (see [ETSY_LISTING: id])');
    return plan(`Replace the inventory of listing #${lid} (${j.products.length} products)`, [req('inventory', 'PUT', `/listings/${lid}/inventory`, { json: j })], ['listings_w']);
  }
  const m = /^(set|variant)\s*(.*)$/i.exec(t);
  if (!m) throw new Error('ETSY_INVENTORY: listing id | set price=…; quantity=…; sku=…   ·   listing id | variant sku=ABC; price=…; quantity=…; enabled=true   ·   listing id | {products JSON}');
  const kv = parseKV(m[2]);
  const o = {};
  if ('price' in kv) o.price = num(kv.price, 'price');
  if ('quantity' in kv) o.quantity = Math.round(num(kv.quantity, 'quantity'));
  if ('enabled' in kv) o.is_enabled = bool(kv.enabled) === 'true';
  if ('new_sku' in kv) o.sku = kv.new_sku;
  if (m[1].toLowerCase() === 'set' && 'sku' in kv) o.sku = kv.sku;
  if (!Object.keys(o).length) throw new Error('ETSY_INVENTORY: nothing to change (price, quantity, enabled, sku)');
  const match = m[1].toLowerCase() === 'variant' ? { sku: kv.sku, value: kv.value } : null;
  if (match && !match.sku && !match.value) throw new Error('ETSY_INVENTORY variant needs sku=… or value=… (the option text, e.g. value=Large) to pick the variation');
  return plan(`Change ${match ? `variation ${match.sku || match.value}` : 'every variation'} of listing #${lid} (${Object.keys(o).join(', ')})`, [req('inventory', 'INVENTORY', `/listings/${lid}/inventory`, { inventory: match ? { match, o } : { all: o } })], ['listings_w']);
}
function image(arg) {
  const [id, op, a, b] = parts(arg, 4);
  const lid = ID(id, 'ETSY_IMAGE');
  const base = `/shops/{shop}/listings/${lid}/images`;
  if (op === 'add') {
    if (!a) throw new Error('ETSY_IMAGE: listing id | add | image URL or Drive link | alt=…; rank=…');
    const kv = parseKV(b);
    const extra = {};
    if (kv.alt) extra.alt_text = kv.alt;
    if (kv.rank) extra.rank = String(ID(kv.rank, 'rank'));
    return plan(`Add a photo to listing #${lid}`, [uploadItems('image', a, extra)].map((x) => ({ ...x, path: base })), ['listings_w']);
  }
  if (op === 'delete') return plan(`Delete photo #${ID(a, 'image')} from listing #${lid}`, [req('image', 'DELETE', `${base}/${ID(a, 'image')}`)], ['listings_w']);
  if (op === 'reorder') {
    const ids = list(a).map((x) => ID(x, 'image'));
    if (ids.length < 2) throw new Error('ETSY_IMAGE: listing id | reorder | imageId1,imageId2,… (first one is the main photo)');
    return plan(`Reorder the photos of listing #${lid}`, ids.map((iid, i) => req(`image ${iid} -> position ${i + 1}`, 'POST', base, { multipart: { listing_image_id: iid, rank: String(i + 1) } })), ['listings_w']);
  }
  if (op === 'alt') {
    if (!b) throw new Error('ETSY_IMAGE: listing id | alt | image id | alt text');
    return plan(`Set the alt text of photo #${ID(a, 'image')} on listing #${lid}`, [req('alt text', 'POST', base, { multipart: { listing_image_id: ID(a, 'image'), alt_text: b, overwrite: 'true' } })], ['listings_w']);
  }
  throw new Error('ETSY_IMAGE: listing id | add | source · delete | image id · reorder | id,id,… · alt | image id | text');
}
function video(arg) {
  const [id, op, a, b] = parts(arg, 4);
  const lid = ID(id, 'ETSY_VIDEO');
  const base = `/shops/{shop}/listings/${lid}/videos`;
  if (op === 'add') { if (!a) throw new Error('ETSY_VIDEO: listing id | add | video URL or Drive link | name'); return plan(`Upload a video to listing #${lid}`, [{ ...uploadItems('video', a, b ? { name: b } : {}), path: base }], ['listings_w']); }
  if (op === 'delete') return plan(`Delete video #${ID(a, 'video')} from listing #${lid}`, [req('video', 'DELETE', `${base}/${ID(a, 'video')}`)], ['listings_w']);
  throw new Error('ETSY_VIDEO: listing id | add | source | name · delete | video id');
}
function file(arg) {
  const [id, op, a, b, c] = parts(arg, 5);
  const lid = ID(id, 'ETSY_FILE');
  const base = `/shops/{shop}/listings/${lid}/files`;
  if (op === 'add') { if (!a) throw new Error('ETSY_FILE: listing id | add | file URL or Drive link | name | rank'); return plan(`Attach a digital file to listing #${lid}`, [{ ...uploadItems('file', a, { ...(b ? { name: b } : {}), ...(c ? { rank: String(ID(c, 'rank')) } : {}) }), path: base }], ['listings_w']); }
  if (op === 'delete') return plan(`Delete digital file #${ID(a, 'file')} from listing #${lid}`, [req('file', 'DELETE', `${base}/${ID(a, 'file')}`)], ['listings_w']);
  throw new Error('ETSY_FILE: listing id | add | source | name | rank · delete | file id');
}
// Shipping profiles, their destinations and upgrades.
function shipping(arg) {
  const [op, a, b, c] = parts(arg, 4);
  const base = '/shops/{shop}/shipping-profiles';
  const S = ['shops_w'];
  switch (op) {
    case 'create': { const f = pickFields(parseKV(a), SHIP_PROFILE, 'shipping profile'); needFields(f, ['title', 'origin_country_iso', 'primary_cost', 'secondary_cost', 'min_processing_time', 'max_processing_time'], 'ETSY_SHIPPING create (Etsy also wants destination_country_iso or destination_region for the first destination)'); return plan(`Create shipping profile "${f.title}"`, [req('shipping profile', 'POST', base, { form: f })], S); }
    case 'update': { const f = pickFields(parseKV(b), SHIP_PROFILE_UPDATE, 'shipping profile update'); if (!Object.keys(f).length) throw new Error('ETSY_SHIPPING update | profile id | field=value (fields: ' + SHIP_PROFILE_UPDATE.join(', ') + ')'); return plan(`Edit shipping profile #${ID(a, 'profile')} (${Object.keys(f).join(', ')})`, [req('shipping profile', 'PUT', `${base}/${ID(a, 'profile')}`, { form: f })], S); }
    case 'delete': return plan(`Delete shipping profile #${ID(a, 'profile')}`, [req('shipping profile', 'DELETE', `${base}/${ID(a, 'profile')}`)], S);
    case 'dest_add': { const f = pickFields(parseKV(b), SHIP_DEST, 'destination'); needFields(f, ['primary_cost', 'secondary_cost'], 'ETSY_SHIPPING dest_add'); return plan(`Add a destination to shipping profile #${ID(a, 'profile')}`, [req('destination', 'POST', `${base}/${ID(a, 'profile')}/destinations`, { form: f })], S); }
    case 'dest_update': { const f = pickFields(parseKV(c), SHIP_DEST, 'destination'); if (!Object.keys(f).length) throw new Error('ETSY_SHIPPING dest_update | profile id | destination id | field=value'); return plan(`Edit destination #${ID(b, 'destination')} of profile #${ID(a, 'profile')}`, [req('destination', 'PUT', `${base}/${ID(a, 'profile')}/destinations/${ID(b, 'destination')}`, { form: f })], S); }
    case 'dest_delete': return plan(`Delete destination #${ID(b, 'destination')} of profile #${ID(a, 'profile')}`, [req('destination', 'DELETE', `${base}/${ID(a, 'profile')}/destinations/${ID(b, 'destination')}`)], S);
    case 'upgrade_add': { const f = pickFields(parseKV(b), SHIP_UPGRADE, 'upgrade'); needFields(f, ['type', 'upgrade_name', 'price'], 'ETSY_SHIPPING upgrade_add'); return plan(`Add upgrade "${f.upgrade_name}" to profile #${ID(a, 'profile')}`, [req('upgrade', 'POST', `${base}/${ID(a, 'profile')}/upgrades`, { form: f })], S); }
    case 'upgrade_update': { const f = pickFields(parseKV(c), SHIP_UPGRADE, 'upgrade'); if (!Object.keys(f).length) throw new Error('ETSY_SHIPPING upgrade_update | profile id | upgrade id | field=value'); return plan(`Edit upgrade #${ID(b, 'upgrade')} of profile #${ID(a, 'profile')}`, [req('upgrade', 'PUT', `${base}/${ID(a, 'profile')}/upgrades/${ID(b, 'upgrade')}`, { form: f })], S); }
    case 'upgrade_delete': return plan(`Delete upgrade #${ID(b, 'upgrade')} of profile #${ID(a, 'profile')}`, [req('upgrade', 'DELETE', `${base}/${ID(a, 'profile')}/upgrades/${ID(b, 'upgrade')}`)], S);
    default: throw new Error('ETSY_SHIPPING: create | fields · update | id | fields · delete | id · dest_add | id | fields · dest_update | id | dest id | fields · dest_delete | id | dest id · upgrade_add | id | fields · upgrade_update | id | upgrade id | fields · upgrade_delete | id | upgrade id');
  }
}
function returns(arg) {
  const [op, a, b] = parts(arg, 3);
  const base = '/shops/{shop}/policies/return';
  const S = ['shops_w'];
  if (op === 'create') { const f = pickFields(parseKV(a), RETURN_FIELDS, 'return policy'); needFields(f, ['accepts_returns', 'accepts_exchanges'], 'ETSY_RETURN create'); return plan(`Create return policy (returns ${f.accepts_returns}, exchanges ${f.accepts_exchanges}${f.return_deadline ? `, ${f.return_deadline} days` : ''})`, [req('return policy', 'POST', base, { form: f })], S); }
  if (op === 'update') { const f = pickFields(parseKV(b), RETURN_FIELDS, 'return policy'); needFields(f, ['accepts_returns', 'accepts_exchanges'], 'ETSY_RETURN update (Etsy needs both flags every time)'); return plan(`Edit return policy #${ID(a, 'policy')}`, [req('return policy', 'PUT', `${base}/${ID(a, 'policy')}`, { form: f })], S); }
  if (op === 'delete') return plan(`Delete return policy #${ID(a, 'policy')}`, [req('return policy', 'DELETE', `${base}/${ID(a, 'policy')}`)], S);
  if (op === 'consolidate') return plan(`Merge return policy #${ID(a, 'source')} into #${ID(b, 'destination')}`, [req('return policy', 'POST', `${base}/consolidate`, { form: { source_return_policy_id: ID(a, 'source'), destination_return_policy_id: ID(b, 'destination') } })], S);
  throw new Error('ETSY_RETURN: create | accepts_returns=true; accepts_exchanges=false; return_deadline=30 · update | id | fields · delete | id · consolidate | from id | into id. Assign one to a listing with [ETSY_LISTING_EDIT: id | return_policy_id=…]');
}
// Processing-time profiles ("readiness state definitions").
function processing(arg) {
  const [op, a, b] = parts(arg, 3);
  const base = '/shops/{shop}/readiness-state-definitions';
  const S = ['shops_w'];
  if (op === 'create') { const f = pickFields(parseKV(a), READINESS_FIELDS, 'processing profile'); needFields(f, ['readiness_state', 'min_processing_time', 'max_processing_time', 'processing_time_unit'], 'ETSY_PROCESSING create'); return plan(`Create processing profile ${f.readiness_state}: ${f.min_processing_time}-${f.max_processing_time} ${f.processing_time_unit}`, [req('processing profile', 'POST', base, { form: f })], S); }
  if (op === 'update') { const f = pickFields(parseKV(b), READINESS_FIELDS, 'processing profile'); if (!Object.keys(f).length) throw new Error('ETSY_PROCESSING update | id | fields'); return plan(`Edit processing profile #${ID(a, 'profile')}`, [req('processing profile', 'PUT', `${base}/${ID(a, 'profile')}`, { form: f })], S); }
  if (op === 'delete') return plan(`Delete processing profile #${ID(a, 'profile')}`, [req('processing profile', 'DELETE', `${base}/${ID(a, 'profile')}`)], S);
  throw new Error('ETSY_PROCESSING: create | readiness_state=ready_to_ship|made_to_order; min_processing_time=1; max_processing_time=3; processing_time_unit=days|weeks · update | id | fields · delete | id');
}
function holiday(arg) {
  const [id, rest] = parts(arg, 2);
  const f = pickFields(parseKV(rest), ['is_working'], 'holiday');
  needFields(f, ['is_working'], 'ETSY_HOLIDAY: holiday id | is_working=true|false;');
  return plan(`Holiday #${ID(id, 'holiday')}: shop ${f.is_working === 'true' ? 'WORKS' : 'is closed'}`, [req('holiday', 'PUT', `/shops/{shop}/holiday-preferences/${ID(id, 'holiday')}`, { form: f })], ['shops_w']);
}
// Personalization: questions as JSON, or "off".
function personalization(arg) {
  const [id, rest] = parts(arg, 2);
  const lid = ID(id, 'ETSY_PERSONALIZATION');
  const base = `/shops/{shop}/listings/${lid}/personalization`;
  if (/^(off|delete|remove)$/i.test(rest)) return plan(`Turn personalization off on listing #${lid}`, [req('personalization', 'DELETE', base)], ['listings_w']);
  let j; try { j = JSON.parse(rest); } catch { throw new Error('ETSY_PERSONALIZATION: listing id | off · listing id | {"personalization_questions":[{"question_type":"text_input","question_text":"Birth date","instructions":"…","required":true,"max_allowed_characters":30,"max_allowed_files":null,"options":[]}]}'); }
  if (Array.isArray(j)) j = { personalization_questions: j };
  if (!Array.isArray(j.personalization_questions)) throw new Error('needs personalization_questions: [...]');
  return plan(`Set ${j.personalization_questions.length} personalization question(s) on listing #${lid}`, [req('personalization', 'POST', base, { json: { supports_multiple_personalization_questions: true, ...j } })], ['listings_w']);
}
function translate(arg) {
  const [id, lang, rest] = parts(arg, 3);
  const lid = ID(id, 'ETSY_TRANSLATE');
  const f = pickFields(parseKV(rest), ['title', 'description', 'tags'], 'listing translation');
  if (!lang || !Object.keys(f).length) throw new Error('ETSY_TRANSLATE: listing id | language (de, fr, es…) | title=…; description=…; tags=…');
  return plan(`Set the ${lang} translation of listing #${lid}`, [req('translation', 'PUT', `/shops/{shop}/listings/${lid}/translations/${encodeURIComponent(lang)}`, { form: f, fallbackPost: true })], ['listings_w']);
}
// Mark an order shipped (with tracking: Etsy emails the buyer).
function shipOrder(arg) {
  const [rid, rest] = parts(arg, 2);
  const id = ID(rid, 'ETSY_SHIP_ORDER');
  let kv;
  if (/=/.test(rest)) kv = parseKV(rest);
  else { const [carrier, tracking, ...note] = String(rest || '').split('|').map((x) => x.trim()); kv = { carrier_name: carrier, tracking_code: tracking, note_to_buyer: note.join('|') }; }
  if (kv.carrier && !kv.carrier_name) { kv.carrier_name = kv.carrier; delete kv.carrier; }
  if (kv.tracking && !kv.tracking_code) { kv.tracking_code = kv.tracking; delete kv.tracking; }
  for (const k of Object.keys(kv)) if (kv[k] === '' || kv[k] == null) delete kv[k];
  const f = pickFields(kv, SHIPMENT_FIELDS, 'shipment');
  if (!f.carrier_name && !f.tracking_code) throw new Error('ETSY_SHIP_ORDER: receipt id | carrier | tracking number | note to buyer   (or receipt id | carrier_name=USPS; tracking_code=…; note_to_buyer=…; send_bcc=true)');
  const json = { ...f }; if (json.send_bcc) json.send_bcc = json.send_bcc === 'true';
  return plan(`Mark order #${id} shipped (${f.carrier_name || '?'} ${f.tracking_code || 'no tracking'}) — Etsy emails the buyer`, [req('shipment', 'POST', `/shops/{shop}/receipts/${id}/tracking`, { json })], ['transactions_w']);
}
function receiptEdit(arg) {
  const [rid, rest] = parts(arg, 2);
  const f = pickFields(parseKV(rest), ['was_shipped', 'was_paid'], 'receipt');
  if (!Object.keys(f).length) throw new Error('ETSY_RECEIPT_EDIT: receipt id | was_shipped=true; was_paid=true');
  return plan(`Order #${ID(rid, 'receipt')}: ${Object.entries(f).map(([k, v]) => `${k}=${v}`).join(', ')}`, [req('receipt', 'PUT', `/shops/{shop}/receipts/${ID(rid, 'receipt')}`, { form: f })], ['transactions_w']);
}
// The escape hatch: any Etsy v3 call under the shop's own resources. [ETSY_API: PUT /shops/{shop}/… | {"json":…} or a=1; b=2]
function raw(arg) {
  const [mp, body] = parts(arg, 2);
  const m = /^(POST|PUT|PATCH|DELETE)\s+(\/\S+)$/i.exec(mp);
  if (!m) throw new Error('ETSY_API: METHOD /path | body — writes only (POST, PUT, PATCH, DELETE); reads have their own tags');
  const path = m[2].replace(/^\/v3\/application/, '');
  if (!/^\/(shops\/\{shop\}|shops\/\d+|listings\/\d+)(\/|$)/.test(path)) throw new Error('ETSY_API only reaches /shops/{shop}/… and /listings/<id>/… paths');
  const o = {};
  if (body) { if (/^[{[]/.test(body)) { try { o.json = JSON.parse(body); } catch (e) { throw new Error(`ETSY_API: body JSON doesn't parse (${e.message})`); } } else o.form = parseKV(body); }
  const scope = /\/listings\b/.test(path) ? (m[1].toUpperCase() === 'DELETE' && /^\/listings\/\d+$/.test(path) ? 'listings_d' : 'listings_w') : /\/receipts\b/.test(path) ? 'transactions_w' : 'shops_w';
  return plan(`Raw Etsy call: ${m[1].toUpperCase()} ${path}`, [req('api', m[1].toUpperCase(), path, o)], [scope]);
}

const BUILDERS = {
  ETSY_SHOP_EDIT: [shopEdit, WRITERS_ALL], ETSY_SECTION: [section, WRITERS_ALL],
  ETSY_LISTING_CREATE: [listingCreate, WRITERS_CONTENT], ETSY_LISTING_EDIT: [listingEdit, WRITERS_CONTENT], ETSY_LISTING_STATE: [listingState, WRITERS_ALL],
  ETSY_INVENTORY: [inventory, WRITERS_CONTENT], ETSY_IMAGE: [image, WRITERS_CONTENT], ETSY_VIDEO: [video, WRITERS_CONTENT], ETSY_FILE: [file, WRITERS_CONTENT],
  ETSY_SHIPPING: [shipping, WRITERS_ALL], ETSY_RETURN: [returns, WRITERS_ALL], ETSY_PROCESSING: [processing, WRITERS_ALL], ETSY_HOLIDAY: [holiday, WRITERS_ALL],
  ETSY_PERSONALIZATION: [personalization, WRITERS_CONTENT], ETSY_TRANSLATE: [translate, WRITERS_CONTENT],
  ETSY_SHIP_ORDER: [shipOrder, WRITERS_ALL], ETSY_RECEIPT_EDIT: [receiptEdit, WRITERS_ALL], ETSY_API: [raw, ['jarvis']],
};

// ---- inventory transform (pure) --------------------------------------------------------------
const moneyNum = (m) => (m && typeof m === 'object' ? (Number(m.divisor) ? Number(m.amount) / Number(m.divisor) : 0) : Number(m));
// A GET inventory reply turned into what PUT takes (prices as plain numbers), with `change` applied to
// every product ({all}) or the ones matching ({match:{sku|value}, o}).
function inventoryForPut(inv, change) {
  const o = change.all || change.o || {};
  const m = change.match || null;
  const hit = (p) => !m || (m.sku && String(p.sku || '').toLowerCase() === String(m.sku).toLowerCase())
    || (m.value && (p.property_values || []).some((pv) => (pv.values || []).some((v) => String(v).toLowerCase() === String(m.value).toLowerCase())));
  let matched = 0;
  const products = (inv.products || []).map((p) => {
    const on = hit(p);
    if (on) matched++;
    const offerings = (p.offerings || []).map((of) => {
      const x = { price: moneyNum(of.price), quantity: of.quantity, is_enabled: of.is_enabled };
      if (of.readiness_state_id) x.readiness_state_id = of.readiness_state_id;
      if (on) { if ('price' in o) x.price = o.price; if ('quantity' in o) x.quantity = o.quantity; if ('is_enabled' in o) x.is_enabled = o.is_enabled; }
      return x;
    });
    const sku = on && 'sku' in o ? o.sku : (p.sku || '');
    return { sku, property_values: (p.property_values || []).map((pv) => ({ property_id: pv.property_id, property_name: pv.property_name, scale_id: pv.scale_id, value_ids: pv.value_ids, values: pv.values })), offerings };
  });
  if (!matched) throw new Error('no variation matched that sku/value');
  const out = { products };
  for (const k of ['price_on_property', 'quantity_on_property', 'sku_on_property', 'readiness_state_on_property']) if (Array.isArray(inv[k]) && inv[k].length) out[k] = inv[k];
  return out;
}

// ---- running a plan ----------------------------------------------------------------------------
const MAX = { image: 10e6, video: 100e6, file: 20e6 };
const driveId = (s) => { const m = /(?:\/d\/|[?&]id=|^drive:)([A-Za-z0-9_-]{15,})/.exec(String(s)); return m ? m[1] : /^[A-Za-z0-9_-]{25,}$/.test(String(s)) ? String(s) : ''; };
function safeUrl(u) {
  let x; try { x = new URL(u); } catch { throw new Error(`"${String(u).slice(0, 60)}" isn't a link I can read`); }
  if (!/^https?:$/.test(x.protocol)) throw new Error('only http(s) links');
  if (/^(localhost|127\.|10\.|192\.168\.|169\.254\.|172\.(1[6-9]|2\d|3[01])\.|\[?::1)/i.test(x.hostname)) throw new Error('that address is private');
  return x;
}
async function fetchSource(src, kind) {
  const d = driveId(src);
  let buf; let name; let type;
  if (d) {
    const s = await require('./google').driveStream(d);
    buf = Buffer.from(await new Response(s.body).arrayBuffer()); name = s.name; type = s.mime;
  } else {
    const u = safeUrl(src);
    const r = await fetch(u, { signal: AbortSignal.timeout(60000) });
    if (!r.ok) throw new Error(`couldn't download ${u.hostname} (${r.status})`);
    buf = Buffer.from(await r.arrayBuffer()); name = decodeURIComponent(u.pathname.split('/').pop() || kind); type = r.headers.get('content-type') || 'application/octet-stream';
  }
  if (buf.length > MAX[kind]) throw new Error(`${kind} is ${(buf.length / 1e6).toFixed(1)} MB, Etsy takes ${MAX[kind] / 1e6} MB at most`);
  if (!buf.length) throw new Error('that file is empty');
  return { buf, name: name || kind, type };
}
async function doItem(it, ctx) {
  const E = etsy();
  const sub = (p) => p.replace('{shop}', ctx.shop).replace('{listing}', ctx.listing || '');
  if (/\{listing\}/.test(it.path) && !ctx.listing) throw new Error('the listing to attach this to wasn\'t created');
  const path = sub(it.path);
  if (it.method === 'INVENTORY') {
    const inv = await E.api(path);
    const put = inventoryForPut(inv, it.inventory);
    await E.api(path, { method: 'PUT', json: put });
    return 'inventory updated';
  }
  if (it.upload) {
    const f = await fetchSource(it.upload.src, it.upload.kind);
    const fd = new FormData();
    fd.append(it.upload.field, new Blob([f.buf], { type: f.type }), f.name);
    for (const [k, v] of Object.entries(it.upload.extra || {})) fd.append(k, v);
    if (it.upload.kind !== 'image' && !(it.upload.extra || {}).name) fd.append('name', f.name);
    const r = await E.api(path, { method: 'POST', multipart: fd });
    return `${it.upload.kind} uploaded${r && (r.listing_image_id || r.video_id || r.listing_file_id) ? ` (#${r.listing_image_id || r.video_id || r.listing_file_id})` : ''}`;
  }
  if (it.multipart) { const fd = new FormData(); for (const [k, v] of Object.entries(it.multipart)) fd.append(k, v); await E.api(path, { method: 'POST', multipart: fd }); return 'done'; }
  let r;
  try { r = await E.api(path, { method: it.method, body: it.form, json: it.json }); }
  catch (e) { if (it.fallbackPost && /Etsy 404/.test(e.message)) r = await E.api(path, { method: 'POST', body: it.form }); else throw e; }
  if (it.capture && r && r[it.capture]) ctx.listing = String(r[it.capture]);
  return it.capture && r ? `created #${r[it.capture]}` : 'done';
}
// Runs a confirmed plan step by step; stops at the first failure and says exactly what did and didn't happen.
async function run(pl) { // clears A.R.A.'s cached shop view before and after, so she sees what the tap changed
  try { return await runPlan(pl); } finally { try { etsy().shopFresh(); } catch (e) { /* cache only */ } }
}
async function runPlan(pl) {
  const E = etsy();
  const have = await E.grantedScopes();
  const miss = E.missingScopes(pl.scopes, have);
  if (miss.length) return `Etsy not changed: the saved sign-in lacks ${miss.join(', ')}. Say [ETSY_CONNECT] for a fresh sign-in link, tap Allow, then ask again.`;
  const ctx = { shop: await E.shopId(), listing: '' };
  const lines = [];
  for (const it of pl.items) {
    try { lines.push(`✓ ${it.label}: ${await doItem(it, ctx)}`); }
    catch (e) {
      const left = pl.items.length - lines.length - 1;
      const sent = it.form && it.form.title != null ? ` — the title sent (${String(it.form.title).length} characters): "${it.form.title}"` : '';
      lines.push(`✗ ${it.label}: ${E.scrub(e.message)}${sent}`);
      return `${pl.title}\n${lines.join('\n')}\nStopped here${left ? ` — ${left} later step${left > 1 ? 's' : ''} NOT run` : ''}.${ctx.listing ? ` The draft #${ctx.listing} exists.` : ''}`;
    }
  }
  return `${pl.title} — done.\n${lines.join('\n')}${ctx.listing ? `\nDraft listing #${ctx.listing} (not live until [ETSY_LISTING_STATE: ${ctx.listing} | active]).` : ''}`;
}

// A create tag's ids are looked up by code, never asked of him (owner, 2026-11-29: A.R.A. asked him for the return policy,
// then the readiness state, then the category, and each failure only showed after his tap). Fills shipping_profile_id,
// return_policy_id, readiness_state_id and taxonomy_id when missing or not a plain integer. L = { shipping(), returns(), readiness(), taxonomy() }.
const asInt = (v) => (/^\s*#?\d+\s*$/.test(String(v == null ? '' : v)) ? String(v).replace(/\D/g, '') : '');
async function resolveCreateArg(arg, L) {
  const kv = parseKV(arg);
  const add = {};
  const first = async (key, fn, pick) => {
    if (asInt(kv[key])) { add[key] = asInt(kv[key]); return; }
    try { const rows = await fn(); const hit = pick(rows || []); if (hit != null) add[key] = String(hit); } catch (e) { /* the builder's own error names what is missing */ }
  };
  if (kv.type !== 'download') await first('shipping_profile_id', L.shipping, (r) => r[0] && r[0].shipping_profile_id);
  await first('return_policy_id', L.returns, (r) => (r.find((x) => x.accepts_returns === false) || r[0] || {}).return_policy_id);
  const mto = /made.?to.?order|custom|personal/i.test(String(kv.when_made || '')) || /made_to_order/.test(String(kv.readiness_state || ''));
  await first('readiness_state_id', L.readiness, (r) => { const h = r.find((x) => x.readiness_state === (mto ? 'made_to_order' : 'ready_to_ship')) || r[0]; return h && h.readiness_state_id; });
  if (kv.taxonomy_id && !asInt(kv.taxonomy_id)) {
    try {
      const words = String(kv.taxonomy_id).toLowerCase().split(/[^a-z0-9]+/).filter(Boolean);
      const hits = ((await L.taxonomy()) || []).filter((x) => words.every((w) => x.path.toLowerCase().includes(w)));
      hits.sort((a, b) => a.path.length - b.path.length);
      if (hits[0]) add.taxonomy_id = String(hits[0].id);
    } catch (e) { /* fall through to the builder's error */ }
  }
  return Object.entries({ ...kv, ...add }).map(([k, v]) => `${k}=${v}`).join('; ');
}

// ---- proposing ---------------------------------------------------------------------------------
async function propose(name, arg, persona) {
  const E = etsy();
  const [build, who] = BUILDERS[name];
  if (!who.includes(persona)) return { text: `${name}: only ${who.map((x) => x.toUpperCase()).join(', ')} can do that.` };
  if (!(await E.connected())) return { text: `${name}: Etsy is not connected yet — [ETSY_CONNECT].` };
  if (name === 'ETSY_LISTING_CREATE') {
    try {
      const shop = await E.shopId();
      const A = (p) => E.api(p);
      arg = await resolveCreateArg(arg, {
        shipping: async () => ((await A(`/shops/${shop}/shipping-profiles`)) || {}).results,
        returns: async () => ((await A(`/shops/${shop}/policies/return`)) || {}).results,
        readiness: async () => ((await A(`/shops/${shop}/readiness-state-definitions`)) || {}).results,
        taxonomy: async () => { const t = await A('/seller-taxonomy/nodes'); const flat = []; (function walk(ns, path) { for (const n of ns || []) { const p = [...path, n.name]; flat.push({ id: n.id, path: p.join(' > ') }); walk(n.children, p); } })((t && t.results) || [], []); return flat; },
      });
    } catch (e) { /* the plan below reports what is still missing */ }
  }
  const pl = build(arg);
  const miss = E.missingScopes(pl.scopes, await E.grantedScopes());
  if (miss.length) {
    const link = await E.tag('ETSY_CONNECT', '', { persona: 'ara' }).catch((e) => `couldn't send the link (${E.scrub(e.message)})`);
    return { text: `${name}: NOT queued. Etsy's sign-in he already did doesn't include ${miss.join(', ')} (new permissions). A fresh sign-in link went to him on Telegram — he taps Allow once, then ask again. ${link}` };
  }
  const detail = pl.items.map((i, n) => `${n + 1}. ${i.method} ${i.path.replace('/shops/{shop}', '')}${i.form ? ` ${JSON.stringify(i.form).slice(0, 220)}` : i.json ? ` ${JSON.stringify(i.json).slice(0, 220)}` : ''}`).join('\n');
  const r = await require('./personaTools').propose(persona, 'etsy_edit', `Etsy: ${pl.title}`.slice(0, 200), detail.slice(0, 1500), { plan: pl });
  return { confirm: r.confirm, text: `${name}: card sent — "${pl.title}" (${pl.items.length} step${pl.items.length > 1 ? 's' : ''}). Nothing changes on Etsy until he taps Confirm.` };
}

// ---- reads -------------------------------------------------------------------------------------
const j1 = (o) => JSON.stringify(o, (k, v) => (v && typeof v === 'object' && 'amount' in v && 'divisor' in v ? `${moneyNum(v)} ${v.currency_code || ''}`.trim() : v));
const clip = (s, n = 3500) => (s.length > n ? `${s.slice(0, n)}… (cut, ${s.length} chars)` : s);
async function read(name, arg) {
  const E = etsy();
  const shop = await E.shopId();
  const A = (p, q) => E.api(p, q ? { query: q } : undefined);
  if (name === 'ETSY_SHOP') {
    const s = await A(`/shops/${shop}`);
    const hol = await A(`/shops/${shop}/holiday-preferences`).catch(() => null);
    const keep = ['shop_id', 'shop_name', 'title', 'announcement', 'sale_message', 'digital_sale_message', 'policy_additional', 'is_vacation', 'vacation_message', 'currency_code', 'listing_active_count', 'num_favorers', 'review_count', 'review_average', 'url'];
    const o = {}; for (const k of keep) if (k in s) o[k] = s[k];
    return clip(`ETSY SHOP\n${j1(o)}${hol && hol.results ? `\nHoliday preferences: ${j1(hol.results.map((h) => ({ id: h.holiday_id, name: h.holiday_name || h.name, is_working: h.is_working })))}` : ''}`);
  }
  if (name === 'ETSY_SECTIONS') { const s = await A(`/shops/${shop}/sections`); return `ETSY sections:\n${((s && s.results) || []).map((x) => `• #${x.shop_section_id} ${x.title} (${x.active_listing_count ?? 0} listings)`).join('\n') || 'none'}`; }
  if (name === 'ETSY_SHIPPING_PROFILES') {
    if (String(arg || '').replace(/\D/g, '')) { const id = arg.replace(/\D/g, ''); const [p, d, u] = await Promise.all([A(`/shops/${shop}/shipping-profiles/${id}`), A(`/shops/${shop}/shipping-profiles/${id}/destinations`), A(`/shops/${shop}/shipping-profiles/${id}/upgrades`)]); return clip(`SHIPPING PROFILE #${id}\n${j1(p)}\nDestinations: ${j1((d && d.results) || [])}\nUpgrades: ${j1((u && u.results) || [])}`); }
    const s = await A(`/shops/${shop}/shipping-profiles`);
    return `ETSY shipping profiles (give an id for destinations/upgrades):\n${((s && s.results) || []).map((x) => `• #${x.shipping_profile_id} ${x.title} — from ${x.origin_country_iso}, ${x.min_processing_time}-${x.max_processing_time} ${x.processing_time_unit || 'days'}`).join('\n') || 'none'}`;
  }
  if (name === 'ETSY_RETURN_POLICIES') { const s = await A(`/shops/${shop}/policies/return`); return `ETSY return policies:\n${((s && s.results) || []).map((x) => `• #${x.return_policy_id} returns ${x.accepts_returns}, exchanges ${x.accepts_exchanges}${x.return_deadline ? `, ${x.return_deadline} days` : ''}`).join('\n') || 'none'}`; }
  if (name === 'ETSY_PROCESSING_LIST') { const s = await A(`/shops/${shop}/readiness-state-definitions`); return clip(`ETSY processing profiles:\n${j1((s && s.results) || [])}`); }
  if (name === 'ETSY_TAXONOMY') {
    const a = String(arg || '').trim();
    if (/^\d+$/.test(a)) { const p = await A(`/seller-taxonomy/nodes/${a}/properties`); return clip(`Properties of category ${a} (property_id, name, values):\n${((p && p.results) || []).map((x) => `• ${x.property_id} ${x.display_name || x.name}${x.possible_values ? `: ${x.possible_values.slice(0, 12).map((v) => `${v.value_id}=${v.name}`).join(', ')}` : ''}`).join('\n')}`); }
    const t = await A('/seller-taxonomy/nodes');
    const flat = []; (function walk(ns, path) { for (const n of ns || []) { const p = [...path, n.name]; flat.push({ id: n.id, path: p.join(' > ') }); walk(n.children, p); } })((t && t.results) || [], []);
    const hits = flat.filter((x) => !a || x.path.toLowerCase().includes(a.toLowerCase())).slice(0, 40);
    return `ETSY categories matching "${a}" (use the id as taxonomy_id; give an id alone for its properties):\n${hits.map((x) => `• ${x.id} ${x.path}`).join('\n') || 'none'}`;
  }
  if (name === 'ETSY_LISTING') {
    const id = ID(arg, 'ETSY_LISTING');
    const [l, inv, im, vi, pe] = await Promise.all([A(`/listings/${id}`, { includes: 'Images,Videos' }), A(`/listings/${id}/inventory`).catch((e) => ({ error: e.message })), A(`/listings/${id}/images`).catch(() => null), A(`/listings/${id}/videos`).catch(() => null), A(`/listings/${id}/personalization`).catch(() => null)]);
    const keep = ['listing_id', 'title', 'description', 'state', 'price', 'quantity', 'tags', 'materials', 'styles', 'who_made', 'when_made', 'is_supply', 'taxonomy_id', 'shipping_profile_id', 'return_policy_id', 'shop_section_id', 'type', 'is_customizable', 'is_personalizable', 'should_auto_renew', 'item_weight', 'item_length', 'item_width', 'item_height', 'views', 'num_favorers', 'url'];
    const o = {}; for (const k of keep) if (k in l) o[k] = l[k];
    const prods = ((inv && inv.products) || []).map((p) => ({ product_id: p.product_id, sku: p.sku, options: (p.property_values || []).map((v) => `${v.property_name}=${(v.values || []).join('/')}`).join(', '), offers: (p.offerings || []).map((x) => ({ price: moneyNum(x.price), qty: x.quantity, on: x.is_enabled })) }));
    return clip(`ETSY LISTING #${id}\n${j1(o)}\nPhotos: ${((im && im.results) || []).map((x) => `#${x.listing_image_id} rank ${x.rank}${x.alt_text ? ` alt "${x.alt_text}"` : ''}`).join('; ') || 'none'}\nVideos: ${((vi && vi.results) || []).map((x) => `#${x.video_id}`).join(', ') || 'none'}\nInventory: ${inv && inv.error ? inv.error : j1(prods)}${inv && inv.price_on_property && inv.price_on_property.length ? ` (price varies by property ${inv.price_on_property.join(',')})` : ''}\nPersonalization: ${pe && pe.personalization_questions ? j1(pe.personalization_questions) : 'none'}`, 6000);
  }
  if (name === 'ETSY_ORDERS') {
    const q = String(arg || '').trim();
    if (/^\d{6,}$/.test(q)) { const r = await A(`/shops/${shop}/receipts/${q}`); return clip(`ETSY ORDER #${q}\n${j1({ name: r.name, status: r.status, was_paid: r.was_paid, was_shipped: r.was_shipped, total: r.grandtotal, ship_to: [r.first_line, r.city, r.state, r.zip, r.country_iso].filter(Boolean).join(', '), message_from_buyer: r.message_from_buyer, shipments: r.shipments, items: (r.transactions || []).map((t) => ({ listing_id: t.listing_id, title: t.title, qty: t.quantity, variations: t.variations })) })}`); }
    const r = await A(`/shops/${shop}/receipts`, { limit: '25', sort_on: 'created', sort_order: 'desc', ...(/^(open|unshipped)$/i.test(q) ? { was_shipped: 'false', was_paid: 'true' } : {}) });
    return `ETSY orders${/^(open|unshipped)$/i.test(q) ? ' (paid, not shipped)' : ' (newest 25)'}:\n${((r && r.results) || []).map((x) => `• #${x.receipt_id} ${x.name || ''} ${usdOf(x.grandtotal)} ${x.was_shipped ? 'shipped' : 'NOT shipped'}${x.was_paid ? '' : ' (unpaid)'} — ${(x.transactions || []).map((t) => String(t.title).slice(0, 40)).join('; ')}`).join('\n') || 'none'}`;
  }
  if (name === 'ETSY_SCOPES') {
    const have = await E.checkScopes().catch(() => E.grantedScopes());
    const miss = E.missingScopes(E.SCOPES.split(' '), have);
    return `ETSY permissions on his sign-in: ${have.join(', ')}.${miss.length ? ` Missing: ${miss.join(', ')} — [ETSY_CONNECT] sends the fresh sign-in link.` : ' All of them are there.'}`;
  }
  return null;
}
const usdOf = (m) => `$${moneyNum(m).toFixed(2)}`;
const READ_NAMES = ['ETSY_SHOP', 'ETSY_SECTIONS', 'ETSY_SHIPPING_PROFILES', 'ETSY_RETURN_POLICIES', 'ETSY_PROCESSING_LIST', 'ETSY_TAXONOMY', 'ETSY_LISTING', 'ETSY_ORDERS', 'ETSY_SCOPES'];
const READERS = ['jarvis', 'ara', 'selene', 'scribe', 'atlas'];
const NAMES = new Set([...Object.keys(BUILDERS), ...READ_NAMES]);

async function tag(name, arg, { persona = 'ara' } = {}) {
  if (READ_NAMES.includes(name)) {
    if (!READERS.includes(persona)) return `${name}: not yours — ask A.R.A. or J.A.R.V.I.S.`;
    if (!(await etsy().connected())) return `${name}: Etsy is not connected yet — [ETSY_CONNECT].`;
    return read(name, arg);
  }
  try { return await propose(name, arg, persona); }
  catch (e) { return { text: `${name}: ${etsy().scrub(e.message)}` }; }
}

const ETSY_EDIT_TOOLS = ` EVERYTHING ELSE ON ETSY (full Open API v3 write coverage; every change is ONE Confirm card he taps, nothing changes before; fields as name=value separated by ;):
 - READ: [ETSY_SHOP] (title, announcement, messages, policies, holiday prefs) · [ETSY_SECTIONS] · [ETSY_SHIPPING_PROFILES] / [..: id] (destinations, upgrades) · [ETSY_RETURN_POLICIES] · [ETSY_PROCESSING_LIST] · [ETSY_TAXONOMY: search words] (category ids) / [ETSY_TAXONOMY: id] (its properties) · [ETSY_LISTING: id] (everything: inventory, photos, personalization) · [ETSY_ORDERS: open | receipt id] · [ETSY_SCOPES] (what his sign-in allows).
 - SHOP (J.A.R.V.I.S., A.R.A.): [ETSY_SHOP_EDIT: title=; announcement=; sale_message=; digital_sale_message=; policy_additional=] · [ETSY_SECTION: create | title] / [update | id | title] / [delete | id] · [ETSY_HOLIDAY: holiday id | is_working=true].
 - A failed step's receipt quotes the title that was sent. When he asks what title was used or what was too long, quote it from that receipt (or read the draft with [ETSY_LISTING: id]); never say you don't have it, and never pick a stand-in title.
 - A title over 140 characters: the receipt quotes the title you sent and how far over it is. Shorten that same text yourself (never swap in a title you made up; for an existing draft read it first with [ETSY_LISTING: id]) and run the tag again in the same reply. Say "retrying" only if the tag is in that reply.
 - NEVER ask him for an Etsy id: the create tag looks up shipping_profile_id, return_policy_id, readiness_state_id (made-to-order when_made) and a taxonomy_id given as words (taxonomy_id=phone case) itself, so leave them out or give words. Run the tag, read the receipt, fix what it names and run it again; never say you're running it without the tag.
 - LISTINGS: [ETSY_LISTING_CREATE: title=; description=; price=; quantity=; who_made=i_did; when_made=made_to_order; taxonomy_id=; shipping_profile_id=; return_policy_id=; tags=a,b; materials=; styles=; shop_section_id=; type=physical|download; is_supply=false; is_customizable=; processing_min=; processing_max=; readiness_state_id=; item_weight=; …; images=url or drive link, …; video=; file=] makes a DRAFT with its photos attached; [ETSY_LISTING_EDIT: id | any field=value; price=; quantity=; sku= (these three go through the inventory)]; [ETSY_LISTING_STATE: id | active|inactive|renew|delete] (J.A.R.V.I.S., A.R.A. only; active puts it LIVE); [ETSY_INVENTORY: id | set price=; quantity= | variant sku=ABC; price=; quantity=; enabled=false | {products JSON}]; [ETSY_IMAGE: id | add | url or drive link | alt=; rank=] / [delete | image id] / [reorder | id,id,…] / [alt | image id | text]; [ETSY_VIDEO: id | add | source | name] / [delete | video id]; [ETSY_FILE: id | add | source | name | rank] / [delete | file id]; [ETSY_PERSONALIZATION: id | off | {questions JSON}]; [ETSY_TRANSLATE: id | de | title=; description=; tags=].
 - SHIPPING / RETURNS (J.A.R.V.I.S., A.R.A.): [ETSY_SHIPPING: create | fields] · update | id | fields · delete | id · dest_add | id | fields · dest_update | id | dest id | fields · dest_delete | id | dest id · upgrade_add / upgrade_update / upgrade_delete likewise; [ETSY_RETURN: create | accepts_returns=true; accepts_exchanges=false; return_deadline=30] · update | id | fields · delete | id · consolidate | from | into; [ETSY_PROCESSING: create | readiness_state=made_to_order; min_processing_time=1; max_processing_time=3; processing_time_unit=days]. Assign a policy or profile with [ETSY_LISTING_EDIT: id | return_policy_id=…; shipping_profile_id=…].
 - ORDERS (J.A.R.V.I.S., A.R.A.): [ETSY_SHIP_ORDER: receipt id | carrier | tracking number | note to buyer] marks it shipped (Etsy emails the buyer); [ETSY_RECEIPT_EDIT: receipt id | was_shipped=true]. [ETSY_API: METHOD /shops/{shop}/… | body] (J.A.R.V.I.S.) is the raw escape hatch for any other write.
 - Etsy's API cannot do these (tell him honestly, don't pretend): vacation mode, shop banner/logo/name, featured listings, listing styles after creation, refunds. He changes those in Shop Manager.
 - A new permission (shop, shipping, returns, delete, orders) needs one fresh sign-in; if a tag says so, the link has already gone to him.`;

module.exports = { resolveCreateArg, tag, propose, run, read, NAMES, BUILDERS, READ_NAMES, ETSY_EDIT_TOOLS, parseKV, pickFields, inventoryForPut, driveId, safeUrl,
  SHOP_FIELDS, CREATE_FIELDS, EDIT_FIELDS };
