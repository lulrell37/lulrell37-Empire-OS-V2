// node test-wasd.mjs : real key presses (WASD, arrows, space) drive his car. ?q=low, 640x360, guard in lib.mjs.
import {launch,pageUrl} from './lib.mjs';
let fails=0;const ok=(c,m)=>{console.log((c?'PASS ':'FAIL ')+m);if(!c)fails++;};
const b=await launch({w:640,h:360,port:9517});
const J=async js=>JSON.parse(await b.ev(`(async()=>{const g=window.__game,d=g.drive,wait=ms=>new Promise(r=>setTimeout(r,ms)),steps=async(n,dt=1/30)=>{for(let i=0;i<n;i++){g.step(dt);if(i%10===9)await wait(5);}};return JSON.stringify((await(async()=>{${js}})())??null);})()`));
const VK={w:87,a:65,s:83,d:68,ArrowUp:38,ArrowLeft:37,' ':32};
const key=(type,k)=>b.send('Input.dispatchKeyEvent',{type,key:k,code:k===' '?'Space':k.length===1?'Key'+k.toUpperCase():k,windowsVirtualKeyCode:VK[k.length===1?k.toLowerCase():k]});
const down=k=>key('keyDown',k),up=k=>key('keyUp',k);
ok(await b.open(pageUrl()+'?q=low&capture=1&stream=1&t=14'),'page loads');await b.ev('window.__game.pause(true);1');
let r=await J(`await steps(20,.1);{const go_=()=>{const c_=d.parked();if(c_&&!d.driving){g.P.x=c_.x+2;g.P.z=c_.z;g.P.path=null;}};d.toggle();go_();d.toggle();if(!d.driving&&d.coming){d.coming=null;d.toggle();}}for(let i=0;i<800&&!d.driving;i++){g.step(.05);if(i%20===19)await wait(5);}return d.driving`);ok(r,'he is in his car');
// a straight, empty piece of road for every try
const spot=await J(`const free=d.free(),T=g.cars.sim;for(const c of T.cars.filter(c=>!c.path)){const S=Math.sin(c.yaw),C=Math.cos(c.yaw);let good=!d.h.exits.some(e=>Math.hypot(e.x-c.x,e.z-c.z)<60);
  for(let f=-14;good&&f<=24;f+=1)for(const l of[-4,-2,0,2,4])if(!free(c.x+S*f+C*l,c.z+C*f-S*l)){good=false;break;}if(good)return {x:c.x,z:c.z,yaw:c.yaw};}return null`);ok(spot,'an open stretch of road '+JSON.stringify(spot));
const reset=`g.cars.sim.cars.length=0;g.cars.sim.parked.length=0;Object.assign(d.car,{x:${spot.x},z:${spot.z},yaw:${spot.yaw},v:0});g.P.x=d.car.x;g.P.z=d.car.z;`;
const run=async(keys,n=30,v=0)=>{await J(reset+`d.car.v=${v};return 1`);for(const k of keys)await down(k);const q=await J(`const y=d.car.yaw,z=d.car.z,x=d.car.x;for(let i=0;i<${n};i++){g.cars.sim.cars.length=0;g.cars.sim.parked.length=0;g.step(1/30);}const X=d.car.x-x,Z=d.car.z-z,S=Math.sin(y),C=Math.cos(y);return {driving:d.driving,v:+d.car.v.toFixed(2),fwd:+(X*S+Z*C).toFixed(2),left:+(X*C-Z*S).toFixed(2)}`);for(const k of keys)await up(k);return q;};
const w=await run(['w']);ok(w.v>1&&w.fwd>.5,'W drives forward '+JSON.stringify(w));
const s=await run(['s']);ok(s.v<-.3&&s.fwd<0,'S backs up '+JSON.stringify(s));
const a=await run(['w','a'],30,6),d=await run(['w','d'],30,6);ok(a.left>.2,'A steers left '+JSON.stringify({a,d}));
ok(d.left<-.2,'D steers right');
const W=await run(['W']);ok(W.v>1,'with caps lock on too');const u=await run(['ArrowUp']);ok(u.v>1,'the arrow keys too');
const n=await run([],30,10),sp=await run([' '],30,10);ok(sp.v<n.v-1,`space brakes (${sp.v} against ${n.v} rolling)`);
r=await J(`return Object.values(d.keys).some(Boolean)`);ok(!r,'nothing stays pressed after letting go');
ok(!b.errors.length,'no page errors '+b.errors.slice(0,2).join(' | '));console.log(fails?fails+' FAILED':'ALL PASS');b.close();process.exit(fails?1:0);
