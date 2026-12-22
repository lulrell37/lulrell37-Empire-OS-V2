// node test-follow.mjs : A.R.A. follows him (owner 2026-12-17: "she goes wherever i go, in and out the office").
// In the office: Follow me; he walks, she trails 1-3 m behind; he takes the elevator down to the street, she is beside him there;
// he walks in the city, she keeps up at street height; Stop following sends her back to her desk. q=low, small window.
import {launch,pageUrl} from './lib.mjs';
let fails=0;const ok=(c,m)=>{console.log((c?'PASS ':'FAIL ')+m);if(!c)fails++;};
const b=await launch({w:640,h:360,port:9506});const E=b.ev;
const st=()=>E(`(()=>{const g=window.__game,a=g.AI.ara;return JSON.stringify({state:a.state,ax:a.x,az:a.z,ay:a.y,px:g.P.x,pz:g.P.z,py:g.player.position.y,mode:g.P.mode,d:Math.hypot(a.x-g.P.x,a.z-g.P.z)})})()`).then(JSON.parse);
const run=n=>E(`(()=>{const g=window.__game;for(let i=0;i<${n};i++){g.step(.05);}g.render(.05);return 1})()`);
try{
await b.open(pageUrl().replace(/\?.*$/,'')+'?q=low&t=10&capture=1&stream=1');
await E(`(()=>{const g=window.__game;g.pause(true);try{localStorage.removeItem('follow:ara')}catch(e){};g.setMode('office');g.P.x=25;g.P.z=-20;g.P.y=0;for(let i=0;i<4;i++)g.step(.05);return 1})()`);
await E(`(()=>{window.__game.followStart('ara');return 1})()`);await run(10);
let s=await st();ok(s.state==='follow'&&s.d<3.5,'she comes to his side in the office ('+s.d.toFixed(2)+' m)');
// he walks across the office floor
await E(`(()=>{const g=window.__game;g.walkTo?g.walkTo(30,-24):0;return 1})()`).catch(()=>0);
const inWall=await E(`(()=>{const g=window.__game,a=g.AI.ara;let bad=0;for(let i=0;i<60;i++){g.P.x+=.06;g.step(.05);const n=g.navFor();if(n&&n.at(g.P.x,g.P.z)&&!n.at(a.x,a.z))bad++;}return bad})()`);
ok(inWall===0,'she never stands inside a wall while following ('+inWall+' frames off the walkable floor)');
s=await st();ok(s.d>.8&&s.d<3.5,'she trails him as he walks ('+s.d.toFixed(2)+' m behind)');
ok(Math.abs(s.ay-s.py)<.6,'at his floor height ('+s.ay.toFixed(2)+' vs '+s.py.toFixed(2)+')');
// out of the office: down to the street
await E(`(()=>{const g=window.__game;g.setMode('city');g.P.x=25;g.P.z=-3;for(let i=0;i<10;i++)g.step(.05);return 1})()`);
s=await st();ok(s.mode==='city'&&s.d<3.5&&Math.abs(s.ay-s.py)<.8,'out on the street she is beside him ('+s.d.toFixed(2)+' m, y '+s.ay.toFixed(1)+')');
await E(`(()=>{const g=window.__game;for(let i=0;i<80;i++){g.P.z+=.08;g.step(.05);}return 1})()`);
s=await st();ok(s.d>.8&&s.d<3.5,'she keeps up in the city ('+s.d.toFixed(2)+' m)');
// back into the office, then stop
await E(`(()=>{const g=window.__game;g.setMode('office');g.P.x=25;g.P.z=-20;for(let i=0;i<10;i++)g.step(.05);return 1})()`);
s=await st();ok(s.d<3.5&&Math.abs(s.ay-s.py)<.6,'back in the office with him');
await E(`(()=>{window.__game.followStop('ara');return 1})()`);await run(400);
s=await st();ok(s.state!=='follow','Stop following lets her go back to work (state '+s.state+')');
ok(b.errors.length===0,'no page errors '+b.errors.slice(0,2).join(' | ').slice(0,300));
}finally{await b.close();}
console.log(fails?fails+' FAILED':'ALL PASS');process.exit(fails?1:0);
