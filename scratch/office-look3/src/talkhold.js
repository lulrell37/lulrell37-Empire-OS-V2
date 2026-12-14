// Whoever he is talking to stays put (owner, 2026-12-13: "the person he is talking to walks away mid-conversation while the
// talk carries on from across the map"). Every way of talking to someone (a crowd person, a resident, a laptop walker, a
// place actor, an office persona) goes through ONE hold: from the moment he heads over until the talk ends they stop, turn
// to face him and stay in front of him; when it ends (Goodbye, any tap elsewhere, walking off, another area or mode, the
// walk over being cancelled, an error in the keep) they go back to their own walk or schedule.
// Before this each kind had its own timer (crowd 14 s after he arrived, residents 30 s, walkers 40 s, office personas 45 s)
// and the talk outlived it. No three.js here, so Node tests can load it.
const face = (p, me) => { if (me && Number.isFinite(me.x) && Number.isFinite(me.z)) return Math.atan2(me.x - p.x, me.z - p.z); return null; };

export class TalkHold {
  constructor() { this.cur = null; }
  get target() { return this.cur ? this.cur.target : null; }
  get active() { return !!this.cur; }
  // keeper = { keep(me), release(), pos() } from one of the makers below. Holding someone new releases the last one.
  begin(target, keeper) {
    if (!target || !keeper) return;
    if (this.cur && this.cur.target === target) { this.cur.keeper = keeper; this.cur.idle = 0; this.tick(null, true, 0); return; }
    this.end();
    this.cur = { target, keeper, idle: 0 };
  }
  // Every frame: `talking` says whether the talk is still on (a dialogue open, the walk over still under way, a chat window
  // open). Half a second without it ends the hold, so a talk that ended some way nobody told us about never leaves
  // someone frozen in place.
  tick(me, talking, dt = 0) {
    const c = this.cur; if (!c) return;
    if (!talking) { c.idle += dt; if (c.idle >= 0.5) this.end(); return; }
    c.idle = 0;
    try { c.keeper.keep(me); } catch (e) { console.warn('talk hold failed', e && e.message); this.end(); }
  }
  // Ends the hold (only that target's, when one is named). Returns true if something was released.
  end(target) {
    const c = this.cur; if (!c) return false;
    if (target !== undefined && target !== null && target !== c.target) return false;
    this.cur = null;
    try { c.keeper.release && c.keeper.release(); } catch (e) { console.warn('talk hold release failed', e && e.message); }
    return true;
  }
  // where the held person is (for "he walked away" checks)
  pos() { const c = this.cur; if (!c || !c.keeper.pos) return null; try { return c.keeper.pos(); } catch (e) { return null; } }
}

// ---- keepers, one per kind of person
// the street crowd (people.js Crowd): `talking` > 0 stops their walk
export function crowdKeeper(n) {
  return {
    keep(me) { n.path = null; n.talking = Math.max(n.talking || 0, 1); const y = face(n, me); if (y != null) n.yaw = y; },
    release() { n.talking = Math.min(n.talking || 0, 1.5); },
    pos: () => [n.x, n.z],
  };
}
// residents (rigged.js Residents): a wait with no path stands them still
export function residentKeeper(residents, r) {
  return {
    keep(me) { if (residents && residents.hold) residents.hold(r, 4, me); else { r.path = null; r.wait = Math.max(r.wait || 0, 4); const y = face(r, me); if (y != null) r.yaw = y; } },
    release() { r.wait = Math.min(r.wait || 0, 1.5); },
    pos: () => [r.x, r.z],
  };
}
// laptop walkers (walkers.js): same idea
export function walkerKeeper(walkers, w) {
  return {
    keep(me) { if (walkers && walkers.hold) walkers.hold(w, 3); else { w.path = null; w.wait = Math.max(w.wait || 0, 3); } const y = face(w, me); if (y != null) w.yaw = y; },
    release() { w.wait = Math.min(w.wait || 0, 1.5); },
    pos: () => [w.x, w.z],
  };
}
// place actors (Batman, Malaysia, Spock…): they don't walk; they turn to him and turn back after
export function actorKeeper(a) {
  const yaw0 = a.fig && a.fig.rotation ? a.fig.rotation.y : a.yaw;
  return {
    keep(me) { const y = face(a, me); if (y != null && a.fig && a.fig.rotation) a.fig.rotation.y = y; },
    release() { if (a.fig && a.fig.rotation && yaw0 != null) a.fig.rotation.y = yaw0; },
    pos: () => [a.x, a.z],
  };
}
// office personas (main.js AI): idle, no path, no next step, while he talks; back to their schedule after. Someone he is
// dragging around ('held') is left alone.
export function personaKeeper(a) {
  return {
    keep(me) {
      if (a.state === 'held') return;
      a.state = 'idle'; a.path = null; a.then = null; a.wait = Math.max(a.wait || 0, 3); a.act = 'Talking with you';
      const y = face(a, me); if (y != null) a.yaw = y;
    },
    release() { if (a.state === 'idle') a.wait = Math.min(a.wait || 0, 2); },
    pos: () => [a.x, a.z],
  };
}
