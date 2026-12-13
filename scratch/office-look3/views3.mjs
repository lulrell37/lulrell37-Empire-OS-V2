import {launch} from './lib.mjs';import path from 'path';import fs from 'fs';
const b=await launch({w:1280,h:720,port:9488});await b.open('file://'+path.resolve('dist/empire-look3.html')+'?capture=1&still=1&t=11');
fs.mkdirSync('out',{recursive:true});
const OX=25,OY=70.3,OZ=-26;
const shots={overview:{pos:[0,15.5,21.5],look:[0,0,-1.5],fov:52},floorlevel:{pos:[-9.5,2.0,8.3],look:[2,1.1,0],fov:70},lounge:{pos:[-2,3,10.5],look:[0,.8,3],fov:62}};
await b.ev(`(async()=>{window.__game.setMode('office');for(let i=0;i<60&&!(window.__game.sky.hdr.day&&window.__game.sky.hdr.night);i++)await new Promise(r=>setTimeout(r,250));})()`);
for(const [n,s] of Object.entries(shots)){
  await b.ev(`(()=>{const g=window.__game;g.pause(true);g.setMode('office');g.P.x=12;g.P.z=-18;g.snapCam();for(let i=0;i<4;i++)g.step(.2);g.render(.016,true);
   document.querySelectorAll('.hud').forEach(e=>e.style.display='none');
   g.camera.position.set(${OX+s.pos[0]},${OY+s.pos[1]},${OZ+s.pos[2]});g.camera.lookAt(${OX+s.look[0]},${OY+s.look[1]},${OZ+s.look[2]});g.camera.fov=${s.fov};g.camera.updateProjectionMatrix();g.renderer.render(g.scene,g.camera);})()`);
  await b.shot('out/'+n+'.png');console.log(n,b.errors.length?b.errors[0].slice(0,200):'ok');}
b.close();process.exit(0);
