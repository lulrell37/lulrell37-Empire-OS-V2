// The city's wild animals, rules only (wildlife.js draws them): where each kind lives, when it is about, how it feeds, swims, hops off, takes to the air when he
// comes too close and settles again. No three.js here: test-wildlife.mjs runs all of it.
import {LK,shoreAt,shoreD,isleD} from './lakePlan.js';
const TAU=Math.PI*2,cl=(v,a,b)=>Math.max(a,Math.min(b,v)),turn=(a,b)=>((b-a+Math.PI)%TAU+TAU)%TAU-Math.PI;
// near: how close he may come walking (a run or a car scares them from further). peck: seconds between bites. air: cruising height and speed.
export const KINDS={
  pigeon:{near:2.1,walk:.55,peck:[.5,2.6],air:[7,9],size:1,name:'Pigeon',day:[6,20]},
  gull:{near:3.4,walk:.6,peck:[2,7],air:[9,9],size:1,name:'Herring gull',day:[5.5,20.5],swims:true},
  crow:{near:5,walk:.5,peck:[1.2,5],air:[11,9.5],size:1,name:'Crow',day:[6,19.5]},
  goose:{near:2.4,walk:.5,peck:[.8,3],air:[8,11],size:1,name:'Canada goose',day:[6,20],swims:true},
  redhead:{near:3.2,walk:.3,peck:[4,11],air:[6,12],size:1,name:'Redhead duck',day:[5.5,21],swims:true},
  shoveler:{near:3.2,walk:.3,peck:[2,6],air:[6,12],size:1,name:'Northern shoveler',day:[5.5,21],swims:true},
  rabbit:{near:4.6,walk:0,peck:[1,4],size:1,name:'Cottontail rabbit',day:[5,9.5],eve:[16,22.5],hops:true}};
const L=(kind,area,x,z,r,n,on='land')=>({kind,area,x,z,r,n,on});
const lake=(a,d)=>shoreAt(a,d);
// where they are: a flock each. on 'lake': on the water of Lake Serene; 'sky': circling only
export const FLOCKS=[
  L('pigeon','city',19,-13,6,9),L('pigeon','city',-60,-15,6,7),L('pigeon','city',64,30,6,8),L('pigeon','city',-22,-92,7,7),L('pigeon','city',96,-60,6,7),L('pigeon','city',-118,-62,6,6),
  L('pigeon','eastside',486,-238,6,8),L('pigeon','eastside',402,-250,6,6),L('pigeon','press',-150,-312,7,8),L('pigeon','press',-222,-330,7,6),L('pigeon','courts',446,-52,7,7),L('pigeon','alder',360,150,6,6),L('pigeon','gothcity',2000,440,8,8),L('pigeon','port',1040,236,8,6),
  L('crow','city',-224,-140,10,4),L('crow','city',-104,-268,12,4),L('crow','city',240,-134,10,3),L('crow','gotham',2262,-120,16,6),L('crow','gothcity',1900,600,16,6),L('crow','chapel',-575,-430,14,4),L('crow','empirewood',-1030,-700,18,4),L('crow','trail',-1180,-240,16,4),L('crow','fort',1230,-1250,20,4),
  L('gull','beach',250,1604,16,8),L('gull','beach',420,1610,16,7),L('gull','beach',330,1558,9,4),L('gull','port',1090,300,14,6),L('gull','city',30,86,9,6),
  L('goose','lakeside',...lake(-1.62,9),7,6),L('goose','lakeside',...lake(2.2,-13),7,5,'lake'),L('goose','university',-425,-140,14,7),L('goose','suburbs',20,250,14,6),
  L('redhead','lakeside',...lake(-1.05,-14),8,5,'lake'),L('redhead','lakeside',...lake(.7,-16),8,5,'lake'),L('shoveler','lakeside',...lake(-2.4,-12),7,5,'lake'),L('shoveler','lakeside',...lake(3.0,-13),7,4,'lake'),
  L('rabbit','suburbs',40,280,16,3),L('rabbit','suburbs',-90,180,14,3),L('rabbit','empirewood',-1010,-800,18,4),L('rabbit','lakeside',...lake(1.6,22),10,3),L('rabbit','chapel',-545,-420,14,3),L('rabbit','trail',-1160,-200,16,3),L('rabbit','university',-470,-200,14,3),L('rabbit','city',-230,-60,12,3)];
export const SEE=85,CAP=34;
export const awake=(kind,h)=>{const K=KINDS[kind],a=([s,e])=>h>=s&&h<e;return a(K.day)||!!K.eve&&a(K.eve);};
export const onLake=(x,z,m=1.5)=>shoreD(x,z)<-m-1.2&&isleD(x,z)>m;
export class Animal{
  constructor(F,i,h){this.F=F;this.kind=F.kind;this.K=KINDS[F.kind];this.i=i;this.R=h.rand;this.yaw=this.R()*TAU;this.size=.92+this.R()*.16;this.v=0;this.dip=0;this.beat=0;this.flap=0;this.up=0;this.bank=0;this.wait=this.R()*3;this.to=null;this.y=0;this.hop=0;this.state='ground';this.home(h);}
  spot(h){const F=this.F;for(let k=0;k<24;k++){const a=this.R()*TAU,r=Math.sqrt(this.R())*F.r,x=F.x+Math.cos(a)*r,z=F.z+Math.sin(a)*r;if(this.ok(x,z,h))return [x,z];}return null;}
  ok(x,z,h){return this.F.on==='lake'?onLake(x,z):h.free(x,z);}
  home(h){const p=this.spot(h);if(!p){this.gone=true;return;}this.x=p[0];this.z=p[1];this.y=this.floor(h);}
  floor(h){return this.F.on==='lake'?LK.water:h.ground(this.x,this.z);}
  get swim(){return this.F.on==='lake'&&this.state==='ground';}
  // off it goes, away from what scared it
  scare(h,x,z,far=0){if(this.state==='air'||this.state==='run')return false;const a=Math.atan2(this.x-x,this.z-z)+(this.R()-.5)*.9;
    if(this.K.hops){this.state='run';this.runYaw=a;this.runs=1.6+this.R()*1.6;this.dip=0;return true;}
    this.state='air';this.yaw=a;this.t=0;this.v=1.5;this.top=this.K.air[0]*(.7+this.R()*.7);this.stay=5+this.R()*6+far;this.ang=this.R()*TAU;this.dip=0;this.to=null;this.land=null;return true;}
  step(dt,h){if(this.gone)return;const K=this.K;this.wait-=dt;
    if(this.state==='air')return this.fly(dt,h);if(this.state==='run')return this.run(dt,h);
    if(this.swim){this.y=LK.water+Math.sin(h.time*1.3+this.i*2)*.012;this.bank=Math.sin(h.time*1.1+this.i)*.03;}
    // food down, head up again, a few steps on
    if(this.bite!=null){this.bite-=dt;const s=1-cl(this.bite/this.biteLen,0,1);this.dip=Math.sin(Math.min(1,s)*Math.PI)*(K.hops?.6:1);if(this.bite<=0){this.bite=null;this.dip=0;}}
    if(this.to){const dx=this.to[0]-this.x,dz=this.to[1]-this.z,d=Math.hypot(dx,dz),w=turn(this.yaw,Math.atan2(dx,dz));this.yaw+=cl(w,-dt*4,dt*4);const sp=this.swim?.32:K.walk;this.v+=((Math.abs(w)<.9?sp:0)-this.v)*Math.min(1,dt*4);
      const nx=this.x+Math.sin(this.yaw)*this.v*dt,nz=this.z+Math.cos(this.yaw)*this.v*dt;if(d<.12||this.wait<-9||!this.ok(nx,nz,h)){this.to=null;this.v=0;this.wait=K.peck[0]+this.R()*(K.peck[1]-K.peck[0]);}else{this.x=nx;this.z=nz;if(!this.swim)this.y=h.ground(nx,nz);}return;}
    this.v=0;if(this.wait<=0&&this.bite==null){const r=this.R();
      if(K.hops&&r<.3){this.state='run';this.runYaw=this.yaw+(this.R()-.5)*2;this.runs=.34;this.easy=true;return;}
      if(r<.62){this.biteLen=this.bite=K.hops?1.6:(this.swim?1.1:.42+this.R()*.3);this.wait=this.bite+K.peck[0]+this.R()*(K.peck[1]-K.peck[0]);}
      else{const a=this.yaw+(this.R()-.5)*2.4,l=.4+this.R()*(this.swim?5:1.6),x=this.x+Math.sin(a)*l,z=this.z+Math.cos(a)*l;if(!K.hops&&Math.hypot(x-this.F.x,z-this.F.z)<this.F.r&&this.ok(x,z,h)){this.to=[x,z];this.wait=0;}else{const p=!K.hops&&this.spot(h);if(p){this.to=p;this.wait=0;}else this.wait=.5;}}}}
  // a rabbit's bounding run: over the ground in leaps, round what stands in the way, and still again
  run(dt,h){const sp=this.easy?1.5:6.2;this.runs-=dt;this.yaw+=cl(turn(this.yaw,this.runYaw),-dt*9,dt*9);const nx=this.x+Math.sin(this.yaw)*sp*dt,nz=this.z+Math.cos(this.yaw)*sp*dt;
    if(this.ok(nx,nz,h)){this.x=nx;this.z=nz;}else this.runYaw+=.9*(this.i%2?1:-1);this.hop=(this.hop+dt*(this.easy?2.9:3.6))%1;this.y=h.ground(this.x,this.z);
    if(this.runs<=0&&this.hop<.12){this.state='ground';this.hop=0;this.easy=false;this.wait=1+this.R()*4;if(Math.hypot(this.x-this.F.x,this.z-this.F.z)>this.F.r*2.4)this.far=true;}}
  get lift(){return this.state==='run'?Math.sin(this.hop*Math.PI)*(this.easy?.09:.2):0;}
  get tilt(){return this.state==='run'?Math.cos(this.hop*Math.PI)*(this.easy?.16:.34):0;}
  // up, round over the place, then a glide down to a clear spot of its own
  fly(dt,h){const K=this.K,F=this.F,g=F.on==='lake'?LK.water:h.ground(F.x,F.z);this.t+=dt;let sp=K.air[1],Y=g+this.top,want;
    if(this.t>this.stay&&!this.land&&(this.t-this.stay)%1<dt){const p=this.spot(h);if(p&&h.him(p[0],p[1])>K.near*3+3&&awake(this.kind,h.hour))this.land=p;}
    if(this.land){const dx=this.land[0]-this.x,dz=this.land[1]-this.z,d=Math.hypot(dx,dz),fl=F.on==='lake'?LK.water:h.ground(this.land[0],this.land[1]);want=Math.atan2(dx,dz);sp=cl(d*.75,.9,K.air[1]);Y=fl+cl((d-.4)*.42,0,this.top);
      if(d<.35&&this.y-fl<.25){this.x=this.land[0];this.z=this.land[1];this.y=fl;this.state='ground';this.land=null;this.v=0;this.up=0;this.bank=0;this.wait=.6+this.R()*2;return;}
      if(h.him(this.land[0],this.land[1])<K.near*1.5)this.land=null;}
    else{this.ang+=dt*.42;const r=F.r*1.6+9,x=F.x+Math.cos(this.ang+this.i*.5)*r,z=F.z+Math.sin(this.ang+this.i*.5)*r;want=this.t<1.1?this.yaw:Math.atan2(x-this.x,z-this.z);}
    const near=this.land?Math.hypot(this.land[0]-this.x,this.land[1]-this.z):99,w=turn(this.yaw,want),rate=near<9?7:1.7,a=cl(w,-dt*rate,dt*rate);this.yaw+=a;this.bank+=(cl(-w*.5,-.6,.6)-this.bank)*Math.min(1,dt*3);this.v+=(sp-this.v)*Math.min(1,dt*1.8);if(near<9&&Math.abs(w)>.6)this.v*=1-dt*2;
    const climb=cl((Y-this.y)*1.4,-3.2,3.6);this.up+=(climb-this.up)*Math.min(1,dt*5);this.y=Math.max(this.land?Math.min(g,Y):g,this.y+this.up*dt);this.x+=Math.sin(this.yaw)*this.v*dt;this.z+=Math.cos(this.yaw)*this.v*dt;
    // hard strokes going up and just before landing, few and long gliding
    const hard=this.up>.7||near<3?1:this.up<-.6?.12:.5;this.power=(this.power||1)+(hard-(this.power||1))*Math.min(1,dt*4);this.flap+=dt*(this.kind==='pigeon'?7:this.kind==='gull'?2.7:this.kind==='goose'?3.9:this.kind==='crow'?3.6:7.5)*(.75+.35*this.power);this.beat=Math.sin(this.flap*TAU)*(.25+.75*this.power);}
}
// h: {rand, free(x,z), ground(x,z), area, x, z, speed (his, m/s), hour, outside, time, wet}
export class WildSim{
  constructor(rand=Math.random){this.rand=rand;this.live=new Map();this.time=0;this.met=new Set();}
  get all(){const o=[];for(const L of this.live.values())o.push(...L);return o;}
  tick(dt,s){dt=Math.min(dt,.1);this.time+=dt;const h={rand:this.rand,free:s.free,ground:s.ground,hour:s.hour,time:this.time,him:(x,z)=>Math.hypot(x-s.x,z-s.z)};let n=0;
    const want=FLOCKS.map((F,i)=>[i,F,Math.hypot(F.x-s.x,F.z-s.z)]).filter(([,F,d])=>s.outside&&F.area===s.area&&d<SEE+F.r&&(awake(F.kind,s.hour)||this.live.has(FLOCKS.indexOf(F)))).sort((a,b)=>a[2]-b[2]),keep=new Set();
    for(const [i,F] of want){if(n+F.n>CAP)continue;n+=F.n;keep.add(i);if(!this.live.has(i)&&awake(F.kind,s.hour)){const L=[];for(let k=0;k<F.n;k++){const a=new Animal(F,k,h);if(!a.gone)L.push(a);}this.live.set(i,L);}}
    for(const i of [...this.live.keys()])if(!keep.has(i))this.live.delete(i);
    const run=s.speed>2.6,fast=s.speed>7;let took=null;
    for(const [i,L] of this.live){const F=FLOCKS[i],K=KINDS[F.kind],near=K.near*(fast?3.4:run?2:s.speed<.2?.55:1);let hit=false;
      for(const a of L){const d=h.him(a.x,a.z);if(d<near&&a.scare(h,s.x,s.z)){hit=true;}if(d<14&&!this.met.has(F.kind)){this.met.add(F.kind);this.fresh=F.kind;}}
      // one goes, most go
      if(hit){took={kind:F.kind,x:F.x,z:F.z};for(const a of L)if(this.rand()<.8&&h.him(a.x,a.z)<near*4)a.scare(h,s.x,s.z);}
      for(const a of L)a.step(dt,h);}
    return took;}
}
