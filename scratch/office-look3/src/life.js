// Life: needs, moods, money, relationships, who you're playing, and the save (owner, 2026-12-12: relationships + social menu,
// money he updates himself, Dion playable, needs and moods, bathrooms and kitchens everywhere).
// One state object, saved on the server (PUT /game/state, the `city_state` row the app and A.R.A./A.T.L.A.S. see) and in
// this browser as a fallback. Money is a mirror of real life: the game never spends it; only he (or A.R.A./A.T.L.A.S. on
// his word) changes it.
export const NEEDS = [
  { k: 'hunger', label: 'Hunger', icon: '🍔', perHour: 5.5 },
  { k: 'energy', label: 'Energy', icon: '⚡', perHour: 5 },
  { k: 'bladder', label: 'Bladder', icon: '🚻', perHour: 10 },
  { k: 'hygiene', label: 'Hygiene', icon: '🧼', perHour: 4 },
  { k: 'fun', label: 'Fun', icon: '🎮', perHour: 7 },
  { k: 'social', label: 'Social', icon: '💬', perHour: 6 },
];
export const PLAYABLE = {
  tarell: { id: 'tarell', name: 'Mr. Burrus', label: 'MR. BURRUS' },
  dion: { id: 'dion', name: 'Dion', label: 'DION' },
};
// Moodlets: what happened, how it feels, how strong, how many game hours it lasts.
const MOODLET = {
  hungry: ['Hungry', 'uncomfortable', -2], starving: ['Starving', 'uncomfortable', -4],
  tired: ['Tired', 'tense', -2], exhausted: ['Exhausted', 'tense', -4],
  bursting: ['Needs the bathroom', 'uncomfortable', -3], stinky: ['Needs a shower', 'embarrassed', -2],
  bored: ['Bored', 'bored', -2], lonely: ['Lonely', 'sad', -2],
  fed: ['Good meal', 'happy', 1, 3], rested: ['Well rested', 'energized', 2, 6], fresh: ['Fresh shower', 'confident', 2, 4],
  laugh: ['Had a laugh', 'happy', 2, 3], compliment: ['Got a compliment back', 'confident', 1, 3],
  hugged: ['A good hug', 'happy', 2, 3], flirt: ['Flirting', 'flirty', 2, 3], kiss: ['A kiss', 'flirty', 3, 4],
  argued: ['Had an argument', 'angry', -3, 4], rejected: ['Got turned down', 'embarrassed', -2, 3],
  talked: ['Caught up with someone', 'happy', 1, 2], deep: ['A real conversation', 'inspired', 2, 4],
  coffee: ['Coffee', 'energized', 1, 2], tv: ['Good show', 'happy', 1, 2], work: ['Got work done', 'focused', 2, 3],
};
export const MOOD_LOOK = {
  fine: ['Fine', '#9fc3e6', '🙂'], happy: ['Happy', '#7ee0a8', '😄'], confident: ['Confident', '#ffd24a', '😎'],
  energized: ['Energized', '#ffb347', '⚡'], focused: ['Focused', '#6fb3ff', '🎯'], inspired: ['Inspired', '#c08cff', '💡'],
  flirty: ['Flirty', '#ff7fb0', '😏'], sad: ['Sad', '#7f9cff', '😔'], angry: ['Angry', '#ff5a5a', '😠'],
  tense: ['Tense', '#ff9a5a', '😩'], uncomfortable: ['Uncomfortable', '#d0a060', '😣'], embarrassed: ['Embarrassed', '#ff9ac0', '😳'],
  bored: ['Bored', '#a0a0b0', '😐'],
};

const fresh = () => ({ hunger: 80, energy: 85, bladder: 75, hygiene: 85, fun: 70, social: 60 });
const blank = () => ({ v: 1, player: 'tarell', chars: { tarell: { needs: fresh(), moodlets: [], pos: null }, dion: { needs: fresh(), moodlets: [], pos: null } }, money: { pocket: 0, bank: 0, history: [] }, rel: {}, savedAt: 0 });
const LSK = 'empire-city-life';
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

export class Life {
  constructor(api, toast) { this.api = api; this.toast = toast || (() => {}); this.s = blank(); this.dirty = false; this.saveT = 0; this.listeners = new Set(); this.lastHour = null; this.serverOk = null; }
  on(fn) { this.listeners.add(fn); return () => this.listeners.delete(fn); }
  emit() { for (const f of this.listeners) { try { f(this); } catch (e) {} } }
  get me() { return this.s.chars[this.s.player]; }
  get who() { return PLAYABLE[this.s.player]; }

  // ---- load / save
  merge(loaded) {
    if (!loaded || typeof loaded !== 'object') return;
    const b = blank();
    this.s = { ...b, ...loaded, chars: { ...b.chars, ...(loaded.chars || {}) }, money: { ...b.money, ...(loaded.money || {}) }, rel: { ...(loaded.rel || {}) } };
    for (const c of Object.values(this.s.chars)) { c.needs = { ...fresh(), ...(c.needs || {}) }; c.moodlets = c.moodlets || []; }
  }
  async load() {
    try { const raw = localStorage.getItem(LSK); if (raw) this.merge(JSON.parse(raw)); } catch (e) {}
    if (this.api.linked) {
      try {
        const j = await this.api.get('/game/state');
        if (j && j.state && (j.state.savedAt || 0) >= (this.s.savedAt || 0)) { const mine = this.s.contacts, myRel = this.s.rel; this.merge(j.state); this.takeContacts(mine); this.s.rel = mergeRel(myRel, this.s.rel); }
        else if (j && j.state) { this.takeServerMoney(j.state); this.takeContacts(j.state.contacts); this.takeRel(j.state.rel); }
        this.serverOk = true;
      }
      catch (e) { this.serverOk = false; console.warn('game state load failed', e.message); }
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
  textedNow(id) { const c = this.contacts()[id]; if (c) { c.last = Date.now(); this.touch(); } }
  async save(force) {
    if (!this.dirty && !force) return;
    this.dirty = false; this.s.savedAt = Date.now();
    try { localStorage.setItem(LSK, JSON.stringify(this.s)); } catch (e) {}
    if (!this.api.linked) return;
    try {
      // what another copy of the game saved since (A.R.A.'s money, people met and relationships built on another device) is
      // joined in first, so this save never takes it away
      try { const cur = await this.api.get('/game/state', 8000); if (cur && cur.state) { this.takeServerMoney(cur.state); this.takeContacts(cur.state.contacts); this.takeRel(cur.state.rel); } } catch (e) {}
      await this.api.put('/game/state', { state: this.s }); this.serverOk = true;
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
      for (const n of NEEDS) c.needs[n.k] = clamp(c.needs[n.k] - n.perHour * dh * mul, 0, 100);
      c.moodlets = c.moodlets.filter((m) => (m.left -= dh) > 0);
    }
    this.saveT -= dt; if (this.saveT <= 0) { this.saveT = 30; this.touch(); this.save(); }
    this.alerts();
  }
  alerts() {
    const n = this.me.needs, w = this.who.name;
    const warn = (k, msg) => { const key = 'warned_' + k; if (n[k] < 15 && !this[key]) { this[key] = true; this.toast(`${w}: ${msg}`, 3500); } if (n[k] > 30) this[key] = false; };
    warn('bladder', 'needs the bathroom.'); warn('hunger', 'is hungry. Find a kitchen or a food stand.'); warn('energy', 'is exhausted. Bed, couch or coffee.');
    warn('hygiene', 'needs a shower.'); warn('fun', 'is bored.'); warn('social', 'is lonely. Talk to someone (in person or on the phone).');
  }
  fill(changes, moodlet, who) {
    const c = who ? this.s.chars[who] : this.me;
    for (const [k, v] of Object.entries(changes || {})) c.needs[k] = clamp((c.needs[k] || 0) + v, 0, 100);
    if (moodlet) this.addMoodlet(moodlet, who);
    this.touch();
  }
  addMoodlet(k, who) {
    const d = MOODLET[k]; if (!d) return; const c = who ? this.s.chars[who] : this.me;
    c.moodlets = c.moodlets.filter((m) => m.k !== k); c.moodlets.push({ k, left: d[3] || 3 });
  }
  // Mood = the strongest feeling from what happened plus how the needs are doing.
  mood(who) {
    const c = who ? this.s.chars[who] : this.me, n = c.needs, list = [];
    const need = (k, lo, hi, a, b) => { if (n[k] < lo) list.push(b); else if (n[k] < hi) list.push(a); };
    need('hunger', 10, 25, 'hungry', 'starving'); need('energy', 10, 25, 'tired', 'exhausted'); need('bladder', 12, 12, 'bursting', 'bursting');
    need('hygiene', 20, 20, 'stinky', 'stinky'); need('fun', 20, 20, 'bored', 'bored'); need('social', 20, 20, 'lonely', 'lonely');
    const items = [...list.map((k) => ({ k })), ...c.moodlets].map(({ k }) => ({ k, label: MOODLET[k][0], feel: MOODLET[k][1], w: MOODLET[k][2] }));
    const tally = {}; for (const it of items) tally[it.feel] = (tally[it.feel] || 0) + Math.abs(it.w) * (it.w < 0 ? 1.2 : 1);
    let feel = 'fine', best = 0; for (const [f, v] of Object.entries(tally)) if (v > best) { best = v; feel = f; }
    const avg = NEEDS.reduce((s, x) => s + n[x.k], 0) / NEEDS.length;
    if (feel === 'fine' && avg > 70) feel = 'happy';
    return { feel, items, look: MOOD_LOOK[feel] || MOOD_LOOK.fine, score: items.reduce((s, i) => s + i.w, 0) };
  }

  // ---- relationships: friendship -100..100, romance 0..100, per person, per playable character
  rel(id) {
    const key = `${this.s.player}:${id}`;
    if (!this.s.rel || typeof this.s.rel !== 'object') this.s.rel = {};
    return this.s.rel[key] || (this.s.rel[key] = { friend: 0, romance: 0, family: false, last: 0, count: 0, notes: [], t: 0 });
  }
  // Read-only: what he has with someone, or null. Looking (the People list, a person's card) never makes or changes an entry.
  peekRel(id, player = this.s.player) { const r = this.s.rel && this.s.rel[`${player}:${id}`]; return r && typeof r === 'object' ? r : null; }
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
    const rl = r.family ? 'Family' : r.romance >= 70 ? 'Partner' : r.romance >= 40 ? 'Dating' : r.romance >= 15 ? 'Crush' : '';
    return rl ? `${fl} · ${rl}` : fl;
  }
}
