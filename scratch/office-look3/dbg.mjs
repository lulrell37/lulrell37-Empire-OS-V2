import {launch} from './lib.mjs';import path from 'path';
const b=await launch();await b.open('file://'+path.resolve('dist/empire-look3.html')+'?capture=1&t=20&still=1');
const click=async(x,y)=>{await b.send('Input.dispatchMouseEvent',{type:'mousePressed',x,y,button:'left',clickCount:1,buttons:1});await b.send('Input.dispatchMouseEvent',{type:'mouseReleased',x,y,button:'left',clickCount:1});};
await b.ev(`(()=>{const g=window.__game;g.pause(true);g.setMode('office');g.P.x=22.5;g.P.z=-34;g.snapCam();g.cam.yaw=0;g.cam.pitch=.8;g.cam.dist=26;g.render(.1,true);})()`);
const p=JSON.parse(await b.ev(`JSON.stringify(window.__game.project(22.5,71.8,-36.9))`));console.log(p);
console.log(await b.ev(`(()=>{const g=window.__game;const h=g.planeHit(${p.x},${p.y},70.35);return JSON.stringify({h,el:document.elementFromPoint(${p.x},${p.y}).id,its:g.interactables().map(i=>[i.k,i.x,i.z,i.r]),pick:g.pickPersona(${p.x},${p.y})})})()`));
await click(p.x,p.y);console.log(await b.ev(`JSON.stringify({path:window.__game.P.path,busy:window.__game.busy})`));
b.close();process.exit(0);
