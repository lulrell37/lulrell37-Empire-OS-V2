// (cars are stopped: he starts in the road, and since traffic drives on the right a car runs him over and cancels the walk)
// Phone check: portrait touch viewport, low-quality path (no shadows), tap-to-move, pinch zoom, panels fit the screen.
import {launch,pageUrl} from './lib.mjs';import path from 'path';
let fails=0;const ok=(c,m)=>{console.log((c?'PASS ':'FAIL ')+m);if(!c)fails++;};
const b=await launch({w:390,h:844,mobile:true,port:9442});const E=b.ev;
await b.send('Emulation.setTouchEmulationEnabled',{enabled:true,maxTouchPoints:5});
ok(await b.open(pageUrl()+'?capture=1&t=10&still=1&q=low'),'loads on a phone-size screen');
ok(await E('window.__game.mobile'),'phone profile: shadows off, thinner far city, capped pixel ratio');
await E('window.__game.pause(true);window.__game.crowd.list.forEach(n=>{n.x+=400;n.path=null});window.__game.cars.paused=true;window.__game.cars.sim.cars.forEach(c=>c.v=0);window.__game.P.x=25;window.__game.P.z=-3;window.__game.snapCam();window.__game.render(.1,true);1');
const gp=JSON.parse(await E('JSON.stringify(window.__game.project(28.5,0,-4))'));
await b.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x:gp.x,y:gp.y,id:1}]});await b.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
await E('(()=>{const g=window.__game;for(let i=0;i<200&&g.P.path;i++)g.step(.05);})()');const x=await E('window.__game.P.x');ok(Math.abs(x-28.5)<1.5,`tap-to-move with a finger (x=${x.toFixed(1)})`);
const d0=await E('window.__game.cam.dist');
await b.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x:120,y:400,id:1},{x:270,y:400,id:2}]});
for(let k=1;k<=6;k++)await b.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x:120-k*15,y:400,id:1},{x:270+k*15,y:400,id:2}]});
await b.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});const d1=await E('window.__game.cam.dist');ok(d1<d0,`pinch-out zooms in (${d0.toFixed(0)} -> ${d1.toFixed(0)})`);
// his rule, 2026-12-13: "1 click hold to drag, double click hold to rotate camera"
const swipe=async()=>{await b.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x:100,y:300,id:1}]});for(let k=1;k<=6;k++)await b.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x:100+k*25,y:300,id:1}]});await b.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});};
const camAt=async()=>JSON.parse(await E('JSON.stringify([window.__game.cam.yaw,window.__game.cam.px||0,window.__game.cam.pz||0,!!window.__game.cam.loose])'));
{const a=await camAt();await swipe();const c=await camAt();ok(c[3]&&Math.abs(c[0]-a[0])<.01,'one finger held and dragged moves the view, without turning it');
 await new Promise(r=>setTimeout(r,500));await b.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x:100,y:300,id:1}]});await b.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});await swipe();const d=await camAt();ok(Math.abs(d[0]-c[0])>.3,'tap then hold and drag turns the camera');}
await E('window.__game.render(.1,true);1');await b.shot('out/m-city.png');
await E(`(()=>{const g=window.__game;g.setMode('office');g.P.x=25;g.P.z=-26;g.snapCam();g.cam.dist=30;g.selectPersona('rogue');g.render(.1,true);})()`);
const fit=JSON.parse(await E(`(()=>{const r=document.getElementById('panel').getBoundingClientRect();return JSON.stringify({l:r.left,r:r.right,w:innerWidth,sw:document.documentElement.scrollWidth})})()`));ok(fit.l>=0&&fit.r<=fit.w+1&&fit.sw<=fit.w+1,'persona panel fits a 390 px phone with no sideways scroll');
await b.shot('out/m-office.png');
ok(b.errors.length===0,'no page errors '+b.errors.slice(0,2).join(' | '));b.close();console.log(fails?`${fails} FAILED`:'ALL PASSED');process.exit(fails?1:0);
