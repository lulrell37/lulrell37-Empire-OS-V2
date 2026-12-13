// node views2.mjs name:camX,camY,camZ,lookX,lookY,lookZ[,hideFigs]  (absolute office-mode stills; y relative to the office floor)
import {launch} from './lib.mjs';import path from 'path';
const b=await launch({w:1280,h:720});await b.open('file://'+path.resolve('dist/empire-look3.html')+'?capture=1&still=1&t=11');
for(const a of process.argv.slice(2)){const[n,v]=a.split(':');const[cx,cy,cz,tx,ty,tz]=v.split(',').map(Number);
  await b.ev(`(()=>{const g=window.__game;g.pause(true);g.setMode('office');g.P.x=12;g.P.z=-18;g.snapCam();for(let i=0;i<4;i++)g.step(.2);g.render(.016,true);
   document.querySelectorAll('.hud').forEach(e=>e.style.display='none');if(${JSON.stringify(n)}.includes('nofig'))for(const id of g.ORDER)g.office.figs[id].visible=false;g.camera.position.set(${cx},70.3+${cy},${cz});g.camera.lookAt(${tx},70.3+${ty},${tz});g.camera.fov=55;g.camera.updateProjectionMatrix();g.renderer.render(g.scene,g.camera);})()`);await b.shot('out/'+n+'.png');console.log(n,b.errors.length?b.errors[0]:'ok');}
b.close();process.exit(0);
