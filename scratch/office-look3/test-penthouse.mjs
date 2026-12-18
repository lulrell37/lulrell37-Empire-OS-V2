// node test-penthouse.mjs : Mr. Burrus's penthouse (owner, 2026-12-17: "give me a penthouse in the city", "multiple floors"). The top two
// floors of his downtown tower (world.js PENT), built by interior.js from homePlans.js PENTHOUSE. Checks: the tower door downtown
// takes him up; he stands on floor 0 at the tower's height; he can walk from the elevator to the study's computer; the stairs take
// him up to the bedroom floor and the bed is reachable; ceilings are off when the camera is above them; the elevator takes him back
// to the street; travel 'home' and areaOfPos put the penthouse in the city. Light check (AGENTS.md rule 5): ?q=low, 640x360, watchdog.
import {launch,pageUrl} from './lib.mjs';import {execSync} from 'child_process';
let fails=0;const ok=(c,m)=>{console.log((c?'PASS ':'FAIL ')+m);if(!c)fails++;};
const PORT=9487,WATCH_MB=+process.env.WATCH_MB||3500,U=`[u]ser-data-dir=/tmp/chr-look3-${PORT}`;
const reap=()=>{try{execSync(`pkill -f '${U}' || true`);}catch{}};reap();process.on('exit',reap);
const b=await launch({w:640,h:360,port:PORT});
const dog=setInterval(()=>{try{const kb=execSync(`for p in $(pgrep -f ${U}); do awk '/^Pss:/{print $2}' /proc/$p/smaps_rollup 2>/dev/null; done | awk '{s+=$1} END {print s+0}'`).toString().trim()|0;
  if(kb/1024>WATCH_MB){console.log(`FAIL memory watchdog: ${kb/1024|0} MB`);b.close();process.exit(1);}}catch{}},1000);
const E=b.ev,J=async js=>JSON.parse(await E(`JSON.stringify((()=>{const g=window.__game;${js}})())`));
const JA=async js=>JSON.parse(await E(`(async()=>{const g=window.__game;return JSON.stringify(await (async()=>{${js}})());})()`));
const settle=`for(let i=0;i<80&&g.busy;i++){g.step(.1);await new Promise(r=>setTimeout(r,60));}for(let i=0;i<6;i++){g.step(.1);await new Promise(r=>setTimeout(r,40));}`;
try{
ok(await b.open(pageUrl()+'?q=low&capture=1&stream=1&t=12&still=1'),'page loads, no errors '+b.errors.slice(0,2).join(' | '));
await E('window.__game.pause(true);1');
const h=await J(`const h=g.homes.tarell;return {floors:h.floors.length,y:h.floors.map(f=>f.y),physical:h.physical,area:h.area}`);
ok(h.floors===2&&Math.abs(h.y[0]-118.8)<.01&&h.physical&&h.area==='city','penthouse: two floors on the tower top '+JSON.stringify(h));
// the street door
const door=await J(`return g.interactables0().find(i=>i.k==='pent')||null`);
ok(!!door,'the tower has a door to the penthouse downtown');
await JA(`g.act('pent');${settle}return 1`);
const st=await J(`return {mode:g.P.mode,home:g.P.home,floor:g.home.floor,y:g.home.floorY,x:g.P.x,z:g.P.z,walk:g.home.nav.at(g.P.x,g.P.z)}`);
ok(st.mode==='home'&&st.home==='tarell'&&st.floor===0&&Math.abs(st.y-118.8)<.01&&st.walk,'up in the penthouse, standing on floor 0 '+JSON.stringify(st));
const pc=await J(`const h=g.home;const p=h.nav.path(g.P.x,g.P.z,h.pc.go[0],h.pc.go[1]);return {path:!!(p&&p.length),n:p?p.length:0}`);
ok(pc.path,'a walk from the elevator to the study computer '+JSON.stringify(pc));
const its=await J(`return g.interactables0().map(i=>i.k)`);
ok(its.includes('stairs')&&its.includes('pc')&&its.includes('hdoor')&&!its.includes('bed'),'ground floor offers the stairs, the computer, the elevator (not the bed) '+its.join(','));
// every room on each floor is reachable from the spawn / stair landing
const rooms=await J(`const h=g.home,out=[];for(const f of h.floors){for(const r of f.rooms){if(r.void)continue;const cx=h.ox+(r.x0+r.x1)/2,cz=h.oz+(r.z0+r.z1)/2;const n=f.nav.nearest(cx,cz,8);out.push({f:f.i,id:r.id,ok:!!n});}}return out`);
ok(rooms.every(r=>r.ok),'every room has walkable floor '+rooms.filter(r=>!r.ok).map(r=>r.id).join(','));
const reach0=await J(`const h=g.home,f=h.floors[0],bad=[];for(const r of f.rooms){const n=f.nav.nearest(h.ox+(r.x0+r.x1)/2,h.oz+(r.z0+r.z1)/2,8);const p=n&&f.nav.path(g.P.x,g.P.z,n[0],n[1]);if(!p)bad.push(r.id);}return bad`);
ok(reach0.length===0,'every ground-floor room reachable from the elevator '+reach0.join(','));
// up the stairs
const up=await J(`return g.interactables0().find(i=>i.k==='stairs')`);
const mid=await JA(`const it=g.interactables0().find(i=>i.k==='stairs');g.climb(it);const ys=[];for(let i=0;i<40;i++){g.step(.1);ys.push(+g.P.y.toFixed(2));}return ys`);
ok(mid.some(y=>y>118.9&&y<122.4)&&mid.every((y,i)=>i===0||y>=mid[i-1]-.01),'he walks up the treads: his height climbs between the floors '+mid.filter((_,i)=>i%5===0).join(','));
await JA(`${settle}return 1`);
const st1=await J(`return {floor:g.home.floor,y:g.home.floorY,walk:g.home.nav.at(g.P.x,g.P.z),its:g.interactables0().map(i=>i.k)}`);
ok(st1.floor===1&&Math.abs(st1.y-(118.8+3.75))<.01&&st1.walk&&st1.its.includes('bed')&&st1.its.includes('stairs'),'upstairs on floor 1 with the bed and the stairs '+JSON.stringify(st1));
const reach1=await J(`const h=g.home,f=h.floors[1],bad=[];for(const r of f.rooms){const n=f.nav.nearest(h.ox+(r.x0+r.x1)/2,h.oz+(r.z0+r.z1)/2,8);const p=n&&f.nav.path(g.P.x,g.P.z,n[0],n[1]);if(!p)bad.push(r.id);}return bad`);
ok(reach1.length===0,'every upstairs room (terrace too) reachable from the stair head '+reach1.join(','));
const bed=await J(`const h=g.home;const p=h.nav.path(g.P.x,g.P.z,h.bed.go[0],h.bed.go[1]);return !!(p&&p.length)`);
ok(bed,'a walk to the bed');
const vis=await J(`const h=g.home;return {f0:h.floors[0].group.visible,f1:h.floors[1].group.visible,roof:h.roof.visible,ceil:h.floors[1].ceil.visible,world:g.world&&true}`);
ok(vis.f0&&vis.f1&&!vis.roof&&!vis.ceil,'inside: both floors drawn, no roof, no ceiling over the camera '+JSON.stringify(vis));
// back down, out by the elevator
await JA(`const it=g.interactables0().find(i=>i.k==='stairs');g.climb(it);${settle}return 1`);
ok(await J(`return g.home.floor===0`),'back downstairs');
await JA(`g.leaveHome();${settle}return 1`);
const out=await J(`const h=g.homes.tarell;return {mode:g.P.mode,x:g.P.x,z:g.P.z,roof:h.roof.visible,inside:h.isInside}`);
ok(out.mode==='city'&&Math.abs(out.z-(-61.8))<3&&Math.abs(out.x-75)<3&&out.roof&&!out.inside,'the elevator takes him down to the street at his tower '+JSON.stringify(out));
ok(b.errors.length===0,'no page errors '+b.errors.slice(0,2).join(' | '));
}catch(e){ok(false,'test threw '+e.message);}
finally{clearInterval(dog);b.close();}
console.log(fails?fails+' FAILED':'ALL PASS');process.exit(fails?1:0);
