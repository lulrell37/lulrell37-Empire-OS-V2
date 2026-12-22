// Westgate Mall's site (owner's build list, REQUESTS section 14), numbers only: tests, the map and the walking grid read it.
// North is -z. The mall faces south over its forecourt; a ring road goes all the way round it (trucks to the docks behind), then a planted
// verge, then four rows of parking with a footpath down the middle. Westgate Boulevard leaves east for the Beltway.
// Models: tools/city/mall.py. westgate.js draws the ground; mallIn.js is the inside.
const PI=Math.PI;
export const WG={box:[-1150,-90,-925,112],mall:{x:-1030,z:-20},pave:[-1069,-43.6,-991,13],ring:[-1083,-62,-977,22],lot:{x0:-1090,x1:-970,z0:26,z1:60,stall:2.75},path:[-1033.4,-1026.6],links:[-1070.5,-989.5],road:{z:17.5,w:12}};
export const KERB_Y=.15;
const inR=(b,x,z)=>x>b[0]&&x<b[2]&&z>b[1]&&z<b[3];
export const westgateY=(x,z)=>inR(WG.pave,x,z)||(x>WG.path[0]&&x<WG.path[1]&&((z>22.4&&z<31)||(z>38&&z<48)||(z>55&&z<64)))?KERB_Y:0;
// rows: nose to the verge, nose to nose either side of the middle, nose to the southern hedge
export const ROWS=[{z0:26,z1:31,yaw:PI},{z0:38,z1:43,yaw:0},{z0:43,z1:48,yaw:PI},{z0:55,z1:60,yaw:0}];
export const HALVES=[[-1090,-1035],[-1025,-970]],PER=20,ISLANDS=[0,9,19];
export function wgStalls(all=false){const o=[];ROWS.forEach((r,row)=>{for(const [a,b] of HALVES)for(let i=0;i<PER;i++){const x=a+(i+.5)*WG.lot.stall,near=row===0&&(a<-1050?i>=17:i<=2),isl=ISLANDS.includes(i)&&!near;if(isl&&!all)continue;o.push({x,z:(r.z0+r.z1)/2,yaw:r.yaw,row,isl,access:near});}});return o;}
export const lotCars=()=>wgStalls().filter(s=>!s.access);
export function westgateItems(){const o=[],put=(id,x,z,yaw=0,obb,y=0)=>o.push({id,x,y,z,yaw,...(obb?{obb}:{}),area:'westgate'}),{x,z}=WG.mall;
  put('mall',x,z,0,[[0,-14.5,31,8],[-19.6,6.5,10.8,13.6],[19.6,6.5,10.8,13.6],[0,8.6,9.4,14.6],[-10.9,22.6,1.4,.7],[10.9,22.6,1.4,.7],[13.6,-22.8,6.4,.9]],KERB_Y);
  put('mallpylon',-938,6,-PI/2,[[0,0,5.6,.9]]);
  // the forecourt's furniture (tools/city/plaza.py): planters, benches looking at the shop windows, bins, bike racks; benches down the footpath
  for(const d of [-28,-20,-12,12,20,28])put('pz_planter',x+d,8.6,0,[[0,0,.8,.8]],KERB_Y);for(const d of [-24,-16,16,24])put('pz_bench',x+d,8.6,PI,[[0,0,1,.45]],KERB_Y);
  for(const d of [-9.6,9.6])put('pz_bin',x+d,9.4,0,[[0,0,.7,.35]],KERB_Y);for(const d of [-34,34])put('pz_bikes',x+d,9,0,[[0,0,1.85,.5]],KERB_Y);
  for(const [px,pz,y] of [[-1032.6,28,PI/2],[-1027.4,28,-PI/2],[-1032.6,41,PI/2],[-1027.4,45,-PI/2],[-1032.6,58,PI/2],[-1027.4,58,-PI/2]])put('pz_bench',px,pz,y,[[0,0,1,.45]],KERB_Y);
  return o;}
// the raised beds with a tree in them along the forecourt's kerb and down both sides of the building
export const BEDS=[...[-26,-18,18,26].map(d=>[-1030+d-1.7,10.6,-1030+d+1.7,12.2]),...[-37,-23,-9].flatMap(z=>[[-1066.8,z-2.6,-1064.8,z+2.6],[-995.2,z-2.6,-993.2,z+2.6]])];
export const westgateLights=()=>{const o=[],y=KERB_Y+.03,{x,z}=WG.mall;for(const d of [-26,-19,-12,12,19,26])o.push({x:x+d,y,z:z+23,r:6.5,k:9});o.push({x,y,z:z+27,r:12,k:12},{x:x-24.8,y,z:z+23.5,r:7,k:12});for(const r of ROWS)for(const a of [-1076,-1050,-1010,-984])if(r.yaw)o.push({x:a,y:.05,z:r.z1+3.5,r:15,k:8});for(const d of [-14,14])o.push({x:x+d,y:.05,z:-50,r:13,k:6});return o;};
// closed to walking except this; then what stands in it
export function westgateNav(nav){const [x0,z0,x1,z1]=WG.box;nav.block(x0+26,z0+24,x1-3,z1-28,1);for(const s of wgStalls(true))if(s.isl)nav.block(s.x-1.1,s.z-2.4,s.x+1.1,s.z+2.4,0);
  for(const [a,b] of VERGE)nav.block(a,22.6,b,25.2,0);for(const b of BEDS)nav.block(...b,0);}
export const VERGE=[[-1088,-1076],[-1065,-1034.2],[-1025.8,-995],[-984,-972]];
