// Latveria's old town (2026-12-22, replaces the plain box houses of 2026-12-12): where every modelled house and street piece stands
// (tools/city/latveria.py, drawn by fronts.js FrontsKit). Local numbers, like buildLatveria: the castle gate is at (540, -95), the street
// comes up from the south; LATV_SHIFT (places_b.js) puts it in its valley. A medieval plan: a 10 m high street of gabled houses set close
// together, opening into a market square with the fountain and Doom's statue, the cathedral on the east side, back lanes behind.
import {LATV_SHIFT} from './latvShift.js';
const W=Math.PI/2,E=-Math.PI/2,S=0,N=Math.PI;   // the way a front faces: W houses stand on the west side and look east, and so on
// [half width, depth, ridge height] of each house, front wall at its origin
const SIZE={lat_timber:[3.9,10.7,14.2],lat_baroque:[4.3,11.1,17],lat_arcade:[5.2,11.1,15.9],lat_tavern:[5.3,9.7,12],lat_oriel:[4.1,10.7,15.5]};
const T={blue:'#c9dcf0',cream:'#fff6e2',mint:'#dcefd8',peach:'#ffe0cc',lilac:'#e6dcf2',straw:'#fff0b8',none:null};
// [model, x, z, facing, paint (over the model's own), scale]
export const HOUSES=[
  // the high street, west side then east side, from the town's foot to the square
  ['lat_timber',535,-1,W,T.cream],['lat_baroque',535,-10.3,W,T.none],['lat_tavern',535,-21.2,W,T.none],['lat_timber',535,-31.7,W,T.blue,1.04],['lat_oriel',535,-41,W,T.none],
  ['lat_oriel',545,-1,E,T.straw],['lat_timber',545,-10,E,T.peach,1.03],['lat_baroque',545,-19.4,E,T.mint],['lat_timber',545,-28.8,E,T.cream,.97],['lat_baroque',545,-38.2,E,T.peach,.98],
  // the square: arcades on the west, gables along the south either side of the street
  ['lat_arcade',510,-54,W,T.none],['lat_arcade',510,-65.4,W,T.straw],['lat_baroque',510,-75.9,W,T.lilac],['lat_timber',510,-85,W,T.none],
  ['lat_timber',518.4,-47.4,N,T.straw],['lat_oriel',561,-47.4,N,T.peach],['lat_timber',570.2,-47.4,N,T.mint],
  // the back lanes
  ['lat_oriel',509.5,-1,E,T.mint],['lat_timber',509.5,-10.2,E,T.none],['lat_timber',509.5,-19.4,E,T.mint,.96],['lat_baroque',509.5,-28.8,E,T.cream],
  ['lat_timber',570.5,-1,W,T.lilac],['lat_oriel',570.5,-10.2,W,T.none],['lat_timber',570.5,-19.4,W,T.none,1.03],['lat_baroque',570.5,-28.8,W,T.blue]];
export const CHURCH={x:564,z:-68,yaw:E,half:9.2,len:42};
// street furniture: [model, x, z, yaw, half-width, half-depth of what blocks walking]
const PIECES=[['lat_fountain',538,-62,0,3.6,3.6],['lat_statue',540,-78,0,1.7,1.7],
  ['lat_stall',523,-57,W+.12,1.7,1.2],['lat_stall_b',522.6,-64.4,W-.06,1.7,1.2],['lat_stall',523.4,-71.6,W+.2,1.7,1.2],['lat_stall_b',551.5,-55.4,E+.3,1.7,1.2],
  ['lat_cart',528,-84.5,-.7,.9,1.4],['lat_barrels',533.4,-26.6,W,.6,1.2],['lat_barrels',517.6,-79.6,.3,1.2,.8],['lat_cart',553,-84,1.1,.9,1.4],
  // the castle courtyard
  ['lat_well',510,-110,.35,1.6,1.4],['lat_stall',570,-106,.05,1.7,1.2],['lat_stall_b',578,-106,-.08,1.7,1.2],['lat_barrels',583.5,-106.4,.2,1.2,.8]];
const LAMPS=[[537,4,W],[543,-5.4,W],[536.6,-15.6,W],[543.4,-24,W],[536.6,-36.6,W],[543.4,-43.5,W],[531,-52,0],[549.5,-50.5,0],[530,-74,0],[552,-76,0],[518,-49.6,0],[517.4,-89.6,0],[534,-90.6,0],[546,-90.6,0],[505.5,-5.6,W],[574.5,-14.8,W],[505.5,-24,W],[574.5,-33.4,W]];
// the crag the castle stands on: boulders heaped along its walls, outside the walk-in area: [model, x, z, yaw, scale, sink]
const CRAG=(()=>{const out=[];let k=7;const R=()=>{k=(k*1664525+1013904223)>>>0;return k/4294967296;};
  const X0=489,X1=591,Z0=-163,Z1=-95;for(let i=0;i<34;i++){const side=i%3,t=(Math.floor(i/3)+R()*.8)/11.4;let x,z;
    if(side===0){x=X0-4+t*(X1-X0+8);z=Z0-7-R()*7;}else if(side===1){x=X0-7-R()*6;z=Z0+t*(Z1-Z0-4);}else{x=X1+7+R()*6;z=Z0+t*(Z1-Z0-4);}
    const s=1.3+R()*2.1;out.push([i%2?'lat_rock_b':'lat_rock',x,z,R()*6.28,s,.55*s]);
    if(i%2)out.push(['lat_rock',x+(R()-.5)*7,z+(R()-.5)*7,R()*6.28,.5+R()*.7,.35]);}   // a smaller one fallen beside it
  return out;})();
export const TOWN_KEEP=[[894,-2600,1018,-2484],[930,-2490,950,-2440]];   // landscape.js: no woods here (world numbers)
export function latveriaItems(){const {dx,dz}=LATV_SHIFT,out=[];const add=(id,x,z,yaw,tint,s)=>out.push({id,x:x+dx,y:0,z:z+dz,yaw,tint,s});
  for(const [id,x,z,yaw,tint,s] of HOUSES)add(id,x,z,yaw,tint,s);
  add('lat_cathedral',CHURCH.x,CHURCH.z,CHURCH.yaw);for(const [id,x,z,yaw] of PIECES)add(id,x,z,yaw);for(const [x,z,yaw] of LAMPS)add('lat_lamp',x,z,yaw);
  for(const [id,x,z,yaw,s,sink] of CRAG)out.push({id,x:x+dx,y:-sink,z:z+dz,yaw,s});
  return out;}
// where the lamps and the doors' lanterns light the ground (lampPools.js)
export function latveriaLights(){const {dx,dz}=LATV_SHIFT,out=LAMPS.map(([x,z])=>({x:x+dx,y:.04,z:z+dz,r:7.5,k:9}));
  for(const [,x,z,yaw] of HOUSES)out.push({x:x+dx+Math.sin(yaw)*1.1,y:.04,z:z+dz+Math.cos(yaw)*1.1,r:4.2,k:5});
  out.push({x:CHURCH.x+dx-3,y:.04,z:CHURCH.z+dz,r:6,k:5});return out;}
// the ground of the town, what blocks walking, and the camera's boxes (local numbers; buildLatveria's nav and kit are moved already)
export function layTown({nav,Cb,St,floorQ}){const boxes=[];
  const rect=(x,z,yaw,hw,near,far)=>{const s=Math.sin(yaw),c=Math.cos(yaw);   // from `near` in front of the origin to `far` behind it
    const P=[[-hw,near],[hw,near],[-hw,-far],[hw,-far]].map(([a,b])=>[x+a*c+b*s,z-a*s+b*c]);const X=P.map(p=>p[0]),Z=P.map(p=>p[1]);return [Math.min(...X),Math.min(...Z),Math.max(...X),Math.max(...Z)];};
  for(const [id,x,z,yaw,,s=1] of HOUSES){const [hw,d,h]=SIZE[id],r=rect(x,z,yaw,hw*s,.35,d*s);nav.block(...r,0);boxes.push({x0:r[0],z0:r[1],x1:r[2],z1:r[3],h:h*s});}
  {const r=rect(CHURCH.x,CHURCH.z,CHURCH.yaw,CHURCH.half,1.6,CHURCH.len);nav.block(...r,0);boxes.push({x0:r[0],z0:r[1],x1:r[2],z1:r[3],h:26});}
  for(const [,x,z,yaw,hw,hd] of PIECES){const c=Math.abs(Math.cos(yaw)),s=Math.abs(Math.sin(yaw)),w=hw*c+hd*s,d=hw*s+hd*c;nav.block(x-w,z-d,x+w,z+d,0);}
  for(const [,x,z,,s] of CRAG)nav.block(x-1.5*s,z-1.3*s,x+1.5*s,z+1.3*s,0);
  // paving: the high street, the square, the back lanes, the cross lane under the square's south houses and round the cathedral
  const c='#ffffff',q=(x0,z0,x1,z1,y,col=c,t=3)=>floorQ(Cb,x0,z0,x1,z1,y,col,t);
  q(534.4,-47.2,545.6,14,.03);q(509.8,-95,563.5,-47.2,.03);q(563.5,-95,606,-78,.028);q(563.5,-58.5,606,-47.2,.028);
  q(500,-47.2,509.8,6,.026);q(570.3,-47.2,580,6,.026);q(500,2.9,580,9,.024);q(500,-52,509.8,-47,.026);
  // dressed stone: the gutter down the middle of the street, kerb slabs along the fronts, two bands and a cross in the square
  const st=(x0,z0,x1,z1)=>floorQ(St,x0,z0,x1,z1,.04,'#b9b2a4',2.2);
  st(539.7,-46.6,540.3,13);for(const x of [534.9,544.3])st(x,-46.6,x+.8,4);
  st(511,-93,511.7,-49.4);st(560.4,-93,561.1,-49.4);st(511.7,-50.1,560.4,-49.4);st(511.7,-93,560.4,-92.3);
  return boxes;}
