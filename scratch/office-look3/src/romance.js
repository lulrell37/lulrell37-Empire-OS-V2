// Deeper romance (owner, 2026-12-17: "yes add the deeper romance stuff"): attraction, flirting styles, dates at real places,
// the spark of a relationship, jealousy and cheating with consequences, and other people's love lives going on by themselves.
// Everything stays adults-only (sim.js canRomance: 18+) and anything intimate fades to black (sim.js romance 'intimate').
// Pure logic, no three.js: node test-romance.mjs exercises it. sim.js calls in; numbers in life.js (rel.romance / rel.friend).

// ---- what people have and what they're into: three traits each, two turn-ons, one turn-off, a favourite way to be flirted with
export const TRAITS = {
  funny: { label: 'Funny', icon: '😂' }, ambitious: { label: 'Ambitious', icon: '📈' }, fit: { label: 'Athletic', icon: '💪' },
  creative: { label: 'Creative', icon: '🎨' }, kind: { label: 'Kind', icon: '🤍' }, confident: { label: 'Confident', icon: '😎' },
  stylish: { label: 'Stylish', icon: '👗' }, smart: { label: 'Smart', icon: '🧠' }, adventurous: { label: 'Adventurous', icon: '🧭' },
  homebody: { label: 'Homebody', icon: '🏠' }, romantic: { label: 'Romantic', icon: '🌹' }, faithful: { label: 'Loyal', icon: '🤝' },
};
const T = Object.keys(TRAITS);
// how each way of flirting comes across; the person's own favourite works best, the one they dislike backfires
export const STYLES = {
  sweet: { label: '🍬 Sweet talk', me: 'show', ok: 'laugh', no: 'no', base: .55, lines: ['You make this whole street look better.', 'I was hoping I would run into you.', 'You have a way of making me smile.'] },
  playful: { label: '😜 Playful tease', me: 'laugh', ok: 'laugh', no: 'foldarms', base: .5, lines: ['Bet you can\'t go a whole minute without smiling at me.', 'Careful, I might start thinking you like me.', 'You\'re trouble. I like trouble.'] },
  smooth: { label: '😏 Smooth line', me: 'show', ok: 'nod', no: 'no', base: .45, lines: ['If I told you I\'d been looking for you all day, would you believe me?', 'You and me, dinner. I\'ll make it worth it.', 'I don\'t usually say this first: you\'re stunning.'] },
  bold: { label: '🔥 Bold move', me: 'kiss', ok: 'kiss', no: 'surprise', base: .32, touch: true, lines: ['(You lean in close.)', '(You take their hand and pull them in.)', '(You hold their gaze a beat too long.)'] },
  nerdy: { label: '🤓 Nerdy charm', me: 'talk', ok: 'laugh', no: 'foldarms', base: .5, lines: ['Are you a black hole? Because time slows down around you.', 'I calculated the odds of meeting you. Worth it.', 'Ten out of ten. Peer reviewed.'] },
};
const S = Object.keys(STYLES);
// places in the city that make a date (area ids from areas.js); each suits some types more than others
export const VENUES = {
  rooftop: { label: '🍸 Rooftop bar downtown', area: 'city', likes: ['stylish', 'confident', 'ambitious'], cost: 80 },
  dinner: { label: '🍽 Dinner at a nice restaurant', area: 'city', likes: ['romantic', 'ambitious', 'kind'], cost: 120 },
  gallery: { label: '🖼 Art gallery opening', area: 'city', likes: ['creative', 'smart', 'stylish'], cost: 30 },
  waterfront: { label: '⚓ Walk on the waterfront', area: 'city', likes: ['romantic', 'adventurous', 'kind'], cost: 10 },
  park: { label: '🧺 Picnic in the park', area: 'suburbs', likes: ['homebody', 'kind', 'romantic'], cost: 20 },
  club: { label: '🪩 Dancing at a club', area: 'city', likes: ['confident', 'adventurous', 'funny', 'fit'], cost: 60 },
  movie: { label: '🎬 A movie night', area: 'city', likes: ['homebody', 'funny', 'smart'], cost: 35 },
  game: { label: '🏟 A game at the stadium', area: 'city', likes: ['fit', 'funny', 'adventurous'], cost: 90 },
};

// a steady number from an id (the same person always has the same type; no save needed)
export function seeded(id) { let h = 2166136261; for (const c of String(id)) { h ^= c.charCodeAt(0); h = Math.imul(h, 16777619); } return () => { h = Math.imul(h ^ (h >>> 15), 2246822507); h = Math.imul(h ^ (h >>> 13), 3266489909); h ^= h >>> 16; return (h >>> 0) / 4294967296; }; }
const pick = (r, arr, n, not = []) => { const pool = arr.filter((x) => !not.includes(x)), out = []; while (out.length < n && pool.length) out.push(pool.splice(Math.floor(r() * pool.length), 1)[0]); return out; };
// a person's type: stored overrides first (a persona's written-in type, or what he picked for himself), else seeded from the id
export function appealOf(id, stored) {
  if (stored && stored.has && stored.likes) return stored;
  const r = seeded('appeal:' + id), has = pick(r, T, 3), likes = pick(r, T, 2), dislikes = pick(r, T, 1, [...likes, ...has]), style = pick(r, S, 1)[0], hate = pick(r, S, 1, [style])[0];
  return { has, likes, dislikes, style, hate };
}

// how much B is drawn to A (−30…+40) and why, in words he can read
export function attraction(A, B) {
  let v = 0; const why = [];
  for (const t of B.likes) if (A.has.includes(t)) { v += 16; why.push(`loves that you're ${TRAITS[t].label.toLowerCase()}`); }
  for (const t of B.dislikes) if (A.has.includes(t)) { v -= 18; why.push(`isn't into ${TRAITS[t].label.toLowerCase()} types`); }
  const shared = A.has.filter((t) => B.has.includes(t)); if (shared.length) { v += 5 * shared.length; why.push(`you're both ${shared.map((t) => TRAITS[t].label.toLowerCase()).join(' and ')}`); }
  return { v: Math.max(-30, Math.min(40, v)), why };
}
export const attractionWord = (v) => (v >= 25 ? 'Smitten' : v >= 12 ? 'Into you' : v >= 0 ? 'Curious' : v >= -15 ? 'Lukewarm' : 'Not their type');

// ---- the spark: how alive a relationship feels. Fades a little each day without romance; time together brings it back
export const SPARK_DECAY = 6;   // per day without a romantic moment
export const sparkWord = (s) => (s >= 75 ? '💞 In love' : s >= 50 ? '😊 Happy' : s >= 25 ? '😐 Distant' : '💢 Strained');
export function bumpSpark(bd, n, now) { bd.spark = Math.max(0, Math.min(100, (bd.spark == null ? 60 : bd.spark) + n)); if (n > 0) bd.lastRom = now; return bd.spark; }

// ---- one flirt: the chance comes from the style (theirs is best, the one they hate backfires), attraction, how far along, mood
export function flirtChance(style, ap, att, romance, mood = 0) {
  const st = STYLES[style]; let c = st.base + att / 120 + romance / 300 + (mood > 0 ? .06 : mood < -3 ? -.1 : 0);
  if (ap.style === style) c += .22; if (ap.hate === style) c -= .3; return Math.max(.04, Math.min(.95, c));
}
// ---- a date: how well the venue suits them, plus attraction and the spark → Amazing / Good / Awkward
export function dateScore(venue, ap, att, spark = 60, rand = Math.random) {
  const v = VENUES[venue], fit = v.likes.filter((t) => ap.likes.includes(t) || ap.has.includes(t)).length, dis = v.likes.filter((t) => ap.dislikes.includes(t)).length;
  const s = 40 + fit * 18 - dis * 15 + att * .6 + (spark - 50) * .2 + (rand() - .5) * 30;
  return { s, grade: s >= 75 ? 'amazing' : s >= 45 ? 'good' : 'awkward', fit, dis };
}
// the venues that suit this person best (the date menu offers these three)
export function bestVenues(ap, n = 3) {
  return Object.entries(VENUES).map(([k, v]) => [k, v.likes.filter((t) => ap.likes.includes(t) || ap.has.includes(t)).length - v.likes.filter((t) => ap.dislikes.includes(t)).length])
    .sort((a, b) => b[1] - a[1] || (a[0] < b[0] ? -1 : 1)).slice(0, n).map(([k]) => k);
}

// ---- jealousy: flirting or more with someone while committed to someone else. Seen = caught now; unseen = a secret that can
// get out later (each day a 15% chance, more for something bigger). Caught: the partner's spark, romance and friendship drop,
// an argument; engaged or married and caught for something big → a real chance they end it.
export const SECRET_ODDS = { flirt: .12, bold: .2, date: .25, intimate: .35 };
export function caughtEffects(stage, what, rand = Math.random) {
  const big = what === 'intimate' || what === 'date', committed = stage === 'engaged' || stage === 'married';
  const leave = rand() < (big ? (committed ? .45 : .3) : (committed ? .08 : .12));
  return { spark: big ? -45 : -22, romance: big ? -30 : -14, friend: big ? -25 : -10, leave };
}

// ---- other people's love lives, once a day: singles meet, couples grow or fall apart, now and then someone strays.
// people: [{ id, name, adult, playable }]; bonds: sim's bond map; key2: its key fn. Returns news lines and touches bonds.
export function npcLoveDay(people, bonds, key2, rand = Math.random, now = Date.now(), kin = () => false) {   // kin: family never date each other
  const news = [], adults = people.filter((p) => p.adult && !p.playable), busy = new Set();
  for (const [k, b] of Object.entries(bonds)) if (b.stage !== 'none') for (const id of k.split('|')) busy.add(id);
  // couples (between people he doesn't play) move on or fall apart
  for (const [k, b] of Object.entries(bonds)) {
    const [a, c] = k.split('|'), A = people.find((p) => p.id === a), C = people.find((p) => p.id === c);
    if (!A || !C || A.playable || C.playable || b.stage === 'none') continue;
    const ap = appealOf(a), cp = appealOf(c), att = (attraction(ap, cp).v + attraction(cp, ap).v) / 2;
    b.spark = Math.max(0, Math.min(100, (b.spark == null ? 60 : b.spark) + (att / 10) + (rand() - .55) * 14));
    const r = rand();
    if (b.spark < 20 && r < .35) { b.stage = 'none'; b.livesTogether = false; news.push(`💔 ${A.name} and ${C.name} broke up.`); continue; }
    if (b.spark > 70 && r < .12) { const i = ['dating', 'steady', 'engaged', 'married'].indexOf(b.stage); if (i >= 0 && i < 3) { b.stage = ['steady', 'engaged', 'married'][i]; news.push(b.stage === 'married' ? `💒 ${A.name} and ${C.name} got married!` : b.stage === 'engaged' ? `💍 ${A.name} proposed to ${C.name}. They're engaged.` : `💕 ${A.name} and ${C.name} are going steady.`); if (b.stage === 'married') { b.livesTogether = true; b.since = now; } } }
    else if (r > .985) { const other = adults.find((p) => p.id !== a && p.id !== c && !busy.has(p.id)); if (other) news.push(`👀 People are saying ${A.name} was seen getting cosy with ${other.name}…`); b.spark = Math.max(0, b.spark - 25); }
  }
  // singles meet
  const singles = adults.filter((p) => !busy.has(p.id));
  for (let i = 0; i < singles.length; i++) for (let j = i + 1; j < singles.length; j++) {
    const A = singles[i], C = singles[j]; if (busy.has(A.id) || busy.has(C.id) || kin(A.id, C.id)) continue;
    const att = (attraction(appealOf(A.id), appealOf(C.id)).v + attraction(appealOf(C.id), appealOf(A.id)).v) / 2;
    if (att > 8 && rand() < .04 + att / 600) { const b = bonds[key2(A.id, C.id)] || (bonds[key2(A.id, C.id)] = { stage: 'none', since: 0, livesTogether: false }); b.stage = 'dating'; b.since = now; b.spark = 65; busy.add(A.id); busy.add(C.id); news.push(`🌹 ${A.name} and ${C.name} have started dating.`); }
  }
  return news;
}
