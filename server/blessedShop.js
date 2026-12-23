// Blessed Visionary's shop on its own website (owner, 2026-12-19, through J.A.R.V.I.S.: "wire the
// Printify print-on-demand integration into this Blessed Visionary build… use that same Printify
// account… Seven shirts are going on the site").
//
// PRODUCTS: read live from his Printify account (the same token as everything else, server/printify.js),
// so a shirt created or changed in Printify shows on the site within CACHE_MS with no code change.
// The shirts in server/site-blessed/shirts.json show, each made of the Printify products whose title names it (or its
// listed ids), plus every other live product titled for the brand (isBlessed), sorted by kindOf; nothing zodiac, no
// "Copy of…", nothing hidden or on the draft list. app_settings.blessed_shop = 'off' hides the whole shop. Costs never leave the server: only Printify's retail price.
//
// PRODUCT PAGES (job #521, owner 2026-12-22: "when you click a shirt it should open up a page for just that shirt"): each item also
// carries `photos` (every Printify picture of it, with the color it shows) and `details` (each Printify product's full description).
//
// CHECKOUT (job #521, owner 2026-12-22: "They order from my site, it goes to Printify, and then they ship it out. This needs to be a
// working site"): cart -> name, address, email and shipping cost on our own page -> Stripe's own payment page -> the order in Printify,
// straight to production. ONE switch: a LIVE Stripe secret key (STRIPE_SECRET_KEY, or app_settings.stripe_secret_key saved with
// [BLESSED_SHOP: stripe | sk_live_…]; STRIPE_PUBLISHABLE_KEY / stripe_publishable_key has a slot, Stripe's hosted page doesn't use it). Without it (or with a test key) the payment step says "Checkout opening soon", and nothing is
// charged, saved or ordered. Prices, names and shipping always come from Printify through this server, never from the browser.
// PAID means Stripe says so when asked (confirm: the session is read back from Stripe every time; the webhook and the thank-you page only
// say when to ask, and resume() asks by itself every 5 minutes, so a lost webhook loses nothing). Then the order is created in Printify
// with our own order number (Printify refuses the same number twice with a 409, so a retry can never print twice), sent to production,
// and its Printify number is written on the Stripe payment. What fails is tried again by itself and he is told once.
const crypto = require('crypto');

const CACHE_MS = 10 * 60e3;
const STRIPE = 'https://api.stripe.com/v1';
const PAGE = 50;
const MAX_PAGES = 20;
const MAX_QTY = 10;
const MAX_LINES = 20;
const MAX_PHOTOS = 60;
const MAX_OPEN = 500, OPEN_MIN = 31; // payment pages open at once, and for how long (Stripe's least is 30 minutes)
// The Printify shop his shirts already live in (Etsy channel). Job #494, J.A.R.V.I.S. 2026-12-19: pull from
// shop 27648841, never a new shop, never new products.
const DEFAULT_SHOP = '27648841';

let httpFetch = (...a) => fetch(...a);
const _setFetch = (f) => { httpFetch = f; };
const pf = () => require('./printify');
const store = () => require('./syncStore');

// ---- which products ---------------------------------------------------------------------------
const stripHtml = (s) => String(s || '').replace(/<\s*(br|\/p|\/li)\s*\/?>/gi, '\n').replace(/<[^>]*>/g, '')
  .replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/&#39;|&apos;/g, "'").replace(/&lt;/g, '<').replace(/&gt;/g, '>')
  .replace(/[ \t]+/g, ' ').replace(/\n{3,}/g, '\n\n').trim();
// A product's whole description as plain lines ("• " in front of a list item), for its own page. Tags and hidden code never pass.
const ENT = { nbsp: ' ', amp: '&', quot: '"', apos: "'", lt: '<', gt: '>', rsquo: '’', lsquo: '‘', rdquo: '”', ldquo: '“', ndash: '–', mdash: '—', hellip: '…', bull: '•', trade: '™', reg: '®', copy: '©', deg: '°', times: '×', frac12: '½', eacute: 'é' };
function fullText(html) {
  const h = String(html || ''), tagged = /<[a-z]/i.test(h);
  return h.replace(/<(style|script)\b[\s\S]*?(<\/\1\s*>|$)/gi, '').replace(/<!--[\s\S]*?-->/g, '').replace(/\r/g, '').replace(/\s*\n\s*/g, (m) => (tagged ? ' ' : m))
    .replace(/<\s*li\b[^>]*>/gi, '\n• ').replace(/<\s*\/(td|th)\s*>/gi, ' · ')
    .replace(/<\s*(\/?(p|div|h[1-6]|ul|ol|table|blockquote|section))\b[^>]*>/gi, '\n\n').replace(/<\s*(br|\/li|\/tr)\b[^>]*>/gi, '\n').replace(/<\/?[a-z][^>]*>/gi, '')
    .replace(/&(#x[0-9a-f]{1,6}|#\d{1,7}|[a-z]+\d*);/gi, (m, e) => {
      if (e[0] !== '#') return ENT[e.toLowerCase()] || m;
      const n = /^#x/i.test(e) ? parseInt(e.slice(2), 16) : Number(e.slice(1)); return n > 31 && n < 0x10ffff ? String.fromCodePoint(n) : ' ';
    })
    .replace(/[ \t\u00a0]+/g, ' ').replace(/( ·)+ *(?=\n|$)/g, '').replace(/ *\n */g, '\n').replace(/•\s*\n+/g, '• ').replace(/\n•\s*(?=\n|$)/g, '').replace(/\n{3,}/g, '\n\n').replace(/\n\n(?=•)/g, '\n').trim().slice(0, 20000);
}
// His brand's products: titled "Blessed Visionary …", or "Mark 11:24 …" (his own verse line, how his phone case is named).
// The Noir Zodiac phone cases in the same shop never are.
function isBlessed(p) {
  const t = String(p && p.title || '').trim();
  if (!/^(blessed\s+visionary|mark\s+11:24)\b/i.test(t)) return false;
  if (/zodiac|noir/i.test(t)) return false;
  if (p.visible === false || p.is_deleted) return false;
  return true;
}
// What a product is: shirt | hoodie | case | accessory (job #520, owner 2026-12-22: no "coming soon" typed into the page;
// every kind on the site is there because Printify has it live). A title that ends in a product word decides, then Printify's own tags, then a
// clothing size (S / M / L…) = shirt, anything else = accessory.
const KIND_WORDS = [
  ['accessory', /\b(blankets?|joggers?|sweat ?pants?|pants|shorts|leggings?|bottoms|jackets?|robes?|vests?|dress(?:es)?|skirts?|pajamas?|onesies?|swim\w*|candles?|necklaces?|bracelets?|earrings?|rings?|jewelry|towels?|slippers?|shoes|sneakers|(?:pencil|airpods?|laptop|glasses|cosmetic) ?cases?)\b/i],
  ['hoodie', /\b(hoodies?|hooded|sweat ?shirts?|crew ?necks?|pullovers?|zip[- ]?ups?)\b/i],
  ['shirt', /\b(t-?shirts?|tees?|shirts?|long ?sleeves?|tank ?tops?)\b/i],
  ['case', /(?<!(?:pillow|pencil|airpods?|laptop|glasses|cosmetic)[ -]?)\bcases?\b/i],
  ['accessory', /\b(mugs?|cups?|tumblers?|bottles?|hats?|caps?|beanies?|totes?|bags?|backpacks?|stickers?|magnets?|journals?|notebooks?|posters?|canvas|pillows?|blankets?|socks|keychains?|mouse ?pads?|accessor(?:y|ies))\b/i],
];
function kindOf(p) {
  const title = String((p && p.title) || '').replace(/[\s,|(–—-]*\b[a-z]+[ -]heads?(\s+(back\s+)?print)?\)?\s*$/i, '').replace(/[\s,|(–—-]*\b(white|black|gr[ae]y|pink|green|red|blue|navy|cream|tan|brown)\)?\s*$/i, '').trim();
  // The LAST product word is what it is ("Hoodie Season Tee" is a tee, "Hooded Blanket" a blanket). One in the middle can be
  // part of the design ("In Case You Forgot", "My Cup Runneth Over"), so there Printify's own tags are asked first.
  let last = null;
  for (const [k, re] of KIND_WORDS) for (const m of title.matchAll(new RegExp(re.source, 'gi'))) { const end = m.index + m[0].length; if (!last || end > last.end) last = { k, end }; }
  if (last && last.end === title.length) return last.k;
  const tags = (Array.isArray(p && p.tags) ? p.tags : []).map(String).filter((t) => !/^\s*crew ?necks?\s*$/i.test(t)); // Printify tags its plain tee "Crew neck"; a sweatshirt is tagged as one too
  for (const [k, re] of KIND_WORDS) if (tags.some((t) => re.test(t))) return k;
  if (last) return last.k;
  const sizes = (Array.isArray(p && p.options) ? p.options : []).filter((o) => /size/i.test(String(o.type || o.name || ''))).flatMap((o) => o.values || []);
  return sizes.some((v) => /^(x{0,3}s|s|m|l|x{1,3}l|[2-6]xl|small|medium|large)$/i.test(String(v.title || '').trim())) ? 'shirt' : 'accessory';
}
const httpsImg = (u) => /^https:\/\/images(-api)?\.printify\.com\//i.test(String(u || ''));
// Printify's mockups come with a camera label: fronts first, the size chart last.
function rankImg(src) {
  const l = (String(src).match(/camera_label=([^&]+)/) || [])[1] || '';
  if (/^front/.test(l)) return 0;
  if (/^back/.test(l)) return 1;
  if (/folded|lifestyle|person|model/.test(l)) return 2;
  if (/size-chart/.test(l)) return 9;
  return 5;
}

// Sizes stop at XL (owner, 2026-12-20: "only offer sizes up through XL"): 2XL, XXL, 3XL, 4XL, 5XL and every
// bigger size (and its tall cut) is taken off every shirt, read from Printify's own size names, so a shirt added later
// gets the same. A product with no size (a phone case) and sizes up to XL (XS, S, M, L, XL, XL Tall) are untouched.
const sizeKey = (s) => String(s || '').toLowerCase().replace(/[\s._-]+/g, '');
// Past XL anywhere in the name: 2XL / 2X / 2-XL / 2XLarge / 10XL, XXL / XX-Large, extra extra / double extra / triple X large, and
// a range or list that reaches there ("XL/2XL", "M to 2XL", "Women's 2XL"). Not: 2XS, "2X-Small", or a picture's 11x14.
const PAST_XL = [
  /(?:^|[^a-z0-9])(?:[2-9]|[1-9]\d+) ?x(?! ?(?:s|\d))/,
  /(?:^|[^a-z0-9])x{2,}(?: ?l|$|[^a-z0-9](?!s))/,
  /(?:^|[^a-z])(?:extra|double|triple|quadruple) ?(?:x|extra)(?! ?s)/,
];
function sizeAllowed(size) {
  const s = String(size || '').toLowerCase().replace(/[\s._‐-―-]+/g, ' ').trim();
  return !PAST_XL.some((re) => re.test(s));
}
const SIZE_ORDER = ['xxs', '2xs', 'xs', 's', 'm', 'l', 'xl'];
const sizeRank = (s) => {
  const k = sizeKey(s).replace(/tall$|t$/, '');
  const named = { small: 's', medium: 'm', large: 'l', xlarge: 'xl', extralarge: 'xl', xsmall: 'xs', extrasmall: 'xs' };
  const i = SIZE_ORDER.indexOf(named[k] || k);
  return i < 0 ? 99 : i;
};
// XS, S, M, L, XL in that order (Printify lists them as the variants come: "M, S, L, XL"); unknown names keep their place after.
function sortSizes(list) {
  return list.map((s, i) => ({ s, i, r: sizeRank(s) })).sort((a, b) => (a.r - b.r) || (a.i - b.i)).map((x) => x.s);
}

// Printify product → what the page may see. No cost, no blueprint or provider ids.
function shape(p) {
  const opts = Array.isArray(p.options) ? p.options : [];
  const valueName = new Map();
  const optOf = new Map();
  for (const o of opts) for (const v of (o.values || [])) { valueName.set(v.id, v.title); optOf.set(v.id, String(o.type || o.name || '').toLowerCase()); }
  const variants = (Array.isArray(p.variants) ? p.variants : [])
    .filter((v) => v && v.is_enabled !== false && v.is_available !== false && Number(v.price) > 0)
    .map((v) => {
      const o = { id: Number(v.id), price: Math.round(Number(v.price)), title: String(v.title || '') };
      for (const id of (v.options || [])) {
        const kind = optOf.get(id) || '';
        if (/color|colour/.test(kind)) o.color = valueName.get(id);
        else if (/size/.test(kind)) o.size = valueName.get(id);
      }
      return o;
    })
    .filter((v) => sizeAllowed(v.size));
  if (!variants.length) return null;
  // Anything else a buyer has to choose (a phone case's Glossy / Matte) is part of the size picker, so every version can be
  // picked, is named in the order and has its own price. An option with one value isn't a choice and isn't shown.
  const extra = (raw) => (raw.options || []).filter((id) => valueName.has(id) && !/color|colour|size/.test(optOf.get(id) || ''));
  const raws = new Map((p.variants || []).map((v) => [Number(v && v.id), v]));
  const choices = new Map();
  for (const v of variants) for (const id of extra(raws.get(v.id))) { const t = optOf.get(id); if (!choices.has(t)) choices.set(t, new Set()); choices.get(t).add(id); }
  for (const v of variants) {
    const more = extra(raws.get(v.id)).filter((id) => choices.get(optOf.get(id)).size > 1).map((id) => valueName.get(id));
    if (more.length) v.size = [v.size, ...more].filter(Boolean).join(' · ');
  }
  const enabled = new Set(variants.map((v) => v.id));
  const imgs = (Array.isArray(p.images) ? p.images : [])
    .filter((i) => i && httpsImg(i.src) && (!Array.isArray(i.variant_ids) || !i.variant_ids.length || i.variant_ids.some((id) => enabled.has(Number(id)))))
    .map((i) => ({ src: String(i.src), def: !!i.is_default, rank: rankImg(i.src) }))
    .sort((a, b) => (b.def - a.def) || (a.rank - b.rank));
  const images = [...new Set(imgs.filter((i) => i.rank < 9).map((i) => i.src))].slice(0, 4);
  // Each variant's own photo (owner, 2026-12-20: "I need all the shirts on there"): the card showed one mockup whatever
  // color was picked, so a white or black colorway was never seen on a phone. Printify tags each mockup with the
  // variant ids it shows; a variant gets its own front mockup (back, then any other non-size-chart one if no front).
  const ownImg = new Map();
  const ownBack = new Map(); // its back mockup: what tells a back-print colorway apart
  // The mockup's address names the variant drawn in it, so that is the color in the picture, whatever else it is tagged with: picking
  // a color shows only that color (owner, 2026-12-22).
  const colorOf = (id) => ((raws.get(id) || {}).options || []).filter((o) => /color|colour/.test(optOf.get(o) || '')).map((o) => valueName.get(o))[0];
  const drawnIn = (src) => { const n = Number((String(src).match(/\/mockup\/[^/?#]+\/(\d+)\//) || [])[1]); return raws.has(n) ? colorOf(n) : undefined; };
  const colorById = new Map(variants.map((v) => [v.id, v.color]));
  for (const i of (Array.isArray(p.images) ? p.images : [])) {
    if (!i || !httpsImg(i.src) || !Array.isArray(i.variant_ids)) continue;
    const r = rankImg(i.src);
    if (r >= 9) continue;
    const drawn = drawnIn(i.src);
    if (!drawn && new Set(i.variant_ids.map((id) => colorOf(Number(id))).filter(Boolean)).size > 1) continue; // both colors in one picture: neither's own
    for (const id of i.variant_ids) {
      const n = Number(id);
      if (!enabled.has(n) || (drawn && colorById.get(n) && drawn !== colorById.get(n))) continue;
      const cur = ownImg.get(n);
      if (!cur || r < cur.r || (r === cur.r && i.is_default && !cur.def)) ownImg.set(n, { src: String(i.src), r, def: !!i.is_default });
      if (r === 1 && !ownBack.has(n)) ownBack.set(n, String(i.src));
    }
  }
  for (const v of variants) { const o = ownImg.get(v.id); if (o) v.image = o.src; if (ownBack.has(v.id)) v.imageBack = ownBack.get(v.id); }
  // Every picture Printify has of it, for its own page: the color it shows (when it shows just one), the size chart marked and last.
  const allColors = new Set([...raws.keys()].map(colorOf).filter(Boolean));
  const seenPic = new Set();
  const photos = (Array.isArray(p.images) ? p.images : []).filter((i) => i && httpsImg(i.src) && !seenPic.has(String(i.src)) && seenPic.add(String(i.src))).map((i) => {
    const tagged = Array.isArray(i.variant_ids) ? i.variant_ids.map(Number) : [];
    const named = Number((String(i.src).match(/\/mockup\/[^/?#]+\/(\d+)\//) || [])[1]);
    const ids = tagged.length ? tagged : (raws.has(named) ? [named] : []);
    if (ids.length && !ids.some((id) => enabled.has(id))) return null; // only shows something not for sale
    const rank = rankImg(i.src), drawn = drawnIn(i.src) || (allColors.size === 1 ? [...allColors][0] : undefined);
    if (drawn && rank < 9 && !variants.some((v) => v.color === drawn)) return null; // a color that isn't for sale
    const cols = drawn ? [drawn] : [...new Set(ids.map((id) => colorOf(id)).filter(Boolean))]; // two colors in one picture = neither's
    return { rank, def: !!i.is_default, o: { src: String(i.src), ...(cols.length === 1 ? { color: cols[0] } : {}), ...(rank >= 9 ? { chart: true } : {}) } };
  }).filter(Boolean).sort((x, y) => (x.rank >= 9) - (y.rank >= 9) || (y.def - x.def) || (x.rank - y.rank)).map((x) => x.o).slice(0, MAX_PHOTOS);
  const prices = variants.map((v) => v.price);
  const colors = [...new Set(variants.map((v) => v.color).filter(Boolean))];
  const sizes = sortSizes([...new Set(variants.map((v) => v.size).filter(Boolean))]);
  const handle = p.external && String(p.external.handle || '');
  return {
    id: String(p.id), title: String(p.title).trim(), description: stripHtml(p.description).slice(0, 1200),
    details: fullText(p.description), photos,
    images, price: Math.min(...prices), priceMax: Math.max(...prices), colors, sizes, variants,
    etsy: /^https:\/\/(www\.)?etsy\.com\/listing\/\d+/i.test(handle) ? handle : '',
  };
}

// ---- the catalog: his named shirts, S.C.R.I.B.E.'s copy ------------------------------------------
// server/site-blessed/shirts.json holds the shirts (titles exactly as he named them, which Printify
// products belong to each). The words are read live from the Drive note NOTE_TITLE (S.C.R.I.B.E.'s,
// "read it live", owner 2026-12-19), section by section; when the note can't be read the copy saved in
// shirts.json is used, and when neither has one the shirt shows no description (never made-up words).
const NOTE_TITLE = 'Blessed Visionary — Shirt Descriptions';
const path = require('path');
const fs = require('fs');
const CATALOG = path.join(__dirname, 'site-blessed', 'shirts.json');
function catalog() {
  try {
    const c = JSON.parse(fs.readFileSync(CATALOG, 'utf8'));
    return (Array.isArray(c.shirts) ? c.shirts : []).filter((x) => x && x.key && x.title);
  } catch (e) { console.error('blessed shop failed: shirts.json:', e.message); return []; }
}
const norm = (t) => String(t || '').toLowerCase().replace(/[‐-―]/g, '-').replace(/\s+/g, ' ');
const hasAll = (text, words) => Array.isArray(words) && words.length > 0 && words.every((w) => norm(text).includes(norm(w)));

// The note: "1) BLESSED VISIONARY DOVES FLY — White, Black" then the paragraph(s), up to the next
// numbered heading or a "Colorway count" / "Written by" line. Returns [{ head, text }].
function parseNote(text) {
  const out = [];
  let cur = null;
  for (const line of String(text || '').replace(/\r/g, '').split('\n')) {
    const h = line.match(/^\s*(\d{1,2})[).]\s+(.+)$/);
    if (h && /blessed\s+visionary/i.test(h[2])) { cur = { head: h[2].trim(), lines: [] }; out.push(cur); continue; }
    if (/^\s*(colorway count|written by)\b/i.test(line)) { cur = null; continue; }
    if (cur) cur.lines.push(line);
  }
  return out.map((x) => ({ head: x.head, text: x.lines.join('\n').trim().replace(/\n{3,}/g, '\n\n') })).filter((x) => x.text);
}
async function noteCopy() {
  try {
    const t = await require('./google').readDriveNote(NOTE_TITLE, { cap: 50000 });
    if (!t) return null;
    if (/\[brief truncated at/.test(t)) throw new Error('the note was cut short');
    return parseNote(t);
  } catch (e) { console.error('blessed shop failed: reading the description note:', e.message); return null; }
}
// Which note section is this shirt's: its heading holds every match word. Two shirts claiming one
// section, or one shirt two sections, = nothing attached for those (wrong copy is worse than none).
function attach(shirts, sections) {
  const map = new Map();
  if (!Array.isArray(sections)) return map;
  for (const sh of shirts) {
    const hits = sections.filter((s) => hasAll(s.head, sh.match));
    if (hits.length === 1 && shirts.filter((o) => hasAll(hits[0].head, o.match)).length === 1) map.set(sh.key, hits[0].text);
  }
  return map;
}

// The title is this shirt's name and nothing more (colors, "tee", "cotton", the Basic Tee's "head" aside): "Mark 11:24 Mountain Tee",
// "… Long Sleeve" or "Basic Tank" is another design or cut with its own card. Folded in, it would hide behind the tee of its color.
function sameDesign(title, match) {
  let left = ` ${designKey(title)} `;
  for (const w of match) left = left.replace(norm(w).trim(), ' ');
  return !left.replace(/\b(heads?|with|an?|the)\b/g, ' ').trim();
}
const colorRe = (c) => new RegExp(`\\b${String(c).replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/gr[ae]y/i, 'gr[ae]y')}\\b`, 'i');
// "Black Tee Gray Head": the color right in front of "head" is the head's, whatever color the shirt is.
const TWO_HEADS = /\b(pink|green|gr[ae]y)\s*(?:heads?)?\s*[&/,+-]?\s*(?!\1)(pink|green|gr[ae]y)\s+heads?\b/i; // "Green & Gray Heads": which one isn't said
const headColor = (t) => { if (TWO_HEADS.test(String(t || ''))) return 'two'; const m = String(t || '').match(/\b(white|black|gr[ae]y|pink|green|red|blue|navy|cream|tan|brown|gold|purple|orange|yellow)\s+heads?\b/i); return m ? m[1].toLowerCase().replace('grey', 'gray') : ''; };
// The product with only some of its colors for sale.
function onlyColors(p, colors) {
  const off = new Set(shape(p).variants.filter((v) => !colors.includes(v.color)).map((v) => v.id));
  return { ...p, variants: p.variants.map((v) => (v && off.has(Number(v.id)) ? { ...v, is_enabled: false } : v)) };
}
// The looks a product brings to a card: one per color, with its back print.
const looksOf = (p, back = '') => { const s = shape(p); return !s ? [] : (s.colors.length ? s.colors : ['']).map((c) => `${String(c).toLowerCase()}|${back}`); };
// Printify products belonging to a shirt: its exact ids if listed, else titles holding every match word.
// Listed ids (with the back print each carries) plus any product whose title names the shirt, so a new
// colorway made in Printify later joins by itself. Returns [{ p, back }].
function productsFor(sh, all) {
  const out = new Map();
  const live = (p) => p && p.visible !== false && !p.is_deleted;
  for (const e of (Array.isArray(sh.printify) ? sh.printify : [])) {
    const id = String(e && typeof e === 'object' ? e.id : e);
    const p = all.find((x) => String(x.id) === id);
    if (live(p)) out.set(id, { p, back: e && typeof e === 'object' && e.back ? String(e.back) : '' });
  }
  // Two products of the same color (and back print) can't share a card: the picker could only ever reach the first. The one with
  // the plainest name is the shirt; the other gets its own card (unlisted). A listed id is his word and always joins.
  const taken = new Set([...out.values()].flatMap(({ p, back }) => looksOf(p, back)));
  for (const p of [...all].sort((x, y) => String(x.title || '').length - String(y.title || '').length)) {
    // Same kind only: a "Mark 11:24 Mountain Case" or a Doves Fly hoodie is its own card, never a color of the shirt.
    if (out.has(String(p.id)) || !isBlessed(p) || kindOf(p) !== (sh.kind || 'shirt')) continue;
    const backs = Array.isArray(sh.backPrint) ? sh.backPrint : [];
    const worn = backs.length ? ((shape(p) || {}).colors || []) : []; // "Basic Gray Tee" on a gray shirt names the shirt, not its print
    const head = headColor(p.title);
    const back = backs.find((c) => (head ? colorRe(c).test(head) : colorRe(c).test(p.title) && !worn.some((w) => colorRe(c).test(w)))) || '';
    // By name; or "Blessed Visionary Black Tee Gray Head", the way his Basic Tees are titled, where the head says which shirt it is.
    const named = hasAll(p.title, sh.match) && sameDesign(p.title, sh.match), byHead = back && /\bheads?\b/i.test(p.title) && sameDesign(p.title, []);
    if (!named && !byHead) continue;
    // Next to shirts sold by their back print, one whose title doesn't say its own (or names one he hasn't) gets its own card with its own
    // photos: never sold here as one of the others, or as a plain one.
    if (backs.length && !back && (/\b(heads?|prints?)\b/i.test(p.title) || [...out.values()].some((x) => x.back))) continue;
    const looks = looksOf(p, back), fresh = looks.filter((l) => !taken.has(l));
    // One product with White and Black both on, when Black with that print is here already: it brings the White (job #523).
    if (fresh.length < looks.length && !(back && fresh.length)) continue;
    fresh.forEach((l) => taken.add(l));
    out.set(String(p.id), { p: fresh.length < looks.length ? onlyColors(p, shape(p).colors.filter((c) => fresh.includes(`${c.toLowerCase()}|${back}`))) : p, back });
  }
  return [...out.values()];
}
// A variant with no photo of its own (Printify gave the mockup no variant ids) takes one from the card's pictures:
// a mockup address is /mockup/<product>/<variant id>/…, so it shows that variant's color; every variant of the same
// product and color gets it. Fronts first. Never a picture from another product. Returns the same item.
function fillVariantImages(item) {
  const vs = (item && Array.isArray(item.variants)) ? item.variants : [];
  const pics = (Array.isArray(item && item.images) ? item.images : []).filter(httpsImg)
    .map((src) => ({ src, r: rankImg(src), m: String(src).match(/\/mockup\/([^/?#]+)\/(\d+)\//) }))
    .filter((x) => x.m && x.r < 9).sort((a, b) => a.r - b.r);
  for (const v of vs) {
    if (v.image) continue;
    const order = v.back ? [...pics].sort((a, b) => (a.r === 1 ? -1 : 0) - (b.r === 1 ? -1 : 0)) : pics;
    const hit = order.find((x) => {
      if (x.m[1] !== String(v.product || '')) return false;
      const shown = vs.find((o) => String(o.product) === x.m[1] && Number(o.id) === Number(x.m[2]));
      return shown && shown.color === v.color;
    });
    if (hit) v.image = hit.src;
  }
  return item;
}

// Several Printify products (a white one, a black one) make one shirt card; each variant remembers its product.
function merge(sh, prods, copy) {
  const parts = prods.map(({ p, back }) => ({ p, back, s: shape(p) })).filter((x) => x.s);
  if (!parts.length) return null;
  const variants = [];
  // A back-print colorway (Basic Tee: same front, a different head on the back) shows its back mockup.
  for (const { p, s, back } of parts) for (const v of s.variants) {
    const { imageBack, ...rest } = v;
    variants.push({ ...rest, product: String(p.id), ...(back ? { back } : {}), ...(back && imageBack ? { image: imageBack } : {}) });
  }
  const prices = variants.map((v) => v.price);
  return fillVariantImages({
    id: String(sh.key), title: String(sh.title), kind: sh.kind || 'shirt', description: copy || '',
    images: [...new Set(parts.flatMap((x) => x.s.images))].slice(0, 24),
    price: Math.min(...prices), priceMax: Math.max(...prices),
    colors: [...new Set(variants.map((v) => v.color).filter(Boolean))], backs: [...new Set(variants.map((v) => v.back).filter(Boolean))], sizes: sortSizes([...new Set(variants.map((v) => v.size).filter(Boolean))]),
    photos: parts.flatMap(({ p, s, back }) => s.photos.map((x) => ({ ...x, product: String(p.id), ...(back ? { back } : {}) }))).sort((a, b) => !!a.chart - !!b.chart),
    details: Object.fromEntries(parts.filter((x) => x.s.details).map((x) => [String(x.p.id), x.s.details])),
    variants, etsy: (parts.find((x) => x.s.etsy) || { s: {} }).s.etsy || '',
  });
}

// Every live Blessed Visionary product in Printify shows, listed in shirts.json or not (owner, 2026-12-19: "there are seven
// shirts… They are all on Printify. I don't know why you don't have all of them on the site"; "He has the Printify connected.
// He should be able to see which one is missing and fix it"). The site showed only the 4 shirts written into shirts.json,
// so a shirt made in Printify but not in that file never appeared. Now the products no listed shirt claims are grouped by
// design (their title without color / tee words) and each group is its own card, with Printify's own title and description.
const COLOR_WORDS = /\b(white|black|gr[ae]y|pink|green|red|blue|navy|cream|tan|brown|heather|tee|t-?shirt|shirt|unisex|heavy|cotton|version|edition|back|front|print)\b/gi;
const designKey = (t) => String(t || '').toLowerCase().replace(/^blessed\s+visionary\b/i, '').replace(COLOR_WORDS, ' ').replace(/[^a-z0-9:]+/g, ' ').trim();
const COLOR = '(?:matte\\s+)?(?:white|black|gr[ae]y|pink|green|red|blue|navy|cream|tan|brown)';
// A card's title without the color (the card lists its colors itself): a color at the end, or right before the product word.
const cleanTitle = (t) => String(t || '').replace(new RegExp(`[\\s,|(–—-]+${COLOR}(?:\\s+tee)?\\)?\\s*$`, 'i'), '')
  .replace(new RegExp(`\\s+${COLOR}(\\s+(?:[\\w-]+\\s+)?[\\w-]+)$`, 'i'), (m, w) => (KIND_WORDS.some(([, re]) => { const x = w.trim().match(re); return x && x[0].length === w.trim().length; }) || /^\s+phone\s+case$/i.test(w) ? w : m)).trim();
function unlisted(shirts, all) {
  const used = new Set();
  for (const sh of shirts) for (const { p } of productsFor(sh, all)) used.add(String(p.id));
  const groups = new Map();
  for (const p of all) {
    if (used.has(String(p.id)) || !isBlessed(p)) continue;
    const kind = kindOf(p);
    const k = designKey(p.title).replace(/\bheads?\b/, (w) => `${headColor(p.title)} ${w}`.trim()) || (kind === 'shirt' ? '' : kind); // "Blessed Visionary Black Hoodie" can only be the hoodie
    if (!k) continue; // the title names no design ("Blessed Visionary Black Tee"): never guessed, listed for him in notShown
    let g = `${kind}|${k}`;
    const looks = looksOf(p); // same design name AND same color as one already on that card: its own card, so both can be bought
    if (groups.has(g) && groups.get(g).some((q) => { const have = looksOf(q); return looks.some((l) => have.includes(l)); })) g += ` ${p.id}`;
    if (!groups.has(g)) groups.set(g, []);
    groups.get(g).push(p);
  }
  const keyOf = (g) => { const [kind, k] = [g.slice(0, g.indexOf('|')), g.slice(g.indexOf('|') + 1)]; return (kind === 'shirt' ? k : `${kind} ${k}`).replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, ''); };
  return [...groups.entries()].map(([g, ps]) => ({
    sh: { key: `auto-${keyOf(g) || ps[0].id}`, title: cleanTitle(ps[0].title), kind: g.slice(0, g.indexOf('|')) },
    prods: ps.map((p) => ({ p, back: '' })),
    copy: stripHtml(ps[0].description).slice(0, 1200),
  }));
}
// Live products in the shop that the site doesn't show because their title doesn't name a Blessed Visionary design (like "Copy of Unisex
// Heavy Cotton Tee", which was Doves Fly Black). Listed for J.A.R.V.I.S. so he can check them and add them by id.
function notShown(shirts, all) {
  const used = new Set();
  for (const sh of shirts) for (const { p } of productsFor(sh, all)) used.add(String(p.id));
  return all.filter((p) => p && p.visible !== false && !p.is_deleted && !used.has(String(p.id)) && !/zodiac|noir/i.test(String(p.title || ''))
    && (!isBlessed(p) || (!designKey(p.title) && kindOf(p) === 'shirt')));
}

let cache = { at: 0, items: null, shop: null };
let lastDrafts = [];
async function pickShop() {
  const saved = String(await store().getSetting('blessed_printify_shop', '') || '').trim();
  const shops = await pf().api('GET', '/shops.json');
  const list = Array.isArray(shops) ? shops : [];
  if (!list.length) throw new Error('no Printify shop on the account');
  if (saved) {
    const hit = list.find((s) => String(s.id) === saved);
    if (!hit) throw new Error(`the saved Blessed Visionary shop (${saved}) isn't on the Printify account any more`);
    return hit;
  }
  // No choice saved: the shop his Blessed Visionary products are in (DEFAULT_SHOP, his order 2026-12-19:
  // "they're on Printify… don't recreate them"), else one named Blessed Visionary, else his Etsy-connected one.
  return list.find((s) => String(s.id) === DEFAULT_SHOP) || list.find((s) => /blessed/i.test(String(s.title || ''))) || list.find((s) => /etsy/i.test(String(s.sales_channel || ''))) || list[0];
}
async function fetchAll(shopId) {
  const out = [];
  for (let page = 1; page <= MAX_PAGES; page++) {
    const r = await pf().api('GET', `/shops/${shopId}/products.json?limit=${PAGE}&page=${page}`);
    const data = Array.isArray(r) ? r : (r && Array.isArray(r.data) ? r.data : []);
    out.push(...data);
    if (!data.length || (r && r.last_page ? page >= r.last_page : data.length < PAGE)) break; // Printify says how many pages; a short page is only the end when it doesn't
  }
  return out;
}
// Every shirt in the catalog that has a Printify product, in catalog order (built whether or not the
// shop is switched on: checkout and the preview use it).
let loading = null; // one Printify read at a time: a rush of visitors on a cold cache shares it
async function products({ fresh = false } = {}) {
  if (!fresh && cache.items && Date.now() - cache.at < CACHE_MS) return cache.items;
  if (loading) return loading;
  loading = load().finally(() => { loading = null; });
  return loading;
}
async function load() {
  try {
    const shirts = catalog();
    const [shop, sections] = await Promise.all([pickShop(), noteCopy()]);
    const every = await fetchAll(shop.id);
    // A draft made by [PRINTIFY_PRODUCT] or [PRINTIFY_COLORWAY] (app_settings.printify_drafts) stays off the site until it is published:
    // [PRINTIFY_PUBLISH] takes it off the list, and one published another way (Printify gives it a sales-channel
    // `external` id) shows by itself. The site never offers a shirt that can't be ordered yet.
    // Unreadable now = the last list that was read (a draft must never slip onto the site because a read failed).
    const draftList = await (async () => pf().draftIds())().then((d) => { lastDrafts = d; return d; }).catch((e) => { console.error('blessed shop failed: reading drafts:', e.message); return lastDrafts; });
    const nt = (t) => String(t || '').toLowerCase().replace(/\s+/g, ' ').trim();
    const drafts = new Set(draftList.filter((d) => d.id).map((d) => String(d.id)));
    const draftTitles = new Set(draftList.filter((d) => d.title).map((d) => nt(d.title)));
    const isDraft = (p) => p && (drafts.has(String(p.id)) || draftTitles.has(nt(p.title))) && !(p.external && p.external.id);
    const all = every.filter((p) => !isDraft(p));
    const copy = attach(shirts, sections);
    const items = shirts.map((sh) => merge(sh, productsFor(sh, all), copy.get(sh.key) || String(sh.description || ''))).filter(Boolean);
    for (const u of unlisted(shirts, all)) { const it = merge(u.sh, u.prods, u.copy); if (it) items.push({ ...it, auto: true }); }
    cache = { at: Date.now(), items, shop: { id: shop.id, title: shop.title }, fromNote: copy.size, hidden: notShown(shirts, all).map((p) => ({ id: String(p.id), title: String(p.title || '') })), drafts: every.filter(isDraft).map((p) => ({ id: String(p.id), title: String(p.title || ''), colors: (shape(p) || {}).colors || [] })) };
    return items;
  } catch (e) {
    console.error('blessed shop failed: reading Printify:', e.message);
    if (cache.items) return cache.items; // the last good list beats an empty shop
    throw e;
  }
}
// The public list. Shown by default since job #494 (owner 2026-12-19: "take it from draft status and turn it
// into showing on the site"); app_settings.blessed_shop = 'off' hides it ([BLESSED_SHOP: off]). Only
// Printify products that are live (visible) show; a draft in Printify stays off the site.
async function shopOn() { return String(await store().getSetting('blessed_shop', '') || '').trim().toLowerCase() !== 'off'; }
// "Also on Etsy" only when he says his Etsy listings are live (app_settings.blessed_etsy_links = 'on'): the
// Etsy link on his Printify products comes from the old Etsy connection, which may be dead (2026-12-19),
// and a dead link on his own store is worse than none.
async function publicProducts() {
  if (!(await shopOn())) return [];
  const items = await products();
  const etsyOn = String(await store().getSetting('blessed_etsy_links', '') || '').trim().toLowerCase() === 'on';
  return etsyOn ? items : items.map((x) => ({ ...x, etsy: '' }));
}
const _reset = () => { cache = { at: 0, items: null, shop: null }; };

// ---- checkout -----------------------------------------------------------------------------------
const setting = async (k) => String(await store().getSetting(k, '') || '').trim();
const stripeKey = async () => String(process.env.STRIPE_SECRET_KEY || '').trim() || setting('stripe_secret_key');
const publishableKey = async () => String(process.env.STRIPE_PUBLISHABLE_KEY || '').trim() || setting('stripe_publishable_key'); // Stripe's hosted page doesn't use it; kept ready
const webhookSecret = async () => String(process.env.STRIPE_WEBHOOK_SECRET || '').trim() || setting('stripe_webhook_secret');
const LIVE_KEY = /^sk_live_[A-Za-z0-9]{10,}$/;
const keyProblem = (k) => (!k ? 'no Stripe key saved yet' : /^(sk|rk)_test_/.test(k) ? "the Stripe key saved is a TEST key; it can't take real money" : /^pk_/.test(k) ? 'the Stripe key saved is the publishable one (pk_…); the secret one (sk_live_…) is needed' : /^rk_/.test(k) ? 'the Stripe key saved is a restricted one (rk_…), which can miss a permission after a sale; the secret one (sk_live_…) is needed' : !LIVE_KEY.test(k) ? "what's saved doesn't look like a Stripe secret key (sk_live_…)" : '');
async function checkoutState() {
  if (!(await shopOn())) return { open: false, why: 'the shop is hidden' };
  const why = keyProblem(await stripeKey());
  return why ? { open: false, why } : { open: true };
}
function form(obj, prefix = '', out = []) {
  for (const [k, v] of Object.entries(obj)) {
    const key = prefix ? `${prefix}[${k}]` : k;
    if (v && typeof v === 'object') form(v, key, out);
    else if (v !== undefined && v !== null && v !== '') out.push(`${encodeURIComponent(key)}=${encodeURIComponent(String(v))}`);
  }
  return out.join('&');
}
const hideKeys = (t) => String(t || '').replace(/\b(sk|rk|pk|whsec)_[A-Za-z0-9_*]{6,}/g, (m) => `${m.slice(0, 8)}…`);
async function stripe(method, p, body, { key, once } = {}) {
  const res = await httpFetch(STRIPE + p, {
    method, headers: { authorization: `Bearer ${key || await stripeKey()}`, ...(body ? { 'content-type': 'application/x-www-form-urlencoded' } : {}), ...(once ? { 'idempotency-key': once } : {}) },
    ...(body ? { body: form(body) } : {}), signal: AbortSignal.timeout(30000),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(hideKeys(`Stripe ${res.status}: ${String((data.error && data.error.message) || 'refused').slice(0, 200)}`));
  return data;
}

const refuse = (status, message, extra) => Object.assign(new Error(message), { status, ...(extra || {}) });
const clean = (v, n = 120) => String(v == null ? '' : v).replace(/[\u0000-\u001f\u007f<>]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, n);
const STATES = 'AL AK AZ AR CA CO CT DE DC FL GA HI ID IL IN IA KS KY LA ME MD MA MI MN MS MO MT NE NV NH NJ NM NY NC ND OH OK OR PA RI SC SD TN TX UT VT VA WA WV WI WY'.split(' ');
// Where it ships, as Printify wants it. US only. Anything missing is named, so the page can say what to fix.
function addressOf(b) {
  const s = b && typeof b === 'object' ? b : {};
  const name = clean(s.name, 100), email = clean(s.email, 160), state = clean(s.state, 20).toUpperCase(), zip = clean(s.zip, 12);
  const a = { address1: clean(s.address1), address2: clean(s.address2), city: clean(s.city, 60), phone: clean(s.phone, 40) };
  const bad = [];
  if (!/\S+\s+\S+/.test(name)) bad.push(['name', 'your first and last name']);
  if (!/^[A-Za-z0-9._%+'-]{1,64}@[A-Za-z0-9-]+(\.[A-Za-z0-9-]+)*\.[A-Za-z]{2,}$/.test(email)) bad.push(['email', 'an email that works']);
  if (a.address1.length < 4) bad.push(['address1', 'your street address']);
  if (a.city.length < 2) bad.push(['city', 'your city']);
  if (!STATES.includes(state)) bad.push(['state', 'your state']);
  if (!/^\d{5}(-\d{4})?$/.test(zip)) bad.push(['zip', 'a 5-digit ZIP code']);
  if (bad.length) throw refuse(400, `We still need ${bad.map((x) => x[1]).join(', ')}.`, { fields: bad.map((x) => x[0]) });
  const [first, ...rest] = name.split(' ');
  return { first_name: first, last_name: rest.join(' '), email, phone: a.phone, country: 'US', region: state, address1: a.address1, address2: a.address2, city: a.city, zip };
}
// The cart as the browser sent it ({ from: Printify product, variant, qty }) -> our own lines, priced from what Printify says now.
function linesOf(cart, items) {
  if (!Array.isArray(cart) || !cart.length) throw refuse(400, 'Your cart is empty.');
  if (cart.length > MAX_LINES) throw refuse(400, `One order can hold ${MAX_LINES} different items.`);
  const out = new Map();
  for (const c of cart) {
    const from = String((c && c.from) || ''), id = Number(c && c.variant), n = Number(c && c.qty);
    const item = items.find((x) => x.variants.some((v) => v.id === id && String(v.product) === from));
    if (!item) throw refuse(400, 'Something in your cart is no longer available. Take it out and try again.', { gone: { from, variant: id } });
    if (!Number.isInteger(n) || n < 1) throw refuse(400, 'That quantity isn\'t right.');
    const v = item.variants.find((x) => x.id === id && String(x.product) === from), k = `${from}:${id}`;
    const line = out.get(k) || { product: from, variant: id, qty: 0, price: v.price, name: [item.title, v.color, v.back ? `${v.back} back print` : '', v.size].filter(Boolean).join(' · '), image: v.image || ((item.colors || []).length < 2 && (item.backs || []).length < 2 && item.images[0]) || '' };
    line.qty += n;
    if (line.qty > MAX_QTY) throw refuse(400, `Up to ${MAX_QTY} of the same one per order.`);
    out.set(k, line);
  }
  return [...out.values()];
}
const printifyLines = (lines) => lines.map((l) => ({ product_id: l.product, variant_id: l.variant, quantity: l.qty }));
const statusOf = (e) => Number((String((e && e.message) || '').match(/^Printify (\d{3})\b/) || [])[1]) || 0;
const shopId = async () => (cache.shop || await pickShop()).id;
// What Printify charges to ship exactly this to exactly there (its standard rate): the buyer pays that, nothing added.
async function shippingFor(lines, to) {
  let r;
  try { r = await pf().api('POST', `/shops/${await shopId()}/orders/shipping.json`, { line_items: printifyLines(lines), address_to: to }); }
  catch (e) {
    console.error('blessed shop failed: shipping cost:', e.message);
    if ([400, 422].includes(statusOf(e))) throw refuse(400, 'We can\'t ship to that address. Check the street, city, state and ZIP.', { fields: ['address1', 'city', 'state', 'zip'] });
    throw refuse(502, 'We couldn\'t work out the shipping just now. Try again in a minute.');
  }
  const cents = r && r.standard;
  if (typeof cents !== 'number' || !Number.isInteger(cents) || cents < 0) { console.error('blessed shop failed: shipping cost: no standard rate in the answer'); throw refuse(502, 'We couldn\'t work out the shipping just now. Try again in a minute.'); }
  return cents;
}
async function quote({ items: cart, ship }, { fresh = false } = {}) {
  if (!(await shopOn())) throw refuse(503, 'The shop is closed right now.');
  const to = addressOf(ship);
  const lines = linesOf(cart, await products({ fresh }));
  const subtotal = lines.reduce((n, l) => n + l.price * l.qty, 0), shipping = await shippingFor(lines, to);
  return { lines, to, subtotal, shipping, total: subtotal + shipping };
}

// app_settings.blessed_orders: { <our order number>: { at, state, lines, total, … } } as JSON. An unreadable list throws (never read as
// empty). Changed one at a time, so two sales in the same second never write over each other.
// state: paying (on Stripe's page) -> check | paid -> refused | ordered (in Printify) -> production. One never paid is dropped, address and all.
async function readOrders() {
  const raw = await store().getSetting('blessed_orders', '');
  if (raw && typeof raw === 'object') return raw;
  if (!raw) return {};
  const v = JSON.parse(String(raw));
  if (!v || typeof v !== 'object' || Array.isArray(v)) throw new Error('blessed_orders is not an object');
  return v;
}
let turn = Promise.resolve();
function change(fn) {
  const run = turn.then(async () => { const o = await readOrders(); const r = await fn(o); await store().setSetting('blessed_orders', JSON.stringify(o)); return r; });
  turn = run.catch(() => {});
  return run;
}
const patchOrder = (id, patch) => change((o) => { o[id] = { ...(o[id] || {}), ...patch }; for (const k of Object.keys(patch)) if (patch[k] === null) delete o[id][k]; return o[id]; });

async function tell(text) {
  try {
    const tg = require('./telegram');
    const bot = tg.botFor('ara');
    if (!bot || !bot.isConfigured() || !tg.OWNER_ID) throw new Error("A.R.A.'s bot isn't set up");
    await bot.sendMessage(tg.OWNER_ID, text);
  } catch (e) {
    console.error('blessed shop failed: telling him:', e.message);
    require('./loud').tellAra(`blessed-shop-${Date.now()}`, text);
  }
}
const usd = (c) => `$${(Number(c || 0) / 100).toFixed(2)}`;

// Stripe's own record of the payment page against our order. Only real money, for exactly that amount, counts as paid.
function verdict(s, id, rec) {
  if (!s || typeof s !== 'object' || s.object !== 'checkout.session' || s.id !== rec.session) return { state: 'unknown', why: 'Stripe gave no answer about it' };
  if (s.payment_status !== 'paid') return s.status === 'expired' ? { state: 'never paid' } : { state: 'waiting' };
  if (s.livemode !== true) return { state: 'check', why: 'it was a test payment, not real money' };
  if (!s.metadata || s.metadata.order !== id) return { state: 'check', why: 'the payment belongs to another order' };
  if (s.currency !== 'usd' || s.amount_total !== rec.total) return { state: 'check', why: `the amount taken (${usd(s.amount_total)} ${clean(s.currency, 5)}) is not the order total (${usd(rec.total)})` };
  const ref = s.payment_intent && typeof s.payment_intent === 'object' ? s.payment_intent.id : s.payment_intent;
  return { state: 'paid', ref: clean(ref, 120) };
}
const orderBody = (id, rec) => ({ external_id: id, label: `Blessed Visionary site ${id.slice(-8)}`, line_items: printifyLines(rec.lines), shipping_method: 1, send_shipping_notification: true, address_to: rec.ship });
// Printify's answer to the order -> what to write down and what to tell him. A refusal of the order itself is final (someone has to
// look); anything else (Printify down, too busy, the key expired) is tried again, later each time.
const RETRY_MS = 5 * 60e3, RETRY_MAX = 6 * 3600e3;
const again = (rec, now) => ({ tries: (rec.tries || 0) + 1, next: now + Math.min(RETRY_MAX, RETRY_MS * 2 ** (rec.tries || 0)) });
const sale = (id, rec) => `${usd(rec.total)} paid (${rec.lines.map((l) => `${l.qty} x ${l.name}`).join('; ')}). Order ${id}, payment ${rec.ref || 'number unknown'}`;
function afterFailure(id, rec, e, now = Date.now()) {
  const why = clean(e && e.message, 300), code = statusOf(e);
  if (code >= 400 && code < 500 && ![401, 403, 408, 409, 429].includes(code)) {
    const t = rec.ship || {};
    return { patch: { state: 'refused', error: why, next: null }, tell: `⚠️ Blessed Visionary sale on your website: ${sale(id, rec)}. Printify REFUSED the order, so nothing is being made yet: ${why}. It needs placing by hand in Printify, to ${[t.first_name, t.last_name].join(' ')}, ${[t.address1, t.address2, t.city, t.region, t.zip].filter(Boolean).join(', ')}, or refunding.` };
  }
  return { patch: { ...again(rec, now), error: why, told: true }, tell: rec.told ? '' : `⚠️ Blessed Visionary sale on your website: ${sale(id, rec)}. The Printify order hasn't gone in yet: ${why}. I keep trying by myself, so don't place it by hand; if you refund it in Stripe, I stop.` };
}
const busy = new Set();
// He may have given the money back while Printify was down: a refunded or disputed sale is never made. Asked before every later try.
const givenBack = (pi) => { const c = pi && pi.latest_charge; return !!(c && typeof c === 'object' && (c.refunded || c.amount_refunded > 0 || c.disputed)); };
async function stopIfRefunded(id, rec) {
  if (!givenBack(await stripe('GET', `/payment_intents/${encodeURIComponent(rec.ref)}?expand[]=latest_charge`))) return false;
  await patchOrder(id, { state: 'refunded', ship: null, url: null, next: null, error: null });
  await tell(`Blessed Visionary order ${id} (${usd(rec.total)}) was refunded or disputed in Stripe, so I stopped it.${rec.printify ? ` Printify still has order ${rec.printify}, not sent to be made: cancel it there.` : ' Nothing went to Printify.'}`);
  return true;
}
// The Printify number on the Stripe payment. Tried again until it is there (resume); he is told once when it won't go.
async function note(id, rec) {
  if (!rec.ref || rec.noted) return rec;
  try { await stripe('POST', `/payment_intents/${encodeURIComponent(rec.ref)}`, { metadata: { printify_order: rec.printify } }); return await patchOrder(id, { noted: true }); }
  catch (e) {
    console.error(`blessed shop failed: writing the Printify number on the Stripe payment for ${id}: ${e.message}`);
    const n = (rec.noteTries || 0) + 1; rec = await patchOrder(id, { noteTries: n });
    if (n === 3) await tell(`Blessed Visionary order ${id}: I can't write its Printify number (${rec.printify}) on the Stripe payment ${rec.ref}: ${clean(e.message, 200)}. The order itself isn't affected.`);
    return rec;
  }
}
// A paid order into Printify, then into production. Safe to run any number of times.
async function place(id) {
  if (busy.has(id)) return 'busy';
  busy.add(id);
  try {
    let rec = (await readOrders())[id];
    if (!rec || !['paid', 'ordered'].includes(rec.state)) return 'nothing to do';
    const shop = await shopId().catch((e) => e);
    if (rec.state === 'paid') {
      let made = '';
      try {
        if (shop instanceof Error) throw shop;
        if (rec.tries && await stopIfRefunded(id, rec)) return 'refunded';
        try { const r = await pf().api('POST', `/shops/${shop}/orders.json`, orderBody(id, rec)); made = String((r && r.id) || ''); if (!made) throw new Error('Printify gave no order number'); }
        catch (e) { // 409, or an answer that got lost: the order may already be there under our number
          if (statusOf(e) >= 400 && statusOf(e) !== 409) throw e;
          made = await alreadyIn(shop, id); if (!made) throw e;
        }
      } catch (e) {
        console.error(`blessed shop failed: Printify order for ${id}: ${e.message}`);
        const out = afterFailure(id, rec, e); await patchOrder(id, out.patch); if (out.tell) await tell(out.tell); return out.patch.state || 'later';
      }
      rec = await patchOrder(id, { state: 'ordered', printify: made, tries: 0, told: null, next: null, error: null });
    }
    return await follow(id, rec, shop);
  } finally { busy.delete(id); }
}
// Printify has the order: get it made, and believe it is being made only when Printify's own status says so. ("Accepted" on the call is
// only that; its card on file can still be declined afterwards.) Each status is told once; it keeps looking until it is made or canceled.
const MAKING = ['in-production', 'partially-fulfilled', 'fulfilled'], WAITING = ['pending', 'cost-calculation', 'on-hold'], ON_ITS_WAY = ['sending-to-production', 'sending_to_production_delegate', 'sending_to_production_delegate_sync'];
const TROUBLE = { 'payment-not-received': "Printify couldn't charge YOUR card for making it. Fix the payment method in Printify and submit the order there", 'has-issues': 'Printify says it has an issue, often the address. Open it in Printify', unfulfillable: "Printify says it can't be made", 'source-check-failed': 'Printify says the design file failed its check', canceled: 'it was canceled in Printify, so nothing is being made. The buyer has paid: place it again or refund them' };
function nextStep(rec, status) {
  if (MAKING.includes(status)) return 'made';
  if (status === 'canceled') return 'canceled';
  if (TROUBLE[status]) return 'trouble';
  if (ON_ITS_WAY.includes(status)) return 'wait';
  return WAITING.includes(status) && !rec.asked ? 'ask' : 'wait';
}
async function follow(id, rec, shop, now = Date.now()) {
  rec = await note(id, rec);
  try {
    if (shop instanceof Error) throw shop;
    const at = `/shops/${shop}/orders/${rec.printify}`, status = String((await pf().api('GET', `${at}.json`)).status || ''), step = nextStep(rec, status);
    if (step === 'made') {
      await patchOrder(id, { state: 'production', ship: null, url: null, next: null, error: null }); // the address lives in Printify from here
      await tell(`👕 Blessed Visionary sale on your website: ${sale(id, rec)}. Printify order ${rec.printify} is being made: they print it and ship it to the buyer.`);
      return 'production';
    }
    if (step === 'canceled' || step === 'trouble') {
      await patchOrder(id, { ...(step === 'canceled' ? { state: 'canceled', next: null } : again(rec, now)), error: status, toldStatus: status });
      if (rec.toldStatus !== status) await tell(`⚠️ Blessed Visionary sale on your website: ${sale(id, rec)}. Printify order ${rec.printify}: ${TROUBLE[status]}.`);
      return step === 'canceled' ? 'canceled' : 'ordered';
    }
    if (step === 'ask') { if (now - rec.at > RETRY_MS && await stopIfRefunded(id, rec)) return 'refunded'; await pf().api('POST', `${at}/send_to_production.json`, {}); await patchOrder(id, { asked: now, tries: 0, next: now + RETRY_MS, error: null }); return 'ordered'; }
    const slow = now - (rec.asked || rec.at) > 24 * 3600e3 && rec.toldStatus !== 'slow'; // a day on and still not being made
    await patchOrder(id, { ...again(rec, now), error: null, ...(slow ? { toldStatus: 'slow' } : {}) });
    if (slow) await tell(`⚠️ Blessed Visionary sale on your website: ${sale(id, rec)}. Printify order ${rec.printify} still isn't being made a day later (Printify says "${status || 'nothing'}"). Open it in Printify.`);
  } catch (e) {
    console.error(`blessed shop failed: getting ${rec.printify} made: ${e.message}`);
    const tries = (rec.tries || 0) + 1;
    await patchOrder(id, { ...again(rec, now), error: clean(e.message, 300), ...(tries >= 3 ? { toldStatus: rec.toldStatus || 'call' } : {}) });
    if (tries >= 3 && !rec.toldStatus) await tell(`⚠️ Blessed Visionary sale on your website: ${sale(id, rec)}. Printify has the order (${rec.printify}), but I can't confirm it is being made: ${clean(e.message, 300)}. Look at it in Printify; I keep checking.`);
  }
  return 'ordered';
}
async function alreadyIn(shop, id) {
  const r = await pf().api('GET', `/shops/${shop}/orders.json?external_id=${encodeURIComponent(id)}`);
  const hit = ((r && Array.isArray(r.data)) ? r.data : []).find((o) => o && (o.external_id === id || (o.metadata && o.metadata.shop_order_id === id)));
  return hit ? String(hit.id) : '';
}
// What a restart or an outage left unfinished. Called from the site's router at most every 5 minutes; costs one read when there is nothing.
const KEEP_MS = 30 * 24 * 3600e3;
async function resume(now = Date.now()) {
  const all = Object.entries(await readOrders()).filter(([, rec]) => rec);
  // Paid orders first: a crowd of unpaid tries never holds them up.
  for (const [id, rec] of all) if (['paid', 'ordered'].includes(rec.state) && !busy.has(id) && !(rec.next && rec.next > now) && now - (rec.at || 0) > 60e3) await place(id).catch((e) => console.error(`blessed shop failed: order ${id}: ${e.message}`));
  for (const [id, rec] of all) {
    if (rec.state === 'paying' && now - rec.at > RETRY_MS && !(rec.next && rec.next > now)) await confirm(id, now).catch(() => {});
    else if (rec.state === 'production' && rec.ref && !rec.noted && (rec.noteTries || 0) < 10) await note(id, rec);
    else if (rec.ship && ['refused', 'check', 'canceled'].includes(rec.state) && now - rec.at > KEEP_MS) await patchOrder(id, { ship: null, url: null }); // his to settle by then; the buyer's address isn't kept for good
  }
}
// Is it paid? Asked of Stripe itself, never taken from the browser or from what a webhook says. Returns the order's state.
const asking = new Map();
function confirm(id, now = Date.now()) {
  if (!asking.has(id)) asking.set(id, ask(id, now).finally(() => asking.delete(id)));
  return asking.get(id);
}
async function ask(id, now) {
  const rec = (await readOrders())[id];
  if (!rec) return 'unknown order';
  if (rec.state !== 'paying') return rec.state;
  let v;
  try {
    if (rec.session) v = verdict(await stripe('GET', `/checkout/sessions/${encodeURIComponent(rec.session)}`), id, rec);
    else v = { state: now - rec.at > RETRY_MS ? 'never paid' : 'waiting' }; // Stripe never gave us a payment page for it
    if (v.state === 'unknown') throw new Error(v.why);
  } catch (e) {
    console.error(`blessed shop failed: checking the payment for ${id}: ${e.message}`);
    await patchOrder(id, { next: now + RETRY_MS, tries: (rec.tries || 0) + 1, told: rec.told || (rec.tries || 0) >= 2 });
    if (!rec.told && (rec.tries || 0) >= 2) await tell(`⚠️ Someone was on the payment page of your Blessed Visionary site (order ${id}, ${usd(rec.total)}) and I can't reach Stripe to see if they paid: ${clean(e.message, 300)}. Nothing was sent to Printify. I keep checking.`);
    throw e;
  }
  if (v.state === 'waiting') { await patchOrder(id, { next: now + RETRY_MS }); return 'paying'; }
  if (v.state === 'never paid') { await change((o) => { delete o[id]; }); return 'never paid'; }
  if (v.state === 'check') {
    await patchOrder(id, { state: 'check', error: v.why, next: null });
    await tell(`⚠️ A payment on your Blessed Visionary site needs your eyes (order ${id}): ${v.why}. I did NOT send anything to Printify.`);
    return 'check';
  }
  await patchOrder(id, { state: 'paid', ref: v.ref, tries: 0, told: null, next: null, error: null });
  place(id).catch((e) => { console.error(`blessed shop failed: order ${id}: ${e.message}`); }); // resume() picks it up
  return 'paid';
}
// The buyer taps Pay: our order is written down and Stripe's payment page is opened for it. `total` is what the page showed: if Printify's
// prices moved since, nobody is sent to pay and the new total is shown first. `attempt` is the page's own number for this try, so a double
// tap is one order and one payment page.
const SOON = 'Checkout opening soon. Nothing was charged and no order was placed.';
async function startCheckout({ items: cart, ship, total, attempt }, base) {
  if (!(await checkoutState()).open) throw refuse(503, SOON, { soon: true });
  if (!/^[A-Za-z0-9]{16,40}$/.test(String(attempt || ''))) throw refuse(400, 'Reload the page and try again.');
  const q = await quote({ items: cart, ship }, { fresh: true });
  if (Number(total) !== q.total) throw refuse(409, `The total is now ${usd(q.total)}. Check it and tap Pay again. Nothing was charged.`, { quote: { subtotal: q.subtotal, shipping: q.shipping, total: q.total } });
  const id = `bv-${attempt}`;
  const was = await change((o) => {
    if (o[id]) return o[id];
    const open = Object.values(o).filter((x) => x && x.state === 'paying' && Date.now() - x.at < OPEN_MIN * 60e3);
    if (open.filter((x) => x.ship && x.ship.email.toLowerCase() === q.to.email.toLowerCase()).length >= 8) throw refuse(429, 'You have several payment pages open already. Finish one of them, or try again in half an hour. Nothing was charged.');
    if (open.length >= MAX_OPEN) throw refuse(503, 'A lot of people are checking out right now. Nothing was charged; try again in a few minutes.');
    o[id] = { at: Date.now(), state: 'paying', lines: q.lines, ship: q.to, subtotal: q.subtotal, shipping: q.shipping, total: q.total };
    return null;
  });
  if (was) { if (was.state === 'paying' && was.url && was.total === q.total) return { url: was.url }; throw refuse(409, 'That order is already on its way. Reload the page to start another.'); }
  const t = q.to;
  const s = await stripe('POST', '/checkout/sessions', {
    mode: 'payment', payment_method_types: { 0: 'card' }, customer_email: t.email, client_reference_id: id,
    success_url: `${base}checkout?order=${id}`, cancel_url: `${base}checkout`, expires_at: Math.floor(Date.now() / 1000) + OPEN_MIN * 60,
    line_items: Object.fromEntries([...q.lines, ...(q.shipping ? [{ qty: 1, price: q.shipping, name: 'Standard shipping' }] : [])].map((l, i) => [i, { quantity: l.qty, price_data: { currency: 'usd', unit_amount: l.price, product_data: { name: l.name.slice(0, 250), ...(l.image ? { images: { 0: l.image } } : {}) } } }])),
    payment_intent_data: { description: `Blessed Visionary order ${id}`, metadata: { site: 'blessed', order: id }, shipping: { name: `${t.first_name} ${t.last_name}`, phone: t.phone, address: { line1: t.address1, line2: t.address2, city: t.city, state: t.region, postal_code: t.zip, country: 'US' } } },
    metadata: { site: 'blessed', order: id },
  }, { once: id });
  if (!s || !/^cs_/.test(String(s.id || '')) || !/^https:\/\/checkout\.stripe\.com\//.test(String(s.url || ''))) throw new Error('Stripe gave no payment page');
  await patchOrder(id, { session: s.id, url: s.url }); // written down before anyone can pay on it
  return { url: s.url };
}
// The page after paying. Only our own order numbers (long and random) are answered, and only with what the buyer already knows.
async function orderStatus(id) {
  if (!/^bv-[A-Za-z0-9]{16,40}$/.test(String(id || ''))) throw refuse(404, 'We don\'t know that order.');
  const state = await confirm(id), rec = (await readOrders())[id];
  if (!rec) return { order: id, paid: false };
  const paid = ['paid', 'ordered', 'production', 'refused', 'canceled'].includes(state);
  return { order: id, paid, held: ['refused', 'canceled'].includes(state), stopped: state === 'refunded', checking: state === 'check', total: rec.total, items: rec.lines.map((l) => ({ name: l.name, qty: l.qty })) };
}

// Stripe-Signature: t=<unix>,v1=<hex hmac of "t.rawBody">. 5-minute tolerance; constant-time compare.
function verifyStripe(raw, header, secret, now = Date.now()) {
  if (!secret || !header || !Buffer.isBuffer(raw)) return false;
  const parts = String(header).split(',').map((x) => x.split('='));
  const t = Number((parts.find((x) => x[0] === 't') || [])[1]);
  const sigs = parts.filter((x) => x[0] === 'v1').map((x) => x[1]).filter(Boolean);
  if (!t || !sigs.length || Math.abs(now / 1000 - t) > 300) return false;
  const want = crypto.createHmac('sha256', secret).update(`${t}.`).update(raw).digest('hex');
  return sigs.some((s) => s.length === want.length && crypto.timingSafeEqual(Buffer.from(s), Buffer.from(want)));
}
// Stripe's webhook only makes it quicker: a signed event about one of our orders means "ask Stripe now". A 500 makes Stripe send it again.
async function webhook(raw, header) {
  if (!verifyStripe(raw, header, await webhookSecret())) return { status: 400, body: { error: 'bad signature' } };
  let ev; try { ev = JSON.parse(raw.toString('utf8')); } catch { return { status: 400, body: { error: 'bad body' } }; }
  const o = ev && /^checkout\.session\./.test(String(ev.type || '')) && ev.data && ev.data.object;
  if (o && o.metadata && o.metadata.site === 'blessed' && o.metadata.order) await confirm(String(o.metadata.order));
  return { status: 200, body: { received: true } };
}
// [BLESSED_SHOP: stripe | sk_live_… | pk_live_… | whsec_…]: checked with Stripe, then saved. A test or publishable key is refused with the reason.
async function saveStripe(text, { asked = '', depth = 0 } = {}) {
  const parts = String(text || '').split(/[|\s,]+/).filter(Boolean), of = (re) => parts.find((x) => re.test(x)) || '';
  const hook = of(/^whsec_/), pub = of(/^pk_live_[A-Za-z0-9]{10,}$/);
  const key = of(/^(sk|rk)_/) || of(/^(?!whsec_|pk_)/) || (hook ? '' : of(/^pk_/));
  if (!key && !hook) return 'BLESSED_SHOP: Stripe not saved — I need the secret key: sk_live_… (Stripe › Developers › API keys).';
  // Whoever holds this key gets the sales, so it is only ever one he typed himself, in this very message (never from an email or a page).
  const his = depth > 1 ? '' : String(require('./ownerWords').own(asked) || '');
  if ([key, hook, pub].some((k) => k && !his.includes(k))) return "BLESSED_SHOP: Stripe not saved — the key has to be in Mr. Burrus's own message this turn. Safest is the server's secrets (STRIPE_SECRET_KEY), so it never sits in a chat.";
  if (key && keyProblem(key)) return `BLESSED_SHOP: Stripe not saved — ${hideKeys(keyProblem(key))}.`;
  if (key) {
    try { await stripe('GET', '/checkout/sessions?limit=1', null, { key }); }
    catch (e) { return `BLESSED_SHOP: Stripe not saved — Stripe refused that key (${e.message}).`; }
    await store().setSetting('stripe_secret_key', key);
  }
  if (pub) await store().setSetting('stripe_publishable_key', pub); // kept for later: Stripe's own payment page doesn't need it
  if (hook) await store().setSetting('stripe_webhook_secret', hook);
  const st = await checkoutState();
  return `BLESSED_SHOP: ✓ Stripe ${[key && 'key', pub && 'publishable key', hook && 'webhook secret'].filter(Boolean).join(' and ')} saved. Checkout on the Blessed Visionary site is ${st.open ? 'OPEN: buyers can pay now, and a paid order goes straight to production in Printify' : `still closed (${st.why})`}.${process.env.STRIPE_SECRET_KEY && key ? ' (The server also has a STRIPE_SECRET_KEY secret, and that one is used first.)' : ''}`;
}

// ---- [BLESSED_SHOP] / [BLESSED_SHOP: on|off] -------------------------------------------------------
// J.A.R.V.I.S. and A.R.A. Status reads Printify fresh and says, per shirt, which colors / back prints are
// on the site and which of the ones he named aren't in Printify yet. on / off only on his own words.
const SHOP_WHO = ['jarvis', 'ara'];
async function statusText() {
  const on = await shopOn();
  let items;
  try { items = await products({ fresh: true }); } catch (e) { return `BLESSED_SHOP: the site's shop is ${on ? 'ON' : 'OFF (hidden)'}, but Printify couldn't be read: ${e.message}`; }
  const shop = cache.shop ? `${cache.shop.title || 'shop'} ${cache.shop.id}` : 'his Printify shop';
  const cat = catalog();
  const lines = cat.map((sh) => {
    const it = items.find((x) => x.id === sh.key);
    if (!it) return `- ${sh.title}: NOT on the site (no live Printify product found for it)`;
    const lc = (a) => (a || []).map((x) => String(x).toLowerCase());
    const missC = (sh.colors || []).filter((c) => !lc(it.colors).includes(String(c).toLowerCase()));
    // A back print is missing per shirt color ("White with a Green back print"), not only when no color has it.
    const eq = (a, b) => String(a || '').toLowerCase() === String(b || '').toLowerCase();
    const missB = (sh.backPrint || []).flatMap((b) => {
      const cols = (sh.colors || []).filter((c) => !it.variants.some((v) => eq(v.color, c) && eq(v.back, b)));
      return cols.length ? [{ b, cols }] : [];
    });
    const has = [it.colors.length ? `colors ${it.colors.join(', ')}` : '', it.backs.length ? `back prints ${it.backs.join(', ')}` : ''].filter(Boolean).join('; ');
    const drafted = (b, c) => (cache.drafts || []).some((p) => (hasAll(p.title, sh.match) || /\bheads?\b/i.test(p.title)) && colorRe(b).test(p.title) && p.colors.some((x) => eq(x, c)));
    const miss = [...missC.map((c) => `${c}`), ...missB.flatMap(({ b, cols }) => cols.map((c) => `${c} shirt with the ${b} back print${drafted(b, c) ? ' (made as a draft, not published yet)' : ''}`))];
    return `- ${sh.title}: on the site${has ? ` (${has})` : ''}${miss.length ? `; NOT in Printify yet: ${miss.join(', ')}` : ''}`;
  });
  for (const it of items.filter((x) => x.auto)) lines.push(`- ${it.title}: on the site, found in Printify by itself (not in shirts.json; colors ${it.colors.join(', ') || 'none'})`);
  const hidden = cache.hidden || [];
  if (hidden.length) lines.push(`Live in Printify but NOT on the site, because the title doesn't say which Blessed Visionary design it is (look at each one's mockup; if it is one of his shirts, add its id under that shirt's "printify" in server/site-blessed/shirts.json or rename it in Printify):\n${hidden.map((p) => `  · "${p.title}" (${p.id})`).join('\n')}`);
  const drafts = cache.drafts || [];
  if (drafts.length) lines.push(`Made in Printify as DRAFTS, kept off the site until they're published ([PRINTIFY_PUBLISH: shop | id], his tap):\n${drafts.map((p) => `  · "${p.title}" (${p.id})`).join('\n')}`);
  const count = (k) => items.filter((x) => (x.kind || 'shirt') === k).length;
  lines.push(`Shirts on the site: ${count('shirt')}. Hoodies: ${count('hoodie')}. Phone cases: ${count('case')}. Accessories: ${count('accessory')}. (A kind with none live in Printify isn't on the page at all; it shows by itself once one is.)`);
  const ck = await checkoutState().catch(() => ({ open: false, why: 'it couldn\'t be checked' }));
  let sold = '';
  try {
    const list = Object.entries(await readOrders()).filter(([, o]) => o && o.state !== 'paying').sort((x, y) => (y[1].at || 0) - (x[1].at || 0));
    const WORDS = { check: 'payment needs his eyes, nothing sent to Printify', paid: 'paid, still trying to get it into Printify', refused: 'paid, REFUSED by Printify, needs placing by hand', ordered: 'paid and in Printify, not being made yet', canceled: 'paid, but canceled in Printify: place it again or refund', refunded: 'refunded or disputed in Stripe, stopped', production: 'paid and being made' };
    sold = list.length ? `\nOrders from the site (${list.length}), newest first:\n${list.slice(0, 8).map(([id, o]) => `  · ${id}: ${usd(o.total)}, ${WORDS[o.state] || o.state}${o.printify ? `, Printify ${o.printify}` : ''}${o.error ? ` (${o.error})` : ''}`).join('\n')}` : '\nOrders from the site: none yet.';
  } catch (e) { sold = `\nOrders from the site: the list couldn't be read (${e.message}).`; }
  const pub = await publishableKey().catch(() => '');
  return `BLESSED_SHOP: the shop on the Blessed Visionary site is ${on ? 'ON (showing)' : 'OFF (hidden)'}, read live from ${shop}.\n${lines.join('\n')}\nCheckout: ${ck.open ? 'open (Stripe); a paid order goes straight to production in Printify' : `closed (${ck.why}). Every item has its own page, the cart and the address step work, and the payment step says "Checkout opening soon"`}.${pub ? ' Publishable key: saved.' : ''}${sold}`;
}
async function shopTag(arg, { persona = 'jarvis', asked = '', depth = 0 } = {}) {
  if (!SHOP_WHO.includes(persona)) return 'BLESSED_SHOP: not yours — ask J.A.R.V.I.S. or A.R.A.';
  const a = String(arg || '').trim().toLowerCase();
  if (!a || a === 'status') return statusText();
  if (/^stripe\b/.test(a)) return saveStripe(String(arg).trim().slice(6), { asked, depth });
  if (a !== 'on' && a !== 'off') return 'BLESSED_SHOP: use [BLESSED_SHOP] for status, [BLESSED_SHOP: on] / [BLESSED_SHOP: off], or [BLESSED_SHOP: stripe | sk_live_…].';
  const no = `BLESSED_SHOP: not changed — ${a === 'off' ? 'hiding' : 'showing'} the shop needs his own words this turn telling you to. Ask him once if he wants it.`;
  if (depth > 1 || !require('./ownerWords').own(asked)) return no;
  const action = a === 'off' ? 'hide (take down) the shirt shop on the Blessed Visionary website' : 'show (put up) the shirt shop on the Blessed Visionary website';
  if (!(await require('./intentJudge').orders('blessed shop', asked, action))) return no;
  await store().setSetting('blessed_shop', a);
  _reset();
  return `BLESSED_SHOP: ✓ the shop on the Blessed Visionary site is now ${a === 'on' ? 'ON (showing)' : 'OFF (hidden)'}.`;
}
const BLESSED_SHOP_TOOLS = ' - [BLESSED_SHOP] (J.A.R.V.I.S., A.R.A.) — the shop on the Blessed Visionary website: whether it shows, which shirts, colors and back prints are on it (read live from his Printify shop 27648841) and which he named that aren\'t in Printify yet. [BLESSED_SHOP: off] hides it, [BLESSED_SHOP: on] shows it again (his own words only). [BLESSED_SHOP: stripe | sk_live_… | pk_live_… | whsec_…] (only the first is needed) checks and saves the Stripe keys, only when they are in his own message this turn (safer: the server secret STRIPE_SECRET_KEY, which never sits in a chat): that key is the ONE thing that opens checkout (test keys are refused). Status also says whether a card can be taken yet and lists the orders taken on it with their Printify numbers. The site shows his existing Printify products; never create new ones for it on your own. A missing colorway of an existing shirt he asks for is made with [PRINTIFY_COLORWAY] as a draft, which stays off the site until published.';

// How selling through Printify really works, in A.R.A.'s and J.A.R.V.I.S.'s prompt every turn: her shop tools only open when she asks for
// them, so she agreed with "we don't need Stripe, it goes through Printify" and ordered it built that way (owner, 2026-12-22: "she told
// jarvis false information about printify and stripe"). From Printify's help center: payment process, Pop-Up Store.
const SELLING_FACTS = `HOW A PRINTIFY SALE WORKS (Printify's own help pages; settled, don't guess past it): Printify prints and ships and bills MR. BURRUS for production and shipping. On his OWN website its API can place the order but can NOT take the customer's money, so the site needs a payment service of its own (Stripe, PayPal or Square), and the Printify order goes in only after that payment is confirmed. The one exception is Printify's own Pop-Up Store: a shop page Printify hosts, where Printify's checkout takes the card and pays him his profit (he still verifies his identity and bank with Stripe to be paid); his site can link to it instead of having its own checkout.`;
// How any service works is checked, never agreed to.
const CHECK_FIRST = `WHEN HE (OR A TEAMMATE) SAYS HOW A SERVICE WORKS and it decides what gets built, paid or sent: know it or look it up ([SEARCH_WEB]) BEFORE you agree, pass it on or start anything. If it's wrong, say so first in one plain sentence, with what does work, and wait for his choice. Never turn a wrong fact into an order.`;
module.exports = { SELLING_FACTS, CHECK_FIRST, kindOf, sizeAllowed, sortSizes, fillVariantImages, unlisted, notShown, designKey, shopTag, statusText, BLESSED_SHOP_TOOLS, DEFAULT_SHOP, pickShop, readOrders, products, publicProducts, shopOn, catalog, parseNote, attach, productsFor, merge, NOTE_TITLE, shape, isBlessed, stripHtml, fullText, checkoutState, addressOf, linesOf, quote, startCheckout, orderStatus, confirm, verdict, orderBody, afterFailure, nextStep, givenBack, resume, verifyStripe, webhook, saveStripe, form, hideKeys, _setFetch, _reset, CACHE_MS };
