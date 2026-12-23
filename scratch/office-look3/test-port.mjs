// node test-port.mjs: the Industrial District and the port played (q=low): travel, what he can walk to, the hump at the crossing, the cranes and tractors
// working, a tractor that waits for him, the train with its lamps and arms, the terminal's own arrival, back to town.
import {launch,pageUrl} from './lib.mjs';
let fails=0;const ok=(c,m)=>{console.log((c?'PASS ':'FAIL ')+m);if(!c)fails++;};
const b=await launch({w:640,h:360,port:9527}),E=b.ev;
const J=async js=>JSON.parse(await E(`(async()=>{const g=window.__game,P=g.P,M=g.portMoves,wait=ms=>new Promise(r=>setTimeout(r,ms)),steps=async(n,dt=1/30)=>{for(let i=0;i<n;i++){g.step(dt);if(i%10===9)await wait(5);}},settle=async(n=30)=>{for(let i=0;i<n;i++){await steps(5,.1);await wait(60);}},go=async id=>{let r=false;for(let i=0;i<40&&!r;i++){r=g.travel(id);if(!r)await steps(10,.1);}await settle();return !!r;},area=()=>typeof g.area==='function'?g.area():g.area;
  return JSON.stringify(await (async()=>{${js}})());})()`));
try{ok(await b.open(pageUrl()+'?q=low&capture=1&stream=1'),'page loads');await E('window.__game.pause(true);1');
 const t=await J(`const r=await go('port');const n=g.navFor(),to=(x,z)=>!!n.path(P.x,P.z,x,z);return {r,area:area(),x:P.x,z:P.z,y:+P.y.toFixed(2),hall:to(1116.8,252),works:to(944,222),ware:to(1037.4,203),scrap:to(935,130),gate:to(982,303),quay:to(960,392),block:n.at(935,317),water:n.at(1000,402),stack:to(1080,356),lot:to(1015,127)}`);
 ok(t.r&&t.area==='port'&&t.hall&&t.works&&t.ware&&t.scrap&&t.gate&&t.quay&&t.lot&&!t.block&&!t.water,'travel, and the hall, factory, warehouse, scrapyard, gate and quay are all walkable; stacks and water are not '+JSON.stringify(t));
 const h=await J(`P.x=982;P.z=257;P.path=null;await steps(4);const y=P.y;P.z=232;await steps(4);return {y,flat:P.y}`);ok(h.y>.15&&Math.abs(h.flat)<.03,'he steps up over the rails '+JSON.stringify(h));
 const w=await J(`const it=M.it,a={t:it.tro0.z,s:it.spr0.y,k:it.trk0.x,b:it.box00.y};let mz=0,my=0,mk=0;for(let i=0;i<60;i++){await steps(10,.2);mz=Math.max(mz,Math.abs(it.tro0.z-a.t),Math.abs(it.tro1.z-386));my=Math.max(my,Math.abs(it.spr0.y-a.s));mk=Math.max(mk,Math.abs(it.trk0.x-a.k),Math.abs(it.trk1.x-a.k));}return {mz,my,mk}`);
 ok(w.mz>10&&w.my>8&&w.mk>10,'the cranes and tractors work '+JSON.stringify(w));
 const s=await J(`const it=M.it;let k=-1,i=0;for(;i<4000&&k<0;i++){M.step(.1,null);M.loops.forEach((o,q)=>{if(o.moving&&k<0){const f=[o.pin[0]+Math.sin(o.yaw)*9,o.pin[1]+Math.cos(o.yaw)*9];if(g.navFor().at(f[0],f[1]))k=q;}});}const o=M.loops[k];P.path=null;P.x=o.pin[0]+Math.sin(o.yaw)*9;P.z=o.pin[1]+Math.cos(o.yaw)*9;const x=it['trk'+k].x,z=it['trk'+k].z;await steps(30,.1);const d=Math.hypot(it['trk'+k].x-x,it['trk'+k].z-z);P.x=960;P.z=394;await steps(30,.1);return {k,d,after:Math.hypot(it['trk'+k].x-x,it['trk'+k].z-z)}`);
 ok(s.k>=0&&s.d<1.5&&s.after>2,'a tractor waits for him, and goes on when he moves '+JSON.stringify(s));
 const r=await J(`const it=M.it;M.tt=0;let lamp=0,arm=9,seen=0,up=null;for(let i=0;i<500;i++){M.step(.1,null);if(!it.lamp00.hidden||!it.lamp01.hidden)lamp++;arm=Math.min(arm,Math.abs(it.arm0.roll));if(!it.car0.hidden)seen=Math.max(seen,it.car0.x);}up=Math.abs(it.arm0.roll);return {lamp,arm,seen,up}`);
 ok(r.lamp>50&&r.arm<.05&&r.seen>990&&r.up>1.4,'the train comes in: lamps wink, arms go down and up again '+JSON.stringify(r));
 const m=await J(`const r=await go('terminal'),a={x:P.x,z:P.z,area:area()};const c=await go('tower');return {r,a,c,back:area(),lot:!!g.TRAVEL.port}`);ok(m.r&&m.a.area==='port'&&Math.hypot(m.a.x-982,m.a.z-303)<3&&m.back==='city','the terminal has its own arrival, and he gets back to town '+JSON.stringify(m));
 ok(!b.errors.length,'no page errors '+b.errors.slice(0,3).join(' | '));
}catch(e){console.log('FAIL threw',e.message.slice(0,400));fails++;}
console.log(fails?fails+' FAILED':'ALL PASS');b.close();process.exit(fails?1:0);
