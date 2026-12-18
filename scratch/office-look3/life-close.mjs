// Close-up stills of run 2 of the life sim: Batman on patrol beside him, a baby in the bassinet, a toddler on a photo-built
// body, Elisa expecting, the street and workplace signs. Light: ?q=low, small window, memory watchdog.   node life-close.mjs [outdir]
import {launch,pageUrl} from './lib.mjs';import fs from 'fs';import {execSync} from 'child_process';
const OUT=process.argv[2]||'out/close';fs.mkdirSync(OUT,{recursive:true});
const PORT=9495,U=`[u]ser-data-dir=/tmp/chr-look3-${PORT}`;try{execSync(`pkill -f '${U}' || true`);}catch{}
const b=await launch({w:900,h:560,port:PORT});
const dog=setInterval(()=>{try{const kb=execSync(`for p in $(pgrep -f ${U}); do awk '/^Pss:/{print $2}' /proc/$p/smaps_rollup 2>/dev/null; done | awk '{s+=$1} END {print s+0}'`).toString().trim()|0;if(kb/1024>4000){console.log('memory watchdog');b.close();process.exit(1);}}catch{}},1000);
await b.open(pageUrl()+'?q=low&capture=1&stream=1&t=12&still=1');
const JA=js=>b.ev(`(async()=>{const g=window.__game;${js}})()`);
await JA(`g.pause(true);document.querySelectorAll('.hud,#phone,#hint').forEach(e=>e.style.visibility='hidden');`);
const wait=n=>`for(let i=0;i<${n};i++){g.step(.1);await new Promise(r=>setTimeout(r,60));}`;
const go=t=>`g.travel('${t}');for(let i=0;i<120&&g.busy;i++){g.step(.1);await new Promise(r=>setTimeout(r,60));}${wait(10)}`;
const look=(cx,cy,cz,lx,ly,lz)=>`g.camera.position.set(${cx},${cy},${cz});g.camera.lookAt(${lx},${ly},${lz});g.camera.fov=45;g.camera.updateProjectionMatrix();g.renderer.render(g.scene,g.camera);`;
const shot=async n=>{await b.shot(`${OUT}/${n}.png`);console.log(n,b.errors.length?b.errors.slice(-1)[0].slice(0,200):'ok');};
// Batman beside him downtown
await JA(`${go('city')}const r=g.sim.startPatrol(22);g.play.setPatrol(r.crimes);g.P.x=0;g.P.z=-20;g.P.yaw=0;${wait(30)}const P=g.P,bt=g.play.bat;
  for(const m of g.play.bat?[bt]:[]){m.fig.traverse(o=>{});}const cx=(P.x+bt.x)/2,cz=(P.z+bt.z)/2;g.play.bat.fig.userData.setPose&&0;${look('cx+1.5','2.4','cz+5.5','cx','1.2','cz')}`);
await shot('batman-patrol');
// the coffee bar sign and the corner
await JA(`g.sim.endPatrol();const s=g.play.spots.find(x=>x.id==='work:barista');g.P.x=s.x+2;g.P.z=s.z+3;${wait(5)}${look('s.x+3','3','s.z+8','s.x','1.8','s.z')}`);
await shot('sign-coffee');
// a baby at home, then a toddler
await JA(`const r=g.sim.newKid([g.life.s.player],'Ava','f','close');window.__kid=r.id;g.enterHome('tarell');for(let i=0;i<40&&g.busy;i++){g.step(.1);await new Promise(r=>setTimeout(r,60));}${wait(10)}
  const m=g.play.members.find(x=>x.id===r.id);g.P.x=m.x+1.5;g.P.z=m.z+1.5;${wait(3)}${look('m.x+1.1','1.6','m.z+1.2','m.x','.6','m.z')}`);
await shot('baby-bassinet');
await JA(`g.sim.ageUp(window.__kid);${wait(10)}let m=null;for(let i=0;i<160&&!(m&&m.body);i++){m=g.play.members.find(x=>x.id===window.__kid&&x.kind==='body');g.step(.1);await new Promise(r=>setTimeout(r,60));}
  g.P.x=m.x+2.5;g.P.z=m.z+2.5;${wait(3)}m.body.lod(1);${wait(40)}g.P.x=m.x+3;g.P.z=m.z+3;${wait(2)}${look('m.x+1.4','1.1','m.z+1.8','m.x','.5','m.z')}`);
await shot('toddler');
// Elisa expecting, in Dion's house
await JA(`g.sim.s.pregnancies.push({mother:'elisa',father:'dion',start:Date.now()-1.6*864e5,due:Date.now()+.4*864e5,ready:false});g.leaveHome&&g.leaveHome();${wait(15)}${go('dion')}g.enterHome('dion');for(let i=0;i<40&&g.busy;i++){g.step(.1);await new Promise(r=>setTimeout(r,60));}${wait(10)}
  const m=g.play.members.find(x=>x.id==='elisa');m.path=null;m.wait=99;g.P.x=m.x+3;g.P.z=m.z;${wait(3)}m.body.lod(1);${wait(40)}m.yaw=Math.PI/2;m.fig.rotation.y=m.yaw;g.P.x=m.x+6;g.P.z=m.z+6;m.wait=99;${wait(2)}m.fig.rotation.y=Math.PI/2;m.body.setPose({},.1);${look('m.x+2.6','1.4','m.z+.4','m.x','1.0','m.z')}`);
await shot('elisa-expecting');
await JA(`const m=g.play.members.find(x=>x.id==='dina');m.body.lod(1);${wait(30)}const e=g.play.members.find(x=>x.id==='elisa');${look('(m.x+e.x)/2+3','1.6','(m.z+e.z)/2+3','(m.x+e.x)/2','1','(m.z+e.z)/2')}`);
await shot('dion-house-family');
console.log('errors',b.errors.slice(0,3));clearInterval(dog);b.close();process.exit(0);
