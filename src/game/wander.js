// Breaks and wandering for the office (Mr. Burrus, 2026-12-11): personas wander off on breaks by themselves. Those without
// an office of their own walk between the break area (coffee bar and lounge), the whiteboard and the windows, and stop at
// someone's door to hand off work; the ones with their own bay mostly work and take the odd break. Pure and seeded so
// `node server/scripts/test-game-office.js` can run it; OfficeScene turns each plan into a walk.
import{ZONES,FLOOR1_IDS,deskFor}from '../screens/command/officeLayout';
export const OWN_OFFICE=['ara','jarvis','selene','stephanie','atlas','haven','rogue','aisha','talon']; // the nine with offices (look test 3)
export const hasOwnOffice=id=>OWN_OFFICE.includes(id);
export function rng(seed){let s=(seed>>>0)||1;return()=>{s^=s<<13;s>>>=0;s^=s>>>17;s^=s<<5;s>>>=0;return s/4294967296;};}
export const hashId=id=>{let h=2166136261;for(const c of String(id))h=Math.imul(h^c.charCodeAt(0),16777619);return h>>>0;};

// weights per stop kind: a persona with no office of their own roams; one with an office rests at their desk more
export const WEIGHTS={roamer:{bar:3,lounge:2,whiteboard:2,window:2,handoff:3},desk:{bar:2,lounge:1,whiteboard:1,window:1,handoff:1}};
export const DWELL={bar:[6,14],lounge:[8,18],whiteboard:[5,10],window:[6,12],handoff:[4,8]};
export const AT_DESK=[10,30]; // seconds between trips for a roamer ... desk people wait a lot longer
export const AT_DESK_OWN=[40,110];

const pickWeighted=(w,r)=>{const e=Object.entries(w),t=e.reduce((a,[,v])=>a+v,0);let x=r()*t;for(const[k,v]of e){x-=v;if(x<=0)return k;}return e[0][0];};
const between=(r,[a,b])=>a+r()*(b-a);
function spotFor(kind,r,id,floor,peers){
  if(kind==='bar')return{kind,...jit(ZONES.breakSpots[0],r,0.8)};
  if(kind==='lounge')return{kind,...jit(ZONES.breakSpots[r()<0.5?1:2],r,0.7)};
  if(kind==='whiteboard')return{kind,...jit(ZONES.breakSpots[3],r,0.6)};
  if(kind==='window')return{kind,...jit(ZONES.breakSpots[r()<0.5?4:5],r,1.2)};
  // hand off work: stop at someone else's door (their bay's front edge)
  const others=peers.filter(p=>p!==id);
  if(!others.length)return spotFor('lounge',r,id,floor,[]);
  const to=others[Math.floor(r()*others.length)];const d=deskFor(to);
  if(!d)return spotFor('lounge',r,id,floor,[]);
  return{kind:'handoff',to,x:d.x+Math.sin(d.facing)*1.5,z:d.z+Math.cos(d.facing)*1.5};
}
const jit=(p,r,a)=>({x:p.x+(r()-0.5)*a,z:p.z+(r()-0.5)*a});

// a wanderer's next plan: { stop:{kind,x,z,to?}, dwell, wait } — `wait` is how long it sits first. `floorPeers` = ids on the same floor.
export function nextPlan(id,floorPeers,r){
  const own=hasOwnOffice(id);
  const stop=spotFor(pickWeighted(own?WEIGHTS.desk:WEIGHTS.roamer,r),r,id,deskFor(id)&&deskFor(id).floor,floorPeers);
  return{stop,dwell:between(r,DWELL[stop.kind]||[6,12]),wait:between(r,own?AT_DESK_OWN:AT_DESK)};
}
// state machine, one per persona: seated -> walking out -> at stop (dwell) -> walking back -> seated. `tick` returns an
// order for the scene ('walk' to x,z | 'sit' | 'stand' | null) when something should change.
export function createWanderer(id,floorPeers,seed=hashId(id)){
  const r=rng(seed);const w={id,r,state:'seated',t:0,plan:null,floorPeers,held:false,trips:0,last:null};
  w.t=between(r,[3,hasOwnOffice(id)?30:12]);
  return w;
}
export function tick(w,dt,busy){
  if(w.held)return null;
  if(busy&&w.state==='seated'){w.t=Math.max(w.t,4);return null;}   // never get up mid-job
  w.t-=dt;
  if(w.t>0)return null;
  if(w.state==='seated'){w.plan=nextPlan(w.id,w.floorPeers,w.r);w.state='out';w.t=60;return{order:'walk',x:w.plan.stop.x,z:w.plan.stop.z,stop:w.plan.stop};}
  if(w.state==='out'){return null;} // waits for arrive()
  if(w.state==='there'){w.state='back';w.t=60;return{order:'home'};}
  return null;
}
export function arrive(w,where){
  if(where==='stop'&&w.state==='out'){w.state='there';w.t=w.plan.dwell;w.last=w.plan.stop;return{order:'stand',stop:w.plan.stop};}
  if(where==='home'&&w.state==='back'){w.state='seated';w.trips++;w.t=w.plan?w.plan.wait:20;return{order:'sit'};}
  return null;
}
// dropping a dragged persona: they stay where they were put for a few seconds, then go back to their desk
export function hold(w){w.held=true;w.state='held';}
export function drop(w,x,z,afterSec=6){w.held=false;w.state='there';w.t=afterSec;w.plan={stop:{kind:'dropped',x,z},dwell:afterSec,wait:20};}
