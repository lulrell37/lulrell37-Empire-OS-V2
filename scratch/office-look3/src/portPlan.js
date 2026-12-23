// The Industrial District and the port (owner's map: worldPlan.js), numbers only: tests, the map and the walking grid read it. North is -z.
// From the north: scrapyard, staff car park and water tower, cooling towers; Empire Works, Warehouse 7, Harbor Power along Dock Street; the
// rail yard with the Dockworkers' Hall at its end; the terminal gate; two bands of container stacks under yard cranes; the quay with two
// ship-to-shore cranes and the Empire Meridian alongside. Foundry Lane runs from Dock Street over the railway to the gate.
// Models: tools/city/port.py, works.py. port.js draws the ground; portMoves.js is what moves.
import {hash} from './trees.js';
import {WATER_Y,QUAY} from './bayPlan.js';
const PI=Math.PI,H=PI/2;
export const PT={box:[888,108,1152,404],dock:{z:232,hw:5.5,x0:888,x1:1146},lane:{x:982,hw:5.5},gate:{x:982,z:292},factory:{x:944,z:200},ware:{x:1020,z:180},plant:{x:1104,z:205},hall:{x:1120,z:262},
  tracks:[250,257,264,271],main:257,railX:[904,1091],railDrop:-.27,crane:[1010.2,1037.4],craneZ:386,ship:{x:1010,z:411.9},bands:[317.7,348.7],term:[906,300,1147,399.4]};
export const KERB_Y=.15;
// raised pavements: [x0,z0,x1,z1]
export const PADS={factory:[909,220.3,976,226.3],plant:[1054,216.2,1146,226.3],southW:[889,237.8,976,241.6],southE:[988,237.8,1097,241.6],hall:[1097,237.8,1146,271],lane:[973.2,120,976.4,220.3]};
const inR=(b,x,z)=>x>b[0]&&x<b[2]&&z>b[1]&&z<b[3];
// the lane's hump over the rails
export const humpY=z=>{const t=z<249?(z-244)/4:z>272?(277-z)/4:1;const k=Math.max(0,Math.min(1,t));return .2*k*k*(3-2*k);};
export function portY(x,z){if(Math.abs(x-PT.lane.x)<PT.lane.hw&&z>244&&z<277)return humpY(z);for(const k in PADS)if(inR(PADS[k],x,z))return KERB_Y;return 0;}
// ---- the stacks: 40-foot slots in blocks. slot = [x, z], six rows deep under each yard crane
export const SLOT=12.95,ROW=2.9;
export const BLOCKS=[{x0:912.6,n:4,b:0,k:1},{x0:912.6,n:4,b:1,k:2},{x0:1010.6,n:6,b:0,k:3},{x0:1010.6,n:6,b:1,k:4}];
export const rowZ=(b,r)=>PT.bands[b]-9.4+r*ROW;
const TINT=['#1c3f78','#1c3f78','#8c2a20','#2c6a49','#c06a1c','#6a7079','#b59d35','#2a7d90','#7a2e4b','#d8d5cb'];
const LINES=['con40','con40','con40_b','con40_c'];
export const tintOf=(a,b,c)=>TINT[Math.floor(hash(a,b,c)*TINT.length)];
// the slots the working cranes use stay clear of the drawn stacks (portMoves.js puts its own boxes there): [block, slot, row]
export const FREE=[[4,2,2],[4,2,3],[4,2,4],[4,2,5]];
export function stackTop(k,i,r){if(FREE.some(f=>f[0]===k&&f[1]===i&&f[2]===r))return 1;const t=hash(i*3+k*17,Math.floor(r/2)+k*5,71);return t<.12?0:t<.3?1:t<.58?2:t<.84?3:4;}
export function stacks(){const o=[];for(const B of BLOCKS)for(let i=0;i<B.n;i++)for(let r=0;r<6;r++){const n=stackTop(B.k,i,r);for(let t=0;t<n;t++){const s=hash(i*7+t,r*5+B.k,73),x=B.x0+i*SLOT,z=rowZ(B.b,r);
      if(s<.16&&t===0&&i%3===1){for(const d of [-3.07,3.07])o.push({id:'con20',x:x+d,y:t*2.592,z,yaw:0,tint:tintOf(i+d,r,B.k*9+t)});}
      else o.push({id:LINES[Math.floor(hash(i+t*11,r,B.k*3)*4)],x,y:t*2.592,z,yaw:s>.6?PI:0,tint:tintOf(i*5+t,r*3,B.k)});}}
  // cold boxes at the east end, plugged in; empties stacked high with the reach stacker in front
  for(let i=0;i<2;i++)for(let r=0;r<7;r++)for(let t=0;t<(hash(i,r,75)<.3?1:2);t++)o.push({id:'con40_r',x:1108.6+i*SLOT*1.12,y:t*2.592,z:334.6+r*3.25,yaw:PI});
  for(let i=0;i<3;i++)for(let r=0;r<3;r++)for(let t=0;t<5-(i===2?r:0)-(hash(i,r,76)<.4?1:0);t++)o.push({id:LINES[Math.floor(hash(i,r*3+t,77)*4)],x:1106+i*SLOT,y:t*2.592,z:306.6+r*2.55,yaw:0,tint:tintOf(i,r,t+40)});
  return o;}
// on the ship: six bays, seven across, up to four high on the hatches. The two ends of the working crane's run are left open
export const SHIP_Y=WATER_Y,DECK=WATER_Y+7+1.52,shipBay=k=>PT.ship.x-40.6+k*13.6,shipRow=r=>PT.ship.z+(r-3)*2.5;
export function deckLoad(ship=PT.ship,k0=0,free=true){const o=[];for(let k=0;k<6;k++)for(let r=0;r<7;r++){const x=ship.x-40.6+k*13.6,z=ship.z+(r-3)*2.5,e=Math.abs(r-3);let n=k===0?1:k===5?3:3-(hash(k,r,81+k0)<.3?1:0)+(e<2&&hash(k,r,82+k0)<.4?1:0);if(free&&(k===3||k===5)&&r<3)n=1;
    for(let t=0;t<n;t++)o.push({id:LINES[Math.floor(hash(k+t*5,r,83+k0)*4)],x,y:DECK+t*2.592,z,yaw:0,tint:tintOf(k*3+t,r,84+k0)});}return o;}
// ---- what stands here (fronts.js items)
export const stalls=()=>{const o=[];for(let i=0;i<12;i++)for(const [z,yaw] of [[121.5,PI],[133.5,0],[138.7,PI],[150.5,0]])o.push({x:1003+i*2.75,z,yaw});for(let i=0;i<16;i++)o.push({x:1100+i*2.75,z:276.8,yaw:0});return o;};
export function portItems(){const o=[],put=(id,x,z,yaw=0,obb,y=0,m={})=>o.push({id,x,y,z,yaw,...(obb?{obb}:{}),...m,area:'port'});
  const {factory:F,ware:W,plant:P,hall:Hl,gate:G}=PT;
  put('factory',F.x,F.z,0,[[0,0,29.2,20.2],[-31.1,-3,2.2,11.2],[20,-25.5,3.4,3.4]],.1);
  put('warehouse',W.x,W.z,0,[[0,0,29.2,21.2]]);
  put('powerplant',P.x,P.z,0,[[0,0,21.6,11.4],[0,-20,17.4,9],[-11.5,-34.5,3.2,3.2],[11.5,-34.5,3.2,3.2],[22.6,-6,1.8,15]],.1);
  put('cooltower',1088,138,0,[[0,0,18.4,18.4]]);put('cooltower',1127.6,138,0,[[0,0,18.4,18.4]]);
  put('substation',1065.6,196,0);put('watertower',1052,133,.3,[[0,0,5.8,5.8]]);
  put('dockhall',Hl.x,Hl.z,PI,[[0,0,14.2,8.2]],KERB_Y);
  put('portgate',G.x,G.z,PI,[[-10.5,0,.9,5.6],[-3.5,0,.9,5.6],[3.5,0,.9,5.6],[10.5,0,.9,5.6]]);
  // the scrapyard
  put('scrap_a',908,126,.4,[[0,0,5.6,5.6]]);put('scrap_a',921,124,2.1,[[0,0,5.6,5.6]]);put('scrap_b',908,140,1.2,[[0,0,3.7,3.7]]);put('scrap_a',909,154,4,[[0,0,5.6,5.6]]);put('scrap_b',922,157,.2,[[0,0,3.7,3.7]]);
  put('grapple',931,140,H*1.55,[[0,0,2,3]]);for(const [x,z,y] of [[944,121,0],[953,121,0],[962,121,0],[944,159,PI],[953,159,PI]])put('bales',x,z,y,[[0,0,3.6,2.4]]);
  // lorries at the warehouse, two with their tractors, one waiting outside the gate
  [[0,1],[1,0],[2,1],[4,0],[5,0]].forEach(([d,t],i)=>{const x=W.x-24.5+6.2*d,z=214;put('chassis',x,z,0,[[0,-5,1.4,7.6]]);put(i%2?'con40_b':'con40_c',x,z-5.2,H,null,1.32,{tint:tintOf(d,3,9)});if(t)put('ptractor',x,z,0,[[0,2,1.4,3.6]]);});
  for(const [x,z,y,box] of [[1141,338,PI,1],[1141,356,PI,0],[958,370,H,1],[941,370,H,0]]){put('chassis',x,z,y,[[0,-5,1.4,7.6]]);if(box){const s=Math.sin(y),c=Math.cos(y);put('con40',x-5.2*s,z-5.2*c,y+H,null,1.32,{tint:tintOf(x,z,5)});}}
  put('ptractor',951,308,PI,[[0,2,1.4,3.6]]);
  // rolling stock standing in the yard
  const T=PT.tracks,car=(id,x,t)=>put(id,x,T[t],0,[[0,0,8.3,1.6]],PT.railDrop);
  [['hopper',1000],['hopper',1016.5],['hopper',1033],['hopper',1049.5]].forEach(([i,x])=>car(i,x+2,0));[['tankcar',1002],['tankcar',1018.4],['boxcar',1035]].forEach(([i,x])=>car(i,x,2));[['boxcar',1001],['boxcar',1017.6],['tankcar',1034],['boxcar',1050.6],['boxcar',1067.2]].forEach(([i,x])=>car(i,x,3));
  [['boxcar',945],['hopper',928.4]].forEach(([i,x])=>car(i,x,0));[['boxcar',950],['boxcar',933.4]].forEach(([i,x])=>car(i,x,2));put('loco',938,T[3],0,[[0,0,9.2,1.6]],PT.railDrop);
  for(const z of T)put('bufferstop',PT.railX[1],z,0,[[.6,0,1.2,1.5]],PT.railDrop+.0);
  // the terminal: yard cranes, the quay's cranes, fenders and bollards, the ship, floodlight masts
  put('rtg',1010.6+2*SLOT,PT.bands[1],0,[[-2.6,-11.7,3.2,.8],[2.6,-11.7,3.2,.8],[-2.6,11.7,3.2,.8],[2.6,11.7,3.2,.8]],0,{rtg:0});put('rtg',912.6+1.5*SLOT,PT.bands[0],0,[[0,-11.7,6,.8],[0,11.7,6,.8]]);put('rtg',1010.6+4.5*SLOT,PT.bands[0],0,[[0,-11.7,6,.8],[0,11.7,6,.8]]);
  for(const x of PT.crane)put('sts',x,PT.craneZ,0,[[-8.5,-11,1.6,1.2],[8.5,-11,1.6,1.2],[-8.5,11,1.6,1.2],[8.5,11,1.6,1.2]]);
  put('cship',PT.ship.x,PT.ship.z,0,null,SHIP_Y);for(let x=914;x<1146;x+=14.5)put('fender',x,QUAY.z+.35,0,null,0);for(let x=907;x<1149;x+=14.5)put('bollard',x,QUAY.z-1.1,0,[[0,0,.4,.4]]);
  for(const [x,z] of [[968,304],[996,304],[968,366],[987.5,366],[1096,366],[1096,300.8],[911,366],[1139,372]])put('apronmast',x,z,0,[[0,0,.6,.6]]);
  put('stacker',1096,322,H,[[0,0,2,4.4]]);
  for(const c of [...stacks(),...deckLoad()])put(c.id,c.x,c.z,c.yaw,null,c.y,c.tint?{tint:c.tint}:{});
  // out on the bay, waiting for a berth
  const far={x:1330,z:690};o.push({id:'cship',x:far.x,y:SHIP_Y,z:far.z,yaw:0,area:'port'});for(const c of deckLoad(far,7,false))put(c.id,c.x,c.z,c.yaw,null,c.y,{tint:c.tint});
  // along Dock Street: benches, bins, planters before the hall and the power plant
  for(const [x,z,y] of [[1112,247.5,0],[1127,247.5,0],[1092,221,0],[1116,221,0]])put('pz_bench',x,z,y,[[0,0,1,.45]],KERB_Y);for(const x of [1109,1131])put('pz_bin',x,247.6,0,[[0,0,.7,.35]],KERB_Y);for(const [x,z] of [[1103,249.5],[1137,249.5],[1098,221],[1110,221]])put('pz_planter',x,z,0,[[0,0,.8,.8]],KERB_Y);put('pz_bikes',1141,244.5,H,[[0,0,1.85,.5]],KERB_Y);
  put('food_truck',1062,243.9,PI,[[0,0,3.4,1.3]]);
  // the level crossing's signals, one for each way
  for(const [i,x,z,y] of [[0,975.6,241.4,PI],[1,988.4,280,0]]){const s=y?-1:1;put('xsignal',x,z,y,[[0,.1,.5,.5]],i?0:KERB_Y);put('xarm',x,z-s*.3,y,null,(i?0:KERB_Y)+1.1,{mv:'arm'+i,roll:-1.45});for(const k of [0,1])put('xlamp',x+s*(k?.38:-.38),z+s*.262,y,null,(i?0:KERB_Y)+2.42,{mv:'lamp'+i+k,hidden:true});}
  // what portMoves.js drives: the trolleys, spreaders, boxes, tractors, the train
  for(let i=0;i<2;i++){put('sts_trolley',PT.crane[i],386,0,null,0,{mv:'tro'+i});put('spreader',PT.crane[i],386,0,null,24,{mv:'spr'+i});}
  put('sts_trolley',1036.5,358,0,null,0,{mv:'tro2',s:.93});put('spreader',1036.5,358,0,null,13,{mv:'spr2'});
  for(let i=0;i<2;i++){put('ptractor',1000,381,0,null,0,{mv:'trk'+i});put('chassis',1000,381,0,null,0,{mv:'cha'+i});for(let k=0;k<2;k++)put(['con40','con40_b','con40_c','con40'][i*2+k],1000,381,0,null,0,{mv:'box'+i+k,tint:['#c06a1c','#1c3f78','#8c2a20','#2c6a49'][i*2+k]});}
  ['loco','boxcar','hopper','tankcar','boxcar','boxcar'].forEach((id,k)=>put(id,700,PT.main,0,null,PT.railDrop,{mv:'car'+k,hidden:true}));
  return o;}
// chain-link: the scrapyard, the substation, the terminal
export const FENCES=[[892,112,972,112],[892,112,892,167],[892,167,972,167],[972,112,972,134],[972,146,972,167],[1055.4,187.4,1055.4,207.6],[1055.4,187.4,1076,187.4],[1076,187.4,1076,207.6],[1055.4,207.6,1063,207.6],[1068.4,207.6,1076,207.6],
  [905,293,968.6,293],[995.4,293,1148.4,293],[905,293,905,399],[1148.4,293,1148.4,399]];
export const portLights=()=>{const o=[],y=.05;for(const x of [1026,1032.2,1038.4,1044.6])o.push({x:x-24.5,y,z:206,r:7,k:8});for(const x of [975,982,989])o.push({x,y,z:292,r:8,k:11});for(const [x,z] of [[968,304],[996,304],[968,366],[987.5,366],[1096,366],[1096,302],[911,366],[1139,372]])o.push({x,y,z,r:22,k:13});
  o.push({x:944,y:.13,z:223,r:8,k:9},{x:1104,y:.18,z:220,r:9,k:10},{x:1125.6,y:.18,z:251,r:7,k:10},{x:1116.8,y:.18,z:251,r:7,k:9},{x:1037.4,y,z:203,r:8,k:10});for(const x of [930,960,1000,1018,1056,1080])o.push({x,y,z:392,r:15,k:10});return o;};
// closed to walking except this; then what stands in it (fronts.js blocks its own items)
export function portNav(nav){nav.block(893,113,1147,398.6,1);const b=(x0,z0,x1,z1)=>nav.block(x0,z0,x1,z1,0);
  for(const [x0,z0,x1,z1] of FENCES)b(Math.min(x0,x1)-.25,Math.min(z0,z1)-.25,Math.max(x0,x1)+.25,Math.max(z0,z1)+.25);
  for(const B of BLOCKS){const z=rowZ(B.b,0);b(B.x0-6.3,z-1.4,B.x0+(B.n-1)*SLOT+6.3,z+5*ROW+1.4);}b(1102,333,1130,355.8);b(1099.7,305,1138.3,313.2);b(1056,191.5,1075,200.5);b(1057,187.6,1074.6,203);}
