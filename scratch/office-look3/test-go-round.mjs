// node test-go-round.mjs : his car left in the lane on many real streets, full traffic, no browser: nobody drives into it, and it doesn't hold the street up for ever
import {buildNet} from './src/roads.js';import {Traffic} from './src/traffic.js';import {overlap} from './src/crashCore.js';
let fails=0;const ok=(c,m)=>{console.log((c?'PASS ':'FAIL ')+m);if(!c)fails++;};
const net=buildNet(),types=[['sedan',4.8,30],['suv',4.85,24],['taxi',4.8,9],['pickup',5.6,11],['van',5.3,9,'delivery'],['boxtruck',7.4,5,'delivery'],['police',4.8,4],['bus',12,3]].map(([id,len,weight,k])=>({id,len,weight,kind:k||(id==='bus'?'bus':'car')}));
const W=o=>o.kind==='bus'?1.28:o.len>7?1.2:o.len>5?1.02:.95;let hits=0,streets=0,passed=0,held=0,worst=[];
const [A,Z]=(process.env.PART||'0/1').split('/').map(Number);
for(let n=A;n<48;n+=Z){let a=n*7919+7;const rnd=()=>{a|=0;a=a+0x6D2B79F5|0;let t=Math.imul(a^a>>>15,1|a);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296;};
  const T=new Traffic(net,{rng:rnd,types,max:160,radius:150});T.hour=11;T.setFocus(25,-3);for(let i=0;i<200;i++)T.step(.05);
  const L=T.cars.filter(c=>!c.path&&c.kind==='car'&&c.e.s1-c.e.s0>55);if(!L.length)continue;const c=L[n%L.length],e=c.e,p=T.pose(e,c.dir,(e.s0+e.s1)/2,T.laneOff(e,c.lane));streets++;const SK=[[0,0],[.7,.06],[-.7,-.06],[1.2,.1],[-1.2,.1],[1.6,-.15]][n%6];p.x+=Math.cos(p.yaw)*SK[0];p.z-=Math.sin(p.yaw)*SK[0];p.yaw+=SK[1];
  T.cars=T.cars.filter(o=>Math.hypot(o.x-p.x,o.z-p.z)>26);T.focus=[p.x,p.z];const s=Math.sin(p.yaw),z=Math.cos(p.yaw),bx={x:p.x,z:p.z,yaw:p.yaw,hl:2.3,hw:.95};
  T.blockers=[{x:p.x,z:p.z,yaw:p.yaw,hl:2.3,hw:.95,car:true,still:true}];const on=new Map(),by=new Map(),behind=new Map();
  for(let i=0;i<1300;i++){T.step(.05);for(const o of T.cars){const dx=o.x-p.x,dz=o.z-p.z;if(dx*dx+dz*dz>400)continue;const f=dx*s+dz*z,h=overlap(bx,{x:o.x,z:o.z,yaw:o.yaw,hl:o.len/2,hw:W(o)});
      if(h&&h.depth>.03){if(!on.has(o.id)){on.set(o.id,1);hits++;worst.push({n,sk:SK[0],id:o.id,kind:o.type&&o.type.id||o.kind,f:+f.toFixed(1),v:+o.v.toFixed(1),depth:+h.depth.toFixed(2),round:o.round&&+o.round.toFixed(1),to:o.roundTo,shift:o.shift&&+o.shift.toFixed(1),path:!!o.path,dy:+(o.yaw-p.yaw).toFixed(2),same:o.e===e&&o.dir===c.dir&&o.lane===c.lane,lanes:e.t.lanes,age:i});}}
      if(o.e===e&&o.dir===c.dir&&!o.path&&o.lane===c.lane){if(f<-4)behind.set(o.id,i);else if(f>5&&behind.has(o.id)){passed++;behind.delete(o.id);}}}}
  for(const o of T.cars)if(o.stuckT>50&&Math.hypot(o.x-p.x,o.z-p.z)<14&&o.e===e){held++;}}
{let near=0;for(let n=0;n<40;n++){let a=n+5;const T=new Traffic(net,{rng:()=>{a=a+0x6D2B79F5|0;let t=Math.imul(a^a>>>15,1|a);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296;},types,max:320,radius:170});T.hour=17;T.setFocus(25,-3);const q=T.cars[n*3],at={x:q.x,z:q.z};T.where=()=>[at];T.focus=null;T.setFocus(at.x,at.z);near+=T.cars.filter(c=>Math.hypot(c.x-at.x,c.z-at.z)<17).length+T.parked.filter(c=>Math.hypot(c.x-at.x,c.z-at.z)<4).length;}ok(near===0,'the streets fill around him without a car appearing on him or his car ('+near+')');}
for(const w of worst.slice(0,14))console.log(JSON.stringify(w));
ok(hits===0,`${streets} streets, 65 s each, square and crooked: his standing car is hit ${hits} times`);ok(passed>streets&&held<=1,`drivers go round it (${passed}); still held up behind it: ${held}`);// rush hour on two-lane streets: the next lane lets a stuck driver in, and nobody scrapes anyone on the way round
{let n2=0,long=0,sum=0,scrapes=new Set();const bx=o=>({x:o.x,z:o.z,yaw:o.yaw,hl:o.len/2,hw:W(o)}),ty=types.filter(t=>t.kind==='car');
 for(let n=A;n<32;n+=Z){let a=n*7919+7;const rnd=()=>{a=a+0x6D2B79F5|0;let t=Math.imul(a^a>>>15,1|a);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296;};
  const T=new Traffic(net,{rng:rnd,types:ty,max:560,radius:170});T.hour=17;T.setFocus(25,-3);for(let i=0;i<200;i++)T.step(.05);
  const L=T.cars.filter(c=>!c.path&&c.e.t.lanes>=2&&c.e.s1-c.e.s0>55);if(!L.length)continue;const c=L[n%L.length],e=c.e,p=T.pose(e,c.dir,(e.s0+e.s1)/2,T.laneOff(e,c.lane));
  T.cars=T.cars.filter(o=>Math.hypot(o.x-p.x,o.z-p.z)>14);T.blockers=[{x:p.x,z:p.z,yaw:p.yaw,hl:2.3,hw:.95,car:true,still:true}];let worst=0;
  for(let i=0;i<1800;i++){T.step(.05);for(const o of T.cars){if(o.why==='blocker')worst=Math.max(worst,o.waitT||0);
    if(o.round)for(const q of T.cars)if(q!==o&&Math.abs(q.x-o.x)+Math.abs(q.z-o.z)<14){const h=overlap(bx(o),bx(q));if(h&&h.depth>.12)scrapes.add(n+':'+o.id+'-'+q.id);}}}
  n2++;sum+=worst;if(worst>60)long++;}
 ok(long===0&&sum/n2<(Z>1?25:20),`rush hour, ${n2} streets: the longest waits behind his car average ${(sum/n2).toFixed(0)} s, over 60 s (more than a red light): ${long}`);
 ok(scrapes.size<=1,`nobody scrapes the car beside him going round (${[...scrapes].join(' ')||'none'})`);}
console.log(fails?fails+' FAILED':'ALL PASS');process.exit(fails?1:0);
