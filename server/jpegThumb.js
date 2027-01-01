// A tiny grey picture of a JPEG (COLS x ROWS cells, 0-255), so server/liveEyes.js can tell whether the camera's view changed without
// paying for a look each time. Pure code, no dependency and no child process (the server is a 2 GB machine): only the brightness of
// each 8x8 block is worked out, the rest is read past. Baseline JPEG, which is what Android and iOS write; anything else -> null,
// and the caller treats that as "changed".
const COLS = 16, ROWS = 16;
const MAX_SIDE = 8192;

function huff(bits, vals) { // canonical codes -> lookup by length: [minCode, maxCode, firstIndex]
  const t = []; let code = 0, k = 0;
  for (let l = 1; l <= 16; l++) { const n = bits[l - 1]; t[l] = n ? [code, code + n - 1, k] : null; code = (code + n) << 1; k += n; }
  return { t, vals };
}

function thumb(buf) {
  try { return read(buf); } catch { return null; }
}

function read(b) {
  if (!b || b.length < 100 || b[0] !== 0xff || b[1] !== 0xd8) return null;
  const qt = {}, dc = {}, ac = {}; let comps = null, W = 0, H = 0, restart = 0, p = 2;
  for (;;) {
    while (p < b.length && b[p] !== 0xff) p++;
    while (b[p] === 0xff) p++;
    const m = b[p++]; if (m === undefined || m === 0xd9) return null;
    if (m === 0x01 || (m >= 0xd0 && m <= 0xd7)) continue;
    const len = b.readUInt16BE(p), end = p + len; let i = p + 2;
    if (end > b.length) return null;
    if (m === 0xdb) while (i < end) { const x = b[i++], wide = x >> 4; qt[x & 15] = wide ? b.readUInt16BE(i) : b[i]; i += wide ? 128 : 64; } // only the DC step is needed
    else if (m === 0xc4) while (i < end) { const x = b[i++], bits = b.subarray(i, i + 16); let n = 0; for (const c of bits) n += c; (x >> 4 ? ac : dc)[x & 15] = huff(bits, b.subarray(i + 16, i + 16 + n)); i += 16 + n; }
    else if (m === 0xc0 || m === 0xc1) {
      if (b[i] !== 8) return null;
      H = b.readUInt16BE(i + 1); W = b.readUInt16BE(i + 3); const n = b[i + 5]; i += 6; comps = [];
      for (let c = 0; c < n; c++, i += 3) comps.push({ id: b[i], h: b[i + 1] >> 4, v: b[i + 1] & 15, q: b[i + 2], pred: 0 });
      if (!W || !H || W > MAX_SIDE || H > MAX_SIDE) return null;
    } else if (m >= 0xc2 && m <= 0xcf && m !== 0xc8 && m !== 0xcc) return null; // progressive, arithmetic…
    else if (m === 0xdd) restart = b.readUInt16BE(i);
    else if (m === 0xda) {
      const n = b[i++]; if (!comps || n !== comps.length) return null; // one interleaved scan, as every phone writes
      for (let c = 0; c < n; c++, i += 2) { const k = comps.find((x) => x.id === b[i]); k.dc = dc[b[i + 1] >> 4]; k.ac = ac[b[i + 1] & 15]; if (!k.dc || !k.ac) return null; }
      p = end; break;
    }
    p = end;
  }
  const hm = Math.max(...comps.map((c) => c.h)), vm = Math.max(...comps.map((c) => c.v));
  const mx = Math.ceil(W / (8 * hm)), my = Math.ceil(H / (8 * vm));
  const sum = new Float64Array(COLS * ROWS), cnt = new Uint32Array(COLS * ROWS);
  const Y = comps[0], bw = mx * Y.h, bh = my * Y.v, step = qt[Y.q] || 1;
  let acc = 0, nb = 0, done = false;
  const fill = () => { while (nb <= 16) { let x = p < b.length ? b[p] : -1; if (x === 0xff) { if (b[p + 1] === 0) p += 2; else x = -1; } else if (x >= 0) p++; if (x < 0) { done = true; x = 0; } acc = ((acc << 8) | x) >>> 0; nb += 8; } };
  const take = (n) => { if (!n) return 0; if (nb < n) fill(); const v = (acc >>> (nb - n)) & ((1 << n) - 1); nb -= n; return v; };
  const sym = (h) => { if (nb < 16) fill(); let code = 0; for (let l = 1; l <= 16; l++) { code = (acc >>> (nb - l)) & ((1 << l) - 1); const r = h.t[l]; if (r && code >= r[0] && code <= r[1]) { nb -= l; return h.vals[r[2] + code - r[0]]; } } throw new Error('bad code'); };
  let left = restart;
  for (let y = 0; y < my; y++) for (let x = 0; x < mx; x++) {
    if (restart && !left) { // the next restart marker: counters and predictions start over
      nb = 0; acc = 0; while (p < b.length - 1 && !(b[p] === 0xff && b[p + 1] >= 0xd0 && b[p + 1] <= 0xd7)) p++; p += 2; left = restart; done = false;
      for (const c of comps) c.pred = 0;
    }
    left--;
    for (const c of comps) for (let v = 0; v < c.v; v++) for (let h = 0; h < c.h; h++) {
      const s = sym(c.dc); let d = take(s); if (s && d < (1 << (s - 1))) d -= (1 << s) - 1; c.pred += d;
      for (let k = 1; k < 64;) { const rs = sym(c.ac), z = rs & 15; if (!z) { if (rs !== 0xf0) break; k += 16; continue; } k += (rs >> 4) + 1; take(z); }
      if (c === Y) { const cell = Math.min(ROWS - 1, Math.floor((y * Y.v + v) * ROWS / bh)) * COLS + Math.min(COLS - 1, Math.floor((x * Y.h + h) * COLS / bw)); sum[cell] += (c.pred * step) / 8 + 128; cnt[cell]++; }
    }
    if (done && nb < 0) return null;
  }
  const px = new Uint8Array(COLS * ROWS);
  for (let i = 0; i < px.length; i++) px[i] = cnt[i] ? Math.max(0, Math.min(255, Math.round(sum[i] / cnt[i]))) : 0;
  return { w: W, h: H, px };
}

// Did the view change? Overall brightness is taken out first, so the camera re-exposing on the same thing isn't a change. Either the
// whole picture moved on, or a part of it clearly did (something held up in front of the same background). On the keen side: a
// needless look costs half a second of a small model, a missed one leaves him talking about something that has gone.
const MEAN = 7, CELL = 24, CELLS = 0.02;
function changed(a, b) {
  if (!a || !b || a.w !== b.w || a.h !== b.h) return true;
  const n = a.px.length; let shift = 0;
  for (let i = 0; i < n; i++) shift += b.px[i] - a.px[i];
  shift /= n;
  let total = 0, big = 0;
  for (let i = 0; i < n; i++) { const d = Math.abs(b.px[i] - a.px[i] - shift); total += d; if (d > CELL) big++; }
  return total / n > MEAN || big / n > CELLS;
}

module.exports = { thumb, changed, COLS, ROWS };
