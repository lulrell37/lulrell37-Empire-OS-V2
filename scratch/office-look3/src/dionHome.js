// Dion's mansion as a home he can be in: the plan (dionIn.js) built inside the real house on its hill. Outside, only the model shows (fronts.js dion_house +
// dion_court); inside, that shell steps aside for the rooms, and the terrace, the pool and the hills stay as they are behind the glass.
import * as THREE from 'three';
import {buildInterior,FILL} from './interior.js';
import {dionPlan} from './dionIn.js';
import {DION,spin} from './hillsLayout.js';
import {place,forget} from './estateProps.js';
import {scope} from './stream.js';
const LAMPS=9;
export function buildDionHome(scene){const [ex,ez]=spin(DION,0,15);return buildLiveHome(scene,dionPlan(),{lazy:true,ox:DION.x,oz:DION.z,y0:DION.floor,exit:{x:ex,z:ez,yaw:DION.yaw},yaw:DION.yaw+Math.PI,lid:[26.4,36.4],lids:3});}
// a home that stands on its own lot (Dion's; stephHome.js too). o: {ox,oz,y0,exit,yaw: the way he faces as he comes in,lid:[x,z] of the storey above,lids: how many floors have one,
// live: the ground outside stays (false = underground),area}
export function buildLiveHome(scene,plan,o){const OX=o.ox,OZ=o.oz,X=x=>OX+x,Z=z=>OZ+z,area0=o.area||'empirewood',live=o.live!==false;
  const home=buildInterior(scene,plan,{ox:OX,oz:OZ,y0:o.y0,physical:true,area:area0,exit:o.exit,lazy:o.lazy});home.roof.removeFromParent();home.roof=new THREE.Group();
  home.live=live;if(!live)home.under=true;home.title=plan.title;home.plan=plan;home.spawn.yaw=o.yaw;home.root.userData.areaFixed=area0;
  home.at=k=>{const [x,z,f,yaw=0]=plan.spots[k];return {x:X(x),z:Z(z),floor:f,yaw,y:home.floors[f].y};};
  plan.floors.forEach((f,i)=>{for(const b of f.blocks)home.floors[i].nav.block(X(b[0]),Z(b[1]),X(b[2]),Z(b[3]),0);});
  home.fixtures=cb=>plan.floors.forEach((f,i)=>cb(i,k=>{k.bare(true);for(const u of f.uses){if(u.use==='bed'&&home.bed&&i===home.bed.floor&&Math.hypot(X(u.x)-home.bed.x,Z(u.z)-home.bed.z)<1.6)continue;k.spot(u.use,X(u.x),Z(u.z),X(u.go[0]),Z(u.go[1]),u.label,[X(u.box[0]),u.box[1],Z(u.box[2]),X(u.box[3]),u.box[4],Z(u.box[5])]);}k.bare(false);}));
  // the furniture comes in with him, the floor he looks at and the one under it, and goes again a little after he has left them
  const drops=plan.floors.map(()=>null),gone=plan.floors.map(()=>0),wants=i=>home.isInside&&(i===home.viewFloor||i===home.viewFloor-1);
  const fill=i=>{gone[i]=0;if(drops[i])return;const F=home.floors[i];if(home.edits)return void(drops[i]=home.edits.fill(i));drops[i]=scope(()=>{for(const t of plan.floors[i].items)place(F.furniture,t.key,X(t.x),F.y+t.y,Z(t.z),t.yaw,t.fit);
    const O=plan.floors[i].over;if(O&&O.length){const g=F.over||(F.over=new THREE.Group());F.ceil.add(g);for(const t of O)place(g,t.key,X(t.x),F.y+F.h+(t.y||0),Z(t.z),t.yaw||0);}});};
  const bare=F=>{forget(F.furniture);F.furniture.clear();if(F.over){forget(F.over);F.over.clear();}};
  home.furnishNow=()=>{fill(home.spawn.floor||0);};
  home.tick=dt=>{plan.floors.forEach((f,i)=>{if(wants(i))return fill(i);if(!drops[i])return;if((gone[i]+=dt)>8){drops[i]();drops[i]=null;bare(home.floors[i]);}});};
  home.empty=()=>drops.forEach((d,i)=>{if(!d)return;d();drops[i]=null;bare(home.floors[i]);});
  // one fixed set of lamps, over the biggest rooms of the floor he looks at (a different number of lamps would make every material compile again)
  for(const f of home.floors){for(const l of f.lights)l.removeFromParent();f.lights=[];}home.lights=[];
  const lamps=Array.from({length:LAMPS},()=>new THREE.PointLight(0xfff0dc,0,10,1.6)),lg=new THREE.Group();lg.name=plan.name+'-lamps';lamps.forEach(l=>lg.add(l));home.root.add(lg);
  const area=r=>(r.x1-r.x0)*(r.z1-r.z0),aim=()=>{const f=home.floors[home.viewFloor],R=f.rooms.filter(r=>!r.void&&r.lamp!==false).sort((a,b)=>area(b)-area(a));
    lamps.forEach((l,i)=>{const r=R[i];if(!r){l.intensity=0;return;}const w=r.x1-r.x0,d=r.z1-r.z0;l.color.set(r.lampColor||0xfff0dc);l.intensity=(r.lamp||(w*d>30?13:8))*.5*FILL;l.distance=Math.max(4.5,Math.max(w,d)*1.6);l.position.set(OX+(r.x0+r.x1)/2,f.y+f.h-1.05,OZ+(r.z0+r.z1)/2);});};
  // the storey above keeps the sun off the floor he is on (nothing to see, only its shadow): daylight comes in at the glass, and the white marble isn't washed out
  const lid=new THREE.Mesh(new THREE.BoxGeometry(o.lid[0],.12,o.lid[1]),new THREE.MeshBasicMaterial({colorWrite:false,depthWrite:false}));lid.name=plan.name+'-lid';lid.castShadow=true;lid.position.set(OX,0,OZ);home.root.add(lid);
  const cover=()=>{const f=home.floors[home.viewFloor];lid.visible=false;   // it kept the slanting sun out; indoors the light now comes from the ceiling (sky.setRoom), and the lid shaded every room under it
   lid.position.y=f.y+f.h+.1;};
  const r0=home.refresh;home.refresh=function(){const f=r0.call(home);aim();cover();home.root.visible=home.isInside;if(home.onView)home.onView(home.isInside,home.viewFloor);return f;};
  home.inside(false);return home;}
