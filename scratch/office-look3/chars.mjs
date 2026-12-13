// node chars.mjs ara,haven ... : full-body + close-up stills of each persona seated at their desk, through the real game code.
import {launch} from './lib.mjs';import path from 'path';import fs from 'fs';
const ids=(process.argv[2]||'haven,ara,selene,stephanie,aisha').split(',');
const RES=['muse1','resident1','resident2','resident3','resident4'];
const b=await launch({w:900,h:1100});fs.mkdirSync('out',{recursive:true});
await b.open('file://'+path.resolve('dist/empire-look3.html')+'?capture=1&still=1&t=11');
await b.ev(`(()=>{const g=window.__game;g.pause(true);g.setMode('office');g.P.x=12;g.P.z=-18;g.snapCam();for(let i=0;i<4;i++)g.step(.2);document.querySelectorAll('.hud').forEach(e=>e.style.display='none');})()`);
const shoot=async(id,{x,z,yaw,sit,camYaw,dist,h,fov,look,name,settle=2.5,iso=false})=>{
  await b.ev(`(async()=>{const g=window.__game,a=g.AI['${id}'],f=g.office.figs['${id}'];if(${iso}){for(const c of g.scene.children){if(!c.isLight&&c!==f)c.visible=false;}f.visible=true;g.scene.background=new g.scene.fog.color.constructor('#8c97a6');if(g.scene.fog)g.scene.fog.density=0;}else{for(const c of g.scene.children)c.visible=true;}a.state='${sit?'work':'idle'}';a.wait=1e9;a.actT=1e9;a.x=${x};a.z=${z};a.yaw=${yaw};a.sit=${sit};a.path=null;
    const Y=g.office.figs['${id}'].position.y,cx=${x}+Math.sin(${camYaw})*${dist},cz=${z}+Math.cos(${camYaw})*${dist};
    const cam=()=>{g.camera.position.set(cx,Y+${h},cz);g.camera.lookAt(${x},Y+${look},${z});g.camera.fov=${fov};g.camera.updateProjectionMatrix();};
    for(let k=0;k<${Math.round(settle*20)};k++){g.step(.05);cam();}
    for(let k=0;k<10;k++){cam();g.step(.05);}
    await new Promise(r=>setTimeout(r,2500));for(let k=0;k<20;k++){g.step(.05);}cam();g.renderer.render(g.scene,g.camera);})()`);
  await b.shot(`out/${id}-${name}.png`);};
for(const id of ids){
  const st=JSON.parse(await b.ev(`JSON.stringify((()=>{const g=window.__game,a=g.AI['${id}'],sp=g.office.spots.stretch;return {sx:a.x,sz:a.z,syaw:a.yaw,ox:sp.x,oz:sp.z,rig:!!g.office.figs['${id}'].userData.rigged}})())`));
  // standing in the open: full body, then close-up on the face (full-detail body loads once the camera is near)
  const o={x:st.ox,z:st.oz,yaw:0.0,sit:false,camYaw:0.0};
  await shoot(id,{...o,dist:3.6,h:1.15,fov:38,look:0.9,name:'full',iso:true});
  await shoot(id,{...o,dist:1.05,h:1.6,fov:34,look:1.58,name:'close',iso:true});
  // seated at their own desk, side on: proves the sit animation lines up with the chair
  await shoot(id,{x:st.sx,z:st.sz,yaw:st.syaw,sit:true,camYaw:st.syaw+Math.PI/2,dist:3.2,h:1.1,fov:42,look:0.75,name:'seated',settle:4});
  console.log(id,st.rig?'rigged':'PROCEDURAL',b.errors.length?b.errors[0]:'');}
b.close();process.exit(0);
