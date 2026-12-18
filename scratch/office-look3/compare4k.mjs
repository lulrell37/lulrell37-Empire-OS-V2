// node compare4k.mjs: before / after pictures of the "make everything look 4k" pass (owner, 2026-12-18: "let me see comparisons
// photos"), same spot and camera. MODE=before: the old texture sizes (the build's small @lo photo copies, model textures at most 512),
// texture filtering 4x, no sharpening. MODE=after: full textures (?hitex=1), the device's best filtering, sharpening on.
// SUBJ=street (downtown pavement and road at eye level) | house (a close look at the colonial's front). One picture per run, fresh
// browser each time, 640x360, ?q=low otherwise, memory guard (lib.mjs). Writes out/compare4k/<subj>-<mode>.png.
import {launch,pageUrl} from './lib.mjs';import fs from 'fs';
import {HOME_GLB} from './src/homeCatalog.js';
const MODE=process.env.MODE||'after',SUBJ=process.env.SUBJ||'street';fs.mkdirSync('out/compare4k',{recursive:true});
const b=await launch({w:640,h:360});
await b.open(pageUrl()+'?q=low&capture=1&stream=1&t=11&still=1&shadows=1&post=1'+(MODE==='after'?'&hitex=1':'&sharp=0'));
const hideUi=`for(const el of document.querySelectorAll('body *'))if(el.tagName!=='CANVAS'&&!el.querySelector('canvas'))el.style.visibility='hidden';`;
const J=async js=>JSON.parse(await b.ev(`(async()=>{const g=window.__game;const wait=ms=>new Promise(r=>setTimeout(r,ms));return JSON.stringify(await (async()=>{${js}})())})()`));
let r;
if(SUBJ==='street'){
  // standing on the corner by the start, looking down the pavement and across the road
  r=await J(`g.cars.paused=true;for(let i=0;i<30;i++){g.step(.05);await wait(40);}const x=g.P.x,z=g.P.z,y=g.P.y||0,a=g.P.yaw+0.5;
    window.__shotCam=[x-Math.sin(a)*1.5,y+1.55,z-Math.cos(a)*1.5,x+Math.sin(a)*14,y+0.2,z+Math.cos(a)*14];g.camera.fov=50;g.camera.updateProjectionMatrix();
    for(let i=0;i<30;i++){g.step(.03);await wait(120);}g.render(.016,true);await wait(3000);g.render(.016,true);return {at:[x,z]}`);
}else{
  const sz=HOME_GLB.colonial.size;
  r=await J(`window.__shotCam=null;g.travel('suburbs');for(let i=0;i<60;i++){g.step(.05);await wait(60);}
    const it=g.world.homes.glb.items.find(i=>i.id==='colonial');if(!it)return {none:true};const E=it.m.elements;const yaw=Math.atan2(E[8],E[0]);
    g.P.x=it.x+60;g.P.z=it.z+60;const fx=Math.sin(yaw),fz=Math.cos(yaw),sx=Math.cos(yaw),sz2=-Math.sin(yaw),d=7.5;
    // front of the house is +local z; stand off the front corner at chest height, looking at the porch and the wall beside it
    const tx=it.x+fx*${(sz[2]/2).toFixed(2)}+sx*1.5,tz=it.z+fz*${(sz[2]/2).toFixed(2)}+sz2*1.5;
    window.__shotCam=[tx+fx*d+sx*3.2,2.2,tz+fz*d+sz2*3.2,tx,2.4,tz];g.camera.fov=42;g.camera.updateProjectionMatrix();
    for(let i=0;i<40;i++){g.step(.05);await wait(90);}g.render(.016,true);await wait(3500);g.render(.016,true);return {at:[it.x,it.z],yaw,near:g.world.homes.glb.stats().colonial}`);
}
console.log(SUBJ,MODE,JSON.stringify(r));await b.ev(hideUi+'1');await b.shot(`out/compare4k/${SUBJ}-${MODE}.png`);
if(b.errors.length)console.log('page errors:',b.errors.slice(0,3).join(' | '));b.close();
