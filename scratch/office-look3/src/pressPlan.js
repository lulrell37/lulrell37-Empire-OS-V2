// Press Row, north of downtown off Chapel Lane (2026-12-27; REQUESTS.md: areas by income, the empty land near the city): old printing houses turned into lofts, galleries, a food hall and a brewery,
// one garage that won't sell. Numbers only: tests, the map and the walking grid read it. North is -z. Models: tools/city/lofts.py; press.js draws the ground; the streets are roads.js's.
const PI=Math.PI,hash=(x,z,k=0)=>{const v=Math.sin(x*12.9898+z*78.233+k*37.719)*43758.5453;return v-Math.floor(v);};
export const PR={box:[-300,-430,-92,-240],ST:-300,LANE:-178,line:10,edge:8.8};
export const KERB_Y=.15;
export const inPress=(x,z)=>x>PR.box[0]&&x<PR.box[2]&&z>PR.box[1]&&z<PR.box[3];
export const spot=(l,a,b)=>{const c=Math.cos(l.yaw),s=Math.sin(l.yaw);return [l.x+a*c+b*s,l.z-a*s+b*c];};
const N=PR.ST-PR.line-.4,S=PR.ST+PR.line+.4;
// id, which side (1: north of the street, looks south; -1: south of it), its middle, half width, half depth, how far its dock or yard keeps it back
const B=(id,f,x,hw,hd,back,door=0)=>({id,f,x,hw,hd,back,door,z:f>0?N-back-hd:S+back+hd,yaw:f>0?0:PI});
export const HOUSES=[B('pr_loft_b',1,-108.6,12,7.5,2.5),B('pr_garage',1,-157,7.5,5,6.5,2.2),B('pr_loft_a',1,-203.6,13,8,2.9,11.6),B('pr_brewery',1,-254,9,6.5,8.4),
  B('pr_studios',-1,-108,12,3.75,5.4),B('pr_foodhall',-1,-146.4,17,9,5.2),B('pr_loft_c',-1,-219,13,8,2.9,11.6),
  {id:'pr_newflats',f:0,x:PR.LANE-PR.line-.6-7.7,z:-356,hw:11,hd:7.5,back:.2,door:-5.5,yaw:PI/2}];
// the Empire City Museum (tools/city/museum.py; inside: museumIn.js), west of the turning circle at the lane's north end, its steps down to a forecourt with two bronze herons
export const MUSEUM={x:-226,z:-397,yaw:PI/2,hw:20,hd:12.5,step:22.4},MZ_PLAZA=[-206,-414,-192.6,-378];
const MZ_OBB=[[0,-.4,20.6,13],[0,17.1,8.6,4.7]];   // the building, and its porch and steps (its own metres)
export const inMuseum=(x,z,m=0)=>{const c=Math.cos(MUSEUM.yaw),s=Math.sin(MUSEUM.yaw),dx=x-MUSEUM.x,dz=z-MUSEUM.z,a=dx*c-dz*s,b=dx*s+dz*c;return MZ_OBB.some(q=>Math.abs(a-q[0])<q[2]+m&&Math.abs(b-q[1])<q[3]+m)||(x>MZ_PLAZA[0]-m&&x<MZ_PLAZA[2]+m&&z>MZ_PLAZA[1]-m&&z<MZ_PLAZA[3]+m);};
// the Ice House, the baths (tools/city/icehouse.py; inside: spaIn.js), across the lane's turning circle from the museum: its front looks west at the herons
export const BATHS={x:-144,z:-407,yaw:-PI/2,hw:15,hd:12};// not open yet: no building, door or map pin until its models are baked (then true)
export const BATHS_OPEN=false;export const inBaths=(x,z,m=0)=>BATHS_OPEN&&Math.abs(x-BATHS.x)<BATHS.hd+m&&Math.abs(z-BATHS.z)<BATHS.hw+m;
export const HERONS=[[-201.6,-409.2],[-201.6,-384.8]],MZ_LAMPS=[[-193.6,-411.6],[-193.6,-379.4],[-204.6,-418],[-204.6,-374.6]];
export const YARDS=[{x:-227.8,z:-322,yaw:0},{x:-133,z:-319,yaw:0},{x:-252,z:-279,yaw:PI/2},{x:-264,z:-279,yaw:PI/2}],TRUCKS=[{x:-247,z:-266,yaw:PI},{x:-266,z:-266,yaw:PI}];
export const RINGS={x:-133,z:-332},STACKS=[[-277,-316],[-180.6,-279.6]],LOTN=[-164,-386,-128,-346],LOTS=[-201,-284,-169,-248];
export const lotCars=()=>{const o=[];for(let i=0;i<11;i++){const x=LOTN[0]+2.5+i*3.1;if(hash(i,1,9)<.8)o.push({x,z:LOTN[1]+2.7,yaw:0});if(hash(i,2,9)<.8)o.push({x,z:LOTN[3]-2.7,yaw:PI});if(hash(i,3,9)<.7)o.push({x,z:LOTN[1]+15.4,yaw:PI});if(hash(i,4,9)<.7)o.push({x,z:LOTN[1]+20.4,yaw:0});}
  for(let i=0;i<9;i++){const z=LOTS[1]+7.4+i*3.1;if(hash(i,5,9)<.8)o.push({x:LOTS[0]+2.8,z,yaw:-PI/2});if(hash(i,6,9)<.8)o.push({x:LOTS[2]-2.8,z,yaw:PI/2});}return o;};
export const lampSpots=()=>[[-236.6,-316],[-219.6,-330],[-141.8,-316],[-124.4,-332],[-240.6,-284],[-272,-284],[-257,-262],[-185,-262],[-126.4,-366],[-126.4,-350],[-126.4,-382],[-166,-352],[-166,-380],...MZ_LAMPS];
export function pressItems(){const o=[],put=(id,x,z,yaw=0,obb,m={},y=KERB_Y)=>o.push({id,x,y,z,yaw,...(obb?{obb}:{}),...m,area:'press'});
  const X={pr_loft_b:[[0,8.5,11.8,1]],pr_loft_a:[[-.8,9.25,11.6,1.25],[0,-8.8,10,.8]],pr_loft_c:[[-.8,9.25,11.6,1.25],[0,-8.8,10,.8]],pr_foodhall:[[0,-9.9,16,.9]],pr_brewery:[[10.6,2.5*-1,1.2,1.2],[-5.8,9.1,1.3,.95],[-5.8,11.2,1.3,.95],[5.8,9.1,1.3,.95],[5.8,11.2,1.3,.95],...[-8.6,-2.9,2.9,8.6].map(a=>[a,12.7,.4,.4])],pr_garage:[[4.2,5.5,1.4,.4],[6.6,7,.2,1]]};
  for(const b of HOUSES)put(b.id,b.x,b.z,b.yaw,[[0,0,b.hw,b.hd],...(X[b.id]||[])]);
  for(const y of YARDS)put('pr_yard',y.x,y.z,y.yaw,[[-1.9,0,1.3,.95],[1.9,0,1.3,.95],...[[-3.8,-2.1],[3.8,-2.1],[3.8,2.1],[-3.8,2.1]].map(([a,q])=>[a,q,.42,.42])]);
  for(const t of TRUCKS)put('food_truck',t.x,t.z,t.yaw,[[0,0,3.6,1.6]]);
  put('pr_rings',RINGS.x,RINGS.z,.3,[[0,0,2.5,2.5]]);for(const [x,z] of STACKS)put('pr_stack',x,z,x,[[0,0,.9,.9]]);put('pr_sign',-94.2,-316.2,PI/2,[[0,0,3,.8]]);
  for(const [x,z,y] of [[-140.6,-327,PI/2],[-125.6,-326,-PI/2],[-133,-337.4,0],[-229,-333.6,0],[-257,-289,0]])put('pz_bench',x,z,y,[[0,0,1,.45]]);for(const [x,z] of [[-139,-313.4],[-239,-313.2],[-166.8,-288.6],[-242.6,-286.6]])put('pz_bin',x,z,0,[[0,0,.35,.35]]);
  for(const [x,z,y] of [[-121.2,-330,PI/2],[-191,-336.6,0],[-126,-263.6,PI],[-205,-263.2,PI]])put('es_dumpster',x,z,y,[[0,0,1.1,1.1]]);for(const [x,z] of [[-148.6,-331.4],[-215,-336.6],[-124.4,-277.4]])put('gt_crates',x,z,0,[[0,0,.72,.45]]);
  put('mz_museum',MUSEUM.x,MUSEUM.z,MUSEUM.yaw,MZ_OBB);for(const [x,z] of HERONS)put('mz_heron',x,z,PI/2,[[0,0,.85,.85]]);for(const s of [-1,1])put('mz_banner',-196.4,-397+s*8.4,PI/2,[[0,0,.3,.3]]);
  if(BATHS_OPEN)put('pr_icehouse',BATHS.x,BATHS.z,BATHS.yaw,[[0,0,BATHS.hw,BATHS.hd],[-9.6,13.1,2.3,.6],[11,13.1,2.3,.6]]);
  for(const [x,z,y] of [[-197.4,-412.2,0],[-197.4,-379,PI]])put('pz_bench',x,z,y,[[0,0,1,.45]]);put('pz_bin',-194.4,-407,0,[[0,0,.35,.35]]);
  for(const [x,z] of lampSpots())put('gt_lamp',x,z,0,[[0,0,.2,.2]]);
  return o;}
// what the lamps light on the ground: lots and yards, the strings of bulbs, the food hall's open doors, the docks under their canopies
export const pressLights=()=>[...lampSpots().map(([x,z])=>({x,y:.15,z,r:10,k:9})),...YARDS.map(({x,z})=>({x,y:.4,z,r:6.5,k:12})),...HOUSES.flatMap(b=>[-.66,0,.66].map(q=>{const [x,z]=spot(b,q*b.hw,b.hd+1.8);return {x,y:b.back>2.4&&b.back<3?1.2:.3,z,r:b.id==='pr_foodhall'?7.5:5,k:b.id==='pr_foodhall'?14:8};}))];
