// Furniture for the homes built by interior.js (owner, 2026-12-17: "every building gets real detailed interiors… the most detail").
// Two kinds of thing go in a room:
//  - fixtures he USES (kitchen, toilet, sinks, shower, TV, couches): laid out through amenities.js's kit (home.fixtures), so each
//    has its tap point, its pie menu and its walking-grid block, on its own floor;
//  - furniture and decor: real models (Poly Haven CC0 + the Blender fixture library in assets/models/interior), streamed in by
//    estateProps.place into that floor's furniture group; the big pieces block the walking grid.
// All positions are the plan's local metres (homePlans.js); W() turns them into the world.
import * as THREE from 'three';
import {place, tint, forget} from './estateProps.js';
import {scope} from './stream.js';
import {calendarOn} from './seasons.js';
import {dress} from './dress.js';import {Floor} from './neighborPlans.js';import {PENTHOUSE} from './homePlans.js';

// the Blender fixture library's entries (bedK, xSect, …) live in estateCatalog.js, so the build packs their files

const PI = Math.PI, N = PI, S = 0, E = PI / 2, Wd = -PI / 2;   // a model's front (+z) facing north / south / east / west

// lazy (main.js): the furniture is listed now and placed the first time he goes up (home.furnishNow), so ~430 MB of photo textures
// don't load while he's on the street under the tower (the streaming loader goes by map distance, not height). Nav blocks are immediate.
export function furnishPenthouse(home, {lazy = false} = {}) {
  const fl = home.floors, X = (x) => home.ox + x, Z = (z) => home.oz + z;
  const queue = []; let drop = null; home.items = fl.map(() => []);   // the same pieces as data, in the plan's own metres (build mode: homeLive.js)
  const put = (fi, key, x, z, yaw = 0, y = 0, fit) => { const a = [fl[fi].furniture, key, X(x), fl[fi].y + y, Z(z), yaw, fit]; home.items[fi].push({ key, x, z, yaw, y, fit }); if (lazy) queue.push(a); else place(...a); };
  // in with him, out again once he has left (main.js homesTick)
  home.furnishNow = () => { if (drop) return 0; if (home.edits) { const L = fl.map((f, i) => home.edits.fill(i)); drop = () => L.forEach((d) => d()); } else drop = scope(() => { for (const a of queue) place(...a); }); return queue.length; };
  home.empty = () => { if (!drop) return; drop(); drop = null; for (const f of fl) { forget(f.furniture); f.furniture.clear(); } };
  const taken = fl.map(() => []);
  const block = (fi, x0, z0, x1, z1) => { taken[fi].push([x0, z0, x1, z1]); fl[fi].nav.block(X(x0), Z(z0), X(x1), Z(z1), 0); };

  // ======================================================= LEVEL 1
  // ---- great room, living side (owner 2026-12-17: "too much open space… I don't see a TV"): the living room faces its own
  // wall: the linear fireplace on the south wall with a big TV over it, the sectional facing them on a rug, a coffee table, two
  // lounge chairs either side, side tables with a lamp and a vase; behind the sofa a console table, and by the west windows a
  // reading nook (armchair, arc lamp, plant) and a bar cabinet with glasses. The grand piano stays by the skyline glass.
  put(0, 'xFire', -9.5, .5, N); block(0, -10.9, .08, -8.1, .95);   // clear of the study door at x -12
  put(0, 'xTV', -9.5, .9, N, 1.3); put(0, 'xBar', -9.5, .87, N, 1.16);   // the 85-inch TV on the wall over the fireplace, a soundbar under it
  put(0, 'xRug', -9.5, -2.1, 0);
  put(0, 'xSect', -9.5, -3.4, S); block(0, -11.05, -4.25, -7.95, -2.55);
  put(0, 'mtable', -9.5, -1.55, 0, 0, {h: .42}); block(0, -10.2, -1.95, -8.8, -1.15);
  put(0, 'ebooks', -9.8, -1.55, 0, .42); put(0, 'bowl', -9.2, -1.6, 0, .42);
  put(0, 'lounge', -12.4, -1.8, E + .25); put(0, 'lounge', -6.6, -1.8, Wd - .25); block(0, -12.9, -2.3, -11.9, -1.3); block(0, -7.1, -2.3, -6.1, -1.3);
  put(0, 'stable', -11.35, -3.5, 0); put(0, 'stable', -7.65, -3.5, 0); put(0, 'cvase3', -11.35, -3.5, 0, .7); put(0, 'pframe', -7.65, -3.4, S, .7);
  put(0, 'whale', -9.5, -1.3, .4, .42);
  // behind the sofa: a long console with books and a vase
  put(0, 'mcab', -9.5, -4.75, N); put(0, 'ebooks', -10.3, -4.75, N, .78); put(0, 'cvase4', -8.7, -4.75, 0, .78); block(0, -10.7, -5.05, -8.3, -4.45);
  // the reading nook by the west windows: an armchair turned to the light, the arc lamp over it, a side table, a big plant
  put(0, 'xArm', -13.9, -8.4, E + .5); put(0, 'xArc', -14.5, -9.4, E); put(0, 'stable', -13.6, -9.4, 0); put(0, 'goblets', -13.6, -9.4, 0, .7);
  block(0, -14.5, -9, -13.3, -7.8); put(0, 'pplant1', -14.4, -10.4, 0); put(0, 'xRugO', -13.6, -8.6, 0);
  // a bar cabinet against the west wall between the two windows, art above it
  put(0, 'dshelf', -14.7, -5.1, E); block(0, -15, -5.8, -14.3, -4.4); put(0, 'hframe3', -14.93, -5.1, E, 2.0);
  put(0, 'calathea', -14.3, -.2, 0); put(0, 'pplant2', 2.2, -10.4, 0); put(0, 'pplant2', -6.2, .45, 0);
  // the grand piano by the skyline glass between the living and dining sides
  put(0, 'xPiano', -4.6, -9.3, S + .55); block(0, -5.7, -10.6, -3.5, -8.0);
  // holiday decor on the real calendar (seasons.js): Christmas from the day after Thanksgiving to New Year's Day
  if (calendarOn().decor.includes('xmas')) {
    put(0, 'xmasTree', -12.6, -1.4, S + .4); put(0, 'xmasGifts', -12.6, -1.0, S + .4); block(0, -13.4, -2.2, -11.8, -.6);
    put(0, 'xmasWreath', 1.3, 10.9, N, 1.45); }

  // ---- great room, dining side: a table for eight under a pendant, chairs round it
  put(0, 'xDTable', -1.5, -5.2, E); block(0, -2.6, -6.6, -.4, -3.8);
  for (const dz of [-.8, 0, .8]) { put(0, 'xDChair', -2.35, -5.2 + dz, E); put(0, 'xDChair', -.65, -5.2 + dz, Wd); }
  put(0, 'xDChair', -1.5, -6.85, S); put(0, 'xDChair', -1.5, -3.55, N);
  put(0, 'xPend', -1.5, -5.8, 0, 2.41); put(0, 'xPend', -1.5, -4.6, 0, 2.41); put(0, 'cvase4', -1.5, -5.2, 0, .77);
  put(0, 'hframe3', -4.2, .92, N, 1.2);   // art on the south wall by the foyer arch

  // ---- study: his desk facing the room (the computer), a bookcase wall, a reading chair, a plant
  put(0, 'xDesk', -14.55, 4.2, E); block(0, -15, 3.3, -13.6, 5.1); put(0, 'xOChair', -13.4, 4.2, Wd);
  put(0, 'laptop', -14.3, 4.2, E, .76); put(0, 'alamp', -14.55, 5.0, E, .76); put(0, 'aclock', -14.5, 3.5, E, .76);
  put(0, 'marm', -14.6, 3.0, E + .4);
  put(0, 'xBooks', -14.8, 8.4, E); put(0, 'xBooks', -14.8, 9.7, E); block(0, -15, 7.7, -14.4, 10.4);
  put(0, 'marm', -10.3, 9.6, Wd - .6); put(0, 'stable', -10.2, 10.5, 0); put(0, 'calathea', -9.6, 1.6, 0);
  // ---- wine room: shelving on two walls, a tasting table with goblets
  // (the cellar wall, tools/interiors/pent_in.py: bays of walnut racking down the west wall and either side of a cabinet on the north)
  for (const z of [1.7, 2.9, 4.1, 5.3]) put(0, 'ptRack', -8.74, z, E); block(0, -9, 1, -8.45, 6);
  for (const x of [-7.7, -5.72]) put(0, 'ptRack', x, 1.26, S); put(0, 'mkWine', -6.71, 1.36, S); block(0, -8.4, 1, -5, 1.55);
  put(0, 'console', -6.9, 5.7, N); put(0, 'cvase1', -7.35, 5.7, 0, .85); put(0, 'goblets', -6.5, 5.7, 0, .85); put(0, 'hframe3', -6.9, 5.92, N, 1.35); block(0, -7.7, 5.4, -6.1, 6);
  put(0, 'rtable2', -6.9, 3.5, 0); put(0, 'goblets', -6.9, 3.5, 0, .76); block(0, -7.4, 3.0, -6.4, 4.0);
  // ---- foyer: a round table with flowers in the middle, a mirror and a console by the elevator
  put(0, 'rtable1', -1, 5.4, 0); put(0, 'cvase1', -1, 5.4, 0, .76); put(0, 'anthurium', -1.25, 5.25, 0, .76); block(0, -1.6, 4.8, -.4, 6.0);
  put(0, 'stable', -4.5, 9.8, E); put(0, 'mirror', -4.85, 9.8, E, 0, {h: 1.9}); put(0, 'ray', -4.5, 9.8, E, .7);
  put(0, 'pplant1', 2.4, 10.4, 0); put(0, 'statue', 2.3, 1.7, Wd, 0, {h: 1.7});
  // ---- stair hall and media room
  put(0, 'fern', 7.5, .4, 0); put(0, 'wclock', 7.9, 3.2, Wd, 1.7);

  home.fixtures = (cb) => {
    cb(0, (k) => {
      k.bare(true);   // spots and blocks only: the Blender models below are the fixtures you see
      // kitchen: a run of cabinets under the north glass with the range in the middle, a tall fridge on the east wall, an island
      // with stools on the great-room side, and the sink (in the cabinet run)
      k.counter(X(3.1), Z(-10.95), X(4.3), Z(-10.33), 's'); k.counter(X(5.2), Z(-10.95), X(7.0), Z(-10.33), 's');
      k.stove(X(7.45), Z(-10.64), 's'); k.counter(X(7.9), Z(-10.95), X(11.5), Z(-10.33), 's');
      k.fridge(X(12.55), Z(-10.64), 's'); k.fridge(X(13.45), Z(-10.64), 's');
      k.counter(X(5.75), Z(-9.13), X(8.75), Z(-8.01), 'n');
      k.spot('sink', X(4.75), Z(-10.64), X(4.75), Z(-9.7), 'Kitchen sink', [X(4.3), 0, Z(-10.95), X(5.2), 1.2, Z(-10.33)]);
      k.block(X(11.5), Z(-10.95), X(15), Z(-10.35));
      // the TV wall in the media room, its sofa; the great room's sofa is a couch too
      k.spot('tv', X(11.5), Z(4.55), X(11.5), Z(1.6), 'TV', [X(10.2), 0, Z(4.2), X(12.8), 1.8, Z(4.95)]);
      k.block(X(10.2), Z(4.1), X(12.8), Z(4.95));
      k.spot('nap', X(11.5), Z(.6), X(11.5), Z(1.7), 'Couch', [X(10.2), 0, Z(.1), X(12.8), 1.0, Z(1.1)]);
      k.spot('nap', X(-9.5), Z(-3.4), X(-9.5), Z(-2.3), 'Sofa', [X(-11), 0, Z(-4.2), X(-8), 1.0, Z(-2.6)]);
      // the great room's TV over the fireplace: watched from the sofa
      k.spot('tv', X(-9.5), Z(.55), X(-9.5), Z(-2.2), 'TV', [X(-10.45), 1.4, Z(.3), X(-8.55), 2.5, Z(.95)]);
      k.spot('unwash', X(10.6), Z(10.3), X(10.6), Z(9.2), 'Washer and dryer', [X(9.8), 0, Z(9.75), X(12), 1.2, Z(10.95)]);
      // the powder room: toilet against the south wall, a sink on the west
      k.room({x0: X(-9), z0: Z(6), x1: X(-5), z1: Z(11), door: {side: 'e', at: Z(8.5)}});   // its doorway, for the walk in (pick.js routeTo)
      k.toilet(X(-8.4), Z(10.5), 'n'); k.sink(X(-8.65), Z(7.2), 'e');
    });
    cb(1, (k) => {
      k.bare(true);
      // the primary bath: a glass shower in the corner, a double vanity on the south wall, the toilet by the closet wall
      k.room({x0: X(-15), z0: Z(1), x1: X(-6), z1: Z(11), door: {side: 'n', at: X(-10)}});
      k.shower(X(-14.95), Z(8.4), X(-12.6), Z(10.95), 'e');
      k.sink(X(-10.4), Z(10.6), 'n'); k.sink(X(-8.6), Z(10.6), 'n');
      k.toilet(X(-6.45), Z(4.2), 'w');
      // the lounge's sofa faces its TV on the south wall
      k.spot('tv', X(11.5), Z(10.6), X(11.5), Z(7.6), 'TV', [X(10.2), 0, Z(10.2), X(12.8), 1.8, Z(10.95)]); k.block(X(10.2), Z(10.1), X(12.8), Z(10.95));
      k.spot('nap', X(11.5), Z(6.4), X(11.5), Z(7.6), 'Couch', [X(10.2), 0, Z(5.9), X(12.8), 1.0, Z(6.9)]);
    });
  };
  // ---- the kitchen you see (tools/interiors/kitchen_modern.py; owner 2026-12-17: "add upper cabinets… I dont like that sink or
  // stove… look up modern kitchens"): a handleless walnut run on the north wall with the sink under the window and the induction
  // cooktop under the built-in hood, uppers to the ceiling either side, floating oak shelves, a tall bank on the east end (ovens,
  // fridge and freezer columns, pantry, wine), a 3 m waterfall island with four stools, and the counters dressed.
  { const WALL = -10.95, BZ = WALL + .31, UZ = WALL + .19, TZ = WALL + .3;
    const RUN = [['mkDrw', .6], ['mkBase', .6], ['mkSink', .9], ['mkDish', .6], ['mkDrw', .6], ['mkBase', .6], ['mkCook', .9],
      ['mkDrw', .6], ['mkBase', .6], ['mkDrw', .6], ['mkBase', .6], ['mkDrw', .6], ['mkBase', .6]];
    let x = 3.1; for (const [k, w] of RUN) { put(0, k, x + w / 2, BZ, S); x += w; }               // 3.1 → 11.5; the sink centred at 4.75
    for (const [k, cx] of [['mkUp50', 3.35], ['mkUp50', 3.85], ['mkUp80', 5.8], ['mkUp80', 6.6], ['mkUp60', 8.2], ['mkUp60', 10.0], ['mkUp60', 10.6], ['mkUp60', 11.2]])
      put(0, k, cx, UZ, S, 1.45);                                                                // the window (4.1-5.4) stays clear
    put(0, 'mkHood', 7.45, UZ, S, 1.45); put(0, 'mkShelf', 9.1, WALL + .135, S, 1.67);
    let tx = 11.5; for (const [k, w] of [['mkOven', .6], ['mkFridge', .9], ['mkFridge', .9], ['mkPantry', .6], ['mkWine', .5]]) { put(0, k, tx + w / 2, TZ, S); tx += w; }
    put(0, 'mkSet', 10.2, BZ, S, .89);
    put(0, 'mkIsland', 7.25, -8.57, N);
    for (const sx of [-.99, -.33, .33, .99]) put(0, 'xStool', 7.25 + sx, -7.5, N);
    put(0, 'xPend', 6.4, -8.57, 0, 2.41); put(0, 'xPend', 8.1, -8.57, 0, 2.41);
    // a breakfast nook in the open south half: a round table on a round rug, four chairs, a pendant, plants, a bar cart
    put(0, 'xRugO', 12, -4.2, 0); put(0, 'rtable1', 12, -4.2, 0);
    for (const [dx, dz, yaw] of [[0, -.85, S], [0, .85, N], [-.85, 0, E], [.85, 0, Wd]]) put(0, 'xDChair', 12 + dx, -4.2 + dz, yaw);
    put(0, 'cvase1', 12, -4.2, 0, .76); put(0, 'xPend', 12, -4.2, 0, 2.41); block(0, 11.1, -5.1, 12.9, -3.3);
    put(0, 'calathea', 14.4, -1.6, 0); put(0, 'pplant1', 4.0, -1.6, 0); }
  // ---- the laundry: washer, dryer and sink under a stone top on the south wall, linen cupboards opposite, a runner between
  put(0, 'dnLaundry', 11.5, 10.32, N); block(0, 9.75, 9.7, 13.25, 11);
  for (const x of [10.0, 12.25]) put(0, 'wardrobe', x, 5.42, S, 0, {w: 2.2}); block(0, 8.9, 5, 13.4, 5.95);
  put(0, 'xRugO', 11.5, 7.9, 0); put(0, 'basket', 13.75, 10.4, 0); put(0, 'basket', 14.3, 9.9, .5);
  // ---- the powder room: a wall-hung toilet look, a single vanity with a round mirror
  put(0, 'xToilet', -8.4, 10.62, N); put(0, 'xVan1', -8.72, 7.2, E); put(0, 'xMirO', -8.9, 7.2, E, 1.13);
  // ---- the primary bath (level 2): walk-in shower, freestanding tub, double vanity under a lit mirror, towels, toilet
  put(1, 'xShower', -13.78, 9.68, E); put(1, 'xTub', -12.4, 1.6, 0); block(1, -13.4, 1.1, -11.4, 2.1);
  put(1, 'xVan2', -9.5, 10.72, N); put(1, 'xMirR', -9.5, 10.9, N, 1.06); put(1, 'xTowel', -14.87, 7.4, E, .58); put(1, 'xToilet', -6.36, 4.2, Wd);
  // media room's TV, cabinet and sofa models (the spots above are their tap points)
  put(0, 'mcab', 11.5, 4.6, N); put(0, 'xTV', 11.5, 4.7, N, 1.15); put(0, 'xBar', 11.5, 4.6, N, .58); put(0, 'xRug', 11.5, 2.4, 0); put(0, 'xSect', 11.5, .9, S); block(0, 10.0, .1, 13.0, 1.7);
  put(0, 'console2', 12.4, 4.5, N, .6); put(0, 'pplant2', 14.4, 4.4, 0);

  // ======================================================= LEVEL 2
  // ---- the primary bedroom: the king bed against the west half's north glass, nightstands, a dresser, a chair by the window
  put(1, 'bedK', -8, -9.6, S); block(1, -9.25, -10.9, -6.75, -8.35);
  put(1, 'night', -9.65, -10.5, S); put(1, 'night', -6.35, -10.5, S); put(1, 'aclock', -6.35, -10.5, S, .58); put(1, 'cvase3', -9.65, -10.5, 0, .58);
  put(1, 'dresser', -13.2, .55, N); block(1, -14.0, .1, -12.4, .95); put(1, 'hframe2', -13.2, .92, N, 1.3); put(1, 'sframe2', -13.6, .5, N, .82);
  put(1, 'marm', -13.6, -9.4, E + .5); put(1, 'stable', -14.3, -8.4, 0); put(1, 'pplant1', -14.4, -.4, 0); put(1, 'basket', -11.2, -10.6, 0);
  // ---- the walk-in closet: wardrobes on both long walls, a chest of drawers in the middle
  for (const z of [2.6, 5.0, 7.4, 9.8]) { put(1, 'wardrobe', -5.55, z, Wd, 0, {w: 2.2}); put(1, 'wardrobe', -1.45, z, E, 0, {w: 2.2}); }
  block(1, -6, 1.5, -5.1, 10.9); block(1, -1.9, 1.5, -1, 10.9);
  put(1, 'drawers', -3.5, 6.2, 0); block(1, -4.0, 5.7, -3.0, 6.7);
  // ---- the lounge: TV cabinet, sofa, armchairs, a round table, plants
  put(1, 'mcab', 11.5, 10.55, N); put(1, 'xTV', 11.5, 10.65, N, 1.15); put(1, 'xBar', 11.5, 10.55, N, .58); put(1, 'sofa3', 11.5, 6.4, S); block(1, 10.2, 5.9, 12.8, 6.9);
  put(1, 'marm', 9.2, 3.2, S + .4); put(1, 'marm', 13.8, 3.2, S - .4); put(1, 'rtable', 11.5, 3.2, 0); block(1, 11, 2.7, 12, 3.7);
  put(1, 'pplant2', 14.4, .0, 0); put(1, 'calathea', 8.6, 10.4, 0);
  // ---- the terrace: an outdoor dining set, planters along the rail, plants in the corners
  put(1, 'patio', 7, -6.5, 0); block(1, 5.8, -7.6, 8.2, -5.4);
  for (const x of [1, 4, 10, 13]) put(1, 'planter', x, -10.45, 0); put(1, 'pplant1', 14.3, -10.3, 0); put(1, 'pplant2', 14.3, -1.7, 0);
  put(1, 'lounge', 11.5, -5.2, Wd + .3); put(1, 'lounge', 11.5, -7.6, Wd - .3);

  // ---- and what fills the walls and corners between all that (dress.js), clear of every piece above and of where he stands to use a thing
  const F = penthouseDress(home.items, taken); F.forEach((q, fi) => { for (const i of q.items) put(fi, i.key, i.x, i.z, i.yaw, i.y, i.fit); for (const b of q.blocks) block(fi, ...b); });
}
// data only (test-penthouse-dress.mjs)
export function penthouseDress(items, taken) {
  const FL = PENTHOUSE.floors.map((f, i) => { const q = new Floor(i, [15, -11, 11]); q.items.push(...items[i]); q.blocks.push(...taken[i]); return q; }), n = FL.map(q => [q.items.length, q.blocks.length]);
  const keep = [[0, 10.2, 1.6, 12.8, 5], [0, 8.6, -1, 10.2, 2.6], [0, -11, -4.4, -8, 1], [0, 3, -11, 15, -7], [0, -9, 9.4, -7, 11], [0, -9, 6.4, -7.4, 8.2], [0, -2, 8.6, 0, 11], [0, -15, 3, -12.6, 5.4],
    [1, -15, 8, -11.8, 11], [1, -11.6, 9, -7.4, 11], [1, -8, 3, -6, 5.4], [1, -13.6, 1, -11, 3], [1, 10, 5.8, 13, 11], [1, -10, -11, -6, -7.4], [1, -6, 1, -1, 11]];
  dress({ floors: PENTHOUSE.floors.map((f, i) => ({ ...f, items: FL[i].items, blocks: FL[i].blocks, uses: [] })), spawn: PENTHOUSE.spawn }, { floors: FL, keep, seed: 2, kinds: { media: 'game', study: 'library', great: 'living', lounge: 'living' }, leave: ['terrace', 'wine', 'kitchen', 'closet', 'hallB', 'hallC', 'hallD'] });
  return FL.map((q, i) => ({ items: q.items.slice(n[i][0]), blocks: q.blocks.slice(n[i][1]) }));
}

// ---- his private garage (homePlans.js PENT_GARAGE; the models are tools/interiors/garage.py). Bay lines are painted on the epoxy
// (flat paint, a few millimetres proud so they never flicker); the cars themselves are drive.js's, shown in their bay.
export function furnishGarage(home, bays) {
  const f = home.floors[0], X = (x) => home.ox + x, Z = (z) => home.oz + z;
  const put = (key, x, z, yaw = 0, y = 0) => place(f.furniture, key, X(x), f.y + y, Z(z), yaw);
  const block = (x0, z0, x1, z1) => f.nav.block(X(x0), Z(z0), X(x1), Z(z1), 0);
  // painted bay lines: a stripe either side of each bay, a stop line across the back, the wash bay hatched yellow
  const paint = new THREE.MeshStandardMaterial({ color: 0xf4f4f0, roughness: .35 }), yel = new THREE.MeshStandardMaterial({ color: 0xf2c230, roughness: .4 });
  const stripe = (x0, z0, x1, z1, m) => { const g = new THREE.PlaneGeometry(x1 - x0, z1 - z0); g.rotateX(-Math.PI / 2); const s = new THREE.Mesh(g, m); s.position.set(X((x0 + x1) / 2), f.y + .004, Z((z0 + z1) / 2)); s.receiveShadow = true; f.furniture.add(s); };
  for (const [bx] of bays.slice(0, 4)) { stripe(bx - 1.6, -7.85, bx - 1.5, -2.2, paint); stripe(bx + 1.5, -7.85, bx + 1.6, -2.2, paint); }
  const [wx] = bays[4]; stripe(wx - 1.9, -7.85, wx - 1.8, -2.2, yel); stripe(wx + 1.8, -7.85, wx + 1.9, -2.2, yel);
  for (let k = 0; k < 7; k++) { const z = -7.4 + k * .8; const g = new THREE.PlaneGeometry(.1, 1.1); g.rotateX(-Math.PI / 2); g.rotateY(Math.PI / 4); const s = new THREE.Mesh(g, yel); s.position.set(X(wx + 1.45), f.y + .004, Z(z)); f.furniture.add(s); }
  stripe(-9.8, -1.9, 13.8, -1.8, yel);   // the drive lane's edge
  // the bays: a wheel stop and an EV charger at each; the wash bay gets the trench drain and the hose reel instead
  for (const [bx] of bays.slice(0, 4)) { put('gStop', bx, -6.85, 0); put('gEV', bx + .95, -7.75, S, .739); }
  put('gDrain', wx, -4.9, E); put('gReel', wx + 1.2, -7.72, S, .24);
  // two columns on the lane edge, between the bays
  for (const cx of [-6.0, 3.6]) { put('gColumn', cx, -1.3, 0); block(cx - .45, -1.75, cx + .45, -.85); }
  // the workshop along the south wall
  put('gTyres', -7.5, 7.5, N, .31); block(-8.3, 7.1, -6.7, 7.9);
  put('gPeg', -3.4, 7.77, N, .93);
  put('gBench', 1.4, 7.5, N); block(.15, 7.1, 2.65, 7.9);
  put('gChest', 4.4, 7.6, N); block(3.75, 7.3, 5.05, 7.9);
  put('gBench', 7.4, 7.5, N); block(6.15, 7.1, 8.65, 7.9);
  // the sectional door in the east wall (closed; it rolls up when a car goes through: main.js), seen from inside
  home.garageDoor = put('gDoor', 13.92, 0, Wd);
  block(13.4, -1.7, 14.2, 1.7);
  // the walls: a dark impact band to bumper height with a yellow line on top (the paint is the wall's, the band a few mm proud)
  const band = new THREE.MeshStandardMaterial({ color: 0x34373c, roughness: .55 });
  const wallStrip = (ax, az, bx, bz, nx, nz, y0, y1, m) => { const L = Math.hypot(bx - ax, bz - az), g = new THREE.PlaneGeometry(L, y1 - y0);
    const s = new THREE.Mesh(g, m); s.position.set(X((ax + bx) / 2) + nx * .004, f.y + (y0 + y1) / 2, Z((az + bz) / 2) + nz * .004); s.rotation.y = Math.atan2(nx, nz); f.furniture.add(s); };
  for (const [ax, az, bx, bz, nx, nz] of [[-9.85, -7.85, 13.85, -7.85, 0, 1], [-9.85, 7.85, 13.85, 7.85, 0, -1], [13.85, -7.85, 13.85, -1.75, -1, 0],
    [13.85, 1.75, 13.85, 7.85, -1, 0], [-9.85, 2.15, -9.85, 7.85, 1, 0]]) { wallStrip(ax, az, bx, bz, nx, nz, 0, 1.2, band); wallStrip(ax, az, bx, bz, nx, nz, 1.2, 1.27, yel); }
  // LED battens on the ceiling: a row over the bays, two over the lane and the workshop
  // they hang from the ceiling, so they go in the ceiling's group and hide with it when the camera looks in from above
  for (const z of [-4.9, 0.4, 5.2]) for (let x = -8.2; x <= 12.6; x += 3.2) place(f.ceil, 'gBatten', X(x), f.y + 3.6 - .08, Z(z), 0);
  // the lobby: the EMPIRE letters over a planter, plants either side of the elevator
  put('gLetters', -13, -7.82, S, 1.897); put('fern', -11, -7.4, 0); put('fern', -15.4, .9, 0); put('calathea', -15.4, -6.6, 0);
}
