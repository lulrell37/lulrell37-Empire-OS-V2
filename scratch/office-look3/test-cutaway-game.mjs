// node test-cutaway-game.mjs : cutaway walls and the free camera in the real game, S.T.E.P.H.A.N.I.E.'s house. SHOTS=dir for pictures; PART=office for the office, walls for only the pictures of her walls.
import {launch,pageUrl} from './lib.mjs';import {isDown} from './src/wallCut.js';import fs from 'fs';
let fails=0;const ok=(c,m)=>{console.log((c?'PASS ':'FAIL ')+m);if(!c)fails++;};const D=process.env.SHOTS;if(D)fs.mkdirSync(D,{recursive:true});
const b=await launch({w:process.env.PART==='walls'?760:900,h:process.env.PART==='walls'?360:420,port:9577}),E=b.ev;const J=async js=>JSON.parse(await E(`(async()=>{const g=window.__game,P=g.P,wait=ms=>new Promise(r=>setTimeout(r,ms)),run=async(n,dt=.05)=>{for(let i=0;i<n;i++){g.step(dt);if(i%5===0){g.render(dt,true);await wait(20);}}};return JSON.stringify(await(async()=>{${js}})()??null);})()`));
try{ok(await b.open(pageUrl()+'?q=low&t=12&capture=1&stream=1'+(process.env.PART==='office'?'':'&at=empirewood')),'page loads '+b.errors.slice(0,2).join(' | '));await E('window.__game.pause(true);1');let r;
if(process.env.PART!=='office'){
await J(`if(g.area!=='empirewood')g.travel('mansion');for(let i=0;i<120&&(g.busy||g.area!=='empirewood');i++){await run(1);await wait(100);}for(let i=0;i<20;i++){g.step(.05);await wait(60);}g.enterHome('mansion');for(let i=0;i<80&&(g.busy||P.mode!=='home');i++){await run(2);await wait(100);}for(let i=0;i<60;i++){g.step(.05);if(i%6===0)g.render(.05,true);await wait(70);}g.WALLS.set(1,true);`);
r=await J(`return {m:P.mode,h:P.home,ox:g.home.ox,oz:g.home.oz,b:g.home.bounds(),on:g.CUT.uMapOn.value,w:g.CUT.uWall.value}`);ok(r.m==='home'&&r.on===1&&r.w===1,'in her house, cutaway on '+JSON.stringify(r));const B=r.b;
if(process.env.PART!=='walls'){r=await J(`const out=[];for(const [x,z] of [[${B[0]},${B[1]}],[${B[2]},${B[3]}]]){for(let i=0;i<300;i++){const dx=x-g.cam.px||0,dz=z-g.cam.pz||0;g.cam.yaw=0;g.panBy(x<g.home.ox?8:-8,z<g.home.oz?8:-8);}out.push([g.cam.px,g.cam.pz]);}return out`);
ok(Math.hypot(r[0][0]-r[1][0],r[0][1]-r[1][1])>50,'the camera goes from one corner of the house to the other '+JSON.stringify(r));}
for(const [f,i,y] of [[0,0,.5],[0,1,3.7],[1,0,.5]]){await J(`g.home.setView(${f});g.cam.loose=true;g.cam.px=g.home.ox;g.cam.pz=g.home.oz;g.cam.yaw=${y};g.cam.pitch=.72;g.cam.dist=46;await run(30);`);if(D)await b.shot(`${D}/steph-f${f}-${i}.png`);}
await J(`g.home.setView(0);g.cam.px=g.home.ox+12;g.cam.pz=g.home.oz-6;g.cam.yaw=.6;g.cam.pitch=.6;g.cam.dist=17;await run(30);`);if(D)await b.shot(D+'/steph-close.png');
await J(`g.WALLS.set(0,true);await run(6)`);r=await J(`return g.CUT.uWall.value`);ok(r===0,'walls up still works');await J(`g.WALLS.set(2,true);g.cam.px=g.home.ox;g.cam.pz=g.home.oz;g.cam.dist=46;await run(20)`);if(D)await b.shot(D+'/steph-down.png');
}else{   // the office on its own (PART=office): with the mansion still loaded the two together are more than he ever has open
await J(`g.WALLS.set(1,true);g.setMode('office');const e=g.office.elev.go;P.x=e[0]-2;P.z=e[1];P.path=null;g.snapCam();g.cam.yaw=.4;g.cam.pitch=.75;g.cam.dist=30;for(let i=0;i<60;i++){await run(1);await wait(80);}`);r=await J(`return [P.mode,g.CUT.uMapOn.value]`);ok(r[0]==='office'&&r[1]===1,'the office too '+r);if(D)await b.shot(D+'/office.png');
}
ok(!b.errors.length,'no errors '+b.errors.slice(0,3).join(' | '));}catch(e){console.log('FAIL',String(e).slice(0,600));fails++;}finally{b.close();}
console.log(fails?fails+' FAILED':'ALL PASS');process.exit(fails?1:0);
