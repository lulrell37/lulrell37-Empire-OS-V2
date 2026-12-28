// The life sim in the world (owner, 2026-12-13): Dion's family living in his house (Joanne, Dina, DeAndre, Dino, on the photo-
// built rigged bodies, sized by life stage), the Life panel and its top-bar button, the social menu's relationship path and
// raising kids, Batman patrols with crime markers in the city, the lab with S.T.E.P.H.A.N.I.E., jail, and the car.
// main.js passes in what it owns (scene, player state, fades, travel); the rules are sim.js, the panel simui.js.
import {HIM} from './centre.js';import * as Things from './things.js';
import { APTS } from './aptSites.js'; import { FACELESS } from './sim.js';
import {NEW_CARS} from './carSwitch.js';import {AREAS} from './areas.js';import {repairCost} from './crashCore.js';import {SHOPS as MODSHOPS,BAY,spot as shopSpot} from './modPlan.js';import {holdDock} from './lakePlan.js';
import * as THREE from 'three';
import {HomeDays} from './homeDays.js';import {Pets} from './pets.js';import {Occasions} from './occasions.js';import {Standing} from './standing.js';import {MoreLife} from './moreLife.js';import {calendarOn} from './seasons.js';
import {PROPERTY, CARS, Sim, STAGES, mergeSim, ensureSim, WORKPLACES, STREET_SPOTS, CAREERS, lookSpec } from './sim.js';
import {makeFigure} from './people.js';
import {deco} from './kit.js';
import {SimUI, simOptions, PERSONA_GENDER} from './simui.js';
import {SimBody} from './simBody.js';
import {RiggedBody} from './rigged.js';
import {PlayerCar} from './car.js';
import {withAct} from './anim.js';
import * as Locks from './locks.js';
import {Bag,nameOf,sizeOf,trunkSpot} from './bag.js';

const LINES = {
  elisa: { hi: 'Hey, sweetheart. Dinner\'s almost ready.', a: 'Same as always: keeping this house running and keeping Dion in line.', b: 'Stephanie called. That girl never sleeps; she lives in that lab.' },
  dina: { hi: 'Hey! Come in, come in.', a: 'Chasing the boys around, what else.', b: 'DeAndre has a test Friday. Help him study if you get a minute.' },
  deandre: { hi: 'Yo, what\'s up.', a: 'Just gaming. Or homework. Mostly gaming.', b: 'You think Steph would let me in the lab? She says I\'d blow it up.' },
  dino: { hi: 'Hi! Wanna see my drawing?', a: 'I\'m playing superheroes. I\'m Batman.', b: 'Mom says I can have a snack after homework.' },
};
const ROLE = { elisa: "Dion's wife · Stephanie's mom", dina: "Dion's wife · DeAndre and Dino's mom", deandre: "Dion and Dina's son · Stephanie's stepbrother", dino: "Dion and Dina's youngest · Stephanie's stepbrother" };
const KID_LINES = {
  baby: { hi: '(A tiny yawn. Fast asleep in the bassinet.)', a: '(Little fingers curl around yours.)', b: '(A happy gurgle.)' },
  toddler: { hi: 'Up! Up!', a: 'Ball! Ball!', b: '(Points at the window and babbles.)' },
  child: { hi: 'Hi! Can we play?', a: 'I learned my times tables today.', b: 'Will you help me with homework?' },
  teen: { hi: 'Hey.', a: 'Just texting my friends.', b: 'Can I borrow the car this weekend?' },
  grown: { hi: 'Hey! Good to see you.', a: 'Just living life. Work, bills, the usual.', b: 'Come by for dinner sometime.' },
};
// a child's head is bigger next to the body (one uniform scale on the head bone; the body itself is scaled down by stage)
export const HEAD = { baby: 1, toddler: 1.32, child: 1.2, teen: 1.05 };
const ESC = (t) => String(t).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const COLOR = { elisa: '#ffb3c9', dina: '#ffd9a8', deandre: '#7fd3ff', dino: '#9fe0a8' };

export class LifePlay {
  // c: { scene, life, toast, fadeTo, later, sky, world, homes, places, P, area(), home(), groundY, areaAt, anims, labelSprite, camera, travel(id), top }
  constructor(c) {
    Object.assign(this, c); this.members = []; this.crimeMarks = []; this.tickT = 0;
    this.sim = new Sim(this.life);
    // another device's life (a baby born on the phone, a job taken on the computer) is joined in, never overwritten
    this.life.addJoiner((other) => { if (other && other.sim && typeof other.sim === 'object') { this.life.s.sim = ensureSim(mergeSim(other.sim, this.life.s.sim), Date.now()); this.sim.s = this.life.s.sim; } });
    const homeWorth = { tarell: 820000, dion: 610000, mansion: 1900000 };   // what the house he starts in is worth, for its bills
    this.sim.days = new HomeDays(this.sim, { season: () => ({ spring: 0, summer: 1, fall: 2, autumn: 2, winter: 3 })[calendarOn().season] ?? 3, month: () => new Date().getMonth(), persona: (id) => id in PERSONA_GENDER, price: (h) => { const q = this.sim.s.households[h], k = q ? q.place : h; return PROPERTY[k] ? PROPERTY[k].price : q ? 0 : homeWorth[h] || 260000; }, homeName: (h) => (PROPERTY[h] ? PROPERTY[h].name : 'home') });
    this.sim.pets = new Pets(this.sim);   // dogs and cats (pets.js); petWorld.js draws them
    this.sim.occ = new Occasions(this.sim, { rel: (id) => this.life.rel(id), adult: (id) => { const c = this.life.contacts()[id], p = this.sim.person(id); return c && c.age != null ? c.age >= 18 : !p || !['baby', 'toddler', 'child', 'teen'].includes(p.stage); } });   // parties (partyWorld.js draws them)
    this.sim.stand = new Standing(this.sim);   // fame and his own businesses
    this.sim.more = new MoreLife(this.sim, { known: () => Object.values(this.life.contacts()).filter((c) => c && c.id && !(String(c.id).replace(/^actor:/, '') in PERSONA_GENDER)), weather: () => { const w = this.sky && this.sky.wxNow; return w && (w.rain > .75 || w.storm || w.thunder) ? 'storm' : ''; } });   // everyday life (moreLife.js)
    this.life.illDrain = (id, need) => this.sim.days.drain(id)[need] || 1;
    this.life.nameOf = (id) => { const p = this.sim.person(id); return p ? p.name : null; };   // a household member's name while played
    this.ui = new SimUI({ sim: this.sim, life: this.life, toast: this.toast, playAs: (id) => this.playAs && this.playAs(id), where: () => this.where(), fade: (t, ms, fn) => this.fade(t, ms, fn),
      travel: (id) => this.travel && this.travel(id), wayTo: (id) => this.wayTo && this.wayTo(id), drive: () => this.drive && this.drive(), patrol: (cr) => this.setPatrol(cr), goCrime: (i) => this.goCrime(i), maternity: (r) => this.toMaternity && this.toMaternity(r), jail: (h) => this.toCell ? this.toCell(h) : this.toast('🚔 Locked up for ' + h + ' hours. Life › Street to pay bail.', 4200) });
    if (this.top) { const b = document.createElement('button'); b.textContent = '⭐ Life'; b.id = 'bLife'; b.onclick = () => this.ui.toggle(); this.top.appendChild(b); }
    this.g = new THREE.Group(); this.g.name = 'life-family'; this.scene.add(this.g);
    this.markG = new THREE.Group(); this.markG.name = 'life-crimes'; this.scene.add(this.markG);
    this.car = new PlayerCar({ scene: this.scene, sim: this.sim, P: this.P, world: this.world, groundY: this.groundY, areaOf: this.areaAt, area: this.area, toast: this.toast, cam: this.cam,
      cross: c.driveAcross, exits: c.exits, setPlayerHidden: (v) => { if (v) this.P.act = { hide: true, drive: true }; else if (this.P.act && this.P.act.drive) this.P.act = null; } });
    this.drive = () => this.tapCar();
    this.spots = []; this.spotG = new THREE.Group(); this.spotG.name = 'life-spots'; this.scene.add(this.spotG);
  }
  // ---- places in the world: each workplace (apply / work your shift) and each street spot (the jobs that fit there)
  buildSpots() {
    if (this.spots.length) return;
    const add = (o) => {
      const n = this.world.nav.nearest(o.at[0], o.at[1], 10);
      if (!n || this.areaAt(n[0], n[1]) !== o.area) { console.warn('life spot not placed', o.id); return; }
      const g = new THREE.Group(); g.name = 'spot-' + o.id;
      // nothing stands there any more (owner, 2026-12-24: "what are these random staffs… the stick out the ground and say locations"): every job is in the Life panel, and so is the street work
      g.position.set(n[0], this.groundY(n[0], n[1]), n[1]); this.spotG.add(g);
      this.spots.push({ ...o, x: n[0], z: n[1], g });
    };
    for (const [career, w] of Object.entries(WORKPLACES)) add({ id: 'work:' + career, kind: 'work', career, area: w.area, at: w.at, sign: w.sign });
    for (const sp of STREET_SPOTS) add({ id: 'street:' + sp.id, kind: 'street', spot: sp.id, area: sp.area, at: sp.at, sign: sp.sign });
  }
  updateSpots(t) {
    const on = this.P.mode === 'city' && !this.car.driving, a = this.area();
    for (const s of this.spots) { s.g.visible = on && s.area === a; }
  }
  // a tap from main.js on something of ours: the car, or a sign (walk there, then its menu)
  tap(who) {
    if (who.k === 'car') return this.tapCar();
    const sp = who.p; if (!sp) return;
    const go = () => this.spotMenu(sp);
    if (Math.hypot(sp.x - this.P.x, sp.z - this.P.z) < 2.6 || !this.walkTo) return go();
    if (!this.walkTo(sp.x, sp.z + 1.2, go, 1.4)) go();
  }
  spotMenu(sp) {
    if (!this.dialog) return;
    const s = this.sim, w = this.where();
    const menu = () => sp.kind === 'work' ? s.workplaceMenu(sp.career, w.hour) : s.spotMenu(sp.spot, w.hour, w.area);
    const view = (line) => { const m = menu(); return { text: (line ? `<div style="margin-bottom:6px">${ESC(line)}</div>` : '') + ESC(m.text), opts: [...m.opts, { label: 'Leave', end: true }] }; };
    const v0 = view('');
    this.dialog({ who: sp.kind === 'work' ? ESC(CAREERS[sp.career].name) : ESC(sp.sign.replace(/^\S+\s/, '')), text: v0.text, options: v0.opts }, (op) => {
      if (op.k === 'apply') { const r = s.apply(sp.career); return view(r.text); }
      if (op.k === 'work') { const h = this.sky.hour, r = s.work(h); if (!r.ok) return view(r.text); this.closeDialog && this.closeDialog(); this.act && this.act('use', 1.4);
        // a beat of him heading in (he pushes the door / clocks in) before the screen fades; he comes back tired
        this.later(() => this.fade('💼 At work…', 2600, () => { this.act && this.act('tired', 2.6); this.toast(r.text, 4200); }), 900); return { text: '', opts: [] }; }
      if (op.k === 'crime') {
        if (op.off) return view('Only after dark.');
        const r = s.crime(op.v, this.sky.hour, w.area); this.closeDialog && this.closeDialog();
        // he looks round first (selling: hands it over), then it happens; caught = startled, then knocked back by the cops
        const pre = /sell|deal/i.test(String(op.v)) ? 'offer' : /rob|heist/i.test(String(op.v)) ? 'angry' : 'lookaround'; this.act && this.act(pre, 1.6);
        this.later(() => this.fade(r.caught ? '🚓 Sirens…' : '🌃 …', r.caught ? 2200 : 1200, () => { if (r.caught && this.act) this.act('knockback', 2); this.toast(r.text, 4200); }), 1100); return { text: '', opts: [] };
      }
      return view('');
    });
  }
  // walk to the car (if it's here), then get in
  tapCar() {
    const s = this.car.spot(); if (!s) return this.toast('No car yet. Life › Homes & Car.');
    if (this.P.mode !== 'city' || s.area !== this.area()) return this.car.enter();
    if (Math.hypot(s.x - this.P.x, s.z - this.P.z) < 4 || !this.walkTo) return this.carMenu();
    if (!this.walkTo(s.x, s.z, () => this.carMenu(), 2.4)) this.carMenu(); else this.toast('Walking to your car…');
  }
  // ---- the trunk (bag.js; owner, 2026-12-25: "you can store stuff and weapons in your trunk also"): he walks round to the back of his car, it
  // opens, and what he carries, what he bought at the shops and what is in there go in and out, one pick at a time
  bag() { return new Bag(this.sim.s, () => this.sim.save()); }
  toTrunk() {
    const who = this.car.who(), rec = this.sim.car(who), s = this.car.spot(); if (!rec || !s || this.P.mode !== 'city') return;
    const D = this.car.D, q = trunkSpot({ x: s.x, z: s.z, yaw: s.yaw || 0 }, D && D.box ? D.box(who).hl * 2 : 4.6);
    const go = () => { this.P.yaw = Math.atan2(s.x - this.P.x, s.z - this.P.z); Locks.setCar(this.life.s, who, false); this.act && this.act('use', 1); if (D) D.atTrunk = .35; this.trunkMenu(rec); };
    // backed against a wall: he reaches in from as near as he can stand
    if (Math.hypot(q.x - this.P.x, q.z - this.P.z) < .8 || !this.walkTo || !this.walkTo(q.x, q.z, go, 1.2)) go();
  }
  trunkMenu(rec) {
    if (!this.dialog) return; const B = this.bag(), me = this.sim.me, own = () => { const p = this.sim.person(me); return p ? p.things || (p.things = []) : []; }, D = CARS[rec.model] || {};
    const back = { label: '‹ Back', k: 'main' }, PER = 7;
    const carried = () => { const b = B.of(me); return [...['h1', 'h2', 'l1', 'l2', 'm'].filter((k) => b.on[k]).map((k) => ({ label: nameOf(b.on[k]), v: k, f: 'body' })), ...b.items.map((e, i) => ({ label: nameOf(e), v: i, f: 'body' })), ...own().map((t, i) => ({ label: t.n + (t.q > 1 ? ` ×${t.q}` : ''), v: i, f: 'things' }))]; };
    const main = (line = '') => { const r = B.trunkRoom(rec), n = B.trunk(rec).length;
      return { text: (line ? ESC(line) + '<br>' : '') + `${n ? 'In the trunk: ' + B.trunk(rec).slice(0, 6).map((e) => ESC(nameOf(e))).join(', ') + (n > 6 ? ` and ${n - 6} more` : '') + '.' : 'The trunk is empty.'} ${Math.round(r.used)} of ${r.max} full.`,
        opts: [...(carried().length ? [{ label: '⬇️ Put something in', k: 'in', p: 0 }] : []), ...(n ? [{ label: '⬆️ Take something out', k: 'out', p: 0 }] : []), { label: 'Close the trunk', end: true }] }; };
    const page = (L, k, p) => { const N = Math.max(1, Math.ceil(L.length / PER)); p = Math.min(p, N - 1); return [...L.slice(p * PER, p * PER + PER), ...(N > 1 ? [{ label: `More (${p + 1} of ${N})`, k, p: (p + 1) % N }] : []), back]; };
    const v = main(); this.dialog({ who: `The trunk, ${ESC(D.name || 'your car')}`, text: v.text, options: v.opts }, (op) => {
      if (op.k === 'in') return { text: 'What goes in?', opts: page(carried().map((e) => ({ ...e, k: 'put' })), 'in', op.p || 0) };
      if (op.k === 'out') return { text: 'What comes out?', opts: page(B.trunk(rec).map((e, i) => ({ label: nameOf(e), k: 'take', v: i })), 'out', op.p || 0) };
      if (op.k === 'put') { this.act && this.act('use', .9);
        if (op.f === 'things') { const L = own(), t = L[op.v]; if (!t) return main(); const r = B.trunkRoom(rec), e = { name: t.n, n: 1, size: { home: 4, sport: 2.5, toy: 1.5, style: 1, tech: 1, book: .5, gem: .3 }[t.k] || 1, kind: t.k, paid: t.p, ...Object.fromEntries(['key', 'dye', 'fit', 'page'].filter((k) => t[k]).map((k) => [k, t[k]])) };
          if (r.used + sizeOf(e) > r.max) return main('The trunk is full.'); const f = B.trunk(rec).find((q) => !q.id && q.name === e.name && !q.key && !q.page && !e.key && !e.page); if (f) f.n = (f.n || 1) + 1; else B.trunk(rec).push(e); if (t.q > 1) t.q--; else L.splice(op.v, 1); this.sim.save(); return main(`${t.n} goes in.`); }
        const r = B.putIn(me, rec, op.v); return main(r.ok ? `${r.name} goes in.` : r.text); }
      if (op.k === 'take') { this.act && this.act('use', .9); const e = B.trunk(rec)[op.v]; if (!e) return main();
        if (!e.id) { Things.add(this.sim.person(me), { n: e.name, k: e.kind || 'gift', p: e.paid || 0, ...Object.fromEntries(['key', 'dye', 'fit', 'page'].filter((k) => e[k]).map((k) => [k, e[k]])) }, this.sim.now()); if ((e.n || 1) > 1) e.n--; else B.trunk(rec).splice(op.v, 1); this.sim.save(); return main(`${e.name} comes out.`); }
        const r = B.takeOut(me, rec, op.v); return main(r.ok ? `${r.name} comes out.` : r.text); }
      return main(); });
  }
  // at the car: drive, or lock / unlock it with the key fob (locks.js; owner, 2026-12-17: "you would need to lock your cars").
  // Getting in unlocks it; a car he leaves unlocked out in the open can be broken into (Locks.breakInRisk).
  carMenu() {
    const owner = this.car.who(), st = this.life.s;
    if (!this.dialog) { Locks.setCar(st, owner, false); return this.car.enter(); }
    const D = () => this.car.D, fix = () => D() ? repairCost(D().damage(owner), (CARS[(this.sim.car(owner) || {}).model] || {}).price) : 0;
    const near = () => { const a = this.area(), d = (s) => Math.hypot(s.x - this.P.x, s.z - this.P.z) - (s.area === a ? 1e5 : 0); return [...MODSHOPS].sort((p, q) => d(p) - d(q))[0]; };   // cars are mended in the mod shops (modPlay.js), no longer by hand
    const view = (line) => { const lk = Locks.carLocked(st, owner);
      return { text: (line ? line + '<br>' : '') + (lk ? '🔒 Locked.' : '🔓 Unlocked. Parked out here, an unlocked car can be broken into.') + (fix() ? `<br>🔧 Condition ${Math.round(D().damage(owner).hp)}%.${NEW_CARS ? ` A mod shop will fix it for about $${fix().toLocaleString()}.` : ''}` : ''),
        opts: [{ label: '🚗 Get in and drive', k: 'drive' }, { label: '🎒 Open the trunk', k: 'trunk' }, { label: lk ? '🔓 Unlock' : '🔒 Lock it', k: 'lock' }, ...(fix() ? [...(NEW_CARS ? [{ label: '🔧 Where can it be fixed?', k: 'shop' }] : []), { label: `🔧 Repair it ($${fix().toLocaleString()})`, k: 'fix' }] : []), { label: 'Leave it', end: true }] }; };
    const v = view('');
    this.dialog({ who: 'Your car', text: v.text, options: v.opts }, (op) => {
      if (op.k === 'drive') { if (Locks.carLocked(st, owner)) Locks.setCar(st, owner, false); this.life.save(); this.closeDialog && this.closeDialog(); this.later(() => this.car.enter(), 10); return { text: '', opts: [] }; }
      if (op.k === 'trunk') { this.closeDialog && this.closeDialog(); this.later(() => this.toTrunk(), 10); return { text: '', opts: [] }; }
      if (op.k === 'lock') { const on = Locks.toggleCar(st, owner); this.life.save(); this.act && this.act('use', .8); return view(on ? '*beep beep* The lights flash.' : '*chirp* Unlocked.'); }
      if (op.k === 'fix') { const $ = fix(); if (!$) return view(''); if (!this.sim.spend(owner, $)) return view(`The repair is $${$.toLocaleString()} and you have $${Math.max(0, this.sim.cash(owner)).toLocaleString()}.`); D().setDamage(null, owner); this.sim.save(); this.act && this.act('use', 2); return view('Good as new.'); }
      if (op.k === 'shop') { const w = near(); if (w && w.area === this.area() && D().h.way) { const [x, z] = shopSpot(w, BAY.x, BAY.apron); D().h.way({ x, z, name: w.name }); return view(`${w.name} is marked on your map. Drive straight in.`); } return view(w ? `${w.name}, in ${(AREAS[w.area] || {}).name || w.area}. Drive straight in.` : ''); }
      return { text: '' };
    });
  }
  where() { const P = this.P; return { mode: P.mode, area: this.area(), hour: this.sky.hour, home: P.home }; }
  fade(text, ms, then) { if (text) this.toast(text, Math.max(1600, ms)); this.fadeTo(1, 400); this.later(() => { try { then && then(); } finally { this.fadeTo(0, 650); } }, ms); }
  loaded() { this.sim.reload(); this.spawnFamily(); this.buildSpots(); if (this.sim.heroOf().patrol) this.setPatrol(this.sim.heroOf().patrol.crimes); }

  // ---- the households he can walk into (Dion's and his own): Joanne, Dina, DeAndre, Dino and every kid born or adopted.
  // Toddler and up: a photo-built rigged body, sized by stage, a child's head bigger; a baby: a bassinet with the baby swaddled in it.
  // Checked every tick, so a birth, a stage change or a move shows without a reload.
  syncHousehold() {
    if (!this.anims) return;
    const s = this.sim, want = new Set(s.household());
    // an apartment's people are there while it is (aptHome.js builds it when he goes in)
    for (const p of Object.values(s.s.people)) if (APTS[p.home] && this.homes[p.home] && p.id !== s.me && !p.persona && !FACELESS.has(p.id)) want.add(p.id);
    for (const m of this.members.slice()) {
      const p = s.person(m.id), kind = p && p.stage === 'baby' ? 'baby' : 'body';
      if (!want.has(m.id) || m.kind !== kind || (p && m.home !== p.home)) { this.g.remove(m.fig); this.members = this.members.filter((x) => x !== m); }
    }
    for (const id of want) {
      if (this.members.find((m) => m.id === id)) continue;
      const p = s.person(id), h = this.homes[p.home]; if (!p || !h) continue;
      const kind = p.stage === 'baby' ? 'baby' : 'body', canon = !!LINES[id];
      const fig = new THREE.Group(); fig.name = 'family-' + id;
      const lab = this.labelSprite(String(p.name).toUpperCase().slice(0, 24), COLOR[id] || (p.gender === 'f' ? '#ffc2da' : '#a8d8ff'), '', .5); lab.position.y = 2.1; fig.add(lab);
      const cp = (this.life.s.chars[id] || {}).pos, last = cp && cp.mode === 'home' && cp.home === p.home && Number.isFinite(cp.x) && kind !== 'baby' && !(APTS[p.home] && !cp.floor) ? cp : null;   // (nobody lives in the building's lobby)
        // where they were last
      const n = this.members.filter((m) => m.home === p.home).length;
      const hn = h.floors ? h.floors[APTS[p.home] ? 1 : 0].nav : h.nav; const start = last && h.floors && h.floors[last.floor || 0] ? [last.x, last.z] : (kind === 'baby' ? hn.nearest(h.ox + 3.2 + n * .2, h.oz + 2.4, 12) : hn.nearest(h.ox + (n - 1.5) * 1.6, h.oz - 1, 12)) || [h.ox, h.oz];
      const kidRole = () => { const ps = p.parents.map((x) => s.name(x)).filter(Boolean); return (p.gender === 'f' ? 'Daughter' : 'Son') + (ps.length ? ' of ' + ps.join(' and ') : ''); };
      const m = { id, kind, home: p.home, fig, lab, x: start[0], z: start[1], yaw: Math.PI, path: null, wait: 1 + Math.random() * 4, body: null, inside: true, name: p.name, role: ROLE[id] || kidRole(),
        lines: canon ? LINES[id] : KID_LINES[p.stage] || KID_LINES.grown, family: true, mode: 'home', speed: 1.1 };
      if (last && h.floors && h.floors[last.floor || 0]) { m.fl = last.floor || 0; m.yaw = last.yaw || 0; } else if (APTS[p.home]) m.fl = 1;
      this.g.add(fig); this.members.push(m);
      if (kind === 'baby') { fig.add(this.bassinet(p)); lab.position.y = 1.25; continue; }
      // their own photo body, else a Create-A-SIM body of the right kind with their own look (sim.js lookSpec): never a block figure
      const id0 = id, body = p.body ? new RiggedBody(p.body, this.anims, { casual: true }) : new SimBody(lookSpec(p), this.anims, { casual: true });
      body.init().then((b) => { if (!this.members.includes(m)) return; fig.add(b.group); m.body = b; fig.userData.rigged = b; })
        .catch((e) => { console.warn('family body failed', id0, e && e.message); m.missing = true; fig.visible = false; });   // never a blocky stand-in
    }
  }
  spawnFamily() { this.syncHousehold(); return Promise.all(this.members.map((m) => m.kind === 'baby' ? null : new Promise((r) => { const t0 = Date.now(), w = () => (m.body || m.missing || Date.now() - t0 > 20000 ? r() : setTimeout(w, 100)); w(); }))); }
  // A real-looking bassinet: a woven basket on a wooden stand, a soft mattress, and the baby swaddled in a blanket in it.
  bassinet(p) {
    const g = new THREE.Group(); g.name = 'bassinet';
    const wood = new THREE.MeshStandardMaterial({ color: 0x8a6440, roughness: .55 }), wick = new THREE.MeshStandardMaterial({ color: 0xd9c49a, roughness: .9 });
    const prof = []; for (let i = 0; i <= 10; i++) { const t = i / 10; prof.push(new THREE.Vector2(.26 + .1 * Math.sin(t * Math.PI * .5), t * .3)); }
    const basket = new THREE.Mesh(new THREE.LatheGeometry(prof, 28), wick); basket.scale.set(1.5, 1, 1); basket.position.y = .55; basket.material.side = THREE.DoubleSide; g.add(basket);
    const rim = new THREE.Mesh(new THREE.TorusGeometry(.36, .025, 8, 32), wood); rim.rotation.x = Math.PI / 2; rim.scale.set(1.5, 1, 1); rim.position.y = .85; g.add(rim);
    for (const [x, z] of [[-.38, -.2], [.38, -.2], [-.38, .2], [.38, .2]]) { const l = new THREE.Mesh(new THREE.CylinderGeometry(.022, .028, .58, 10), wood); l.position.set(x, .28, z); l.rotation.z = x * .25; g.add(l); }
    const mat = new THREE.Mesh(new THREE.CapsuleGeometry(.2, .42, 6, 16), new THREE.MeshStandardMaterial({ color: 0xf4f1ea, roughness: 1 })); mat.rotation.z = Math.PI / 2; mat.scale.set(1, 1, .35); mat.position.y = .62; g.add(mat);
    const blanket = new THREE.MeshStandardMaterial({ color: p.gender === 'f' ? 0xf2b8c8 : 0xa9c8ec, roughness: .95 });
    const bundle = new THREE.Mesh(new THREE.CapsuleGeometry(.09, .2, 6, 16), blanket); bundle.rotation.z = Math.PI / 2; bundle.position.set(.05, .7, 0); g.add(bundle);
    const skin = new THREE.MeshStandardMaterial({ color: 0x8a5a3e, roughness: .6 });
    const head = new THREE.Mesh(new THREE.SphereGeometry(.075, 20, 14), skin); head.position.set(-.2, .73, 0); g.add(head);
    const hood = new THREE.Mesh(new THREE.SphereGeometry(.088, 20, 14, 0, Math.PI * 2, 0, Math.PI * .55), blanket); hood.position.set(-.215, .735, 0); hood.rotation.z = Math.PI / 2.4; g.add(hood);
    g.traverse((o) => { if (o.isMesh) o.castShadow = true; });
    return g;
  }
  // which floor of their house they're on
  floorOf(m) { const h = this.homes[m.home]; if (!h || !h.floors) return 0; if (m.fl != null) return Math.min(m.fl, h.floors.length - 1); return m.fl = APTS[m.home] ? 1 : h.live ? [...m.id].reduce((a, c) => a + c.charCodeAt(0), 0) % Math.min(3, h.floors.length) : 0; }
  // their body for this frame, posed by their home life (homeLife.js through main.js)
  poseMember(m, q, dt) { const p = this.sim.person(m.id), st = STAGES.find((x) => x.id === (p || {}).stage) || STAGES[4]; m.lab.position.y = 2.1 * st.scale + .15; if (!m.body) return;
    m.body.group.scale.setScalar(st.scale); m.body.setLook({ head: HEAD[(p || {}).stage] || 1, belly: this.sim.bump(m.id) }); m.body.lod(HIM.distanceTo(m.fig.position)); m.body.setPose(withAct(m.fig, q), dt); }
  // Where each one is: inside their house, or (school-age kids of Dion's, daytime, while he's in the suburbs) the front yard.
  updateFamily(dt) {
    this.syncT = (this.syncT || 0) - dt; if (this.syncT <= 0) { this.syncT = 1; this.syncHousehold(); }
    const P = this.P, s = this.sim, day = this.sky.hour > 8 && this.sky.hour < 19;
    for (const m of this.members) {
      if (this.living && this.living(m)) continue;   // at home with him there: homeLife.js moves and draws them
      const p = s.person(m.id), h = this.homes[m.home]; if (!p || m.missing || !h) { m.fig.visible = false; continue; }
      const st = STAGES.find((x) => x.id === p.stage) || STAGES[4];
      if (!LINES[m.id]) m.lines = KID_LINES[p.stage] || KID_LINES.grown;
      const outside = m.kind !== 'baby' && day && ['child', 'teen'].includes(p.stage) && p.home === 'dion' && !h.live;
      const fl0 = h.floors && h.live && m.kind !== 'baby' ? (m.fl ?? (m.fl = [...m.id].reduce((a, c) => a + c.charCodeAt(0), 0) % 3)) : 0, fl = APTS[m.home] ? 1 : fl0;   // a big house (Dion's): everyone about it, a floor each; the others live on the ground floor
      const hNav = h.floors ? h.floors[fl].nav : h.nav, hY = h.floors ? h.floors[fl].y : 0;
      const nav = outside ? this.world.nav : hNav;
      if (outside !== !m.inside) { m.inside = !outside; m.path = null; const sp = outside ? nav.nearest(64 + (m.id.length % 2 ? -3 : 3), 157, 10) : nav.nearest(h.ox, h.oz, 12); if (sp) { m.x = sp[0]; m.z = sp[1]; } }
      // only drawn where he can see them: in their house while he's in it, the yard while he's in the suburbs
      const vis = m.inside ? P.mode === 'home' && P.home === m.home && (!h.live || h.viewFloor === fl) : P.mode === 'city' && this.area() === 'suburbs';
      m.fig.visible = vis; if (!vis) continue;
      m.mode = m.inside ? 'home' : 'city';
      const near = Math.hypot(P.x - m.x, P.z - m.z) < 2.4;
      if (m.kind === 'baby') { m.y = m.inside ? hY : 0; m.fig.position.set(m.x, m.y, m.z); continue; }   // asleep in the bassinet
      if (near) { m.path = null; m.yaw = Math.atan2(P.x - m.x, P.z - m.z); }
      else if (m.path && m.path.length) { const t = m.path[0], dx = t[0] - m.x, dz = t[1] - m.z, d = Math.hypot(dx, dz); if (d < .3) m.path.shift(); else { const sp = m.speed * dt * (st.scale < .7 ? .8 : 1); m.x += dx / d * Math.min(sp, d); m.z += dz / d * Math.min(sp, d); m.yaw = Math.atan2(dx, dz); } }
      else { m.wait -= dt; if (m.wait <= 0) { m.wait = 3 + Math.random() * 6; const r = h.live ? 9 : m.inside ? 4.5 : 7, cx = h.live ? m.x : m.inside ? h.ox : 64, cz = h.live ? m.z : m.inside ? h.oz : 156; for (let k = 0; k < 8; k++) { const x = cx + (Math.random() - .5) * 2 * r, z = cz + (Math.random() - .5) * 2 * r; if (nav.at(x, z)) { const pa = nav.path(m.x, m.z, x, z); if (pa && pa.length) { m.path = pa; break; } } } } }
      if (!m.inside) holdDock(m);
      m.y = m.inside ? hY : this.groundY(m.x, m.z);
      m.fig.position.set(m.x, m.y, m.z); m.fig.rotation.y = m.yaw;
      if (m.body) { m.body.group.scale.setScalar(st.scale); m.lab.position.y = 2.1 * st.scale + .15; m.body.setLook({ head: HEAD[p.stage] || 1, belly: s.bump(m.id) }); m.body.lod(HIM.distanceTo(m.fig.position)); m.body.setPose({ moving: !!(m.path && m.path.length), speed: m.speed, talk: near }, dt); }
    }
  }
  // for main.js pickWalker: tappable like the city's residents (k 'actor' opens the same menu: Social, lines, Goodbye)
  pickables() { const c = this.car, s = c.spot(), car = s && isFinite(s.x) && c.g.visible && !c.driving ? [{ k: 'car', p: null, x: s.x, z: s.z, y: this.groundY(s.x, s.z), r: 2.3, h: 1.6 }] : [];
    return car.concat(this.members.filter((m) => m.fig.visible).map((m) => ({ k: 'actor', p: m, x: m.x, z: m.z, y: m.y || 0, r: .5, h: m.kind === 'baby' ? 1 : 2 * ((STAGES.find((x) => x.id === (this.sim.person(m.id) || {}).stage) || {}).scale || 1) }))); }

  // ---- the social menu: extra steps from the sim, and running them
  socialExtra(t) { try { return simOptions(this.sim, this.life, t); } catch (e) { console.warn('sim options failed', e && e.message); return { opts: [], target: t }; } }
  socialPick(t, op) {
    const s = this.sim;
    if (op.rom) { const tt = this.socialExtra(t).target; const r = s.romance(tt, op.rom); if (r.fade && !['intimate', 'baby'].includes(op.rom)) this.fade('', 1700, () => {}); return r.text; }   // intimacy plays in the bed (woohoo.js), never a fade
    if (op.raise) return s.raise(t.id, op.raise).text;
    if (op.team === 'patrol') { const r = s.startPatrol(this.sky.hour); if (r.ok) this.setPatrol(r.crimes); return r.text; }
    if (op.team === 'lab') { if (!(this.P.mode === 'home' && this.P.home === 'lab')) return '"Meet me down in the lab," she says. (Her house in Empire Hills, the study… look closely at the bookcase.)'; const opts = s.experimentOptions(); const k = opts[Math.floor(Math.random() * opts.length)].k; const r = s.experiment(k); this.fade('🧪 Working in the lab…', 1500, () => {}); return r.text; }
    return '';
  }

  // ---- Batman patrols: red markers in Empire City; walking up to one stops the crime (Batman drops in)
  setPatrol(crimes) {
    for (const m of this.crimeMarks) this.markG.remove(m.obj); this.crimeMarks = [];
    if (!crimes) return;
    const nav = this.world.nav, P = this.P;
    // spots: real walkable points downtown, near enough to reach on foot, apart from each other
    const cx = this.area() === 'city' && P.mode === 'city' ? P.x : 25, cz = this.area() === 'city' && P.mode === 'city' ? P.z : -3;
    for (const c of crimes) {
      if (c.done) continue;
      let spot = c.at; for (let k = 0; !spot && k < 40; k++) { const a = Math.random() * 6.28, r = 25 + Math.random() * 55, x = cx + Math.cos(a) * r, z = cz + Math.sin(a) * r; const n = nav.nearest(x, z, 8); if (n && this.areaAt(n[0], n[1]) === 'city' && !this.crimeMarks.some((q) => Math.hypot(q.x - n[0], q.z - n[1]) < 15)) spot = n; }
      if (!spot) spot = nav.nearest(cx, cz, 20) || [cx, cz]; c.at = spot;
      const obj = new THREE.Group();
      const col = new THREE.Mesh(new THREE.CylinderGeometry(.9, .9, 14, 16, 1, true), new THREE.MeshBasicMaterial({ color: 0xff2a2a, transparent: true, opacity: .28, depthWrite: false, side: THREE.DoubleSide, fog: false }));
      col.position.y = 7; obj.add(col);
      const lab = this.labelSprite('🚨 ' + c.title, '#ff6b6b', '', .7); lab.position.y = 3.2; obj.add(lab);
      obj.position.set(spot[0], this.groundY(spot[0], spot[1]), spot[1]); this.markG.add(obj);
      this.crimeMarks.push({ id: c.id, x: spot[0], z: spot[1], obj, col });
    }
  }
  goCrime(i) { const m = this.crimeMarks.find((q) => q.id === i); if (!m) return; if (this.area() !== 'city' || this.P.mode !== 'city') { if (this.wayTo) this.wayTo('tower'); return this.toast('Head downtown. The markers are red pillars.'); } if (this.walkTo) this.walkTo(m.x, m.z, null, 1); }
  updatePatrol(dt, t) {
    this.markG.visible = this.P.mode === 'city' && this.area() === 'city';
    for (const m of this.crimeMarks) { m.col.material.opacity = .2 + .12 * Math.sin(t * 4 + m.id); m.col.material.color.setHex(Math.sin(t * 6) > 0 ? 0xff2a2a : 0x2a5aff); }
    if (!this.markG.visible || this.busyCrime) return;
    const m = this.crimeMarks.find((q) => Math.hypot(q.x - this.P.x, q.z - this.P.z) < 3.2); if (!m) return;
    this.busyCrime = true; this.act && this.act('angry', 1.6);
    this.fade(this.bat && this.bat.fig.visible ? '🦇 You and Batman move in…' : '🦇 Batman drops in from the rooftops…', 1800, () => { const r = this.sim.stopCrime(m.id); this.markG.remove(m.obj); this.crimeMarks = this.crimeMarks.filter((q) => q !== m); this.toast(r.text, 4200); this.busyCrime = false; });
  }

  // Batman at his side on a patrol (the same Batman as at Wayne Manor: cowl, cape, the bat on his chest), downtown only
  updateBatman(dt) {
    const h = this.sim.heroOf(), P = this.P, on = !!h.patrol && P.mode === 'city' && this.area() === 'city' && !this.car.driving && !(P.act && P.act.hide);
    if (!on) { if (this.bat) { this.bat.fig.visible = false; this.bat.placed = false; } return; }
    if (!this.bat) {
      const fig = makeFigure({ shirt: '#4A4A8A', pants: '#1a1a24', skin: '#d9b08c', hair: '#0b0b12', label: 'BATMAN', labelColor: '#b8b8ff', sub: 'On patrol', big: true });
      deco.cape(fig, '#12121a', 1.2); deco.cowl(fig, '#0b0b12'); deco.bat(fig); fig.name = 'patrol-batman'; this.scene.add(fig); this.bat = { fig, x: P.x, z: P.z, placed: false };
    }
    const b = this.bat, side = P.yaw + Math.PI * .65, tx = P.x + Math.sin(side) * 1.6, tz = P.z + Math.cos(side) * 1.6;
    if (!b.placed) { const n = this.world.nav.nearest(tx, tz, 4) || [P.x, P.z]; b.x = n[0]; b.z = n[1]; b.placed = true; }
    const dx = tx - b.x, dz = tz - b.z, d = Math.hypot(dx, dz), moving = d > .4;
    if (d > 25) { const n = this.world.nav.nearest(tx, tz, 4); if (n) { b.x = n[0]; b.z = n[1]; } }   // he never gets left behind
    else if (moving) {   // straight when the way is open, otherwise a real route round the wall (never sliding through it, 2026-12-22)
      const nav = this.world.nav, sp = Math.min(d, (d > 3 ? 6.5 : 4.4) * dt);
      if (!b.path && !nav.los(b.x, b.z, tx, tz)) b.path = nav.path(b.x, b.z, tx, tz);
      if (b.path && b.path.length) { const q = b.path[0], qx = q[0] - b.x, qz = q[1] - b.z, qd = Math.hypot(qx, qz); if (qd < .3) b.path.shift(); else { const st = Math.min(qd, sp); b.x += qx / qd * st; b.z += qz / qd * st; } if (!b.path.length || (b.rt = (b.rt || 0) + dt) > 1) { b.path = null; b.rt = 0; } }
      else { b.path = null; const nx = b.x + dx / d * sp, nz = b.z + dz / d * sp; if (nav.at(nx, nz)) { b.x = nx; b.z = nz; } } }
    b.fig.visible = true; b.fig.position.set(b.x, this.groundY(b.x, b.z), b.z);
    b.fig.rotation.y = moving ? Math.atan2(dx, dz) : P.yaw;
    if (b.fig.userData.setPose) b.fig.userData.setPose({ moving, speed: d > 3 ? 6 : 4 }, dt);
  }
  update(dt, t) {
    this.tickT -= dt; if (this.tickT <= 0) { this.tickT = 5; for (const e of this.sim.tick()) this.toast(e, 4200); }
    this.updateFamily(dt); this.updatePatrol(dt, t); this.updateBatman(dt); this.updateSpots(t); this.car.update(dt);
  }
}
