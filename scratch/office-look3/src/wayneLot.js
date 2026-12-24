// Wayne Manor's outside (2026-12-24, replaces the block-built one of 2026-12-12): where the house, its forecourt, gates, terrace and gardens stand
// (tools/city/wayne.py wy_…, drawn by fronts.js), what blocks walking, and its doors. Metres from the middle of the house; the front is +z.
// The rooms are wayneIn.js, built inside the house on this same spot (wayneHome.js); the Batcave is under it (places_a.js buildCave).
export const WM={x:2260,z:-170,floor:.9,X:24.28,Z:14.68};
const PI=Math.PI,E=PI/2,at=(x,z)=>[WM.x+x,WM.z+z];
export const WAYNE_DOOR={at:at(0,14.9),go:at(0,19.9),yaw:0,back:at(0,-14.9),backGo:at(0,-17.6)};
export const GRAVES={at:at(-33,-33),go:at(-33,-29.6)};
const TER=14.68+5.2;
export const WAYNE_ITEMS=(()=>{const o=[],put=(id,x,z,yaw=0,y=0)=>o.push([id,x,z,yaw,y]);
  put('wy_west',0,0);put('wy_east',0,0);put('wy_tower',0,0);put('wy_turret',0,0);put('wy_turret',0,0,PI);put('wy_porch',0,0);put('wy_back',0,-WM.Z,PI);
  for(const s of [-1,1]){put('wy_stack',s*(WM.X+.1),0,E,13.9);for(const z of [-7.34,7.34])put('wy_stack',(z>0&&s>0?17.2:s*10.6),z,0,19.3);}
  // the garden terrace along the back, its steps in the middle
  for(let i=-4;i<=4;i++)put(i?'wy_terrace':'wy_terrace_mid',i*5.2,-TER,PI);for(const s of [-1,1])put('wy_hedge',s*23.95,-17.2,E),put('wy_urn',s*20.6,-16,0,.8),put('wy_urn',s*4.4,-16,0,.8);
  // the forecourt: the fountain the drive goes round, yews and urns by the house, hedges down both sides, a stag each side of the way in
  put('wy_fountain',0,30.6);for(const s of [-1,1]){for(const x of [9.2,20.6])put('wy_cone',s*x,17.6);put('wy_urn',s*5.4,17.4);put('wy_stag',s*7.4,42.6,0,0);for(let i=0;i<6;i++)put('wy_hedge',s*27.4,18+i*4,E);for(let i=0;i<5;i++)put('wy_hedge',s*(10.6+i*4),42.6);
    for(const [x,z] of [[13,22.6],[13,38.6],[4.6,46.8]])put('wy_lamp',s*x,z);put('wy_cone',s*27.4,42.6);}
  // the gates and the park wall
  put('wy_gate',0,53.4);for(const s of [-1,1])for(let i=0;i<7;i++)put('wy_wall',s*(7.7+i*6),53.4,s<0?0:PI);
  // the garden: four hedged squares of roses round a path, yews at the crossings, urns on the axis
  for(const s of [-1,1])for(const z of [-31,-47]){for(const x of [8.6,12.6])put('wy_hedge',s*x,z+5),put('wy_hedge',s*x,z-5);for(const d of [-3,1])for(const x of [6.6,14.6])put('wy_hedge',s*x,z+d+1,E);put('wy_cone',s*10.6,z);}
  for(const s of [-1,1]){put('wy_urn',s*3.2,-24.6);put('wy_urn',s*3.2,-39);put('wy_lamp',s*3.6,-30.6);}
  // his mother and father, in the west garden, a hedge at their backs
  put('wy_graves',-33,-33);put('wy_hedge',-35,-35.2);put('wy_hedge',-31,-35.2);put('wy_hedge',-37.2,-33,E);put('wy_cone',-37.2,-30);put('wy_lamp',-30.2,-30.4);
  return o;})();
export const wayneItems=()=>WAYNE_ITEMS.map(([id,x,z,yaw,y])=>({id,x:WM.x+x,y,z:WM.z+z,yaw}));
// what he can't walk through, on the city's two-metre map (world coordinates)
// what the drive lamps, the porch lantern and the lit bays throw on the ground at night (lampPools.js)
export const wayneLights=()=>[...wayneItems().filter(i=>i.id==='wy_lamp').map(i=>({x:i.x,y:.05,z:i.z,r:8.5,k:7})),...[[0,16.6,5,6],[-15.4,18.6,5.5,3.2],[15.4,18.6,5.5,3.2]].map(([u,v,r,k])=>({x:WM.x+u,y:u?.05:.95,z:WM.z+v,r,k}))];
export function layWayne(nav){const b=(x0,z0,x1,z1)=>nav.block(WM.x+x0,WM.z+z0,WM.x+x1,WM.z+z1,0),X=WM.X,Z=WM.Z;
  b(-X-1,-Z,X+1,Z+.4);b(4.2,Z,11.8,Z+1.8);b(-X-2.4,Z-2.4,-X+2.6,Z+2.4);b(X-2.6,-Z-2.4,X+2.4,-Z+2.4);b(-4.6,Z,4.6,Z+2.6);b(-4,Z+2,-2.6,Z+4.4);b(2.6,Z+2,4,Z+4.4);for(const s of [-1,1])b(s*15.7-3,Z,s*15.7+3,Z+1.8);
  b(-24,-TER-.6,-3,-TER+.7);b(3,-TER-.6,24,-TER+.7);for(const s of [-1,1])b(s*24-.6,-TER,s*24+.6,-Z);
  b(-3.7,26.9,3.7,34.3);for(const s of [-1,1]){b(s*27.4-.6,16,s*27.4+.6,43);b(Math.min(s*8.6,s*28),42,Math.max(s*8.6,s*28),43.2);b(Math.min(s*3.4,s*47),52.8,Math.max(s*3.4,s*47),54);}
  for(const s of [-1,1])for(const z of [-31,-47]){const a=Math.min(s*6.2,s*15),c=Math.max(s*6.2,s*15);b(a,z-5.4,c,z+5.4);}
  b(-37.6,-35.8,-29,-32);
  return [{x0:WM.x-X,z0:WM.z-Z,x1:WM.x+X,z1:WM.z+Z,h:20}];}
// who opens: the butler, day or night
export function wayneLine(hour,known){const late=hour>=23||hour<6;return late?'A light comes along the hall. “Mr. Burrus. One had only just put the kettle on.” Alfred holds the door.'
  :known?'“Mr. Burrus. Do come in, sir.” Alfred takes your coat before you have thought about it.':'The door opens before the third knock. “Mr. Burrus, I believe. Alfred. Master Bruce is in the study, sir.”';}
// the garden terrace he walks out on, and its steps (tools/city/wayne.py wy_terrace_mid)
export function wayneY(x,z){const u=Math.abs(x-WM.x),v=z-WM.z;if(u>23.6||v>-WM.Z||v<-TER-1.9)return null;if(v>-TER)return .8;return u<1.9?Math.max(0,.8*(1+(v+TER)/1.9)):null;}
