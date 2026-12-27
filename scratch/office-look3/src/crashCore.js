// Cars that hit things (owner, 2026-12-19: "cars need to be able to collide and take damage"). Plain numbers, no three.js, so node tests
// it (test-crash.mjs). Every car is an oriented box; two that overlap push apart and trade momentum (heavier ones move less, part of the
// speed is lost in the bodywork), spin if hit off centre, and take damage from the speed they met at. Traffic runs on rails
// (traffic.js), so a hit car gets an offset from its lane (`ko`) it slides out on, stops with its hazards on, then drives back into lane.
// Damage: {hp 100..0, d:[front, rear, left, right] 0..1}. The dents are drawn by wrecks.js; the wear slows the car down (wear()).
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v)),wrapA=a=>Math.atan2(Math.sin(a),Math.cos(a));
export const MIN_HIT=2;   // m/s: slower than this is a nudge, no damage
export const TAP=4.5;    // his own car shrugs off anything under 10 mph (owner, 2026-12-23: "my car still breaks when i get in it")
export const lossAt=v=>v<=MIN_HIT?0:Math.min(95,1.1*Math.pow(v-MIN_HIT,1.35));
// what a crash does to the person in the car (seat belt on): nothing under ~25 km/h, never the whole of his health at once
export const whiplash=dv=>dv<7?0:Math.min(45,Math.round((dv-7)*3.2));
export const fresh=()=>({hp:100,d:[0,0,0,0]});
export const okDmg=d=>!!d&&isFinite(d.hp)&&Array.isArray(d.d)&&d.d.length===4&&d.d.every(isFinite);
export const wear=d=>!okDmg(d)||d.hp>=60?1:.28+.72*d.hp/60;   // a wrecked car still limps, so he is never stranded
export const repairCost=(d,price=0)=>okDmg(d)?Math.max(d.hp<99.5?40:0,Math.round((100-d.hp)/100*.25*(price||14000)/10)*10):0;
// which side of a car a world direction (pointing out of the car) is: 0 front, 1 rear, 2 left, 3 right
export function sideOf(yaw,ox,oz,hl=2.2,hw=.95){const f=(ox*Math.sin(yaw)+oz*Math.cos(yaw)),l=ox*Math.cos(yaw)-oz*Math.sin(yaw);return Math.abs(f)/hl>=Math.abs(l)/hw?(f>=0?0:1):(l>=0?2:3);}
export function hurtCar(d,side,loss,dent=1){if(!okDmg(d))d=fresh();d.hp=Math.max(0,d.hp-loss);d.d[side]=Math.min(1,d.d[side]+loss/65*dent);return d;}
// how far a car reaches along a direction (u along its nose, v across): a box with its corners cut, like a real bumper
const reach=(b,u,v)=>{u=Math.abs(u);v=Math.abs(v);const c=Math.min(b.cut??.34,b.hw*.6);return Math.max(u*b.hl+v*(b.hw-c),u*(b.hl-c)+v*b.hw);};
// two boxes {x,z,yaw,hl,hw}: null, or how they overlap: n = direction from a to b, depth, and the touching point
export function overlap(a,b){const dx=b.x-a.x,dz=b.z-a.z,R=Math.hypot(a.hl,a.hw)+Math.hypot(b.hl,b.hw);if(dx*dx+dz*dz>R*R)return null;
  const ax=[[Math.sin(a.yaw),Math.cos(a.yaw)],[Math.cos(a.yaw),-Math.sin(a.yaw)]],bx=[[Math.sin(b.yaw),Math.cos(b.yaw)],[Math.cos(b.yaw),-Math.sin(b.yaw)]];
  const H=Math.SQRT1_2,dg=q=>[[(q[0][0]+q[1][0])*H,(q[0][1]+q[1][1])*H],[(q[0][0]-q[1][0])*H,(q[0][1]-q[1][1])*H]];
  let best=1e9,n=null;for(const [x,z] of [...ax,...bx,...dg(ax),...dg(bx)]){const d=dx*x+dz*z,ra=reach(a,ax[0][0]*x+ax[0][1]*z,ax[1][0]*x+ax[1][1]*z),rb=reach(b,bx[0][0]*x+bx[0][1]*z,bx[1][0]*x+bx[1][1]*z);
    const o=ra+rb-Math.abs(d);if(o<=0)return null;if(o<best){best=o;n=d>=0?[x,z]:[-x,-z];}}
  // the touching point: the corners (and middles) of each inside the other, averaged
  let px=0,pz=0,c=0;const pts=(p,X,q,Y)=>{for(const i of[-1,0,1])for(const j of[-1,0,1]){if(!i&&!j)continue;const x=p.x+X[0][0]*p.hl*i+X[1][0]*p.hw*j,z=p.z+X[0][1]*p.hl*i+X[1][1]*p.hw*j,ex=x-q.x,ez=z-q.z;
      if(Math.abs(ex*Y[0][0]+ez*Y[0][1])<=q.hl+.02&&Math.abs(ex*Y[1][0]+ez*Y[1][1])<=q.hw+.02){px+=x;pz+=z;c++;}}};pts(a,ax,b,bx);pts(b,bx,a,ax);
  if(c){px/=c;pz/=c;}else{px=a.x+dx*a.hl/(a.hl+b.hl);pz=a.z+dz*a.hl/(a.hl+b.hl);}
  return {n,depth:best,x:px,z:pz};}

const GRIP=7,SPIN_GRIP=3.2,REST=.22;   // m/s² a sliding car loses; rad/s² its spin loses; how much of the speed bounces back
// h: {size(c) -> {hl,hw,m}, free(x,z)}. his: null or {o (the live car {x,z,yaw,v} or the parked spot), hl, hw, m, driving, move(x,z,yaw) -> moved?}
export class Crash{
  constructor(h){this.h=h;this.events=[];this.loose=new Set();this.t=0;this.pairs=new Map();this.count=0;}
  body(o,his){if(his&&o===his.o)return {o,his,x:o.x,z:o.z,yaw:o.yaw||0,hl:his.hl,hw:his.hw,cut:his.cut,m:his.m};const s=this.h.size(o);return {o,x:o.x,z:o.z,yaw:o.yaw,hl:s.hl,hw:o.down?.42:s.hw,cut:s.cut,m:s.m};}
  ko(o){return o.ko||(o.ko={x:0,z:0,yaw:0,vx:0,vz:0,w:0});}
  vel(b){const k=b.o.ko,v=b.o.v||0;return [v*Math.sin(b.yaw)+(k?k.vx:0),v*Math.cos(b.yaw)+(k?k.vz:0)];}
  // a change of speed: what is along a driven car's own nose goes into its speed, the rest is a slide
  kick(b,dx,dz,spin){const o=b.o,k=this.ko(o),f=[Math.sin(b.yaw),Math.cos(b.yaw)];let vx=dx,vz=dz;
    if(b.his?b.his.driving:!o.parked){const v0=o.v||0,al=(vx+k.vx)*f[0]+(vz+k.vz)*f[1]+v0,v1=b.his?al:clamp(al,0,v0);vx+=v0*f[0]-v1*f[0];vz+=v0*f[1]-v1*f[1];o.v=v1;}
    k.vx+=vx;k.vz+=vz;k.w=clamp(k.w+spin,-4,4);this.loose.add(o);}
  // put it somewhere else; false = there's a wall there
  shift(b,dx,dz,da=0){const o=b.o;if(b.his){if(!b.his.move(o.x+dx,o.z+dz,(o.yaw||0)+da))return false;}
    else{if(this.h.free&&!this.h.free(o.x+dx,o.z+dz))return false;if(!o.parked){const k=this.ko(o);k.x+=dx;k.z+=dz;k.yaw=wrapA(k.yaw+da);}o.x+=dx;o.z+=dz;o.yaw+=da;}
    b.x=o.x;b.z=o.z;b.yaw=o.yaw||0;return true;}
  step(dt,his,cars,parked){dt=Math.min(dt,.1);this.t+=dt;if(!dt)return;
    const live=new Set();for(const o of cars)if(!o.ghost)live.add(o);for(const o of parked)if(!o.ghost)live.add(o);   // ghost: its model isn't on screen yet, so he can't hit it
    if(his)live.add(his.o);
    for(const o of this.loose){if(!live.has(o)){this.loose.delete(o);continue;}const b=this.body(o,his),k=this.ko(o),sp=Math.hypot(k.vx,k.vz);
      if((sp>.02||Math.abs(k.w)>.02)&&!this.shift(b,k.vx*dt,k.vz*dt,k.w*dt)){if(sp>3)this.wall(b,sp,k.vx/sp,k.vz/sp);k.vx*=-REST;k.vz*=-REST;k.w*=.4;}
      const s2=Math.max(0,sp-GRIP*dt),f=sp>1e-6?s2/sp:0;k.vx*=f;k.vz*=f;k.w=Math.sign(k.w)*Math.max(0,Math.abs(k.w)-SPIN_GRIP*dt);if(!s2&&!k.w)this.loose.delete(o);}
    // back into lane once the driver carries on (never through his car)
    for(const c of cars){const k=c.ko;if(!k||this.loose.has(c)||c.hitStop>0)continue;const L=Math.hypot(k.x,k.z),d=Math.min(1,(.3+(c.v||0)*.35)*dt/Math.max(L,.3));
      const nx=c.x-k.x*d,nz=c.z-k.z*d,na=c.yaw-k.yaw*d;if(his){const b=this.body(c,his);if(overlap({...b,x:nx,z:nz,yaw:na},this.body(his.o,his)))continue;}
      k.x*=1-d;k.z*=1-d;k.yaw*=1-d;if(L<.02&&Math.abs(k.yaw)<.01)c.ko=null;}
    // who can hit whom: his car and anything sliding, against everything near them
    const movers=new Set(this.loose);if(his)movers.add(his.o);const done=new Set();
    for(const o of movers){const a=this.body(o,his);for(const q of live){if(q===o||Math.abs(q.x-a.x)>14||Math.abs(q.z-a.z)>14||(movers.has(q)&&done.has(q)))continue;const b=this.body(q,his),hit=overlap(a,b);if(hit)this.meet(a,b,hit);}done.add(o);}
    if(this.pairs.size>200)this.pairs.clear();}
  meet(a,b,{n,depth,x,z}){const va=this.vel(a),vb=this.vel(b),vn=(va[0]-vb[0])*n[0]+(va[1]-vb[1])*n[1];
    if(vn>0){const j=(1+REST)*vn/(1/a.m+1/b.m),spin=(p,s)=>{const rx=x-p.x,rz=z-p.z;return clamp((rz*n[0]-rx*n[1])*s*j/p.m/(p.hl*p.hl*.9),-3,3);};
      const sa=spin(a,-1),sb=spin(b,1);this.kick(a,-n[0]*j/a.m,-n[1]*j/a.m,sa);this.kick(b,n[0]*j/b.m,n[1]*j/b.m,sb);}
    // apart: the one hit gives way; against a wall, the other one does
    const push=depth+.01,fa=a.o.parked||(a.his&&!a.his.driving)?.5:.35;if(!this.shift(a,-n[0]*push*fa,-n[1]*push*fa)){if(!this.shift(b,n[0]*push,n[1]*push))return;}else if(!this.shift(b,n[0]*push*(1-fa),n[1]*push*(1-fa)))this.shift(a,-n[0]*push*(1-fa),-n[1]*push*(1-fa));
    for(const p of[a,b])if(!p.his&&!p.o.parked)p.o.hitStop=Math.max(p.o.hitStop||0,vn>MIN_HIT?8+(p.o.id%5||0):1.5);
    if(vn<=MIN_HIT)return;const loss=lossAt(vn),tap=vn<TAP,tot=a.m+b.m;this.count++;
    for(const [p,q,s] of[[a,b,1],[b,a,-1]]){const side=sideOf(p.yaw,n[0]*s,n[1]*s,1,1);if(p.his&&tap)continue;p.o.dmg=hurtCar(p.o.dmg,side,loss*clamp(2*q.m/tot,.25,1.6)*(p.his?.6*(p.o.tough||1):1),p.his?1:1.7);p.o.limp=wear(p.o.dmg);p.side=side;}
    this.events.push({kind:'crash',x,z,v:vn,n,a:a.o,b:b.o,his:a.his?a.o:b.his?b.o:null,dv:vn*(a.his?b.m:a.m)/tot,side:a.his?a.side:b.side});}
  // into a wall, a building, a railing at v m/s, moving along (dx, dz)
  wall(b,v,dx,dz){if(v<=(b.his?TAP:MIN_HIT))return;const side=sideOf(b.yaw,dx,dz,1,1),o=b.o;o.dmg=hurtCar(o.dmg,side,lossAt(v)*(b.his?.6*(o.tough||1):1));o.limp=wear(o.dmg);this.count++;
    this.events.push({kind:'wall',x:o.x+dx*b.hl,z:o.z+dz*b.hl,v,n:[dx,dz],a:o,b:null,his:b.his?o:null,dv:v,side});}
}
