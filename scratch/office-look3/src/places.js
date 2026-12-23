import {gesturePose} from './gestures.js';
// The places outside the Empire office (Mr. Burrus 2026-12-11): Abraham's chapel, Wayne Manor + Batcave (Batman), Latveria (Doom),
// and the people of S.T.E.P.H.A.N.I.E.'s house and lab (Stephanie, Malaysia, Spock, an alien, two clones, robots), who live inside homes (stephHome.js). Batman, Abraham and Doom are not office staff.
import * as THREE from 'three';
import {Nav,clamp,rng} from './util.js';
import {Kit,materials,deco} from './kit.js';
import {buildChapel,buildWayne,buildCave,LY,CHAPEL,CHAPEL_W,CHAPEL_SHIFT,WAYNE,WAYNE_W,WAYNE_SHIFT,CAVE,CAVE_W} from './places_a.js';
import {buildStephPeople,buildLatveria,LATV,LATV_SHIFT,KEEP,KEEP_W} from './places_b.js';import {HILLS_SHIFT} from './hills.js';
export {LY,CHAPEL,CHAPEL_W,CHAPEL_SHIFT,WAYNE,WAYNE_W,WAYNE_SHIFT,CAVE,CAVE_W,LATV,LATV_SHIFT,KEEP,KEEP_W,HILLS_SHIFT};
export const PLACE_PERSONAS=['abraham','batman','doom'];   // live outside the office

// a nav seen from a building laid out in its own frame: every spot it marks is moved by (dx, dz) onto the real nav
function shiftNav(nav,dx,dz){return {block:(xa,za,xb,zb,v)=>nav.block(xa+dx,za+dz,xb+dx,zb+dz,v),at:(x,z)=>nav.at(x+dx,z+dz),cell:nav.cell,
  path:(a,b,c,d,...r)=>{const q=nav.path(a+dx,b+dz,c+dx,d+dz,...r);return q&&q.map(v=>[v[0]-dx,v[1]-dz]);},nearest:(x,z,m)=>{const q=nav.nearest(x+dx,z+dz,m);return q&&[q[0]-dx,q[1]-dz];},
  ix:x=>nav.ix(x+dx),iz:z=>nav.iz(z+dz),jz:z=>nav.jz(z+dz),walk:nav.walk,w:nav.w,h:nav.h,get x0(){return nav.x0-dx;},get z0(){return nav.z0-dz;}};}
export function buildPlaces(scene,world,mobile,{makeFigure,labelSprite,homes={}}){
  const M=materials(world.winMats);
  const gCity=new THREE.Group(),gCave=new THREE.Group();gCave.position.y=LY;gCave.visible=false;scene.add(gCity,gCave);
  // someone who lives inside a home stands in that floor's own group: they show and hide with it
  const inHome=new Map(),homeGroup=(id,f)=>{const k=id+':'+f;let g=inHome.get(k);if(!g){const F=homes[id].floors[f];g=new THREE.Group();g.name='people-'+k;g.position.y=F.y;g.visible=false;g.userData.home=id;g.userData.floor=f;F.group.add(g);inHome.set(k,g);}return g;};
  const actors=[],tags=[],anim=[],bots=[],guards=[];let curMode='city';
  const hooks={};const shared={hooks,labelSprite,gCity,gCave,gWayne:gCity,tags,anim,bots,guards,mode:()=>curMode,
    sprite(txt,x,y,z,color='#ffd24a',s=1.1,parent=gCity){const l=labelSprite(txt,color,'',parent===gCity?s:s*1.7);l.position.set(x,y,z);parent.add(l);return l;},
    person:o=>{const f=makeFigure(o);f.userData.look={skin:o.skin,hair:o.hair};return f;},mkNav:(x0,z0,w,h,cell)=>new Nav(x0,z0,w,h,cell),
    actor(a){if(a.at){const s=homes[a.at[0]].at(a.at[1]);Object.assign(a,{mode:'home',home:a.at[0],floor:s.floor,x:s.x,z:s.z,yaw:s.yaw});}const grp=a.home?homeGroup(a.home,a.floor):a.mode==='cave'?gCave:gCity;a.group=grp;a.persona=a.persona||a.id.replace(/_.*/,'');a.fig.position.set(a.x,0,a.z);a.fig.rotation.y=a.yaw;grp.add(a.fig);a.y=a.home?grp.position.y:a.mode==='city'?0:LY;actors.push(a);return a;},
    bot(b){const s=homes[b.home].at(b.k),g=homeGroup(b.home,s.floor);Object.assign(b,{x:s.x,z:s.z,path:null,nav:homes[b.home].floors[s.floor].nav,group:g});b.m.position.set(b.x,0,b.z);g.add(b.m);bots.push(b);}};
  const kit=()=>new Kit(M);
  const out={M,actors,tags,bots,guards,gCity,gCave,places:{},CHAPEL_SHIFT,WAYNE_SHIFT,HILLS_SHIFT,LATV_SHIFT};
  // ---- ground level, all on the world's own nav, so they can be walked to
  let K=kit();let c={...shared,K,nav:world.nav};
  // a place on its own lot (places_a.js *_SHIFT): built by its builder in its own numbers, in a group moved there, its walls on a nav
  // moved the same way, its people put down at the real spot, its spots handed back moved
  const lot=(name,sh,parent,base,mk)=>{const {dx,dz}=sh,g=new THREE.Group();g.name=name+'-lot';g.position.set(dx,0,dz);g.userData.shift={dx,dz};parent.add(g);
    const Kl=kit();Kl.shift=sh;const cc={...shared,K:Kl,gCity:g,gWayne:g,gCave:g,...base,
      sprite(txt,x,y,z,color='#ffd24a',s=1.1,par){const l=labelSprite(txt,color,'',parent===gCity?s:s*1.7);l.position.set(x,y,z);g.add(l);return l;},
      actor:a=>shared.actor({...a,x:a.x+dx,z:a.z+dz})};
    const r=mk(cc);Kl.flush(g);g.updateMatrixWorld(true);for(const k in Kl.meshes)K.meshes[k.startsWith('roof_')?k:name+':'+k]=Kl.meshes[k];   // roof_<zone> keeps its name: it lifts off when he is inside
    const mv=v=>v&&typeof v==='object'&&typeof v.x==='number'&&typeof v.z==='number'?{...v,x:v.x+dx,z:v.z+dz}:v;const o={};for(const k in r)o[k]=k==='nav'?r[k]:mv(r[k]);return o;};
  out.places.chapel={id:'chapel',name:"Abraham's chapel",...lot('chapel',CHAPEL_SHIFT,gCity,{nav:shiftNav(world.nav,CHAPEL_SHIFT.dx,CHAPEL_SHIFT.dz)},buildChapel),mode:'city',persona:'abraham'};
  out.places.wayne={id:'wayne',name:'Wayne Manor',...lot('wayne',WAYNE_SHIFT,gCity,{nav:shiftNav(world.nav,WAYNE_SHIFT.dx,WAYNE_SHIFT.dz)},buildWayne),mode:'city',persona:'batman'};
  out.places.latveria={id:'latveria',name:'Latveria',...lot('latveria',LATV_SHIFT,gCity,{nav:shiftNav(world.nav,LATV_SHIFT.dx,LATV_SHIFT.dz)},buildLatveria),mode:'city'};out.places.keep={id:'keep',name:'Castle Doom',mode:'home',home:'keep',persona:'doom'};
  {const {dx,dz}=LATV_SHIFT;out.places.latveria.boxes=out.places.latveria.boxes.map(b=>({...b,x0:b.x0+dx,x1:b.x1+dx,z0:b.z0+dz,z1:b.z1+dz}));}   // the town's houses, for the camera
  K.flush(gCity);out.roofs=K.meshes;
  // ---- S.T.E.P.H.A.N.I.E.'s household and the people of the lab, inside their homes
  buildStephPeople(shared);out.places.mansion={id:'mansion',name:"S.T.E.P.H.A.N.I.E.'s house",mode:'home',home:'mansion',persona:'stephanie_home'};out.places.lab={id:'lab',name:'The underground lab',mode:'home',home:'lab',persona:'spock'};
  {const h=homes.lab.at('holo');out.places.lab.holo={at:[h.x,h.z],base:1.62,fit:1.25};out.gLab=homeGroup('lab',0);}
  // ---- underground
  // the Batcave under Wayne Manor, moved with it: its own nav is made at the real spot, the builder sees it through shiftNav
  {let real=null;const {dx,dz}=WAYNE_SHIFT;K=kit();const cave=lot('cave',WAYNE_SHIFT,gCave,{mkNav:(x0,z0,w,h,cell)=>shiftNav(real=new Nav(x0+dx,z0+dz,w,h,cell),dx,dz)},buildCave);cave.nav=real;
    var caveP=cave;out.places.cave={id:'cave',name:'The Batcave',...cave,mode:'cave',persona:'batman'};}const cave=caveP;
  out.navs={cave:cave.nav};
  // Batman also stands at the batcomputer when you are down there
  const bm2=makeFigure({shirt:'#4A4A8A',pants:'#1a1a24',skin:'#d9b08c',hair:'#0b0b12',label:'BATMAN',labelColor:'#b8b8ff',sub:'Tactical Strategist',big:true});deco.cape(bm2,'#12121a',1.2);deco.cowl(bm2,'#0b0b12');deco.bat(bm2);
  shared.actor({id:'batman_cave',persona:'batman',name:'BATMAN',role:'Tactical Strategist',place:'cave',mode:'cave',fig:bm2,x:356+WAYNE_SHIFT.dx,z:-94+WAYNE_SHIFT.dz,yaw:0,color:'#4A4A8A',lines:actors.find(a=>a.id==='batman').lines});
  // ---- fast travel spots (a doorstep outside each place) and the things you tap to go up / down
  out.GOTO={chapel:{mode:'city',...out.places.chapel.doorstep},wayne:{mode:'city',...out.places.wayne.doorstep},latveria:{mode:'city',...out.places.latveria.doorstep}};
  out.interactables=mode=>mode==='city'?[{k:'clock',x:out.places.wayne.clock.x,z:out.places.wayne.clock.z,r:3,go:[out.places.wayne.clock.x-1.5,out.places.wayne.clock.z+2.4]}]
    :mode==='cave'?[{k:'caveup',x:cave.pad.x,z:cave.pad.z,r:3.4,go:[cave.pad.x+3.6,cave.pad.z]}]:[];
  out.navFor=mode=>mode==='cave'?cave.nav:null;
  out.floorY=mode=>mode==='cave'?LY:0;
  // lights: two shared point lights follow the player so interiors glow without 15 lights in the scene
  const rig=[new THREE.PointLight(0xffe2b0,0,30,1.5),new THREE.PointLight(0xffd0a0,0,22,1.5)];rig.forEach(l=>scene.add(l));
  const inBox=(x,z,X0,Z0,X1,Z1)=>x>X0&&x<X1&&z>Z0&&z<Z1;
  out.zone=(mode,x,z)=>mode==='cave'?'cave':inBox(x,z,CHAPEL_W.X0,CHAPEL_W.Z0,CHAPEL_W.X1,CHAPEL_W.Z1)?'chapel':inBox(x,z,WAYNE_W.X0,WAYNE_W.Z0,WAYNE_W.X1,WAYNE_W.Z1)?'wayne':null;
  out.setMode=m=>{curMode=m;gCave.visible=m==='cave';world.ground.visible=m!=='cave';};
  const underAt=(mode,P)=>mode==='cave'?'cave':mode==='home'&&homes[P.home]&&homes[P.home].under?'lab':null;   // where no sun reaches
  // after sky.update each frame: underground = no sun, dim; inside a building = a warm lamp near the player
  out.light=(sky,mode,P)=>{const z=out.zone(mode,P.x,P.z),down=underAt(mode,P),under=!!down;sky.sunL.visible=!under;if(under){sky.hemi.intensity=down==='lab'?.8:1.25;sky.hemi.color.set(down==='lab'?0xd8e8ff:0x9aa8d8);}
    const y=(under?LY:0)+4.5;const warm=z==='chapel'?[1,0xffd9a0,90]:z==='wayne'?[1,0xffd8a8,110]:mode==='cave'?[1,0x8ad0ff,300]:[0,0xffffff,0];
    rig[0].position.set(P.x,y,P.z);rig[0].color.setHex(warm[1]);rig[0].intensity=warm[0]*warm[2]*(mobile?1.2:1);rig[1].position.set(P.x+5,y,P.z-6);rig[1].color.setHex(warm[1]);rig[1].intensity=warm[0]*warm[2]*.45;
    // or, out on a floodlit court at night (tennisPlay.js), one over each player
    const f=out.flood,n=sky.s&&sky.s.night||0;if(f&&!warm[0]&&n>.02)rig.forEach((l,i)=>{const q=f[i];l.position.set(q[0],q[1],q[2]);l.color.setHex(0xf4f6ff);l.intensity=115*n;});};
  // someone here walks to a spot (to answer the door, and back): out.send(id,x,z,yaw,then)
  out.send=(id,x,z,yaw,then)=>{const a=actors.find(q=>q.id===id);if(!a||!a.group.visible)return false;const nav=a.home?homes[a.home].floors[a.floor].nav:a.mode==='city'?world.nav:out.navFor(a.mode),pa=nav&&nav.path(a.x,a.z,x,z);if(!pa)return false;a.gesture=null;a.go={path:pa,yaw,then};return true;};
  // put someone at a spot of their home (its name, or [x,z,floor,yaw] in the plan's numbers), on whatever floor that is; a.hold = {sit} keeps them there, facing its way
  out.put=(id,k)=>{const a=actors.find(q=>q.id===id);if(!a||!a.home)return null;const h=homes[a.home],s=Array.isArray(k)?{x:h.ox+k[0],z:h.oz+k[1],floor:k[2],yaw:k[3]}:h.at(k);a.go=null;Object.assign(a,{x:s.x,z:s.z,floor:s.floor,yaw:s.yaw});const g=homeGroup(a.home,s.floor);if(g!==a.group){a.group=g;g.add(a.fig);}a.y=g.position.y;a.fig.position.set(a.x,0,a.z);a.fig.rotation.y=a.yaw;return a;};
  const strollStep=(a,dt)=>{const g=a.go,t=g.path[0];if(!t){a.go=null;a.yaw=g.yaw;a.fig.rotation.y=g.yaw;if(g.then)g.then();return;}
    const dx=t[0]-a.x,dz=t[1]-a.z,d=Math.hypot(dx,dz),s=Math.min(3.4*dt,d);if(d<.12)g.path.shift();else{a.x+=dx/d*s;a.z+=dz/d*s;let df=((Math.atan2(dx,dz)-a.fig.rotation.y+Math.PI)%(Math.PI*2)+Math.PI*2)%(Math.PI*2)-Math.PI;a.fig.rotation.y+=df*Math.min(1,dt*10);}
    a.fig.position.x=a.x;a.fig.position.z=a.z;a.fig.userData.setPose({moving:true,sit:false,speed:3.4},dt);};
  let T=0;const bobs=new Map();
  // who he is playing isn't also standing there: main.js sets it
  out.me=()=>null;const FOLK={stephanie_home:'stephanie',stephanie_lab:'stephanie'};
  out.update=(dt,mode,P)=>{T+=dt;const me=out.me();for(const g of inHome.values()){const h=homes[g.userData.home];g.visible=mode==='home'&&P.home===g.userData.home&&g.userData.floor<=h.viewFloor;}for(const a of actors)if(a.home)a.fig.visible=(FOLK[a.id]||a.id)!==me;
    {const z=mode==='city'?out.zone('city',P.x,P.z):null;for(const k in out.roofs)if(k.startsWith('roof_'))out.roofs[k].visible=k!=='roof_'+z;}for(const f of anim)f(dt,T);
    for(const a of actors){const vis=a.group.visible;if(!vis)continue;if(a.go){strollStep(a,dt);continue;}if(a.hold&&a.hold.sit){a.fig.rotation.y=a.yaw;a.fig.userData.setPose({moving:false,sit:true,look:Math.sin(T*.4)*.08,speed:2},dt);continue;}const d=Math.hypot(P.x-a.x,P.z-a.z);let yaw=a.face!=null?a.face:a.yaw;if(a.face==null&&P.mode===a.mode&&d<9&&(!a.home||homes[a.home].floor===a.floor)){const want=Math.atan2(P.x-a.x,P.z-a.z);let df=((want-a.fig.rotation.y+Math.PI)%(Math.PI*2)+Math.PI*2)%(Math.PI*2)-Math.PI;a.fig.rotation.y+=df*Math.min(1,dt*3);}else{let df=((yaw-a.fig.rotation.y+Math.PI)%(Math.PI*2)+Math.PI*2)%(Math.PI*2)-Math.PI;a.fig.rotation.y+=df*Math.min(1,dt*2);}
      a.fig.userData.setPose({moving:false,sit:false,look:a.gesture?0:Math.sin(T*.5+a.x)*.25,speed:2,gesture:gesturePose(a.gesture)},dt);}
    for(const b of bots){if(!b.group.visible)continue;if(b.path&&b.path.length){const t=b.path[0],dx=t[0]-b.x,dz=t[1]-b.z,dd=Math.hypot(dx,dz);if(dd<.3){b.path.shift();if(!b.path.length)b.path=null;}else{const s=Math.min(b.speed*dt,dd);b.x+=dx/dd*s;b.z+=dz/dd*s;b.m.rotation.y=Math.atan2(dx,dz);b.m.position.y=Math.abs(Math.sin(T*8))*.04;}}
      else{b.wait-=dt;if(b.wait<=0){b.wait=2+Math.random()*4;for(let k=0;k<8&&!b.path;k++){const x=b.x+(Math.random()-.5)*40,z=b.z+(Math.random()-.5)*30;if(b.nav.at(x,z)){const pa=b.nav.path(b.x,b.z,x,z);if(pa&&pa.length)b.path=pa;}}}}
      b.m.position.x=b.x;b.m.position.z=b.z;}};
  out.houseBot=bots.find(b=>b.name==='KAYLA').m;out.actors=actors;out.byId=id=>actors.find(a=>a.id===id);
  out.groups3d=[gCity,gCave];
  return out;}
