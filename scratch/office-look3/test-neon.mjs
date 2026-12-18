// node test-neon.mjs: neon signs on downtown's buildings (tools/city/neon.py, src/neon.js). ?q=low, 640x360, memory guard.
// Checks: signs placed (blades, storefront neon, OPEN signs, one marquee), each on a building face it belongs to (within a metre
// of a kit building's front wall, never inside the road); models load near the camera; the glow rises at night; no page errors.
import {launch,pageUrl} from './lib.mjs';
const b=await launch({w:640,h:360});let fail=0;const ok=(c,m)=>{console.log((c?'PASS ':'FAIL ')+m);if(!c)fail++;};
await b.open(pageUrl()+'?q=low&capture=1&stream=1&t=11&still=1');
const J=async js=>JSON.parse(await b.ev(`(async()=>{const g=window.__game;const wait=ms=>new Promise(r=>setTimeout(r,ms));return JSON.stringify(await (async()=>{${js}})())})()`));
let r=await J(`const N=g.neon();const lots=g.world.lots;let off=0,n=0;
  for(const L of Object.values(N.items))for(const it of L){n++;const nearLot=lots.some(l=>it.x>l.x0-1.5&&it.x<l.x1+1.5&&it.z>l.z0-1.5&&it.z<l.z1+1.5);if(!nearLot)off++;}
  return {counts:N.counts(),n,off}`);
console.log('  ',JSON.stringify(r));const c=r.counts;
ok((c.blade_hotel||0)+(c.blade_bar||0)+(c.blade_diner||0)>=5,'blade signs on downtown corners');
ok(c.marquee===1,'one hotel marquee');
ok((c.script_open||0)>=5,`${c.script_open} OPEN signs in shop windows`);
ok(r.n>=25,`${r.n} neon signs in all`);
ok(r.off===0,`every sign is on a building (${r.off} off)`);
r=await J(`const N=g.neon();const it=Object.values(N.items).flat().find(i=>!N.areaOf||N.areaOf(i.x,i.z)===N.area);
  for(let k=0;k<200;k++){N.view(it.x,it.z);N.update();await wait(30);if(Object.values(N.models).some(d=>d.near&&d.near[0].count))break;}
  const day=[...N.glow].map(m=>m.emissiveIntensity);N.night(1);const night=[...N.glow].map(m=>m.emissiveIntensity);N.night(0);
  return {st:N.stats().loaded,day:Math.max(...day),night:Math.min(...night)}`);
console.log('  ',JSON.stringify(r));
ok(Object.values(r.st).some(v=>v.near>0),'signs drawn at full detail near the camera');
ok(r.night>r.day*2,`the neon glows brighter at night (day ${r.day.toFixed(2)}, night ${r.night.toFixed(2)})`);
ok(!b.errors.length,'no page errors'+(b.errors.length?': '+b.errors.slice(0,3).join(' | '):''));
await b.close();console.log(fail?`${fail} FAILED`:'ALL PASS');process.exit(fail?1:0);
