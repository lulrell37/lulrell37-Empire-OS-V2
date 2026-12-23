// Tour the Empire: the city itself — its materials, the street grid on its piece of coast, the
// sidewalks, parks and plazas, the blocks of ordinary buildings between the landmarks, street
// lamps, trees and traffic. The landmarks (one per page) are modelled in tour3d.js.
import * as THREE from './vendor/three.module.min.js';
import {
  rng, noise3, canvasTex, metres, facadeMaterial, STYLE, rect, chamfer, notched, offset, xform, bounds, area,
  prism, band, cornice, cap, loft, hipRoof, gableRoof, profileX, profileZ, member, turned, crown, merge, Kit,
} from './tourkit.js';

// ---------- the plan (metres) ----------
export const PITCH = 80; // block centres every 80 m
export const N = 2; // blocks run from -N to N each way
// Roads between the blocks: x-roads are the avenues (run north-south), z-roads the streets.
const roadW = (i) => (Math.abs(i) === 0.5 ? 20 : 15);
export const ROADS = [-2.5, -1.5, -0.5, 0.5, 1.5, 2.5].map((i) => ({ at: i * PITCH, w: roadW(i) }));
export const SIDEWALK = 4.5;
export function blockRect(bx, bz) {
  const half = (c, i) => [c - PITCH / 2 + roadW(i - 0.5) / 2, c + PITCH / 2 - roadW(i + 0.5) / 2];
  const [x0, x1] = half(bx * PITCH, bx), [z0, z1] = half(bz * PITCH, bz);
  return { x0, x1, z0, z1, cx: bx * PITCH, cz: bz * PITCH };
}

// ---------- materials ----------
function tex(size, draw, tile, srgb = true) { return metres(canvasTex(size, size, draw, { srgb }), tile); }
function speckle(g, w, h, base, spread, n, r) {
  g.fillStyle = base; g.fillRect(0, 0, w, h);
  for (let i = 0; i < n; i++) { const v = (r() - 0.5) * spread; g.fillStyle = `rgba(${v > 0 ? 255 : 0},${v > 0 ? 255 : 0},${v > 0 ? 255 : 0},${Math.abs(v) / 255})`; g.fillRect(r() * w, r() * h, 1 + r() * 2, 1 + r() * 2); }
}
export function materials() {
  const std = (o) => new THREE.MeshStandardMaterial(o);
  const r = rng(42);
  const asphalt = tex(512, (g, w, h) => {
    speckle(g, w, h, '#1c1c1e', 50, 9000, r);
    for (let i = 0; i < 14; i++) { g.fillStyle = `rgba(0,0,0,${0.08 + r() * 0.1})`; g.beginPath(); g.ellipse(r() * w, r() * h, 20 + r() * 60, 8 + r() * 30, r() * 3, 0, 7); g.fill(); }
  }, 24);
  const pavers = tex(512, (g, w, h) => {
    speckle(g, w, h, '#6d6760', 40, 4000, r);
    g.strokeStyle = 'rgba(20,18,16,.55)'; g.lineWidth = 2;
    for (let y = 0; y <= h; y += 32) { g.beginPath(); g.moveTo(0, y); g.lineTo(w, y); g.stroke(); }
    for (let y = 0; y < h; y += 32) for (let x = (y / 32) % 2 ? 0 : 32; x <= w; x += 64) { g.beginPath(); g.moveTo(x, y); g.lineTo(x, y + 32); g.stroke(); }
  }, 8);
  const granite = tex(512, (g, w, h) => {
    speckle(g, w, h, '#4a4541', 60, 12000, r);
    g.strokeStyle = 'rgba(15,13,12,.6)'; g.lineWidth = 2;
    for (let i = 0; i <= 4; i++) { g.beginPath(); g.moveTo(i * 128, 0); g.lineTo(i * 128, h); g.stroke(); g.beginPath(); g.moveTo(0, i * 128); g.lineTo(w, i * 128); g.stroke(); }
    g.strokeStyle = 'rgba(201,161,59,.5)'; g.lineWidth = 3; g.strokeRect(6, 6, w - 12, h - 12);
  }, 16);
  const grass = tex(512, (g, w, h) => {
    speckle(g, w, h, '#1f3019', 46, 16000, r);
    for (let i = 0; i < 30; i++) { g.fillStyle = `rgba(${r() < 0.5 ? '40,60,25' : '15,25,12'},.25)`; g.beginPath(); g.ellipse(r() * w, r() * h, 30 + r() * 50, 20 + r() * 40, r() * 3, 0, 7); g.fill(); }
  }, 30);
  const stone = tex(512, (g, w, h) => {
    speckle(g, w, h, '#cfc3ad', 30, 7000, r);
    g.strokeStyle = 'rgba(60,50,40,.25)'; g.lineWidth = 1.5;
    for (let y = 0; y <= h; y += 32) { g.beginPath(); g.moveTo(0, y); g.lineTo(w, y); g.stroke(); for (let x = (y / 32) % 2 ? 0 : 48; x < w; x += 96) { g.beginPath(); g.moveTo(x, y); g.lineTo(x, y + 32); g.stroke(); } }
  }, 6);
  const ashlar = tex(512, (g, w, h) => {
    speckle(g, w, h, '#a89c88', 34, 9000, r);
    g.strokeStyle = 'rgba(40,32,24,.5)'; g.lineWidth = 2;
    for (let y = 0; y <= h; y += 40) { g.beginPath(); g.moveTo(0, y); g.lineTo(w, y); g.stroke(); for (let x = (y / 40) % 2 ? 20 : 80; x < w; x += 120) { g.beginPath(); g.moveTo(x, y); g.lineTo(x, y + 40); g.stroke(); } }
  }, 7);
  const rustic = tex(512, (g, w, h) => {
    speckle(g, w, h, '#b9ad97', 30, 6000, r);
    for (let y = 0; y < h; y += 64) { g.fillStyle = 'rgba(20,15,10,.55)'; g.fillRect(0, y, w, 7); g.fillStyle = 'rgba(255,255,255,.12)'; g.fillRect(0, y + 7, w, 3); }
  }, 6);
  const slate = tex(512, (g, w, h) => {
    g.fillStyle = '#25282d'; g.fillRect(0, 0, w, h);
    for (let y = 0; y < h; y += 16) for (let x = (y / 16) % 2 ? -12 : 0; x < w; x += 24) { const v = 30 + r() * 20; g.fillStyle = `rgb(${v},${v + 3},${v + 8})`; g.fillRect(x + 1, y + 1, 22, 14); }
  }, 6);
  const gravel = tex(256, (g, w, h) => speckle(g, w, h, '#3a3836', 70, 6000, r), 10);
  const concrete = tex(512, (g, w, h) => { speckle(g, w, h, '#8e8b85', 34, 6000, r); g.strokeStyle = 'rgba(0,0,0,.12)'; for (let x = 0; x < w; x += 64) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, h); g.stroke(); } }, 8);
  const seawall = tex(512, (g, w, h) => {
    speckle(g, w, h, '#4a4440', 40, 8000, r);
    for (let y = 0; y < h; y += 48) for (let x = (y / 48) % 2 ? -40 : 0; x < w; x += 80) { g.strokeStyle = 'rgba(0,0,0,.5)'; g.lineWidth = 2; g.strokeRect(x, y, 80, 48); }
    const gr = g.createLinearGradient(0, h * 0.6, 0, h); gr.addColorStop(0, 'rgba(0,0,0,0)'); gr.addColorStop(1, 'rgba(20,35,30,.85)'); g.fillStyle = gr; g.fillRect(0, 0, w, h);
  }, 8);
  const copper = tex(256, (g, w, h) => { speckle(g, w, h, '#4f8a76', 50, 4000, r); for (let x = 0; x < w; x += 16) { g.fillStyle = 'rgba(0,0,0,.18)'; g.fillRect(x, 0, 2, h); } }, 4);
  const bark = tex(128, (g, w, h) => { speckle(g, w, h, '#2b2119', 50, 1500, r); for (let x = 0; x < w; x += 6) { g.fillStyle = 'rgba(0,0,0,.3)'; g.fillRect(x, 0, 2, h); } }, 1.5);
  const water = tex(512, (g, w, h) => {
    g.fillStyle = '#0c1c2a'; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 900; i++) { g.strokeStyle = `rgba(150,170,180,${0.03 + r() * 0.06})`; g.lineWidth = 1; const x = r() * w, y = r() * h, l = 6 + r() * 24; g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + l / 2, y - 2, x + l, y); g.stroke(); }
  }, 40);
  const blueprint = canvasTex(512, 512, (g, w, h) => {
    g.fillStyle = '#0d3d7a'; g.fillRect(0, 0, w, h);
    g.strokeStyle = 'rgba(160,210,255,.3)'; g.lineWidth = 1;
    for (let i = 0; i <= 32; i++) { g.beginPath(); g.moveTo(i * 16, 0); g.lineTo(i * 16, h); g.stroke(); g.beginPath(); g.moveTo(0, i * 16); g.lineTo(w, i * 16); g.stroke(); }
    g.strokeStyle = 'rgba(225,240,255,.9)'; g.lineWidth = 3;
    g.strokeRect(70, 140, 370, 300); g.beginPath(); g.moveTo(70, 140); g.lineTo(255, 50); g.lineTo(440, 140); g.stroke();
    for (const [x, y, ww, hh] of [[110, 330, 70, 110], [215, 200, 90, 70], [330, 200, 80, 70], [215, 300, 90, 60]]) g.strokeRect(x, y, ww, hh);
    g.font = 'bold 34px Arial'; g.fillStyle = 'rgba(225,240,255,.95)'; g.fillText('THE BLUEPRINT', 130, 490);
  });
  blueprint.wrapS = blueprint.wrapT = THREE.ClampToEdgeWrapping;
  const awning = canvasTex(64, 64, (g) => { for (let i = 0; i < 8; i++) { g.fillStyle = i % 2 ? '#efe8da' : '#8e2420'; g.fillRect(i * 8, 0, 8, 64); } });
  awning.repeat.set(1 / 4, 1 / 4);
  const M = {
    asphalt: std({ map: asphalt, roughness: 0.93 }),
    pavers: std({ map: pavers, roughness: 0.85 }),
    granite: std({ map: granite, roughness: 0.45, metalness: 0.1 }),
    grass: std({ map: grass, roughness: 1 }),
    stone: std({ map: stone, roughness: 0.8 }),
    ashlar: std({ map: ashlar, roughness: 0.88 }),
    rustic: std({ map: rustic, roughness: 0.85 }),
    slate: std({ map: slate, roughness: 0.6, side: THREE.DoubleSide }),
    copper: std({ map: copper, roughness: 0.55, metalness: 0.3, side: THREE.DoubleSide }),
    gravel: std({ map: gravel, roughness: 1 }),
    concrete: std({ map: concrete, roughness: 0.9 }),
    seawall: std({ map: seawall, roughness: 0.9 }),
    trim: std({ color: 0x2a2826, roughness: 0.7 }),
    darkstone: std({ color: 0x4b3a2d, roughness: 0.8 }),
    metal: std({ color: 0x2c3036, roughness: 0.35, metalness: 0.8 }),
    steel: std({ color: 0x8a9099, roughness: 0.35, metalness: 0.85 }),
    iron: std({ color: 0x15161a, roughness: 0.5, metalness: 0.6 }),
    yellowSteel: std({ color: 0xd9a227, roughness: 0.5, metalness: 0.4 }),
    gold: std({ color: 0xd4af37, metalness: 1, roughness: 0.25, emissive: 0x3a2a05, emissiveIntensity: 0.5 }),
    goldGlow: std({ color: 0xffe2a0, emissive: 0xffc860, emissiveIntensity: 2.4, roughness: 0.4 }),
    bronze: std({ color: 0x6b4a26, metalness: 0.9, roughness: 0.35 }),
    roofDeck: std({ map: gravel, roughness: 1 }),
    water: std({ map: water, color: 0x7d93a8, metalness: 0, roughness: 0.45, envMapIntensity: 0 }),
    pool: std({ color: 0x0d2a3a, metalness: 0.3, roughness: 0.06, emissive: 0x041824, envMapIntensity: 1.4 }),
    bark: std({ map: bark, roughness: 1 }),
    leafA: std({ color: 0x24401f, roughness: 0.95, flatShading: true }),
    leafB: std({ color: 0x2f4d22, roughness: 0.95, flatShading: true }),
    leafC: std({ color: 0x3a4a1c, roughness: 0.95, flatShading: true }),
    pine: std({ color: 0x18301f, roughness: 0.95, flatShading: true }),
    lampGlow: std({ color: 0xfff0c8, emissive: 0xffd58a, emissiveIntensity: 3, roughness: 0.3 }),
    marking: std({ color: 0xe9e4d8, roughness: 0.7, emissive: 0x1a1a18 }),
    markingY: std({ color: 0xd9a227, roughness: 0.7, emissive: 0x1a1406 }),
    windowGlow: std({ color: 0x2a2010, emissive: 0xffcf7a, emissiveIntensity: 1.6, roughness: 0.3 }),
    stained: std({ color: 0x401010, emissive: 0xff8a3a, emissiveIntensity: 1.5, roughness: 0.4 }),
    stainedB: std({ color: 0x102040, emissive: 0x4a7aff, emissiveIntensity: 1.3, roughness: 0.4 }),
    doorDark: std({ color: 0x120e0b, roughness: 0.6 }),
    blueprint: std({ map: blueprint, emissiveMap: blueprint, emissive: 0xffffff, emissiveIntensity: 0.6, roughness: 0.6 }),
    awning: std({ map: awning, roughness: 0.8, side: THREE.DoubleSide }),
    heart: std({ color: 0xff3b4f, emissive: 0xff1a3a, emissiveIntensity: 1.8, roughness: 0.4 }),
    redLight: std({ color: 0xff3020, emissive: 0xff2010, emissiveIntensity: 4 }),
    fire: std({ color: 0xffa23a, emissive: 0xff7a1a, emissiveIntensity: 3, flatShading: true }),
    fireCore: std({ color: 0xfff2b0, emissive: 0xffe08a, emissiveIntensity: 3, flatShading: true }),
    carGlass: std({ color: 0x0b1016, metalness: 0.8, roughness: 0.1 }),
    head: std({ color: 0xffffff, emissive: 0xfff2d0, emissiveIntensity: 3 }),
    tail: std({ color: 0xff2a1a, emissive: 0xff1a0a, emissiveIntensity: 2.5 }),
    pier: std({ color: 0x5a4636, roughness: 0.9 }),
    hullW: std({ color: 0xe8e4dc, roughness: 0.4 }),
    hullD: std({ color: 0x1b2530, roughness: 0.4 }),
    canvasRed: std({ color: 0x8e2420, roughness: 0.8, side: THREE.DoubleSide }),
    canvasGreen: std({ color: 0x1f4d34, roughness: 0.8, side: THREE.DoubleSide }),
    canvasGold: std({ color: 0xb48a2a, roughness: 0.8, side: THREE.DoubleSide }),
  };
  for (const [k, c] of [['paintA', 0x8e1c1c], ['paintB', 0x1a1d22], ['paintC', 0xc9c6bf], ['paintD', 0x23324a], ['paintE', 0x6b6f75], ['paintF', 0xd4af37]]) M[k] = std({ color: c, metalness: 0.6, roughness: 0.32 });
  for (const s of Object.keys(STYLE)) M['f_' + s] = facadeMaterial(s);
  return M;
}
// The sign on a landmark: its name in gold on black, lit.
export function signMaterial(text, { w = 1024, h = 160, color = '#e8c766', bg = '#0d0d0d' } = {}) {
  const t = canvasTex(w, h, (g) => {
    g.fillStyle = bg; g.fillRect(0, 0, w, h);
    g.strokeStyle = color; g.lineWidth = 6; g.strokeRect(10, 10, w - 20, h - 20);
    g.fillStyle = color; g.textAlign = 'center'; g.textBaseline = 'middle';
    let fs = h * 0.56; g.font = `700 ${fs}px Georgia, serif`;
    while (g.measureText(text).width > w * 0.88 && fs > 10) { fs -= 2; g.font = `700 ${fs}px Georgia, serif`; }
    g.fillText(text, w / 2, h / 2 + 2);
  });
  t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping;
  return new THREE.MeshStandardMaterial({ map: t, emissiveMap: t, emissive: 0xffffff, emissiveIntensity: 1.1, roughness: 0.5 });
}
// A flat panel facing +z (centre x, y bottom, z), used for signs and murals.
export function panel(w, h, x = 0, y = 0, z = 0, t = 0.15) {
  const g = profileZ([[-w / 2, 0], [w / 2, 0], [w / 2, h], [-w / 2, h]], t, z, y, x);
  // map the front face 0..1 so a sign's picture fills it
  const p = g.attributes.position, uv = g.attributes.uv;
  for (let i = 0; i < p.count; i++) uv.setXY(i, (p.getX(i) - x + w / 2) / w, (p.getY(i) - y) / h);
  return g;
}

// ---------- the coast ----------
export function coastline() {
  const pts = [], n = 200, a = 228;
  for (let i = 0; i < n; i++) {
    const t = (i / n) * Math.PI * 2, c = Math.cos(t), s = Math.sin(t);
    const k = Math.pow(Math.pow(Math.abs(c), 8) + Math.pow(Math.abs(s), 8), -1 / 8);
    let r = a * k + noise3(c * 2.2 + 5, s * 2.2, 1) * 26 + noise3(c * 7, s * 7, 3) * 8;
    if (t > 0.35 && t < 0.75) r += Math.sin((t - 0.35) / 0.4 * Math.PI) * 26; // a headland to the south-east
    pts.push([c * r, s * r]);
  }
  return pts;
}

// ---------- trees, lamps, cars ----------
export function tree(k, x, z, r, kind = 'broad', y = 0) {
  const s = 0.75 + r() * 0.6, seed = r() * 100;
  if (kind === 'pine') {
    k.add('bark', loft(chamferRing(0.28 * s, x, z), chamferRing(0.16 * s, x, z), y, y + 2.4 * s));
    for (let i = 0; i < 4; i++) {
      const y0 = y + (1.6 + i * 2.1) * s, rr = (3.1 - i * 0.62) * s;
      k.add('pine', crown(rr, 1.7 * s, seed + i * 7, x, y0, z).translate(0, 0, 0));
    }
    return;
  }
  const trunkH = (2.6 + r() * 1.2) * s;
  k.add('bark', loft(chamferRing(0.3 * s, x, z), chamferRing(0.18 * s, x, z), y, y + trunkH));
  const leaf = r.pick(['leafA', 'leafB', 'leafC']), w = (2.6 + r() * 1.4) * s;
  k.add(leaf, crown(w, w * 0.8, seed, x, y + trunkH + w * 0.55, z));
  k.add(leaf, crown(w * 0.7, w * 0.6, seed + 3, x + w * 0.45, y + trunkH + w * 0.95, z - w * 0.25));
  k.add(leaf, crown(w * 0.65, w * 0.55, seed + 9, x - w * 0.4, y + trunkH + w * 0.85, z + w * 0.3));
}
function chamferRing(r, x = 0, z = 0) { const o = []; for (let i = 0; i < 7; i++) { const a = (i / 7) * Math.PI * 2; o.push([x + Math.cos(a) * r, z + Math.sin(a) * r]); } return o; }
// A cast-iron street lamp: turned post, a curved arm, a lantern.
export function lamp(k, x, z, rot, y = 0.18) {
  k.add('iron', turned([[0.001, 0], [0.26, 0], [0.24, 0.35], [0.12, 0.5], [0.1, 0.55], [0.075, 3.4], [0.11, 3.5], [0.06, 3.6], [0.05, 5.6], [0.001, 5.7]], 8, x, y, z));
  const dx = Math.sin(rot) * 1.1, dz = Math.cos(rot) * 1.1;
  k.add('iron', member([x, y + 5.45, z], [x + dx, y + 5.6, z + dz], 0.09, 'angle'));
  const lx = x + dx, lz = z + dz;
  k.add('lampGlow', loft(sq(0.2, lx, lz), sq(0.3, lx, lz), y + 4.9, y + 5.45, { caps: false }));
  k.add('iron', loft(sq(0.34, lx, lz), sq(0.04, lx, lz), y + 5.45, y + 5.75));
}
const sq = (h, x, z) => [[x - h, z - h], [x + h, z - h], [x + h, z + h], [x - h, z + h]];
// A car: its side profile pushed across its width, glass house on top, lights front and back.
export function car(k, x, z, rot, r) {
  const L = 4.4 + r() * 0.7, W = 1.85, paint = r.pick(['paintA', 'paintB', 'paintC', 'paintD', 'paintE', 'paintB', 'paintC']);
  const body = [[-L / 2, 0.32], [L / 2, 0.32], [L / 2, 0.75], [L / 2 - 0.25, 0.95], [L / 2 - 1.1, 1.02], [-L / 2 + 0.2, 1.02], [-L / 2, 0.85]];
  const house = [[L / 2 - 1.2, 1.0], [L / 2 - 1.85, 1.45], [-L / 2 + 1.05, 1.45], [-L / 2 + 0.45, 1.0]];
  const parts = [[paint, profileZ(body, W, 0, 0)], ['carGlass', profileZ(house, W - 0.18, 0, 0)], ['iron', profileZ([[-L / 2 + 0.15, 0.05], [L / 2 - 0.15, 0.05], [L / 2 - 0.1, 0.4], [-L / 2 + 0.1, 0.4]], W - 0.1, 0, 0)],
    ['head', profileZ([[L / 2 - 0.02, 0.68], [L / 2 + 0.02, 0.68], [L / 2 + 0.02, 0.8], [L / 2 - 0.02, 0.8]], W - 0.4, 0, 0)],
    ['tail', profileZ([[-L / 2 - 0.02, 0.72], [-L / 2 + 0.02, 0.72], [-L / 2 + 0.02, 0.84], [-L / 2 - 0.02, 0.84]], W - 0.3, 0, 0)]];
  const m = new THREE.Matrix4().makeRotationY(rot).setPosition(x, 0, z);
  for (const [key, g] of parts) { g.applyMatrix4(m); k.add(key, g); }
}

// ---------- ordinary buildings, so the landmarks stand in a real city ----------
const pickStyle = (r, tall) => (tall ? r.pick(['glass', 'office', 'deco', 'concrete', 'glass', 'lime']) : r.pick(['lime', 'brick', 'brown', 'concrete', 'brick', 'lime', 'office']));
const corniceMat = { lime: 'stone', brick: 'stone', brown: 'darkstone', deco: 'stone', glass: 'metal', office: 'concrete', concrete: 'concrete' };
// A building on one lot. lot = {x0,x1,z0,z1,face:'n'|'s'|'e'|'w', corner}, h = target height.
export function building(k, lot, h, r) {
  const w = lot.x1 - lot.x0, d = lot.z1 - lot.z0, cx = (lot.x0 + lot.x1) / 2, cz = (lot.z0 + lot.z1) / 2;
  const tall = h > 48, style = pickStyle(r, tall), fac = 'f_' + style, u0 = r() * 40;
  const cm = corniceMat[style];
  // the plan: plain, chamfered at a street corner, or with its corners notched
  let plan;
  if (lot.corner !== undefined) { const c = Math.min(w, d) * 0.22; const k4 = [0, 0, 0, 0]; k4[lot.corner] = c; plan = chamfer(w, d, k4, cx, cz); }
  else plan = rect(w, d, cx, cz);
  if (tall && r() < 0.45) plan = notched(w, d, Math.min(w, d) * 0.12, cx, cz);
  if (h < 17 && w > 10 && lot.corner === undefined) return rowhouses(k, lot, h, r);
  // ground floor: shopfronts on the street, set in a stone base
  const ground = Math.min(4.6, h * 0.3);
  k.add(['roofDeck', 'f_shop'], prism(offset(plan, -0.15), ground, 0.18, u0));
  k.add(cm, band(offset(plan, 0.25), offset(plan, -0.2), 0.55, 0.18 + ground));
  let y = 0.18 + ground + 0.55, p = plan, top = 0.18 + h;
  const tiers = tall ? (r() < 0.7 ? 3 : 2) : (h > 26 && r() < 0.5 ? 2 : 1);
  for (let t = 0; t < tiers; t++) {
    const last = t === tiers - 1;
    const yEnd = last ? top : y + (top - y) * (t === 0 ? r.range(0.5, 0.65) : r.range(0.55, 0.7));
    k.add([cm === 'metal' ? 'roofDeck' : 'roofDeck', fac], prism(p, yEnd - y, y, u0));
    if (style === 'glass' || style === 'office') for (let f = y + 4; f < yEnd - 2; f += r() < 0.5 ? 4 : 8) k.add('metal', band(offset(p, 0.18), p, 0.22, f));
    if (!last || !tall) k.add(cm, cornice(p, yEnd, style === 'glass' ? 0.3 : 0.75, style === 'glass' ? 0.5 : 1.1));
    y = yEnd + (last ? 0 : 0.6);
    if (!last) { const s = Math.min(w, d) * r.range(0.08, 0.14); p = offset(p, -s); if (area(p) * Math.sign(area(plan)) < 40) break; }
  }
  // the top: a parapet round a roof deck with its plant room, or a crown on a tower
  const roofY = y + (tall ? 0 : 1.1);
  if (tall) {
    if (style === 'glass' && r() < 0.5) { k.add('metal', loft(p, offset(p, -Math.min(w, d) * 0.22), roofY, roofY + 6)); k.add('metal', cap(offset(p, -Math.min(w, d) * 0.22), roofY + 6)); }
    else if (style === 'deco' || r() < 0.4) {
      let q = p, yy = roofY;
      for (let i = 0; i < 3; i++) { const nq = offset(q, -1.6); k.add(['gold', 'stone'], prism(nq, 2.6, yy)); yy += 2.6; q = nq; }
      k.add('gold', loft(q, offset(q, -Math.min(w, d) * 0.12), yy, yy + 5));
    } else { k.add('concrete', band(p, offset(p, -0.35), 1.4, roofY)); k.add('roofDeck', cap(offset(p, -0.3), roofY + 0.1)); plant(k, p, roofY, r); }
  } else {
    k.add(cm, band(offset(p, 0.05), offset(p, -0.35), 1.0, y));
    k.add('roofDeck', cap(offset(p, -0.3), y + 0.2));
    if (r() < 0.22 && w > 12) { const m = offset(p, -Math.min(w, d) * 0.3); k.add(r() < 0.3 ? 'copper' : 'slate', loft(offset(p, -0.2), m, y + 0.2, y + 4.2, { caps: true })); }
    else plant(k, p, y, r);
  }
  return top;
}
// Rooftop plant: a stair and lift house, ducting, a cooling unit — set back from the edge.
function plant(k, p, y, r) {
  const b = bounds(p), w = b.x1 - b.x0, d = b.z1 - b.z0;
  if (w < 8 || d < 8) return;
  const cx = b.x0 + w * r.range(0.3, 0.7), cz = b.z0 + d * r.range(0.3, 0.7);
  const hw = Math.min(w, d) * 0.18;
  k.add(['concrete', 'concrete'], prism(chamfer(hw * 2, hw * 1.4, 0.3, cx, cz), 3.2, y));
  k.add('metal', loft(chamfer(hw * 2.2, hw * 1.6, 0.3, cx, cz), chamfer(hw * 1.6, hw * 1.0, 0.2, cx, cz), y + 3.2, y + 3.9, { caps: true }));
  const ux = cx + (r() < 0.5 ? -1 : 1) * hw * 1.8;
  k.add('steel', profileZ([[-1.2, 0], [1.2, 0], [1.2, 1.1], [0.9, 1.4], [-0.9, 1.4], [-1.2, 1.1]], 2.2, cz, y, ux));
  k.add('iron', profileZ([[-0.9, 1.4], [0.9, 1.4], [0.9, 1.5], [-0.9, 1.5]], 1.8, cz, y, ux));
}
// A terrace of narrow houses with stoops, bay windows and cornices.
function rowhouses(k, lot, h, r) {
  const along = lot.face === 'n' || lot.face === 's';
  const len = along ? lot.x1 - lot.x0 : lot.z1 - lot.z0, n = Math.max(1, Math.round(len / r.range(6.5, 8.5))), each = len / n;
  const sgn = lot.face === 's' || lot.face === 'e' ? 1 : -1;
  for (let i = 0; i < n; i++) {
    const hh = h + r.range(-2.5, 2.5), style = r.pick(['brown', 'brick', 'brown', 'lime', 'brick']), fac = 'f_' + style, cm = corniceMat[style];
    let x0, x1, z0, z1;
    if (along) { x0 = lot.x0 + i * each; x1 = x0 + each; z0 = lot.z0; z1 = lot.z1; } else { z0 = lot.z0 + i * each; z1 = z0 + each; x0 = lot.x0; x1 = lot.x1; }
    const p = [[x0 + 0.05, z0 + 0.05], [x1 - 0.05, z0 + 0.05], [x1 - 0.05, z1 - 0.05], [x0 + 0.05, z1 - 0.05]], u0 = r() * 30;
    const base = 1.4;
    k.add(['roofDeck', cm === 'darkstone' ? 'darkstone' : 'stone'], prism(p, base, 0.18, u0));
    k.add(['roofDeck', fac], prism(p, hh - base, 0.18 + base, u0));
    k.add(cm, cornice(p, 0.18 + hh, 0.7, 1.1));
    const top = 0.18 + hh + 1.1;
    if (r() < 0.4) { const m = offset(p, -0.4); k.add('slate', loft(offset(p, 0.6), offset(m, -1.6), top, top + 3.4, { caps: true })); }
    else { k.add(cm, band(p, offset(p, -0.3), 0.8, top)); k.add('roofDeck', cap(offset(p, -0.3), top + 0.2)); }
    // the street front: stoop up to the door, a bay window above it
    const fx = along ? (x0 + x1) / 2 : (sgn > 0 ? x1 : x0), fz = along ? (sgn > 0 ? z1 : z0) : (z0 + z1) / 2;
    const rot = along ? (sgn > 0 ? 0 : Math.PI) : (sgn > 0 ? Math.PI / 2 : -Math.PI / 2);
    const m = new THREE.Matrix4().makeRotationY(rot).setPosition(fx, 0, fz);
    const side = (r() < 0.5 ? -1 : 1) * each * 0.25;
    const stoop = profileX([[0, 0], [2.6, 0], [2.6, 0.3], [2.0, 0.3], [2.0, 0.6], [1.4, 0.6], [1.4, 0.9], [0.8, 0.9], [0.8, 1.2], [0, 1.2]].map(([a, b]) => [a, b]), 1.8, side - 0.9, 0.18, 0);
    stoop.applyMatrix4(m); k.add(cm === 'darkstone' ? 'darkstone' : 'stone', stoop);
    const door = profileZ([[-0.55, 0], [0.55, 0], [0.55, 2.4], [-0.55, 2.4]], 0.1, 0.02, 0.18 + base, side);
    door.applyMatrix4(m); k.add('doorDark', door);
    if (hh > 9 && each > 5.5) {
      const bw = Math.min(3.4, each * 0.5), bx = -side * 0.9, by0 = 0.18 + base + 3.4, by1 = Math.min(0.18 + hh - 1.2, by0 + 6.8);
      const bay = prism([[bx - bw / 2, 0], [bx + bw / 2, 0], [bx + bw / 2 - 0.55, 0.85], [bx - bw / 2 + 0.55, 0.85]], by1 - by0, by0, u0);
      bay.applyMatrix4(m); k.add(['stone', fac], bay);
    }
  }
  return 0.18 + h + 1.1;
}

// Cut a block into perimeter lots: the corners first, then the four street fronts between them.
export function lots(b, r, depth) {
  const x0 = b.x0 + SIDEWALK, x1 = b.x1 - SIDEWALK, z0 = b.z0 + SIDEWALK, z1 = b.z1 - SIDEWALK;
  const D = Math.min(depth, (x1 - x0) / 2 - 1, (z1 - z0) / 2 - 1);
  const out = [];
  const split = (a0, a1, mk) => { let a = a0; while (a1 - a > 0.5) { let w = r.range(12, 26); if (a1 - a - w < 9) w = a1 - a; out.push(mk(a, a + w)); a += w; } };
  // corners (index into chamfer's corner order: 0 = x0z0, 1 = x1z0, 2 = x1z1, 3 = x0z1)
  out.push({ x0, x1: x0 + D, z0, z1: z0 + D, face: 'n', corner: 0 }, { x0: x1 - D, x1, z0, z1: z0 + D, face: 'n', corner: 1 }, { x0: x1 - D, x1, z0: z1 - D, z1, face: 's', corner: 2 }, { x0, x1: x0 + D, z0: z1 - D, z1, face: 's', corner: 3 });
  split(x0 + D, x1 - D, (a, c) => ({ x0: a, x1: c, z0, z1: z0 + D, face: 'n' }));
  split(x0 + D, x1 - D, (a, c) => ({ x0: a, x1: c, z0: z1 - D, z1, face: 's' }));
  split(z0 + D, z1 - D, (a, c) => ({ x0, x1: x0 + D, z0: a, z1: c, face: 'w' }));
  split(z0 + D, z1 - D, (a, c) => ({ x0: x1 - D, x1, z0: a, z1: c, face: 'e' }));
  return out;
}
const hit = (a, b) => a.x0 < b.x1 && a.x1 > b.x0 && a.z0 < b.z1 && a.z1 > b.z0;
// cap: a block that holds a landmark keeps its neighbours low enough not to bury it
export function fillBlock(k, b, r, reserved, cap = Infinity) {
  const dist = Math.hypot(b.cx, b.cz), down = dist < 120;
  const depth = down ? 30 : r.range(17, 24);
  for (const lot of lots(b, r, depth)) {
    if (reserved.some((q) => hit(lot, q))) continue;
    const hgt = down ? (r() < 0.75 ? r.range(55, 150) : r.range(28, 46)) : dist < 200 ? (r() < 0.2 ? r.range(50, 85) : r.range(16, 40)) : (r() < 0.5 ? r.range(11, 16) : r.range(16, 30));
    building(k, lot, Math.min(hgt, cap), r);
  }
}
