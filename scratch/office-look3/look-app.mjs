// node look-app.mjs -> out/app-*.png: the Studio, S.C.O.U.T. / P.U.L.S.E. with laptops, and the phone's home screen (2026-12-13 app pass)
import {launch} from './lib.mjs';import path from 'path';
const b=await launch({w:1280,h:720,port:9481});
await b.open('file://'+path.resolve('dist/empire-look3.html')+'?capture=1&still=1&t=11');
const prep=`if(window.__pbrReady)await window.__pbrReady();const g=window.__game;g.pause(true);document.querySelectorAll('.hud,#hud,.ui').forEach(e=>e.style.display='none');`;
const cam=(p,l,fov=55)=>`const c=g.camera;c.position.set(${p});c.lookAt(${l});c.fov=${fov};c.near=.1;c.updateProjectionMatrix();g.renderer.render(g.scene,c);`;
async function view(name,body){await b.ev(`(async()=>{${prep}${body}})()`);await b.shot(`out/app-${name}.png`);console.log(name,b.errors.length?b.errors.slice(0,2):'ok');b.errors.length=0;}
await view('studio',`g.P.x=-25;g.P.z=6;g.snapCam&&g.snapCam();for(let i=0;i<4;i++)g.step(.2);g.render(.016,true);${cam([-40,7,24],[-25,8,-14],50)}`);
for(const id of ['scout','pulse']){
  await view(id,`const w=g.walkers.list.find(x=>x.id==='${id}');g.P.x=w.x+3;g.P.z=w.z+3;g.snapCam&&g.snapCam();for(let i=0;i<6;i++)g.step(.2);g.render(.016,true);
    const f=w.fig;const a=f.rotation.y;const px=w.x+Math.sin(a)*2.6+Math.cos(a)*.9,pz=w.z+Math.cos(a)*2.6-Math.sin(a)*.9;${cam('px,1.6,pz','w.x,1.0,w.z',45)}`);}
await b.ev(`(async()=>{const g=window.__game;document.querySelectorAll('.hud,#hud,.ui').forEach(e=>e.style.display='');g.ui.openPhone('home');})()`);await new Promise(r=>setTimeout(r,800));await b.shot('out/app-phone.png');
b.close();process.exit(0);
