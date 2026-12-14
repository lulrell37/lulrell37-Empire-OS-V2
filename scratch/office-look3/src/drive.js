// His own car, driven (owner, 2026-12-13: "Have a car, drive."). Out in any area: 🚗 Car (top bar) walks him to where it is
// parked, or has it pull up beside him, and he gets in. Then the keys (W A S D / arrows, Space = brake) or the on-screen
// pedals and wheel drive it; a tap on the ground drives there by itself. 🚗 again (or "Get out") parks it and he steps out.
// Each playable character has his own car, parked where he left it (saved with the game, life.s.side.cars). The car stays on
// the area's walk grid (roads, pavements, plazas: never through a building, the river or into another area); an edge sign
// ("⇢ LATVERIA") takes him on to the next area like walking up to it does. Physics: driveCore.js (tested in node).
import * as THREE from 'three';
import {Batch,col} from './util.js';
import {CAR,stepCar,pursue,exitSpot,parkSpot,fits,wrap,fwd} from './driveCore.js';

const PAINT={tarell:['#0d0f14','#d4a017'],dion:['#3a2a6a','#7fd3ff']};
function box(b,x0,y0,z0,x1,y1,z1,c){c=col(c);const q=(a,bb,cc,d,nx,ny,nz)=>b.quad(a,bb,cc,d,nx,ny,nz,0,0,1,1,c);
  q([x0,y0,z1],[x1,y0,z1],[x1,y1,z1],[x0,y1,z1],0,0,1);q([x1,y0,z0],[x0,y0,z0],[x0,y1,z0],[x1,y1,z0],0,0,-1);q([x1,y0,z1],[x1,y0,z0],[x1,y1,z0],[x1,y1,z1],1,0,0);
  q([x0,y0,z0],[x0,y0,z1],[x0,y1,z1],[x0,y1,z0],-1,0,0);q([x0,y1,z1],[x1,y1,z1],[x1,y1,z0],[x0,y1,z0],0,1,0);}
function carMesh(paint,trim){const g=new THREE.Group(),b=new Batch(),gl=new Batch(),lt=new Batch();
  box(b,-.9,.32,-2.1,.9,.9,2.1,paint);box(b,-.8,.9,-1.05,.8,1.42,.95,paint);box(b,-.92,.6,-2.12,.92,.68,2.12,trim);   // body, cabin, a trim line
  box(gl,-.78,.94,-1.0,.78,1.36,.9,'#9fb8cc');                                                                          // glass
  for(const sx of[-1,1])for(const sz of[-1.35,1.35])box(b,sx*.95-.13,0,sz-.36,sx*.95+.13,.62,sz+.36,'#121212');          // tyres
  box(lt,-.8,.48,2.1,-.45,.68,2.15,'#fff6d0');box(lt,.45,.48,2.1,.8,.68,2.15,'#fff6d0');box(lt,-.8,.5,-2.15,-.45,.68,-2.1,'#ff2a2a');box(lt,.45,.5,-2.15,.8,.68,-2.1,'#ff2a2a');
  const body=new THREE.Mesh(b.geo(),new THREE.MeshStandardMaterial({vertexColors:true,roughness:.3,metalness:.55}));
  const glass=new THREE.Mesh(gl.geo(),new THREE.MeshStandardMaterial({vertexColors:true,roughness:.08,metalness:.7,transparent:true,opacity:.75}));
  const lights=new THREE.Mesh(lt.geo(),new THREE.MeshBasicMaterial({vertexColors:true}));
  for(const m of[body,glass,lights]){m.castShadow=m===body;g.add(m);}g.userData.lights=lights;return g;}

export class Drive{
  // h: {scene, world, groundY, areaAt, area(), P, cam, life, toast, walkTo, onExit(exit), exits, busy(), mobile}
  constructor(h){this.h=h;this.driving=false;this.car=null;this.path=null;this.keys={};this.pad={throttle:0,steer:0};this.stuck=0;this.honked=0;
    this.meshes={};for(const [id,[p,t]] of Object.entries(PAINT)){const m=carMesh(p,t);m.visible=false;h.scene.add(m);this.meshes[id]=m;}
    if(typeof document!=='undefined')this.ui();
    if(typeof addEventListener==='function'){
      addEventListener('keydown',e=>{if(!this.driving||/INPUT|TEXTAREA/.test((e.target&&e.target.tagName)||''))return;this.keys[e.key.toLowerCase()]=true;if(e.key===' '||e.key.startsWith('Arrow'))e.preventDefault();});
      addEventListener('keyup',e=>{this.keys[e.key.toLowerCase()]=false;});addEventListener('blur',()=>{this.keys={};});}}
  get who(){return this.h.life.s.player;}
  store(){const s=this.h.life.s;s.side=s.side&&typeof s.side==='object'?s.side:{};s.side.cars=s.side.cars&&typeof s.side.cars==='object'?s.side.cars:{};return s.side.cars;}
  parked(){const c=this.store()[this.who];return c&&isFinite(c.x)&&isFinite(c.z)?c:null;}
  // roads, pavements and plazas of the area he is in; never inside a walk-in building (Wayne Manor's hall, the chapel, the keep)
  free(){const {world,areaAt}=this.h,a=this.h.area(),inside=this.h.inside||(()=>false);return (x,z)=>world.nav.at(x,z)&&areaAt(x,z)===a&&!inside(x,z);}
  // ---- the 🚗 button: get in (walking to it, or it pulls up), or get out
  toggle(){const {P,toast}=this.h;if(this.driving)return this.getOut();
    if(this.h.busy())return false;
    if(P.mode!=='city'){toast('The car is outside. Head out to the street first.');return false;}
    const c=this.parked(),free=this.free();
    if(c&&c.area===this.h.area()&&Math.hypot(c.x-P.x,c.z-P.z)<70&&fits(c.x,c.z,c.yaw,free)){
      if(Math.hypot(c.x-P.x,c.z-P.z)<3.2){this.getIn(c);return true;}
      const [dx,dz]=exitSpot(c,free);if(this.h.walkTo(dx,dz,()=>this.getIn(this.parked()||c))){toast('Walking to your car…');return true;}}
    const sp=parkSpot(P.x,P.z,P.yaw,free);if(!sp){toast("No room for the car here. Try a street.");return false;}
    this.getIn({...sp,area:this.h.area()},true);return true;}
  getIn(c,pulled){const {P,cam,toast}=this.h;if(!c||P.mode!=='city')return false;this.car={x:c.x,z:c.z,yaw:c.yaw||0,v:0};this.owner=this.who;this.driving=true;this.path=null;this.stuck=0;
    P.path=null;P.onArrive=null;P.act={hide:true,drive:true};P.x=this.car.x;P.z=this.car.z;P.yaw=this.car.yaw;cam.loose=false;
    this.save();this.show(true);toast(pulled?'Your car pulls up. You get in. W A S D or the pedals to drive; tap the ground to drive there.':'You get in. Drive with W A S D or the pedals; tap the ground to drive there.',3600);return true;}
  // parks it where it is and puts him beside it; keepP = he was moved by something else (travel, a switch of player): leave him there
  getOut({keepP=false,quiet=false}={}){const {P,toast}=this.h;if(!this.driving)return false;const c=this.car;this.driving=false;this.path=null;this.car=null;this.keys={};this.pad={throttle:0,steer:0};
    if(P.act&&P.act.drive)P.act=null;
    if(!keepP){const [x,z]=exitSpot(c,this.free());P.x=x;P.z=z;P.yaw=c.yaw;}
    this.store()[this.owner||this.who]={x:c.x,z:c.z,yaw:c.yaw,area:this.areaFor(c)};this.h.life.touch();this.h.life.save&&this.h.life.save();this.show(false);
    if(!quiet)toast('Parked. 🚗 Car takes you back to it.');return true;}
  // people on foot in front of the car (the street crowd, residents): it brakes for them instead of driving through
  yieldTo(inp){const ppl=this.h.people?this.h.people():null;if(!ppl||!ppl.length||!inp.throttle)return;const c=this.car,dir=inp.throttle>0&&c.v>=-.3?1:-1;
    const [fx,fz]=fwd(c.yaw),px=c.x+fx*dir*(CAR.len/2+1.2),pz=c.z+fz*dir*(CAR.len/2+1.2);
    for(const p of ppl)if(Math.hypot(p[0]-px,p[1]-pz)<1.7){inp.throttle=Math.abs(c.v)>.3?-dir:0;if(performance.now()-(this.yielded||0)>4000){this.yielded=performance.now();this.h.toast('Someone is crossing. The car waits.',1400);}return;}}
  areaFor(c){return this.h.areaAt(c.x,c.z)||this.h.area();}
  // filed under whoever got in (a switch to Dion mid-drive must not move Mr. Burrus's car to Dion)
  save(){if(!this.car)return;this.store()[this.owner||this.who]={x:this.car.x,z:this.car.z,yaw:this.car.yaw,area:this.areaFor(this.car)};this.h.life.touch();}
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
    if(this.driving&&(P.mode!=='city'||Math.hypot(P.x-this.car.x,P.z-this.car.z)>3||!(P.act&&P.act.drive)))this.getOut({keepP:true,quiet:true});
    if(this.driving){const inp=this.input();this.yieldTo(inp);const r=stepCar(this.car,inp,dt,this.free());
      if(r.hit&&r.hard&&performance.now()-this.honked>1500){this.honked=performance.now();this.h.toast('Bump! Watch the road.',1200);}
      if(this.path&&Math.abs(this.car.v)<.3&&inp.throttle){this.stuck+=dt;if(this.stuck>2.5){this.path=null;this.stuck=0;this.h.toast("The car can't get through there. Steer it out.");}}else this.stuck=0;
      P.x=this.car.x;P.z=this.car.z;P.yaw=this.car.yaw;P.path=null;
      // the camera rides behind the car once it is moving (he can still turn it while parked)
      if(Math.abs(this.car.v)>2){const want=this.car.yaw+(this.car.v<0?0:Math.PI);cam.yaw+=wrap(want-cam.yaw)*Math.min(1,dt*2.5);cam.pitch+=(.5-cam.pitch)*Math.min(1,dt*2);cam.dist+=(15-cam.dist)*Math.min(1,dt*2);}
      // an edge sign: on to the next area (on foot past the sign, as if he had walked up to it; the car stays parked here)
      const a=this.h.area();for(const e of this.h.exits)if(e.area===a&&Math.hypot(e.x-this.car.x,e.z-this.car.z)<7){this.car.v=0;this.getOut({quiet:true});this.h.onExit(e);break;}
      if(this.driving&&Math.floor(performance.now()/2000)!==this.saveTick){this.saveTick=Math.floor(performance.now()/2000);this.save();}}
    this.place();if(this.hud)this.drawHud();}
  // the meshes: the car he's in, and each car parked in the area he's in (outdoors only)
  place(){const {P,groundY}=this.h,a=this.h.area(),cars=this.store();
    for(const [id,m] of Object.entries(this.meshes)){const mine=this.driving&&id===(this.owner||this.who),c=mine?this.car:cars[id];
      const vis=!!c&&P.mode==='city'&&isFinite(c.x)&&(mine||this.areaFor(c)===a);m.visible=vis;if(!vis)continue;
      m.position.set(c.x,groundY(c.x,c.z)+.02,c.z);m.rotation.y=c.yaw;m.userData.lights.material.color.setScalar(1);}}
  show(on){if(this.pedals)this.pedals.style.display=on?'flex':'none';if(this.btn)this.btn.classList.toggle('on',!!on);if(this.btn)this.btn.textContent=on?'🚗 Get out':'🚗 Car';}
  // ---- the on-screen parts: a 🚗 button in the top bar, and pedals + a wheel while driving (phones have no keys)
  ui(){const top=document.getElementById('top');if(!top)return;const b=document.createElement('button');b.id='bCar';b.textContent='🚗 Car';b.onclick=()=>this.toggle();top.appendChild(b);this.btn=b;
    const st=document.createElement('style');st.textContent='#drivePad{position:fixed;left:0;right:0;bottom:max(46px,calc(env(safe-area-inset-bottom) + 40px));display:none;justify-content:space-between;align-items:flex-end;padding:0 10px;z-index:6;pointer-events:none}#drivePad .g{display:flex;gap:8px;pointer-events:auto}#drivePad button{width:58px;height:58px;font-size:22px;border-radius:29px;touch-action:none}#drivePad .spd{pointer-events:none;align-self:center;font-weight:700;font-size:14px}';document.head.appendChild(st);
    const p=document.createElement('div');p.id='drivePad';p.innerHTML='<div class="g"><button data-s="-1">◀</button><button data-s="1">▶</button></div><div class="pill spd" id="driveSpd">0 mph</div><div class="g"><button data-t="-1">▼</button><button data-t="1">▲</button></div>';document.body.appendChild(p);this.pedals=p;this.hud=p.querySelector('#driveSpd');
    for(const bt of p.querySelectorAll('button')){const set=v=>{if(bt.dataset.s)this.pad.steer=v*+bt.dataset.s;else this.pad.throttle=v*+bt.dataset.t;};
      bt.addEventListener('pointerdown',e=>{e.preventDefault();try{bt.setPointerCapture(e.pointerId);}catch(_){ }set(1);});for(const ev of['pointerup','pointercancel','lostpointercapture'])bt.addEventListener(ev,()=>set(0));}}
  drawHud(){if(!this.driving)return;const t=Math.round(Math.abs(this.car.v)*2.237)+' mph'+(this.car.v<-.2?' · R':'')+(this.path?' · auto':'');if(this.hud.textContent!==t)this.hud.textContent=t;}
}
