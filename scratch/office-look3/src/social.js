// The social pie menu, Sims-style (owner, 2026-12-13: "Friendly: chat, joke, compliment, hug, high five; Romance: flirt,
// kiss, ask on a date, ask to move in, propose; Mean: insult, argue, fight; Other: ask for a job, ask about their life,
// invite over, exchange numbers. Each one moves the friendship and romance meters sensibly, and acceptance depends on the
// current relationship."). Tap anyone, pick a group, pick what to do. Both of you play it (anim.js acts: a real clip each),
// then the outcome moves friendship / romance and your mood. Personas also get "Speak", which opens their real chat.
const pick = (a) => a[Math.floor(Math.random() * a.length)];
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

export const GROUPS = [
  { k: 'friendly', label: '😊 Friendly', color: '#7ee0a8' },
  { k: 'romance', label: '💗 Romance', color: '#ff7fb0' },
  { k: 'mean', label: '😠 Mean', color: '#ff6b6b' },
  { k: 'other', label: '✨ Other', color: '#8fc8ff' },
];

// One action:
//  g = group; label; show(r) = offered at all (family isn't offered romance, propose needs you to be together);
//  stat + need: the relationship value (friend, romance, or both averaged) at which it works about `base` of the time;
//    every 10 points above or below moves the chance by `slope`/10 (so a kiss on a stranger almost never lands);
//  ok / no: what changes (friend, romance, needs, moodlet, status flags);
//  me / them: the act each plays (them.ok / them.no = their reaction), dist = how far apart they stand (metres), secs.
export const SOCIAL = {
  chat: { g: 'friendly', label: '💬 Chat', stat: 'friend', need: -40, base: .9, slope: .1,
    ok: { friend: 3, social: 15, moodlet: 'talked' }, no: { friend: 0, social: 5 }, me: 'talk', them: { ok: 'talk', no: 'foldarms' }, dist: 1.3, secs: 3.2 },
  joke: { g: 'friendly', label: '😂 Tell a joke', stat: 'friend', need: 0, base: .65, slope: .12,
    ok: { friend: 6, social: 10, fun: 10, moodlet: 'laugh' }, no: { friend: -3, social: 3, moodlet: 'awkward' }, me: 'talk', them: { ok: 'laugh', no: 'foldarms' }, dist: 1.3, secs: 3 },
  compliment: { g: 'friendly', label: '🌟 Compliment', stat: 'friend', need: -10, base: .8, slope: .1,
    ok: { friend: 5, romance: 1, social: 10, moodlet: 'compliment' }, no: { friend: -2 }, me: 'show', them: { ok: 'nod', no: 'no' }, dist: 1.2, secs: 3 },
  deep: { g: 'friendly', label: '🧠 Deep talk', stat: 'friend', need: 35, base: .75, slope: .15, show: (r) => r.friend >= 20,
    ok: { friend: 9, social: 25, moodlet: 'deep' }, no: { friend: -2, social: 5 }, me: 'talk', them: { ok: 'talk', no: 'foldarms' }, dist: 1.2, secs: 4 },
  hug: { g: 'friendly', label: '🤗 Hug', stat: 'friend', need: 35, base: .8, slope: .2,
    ok: { friend: 6, social: 15, moodlet: 'hugged' }, no: { friend: -4, moodlet: 'rejected' }, me: 'hug', them: { ok: 'hug', no: 'no' }, dist: .62, secs: 3.4, close: true },
  highfive: { g: 'friendly', label: '✋ High five', stat: 'friend', need: 5, base: .85, slope: .15,
    ok: { friend: 4, social: 8, fun: 6, moodlet: 'laugh' }, no: { friend: -2, moodlet: 'awkward' }, me: 'highfive', them: { ok: 'highfive', no: 'foldarms' }, dist: .9, secs: 2.6 },
  apologize: { g: 'friendly', label: '🙏 Apologize', stat: 'friend', need: -30, base: .6, slope: .1, show: (r) => r.friend < 0 || r.lastArgue,
    ok: { friend: 10, lastArgue: false }, no: { friend: 0 }, me: 'tired', them: { ok: 'nod', no: 'no' }, dist: 1.2, secs: 3 },

  flirt: { g: 'romance', label: '😏 Flirt', stat: 'mix', need: 15, base: .6, slope: .18, show: (r) => !r.family,
    ok: { romance: 8, friend: 2, social: 12, moodlet: 'flirt' }, no: { friend: -3, moodlet: 'rejected' }, me: 'show', them: { ok: 'laugh', no: 'no' }, dist: 1.1, secs: 3 },
  kiss: { g: 'romance', label: '💋 Kiss', stat: 'romance', need: 40, base: .65, slope: .25, show: (r) => !r.family,
    ok: { romance: 10, social: 15, moodlet: 'kiss' }, no: { romance: -6, friend: -4, moodlet: 'rejected' }, me: 'kiss', them: { ok: 'kiss', no: 'surprise' }, dist: .5, secs: 3, close: true },
  date: { g: 'romance', label: '🌹 Ask on a date', stat: 'romance', need: 30, base: .6, slope: .2, show: (r) => !r.family && !r.dating,
    ok: { romance: 12, friend: 3, fun: 10, moodlet: 'date', dating: true }, no: { romance: -4, moodlet: 'rejected' }, me: 'offer', them: { ok: 'cheer', no: 'no' }, dist: 1.1, secs: 3 },
  official: { g: 'romance', label: '❤️ Make it official', stat: 'both', need: 60, base: .6, slope: .2, show: (r) => !r.family && r.dating && !r.partner,
    ok: { romance: 15, moodlet: 'kiss', partner: true }, no: { romance: -8, moodlet: 'rejected' }, me: 'offer', them: { ok: 'cheer', no: 'no' }, dist: 1, secs: 3 },
  movein: { g: 'romance', label: '🏠 Ask to move in', stat: 'both', need: 65, base: .6, slope: .2, show: (r) => !r.family && (r.partner || r.dating) && !r.livesWith,
    ok: { romance: 10, friend: 5, moodlet: 'movein', livesWith: true }, no: { romance: -6, moodlet: 'rejected' }, me: 'offer', them: { ok: 'cheer', no: 'no' }, dist: 1.1, secs: 3.2 },
  propose: { g: 'romance', label: '💍 Propose', stat: 'both', need: 75, base: .6, slope: .25, show: (r) => !r.family && r.partner && !r.engaged,
    ok: { romance: 20, friend: 5, moodlet: 'engaged', engaged: true }, no: { romance: -15, friend: -5, moodlet: 'heartbroken' }, me: 'kneel', them: { ok: 'cry', no: 'no' }, dist: 1.05, secs: 4.2 },

  insult: { g: 'mean', label: '🗯 Insult', stat: 'friend', need: 0, base: .55, slope: .05,
    ok: { friend: -10, romance: -5, moodlet: 'mean' }, no: { friend: -10, romance: -5, moodlet: 'mean' }, me: 'angry', them: { ok: 'cry', no: 'angry' }, dist: 1.2, secs: 3 },
  argue: { g: 'mean', label: '😠 Argue', stat: 'friend', need: 200, base: 1, slope: 0,
    ok: { friend: -12, social: 5, moodlet: 'argued', lastArgue: true }, no: { friend: -12, social: 5, moodlet: 'argued', lastArgue: true }, me: 'angry', them: { ok: 'angry', no: 'angry' }, dist: 1.3, secs: 3.4, sure: true },
  fight: { g: 'mean', label: '👊 Fight', stat: 'fight', need: 0, base: .5, slope: 0,
    ok: { friend: -25, romance: -10, fun: 5, moodlet: 'wonfight', lastArgue: true }, no: { friend: -25, romance: -10, energy: -10, hygiene: -10, moodlet: 'lostfight', lastArgue: true },
    me: 'punch', them: { ok: 'knockback', no: 'hook' }, meNo: 'hit', dist: .95, secs: 3, fight: true },

  job: { g: 'other', label: '💼 Ask for a job', stat: 'friend', need: 30, base: .5, slope: .15, show: (r, t) => !t.real,
    ok: { friend: 3, moodlet: 'hired', job: true }, no: { friend: -1, moodlet: 'rejected' }, me: 'talk', them: { ok: 'nod', no: 'no' }, dist: 1.3, secs: 3 },
  life: { g: 'other', label: '📖 Ask about their life', stat: 'friend', need: -20, base: .85, slope: .1, show: (r) => !r.crew,
    ok: { friend: 5, social: 15, moodlet: 'talked', knowsLife: true }, no: { friend: 0, social: 5 }, me: 'listen', them: { ok: 'talk', no: 'foldarms' }, dist: 1.3, secs: 3.6 },
  invite: { g: 'other', label: '🏡 Invite over', stat: 'friend', need: 25, base: .65, slope: .15,
    ok: { friend: 5, social: 10, moodlet: 'talked', invited: true }, no: { friend: -1 }, me: 'offer', them: { ok: 'nod', no: 'no' }, dist: 1.2, secs: 3 },
  numbers: { g: 'other', label: '📱 Exchange numbers', stat: 'mix', need: 5, base: .75, slope: .15, show: (r) => !r.hasNumber && !r.crew,
    ok: { friend: 3, social: 5, hasNumber: true }, no: { friend: -1, moodlet: 'rejected' }, me: 'phone', them: { ok: 'phone', no: 'no' }, dist: 1.2, secs: 3 },
  // the rest of job #441's list (kept when #441 and #446 were combined), each with its clips from anim.js
  wave: { g: 'friendly', label: '👋 Wave', stat: 'friend', need: -60, base: .95, slope: .05,
    ok: { friend: 1, social: 4 }, no: { friend: 0 }, me: 'wave', them: { ok: 'wave', no: 'no' }, dist: 1.8, secs: 2.4 },
  day: { g: 'friendly', label: '☀️ Ask about their day', stat: 'friend', need: -40, base: .85, slope: .1,
    ok: { friend: 4, social: 12, moodlet: 'talked' }, no: { friend: 0, social: 4 }, me: 'listen', them: { ok: 'talk', no: 'foldarms' }, dist: 1.3, secs: 3.4 },
  fistbump: { g: 'friendly', label: '👊 Fist bump', stat: 'friend', need: 0, base: .85, slope: .15,
    ok: { friend: 3, social: 6 }, no: { friend: -1 }, me: 'highfive', them: { ok: 'highfive', no: 'nod' }, dist: .9, secs: 2.4 },
  dance: { g: 'friendly', label: '💃 Dance together', stat: 'friend', need: 25, base: .65, slope: .15,
    ok: { friend: 6, social: 12, fun: 20, moodlet: 'laugh' }, no: { friend: -2 }, me: 'dance', them: { ok: 'dance', no: 'foldarms' }, dist: 1.2, secs: 4 },
  secret: { g: 'friendly', label: '🤫 Share a secret', stat: 'friend', need: 55, base: .7, slope: .15, show: (r) => r.friend >= 40,
    ok: { friend: 10, social: 15, moodlet: 'deep' }, no: { friend: -5 }, me: 'talk', them: { ok: 'surprise', no: 'foldarms' }, dist: 1, secs: 3.4 },
  looks: { g: 'romance', label: '😍 Compliment their looks', stat: 'mix', need: 10, base: .6, slope: .15, show: (r) => !r.family,
    ok: { romance: 6, friend: 2, social: 8, moodlet: 'flirt' }, no: { friend: -2 }, me: 'show', them: { ok: 'laugh', no: 'no' }, dist: 1.2, secs: 3 },
  cheek: { g: 'romance', label: '😘 Kiss on the cheek', stat: 'romance', need: 25, base: .65, slope: .2, show: (r) => !r.family,
    ok: { romance: 7, social: 10, moodlet: 'flirt' }, no: { romance: -3, moodlet: 'rejected' }, me: 'kiss', them: { ok: 'nod', no: 'no' }, dist: .55, secs: 2.8, close: true },
  slowdance: { g: 'romance', label: '🕺 Slow dance', stat: 'romance', need: 35, base: .65, slope: .2, show: (r) => !r.family,
    ok: { romance: 8, social: 12, fun: 10, moodlet: 'flirt' }, no: { romance: -3, moodlet: 'rejected' }, me: 'dance', them: { ok: 'dance', no: 'no' }, dist: .7, secs: 4, close: true },
  tease: { g: 'mean', label: '😜 Tease', stat: 'friend', need: 0, base: .7, slope: .05,
    ok: { friend: -4, fun: 8, moodlet: 'laugh' }, no: { friend: -1, moodlet: 'rejected' }, me: 'show', them: { ok: 'laugh', no: 'angry' }, dist: 1.2, secs: 2.8 },
  shove: { g: 'mean', label: '🫸 Shove', stat: 'friend', need: 0, base: .7, slope: .05, show: (r) => r.friend <= 10 || r.lastArgue,
    ok: { friend: -15, moodlet: 'argued', lastArgue: true }, no: { friend: -10, moodlet: 'argued', lastArgue: true }, me: 'jab', them: { ok: 'hit', no: 'angry' }, meNo: 'hit', dist: .9, secs: 2.6 },
  advice: { g: 'other', label: '💡 Ask for advice', stat: 'friend', need: 20, base: .8, slope: .1,
    ok: { friend: 4, social: 10, moodlet: 'talked' }, no: { friend: 0, social: 4 }, me: 'listen', them: { ok: 'talk', no: 'foldarms' }, dist: 1.3, secs: 3.4 },
};

const LINES = {
  wave: { ok: ['{n} waves back with a big smile.', '{n} throws up a hand. "Hey!"'], no: ['{n} gives a half-wave and looks away.'] },
  day: { ok: ['{n} tells you all about the day, start to finish.', '"Long day. Better now," {n} says.'], no: ['"Fine." {n} doesn\'t say more.'] },
  fistbump: { ok: ['Fist bump. {n} even does the explosion.', '{n} bumps it. Respect.'], no: ['{n} looks at your fist and nods instead.'] },
  dance: { ok: ['You and {n} dance it out, right here.', '{n} busts a move with you. People stare. Nobody cares.'], no: ['{n} laughs. "I don\'t dance."'] },
  secret: { ok: ['{n} leans in. "You can\'t tell anyone…" Now you share a secret.'], no: ['"Why are you telling me this?" {n} looks uncomfortable.'] },
  looks: { ok: ['{n} blushes. "Stop it… no, keep going."', '"You think so?" {n} can\'t stop smiling.'], no: ['{n} rolls their eyes. "Smooth."'] },
  cheek: { ok: ['A kiss on the cheek. {n} goes a little red.'], no: ['{n} turns away. "Let\'s not."'] },
  slowdance: { ok: ['You and {n} slow dance. No music, doesn\'t matter.'], no: ['"Not here," {n} says, stepping back.'] },
  tease: { ok: ['{n} gets flustered. "Shut up!"'], no: ['{n} laughs harder than you. Turned around on you.'] },
  shove: { ok: ['You shove {n}. They stumble back, furious.'], no: ['{n} doesn\'t budge and shoves you right back.'] },
  advice: { ok: ['{n} thinks it over and gives you straight advice.', '"Here\'s what I\'d do," {n} says, and it makes sense.'], no: ['{n} shrugs. "No idea, honestly."'] },
  chat: { ok: ['{n} catches you up on the day.', 'Easy conversation. {n} seems glad you stopped by.', '{n} laughs about something from earlier.'], no: ['{n} is distracted and the chat goes nowhere.'] },
  joke: { ok: ['{n} cracks up. Good one.', 'That landed. {n} is still laughing.'], no: ['{n} stares at you. Tough crowd.', 'Crickets. {n} gives a polite smile.'] },
  compliment: { ok: ['{n} lights up. "Thank you, that means a lot."', '"You noticed? Thanks."'], no: ['{n} side-eyes you. "Okay… what do you want?"'] },
  deep: { ok: ['You and {n} talk about what really matters. It goes long.', '{n} opens up about the plans and the pressure. You both feel closer.'], no: ['{n} isn\'t in the mood to go deep right now.'] },
  hug: { ok: ['A real hug. {n} holds on for a second.', '{n} hugs you back.'], no: ['{n} leans away. "Not right now."'] },
  highfive: { ok: ['Slap. Perfect high five with {n}.', '{n} goes up top. Nailed it.'], no: ['{n} leaves you hanging.'] },
  apologize: { ok: ['{n} accepts it. "We\'re good."'], no: ['"Sorry doesn\'t fix it." {n} is still upset.'] },
  flirt: { ok: ['{n} smiles and holds your eye a little longer.', '{n} flirts right back.'], no: ['{n} laughs it off. "Nice try."', '{n} isn\'t having it today.'] },
  kiss: { ok: ['{n} kisses you back.', 'A kiss. {n} smiles after.'], no: ['{n} pulls back. "Whoa. Too soon."'] },
  date: { ok: ['"I\'d love that." You and {n} have a date.'], no: ['"I don\'t think so." {n} isn\'t interested.'] },
  official: { ok: ['"Yes." It\'s official: you and {n}.'], no: ['"I\'m not there yet." {n} needs more time.'] },
  movein: { ok: ['"Let\'s do it." {n} is moving in with you.'], no: ['"That\'s a big step. Not yet." {n} wants to wait.'] },
  propose: { ok: ['{n} says YES. You\'re engaged.', 'Tears, then "Yes!" You and {n} are engaged.'], no: ['{n} can\'t say yes. It hurts.'] },
  insult: { ok: ['{n} looks hurt.', 'That stung. {n} goes quiet.'], no: ['{n} fires right back at you.'] },
  argue: { ok: ['You and {n} get into it. Voices are raised.'], no: ['You and {n} get into it. Voices are raised.'] },
  fight: { ok: ['You win the scuffle. {n} goes down, then storms off.'], no: ['{n} gets the better of you. That hurt.'] },
  job: { ok: ['"I could use someone like you." {n} offers you work.'], no: ['"Nothing open right now." {n} shakes their head.'] },
  life: { ok: ['{n} tells you about where they grew up and what they\'re chasing.', '{n} talks about work, family and what keeps them going.'], no: ['{n} keeps it short. "Not much to tell."'] },
  invite: { ok: ['"Sure, I\'ll come by." {n} will visit.'], no: ['"Maybe another time." {n} passes.'] },
  numbers: { ok: ['You and {n} swap numbers.'], no: ['{n} isn\'t giving out their number.'] },
};

// the value an action's acceptance reads
export function statOf(a, r, life) {
  if (a.stat === 'romance') return r.romance;
  if (a.stat === 'both') return Math.min(r.friend, r.romance);
  if (a.stat === 'mix') return (r.friend + r.romance) / 2;
  if (a.stat === 'fight') return 0;
  return r.friend;
}
// how likely it is to work, before luck (exported for the tests: acceptance must rise with the relationship)
export function chanceOf(key, r, life) {
  const a = SOCIAL[key]; if (!a) return 0; if (a.sure) return 1;
  let c = a.base + (statOf(a, r, life) - a.need) / 10 * (a.slope / 1);
  const mood = life && life.mood ? life.mood() : { score: 0, feel: 'fine' };
  c += mood.score > 0 ? .06 : mood.score < -3 ? -.1 : 0;
  if (a.g === 'romance') c += (mood.feel === 'flirty' ? .08 : 0) + (mood.feel === 'confident' ? .05 : 0);
  if (key === 'joke' && life && life.me && life.me.needs.fun > 60) c += .06;
  // reeking (life.js consequences): people back away, so anything friendly or romantic lands less often
  if (life && life.socialPenalty && !a.fight && a.g !== 'mean') c -= life.socialPenalty() * .5;
  if (a.fight) { const e = life && life.me ? life.me.needs.energy : 60; c = .35 + e / 250 + (mood.feel === 'angry' ? .08 : 0); }
  // the same thing over and over wears thin
  const recent = (r.recent || []).filter((k) => k === key).length; c = Math.min(c, .97) - recent * .12;
  return clamp(c, .03, .97);
}

const NO_REL = { friend: 0, romance: 0, family: false, last: 0, count: 0, notes: [] };
// looking at someone (their bars, the choices) never makes or changes an entry: only a real interaction does (doSocial)
const seeRel = (life, id) => (life.peekRel ? life.peekRel(id) : null) || NO_REL;
export function relBars(life, id, name) {
  const r = seeRel(life, id), f = r.friend, ro = r.romance;
  const bar = (v, c, lo = 0) => `<div class="rbar"><i style="width:${Math.abs(v - lo) / (100 - lo) * 100}%;background:${c};${v < 0 ? 'opacity:.85' : ''}"></i></div>`;
  const st = [r.engaged ? 'Engaged' : r.partner ? 'Together' : r.dating ? 'Dating' : '', r.livesWith ? 'Lives with you' : '', r.hasNumber ? '📱 Has your number' : ''].filter(Boolean).join(' · ');
  return `<div class="rel"><span>${life.relLabel(r)}${st ? ' · ' + st : ''}</span>` +
    `<div class="rrow"><b>Friend</b>${bar(Math.max(f, 0), '#7ee0a8')}${f < 0 ? `<em style="color:#ff6b6b">${f}</em>` : `<em>${f}</em>`}</div>` +
    (r.family ? '' : `<div class="rrow"><b>Romance</b>${bar(ro, '#ff7fb0')}<em>${ro}</em></div>`) + `</div>`;
}

// what's on offer for this person, by group (target = {id, name, real?})
export function socialGroups(life, target) {
  const r = seeRel(life, target.id);
  return GROUPS.map((g) => ({ ...g, items: Object.entries(SOCIAL).filter(([, a]) => a.g === g.k && (!a.show || a.show(r, target)))
    .map(([k, a]) => ({ key: k, label: a.label, chance: chanceOf(k, r, life) })) })).filter((g) => g.items.length);
}
// the old flat list (the dialogue's buttons), still used where a pie menu can't show
export function socialOptions(life, target) {
  const opts = socialGroups(life, target).flatMap((g) => g.items.map((i) => ({ label: i.label, social: i.key })));
  if (target.real) opts.push({ label: '🗣 Speak', real: true });
  opts.push({ label: 'Back', back: true });
  return opts;
}

// Runs one interaction: rolls it, applies it, and says what each of you plays. Returns
// {ok, line, me, them, dist, secs, key}. roll = a number 0..1 (tests pass one; the game uses Math.random()).
export function runSocial(life, target, key, roll = Math.random()) {
  const a = SOCIAL[key]; if (!a) return null;
  const r = life.rel(target.id);
  if (a.show && !a.show(r, target)) return { ok: false, key, line: `That isn't on with ${target.name} right now.`, me: 'listen', them: 'listen', dist: 1.3, secs: 1 };
  const ok = roll < chanceOf(key, r, life);
  const fx = ok ? a.ok : a.no;
  if (fx.friend) r.friend = clamp(r.friend + fx.friend, -100, 100);
  if (fx.romance) r.romance = clamp(r.romance + fx.romance, 0, 100);
  for (const f of ['lastArgue', 'dating', 'partner', 'livesWith', 'engaged', 'hasNumber', 'knowsLife', 'invited', 'job']) if (f in fx) r[f] = fx[f];
  // a breakup-grade blow ends what you had
  if (!ok && (key === 'propose') && r.romance < 40) { r.engaged = false; }
  if (r.romance < 25) { r.dating = false; r.partner = false; r.engaged = false; }
  r.recent = [...(r.recent || []), key].slice(-4); r.last = r.t = Date.now(); r.count = (r.count || 0) + 1; r.name = target.name;
  const needs = {}; for (const k of ['social', 'fun', 'energy', 'hygiene']) if (fx[k]) needs[k] = fx[k];
  life.fill(needs, fx.moodlet);
  life.save();
  const line = pick((LINES[key] || LINES.chat)[ok ? 'ok' : 'no']).replace(/\{n\}/g, target.name);
  const me = !ok && a.meNo ? a.meNo : a.me;
  return { ok, key, line, me, them: a.them[ok ? 'ok' : 'no'], dist: ok || !a.close ? a.dist : 1.1, secs: a.secs };
}
// the line only (the older callers)
export function doSocial(life, target, key) { const r = runSocial(life, target, key); return r ? r.line : ''; }
