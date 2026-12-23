// Gotham (owner, 2026-12-17: "add gotham and put wayne manor kinda on the outskirts. That's where all the batman stuff will take place"),
// numbers only. A dark city of stone and rain on the far side of Empire Bay: -x is the water, -z is north and the hills with the manor.
// Four avenues, five cross streets, every block cut by two alleys that meet in its middle; the elevated line runs over Grand Avenue. The quay
// is the west edge, the asylum stands on its rock out in the bay with a causeway to it, the dead fairground is on the pier at the south end.
// Models: tools/city/gotham.py. gotham.js draws the ground, gothamPlay.js is what happens here. The names are ours.
import {hash} from './trees.js';
const PI=Math.PI,H=PI/2;
export const KERB_Y=.15,QUAY_Y=.15,WATER_Y=-2.2,PIER_Y=.6;
export const GT={box:[1620,372,2168,872],quay:1790,ave:[{x:1856,hw:5,name:'DOCK ST'},{x:1932,hw:5.5,name:'FERRY AVE'},{x:2008,hw:8,name:'GRAND AVE'},{x:2084,hw:5.5,name:'VESPER AVE'},{x:2156,hw:5,name:'HILL AVE'}],
  st:[{z:396,hw:5,name:'NORTH ST'},{z:472,hw:5,name:'ABBEY ST'},{z:548,hw:6,name:'JUSTICE ST'},{z:624,hw:5,name:'LANTERN ST'},{z:700,hw:5,name:'TALLOW ST'},{z:776,hw:5,name:'PIER ST'}],
  walk:4.2,alley:4.6,el:{x:2008,y:6.6,z0:384,z1:790,station:586},
  isle:{x:1690,z:480,rx:46,rz:40,y:2.2},cause:{z:480,hw:3.4,x0:1730,x1:1792},
  pier:{x0:1884,x1:2060,z0:786,z1:862}};
// ---- the blocks: column i between avenues i and i+1, row j between streets j and j+1; each has four lots round its crossing alleys
export const block=(i,j)=>{const a=GT.ave[i],b=GT.ave[i+1],c=GT.st[j],d=GT.st[j+1];return {i,j,kerb:[a.x+a.hw,c.z+c.hw,b.x-b.hw,d.z-d.hw],in:[a.x+a.hw+GT.walk,c.z+c.hw+GT.walk,b.x-b.hw-GT.walk,d.z-d.hw-GT.walk]};};
export const BLOCKS=(()=>{const o=[];for(let i=0;i<4;i++)for(let j=0;j<5;j++)o.push(block(i,j));return o;})();
// what takes a whole block, a north or south half: [model, half width, half depth, faces]
export const LANDMARKS={'2,1':{id:'gt_cathedral',name:'Cathedral of St. Alban',whole:1,yaw:-H,w:29,d:20},'1,1':{id:'gt_cityhall',name:'Gotham City Hall',half:'s',yaw:0,w:27,d:12.4},'3,1':{id:'gt_police',name:'Gotham City Police Department',half:'s',yaw:0,w:23.5,d:12.4},
  '2,0':{id:'gt_wayne',name:'Wayne Tower',half:'s',yaw:0,w:25,d:12.4},'1,2':{id:'gt_orpheum',name:'The Orpheum',half:'n',yaw:PI,w:27,d:12.4},'2,2':{id:'gt_clock',name:'The Meridian Clock',half:'n',yaw:PI,w:25,d:12.4},'1,3':{id:'gt_cage',name:'The Gilded Cage',half:'s',yaw:0,w:27,d:12.4},'3,3':{id:'gt_glass',name:'Vane Conservatory',half:'n',yaw:PI,w:23.5,d:12.4}};
export const TYPES=['gt_a','gt_b','gt_c','gt_d','gt_e','gt_f','gt_g','gt_h'];   // 24 x 24 on the ground
// the lots left for ordinary buildings: they face the avenue on their side, or the street
export const LOTS=(()=>{const o=[];let k=0;for(const b of BLOCKS){const [x0,z0,x1,z1]=b.in,L=LANDMARKS[b.i+','+b.j],mx=(x0+x1)/2,mz=(z0+z1)/2,a=GT.alley/2;if(b.i===0&&b.j>=3)continue;   // the chemical works
    for(const [sx,sz] of [[0,0],[1,0],[0,1],[1,1]]){if(L&&(L.whole||(L.half==='s')===!!sz))continue;const w=(mx-a-x0),d=(mz-a-z0),x=sx?mx+a+w/2:x0+w/2,z=sz?mz+a+d/2:z0+d/2,ave=hash(b.i*7+sx,b.j*5+sz,3)<.6;
      const prev=o.filter(q=>Math.hypot(q.x-x,q.z-z)<62).map(q=>q.id);let t=Math.floor(hash(k,1,9)*8),n=0;while(prev.includes(TYPES[t])&&n++<8)t=(t+3)%8;
      o.push({id:TYPES[t],x,z,w,d,yaw:ave?(sx?H:-H):(sz?0:PI),k:k++,b});}}return o;})();
export const landmarkAt=k=>{const L=LANDMARKS[k],[i,j]=k.split(',').map(Number),b=block(i,j).in,mz=(b[1]+b[3])/2,x=(b[0]+b[2])/2;return {...L,x,z:L.whole?mz:L.half==='s'?mz+GT.alley/2+(b[3]-mz-GT.alley/2)/2:b[1]+(mz-GT.alley/2-b[1])/2};};
// ---- the works on the water, the ice house, the sheds
export const WORKS=[{id:'gt_chem',name:'Halloran Chemical',x:1894,z:662,yaw:-H,w:29,d:25},{id:'gt_vats',x:1894,z:738,yaw:-H,w:29,d:25},{id:'gt_icehouse',name:'Northgate Ice House',x:1828,z:656,yaw:H,w:24,d:12},{id:'gt_shed',x:1828,z:434,yaw:H,w:24,d:12},{id:'gt_shed',x:1828,z:528,yaw:H,w:24,d:12},{id:'gt_shed',x:1828,z:586,yaw:H,w:24,d:12},{id:'gt_shed',x:1828,z:732,yaw:H,w:24,d:12}];
export const FAIR=[{id:'gt_fun_gate',x:1972,z:790,yaw:PI,obb:[[-5.6,0,1.4,1.2],[5.6,0,1.4,1.2]]},{id:'gt_fun_house',x:1912,z:824,yaw:H,obb:[[0,0,11,8]]},{id:'gt_fun_coaster',x:2022,z:832,yaw:0,obb:[[0,0,26,11]]},{id:'gt_carousel',x:1956,z:826,yaw:0,obb:[[0,0,6.4,6.4]]},{id:'gt_fun_wheel',x:1938,z:852,yaw:0,obb:[[0,0,8,2]]},{id:'gt_fun_tent',x:1982,z:846,yaw:0,obb:[[0,0,7,7]]},{id:'gt_fun_stall',x:1990,z:806,yaw:-H*1.05,obb:[[0,0,2.2,1.6]]},{id:'gt_fun_stall',x:1990,z:816,yaw:-H*.96,obb:[[0,0,2.2,1.6]]}];
export const lampSpots=()=>{const o=[];for(const b of BLOCKS){const [x0,z0,x1,z1]=b.kerb;for(let k=0;k<3;k++){const u=9+k*(x1-x0-18)/2,v=9+k*(z1-z0-18)/2;o.push([x0+u,z0+.8,PI],[x0+u,z1-.8,0],[x0+.8,z0+v,-H],[x1-.8,z0+v,H]);}}for(let z=GT.st[0].z;z<780;z+=22)o.push([1796,z,-H]);for(let x=GT.pier.x0+8;x<GT.pier.x1;x+=22)o.push([x,859,0]);return o;};
export const elPosts=()=>{const o=[];for(let z=GT.el.z0+6;z<GT.el.z1;z+=12)o.push(z);return o;};
const turned=(it,lx,lz)=>[it.x+lx*Math.cos(it.yaw)+lz*Math.sin(it.yaw),it.z-lx*Math.sin(it.yaw)+lz*Math.cos(it.yaw)];
export function gothamItems(){const o=[],put=(id,x,z,yaw=0,obb,y=KERB_Y,m={})=>o.push({id,x,y,z,yaw,...(obb?{obb}:{}),...m,area:'gothcity'}),h=hash;
  for(const L of LOTS)put(L.id,L.x,L.z,L.yaw,[[0,0,Math.abs(Math.cos(L.yaw))>.5?L.w/2:L.d/2,Math.abs(Math.cos(L.yaw))>.5?L.d/2:L.w/2]]);
  for(const k of Object.keys(LANDMARKS)){const L=landmarkAt(k);put(L.id,L.x,L.z,L.yaw,[[0,0,L.w,L.d]]);}
  for(const W of WORKS)put(W.id,W.x,W.z,W.yaw,[[0,0,W.w,W.d]]);for(const f of FAIR)put(f.id,f.x,f.z,f.yaw,f.obb,PIER_Y);
  // the asylum on its rock, the causeway and its gate
  const I=GT.isle;put('gt_isle',I.x,I.z,0,null,WATER_Y);put('gt_asylum',I.x-8,I.z-2,H,[[0,0,27,13]],I.y);put('gt_asygate',I.x+30,I.z,H,[[-4.6,0,1.3,1.1],[4.6,0,1.3,1.1]],I.y);for(let x=GT.cause.x0+6;x<GT.cause.x1;x+=12)put('gt_cause',x,GT.cause.z,0,null,WATER_Y);
  // the line over Grand Avenue
  for(const z of elPosts())put('gt_el',GT.el.x,z,0,[[-6.9,0,.35,.35],[6.9,0,.35,.35]],0);put('gt_elstation',GT.el.x,GT.el.station,0,[[-10.9,9.5,1.1,4.5],[10.9,9.5,1.1,4.5]],0);for(let c=0;c<3;c++)put('gt_train',GT.el.x-1.9,GT.el.station,0,null,GT.el.y,{mv:'el'+c});
  for(const [x,z,y] of lampSpots())put('gt_lamp',x,z,y,[[0,0,.25,.25]],z>786?PIER_Y:KERB_Y);
  // the pavements: hydrants, news boxes, telephone kiosks, bins, mailboxes, steam stacks at the kerb
  for(const [n,b] of BLOCKS.entries()){const [x0,z0,x1,z1]=b.kerb;put('gt_hydrant',x0+3.4,z0+.9,0,[[0,0,.3,.3]]);if(n%2)put('gt_newsbox',x1-4.5,z1-1,0,[[0,0,.8,.4]]);if(n%3===1)put('gt_phone',x0+1.1,z1-5,-H,[[0,0,.6,.6]]);put('gt_bin',x1-1,z0+4.6,H,[[0,0,.4,.4]]);if(n%4===2)put('gt_stack',x0+20+h(n,1,5)*14,z0-1.6,0,[[0,0,.5,.5]],0);
    // the alleys: dumpsters, crates, pipes, a lamp over a back door, wet paper, a chain-link gate here and there
    const [a,c,d,e]=b.in,mx=(a+d)/2,mz=(c+e)/2,L=LANDMARKS[b.i+','+b.j];if(b.i===0&&b.j>=3||L&&L.whole)continue;const N=!L||L.half==='s',S=!L||L.half==='n';
    put('gt_dumpster',a+9+h(n,1,6)*6,mz-1.5,0,[[0,0,1.1,.65]]);put('gt_dumpster',d-10-h(n,2,6)*6,mz+1.5,PI,[[0,0,1.1,.65]]);if(N)put('gt_crates',mx+1.4,c+10+h(n,3,6)*5,H,[[0,0,.8,.7]]);if(S)put('gt_crates',mx-1.4,e-9-h(n,4,6)*5,H,[[0,0,.8,.7]]);put('gt_bags',a+16+h(n,5,6)*5,mz+1.55,h(n,6,6)*.5-.25,[[0,0,.6,.42]]);put('gt_alleylamp',d-15,mz-GT.alley/2+.02,0,null);put('gt_alleylamp',a+15,mz+GT.alley/2-.02,PI,null);}
  // the quay: cranes, bollards, crates and barrels, a tug and a freighter lying alongside
  for(const z of [452,556,690])put('gt_crane',1800,z,-H,[[0,0,3.2,3.2]]);for(let z=400;z<780;z+=11)if(Math.abs(z-480)>6)put('gt_bollard',1791.2,z,0,[[0,0,.3,.3]]);for(const [x,z] of [[1806,416],[1808,506],[1805,540],[1808,614],[1806,706],[1809,756]]){put('gt_crates',x,z,h(x,z,7),[[0,0,.8,.7]]);put('gt_drums',x+1,z+3.4,h(z,x,7),[[0,0,.8,.8]]);}
  put('gt_freighter',1777,612,0,null,WATER_Y);put('gt_tug',1782,424,0,null,WATER_Y,{mv:'tug'});
  // City Hall's statue, benches, the police cars outside headquarters
  put('gt_statue',1970,543.2,0,[[0,0,1.6,1.6]],0);for(const x of [1950,1958,1982,1990])put('gt_bench',x,540.4,0,[[0,0,1,.4]]);
  // the city going on: seen over the roofs and across the water, never reached
  let q=0;for(let z=330;z<=800;z+=34)for(const x of [2190,2232,2280]){if(z<360&&x>2170)continue;put(TYPES[Math.floor(h(q,1,8)*8)],x+h(q,2,8)*10,z+h(q,3,8)*8,Math.floor(h(q,4,8)*4)*H,null,0,{far:1});q++;}
  for(const z of [346,306])for(let x=1812;x<2150;x+=34){if(Math.abs(x-2020)<16)continue;put(TYPES[Math.floor(h(q,1,8)*8)],x+h(q,2,8)*8,z+h(q,3,8)*6,Math.floor(h(q,4,8)*4)*H,null,0,{far:1});q++;}for(let x=2112;x<2300;x+=36){put(TYPES[Math.floor(h(q,1,8)*8)],x,812+h(q,3,8)*30,0,null,0,{far:1});q++;}
  return o;}
// ---- the ground's height, where he can walk, where the light falls
export function gothamY(x,z){const I=GT.isle;if(x<GT.quay){if(Math.abs(z-GT.cause.z)<GT.cause.hw){if(x>GT.cause.x0+12)return QUAY_Y+(I.y-QUAY_Y)*Math.max(0,Math.min(1,(GT.cause.x1-x)/40));return I.y;}return Math.hypot((x-I.x)/I.rx,(z-I.z)/I.rz)<.93?I.y:WATER_Y;}
  if(z>GT.pier.z0&&x>GT.pier.x0&&x<GT.pier.x1)return PIER_Y*Math.min(1,(z-GT.pier.z0)/6);if(x<GT.ave[0].x-GT.ave[0].hw)return QUAY_Y;
  for(const a of GT.ave)if(Math.abs(x-a.x)<a.hw)return 0;for(const s of GT.st)if(Math.abs(z-s.z)<s.hw)return 0;return KERB_Y;}
export function gothamNav(nav){const b=(...a)=>nav.block(...a),B=GT.box;b(GT.quay+2,392,2162,782,1);b(GT.pier.x0+2,780,GT.pier.x1-2,GT.pier.z1-2,1);b(GT.cause.x0-14,GT.cause.z-3,GT.quay+4,GT.cause.z+3,1);
  const I=GT.isle;for(let x=I.x-44;x<I.x+44;x+=2)for(let z=I.z-40;z<I.z+40;z+=2)if(Math.hypot((x+1-I.x)/I.rx,(z+1-I.z)/I.rz)<.84)b(x,z,x+2,z+2,1);}
export const gothamLights=()=>{const o=[];for(const [x,z] of lampSpots())o.push({x,y:.05,z,r:9,k:7});return o;};
// ---- who holds what: our own rogues (names, looks and stories are ours), where each keeps house, and what it takes to end their night
export const ROGUES=[
  {id:'jack',name:'Tom Tatters',job:'wants the whole city to laugh until it falls over',at:'the dead fairground',x:1956,z:812,crew:'the Tatterdemalions'},
  {id:'riddle',name:'The Examiner',job:'locks people in rooms and grades their answers',at:'the Meridian Clock',x:2046,z:553,crew:'the Proctors'},
  {id:'fear',name:'Doctor Harrow Pell',job:'bottled what frightens you',at:'Blackmere Asylum',x:1708,z:480,crew:'the Orderlies'},
  {id:'boss',name:'Augustin Gilt',job:'owns the docks, the judges and the band',at:'the Gilded Cage',x:1970,z:695,crew:'Gilt\'s men'},
  {id:'green',name:'Sister Hemlock',job:'means to give the city back to the weeds',at:'the Vane Conservatory',x:2120,z:627,crew:'the Gardeners'},
  {id:'brute',name:'Tonnage',job:'was a stevedore until the crane fell on him and lost',at:'the sheds on the quay',x:1812,z:570,crew:'dockers gone bad'},
  {id:'cold',name:'Rime',job:'keeps everything he ever loved at forty below',at:'the Northgate Ice House',x:1812,z:656,crew:'the Icemen'}];
