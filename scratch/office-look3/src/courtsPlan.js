// Linwood Courts, south of Eastside (2026-12-27; REQUESTS.md: areas by income, the empty land near the city): seven courts of public housing, their community centre, boiler house, ball court and
// gardens, and the strip mall across Marsh Street. Numbers only: tests, the map and the walking grid read it. North is -z. Marsh Street comes down from Eastside to Harbor Boulevard,
// Linwood Drive crosses it (roads.js, highways.js). Models: tools/city/courts.py; courts.js draws the ground. Each court is a U of brick homes round a lawn, open to the street.
const PI=Math.PI,hash=(x,z,k=0)=>{const v=Math.sin(x*12.9898+z*78.233+k*37.719)*43758.5453;return v-Math.floor(v);};
export const HC={box:[282,-114,580,42],DRIVE:-36,MARSH:486,line:10,edge:8.8};
export const KERB_Y=.15;
export const inCourts=(x,z)=>x>HC.box[0]&&x<HC.box[2]&&z>HC.box[1]&&z<HC.box[3];
// ---- the courts: the middle of the lawn, which way it opens (s 1: south, its head to the north; -1 the other way round), its letter
export const COURTS=[[312,1,'A'],[366,1,'B'],[420,1,'C'],[538,1,'D'],[312,-1,'E'],[366,-1,'F'],[420,-1,'G']].map(([x,s,name])=>{const d=HC.DRIVE,z=q=>d-s*q;
  return {x,s,name,z,head:z(69),mouth:z(HC.edge+.4),face:z(64)};});
const ROW={hc_row_a:22.8,hc_row_b:22.8,hc_row_c:17.1};
// the homes of a court: two down each side, the flats across its head
export function homes(c){const o=[],k=c.name.charCodeAt(0);for(const e of [-1,1]){const a=(k+(e>0))%2?'hc_row_a':'hc_row_b';o.push({id:a,x:c.x+e*17,z:c.z(47.2),yaw:-e*PI/2},{id:'hc_row_c',x:c.x+e*17,z:c.z(22.6),yaw:-e*PI/2});}
  o.push({id:'hc_block',x:c.x,z:c.head,yaw:c.s>0?0:PI});return o;}
export const spot=(l,a,b)=>{const c=Math.cos(l.yaw),s=Math.sin(l.yaw);return [l.x+a*c+b*s,l.z-a*s+b*c];};
// every front door: where you stand on its path
export const doorsOf=h=>{if(h.id==='hc_block')return [spot(h,0,5+2.4)];const n=h.id==='hc_row_c'?3:4,W=n*5.7;return [...Array(n)].map((_,k)=>spot(h,-W/2+(k+.5)*5.7+(k%2?-1.75:1.75),4.3+2.3));};
export const CENTER={x:458.4,z:-101.5},BALL=[446.6,-66.5,471.4,-50.5],PLAY={x:452.4,z:-81.5},BOILER={x:458,z:22},GARDEN=[[449,3.2],[463,3.2]];
export const PLAZA={x:560,z:-3,yaw:-PI/2,lot:[499,-23.5,547,18.5]},PYLON={x:500.6,z:23.4};
// ---- parked cars: the lot by the boiler house, the plaza's
export const LOT=[450.4,-25.6,475.6,-7.4];
export const lotCars=()=>{const o=[];for(let i=0;i<9;i++)o.push({x:451.8+i*2.8,z:-23.0,yaw:0});for(let i=0;i<9;i++)if(i!==3)o.push({x:451.8+i*2.8,z:-10.2,yaw:PI});
  for(let i=0;i<13;i++){const z=-20.6+i*3;o.push({x:543.4,z,yaw:PI/2});if(i>0&&i<12){o.push({x:524.2,z,yaw:-PI/2});o.push({x:519,z,yaw:PI/2});}if(i<4||i>7)o.push({x:501.6,z,yaw:-PI/2});}return o;};
export const lines=()=>{const o=[];for(const c of COURTS)for(const e of [-1,1])if(!(c.name==='G'&&e>0))o.push({id:hash(c.x,e,3)<.5?'hc_line_a':'hc_line_b',x:c.x+e*24.4,z:c.z(e>0?50:44),yaw:PI/2});return o;};
export const lampSpots=()=>{const o=[];for(const c of COURTS){for(const q of [16,36,57])o.push([c.x+(q===36?3.2:-3.2),c.z(q)]);o.push([c.x+26.9,c.z(31)]);}o.push([444,-86],[473,-86],[444.6,-47],[474.8,-50.2],[445,-5],[475,-5],[511,-26],[511,20],[533,-26],[533,20]);return o;};
export function courtsItems(){const o=[],put=(id,x,z,yaw=0,obb,m={},y=KERB_Y)=>o.push({id,x,y,z,yaw,...(obb?{obb}:{}),...m,area:'courts'}),h=hash;
  for(const c of COURTS){const at=(a,q)=>[c.x+a,c.z(q)],face=c.s>0?0:PI;
    for(const b of homes(c)){const w=b.id==='hc_block'?10.5:ROW[b.id]/2;put(b.id,b.x,b.z,b.yaw,b.id==='hc_block'?[[0,0,w,5],[0,5.8,1.5,.1]]:[[0,0,w,4.3]]);}
    put('hc_mail',...at(6.6,12.6),face,[[0,0,1.8,.4]]);put('hc_bins',...at(26.9,14.6),face,[[0,0,2.9,1.5]]);
    for(const [a,q,r] of [[-6.4,30,PI/2],[6.4,42,-PI/2],[-3.6,55,PI/2]]){const [x,z]=at(a,q);put('bc_bench',x,z,r,[[0,0,1,.45]]);}
    {const [x,z]=at(3.6,29);put('pz_bin',x,z,0,[[0,0,.35,.35]]);}
    // what a yard has lying about
    for(const [i,a,q] of [[1,-24.6,62.4],[2,27,61],[3,-24.8,18],[4,7.8,50],[5,-7.6,18]]){const r=h(c.x,q,i),[x,z]=at(a,q);if(r<.24)put('gt_bags',x,z,r*20,[[0,0,.6,.45]]);else if(r<.36)put('es_sofa',x,z,r*20,[[0,0,1.05,.9]]);else if(r<.62)put('rs_litter',x,z,0,null,{},KERB_Y+.02);}
    for(const e of [-1,1])if(h(c.x,e,9)<.55){const [x,z]=at(e*24.6,59);put('gt_crates',x,z,.3,[[0,0,.72,.45]]);}}
  for(const l of lines())put(l.id,l.x,l.z,l.yaw,[[-3.5,0,.12,.8],[3.5,0,.12,.8]]);
  put('hc_center',CENTER.x,CENTER.z,0,[[0,0,13,5.5],[-2.8,7.7,.12,.12],[2.8,7.7,.12,.12],[7,8.9,.12,.12]]);put('playground',PLAY.x,PLAY.z,.1,[[0,0,3,2.6]]);
  for(const [x,z,y] of [[463,-84.5,-PI/2],[463,-78.5,-PI/2],[452,-46.6,0],[466,-46.6,0]])put('pz_bench',x,z,y,[[0,0,1,.45]]);put('pz_bin',459,-46.8,0,[[0,0,.35,.35]]);
  put('hc_boiler',BOILER.x,BOILER.z,PI,[[0,0,5.5,4.5],[3,6.6,1.8,1.8]]);for(const [x,z] of GARDEN)put('es_garden',x,z,0,[[-3.6,2.2,1.9,5.9],[3.6,2.2,1.9,5.9],[-4.6,-6.2,1.3,1]],{},KERB_Y-.02);
  put('hc_sign',471,-46,PI/4,[[0,0,2.5,.5]]);put('hc_sign',286.6,-47.8,PI/2,[[0,0,2.5,.5]]);
  put('hc_strip',PLAZA.x,PLAZA.z,PLAZA.yaw,[[0,0,20,7],...[...Array(9)].map((_,k)=>[-19.7+k*39.4/8,9.75,.3,.3])]);put('hc_pylon',PYLON.x,PYLON.z,PI/2,[[0,0,2.2,.6]]);
  for(const [z,id] of [[-16,'es_dumpster'],[-1,'es_dumpster'],[11,'es_dumpster']])put(id,570,z,PI/2,[[0,0,1.1,.85]]);for(const z of [-10,6])put('gt_bags',569.6,z,z,[[0,0,.7,.45]]);put('gt_crates',569.4,-6,PI/2,[[0,0,.72,.45]]);
  for(const [x,z] of [[549.6,-20],[549.6,13]])put('pz_bin',x,z,0,[[0,0,.35,.35]]);for(const [x,z,y] of [[476.6,-62,PI/2],[495.4,-52,-PI/2]])put('es_shelter',x,z,y,[[0,-.6,1.7,.2]]);
  for(const [x,z] of lampSpots())put('gt_lamp',x,z,0,[[0,0,.2,.2]]);
  return o;}
// what the lamps light on the ground: the path lamps, the lamp over each front door, the plaza's walk
export const courtsLights=()=>[...lampSpots().map(([x,z])=>({x,y:.15,z,r:10,k:9})),...COURTS.flatMap(c=>homes(c).flatMap(b=>doorsOf(b).filter((_,i)=>i%2===0).map(([x,z])=>({x,y:.15,z,r:4.2,k:4})))),...[-18,-9,0,9].map(z=>({x:PLAZA.x-9,y:.3,z:PLAZA.z+z+3,r:7,k:10}))];
