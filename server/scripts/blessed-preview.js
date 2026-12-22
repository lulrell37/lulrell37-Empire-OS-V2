#!/usr/bin/env node
// Builds a static preview of the Blessed Visionary site (server/site-blessed) into
// docs/preview/blessed-visionary/, so Mr. Burrus can open the site in a browser before it ships
// (owner, 2026-12-19: "give me a link so I can just look at it instead of photos").
//
// The page files are copied as they are. The shop's api/products is a snapshot made with the
// SAME code the server uses (server/blessedShop.js: catalog, productsFor, merge, attach), from his
// live Printify products and S.C.R.I.B.E.'s description note, so the shirts look exactly as they
// will once the site is live. Checkout stays closed and no Etsy links (as on the server's default).
// The preview page carries a "Preview" ribbon and its forms say they are a preview (nothing is sent).
// docs/ is outside server/, so the live server never serves or downloads it, and (like server/) it never starts an APK build.
//
// Usage: PRINTIFY_TOKEN=… node server/scripts/blessed-preview.js [--products file.json] [--note note.txt]
//   --products: Printify products JSON (an array) instead of reading Printify
//   --note: the description note's text instead of none (shirts.json's copy is used then)
//   --live file.json: the live server's own /blessed/api/products answer (what the site shows now, made by the
//     server from Printify with the token only it holds); each colorway's photo is filled in from its mockups
//     (fillVariantImages), exactly as the server does once this code is live
const fs = require('fs');
const path = require('path');

const ROOT = path.join(__dirname, '..', '..');
const SRC = path.join(ROOT, 'server', 'site-blessed');
const OUT = path.join(ROOT, 'docs', 'preview', 'blessed-visionary');
const SHOP = require(path.join(ROOT, 'server', 'blessedShop.js'));
const SINGLE = path.join(ROOT, 'docs', 'preview', 'blessed-visionary.html');
const COPY = ['index.html', 'styles.css', 'site.js'];
// His logo and tab icon are pictures (owner, 2026-12-20): copied as bytes, put inside the single page as data: addresses.
const PICS = { 'logo.jpg': 'image/jpeg', 'logo-square.jpg': 'image/jpeg', 'favicon.ico': 'image/x-icon', 'favicon-32.png': 'image/png',
  'favicon-192.png': 'image/png', 'apple-touch-icon.png': 'image/png' };
// His photos for the page's photo slots (photo-hero.jpg, photo-story.jpg, photo-look-1.jpg…), whichever are in the folder.
const photosIn = (dir) => fs.readdirSync(dir).filter((f) => /^photo-[a-z0-9-]+\.jpg$/.test(f)).sort();

// pointer-events:none: the ribbon sits over the bottom of the screen and must never take a tap meant for a button under it.
const RIBBON = '<div class="bv-preview" style="position:fixed;z-index:9999;left:0;right:0;bottom:0;padding:6px 10px;pointer-events:none;'
  + 'background:#111;color:#f5f0e6;font:500 12px/1.4 Inter,system-ui,sans-serif;text-align:center;opacity:.92">'
  + 'Preview of the Blessed Visionary site, not live yet. Forms here don\'t send anything.</div>';
// The forms post to api/form, which a static preview doesn't have: answer "preview" instead of failing.
const FORM_STUB = '<script>(function(){var f=window.fetch;window.fetch=function(u,o){if(String(u)===\'api/form\')'
  + '{return Promise.resolve(new Response(JSON.stringify({error:\'this is only a preview, nothing was sent\'}),{status:400}));}'
  + 'return f.apply(this,arguments);};})();</script>';

function arg(name) { const i = process.argv.indexOf(name); return i > 0 ? process.argv[i + 1] : ''; }

async function printifyProducts(shopId) {
  const tok = String(process.env.PRINTIFY_TOKEN || '').trim();
  if (!tok) throw new Error('no PRINTIFY_TOKEN (or pass --products)');
  const out = [];
  for (let page = 1; page <= 4; page++) {
    const res = await fetch(`https://api.printify.com/v1/shops/${shopId}/products.json?limit=50&page=${page}`, {
      headers: { authorization: `Bearer ${tok}`, 'user-agent': 'EmpireOS-preview' }, signal: AbortSignal.timeout(30000),
    });
    if (!res.ok) throw new Error(`Printify ${res.status}`);
    const r = await res.json();
    const data = Array.isArray(r) ? r : (Array.isArray(r.data) ? r.data : []);
    out.push(...data);
    if (data.length < 50 || (r.last_page && page >= r.last_page)) break;
  }
  return out;
}

// The page the browser gets: same as the server's, plus the ribbon and the form stub.
function previewHtml(html) {
  if (!/<\/body>/i.test(html) || !/<script src="site\.js"><\/script>/.test(html)) throw new Error('index.html changed shape: no </body> or site.js script');
  return html
    .replace('<script src="site.js"></script>', `${FORM_STUB}\n<script src="site.js"></script>`)
    .replace(/<\/body>/i, `${RIBBON}\n</body>`)
    .replace(/<head>/i, '<head>\n<meta name="robots" content="noindex, nofollow">');
}

// One self-contained page (styles, script, pictures and the shirt snapshot all inside), so any host
// that serves a single HTML file shows the whole site: no other file to fetch, nothing cross-origin.
function picUri(buf, type) { return `data:${type};base64,${Buffer.from(buf).toString('base64')}`; }
function singleFile(html, files, products) {
  const need = ['styles.css', 'site.js'];
  for (const f of need) if (typeof files[f] !== 'string' || !files[f]) throw new Error(`single file: ${f} missing`);
  for (const f of Object.keys(PICS)) if (html.includes(`"${f}"`) && !(Buffer.isBuffer(files[f]) && files[f].length)) throw new Error(`single file: ${f} missing`);
  if (!products || !Array.isArray(products.items) || !products.items.length) throw new Error('single file: no shirts in the snapshot');
  if (!html.includes('<link rel="stylesheet" href="styles.css">') || !html.includes('<script src="site.js"></script>')) {
    throw new Error('index.html changed shape: no styles.css link or site.js script');
  }
  const safe = (t) => String(t).replace(/<\/(script|style)/gi, '<\\/$1');
  const data = JSON.stringify({ items: products.items, checkout: false }).replace(/</g, '\\u003c');
  const photos = Object.fromEntries(Object.keys(files).filter((f) => /^photo-/.test(f)).map((f) => [f, picUri(files[f], 'image/jpeg')]));
  const shop = `<script>window.BV_PHOTOS=${JSON.stringify(photos)};(function(){var d=${data};var f=window.fetch;window.fetch=function(u,o){if(String(u)==='api/products')`
    + `{return Promise.resolve(new Response(JSON.stringify(d),{status:200,headers:{'content-type':'application/json'}}));}`
    + 'return f.apply(this,arguments);};})();</script>';
  let out = html
    .replace('<link rel="stylesheet" href="styles.css">', () => `<style>\n${safe(files['styles.css'])}\n</style>`)
    .replace('<script src="site.js"></script>', () => `${shop}\n<script>\n${safe(files['site.js'])}\n</script>`);
  for (const [f, type] of Object.entries(PICS)) if (Buffer.isBuffer(files[f])) out = out.split(`"${f}"`).join(`"${picUri(files[f], type)}"`);
  if (/(src|href)="(?!https?:|data:|#|mailto:)[^"]+"/.test(out)) throw new Error('single file: a page file is still linked');
  return out;
}

function snapshot(all, noteText) {
  const shirts = SHOP.catalog();
  const copy = SHOP.attach(shirts, noteText ? SHOP.parseNote(noteText) : null);
  const items = shirts
    .map((sh) => SHOP.merge(sh, SHOP.productsFor(sh, all), copy.get(sh.key) || String(sh.description || '')))
    .concat(SHOP.unlisted(shirts, all).map((u) => SHOP.merge(u.sh, u.prods, u.copy))) // a hoodie, a phone case… as the server lists them
    .filter(Boolean)
    .map((x) => ({ ...x, etsy: '' }));
  return { items, checkout: false, fromNote: copy.size };
}

// The live server's api/products answer → the snapshot. Only fields the page reads, only Printify https pictures,
// never a cost; checkout closed and no Etsy link, as in every preview.
const okImg = (u) => /^https:\/\/images(-api)?\.printify\.com\//i.test(String(u || ''));
function fromLive(body) {
  // Sizes stop at XL here too (the live server may still be on code from before the cap): the variants, sizes, colors
  // and prices are worked out again from the variants that are left, with the server's own rule (SHOP.sizeAllowed).
  const items = (body && Array.isArray(body.items) ? body.items : []).map((x) => {
    const variants = (x.variants || []).filter((v) => SHOP.sizeAllowed(v.size))
      .map((v) => ({ id: v.id, price: v.price, title: v.title, color: v.color, size: v.size, product: v.product,
        ...(v.back ? { back: v.back } : {}), ...(okImg(v.image) ? { image: v.image } : {}) }));
    if (!variants.length) return null;
    const prices = variants.map((v) => Number(v.price)).filter((n) => n > 0);
    const uniq = (k) => [...new Set(variants.map((v) => v[k]).filter(Boolean))];
    const keep = (list, have) => (list || []).filter((c) => have.includes(c)).concat(have.filter((c) => !(list || []).includes(c)));
    return SHOP.fillVariantImages({
      id: String(x.id), title: String(x.title), kind: x.kind || SHOP.kindOf(x), description: String(x.description || ''),
      images: (x.images || []).filter(okImg), price: Math.min(...prices), priceMax: Math.max(...prices),
      colors: keep(x.colors, uniq('color')), backs: keep(x.backs, uniq('back')), sizes: SHOP.sortSizes(uniq('size')),
      variants, etsy: '',
    });
  }).filter(Boolean);
  return { items, checkout: false, fromNote: 0 };
}

// docs/preview/blessed-visionary.html from the files just built (or already built: --single).
function writeSingle() {
  const files = {};
  for (const f of COPY) files[f] = fs.readFileSync(path.join(OUT, f), 'utf8');
  for (const f of Object.keys(PICS)) if (fs.existsSync(path.join(OUT, f))) files[f] = fs.readFileSync(path.join(OUT, f));
  for (const f of photosIn(OUT)) files[f] = fs.readFileSync(path.join(OUT, f));
  const products = JSON.parse(fs.readFileSync(path.join(OUT, 'api', 'products'), 'utf8'));
  fs.writeFileSync(SINGLE, singleFile(files['index.html'], files, products));
  console.log(`single page: ${path.relative(ROOT, SINGLE)} (${products.items.length} items inside)`);
}

async function main() {
  if (process.argv.includes('--single')) return writeSingle();
  let snap;
  if (arg('--live')) snap = fromLive(JSON.parse(fs.readFileSync(arg('--live'), 'utf8')));
  else {
    const all = arg('--products') ? JSON.parse(fs.readFileSync(arg('--products'), 'utf8')) : await printifyProducts(SHOP.DEFAULT_SHOP);
    const note = arg('--note') ? fs.readFileSync(arg('--note'), 'utf8') : '';
    snap = snapshot(all, note);
  }
  if (!snap.items.length) throw new Error('no shirt matched a Printify product: the shop would be empty');
  fs.rmSync(OUT, { recursive: true, force: true });
  fs.mkdirSync(path.join(OUT, 'api'), { recursive: true });
  for (const f of COPY) {
    const src = path.join(SRC, f);
    const body = fs.readFileSync(src, 'utf8');
    fs.writeFileSync(path.join(OUT, f), f === 'index.html' ? previewHtml(body) : body);
  }
  for (const f of [...Object.keys(PICS), ...photosIn(SRC)]) fs.copyFileSync(path.join(SRC, f), path.join(OUT, f));
  fs.writeFileSync(path.join(OUT, 'api', 'products'), JSON.stringify({ items: snap.items, checkout: false }, null, 1));
  writeSingle();
  console.log(`preview: ${snap.items.length} shirts (${snap.items.map((x) => x.title).join(', ')}); descriptions from the note: ${snap.fromNote}`);
}

if (require.main === module) main().catch((e) => { console.error('blessed preview failed:', e.message); process.exit(1); });
module.exports = { PICS, fromLive, previewHtml, snapshot, singleFile, SINGLE, RIBBON, FORM_STUB, OUT };
