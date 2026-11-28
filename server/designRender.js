// S.E.L.E.N.E.'s design renderer: [DESIGN: kind | headline | subtext | brand | notes]
// makes a FINISHED design (exact text, real fonts, fixed layout) by rendering an
// HTML/CSS template in headless Chromium and screenshotting it. No AI image-gen:
// whatever text she writes is the text on the picture.
//
// Kinds: post 1080x1080, story 1080x1920, flyer 1080x1350, banner 1200x628,
// logo 1024x1024 (transparent PNG). Default look is the Empire OS palette (dark
// navy/charcoal + gold/white); a Drive note "Brand — <business>" can supply
// colors (#hex) and a logo URL, and never blocks the render when it's missing.
// Fonts (Anton, Bebas Neue, Montserrat) are fetched once into $TMPDIR/empire-bin/fonts
// like the clip-caption font, and fall back to system fonts if the fetch fails.
// Chrome: CHROME_PATH, else the same @sparticuz/chromium build browserAgent.js uses.
// `node server/scripts/test-design-render.js`.

const fs = require('fs');
const os = require('os');
const path = require('path');
const { spawn } = require('child_process');

const KINDS = {
  post: { w: 1080, h: 1080, label: 'post' },
  story: { w: 1080, h: 1920, label: 'story' },
  flyer: { w: 1080, h: 1350, label: 'flyer' },
  banner: { w: 1200, h: 628, label: 'banner' },
  logo: { w: 1024, h: 1024, label: 'logo', transparent: true },
};
const ALIASES = { instagram: 'post', square: 'post', ig: 'post', reel: 'story', stories: 'story', poster: 'flyer', cover: 'banner', facebook: 'banner', header: 'banner', twitter: 'banner', linkedin: 'banner' };

const DEFAULT_BRAND = { name: 'Empire OS', navy: '#0B1426', charcoal: '#1A1F2B', gold: '#D4AF37', white: '#FFFFFF', logo: '' };

const FONT_DIR = path.join(os.tmpdir(), 'empire-bin', 'fonts');
const GF = 'https://github.com/google/fonts/raw/main/ofl';
const FONTS = [
  ['Anton-Regular.ttf', `${GF}/anton/Anton-Regular.ttf`],
  ['BebasNeue-Regular.ttf', `${GF}/bebasneue/BebasNeue-Regular.ttf`],
  ['Montserrat-VF.ttf', `${GF}/montserrat/Montserrat%5Bwght%5D.ttf`],
];

let fontsReady = null;
function ensureFonts() {
  if (!fontsReady) {
    fontsReady = (async () => {
      fs.mkdirSync(FONT_DIR, { recursive: true });
      const have = {};
      for (const [file, url] of FONTS) {
        const f = path.join(FONT_DIR, file);
        try {
          if (!fs.existsSync(f) || fs.statSync(f).size < 1000) {
            const res = await fetch(url, { signal: AbortSignal.timeout(30000) });
            if (!res.ok) throw new Error(`${res.status}`);
            fs.writeFileSync(f, Buffer.from(await res.arrayBuffer()));
          }
          have[file] = f;
        } catch (e) { console.error(`design font ${file} fetch failed: ${e.message}`); }
      }
      return have;
    })().catch((e) => { fontsReady = null; console.error('design fonts failed:', e.message); return {}; });
  }
  return fontsReady;
}

const esc = (s) => String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const HEX = /^#(?:[0-9a-f]{3}|[0-9a-f]{6})$/i;
const okHex = (c, d) => (HEX.test(String(c || '').trim()) ? String(c).trim() : d);

function kindOf(raw) {
  const k = String(raw || '').trim().toLowerCase();
  if (KINDS[k]) return k;
  if (ALIASES[k]) return ALIASES[k];
  return null;
}

// "Brand — <business>" Drive note: lines like "navy: #0B1426", "gold: #D4AF37" or any
// #hex in order (primary, accent), plus a logo image URL. Missing note = defaults.
function parseBrand(text, name) {
  const b = { ...DEFAULT_BRAND, name: name || DEFAULT_BRAND.name };
  const t = String(text || '');
  const named = (re) => { const m = re.exec(t); return m ? m[1] : null; };
  b.navy = okHex(named(/(?:primary|background|navy|dark)[^#\n]*?(#[0-9a-f]{3,6})\b/i), b.navy);
  b.gold = okHex(named(/(?:accent|secondary|gold|highlight)[^#\n]*?(#[0-9a-f]{3,6})\b/i), b.gold);
  if (!/(primary|background|navy|dark)[^#\n]*#/i.test(t) || !/(accent|secondary|gold|highlight)[^#\n]*#/i.test(t)) {
    const hexes = (t.match(/#(?:[0-9a-f]{6}|[0-9a-f]{3})\b/gi) || []);
    if (!/(primary|background|navy|dark)[^#\n]*#/i.test(t) && hexes[0]) b.navy = hexes[0];
    if (!/(accent|secondary|gold|highlight)[^#\n]*#/i.test(t) && hexes[1]) b.gold = hexes[1];
  }
  const logo = /(https?:\/\/[^\s)]+\.(?:png|jpe?g|svg|webp))/i.exec(t);
  if (logo) b.logo = logo[1];
  b.charcoal = mix(b.navy, '#FFFFFF', 0.08);
  return b;
}
function rgb(h) {
  let s = h.replace('#', '');
  if (s.length === 3) s = s.split('').map((c) => c + c).join('');
  return [0, 2, 4].map((i) => parseInt(s.slice(i, i + 2), 16));
}
function mix(a, b, t) {
  const A = rgb(a), B = rgb(b);
  return `#${A.map((v, i) => Math.round(v + (B[i] - v) * t).toString(16).padStart(2, '0')).join('')}`;
}

async function loadBrand(name) {
  if (!name) return { ...DEFAULT_BRAND };
  try {
    const note = await Promise.race([
      require('./google').readDriveNote(`Brand — ${name}`),
      new Promise((r) => setTimeout(() => r(null), 8000)),
    ]);
    return note ? parseBrand(note.text, name) : { ...DEFAULT_BRAND, name };
  } catch { return { ...DEFAULT_BRAND, name }; }
}

// --- templates (one per kind) -----------------------------------------------

const wrap = (t) => esc(t).replace(/\n/g, '<br>');

function baseCss(k, b, fonts) {
  const ff = (name, file, extra = '') => (fonts[file] ? `@font-face{font-family:'${name}';src:url('file://${fonts[file]}');${extra}}` : '');
  return `${ff('Anton', 'Anton-Regular.ttf')}${ff('Bebas Neue', 'BebasNeue-Regular.ttf')}${ff('Montserrat', 'Montserrat-VF.ttf', 'font-weight:100 900;')}
*{margin:0;padding:0;box-sizing:border-box}
html,body{width:${k.w}px;height:${k.h}px;overflow:hidden;background:${k.transparent ? 'transparent' : b.navy}}
body{font-family:'Montserrat','Helvetica Neue',Arial,sans-serif;color:${b.white};position:relative}
.head{font-family:'Anton','Bebas Neue','Impact','Arial Narrow',sans-serif;text-transform:uppercase;line-height:1.02;letter-spacing:.01em}
.sub{font-weight:500;line-height:1.35}
.gold{color:${b.gold}}
.bar{background:${b.gold};height:8px;width:140px}
.brand{font-family:'Bebas Neue','Anton',sans-serif;letter-spacing:.18em;text-transform:uppercase;color:${b.gold}}
.logo{max-height:84px;max-width:260px;object-fit:contain}
.bg{position:absolute;inset:0;background:radial-gradient(circle at 85% 8%,${mix(b.navy, b.gold, 0.22)} 0,transparent 55%),linear-gradient(160deg,${b.navy} 0%,${b.charcoal} 100%)}
.frame{position:absolute;inset:36px;border:3px solid ${b.gold};opacity:.55}
.col{position:absolute;display:flex;flex-direction:column}`;
}

// Biggest font size that keeps the headline inside its box (pure arithmetic, no DOM).
function fit(text, boxW, boxH, max, min, charW = 0.5, lh = 1.04) {
  const words = String(text).toUpperCase().split(/\s+/).filter(Boolean);
  for (let s = max; s >= min; s -= 2) {
    const perLine = Math.max(1, Math.floor(boxW / (s * charW)));
    let lines = 1, cur = 0;
    for (const w of words) {
      const n = w.length;
      if (cur === 0) cur = n;
      else if (cur + 1 + n <= perLine) cur += 1 + n;
      else { lines++; cur = n; }
    }
    if (lines * s * lh <= boxH) return s;
  }
  return min;
}

const logoImg = (b) => (b.logo ? `<img class="logo" src="${esc(b.logo)}">` : '');
const brandRow = (b) => `<div style="display:flex;align-items:center;gap:20px">${logoImg(b)}<div class="brand" style="font-size:34px">${esc(b.name)}</div></div>`;

function tplPost(f, b, css) {
  const k = KINDS.post, hs = fit(f.headline, 880, 520, 150, 56), hasSub = !!f.subtext;
  return `<style>${css}</style><div class="bg"></div><div class="frame"></div>
<div class="col" style="left:90px;top:90px;right:90px">${brandRow(b)}</div>
<div class="col" style="left:90px;right:90px;top:200px;bottom:${hasSub ? 250 : 130}px;justify-content:center">
<div class="bar" style="margin-bottom:34px"></div><div class="head" style="font-size:${hs}px">${wrap(f.headline)}</div></div>
${hasSub ? `<div class="col sub" style="left:90px;right:90px;bottom:90px;font-size:36px;color:#E8E8EE">${wrap(f.subtext)}</div>` : ''}`;
}
function tplStory(f, b, css) {
  const hs = fit(f.headline, 900, 760, 190, 70), hasSub = !!f.subtext;
  return `<style>${css}</style><div class="bg"></div><div class="frame" style="inset:60px"></div>
<div class="col" style="left:90px;top:180px;right:90px">${brandRow(b)}</div>
<div class="col" style="left:90px;right:90px;top:420px;bottom:${hasSub ? 520 : 300}px;justify-content:center">
<div class="bar" style="margin-bottom:44px;width:180px"></div><div class="head" style="font-size:${hs}px">${wrap(f.headline)}</div></div>
${hasSub ? `<div class="col sub" style="left:90px;right:90px;bottom:260px;font-size:44px;color:#E8E8EE">${wrap(f.subtext)}</div>` : ''}
<div class="col" style="left:90px;right:90px;bottom:150px;font-size:28px;font-weight:700;letter-spacing:.12em;text-transform:uppercase" ><span class="gold">${esc(f.notes || '')}</span></div>`;
}
function tplFlyer(f, b, css) {
  const hs = fit(f.headline, 900, 480, 170, 60), hasSub = !!f.subtext;
  const details = String(f.notes || '').split(/\s*(?:\n|;|\|)\s*/).map((s) => s.trim()).filter(Boolean).slice(0, 6);
  return `<style>${css}</style><div class="bg"></div>
<div style="position:absolute;left:0;right:0;top:0;height:14px;background:${b.gold}"></div>
<div class="col" style="left:80px;top:70px;right:80px">${brandRow(b)}</div>
<div class="col" style="left:80px;right:80px;top:200px;height:520px;justify-content:center"><div class="head" style="font-size:${hs}px">${wrap(f.headline)}</div></div>
<div class="col" style="left:80px;right:80px;top:740px"><div class="bar" style="margin-bottom:28px"></div>
${hasSub ? `<div class="sub" style="font-size:38px;color:#E8E8EE;margin-bottom:34px">${wrap(f.subtext)}</div>` : ''}
${details.map((d) => `<div style="font-size:32px;font-weight:700;margin:8px 0;padding-left:26px;border-left:6px solid ${b.gold}">${esc(d)}</div>`).join('')}</div>
<div style="position:absolute;left:0;right:0;bottom:0;height:90px;background:${b.gold};color:${b.navy};display:flex;align-items:center;justify-content:center" class="brand"><span style="color:${b.navy};font-size:36px">${esc(b.name)}</span></div>`;
}
function tplBanner(f, b, css) {
  const hs = fit(f.headline, 760, 300, 110, 40), hasSub = !!f.subtext;
  return `<style>${css}</style><div class="bg"></div>
<div style="position:absolute;left:0;top:0;bottom:0;width:14px;background:${b.gold}"></div>
<div class="col" style="left:70px;top:48px;right:70px">${brandRow(b)}</div>
<div class="col" style="left:70px;right:70px;top:130px;bottom:${hasSub ? 130 : 60}px;justify-content:center"><div class="head" style="font-size:${hs}px">${wrap(f.headline)}</div></div>
${hasSub ? `<div class="col sub" style="left:70px;right:70px;bottom:50px;font-size:28px;color:#E8E8EE">${wrap(f.subtext)}</div>` : ''}`;
}
function tplLogo(f, b, css) {
  const text = f.headline, hs = fit(text, 760, 300, 210, 70, 0.52);
  return `<style>${css}</style>
<div class="col" style="inset:0;align-items:center;justify-content:center;text-align:center">
<div style="width:760px;padding:70px 0;border-top:10px solid ${b.gold};border-bottom:10px solid ${b.gold}">
<div class="head" style="font-size:${hs}px;color:${b.white};text-shadow:0 0 0 ${b.white}">${wrap(text)}</div>
${f.subtext ? `<div class="brand" style="font-size:44px;margin-top:26px">${esc(f.subtext)}</div>` : ''}</div></div>`;
}
const TEMPLATES = { post: tplPost, story: tplStory, flyer: tplFlyer, banner: tplBanner, logo: tplLogo };

// --- render -------------------------------------------------------------------

function pngSize(buf) {
  if (buf.length < 24 || buf.readUInt32BE(0) !== 0x89504e47) return null;
  return { w: buf.readUInt32BE(16), h: buf.readUInt32BE(20) };
}

async function chromeExe() {
  if (process.env.CHROME_PATH) return { exe: process.env.CHROME_PATH, libs: [] };
  return require('./browserAgent').chromePath();
}

function runChrome(exe, libs, args, ms = 60000) {
  return new Promise((resolve, reject) => {
    const p = spawn(exe, args, {
      stdio: ['ignore', 'ignore', 'pipe'],
      env: { ...process.env, LD_LIBRARY_PATH: [...libs, process.env.LD_LIBRARY_PATH].filter(Boolean).join(':') },
    });
    let err = '';
    p.stderr.on('data', (c) => { err = (err + c).slice(-1500); });
    const t = setTimeout(() => { try { p.kill('SIGKILL'); } catch {} reject(new Error('design render timed out')); }, ms);
    p.on('error', (e) => { clearTimeout(t); reject(e); });
    p.on('close', (code) => { clearTimeout(t); code === 0 ? resolve(err) : reject(new Error(`chrome exited ${code}: ${err.slice(-300)}`)); });
  });
}

// renderDesign(kind, { headline, subtext, brand, notes }, { brandInfo }) -> { png, kind, width, height, name }
async function renderDesign(kind, fields = {}, opts = {}) {
  const key = kindOf(kind);
  if (!key) throw new Error(`unknown design kind "${kind}" — use post, story, flyer, banner or logo`);
  const f = { headline: String(fields.headline || '').trim(), subtext: String(fields.subtext || '').trim(), brand: String(fields.brand || '').trim(), notes: String(fields.notes || '').trim() };
  if (!f.headline) throw new Error('a design needs a headline');
  if (f.headline.length > 200 || f.subtext.length > 400) throw new Error('headline or subtext too long for a design');
  const k = KINDS[key];
  const b = opts.brandInfo || await loadBrand(f.brand);
  const fonts = await ensureFonts();
  const html = `<!doctype html><html><head><meta charset="utf-8"></head><body>${TEMPLATES[key](f, b, baseCss(k, b, fonts))}</body></html>`;
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'empire-design-'));
  try {
    const htmlFile = path.join(dir, 'design.html');
    const out = path.join(dir, 'design.png');
    fs.writeFileSync(htmlFile, html);
    const { exe, libs } = await chromeExe();
    await runChrome(exe, libs, ['--no-sandbox', '--disable-gpu', '--disable-dev-shm-usage', '--no-first-run', '--hide-scrollbars',
      '--headless=new', '--force-device-scale-factor=1', '--allow-file-access-from-files', '--virtual-time-budget=4000',
      `--user-data-dir=${path.join(dir, 'profile')}`,
      ...(k.transparent ? ['--default-background-color=00000000'] : []),
      `--window-size=${k.w},${k.h}`, `--screenshot=${out}`, `file://${htmlFile}`]);
    let png = fs.readFileSync(out);
    let size = pngSize(png);
    if (!size) throw new Error('chrome produced no PNG');
    if (size.w !== k.w || size.h !== k.h) { // new headless can add window chrome height; crop to exact size
      const { spawnSync } = require('child_process');
      const r = spawnSync(require('ffmpeg-static'), ['-y', '-i', out, '-vf', `crop=${k.w}:${k.h}:0:0`, path.join(dir, 'fit.png')]);
      if (r.status !== 0) throw new Error(`design came out ${size.w}x${size.h}, wanted ${k.w}x${k.h}`);
      png = fs.readFileSync(path.join(dir, 'fit.png')); size = pngSize(png);
      if (!size || size.w !== k.w || size.h !== k.h) throw new Error(`design came out ${size && size.w}x${size && size.h}, wanted ${k.w}x${k.h}`);
    }
    return { png, kind: key, width: k.w, height: k.h, name: `Design — ${key} — ${f.headline.replace(/\s+/g, ' ').slice(0, 60)}` };
  } finally { fs.rmSync(dir, { recursive: true, force: true }); }
}

// "kind | headline | subtext | brand | notes" -> fields
function parseDesignArg(arg) {
  const [kind, headline, subtext, brand, ...rest] = String(arg || '').split('|').map((s) => s.trim());
  return { kind, fields: { headline, subtext, brand, notes: rest.join(' | ') } };
}

// The media-tag entry point: render, upload to Drive (never blocks the send), return what to send.
async function designFromTag(arg) {
  const { kind, fields } = parseDesignArg(arg);
  const r = await renderDesign(kind, fields);
  let drive = null;
  try {
    if (await require('./google').googleLinked()) {
      const tmp = path.join(os.tmpdir(), `design-${Date.now()}.png`);
      fs.writeFileSync(tmp, r.png);
      try { drive = await require('./google').driveUploadFile(tmp, `${r.name}.png`, 'image/png'); } finally { fs.rmSync(tmp, { force: true }); }
    }
  } catch (e) { console.error(`design drive upload failed: ${e.message}`); }
  return { ...r, drive, caption: `${r.name}${drive ? `\nDrive: ${drive.link}` : ''}`.slice(0, 1000) };
}

const DESIGN_TOOLS = ` PICK THE RIGHT TOOL: [ARTWORK] = real creative pieces (concept art, logos, mockups, brand visuals, illustrations; quality over speed). [DESIGN] = templated, text-heavy graphics (posts, covers, flyers, headlines) with your exact words. [GENERATE_IMAGE] = quick generic pictures.
 - [ARTWORK: prompt | style | aspect] — real finished art from the best image model (OpenAI gpt-image-1, then xAI, then the free one). style = free text ('oil painting', 'flat vector logo', 'cinematic concept art'), aspect = square (default), portrait or landscape. It goes to him as a photo captioned with which model made it. Don't use "|" inside a field.
 - [DESIGN: kind | headline | subtext | brand | notes] — a FINISHED design with your exact words, real fonts and a fixed layout (not an AI picture). kind = post (1080x1080), story (1080x1920), flyer (1080x1350, notes = detail lines separated by ; ), banner (1200x628) or logo (1024x1024 transparent PNG). brand = the business name: its colors and logo come from the Drive note "Brand — <business>" when there is one, else the Empire OS look (navy and gold). It goes to him as a photo and is saved to Drive as "Design — kind — headline". Use it for anything with text on it; [ARTWORK] for real finished art, [GENERATE_IMAGE] only for quick loose pictures. Don't use "|" inside a field.`;

module.exports = { KINDS, renderDesign, designFromTag, parseDesignArg, parseBrand, kindOf, pngSize, fit, DESIGN_TOOLS };
