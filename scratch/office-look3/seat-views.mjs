// node seat-views.mjs: the five photo personas seated at their own desks (out/seat_<id>.png)
import {launch} from './lib.mjs';import path from 'path';import fs from 'fs';
const b=await launch({w:900,h:700,port:9493});await b.open('file://'+path.resolve('dist/empire-look3.html')+'?capture=1&still=1&t=11');
fs.mkdirSync('out',{recursive:true});
await b.ev(`(async()=>{const g=window.__game;g.setMode('office');for(let i=0;i<60&&!(g.sky.hdr.day&&g.sky.hdr.night);i++)await new Promise(r=>setTimeout(r,250));})()`);
for(const id of ['ara','haven','selene','stephanie','aisha']){
  const r=await b.ev(`(async()=>{const g=window.__game;g.pause(true);document.querySelectorAll('.hud').forEach(e=>e.style.display='none');
    const f=g.office.figs['${id}'],rb=f.userData.rigged,st=g.office.seats['${id}'];if(!rb||!st)return 'missing';
    f.position.set(st.x,70.3,st.z);f.rotation.y=st.yaw;f.updateMatrixWorld(true);rb.lod(2);for(let i=0;i<40&&!rb.models.hi;i++)await new Promise(r=>setTimeout(r,250));rb.lod(2);
    rb.state.phase='stand';for(let i=0;i<150;i++)rb.setPose({sit:true},1/30);
    const fx=Math.sin(st.yaw),fz=Math.cos(st.yaw);g.camera.position.set(st.x+fx*2.2+fz*1.4,71.6,st.z+fz*2.2-fx*1.4);g.camera.lookAt(st.x,70.9,st.z);g.camera.fov=45;g.camera.updateProjectionMatrix();g.renderer.render(g.scene,g.camera);
    return rb.state.phase+' lift '+(rb.active.relax?rb.active.relax.shoeLift.toFixed(2):'-');})()`);
  await b.shot('out/seat_'+id+'.png');console.log(id,r,b.errors.length?b.errors[0].slice(0,200):'');}
b.close();process.exit(0);
