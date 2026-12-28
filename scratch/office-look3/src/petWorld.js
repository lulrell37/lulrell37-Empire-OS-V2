// The pets you can see (rules: pets.js). At home they wander, sleep in their bed, eat, come and say hello, do what they have learned; on a walk they go beside
// him on a lead through the city. One skeleton mover for all four-legged animals (dinoBody.js); breeds are models of their own (assets/models/creatures dog_*, cat_*).
import {HIM} from './centre.js';import * as THREE from 'three';
import {instance} from './estateProps.js';
import {CREATURE_GLB} from './creatureCatalog.js';
import {DinoBody} from './dinoBody.js';
import {BREEDS,TRICKS} from './pets.js';
import {petSound} from './petSound.js';
const TAU=Math.PI*2,turn=(a,b)=>((b-a+Math.PI)%TAU+TAU)%TAU-Math.PI,R=(a,b)=>a+Math.random()*(b-a);
// a breed with no model of its own yet borrows the nearest one
const NEAR={cane:['dog_cane','dog_boxer'],black:['cat_tux','cat_tabby'],tux:['cat_black','cat_tabby']};
export const modelFor=b=>{const K=BREEDS[b];if(!K)return null;return [`${K.kind}_${b}`,...(NEAR[b]||[]),K.kind==='cat'?'cat_tabby':'dog_lab'].find(k=>CREATURE_GLB[k])||null;};
export const petScale=(b,S,years=4)=>{const K=BREEDS[b],grown=Math.min(1,.42+years*.58);return K.size/S.hip*grown;};
export class PetBody{
  // W: the PetWorld; d: the pet's own row (pets.js)
  constructor(W,d){this.W=W;this.d=d;this.id=d.id;this.x=this.z=0;this.y=0;this.yaw=R(0,TAU);this.floor=0;this.mode='free';this.wait=R(1,4);this.v=0;this.happy=0;this.f={kind:d.kind,x:0,z:0,yaw:0,vx:0,vz:0,hp:1,R:.3,scale:1,hold:{sit:0,down:0,paw:0},wag:0,spin:0};this.pose={sit:0,down:0,paw:0};this.placed=null;}
  get kind(){return this.d.kind;}get breed(){return BREEDS[this.d.breed]||BREEDS.lab;}get dog(){return this.d.kind==='dog';}
  load(){if(this.p||this.no)return;const k=modelFor(this.d.breed),M=k&&CREATURE_GLB[k];if(!M){this.no=true;return;}
    this.p=Promise.all([this.W.h.loadGLB(M.url),this.W.h.loadGLB(M.lod)]).then(([a,b])=>{this.body=new DinoBody(this.kind,a,b,M.S,(x,z)=>this.W.ground(this,x,z),this.W.h.scene);const g=this.body.fig;g.name='pet-'+this.id;g.userData.area=undefined;g.userData.areaShared=true;this.S=M.S;this.tint();this.flat();}).catch(e=>{console.warn('pet',k,e&&e.message);this.p=null;this.no=true;});}
  // the same breed in another coat: the photo of the coat stays, its colour moves
  tint(){const i=this.breed.coats.indexOf(this.d.coat);if(i<=0)return;const a=new THREE.Color(this.breed.coats[0]),b=new THREE.Color(this.d.coat);for(const m of [...this.body.near,...this.body.far]){m.material=[].concat(m.material).map(q=>{if(/eye|claw|whisk/.test(q.name||''))return q;const c=q.clone();c.onBeforeCompile=q.onBeforeCompile;c.color.setRGB(Math.min(3,b.r/Math.max(.03,a.r)),Math.min(3,b.g/Math.max(.03,a.g)),Math.min(3,b.b/Math.max(.03,a.b)));return c;});if(m.material.length===1)m.material=m.material[0];}}
  // what it sits or lies on presses it flat: no skin goes under the floor
  flat(){for(const m of [...this.body.near,...this.body.far])for(const q of [].concat(m.material)){if(q.userData.flat)continue;q.userData.flat=true;const was=q.onBeforeCompile,key=q.customProgramCacheKey;q.onBeforeCompile=function(s,r){if(was)was.call(this,s,r);s.vertexShader=s.vertexShader.replace('#include <skinning_vertex>','#include <skinning_vertex>\ntransformed.y=max(transformed.y,.003);');};q.customProgramCacheKey=function(){return (key?key.call(this):'')+'flat';};q.needsUpdate=true;}}
  // where it is drawn: its own home when he is in it, or beside him when it came along
  get out(){return this.W.walking===this.id;}
  get here(){const P=this.W.h.P;return this.out?(P.mode==='city'||P.mode==='home'):P.mode==='home'&&P.home===this.d.home;}
  home(){return this.W.h.homes[this.W.h.P.home];}
  nav(){const P=this.W.h.P;if(P.mode==='city')return this.W.h.cityNav;const H=this.home();return H&&H.floors[this.floor]&&H.floors[this.floor].nav;}
  put(x,z,r=6){const N=this.nav();if(!N)return false;const q=N.nearest(x,z,r)||[x,z];this.x=q[0];this.z=q[1];this.path=null;this.then=null;return true;}
  go(x,z,then,fast){const N=this.nav(),q=N&&N.nearest(x,z,8),a=N&&N.nearest(this.x,this.z,8);this.path=a&&q&&N.path(a[0],a[1],q[0],q[1]);this.fast=!!fast;this.then=then||null;if(!this.path||!this.path.length){this.path=null;const f=this.then;this.then=null;if(f)f();}}
  toHim(near=1.1,then,fast){const P=this.W.h.P,d=Math.hypot(P.x-this.x,P.z-this.z)||1;this.go(P.x+(this.x-P.x)/d*near,P.z+(this.z-P.z)/d*near,then,fast);}
  hold(k,s){this.pose={sit:0,down:0,paw:0};if(k)this.pose[k]=1;if(k==='paw')this.pose.sit=1;this.wait=s;}
  pickable(){if(!this.seen)return null;const s=this.breed.size;return{k:'pet',p:this,x:this.x,z:this.z,y:this.y,r:.22+s*.45,h:s*1.35};}
  get menu(){const P=this.W.pets,m=P.mood(this.id),d=this.dog,L=[{key:'pet',label:'🤲 Stroke '+(d?'and scratch':'')},{key:'feed',label:'🥣 Feed'},{key:'play',label:d?'🎾 Throw the ball':'🪶 Play with the feather'}];
    if(d)L.push({key:this.out?'walkhome':'walk',label:this.out?'🏠 Take off the lead':'🦮 Go for a walk'});else L.push({key:'litter',label:'🧹 Clean the litter tray'});
    const T=P.tricks(this.id);L.push({key:'tricks',label:'🎓 Tricks',items:T.map(t=>({key:'do:'+t.k,label:t.label,hint:t.part>=1?'knows it':t.open?`${Math.round(t.part*100)}%`:'later',dim:!t.open}))});
    L.push({key:'more',label:'⋯ More',items:[{key:'come',label:'👣 Come with me'},{key:'bed',label:'🧺 Go to bed'},{key:'wash',label:'🛁 Give a bath'},{key:'vet',label:'🩺 The vet · $90'}]});if(m&&m.ask)L[0].hint=m.word;return L;}
  tell(k){const h=this.W.h,P=h.P,A=this.W.pets,S=(t,ms=2800)=>h.status(t,ms),N=this.d.name,face=()=>{P.yaw=Math.atan2(this.x-P.x,this.z-P.z);};
    if(k==='bed'){this.mode='bed';this.pose={sit:0,down:0,paw:0};const b=this.W.bed(this);this.go(b.x,b.z,()=>{this.x=b.x;this.z=b.z;this.yaw=b.yaw;this.mode='sleep';this.wait=R(50,120);},false);return S(`${N} trots off to bed.`,1900);}
    if(k==='come'){this.mode='follow';this.hold(null,90);this.happy=4;return S(`${N} is right behind you.`,1900);}
    if(k==='walk'){this.W.walking=this.id;this.W.steps=0;this.mode='follow';this.hold(null,1e9);this.happy=8;petSound('yip',0,this.breed.size);return S(`🦮 ${N} saw the lead. Head outside: anywhere will do.`,3400);}
    if(k==='walkhome'){this.W.endWalk();return;}
    if(k==='pet'){face();const r=A.do(this.id,'pet');this.path=null;this.mode='with';this.hold(this.dog?'sit':null,4.5);this.happy=7;h.act('sitground',3.2);petSound(this.dog?'pant':'purr',0,this.breed.size);return S(r.text);}
    if(k==='feed'){const r=A.do(this.id,'feed');if(!r.ok)return S(r.text);const b=this.W.bowl(this);b.full=1;this.mode='eat';this.pose={sit:0,down:0,paw:0};this.eatT=0;this.go(b.x,b.z,()=>{this.yaw=b.yaw;this.eatT=9;},true);h.act('use',1.4);return S(r.text);}
    if(k==='play'){const r=A.do(this.id,'play');if(!r.ok)return S(r.text);S(r.text,1800);return this.fetch();}
    if(k.startsWith('do:')){const t=k.slice(3),knows=(this.d.tricks[t]||0)>=1;face();this.path=null;this.yaw=Math.atan2(P.x-this.x,P.z-this.z);h.act('offer',1.1);
      if(knows){if(!A.obeys(this.id,t)){this.mode='with';this.hold(null,2);return S(`${N} looks at you and thinks about it.`);}this.trick(t);h.fill({fun:6},'happy');return S(`${TRICKS[t].label}. Good ${this.dog?(this.d.sex==='f'?'girl':'boy'):'cat'}.`);}
      const r=A.teach(this.id,t);if(r.ok){if(r.done||Math.random()<(this.d.tricks[t]||0)+.2)this.trick(t);else{this.mode='with';this.hold(null,2.2);}if(r.done)h.fill({fun:20},'happy');}return S(r.text);}
    if(k==='wash'||k==='vet'||k==='litter'){const r=A.do(this.id,k);if(r.ok&&k==='wash'){h.act('scrub',3);this.mode='with';this.hold(this.dog?'sit':null,3.4);}return S(r.text);}}
  trick(t){const W=this.W;this.mode='with';if(t==='sit'||t==='stay')this.hold('sit',t==='stay'?14:5);else if(t==='down')this.hold('down',7);else if(t==='shake')this.hold('paw',4);else if(t==='roll'){this.hold('down',3.2);this.roll=1.9;}else if(t==='speak'){this.hold('sit',2.4);petSound(this.dog?'bark':'meow',0,this.breed.size);this.jaw=.5;}else if(t==='heel'){this.mode='follow';this.hold(null,120);}else if(t==='fetch')this.fetch();this.happy=Math.max(this.happy,3);}
  fetch(){const P=this.W.h.P,N=this.nav();if(!N)return;let q=null;const far=P.mode==='city'?13:6;for(let i=0;i<26&&!q;i++){const a=P.yaw+(i%2?1:-1)*i*.13,r=far-i*.2,x=P.x+Math.sin(a)*r,z=P.z+Math.cos(a)*r;if(N.at(x,z))q=[x,z];}if(!q)return this.W.h.status('No room to throw it here.',2000);
    this.W.h.act('offer',1);const B=this.W.toy();B.fly={t:0,a:[P.x,P.z],b:q,far};B.by=this;B.mouth=false;this.mode='fetch';this.pose={sit:0,down:0,paw:0};this.happy=9;this.path=null;
    this.go(q[0],q[1],()=>{B.fly=null;B.mouth=true;this.toHim(.8,()=>{B.mouth=false;B.rest=[this.x+Math.sin(this.yaw)*.3,this.z+Math.cos(this.yaw)*.3];B.left=9;this.mode='with';this.hold(this.dog?'sit':null,6);this.W.h.status(`${this.d.name} drops it at your feet.`,2300);},true);},true);}
  // ---- a step
  // he drove off with it in the back seat: it is in the car, not on the road
  get riding(){const a=this.W.h.P.act;return !!(a&&(a.drive||a.hide));}
  tick(dt){if(!this.here||this.out&&this.riding){this.hide();return;}this.load();const W=this.W,h=W.h,P=h.P,H=P.mode==='home'?this.home():null,at=P.mode+(H?P.home:h.area());
    if(this.placed!==at){this.placed=at;this.floor=H?H.floor||0:0;const near=this.out;if(near)this.put(P.x-Math.sin(P.yaw)*1.2,P.z-Math.cos(P.yaw)*1.2,8);else{const b=W.bed(this);this.floor=b.floor||0;this.put(b.x+R(-2,2),b.z+R(-2,2),8);}}
    if(H){const F=H.floor||0;if(F!==this.floor&&!P.climb){this.away=(this.away||0)+dt;if(this.away>(this.mode==='follow'?1.2:10)&&this.mode!=='sleep'){this.away=0;this.floor=F;this.put(P.x,P.z,10);}}else this.away=0;}
    const his=!H||(H.floor||0)===this.floor,d=his?Math.hypot(P.x-this.x,P.z-this.z):99,m=W.pets.mood(this.id),low=m&&m.ask;this.wait-=dt;this.happy=Math.max(0,this.happy-dt);if(this.jaw)this.jaw=Math.max(0,this.jaw-dt);
    if(this.mode==='sleep'){this.pose={sit:0,down:1,paw:0};if(this.wait<=0||(d<1.8&&this.wait<30&&this.d.love>40)){this.mode='free';this.hold(null,1);}}
    else if(this.mode==='with'){if(this.wait<=0){this.mode=this.out?'follow':'free';this.hold(null,this.out?1e9:2.5);}}
    else if(this.mode==='eat'){if(!this.path&&(this.eatT-=dt)<=0){this.mode='free';this.wait=3;const b=W.bowl(this);b.full=0;}}
    else if(this.mode==='follow'){if(this.wait<=0&&!this.out){this.mode='free';this.wait=2;}else{const side=this.out?.62:0,tx=P.x-Math.sin(P.yaw)*(this.out?.25:1.3)-Math.cos(P.yaw)*side,tz=P.z-Math.cos(P.yaw)*(this.out?.25:1.3)+Math.sin(P.yaw)*side,q=Math.hypot(tx-this.x,tz-this.z);if(q>25)this.put(tx,tz,6);
        // close behind him it needs no path: straight to its place at his side
        if(q>.35&&(this.sniff||0)<=0){if(q<4&&(!this.nav()||this.nav().at(tx,tz)))this.path=[[tx,tz]];else if(!this.path||(this.replan=(this.replan||0)-dt)<=0){this.replan=.8;this.go(tx,tz,null,q>5);}this.fast=q>3||(P.speed||0)>3&&P.moving;this.pose={sit:0,down:0,paw:0};}
        else if(this.path&&q<.35)this.path=null;if(!P.moving&&q<.6){this.still=(this.still||0)+dt;if(this.still>4&&this.dog)this.pose={sit:1,down:0,paw:0};}else this.still=0;}}
    else if(this.mode==='free'&&!this.path&&this.wait<=0){const r=Math.random();this.wait=R(5,15);this.pose={sit:0,down:0,paw:0};
      if(his&&d<11&&d>1.6&&(low&&r<.7||r<(this.d.trait==='aloof'?.14:.38))){this.happy=5;this.toHim(1.1,()=>{if(low)h.status({food:`${this.d.name} looks at the bowl, then at you.`,water:`${this.d.name} wants water.`,toilet:this.dog?`${this.d.name} is at the door.`:`${this.d.name} does not like the state of that tray.`,play:`${this.d.name} wants to play.`,clean:`${this.d.name} smells.`,vet:`${this.d.name} is not right. The vet might help.`}[low],3000);petSound(this.dog?(low?'whine':'pant'):'meow',0,this.breed.size);this.mode='with';this.hold(this.dog?'sit':null,4);},this.dog);}
      else if(r<.62){this.mode='with';this.hold(Math.random()<.5?'down':'sit',R(6,18));}else if(r<.74)this.tellQuiet('bed');
      else{const N=this.nav();for(let k=0;N&&k<10;k++){const a=R(0,TAU),q=R(2,7),x=this.x+Math.cos(a)*q,z=this.z+Math.sin(a)*q;if(N.at(x,z)){this.go(x,z);break;}}}}
    // ---- moving
    const sz=this.breed.size,walk=this.dog?.55+sz*1.25:.75,run=this.dog?1.7+sz*5.2:3.4;let want=0;
    if(this.path&&this.path.length){const q=this.path[0],dx=q[0]-this.x,dz=q[1]-this.z,L=Math.hypot(dx,dz),last=this.path.length===1;want=this.fast?run:this.mode==='follow'?Math.max(walk,Math.min(run,(P.moving?P.speed||1.4:walk)*(.85+Math.min(.5,L*.35)))):walk;if(last)want=Math.min(want,.35+L*(this.fast?3.2:2.2));
      const df=turn(this.yaw,Math.atan2(dx,dz));this.yaw+=df*Math.min(1,dt*(this.fast?8:5.5));if(Math.abs(df)>1)want*=.3;if(L<(last?.1:.28)){this.path.shift();if(!this.path.length){this.path=null;const f=this.then;this.then=null;if(f)f();}}else{const s=Math.min(this.v*dt,L);this.x+=dx/L*s;this.z+=dz/L*s;}}
    else if(his&&d<3.2&&d>.3&&this.mode==='with')this.yaw+=turn(this.yaw,Math.atan2(P.x-this.x,P.z-this.z))*Math.min(1,dt*3.5);
    this.v+=Math.max(-9*dt,Math.min(6*dt,want-this.v));if(this.v<.01)this.v=0;if(this.out&&P.mode==='city'){W.steps+=this.v*dt;}
    this.draw(dt,d,his,H);}
  tellQuiet(k){const S=this.W.h.status;this.W.h.status=()=>{};try{this.tell(k);}finally{this.W.h.status=S;}}
  hide(){if(this.body)this.body.fig.visible=false;this.seen=false;this.placed=null;if(this.bedG)this.bedG.visible=false;if(this.bowlG)this.bowlG.visible=false;}
  draw(dt,d,his,H){const W=this.W,P=W.h.P;this.y=H?H.floors[this.floor].y:W.h.groundY(this.x,this.z);if(this.mode==='sleep'&&W.bed(this).own)this.y+=.07;const vis=!H||this.floor===(H.viewFloor??H.floor??0);this.seen=vis&&!!this.body;if(!this.body)return;const g=this.body.fig,f=this.f,sc=petScale(this.d.breed,this.S,this.d.years);g.visible=vis;if(!vis)return;
    f.x=this.x;f.z=this.z;f.yaw=this.yaw;f.vx=Math.sin(this.yaw)*this.v;f.vz=Math.cos(this.yaw)*this.v;f.scale=sc;f.hold=this.pose;f.st=this.mode==='eat'&&!this.path?'graze':'pet';f.wag=this.dog?(this.mode==='sleep'?0:this.happy>0?1:d<3&&his?.55:.12):.1;if(this.roll){this.roll=Math.max(0,this.roll-dt);f.spin=(1-this.roll/1.9)*TAU;if(!this.roll)f.spin=0;}
    g.position.set(this.x,this.y,this.z);g.rotation.set(0,this.yaw,0);g.scale.setScalar(sc);this.body.pose(f,dt,{});const cam=HIM;this.body.lod(cam.distanceTo(g.position));}
}
export class PetWorld{
  // h: {scene, camera, homes, P, area(), groundY, cityNav, status, busy(), act(k,s), fill, loadGLB, hand(): his hand in the world or null, sim}
  constructor(h){this.h=h;this.pets=h.sim.pets;this.L=new Map();this.walking=null;this.steps=0;this.spots={};}
  ground(b,x,z){const P=this.h.P;return P.mode==='home'?b.y:this.h.groundY(x,z);}
  // its bed and its bowl: against a wall of the floor he comes in on, a place of its own for each pet
  spot(b,what){const k=b.d.home+':'+b.id+':'+what;if(this.spots[k])return this.spots[k];const H=this.h.homes[b.d.home],N=H&&H.floors[0].nav;if(!N)return{x:b.x,z:b.z,yaw:0,floor:0};const s=H.spawn||{x:0,z:0},used=Object.entries(this.spots).filter(([q])=>q.startsWith(b.d.home+':')).map(([,v])=>v);let best=null,seed=[...k].reduce((a,c)=>(a*31+c.charCodeAt(0))%9973,7);const rnd=()=>(seed=(seed*7919+31)%9973)/9973;
    for(let i=0;i<260;i++){const a=rnd()*TAU,r=2.2+rnd()*8,x=s.x+Math.cos(a)*r,z=s.z+Math.sin(a)*r;if(!N.at(x,z)||used.some(u=>Math.hypot(u.x-x,u.z-z)<1.1))continue;let wall=null;for(let j=0;j<8&&!wall;j++){const w=j*TAU/8;if(!N.at(x+Math.sin(w)*.75,z+Math.cos(w)*.75)&&N.at(x-Math.sin(w)*.9,z-Math.cos(w)*.9)&&N.at(x+Math.cos(w)*.8,z-Math.sin(w)*.8)&&N.at(x-Math.cos(w)*.8,z+Math.sin(w)*.8))wall=w;}if(wall==null)continue;const score=r+(used.length&&what==='bowl'?0:0);if(!best||score<best.score)best={x:x+Math.sin(wall)*.18,z:z+Math.cos(wall)*.18,yaw:what==='bowl'?wall:wall+Math.PI,floor:0,score,own:true};}
    return this.spots[k]=best||{x:s.x+1,z:s.z+1,yaw:0,floor:0};}
  bed(b){return this.spot(b,'bed');}
  bowl(b){return this.spot(b,'bowl');}
  things(b){const P=this.h.P,on=P.mode==='home'&&P.home===b.d.home;if(!on){for(const g of [b.bedG,b.bowlG])if(g)g.visible=false;return;}const H=this.h.homes[P.home],see=(H.viewFloor??H.floor??0)===0;
    const put=(key,model,s,q,back)=>{if(!b[key]){const g=b[key]=new THREE.Group();g.name='pet-'+key;g.userData.areaShared=true;this.h.scene.add(g);instance(model).then(o=>{if(!o)return;o.scale.multiplyScalar(s);o.traverse(m=>{if(m.isMesh){m.castShadow=true;m.receiveShadow=true;}});g.add(o);});}const g=b[key];g.visible=see;g.position.set(q.x+Math.sin(q.yaw)*back,H.floors[0].y,q.z+Math.cos(q.yaw)*back);g.rotation.y=q.yaw;};
    const z=b.breed.size;put('bedG','stPupbed',.55+z*.95,this.bed(b),0);put('bowlG','stPupbowl',.75+z*.35,this.bowl(b),.25+z*.35);}
  toy(){if(!this.ball){const g=this.ball={m:new THREE.Mesh(new THREE.SphereGeometry(.034,24,18),new THREE.MeshStandardMaterial({color:0xcfdc3e,roughness:.95}))};g.m.castShadow=true;g.m.name='pet-ball';g.m.userData.areaShared=true;this.h.scene.add(g.m);}return this.ball;}
  lead(b){const h=this.h,on=b&&b.seen&&this.walking===b.id;if(!on){if(this.rope)this.rope.visible=false;return;}if(!this.rope){this.rope=new THREE.Mesh(new THREE.BufferGeometry(),new THREE.MeshStandardMaterial({color:0x7a1d1d,roughness:.7}));this.rope.name='pet-lead';this.rope.frustumCulled=false;this.rope.userData.areaShared=true;h.scene.add(this.rope);}
    const a=h.hand&&h.hand(),nk=b.body.B.neck1;if(!a||!nk){this.rope.visible=false;return;}const n=nk.getWorldPosition(this._n||(this._n=new THREE.Vector3()));n.y+=.05*b.breed.size;const L=1.5,d=a.distanceTo(n),sag=Math.max(.02,Math.sqrt(Math.max(0,L*L-d*d))*.42),mid=a.clone().lerp(n,.55);mid.y=Math.max(b.y+.06,mid.y-sag);const c=new THREE.QuadraticBezierCurve3(a.clone(),mid,n.clone());this.rope.geometry.dispose();this.rope.geometry=new THREE.TubeGeometry(c,14,.006,5);this.rope.visible=true;}
  endWalk(){const b=this.L.get(this.walking);const far=this.steps;this.walking=null;this.steps=0;if(!b)return;if(far>40){const r=this.pets.do(b.id,'walk');this.h.status(r.text,3200);}else this.h.status(`${b.d.name} hoped for longer than that.`,2600);b.mode='free';b.wait=3;b.pose={sit:0,down:0,paw:0};b.placed=null;}
  at(id){return this.L.get(id)||null;}
  pickables(){const o=[];for(const b of this.L.values()){const p=b.pickable();if(p)o.push(p);}return o;}
  tick(dt){const all=this.pets.s.all;for(const [id,b] of this.L)if(!all[id]||all[id]!==b.d){if(all[id]){b.d=all[id];continue;}b.hide();if(b.body)this.h.scene.remove(b.body.fig);for(const g of [b.bedG,b.bowlG])if(g)this.h.scene.remove(g);this.L.delete(id);if(this.walking===id)this.walking=null;}
    for(const id in all)if(!this.L.has(id))this.L.set(id,new PetBody(this,all[id]));for(const b of this.L.values()){this.things(b);b.tick(dt);}
    // home again with the lead on: the walk is over
    const w=this.L.get(this.walking);if(w&&this.h.P.mode==='home'&&this.h.P.home===w.d.home&&this.steps>40)this.endWalk();this.lead(this.L.get(this.walking));
    const B=this.ball;if(B){const b=B.by,m=B.m;if(B.fly&&b&&b.seen){const f=B.fly;f.t=Math.min(1,f.t+dt*(f.far>8?.8:1.15));const u=f.t;m.visible=true;m.position.set(f.a[0]+(f.b[0]-f.a[0])*u,b.y+.034+(1.2*(1-u)+f.far*.28*4*u*(1-u))*(u<1?1:0),f.a[1]+(f.b[1]-f.a[1])*u);}else if(B.mouth&&b&&b.body&&b.seen){const j=(b.body.B.jaw||b.body.B.head).getWorldPosition(m.position);j.x+=Math.sin(b.yaw)*.13*b.breed.size/.57;j.z+=Math.cos(b.yaw)*.13*b.breed.size/.57;j.y-=.05;m.visible=true;}else if(B.rest&&(B.left-=dt)>0&&b&&b.seen){m.visible=true;m.position.set(B.rest[0],b.y+.034,B.rest[1]);}else m.visible=false;}}
}
