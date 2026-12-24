// Latveria's old town (2026-12-22, replaces the plain box houses of 2026-12-12): where every modelled house and street piece stands
// (tools/city/latveria.py, drawn by fronts.js FrontsKit). Local numbers, like buildLatveria: the castle gate is at (540, -95), the street
// comes up from the south; LATV_SHIFT (places_b.js) puts it in its valley. A medieval plan: a 10 m high street of gabled houses set close
// together, opening into a market square with the fountain and Doom's statue, the cathedral on the east side, back lanes behind.
import {LATV_SHIFT} from './latvShift.js';import {WALL,GATES,BRIDGE,COLOSSUS,SQUARE,MARKET,WELLSQ,STREETS,PARADE,ROADS,newHouses,inCity,landY,lineD,MILL,WINDMILL,CHAPEL,FARMS,FIELDS,roadD,riverD,RW} from './latveriaLand.js';import {hash} from './trees.js';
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
const PIECES=[['lat_fountain',538,-62,0,3.6,3.6],
  ['lat_stall',523,-57,W+.12,1.7,1.2],['lat_stall_b',522.6,-64.4,W-.06,1.7,1.2],['lat_stall',523.4,-71.6,W+.2,1.7,1.2],['lat_stall_b',551.5,-55.4,E+.3,1.7,1.2],
  ['lat_cart',528,-84.5,-.7,.9,1.4],['lat_barrels',533.4,-26.6,W,.6,1.2],['lat_barrels',517.6,-79.6,.3,1.2,.8],['lat_cart',553,-84,1.1,.9,1.4],
  // the castle courtyard
  ['lat_well',510,-110,.35,1.6,1.4],['lat_stall',570,-106,.05,1.7,1.2],['lat_stall_b',578,-106,-.08,1.7,1.2],['lat_barrels',583.5,-106.4,.2,1.2,.8]];
const LAMPS0=[[537,4,W],[543,-5.4,W],[536.6,-15.6,W],[543.4,-24,W],[536.6,-36.6,W],[543.4,-43.5,W],[531,-52,0],[549.5,-50.5,0],[530,-74,0],[552,-76,0],[518,-49.6,0],[517.4,-89.6,0],[534,-90.6,0],[546,-90.6,0],[505.5,-5.6,W],[574.5,-14.8,W],[505.5,-24,W],[574.5,-33.4,W]];
// the crag the castle stands on: boulders heaped along its walls, outside the walk-in area: [model, x, z, yaw, scale, sink]
const CRAG=(()=>{const out=[];let k=7;const R=()=>{k=(k*1664525+1013904223)>>>0;return k/4294967296;};
  const X0=489,X1=591,Z0=-163,Z1=-95;for(let i=0;i<34;i++){const side=i%3,t=(Math.floor(i/3)+R()*.8)/11.4;let x,z;
    if(side===0){x=X0-4+t*(X1-X0+8);z=Z0-7-R()*7;}else if(side===1){x=X0-7-R()*6;z=Z0+t*(Z1-Z0-4);}else{x=X1+7+R()*6;z=Z0+t*(Z1-Z0-4);}
    const s=1.3+R()*2.1;out.push([i%2?'lat_rock_b':'lat_rock',x,z,R()*6.28,s,.55*s]);
    if(i%2)out.push(['lat_rock',x+(R()-.5)*7,z+(R()-.5)*7,R()*6.28,.5+R()*.7,.35]);}   // a smaller one fallen beside it
  return out;})();
// ---- the rest of the city (2026-12-24, latveriaLand.js): its houses, the wall with its towers and gates, the bridge, the Colossus, lamps down every street
export const NEW=newHouses(HOUSES),ALL=[...HOUSES,...NEW];
export const RAMPART=(()=>{const out=[],gate=p=>GATES.some(g=>g.x===p[0]&&g.z===p[1]);WALL.forEach((p,i)=>{if(!gate(p))out.push(['lat_walltower',p[0],p[1],hash(p[0],p[1],5)*6.28]);});for(const g of GATES)out.push(['lat_gate',g.x,g.z,g.yaw]);
  for(let i=1;i<WALL.length;i++){let a=WALL[i-1],b=WALL[i];const L=Math.hypot(b[0]-a[0],b[1]-a[1]),ux=(b[0]-a[0])/L,uz=(b[1]-a[1])/L,s0=gate(a)?5.2:3.3,s1=L-(gate(b)?5.2:3.3),n=Math.max(1,Math.round((s1-s0)/8)),w=(s1-s0)/n;let nx=-uz,nz=ux;if(inCity(a[0]+ux*L/2+nx*3,a[1]+uz*L/2+nz*3)){nx=-nx;nz=-nz;}for(let k=0;k<n;k++){const t=s0+(k+.5)*w;out.push(['lat_wall',a[0]+ux*t,a[1]+uz*t,Math.atan2(nx,nz),w/8.0]);}}return out;})();
const STREETLAMPS=(()=>{const out=[];for(const st of STREETS){const P=st.p,A=[0];for(let i=1;i<P.length;i++)A.push(A[i-1]+Math.hypot(P[i][0]-P[i-1][0],P[i][1]-P[i-1][1]));let k=0;for(let s=8;s<A.at(-1)-3;s+=17){let i=1;while(A[i]<s)i++;const t=(s-A[i-1])/(A[i]-A[i-1]),a=P[i-1],b=P[i],l=Math.hypot(b[0]-a[0],b[1]-a[1]),side=k++%2?1:-1,nx=-(b[1]-a[1])/l*side,nz=(b[0]-a[0])/l*side,x=a[0]+(b[0]-a[0])*t+nx*(st.w/2-.75),z=a[1]+(b[1]-a[1])*t+nz*(st.w/2-.75);
    if(STREETS.some(o=>o!==st&&lineD(x,z,o.p)<o.w/2+.3)||out.some(q=>Math.hypot(q[0]-x,q[1]-z)<9)||LAMPS0.some(q=>Math.hypot(q[0]-x,q[1]-z)<9))continue;out.push([x,z,Math.atan2(-nx,-nz)]);}}
  for(const [a,b] of [[-1,-1],[1,-1],[1,1],[-1,1],[0,-1],[0,1],[-1,0],[1,0]]){const x=SQUARE.x+a*(SQUARE.hx-13),z=SQUARE.z+b*(SQUARE.hz-9);out.push([x,z,Math.atan2(-a,-b)]);}for(const a of [-1,1])for(const b of [-1,1])out.push([PARADE.x+a*(PARADE.hx-1),PARADE.z+b*(PARADE.hz-1),0]);return out;})();
const LAMPS=[...LAMPS0,...STREETLAMPS];
// the market, the well square: [model, x, z, yaw, half-width, half-depth]
const STALLS=(()=>{const o=[],M=MARKET;for(let i=0;i<4;i++)for(const s of [-1,1])o.push([(i+(s>0))%2?'lat_stall':'lat_stall_b',M.x+s*4.6,M.z-10.4+i*6.6+s*.6,s>0?E+.08*(i-1.5):W-.08*(i-1.5),1.7,1.2]);o.push(['lat_cart',M.x-9.4,M.z+11,.5,.9,1.4],['lat_barrels',M.x+9.6,M.z-12,1.2,1.2,.8],['lat_well',WELLSQ.x,WELLSQ.z,.2,1.6,1.4],['lat_cart',WELLSQ.x+7,WELLSQ.z+8,2.2,.9,1.4],['lat_barrels',WELLSQ.x-8,WELLSQ.z-9,.3,1.2,.8]);
  for(const s of [-1,1]){o.push(['lat_stall',SQUARE.x+s*30,SQUARE.z-27,s*.1,1.7,1.2],['lat_stall_b',SQUARE.x+s*36,SQUARE.z-26,s*.2,1.7,1.2],['lat_barrels',546+s*13,190,0,1.2,.8]);}return o;})();
// ---- the country round it (tools/city/latveria3.py): the mill on the Klyn, the windmill, four farms, the chapel on its hill, fences round the fields
const spot=(F,a,b)=>{const s=Math.sin(F.yaw),c=Math.cos(F.yaw);return [F.x+a*c+b*s,F.z-a*s+b*c];};
export const COUNTRY=(()=>{const o=[],put=(id,x,z,yaw,y,obb,r=1)=>o.push({id,x,y,z,yaw,...(obb?{obb}:{}),r});
  put('lat_watermill',MILL.x,MILL.z,MILL.yaw,.04,[[0,-5.4,4.7,5.8]]);put('lat_windmill',WINDMILL.x,WINDMILL.z,WINDMILL.yaw,landY(WINDMILL.x,WINDMILL.z)-.05,[[0,0,4.1,4.1]]);put('lat_chapel',CHAPEL.x,CHAPEL.z,CHAPEL.yaw,CHAPEL.y-.05,[[0,-2.1,2.3,2.3],[0,-9.4,3.8,6.4]]);
  FARMS.forEach((F,i)=>{const y=landY(F.x,F.z)-.06,m=i%2?-1:1,[ax,az]=spot(F,-6*m,2),[bx,bz]=spot(F,8*m,6);put('lat_farm',ax,az,F.yaw,y,[[0,-4,6.7,4.2]]);put('lat_barn',bx,bz,F.yaw,y,[[0,-7,4.7,7.2]]);
    for(const [a,b] of [[-5*m,-11],[-12*m,8],[-8.6*m,9.6]]){const [x,z]=spot(F,a,b);if(roadD(x,z)>2.4)put('lat_hayrick',x,z,i+a,landY(x,z)-.05,[[0,0,1.2,1.2]]);}const [cx,cz]=spot(F,1.2*m,7);if(roadD(cx,cz)>1.6)put('lat_cart',cx,cz,F.yaw+.7,landY(cx,cz),[[0,0,.9,1.4]]);});
  for(const F of FIELDS){const W=F.w/2+1.6,D=F.d/2+1.6;for(const [ux,uz,L,off] of [[1,0,W,D],[1,0,W,-D],[0,1,D,W],[0,1,D,-W]]){const n=Math.floor(2*L/4),w=2*L/n;for(let i=0;i<n;i++){const t=-L+(i+.5)*w;if(Math.abs(t)<3.4)continue;const [x,z]=ux?spot(F,t,off):spot(F,off,t),yaw=F.yaw+(ux?0:Math.PI/2);
      if(roadD(x,z)<2.6||riverD(x,z)<RW+6||[...FARMS,WINDMILL].some(f=>Math.hypot(f.x-x,f.z-z)<15))continue;const c=Math.cos(yaw)*2,s=Math.sin(yaw)*2,y0=landY(x-c,z+s),y1=landY(x+c,z-s);o.push({id:'lat_fence',x,y:(y0+y1)/2-.05,z,yaw,sx:w/4,roll:Math.atan2(y1-y0,4),obb:[[0,0,2,.12]]});}}}
  return o;})();
export const TOWN_KEEP=[[894,-2600,1018,-2484],[930,-2490,950,-2440]];   // landscape.js: no woods here (world numbers)
export function latveriaItems(){const {dx,dz}=LATV_SHIFT,out=[];const add=(id,x,z,yaw,tint,s)=>out.push({id,x:x+dx,y:0,z:z+dz,yaw,tint,s});
  for(const [id,x,z,yaw,tint,s] of HOUSES)add(id,x,z,yaw,tint,s);
  for(const [id,x,z,yaw,tint,s] of NEW){const [hw,d]=SIZE[id];add(id,x,z,yaw,tint,s);out.at(-1).obb=[[0,(.35-d*s)/2,hw*s,(d*s+.35)/2]];}
  for(const [id,x,z,yaw,sx] of RAMPART){add(id,x,z,yaw);out.at(-1).sx=sx||1;}add('lat_colossus',COLOSSUS.x,COLOSSUS.z,0);add('lat_bridge',BRIDGE.x,(BRIDGE.z0+BRIDGE.z1)/2,0);for(const [id,x,z,yaw,hw,hd] of STALLS){add(id,x,z,yaw);out.at(-1).block=[hw,hd];}
  for(const q of COUNTRY)out.push({...q,x:q.x+dx,z:q.z+dz});
  add('lat_cathedral',CHURCH.x,CHURCH.z,CHURCH.yaw);for(const [id,x,z,yaw] of PIECES)add(id,x,z,yaw);for(const [x,z,yaw] of LAMPS)add('lat_lamp',x,z,yaw);
  for(const [id,x,z,yaw,s,sink] of CRAG)out.push({id,x:x+dx,y:-sink,z:z+dz,yaw,s});
  return out;}
// where the lamps and the doors' lanterns light the ground (lampPools.js)
export function latveriaLights(){const {dx,dz}=LATV_SHIFT,out=LAMPS.map(([x,z])=>({x:x+dx,y:.04,z:z+dz,r:7.5,k:9}));
  for(const [,x,z,yaw] of ALL)out.push({x:x+dx+Math.sin(yaw)*1.1,y:.04,z:z+dz+Math.cos(yaw)*1.1,r:4.2,k:5});
  out.push({x:CHURCH.x+dx-3,y:.04,z:CHURCH.z+dz,r:6,k:5});return out;}
// the ground of the town, what blocks walking, and the camera's boxes (local numbers; buildLatveria's nav and kit are moved already)
export function layTown({nav,Cb,St,floorQ}){const boxes=[];
  const rect=(x,z,yaw,hw,near,far)=>{const s=Math.sin(yaw),c=Math.cos(yaw);   // from `near` in front of the origin to `far` behind it
    const P=[[-hw,near],[hw,near],[-hw,-far],[hw,-far]].map(([a,b])=>[x+a*c+b*s,z-a*s+b*c]);const X=P.map(p=>p[0]),Z=P.map(p=>p[1]);return [Math.min(...X),Math.min(...Z),Math.max(...X),Math.max(...Z)];};
  for(const [id,x,z,yaw,,s=1] of HOUSES){const [hw,d,h]=SIZE[id],r=rect(x,z,yaw,hw*s,.35,d*s);nav.block(...r,0);boxes.push({x0:r[0],z0:r[1],x1:r[2],z1:r[3],h:h*s});}
  {const r=rect(CHURCH.x,CHURCH.z,CHURCH.yaw,CHURCH.half,1.6,CHURCH.len);nav.block(...r,0);boxes.push({x0:r[0],z0:r[1],x1:r[2],z1:r[3],h:26});}
  // the new houses block walking by their own turned boxes (fronts.js obb); these are for the camera
  for(const [id,x,z,yaw,,s=1] of NEW){const [hw,d,h]=SIZE[id],r=rect(x,z,yaw,hw*s,.35,d*s);boxes.push({x0:r[0],z0:r[1],x1:r[2],z1:r[3],h:h*s});}
  for(const [id,x,z] of RAMPART)if(id==='lat_walltower'){nav.block(x-4.4,z-4.4,x+4.4,z+4.4,0);boxes.push({x0:x-4,z0:z-4,x1:x+4,z1:z+4,h:18});}
  {const r=COLOSSUS.r+.2;for(let i=-r;i<r;i+=1)for(let j=-r;j<r;j+=1)if(Math.hypot(i,j)<r)nav.block(COLOSSUS.x+i,COLOSSUS.z+j,COLOSSUS.x+i+1,COLOSSUS.z+j+1,0);boxes.push({x0:COLOSSUS.x-6,z0:COLOSSUS.z-6,x1:COLOSSUS.x+6,z1:COLOSSUS.z+6,h:14});}
  for(const [x,z] of STREETLAMPS)nav.block(x-.3,z-.3,x+.3,z+.3,0);
  for(const [,x,z,yaw,hw,hd] of PIECES){const c=Math.abs(Math.cos(yaw)),s=Math.abs(Math.sin(yaw)),w=hw*c+hd*s,d=hw*s+hd*c;nav.block(x-w,z-d,x+w,z+d,0);}
  for(const [,x,z,,s] of CRAG)nav.block(x-1.5*s,z-1.3*s,x+1.5*s,z+1.3*s,0);
  // paving: the high street, the square, the back lanes, the cross lane under the square's south houses and round the cathedral
  const c='#ffffff',q=(x0,z0,x1,z1,y,col=c,t=3)=>floorQ(Cb,x0,z0,x1,z1,y,col,t);
  q(534.4,-47.2,545.6,14,.03);q(509.8,-95,563.5,-47.2,.03);q(563.5,-95,606,-78,.028);q(563.5,-58.5,606,-47.2,.028);
  q(500,-47.2,509.8,6,.026);q(570.3,-47.2,580,6,.026);q(500,2.9,580,9,.024);q(500,-52,509.8,-47,.026);
  // dressed stone: the gutter down the middle of the street, kerb slabs along the fronts, two bands and a cross in the square
  const st=(x0,z0,x1,z1)=>floorQ(St,x0,z0,x1,z1,.04,'#8f8a80',1.6);
  st(539.7,-46.6,540.3,13);for(const x of [534.9,544.3])st(x,-46.6,x+.8,4);
  st(511,-93,511.7,-49.4);st(560.4,-93,561.1,-49.4);st(511.7,-50.1,560.4,-49.4);st(511.7,-93,560.4,-92.3);
  return boxes;}
