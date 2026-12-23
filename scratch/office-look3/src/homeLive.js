// A home he has changed in build mode, made real: homeEdit.js has the sums, this keeps the 3D home in step with them. One per home (home.edits). It stands the
// furniture where he left it (every time a home refills), redraws walls and floors, keeps the walking map right, moves the places things are used from with
// the things themselves, and saves it all in the game save (sim.s.homeEdit[key]).
import {stand,forget} from './estateProps.js';import {scope,register} from './stream.js';import * as H from './homeEdit.js';import {stairEnds} from './interior.js';
const clone=o=>JSON.parse(JSON.stringify(o)),same=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
export class HomeLive{
  // o: {key (its name in the save), id (homes[id]), home, plan, items: per floor [{key,x,z,yaw,y,fit}], amen, sim, uses (a neighbour's own list of spots)}
  constructor(o){Object.assign(this,o);const {home,plan}=this,ox=home.ox,oz=home.oz,n=home.floors.length;home.edits=this;
    this.fl=home.floors.map((f,i)=>{const seen={},N=f.nav,P=plan.floors[i];const base=this.items[i].map(t=>{let id=H.pieceId(t.key,t.x,t.z,t.y||0);if(seen[id])id+='#'+(++seen[id]);else seen[id]=1;return {id,key:t.key,x:t.x,z:t.z,yaw:t.yaw||0,y:t.y||0,...(t.fit?{fit:t.fit}:{})};});
      const stairs=(P.stairs||[]).map(S=>stairEnds(S).span),starts=[];if((home.spawn.floor||0)===i)starts.push([home.spawn.x-ox,home.spawn.z-oz]);if(home.stairPoints)for(const s of home.stairPoints())if(s.floor===i)starts.push([s.go[0]-ox,s.go[1]-oz]);
      return {base,stairs,starts,G:{x0:N.x0-ox,z0:N.z0-oz,cell:N.cell,w:N.w,h:N.h},rooms0:P.rooms,walls0:P.walls||[],shell0:f.bare,full0:N.walk.slice(),recs:new Map(),in:false,drawn:null};});
    // where things are used from, and the piece each belongs to
    this.spots=[];const L=this.uses||this.amen.spots.filter(s=>s.area==='home:'+this.id),own=(s,fi)=>{const q={...s,x:s.x-ox,z:s.z-oz,go:s.go&&[s.go[0]-ox,s.go[1]-oz],box:s.box&&[s.box[0]-ox,s.box[1],s.box[2]-oz,s.box[3]-ox,s.box[4],s.box[5]-oz]},p=H.ownerOf(this.fl[fi].base,q);return {s,fi,q,owner:p?p.id:null};};
    for(const s of L)if(s.floor!=null&&s.floor<n)this.spots.push(own(s,s.floor));for(const k of ['bed','pc'])if(home[k])this.spots.push({...own({...home[k],k},home[k].floor||0),s:home[k],home:k});this.made=new Map();
    this.E=this.read();if(this.E)for(let i=0;i<n;i++)this.apply(i,true);else this.E={floors:{}};}
  read(){const e=(this.sim.s.homeEdit||{})[this.key];return e?clone(e):null;}
  save(){const s=this.sim.s;s.homeEdit=s.homeEdit||{};if(Object.values(this.E.floors).some(f=>f&&Object.keys(f).length))s.homeEdit[this.key]=clone(this.E);else delete s.homeEdit[this.key];this.sim.save();}
  // a save from another device came in
  sync(){const e=this.read()||{floors:{}};if(!same(e,this.E))this.set(e);}
  e(fi){return this.E.floors[fi]||{};}
  pieces(fi,e=this.e(fi)){return H.pieces(this.fl[fi].base,e);}
  plan2(fi,e=this.e(fi)){const L=this.fl[fi];return {rooms:e.rooms||L.rooms0,walls:e.walls||L.walls0,h:this.home.floors[fi].h};}
  // ---- furniture in the room
  put(fi,p){const {home}=this,f=home.floors[fi],R=this.fl[fi].recs;let rec=null;const drop=scope(()=>{rec=stand(f.furniture,p.key,home.ox+p.x,f.y+p.y,home.oz+p.z,p.yaw,p.fit);});if(p.dye)rec.dye(p.dye);R.set(p.id,{rec,drop,p});return rec;}
  move(fi,p){const r=this.fl[fi].recs.get(p.id);if(!r)return;r.p=p;r.rec.move(this.home.ox+p.x,this.home.floors[fi].y+p.y,this.home.oz+p.z,p.yaw);}
  take(fi,id){const R=this.fl[fi].recs,r=R.get(id);if(!r)return;R.delete(id);r.drop();r.rec.remove();}
  fill(fi){const L=this.fl[fi];if(!L.in){L.in=true;for(const p of this.pieces(fi))this.put(fi,p);}return()=>{L.in=false;for(const r of L.recs.values())r.drop();L.recs.clear();};}   // the home's own builder clears the group
  fillAll(){let n=0;this.fl.forEach((L,i)=>{if(!L.in){this.fill(i);n+=L.recs.size;}});return n;}
  // ---- make floor fi what its edits say
  apply(fi,first){const L=this.fl[fi],e=this.e(fi),f=this.home.floors[fi],want=e.rooms?JSON.stringify([e.rooms,e.walls]):null;
    if(want!==L.drawn){L.drawn=want;const F=this.plan2(fi);this.home.redraw(fi,{rooms:F.rooms,walls:F.walls});if(L.photos)L.photos();L.photos=scope(()=>register(f.group));}
    const now=this.pieces(fi);if(L.in){const at=new Map(now.map(p=>[p.id,p]));for(const id of [...L.recs.keys()])if(!at.has(id))this.take(fi,id);
      for(const p of now){const r=L.recs.get(p.id);if(!r)this.put(fi,p);else{this.move(fi,p);r.rec.dye(p.dye);}}}
    f.nav.walk.set(this.walk(fi,e,f.bare));this.useSpots(fi,now);if(!first)this.home.refresh();}
  walk(fi,e,shell){const L=this.fl[fi];return H.walkMap(L.G,{shell0:L.shell0,full0:L.full0,shell},L.base,this.pieces(fi,e));}
  // ---- the places things are used from. where(): each one's {id,name,x,z,go,box} in plan metres with these pieces, or gone
  where(fi,now){const L=this.fl[fi],at=new Map(now.map(p=>[p.id,p])),b0=new Map(L.base.map(p=>[p.id,p])),out=[];
    this.spots.forEach((S,i)=>{if(S.fi!==fi)return;const p=S.owner&&at.get(S.owner),b=S.owner&&b0.get(S.owner);if(S.owner&&!p)return out.push({i,gone:true});
      out.push({i,name:S.q.name||(S.home==='bed'?'Bed':'Computer'),...(p&&(p.x!==b.x||p.z!==b.z||p.yaw!==b.yaw||p.y!==b.y)?H.carrySpot(S.q,b,p):{x:S.q.x,z:S.q.z,go:S.q.go||[S.q.x,S.q.z],box:S.q.box})});});
    for(const p of now)if(!b0.has(p.id)){const u=H.useSpot(p);if(u)out.push({made:p.id,...u});}return out;}
  useSpots(fi,now){const {home,amen}=this,ox=home.ox,oz=home.oz,W=u=>({x:u.x+ox,z:u.z+oz,go:u.go&&[u.go[0]+ox,u.go[1]+oz],box:u.box&&[u.box[0]+ox,u.box[1],u.box[2]+oz,u.box[3]+ox,u.box[4],u.box[5]+oz]}),lists=[amen.spots,...(this.uses?[this.uses]:[])],
      on=s=>{for(const l of lists)if(!l.includes(s))l.push(s);},off=s=>{for(const l of lists){const i=l.indexOf(s);if(i>=0)l.splice(i,1);}},keep=new Set();
    for(const u of this.where(fi,now)){if(u.made){keep.add(u.made);let s=this.made.get(u.made);if(!s)this.made.set(u.made,s={k:'use',use:u.use,name:u.name,r:1.4,area:'home:'+this.id,floor:fi});Object.assign(s,W(u));on(s);continue;}
      const S=this.spots[u.i];if(u.gone){if(S.home)home[S.home]=null;else off(S.s);continue;}Object.assign(S.s,W(u));if(S.home)home[S.home]=S.s;else on(S.s);}
    for(const [id,s] of this.made)if(s.floor===fi&&!keep.has(id)){off(s);this.made.delete(id);}}
  // ---- would these edits shut anybody in or out? null, or why not
  shut(fi,e){const L=this.fl[fi],f=this.home.floors[fi],F=this.plan2(fi);if(!L.starts.length)return null;const was=new Map(this.where(fi,this.pieces(fi)).filter(u=>!u.gone).map(u=>[u.made||u.i,u])),uses=this.where(fi,this.pieces(fi,e)).filter(u=>!u.gone).map(u=>({name:u.name,go:u.go,was:(was.get(u.made||u.i)||u).go}));
    return H.cutOff(L.G,F,f.nav.walk,this.plan2(fi,e),this.walk(fi,e,f.bare),L.starts,uses);}
  // all the edits at once (undo, a save from elsewhere)
  set(E){const old=this.E;this.E=clone(E);this.fl.forEach((L,i)=>{if(!same(old.floors[i]||{},this.e(i)))this.apply(i);});}
  close(){for(const L of this.fl){for(const r of L.recs.values())r.drop();L.recs.clear();if(L.photos)L.photos();}for(const s of this.made.values()){const i=this.amen.spots.indexOf(s);if(i>=0)this.amen.spots.splice(i,1);}}
}
// the edits with one floor's part changed; empty parts left out, so an untouched home leaves nothing in the save
export function withFloor(E,fi,ch){const n=clone(E),f={...(n.floors[fi]||{}),...clone(ch)};for(const k in f)if(f[k]==null||Array.isArray(f[k])&&!f[k].length||!Array.isArray(f[k])&&typeof f[k]==='object'&&!Object.keys(f[k]).length)delete f[k];if(Object.keys(f).length)n.floors[fi]=f;else delete n.floors[fi];return n;}
export function place1(e,base,p){const r=v=>Math.round(v*1000)/1000,b=base.find(q=>q.id===p.id);if(b){const m={...(e.move||{})};if(b.x===p.x&&b.z===p.z&&b.yaw===p.yaw&&b.y===p.y)delete m[p.id];else m[p.id]=[r(p.x),r(p.z),r(p.yaw),r(p.y)];return {...e,move:m,gone:(e.gone||[]).filter(i=>i!==p.id)};}
  const a=(e.add||[]).filter(q=>q.id!==p.id);a.push({id:p.id,key:p.key,x:r(p.x),z:r(p.z),yaw:r(p.yaw),y:r(p.y),...(p.fit?{fit:p.fit}:{})});return {...e,add:a};}
// a piece in another colour (null = its own)
export function dye1(e,id,hex){const d={...(e.dye||{})};if(hex)d[id]=hex;else delete d[id];return {...e,dye:d};}
export function drop1(e,base,id){if(e.dye&&e.dye[id])e=dye1(e,id,null);const m={...(e.move||{})};delete m[id];return base.some(b=>b.id===id)?{...e,move:m,gone:[...(e.gone||[]).filter(i=>i!==id),id]}:{...e,add:(e.add||[]).filter(q=>q.id!==id)};}
