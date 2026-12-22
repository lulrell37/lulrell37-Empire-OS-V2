// S.T.E.P.H.A.N.I.E.'s puppy (owner, 2026-12-22: "she has a puppy"). He lives on the ground floor of her house: naps in his basket, eats, trots about, comes to say
// hello, and can be petted, played with and called. Body: tools/interiors/steph.py st_pup* (body, head, leg, tail), moved here.
import * as THREE from 'three';
import {instance} from './estateProps.js';
export const PUP_MENU=[{key:'pet',label:'🐶 Pet him'},{key:'fetch',label:'🎾 Throw the ball'},{key:'come',label:'👣 Come on, boy'},{key:'bed',label:'🧺 Go lie down'}];
const HIP=.149,LEGS=[[-.05,-.095],[.05,-.095],[-.05,.1],[.05,.1]],D=Math.PI*2,turn=(a,b)=>((b-a+Math.PI)%D+D)%D-Math.PI;
export class Pup{
  // h: {home, P, id, busy(), status, fill, act(k,s)}
  constructor(h){this.h=h;const b=h.home.at('pupbed'),f=h.home.at('bowl');this.bed=b;this.bowl=f;this.x=b.x;this.z=b.z;this.yaw=b.yaw;this.mode='sleep';this.wait=14;this.v=0;this.t=0;this.low=1;this.happy=0;
    this.g=new THREE.Group();this.g.name='puppy';h.home.floors[0].group.add(this.g);this.in=new THREE.Group();this.g.add(this.in);
    this.head=new THREE.Group();this.head.position.set(0,.235,.135);this.tail=new THREE.Group();this.tail.position.set(0,.215,-.135);this.legs=LEGS.map(([x,z])=>{const l=new THREE.Group();l.position.set(x,HIP,-z);this.in.add(l);return l;});this.in.add(this.head,this.tail);
    this.ball=new THREE.Mesh(new THREE.SphereGeometry(.034,32,24),new THREE.MeshStandardMaterial({color:0xd6e04a,roughness:.95}));this.ball.castShadow=true;this.ball.visible=false;h.home.floors[0].group.add(this.ball);}
  load(){if(this.p)return;const put=(k,g)=>instance(k,{origin:'raw'}).then(o=>{if(o){g.add(o);o.traverse(m=>{if(m.isMesh)m.castShadow=true;});}});this.p=Promise.all([put('stPupbody',this.in),put('stPuphead',this.head),put('stPuptail',this.tail),...this.legs.map(l=>put('stPupleg',l))]);}
  get here(){return this.h.P.mode==='home'&&this.h.P.home===this.h.id;}
  get menu(){return PUP_MENU;}
  pickable(){return this.here&&this.h.home.viewFloor===0?{k:'pup',p:this,x:this.x,z:this.z,y:this.h.home.floors[0].y,r:.38,h:.55}:null;}
  go(x,z,then,fast){const N=this.h.home.floors[0].nav,a=N.nearest(this.x,this.z,8),q=N.nearest(x,z,8);this.path=a&&q&&N.path(a[0],a[1],q[0],q[1]);this.fast=!!fast;this.then=then||null;if(!this.path||!this.path.length){this.path=null;const f=this.then;this.then=null;if(f)f();}}
  tell(k){const P=this.h.P,S=this.h.status;if(k==='bed'){this.mode='tobed';S('He trots off to his basket.',2000);this.go(this.bed.x,this.bed.z,()=>{this.x=this.bed.x;this.z=this.bed.z;this.mode='sleep';this.wait=40;});return;}
    if(k==='come'){this.mode='follow';this.path=null;this.wait=45;S('He is right behind you.',2000);return;}
    if(k==='pet'){this.path=null;this.mode='pet';this.wait=4;this.happy=6;P.yaw=Math.atan2(this.x-P.x,this.z-P.z);this.h.act('sitground',3);this.h.fill({fun:14,social:14},'happy');S('His whole back half is wagging.',2600);return;}
    if(k==='fetch'){const N=this.h.home.floors[0].nav;let q=null;for(let i=0;i<24&&!q;i++){const a=P.yaw+(i%2?1:-1)*i*.13,r=6-i*.12,x=P.x+Math.sin(a)*r,z=P.z+Math.cos(a)*r;if(N.at(x,z))q=[x,z];}if(!q)return S('No room to throw it here.',2000);
      this.h.act('offer',1);this.fly={t:0,a:[P.x,P.z],b:q};this.ball.visible=true;this.mode='fetch';this.happy=8;this.path=null;this.h.fill({fun:18},'happy');S('Off he goes…',1600);
      this.go(q[0],q[1],()=>{this.fly=null;this.mouth=true;this.go(P.x+Math.sin(P.yaw)*.8,P.z+Math.cos(P.yaw)*.8,()=>{this.mouth=false;this.ball.position.set(this.x+Math.sin(this.yaw)*.2,this.h.home.floors[0].y+.034,this.z+Math.cos(this.yaw)*.2);this.mode='follow';this.wait=16;S('He drops it at your feet and looks up.',2600);},true);},true);}}
  tick(dt){if(!this.here){this.g.visible=false;this.ball.visible=this.ball.visible&&false;return;}this.load();this.g.visible=true;this.t+=dt;const P=this.h.P,Y=this.h.home.floors[0].y,his=this.h.home.floor===0,d=his?Math.hypot(P.x-this.x,P.z-this.z):99;this.happy=Math.max(0,this.happy-dt);this.wait-=dt;
    if(this.mode==='sleep'){if(this.wait<=0||(d<3.2&&this.wait<10)){this.mode='free';this.wait=d<3.2?0:2;}}
    else if(this.mode==='pet'){if(this.wait<=0){this.mode='free';this.wait=3;}}
    else if(this.mode==='follow'){if(this.wait<=0){this.mode='free';this.wait=3;}else if(his&&d>1.6&&!this.path)this.go(P.x+(this.x-P.x)/d,P.z+(this.z-P.z)/d,null,d>4);}
    else if(this.mode==='free'&&!this.path&&this.wait<=0){const r=Math.random();this.wait=5+Math.random()*9;
      if(his&&d<9&&d>1.5&&r<.45){this.happy=5;this.go(P.x+(this.x-P.x)/d,P.z+(this.z-P.z)/d,null,true);}else if(r<.6){this.mode='eat';this.go(this.bowl.x,this.bowl.z,()=>{this.yaw=this.bowl.yaw;this.wait=6;});}else if(r<.72)this.tell('bed');
      else{const N=this.h.home.floors[0].nav;for(let k=0;k<10;k++){const a=Math.random()*D,q=2+Math.random()*5,x=this.x+Math.cos(a)*q,z=this.z+Math.sin(a)*q;if(N.at(x,z)){this.go(x,z);break;}}}}
    else if(this.mode==='eat'&&!this.path&&this.wait<=0){this.mode='free';this.wait=4;}
    let want=0;if(this.path&&this.path.length){const q=this.path[0],dx=q[0]-this.x,dz=q[1]-this.z,L=Math.hypot(dx,dz);want=this.fast?3.1:1.05;const f=turn(this.yaw,Math.atan2(dx,dz));this.yaw+=f*Math.min(1,dt*9);if(Math.abs(f)>1.2)want*=.3;
      if(L<.14){this.path.shift();if(!this.path.length){this.path=null;const c=this.then;this.then=null;if(c)c();}}else{const s=Math.min(this.v*dt,L);this.x+=dx/L*s;this.z+=dz/L*s;}}
    else if(his&&d<3&&this.mode!=='sleep'&&this.mode!=='eat')this.yaw+=turn(this.yaw,Math.atan2(P.x-this.x,P.z-this.z))*Math.min(1,dt*4);
    this.v+=(want-this.v)*Math.min(1,dt*6);const lie=this.mode==='sleep'?1:0;this.low+=(lie-this.low)*Math.min(1,dt*3);const l=this.low,run=this.v>1.8,T=this.t,ph=T*(run?17:11),sw=Math.min(1,this.v/1.1)*(run?.75:.5);
    this.g.position.set(this.x,Y+(l>.02?.085*l:0),this.z);this.g.rotation.y=this.yaw;const sit=!this.path&&!l&&his&&d<2.2&&this.mode!=='eat'?1:0;this.sit=(this.sit||0)+(sit-(this.sit||0))*Math.min(1,dt*5);const q=this.sit;
    this.in.position.y=-.1*l+(run?Math.abs(Math.sin(ph))*.035:Math.abs(Math.sin(ph))*.006*sw*2)-.045*q;this.in.rotation.x=-.42*q+(run?Math.sin(ph)*.07:0);this.in.scale.y=1+Math.sin(T*(l>.5?1.6:3.4))*.012;
    this.legs.forEach((g,i)=>{const front=i<2,k=run?(front?0:Math.PI*.8)+(i%2)*.35:(i===0||i===3?0:Math.PI);g.rotation.x=Math.sin(ph+k)*sw+l*(front?-1.35:1.35)+q*(front?.42:-1.0);g.rotation.z=l*(i%2?.25:-.25);});
    const eat=this.mode==='eat'&&!this.path;this.head.rotation.x=eat?.95+Math.sin(T*9)*.08:l*.35+q*.25-(his&&d<3&&!l?.22:0);this.head.rotation.y=l||eat?0:Math.sin(T*.7)*.25*(1-q);this.head.rotation.z=q&&!this.happy?Math.sin(T*.5)*.18:0;
    this.tail.rotation.y=l>.5?0:Math.sin(T*(this.happy||d<3?19:7))*(this.happy?.85:d<3?.6:.25);this.tail.rotation.x=l*.9;
    if(this.fly){const f=this.fly;f.t=Math.min(1,f.t+dt*1.15);const u=f.t;this.ball.position.set(f.a[0]+(f.b[0]-f.a[0])*u,Y+.034+(1.1*(1-u)+1.5*4*u*(1-u))*(1-u*.2)*(u<1?1:0),f.a[1]+(f.b[1]-f.a[1])*u);}
    else if(this.mouth)this.ball.position.set(this.x+Math.sin(this.yaw)*.3,Y+.235,this.z+Math.cos(this.yaw)*.3);}
}
