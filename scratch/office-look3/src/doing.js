// Doing things, Sims 4 style (owner, 2026-12-21: "make requests stackable so they don't cancel what they do to go do another thing… this
// is supposed to be a better version of sims 4 so the floor is how sims 4 actually functions"; "everything done in game needs that level
// of depth").
//
// Every action a person takes is a JOB: a little script (a generator) of real steps — walk to the couch, sit on that seat, turn the TV on,
// watch, get up — that the engine plays one step at a time. Each person has a QUEUE of jobs (the icons bottom-left for whoever he plays):
//  - what he picks goes to the back of the queue; nothing he already asked for is thrown away
//  - an open-ended job (watching TV, gaming, sitting) runs until he stops it OR something else is waiting behind it, then ends properly
//    (gets up, turns the TV off) — just as in The Sims, where the next thing in the queue ends the TV
//  - tapping an icon cancels exactly that job: the one running stops properly (its `finally` steps still play), a waiting one just goes
//  - at most MAX jobs wait (The Sims keeps 10)
// No three.js here: the person is an ACTOR (an object of small functions, made by main.js for him and by the household code for the
// others), so the engine runs the same for everyone and is tested in Node (test-doing.mjs).
//
// Steps a job yields (anything else is ignored):
//   {go:(done)=>bool}               start something that calls done() when finished (false = couldn't, the job ends)
//   {walk:[x,z], near?:metres}      walk there (fails the job: "can't get there" if there's no way)
//   {face:[x,z]}                    turn to face a point
//   {sit:{x,z,yaw}}                 sit down on that seat (sits after the turn-and-lower clip)
//   {place:{x,z,yaw,front}}         stand right in it (the shower); {hide:true} out of sight (a public restroom)
//   {stand:true}                    get up off the seat / bed
//   {lie:{x,z,yaw,lift}}            lie down on a bed or couch
//   {act:'cook', secs?}             play an act (anim.js ACTS); with secs, wait that long
//   {stop:true}                     stop the act
//   {hold:'remote', hand?:'r'|'l'}  something in his hand (props.js); {drop:'r'} puts it away
//   {wait:secs}                     wait
//   {until:()=>bool, max?:secs}     wait until true (or max)
//   {fill:{fun:40,…}}               from now on, per GAME HOUR of the job, those needs rise (life.js); {fill:null} stops
//   {say:'text'}                    a line under the clock for him (status)
//   {mins:n}                        n game minutes pass (the job's own clock: see SIM_MIN)
// A job can read J.more (true when something waits behind it), J.stopping (he cancelled it) and J.t (seconds it has run).
export const MAX = 10;
// one real second of doing something counts as this many game minutes of it (The Sims' normal speed: a game minute is about a second)
export const SIM_MIN = 1;
let seq = 0;

export class Doer {
  // actor: { walk(x,z,near)->bool, arrived()->bool, face(x,z), sit(seat), stand(), lie(spot), act(key), stopAct(), hold(key,hand), drop(hand),
  //          fill(rates, gameHours), say(text), busy()->bool (talking, a cutscene: the queue waits) }
  constructor(actor, { onChange, can, stamp } = {}) { this.can = can || (() => true); this.stamp = stamp || (() => {}); this.a = actor; this.queue = []; this.cur = null; this.onChange = onChange || (() => {}); this.fillRates = null; }
  get busy() { return !!(this.cur || this.queue.length); }
  list() { return [this.cur, ...this.queue].filter(Boolean).map((j) => ({ id: j.id, key: j.key, label: j.label, icon: j.icon, running: j === this.cur, stopping: !!j.stopping, p: j.progress ? j.progress(j) : null })); }
  // add a job: { key, label, icon, run:(J, actor)=>generator, endless?:bool, front?:bool (goes first: an emergency, never his picks) }
  push(job) {
    if (!job.auto) this.dropAuto();   // what he asks for goes before anything they had picked for themselves (homeLife.js)
    if (this.queue.length + (this.cur ? 1 : 0) >= MAX) { this.a.say && this.a.say('Too many things lined up: cancel one first.'); return null; }
    const J = { id: ++seq, endless: false, ...job, job, t: 0, step: null }; this.stamp(J);
    if (job.front) this.queue.unshift(J); else this.queue.push(J);
    this.onChange(); if (!this.cur) this.tick(0, 0);   // nothing going on: it starts now, not next frame
    return J.id;
  }
  // cancel exactly one (by id); a running one finishes its put-away steps
  cancel(id) {
    if (this.cur && this.cur.id === id) { this.cur.stopping = true; this._end(this.cur, true); this.onChange(); return true; }
    const i = this.queue.findIndex((j) => j.id === id); if (i < 0) return false; this.queue.splice(i, 1); this.onChange(); return true;
  }
  dropAuto() { const n = this.queue.length; this.queue = this.queue.filter((j) => !j.auto); if (this.cur && this.cur.auto && !this.cur.stopping) this.cancel(this.cur.id); else if (n !== this.queue.length) this.onChange(); }
  // the body doing it changed hands (he switched person): a walk is set off again from where they stand, one only his character can do starts over
  rebody() { const J = this.cur, st = J && J.step; if (!st) return; if (st.kind === 'walk') { const s = st.s; if (!this.a.walk(s.walk[0], s.walk[1], s.near || 0, s)) this._end(J, true, true); } else if (st.go) { J.gen = J.run(J, this.a); J.step = null; } }
  // put down properly for now: what he asked for goes back to the front of the queue, to start again when he's back with them
  park() { const J = this.cur, rest = this.queue.filter((j) => !j.auto); this.queue = []; if (J) { const again = !J.auto && !J.stopping; this.cancel(J.id); for (let i = 0; i < 80 && this.cur; i++) this.tick(.1, 0);
    if (again) rest.unshift({ ...J.job, id: J.id, job: J.job, t: 0, step: null, place: J.place }); } this.queue = rest; this.onChange(); }
  // everything: what's running stops properly, the rest goes
  clear() { this.queue.length = 0; if (this.cur) this.cancel(this.cur.id); this.onChange(); }
  tick(dt, gameHours = dt * SIM_MIN / 60) {
    if (this.fillRates && this.cur) this.a.fill && this.a.fill(this.fillRates, gameHours);
    if (!this.cur) {
      if (!this.queue.length || (this.a.busy && this.a.busy())) return;
      const i = this.queue.findIndex(this.can); if (i < 0) return; const J = this.cur = this.queue.splice(i, 1)[0]; J.gen = J.run(J, this.a); J.step = null; this.fillRates = null; this.onChange();
    }
    const J = this.cur; J.t += dt; J.more = this.queue.length > 0;
    let guard = 0;
    for (;;) {   // instant steps run back to back in one tick; a step that takes time stops the loop
      if (J.step && !this._wait(J.step, dt)) return;
      if (++guard > 50) return;
      let r; try { r = J.gen.next(); } catch (e) { console.warn('job failed', J.key, e && e.message); this._done(J); return; }
      if (r.done) { this._done(J); if (this.queue.length && !this._again) { this._again = true; try { this.tick(0, 0); } finally { this._again = false; } } return; }   // the next one starts at once
      J.step = this._start(J, r.value || {});
    }
  }
  // a step begins; returns the waiting state (null = done at once)
  _start(J, s) {
    const a = this.a;
    if (s.go) { let done = false; const ok = s.go(() => { done = true; }); if (ok === false) { this._end(J, true, true); return null; } return { kind: 'until', fn: () => done, left: s.max ?? 60, go: true }; }
    if (s.walk) { if (!a.walk(s.walk[0], s.walk[1], s.near || 0, s)) { a.say && a.say(`Can't get to ${J.label.toLowerCase()} from here.`); this._end(J, true, true); return null; } return { kind: 'walk', s }; }
    if (s.face) { a.face(s.face[0], s.face[1]); return null; }
    if (s.sit) { a.sit(s.sit); return { kind: 'time', left: s.secs ?? 1.1 }; }
    if (s.lie) { a.lie(s.lie); return { kind: 'time', left: s.secs ?? 1.4 }; }
    if (s.place) { a.place && a.place(s.place); return null; }
    if ('hide' in s) { a.hide && a.hide(s.hide); return null; }
    if (s.stand) { a.stand(); return { kind: 'time', left: s.secs ?? .9 }; }
    if (s.act) { a.act(s.act, s.secs); return s.secs ? { kind: 'time', left: s.secs } : null; }
    if (s.stop) { a.stopAct(); return null; }
    if (s.hold) { a.hold && a.hold(s.hold, s.hand || 'r'); return null; }
    if (s.drop) { a.drop && a.drop(s.drop === true ? 'r' : s.drop); return null; }
    if (s.wait != null) return { kind: 'time', left: s.wait };
    if (s.until) return { kind: 'until', fn: s.until, left: s.max ?? Infinity };
    if ('fill' in s) { this.fillRates = s.fill; return null; }
    if (s.say) { a.say && a.say(s.say); return null; }
    if (s.mins) { a.fill && this.fillRates && a.fill(this.fillRates, s.mins / 60); return null; }
    return null;
  }
  _wait(st, dt) {
    if (st.kind === 'walk') return this.a.arrived();
    if (st.kind === 'time') return (st.left -= dt) <= 0;
    if (st.kind === 'until') { st.left -= dt; return st.left <= 0 || !!st.fn(); }
    return true;
  }
  // stop a running job: its finally-steps (stand up, TV off) still play — the generator's return() runs them
  _end(J, stopped, failed) {
    if (J !== this.cur) return;
    J.stopping = true; this.fillRates = null;
    if (J.gen && J.gen.return) {
      const after = [];
      try { for (let r = J.gen.return(); !r.done; r = J.gen.next()) after.push(r.value || {}); } catch (e) {}
      if (after.length) { J.gen = (function* () { yield* after; })(); J.step = null; J.ending = true; return; }
    }
    this._done(J);
  }
  _done(J) { if (J !== this.cur) return; if (this.a.seated && this.a.seated()) this.a.stand();   // never left sitting on air
    this.cur = null; this.fillRates = null; if (J.onDone) try { J.onDone(J); } catch (e) {} this.onChange(); }
}

// ---- seats (owner, 2026-12-21: "they need to be able to actually locate the couch and sit"). A couch or sofa spot (amenities.js 'nap',
// neighborPlans.js 'nap') has a footprint box [x0,y0,z0,x1,y1,z1] and a `go` point in front of it; from those: one seat per ~0.8 m of its
// length, each facing out the front, set back from the front edge so the hips land on the cushion.
export function seatsOf(s) {
  if (!s || !s.box) return [];
  const [x0, , z0, x1, , z1] = s.box, cx = (x0 + x1) / 2, cz = (z0 + z1) / 2, W = Math.abs(x1 - x0), D = Math.abs(z1 - z0);
  let fx = (s.go ? s.go[0] : cx) - cx, fz = (s.go ? s.go[1] : cz + 1) - cz;
  if (Math.abs(fx) > Math.abs(fz)) { fx = Math.sign(fx); fz = 0; } else { fz = Math.sign(fz) || 1; fx = 0; }
  const along = fx ? D : W, deep = fx ? W : D, n = Math.max(1, Math.min(4, Math.floor(along / .78))), yaw = Math.atan2(fx, fz), out = [];
  // a sectional's chaise makes the box deeper than a seat: the seat is a normal depth from its front edge
  const back = Math.min(deep / 2, .5) - .14;
  for (let i = 0; i < n; i++) {
    const u = (i + .5) / n - .5, ax = fx ? 0 : u * along * .92, az = fx ? u * along * .92 : 0;
    const fxe = cx + fx * (deep / 2), fze = cz + fz * (deep / 2);   // the front edge
    out.push({ x: fxe - fx * (back + .14) + ax, z: fze - fz * (back + .14) + az, yaw, front: [fxe + fx * .55 + ax, fze + fz * .55 + az], i, of: n });
  }
  return out;
}
// the best seat to watch a TV from: a couch on the same floor whose front looks at the TV, nearest first; a seat someone else has is skipped
export function seatForTv(tv, spots, taken = () => false) {
  let best = null, bd = Infinity;
  for (const s of spots) {
    if (s.use !== 'nap' && s.use !== 'relax' && s.use !== 'seat') continue;
    if ((s.floor ?? 0) !== (tv.floor ?? 0) || (s.area && tv.area && s.area !== tv.area)) continue;
    for (const st of seatsOf(s)) {
      const dx = tv.x - st.x, dz = tv.z - st.z, d = Math.hypot(dx, dz); if (d > 9 || d < 1.2) continue;
      const look = (Math.sin(st.yaw) * dx + Math.cos(st.yaw) * dz) / d; if (look < .55) continue;   // it has to face the screen
      const score = d * (1.6 - look) + Math.abs(st.i - (st.of - 1) / 2) * .4;   // straight on and the middle seat first
      if (score < bd && !taken(st)) { bd = score; best = { seat: st, couch: s }; }
    }
  }
  return best;
}
