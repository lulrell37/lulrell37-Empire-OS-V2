// The Life panel (owner, 2026-12-13: "there's no objective to the game... it needs to be just more to do"): the family tree,
// goals, the job, the street, Batman and the lab, houses and the car, and the aging switch. Rules are in sim.js; this file
// only draws and calls them. Every name on screen is escaped (babies are named by him, people come from the server).
import {BREEDS,FEES} from './pets.js';import {PARTY,MEDAL} from './occasions.js';import {BIZ,FAME} from './standing.js';
import { MAJORS } from './degrees.js';
import {PRODUCTS, SMOKES} from './gangs.js';
import {START_MONEY, STAGES, CAREERS, PROPERTY, CARS, ASPIRATIONS, STREET, hr, isAdult, LOANS} from './sim.js';
import {moreView,moreAct} from './moreUI.js';import {calendarOn} from './seasons.js';import {CROPS, PLOTS} from './homeDays.js';

const esc = (v) => String(v == null ? '' : v).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const usd = (n) => '$' + Math.round(Number(n) || 0).toLocaleString('en-US');
// Persona genders, copied from src/personas/personas.js PERSONA_GENDER (test-city-life-sim.js fails if they drift)
export const PERSONA_GENDER = {ara:'f',jarvis:'m',selene:'f',atlas:'f',stephanie:'f',haven:'f',aisha:'f',talon:'m',woke:'m',wire:'f',scout:'f',andrew:'m',scribe:'m',hook:'m',rogue:'f',nova:'m',muse1:'f',muse2:'f',muse3:'f',sage:'f',pulse:'m',abraham:'m',batman:'m',doom:'m',pen:'m',forge:'m',herald:'m'};
const STAGE_ICON = { baby: '👶', toddler: '🧒', child: '🧒', teen: '🧑', youngadult: '🧑', adult: '🧑', elder: '🧓' };

const STYLE = `
#simP{position:fixed;left:50%;top:max(56px,env(safe-area-inset-top));transform:translateX(-50%);width:min(760px,calc(100vw - 14px));bottom:max(8px,env(safe-area-inset-bottom));z-index:27;display:none;flex-direction:column;
 background:rgba(8,12,20,.97);border:1px solid rgba(143,180,216,.45);border-radius:16px;color:#e8f1ff;font-size:13px;box-shadow:0 10px 40px rgba(0,0,0,.55)}
#simP .tabs{display:flex;gap:4px;padding:8px;overflow-x:auto;border-bottom:1px solid #1f2b3c;flex:none}#simP .tabs button{background:#141f2e;color:#cfe0f5;border:0;border-radius:10px;padding:7px 10px;font-size:12px;white-space:nowrap}
#simP .tabs button.on{background:#2b5d9b;color:#fff}#simP .tabs .x{margin-left:auto;background:#3a1f24}
#simP .bd{flex:1;overflow:auto;padding:10px 12px;-webkit-user-select:text;user-select:text}#simP h3{margin:4px 0 8px;font-size:15px;color:#ffd24a}#simP h4{margin:12px 0 4px;font-size:13px;color:#9fc3e6}
#simP .row{display:flex;justify-content:space-between;gap:8px;align-items:center;padding:6px 0;border-bottom:1px solid rgba(143,180,216,.12)}
#simP button.a{background:#1d3553;color:#fff;border:0;border-radius:9px;padding:7px 10px;font-size:12px;margin:2px}#simP button.a:disabled{opacity:.45}
#simP .meter{height:8px;background:#16202e;border-radius:4px;overflow:hidden;flex:1;min-width:80px}#simP .meter i{display:block;height:100%}
#simP .note{color:#8aa4c0;font-size:12px;margin:6px 0}#simP .ok{color:#7ee0a8}#simP .card{background:#0f1826;border:1px solid #263449;border-radius:12px;padding:8px 10px;margin:6px 0}
#simP .tree{position:relative;overflow:auto;min-height:200px}#simP .gen{display:flex;gap:10px;justify-content:center;margin:0 0 34px;flex-wrap:nowrap}
#simP .pc{position:relative;z-index:1;min-width:104px;max-width:130px;background:#101b2b;border:2px solid #2c3a4e;border-radius:12px;padding:6px 8px;text-align:center;cursor:pointer}
#simP .por{width:58px;height:72px;flex:none;border-radius:10px;overflow:hidden;background:radial-gradient(circle at 50% 35%,#3a4f6e,#121b29 70%);display:flex;align-items:center;justify-content:center;border:1px solid #2c3d57}#simP .por img{width:100%;height:100%;object-fit:cover}#simP .por i{font-style:normal;font-size:26px}#simP .hh .mem .nm b{font-size:14px}#simP .hh{background:#0f1826;border:1px solid #263449;border-radius:14px;padding:10px 12px;margin:8px 0}#simP .hh.cur{border-color:#ffd24a}#simP .hh h4{margin:0 0 6px;font-size:14px}#simP .mem{display:flex;align-items:center;gap:8px;padding:6px 0;border-top:1px solid #1c2a3d}#simP .mem:first-of-type{border-top:0}#simP .mem .nm{flex:1;min-width:0}#simP .mem .nm b{display:block;font-size:13px}#simP .mem .nm small{color:#9fc3e6;font-size:11px}#simP .mem .pl{color:#ffd24a;font-size:12px}#simP .cc{display:grid;grid-template-columns:auto 1fr;gap:6px 8px;align-items:center;font-size:12px}#simP .cc input,#simP .cc select{background:#0b1320;color:#fff;border:1px solid #2c3a4e;border-radius:8px;padding:6px}#simP .pc.me{border-color:#ffd24a}#simP .pc.f{border-top-color:#ff7fb0}#simP .pc.m{border-top-color:#6fb3ff}#simP .pc b{display:block;font-size:12px}#simP .pc small{display:block;color:#9fc3e6;font-size:11px}
#simP .acts{display:flex;flex-wrap:wrap;gap:8px;margin-top:8px}#simP .acts.sub{margin:4px 0 8px 52px}#simP .a.go{background:#e2b23a;color:#1a1200;border-color:#e2b23a;font-weight:700}#simP .mem .at{color:#8fc7ff}
#simP .home{display:flex;align-items:center;gap:12px;padding:9px 12px;margin:5px 0;border-radius:12px;background:rgba(255,255,255,.045);border-left:3px solid #7ce0a0}#simP .home.no{border-left-color:#5a3540;opacity:.62}#simP .home .nm{flex:1;min-width:0}#simP .home small{display:block;color:#9fb0c4;font-size:12px}#simP .home .pr{text-align:right;min-width:104px}#simP .home .pr b{font-size:16px;font-variant-numeric:tabular-nums}#simP .home .a{min-width:96px}
#simP .who{display:flex;flex-wrap:wrap;gap:8px;align-items:center;margin:10px 0}#simP .who span{padding:5px 11px;border-radius:99px;background:rgba(143,199,255,.16);font-weight:600}#simP .purse{font-size:15px}#simP .purse b{color:#7ce0a0;font-size:19px}
#simP svg.lines{position:absolute;left:0;top:0;pointer-events:none;z-index:0}
#simP input{font:inherit;color:#e8f4ff;background:#0f1722;border:1px solid #2c3a4e;border-radius:8px;padding:6px 8px}#simP select{font:inherit;color:#e8f4ff;background:#0f1722;border:1px solid #2c3a4e;border-radius:8px;padding:5px}
`;
const DECOR_WORD = { xmas: 'Christmas tree and lights', halloween: 'pumpkins and cobwebs', hearts: 'hearts', flags: 'flags', eggs: 'Easter eggs', clover: 'shamrocks', newyear: 'New Year sparkle', kwanzaa: 'the kinara', turkey: 'autumn harvest' };
const TABS = [['house', '🏠 Households'], ['more', '🧭 Everyday'], ['family', '🌳 Family'], ['goals', '⭐ Goals'], ['job', '💼 Job'], ['street', '🌃 Street'], ['hero', '🦇 Batman & Lab'], ['home', '🏠 Homes & Car'], ['house2', '🧺 House & Garden'], ['pets', '🐾 Pets'], ['party', '🎉 Parties'], ['fame', '🌟 Fame & Business'], ['money', '💳 Money & Debt'], ['cal', '📅 Calendar'], ['settings', '⏳ Aging']];

const s_name = (sim, e) => sim.nameHousehold(e.dataset.hhname, e.value);
const AREA_ORDER = ['eastside', 'suburbs', 'lakeside', 'empirewood'], AREAS_NAME = { eastside: 'Eastside', suburbs: 'The Suburbs', lakeside: 'Lakeside', empirewood: 'Empire Hills' };

export class SimUI {
  // ctx: { sim, life, toast, where() -> {mode, area, hour, place}, fade(text, ms, then), travel(id), drive(), patrol(crimes), names(id) }
  constructor(ctx) {
    Object.assign(this, ctx); this.tab = 'family'; this.sel = null;
    const st = document.createElement('style'); st.textContent = STYLE; document.head.appendChild(st);
    this.$ = document.createElement('div'); this.$.id = 'simP'; document.body.appendChild(this.$);
    this.$.innerHTML = `<div class="tabs">${TABS.map(([k, n]) => `<button data-t="${k}">${n}</button>`).join('')}<button class="x" data-x>✕</button></div><div class="bd"></div>`;
    this.$.querySelectorAll('[data-t]').forEach((b) => b.onclick = () => { this.tab = b.dataset.t; this.sel = this.pick = null; this.draw(); });
    this.$.querySelector('[data-x]').onclick = () => this.close();
    this.sim.on(() => { if (this.open) this.draw(); });
  }
  get open() { return this.$.style.display === 'flex'; }
  show(tab) { if (tab) this.tab = tab; this.$.style.display = 'flex'; this.draw(); }
  toggle() { this.open ? this.close() : this.show(); }
  close() { this.$.style.display = 'none'; this.sel = this.pick = this.more = null; }
  draw() {
    this.$.querySelectorAll('[data-t]').forEach((b) => b.classList.toggle('on', b.dataset.t === this.tab));
    const bd = this.$.querySelector('.bd'); const fn = this['t_' + this.tab]; bd.innerHTML = fn ? fn.call(this) : '';
    { const q = bd.querySelector('#castQ'); if (q) q.oninput = () => this.castFind(q.value); }
    bd.querySelectorAll('[data-do]').forEach((b) => b.onclick = () => this.act(b.dataset.do, b.dataset.v, b));
    bd.querySelectorAll('[data-plant]').forEach((e) => e.onchange = () => e.value && this.say(this.sim.days.plant(this.hh, +e.dataset.plant, e.value)));
    const hn = bd.querySelector('[data-hhname]'); if (hn) hn.onchange = () => s_name(this.sim, hn);
    const hh = bd.querySelector('[data-hh]'); if (hh) hh.onchange = () => { this.hh = hh.value; this.draw(); };
    if (this.tab === 'family' && !this.sel) this.lines(bd);
  }
  say(r) { if (r && r.text) this.toast(r.text, 4200); this.draw(); return r; }
  head() { const s = this.sim, me = s.person(s.me); return `<div class="note">Playing <b>${esc(me ? me.name : s.me)}</b> · ${esc(s.stage(s.me).label)}, ${s.years(s.me)} · 👛 ${usd(s.pocket())} on you · 🏦 ${usd(s.bank())} in the bank</div>`; }

  // ---------------- family tree
  t_family() {
    if (this.sel) return this.personCard(this.sel);
    const s = this.sim, { nodes, unions } = s.tree(), me = s.me;
    // generations: parents above children; spouses side by side; households together
    const gen = {}; const g = (id, seen = new Set()) => { if (gen[id] != null) return gen[id]; if (seen.has(id)) return 0; seen.add(id); const n = nodes.find((x) => x.id === id); gen[id] = n && n.parents.length ? 1 + Math.max(...n.parents.map((p) => g(p, seen))) : 0; return gen[id]; };
    nodes.forEach((n) => g(n.id));
    // a spouse with no parents on record sits on their partner's row
    for (let k = 0; k < 3; k++) for (const u of unions) { const a = gen[u.a], b = gen[u.b]; if (a !== b) { const na = nodes.find((x) => x.id === u.a), nb = nodes.find((x) => x.id === u.b); if (!na.parents.length) gen[u.a] = b; else if (!nb.parents.length) gen[u.b] = a; } }
    // show only people with family (or the playable ones): a crowd person he only chatted with isn't a tree
    const inTree = new Set(); for (const u of unions) { inTree.add(u.a); inTree.add(u.b); } for (const n of nodes) if (n.parents.length || n.playable) { inTree.add(n.id); n.parents.forEach((p) => inTree.add(p)); }
    // only the family of whoever he's playing (owner, 2026-12-17): playing Dion shows Dion's family, playing Mr. Burrus shows his
    const fam = s.familyOf(me); for (const id of [...inTree]) if (!fam.has(id)) inTree.delete(id); inTree.add(me);
    const rows = []; for (const n of nodes) if (inTree.has(n.id)) (rows[gen[n.id]] = rows[gen[n.id]] || []).push(n);
    // generations count from the top of THIS family, so a tree with no grandparents in it doesn't start with an empty row
    while (rows.length && !rows[0]) rows.shift();
    const order = (list) => { const out = [], used = new Set(); const add = (n) => { if (!n || used.has(n.id)) return; used.add(n.id); out.push(n); for (const u of unions) { const o = u.a === n.id ? u.b : u.b === n.id ? u.a : null; if (o) add(list.find((x) => x.id === o)); } };
      [...list].sort((a, b) => String((s.person(a.id) || {}).home).localeCompare(String((s.person(b.id) || {}).home)) || a.id.localeCompare(b.id)).forEach(add); return out; };
    const preg = s.s.pregnancies.filter((q) => q.ready && fam.has(q.mother));
    return this.head() + (preg.length ? preg.map((q) => `<div class="card">🤰 <b>${esc(s.name(q.mother))}</b> is ready to have the baby. Name: <input id="bn_${esc(q.mother)}" maxlength="30" placeholder="baby's name"> <select id="bg_${esc(q.mother)}"><option value="">Surprise</option><option value="f">Girl</option><option value="m">Boy</option></select> <button class="a" data-do="birth" data-v="${esc(q.mother)}|hospital">🏥 Go to the hospital</button> <button class="a" data-do="birth" data-v="${esc(q.mother)}|home">🏠 Home birth</button></div>`).join('') : '') +
      `<div class="tree">${rows.filter(Boolean).map((r) => `<div class="gen">${order(r).map((n) => this.pcard(n, me)).join('')}</div>`).join('')}</div>` +
      (inTree.size === 1 ? `<div class="note">No family on record for ${esc(s.name(me))} yet. Partners, marriages and children show up here as they happen.</div>` : '') +
      `<div class="note">${esc(s.name(me))}'s family. Pink lines: married / partners. Tap anyone for their card: their stage, how they're related, birthdays, raising kids. Another household's tree shows while you play as someone in it (🏠 Households).</div>`;
  }

  // ---------------- households (owner, 2026-12-17: "I need a household button that shows households… my household and Dion's
  // household and other characters' households… I should be able to create characters")
  // Only the ones he has played or made (owner, 2026-12-26: "just show the house holds if ive played it"); everybody else is under Everyone in the game
  t_house() {
    if (this.pick) return this.homePick(this.pick);
    const s = this.sim, me = s.me, mine = (s.person(me) || {}).home, H = s.s.households, played = new Set(this.played ? this.played() : []);
    const card = (h) => { const own = H[h.id], made = !!(own && own.purse), pl = own && own.place && PROPERTY[own.place];
      return `<div class="hh ${h.id === mine ? 'cur' : ''}" data-hhid="${esc(h.id)}"><h4>${h.id === mine ? '⭐ ' : '🏠 '}${esc(h.name)}</h4>` +
      (made ? `<div class="note">${pl ? '📍 ' + esc(pl.name) : '<b style="color:#ffb35c">No home yet</b>'} · 💵 ${usd((s.s.cash[h.id] || 0) + (s.s.bank[h.id] || 0))}</div>` : '') +
      h.members.map((id) => this.member(id)).join('') +
      (made ? `<div class="acts"><button class="a ${pl ? '' : 'go'}" data-do="homes" data-v="${esc(h.id)}">${pl ? '🏠 Move house' : '🏠 Pick a home'}</button><button class="a" data-do="addto" data-v="${esc(h.id)}">➕ Add a person</button></div>` : `<div class="acts"><button class="a" data-do="addto" data-v="${esc(h.id)}">➕ Add a person</button></div>`) + '</div>'; };
    const hs = s.households().filter((h) => h.members.length && (h.id === mine || H[h.id] && H[h.id].purse || h.members.some((id) => played.has(id))));
    const crew = this.crew ? this.crew() : [];
    return this.head() + '<h3>Households</h3>' + `<div class="hh new"><h4>➕ Create a household</h4><div class="note">Make the first person, add as many more as you like, then pick a home. They start with ${usd(START_MONEY)}.</div><button class="a go" data-do="newhh">Create a household</button></div>` + hs.map(card).join('') + this.castHtml(me) +
      (crew.length ? `<h3>Change how your team looks</h3><div class="hh">${crew.map((c) => `<div class="mem"><div class="nm"><b>${esc(c.name)}</b><small>${c.own ? 'As you made her' : 'Works for you'}</small></div><button class="a" data-do="edit" data-v="${esc(c.id)}">✏️ Edit</button>${c.own ? `<button class="a" data-do="crewback" data-v="${esc(c.id)}">Put her back</button>` : ''}</div>`).join('')}</div>` : '');
  }
  member(id) { const s = this.sim, me = s.me, p = s.person(id), st = STAGES.find((x) => x.id === p.stage), pic = this.portrait ? this.portrait(id, () => this.redrawSoon()) : null, made = this.made && this.made(id), at = this.whereIs ? this.whereIs(id) : '';
    return `<div class="mem"><span class="por">${pic ? `<img src="${pic}" alt="">` : `<i>${STAGE_ICON[p.stage] || '🧑'}</i>`}</span><div class="nm"><b>${esc(p.name)}</b><small>${esc(st ? st.label : '')}, ${s.years(id)}${id !== me && s.relation(id, me) ? ' · your ' + esc(s.relation(id, me)) : ''}</small>${at ? `<small class="at">📍 ${esc(at)}</small>` : ''}</div>` +
      (id === me ? '<span class="pl">Playing</span>' : s.canPlay(id) ? `<button class="a" data-do="playas" data-v="${esc(id)}">▶ Play</button>` : '') + (made ? `<button class="a" data-do="more" data-v="${esc(id)}" aria-label="More for ${esc(p.name)}" aria-expanded="${this.more === id}">⋯</button>` : '') + '</div>' +
      (made && this.more === id ? `<div class="acts sub"><button class="a" data-do="edit" data-v="${esc(id)}">✏️ Edit</button>${id === me ? '' : `<button class="a" data-do="near" data-v="${esc(id)}">📍 Next to me</button>`}${id !== me && this.placed(id) ? `<button class="a" data-do="away" data-v="${esc(id)}">Send home</button>` : ''}<button class="a" data-do="copy" data-v="${esc(id)}">Copy</button><button class="a" data-do="del" data-v="${esc(id)}">🗑 Delete</button></div>` : ''); }
  // somewhere to live: every house for sale, by area, what it costs and what they can afford
  homePick(h) {
    const s = this.sim, q = s.s.households[h]; if (!q) { this.pick = null; return this.t_house(); }
    const cash = (s.s.cash[h] || 0) + (s.s.bank[h] || 0), folk = s.households().find((x) => x.id === h), L = this.homesForSale ? this.homesForSale().filter((d) => !d.fix) : [], areas = [...new Set(L.map((d) => d.area))].sort((a, b) => AREA_ORDER.indexOf(a) - AREA_ORDER.indexOf(b)), can = L.filter((d) => d.price <= cash).length;
    const owned = s.s.property.filter((p) => p.kind !== q.place && PROPERTY[p.kind] && PROPERTY[p.kind].live && (!PROPERTY[p.kind].fix || p.fixed) && !s.livedIn(p.kind) && p.owners.some((o) => folk && folk.members.includes(o)));
    const row = (k, d, own) => { const ok = own || d.price <= cash; return `<div class="home ${ok ? '' : 'no'}"><div class="nm"><b>${esc(d.name.split(', ').slice(0, -1).join(', ') || d.name)}</b><small>${d.beds ? d.beds + ' bedrooms' : ''}</small></div><div class="pr"><b>${own ? 'Yours' : usd(d.price)}</b><small>${own ? '' : ok ? `${usd(cash - d.price)} left after` : `${usd(d.price - cash)} short`}</small></div><button class="a ${ok ? 'go' : ''}" ${ok ? '' : 'disabled'} data-do="movein" data-v="${esc(h)}|${esc(k)}">${own ? 'Move in' : ok ? 'Buy' : "Can't afford"}</button></div>`; };
    return `<div class="acts"><button class="a" data-do="homesback">‹ Households</button></div><h3>${q.place ? 'Move house' : 'Pick somewhere to live'}</h3>
      <div class="hh cur"><label class="note" for="hhn">Household name</label><input id="hhn" maxlength="40" value="${esc(q.name)}" data-hhname="${esc(h)}" style="width:100%;box-sizing:border-box"><div class="who">${(folk ? folk.members : []).map((id) => `<span>${esc(s.name(id))}</span>`).join('')}<button class="a" data-do="addto" data-v="${esc(h)}">➕ Add another person</button></div><div class="purse">💵 <b>${usd(cash)}</b> to spend · ${can} home${can === 1 ? '' : 's'} you can afford</div></div>` +
      (owned.length ? `<h4>Already yours</h4>${owned.map((p) => row(p.kind, PROPERTY[p.kind], true)).join('')}` : '') +
      areas.map((a) => { const A = L.filter((d) => d.area === a); return `<h4>${esc(AREAS_NAME[a] || a)} <span class="note">${usd(A[0].price)} to ${usd(A[A.length - 1].price)}</span></h4>${A.map((d) => row(d.kind, d)).join('')}`; }).join('') + (L.length ? '' : '<div class="note">The houses are still loading. Give it a second.</div>');
  }
  pickHome(h) { this.pick = h; this.show('house'); this.$.scrollTop = 0; this.$.querySelector('.bd').scrollTop = 0; if (!this.homesForSale().some((d) => d.area === 'suburbs')) setTimeout(() => this.open && this.pick === h && this.draw(), 1500); }
  // everyone in the game (cast.js), found by name
  castHtml(me) {
    if (!this.cast) return ''; const row = (id, name, sub, pic) => `<div class="mem" data-n="${esc((name + ' ' + sub).toLowerCase())}">${pic ? `<span class="por">${pic}</span>` : ''}<div class="nm"><b>${esc(name)}</b><small>${esc(sub)}</small></div>` +
      (id === me ? '<span class="pl">Playing</span>' : `<button class="a" data-do="playas" data-v="${esc(id)}">▶ Play</button>`) + '</div>';
    const by = new Map(); for (const e of this.cast()) if (!e.made) { const k = e.nb ? 'Neighbours' : e.group; (by.get(k) || by.set(k, []).get(k)).push(e); }
    return `<h3>Everyone in the game</h3><input id="castQ" placeholder="Find someone by name" aria-label="Find someone by name" style="width:100%;box-sizing:border-box;margin:0 0 8px;padding:10px 12px;border-radius:12px;border:1px solid #2c3d57;background:#121b29;color:#eef;font-size:15px">` +
      [...by].map(([k, L]) => `<details class="hh castG"${k === 'Your team' ? ' open' : ''}><summary style="cursor:pointer;font-weight:700;padding:4px 0">${esc(k)} (${L.length})</summary>${L.map((e) => row(e.id, e.name, [e.role, e.nb ? e.group : ''].filter(Boolean).join(' · '))).join('')}</details>`).join('');
  }
  redrawSoon() { clearTimeout(this._pt); this._pt = setTimeout(() => { const a = document.activeElement; if (this.tab === 'house' && this.$.style.display !== 'none' && !(a && this.$.contains(a) && /INPUT|SELECT/.test(a.tagName))) this.draw(); }, 250); }
  // typing a name: only the ones it fits, their group opened
  castFind(v) { const q = String(v).trim().toLowerCase(); for (const g of this.$.querySelectorAll('.castG')) { let n = 0; for (const m of g.querySelectorAll('.mem')) { const on = !q || m.dataset.n.includes(q); m.style.display = on ? '' : 'none'; if (on) n++; } g.style.display = n ? '' : 'none'; if (q) g.open = n > 0; } }
  pcard(n, me) {
    const s = this.sim, st = STAGES.find((x) => x.id === n.stage), rel = s.relation(n.id, me), bl = s.bondLabel(me, n.id), preg = s.s.pregnancies.some((q) => q.mother === n.id);
    return `<div class="pc ${n.gender} ${n.id === me ? 'me' : ''}" data-do="pick" data-v="${esc(n.id)}" data-id="${esc(n.id)}"><b>${STAGE_ICON[n.stage] || '🧑'} ${esc(n.name)}</b><small>${esc(st ? st.label : '')}, ${n.years}${preg ? ' · 🤰' : ''}</small><small>${n.id === me ? 'You' : esc(rel || bl || '')}</small></div>`;
  }
  // parent -> child lines and partner lines, drawn over the laid-out cards
  lines(bd) {
    const tree = bd.querySelector('.tree'); if (!tree) return; const { nodes, unions } = this.sim.tree();
    const box = (id) => { const e = tree.querySelector(`[data-id="${CSS.escape(id)}"]`); if (!e) return null; return { x: e.offsetLeft + e.offsetWidth / 2, t: e.offsetTop, b: e.offsetTop + e.offsetHeight, l: e.offsetLeft, r: e.offsetLeft + e.offsetWidth, m: e.offsetTop + e.offsetHeight / 2 }; };
    let p = ''; for (const n of nodes) { const c = box(n.id); if (!c) continue; for (const par of n.parents) { const a = box(par); if (a) p += `<path d="M${a.x},${a.b} C${a.x},${a.b + 18} ${c.x},${c.t - 18} ${c.x},${c.t}" stroke="#6f8fb3" fill="none" stroke-width="1.6"/>`; } }
    for (const u of unions) { const a = box(u.a), b = box(u.b); if (a && b && Math.abs(a.m - b.m) < 4) { const l = a.x < b.x ? a : b, r = l === a ? b : a; p += `<line x1="${l.r}" y1="${l.m}" x2="${r.l}" y2="${r.m}" stroke="#ff7fb0" stroke-width="${u.stage === 'married' ? 3 : 1.6}" ${u.stage === 'married' ? '' : 'stroke-dasharray="4 3"'}/>`; } }
    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg'); svg.setAttribute('class', 'lines'); svg.setAttribute('width', tree.scrollWidth); svg.setAttribute('height', tree.scrollHeight); svg.innerHTML = p; tree.prepend(svg);
  }
  personCard(id) {
    const s = this.sim, p = s.person(id); if (!p) { this.sel = null; return ''; }
    const me = s.me, st = s.stage(id), rel = s.relation(id, me), bd = s.bondLabel(me, id), kid = p.kid, my = s.person(me);
    const fam = Object.values(s.s.people).filter((q) => q.id !== id).map((q) => [q, s.relation(q.id, id)]).filter(([, r]) => r);
    const sk = Object.entries(p.skills || {}).filter(([, v]) => v >= 1).map(([k, v]) => `${k} ${Math.floor(v)}`).join(' · ');
    const canRaise = kid && (p.parents.includes(me) || p.home === (my && my.home) || s.relation(me, id));
    return `<button class="a" data-do="back">‹ Family tree</button><h3>${STAGE_ICON[p.stage] || ''} ${esc(p.last && !p.name.includes(p.last) ? p.name + ' ' + p.last : p.name)}</h3>` +
      `<div class="row"><span>${esc(st.label)}, ${s.years(id)} years</span><span>${esc(id === me ? 'You' : rel || bd || 'Not family')}</span></div>` +
      (p.vampire ? `<div class="row"><span>🧛 Vampire</span><span>${p.turnedBy && s.person(p.turnedBy) ? 'Turned by ' + esc(s.name(p.turnedBy)) : ''}</span></div>` : '') + (p.adopted ? '<div class="row"><span>Family by choice</span><span>Not by blood</span></div>' : '') + (p.work ? `<div class="row"><span>Work</span><span>${esc(p.work)}</span></div>` : '') +
      (p.home ? `<div class="row"><span>Lives at</span><span>${esc((s.placeOf(id) || {}).name || { dion: "Dion's mansion, Empire Hills", tarell: 'Your house, The Suburbs', mansion: "The house by Mirror Lake, Empire Hills" }[p.home] || s.householdName(p.home))}</span></div>` : '') +
      `<h4>Family</h4>${fam.length ? fam.map(([q, r]) => `<div class="row"><span>${esc(q.name)}</span><span>${esc(r)}</span></div>`).join('') : '<div class="note">No family on record.</div>'}` +
      (s.ties(id).length ? `<h4>How they get along</h4>${s.ties(id).map((t) => `<div class="row"><span>${t.friend >= 85 ? '❤️' : t.friend >= 50 ? '🙂' : t.friend >= 0 ? '😐' : '💢'} ${esc(t.name)}${t.rel ? ` <small>${esc(t.rel)}</small>` : ''}</span><span style="text-align:right">${esc(t.how)}</span></div>`).join('')}` : '') +
      (s.s.study && s.s.study[id] && (s.s.study[id].degrees || []).length ? `<h4>Education</h4>${s.s.study[id].degrees.map((d) => `<div class="row"><span>🎓 ${esc(MAJORS[d.major] ? MAJORS[d.major].name : d.major)}${d.level ? ', ' + esc(d.level) : ''}</span><span>Empire University, ${esc(d.grade)}</span></div>`).join('')}` : '') +
      (sk ? `<h4>Skills</h4><div class="note">${esc(sk)}</div>` : '') +
      (kid ? `<h4>Growing up</h4><div class="row"><span>Fed</span><div class="meter"><i style="width:${Math.round(kid.fed)}%;background:#7ee0a8"></i></div></div>${p.stage === 'child' ? `<div class="row"><span>Homework (grade ${esc(kid.grade)})</span><div class="meter"><i style="width:${Math.round(kid.homework)}%;background:#6fb3ff"></i></div></div>` : ''}` +
        (canRaise ? s.raiseOptions(id).map((o) => `<button class="a" data-do="raise" data-v="${esc(id)}|${o.raise}">${o.label}</button>`).join('') : '<div class="note">Only their family can raise them.</div>') : '') +
      `<h4>Birthday</h4>` + (p.stage === 'elder' ? '<div class="note">Elder: the last stage.</div>' : s.s.settings.aging === 'manual' ? `<div class="note">Next birthday: ${esc(STAGES[STAGES.findIndex((x) => x.id === p.stage) + 1].label.toLowerCase())}. Bake a cake at a stove (or get one from the fridge), light the candles, and ${esc(p.name)} blows them out.</div>` : `<div class="note">Auto aging is on (${esc(s.s.settings.speed)}): ${Math.max(0, Math.ceil(st.days - (p.stageDay || 0)))} life day(s) to the next birthday. <button class="a" data-do="cake" data-v="${esc(id)}">🎂 Cake now</button></div>`) +
      (s.s.pregnancies.some((q) => q.mother === id) ? `<div class="card">🤰 Expecting. ${s.s.pregnancies.find((q) => q.mother === id).ready ? 'Ready now: go back to the tree to have the baby.' : 'Due ' + new Date(s.s.pregnancies.find((q) => q.mother === id).due).toLocaleString([], { weekday: 'short', hour: 'numeric', minute: '2-digit' }) + '.'}</div>` : '');
  }

  // ---------------- goals
  t_goals() {
    const s = this.sim, g = s.goal(), A = ASPIRATIONS[g.asp], prog = s.progress(), done = prog.filter((x) => x.done).length;
    return this.head() + `<h3>${A.icon} ${esc(A.name)} — ${done}/${prog.length}</h3><div class="row"><span>Aspiration points</span><b>${g.points}</b></div>` +
      prog.map((m) => `<div class="row"><span>${m.done ? '<span class="ok">✔</span>' : '○'} ${esc(m.label)}</span></div>`).join('') +
      `<div class="note">Finish it for the reward: <b>${esc(A.reward)}</b>${s.has(s.me, g.asp) ? ' <span class="ok">(earned)</span>' : ''}</div>` +
      `<h4>Pick a life goal</h4>${Object.entries(ASPIRATIONS).map(([k, a]) => `<button class="a" data-do="asp" data-v="${k}" ${k === g.asp ? 'disabled' : ''}>${a.icon} ${esc(a.name)}${s.has(s.me, k) ? ' ✔' : ''}</button>`).join('')}<div class="note">Switching keeps everything already done.</div>` +
      `<h4>Recently</h4>${s.s.log.slice(-8).reverse().map((e) => `<div class="note">${esc(e.text)}</div>`).join('') || '<div class="note">Nothing yet.</div>'}`;
  }
  // ---------------- job
  t_job() {
    const s = this.sim, j = s.job(), w = this.where();
    if (!isAdult(s.person(s.me)) && s.person(s.me).stage !== 'teen') return this.head() + '<div class="note">Too young to work. School first.</div>';
    const cur = j ? CAREERS[j.career] : null;
    return this.head() + (cur ? `<h3>💼 ${esc(cur.levels[j.level][0])} · ${esc(cur.name)}</h3><div class="row"><span>Shift</span><span>${hr(cur.start)}-${hr(cur.end)} · ${usd(cur.levels[j.level][1])} a shift</span></div>
      <div class="row"><span>Performance</span><div class="meter"><i style="width:${Math.round(j.perf)}%;background:#ffd24a"></i></div></div><div class="row"><span>Shifts worked</span><span>${j.shifts}</span></div>
      <button class="a" data-do="work" ${s.onShift(w.hour) ? '' : 'disabled'}>🚗 Go to work</button><button class="a" data-do="quit">Quit</button><div class="note">${s.onShift(w.hour) ? 'You are on the clock now.' : 'Come back during your shift.'} Skill that helps: ${esc(cur.skill)} (${s.skillLv(s.me, cur.skill)}). A good mood helps too.</div>` : '<div class="note">No job yet.</div>') +
      `<h4>Job listings</h4>` + Object.entries(CAREERS).map(([k, c]) => `<div class="row"><span><b>${esc(c.name)}</b> · ${esc(c.levels[0][0])}, ${hr(c.start)}-${hr(c.end)}, from ${usd(c.levels[0][1])}</span><button class="a" data-do="apply" data-v="${k}" ${j && j.career === k ? 'disabled' : ''}>Apply</button></div>`).join('');
  }
  // ---------------- street
  t_street() {
    const s = this.sim, st = s.street(), w = this.where(), jail = s.inJail();
    const meter = (v, c) => `<div class="meter"><i style="width:${Math.round(v)}%;background:${c}"></i></div>`;
    return this.head() + `<h3>🌃 The street</h3><div class="row"><span>Street rep ${Math.round(st.rep)}</span>${meter(st.rep, '#c08cff')}</div><div class="row"><span>Police heat ${Math.round(st.heat)}</span>${meter(st.heat, '#ff5a5a')}</div>
      <div class="row"><span>Made on the street</span><span>${usd(st.earned)} · busted ${st.busts}x</span></div>` +
      (jail ? `<div class="card">🚔 In jail until ${new Date(st.jailUntil).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })}. <button class="a" data-do="bail">Pay bail</button></div>` :
        (['city', 'suburbs'].includes(w.area) && w.mode === 'city' ? s.streetOptions(w.hour).map((o) => `<button class="a" data-do="crime" data-v="${o.k}" ${o.off ? 'disabled' : ''}>${esc(o.label)}</button>`).join('') : '<div class="note">Get out on the streets of Empire City or The Suburbs first.</div>')) +
      `<div class="note">Heat brings the police. It cools off over time, and stopping crimes with Batman cools it too. Every job here is the game's own money and the game's own risk.</div>` +
      this.crewCard() +
      `<h4>Locked</h4>${Object.entries(STREET).filter(([, d]) => d.minRep && st.rep < d.minRep).map(([, d]) => `<div class="note">${esc(d.label)} — rep ${d.minRep}</div>`).join('') || '<div class="note">Everything unlocked.</div>'}`;
  }
  // his own crew, everybody else's, the dirty cash on him and his habits (gangs.js; window.__gangs is set by main.js)
  crewCard() {
    const s = this.sim, G = this.gangs && this.gangs(); if (!G || !G.G) return ''; const L = G.G.list(), mine = G.G.his(s.me), P = PRODUCTS, st = s.street(), nm = (q) => q.map((p) => P[p].icon + ' ' + P[p].name).join(', ');
    const row = (g) => `<div class="card"><b style="color:${esc(g.color)}">●</b> <b>${esc(g.name)}</b> · ${esc(nm(g.products))} · ${g.members.length + 1} people · ${g.corners.length} corner${g.corners.length === 1 ? '' : 's'}${mine && g !== mine ? ' · ' + ({ war: 'at war with you', beef: 'beef with you', cold: 'cold with you', fine: 'fine with you' })[G.G.level(mine.id, g.id)] : ''}${g === mine ? `<div class="note">${esc(g.members.map((m) => m.name + (m.loyal < 35 ? ' (unhappy)' : '')).join(', ') || 'Nobody yet. Ask people on the street to join.')} · crew money ${usd(g.cash)}</div>` : ''}</div>`;
    const hb = Object.keys(SMOKES).filter((k) => G.H.at(s.me, k) >= 5).map((k) => `<div class="row"><span>${esc(SMOKES[k].name)} habit ${Math.round(G.H.at(s.me, k))}</span><button class="a" data-do="quitsmoke" data-v="${k}">Quit</button><button class="a" data-do="quithelp" data-v="${k}">Quit with patches, $60</button></div>`).join('');
    return `<div class="row"><span>Dirty cash on you</span><span>${usd(st.dirty || 0)}</span></div><h4>Crews</h4>${L.map(row).join('')}` +
      (mine ? (mine.products.length < 2 ? `<div class="row">${Object.keys(P).filter((p) => !mine.products.includes(p)).map((p) => `<button class="a" data-do="crewadd" data-v="${p}">Also sell ${esc(P[p].name.toLowerCase())}</button>`).join('')}</div>` : '')
        : G.grown() ? `<div class="note">Start your own. Pick what it sells; whoever sells the same will not like it.</div><div class="row">${Object.keys(P).map((p) => `<button class="a" data-do="crewstart" data-v="${p}">${P[p].icon} ${esc(P[p].name)}</button>`).join('')}</div>` : '') +
      (G.G.g.news.length ? `<h4>Word on the street</h4>${G.G.g.news.slice(0, 4).map((n) => `<div class="note">${esc(n.t)}</div>`).join('')}` : '') + (hb ? `<h4>Habits</h4>${hb}` : '');
  }
  // ---------------- Batman and the lab
  t_hero() {
    const s = this.sim, h = s.heroOf(), w = this.where(), inLab = w.mode === 'home' && w.home === 'lab';
    return this.head() + `<h3>🦇 Patrol with Batman</h3><div class="row"><span>Hero rep ${Math.round(h.rep)} · crimes stopped ${h.stops} · patrols ${h.patrols}</span></div>` +
      (h.patrol ? h.patrol.crimes.map((c) => `<div class="row"><span>${c.done ? '✔' : '🚨'} ${esc(c.title)} — ${esc(c.text)}</span>${c.done ? '' : `<button class="a" data-do="goCrime" data-v="${c.id}">Go there</button>`}</div>`).join('') + '<button class="a" data-do="endPatrol">End patrol</button>'
        : `<button class="a" data-do="patrol">🦇 Start a patrol</button><div class="note">Batman meets you in the city and the scanner lights up red markers. Get to each one and stop it. Nights are busier.</div>`) +
      `<h3 style="margin-top:16px">🧪 The lab with S.T.E.P.H.A.N.I.E.</h3><div class="row"><span>Science ${s.skillLv(s.me, 'science')} · logic ${s.skillLv(s.me, 'logic')} · mechanical ${s.skillLv(s.me, 'mechanical')}</span></div>` +
      (inLab ? s.experimentOptions().map((o) => `<button class="a" data-do="exp" data-v="${o.k}">${esc(o.label)}</button>`).join('') : `<button class="a" data-do="toLab">Go to her lab</button><div class="note">Experiments happen in her lab under the house in Empire Hills.</div>`);
  }
  // ---------------- the calendar: real-life season and holidays (owner, 2026-12-17: "seasons and holidays go with real life")
  t_cal() {
    const c = calendarOn(), done = (this.sim.life && this.sim.life.s.traditions) || {}, key = (h, i) => `${h.y}:${h.id}:${i}`;
    const today = c.today.map((h) => `<div class="card"><b>${h.icon} Today: ${esc(h.name)}</b>${h.off ? ' · a day off work' : ''}` +
      h.traditions.map((t, i) => done[key(h, i)] ? `<div class="note">✓ ${esc(t[0])}</div>` : `<button data-do="trad" data-v="${esc(h.id)}|${i}">${esc(t[0])}</button>`).join('') + '</div>').join('');
    const next = c.upcoming.map((h) => `<div class="row"><span>${h.icon} ${esc(h.name)}</span><span>${h.inDays === 1 ? 'tomorrow' : 'in ' + h.inDays + ' days'} · ${h.m}/${h.d}</span></div>`).join('');
    return `<div class="note">${c.seasonInfo.icon} <b>${c.seasonInfo.name}</b> · ${c.date.m}/${c.date.d}/${c.date.y}. The season, the weather and the holidays follow the real calendar.</div>` +
      (today || '<div class="note">No holiday today.</div>') + `<h4>Coming up</h4>${next}` +
      (c.decor.length ? `<div class="note">Decorations up: ${c.decor.map((d) => DECOR_WORD[d] || d).join(', ')}.</div>` : '');
  }
  // ---------------- money and debt (owner, 2026-12-17: "you can acquire debt")
  t_money() {
    const s = this.sim, d = s.debtState(s.me), cr = s.credit(s.me), tot = s.debtTotal(s.me), meter = (v, c) => `<div class="meter"><i style="width:${Math.round(v)}%;background:${c}"></i></div>`;
    const word = cr >= 760 ? 'Excellent' : cr >= 700 ? 'Good' : cr >= 640 ? 'Fair' : cr >= 580 ? 'Poor' : 'Very poor';
    const loans = d.loans.map((l) => `<div class="card">💳 <b>${esc(LOANS[l.kind].label)}</b>: $${l.balance}${l.missed ? ` <span style="color:#ff8a7a">· ${l.missed} missed</span>` : ''}<div class="note">${(LOANS[l.kind].rate * 100).toFixed(1)}% a day · minimum ${Math.round(LOANS[l.kind].min * 100)}% (at least $${LOANS[l.kind].floor}) taken from cash each day</div>
      <button class="a" data-do="repay" data-v="${l.id}|100">Pay $100</button> <button class="a" data-do="repay" data-v="${l.id}|all">Pay it all</button></div>`).join('');
    return this.head() + `<h3>💳 Money & Debt</h3><div class="row"><span>👛 Pocket ${usd(s.pocket())}</span><span><button class="a" data-do="bankIn" data-v="1">Put in the bank</button></span></div><div class="row"><span>🏦 Bank ${usd(s.bank())}</span><span><button class="a" data-do="bankOut" data-v="1">Take out</button></span></div><div class="row"><span>How much</span><input id="mvAmt" type="number" min="1" value="100" style="width:110px"></div><div class="row"><span>Owed $${tot}</span></div>
      <div class="row"><span>Credit score ${cr} · ${word}</span>${meter((cr - 300) / 5.5, cr >= 640 ? '#7ce0a0' : cr >= 580 ? '#ffd24a' : '#ff8a7a')}</div>` +
      (loans || '<div class="note">No debt. Bills you can\'t cover go on the credit card while it has room.</div>') +
      `<h3 style="margin-top:14px">Borrow</h3><div class="card"><select id="loanKind">${Object.entries(LOANS).map(([k, L]) => `<option value="${k}">${esc(L.label)} (up to $${s.loanRoom(s.me, k)})</option>`).join('')}</select>
      <input id="loanAmt" type="number" min="50" step="50" value="500" style="width:90px"> <button class="a" data-do="borrow" data-v="1">Borrow</button>
      <div class="note">The card and the bank check your credit score. The street loan doesn't, but it's 4% a day, and three missed payments brings Kobe's crew to your door.</div></div>`;
  }
  // ---------------- the house: who is ill, what needs doing, the bills, the beds in the garden, who has gone (homeDays.js)
  t_house2() {
    const s = this.sim, D = s.days; if (!D) return ''; const mine = [...new Set([(s.person(s.me) || {}).home, ...s.s.property.filter((p) => p.owners.includes(s.me)).map((p) => p.kind)].filter(Boolean))];
    if (!mine.includes(this.hh)) this.hh = mine[0]; const h = this.hh, m = D.mess(h), b = D.bill(h), nm = (k) => (PROPERTY[k] ? PROPERTY[k].name : s.householdName(k));
    const meter = (v, c) => `<div class="meter"><i style="width:${Math.round(v * 100)}%;background:${c}"></i></div>`, col = (v) => (v < .3 ? '#7ce0a0' : v < .65 ? '#ffd24a' : '#ff8a7a');
    const folk = D.folk(h).filter((p) => D.ill(p.id)), ill = folk.map((p) => { const q = D.ill(p.id); return `<div class="card">${q.icon} <b>${esc(p.name)}</b> · ${esc(q.name)}<div class="note">${esc(q.say)}, about ${Math.ceil(q.left)} h to go</div>${D.cures(p.id).map((c) => `<button class="a" ${c.ok ? '' : 'disabled'} data-do="cure" data-v="${esc(p.id)}|${c.k}">${esc(c.label)}${c.ok ? '' : ` · in ${Math.ceil(c.wait)} h`}</button>`).join(' ')}</div>`; }).join('');
    const beds = Array.from({ length: PLOTS }, (_, i) => { const q = D.plots(h)[i], st = D.stage(q), c = q && CROPS[q.crop]; if (!q) return `<div class="row"><span>Bed ${i + 1} · empty</span><select data-plant="${i}"><option value="">Plant…</option>${Object.entries(CROPS).map(([k, x]) => `<option value="${k}">${x.icon} ${x.name} · $${x.seed}${D.inSeason(k) ? '' : ' (out of season)'}</option>`).join('')}</select></div>`;
      const word = { seed: 'just planted', sprout: 'sprouting', half: 'coming up', full: 'nearly there', ripe: 'ready to pick', dead: 'dried out' }[st]; return `<div class="row"><span>${c.icon} ${c.name} · ${word}</span>${st === 'ripe' || st === 'dead' ? `<button class="a" data-do="harvest" data-v="${i}">${st === 'ripe' ? 'Pick' : 'Clear'}</button>` : meter(Math.min(1, q.grow / c.days), '#7ce0a0')}</div>`; }).join('');
    const gone = D.s.passed.slice(-6).reverse().map((g) => `<div class="card">🕊 <b>${esc(g.name)}</b>, ${g.years}${g.funeral ? `<div class="note">${esc(g.words || 'At rest at the Chapel')}</div>` : `<div class="row"><input id="fw_${esc(g.id)}" maxlength="80" placeholder="Words for the stone"><button class="a" data-do="funeral" data-v="${esc(g.id)}">Hold the service · $400</button></div>`}</div>`).join('');
    return this.head() + (mine.length > 1 ? `<select data-hh>${mine.map((k) => `<option value="${esc(k)}" ${k === h ? 'selected' : ''}>${esc(nm(k))}</option>`).join('')}</select>` : '') + `<h3>${esc(nm(h))} · ${D.messWord(h)}</h3>` + (ill ? `<h4>Not well</h4>${ill}` : '') +
      (b ? `<h4>Bills</h4><div class="card">🧾 <b>$${b.total}</b>${b.late ? ` <span style="color:#ff8a7a">· ${b.late} week${b.late > 1 ? 's' : ''} late${D.home(h).off ? ', the power is off' : ''}</span>` : ''}<div class="note">Tax $${b.tax} · power $${b.power} · water $${b.water} · internet $${b.net}</div><button class="a" data-do="bills" data-v="1">Pay</button></div>` : '') +
      `<h4>Jobs round the house</h4>${D.chores(h).map((c) => `<div class="row"><span>${c.icon} ${c.label}</span><span style="display:flex;gap:8px;align-items:center;min-width:46%">${meter(c.much, col(c.much))}<button class="a" ${c.much < .06 ? 'disabled' : ''} data-do="chore" data-v="${c.k}">Do it</button></span></div>`).join('')}<div class="row"><span>Somebody to do it all</span><button class="a" data-do="maid">Call a cleaner · $65</button></div>` +
      `<h4>Garden</h4>${beds}<div class="row"><span></span><button class="a" data-do="wet">💧 Water everything</button></div>` + (gone ? `<h4>In memory</h4>${gone}` : '') +
      `<h4>Old age</h4><div class="row"><span>${{ off: 'Nobody dies of old age', mine: 'Only people you made, and children born here', all: 'Everybody but your team' }[D.s.settings.death]}</span><button class="a" data-do="death">Change</button></div>`;
  }
  // ---------------- pets: his own, and the shelter's
  t_pets() {
    const s = this.sim, A = s.pets; if (!A) return ''; const home = A.home(), mine = A.of(home), years = (y) => (y < 1 ? `${Math.max(1, Math.round(y * 12))} months` : `${Math.floor(y)} year${y >= 2 ? 's' : ''}`);
    const meter = (v) => `<div class="meter"><i style="width:${Math.round(v)}%;background:${v > 55 ? '#7ce0a0' : v > 25 ? '#ffd24a' : '#ff8a7a'}"></i></div>`, W = { food: 'Food', water: 'Water', toilet: 'Needs out', play: 'Play', clean: 'Clean' };
    const who = (a) => `${a.kind === 'dog' ? '🐕' : '🐈'} <b>${esc(a.name)}</b> <span class="note">· ${esc(BREEDS[a.breed].name)}, ${a.sex === 'f' ? 'female' : 'male'}, ${years(a.years)}, ${esc(a.trait)}</span>`;
    const own = mine.map((p) => { const m = A.mood(p.id), T = A.tricks(p.id).filter((t) => t.part > 0); return `<div class="card">${who(p)}<div class="note">${esc(m.word)}${T.length ? ' · ' + T.map((t) => esc(t.label) + (t.part >= 1 ? ' ✓' : ` ${Math.round(t.part * 100)}%`)).join(', ') : ''}</div>${Object.keys(W).map((k) => `<div class="row"><span>${W[k] === 'Needs out' && p.kind === 'cat' ? 'Tray' : W[k]}</span><span style="min-width:54%">${meter(p.need[k])}</span></div>`).join('')}<div class="row"><span>Loves you</span><span style="min-width:54%">${meter(p.love)}</span></div>` +
      `<div>${[['feed', '🥣 Feed'], ['wash', '🛁 Bath'], p.kind === 'cat' ? ['litter', '🧹 Tray'] : null, ['vet', '🩺 Vet · $' + FEES.vet]].filter(Boolean).map(([k, l]) => `<button class="a" data-do="petdo" data-v="${p.id}|${k}">${l}</button>`).join(' ')}</div><div class="row"><input id="pn_${p.id}" maxlength="24" value="${esc(p.name)}"><button class="a" data-do="petname" data-v="${p.id}">Rename</button></div></div>`; }).join('');
    const L = A.shelter(), gone = A.s.gone.slice(-5).reverse();
    return this.head() + `<h3>🐾 ${mine.length ? 'At home' : 'No pets yet'}</h3>` + (own || '<div class="note">The ones below are waiting for somebody.</div>') + (mine.length ? '<div class="note">At home, tap them to stroke, play, walk and teach tricks. A lead means they come with you anywhere in the city.</div>' : '') +
      `<h3 style="margin-top:16px">At the shelter today</h3>` + (L.length ? L.map((a) => `<div class="card">${who(a)}<div class="row"><input id="an_${esc(a.key)}" maxlength="24" value="${esc(a.name)}"><button class="a" ${mine.length >= 4 ? 'disabled' : ''} data-do="adopt" data-v="${esc(a.key)}">Adopt · $${FEES.adopt}</button></div></div>`).join('') : '<div class="note">Every one of them went home. New faces tomorrow.</div>') +
      (gone.length ? `<h4>In memory</h4>${gone.map((g) => `<div class="card">🌈 <b>${esc(g.name)}</b>, ${esc((BREEDS[g.breed] || {}).name || '')}, ${g.years}</div>`).join('')}` : '');
  }
  // ---------------- homes and the car
  t_home() {
    const s = this.sim, mine = s.s.property.filter((p) => p.owners.includes(s.me)), partners = s.partners(s.me).filter((p) => ['steady', 'engaged', 'married'].includes(p.stage)), car = s.car();
    return this.head() + `<h3>🏠 Property</h3>` + (mine.length ? mine.map((p) => `<div class="row"><span>🔑 ${esc(PROPERTY[p.kind].name)}${p.owners.length > 1 ? ' (with ' + esc(p.owners.filter((o) => o !== s.me).map((o) => s.name(o)).join(', ')) + ')' : ''}</span></div>`).join('') : '<div class="note">You own nothing extra yet.</div>') +
      `<h4>For sale</h4>` + (this.homesForSale && this.homesForSale(), Object.entries(PROPERTY)).filter(([k, d]) => !d.old && !s.owned(k)).sort((a, b) => a[1].price - b[1].price).map(([k, d]) => `<div class="row"><span>${esc(d.name)} · <b style="color:${d.price <= s.cash() ? '#7ce0a0' : '#ff9a8a'}">${usd(d.price)}</b>${d.price <= s.cash() ? '' : ' · ' + usd(d.price - s.cash()) + ' short'}${d.income ? ' · +' + usd(d.income) + '/day' : ''}</span><span><button class="a" data-do="buy" data-v="${k}|">Buy</button>${partners.map((p) => `<button class="a" data-do="buy" data-v="${k}|${esc(p.id)}">with ${esc(s.name(p.id))}</button>`).join('')}</span></div>`).join('') +
      `<h3 style="margin-top:16px">🚗 Your car</h3>` + (car ? `<div class="row"><span>${esc(CARS[car.model].name)}${car.parked ? ' · parked' : ''}</span><button class="a" data-do="drive">Drive it</button></div>` : '<div class="note">No car.</div>') +
      (s.carsOf().length ? `<h4>Your other cars</h4>${s.carsOf().map((c, i) => `<div class="row"><span>${esc((CARS[c.model] || {}).name || c.model)}</span><button class="a" data-do="usecar" data-v="${i}">Use this one</button></div>`).join('')}` : '') +
      `<h4>Order by phone</h4>${Object.entries(CARS).filter(([k, d]) => !d.hero && (!car || car.model !== k)).map(([k, d]) => `<div class="row"><span>${esc(d.name)} · ${d.price ? usd(d.price) : 'free'}</span><button class="a" data-do="car" data-v="${k}">Get it</button></div>`).join('')}` +
      `<h4>Dealerships</h4><div class="note">Empire Motorcars in Midtown has the supercars, the luxury cars and the classics. Westgate Motors by the mall has everything else, from ${usd(Math.min(...Object.values(CARS).filter((d) => d.hero).map((d) => d.price)))}. Walk in and tap a car.</div>`;
  }
  // ---------------- aging switch
  // ---------------- parties: plan one, who is coming, how it is going
  t_party() {
    const s = this.sim, O = s.occ; if (!O) return ''; const p = O.s.party, when = (t) => new Date(t).toLocaleString('en-US', { weekday: 'short', hour: 'numeric', minute: '2-digit' });
    const past = O.s.past.filter((x) => x.kind !== 'wedding').slice(-6).reverse(), tail = past.length ? `<h4>Before</h4>${past.map((x) => `<div class="row"><span>${PARTY[x.kind].icon} ${esc(PARTY[x.kind].name)}, ${x.guests} guests</span><span>${esc(MEDAL(x.score))}</span></div>`).join('')}` : '';
    const nm = (id) => { const c = s.life.contacts()[id]; return esc((c && c.name) || s.name(id)); };
    if (p) { const K = PARTY[p.kind]; return this.head() + `<h3>${K.icon} ${esc(K.name)}${p.state === 'on' ? ' · on now' : ' · ' + esc(when(p.at))}</h3>` + (p.state === 'on' ? `<div class="meter"><i style="width:${Math.round(p.score)}%;background:#ffd24a"></i></div><div class="note">${esc(MEDAL(p.score))} so far. Tap a guest at home to host.</div>${O.todo().map((t) => `<div class="row"><span>${esc(t.k.charAt(0).toUpperCase() + t.k.slice(1))}</span><span>${t.done ? '✓' : t.left + ' to go'}</span></div>`).join('')}` : '') +
      `<h4>Coming</h4><div class="note">${p.yes.map(nm).join(', ') || 'Nobody yet.'}</div>` + (p.no.length ? `<h4>Can't make it</h4><div class="note">${p.no.map(nm).join(', ')}</div>` : '') + `<button class="a" data-do="${p.state === 'on' ? 'partyend' : 'partyoff'}">${p.state === 'on' ? '👋 End it now' : 'Call it off'}</button>` + tail; }
    const kind = this.pk && PARTY[this.pk] ? this.pk : 'house', K = PARTY[kind], sel = this.pg || (this.pg = new Set()), L = this.askable();
    return this.head() + `<h3>🎉 Throw a party</h3><div>${Object.entries(PARTY).map(([k, q]) => `<button class="a" data-do="partykind" data-v="${k}" ${k === kind ? 'disabled' : ''}>${q.icon} ${esc(q.name)}</button>`).join(' ')}</div><div class="note">${K.hours} hours at your place, up to ${K.max} people, ${usd(K.cost)} for food and drink.${K.adult ? ' Eighteen and over.' : ''}</div>` +
      `<h4>Who to ask</h4>` + (L.length ? `<div>${L.map((q) => { const no = K.adult && !O.adult(q.id); return `<button class="a" ${no ? 'disabled' : ''} data-do="partyask" data-v="${esc(q.id)}">${sel.has(q.id) && !no ? '✓ ' : ''}${esc(q.name)}</button>`; }).join(' ')}</div><button class="a" data-do="partyall">Ask everybody</button>` : '<div class="note">Talk to people around the city first. Everybody you meet can be asked.</div>') +
      `<h4>When</h4><button class="a go" data-do="partyset" data-v="0">Right now</button> <button class="a" data-do="partyset" data-v="8">Tonight at 8</button> <button class="a" data-do="partyset" data-v="32">Tomorrow at 8</button>` + tail;
  }
  // everybody he has met or lives with who could come: never the people who work for him (they have their own day)
  askable() { const s = this.sim, home = (s.person(s.me) || {}).home, C = Object.values(s.life.contacts()).filter((c) => !(String(c.id).replace(/^actor:/, '') in PERSONA_GENDER)).map((c) => ({ id: c.id, name: c.name })), F = Object.values(s.s.people).filter((p) => p.id !== s.me && !(p.id in PERSONA_GENDER) && p.home && p.home !== home && !['baby', 'toddler'].includes(p.stage)).map((p) => ({ id: p.id, name: p.name })); return [...F, ...C].filter((x, i, A) => A.findIndex((y) => y.id === x.id) === i).slice(0, 60); }
  // ---------------- fame, and the businesses he owns in the city (Empire City dollars only)
  t_more() { return this.head() + moreView(this); }
  t_fame() {
    const s = this.sim, A = s.stand; if (!A) return ''; const f = A.fame(), mine = A.mine(), till = mine.reduce((a, b) => a + b.till, 0);
    const card = (b) => { const B = BIZ[b.kind], w = b.books.slice(-7), net = w.reduce((a, x) => a + x.net, 0); return `<div class="card">${B.icon} <b>${esc(b.name)}</b> <span class="note">· ${esc(B.name)}${b.open ? '' : ' · closed'}</span><div class="row"><span>Last ${w.length || 0} days</span><b>${net < 0 ? '-' : ''}${usd(Math.abs(net))}</b></div><div class="row"><span>In the till</span><b>${usd(b.till)}</b></div>` +
      `<div class="row"><span>Stock</span><span style="min-width:54%"><div class="meter"><i style="width:${Math.round(b.stock)}%;background:${b.stock > 25 ? '#7ce0a0' : '#ff8a7a'}"></i></div></span></div><div class="row"><span>Name on the street</span><span style="min-width:54%"><div class="meter"><i style="width:${Math.round(b.rep)}%;background:#ffd24a"></i></div></span></div>` +
      `<div class="row"><span>Staff ${b.staff} of ${B.staff}</span><span><button class="a" data-do="biz" data-v="${b.id}|staff|-1">−</button> <button class="a" data-do="biz" data-v="${b.id}|staff|1">+</button></span></div><div class="row"><span>Prices ${Math.round(b.price * 100)}%</span><span><button class="a" data-do="biz" data-v="${b.id}|price|-0.1">−</button> <button class="a" data-do="biz" data-v="${b.id}|price|0.1">+</button></span></div>` +
      `<div><button class="a" data-do="biz" data-v="${b.id}|shift">🧤 Work a shift</button> <button class="a" data-do="biz" data-v="${b.id}|stock">📦 Restock</button> <button class="a" data-do="biz" data-v="${b.id}|ads">📣 Advertise</button> <button class="a" data-do="biz" data-v="${b.id}|open">${b.open ? 'Close up' : 'Open up'}</button> <button class="a" data-do="biz" data-v="${b.id}|sell">Sell · ${usd(A.worth(b))}</button></div></div>`; };
    return this.head() + `<h3>🌟 ${esc(f.word)}</h3><div class="meter"><i style="width:${Math.round(f.part * 100)}%;background:#ffd24a"></i></div><div class="note">${esc(f.liked)}${f.next ? ` · ${Math.ceil(f.next)} to go to “${esc(FAME[f.level + 1][1])}”` : ''}. Good parties, wins, shows and helping people get you known. So does an arrest, the wrong way.</div>` +
      `<h3 style="margin-top:14px">🏪 Your businesses</h3>` + (till ? `<button class="a go" data-do="biz" data-v="|collect">💵 Empty the tills · ${usd(till)}</button>` : '') + (mine.map(card).join('') || '<div class="note">None yet. A food stand is how most people start.</div>') +
      (mine.length < 5 ? `<h4>Open one</h4>${Object.entries(BIZ).sort((a, b) => a[1].price - b[1].price).map(([k, B]) => `<div class="row"><span>${B.icon} ${esc(B.name)} <span class="note">· up to ${B.staff} staff, ${usd(B.rent)} a day rent</span></span><button class="a" ${s.cash(s.me) < B.price ? 'disabled' : ''} data-do="bizopen" data-v="${k}">${usd(B.price)}</button></div>`).join('')}` : '');
  }
  t_settings() {
    const st = this.sim.s.settings;
    return `<h3>⏳ Aging</h3><div class="row"><span>Automatic aging (on a timer)</span><button class="a" data-do="aging" data-v="auto" ${st.aging === 'auto' ? 'disabled' : ''}>On</button></div>
      <div class="row"><span>Manual aging (birthday cakes only)</span><button class="a" data-do="aging" data-v="manual" ${st.aging === 'manual' ? 'disabled' : ''}>On</button></div>
      <h4>Timer speed (automatic)</h4>${[['fast', '1 life day per real hour'], ['normal', '1 life day per real day'], ['slow', '1 life day per real week']].map(([k, l]) => `<button class="a" data-do="speed" data-v="${k}" ${st.speed === k ? 'disabled' : ''}>${l}</button>`).join('')}
      <h4>Life stages</h4>${STAGES.map((x) => `<div class="row"><span>${STAGE_ICON[x.id]} ${esc(x.label)}</span><span>${x.y0}-${x.y1} years · ${x.days === Infinity ? 'for good' : x.days + ' life days'}</span></div>`).join('')}
      <div class="note">Now: <b>${st.aging === 'auto' ? 'automatic, ' + esc(st.speed) : 'manual'}</b>. Manual keeps everyone's age until you give them a cake (Family › tap someone). Pregnancies take two real days either way.</div>`;
  }

  // ---------------- actions
  act(k, v, el) {
    const s = this.sim, w = this.where();
    switch (k) {
      case 'mo': return moreAct(this, v);
      case 'pick': this.sel = v; return this.draw();
      case 'playas': if (!s.canPlay(v)) return this.say({ text: "They can't be played." }); if (s.homeless(v)) { this.toast('First, somewhere to live.', 2600); return this.pickHome(s.person(v).home); } this.close(); return this.playAs && this.playAs(v);
      // the first person of a new household: Create-A-Sim, then somewhere to live
      case 'newhh': return this.newPerson((p) => { const h = s.makeHousehold('', [p]); this.pickHome(h); });
      case 'addto': { const back = this.pick; return this.newPerson((p) => { s.join(v, p); this.toast(`${p.name} joined ${s.householdName(v)}.`, 2600); if (back) this.pickHome(v); else this.show('house'); }); }
      case 'homes': return this.pickHome(v);
      case 'homesback': this.pick = null; return this.draw();
      case 'movein': { const [h, kind] = v.split('|'), first = !(s.s.households[h] || {}).place, r = s.moveIn(h, kind); if (!r.ok) return this.say(r); this.pick = null; this.toast(r.text, 4200); this.close(); return first || (s.person(s.me) || {}).home === h ? this.moveInAs(h, (s.person(s.me) || {}).home === h ? s.me : r.who) : null; }
      case 'more': this.more = this.more === v ? null : v; return this.draw();
      case 'edit': return this.edit(v);
      case 'crewback': if (el.dataset.sure !== '1') { el.dataset.sure = '1'; el.textContent = 'Lose your changes?'; return; } this.crewBack(v); return this.draw();
      case 'near': return this.say({ text: this.near(v) });
      case 'away': return this.say({ text: this.away(v) });
      case 'copy': { const h = (s.person(v) || {}).home; return this.copy(v, (p) => { s.join(h, p); this.show('house'); }); }
      case 'del': if (el.dataset.sure !== '1') { el.dataset.sure = '1'; el.textContent = `Delete ${s.name(v)}?`; return; } return this.say({ text: this.del(v) });
      case 'bankIn': case 'bankOut': return this.say(s.moveMoney(k === 'bankIn' ? 'in' : 'out', (this.$.querySelector('#mvAmt') || {}).value));
      case 'back': this.sel = null; return this.draw();
      case 'cake': return this.say({ text: s.ageUp(v) }, s.save());
      case 'raise': { const [id, what] = v.split('|'); return this.say(s.raise(id, what)); }
      case 'birth': { const [m, where] = String(v).split('|'); const nm = (this.$.querySelector('#bn_' + CSS.escape(m)) || {}).value, g = (this.$.querySelector('#bg_' + CSS.escape(m)) || {}).value; const r = s.haveBaby(m, nm, g, where); return this.fade(where === 'home' ? '🏠 The midwife is here… welcome to the world' : '🏥 Off to Empire General… welcome to the world', 1800, () => { if (r.ok && where !== 'home' && this.maternity) { this.close(); this.maternity(r); } this.say(r); }); }
      case 'asp': s.setAspiration(v); return this.draw();
      case 'apply': return this.say(s.apply(v));
      case 'quit': return this.say(s.quit());
      case 'borrow': return this.say(s.borrow((this.$.querySelector('#loanKind') || {}).value, (this.$.querySelector('#loanAmt') || {}).value));
      case 'trad': { const [id, i] = String(v).split('|'); const c = calendarOn(), h = c.today.find((x) => x.id === id); if (!h || !h.traditions[+i]) return this.draw();
        const L = this.sim.life, k = `${h.y}:${h.id}:${i}`; (L.s.traditions || (L.s.traditions = {}))[k] = Date.now(); L.addMoodlet(h.traditions[+i][1]); L.touch(); L.save(true);
        return this.say({ text: `${h.icon} ${h.traditions[+i][0]}. Happy ${h.name}!` }); }
      case 'cure': { const [id, k] = String(v).split('|'); return this.say(s.days.treat(id, k)); }
      case 'chore': { const r = s.days.doChore(this.hh, v); if (!r.ok) return this.say(r); this.close(); return this.fade(r.text, 1500, () => { s.life.fill && s.life.fill({ energy: -3, hygiene: v === 'bath' || v === 'yard' ? -6 : -2 }, s.days.mess(this.hh).all < .2 ? 'cleanhome' : null); this.say(r); }); }
      case 'partykind': this.pk = v; return this.draw();
      case 'partyask': { const S = this.pg || (this.pg = new Set()); S.has(v) ? S.delete(v) : S.add(v); return this.draw(); }
      case 'partyall': { this.pg = new Set(this.askable().map((q) => q.id)); return this.draw(); }
      case 'partyset': { const kind = this.pk || 'house', now = s.now(), d = new Date(now); let at = now; if (+v) { d.setHours(20, 0, 0, 0); at = d.getTime() + (+v > 24 ? 864e5 : 0); if (at < now) at = now; } const r = s.occ.plan(kind, at, [...(this.pg || [])]); if (r.ok) { this.pg = null; s.occ.tick(); } return this.say(r); }
      case 'partyoff': return this.say(s.occ.cancel());
      case 'partyend': return this.say(s.occ.end());
      case 'bizopen': return this.say(s.stand.open(v));
      case 'biz': { const [id, q, d] = v.split('|'), A = s.stand, b = A.biz(id); if (q === 'collect') return this.say(A.collect()); if (!b) return this.draw(); if (q === 'staff') A.set(id, { staff: b.staff + +d }); else if (q === 'price') A.set(id, { price: Math.round((b.price + +d) * 10) / 10 }); else if (q === 'open') A.set(id, { open: !b.open }); else return this.say(q === 'shift' ? A.shift(id) : q === 'stock' ? A.restock(id) : q === 'ads' ? A.advertise(id) : A.sell(id)); return this.draw(); }
      case 'petdo': { const [id, k] = v.split('|'); return this.say(s.pets.do(id, k)); }
      case 'petname': { const p = s.pets.get(v), n = (document.getElementById('pn_' + v) || {}).value; if (p && n && n.trim()) { p.name = n.trim().slice(0, 24); s.save(); this.toast(`${p.name} it is.`, 2000); } return this.draw(); }
      case 'adopt': { const a = s.pets.shelter().find((x) => x.key === v); if (!a) return this.draw(); return this.say(s.pets.take(a, (document.getElementById('an_' + v) || {}).value)); }
      case 'maid': return this.say(s.days.maid(this.hh));
      case 'bills': return this.say(s.days.payBill(this.hh));
      case 'harvest': { const r = s.days.pick(this.hh, +v); if (r.ok && r.crop && this.harvest) this.harvest(r); if (r.ok && r.crop) s.life.addMoodlet('homegrown'); return this.say(r); }
      case 'wet': return this.say(s.days.water(this.hh));
      case 'funeral': return this.say(s.days.funeral(v, (this.$.querySelector('#fw_' + CSS.escape(v)) || {}).value));
      case 'death': { const o = ['mine', 'all', 'off']; s.days.setDeath(o[(o.indexOf(s.days.s.settings.death) + 1) % 3]); return this.draw(); }
      case 'repay': { const [id, amt] = String(v).split('|'); return this.say(s.repay(id, amt)); }
      case 'work': { if (!s.onShift(w.hour)) return this.toast('Not your shift.'); const r = s.work(w.hour); if (!r.ok) return this.say(r); this.close(); return this.fade('💼 At work…', 2600, () => this.say(r)); }
      case 'crime': { const r = s.crime(v, w.hour, w.mode === 'city' ? w.area : w.mode); this.close(); return this.fade(r.caught ? '🚓 Sirens…' : '🌃 …', r.caught ? 2200 : 1200, () => { this.say(r); if (r.caught && this.jail) this.jail(r.hours); }); }
      case 'bail': return this.say(s.bail());
      case 'crewstart': return this.say(this.gangs().start(v));
      case 'crewadd': { const G = this.gangs().G; G.add(G.his(s.me).id, v); return this.draw(); }
      case 'quitsmoke': this.gangs().H.quit(s.me, v); return this.say({ text: 'Cold turkey. It will be a rough few days.' });
      case 'quithelp': if (!s.spend(s.me, 60)) return this.say({ text: 'Patches are $60.' }); this.gangs().H.quit(s.me, v, 'patch'); return this.say({ text: 'Patches on. That takes the edge off.' });
      case 'patrol': { const r = s.startPatrol(w.hour); if (r.ok && this.patrol) { this.close(); this.patrol(r.crimes); } return this.say(r); }
      case 'goCrime': this.close(); if (this.goCrime) this.goCrime(+v); return;
      case 'endPatrol': if (this.patrol) this.patrol(null); return this.say(s.endPatrol());
      case 'exp': { const r = s.experiment(v); this.close(); return this.fade('🧪 Working in the lab…', 1800, () => this.say(r)); }
      case 'toLab': this.close(); if (this.wayTo) this.wayTo('lab'); return;
      case 'buy': { const [kind, withId] = v.split('|'); return this.say(s.buy(kind, withId || null)); }
      case 'car': return this.say(s.buyCar(v));
      case 'usecar': return this.say(s.useCar(+v));
      case 'drive': this.close(); if (this.drive) this.drive(); return;
      case 'aging': s.setAging(v); s.save(); return this.draw();
      case 'speed': s.setAging(s.s.settings.aging, v); s.save(); return this.draw();
    }
  }
}

// The social menu's extra steps (sim.js): the relationship path, raising a kid, and what Batman and S.T.E.P.H.A.N.I.E. offer.
export function simOptions(sim, life, t) {
  const g = t.gender || PERSONA_GENDER[t.persona || t.id] || (Object.values(life.contacts()).find((c) => c && c.name === t.name) || {}).gender || (sim.person(t.id) || {}).gender;
  const tt = { ...t, gender: g };
  const o = [...sim.romanceOptions(tt)];
  const kid = sim.person(t.id); if (kid && kid.kid) o.push(...sim.raiseOptions(t.id));
  if ((t.persona || t.id) === 'batman') o.push({ label: '🦇 Patrol together', team: 'patrol' });
  if ((t.persona || t.id) === 'stephanie') o.push({ label: '🧪 Run an experiment together', team: 'lab' });
  return { opts: o, target: tt };
}
