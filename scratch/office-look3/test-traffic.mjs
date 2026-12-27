// node test-traffic.mjs: the street traffic is modelled vehicles (tools/vehicles/vehicles.py), never box cars. ?q=low, 640x360,
// memory guard (lib.mjs). Checks: every car has a vehicle type; every type that is on the road draws (LOD far); cars near the
// camera switch to the full model; nothing in the traffic group is a hand-made box; taxis and police keep their paint.
// SHOTS=1 saves street pictures of a few of them (out/vehicles/street-*.png).
import {launch,pageUrl} from './lib.mjs';import fs from 'fs';
const W=+process.env.W||(process.env.SHOTS?640:320),b=await launch({w:W,h:W*9/16});let fail=0;const ok=(c,m)=>{console.log((c?'PASS ':'FAIL ')+m);if(!c)fail++;};
await b.open(pageUrl()+'?q=low&capture=1&stream=1&t=11&still=1&shadows=1&post=1');
const J=async js=>JSON.parse(await b.ev(`(async()=>{const g=window.__game;return JSON.stringify(await (async()=>{${js}})())})()`));
let r=await J(`const C=g.cars;for(let i=0;i<40;i++){g.step(.1);await new Promise(r=>setTimeout(r,50));}
  const T=C.types;await Promise.all(Object.values(T).map(d=>d.farP));for(let i=0;i<4;i++)g.step(.1);
  return {n:C.cars.length,typed:C.cars.every(c=>c.type),types:Object.keys(T),stats:C.stats(),
    names:C.group.children.map(m=>m.name).filter(n=>!n.startsWith('car-')),
    taxi:C.cars.filter(c=>c.type==='taxi').map(c=>C.pal(c).body.getHexString()),police:C.cars.filter(c=>c.type==='police').map(c=>C.pal(c).body.getHexString())}`);
console.log('  traffic',JSON.stringify(r.stats));
ok(r.n>=100&&r.typed,`${r.n} cars, each a modelled vehicle type`);ok(r.types.length>=5,'at least five vehicle types on the road: '+r.types.join(', '));
ok(r.names.length===0,'nothing but vehicle models in the traffic group'+(r.names.length?': '+r.names.slice(0,4).join(', '):''));
ok(r.taxi.every(h=>h==='f2b705'),'taxis are yellow');ok(r.police.every(h=>h==='14181f'),'police cruisers are dark');
r=await J(`const C=g.cars,f=C.sim.focus,c=C.cars.filter(c=>c.vis).sort((a,b)=>Math.hypot(a.x-f[0],a.z-f[1])-Math.hypot(b.x-f[0],b.z-f[1]))[0];   /* the nearest: jumping the view far away respawns the traffic */if(!c)return {none:true};const x=c.m.elements[12],z=c.m.elements[14];C.view(x,z);g.step(.05);
  await C.types[c.type].nearP;for(let i=0;i<3;i++)g.step(.02);return {type:c.type,near:c.near,drawn:(C.types[c.type].near||[]).some(m=>m.count>0)}`);
ok(r.near&&r.drawn,`a car next to the camera is its full model (${JSON.stringify(r)})`);
if(process.env.SHOTS){fs.mkdirSync('out/vehicles',{recursive:true});
  for(let k=0;k<4;k++){await J(`const C=g.cars,vs=C.cars.filter(c=>c.vis);const c=vs[(${k}*7)%vs.length];C.paused=true;const x=c.m.elements[12],z=c.m.elements[14];
      g.P.x=x+5;g.P.z=z+5;g.cam.dist=9;g.cam.pitch=.3;g.cam.yaw=Math.atan2(5,5)+.4;C.view(x,z);C.update(0);await C.types[c.type].nearP;C.update(0);
      for(let i=0;i<3;i++)g.step(.02);g.render(.016,true);return 1`);
    await new Promise(r=>setTimeout(r,1500));await J('g.render(.016,true);return 1');await b.shot(`out/vehicles/street-${k}.png`);}}
ok(!b.errors.length,'no page errors'+(b.errors.length?': '+b.errors.slice(0,3).join(' | '):''));
console.log(fail?'FAILED '+fail:'ALL PASS');b.close();process.exit(fail?1:0);
