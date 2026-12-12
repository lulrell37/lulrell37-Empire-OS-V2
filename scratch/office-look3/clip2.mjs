// node clip2.mjs (second half of the clip, night street + bridge + home) -> out/frames/*.png (deterministic: the game is stepped by hand at 1/FPS s per frame, every action uses real mouse input)
// then: ffmpeg -framerate 12 -i out/frames/%04d.png -c:v libx264 -pix_fmt yuv420p -crf 20 out/empire-look3-clip.mp4
import {launch} from './lib.mjs';import path from 'path';import fs from 'fs';
const FPS=12,DT=1/FPS,W=+process.env.W||1280,H=+process.env.H||720;
fs.rmSync('out/frames2',{recursive:true,force:true});fs.mkdirSync('out/frames2',{recursive:true});
const b=await launch({w:W,h:H,port:9445});const E=b.ev;let n=0;const T0=Date.now();
await b.open('file://'+path.resolve('dist/empire-look3.html')+'?capture=1&t=23.5&still=1');
await E('window.__game.pause(true);1');
const frame=async()=>{await E(`window.__game.step(${DT});window.__game.render(${DT});1`);await b.shot(`out/frames2/${String(n++).padStart(4,'0')}.png`);};
const adv=async(sec,fn)=>{const k=Math.round(sec*FPS);for(let i=0;i<k;i++){if(fn)await E(fn(i/k,i));await frame();}};
const quiet=(sec)=>E(`(()=>{const g=window.__game;for(let i=0;i<${Math.round(sec*10)};i++)g.step(.1);})()`); // simulate without recording
const click=async(x,y)=>{await b.send('Input.dispatchMouseEvent',{type:'mousePressed',x,y,button:'left',clickCount:1,buttons:1});await b.send('Input.dispatchMouseEvent',{type:'mouseReleased',x,y,button:'left',clickCount:1});};
const proj=async(x,y,z)=>JSON.parse(await E(`JSON.stringify(window.__game.project(${x},${y},${z}))`));
const g=(js)=>E(`(()=>{const g=window.__game;${js}})()`);
const waitWalk=async(max=12)=>{for(let i=0;i<max*FPS&&await E('!!window.__game.P.path');i++)await frame();};
const must=async(cond,what,sec)=>{for(let i=0;i<sec*FPS&&!(await E(cond));i++)await frame();if(!(await E(cond)))throw new Error('clip step failed: '+what);};
// G. elevator down from the office at night
await g(`g.setMode('office');g.P.x=22.5;g.P.z=-34;g.P.path=null;g.snapCam();g.cam.yaw=0;g.cam.pitch=.8;g.cam.dist=26;`);await adv(1.2);
let p=await proj(22.5,1.5+70.3,-36.9);await click(p.x,p.y);
await must('window.__game.P.mode==="city"&&!window.__game.busy','elevator down',10);
// H. night street, across the bridge
await g(`g.P.x=0;g.P.z=56;g.P.path=null;g.snapCam();g.cam.yaw=.3;g.cam.pitch=.7;g.cam.dist=34;g.crowd.list.forEach(n=>{if(Math.hypot(n.x,n.z-70)<40){n.x+=100;n.path=null}});`);await adv(.6);
p=await proj(0,0,104);await click(p.x,p.y);await adv(5.5,(u)=>`window.__game.cam.pitch=.7-${u}*.2;window.__game.cam.yaw=.3-${u}*.4;1`);
// I. the house, inside, bed, morning
await g(`g.P.x=64;g.P.z=146;g.P.path=null;g.snapCam();g.cam.yaw=.4;g.cam.pitch=.65;g.cam.dist=26;`);await adv(.8);
p=await proj(64,1,140.3);await click(p.x,p.y);await must('window.__game.P.mode==="home"&&!window.__game.busy','enter home',8);
await g(`g.cam.yaw=0;g.cam.pitch=.9;g.cam.dist=15;`);await adv(1.5);
const bed=JSON.parse(await E(`JSON.stringify(window.__game.interactables()[1])`));p=await proj(bed.x,.5,bed.z);await click(p.x,p.y);
await must('Math.abs(window.__game.sky.hour-7)<.3&&!window.__game.busy','sleep until morning',8);await adv(2);
console.log('frames',n,'seconds',((Date.now()-T0)/1000)|0,'errors',b.errors.slice(0,3));b.close();process.exit(0);
