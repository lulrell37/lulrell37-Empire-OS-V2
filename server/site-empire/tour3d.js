// Tour the Empire — a real 3D city (owner, 2026-12-19). First pass: "the map is flat … rebuild it as
// a real 3D visualization with depth". This pass, his standard: "no cylinders, no boxes, no circles …
// it should look like an actual city, not a toy". So nothing in the scene is a stock primitive: every
// landmark is modelled (footprints with setbacks, molded cornices, arcades and lancets cut through
// real walls, fluted columns, lattice steel, lofted roofs and spires), it stands on a street grid on a
// stretch of coast among blocks of ordinary buildings, with sidewalks, crossings, lamps, trees and
// traffic. Three.js r170 (vendor/, MIT). Drag to turn the city, pinch or scroll to zoom, tap a building
// (or its label) and you are on its page: no fly-in, no "Go inside" (owner, 2026-12-22). He won't wait for
// it either: index.html shows a picture of this same view with every label already a link, and start()
// models the city behind it in short steps so the page never freezes, then takes over (app.js).
import * as THREE from './vendor/three.module.min.js';
import { RoomEnvironment } from './vendor/RoomEnvironment.js';
import {
  rng, canvasTex, rect, chamfer, notched, offset, xform, bounds, area, prism, band, cornice, cap, loft, hipRoof, gableRoof,
  gableWall, profileX, profileZ, archHole, member, turned, flutedShaft, crown, Kit,
} from './tourkit.js';
import { PITCH, N, ROADS, SIDEWALK, blockRect, materials, signMaterial, panel, coastline, tree, lamp, car, fillBlock } from './tourcity.js';

const GOLD = 0xd4af37;

// The places. Lines describe what each page already has; nothing invented.
export const PLACES = [
  { id: 'tower', name: 'Empire HQ', href: 'empire-hq.html', line: 'Where The Empire does business.' },
  { id: 'church', name: 'Church', href: 'church.html', line: 'Daily prayer and the weekly Bible study.' },
  { id: 'charity', name: 'Charity', href: 'charity.html', line: 'Give to the causes The Empire supports.' },
  { id: 'invest', name: 'Invest', href: 'invest.html', line: 'Invest with The Empire.' },
  { id: 'money', name: 'Money', href: 'money.html', line: 'Ways to make money.' },
  { id: 'merch', name: 'Empire Merch', href: 'empire-merch.html', line: 'The Empire store.' },
  { id: 'jobs', name: 'Remote Jobs', href: 'remote-jobs.html', line: 'Job acquisition and remote work.' },
  { id: 'gym', name: 'Gym', href: 'gym.html', line: 'Chest, back, arms, legs, core and full body.' },
  { id: 'literacy', name: 'Financial Literacy', href: 'financial-literacy.html', line: 'Learn how money works.' },
  { id: 'motivation', name: 'Motivation', href: 'motivation.html', line: 'Fuel for the grind.' },
  { id: 'blueprint', name: 'Blueprint', href: 'blueprint.html', line: 'The Blueprint.' },
  { id: 'networking', name: 'Networking', href: 'networking.html', line: 'The networking center.' },
  { id: 'deals', name: 'Deals', href: 'deals.html', line: 'Current deals.' },
];

// Where each one stands: its block, the street it fronts ('n' 's' 'e' 'w') and how far along it.
const SITES = {
  tower: { block: [0, 0], at: [0, -3], rot: 0 },
  church: { block: [-1, -1], face: 'e', along: 0 },
  charity: { block: [-2, 0], face: 'e', along: 4 },
  invest: { block: [1, 0], face: 's', along: 0 },
  money: { block: [1, -1], face: 's', corner: 'w' },
  merch: { block: [-1, 1], face: 'e', along: -12 },
  jobs: { block: [2, 0], face: 'w', along: 6 },
  gym: { block: [2, 1], face: 's', along: 0 },
  literacy: { block: [-1, 0], face: 'e', along: 0 },
  motivation: { block: [0, 2], at: [0, 160], rot: 0 },
  blueprint: { block: [2, -1], face: 's', along: -12 },
  networking: { block: [0, -1], face: 's', along: 0 },
  deals: { block: [1, 1], face: 'w', along: 0 },
};
// What kind of ground each special block has (everything else is city blocks of buildings).
const GROUND = { '0,0': 'plaza', '0,1': 'mall', '0,2': 'square', '-2,-1': 'park', '-1,-1': 'green', '-1,0': 'green' };

// ---------- small shapes used by the landmarks ----------
// The outline of an opening as points (pointed / round / square head), for glass set into it.
function archPts(cx, y0, w, h, kind = 'round', seg = 10) {
  const r = w / 2, spring = y0 + h - (kind === 'square' ? 0 : kind === 'pointed' ? r * 1.5 : r), out = [[cx - r, y0], [cx + r, y0], [cx + r, spring]];
  if (kind === 'round') for (let i = 1; i < seg; i++) { const a = (i / seg) * Math.PI; out.push([cx + Math.cos(a) * r, spring + Math.sin(a) * r]); }
  else if (kind === 'pointed') { for (let i = 1; i <= seg; i++) { const t = i / seg; out.push([cx + r - t * r + Math.sin(t * Math.PI) * r * 0.12, spring + Math.sin(t * Math.PI / 2) * r * 1.5]); } for (let i = seg - 1; i >= 1; i--) { const t = i / seg; out.push([cx - r + t * r - Math.sin(t * Math.PI) * r * 0.12, spring + Math.sin(t * Math.PI / 2) * r * 1.5]); } }
  out.push([cx - r, spring]);
  return out;
}
// An arch-shaped band (the Tower's stepped crown): outer radius R, inner R - t, on the face plane.
function archBand(R, t) {
  const out = [];
  for (let i = 0; i <= 16; i++) { const a = (i / 16) * Math.PI; out.push([Math.cos(a) * R, Math.sin(a) * R]); }
  for (let i = 16; i >= 0; i--) { const a = (i / 16) * Math.PI; out.push([Math.cos(a) * (R - t), Math.sin(a) * (R - t)]); }
  return out;
}
// A star section, for spires and needles.
function star(n, r1, r2, x = 0, z = 0) { const o = []; for (let i = 0; i < n * 2; i++) { const a = (i / (n * 2)) * Math.PI * 2, r = i % 2 ? r2 : r1; o.push([x + Math.cos(a) * r, z + Math.sin(a) * r]); } return o; }
const oct = (r, x = 0, z = 0) => star(4, r, r, x, z).map((p, i) => p); // an eight-sided section
// Piers standing proud of every long face of a plan, from y0 to y1.
function piers(k, key, plan, y0, y1, spacing, depth = 0.7, width = 0.9) {
  const s = Math.sign(area(plan)) || 1;
  for (let i = 0; i < plan.length; i++) {
    const a = plan[i], b = plan[(i + 1) % plan.length], dx = b[0] - a[0], dz = b[1] - a[1], len = Math.hypot(dx, dz);
    if (len < spacing * 1.5) continue;
    const n = Math.floor(len / spacing), rot = Math.atan2(dx, dz), nx = s * dz / len, nz = -s * dx / len;
    for (let j = 1; j < n; j++) {
      const t = j / n, px = a[0] + dx * t + nx * depth / 2, pz = a[1] + dz * t + nz * depth / 2;
      k.add(key, prism(xform(chamfer(depth, width, 0.12), rot, px, pz), y1 - y0, y0));
    }
  }
}
// A column with a turned base and capital and a fluted shaft.
function column(k, x, z, y, h, r = 0.8) {
  k.add('stone', turned([[0.01, 0], [r * 1.45, 0], [r * 1.45, 0.25], [r * 1.25, 0.35], [r * 1.3, 0.5], [r * 1.1, 0.62], [r * 1.02, 0.7], [0.01, 0.7]], 20, x, y, z));
  k.add('stone', flutedShaft(r, h - 1.5, 18, x, y + 0.7, z));
  k.add('stone', turned([[0.01, 0], [r * 0.9, 0], [r * 1.0, 0.15], [r * 1.35, 0.5], [r * 1.55, 0.62], [r * 1.55, 0.8], [0.01, 0.8]], 20, x, y + h - 0.8, z));
  k.add('stone', prism(chamfer(r * 3.4, r * 3.4, 0.08, x, z), 0.35, y + h));
}
// A sign with the place's name, facing +z (or turned by rot about its own centre).
function sign(k, text, w, h, x, y, z, rot = 0) {
  const g = panel(w, h, 0, 0, 0, 0.2);
  g.applyMatrix4(new THREE.Matrix4().makeRotationY(rot).setPosition(x, y, z));
  k.add('sign:' + text, g, signMaterial(text.toUpperCase(), { w: Math.max(512, Math.round(1024 * Math.min(1, w / h / 6))), h: 160 }));
}
// A flight of steps rising to a door: profile in (z, y), pushed across width w.
function steps(k, key, n, run, rise, w, zFront, y, x = 0) {
  const pts = [[zFront, 0]];
  for (let i = 0; i < n; i++) { const z = zFront - i * run; pts.push([z, (i + 1) * rise], [z - run, (i + 1) * rise]); }
  pts.push([zFront - n * run - 0.5, n * rise], [zFront - n * run - 0.5, 0]);
  k.add(key, profileX(pts.map(([a, b]) => [a, b]), w, x - w / 2, y));
}
const tf = (g, rot, x, y, z) => g.applyMatrix4(new THREE.Matrix4().makeRotationY(rot).setPosition(x, y, z));

// ---------- the landmarks (each modelled in its own frame: ground at y 0.18, front facing +z) ----------
// Returns { foot: the plan for the gold outline, top: where its label sits, reserve: extra ground it uses }
function build(id, k) {
  const G = 0.18;
  switch (id) {
    case 'tower': { // Art Deco skyscraper: arcaded podium, three setback tiers of stone piers, a stepped gold crown and needle
      const P0 = notched(40, 40, 5);
      k.add(['granite', 'granite'], prism(chamfer(46, 46, 6), 1.2, G));
      k.add(['roofDeck', 'f_deco'], prism(P0, 16, G + 1.2));
      const arcade = [[-15, 0], [15, 0], [15, 14], [-15, 14]], holes = [-12, -6, 0, 6, 12].map((x) => archHole(x, 0, 4.4, 10.5, 'round'));
      k.add('stone', profileZ(arcade, 1.4, 20.7, G + 1.2, 0, holes));
      k.add('windowGlow', profileZ(arcade, 0.1, 20.05, G + 1.2));
      sign(k, 'Empire HQ', 16, 2.2, 0, G + 13.4, 21.45);
      k.add('stone', cornice(P0, G + 17.2, 1.0, 1.4)); k.add('gold', band(offset(P0, 1.05), P0, 0.35, G + 18.6));
      const T1 = notched(32, 32, 5), T2 = notched(25, 25, 4), T3 = chamfer(18, 18, 4);
      k.add(['roofDeck', 'f_deco'], prism(T1, 93, G + 18.95)); piers(k, 'stone', T1, G + 18.95, G + 112, 4.6);
      k.add('gold', band(offset(T1, 0.9), T1, 0.6, G + 112)); k.add('stone', band(T1, offset(T1, -1.2), 1.4, G + 112.6));
      k.add(['roofDeck', 'f_deco'], prism(T2, 53, G + 112.6)); piers(k, 'stone', T2, G + 112.6, G + 165.6, 4.2);
      k.add('gold', band(offset(T2, 0.8), T2, 0.6, G + 165.6)); k.add('stone', band(T2, offset(T2, -1.0), 1.2, G + 166.2));
      k.add(['roofDeck', 'f_deco'], prism(T3, 30, G + 166.2)); piers(k, 'stone', T3, G + 166.2, G + 196.2, 3.4, 0.6, 0.7);
      // the crown: on each face, arches stepping up and back, gold over light
      for (let f = 0; f < 4; f++) {
        const rot = f * Math.PI / 2;
        for (let i = 0; i < 4; i++) {
          const R = 8.2 - i * 1.6, z = 9.05 - i * 0.72, y = G + 196.2 + i * 3.4;
          k.add('gold', tf(profileZ(archBand(R, 0.7), 0.6, z, 0, 0), rot, 0, y, 0));
          k.add('goldGlow', tf(profileZ(archBand(R - 0.8, 0.25), 0.3, z - 0.2, 0, 0), rot, 0, y, 0));
        }
      }
      k.add('stone', loft(T3, chamfer(13, 13, 3), G + 196.2, G + 208));
      k.add('gold', loft(chamfer(13, 13, 3), chamfer(4.6, 4.6, 1.2), G + 208, G + 222));
      k.add('gold', loft(star(8, 2.4, 1.5), star(8, 0.22, 0.14), G + 222, G + 262));
      k.add('redLight', loft(oct(0.32), oct(0.05), G + 262, G + 263.2)).blink = true;
      return { foot: chamfer(46, 46, 6), top: 268 };
    }
    case 'church': { // Gothic church: twin spired towers, aisles under flying buttresses, transept, apse, lancet glass
      const Y = G + 1;
      k.add(['ashlar', 'ashlar'], prism(rect(30, 42, 0, -4), 1, G));
      k.add(['slate', 'ashlar'], prism(rect(14, 34, 0, -3), 15, Y)); // nave, z -20 .. 14
      k.add(['slate', 'ashlar'], prism(rect(24, 30, 0, -4), 8, Y)); // aisles
      for (const s of [-1, 1]) {
        k.add('slate', profileZ([[7 * s, 0], [12.4 * s, -2.4], [12.4 * s, -1.9], [7 * s, 0.5]].map(([a, b]) => [a, b]), 30, -4, Y + 8.8).translate(0, 0, 0));
        for (let i = 0; i < 5; i++) {
          const z = -16 + i * 6;
          // lancet windows in the aisle and in the clerestory, each in a stone frame
          k.add('ashlar', profileX(archPts(z, 1.6, 2.6, 5.2, 'pointed'), 0.25, s > 0 ? 12 : -12.25, Y));
          k.add(i % 2 ? 'stainedB' : 'stained', profileX(archPts(z, 1.9, 2.0, 4.7, 'pointed'), 0.25, s > 0 ? 12.08 : -12.33, Y));
          k.add(i % 2 ? 'stained' : 'stainedB', profileX(archPts(z, 9.6, 1.8, 4.4, 'pointed'), 0.25, s > 0 ? 7 : -7.25, Y));
          // buttress with its pinnacle, and the flying arm up to the nave wall
          const bz = z + 3;
          k.add('ashlar', profileZ([[12 * s, 0], [14.4 * s, 0], [14.4 * s, 4], [13.6 * s, 7.4], [13.6 * s, 9.4], [12 * s, 10.2]], 0.9, bz, Y));
          k.add('ashlar', loft(rect(0.8, 0.8, 13 * s, bz), rect(0.05, 0.05, 13 * s, bz), Y + 10.2, Y + 12.6));
          k.add('ashlar', profileZ([[13.2 * s, 9.2], [13.2 * s, 10.4], [7 * s, 13.8], [7 * s, 12.6]], 0.6, bz, Y));
        }
      }
      const nave = gableRoof(34, 14, 9, Y + 15, 0.4); nave.rotateY(Math.PI / 2); nave.translate(0, 0, -3); k.add('slate', nave);
      k.add(['slate', 'ashlar'], prism(rect(34, 10, 0, -12), 14, Y)); // transept
      k.add('slate', gableRoof(34, 10, 7.5, Y + 14, 0.4, 0, -12));
      for (const s of [-1, 1]) {
        k.add('ashlar', gableWall(10, 7.5, Y + 14, 17.2 * s, 0.4));
        k.add('stained', profileX(archPts(-12, 4, 3.4, 9, 'pointed'), 0.2, s > 0 ? 17 : -17.2, Y));
      }
      const apse = [[7, -20]]; for (let i = 1; i < 6; i++) { const a = (i / 6) * Math.PI; apse.push([Math.cos(a) * 7, -20 - Math.sin(a) * 7]); } apse.push([-7, -20]);
      k.add(['slate', 'ashlar'], prism(apse, 13, Y));
      k.add('slate', loft(offset(apse, 0.4), apse.map(() => [0, -20]), Y + 13, Y + 20));
      // west front between the towers: a gabled wall with the door and a great lancet
      const front = [[-7, 0], [7, 0], [7, 17], [0, 25], [-7, 17]];
      k.add('ashlar', profileZ(front, 2, 15, Y, 0, [archHole(0, 0, 4.2, 8, 'pointed'), archHole(0, 10, 4.6, 8.4, 'pointed')]));
      k.add('doorDark', profileZ(rect(4.4, 9).map(([x, z]) => [x, z + 4.5]), 0.2, 14.2, Y));
      k.add('stained', profileZ(archPts(0, 10, 4.8, 8.6, 'pointed'), 0.2, 14.3, Y));
      for (const s of [-1, 1]) { // twin towers
        const tx = 10.4 * s, tz = 13.4, T = chamfer(7.2, 7.2, 0.7, tx, tz);
        k.add(['ashlar', 'ashlar'], prism(T, 33, Y));
        k.add('ashlar', cornice(T, Y + 33, 0.5, 0.9));
        for (const [ox, oz, r] of [[0, 3.62, 0], [0, -3.62, Math.PI], [3.62, 0, Math.PI / 2], [-3.62, 0, -Math.PI / 2]]) {
          k.add('doorDark', tf(profileZ(archPts(0, 0, 2.2, 6, 'pointed'), 0.15, 0, 0), r, tx + ox, Y + 24, tz + oz));
          k.add('ashlar', tf(profileZ(archPts(0, 0, 1.4, 3.8, 'pointed'), 0.15, 0, 0), r, tx + ox, Y + 12, tz + oz));
        }
        for (const [px, pz] of [[-3, -3], [3, -3], [3, 3], [-3, 3]]) k.add('ashlar', loft(rect(1, 1, tx + px, tz + pz), rect(0.05, 0.05, tx + px, tz + pz), Y + 33.9, Y + 38.5));
        k.add('slate', loft(oct(3, tx, tz), oct(0.15, tx, tz), Y + 33.9, Y + 57));
        k.add('gold', tf(profileZ([[-0.15, 0], [0.15, 0], [0.15, 1.6], [0.8, 1.6], [0.8, 1.9], [0.15, 1.9], [0.15, 2.6], [-0.15, 2.6], [-0.15, 1.9], [-0.8, 1.9], [-0.8, 1.6], [-0.15, 1.6]], 0.15, 0, 0), 0, tx, Y + 56.8, tz));
      }
      steps(k, 'ashlar', 4, 0.5, 0.25, 12, 18.2, G);
      sign(k, 'Church', 4.2, 0.9, 0, Y + 8.4, 16.12);
      return { foot: rect(36, 49, 0, -4), top: 60, front: 18.2 };
    }
    case 'charity': { // a brick mission hall: hipped slate roof with dormers, a columned porch, a heart sign
      const P = rect(26, 18);
      k.add(['stone', 'stone'], prism(offset(P, 0.2), 1.2, G));
      k.add(['roofDeck', 'f_brick'], prism(P, 11.5, G + 1.2));
      k.add('stone', cornice(P, G + 12.7, 0.6, 0.8));
      k.add('slate', hipRoof(26, 18, 5.6, G + 13.5, 0.7));
      for (const x of [-7, 0, 7]) {
        k.add(['slate', 'stone'], prism(rect(2.4, 2.6, x, 6.4), 2.6, G + 13.6));
        k.add('windowGlow', profileZ(archPts(x, 0, 1.4, 1.8, 'round'), 0.1, 7.75, G + 14));
        const dr = gableRoof(3.4, 3.0, 1.3, G + 16.2, 0.2, 0, 0); dr.rotateY(Math.PI / 2); dr.translate(x, 0, 6.4); k.add('slate', dr);
      }
      for (const x of [-4.5, -1.5, 1.5, 4.5]) k.add(['stone', 'stone'], prism(chamfer(0.8, 0.8, 0.12, x, 12.3), 8, G + 1.2));
      k.add(['stone', 'stone'], prism(rect(11, 4, 0, 11), 1.1, G + 9.2));
      k.add('stone', profileZ([[-5.8, 0], [5.8, 0], [0, 2.4]], 0.6, 12.7, G + 10.3));
      k.add('slate', (() => { const g = gableRoof(4, 11.6, 2.4, G + 10.3, 0.2); g.rotateY(Math.PI / 2); g.translate(0, 0, 11); return g; })());
      k.add('doorDark', profileZ(archPts(0, 0, 2.6, 3.8, 'round'), 0.1, 9.05, G + 1.2));
      steps(k, 'stone', 4, 0.45, 0.3, 9, 13.6, G);
      sign(k, 'Charity', 6.4, 1.0, 0, G + 9.25, 13.05);
      // the heart: a blade sign on an iron bracket at the corner
      const hs = new THREE.Shape(); hs.moveTo(0, -1.2); hs.bezierCurveTo(-0.2, -1, -2, 0, -1.6, 0.9); hs.bezierCurveTo(-1.3, 1.6, -0.3, 1.6, 0, 0.8); hs.bezierCurveTo(0.3, 1.6, 1.3, 1.6, 1.6, 0.9); hs.bezierCurveTo(2, 0, 0.2, -1, 0, -1.2);
      const heart = new THREE.ExtrudeGeometry(hs, { depth: 0.3, bevelEnabled: true, bevelSize: 0.06, bevelThickness: 0.06, bevelSegments: 2 });
      heart.rotateY(Math.PI / 2); heart.scale(1, 1.1, 1.1); heart.translate(13.3, G + 8, 6.5); k.add('heart', heart);
      k.add('iron', member([13, G + 9.6, 5.2], [13, G + 9.6, 9.2], 0.12));
      return { foot: rect(27, 23, 0, 2), top: 22, front: 13.6 };
    }
    case 'invest': { // a classical exchange: stepped stylobate, eight fluted columns, entablature, pediment
      for (let i = 0; i < 3; i++) k.add(['stone', 'stone'], prism(rect(44 - i * 2, 42 - i * 2, 0, -1), 0.5, G + i * 0.5));
      const Y = G + 1.5;
      k.add(['roofDeck', 'f_lime'], prism(rect(36, 26, 0, -8), 18.6, Y));
      for (let i = 0; i < 8; i++) column(k, -17.5 + i * 5, 15.2, Y, 14.6, 0.85);
      const E = rect(40, 12, 0, 12.6);
      k.add(['stone', 'stone'], prism(E, 1.4, Y + 14.95)); k.add(['stone', 'stone'], prism(offset(E, -0.15), 1.7, Y + 16.35));
      sign(k, 'Invest', 12, 1.3, 0, Y + 16.55, 18.5);
      k.add('stone', cornice(E, Y + 18.05, 0.7, 1.0));
      k.add('stone', profileZ([[-20.6, 0], [20.6, 0], [0, 6.2]], 1.0, 18.1, Y + 19.05));
      k.add('stone', profileZ([[-21.2, 0], [-20.2, 0], [0, 6.1], [20.2, 0], [21.2, 0], [0, 7.0]], 0.4, 18.8, Y + 18.95));
      const roof = gableRoof(37, 40, 6.2, Y + 19.05, 0.3); roof.rotateY(Math.PI / 2); roof.translate(0, 0, -0.5); k.add('slate', roof);
      k.add('bronze', profileZ(rect(5, 9).map(([x, z]) => [x, z + 4.5]), 0.2, 5.1, Y));
      k.add('windowGlow', profileZ(rect(5.6, 1.8).map(([x, z]) => [x, z + 0.9]), 0.15, 5.05, Y + 9.4));
      return { foot: rect(44, 42, 0, -1), top: 30, front: 20 };
    }
    case 'money': { // a corner bank: rusticated base, cornice, mansard in copper, the door on the cut corner
      const P = chamfer(34, 30, [0, 0, 0, 8]);
      k.add(['roofDeck', 'rustic'], prism(P, 9, G));
      k.add('stone', band(offset(P, 0.5), P, 0.8, G + 9));
      k.add(['roofDeck', 'f_lime'], prism(offset(P, -0.3), 15.2, G + 9.8));
      k.add('stone', cornice(offset(P, -0.3), G + 25, 1.1, 1.5));
      k.add('stone', band(offset(P, 0.5), offset(P, 0.1), 1.1, G + 26.5));
      k.add('copper', loft(offset(P, 0.1), offset(P, -4.2), G + 27.6, G + 33.5, { caps: true }));
      for (const x of [-9, -3, 3, 9]) { // dormers on the front slope
        k.add(['copper', 'stone'], prism(rect(2, 1.6, x, 13.6), 2.6, G + 28));
        k.add('windowGlow', profileZ(archPts(x, 0, 1.2, 1.8, 'round'), 0.1, 14.45, G + 28.3));
      }
      for (const x of [-4, 2.5, 9, 15]) { // tall arched windows in the base
        k.add('stone', profileZ(archPts(x, 0, 3.2, 7.2, 'round'), 0.3, 15.12, G + 0.8));
        k.add('windowGlow', profileZ(archPts(x, 0, 2.6, 6.6, 'round'), 0.3, 15.28, G + 1.0));
      }
      const face = new THREE.Matrix4().makeRotationY(-Math.PI / 4).setPosition(-13, 0, 11);
      const portal = profileZ([[-4.2, 0], [4.2, 0], [4.2, 15], [-4.2, 15]], 1.2, 0.6, G, 0, [archHole(0, 0, 4.6, 10.5, 'round')]); portal.applyMatrix4(face); k.add('stone', portal);
      const door = profileZ(archPts(0, 0, 4.8, 10.6, 'round'), 0.2, -0.2, G); door.applyMatrix4(face); k.add('bronze', door);
      const glow = profileZ(archPts(0, 6.6, 4.4, 3.8, 'round'), 0.1, -0.05, G); glow.applyMatrix4(face); k.add('windowGlow', glow);
      const s = panel(7, 1.3, 0, G + 12.4, 1.25, 0.2); s.applyMatrix4(face); k.add('sign:Money', s, signMaterial('MONEY'));
      return { foot: P, top: 38, front: 15 };
    }
    case 'merch': { // the flagship store: double-height glass shopfront, striped awnings, bay windows, a roof sign
      const P = rect(26, 26);
      k.add(['roofDeck', 'f_shop'], prism(P, 9.2, G));
      k.add('stone', band(offset(P, 0.4), P, 0.9, G + 9.2));
      k.add(['roofDeck', 'f_lime'], prism(P, 15, G + 10.1));
      k.add('stone', cornice(P, G + 25.1, 0.9, 1.2));
      k.add('stone', band(P, offset(P, -0.3), 1.0, G + 26.3)); k.add('roofDeck', cap(offset(P, -0.3), G + 26.4));
      for (const x of [-6.5, 6.5]) k.add(['stone', 'f_lime'], prism([[x - 2.4, 13], [x + 2.4, 13], [x + 1.6, 14.1], [x - 1.6, 14.1]], 12, G + 11.2));
      for (const x of [-8.6, 0, 8.6]) k.add('awning', profileX([[13, 6.4], [13, 6.1], [15.6, 4.9], [15.6, 4.3], [15.8, 4.3], [15.8, 5.0]], 7.6, x - 3.8, G));
      for (const x of [-11, 11]) k.add('iron', member([x, G + 26.4, 2], [x, G + 31.5, 2], 0.3, 'i'));
      k.add('iron', member([-11.2, G + 28, 2], [11.2, G + 28, 2], 0.25, 'i'));
      sign(k, 'Empire Merch', 20, 3.4, 0, G + 28.2, 2.2);
      return { foot: P, top: 34, front: 15.8 };
    }
    case 'jobs': { // a glass office tower: recessed lobby, slab edges, a shifted upper volume, an open steel crown
      const A = chamfer(30, 28, 3), B = chamfer(24, 22, 3, 3, -1);
      k.add(['roofDeck', 'windowGlow'], prism(offset(A, -1.2), 6.2, G));
      for (const [x, z] of [[-14, 13], [14, 13], [-14, -13], [14, -13], [0, 13]]) k.add(['metal', 'metal'], prism(chamfer(0.9, 0.9, 0.15, x, z), 6.2, G));
      k.add(['metal', 'metal'], prism(rect(16, 5, 0, 15.5), 0.5, G + 5.4));
      sign(k, 'Remote Jobs', 12, 1.4, 0, G + 6.0, 17.95);
      k.add(['roofDeck', 'f_glass'], prism(A, 70, G + 6.2));
      for (let f = G + 10; f < G + 76; f += 4) k.add('metal', band(offset(A, 0.2), A, 0.25, f));
      k.add(['roofDeck', 'metal'], prism(offset(A, 0.3), 1.2, G + 76.2));
      k.add(['roofDeck', 'f_glass'], prism(B, 42, G + 77.4));
      for (let f = G + 81.4; f < G + 119; f += 4) k.add('metal', band(offset(B, 0.2), B, 0.25, f));
      const top = G + 119.4, Bf = offset(B, -0.5);
      for (const p of Bf) k.add('steel', member([p[0], top, p[1]], [p[0], top + 9, p[1]], 0.5, 'i'));
      for (const y of [top + 4.5, top + 9]) for (let i = 0; i < Bf.length; i++) { const a = Bf[i], b = Bf[(i + 1) % Bf.length]; k.add('steel', member([a[0], y, a[1]], [b[0], y, b[1]], 0.45, 'i')); }
      k.add('roofDeck', cap(B, top));
      return { foot: A, top: 132, front: 18 };
    }
    case 'gym': { // a converted brick works: north-light sawtooth roof, steel loading doors, a roof sign
      const P = rect(44, 30);
      k.add(['roofDeck', 'f_brick'], prism(P, 9.4, G));
      k.add('stone', band(offset(P, 0.4), P, 0.7, G + 9.4));
      const teeth = [[-15, -0.5], [-15, 0]]; // north-light roof for (let i = 0; i < 5; i++) { const z = -15 + i * 6; teeth.push([z, 3.6], [z + 6, 0]); }
      teeth[teeth.length - 1] = [15, 0]; teeth.push([15, -0.5]);
      k.add('concrete', profileX(teeth, 44, -22, G + 10.1));
      for (let i = 0; i < 5; i++) k.add('windowGlow', profileZ([[-21.6, 0.1], [21.6, 0.1], [21.6, 3.4], [-21.6, 3.4]], 0.12, -15 + i * 6 + 0.08, G + 10.1));
      for (const x of [-13, 0, 13]) k.add('metal', profileZ([[-3, 0], [3, 0], [3, 5.2], [-3, 5.2]], 0.3, 15.1, G));
      k.add('iron', member([-8, G + 10.4, 13], [-8, G + 19, 13], 0.35, 'i')); k.add('iron', member([8, G + 10.4, 13], [8, G + 19, 13], 0.35, 'i'));
      sign(k, 'Gym', 16, 4.2, 0, G + 14.6, 13.3);
      return { foot: P, top: 22, front: 15.3 };
    }
    case 'literacy': { // a Georgian school and library: wings, columned portico, hipped roofs, a cupola with its clock
      k.add(['stone', 'stone'], prism(rect(56, 22), 1.0, G)); k.add(['stone', 'stone'], prism(rect(16, 6, 0, 13), 1.0, G));
      const Y = G + 1;
      k.add(['roofDeck', 'f_brick'], prism(rect(20, 20), 15, Y)); k.add('stone', cornice(rect(20, 20), Y + 15, 0.6, 0.9));
      k.add('slate', hipRoof(20, 20, 5.2, Y + 15.9, 0.6));
      for (const s of [-1, 1]) { k.add(['roofDeck', 'f_brick'], prism(rect(17.5, 16, s * 18.5, -1), 12, Y)); k.add('stone', cornice(rect(17.5, 16, s * 18.5, -1), Y + 12, 0.5, 0.8)); k.add('slate', hipRoof(17.5, 16, 4.2, Y + 12.8, 0.6, s * 18.5, -1)); }
      for (const x of [-5.4, -1.8, 1.8, 5.4]) column(k, x, 13.4, Y, 11.5, 0.6);
      k.add(['stone', 'stone'], prism(rect(14, 5, 0, 11.8), 2.1, Y + 11.85));
      sign(k, 'Financial Literacy', 12, 1.3, 0, Y + 12.25, 14.35);
      k.add('stone', profileZ([[-7.4, 0], [7.4, 0], [0, 3.4]], 0.8, 13.9, Y + 13.95));
      const pr = gableRoof(5.4, 15, 3.4, Y + 13.95, 0.2); pr.rotateY(Math.PI / 2); pr.translate(0, 0, 11.6); k.add('slate', pr);
      k.add('doorDark', profileZ(archPts(0, 0, 2.8, 5, 'round'), 0.1, 10.05, Y));
      steps(k, 'stone', 3, 0.5, 0.33, 12, 16.3, G);
      // cupola: octagonal drum with clock faces, a lit lantern, an ogee roof in copper, a gold finial
      const cy = Y + 19.6;
      k.add(['stone', 'stone'], prism(chamfer(6, 6, 1.75), 3.2, cy));
      for (const r of [0, Math.PI / 2, Math.PI, -Math.PI / 2]) { const g = panel(1.9, 1.9, 0, cy + 0.65, 3.05, 0.08); g.applyMatrix4(new THREE.Matrix4().makeRotationY(r)); k.add('clock', g); }
      k.add('stone', cornice(chamfer(6, 6, 1.75), cy + 3.2, 0.3, 0.5));
      k.add(['stone', 'windowGlow'], prism(chamfer(4.6, 4.6, 1.35), 3.2, cy + 3.7));
      k.add('copper', loft(chamfer(5.4, 5.4, 1.6), chamfer(4.4, 4.4, 1.3), cy + 6.9, cy + 8.1));
      k.add('copper', loft(chamfer(4.4, 4.4, 1.3), chamfer(2.2, 2.2, 0.65), cy + 8.1, cy + 9.6));
      k.add('copper', loft(chamfer(2.2, 2.2, 0.65), chamfer(0.35, 0.35, 0.1), cy + 9.6, cy + 11.2));
      k.add('gold', turned([[0.001, 0], [0.18, 0], [0.12, 0.4], [0.26, 0.7], [0.08, 1.0], [0.04, 2.0], [0.001, 2.1]], 8, 0, cy + 11.1, 0));
      return { foot: rect(56, 26, 0, 2), top: 36, front: 16.3 };
    }
    case 'motivation': { // a triumphal arch on its square, an eternal flame on the attic
      k.add(['stone', 'stone'], prism(chamfer(38, 18, 1), 1.2, G));
      const Y = G + 1.2, mass = [[-16, 0], [16, 0], [16, 27], [-16, 27]];
      k.add('stone', profileZ(mass, 12, 0, Y, 0, [archHole(0, 0, 9, 17.5, 'round'), archHole(-10.3, 0, 4.4, 10, 'round'), archHole(10.3, 0, 4.4, 10, 'round')]));
      for (const z of [-6.9, 6.9]) for (const x of [-13.2, -6.6, 6.6, 13.2]) {
        k.add(['stone', 'stone'], prism(chamfer(2.6, 2.6, 0.1, x, z), 3.2, Y));
        column(k, x, z, Y + 3.2, 15.2, 0.7);
      }
      for (const z of [-6.4, 6.4]) for (const x of [-10.3, 10.3]) k.add('ashlar', profileZ(rect(5.6, 4.6).map(([a, b]) => [a + x, b + 15]), 0.3, z + Math.sign(z) * 0.15, Y));
      k.add('stone', band(offset(rect(32, 12), 0.9), rect(32, 12), 1.5, Y + 18.75));
      k.add('stone', cornice(rect(32, 12), Y + 27, 1.0, 1.4));
      k.add(['stone', 'ashlar'], prism(rect(30, 11), 5.4, Y + 28.4));
      sign(k, 'Motivation', 16, 2.2, 0, Y + 29.8, 5.55);
      sign(k, 'Motivation', 16, 2.2, 0, Y + 29.8, -5.55, Math.PI);
      k.add('stone', cornice(rect(30, 11), Y + 33.8, 0.6, 0.9));
      k.add('gold', turned([[0.001, 0], [1.0, 0], [0.7, 0.5], [0.9, 1.0], [2.4, 2.2], [2.8, 2.7], [2.5, 2.75], [0.001, 2.1]], 16, 0, Y + 34.7, 0));
      return { foot: chamfer(38, 18, 1), top: 46, front: 9, flame: Y + 36.6 };
    }
    case 'blueprint': { // an architects' studio: concrete base with fins, a glass studio cantilevered over it, a tower crane on site
      k.add(['roofDeck', 'f_concrete'], prism(rect(28, 22), 14.4, G));
      for (let x = -12.5; x <= 12.6; x += 1.8) k.add('concrete', member([x, G + 3.5, 11.45], [x, G + 14.4, 11.45], 0.5, 'i'));
      k.add(['metal', 'metal'], prism(rect(32, 18, 3, 1.5), 0.6, G + 14.4));
      k.add(['roofDeck', 'f_glass'], prism(rect(30, 16, 3, 1.5), 9.6, G + 15));
      k.add('metal', band(rect(30.4, 16.4, 3, 1.5), rect(29.6, 15.6, 3, 1.5), 1.1, G + 24.6));
      k.add('roofDeck', cap(rect(30, 16, 3, 1.5), G + 24.7));
      const mural = panel(20, 11, 0, G + 2.5, 0, 0.15); mural.applyMatrix4(new THREE.Matrix4().makeRotationY(-Math.PI / 2).setPosition(-14.02, 0, 0)); k.add('blueprint', mural);
      sign(k, 'Blueprint', 10, 1.4, 0, G + 2.0, 11.9);
      // tower crane: lattice mast, jib and counter-jib, cab, counterweights, hook with a load of steel
      const mx = 24, mz = -4, s = 1.1, H = 64;
      const legs = [[mx - s, mz - s], [mx + s, mz - s], [mx + s, mz + s], [mx - s, mz + s]];
      k.add(['concrete', 'concrete'], prism(chamfer(6, 6, 0.4, mx, mz), 1.2, G));
      for (let y = G + 1.2; y < H; y += 3) {
        for (let i = 0; i < 4; i++) {
          const a = legs[i], b = legs[(i + 1) % 4];
          k.add('yellowSteel', member([a[0], y, a[1]], [a[0], y + 3, a[1]], 0.22));
          k.add('yellowSteel', member([a[0], y, a[1]], [b[0], y, b[1]], 0.14));
          k.add('yellowSteel', member([a[0], y, a[1]], [b[0], y + 3, b[1]], 0.12));
        }
      }
      const jy = H + 0.2;
      for (const [x0, x1] of [[mx - 48, mx], [mx, mx + 15]]) {
        for (const [zz, yy] of [[mz - 0.9, jy], [mz + 0.9, jy], [mz, jy + 1.6]]) k.add('yellowSteel', member([x0, yy, zz], [x1, yy, zz], 0.16));
        for (let x = x0; x < x1; x += 2.4) { k.add('yellowSteel', member([x, jy, mz - 0.9], [x + 1.2, jy + 1.6, mz], 0.1)); k.add('yellowSteel', member([x, jy, mz + 0.9], [x + 1.2, jy + 1.6, mz], 0.1)); }
      }
      k.add('yellowSteel', loft(rect(2.2, 2.2, mx, mz), rect(0.3, 0.3, mx, mz), jy, jy + 9));
      k.add('steel', member([mx, jy + 9, mz], [mx - 30, jy + 1.6, mz], 0.06)); k.add('steel', member([mx, jy + 9, mz], [mx + 14, jy + 1.6, mz], 0.06));
      k.add(['metal', 'yellowSteel'], prism(chamfer(2.6, 2.2, 0.2, mx - 2.2, mz + 1.6), 2.4, jy - 2.6));
      for (let i = 0; i < 3; i++) k.add(['concrete', 'concrete'], prism(chamfer(1.2, 2.4, 0.1, mx + 11 + i * 1.25, mz), 3.2, jy - 3.2));
      k.add('steel', member([mx - 26, jy - 0.2, mz], [mx - 26, G + 36, mz], 0.05));
      for (let i = 0; i < 4; i++) k.add('iron', member([mx - 30, G + 34.6 + (i % 2) * 0.4, mz - 0.6 + i * 0.4], [mx - 22, G + 34.6 + (i % 2) * 0.4, mz - 0.6 + i * 0.4], 0.4, 'i'));
      k.add('redLight', loft(oct(0.3, mx - 48, mz), oct(0.05, mx - 48, mz), jy + 1.6, jy + 2.4)).blink = true;
      return { foot: rect(28, 22), top: 30, front: 12.2, reserve: rect(8, 8, mx, mz), labelTop: 30 };
    }
    case 'networking': { // an Art Deco exchange building carrying a broadcast mast
      const P = notched(30, 24, 3), Q = notched(22, 18, 2.5);
      k.add(['roofDeck', 'f_deco'], prism(P, 42, G)); piers(k, 'stone', P, G, G + 42, 3.4, 0.5, 0.7);
      k.add('stone', cornice(P, G + 42, 0.6, 0.9));
      k.add(['roofDeck', 'f_deco'], prism(Q, 11.4, G + 42.9));
      k.add('stone', cornice(Q, G + 54.3, 0.5, 0.8));
      sign(k, 'Networking', 12, 1.5, 0, G + 4.4, 12.6);
      const base = G + 55.1;
      const lvl = (t) => { const h = 6 * (1 - t) + 1.4 * t; return rect(h, h); };
      const n = 12, H = 44;
      for (let i = 0; i < n; i++) {
        const a = lvl(i / n), b = lvl((i + 1) / n), y0 = base + (i / n) * H, y1 = base + ((i + 1) / n) * H;
        for (let j = 0; j < 4; j++) {
          const p = a[j], q = b[j], p2 = a[(j + 1) % 4], q2 = b[(j + 1) % 4];
          k.add('steel', member([p[0], y0, p[1]], [q[0], y1, q[1]], 0.26));
          k.add('steel', member([p[0], y0, p[1]], [q2[0], y1, q2[1]], 0.12)); k.add('steel', member([p2[0], y0, p2[1]], [q[0], y1, q[1]], 0.12));
          k.add('steel', member([q[0], y1, q[1]], [q2[0], y1, q2[1]], 0.12));
        }
        if (i === 4 || i === 8) k.add('metal', band(offset(b, 1.2), offset(b, -0.2), 0.3, y1));
      }
      k.add('steel', member([0, base + H, 0], [0, base + H + 10, 0], 0.18));
      for (const y of [base + H * 0.4, base + H * 0.75, base + H, base + H + 10]) k.add('redLight', loft(oct(0.32, 0, 0), oct(0.06, 0, 0), y, y + 0.8)).blink = true;
      return { foot: P, top: 112, front: 12.4, labelTop: 75 };
    }
    case 'deals': { // a covered market hall: brick arcade, raised clerestory roof, market stalls on the pavement
      const P = rect(48, 32);
      k.add(['roofDeck', 'f_shop'], prism(P, 4.8, G));
      k.add(['roofDeck', 'f_brick'], prism(P, 4.4, G + 4.8));
      k.add('stone', band(offset(P, 0.5), P, 0.6, G + 9.2));
      const Y = G + 9.8;
      for (const s of [-1, 1]) {
        k.add('slate', profileX([[16.6 * s, 0], [7.4 * s, 3.7], [7.4 * s, 4.1], [16.6 * s, 0.4]], 48.8, -24.4, Y));
        k.add('windowGlow', profileX([[7.6 * s, 3.6], [7.3 * s, 3.6], [7.3 * s, 6.6], [7.6 * s, 6.6]], 48, -24, Y));
      }
      k.add('metal', profileX([[-8.2, 6.4], [0, 9.6], [8.2, 6.4], [8.2, 6.8], [0, 10.0], [-8.2, 6.8]], 49, -24.5, Y));
      for (const s of [-1, 1]) {
        const end = [[-16, 0], [16, 0], [16, 0.4], [7.5, 3.9], [7.5, 6.8], [0, 9.8], [-7.5, 6.8], [-7.5, 3.9], [-16, 0.4]];
        k.add('stone', profileX(end, 0.6, s > 0 ? 23.6 : -24.2, Y, 0, [archHole(0, 0.9, 11, 5.5, 'round')]));
        k.add('windowGlow', profileX(archPts(0, 0.9, 11.2, 5.6, 'round'), 0.1, s > 0 ? 23.5 : -23.6, Y));
      }
      sign(k, 'Deals', 10, 1.8, 0, G + 6.8, 16.12);
      for (let i = 0; i < 4; i++) { // stalls on the pavement in front
        const x = -16.5 + i * 11, key = ['canvasRed', 'canvasGreen', 'canvasGold', 'canvasRed'][i];
        k.add(['trim', 'trim'], prism(chamfer(4.4, 1.4, 0.1, x, 18.6), 1.0, G));
        for (const [px, pz] of [[-2.2, 17.6], [2.2, 17.6], [-2.2, 20], [2.2, 20]]) k.add('iron', member([x + px, G, pz], [x + px, G + 2.7, pz], 0.12));
        const c = hipRoof(5, 3, 1.0, G + 2.6, 0.3, x, 18.8); k.add(key, c);
      }
      return { foot: rect(48, 32), top: 26, front: 21 };
    }
  }
  return { foot: rect(10, 10), top: 10 };
}

// ---------- laying out the city ----------
function siteOf(id, b, front, foot) {
  const s = SITES[id];
  if (s.at) return { x: s.at[0], z: s.at[1], rot: s.rot };
  const fb = bounds(foot), w = fb.x1 - fb.x0, xc = (fb.x0 + fb.x1) / 2;
  const x0 = b.x0 + SIDEWALK, x1 = b.x1 - SIDEWALK, z0 = b.z0 + SIDEWALK, z1 = b.z1 - SIDEWALK;
  let along = s.along || 0;
  if (s.corner === 'w') along = x0 + w / 2 - b.cx;
  // put the local front (z = front) on the sidewalk line of the street it faces
  switch (s.face) {
    case 's': return { x: b.cx + along - xc, z: z1 - front, rot: 0 };
    case 'n': return { x: b.cx - along + xc, z: z0 + front, rot: Math.PI };
    case 'e': return { x: x1 - front, z: b.cz - along + xc, rot: Math.PI / 2 };
    case 'w': return { x: x0 + front, z: b.cz + along - xc, rot: -Math.PI / 2 };
  }
  return { x: b.cx, z: b.cz, rot: 0 };
}
function worldBox(poly, site, margin = 2) { const b = bounds(xform(poly, site.rot, site.x, site.z)); return { x0: b.x0 - margin, x1: b.x1 + margin, z0: b.z0 - margin, z1: b.z1 + margin }; }

// A generator: it stops for breath after each block so the page stays alive while the city is modelled.
function* layGround(k, M, r, reserved, sites) {
  // the land and its sea wall, the water beyond, a promenade with railings along the shore
  const land = coastline();
  k.add(['asphalt', 'seawall'], prism(land, 7, -7));
  const sea = []; for (let i = 0; i < 48; i++) { const a = (i / 48) * Math.PI * 2; sea.push([Math.cos(a) * (1700 + r() * 200), Math.sin(a) * (1700 + r() * 200)]); }
  k.add('water', cap(sea, -2.3));
  k.add(['pavers', 'concrete'], band(offset(land, -0.3), offset(land, -10), 0.18, 0));
  // a waterfront park between the shore road and the promenade, planted along its length
  k.add(['grass', 'concrete'], band(offset(land, -10), chamfer(418, 418, 40), 0.2, 0));
  const walk = offset(land, -15);
  for (let i = 0; i < walk.length; i++) {
    const p = walk[i], q = walk[(i + 1) % walk.length];
    for (let t = 0; t < 1; t += 0.5) {
      if (r() < 0.25) continue;
      const x = p[0] + (q[0] - p[0]) * t + (r() - 0.5) * 6, z = p[1] + (q[1] - p[1]) * t + (r() - 0.5) * 6, ang = Math.atan2(z, x);
      if (PIERS.some(([a]) => Math.abs(((ang - a + Math.PI * 3) % (Math.PI * 2)) - Math.PI) < 0.07)) continue;
      if (Math.max(Math.abs(x), Math.abs(z)) < 212 || Math.abs(x) + Math.abs(z) < 395) continue;
      tree(k, x, z, r, r() < 0.25 ? 'pine' : 'broad', 0.2);
    }
  }
  const rail = offset(land, -1.0);
  for (let i = 0; i < rail.length; i++) {
    const a = rail[i], b = rail[(i + 1) % rail.length], len = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.max(1, Math.round(len / 3));
    for (let j = 0; j < n; j++) { const t = j / n, x = a[0] + (b[0] - a[0]) * t, z = a[1] + (b[1] - a[1]) * t; k.add('iron', member([x, 0.18, z], [x, 1.25, z], 0.09)); }
    k.add('iron', member([a[0], 1.2, a[1]], [b[0], 1.2, b[1]], 0.1)); k.add('iron', member([a[0], 0.7, a[1]], [b[0], 0.7, b[1]], 0.06));
  }
  for (let i = 0; i < rail.length; i += 9) lamp(k, rail[i][0] * 0.985, rail[i][1] * 0.985, Math.atan2(-rail[i][0], -rail[i][1]));
  // two piers out into the water, with boats tied up
  for (const [ang, len] of PIERS) {
    const ex = Math.cos(ang), ez = Math.sin(ang);
    let rr = 0; for (const p of land) { const q = Math.hypot(p[0], p[1]); const pa = Math.atan2(p[1], p[0]); if (Math.abs(((pa - ang + Math.PI * 3) % (Math.PI * 2)) - Math.PI) < 0.05) rr = Math.max(rr, q); }
    rr = rr || 260;
    const rot = Math.atan2(ex, ez), deck = xform(rect(9, len), rot, ex * (rr - 6 + len / 2), ez * (rr - 6 + len / 2));
    k.add(['pier', 'pier'], prism(deck, 3.0, -2.6));
    for (let j = 0; j < 3; j++) {
      const d = rr + 10 + j * 18, sx = Math.cos(ang + Math.PI / 2) * (j % 2 ? 9 : -9);
      boat(k, ex * d + sx, ez * d + Math.sin(ang + Math.PI / 2) * (j % 2 ? 9 : -9), rot, r);
    }
  }
  yield;
  // the blocks: sidewalk slabs with kerbs, and what fills each one
  const avenues = ROADS.map((q) => q.at), widths = ROADS.map((q) => q.w);
  for (let bx = -N; bx <= N; bx++) for (let bz = -N; bz <= N; bz++) {
    const b = blockRect(bx, bz), kind = GROUND[bx + ',' + bz] || 'city';
    const outer = chamfer(b.x1 - b.x0, b.z1 - b.z0, 3, b.cx, b.cz), inner = offset(outer, -SIDEWALK);
    if (kind === 'city') k.add(['pavers', 'concrete'], prism(outer, 0.18, 0));
    else {
      k.add(['pavers', 'concrete'], band(outer, inner, 0.18, 0));
      if (kind === 'plaza' || kind === 'square') k.add(['granite', 'concrete'], prism(inner, 0.2, 0));
      else if (kind === 'mall') mall(k, b, inner, r);
      else if (kind === 'park') park(k, b, inner, r);
      else greenBlock(k, b, inner, r, reserved);
    }
    // lamps along the kerb, turned to the road
    for (let i = 0; i < outer.length; i++) {
      const a = outer[i], c = outer[(i + 1) % outer.length], len = Math.hypot(c[0] - a[0], c[1] - a[1]);
      if (len < 20) continue;
      const n = Math.round(len / 24), dx = (c[0] - a[0]) / len, dz = (c[1] - a[1]) / len, nx = dz, nz = -dx;
      const out = (Math.sign(area(outer)) || 1);
      for (let j = 1; j < n; j++) { const t = j / n, x = a[0] + (c[0] - a[0]) * t - out * nx * 1.0, z = a[1] + (c[1] - a[1]) * t - out * nz * 1.0; lamp(k, x, z, Math.atan2(out * nx, out * nz)); }
    }
    // street trees on the avenues that frame the Tower
    if (kind === 'city' || kind === 'green') {
      for (const [x, zA, zB] of [[b.x0 + 2.2, b.z0 + 8, b.z1 - 8], [b.x1 - 2.2, b.z0 + 8, b.z1 - 8]]) {
        if (Math.abs(Math.abs(x) - 40) > 14) continue;
        for (let z = zA; z <= zB; z += 12) if (!sites.some((s) => hitPt(s, x, z))) tree(k, x, z, r, 'broad', 0.18);
      }
    }
    const holds = Object.values(SITES).some((q) => q.block[0] === bx && q.block[1] === bz);
    if (kind === 'city') fillBlock(k, b, r, reserved, holds ? 34 : Infinity);
    if (kind === 'square') for (let i = 0; i < 14; i++) { const t = i / 14; for (const s of [-1, 1]) { tree(k, b.cx - 20 + t * 40, b.cz + s * 21, r); } }
    yield;
  }
  // road markings: centre lines, lane dashes, zebra crossings and stop lines at every junction
  const L = 215, edge = (i) => [avenues[i] - widths[i] / 2, avenues[i] + widths[i] / 2];
  const stripe = (key, poly) => k.add(key, cap(poly, 0.03));
  for (let i = 0; i < avenues.length; i++) {
    const at = avenues[i], w = widths[i];
    for (let j = 0; j <= avenues.length; j++) {
      const s0 = j === 0 ? -L : edge(j - 1)[1] + 6, s1 = j === avenues.length ? L : edge(j)[0] - 6;
      if (s1 - s0 < 6) continue;
      for (const vertical of [true, false]) {
        const line = (off, len, gap, key, wid = 0.16) => { for (let t = s0; t < s1 - 0.5; t += len + gap) { const e = Math.min(s1, t + len); stripe(key, vertical ? rect(wid, e - t, at + off, (t + e) / 2) : rect(e - t, wid, (t + e) / 2, at + off)); } };
        if (w >= 18) { line(-0.22, s1 - s0, 1e9, 'markingY'); line(0.22, s1 - s0, 1e9, 'markingY'); line(-w / 4, 3, 6, 'marking'); line(w / 4, 3, 6, 'marking'); }
        else line(0, 3, 5, 'marking');
        // traffic
        for (let c = 0; c < 2; c++) for (const lane of [-1, 1]) {
          if (r() < 0.45) continue;
          const pos = s0 + 6 + r() * (s1 - s0 - 12), off = lane * w * 0.24;
          car(k, vertical ? at + off : pos, vertical ? pos : at + off, vertical ? (lane > 0 ? -Math.PI / 2 : Math.PI / 2) : (lane > 0 ? Math.PI : 0), r);
        }
      }
    }
    // crossings on each side of each junction
    for (let j = 0; j < avenues.length; j++) {
      const [c0, c1] = edge(j), [a0, a1] = edge(i);
      for (const [lo, dir] of [[c0 - 4.5, 1], [c1 + 1.5, 1]]) {
        for (let x = a0 + 0.8; x < a1 - 0.6; x += 1.2) { stripe('marking', rect(0.6, 3, x + 0.3, lo + 1.5)); stripe('marking', rect(3, 0.6, lo + 1.5, x + 0.3)); }
      }
    }
  }
}
const PIERS = [[0.52, 70], [2.3, 55]];
const hitPt = (s, x, z) => x > s.x0 && x < s.x1 && z > s.z0 && z < s.z1;
// A boat: hull lofted from deck plan to keel, a cabin, a mast.
function boat(k, x, z, rot, r) {
  const L = 14 + r() * 8, B = L * 0.3, hull = [];
  for (let i = 0; i <= 8; i++) { const t = i / 8; hull.push([B / 2 * Math.sin(Math.min(1, t * 1.6) * Math.PI / 2), -L / 2 + t * L]); }
  const deck = hull.concat(hull.slice(0, -1).reverse().map(([a, b]) => [-a, b])), keel = deck.map(([a, b]) => [a * 0.25, b * 0.92]);
  const m = new THREE.Matrix4().makeRotationY(rot).setPosition(x, 0, z);
  const parts = [['hullD', loft(keel, deck, -3.0, -1.2)], ['hullW', loft(deck, offset(deck, 0.05), -1.2, -0.6, { caps: true })], ['hullW', prism(chamfer(B * 0.55, L * 0.28, 0.6, 0, -L * 0.05), 1.6, -0.6)], ['carGlass', band(chamfer(B * 0.56, L * 0.29, 0.6, 0, -L * 0.05), chamfer(B * 0.5, L * 0.25, 0.5, 0, -L * 0.05), 0.5, 0.3)]];
  if (r() < 0.6) parts.push(['steel', member([0, -0.6, L * 0.12], [0, L * 0.9, L * 0.12], 0.14)]);
  for (const [key, g] of parts) { g.applyMatrix4(m); k.add(key, g); }
}
// Empire Plaza: a long reflecting pool between allées of trees, from the Tower to the arch.
function mall(k, b, inner, r) {
  k.add(['granite', 'concrete'], prism(inner, 0.2, 0));
  const pool = chamfer(12, 40, 1.2, b.cx, b.cz);
  k.add(['stone', 'stone'], band(offset(pool, 0.9), pool, 0.55, 0.2));
  k.add('pool', cap(pool, 0.55));
  for (const s of [-1, 1]) for (let z = -22; z <= 22; z += 7.3) { tree(k, b.cx + s * 13, b.cz + z, r, 'broad', 0.2); lamp(k, b.cx + s * 8.8, b.cz + z + 3.6, s > 0 ? -Math.PI / 2 : Math.PI / 2, 0.2); }
  for (const s of [-1, 1]) k.add(['grass', 'stone'], prism(chamfer(6, 50, 0.8, b.cx + s * 20.5, b.cz), 0.32, 0.2));
}
// A park: lawns, winding paths, a pond with a stone edge, woods and lamps.
function park(k, b, inner, r) {
  const pond = []; for (let i = 0; i < 24; i++) { const a = (i / 24) * Math.PI * 2, rr = 10 + Math.sin(a * 2 + 1) * 3.5 + Math.sin(a * 3 + 2) * 2.5 + r() * 1.5; pond.push([b.cx - 6 + Math.cos(a) * rr * 1.5, b.cz + 4 + Math.sin(a) * rr * 0.9 + Math.cos(a) * 4]); }
  k.add(['grass', 'concrete'], band(inner, offset(pond, 1.4), 0.2, 0));
  k.add(['stone', 'stone'], band(offset(pond, 1.4), pond, 0.28, 0));
  k.add('pool', cap(pond, 0.1));
  const path = (pts, w) => {
    const L = [], R = [];
    for (let i = 0; i < pts.length; i++) {
      const a = pts[Math.max(0, i - 1)], c = pts[Math.min(pts.length - 1, i + 1)], dx = c[0] - a[0], dz = c[1] - a[1], l = Math.hypot(dx, dz) || 1;
      L.push([pts[i][0] - dz / l * w / 2, pts[i][1] + dx / l * w / 2]); R.push([pts[i][0] + dz / l * w / 2, pts[i][1] - dx / l * w / 2]);
    }
    k.add('pavers', cap(L.concat(R.reverse()), 0.23));
  };
  const curve = (p0, p1, p2, n = 18) => { const o = []; for (let i = 0; i <= n; i++) { const t = i / n, u = 1 - t; o.push([u * u * p0[0] + 2 * u * t * p1[0] + t * t * p2[0], u * u * p0[1] + 2 * u * t * p1[1] + t * t * p2[1]]); } return o; };
  const ib = bounds(inner);
  path(curve([ib.x0 + 2, ib.z0 + 6], [b.cx + 10, b.cz - 24], [ib.x1 - 2, ib.z1 - 8]), 3);
  path(curve([ib.x0 + 4, ib.z1 - 2], [b.cx - 26, b.cz - 6], [b.cx + 4, ib.z0 + 2]), 2.6);
  for (let i = 0; i < 46; i++) {
    const x = ib.x0 + 3 + r() * (ib.x1 - ib.x0 - 6), z = ib.z0 + 3 + r() * (ib.z1 - ib.z0 - 6);
    if (Math.hypot((x - b.cx + 6) / 1.3, z - b.cz - 4) < 17) continue;
    tree(k, x, z, r, r() < 0.3 ? 'pine' : 'broad', 0.2);
  }
  for (const [x, z] of [[ib.x0 + 12, ib.z0 + 9], [b.cx + 12, b.cz - 15], [ib.x1 - 10, ib.z1 - 12]]) lamp(k, x, z, r() * 6, 0.2);
}
// A lawn for a building that stands back in its own grounds, with trees about it.
function greenBlock(k, b, inner, r, reserved) {
  k.add(['grass', 'concrete'], prism(inner, 0.2, 0));
  const ib = bounds(inner);
  for (let i = 0; i < 18; i++) {
    const x = ib.x0 + 3 + r() * (ib.x1 - ib.x0 - 6), z = ib.z0 + 3 + r() * (ib.z1 - ib.z0 - 6);
    if (reserved.some((q) => x > q.x0 - 4 && x < q.x1 + 4 && z > q.z0 - 4 && z < q.z1 + 4)) continue;
    tree(k, x, z, r, 'broad', 0.2);
  }
}

// ---------- the city ----------
export async function start({ canvas, labels, onError, spread, go = (href) => { location.href = href; } }) {
  // let the browser handle taps and paint between steps (at most ~12 ms of modelling at a time where a step allows it)
  let since = performance.now();
  const breathe = async () => { if (performance.now() - since < 12) return; await new Promise((ok) => setTimeout(ok, 0)); since = performance.now(); };
  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  } catch (e) { onError && onError(e); return null; }
  renderer.debug.checkShaderErrors = false; // asking for each shader's log froze the page for seconds while the map opened
  const small = Math.min(window.innerWidth, window.innerHeight) < 640;
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.0;

  const scene = new THREE.Scene();
  scene.background = canvasTex(16, 512, (g, w, h) => {
    const gr = g.createLinearGradient(0, 0, 0, h);
    gr.addColorStop(0, '#04050d'); gr.addColorStop(0.38, '#121831'); gr.addColorStop(0.56, '#3a2342'); gr.addColorStop(0.66, '#8c4636'); gr.addColorStop(0.72, '#e0904a'); gr.addColorStop(0.76, '#3b2a33'); gr.addColorStop(1, '#0a0c14');
    g.fillStyle = gr; g.fillRect(0, 0, w, h);
  });
  scene.fog = new THREE.FogExp2(0x2a2231, 0.0016);
  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environmentIntensity = 0.3;
  await breathe();
  const M = materials();
  await breathe();
  M.clock = new THREE.MeshStandardMaterial({ map: canvasTex(128, 128, (g) => {
    g.fillStyle = '#eee8d8'; g.fillRect(0, 0, 128, 128); g.strokeStyle = '#1a1a1a'; g.lineWidth = 6; g.strokeRect(6, 6, 116, 116);
    for (let i = 0; i < 12; i++) { const a = (i / 12) * Math.PI * 2; g.fillStyle = '#1a1a1a'; g.fillRect(64 + Math.cos(a) * 46 - 3, 64 + Math.sin(a) * 46 - 3, 6, 6); }
    g.lineWidth = 5; g.beginPath(); g.moveTo(64, 64); g.lineTo(64, 28); g.moveTo(64, 64); g.lineTo(90, 64); g.stroke();
  }), emissive: 0x3a3020, roughness: 0.5 });

  const camera = new THREE.PerspectiveCamera(42, 1, 1, 4000);

  // light: a low gold sun from the west for long evening shadows, a cool sky, a red rim off the sea
  scene.add(new THREE.HemisphereLight(0x7d7a9e, 0x221a14, 0.9));
  const sun = new THREE.DirectionalLight(0xffc27a, 3.4);
  const sunDir = new THREE.Vector3(-0.72, 0.42, 0.55).normalize();
  sun.castShadow = true;
  sun.shadow.mapSize.set(small ? 2048 : 4096, small ? 2048 : 4096);
  sun.shadow.bias = -0.0003; sun.shadow.normalBias = 0.6;
  scene.add(sun, sun.target);
  const rim = new THREE.DirectionalLight(0xff6a48, 1.0); rim.position.set(300, 160, -380); scene.add(rim);

  const r = rng(2026);
  // the landmarks first, so the ordinary blocks know which ground is taken
  const picks = [], items = [], reserved = [], fronts = [];
  const built = [];
  for (const p of PLACES) {
    await breathe();
    const k = new Kit(M), info = build(p.id, k), s = SITES[p.id], b = blockRect(s.block[0], s.block[1]);
    const site = siteOf(p.id, b, info.front != null ? info.front : bounds(info.foot).z1, info.foot);
    reserved.push(worldBox(info.foot, site, 3));
    if (info.reserve) reserved.push(worldBox(info.reserve, site, 3));
    fronts.push(worldBox(info.foot, site, 6));
    built.push({ p, k, info, site });
  }
  const city = new Kit(M);
  for (const step of layGround(city, M, r, reserved, fronts)) await breathe(step);
  await breathe();
  const cityGroup = new THREE.Group();
  for (const m of city.eachMesh()) { cityGroup.add(m); await breathe(); }
  scene.add(cityGroup);

  for (const { p, k, info, site } of built) {
    const g = new THREE.Group();
    for (const m of k.eachMesh()) { g.add(m); await breathe(); }
    if (info.flame) { // the eternal flame: tongues of fire that never sit still
      const fire = new THREE.Group();
      for (let i = 0; i < 5; i++) { const a = (i / 5) * Math.PI * 2; fire.add(new THREE.Mesh(crown(0.9, 2.4, i * 13, Math.cos(a) * 0.7, 1.6, Math.sin(a) * 0.7), M.fire)); }
      fire.add(new THREE.Mesh(crown(0.8, 2.0, 77, 0, 1.4, 0), M.fireCore));
      fire.position.y = info.flame; fire.userData.flame = true; g.add(fire);
      const pl = new THREE.PointLight(0xff9a3a, 900, 90, 2); pl.position.y = info.flame + 3; pl.userData.flicker = true; g.add(pl);
    }
    g.traverse((o) => { if (o.isMesh) { o.userData.place = p.id; picks.push(o); } });
    // its lot outlined in gold, lit when it's hovered or picked
    const foot = info.foot;
    const halo = new THREE.Mesh(band(offset(foot, 4), offset(foot, 2.6), 0.08, 0.26), new THREE.MeshBasicMaterial({ color: GOLD, transparent: true, opacity: 0, depthWrite: false }));
    g.add(halo);
    g.position.set(site.x, 0, site.z); g.rotation.y = site.rot;
    scene.add(g);
    const anchor = new THREE.Vector3(site.x, info.labelTop || info.top, site.z);
    const fb = bounds(foot);
    items.push({ p, g, halo, anchor, lift: 0, size: Math.max(fb.x1 - fb.x0, fb.z1 - fb.z0), top: info.top, rot: site.rot });
  }
  // blinking aviation lights
  const blinkers = []; scene.traverse((o) => { if (o.isMesh && o.material === M.redLight) blinkers.push(o); });

  // stars
  {
    const n = 700, pos = new Float32Array(n * 3), s = rng(5);
    for (let i = 0; i < n; i++) { const a = s() * Math.PI * 2, e = 0.18 + s() * 1.2, d = 3000; pos.set([Math.cos(a) * Math.cos(e) * d, Math.sin(e) * d, Math.sin(a) * Math.cos(e) * d], i * 3); }
    const sg = new THREE.BufferGeometry(); sg.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    scene.add(new THREE.Points(sg, new THREE.PointsMaterial({ color: 0xfff1d0, size: 1.4, sizeAttenuation: false, fog: false })));
  }

  // ---------- labels (real links, so they work with a keyboard and a screen reader) ----------
  const tags = new Map();
  const live = document.createDocumentFragment();
  items.forEach((it) => {
    const a = document.createElement('a');
    a.href = it.p.href; a.className = 'tlabel' + (it.p.id === 'tower' ? ' main' : ''); a.textContent = it.p.name; a.title = it.p.line;
    a.addEventListener('mouseenter', () => { hover = it.p.id; }); a.addEventListener('mouseleave', () => { hover = null; });
    a.addEventListener('focus', () => { hover = it.p.id; });
    live.appendChild(a); tags.set(it.p.id, a);
  });

  // ---------- camera: orbit by hand, drift by itself ----------
  const FIT = 560;
  const view = { az: 0.75, pol: 0.98, dist: FIT, tx: 0, ty: 30, tz: 10 };
  const want = { ...view };
  let fit = FIT, zoomed = false, idle = 0, dragging = false, moved = 0, last = null, pinch = 0, hover = null;
  const pointers = new Map();
  const clampAll = () => { want.pol = Math.min(1.4, Math.max(0.3, want.pol)); want.dist = Math.min(1100, Math.max(45, want.dist)); };
  canvas.addEventListener('pointerdown', (e) => {
    if (e.pointerType === 'mouse' && e.button) return; // only the main button turns the city or opens a place
    canvas.setPointerCapture(e.pointerId); pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    dragging = true; moved = 0; last = { x: e.clientX, y: e.clientY }; idle = 0;
    if (pointers.size === 2) { const [a, b] = [...pointers.values()]; pinch = Math.hypot(a.x - b.x, a.y - b.y); }
  });
  canvas.addEventListener('pointermove', (e) => {
    const rc = canvas.getBoundingClientRect();
    mouse.set(((e.clientX - rc.left) / rc.width) * 2 - 1, -((e.clientY - rc.top) / rc.height) * 2 + 1); mouseIn = true;
    if (!pointers.has(e.pointerId)) return;
    pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pointers.size === 2) {
      const [a, b] = [...pointers.values()]; const d = Math.hypot(a.x - b.x, a.y - b.y);
      if (pinch) { want.dist *= pinch / d; zoomed = true; } pinch = d; clampAll(); moved += 10; return;
    }
    if (!dragging || !last) return;
    const dx = e.clientX - last.x, dy = e.clientY - last.y; moved += Math.abs(dx) + Math.abs(dy);
    want.az -= dx * 0.006; want.pol -= dy * 0.004; clampAll(); last = { x: e.clientX, y: e.clientY }; idle = 0;
  });
  const up = (e) => {
    if (!pointers.delete(e.pointerId)) return; if (pointers.size < 2) pinch = 0;
    if (pointers.size) return;
    dragging = false;
    if (moved < (e.pointerType === 'mouse' ? 6 : 12) && e.type === 'pointerup') tap(e.clientX, e.clientY);
  };
  // a tap on a building goes straight to its page; true when there was one
  function tap(x, y) {
    const rc = canvas.getBoundingClientRect(); let id = null;
    for (const [dx, dy] of [[0, 0], [0, -8], [0, 8], [-8, 0], [8, 0]]) { // a fingertip off a small building still means it
      mouse.set(((x + dx - rc.left) / rc.width) * 2 - 1, -((y + dy - rc.top) / rc.height) * 2 + 1);
      if ((id = pick())) break;
    }
    if (id) go(PLACES.find((p) => p.id === id).href);
    return !!id;
  }
  canvas.addEventListener('pointerup', up); canvas.addEventListener('pointercancel', up);
  canvas.addEventListener('pointerleave', () => { mouseIn = false; });
  canvas.addEventListener('wheel', (e) => { e.preventDefault(); want.dist *= Math.exp(e.deltaY * 0.0012); zoomed = true; clampAll(); idle = 0; }, { passive: false });

  const ray = new THREE.Raycaster(); const mouse = new THREE.Vector2(); let mouseIn = false;
  function pick() { ray.setFromCamera(mouse, camera); const h = ray.intersectObjects(picks, false)[0]; return h ? h.object.userData.place : null; }

  // ---------- loop ----------
  const clock = new THREE.Clock(); let raf = 0, running = false, started = false, w = 0, h = 0;
  const v = new THREE.Vector3();
  function resize() {
    const rc = canvas.parentElement.getBoundingClientRect();
    const nw = Math.max(1, Math.round(rc.width)), nh = Math.max(1, Math.round(rc.height));
    if (nw === w && nh === h) return; w = nw; h = nh;
    renderer.setSize(w, h, false); camera.aspect = w / h;
    camera.fov = w < 640 ? 52 : 42; camera.updateProjectionMatrix();
    // a tall phone screen sees less of the city across: start further back so the whole city fits
    fit = camera.aspect < 1 ? FIT * Math.pow(1 / camera.aspect, 0.6) : FIT;
    if (!zoomed) { want.dist = fit; if (!started) view.dist = fit; }
    started = true;
  }
  let frameNo = 0;
  const still = !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches); // no drifting for people who turned motion off
  const toAnchor = new THREE.Vector3();
  // Is another landmark between the camera and this one's label? Then its label fades.
  function behind(it) {
    toAnchor.copy(it.anchor).sub(camera.position); const d = toAnchor.length(); toAnchor.normalize();
    ray.set(camera.position, toAnchor); ray.far = d - 1;
    const hit = ray.intersectObjects(picks, false)[0]; ray.far = Infinity;
    return !!(hit && hit.object.userData.place !== it.p.id);
  }
  function placeSun() {
    // the shadow follows what the camera looks at, sized to the view, so it's sharp up close
    const ext = Math.min(420, Math.max(70, view.dist * 0.7));
    const c = sun.shadow.camera;
    if (c.right !== ext) { Object.assign(c, { left: -ext, right: ext, top: ext, bottom: -ext, near: 10, far: 1400 }); c.updateProjectionMatrix(); }
    sun.target.position.set(view.tx, 0, view.tz);
    sun.position.copy(sunDir).multiplyScalar(650).add(sun.target.position);
  }
  function frame() {
    if (!running) return;
    frameNo++;
    raf = requestAnimationFrame(frame);
    resize();
    const dt = Math.min(clock.getDelta(), 0.05), t = clock.elapsedTime;
    idle += dt;
    if (!dragging && idle > 4 && !still) want.az += dt * 0.05;
    const kk = 1 - Math.pow(0.0015, dt);
    for (const key of ['az', 'pol', 'dist', 'tx', 'ty', 'tz']) view[key] += (want[key] - view[key]) * kk;
    camera.position.set(view.tx + Math.sin(view.az) * Math.sin(view.pol) * view.dist, view.ty + Math.cos(view.pol) * view.dist, view.tz + Math.cos(view.az) * Math.sin(view.pol) * view.dist);
    camera.lookAt(view.tx, view.ty, view.tz);
    scene.fog.density = 0.0016 * Math.min(1, FIT / view.dist); // the far view isn't lost in the haze
    placeSun();

    const hov = mouseIn && !dragging ? pick() : null;
    canvas.style.cursor = hov ? 'pointer' : dragging ? 'grabbing' : 'grab';
    const lit = hov || hover;
    const blink = Math.sin(t * 3) > -0.2;
    for (const b of blinkers) b.visible = blink;
    for (const it of items) {
      const on = it.p.id === lit;
      it.lift += ((on ? 1 : 0) - it.lift) * kk;
      it.g.position.y = it.lift * 0.8; it.halo.material.opacity = it.lift * 0.95;
      it.g.traverse((o) => {
        if (o.userData.flame) { o.scale.set(1 + Math.sin(t * 13) * 0.07, 1 + Math.sin(t * 9.3) * 0.14, 1 + Math.cos(t * 11) * 0.07); o.rotation.y = t * 0.8; }
        if (o.userData.flicker) o.intensity = 900 + Math.sin(t * 17) * 120 + Math.sin(t * 7.1) * 90;
      });
      // labels follow their buildings
      const tag = tags.get(it.p.id);
      v.copy(it.anchor); v.y += it.lift; v.project(camera);
      const vis = v.z < 1 && Math.abs(v.x) < 1.2 && v.y > -1.1;
      tag.style.display = vis ? '' : 'none'; it.at = null;
      if (vis) {
        const dist = camera.position.distanceTo(it.anchor);
        // a label whose building is above the frame stays pinned at the top edge
        const tw = tag.offsetWidth || 80, half = tw / 2 + 4;
        const sx = Math.min(w - half, Math.max(half, ((v.x + 1) / 2) * w)), sy = Math.max(34, ((1 - v.y) / 2) * h);
        it.at = { x: sx, y: sy, w: tw, h: tag.offsetHeight || 26, first: it.p.id === 'tower' };
        if (frameNo % 8 === 0) it.hidden = behind(it);
        tag.classList.toggle('behind', !!it.hidden && it.p.id !== lit);
        tag.style.zIndex = String(10000 - Math.round(dist));
        tag.classList.toggle('lit', it.p.id === lit);
      }
    }
    // labels that would cover each other step apart (app.js spread), gliding there so nothing jumps
    const seen = items.filter((it) => it.at), to = spread ? spread(seen.map((it) => it.at), w, h) : [];
    seen.forEach((it, i) => {
      const s = to[i] || { dx: 0, up: 0, stem: 7 }, tag = tags.get(it.p.id);
      if (!it.now || frameNo === 1) it.now = { ...s }; else for (const key of ['dx', 'up', 'stem']) it.now[key] += (s[key] - it.now[key]) * kk;
      if (spread) spread.put(tag, it.now);
      tag.style.transform = `translate(-50%,-100%) translate(${it.at.x + it.now.dx}px,${it.at.y - it.now.up}px)`;
    });
    renderer.render(scene, camera);
  }
  const api = {
    tap,
    play() { if (running) return; running = true; clock.getDelta(); frame(); },
    pause() { running = false; cancelAnimationFrame(raf); },
    hover(id) { hover = id; },
    snap() { Object.assign(view, want); }, // jump straight to where the camera is heading (tests)
    look({ zoom, ...o }) { if (zoom) { camera.zoom = zoom; camera.updateProjectionMatrix(); } Object.assign(want, o); zoomed = true; idle = -1e9; Object.assign(view, want); }, // put the camera anywhere (tests, and the still pictures; zoom < 1 = more around the edges)
    state() { return { ...view, places: items.length, meshes: picks.length, calls: renderer.info.render.calls, triangles: renderer.info.render.triangles }; },
    // Every geometry in the scene by kind: the city is modelled, so no stock primitive may appear.
    audit() {
      const kinds = {};
      scene.traverse((o) => { if (o.geometry) kinds[o.geometry.type] = (kinds[o.geometry.type] || 0) + 1; });
      const banned = Object.keys(kinds).filter((t) => PRIMITIVES.includes(t));
      return { kinds, banned };
    },
  };
  // the first picture is drawn before anything is handed over, so the swap from the still picture is unseen
  resize(); Object.assign(view, want); camera.position.set(view.tx + Math.sin(view.az) * Math.sin(view.pol) * view.dist, view.ty + Math.cos(view.pol) * view.dist, view.tz + Math.cos(view.az) * Math.sin(view.pol) * view.dist);
  camera.lookAt(view.tx, view.ty, view.tz); camera.updateMatrixWorld(); placeSun();
  if (renderer.compileAsync) await renderer.compileAsync(scene, camera).catch(() => {});
  for (const p of [...(renderer.info.programs || [])]) { if (p.getUniforms) p.getUniforms(); since = 0; await breathe(); } // one shader at a time, never all in one freeze
  renderer.render(scene, camera);
  labels.replaceChildren(live);
  canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); api.pause(); onError && onError(new Error('webgl context lost')); });
  return api;
}
// Stock Three.js shapes that must never be in the city (his standard: no boxes, cylinders or circles).
export const PRIMITIVES = ['BoxGeometry', 'CylinderGeometry', 'CircleGeometry', 'RingGeometry', 'SphereGeometry', 'ConeGeometry', 'TorusGeometry', 'TorusKnotGeometry', 'PlaneGeometry', 'CapsuleGeometry', 'IcosahedronGeometry', 'OctahedronGeometry', 'DodecahedronGeometry', 'TetrahedronGeometry'];
