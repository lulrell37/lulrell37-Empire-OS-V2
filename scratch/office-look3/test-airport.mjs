// node test-airport.mjs: Empire International played for real (q=low): travel, the way in, every fixture, a ticket bought and refunded, no gate without a
// pass or security, the wrong gate, the aeroplanes at the glass, then the flight itself: he lands in Latveria and the terminal is taken down.
import {launch,pageUrl} from './lib.mjs';
let fails=0;const ok=(c,m)=>{console.log((c?'PASS ':'FAIL ')+m);if(!c)fails++;};
const b=await launch({w:640,h:360,port:9523}),E=b.ev;
const J=async js=>JSON.parse(await E(`(async()=>{const g=window.__game,P=g.P,wait=ms=>new Promise(r=>setTimeout(r,ms)),steps=async(n,dt=1/30)=>{for(let i=0;i<n;i++){g.step(dt);if(i%10===9)await wait(5);}},
  S=g.play&&(typeof g.play==='function'?g.play():g.play),sim=S&&S.sim,settle=async(n=30)=>{for(let i=0;i<n;i++){await steps(5,.1);await wait(60);}},area=()=>typeof g.area==='function'?g.area():g.area,
  dlg=()=>[...document.querySelectorAll('#dlg button')].map(b=>b.textContent),txt=()=>(document.querySelector('#dlg .txt')||{}).textContent||'',tap=async re=>{const q=[...document.querySelectorAll('#dlg button')].find(b=>re.test(b.textContent));if(q)q.click();await steps(6);return !!q;},
  talk=async(k,n,re)=>{const u=g.venues.open.uses.filter(q=>q.use===k)[n||0];document.getElementById('dlg').innerHTML='';P.x=u.go[0];P.z=u.go[1];P.path=null;await steps(3);g.useFixture(u);await steps(6);const first=txt();let t2='';if(re){if(!(await tap(re)))return {first,no:dlg()};t2=txt();}return {first,t:t2};};
  return JSON.stringify(await (async()=>{${js}})());})()`));
try{ok(await b.open(pageUrl()+'?q=low&capture=1&stream=1'),'page loads');await E('window.__game.pause(true);1');
 const t=await J(`let r=false;for(let i=0;i<40&&!r;i++){r=g.travel('airport');if(!r)await steps(10,.1);}await settle();const it=g.interactables().find(i=>i.k==='venue'&&i.id==='airport'),n=g.navFor(),p=it&&n.path(P.x,P.z,it.go[0],it.go[1]);return {r:!!r,x:P.x,z:P.z,mode:P.mode,area:area(),door:!!p,inside:n.at(-515,250),lot:!!n.path(P.x,P.z,-515,306)}`);
 ok(t.r&&t.mode==='city'&&t.area==='airport'&&t.door&&!t.inside&&t.lot,'travel puts him at the doors; they can be tapped, the car park walked to, the walls hold '+JSON.stringify(t));
 const i=await J(`for(let i=0;i<20&&!g.venues.open;i++){g.enterVenue('airport');for(let k=0;k<120&&!g.venues.open;k++){await steps(3,.1);await wait(80);}}await settle();const h=g.venues.open,bad=[];for(const u of h.uses)if(!h.home.floors[0].nav.nearest(u.go[0],u.go[1],1.2))bad.push(u.use);const f=g.scene.getObjectByName('fronts');let up=true;for(let o=f;o;o=o.parent)up=up&&o.visible;const pl=f.children.filter(o=>/front-airliner/.test(o.name)&&o.visible&&o.count>0).length;return {mode:P.mode,uses:h.uses.length,walk:g.navFor().at(P.x,P.z),bad,up,pl}`);
 ok(i.mode==='home'&&i.walk&&i.uses===51&&!i.bad.length,'he is in the departures hall and every fixture has a spot '+JSON.stringify(i));ok(i.up&&i.pl>0,'the aeroplanes stand outside the glass');
 const a=await J(`const c0=sim.cash(sim.me);if(c0<1000)sim.pay(sim.me,1000);const c=sim.cash(sim.me);const g0=await talk('apgate',2),s0=await talk('apsec'),b1=await talk('apkiosk',0,/Latveria/),c1=sim.cash(sim.me),g1=await talk('apgate',2),k=await talk('apcheck',0,/Cancel/),c2=sim.cash(sim.me);return {g0:g0.first,s0:s0.first,b1:b1.t,g1:g1.first,k:k.t,paid:c-c1,back:c-c2}`);
 ok(/boarding pass/i.test(a.g0)&&/pass/i.test(a.s0),'no pass: the gate and security both turn him back');ok(/EA 108/.test(a.b1)&&a.paid===240,'the kiosk sells him the flight for $240 '+JSON.stringify([a.b1,a.paid]));
 ok(/security first/.test(a.g1),'a pass alone is not enough');ok(/Cancelled/.test(a.k)&&a.back===0,'a cancelled ticket is refunded in full');
 const p=await J(`const c=sim.cash(sim.me);sim.pay(sim.me,-c);const r=await talk('apcheck',0,/Latveria/);sim.pay(sim.me,c);return {t:r.t,c:sim.cash(sim.me)===c}`);ok(/declined/.test(p.t)&&p.c,'no money, no ticket '+JSON.stringify(p));
 const q=await J(`const r=await talk('apcheck',0,/Latveria/),s=await talk('apsec'),w=await talk('apgate',0),c=sim.cash(sim.me),m=await talk('apkiosk',0,/Gotham/),c2=sim.cash(sim.me),back=await talk('apkiosk',0,/Latveria/),g3=await talk('apdesk',2);return {s:s.first,w:w.first,m:m.t,free:c===c2&&sim.cash(sim.me)===c,g3:g3.first}`);
 ok(/you are clear/.test(q.s)&&/gate 3/.test(q.w),'security clears him, and gate 1 sends him to gate 3 '+JSON.stringify(q));ok(/EA 221/.test(q.m)&&q.free&&/boarding/.test(q.g3),'he can change flights at no charge, and stays cleared');
 const f=await J(`await talk('apgate',2,/Board/);let n=0;for(;n<60&&area()!=='latveria';n++){await steps(5,.1);await wait(120);}await settle(40);const u=g.scene.getObjectByName('fronts').parent;return {area:area(),mode:P.mode,open:!!g.venues.open,back:u.visible,hid:u.children.filter(o=>!o.visible&&/^area:latveria/.test(o.name)).length}`);
 ok(f.area==='latveria'&&f.mode==='city'&&!f.open,'he boards and lands in Latveria '+JSON.stringify(f));ok(f.back&&!f.hid,'the world outside is all switched back on');
 ok(!b.errors.length,'no page errors '+JSON.stringify(b.errors.slice(0,3)));
}finally{b.close();}
console.log(fails?fails+' FAILED':'ALL PASS');process.exit(fails?1:0);
