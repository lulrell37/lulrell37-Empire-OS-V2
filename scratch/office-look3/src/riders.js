// Knocked off a motorbike (owner, 2026-12-23: "if i hit motorcycle they should fall off"). The bike's model has its rider built in; hit
// hard enough (crashCore.js), the bike goes over on its side and slides, the rider part of the model is hidden (people.js RIDER) and a
// real figure in the same helmet is thrown clear by the same rules as anyone hit by a car (health.js). If he can, he gets up, walks back
// to the bike, stands it up and rides on; if not, an ambulance takes him and the bike is towed once nobody is looking at it.
import * as THREE from 'three';
import {play as playAct,stop as stopAct} from './anim.js';
import {bonesOf} from './contact.js';
import {impactDamage,downFor,throwDist} from './health.js';
export const OFF_V=2.6,LEAN=1.42;   // m/s that puts a rider off; radians a fallen bike lies over
const TOPS=['#22262e','#6b2020','#28405e','#3a3a32'],SKINS=['#c58c5f','#8d5a3a','#e0b08c','#5e3d28'];
export class Riders{
  // h: {scene, groundY, makeFigure, health, parts(type) -> the bike's close-up parts, sim() -> traffic}
  constructor(h){this.h=h;this.list=[];}
  // {c: the bike, vx, vz: what it was hit with (m/s), by: id of the car that did it}
  off(c,vx,vz,v,by){if(c.down||c.kind!=='bike')return null;const h=this.h,n=Math.abs(Math.round((c.id||0)*7))%4,L=Math.hypot(vx,vz)||1,d=Math.max(2.2,throwDist(v)),dur=.5;
    const right=[Math.cos(c.yaw),-Math.sin(c.yaw)],side=(vx*right[0]+vz*right[1])>=0?1:-1;
    c.down=true;c.side=side;c.fallT=0;c.v=0;c.hitStop=Math.max(c.hitStop||0,600);
    const p={x:c.x+right[0]*side*.5,z:c.z+right[1]*side*.5,yaw:Math.atan2(-vx,-vz),name:'the rider',shirt:TOPS[n],skin:SKINS[(n*3+1)%4],hp:100,hidden:true};
    const f=h.makeFigure({shirt:p.shirt,skin:p.skin,pants:'#1d2733',hair:'#1a1410'});h.scene.add(f);p.fig=f;if(h.rig)h.rig(f,'rider'+(c.id||0),{gender:'m',base:'deandre',now:1,clothes:{clothes_elvs_male_logo_tshirt1:{color:p.shirt},clothes_punkduck_male_classic_jeans:{color:'#1d2733'}},done:()=>this.helmet(f,c.type)});else this.helmet(f,c.type);
    p.lastHit={id:by,t:h.health.t+1.5};p.fly={vx:vx/L*d/dur+right[0]*side*1.2,vz:vz/L*d/dur+right[1]*side*1.2,left:dur};h.health.hurt(p,Math.round(impactDamage(v)*.55));p.downT=Math.max(3.4,downFor(v),p.downT||0);
    const R={c,p,f,st:'down',t:0};this.list.push(R);playAct(f,'knockback',.7);setTimeout(()=>{if(R.st==='down')playAct(f,'lie',60);},650);return R;}
  // his own helmet, taken from the bike's model and set on the figure's head
  helmet(f,type){const L=(this.h.parts(type)||[]).filter(p=>/^(helmet|visor)/.test(p.mat.name));if(!L.length)return;const A=bonesOf(f),head=A&&!A.simple?A.head||(f.userData.rigged&&f.userData.rigged.active.root.getObjectByName('Head'))||f.userData.rigged&&f.userData.rigged.active.root.getObjectByName('head'):null;if(!head)return;
    const box=new THREE.Box3(),g=new THREE.Group();for(const p of L){const m=new THREE.Mesh(p.geo,p.mat);m.matrixAutoUpdate=false;m.matrix.copy(p.local);m.frustumCulled=false;m.userData.noMerge=true;g.add(m);box.union(new THREE.Box3().copy(p.geo.boundingBox||(p.geo.computeBoundingBox(),p.geo.boundingBox)).applyMatrix4(p.local));}
    const c=box.getCenter(new THREE.Vector3());for(const m of g.children)m.matrix.premultiply(new THREE.Matrix4().makeTranslation(-c.x,-c.y,-c.z));
    f.updateMatrixWorld(true);const s=new THREE.Vector3(),q=new THREE.Quaternion(),t=new THREE.Vector3();head.matrixWorld.decompose(t,q,s);const fq=f.getWorldQuaternion(new THREE.Quaternion());g.quaternion.copy(q.invert().multiply(fq));g.scale.setScalar(1/s.x);
    g.position.copy(head.worldToLocal(t.add(new THREE.Vector3(0,.10,.02).applyQuaternion(fq))));head.add(g);}
  people(){return this.list.map(R=>({p:R.p,kind:'rider',r:.38}));}
  // what health.js says about one of them; true = it was one of ours
  event(e){const R=this.list.find(r=>r.p===e.p);if(!R)return false;if(e.kind==='runover'){playAct(R.f,'lie',60);R.st='down';}
    else if(e.kind==='getup'){R.st='up';R.t=0;playAct(R.f,'getup',2.4);}else if(e.kind==='ambulance'){R.st='gone';this.h.scene.remove(R.f);}return true;}
  step(dt,cx,cz){const h=this.h,cars=h.sim().cars;for(const R of [...this.list]){const {c,p,f}=R;R.t+=dt;
      if(!cars.includes(c)){this.end(R,false);continue;}
      c.fallT=Math.min(1,(c.fallT||0)+dt/(R.st==='mount'?.9:.38));const k=c.fallT*c.fallT*(3-2*c.fallT);c.lean=-(R.st==='mount'?1-k:k)*LEAN*c.side;
      if(R.st==='up'&&R.t>2.4){R.st='walk';stopAct(f);}
      let walk=false;if(R.st==='walk'){const dx=c.x-p.x,dz=c.z-p.z,d=Math.hypot(dx,dz);if(d>.95){const s=Math.min(d-.9,1.35*dt);p.x+=dx/d*s;p.z+=dz/d*s;const w=Math.atan2(dx,dz),q=((w-p.yaw+Math.PI)%(2*Math.PI)+2*Math.PI)%(2*Math.PI)-Math.PI;p.yaw+=q*Math.min(1,dt*7);walk=true;}
        else{R.st='mount';R.t=0;c.fallT=0;playAct(f,'use',1);}if(R.t>40)R.st='gone';}
      if(R.st==='mount'&&R.t>1.1){this.end(R,true);continue;}
      if(R.st==='gone'){f.visible=false;if(Math.hypot(c.x-cx,c.z-cz)>70||R.t>150){const i=cars.indexOf(c);if(i>=0)cars.splice(i,1);this.end(R,false);}continue;}
      f.position.set(p.x,h.groundY(p.x,p.z),p.z);f.rotation.y=p.yaw;if(f.userData.setPose)f.userData.setPose({moving:walk,speed:2.2},dt);}}
  end(R,rides){const {c,f}=R;this.h.scene.remove(f);this.list=this.list.filter(r=>r!==R);if(rides){c.down=false;c.lean=0;c.hitStop=1.2;c.dmg=c.dmg&&c.dmg.hp<55?c.dmg:undefined;}}
}
