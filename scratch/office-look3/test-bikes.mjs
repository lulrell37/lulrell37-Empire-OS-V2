// node test-bikes.mjs: motorbikes (tools/vehicles/bikes.py, each with its rider) ride in the downtown traffic as real models.
// ?q=low, 640x360, memory guard (lib.mjs).
import {noPics} from './small-photos.mjs';import {launch,pageUrl} from './lib.mjs';
const b=await launch({w:640,h:360});await noPics(b);let fail=0;const ok=(c,m)=>{console.log((c?'PASS ':'FAIL ')+m);if(!c)fail++;};
await b.open(pageUrl()+'?q=low&capture=1&stream=1&t=11&still=1');
const J=async js=>JSON.parse(await b.ev(`(async()=>{const g=window.__game;return JSON.stringify(await (async()=>{${js}})())})()`));
const r=await J(`const C=g.cars;for(let i=0;i<60;i++){g.step(.1);await new Promise(r=>setTimeout(r,40));}
  await Promise.all(Object.values(C.types).map(d=>d.farP));g.step(.1);
  const bikes=C.sim.cars.filter(x=>x.kind==='bike');
  return {bikes:bikes.length,pool:C.pool.filter(t=>t.kind==='bike').map(t=>t.id),moving:bikes.filter(x=>x.v>1).length,len:bikes.map(x=>+x.len.toFixed(2)),
    drawn:C.group.children.filter(m=>m.name.includes('b_')&&m.count>0).length}`);
console.log(' ',JSON.stringify(r));
ok(r.pool.length>=1,`motorbikes are in the traffic's vehicle set: ${r.pool.join(', ')}`);
ok(r.bikes>=2,`motorbikes on the street: ${r.bikes} (${r.moving} moving)`);
ok(r.len.every(l=>l>1.6&&l<2.6),'each bike is its real length (1.6-2.6 m)');
ok(r.drawn>0,`bike models are drawn (${r.drawn} instanced meshes)`);
ok(!b.errors.length,'no page errors '+b.errors.slice(0,2).join(' | '));
b.close();console.log(fail?'FAILED '+fail:'ALL PASS');process.exit(fail?1:0);
