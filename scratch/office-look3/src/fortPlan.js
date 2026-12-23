// Fort Empire (owner's map: worldPlan.js), numbers only: tests, the map and the walking grid read it. North is -z. He comes in from the west.
// Liberty Avenue runs east from the gate. North of it: the motor pool and its vehicle park, the armoury, the field camp; then the flight line with
// two helipads and the hangar; then the airstrip. South of it: headquarters, the parade ground, three barracks, the mess hall; then the obstacle
// course and the rifle range along the south fence. Models: tools/city/fort.py. fort.js draws the ground; fortPlay.js is what he does here.
import {hash} from './trees.js';
const PI=Math.PI,H=PI/2;
export const FT={box:[1160,-1392,1512,-1112],ave:{z:-1236,hw:5,x0:1150,x1:1474},depot:{x:1318,hw:4,z0:-1334,z1:-1231},range:{x:1344,hw:3,z0:-1241,z1:-1156},gate:{x:1180,z:-1236},
  hq:{x:1216,z:-1206,hw:15,hd:8},parade:[1246,-1222,1332,-1172],stand:{x:1289,z:-1167.2},barracks:[[1382,-1209],[1382,-1187],[1382,-1165]],mess:{x:1432,z:-1208,hw:15,hd:9},
  pool:{x:1216,z:-1270,hw:22,hd:8},park:[1246,-1304,1308,-1246],armoury:{x:1348,z:-1262,hw:10,hd:7},camp:[1372,-1282,1452,-1248],
  pads:[[1352,-1319],[1394,-1319]],apron:[1330,-1334,1484,-1304],hangar:{x:1454,z:-1288.6,hw:19,hd:14},strip:{x0:1178,x1:1500,z:-1366,hw:12},links:[1352,1454],tower:{x:1310.5,z:-1346}};
export const KERB_Y=.15,WALL_Y=0;
// raised pavements: [x0,z0,x1,z1]
export const PADS={hq:[1196,-1230.6,1240,-1198],paradeN:[1244,-1230.6,1334,-1224.4],blocks:[1360.4,-1230.6,1404,-1152.6],mess:[1412,-1230.6,1452,-1217.2],pool:[1192,-1244.2,1240,-1241.4],arm:[1334,-1254.8,1362,-1241.4]};
const inR=(b,x,z)=>x>b[0]&&x<b[2]&&z>b[1]&&z<b[3];
// ---- the obstacle course: ten stations along one lane from west to east, then he turns and sprints home. z = the lane; at = where each stands
export const COURSE={z:-1133,start:1182,end:1322,back:-1126.4,hw:2.2,at:[
  {id:'hurdles',model:'ft_hurdles',x:1193,len:9,do:'jump',n:3,gap:3},{id:'tires',model:'ft_tires',x:1207,len:8,do:'step'},{id:'wall',model:'ft_wall',x:1220,len:1.2,do:'climb',top:2.4},
  {id:'beam',model:'ft_beam',x:1234,len:9,do:'balance',top:.62},{id:'wire',model:'ft_wire',x:1251,len:12,do:'crawl'},{id:'bars',model:'ft_bars',x:1269,len:7.2,do:'swing',top:2.5},
  {id:'net',model:'ft_net',x:1285,len:4.4,do:'climb',top:3.6},{id:'pit',model:'ft_pit',x:1299,len:4.6,do:'leap'},{id:'rope',model:'ft_rope',x:1312,len:2.4,do:'rope',top:4.6}]};
// ---- the range: he lies or stands on the line and shoots east. Lanes run along x, their targets at 25, 50 and 100 m, the berm behind
export const RANGE={line:1356,z0:-1147,step:4.6,n:6,dist:[25,50,100],berm:[1462,1484],mine:2,h:6};
export const laneZ=i=>RANGE.z0+i*RANGE.step;
export const bermY=(x,z)=>{const [a,b]=RANGE.berm,u=(x-a)/(b-a);if(u<=0||u>=1||z<-1154||z>-1117)return 0;const e=Math.min(1,(z+1154)/6,(-1117-z)/6),t=u<.35?u/.35:u>.65?(1-u)/.35:1;return RANGE.h*t*t*(3-2*t)*Math.max(0,e);};
export function fortY(x,z){for(const k in PADS)if(inR(PADS[k],x,z))return KERB_Y;return bermY(x,z);}
// ---- what stands here (fronts.js items)
export function fortItems(){const o=[],put=(id,x,z,yaw=0,obb,y=0,m={})=>o.push({id,x,y,z,yaw,...(obb?{obb}:{}),...m,area:'fort'});
  const G=FT.gate;put('ft_gate',G.x,G.z,-H,[[-8.6,0,.8,3.4],[0,0,1.1,4.2],[8.6,0,.8,3.4]]);put('ft_sign',1166,-1222,-H,[[0,0,3.9,.7]]);
  for(const [x,z,y] of [[1160,-1241,.1],[1152,-1232.4,-.08],[1144,-1240,.05]])put('ft_barrier',x,z,y+H,[[0,0,1.6,.4]]);
  put('ft_hq',FT.hq.x,FT.hq.z,PI,[[0,0,FT.hq.hw+.2,FT.hq.hd+.2]],KERB_Y);
  FT.barracks.forEach(([x,z],i)=>put('ft_barracks',x,z,PI,[[0,0,17.2,6.7]],KERB_Y,{no:i}));
  put('ft_mess',FT.mess.x,FT.mess.z,PI,[[0,0,15.2,9.2]]);put('ft_pool',FT.pool.x,FT.pool.z,0,[[0,-7.6,22.2,.6],[-21.4,0,.6,8],[21.4,0,.6,8]]);put('ft_armoury',FT.armoury.x,FT.armoury.z,0,[[0,0,10.2,7.2]]);
  put('ft_hangar',FT.hangar.x,FT.hangar.z,PI,[[-18.4,0,.8,14],[18.4,0,.8,14],[0,-13.4,19,.7]]);
  for(const [x,z,y] of [[1172,-1380,.8],[1500,-1382,-.8],[1500,-1122,-2.3],[1172,-1122,2.3]])put('ft_watch',x,z,y,[[0,0,2.1,2.1]]);
  put('ft_flags',1289,-1227.6,PI,[[-4,0,.4,.4],[0,0,.4,.4],[4,0,.4,.4]],KERB_Y);put('ft_stand',FT.stand.x,FT.stand.z,PI,[[0,0,7,2.4]]);put('windsock',1326,-1347,0,[[0,0,.5,.5]]);
  // the vehicle park: rows nose out to the lanes; a gap where he walks through
  const V=[['ft_truck',[0,0,1.5,4.1]],['ft_jeep',[0,0,1.25,2.6]],['ft_apc',[0,0,1.65,3.9]]];
  for(let i=0;i<8;i++){const x=1251+i*5.4;put('ft_truck',x,-1298,0,[V[0][1]],0);if(i<7)put('ft_apc',x+1.6,-1282,PI,[V[2][1]]);if(i!==4)put('ft_jeep',x+1,-1267,0,[V[1][1]]);}
  put('ft_truck',1207,-1267,0,[V[0][1]],0,{bay:1});put('ft_jeep',1216,-1267.6,0,[V[1][1]],0,{bay:2});
  // the flight line
  put('ft_heli',...FT.pads[0],PI-.0,[[0,0,1.6,4],[0,-7.4,.6,4]]);put('ft_heli',1454,-1291,PI,[[0,0,1.6,4],[0,-7.4,.6,4]]);put('fueltruck',1424,-1309,H,[[0,0,1.5,4.2]]);
  // the field camp: tents in two ranks, a water trailer's place, wire baskets of earth round it
  for(let i=0;i<4;i++)for(const [z,y] of [[-1273,0],[-1257,PI]])put('ft_tent',1383+i*12,z,y,[[0,0,3.2,4.6]]);
  for(let i=0;i<7;i++)put('ft_hesco',1375.5+i*8.2,-1281,0,[[0,0,3.3,.6]]);for(const z of [-1275,-1266])put('ft_hesco',1430.6,z,H,[[0,0,3.3,.6]]);
  // the course and the range
  for(const s of COURSE.at)put(s.model,s.x,COURSE.z,H,s.id==='pit'||s.id==='beam'||s.id==='tires'||s.id==='wire'?null:[[0,0,2.1,s.len/2]]);put('ft_arch',COURSE.start-2.6,(COURSE.z+COURSE.back)/2,H,[[-6.4,0,.4,.4],[6.4,0,.4,.4]]);
  put('ft_line',RANGE.line-2.2,laneZ(2.5),-H,[[-14.4,-1.9,.3,.3],[14.4,-1.9,.3,.3],[-14.4,1.9,.3,.3],[14.4,1.9,.3,.3]]);
  for(let i=0;i<RANGE.n;i++)RANGE.dist.forEach((d,k)=>put('ft_target',RANGE.line+d,laneZ(i)+(k-1)*1.1,-H,null,0,{mv:`tg${i}-${k}`}));
  put('ft_rifle',1356,laneZ(RANGE.mine),0,null,-9,{mv:'rifle',hidden:true});
  // lamps on masts, benches and bins, planters by headquarters
  for(const [x,z] of [[1244,-1307],[1310.4,-1307],[1338,-1300],[1479,-1300],[1240,-1168],[1338,-1168]])put('apronmast',x,z,0,[[0,0,.6,.6]]);
  for(const [x,z] of [[1206,-1220],[1226,-1220],[1372,-1222.6],[1392,-1222.6],[1420,-1222],[1444,-1222]])put('pz_bench',x,z,PI,[[0,0,1,.45]],KERB_Y);for(const x of [1364,1400,1416])put('pz_bin',x,-1222.8,0,[[0,0,.7,.35]],KERB_Y);for(const [x,z] of [[1209,-1216.2],[1223,-1216.2]])put('pz_planter',x,z,0,[[0,0,.8,.8]],KERB_Y);
  return o;}
// chain-link: right round, open at the gate; the range's own
export const FENCES=[[1168,-1388,1506,-1388],[1506,-1388,1506,-1116],[1506,-1116,1168,-1116],[1168,-1116,1168,-1225.6],[1168,-1246.4,1168,-1388],[1348,-1118,1348,-1128],[1348,-1138,1348,-1151.6]];
export const stalls=()=>{const o=[];for(let i=0;i<9;i++)o.push({x:1201+i*3,z:-1186.6,yaw:0});for(let i=0;i<8;i++)o.push({x:1420+i*3,z:-1192.4,yaw:0});return o;};
export const fortLights=()=>{const o=[],y=.05;for(const [x,z] of [[1244,-1307],[1310.4,-1307],[1338,-1300],[1479,-1300],[1240,-1168],[1338,-1168]])o.push({x,y,z,r:26,k:7});for(let x=1200;x<1470;x+=34)o.push({x,y,z:-1236,r:13,k:6});
  o.push({x:1180,y,z:-1236,r:11,k:11},{x:1216,y:.18,z:-1216,r:8,k:10},{x:1432,y:.18,z:-1219,r:8,k:9},{x:1348,y:.18,z:-1252,r:7,k:9});for(const [x,z] of FT.barracks)o.push({x,y:.18,z:z-8,r:7,k:8});for(const x of [1203,1216,1229])o.push({x,y,z:-1266,r:8,k:8});return o;};
// open ground, then the fence round it (fronts.js blocks its own items)
export function fortNav(nav){nav.block(1140,-1243,1172,-1229,1);nav.block(1169,-1387,1505,-1117,1);for(const [x0,z0,x1,z1] of FENCES)nav.block(Math.min(x0,x1)-.3,Math.min(z0,z1)-.3,Math.max(x0,x1)+.3,Math.max(z0,z1)+.3,0);nav.block(1460,-1154,1486,-1117,0);}
export const fortLamp=i=>hash(i,3,91)>.5;
