// node clip4.mjs -> out/frames4/*.png : rigged personas walking, sitting and talking in the office; also prints a swiftshader frame time
import {launch} from './lib.mjs';import path from 'path';import fs from 'fs';
const FPS=6,DT=1/FPS;fs.rmSync('out/frames4',{recursive:true,force:true});fs.mkdirSync('out/frames4',{recursive:true});
const b=await launch({w:640,h:360,port:9447});const E=b.ev;let n=0;
await b.open('file://'+path.resolve('dist/empire-look3.html')+'?capture=1&t=11');
await E('window.__game.pause(true);1');
await E(`(()=>{const g=window.__game;g.setMode('office');g.P.x=12;g.P.z=-18;g.snapCam();for(let i=0;i<20;i++)g.step(.2);1})()`);
const t0=Date.now();
for(let i=0;i<6*FPS;i++){await E(`(()=>{const g=window.__game;g.step(${DT});g.render(${DT});const c=g.cam;if(c){c.yaw+=.008;}return 1})()`);await b.shot(`out/frames4/${String(n++).padStart(4,'0')}.png`);}
console.log('frames',n,'ms/frame incl screenshot',((Date.now()-t0)/n).toFixed(0));
const ms=await E(`(()=>{const g=window.__game;const t=performance.now();for(let i=0;i<30;i++){g.step(.016);g.render(.016);}return (performance.now()-t)/30})()`);
console.log('step+render ms (swiftshader CPU, not a phone)',ms);
b.close();process.exit(0);
