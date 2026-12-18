// node shot-neon.mjs: in-game pictures of downtown's neon by night (and DAY=1 by day). q=low, 640x360; SHADOW=1 / POST=1 add those.
import {launch,pageUrl} from './lib.mjs';import fs from 'fs';
fs.mkdirSync('out/neon',{recursive:true});
const b=await launch({w:640,h:360});
await b.open(pageUrl()+'?q=low&capture=1&stream=1&t=11&still=1'+(process.env.SHADOW?'&shadows=1':'')+(process.env.POST?'&post=1':''));
const hideUi=`for(const el of document.querySelectorAll('body *'))if(el.tagName!=='CANVAS'&&!el.querySelector('canvas'))el.style.visibility='hidden';`;
const J=async js=>JSON.parse(await b.ev(`(async()=>{const g=window.__game;const wait=ms=>new Promise(r=>setTimeout(r,ms));return JSON.stringify(await (async()=>{${js}})())})()`));
const id=process.env.ID||'blade_hotel',n=+(process.env.N||0);
const r=await J(`const N=g.neon();const it=N.items['${id}'].filter(i=>N.areaOf(i.x,i.z)===N.area)[${n}];
  ${process.env.DAY?'':'g.sky.auto=false;g.sky.set(21.3,true);'}
  const f=[Math.sin(it.yaw),Math.cos(it.yaw)],rt=[f[1],-f[0]];const cx=it.x+f[0]*${process.env.OUTD||16}+rt[0]*${process.env.SIDE||8},cz=it.z+f[1]*${process.env.OUTD||16}+rt[1]*${process.env.SIDE||8};
  g.P.x=cx;g.P.z=cz;window.__shotCam=[cx,${process.env.UP||2.2},cz,it.x,it.y-${process.env.DROP||2},it.z];g.camera.fov=55;g.camera.updateProjectionMatrix();
  for(let k=0;k<90;k++){N.view(it.x,it.z);g.step(.05);await wait(60);}return {x:it.x,y:it.y,z:it.z}`);
console.log(JSON.stringify(r));await b.ev(hideUi+'1');await b.shot('out/neon/'+id+(process.env.DAY?'-day':'-night')+'-game.png');await b.close();
