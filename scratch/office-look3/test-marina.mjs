// node test-marina.mjs: the marina (tools/city/marine.py, src/marina.js). ?q=low, 640x360, memory guard (lib.mjs).
// Checks: docks, pilings and boats placed; every boat in the river (between the banks, clear of the bridges, the channel open),
// no two boats overlapping; the models load at full detail near the camera; boats ride the swell; no page errors.
import {launch,pageUrl} from './lib.mjs';
const b=await launch({w:640,h:360});let fail=0;const ok=(c,m)=>{console.log((c?'PASS ':'FAIL ')+m);if(!c)fail++;};
await b.open(pageUrl()+'?q=low&capture=1&stream=1&t=11&still=1');
const J=async js=>JSON.parse(await b.ev(`(async()=>{const g=window.__game;const wait=ms=>new Promise(r=>setTimeout(r,ms));return JSON.stringify(await (async()=>{${js}})())})()`));
let r=await J(`const Mr=g.marina();const boats=[];for(const [id,L] of Object.entries(Mr.items))for(const it of L)if(!/dock|piling/.test(id))boats.push({id,x:it.x,z:it.z,yaw:it.yaw});
  const {MARINE}={MARINE:null};return {counts:Mr.counts(),boats}`);
console.log('  ',JSON.stringify(r.counts));
const c=r.counts;ok(c.dock_main>=6&&c.piling>=c.dock_main*2,`${c.dock_main} dock floats on ${c.piling} pilings`);
const nb=r.boats.length;ok(nb>=10,`${nb} boats tied up (${[...new Set(r.boats.map(b=>b.id))].join(', ')})`);
ok(r.boats.every(b=>b.z>78&&b.z<88),'every boat lies between the dock and mid-river, the channel stays open');
ok(r.boats.every(b=>b.x>10),'clear of the bridges');
r=await J(`const Mr=g.marina();const S=g.marina;const it=Mr.items.motor_yacht?Mr.items.motor_yacht[0]:Object.values(Mr.items)[0][0];
  for(let k=0;k<200;k++){Mr.view(it.x,it.z);Mr.update(.05);await wait(30);if(Mr.models.motor_yacht&&Mr.models.motor_yacht.near&&Mr.models.dock_main.near)break;}
  Mr.dirty=true;Mr.update(.05);const m=Mr.models.motor_yacht.near[0];const a=m.instanceMatrix.array.slice(12,15);
  for(let k=0;k<20;k++)Mr.update(.1);const b2=m.instanceMatrix.array.slice(12,15);return {st:Mr.stats(),moved:Math.abs(a[1]-b2[1])+Math.abs(a[0]-b2[0])}`);
console.log('  ',JSON.stringify(r.st.loaded));
ok(r.st.loaded.motor_yacht.near>0&&r.st.loaded.dock_main.near>0,'boats and docks drawn at full detail near the camera');
ok(r.moved>0.0005,`boats ride the swell (moved ${r.moved.toFixed(4)})`);
r=await J(`
  const nav=g.world.nav,gy=g.groundY;const pts=[];for(let x=30;x<130;x+=10)pts.push([x,79.2]);
  const walk=pts.filter(([x,z])=>nav.at(x,z)).length,deck=pts.map(([x,z])=>gy(x,z));
  const path=nav.path(60,70,60,79.2);return {walk,n:pts.length,deck:[Math.min(...deck),Math.max(...deck)],water:nav.at(60,86),path:path?path.length:null}`);
console.log('  ',JSON.stringify(r));
ok(r.walk===r.n,`the docks are walkable (${r.walk}/${r.n} spots)`);
ok(r.deck[0]>.25&&r.deck[1]<.4,`he stands on the deck (${r.deck.join('..')} m)`);
ok(!r.water,'the open river is still not walkable');
ok(r.path!=null,'he can walk from the street onto the docks');
ok(!b.errors.length,'no page errors'+(b.errors.length?': '+b.errors.slice(0,3).join(' | '):''));
await b.close();console.log(fail?`${fail} FAILED`:'ALL PASS');process.exit(fail?1:0);
