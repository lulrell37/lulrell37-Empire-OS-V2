// Locks (owner, 2026-12-17: "Not all houses will have garages so you would need to lock your cars. You should be able to lock
// doors to house also"). Pure state + rules, saved with the life save (life.s.locks), so it lasts across sessions:
//   doors: { <homeId>: true|false }   locked or not; a home with no entry is unlocked (the Sims default)
//   cars:  { <ownerId>: true|false }  his car (and later every household's)
// A resident always has the key: he can lock or unlock his own door from either side, and walking in through a locked door of
// his own home unlocks it for him ("you unlock the door"). Someone else's door, locked or not, he knocks at first, and whoever is
// home lets him in (knock.js does the same for the estates he walks into: the mansion, Wayne Manor, the keep). A locked car can't be broken into by the crime system; an unlocked one parked out in the open can, more so at
// night and in rougher areas (breakInRisk, used by crime.js when it lands). A car in a garage is never at risk.

export const AREA_RISK = { gotham: .18, city: .05, industrial: .07, suburbs: .015, hills: .008, chapel: .004, latveria: .01 };

export function ensure(s) {
  if (!s.locks || typeof s.locks !== 'object') s.locks = {};
  if (!s.locks.doors || typeof s.locks.doors !== 'object') s.locks.doors = {};
  if (!s.locks.cars || typeof s.locks.cars !== 'object') s.locks.cars = {};
  return s.locks;
}
export const doorLocked = (s, home) => !!ensure(s).doors[home];
export const carLocked = (s, owner) => !!ensure(s).cars[owner];
export function setDoor(s, home, on) { ensure(s).doors[home] = !!on; return !!on; }
export function setCar(s, owner, on) { ensure(s).cars[owner] = !!on; return !!on; }
export const toggleDoor = (s, home) => setDoor(s, home, !doorLocked(s, home));
export const toggleCar = (s, owner) => setCar(s, owner, !carLocked(s, owner));

// Walking up to a front door. resident: he lives there (has the key). someoneHome: a household member is inside to answer.
// -> { ok, unlocked?, knock?, why? }
export function tryDoor(s, home, { resident, someoneHome = false } = {}) {
  if (resident) return doorLocked(s, home) ? { ok: true, unlocked: true } : { ok: true };   // his key: the door is unlocked behind him as he goes in
  // someone else's home, locked or not: he knocks and is let in (owner, 2026-12-19: "I should have to knock first then go in")
  if (someoneHome) return { ok: false, knock: true, why: (doorLocked(s, home) ? 'The door is locked. ' : '') + 'Knock and someone will let you in.' };
  return { ok: false, knock: true, why: doorLocked(s, home) ? 'The door is locked.' : 'The door is shut.' };   // locked or not, nobody walks into an empty house
}

// The chance an unlocked car is broken into during one in-game hour, for the crime system. Locked = 0 for a break-in (a
// determined thief could still tow it, not modelled), in a garage = 0, night (10 PM-5 AM) x2.5.
export function breakInRisk({ locked, inGarage = false, area = 'city', hour = 12 } = {}) {
  if (locked || inGarage) return 0;
  const base = AREA_RISK[area] != null ? AREA_RISK[area] : .03;
  const night = hour >= 22 || hour < 5;
  return Math.min(.6, base * (night ? 2.5 : 1));
}
