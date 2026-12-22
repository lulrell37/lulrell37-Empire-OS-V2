// The airport's numbers alone (no browser): the two flights never meet, never jump, keep to the paving, and nothing stands in their way.
import {flightAt,CYCLE,FLIGHTS,airportItems,AIRPORT,GATES,FENCES,stalls} from './src/airportPlan.js';
let bad=0;const ok=(c,m)=>{console.log((c?'  ✓ ':'  ✗ ')+m);if(!c)bad++;};
let near=1e9,at=null,jump=0,turn=0,seen=new Set();const dt=.1;let prev=[];
for(let t=0;t<CYCLE;t+=dt){const L=Array.from({length:FLIGHTS},(_,i)=>flightAt(i,t));L.forEach((p,i)=>{seen.add(p.phase);const q=prev[i];if(q&&!p.gone&&!q.gone){const d=Math.hypot(p.x-q.x,p.y-q.y,p.z-q.z);jump=Math.max(jump,d-Math.max(p.v,q.v)*dt);let a=Math.abs(p.yaw-q.yaw)%(2*Math.PI);a=Math.min(a,2*Math.PI-a);turn=Math.max(turn,a/dt);}});prev=L;
  if(!L[0].gone&&!L[1].gone){const d=Math.hypot(L[0].x-L[1].x,L[0].y-L[1].y,L[0].z-L[1].z);if(d<near){near=d;at=[t.toFixed(0),L[0].phase,L[1].phase];}}}
console.log('  a round takes',CYCLE.toFixed(0),'s; closest the two get',near.toFixed(1),'m',at);
ok(near>42,'the two aeroplanes never come within a wingspan and a bit of each other');ok(jump<.35,'no jumps ('+jump.toFixed(2)+' m)');ok(turn<.7,'no sudden turns ('+turn.toFixed(2)+' rad/s)');
ok(['parked','push','out','line','takeoff','climb','away','approach','rollout','back','gate'].every(k=>seen.has(k)),'every part of the flight is flown');
const st=airportItems().filter(i=>i.flight==null&&/airliner|bizjet|truck|bagtrain|mast|hangar|tower|windsock|terminal|sock/.test(i.id));let hit=null;
for(let t=0;t<CYCLE;t+=.25)for(let i=0;i<FLIGHTS;i++){const p=flightAt(i,t);if(p.gone||p.y>8)continue;const c=Math.cos(p.yaw),s=Math.sin(p.yaw);for(const q of st){const dx=q.x-p.x,dz=q.z-p.z,a=dx*c-dz*s,b=dx*s+dz*c;const w=/airliner/.test(q.id)?17:q.id==='terminal'||q.id==='hangar'?0:2.5;
    if(Math.abs(a)<17+w*(/airliner/.test(q.id)?1:1)&&Math.abs(b)<(/airliner/.test(q.id)?22:7+w)){if(/airliner/.test(q.id)&&Math.hypot(dx,dz)>36)continue;hit=[t,i,p.phase,q.id,q.x,q.z,a.toFixed(1),b.toFixed(1)];}}}
ok(!hit,'no wing sweeps through anything standing on the apron '+(hit||''));
const [x0,z0,x1,z1]=AIRPORT.box;ok(airportItems().every(i=>i.x>x0&&i.x<x1&&i.z>z0&&i.z<z1),'everything stands inside the airport');ok(stalls().length>60,stalls().length+' parking spaces');
console.log(bad?bad+' FAILED':'ALL PASS');process.exit(bad?1:0);
