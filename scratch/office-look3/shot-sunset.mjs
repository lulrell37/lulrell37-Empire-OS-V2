// node shot-sunset.mjs: the Miami sky in game at HOUR (default 18.9) looking toward the sun from the marina. q=low + post, 640x360.
import {launch,pageUrl} from './lib.mjs';import fs from 'fs';fs.mkdirSync('out/sky',{recursive:true});
const H=+(process.env.HOUR||18.9),b=await launch({w:640,h:360});
await b.open(pageUrl()+'?q=low&capture=1&stream=1&still=1'+(process.env.NOPOST?'':'&post=1'));
const hideUi=`for(const el of document.querySelectorAll('body *'))if(el.tagName!=='CANVAS'&&!el.querySelector('canvas'))el.style.visibility='hidden';`;
const r=JSON.parse(await b.ev(`(async()=>{const g=window.__game,wait=ms=>new Promise(r=>setTimeout(r,ms));g.sky.auto=false;g.sky.set(${H},true);
  const d=g.sky.dir,x=${process.env.X||60},z=${process.env.Z||79};g.P.x=x;g.P.z=z;
  window.__shotCam=${process.env.AT?'['+process.env.AT+']':'[x,'+(process.env.UP||3)+',z,x+d.x*80,'+(process.env.LOOKY||6)+',z+d.z*80]'};g.camera.fov=60;g.camera.updateProjectionMatrix();
  for(let k=0;k<80;k++){g.step(.05);await wait(60);}return JSON.stringify({dir:[d.x,d.y,d.z]})})()`));
console.log(JSON.stringify(r));await b.ev(hideUi+'1');await b.shot(`out/sky/${process.env.NAME||'sunset-'+H}-game.png`);await b.close();
