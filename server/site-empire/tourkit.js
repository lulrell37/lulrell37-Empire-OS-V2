// The modelling kit behind Tour the Empire (owner, 2026-12-19: "no cylinders, no boxes, no circles …
// it should look like an actual city"). Nothing here hands back a stock primitive: every piece is
// modelled from a footprint, a profile or a section — extruded footprints with setbacks and
// chamfers, molded cornice rings, hip / gable / mansard roofs lofted from their plan, walls with
// real openings cut in them, fluted columns, lattice steel, trees grown from noise. Units are metres.
import * as THREE from './vendor/three.module.min.js';

// ---------- randomness and noise (seeded, so the city is the same every visit) ----------
export function rng(seed) {
  let s = (seed >>> 0) % 2147483647 || 1;
  const r = () => { s = (s * 16807) % 2147483647; return (s - 1) / 2147483646; };
  r.range = (a, b) => a + r() * (b - a);
  r.int = (a, b) => Math.floor(a + r() * (b - a + 1));
  r.pick = (arr) => arr[Math.floor(r() * arr.length)];
  return r;
}
function hash3(x, y, z) {
  let h = (x * 374761393 + y * 668265263 + z * 1274126177) | 0;
  h = (h ^ (h >>> 13)) * 1274126177 | 0;
  return ((h ^ (h >>> 16)) >>> 0) / 4294967295;
}
export function noise3(x, y, z) {
  const xi = Math.floor(x), yi = Math.floor(y), zi = Math.floor(z);
  const xf = x - xi, yf = y - yi, zf = z - zi;
  const f = (t) => t * t * (3 - 2 * t);
  const u = f(xf), v = f(yf), w = f(zf);
  const L = (a, b, t) => a + (b - a) * t;
  const c = (dx, dy, dz) => hash3(xi + dx, yi + dy, zi + dz);
  return L(L(L(c(0, 0, 0), c(1, 0, 0), u), L(c(0, 1, 0), c(1, 1, 0), u), v), L(L(c(0, 0, 1), c(1, 0, 1), u), L(c(0, 1, 1), c(1, 1, 1), u), v), w);
}

// ---------- textures, painted once on canvases ----------
export function canvasTex(w, h, draw, { srgb = true } = {}) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c);
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = 8;
  return t;
}
// A texture whose UVs are metres: one tile covers tileW x tileH metres.
export function metres(t, tileW, tileH = tileW) { t.repeat.set(1 / tileW, 1 / tileH); return t; }

// Facade styles. Each is painted as a tile of cols x rows window bays, three ways: colour, relief
// (bump: a window is recessed, a sill stands out) and glow (which windows are lit tonight).
const STYLES = {
  glass: { cols: 8, rows: 8, bay: 1.6, floor: 4.0, lit: 0.3, warm: ['#cfe6ff', '#fff3d6', '#bcd8ff'] },
  deco: { cols: 8, rows: 8, bay: 2.3, floor: 3.9, lit: 0.55, warm: ['#ffd98a', '#ffe9b8', '#ffc870'] },
  lime: { cols: 8, rows: 8, bay: 3.0, floor: 3.6, lit: 0.5, warm: ['#ffd78f', '#ffe3ad', '#ffcd7a'] },
  brick: { cols: 8, rows: 8, bay: 2.8, floor: 3.3, lit: 0.55, warm: ['#ffcf7d', '#ffe0a6', '#ffbf66'] },
  brown: { cols: 8, rows: 8, bay: 2.9, floor: 3.4, lit: 0.5, warm: ['#ffcd80', '#ffdfa8', '#ffc06a'] },
  concrete: { cols: 8, rows: 8, bay: 3.2, floor: 3.7, lit: 0.45, warm: ['#f2f6ff', '#ffefcf', '#e6eeff'] },
  office: { cols: 8, rows: 8, bay: 2.0, floor: 3.8, lit: 0.46, warm: ['#e9f2ff', '#fff2d2', '#dbe8ff'] },
  shop: { cols: 6, rows: 1, bay: 4.2, floor: 4.6, lit: 0.95, warm: ['#ffd27a', '#ffe7b0', '#fff1d8', '#ffc46a'] },
};
export const STYLE = STYLES;

function painter(style, mode, r) {
  const S = STYLES[style];
  const W = 512, H = Math.round(512 * (S.rows === 1 ? 0.25 : 1));
  const cw = W / S.cols, rh = H / S.rows;
  return canvasTex(W, H, (g) => {
    const bump = mode === 'bump', glow = mode === 'glow';
    const fill = (c, x, y, w, h) => { g.fillStyle = c; g.fillRect(x, y, w, h); };
    const grey = (v) => `rgb(${v},${v},${v})`;
    const base = { glass: '#141c26', deco: '#c7b89c', lime: '#d6cab1', brick: '#7c3224', brown: '#5b4030', concrete: '#9a978f', office: '#7d8688', shop: '#1b1a19' }[style];
    fill(glow ? '#000' : bump ? grey(170) : base, 0, 0, W, H);
    // wall grain
    if (!glow) {
      if (style === 'brick') {
        for (let y = 0; y < H; y += 6) for (let x = (y / 6) % 2 ? -8 : 0; x < W; x += 16) {
          const v = 0.82 + r() * 0.3;
          fill(bump ? grey(185) : `rgb(${(124 * v) | 0},${(50 * v) | 0},${(36 * v) | 0})`, x + 1, y + 1, 14, 4);
        }
      } else if (style !== 'glass' && style !== 'shop') {
        for (let i = 0; i < 2400; i++) { const v = (r() - 0.5) * 18; g.globalAlpha = 0.35; fill(bump ? grey(170 + v * 2) : `rgba(${128 + v},${128 + v},${128 + v},0.25)`, r() * W, r() * H, 2, 2); }
        g.globalAlpha = 1;
        if (style === 'lime' || style === 'deco' || style === 'brown') {
          g.strokeStyle = bump ? grey(140) : 'rgba(0,0,0,.12)'; g.lineWidth = 1;
          for (let y = 0; y < H; y += rh / 4) { g.beginPath(); g.moveTo(0, y); g.lineTo(W, y); g.stroke(); }
        }
        if (style === 'concrete') {
          g.strokeStyle = bump ? grey(150) : 'rgba(0,0,0,.08)';
          for (let x = 0; x < W; x += 12) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, H); g.stroke(); }
        }
      }
    }
    const glassy = style === 'glass' || style === 'office' || style === 'concrete';
    const rowOn = []; for (let j = 0; j < S.rows; j++) rowOn.push(r() < S.lit * 1.3);
    for (let j = 0; j < S.rows; j++) for (let i = 0; i < S.cols; i++) {
      // offices light up a floor at a time; homes window by window
      const x = i * cw, y = j * rh, on = glassy ? rowOn[j] && r() < 0.8 : r() < S.lit, tone = r.pick(S.warm), dim = glassy ? 0.3 + r() * 0.3 : 0.45 + r() * 0.55, blinds = r() < 0.3;
      const lit = (wx, wy, ww, wh) => {
        if (!glow) return; if (!on) return;
        g.globalAlpha = dim; fill(tone, wx, wy, ww, wh);
        if (blinds) { g.globalAlpha = 0.6; for (let k = wy; k < wy + wh * 0.55; k += 3) fill('#000', wx, k, ww, 1.4); }
        g.globalAlpha = 1;
      };
      if (style === 'glass') {
        const sp = rh * 0.22;
        if (!glow) {
          const gr = g.createLinearGradient(x, y, x + cw, y + rh);
          gr.addColorStop(0, bump ? grey(120) : '#2a3b4f'); gr.addColorStop(0.5 + (r() - 0.5) * 0.3, bump ? grey(110) : '#16212e'); gr.addColorStop(1, bump ? grey(118) : '#22344a');
          fill(gr, x, y, cw, rh - sp);
          fill(bump ? grey(175) : '#2b323a', x, y + rh - sp, cw, sp);
          fill(bump ? grey(200) : '#8d969e', x, y, 2, rh); fill(bump ? grey(200) : '#8d969e', x, y + rh - sp, cw, 2);
        }
        lit(x + 2, y, cw - 2, rh - sp);
      } else if (style === 'deco') {
        const pier = cw * 0.34;
        if (!glow) {
          fill(bump ? grey(205) : '#d3c6ab', x, y, pier, rh); // stone pier
          fill(bump ? grey(110) : '#1a1d22', x + pier, y + rh * 0.08, cw - pier, rh * 0.68);
          fill(bump ? grey(150) : '#3b2f1f', x + pier, y + rh * 0.76, cw - pier, rh * 0.24); // bronze spandrel
          g.strokeStyle = bump ? grey(190) : '#c9a13b'; g.lineWidth = 2;
          g.beginPath(); g.moveTo(x + pier + 3, y + rh * 0.95); g.lineTo(x + pier + (cw - pier) / 2, y + rh * 0.8); g.lineTo(x + cw - 3, y + rh * 0.95); g.stroke();
          fill(bump ? grey(170) : '#555', x + pier + (cw - pier) / 2 - 1, y + rh * 0.08, 2, rh * 0.68);
        }
        lit(x + pier, y + rh * 0.08, cw - pier, rh * 0.68);
      } else if (style === 'lime' || style === 'brown' || style === 'brick' || style === 'office') {
        const ww = cw * (style === 'office' ? 0.62 : 0.48), wh = rh * (style === 'brown' ? 0.64 : 0.56);
        const wx = x + (cw - ww) / 2, wy = y + rh * 0.2;
        if (!glow) {
          const frame = { lime: '#ece6d8', brown: '#2b2119', brick: '#e8e2d4', office: '#2f3438' }[style];
          fill(bump ? grey(95) : 'rgba(0,0,0,.35)', wx - 3, wy - 3, ww + 6, wh + 6); // reveal shadow
          fill(bump ? grey(80) : '#1d242c', wx, wy, ww, wh);
          const gr = g.createLinearGradient(wx, wy, wx, wy + wh); gr.addColorStop(0, 'rgba(120,150,180,.25)'); gr.addColorStop(1, 'rgba(0,0,0,0)');
          if (!bump) fill(gr, wx, wy, ww, wh);
          g.strokeStyle = bump ? grey(150) : frame; g.lineWidth = 3; g.strokeRect(wx, wy, ww, wh);
          g.lineWidth = 2; g.beginPath(); g.moveTo(wx + ww / 2, wy); g.lineTo(wx + ww / 2, wy + wh); g.moveTo(wx, wy + wh * 0.45); g.lineTo(wx + ww, wy + wh * 0.45); g.stroke();
          const stone = { lime: '#efe7d4', brown: '#7b6250', brick: '#d8cfbb', office: '#9aa3a5' }[style];
          fill(bump ? grey(235) : stone, wx - 5, wy + wh + 2, ww + 10, 5); // sill
          if (style !== 'office') fill(bump ? grey(225) : stone, wx - 4, wy - 9, ww + 8, 6); // lintel / hood
          if (style === 'brown') fill(bump ? grey(240) : '#86705d', wx - 7, wy - 13, ww + 14, 4);
        }
        lit(wx, wy, ww, wh);
      } else if (style === 'concrete') {
        if (!glow) {
          fill(bump ? grey(90) : '#1a2128', x, y + rh * 0.3, cw, rh * 0.5);
          fill(bump ? grey(160) : '#5c6166', x, y + rh * 0.3, 2, rh * 0.5);
          fill(bump ? grey(220) : '#b4b1aa', x, y + rh * 0.8, cw, 3);
        }
        lit(x + 2, y + rh * 0.3, cw - 2, rh * 0.5);
      } else if (style === 'shop') {
        const sign = ['#6b1d1a', '#1d2f4a', '#2f3b24', '#3a2a14', '#2a2a2a', '#5a3d10'][i % 6];
        if (!glow) {
          fill(bump ? grey(190) : sign, x, y, cw, rh * 0.22);
          fill(bump ? grey(80) : '#2a2219', x + 3, y + rh * 0.26, cw - 6, rh * 0.74);
          g.strokeStyle = bump ? grey(170) : '#0d0d0d'; g.lineWidth = 4; g.strokeRect(x + 3, y + rh * 0.26, cw - 6, rh * 0.74);
          g.lineWidth = 2; g.beginPath(); g.moveTo(x + cw * 0.62, y + rh * 0.26); g.lineTo(x + cw * 0.62, y + rh); g.stroke();
        } else {
          g.globalAlpha = 0.9; fill(sign === '#2a2a2a' ? '#ffe8b0' : '#ffd890', x + cw * 0.15, y + rh * 0.06, cw * 0.7, rh * 0.1);
        }
        lit(x + 5, y + rh * 0.28, cw - 10, rh * 0.7);
      }
    }
  }, { srgb: mode === 'color' || mode === 'glow' });
}

const cache = new Map();
// A facade material in a style. variant gives a different lit-window pattern.
export function facadeMaterial(style, variant = 0, extra = {}) {
  const key = style + ':' + variant + JSON.stringify(extra);
  if (cache.has(key)) return cache.get(key);
  const S = STYLES[style];
  const tw = S.cols * S.bay, th = S.rows * S.floor;
  const seed = 1000 + variant * 77 + style.length * 13;
  const map = metres(painter(style, 'color', rng(seed)), tw, th);
  const bump = metres(painter(style, 'bump', rng(seed)), tw, th);
  const glow = metres(painter(style, 'glow', rng(seed)), tw, th);
  const glassy = style === 'glass' || style === 'office';
  const m = new THREE.MeshStandardMaterial({
    map, bumpMap: bump, bumpScale: 2.2, emissiveMap: glow, emissive: 0xffffff, emissiveIntensity: 1.5,
    roughness: glassy ? 0.22 : 0.82, metalness: glassy ? 0.55 : 0.04, envMapIntensity: glassy ? 1.4 : 0.4, ...extra,
  });
  cache.set(key, m);
  return m;
}

// ---------- footprints ----------
export const rect = (w, d, cx = 0, cz = 0) => [[cx - w / 2, cz - d / 2], [cx + w / 2, cz - d / 2], [cx + w / 2, cz + d / 2], [cx - w / 2, cz + d / 2]];
// A rectangle with its corners cut (c may be one number or four).
export function chamfer(w, d, c, cx = 0, cz = 0) {
  const k = Array.isArray(c) ? c : [c, c, c, c];
  const x0 = cx - w / 2, x1 = cx + w / 2, z0 = cz - d / 2, z1 = cz + d / 2, out = [];
  const corner = (x, z, ax, az, bx, bz, cc) => { if (cc > 0) out.push([x + ax * cc, z + az * cc], [x + bx * cc, z + bz * cc]); else out.push([x, z]); };
  corner(x0, z0, 0, 1, 1, 0, k[0]); corner(x1, z0, -1, 0, 0, 1, k[1]); corner(x1, z1, 0, -1, -1, 0, k[2]); corner(x0, z1, 1, 0, 0, -1, k[3]);
  return out;
}
// A rectangle with square notches stepped into each corner (the Art Deco "setback" plan).
export function notched(w, d, n, cx = 0, cz = 0) {
  const a = w / 2, b = d / 2;
  return [[-a + n, -b], [a - n, -b], [a - n, -b + n], [a, -b + n], [a, b - n], [a - n, b - n], [a - n, b], [-a + n, b], [-a + n, b - n], [-a, b - n], [-a, -b + n], [-a + n, -b + n]].map(([x, z]) => [x + cx, z + cz]);
}
export const area = (p) => { let s = 0; for (let i = 0; i < p.length; i++) { const [x0, z0] = p[i], [x1, z1] = p[(i + 1) % p.length]; s += x0 * z1 - x1 * z0; } return s / 2; };
export const centroid = (p) => { let x = 0, z = 0; for (const q of p) { x += q[0]; z += q[1]; } return [x / p.length, z / p.length]; };
// Grow (d > 0) or shrink a polygon, keeping its edges parallel.
export function offset(p, d) {
  const s = Math.sign(area(p)) || 1, n = p.length, out = [];
  const nrm = (a, b) => { const dx = b[0] - a[0], dz = b[1] - a[1], l = Math.hypot(dx, dz) || 1; return [s * dz / l, -s * dx / l]; };
  for (let i = 0; i < n; i++) {
    const a = p[(i - 1 + n) % n], b = p[i], c = p[(i + 1) % n];
    const n1 = nrm(a, b), n2 = nrm(b, c);
    let mx = n1[0] + n2[0], mz = n1[1] + n2[1]; const ml = Math.hypot(mx, mz) || 1; mx /= ml; mz /= ml;
    const k = Math.min(3, 1 / Math.max(0.3, mx * n1[0] + mz * n1[1]));
    out.push([b[0] + mx * d * k, b[1] + mz * d * k]);
  }
  return out;
}
export const xform = (p, rot = 0, tx = 0, tz = 0) => { const c = Math.cos(rot), s = Math.sin(rot); return p.map(([x, z]) => [x * c + z * s + tx, -x * s + z * c + tz]); };
export function bounds(p) { let a = Infinity, b = Infinity, c = -Infinity, d = -Infinity; for (const [x, z] of p) { a = Math.min(a, x); b = Math.min(b, z); c = Math.max(c, x); d = Math.max(d, z); } return { x0: a, z0: b, x1: c, z1: d }; }

// ---------- geometry ----------
const shapeOf = (p) => new THREE.Shape(p.map(([x, z]) => new THREE.Vector2(x, -z)));
// UVs in metres: walls run along their own length, so window grids line up across faces and floors.
function wallUV(y0 = 0, u0 = 0) {
  return {
    generateTopUV(g, v, a, b, c) { return [a, b, c].map((i) => new THREE.Vector2(v[i * 3] + u0, v[i * 3 + 1])); },
    generateSideWallUV(g, v, a, b, c, d) {
      const ax = v[a * 3], ay = v[a * 3 + 1], bx = v[b * 3], by = v[b * 3 + 1];
      const along = Math.abs(bx - ax) > Math.abs(by - ay);
      return [a, b, c, d].map((i) => new THREE.Vector2((along ? v[i * 3] : -v[i * 3 + 1]) + u0, v[i * 3 + 2] + y0));
    },
  };
}
// A footprint raised from y to y + h. Group 0 = top and bottom, group 1 = the walls.
export function prism(p, h, y = 0, u0 = 0) {
  const g = new THREE.ExtrudeGeometry(shapeOf(p), { depth: h, bevelEnabled: false, UVGenerator: wallUV(y, u0) });
  g.rotateX(-Math.PI / 2); g.translate(0, y, 0); return g;
}
// A band around a footprint: a parapet, a cornice course, a balcony slab, a kerb.
export function band(outer, inner, h, y = 0, u0 = 0) {
  const s = shapeOf(outer); s.holes.push(new THREE.Path(inner.slice().reverse().map(([x, z]) => new THREE.Vector2(x, -z))));
  const g = new THREE.ExtrudeGeometry(s, { depth: h, bevelEnabled: false, UVGenerator: wallUV(y, u0) });
  g.rotateX(-Math.PI / 2); g.translate(0, y, 0); return g;
}
// A molded cornice: corbelled courses stepping out from the wall, then the crowning slab.
export function cornice(p, y, out = 0.9, h = 1.2) {
  const parts = [], steps = [[0.25, 0.22], [0.5, 0.22], [0.75, 0.26], [1, 0.5]];
  let yy = y;
  for (const [k, hh] of steps) { parts.push(prism(offset(p, out * k), h * hh, yy)); yy += h * hh; }
  return parts;
}
// A flat cap (roof deck, plaza, lawn) at height y.
export function cap(p, y = 0, u0 = 0) {
  const g = new THREE.ShapeGeometry(shapeOf(p));
  const pos = g.attributes.position, uv = g.attributes.uv;
  for (let i = 0; i < pos.count; i++) uv.setXY(i, pos.getX(i) + u0, pos.getY(i));
  g.rotateX(-Math.PI / 2); g.translate(0, y, 0); return g;
}
// Skin between two outlines with the same number of corners (tapers, hip roofs, spires, mansards).
// Faces are turned to face out from the axis, whatever the outlines' winding.
export function loft(bot, top, y0, y1, { caps = false } = {}) {
  const pos = [], uvs = [], n = bot.length, [cx, cz] = centroid(bot);
  let run = 0;
  for (let i = 0; i < n; i++) {
    const j = (i + 1) % n;
    const A = [bot[i][0], y0, bot[i][1]], B = [bot[j][0], y0, bot[j][1]], C = [top[j][0], y1, top[j][1]], D = [top[i][0], y1, top[i][1]];
    const len = Math.hypot(B[0] - A[0], B[2] - A[2]);
    const ua = run, ub = run + len; run = ub;
    const tri = (P, Q, R, tp, tq, tr) => {
      const ux = Q[0] - P[0], uy = Q[1] - P[1], uz = Q[2] - P[2], vx = R[0] - P[0], vy = R[1] - P[1], vz = R[2] - P[2];
      const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
      if (Math.hypot(nx, ny, nz) < 1e-6) return;
      const mx = (P[0] + Q[0] + R[0]) / 3 - cx, mz = (P[2] + Q[2] + R[2]) / 3 - cz;
      const flip = nx * mx + nz * mz < 0 || (Math.abs(nx * mx + nz * mz) < 1e-6 && ny < 0);
      const list = flip ? [[P, tp], [R, tr], [Q, tq]] : [[P, tp], [Q, tq], [R, tr]];
      for (const [V, t] of list) { pos.push(...V); uvs.push(...t); }
    };
    tri(A, B, C, [ua, y0], [ub, y0], [ub, y1]); tri(A, C, D, [ua, y0], [ub, y1], [ua, y1]);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  g.computeVertexNormals();
  if (!caps) return g;
  return merge([g, cap(top, y1)]);
}
// Roofs over a rectangle w (along x) by d, eaves at y, rising h. overhang pushes the eaves out.
export function hipRoof(w, d, h, y, overhang = 0.6, cx = 0, cz = 0) {
  const W = w + overhang * 2, D = d + overhang * 2, r = Math.max(0, (W - D) / 2);
  const bot = rect(W, D, cx, cz), top = [[cx - r, cz], [cx + r, cz], [cx + r, cz], [cx - r, cz]];
  if (W < D) { const q = (D - W) / 2; return merge([loft(bot, [[cx, cz - q], [cx, cz - q], [cx, cz + q], [cx, cz + q]], y, y + h), cap(bot, y)]); }
  return merge([loft(bot, top, y, y + h), cap(bot, y)]);
}
export function gableRoof(w, d, h, y, overhang = 0.6, cx = 0, cz = 0) {
  // ridge along x; the ends are the gable triangles
  const W = w + overhang * 2, D = d + overhang * 2;
  const bot = rect(W, D, cx, cz), top = [[cx - W / 2, cz], [cx + W / 2, cz], [cx + W / 2, cz], [cx - W / 2, cz]];
  return loft(bot, top, y, y + h);
}
// The triangle of wall under a gable's end, as a thin slab centred on x.
export function gableWall(d, h, y, x, t = 0.4) {
  return profileX([[-d / 2, 0], [d / 2, 0], [0, h]], t, x - t / 2, y);
}
// A profile drawn in the (z, y) plane, pushed along x from x0 to x0 + len.
export function profileX(pts, len, x0 = 0, y = 0, z = 0, holes = []) {
  const s = new THREE.Shape(pts.map(([a, b]) => new THREE.Vector2(a, b)));
  for (const h of holes) s.holes.push(h);
  const g = new THREE.ExtrudeGeometry(s, { depth: len, bevelEnabled: false, curveSegments: 10, UVGenerator: wallUV(y) });
  g.rotateY(-Math.PI / 2); g.translate(x0 + len, y, z); return g;
}
// A profile drawn in the (x, y) plane, pushed along z for `len` metres (centred on z).
export function profileZ(pts, len, z = 0, y = 0, x = 0, holes = []) {
  const s = new THREE.Shape(pts.map(([a, b]) => new THREE.Vector2(a, b)));
  for (const h of holes) s.holes.push(h);
  const g = new THREE.ExtrudeGeometry(s, { depth: len, bevelEnabled: false, curveSegments: 10, UVGenerator: wallUV(y) });
  g.translate(x, y, z - len / 2); return g;
}
// Openings for walls (pass as holes to profileZ): round-headed, pointed (Gothic) and square.
export function archHole(cx, y0, w, h, kind = 'round') {
  const p = new THREE.Path(), r = w / 2, spring = y0 + h - (kind === 'square' ? 0 : r);
  p.moveTo(cx - r, y0); p.lineTo(cx + r, y0); p.lineTo(cx + r, spring);
  if (kind === 'round') p.absarc(cx, spring, r, 0, Math.PI, false);
  else if (kind === 'pointed') { p.quadraticCurveTo(cx + r, spring + r * 0.95, cx, spring + r * 1.5); p.quadraticCurveTo(cx - r, spring + r * 0.95, cx - r, spring); }
  else p.lineTo(cx - r, spring);
  p.lineTo(cx - r, y0);
  return p;
}
// A straight structural member (an angle iron, a rail, a mullion) from a to b.
const UP = new THREE.Vector3(0, 1, 0), SIDE = new THREE.Vector3(1, 0, 0);
export function member(a, b, s = 0.25, kind = 'angle') {
  const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b), dir = B.clone().sub(A), len = dir.length(); dir.normalize();
  const sh = new THREE.Shape(), t = s * 0.28;
  if (kind === 'angle') { sh.moveTo(-s / 2, -s / 2); sh.lineTo(s / 2, -s / 2); sh.lineTo(s / 2, -s / 2 + t); sh.lineTo(-s / 2 + t, -s / 2 + t); sh.lineTo(-s / 2 + t, s / 2); sh.lineTo(-s / 2, s / 2); }
  else { sh.moveTo(-s / 2, -s / 2); sh.lineTo(s / 2, -s / 2); sh.lineTo(s / 2, -s / 2 + t); sh.lineTo(t / 2, -s / 2 + t); sh.lineTo(t / 2, s / 2 - t); sh.lineTo(s / 2, s / 2 - t); sh.lineTo(s / 2, s / 2); sh.lineTo(-s / 2, s / 2); sh.lineTo(-s / 2, s / 2 - t); sh.lineTo(-t / 2, s / 2 - t); sh.lineTo(-t / 2, -s / 2 + t); sh.lineTo(-s / 2, -s / 2 + t); }
  const g = new THREE.ExtrudeGeometry(sh, { depth: len, bevelEnabled: false });
  const up = Math.abs(dir.dot(UP)) > 0.95 ? SIDE : UP;
  const x = new THREE.Vector3().crossVectors(up, dir).normalize(), y = new THREE.Vector3().crossVectors(dir, x);
  g.applyMatrix4(new THREE.Matrix4().makeBasis(x, y, dir).setPosition(A)); return g;
}
// A turned piece from its profile [[radius, y], …] (lamp posts, finials, column bases).
export function turned(profile, segs = 12, x = 0, y = 0, z = 0) {
  const g = new THREE.LatheGeometry(profile.map(([r, h]) => new THREE.Vector2(Math.max(0.001, r), h)), segs);
  g.translate(x, y, z); return g;
}
// A fluted column shaft with entasis: the section is a ring of flutes, swelling then narrowing.
export function flutedShaft(r, h, flutes = 16, x = 0, y = 0, z = 0) {
  const ring = (k) => { const out = []; for (let i = 0; i < flutes * 2; i++) { const a = (i / (flutes * 2)) * Math.PI * 2, rr = r * k * (i % 2 ? 0.9 : 1); out.push([x + Math.cos(a) * rr, z + Math.sin(a) * rr]); } return out; };
  const levels = [[0, 1], [0.33, 1.02], [0.7, 0.95], [1, 0.84]];
  const parts = [];
  for (let i = 0; i < levels.length - 1; i++) parts.push(loft(ring(levels[i][1]), ring(levels[i + 1][1]), y + levels[i][0] * h, y + levels[i + 1][0] * h));
  return merge(parts);
}
// Foliage: a lumpy mass grown from noise, so no two crowns are alike and none is a ball.
export function crown(rx, ry, seed, x = 0, y = 0, z = 0) {
  const prof = []; const steps = 7;
  for (let i = 0; i <= steps; i++) { const t = i / steps, a = -Math.PI / 2 + t * Math.PI; prof.push(new THREE.Vector2(Math.max(0.01, Math.cos(a) * rx), Math.sin(a) * ry)); }
  const g = new THREE.LatheGeometry(prof, 9).toNonIndexed();
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const vx = p.getX(i), vy = p.getY(i), vz = p.getZ(i);
    const k = 0.72 + noise3(vx * 0.55 + seed, vy * 0.55, vz * 0.55 + seed * 0.3) * 0.62;
    p.setXYZ(i, vx * k + x, vy * (0.85 + k * 0.2) + y, vz * k + z);
  }
  g.computeVertexNormals(); return g;
}

// ---------- merging (one mesh per material, so the whole city draws in a few calls) ----------
export function merge(geos) {
  const list = geos.filter(Boolean).map((g) => (g.index ? g.toNonIndexed() : g));
  let n = 0; for (const g of list) n += g.attributes.position.count;
  const P = new Float32Array(n * 3), N = new Float32Array(n * 3), U = new Float32Array(n * 2);
  let o = 0;
  for (const g of list) {
    if (!g.attributes.normal) g.computeVertexNormals();
    const c = g.attributes.position.count;
    P.set(g.attributes.position.array, o * 3); N.set(g.attributes.normal.array, o * 3);
    if (g.attributes.uv) U.set(g.attributes.uv.array, o * 2);
    o += c;
  }
  const m = new THREE.BufferGeometry();
  m.setAttribute('position', new THREE.BufferAttribute(P, 3));
  m.setAttribute('normal', new THREE.BufferAttribute(N, 3));
  m.setAttribute('uv', new THREE.BufferAttribute(U, 2));
  return m;
}
function slice(g, start, count) {
  const out = new THREE.BufferGeometry();
  for (const k of ['position', 'normal', 'uv']) { const a = g.attributes[k]; if (a) out.setAttribute(k, new THREE.BufferAttribute(a.array.slice(start * a.itemSize, (start + count) * a.itemSize), a.itemSize)); }
  return out;
}
// Collects pieces by material and hands back one mesh per material.
export class Kit {
  constructor(mats) { this.M = mats; this.parts = new Map(); }
  add(key, geo, mat) {
    if (!geo) return this;
    if (Array.isArray(geo)) { geo.forEach((g) => this.add(key, g, mat)); return this; }
    if (Array.isArray(key)) { // [caps, walls] for an extruded footprint
      const g = geo.index ? geo.toNonIndexed() : geo;
      if (!g.groups.length) return this.add(key[1], g);
      for (const gr of g.groups) this.add(key[gr.materialIndex] || key[1], slice(g, gr.start, gr.count));
      return this;
    }
    if (mat) this.M[key] = mat;
    if (!this.parts.has(key)) this.parts.set(key, []);
    this.parts.get(key).push(geo); return this;
  }
  meshes(o) { return [...this.eachMesh(o)]; }
  * eachMesh({ shadows = true } = {}) {
    for (const [key, list] of this.parts) {
      const m = new THREE.Mesh(merge(list), this.M[key]);
      m.castShadow = shadows && !this.M[key].userData.noShadow; m.receiveShadow = true; m.name = key; yield m;
    }
  }
}
