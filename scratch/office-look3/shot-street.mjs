// node shot-street.mjs: in-game pictures of the street furniture (a signalled junction, a bus shelter, lamps at night). q=low, 640x360.
import {launch,pageUrl} from './lib.mjs';import fs from 'fs';
fs.mkdirSync('out/street',{recursive:true});
const b=await launch({w:640,h:360});
await b.open(pageUrl()+'?q=low&capture=1&stream=1&t=11&still=1&shadows=1'+(process.env.POST?'&post=1':''));
const hideUi=`for(const el of document.querySelectorAll('body *'))if(el.tagName!=='CANVAS'&&!el.querySelector('canvas'))el.style.visibility='hidden';`;
const J=async js=>JSON.parse(await b.ev(`(async()=>{const g=window.__game;const wait=ms=>new Promise(r=>setTimeout(r,ms));return JSON.stringify(await (async()=>{${js}})())})()`));
const frame=async(kind,back,up,side,name)=>{const r=await J(`const S=g.streetKit();const it=S.items.${kind}.filter(i=>S.areaOf(i.x,i.z)===S.area)[${process.env.N||3}];
  const f=[Math.sin(it.yaw),Math.cos(it.yaw)],rt=[f[1],-f[0]];const ex=it.x-f[0]*${back}+rt[0]*${side},ez=it.z-f[1]*${back}+rt[1]*${side};
  g.P.x=ex;g.P.z=ez;window.__shotCam=[ex,${up},ez,it.x,${up>4?2.5:3},it.z];g.camera.fov=55;g.camera.updateProjectionMatrix();
  for(let k=0;k<80;k++){S.view(it.x,it.z);g.step(.05);await wait(60);}return {x:it.x,z:it.z}`);
  console.log(name,JSON.stringify(r));await b.ev(hideUi+'1');await b.shot('out/street/'+name+'-game.png');};
if(!process.env.SKIP)await frame('signal_pole',-16,5,6,'junction');
await frame('bus_shelter',-9,2.2,3,'shelter');
await J(`g.sky.auto=false;g.sky.set(21.5,true);return 1`);
await frame('street_lamp',-18,4,5,'lamps-night');
await b.close();
