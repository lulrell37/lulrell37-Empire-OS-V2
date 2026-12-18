// node merge-diff.mjs <area or Places id> : the very same moment drawn with and without merge.js (one page, nothing moves between), and where they differ.
import {launch} from './lib.mjs';import fs from 'fs';const id=process.argv[2]||'wayne',b=await launch({w:800,h:450,port:9468});
if(!await b.open('http://folder/?q=low&t=11&still=1'))throw new Error(b.errors.join('|'));
const J=async js=>JSON.parse(await b.ev(`(async()=>{const g=window.__game;${js}})().then(x=>JSON.stringify(x??null))`));
await J(`g.pause(false);const e=(g.AREAS['${id}']||{}).entry;if(e)g.goArea({mode:'city',x:e.x,z:e.z,yaw:e.yaw,label:'x'});else if('${id}'==='office')g.act('tower');else g.travel('${id}');for(let i=0;i<70;i++){g.step(.1);await new Promise(r=>setTimeout(r,90));}g.pause(true);document.querySelectorAll('body>*:not(canvas)').forEach(e=>{if(!e.querySelector('canvas'))e.style.visibility='hidden'});g.cam.yaw=${+process.env.YAW||0};g.snapCam();for(let i=0;i<6;i++){g.render(.3,true);await new Promise(r=>setTimeout(r,200));}`);
const shot=async n=>{await J(`const r=g.renderer;r.setRenderTarget(null);r.info.autoReset=true;r.render(g.scene,g.camera);window.__c=r.info.render.calls;window.__d=r.domElement.toDataURL('image/png')`);fs.writeFileSync('out/md-'+n+'.png',Buffer.from((await b.ev('window.__d')).split(',')[1],'base64'));};
await shot('on');await shot('on2');console.log('draws on',await b.ev('window.__c'));
console.log(await J(`const m=g.merge();let n=0;for(const b of m.by.values()){if(b.mesh)b.mesh.visible=false;for(const s of b.src){s.layers.mask=1;n++;}}return {back:n,mode:g.P.mode}`));await shot('off');console.log('draws off',await b.ev('window.__c'));
console.log('errors',b.errors.slice(0,3).join('|')||'none');b.close();process.exit(0);
