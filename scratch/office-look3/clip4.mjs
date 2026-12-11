// node clip4.mjs -> out/frames4/*.png : the one-build walkthrough: city from above, street level, the studio door, then into the new office.
import {launch} from './lib.mjs';import path from 'path';import fs from 'fs';
const FPS=+process.env.FPS||15,DT=1/FPS,W=+process.env.W||1280,H=+process.env.H||720;
fs.rmSync('out/frames4',{recursive:true,force:true});fs.mkdirSync('out/frames4',{recursive:true});
const b=await launch({w:W,h:H,port:9448});const E=b.ev;let n=0;
await b.open('file://'+path.resolve('dist/empire-look3.html')+'?capture=1&t=12&still=1');
await E('window.__game.pause(true);1');
const frame=async()=>{await E(`window.__game.step(${DT});window.__game.render(${DT});1`);await b.shot(`out/frames4/${String(n++).padStart(4,'0')}.png`);};
const g=js=>E(`(()=>{const g=window.__game;${js}})()`);
const adv=async(sec,fn)=>{const k=Math.round(sec*FPS);for(let i=0;i<k;i++){if(fn)await fn(i/k,i);await frame();}};
const lerp=(a,b,t)=>a+(b-a)*t,ss=t=>t*t*(3-2*t);
// free camera between two keyframes {p:[x,y,z],l:[x,y,z]}
const fly=(A,B)=>(t)=>{const u=ss(t);const p=A.p.map((v,i)=>lerp(v,B.p[i],u)),l=A.l.map((v,i)=>lerp(v,B.l[i],u));return g(`g.cam.free={p:[${p}],l:[${l}]};g.cam.sx=${l[0]};g.cam.sz=${l[2]};`);};
const fw=(A,B)=>async(t)=>fly(A,B)(t);
// ---- 1 the city from above, coming down over the river and the bridge to downtown
await g(`g.P.x=25;g.P.z=-3;g.P.path=null;g.snapCam();for(const id of g.ORDER){g.AI[id].wait=1e9;}`);
await adv(5,fw({p:[260,230,330],l:[0,10,-20]},{p:[-120,150,230],l:[10,10,-30]}));
await adv(5,fw({p:[-120,150,230],l:[10,10,-30]},{p:[30,70,95],l:[25,20,-30]}));
await adv(4,fw({p:[30,70,95],l:[25,20,-30]},{p:[34,22,24],l:[25,12,-14]}));
// ---- 2 street level: walk the avenue toward the tower
await g(`g.cam.free=null;g.P.x=25;g.P.z=40;g.P.path=null;g.snapCam();g.cam.yaw=3.5;g.cam.pitch=.22;g.cam.dist=9;g.walkTo(25,-3);`);
await adv(5.5,async(t)=>g(`g.cam.yaw=3.5-1.2*${t};g.cam.dist=9+3*${t};`));
// a stroller to talk to, then the tower door
await g(`g.cam.yaw=.2;g.cam.pitch=.18;g.cam.dist=8;`);await adv(3,async(t)=>g(`g.cam.yaw=.2+.5*${t};`));
// ---- 3 Jackie's studio, from the road, then through the door
await g(`g.travel('studio')`);for(let i=0;i<8*FPS&&(await E('window.__game.busy'));i++)await frame();
await g(`g.P.x=214;g.P.z=7;g.P.path=null;g.snapCam();g.cam.yaw=.4;g.cam.pitch=.3;g.cam.dist=16;g.walkTo(214,22);`);
await adv(3.5,async(t)=>g(`g.cam.yaw=.4-.6*${t};g.cam.dist=16-5*${t};`));
// ---- 4 up in the new office
await g(`g.setMode('office');g.P.x=22.5;g.P.z=-35.2;g.P.path=null;g.snapCam();g.cam.free=null;g.cam.yaw=0;g.cam.pitch=.95;g.cam.dist=40;for(const id of g.ORDER){const a=g.AI[id];}`);
await adv(4.5,async(t)=>g(`g.cam.yaw=${.6}*Math.sin(${t}*3);g.cam.pitch=.95-.3*${t};g.cam.dist=40-12*${t};`));
await g(`g.selectPersona('ara');g.cam.yaw=.5;g.cam.pitch=.4;g.cam.dist=10;`);
await adv(5,async(t)=>g(`g.cam.yaw=.5-.9*${t};g.cam.dist=10-3*${t};g.cam.pitch=.4-.08*${t};`));
await g(`g.selectPersona('talon');g.cam.yaw=-.3;g.cam.pitch=.3;g.cam.dist=7;`);
await adv(4,async(t)=>g(`g.cam.yaw=-.3+.7*${t};`));
// the city through the windows when zoomed in
await g(`g.deselect();g.cam.pitch=.12;g.cam.dist=26;g.cam.yaw=3.1;`);
await adv(3.5,async(t)=>g(`g.cam.yaw=3.1+.4*${t};g.cam.dist=26-6*${t};`));
console.log('frames',n);b.close();process.exit(0);
