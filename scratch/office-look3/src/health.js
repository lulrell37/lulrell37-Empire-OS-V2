// Health and getting hurt (owner, 2026-12-18: "you should be able to get hit by cars and run over, characters and npcs should take
// damage from anything that should hurt").
//
// Everyone on foot has health, 0-100: him (kept with his character in the save, life.js), the crowd, the residents. What hurts:
//  · a car hitting you: damage grows with the square of its speed, the way real pedestrian injuries do (a car at 30 km/h, 8.3 m/s,
//    takes about half; at 50 km/h, 14 m/s, it is usually fatal). Under 1.2 m/s it is only a nudge; over KNOCK_V you are thrown along
//    the car's path and knocked down, longer the harder it hit;
//  · being run over while you lie in the road;
//  · fights and shoves (social.js), the loser hurt more than the winner.
// The traffic drivers brake for people (traffic.js); you get hit when you step out closer than the car can stop, or when he drives
// into someone. A driver who hits someone stops, hazards on. Health comes back slowly (full in REGEN_MIN minutes) while on your feet.
// At 0 he collapses and is rushed to the hospital (life.js, with the bill); a crowd person or resident at 0 lies there until the
// ambulance takes them, and is back on the street later.
// Pure logic: main.js feeds it the cars and the people each frame and plays the animations for what it reports (events).

export const HP_MAX = 100, KNOCK_V = 3.5, REGEN_MIN = 20, AMBULANCE_S = 22, AWAY_S = 180;

// damage from being struck at v m/s (relative speed along the car's path)
export function impactDamage(v) { if (v < 1.2) return 0; return Math.round(.45 * v * v + 2 * v); }
// a wheel going over someone lying in the road
export function runOverDamage(v) { return Math.round(25 + 3 * v); }
// how long a hit keeps you down (s): none under KNOCK_V
export function downFor(v) { return v < KNOCK_V ? 0 : Math.min(12, 2.5 + v * .45); }
// how far a hit throws you (m), along the car's path
export function throwDist(v) { return v < KNOCK_V ? Math.min(.6, v * .2) : Math.min(8, 1 + v * .42); }

// is a person (radius r) inside the car's footprint? car at (x, z) facing yaw (forward = (sin, cos)), half length L, half width W.
// Returns {f, l}: where along (f, + = in front of the middle) and across (l) the car they are.
export function inCar(px, pz, r, x, z, yaw, L, W) {
  const dx = px - x, dz = pz - z, s = Math.sin(yaw), c = Math.cos(yaw), f = dx * s + dz * c, l = dx * c - dz * s;
  return Math.abs(f) < L + r && Math.abs(l) < W + r ? { f, l } : null;
}

// Looking before crossing (owner, 2026-12-18, after dense traffic): a walk he tapped steps into the road no matter what is coming, and
// a car can't always stop. Before each step, a point `ahead` m along his way is checked against every moving car's next `look`
// seconds (straight on at its speed): if one would pass within its half length + `gap` of that point while where he stands now is
// clear, he waits at the edge. Already in a car's way = keep going (get out of it). cars: [{x,z,yaw,v,len}].
export function carComing(px, pz, ax, az, cars, { look = 2.5, gap = 1.3 } = {}) {
  const near = (x, z) => { for (const c of cars) { if (!(c.v > 1)) continue; const dx0 = x - c.x, dz0 = z - c.z; if (dx0 * dx0 + dz0 * dz0 > 1600) continue;
      const sx = Math.sin(c.yaw), sz = Math.cos(c.yaw), hl = (c.len || 4.5) / 2 + gap, hw = (c.wid || 1.9) / 2 + .55;
      const f = dx0 * sx + dz0 * sz, l = dx0 * sz - dz0 * sx;   // the point in the car's frame now: ahead of it, beside it
      if (Math.abs(l) < hw && f > -hl && f < hl + c.v * look) return true; }
    return false; };
  return !near(px, pz) && near(ax, az);
}

// the next one from i on who is within reach of a car
function nextNear(at, n, i, x, z, r) { for (; i < n; i++) { const dx = at[i * 2] - x, dz = at[i * 2 + 1] - z; if (!(dx > r || dx < -r || dz > r || dz < -r)) return i; } return n; }
export class Health {
  // h: { free(x, z) -> can a person stand there (the walk map), now() -> seconds }
  constructor(h = {}) { this.h = h; this.events = []; this.t = 0; this.hits = 0; this.runOvers = 0; }
  // make sure a person has the fields
  init(p) { if (p.hp == null) p.hp = HP_MAX; return p; }
  // people: [{ p, kind: 'player'|'npc'|'resident', r }]; cars: [{ id, x, z, yaw, v, len, wid, ref }]
  step(dt, cars, people) {
    this.t += dt; const t = this.t;
    for (const it of people) {
      const p = this.init(it.p);
      // thrown: slide to where the hit sent you (not through walls: stop at the edge of the walkable ground)
      if (p.fly) {
        const u = Math.min(dt, p.fly.left); p.fly.left -= u;
        const nx = p.x + p.fly.vx * u, nz = p.z + p.fly.vz * u;
        if (!this.h.free || this.h.free(nx, nz)) { p.x = nx; p.z = nz; } else p.fly.left = 0;
        if (p.fly.left <= 0) p.fly = null;
      }
      if (p.gone > 0) { p.gone -= dt; if (p.gone <= 0) { p.gone = 0; p.hp = HP_MAX; p.downT = 0; p.ko = false; this.events.push({ kind: 'back', p, who: it }); } continue; }
      if (p.downT > 0) {
        p.downT -= dt;
        if (p.downT <= 0) {
          if (p.ko) {
            if (it.kind === 'player') { p.downT = 0; this.events.push({ kind: 'hospital', p, who: it }); }
            else { p.downT = 0; p.gone = AWAY_S; this.events.push({ kind: 'ambulance', p, who: it }); }
          } else { p.downT = 0; this.events.push({ kind: 'getup', p, who: it }); }
        }
      } else if (p.hp < HP_MAX) p.hp = Math.min(HP_MAX, p.hp + dt * HP_MAX / (REGEN_MIN * 60));
    }
    // where everyone stands, as plain numbers: asked for every person for every car in the traffic, twice a picture's worth of throwaway memory (2026-12-27, the hitches)
    const n = people.length; if (!this._at || this._at.length < n * 2) this._at = new Float64Array(n * 2 + 64);
    const at = this._at; for (let i = 0; i < n; i++) { at[i * 2] = people[i].p.x; at[i * 2 + 1] = people[i].p.z; }
    for (const c of cars) {
      if (!(c.v > .8)) continue;
      const L = c.len / 2, W = c.wid / 2, reach = L + 1.5;
      for (let i = nextNear(at, n, 0, c.x, c.z, reach); i < n; i = nextNear(at, n, i + 1, c.x, c.z, reach)) {
        const it = people[i], p = it.p; if (p.gone > 0 || p.hidden && it.kind === 'npc' && !p.downT) continue;
        if (Math.abs(p.x - c.x) > reach || Math.abs(p.z - c.z) > reach) continue;
        const hitAt = inCar(p.x, p.z, it.r || .4, c.x, c.z, c.yaw, L, W); if (!hitAt) continue;
        const same = p.lastHit && p.lastHit.id === c.id && t - p.lastHit.t < 2.5; p.lastHit = { id: c.id, t };
        if (p.downT > 0 || p.ko) {   // lying in the road: run over (once per car)
          if (same) continue;
          const dmg = runOverDamage(c.v); this.hurt(p, dmg); this.runOvers++;
          p.downT = Math.max(p.downT, 4); this.events.push({ kind: 'runover', p, who: it, dmg, v: c.v, car: c });
          continue;
        }
        if (same) continue;
        const dmg = impactDamage(c.v), down = downFor(c.v), d = throwDist(c.v), s = Math.sin(c.yaw), co = Math.cos(c.yaw);
        // thrown mostly along the car's path, partly off the side they were on
        const side = hitAt.l >= 0 ? 1 : -1, ax = s * .85 + co * side * .5, az = co * .85 - s * side * .5, an = Math.hypot(ax, az);
        const dur = down ? .45 : .25; p.fly = { vx: ax / an * d / dur, vz: az / an * d / dur, left: dur };
        p.yaw = Math.atan2(-s, -co);   // facing the car that hit them
        if (dmg) this.hurt(p, dmg);
        if (down || p.ko) p.downT = Math.max(p.downT || 0, down || 3);
        this.hits++; this.events.push({ kind: dmg ? (down ? 'knocked' : 'struck') : 'nudge', p, who: it, dmg, v: c.v, car: c, down });
      }
    }
  }
  // any damage (cars, fights, falls): at 0 they're out
  hurt(p, dmg) {
    this.init(p); p.hp = Math.max(0, p.hp - dmg);
    if (p.hp <= 0 && !p.ko) { p.ko = true; p.downT = Math.max(p.downT || 0, AMBULANCE_S); }
    return p.hp;
  }
  // a fight or shove between two people (social.js): won = the one who started it won
  fight(me, them, won, shove) {
    if (shove) { this.hurt(them, 3); return; }
    if (won) { this.hurt(them, 16); this.hurt(me, 5); } else { this.hurt(me, 16); this.hurt(them, 5); }
  }
}
