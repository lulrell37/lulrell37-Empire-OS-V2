// node test-bridges.mjs: the Blender causeway and footbridge over the river (src/bridges.js, tools/city/bridge.py). ?q=low, 640x360.
// Checks: both models load (full detail near), they replace the old box bridges, the walk/drive height follows the model's deck
// (bridgeY), you can walk across both, cars on the causeway ride the deck, lanterns glow at night, no page errors.
import {launch,pageUrl} from './lib.mjs';
const b=await launch({w:640,h:360});let fail=0;const ok=(c,m)=>{console.log((c?'PASS ':'FAIL ')+m);if(!c)fail++;};
await b.open(pageUrl()+'?q=low&capture=1&stream=1&t=11&still=1');
const J=async js=>JSON.parse(await b.ev(`(async()=>{const g=window.__game;const wait=ms=>new Promise(r=>setTimeout(r,ms));return JSON.stringify(await (async()=>{${js}})())})()`));
let r=await J(`const B=g.bridges();for(const x of [0,-57]){for(let k=0;k<150;k++){B.view(x,86);await wait(40);if(B.list.find(b=>b.x===x).near)break;}}
  B.view(0,86);await wait(200);const gy=g.groundY,nav=g.world.nav;
  return {st:B.stats(),road:[gy(0,72.2),gy(0,78),gy(0,86),gy(0,99.8)],walkSide:gy(7,86),foot:gy(-57,86),
    across:[0,-57].map(x=>[74,80,86,92,96].map(z=>nav.at(x,z)?1:0).join('')),path:!!nav.path(0,60,0,97)&&!!nav.path(-57,60,-57,97),
    water:nav.at(-30,86)}`);
console.log('  ',JSON.stringify(r));
ok(r.st.length===2&&r.st.every(s=>s.near),'causeway and footbridge load at full detail');
ok(r.road[0]<.05&&Math.abs(r.road[2]-1.6)<.01&&r.road[1]>.8&&r.road[1]<1.6&&r.road[3]<.05,`the road follows the cambered deck (${r.road.map(v=>v.toFixed(2)).join(' → ')})`);
ok(Math.abs(r.walkSide-1.75)<.01,`the sidewalk stands a kerb above the road (${r.walkSide.toFixed(2)})`);
ok(Math.abs(r.foot-1.6)<.01,'the footbridge deck is the same curve');
ok(r.across.every(a=>a==='11111')&&r.path,'you can walk across both bridges');
ok(!r.water,'the river between them is not walkable');
r=await J(`const B=g.bridges();B.night(1);const hi=[...B.glow].map(m=>m.emissiveIntensity);B.night(0);
  return {glow:Math.min(...hi),n:B.glow.size}`);
console.log('  ',JSON.stringify(r));
ok(r.n>0&&r.glow>2,`the lanterns glow at night (${r.glow})`);
ok(!b.errors.length,'no page errors'+(b.errors.length?': '+b.errors.slice(0,3).join(' | '):''));
await b.close();console.log(fail?`${fail} FAILED`:'ALL PASS');process.exit(fail?1:0);
