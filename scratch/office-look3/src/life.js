// Life: needs, moods, money, relationships, who you're playing, and the save (owner, 2026-12-12: relationships + social menu,
// money he updates himself, Dion playable, needs and moods, bathrooms and kitchens everywhere).
// One state object, saved on the server (PUT /game/state, the `city_state` row the app and A.R.A./A.T.L.A.S. see) and in
// this browser as a fallback. Money is a mirror of real life: the game never spends it; only he (or A.R.A./A.T.L.A.S. on
// his word) changes it.
import { tie, kinStart } from './families.js';
import { CREW, CREW_FRIEND, crewId } from './crew.js';
import {guestsOn,wrongKey,GUEST_SAVE} from './guest.js';import {mergeSims,normalizeSpec} from './simSpec.js';import {needRate} from './simWho.js';
export const NEEDS = [
  { k: 'hunger', label: 'Hunger', icon: '🍔', perHour: 5.5 },
  { k: 'energy', label: 'Energy', icon: '⚡', perHour: 5 },
  { k: 'bladder', label: 'Bladder', icon: '🚻', perHour: 10 },
  { k: 'hygiene', label: 'Hygiene', icon: '🧼', perHour: 4 },
  { k: 'fun', label: 'Fun', icon: '🎮', perHour: 7 },
  { k: 'social', label: 'Social', icon: '💬', perHour: 6 },
];
export const PLAYABLE = {
  tarell: { id: 'tarell', name: 'Tarell Burrus', first: 'Tarell', label: 'TARELL BURRUS' },   // his name in the game; the office personas still call him Mr. Burrus (owner 2026-12-17)
  dion: { id: 'dion', name: 'Dion', label: 'DION' },
};
// Moodlets: what happened, how it feels, how strong, how many game hours it lasts.
const MOODLET = {
  hungry: ['Hungry', 'uncomfortable', -2], starving: ['Starving', 'uncomfortable', -4],
  tired: ['Tired', 'tense', -2], exhausted: ['Exhausted', 'tense', -4],
  bursting: ['Needs the bathroom', 'uncomfortable', -3], stinky: ['Needs a shower', 'embarrassed', -2],
  bored: ['Bored', 'bored', -2], lonely: ['Lonely', 'sad', -2],
  golf: ['A round of golf', 'happy', 2, 5], surfed: ['Caught a wave', 'energized', 3, 5], sunburnt: ['Sunburnt', 'uncomfortable', -2, 5], wheel: ['Saw it all from the top', 'inspired', 2, 4], swam: ['A good swim', 'energized', 2, 4], fed: ['Good meal', 'happy', 1, 3], rested: ['Well rested', 'energized', 2, 6], fresh: ['Fresh shower', 'confident', 2, 4],
  happy: ['That went well', 'happy', 2, 3], laugh: ['Had a laugh', 'happy', 2, 3], compliment: ['Got a compliment back', 'confident', 1, 3],
  hugged: ['A good hug', 'happy', 2, 3], flirt: ['Flirting', 'flirty', 2, 3], kiss: ['A kiss', 'flirty', 3, 4],
  argued: ['Had an argument', 'angry', -3, 4], rejected: ['Got turned down', 'embarrassed', -2, 3],
  talked: ['Caught up with someone', 'happy', 1, 2], deep: ['A real conversation', 'inspired', 2, 4],
  danced: ['Danced it out', 'happy', 2, 3], smoked: ['Lit one up', 'relaxed', 2, 2], craving: ['Needs a smoke', 'tense', -2, 2],
  // pregnancy (owner, 2026-12-17: "trimesters like the sims") and money worries ("you can acquire debt")
  better: ['On the mend', 'happy', 2, 6], loss: ['Lost someone close', 'sad', -4, 48], farewell: ['Said goodbye properly', 'sad', 1, 24], homegrown: ['Grew it himself', 'confident', 2, 5], cleanhome: ['A clean house', 'relaxed', 2, 6], messy: ['This place is a mess', 'uncomfortable', -2, 3], ill: ['Feeling ill', 'uncomfortable', -3, 2],
  morningsick: ['Morning sickness', 'uncomfortable', -2, 3], babyglow: ['Baby on the way', 'happy', 2, 6],
  thirdtri: ['Heavily pregnant', 'uncomfortable', -1, 6], debt: ['Drowning in debt', 'tense', -3, 6],
  collectors: ['Debt collectors calling', 'tense', -3, 4], debtfree: ['Debt free!', 'confident', 3, 6],
  // ignored needs (owner, 2026-12-17: "if you ignore your needs things happen, just like sims")
  peed: ['Wet himself', 'embarrassed', -6, 6], passedout: ['Passed out', 'tense', -3, 4], fainted: ['Fainted from hunger', 'uncomfortable', -5, 6],
  reeking: ['Reeking', 'embarrassed', -4, 3], meltdown: ['Bored to tears', 'tense', -4, 4], isolated: ['So alone', 'sad', -5, 8],
  hospital: ['Rushed to the hospital', 'sad', -6, 12],
  // getting hurt (health.js)
  hitbycar: ['Hit by a car', 'tense', -5, 8], runover: ['Run over', 'tense', -7, 12], sore: ['Banged up', 'uncomfortable', -2, 4],
  // holiday traditions (seasons.js)
  resolution: ['New Year, new me', 'inspired', 2, 12], giving: ['Gave back', 'happy', 3, 8], inspired_day: ['Inspired', 'inspired', 2, 6],
  romantic_day: ['A romantic holiday', 'flirty', 3, 8], festive: ['Festive', 'happy', 3, 6], blessed: ['Blessed', 'happy', 3, 8],
  family_day: ['Family time', 'happy', 3, 8], grateful: ['Grateful', 'happy', 3, 8], gifts: ['Opened presents', 'happy', 4, 8],
  fought: ['Got into a fight', 'angry', -4, 4], workout: ['Worked out', 'energized', 2, 3], calm: ['Calm and centred', 'focused', 2, 3],
  coffee: ['Coffee', 'energized', 1, 2], tv: ['Good show', 'happy', 1, 2], work: ['Got work done', 'focused', 2, 3],
  // social.js and the object actions (2026-12-13)
  awkward: ['Awkward moment', 'embarrassed', -1, 2], date: ['Got a date', 'flirty', 3, 6], movein: ['Moving in together', 'happy', 3, 8],
  engaged: ['Engaged!', 'happy', 5, 24], heartbroken: ['Turned down', 'sad', -5, 12], mean: ['Was mean', 'angry', -1, 3],
  wonfight: ['Won a fight', 'confident', 1, 3], lostfight: ['Lost a fight', 'embarrassed', -3, 6], hired: ['Got a job offer', 'confident', 3, 8],
  gamed: ['Played games', 'happy', 2, 3], snack: ['Tasty snack', 'happy', 1, 2], groomed: ['Looking sharp', 'confident', 2, 4],
  relaxed: ['Relaxed', 'happy', 1, 3], napped: ['Good nap', 'energized', 1, 3],
};
export const MOOD_LOOK = {
  fine: ['Fine', '#9fc3e6', '🙂'], happy: ['Happy', '#7ee0a8', '😄'], confident: ['Confident', '#ffd24a', '😎'],
  energized: ['Energized', '#ffb347', '⚡'], focused: ['Focused', '#6fb3ff', '🎯'], inspired: ['Inspired', '#c08cff', '💡'],
  flirty: ['Flirty', '#ff7fb0', '😏'], sad: ['Sad', '#7f9cff', '😔'], angry: ['Angry', '#ff5a5a', '😠'],
  tense: ['Tense', '#ff9a5a', '😩'], uncomfortable: ['Uncomfortable', '#d0a060', '😣'], embarrassed: ['Embarrassed', '#ff9ac0', '😳'],
  bored: ['Bored', '#a0a0b0', '😐'],
};

const fresh = () => ({ hunger: 80, energy: 85, bladder: 75, hygiene: 85, fun: 70, social: 60 });
const blank = () => ({ v: 1, player: 'tarell', chars: { tarell: { needs: fresh(), moodlets: [], pos: null }, dion: { needs: fresh(), moodlets: [], pos: null } }, money: { pocket: 0, bank: 0, history: [] }, rel: {}, sims: {}, savedAt: 0 });
const LSK = 'empire-city-life', SYNCED = 'empire-city-synced', KEPT = 'empire-city-life:kept';
const sumOf = (s) => { const m = (s && s.sim) || {}, h = ((m.people || {}).tarell || {}).home || 'tarell', n = (o) => Math.round(Number((o || {})[h] ?? (o || {}).tarell) || 0); return { savedAt: Number(s.savedAt) || 0, cash: n(m.cash) + n(m.bank), homes: (m.property || []).filter((p) => (p.owners || []).includes('tarell')).length, people: Object.keys(s.rel || {}).length }; };
// Relationships are joined, never replaced (owner, 2026-12-13: "every relationship was erased"). Each entry carries `t`, when
// it last really changed (an interaction, marking family); older saves only have `last` (the last interaction). For a person
// in both maps the newer change wins; a person in only one is kept. An entry nobody ever changed (made just by looking at
// someone, t 0) never beats a real one. Nothing is ever dropped: the game has no "forget this person". The server joins
// them the same way on every save (server/cityGame.js mergeRel, keep the two in step: test-city-contacts-rel-talk.js).
export const relStamp = (r) => (r && typeof r === 'object' ? Math.max(Number(r.t) || 0, Number(r.last) || 0) : -1);
export function mergeRel(a, b) {
  const A = a && typeof a === 'object' && !Array.isArray(a) ? a : {}, B = b && typeof b === 'object' && !Array.isArray(b) ? b : {};
  const out = {};
  for (const k of new Set([...Object.keys(A), ...Object.keys(B)])) {
    const x = A[k], y = B[k];
    const okx = x && typeof x === 'object', oky = y && typeof y === 'object';
    if (!okx || !oky) { if (okx || oky) out[k] = okx ? x : y; continue; }
    out[k] = relStamp(x) > relStamp(y) ? x : y;   // same stamp: the incoming one (b)
  }
  return out;
}
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

const crewStart = (r, crew) => ({ crew, friend: clamp(CREW_FRIEND + (Number(r.friend) || 0), -100, 100) });

export class Life {
  constructor(api, toast) { this.api = api; this.toast = toast || (() => {}); this.s = blank(); this.dirty = false; this.saveT = 0; this.listeners = new Set(); this.lastHour = null; this.serverOk = null; }
  on(fn) { this.listeners.add(fn); return () => this.listeners.delete(fn); }
  emit() { for (const f of this.listeners) { try { f(this); } catch (e) {} } }
  // Anyone in a household can be played (owner, 2026-12-17: households like The Sims), not only him and Dion: their needs and
  // moodlets are made the first time they're played. nameOf (set by the life sim) gives a household member's name.
  charOf(id) { const c = this.s.chars[id] || (this.s.chars[id] = { needs: fresh(), moodlets: [], pos: null }); c.needs = c.needs || fresh(); c.moodlets = c.moodlets || []; return c; }
  get me() { return this.charOf(this.s.player); }
  get who() { const id = this.s.player; if (PLAYABLE[id]) return PLAYABLE[id]; const n = (this.nameOf && this.nameOf(id)) || id; return { id, name: n, label: String(n).toUpperCase() }; }

  // ---- load / save
  merge(loaded) {
    if (!loaded || typeof loaded !== 'object') return;
    const b = blank();
    this.s = { ...b, ...loaded, chars: { ...b.chars, ...(loaded.chars || {}) }, money: { ...b.money, ...(loaded.money || {}) }, rel: { ...(loaded.rel || {}) }, sims: mergeSims({}, loaded.sims) };
    for (const c of Object.values(this.s.chars)) { c.needs = { ...fresh(), ...(c.needs || {}) }; c.moodlets = c.moodlets || []; }
  }
  // guest: no key, or a wrong one (guest.js): their own save, never his
  get key() { return this.guest ? GUEST_SAVE : LSK; }
  async load() {
    let first = null, bad = null, had = false;   // had: this device holds a save. Without one the blank game the page starts with is nobody's, and is never joined into his
    if (this.api.linked) try { first = await this.api.get('/game/state'); } catch (e) { bad = e; }
    if (guestsOn && (!this.api.linked || wrongKey(bad))) { this.guest = this.api.guest = true; this.api.token = ''; }   // his saved key and save are left as they are
    // A save made on this device before it was signed in never stands in for his own (2026-12-30: he signed in on the computer and got the new game that had been started there, because the newest
    // save won). The server's is taken whole; the one that was here is put aside, and Settings can bring it back.
    try { const old = localStorage.getItem(LSK); if (!this.guest && old && first && first.state && !localStorage.getItem(SYNCED)) { if (!localStorage.getItem(KEPT)) localStorage.setItem(KEPT, old); localStorage.removeItem(LSK); } } catch (e) { console.warn('old save not put aside', e && e.message); }
    try { const raw = localStorage.getItem(this.key); if (raw) { this.merge(JSON.parse(raw)); had = true; } } catch (e) {}
    if (this.api.linked) {
      try {
        if (bad) throw bad;
        const j = first;
        if (j && j.state && (j.state.savedAt || 0) >= (this.s.savedAt || 0)) { const mine = this.s, myRel = this.s.rel, mySims = this.s.sims; this.merge(j.state); this.takeContacts(mine.contacts); this.s.rel = mergeRel(myRel, this.s.rel); this.takeSims(mySims); if (had) this.joinOthers(mine); }
        else if (j && j.state) { this.takeServerMoney(j.state); this.takeContacts(j.state.contacts); this.takeRel(j.state.rel); this.takeSims(j.state.sims); this.joinOthers(j.state); }
        this.serverOk = true; this.mark();
      }
      catch (e) { this.serverOk = false; try { this.unsure = !localStorage.getItem(SYNCED); } catch (x) {} console.warn('game state load failed', e.message); }
    }
    this.emit();
  }
  // The server's money wins when its newest change is newer (A.R.A./A.T.L.A.S. may have set it on his word).
  takeServerMoney(st) {
    const sm = st && st.money; if (!sm) return;
    const last = (m) => (m.history && m.history.length ? m.history[m.history.length - 1].t : 0);
    if (last(sm) > last(this.s.money)) this.s.money = { ...this.s.money, ...sm };
  }
  touch() { this.dirty = true; this.emit(); }
  // Other parts of the save (the life sim, sim.js mergeSim) join in another device's copy instead of overwriting it:
  // each joiner gets the other copy and folds it into this.s. A joiner that throws never stops a load or a save.
  addJoiner(f) { (this.joiners = this.joiners || []).push(f); }
  joinOthers(other) { for (const f of this.joiners || []) { try { f(other); } catch (e) { console.warn('game state join failed', e && e.message); } } }
  // someone else's copy of the relationships (the server's, another device's) joined into this one, per person
  takeRel(other) { if (other && typeof other === 'object') this.s.rel = mergeRel(other, this.s.rel); }

  // ---- contacts (owner, 2026-12-13): the people he has met in the game, per playable character. A person's identity is
  // made once, the first time they meet, and never changes; someone met on another device is joined in, never dropped
  // (the server joins them too, server/cityGame.js mergeContacts).
  contacts(player = this.s.player) {
    if (!this.s.contacts || typeof this.s.contacts !== 'object') this.s.contacts = {};
    if (!this.s.contacts[player] || typeof this.s.contacts[player] !== 'object') this.s.contacts[player] = {};
    return this.s.contacts[player];
  }
  takeContacts(other) {
    if (!other || typeof other !== 'object') return;
    for (const [pl, list] of Object.entries(other)) {
      if (!list || typeof list !== 'object') continue;
      const mine = this.contacts(pl);
      for (const [id, c] of Object.entries(list)) if (c && !mine[id]) mine[id] = c;
    }
  }
  // Returns true the first time this character meets them.
  meet(c) {
    if (!c || !c.id || !c.name) return false;
    const list = this.contacts();
    if (list[c.id]) return false;
    list[c.id] = { ...c, met: { ...(c.met || {}), at: Date.now(), by: this.s.player } };
    this.touch(); this.save(true);
    return true;
  }
  // ---- Create-A-Empire SIM (simSpec.js): the characters he makes, { id: spec }. No limit on how many. A deleted one stays as a
  // tombstone (id, deleted, time) so a save from another device can't bring it back; the newest edit of each wins (server too).
  sims() { if (!this.s.sims || typeof this.s.sims !== 'object' || Array.isArray(this.s.sims)) this.s.sims = {}; return this.s.sims; }
  liveSims() { return Object.values(this.sims()).filter((s) => s && !s.deleted).sort((a, b) => (b.edited || 0) - (a.edited || 0)); }
  // returns true when the other list brought anything new
  takeSims(other) { const before = JSON.stringify(this.sims()); this.s.sims = mergeSims(this.sims(), other); return JSON.stringify(this.s.sims) !== before; }
  saveSim(spec) { const s = normalizeSpec({ ...spec, edited: Math.max(Date.now(), ((this.sims()[spec && spec.id] || {}).edited || 0) + 1) }); if (!s || s.deleted) return null; this.sims()[s.id] = s; this.touch(); this.save(true); return s; }
  placeSim(id, placed) { const s = this.sims()[id]; if (!s || s.deleted) return null; return this.saveSim({ ...s, placed: placed || undefined }); }
  deleteSim(id) { const s = this.sims()[id]; if (!s) return false; this.sims()[id] = { id, deleted: true, edited: Math.max(Date.now(), (s.edited || 0) + 1) }; this.touch(); this.save(true); return true; }
  textedNow(id) { const c = this.contacts()[id]; if (c) { c.last = Date.now(); this.touch(); } }
  mark() { try { localStorage.setItem(SYNCED, '1'); } catch (e) {} }
  // the save this device had put aside (load): { savedAt, player, cash, homes, raw } or null
  kept() { try { const raw = localStorage.getItem(KEPT); if (!raw || this.guest) return null; const k = JSON.parse(raw); return { ...sumOf(k), raw }; } catch (e) { return null; } }
  now() { return sumOf(this.s); }
  // that save becomes the game's again, here and on the server; the one it replaces is put aside in its place, so this can be undone the same way. The page has to load again after it.
  async bringBack() {
    const k = this.kept(); if (!k) throw new Error('Nothing is put aside on this device.');
    const s = JSON.parse(k.raw), t = Date.now(), cur = JSON.stringify(this.s); s.savedAt = t; if (s.sim && typeof s.sim === 'object') s.sim.lastTick = t;   // the newest one, so no other device's copy wins over it
    this.shut = true;
    try { await this.api.put('/game/state', { state: s }); } catch (e) { this.shut = false; throw e; }
    localStorage.setItem(LSK, JSON.stringify(s)); localStorage.setItem(KEPT, cur); this.mark();
  }
  async save(force) {
    if (this.shut || !this.dirty && !force) return;
    this.dirty = false; this.s.savedAt = Date.now();
    try { localStorage.setItem(this.key, JSON.stringify(this.s)); } catch (e) {}
    if (!this.api.linked) return;
    // his server didn't answer when this device opened the game for the first time: what is here is not his save. Nothing goes up; once the server answers, his own opens
    if (this.unsure) { this.dirty = true; try { const c = await this.api.get('/game/state', 8000); if (c && c.state) { this.shut = true; location.reload(); } else this.unsure = false; } catch (e) {} return; }
    try {
      // what another copy of the game saved since (A.R.A.'s money, people met and relationships built on another device) is
      // joined in first, so this save never takes it away
      try { const cur = await this.api.get('/game/state', 8000); if (cur && cur.state) { this.takeServerMoney(cur.state); this.takeContacts(cur.state.contacts); this.takeRel(cur.state.rel); this.joinOthers(cur.state); if (this.takeSims(cur.state.sims)) this.emit(); } } catch (e) {}
      await this.api.put('/game/state', { state: this.s }); this.serverOk = true; this.mark();
    } catch (e) { this.serverOk = false; this.dirty = true; console.warn('game save failed', e.message); }
  }

  // ---- money (a mirror of real life; only he changes it)
  setMoney(field, amount, note) {
    if (!['pocket', 'bank'].includes(field)) return;
    const to = Math.round(Number(amount) * 100) / 100; if (!Number.isFinite(to)) return;
    const from = this.s.money[field] || 0; if (from === to) return;
    this.s.money[field] = to;
    this.s.money.history = [...(this.s.money.history || []), { t: Date.now(), field, from, to, note: note || '', by: 'game' }].slice(-200);
    this.touch();
    // the server's own money endpoint keeps its history (A.R.A./A.T.L.A.S. write there too); a full save follows
    if (this.api.linked) this.api.post('/game/money', { field, amount: to, note: note || '' }).then(() => this.save(true)).catch(() => this.save(true)); else this.save(true);
  }

  // ---- needs over game time
  tick(hour, dt) {
    if (this.lastHour == null) { this.lastHour = hour; return; }
    let dh = hour - this.lastHour; if (dh < -12) dh += 24; this.lastHour = hour;
    if (dh <= 0 || dh > 3) return; // time jumps (sleep, the time button) are handled by the action that made them
    for (const [id, c] of Object.entries(this.s.chars)) {
      const mul = id === this.s.player ? 1 : .35; // whoever you're not playing is looking after themselves
      const who = (this.sims()[id] || {}).who;   // personality: a homebody misses people less, an athlete tires slower
      for (const n of NEEDS) c.needs[n.k] = clamp(c.needs[n.k] - n.perHour * dh * mul * (who ? needRate(who, n.k, hour) : 1) * (this.illDrain ? this.illDrain(id, n.k) : 1), 0, 100);
      c.moodlets = c.moodlets.filter((m) => (m.left -= dh) > 0);
    }
    for (const id of Object.keys(this.s.chars)) this.consequences(id, dh);
    this.saveT -= dt; if (this.saveT <= 0) { this.saveT = 30; this.touch(); this.save(); }
    this.alerts();
  }
  // What happens when a need is left at empty, Sims style. Returns the events (also sent to onNeed for the animation and the
  // reactions around him). Everyone gets them; the ones he isn't playing drain slower, so it's rare for them.
  //   bladder 0  -> an accident: bladder refills, hygiene drops, a puddle, embarrassed for hours
  //   energy 0   -> passes out where he stands, wakes groggy with some energy back
  //   hunger 0   -> after 4 hours at empty he faints; the third faint in a day is a trip to the hospital ($400 bill)
  //   hygiene 0  -> reeking: flies, people back away (socialPenalty), until a shower
  //   fun 0      -> after 4 hours a meltdown: tense, won't work (refuseWork) until he has some fun
  //   social 0   -> after 12 hours, so alone (sad)
  consequences(id, dh) {
    const c = this.s.chars[id]; if (!c || !c.needs) return [];
    const n = c.needs, z = c.empty || (c.empty = {}), out = [], name = id === this.s.player ? this.who.name : (c.name || id);
    for (const k of ['bladder', 'energy', 'hunger', 'hygiene', 'fun', 'social']) z[k] = n[k] <= 0 ? (z[k] || 0) + dh : 0;
    const hit = (kind, moodlet, msg) => { this.addMoodlet(moodlet, id === this.s.player ? undefined : id); out.push(kind); if (id === this.s.player) this.toast(`${name} ${msg}`, 4500); };
    if (n.bladder <= 0) { n.bladder = 100; n.hygiene = Math.max(0, n.hygiene - 60); hit('accident', 'peed', 'couldn\'t hold it… Time for a shower and a change.'); }
    if (n.energy <= 0) { n.energy = 30; hit('passout', 'passedout', 'passed out from exhaustion.'); }
    if (z.hunger >= 4) {
      z.hunger = 0; n.hunger = 20; n.energy = Math.max(0, n.energy - 15);
      const day = Math.floor(Date.now() / 864e5); c.faints = c.faintDay === day ? (c.faints || 0) + 1 : 1; c.faintDay = day;
      if (c.faints >= 3) { c.faints = 0; n.hunger = 70; n.energy = 60; if (this.bill) this.bill(id, 400, 'the hospital bill');
        hit('hospital', 'hospital', 'collapsed and was rushed to the hospital. $400 bill.'); }
      else hit('faint', 'fainted', 'fainted from hunger. Eat something now.');
    }
    if (n.hygiene <= 0 && !(c.moodlets || []).some((m) => m.k === 'reeking')) hit('reeking', 'reeking', 'reeks. People are backing away.');
    if (z.fun >= 4) { z.fun = 0; c.refuseWork = true; hit('meltdown', 'meltdown', 'had a meltdown from boredom and won\'t work until he has some fun.'); }
    if (n.fun > 30) c.refuseWork = false;
    if (z.social >= 12) { z.social = 0; hit('isolated', 'isolated', 'feels completely alone. Call or see someone.'); }
    if (out.length) { this.touch(); if (this.onNeed) for (const k of out) try { this.onNeed(k, id); } catch (e) { /* the animation is a nice-to-have */ } }
    return out;
  }
  // how much a social action suffers when he reeks (0 = not at all, .5 = half as likely to land)
  socialPenalty(id) { const c = id ? this.s.chars[id] : this.me; return c && c.needs && c.needs.hygiene <= 5 ? .5 : c && c.needs && c.needs.hygiene < 15 ? .2 : 0; }
  refusesWork(id) { const c = id ? this.s.chars[id] : this.me; return !!(c && c.refuseWork); }
  alerts() {
    const n = this.me.needs, w = this.who.name;
    const warn = (k, msg) => { const key = 'warned_' + k; if (n[k] < 15 && !this[key]) { this[key] = true; this.toast(`${w}: ${msg}`, 3500); } if (n[k] > 30) this[key] = false; };
    warn('bladder', 'needs the bathroom.'); warn('hunger', 'is hungry. Find a kitchen or a food stand.'); warn('energy', 'is exhausted. Bed, couch or coffee.');
    warn('hygiene', 'needs a shower.'); warn('fun', 'is bored.'); warn('social', 'is lonely. Talk to someone (in person or on the phone).');
  }
  // he taps a need and it is full (owner, 2026-12-26: "if i click a need it should auto go to full"); what being empty did to him goes with it
  top(k, who) {
    const c = who ? this.s.chars[who] : this.me; if (!c || !c.needs || !NEEDS.some((n) => n.k === k)) return false;
    c.needs[k] = 100; if (c.empty) c.empty[k] = 0; if (k === 'fun') c.refuseWork = false;
    const gone = { hygiene: ['reeking', 'peed'], hunger: ['fainted'], energy: ['passedout'], fun: ['meltdown'], social: ['isolated'] }[k];
    if (gone) c.moodlets = (c.moodlets || []).filter((m) => !gone.includes(m.k));
    this.touch(); this.save(); return true;
  }
  fill(changes, moodlet, who) {
    const c = who ? this.s.chars[who] : this.me;
    for (const [k, v] of Object.entries(changes || {})) c.needs[k] = clamp((c.needs[k] || 0) + v, 0, 100);
    if (moodlet) this.addMoodlet(moodlet, who);
    this.touch();
  }
  // health.js: hurt at 0 hp = rushed to the hospital (Empire General), with the bill; he comes back at 60
  hospitalize(why) {
    const c = this.me; if (!c) return; c.hp = 60; if (this.bill) this.bill(this.s.player, 1200, 'the hospital bill');
    this.addMoodlet('hospital'); this.toast(`${this.who.name} ${why || 'was rushed to the hospital'}. $1,200 hospital bill.`, 5000);
    if (this.onNeed) this.onNeed('hospital', this.s.player); this.save();
  }
  addMoodlet(k, who) {
    const d = MOODLET[k]; if (!d) return; const c = who ? this.s.chars[who] : this.me; if (!c || !c.moodlets) return;
    c.moodlets = c.moodlets.filter((m) => m.k !== k); c.moodlets.push({ k, left: d[3] || 3 });
  }
  // Mood = the strongest feeling from what happened plus how the needs are doing.
  mood(who) {
    const c = who ? this.s.chars[who] : this.me, n = c.needs, list = [];
    const need = (k, lo, hi, a, b) => { if (n[k] < lo) list.push(b); else if (n[k] < hi) list.push(a); };
    need('hunger', 10, 25, 'hungry', 'starving'); need('energy', 10, 25, 'tired', 'exhausted'); need('bladder', 12, 12, 'bursting', 'bursting');
    need('hygiene', 20, 20, 'stinky', 'stinky'); need('fun', 20, 20, 'bored', 'bored'); need('social', 20, 20, 'lonely', 'lonely');
    const items = [...list.map((k) => ({ k })), ...c.moodlets.filter((m) => m && MOODLET[m.k])].map(({ k }) => ({ k, label: MOODLET[k][0], feel: MOODLET[k][1], w: MOODLET[k][2] }));
    const tally = {}; for (const it of items) tally[it.feel] = (tally[it.feel] || 0) + Math.abs(it.w) * (it.w < 0 ? 1.2 : 1);
    let feel = 'fine', best = 0; for (const [f, v] of Object.entries(tally)) if (v > best) { best = v; feel = f; }
    const avg = NEEDS.reduce((s, x) => s + n[x.k], 0) / NEEDS.length;
    if (feel === 'fine' && avg > 70) feel = 'happy';
    return { feel, items, look: MOOD_LOOK[feel] || MOOD_LOOK.fine, score: items.reduce((s, i) => s + i.w, 0) };
  }

  // ---- relationships: friendship -100..100, romance 0..100, per person, per playable character
  // His own team (crew.js) never starts from nothing: CREW_FRIEND the first time, added once to what an older save had.
  rel(id) {
    const crew = this.s.player === 'tarell' && crewId(id); if (crew) id = crew;
    const own = !crew && tie(this.s.player, crewId(id) || id), was = id; if (own) id = crewId(id) || id; // his own people when he plays as someone in a family (families.js)
    const key = `${this.s.player}:${id}`;
    if (!this.s.rel || typeof this.s.rel !== 'object') this.s.rel = {};
    const r = this.s.rel[key] || (this.s.rel[key] = { friend: 0, romance: 0, family: false, last: 0, count: 0, notes: [], t: 0 });
    if (crew && !r.crew) Object.assign(r, crewStart(r, crew));
    if (own && !r.kin) { const old = was !== id && this.s.rel[`${this.s.player}:${was}`]; if (old && !r.count) Object.assign(r, old); Object.assign(r, kinStart(r, own, this.stageWith(id))); }
    return r;
  }
  stageWith(id) { const b = (this.s.sim && this.s.sim.bonds) || {}, me = this.s.player, v = b[`${me}|${id}`] || b[`${id}|${me}`]; return (v && v.stage) || 'none'; }
  // Read-only: what he has with someone, or null. Looking (the People list, a person's card) never makes or changes an entry.
  peekRel(id, player = this.s.player) {
    const crew = player === 'tarell' && crewId(id), r = this.s.rel && this.s.rel[`${player}:${crew || id}`], ok = r && typeof r === 'object' ? r : null;
    return crew && !(ok && ok.crew) ? { romance: 0, family: false, last: 0, count: 0, notes: [], t: 0, ...ok, ...crewStart(ok || {}, crew) } : this.peekKin(id, player, ok);
  }
  peekKin(id, player, ok) { const k = crewId(id) || id, own = player === this.s.player && tie(player, k); if (!own) return ok; const r = (this.s.rel && this.s.rel[`${player}:${k}`]) || ok; return r && r.kin ? r : { romance: 0, family: false, last: 0, count: 0, notes: [], t: 0, ...r, ...kinStart(r || {}, own, this.stageWith(k)) }; }
  // Marking someone as family (or not) only on his explicit say-so; romance is kept, not wiped: family just hides it and
  // rules out romantic moves, and unmarking brings it back as it was.
  setFamily(id, on) {
    const r = this.rel(id); on = !!on; if (r.family === on) return r;
    r.family = on; r.t = Date.now(); this.touch(); this.save(true);
    return r;
  }
  relLabel(r) {
    const f = r.friend;
    const fl = f >= 80 ? 'Best friends' : f >= 50 ? 'Good friends' : f >= 20 ? 'Friends' : f > -20 ? 'Acquaintances' : f > -60 ? 'Disliked' : 'Enemies';
    const rl = r.family ? 'Family' : r.engaged ? 'Engaged' : r.partner || r.romance >= 70 ? 'Partner' : r.romance >= 40 ? 'Dating' : r.romance >= 15 ? 'Crush' : '';
    if (r.crew && CREW[r.crew]) return [CREW[r.crew].work, f >= 85 ? 'Close' : f <= -20 ? fl : '', rl].filter(Boolean).join(' · ');
    return rl ? `${fl} · ${rl}` : fl;
  }
}
// the moodlet table, for modules that add their own (side.js: patrols with Batman, lab experiments)
export const MOODLETS = MOODLET;
