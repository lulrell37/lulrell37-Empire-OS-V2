// node views.mjs name:x,z,pitch,dist,yaw ...   (office-mode stills into out/)
import {launch} from './lib.mjs';import path from 'path';
const b=await launch({w:1280,h:720});const url='file://'+path.resolve('dist/empire-look3.html')+'?capture=1&still=1&t=11';
await b.open(url);
for(const a of process.argv.slice(2)){const[n,v]=a.split(':');const[x,z,p,d,y]=v.split(',').map(Number);
  await b.ev(`(()=>{const g=window.__game;g.pause(true);g.setMode('office');g.P.x=${x};g.P.z=${z};g.snapCam();g.cam.pitch=${p};g.cam.dist=${d};g.cam.yaw=${y||0};for(let i=0;i<5;i++)g.step(.2);g.render(.016,true);})()`);await b.shot('out/'+n+'.png');console.log(n,b.errors.length?b.errors[0]:'ok');}
b.close();process.exit(0);
