// node test-areas.mjs : the world is separate areas, Sims style (owner, 2026-12-13). Each area loads and is drawn alone (nothing of another
// area drawn, its streamed zones not loaded), nothing can be walked between areas, and travel is a loading screen that puts him at the
// destination's entrance and round-trips back. Since 2026-12-24 the land between them is open and a place's neighbours are drawn with it. Light check only (AGENTS.md rule 5): ?q=low, a small window, state through window.__game,
// and a memory watchdog that kills the browser if it ever grows past WATCH_MB. SHOTS=1 also saves a small screenshot of each area.
import {launch,pageUrl} from './lib.mjs';import fs from 'fs';import {execSync} from 'child_process';
let fails=0;const ok=(c,m)=>{console.log((c?'PASS ':'FAIL ')+m);if(!c)fails++;};
// PART=<area,area> travels only there; PART=home | dion | cave | twice | memory runs that piece; none = all of it (needs a bigger machine)
const PART=process.env.PART||'',ALL=['suburbs','empirewood','chapel','airport','westgate','eastside','trail','university','port','lakeside','fort','beach','latveria','city'],PIECES=['home','dion','cave','twice','memory'];
const on=n=>!PART||PART===n,TRIP=!PART?ALL:PIECES.includes(PART)?[]:PART.split(',');
const WATCH_MB=+process.env.WATCH_MB||3500; // PSS of the test's Chrome processes: ~2.2 GB peak, flat across repeat trips (visiting the five places alone: ~1.55 GB here vs ~1.69 GB on main's build)
const reap=()=>{try{execSync("pkill -f '[u]ser-data-dir=/tmp/chr-look3-9473' || true");}catch{}};reap();process.on('exit',reap); // Chrome's helpers outlive b.close() and would add to the next run's memory
const b=await launch({w:640,h:360,port:9473});
let peakMB=0;globalThis.memMB=()=>{try{return (execSync("for p in $(pgrep -f [u]ser-data-dir=/tmp/chr-look3-9473); do awk '/^Pss:/{print $2}' /proc/$p/smaps_rollup 2>/dev/null; done | awk '{s+=$1} END {print s+0}'").toString().trim()|0)/1024|0}catch{return 0}};
const dog=setInterval(()=>{try{const kb=execSync("for p in $(pgrep -f [u]ser-data-dir=/tmp/chr-look3-9473); do awk '/^Pss:/{print $2}' /proc/$p/smaps_rollup 2>/dev/null; done | awk '{s+=$1} END {print s+0}'").toString().trim()|0;
  peakMB=Math.max(peakMB,kb/1024|0);if(kb/1024>WATCH_MB){console.log(`FAIL memory watchdog: the browser used ${kb/1024|0} MB, stopping`);fails++;b.close();process.exit(1);}}catch{}},1000);
const E=b.ev,J=async js=>JSON.parse(await E(`JSON.stringify((()=>{const g=window.__game;${js}})())`)),JA=async js=>JSON.parse(await E(`(async()=>{const g=window.__game;return JSON.stringify(await (async()=>{${js}})());})()`));
const adv=(n,dt=.1)=>E(`(()=>{for(let i=0;i<${n};i++)window.__game.step(${dt});})()`);
const S0=PART&&TRIP.length&&TRIP[0]!=='suburbs'?TRIP[0]:'city';
ok(await b.open(pageUrl()+'?q=low&capture=1&stream=1&t=12&still=1'+(S0==='city'?'':'&at='+S0)),'page loads (?q=low), no errors '+b.errors.slice(0,2).join(' | '));
await E('window.__game.pause(true);1');
const IDS=await J('return Object.keys(g.AREAS)');console.log('  splitting the world into areas took',await E('window.__game.split.ms'),'ms;',await E('JSON.stringify(window.__game.split.stats)'));ok(IDS.join()==='city,midtown,suburbs,empirewood,chapel,gotham,airport,westgate,eastside,alder,press,stadium,courts,university,trail,port,lakeside,fort,beach,gothcity,savage,marches,latveria','every area: '+IDS.join(', '));
// ---- 1 the start: only the city is drawn
const shown=()=>J(`const v={};for(const gr of g.split.groups()){const a=gr.userData.area;v[a]=(v[a]||false)||gr.visible;}return {v,area:g.area,mode:g.P.mode}`);
let s=await shown();ok(s.area===S0&&s.v[S0]&&['chapel','latveria','gotham','beach'].every(a=>a===S0||S0==='university'&&a==='chapel'||!s.v[a]),'starts in '+S0+', the far places not drawn '+JSON.stringify(s.v));
const counts=await J(`const c={};for(const a of Object.keys(g.AREAS))c[a]=g.split.count(a);return c`);
// the Savage Land and the Marches are walked in their own play modules, which build them when he gets there (test-savage.mjs, test-marches.mjs)
const OWN=['savage','marches'];
for(const a of IDS)if(!OWN.includes(a))ok(counts[a]>5,`${a} has its own meshes (${counts[a]})`);
// nothing visible on screen belongs to another area: every visible mesh in the scene is in the current area or shared
// the shared world (ground, river, far skyline) is not in any area; the city's own buildings are
// ---- 2 the way between areas
// one open country (owner, 2026-12-24: "No barriers at all"): on foot or by road there is a way from anywhere to anywhere
const walks=await J(`const m=g.miniMap,P=[[64,142.6],[-560,-449],[-1026,-761],[940,-2178],[2260,-148],[1070,239.8]],r=[];g.P.mode='city';for(const [x,z] of P){if(Math.hypot(x-g.P.x,z-g.P.z)<20){r.push(true);continue;}m.set({x,z,name:'t'});for(let i=0;i<4000&&!m.line&&!m.none;i++)m.update(.016);r.push(!!m.line);}m.clear();return r`);
ok(walks.every(x=>x),'a way from downtown to every other place, nothing shut '+JSON.stringify(walks));
const entries=await J(`const n=g.world.nav;return Object.entries(g.AREAS).map(([k,a])=>[k,n.at(a.entry.x,a.entry.z)||!!n.nearest(a.entry.x,a.entry.z,3)])`);
for(const [k,v] of entries)if(!OWN.includes(k))ok(v,`${k}: its entrance is on open ground`);
const exits=await J(`const n=g.world.nav;return g.TRAVEL&&window.__game.interactables?null:null`);
// ---- 3 travel to every area alone, and round trip
const go=async id=>{await JA(`const t0=performance.now(),p=g.travel('${id}');for(let i=0;i<700&&g.busy;i++){g.step(.1);await new Promise(r=>setTimeout(r,60));}return Math.round(performance.now()-t0)`).then(ms=>console.log(`  ${id}: ${ms} ms on the loading screen`));};
const at=()=>J(`return {area:g.area,mode:g.P.mode,x:g.P.x,z:g.P.z,busy:g.busy,where:document.getElementById('where').textContent,overlay:getComputedStyle(document.getElementById('areaLoad')).display}`);
const visArea=()=>J(`const v=[];for(const gr of g.split.groups())if(gr.visible&&!v.includes(gr.userData.area))v.push(gr.userData.area);return v`);
const zonesLoaded=a=>E(`window.__stream.areaZones('${a}').filter(z=>z.loaded).length`);
// the loading screen shows the destination's name while it loads
await E(`document.getElementById('areaLoad').style.transition='none';if(${!!process.env.SHOTS})window.__areaWait=()=>new Promise(r=>window.__areaGo=r);1`);await E(`(()=>{window.__game.travel('suburbs');window.__game.step(.1);return 1})()`);
const mid=await J(`const e=document.getElementById('areaLoad');return {shown:getComputedStyle(e).display!=='none',name:e.querySelector('.an').textContent}`);
ok(mid.shown&&/Suburbs/.test(mid.name),'travel shows the loading screen with the destination name: '+mid.name);
if(process.env.SHOTS)await b.shot('out/areas-loading.png');await E(`document.getElementById('areaLoad').style.transition='';window.__areaWait=null;window.__areaGo&&window.__areaGo();1`);
for(let i=0;i<700&&(await E('window.__game.busy'));i++){await adv(1);await new Promise(r=>setTimeout(r,60));}
const SPOTS={suburbs:[64,142.6],empirewood:[-1026,-761],chapel:[-560,-449],gotham:[2260,-148],airport:[-515,265.2],westgate:[-1030,9],eastside:[492.6,-243.8],trail:[-1141,-296],university:[-425,-119.4],port:[1070,239.8],lakeside:[-689.5,535.5],fort:[1192,-1233.6],beach:[236,1549],latveria:[940,-2178],city:[25,-9]};
for(const id of TRIP){if(id!=='suburbs')await go(id);await adv(5);const p=await at(),v=await visArea();
  ok(p.area===id&&!p.busy&&p.overlay==='none','travel to '+id+': arrives, loading screen gone ('+p.where+')');
  ok(Math.hypot(p.x-SPOTS[id][0],p.z-SPOTS[id][1])<4,`${id}: he appears at its entrance (${p.x.toFixed(1)}, ${p.z.toFixed(1)}), no walk`);
  {const near=await J(`return [...g.DRAWN]`);ok(v.includes(id)&&v.every(a=>near.includes(a))&&v.length<=6,`${id}: it and only its neighbours are drawn (${v.join(',')})`);}
  for(const o of IDS)if(o!==id){const n=await zonesLoaded(o);if(n)console.log(`  note: ${o} zones still loaded in ${id}: ${n} (unload after the 3 s grace)`);}
  if(process.env.SHOTS){await E('window.__game.render(.016,true);1');await b.shot(`out/area-${id}.png`);
    await E('(()=>{const g=window.__game;g.cam.dist=150;g.cam.pitch=.32;g.step(.016);g.render(.016,true);return 1})()');await b.shot(`out/area-${id}-wide.png`);await E('(()=>{const g=window.__game;g.cam.dist=34;g.cam.pitch=.95;return 1})()');}}
if(on('home')){
// streamed zones of an area left behind are released after the grace period (photos back to swatches, furniture out)
await go('latveria');await JA(`for(let i=0;i<30;i++){g.step(.25);}return 1`);
const left=await zonesLoaded('city'),here=await E(`window.__stream.areaZones('latveria').length`);
ok(left===0,`after leaving the city its streamed zones are released (${left} still loaded)`);
// home from anywhere = loading screen to his front door; the office's Home goes straight there too
await go('tower');await J(`g.rideUp();return 1`);await JA(`for(let i=0;i<400&&(g.busy||g.P.mode!=='office');i++){g.step(.1);await new Promise(r=>setTimeout(r,60));}for(let i=0;i<20;i++)g.step(.1);return 1`);
ok((await at()).mode==='office','rode up to the office');
// the Home button points the way, it never moves him (owner, 2026-12-23: "Teleportation should not be a thing")
const h0=await at();await E(`document.getElementById('bHome').click();1`);await adv(3);const h=await at(),hw=await J(`const w=g.miniMap.way;return w&&{n:w.name,x:w.x,z:w.z,a:w.area}`);
ok(h.mode==='office'&&Math.hypot(h.x-h0.x,h.z-h0.z)<1&&hw&&hw.n==='Home'&&hw.a==='city'&&Math.hypot(hw.x-75,hw.z-(-61.6))<6,'Home from the office is a waypoint to his penthouse tower, nobody is moved '+JSON.stringify(hw));
}
if(on('dion')){
// the other playable character is only drawn in his own area
await go('empirewood');const dv=await J(`return {dion:g.figs.dion.visible}`);ok(dv.dion,'Dion (at his house) is drawn in Empire Hills');
await go('city');ok(!(await J(`return g.figs.dion.visible`)),'Dion is not drawn in the city');
// no travel signs (owner, 2026-12-24: "the stick out the ground and say locations"), and crossing the bridge on foot loads nothing and moves nobody
ok(!(await J(`return g.interactables().filter(i=>i.k==='exit').length`)),'no travel signs in the city');
const w=await JA(`const el=document.getElementById('areaLoad');let load=0,jump=0;{const c=g.life.s.chars[g.life.s.player];if(c&&c.needs){for(const k in c.needs)c.needs[k]=90;c.empty={};c.faints=0;}}g.setMode('city');const n=g.world.nav,a=n.nearest(0,60,12),c=n.nearest(0,130,12);g.P.x=a[0];g.P.z=a[1];g.step(.05);g.P.path=null;g.walkTo(c[0],c[1],()=>{});let lx=g.P.x,lz=g.P.z;for(let i=0;i<900&&g.P.path&&g.P.path.length;i++){g.step(.05);jump=Math.max(jump,Math.hypot(g.P.x-lx,g.P.z-lz));lx=g.P.x;lz=g.P.z;if(getComputedStyle(el).display!=='none')load++;if(i%40===0)await new Promise(r=>setTimeout(r,5));}return {area:g.area,load,jump:+jump.toFixed(2),z:Math.round(g.P.z),left:g.P.path&&g.P.path.length,act:g.P.act&&Object.keys(g.P.act)}`);
ok(w.area==='suburbs'&&!w.load&&w.jump<1.5,'over the bridge on foot into the suburbs: no loading screen, no jump '+JSON.stringify(w));
}
if(on('cave')){
// back home and in: the Batcave is under Wayne Manor above Gotham (2026-12-22), the lab under the mansion in Empire Hills
await go('cave');let c=await at();ok(c.mode==='cave'&&c.area==='gotham','the Batcave is in Gotham Heights (loading screen from elsewhere)');
await go('wayne');c=await at();ok(c.mode==='city'&&c.area==='gotham','up to Wayne Manor without a loading screen (same area)');
// the phone's Map lists every area and travels from it
const mp=await J(`g.ui.openPhone('map');const L=[...document.querySelectorAll('#phone [data-go]')].map(d=>d.dataset.go);return L`);
ok(['tower','home','wayne','chapel','latveria'].every(k=>mp.includes(k)),'the phone has a Map with every area: '+mp.join(','));
const was=(await at()).area;await E(`document.querySelector('#phone [data-go="latveria"]').click();1`);await adv(1);
ok((await at()).area===was&&await E(`!!(window.__game.miniMap.way&&/Latveria/i.test(window.__game.miniMap.way.name))`),'tapping Latveria on the phone\'s Map sets a waypoint and moves nobody');
// a stranger stranded on a border wall is moved off it (else they'd stand there for good)
ok(await J(`return g.crowd.list.every(p=>g.world.nav.at(p.x,p.z)||!!g.world.nav.nearest(p.x,p.z,2))`),'everyone in the street crowd starts on open ground');
}
if(on('twice')){
// travel can't start twice at once, and a failure never leaves the game locked
const twice=await JA(`const a=g.travel('chapel'),b2=g.travel('suburbs');for(let i=0;i<340&&g.busy;i++){g.step(.1);await new Promise(r=>setTimeout(r,60));}return {area:g.area,b2,busy:g.busy}`);
ok(twice.area==='chapel'&&twice.b2===false&&!twice.busy,'a second travel while one is loading is ignored '+JSON.stringify(twice));
const bad=await JA(`window.__areaWait=()=>{throw new Error('test: area load failed')};let r;try{r=g.travel('cave');for(let i=0;i<400&&g.busy;i++){g.step(.1);await new Promise(r=>setTimeout(r,40));}r=await r;}catch(e){r='threw';}finally{window.__areaWait=null;}return {busy:g.busy,r:String(r),load:getComputedStyle(document.getElementById('areaLoad')).opacity}`);
ok(!bad.busy&&bad.r==='false'&&bad.load==='0','a travel that fails part-way never leaves the game stuck behind the loading screen '+JSON.stringify(bad));
}
if(on('memory')){
// going back and forth doesn't keep adding memory (the area left is freed)
const heap=()=>E('(performance.memory&&performance.memory.usedJSHeapSize/1048576|0)||0');
await go('city');await go('latveria');await go('city');await adv(20);const m0=memMB(),h0=await heap();
for(let r=0;r<3;r++){await go('latveria');await adv(5);await go('suburbs');await adv(5);await go('city');await adv(5);}
await adv(20);const m1=memMB(),h1=await heap();
console.log(`  memory: browser ${m0} -> ${m1} MB, page heap ${h0} -> ${h1} MB after 3 more round trips; peak so far ${peakMB} MB`);
ok(m1-m0<600&&h1-h0<150,'3 more round trips across the map add no lasting memory');
}
console.log(b.errors.length?'errors: '+b.errors.slice(0,3).join(' | '):'no page errors');ok(b.errors.length===0,'no page errors');
clearInterval(dog);b.close();console.log(fails?`${fails} FAILED`:'ALL PASS');process.exit(fails?1:0);
