// node test-car-pullaway.mjs [hour]: his car isn't left in a driving lane, and pulling away he doesn't hit anything in the first 10 m
// (owner, 2026-12-22: "as I start to drive it's like I hit an invisible something… my car gets damaged and I can't drive forward": it was
// parked in Flagler Street's only lane, traffic went round it, and the bus pulling back in sat right in front of him). ~40 s, q=low.
import {launch,pageUrl} from './lib.mjs';
const T0=process.argv[2]||14;let fails=0;const ok=(c,m)=>{console.log((c?'PASS ':'FAIL ')+m);if(!c)fails++;};
const b=await launch({w:640,h:360,port:9496}),E=b.ev;
const J=async js=>JSON.parse(await E(`(async()=>{const g=window.__game,wait=ms=>new Promise(r=>setTimeout(r,ms)),steps=async(n,dt=1/30)=>{for(let i=0;i<n;i++){g.step(dt);if(i%10===9)await wait(5);}};const C=g.crash(),d=g.drive,T=g.cars.sim;return JSON.stringify(await (async()=>{${js}})());})()`));
try{ok(await b.open(pageUrl()+'?q=low&capture=1&stream=1&t='+T0),'page loads');await E('window.__game.pause(true);1');
 const at=await J(`await steps(40,.1);const pk=d.parked();return pk&&{x:+pk.x.toFixed(1),z:+pk.z.toFixed(1),inLane:T.inLane(pk.x,pk.z)}`);
 ok(at&&!at.inLane,'his car is parked at the kerb, not in a driving lane '+JSON.stringify(at));
 await J(`d.toggle();for(let i=0;i<600&&!d.driving;i++){g.step(.05);if(i%20===19)await wait(5);}return 1`);
 const r=await J(`const ev=[];const c=d.car,start=[c.x,c.z],hp0=Math.round((d.damage()||{hp:100}).hp),meet=C.meet.bind(C),wall=C.wall.bind(C),went=()=>+Math.hypot(c.x-start[0],c.z-start[1]).toFixed(1);
   C.meet=(a,b2,h)=>{const o=a.his?b2.o:a.o;ev.push({at:went(),k:o.parked?'parked':(o.kind||'?')});meet(a,b2,h);};C.wall=(bd,v,dx,dz)=>{ev.push({at:went(),k:'wall'});wall(bd,v,dx,dz);};
   for(let i=0;i<60;i++){d.keys.w=true;g.step(1/30);if(i%10===9)await wait(3);}d.keys.w=false;C.meet=meet;C.wall=wall;
   return {went:went(),first:ev[0]||null,hp0,hp:Math.round((d.damage()||{hp:100}).hp)}`);
 ok(r.went>8&&(!r.first||r.first.at>10),'he pulls away freely: no hit in the first 10 m '+JSON.stringify(r));
 // dropped off: his car is far away, he presses Car in the middle of downtown
 const dr=await J(`d.getOut();await steps(10);d.put(d.who,{x:70,z:154,yaw:0,area:'suburbs'});d.stand=null;const P=g.P;P.x=0;P.z=-8;P.path=null;await steps(5);
   d.toggle();const pk=d.parked();const at=pk&&{x:+pk.x.toFixed(1),z:+pk.z.toFixed(1),inLane:T.inLane(pk.x,pk.z),far:+Math.hypot(pk.x,pk.z+8).toFixed(1)};
   for(let i=0;i<600&&!d.driving;i++){g.step(.05);if(i%20===19)await wait(5);}const c=d.car;return {at,driving:d.driving,car:c&&{x:+c.x.toFixed(1),z:+c.z.toFixed(1),inLane:T.inLane(c.x,c.z)}}`);
 ok(dr.at&&!dr.at.inLane&&dr.driving&&dr.car&&!dr.car.inLane,'a car dropped off for him is put in a parking spot, not the street, and he gets in '+JSON.stringify(dr));
 ok(b.errors.length===0,'no page errors '+b.errors.slice(0,2));
}finally{b.close();}
console.log(fails?fails+' FAILED':'ALL PASS');process.exit(fails?1:0);
