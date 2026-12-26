// Everyone in the game can be played (owner, 2026-12-24: "every character should be playable in my households. separate from who ive played and every person in the
// game"). The Households panel has three parts: the households, the people he has played, and everyone in the game (this list): his team, Gotham, the people of the
// other places, family with no house of their own, the townspeople and every neighbour behind a door.
// One of them being played gets a body like the one they have in the world, starts where they are standing, and the world's own copy of them is put away meanwhile.
const G=g=>g==='female'||g==='f'?'f':'m';
export class Cast{
  // h: {sim(), PERSONAS, order, office, avatars, walkers, places, residents(), crowd, identity(p), neighbors, gender, skip:Set}
  constructor(h){this.h=h;this.v='';this.map=new Map();this.hidden=[];}
  // the list, made again when the neighbours' houses or the people on record change
  list(){const h=this.h,s=h.sim(),houses=h.neighbors.houses(),v=houses.length+'|'+houses.filter(q=>q.owned).map(q=>q.key).join()+'|'+(h.made?h.made().map(s=>s.id+(s.edited||0)).join():'')+'|'+(h.residents()?h.residents().list.length:0)+'|'+Object.keys(s.s.people).length;if(this._l&&v===this.v)return this._l;
    this.v=v;const M=this.map=new Map(),add=(id,name,group,o)=>{if(!M.has(id))M.set(id,{id,name,group,...o});};
    // the people he made in Create-A-Sim (owner, 2026-12-26: "i was able to creat sim but i cant play as them"): their own body, from where they stand
    for(const s of h.made?h.made():[])add(s.id,s.name,'People you made',{gender:G(s.look&&s.look.sex),stage:s.look&&s.look.child?'child':({adult:'adult',elder:'elder'})[s.who&&s.who.age]||'youngadult',made:s,now:()=>{const f=h.madeFig(s.id);return f?[f]:[];},at:()=>s.placed||h.spot()});
    for(const id of h.order){const p=h.PERSONAS[id],f=h.office.figs[id];if(p&&f)add(id,p.name,'Your team',{gender:h.gender[id],look:{skin:p.skin,hair:p.hair},figs:[f],at:()=>({mode:'office',x:f.position.x,z:f.position.z,yaw:f.rotation.y})});}
    for(const [k,f] of h.avatars)add(k,h.nameOf(k),'Your team',{gender:h.gender[k],look:{},figs:[f],at:()=>({mode:'office',x:f.position.x,z:f.position.z,yaw:f.rotation.y})});
    for(const w of h.walkers.list){const id=w.persona||w.id;add(id,w.name||h.nameOf(id),'Your team',{gender:h.gender[id],look:w.fig.userData.look||{},figs:[w.fig],at:()=>({mode:'office',x:w.x,z:w.z,yaw:w.yaw||0})});}
    for(const a of h.places.actors||[]){if(/^stephanie_|^batman_cave$/.test(a.id)){const e=M.get(a.id.replace(/_.*/,''));if(e)e.figs.push(a.fig);continue;}
      const at=()=>a.home?{mode:'home',home:a.home,floor:a.floor||0,x:a.x,z:a.z,yaw:a.yaw||0}:{mode:a.mode==='cave'?'cave':'city',x:a.x,z:a.z,yaw:a.yaw||0};
      add(a.id,a.name,a.home==='wayne'||a.mode==='cave'||a.id==='batman'?'Gotham':a.id==='doom'?'Latveria':a.home==='lab'||a.home==='mansion'?"S.T.E.P.H.A.N.I.E.'s house and lab":'Around the map',{gender:h.gender[a.id],look:a.fig.userData.look||{},figs:[a.fig],at,role:a.role});}
    for(const a of h.places.actors||[])if(a.id==='batman_cave'&&M.has('batman'))M.get('batman').figs.push(a.fig);
    for(const p of Object.values(s.s.people)){if(!p||p.home||M.has(p.id)||/^(npc:|nb_)/.test(p.id)||h.residents()&&h.residents().list.some(r=>r.id===p.id))continue;add(p.id,p.last&&!p.name.includes(p.last)?p.name+' '+p.last:p.name,'Family and people you know',{gender:p.gender,stage:p.stage});}
    if(h.residents())for(const r of h.residents().list)add(r.id,r.name,'Around town',{gender:G(r.gender),figs:[r.fig],at:()=>({mode:'city',x:r.x,z:r.z,yaw:r.yaw||0}),role:r.role});
    for(const c of h.crowd.list){const q=h.identity(c);add(q.id,q.name,'Around town',{gender:G(q.gender),look:{skin:c.skin},at:()=>({mode:'city',x:c.x,z:c.z,yaw:c.yaw||0}),role:q.job,crowd:c});}
    for(const it of houses)if(!it.owned)for(const p of it.H.people)add(p.id,p.name+' '+p.last,it.H.title,{gender:p.gender,stage:p.stage,nb:p,at:()=>({mode:'city',x:it.go[0],z:it.go[1],yaw:it.yaw}),role:p.job});
    return this._l=[...M.values()];}
  get(id){this.list();return this.map.get(id)||null;}
  // a record in the life sim, made the first time they are played (needs, money, skills, a life of their own from then on)
  person(id){const s=this.h.sim(),p=s.person(id),e=p&&!/^sim/.test(id)?null:this.get(id);if(p){if(e&&e.made)p.name=e.name;return p;}if(!e)return null;const n=e.made&&s.settle?s.settle(id,e.name,e.gender,e.stage):s.adopt(id,e.name,e.gender);if(n){if(e.stage)n.stage=e.stage;n.inGame=1;if(!e.made)s.s.cash[id]=s.s.cash[id]??500;}return n;}   // $500 to start with, like him and Dion
  // while he is them, the world's own copy of them is put away (made too small to see, their own code goes on moving it)
  tick(me){const e=this.map.get(me)||(this.h.sim().s.people[me]?this.get(me):null),want=e&&(e.now?e.now():e.figs)||[];for(const q of this.hidden)if(!want.includes(q.f))q.f.scale.copy(q.s);this.hidden=this.hidden.filter(q=>want.includes(q.f));
    for(const f of want){let q=this.hidden.find(q=>q.f===f);if(!q)this.hidden.push(q={f,s:f.scale.clone()});f.scale.setScalar(1e-4);}}
}
