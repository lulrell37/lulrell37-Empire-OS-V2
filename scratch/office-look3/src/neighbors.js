// The neighbours' houses (owner, 2026-12-21): every house in the Suburbs has a door he can knock on and a furnished home behind it
// (neighborPlans.js: a floor plan per design), with the people who live there (neighborFolk.js) going about their day in it. One house exists
// at a time: it is built when somebody lets him in and taken down once he has left, so eighteen homes cost nothing while he's outside.
import {HIM} from './centre.js';import * as THREE from 'three';import {lakeView} from './lakeside.js';import {HomeLive} from './homeLive.js';import {surface} from './pbr.js';
import {buildInterior,FILL} from './interior.js';import {place,forget} from './estateProps.js';import {scope,register} from './stream.js';
import {neighborPlan} from './neighborPlans.js';import {household,isHome,hashKey} from './neighborFolk.js';
import {lotKey,DESIGNS} from './houses.js';import {SimBody} from './simBody.js';import {lookSpec,STAGES} from './sim.js';
import {answers,line} from './visit.js';import {USES} from './amenities.js';
export const NB={ox:2500,oz:2000};          // where the open house stands (off the map: Dion's house is at 2100, the garage at 2300)
// A yard round a house that stands off the map (owner, 2026-12-21: the house floated in the sky): a mown lawn out to the hedge line, a paved
// walk from the front door to the edge, so the windows and the cut-away walls look out on a garden, not on nothing. y = just under the floor.
export function yard(ox,oz,{w=70,d=70,door=null,y=-.03}={}){const g=new THREE.Group();g.name='yard';
  const sheet=(name,x0,z0,x1,z1,h,tile)=>{const W=x1-x0,D=z1-z0,geo=new THREE.PlaneGeometry(W,D);geo.rotateX(-Math.PI/2);const uv=geo.attributes.uv;for(let i=0;i<uv.count;i++)uv.setXY(i,uv.getX(i)*W/tile,uv.getY(i)*D/tile);
    const m=new THREE.Mesh(geo,surface(name,{vertexColors:false}));m.position.set(ox+(x0+x1)/2,y+h,oz+(z0+z1)/2);m.receiveShadow=true;g.add(m);};
  sheet('lawn',-w/2,-d/2,w/2,d/2,0,3);
  if(door){const [x,z,dx,dz]=door,L=d/2;if(Math.abs(dz)>=Math.abs(dx)){const z1=dz<0?-L:L;sheet('paving',x-.8,Math.min(z,z1),x+.8,Math.max(z,z1),.012,1.6);}else{const x1=dx<0?-L:L;sheet('paving',Math.min(x,x1),z-.8,Math.max(x,x1),z+.8,.012,1.6);}}
  return g;}
const LAMPS=8,HEAD={child:1.18,teen:1.06};
const WOMEN=['resident1','resident2','resident3','resident4'],HAIRS=['#0f0b08','#1a120c','#24180f','#3a2616','#4a2f1b'],GREY=['#8d8d8d','#a9a6a0','#6f6c68'];
// a neighbour's own body: Create-A-SIM look from their id. Children are built on the boy's body (girls with longer hair), never a
// grown woman's; older people have grey hair
export function bodySpec(p){const h=hashKey(p.id),b=p.kid?'dino':p.gender==='m'?'deandre':WOMEN[h%WOMEN.length];
  const s=lookSpec({...p,stage:p.kid?'child':p.stage,look:undefined}),c=s.colors||{};
  return lookSpec({...p,look:{base:b,face:b,hair:p.kid&&p.gender==='f'?'resident4':b,body:{height:p.kid?1:s.body.height,build:p.kid?1:s.body.build},colors:{skin:c.skin,eyes:c.eyes,hair:p.stage==='elder'?GREY[h%3]:HAIRS[h%5]}}});}
export class Neighbors{
  // h: {scene,homes,amen,world,P,anims(),hour(),day(),camera,labelSprite,rel(person) -> life.rel,later}
  constructor(h){this.h=h;this.open=null;this.g=new THREE.Group();this.g.name='neighbors-folk';this.g.userData.areaShared=true;h.scene.add(this.g);this.lamps=[];
    const slot=new THREE.Group();h.amen.groups['home:nb']=slot;h.scene.add(slot);}
  // every house on the street: its door and who lives there
  // a house somebody he made has moved into: their name on it, and they are the ones inside (main.js owner(key))
  houses(){const L=this.houses0(),o=this.h.owners?this.h.owners():null,v=o?o.v:'';if(L!==this._oL||v!==this._ov){this._oL=L;this._ov=v;for(const q of L){const w=o&&o.by[q.key];if(!q.H0)q.H0=q.H;q.H=w||q.H0;q.owned=!!w;q.name=q.H.title;}}
    if(o)for(const q of L)if(q.owned&&o.by[q.key])q.H=o.by[q.key];return L;}
  houses0(){const W=[this.h.world.homes,this.h.world.lakeHomes].filter(Boolean),v=W.map(N=>N.version).join();if(!W.length)return [];if(this._v===v&&this._list)return this._list;this._v=v;
    return this._list=W.flatMap(N=>N.placed.filter(p=>p.door).map(p=>{const l=p.lot,key=lotKey(l),d=DESIGNS.find(q=>q.id===p.design)||{},ux=Math.sin(l.yaw),uz=Math.cos(l.yaw),[x,z]=p.door;
      const nn=this.h.world.nav.nearest(x+ux*1.5,z+uz*1.5,12)||[x+ux*1.5,z+uz*1.5],wx=Math.abs(uz)*.75+.3,wz=Math.abs(ux)*.75+.3;
      const H=household(key,d.beds||(l.fixed?4:3),l.fixed?l.no:N.lots.indexOf(l));return {k:'nb',area:N.area,key,design:p.design,name:H.title,x,z,r:2.4,go:nn,box:[x-wx,0,z-wz,x+wx,2.7,z+wz],yaw:l.yaw,ux,uz,H};}));}
  find(key){return this.houses().find(q=>q.key===key);}
  // who is in, as visit.js wants them
  members(it){const {hour,day,rel}=this.h;return it.H.people.map(p=>({id:p.id,name:p.name,stage:p.stage,home:isHome(p,hour(),day()),rel:rel(p),p}));}
  // he knocked: who comes, and what they say (nobody ever turns him away)
  answer(it){const w=answers(this.members(it));return {who:w,text:(w?w.name+': ':'')+line(w,this.h.hour())};}
  // build the house behind that door; the caller then walks him in (main.js enterHome('nb'))
  build(it,who){this.close();const {scene,homes,amen}=this.h,plan=neighborPlan(it.design,hashKey(it.key)),lamps=this.lamps;let home=null;
    const drop=scope(()=>{home=buildInterior(scene,plan,{...NB,area:it.area||'suburbs',exit:{x:it.go[0],z:it.go[1],yaw:it.yaw}});
      const X=x=>NB.ox+x,Z=z=>NB.oz+z,q=[];plan.floors.forEach((f,i)=>{const F=home.floors[i];for(const b of f.blocks)F.nav.block(X(b[0]),Z(b[1]),X(b[2]),Z(b[3]),0);for(const t of f.items)q.push([F.furniture,t.key,X(t.x),F.y+t.y,Z(t.z),t.yaw,t.fit]);});
      if(!this.h.sim)for(const a of q)place(...a);
      it.uses=plan.floors.flatMap((f,fi)=>f.uses.map(u=>({k:'use',use:u.use,name:u.label,x:X(u.x),z:Z(u.z),r:1.4,go:[X(u.go[0]),Z(u.go[1])],area:'home:nb',floor:fi,box:[X(u.box[0]),u.box[1],Z(u.box[2]),X(u.box[3]),u.box[4],Z(u.box[5])]})));});
    amen.spots.push(...it.uses);
    // what he changed in this house in build mode (homeLive.js); it stands the furniture, his changes in
    let edits=null;if(this.h.sim){edits=new HomeLive({key:'nb:'+it.key,id:'nb',home,plan,items:plan.floors.map(f=>f.items),name:it.H.title,amen,sim:this.h.sim(),uses:it.uses});scope(()=>edits.fillAll());}
    // always the same number of lamps, whatever the house or the floor (a different number makes every material compile again = a hitch):
    // they go to the biggest rooms of the floor he's looking at
    for(const f of home.floors){for(const l of f.lights)l.removeFromParent();f.lights=[];}home.lights=[];
    while(lamps.length<LAMPS){const l=new THREE.PointLight(0xffe2bd,0,10,1.6);lamps.push(l);}const lg=new THREE.Group();lg.name='nb-lamps';for(const l of lamps)lg.add(l);home.root.add(lg);
    const aim=()=>{const f=home.floors[home.viewFloor],R=f.rooms.filter(r=>!r.void&&r.lamp!==false).sort((a,b)=>(b.x1-b.x0)*(b.z1-b.z0)-(a.x1-a.x0)*(a.z1-a.z0));
      lamps.forEach((l,i)=>{const r=R[i];if(!r){l.intensity=0;return;}const w=r.x1-r.x0,d=r.z1-r.z0;l.intensity=FILL*(r.lamp||(w*d>30?13:8));l.distance=Math.max(4.5,Math.max(w,d)*1.6);l.position.set(X_(r),f.y+f.h-.35,Z_(r));});};
    const X_=r=>NB.ox+(r.x0+r.x1)/2,Z_=r=>NB.oz+(r.z0+r.z1)/2,r0=home.refresh;home.refresh=function(){const f=r0.call(home);aim();return f;};if(it.H.title)home.own=!!it.owned;
    if(it.design.startsWith('lk_'))lakeView(home.root);else home.root.add(yard(NB.ox,NB.oz,{door:[plan.door[0],plan.door[1],0,1]}));
    home.title=it.H.title;homes.nb=home;home.refresh();const photos=scope(()=>register(home.root));   // the floors' photos (stream.js register: the start set was registered long ago)
    this.open={it,home,plan,drop,photos,folk:[],gone:0};this.move(it,who);return home;}
  // the people who are in: they walk about, cook, watch TV; whoever opened the door is in the hall, facing him
  move(it,who){const O=this.open,{home}=O,fl=home.floors;let i=0;for(const m of this.members(it)){if(!m.home)continue;const p=m.p,st=STAGES.find(s=>s.id===p.stage)||STAGES[4],greet=who&&who.id===p.id;
      const f=greet||!p.kid||fl.length<2?0:1,nav=fl[f].nav;let at;if(greet)at=nav.nearest(home.spawn.x,home.spawn.z-1.9,12);else{const s=O.it.uses.filter(u=>u.floor===f),u=s[(hashKey(p.id)+i)%Math.max(1,s.length)];at=u&&nav.nearest(u.go[0],u.go[1],12);}
      at=at||nav.nearest(home.spawn.x,home.spawn.z,30)||[home.spawn.x,home.spawn.z];
      const fig=new THREE.Group();fig.name='neighbor-'+p.id;const lab=this.h.labelSprite(p.name.toUpperCase(),p.gender==='f'?'#ffc2da':'#a8d8ff','',.5);lab.position.y=2.1*st.scale+.15;fig.add(lab);this.g.add(fig);
      const e={id:p.id,name:p.name,role:p.job,gender:p.gender==='f'?'female':'male',kid:p.kid,lines:p.lines,stage:p.stage,scale:st.scale,fig,lab,x:at[0],z:at[1],yaw:greet?0:Math.random()*6.28,floor:f,mode:'home',home:'nb',speed:p.stage==='elder'?.8:1.1,path:null,wait:greet?7:1+Math.random()*5,busy:null,body:null};O.folk.push(e);i++;
      const an=this.h.anims();if(!an)continue;const b=new SimBody(p.spec||bodySpec(p),an,{casual:true});b.init().then(q=>{if(this.open!==O){q.dispose();return;}fig.add(q.group);e.body=q;}).catch(x=>{console.warn('neighbor body failed',p.id,x&&x.message);e.missing=true;fig.visible=false;});}}
  // something to do on their floor: at the stove, the sink, the fridge, on the couch in front of the TV; or just another spot in the house
  next(e){const O=this.open,F=O.home.floors[e.floor],nav=F.nav,go=(x,z,then)=>{const pa=nav.path(e.x,e.z,x,z);if(!pa||!pa.length)return false;e.path=pa;e.then=then;return true;};
    const L=O.it.uses.filter(u=>u.floor===e.floor&&['stove','fridge','sink','nap'].includes(u.use)&&!(e.kid&&u.use==='stove')&&!O.folk.some(o=>o!==e&&((o.busy&&o.busy.u===u)||o.claim===u)));
    if(L.length&&Math.random()<.65){const u=L[Math.floor(Math.random()*L.length)],pl=(USES[u.use]||{}).play||{};e.claim=u;
      if(go(u.go[0],u.go[1],()=>{e.claim=null;const sit=u.use==='nap',t=sit?18+Math.random()*30:7+Math.random()*9;e.yaw=Math.atan2(u.x-e.x,u.z-e.z);e.busy={u,t,n:t,sit,act:sit?null:u.use==='stove'?'cook':pl.act||'use',from:[e.x,e.z]};
          if(sit){const k=.26;e.x=u.x+(u.go[0]-u.x)*k;e.z=u.z+(u.go[1]-u.z)*k;e.yaw=Math.atan2(u.go[0]-u.x,u.go[1]-u.z);}}))return;}
    const R=F.rooms.filter(r=>!r.void);for(let k=0;k<8;k++){const r=R[Math.floor(Math.random()*R.length)],x=NB.ox+r.x0+.5+Math.random()*(r.x1-r.x0-1),z=NB.oz+r.z0+.5+Math.random()*(r.z1-r.z0-1);if(nav.at(x,z)&&go(x,z,()=>{e.wait=3+Math.random()*7;}))return;}e.wait=2;}
  stand(e){e.claim=null;if(!e.busy)return;if(e.busy.sit){e.x=e.busy.from[0];e.z=e.busy.from[1];}e.busy=null;}
  update(dt){const O=this.open;if(!O)return;const {P,camera}=this.h,here=P.mode==='home'&&P.home==='nb';
    if(!here){for(const e of O.folk)e.fig.visible=false;if((O.gone+=dt)>2.5)this.close();return;}O.gone=0;const top=O.home.viewFloor;
    for(const e of O.folk){const vis=!e.missing&&e.floor<=top;e.fig.visible=vis;const near=e.floor===O.home.floor&&Math.hypot(P.x-e.x,P.z-e.z)<2.2,held=e.talkingTo||(e.wait>12);
      if(e.busy){if(e.busy.sit&&(near||held)){}else if(!e.busy.sit&&held)this.stand(e);if(e.busy&&(e.busy.t-=dt)<=0){this.stand(e);e.wait=.6+Math.random()*2;}}
      else if(near||held){e.path=null;e.yaw=Math.atan2(P.x-e.x,P.z-e.z);e.wait=Math.max(0,e.wait-dt);}
      else if(e.path&&e.path.length){const t=e.path[0],dx=t[0]-e.x,dz=t[1]-e.z,d=Math.hypot(dx,dz);if(d<.12)e.path.shift();else{const s=Math.min(d,e.speed*dt);e.x+=dx/d*s;e.z+=dz/d*s;const w=Math.atan2(dx,dz);let q=((w-e.yaw+Math.PI)%(2*Math.PI)+2*Math.PI)%(2*Math.PI)-Math.PI;e.yaw+=q*Math.min(1,dt*9);}
        if(!e.path.length){const f=e.then;e.path=null;e.then=null;if(f)f();}}
      else if((e.wait-=dt)<=0)this.next(e);
      e.y=O.home.floors[e.floor].y;if(!vis)continue;e.fig.position.set(e.x,e.y,e.z);e.fig.rotation.y=e.yaw;const b=e.body;if(!b)continue;b.group.scale.setScalar(e.scale);b.setLook({head:HEAD[e.stage]||1});b.lod(HIM.distanceTo(e.fig.position));
      const B=e.busy;b.setPose({moving:!!(e.path&&e.path.length),speed:e.speed,talk:near&&!B,sit:!!(B&&B.sit),act:B&&B.act||null,actN:B?B.n:0,gesture:null},dt);}}
  // for taps and the swinging doors
  pickables(){const O=this.open;return O?O.folk.filter(e=>e.fig.visible&&e.floor===O.home.viewFloor).map(e=>({k:'actor',p:e,x:e.x,z:e.z,y:e.y||0,r:.5,h:2*e.scale})):[];}
  at(){const O=this.open;return O?O.folk.filter(e=>e.floor===O.home.floor).map(e=>[e.x,e.z]):[];}
  // where a save should put him: outside this door (the inside only exists while he's in it)
  outside(){const e=this.open&&this.open.home.exit;return e?{mode:'city',x:e.x,z:e.z,yaw:e.yaw,home:'tarell',floor:0}:null;}
  // take it down: furniture zones, tap spots, bodies, walls
  close(){const O=this.open;if(!O)return;this.open=null;const {amen,homes,scene}=this.h;if(O.home.edits)O.home.edits.close();O.photos();O.drop();
    for(const u of O.it.uses){const i=amen.spots.indexOf(u);if(i>=0)amen.spots.splice(i,1);}
    for(const e of O.folk){if(e.body)e.body.dispose();e.lab.material.map&&e.lab.material.map.dispose();e.lab.material.dispose();e.fig.removeFromParent();}
    for(const f of O.home.floors){forget(f.furniture);f.furniture.removeFromParent();}for(const l of this.lamps)l.removeFromParent();
    O.home.root.traverse(o=>{if(o.isMesh)o.geometry.dispose();});scene.remove(O.home.root);if(homes.nb===O.home)delete homes.nb;}
}
