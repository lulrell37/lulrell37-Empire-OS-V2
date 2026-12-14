// The social menu (the Sims "pie menu"): tap anyone, pick how to interact. Outcomes move friendship / romance and your
// mood, and depend on how well you know them, your mood and a little luck. Personas also get "Speak", which opens their real
// chat (the same conversation as Telegram and the app) in a window beside them.
const pick = (a) => a[Math.floor(Math.random() * a.length)];
const LINES = {
  wave: { ok: ['{n} waves back with a big smile.', '{n} throws up a hand. "Hey!"'], no: ['{n} gives a half-wave and looks away.'] },
  chat: { ok: ['{n} catches you up on the day.', 'Easy conversation. {n} seems glad you stopped by.', '{n} laughs about something from earlier.'], no: ['{n} is distracted and the chat goes nowhere.'] },
  joke: { ok: ['{n} cracks up. Good one.', 'That landed. {n} is still laughing.'], no: ['{n} stares at you. Tough crowd.', 'Crickets. {n} gives a polite smile.'] },
  compliment: { ok: ['{n} lights up. "Thank you, that means a lot."', '"You noticed? Thanks."'], no: ['{n} side-eyes you. "Okay… what do you want?"'] },
  day: { ok: ['{n} tells you all about the day, start to finish.', '"Long day. Better now," {n} says.'], no: ['"Fine." {n} doesn\'t say more.'] },
  deep: { ok: ['You and {n} talk about what really matters. It goes long.', '{n} opens up about the plans and the pressure. You both feel closer.'], no: ['{n} isn\'t in the mood to go deep right now.'] },
  advice: { ok: ['{n} thinks it over and gives you straight advice.', '"Here\'s what I\'d do," {n} says, and it makes sense.'], no: ['{n} shrugs. "No idea, honestly."'] },
  secret: { ok: ['{n} leans in. "You can\'t tell anyone…" Now you share a secret.'], no: ['"Why are you telling me this?" {n} looks uncomfortable.'] },
  highfive: { ok: ['Slap. Clean high five with {n}.', '{n} leaves you hanging for a second… then smacks it. Nice.'], no: ['{n} leaves you hanging.'] },
  fistbump: { ok: ['Fist bump. {n} even does the explosion.', '{n} bumps it. Respect.'], no: ['{n} looks at your fist and nods instead.'] },
  hug: { ok: ['A real hug. {n} holds on for a second.', '{n} hugs you back.'], no: ['{n} leans away. "Not right now."'] },
  dance: { ok: ['You and {n} dance it out, right here.', '{n} busts a move with you. People stare. Nobody cares.'], no: ['{n} laughs. "I don\'t dance."'] },
  flirt: { ok: ['{n} smiles and holds your eye a little longer.', '{n} flirts right back.'], no: ['{n} laughs it off. "Nice try."', '{n} isn\'t having it today.'] },
  looks: { ok: ['{n} blushes. "Stop it… no, keep going."', '"You think so?" {n} can\'t stop smiling.'], no: ['{n} rolls their eyes. "Smooth."'] },
  cheek: { ok: ['A kiss on the cheek. {n} goes a little red.'], no: ['{n} turns away. "Let\'s not."'] },
  kiss: { ok: ['{n} kisses you back.', 'A kiss. {n} smiles after.'], no: ['{n} turns their cheek. Awkward.'] },
  slowdance: { ok: ['You and {n} slow dance. No music, doesn\'t matter.'], no: ['"Not here," {n} says, stepping back.'] },
  date: { ok: ['"A date? Yes." {n} is already picking the place.'], no: ['"I\'m busy… maybe another time," {n} says.'] },
  partner: { ok: ['"Yes." It\'s official: you and {n}.'], no: ['"I\'m not there yet." {n} needs more time.'] },
  propose: { ok: ['On one knee. {n} covers their mouth… "YES!" You\'re engaged.'], no: ['{n} goes quiet. "I… can\'t. Not yet." That hurt.'] },
  tease: { ok: ['{n} gets flustered. "Shut up!"'], no: ['{n} laughs harder than you. Turned around on you.'] },
  insult: { ok: ['That stung. {n} looks hurt.'], no: ['{n} shrugs it off. "That all you got?"'] },
  argue: { ok: ['You and {n} get into it. Voices are raised.'], no: ['You and {n} get into it. Voices are raised.'] },
  shove: { ok: ['You shove {n}. They stumble back, furious.'], no: ['{n} doesn\'t budge and shoves you right back.'] },
  fight: { ok: ['You and {n} throw hands. You come out on top.'], no: ['You and {n} throw hands. {n} gets the better of you.'] },
  apologize: { ok: ['{n} accepts it. "We\'re good."'], no: ['"Sorry doesn\'t fix it." {n} is still upset.'] },
};
// The Sims-style groups the people pie menu shows (tap a group, then the action)
export const GROUPS = [['friendly', '😊 Friendly'], ['romance', '💗 Romance'], ['mean', '😠 Mean'], ['other', '✨ Other']];
const notFam = (r) => !r.family;
// [key, label, requirement(rel, life) -> bool, base chance, effects on success, effects on failure, group]
const ACTS = [
  ['wave', '👋 Wave', () => true, .95, { friend: 1, social: 4 }, { friend: 0 }, 'friendly'],
  ['chat', '💬 Chat', () => true, .9, { friend: 3, social: 15, moodlet: 'talked' }, { friend: 0, social: 5 }, 'friendly'],
  ['joke', '😂 Tell a joke', () => true, .65, { friend: 6, social: 10, fun: 10, moodlet: 'laugh' }, { friend: -3, social: 3 }, 'friendly'],
  ['compliment', '🌟 Compliment', () => true, .8, { friend: 5, social: 10, moodlet: 'compliment' }, { friend: -2 }, 'friendly'],
  ['day', '☀️ Ask about their day', () => true, .85, { friend: 4, social: 12, moodlet: 'talked' }, { friend: 0, social: 4 }, 'friendly'],
  ['highfive', '✋ High five', (r) => r.friend >= 10 || r.family, .8, { friend: 4, social: 8, fun: 6 }, { friend: -2, moodlet: 'rejected' }, 'friendly'],
  ['fistbump', '👊 Fist bump', (r) => r.friend >= 5 || r.family, .85, { friend: 3, social: 6 }, { friend: -1 }, 'friendly'],
  ['hug', '🤗 Hug', (r) => r.friend >= 40 || r.family, .8, { friend: 6, social: 15, moodlet: 'hugged' }, { friend: -4, moodlet: 'rejected' }, 'friendly'],
  ['dance', '💃 Dance together', (r) => r.friend >= 25 || r.family, .65, { friend: 6, social: 12, fun: 20, moodlet: 'danced' }, { friend: -2 }, 'friendly'],
  ['deep', '🧠 Deep talk', (r) => r.friend >= 30, .75, { friend: 9, social: 25, moodlet: 'deep' }, { friend: -2, social: 5 }, 'friendly'],
  ['secret', '🤫 Share a secret', (r) => r.friend >= 55, .7, { friend: 10, social: 15, moodlet: 'deep' }, { friend: -5 }, 'friendly'],
  ['flirt', '😏 Flirt', (r) => notFam(r) && r.friend >= 15, .55, { romance: 9, friend: 2, social: 12, moodlet: 'flirt' }, { friend: -3, moodlet: 'rejected' }, 'romance'],
  ['looks', '😍 Compliment their looks', (r) => notFam(r) && r.friend >= 10, .6, { romance: 6, friend: 2, social: 8, moodlet: 'flirt' }, { friend: -2 }, 'romance'],
  ['cheek', '😘 Kiss on the cheek', (r) => notFam(r) && r.romance >= 25, .65, { romance: 7, social: 10, moodlet: 'flirt' }, { romance: -3, moodlet: 'rejected' }, 'romance'],
  ['kiss', '💋 Kiss', (r) => notFam(r) && r.romance >= 45, .6, { romance: 10, social: 15, moodlet: 'kiss' }, { romance: -5, friend: -3, moodlet: 'rejected' }, 'romance'],
  ['slowdance', '🕺 Slow dance', (r) => notFam(r) && r.romance >= 35, .65, { romance: 8, social: 12, fun: 10, moodlet: 'flirt' }, { romance: -3, moodlet: 'rejected' }, 'romance'],
  ['date', '🍷 Ask on a date', (r) => notFam(r) && r.romance >= 30 && r.friend >= 30, .6, { romance: 10, friend: 4, social: 20, fun: 15, moodlet: 'date' }, { romance: -4, moodlet: 'rejected' }, 'romance'],
  ['partner', '💞 Make it official', (r) => notFam(r) && !r.partner && r.romance >= 70 && r.friend >= 50, .6, { romance: 15, partner: true, moodlet: 'kiss' }, { romance: -8, moodlet: 'rejected' }, 'romance'],
  ['propose', '💍 Propose', (r) => notFam(r) && r.partner && !r.engaged && r.romance >= 85, .6, { romance: 10, engaged: true, moodlet: 'engaged' }, { romance: -12, friend: -5, moodlet: 'rejected' }, 'romance'],
  ['tease', '😜 Tease', () => true, .7, { friend: -4, fun: 8 }, { friend: -1, moodlet: 'rejected' }, 'mean'],
  ['insult', '🗯 Insult', () => true, .75, { friend: -10, moodlet: 'argued', lastArgue: true }, { friend: -4 }, 'mean'],
  ['argue', '😠 Argue', () => true, 1, { friend: -12, social: 5, moodlet: 'argued', lastArgue: true }, {}, 'mean'],
  ['shove', '🫸 Shove', (r) => r.friend <= 10 || r.lastArgue, .7, { friend: -15, moodlet: 'argued', lastArgue: true }, { friend: -10, moodlet: 'fought', lastArgue: true }, 'mean'],
  ['fight', '🥊 Fight', (r) => r.friend <= -20 || r.lastArgue, .5, { friend: -20, fun: 5, moodlet: 'fought', lastArgue: true }, { friend: -20, moodlet: 'fought', lastArgue: true }, 'mean'],
  ['advice', '💡 Ask for advice', (r) => r.friend >= 20 || r.family, .8, { friend: 4, social: 10, moodlet: 'talked' }, { friend: 0, social: 4 }, 'other'],
  ['apologize', '🙏 Apologize', (r) => r.friend < 0 || r.lastArgue, .6, { friend: 10, lastArgue: false }, { friend: 0 }, 'other'],
];
const ROMANCE = new Set(['flirt', 'looks', 'cheek', 'kiss', 'slowdance', 'date', 'partner', 'propose']);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

export function relBars(life, id, name) {
  const r = life.rel(id), f = r.friend, ro = r.romance;
  const bar = (v, c, lo = 0) => `<div class="rbar"><i style="width:${Math.abs(v - lo) / (100 - lo) * 100}%;background:${c};${v < 0 ? 'opacity:.85' : ''}"></i></div>`;
  return `<div class="rel"><span>${life.relLabel(r)}</span>` +
    `<div class="rrow"><b>Friend</b>${bar(Math.max(f, 0), '#7ee0a8')}${f < 0 ? `<em style="color:#ff6b6b">${f}</em>` : `<em>${f}</em>`}</div>` +
    (r.family ? '' : `<div class="rrow"><b>Romance</b>${bar(ro, '#ff7fb0')}<em>${ro}</em></div>`) + `</div>`;
}

export function socialOptions(life, target) {
  const r = life.rel(target.id);
  const opts = ACTS.filter((a) => a[2](r, life)).map((a) => ({ label: a[1], social: a[0], group: a[6] }));
  if (target.real) opts.push({ label: '🗣 Speak', real: true });   // their real chat, voice and all (the app's chat window)
  opts.push({ label: 'Back', back: true });
  return opts;
}
// The pie menu's rings: each group with the actions open to this person right now (an empty group isn't shown).
export function socialGroups(life, target) {
  const r = life.rel(target.id);
  return GROUPS.map(([key, label]) => ({ key, label, acts: ACTS.filter((a) => a[6] === key && a[2](r, life)).map((a) => ({ label: a[1], social: a[0] })) })).filter((g) => g.acts.length);
}
export const SOCIAL_KEYS = ACTS.map((a) => a[0]);

// Runs one interaction; returns { line, ok, key } (doSocial returns just the line, as before).
export function runSocial(life, target, key) {
  const a = ACTS.find((x) => x[0] === key); if (!a) return null;
  const r = life.rel(target.id), mood = life.mood();
  if (!a[2](r, life)) return { key, ok: false, line: `That isn't open with ${target.name} right now.`, locked: true };
  let chance = a[3] + r.friend / 400 + (mood.score > 0 ? .08 : mood.score < -3 ? -.12 : 0);
  if (ROMANCE.has(key)) chance += r.romance / 300 + (mood.feel === 'flirty' ? .1 : 0) + (mood.feel === 'confident' ? .06 : 0);
  if (key === 'joke' && life.me.needs.fun > 60) chance += .08;
  // the same thing over and over wears thin
  const recent = (r.recent || []).filter((k) => k === key).length; chance -= recent * .12;
  const ok = Math.random() < clamp(chance, .05, .97);
  const fx = ok ? a[4] : a[5];
  if (fx.friend) r.friend = clamp(r.friend + fx.friend, -100, 100);
  if (fx.romance) r.romance = clamp(r.romance + fx.romance, 0, 100);
  if ('lastArgue' in fx) r.lastArgue = fx.lastArgue;
  if (fx.partner) r.partner = true;
  if (fx.engaged) r.engaged = true;
  r.recent = [...(r.recent || []), key].slice(-4); r.last = Date.now(); r.count = (r.count || 0) + 1; r.name = target.name;
  life.fill({ social: fx.social || 0, fun: fx.fun || 0 }, fx.moodlet);
  life.save();
  return { key, ok, line: pick((LINES[key] || LINES.chat)[ok ? 'ok' : 'no']).replace(/\{n\}/g, target.name) };
}
export function doSocial(life, target, key) { const r = runSocial(life, target, key); return r ? r.line : ''; }
