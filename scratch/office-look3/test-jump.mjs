// LOOK3_DIR=… node test-jump.mjs latveria,beach,… : a place picked (owner, 2026-12-27: no loading screen, no waiting, nothing loaded before he is there). How long until the ground, the things nearest him and
// everything in the circle are there, the longest picture, the page's memory, and pictures at 0, 1, 3 and 6 seconds -> out/jump/<place>-<s>.png . The game runs by itself, as on his phone.
import {launch,pageUrl} from './lib.mjs';import fs from 'fs';fs.mkdirSync('out/jump',{recursive:true});const W=ms=>new Promise(r=>setTimeout(r,ms));let bad=0;const ok=(c,m)=>{if(!c)bad++;console.log((c?'PASS ':'FAIL ')+m);};
const b=await launch({w:640,h:360,port:9624});if(!await b.open(pageUrl()+'?q=low&stream=1&t=13&pic=256&ktx=sim'))throw new Error(b.errors.join('|'));await W(9000);
const mem=async gc=>{if(gc)for(let i=0;i<2;i++){await b.send('HeapProfiler.collectGarbage');await W(150);}const h=(await b.send('Runtime.getHeapUsage')).result||{};return Math.round((h.usedSize+(h.backingStorageSize||0))/1e6);};
console.log('downtown, page',await mem(true),'MB');
for(const to of (process.argv[2]||'latveria').split(',')){const m0=await mem(true);
 await b.ev(`(()=>{const g=__game,t=performance.now(),R=window.__j={frames:0,worst:0,first:0,ground:0,near:0,all:0,cover:0},E=g.AREAS[${JSON.stringify(to)}].entry;g.goArea({mode:'city',x:E.x,z:E.z,yaw:E.yaw});R.area=g.area;R.call=performance.now()-t|0;let last=performance.now(),okN=0,lastT=0;
  const f=()=>{const n=performance.now();R.frames++;R.worst=Math.max(R.worst,n-last)|0;last=n;const e=document.getElementById('areaLoad');if(e&&getComputedStyle(e).display!=='none')R.cover++;const q=g.split.queue||[],own=q.filter(x=>x.userData.area===g.area).length;
   if(!R.ground&&g.DRAWN.has(g.area)&&g.split.groups().some(x=>x.userData.area===g.area&&x.visible)){R.first=R.first||n-t|0;if(!own)R.ground=n-t|0;}
   if(n-lastT>200){lastT=n;if(!R.near&&R.first&&!g.stream.lacking(g.P.x,g.P.z,44)&&!g.fronts().flying)R.near=n-t|0;okN=!R.ground||q.length||g.fronts().busy()||g.stream.onWay||(typeof g.merge==="function"?g.merge():g.merge).todo.size?0:okN+1;if(okN===3&&!R.all)R.all=n-t|0;}
   if(n-t<60000&&!R.all)requestAnimationFrame(f);};requestAnimationFrame(f);return 1})()`);
 const t0=Date.now();let peak=0;for(const s of [0,1,3,6]){const w=s*1000-(Date.now()-t0);if(w>0)await W(w);const at=((Date.now()-t0)/1000).toFixed(1);await b.shot(`out/jump/${to}-${s}.png`);peak=Math.max(peak,await mem());console.log('  picture',s,'asked at',at,'s, taken by',((Date.now()-t0)/1000).toFixed(1));}
 let r;for(let i=0;i<60;i++){r=JSON.parse(await b.ev('JSON.stringify(window.__j)'));peak=Math.max(peak,await mem());if(r.all)break;await W(1000);}
 await W(3000);const m1=await mem(true);r.stand=await b.ev(`JSON.stringify({area:__game.area,onNav:!!__game.world.nav.at(__game.P.x,__game.P.z),y:+__game.HIM.y.toFixed(1)})`);
 ok(r.cover===0&&r.area===to&&r.call<1500,`${to}: there in ${r.call} ms, no screen; first ground ${r.first} ms, all of its ground and buildings ${r.ground} ms, nearest things ${r.near} ms, everything in the circle ${r.all||'over 60000'} ms; longest picture ${r.worst} ms, ${r.frames} pictures; page ${m0} -> peak ${peak} -> ${m1} MB; ${r.stand}`);}
await b.ev(`(()=>{const g=__game,E=g.AREAS.city.entry;g.goArea({mode:'city',x:E.x,z:E.z,yaw:E.yaw});return 1})()`);await W(25000);console.log('back downtown, page',await mem(true),'MB');
ok(!b.errors.length,'no page errors '+b.errors.slice(0,3).join(' | '));await b.close();console.log(bad?bad+' FAILED':'ALL PASS');process.exit(bad?1:0);
