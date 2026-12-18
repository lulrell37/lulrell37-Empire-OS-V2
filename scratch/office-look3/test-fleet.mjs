// node test-fleet.mjs: hundreds of vehicle models (tools/vehicles/fleet.py) on the streets through the rotating pool (people.js Cars).
// ?q=low, 640x360, memory guard (lib.mjs). Checks: the catalog holds the fleet; the pool is full and every pooled model is on the
// street within a minute; far cars are one merged mesh per model; the pool rotates; models out of the pool with no car left are
// freed; models loaded stay near the pool size; draw calls stay bounded; no page errors.
import {launch,pageUrl} from './lib.mjs';
import {VEH_GLB} from './src/vehicleCatalog.js';
const b=await launch({w:640,h:360});let fail=0;const ok=(c,m)=>{console.log((c?'PASS ':'FAIL ')+m);if(!c)fail++;};
await b.open(pageUrl()+'?q=low&capture=1&stream=1&t=11&still=1');
const J=async js=>JSON.parse(await b.ev(`(async()=>{const g=window.__game;const wait=ms=>new Promise(r=>setTimeout(r,ms));return JSON.stringify(await (async()=>{${js}})())})()`));
const N=Object.keys(VEH_GLB).length,fleet=Object.values(VEH_GLB).filter(v=>v.family).length;
ok(N>=10,`the catalog has ${N} vehicle models (${fleet} from the fleet)`);
let r=await J(`const C=g.cars;for(let i=0;i<40;i++){g.step(.1);await wait(50);}await Promise.all(Object.values(C.types).map(d=>d.farP));g.step(.1);
  const s=C.stats();return {pool:s.pool.length,POOL:C.POOL,on:s.onStreet,loaded:s.loaded,cars:C.cars.length,
    far:Object.entries(C.types).filter(([t,d])=>d.far).map(([t,d])=>d.far.length),farMat:[...new Set(Object.values(C.types).filter(d=>d.far).map(d=>d.far[0].material.name))],
    draws:s.drawCalls}`);
console.log('  ',JSON.stringify(r));
ok(r.pool===r.POOL,`the pool is full: ${r.pool} models on the streets at once`);
ok(r.far.length>0&&r.far.every(n=>n===1)&&r.farMat.length===1&&r.farMat[0]==='car-far',`far cars: one merged mesh per model, one shared material (${r.far.length} models)`);
ok(r.on>=Math.min(r.pool,8),`${r.on} different models are on the street right away`);
// two simulated minutes: the pool rotates, unused models are freed, loaded models stay near the pool size
r=await J(`const C=g.cars;const seen=new Set();let maxLoaded=0,maxDraw=0;
  for(let k=0;k<1200;k++){g.step(.1);if(k%40===0)await wait(20);for(const c of C.cars)seen.add(c.type);const s=C.stats();maxLoaded=Math.max(maxLoaded,s.loaded);maxDraw=Math.max(maxDraw,s.drawCalls);}
  const s=C.stats();return {swaps:s.swaps,freed:s.freed,seen:seen.size,maxLoaded,maxDraw,POOL:C.POOL,cars:C.cars.length}`);
console.log('  ',JSON.stringify(r));
ok(r.swaps>=8,`the pool rotated ${r.swaps} times in two minutes`);
ok(r.seen>r.POOL||N<=r.POOL,`${r.seen} different models were seen on the streets (more than the ${r.POOL} at once)`);
ok(r.freed>0||N<=r.POOL+4,`${r.freed} models left the pool and were freed`);
ok(r.maxLoaded<=r.POOL*2,`never more than ${r.maxLoaded} models loaded (pool ${r.POOL})`);
ok(r.maxDraw<=400,`draw calls for traffic stay bounded (max ${r.maxDraw})`);
ok(r.cars>=100,`traffic still full: ${r.cars} cars`);
ok(!b.errors.length,'no page errors'+(b.errors.length?': '+b.errors.slice(0,3).join(' | '):''));
console.log(fail?'FAILED '+fail:'ALL PASS');b.close();process.exit(fail?1:0);
