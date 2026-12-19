// node test-levels.mjs : the penthouse stairs by real taps, the level switcher and J.A.R.V.I.S.'s fixed button (owner, 2026-12-19: "i can[’t]
// go upstairs in pent house", "a level switcher like sims", "move the jarvis … fixed point … above the side controls on the right").
// SHOTS=dir saves pictures. Light check (AGENTS.md rule 5): ?q=low, 640x360, the memory guard in lib.mjs.
import {launch,pageUrl} from './lib.mjs';import fs from 'fs';
let fails=0;const ok=(c,m)=>{console.log((c?'PASS ':'FAIL ')+m);if(!c)fails++;};
const b=await launch({w:640,h:360,port:9493}),E=b.ev;
const JA=async js=>JSON.parse(await E(`(async()=>{const g=window.__game;return JSON.stringify(await (async()=>{${js}})()??null);})()`));
const run=n=>`for(let i=0;i<${n};i++){g.step(.1);if(i%5===0)await new Promise(r=>setTimeout(r,20));}`;
const arrive=`for(let i=0;i<400&&(g.P.path||g.busy||g.P.climb);i++){g.step(.1);if(i%5===0)await new Promise(r=>setTimeout(r,15));}`;
const look=`for(let i=0;i<30;i++)g.step(.05);g.render(.1,true);g.camera.updateMatrixWorld();`;
const shot=async n=>{if(!process.env.SHOTS)return;fs.mkdirSync(process.env.SHOTS,{recursive:true});await E('window.__game.render(.1,true);1');await b.shot(process.env.SHOTS+'/'+n+'.png');};
try{
ok(await b.open(pageUrl()+'?q=low&capture=1&stream=1&t=12&still=1'),'page loads '+b.errors.slice(0,2).join(' | '));
await E('window.__game.pause(true);1');
ok(await JA(`${run(2)}return !document.getElementById('levels').hidden&&document.getElementById('lvUp').disabled&&document.getElementById('lvN').textContent==='1'`),'the level switcher is there out in the city too, at 1 with nowhere to switch to');
await JA(`g.act('pent');${run(30)}`);
const home=`g.home.setFloor(0);g.P.path=null;g.P.x=g.home.spawn.x;g.P.z=g.home.spawn.z;g.snapCam();`;
// a tap on each part of the flight, from where the camera really stands (over him, at the foot of the stairs)
for(const u of [.15,.35,.55,.75,.95]){
  const r=await JA(`${home}const s=g.home.stairPoints().find(s=>s.floor===0);const n=g.home.nav.nearest(s.go[0]-2.5,s.go[1]-2,6);g.P.x=n[0];g.P.z=n[1];g.snapCam();${look}
    const [a,c]=s.flight,p=g.project(a[0]+(c[0]-a[0])*${u},a[2]+(c[2]-a[2])*${u},a[1]+(c[1]-a[1])*${u});g.tap(p.x,p.y);${arrive}${run(3)}
    return {n,go:s.go,at:g.home.floors[0].nav.at(...s.go),spawnPath:!!g.home.floors[0].nav.path(g.home.spawn.x,g.home.spawn.z,...s.go),floor:g.home.floor,y:+g.P.y.toFixed(2),on:p.x>0&&p.x<640&&p.y>0&&p.y<360}`);
  ok(r.on&&r.floor===1&&Math.abs(r.y-122.55)<.02,`a tap ${u*100|0}% of the way up the treads takes him upstairs `+JSON.stringify(r));}
// down again by a tap on the flight from upstairs
{const r=await JA(`${look}const s=g.home.stairPoints().find(s=>s.floor===1),[a,c]=s.flight,p=g.project(a[0]+(c[0]-a[0])*.5,a[2]+(c[2]-a[2])*.5,a[1]+(c[1]-a[1])*.5);g.tap(p.x,p.y);${arrive}return {floor:g.home.floor,walk:g.home.nav.at(g.P.x,g.P.z)}`);ok(r.floor===0&&r.walk,'a tap on the flight from upstairs takes him down '+JSON.stringify(r));}
// the switcher
const ui=`(()=>{const v=document.getElementById('levels');return {hidden:v.hidden,n:document.getElementById('lvN').textContent,away:v.classList.contains('away'),up:document.getElementById('lvUp').disabled,dn:document.getElementById('lvDn').disabled,cur:g.home.floor,view:g.home.viewFloor,f1:g.home.floors[1].group.visible,me:g.player.visible};})()`;
let r=await JA(`${home}${run(3)}return ${ui}`);
ok(!r.hidden&&r.n==='1'&&!r.away&&r.dn&&!r.up&&!r.f1,'at home: level 1 shown, up enabled, down off '+JSON.stringify(r));await shot('level1');
r=await JA(`document.getElementById('lvUp').click();${look}return {...${ui},ty:g.cam.ty,y:g.P.y}`);
ok(r.n==='2'&&r.away&&r.f1&&r.cur===0&&Math.abs(r.ty-123.55)<.02&&Math.abs(r.y-118.8)<.02,'▲ shows level 2; he stays on 1 '+JSON.stringify(r));await shot('level2-from-1');
// a tap on the floor up there: he takes the stairs and walks to the spot
r=await JA(`const f=g.home.floors[1],rm=f.rooms.find(q=>q.id==='hall'||q.id==='lounge')||f.rooms.find(q=>!q.void),n=f.nav.nearest(g.home.ox+(rm.x0+rm.x1)/2,g.home.oz+(rm.z0+rm.z1)/2,8);
  g.cam.loose=true;g.cam.px=n[0];g.cam.pz=n[1];${look}const p=g.project(n[0],f.y+.05,n[1]);const its=g.interactables(1).length;g.tap(p.x,p.y);const pie=g.pie.open;if(pie)g.pie.close();${arrive}return {room:rm.id,pie,floor:g.home.floor,view:g.home.viewFloor,d:+Math.hypot(g.P.x-n[0],g.P.z-n[1]).toFixed(2),its}`);
ok(r.floor===1&&r.view===1&&r.d<1.5,'a tap on level 2 walks him up and over to it '+JSON.stringify(r));
// the bed from downstairs: look up, use it
r=await JA(`${home}g.home.setView(1);${run(2)}const it=g.interactables(1).find(i=>i.k==='bed');g.hitThing(it);const open=g.pie.open;const bt=document.querySelector('#pie .pb');if(open&&bt)bt.click();${arrive}return {open,floor:g.home.floor,d:+Math.hypot(g.P.x-it.x,g.P.z-it.z).toFixed(2)}`);
ok(r.open&&r.floor===1&&r.d<3.5,'the bed picked from downstairs: its menu opens, then he goes up to it '+JSON.stringify(r));
await JA(`${run(120)}`);
r=await JA(`g.home.setFloor(1);${run(2)}document.getElementById('lvDn').click();${run(3)}return ${ui}`);
ok(r.n==='1'&&r.away&&!r.f1&&!r.me&&r.cur===1,'▼ from upstairs shows level 1 without him floating over it '+JSON.stringify(r));
r=await JA(`document.getElementById('rC').click();${run(3)}return ${ui}`);ok(r.n==='2'&&!r.away&&r.me,'◎ is back on his floor '+JSON.stringify(r));
// layout: J.A.R.V.I.S. over the camera controls, the same spot in and out of the house, everything on screen at each size
const spots={};for(const [w,h] of [[640,360],[780,360],[1280,800],[800,1280]]){await b.send('Emulation.setDeviceMetricsOverride',{width:w,height:h,deviceScaleFactor:1,mobile:false});
  const q=await JA(`await new Promise(r=>setTimeout(r,250));const R=i=>{const r=document.getElementById(i).getBoundingClientRect();return [r.left,r.top,r.right,r.bottom].map(Math.round)};return {j:R('bJarvis'),s:R('side'),l:R('levels'),top:R('dock')}`);
  ok(q.j[3]<=q.s[1]&&q.s[3]<=q.l[1]&&q.l[3]<=h&&q.j[1]>=q.top[3]&&q.j[0]>w*.7&&q.j[2]<=w,`${w}x${h}: J.A.R.V.I.S. above the controls, levels below, all on screen `+JSON.stringify(q));spots[w+'x'+h]=q.j;}
await b.send('Emulation.setDeviceMetricsOverride',{width:640,height:360,deviceScaleFactor:1,mobile:false});await shot('upstairs');
r=await JA(`g.leaveHome();${run(30)}const r=document.getElementById('bJarvis').getBoundingClientRect();return {h:!document.getElementById('levels').hidden&&document.getElementById('lvUp').disabled,j:[Math.round(r.left),Math.round(r.top)]}`);
ok(r.h&&r.j[0]===spots['640x360'][0]&&r.j[1]===spots['640x360'][1],'outside: the switcher stays, at one level, and J.A.R.V.I.S. has not moved '+JSON.stringify(r));await shot('city');
ok(b.errors.length===0,'no page errors '+b.errors.slice(0,2).join(' | '));
}catch(e){ok(false,'test threw '+(e.stack||e));}finally{b.close();}
console.log(fails?fails+' FAILED':'ALL PASS');process.exit(fails?1:0);
