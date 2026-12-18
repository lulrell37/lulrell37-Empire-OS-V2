// node test-compare.mjs: the same model from the same camera, Blender's render next to the game (owner, 2026-12-18: "give me side by side
// blender and in game so i can see the difference"). The game camera copies Blender's preview camera exactly: its direction, lens
// (vertical field of view) and distance rule (common.py render_preview for vehicles, homekit.py preview for homes). Game drawn as his
// tablet sees it (shadows and the post stack on), in the light ?q=low texture mode this 8 GB machine needs, 640x360, memory guard.
// One subject per run (ONLY=sedan, ONLY=colonial) so each starts with a fresh browser. Writes out/compare/<name>-game.png; compare.sh puts them beside the Blender pictures.
import {launch,pageUrl} from './lib.mjs';import fs from 'fs';
import {VEH_GLB} from './src/vehicleCatalog.js';import {HOME_GLB} from './src/homeCatalog.js';
fs.mkdirSync('out/compare',{recursive:true});
const b=await launch({w:640,h:360});let fail=0;const ok=(c,m)=>{console.log((c?'PASS ':'FAIL ')+m);if(!c)fail++;};
await b.open(pageUrl()+'?q=low&capture=1&stream=1&t=11&still=1&shadows=1&post=1');
const hideUi=`for(const el of document.querySelectorAll('body *'))if(el.tagName!=='CANVAS'&&!el.querySelector('canvas'))el.style.visibility='hidden';`;
const J=async js=>JSON.parse(await b.ev(`(async()=>{const g=window.__game;const wait=ms=>new Promise(r=>setTimeout(r,ms));return JSON.stringify(await (async()=>{${js}})())})()`));
// camera from Blender's rules: dir in Blender axes (x, -y front, z up) -> game local (x, z, -y), turned by the model's yaw
const camJs=(dir,fovV,distK)=>`const d=[${dir[0]},${dir[2]},${-dir[1]}],l=Math.hypot(...d);const co=Math.cos(yaw),si=Math.sin(yaw);
  const w=[(d[0]*co+d[2]*si)/l,d[1]/l,(-d[0]*si+d[2]*co)/l];const dist=rad/Math.sin(${distK.fov}*Math.PI/360)*${distK.k};
  g.camera.fov=${fovV};g.camera.updateProjectionMatrix();window.__shotCam=[cx+w[0]*dist,cy+w[1]*dist,cz+w[2]*dist,cx,cy,cz];`;
const ONLY=process.env.ONLY||'sedan';let r;
if(ONLY==='sedan'){
// ---- the sedan: a parked one near the start, painted the white of the Blender preview
const S=VEH_GLB.sedan.size,rc=Math.hypot(...S)/2;
r=await J(`const C=g.cars;for(let i=0;i<20;i++){g.step(.05);await wait(30);}C.paused=true;const f=C.sim.focus;
  const c=C.sim.parked.filter(c=>c.type==='sedan').sort((a,b)=>Math.hypot(a.x-f[0],a.z-f[1])-Math.hypot(b.x-f[0],b.z-f[1]))[0];if(!c)return {none:true};
  g.P.x=c.x+40;g.P.z=c.z+40;const yaw=c.yaw,rad=${rc},cx=c.x,cy=${S[1]/2},cz=c.z;${camJs([-0.75,-1.0,0.32],39.6,{fov:39.6,k:.95*.82})}
  C.view(c.x,c.z);C.update(0);C.pal(c).body.setRGB(.82,.82,.82);C.update(0);await C.types.sedan.nearP;for(let i=0;i<6;i++){g.step(.02);await wait(200);}C.view(c.x,c.z);C.pal(c).body.setRGB(.82,.82,.82);C.update(0);
  g.render(.016,true);await wait(1500);C.view(c.x,c.z);C.update(0);g.render(.016,true);return {at:[c.x,c.z],near:c.near,post:g.post(),cam:C.cam,same:C.sim.parked.includes(c),focus:C.sim.focus,types:Object.keys(C.types),nearMeshes:(C.types.sedan.near||[]).map(m=>m.count)}`);
ok(r.near,'a parked sedan framed with Blender\'s camera, full model '+JSON.stringify(r));await b.ev(hideUi+'1');await b.shot('out/compare/sedan-game.png');}
if(ONLY==='colonial'){
// ---- the colonial house in the suburbs
r=await J(`window.__shotCam=null;g.travel('suburbs');for(let i=0;i<60;i++){g.step(.05);await wait(60);}
  const it=g.world.homes.glb.items.find(i=>i.id==='colonial');if(!it)return {none:true};const E=it.m.elements;
  g.P.x=it.x+60;g.P.z=it.z+60;const yaw=Math.atan2(E[8],E[0]),sz=${JSON.stringify(HOME_GLB.colonial.size)},rad=Math.hypot(...sz)/2,cx=it.x,cy=sz[1]/2,cz=it.z;
  ${camJs([-0.9,-0.8,0.42],35.0,{fov:54.4,k:1.2*.8})}for(let i=0;i<40;i++){g.step(.05);await wait(80);}g.render(.016,true);await wait(2500);g.render(.016,true);
  return {at:[it.x,it.z],yaw,near:g.world.homes.glb.stats().colonial}`);
ok(!r.none,'the colonial framed with Blender\'s camera '+JSON.stringify(r));await b.ev(hideUi+'1');await b.shot('out/compare/colonial-game.png');}
ok(!b.errors.length,'no page errors'+(b.errors.length?': '+b.errors.slice(0,3).join(' | '):''));
console.log(fail?'FAILED '+fail:'ALL PASS');b.close();process.exit(fail?1:0);
