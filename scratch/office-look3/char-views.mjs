// node char-views.mjs: the five photo personas in the office, standing, close up (out/char_<id>.png)
import {launch} from './lib.mjs';import path from 'path';import fs from 'fs';
const b=await launch({w:900,h:1000,port:9492});await b.open('file://'+path.resolve('dist/empire-look3.html')+'?capture=1&still=1&t=11');
fs.mkdirSync('out',{recursive:true});
await b.ev(`(async()=>{const g=window.__game;g.setMode('office');for(let i=0;i<60&&!(g.sky.hdr.day&&g.sky.hdr.night);i++)await new Promise(r=>setTimeout(r,250));})()`);
const X=+(process.env.X||30),Z=+(process.env.Z||-20.6);
for(const id of ['ara','haven','selene','stephanie','aisha']){
  const r=await b.ev(`(async()=>{const X=${X},Z=${Z};const g=window.__game;g.pause(true);document.querySelectorAll('.hud').forEach(e=>e.style.display='none');
    const f=g.office.figs['${id}'],rb=f.userData.rigged;if(!rb)return 'no rigged body';
    // stand them up on an open bit of floor facing the camera, full detail
    f.position.set(X,70.3,Z);f.rotation.y=0;f.updateMatrixWorld(true);
    for(const o of Object.values(g.office.figs))if(o!==f)o.visible=false;
    rb.lod(2);for(let i=0;i<40&&!rb.models.hi;i++)await new Promise(r=>setTimeout(r,250));rb.lod(2);
    rb.state.phase='stand';for(let i=0;i<40;i++)rb.setPose({},1/30);
    g.camera.position.set(X,71.3,Z+4.4);g.camera.lookAt(X,71.05,Z);g.camera.fov=34;g.camera.updateProjectionMatrix();g.renderer.render(g.scene,g.camera);
    for(const o of Object.values(g.office.figs))o.visible=true;f.visible=false;return rb.activeKey+' fitted:'+(rb.active.relax?rb.active.relax.fitted.length:'none');})()`);
  await b.shot('out/char_'+id+'.png');console.log(id,r,b.errors.length?b.errors[0].slice(0,200):'');}
b.close();process.exit(0);
