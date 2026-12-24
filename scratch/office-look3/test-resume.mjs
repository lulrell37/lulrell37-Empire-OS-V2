// node test-resume.mjs : a page that Android threw away comes back where he was, at the wheel, same camera (resume.js). ?q=low
import {launch,pageUrl} from './lib.mjs';
let fails=0;const ok=(c,m)=>{console.log((c?'PASS ':'FAIL ')+m);if(!c)fails++;};
const b=await launch({w:640,h:360,port:9521});const U=pageUrl()+'?q=low&stream=1&t=14';
const J=async js=>JSON.parse(await b.ev(`(async()=>{const g=window.__game,d=g.drive,wait=ms=>new Promise(r=>setTimeout(r,ms));return JSON.stringify((await(async()=>{${js}})())??null)})()`));
ok(await b.open(U),'page loads');await b.ev('window.__game.pause(true);1');
const at=`({x:g.P.x,z:g.P.z,mode:g.P.mode,driving:d.driving,yaw:g.cam.yaw,dist:g.cam.dist,car:d.car&&{x:d.car.x,z:d.car.z,yaw:d.car.yaw}})`;
// on foot, a minute's walk from the start, the camera turned
let a=await J(`const n=g.world.nav.nearest(g.P.x+22,g.P.z,12);g.P.path=null;g.P.x=n[0];g.P.z=n[1];g.step(.1);g.cam.yaw=1.1;g.cam.dist=21;for(let i=0;i<25;i++)g.step(.1);g.cam.yaw=1.1;g.cam.dist=21;for(let i=0;i<21;i++)g.step(.1);return ${at}`);
ok(await b.open(U),'the page is loaded again');await b.ev('window.__game.pause(true);1');let c=await J(`return ${at}`);
ok(Math.hypot(a.x-c.x,a.z-c.z)<1.5,`same spot on foot (${Math.hypot(a.x-c.x,a.z-c.z).toFixed(2)} m)`);ok(Math.abs(a.dist-c.dist)<1&&Math.abs(a.yaw-c.yaw)<.2,'same camera '+JSON.stringify([a.yaw,c.yaw,a.dist,c.dist]));
// at the wheel; hidden = saved at once
a=await J(`{const go_=()=>{const c_=d.parked();if(c_&&!d.driving){g.P.x=c_.x+2;g.P.z=c_.z;g.P.path=null;}};d.toggle();go_();d.toggle();if(!d.driving&&d.coming){d.coming=null;d.toggle();}}for(let i=0;i<800&&!d.driving;i++){g.step(.05);if(i%20===19)await wait(5);}for(let i=0;i<10;i++)g.step(.05);dispatchEvent(new Event('pagehide'));return ${at}`);ok(a.driving,'he is driving');
ok(await b.open(U),'loaded again while driving');await b.ev('window.__game.pause(true);1');c=await J(`for(let i=0;i<5;i++)g.step(.05);return ${at}`);
ok(c.driving,'still at the wheel');ok(c.car&&Math.hypot(a.car.x-c.car.x,a.car.z-c.car.z)<1.5,'the car is where it was');
// the graphics context is lost and comes back (a switch of screens): the game carries on
const gl=await J(`const cv=document.querySelector('canvas'),x=cv.getContext('webgl2'),e=x.getExtension('WEBGL_lose_context');if(!e)return 'none';e.loseContext();await wait(500);const l=x.isContextLost();e.restoreContext();await wait(800);g.step(.05);g.render(.016,true);return {l,back:!x.isContextLost(),err:x.getError(),calls:g.health?1:0}`).catch(e=>String(e));
ok(gl&&gl.l&&gl.back,'a lost picture comes back '+JSON.stringify(gl));const px=await b.ev(`(()=>{window.__game.render(.016,true);const cv=document.querySelector('canvas'),x=cv.getContext('webgl2'),p=new Uint8Array(4*64);x.readPixels(0,cv.height/2|0,64,1,x.RGBA,x.UNSIGNED_BYTE,p);return p.reduce((a,v,i)=>i%4<3?a+v:a,0)})()`);ok(px>0,'and it is drawn, not black ('+px+')');
ok(!b.errors.length,'no page errors '+b.errors.slice(0,2).join(' | '));console.log(fails?fails+' FAILED':'ALL PASS');b.close();process.exit(fails?1:0);
