// node shot-marina.mjs: an in-game picture of the marina (q=low, 640x360, shadows; POST=1 adds the post effects)
import {launch,pageUrl} from './lib.mjs';import fs from 'fs';
fs.mkdirSync('out/marine',{recursive:true});
const b=await launch({w:640,h:360});
await b.open(pageUrl()+'?q=low&capture=1&stream=1&t=11&still=1'+(process.env.NOSHADOW?'':'&shadows=1')+(process.env.POST?'&post=1':''));
const hideUi=`for(const el of document.querySelectorAll('body *'))if(el.tagName!=='CANVAS'&&!el.querySelector('canvas'))el.style.visibility='hidden';`;
const J=async js=>JSON.parse(await b.ev(`(async()=>{const g=window.__game;const wait=ms=>new Promise(r=>setTimeout(r,ms));return JSON.stringify(await (async()=>{${js}})())})()`));
const r=await J(`const Mr=g.marina();const it=Mr.items.motor_yacht[0];const cx=it.x+${process.env.DX||14},cz=it.z-${process.env.DZ||12};
  g.P.x=cx;g.P.z=cz-4;window.__shotCam=[cx,${process.env.UP||4.5},cz,it.x-4,0.8,it.z];g.camera.fov=55;g.camera.updateProjectionMatrix();
  for(let k=0;k<90;k++){Mr.view(it.x,it.z);g.step(.05);await wait(60);}return {x:it.x,z:it.z}`);
console.log(JSON.stringify(r));await b.ev(hideUi+'1');await b.shot('out/marine/marina-game.png');await b.close();
