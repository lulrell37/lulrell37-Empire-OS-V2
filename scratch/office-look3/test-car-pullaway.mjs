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
 await J(`const c=d.parked();g.P.x=c.x+2;g.P.z=c.z;g.P.path=null;d.toggle();await steps(4);return 1`);
 const r=await J(`const ev=[];const c=d.car,start=[c.x,c.z],hp0=Math.round((d.damage()||{hp:100}).hp),meet=C.meet.bind(C),wall=C.wall.bind(C),went=()=>+Math.hypot(c.x-start[0],c.z-start[1]).toFixed(1);
   C.meet=(a,b2,h)=>{const o=a.his?b2.o:a.o;ev.push({at:went(),k:o.parked?'parked':(o.kind||'?')});meet(a,b2,h);};C.wall=(bd,v,dx,dz)=>{ev.push({at:went(),k:'wall'});wall(bd,v,dx,dz);};
   for(let i=0;i<60;i++){d.keys.w=true;g.step(1/30);if(i%10===9)await wait(3);}d.keys.w=false;C.meet=meet;C.wall=wall;
   return {went:went(),first:ev[0]||null,hp0,hp:Math.round((d.damage()||{hp:100}).hp)}`);
 ok(r.went>8&&(!r.first||r.first.at>10),'he pulls away freely: no hit in the first 10 m '+JSON.stringify(r));
 // delivered (owner, 2026-12-24): his car is far away; pressing Car brings it to the nearest road, he stays standing where he is, walks over and gets in himself
 const dr=await J(`d.getOut();await steps(10);d.put(d.who,{x:70,z:154,yaw:0,area:'suburbs'});d.stand=null;const P=g.P;P.x=0;P.z=-8;P.path=null;await steps(5);const p0=[P.x,P.z];
   d.toggle();const came=!!d.coming,m=Object.values(d.meshes);const pk=d.parked();let far=0;const at={x:+pk.x.toFixed(1),z:+pk.z.toFixed(1),inLane:T.inLane(pk.x,pk.z),far:+Math.hypot(pk.x-P.x,pk.z-P.z).toFixed(1)};
   for(let i=0;i<260;i++){g.step(.05);far=Math.max(far,Math.hypot(P.x-p0[0],P.z-p0[1]));if(i%20===19)await wait(5);}const o={came,at,still:far,driving:d.driving,coming:!!d.coming};
   P.x=pk.x+2;P.z=pk.z;P.path=null;await steps(2);dispatchEvent(new KeyboardEvent('keydown',{code:'KeyE',bubbles:true}));await steps(4);o.inIt=d.driving;d.getOut();await steps(5);
   d.put(d.who,{x:0,z:0,yaw:0,garage:'pent',slot:0,area:'city'});P.x=0;P.z=-8;P.path=null;d.toggle();o.garage=!d.inGarage()&&!d.driving;return o`);
 ok(dr.at&&!dr.at.inLane&&dr.at.far<60&&dr.still<.01&&!dr.driving&&!dr.coming,'Car brings it to a kerb near him, and he stays where he is, on foot '+JSON.stringify(dr));ok(dr.inIt,'beside it, E opens the door');ok(dr.garage,'it comes from his garage too');
 // left running (owner, 2026-12-24): out with the engine on, it stays on, and is on when he is back; switched off first, it stays off
 const en=await J(`const P=g.P,o={},k=d.meshes[d.who].userData.kit;d.coming=null;d.pad={throttle:0,steer:0};for(let i=0;i<400&&d.parked().garage;i++)d.put(d.who,{x:0,z:0,yaw:0,area:'city'});const c=d.parked();P.x=c.x+2;P.z=c.z;P.path=null;await steps(3);d.getIn(c);await steps(5);d.ctl.lights=1;o.on=d.ctl.engine;d.getOut({quiet:true});await steps(30);o.left=!!(d.parked().on&&d.parked().on.e);o.hum=!!d.ctl.humming;o.lamp=k?k.headL.emissiveIntensity:null;const p=d.parked();P.x=p.x+2;P.z=p.z;P.path=null;d.getIn(p);await steps(5);o.back=d.ctl.engine&&d.ctl.lights===1;d.ctl.do('engine');d.ctl.lights=0;d.getOut({quiet:true});await steps(10);o.off=!d.parked().on&&!d.ctl.humming;return o`);
 ok(en.on&&en.left&&en.hum&&en.back&&en.off&&(en.lamp==null||en.lamp>2),'he gets out with the engine on and it keeps running, lights too; switched off, it stays off '+JSON.stringify(en));
 ok(b.errors.length===0,'no page errors '+b.errors.slice(0,2));
}finally{b.close();}
console.log(fails?fails+' FAILED':'ALL PASS');process.exit(fails?1:0);
