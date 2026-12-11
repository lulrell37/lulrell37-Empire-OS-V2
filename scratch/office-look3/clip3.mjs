// node clip3.mjs -> out/frames3/*.png : tour of Wayne Manor + Batcave, Latveria, Abraham's chapel, the mansion and the lab under it
import {launch} from './lib.mjs';import path from 'path';import fs from 'fs';
const FPS=12,DT=1/FPS,W=+process.env.W||960,H=+process.env.H||540;
fs.rmSync('out/frames3',{recursive:true,force:true});fs.mkdirSync('out/frames3',{recursive:true});
const b=await launch({w:W,h:H,port:9446});const E=b.ev;let n=0;
await b.open('file://'+path.resolve('dist/empire-look3.html')+'?capture=1&t=15&still=1');
await E('window.__game.pause(true);1');
const frame=async()=>{await E(`window.__game.step(${DT});window.__game.render(${DT});1`);await b.shot(`out/frames3/${String(n++).padStart(4,'0')}.png`);};
const adv=async(sec,fn)=>{const k=Math.round(sec*FPS);for(let i=0;i<k;i++){if(fn)await E(fn(i/k,i));await frame();}};
const g=js=>E(`(()=>{const g=window.__game;${js}})()`);
const go=async(id,cam)=>{await g(`g.travel('${id}')`);for(let i=0;i<8*FPS&&(await E('window.__game.busy'));i++)await frame();await g(cam);await adv(.3);};
const orbit=(sec,yawSpeed,d0,d1)=>adv(sec,u=>`(()=>{const c=window.__game.cam;c.yaw+=${yawSpeed};c.dist=${d0}+(${d1}-${d0})*${u};})()`);
await go('wayne',`g.cam.yaw=.6;g.cam.pitch=.5;g.cam.dist=60`);await orbit(5.5,.012,60,36);
await go('cave',`g.cam.yaw=.4;g.cam.pitch=.7;g.cam.dist=34`);await orbit(5.5,.014,34,22);
await go('latveria',`g.cam.yaw=-.5;g.cam.pitch=.5;g.cam.dist=70`);await orbit(6,.012,70,40);
await go('chapel',`g.cam.yaw=.3;g.cam.pitch=.45;g.cam.dist=46`);await orbit(5,.012,46,28);
await go('mansion',`g.cam.yaw=.5;g.cam.pitch=.5;g.cam.dist=62`);await orbit(4.5,.012,62,44);
// walk to the hatch and go down into the lab
await g(`const it=g.interactables().find(i=>i.k==='hatch');g.walkTo(it.go[0],it.go[1],()=>g.act('hatch'));g.cam.pitch=.7;g.cam.dist=30`);
for(let i=0;i<20*FPS&&(await E('window.__game.P.mode!=="lab"'));i++)await frame();
await g(`g.cam.yaw=.3;g.cam.pitch=.75;g.cam.dist=70`);await orbit(7,.012,70,48);
console.log('frames',n);b.close();process.exit(0);
