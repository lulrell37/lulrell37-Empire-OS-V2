import fs from 'fs';
// node test-drive-across.mjs : he drives from one area into the next on the road, still in the car (owner 2026-12-17), and the
// road ends at the Latveria border. q=low, 480x270, memory watchdog. `south` = into the suburbs and back, `hills` = the valley road; none = both.
import {launch,pageUrl} from './lib.mjs';import os from 'os';
const LEG=process.argv[2]||'';let fails=0;const ok=(c,m)=>{console.log((c?'PASS ':'FAIL ')+m);if(!c)fails++;};
const b=await launch({w:480,h:270,port:9508});
const availMB=()=>{try{const m=/MemAvailable:\s+(\d+)/.exec(fs.readFileSync('/proc/meminfo','utf8'));return m?+m[1]/1024:os.freemem()/1048576;}catch(e){return os.freemem()/1048576;}};   // available, not just free: cache counts as room
const dog=setInterval(()=>{if(availMB()<(+process.env.LOOK3_GUARD_MB||1000)){console.log('FAIL memory watchdog');b.close();process.exit(2);}},1000);dog.unref();
const E=b.ev;const J=async js=>JSON.parse(await E(`(async()=>{const g=window.__game;const wait=ms=>new Promise(r=>setTimeout(r,ms));const steps=async(n,dt=.1)=>{for(let i=0;i<n;i++){g.step(dt);if(i%10===9)await wait(5);}};
  const go=async id=>{g.travel(id);for(let i=0;i<400&&g.busy;i++){g.step(.1);await wait(60);}await steps(5);};
  const out=await (async()=>{${js}})();return JSON.stringify(out);})()`));
try{
{const o=await b.open(pageUrl().replace(/\?.*$/,'')+'?q=low&t=13&capture=1&stream=1&still=1');ok(o,'page loads '+b.errors.join(' | '));}
await E('window.__game.pause(true);localStorage.clear();1');
if(LEG!=='hills'){const r=await J(`await go('tower');const d=g.drive;
  // to the city's south edge sign, facing it
  const sign={x:0,z:94};g.P.x=0;g.P.z=80;await steps(2);{const go_=()=>{const c_=d.parked();if(c_&&!d.driving){g.P.x=c_.x+2;g.P.z=c_.z;g.P.path=null;}};d.toggle();go_();d.toggle();if(!d.driving&&d.coming){d.coming=null;d.toggle();}}for(let i=0;i<150&&!d.driving;i++)await steps(10);   // dropped off at a kerb spot, he walks to it (2026-12-22)
  if(!d.driving)return {err:'no car'};d.car.x=0;d.car.z=86;d.car.yaw=0;g.P.x=0;g.P.z=86;d.keys.w=true;
  for(let i=0;i<200&&g.area==='city';i++){g.step(1/30);await wait(10);}d.keys.w=false;
  for(let i=0;i<120&&(g.busy||d.crossing);i++){g.step(.1);await wait(60);}await steps(3,1/30);
  return {area:g.area,driving:d.driving,car:d.car&&{x:d.car.x,z:d.car.z},carArea:d.car&&g.areaAt(d.car.x,d.car.z),onP:d.car&&Math.hypot(g.P.x-d.car.x,g.P.z-d.car.z)}`);
ok(r.area==='suburbs','driving to the edge takes him into the suburbs ('+JSON.stringify(r)+')');
ok(r.driving&&r.carArea==='suburbs'&&r.onP<1,'he comes out of the loading screen still driving, on the suburbs side');
const back=await J(`const d=g.drive;const z0=d.car.z;d.keys.w=true;await steps(30,1/30);const kept=d.car.z-z0;
  d.car.yaw=Math.PI;d.car.v=0;for(let i=0;i<300&&g.area==='suburbs';i++){g.step(1/30);await wait(10);}d.keys.w=false;
  for(let i=0;i<120&&(g.busy||d.crossing);i++){g.step(.1);await wait(60);}await steps(3,1/30);
  return {kept,area:g.area,driving:d.driving,carArea:d.car&&g.areaAt(d.car.x,d.car.z)}`);
ok(back.kept>1,'after arriving the car keeps driving on into the suburbs ('+(back.kept||0).toFixed(1)+' m), not caught by the sign behind it');
ok(back.area==='city'&&back.driving&&back.carArea==='city','turned round, he drives back into Empire City in the car ('+JSON.stringify(back)+')');
}
if(LEG!=='south'){const l=await J(`const d=g.drive;if(d.driving)d.toggle();await go('mansion');await steps(3);
  g.P.x=460-1417;g.P.z=-760;await steps(2);{const go_=()=>{const c_=d.parked();if(c_&&!d.driving){g.P.x=c_.x+2;g.P.z=c_.z;g.P.path=null;}};d.toggle();go_();d.toggle();if(!d.driving&&d.coming){d.coming=null;d.toggle();}}for(let i=0;i<150&&!d.driving;i++)await steps(10);if(!d.driving)return {err:'no car in wood'};
  d.car.x=462-1417;d.car.z=-760;d.car.yaw=Math.PI/2;g.P.x=462-1417;g.P.z=-760;d.keys.w=true;for(let i=0;i<120;i++){g.step(1/30);await wait(5);}d.keys.w=false;await steps(10);
  return {area:g.area,driving:d.driving,x:d.car&&d.car.x}`);
ok(l.area==='empirewood'&&l.driving,'the valley road ends in its turnaround: still in Empire Hills, in the car ('+JSON.stringify(l)+')');
}}catch(e){console.log('FAIL error',e.message);fails++;}
await b.close();console.log(fails?`${fails} FAILED`:'ALL PASS');process.exit(fails?1:0);
