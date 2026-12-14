import * as THREE from 'three';
import {clamp,lerp,smooth,col} from './util.js';
import {Sky} from './sky.js';
import {buildWorld,groundY,TOWER,HOUSE,DION_HOUSE} from './world.js';
import {makeFigure,Crowd,Cars,crowdIdentity} from './people.js';
import {loadAnims,upgradeFigure,Residents} from './rigged.js';
import {buildOffice,PERSONAS,ORDER,OFFY,OC,drawBoard,JobSim} from './office.js';
import {buildHome,HX,HZ} from './home.js';
import {labelSprite,CUT} from './textures.js';
import {buildPlaces,PLACE_PERSONAS,LY} from './places.js';
import {Api} from './api.js';import {Life,PLAYABLE} from './life.js';import {socialOptions,doSocial,runSocial,socialGroups,relBars} from './social.js';import {openPie,closePie,pieOpen} from './pie.js';import {startGesture,gesturePose,gestureLive,socialAnim,SELF_ACTS,clock} from './gestures.js';
import {buildAmenities,USES,menuFor,actionsFor,isDirect} from './amenities.js';import {buildTrees} from './trees.js';import {LifeUI} from './lifeui.js';
import * as stream from './stream.js';
import {openRoute,ROUTES,SITE} from './app.js';import {TalkBox,ROSTER} from './talkbox.js';
import {Walkers,clipboard} from './walkers.js';import {pickByRay,pickPeople,routeTo} from './pick.js';import {inApp,openChat,closeChat} from './app.js';
import {AREAS,AREA_IDS,areaAt,areaOfPos,AreaSplit,BORDERS,EXITS} from './areas.js';
let talk=null,talkKeep=null,chatFocus=null;   // speaking with a persona: the app's chat window (or talkbox.js in a browser)

const q=new URLSearchParams(location.search);
// Best quality on every device, always (owner, 2026-12-13: "I need best of the best at all times, we'll see how it runs"):
// phones and tablets get the same shadows, resolution, crowd and textures as a computer. ?q=low still forces the light profile.
const mobile=q.get('q')==='low';
const $=id=>document.getElementById(id);
stream.showProgress($('loadMsg'));   // streamed build: "Loading the city… 37%" while the start set comes in
const canvas=$('c');
let renderer;try{renderer=new THREE.WebGLRenderer({canvas,antialias:!mobile,powerPreference:'high-performance',preserveDrawingBuffer:q.has('capture')});}catch(e){document.getElementById('load').innerHTML='<div style="padding:24px;text-align:center">This preview needs WebGL, which this browser has turned off. Try Chrome or Safari with hardware acceleration on.</div>';throw e;}
let pr=Math.min(devicePixelRatio||1,mobile?1.5:3);if(q.get('pr'))pr=+q.get('pr');renderer.setPixelRatio(pr);
renderer.outputColorSpace=THREE.SRGBColorSpace;renderer.toneMapping=THREE.ACESFilmicToneMapping;renderer.toneMappingExposure=.95;
renderer.shadowMap.enabled=!mobile;renderer.shadowMap.type=THREE.PCFSoftShadowMap;
const scene=new THREE.Scene();const camera=new THREE.PerspectiveCamera(52,1,.5,4200);
function resize(){const w=q.get('w')?+q.get('w'):innerWidth,h=q.get('h')?+q.get('h'):innerHeight;renderer.setSize(w,h,false);camera.aspect=w/h;camera.updateProjectionMatrix();}
addEventListener('resize',resize);resize();

const sky=new Sky(scene,renderer,mobile);if(q.get('t')){sky.real=false;sky.set(+q.get('t'),true);}if(q.get('still'))sky.auto=false;if(q.get('wx'))sky.forceWeather(q.get('wx'));
const _n0=scene.children.length;const world=buildWorld(scene,mobile,mobile?.7:1);const WORLD_ROOTS=scene.children.slice(_n0);
const _nOff=scene.children.length;const office=await buildOffice(scene,mobile);const OFFICE_ROOTS=scene.children.slice(_nOff);
// one interior per household: his place and Dion's house (owner 2026-12-12: Dion playable)
const homes={tarell:buildHome(scene),dion:buildHome(scene,{ox:2100,oz:2000,sign:"DION'S HOUSE",colors:{floor:'#4e3b2c',wall:'#d8d4cc',wall2:'#cfcac0',bed:'#5a2a7a',rug:'#25415e'}})};let home=homes.tarell;
const places=buildPlaces(scene,world,mobile,{makeFigure,labelSprite});
// bathrooms everywhere, kitchens where real life has them, city restrooms + food (amenities.js)
const amen=buildAmenities(scene,{world,office,homes,places,OC,OFFY,LY});
// the real trees every place above planted (trees.js): one instanced card set per species
const _n1=scene.children.length;const trees=buildTrees(scene,{shadows:!mobile,areaOf:areaAt});
const crowd=new Crowd(scene,world.nav,mobile?34:56,mobile);
const cars=new Cars(scene,mobile?28:44,mobile);const STREET_ROOTS=scene.children.slice(_n1);
// S.C.O.U.T. and P.U.L.S.E. with laptops, walking the office floor (owner, 2026-12-13: "put Scout and Pulse back in the office")
const _nW=scene.children.length;const walkers=new Walkers(scene,office.nav,makeFigure,{y:OFFY,mode:'office',spots:[[14,-20],[20,-24],[26,-20],[32,-24],[36,-20],[14,-31],[22,-28],[30,-31],[36,-28],[25,-26]]});
const WALKER_ROOTS=scene.children.slice(_nW);const jobs=new JobSim();
// ---- photo-built Sims-style people (rigged, animated, level of detail); anything that fails to load keeps the simple figure
const anims=await loadAnims().catch(e=>{console.warn('animations failed',e&&e.message);return null;});
const RIGGED=['haven','ara','selene','stephanie','aisha'];
if(anims)for(const id of RIGGED){try{await upgradeFigure(office.figs[id],id,anims);}catch(e){console.warn('body failed',id,e&&e.message);}}
// her mansion and lab copies get the same photo-built body as the office one (owner 2026-12-13: "why does stephanie not have her updated body type?")
const PLACE_RIGGED=[['stephanie_home','stephanie'],['stephanie_lab','stephanie']].map(([aid,id])=>[places.byId(aid),id]).filter(([a])=>a);
if(anims)for(const [a,id] of PLACE_RIGGED){try{await upgradeFigure(a.fig,id,anims);}catch(e){console.warn('body failed',a.id,e&&e.message);}}
const _n2=scene.children.length;const residents=anims?await new Residents(scene,world.nav,anims,labelSprite,crowd.list.slice(0,5).map(c=>[c.x,c.z])).init().catch(e=>{console.warn('residents failed',e&&e.message);return null;}):null;
// Inside a building the city isn't drawn or animated (owner, 2026-12-13: "when in building have everything unload, would that help?"):
// in the office the street life, trees and the estates go (the downtown blocks stay, they're the view out of the glass);
// at home, in the Batcave and the lab, all of it. Nothing is thrown away, so walking back out is instant.
const LIFE_ROOTS=[...STREET_ROOTS,...scene.children.slice(_n2),places.gCity];
// ---- areas (areas.js; owner, 2026-12-13: "like the Sims have different areas you can travel to"): the city, the suburbs, Empire Wood,
// the chapel and Latveria are drawn one at a time. The world's meshes and the street life go into one group each (so the old
// inside-a-building switch is one flag), and AreaSplit cuts both, the estates, the amenities, the office and the labels into one group
// per area. Nav walls on the borders keep anyone from walking between areas; travel is a loading screen (goArea below).
const worldG=new THREE.Group(),lifeG=new THREE.Group();worldG.name='world';lifeG.name='street-life';scene.add(worldG,lifeG);
for(const o of WORLD_ROOTS)worldG.add(o);for(const o of LIFE_ROOTS)lifeG.add(o);
for(const o of [crowd.body,crowd.head,cars.body,cars.lights])o.userData.areaShared=true;   // per-person / per-car filter (people.js)
if(residents)for(const r of residents.list)if(r.fig)r.fig.userData.areaShared=true;       // they walk; rigged.js hides the ones elsewhere
for(const b of BORDERS)world.nav.block(b[0],b[1],b[2],b[3],0);
// anyone who started on a border wall steps off it onto their own side (else they'd stand there for good)
for(const p of [...crowd.list,...(residents?residents.list:[])])if(!world.nav.at(p.x,p.z)){const n=world.nav.nearest(p.x,p.z,20);if(n){p.x=n[0];p.z=n[1];p.sx=n[0];p.sz=n[1];p.path=null;}}
const split=new AreaSplit(),_t0=performance.now();split.split(worldG);split.split(lifeG);split.split(amen.groups.city);
split.wrap(new THREE.Group(),'city');{const w=split.wraps[0];scene.add(w);for(const o of [...OFFICE_ROOTS,...WALKER_ROOTS])w.add(o);}   // the office and its people: the city
const tagsG=new THREE.Group();tagsG.name='labels';scene.add(tagsG);
stream.setAreas(areaAt);split.ms=Math.round(performance.now()-_t0);
crowd.areaOf=cars.areaOf=areaAt;if(residents)residents.areaOf=areaAt;
let area=null;
function setArea(a){if(!a||a===area)return;area=a;split.set(a);stream.setArea(a);crowd.area=cars.area=a;if(residents)residents.area=a;split.sweep();}
function cityShown(m){const all=m==='city',view=all||m==='office';lifeG.visible=all;worldG.visible=view;}
const lodFigures=()=>{for(const id of RIGGED){const b=office.figs[id].userData.rigged;if(b)b.lod(camera.position.distanceTo(office.figs[id].position));}
  for(const [a] of PLACE_RIGGED){const b=a.fig.userData.rigged;if(b&&a.group.visible)b.lod(camera.position.distanceTo(a.fig.getWorldPosition(_lodV)));}};const _lodV=new THREE.Vector3();
// ---- player: Mr. Burrus
let player=makeFigure({shirt:'#1c2233',pants:'#1c2233',tie:'#d4a017',skin:'#8a5a3a',hair:'#0e0b09',label:'MR. BURRUS',labelColor:'#ffd24a',big:true});scene.add(player);
const P={x:25,z:-3,y:0,yaw:Math.PI,path:null,moving:false,onArrive:null,speed:4.6,mode:'city',home:'tarell'};
// ---- life: needs, moods, money, relationships, who you're playing (life.js), saved on the server
const api=new Api(q);const life=new Life(api,(m,ms)=>toast(m,ms));
// Dion (owner 2026-12-12): heavyset, long hair up in a bun, skin a little darker than S.T.E.P.H.A.N.I.E.'s
const figs={tarell:player,dion:makeFigure({heavy:true,bun:true,skin:'#9a6440',hair:'#140d09',shirt:'#2f3a2f',pants:'#23262c',label:'DION',labelColor:'#7fd3ff',big:true})};scene.add(figs.dion);
const DEFPOS={tarell:{mode:'city',x:25,z:-3,yaw:Math.PI,home:'tarell'},dion:{mode:'city',x:64,z:158.6,yaw:0,home:'dion'}};
const otherId=()=>life.s.player==='tarell'?'dion':'tarell';
const yFor=(m,x,z)=>m==='office'?OFFY:(m==='cave'||m==='lab')?LY:m==='home'?0:groundY(x,z);
// markers
const ring=new THREE.Mesh(new THREE.TorusGeometry(.55,.07,8,24),new THREE.MeshBasicMaterial({color:0xffd24a,transparent:true,opacity:0,depthTest:false,fog:false}));ring.rotation.x=Math.PI/2;ring.renderOrder=15;scene.add(ring);
const selRing=new THREE.Mesh(new THREE.TorusGeometry(.8,.07,8,28),new THREE.MeshBasicMaterial({color:0xffffff,transparent:true,opacity:.9,depthTest:false,fog:false}));selRing.rotation.x=Math.PI/2;selRing.visible=false;selRing.renderOrder=15;scene.add(selRing);
const tag=(txt,x,y,z,c='#ffd24a',s=1)=>{const l=labelSprite(txt,c,'',s);l.position.set(x,y,z);tagsG.add(l);return l;};
tag('▲ ELEVATOR',25,6.4,-11,'#ffd24a',1.1);tag('🎬 THE STUDIO',-25,9.4,-10,'#ff69b4',1.6);tag("🏠 DION'S HOUSE",DION_HOUSE.x,9.6,DION_HOUSE.z-8.5,'#7fd3ff',1.1);for(const [t,x,y,z] of amen.signs)tag(t,x,y,z,'#ffffff',.8);tag('🏠 YOUR HOUSE',HOUSE.x,7.6,HOUSE.z+8.5,'#ffd24a',1.1);
for(const e of EXITS)tag(e.label,e.x,4.2,e.z,AREAS[e.to].color,1.15);
split.split(tagsG);
const homeTags=[];

// ---- camera orbit
const cam={yaw:0,pitch:.95,dist:34,tx:25,ty:1,tz:-3,min:7,max:150,sx:25,sy:1,sz:-3};
// the estates' buildings too (chapel, Wayne Manor, the mansion, the keep), roofs included: the camera keeps clear of them
const PLACE_LOTS=[{x0:255,x1:277,z0:15,z1:45,h:12.1},{x0:331,x1:381,z0:-89,z1:-59,h:15.4},{x0:401,x1:453,z0:19,z1:55,h:11.2},{x0:521,x1:559,z0:-151,z1:-121,h:27}];
function heightAt(x,z){let h=0;for(const l of [...world.lots,...PLACE_LOTS]){if(x>l.x0-1&&x<l.x1+1&&z>l.z0-1&&z<l.z1+1&&l.h>h)h=l.h;}return h;}
function placeCamera(dt,snap){const k=snap?1:1-Math.exp(-7*dt);cam.sx+=(cam.tx-cam.sx)*k;cam.sy+=(cam.ty-cam.sy)*k;cam.sz+=(cam.tz-cam.sz)*k;
  // zoom eases to cam.dist instead of jumping a step per wheel notch (owner, 2026-12-13: "zoom… kind of buggy going in and out")
  cam.zd=snap||cam.zd==null?cam.dist:cam.zd+(cam.dist-cam.zd)*(1-Math.exp(-12*dt));
  let pitch=cam.pitch,dist=cam.zd;let cx,cy,cz;
  const calc=()=>{cx=cam.sx+Math.sin(cam.yaw)*Math.cos(pitch)*dist;cy=cam.sy+Math.sin(pitch)*dist;cz=cam.sz+Math.cos(cam.yaw)*Math.cos(pitch)*dist;};calc();
  // Out in the city buildings stay solid (owner, 2026-12-12: "when I go behind stuff whatever is supposed to cover me turns
  // see-through, I don't like that"): the camera comes in front of whatever is between it and him instead. Inside a walk-in
  // place (chapel, Wayne Manor, the mansion, the keep) the cutaway stays, the way The Sims drops the walls.
  const inside=P.mode==='city'&&['chapel','wayne','mansion','keep'].includes(places.zone('city',P.x,P.z));
  // Wayne Manor's upper storeys, raised hall, turrets and roofs (the *_hi meshes, estates.js) lift off while he is inside it
  // (and the villa's upper storey _hv, the chapel's roof _hc); one suffix per building so the others stay whole in the distance
  { const zn=inside?places.zone('city',P.x,P.z):null,suf={wayne:'_hi',mansion:'_hv',chapel:'_hc'}[zn]||'';if(suf!==cam.hiOff){cam.hiOff=suf;scene.traverse(o=>{if(o.isMesh&&/^place-.*_h[ivc]$/.test(o.name))o.visible=!suf||!o.name.endsWith(suf);});}}
  if(P.mode==='city'&&!inside){let free=dist;for(let s=1.2;s<dist;s+=.8){const f=s/dist,x=cam.sx+(cx-cam.sx)*f,y=cam.sy+(cy-cam.sy)*f,z=cam.sz+(cz-cam.sz)*f;if(y<heightAt(x,z)+.4){free=Math.max(3.5,s-1.2);break;}}
    cam.free=snap||cam.free==null?free:cam.free+(free-cam.free)*Math.min(1,(free<cam.free?14:3)*dt);if(cam.free<dist-.01){dist=cam.free;calc();}}else cam.free=null;
  camera.position.set(cx,cy,cz);camera.lookAt(cam.sx,cam.sy+(cam.sy>20?.4:.9),cam.sz);CUT.uA.value.copy(camera.position);CUT.uB.value.set(cam.sx,cam.sy+.4,cam.sz);CUT.uOn.value=P.mode==='home'||(P.mode==='city'&&!inside)?0:1;}
let selected=null,follow=true;
function recenter(){const t=selected&&P.mode==='office'?FIG[selected]:null;if(t){cam.tx=t.x;cam.tz=t.z;cam.ty=OFFY+1;}else{cam.tx=P.x;cam.tz=P.z;cam.ty=P.y+1;}}

// ---- UI helpers
let toastT=0;function toast(t,ms=2600){const e=$('toast');e.textContent=t;e.style.opacity=1;clearTimeout(toastT);toastT=setTimeout(()=>e.style.opacity=0,ms);}
function hint(){const e=$('hint');e.textContent=P.mode==='city'?(area==='city'?'Tap the ground to walk · tap people to chat · gold door = elevator to the office · pink marquee = The Studio · 🧭 Places to travel':'Tap the ground to walk · tap people to chat · signs at the edge lead on · 🧭 Places to travel'):P.mode==='office'?'Tap a persona for info · drag them around · tap the wall board · tap the elevator to go down':P.mode==='home'?'Tap the bed to sleep · tap the door to leave':P.mode==='cave'?'The Batcave · tap Batman to talk · tap the glowing pad to go back up':'The lab · tap people and robots · tap the pink pad to go back up to the mansion';$('where').textContent=P.mode==='city'?(AREAS[area]||AREAS.city).name.toUpperCase():P.mode==='office'?'EMPIRE TOWER · OFFICE':P.mode==='home'?'HOME · SUBURBS':P.mode==='cave'?'BATCAVE · BELOW WAYNE MANOR':'LAB · UNDER THE MANSION';}
function fmtClock(){const h=sky.hour,hh=Math.floor(h),mm=Math.floor((h-hh)*60);const ap=hh>=12?'PM':'AM';return `${((hh+11)%12)+1}:${String(mm).padStart(2,'0')} ${ap}`;}
const fade=$('fade');if(q.has('capture'))fade.style.transition='none';function fadeTo(a,ms=450){fade.style.transitionDuration=ms+'ms';fade.style.opacity=a;}

// ---- walking
function walkTo(x,z,onArrive,stopShort=0){const nav=navFor();if(!nav)return false;P.gesture=null;let pa=nav.path(P.x,P.z,x,z);if(!pa)return false;
  if(stopShort>0&&pa.length){const l=pa[pa.length-1],pr=pa.length>1?pa[pa.length-2]:[P.x,P.z];const dx=l[0]-pr[0],dz=l[1]-pr[1],d=Math.hypot(dx,dz);if(d>stopShort+.2){pa[pa.length-1]=[l[0]-dx/d*stopShort,l[1]-dz/d*stopShort];}else if(pa.length>1)pa.pop();else pa=[];}
  P.path=pa;P.onArrive=onArrive||null;P.arrived=false;if(!pa.length&&onArrive){const f=onArrive;P.onArrive=null;f();}return true;}
function navFor(){return P.mode==='city'?world.nav:P.mode==='office'?office.nav:P.mode==='home'?home.nav:places.navFor(P.mode);}
const under=()=>P.mode==='cave'||P.mode==='lab';
const baseY=()=>P.mode==='office'?OFFY:under()?LY:P.mode==='home'?0:groundY(P.x,P.z);
function showRing(x,z){ring.position.set(x,(P.mode==='office'?OFFY:under()?LY:P.mode==='home'?0:groundY(x,z))+.12,z);ring.material.opacity=1;ring.scale.setScalar(1);}
function updatePlayer(dt){let moving=false;
  if(P.path&&P.path.length){const t=P.path[0],dx=t[0]-P.x,dz=t[1]-P.z,d=Math.hypot(dx,dz);const run=P.path.length>2||d>14;const sp=P.speed*(run?1.45:1);
    if(d<.25){P.path.shift();if(!P.path.length){const f=P.onArrive;P.onArrive=null;P.path=null;if(f)f();}}else{const s=Math.min(sp*dt,d);P.x+=dx/d*s;P.z+=dz/d*s;let ty=Math.atan2(dx,dz),df=((ty-P.yaw+Math.PI)%(Math.PI*2)+Math.PI*2)%(Math.PI*2)-Math.PI;P.yaw+=df*Math.min(1,dt*12);moving=true;P.run=run;}}
  P.moving=moving;P.y=baseY();
  player.position.set(P.x,P.y,P.z);player.rotation.y=P.yaw;player.userData.setPose({moving,speed:P.run?7:4.6,sit:!moving&&!!(P.act&&P.act.sit),emote:!moving&&P.act?P.act.emote:null,gesture:moving||P.act?null:gesturePose(P.gesture)},dt);
  if(ring.material.opacity>0){ring.material.opacity=Math.max(0,ring.material.opacity-dt*.8);ring.scale.setScalar(1+(1-ring.material.opacity)*.6);}}

// ---- personas
const FIG=office.figs;const AI={};
const talkLines={ara:'Everything is routed, sir. Calendar, mail and the desks are all moving.',jarvis:'Builds are green. I keep the machine room humming.',atlas:'Numbers are trending the right way this month.',talon:'Waiting on a clean retest. I do not chase.',aisha:'Plain English first, fine print second.',haven:'Water, protein and sleep. In that order.',rogue:'Give me a long video and I will find the three best clips.',stephanie:'One lesson at a time. Ready when you are.',selene:'The brand should feel like one building. I am keeping it consistent.'};
function seatOf(id){return office.seats[id];}
for(const id of ORDER){const s=seatOf(id);AI[id]={id,x:s.x,z:s.z,yaw:s.yaw,state:'work',path:null,wait:3+Math.random()*20,sit:true,act:PERSONAS[id].work[0],actI:0,actT:8+Math.random()*10,spot:null,speed:2.4};}
function pickBreak(a){const keys=['coffee','lounge','gaze','gaze2','stretch'];const k=keys[Math.floor(Math.random()*keys.length)];return k;}
function goTo(a,x,z,then){const pa=office.nav.path(a.x,a.z,x,z);a.sit=false;a.path=pa||[[x,z]];a.then=then;a.state='go';}
function sendBreak(a,k){const sp=office.spots[k];a.spot=k;goTo(a,sp.x,sp.z,()=>{a.state='break';a.yaw=sp.yaw;a.sit=!!sp.sit;a.act=sp.act+' '+sp.emoji;a.wait=12+Math.random()*14;});}
// A.R.A.'s rounds (owner, 2026-12-13: "have ara walk around with clipboard sometimes"): instead of some of her breaks she walks
// the floor with a clipboard, stopping behind two or three desks to check in, then goes back to hers.
const araBoard=clipboard();araBoard.position.set(.13,1.1,.27);araBoard.rotation.x=-.55;araBoard.visible=false;FIG.ara.add(araBoard);
function sendRounds(a){const pool=ORDER.filter(i=>i!=='ara').sort(()=>Math.random()-.5).slice(0,2+Math.floor(Math.random()*2));a.rounds=true;
  const next=()=>{const id=pool.shift();if(!id){a.rounds=false;return sendDesk(a);}const s=seatOf(id),bx=s.x-Math.sin(s.yaw)*1.25,bz=s.z-Math.cos(s.yaw)*1.25,n=office.nav.nearest(bx,bz,4)||[bx,bz];
    a.act='Checking in with '+PERSONAS[id].name+' 📋';goTo(a,n[0],n[1],()=>{a.state='break';a.spot=null;a.sit=false;a.yaw=Math.atan2(s.x-a.x,s.z-a.z);a.wait=4+Math.random()*4;a.onDone=next;});};next();}
function sendDesk(a){a.rounds=false;const s=seatOf(a.id);const wasSeatPoint=[s.x,s.z];goTo(a,s.x,s.z,()=>{a.state='work';a.sit=true;a.yaw=s.yaw;a.act=PERSONAS[a.id].work[a.actI];a.wait=30+Math.random()*50;a.x=s.x;a.z=s.z;});a.act='Heading back to the desk';}
function updatePersonas(dt){for(const id of ORDER){const a=AI[id],f=FIG[id];
    if(a.state==='held'){}
    else if(a.state==='go'){const t=a.path&&a.path[0];if(!t){a.state='idle';(a.then||(()=>{}))();}else{const dx=t[0]-a.x,dz=t[1]-a.z,d=Math.hypot(dx,dz);if(d<.2){a.path.shift();if(!a.path.length){a.path=null;const th=a.then;a.then=null;if(th)th();else a.state='idle';}}else{const s=Math.min(a.speed*dt,d);a.x+=dx/d*s;a.z+=dz/d*s;a.yaw=Math.atan2(dx,dz);}}}
    else if(a.state==='work'){a.wait-=dt;a.actT-=dt;if(a.actT<=0){a.actT=14+Math.random()*16;a.actI=(a.actI+1)%PERSONAS[id].work.length;a.act=PERSONAS[id].work[a.actI];}if(a.wait<=0&&P.mode!=='x'){if(id==='ara'&&Math.random()<.6)sendRounds(a);else sendBreak(a,pickBreak(a));}}
    else if(a.state==='break'){a.wait-=dt;if(a.wait<=0){const f=a.onDone;a.onDone=null;if(f)f();else sendDesk(a);}}
    else if(a.state==='idle'){a.wait-=dt;if(a.wait<=0)sendDesk(a);}
    const moving=a.state==='go'&&a.path&&a.path.length>0,held=a.state==='held';if(id==='ara')araBoard.visible=!!a.rounds;
    f.position.set(a.x,OFFY+(held?.45:0),a.z);f.rotation.y=a.yaw+(held?Math.sin(performance.now()*.01)*.2:0);
    f.userData.setPose({moving:moving||held,speed:held?5:2.4,sit:a.sit&&!moving&&!held,typing:a.state==='work'&&a.sit,look:0,emote:a.state==='break'&&a.spot==='coffee'?'interact':null,talk:(id===selected||isPartner(a))&&a.state!=='go'&&!gestureLive(a),gesture:moving||held?null:gesturePose(a.gesture)},dt);}}

// ---- clicks / picking
const ray=new THREE.Raycaster(),ndc=new THREE.Vector2();
function rayAt(px,py){const r=canvas.getBoundingClientRect();ndc.set(((px-r.left)/r.width)*2-1,-((py-r.top)/r.height)*2+1);ray.setFromCamera(ndc,camera);return ray.ray;}
function planeHit(px,py,y){const r=rayAt(px,py);if(Math.abs(r.direction.y)<1e-4)return null;const t=(y-r.origin.y)/r.direction.y;if(t<0)return null;return{x:r.origin.x+r.direction.x*t,z:r.origin.z+r.direction.z*t};}
const floorY=()=>baseY();
// the floor under one thing (the city's ground rises and falls; the office, cave, lab and homes are flat)
const itemFloor=it=>yFor(P.mode,it.x,it.z);
// rooms inside the estates are in the city's list too: their boxes only count when he is near (a tap on Wayne Manor's roof from the street must not send him to its bathroom)
const rayItems=()=>interactables().filter(it=>P.mode!=='city'||!it.area||it.area==='city'||Math.hypot(it.x-P.x,it.z-P.z)<25);
function pickPersona(px,py){if(P.mode!=='office')return null;const h=planeHit(px,py,OFFY+.95);if(!h)return null;let best=null,bd=1.25;for(const id of ORDER){const a=AI[id],d=Math.hypot(a.x-h.x,a.z-h.z);if(d<bd){bd=d;best=id;}}return best;}
// boxes for things defined elsewhere: the lab hatch is a 2.6 m disc on the floor (a tall box would catch taps on the floor around it)
const BOX={hatch:it=>[it.x-2.7,0,it.z-2.7,it.x+2.7,.4,it.z+2.7],clock:it=>[it.x-.9,0,it.z-.9,it.x+.9,2.6,it.z+.9]};
function interactables(){return interactables1().map(it=>it.box||!BOX[it.k]?it:{...it,box:BOX[it.k](it)});}
function interactables1(){const L=interactables0();if(P.mode==='city'){L.push({k:'dion',x:DION_HOUSE.door[0],z:DION_HOUSE.door[1],r:3.2,go:[DION_HOUSE.door[0],DION_HOUSE.door[1]-2.4]});
    for(const e of EXITS)if(e.area===area)L.push({k:'exit',to:e.to,x:e.x,z:e.z,r:3.6,go:e.go});}
  const all=[...L,...amen.here(P.mode,P.home)];
  // outdoors only what stands in the area he is in (the others aren't drawn and can't be walked to)
  return P.mode==='city'?all.filter(it=>areaAt(it.x,it.z)===area):all;}
function interactables0(){if(P.mode==='cave'||P.mode==='lab')return places.interactables(P.mode);
  if(P.mode==='city')return[...places.interactables('city'),{k:'tower',x:25,z:-12.6,r:3.8,go:[25,-10.6]},{k:'studio',x:-25,z:-10.6,r:4.2,go:[-25,-7.6]},{k:'house',x:HOUSE.door[0],z:HOUSE.door[1],r:3.2,go:[HOUSE.door[0],HOUSE.door[1]+2.2]}];
  if(P.mode==='office')return[{k:'elev',x:office.elev.x,z:office.elev.z,r:2.4,go:office.elev.go},{k:'board',x:office.boardPos.x,z:office.boardPos.z,r:3.4,go:office.boardPos.go}];
  return[{k:'pc',x:home.pc.x,z:home.pc.z,r:1.6,go:home.pc.go,box:home.pc.box},{k:'hdoor',x:home.door.x,z:home.door.z,r:2.2,go:[home.door.x,home.door.z-.7],box:home.door.box},{k:'bed',x:home.bed.x,z:home.bed.z,r:2.2,go:home.bed.go,box:home.bed.box}];}
// Using a fixture, Sims-style: his character plays it (sits on the toilet, stands in the shower scrubbing, washes at the sink,
// steps into a public restroom out of sight) while the clock moves on, then the need fills (life.js) and he steps back out.
function useFixture(it,use){use=USES[use]?use:it.use;const u=USES[use];if(!u||busy)return;closePie();busy=true;closeDialogue();const pl=u.play||{},sx=P.x,sz=P.z;P.path=null;P.onArrive=null;
  P.yaw=Math.atan2(it.x-P.x,it.z-P.z);
  if(pl.on!=null){const f=pl.on;P.x=it.x+(sx-it.x)*f;P.z=it.z+(sz-it.z)*f;if(pl.sit)P.yaw=Math.atan2(sx-it.x,sz-it.z);}
  P.act={sit:!!pl.sit,emote:pl.emote||null,hide:!!pl.hide,use};toast(life.who.name+': '+u.verb+'…',2400);
  later(()=>{sky.set(sky.hour+u.mins/60);life.lastHour=null;life.fill(u.fx,u.moodlet);life.save();P.act=null;P.x=sx;P.z=sz;
    toast(use==='food'?'Food from the '+it.name.toLowerCase()+'. Hunger handled.':u.verb+': done.');busy=false;},(u.secs||2.2)*1000);}
// Tapping a fixture, Sims-style (owner, 2026-12-13): one obvious use (the toilet, the shower, a restroom, the coffee machine, a
// food stand) is used straight away, no menu; one with several (sink, fridge, stove, TV, couch) opens a pie menu of its uses.
function fixtureMenu(it,px,py){closePie();if(isDirect(it)){closeDialogue();walkToFixture(it);return;}
  const at=screenOf(it.x,1,it.z,px,py);openPie({x:at[0],y:at[1],title:it.name,items:actionsFor(it).map(k=>({label:USES[k].menu||USES[k].verb,pick:()=>{later(()=>walkToFixture(it,k),10);}}))});}
// where a world point shows on screen (the tap point when there is one)
function screenOf(x,y,z,px,py){if(px!=null&&py!=null)return[px,py];const v=new THREE.Vector3(x,floorY()+y,z).project(camera),r=canvas.getBoundingClientRect();return[(v.x+1)/2*r.width+r.left,(1-v.y)/2*r.height+r.top];}
// the walk there goes through the room's doorway even where the area's walking grid is too coarse to show it (pick.js routeTo)
function walkToFixture(s,use){const pa=routeTo(navFor(),P.x,P.z,s);if(!pa){toast("Can't find a way to the "+s.name.toLowerCase()+' from here.');return false;}
  if(selected)deselect();P.path=pa;P.arrived=false;P.onArrive=()=>useFixture(s,use);showRing(s.go[0],s.go[1]);toast('Heading to the '+s.name.toLowerCase()+'…');return true;}
function act(k,it){if(k==='use')return useFixture(it);if(k==='exit')return travel(it.to);if(k==='studio')return openPlace('studio');if(k==='pc'){P.yaw=Math.atan2(it.x-P.x,it.z-P.z);return ui.openBrowser('Computer');}if(k==='dion')return enterHome('dion');
  if(k==='clock')enterCave();else if(k==='hatch')enterLab();else if(k==='caveup')leaveUnder('wayne');else if(k==='labup')leaveUnder('mansion');
  else if(k==='tower'){rideUp();}else if(k==='elev'){rideDown();}else if(k==='house'){enterHome();}else if(k==='hdoor'){leaveHome();}
  else if(k==='bed'){toast(sky.real?'Sleeping…':'Sleeping… until 7:00 AM');fadeTo(1,500);later(()=>{if(!sky.real)sky.set(7,true);life.lastHour=null;life.fill({energy:100,hunger:-25,bladder:-45,hygiene:-15},'rested');life.save();fadeTo(0,700);toast('Good morning, '+life.who.name+'.'+(sky.real?'':' It is 7:00 AM.'));},700);}
  else if(k==='board'){boardFocus=4.5;toast('Live job board — every desk, how far along');}}
// A place that is a part of Empire OS (owner, 2026-12-13): inside the app it opens that screen; in a plain browser there's no app.
// people who are a door into a part of the app: Stephanie in her lab = the Laboratory (owner, 2026-12-13: "the lab is going to be stephanie lab for now")
const APP_OF={stephanie_lab:'lab'};
function openPlace(key){const r=ROUTES[key];if(!r)return;if(openRoute(r.route,r.params))toast('Opening '+r.what+'…',1800);else toast(r.name+' opens '+r.what+' — that works inside the Empire OS app.',4200);}
let boardFocus=0;
function handleTap(px,py){if(busy)return;closeDialogue(false);
  const pid=pickPersona(px,py);if(pid){selectPersona(pid);return;}
  const act0=pickActor(px,py);if(act0){talkToActor(act0);return;}
  if(P.mode===walkers.mode){const hw=planeHit(px,py,floorY()+.95),w=hw&&walkers.pick(hw);if(w){walkers.hold(w,40);talkToActor(w);return;}}
  // The tap's ray against a box around each whole thing (pick.js): the top of the bed, any face of a fixture, the upper half of
  // a door all count; and against each person walking about (residents, the crowd, the laptop walkers, the other playable
  // character). Whichever is in front wins. The screen-distance match below is only the fallback for things with no box.
  {const ray=rayAt(px,py),A={},B={};const who=pickWalker(ray,A),it=pickByRay(ray,rayItems(),itemFloor,Infinity,B);
    if(who&&A.t<=B.t){if(who.k==='me')selfPie(px,py);else if(who.k==='npc')talkToNpc(who.p);else if(who.k==='char')talkToChar(who.p);else talkToActor(who.p);return;}if(it){hitThing(it,px,py);return;}}
  // A door, elevator or sign is matched where it shows on screen, not only where the tap lands on the floor: a tap on the
  // upper part of a door hit the ground behind it and missed, so it took a few tries.
  {const r=canvas.getBoundingClientRect(),v=new THREE.Vector3();let best=null,bd=1e9;
    for(const it of interactables()){if(it.box)continue;v.set(it.x,floorY()+1.3,it.z).project(camera);if(v.z>1)continue;
      const sx=(v.x+1)/2*r.width+r.left,sy=(1-v.y)/2*r.height+r.top,d=Math.hypot(sx-px,sy-py),
        reach=Math.max(24,Math.min(44,it.r*450/Math.max(6,cam.dist)));if(d<reach&&d<bd){bd=d;best=it;}}
    if(best){hitThing(best,px,py);return;}}
  const h=planeHit(px,py,floorY()+.05);if(!h){return;}
  {const oc=pickOther(h);if(oc){talkToChar(oc);return;}}
  if(P.mode==='city'){const n=crowd.nearest(h.x,h.z+.0,1.9);if(n){talkToNpc(n);return;}}
  // (a thing with its own hit box is matched by the ray only; these looser matches are for the ones without, and tighter than they were)
  for(const it of interactables()){if(!it.box&&Math.hypot(h.x-it.x,h.z-it.z)<it.r*.6){hitThing(it,px,py);return;}}
  if(selected){deselect();}
  if(walkTo(h.x,h.z)){const nn=navFor().nearest(h.x,h.z,60);if(nn)showRing(nn[0],nn[1]);}}
// People walking about, by the ray through their whole body (pick.js): the photo residents (who were never looked for),
// the instanced street crowd and the laptop walkers. The nearest along the ray wins, so whoever is in front gets the tap.
function pickWalker(ray,res){const L=[],c=camera.position,near=(x,z)=>(x-c.x)**2+(z-c.z)**2<8100;
  if(P.mode==='city'){for(const n of crowd.list)if(near(n.x,n.z)&&areaAt(n.x,n.z)===area)L.push({k:'npc',p:n,x:n.x,z:n.z,y:groundY(n.x,n.z),r:.4,h:1.85});
    if(residents)for(const r of residents.list)if(r.fig&&r.fig.visible&&r.y!=null&&near(r.x,r.z))L.push({k:'actor',p:r,x:r.x,z:r.z,y:r.y,r:.5,h:2});}
  if(P.mode===walkers.mode)for(const w of walkers.list)if(P.mode!=='city'||areaAt(w.x,w.z)===area)L.push({k:'actor',p:w,x:w.x,z:w.z,y:walkers.y,r:.5,h:2});
  {const id=otherId(),f=figs[id],pos=life.s.chars[id].pos||DEFPOS[id];if(f&&f.visible&&(pos.mode||'city')===P.mode)L.push({k:'char',p:id,x:pos.x,z:pos.z,y:yFor(P.mode,pos.x,pos.z),r:.5,h:2});}
  if(!P.moving&&!P.act&&!busy&&player.visible)L.push({k:'me',p:P,x:P.x,z:P.z,y:baseY(),r:.45,h:1.9});
  return pickPeople(ray,L,undefined,res);}
function hitThing(it,px,py){if(it.k==='use')return fixtureMenu(it,px,py);if((it.k==='bed'||it.k==='pc')&&px!=null)return thingPie(it,px,py);{if(!walkTo(it.go[0],it.go[1],()=>act(it.k,it)))return toast("Can't find a way there from here.");toast(it.k==='exit'?'Heading to '+AREAS[it.to].name+'…':it.k==='use'?'Heading to the '+it.name.toLowerCase()+'…':it.k==='dion'?"Heading to Dion's house…":it.k==='tower'?'Heading to the elevator…':it.k==='studio'?'Heading into The Studio…':it.k==='pc'?'To the computer…':it.k==='house'?'Heading home…':it.k==='elev'?'Heading to the elevator…':it.k==='clock'?'To the grandfather clock…':it.k==='hatch'?'To the lab hatch…':'');}}
// people outside the office: Batman, Abraham, Doom, Stephanie's household, the lab crew
function pickActor(px,py){const h=planeHit(px,py,floorY()+.95);if(!h)return null;let best=null,bd=1.4;for(const a of places.actors){if(a.mode!==P.mode||!a.group.visible||(a.mode==='city'&&areaAt(a.x,a.z)!==area))continue;const d=Math.hypot(a.x-h.x,a.z-h.z);if(d<bd){bd=d;best=a;}}return best;}
function talkToActor(a){closeDialogue();if(a.resident)residents.hold(a,40,P);else if(a.speed)walkers.hold(a,40);walkTo(a.x,a.z,()=>actorMenu(a),1.9);toast('Walking over to '+a.name+'…');}
function actorMenu(a){{P.yaw=Math.atan2(a.x-P.x,a.z-P.z);if(a.resident)residents.hold(a,30,P);meetActor(a);const L=a.lines;const app=a.app||APP_OF[a.id];const pid=a.persona||a.id;{const d={who:`${a.name} — ${a.role}`,text:L.hi,options:[...(REALCHAT.has(pid)?[{label:'🗣 Speak',k:'speak'}]:[]),...(app?[{label:ROUTES[app].label||'Open '+ROUTES[app].what,k:'app:'+app}]:[]),{label:'💬 Social…',k:'social'},{label:'What is going on here?',text:L.a},{label:'Anything for me?',text:L.b},{label:'Goodbye',end:true}]};openDialogue(d,withSocial({id:a.id,name:a.name,real:REALCHAT.has(a.persona||a.id),persona:a.persona||a.id,ent:a,kind:a.resident?'resident':a.speed?'walker':'actor'},op=>{if(op.k==='speak'){later(()=>{closeDialogue();speakWith(pid,{x:()=>a.x,z:()=>a.z,y:(a.y||0)+2.1,keep:a.speed?()=>walkers.hold(a,3):null});},10);return{text:'',opts:[]};}if(op.k&&op.k.startsWith('app:')){openPlace(op.k.slice(4));return{text:L.go||'Opening it for you, sir.'};}return{text:op.text};},d));}}}
function swapTo(mode,x,z,msg,yaw=0){if(busy)return;busy=true;closeDialogue();if(selected)deselect();toast(msg,2600);fadeTo(1,500);later(()=>{setMode(mode);const nav=navFor(),nn=nav&&nav.nearest(x,z,30)||[x,z];P.x=nn[0];P.z=nn[1];P.yaw=yaw;P.path=null;snapCam();hint();fadeTo(0,650);busy=false;},650);}
function enterCave(){const c=places.places.cave;swapTo('cave',c.spawn.x,c.spawn.z,'Behind the grandfather clock… down to the Batcave.');}
function enterLab(){const l=places.places.lab;swapTo('lab',l.spawn.x,l.spawn.z,"Down the hatch… S.T.E.P.H.A.N.I.E.'s lab. Tap her to open the Laboratory.");}
function leaveUnder(to){const p=places.places;if(to==='wayne')swapTo('city',p.wayne.clock.x-1.5,p.wayne.clock.z+3.2,'Back up to Wayne Manor.');else swapTo('city',p.mansion.hatch.x,p.mansion.hatch.z-3.2,'Back up to the mansion.');}
// Every place he can go to (the Places menu, the phone, signs, the Home and Tower buttons): where he appears and facing which way.
// The same area = a quick fade; another area = the loading screen (goArea), never a walk.
const TRAVEL={
  city:{mode:'city',...AREAS.city.entry,label:'Empire City'},
  tower:{mode:'city',x:25,z:-8.6,yaw:Math.PI,label:'Empire Tower'},
  studio:{mode:'city',x:-25,z:-6.4,yaw:Math.PI,label:'The Studio'},
  suburbs:{mode:'city',...AREAS.suburbs.entry,label:'The Suburbs'},
  home:{mode:'city',x:HOUSE.door[0],z:HOUSE.door[1]+2.4,yaw:Math.PI,label:'Your house'},
  dion:{mode:'city',x:DION_HOUSE.door[0],z:DION_HOUSE.door[1]-2.4,yaw:0,label:"Dion's house"},
  park:{mode:'city',x:-57,z:110,yaw:0,label:'The park'},
  empirewood:{mode:'city',...AREAS.empirewood.entry,label:'Empire Wood'},
  wayne:{mode:'city',x:356,z:-52,yaw:Math.PI,label:'Wayne Manor'},
  mansion:{mode:'city',x:426,z:13,yaw:0,label:"S.T.E.P.H.A.N.I.E.'s mansion"},
  cave:{mode:'cave',label:'The Batcave'},lab:{mode:'lab',label:'The lab'},
  chapel:{mode:'city',...AREAS.chapel.entry,label:"Abraham's chapel"},
  latveria:{mode:'city',...AREAS.latveria.entry,label:'Latveria'},
};
function target(id){const t=TRAVEL[id];if(!t)return null;if(t.mode==='cave'||t.mode==='lab'){const sp=places.places[t.mode].spawn;return {...t,x:sp.x,z:sp.z,yaw:0};}return t;}
function travel(id){const t=target(id);if(!t||busy)return false;const to=areaOfPos(t);
  if(to!==area)return goArea(t);
  if(t.mode==='city'&&P.mode==='city'&&Math.hypot(P.x-t.x,P.z-t.z)<3)return false;
  swapTo(t.mode,t.x,t.z,t.mode==='cave'?'Straight down to the Batcave.':t.mode==='lab'?'Straight down to the lab.':'Off to '+t.label+'.',t.yaw||0);return true;}
// The loading screen between areas (a cut, like The Sims): black with the place's name while it streams in, then he is standing at
// its entrance. The old area is hidden at once, its buffers freed and its photos released (AreaSplit.set, stream.setArea).
const areaEl=$('areaLoad');if(q.has('capture'))areaEl.style.transition='none';
function goArea(t,{msg}={}){if(busy)return false;busy=true;closeDialogue();if(selected)deselect();P.path=null;const to=areaOfPos(t),A=AREAS[to],t0=performance.now();
  areaEl.querySelector('.an').textContent=t.label&&t.label!==A.name?A.name+' · '+t.label:A.name;areaEl.querySelector('.as').textContent=A.sub;areaEl.querySelector('.an').style.color=A.color;
  areaEl.querySelector('.ab i').style.width='0%';areaEl.style.display='flex';void areaEl.offsetWidth;areaEl.style.opacity=1;
  let tick=null;const done=new Promise(res=>later(async()=>{try{
    if(t.home){home=homes[t.home];P.home=t.home;}setMode(t.mode||'city');P.x=t.x;P.z=t.z;P.yaw=t.yaw||0;
    const nav=navFor(),nn=nav&&nav.nearest(P.x,P.z,30);if(nn){P.x=nn[0];P.z=nn[1];}snapCam();cam.yaw=t.mode==='city'?(t.yaw||0)+Math.PI:cam.yaw;
    setArea(to);placeCamera(0,true);stream.near(P.x,P.z);stream.near(camera.position.x,camera.position.z);
    const bar=areaEl.querySelector('.ab i');let k=0;tick=setInterval(()=>{k=Math.min(.95,k+.06);bar.style.width=(k*100|0)+'%';},120);
    await Promise.race([(window.__areaWait||stream.ready)(),new Promise(r=>setTimeout(r,q.has('capture')?3000:9000))]);
    const wait=Math.max(0,(q.has('capture')?0:1100)-(performance.now()-t0));await new Promise(r=>setTimeout(r,wait));
    clearInterval(tick);bar.style.width='100%';areaEl.style.opacity=0;setTimeout(()=>{areaEl.style.display='none';},q.has('capture')?0:450);
    hint();toast(msg||('Welcome to '+(t.label||A.name)+'.'),2600);res(true);}
    catch(e){console.warn('travel failed',e&&e.message);areaEl.style.opacity=0;areaEl.style.display='none';res(false);}
    finally{clearInterval(tick);busy=false;}},q.has('capture')?0:380));   // never leaves the game locked behind the screen
  return done;}
// persona select / info
function selectPersona(id){selected=id;const p=PERSONAS[id];selRing.material.color.set(p.color);selRing.visible=true;cam.dist=Math.min(cam.dist,16);renderPanel();$('panel').style.display='block';}
function deselect(){selected=null;selRing.visible=false;$('panel').style.display='none';cam.dist=Math.max(cam.dist,24);}
function renderPanel(){if(!selected)return;const p=PERSONAS[selected],a=AI[selected],js=jobs.forPersona(selected);
  $('panel').innerHTML=`<h3 style="color:${p.color}">${p.name}</h3><div class="role">${p.role}</div><div class="act">${a.state==='held'?'🤲 Being moved around…':a.state==='go'?'🚶 '+(a.act||'Walking'):'● '+a.act}</div>`+(js.length?js.map(j=>`<div style="font-size:12px">${j.title} · ${Math.round(j.percent)}%</div><div class="bar"><i style="width:${j.percent}%;background:${p.color}"></i></div>`).join(''):'<div style="font-size:12px;color:#9fc3e6">No live job right now.</div>')+
    `<div style="display:flex;gap:6px;margin-top:6px;flex-wrap:wrap"><button id="pTalk">💬 Talk</button><button id="pBreak">☕ Take a break</button><button id="pDesk">💼 Back to work</button><button id="pX">✕</button></div>`;
  $('pTalk').onclick=()=>talkToPersona(selected);$('pBreak').onclick=()=>{sendBreak(AI[selected],pickBreak());};$('pDesk').onclick=()=>sendDesk(AI[selected]);$('pX').onclick=deselect;}
// dialogue
let dlgOpen=false,talkNpc=null,dlgRedraw=null;
function openDialogue(d,onPick){dlgOpen=true;const e=$('dlg');e.style.display='block';const draw=(who,txt,opts)=>{dlgRedraw=(t2,o2)=>draw(who,t2,o2||opts);e.innerHTML=`<div class="who">${who}</div><div class="txt">${txt}</div><div class="opts"></div>`;const o=e.querySelector('.opts');
    opts.forEach(op=>{const b=document.createElement('button');b.textContent=op.label;b.onclick=()=>{if(op.end){closeDialogue(true);return;}const r=onPick(op);draw(d.who,r.text,r.opts||opts);};o.appendChild(b);});};draw(d.who,d.text,d.options);}
function closeDialogue(){closePie();dlgRedraw=null;if(talkNpc){talkNpc.talking=Math.min(talkNpc.talking,1.5);talkNpc=null;}dlgOpen=false;$('dlg').style.display='none';}
// his phone's Contacts (owner, 2026-12-13: "if I meet somebody, I start talking to them in-game, now they're in my contacts")
const ACTOR_GENDER={malaysia:'female',spock:'male',alien:'male',clone_blue:'female',clone_green:'female'};
function whereNow(place){if(place&&places.places[place]&&places.places[place].name)return places.places[place].name;const w=($('where').textContent||'').trim();return !w||w==='CITY'?'downtown Empire City':w.toLowerCase().replace(/(^|[\s·])\S/g,c=>c.toUpperCase());}
function meetPerson(c){if(c&&life.meet(c))toast(c.name+' is in your contacts now. Text them from 📱 Phone › Messages.',3200);}
function meetActor(a){const pid=a.persona||a.id;if(REALCHAT.has(pid))return meetPerson({id:'persona:'+pid,persona:pid,name:(ROSTER[pid]||{}).name||a.name,role:a.role||'',met:{where:whereNow(a.place)}});
  const g=ACTOR_GENDER[a.id];if(!g)return;meetPerson({id:'actor:'+a.id,name:a.name.charAt(0)+a.name.slice(1).toLowerCase(),gender:g,age:null,job:'',role:String(a.role||'').split('·')[0].trim(),look:'',met:{where:whereNow(a.place)},backstory:''});}
function talkToNpc(n){n.talking=40;n.path=null;talkNpc=n;walkTo(n.x,n.z,()=>{n.talking=14;meetPerson(crowdIdentity(n,whereNow()));n.yaw=Math.atan2(P.x-n.x,P.z-n.z);P.yaw=Math.atan2(n.x-P.x,n.z-P.z);const d0=crowd.dialogue(n);const L=n.kind.lines;const d={...d0,options:[{label:'💬 Social…',k:'social'},...d0.options]};
    openDialogue(d,withSocial({id:'npc:'+n.name,name:n.name,ent:n,kind:'npc'},op=>({text:op.text}),d));},1.7);toast('Walking over to '+n.name+'…');}
function talkToPersona(id){const a=AI[id];if(a.state!=='held'){a.state='idle';a.path=null;a.then=null;a.wait=45;a.sit=false;a.act='Talking with you';}
  walkTo(a.x,a.z,()=>{P.yaw=Math.atan2(a.x-P.x,a.z-P.z);personaMenu(id);},id==='ara'?2.2:1.7);}
function personaMenu(id){const a=AI[id],p=PERSONAS[id];{const d={who:`${p.name} — ${p.role}`,text:`Mr. Burrus. ${a.act}.`,options:[{label:'🗣 Speak',k:'speak'},{label:'💬 Social…',k:'social'},{label:'What are you on?',k:'job'},{label:'How is it going?',k:'how'},{label:'Take a break',k:'break'},{label:'Back to work',k:'desk'},{label:'Goodbye',end:true}]};
    openDialogue(d,withSocial({id,name:p.name,real:true,persona:id,ent:a,kind:'persona'},op=>{if(op.k==='speak'){later(()=>{closeDialogue();speakWith(id,{x:()=>a.x,z:()=>a.z,y:OFFY+2.1,keep:()=>{if(a.state==='idle')a.wait=Math.max(a.wait,3);}});},10);return{text:'',opts:[]};}if(op.k==='job'){const js=jobs.forPersona(id);return{text:js.length?js.map(j=>`${j.title}: ${Math.round(j.percent)}% — ${j.step}`).join('. '):`${a.act}. Nothing queued behind it.`};}
      if(op.k==='how')return{text:talkLines[id]};if(op.k==='break'){sendBreak(a,pickBreak());return{text:'Understood, sir. Ten minutes.'};}sendDesk(a);return{text:'Right back to it.'};},d));}}

// ---- transitions
let t=0,busy=false;
const timers=[];function later(fn,ms){timers.push({at:t+ms/1000,fn});}
function setMode(m){closeDialogue();releasePartner();cam.loose=false;sky.setOutdoor(m==='city');if(talk)talk.close();P.mode=m;sky.setInterior(m==='office');hint();const off=m==='office',hm=m==='home';for(const [hid,h] of Object.entries(homes)){const v=hm&&hid===P.home;for(const o of h.meshes)o.visible=v;for(const l of h.lights)l.visible=v;}amen.setMode(m,P.home);
  places.setMode(m);cityShown(m);if(off)cam.dist=26;if(m==='city')cam.dist=34;if(hm)cam.dist=14;if(m==='cave'||m==='lab')cam.dist=30;}
function rideUp(){if(busy)return;closeDialogue();busy=true;toast('Elevator going up…',3200);P.path=null;
  // 0-1.4s: camera rises along the tower, fade at 1.5s, switch, then zoom into the office
  const t0=t;cam.rise={t0,from:{ty:cam.ty,dist:cam.dist,pitch:cam.pitch},dur:3.4};
  later(()=>fadeTo(1,500),1500);
  later(()=>{setMode('office');P.x=office.elev.go[0]-.2;P.z=office.elev.go[1];P.yaw=Math.atan2(office.elev.go[0]-office.elev.x,office.elev.go[1]-office.elev.z);P.path=null;snapCam();cam.yaw=0;cam.pitch=.9;cam.dist=36;fadeTo(0,700);},2100);
  later(()=>{cam.rise=null;busy=false;hint();toast('Empire Tower · the office. Tap a persona.',3200);},3600);}
function rideDown(){if(busy)return;closeDialogue();busy=true;toast('Elevator going down…',3000);later(()=>fadeTo(1,500),900);
  later(()=>{if(selected)deselect();setMode('city');P.x=25;P.z=-10.6;P.yaw=0;P.path=null;snapCam();cam.dist=30;fadeTo(0,700);},1500);later(()=>{busy=false;hint();},2300);}
function enterHome(id='tarell'){if(busy)return;busy=true;toast(id==='dion'?"Dion's house.":'Welcome home.');fadeTo(1,500);later(()=>{home=homes[id];P.home=id;setMode('home');P.x=home.spawn.x;P.z=home.spawn.z;P.yaw=Math.PI;P.path=null;snapCam();fadeTo(0,600);busy=false;},650);}
function leaveHome(){if(busy)return;busy=true;fadeTo(1,500);later(()=>{setMode('city');const dn=P.home==='dion';P.x=dn?DION_HOUSE.door[0]:HOUSE.door[0];P.z=dn?DION_HOUSE.door[1]-2.6:HOUSE.door[1]+2.4;P.yaw=dn?Math.PI:0;P.path=null;snapCam();fadeTo(0,600);busy=false;},650);}
function snapCam(){cam.loose=false;const t=P;cam.tx=t.x;cam.tz=t.z;cam.ty=baseY()+1;cam.sx=cam.tx;cam.sy=cam.ty;cam.sz=cam.tz;}

// ---- input
const ptrs=new Map();let drag=null,pinch0=0,twist0=null,mid0=null,downAt=0,prevDown=null;
// Free camera (owner, 2026-12-13: "I don't like how the camera is locked on me, I should be able to go wherever with the
// camera"): one finger drags the view around (the camera stops following him until ◎ or a new place), two fingers pinch to
// zoom, twist to turn and slide up/down to tilt; with a mouse, left-drag moves, right-drag turns. cam.px/pz = where it looks.
function panBy(dx,dy){if(!cam.loose){cam.loose=true;cam.px=cam.tx;cam.pz=cam.tz;}
  const k=cam.dist*.0021,sy=Math.sin(cam.yaw),cy=Math.cos(cam.yaw);
  cam.px+=(-cy*dx-sy*dy)*k;cam.pz+=(sy*dx-cy*dy)*k;
  const lim=P.mode==='city'?160:P.mode==='office'?22:14,ox=cam.px-P.x,oz=cam.pz-P.z,d=Math.hypot(ox,oz);if(d>lim){cam.px=P.x+ox/d*lim;cam.pz=P.z+oz/d*lim;}}
function follow0(){cam.loose=false;}
canvas.addEventListener('contextmenu',e=>e.preventDefault());
canvas.addEventListener('pointerdown',e=>{canvas.setPointerCapture(e.pointerId);ptrs.set(e.pointerId,{x:e.clientX,y:e.clientY,sx:e.clientX,sy:e.clientY,moved:false});downAt=performance.now();
  if(ptrs.size===1){// owner, 2026-12-13: "1 click hold to drag, double click hold to rotate camera" (mouse or finger); right / middle / shift-drag turn too
  const now=performance.now(),dbl=prevDown&&now-prevDown.t<380&&Math.hypot(e.clientX-prevDown.x,e.clientY-prevDown.y)<36;prevDown=dbl?null:{t:now,x:e.clientX,y:e.clientY};
  const turn=dbl||(e.pointerType==='mouse'&&(e.button===1||e.button===2||e.shiftKey));const pid=turn?null:pickPersona(e.clientX,e.clientY);drag={pid,turn};if(e.button===1)e.preventDefault();}else{drag=null;const [a,b]=[...ptrs.values()];pinch0=Math.hypot(a.x-b.x,a.y-b.y);twist0=Math.atan2(b.y-a.y,b.x-a.x);mid0=(a.y+b.y)/2;}});
canvas.addEventListener('pointermove',e=>{const p=ptrs.get(e.pointerId);if(!p)return;const dx=e.clientX-p.x,dy=e.clientY-p.y;p.x=e.clientX;p.y=e.clientY;
  if(Math.hypot(p.x-p.sx,p.y-p.sy)>9)p.moved=true;
  if(ptrs.size===2){const [a,b]=[...ptrs.values()],d=Math.hypot(a.x-b.x,a.y-b.y),an=Math.atan2(b.y-a.y,b.x-a.x),my=(a.y+b.y)/2;
    if(pinch0>0){cam.dist=clamp(cam.dist*pinch0/d,cam.min,cam.max);}pinch0=d;
    if(twist0!=null){let da=an-twist0;if(da>Math.PI)da-=2*Math.PI;if(da<-Math.PI)da+=2*Math.PI;cam.yaw+=da;}twist0=an;
    if(mid0!=null)cam.pitch=clamp(cam.pitch+(my-mid0)*.0045,.2,1.38);mid0=my;return;}
  if(!p.moved||!drag)return;
  if(drag.pid&&P.mode==='office'){const a=AI[drag.pid];if(a.state!=='held'){a.state='held';a.sit=false;a.path=null;a.act='Being moved';selectPersona(drag.pid);}const h=planeHit(e.clientX,e.clientY,OFFY);if(h){a.x=clamp(h.x,11.6,38.4);a.z=clamp(h.z,-34.4,-17.6);}}
  else if(drag.turn){cam.yaw-=dx*.0065;cam.pitch=clamp(cam.pitch+dy*.0045,.2,1.38);}
  else panBy(dx,dy);});
const up=e=>{const p=ptrs.get(e.pointerId);if(!p)return;ptrs.delete(e.pointerId);
  if(drag&&drag.pid&&AI[drag.pid].state==='held'){const a=AI[drag.pid];const nn=office.nav.nearest(a.x,a.z,8);if(nn){a.x=nn[0];a.z=nn[1];}a.state='idle';a.wait=6;a.act='Standing around, wondering why';a.path=null;toast(PERSONAS[a.id].name+' dropped. They will head back soon.');}
  else if(!p.moved&&ptrs.size===0)handleTap(p.x,p.y);if(ptrs.size===0){drag=null;pinch0=0;}if(ptrs.size<2){twist0=null;mid0=null;}};
canvas.addEventListener('pointerup',up);canvas.addEventListener('pointercancel',up);
canvas.addEventListener('wheel',e=>{e.preventDefault();let d=e.deltaY*(e.deltaMode===1?33:e.deltaMode===2?400:1);if(e.ctrlKey)d*=3;
  d=clamp(d,-120,120);cam.dist=clamp(cam.dist*Math.exp(d*.0012),cam.min,cam.max);},{passive:false});
$('zIn').onclick=()=>cam.dist=clamp(cam.dist*.8,cam.min,cam.max);$('zOut').onclick=()=>cam.dist=clamp(cam.dist*1.25,cam.min,cam.max);$('rL').onclick=()=>cam.yaw+=.5;$('rC').onclick=()=>{follow0();toast('Camera back on you.',1400);};$('rR').onclick=()=>cam.yaw-=.5;
$('bTime').onclick=()=>{if(sky.real){const w=sky.wx;toast(fmtClock()+' Eastern'+(w.temp!=null?' · '+w.temp+'°F':'')+(w.label?' · '+w.label:'')+' in Waldorf, MD',3600);return;}const t=[7,12,18.6,22.5];const n=t.find(x=>x>sky.hour+.2)??t[0];sky.set(n,true);toast('Time: '+fmtClock());};
// Tower: in the city he walks to the elevator as before; from anywhere else it's the loading screen to the tower's doors.
$('bTower').onclick=()=>{if(busy)return;if(P.mode==='city'&&area==='city'){walkTo(25,-10.6,()=>act('tower'));toast('Walking to the Empire Tower…');}else if(P.mode==='office')walkTo(office.elev.go[0],office.elev.go[1],()=>act('elev'));else travel('tower');};
// Home: from another area (the office included) the loading screen puts him at his front door, no walk across town (owner, 2026-12-13);
// in the suburbs he walks the few steps in; at home it takes him out the door.
$('bHome').onclick=()=>{if(busy)return;const dn=life.s.player==='dion';if(P.mode==='home')return walkTo(home.door.x,home.door.z-.7,()=>act('hdoor'));
  if(P.mode==='city'&&area==='suburbs'){toast(dn?"Heading in to Dion's…":'Heading in…',2400);if(dn)walkTo(DION_HOUSE.door[0],DION_HOUSE.door[1]-2.4,()=>act('dion'));else walkTo(HOUSE.door[0],HOUSE.door[1]+2.2,()=>act('house'));return;}
  travel(dn?'dion':'home');};
$('bPlaces').onclick=()=>{const e=$('places');e.style.display=e.style.display==='block'?'none':'block';};
for(const b of document.querySelectorAll('#places button[data-go]'))b.onclick=()=>{$('places').style.display='none';travel(b.dataset.go);};
$('bHelp').onclick=()=>$('help').style.display='block';$('hClose').onclick=()=>$('help').style.display='none';

const byName=Object.fromEntries(Object.values(PERSONAS).map(p=>[p.name.toLowerCase(),p.id]));
function mapJobs(j){const a=Array.isArray(j)?j:Array.isArray(j&&j.jobs)?j.jobs:[];return a.filter(x=>x&&typeof x==='object').map(x=>({persona:x.persona&&PERSONAS[x.persona]?x.persona:(byName[String(x.personaName||'').toLowerCase()]||'ara'),title:String(x.title||'Job').slice(0,60),percent:clamp(Number(x.percent)||0,0,100),step:String(x.current||x.step||'').slice(0,80)}));}
// ---- live jobs (optional external feed: ?jobs=<url> returning [{personaName|persona,title,percent,current}])
if(q.get('jobs')){const pull=async()=>{try{const r=await fetch(q.get('jobs'));jobs.setExternal(mapJobs(await r.json()));}catch(e){}};pull();setInterval(pull,5000);}

// ---- social menu, the other playable character, the phone + HUD
const REALCHAT=new Set(Object.keys(ROSTER));   // every persona on his server (talkbox.js ROSTER)
// The social side of a conversation: the result line and the relationship bars in the dialogue, the choices in a pie menu
// around the person (Sims-style groups: Friendly, Romance, Mean, Other; only what's open with them right now).
function socialView(t,line){return{text:(line?`<div style="margin-bottom:6px">${line}</div>`:'')+relBars(life,t.id,t.name),opts:[{label:'💬 Social…',k:'social'},...(t.real?[{label:'🗣 Speak',real:true}]:[]),{label:'Back',back:true}]};}
function withSocial(t,h,base){setPartner(t);return op=>{if(op.k==='social'){later(()=>socialPie(t),10);return socialView(t,'');}if(op.social)return socialView(t,socialAct(t,op.social));
  if(op.real){later(()=>{closeDialogue();speakWith(t.persona,t.at||null);},10);return{text:'',opts:[]};}if(op.back){closePie();return{text:base.text,opts:base.options};}return h(op);};}
function partnerPos(c){if(!c)return null;if(c.kind==='char'){const ch=life.s.chars[c.id];if(!ch)return null;if(!ch.pos)ch.pos={...DEFPOS[c.id]};return ch.pos;}return c.ent;}
function socialPie(t){if(!dlgOpen)return;const pp=partnerPos(t)||P,at=screenOf(pp.x,1.5,pp.z);
  const items=socialGroups(life,t).map(g=>({label:g.label,group:true,pick:()=>({title:g.label.replace(/^\S+\s/,''),items:g.acts.map(a=>({label:a.label,pick:()=>{const line=socialAct(t,a.social);if(dlgRedraw){const v=socialView(t,line);dlgRedraw(v.text,v.opts);}}}))})}));
  if(t.real)items.push({label:'🗣 Speak',pick:()=>{later(()=>{closeDialogue();speakWith(t.persona,t.at||null);},10);}});
  openPie({x:at[0],y:at[1],title:t.name,items});}
// one social action: the outcome (social.js), then both of them act it out (gestures.js) — stepping in first for a hug, a kiss,
// a high five, a slow dance; a no plays the other person's refusal instead
function socialAct(t,key){if(gestureLive(P)&&P.gesture&&P.gesture.social)return 'One thing at a time…';const r=runSocial(life,t,key);if(!r)return '';if(!r.locked)playSocial(t,key,r.ok);return r.line;}
function playSocial(t,key,ok){const an=socialAnim(key,ok),pp=partnerPos(t),ge=t.kind==='char'?charG[t.id]:t.ent;if(!ge)return;
  if(t.kind==='persona'&&ge.state!=='held'){if(ge.state!=='idle'){ge.state='idle';ge.path=null;ge.then=null;}ge.sit=false;ge.wait=Math.max(ge.wait||0,an.secs+4);}
  if(t.kind==='npc'){ge.path=null;ge.talking=Math.max(ge.talking||0,an.secs+2);}
  if(t.kind==='resident'||t.kind==='walker'){ge.path=null;ge.wait=Math.max(ge.wait||0,an.secs+2);}
  setPartner(t);
  const go=()=>{if(pp)P.yaw=Math.atan2(pp.x-P.x,pp.z-P.z);const g=startGesture(P,an.me,undefined,an.secs);if(g)g.social=key;startGesture(ge,an.them,undefined,an.secs);
    if(pp&&t.kind!=='actor'){if(t.kind==='char')pp.yaw=Math.atan2(P.x-pp.x,P.z-pp.z);else ge.yaw=Math.atan2(P.x-pp.x,P.z-pp.z);}};
  if(pp&&an.close>0){const d=Math.hypot(P.x-pp.x,P.z-pp.z),nav=navFor();if(d>an.close+.06&&d<6){const k=an.close/d,tx=pp.x+(P.x-pp.x)*k,tz=pp.z+(P.z-pp.z)*k;if(nav&&nav.at&&!nav.at(tx,tz)&&!nav.at((tx+P.x)/2,(tz+P.z)/2)){go();return;}   // never step into a counter or a wall: act it out from where he stands

      P.path=[[tx,tz]];P.arrived=false;P.gesture=null;P.onArrive=()=>{P.x=tx;P.z=tz;go();};return;}}
  go();}
// Who he is talking to stays in front of him, facing him, while the conversation lasts (owner, 2026-12-13: they walked away
// while still "talking"): the dialogue, the pie menu, the chat window beside them or a social action still playing keep them;
// when all of that is over (or he walks off) they go back to what they were doing.
let convo=null;const charG={tarell:{id:'tarell'},dion:{id:'dion'}};
function isPartner(e){return !!convo&&convo.ent===e;}
function setPartner(t){if(!t||!t.ent)return;if(convo&&convo.ent!==t.ent)releasePartner();if(!convo)convo={ent:t.ent,kind:t.kind,id:t.id,mode:P.mode};}
function releasePartner(){const c=convo;convo=null;if(!c)return;const e=c.ent;if(c.kind==='npc')e.talking=Math.min(e.talking||0,1.5);else if(c.kind==='resident'||c.kind==='walker'){e.wait=Math.min(e.wait||0,1.5);e.talkingTo=null;}else if(c.kind==='persona'&&e.state==='idle')e.wait=Math.min(e.wait||0,8);}
function keepPartner(dt){if(!convo)return;const c=convo,e=c.ent,pp=partnerPos(c);
  const active=dlgOpen||pieOpen()||!!(talk&&talk.open)||gestureLive(P)||gestureLive(e);
  if(!active||!pp||P.mode!==c.mode||(!P.path&&Math.hypot(pp.x-P.x,pp.z-P.z)>7)){releasePartner();return;}
  const turn=(cur,want)=>{const df=((want-cur+Math.PI)%(Math.PI*2)+Math.PI*2)%(Math.PI*2)-Math.PI;return cur+df*Math.min(1,dt*8);},want=Math.atan2(P.x-pp.x,P.z-pp.z);
  if(c.kind==='npc'){e.talking=Math.max(e.talking||0,1.5);e.path=null;e.yaw=turn(e.yaw||0,want);}
  else if(c.kind==='resident'||c.kind==='walker'){e.path=null;e.wait=Math.max(e.wait||0,1.5);e.talkingTo=P;e.yaw=turn(e.yaw||0,want);}
  else if(c.kind==='persona'){if(e.state!=='held'){if(e.state==='go'){e.state='idle';e.path=null;e.then=null;}if(e.state==='idle'){e.wait=Math.max(e.wait||0,3);if(!e.sit)e.yaw=turn(e.yaw||0,want);}}}
  else if(c.kind==='char'){pp.yaw=turn(pp.yaw||0,want);}
  if(!P.path&&!P.act)P.yaw=turn(P.yaw,Math.atan2(pp.x-P.x,pp.z-P.z));}
// tap his own character: what he can do on his own
function selfPie(px,py){closeDialogue();const nm=life.who.name;
  openPie({x:px,y:py,title:nm,items:[...SELF_ACTS.map(a=>({label:a.label,pick:()=>{P.path=null;P.onArrive=null;startGesture(P,a.g);life.fill(a.fx,a.moodlet);life.save();toast(nm+': '+a.label.replace(/^\S+\s/,'').toLowerCase()+'…',2000);}})),
    {label:'📱 Open my phone',pick:()=>{ui.openPhone('home');}}]});}
// a timed activity at a thing (the bed's nap, the computer's games): like a fixture, the clock moves on and the needs fill
function doTimed(it,a){if(busy)return;busy=true;closeDialogue();P.yaw=Math.atan2(it.x-P.x,it.z-P.z);P.act={sit:!!a.sit,emote:a.emote||null,use:a.key};toast(life.who.name+': '+a.verb+'…',2400);
  later(()=>{sky.set(sky.hour+a.mins/60);life.lastHour=null;life.fill(a.fx,a.moodlet);life.save();P.act=null;toast(a.verb+': done.');busy=false;},(a.secs||2.6)*1000);}
const THING={bed:[{label:'😴 Sleep',k:'sleep'},{label:'💤 Take a nap',verb:'Napping',fx:{energy:35},mins:60,secs:3},{label:'🛏 Relax on the bed',verb:'Relaxing',fx:{fun:10,energy:8},mins:20,secs:2.6}],
  pc:[{label:'🌐 Browse the web',k:'browse'},{label:'🎮 Play computer games',verb:'Playing computer games',fx:{fun:45,energy:-3},moodlet:'laugh',mins:60,secs:3.5,emote:'interact'},{label:'💼 Do some work',verb:'Working',fx:{fun:-5,energy:-6},moodlet:'work',mins:60,secs:3.5,emote:'interact'}]};
function thingPie(it,px,py){closeDialogue();const L=THING[it.k];if(!L)return;
  openPie({x:px,y:py,title:it.k==='bed'?'Bed':'Computer',items:L.map(a=>({label:a.label,pick:()=>{const fin=a.k==='sleep'?()=>act('bed',it):a.k==='browse'?()=>act('pc',it):()=>doTimed(it,{...a,key:it.k});
    later(()=>{if(!walkTo(it.go[0],it.go[1],fin))toast("Can't find a way there from here.");else toast(it.k==='bed'?'To the bed…':'To the computer…');},10);}}))});}
function updateOther(dt){const id=otherId(),f=figs[id],pos=life.s.chars[id].pos||DEFPOS[id];figs[life.s.player].visible=!(P.act&&P.act.hide);
  const vis=pos.mode===P.mode&&(pos.mode!=='home'||pos.home===P.home)&&areaOfPos(pos)===area;f.visible=vis;if(!vis)return;f.position.set(pos.x,yFor(pos.mode,pos.x,pos.z),pos.z);f.rotation.y=pos.yaw||0;f.userData.setPose({moving:false,gesture:gesturePose(charG[id].gesture)},dt);}
function pickOther(h){const id=otherId(),pos=life.s.chars[id].pos||DEFPOS[id];if(!figs[id].visible)return null;return Math.hypot(pos.x-h.x,pos.z-h.z)<1.4?id:null;}
function talkToChar(id){const pos=life.s.chars[id].pos||DEFPOS[id],nm=PLAYABLE[id].name;walkTo(pos.x,pos.z,()=>{P.yaw=Math.atan2(pos.x-P.x,pos.z-P.z);
  const d={who:nm,text:id==='dion'?'Dion nods. "What\'s good?"':'"What\'s up, Dion?"',options:[{label:'💬 Social…',k:'social'},{label:'▶ Play as '+nm,k:'swap'},{label:'Goodbye',end:true}]};
  openDialogue(d,withSocial({id,name:nm,ent:charG[id],kind:'char'},op=>{if(op.k==='swap'){later(()=>{closeDialogue();switchPlayer();},10);return{text:'Switching…',opts:[]};}return{text:''};},d));},1.6);}
function placeAs(pos){home=homes[pos.home||'tarell'];P.home=pos.home||'tarell';setMode(pos.mode||'city');P.x=pos.x;P.z=pos.z;P.yaw=pos.yaw||0;P.path=null;const nav=navFor(),nn=nav&&nav.nearest(P.x,P.z,30);if(nn){P.x=nn[0];P.z=nn[1];}snapCam();}
function switchPlayer(){if(busy)return;const from=life.s.player,to=otherId(),tp=life.s.chars[to].pos||DEFPOS[to];
  // the other one is in another area: the loading screen, then play on as them where they are
  if(areaOfPos(tp)!==area){life.s.chars[from].pos={mode:P.mode,x:P.x,z:P.z,yaw:P.yaw,home:P.home};life.s.player=to;player=figs[to];life.lastHour=null;life.touch();life.save(true);
    return goArea({mode:tp.mode||'city',x:tp.x,z:tp.z,yaw:tp.yaw||0,home:tp.home,label:PLAYABLE[to].name},{msg:'Now playing '+PLAYABLE[to].name+'.'});}
  busy=true;closeDialogue();if(selected)deselect();life.s.chars[from].pos={mode:P.mode,x:P.x,z:P.z,yaw:P.yaw,home:P.home};
  fadeTo(1,450);later(()=>{life.s.player=to;player=figs[to];placeAs(life.s.chars[to].pos||DEFPOS[to]);life.lastHour=null;life.touch();life.save(true);fadeTo(0,600);busy=false;toast('Now playing '+PLAYABLE[to].name+'.');},500);}
const ui=new LifeUI({api,life,PERSONAS,ORDER,toast,onSwitch:switchPlayer,mount:document.body});
// the chat box beside a persona (talkbox.js); the phone's Messages opens it too, docked at the side
talk=new TalkBox({api,toast,names:id=>PERSONAS[id]||ROSTER[id]||{name:id,color:'#9fc3e6'},
  project:(x,y,z)=>{const v=new THREE.Vector3(x,y,z).project(camera),r=canvas.getBoundingClientRect();return{x:(v.x+1)/2*r.width+r.left,y:(1-v.y)/2*r.height+r.top,z:v.z};}});
ui.onTalk=id=>speakWith(id);   // the phone's Messages
// the phone's Map: the same places as 🧭 Places, grouped by area; another area = the loading screen
const MAP=[['city',['tower','studio']],['suburbs',['home','dion','park']],['empirewood',['wayne','cave','mansion','lab']],['chapel',['chapel']],['latveria',['latveria']]];
ui.onMap=scr=>{scr.innerHTML=ui.head('Map')+MAP.map(([a,ids])=>`<div class="note" style="color:${AREAS[a].color};margin-top:8px">${AREAS[a].name.toUpperCase()}${a===area?' · YOU ARE HERE':''}</div>`+
    ids.map(id=>`<div class="li" data-go="${id}">${TRAVEL[id].label}<small>${a===area?'here':'travel'}</small></div>`).join('')).join('');
  ui.wire(scr);scr.querySelectorAll('[data-go]').forEach(d=>d.onclick=()=>{ui.closePhone();travel(d.dataset.go);});};
// Speak: in the app, its own chat screen in a window beside the persona (GameScreen) and the camera frames them in the open
// part of the screen; in a browser, the text box (talkbox.js). at = {x(), z(), y, keep()} for a persona standing here.
function speakWith(id,at=null){talkKeep=at&&at.keep||null;
  if(inApp()){chatFocus=at;openChat(id);return;}
  talk.show(id,at?{anchor:()=>[at.x(),at.y,at.z()],near:()=>[at.x(),at.z()]}:{});}
let chatFrac=0;   // how much of the screen's width the app's chat window covers (it tells us)
window.__appEvent=(m)=>{if(!m)return;if(m.type==='chatOpened'){chatFrac=Math.max(0,Math.min(.7,+m.frac||0));}
  if(m.type==='chatClosed'){chatFrac=0;chatFocus=null;talkKeep=null;camera.clearViewOffset();}};
addEventListener('keydown',e=>{if(e.key==='Escape'&&talk.open)talk.close();});

// ---- main loop
let boardT=0,lastFrame=performance.now(),slow=0,streamT=0,sweepT=0;
function step(dt){t+=dt;clock.t=t;keepPartner(dt);
  // streaming (stream.js): what's near him or the camera loads, four times a second
  // his area follows wherever he is (every way of moving him lands here); crossing into another area only ever happens behind goArea's screen
  {const a=areaOfPos(P);if(a!==area)setArea(a);}
  streamT-=dt;if(streamT<=0){streamT=.25;stream.near(P.x,P.z);stream.near(camera.position.x,camera.position.z);stream.update([[P.x,P.z],[camera.position.x,camera.position.z]],.25);sweepT=(sweepT||0)+1;if(sweepT%4===0)split.sweep();}for(let i=timers.length-1;i>=0;i--){if(timers[i].at<=t){const f=timers[i].fn;timers.splice(i,1);f();}}
  $('hint').style.display=(selected||dlgOpen)?'none':'block';life.tick(sky.hour,dt);P.speed=life.me.needs.energy<15?3.5:4.6;life.me.pos={mode:P.mode,x:P.x,z:P.z,yaw:P.yaw,home:P.home};updatePlayer(dt);updateOther(dt);ui.tick(dt);updatePersonas(dt);if(P.mode==='city'){crowd.update(dt,t);if(residents)residents.update(dt,camera,groundY);}lodFigures();if(P.mode==='city')cars.update(dt);jobs.tick(dt);
  if(chatFocus){cam.tx=chatFocus.x();cam.tz=chatFocus.z();cam.dist=Math.min(cam.dist,11);}   // speaking: the persona in frame
  else if(cam.loose){cam.tx=cam.px;cam.tz=cam.pz;cam.ty=(P.mode==='city'?heightAt(cam.px,cam.pz):baseY())+1;}   // he moved the camera: it stays put
  else if(!selected||P.mode!=='office'){cam.tx=P.x;cam.tz=P.z;cam.ty=P.y+1;}else{const a=AI[selected];cam.tx=a.x;cam.tz=a.z;cam.ty=OFFY+1;}
  if(selected&&P.mode==='office'){const a=AI[selected];selRing.position.set(a.x,OFFY+.1,a.z);}
  if(boardFocus>0){boardFocus-=dt;cam.tx=office.boardPos.x;cam.tz=office.boardPos.z;cam.ty=OFFY+1.8;cam.dist=Math.min(cam.dist,12);if(boardFocus<=0)recenter();}
  if(cam.rise){const u=clamp((t-cam.rise.t0)/cam.rise.dur,0,1),e=smooth(0,1,u);if(P.mode==='city'){cam.ty=lerp(cam.rise.from.ty,OFFY+1.5,smooth(0,.5,u));cam.dist=lerp(cam.rise.from.dist,22,smooth(0,.5,u));cam.pitch=lerp(cam.rise.from.pitch,.72,e);cam.tx=25;cam.tz=-18;}}
  else if(P.mode==='office'&&cam.dist>cam.max)cam.dist=cam.max;
  // door animation
  const near=P.mode==='office'?Math.hypot(P.x-office.elev.x,P.z-office.elev.z)<4.5:false;const o=near||busy&&P.mode==='office'?.8:0;{const ax=office.doors.axis||'x';office.doors.l.position[ax]+=((office.doors.lx-o)-office.doors.l.position[ax])*Math.min(1,dt*5);office.doors.r.position[ax]+=((office.doors.rx+o)-office.doors.r.position[ax])*Math.min(1,dt*5);}
  boardT-=dt;if(boardT<=0){boardT=P.mode==='office'?.5:2;drawBoard(office.board,jobs.jobs);}
  if(selected&&Math.floor(t*4)!==Math.floor((t-dt)*4))renderPanel();
  // day/night
  sky.update(dt,{x:cam.sx,y:cam.sy,z:cam.sz},camera);places.update(dt,P.mode,P);walkers.update(dt,P,P.mode===walkers.mode);places.light(sky,P.mode,P);if(world.shopMat)world.shopMat.emissiveIntensity=sky.s.night*.55;
  const g=sky.win;for(const m of world.winMats)m.emissiveIntensity=.03+g*.8;world.lampMat.emissiveIntensity=sky.s.night*1.6;
  const lit=Math.min(1,.15+sky.s.night)*(P.mode==='office'?1:0);office.lights.forEach(l=>l.intensity=lit*(mobile?130:90));
  for(const m of office.holoMeshes)m.rotation.y+=dt*.8;
  world.water.offset.x+=dt*.004;world.water.offset.y+=dt*.002;
  if(P.mode==='city'){const z=places.zone('city',P.x,P.z),w=z==='chapel'?'ABRAHAM\'S CHAPEL':z==='wayne'?'EMPIRE WOOD · WAYNE MANOR':z==='mansion'?'EMPIRE WOOD · THE MANSION':z==='keep'?'LATVERIA · THRONE HALL':(AREAS[area]||AREAS.city).name.toUpperCase();if($('where').textContent!==w)$('where').textContent=w;}
  $('clock').textContent=fmtClock()+(sky.wx&&sky.wx.temp!=null?' · '+sky.wx.temp+'°F'+(sky.wx.label?' '+sky.wx.label:''):(sky.s.night>.6?' · Night':sky.hour<8.5?' · Morning':sky.hour<17?' · Day':' · Evening'));}
function render(dt=0.016,snap=false){placeCamera(dt,snap);
  if(chatFocus&&chatFrac){const w=innerWidth,h=innerHeight;camera.setViewOffset(w,h,w*chatFrac/2,0,w,h);}
  renderer.render(scene,camera);talkTick();}
function talkTick(){
  if(chatFocus){if(talkKeep)talkKeep();if(Math.hypot(chatFocus.x()-P.x,chatFocus.z()-P.z)>16){closeChat();chatFocus=null;chatFrac=0;camera.clearViewOffset();}return;}
  if(!talk.open){if(!chatFrac)talkKeep=null;return;}if(talkKeep)talkKeep();const n=talk.near&&talk.near();if(n&&Math.hypot(n[0]-P.x,n[1]-P.z)>16){talk.close();return;}talk.place();}
function frame(now){const dt=Math.min(.05,(now-lastFrame)/1000);lastFrame=now;if(!window.__paused){step(dt);render(dt);
  slow=slow*.95+dt*.05;if(mobile&&slow>.034&&pr>.7&&!q.get('pr')){pr=Math.max(.7,pr-.15);renderer.setPixelRatio(pr);slow=.02;}}requestAnimationFrame(frame);}
await life.load().catch(e=>console.warn('life load failed',e&&e.message));
if(life.s.player==='dion'){player=figs.dion;}
{const pos=life.me.pos;if(pos&&!q.has('capture'))placeAs(pos);else{setMode('city');snapCam();}}hint();cam.yaw=0;cam.pitch=.95;cam.dist=P.mode==='city'?34:cam.dist;ui.start();
// the start set: every streamed material and the estates' furniture are zones now; whatever is near where he stands loads before
// the city shows (with the progress bar), the rest streams in as he gets close
setArea(areaOfPos(P));stream.register(scene);stream.near(P.x,P.z);await stream.finishStart();
window.__game={life,ui,walkers,amen,api,switchPlayer,useFixture,figs,homes,get home(){return home;},residents,mapJobs,step:(dt)=>step(dt),render:(dt,snap)=>render(dt,snap),pause:(v=true)=>window.__paused=v,P,AI,cam,sky,jobs,office,world,crowd,scene,camera,renderer,PERSONAS,ORDER,
  tap:(px,py)=>handleTap(px,py),fixtureMenu,pickWalker,rayAt,hitThing,routeTo,walkToFixture,menuFor,yFor,walkTo,act,selectPersona,deselect,talkToNpc,talkToPersona,rideUp,rideDown,enterHome,leaveHome,setMode,snapCam,toast,handleTap,
  places,PLACE_PERSONAS,travel,goArea,TRAVEL,split,AREAS,areaAt,areaOfPos,get area(){return area;},worldG,lifeG,enterCave,enterLab,leaveUnder,pickActor,talkToActor,interactables,pickPersona,planeHit,get busy(){return busy;},get selected(){return selected;},get dlg(){return dlgOpen;},mobile,sendBreak,sendDesk,socialAct,playSocial,socialPie,selfPie,thingPie,talkToChar,charG,get convo(){return convo;},keepPartner,closeDialogue,get player(){return player;},
  project:(x,y,z)=>{const v=new THREE.Vector3(x,y,z).project(camera),r=canvas.getBoundingClientRect();return{x:(v.x+1)/2*r.width+r.left,y:(1-v.y)/2*r.height+r.top,z:v.z};}};
requestAnimationFrame(t0=>{lastFrame=t0;frame(t0);});
setTimeout(()=>{$('load').style.display='none';try{if(!localStorage.getItem('look3-help')&&!q.has('capture')){$('help').style.display='block';localStorage.setItem('look3-help','1');}}catch(e){}window.__ready=true;},400);
