// Empire University's site (the world plan's "campus on the low hill"; owner's list: university with degrees and dorms), numbers only: the map,
// the walking grid and the tests read it. North is -z. College Avenue runs along the south side; the main gate stands on it, and the quad runs
// north from the gate to Founders Hall's clock tower, the library on its west side, the science hall on its east, a residence hall in each far
// corner. Models: tools/city/university.py. university.js draws the ground; universityIn.js holds the insides.
const PI=Math.PI,E=PI/2;
export const UN={box:[-525,-262,-325,-58],hub:[-425,-161],road:{z:-104,w:11},walk:[-114.4,-109.5],lot:{x0:-389,x1:-336,z0:-135.6,z1:-118.2,a:-387.4,stall:2.75,n:14},lane:[-344.6,-337.4]};
export const UNI_KERB=.15;
// Collegetown across the avenue (2026-12-25; tools/city/college.py): one raised block, Gate Hall and the Avenue either side of a brick square that keeps the gate's view open
export const TOWN={pad:[-463.4,-98.5,-381,-75.4],front:-92,square:[-432.3,-91.4,-417.7,-76.6],a:{x:-446,w:27,d:15},b:{x:-401.3,w:32.4,d:14}};
export const HALLS={founders:{x:-425,z:-222,yaw:0},library:{x:-480,z:-161,yaw:E},science:{x:-370,z:-161,yaw:-E},hallA:{x:-489,z:-222,yaw:0},hallB:{x:-361,z:-222,yaw:0}};
// the pavement along the avenue, broken where the car park's lane crosses it
export const PADS=[[-522,UN.walk[0],UN.lane[0]-1.4,UN.walk[1]],[UN.lane[1]+1.4,UN.walk[0],-327,UN.walk[1]]];
export const universityY=(x,z)=>z>UN.walk[0]&&z<UN.walk[1]&&PADS.some(p=>x>p[0]&&x<p[2])||(x>TOWN.pad[0]&&x<TOWN.pad[2]&&z>TOWN.pad[1]&&z<TOWN.pad[3])?UNI_KERB:0;
// every path on the campus: [width, points]
const ring=(cx,cz,r,n=40)=>Array.from({length:n+1},(_,i)=>[cx+r*Math.cos(i/n*2*PI),cz+r*Math.sin(i/n*2*PI)]);
const [HX,HZ]=UN.hub;
export const WALKS=[[5,[[HX,-114.6],[HX,-208.4]]],[3.4,[[-465.8,HZ],[-378.8,HZ]]],[3,[[-452,-124],[-398,-124],[-398,-202],[-452,-202],[-452,-124]]],
  [2.3,[[-452,-202],[-398,-120+0-4]]],[2.3,[[-398,-202],[-452,-124]]],[3,[[-489,-206],[-361,-206]]],[3,[[-489,-206],[-489,-214.6]]],[3,[[-361,-206],[-361,-214.6]]],
  [2.6,[[-398,-126.9],[-388.6,-126.9]]],[2.2,[[-452,-125],[-470,-126],[-488,-129],[-500,-137],[-505,-150],[-506,-175],[-503,-196],[-496,-205],[-488,-206]]],
  [2.2,[[-361,-206],[-352,-203],[-346,-194],[-344,-178],[-344,-160],[-345,-145],[-347,-136]]],[2.2,[[-489,-206],[-512,-208],[-515,-222],[-512,-236],[-489,-237.5],[-460,-238],[-425,-238.5],[-390,-238],[-361,-237.5],[-338,-236],[-335,-222],[-338,-208],[-361,-206]]],
  [2,[[-425,-232],[-425,-238.5]]],[2,[[-489,-229],[-489,-237.5]]],[2,[[-361,-229],[-361,-237.5]]]];
export const HUB_R=[4.2,9.2];
export const hubRing=ring(HX,HZ,HUB_R[1]);
// how far a spot is from the nearest path's edge, and from the nearest building's wall
const seg=(x,z,a,b)=>{const dx=b[0]-a[0],dz=b[1]-a[1],t=Math.max(0,Math.min(1,((x-a[0])*dx+(z-a[1])*dz)/(dx*dx+dz*dz||1)));return Math.hypot(x-a[0]-dx*t,z-a[1]-dz*t);};
export function walkGap(x,z){let d=Math.hypot(x-HX,z-HZ)-HUB_R[1];for(const [w,P] of WALKS)for(let i=1;i<P.length;i++)d=Math.min(d,seg(x,z,P[i-1],P[i])-w/2);return d;}
export function hallGap(x,z){let d=1e9;for(const it of universityItems())if(it.hall)for(const [cx,cz,hw,hd] of it.obb){const s=Math.sin(it.yaw),c=Math.cos(it.yaw),dx=x-it.x,dz=z-it.z,a=dx*c-dz*s-cx,b=dx*s+dz*c-cz;d=Math.min(d,Math.hypot(Math.max(0,Math.abs(a)-hw),Math.max(0,Math.abs(b)-hd)));}return d;}
export const OBB={founders:[[0,0,26.1,10.1],[-21,11,5.1,1.2],[21,11,5.1,1.2],[-3.1,12.2,1.6,2.2],[3.1,12.2,1.6,2.2],[0,11,2,1.4]],
  library:[[0,0,20.1,11.1],...[-19.45,-13.8,-8.6,8.6,13.8,19.45].map(x=>[x,11.8,.4,.7]),[-2.45,12.8,1.05,2.1],[2.45,12.8,1.05,2.1],[0,11.6,1.5,.8]],
  science:[[0,0,22.1,9.1],[17,6.4,4.4,4.4]],hall:[[0,0,20.1,7.1]]};
// where the bay for each car is; three by the walk are for wheelchairs
export const uniStalls=()=>[0,1].flatMap(row=>Array.from({length:UN.lot.n},(_,i)=>({x:UN.lot.a+(i+.5)*UN.lot.stall,z:row?UN.lot.z1-2.6:UN.lot.z0+2.6,yaw:row?PI:0,row,access:row===0&&i<3})));
export const uniCars=()=>uniStalls().filter(s=>!s.access);
// the campus's own lamps, each on the lawn beside a path (the avenue and the car park keep the street's)
export const UNI_LAMPS=[...[-133,-148.6,-173.4,-191].flatMap((z,i)=>[[HX-3.5,z,PI],[HX+3.5,z,0]]),...[-140,-182].flatMap(z=>[[-454.4,z,PI/2],[-395.6,z,PI/2]]),...[-470,-446,-404,-380].map(x=>[x,-208.3,0]),[-508.6,-170,PI/2],[-341.4,-170,PI/2],[-446.5,-163.6,0],[-403.5,-163.6,0]];
let ITEMS=null;
export function universityItems(){if(ITEMS)return ITEMS;const o=[],put=(id,x,z,yaw=0,obb,more)=>o.push({id,x,y:0,z,yaw,...(obb?{obb}:{}),area:'university',...more}),h=(id,k,obb)=>put(id,HALLS[k].x,HALLS[k].z,HALLS[k].yaw,obb,{hall:k});
  h('uni_founders','founders',OBB.founders);h('uni_library','library',OBB.library);h('uni_science','science',OBB.science);h('uni_hall','hallA',OBB.hall);h('uni_hall','hallB',OBB.hall);
  put('uni_gate',HX,-116.6,0,[[-4.2,0,.7,.7],[4.2,0,.7,.7],[-7.3,0,.5,.5],[7.3,0,.5,.5],[-10,.9,2.5,.6],[10,.9,2.5,.6],[-12.4,2.2,1,.8],[12.4,2.2,1,.8]]);
  put('uni_sphere',HX,HZ,0,[[0,0,3.4,2.2],[0,0,2.2,3.4]]);
  for(const [x,z,y] of [[-448.6,-128.6,PI/4],[-394.4,-198.6,-E],[-486,-209.4,0],[-364,-209.4,0]])put('uni_board',x,z,y,[[0,0,1.1,.2]]);
  // benches round the middle looking in, along the main walk, and by the doors
  for(let k=0;k<8;k++){const a=(k+.5)*PI/4,x=HX+Math.cos(a)*8.3,z=HZ+Math.sin(a)*8.3;if(Math.abs(Math.sin(2*a))<.1)continue;put('pz_bench',x,z,Math.atan2(HX-x,HZ-z),[[0,0,.9,.4]]);}
  for(const z of [-140,-185])for(const s of [-1,1])put('pz_bench',HX+s*3.3,z,-s*E,[[0,0,1,.4]]);
  for(const [x,z,y] of [[-462.4,-166.6,E],[-462.4,-155.4,E],[-381.6,-167,-E],[-381.6,-155,-E]])put('pz_bench',x,z,y,[[0,0,1,.4]]);
  for(const [x,z] of [[HX+3.6,-119.6],[-462.2,-152],[-381.9,-151.6],[-493.4,-209],[-356.6,-209]])put('pz_bin',x,z,0,[[0,0,.6,.35]]);
  for(const [x,z,y] of [[-463.6,-146.6,E],[-463.6,-143,E],[-497,-211.4,0],[-353,-211.4,0],[-380.6,-176.4,-E]])put('pz_bikes',x,z,y,[[0,0,1.7,.5]]);
  for(const [x,z,yaw] of UNI_LAMPS)put('uni_lamp',x,z,yaw,[[0,0,.26,.26]]);
  {const T=TOWN,y=UNI_KERB,t=(id,x,z,yaw,obb,k={})=>put(id,x,z,yaw,obb,{y,...k});
    t('ct_a',T.a.x,T.front,PI,[[0,-T.a.d/2,T.a.w/2,T.a.d/2]]);t('ct_b',T.b.x,T.front,PI,[[0,-T.b.d/2,T.b.w/2,T.b.d/2]]);
    for(const [x,z] of [[-430,-87.6],[-420,-87.6],[-430,-80.4],[-420,-80.4]])t('pz_planter',x,z,0,[[0,0,1.1,1.1]]);
    for(const [x,z,q] of [[-430.1,-84,E],[-419.9,-84,-E]])t('pz_bench',x,z,q,[[0,0,.95,.4]]);
    for(const [x,z] of [[-440.6,-95.1],[-412.6,-95.1],[-388.2,-95.1]])t('bc_table',x,z,.4,[[0,0,.9,.9]]);   // out on the pavement by the coffee shop, the pizza and the noodles
    for(const x of [-460,-436.4,-413.6,-396.4,-384])t('rs_planter',x,-97.3,(x*7)%6,[[0,0,.6,.6]]);
    for(const x of [-448,-405])t('rs_bin',x,-97.7,.1,[[0,0,.6,.35]]);t('rs_hydrant',-429.6,-98,0,[[0,0,.2,.2]]);t('pz_bikes',-454,-97.4,0,[[0,0,1.75,.45]]);t('pz_bikes',-391,-97.4,0,[[0,0,1.75,.45]]);
    for(const [x,z] of [[-431.4,-91],[-418.6,-91],[-431.4,-77.6],[-418.6,-77.6]])t('uni_lamp',x,z,0,[[0,0,.26,.26]]);
    for(const [x,z,q] of [[-452,-92.35,PI],[-409,-92.35,PI],[-425,-77.4,0]])t('rs_litter',x,z,q);}
  return ITEMS=o;}
export const universityLights=()=>{const o=[],y=.05,p=(x,z,r=6,k=9)=>o.push({x,y,z,r,k});for(const s of [-1,1]){p(HX+s*2.8,-205.6);p(-464.6,HZ+s*2.4);p(-379.4,HZ+s*2.7);p(-489+s*2.5,-213.4,5);p(-361+s*2.5,-213.4,5);}p(HX,-116.6,8,10);p(HX,HZ,7,7);for(const [x,z] of UNI_LAMPS)p(x,z,6.5,9);for(const [x,z] of [[-431.4,-91],[-418.6,-91],[-431.4,-77.6],[-418.6,-77.6]])p(x,z,6.5,9);for(const x of [-456,-449,-443,-436,-414,-406,-396.6,-388])p(x,-93.6,4.6,8);return o;};
// closed to walking except this; then what stands in it (the models' own rectangles are closed by fronts.js)
export const HEDGE_Z=-116.9;
export function universityNav(nav){const [x0,z0,x1,z1]=UN.box;nav.block(x0+3,z0+16,x1-3,z1-3,1);
}   // the hedge on the avenue is plants: he goes through it
