// Click hit areas (owner, 2026-12-13: "I click the top of the bed, it doesn't work. I have to click like the side or bottom
// of the bed"). Things you can use were matched by where a tap met the FLOOR, against a point and a radius; the bed's point sat
// off its foot corner, and a tap on the top of anything lands on the floor behind it. Now every interactable has a box around
// all of it (`it.box` = [x0, y0, z0, x1, y1, z1], y measured from the floor it stands on), and the tap's ray is tested against
// those boxes: any face you can see counts. Things with no box of their own get a generous one from their radius.
import * as THREE from 'three';

const PAD = .15;            // a little extra all round, so an edge or a thin part still counts
const DEF_H = 2.8;          // default height of a box made from a radius
// the box (world space) for one interactable; floorY = the height of the floor it stands on
export function boxOf(it, floorY = 0) {
  if (it.box) { const [x0, y0, z0, x1, y1, z1] = it.box;
    return new THREE.Box3(new THREE.Vector3(Math.min(x0, x1) - PAD, floorY + Math.min(y0, y1), Math.min(z0, z1) - PAD),
      new THREE.Vector3(Math.max(x0, x1) + PAD, floorY + Math.max(y0, y1) + PAD, Math.max(z0, z1) + PAD)); }
  const h = Math.max(.5, Math.min(1.6, (it.r || 1) * .45));
  return new THREE.Box3(new THREE.Vector3(it.x - h, floorY, it.z - h), new THREE.Vector3(it.x + h, floorY + DEF_H, it.z + h));
}
// The nearest interactable whose box the ray passes through, or null. floorOf(it) gives that item's floor height. A box only
// counts when the ray reaches it before the floor (so a box behind the camera's floor hit, or under the floor, never wins).
export function pickByRay(ray, items, floorOf = () => 0, maxT = Infinity, res = null) {
  let best = null, bt = maxT, far = 0; const v = new THREE.Vector3();
  for (const it of items) { const fy = floorOf(it);
    // it.boxes: a thing one box can't follow (a flight of stairs is a row of boxes, one per few treads)
    for (const bx of it.boxes || [it.box]) { const b = boxOf(bx ? { box: bx } : it, fy); const p = ray.intersectBox(b, v); if (!p) continue;
      const t = p.distanceTo(ray.origin); if (t < bt) { bt = t; best = it; far = b.containsPoint(ray.origin) ? Infinity : leaves(ray, b); } } }
  if (res) { res.t = best ? bt : Infinity; res.far = best ? far : Infinity; } return best;
}
// how far along the ray it comes out of a box again
function leaves(ray, b) { let t = Infinity; for (const k of ['x', 'y', 'z']) { const d = ray.direction[k]; if (Math.abs(d) > 1e-9) t = Math.min(t, ((d > 0 ? b.max[k] : b.min[k]) - ray.origin[k]) / d); } return t; }
// Somebody in front of a thing, or inside its box, gets the tap: a doorway's box reaches out over the pavement, a booth's takes in everyone sitting at the table, and a tap on the
// people waiting at the clubs' doors walked him inside (owner, 2026-12-27). With the view itself inside the box, whoever is tapped comes first. Only somebody on the far side doesn't.
export const personWins = (who, item, isPerson = true) => who.t < Infinity && who.t <= (isPerson ? item.far ?? item.t : item.t);
// Same for people: a standing body is a box ~0.9 m wide and `h` tall around (x, y, z). Used for the walking residents and
// anyone else whose skinned mesh can't be picked directly (a skinned mesh's bounds are its bind pose, not where it walks).
export function pickPeople(ray, list, { r = .45, h = 1.9 } = {}, res = null) {
  let best = null, bt = Infinity; const v = new THREE.Vector3(), b = new THREE.Box3();
  for (const p of list) { if (p.visible === false) continue; const y = p.y || 0, pr = p.r || r, ph = p.h || h;
    b.min.set(p.x - pr, y, p.z - pr); b.max.set(p.x + pr, y + ph, p.z + pr);
    const q = ray.intersectBox(b, v); if (!q) continue; const t = q.distanceTo(ray.origin); if (t < bt) { bt = t; best = p; } }
  if (res) res.t = best ? bt : Infinity; return best;
}

// The walk to a fixture (owner, 2026-12-13: "the bathrooms don't work"). Many rooms are smaller than their area's walking grid
// can show (the estates walk on the city's 2 m cells, so a 1.1 m bathroom door is a wall to it), and the grid path to the toilet
// came back empty: the tap did nothing. The route is now: the grid path to the reachable cell nearest the fixture's room door
// (or the fixture), then straight through the doorway (`via` = [outside, inside], amenities.js) to where he stands to use it.
// Returns a list of [x, z] points, or null when nothing near it can be reached (then the caller says so).
export function reachNear(nav, ax, az, bx, bz, maxCells = 40000) {
  const s = nav.nearest(ax, az, 6); if (!s) return null;
  const W = nav.w, si = nav.ix(s[0]), sj = nav.iz(s[1]); if (!nav.ok(si, sj)) return null;
  const seen = new Uint8Array(W * nav.h), q = [sj * W + si]; seen[q[0]] = 1; let best = q[0], bd = Infinity;
  for (let k = 0; k < q.length && k < maxCells; k++) { const id = q[k], i = id % W, j = (id / W) | 0;
    const d = (nav.cx(i) - bx) ** 2 + (nav.cz(j) - bz) ** 2; if (d < bd) { bd = d; best = id; }
    for (const [di, dj] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const ni = i + di, nj = j + dj; if (!nav.ok(ni, nj)) continue; const n = nj * W + ni; if (!seen[n]) { seen[n] = 1; q.push(n); } } }
  return [nav.cx(best % W), nav.cz((best / W) | 0), Math.sqrt(bd)];
}
export function routeTo(nav, ax, az, spot, { near = .7, maxGap = 7 } = {}) {
  const [gx, gz] = spot.go; const pa = nav.path(ax, az, gx, gz), end = pa && pa[pa.length - 1];
  if (end && Math.hypot(end[0] - gx, end[1] - gz) < near) return pa;
  const tail = [...(spot.via || []), [gx, gz]], first = tail[0];
  const r = reachNear(nav, ax, az, first[0], first[1]); if (!r || r[2] > maxGap) return null;
  const head = nav.path(ax, az, r[0], r[1]) || [[r[0], r[1]]];
  return [...head, ...tail.map((p) => [p[0], p[1]])];
}
