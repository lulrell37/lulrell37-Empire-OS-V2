// node test-road-clear.mjs : nothing he can't see stops him on an open road (owner, 2026-12-26: "why am i hotting barriers on open space on the road").
import {launch,pageUrl} from './lib.mjs';let fails=0;const ok=(c,m)=>{console.log((c?'PASS ':'FAIL ')+m);if(!c)fails++;};const b=await launch({w:320,h:180,port:9663});
try{ok(await b.open(pageUrl()+'?q=low&t=13&capture=1&stream=1'),'page loads');
const r=JSON.parse(await b.ev(`(()=>{const g=window.__game;g.pause(true);const T=g.cars.sim,D=g.drive,P=g.P,f=D.free(),nav=g.world.nav,out={spots:0,bad:[],roads:T.edges.length,cars:0,ghosts:[],ppl:0,pbad:0,off:g.plantsOffRoad};
// 1. the driving lanes of every street, the width of a car
for(const e of T.edges)for(const side of [1,-1])for(let s=Math.min(e.s0,e.s1)+1;s<Math.max(e.s0,e.s1);s+=1.5)for(let ln=0;ln<e.t.lanes;ln++){const p=T.pose(e,side,s,T.laneOff(e,ln)),c=Math.cos(p.yaw),q=Math.sin(p.yaw);for(const w of [-.8,0,.8]){const x=p.x+c*w,z=p.z-q*w;out.spots++;if(!f(x,z)&&!out.bad.some(o=>Math.hypot(o[1]-x,o[2]-z)<6))out.bad.push([e.id,Math.round(x),Math.round(z),JSON.stringify((nav.shape.get(nav.iz(z)*nav.w+nav.ix(x))||[]).slice(0,2).map(r=>r.slice(0,4).map(v=>+v.toFixed(1))))]);}}
// 2. cars near him that are solid must be drawn (the camera's own edge aside): stood on roads all over, those between areas too
const E=[...T.edges.filter(e=>!g.areaAt(...e.mid)).slice(0,8),...T.edges.filter((e,i)=>i%9===0)],cam=[0,0],t0=performance.now();for(const e of E){if(performance.now()-t0>30000)break;P.mode='city';P.x=e.mid[0];P.z=e.mid[1];for(let i=0;i<3;i++)g.step(.1);const F=g.cars.frustum;for(const c of [...T.cars,...T.parked]){if(Math.hypot(c.x-P.x,c.z-P.z)>60)continue;out.cars++;if(!c.ghost&&!c.shown)out.ghosts.push([c.type,Math.round(c.x),Math.round(c.z)]);}
 const C=g.crowd;for(const q of D.h.people()){out.ppl++;const n=C.list.find(n=>n.x===q[0]&&n.z===q[1]);if(n&&(n.hidden||n.gone>0||!C.inArea(n.x,n.z)))out.pbad++;}}
return JSON.stringify(out);})()`));
console.log(r.roads+' roads, '+r.spots+' spots, '+r.off+' plants taken off the roads, '+r.cars+' cars and '+r.ppl+' people looked at');
ok(r.spots>8000&&!r.bad.length,'every lane is open '+JSON.stringify(r.bad.slice(0,8)));ok(r.cars>50&&!r.ghosts.length,'no solid car that is not drawn '+JSON.stringify(r.ghosts.slice(0,5)));ok(!r.pbad,'nobody unseen holds his car up');
ok(!b.errors.length,'no page errors '+b.errors.slice(0,2).join('|'));}catch(e){fails++;console.log('FAIL',String(e.message||e).slice(0,500));}finally{b.close();}console.log(fails?fails+' FAILED':'ALL PASS');process.exit(fails?1:0);
