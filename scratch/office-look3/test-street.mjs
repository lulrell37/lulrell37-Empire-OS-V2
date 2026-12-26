// node test-street.mjs: Blender street furniture (tools/city/street.py, src/street.js) in the game. ?q=low, 640x360, memory guard.
// Checks: signals at every signalled junction leg (pole, arm, heads, ped head), lamps on every lamp spot, shelters at bus stops;
// models load; heads near the camera light exactly one lens each and follow the simulation's light; lamps glow at night; no page errors.
import {launch,pageUrl} from './lib.mjs';
const b=await launch({w:640,h:360});let fail=0;const ok=(c,m)=>{console.log((c?'PASS ':'FAIL ')+m);if(!c)fail++;};
await b.open(pageUrl()+'?q=low&capture=1&stream=1&t=11&still=1');
const J=async js=>JSON.parse(await b.ev(`(async()=>{const g=window.__game;const wait=ms=>new Promise(r=>setTimeout(r,ms));return JSON.stringify(await (async()=>{${js}})())})()`));
let r=await J(`const S=g.streetKit();const P=new Set(S.items.signal_pole.map(i=>i.x+','+i.z)),mast=(S.items.signal_lamp||[]).filter(i=>P.has(i.x+','+i.z)).length;return {mast,counts:S.counts(),signals:g.world.street.signals.length,lamps:g.world.street.lamps.filter(L=>!L.rs).length,stops:g.cars.sim.busStops.length}`);
console.log('  ',JSON.stringify(r));
const c=r.counts;
ok(c.signal_pole>0&&c.signal_pole===c.signal_arm,`${c.signal_pole} signal poles, each with its mast arm`);
ok(c.signal_head>=c.signal_pole,`${c.signal_head} signal heads over the lanes`);
ok(c.ped_head===c.signal_pole,`${c.ped_head} pedestrian heads`);
ok(r.mast>0&&r.mast<=r.signals&&c.street_lamp===r.lamps&&c.signal_lamp===r.mast,`${c.street_lamp} lamps for ${r.lamps} lamp spots, ${r.mast} more on top of signal masts, none on its own pole inside a mast`);   // the masts carry a lamp too since 2026-12-25
{const d=await J(`const S=g.streetKit(),L=g.pools.sets.lamps,at=new Set(L.map(l=>Math.round(l.x*10)+','+Math.round(l.z*10)));const all=[...S.items.street_lamp||[],...S.items.signal_lamp||[]];return {n:all.length,dark:all.filter(l=>!at.has(Math.round((l.x+l.meta.lampDir[0]*2.62)*10)+','+Math.round((l.z+l.meta.lampDir[1]*2.62)*10))).length}`);
ok(d.n>0&&d.dark===0,`every one of the ${d.n} lamps lights the ground under it (${d.dark} dark)`);}   // the masts' lamps went dark when they got a model of their own, 2026-12-26
ok(c.bus_shelter===r.stops&&c.bus_sign===r.stops,`${c.bus_shelter} shelters and signs at ${r.stops} bus stops`);
// put the camera at a signalled junction in the area he's in and let the near models load
r=await J(`const S=g.streetKit();const it=S.items.signal_head.find(i=>!S.areaOf||S.areaOf(i.x,i.z)===S.area)||S.items.signal_head[0];
  for(let k=0;k<200;k++){S.view(it.x,it.z);S.update();await wait(30);if(S.models.signal_head.near&&S.models.street_lamp.far&&S.models.signal_pole.near)break;}
  S.dirty=true;S.update();const st=S.stats();
  const heads=S.heads.filter(([m])=>m.name.includes('near'));let bad=0,n=0,match=0;
  if(heads.length){const L=heads[0][1];for(let i=0;i<L.length;i++){let lit=0;for(const [m] of heads){if(m.instanceColor.array[i*3]>.5)lit++;}
    n++;if(lit!==1)bad++;const want=g.cars.sim.light(L[i].meta.node,L[i].meta.leg);const m=heads.find(([m])=>m.userData.lens===want);if(m&&m[0].instanceColor.array[i*3]>.5)match++;}}
  return {loaded:st.loaded,lensMeshes:heads.length,n,bad,match,area:S.area}`);
console.log('  ',JSON.stringify(r));
ok(r.loaded.signal_head.near>0,`${r.loaded.signal_head.near} signal heads drawn at full detail near the camera`);
ok(r.lensMeshes===3&&r.n>0&&r.bad===0,`each of ${r.n} near heads lights exactly one lens`);
ok(r.match===r.n,`the lit lens follows the traffic simulation (${r.match}/${r.n})`);
r=await J(`const S=g.streetKit();S.night(1);const v=S.glow.map(m=>m.emissiveIntensity);S.night(0);return v`);
ok(r.length>0&&r.every(v=>v>2),`lamps glow at night (${r.join(',')})`);
// brake lights: near cars' tail lamps follow the simulation's brake flag
r=await J(`const C=g.cars;for(let k=0;k<60;k++){g.step(.1);await wait(30);}const out={meshes:0,cars:0,match:0,braking:0};
  for(const d of Object.values(C.types))for(const m of d.near||[]){if(m.userData.paint!=='brake'||!m.count)continue;out.meshes++;}
  const near=C.cars.filter(c=>c.near&&c.vis);out.cars=near.length;out.braking=near.filter(c=>c.brake).length;
  for(const [t,d] of Object.entries(C.types)){const m=(d.near||[]).find(m=>m.userData.paint==='brake');if(!m)continue;const L=near.filter(c=>c.type===t).slice(0,m.count);
    L.forEach((c,i)=>{const v=m.instanceColor.array[i*3];if((v>.9)===!!c.brake)out.match++;});}
  return out`);
console.log('  ',JSON.stringify(r));
ok(r.meshes>0&&r.match===r.cars,`brake lights follow the simulation on ${r.match}/${r.cars} near cars (${r.braking} braking)`);
const errs=b.errors||[];ok(!errs.length,`no page errors${errs.length?': '+errs.slice(0,3).join(' | '):''}`);
await b.close();console.log(fail?`${fail} FAILED`:'ALL PASS');process.exit(fail?1:0);
