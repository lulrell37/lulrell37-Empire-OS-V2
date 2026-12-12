// node clip5.mjs -> out/frames5/*.png then ffmpeg: five photo personas each walk from their desk to the open floor, a close follow camera.
import {launch} from './lib.mjs';import path from 'path';import fs from 'fs';
const FPS=8,DT=1/FPS,SEG=4;fs.rmSync('out/frames5',{recursive:true,force:true});fs.mkdirSync('out/frames5',{recursive:true});
const ids=(process.argv[2]||'ara,haven,selene,stephanie,aisha').split(',');
const b=await launch({w:854,h:480,port:9455});const E=b.ev;let n=0;
await b.open('file://'+path.resolve('dist/empire-look3.html')+'?capture=1&t=11');
await E(`(()=>{const g=window.__game;g.pause(true);g.setMode('office');g.P.x=12;g.P.z=-18;g.snapCam();document.querySelectorAll('.hud').forEach(e=>e.style.display='none');for(let i=0;i<6;i++)g.step(.2);1})()`);
await new Promise(r=>setTimeout(r,4000));
for(const id of ids){
  await E(`(()=>{const g=window.__game,a=g.AI['${id}'],sp=g.office.spots.stretch;const o=g.office.nav.nearest(sp.x,sp.z,8)||[sp.x,sp.z];const pa=g.office.nav.path(a.x,a.z,o[0],o[1]);a.sit=false;a.path=pa||[[o[0],o[1]]];a.then=null;a.state='go';a.speed=2.6;for(let i=0;i<10;i++)g.step(.1);return 1})()`);
  for(let i=0;i<SEG*FPS;i++){
    await E(`(()=>{const g=window.__game,a=g.AI['${id}'];g.step(${DT});const Y=g.office.figs['${id}'].position.y;const t=${i}/${FPS};const ang=a.yaw+Math.PI+0.7*Math.sin(t*.8);
      g.camera.position.set(a.x+Math.sin(ang)*3.2,Y+1.5,a.z+Math.cos(ang)*3.2);g.camera.lookAt(a.x,Y+.95,a.z);g.camera.fov=45;g.camera.updateProjectionMatrix();g.renderer.render(g.scene,g.camera);return 1})()`);
    await b.shot(`out/frames5/${String(n++).padStart(4,'0')}.png`);}
  console.log(id,'done',n);}
console.log('errors',b.errors.slice(0,2));b.close();process.exit(0);
