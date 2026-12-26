// node test-traffic-sim.mjs: the traffic simulation (src/traffic.js) on the real road network, no browser. Downtown for 3 minutes of game
// time: the streets are full, cars queue at red lights and never run one that has been red, nobody drives through the car in front,
// they turn through junctions, parked cars line the streets with parking lanes, buses stop, nothing goes NaN, moving away refills;
// rush hour is full and 3 AM thin, drivers stuck behind slow cars change lanes, they stop for people crossing and honk when held up.
import {buildNet} from './src/roads.js';import {Traffic,LIGHT,flowAt} from './src/traffic.js';
let fail=0;const ok=(c,m)=>{console.log((c?'PASS ':'FAIL ')+m);if(!c)fail++;};
let seed=7;const rnd=()=>((seed=Math.imul(seed^seed>>>15,2654435761)>>>0)/4294967296);
const net=buildNet();
const types=[['sedan',4.8,30],['suv',4.85,24],['taxi',4.8,9],['pickup',5.6,11],['van',5.3,9,'delivery'],['boxtruck',7.4,5,'delivery'],['police',4.8,4],['bus',12,3]].map(([id,len,weight,k])=>({id,len,weight,kind:k||(id==='bus'?'bus':id==='taxi'?'taxi':id==='police'?'police':'car')}));
const T=new Traffic(net,{rng:rnd,types,max:320,radius:230});T.hour=8.2;   // morning rush
T.setFocus(25,-3);
ok(T.cars.length>=150,`streets filled at once around him: ${T.cars.length} cars (target ${T.target()})`);
let deliverSeen=0,movAvg=0,movN=0,redRuns=0,overlaps=0,nan=0,stoppedAtRed=0,turned=0,maxJ=0,busDwell=0;const seenStop=new Set();
const prevPath=new Map();
for(let i=0;i<3600;i++){T.step(.05);
  for(const c of T.cars){if(!isFinite(c.x)||!isFinite(c.z)||!isFinite(c.v))nan++;
    const had=prevPath.get(c.id);
    if(c.path&&!had)turned++;
    // the moment its front is half a metre over the stop line (stopping ON the line is a stop): the light there must not be red (amber may be run when there is no room to stop)
    if(!c.path){const node=T.endNode(c.e,c.dir),front=(T.endS(c.e,c.dir)-c.s)*c.dir-c.len/2-4.6;
      if(c.lastFront>-.5&&front<=-.5&&c.lastFrontE===c.e&&T.sig[node]){const k=T.node[node],lg=k.legs.findIndex(g=>g.e===c.e&&g.atA===(c.dir<0));
        if(lg>=0&&T.light(node,lg)==='r'&&T.light(node,lg,T.time-.5)==='r')redRuns++;}
      c.lastFront=front;c.lastFrontE=c.e;}
    prevPath.set(c.id,!!c.path);if(!c.path){c.lastE=c.e;c.lastDir=c.dir;}
    if(!c.path&&c.v<.2&&c.next&&T.sig[T.endNode(c.e,c.dir)]){const k=T.node[T.endNode(c.e,c.dir)],lg=k.legs.findIndex(g=>g.e===c.e&&g.atA===(c.dir<0));if(lg>=0&&T.light(k.id,lg)==='r')seenStop.add(c.id);}
    if(c.kind==='bus'&&c.dwell>0)busDwell++;if(c.hazard)deliverSeen++;}
  if(i>=1200){movAvg+=T.cars.filter(c=>c.v>1).length/T.cars.length;movN++;}
  maxJ=Math.max(maxJ,T.cars.filter(c=>c.path).length);
  if(i%20===0){const by=new Map();for(const c of T.cars){if(c.path)continue;const k=`${c.e.id}|${c.dir}|${c.lane}`;(by.get(k)||by.set(k,[]).get(k)).push(c);}
    for(const a of by.values()){a.sort((x,y)=>x.s*x.dir-y.s*y.dir);for(let j=1;j<a.length;j++){const g=(a[j].s-a[j-1].s)*a[j].dir-(a[j].len+a[j-1].len)/2;if(g<-.3)overlaps++;}}}}
const st=T.stats();console.log('  after 3 min:',JSON.stringify(st));
ok(nan===0,'no car position or speed went NaN');
ok(st.cars>=150,`still full after 3 minutes: ${st.cars}`);
ok(movAvg/movN>.4,`traffic flows: ${(100*movAvg/movN).toFixed(0)}% of cars moving on average over the last 2 minutes (the rest queue at lights)`);
ok(seenStop.size>=10,`cars stop and wait at red lights: ${seenStop.size} seen waiting`);
ok(redRuns===0,`nobody drives into a junction on a red that was already red (${redRuns})`);
ok(overlaps===0,`no car drives into the one ahead in its lane (${overlaps})`);
ok(turned>200,`cars drive through junctions and turn: ${turned} junction crossings`);
ok(st.parked>=30,`parked cars line the streets with parking lanes: ${st.parked}`);
ok(busDwell>0,'buses pull up and wait at their stops');
ok(deliverSeen>0,`delivery vans double-park with their hazards on to unload (${deliverSeen} van-frames)`);
ok(T.cars.filter(c=>c.kind==='delivery').every(c=>!c.hazard||c.v<.5),'a van unloading stands still');
ok(st.laneChanges>=5,`drivers stuck behind slower cars change lanes: ${st.laneChanges} lane changes`);
{const bad=T.cars.filter(c=>c.shift&&!(Math.abs(c.shift)<4));ok(!bad.length,'lane changes drift over smoothly (never more than a lane at once)');}
// the clock: 3 AM is thin, rush hour full; surplus cars leave at the edge, not in front of him
{const rush=T.target();T.hour=3;const night=T.target();ok(night<rush*.35&&flowAt(8)===1,`3 AM traffic is thin: target ${night} vs ${rush} at rush hour`);
  for(let i=0;i<1200;i++)T.step(.05);ok(T.cars.length<rush*.6,`cars leave as the night thins out: ${T.cars.length} left`);
  const near=T.cars.filter(c=>Math.hypot(c.x-25,c.z+3)<60).length;ok(near>0,`a few still drive past him at night (${near} within 60 m)`);T.hour=8.2;}
// a person in the lane: the car ahead of them stops short and honks if they stay
{const c=T.cars.filter(c=>!c.path&&c.v>2&&(T.endS(c.e,c.dir)-c.s)*c.dir>32).sort((a,b)=>Math.hypot(a.x-25,a.z+3)-Math.hypot(b.x-25,b.z+3))[0];
  if(!c)ok(false,'found a moving car for the crossing test');else{
  const s0=c.s,pt=T.pose(c.e,c.dir,c.s+c.dir*Math.min(24,(T.endS(c.e,c.dir)-c.s)*c.dir-10),T.laneOff(c.e,c.lane));T.peds=[{x:pt.x,z:pt.z}];let minGap=1e9;
  for(let i=0;i<300;i++){T.step(.05);if(c.path||!T.cars.includes(c))break;const d=Math.hypot(pt.x-c.x,pt.z-c.z)-c.len/2;minGap=Math.min(minGap,d);}
  ok(minGap>.8&&c.v<.5,`a car stops for someone crossing in its lane (closest ${minGap.toFixed(1)} m, speed ${c.v.toFixed(1)})`);
  T.peds=[];T.blockers=[{x:pt.x,z:pt.z,r:.5}];const h0=T.honks||0;for(let i=0;i<200;i++)T.step(.05);
  ok((T.honks||0)>h0&&T.events.some(e=>e.kind==='honk'),'held up by him standing in the road, the driver honks');T.blockers=[];}}
T.setFocus(64,142.6);T.step(.05);ok(T.cars.every(c=>Math.hypot(c.x-64,c.z-142.6)<230*1.25),'moving far away rebuilds traffic around the new spot');
// the suburbs are quiet (owner, 2026-12-21: "too much traffic in the suburbs, lower that a lot"): downtown's streets don't count toward them
// sirens in the morning rush: cars pull apart and let them through (2026-12-26: one waited in a queue for good)
{let came=0,hit=0,looks=0,times=[];const seeds=[[6,-3],[60,-40],[-44,20],[100,30],[0,-90],[45,45],[-60,-60],[98,-38]];for(const [x,z] of seeds){const S=new Traffic(T.net,{rng:T.R,types:[...T.types],max:320,radius:230});S.hour=8.2;S.setFocus(x,z);for(let i=0;i<900;i++)S.step(.05);const pt=T.types.find(t=>/police|ambul/.test(t.kind+t.id))||{...T.types.find(t=>t.kind!=='bus'&&t.kind!=='delivery')};const c=S.send(pt,x,z);if(!c){came++;continue;}let t=0;for(;t<1800&&!c.there;t++){S.step(.05);if(t%5===0)for(const o of S.cars)if(o!==c&&!o.path&&!c.path){const dx=o.x-c.x,dz=o.z-c.z,sn=Math.sin(c.yaw),cs=Math.cos(c.yaw),f=Math.abs(dx*sn+dz*cs),l=Math.abs(dx*cs-dz*sn);looks++;if(f<(o.len+c.len)/2-.4&&l<1.7&&Math.abs(Math.cos(o.yaw-c.yaw))>.9)hit++;}}if(c.there){came++;times.push(+(t*.05).toFixed(0));}else times.push('no:'+c.why+' '+c.v.toFixed(1)+' '+Math.hypot(c.goal.x-c.x,c.goal.z-c.z).toFixed(0)+'m');}
  ok(came>=seeds.length-1,'patrol cars get through the rush: '+came+' of '+seeds.length+' ('+times.join(', ')+' s)');ok(hit<40,'and through nobody: '+hit+' of '+looks);}
{const S=new Traffic(T.net,{rng:T.R,types:T.types,max:560,radius:230,allow:(x,z)=>z>100});S.hour=17;S.setFocus(30,150);for(let i=0;i<600;i++)S.step(.05);
  ok(S.cars.length>=2&&S.cars.length<=10,`rush hour in the suburbs: ${S.cars.length} cars moving (was 170)`);ok(S.parked.length<=30,`${S.parked.length} parked at the kerbs`);S.hour=3;ok(S.target()<=3,`3 AM: ${S.target()}`);}
console.log(fail?'FAILED '+fail:'ALL PASS');process.exit(fail?1:0);
