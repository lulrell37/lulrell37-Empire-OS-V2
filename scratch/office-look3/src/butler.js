// The robot butler (owner, 2026-12-22: "they also have a robot butler, Stephanie is a manufacturer and sells them"). It glides about the floor he is on, brings a
// drink or something to eat to his hand, clears the plates, follows him or waits where it's told. Body: tools/interiors/dion.py butler.
import * as THREE from 'three';
import {instance} from './estateProps.js';
export const BUTLER_MENU=[{key:'drink',label:'🥂 Bring me a drink'},{key:'food',label:'🍽 Bring me something to eat'},{key:'clean',label:'🧹 Clear the plates'},{key:'follow',label:'👣 Come with me'},{key:'wait',label:'✋ Wait here'},{key:'free',label:'🏠 Carry on'}];
export class Butler{
  // h: {scene, homes, P, busy(), status, fill, act(k,s), dirty(): plates here, wash(plate), sink(floor): [x,z]}
  constructor(h,id,start,{can=null,finish=null}={}){this.can=can;this.finish=finish;this.h=h;this.id=id;this.home=h.homes[id];this.floor=start.floor;this.x=start.x;this.z=start.z;this.yaw=0;this.mode='free';this.wait=2;this.job=null;this.g=new THREE.Group();this.g.name='butler';this.g.visible=false;this.g.userData.areaShared=true;h.scene.add(this.g);this.v=0;this.t=0;}
  load(){if(this.p)return;this.p=instance('dnButler').then(o=>{if(o){this.g.add(o);o.traverse(m=>{if(!m.isMesh)return;m.castShadow=true;const f=this.finish;if(f&&f.hex!=null&&/dn_pearl/.test(m.material.name||'')){m.material=m.material.clone();m.material.color.setHex(f.hex);m.material.roughness=f.rough;}});}else this.p=null;});}
  get here(){return this.h.P.mode==='home'&&this.h.P.home===this.id;}
  get menu(){return BUTLER_MENU.filter(i=>!this.can||this.can.includes(i.key)||i.key==='wait'||i.key==='free');}
  pickable(){return this.g.visible?{k:'butler',p:this,x:this.x,z:this.z,y:this.home.floors[this.floor].y,r:.42,h:1.85}:null;}
  nav(){return this.home.floors[this.floor].nav;}
  go(x,z,then){const N=this.nav(),q=N.nearest(x,z,20);this.path=q&&N.path(this.x,this.z,q[0],q[1]);this.then=then||null;if(!this.path||!this.path.length){this.path=null;const f=this.then;this.then=null;if(f)f();}}
  toHim(near,then){const P=this.h.P,d=Math.hypot(P.x-this.x,P.z-this.z)||1;this.go(P.x+(this.x-P.x)/d*near,P.z+(this.z-P.z)/d*near,then);}
  tell(key){const S=this.h.status;this.path=null;this.then=null;this.job=null;this.carry=null;if(key==='follow'){this.mode='follow';S('"With you, sir."',2000);}else if(key==='wait'){this.mode='wait';S('"I will be right here."',2000);}else if(key==='free'){this.mode='free';this.wait=1;S('"Very good."',1800);}
    else if(key==='clean'){if(!this.h.dirty().length){S('"Nothing to clear, sir. The kitchen is spotless."',2600);return;}S('"At once."',1600);this.job={k:'clean',s:0};}
    else{S(key==='drink'?'"One moment. I will fetch it."':'"The kitchen is on it."',2200);this.job={k:key,s:0};}}
  hop(f){const P=this.h.P,q=this.home.floors[f].nav.nearest(P.x,P.z,12)||[P.x,P.z];this.floor=f;this.x=q[0];this.z=q[1];this.path=null;}
  tick(dt){const vis=this.here&&this.floor<=this.home.viewFloor&&!(this.floor<this.home.viewFloor);if(this.here)this.load();if(!this.here){this.g.visible=false;return;}const P=this.h.P,F=this.home.floor;this.t+=dt;
    // it comes up (or down) behind him a few seconds after he has changed floors, unless it was told to wait
    if(F!==this.floor&&this.mode!=='wait'&&!P.climb){this.away=(this.away||0)+dt;if(this.away>(this.mode==='follow'||this.job?1.6:14)){this.away=0;this.hop(F);}}else this.away=0;
    const J=this.job;if(J&&!this.path&&F===this.floor){if(J.k==='clean'){const L=this.h.dirty();if(J.s===0){const d=L.find(p=>p.fl==null||p.fl===this.floor);if(!d){this.job=null;this.h.status('"All clear, sir."',2000);}else{J.d=d;J.s=1;this.go(d.x,d.z,()=>{J.s=2;});}}else if(J.s===2){this.h.wash(J.d);J.s=0;}}
      else if(J.s===0){const q=this.h.sink(this.floor)||[this.x,this.z];J.s=1;this.go(q[0],q[1],()=>{J.s=2;J.t=0;});}else if(J.s===2){J.t+=dt;if(J.t>1.6){J.s=3;this.toHim(1,()=>{J.s=4;});}}
      else if(J.s===4){if(Math.hypot(P.x-this.x,P.z-this.z)>1.7){this.toHim(1);}else if(!this.h.busy()){this.job=null;this.yaw=Math.atan2(P.x-this.x,P.z-this.z);P.yaw=Math.atan2(this.x-P.x,this.z-P.z);this.h.act(J.k==='drink'?'drink':'eat',3.4);this.h.fill(J.k==='drink'?{fun:6,hunger:4,energy:4}:{hunger:46,fun:6},J.k==='drink'?null:'fed');this.h.status(J.k==='drink'?'"Your drink, sir."':'"Dinner is served."',2600);}}}
    else if(!J&&!this.path){if(this.mode==='follow'){if(Math.hypot(P.x-this.x,P.z-this.z)>2.3)this.toHim(1.5);}
      else if(this.mode==='free'&&(this.wait-=dt)<=0){this.wait=6+Math.random()*10;const N=this.nav();for(let k=0;k<8;k++){const a=Math.random()*6.28,r=3+Math.random()*8,x=this.x+Math.cos(a)*r,z=this.z+Math.sin(a)*r;if(N.at(x,z)){this.go(x,z);break;}}}}
    let want=0;if(this.path&&this.path.length){const t=this.path[0],dx=t[0]-this.x,dz=t[1]-this.z,d=Math.hypot(dx,dz),last=this.path.length===1;
        // it stops for people
        const near=Math.hypot(P.x-this.x,P.z-this.z)<.75&&(P.x-this.x)*dx+(P.z-this.z)*dz>0;want=near&&!J?0:last?Math.min(1.5,.3+d*1.6):1.5;
        const w=Math.atan2(dx,dz),df=((w-this.yaw+Math.PI)%6.28318+6.28318)%6.28318-Math.PI;this.yaw+=df*Math.min(1,dt*5);if(Math.abs(df)>1.1)want*=.25;
        if(d<(last?.12:.3)){this.path.shift();if(!this.path.length){this.path=null;const f=this.then;this.then=null;if(f)f();}}else{const q=Math.min(this.v*dt,d);this.x+=dx/d*q;this.z+=dz/d*q;}}
    else if(this.mode==='follow'||Math.hypot(P.x-this.x,P.z-this.z)<2){const w=Math.atan2(P.x-this.x,P.z-this.z),df=((w-this.yaw+Math.PI)%6.28318+6.28318)%6.28318-Math.PI;this.yaw+=df*Math.min(1,dt*2.5);}
    const a=want-this.v;this.v+=Math.max(-2.6*dt,Math.min(1.8*dt,a));
    this.g.visible=vis;this.g.position.set(this.x,this.home.floors[this.floor].y,this.z);this.g.rotation.set(Math.max(-.05,Math.min(.05,a*.03)),this.yaw,Math.sin(this.t*1.1)*.004);}
}
