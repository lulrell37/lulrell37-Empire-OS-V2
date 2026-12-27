// Riding (owner, 2026-12-27, the car plan part 4: motorcycles, dirt bikes, quads and scooters: buy, steal, ride, lean, fall off). A bike is one of his cars
// (drive.js moves it); this file is what makes it a bike: he sits on it for everyone to see, hands on the grips and boots on the pegs, it leans
// into a bend as far as the bend needs, he puts a foot down at a stop, and a hard hit throws him off and leaves it lying on its side.
import * as THREE from 'three';
import {gripHand,legOn,footFlat,bodyTurn,hipsOf,openHands} from './contact.js';
import {bikeOf} from './heroList.js';export {bikeOf};
const V=(x=0,y=0,z=0)=>new THREE.Vector3(x,y,z),G=9.81;
export const FALL_V=5.5;   // m/s into something that puts him off it
// how far over it goes for this speed and this turn (radians, + = to its right); a quad stays flat
export function bankFor(v,yawRate,kind){if(kind==='quad')return 0;return Math.max(-.78,Math.min(.78,-Math.atan(v*yawRate/G)));}
// how he sits: forward lean of his back
const LEAN={sport:.72,cafe:.62,dirt:.2,quad:.24,scooter:.02,cruiser:.1,tourer:.0};
export class BikeRide{
  // h: {drive(), P, player(), hurt(n, v), ground(x,z), status}
  constructor(h){this.h=h;this.on=false;this.bank=0;this.yaw=null;this.foot=1;}
  // the spec drive.js steps it with: a slim machine that goes and turns quicker than a car
  static spec(s,b){const q=b.kind==='quad';return {...s,hitLen:q?1.8:2,hitWid:q?1.05:.62,acc:s.acc*(b.kind==='scooter'?.75:1.45),steer:s.steer*1.15};}
  // drive.js place(): the roll of a bike that is being ridden, stood on its stand, or lying where it fell
  roll(b,c,mine,dt){if(b.kind==='quad')return c.fallen?0:0;if(!mine){if(!this.on)this.bank=-.16;return c.fallen?1.36*c.fallen:-.16;}
    const w=this.yaw==null||!dt?0:(((c.yaw-this.yaw+Math.PI)%(2*Math.PI)+2*Math.PI)%(2*Math.PI)-Math.PI)/dt;this.yaw=c.yaw;const want=bankFor(c.v,Math.abs(w)>6?0:w,b.kind);this.bank+=(want-this.bank)*(1-Math.exp(-dt*7));return this.bank;}
  off(){if(!this.on)return;this.on=false;this.yaw=null;const f=this.h.player();if(f){openHands(f);f.rotation.set(0,this.h.P.yaw,0,'XYZ');}}
  // each frame, once his body is posed and the bike stands where it is
  after(dt){this.pose(dt);const D=this.h.drive();if(D.after)D.after();}
  pose(dt){const D=this.h.drive(),c=D.driving&&D.car,who=c&&(D.owner||D.who),b=c&&bikeOf(D.modelOf(who)),m=c&&D.meshes[who];if(!b||!m)return this.off();this.on=true;const f=this.h.player();if(!f)return;
    m.updateMatrixWorld(true);const M=m.matrixWorld,at=(x,y,z)=>V(x,y,z).applyMatrix4(M),dir=(x,y,z)=>V(x,y,z).transformDirection(M);f.visible=!D.hoodCam;f.rotation.copy(m.rotation);f.updateMatrixWorld(true);
    bodyTurn(f,LEAN[b.kind]||0,0,-(LEAN[b.kind]||0)*.75);
    const [sy,sz]=b.seat,h=hipsOf(f);if(!h)return;f.position.add(at(0,sy+.1,sz).sub(h));f.updateMatrixWorld(true);
    // the grips: thumbs in toward the middle, palms over the bar and forward
    const [gx,gy,gz]=b.grip,[fx,fy,fz]=b.foot;for(const [s,k] of [['l',1],['r',-1]]){const palm=dir(0,-.6,.8);gripHand(f,at(k*gx,gy,gz),dir(-k,0,.12),s==='r'?palm:palm.negate(),s);}
    // stopped on two wheels: the left boot on the road
    const still=Math.abs(c.v)<.7&&b.kind!=='quad'&&b.kind!=='scooter'||Math.abs(c.v)<.7&&b.kind==='scooter';this.foot+=((still&&b.kind!=='quad'?0:1)-this.foot)*(1-Math.exp(-dt*7));
    for(const [s,k] of [['l',1],['r',-1]]){let t=at(k*(fx+.01),fy+.09,fz-.03);if(k===1&&this.foot<.995){const d=at(.36,0,sz+.22);d.y=this.h.ground(d.x,d.z)+.09;t=d.lerp(t,this.foot);}
      legOn(f,s,t,at(k*(b.kind==='tourer'||b.kind==='cruiser'?.42:.3),sy+.15,fz+.75));footFlat(f,s,c.yaw,b.kind==='tourer'?.25:0);}}
  // a crash: v = how hard, along n. true = he came off
  fall(v,n){const D=this.h.drive(),P=this.h.P,who=D.owner||D.who,b=D.driving&&bikeOf(D.modelOf(who));if(!b||v<FALL_V)return false;const c=D.car,go=Math.min(12,Math.abs(c.v)*.5+v*.6),x=Math.sin(c.yaw),z=Math.cos(c.yaw);D.getOut({quiet:true});
    const s=D.raw(who);if(s)D.put(who,{...s,fallen:n>=0?1:-1});P.act=null;P.path=null;P.yaw=Math.atan2(-x,-z);P.fly={vx:x*go,vz:z*go,left:.5};this.h.hurt(v);this.h.status('Off the bike!',1800);return true;}
}
