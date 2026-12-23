// Castle Doom's outside (2026-12-23, replaces the block-built one of 2026-12-12): where the modelled walls, towers, gatehouse, great hall and Doom's
// tower stand (tools/city/castle.py cd_…, drawn by fronts.js). Local numbers like latveriaTown.js: the gate is at (540,-95); LATV_SHIFT moves it.
import {LATV_SHIFT} from './latvShift.js';
const PI=Math.PI,E=PI/2,BAY=8.2;
export const CD={X0:489,X1:591,Z0:-163,Z1:-95,gate:540,hall:[521,-151,559,-121],tower:[540,-159],mid:[514.5,565.5],side:-129};
const TOWERS=[[489,-163,6.5],[591,-163,6.5],[489,-95,6.5],[591,-95,6.5],[514.5,-163,4.4],[565.5,-163,4.4],[489,-129,4.4],[591,-129,4.4]];
const out=(x,z)=>Math.atan2(x-540,z+129);
export const CASTLE=(()=>{const o=[],put=(id,x,z,yaw=0,y=0)=>o.push([id,x,z,yaw,y]),run=(a,n,f)=>{for(let i=0;i<n;i++)f(a+(i+.5)*BAY);};
  for(const [x,z,r] of TOWERS)put(r>5?'cd_tower':'cd_tower_s',x,z,Math.round(out(x,z)/(PI/4))*(PI/4));
  run(494.6,2,x=>put('cd_curtain',x,-163,PI));run(515.4,6,x=>put('cd_curtain',x,-163,PI));run(569,2,x=>put('cd_curtain',x,-163,PI));
  for(const [x,y] of [[489,-E],[591,E]]){run(-156.9,3,z=>put('cd_curtain',x,z,y));run(-125.6,3,z=>put('cd_curtain',x,z,y));}
  run(495.2,4,x=>put('cd_curtain',x,-95,0));run(552,4,x=>put('cd_curtain',x,-95,0));
  put('cd_gate',540,-95);put('cd_keep',540,-121);put('cd_donjon',540,-159);
  return o;})();
// the small door in the back wall that leads out to the Marches (marchesPlan.js), seen from the yard
export const SALLY={at:[506.9+LATV_SHIFT.dx,-161.4+LATV_SHIFT.dz],go:[506.9+LATV_SHIFT.dx,-159+LATV_SHIFT.dz]};
export const castleItems=()=>[...CASTLE,['mr_sally',506.9,-161.75,0,0]].map(([id,x,z,yaw,y])=>({id,x:x+LATV_SHIFT.dx,y,z:z+LATV_SHIFT.dz,yaw}));
// what blocks walking, in local numbers, and the camera's boxes
export function layCastle(nav){const b=(x0,z0,x1,z1)=>nav.block(x0,z0,x1,z1,0),{X0,X1,Z0,Z1,gate}=CD;
  b(X0-3.4,Z0-3.4,X1+3.4,Z0+1.7);b(X0-3.4,Z0,X0+1.7,Z1);b(X1-1.7,Z0,X1+3.4,Z1);b(X0,Z1-1.7,gate-3,Z1+3.4);b(gate+3,Z1-1.7,X1,Z1+3.4);
  for(const [x,z,r] of [...TOWERS,[gate-8.2,-94,4],[gate+8.2,-94,4]]){const q=r+1;b(x-q,z-q*.62,x+q,z+q*.62);b(x-q*.62,z-q,x+q*.62,z+q);}
  const [a,c,d,e]=CD.hall;b(a-2.4,c-2.4,d+2.4,e+2);b(gate-6,e,gate-4.1,e+2.6);b(gate+4.1,e,gate+6,e+2.6);b(532.4,-166.6,547.6,-151);
  return [{x0:a,z0:c,x1:d,z1:e,h:26},{x0:534,z0:-165,x1:546,z1:-153,h:52},{x0:X0-1.4,z0:Z0-1.4,x1:X1+1.4,z1:Z0+1.4,h:13},{x0:X0-1.4,z0:Z0,x1:X0+1.4,z1:Z1,h:13},{x0:X1-1.4,z0:Z0,x1:X1+1.4,z1:Z1,h:13},{x0:X0,z0:Z1-1.4,x1:gate-3,z1:Z1+1.4,h:13},{x0:gate+3,z0:Z1-1.4,x1:X1,z1:Z1+1.4,h:13}];}
