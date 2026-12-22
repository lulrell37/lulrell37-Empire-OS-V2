// His own car, driven (owner, 2026-12-13: "Have a car, drive."). Out in any area: 🚗 Car (top bar) walks him to where it is
// parked, or has it pull up beside him, and he gets in. Then the keys (W A S D / arrows, Space = brake) or the on-screen
// pedals and wheel drive it; a tap on the ground drives there by itself. 🚗 again (or "Get out") parks it and he steps out.
// Each playable character has his own car: ONE car, the one he owns in the life sim (sim.js cars: its model and colour, bought in
// Life › Homes & Car), parked where he left it (sim.cars[who].parked; owner 2026-12-18: "unify the cars"). life.s.side.cars was
// the old separate store: it is read once into the sim and no longer written. The car stays on
// the area's walk grid (roads, pavements, plazas: never through a building, the river or into another area); an edge sign
// ("⇢ LATVERIA") takes him on to the next area like walking up to it does. Physics: driveCore.js (tested in node).
import * as THREE from 'three';
import {CAR,stepCar,pursue,exitSpot,parkSpot,fits,wrap,fwd} from './driveCore.js';
import {loadProto,CAR_LEN,HOME_SPOT} from './car.js';
import {CARS} from './sim.js';
import {rollCar} from './wheels.js';
import {wear,okDmg,fresh} from './crashCore.js';
import {dentMat,dentUniforms,setDent} from './wrecks.js';

// his car's four wheels: the model's own wheel groups. Rolling parts (tyre, rim, disc) turn inside a steering group; the caliper only steers
function carWheels(m){const out=[];m.updateMatrixWorld(true);const toM=m.matrixWorld.clone().invert();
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
function carMesh(paint){const g=new THREE.Group();g.userData.paint=paint;g.userData.load=()=>{if(g.userData.loading)return;g.userData.loading=true;
    loadProto().then(base=>{const m=base.clone(true);m.scale.setScalar(CAR.len/CAR_LEN);const c=new THREE.Color(paint);
      m.traverse(o=>{if(!o.isMesh)return;const ms=[].concat(o.material).map(x=>{if(x&&/^Paint/.test(x.name||'')){const y=x.clone();y.color=c.clone();return y;}return x;});o.material=Array.isArray(o.material)?ms:ms[0];});
      // the bodywork can crumple (wrecks.js); the wheels can't
      const U=g.userData.dent=dentUniforms(CAR.len/2,CAR.wid/2),seen=new Map();m.traverse(o=>{if(!o.isMesh)return;for(let p=o;p&&p!==m;p=p.parent)if(/^Wheel(Front|Rear)[LR]$/.test(p.name||''))return;
        const ms=[].concat(o.material).map(x=>{if(!x||!x.isMeshStandardMaterial)return x;if(!seen.has(x))seen.set(x,dentMat(x,U));return seen.get(x);});o.material=Array.isArray(o.material)?ms:ms[0];});
      // its shaders are built in the background before it's added (WARM, main.js): added straight away, the phone built 9 of them
      // the moment it first showed, a freeze (owner, 2026-12-19: "still laggy")
      g.userData.wheels=carWheels(m);const put=()=>{g.add(m);g.userData.ready=true;};const w=WARM&&WARM([m]);if(w)Promise.resolve(w).then(put,put);else put();}).catch(e=>{g.userData.loading=false;console.warn('car model failed',e&&e.message);});};
  return g;}

export class Drive{
  // h: {scene, world, groundY, areaAt, area(), P, cam, life, toast, walkTo, onExit(exit), exits, busy(), mobile}
  constructor(h){this.h=h;WARM=h.warm||null;this.driving=false;this.car=null;this.path=null;this.keys={};this.pad={throttle:0,steer:0};this.stuck=0;this.honked=0;
    this.meshes={};
    if(typeof document!=='undefined')this.ui();
    if(typeof addEventListener==='function'){
      addEventListener('keydown',e=>{if(!this.driving||/INPUT|TEXTAREA/.test((e.target&&e.target.tagName)||''))return;this.keys[e.key.toLowerCase()]=true;if(e.key===' '||e.key.startsWith('Arrow'))e.preventDefault();});
      addEventListener('keyup',e=>{this.keys[e.key.toLowerCase()]=false;});addEventListener('blur',()=>{this.keys={};});}}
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
  paintOf(who){const m=this.sim(),c=m&&m.car(who);return c?(CARS[c.model]||CARS.sedan).color:(PAINT[who]||'#1c2233');}
  // the model he drives: his top speed is that model's (CARS speed, m/s), never past the physics' own limit
  topSpeed(who){const m=this.sim(),c=m&&m.car(who);return c&&CARS[c.model]?Math.min(CARS[c.model].speed,CAR.maxF*1.6):CAR.maxF;}
  meshFor(id){const paint=this.paintOf(id);let m=this.meshes[id];if(m&&m.userData.paint!==paint){m.removeFromParent();m=null;}
    if(!m){m=carMesh(paint);m.visible=false;this.h.scene.add(m);this.meshes[id]=m;}return m;}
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
    if(P.mode!=='city'||c.area!==this.h.area()){toast(`Your car is parked in ${where}. Go there first.`,3200);return false;}
    return this.getIn(c);}
  // roads, pavements and plazas of the area he is in; never inside a walk-in building (Wayne Manor's hall, the chapel, the keep)
  free(){const {world,areaAt}=this.h,a=this.h.area(),inside=this.h.inside||(()=>false);return (x,z)=>world.nav.at(x,z)&&areaAt(x,z)===a&&!inside(x,z);}
  // ---- the 🚗 button: get in (walking to it, or it pulls up), or get out
  toggle(){const {P,toast}=this.h;if(this.driving)return this.getOut();
    if(this.h.busy())return false;
    // his car is in his garage: from inside the garage 🚗 drives it out; anywhere else it stays put, safe (no magic pull-up)
    if(this.inGarage()){if(this.h.garageOut&&this.h.garageOut())return true;if(this.h.toCar)return this.h.toCar(null);toast('Your car is in your garage under the tower (the door on its east side, or the elevator down).',3800);return false;}
    if(P.mode!=='city'&&this.h.toCar&&this.parked())return this.h.toCar(this.parked());   // indoors: out to where it stands
    if(P.mode!=='city'){toast('The car is outside. Head out to the street first.');return false;}
    const c=this.parked(),free=this.free();
    if(c&&c.area===this.h.area()&&Math.hypot(c.x-P.x,c.z-P.z)<70&&fits(c.x,c.z,c.yaw,free)){
      if(Math.hypot(c.x-P.x,c.z-P.z)<3.2){this.getIn(c);return true;}
      const [dx,dz]=exitSpot(c,free);if(this.h.walkTo(dx,dz,()=>this.getIn(this.parked()||c))){toast('Walking to your car…');return true;}}
    // dropped off in a real parking spot by the kerb, never the middle of the street (owner, 2026-12-22): the nearest within 60 m (150 m if none);
    // further than a step away, it's parked there and he walks to it. No kerb near: an open spot only if it isn't a driving lane.
    const fit=(x,z,y)=>fits(x,z,y,free),kb=this.h.kerb&&(this.h.kerb(P.x,P.z,fit,60)||this.h.kerb(P.x,P.z,fit,150));   // on a bridge or a plaza: the nearest street with parking
    let sp=kb;if(!sp)sp=parkSpot(P.x,P.z,P.yaw,free,undefined,this.h.inLane?(x,z)=>!this.h.inLane(x,z):null);   // no parking lane near (the estates' roads): the verge, beside the road
    if(!sp){toast("No parking spot near here. Try a street with parking.");return false;}
    const area=this.h.area();if(kb&&Math.hypot(sp.x-P.x,sp.z-P.z)>3.2){this.put(this.who,{x:sp.x,z:sp.z,yaw:sp.yaw,area});this.stand=null;
      const [dx,dz]=exitSpot({...sp},free);if(this.h.walkTo(dx,dz,()=>this.getIn(this.parked()||{...sp,area}))){toast('Your car is dropped off in a parking spot. Walking to it…');return true;}}
    this.getIn({...sp,area},true);return true;}
  getIn(c,pulled){const {P,cam,toast}=this.h;if(!c||P.mode!=='city')return false;this.car={x:c.x,z:c.z,yaw:c.yaw||0,v:0};this.owner=this.who;this.driving=true;this.path=null;this.stuck=0;
    P.path=null;P.onArrive=null;P.act={hide:true,drive:true};P.x=this.car.x;P.z=this.car.z;P.yaw=this.car.yaw;cam.loose=false;
    this.save();this.show(true);toast(pulled?'Your car pulls up. You get in. W A S D or the pedals to drive; tap the ground to drive there.':'You get in. Drive with W A S D or the pedals; tap the ground to drive there.',3600);return true;}
  // parks it where it is and puts him beside it; keepP = he was moved by something else (travel, a switch of player): leave him there
  getOut({keepP=false,quiet=false}={}){const {P,toast}=this.h;if(!this.driving)return false;const c=this.car;this.driving=false;this.path=null;this.car=null;this.keys={};this.pad={throttle:0,steer:0};
    if(P.act&&P.act.drive)P.act=null;
    // stopped in a driving lane: it pulls in to the kerb close by, so traffic isn't left going round it (owner, 2026-12-22)
    let pulled=false;if(this.h.inLane&&this.h.kerb&&this.h.inLane(c.x,c.z)){const f=this.free(),k=this.h.kerb(c.x,c.z,(x,z,y)=>fits(x,z,y,f),12);
      if(k){c.x=k.x;c.z=k.z;c.yaw=k.yaw;pulled=true;}}
    if(!keepP){const [x,z]=exitSpot(c,this.free());P.x=x;P.z=z;P.yaw=c.yaw;}
    this.put(this.owner||this.who,{x:c.x,z:c.z,yaw:c.yaw,area:this.areaFor(c)});this.show(false);
    // he steps out and pushes the door shut beside it
    if(!keepP&&this.h.act){P.yaw=Math.atan2(c.x-P.x,c.z-P.z);this.h.act('use',1.2);}
    if(!quiet)toast(pulled?'Pulled in to the kerb and parked. 🚗 Car takes you back to it.':'Parked. 🚗 Car takes you back to it.');return true;}
  // across an area edge in the car: the loading screen (main.js driveAcross), then the car is on the same road on the far side,
  // heading away from the edge, still moving. A trip that fails leaves him parked on this side.
  cross(e){const {P}=this.h,v=this.car.v;this.crossing=true;this.path=null;this.car.v=0;
    Promise.resolve(this.h.cross(e)).then(t=>{this.crossing=false;if(!t||!this.driving){if(this.driving)this.getOut({quiet:true});return;}
      this.car={x:t.x,z:t.z,yaw:t.yaw,v:Math.min(Math.max(v,0),10)};P.x=t.x;P.z=t.z;P.yaw=t.yaw;P.path=null;P.act={hide:true,drive:true};this.save();this.show(true);},
      ()=>{this.crossing=false;if(this.driving)this.getOut({quiet:true});});}
  // people on foot in front of the car (the street crowd, residents): it brakes for them instead of driving through
  yieldTo(inp){const ppl=this.h.people?this.h.people():null;if(!ppl||!ppl.length||!inp.throttle)return;const c=this.car,dir=inp.throttle>0&&c.v>=-.3?1:-1;
    const [fx,fz]=fwd(c.yaw),px=c.x+fx*dir*(CAR.len/2+1.2),pz=c.z+fz*dir*(CAR.len/2+1.2);
    for(const p of ppl)if(Math.hypot(p[0]-px,p[1]-pz)<1.7){inp.throttle=Math.abs(c.v)>.3?-dir:0;if(performance.now()-(this.yielded||0)>4000){this.yielded=performance.now();this.h.toast('Someone is crossing. The car waits.',1400);}return;}}
  areaFor(c){return this.h.areaAt(c.x,c.z)||this.h.area();}
  // filed under whoever got in (a switch to Dion mid-drive must not move Mr. Burrus's car to Dion)
  save(){if(!this.car)return;this.put(this.owner||this.who,{x:this.car.x,z:this.car.z,yaw:this.car.yaw,area:this.areaFor(this.car)},false);}
  // a tap while driving drives there; returns true when the tap was used
  onTap(hit){if(!this.driving)return false;if(!hit)return true;const pa=this.h.world.nav.path(this.car.x,this.car.z,hit.x,hit.z);
    if(!pa||!pa.length){this.h.toast("Can't drive there from here.");return true;}this.path=pa;this.stuck=0;this.h.toast('Driving there…',1400);return true;}
  input(){const k=this.keys;let th=(k.w||k.arrowup?1:0)-(k.s||k.arrowdown?1:0)+this.pad.throttle,st=(k.d||k.arrowright?1:0)-(k.a||k.arrowleft?1:0)+this.pad.steer;
    if(k[' ']){th=this.car.v>0?-1:this.car.v<0?1:0;}
    const manual=th!==0||st!==0;if(manual&&this.path)this.path=null;
    if(!manual&&this.path){const a=pursue(this.car,this.path);if(a.done){this.path=null;this.h.toast('Arrived.',1200);}return a;}
    return {throttle:Math.max(-1,Math.min(1,th)),steer:Math.max(-1,Math.min(1,st))};}
  update(dt){const {P,cam}=this.h;
    // the game was saved while he sat in the car: he loads in standing beside it, not inside it
    if(!this.started){this.started=true;const c=this.parked();if(!this.driving&&c&&P.mode==='city'&&Math.hypot(P.x-c.x,P.z-c.z)<1.5){const [x,z]=exitSpot(c,this.free());P.x=x;P.z=z;}}
    // something else moved him (travel, the Places menu, a switch of player, going indoors): the car stays parked where it was
    if(this.crossing)return;   // on the road into the next area (cross, below): he stays in the car through the loading screen
    if(this.driving&&(P.mode!=='city'||Math.hypot(P.x-this.car.x,P.z-this.car.z)>3||!(P.act&&P.act.drive)))this.getOut({keepP:true,quiet:true});
    if(this.driving){const inp=this.input();this.yieldTo(inp);const top=this.topSpeed(this.owner||this.who);const wr=wear(this.damage(this.owner||this.who));if(!this.spec||this.spec.maxF!==top*wr)this.spec={...CAR,maxF:top*wr,acc:CAR.acc*(.4+.6*wr)};const r=stepCar(this.car,inp,dt,this.free(),this.spec);
      if(r.hit&&this.h.onWall)this.h.onWall(this.car,r);else if(r.hit&&r.hard&&performance.now()-this.honked>1500){this.honked=performance.now();this.h.toast('Bump! Watch the road.',1200);}
      if(this.path&&Math.abs(this.car.v)<.3&&inp.throttle){this.stuck+=dt;if(this.stuck>2.5){this.path=null;this.stuck=0;this.h.toast("The car can't get through there. Steer it out.");}}else this.stuck=0;
      P.x=this.car.x;P.z=this.car.z;P.yaw=this.car.yaw;P.path=null;
      // the camera rides behind the car once it is moving (he can still turn it while parked)
      if(Math.abs(this.car.v)>2){const want=this.car.yaw+(this.car.v<0?0:Math.PI);cam.yaw+=wrap(want-cam.yaw)*Math.min(1,dt*2.5);cam.pitch+=(.5-cam.pitch)*Math.min(1,dt*2);cam.dist+=(15-cam.dist)*Math.min(1,dt*2);}
      // an edge sign: on to the next area (on foot past the sign, as if he had walked up to it; the car stays parked here)
      // an edge sign: he drives on into the next area on the road (owner, 2026-12-17: "You should be able to drive to the city,
      // suburbs… basically everywhere that has a road… latveria the road stops and that's where you enter Latveria")
      if(this.h.garageIn&&this.h.garageIn(this.car)){if(this.car)this.car.v=0;return;}
      const a=this.h.area(),[hx,hz]=fwd(this.car.yaw);for(const e of this.h.exits)if(e.area===a&&Math.hypot(e.x-this.car.x,e.z-this.car.z)<7&&this.car.v>.5&&hx*(e.x-this.car.x)+hz*(e.z-this.car.z)>0){   // only driving toward the sign, never on the way out of it
        if(e.to==='latveria'){if(this.car.v>0)this.car.v=0;if(performance.now()-(this.endT||0)>6000){this.endT=performance.now();this.h.toast('The road ends at the Latveria border. Get out here and walk in through the gate.',4200);}break;}
        if(this.h.cross){this.cross(e);break;}
        this.car.v=0;this.getOut({quiet:true});this.h.onExit(e);break;}
      if(this.driving&&Math.floor(performance.now()/2000)!==this.saveTick){this.saveTick=Math.floor(performance.now()/2000);this.save();}}
    this.place(dt);if(this.hud)this.drawHud();}
  // the meshes: the car he's in, and each car parked in the area he's in (outdoors only)
  place(dt=0){const {P,groundY}=this.h,a=this.h.area();
    for(const m of Object.values(this.meshes))m.visible=false;
    for(const id of this.owners()){const m=this.meshFor(id),mine=this.driving&&id===(this.owner||this.who),c=mine?this.car:this.raw(id);
      // stored in a garage: shown in its bay while he is in that garage (main.js garageSpot), nowhere else
      if(!mine&&c&&c.garage){const g=P.mode==='home'&&this.h.garageSpot?this.h.garageSpot(c,id):null;m.visible=!!g;if(g){if(!m.userData.ready)m.userData.load();m.position.set(g.x,g.y,g.z);m.rotation.y=g.yaw;}continue;}
      const vis=!!c&&P.mode==='city'&&isFinite(c.x)&&(mine||this.areaFor(c)===a);m.visible=vis;if(!vis)continue;if(!m.userData.ready)m.userData.load();
      m.position.set(c.x,groundY(c.x,c.z)+.02,c.z);m.rotation.y=c.yaw;if(mine)turnWheels(m,c,dt);
      if(m.userData.dent){m.updateMatrixWorld();setDent(m.userData.dent,m.matrixWorld,this.damage(id));}}}
  // ---- damage (crashCore.js): kept on the car he owns, in the save. Buying another car starts fresh
  damage(who=this.who){const s=this.sim(),c=s?s.car(who):(this.memD=this.memD||{},this.memD[who]=this.memD[who]||{});if(!c)return null;if(c.dmg&&!okDmg(c.dmg))c.dmg=fresh();return c.dmg||null;}
  setDamage(d,who=this.who){const s=this.sim(),c=s?s.car(who):(this.memD=this.memD||{},this.memD[who]=this.memD[who]||{});if(!c)return;if(d)c.dmg=d;else delete c.dmg;if(this.car&&who===(this.owner||this.who))this.car.dmg=d||undefined;}
  // pushed by a crash: he goes with the car. false = there's a wall there
  shove(x,z,yaw){const {P}=this.h,c=this.car;if(!c||!fits(x,z,yaw,this.free()))return false;c.x=x;c.z=z;c.yaw=wrap(yaw);P.x=x;P.z=z;P.yaw=c.yaw;return true;}
  // the car as crashCore sees it: the one he's driving, else the one parked where he is (null: in a garage, another area, none)
  body(){const hl=CAR.len/2,hw=CAR.wid/2;if(this.crossing)return null;if(this.driving&&this.car){if(!this.car.dmg)this.car.dmg=this.damage(this.owner||this.who)||undefined;return {o:this.car,hl,hw,m:1,driving:true,move:(x,z,y)=>this.shove(x,z,y)};}
    const c=this.parked();if(!c||c.garage||this.h.P.mode!=='city'||this.areaFor(c)!==this.h.area())return null;
    if(!this.stand||this.stand.spot!==c)this.stand={spot:c,o:{x:c.x,z:c.z,yaw:c.yaw||0,v:0,parked:true,dmg:this.damage()||undefined}};const o=this.stand.o;if(o.x!==c.x||o.z!==c.z){o.x=c.x;o.z=c.z;o.yaw=c.yaw||0;}
    return {o,hl,hw,m:1,driving:false,move:(x,z,y)=>{if(!fits(x,z,y,this.free()))return false;o.x=c.x=x;o.z=c.z=z;o.yaw=c.yaw=wrap(y);return true;}};}
  // ---- his garage (main.js): in it, out of it, and whether it is there (a car in a garage is safe: locks.js breakInRisk)
  garaged(who=this.who){const c=this.raw(who);return c&&c.garage?c:null;}
  inGarage(who=this.who){return !!this.garaged(who);}
  // he drove in through the garage door: the car goes in its bay and he is out of it, standing in the garage (main.js does the rest)
  stow(g,slot=0){if(!this.driving)return false;const owner=this.owner||this.who,{P}=this.h;this.driving=false;this.path=null;this.car=null;this.keys={};this.pad={throttle:0,steer:0};
    if(P.act&&P.act.drive)P.act=null;this.put(owner,{garage:g,slot,area:'garage',x:null,z:null,yaw:0});this.show(false);return true;}
  // out of the garage onto the street at spot {x,z,yaw}, driving (main.js has already put him outdoors)
  driveOut(sp){const owner=this.who,c=this.garaged(owner);if(!c)return false;this.put(owner,{x:sp.x,z:sp.z,yaw:sp.yaw,area:'city'});return this.getIn({x:sp.x,z:sp.z,yaw:sp.yaw,area:'city'});}
  show(on){if(this.pedals)this.pedals.style.display=on?'flex':'none';if(this.btn)this.btn.classList.toggle('on',!!on);if(this.btn)this.btn.textContent=on?'🚗 Get out':'🚗 Car';}
  // ---- the on-screen parts: a 🚗 button in the top bar, and pedals + a wheel while driving (phones have no keys)
  ui(){const top=document.getElementById('top');if(!top)return;const b=document.createElement('button');b.id='bCar';b.textContent='🚗 Car';b.onclick=()=>this.toggle();top.appendChild(b);this.btn=b;
    const st=document.createElement('style');st.textContent='#drivePad{position:fixed;left:0;right:0;bottom:max(46px,calc(env(safe-area-inset-bottom) + 40px));display:none;justify-content:space-between;align-items:flex-end;padding:0 10px;z-index:6;pointer-events:none}#drivePad .g{display:flex;gap:8px;pointer-events:auto}#drivePad button{width:58px;height:58px;font-size:22px;border-radius:29px;touch-action:none}#drivePad .spd{pointer-events:none;align-self:center;font-weight:700;font-size:14px}';document.head.appendChild(st);
    const p=document.createElement('div');p.id='drivePad';p.innerHTML='<div class="g"><button data-s="-1">◀</button><button data-s="1">▶</button></div><div class="pill spd" id="driveSpd">0 mph</div><div class="g"><button data-t="-1">▼</button><button data-t="1">▲</button></div>';document.body.appendChild(p);this.pedals=p;this.hud=p.querySelector('#driveSpd');
    for(const bt of p.querySelectorAll('button')){const set=v=>{if(bt.dataset.s)this.pad.steer=v*+bt.dataset.s;else this.pad.throttle=v*+bt.dataset.t;};
      bt.addEventListener('pointerdown',e=>{e.preventDefault();try{bt.setPointerCapture(e.pointerId);}catch(_){ }set(1);});for(const ev of['pointerup','pointercancel','lostpointercapture'])bt.addEventListener(ev,()=>set(0));}}
  drawHud(){if(!this.driving)return;const t=Math.round(Math.abs(this.car.v)*2.237)+' mph'+(this.car.v<-.2?' · R':'')+(this.path?' · auto':'')+(()=>{const d=this.damage(this.owner||this.who);return d&&d.hp<99.5?' · 🔧 '+Math.round(d.hp)+'%':'';})();if(this.hud.textContent!==t)this.hud.textContent=t;}
}
