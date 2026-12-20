// Recolor a PNG design's one accent color to another, keeping the line art exactly (owner, 2026-12-20: the
// gray-head Blessed Visionary Basic Tee is the pink / green head design in gray). Pure Node (zlib), no image
// library on the server. node server/scripts/test-png-recolor.js
//
// How: the design's accent color K is the most common strongly colored pixel. Every pixel that is K mixed with
// something neutral (white text, black, the transparent edge) is p = t·K + (1−t)·N, so its chroma (max − min) is
// t·chroma(K): the shift p + t·(G − K) turns it into t·G + (1−t)·N, the same mix with the new color. Neutral pixels
// (t = 0: white or black text) and pixels of another hue are left exactly as they were. Alpha is never touched.
const zlib = require('zlib');

const SIG = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
const MAX_PIXELS = 40e6; // 40 megapixels (a Gildan back print is ~4500 x 5400 = 24M); bigger is refused, never half done
const KEY_MIN_CHROMA = 40; // the accent must be a real color, not a near-gray
const HUE_TOL = 40; // degrees: pixels further than this from the accent's hue are another color and stay

const NAMED = { gray: '#9a9a9a', grey: '#9a9a9a', 'light gray': '#bdbdbd', 'light grey': '#bdbdbd', 'dark gray': '#6e6e6e', 'dark grey': '#6e6e6e', silver: '#c0c0c0', charcoal: '#4a4a4a' };
function parseColor(c) {
  const s = String(c || '').trim().toLowerCase();
  const hex = NAMED[s] || s;
  const m = hex.match(/^#?([0-9a-f]{6})$/);
  if (!m) return null;
  const n = parseInt(m[1], 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}
const toHex = (c) => `#${c.map((x) => x.toString(16).padStart(2, '0')).join('')}`;

// CRC-32 for the chunks we write.
const CRC = (() => { const t = new Uint32Array(256); for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; } return t; })();
function crc32(buf) { let c = 0xffffffff; for (let i = 0; i < buf.length; i++) c = CRC[(c ^ buf[i]) & 255] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; }
function chunk(type, data) {
  const len = Buffer.alloc(4); len.writeUInt32BE(data.length);
  const td = Buffer.concat([Buffer.from(type, 'latin1'), data]);
  const crc = Buffer.alloc(4); crc.writeUInt32BE(crc32(td));
  return Buffer.concat([len, td, crc]);
}

function readChunks(buf) {
  if (!Buffer.isBuffer(buf) || buf.length < 8 || !buf.subarray(0, 8).equals(SIG)) throw new Error('not a PNG file');
  const out = [];
  let o = 8;
  while (o + 8 <= buf.length) {
    const len = buf.readUInt32BE(o); const type = buf.toString('latin1', o + 4, o + 8);
    if (o + 12 + len > buf.length) throw new Error('the PNG is cut short');
    out.push({ type, data: buf.subarray(o + 8, o + 8 + len) });
    o += 12 + len;
    if (type === 'IEND') break;
  }
  const ihdr = out[0] && out[0].type === 'IHDR' ? out[0].data : null;
  if (!ihdr) throw new Error('the PNG has no header');
  return { chunks: out, width: ihdr.readUInt32BE(0), height: ihdr.readUInt32BE(4), depth: ihdr[8], colorType: ihdr[9], interlace: ihdr[12] };
}

function paeth(a, b, c) { const p = a + b - c; const pa = Math.abs(p - a); const pb = Math.abs(p - b); const pc = Math.abs(p - c); return pa <= pb && pa <= pc ? a : pb <= pc ? b : c; }
// In place: raw = height rows of [filter byte][stride bytes]; afterwards every filter byte is 0.
function unfilter(raw, height, stride, bpp) {
  const line = stride + 1;
  if (raw.length < line * height) throw new Error('the PNG image data is cut short');
  for (let y = 0; y < height; y++) {
    const o = y * line; const f = raw[o]; const p = o - line;
    if (f > 4) throw new Error(`the PNG uses an unknown row filter (${f})`);
    for (let i = 1; i <= stride; i++) {
      const a = i > bpp ? raw[o + i - bpp] : 0;
      const b = y ? raw[p + i] : 0;
      const c = y && i > bpp ? raw[p + i - bpp] : 0;
      let v = raw[o + i];
      if (f === 1) v += a; else if (f === 2) v += b; else if (f === 3) v += (a + b) >> 1; else if (f === 4) v += paeth(a, b, c);
      raw[o + i] = v & 255;
    }
    raw[o] = 0;
  }
}

function hueOf(r, g, b) {
  const mx = Math.max(r, g, b); const mn = Math.min(r, g, b); const d = mx - mn;
  if (!d) return 0;
  let h = mx === r ? ((g - b) / d) % 6 : mx === g ? (b - r) / d + 2 : (r - g) / d + 4;
  h *= 60; return h < 0 ? h + 360 : h;
}
const hueDist = (a, b) => { const d = Math.abs(a - b) % 360; return d > 180 ? 360 - d : d; };

// Shift one pixel set (RGB at offsets i, i+1, i+2 every `step`) from key K to target G. Returns pixels changed.
function shift(px, start, end, step, K, G) {
  const cK = Math.max(...K) - Math.min(...K); const hK = hueOf(...K);
  const d = [G[0] - K[0], G[1] - K[1], G[2] - K[2]];
  let n = 0;
  for (let i = start; i < end; i += step) {
    const r = px[i]; const g = px[i + 1]; const b = px[i + 2];
    const c = Math.max(r, g, b) - Math.min(r, g, b);
    if (c < 4) continue; // neutral (white / black text, gray): untouched
    if (hueDist(hueOf(r, g, b), hK) > HUE_TOL) continue; // another color: untouched
    const t = Math.min(1, c / cK);
    px[i] = Math.max(0, Math.min(255, Math.round(r + t * d[0])));
    px[i + 1] = Math.max(0, Math.min(255, Math.round(g + t * d[1])));
    px[i + 2] = Math.max(0, Math.min(255, Math.round(b + t * d[2])));
    n++;
  }
  return n;
}

// recolor(pngBuffer, target, { from }) → { png, from: '#rrggbb', to: '#rrggbb', changed, width, height }
function recolor(png, target, { from } = {}) {
  const G = Array.isArray(target) ? target : parseColor(target);
  if (!G) throw new Error(`"${target}" isn't a color I know (use gray, light gray, dark gray, or #rrggbb)`);
  const info = readChunks(png);
  const { width, height, depth, colorType, interlace, chunks } = info;
  if (!width || !height) throw new Error('the PNG is empty');
  if (width * height > MAX_PIXELS) throw new Error(`the design is ${width}x${height}, too big to recolor here (max ${MAX_PIXELS / 1e6} megapixels)`);
  if (depth !== 8) throw new Error(`the PNG is ${depth}-bit; only 8-bit designs can be recolored`);
  if (interlace) throw new Error('the PNG is interlaced; only plain PNGs can be recolored');
  if (colorType === 0 || colorType === 4) throw new Error('the design is grayscale: there is no color in it to change');
  const forced = from ? (Array.isArray(from) ? from : parseColor(from)) : null;
  if (from && !forced) throw new Error(`"${from}" isn't a color I know`);

  if (colorType === 3) {
    const pi = chunks.findIndex((c) => c.type === 'PLTE');
    if (pi < 0) throw new Error('the palette PNG has no palette');
    const pal = Buffer.from(chunks[pi].data);
    // tRNS gives per-entry alpha; count how many pixels use each entry so the accent is the most used color.
    const trns = (chunks.find((c) => c.type === 'tRNS') || {}).data;
    const raw = zlib.inflateSync(Buffer.concat(chunks.filter((c) => c.type === 'IDAT').map((c) => c.data)));
    unfilter(raw, height, width, 1);
    const use = new Uint32Array(256);
    for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) use[raw[y * (width + 1) + 1 + x]]++;
    const bins = new Map();
    for (let e = 0; e * 3 + 2 < pal.length; e++) {
      if (trns && e < trns.length && trns[e] < 128) continue;
      const r = pal[e * 3]; const g = pal[e * 3 + 1]; const b = pal[e * 3 + 2];
      if (Math.max(r, g, b) - Math.min(r, g, b) < 60 || !use[e]) continue;
      const k = ((r >> 3) << 10) | ((g >> 3) << 5) | (b >> 3);
      const v = bins.get(k) || [0, 0, 0, 0]; v[0] += use[e]; v[1] += r * use[e]; v[2] += g * use[e]; v[3] += b * use[e]; bins.set(k, v);
    }
    let best = null; for (const v of bins.values()) if (!best || v[0] > best[0]) best = v;
    const K = forced || (best && [Math.round(best[1] / best[0]), Math.round(best[2] / best[0]), Math.round(best[3] / best[0])]);
    if (!K || Math.max(...K) - Math.min(...K) < KEY_MIN_CHROMA) throw new Error('found no colored artwork in the design to change');
    const changed = shift(pal, 0, pal.length - 2, 3, K, G);
    if (!changed) throw new Error('nothing in the design matched its accent color');
    const out = [SIG];
    for (let i = 0; i < chunks.length; i++) out.push(i === pi ? chunk('PLTE', pal) : chunk(chunks[i].type, chunks[i].data));
    return { png: Buffer.concat(out), from: toHex(K), to: toHex(G), changed, width, height };
  }

  if (colorType !== 2 && colorType !== 6) throw new Error(`the PNG color type ${colorType} isn't supported`);
  const bpp = colorType === 6 ? 4 : 3;
  const stride = width * bpp;
  const raw = zlib.inflateSync(Buffer.concat(chunks.filter((c) => c.type === 'IDAT').map((c) => c.data)));
  unfilter(raw, height, stride, bpp);
  // Pixels live in rows behind a (now 0) filter byte: recolor row by row.
  let K = forced;
  if (!K) {
    // The accent: the most common strongly colored, mostly opaque pixel (5-bit bins), averaged inside its bin.
    // One pass over the whole image (filter bytes are 0, so skip them by row).
    const bins = new Map(); let best = null;
    for (let y = 0; y < height; y++) {
      const o = y * (stride + 1) + 1;
      for (let i = o; i < o + stride; i += bpp) {
        if (bpp === 4 && raw[i + 3] < 128) continue;
        const r = raw[i]; const g = raw[i + 1]; const b = raw[i + 2];
        if (Math.max(r, g, b) - Math.min(r, g, b) < 60) continue;
        const k = ((r >> 3) << 10) | ((g >> 3) << 5) | (b >> 3);
        let e = bins.get(k); if (!e) { e = [0, 0, 0, 0]; bins.set(k, e); }
        e[0]++; e[1] += r; e[2] += g; e[3] += b;
      }
    }
    for (const e of bins.values()) if (!best || e[0] > best[0]) best = e;
    K = best && [Math.round(best[1] / best[0]), Math.round(best[2] / best[0]), Math.round(best[3] / best[0])];
  }
  if (!K || Math.max(...K) - Math.min(...K) < KEY_MIN_CHROMA) throw new Error('found no colored artwork in the design to change');
  let changed = 0;
  for (let y = 0; y < height; y++) { const o = y * (stride + 1) + 1; changed += shift(raw, o, o + stride, bpp, K, G); }
  if (!changed) throw new Error('nothing in the design matched its accent color');
  const idat = zlib.deflateSync(raw, { level: 6 });
  const out = [SIG]; let wrote = false;
  for (const c of chunks) {
    if (c.type === 'IDAT') { if (!wrote) { out.push(chunk('IDAT', idat)); wrote = true; } continue; }
    out.push(chunk(c.type, c.data));
  }
  return { png: Buffer.concat(out), from: toHex(K), to: toHex(G), changed, width, height };
}

// A plain RGBA PNG from raw pixels (tests, previews).
function encodeRGBA(width, height, rgba) {
  const stride = width * 4; const raw = Buffer.alloc((stride + 1) * height);
  for (let y = 0; y < height; y++) rgba.copy(raw, y * (stride + 1) + 1, y * stride, (y + 1) * stride);
  const ihdr = Buffer.alloc(13); ihdr.writeUInt32BE(width, 0); ihdr.writeUInt32BE(height, 4); ihdr[8] = 8; ihdr[9] = 6;
  return Buffer.concat([SIG, chunk('IHDR', ihdr), chunk('IDAT', zlib.deflateSync(raw)), chunk('IEND', Buffer.alloc(0))]);
}
// Decode to RGBA (tests).
function decodeRGBA(png) {
  const { width, height, depth, colorType, interlace, chunks } = readChunks(png);
  if (depth !== 8 || interlace || ![2, 6].includes(colorType)) throw new Error('decodeRGBA: only 8-bit RGB/RGBA');
  const bpp = colorType === 6 ? 4 : 3; const stride = width * bpp;
  const raw = zlib.inflateSync(Buffer.concat(chunks.filter((c) => c.type === 'IDAT').map((c) => c.data)));
  unfilter(raw, height, stride, bpp);
  const out = Buffer.alloc(width * height * 4);
  for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) {
    const s = y * (stride + 1) + 1 + x * bpp; const d = (y * width + x) * 4;
    out[d] = raw[s]; out[d + 1] = raw[s + 1]; out[d + 2] = raw[s + 2]; out[d + 3] = bpp === 4 ? raw[s + 3] : 255;
  }
  return { width, height, rgba: out };
}

module.exports = { recolor, parseColor, toHex, encodeRGBA, decodeRGBA, readChunks, crc32, MAX_PIXELS };
