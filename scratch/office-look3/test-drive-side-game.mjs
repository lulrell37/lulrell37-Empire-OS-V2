// node test-drive-side-game.mjs : his car, a patrol with Batman and a lab experiment with S.T.E.P.H.A.N.I.E., in the real game.
// Checked the safe way (AGENTS.md rule 5): ?q=low, a small window, state through window.__game, a memory watchdog.
// The rules themselves are tested without a browser in test-drive-side.mjs.
import {launch,pageUrl} from './lib.mjs';import os from 'os';
let fails=0;const ok=(c,m)=>{console.log((c?'PASS ':'FAIL ')+m);if(!c)fails++;};
const W=640,H=360;const b=await launch({w:W,h:H,port:9487});
const dog=setInterval(()=>{if(os.freemem()<1.2e9){console.log('FAIL memory watchdog: under 1.2 GB free, stopping');b.close();process.exit(2);}},1000);dog.unref();
const E=b.ev;const J=async js=>JSON.parse(await E(`(async()=>{const g=window.__game;const wait=ms=>new Promise(r=>setTimeout(r,ms));const steps=async(n,dt=.1)=>{for(let i=0;i<n;i++){g.step(dt);if(i%10===9)await wait(5);}};
  const go=async id=>{g.travel(id);for(let i=0;i<400&&(g.busy||g.P.mode==='x');i++){g.step(.1);await wait(60);}await steps(5);};
  const dl=()=>{const d=document.getElementById('dlg');return d.style.display==='block'?[...d.querySelectorAll('.opts button')].map(b=>b.textContent):null;};
  const click=t=>{const b=[...document.querySelectorAll('#dlg .opts button')].find(b=>b.textContent.includes(t));if(b)b.click();return !!b;};
  const out=await (async()=>{${js}})();return JSON.stringify(out);})()`));
ok(await b.open(pageUrl().replace(/\?.*$/,'')+'?q=low&t=21&capture=1'),'page loads (q=low, 640x360), no errors'+(b.errors.length?': '+b.errors.join(' | '):''));
await E('window.__game.pause(true);localStorage.clear();1');
// taps here are taps on the world: the bars that cover half of this small window are put out of the way (a tap on them is theirs, main.js onScreen)
await E(`document.head.insertAdjacentHTML('beforeend','<style>#lifePill,#dock,#side,#levels,#top .pill{visibility:hidden!important}</style>');1`);

// ---- the car
{const r=await J(`await go('tower');const btn=document.getElementById('bCar');btn.click();const d=g.drive;for(let i=0;i<400&&(d.coming||!d.parked());i++){g.step(.05);if(i%20===19)await wait(5);}   // it is brought to the kerb; he walks over and gets in
    const c_=d.parked();if(!c_)return {none:document.body.innerText.slice(-300)};{const n=g.world.nav.nearest(c_.x+1.8,c_.z,4)||[c_.x+1.8,c_.z];g.P.x=n[0];g.P.z=n[1];g.P.path=null;}for(let i=0;i<10&&!d.driving;i++){btn.click();await steps(3);}if(!d.driving)return {c_,P:[g.P.x,g.P.z]};
    const in1={driving:d.driving,hidden:!g.figs.tarell.visible||(g.P.act&&g.P.act.hide),btn:btn.textContent,pad:document.getElementById('drivePad').style.display};
    await steps(2);in1.hidden=!g.figs.tarell.visible;const c0={x:d.car.x,z:d.car.z};d.keys.w=true;await steps(30,1/30);d.keys.w=false;
    const moved=Math.hypot(d.car.x-c0.x,d.car.z-c0.z),onP=g.P.x===d.car.x&&g.P.z===d.car.z;const m=d.meshes.tarell;
    const okNav=g.world.nav.at(d.car.x,d.car.z);const mesh={vis:m.visible,at:Math.hypot(m.position.x-d.car.x,m.position.z-d.car.z)};
    const spd=document.getElementById('driveSpd').textContent;return {in1,moved,onP,okNav,mesh,spd}`);if(!r.in1){ok(false,'he gets in his car '+JSON.stringify(r));b.close();process.exit(1);}
  ok(r.in1.driving&&r.in1.btn.includes('Get out')&&r.in1.pad==='flex','🚗 Car on the street: he gets in, the pedals show, the button says Get out');
  ok(r.in1.hidden,'his figure is inside the car (hidden)');
  ok(r.moved>2&&r.onP&&r.okNav,`W drives it (${r.moved.toFixed(1)} m), he goes with it, it stays on drivable ground`);
  ok(r.mesh.vis&&r.mesh.at<.01,'the car is drawn where it is');ok(/mph/.test(r.spd),'the speedometer shows ('+r.spd+')');}
{const r=await J(`const d=g.drive;g.render(0);const v=g.project(d.car.x+Math.sin(d.car.yaw)*25,0,d.car.z+Math.cos(d.car.yaw)*25);g.tap(v.x,v.y);const set=!!d.path;await steps(120,1/15);
    return {set,driving:d.driving,walked:!!g.P.path,dlg:g.dlg}`);
  ok(r.set&&r.driving&&!r.walked&&!r.dlg,'a tap on the road ahead while driving drives there (no walking, no dialogue)');}
{const r=await J(`const d=g.drive;document.getElementById('bCar').click();await steps(3);const pk=g.sim.car('tarell').parked;   // one car: saved in the life sim's car record
    return {driving:d.driving,pk,shown:g.figs.tarell.visible,mesh:d.meshes.tarell.visible,dist:Math.hypot(g.P.x-pk.x,g.P.z-pk.z),pad:document.getElementById('drivePad').style.display}`);
  ok(!r.driving&&r.shown&&r.mesh&&r.dist<4&&r.pad==='none','Get out: parked where it is, he is beside it, the pedals go');}
{const r=await J(`await go('suburbs');const vis=g.drive.meshes.tarell.visible;return {vis,area:g.area,drawn:[...g.DRAWN]}`);ok(r.area==='suburbs'&&(!r.vis||r.drawn.includes('city')),'his parked car is drawn only while its part of the map is '+JSON.stringify(r));}
{const r=await J(`const d=g.drive;{const go_=()=>{const c_=d.parked();if(c_&&!d.driving){g.P.x=c_.x+2;g.P.z=c_.z;g.P.path=null;}};d.toggle();go_();d.toggle();if(!d.driving&&d.coming){d.coming=null;d.toggle();}}for(let i=0;i<40&&!g.drive.driving;i++)await steps(5);const pulled=g.drive.driving;const a=g.drive.car&&g.areaAt(g.drive.car.x,g.drive.car.z);g.drive.toggle();return {pulled,a}`);ok(r.pulled&&r.a==='suburbs','in the suburbs: the car is delivered to the kerb there and he gets in');}
{const r=await J(`g.setMode('home');await steps(1);g.drive.toggle();return {driving:g.drive.driving}`);ok(!r.driving,'indoors there is no car');}

// ---- a patrol with Batman
{const r=await J(`g.setMode('city');for(let i=0;i<60&&g.area!=='gotham';i++){g.travel('wayne');await steps(10);await wait(60);}for(let i=0;i<100;i++){g.step(.1);if(i%5===4)await wait(30);}for(let i=0;i<600&&g.busy;i++){g.step(.05);await wait(40);}g.enterHome('wayne');for(const t0=performance.now();(g.P.mode!=='home'||g.busy)&&performance.now()-t0<30000;){g.step(1/30);await wait(12);}   // Batman is in his study
  for(let i=0;i<40;i++){g.step(.1);if(i%10===9)await wait(5);}const bm=g.places.byId('batman');g.talkToActor(bm);for(let i=0;i<200&&!(g.dlg&&(dl()||[]).some(x=>/patrol/.test(x)));i++){g.step(.1);if(i%10==9)await wait(5);}const o=dl();return {o,at:bm&&[bm.home,bm.mode,bm.x,bm.z],P:[g.P.mode,g.P.home,g.P.x,g.P.z],busy:g.busy,area:g.area,path:g.P.path&&g.P.path.length,out:g.places.byId('batman').out,dlg:!!g.dlg,txt:document.getElementById('dlg').textContent.slice(0,120)}`);if(!r.o)console.log('   '+JSON.stringify(r));
  ok(r.o&&r.o.some(x=>/patrol with Batman/.test(x))&&/Goodbye/.test(r.o.at(-1)),'Batman at Wayne Manor: "Go on patrol with Batman" is in his dialogue: '+(r.o||[]).join(' / '));}
{const r=await J(`click('patrol with Batman');for(let i=0;i<120&&!(g.side.patrol&&g.side.patrol.call);i++){g.step(.1);await wait(40);}const p=g.side.patrol;
    const hb=document.getElementById('patrolHud').getBoundingClientRect(),tb=document.getElementById('top').getBoundingClientRect();return {below:hb.top>=tb.bottom,area:g.area,state:p&&p.state,call:p&&p.call&&{x:p.call.x,z:p.call.z,label:p.call.crime.label},bat:g.side.bat&&g.side.bat.visible,hud:document.getElementById('patrolHud').textContent}`);
  ok(r.area==='city'&&r.state==='call'&&r.call,'he heads downtown with Batman and a call comes in: '+(r.call&&r.call.label));ok(r.bat,'Batman walks with him');ok(/m ·/.test(r.hud),'the call shows at the top: '+r.hud);ok(r.below,'it sits under the top bar, not over its buttons');}
{const r=await J(`document.getElementById('patrolHud').click();const going=!!g.P.path;const c=g.side.patrol.call;g.P.path=null;g.P.x=c.x+2;g.P.z=c.z;await steps(3);const o=dl();
    click('Let Batman lead');await steps(2);const t=document.querySelector('#dlg .txt').textContent;const hero=g.side.hero;return {going,o,t,hero,fun:g.life.me.needs.fun}`);
  ok(r.going,'tapping the call walks him there');
  ok(r.o&&r.o.length===4&&r.o.some(x=>/Take him down \(\d+%\)/.test(x)),'at the scene: the choices with their odds: '+(r.o||[]).join(' / '));
  ok(/hero XP/.test(r.t)&&(r.hero.cases||0)+(r.hero.lost||0)===1,'handled: the result and the record ('+r.t.split('\n').pop()+')');}
{const r=await J(`click('Call it a night');await steps(3);return {p:!!g.side.patrol,bat:g.side.bat.visible,hud:document.getElementById('patrolHud').style.display,beacons:g.scene.children.filter(o=>o.children&&o.children.some(c=>c.geometry&&c.geometry.type==='TorusGeometry'&&c.material.color&&c.material.color.getHex()===0xff3030)).length}`);
  ok(!r.p&&!r.bat&&r.hud==='none'&&r.beacons===0,'"Call it a night": the patrol ends, Batman and the beacon go');}

// ---- the lab with S.T.E.P.H.A.N.I.E.
{const r=await J(`await go('lab');const s=g.places.byId('stephanie_lab');g.talkToActor(s);for(let i=0;i<400&&!g.dlg;i++){g.step(.1);await wait(20);}return {o:dl(),mode:g.P.mode,x:g.P.x,z:g.P.z,path:g.P.path&&g.P.path.length,busy:g.busy}`);
  ok(r.mode==='home'&&r.o&&r.o.some(x=>/Run an experiment/.test(x)),'in the lab, her dialogue has "Run an experiment together" '+JSON.stringify(r));}
{const r=await J(`click('Run an experiment');for(let i=0;i<200&&!(g.side.lab&&g.side.lab.state==='choose');i++){g.step(.1);if(i%10==9)await wait(5);}const list=dl();click('Glow serum');const act=g.P.act&&g.P.act.emote;
    const exp=g.side.lab&&g.side.lab.exp;for(let i=0;i<3;i++){await steps(1);const st=exp.steps[i];click(st.opts[st.best]);}await steps(1);const t=document.querySelector('#dlg .txt').textContent;
    return {list,act,t,lab:g.side.labState,actAfter:g.P.act}`);
  ok(r.list&&r.list.some(x=>/Glow serum/.test(x))&&!r.list.some(x=>/Shrink/.test(x)),'the experiment list: what his level allows ('+(r.list||[]).length+')');
  ok(r.act==='interact','he works the bench');ok(/science XP/.test(r.t)&&r.lab.runs===1&&!r.actAfter,'three steps, a result, science XP: '+r.t.split('\n').slice(-2).join(' '));}
{const r=await J(`click('Done for now');await steps(2);g.life.save(true);const all=JSON.parse(localStorage.getItem('empire-city-life')||'{}'),saved=all.side,car=all.sim&&all.sim.cars&&all.sim.cars.tarell;return {saved,car,mood:g.life.mood().feel}`);
  ok(r.saved&&r.saved.lab&&r.saved.lab.runs===1&&r.saved.hero&&r.car&&r.car.parked,'his car (in the life sim\'s record), hero record and lab record are saved with the game');}
ok(b.errors.length===0,'no errors in the page'+(b.errors.length?': '+b.errors.slice(0,3).join(' | '):''));
b.close();console.log(fails?`\n${fails} FAILED`:'\nALL PASS');process.exit(fails?1:0);
