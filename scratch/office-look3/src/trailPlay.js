// Driving Backbone Ridge (owner, 2026-12-27, car plan part 5): what the ground does to the car under him (mudCore.js has the sums), the mud and water it throws, the mud that
// stays on it, the wash rack that takes it off, a car that bogs down and is rocked free, and the time of a clean lap. Works for any car and any bike.
import * as THREE from 'three';
import {hold,bogStep,coat,gradeOf,pullBack} from './mudCore.js';import {LOOP,PARTS,WASH,AIR,LOGS,MUDY,FORDY,under,inTrail,trailY,onLoop} from './trailPlan.js';import {RINGS,trailTick} from './trail.js';
const N=220,ORDER=Object.entries(PARTS).sort((a,b)=>a[1].s0-b[1].s0),RATE={green:'●',blue:'■',black:'◆'},clock=t=>`${Math.floor(t/60)}:${String(Math.floor(t%60)).padStart(2,'0')}`;
export class TrailPlay{
  constructor(h){this.h=h;this.bog=null;this.i=0;this.ring=0;this.ringT=0;this.lap=null;this.told={};this.live=0;}
  build(){if(this.mesh)return;const g=new THREE.IcosahedronGeometry(1,0),m=this.mesh=new THREE.InstancedMesh(g,new THREE.MeshStandardMaterial({roughness:.45}),N);m.name='trail-spray';m.userData.areaShared=true;m.frustumCulled=false;m.castShadow=false;this.p=Array.from({length:N},()=>({t:0}));this.M=new THREE.Matrix4();this.C=new THREE.Color();
    for(let i=0;i<N;i++){m.setMatrixAt(i,this.M.makeScale(0,0,0));m.setColorAt(i,this.C.set(1,1,1));}m.count=N;m.visible=false;this.h.scene.add(m);}
  throw(x,y,z,vx,vy,vz,r,water){this.build();const q=this.p[this.i],k=this.i;this.i=(this.i+1)%N;Object.assign(q,{x,y,z,vx,vy,vz,r,t:1.5,w:water});const c=.7+Math.random()*.6;this.C.setRGB(...(water?[.42*c,.42*c,.38*c]:[.13*c,.085*c,.05*c]));this.mesh.setColorAt(k,this.C);this.mesh.instanceColor.needsUpdate=true;this.live=Math.max(this.live,1.6);}
  // each frame he drives, after stepCar: r = what stepCar found, v0 = how fast it went before
  mire(d,v0,inp,dt,r){const c=d.car,id=d.meshFor(d.owner||d.who).userData.of||'',g=gradeOf(id),who=d.owner||d.who;if(!inTrail(c.x,c.z)){this.bog=null;this.lap=null;return;}
    const fx=Math.sin(c.yaw),fz=Math.cos(c.yaw),F=1.35,back=under(c.x-fx*F,c.z-fz*F),mid=under(c.x,c.z),front=under(c.x+fx*F,c.z+fz*F),U=[back,mid,front].filter(Boolean),rank={mud:5,rock:4,log:3,water:2,dirt:1,grass:.5,gravel:0},u=U.sort((a,b)=>rank[b.k]-rank[a.k]||b.deep-a.deep)[0],h=hold(u,g);if(!h)return;
    const th=Math.max(-1,Math.min(1,+inp.throttle||0)),b=this.bog=bogStep(this.bog,u,g,c.v,th,dt),k=b.k;
    if(!(r&&r.hit)){let v=c.v;if(th&&Math.sign(v-v0)===Math.sign(th))v=v0+(v-v0)*(k>=1?0:h.pull*(1-.8*k));const s=(trailY(c.x+fx*F,c.z+fz*F)-trailY(c.x-fx*F,c.z-fz*F))/(2*F);v+=pullBack(s)*dt*(Math.abs(v)<.4&&!th?0:1);const l=h.drag*dt;v=Math.abs(v)<=l?0:v-Math.sign(v)*l;
      const top=h.top*(1-.7*k);if(Math.abs(v)>top)v-=Math.sign(v)*Math.min(Math.abs(v)-top,dt*9);if(k>=1)v=0;c.v=v;
      if(h.slip>.1&&Math.abs(v)>1)c.yaw+=Math.sin(performance.now()/330)*h.slip*dt*.55*Math.min(1,Math.abs(v)/4)*(th?1:.3);}
    // what comes off the wheels
    const sp=Math.abs(c.v),spin=k>.3&&th?1:0;if((u.k==='mud'||u.k==='water')&&(sp>.8||spin)&&th!==0||u.k==='water'&&sp>1.5){const n=Math.min(5,Math.ceil((sp*.5+spin*3)*dt*60*.35));
      for(let i=0;i<n;i++){const sd=Math.random()<.5?-1:1,a=Math.random()<.65?-F:F,x=c.x+fx*a+fz*sd*.8,z=c.z+fz*a-fx*sd*.8,q=under(x,z);if(!q||q.k!=='mud'&&q.k!=='water')continue;const wt=q.k==='water',y=(wt?FORDY:MUDY)+.05,e=(Math.random()-.5)*1.4,o=(wt?1.6:.9)*(.4+Math.random()),bk=-(1+sp*.25+spin*3)*Math.random()*Math.sign(th||c.v||1);
        this.throw(x,y,z,fx*bk+fz*(sd*o+e),1.3+Math.random()*(1.6+sp*.28+spin*1.4),fz*bk-fx*(sd*o+e),(wt?.016:.022)+Math.random()*Math.random()*(wt?.03:.07),wt);}
      this.ringT-=dt;if(this.ringT<0){this.ringT=.22;const w=RINGS[this.ring];this.ring=(this.ring+1)%RINGS.length;const sd=this.ring%2?1:-1;w.set(c.x+fx*F+fz*sd*.8,c.z+fz*F-fx*sd*.8,0,Math.min(1,.3+sp*.14));}}
    // mud on it, and the wash rack
    const wash=Math.hypot(c.x-WASH.x,c.z-WASH.z)<2.6&&sp<1.2,was=d.mudOf(who),now=coat(was,u,c.v||spin*2,dt,wash);this.mud=this.mud!=null&&Math.abs(this.mud-was)<.02?coat(this.mud,u,c.v||spin*2,dt,wash):now;if(Math.abs(this.mud-was)>=.005||this.mud===0&&was)d.setMudOf(this.mud,who);
    if(wash&&was>.02){for(let i=0;i<3;i++){const a=Math.random()*6.283,x=c.x+Math.cos(a)*1.3,z=c.z+Math.sin(a)*2;this.throw(x,trailY(x,z)+1+Math.random(),z,(c.x-x)*1.5,.6+Math.random(),(c.z-z)*1.5,.014+Math.random()*.02,true);}if(!this.told.wash){this.told.wash=1;this.h.toast('🚿 Washing the mud off…',1800);}}else if(!wash)this.told.wash=0;
    // words, once each time round
    if(k>.62&&!this.told.bog){this.told.bog=1;this.h.toast('🟤 It is sinking. Rock it: forward, back, forward…',3200);}if(b.out&&!this.told.out){this.told.out=1;this.h.toast('It bites! Keep it moving.',1800);}if(!b.k&&!b.out)this.told.bog=this.told.out=0;
    this.run(d,c,dt,id);}
  // the lap: out of the yard onto the loop, every obstacle in its order, home
  run(d,c,dt,id){const q=onLoop(c.x,c.z);if(!q||q.d>4.5)return;const L=this.lap;if(!L){if(q.s>4&&q.s<26&&c.v>.5)this.lap={t:0,n:0,at:q.s};return;}L.t+=dt;const p=ORDER[L.n];
    if(p&&q.s>p[1].s0-3&&q.s<p[1].s1&&L.said!==p[0]){L.said=p[0];this.h.toast(`${RATE[p[1].rate]} ${p[1].name}`,1700);}if(p&&q.s>p[1].s1&&q.s<p[1].s1+14)L.n++;
    if(q.s<18&&L.n>1)this.lap=null;else if(L.n>=ORDER.length&&q.s>LOOP.len-16){let best=null;try{const B=JSON.parse(localStorage.getItem('trail.best')||'{}');best=B[id]||null;if(!best||L.t<best){B[id]=Math.round(L.t*10)/10;localStorage.setItem('trail.best',JSON.stringify(B));}}catch{}
      this.h.toast(`🏁 All eight, ${clock(L.t)}${best?L.t<best?`, your best yet (was ${clock(best)})`:` (best ${clock(best)})`:''}`,4200);this.lap=null;}}
  update(dt){const P=this.h.P;if(P.mode==='city'&&P.x<-1000&&P.x>-1420&&P.z<-30&&P.z>-440)trailTick(dt);if(!this.mesh)return;if(this.live<=0){if(this.mesh.visible)this.mesh.visible=false;return;}this.live-=dt;this.mesh.visible=true;const M=this.M;
    for(let i=0;i<N;i++){const q=this.p[i];if(q.t<=0)continue;q.t-=dt;q.vy-=9.8*dt;q.x+=q.vx*dt;q.y+=q.vy*dt;q.z+=q.vz*dt;const f=trailY(q.x,q.z);if(q.y<f+.01){q.y=f+.01;q.vx=q.vy=q.vz=0;q.t=Math.min(q.t,q.w?0:.5);}const s=q.t<=0?0:q.r*Math.min(1,q.t*3),v=Math.min(2.4,1+Math.hypot(q.vx,q.vy,q.vz)*.14);M.makeScale(s,s*v,s);M.setPosition(q.x,q.y,q.z);this.mesh.setMatrixAt(i,M);}this.mesh.instanceMatrix.needsUpdate=true;}
}
