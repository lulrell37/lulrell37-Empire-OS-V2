// Renders one design of each kind and checks the file exists and has the exact pixel size.
// Needs Chrome: CHROME_PATH, else the server's @sparticuz/chromium download. Fonts are fetched once.
const fs = require('fs');
const os = require('os');
const path = require('path');
const assert = require('assert');
const dr = require('../designRender');
const media = require('../telegramMedia');

(async () => {
  // tag parsing and wiring
  const p = dr.parseDesignArg('post | Grand Opening | Saturday 10 AM | Empire Digital | note | more');
  assert.strictEqual(p.kind, 'post'); assert.strictEqual(p.fields.headline, 'Grand Opening');
  assert.strictEqual(p.fields.notes, 'note | more');
  assert(media.MEDIA_TAGS.has('DESIGN'));
  assert.deepStrictEqual(media.mediaFromTags([{ name: 'DESIGN', arg: 'post | Hi' }]), [{ name: 'DESIGN', arg: 'post | Hi' }]);
  assert.strictEqual(dr.kindOf('Instagram'), 'post'); assert.strictEqual(dr.kindOf('nope'), null);
  // brand note
  const br = dr.parseBrand('Primary: #112233\nAccent: #FFAA00\nLogo https://x.test/logo.png', 'Acme');
  assert.strictEqual(br.navy, '#112233'); assert.strictEqual(br.gold, '#FFAA00'); assert.strictEqual(br.logo, 'https://x.test/logo.png');
  assert.strictEqual(dr.parseBrand('no colors here', 'Z').gold, '#D4AF37');
  await assert.rejects(() => dr.renderDesign('mug', { headline: 'x' }), /unknown design kind/);
  await assert.rejects(() => dr.renderDesign('post', {}), /headline/);

  const out = path.join(os.tmpdir(), 'design-test-out'); fs.mkdirSync(out, { recursive: true });
  const brandInfo = dr.parseBrand('', 'Empire Digital');
  for (const kind of Object.keys(dr.KINDS)) {
    const k = dr.KINDS[kind];
    const r = await dr.renderDesign(kind, { headline: 'Websites that win', subtext: 'Fast, clean, built for local business', brand: 'Empire Digital', notes: 'Call today; Free quote; Waldorf, MD' }, { brandInfo });
    const f = path.join(out, `${kind}.png`); fs.writeFileSync(f, r.png);
    const s = dr.pngSize(fs.readFileSync(f));
    assert(fs.existsSync(f) && s, `${kind}: no file`);
    assert.strictEqual(`${s.w}x${s.h}`, `${k.w}x${k.h}`, `${kind} size`);
    console.log(`ok ${kind} ${s.w}x${s.h} ${r.png.length} bytes -> ${f}`);
  }
  console.log('design render: all good');
})().catch((e) => { console.error('FAIL', e); process.exit(1); });
