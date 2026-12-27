// The camera and the buildings outdoors (owner, 2026-12-19: "when i rotate its still bounces off stuff makin it zoom in and out by
// tself"). Buildings stay solid and the camera stays on his side of them, but how far it can stand back is worked out so it never
// bounces: exact ray against the building's real (turned) footprint, not its bounding square; a look to both sides, so a corner coming
// up eases it in early instead of on contact; and once it has come in, turning never lets it back out: only walking, driving, or
// zooming does, slowly. It keeps most
// of the distance he chose (KEEP) and clears a near wall by looking from higher up, rather than closing in on him. No three.js (test-cam.mjs).
const M=.7,NEAR=6.5,KEEP=.7,TOP=1.5,LOOK=1,N=10;
// zoomed far out he gets all the distance he asked for: the camera goes up over the roofs instead of stopping at them (owner, 2026-12-23: "i should
// be able to zoom out way more… while on the street")
const keepAt=d=>KEEP+(1-KEEP)*Math.max(0,Math.min(1,(d-30)/30));
// distance along the ray (unit dir) to a building, or Infinity. A building he (the looked-at point) is inside of doesn't count
export function rayLot(l,ox,oy,oz,dx,dy,dz,max){const o=l.obb;let px,pz,vx,vz,hx,hz;
  if(o){const c=Math.cos(o.yaw),s=Math.sin(o.yaw),x=ox-o.cx,z=oz-o.cz;px=x*c-z*s;pz=x*s+z*c;vx=dx*c-dz*s;vz=dx*s+dz*c;hx=o.w/2;hz=o.d/2;}
  else{px=ox-(l.x0+l.x1)/2;pz=oz-(l.z0+l.z1)/2;vx=dx;vz=dz;hx=(l.x1-l.x0)/2;hz=(l.z1-l.z0)/2;}
  if(Math.abs(px)<hx&&Math.abs(pz)<hz)return Infinity;let m=M;if(Math.abs(px)<hx+m&&Math.abs(pz)<hz+m)m=0;
  let a=0,b=max;for(let i=0;i<2;i++){const p=i?pz:px,v=i?vz:vx,h=i?hz+m:hx+m;if(Math.abs(v)<1e-9){if(Math.abs(p)>=h)return Infinity;continue;}let t0=(-h-p)/v,t1=(h-p)/v;if(t0>t1){const q=t0;t0=t1;t1=q;}a=Math.max(a,t0);b=Math.min(b,t1);if(a>=b)return Infinity;}
  const top=l.h+.4;if(oy+dy*a>=top){if(dy>=0)return Infinity;const t=(top-oy)/dy;return t<b?t:Infinity;}return a;}
const clear=(lots,x,y,z,yaw,p,max)=>{const c=Math.cos(p),dx=Math.sin(yaw)*c,dy=Math.sin(p),dz=Math.cos(yaw)*c;let t=max;for(const l of lots)t=Math.min(t,rayLot(l,x,y,z,dx,dy,dz,t));return t;};
// where it can stand for one direction: how far back, and how high it has to look from
function spot(lots,x,y,z,yaw,pitch,dist){const d=clear(lots,x,y,z,yaw,pitch,dist),near=Math.min(Math.max(NEAR,dist*keepAt(dist)),dist);if(d>=near)return {d,p:pitch};
  if(clear(lots,x,y,z,yaw,TOP,near)<near)return {d:near,p:TOP};let a=pitch,b=TOP;for(let i=0;i<9;i++){const m=(a+b)/2;clear(lots,x,y,z,yaw,m,near)<near?a=m:b=m;}return {d:near,p:b};}
// the same with the directions beside it counted in, less the further off they are: a smooth curve all the way round
export function allowed(lots,x,y,z,yaw,pitch,dist){const L=[];for(const l of lots){const ex=Math.max(l.x0-x,0,x-l.x1),ez=Math.max(l.z0-z,0,z-l.z1);if(ex*ex+ez*ez<dist*dist)L.push(l);}
  if(!L.length)return {d:dist,p:pitch};let d=dist,p=pitch;for(let i=-N;i<=N;i++){const off=Math.abs(i)/N,s=spot(L,x,y,z,yaw+i/N*LOOK,pitch,dist),e=off*off*(3-2*off);d=Math.min(d,s.d+(dist-s.d)*e);p=Math.max(p,s.p+(pitch-s.p)*e);}return {d,p};}
export class CamClear{
  // behind his car: it stays low. A wall behind only brings it closer, never up into the air (owner, 2026-12-23)
  stepLow(dt,lots,x,y,z,yaw,pitch,dist,snap){const L=[];for(const l of lots){const ex=Math.max(l.x0-x,0,x-l.x1),ez=Math.max(l.z0-z,0,z-l.z1);if(ex*ex+ez*ez<dist*dist)L.push(l);}let d=dist;for(const o of[0,-.12,.12,-.24,.24]){const c=clear(L,x,y,z,yaw+o,pitch,dist),e=Math.abs(o)/.24;d=Math.min(d,c+(dist-c)*e*e);}
    d=Math.max(Math.min(3.4,dist),d);if(snap||this.d==null)this.d=d;else this.d+=(d-this.d)*(1-Math.exp(-dt*(d<this.d?14:2.2)));this.lift=snap?0:this.lift*Math.exp(-dt*6);this.d=Math.min(this.d,dist);this.want=dist;this.yaw=yaw;return {dist:this.d,pitch};}
  constructor(){this.reset();}
  reset(){this.d=null;this.lift=0;this.want=0;this.turnT=9;this.yaw=null;this.let=0;}
  release(){this.let=1.2;}   // he zoomed: it may go out again
  // -> {dist, pitch}. moving = he walks, drives, or drags the view somewhere else
  step(dt,lots,x,y,z,yaw,pitch,dist,{snap=false,moving=false,low=false}={}){if(low)return this.stepLow(dt,lots,x,y,z,yaw,pitch,dist,snap);const a=allowed(lots,x,y,z,yaw,pitch,dist),lift=a.p-pitch;
    if(snap||this.d==null){this.d=a.d;this.lift=lift;this.want=dist;this.yaw=yaw;this.let=0;this.turnT=9;return {dist:this.d,pitch:pitch+this.lift};}
    // zoomed in or out by hand: what was clear at the old distance stays in step with it
    if(Math.abs(dist-this.want)>1e-3){if(this.d>=this.want-.02)this.d=dist;this.want=dist;this.let=Math.max(this.let,.4);}
    const quick=15+14*Math.min(6,Math.abs(yaw-this.yaw)/Math.max(dt,.001));
    this.turnT=Math.abs(yaw-this.yaw)>1e-4?0:this.turnT+dt;this.yaw=yaw;this.let=Math.max(0,this.let-dt);
    const go=this.let>0||moving&&this.turnT>.35;
    if(a.d<this.d)this.d=Math.max(a.d,this.d+(a.d-this.d)*(1-Math.exp(-quick*dt)));else if(go)this.d+=(a.d-this.d)*(1-Math.exp(-(this.let>0?5:.9)*dt));
    if(lift>this.lift)this.lift+=(lift-this.lift)*(1-Math.exp(-quick*dt));else if(go)this.lift+=(lift-this.lift)*(1-Math.exp(-(this.let>0?5:.9)*dt));
    this.d=Math.min(this.d,dist);return {dist:this.d,pitch:Math.min(TOP,Math.max(pitch,pitch+this.lift))};}
}

// Two fingers: turning, pinching and tilting are told apart, so a twist no longer zooms (the gap between two turning fingers always
// wavers a little) and a pinch no longer turns. Each starts once it's clearly meant; after one has started the others need more.
export class TwoFingers{
  constructor(){this.on=false;}
  start(d,a,y){Object.assign(this,{on:true,d0:d,y0:y,d,a,y,sum:0,zoom:false,turn:false,tilt:false});}
  end(){this.on=false;}
  move(d,a,y){const out={zoom:1,turn:0,tilt:0};if(!this.on){this.start(d,a,y);return out;}let da=a-this.a;if(da>Math.PI)da-=2*Math.PI;if(da<-Math.PI)da+=2*Math.PI;this.sum+=da;
    const any=this.zoom||this.turn||this.tilt,z=Math.abs(Math.log(d/this.d0)),px=Math.abs(this.sum)*d/2;
    if(!this.zoom&&z>(any?.42:.1)&&Math.abs(d-this.d0)>px*1.2){this.zoom=true;this.d=d;}
    if(!this.turn&&Math.abs(this.sum)>(any?.3:.07)&&px>Math.abs(d-this.d0)*.6){this.turn=true;da=0;}
    if(!this.tilt&&Math.abs(y-this.y0)>(any?60:14)){this.tilt=true;this.y=y;}
    if(this.zoom)out.zoom=this.d/d;if(this.turn)out.turn=da;if(this.tilt)out.tilt=y-this.y;this.d=d;this.a=a;this.y=y;return out;}
}
