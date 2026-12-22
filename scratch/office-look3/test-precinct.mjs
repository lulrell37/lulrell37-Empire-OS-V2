// node test-precinct.mjs: the police precinct played for real (q=low). Its front door on the street, every fixture on both floors reachable and
// answered, an arrest that puts him in a cell, bail, doing the time, the way out, and the inside taken down once he has left.
import {launch,pageUrl} from './lib.mjs';
let fails=0;const ok=(c,m)=>{console.log((c?'PASS ':'FAIL ')+m);if(!c)fails++;};
const b=await launch({w:640,h:360,port:9507}),E=b.ev;
const J=async js=>JSON.parse(await E(`(async()=>{const g=window.__game,P=g.P,wait=ms=>new Promise(r=>setTimeout(r,ms)),steps=async(n,dt=1/30)=>{for(let i=0;i<n;i++){g.step(dt);if(i%10===9)await wait(5);}},
  S=g.play&&(typeof g.play==='function'?g.play():g.play),sim=S&&S.sim,settle=async()=>{for(let i=0;i<30;i++){await steps(5,.1);await wait(60);}},dlg=()=>[...document.querySelectorAll('#dlg button')].map(b=>b.textContent),
  tap=async re=>{const q=[...document.querySelectorAll('#dlg button')].find(b=>re.test(b.textContent));if(q)q.click();await steps(6);return !!q;};
  return JSON.stringify(await (async()=>{${js}})());})()`));
try{ok(await b.open(pageUrl()+'?q=low&capture=1&stream=1'),'page loads');await E('window.__game.pause(true);1');
 const t=await J(`let r=false;for(let i=0;i<40&&!r;i++){r=g.travel('police');if(!r)await steps(10,.1);}await settle();return {r:!!r,x:P.x,z:P.z,mode:P.mode,area:g.area&&(typeof g.area==='function'?g.area():g.area),sim:!!sim}`);
 ok(t.r&&t.mode==='city'&&Math.hypot(t.x+138.8,t.z+118.6)<3,'travel puts him at its steps '+JSON.stringify(t));ok(t.sim,'the life sim is there');
 const d=await J(`const it=g.interactables().find(i=>i.k==='venue');const n=g.navFor();const inside=n.at(-134.16,-129.7);const p=n.path(P.x,P.z,it.go[0],it.go[1]);return {id:it&&it.id,go:it&&it.go,inside,path:!!p}`);
 ok(d.id==='police'&&d.path,'its entrance can be tapped and walked to '+JSON.stringify(d));ok(!d.inside,'nobody walks through its walls outside');
 const i=await J(`g.enterVenue('police');await settle();const h=g.venues.open;return {mode:P.mode,home:P.home,uses:h&&h.uses.length,lights:g.venues.lamps.length,walk:g.navFor().at(P.x,P.z),out:g.venues.outside()}`);
 ok(i.mode==='home'&&i.home==='vn'&&i.walk,'he is in the lobby '+JSON.stringify(i));ok(i.uses===22,'22 things to use');ok(i.out&&i.out.mode==='city','a save made inside puts him outside its door');
 const r=await J(`const h=g.venues.open,bad=[];for(const u of h.uses){const F=h.home.floors[u.floor],n=F.nav.nearest(u.go[0],u.go[1],1.2);const from=h.plan.floors[u.floor];const sp=u.floor?null:[P.x,P.z];if(!n)bad.push(u.use+' no spot');else if(sp&&!F.nav.path(sp[0],sp[1],n[0],n[1]))bad.push(u.use+' no way');}return bad`);
 ok(!r.length,'every fixture has a spot he can walk to '+JSON.stringify(r));
 const a=await J(`const out={};for(const k of ['pdesk','pwanted','pcase','pcell']){const u=g.venues.open.uses.find(q=>q.use===k);P.x=u.go[0];P.z=u.go[1];P.path=null;await steps(3);document.getElementById('dlg').innerHTML='';g.goUse(u);for(let i=0;i<60&&!dlg().length&&k!=='pcell';i++)await steps(5);out[k]=dlg();await tap(/Never mind|Step back|Thanks/);await steps(30);}return out`);
 ok(a.pdesk.length>=3,'the front desk answers '+JSON.stringify(a.pdesk));ok(a.pwanted[0]==='Step back'&&a.pcase[0]==='Step back','the wanted board and the case board answer '+JSON.stringify([a.pwanted,a.pcase]));
 const c=await J(`const st=sim.street();st.jailUntil=sim.now()+5*36e5;g.toCell(5);await settle();const h=g.venues.open,q=h.cells.map(c=>Math.hypot(P.x-c.x,P.z-c.z));g.travel('tower');await steps(5);const m=dlg();await tap(/Not yet/);return {near:Math.min(...q),mode:P.mode,home:P.home,menu:m}`);
 ok(c.home==='vn'&&c.near<1.2,'an arrest puts him in a cell '+JSON.stringify(c));ok(c.menu.some(x=>/bail/i.test(x)),'leaving asks for bail or the time');
 const cash=await J(`const u=g.venues.open.uses.find(q=>q.use==='pcell');sim.life&&0;const before=sim.cash(sim.me);g.goUse(u);for(let i=0;i<80&&!dlg().length;i++)await steps(5);const m=dlg();await tap(/bail/i);await steps(20);return {before,after:sim.cash(sim.me),jail:sim.inJail(),m}`);
 ok(cash.m.length>=2&&(cash.before>=750?!cash.jail&&cash.after===cash.before-750:cash.jail),'bail at the cell door takes $750 or says he is short '+JSON.stringify(cash));
 const paid=await J(`await tap(/Not yet/);sim.pay(sim.me,2000);const st=sim.street();st.jailUntil=sim.now()+5*36e5;const u=g.venues.open.uses.find(q=>q.use==='pcell');await steps(20);const before=sim.cash(sim.me);document.getElementById('dlg').innerHTML='';g.goUse(u);for(let i=0;i<80&&!dlg().length;i++)await steps(5);await tap(/Pay bail/);await steps(20);return {before,after:sim.cash(sim.me),jail:sim.inJail()}`);
 ok(!paid.jail&&paid.before-paid.after===750,'with the money, bail is paid and he is free '+JSON.stringify(paid));
 const s=await J(`await tap(/Not yet/);const st=sim.street();st.jailUntil=sim.now()+3*36e5;const u=g.venues.open.uses.find(q=>q.use==='pcell');await steps(20);g.goUse(u);for(let i=0;i<80&&!dlg().length;i++)await steps(5);const t=await tap(/Do the time/);await settle();await settle();return {t,jail:sim.inJail(),home:P.home,mode:P.mode}`);
 ok(s.t&&!s.jail,'doing the time lets him out '+JSON.stringify(s));
 const l=await J(`let r=false;for(let i=0;i<20&&!r;i++){r=g.travel('police')||P.mode==='city';await steps(10,.1);}await settle();return {mode:P.mode,x:P.x,z:P.z,open:!!g.venues.open,left:g.interactables().filter(i=>i.area==='home:vn').length}`);
 ok(l.mode==='city'&&Math.hypot(l.x+138.8,l.z+118.6)<4,'back out on the pavement '+JSON.stringify(l));ok(!l.open&&!l.left,'the inside is taken down');
 ok(!b.errors.length,'no page errors '+JSON.stringify(b.errors.slice(0,3)));
}finally{b.close();}
console.log(fails?fails+' FAILED':'ALL PASS');process.exit(fails?1:0);
