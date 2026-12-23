// The lake's rules, numbers only (lakePlay.js plays them, test-lake-sim.mjs proves them): a boat that goes by strokes, a cast, a fish on a line, a marshmallow.
import {LK,BOATHOUSE,HIRE,DOCKS,shoreD,isleD,onDock,onLaunch,lakeLocal,lakeItems} from './lakePlan.js';
const PI=Math.PI,cl=(v,a,b)=>Math.max(a,Math.min(b,v)),wrap=a=>((a+PI)%(2*PI)+2*PI)%(2*PI)-PI;
export const BOATS={lk_rowboat:{name:'rowboat',verb:'Row',icon:'🚣',cost:12,half:1.75,T:2.1,on:.42,a:2.5,turn:1.5,seat:[0,.215,-.1],face:PI},
  lk_canoe:{name:'canoe',verb:'Paddle',icon:'🛶',cost:10,half:2.1,T:1.6,on:.52,a:1.9,turn:1.55,seat:[0,.242,-1.2],face:0},
  lk_kayak:{name:'kayak',verb:'Paddle',icon:'🛶',cost:10,half:1.5,T:1.35,on:.5,a:2.4,turn:2.1,seat:[0,-.02,-.14],face:0}};
// boats lying at the private docks: circles down their middles
export const MOORED=lakeItems().filter(i=>i.moor!=null).flatMap(i=>{const big=i.id==='lk_bowrider',L=big?2.7:1.5,r=big?1.35:.75;return [-1,0,1].map(k=>[i.x+Math.sin(i.yaw)*k*L,i.z+Math.cos(i.yaw)*k*L,r]);});
// open water for a hull of half-width r
export function clearAt(x,z,r=.5){if(shoreD(x,z)>-1.2-r*.5||isleD(x,z)<1.4+r||onDock(x,z,r)||onLaunch(x,z,r))return false;const [a,b]=lakeLocal(BOATHOUSE,x,z);if(Math.abs(a)<7.9+r&&b>-8.2&&b<8)return false;return !MOORED.some(m=>Math.hypot(x-m[0],z-m[1])<m[2]+r);}
export class Boat{
  constructor(kind,at){this.kind=kind;this.B=BOATS[kind];this.x=at.x;this.z=at.z;this.yaw=at.yaw;this.v=0;this.w=0;this.ph=0;this.pull=false;this.n=0;this.side=1;this.m=0;this.hitT=0;this.to=null;this.in=[0,0];this.astern=0;this.tries=0;}
  hull(x=this.x,z=this.z,yaw=this.yaw){const s=Math.sin(yaw),c=Math.cos(yaw),h=this.B.half;return [-1,-.5,0,.5,1].map(k=>[x+s*h*k,z+c*h*k]);}
  free(x,z,yaw){return this.hull(x,z,yaw).every(([a,b])=>clearAt(a,b,.42));}
  // where he told it to go: the turn and the strength that take it there
  steer(){const T=this.to;if(!T)return null;const q=T[0],dx=q[0]-this.x,dz=q[1]-this.z,d=Math.hypot(dx,dz),last=T.length===1;if(d<(last?1.1:2.2)){T.shift();if(!T.length){this.to=null;return this.done?(this.done(),[0,0]):[0,0];}return this.steer();}
    const e=wrap(Math.atan2(dx,dz)-this.yaw),t=cl(e*1.6,-1,1);return [Math.abs(e)>.9?0:last&&d<4?(this.v>.8?0:.5):1-Math.abs(t)*.4,t];}
  // power 0..1 (-1 backs up), turn -1..1 (+ = to the left, the way yaw grows)
  step(dt,power=0,turn=0){const B=this.B,a=this.to&&!power&&!turn?this.steer():(this.to=power||turn?null:this.to,null);if(a)[power,turn]=a;else this.tries=0;if(this.astern>0){this.astern-=dt;if(this.to){power=this.tries%2?-1:.7;turn=0;}}   // nose in the reeds: back out, then try again
    const go=Math.abs(power)>.05||Math.abs(turn)>.05;let ev=null;
    if(go||this.ph>0){const p0=this.ph;this.ph+=dt/B.T;if(go)this.in=[power,turn];if(p0<.02)ev='catch';if(this.ph>=1){this.ph=go?this.ph-1:0;this.n++;if(this.kind==='lk_canoe'){const t=this.in[1];if(Math.abs(t)>.25)this.side=t>0?-1:1;else if(this.n%4===0)this.side=-this.side;}else this.side=-this.side;}}
    this.pull=this.ph>0&&this.ph<B.on;const [pw,tn]=this.in;
    if(this.pull){const k=Math.sin(this.ph/B.on*PI)*1.57;this.v+=B.a*k*pw*dt;this.w+=B.turn*k*tn*dt;}
    this.v-=(.3*this.v*Math.abs(this.v)+.14*this.v)*dt;this.w-=this.w*1.5*dt;const y=this.yaw+this.w*dt,x=this.x+Math.sin(y)*this.v*dt,z=this.z+Math.cos(y)*this.v*dt;this.hitT-=dt;
    if(this.free(x,z,y)){this.m+=Math.hypot(x-this.x,z-this.z);this.x=x;this.z=z;this.yaw=y;}
    else if(Math.abs(this.v)>.02&&this.free(x,z,this.yaw)){this.x=x;this.z=z;this.w=0;}                // no room to swing, but room to go
    else if(!this.free(this.x,this.z,this.yaw)){this.x=x;this.z=z;this.yaw=y;}                       // pushing off from a berth: let it out
    else{if(this.free(this.x,this.z,y))this.yaw=y;else{this.w*=-.3;}const hard=Math.abs(this.v)>.35;this.v*=-.3;if(hard&&this.hitT<=0){this.hitT=1;ev='bump';}else if(this.to&&(this.stuck=(this.stuck||0)+dt)>.5){this.stuck=0;this.astern=3.2;if(++this.tries>7)this.to=null;}}
    return ev;}
}
// ---- fishing
export const FISH=[{id:'bluegill',name:'bluegill',lb:[.2,1.1],pull:.25,rate:5,deep:0},{id:'perch',name:'yellow perch',lb:[.3,1.8],pull:.32,rate:4,deep:0},{id:'bass',name:'largemouth bass',lb:[1,8.5],pull:.62,rate:3,deep:1.2},{id:'trout',name:'lake trout',lb:[1.5,11],pull:.66,rate:1.6,deep:2.2},{id:'catfish',name:'channel catfish',lb:[2,19],pull:.78,rate:1.1,deep:2.4},{id:'pike',name:'northern pike',lb:[3,21],pull:.92,rate:.7,deep:1.6}];
export const lenOf=(id,lb)=>({bluegill:.19,perch:.22,bass:.30,trout:.34,catfish:.36,pike:.42})[id]*Math.cbrt(lb/({bluegill:.5,perch:.7,bass:2,trout:3,catfish:4,pike:5})[id])*1.12;
export class Line{
  constructor(rng=Math.random){this.rng=rng;this.state='idle';}
  castTo(x,z,yaw,k){const d=4+k*24;return [x+Math.sin(yaw)*d,z+Math.cos(yaw)*d,d];}
  static wet(x,z){return shoreD(x,z)<-.6&&isleD(x,z)>.6&&!onDock(x,z,.15)&&!onLaunch(x,z,.15);}
  land(x,z,dist,early=1){this.x=x;this.z=z;this.d=dist;this.state=Line.wet(x,z)?'soak':'dry';this.t=0;this.nib=0;this.wait=(4+this.rng()*17)*early;this.dip=0;return this.state;}
  pick(){const deep=Math.min(2.7,-shoreD(this.x,this.z)*.27),L=FISH.map(f=>[f,f.rate*(deep>=f.deep?1:.08)]),s=L.reduce((a,l)=>a+l[1],0);let r=this.rng()*s;for(const [f,w] of L){r-=w;if(r<=0)return f;}return FISH[0];}
  // reel: he is winding. Returns what happened: nibble, bite, missed, empty, snap, off, landed
  step(dt,reel,from){this.t+=dt;if(this.state==='soak'){this.dip=Math.max(0,this.dip-dt*2.4);if(reel){this.d-=1.5*dt;this.move(from);if(this.d<1.6){this.state='idle';return 'empty';}this.wait-=dt*.5;}else this.wait-=dt;
      if(this.wait<2.2&&this.nib<2&&this.rng()<dt*1.6){this.nib++;this.dip=.35;return 'nibble';}if(this.wait<=0){this.state='bite';this.t=0;this.dip=1;const f=this.pick(),q=this.rng();this.fish={...f,w:Math.round((f.lb[0]+(f.lb[1]-f.lb[0])*q*q)*10)/10};return 'bite';}return null;}
    if(this.state==='bite'){this.dip=1;if(this.t>1.5){this.state='soak';this.wait=6+this.rng()*14;this.nib=0;this.fish=null;return 'missed';}return null;}
    if(this.state==='fight'){const f=this.fish,big=(f.w-f.lb[0])/(f.lb[1]-f.lb[0]),P=f.pull*(.75+.45*big)*Math.max(.45,1-this.t/110);   // it tires
      this.runT-=dt;if(this.runT<=0){this.run=!this.run;this.runT=this.run?.8+this.rng()*1.5:1+this.rng()*1.8;this.dir=this.rng()<.5?-1:1;}
      const p=this.run?P:P*.28;this.p=p;this.ten=cl(this.ten+(reel?dt*(p*.92-.13):dt*(p*.22-.55)),0,1.05);this.d+=dt*(reel?-(1.65-p*1.35):p*1.5);this.d=cl(this.d,0,34);this.swim=(this.swim||0)+this.dir*dt*(this.run?.24:.07);
      this.slack=this.ten<.03?this.slack+dt:0;if(this.ten>=1){this.state='idle';return 'snap';}if(this.slack>2.6){this.state='idle';return 'off';}this.move(from);if(this.d<1.3){this.state='landed';return 'landed';}}
    return null;}
  strike(){if(this.state!=='bite')return false;this.state='fight';this.t=0;this.ten=.35;this.slack=0;this.run=true;this.runT=1;this.dir=1;this.swim=0;return true;}
  move(from){const a=Math.atan2(this.x-from[0],this.z-from[1])+(this.state==='fight'?(this.swim-(this.swim0||0)):0);this.swim0=this.state==='fight'?this.swim:0;const x=from[0]+Math.sin(a)*this.d,z=from[1]+Math.cos(a)*this.d;this.x=x;this.z=z;}
}
// ---- a marshmallow on a fork: eight sides, the one turned to the coals browns
export class Mallow{
  constructor(){this.side=new Array(8).fill(0);this.a=0;this.fire=0;}
  step(dt,turn,near){this.a+=turn*dt*2.2;for(let i=0;i<8;i++){const f=Math.max(0,Math.cos(this.a+i/8*2*PI));this.side[i]+=dt*(.012+f*.115)*near*(this.fire>0?4:1);}if(this.fire<=0&&Math.max(...this.side)>1.55){this.fire=1e-3;return 'fire';}if(this.fire>0)this.fire+=dt;return null;}
  verdict(){const s=this.side,m=s.reduce((a,b)=>a+b)/8,u=Math.max(...s)-Math.min(...s);if(this.fire>2||m>1.5)return ['Charcoal. You eat it anyway.',4];if(this.fire>0)return ['Blown out just in time. Crisp outside, liquid inside.',14];if(m<.25)return ['Barely warm. A marshmallow, then.',5];if(u<.42&&m>.5&&m<1.15)return ['Golden all the way round. Perfect.',24];return [m<.5?'Pale, but soft in the middle.':u>.8?'One side black, one side white.':'Nicely browned, a bit uneven.',12];}
}
export {HIRE,DOCKS,LK};
