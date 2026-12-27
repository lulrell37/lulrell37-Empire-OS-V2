// The police on the street (law.js has the rules): patrol cars driven through the real traffic to where he was seen, blue lights and a siren, officers
// who get out, run, shout, aim, cuff or shoot, and go back to their car when it is over; the people who call them; the stars and what they know of
// him at the top of the screen. An officer is one more person of the crowd (people.js), so they are drawn, hit and talked to like anyone.
import * as THREE from 'three';
import {Law,officer,copHit,TEAM,CARS,SEARCH} from './law.js';import {ARMS_GLB} from './armsCatalog.js';import {gripHand,reachTo,bonesOf} from './contact.js';import {armsSound,policeSound} from './horns.js';import {Heli} from './heli.js';
const V=(x=0,y=0,z=0)=>new THREE.Vector3(x,y,z),wp=o=>o.getWorldPosition(V()),PI=Math.PI;
const STAR='M12 1.8 15 8.6 22.4 9.3 16.8 14.2 18.5 21.4 12 17.6 5.5 21.4 7.2 14.2 1.6 9.3 9 8.6Z';
const ICON={face:'M12 3a5 5 0 0 1 5 5v2a5 5 0 0 1-10 0V8a5 5 0 0 1 5-5ZM4 21c0-4 3.6-6 8-6s8 2 8 6Z',clothes:'M8 3 3 6l2 5 2-1v11h10V10l2 1 2-5-5-3a4 4 0 0 1-8 0Z',car:'M4 12l2-5h12l2 5v6h-3v-2H7v2H4Zm3.4-1h9.2l-1-2.4H8.4ZM7 15a1 1 0 1 0 0-2 1 1 0 0 0 0 2Zm10 0a1 1 0 1 0 0-2 1 1 0 0 0 0 2Z',gun:'M3 7h17v4h-7l-1 3H9l-1 6H4l1.4-8H3Z'};
const LINES={hi:['Evening. Keep it moving.','Everything all right here?'],city:'Quiet today. I like quiet.',tip:'Lock your car. You would be surprised.'},NAMES=['Marcus','Owen','Andre','Jamal','Hank','Luis','Gus','Ravi'];
const CSS=`#law{position:fixed;left:50%;top:calc(10px + env(safe-area-inset-top));transform:translateX(-50%);z-index:31;display:none;flex-direction:column;align-items:center;gap:3px;border:0;background:none;color:#fff;font:700 12px system-ui,-apple-system,sans-serif;text-shadow:0 1px 4px rgba(0,0,0,.8);cursor:pointer;padding:6px 14px}
#law .r{display:flex;gap:3px}#law svg{width:22px;height:22px;filter:drop-shadow(0 1px 3px rgba(0,0,0,.7))}#law .r path{fill:rgba(10,12,18,.55);stroke:rgba(255,255,255,.4);stroke-width:1.2}#law .r .on path{fill:#fff;stroke:none}
#law.search .r .on path{animation:lawb 1s infinite}#law.chase .r .on path{animation:lawc .7s infinite}@keyframes lawb{50%{fill:rgba(255,255,255,.28)}}@keyframes lawc{0%,100%{fill:#ff5a5a}50%{fill:#6fa0ff}}
#law .k{display:flex;gap:6px;align-items:center}#law .k svg{width:15px;height:15px}#law .k path{fill:#f2c94c}#law i{display:block;height:3px;width:96px;border-radius:2px;background:rgba(255,255,255,.25)}#law i b{display:block;height:100%;border-radius:2px;background:#fff}`;
export class Patrol{
  // h: {scene, cars, crowd, bodies(), nav, ground, me() -> law.js me + moving, P, people(), arms, kit(id), hurtMe(dmg), blocks(), arrested(r), status, ask(), sound listener}
  constructor(h){Object.assign(this,{h,units:[],cops:[],uid:900,think:0,send:0,g:new THREE.Group(),guns:new Map(),kits:{},sir:0,busy:false,handsUp:false,gunT:0,foes:[]});this.g.name='patrol';this.g.userData.areaShared=true;h.scene.add(this.g);
    this.law=new Law({see:(a,b,c,d)=>this.sees(a,b,c,d)});const glow=beacon();this.lamps=[...Array(6)].map(()=>['#ff2a20','#2a62ff'].map(c=>{const s=new THREE.Sprite(new THREE.SpriteMaterial({map:glow,color:c,transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,toneMapped:false}));s.visible=false;this.g.add(s);return s;}));
    this.wash=['#ff2a20','#2a62ff'].map(c=>{const l=new THREE.PointLight(c,0,26,1.6);l.visible=false;return l;});this.phones=[...Array(4)].map(()=>{const s=new THREE.Sprite(new THREE.SpriteMaterial({map:phoneMap(),transparent:true,depthTest:false}));s.scale.setScalar(.46);s.visible=false;this.g.add(s);return s;});
    this.heli=new Heli({scene:h.scene,load:h.model,blocks:h.blocks,ground:h.ground,night:h.night,camera:h.camera,hurtMe:k=>h.hurtMe(k,{police:true}),say:t=>h.status(t,2600),closed:()=>h.P.mode!=='city'});
    const st=document.createElement('style');st.textContent=CSS;document.head.appendChild(st);const e=this.el=document.createElement('button');e.id='law';e.addEventListener('pointerdown',q=>{q.stopPropagation();});e.addEventListener('click',()=>h.ask());document.body.appendChild(e);}
  // nothing solid between two spots on the ground
  sees(ax,az,bx,bz){const dx=bx-ax,dz=bz-az;for(const [x0,x1,z0,z1,top] of this.h.blocks()){if(top<1.6)continue;let a=.001,b=.999;for(const [p,v,lo,hi] of [[ax,dx,x0,x1],[az,dz,z0,z1]]){if(Math.abs(v)<1e-6){if(p<lo||p>hi)b=-1;continue;}let s=(lo-p)/v,q=(hi-p)/v;if(s>q){const w=s;s=q;q=w;}a=Math.max(a,s);b=Math.min(b,q);}if(b>a)return false;}return true;}
  // a crime he did, from main.js
  crime(kind,o={}){const me=this.h.me();return this.law.crime(kind,{x:me.x,z:me.z,me,people:this.h.people().map(p=>(p.nerve===undefined&&(p.nerve=.15+((p.i*37)%80)/100),p)),...o});}
  callerOf(p){return this.law.calls.find(c=>c.who===p)||null;}
  // ---- each frame
  update(dt){const h=this.h,L=this.law,me=h.me();this.think-=dt;const eyes=this.cops.filter(o=>!o.p.hidden);
    // a gun held in the open makes people look; the longer the more
    if(me.gun&&me.out&&(this.gunT+=dt)>2.5){this.gunT=0;this.crime('gunout');}
    if(this.think<=0){const T=.2;this.think=T;L.step(T,{...me,handsUp:this.handsUp},eyes.map(o=>({x:o.p.x,z:o.p.z,yaw:o.p.yaw,down:this.out(o.p),o})).concat(this.units.filter(u=>u.c&&u.men===undefined).map(u=>({x:u.c.x,z:u.c.z,yaw:u.c.yaw}))).concat(this.heli.eye()&&this.heli.sees(me)?[this.heli.eye()]:[]));this.orders(T,me);}
    for(const e of L.events.splice(0))this.event(e);
    if(L.mode!=='chase'&&this.handsUp&&!L.stars)this.handsUp=false;
    for(const o of this.cops)this.act(o,dt,me);for(const o of this.foes)this.act(o,dt,me);this.heli.update(dt,L,me);this.show(dt,me);this.hud();}
  out(p){return !!(p.downT>0||p.ko||p.gone>0);}
  event(e){const h=this.h,w=e.who;if(e.kind==='witness')h.runs(w);else if(e.kind==='calling'){w.path=null;w.talking=e.s+1;w.calling=true;}else if(e.kind==='called'||e.kind==='hungup'){w.calling=false;w.talking=0;if(e.kind==='called')h.runs(w);}
    else if(e.kind==='stars'){policeSound.radio();h.heat(e.n);}else if(e.kind==='gone'){h.status('The police have lost you. That block stays hot for a while.',3600);if(e.n>=3&&this.law.known.face&&h.news)h.news(e.n);}else if(e.kind==='learned')h.status('They got a better look at you.',2200);}
  // who is needed, and what every officer should be doing
  orders(T,me){const h=this.h,L=this.law,n=L.stars,C=h.cars,alive=this.cops.filter(o=>!this.out(o.p));
    this.units=this.units.filter(u=>{const on=C.sim.cars.includes(u.c);if(on&&n){u.c.goal=u.men?u.c.goal:{...(u.c.goal||{}),x:L.last.x,z:L.last.z};}return on||u.men&&u.men.some(o=>this.cops.includes(o));});
    this.send-=T;if(n&&L.last&&this.send<=0){const want=Math.min(CARS[n],h.few?2:6);if(this.units.length<want&&alive.length<TEAM[n]){const c=C.callIn(L.last.x,L.last.z,{min:L.mode==='chase'?55:75});if(c){this.units.push({c,t:0});this.send=4.5-.5*n;}else this.send=1.5;}}
    for(const u of this.units){if(!u.c||u.men||!n)continue;u.t+=T;const d=Math.hypot(u.c.x-L.last.x,u.c.z-L.last.z);
      if((u.c.v<1.2&&(u.c.there||d<60&&(u.stuck=(u.stuck||0)+T)>3.5))&&this.cops.length<(h.few?4:12)){u.men=[];u.c.goal={x:u.c.x,z:u.c.z};for(const s of [1,-1])u.men.push(this.getOut(u,s));}else if(u.c.v>=1.2)u.stuck=0;}
    // over: back to the car and away
    if(!n)for(const u of this.units){if(!u.c)continue;u.c.siren=false;if(!u.men||!u.men.some(o=>this.cops.includes(o)&&!this.out(o.p))){u.c.goal=null;u.c.siren=false;u.c.there=false;u.c.f=.95;u.done=true;}}
    this.units=this.units.filter(u=>!u.done);
    alive.forEach((o,i)=>{const p=o.p;o.x=p.x;o.z=p.z;if(p.boards)return;
      if(!n){o.act='back';const c=o.u.c,near=c&&Math.hypot(c.x-p.x,c.z-p.z)<2.6,far=Math.hypot(p.x-me.x,p.z-me.z)>75;if(near&&!far&&h.boards&&c.v<.5&&h.boards(p,c,o.side,true,()=>this.gone(o)))return;if(near||far||!h.cars.sim.cars.includes(c)&&far)return this.gone(o);if(c&&h.cars.sim.cars.includes(c))this.walk(o,c.x,c.z,1.9,T);else if(!p.path)this.walk(o,p.x+30,p.z+10,1.4,T);return;}
      const clear=this.sees(p.x,p.z,me.x,me.z),q=officer(o,L,{...me,handsUp:this.handsUp},i,T,clear);o.act=q.act;
      if(q.go)this.walk(o,q.go[0],q.go[1],q.act==='look'?1.7:3.9,T);else p.path=null;if(q.face&&!p.path)p.yaw=Math.atan2(q.face[0]-p.x,q.face[1]-p.z);
      if(q.act==='shout'&&(o.said=(o.said||0)-T)<=0){o.said=5;h.say(p,this.handsUp?'Stay right there!':['Police! Hands where I can see them!','Stop right there!','Do not move!'][Math.floor(Math.random()*3)]);policeSound.shout();}
      if(q.act==='cuff'&&!this.busy){this.busy=true;const r=L.arrest(this.handsUp);this.handsUp=false;h.arrested(r,()=>{this.clear();this.busy=false;});}
      if(q.act==='fire')this.shoot(o,me);});}
  walk(o,x,z,speed,T){const p=o.p;p.speed=speed;o.way=(o.way||0)-T;if(o.way>0&&p.path&&p.path.length)return;o.way=.8;const n=this.h.nav.at(x,z)?[x,z]:this.h.nav.nearest(x,z,12);if(!n)return;const w=this.h.nav.path(p.x,p.z,n[0],n[1]);if(w&&w.length)p.path=w;}
  getOut(u,side){const h=this.h,c=u.c,r=1.7,x=c.x+Math.cos(c.yaw)*r*side,z=c.z-Math.sin(c.yaw)*r*side,n=h.nav.at(x,z)?[x,z]:h.nav.nearest(x,z,8)||[x,z],i=this.uid++;
    const p={i,x:n[0],z:n[1],sx:n[0],sz:n[1],yaw:c.yaw,speed:3.9,path:null,wait:1e9,stay:true,kind:{job:'police officer',stay:true,lines:LINES},name:NAMES[i%NAMES.length],phase:0,talking:0,police:true,hp:100,shirt:'#1a2233',skin:'#b57a52',far:h.crowd.far&&h.crowd.far.copBody};
    h.crowd.list.unshift(p);const tac=this.law.stars>=4;if(tac){p.tac=true;p.hp=170;p.kind.job='tactical officer';p.shirt='#14171b';}const o={p,u,tac,side,aimT:1.4+side*.4,act:'run'};this.cops.push(o);if(h.boards)h.boards(p,c,side,false);policeSound.door();return o;}
  gone(o){this.cops=this.cops.filter(q=>q!==o);const L=this.h.crowd.list,i=L.indexOf(o.p);if(i>=0)L.splice(i,1);const b=this.h.bodies();if(b)b.drop(o.p);this.bare(o);const g=this.guns.get(o);if(g){this.g.remove(g);this.guns.delete(o);}}
  clear(){for(const o of [...this.cops])this.gone(o);for(const u of this.units)if(u.c){u.c.goal=null;u.c.siren=false;u.c.there=false;}this.units.length=0;}
  // someone who isn't police pulls a gun on him (stickup.js); disarm = put away or dropped
  arm(p){const o={p,foe:true,act:'aim',flash:0};this.foes.push(o);return o;}
  disarm(o){this.foes=this.foes.filter(q=>q!==o);const g=this.guns.get(o);if(g){this.g.remove(g);this.guns.delete(o);}}
  shoot(o,me){const h=this.h,p=o.p,d=Math.hypot(me.x-p.x,me.z-p.z);o.flash=.05;armsSound.shot(o.tac?'rifle':'hand',Math.min(1,12/(6+d)));const k=copHit(o.tac?d*.75:d,{moving:me.moving,car:!!me.car},o.foe?1:this.law.stars);if(k)h.hurtMe(o.tac?k+2:k,p);}
  // ---- what they carry and how they stand: near ones get the gun in their hands, the cap, the vest and the belt
  dress(o,fig){const B=bonesOf(fig);if(!B||B.simple||o.on===fig)return;this.bare(o);o.on=fig;o.kit=[];for(const [id,bone,up,fwd] of o.tac?[['c_helm','Head',.118,.006],['c_plate','spine_03',-.045,.012],['c_belt','pelvis',.035,.004]]:[['c_cap','Head',.105,.012],['c_vest','spine_03',-.045,.012],['c_belt','pelvis',.035,.004]]){const k=this.h.kit(id);if(!k){o.on=null;continue;}const m=k.clone(),b=B[bone]||fig.getObjectByName(bone);if(!b)continue;
      // set upright on the body as it stands, then it goes with that bone
      fig.updateMatrixWorld(true);const y=fig.rotation.y,w=wp(b).add(V(Math.sin(y)*fwd,up,Math.cos(y)*fwd));m.position.copy(w);m.rotation.set(0,y,0);this.g.add(m);m.updateMatrixWorld(true);b.attach(m);o.kit.push(m);}}
  bare(o){for(const m of o.kit||[])if(m.parent)m.parent.remove(m);o.kit=null;o.on=null;}
  act(o,dt,me){const p=o.p,b=this.h.bodies(),fig=b&&b.figOf(p);if(o.flash>0)o.flash-=dt;let g=this.guns.get(o);if(this.out(p)){if(g)g.visible=false;return;}
    if(!fig){if(g)g.visible=false;if(o.on)this.bare(o);return;}if(!o.foe)this.dress(o,fig);const armed=o.foe||(o.act==='aim'||o.act==='fire'||o.act==='cover'||o.act==='shout')&&(this.law.force({...me,handsUp:this.handsUp})==='shoot'||this.law.known.gun);
    if(!armed){if(g)g.visible=false;return;}if(!g){const k=this.h.kit(o.tac?'g_ranger':'g_vesper');if(!k)return;g=k.clone();this.g.add(g);this.guns.set(o,g);}
    const B=bonesOf(fig),y=p.yaw,S=wp(B.upperarm_r),T=V(me.x,this.h.ground(me.x,me.z)+1.25,me.z),lf=V(Math.cos(y),0,-Math.sin(y)),d=T.sub(S).normalize(),at=S.clone().addScaledVector(d,o.tac?.26:.47).addScaledVector(lf,.16).add(V(0,.03,0)),up=V(0,1,0),X=V().crossVectors(up,d).normalize(),Y=V().crossVectors(d,X);
    g.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(X,Y,d));g.position.copy(at);g.visible=true;const grip=Y.clone().addScaledVector(d,.32).normalize(),s=gripHand(fig,at.clone().addScaledVector(Y,-.018).addScaledVector(d,-.012),grip,X,'r');if(s)g.position.add(s);const F=o.tac&&ARMS_GLB.g_ranger.at.off;if(F)gripHand(fig,V(...F).applyQuaternion(g.quaternion).add(g.position),d.clone(),X,'l');else gripHand(fig,at.clone().addScaledVector(d,.018).addScaledVector(X,.022).addScaledVector(Y,-.03),grip,X,'l');
    if(o.flash>0&&this.h.arms){const m=V(...ARMS_GLB[o.tac?'g_ranger':'g_vesper'].at.muzzle).applyQuaternion(g.quaternion).add(g.position);this.h.arms.flashAt(m,g.quaternion);}}
  // the blue lights, the callers' phones, his hands up
  show(dt,me){const t=performance.now()/1000,cam=this.h.camera.position;let i=0,near=null,nd=1e9;for(const u of this.units){const c=u.c;if(!c||!(c.siren||u.men)||i>=this.lamps.length)continue;const L=this.lamps[i++],sz=this.h.cars.size(c),y=this.h.ground(c.x,c.z)+(this.h.tall(c)||1.6),d=Math.hypot(c.x-cam.x,c.z-cam.z);if(d<nd){nd=d;near=c;}
        L.forEach((s,k)=>{const on=Math.floor(t*7+i*1.3)%2===k,w=k?-.42:.42;s.visible=on;s.position.set(c.x+Math.cos(c.yaw)*w,y,c.z-Math.sin(c.yaw)*w);s.scale.setScalar(on?1.25+.5*Math.sin(t*40):.01);});}
    for(;i<this.lamps.length;i++)for(const s of this.lamps[i])s.visible=false;
    if(near&&!this.units.every(u=>u.men)){this.sir-=dt;if(this.sir<=0){this.sir=1.15;policeSound.siren(nd);}}
    i=0;for(const c of this.law.calls){if(c.st!=='call')continue;const s=this.phones[i++];if(!s)break;const w=c.who;s.visible=true;s.position.set(w.x,this.h.ground(w.x,w.z)+2.15+.04*Math.sin(t*6),w.z);const f=this.h.bodies()&&this.h.bodies().figOf(w);if(f){const B=bonesOf(f);if(B&&!B.simple){const y=w.yaw||0;reachTo(f,wp(B.Head).add(V(-Math.cos(y)*.11,.06,Math.sin(y)*.11)),1,'r');}}}for(;i<this.phones.length;i++)this.phones[i].visible=false;
    if(this.handsUp){const f=this.h.player(),B=f&&bonesOf(f);if(B&&!B.simple){const y=f.rotation.y;for(const [s,k] of [['r',-1],['l',1]])reachTo(f,wp(B['upperarm_'+s]).add(V(Math.cos(y)*k*.16+Math.sin(y)*.08,.52,-Math.sin(y)*k*.16+Math.cos(y)*.08)),1,s);}}}
  hud(){const L=this.law,n=L.stars,k=n?[n,L.mode,Object.keys(L.known).join(),Math.round(L.left*24),this.handsUp].join('|'):'';if(k===this.hk)return;this.hk=k;const e=this.el;e.style.display=n?'flex':'none';if(!n)return;{const w=innerWidth/2;let y=4;for(const q of document.querySelectorAll('#top>*,#dock')){const r=q.getBoundingClientRect();if(r.width&&r.top<120&&r.left<w+75&&r.right>w-75)y=Math.max(y,r.bottom);}e.style.top=y+4+'px';}e.className=L.mode;
    e.innerHTML=`<span class="r">${[1,2,3,4,5,6].map(i=>`<svg viewBox="0 0 24 24" class="${i<=n?'on':''}"><path d="${STAR}"/></svg>`).join('')}</span><span class="k">${Object.keys(ICON).filter(q=>L.known[q]).map(q=>`<svg viewBox="0 0 24 24"><path d="${ICON[q]}"/></svg>`).join('')}<span>${this.handsUp?'Hands up':L.mode==='chase'?'They see you':'Looking for you'}</span></span>${L.mode==='search'?`<i><b style="width:${Math.round(L.left*100)}%"></b></i>`:''}`;}
}
function beacon(){const c=document.createElement('canvas');c.width=c.height=64;const x=c.getContext('2d'),g=x.createRadialGradient(32,32,0,32,32,32);g.addColorStop(0,'rgba(255,255,255,1)');g.addColorStop(.12,'rgba(255,255,255,.8)');g.addColorStop(.35,'rgba(255,255,255,.22)');g.addColorStop(1,'rgba(255,255,255,0)');x.fillStyle=g;x.fillRect(0,0,64,64);return new THREE.CanvasTexture(c);}
function phoneMap(){const c=document.createElement('canvas');c.width=c.height=96;const x=c.getContext('2d');x.fillStyle='rgba(200,38,30,.94)';x.beginPath();x.arc(48,48,42,0,7);x.fill();x.lineWidth=4;x.strokeStyle='#fff';x.stroke();x.translate(48,48);x.rotate(-.6);x.fillStyle='#fff';x.beginPath();x.roundRect(-25,-9,50,11,5);x.fill();x.beginPath();x.roundRect(-26,-7,15,19,5);x.fill();x.beginPath();x.roundRect(11,-7,15,19,5);x.fill();const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;return t;}
