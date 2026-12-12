// node res.mjs : full + close renders of the 5 city residents (Jackie + 4), isolated, through the real RiggedBody code.
import {launch} from './lib.mjs';import path from 'path';import fs from 'fs';
const b=await launch({w:900,h:1100});fs.mkdirSync('out',{recursive:true});
await b.open('file://'+path.resolve('dist/empire-look3.html')+'?capture=1&still=1&t=11');
await b.ev(`(()=>{const g=window.__game;g.pause(true);document.querySelectorAll('.hud').forEach(e=>e.style.display='none');})()`);
const n=+(await b.ev(`window.__game.residents.list.length`));
for(let i=0;i<n;i++){for(const [name,dist,h,look,fov] of [['full',3.6,1.15,0.9,38],['close',1.05,1.6,1.58,34]]){
 await b.ev(`(async()=>{const g=window.__game,R=g.residents.list;R.forEach((p,j)=>{p.fig.visible=j===${i};p.path=null;p.wait=1e9;});
  for(const c of g.scene.children){if(!c.isLight&&!R.some(p=>p.fig===c))c.visible=false;}
  g.scene.background=new g.scene.fog.color.constructor('#8c97a6');if(g.scene.fog)g.scene.fog.density=0;
  const p=R[${i}];p.x=0;p.z=0;p.yaw=0;
  const cam=()=>{g.camera.position.set(0,${h},${dist});g.camera.lookAt(0,${look},0);g.camera.fov=${fov};g.camera.updateProjectionMatrix();};
  for(let k=0;k<40;k++){g.residents.update(.05,g.camera,()=>0);cam();}
  await new Promise(r=>setTimeout(r,2500));for(let k=0;k<20;k++){g.residents.update(.05,g.camera,()=>0);}cam();g.renderer.render(g.scene,g.camera);})()`);
 const id=await b.ev(`window.__game.residents.list[${i}].id`);await b.shot(`out/${id}-${name}.png`);}}
console.log('done',b.errors.length?b.errors[0]:'');b.close();process.exit(0);
