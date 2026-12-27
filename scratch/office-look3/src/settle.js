// Nobody jumps (owner, 2026-12-27: "anything else you see that doesnt have an naimation that should"). Sitting down, getting into a bed, stepping up to a stove, off a boat, standing up
// again: dozens of places simply put the person there. Where they ARE changes at once, as every rule expects; the body seen is brought there in the time a step takes, turning as
// it comes. One place for everybody (rigged.js setPose): him, the family, the office, the people of the street.
const wrap=a=>Math.atan2(Math.sin(a),Math.cos(a)),ease=u=>u*u*u*(u*(u*6-15)+10);
export const REACH=3.4,RISE=1.35;   // further than this is another place, not a step
export class Settle{
  constructor(){this.l=null;this.s=null;}
  // each time the body is posed: at = {x,y,z,yaw,seen,key,placed}. Gives what is left of the way: null, or {x,y,z,yaw} to be added, and w: still stepping
  step(at,dt,moving=false,speed=0){const l=this.l;if(this.s){this.s.t+=dt;if(this.s.t>=this.s.T)this.s=null;}
    if(!l||l.key!==at.key||!at.seen||!l.seen||at.placed||l.placed){if(!l||l.key!==at.key||at.placed||!at.seen)this.s=null;this.l={...at,v:0};return this.now();}
    const dx=at.x-l.x,dy=at.y-l.y,dz=at.z-l.z,d=Math.hypot(dx,dz),a=wrap(at.yaw-l.yaw),far=d>REACH||Math.abs(dy)>RISE;
    if(far)this.s=null;
    // a jump: far more than the last picture's travel, or than his own pace accounts for
    else if(d>.16+l.v*dt*2.2+(moving?speed*dt*1.8:0)||Math.abs(dy)>.22&&!moving||!moving&&Math.abs(a)>.8){const o=this.now()||{x:0,y:0,z:0,yaw:0},x=o.x-dx,y=o.y-dy,z=o.z-dz,q=Math.hypot(x,z),yaw=wrap(o.yaw-a);
      this.s={x,y,z,yaw,t:0,T:Math.min(1.25,Math.max(.32,.26+q*.36+Math.abs(y)*.55+Math.abs(yaw)*.08)),q};}
    this.l={...at,v:dt>0?d/dt:l.v};return this.now();}
  now(){const s=this.s;if(!s)return null;const k=1-ease(Math.min(1,s.t/s.T));return {x:s.x*k,y:s.y*k,z:s.z*k,yaw:s.yaw*k,w:s.q>.55&&s.t<s.T*.8,v:s.q/s.T};}
}
