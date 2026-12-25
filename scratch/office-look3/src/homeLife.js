// Home life, Sims style (owner's list, 2026-12-21: an autonomy setting, a queue of their own for each household member that is still
// there after he switches, and a meal for 2-8 the others come and eat).
//
// Everyone in the house has a MIND: a Doer (doing.js) with their own queue, and a body this file walks round the house (whoever he
// plays is moved by main.js as before). When he switches to someone, only the bodies change hands: the queues, what they are in the
// middle of, what they are carrying and the seat they are on stay with the person.
//
// The setting (life.s.autonomy): 'off' = nobody does anything unless he says so; 'family' (what it starts on) = the rest of the
// household look after themselves; 'all' = his own character too, once he has stood about for a while. What he asks for always goes
// first: it stops whatever they had picked for themselves.
// No three.js here, so it runs in Node (test-home-life.mjs).
import { Doer, seatsOf } from './doing.js';
import { routeTo } from './pick.js';

export const AUTONOMY = [
  { id: 'off', name: 'Off', note: 'Nobody does anything until you tell them.' },
  { id: 'family', name: 'Household', note: 'The others eat, sleep, wash and relax on their own. Your own character waits for you.' },
  { id: 'all', name: 'Everyone', note: 'Your own character looks after themselves too when you leave them standing.' },
];
export const autonomyOf = (s) => (AUTONOMY.some((a) => a.id === (s && s.autonomy)) ? s.autonomy : 'family');
const WALK = 1.35, LITTLE = new Set(['baby', 'toddler']), GROWN = new Set(['teen', 'youngadult', 'adult', 'elder']);
const wrap = (a) => { a = (a + Math.PI) % (Math.PI * 2); return (a < 0 ? a + Math.PI * 2 : a) - Math.PI; };
export const fixKey = (it) => [it.use || it.k, Math.round(it.x * 10), Math.round(it.z * 10), it.fl ?? it.floor ?? 0].join('|');

export class HomeLife {
  // c: { life, P, meAct, tvs, USES, onQueue(id), place() -> 'home:dion' | 'city:…', atHome() -> he's in a house people live in,
  //      home() -> the house, folk() -> [{id, stage, x, z, yaw, fl, fig, held}], put(id, body) writes a body back to the world,
  //      fixtures() -> everything usable in the house (all floors), jobs: { tv(it, ch), couch(it, key), use(it, key) }, cook(id),
  //      hour(), idle() -> his own character is standing about, playAct(fig, key, secs), stopAct(fig), rnd() }
  constructor(c) { this.c = c; this.rnd = c.rnd || Math.random; this.minds = new Map(); this.claims = new Map(); this.fixT = 0; this.fix = []; this.meIdle = 0; this.careT = 0; }
  get mode() { return autonomyOf(this.c.life.s); }
  setMode(id) { if (!AUTONOMY.some((a) => a.id === id)) return; this.c.life.s.autonomy = id;
    // off = what they had picked for themselves stops now; what he asked for goes on
    const stop = (m) => { m.doer.dropAuto(); };
    if (id === 'off') for (const m of this.minds.values()) stop(m); if (id === 'family') stop(this.mind(this.me)); this.c.life.touch && this.c.life.touch(); this.c.life.save(); }
  get me() { return this.c.life.s.player; }
  isMe(id) { return this.me === id; }

  // ---- one person: their queue and (when he isn't playing them) their body
  mind(id) {
    let m = this.minds.get(id); if (m) return m;
    m = { id, here: false, stage: 'adult', gone: 0, think: 1 + this.rnd() * 3,
      b: { x: 0, z: 0, yaw: 0, fl: 0, y: 0, lift: 0, path: null, climb: null, goal: null, sit: false, game: false, hide: false, seat: null, gesture: null, moving: false, talk: 0, fig: null } };
    this.minds.set(id, m); m.actor = this.actorFor(m);
    m.doer = new Doer(m.actor, { onChange: () => this.c.onQueue && this.c.onQueue(id), can: (J) => !J.place || J.place === this.c.place(), stamp: (J) => { J.place = this.c.place(); } });
    return m;
  }
  doer(id) { return this.mind(id).doer; }
  // the same small set of functions doing.js asks for, sent to his character while he plays them and to this file's body otherwise
  actorFor(m) {
    const self = this, own = this.bodyActs(m), pick = () => (self.isMe(m.id) ? self.c.meAct : own), A = { id: m.id, me: () => self.isMe(m.id), name: () => self.c.nameOf ? self.c.nameOf(m.id) : m.id,
      moodlet: (k) => self.c.life.addMoodlet && self.c.life.addMoodlet(k, self.isMe(m.id) ? undefined : m.id) };
    for (const k of ['walk', 'arrived', 'face', 'sit', 'stand', 'seated', 'lie', 'place', 'hide', 'act', 'stopAct', 'fill', 'say', 'busy']) A[k] = (...a) => pick()[k](...a);
    return A;
  }
  bodyActs(m) {
    const c = this.c, b = m.b;
    return {
      walk: (x, z, near, st = {}) => { b.goal = { x, z, near: near || 0, fl: st.floor ?? b.fl, fix: st.fix || null }; b.gesture = null; if (this.plan(m)) return true; b.goal = null; return false; },
      arrived: () => !b.goal,
      face: (x, z) => { b.yaw = Math.atan2(x - b.x, z - b.z); },
      sit: (s) => { b.path = null; b.goal = null; b.x = s.x; b.z = s.z; b.yaw = s.yaw; b.lift = 0; b.sit = true; b.game = !!s.game; b.seat = s; },
      stand: () => { const s = b.seat; b.sit = b.game = b.hide = false; b.lift = 0; b.seat = null; if (b.fig) c.stopAct(b.fig); if (s && s.front) { b.x = s.front[0]; b.z = s.front[1]; } },
      seated: () => !!b.seat,
      lie: (s) => { b.path = null; b.goal = null; b.x = s.x; b.z = s.z; b.yaw = s.yaw; b.lift = s.lift ?? .42; b.sit = false; b.seat = s; if (b.fig) c.playAct(b.fig, 'lie', 9999); },
      place: (s) => { b.path = null; b.goal = null; b.x = s.x; b.z = s.z; if (s.yaw != null) b.yaw = s.yaw; b.seat = s; },
      hide: (v) => { b.hide = !!v; },
      act: (k, secs) => { if (b.fig) c.playAct(b.fig, k, secs || 3); }, stopAct: () => { if (b.fig) c.stopAct(b.fig); },
      fill: (rates, h) => { const d = {}; for (const k in rates) d[k] = rates[k] * h; c.life.charOf(m.id); c.life.fill(d, null, m.id); },
      say: () => {}, busy: () => false,
    };
  }

  // ---- getting about: the floor's own walking map, and the stairs between floors
  nav(fl) { const h = this.c.home(); return h.floors ? (h.floors[fl] || h.floors[0]).nav : h.nav; }
  floorY(fl) { const h = this.c.home(); return h.floors && h.floors[fl] ? h.floors[fl].y : 0; }
  plan(m) {
    const b = m.b, g = b.goal; if (!g) return false; const nav = this.nav(b.fl);
    if (g.fl !== b.fl) {
      const h = this.c.home(), ps = h.stairPoints ? h.stairPoints() : [], prev = new Map([[b.fl, null]]), Q = [b.fl];
      while (Q.length && !prev.has(g.fl)) { const f = Q.shift(); for (const s of ps) if (s.floor === f && !prev.has(s.to)) { prev.set(s.to, s); Q.push(s.to); } }
      let s = prev.get(g.fl); while (s && s.floor !== b.fl) s = prev.get(s.floor); if (!s) return false;
      const pa = nav.path(b.x, b.z, s.go[0], s.go[1]); if (!pa) return false; b.path = pa; b.stairs = s; return true;
    }
    b.stairs = null; let pa = g.fix ? routeTo(nav, b.x, b.z, g.fix) : nav.path(b.x, b.z, g.x, g.z); if (!pa) return false; pa = pa.map((p) => [p[0], p[1]]);
    if (g.near > 0 && pa.length) { const l = pa[pa.length - 1], p = pa.length > 1 ? pa[pa.length - 2] : [b.x, b.z], dx = l[0] - p[0], dz = l[1] - p[1], d = Math.hypot(dx, dz);
      if (d > g.near + .2) pa[pa.length - 1] = [l[0] - dx / d * g.near, l[1] - dz / d * g.near]; else pa.pop(); }
    b.path = pa; return true;
  }
  move(m, dt) {
    const b = m.b, sp = WALK * (m.stage === 'toddler' ? .6 : m.stage === 'child' ? .85 : 1); b.moving = false;
    const turn = (dx, dz) => { b.yaw += wrap(Math.atan2(dx, dz) - b.yaw) * Math.min(1, dt * 10); };
    if (b.climb) {
      const C = b.climb; let left = sp * .8 * dt; b.moving = true;
      while (left > 0 && C.i < C.pts.length - 1) { const A = C.pts[C.i], q = C.pts[C.i + 1], dx = q[0] - b.x, dz = q[1] - b.z, d = Math.hypot(dx, dz); if (d < 1e-4) { C.i++; b.y = q[2]; continue; }
        const s = Math.min(left, d); b.x += dx / d * s; b.z += dz / d * s; const tot = Math.hypot(q[0] - A[0], q[1] - A[1]) || 1; b.y = A[2] + (q[2] - A[2]) * (1 - Math.hypot(q[0] - b.x, q[1] - b.z) / tot); turn(dx, dz); left -= s; }
      if (C.i >= C.pts.length - 1) { b.climb = null; b.fl = C.to; b.y = this.floorY(b.fl); if (b.goal && !this.plan(m)) b.goal = null; }
      return;
    }
    b.y = this.floorY(b.fl);
    if (!b.goal) return;
    if (b.path && b.path.length) { let left = sp * dt; b.moving = true;
      while (left > 0 && b.path.length) { const t = b.path[0], dx = t[0] - b.x, dz = t[1] - b.z, d = Math.hypot(dx, dz); if (d < .04) { b.path.shift(); continue; } const s = Math.min(left, d); b.x += dx / d * s; b.z += dz / d * s; turn(dx, dz); left -= s; } }
    if (!b.path || !b.path.length) { b.path = null; const s = b.stairs;
      if (s) { b.stairs = null; const y0 = this.floorY(b.fl), fl = s.flight || [[s.x, s.z, y0], [s.land[0], s.land[1], this.floorY(s.to)]]; b.climb = { pts: [[b.x, b.z, y0], ...fl, [s.land[0], s.land[1], fl[fl.length - 1][2]]], i: 0, to: s.to }; b.y = y0; }
      else b.goal = null; }
  }

  // ---- who has what: one person at a time on a toilet, in a shower, at a stove; a double bed takes two
  holders(it) { return this.claims.get(fixKey(it)) || []; }
  room(it) { if (it.k === 'bed' && it.box && Math.min(Math.abs(it.box[3] - it.box[0]), Math.abs(it.box[5] - it.box[2])) > 1.45) return 2; return 1; }
  taken(it, id) { const P = this.c.P; if (!this.isMe(id) && P.act && P.act.use && it.go && this.c.atHome() && Math.hypot(P.x - it.x, P.z - it.z) < .8 && (it.fl ?? it.floor ?? 0) === (this.c.home().floor || 0)) return true;
    return this.holders(it).filter((x) => x !== id).length >= this.room(it); }
  claim(it, id) { const k = fixKey(it), L = this.claims.get(k) || []; if (!L.includes(id)) L.push(id); this.claims.set(k, L); return L.indexOf(id); }
  free(it, id) { const k = fixKey(it), L = (this.claims.get(k) || []).filter((x) => x !== id); if (L.length) this.claims.set(k, L); else this.claims.delete(k); }
  // is somebody (other than `id`) sitting on, or on their way to, this seat?
  seatTaken(st, id) { const P = this.c.P; if (!this.isMe(id) && this.c.atHome() && P.act && P.act.sit && Math.hypot(P.x - st.x, P.z - st.z) < .45) return true;
    for (const m of this.minds.values()) if (m.id !== id && m.seatFor && Math.hypot(m.seatFor.x - st.x, m.seatFor.z - st.z) < .45) return true; return false; }
  keepSeat(id, st) { this.mind(id).seatFor = st || null; }
  // others still watching this TV (it only goes off when the last one gets up)
  watching(it, id) { const k = this.c.tvs.key(it); for (const m of this.minds.values()) if (m.id !== id && m.doer.cur && m.doer.cur.watching && this.c.tvs.key(m.doer.cur.watching) === k) return true; return false; }

  // ---- using a thing for real, start to finish, at its own pace (the clock doesn't jump: somebody else is playing)
  *use(J, a, it, key) {
    const u = this.c.USES[key], id = a.id; if (!u) return; const pl = u.play || {}, fl = it.fl ?? it.floor;
    yield { until: () => !this.taken(it, id), max: 90 }; if (this.taken(it, id)) return;
    const side = this.claim(it, id);
    try {
      yield { walk: it.go, floor: fl, fix: it.via ? it : null }; yield { face: [it.x, it.z] };
      const [gx, gz] = it.go, lie = pl.act === 'lie' || pl.act === 'sitground', secs = u.sleep ? 480 : Math.max(5, Math.min(45, u.mins || 5)), rates = {};
      for (const [k, v] of Object.entries(u.fx || {})) rates[k] = v * 60 / secs;
      try {
        if (pl.hide) yield { place: { x: gx, z: gz, front: [gx, gz] } }, yield { hide: true };
        else if (lie && it.box) { const b = it.box, len = Math.abs(b[3] - b[0]) > Math.abs(b[5] - b[2]), two = this.room(it) > 1 ? (side ? .42 : -.42) : 0;
          yield { lie: { x: (b[0] + b[3]) / 2 + (len ? 0 : two), z: (b[2] + b[5]) / 2 + (len ? two : 0), yaw: len ? Math.PI / 2 : 0, lift: Math.max(.3, Math.min(.7, (Math.max(b[1], b[4]) - Math.min(b[1], b[4])) * .45)), front: [gx, gz] } }; }
        else if (pl.sit && pl.on != null) { const f = pl.on; yield { sit: { x: it.x + (gx - it.x) * f, z: it.z + (gz - it.z) * f, yaw: Math.atan2(gx - it.x, gz - it.z), front: [gx, gz] } }; }
        else if (pl.on != null) yield { place: { x: it.x + (gx - it.x) * pl.on, z: it.z + (gz - it.z) * pl.on, front: [gx, gz] } };
        yield { fill: rates };
        if (u.sleep) { yield { until: () => { const n = this.needs(id), h = this.c.hour(); return n.energy >= 99 || (h >= 7 && h < 20 && n.energy > 70); }, max: secs }; }
        else if (lie) yield { wait: secs };
        else if (u.name === 'Fridge' && ['eat', 'drink'].includes(pl.act)) { yield { act: 'use', secs: 1.3 }; yield { act: pl.act, secs: secs - 1.3 }; }
        else if (pl.act && pl.then) { yield { act: pl.act, secs: secs * .55 }; yield { act: pl.then, secs: secs * .45 }; }
        else if (pl.act) yield { act: pl.act, secs };
        else yield { wait: secs };
        if (u.moodlet) a.moodlet(u.moodlet);
      } finally { yield { fill: null }; yield { hide: false }; yield { stand: true }; }
    } finally { this.free(it, id); }
  }

  // ---- what they'd do on their own
  needs(id) { return this.c.life.charOf(id).needs; }
  fixtures() { return this.fix; }
  // the nearest free one of a kind (another floor counts as far)
  nearest(m, test, x = m.b.x, z = m.b.z, fl = m.b.fl) { let best = null, bd = Infinity;
    for (const it of this.fix) { if (!it.go || !test(it) || this.taken(it, m.id)) continue; const d = Math.hypot(it.x - x, it.z - z) + 9 * Math.abs((it.fl ?? it.floor ?? 0) - fl); if (d < bd) { bd = d; best = it; } } return best; }
  auto(m, job, limit) { return job && { ...job, auto: true, limit }; }
  choose(m) {
    const c = this.c, n = this.needs(m.id), J = c.jobs, use = (k) => (it) => it.use === k, h = c.hour(), R = this.rnd, little = LITTLE.has(m.stage), grown = GROWN.has(m.stage), at = this.isMe(m.id) ? { x: c.P.x, z: c.P.z, fl: c.home().floor || 0 } : m.b;
    const near = (t) => this.nearest(m, t, at.x, at.z, at.fl), opts = [], add = (w, make) => opts.push([w * (.85 + R() * .3), make]), low = (k, at0) => Math.max(0, (at0 - n[k]) / at0);
    if (little) { n.bladder = Math.max(n.bladder, 80); n.hygiene = Math.max(n.hygiene, 70); }   // looked after
    const night = h >= (m.stage === 'child' || little ? 21 : 22.5) || h < 6;
    if (n.bladder < 50) add(1.2 + low('bladder', 50) * 3, () => { const it = near((i) => i.use === 'toilet' || i.use === 'restroom'); return it && J.use(it, it.use); });
    if (n.energy < 25 || (night && n.energy < 85)) add(1 + low('energy', 40) * 3, () => { const bed = near((i) => i.k === 'bed'); if (bed) return J.use(bed, night ? 'sleep' : 'bednap'); const co = near(use('nap')); return co && [J.couch(co, 'nap'), 120]; });
    if (n.hunger < 60) add(1 + low('hunger', 60) * 3, () => { const k = c.cook(m.id); if (k.canServe()) return k.serveJob(); const f = near(use('fridge')); if (!f) return null; const l = grown && k.leftover(); return l ? k.eatLeftoverJob(f, l) : J.use(f, grown && n.hunger < 40 ? 'quickmeal' : 'snack'); });
    if (n.hygiene < 45 && !little) add(.9 + low('hygiene', 45) * 2, () => { const s = near(use('shower')); if (s) return J.use(s, 'shower'); const k = near(use('sink')); return k && J.use(k, 'wash'); });
    if (n.social < 65) add(.5 + low('social', 65), () => this.chatJob(m));
    if (n.fun < 75) add(.5 + low('fun', 75) * 1.5, () => { const tv = near(use('tv')), pc = !little && near((i) => i.k === 'pc' || i.use === 'pc'); if (pc && R() < .25) return J.use(pc, 'pcgames'); if (tv) return [J.tv(tv, (this.c.tvs.isOn(tv) && this.c.tvs.channelOf(tv)) || (m.stage === 'child' || m.stage === 'teen') && R() < .5 ? (this.c.tvs.isOn(tv) ? this.c.tvs.channelOf(tv) : 'game') : 'news'), 60 + R() * 90]; return null; });
    if (grown && c.cook(m.id).dirtyItems().length && !this.busyWith('clean')) add(.55, () => c.cook(m.id).cleanJob());
    add(.35, () => { const co = !little && near(use('nap')); return co && R() < .4 ? [J.couch(co, 'relax'), 30 + R() * 60] : this.strollJob(m, at); });
    for (const [, make] of opts.sort((a, b) => b[0] - a[0])) { const r = make(); if (r) return Array.isArray(r) ? (r[0] && this.auto(m, r[0], r[1])) : this.auto(m, r); }
    return null;
  }
  busyWith(key) { for (const m of this.minds.values()) if (m.doer.list().some((j) => j.key === key)) return true; return false; }
  // a turn about the house, then a moment standing where they got to
  strollJob(m, at) { const nav = this.nav(at.fl), R = this.rnd; let to = null;
    for (let k = 0; k < 14 && !to; k++) { const a = R() * 6.283, r = 2.5 + R() * 6, x = at.x + Math.cos(a) * r, z = at.z + Math.sin(a) * r; if (nav.at(x, z) && (nav.path(at.x, at.z, x, z) || []).length) to = [x, z]; }
    return to && { key: 'stroll', label: 'Walking about', icon: '🚶', run: function* () { yield { walk: to, floor: at.fl }; if (R() < .4) yield { act: 'lookaround', secs: 4 }; yield { wait: 3 + R() * 7 }; } }; }
  // over to somebody in the house for a few words: both are the better for it
  chatJob(m) { const self = this, c = this.c, R = this.rnd, L = [...this.minds.values()].filter((q) => q.here && q.id !== m.id && !q.b.seat && !q.b.climb && !q.b.hide && !(q.doer.cur && q.doer.cur.key !== 'stroll') && q.b.fl === m.b.fl); const q = L[Math.floor(R() * L.length)]; if (!q) return null;
    return { key: 'chat', label: 'Chatting with ' + (c.nameOf ? c.nameOf(q.id) : q.id), icon: '💬', run: function* (J, a) {
      const at = () => (self.isMe(q.id) ? c.P : q.b); if (!q.here) return; yield { walk: [at().x, at().z], near: 1.15, floor: q.b.fl };
      const me = a.me() ? c.P : m.b; if (!q.here || Math.hypot(at().x - me.x, at().z - me.z) > 2.6) return;   // they walked off
      try { q.b.talk = 1; for (let k = 0; k < 3; k++) { if (!self.isMe(q.id) && !q.b.seat && !q.b.goal) q.b.yaw = Math.atan2(me.x - q.b.x, me.z - q.b.z); yield { face: [at().x, at().z] }; yield { act: k % 2 ? 'listen' : 'talk', secs: 3.4 }; }
        c.life.charOf(m.id); c.life.fill({ social: 30, fun: 6 }, null, a.me() ? null : m.id); c.life.charOf(q.id); if (!self.isMe(q.id)) c.life.fill({ social: 30, fun: 6 }, null, q.id); } finally { q.b.talk = 0; yield { stop: true }; } } }; }

  // ---- supper: the family dish is on the counter. Everyone in the house old enough comes for a plate, one after the other, and sits
  // down to it. asked = he called them (then they come whatever the setting is); otherwise only those with room for it
  callToMeal(D, asked) { let n = 0; const left = () => D.servings - this.eaters();
    for (const m of this.minds.values()) { if (!m.here || this.isMe(m.id) || m.stage === 'baby') continue; if (!asked && (this.mode === 'off' || this.needs(m.id).hunger > 92)) continue;
      const cur = m.doer.cur; if (cur && cur.key === 'sleep' || m.doer.list().some((j) => j.key === 'serve') || left() <= 0) continue;
      m.doer.queue = m.doer.queue.filter((j) => !j.auto); if (m.doer.push({ ...this.c.cook(m.id).serveJob(), auto: !asked })) n++; }
    return n; }
  eaters() { let n = 0; for (const m of this.minds.values()) for (const j of [m.doer.cur, ...m.doer.queue]) if (j && j.key === 'serve' && !j.served) n++; return n; }

  // ---- him changing people in the same house: only the bodies change hands. `me` = his character's state before the switch
  // main.js: const S = hl.leave(from); …life.s.player = to…; hl.enter(from, S, to)
  leave(from) { const P = this.c.P, h = this.c.home(); return { x: P.x, z: P.z, yaw: P.yaw, lift: P.lift || 0, act: P.act, gesture: P.gesture, seat: this.c.meAct.seat, fl: h && h.floor || 0, fig: this.c.figOf(from) }; }
  enter(from, S, to) {
    const P = this.c.P, A = this.mind(from), T = this.mind(to), t = T.here ? { ...T.b } : null, ta = t && t.fig; const c = this.c;
    A.here = true; A.gone = 0; Object.assign(A.b, { x: S.x, z: S.z, yaw: S.yaw, fl: S.fl, y: this.floorY(S.fl), lift: S.lift, path: null, goal: null, climb: null, stairs: null, sit: !!(S.act && S.act.sit), game: !!(S.act && S.act.game), hide: !!(S.act && S.act.hide), seat: S.seat, gesture: S.gesture, fig: c.figOf(from) });
    this.c.meAct.seat = null;
    if (t) { Object.assign(P, { x: t.x, z: t.z, yaw: t.yaw, lift: t.lift, gesture: t.gesture, act: t.seat ? { sit: t.sit, use: 'job', game: t.game, hide: t.hide } : null }); this.c.meAct.seat = t.seat; }
    T.here = false; Object.assign(T.b, { path: null, goal: null, climb: null, stairs: null, sit: false, seat: null, hide: false, lift: 0, fig: null });
    c.changeBody && (c.changeBody(S.fig, A.b.fig), t && c.changeBody(ta, c.figOf(to)));   // what's in their hands, and the act they're in the middle of
    A.doer.rebody(); T.doer.rebody(); c.onQueue && c.onQueue(to);
  }
  // he's gone to somebody in another place: what they were doing is put down properly and waits for him to come back to them
  park(id) { this.mind(id).doer.park(); this.keepSeat(id, null); for (const [k, L] of [...this.claims]) { const r = L.filter((x) => x !== id); if (r.length) this.claims.set(k, r); else this.claims.delete(k); } }

  // ---- every frame
  tick(dt) {
    const c = this.c, at = c.atHome(), place = c.place(), me = this.me, mine = this.mind(me);
    if (place !== this.wasPlace || me !== this.wasMe) { if (me === this.wasMe) mine.doer.queue = mine.doer.queue.filter((j) => !j.place || j.place === place); this.wasPlace = place; this.wasMe = me; this.fixT = 0; this.meIdle = 0; c.onQueue && c.onQueue(me); }
    const folk = at ? c.folk() : [], seen = new Set();
    this.fixT -= dt; if (at && folk.length + (this.mode === 'all' ? 1 : 0) && this.fixT <= 0) { this.fixT = 4; this.fix = c.fixtures(); }
    for (const f of folk) { if (f.id === me || f.stage === 'baby') continue; seen.add(f.id); const m = this.mind(f.id), b = m.b; m.stage = f.stage; b.fig = f.fig;
      if (!m.here) { m.here = true; Object.assign(b, { x: f.x, z: f.z, yaw: f.yaw || 0, fl: f.fl || 0, y: this.floorY(f.fl || 0), path: null, goal: null, climb: null, stairs: null }); const nn = this.nav(b.fl).nearest(b.x, b.z, 12); if (nn) { b.x = nn[0]; b.z = nn[1]; } m.think = .5 + this.rnd() * 3; c.life.charOf(f.id); }
      else if (!b.seat && !b.climb && (Math.abs(f.x - b.x) > .01 || Math.abs(f.z - b.z) > .01) && f.moved) { b.x = f.x; b.z = f.z; if (b.goal) this.plan(m); }   // build mode set them down somewhere else
      m.gone = 0; if (f.held && !b.climb) { b.moving = false; if (!b.seat) b.yaw += wrap(Math.atan2(c.P.x - b.x, c.P.z - b.z) - b.yaw) * Math.min(1, dt * 8); c.put(f.id, b, dt, true); continue; }   // talking to him: everything waits
      this.move(m, dt); m.doer.tick(dt);
      if (!m.doer.busy && !b.goal && this.mode !== 'off') { m.think -= dt; if (m.think <= 0) { m.think = 1.5 + this.rnd() * 4; const j = this.choose(m); if (j) m.doer.push(j); } }
      if (!m.doer.busy && !b.goal && !b.seat && !b.talk && Math.hypot(c.P.x - b.x, c.P.z - b.z) < 2.4) b.yaw += wrap(Math.atan2(c.P.x - b.x, c.P.z - b.z) - b.yaw) * Math.min(1, dt * 6);   // nothing on: they look up at him
      c.put(f.id, b, dt, false); }
    for (const m of this.minds.values()) if (m.here && !seen.has(m.id) && m.id !== me && ((m.gone += dt) > 2 || !at)) { this.park(m.id); m.here = false; }   // he left the house: they're no longer drawn
    // his own character
    mine.stage = c.stageOf ? c.stageOf(me) : 'adult'; mine.doer.tick(dt);
    this.meIdle = c.idle() && !mine.doer.busy ? this.meIdle + dt : 0;
    if (this.mode === 'all' && at && this.meIdle > 12 && c.atOwnHome()) { this.meIdle = 6; const j = this.choose(mine); if (j) mine.doer.push(j); }
    // anyone he isn't with looks after themselves: they never starve or drop because nobody was watching
    this.careT -= dt; if (this.careT <= 0) { this.careT = 5; for (const [id, q] of Object.entries(c.life.s.chars)) if (id !== me && !seen.has(id) && q.needs) for (const k in q.needs) q.needs[k] = Math.max(35, q.needs[k]); }
  }
}
// a free seat on a couch, the middle ones first
export function freeSeat(it, taken) { const S = seatsOf(it), mid = (S.length - 1) / 2; return S.slice().sort((a, b) => Math.abs(a.i - mid) - Math.abs(b.i - mid)).find((s) => !taken(s)) || null; }
