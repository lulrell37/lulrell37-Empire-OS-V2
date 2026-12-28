// His own car, driven (owner, 2026-12-13: "Have a car, drive."). The phone's Car app (carApp.js) has it brought to the kerb for a fee; he walks
// over and gets in (tap it, or E). Then the keys (W A S D / arrows, Space = brake) drive it; a tap on the ground drives there by itself. A tap on
// the car while driving opens everything it does, Get out with it.
// Each playable character has his own car: ONE car, the one he owns in the life sim (sim.js cars: its model and colour, bought in
// Life › Homes & Car), parked where he left it (sim.cars[who].parked; owner 2026-12-18: "unify the cars"). life.s.side.cars was
// the old separate store: it is read once into the sim and no longer written. The car stays on
// the area's walk grid (roads, pavements, plazas: never through a building, the river or into another area); an edge sign
// ("⇢ LATVERIA") takes him on to the next area like walking up to it does. Physics: driveCore.js (tested in node).
import {NEW_CARS} from './carSwitch.js';import * as THREE from 'three';import {copyMat} from './carWear.js';
import {CAR,CAR_BOX,stepCar,pursue,exitSpot,parkSpot,fits,wrap,fwd} from './driveCore.js';
import {loadProto,CAR_LEN,HOME_SPOT} from './car.js';
import {heroProto,heroSize,bodyOf} from './heroCars.js';import {loadGLB} from './rigged.js';
import {CARS} from './sim.js';
import {rollCar} from './wheels.js';
import {wear,okDmg,fresh} from './crashCore.js';
import {dentMat,dentUniforms,setDent} from './wrecks.js';
import {CarControls,VIEWS,lampKit,hingesOf} from './carControls.js';
import {clean,tune,COAT,DROP,HORN,NITRO,NITRO_FILL} from './mods.js';import {fitMods,nosFire,nosHiss} from './modFit.js';import {outward} from './areas.js';import {bikeOf,BikeRide} from './bikeRide.js';import {flex,planeOf} from './crawler.js';import {Boarding,ownRide,inKeys,outKeys,onKeys,offKeys} from './boarding.js';

// his car's four wheels: the model's own wheel groups. Rolling parts (tyre, rim, disc) turn inside a steering group; the caliper only steers
export function carWheels(m){const out=[];m.updateMatrixWorld(true);const toM=m.matrixWorld.clone().invert();
  m.traverse(o=>{if(!/^Wheel(Front|Rear)[LR]$/.test(o.name||''))return;const box=new THREE.Box3();for(const ch of o.children)if(!/BrakePad/.test(ch.name||''))box.expandByObject(ch,true);
    const c=box.getCenter(new THREE.Vector3()),r=(box.max.y-box.min.y)/2;out.push({o,c,r,front:/Front/.test(o.name)});});
  // world axes of the car at rest (nose +z, up +y, axle x), expressed in each wheel's own parent space
  return out.map(w=>{const inv=w.o.matrixWorld.clone().invert(),q=new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().extractRotation(inv)),mq=new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().extractRotation(m.matrixWorld));
    const ax=v=>v.applyQuaternion(mq).applyQuaternion(q).normalize(),lc=w.c.clone().applyMatrix4(inv),kids=[...w.o.children];
    const steer=new THREE.Group(),roll=new THREE.Group();steer.position.copy(lc);w.o.add(steer);steer.add(roll);
    for(const ch of kids){const into=/BrakePad/.test(ch.name||'')?steer:roll;into.add(ch);ch.position.sub(lc);}
    return {steer,roll,front:w.front,r:w.r,X:ax(new THREE.Vector3(1,0,0)),Y:ax(new THREE.Vector3(0,1,0))};});}
// turn them by how the car really moved since the last frame (wheels.js rollCar keeps the sums on the mesh's own record)
function turnWheels(g,c,dt){const W=g.userData.wheels;if(!W||!W.length)return;const s=g.userData.spin||(g.userData.spin={});s.x=c.x;s.z=c.z;s.yaw=c.yaw;rollCar(s,[[0,1.35,W[0].r],[0,-1.35,W[0].r]],dt);
  for(const w of W){w.roll.quaternion.setFromAxisAngle(w.X,s.roll);if(w.front)w.steer.quaternion.setFromAxisAngle(w.Y,s.steer);}}
const PAINT={tarell:'#0d0f14',dion:'#3a2a6a'};   // only without a life sim (no car model to read)
// the car is the real model (car.js: Khronos "Car Concept", CC-BY 4.0; owner 2026-12-17: "no blocks"), painted in each
// household's colour; it loads the first time it has to be seen (11 MB), so a game that never drives never fetches it
let WARM=null;   // (list) => promise: build the shaders first (set by Drive from main.js)
// one dressed copy of the model: painted, able to dent, wheels that turn, lamps that light, and (loose) doors and hood on hinges
function dress(base,paint,model){const hero=heroSize(model),m=base.clone(true);if(!hero)m.scale.setScalar(CAR.len/CAR_LEN);const c=new THREE.Color(paint);
  m.traverse(o=>{if(!o.isMesh)return;const ms=[].concat(o.material).map(x=>{if(x&&/^Paint/.test(x.name||'')){const y=copyMat(x);y.color=c.clone();return y;}return x;});o.material=Array.isArray(o.material)?ms:ms[0];});
  // the bodywork can crumple (wrecks.js); the wheels can't
  const U=dentUniforms((hero?hero[2]:CAR.len)/2,(hero?Math.min(hero[0],2.1):CAR.wid)/2),seen=new Map();m.traverse(o=>{if(!o.isMesh)return;for(let p=o;p&&p!==m;p=p.parent)if(/^Wheel(Front|Rear)[LR]$/.test(p.name||''))return;
    const ms=[].concat(o.material).map(x=>{if(!x||!x.isMeshStandardMaterial)return x;if(!seen.has(x))seen.set(x,dentMat(x,U,false,true));return seen.get(x);});o.material=Array.isArray(o.material)?ms:ms[0];});
  // its wheels take the mud as a colour
  const muck=[],own=new Map();m.traverse(o=>{if(!o.isMesh)return;let w=false;for(let p=o;p&&p!==m;p=p.parent)w=w||/^Wheel(Front|Rear)[LR]$/.test(p.name||'');if(!w||Array.isArray(o.material)||!o.material.color)return;let q=own.get(o.material);if(!q){q=copyMat(o.material);own.set(o.material,q);muck.push([q,q.color.clone(),q.roughness,q.metalness]);}o.material=q;});
  return {m,dent:U,muck,wheels:carWheels(m),kit:lampKit(m)};}
const MUDC=new THREE.Color(.15,.10,.06);
export function setMud(g,k){const U=g.userData.dent;if(!U||g.userData.mudWas===k)return;g.userData.mudWas=k;U.uMud.value=k;const a=Math.min(1,k*1.3)*.85;for(const [m,c,r,e] of g.userData.muck||[]){m.color.copy(c).lerp(MUDC,a);m.roughness=r+(.85-r)*a;m.metalness=e*(1-a);}}
// a car bought at a dealership is its own model (heroCars.js), at its own size; any other is the first one
const protoOf=(model,loose)=>heroSize(model)?heroProto(model,loadGLB):loadProto(loose);
export function carMesh(paint,model){const g=new THREE.Group();g.userData.paint=paint;g.userData.of=model;
  const wear=(D,hinges)=>{const put=()=>{if(g.userData.model)g.remove(g.userData.model);Object.assign(g.userData,{model:D.m,dent:D.dent,muck:D.muck,mudWas:undefined,wheels:D.wheels,kit:D.kit,hinges,ready:true});g.add(D.m);};
    // its shaders are built in the background before it's added (WARM, main.js): added straight away, the phone built 9 of them
    // the moment it first showed, a freeze (owner, 2026-12-19: "still laggy")
    if(g.userData.mods&&!hinges)try{fitMods(D.m,{of:model,dent:D.dent,muck:D.muck,wheels:D.wheels,kit:D.kit},clean(g.userData.mods),g.userData.paint||paint);}catch(e){console.warn('mods failed',e&&e.message);}   // what the mod shop fitted is on it before it is first drawn
    const w=WARM&&WARM([D.m]);if(w)Promise.resolve(w).then(put,put);else put();};
  // the trunk: lifts while he is at it (lifeplay.js toTrunk), shuts by itself when he has walked away
  g.userData.lift=(to,dt)=>{const l=g.userData.model&&(g.userData.trunk||(g.userData.trunk=g.userData.model.getObjectByName('TrunkLid')));if(!l)return;const k=l.userData.k||0,n=k+(to-k)*(1-Math.exp(-dt*(to>k?4.2:6.5)));l.userData.k=Math.abs(n-to)<.002?to:n;l.rotation.x=1.18*l.userData.k;};
  g.userData.load=()=>{if(g.userData.loading)return;g.userData.loading=true;protoOf(model).then(b=>wear(dress(b,paint,model),null)).catch(e=>{g.userData.loading=false;console.warn('car model failed',e&&e.message);});};
  // the first time he opens a door or the hood: the same car with those pieces loose takes its place
  g.userData.open=()=>{if(g.userData.opening||!g.userData.ready||heroSize(model))return;g.userData.opening=true;loadProto(true).then(b=>{const D=dress(b,paint);wear(D,hingesOf(D.m));}).catch(e=>{g.userData.opening=false;console.warn('car doors failed',e&&e.message);});};
  return g;}

// what a mod shop has put on it (mods.js), and its colour: set on the dressed car as it stands, so another colour is there at once
// the glow under it: on the front (1), the two sides (2), the back (4), or all round
const GLOWTEX={};function glowTex(on=7){on=on||7;if(GLOWTEX[on])return GLOWTEX[on];const c=document.createElement('canvas');c.width=128;c.height=256;const x=c.getContext('2d'),d=x.createImageData(128,256);
  for(let j=0;j<256;j++)for(let i=0;i<128;i++){const u=Math.abs(i/127*2-1),v=Math.abs(j/255*2-1),a=Math.max(0,u-.56)/.44,b=Math.max(0,v-.74)/.26,e=Math.max(0,1-Math.hypot(a,b)),k=Math.pow(e,2.7)*(.55+.45*Math.min(1,Math.max(u/.56,v/.74))),q=(j*128+i)*4;
    let m=1;if(on!==7){const end=Math.max(0,Math.min(1,(v-.50)/.24)),sd=Math.max(0,Math.min(1,(u-.18)/.38))*(1-Math.max(0,Math.min(1,(v-.72)/.22)));m=Math.min(1,(on&2?sd:0)+((j<128?on&4:on&1)?end*(on&2?1:1-.55*Math.max(0,u-.6)/.4):0));}
    d.data[q]=d.data[q+1]=d.data[q+2]=255*k*m;d.data[q+3]=255;}
  x.putImageData(d,0,0);return GLOWTEX[on]=new THREE.CanvasTexture(c);}
export function trim(g,paint,mods){const u=g.userData,M=u.model;if(!M||u.trimOf===M&&u.trimM===mods&&u.trimP===paint)return;u.trimM=mods;u.trimP=paint;const q=clean(mods),c=new THREE.Color(paint),k=paint+JSON.stringify(q);if(u.trimmed===k&&u.trimOf===M)return;u.trimmed=k;u.trimOf=M;const seen=new Set();
  M.traverse(o=>{if(!o.isMesh)return;for(const m of [].concat(o.material)){if(!m||seen.has(m))continue;seen.add(m);const n=m.name||'',b=m.userData.stock||(m.userData.stock={color:m.color&&m.color.clone(),roughness:m.roughness,metalness:m.metalness,clearcoat:m.clearcoat,clearcoatRoughness:m.clearcoatRoughness,opacity:m.opacity,map:m.map});
    if(/^Paint/.test(n)){const f=COAT[q.finish]||b;m.color.copy(c);for(const a of ['roughness','metalness','clearcoat','clearcoatRoughness'])if(m[a]!==undefined&&b[a]!==undefined)m[a]=f[a]??b[a];}
    else if(/^glass_hero$|^Glass/i.test(n)&&m.color&&m.transparent){const t=[0,.35,.68,.93][q.tint||0];m.color.copy(b.color).lerp(new THREE.Color(.012,.013,.016),t);m.opacity=b.opacity+(.97-b.opacity)*t;}}});
  for(const e of u.muck||[])if(e.mod)continue;else if(/caliper/.test(e[0].name||'')){if(!e.stock)e.stock=e.slice(1);[e[1],e[2],e[3]]=q.calip?[new THREE.Color(q.calip),.32,.1]:e.stock;}else if(/rim|^wheel/i.test(e[0].name||'')){if(!e.stock)e.stock=e.slice(1);const [col,r,mt]=e.stock;if(q.rims&&!/dark/.test(e[0].name)){e[1]=new THREE.Color(q.rims);e[2]=.3;e[3]=.7;}else{e[1]=col;e[2]=r;e[3]=mt;}}u.mudWas=undefined;
  const still=!u.of||u.of==='h_crawler'||!!bikeOf(u.of);let fit={dr:0,lift:0};if(u.of&&!bikeOf(u.of))try{fit=fitMods(M,u,q,paint);}catch(e){console.warn('mods failed',e&&e.message);}
  // lower, higher, or on bigger tyres: the body moves, the wheels stay on the road
  const dr=fit.dr||0,up=(still?0:(fit.lift||0)-DROP[q.ride||0])+dr*2;M.position.y=up;for(const w of M.children)if(/^Wheel(Front|Rear)[LR]$/.test(w.name||'')){w.userData.y0=w.userData.y0??w.position.y;w.position.y=w.userData.y0+dr-up;}
  if(u.under){u.under.removeFromParent();u.under.geometry.dispose();u.under.material.dispose();u.under=null;}
  if(q.glow){const s=heroSize(u.of)||[CAR.wid,1.4,CAR.len],p=new THREE.Mesh(new THREE.PlaneGeometry(s[0]*1.9,s[2]*1.36).rotateX(-Math.PI/2),new THREE.MeshBasicMaterial({color:new THREE.Color(q.glow).multiplyScalar(1.05),map:glowTex(q.gp),blending:THREE.AdditiveBlending,transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-2}));p.position.y=.035;p.renderOrder=2;p.name='underglow';g.add(p);u.under=p;}}

// what it costs to have a car brought to him (carApp.js; a cab across town is about the same)
export const DELIVERY=25;
export class Drive{
  // h: {scene, world, groundY, areaAt, area(), P, cam, life, toast, walkTo, onExit(exit), exits, busy(), mobile}
  constructor(h){this.h=h;WARM=h.warm||null;this.driving=false;this.car=null;this.path=null;this.keys={};this.pad={throttle:0,steer:0};this.stuck=0;this.honked=0;
    this.meshes={};this.view=0;this.ctl=new CarControls(this);this.going=null;
    this.brd=new Boarding({P:h.P,player:()=>this.fig(),ground:(x,z)=>h.P.mode==='home'&&h.indoors?h.indoors().y:h.groundY(x,z),free:()=>h.P.mode==='home'&&h.indoors?h.indoors().free:this.free(),indoor:()=>!!h.indoors&&h.P.mode==='home'&&h.P.home==='garage',scene:h.scene,area:()=>h.area(),toast:h.toast,walkTo:(x,z,f)=>h.walkTo(x,z,f)});
    if(typeof document!=='undefined')this.ui();
    if(typeof addEventListener==='function'){
      addEventListener('keydown',e=>{if(!this.driving||/INPUT|TEXTAREA/.test((e.target&&e.target.tagName)||''))return;if(!(e.ctrlKey||e.metaKey||e.altKey)&&this.ctl.key(e,true)){e.preventDefault();return;}this.keys[e.key.toLowerCase()]=true;if(e.key===' '||e.key.startsWith('Arrow'))e.preventDefault();});
      addEventListener('keyup',e=>{if(this.driving)this.ctl.key(e,false);this.keys[e.key.toLowerCase()]=false;});addEventListener('blur',()=>{this.keys={};this.pad={throttle:0,steer:0};this.ctl.hornOff();});}}
  get who(){return this.h.life.s.player;}
  store(){const s=this.h.life.s;s.side=s.side&&typeof s.side==='object'?s.side:{};s.side.cars=s.side.cars&&typeof s.side.cars==='object'?s.side.cars:{};return s.side.cars;}
  // the life sim's cars when there is one (the real game), else the old store (node tests with no sim)
  sim(){const m=this.h.sim&&this.h.sim();if(!m||!m.s||!m.s.cars)return null;
    if(!this.migrated){this.migrated=true;const old=this.store();for(const [id,c] of Object.entries(old)){const sc=m.s.cars[id];if(c&&sc&&!sc.parked&&(c.garage||isFinite(c.x)))sc.parked={...c};}}
    return m;}
  // where his car is: the saved spot, or (never parked) the street in front of his home (car.js HOME_SPOT); null = no car
  raw(who){const m=this.sim();if(m){const c=m.car(who);if(!c)return null;return c.parked||(HOME_SPOT[who]?{...HOME_SPOT[who]}:null);}return this.store()[who]||null;}
  // keep: false = just remember it (every 2 s while driving), true = and write the save now
  put(who,spot,keep=true){const m=this.sim();if(m){const c=m.car(who);if(c){c.parked=spot;if(keep&&m.save)m.save();}}else{if(spot)this.store()[who]=spot;else delete this.store()[who];}
    this.h.life.touch();if(keep&&this.h.life.save)this.h.life.save();}
  owners(){const m=this.sim();return m?Object.keys(m.s.cars):Object.keys(this.store());}
  paintOf(who){if(this.look&&who===(this.owner||this.who)&&this.look.color)return this.look.color;const m=this.sim(),c=m&&m.car(who);return c?c.color||(CARS[c.model]||CARS.sedan).color:(PAINT[who]||'#1c2233');}
  // what is fitted to it; in a mod shop, what he is looking at (modPlay.js)
  modsOf(who=this.owner||this.who){if(this.look&&who===(this.owner||this.who))return this.look.mods;const m=this.sim(),c=m&&m.car(who);return c&&c.mods||null;}
  preview(p){this.look=p;}
  // nitrous (mods.js NITRO): lit while he holds it, or until it is empty after the bottle is pressed; it fills up again by itself
  boost(inp,dt,md){const N=NITRO[md&&md.nitro||0];if(!N||this.bikeNow()){this.nos=null;return this.spec;}const o=this.nos&&this.nos.of===N?this.nos:(this.nos={of:N,left:1,on:false,over:0});const go=(o.held||o.burst)&&o.left>0&&inp.throttle>0&&this.car.v>1;if(go&&!o.on)nosHiss();o.on=go;const g=this.meshes[this.owner||this.who];if(g)nosFire(g,go,o.t=(o.t||0)+dt);
    if(go){o.left=Math.max(0,o.left-dt/N.secs);if(!o.left)o.burst=false;}else{if(o.burst&&!(inp.throttle>0))o.burst=false;if(!o.held)o.left=Math.min(1,o.left+dt/NITRO_FILL);}
    // the speed it gave runs off again, it is not cut
    o.over+=((go?1:0)-o.over)*(1-Math.exp(-dt*(go?6:.55)));if(o.over<.01&&!go)return this.spec;return {...this.spec,maxF:this.spec.maxF*(1+(N.top-1)*o.over),acc:go?this.spec.acc*N.acc:this.spec.acc};}
  hornPitch(){return (HORN[clean(this.modsOf()).horn||0]||HORN[0])[1];}
  // his top speed is the real car's (CARS speed, m/s; heroList.js); grip() is how fast it was let go before 2026-12-27: how quick off the line and how
  // it turns are still worked out from that, so only the speed at the top changed
  topSpeed(who){const m=this.sim(),c=m&&m.car(who);return (c&&CARS[c.model]?CARS[c.model].speed:CAR.maxF)*tune(c&&c.mods).top;}
  grip(who,top){const m=this.sim(),c=m&&m.car(who);return Math.min(top,CAR.maxF*(c&&heroSize(bodyOf(c.model))?2.1:1.6));}
  bikeNow(who=this.owner||this.who){return bikeOf(this.modelOf(who));}
  modelOf(who){const m=this.sim(),c=m&&m.car(who);const b=c&&bodyOf(c.model);return b&&heroSize(b)?b:null;}
  // its bodywork for a crash and for what it fits through: a dealership car's own size
  box(who=this.owner||this.who){const s=heroSize(this.modelOf(who));return s?{hl:s[2]/2-.04,hw:Math.min(s[0]/2,1.04),cut:CAR_BOX.cut}:CAR_BOX;}
  meshFor(id){const paint=this.paintOf(id),model=this.modelOf(id);let m=this.meshes[id];if(m&&m.userData.of!==model){m.removeFromParent();m=null;}
    if(!m){const q=this.spare;if(q&&q.userData.of===model){m=q;this.spare=null;m.userData.paint=paint;}else m=carMesh(paint,model);m.visible=false;this.h.scene.add(m);this.meshes[id]=m;}m.userData.paint=paint;m.userData.mods=this.modsOf(id);if(m.userData.ready)trim(m,paint,m.userData.mods);return m;}
  // a parked car of his left in a driving lane (an old save, the first home spot) is moved in to the kerb nearby (owner, 2026-12-22).
  // Only while he's away from it, so it never jumps while he walks up to it.
  tidy(){if(this.driving||!this.h.inLane||!this.h.kerb)return false;const c=this.parked(),{P}=this.h;if(!c||c.garage||c.area!==this.h.area()||!this.h.inLane(c.x,c.z))return false;
    if(P&&Math.hypot(P.x-c.x,P.z-c.z)<6)return false;const f=this.free(),k=this.h.kerb(c.x,c.z,(x,z,y)=>fits(x,z,y,f),12);if(!k)return false;
    this.put(this.who,{...c,x:k.x,z:k.z,yaw:k.yaw});this.stand=null;return true;}
  parked(){const c=this.raw(this.who);return c&&isFinite(c.x)&&isFinite(c.z)?c:null;}
  // the life sim's tap menu (lifeplay.js carMenu: Drive / lock / unlock) gets in through here: he is already beside it
  enterParked(){const {P,toast}=this.h;if(this.driving)return true;const who=this.who;
    if(this.inGarage(who)){if(P.mode==='home'&&this.h.garageOut&&this.h.garageOut())return true;toast('Your car is in your garage under the tower (the door on its east side, or the elevator down).',3800);return false;}
    const c=this.parked();if(!c){toast('No car yet. Life › Homes & Car.');return false;}
    const where=c.area==='city'?'Empire City':c.area==='suburbs'?'The Suburbs':c.area;
    if(P.mode!=='city'||Math.hypot(c.x-P.x,c.z-P.z)>60){toast(`Your car is parked in ${where}. Go there first.`,3200);return false;}
    return this.board(c);}
  // ---- in and out on his own feet (boarding.js); getIn / getOut below are what it comes to, and all there is where nobody can see him (no body yet, tests)
  fig(){const r=this.h.riding&&this.h.riding();return r&&r.h.player()||null;}
  rideOf(who=this.owner||this.who){const R=ownRide(this,who),b=this.bikeNow(who);if(R&&b)R.b=b;return R;}
  seen(){const {P}=this.h,f=this.fig();return !!(f&&f.userData.rigged&&P.mode==='city'&&!(P.downT>0)&&!P.fly&&!P.climb);}
  board(c){const B=this.brd;if(B.busy)return true;if(!this.seen())return this.getIn(c);const m=this.meshFor(this.who),{P}=this.h;
    if(!m.userData.ready){if(!this.soon){if(m.userData.load)m.userData.load();this.soon={c,t:performance.now(),x:P.x,z:P.z};}return true;}this.soon=null;   // its model is still on the way: he gets in as soon as there is a door to open
    if(m.userData.open&&!m.userData.of)m.userData.open();
    const R=this.rideOf(this.who),go=s=>{const q=this.parked();if(!q||Math.hypot(q.x-c.x,q.z-c.z)>1)return;const H=B.tall(this.fig());if(!B.move(R,s,R.b?onKeys(R,R.b,s,H):inKeys(R,s,{H}),{then:()=>this.getIn(this.parked()||c,false,true)}))this.getIn(c);};
    R.gy=this.h.groundY;return B.toDoor(R,this.near(R),go)||this.getIn(c);}
  soonIn(){const s=this.soon,{P}=this.h,m=this.meshes[this.who];if(this.driving||P.mode!=='city'||Math.hypot(P.x-s.x,P.z-s.z)>1.2)this.soon=null;else if(m&&m.userData.ready)this.board(s.c);else if(performance.now()-s.t>9000){this.soon=null;this.getIn(s.c);}}
  // a bike is mounted from where he stands; a car by the driver's door unless there is no room at it
  near(R){if(!R.b)return 1;const p=R.local(new THREE.Vector3(this.h.P.x,0,this.h.P.z));return p.x>=0?1:-1;}
  // the model of a car about to become his (theftPlay.js), fetched while he is still busy with the door
  fetch(model,paint){model=bodyOf(model);if(this.spare&&this.spare.userData.of===model)return this.spare;const m=this.spare=carMesh(paint,heroSize(model)?model:null);m.visible=false;this.h.scene.add(m);m.userData.load();return m;}
  // out: it brakes, pulls in out of the lane, and he gets out of it
  leave(){if(!this.driving)return false;const m=this.meshes[this.owner||this.who];if(this.crossing||!this.seen()||!m||!m.userData.ready)return this.getOut();if(!this.going)this.going={t:0};return true;}
  leaving(dt){const g=this.going,c=this.car;g.t+=dt;if(g.glide){const G=g.glide;G.t+=dt;const u=Math.min(1,G.t/G.T),e=u*u*(3-2*u),a=2*e*e*e-3*e*e+1,b=e*e*e-2*e*e+e,p=-2*e*e*e+3*e*e,q=e*e*e-e*e,x=c.x,z=c.z,[fx,fz]=fwd(G.y0),[tx,tz]=fwd(G.y1),k=G.d;
      c.x=a*G.x0+b*k*fx+p*G.x1+q*k*tx;c.z=a*G.z0+b*k*fz+p*G.z1+q*k*tz;const dx=c.x-x,dz=c.z-z,l=Math.hypot(dx,dz);c.v=dt?l/dt*Math.sign(k):0;if(l>.004){const w=Math.atan2(dx*Math.sign(k),dz*Math.sign(k));c.yaw+=wrap(w-c.yaw)*(1-Math.exp(-dt*9));}if(u>.8)c.yaw+=wrap(G.y1-c.yaw)*(1-Math.exp(-dt*12));if(u<1)return true;c.x=G.x1;c.z=G.z1;c.yaw=G.y1;c.v=0;g.done=true;}
    if(!g.done&&Math.abs(c.v)>.4&&g.t<3.5)return false;c.v=0;
    if(!g.done&&!g.glide&&this.h.inLane&&this.h.kerb&&this.h.inLane(c.x,c.z)){const f=this.free(),k=this.h.kerb(c.x,c.z,(x,z,y)=>fits(x,z,y,f),12);if(k){const y1=Math.abs(wrap(k.yaw-c.yaw))>1.7?k.yaw+Math.PI:k.yaw,[fx,fz]=fwd(c.yaw),d=Math.hypot(k.x-c.x,k.z-c.z),on=(k.x-c.x)*fx+(k.z-c.z)*fz;if(d>.3){g.glide={x0:c.x,z0:c.z,y0:c.yaw,x1:k.x,z1:k.z,y1,d:Math.max(d,1)*(on<-.5?-1.1:1.1),t:0,T:Math.max(1.3,d/4)};return true;}}}
    this.going=null;const B=this.brd,R=this.rideOf(),pulled=!!g.done;R.gy=this.h.groundY;const s=B.side(R,1);if(!s){this.getOut();return true;}const H=.95;this.getOut({keepP:true,stay:true,pulled});B.move(R,s,R.b?offKeys(R,R.b,s,H):outKeys(R,s,{H}));return true;}
  // anywhere there is ground (owner, 2026-12-24: "No barriers at all"); never inside a walk-in building (Wayne Manor's hall, the chapel, the keep)
  free(){const {world}=this.h,inside=this.h.inside||(()=>false);return (x,z)=>(world.nav.free?world.nav.free(x,z):world.nav.at(x,z))&&!inside(x,z);}
  // ---- the 🚗 button (owner, 2026-12-24: "when i press car i should not automatically get in where i am. it needs to get delivered to the nearest road"):
  // his car is brought to the kerb of the nearest road, wherever it was (his garage and the other side of the world too), and he stays where he is: he walks over
  // and gets in. Standing right beside it, the button (or E / ✕) opens the door. Driving, it gets him out.
  beside(r=3.2){const {P}=this.h,c=P.mode==='city'&&!this.driving&&!this.coming?this.parked():null;return c&&!c.garage&&Math.hypot(c.x-P.x,c.z-P.z)<r?c:null;}
  toggle(){const {P,toast}=this.h;if(this.driving)return this.leave();if(this.brd.busy)return true;
    if(this.h.busy())return false;if(this.coming){toast('Your car is on its way.',1800);return true;}
    if(P.mode==='home'&&this.inGarage()&&this.h.garageOut&&this.h.garageOut())return true;   // in the garage with it: out through the door
    const near=this.beside();if(near)return this.board(near);
    return this.deliver();}
  // the kerb nearest to him (indoors: to the door he would come out of), never a driving lane
  deliver(){this.said='';const {toast}=this.h,o=this.h.outside?this.h.outside():this.h.P;if(!o){toast(this.said='No road here for your car to come to.');return false;}
    const free=this.free(),fit=(x,z,y)=>fits(x,z,y,free),c=this.parked(),area=this.h.area(),far=q=>Math.hypot(q.x-o.x,q.z-o.z);
    let sp=this.h.kerb&&(this.h.kerb(o.x,o.z,fit,60)||this.h.kerb(o.x,o.z,fit,150));if(!sp)sp=parkSpot(o.x,o.z,o.yaw||0,free,undefined,this.h.inLane?(x,z)=>!this.h.inLane(x,z):null);
    // already standing as near as that: it stays
    if(c&&!c.garage&&fits(c.x,c.z,c.yaw,free)&&far(c)<Math.max(25,sp?far(sp)+12:0)){this.h.way&&this.h.way(c);toast(`Your car is at the kerb, ${Math.round(far(c))} m away. It's marked on your map.`,3600);return true;}
    if(!sp){toast(this.said='No road near enough for your car. Walk closer to one.',3200);return false;}
    {const m=this.sim();if(m&&m.spend&&!m.spend(this.who,DELIVERY)){toast(this.said=`Delivery is $${DELIVERY} and you don't have it.`,3200);return false;}}
    this.put(this.who,{x:sp.x,z:sp.z,yaw:sp.yaw,area,...(c&&c.on?{on:c.on}:{})});this.stand=null;
    // it comes up the road and pulls in, over the last stretch (as much of it as is open road)
    const [fx,fz]=fwd(sp.yaw),rx=-fz,rz=fx;let L=0,side=0;for(const s of [2.4,-2.4]){let l=0;while(l<44&&free(sp.x-fx*(l+2)+rx*s,sp.z-fz*(l+2)+rz*s)&&(!this.h.inLane||l<12||this.h.inLane(sp.x-fx*(l+2)+rx*s,sp.z-fz*(l+2)+rz*s)))l+=2;if(l>L){L=l;side=s;}}
    this.coming=L>14?{sp,fx,fz,rx,rz,side,L,t:0,T:L/9+1.6}:null;this.h.way&&this.h.way(sp);toast(`$${DELIVERY} paid. Your car is being brought to the kerb, ${Math.round(far(sp))} m away. It's marked on your map.`,4200);return true;}
  // where it is on the way in: eased to a stop, out of the lane and into the space over the last 14 m
  arriving(dt){const a=this.coming;if(!a)return null;a.t+=dt;const u=Math.min(1,a.t/a.T),l=a.L*(1-u)*(1-u*.0)*(1-u),k=Math.min(1,l/14),s=k*k*(3-2*k),turn=6*k*(1-k)*(a.side/14);if(u>=1){this.coming=null;return null;}
    return {x:a.sp.x-a.fx*l+a.rx*a.side*s,z:a.sp.z-a.fz*l+a.rz*a.side*s,yaw:a.sp.yaw-Math.atan(-turn)};}
  getIn(c,pulled,soft=false){const {P,cam,toast}=this.h;if(!c||P.mode!=='city')return false;this.car={x:c.x,z:c.z,yaw:c.yaw||0,v:0};this.owner=this.who;this.driving=true;this.going=null;this.path=null;this.stuck=0;
    P.path=null;P.onArrive=null;P.act=this.seated();P.x=this.car.x;P.z=this.car.z;P.yaw=this.car.yaw;cam.loose=false;this.camWas={pitch:cam.pitch,dist:cam.dist};this.ctl.enter((this.raw(this.who)||c).on);const pit=cam.pitch;if(!soft)cam.yaw=this.car.yaw+Math.PI;this.seat();if(soft)cam.pitch=pit;
    this.save();this.show(true);toast((pulled?'Your car pulls up. ':'')+(this.bikeNow()?'W A S D to ride. Click the bike for everything else.':'W A S D to drive, or click where to go. Click the car for everything else.'),2600);return true;}
  seated(){return this.bikeNow()?{drive:true,sit:true}:{hide:true,drive:true};}   // on a bike he is there to be seen (bikeRide.js)
  // parks it where it is and puts him beside it; keepP = he was moved by something else (travel, a switch of player): leave him there
  getOut({keepP=false,quiet=false,stay=false,pulled=false}={}){const {P,toast}=this.h;if(!this.driving)return false;this.going=null;const c=this.car,on=this.ctl.leave();this.unseat();this.driving=false;this.path=null;this.car=null;this.keys={};this.pad={throttle:0,steer:0};
    if(P.act&&P.act.drive)P.act=null;
    // stopped in a driving lane: it pulls in to the kerb close by, so traffic isn't left going round it (owner, 2026-12-22)
    if(!stay&&this.h.inLane&&this.h.kerb&&this.h.inLane(c.x,c.z)){const f=this.free(),k=this.h.kerb(c.x,c.z,(x,z,y)=>fits(x,z,y,f),12);
      if(k){c.x=k.x;c.z=k.z;c.yaw=k.yaw;pulled=true;}}
    if(!keepP){const [x,z]=exitSpot(c,this.free());P.x=x;P.z=z;P.yaw=c.yaw;}
    this.put(this.owner||this.who,{x:c.x,z:c.z,yaw:c.yaw,area:this.areaFor(c),...(on?{on}:{})});this.show(false);
    // he steps out and pushes the door shut beside it
    if(!keepP&&this.h.act){P.yaw=Math.atan2(c.x-P.x,c.z-P.z);this.h.act('use',1.2);}
    if(!quiet)toast(pulled?'Pulled in to the kerb and parked.'+(on&&on.e?' The engine is still running.':''):'Parked.'+(on&&on.e?' The engine is still running.':''));return true;}
  // across an area edge in the car: the loading screen (main.js driveAcross), then the car is on the same road on the far side,
  // heading away from the edge, still moving. A trip that fails leaves him parked on this side.
  cross(e){const {P}=this.h,v=this.car.v;this.crossing=true;this.path=null;this.car.v=0;
    Promise.resolve(this.h.cross(e)).then(t=>{this.crossing=false;if(!t||!this.driving){if(this.driving)this.getOut({quiet:true});return;}
      this.car={x:t.x,z:t.z,yaw:t.yaw,v:Math.min(Math.max(v,0),10)};P.x=t.x;P.z=t.z;P.yaw=t.yaw;P.path=null;P.act=this.seated();this.save();this.show(true);},
      ()=>{this.crossing=false;if(this.driving)this.getOut({quiet:true});});}
  // people on foot in front of the car (the street crowd, residents): it brakes for them instead of driving through
  yieldTo(inp){const ppl=this.h.people?this.h.people():null;if(!ppl||!ppl.length||!inp.throttle)return;const c=this.car,dir=inp.throttle>0&&c.v>=-.3?1:-1;
    const [fx,fz]=fwd(c.yaw),px=c.x+fx*dir*(CAR.len/2+1.2),pz=c.z+fz*dir*(CAR.len/2+1.2);
    for(const p of ppl)if(Math.hypot(p[0]-px,p[1]-pz)<1.7){inp.throttle=Math.abs(c.v)>.3?-dir:0;if(performance.now()-(this.yielded||0)>4000){this.yielded=performance.now();this.h.toast('Someone is crossing. The car waits.',1400);}return;}}
  areaFor(c){return this.h.areaAt(c.x,c.z)||this.h.area();}
  // filed under whoever got in (a switch to Dion mid-drive must not move Mr. Burrus's car to Dion)
  save(){if(!this.car)return;this.put(this.owner||this.who,{x:this.car.x,z:this.car.z,yaw:this.car.yaw,area:this.areaFor(this.car),...(this.ctl.running()?{on:this.ctl.running()}:{})},false);}
  // a tap while driving drives there; returns true when the tap was used
  onTap(hit){if(!this.driving)return false;if(!hit)return true;const pa=this.h.world.nav.path(this.car.x,this.car.z,hit.x,hit.z);
    if(!pa||!pa.length){this.h.toast("Can't drive there from here.");return true;}this.path=pa;this.stuck=0;this.h.toast('Driving there…',1400);return true;}
  input(){const k=this.keys;let th=(k.w||k.arrowup?1:0)-(k.s||k.arrowdown?1:0)+this.pad.throttle,st=(k.d||k.arrowright?1:0)-(k.a||k.arrowleft?1:0)+this.pad.steer;
    const manual=th!==0||st!==0;if(manual&&this.path)this.path=null;
    if(!manual&&this.path){const a=pursue(this.car,this.path);if(a.done){this.path=null;this.h.toast('Arrived.',1200);}return {...a,auto:true};}
    return {throttle:Math.max(-1,Math.min(1,th)),steer:Math.max(-1,Math.min(1,st))};}
  openable(){const m=this.meshes[this.owner||this.who];if(m&&m.userData.open)m.userData.open();}
  update(dt){const {P,cam}=this.h;this.liftTrunk(dt);this.brd.update(dt);
    // the game was saved while he sat in the car: he loads in standing beside it, not inside it
    if(!this.started){this.started=true;
      // the damage the tight parking spots did to his car is put right, once (2026-12-23)
      {const s=this.h.life.s;s.side=s.side&&typeof s.side==='object'?s.side:{};if(!s.side.carFix23&&this.raw(this.who)){s.side.carFix23=1;this.setDamage(null);this.h.life.touch();}}const c=this.parked();if(!this.driving&&c&&P.mode==='city'&&Math.hypot(P.x-c.x,P.z-c.z)<1.5){const [x,z]=exitSpot(c,this.free());P.x=x;P.z=z;}}
    // something else moved him (travel, the Places menu, a switch of player, going indoors): the car stays parked where it was
    if(this.soon)this.soonIn();
    if(this.crossing)return;   // on the road into the next area (cross, below): he stays in the car through the loading screen
    // in through his garage door, or out of it: the car goes its own way there (garageRun.js)
    if(this.driving&&this.lead){const q=P.mode==='city'&&P.act&&P.act.drive&&Math.hypot(P.x-this.car.x,P.z-this.car.z)<3?this.lead(dt):null;if(q&&this.car){Object.assign(this.car,q);P.x=q.x;P.z=q.z;P.yaw=q.yaw;P.path=null;this.ctl.step(dt);this.place(dt);return;}this.lead=null;}
    if(this.driving&&(P.mode!=='city'||Math.hypot(P.x-this.car.x,P.z-this.car.z)>3||!(P.act&&P.act.drive)))this.getOut({keepP:true,quiet:true});
    if(this.driving&&this.h.modding&&this.h.modding()){this.ctl.step(dt);this.place(dt);return;}   // in a mod shop: it has the car (modPlay.js)
    if(this.driving&&this.going&&this.leaving(dt)){if(this.car){P.x=this.car.x;P.z=this.car.z;P.yaw=this.car.yaw;P.path=null;this.ctl.step(dt);this.ride(dt);}this.place(dt);return;}
    if(this.driving){const inp=this.ctl.pedals(this.input(),!!this.keys[' ']);if(this.going)inp.throttle=Math.abs(this.car.v)>.3?-Math.sign(this.car.v):0;this.yieldTo(inp);const top=this.topSpeed(this.owner||this.who);const wr=wear(this.damage(this.owner||this.who));const md=this.modsOf(this.owner||this.who);if(!this.spec||this.spec.maxF!==top*wr||this.spec.fit!==md){const t=tune(md);const grip=this.grip(this.owner||this.who,top);this.spec={...CAR,maxF:top*wr,turnF:grip*wr,acc:CAR.acc*(.4+.6*wr)*Math.max(1,grip/34)*t.acc,brake:CAR.brake*t.brake,steer:CAR.steer*t.steer,fit:md};}const bk=this.bikeNow();if(bk&&!this.spec.bike)this.spec={...BikeRide.spec(this.spec,bk),bike:true};else if(!bk&&this.spec.bike)this.spec=null;this.turn=(this.turn||0)+((inp.steer||0)-(this.turn||0))*(1-Math.exp(-dt*7));const v0=this.car.v,r=stepCar(this.car,inp,dt,this.free(),this.boost(inp,dt,md));if(this.h.mire)this.h.mire(this,v0,inp,dt,r);
      if(r.hit&&this.h.onWall)this.h.onWall(this.car,r);else if(r.hit&&r.hard&&performance.now()-this.honked>1500){this.honked=performance.now();this.h.toast('Bump! Watch the road.',1200);}
      if(this.path&&Math.abs(this.car.v)<.3&&inp.throttle){this.stuck+=dt;if(this.stuck>2.5){this.path=null;this.stuck=0;this.h.toast("The car can't get through there. Steer it out.");}}else this.stuck=0;
      P.x=this.car.x;P.z=this.car.z;P.yaw=this.car.yaw;P.path=null;
      this.ctl.step(dt);this.ride(dt);
      // an edge sign: on to the next area (on foot past the sign, as if he had walked up to it; the car stays parked here)
      // an edge sign: he drives on into the next area on the road (owner, 2026-12-17: "You should be able to drive to the city,
      // suburbs… basically everywhere that has a road… latveria the road stops and that's where you enter Latveria")
      if(this.h.garageIn&&this.h.garageIn(this.car)){if(this.car)this.car.v=0;return;}
      const a=this.h.area(),[hx,hz]=fwd(this.car.yaw);for(const e of this.h.exits)if(e.area===a&&Math.hypot(e.x-this.car.x,e.z-this.car.z)<7&&this.car.v>.5&&hx*(e.x-this.car.x)+hz*(e.z-this.car.z)>0&&outward(e,hx,hz)>.45){   // only driving toward the sign, never on the way out of it
        if(e.to==='latveria'){if(this.car.v>0)this.car.v=0;if(performance.now()-(this.endT||0)>6000){this.endT=performance.now();this.h.toast('The road ends at the Latveria border. Get out here and walk in through the gate.',4200);}break;}
        if(this.h.cross){this.cross(e);break;}
        this.car.v=0;this.getOut({quiet:true});this.h.onExit(e);break;}
      if(this.driving&&Math.floor(performance.now()/2000)!==this.saveTick){this.saveTick=Math.floor(performance.now()/2000);this.save();}}
    this.place(dt);}
  // ---- the camera while he drives (owner, 2026-12-23): low behind the car so he can see ahead, from the moment he is in; never round
  // the other way when he reverses; his own drag or zoom is kept a moment, then it eases back behind the car
  seat(){const {cam}=this.h,V=VIEWS[this.view];cam.pitch=V.pitch;cam.dist=this.far=V.dist*(this.bikeNow()?.7:1);this.camSaw=null;this.held=0;}
  unseat(){const {cam}=this.h;if(this.camWas){cam.pitch=this.camWas.pitch;cam.dist=this.camWas.dist;this.camWas=null;}}
  get hoodCam(){return this.driving&&this.car&&!!VIEWS[this.view].hood;}
  ride(dt){const {cam}=this.h,V=VIEWS[this.view],s=this.camSaw;
    const hand=cam.hand||0;if(s&&hand!==s[3])this.held=1.4;   // only his own hand holds it: something else nudging the camera used to keep it off for good (2026-12-26)
    if(s&&Math.abs(cam.dist-s[2])>1e-4)this.far=Math.max(4.5,Math.min(20,cam.dist));
    const v=Math.abs(this.car.v);this.held=Math.max(0,this.held-(v>.4?dt:dt*.45));   // standing at a light he gets to look round longer
    if(!this.held&&(cam.loose||cam.fly)&&this.h.camHome){this.h.camHome();cam.dist=Math.min(cam.dist,20);}
    if(!this.held){const k=2.4+v*.12;cam.yaw+=wrap(this.car.yaw+Math.PI-cam.yaw)*(1-Math.exp(-dt*k));cam.pitch+=(V.pitch-cam.pitch)*(1-Math.exp(-dt*2.6));cam.dist+=(this.far-cam.dist)*(1-Math.exp(-dt*3));}
    this.camSaw=[cam.yaw,cam.pitch,cam.dist,cam.hand||0];}
  // the bodies, last (bikeRide.js after): whoever is getting in or out, and him at the wheel where the glass lets you see him
  after(){const B=this.brd;B.after();if(this.driving&&this.car&&!B.cur&&!this.bikeNow()&&!this.hoodCam&&!(this.h.modding&&this.h.modding())){const w=this.owner||this.who,m=this.meshes[w],of=m&&m.userData.of,f=this.fig();if(f&&f.userData.rigged&&m.userData.ready&&(!of||/^h_/.test(of))){if(!this.dr||this.dr.m!==m||this.dr.id!==this.modelOf(w))this.dr=this.rideOf(w);this.sat=f;B.driver(this.dr,this.turn||0);return;}}
    const go=this.h.garageRun&&this.h.garageRun();if(go&&go.r&&go.r.q&&!B.cur&&go.see()){const m=this.meshes[this.who];if(!this.dr||this.dr.m!==m)this.dr=this.rideOf(this.who);this.sat=this.fig();B.driver(this.dr,go.r.turn||0);return;}
    if(this.sat){const f=this.sat;this.sat=null;if(!B.cur){f.userData.placed=0;f.rotation.set(0,this.h.P.yaw,0,'XYZ');}}}
  // the meshes: the car he's in, and each car parked in the area he's in (outdoors only)
  place(dt=0){const {P,groundY}=this.h,a=this.h.area();
    for(const m of Object.values(this.meshes))m.visible=false;
    for(const id of this.owners()){const m=this.meshFor(id),mine=this.driving&&id===(this.owner||this.who),c=mine?this.car:this.raw(id);
      // stored in a garage: shown in its bay while he is in that garage (main.js garageSpot), nowhere else
      if(!mine&&c&&c.garage){const g=P.mode==='home'&&this.h.garageSpot?this.h.garageSpot(c,id):null;m.visible=!!g;if(g){if(!m.userData.ready)m.userData.load();m.position.set(g.x,g.y,g.z);m.rotation.set(0,g.yaw,0);if(g.go)turnWheels(m,g,dt);}continue;}
      const in_=!mine&&id===this.who?this.arriving(dt):null;if(!mine&&!this.driving&&id===this.who)this.ctl.idle(dt,c,m,P.mode==='city'&&c&&!c.garage?Math.hypot(c.x-P.x,c.z-P.z):1e9);const vis=!!c&&P.mode==='city'&&isFinite(c.x)&&(mine||Math.hypot(c.x-P.x,c.z-P.z)<400);m.visible=vis;if(!vis)continue;if(!m.userData.ready)m.userData.load();
      const q=in_||c;{const [fx,fz]=fwd(q.yaw),A=1.5,B=.85,f=groundY(q.x+fx*A,q.z+fz*A),b=groundY(q.x-fx*A,q.z-fz*A),l=groundY(q.x+fz*B,q.z-fx*B),r=groundY(q.x-fz*B,q.z+fx*B),k=mine&&dt?1-Math.exp(-dt*14):1,L=v=>Math.max(-.9,Math.min(.9,v)),y=Math.max((f+b)/2,(l+r)/2);
        // it stands on its four wheels: nose up a hill, leaning on a bank
        const t=m.userData.tilt=m.userData.tilt||{y,p:0,r:0},j=Math.abs(t.y-y)>2.5?1:k;t.y+=(y-t.y)*(mine?Math.max(j,.6):1);t.p+=(L(-Math.atan2(f-b,2*A))-t.p)*j;t.r+=(L(Math.atan2(l-r,2*B))-t.r)*j;m.position.set(q.x,t.y+.02,q.z);const bk=bikeOf(m.userData.of),r0=bk&&this.h.riding?this.h.riding().roll(bk,q,mine,dt):0,wr=m.userData.ro,ro=m.userData.ro=mine||wr==null||!dt||Math.abs(r0-wr)>.5?r0:wr+(r0-wr)*(1-Math.exp(-dt*6));if(bk){t.r=0;m.position.y+=Math.abs(Math.sin(ro))*(Math.abs(ro)>1?.24:.05);}m.rotation.set(t.p,q.yaw,t.r+ro,'YXZ');
        if(m.userData.of==='h_crawler'){const X=.8,Z=1.6,g=(x,z)=>groundY(q.x+fz*x+fx*z,q.z-fx*x+fz*z),N=planeOf([g(X,Z),g(-X,Z),g(X,-Z),g(-X,-Z)],X,Z),kk=mine&&dt?1-Math.exp(-dt*9):1,u=m.userData.body=m.userData.body||{...N};if(Math.abs(u.y-N.y)>2.5)Object.assign(u,N);u.y+=(N.y-u.y)*kk;u.pitch+=(N.pitch-u.pitch)*kk;u.roll+=(N.roll-u.roll)*kk;m.position.y=u.y+.02;m.rotation.set(u.pitch,q.yaw,u.roll,'YXZ');flex(m,groundY,dt);}}if(mine)turnWheels(m,c,dt);
      if(m.userData.dent){setMud(m,this.mudOf(id));m.updateMatrixWorld();setDent(m.userData.dent,m.matrixWorld,this.damage(id));}}}
  // mud on each of the cars, kept in the save (trailPlay.js puts it on; the wash rack at the trail takes it off)
  mudRec(who=this.who){const s=this.sim();return s?s.car(who):(this.memD=this.memD||{},this.memD[who]=this.memD[who]||{});}
  mudOf(who=this.who){const c=this.mudRec(who);return c&&c.mud>0?Math.min(1,+c.mud||0):0;}
  setMudOf(k,who=this.who){const c=this.mudRec(who);if(!c)return;if(k>0)c.mud=Math.round(k*200)/200;else delete c.mud;}
  // ---- damage (crashCore.js): kept on the car he owns, in the save. Buying another car starts fresh
  damage(who=this.who){const s=this.sim(),c=s?s.car(who):(this.memD=this.memD||{},this.memD[who]=this.memD[who]||{});if(!c)return null;if(c.dmg&&!okDmg(c.dmg))c.dmg=fresh();return c.dmg||null;}
  setDamage(d,who=this.who){const s=this.sim(),c=s?s.car(who):(this.memD=this.memD||{},this.memD[who]=this.memD[who]||{});if(!c)return;if(d)c.dmg=d;else delete c.dmg;if(this.car&&who===(this.owner||this.who))this.car.dmg=d||undefined;if(this.stand&&who===this.who)this.stand.o.dmg=d||undefined;}
  // pushed by a crash: he goes with the car. false = there's a wall there
  shove(x,z,yaw){const {P}=this.h,c=this.car;if(!c||!fits(x,z,yaw,this.free()))return false;c.x=x;c.z=z;c.yaw=wrap(yaw);P.x=x;P.z=z;P.yaw=c.yaw;return true;}
  // the car as crashCore sees it: the one he's driving, else the one parked where he is (null: in a garage, another area, none)
  body(){const {hl,hw,cut}=this.box();if(this.crossing||this.driving&&this.h.modding&&this.h.modding())return null;if(this.driving&&this.car){this.car.tough=tune(this.modsOf()).hurt;if(!this.car.dmg)this.car.dmg=this.damage(this.owner||this.who)||undefined;return {o:this.car,hl,hw,cut,m:1,driving:true,move:(x,z,y)=>this.shove(x,z,y)};}
    const c=this.parked();if(!c||c.garage||this.h.P.mode!=='city'||Math.hypot(c.x-this.h.P.x,c.z-this.h.P.z)>400)return null;
    if(!this.stand||this.stand.spot!==c)this.stand={spot:c,o:{x:c.x,z:c.z,yaw:c.yaw||0,v:0,parked:true,dmg:this.damage()||undefined}};const o=this.stand.o;o.dmg=this.damage()||undefined;/* the save decides: a repaired car kept smoking off this copy, and the next bump wrote the old damage back (owner, 2026-12-27) */if(o.x!==c.x||o.z!==c.z){o.x=c.x;o.z=c.z;o.yaw=c.yaw||0;}
    return {o,hl,hw,cut,m:1,driving:false,move:(x,z,y)=>{if(!fits(x,z,y,this.free()))return false;o.x=c.x=x;o.z=c.z=z;o.yaw=c.yaw=wrap(y);return true;}};}
  // ---- his garage (main.js): in it, out of it, and whether it is there (a car in a garage is safe: locks.js breakInRisk)
  garaged(who=this.who){const c=this.raw(who);return c&&c.garage?c:null;}
  inGarage(who=this.who){return !!this.garaged(who);}
  // he drove in through the garage door: the car goes in its bay and he is out of it, standing in the garage (main.js does the rest)
  stow(g,slot=0){if(!this.driving)return false;const owner=this.owner||this.who,{P}=this.h;this.ctl.leave();this.unseat();this.driving=false;this.path=null;this.car=null;this.keys={};this.pad={throttle:0,steer:0};
    if(P.act&&P.act.drive)P.act=null;this.put(owner,{garage:g,slot,area:'garage',x:null,z:null,yaw:0});this.show(false);return true;}
  // out of the garage onto the street at spot {x,z,yaw}, driving (main.js has already put him outdoors)
  driveOut(sp){const owner=this.who,c=this.garaged(owner);if(!c)return false;this.put(owner,{x:sp.x,z:sp.z,yaw:sp.yaw,area:'city'});return this.getIn({x:sp.x,z:sp.z,yaw:sp.yaw,area:'city'});}
  // the trunk stands open as long as the menu about it does (lifeplay.js trunkMenu)
  liftTrunk(dt){const m=this.meshes[this.who];if(!m||!m.userData.lift)return;const D=typeof document==='undefined'?null:document.getElementById('dlg'),up=!!D&&D.style.display!=='none'&&!this.driving;this.atTrunk=(this.atTrunk||0)&&(up?.35:Math.max(0,this.atTrunk-dt));m.userData.lift(this.atTrunk>0?1:0,dt);}
  show(on){if(this.pedals)this.pedals.style.display=on?'flex':'none';if(this.btn){this.btn.classList.toggle('on',!!on);this.btn.textContent=on?'🚗 Get out':'🚗 Car';}}
  // ---- the on-screen part: speed and damage while driving. Bringing the car is the phone's Car app now (carApp.js; owner, 2026-12-27: "take car from the
  // top menu and make it an app"); getting out is on the car's own ring (carControls.js menu) and E
  ui(){this.pedals=this.ctl.ui();if(NEW_CARS)return;const top=document.getElementById('top');if(!top)return;const b=this.btn=document.createElement('button');b.id='bCar';b.textContent='🚗 Car';b.onclick=()=>this.toggle();top.appendChild(b);}
}
