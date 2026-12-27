// Alder Heights, south of Harbor Boulevard (2026-12-27; REQUESTS.md: areas by income, the empty land near the city): the middle-income one. A main street of brick shops, a picture house and a
// branch library down Alder Avenue, and three rows of wooden houses with porches on Juniper and Rowan Streets. Numbers only: tests, the map and the walking grid read it. North is -z.
// Models: tools/city/mainst.py; alder.js draws the ground; the streets are roads.js's and highways.js's.
const PI=Math.PI,hash=(x,z,k=0)=>{const v=Math.sin(x*12.9898+z*78.233+k*37.719)*43758.5453;return v-Math.floor(v);};
export const AH={box:[256,100,444,330],AVE:350,JUN:206,ROW:286,line:10,edge:8.8};
export const KERB_Y=.15;
export const inAlder=(x,z)=>x>AH.box[0]&&x<AH.box[2]&&z>AH.box[1]&&z<AH.box[3];
export const spot=(l,a,b)=>{const c=Math.cos(l.yaw),s=Math.sin(l.yaw);return [l.x+a*c+b*s,l.z-a*s+b*c];};
// ---- the main street: id, the middle of its front along the avenue, half its width, half its depth, its front door (along, out)
const W=AH.AVE-AH.line-.6,E=AH.AVE+AH.line+.6;
export const SHOPS=[['mh_lowrow_b',-1,119.4,10.8,5.5],['mh_theatre',-1,138.0,7,10],['mh_tworow',-1,155.2,9.3,6],['mh_library',-1,182.6,8.5,6,3.4],
  ['mh_lowrow',1,150.2,10.8,5.5],['mh_tworow_b',1,170.9,9.3,6],['mh_hardware',1,187.6,6.3,7.5]].map(([id,s,z,hw,hd,back=0])=>({id,s,z,hw,hd,x:s<0?W-hd-back:E+hd+back,yaw:-s*PI/2}));
// ---- the houses: which street, which side (f: 1 its front looks south), and the drive beside each
const KIND={mh_double_a:[5.8,4.7],mh_double_b:[5.8,4.7],mh_double_c:[5.8,4.7],mh_square_a:[4.3,4.6],mh_square_b:[4.3,4.6],mh_cottage_a:[4.9,4.2],mh_cottage_b:[4.9,4.2]};
const PORCH={d:2.35,s:2.7,c:2.5},porch=id=>PORCH[id[3]];
const R=(id,x,st,f)=>{const [hw,hd]=KIND[id],z0=st==='J'?AH.JUN:AH.ROW,off=AH.line+3.4+porch(id)+hd;return {id,x,z:z0-f*off,yaw:f>0?0:PI,f,st,hw,hd,p:porch(id)};};
export const HOUSES=[
  // Juniper Street, south side: they look north at the shops' end
  ...[['mh_double_a',269.4],['mh_square_a',287.6],['mh_cottage_a',304.4],['mh_double_b',322.6],['mh_square_b',378.2],['mh_double_a',395.6],['mh_cottage_b',414],['mh_square_a',431.4]].map(([i,x])=>R(i,x,'J',-1)),
  // its north side, past the shops' yards
  ...[['mh_cottage_b',268.6],['mh_double_b',286.8],['mh_double_a',413.4],['mh_square_b',431.6]].map(([i,x])=>R(i,x,'J',1)),
  // Rowan Street, north side then south side
  ...[['mh_square_b',268.2],['mh_cottage_b',285],['mh_double_a',303.4],['mh_square_a',321.6],['mh_cottage_a',378.4],['mh_double_c',396.6],['mh_square_b',414.8],['mh_cottage_b',431.4]].map(([i,x])=>R(i,x,'R',1)),
  ...[['mh_cottage_a',268.8],['mh_double_b',287],['mh_square_a',305],['mh_cottage_b',321.8],['mh_double_a',340],['mh_square_b',358],['mh_cottage_a',374.8],['mh_double_b',393],['mh_square_a',411],['mh_double_a',429.2]].map(([i,x])=>R(i,x,'R',-1))];
// where you stand at the foot of its steps, on its path
export const doorsOf=h=>{const y=h.hd+h.p+1.9,s=h.id[3]==='s'?(h.id.endsWith('a')?2.4:-2.4):0;return h.id[3]==='d'?[spot(h,-2.58,y),spot(h,2.58,y)]:[spot(h,s,y)];};
// the drive: on the side its bins stand, from the street back past the house
export const driveOf=h=>{const a=h.hw+2.6;return {x:spot(h,a,0)[0],z0:(h.st==='J'?AH.JUN:AH.ROW)-h.f*AH.edge,z1:h.z-h.f*1.6,a};};
export const carOf=(h,i)=>{const d=driveOf(h),u=hash(h.x,h.z,4);return i===0&&u<.86?{x:d.x,z:h.z+h.f*(h.hd+h.p-1.6-u),yaw:u<.4?0:PI}:null;};
export const SQUARE=[388,104,416,138],LOTE=[380.6,142,398.6,190],LOTW=[300.4,112,318.6,164];
export const lotCars=()=>{const o=[];for(let i=0;i<14;i++){const z=145.6+i*3;if(hash(i,1,9)<.8)o.push({x:383.4,z,yaw:-PI/2});if(hash(i,2,9)<.8)o.push({x:395.8,z,yaw:PI/2});}
  for(let i=0;i<15;i++){const z=115.6+i*3;if(hash(i,3,9)<.75)o.push({x:303.2,z,yaw:-PI/2});if(hash(i,4,9)<.75)o.push({x:315.8,z,yaw:PI/2});}for(const h of HOUSES){const c=carOf(h,0);if(c)o.push(c);}return o;};
export const lampSpots=()=>[[362.6,107],[362.6,133],[374,120],[374,107],[374,133],[390,143],[390,166],[390,189],[309.6,113],[309.6,138],[309.6,163]];
export function alderItems(){const o=[],put=(id,x,z,yaw=0,obb,m={},y=KERB_Y)=>o.push({id,x,y,z,yaw,...(obb?{obb}:{}),...m,area:'alder'});
  for(const b of SHOPS)put(b.id,b.x,b.z,b.yaw,b.id==='mh_library'?[[0,0,8.5,6],[-2.55,7.6,.3,1.6],[2.55,7.6,.3,1.6]]:b.id==='mh_theatre'?[[0,0,7,10]]:[[0,0,b.hw,b.hd]]);
  for(const h of HOUSES){const k=h.id[3],y=h.hd+h.p/2;put(h.id,h.x,h.z,h.yaw,[[0,0,h.hw,h.hd],k==='d'?[0,y,h.hw,h.p/2]:k==='s'?[0,y,h.hw,h.p/2]:[0,y,h.hw,h.p/2]]);}
  // the little square by the boulevard: the sign, benches round the lawn, hire bicycles, a kiosk of tables
  put('mh_sign',366,103.6,PI,[[0,0,2.2,.6]]);put('mh_sign',334,103.6,PI,[[0,0,2.2,.6]]);put('mh_bikes',364.4,120,-PI/2,[[0,0,3.8,1.4]]);
  for(const [x,z,y] of [[370.4,110.6,0],[379,110.6,0],[370.4,130,PI],[379,130,PI]])put('pz_bench',x,z,y,[[0,0,1,.45]]);for(const [x,z] of [[374.7,110.4],[374.7,130.2],[361.6,138.2],[340.6,130.6],[340.6,166.6]])put('pz_bin',x,z,0,[[0,0,.35,.35]]);
  for(const z of [147,163,179])put('es_dumpster',379.0,z,PI/2,[[0,0,1.1,.85]]);for(const z of [121,152])put('es_dumpster',321.2,z,-PI/2,[[0,0,1.1,.85]]);put('gt_crates',379.2,170,PI/2,[[0,0,.72,.45]]);put('gt_crates',321,115,-PI/2,[[0,0,.72,.45]]);
  for(const [x,z] of lampSpots())put('gt_lamp',x,z,0,[[0,0,.2,.2]]);
  return o;}
// what the lamps light on the ground: the lots and square, the shop windows' spill, the marquee, every porch
export const alderLights=()=>[...lampSpots().map(([x,z])=>({x,y:.15,z,r:10,k:9})),...SHOPS.flatMap(b=>[-.6,0,.6].map(q=>{const [x,z]=spot(b,q*b.hw,b.hd+1.6);return {x,y:.3,z,r:b.id==='mh_theatre'?6.5:4.6,k:b.id==='mh_theatre'?16:7};})),...HOUSES.map(h=>{const [x,z]=spot(h,0,h.hd+h.p);return {x,y:.9,z,r:4.4,k:4};})];
