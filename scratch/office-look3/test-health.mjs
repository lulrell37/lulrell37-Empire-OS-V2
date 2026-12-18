// Health and getting hurt (health.js; owner, 2026-12-18: "you should be able to get hit by cars and run over, characters and npcs
// should take damage from anything that should hurt"). Part 1 is the pure logic in node; part 2 (GAME=1) checks it in the city.
import {Health,impactDamage,downFor,HP_MAX,carComing} from './src/health.js';
let fail=0;const ok=(c,m)=>{console.log((c?'PASS ':'FAIL ')+m);if(!c)fail++;};
ok(impactDamage(1)===0,'a nudge under 1.2 m/s does no harm');
// looking before crossing: a car 12 m off at 10 m/s comes through the spot ahead → wait; a parked car, a car past him, or him already in its way → go
{const car={x:0,z:-12,yaw:0,v:10,len:4.5};
ok(carComing(-2.6,0,-1.2,0,[car]),'he waits at the kerb for a car about to pass the spot he would step onto');
ok(!carComing(-2.6,0,-1.2,0,[{...car,v:0}]),'a stopped car does not hold him up');
ok(!carComing(-2.6,0,-1.2,0,[{...car,z:8}]),'a car already past does not hold him up');
ok(!carComing(-.5,0,.9,0,[car]),'already in a car\'s way: he keeps going to get out of it');
ok(!carComing(-2.6,0,-1.2,0,[{...car,z:-60}]),'a car far down the road (more than 2.5 s) does not hold him up');}
ok(impactDamage(8.3)>=40&&impactDamage(8.3)<=60,`30 km/h takes about half: ${impactDamage(8.3)}`);
ok(impactDamage(14)>=HP_MAX,`50 km/h is usually fatal: ${impactDamage(14)}`);
ok(downFor(2)===0&&downFor(10)>5,'slow bump keeps you standing, a real hit knocks you down');
const H=new Health({free:()=>true}),me={x:0,z:3},car={id:1,x:0,z:0,yaw:0,v:8,len:4.4,wid:1.9};
// the car drives at him (+z) and reaches him
for(let i=0;i<40;i++){car.z+=car.v*.05;H.step(.05,[car],[{p:me,kind:'player',r:.42}]);}
const ev=H.events.map(e=>e.kind);
ok(ev.includes('knocked'),'a car at 29 km/h knocks him down: '+ev.join(','));ok(me.hp<70&&me.hp>0,`he is hurt, not dead: ${Math.round(me.hp)}`);
ok(me.z>car.z-car.len/2-1||me.z>4,`thrown along the car's path (z ${me.z.toFixed(1)})`);
// a second car runs over him while he lies there
const car2={id:2,x:me.x,z:me.z-5,yaw:0,v:6,len:4.4,wid:1.9};H.events.length=0;const hp0=me.hp;
for(let i=0;i<30;i++){car2.z+=car2.v*.05;H.step(.05,[car2],[{p:me,kind:'player',r:.42}]);}
ok(H.events.some(e=>e.kind==='runover')&&me.hp<hp0,`run over while down: ${Math.round(hp0)} → ${Math.round(me.hp)}`);
ok(H.events.filter(e=>e.kind==='runover').length===1,'the same car runs over him once, not every frame');
// lying out at 0 → hospital for him, ambulance for a crowd person
const npc={x:0,z:3,name:'Sam'},H2=new Health({free:()=>true}),fast={id:3,x:0,z:0,yaw:0,v:16,len:4.4,wid:1.9};
for(let i=0;i<20;i++){fast.z+=fast.v*.05;H2.step(.05,[fast],[{p:npc,kind:'npc',r:.38}]);}
ok(npc.hp===0&&npc.ko,'58 km/h takes a crowd person to 0');
for(let i=0;i<30*20;i++)H2.step(.05,[],[{p:npc,kind:'npc',r:.38}]);
ok(H2.events.some(e=>e.kind==='ambulance')&&npc.gone>0,'an ambulance takes them away');
for(let i=0;i<200*20;i++)H2.step(.05,[],[{p:npc,kind:'npc',r:.38}]);
ok(!npc.gone&&npc.hp===HP_MAX,'and they are back on the street later, healed');
// get up after a light knock, heal over time
const p3={x:0,z:3},H3=new Health({free:()=>true}),slow={id:4,x:0,z:0,yaw:0,v:5,len:4.4,wid:1.9};
for(let i=0;i<20;i++){slow.z+=slow.v*.05;H3.step(.05,[slow],[{p:p3,kind:'resident',r:.4}]);}
const low=p3.hp;for(let i=0;i<20*20;i++)H3.step(.05,[],[{p:p3,kind:'resident',r:.4}]);
ok(H3.events.some(e=>e.kind==='getup'),'gets back up');ok(p3.hp>low,'health comes back slowly');
// walls stop a throw
const w={x:0,z:3},H4=new Health({free:(x,z)=>z<4}),c4={id:5,x:0,z:0,yaw:0,v:12,len:4.4,wid:1.9};
for(let i=0;i<20;i++){c4.z+=c4.v*.05;H4.step(.05,[c4],[{p:w,kind:'npc',r:.38}]);}ok(w.z<4,'never thrown through a wall');
// a car that isn't moving, or passes beside, hurts nobody
const s={x:3,z:3},H5=new Health({free:()=>true}),c5={id:6,x:0,z:0,yaw:0,v:10,len:4.4,wid:1.9};
for(let i=0;i<30;i++){c5.z+=c5.v*.05;H5.step(.05,[c5,{id:7,x:3,z:3,yaw:0,v:0,len:4,wid:2}],[{p:s,kind:'npc',r:.38}]);}
ok(H5.events.length===0&&s.hp===HP_MAX,'a car passing a lane away, or a parked one, hurts nobody');
// fights
const a={},b={},H6=new Health();H6.fight(a,b,true);ok(b.hp<a.hp&&a.hp<HP_MAX,'a fight hurts the loser more, the winner a little');
if(process.env.GAME!=='1'){console.log(fail?'FAILED '+fail:'ALL PASS');process.exit(fail?1:0);}
// ---- in the city (?q=low, 640x360, memory watchdog in lib.mjs)
const {launch,pageUrl}=await import('./lib.mjs');const br=await launch({w:640,h:360});
try{await br.open(pageUrl()+'?q=low&capture=1&stream=1&still=1');
  const J=async js=>JSON.parse(await br.ev(`(async()=>{const g=window.__game;return JSON.stringify(await (async()=>{${js}})())})()`));
  const r=await J(`const H=g.health,T=g.cars.sim,P=g.P;g.sky.auto=false;g.sky.set(12);await new Promise(r=>setTimeout(r,3000));
    const c=T.cars.find(c=>c.v>4&&!c.path);if(!c)return {none:true};const s=Math.sin(c.yaw),co=Math.cos(c.yaw);
    P.x=c.x+s*3.6;P.z=c.z+co*3.6;P.path=null;const hp0=P.hp??100;const ev=[];const o=H.events.push.bind(H.events);H.events.push=e=>{ev.push(e.kind);return o(e);};
    for(let i=0;i<30;i++){g.step(.05);await new Promise(r=>setTimeout(r,16));}
    return {ev,hp0,hp:P.hp,down:P.downT>0,stopped:c.hitStop>0||c.v<1,cv:c.v};`);
  console.log('  ',JSON.stringify(r));
  ok(r.none||r.ev.some(k=>k==='knocked'||k==='struck'),'a traffic car that reaches him on the road hits him');
  ok(r.none||r.hp<r.hp0,'and he loses health');
  if(process.env.SHOTS==='1'){await br.ev(`(async()=>{const g=window.__game,P=g.P;if(P.downT>0)P.downT=12;g.cam.dist=7;g.cam.pitch=.75;for(let i=0;i<60;i++){g.step(.05);await new Promise(r=>setTimeout(r,30));}})()`);await br.shot('shots/health-hit.png');console.log('  picture shots/health-hit.png');}
}finally{await br.close();}
console.log(fail?'FAILED '+fail:'ALL PASS');process.exit(fail?1:0);
