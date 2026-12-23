// Empire Beach (owner's map: worldPlan.js; his vision: "gta 6 miami look and vibe… a beach and boardwalk with the ocean along one side"), numbers only.
// North is -z, the ocean is south. From the north: condo towers, a row of deco hotels, Ocean Drive with its parked cars, a palm park, the boardwalk,
// seventy metres of sand, the water. The pier runs out from the boardwalk with the Ferris wheel at its end. Models: tools/city/deco.py (hotels),
// tools/city/beach.py (everything else). beachfront.js draws the ground, ocean.js the water, beachPlay.js is what he does here.
import {hash} from './trees.js';
import {SEA,shoreZ,seaU,bedAt} from './oceanSim.js';
const PI=Math.PI,H=PI/2,cl=(v,a,b)=>Math.max(a,Math.min(b,v)),sm=(a,b,x)=>{const t=cl((x-a)/(b-a),0,1);return t*t*(3-2*t);};
export const KERB_Y=.15,DECK_Y=.5,PIER_Y=2.6;
export const EB={box:[140,1470,520,1960],x0:146,x1:514,drive:{z:1538,hw:6},road:{x:236,hw:4.5,z0:1462,z1:1533},north:[1524,1531.4],south:[1544.6,1551],park:[1551,1570],
  walk:{z0:1570,z1:1580},gaps:[176,236,296,352,404,478],gapHW:3,pier:{x:440,hw:7,z0:1580,z1:1694,ramp:30},head:[416,1692,474,1738],
  wheel:{x:450,z:1725,r:13.2,hub:15.4,n:16},line:1522,
  bar:{x:204,z:1594},hut:{x:352,z:1595},courts:[[262,1607],[284,1607]],castle:[312,-13],swimX:[300,424],surfX:[150,292]};
// ---- how high the ground is. The sand: the wash's slope up to a flat top, soft hollows, low dunes by the boardwalk
function noise(x,z,k=0){const i=Math.floor(x),j=Math.floor(z),u=x-i,v=z-j,a=u*u*(3-2*u),b=v*v*(3-2*v);return (hash(i,j,k)*(1-a)+hash(i+1,j,k)*a)*(1-b)+(hash(i,j+1,k)*(1-a)+hash(i+1,j+1,k)*a)*b;}
export function sandH(x,z){const u=seaU(x,z);if(u>-1)return bedAt(u);const d=-u,flat=sm(13,24,d),e=sm(1581,1586,z);
  const soft=.10*noise(x*.13,z*.17,3)+.07*noise(x*.41,z*.38,5)+.025*noise(x*1.3,z*1.2,7),dune=Math.max(0,noise(x*.085,z*.12,11)-.52)*1.2*sm(1584,1589,z)*(1-sm(1592,1600,z))*(1-gapNear(x));
  return Math.min(SEA+.078*d,.17)*(1-flat)+(.12+(soft+dune)*e)*flat;}
const gapNear=x=>{let m=0;for(const g of EB.gaps)m=Math.max(m,1-sm(4,9,Math.abs(x-g)));for(const g of [EB.bar.x,EB.hut.x])m=Math.max(m,1-sm(8,14,Math.abs(x-g)));return Math.max(m,1-sm(8,13,Math.abs(x-EB.pier.x)));};
export const onPier=(x,z,m=0)=>{const p=EB.pier,h=EB.head;return (Math.abs(x-p.x)<p.hw+m&&z>p.z0-m&&z<p.z1+m)||(x>h[0]-m&&x<h[2]+m&&z>h[1]-m&&z<h[3]+m);};
export const pierY=z=>DECK_Y+(PIER_Y-DECK_Y)*sm(0,1,(z-EB.pier.z0)/EB.pier.ramp);
export function beachY(x,z){if(z<EB.north[0])return KERB_Y*(Math.abs(x-EB.road.x)>EB.road.hw?1:0);if(z<EB.north[1])return Math.abs(x-EB.road.x)>EB.road.hw?KERB_Y:0;if(z<EB.south[0])return 0;
  if(z<EB.walk.z0)return KERB_Y;if(onPier(x,z))return pierY(z);if(z<EB.walk.z1)return DECK_Y;const s=sandH(x,z);if(z<1582.4){const g=EB.gaps.some(q=>Math.abs(x-q)<EB.gapHW);if(g)return DECK_Y+(s-DECK_Y)*(z-EB.walk.z1)/2.4;}return s;}
// ---- the hotels: [id, x, half width, half depth]. Fronts stand on the line, porches come forward to the pavement
export const HOTELS=[['bd_lagoon',157.6,9,9],['bd_marquise',180.6,11,10],['bd_coral',206,10.4,9],['bd_scoops',252.6,7,6.5],['bd_seaglass',274,9.4,9.5],['bd_moonray',299.4,12,10],['bd_flamingo',331,14,11],['bd_albatross',359.6,9.4,9],
  ['bd_royale',384.4,12,10],['bd_tangerine',408.8,9,9],['bd_meridian',433.4,12,10],['bd_sunset',459,10.4,9],['bd_pelican',482,9.4,9],['bd_starfish',504,9,9]];
// ---- what stands here (fronts.js items)
export const DRIVE_LAMPS=(()=>{const o=[];for(let x=151,i=0;x<512;x+=11,i++){const z=i%2?1545.2:1530.9;if(Math.abs(x-EB.road.x)<7.5&&z<1540)continue;o.push([x,z]);}return o;})();
export const PARASOLS=(()=>{const o=[];for(let i=0;i<11;i++)for(let j=0;j<3;j++){const x=318+i*8.4+(hash(i,j,41)-.5)*2,z=shoreZ(x)-22-j*7.4+(hash(i,j,42)-.5)*1.6;if(hash(i,j,43)<.12||Math.abs(x-EB.hut.x)<7&&z<1606||x>428||Math.abs(x-398)<5.5&&j<2)continue;o.push([x,z,hash(i,j,44)]);}return o;})();
export const LOUNGE=PARASOLS.flatMap(([x,z,r],i)=>[[x-1.15,z+.2,i,0],[x+1.15,z+.2,i,1]]);
export const GUARDS=[[172,0],[298,1],[398,2],[492,0]].map(([x,k])=>({x,z:shoreZ(x)-26,k}));
export const SKIS=[0,1,2].map(i=>({x:366+i*4.6,z:shoreZ(366+i*4.6)+14,yaw:0}));
export const BUOYS=[[330,70],[372,112],[322,150],[270,120],[214,152],[190,100],[246,78]].map(([x,u])=>({x,z:shoreZ(x)+u}));
export function beachItems(){const o=[],put=(id,x,z,yaw=0,obb,y=0,m={})=>o.push({id,x,y,z,yaw,...(obb?{obb}:{}),...m,area:'beach'}),h=hash,sy=(x,z)=>sandH(x,z);
  for(const [id,x,w,d] of HOTELS)put(id,x,EB.line-d,0,[[0,0,w+.1,d+.1]],KERB_Y);
  // the towers behind, and more of the front going away on both sides: seen, never reached
  const T=['bd_tower_a','bd_tower_b','bd_tower_c'];[[168,1462],[206,1452],[272,1458],[316,1448],[362,1460],[408,1450],[452,1462],[498,1454],[116,1478],[552,1482]].forEach(([x,z],i)=>put(T[i%3],x,z,(h(i,1,2)-.5)*.5,null,0,{far:1}));
  [[118,1512,'bd_moonray'],[88,1506,'bd_albatross'],[54,1510,'bd_royale'],[546,1512,'bd_marquise'],[574,1510,'bd_seaglass'],[606,1512,'bd_meridian'],[30,1470,'bd_tower_b'],[-30,1490,'bd_tower_c'],[-110,1500,'bd_tower_a'],[640,1470,'bd_tower_a'],[702,1476,'bd_tower_b'],[780,1450,'bd_tower_c']].forEach(([x,z,id])=>put(id,x,z,0,null,0,{far:1}));
  // Ocean Drive: benches, bins, meters; the park's showers; bicycles
  for(const x of [168,194,264,287,316,346,372,396,421,446,470,493])put('pz_bench',x,1546,0,[[0,0,1,.45]],KERB_Y);for(const x of [164,190,260,312,342,392,442,489])put('pz_bin',x,1545.9,0,[[0,0,.35,.35]],KERB_Y);for(const x of [218,322,424])put('pz_bikes',x,1548.6,0,[[0,0,1.6,.8]],KERB_Y);
  for(const [x,z] of DRIVE_LAMPS)put('bc_lamp',x,z,PI/2,[[0,0,.25,.25]],KERB_Y);
  // the boardwalk: rails to the sand with gaps at the steps, lamps, benches looking at the water, showers
  for(let x=EB.x0+1.5;x<EB.x1-1;x+=3){if(EB.gaps.some(g=>Math.abs(x-g)<EB.gapHW+1.4)||Math.abs(x-EB.pier.x)<EB.pier.hw+1.4)continue;put('bc_rail',x,1579.9,0,null,DECK_Y);}
  for(const g of EB.gaps){put('bc_steps',g,1580,0,null,0);put('bc_shower',g+5.4,1582.6,0,[[0,0,.6,.6]],sy(g+5.4,1582.6));}
  for(let x=158,i=0;x<512;x+=17,i++){if(Math.abs(x-EB.pier.x)<9)continue;put('bc_lamp',x,1571,0,[[0,0,.25,.25]],DECK_Y);if(i%2)put('bc_bench',x+7,1571.4,0,[[0,0,1,.45]],DECK_Y);}
  // the pier: twelve-metre bays, its rails, the arch, the head and what is on it
  const p=EB.pier,hd=EB.head;put('bc_arch',p.x,1581.4,PI,[[-6.7,0,.5,.5],[6.7,0,.5,.5]],DECK_Y);put('bc_pierramp',p.x,p.z0+p.ramp/2,0,null,DECK_Y);for(let z=p.z0+p.ramp+6;z<p.z1;z+=12)put('bc_pier',p.x,z,0,null,PIER_Y);
  for(let x=hd[0]+7.25,i=0;i<4;i++,x+=14.5)for(let j=0;j<2;j++)put('bc_pierhead',x,hd[1]+11.5+j*23,0,null,PIER_Y);
  for(let z=p.z0+p.ramp+1.5;z<p.z1-1;z+=3)for(const s of [-1,1])put('bc_prail',p.x+s*(p.hw-.12),z,s*H,null,PIER_Y);
  for(let x=hd[0]+1.5;x<hd[2];x+=3){put('bc_prail',x,hd[3]-.15,0,null,PIER_Y);if(Math.abs(x-p.x)>p.hw+1)put('bc_prail',x,hd[1]+.15,PI,null,PIER_Y);}for(let z=hd[1]+1.5;z<hd[3];z+=3)for(const s of [-1,1])put('bc_prail',s<0?hd[0]+.15:hd[2]-.15,z,s*H,null,PIER_Y);
  for(let z=1612;z<1690;z+=19){for(const s of [-1,1])put('bc_lamp',p.x+s*6.2,z,0,[[0,0,.25,.25]],PIER_Y);put('bc_bench',p.x-5.9,z+8,H,[[0,0,1,.45]],PIER_Y);put('bc_scope',p.x+6.2,z+8,H,[[0,0,.3,.3]],PIER_Y);}
  put('bc_wheelbase',EB.wheel.x,EB.wheel.z,0,[[-6.4,0,1.2,3],[6.4,0,1.2,3],[0,2.2,3.4,1.2]],PIER_Y);put('bc_wheel',EB.wheel.x,EB.wheel.z,0,null,PIER_Y+EB.wheel.hub,{mv:'wheel'});for(let i=0;i<EB.wheel.n;i++)put('bc_gondola',EB.wheel.x,EB.wheel.z,0,null,PIER_Y+EB.wheel.hub,{mv:'g'+i});
  put('bc_booth_a',422,1702,H,[[0,0,3,2]],PIER_Y);put('bc_booth_b',422,1712,H,[[0,0,3,2]],PIER_Y);put('bc_booth_c',422,1723,H,[[0,0,3,2]],PIER_Y);put('bc_ticket',461,1715,PI*1.0+PI,[[0,0,1.2,1.2]],PIER_Y);for(const [x,z] of [[430,1733],[437,1733],[469,1700],[469,1707]])put('bc_bench',x,z,z>1720?PI:-H,[[0,0,1,.45]],PIER_Y);
  for(const [x,z] of [[418.4,1694.4],[418.4,1735.4],[471.6,1694.4],[471.6,1735.4],[434,1720]])put('bc_lamp',x,z,0,[[0,0,.25,.25]],PIER_Y);
  // the sand
  put('bc_bar',EB.bar.x,EB.bar.z,0,[[0,-.4,4.2,3]],.16);for(const [x,z] of [[195,1601],[200,1605],[208,1605],[213,1601]])put('bc_table',x,z,h(x,z,4)*3,[[0,0,.8,.8]],sy(x,z));
  put('bc_hut',EB.hut.x,EB.hut.z-3,0,[[0,-.3,4.4,2.7]],.16);put('bc_boards',EB.hut.x-7.4,EB.hut.z,.25,[[0,0,1.9,.6]],sy(EB.hut.x-7.4,EB.hut.z));
  for(const [i,[x,z]] of EB.courts.entries())put('bc_volley',x,z,H,[[-4.75,0,.2,.2],[4.75,0,.2,.2]],sy(x,z),{no:i});
  for(const g of GUARDS)put('bc_guard_'+'abc'[g.k],g.x,g.z,0,[[0,-.6,1.9,2.3]],sy(g.x,g.z));
  for(const [x,z,r] of PARASOLS)put(['bc_parasol_a','bc_parasol_b','bc_parasol_c'][Math.floor(r*3)],x,z,r*6,[[0,0,.2,.2]],sy(x,z));for(const [x,z,i,s] of LOUNGE)put('beach_lounger',x,z,(h(i,s,5)-.5)*.2,[[0,0,.4,1]],sy(x,z));
  for(let i=0;i<26;i++){const x=150+h(i,1,51)*360,d=15+h(i,2,52)*30,z=shoreZ(x)-d;if(LOUNGE.some(q=>Math.hypot(q[0]-x,q[1]-z)<3)||onPier(x,z,3)||GUARDS.some(g=>Math.hypot(g.x-x,g.z-z)<6)||EB.courts.some(c=>Math.hypot(c[0]-x,c[1]-z)<13)||z<1600)continue;put(i%3?'bc_towel_'+'ab'[i%2]:'bc_cooler',x,z,h(i,3,53)*6,null,sy(x,z)+.01);}
  for(let i=0;i<46;i++){const x=150+h(i,1,61)*362;const z=1584.6+h(i,2,62)*8;if(gapNear(x)>.05)continue;put('dune_grass',x,z,h(i,3,63)*6,null,sy(x,z)-.03);}for(let i=0;i<9;i++){const x=156+i*40+h(i,1,71)*14;if(onPier(x,shoreZ(x)-6,2))continue;put('beach_wrack',x,shoreZ(x)-6.5,h(i,2,72)*.5-.25,null,sy(x,shoreZ(x)-6.5));}
  // what moves: jet skis, the boards, the ball, the castle as it grows, the buoys
  SKIS.forEach((s,i)=>put('bc_ski_'+'abc'[i],s.x,s.z,s.yaw,null,SEA,{mv:'ski'+i}));BUOYS.forEach((b,i)=>put('bc_buoy',b.x,b.z,0,null,SEA,{mv:'buoy'+i}));
  put('bc_board',EB.hut.x,EB.hut.z,0,null,-9,{mv:'board',hidden:true});put('bc_ball',262,1607,0,null,-9,{mv:'ball',hidden:true});for(let i=1;i<6;i++)put('bc_castle'+i,castleAt()[0],castleAt()[1],0,null,-9,{mv:'castle'+i,hidden:true});for(const k of ['drink','floss','dog'])put('bc_'+k,EB.bar.x,EB.bar.z,0,null,-9,{mv:k,hidden:true});for(let i=0;i<5;i++)put('bc_ring',422,1702,0,null,-9,{mv:'ring'+i,hidden:true});for(const k of ['bucket','spade'])put('bc_'+k,castleAt()[0]+(k==='bucket'?1.2:1.35),castleAt()[1]-.7,.4,null,sy(castleAt()[0]+1.2,castleAt()[1]-.7),{mv:k});
  return o;}
export const castleAt=()=>[EB.castle[0],shoreZ(EB.castle[0])+EB.castle[1]];
export const beachStalls=()=>{const o=[];for(let i=0;i<48;i++){const x=152+i*7.4;if(Math.abs(x-EB.road.x)<14||h2(i)<.18)continue;o.push({x,z:1534.1,yaw:H});}for(let i=0;i<48;i++){const x=155+i*7.4;if(h2(i+90)<.2)continue;o.push({x,z:1541.9,yaw:-H});}return o;};
const h2=i=>hash(i,7,97);
export const beachLights=()=>{const o=[];for(const [,x] of HOTELS)o.push({x,y:.3,z:1527,r:10,k:9});for(const [x,z] of DRIVE_LAMPS)o.push({x,y:.05,z:z<1540?1534:1542,r:11,k:8},{x,y:.3,z:z<1540?1528.6:1548,r:7,k:6});for(let x=158;x<512;x+=17)if(Math.abs(x-EB.pier.x)>9)o.push({x,y:DECK_Y+.12,z:1573,r:9,k:7});for(let z=1612;z<1690;z+=19)o.push({x:EB.pier.x,y:PIER_Y+.12,z,r:10,k:9});o.push(...[[427,1702],[427,1712],[427,1723],[450,1732],[461,1718],[418.4,1696],[471,1696],[418.4,1734],[471,1734],[440,1700],[434,1720]].map(([x,z])=>({x,y:PIER_Y+.12,z,r:9,k:10})),{x:EB.bar.x,y:.42,z:EB.bar.z+2,r:10,k:14},{x:EB.hut.x,y:.42,z:EB.hut.z,r:7,k:8});return o;};
// open ground, then what closes it (fronts.js blocks its own items). Waist deep is as far as he walks; after that he swims
export function beachNav(nav){const b=(...a)=>nav.block(...a);b(EB.x0,1524,EB.x1,1580,1);b(EB.x0,1580,EB.x1,1690,1);b(EB.road.x-4,1472,EB.road.x+4,1524,1);
  for(let x=EB.x0-6;x<EB.x1+6;x+=2)b(x,Math.ceil((shoreZ(x+1)+12.5)/2)*2,x+2,1800,0);
  for(let x=EB.x0;x<EB.x1;x+=2)if(!EB.gaps.some(g=>Math.abs(x+1-g)<EB.gapHW-.5)&&Math.abs(x+1-EB.pier.x)>EB.pier.hw-1)b(x,1580,x+2,1582,0);
  const p=EB.pier,h=EB.head;b(p.x-10,1582,p.x+10,p.z1,0);b(p.x-6,1578,p.x+6,h[1]+4,1);b(h[0]+2,h[1]+2,h[2]-2,h[3]-2,1);b(EB.x0-20,1524,EB.x0,1690,0);b(EB.x1,1524,EB.x1+20,1690,0);}
// swimming (swim.js): past the bar the bottom is out of reach
export const beachSwim=now=>({id:'ocean',area:'beach',name:'The ocean',get water(){return now();},floor:SEA-4,box:[EB.x0,1640,EB.x1,1900],wet:(x,z,m=0)=>{const u=seaU(x,z);return u>12.2+m&&u<170-m&&!onPier(x,z,.8+m)&&x>EB.x0+2+m&&x<EB.x1-2-m;}});
