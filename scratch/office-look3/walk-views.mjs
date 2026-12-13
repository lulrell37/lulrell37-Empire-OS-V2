// node walk-views.mjs: the five photo personas walking across the office floor, side-on (out/walk_<id>.png)
import {launch} from './lib.mjs';import path from 'path';import fs from 'fs';
const b=await launch({w:900,h:1000,port:9494});await b.open('file://'+path.resolve('dist/empire-look3.html')+'?capture=1&still=1&t=11');
fs.mkdirSync('out',{recursive:true});
await b.ev(`(async()=>{const g=window.__game;g.setMode('office');for(let i=0;i<60&&!(g.sky.hdr.day&&g.sky.hdr.night);i++)await new Promise(r=>setTimeout(r,250));})()`);
for(const id of ['ara','haven','selene','stephanie','aisha']){
  const r=await b.ev(`(async()=>{const g=window.__game;g.pause(true);document.querySelectorAll('.hud').forEach(e=>e.style.display='none');
    const f=g.office.figs['${id}'],rb=f.userData.rigged;if(!rb)return 'no rigged body';const X=30,Z=-20.6;
    f.position.set(X,70.3,Z);f.rotation.y=Math.PI/2;f.updateMatrixWorld(true);for(const o of Object.values(g.office.figs))if(o!==f)o.visible=false;
    rb.lod(2);for(let i=0;i<40&&!rb.models.hi;i++)await new Promise(r=>setTimeout(r,250));rb.lod(2);
    rb.state.phase='stand';for(let i=0;i<23;i++)rb.setPose({moving:true,speed:1.6},1/30);
    g.camera.position.set(X,71.3,Z+4.2);g.camera.lookAt(X,71.0,Z);g.camera.fov=36;g.camera.updateProjectionMatrix();g.renderer.render(g.scene,g.camera);
    for(const o of Object.values(g.office.figs))o.visible=true;f.visible=false;return 'ok';})()`);
  await b.shot('out/walk_'+id+'.png');console.log(id,r,b.errors.length?b.errors[0].slice(0,200):'');}
b.close();process.exit(0);
