// node test-drive-cam.mjs : while he drives, the camera goes back behind the car by itself after he looks round (owner, 2026-12-26: "caera should auto go back to position when im driving").
import {launch,pageUrl} from './lib.mjs';let fails=0;const ok=(c,m)=>{console.log((c?'PASS ':'FAIL ')+m);if(!c)fails++;};const b=await launch({w:480,h:270,port:9664});
try{ok(await b.open(pageUrl()+'?q=low&t=13&capture=1&stream=1&people=0'),'page loads');
const r=JSON.parse(await b.ev(`(()=>{const g=window.__game;g.pause(true);const T=g.cars.sim,D=g.drive,P=g.P,cam=g.cam,e=T.edges.find(e=>g.areaAt(...e.mid)==='city'&&e.s1-e.s0>60),p=T.pose(e,1,e.s0+5,T.laneOff(e,0)),wrap=a=>Math.atan2(Math.sin(a),Math.cos(a)),off=()=>+Math.abs(wrap(cam.yaw-D.car.yaw-Math.PI)).toFixed(2),run=(s,v)=>{for(let i=0;i<s*20;i++){if(v!=null)D.car.v=v;g.step(.05);}};
P.mode='city';P.x=p.x;P.z=p.z;g.step(.1);D.getIn({x:p.x,z:p.z,yaw:p.yaw});for(let i=0;i<30&&!D.driving;i++)g.step(.1);if(!D.driving){D.car={x:p.x,z:p.z,yaw:p.yaw,v:0};D.owner=D.who;D.driving=true;P.act={hide:true,drive:true};D.seat();}
const c=()=>({x:D.car.x,z:D.car.z}),o={start:off()};const home=c();const back=()=>{D.car.x=home.x;D.car.z=home.z;P.x=home.x;P.z=home.z;};
run(.3,0);g.turnBy(1.4,.2);o.right=off();run(.6,6);o.held=off();run(3,6);o.moving=off();back();
g.turnBy(-1.6,0);run(6,0);o.stopped=off();
g.panBy(300,120);o.loose=!!cam.loose;run(4,6);o.looseAfter=!!cam.loose;o.pan=off();o.far=+Math.hypot(cam.tx-D.car.x,cam.tz-D.car.z).toFixed(1);return JSON.stringify(o);})()`));console.log(JSON.stringify(r));
ok(r.held>1,'his own look round is kept for a moment');ok(r.moving<.25,'then back behind the car');ok(r.stopped<.25,'at a stop too');ok(r.loose&&!r.looseAfter&&r.pan<.3&&r.far<6,'after sliding the view away as well');
ok(!b.errors.length,'no page errors '+b.errors.slice(0,2).join('|'));}catch(e){fails++;console.log('FAIL',String(e.message||e).slice(0,500));}finally{b.close();}console.log(fails?fails+' FAILED':'ALL PASS');process.exit(fails?1:0);
