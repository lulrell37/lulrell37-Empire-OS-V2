// node test-sleep-homes.mjs : the big houses' rooms are built as he goes in and let go when he is in another one (interior.js wake / rest):
// none built at the start, walls, floors, doors and walking map right inside, only one kept, and the memory each costs.
import {launch,pageUrl,availMB} from './lib.mjs';
let fails=0;const ok=(c,m)=>{console.log((c?'PASS ':'FAIL ')+m);if(!c)fails++;};
const b=await launch({w:480,h:270,port:9594}),J=async s=>JSON.parse(await b.ev(`(async()=>{const g=window.__game,P=g.P,H=g.homes,wait=ms=>new Promise(r=>setTimeout(r,ms)),run=async(n,dt=.05)=>{for(let i=0;i<n;i++){g.step(dt);if(i%5===0)await wait(8);}},
 shell=h=>{let n=0,mb=0;for(const f of h.floors)f.group.traverse(o=>{if(!o.isMesh||!/^int:/.test(o.name))return;n++;for(const k in o.geometry.attributes)mb+=o.geometry.attributes[k].array.byteLength/1048576;});return {n,mb:+mb.toFixed(1),doors:h.floors.reduce((a,f)=>a+f.doors.length,0)};};return JSON.stringify(await(async()=>{${s}})()??null);})()`));
try{ok(await b.open(pageUrl()+'?q=low&t=11&capture=1&stream=1&people=0'),'page loads');await b.ev('window.__game.pause(true);1');
const ids=['dion','wayne','mansion','lab','keep','jackie'];
let r=await J(`return ${JSON.stringify(ids)}.map(k=>[k,H[k].asleep,shell(H[k]).n])`);ok(r.every(q=>q[1]&&q[2]===0),'none is built at the start '+JSON.stringify(r));console.log('free',availMB());
for(const [id,trip] of [['dion','dion'],['wayne','wayne'],['mansion','mansion'],['lab',null],['jackie','jackie'],['keep','latveria']]){
 r=await J(`if(P.mode==='home'&&${!!trip})g.setMode('city');${trip?`for(let i=0;i<200;i++){if(g.travel('${trip}'))break;await run(2);}for(let i=0;i<400&&g.busy;i++)await run(1);await run(10);`:''}const t=performance.now();P.home='${id}';g.setMode('home');const ms=Math.round(performance.now()-t),h=H['${id}'];P.x=h.spawn.x;P.z=h.spawn.z;await run(20);
  return {ms,s:shell(h),free:h.nav.free(P.x,P.z),awake:${JSON.stringify(ids)}.filter(k=>!H[k].asleep),stock:shell(h).n&&h.floors.every(f=>f.group.children.some(c=>/^int:/.test(c.name)))}`);
 ok(r.s.n>10&&r.stock&&r.free&&r.awake.length<=2&&r.awake.includes(id),`${id}: built as he goes in ${JSON.stringify(r)}`);console.log('free',availMB());}
r=await J(`g.setMode('city');for(let i=0;i<200;i++){if(g.travel('dion'))break;await run(2);}for(let i=0;i<400&&g.busy;i++)await run(1);const n0=H.dion.asleep;P.home='dion';g.setMode('home');await run(10);return {n0,s:shell(H.dion),awake:${JSON.stringify(ids)}.filter(k=>!H[k].asleep)}`);
ok(r.n0&&r.s.n>10&&r.awake.length===1,'a second visit builds it again, the others are gone '+JSON.stringify(r));
ok(!b.errors.length,'no page errors '+JSON.stringify(b.errors.slice(0,3)));
}catch(e){fails++;console.log('FAIL',String(e).slice(0,300));}finally{b.close();}
console.log(fails?`${fails} FAILED`:'ALL PASS');process.exit(fails?1:0);
