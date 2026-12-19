// Tour the Empire — a real 3D city (owner, 2026-12-19: "the map is flat … rebuild it as a real 3D
// visualization with depth"). Three.js r170 (vendor/, MIT), loaded only when the tour opens.
// Every building is a place on the site: drag to turn the city, pinch or scroll to zoom, tap a
// building (or its label) to fly to it, then "Go inside". No WebGL = the place list under the
// map still works (app.js shows it as the whole tour).
import * as THREE from './vendor/three.module.min.js';
import { RoomEnvironment } from './vendor/RoomEnvironment.js';

const GOLD = 0xd4af37, RED = 0xaf3e3b, NIGHT = 0x0b0b0b;

// The places. Lines describe what each page already has; nothing invented.
export const PLACES = [
  { id: 'tower', name: 'Empire Tower', href: 'let-s-do-business.html', line: "Let's do business." },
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

// ---------- textures drawn in code (no image files) ----------
function canvasTex(w, h, draw, repeat) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  if (repeat) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(repeat[0], repeat[1]); }
  return t;
}
let seed = 7;
const rnd = () => { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; };

// A facade: a grid of windows, some lit. Used as both the colour map and the glow map.
function facade({ cols = 6, rows = 10, wall = '#1a1a1a', frame = '#0d0d0d', lit = 0.55, warm = '#ffd88a', cold = '#2b3440' }) {
  const w = 256, h = 512;
  const color = canvasTex(w, h, (g) => {
    g.fillStyle = wall; g.fillRect(0, 0, w, h);
    const cw = w / cols, rh = h / rows;
    for (let y = 0; y < rows; y++) for (let x = 0; x < cols; x++) {
      g.fillStyle = frame; g.fillRect(x * cw + cw * 0.12, y * rh + rh * 0.14, cw * 0.76, rh * 0.7);
      g.fillStyle = cold; g.fillRect(x * cw + cw * 0.18, y * rh + rh * 0.2, cw * 0.64, rh * 0.58);
    }
  });
  seed = 11 + cols * 31 + rows;
  const glow = canvasTex(w, h, (g) => {
    g.fillStyle = '#000'; g.fillRect(0, 0, w, h);
    const cw = w / cols, rh = h / rows;
    for (let y = 0; y < rows; y++) for (let x = 0; x < cols; x++) {
      if (rnd() > lit) continue;
      const a = 0.55 + rnd() * 0.45;
      g.globalAlpha = a; g.fillStyle = warm;
      g.fillRect(x * cw + cw * 0.18, y * rh + rh * 0.2, cw * 0.64, rh * 0.58);
    }
    g.globalAlpha = 1;
  });
  return { color, glow };
}

function groundTex() {
  return canvasTex(512, 512, (g, w, h) => {
    g.fillStyle = '#151311'; g.fillRect(0, 0, w, h);
    seed = 3;
    for (let i = 0; i < 2600; i++) { const v = 18 + rnd() * 22; g.fillStyle = `rgb(${v},${v - 2},${v - 4})`; g.fillRect(rnd() * w, rnd() * h, 2, 2); }
    g.strokeStyle = 'rgba(0,0,0,.55)'; g.lineWidth = 3;
    for (let i = 0; i <= 8; i++) { g.beginPath(); g.moveTo(i * 64, 0); g.lineTo(i * 64, h); g.stroke(); g.beginPath(); g.moveTo(0, i * 64); g.lineTo(w, i * 64); g.stroke(); }
  }, [14, 14]);
}

function skyTex() {
  return canvasTex(16, 512, (g, w, h) => {
    const gr = g.createLinearGradient(0, 0, 0, h);
    gr.addColorStop(0, '#05030a'); gr.addColorStop(0.45, '#1d0a12'); gr.addColorStop(0.62, '#5a1a14'); gr.addColorStop(0.7, '#a4482a'); gr.addColorStop(0.74, '#2a0d0b'); gr.addColorStop(1, '#0b0b0b');
    g.fillStyle = gr; g.fillRect(0, 0, w, h);
  });
}

function blueprintTex() {
  return canvasTex(256, 256, (g, w, h) => {
    g.fillStyle = '#0d3d7a'; g.fillRect(0, 0, w, h);
    g.strokeStyle = 'rgba(160,210,255,.35)'; g.lineWidth = 1;
    for (let i = 0; i <= 16; i++) { g.beginPath(); g.moveTo(i * 16, 0); g.lineTo(i * 16, h); g.stroke(); g.beginPath(); g.moveTo(0, i * 16); g.lineTo(w, i * 16); g.stroke(); }
    g.strokeStyle = 'rgba(220,240,255,.9)'; g.lineWidth = 3;
    g.strokeRect(40, 40, 176, 120); g.beginPath(); g.moveTo(40, 40); g.lineTo(128, 10); g.lineTo(216, 40); g.stroke();
    g.strokeRect(70, 90, 40, 70); g.strokeRect(146, 70, 44, 34);
  });
}

// ---------- materials ----------
function mats() {
  const std = (o) => new THREE.MeshStandardMaterial(o);
  return {
    gold: std({ color: GOLD, metalness: 1, roughness: 0.28, emissive: 0x3a2a05, emissiveIntensity: 0.4 }),
    red: std({ color: RED, roughness: 0.55 }),
    stone: std({ color: 0xd9d1c3, roughness: 0.8 }),
    marble: std({ color: 0xeeeae2, roughness: 0.35, metalness: 0.05 }),
    dark: std({ color: 0x1c1c1c, roughness: 0.7 }),
    darker: std({ color: 0x111111, roughness: 0.9 }),
    brick: std({ color: 0x7a2e22, roughness: 0.85 }),
    roof: std({ color: 0x2a0d0b, roughness: 0.6 }),
    slate: std({ color: 0x2b2f36, roughness: 0.6 }),
    glass: std({ color: 0x1b2836, metalness: 0.9, roughness: 0.08, envMapIntensity: 1.4 }),
    steel: std({ color: 0x8a8f96, metalness: 0.9, roughness: 0.3 }),
    road: std({ color: 0x0e0e0e, roughness: 0.95 }),
    lampGlow: new THREE.MeshBasicMaterial({ color: 0xffe2a0 }),
    fire: new THREE.MeshBasicMaterial({ color: 0xffa23a }),
    fireCore: new THREE.MeshBasicMaterial({ color: 0xfff2b0 }),
    heart: std({ color: 0xff3b4f, emissive: 0xff1a3a, emissiveIntensity: 1.6, roughness: 0.4 }),
    stained: std({ color: 0x401010, emissive: 0xff8a3a, emissiveIntensity: 1.2, roughness: 0.5 }),
    water: std({ color: 0x08121b, metalness: 0.15, roughness: 0.55, envMapIntensity: 0.12 }),
    grass: std({ color: 0x162214, roughness: 1 }),
  };
}

function facadeMat(opts, base = {}) {
  const f = facade(opts);
  return new THREE.MeshStandardMaterial({ map: f.color, emissiveMap: f.glow, emissive: 0xffffff, emissiveIntensity: 1.25, roughness: 0.55, metalness: 0.1, ...base });
}

// ---------- building kit ----------
function box(w, h, d, m, x = 0, y = 0, z = 0) {
  const o = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m);
  o.position.set(x, y + h / 2, z); o.castShadow = o.receiveShadow = true; return o;
}
function cyl(rt, rb, h, m, x = 0, y = 0, z = 0, seg = 24) {
  const o = new THREE.Mesh(new THREE.CylinderGeometry(rt, rb, h, seg), m);
  o.position.set(x, y + h / 2, z); o.castShadow = o.receiveShadow = true; return o;
}
// A gable roof: a triangular prism along the x axis.
function gable(w, h, d, m, y, alongZ = false) {
  const s = new THREE.Shape(); s.moveTo(-d / 2, 0); s.lineTo(0, h); s.lineTo(d / 2, 0); s.lineTo(-d / 2, 0);
  const g = new THREE.ExtrudeGeometry(s, { depth: w, bevelEnabled: false });
  g.translate(0, 0, -w / 2); if (!alongZ) g.rotateY(Math.PI / 2);
  const o = new THREE.Mesh(g, m); o.position.y = y; o.castShadow = o.receiveShadow = true; return o;
}
// A facade box: windows on the four sides, plain top and bottom.
function tower(w, h, d, fm, top, y = 0) {
  const o = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), [fm, fm, top, top, fm, fm]);
  o.position.y = y + h / 2; o.castShadow = o.receiveShadow = true; return o;
}

function build(id, M) {
  const g = new THREE.Group();
  const add = (...o) => o.forEach((x) => g.add(x));
  switch (id) {
    case 'tower': {
      const fm = facadeMat({ cols: 8, rows: 26, wall: '#16181c', lit: 0.62 }, { metalness: 0.6, roughness: 0.25 });
      fm.map.repeat.set(1, 1);
      add(box(13, 1.2, 13, M.marble));
      add(tower(10, 26, 10, fm, M.dark, 1.2));
      add(box(10.6, 0.6, 10.6, M.gold, 0, 27.2));
      add(tower(7.6, 12, 7.6, fm, M.dark, 27.8));
      add(box(8.2, 0.5, 8.2, M.gold, 0, 39.8));
      add(tower(5, 7, 5, fm, M.dark, 40.3));
      add(box(5.6, 0.5, 5.6, M.gold, 0, 47.3));
      // the crown
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * Math.PI * 2; const p = cyl(0, 0.45, 2.4, M.gold, Math.cos(a) * 2.4, 47.8, Math.sin(a) * 2.4, 4); add(p);
      }
      add(cyl(0.5, 1.6, 2, M.gold, 0, 47.8));
      add(cyl(0.05, 0.35, 9, M.gold, 0, 49.8, 0, 8));
      const beacon = new THREE.Mesh(new THREE.SphereGeometry(0.45, 16, 12), new THREE.MeshBasicMaterial({ color: 0xff5a4a }));
      beacon.position.y = 59; beacon.userData.blink = true; add(beacon);
      // entrance canopy
      add(box(6, 0.4, 2.4, M.gold, 0, 5, 6.2), box(2.6, 3.6, 0.3, M.glass, 0, 1.2, 5.05));
      g.userData.top = 61; break;
    }
    case 'church': {
      add(box(7, 0.6, 12, M.stone));
      add(box(6, 6, 10, M.stone, 0, 0.6));
      add(gable(10.4, 3.6, 6.8, M.slate, 6.6, true));
      // stained windows down both sides
      for (let i = -1; i <= 1; i++) for (const s of [-1, 1]) add(box(0.15, 2.6, 1.1, M.stained, s * 3.02, 2.2, i * 3));
      // bell tower and spire at the front
      add(box(3, 11, 3, M.stone, 0, 0.6, 5.6));
      add(box(1.2, 1.8, 0.15, M.stained, 0, 8, 7.13));
      add(cyl(0, 2.3, 7, M.slate, 0, 11.6, 5.6, 4).rotateY(Math.PI / 4));
      add(box(0.25, 2.4, 0.25, M.gold, 0, 18.4, 5.6), box(1.3, 0.25, 0.25, M.gold, 0, 19.6, 5.6));
      add(box(1.6, 2.6, 0.2, M.roof, 0, 0.6, 7.15));
      g.userData.top = 22; break;
    }
    case 'charity': {
      const fm = facadeMat({ cols: 4, rows: 4, wall: '#5b2219', frame: '#2a0d0b', lit: 0.7 });
      add(tower(9, 8, 7, fm, M.roof));
      add(box(9.6, 0.5, 7.6, M.stone, 0, 8));
      // heart sign on the roof
      const s = new THREE.Shape();
      s.moveTo(0, -1.2); s.bezierCurveTo(-0.2, -1, -2, 0, -1.6, 0.9); s.bezierCurveTo(-1.3, 1.6, -0.3, 1.6, 0, 0.8);
      s.bezierCurveTo(0.3, 1.6, 1.3, 1.6, 1.6, 0.9); s.bezierCurveTo(2, 0, 0.2, -1, 0, -1.2);
      const hg = new THREE.ExtrudeGeometry(s, { depth: 0.5, bevelEnabled: true, bevelSize: 0.08, bevelThickness: 0.08, bevelSegments: 3 });
      const heart = new THREE.Mesh(hg, M.heart); heart.position.set(0, 11, -0.25); heart.scale.setScalar(1.3); heart.castShadow = true;
      heart.userData.beat = true; add(heart);
      add(box(0.3, 2, 0.3, M.dark, -1, 8.5), box(0.3, 2, 0.3, M.dark, 1, 8.5));
      add(box(2.4, 3, 0.3, M.red, 0, 0, 3.55));
      g.userData.top = 14.5; break;
    }
    case 'invest': {
      // a classical exchange: steps, columns, pediment
      add(box(13, 0.5, 9, M.marble), box(12, 0.5, 8, M.marble, 0, 0.5), box(11, 0.5, 7, M.marble, 0, 1));
      add(box(9.4, 6, 4.4, M.stone, 0, 1.5, -1));
      for (let i = 0; i < 6; i++) add(cyl(0.38, 0.45, 6, M.marble, -4.6 + i * 1.84, 1.5, 2.4, 16));
      add(box(11, 0.9, 7, M.marble, 0, 7.5));
      add(gable(11, 2.2, 7, M.marble, 8.4));
      add(box(11.2, 0.25, 0.3, M.gold, 0, 8.4, 3.55));
      add(box(2.2, 3.6, 0.2, M.gold, 0, 1.5, 1.21));
      g.userData.top = 13; break;
    }
    case 'money': {
      // the vault: a round hall with a gold dome and a vault door
      add(cyl(6.2, 6.6, 0.8, M.marble, 0, 0, 0, 40));
      add(cyl(5, 5, 6, M.stone, 0, 0.8, 0, 40));
      const dome = new THREE.Mesh(new THREE.SphereGeometry(5.1, 40, 20, 0, Math.PI * 2, 0, Math.PI / 2), M.gold);
      dome.position.y = 6.8; dome.castShadow = true; add(dome);
      add(cyl(0.6, 0.8, 1.6, M.gold, 0, 11.8));
      const door = new THREE.Mesh(new THREE.CylinderGeometry(1.8, 1.8, 0.5, 40), M.steel);
      door.rotation.x = Math.PI / 2; door.position.set(0, 3.4, 5.05); door.castShadow = true; add(door);
      for (let i = 0; i < 6; i++) { const sp = box(0.18, 1.6, 0.18, M.gold); sp.position.set(0, 3.4, 5.4); sp.rotation.z = (i / 6) * Math.PI; add(sp); }
      // stacked gold bars by the door
      for (let r = 0; r < 3; r++) for (let i = 0; i < 3 - r; i++) add(box(1.1, 0.45, 0.6, M.gold, 3.4 + i * 1.15 + r * 0.58, 0.8 + r * 0.45, 5.6));
      g.userData.top = 15; break;
    }
    case 'merch': {
      const fm = facadeMat({ cols: 5, rows: 3, wall: '#202020', lit: 0.8 });
      add(tower(9, 5.5, 7, fm, M.dark));
      add(box(9.4, 0.6, 7.4, M.gold, 0, 5.5));
      // striped awning
      const aw = new THREE.Group();
      for (let i = 0; i < 9; i++) { const s = box(1, 0.12, 2.6, i % 2 ? M.marble : M.red, -4 + i, 0, 0); aw.add(s); }
      aw.position.set(0, 3.6, 4.6); aw.rotation.x = 0.35; add(aw);
      add(box(7.6, 2.6, 0.15, M.glass, 0, 0.4, 3.55));
      add(box(6, 1.3, 0.3, M.red, 0, 6.2, 3.3));
      g.userData.top = 10; break;
    }
    case 'jobs': {
      // a glass office with floor plates
      const fm = facadeMat({ cols: 7, rows: 9, wall: '#0f1a24', frame: '#0b1218', cold: '#1e3448', lit: 0.5, warm: '#bfe3ff' }, { metalness: 0.7, roughness: 0.15 });
      add(tower(8, 16, 8, fm, M.dark));
      for (let i = 1; i < 4; i++) add(box(8.5, 0.3, 8.5, M.steel, 0, i * 4));
      add(box(8.6, 0.6, 8.6, M.steel, 0, 16));
      add(box(1.6, 1.6, 1.6, M.dark, 2, 16.6), cyl(0.1, 0.1, 3.5, M.steel, -2.5, 16.6, -2.5, 6));
      g.userData.top = 22; break;
    }
    case 'gym': {
      const fm = facadeMat({ cols: 8, rows: 2, wall: '#202020', lit: 0.9 });
      add(tower(12, 5, 8, fm, M.dark));
      add(box(12.4, 0.4, 8.4, M.red, 0, 5));
      // giant dumbbell on the roof
      const db = new THREE.Group();
      db.add(cyl(0.25, 0.25, 8, M.steel, 0, -4, 0, 16));
      for (const s of [-1, 1]) { db.add(cyl(1.5, 1.5, 0.7, M.dark, 0, s * 3.2 - 0.35, 0, 28)); db.add(cyl(1.1, 1.1, 0.5, M.dark, 0, s * 2.5 - 0.25, 0, 28)); }
      db.rotation.z = Math.PI / 2; db.position.y = 7.2; db.userData.spin = true; add(db);
      add(box(0.6, 1.4, 0.6, M.gold, -1.5, 5.4), box(0.6, 1.4, 0.6, M.gold, 1.5, 5.4));
      g.userData.top = 11; break;
    }
    case 'literacy': {
      // the school: a hall with a clock tower
      const fm = facadeMat({ cols: 6, rows: 3, wall: '#6e2a1f', frame: '#2a0d0b', lit: 0.65 });
      add(tower(11, 7, 7, fm, M.roof));
      add(gable(11.4, 2.4, 7.6, M.slate, 7));
      add(box(3, 6, 3, M.brick, 0, 7));
      const clock = cyl(1.1, 1.1, 0.2, M.marble, 0, 0, 0, 32); clock.rotation.x = Math.PI / 2; clock.position.set(0, 11, 1.55); add(clock);
      add(box(0.12, 0.8, 0.1, M.darker, 0, 11, 1.7), box(0.6, 0.12, 0.1, M.darker, 0.25, 11, 1.7));
      add(cyl(0, 2.2, 3, M.slate, 0, 13, 0, 4).rotateY(Math.PI / 4));
      add(box(2.4, 3, 0.25, M.gold, 0, 0, 3.55));
      g.userData.top = 17.5; break;
    }
    case 'motivation': {
      // a monument with an eternal flame
      add(box(7, 0.8, 7, M.marble), box(5, 0.8, 5, M.marble, 0, 0.8));
      add(cyl(1.2, 1.8, 12, M.stone, 0, 1.6, 0, 8));
      add(cyl(2.2, 1.2, 1.4, M.gold, 0, 13.6, 0, 24));
      const fire = new THREE.Group();
      const f1 = new THREE.Mesh(new THREE.ConeGeometry(1.4, 3.6, 16), M.fire); f1.position.y = 1.8;
      const f2 = new THREE.Mesh(new THREE.ConeGeometry(0.8, 2.4, 16), M.fireCore); f2.position.y = 1.4;
      fire.add(f1, f2); fire.position.y = 15; fire.userData.flame = true; add(fire);
      const pl = new THREE.PointLight(0xff9a3a, 60, 40, 2); pl.position.y = 17; pl.userData.flicker = true; add(pl);
      g.userData.top = 21; break;
    }
    case 'blueprint': {
      const bt = blueprintTex(); const bm = new THREE.MeshStandardMaterial({ map: bt, emissiveMap: bt, emissive: 0xffffff, emissiveIntensity: 0.55, roughness: 0.6 });
      const fm = facadeMat({ cols: 6, rows: 4, wall: '#1b2433', frame: '#0e141d', lit: 0.6, warm: '#9fd0ff' });
      add(tower(10, 8, 8, fm, M.dark));
      // a giant drafting table on the roof showing the plan
      const tbl = new THREE.Mesh(new THREE.BoxGeometry(7, 0.3, 5), [M.dark, M.dark, bm, M.dark, M.dark, M.dark]);
      tbl.position.set(0, 9.6, 0); tbl.rotation.x = -0.45; tbl.castShadow = true; add(tbl);
      add(box(0.3, 1.6, 0.3, M.steel, -3, 8, 1), box(0.3, 1.6, 0.3, M.steel, 3, 8, 1));
      g.userData.top = 13; break;
    }
    case 'networking': {
      const fm = facadeMat({ cols: 5, rows: 6, wall: '#1c1c1c', lit: 0.6 });
      add(tower(8, 11, 8, fm, M.dark));
      // the mast with rings
      add(cyl(0.18, 0.35, 12, M.steel, 0, 11, 0, 8));
      for (let i = 0; i < 3; i++) {
        const ring = new THREE.Mesh(new THREE.TorusGeometry(1.6 + i * 0.9, 0.08, 8, 48), new THREE.MeshBasicMaterial({ color: GOLD, transparent: true, opacity: 0.85 }));
        ring.rotation.x = Math.PI / 2; ring.position.y = 16 + i * 2; ring.userData.pulse = i; add(ring);
      }
      const dish = new THREE.Mesh(new THREE.SphereGeometry(1.6, 24, 12, 0, Math.PI * 2, 0, Math.PI / 3), M.steel);
      dish.position.set(2.6, 12, 2.6); dish.rotation.x = -0.9; dish.castShadow = true; add(dish);
      g.userData.top = 23; break;
    }
    case 'deals': {
      // market stalls under coloured canopies
      add(box(13, 0.3, 9, M.stone));
      const tint = [RED, GOLD, 0x2a6fd0, RED, GOLD, 0x2e8b57];
      for (let i = 0; i < 6; i++) {
        const x = -4.2 + (i % 3) * 4.2, z = i < 3 ? -2.2 : 2.4;
        add(box(3, 1.2, 2, M.dark, x, 0.3, z));
        for (const sx of [-1.4, 1.4]) add(cyl(0.08, 0.08, 3, M.steel, x + sx, 0.3, z + 0.9, 6));
        const c = new THREE.Mesh(new THREE.ConeGeometry(2.3, 1.2, 4), new THREE.MeshStandardMaterial({ color: tint[i], roughness: 0.6 }));
        c.rotation.y = Math.PI / 4; c.position.set(x, 3.9, z); c.castShadow = true; add(c);
        add(box(2.4, 0.4, 1.4, i % 2 ? M.gold : M.red, x, 1.5, z));
      }
      g.userData.top = 7; break;
    }
  }
  return g;
}

// ---------- the city ----------
export function start({ canvas, labels, panel, onError }) {
  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  } catch (e) { onError && onError(e); return null; }
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;

  const scene = new THREE.Scene();
  scene.background = skyTex();
  scene.fog = new THREE.FogExp2(0x1a0c0c, 0.0062);
  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environmentIntensity = 0.35;
  const M = mats();

  const camera = new THREE.PerspectiveCamera(42, 1, 0.5, 900);

  // light: a low gold sun for long shadows, a cool sky fill, a red rim
  scene.add(new THREE.HemisphereLight(0x6a5a7a, 0x1a0d08, 0.9));
  const sun = new THREE.DirectionalLight(0xffc27a, 3.2);
  sun.position.set(-70, 55, 40); sun.castShadow = true;
  const small = Math.min(window.innerWidth, window.innerHeight) < 640;
  sun.shadow.mapSize.set(small ? 1024 : 2048, small ? 1024 : 2048); // lighter on phones
  Object.assign(sun.shadow.camera, { left: -70, right: 70, top: 70, bottom: -70, near: 10, far: 220 });
  sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.04;
  scene.add(sun);
  const rim = new THREE.DirectionalLight(0xff5a40, 1.1); rim.position.set(60, 30, -70); scene.add(rim);

  // the island: ground, a gold-edged rim, water around it
  const water = new THREE.Mesh(new THREE.CircleGeometry(400, 64), M.water); water.rotation.x = -Math.PI / 2; water.position.y = -2.2; scene.add(water);
  const island = new THREE.Mesh(new THREE.CylinderGeometry(62, 58, 4, 96), [new THREE.MeshStandardMaterial({ color: 0x1b1816, roughness: 0.9 }), new THREE.MeshStandardMaterial({ map: groundTex(), roughness: 0.95 }), M.dark]);
  island.position.y = -2; island.receiveShadow = true; scene.add(island);
  const edge = new THREE.Mesh(new THREE.TorusGeometry(62, 0.35, 8, 128), M.gold); edge.rotation.x = Math.PI / 2; edge.position.y = 0; scene.add(edge);

  // the plaza around the tower and the ring road
  const ring = new THREE.Mesh(new THREE.RingGeometry(14, 20, 96), M.road); ring.rotation.x = -Math.PI / 2; ring.position.y = 0.03; ring.receiveShadow = true; scene.add(ring);
  const plaza = new THREE.Mesh(new THREE.CircleGeometry(14, 64), new THREE.MeshStandardMaterial({ color: 0x2a2622, roughness: 0.5, metalness: 0.2 })); plaza.rotation.x = -Math.PI / 2; plaza.position.y = 0.04; plaza.receiveShadow = true; scene.add(plaza);
  const inlay = new THREE.Mesh(new THREE.RingGeometry(12.6, 13, 96), M.gold); inlay.rotation.x = -Math.PI / 2; inlay.position.y = 0.06; scene.add(inlay);
  // a dashed centre line on the ring road
  for (let i = 0; i < 48; i++) {
    const a = (i / 48) * Math.PI * 2; const d = new THREE.Mesh(new THREE.PlaneGeometry(0.25, 1.1), M.lampGlow);
    d.rotation.x = -Math.PI / 2; d.rotation.z = -a; d.position.set(Math.cos(a) * 17, 0.05, Math.sin(a) * 17); scene.add(d);
  }

  const outer = PLACES.filter((p) => p.id !== 'tower');
  const R = 38;
  const picks = []; const items = [];
  const lampGeo = new THREE.SphereGeometry(0.35, 12, 8);
  PLACES.forEach((p) => {
    const g = build(p.id, M);
    if (p.id === 'tower') { g.scale.setScalar(0.8); g.userData.top = 61 * 0.8; }
    let ang = 0;
    if (p.id !== 'tower') {
      const i = outer.indexOf(p); ang = (i / outer.length) * Math.PI * 2 + 0.2;
      const r = R + (i % 2 ? 3 : -1);
      g.position.set(Math.cos(ang) * r, 0, Math.sin(ang) * r);
      g.rotation.y = -ang - Math.PI / 2; // front door to the plaza
      // the street from the ring road to its door
      const len = r - 20 - 5;
      const st = new THREE.Mesh(new THREE.PlaneGeometry(3.2, len), M.road);
      st.rotation.x = -Math.PI / 2; st.rotation.z = -ang + Math.PI / 2;
      const mid = 20 + len / 2; st.position.set(Math.cos(ang) * mid, 0.02, Math.sin(ang) * mid); st.receiveShadow = true; scene.add(st);
      // two lamps along it
      for (const s of [-1, 1]) {
        const lx = Math.cos(ang) * (mid + 2) + Math.cos(ang + Math.PI / 2) * s * 2.6, lz = Math.sin(ang) * (mid + 2) + Math.sin(ang + Math.PI / 2) * s * 2.6;
        const post = cyl(0.08, 0.12, 3.2, M.dark, lx, 0, lz, 6); scene.add(post);
        const bulb = new THREE.Mesh(lampGeo, M.lampGlow); bulb.position.set(lx, 3.35, lz); scene.add(bulb);
      }
    }
    g.traverse((o) => { if (o.isMesh) { o.userData.place = p.id; picks.push(o); } });
    // a gold ring at the foot that lights up on hover
    const halo = new THREE.Mesh(new THREE.RingGeometry(p.id === 'tower' ? 8.5 : 7, p.id === 'tower' ? 9.3 : 7.8, 64), new THREE.MeshBasicMaterial({ color: GOLD, transparent: true, opacity: 0, depthWrite: false }));
    halo.rotation.x = -Math.PI / 2; halo.position.y = 0.08; g.add(halo);
    scene.add(g);
    const anchor = new THREE.Vector3(g.position.x, g.userData.top || 12, g.position.z);
    items.push({ p, g, halo, anchor, ang, lift: 0 });
  });

  // trees: dark cones dotted between the streets
  const treeGeo = new THREE.ConeGeometry(1.1, 3.4, 8); const trunk = new THREE.CylinderGeometry(0.15, 0.2, 0.8, 6);
  const leaf = new THREE.MeshStandardMaterial({ color: 0x1d3320, roughness: 0.9 });
  seed = 91;
  for (let i = 0; i < 70; i++) {
    const a = rnd() * Math.PI * 2, r = 22 + rnd() * 36;
    const near = items.some((it) => it.p.id !== 'tower' && Math.hypot(it.g.position.x - Math.cos(a) * r, it.g.position.z - Math.sin(a) * r) < 9);
    const onStreet = outer.some((_, j) => { const sa = (j / outer.length) * Math.PI * 2 + 0.2; let d = Math.abs(((a - sa + Math.PI * 3) % (Math.PI * 2)) - Math.PI); return d * r < 3.5; });
    if (near || onStreet || r > 59) continue;
    const t = new THREE.Mesh(treeGeo, leaf); const k = new THREE.Mesh(trunk, M.dark);
    const s = 0.8 + rnd() * 0.7; t.scale.setScalar(s);
    t.position.set(Math.cos(a) * r, 0.8 + 1.7 * s, Math.sin(a) * r); k.position.set(t.position.x, 0.4, t.position.z);
    t.castShadow = k.castShadow = true; scene.add(t, k);
  }
  // a fountain in the plaza in front of the tower
  scene.add(cyl(3.2, 3.4, 0.7, M.marble, 0, 0, 11, 40));
  const pool = new THREE.Mesh(new THREE.CircleGeometry(2.9, 40), new THREE.MeshStandardMaterial({ color: 0x1e4a6a, emissive: 0x0a2840, metalness: 0.5, roughness: 0.1 }));
  pool.rotation.x = -Math.PI / 2; pool.position.set(0, 0.68, 11); scene.add(pool);
  scene.add(cyl(0.3, 0.5, 2.2, M.gold, 0, 0.7, 11, 16));

  // stars
  {
    const n = 500, pos = new Float32Array(n * 3); seed = 5;
    for (let i = 0; i < n; i++) { const a = rnd() * Math.PI * 2, e = 0.25 + rnd() * 1.2, d = 420; pos.set([Math.cos(a) * Math.cos(e) * d, Math.sin(e) * d, Math.sin(a) * Math.cos(e) * d], i * 3); }
    const sg = new THREE.BufferGeometry(); sg.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    scene.add(new THREE.Points(sg, new THREE.PointsMaterial({ color: 0xfff1d0, size: 1.4, sizeAttenuation: false, fog: false })));
  }

  // ---------- labels (real links, so they work with a keyboard and a screen reader) ----------
  const tags = new Map();
  labels.innerHTML = '';
  items.forEach((it) => {
    const a = document.createElement('a');
    a.href = it.p.href; a.className = 'tlabel' + (it.p.id === 'tower' ? ' main' : ''); a.textContent = it.p.name;
    a.addEventListener('click', (e) => { e.preventDefault(); focusOn(it.p.id); });
    a.addEventListener('mouseenter', () => { hover = it.p.id; }); a.addEventListener('mouseleave', () => { hover = null; });
    a.addEventListener('focus', () => { hover = it.p.id; });
    labels.appendChild(a); tags.set(it.p.id, a);
  });

  // ---------- camera: orbit by hand, drift by itself ----------
  const view = { az: 0.9, pol: 1.0, dist: 120, tx: 0, ty: 12, tz: 0 };
  const want = { ...view };
  let fit = 120, zoomed = false, idle = 0, dragging = false, moved = 0, last = null, pinch = 0, hover = null, selected = null;
  const pointers = new Map();
  const clampAll = () => { want.pol = Math.min(1.35, Math.max(0.35, want.pol)); want.dist = Math.min(230, Math.max(34, want.dist)); };
  canvas.addEventListener('pointerdown', (e) => {
    canvas.setPointerCapture(e.pointerId); pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    dragging = true; moved = 0; last = { x: e.clientX, y: e.clientY }; idle = 0;
    if (pointers.size === 2) { const [a, b] = [...pointers.values()]; pinch = Math.hypot(a.x - b.x, a.y - b.y); }
  });
  canvas.addEventListener('pointermove', (e) => {
    const r = canvas.getBoundingClientRect();
    mouse.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1); mouseIn = true;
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
    pointers.delete(e.pointerId); if (pointers.size < 2) pinch = 0;
    if (pointers.size) return;
    dragging = false;
    if (moved < 6 && e.type === 'pointerup') {
      const r = canvas.getBoundingClientRect();
      mouse.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
      const id = pick();
      if (id) { if (id === selected) location.href = PLACES.find((p) => p.id === id).href; else focusOn(id); }
      else clearFocus();
    }
  };
  canvas.addEventListener('pointerup', up); canvas.addEventListener('pointercancel', up);
  canvas.addEventListener('pointerleave', () => { mouseIn = false; });
  canvas.addEventListener('wheel', (e) => { e.preventDefault(); want.dist *= Math.exp(e.deltaY * 0.0012); zoomed = true; clampAll(); idle = 0; }, { passive: false });

  const ray = new THREE.Raycaster(); const mouse = new THREE.Vector2(); let mouseIn = false;
  function pick() { ray.setFromCamera(mouse, camera); const h = ray.intersectObjects(picks, false)[0]; return h ? h.object.userData.place : null; }

  function focusOn(id) {
    const it = items.find((x) => x.p.id === id); if (!it) return;
    selected = id; idle = 0;
    want.tx = it.g.position.x; want.tz = it.g.position.z; want.ty = Math.min(18, (it.g.userData.top || 12) * 0.45);
    want.dist = id === 'tower' ? 92 : 44; want.pol = 1.0;
    if (id !== 'tower') { // swing round to a three-quarter view of its front door (it faces the plaza)
      let target = Math.atan2(-it.g.position.x, -it.g.position.z) + 0.75;
      const two = Math.PI * 2; target += Math.round((want.az - target) / two) * two; want.az = target;
    }
    panel.hidden = false;
    panel.querySelector('.pname').textContent = it.p.name;
    panel.querySelector('.pline').textContent = it.p.line;
    const go = panel.querySelector('.pgo'); go.href = it.p.href;
    tags.forEach((a, k) => a.classList.toggle('sel', k === id));
  }
  function clearFocus() {
    selected = null; panel.hidden = true; want.tx = 0; want.tz = 0; want.ty = 12; want.dist = Math.max(want.dist, fit * 0.8);
    tags.forEach((a) => a.classList.remove('sel'));
  }
  panel.querySelector('.pback').addEventListener('click', clearFocus);

  // ---------- loop ----------
  const clock = new THREE.Clock(); let raf = 0, running = false, started = false, w = 0, h = 0;
  const v = new THREE.Vector3();
  function resize() {
    const r = canvas.parentElement.getBoundingClientRect();
    const nw = Math.max(1, Math.round(r.width)), nh = Math.max(1, Math.round(r.height));
    if (nw === w && nh === h) return; w = nw; h = nh;
    renderer.setSize(w, h, false); camera.aspect = w / h;
    camera.fov = w < 640 ? 52 : 42; camera.updateProjectionMatrix();
    // a tall phone screen sees less of the city across: start further back so the whole island fits
    fit = camera.aspect < 1 ? 120 * Math.pow(1 / camera.aspect, 0.6) : 120;
    if (!selected && !zoomed) { want.dist = fit; if (!started) view.dist = fit; }
    started = true;
  }
  let frameNo = 0;
  const still = !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches); // no drifting for people who turned motion off
  const toAnchor = new THREE.Vector3();
  // Is another building between the camera and this one's label? Then its label fades.
  function behind(it) {
    toAnchor.copy(it.anchor).sub(camera.position); const d = toAnchor.length(); toAnchor.normalize();
    ray.set(camera.position, toAnchor); ray.far = d - 1;
    const hit = ray.intersectObjects(picks, false)[0]; ray.far = Infinity;
    return !!(hit && hit.object.userData.place !== it.p.id);
  }
  function frame() {
    if (!running) return;
    frameNo++;
    raf = requestAnimationFrame(frame);
    resize();
    const dt = Math.min(clock.getDelta(), 0.05), t = clock.elapsedTime;
    idle += dt;
    if (!dragging && idle > 4 && !selected && !still) want.az += dt * 0.06;
    const k = 1 - Math.pow(0.0015, dt);
    for (const key of ['az', 'pol', 'dist', 'tx', 'ty', 'tz']) view[key] += (want[key] - view[key]) * k;
    camera.position.set(view.tx + Math.sin(view.az) * Math.sin(view.pol) * view.dist, view.ty + Math.cos(view.pol) * view.dist, view.tz + Math.cos(view.az) * Math.sin(view.pol) * view.dist);
    camera.lookAt(view.tx, view.ty, view.tz);
    scene.fog.density = 0.0062 * Math.min(1, 120 / view.dist); // the far phone view isn't lost in the haze

    const hov = mouseIn && !dragging ? pick() : null;
    canvas.style.cursor = hov ? 'pointer' : dragging ? 'grabbing' : 'grab';
    const lit = hov || hover;
    for (const it of items) {
      const on = it.p.id === lit || it.p.id === selected;
      it.lift += ((on ? 0.6 : 0) - it.lift) * k;
      it.g.position.y = it.lift; it.halo.material.opacity = it.lift * 1.4;
      it.g.traverse((o) => {
        if (o.userData.blink) o.visible = Math.sin(t * 3) > -0.2;
        if (o.userData.beat) { const s = 1.3 * (1 + Math.max(0, Math.sin(t * 4)) * 0.08); o.scale.setScalar(s); }
        if (o.userData.flame) { o.scale.set(1 + Math.sin(t * 13) * 0.06, 1 + Math.sin(t * 9.3) * 0.12, 1 + Math.cos(t * 11) * 0.06); o.rotation.y = t * 0.8; }
        if (o.userData.flicker) o.intensity = 55 + Math.sin(t * 17) * 8 + Math.sin(t * 7.1) * 6;
        if (o.userData.spin) o.rotation.y = t * 0.5;
        if (o.userData.pulse !== undefined) { const p = (t * 0.6 + o.userData.pulse / 3) % 1; o.scale.setScalar(0.7 + p * 0.8); o.material.opacity = 0.9 * (1 - p); }
      });
      // labels follow their buildings
      const tag = tags.get(it.p.id);
      v.copy(it.anchor); v.y += it.lift; v.project(camera);
      const vis = v.z < 1 && Math.abs(v.x) < 1.2 && v.y > -1.1;
      tag.style.display = vis ? '' : 'none';
      if (vis) {
        const dist = camera.position.distanceTo(it.anchor);
        // a label whose building is above the frame stays pinned at the top edge
        const half = (tag.offsetWidth || 80) / 2 + 4;
        const sx = Math.min(w - half, Math.max(half, ((v.x + 1) / 2) * w)), sy = Math.max(34, ((1 - v.y) / 2) * h);
        tag.style.transform = `translate(-50%,-100%) translate(${sx}px,${sy}px)`;
        if (frameNo % 8 === 0) it.hidden = behind(it);
        tag.classList.toggle('behind', !!it.hidden && it.p.id !== lit && it.p.id !== selected);
        tag.style.zIndex = String(1000 - Math.round(dist));
        tag.classList.toggle('lit', it.p.id === lit);
      }
    }
    renderer.render(scene, camera);
  }
  const api = {
    play() { if (running) return; running = true; clock.getDelta(); frame(); },
    pause() { running = false; cancelAnimationFrame(raf); },
    focus: focusOn,
    hover(id) { hover = id; },
    snap() { Object.assign(view, want); }, // jump straight to where the camera is heading (tests)
    state() { return { ...view, selected, places: items.length, meshes: picks.length, calls: renderer.info.render.calls, triangles: renderer.info.render.triangles }; },
  };
  canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); api.pause(); onError && onError(new Error('webgl context lost')); });
  return api;
}
