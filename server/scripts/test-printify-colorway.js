// [PRINTIFY_COLORWAY] (server/printify.js) + pngRecolor: the gray-head Basic Tee is an exact copy of the green-head one
// with only the back design recolored, made as a DRAFT, never published, never made twice. HTTP and the database are mocked.
const assert = require('assert');
const path = require('path');
const crypto = require('crypto');
const zlib = require('zlib');
const root = path.join(__dirname, '..');
const settings = {};
const stub = (f, exports) => { const p = require.resolve(path.join(root, f)); require.cache[p] = { id: p, filename: p, loaded: true, exports }; };
stub('syncStore.js', { getSetting: async (k, d) => (k in settings ? settings[k] : d), setSetting: async (k, v) => { settings[k] = v; }, newId: () => crypto.randomBytes(8).toString('hex') });
stub('db.js', { query: async () => ({ rows: [] }) });
process.env.PRINTIFY_TOKEN = 'tok_' + 'x'.repeat(30);
const P = require('../printify');
const R = require('../pngRecolor');

// ---- pngRecolor ----------------------------------------------------------------------------------
const GREEN = [61, 180, 90]; const PINK = [224, 122, 122]; const BLUE = [40, 80, 220];
function design(key, w = 40, h = 30) {
  const px = Buffer.alloc(w * h * 4);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const i = (y * w + x) * 4;
    let c = [0, 0, 0]; let a = 0;
    if (x < 10) { c = key; a = 255; } // the head
    else if (x < 20) { c = [255, 255, 255]; a = 255; } // white lettering
    else if (x < 25) { c = key.map((k, j) => Math.round(0.5 * k + 0.5 * 255)); a = 255; } // anti-aliased key/white edge
    else if (x < 30) { c = key; a = 90; } // soft transparent edge
    else if (x < 35) { c = BLUE; a = 255; } // another color in the design
    else { c = [0, 0, 0]; a = 0; } // transparent
    px[i] = c[0]; px[i + 1] = c[1]; px[i + 2] = c[2]; px[i + 3] = a;
  }
  return R.encodeRGBA(w, h, px);
}
const at = (d, x, y) => { const i = (y * d.width + x) * 4; return [...d.rgba.subarray(i, i + 4)]; };
(async () => {
  for (const key of [GREEN, PINK]) {
    const src = design(key);
    const r = R.recolor(src, 'gray');
    assert.strictEqual(r.to, '#9a9a9a');
    assert.strictEqual(r.from, R.toHex(key), 'the accent is found');
    const d = R.decodeRGBA(r.png);
    assert.deepStrictEqual(at(d, 2, 2), [154, 154, 154, 255], 'the head is gray');
    assert.deepStrictEqual(at(d, 12, 2), [255, 255, 255, 255], 'white lettering untouched');
    const e = at(d, 22, 2); assert.ok(Math.abs(e[0] - e[1]) <= 1 && Math.abs(e[1] - e[2]) <= 1 && e[0] > 154 && e[0] < 255, 'the edge stays a gray/white mix');
    assert.deepStrictEqual(at(d, 27, 2), [154, 154, 154, 90], 'alpha kept on soft edges');
    assert.deepStrictEqual(at(d, 32, 2), [...BLUE, 255], 'another color is left alone');
    assert.deepStrictEqual(at(d, 37, 2), [0, 0, 0, 0], 'transparent stays transparent');
    assert.strictEqual(d.width, 40); assert.strictEqual(d.height, 30);
  }
  assert.deepStrictEqual(R.decodeRGBA(R.recolor(design(GREEN), '#808080').png).rgba.subarray(0, 4), Buffer.from([128, 128, 128, 255]), 'hex targets');
  assert.throws(() => R.recolor(design(GREEN), 'mauve-ish'), /isn't a color/);
  assert.throws(() => R.recolor(Buffer.from('not a png'), 'gray'), /not a PNG/);
  // all white/black design: nothing to change, an error, never a silent copy
  const flat = Buffer.alloc(10 * 10 * 4, 255); assert.throws(() => R.recolor(R.encodeRGBA(10, 10, flat), 'gray'), /no colored artwork/);
  // every row filter type decodes (Sub / Up / Average / Paeth written by a real encoder): ImageMagick-style file built here
  {
    const w = 6; const h = 5; const bpp = 4; const stride = w * bpp; const img = Buffer.alloc(stride * h);
    for (let i = 0; i < img.length; i += 4) { img[i] = GREEN[0] + (i % 7); img[i + 1] = GREEN[1]; img[i + 2] = GREEN[2] - (i % 5); img[i + 3] = 255; }
    const raw = Buffer.alloc((stride + 1) * h);
    const paeth = (a, b, c) => { const p = a + b - c; const pa = Math.abs(p - a); const pb = Math.abs(p - b); const pc = Math.abs(p - c); return pa <= pb && pa <= pc ? a : pb <= pc ? b : c; };
    for (let y = 0; y < h; y++) {
      const f = y % 5; raw[y * (stride + 1)] = f;
      for (let i = 0; i < stride; i++) {
        const x = img[y * stride + i]; const a = i >= bpp ? img[y * stride + i - bpp] : 0; const b = y ? img[(y - 1) * stride + i] : 0; const c = y && i >= bpp ? img[(y - 1) * stride + i - bpp] : 0;
        const pred = f === 0 ? 0 : f === 1 ? a : f === 2 ? b : f === 3 ? (a + b) >> 1 : paeth(a, b, c);
        raw[y * (stride + 1) + 1 + i] = (x - pred) & 255;
      }
    }
    const sig = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
    const ch = (t, d) => { const l = Buffer.alloc(4); l.writeUInt32BE(d.length); const td = Buffer.concat([Buffer.from(t), d]); const c = Buffer.alloc(4); c.writeUInt32BE(R.crc32(td)); return Buffer.concat([l, td, c]); };
    const ihdr = Buffer.alloc(13); ihdr.writeUInt32BE(w, 0); ihdr.writeUInt32BE(h, 4); ihdr[8] = 8; ihdr[9] = 6;
    const z = zlib.deflateSync(raw); const png = Buffer.concat([sig, ch('IHDR', ihdr), ch('pHYs', Buffer.from([0, 0, 11, 19, 0, 0, 11, 19, 1])), ch('IDAT', z.subarray(0, 5)), ch('IDAT', z.subarray(5)), ch('IEND', Buffer.alloc(0))]);
    const dec = R.decodeRGBA(png); assert.ok(dec.rgba.equals(img), 'every filter type decodes');
    const out = R.recolor(png, 'gray');
    assert.ok(R.readChunks(out.png).chunks.some((c) => c.type === 'pHYs'), 'print resolution (pHYs) kept');
    const o = R.decodeRGBA(out.png).rgba; for (let i = 0; i < o.length; i += 4) assert.ok(Math.abs(o[i] - o[i + 2]) <= 8, 'all gray');
  }
  // palette PNG: the palette entry changes
  {
    const sig = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
    const ch = (t, d) => { const l = Buffer.alloc(4); l.writeUInt32BE(d.length); const td = Buffer.concat([Buffer.from(t), d]); const c = Buffer.alloc(4); c.writeUInt32BE(R.crc32(td)); return Buffer.concat([l, td, c]); };
    const ihdr = Buffer.alloc(13); ihdr.writeUInt32BE(4, 0); ihdr.writeUInt32BE(1, 4); ihdr[8] = 8; ihdr[9] = 3;
    const pal = Buffer.from([...GREEN, 255, 255, 255, 0, 0, 0]);
    const png = Buffer.concat([sig, ch('IHDR', ihdr), ch('PLTE', pal), ch('tRNS', Buffer.from([255, 255, 0])), ch('IDAT', zlib.deflateSync(Buffer.from([0, 0, 0, 1, 2]))), ch('IEND', Buffer.alloc(0))]);
    const out = R.recolor(png, 'gray');
    const p2 = R.readChunks(out.png).chunks.find((c) => c.type === 'PLTE').data;
    assert.deepStrictEqual([...p2], [154, 154, 154, 255, 255, 255, 0, 0, 0]);
  }

  // ---- [PRINTIFY_COLORWAY] ---------------------------------------------------------------------
  const SHOP = { id: 27648841, title: 'Noir Zodiac Co.' };
  const OPTS = [{ name: 'Colors', type: 'color', values: [{ id: 2, title: 'Black' }, { id: 1, title: 'White' }] }, { name: 'Sizes', type: 'size', values: [{ id: 10, title: 'S' }, { id: 11, title: 'M' }] }];
  const SRC = {
    id: 'green1', title: 'Blessed Visionary Black Tee', description: 'Line-drawn head.', tags: ['T-shirts'], blueprint_id: 6, print_provider_id: 99,
    options: OPTS, print_details: { print_on_side: 'off' },
    variants: [{ id: 12124, title: 'Black / S', price: 2499, is_enabled: true, options: [2, 10] }, { id: 12125, title: 'Black / M', price: 2599, is_enabled: true, options: [2, 11] }, { id: 12100, title: 'White / S', price: 2499, is_enabled: false, options: [1, 10] }],
    print_areas: [{ variant_ids: [12124, 12125, 12100], placeholders: [
      { position: 'front', images: [{ id: 'bvlogo', x: 0.71, y: 0.27, scale: 0.21, angle: 0, src: 'https://pfy.example/bv.png' }] },
      { position: 'back', images: [{ id: 'headgreen', x: 0.5, y: 0.33, scale: 0.62, angle: 0 }] },
    ] }],
  };
  let uploadW = 40; let createFails = false;
  let products = [SRC, { id: 'pink1', title: 'Blessed Visionary White Basic' }];
  const calls = []; let uploads = 0; let made = null;
  const json = (o) => ({ ok: true, status: 200, headers: { get: () => null }, text: async () => JSON.stringify(o) });
  P._setFetch(async (url, opt = {}) => {
    calls.push({ url, method: opt.method || 'GET', body: opt.body && JSON.parse(opt.body) });
    if (url === 'https://pfy.example/head-green.png') return { ok: true, status: 200, headers: { get: () => null }, arrayBuffer: async () => design(GREEN) };
    const p = url.replace('https://api.printify.com/v1', ''); const m = opt.method || 'GET';
    if (m === 'GET' && p === '/shops.json') return json([SHOP]);
    if (m === 'GET' && p === `/shops/${SHOP.id}/products/green1.json`) return json(SRC);
    if (m === 'GET' && /\/shops\/27648841\/products\/nope\.json/.test(p)) return { ok: false, status: 404, headers: { get: () => null }, text: async () => '{"message":"not found"}' };
    if (m === 'GET' && p.startsWith(`/shops/${SHOP.id}/products.json`)) return json({ data: products, last_page: 1 });
    if (m === 'GET' && p === '/uploads/headgreen.json') return json({ id: 'headgreen', preview_url: 'https://pfy.example/head-green.png', width: uploadW, height: 30, mime_type: 'image/png' });
    if (m === 'POST' && p === '/uploads/images.json') { uploads++; return json({ id: `up${uploads}` }); }
    if (m === 'POST' && /\/publish\.json$/.test(p)) return json({});
    if (m === 'POST' && p === `/shops/${SHOP.id}/products.json` && createFails) return { ok: false, status: 400, headers: { get: () => null }, text: async () => '{"message":"bad"}' };
    if (m === 'POST' && p === `/shops/${SHOP.id}/products.json`) { made = JSON.parse(opt.body); return json({ id: 'gray1', ...made }); }
    return { ok: false, status: 404, headers: { get: () => null }, text: async () => '{"message":"unexpected"}' };
  });
  const ARG = '27648841 | green1 | Blessed Visionary Basic Tee Gray Head | gray | Black';
  let r = await P.tag('PRINTIFY_COLORWAY', ARG, { persona: 'jarvis' });
  assert.match(r, /DRAFT created[\s\S]*product gray1/, r);
  assert.match(r, /NOT published/);
  assert.match(r, /#3db45a → #9a9a9a/);
  assert.strictEqual(made.blueprint_id, 6); assert.strictEqual(made.print_provider_id, 99);
  assert.deepStrictEqual(made.variants, [{ id: 12124, price: 2499, is_enabled: true }, { id: 12125, price: 2599, is_enabled: true }], 'Black only, same prices');
  assert.deepStrictEqual(made.print_areas[0].variant_ids, [12124, 12125]);
  const [front, back] = made.print_areas[0].placeholders;
  assert.deepStrictEqual(front, { position: 'front', images: [{ id: 'bvlogo', x: 0.71, y: 0.27, scale: 0.21, angle: 0 }] }, 'the front is the same image, same place');
  assert.deepStrictEqual(back, { position: 'back', images: [{ id: 'up1', x: 0.5, y: 0.33, scale: 0.62, angle: 0 }] }, 'the back is the recolored upload at the same place and size');
  assert.deepStrictEqual(made.tags, ['T-shirts']); assert.deepStrictEqual(made.print_details, { print_on_side: 'off' }); assert.strictEqual(made.description, 'Line-drawn head.');
  const up = calls.find((c) => /uploads\/images\.json/.test(c.url));
  const sent = R.decodeRGBA(Buffer.from(up.body.contents, 'base64'));
  assert.deepStrictEqual(at(sent, 2, 2), [154, 154, 154, 255], 'what was uploaded is the gray head');
  assert.ok(!calls.some((c) => /publish/.test(c.url)), 'never published');
  assert.ok(!calls.some((c) => c.url === 'https://pfy.example/bv.png'), 'the front design is not downloaded or changed');
  const drafts = JSON.parse(settings.printify_drafts);
  assert.deepStrictEqual(drafts.map((d) => [d.id, d.title]), [['gray1', 'Blessed Visionary Basic Tee Gray Head']], 'one entry: the title marker became the id');
  // made twice: refused, names the one that exists
  products = [...products, { id: 'gray1', title: 'Blessed Visionary Basic Tee  gray head' }];
  const nBefore = calls.length;
  r = await P.tag('PRINTIFY_COLORWAY', ARG, { persona: 'ara' });
  assert.match(r, /already exists[\s\S]*gray1/); assert.ok(!calls.slice(nBefore).some((c) => c.method === 'POST'));
  products = products.filter((p) => p.id !== 'gray1');
  // bad inputs make nothing
  assert.match(await P.tag('PRINTIFY_COLORWAY', '27648841 | green1 | X | puce', { persona: 'jarvis' }), /isn't a color[\s\S]*Nothing was made/);
  assert.match(await P.tag('PRINTIFY_COLORWAY', '27648841 | green1 | X2 | gray | Red', { persona: 'jarvis' }), /no enabled variant[\s\S]*Nothing was made/);
  assert.match(await P.tag('PRINTIFY_COLORWAY', '27648841 | green1 | X3 | gray | Black | sleeve', { persona: 'jarvis' }), /no design on its sleeve[\s\S]*Nothing was made/);
  assert.match(await P.tag('PRINTIFY_COLORWAY', '27648841 | green1', { persona: 'jarvis' }), /needs:/);
  assert.match(await P.tag('PRINTIFY_COLORWAY', '27648841 | nope | X4 | gray', { persona: 'jarvis' }), /failed: Printify 404/);
  assert.match(await P.tag('PRINTIFY_COLORWAY', ARG, { persona: 'haven' }), /not yours/);
  assert.strictEqual(JSON.parse(settings.printify_drafts).length, 1, 'failed tries record no draft');
  assert.ok(P.NAMES.has('PRINTIFY_COLORWAY') && /PRINTIFY_COLORWAY/.test(P.PRINTIFY_TOOLS));
  // a smaller preview than the original upload is refused: nothing made
  uploadW = 4500; let before = uploads;
  assert.match(await P.tag('PRINTIFY_COLORWAY', '27648841 | green1 | X5 | gray | Black', { persona: 'jarvis' }), /refusing to print a smaller copy/);
  assert.strictEqual(uploads, before); uploadW = 40;
  // Printify refuses the product: the title marker is taken back off, the draft list is as it was
  createFails = true;
  assert.match(await P.tag('PRINTIFY_COLORWAY', '27648841 | green1 | X6 | gray | Black', { persona: 'jarvis' }), /failed: Printify 400/);
  createFails = false;
  assert.deepStrictEqual(JSON.parse(settings.printify_drafts).map((d) => d.title), ['Blessed Visionary Basic Tee Gray Head']);
  // two at once: the second is refused, only one product made
  const nMade = calls.filter((c) => c.method === 'POST' && /products\.json$/.test(c.url)).length;
  const both = await Promise.all([P.tag('PRINTIFY_COLORWAY', '27648841 | green1 | Y1 | gray | Black', { persona: 'jarvis' }), P.tag('PRINTIFY_COLORWAY', '27648841 | green1 | Y1 | gray | Black', { persona: 'jarvis' })]);
  assert.ok(both.filter((t) => /DRAFT created/.test(t)).length === 1 && both.some((t) => /being made right now/.test(t)));
  assert.strictEqual(calls.filter((c) => c.method === 'POST' && /products\.json$/.test(c.url)).length, nMade + 1);
  await P.clearDraft('', 'Y1');
  // publishing (his tap) takes it off the draft list, so the site shows it
  await P.runPublish({ shop: SHOP.id, product: 'gray1', title: 'Blessed Visionary Basic Tee Gray Head' });
  assert.deepStrictEqual(JSON.parse(settings.printify_drafts), []);
  console.log('printify colorway: all checks passed');
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
