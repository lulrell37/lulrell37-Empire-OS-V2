// The ground of Fort Empire (fortPlan.js has the numbers, sitekit.js the tools; buildings, vehicles and the course are fronts.js items):
// Liberty Avenue and its lanes, the parade ground, the flight line and the airstrip with their markings, the range and its berm, the fence, the green.
import * as THREE from 'three';
import {Site,round,rect,close,smooth,strip} from './sitekit.js';
import {surface} from './pbr.js';import {hash as h} from './trees.js';import {col} from './util.js';
import {FT,PADS,KERB_Y,COURSE,RANGE,FENCES,bermY,laneZ,stalls} from './fortPlan.js';
const PI=Math.PI,TAU=PI*2,ring=(x,z,r,n=56)=>close(Array.from({length:n},(_,i)=>[x+r*Math.cos(i/n*TAU),z+r*Math.sin(i/n*TAU)]));
const TAN='#a08d6c',SAND='#c8b48c';
export function buildFort(scene){const S=new Site(scene,'fort',KERB_Y),{white,yel,red}=S.C,A=FT.ave,D=FT.depot,R=FT.range,K=FT.strip,[a0,a1,a2,a3]=FT.apron,[p0,p1,p2,p3]=FT.parade,joint=col('#8a877e'),rubber=col('#26272a');
  // ---- roads. The avenue ends in a turning circle; every mouth is rounded off
  const mouth=(x,hw,z,s,r=5)=>{for(const e of [-1,1]){const o=[],c=[x+e*(hw+r),z+s*r];for(let i=0;i<=8;i++){const a=i/8*PI/2;o.push([c[0]-e*r*Math.cos(a),c[1]-s*r*Math.sin(a)]);}S.road(close([[x+e*(hw-1),z-s],[x+e*(hw-1),z+s*r],...o,[x+e*(hw+r),z-s]]));}};
  S.road(rect(A.x0,A.z-A.hw,A.x1,A.z+A.hw),ring(A.x1,A.z,10.5),rect(D.x-D.hw,D.z0,D.x+D.hw,D.z1),rect(R.x-R.hw,R.z0,R.x+R.hw,R.z1));
  mouth(D.x,D.hw,A.z-A.hw,-1);mouth(R.x,R.hw,A.z+A.hw,1);
  // the vehicle park and the motor pool's yard are one sheet of old concrete; headquarters' and the mess hall's parking
  S.flat('conc',rect(FT.park[0],FT.park[1],D.x-D.hw,A.z-A.hw-5.2),.014,5,'#b4b1a6');S.flat('conc',rect(1190,-1278,FT.park[0],-1244.2),.013,5,'#aeab9f');S.road(rect(1240.6,-1246,FT.park[0]+5,A.z-A.hw+1));
  S.road(rect(1199,-1190,1229,-1183.6),rect(1240.6,-1232,1244,-1183.6),rect(1228,-1188,1244,-1183.6),rect(1418,-1196.4,1446,-1189),rect(1406,-1232,1410.4,-1189),rect(1409,-1194,1420,-1189));
  mouth(1242.3,1.7,A.z+A.hw,1,2);mouth(1408.2,2.2,A.z+A.hw,1,2);
  // ---- the parade ground: poured in bays, a white line all the way round, a dressing line of footprints for every platoon
  S.flat('conc',rect(p0,p1,p2,p3),.02,6,'#d6d2c6');for(let x=p0+8;x<p2-1;x+=8)S.pr(x-.03,p1,x+.03,p3,joint,.024);for(let z=p1+8;z<p3-1;z+=8)S.pr(p0,z-.03,p2,z+.03,joint,.024);
  for(const [x0,z0,x1,z1] of [[p0+1,p1+1,p2-1,p1+1.2],[p0+1,p3-1.2,p2-1,p3-1],[p0+1,p1+1,p0+1.2,p3-1],[p2-1.2,p1+1,p2-1,p3-1]])S.pr(x0,z0,x1,z1,white,.03);
  for(let q=0;q<3;q++)for(let r=0;r<3;r++)for(let c=0;c<8;c++){const x=1263+q*21+c*1.5,z=-1200+r*1.9;for(const e of [-.13,.13])S.poly(close(Array.from({length:9},(_,i)=>{const a=i/9*TAU;return [x+e+Math.cos(a)*.055,z+Math.sin(a)*.15];})),yel,.03);}
  S.text('FORT EMPIRE',1289,-1180,34,4.6,{c:'rgba(214,214,206,.85)'});
  // ---- pavements
  const pad=(k,r,o)=>S.pad(...PADS[k],r,o);pad('hq',.8);pad('paradeN',.6);pad('blocks',.8);pad('mess',.6);pad('pool',.3);pad('arm',.5);
  for(const [x0,x1] of [[1199.4,1210.6],[1221.4,1232.6]]){S.pad(x0,-1229.4,x1,-1223,.5,{top:'soil',y:.4});for(let x=x0+.9,i=0;x<x1-.5;x+=1.4,i++)S.plant(['shrub_02','shrub_04'][i%2],x,-1224.1,.75+h(i,x0,3)*.2,.36);for(let x=x0+2;x<x1;x+=3.6)S.plant('cypress_italian',x,-1227,4+h(x,2,5)*.8,.36);}
  for(const x of [1251,1262,1273,1305,1316,1327]){S.flat('soil',rect(x-.9,-1228.6,x+.9,-1226.4),KERB_Y+.004,2,'#b7ab8c');S.plant('oak_live',x,-1227.5,6+h(x,1,8)*1.2,KERB_Y-.05);}
  // ---- the flight line: concrete with dark joints, two pads and their letters, the yellow line in from the strip
  S.flat('conc',rect(a0,a1,a2,a3),.018,5,'#cdcabf');for(let x=a0+7;x<a2;x+=7)S.pr(x-.03,a1,x+.03,a3,joint,.022);for(let z=a1+7.5;z<a3;z+=7.5)S.pr(a0,z-.03,a2,z+.03,joint,.022);S.flat('conc',rect(FT.hangar.x-18,a3-.1,FT.hangar.x+18,FT.hangar.z+13.4),.019,5,'#c4c1b6');
  for(const [x,z] of FT.pads){S.poly(ring(x,z,11),col('#6f7276'),.024);S.poly(ring(x,z,10.6),white,.026);S.poly(ring(x,z,10),col('#5f6266'),.028);for(const e of [-1,1])S.pr(x+e*2.6-.45,z-3.6,x+e*2.6+.45,z+3.6,white,.032);S.pr(x-2.6,z-.45,x+2.6,z+.45,white,.032);}
  S.text('1',FT.pads[0][0]+7.4,FT.pads[0][1]+5.4,1.5,2);S.text('2',FT.pads[1][0]+7.4,FT.pads[1][1]+5.4,1.5,2);
  const LX=FT.links;for(const x of LX){S.road(rect(x-5,K.z+K.hw-1,x+5,a1+1));for(const s of [-1,1])S.road(close([[x+s*4,K.z+K.hw-1],[x+s*12,K.z+K.hw-1],...Array.from({length:7},(_,i)=>{const a=i/6*PI/2;return [x+s*(12-7*Math.sin(a)),K.z+K.hw+7-7*Math.cos(a)];}),[x+s*4,K.z+K.hw+7]]));S.ps([[x,K.z+8],[x,a1+(x===LX[0]?4:14)]],.18,yel);for(const z of [K.z+K.hw+4,K.z+K.hw+4.5])S.pr(x-4.6,z,x+4.6,z+.18,yel);}
  S.ps(smooth([[LX[1],a1+13],[LX[1]-3,a1+16],[LX[1]-9,a1+17],[1420,a1+17],[1408,-1319]],1.2),.18,yel);S.pr(1476,a1+.4,1476.25,a3-.4,red,.03);S.pr(a0+1,a3-1.2,1434,a3-.95,red,.03);S.text('NO SMOKING WITHIN 50 FT',1382,a3-2.3,14,1.2,{c:'#c9382c'});
  // ---- the airstrip: 09 / 27, threshold bars, the centre line, aiming marks, rubber where the wheels come down
  S.road(rect(K.x0,K.z-K.hw,K.x1,K.z+K.hw));for(const s of [-1,1])S.pr(K.x0+2,K.z+s*(K.hw-1)-.2,K.x1-2,K.z+s*(K.hw-1)+.2,white);S.dash([[K.x0+38,K.z],[K.x1-38,K.z]],.4,12,8,white);
  for(const [x,s,t] of [[K.x0+4,1,'09'],[K.x1-4,-1,'27']]){for(let i=0;i<8;i++){const z=K.z-9.1+i*2.6-(i>3?0:0);S.pr(Math.min(x,x+s*16),z-.6,Math.max(x,x+s*16),z+.6,white);}S.text(t,x+s*23,K.z,9,6.4,{yaw:-s*PI/2});for(const e of [-1,1])S.pr(Math.min(x+s*48,x+s*66),K.z+e*5-1,Math.max(x+s*48,x+s*66),K.z+e*5+1,white);
    for(let i=0;i<26;i++){const u=x+s*(52+h(i,x,4)*46),l=5+h(i,x,5)*12,z=K.z+(h(i,x,6)<.5?-1:1)*(1.5+h(i,x,7)*1.4);S.pr(Math.min(u,u+s*l),z-.11,Math.max(u,u+s*l),z+.11,rubber,.029);}}
  // ---- paint on the roads
  for(const s of [-1,1])S.pr(A.x0,A.z+s*4.6-.06,A.x1-9,A.z+s*4.6+.06,white);for(const d of [-.13,.13])S.pr(1196,A.z+d-.05,A.x1-10,A.z+d+.05,yel);S.dash([[D.x,D.z0+4],[D.x,A.z-9]],.12,3,4,yel);S.dash([[R.x,A.z+9],[R.x,R.z1]],.12,3,4,yel);
  for(const z of [A.z-3.6,A.z+.4])S.pr(z<A.z?1187.6:1171.6,z,z<A.z?1188.1:1172.1,z+3.2,white);S.text('STOP',1168.6,A.z+2.4,3.2,2.2,{yaw:-PI/2});S.text('15 MPH',1208,A.z+2.4,3.2,2.2,{yaw:-PI/2});S.zebra(1287,A.z-4.5,1291,A.z+4.5);S.zebra(1380,A.z-4.5,1384,A.z+4.5);S.zebra(1214,A.z-4.5,1218,A.z+4.5);
  for(let i=0;i<8;i++){const x=1251+i*5.4;for(const e of [-2.1,2.1]){S.pr(x+e-.05,-1303,x+e+.05,-1293,yel,.03);if(i<7)S.pr(x+1.6+e-.05,-1287,x+1.6+e+.05,-1277,yel,.03);if(i!==4)S.pr(x+1+e*.9-.05,-1270.4,x+1+e*.9+.05,-1263.4,yel,.03);}S.text(String(i+1).padStart(2,'0'),x,-1291.8,1.6,1.3,{c:'#e0a21c'});}
  S.bays(1199.5,1226.5,-1189.2,-1184.4,9);S.bays(1418.5,1442.5,-1195.4,-1190.2,8);S.access(1201,-1186.6);S.access(1420,-1192.6);
  // ---- the camp: packed gravel, duckboards down the middle; the course: sand under every station, a mown lane; the range: raked earth
  S.flat('gravel',round(FT.camp[0],FT.camp[1],FT.camp[2]-14,FT.camp[3],3),.008,3,TAN);for(let x=FT.camp[0]+3;x<1424;x+=.34)S.pr(x,-1265.7,x+.27,-1264.3,col(h(x*3,1,5)<.5?'#8f7857':'#9d8562'),.03);
  S.flat('gravel',round(COURSE.start-6,COURSE.z-3.2,COURSE.end+4,COURSE.z+3.2,2.4),.008,2.6,SAND);S.flat('gravel',round(COURSE.start-6,COURSE.back-1.6,COURSE.end+4,COURSE.back+1.6,1.4),.007,2.6,TAN);S.flat('gravel',round(COURSE.end-1,COURSE.z-2,COURSE.end+4,COURSE.back+1.4,1.4),.006,2.6,TAN);
  S.pr(COURSE.start-.15,COURSE.z-2.4,COURSE.start+.15,COURSE.z+2.4,white,.03);S.pr(COURSE.start-.15,COURSE.back-1.5,COURSE.start+.15,COURSE.back+1.5,red,.03);S.text('START',COURSE.start-2.2,COURSE.z,3.4,1.3,{yaw:-PI/2});S.text('FINISH',COURSE.start-2.2,COURSE.back,2.6,1.2,{yaw:-PI/2,c:'#c9382c'});
  const r0=laneZ(0)-3,r1=laneZ(RANGE.n-1)+3;S.flat('gravel',rect(RANGE.line+3,r0,RANGE.berm[0]+2,r1),.006,3.4,'#a3906e');S.flat('conc',rect(RANGE.line-5.6,r0+.4,RANGE.line+1.4,r1-.4),.02,3,'#c6c2b7');S.pr(RANGE.line+1,r0+.4,RANGE.line+1.2,r1-.4,red,.03);
  for(let i=0;i<RANGE.n;i++)S.text(String(i+1),RANGE.line-.4,laneZ(i),1,1.2,{yaw:-PI/2});for(const d of RANGE.dist){S.pr(RANGE.line+d+1.4,r0,RANGE.line+d+1.55,r1,white,.03);S.text(d+' M',RANGE.line+d-2.6,r1-.9,2.6,1.1,{yaw:-PI/2});}
  // paths from the avenue to the course and the range
  S.flat('gravel',strip(smooth([[1342,-1157],[1338,-1148],[1330,-1138],[1322,-1131]],1.4),2),.007,2.4,TAN);S.flat('gravel',strip(smooth([[1240,-1172],[1238,-1160],[1222,-1146],[1196,-1138],[1180,-1131]],1.4),2),.007,2.4,TAN);
  // ---- the berm: a bank of earth and rough grass
  {const [b0,b1]=RANGE.berm,P=[],N=[],U=[],C=[],I=[],e=.4,xs=Array.from({length:23},(_,i)=>b0+(b1-b0)*i/22),zs=Array.from({length:38},(_,i)=>-1154+i),y=(x,z)=>{const q=bermY(x,z);return q-.05+(q>.4?(h(Math.round(x*2),Math.round(z*2),7)-.5)*.16:0);};
    for(const z of zs)for(const x of xs){const a=(bermY(x+e,z)-bermY(x-e,z))/(2*e),b=(bermY(x,z+e)-bermY(x,z-e))/(2*e),n=Math.hypot(a,1,b);P.push(x,y(x,z),z);N.push(-a/n,1/n,-b/n);U.push(x/3,-z/3);const scar=x<b0+9?Math.max(0,1-Math.abs(((z-RANGE.z0+RANGE.step/2)%RANGE.step+RANGE.step)%RANGE.step-RANGE.step/2)/1.5):0,c=col('#ffffff').lerp(col('#b08a5c'),scar*.8);C.push(c.r,c.g,c.b);}
    const w=xs.length;for(let j=0;j<zs.length-1;j++)for(let i=0;i<w-1;i++){const a=j*w+i;I.push(a,a+w,a+1,a+1,a+w,a+w+1);}const g=new THREE.BufferGeometry();for(const [k,v,n] of [['position',P,3],['normal',N,3],['uv',U,2],['color',C,3]])g.setAttribute(k,new THREE.Float32BufferAttribute(v,n));g.setIndex(I);const mat=surface('grass').clone();mat.vertexColors=true;const m=new THREE.Mesh(g,mat);m.receiveShadow=m.castShadow=true;S.add(m,'berm');}
  // ---- green: a clipped hedge along the avenue's south side, oaks round headquarters and the barracks, pines by the camp and the course, none by the strip
  for(let x=1411.6;x<1453;x+=1.7)S.plant('shrub_02',x,-1198.2,.9+h(x,1,9)*.25,.02);for(let z=-1200;z<-1175;z+=1.7)S.plant('shrub_02',1234.6,z,.95+h(z,2,9)*.25,.02);
  const T=(k,L,a,b)=>L.forEach(([x,z],i)=>S.plant(k,x+(h(i,x,2)-.5),z+(h(i,z,3)-.5),a+h(x,z,4)*(b-a),.02));
  T('oak_live',[[1192,-1206],[1190,-1188],[1192,-1172],[1206,-1172],[1222,-1172],[1236,-1160],[1458,-1220],[1462,-1204],[1456,-1184],[1440,-1180],[1424,-1178],[1408,-1172],[1355.5,-1214],[1355.5,-1196],[1355.5,-1176]],7.5,10.5);
  T('tree_small_02',[[1250,-1163],[1264,-1161],[1278,-1159],[1302,-1159],[1318,-1160],[1332,-1164],[1366,-1248],[1330.6,-1268],[1331,-1282],[1340,-1286]],5.5,7.5);
  T('pine_stone',[[1186,-1146],[1200,-1149],[1216,-1152],[1252,-1147],[1270,-1149],[1288,-1147],[1306,-1149],[1186,-1262],[1184,-1282],[1196,-1300],[1212,-1306],[1228,-1300],[1462,-1262],[1476,-1250],[1486,-1232],[1484,-1212],[1476,-1188],[1482,-1168],[1494,-1270],[1496,-1196]],8.5,12.5);
  S.fence(FENCES);S.finish([...stalls(),...Array.from({length:8},(_,i)=>({x:1251+i*5.4,z:-1298})),...Array.from({length:7},(_,i)=>({x:1252.6+i*5.4,z:-1282}))]);return S;}
export function fortLamps(){const o=[],add=(x,z,dx,dz)=>o.push({x,z,dir:[dx,dz],style:'airport'});for(let x=1204;x<1470;x+=34)add(x,-1241.8,0,1);for(const x of [1192,1262,1316,1376,1428])add(x,-1230.2,0,-1);for(const z of [-1258,-1284,-1312])add(D2,z,-1,0);for(const z of [-1212,-1182])add(1349,z,-1,0);return o;}
const D2=FT.depot.x+5.4;
