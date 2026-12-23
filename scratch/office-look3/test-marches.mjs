// node test-marches.mjs : the Marches played in the real game (?q=low, small window, guards in lib.mjs): out by the postern, armour on his own body, the sword in
// his fist, a fight won and one lost, a brazier lit and rested at, a mission taken and paid, a boss's ground closing, Doom beside him, and home. SHOTS=1: pictures.
import {launch,pageUrl} from './lib.mjs';import fs from 'fs';
let fails=0;const ok=(c,m)=>{console.log((c?'PASS ':'FAIL ')+m);if(!c)fails++;};
const b=await launch({w:640,h:360,port:9563});if(process.env.SHOTS)fs.mkdirSync('out/marches',{recursive:true});
ok(await b.open(pageUrl().replace(/\?.*$/,'')+'?q=low&t='+(process.env.T||'9.5')+'&capture=1&stream=1'),'page loads '+b.errors.join(' | '));
const J=async js=>JSON.parse(await b.ev(`(async()=>{const g=window.__game,P=g.P,Q=g.quester(),wait=ms=>new Promise(r=>setTimeout(r,ms)),run=async(n,dt=.04)=>{for(let i=0;i<n;i++){g.step(dt);Q.after(dt);if(i%10===9)await wait(4);}};
  const until=async(f,s=30,dt=.04)=>{for(let i=0;i<s/dt;i++){if(f())return true;g.step(dt);Q.after(dt);if(i%8===7)await wait(5);}return !!f();},click=async t=>{const e=[...document.querySelectorAll('#dlg button')].find(q=>q.textContent.includes(t));if(!e)return false;e.click();await run(2);return true;};
  const bone=(f,n)=>{const r=f.userData.rigged,o=r&&r.active&&r.active.root.getObjectByName(n);return o?o.getWorldPosition(new g.THREE.Vector3()):null;},go=(x,z,yaw)=>{Q.reset({x,z,yaw});};
  const out=await(async()=>{${js}})();return JSON.stringify(out===undefined?null:out);})()`));
const shot=async n=>{if(process.env.SHOTS){await b.ev('window.__game.render&&window.__game.render(.05);1');await b.shot('out/marches/'+n+'.jpg');}};
await b.ev('window.__game.pause(true);1');
try{
{const r=await J(`for(let i=0;i<60;i++){if(g.travel('latveria'))break;await run(4,.1);}await until(()=>!g.busy&&g.area==='latveria',40,.1);await run(10,.1);const o={};const d=g.interactables().find(i=>i.k==='sally');o.path=!!g.navFor().path(P.x,P.z,...d.go);g.act('sally',d);await run(3);o.dlg=document.getElementById('dlg').textContent.slice(0,50);await click('Go out');await until(()=>Q.on,60,.05);o.on=Q.on;o.area=g.area;o.err=Q.ready?null:'not ready';await run(20);o.pos=[P.x,P.z];o.y=P.y;return o;`);
 ok(r.path,'the postern can be walked to from the town');ok(r.on&&r.area==='marches','out by the postern: '+JSON.stringify(r));}
{const r=await J(`const f=g.player,rg=f.userData.rigged,s=Q.ha.now,o={};o.rig=!!rg;o.n=s?s.all.length:0;await run(30);const e=Q.ha.edge(.95),h=bone(f,'hand_r');o.grip=e&&h?e[0].distanceTo(h):9;o.blade=e?e[1].y-e[0].y:0;o.tall=e?e[0].y-P.y:0;o.flames=Q.flames.length;o.grass=Q.land.tufts.count;return o;`);
 ok(r.rig&&r.n>20,'his own body wears it: '+r.n+' plates');ok(r.grip<.22&&r.tall>.4,'the hilt is in his fist: '+JSON.stringify(r));}
await shot('postern');
{const r=await J(`const o={};go(984,-3017,PI=Math.PI);Q.dead.clear();await until(()=>Q.live.filter(a=>a.dressed&&a.fig.userData.rigged).length>=4,40,.05);o.live=Q.live.map(a=>a.kind);const a=Q.live.find(q=>q.kind==='levy');o.ok=!!a;const m=Q.me;o.d=Q.F.dist(a.f,m);Q.F.wake(a.f);m.max=m.hp=9999;Q.press('lock');o.lock=!!m.lock;const w0=Q.h.rec().won;let hits=0;await until(()=>{const L=m.lock||Q.F.lockNext();if(L){const d=Q.F.dist(L,m);const dx=(L.x-m.x)/d,dz=(L.z-m.z)/d;Q.F.drive({});Q.keys=Q.keys||{};Q.keys.KeyW=d>1.6;if(d<2.1&&Q.F.can(m))Q.press('light');}return Q.h.rec().won>w0;},60);Q.keys.KeyW=false;o.won=Q.h.rec().won-w0;o.xp=Q.h.rec().xp;return o;`.replace('PI=Math.PI','Math.PI'));
 ok(r.ok&&r.lock,'they stand in Drowned Hallow, and he can lock on: '+r.live);ok(r.won>0,'one is beaten with the sword: '+JSON.stringify(r));}
await shot('fight');
{const r=await J(`const o={},r=Q.h.rec();delete r.lit.village;go(974,-3010.4,Math.PI);Q.dead=new Set([0,1,2,3,4,5]);await run(10);o.near=(Q.near()||{}).t;Q.press('use');await run(45);o.lit=!!r.lit.village;o.br=r.brazier;await run(5);Q.press('use');await run(60);o.sit=!!Q.sit;o.dlg=document.getElementById('dlg').textContent.slice(0,80);o.work=await click('Ask for work');const L=Q.offers();await click(L[0].title);o.job=!!r.job;return o;`);
 ok(r.lit&&r.br==='village','a brazier is lit: '+r.near);ok(r.sit&&r.job,'he sits by it and takes work: '+JSON.stringify(r));}
await shot('rest');
{const r=await J(`const o={},r=Q.h.rec();Q.h.close();await run(20);o.up=!Q.sit;r.job=null;Q.take({id:'t',kind:'clear',site:'cross',icon:'x',title:'Clear',pay:{crowns:50,xp:20,ore:1,star:0},n:0,need:1});const c=r.crowns;for(let i=0;i<r.job.need+2&&r.job;i++)Q.progress('clear','cross');o.paid=r.crowns-c;o.done=r.jobs;Q.me.hp=1;Q.F.strike({...Q.live.find(a=>1)?.f,x:Q.me.x+1,z:Q.me.z,dmg:99,w:{},side:1},Q.me,{dmg:3,poise:1});o.hp=Q.me.hp;await run(60);o.fell=r.falls;await wait(4200);await run(20);o.hp2=Q.me.hp===Q.me.max;o.at=Math.hypot(P.x-974,P.z+3012);return o;`);
 ok(r.up&&r.paid===50,'a mission done is paid');ok(r.hp===0&&r.fell>=1&&r.hp2&&r.at<4,'he falls, and wakes at the brazier with everything: '+JSON.stringify(r));}
{const r=await J(`const o={};Q.friend='doom';go(887+12,-3142,-Math.PI/2);await until(()=>Q.live.some(a=>a.kind==='aldric'&&a.dressed&&a.fig.userData.rigged)&&Q.live.some(a=>a.kind==='doom'&&a.dressed&&a.fig.userData.rigged),40,.03);o.arena=!!Q.arena;o.doom=Q.live.some(a=>a.kind==='doom');o.shut=!Q.open(887+15.5,-3142);o.name=Q.boss&&Q.boss.f.name;Q.me.max=Q.me.hp=9999;Q.F.lockNext();await run(60);return o;`);
 ok(r.arena&&r.shut&&r.doom,'the abbey closes round him, Doom with him: '+JSON.stringify(r));}
await shot('aldric');
{const r=await J(`const o={},r=Q.h.rec(),a=Q.boss,sets={...r.sets};a.f.hp=1;Q.F.strike(Q.me,a.f,{dmg:3,poise:1});for(const e of Q.F.ev)Q.event(e);await run(10);o.set=r.sets.ash;o.open=!Q.arena;await wait(100);Q.h.leave();await until(()=>!Q.on&&!g.busy&&g.area==='latveria',40,.05);o.area=g.area;o.off=!Q.on;o.nav=!!g.navFor().at(P.x,P.z);o.plates=Q.ha.of.size;return o;`);
 ok(r.set&&r.open,'Aldric falls: the Ashen plate is his, the way is open');ok(r.off&&r.area==='latveria'&&r.nav&&!r.plates,'home through the postern, armour off: '+JSON.stringify(r));}
ok(!b.errors.length,'no errors: '+b.errors.slice(0,3).join(' | '));
}catch(e){ok(false,'stopped: '+(e&&e.message||e).slice(0,400));}finally{console.log(fails?fails+' FAILED':'ALL PASS',Math.round(process.uptime())+'s');b.close();process.exit(fails?1:0);}
