// node test-schools.mjs: Riverside Elementary and Empire High played for real (q=low): travel, the doors, every fixture on every floor, the
// office with a child of his enrolled, a lesson that teaches, the hoop, the buses clear of parked cars, the field and playground on foot, the way out.
import {launch,pageUrl} from './lib.mjs';
let fails=0;const ok=(c,m)=>{console.log((c?'PASS ':'FAIL ')+m);if(!c)fails++;};
const b=await launch({w:640,h:360,port:9517}),E=b.ev;
const J=async js=>JSON.parse(await E(`(async()=>{const g=window.__game,P=g.P,wait=ms=>new Promise(r=>setTimeout(r,ms)),steps=async(n,dt=1/30)=>{for(let i=0;i<n;i++){g.step(dt);if(i%10===9)await wait(5);}},
  S=g.play&&(typeof g.play==='function'?g.play():g.play),sim=S&&S.sim,settle=async()=>{for(let i=0;i<30;i++){await steps(5,.1);await wait(60);}},dlg=()=>[...document.querySelectorAll('#dlg button')].map(b=>b.textContent),
  tap=async re=>{const q=[...document.querySelectorAll('#dlg button')].find(b=>re.test(b.textContent));if(q)q.click();await steps(6);return !!q;};
  return JSON.stringify(await (async()=>{${js}})());})()`));
const talk=`const talk=async(k,re)=>{const u=g.venues.open.uses.find(q=>q.use===k);document.getElementById('dlg').innerHTML='';const F=g.venues.open.home;if(F.floor!==u.floor){F.setFloor(u.floor);}P.x=u.go[0];P.z=u.go[1];P.path=null;await steps(4);g.goUse(u);for(let i=0;i<70&&!dlg().length;i++)await steps(5);const o=dlg();if(re)await tap(re);const txt=(document.querySelector('#dlg .txt')||{}).textContent;await tap(/Never mind|Not today|Step back|Thanks|Tiptoe/);await steps(20);return {o,txt};};`;
const talkSrc=js=>talk+js;
try{ok(await b.open(pageUrl()+'?q=low&capture=1&stream=1'),'page loads');await E('window.__game.pause(true);1');
 for(const [id,at,uses,floors] of [['elementary',[-95,372.5],24,1],['high',[90,373.8],35,2]]){
  const t=await J(`let r=false;for(let i=0;i<40&&!r;i++){r=g.travel('${id}');if(!r)await steps(10,.1);}await settle();return {r:!!r,x:P.x,z:P.z,mode:P.mode,area:g.area&&(typeof g.area==='function'?g.area():g.area)}`);
  ok(t.r&&t.mode==='city'&&t.area==='suburbs'&&Math.hypot(t.x-at[0],t.z-at[1])<3,id+': travel puts him at its doors '+JSON.stringify(t));
  const d=await J(`const it=g.interactables().find(i=>i.k==='venue'&&i.id==='${id}'),n=g.navFor(),p=it&&n.path(P.x,P.z,it.go[0],it.go[1]);const S=g.cars.sim,V=[[-109,357.1],[-80,358.25],[72,359.5]];return {id:it&&it.id,path:!!p,inside:n.at(${at[0]},386),lane:!!n.path(P.x,P.z,${at[0]},361),play:!!n.path(P.x,P.z,-50,392),field:!!n.path(P.x,P.z,90,424),slide:n.at(-50.8,388.6),bus:V.map(v=>n.at(...v)),hit:S.parked.filter(q=>V.some(v=>Math.hypot(q.x-v[0],q.z-v[1])<7)).length}`);
  ok(d.id===id&&d.path&&d.lane&&!d.inside,id+': its entrance can be tapped, he can walk to the street and not through the walls '+JSON.stringify(d));
  if(id==='high')ok(d.play&&d.field&&d.bus.every(v=>!v)&&!d.hit,'the playground and the field can be walked to; nothing parks on the buses');
  const i=await J(`g.enterVenue('${id}');await settle();const h=g.venues.open;return {mode:P.mode,home:P.home,uses:h&&h.uses.length,floors:h&&h.home.floors.length,walk:g.navFor().at(P.x,P.z)}`);
  ok(i.mode==='home'&&i.home==='vn'&&i.walk&&i.uses===uses&&i.floors===floors,id+': he is in the lobby '+JSON.stringify(i));
  const r=await J(`const h=g.venues.open,bad=[];for(const u of h.uses){const F=h.home.floors[u.floor],n=F.nav.nearest(u.go[0],u.go[1],1.2);if(!n)bad.push(u.use+' no spot');}const st=h.home.stairPoints?h.home.stairPoints().length:0;return {bad,st}`);
  ok(!r.bad.length&&(floors<2||r.st>=2),id+': every fixture has a spot, and the stairs are there '+JSON.stringify(r));
  const o=await J(talkSrc(`const me=sim.me,k={id:'kid_t',name:'Junior',stage:'${id==='high'?'teen':'child'}',parents:[me],kid:${id==='high'?'null':"{fed:80,homework:45,grade:'C'}"},grad:'B',skills:{}};sim.s.people.kid_t=k;const card=await talk('scdesk',/report card/);const teach=await talk('scdesk',/teacher/);const out={card:card.txt,opts:card.o.length,grade:k.kid&&k.kid.grade,hw:k.kid&&k.kid.homework};delete sim.s.people.kid_t;return out`));
  ok(/Junior/.test(o.card)&&(id==='high'||(o.grade==='B'&&o.hw===65)),id+': the office knows his child, and the teacher helps '+JSON.stringify(o));
  const l=await J(`const h=g.venues.open,me=sim.me,sk=k=>sim.person(me).skills[k]||0,go=async k=>{const u=h.uses.find(q=>q.use===k);h.home.setFloor(u.floor);P.x=u.go[0];P.z=u.go[1];P.path=null;await steps(4);g.useFixture(u);for(let i=0;i<16;i++){await steps(5,.1);await wait(420);}};document.getElementById('dlg').innerHTML='';const a=sk('logic'),f=sk('fitness');await go('scclass');const b=sk('logic');${id==='high'?"await go('schoop');":''}return {a,b,f,f2:sk('fitness')}`);
  ok(l.b>l.a&&(id!=='high'||l.f2>l.f),id+': a lesson teaches him something '+JSON.stringify(l));
  const w=await J(`let r=false;for(let i=0;i<30&&!r;i++){r=g.travel('${id}')||P.mode==='city';await steps(10,.1);}await settle();await settle();return {mode:P.mode,open:!!g.venues.open}`);
  ok(w.mode==='city'&&!w.open,id+': he walks out and the inside is taken down '+JSON.stringify(w));}
 ok(!b.errors.length,'no page errors '+JSON.stringify(b.errors.slice(0,3)));
}finally{b.close();}
console.log(fails?fails+' FAILED':'ALL PASS');process.exit(fails?1:0);
