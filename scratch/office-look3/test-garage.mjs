// node test-garage.mjs : his private garage under the tower (owner 2026-12-17): drive up to the door on the tower's east face
// and the car goes into its bay (safe, shown there), he is inside; the elevator goes up to the penthouse and the penthouse's
// elevator back down; 🚗 in the garage drives it out onto the street; on foot in and out. q=low, 640x360, memory watchdog.
import {launch,pageUrl} from './lib.mjs';import os from 'os';
let fails=0;const ok=(c,m)=>{console.log((c?'PASS ':'FAIL ')+m);if(!c)fails++;};
const b=await launch({w:640,h:360,port:9511});
const dog=setInterval(()=>{if(os.freemem()<1.2e9){console.log('FAIL memory watchdog');b.close();process.exit(2);}},1000);dog.unref();
const E=b.ev;const J=async js=>JSON.parse(await E(`(async()=>{const g=window.__game;const wait=ms=>new Promise(r=>setTimeout(r,ms));const steps=async(n,dt=.1)=>{for(let i=0;i<n;i++){g.step(dt);if(i%10===9)await wait(5);}};
  const settle=async()=>{for(let i=0;i<80&&g.busy;i++){g.step(.1);await wait(60);}await steps(4);};
  const go=async id=>{g.travel(id);await settle();};
  const out=await (async()=>{${js}})();return JSON.stringify(out);})()`));
try{
{const o=await b.open(pageUrl().replace(/\?.*$/,'')+'?q=low&t=13&capture=1');ok(o,'page loads '+b.errors.join(' | '));}
await E('window.__game.pause(true);localStorage.clear();1');
const nav=await J(`await go('tower');const G=g.GARAGE,n=g.world.nav;return {pave:n.at(92.5,-75),road:n.at(99,-75),apron:[91,92,93,94,95,96].map(x=>n.at(x,-75))}`);
ok(nav.pave&&nav.road,'the pavement and road in front of the garage door are drivable ('+JSON.stringify(nav)+')');
const r=await J(`const d=g.drive,G=g.GARAGE;g.P.x=99;g.P.z=-60;await steps(2);{const go_=()=>{const c_=d.parked();if(c_&&!d.driving){g.P.x=c_.x+2;g.P.z=c_.z;g.P.path=null;}};d.toggle();go_();d.toggle();if(!d.driving&&d.coming){d.coming=null;d.toggle();}}for(let i=0;i<600&&!d.driving;i++){g.step(.05);if(i%20===19)await wait(5);}if(!d.driving)return {err:'no car'};   // he walks to it (one car: it waits in front of the tower)
  d.car.x=101;d.car.z=-75;d.car.yaw=-Math.PI/2;d.car.v=0;g.P.x=101;g.P.z=-75;d.keys.w=true;
  for(let i=0;i<200&&d.driving;i++){g.step(1/30);await wait(8);}d.keys.w=false;await settle();for(let i=0;i<400&&(g.garageRun.on||d.brd.busy||g.busy||g.P.act);i++){g.step(1/30);await wait(8);}await steps(6);   // the door, the lane, the bay, and out of the car
  const c=d.garaged(),m=d.meshes.tarell;return {mode:g.P.mode,home:g.P.home,driving:d.driving,garaged:!!c,slot:c&&c.slot,shown:m.visible,mx:m.position.x,mz:m.position.z,px:g.P.x,pz:g.P.z,
    nav:g.home.nav.at(g.P.x,g.P.z),items:g.interactables().map(i=>i.k)}`);
ok(r.mode==='home'&&r.home==='garage'&&!r.driving,'driving up to the door, he parks inside his garage ('+JSON.stringify(r)+')');
ok(r.garaged&&r.shown&&Math.abs(r.mx-2300+7.6)<.1,'the car is stored in bay 1 and shown there');
ok(r.nav,'he stands on open floor beside the car');
ok(['gelev','gdoor','gcar','hdoor'].every(k=>r.items.includes(k)),'the garage has the elevator, the car door, his car and the lobby door to tap');
const safe=await J(`return {risk:g.Locks.breakInRisk({locked:false,inGarage:g.drive.inGarage(),hour:2}),toggle:(g.setMode('city'),g.P.x=60,g.P.z=-40,g.drive.toggle()),driving:g.drive.driving}`);await J(`g.drive.coming=null;g.drive.put(g.drive.who,{x:0,z:0,yaw:0,garage:'pent',slot:0,area:'city'});await settle();return 1`);
ok(safe.risk===0&&safe.toggle===true&&!safe.driving,'a car in the garage is safe, and 🚗 out in the city has it brought to the road ('+JSON.stringify(safe)+')');
const up=await J(`g.enterHome('garage');await settle();g.act('gelev',g.interactables().find(i=>i.k==='gelev'));await settle();const a={mode:g.P.mode,home:g.P.home};
  g.leaveMenu();await steps(2);const opts=[...document.querySelectorAll('#dlg button, .dlg button, button')].map(b=>b.textContent).filter(t=>/garage|street/i.test(t));
  return {...a,opts}`);
ok(up.mode==='home'&&up.home==='tarell','the garage elevator takes him up to the penthouse ('+JSON.stringify(up)+')');
ok(up.opts.some(t=>/garage/i.test(t)),"the penthouse elevator offers 'Down to the garage'");
const out=await J(`g.enterHome('garage');await settle();const d=g.drive;d.toggle();for(let i=0;i<900&&!(d.driving&&!g.garageRun.on);i++){g.step(1/30);await wait(8);}await settle();await steps(3,1/30);
  const a={mode:g.P.mode,driving:d.driving,garaged:d.inGarage(),x:d.car&&d.car.x,z:d.car&&d.car.z,area:g.area};
  d.keys.w=true;await steps(30,1/30);d.keys.w=false;a.moved=d.car&&d.car.x-a.x;a.stillOut=g.P.mode==='city'&&d.driving;return a;`);
ok(out.mode==='city'&&out.driving&&!out.garaged&&out.area==='city','🚗 in the garage drives the car out onto the street ('+JSON.stringify(out)+')');
ok(out.moved>1&&out.stillOut,'it drives away from the door without being pulled back in');
const foot=await J(`const d=g.drive;if(d.driving)d.toggle();await steps(3);g.P.x=93;g.P.z=-75;await steps(2);
  g.act('garage',g.interactables().find(i=>i.k==='garage'));await settle();const a={mode:g.P.mode,home:g.P.home,nav:g.home.nav.at(g.P.x,g.P.z)};
  g.leaveHome();await settle();a.after={mode:g.P.mode,x:g.P.x,z:g.P.z,nav:g.world.nav.at(g.P.x,g.P.z)};return a;`);
ok(foot.mode==='home'&&foot.home==='garage'&&foot.nav,'on foot, the garage door lets him in ('+JSON.stringify(foot)+')');
ok(foot.after.mode==='city'&&foot.after.nav,'the lobby door puts him back on the pavement');
// Sims walls (owner, 2026-12-17): the walls button shows everywhere (2026-12-19) and cycles up / cutaway / down
const w=await J(`const b=document.getElementById('bWalls');const r={city:b.hidden};g.act('garage',g.interactables().find(i=>i.k==='garage'))||0;await settle();
  if(g.P.mode!=='home'){g.P.x=93;g.P.z=-75;await steps(2);g.act('garage',g.interactables().find(i=>i.k==='garage'));await settle();}
  r.home=!b.hidden;r.titles=[];for(let i=0;i<3;i++){b.click();r.titles.push(b.title);}r.stored=localStorage.getItem('ec.walls');g.leaveHome();await settle();r.back=b.hidden;return r;`);
ok(!w.city&&w.home&&!w.back,'the walls button shows in a home and out of it ('+JSON.stringify(w)+')');
ok(new Set(w.titles).size===3&&w.titles.some(t=>/down/.test(t))&&w.titles.some(t=>/up/.test(t))&&w.titles.some(t=>/cutaway/.test(t)),'it cycles walls up / cutaway / walls down');
}catch(e){console.log('FAIL error',e.message);fails++;}
await b.close();console.log(fails?`${fails} FAILED`:'ALL PASS');process.exit(fails?1:0);
