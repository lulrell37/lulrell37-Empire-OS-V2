// The social menu (the Sims "pie menu"): tap anyone, pick how to interact. Outcomes move friendship / romance and your
// mood, and depend on how well you know them, your mood and a little luck. Personas also get "Speak", which opens their real
// chat (the same conversation as Telegram and the app) in a window beside them.
const pick = (a) => a[Math.floor(Math.random() * a.length)];
const LINES = {
  chat: { ok: ['{n} catches you up on the day.', 'Easy conversation. {n} seems glad you stopped by.', '{n} laughs about something from earlier.'], no: ['{n} is distracted and the chat goes nowhere.'] },
  joke: { ok: ['{n} cracks up. Good one.', 'That landed. {n} is still laughing.'], no: ['{n} stares at you. Tough crowd.', 'Crickets. {n} gives a polite smile.'] },
  compliment: { ok: ['{n} lights up. "Thank you, that means a lot."', '"You noticed? Thanks."'], no: ['{n} side-eyes you. "Okay… what do you want?"'] },
  deep: { ok: ['You and {n} talk about what really matters. It goes long.', '{n} opens up about the plans and the pressure. You both feel closer.'], no: ['{n} isn\'t in the mood to go deep right now.'] },
  hug: { ok: ['A real hug. {n} holds on for a second.', '{n} hugs you back.'], no: ['{n} leans away. "Not right now."'] },
  flirt: { ok: ['{n} smiles and holds your eye a little longer.', '{n} flirts right back.'], no: ['{n} laughs it off. "Nice try."', '{n} isn\'t having it today.'] },
  kiss: { ok: ['{n} kisses you back.', 'A kiss. {n} smiles after.'], no: ['{n} turns their cheek. Awkward.'] },
  partner: { ok: ['"Yes." It\'s official: you and {n}.'], no: ['"I\'m not there yet." {n} needs more time.'] },
  apologize: { ok: ['{n} accepts it. "We\'re good."'], no: ['"Sorry doesn\'t fix it." {n} is still upset.'] },
  argue: { ok: ['You and {n} get into it. Voices are raised.'], no: ['You and {n} get into it. Voices are raised.'] },
};
// [key, label, requirement(rel, life) -> bool, base chance, effects on success, effects on failure]
const ACTS = [
  ['chat', '💬 Chat', () => true, .9, { friend: 3, social: 15, moodlet: 'talked' }, { friend: 0, social: 5 }],
  ['joke', '😂 Tell a joke', () => true, .65, { friend: 6, social: 10, fun: 10, moodlet: 'laugh' }, { friend: -3, social: 3 }],
  ['compliment', '🌟 Compliment', () => true, .8, { friend: 5, social: 10, moodlet: 'compliment' }, { friend: -2 }],
  ['deep', '🧠 Deep talk', (r) => r.friend >= 30, .75, { friend: 9, social: 25, moodlet: 'deep' }, { friend: -2, social: 5 }],
  ['hug', '🤗 Hug', (r) => r.friend >= 40 || r.family, .8, { friend: 6, social: 15, moodlet: 'hugged' }, { friend: -4, moodlet: 'rejected' }],
  ['flirt', '😏 Flirt', (r) => !r.family && r.friend >= 15, .55, { romance: 9, friend: 2, social: 12, moodlet: 'flirt' }, { friend: -3, moodlet: 'rejected' }],
  ['kiss', '💋 Kiss', (r) => !r.family && r.romance >= 45, .6, { romance: 10, social: 15, moodlet: 'kiss' }, { romance: -5, friend: -3, moodlet: 'rejected' }],
  ['partner', '💍 Make it official', (r) => !r.family && r.romance >= 70 && r.friend >= 50, .6, { romance: 15, moodlet: 'kiss' }, { romance: -8, moodlet: 'rejected' }],
  ['apologize', '🙏 Apologize', (r) => r.friend < 0 || r.lastArgue, .6, { friend: 10, lastArgue: false }, { friend: 0 }],
  ['argue', '😠 Argue', () => true, 1, { friend: -12, social: 5, moodlet: 'argued', lastArgue: true }, {}],
];
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

const NO_REL = { friend: 0, romance: 0, family: false, last: 0, count: 0, notes: [] };
// looking at someone (their bars, the choices) never makes or changes an entry: only a real interaction does (doSocial)
const seeRel = (life, id) => (life.peekRel ? life.peekRel(id) : null) || NO_REL;
export function relBars(life, id, name) {
  const r = seeRel(life, id), f = r.friend, ro = r.romance;
  const bar = (v, c, lo = 0) => `<div class="rbar"><i style="width:${Math.abs(v - lo) / (100 - lo) * 100}%;background:${c};${v < 0 ? 'opacity:.85' : ''}"></i></div>`;
  return `<div class="rel"><span>${life.relLabel(r)}</span>` +
    `<div class="rrow"><b>Friend</b>${bar(Math.max(f, 0), '#7ee0a8')}${f < 0 ? `<em style="color:#ff6b6b">${f}</em>` : `<em>${f}</em>`}</div>` +
    (r.family ? '' : `<div class="rrow"><b>Romance</b>${bar(ro, '#ff7fb0')}<em>${ro}</em></div>`) + `</div>`;
}

export function socialOptions(life, target) {
  const r = seeRel(life, target.id);
  const opts = ACTS.filter((a) => a[2](r, life)).map((a) => ({ label: a[1], social: a[0] }));
  if (target.real) opts.push({ label: '🗣 Speak', real: true });   // their real chat, voice and all (the app's chat window)
  opts.push({ label: 'Back', back: true });
  return opts;
}

// Runs one interaction; returns the line to show.
export function doSocial(life, target, key) {
  const a = ACTS.find((x) => x[0] === key); if (!a) return '';
  const r = life.rel(target.id), mood = life.mood();
  let chance = a[3] + r.friend / 400 + (mood.score > 0 ? .08 : mood.score < -3 ? -.12 : 0);
  if (key === 'flirt' || key === 'kiss' || key === 'partner') chance += r.romance / 300 + (mood.feel === 'flirty' ? .1 : 0) + (mood.feel === 'confident' ? .06 : 0);
  if (key === 'joke' && life.me.needs.fun > 60) chance += .08;
  // the same thing over and over wears thin
  const recent = (r.recent || []).filter((k) => k === key).length; chance -= recent * .12;
  const ok = Math.random() < clamp(chance, .05, .97);
  const fx = ok ? a[4] : a[5];
  if (fx.friend) r.friend = clamp(r.friend + fx.friend, -100, 100);
  if (fx.romance) r.romance = clamp(r.romance + fx.romance, 0, 100);
  if ('lastArgue' in fx) r.lastArgue = fx.lastArgue;
  r.recent = [...(r.recent || []), key].slice(-4); r.last = r.t = Date.now(); r.count = (r.count || 0) + 1; r.name = target.name;
  life.fill({ social: fx.social || 0, fun: fx.fun || 0 }, fx.moodlet);
  life.save();
  return pick((LINES[key] || LINES.chat)[ok ? 'ok' : 'no']).replace(/\{n\}/g, target.name);
}
