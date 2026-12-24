// node test-social-unit.mjs : the rules behind the pie menus and the social acts, no browser (owner, 2026-12-13).
import fs from 'fs';
import {SOCIAL, GROUPS, chanceOf, runSocial, socialGroups, socialOptions, doSocial} from './src/social.js';
import {USES, ACTIONS, actionsFor} from './src/amenities.js';
import {ACTS, ACT_CLIPS, UPPER} from './src/anim.js';
import {PICK, readGlb} from './pack-social-anims.mjs';
let fails = 0; const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) fails++; };

// a tiny Life stand-in with the same shape social.js uses
function life0(mood = { score: 0, feel: 'fine' }) { const rel = {}; return { me: { needs: { fun: 50, energy: 60, social: 50, hygiene: 60 } }, mood: () => mood,
  rel: (id) => rel[id] || (rel[id] = { friend: 0, romance: 0, family: false }), peekRel: (id) => rel[id] || null, relLabel: () => 'x', fill() {}, save() {}, _rel: rel }; }

// ---- 1 the people menu: his four groups, each with what he listed
const want = { friendly: ['chat', 'joke', 'compliment', 'hug', 'highfive'], romance: ['flirt', 'kiss', 'date', 'movein', 'propose'], mean: ['insult', 'argue', 'fight'], other: ['job', 'life', 'invite', 'numbers'] };
ok(GROUPS.map((g) => g.k).join() === 'friendly,romance,mean,other', 'four groups: Friendly, Romance, Mean, Other');
for (const [g, keys] of Object.entries(want)) for (const k of keys) ok(SOCIAL[k] && SOCIAL[k].g === g, `${g} has ${k}`);
{ const L = life0(); const r = L.rel('x'); Object.assign(r, { friend: 80, romance: 85, dating: true, partner: true });
  const gs = socialGroups(L, { id: 'x', name: 'X' }); const all = gs.flatMap((g) => g.items.map((i) => i.key));
  ok(['chat', 'joke', 'compliment', 'hug', 'highfive', 'flirt', 'kiss', 'movein', 'propose', 'insult', 'argue', 'fight', 'job', 'life', 'invite', 'numbers'].every((k) => all.includes(k)), 'a close partner sees every action he listed'); }
{ const L = life0(); L.rel('fam').family = true; const all = socialGroups(L, { id: 'fam', name: 'F' }).flatMap((g) => g.items.map((i) => i.key));
  ok(!all.some((k) => SOCIAL[k].g === 'romance'), 'family is never offered romance'); }
{ const L = life0(); const all = socialGroups(L, { id: 's', name: 'S' }).flatMap((g) => g.items.map((i) => i.key));
  ok(!all.includes('propose') && !all.includes('movein'), 'a stranger: no proposing or moving in before you are together');
  ok(all.includes('kiss') && all.includes('date'), 'a stranger: kiss and date are offered (and will almost surely be refused)'); }
{ const L = life0(); const all = socialGroups(L, { id: 'p', name: 'P', real: true }).flatMap((g) => g.items.map((i) => i.key));
  ok(!all.includes('job'), 'personas (his team) are not asked for a job'); ok(socialOptions(L, { id: 'p', name: 'P', real: true }).some((o) => o.real), 'personas keep Speak'); }

// ---- 2 acceptance depends on the relationship
for (const k of ['hug', 'kiss', 'date', 'flirt', 'propose', 'movein', 'invite', 'job']) {
  const lo = { friend: 0, romance: 0, recent: [] }, hi = { friend: 90, romance: 90, recent: [], dating: true, partner: true };
  ok(chanceOf(k, hi, life0()) > chanceOf(k, lo, life0()) + .3, `${k}: much likelier with a close relationship (${chanceOf(k, lo, life0()).toFixed(2)} → ${chanceOf(k, hi, life0()).toFixed(2)})`); }
ok(chanceOf('kiss', { friend: 0, romance: 0 }, life0()) < .1, 'kissing a stranger almost never works');
ok(chanceOf('propose', { friend: 40, romance: 50, partner: true }, life0()) < .2, 'proposing too early is a long shot');
ok(chanceOf('chat', { friend: 0, romance: 0 }, life0()) > .8, 'a chat with anyone usually goes fine');
{ const r = { friend: 60, romance: 0, recent: ['joke', 'joke', 'joke'] }; ok(chanceOf('joke', r, life0()) < chanceOf('joke', { friend: 60, romance: 0 }, life0()), 'the same thing over and over wears thin'); }
for (const k of Object.keys(SOCIAL)) for (const v of [-100, 0, 100]) { const c = chanceOf(k, { friend: v, romance: Math.max(0, v), partner: true, dating: true }, life0()); ok(c >= 0 && c <= 1, `${k} chance stays 0..1 at ${v}`); }

// ---- 3 the meters move sensibly
const run = (k, r0, roll, tgt = {}) => { const L = life0(); Object.assign(L.rel('t'), r0); const res = runSocial(L, { id: 't', name: 'Tia', ...tgt }, k, roll); return { res, r: L.rel('t') }; };
{ const { res, r } = run('hug', { friend: 60 }, 0); ok(res.ok && r.friend > 60 && res.me === 'hug' && res.them === 'hug', 'an accepted hug: friendship up, both hug'); }
{ const { res, r } = run('hug', { friend: 0 }, .99); ok(!res.ok && r.friend < 0 && res.them === 'no', 'a refused hug: friendship down, they wave it off'); }
{ const { res, r } = run('kiss', { friend: 50, romance: 70 }, 0); ok(res.ok && r.romance > 70 && res.dist < .7, 'an accepted kiss: romance up, standing close'); }
{ const { res, r } = run('kiss', { friend: 10, romance: 0 }, .99); ok(!res.ok && r.friend < 10 && res.dist > .9, 'a refused kiss: friendship down, they step back'); }
{ const { r } = run('date', { friend: 40, romance: 45 }, 0); ok(r.dating === true, 'a yes to a date: you are dating'); }
{ const { r } = run('propose', { friend: 80, romance: 90, partner: true, dating: true }, 0); ok(r.engaged === true, 'a yes to a proposal: engaged'); }
{ const { r } = run('propose', { friend: 40, romance: 30, partner: true, dating: true }, .99); ok(!r.engaged && r.romance < 30, 'a no to a proposal: romance drops'); }
{ const { r } = run('movein', { friend: 80, romance: 80, partner: true, dating: true }, 0); ok(r.livesWith === true, 'a yes to moving in: lives with you'); }
{ const { res, r } = run('insult', { friend: 30, romance: 20 }, 0); ok(r.friend < 30 && r.romance < 20 && res.me === 'angry', 'an insult hurts friendship and romance'); }
{ const { res, r } = run('argue', { friend: 30 }, .99); ok(r.friend === 18 && r.lastArgue === true && res.them === 'angry', 'an argument: -12 friendship, both angry'); }
{ const a = run('fight', { friend: 0 }, 0), b = run('fight', { friend: 0 }, .999);
  ok(a.res.me === 'punch' && a.res.them === 'knockback', 'a won fight: he punches, they go down'); ok(b.res.me === 'hit' && b.res.them === 'hook', 'a lost fight: they swing, he takes it');
  ok(a.r.friend <= -25 && b.r.friend <= -25, 'a fight costs a lot of friendship either way'); }
{ const { r } = run('numbers', { friend: 20 }, 0); ok(r.hasNumber === true, 'swapping numbers is remembered');
  const L = life0(); L.rel('t').hasNumber = true; ok(!socialGroups(L, { id: 't', name: 'T' }).flatMap((g) => g.items).some((i) => i.key === 'numbers'), 'and not offered again'); }
{ const { r } = run('flirt', { friend: 10, romance: 99 }, 0); ok(r.romance === 100, 'romance never passes 100'); }
{ const { r } = run('insult', { friend: -98, romance: 0 }, 0); ok(r.friend === -100 && r.romance === 0, 'friendship never under -100, romance never under 0'); }
{ const { r } = run('insult', { friend: 30, romance: 24, dating: true, partner: true }, 0); ok(!r.dating && !r.partner, 'romance that falls apart ends dating'); }
{ const { res } = run('propose', { friend: 0, romance: 0 }, 0); ok(!res.ok && /isn't on/.test(res.line), 'an action not offered right now does nothing (proposing to a stranger)'); }
ok(typeof doSocial(life0(), { id: 'q', name: 'Q' }, 'chat') === 'string', 'doSocial still returns the line (older callers)');
ok(/Tia/.test(run('chat', {}, 0).res.line), 'the line names them');

// ---- 4 every social act exists, and every clip an act needs is in the packed library or officeWorker.glb
for (const a of Object.values(SOCIAL)) for (const k of [a.me, a.meNo, a.them.ok, a.them.no].filter(Boolean)) ok(!!ACTS[k], `act ${k} is defined`);
for (const u of Object.values(USES)) if (u.play && u.play.act) { ok(!!ACTS[u.play.act], `object act ${u.play.act} is defined`); if (u.play.then) ok(!!ACTS[u.play.then], `object act ${u.play.then} is defined`); }
const names = (f) => readGlb(fs.readFileSync(f)).json.animations.map((x) => x.name.replace('Armature|', ''));
const have = new Set([...names('../../assets/models/officeWorker.glb'), ...names('../../assets/models/socialAnims.glb')]);
for (const c of ACT_CLIPS) ok(have.has(c), `clip ${c} is in the animation files`);
ok(PICK.every(([, n]) => names('../../assets/models/socialAnims.glb').includes(n)), 'socialAnims.glb holds every clip the packer lists');
{ const g = readGlb(fs.readFileSync('../../assets/models/socialAnims.glb')).json; ok(!g.meshes, 'socialAnims.glb is animation only (no mesh)');
  ok(g.nodes.length === 65 && g.nodes.some((n) => n.name === 'pelvis') && g.nodes.some((n) => n.name === 'hand_l'), 'it carries the 65-bone skeleton the bodies share');
  const ch = g.animations.flatMap((a) => a.channels.map((c) => g.nodes[c.target.node].name)); ok(!ch.includes('root'), 'no root-bone tracks (the body stays where the game puts it)'); }
ok(UPPER.test('upperarm_l') && UPPER.test('Head') && !UPPER.test('thigh_l') && !UPPER.test('pelvis'), 'the hug lays only the upper body over the standing legs');

// ---- 5 objects: one action = no menu, several = the pie menu
for (const k of ['toilet', 'shower', 'restroom', 'food', 'coffee']) ok(actionsFor(k).length === 1, `${k}: one action, used straight away`);
for (const k of ['bed', 'pc', 'fridge', 'stove', 'nap', 'tv', 'sink']) ok(actionsFor(k).length >= 2, `${k}: a pie menu of ${actionsFor(k).length}`);
ok(actionsFor('bed').join() === 'sleep,bednap,bedrelax', 'bed: sleep, nap, relax');
ok(actionsFor('fridge').includes('snack') && actionsFor('stove').includes('stove') && actionsFor('stove').includes('cooksnack'), 'fridge and stove: eat, cook, snack');
ok(actionsFor('sink').includes('mirror'), 'the sink offers its mirror');
// a class (venue) and a birthday cake have no needs of their own: main.js runs the class, the slice he eats is what feeds him
for (const [k, list] of Object.entries(ACTIONS)) for (const u of list) { const x = USES[u]; ok(x && x.menu && (x.fx && Object.keys(x.fx).length || x.venue || x.cake), `${k} → ${u} changes his needs`); }
ok(actionsFor('nothing').length === 0, 'an unknown thing offers nothing (no empty menu)');
console.log(fails ? `\n${fails} FAILED` : '\nall passed'); process.exit(fails ? 1 : 0);
