// node test-hospital.mjs: Empire General played for real (q=low). Travel to Midtown, its door, every fixture on both floors, the elevator, the
// doctor, the pharmacy, a collapse that wakes him on the ward, a hospital birth in the birthing room, the road from downtown, and the way out.
import {launch,pageUrl} from './lib.mjs';
let fails=0;const ok=(c,m)=>{console.log((c?'PASS ':'FAIL ')+m);if(!c)fails++;};
const b=await launch({w:640,h:360,port:9508}),E=b.ev;
const J=async js=>JSON.parse(await E(`(async()=>{const g=window.__game,P=g.P,wait=ms=>new Promise(r=>setTimeout(r,ms)),steps=async(n,dt=1/30)=>{for(let i=0;i<n;i++){g.step(dt);if(i%10===9)await wait(5);}},
  S=g.play&&(typeof g.play==='function'?g.play():g.play),sim=S&&S.sim,settle=async()=>{for(let i=0;i<30;i++){await steps(5,.1);await wait(60);}for(let i=0;i<300&&g.busy;i++){await steps(2,.05);await wait(60);}},dlg=()=>[...document.querySelectorAll('#dlg button')].map(b=>b.textContent),
  tap=async re=>{const q=[...document.querySelectorAll('#dlg button')].find(b=>re.test(b.textContent));if(q)q.click();await steps(6);return !!q;};
  return JSON.stringify(await (async()=>{${js}})());})()`));
const talk=`const talk=async(k,re)=>{const u=g.venues.open.uses.find(q=>q.use===k);document.getElementById('dlg').innerHTML='';const F=g.venues.open.home;if(F.floor!==u.floor){F.setFloor(u.floor);}P.x=u.go[0];P.z=u.go[1];P.path=null;await steps(4);g.goUse(u);for(let i=0;i<70&&!dlg().length;i++)await steps(5);const o=dlg();if(re)await tap(re);const txt=(document.querySelector('#dlg .txt')||{}).textContent;await tap(/Never mind|Not today|Step back|Thanks|Tiptoe/);await steps(20);return {o,txt};};`;
const talkSrc=js=>talk+js;
try{ok(await b.open(pageUrl()+'?q=low&capture=1&stream=1'),'page loads');await E('window.__game.pause(true);1');
 const t=await J(`let r=false;for(let i=0;i<40&&!r;i++){r=g.travel('hospital');if(!r)await steps(10,.1);}await settle();return {r:!!r,x:P.x,z:P.z,mode:P.mode,area:g.area&&(typeof g.area==='function'?g.area():g.area)}`);
 ok(t.r&&t.mode==='city'&&t.area==='midtown'&&Math.hypot(t.x-128,t.z+343.8)<3,'travel puts him at its doors, in Midtown '+JSON.stringify(t));
 const d=await J(`const it=g.interactables().find(i=>i.k==='venue'&&i.id==='hospital'),n=g.navFor(),p=it&&n.path(P.x,P.z,it.go[0],it.go[1]),far=n.path(P.x,P.z,104,-313.6);return {id:it&&it.id,inside:n.at(128,-357),path:!!p,far:!!far}`);
 ok(d.id==='hospital'&&d.path&&d.far,'its entrance can be tapped, and he can walk across the avenue '+JSON.stringify(d));ok(!d.inside,'nobody walks through its walls outside');
 const i=await J(`g.enterVenue('hospital');await settle();const h=g.venues.open;return {mode:P.mode,home:P.home,uses:h&&h.uses.length,walk:g.navFor().at(P.x,P.z),out:g.venues.outside()}`);
 ok(i.mode==='home'&&i.home==='vn'&&i.walk&&i.uses===49,'he is in the lobby '+JSON.stringify(i));ok(i.out&&i.out.mode==='city','a save made inside puts him outside its door');
 const r=await J(`const h=g.venues.open,bad=[];for(const u of h.uses){const F=h.home.floors[u.floor],n=F.nav.nearest(u.go[0],u.go[1],1.2),s=u.floor?[2700-1.7,1998.6]:[P.x,P.z];if(!n)bad.push(u.use+' no spot');else if(!F.nav.path(s[0],s[1],n[0],n[1]))bad.push(u.use+' no way');}return bad`);
 ok(!r.length,'every fixture on both floors has a spot he can walk to '+JSON.stringify(r));
 const c=await J(talkSrc(`const me=g.life.me;me.hp=40;P.hp=40;sim.pay(sim.me,3000);const c0=sim.cash(sim.me),doc=await talk('hdesk',/doctor/),c1=sim.cash(sim.me),h1=me.hp;me.hp=50;P.hp=50;const ph=await talk('hpharm',/First-aid/),h2=me.hp,c2=sim.cash(sim.me);const ct=await talk('hct',/scan/),ex=await talk('hexam');return {doc,ph,ct,ex,spent:[c0-c1,c1-c2],h1,h2}`));
 ok(c.h1===100&&c.spent[0]===120,'the doctor heals him for $120 '+JSON.stringify(c.doc));ok(Math.abs(c.h2-75)<1&&c.spent[1]===30,'a first-aid kit is $30 for 25 health '+JSON.stringify([c.h2,c.spent]));ok(c.ct.o.length===2&&c.ex.o.length===2,'the scanner and the exam room answer');
 const e=await J(`const v=g.venues.open,u=v.uses.find(q=>q.use==='helev'&&!q.floor);v.home.setFloor(0);P.x=u.go[0];P.z=u.go[1];await steps(4);g.goUse(u);await settle();const up=v.home.floor,at=g.navFor().at(P.x,P.z);const w=v.uses.find(q=>q.use==='helev'&&q.floor);g.goUse(w);await settle();return {up,at,down:v.home.floor}`);
 ok(e.up===1&&e.at&&e.down===0,'the elevator goes up and down '+JSON.stringify(e));
 const u=await J(talkSrc(`const o={};for(const k of ['hnurse','hbirth','hbabies','hor'])o[k]=(await talk(k)).o.length;return o`));ok(Object.values(u).every(n=>n>0),'the nurses, the birthing bed, the nursery and the operating table answer '+JSON.stringify(u));
 const l=await J(`let r=false;for(let i=0;i<20&&!r;i++){r=g.travel('tower')||P.mode==='city';await steps(10,.1);}await settle();await settle();return {mode:P.mode,open:!!g.venues.open,left:g.interactables().filter(i=>i.area==='home:vn').length}`);
 ok(!l.open&&!l.left,'the inside is taken down once he has left '+JSON.stringify(l));
 const w=await J(`await settle();const m0=g.life.s.money&&g.life.s.money.bank;g.life.hospitalize('was hit and rushed to Empire General');for(let i=0;i<6;i++)await settle();const v=g.venues.open;return {home:P.home,mode:P.mode,floor:v&&v.home.floor,near:v&&Math.min(...v.beds.map(c=>Math.hypot(P.x-c.x,P.z-c.z))),walk:g.navFor().at(P.x,P.z),bill:m0-(g.life.s.money&&g.life.s.money.bank)}`);
 ok(w.home==='vn'&&w.floor===1&&w.near<1.2&&w.walk,'a collapse wakes him beside a ward bed, bill and all '+JSON.stringify(w));
 const m=await J(`const r=g.toHospital(o=>o.birth,'x');await settle();const v=g.venues.open;return {r,floor:v.home.floor,near:Math.hypot(P.x-v.birth.x,P.z-v.birth.z)}`);
 ok(m.r&&m.floor===1&&m.near<1.2,'a hospital birth is in the birthing room '+JSON.stringify(m));
 ok(!b.errors.length,'no page errors '+JSON.stringify(b.errors.slice(0,3)));
}finally{b.close();}
console.log(fails?fails+' FAILED':'ALL PASS');process.exit(fails?1:0);
