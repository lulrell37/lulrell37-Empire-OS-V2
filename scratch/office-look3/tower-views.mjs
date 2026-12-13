import {launch} from './lib.mjs';import path from 'path';import fs from 'fs';
const b=await launch({w:1280,h:720,port:9489});await b.open('file://'+path.resolve('dist/empire-look3.html')+'?capture=1&still=1&t=11');
fs.mkdirSync('out',{recursive:true});
const shots={tower_street:{pos:[25,4,30],look:[25,40,-26],fov:60},tower_far:{pos:[110,45,70],look:[25,38,-26],fov:45}};
for(const [n,s] of Object.entries(shots)){
  await b.ev(`(()=>{const g=window.__game;g.pause(true);g.setMode('city');g.P.x=25;g.P.z=-8;g.snapCam();for(let i=0;i<4;i++)g.step(.2);g.render(.016,true);
   document.querySelectorAll('.hud').forEach(e=>e.style.display='none');
   g.camera.position.set(${s.pos});g.camera.lookAt(${s.look});g.camera.fov=${s.fov};g.camera.updateProjectionMatrix();g.renderer.render(g.scene,g.camera);})()`);
  await b.shot('out/'+n+'.png');console.log(n,b.errors.length?b.errors[0].slice(0,300):'ok');}
b.close();process.exit(0);
