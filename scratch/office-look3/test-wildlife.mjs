// The wild animals' rules: they live where they should, feed, never walk into things, take off when he comes, and come back down.
import {WildSim,FLOCKS,KINDS,awake,onLake,CAP} from './src/wildSim.js';import {AREAS} from './src/areas.js';import {lakesideY,LK} from './src/lakePlan.js';
let bad=0,n=0;const ok=(k,m)=>{n++;if(!k){bad++;console.log('FAIL',m);}};let q=7;const rand=()=>(q=(q*16807)%2147483647)/2147483647;
for(const F of FLOCKS){const A=AREAS[F.area];ok(A,'area '+F.area);if(A){const [a,b,c,d]=A.box,m=90;ok(F.x>a-m&&F.x<c+m&&F.z>b-m&&F.z<d+m,`${F.kind} in ${F.area} at ${F.x|0},${F.z|0}`);}ok(KINDS[F.kind],F.kind);ok(F.n<=CAP,'size');}
for(const k in KINDS)ok(FLOCKS.some(F=>F.kind===k),k+' lives somewhere');
ok(!awake('pigeon',2)&&awake('pigeon',12)&&awake('rabbit',19)&&!awake('rabbit',13),'hours');
const wall=(x,z)=>Math.hypot(x-FLOCKS[0].x-3,z-FLOCKS[0].z)>1.2;
for(const F of FLOCKS){const S=new WildSim(rand),lk=F.area==='lakeside',s={area:F.area,x:F.x+40,z:F.z,speed:0,hour:F.kind==='rabbit'?18:12,outside:true,free:(x,z)=>wall(x,z)&&(!lk||!onLake(x,z,-1)),ground:(x,z)=>lk?lakesideY(x,z):0},tag=`${F.kind} ${F.area} ${F.x|0}`,mine=()=>S.live.get(FLOCKS.indexOf(F))||[];
  S.tick(.05,s);const L0=mine().length;ok(L0>=Math.min(F.n,3),`${tag}: ${L0} of ${F.n} there`);let bites=0,moved=0,inWall=0,was=mine().map(a=>[a.x,a.z]);
  for(let t=0;t<600;t++){S.tick(.05,s);for(const a of mine()){if(a.dip>.5)bites++;if(a.state==='ground'&&!a.swim&&!s.free(a.x,a.z))inWall++;if(!isFinite(a.x+a.y+a.z+a.yaw))ok(false,tag+' lost');}}
  mine().forEach((a,i)=>{if(was[i]&&Math.hypot(a.x-was[i][0],a.z-was[i][1])>.2)moved++;});ok(bites>0,tag+' feeds');ok(moved>0,tag+' moves');ok(!inWall,tag+' in a wall');
  // he runs in
  const a0=mine()[0];s.x=a0.x+.8;s.z=a0.z;s.speed=5;S.tick(.05,s);const st=mine().filter(a=>a.state!=='ground').length;ok(st>0,tag+' takes off');let top=0;for(let t=0;t<70;t++){S.tick(.05,s);for(const a of mine())top=Math.max(top,a.y-s.ground(a.x,a.z));}
  if(!KINDS[F.kind].hops)ok(top>2.5,`${tag} climbs ${top.toFixed(1)}`);s.x+=45;s.speed=0;let last=-1;for(let t=0;t<900;t++){S.tick(.05,s);if(mine().every(a=>a.state==='ground')){last=t;break;}}ok(last>=0,`${tag} settles (${mine().filter(a=>a.state==='air').length} still up)`);
  for(const a of mine()){const f=F.on==='lake'?LK.water:s.ground(a.x,a.z);ok(Math.abs(a.y-f)<.05,`${tag} on the ground ${(a.y-f).toFixed(2)}`);}
  s.outside=false;S.tick(.05,s);ok(!S.all.length,tag+' gone indoors');}
{const S=new WildSim(rand);let m=0;for(let x=-200;x<200;x+=20){S.tick(.1,{area:'city',x,z:-20,speed:0,hour:12,outside:true,free:()=>true,ground:()=>0});m=Math.max(m,S.all.length);}ok(m<=CAP&&m>5,'never too many '+m);}
console.log(bad?`${bad} FAILED of ${n}`:`ALL PASS (${n})`);process.exit(bad?1:0);
