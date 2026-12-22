// Blessed Visionary's shop on its own website (owner, 2026-12-19, through J.A.R.V.I.S.: "wire the
// Printify print-on-demand integration into this Blessed Visionary build… use that same Printify
// account… Seven shirts are going on the site" and "checkout scaffolding that will call Printify's
// create-order API on a sale… Checkout needs a payment processor (Stripe)… build the scaffold and flag
// that as the real go-live dependency").
//
// PRODUCTS: read live from his Printify account (the same token as everything else, server/printify.js),
// so a shirt created or changed in Printify shows on the site within CACHE_MS with no code change.
// The shirts in server/site-blessed/shirts.json show, each made of the Printify products whose title names it (or its
// listed ids), plus every other live product titled for the brand (isBlessed), sorted by kindOf; nothing zodiac, no
// "Copy of…", nothing hidden or on the draft list. app_settings.blessed_shop = 'off' hides the whole shop. Costs never leave the server: only Printify's retail price.
//
// CHECKOUT (scaffold, OFF until he turns it on): a Stripe Checkout Session priced from the server's own
// copy of the product (never the browser's numbers). It opens only when BOTH a Stripe secret key is saved
// (STRIPE_SECRET_KEY or app_settings.stripe_secret_key) AND app_settings.blessed_checkout = 'live'. On a
// paid session (Stripe's webhook, signature checked with STRIPE_WEBHOOK_SECRET / app_settings
// .stripe_webhook_secret) one Printify order is created in the Blessed Visionary shop, once per session.
// It is NOT sent to production: Printify holds it until he approves it in Printify, so no money is spent
// on fulfillment without his tap. He's told on A.R.A.'s bot either way; nothing fails in silence.
const crypto = require('crypto');

const CACHE_MS = 10 * 60e3;
const PAGE = 50;
const MAX_PAGES = 4;
const MAX_QTY = 10;
const STRIPE = 'https://api.stripe.com/v1';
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
  const title = String((p && p.title) || '').replace(/[\s,|(–—-]*\b(white|black|gr[ae]y|pink|green|red|blue|navy|cream|tan|brown)\)?\s*$/i, '').trim();
  // The LAST product word is what it is ("Hoodie Season Tee" is a tee, "Hooded Blanket" a blanket). One in the middle can be
  // part of the design ("In Case You Forgot", "My Cup Runneth Over"), so there Printify's own tags are asked first.
  let last = null;
  for (const [k, re] of KIND_WORDS) for (const m of title.matchAll(new RegExp(re.source, 'gi'))) { const end = m.index + m[0].length; if (!last || end > last.end) last = { k, end }; }
  if (last && last.end === title.length) return last.k;
  const tags = (Array.isArray(p && p.tags) ? p.tags : []).map(String);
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
  for (const i of (Array.isArray(p.images) ? p.images : [])) {
    if (!i || !httpsImg(i.src) || !Array.isArray(i.variant_ids)) continue;
    const r = rankImg(i.src);
    if (r >= 9) continue;
    for (const id of i.variant_ids) {
      const n = Number(id);
      if (!enabled.has(n)) continue;
      const cur = ownImg.get(n);
      if (!cur || r < cur.r || (r === cur.r && i.is_default && !cur.def)) ownImg.set(n, { src: String(i.src), r, def: !!i.is_default });
      if (r === 1 && !ownBack.has(n)) ownBack.set(n, String(i.src));
    }
  }
  for (const v of variants) { const o = ownImg.get(v.id); if (o) v.image = o.src; if (ownBack.has(v.id)) v.imageBack = ownBack.get(v.id); }
  const prices = variants.map((v) => v.price);
  const colors = [...new Set(variants.map((v) => v.color).filter(Boolean))];
  const sizes = sortSizes([...new Set(variants.map((v) => v.size).filter(Boolean))]);
  const handle = p.external && String(p.external.handle || '');
  return {
    id: String(p.id), title: String(p.title).trim(), description: stripHtml(p.description).slice(0, 1200),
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
  return !left.replace(/\bheads?\b/g, ' ').trim();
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
    if (out.has(String(p.id)) || !isBlessed(p) || kindOf(p) !== (sh.kind || 'shirt') || !hasAll(p.title, sh.match) || !sameDesign(p.title, sh.match)) continue;
    const backs = Array.isArray(sh.backPrint) ? sh.backPrint : [];
    const back = backs.find((c) => new RegExp(`\\b${String(c).replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/gr[ae]y/i, 'gr[ae]y')}\\b`, 'i').test(p.title)) || '';
    if (backs.length && !back && /\b(heads?|prints?)\b/i.test(p.title)) continue; // a back print he hasn't named: never sold as one of the others
    const looks = looksOf(p, back);
    if (looks.some((l) => taken.has(l))) continue;
    looks.forEach((l) => taken.add(l));
    out.set(String(p.id), { p, back });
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
    images: [...new Set(parts.flatMap((x) => x.s.images))].slice(0, 6),
    price: Math.min(...prices), priceMax: Math.max(...prices),
    colors: [...new Set(variants.map((v) => v.color).filter(Boolean))], backs: [...new Set(variants.map((v) => v.back).filter(Boolean))], sizes: sortSizes([...new Set(variants.map((v) => v.size).filter(Boolean))]),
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
    const k = designKey(p.title) || (kind === 'shirt' ? '' : kind); // "Blessed Visionary Black Hoodie" can only be the hoodie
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
    if (data.length < PAGE || (r && r.last_page && page >= r.last_page)) break;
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
    cache = { at: Date.now(), items, shop: { id: shop.id, title: shop.title }, fromNote: copy.size, hidden: notShown(shirts, all).map((p) => ({ id: String(p.id), title: String(p.title || '') })), drafts: every.filter(isDraft).map((p) => ({ id: String(p.id), title: String(p.title || '') })) };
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

// ---- checkout (scaffold) ----------------------------------------------------------------------
async function stripeKey() { return process.env.STRIPE_SECRET_KEY || String(await store().getSetting('stripe_secret_key', '') || ''); }
async function webhookSecret() { return process.env.STRIPE_WEBHOOK_SECRET || String(await store().getSetting('stripe_webhook_secret', '') || ''); }
async function checkoutState() {
  const key = await stripeKey();
  const on = String(await store().getSetting('blessed_checkout', '') || '') === 'live';
  if (!key) return { open: false, why: 'no Stripe key saved yet' };
  if (!on) return { open: false, why: 'checkout not switched on (blessed_checkout)' };
  if (!(await webhookSecret())) return { open: false, why: 'no Stripe webhook secret saved, so a paid order could not be confirmed' };
  return { open: true };
}

function form(obj, prefix = '', out = []) {
  for (const [k, v] of Object.entries(obj)) {
    const key = prefix ? `${prefix}[${k}]` : k;
    if (v && typeof v === 'object') form(v, key, out);
    else if (v !== undefined && v !== null) out.push(`${encodeURIComponent(key)}=${encodeURIComponent(String(v))}`);
  }
  return out.join('&');
}
async function stripe(path, body) {
  const key = await stripeKey();
  const res = await httpFetch(STRIPE + path, {
    method: 'POST', headers: { authorization: `Bearer ${key}`, 'content-type': 'application/x-www-form-urlencoded' },
    body: form(body), signal: AbortSignal.timeout(30000),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(`Stripe ${res.status}: ${String((data.error && data.error.message) || 'refused').slice(0, 200)}`);
  return data;
}

// Browser says which product / variant / how many; everything else (price, name, picture) is ours.
async function startCheckout({ product, variant, from, qty }, base) {
  const st = await checkoutState();
  if (!st.open) { const e = new Error("checkout isn't open yet"); e.status = 503; throw e; }
  if (!(await shopOn())) { const e = new Error("checkout isn't open yet"); e.status = 503; throw e; }
  const items = await products();
  const p = items.find((x) => x.id === String(product || ''));
  if (!p) { const e = new Error('that product isn\'t in the shop'); e.status = 400; throw e; }
  const hits = p.variants.filter((x) => x.id === Number(variant) && (!from || x.product === String(from)));
  const v = hits.length === 1 ? hits[0] : null; // ambiguous (same variant in two products, no product named) = refuse
  if (!v) { const e = new Error('that size / color isn\'t available'); e.status = 400; throw e; }
  const n = (qty === undefined || qty === null || qty === '') ? 1 : Math.floor(Number(qty));
  if (!(n >= 1 && n <= MAX_QTY)) { const e = new Error(`quantity 1-${MAX_QTY}`); e.status = 400; throw e; }
  const name = [p.title, v.color, v.size].filter(Boolean).join(' — ');
  const s = await stripe('/checkout/sessions', {
    mode: 'payment',
    success_url: `${base}?order=thanks#shop`,
    cancel_url: `${base}#shop`,
    'shipping_address_collection[allowed_countries][0]': 'US',
    line_items: { 0: { quantity: n, price_data: { currency: 'usd', unit_amount: v.price, product_data: { name: name.slice(0, 250), ...(p.images[0] ? { images: { 0: p.images[0] } } : {}) } } } },
    metadata: { site: 'blessed', product: v.product, variant: v.id, qty: n },
  });
  if (!s || !/^https:\/\/checkout\.stripe\.com\//.test(String(s.url || ''))) throw new Error('Stripe gave no checkout page');
  return s.url;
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

const clean = (v, n = 120) => String(v == null ? '' : v).replace(/[\u0000-\u001f\u007f]/g, ' ').trim().slice(0, n);
function addressFrom(s) {
  const ship = (s.shipping_details || (s.collected_information && s.collected_information.shipping_details) || {});
  const a = ship.address || (s.customer_details && s.customer_details.address) || {};
  const name = clean(ship.name || (s.customer_details && s.customer_details.name) || '');
  const [first, ...rest] = name.split(/\s+/);
  return {
    first_name: first || 'Customer', last_name: rest.join(' ') || '-', email: clean(s.customer_details && s.customer_details.email, 160),
    phone: clean(s.customer_details && s.customer_details.phone, 40), country: clean(a.country, 2), region: clean(a.state, 40),
    address1: clean(a.line1), address2: clean(a.line2), city: clean(a.city, 60), zip: clean(a.postal_code, 20),
  };
}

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

// One Printify order per paid session, ever: the session id is claimed in app_settings before the call.
// app_settings values are strings: the order list is kept as JSON. An unreadable list throws (never
// read as empty, which could place a second order for a session already done).
async function readOrders() {
  const raw = await store().getSetting('blessed_orders', '');
  if (raw && typeof raw === 'object') return raw;
  if (!raw) return {};
  const v = JSON.parse(String(raw));
  if (!v || typeof v !== 'object' || Array.isArray(v)) throw new Error('blessed_orders is not an object');
  return v;
}
const writeOrders = (o) => store().setSetting('blessed_orders', JSON.stringify(o));
const inFlight = new Set();
async function onPaid(session) {
  const id = clean(session.id, 200);
  const md = session.metadata || {};
  if (!id || md.site !== 'blessed' || session.payment_status !== 'paid') return 'ignored';
  if (inFlight.has(id)) return 'duplicate';
  inFlight.add(id);
  try {
    let orders;
    try { orders = await readOrders(); } catch (e) {
      console.error('blessed shop failed: reading the order list:', e.message);
      await tell(`⚠️ Blessed Visionary sale on your website (Stripe ${id.slice(-8)}), but I couldn't read the order list, so I did NOT place the Printify order (to never place it twice). It needs checking by hand.`);
      return 'failed';
    }
    if (orders[id]) return 'duplicate';
    orders[id] = { at: Date.now(), state: 'creating', product: clean(md.product, 40), variant: Number(md.variant), qty: Number(md.qty) || 1, paid: session.amount_total };
    await writeOrders(orders);
    const save = async (patch) => {
      try { const cur = await readOrders(); cur[id] = { ...(cur[id] || orders[id]), ...patch }; await writeOrders(cur); }
      catch (e) { console.error('blessed shop failed: saving order state:', e.message); }
    };
    const paid = `$${(Number(session.amount_total || 0) / 100).toFixed(2)}`;
    try {
      const shop = cache.shop || await pickShop();
      const qty = Math.min(MAX_QTY, Math.max(1, Math.floor(Number(md.qty) || 1)));
      const r = await pf().api('POST', `/shops/${shop.id}/orders.json`, {
        external_id: id, label: `Blessed Visionary site ${id.slice(-8)}`,
        line_items: [{ product_id: clean(md.product, 40), variant_id: Number(md.variant), quantity: qty }],
        shipping_method: 1, send_shipping_notification: true, address_to: addressFrom(session),
      });
      await save({ state: 'on hold in Printify', printify: r && r.id });
      await tell(`👕 Blessed Visionary sale on your website: ${paid} paid.\nPrintify order ${r && r.id ? r.id : '(no id returned)'} is waiting ON HOLD for you to approve in Printify; nothing is printed or charged by Printify until you do.`);
      return 'ordered';
    } catch (e) {
      await save({ state: 'failed', error: clean(e.message, 300) });
      console.error('blessed shop failed: creating the Printify order:', e.message);
      await tell(`⚠️ Blessed Visionary sale on your website (${paid} paid, Stripe ${id.slice(-8)}), but the Printify order did NOT go in: ${clean(e.message, 300)}. It needs placing by hand in Printify.`);
      return 'failed';
    }
  } finally { inFlight.delete(id); }
}

async function webhook(raw, header) {
  const secret = await webhookSecret();
  if (!verifyStripe(raw, header, secret)) return { status: 400, body: { error: 'bad signature' } };
  let ev; try { ev = JSON.parse(raw.toString('utf8')); } catch { return { status: 400, body: { error: 'bad body' } }; }
  if (ev && ev.type === 'checkout.session.completed' && ev.data && ev.data.object) {
    // Stripe retries until it hears 200: answer at once, place the order after.
    onPaid(ev.data.object).catch((e) => console.error('blessed shop failed:', e.message));
  }
  return { status: 200, body: { received: true } };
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
    const missB = (sh.backPrint || []).filter((c) => !lc(it.backs).includes(String(c).toLowerCase()));
    const has = [it.colors.length ? `colors ${it.colors.join(', ')}` : '', it.backs.length ? `back prints ${it.backs.join(', ')}` : ''].filter(Boolean).join('; ');
    const drafted = (c) => (cache.drafts || []).some((p) => hasAll(p.title, sh.match) && new RegExp(`\\b${String(c).replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\b`, 'i').test(p.title));
    const miss = [...missC.map((c) => `${c}`), ...missB.map((c) => `${c} back print${drafted(c) ? ' (made as a draft, not published yet)' : ''}`)];
    return `- ${sh.title}: on the site${has ? ` (${has})` : ''}${miss.length ? `; NOT in Printify yet: ${miss.join(', ')}` : ''}`;
  });
  for (const it of items.filter((x) => x.auto)) lines.push(`- ${it.title}: on the site, found in Printify by itself (not in shirts.json; colors ${it.colors.join(', ') || 'none'})`);
  const hidden = cache.hidden || [];
  if (hidden.length) lines.push(`Live in Printify but NOT on the site, because the title doesn't say which Blessed Visionary design it is (look at each one's mockup; if it is one of his shirts, add its id under that shirt's "printify" in server/site-blessed/shirts.json or rename it in Printify):\n${hidden.map((p) => `  · "${p.title}" (${p.id})`).join('\n')}`);
  const drafts = cache.drafts || [];
  if (drafts.length) lines.push(`Made in Printify as DRAFTS, kept off the site until they're published ([PRINTIFY_PUBLISH: shop | id], his tap):\n${drafts.map((p) => `  · "${p.title}" (${p.id})`).join('\n')}`);
  const count = (k) => items.filter((x) => (x.kind || 'shirt') === k).length;
  lines.push(`Shirts on the site: ${count('shirt')}. Hoodies: ${count('hoodie')}. Phone cases: ${count('case')}. Accessories: ${count('accessory')}. (A kind with none live in Printify isn't on the page at all; it shows by itself once one is.)`);
  const ck = await checkoutState().catch(() => ({ open: false, why: 'unknown' }));
  return `BLESSED_SHOP: the shop on the Blessed Visionary site is ${on ? 'ON (showing)' : 'OFF (hidden)'}, read live from ${shop}.\n${lines.join('\n')}\nCheckout: ${ck.open ? 'open' : `closed (${ck.why}), so the button on each one says "Order this" and sends him an order request through the contact form instead of taking a card`}.`;
}
async function shopTag(arg, { persona = 'jarvis', asked = '', depth = 0 } = {}) {
  if (!SHOP_WHO.includes(persona)) return 'BLESSED_SHOP: not yours — ask J.A.R.V.I.S. or A.R.A.';
  const a = String(arg || '').trim().toLowerCase();
  if (!a || a === 'status') return statusText();
  if (a !== 'on' && a !== 'off') return 'BLESSED_SHOP: use [BLESSED_SHOP] for status, or [BLESSED_SHOP: on] / [BLESSED_SHOP: off].';
  const no = `BLESSED_SHOP: not changed — ${a === 'off' ? 'hiding' : 'showing'} the shop needs his own words this turn telling you to. Ask him once if he wants it.`;
  if (depth > 1 || !require('./ownerWords').own(asked)) return no;
  const action = a === 'off' ? 'hide (take down) the shirt shop on the Blessed Visionary website' : 'show (put up) the shirt shop on the Blessed Visionary website';
  if (!(await require('./intentJudge').orders('blessed shop', asked, action))) return no;
  await store().setSetting('blessed_shop', a);
  _reset();
  return `BLESSED_SHOP: ✓ the shop on the Blessed Visionary site is now ${a === 'on' ? 'ON (showing)' : 'OFF (hidden)'}.`;
}
const BLESSED_SHOP_TOOLS = ' - [BLESSED_SHOP] (J.A.R.V.I.S., A.R.A.) — the shop on the Blessed Visionary website: whether it shows, which shirts, colors and back prints are on it (read live from his Printify shop 27648841) and which he named that aren\'t in Printify yet. [BLESSED_SHOP: off] hides it, [BLESSED_SHOP: on] shows it again (his own words only). The site shows his existing Printify products; never create new ones for it on your own. A missing colorway of an existing shirt he asks for is made with [PRINTIFY_COLORWAY] as a draft, which stays off the site until published.';

module.exports = { kindOf, sizeAllowed, sortSizes, fillVariantImages, unlisted, notShown, designKey, shopTag, statusText, BLESSED_SHOP_TOOLS, DEFAULT_SHOP, pickShop, readOrders, products, publicProducts, shopOn, catalog, parseNote, attach, productsFor, merge, NOTE_TITLE, shape, isBlessed, stripHtml, checkoutState, startCheckout, verifyStripe, webhook, onPaid, addressFrom, form, _setFetch, _reset, CACHE_MS };
