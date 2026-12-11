// node clip.mjs  -> out/frames/*.png (deterministic: the game is stepped by hand at 1/FPS s per frame, every action uses real mouse input)
// then: ffmpeg -framerate 12 -i out/frames/%04d.png -c:v libx264 -pix_fmt yuv420p -crf 20 out/empire-look3-clip.mp4
import {launch} from './lib.mjs';import path from 'path';import fs from 'fs';
const FPS=12,DT=1/FPS,W=+process.env.W||1280,H=+process.env.H||720;
fs.rmSync('out/frames',{recursive:true,force:true});fs.mkdirSync('out/frames',{recursive:true});
const b=await launch({w:W,h:H,port:9444});const E=b.ev;let n=0;const T0=Date.now();
await b.open('file://'+path.resolve('dist/empire-look3.html')+'?capture=1&t=17&still=1');
await E('window.__game.pause(true);1');
const frame=async()=>{await E(`window.__game.step(${DT});window.__game.render(${DT});1`);await b.shot(`out/frames/${String(n++).padStart(4,'0')}.png`);};
const adv=async(sec,fn)=>{const k=Math.round(sec*FPS);for(let i=0;i<k;i++){if(fn)await E(fn(i/k,i));await frame();}};
const quiet=(sec)=>E(`(()=>{const g=window.__game;for(let i=0;i<${Math.round(sec*10)};i++)g.step(.1);})()`); // simulate without recording
const click=async(x,y)=>{await b.send('Input.dispatchMouseEvent',{type:'mousePressed',x,y,button:'left',clickCount:1,buttons:1});await b.send('Input.dispatchMouseEvent',{type:'mouseReleased',x,y,button:'left',clickCount:1});};
const proj=async(x,y,z)=>JSON.parse(await E(`JSON.stringify(window.__game.project(${x},${y},${z}))`));
const g=(js)=>E(`(()=>{const g=window.__game;${js}})()`);
const waitWalk=async(max=12)=>{for(let i=0;i<max*FPS&&await E('!!window.__game.P.path');i++)await frame();};
// A. golden-hour city orbit
await g(`g.sky.auto=true;g.sky.speed=.02;g.P.x=25;g.P.z=-2;g.P.yaw=Math.PI;g.snapCam();g.cam.yaw=.9;g.cam.pitch=.62;g.cam.dist=80;g.crowd.list.forEach(n=>{if(Math.hypot(n.x-25,n.z+2)<14){n.x+=60;n.path=null}});`);
await adv(5,()=>`window.__game.cam.yaw-=.011;window.__game.cam.dist=Math.max(34,window.__game.cam.dist-.55);`);
// B. click to walk
await g(`g.cam.yaw=0;g.cam.pitch=.9;g.cam.dist=32;`);await frame();
let p=await proj(14,0,-3);await click(p.x,p.y);await waitWalk();
// C. talk to a stranger
await g(`const n=g.crowd.list[5];n.x=g.P.x+9;n.z=g.P.z+1;n.path=null;n.wait=999;g.step(.01);`);await adv(.6);
p=await proj(...JSON.parse(await E(`JSON.stringify((()=>{const n=window.__game.crowd.list[5];return [n.x,.9,n.z]})())`)));await click(p.x,p.y);
for(let i=0;i<8*FPS&&!(await E('window.__game.dlg'));i++)await frame();await adv(2.2);
await E(`document.querySelectorAll('#dlg .opts button')[0].click();1`);await adv(2.6);await E(`document.querySelectorAll('#dlg .opts button')[1].click();1`);await adv(2.4);await E(`[...document.querySelectorAll('#dlg .opts button')].pop().click();1`);await adv(.6);
// D. tower door -> elevator -> office
await g(`g.P.x=25;g.P.z=-6;g.P.path=null;g.snapCam();g.cam.yaw=0;g.cam.pitch=.75;g.cam.dist=30;g.crowd.list.forEach(n=>{if(Math.hypot(n.x-25,n.z+8)<22){n.x+=80;n.path=null}});`);await adv(1.4);
p=await proj(25,1,-12.4);await click(p.x,p.y);
for(let i=0;i<(3+9)*FPS&&!(await E('window.__game.P.mode==="office"&&!window.__game.busy'));i++)await frame();
// E. office overview, board, persona panel
await g(`for(const id of g.ORDER){const a=g.AI[id],s=g.office.seats[id];a.x=s.x;a.z=s.z;a.state='work';a.sit=true;a.path=null;a.wait=10+Math.random()*25;}g.P.x=25;g.P.z=-27;g.P.path=null;g.snapCam();g.cam.dist=36;g.cam.pitch=.85;g.cam.yaw=0;`);
await adv(4,(u)=>`window.__game.cam.yaw=Math.sin(${u}*3.1)*.35;1`);
await g(`g.cam.yaw=0;g.cam.dist=26;g.cam.pitch=.8;`);await adv(.4);
p=await proj(...JSON.parse(await E(`JSON.stringify((()=>{const a=window.__game.AI.talon;return [a.x,71.25,a.z]})())`)));await click(p.x,p.y);await adv(3.4);
await g(`g.deselect();`);
// drag A.R.A. out of her office
await g(`g.cam.dist=34;g.P.x=25;g.P.z=-26;g.snapCam();`);await adv(.4);
const a1=await proj(...JSON.parse(await E(`JSON.stringify((()=>{const a=window.__game.AI.ara;return [a.x,71.25,a.z]})())`)));const a2=await proj(33,70.3,-26);
await b.send('Input.dispatchMouseEvent',{type:'mousePressed',x:a1.x,y:a1.y,button:'left',clickCount:1,buttons:1});
for(let k=1;k<=18;k++){await b.send('Input.dispatchMouseEvent',{type:'mouseMoved',x:a1.x+(a2.x-a1.x)*k/18,y:a1.y+(a2.y-a1.y)*k/18,button:'left',buttons:1});await frame();}
await adv(.5);await b.send('Input.dispatchMouseEvent',{type:'mouseReleased',x:a2.x,y:a2.y,button:'left',clickCount:1});await adv(2.2);
await g(`g.deselect();`);
// personas take breaks on their own
await g(`for(const id of ['jarvis','haven','selene','stephanie'])g.AI[id].wait=.2;g.deselect();g.cam.dist=34;g.cam.pitch=.9;`);await adv(8,(u)=>`window.__game.cam.yaw=${u}*.25;1`);
// board
await g(`g.cam.yaw=0;g.act('board');`);await adv(4.6);
// F. dusk time-lapse from the office window side
await g(`g.cam.yaw=.5;g.cam.pitch=.6;g.cam.dist=40;g.sky.set(17.2,true);g.sky.speed=.9;`);await adv(7,(u)=>`window.__game.cam.yaw=.5-${u}*1.0;1`);await g(`g.sky.speed=0;`);
// G. elevator down, night street
await g(`g.P.x=22.5;g.P.z=-34;g.P.path=null;g.snapCam();g.cam.yaw=0;g.cam.pitch=.8;g.cam.dist=26;`);p=await proj(22.5,1.5+70.3,-36.9);await click(p.x,p.y);
for(let i=0;i<(3+9)*FPS&&!(await E('window.__game.P.mode==="city"&&!window.__game.busy'));i++)await frame();
await g(`g.P.x=0;g.P.z=58;g.P.path=null;g.snapCam();g.cam.yaw=.3;g.cam.pitch=.7;g.cam.dist=38;g.crowd.list.forEach(n=>{if(Math.hypot(n.x,n.z-70)<30){n.x+=100;n.path=null}});`);await adv(.8);
p=await proj(0,0,108);await click(p.x,p.y);await adv(2);await g(`g.cam.pitch=.5;`);await waitWalk(14);
// H. home
await g(`g.P.x=64;g.P.z=146;g.P.path=null;g.snapCam();g.cam.yaw=.4;g.cam.pitch=.65;g.cam.dist=26;`);await adv(.8);
p=await proj(64,1,140.3);await click(p.x,p.y);for(let i=0;i<10*FPS&&!(await E('window.__game.P.mode==="home"&&!window.__game.busy'));i++)await frame();
await g(`g.cam.yaw=0;g.cam.pitch=.9;g.cam.dist=15;`);await adv(1.8);
const bed=JSON.parse(await E(`JSON.stringify(window.__game.interactables()[1])`));p=await proj(bed.x,.5,bed.z);await click(p.x,p.y);
for(let i=0;i<10*FPS&&!(await E('Math.abs(window.__game.sky.hour-7)<.3&&!window.__game.busy'));i++)await frame();await adv(2.4);
console.log('frames',n,'seconds',((Date.now()-T0)/1000)|0,'errors',b.errors.slice(0,3));b.close();process.exit(0);
