// The ground of the Industrial District and the port (portPlan.js has the numbers, sitekit.js the tools; the buildings, cranes, trains and boxes
// are fronts.js items, bay.js is the water). Also the railway: rails and sleepers swept along curves, out through a cutting to a tunnel mouth.
import * as THREE from 'three';
import {Site,round,rect,smooth,strip,close} from './sitekit.js';
import {hash as h} from './trees.js';import {surface} from './pbr.js';import {col} from './util.js';
import {PT,PADS,KERB_Y,FENCES,BLOCKS,SLOT,ROW,rowZ,humpY,stalls} from './portPlan.js';
const PI=Math.PI;
// ---- the tracks: four sidings that gather into one line west of the yard
const M=PT.main,X1=PT.railX[1]+1.4;
export const LINES=[[[700,M],[X1,M]],...PT.tracks.filter(z=>z!==M).map(z=>{const d=Math.abs(z-M),x0=902-d*4.6;const P=[[x0-8,M],[x0,M]];for(let i=1;i<=14;i++){const t=i/14,k=t*t*(3-2*t);P.push([x0+(902-x0)*t,M+(z-M)*k]);}P.push([915,z],[X1,z]);return P;})];
export const TUNNEL={x:762,z:M};
function railway(S){const ties=[],y=PT.railDrop+.31,prof=[[-.07,0],[-.07,.012],[-.012,.03],[-.01,.1],[-.036,.115],[-.036,.148],[-.028,.155],[.028,.155],[.036,.148],[.036,.115],[.01,.1],[.012,.03],[.07,.012],[.07,0]];
  const P=[],N=[],I=[];LINES.forEach((L,n)=>{const p=L.length>2?smooth(L,3):L,pts=[];for(let i=0;i<p.length-1;i++){const l=Math.hypot(p[i+1][0]-p[i][0],p[i+1][1]-p[i][1]),k=Math.max(1,Math.round(l/6));for(let j=0;j<k;j++)pts.push([p[i][0]+(p[i+1][0]-p[i][0])*j/k,p[i][1]+(p[i+1][1]-p[i][1])*j/k]);}pts.push(p[p.length-1]);
    const dir=i=>{const a=pts[Math.max(0,i-1)],b=pts[Math.min(pts.length-1,i+1)],l=Math.hypot(b[0]-a[0],b[1]-a[1])||1;return [(b[0]-a[0])/l,(b[1]-a[1])/l];};
    for(const s of [-1,1]){let last=-1;pts.forEach((q,i)=>{const [dx,dz]=dir(i),b=P.length/3;for(const [a,hh] of prof){const o=s*.7525+a;P.push(q[0]-dz*o,y+hh,q[1]+dx*o);const up=hh>.14?1:.25,sd=Math.sign(a)*(1-up);N.push(-dz*sd,up,dx*sd);}if(last>=0)for(let j=0;j<prof.length-1;j++){const u=last+j,v=b+j;I.push(u,v,u+1,u+1,v,v+1);}last=b;});}
    let s=0,next=0;for(let i=0;i<pts.length-1;i++){const a=pts[i],b=pts[i+1],l=Math.hypot(b[0]-a[0],b[1]-a[1]);while(next<s+l){const t=(next-s)/l,x=a[0]+(b[0]-a[0])*t,z=a[1]+(b[1]-a[1])*t;if(!(n&&Math.abs(z-M)<1.5)&&!(Math.abs(x-PT.lane.x)<PT.lane.hw+.2))ties.push([x,z,Math.atan2(b[0]-a[0],b[1]-a[1])+(h(x,z,3)-.5)*.02]);next+=.61;}s+=l;}
    const w=strip(pts,4.6);S.flat('gravel',w,.004+n*.002,2.6,'#8d887d');});
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(P,3));g.setAttribute('normal',new THREE.Float32BufferAttribute(N,3));g.setIndex(I);const m=new THREE.Mesh(g,new THREE.MeshStandardMaterial({color:'#8c857d',metalness:.75,roughness:.35,side:THREE.DoubleSide}));m.castShadow=true;m.receiveShadow=true;S.add(m,'rails');
  // sleepers: worn oak with rounded edges, each a shade of its own; the iron plates under the rail
  const tg=new THREE.BoxGeometry(2.55,.17,.23,1,1,1),im=new THREE.InstancedMesh(tg,surface('darkoak',{vertexColors:false,color:0x9a8f84}),ties.length),pl=new THREE.InstancedMesh(new THREE.BoxGeometry(.32,.022,.18),new THREE.MeshStandardMaterial({color:'#4a3b33',metalness:.4,roughness:.8}),ties.length*2),A=new THREE.Matrix4(),c=new THREE.Color();
  ties.forEach(([x,z,a],i)=>{A.makeRotationY(a).setPosition(x,PT.railDrop+.215,z);im.setMatrixAt(i,A);const k=.7+h(x,z,5)*.5;im.setColorAt(i,c.setRGB(k,k*.97,k*.93));for(const s of [0,1]){const o=(s?1:-1)*.7525;A.makeRotationY(a).setPosition(x+Math.cos(a)*o,y-.0,z-Math.sin(a)*o);pl.setMatrixAt(i*2+s,A);}});im.receiveShadow=pl.receiveShadow=true;im.frustumCulled=pl.frustumCulled=false;S.add(im,'sleepers');S.add(pl,'plates');
  // the tunnel mouth in the wooded hill: a dressed concrete portal, wing walls, dark inside
  {const q=new THREE.Shape();q.moveTo(-6.2,0);q.lineTo(6.2,0);q.lineTo(6.2,7.6);q.lineTo(-6.2,7.6);q.lineTo(-6.2,0);const o=new THREE.Path();o.moveTo(-2.9,0);o.lineTo(-2.9,3.4);o.absarc(0,3.4,2.9,PI,0,true);o.lineTo(2.9,0);o.lineTo(-2.9,0);q.holes.push(o);
    const cm=surface('concrete',{envMapIntensity:.3}),G=new THREE.ExtrudeGeometry(q,{depth:1.1,bevelEnabled:true,bevelSize:.08,bevelThickness:.08,bevelSegments:2,curveSegments:22});const uv=G.attributes.uv;for(let i=0;i<uv.count;i++)uv.setXY(i,uv.getX(i)/2.4,uv.getY(i)/2.4);const cc=new Float32Array(G.attributes.position.count*3).fill(.8);G.setAttribute('color',new THREE.BufferAttribute(cc,3));const p=new THREE.Mesh(G,cm);p.rotation.y=PI/2;p.position.set(TUNNEL.x,-.1,TUNNEL.z);p.castShadow=p.receiveShadow=true;S.add(p,'tunnel');
    const cp=new THREE.Mesh(new THREE.ExtrudeGeometry((()=>{const s=new THREE.Shape();s.moveTo(-6.6,0);s.lineTo(6.6,0);s.lineTo(6.6,.5);s.lineTo(-6.6,.5);s.lineTo(-6.6,0);return s;})(),{depth:1.6,bevelEnabled:true,bevelSize:.05,bevelThickness:.05,bevelSegments:1}),cm);{const n=cp.geometry.attributes.position.count;cp.geometry.setAttribute('color',new THREE.BufferAttribute(new Float32Array(n*3).fill(.7),3));}cp.rotation.y=PI/2;cp.position.set(TUNNEL.x-.2,7.5,TUNNEL.z);cp.castShadow=true;S.add(cp,'tunnel-cap');
    const t=new THREE.Mesh(new THREE.CylinderGeometry(3.3,3.3,34,26,1,true).rotateZ(PI/2),new THREE.MeshStandardMaterial({color:'#17181a',roughness:1,side:THREE.BackSide}));t.position.set(TUNNEL.x-16.6,2.7,TUNNEL.z);S.add(t,'tunnel-bore');const d=new THREE.Mesh(new THREE.CircleGeometry(3.4,24),new THREE.MeshBasicMaterial({color:'#050506'}));d.rotation.y=PI/2;d.position.set(TUNNEL.x-30,2.7,TUNNEL.z);S.add(d,'tunnel-end');}
  return {ties:ties.length};}
export function buildPort(scene){const S=new Site(scene,'port',KERB_Y),{white,yel,red}=S.C,{dock:D,lane:L}=PT,T=PT.term;
  // ---- roads: Dock Street with its turning end, Foundry Lane, the yards. The terminal is one great sheet of paving, the quay concrete
  S.road(round(D.x0-1,D.z-D.hw,D.x1,D.z+D.hw,[.1,3,3,.1]),rect(L.x-L.hw,114,L.x+L.hw,246),rect(L.x-L.hw,275,L.x+L.hw,283));
  for(const s of [-1,1]){for(const [z0,sz] of [[D.z-D.hw,-1],[D.z+D.hw,1]]){const o=[],c=[L.x+s*(L.hw+6),z0+sz*6];for(let i=0;i<=8;i++){const a=i/8*PI/2;o.push([c[0]-s*6*Math.cos(a),c[1]-sz*6*Math.sin(a)]);}S.road(close([[L.x+s*(L.hw-1),z0-sz],[L.x+s*(L.hw-1),z0+sz*6],...o,[L.x+s*(L.hw+6),z0-sz]]));}}
  S.road(close([[L.x-L.hw,280],[L.x+L.hw,280],[995,287],[995,302],[969,302],[969,287]]),round(T[0],T[1]-6,T[2],366,[4,4,.1,.1]));
  S.road(rect(991.5,201,1049,D.z-D.hw+1),rect(889,172,911,D.z-D.hw+1),round(999.5,118,1035.5,154,2),rect(L.x+L.hw-1,132,1001,140),round(1095,273,1146,289.5,1.5),rect(1086,D.z+2,1096.6,289),rect(1086,280,1100,289.5));
  // quay paving: concrete bays with dark joints, the crane rails let into it
  S.flat('conc',rect(T[0],366,T[2],398.4),.016,5,'#cfccc3');for(let x=T[0]+8;x<T[2];x+=8)S.pr(x-.03,366,x+.03,398.4,col('#8a877e'),.02);for(const z of [372,380.5,391.5])S.pr(T[0],z-.03,T[2],z+.03,col('#8a877e'),.02);
  for(const z of [PT.craneZ-11,PT.craneZ+11]){S.pr(T[0]+3,z-.32,T[2]-3,z+.32,col('#4b4d50'),.022);S.pr(T[0]+3,z-.05,T[2]-3,z+.05,col('#b9bcc0'),.03);for(const d of [-.62,.5])S.pr(T[0]+3,z+d,T[2]-3,z+d+.12,yel,.026);}
  // ---- pavements, beds, trees
  const pad=(k,r,o)=>S.pad(...PADS[k],r,o);pad('factory',[.4,.4,.4,.4]);pad('plant',[1,.4,.4,1]);pad('southW',[.3,2,2,.3]);pad('southE',[2,.3,.3,2]);pad('hall',.4);pad('lane',.3);
  for(const [x0,z0,x1,z1,k] of [[914,220.7,934,222.2,0],[954,220.7,971,222.2,1],[1057,217,1083,219.4,2],[1125.5,217,1144,219.4,3],[1099,239,1101.4,246,4],[1139,247,1144.6,252.6,5]]){S.pad(x0,z0,x1,z1,.4,{top:'soil',y:.42});for(let x=x0+.8,i=0;x<x1-.5;x+=1.5,i++)S.plant(i%4===2?'cypress_italian':['shrub_02','shrub_04','shrub_01'][i%3],x+(h(x,k,3)-.5)*.3,(z0+z1)/2+(h(x,k,4)-.5)*.4,i%4===2?3.6+h(x,k,5)*1.4:.8+h(x,k,5)*.4,.36);}
  for(let x=896;x<1090;x+=13.5)if(Math.abs(x-L.x)>12){S.flat('soil',rect(x-.8,238.9,x+.8,240.5),KERB_Y+.004,2,'#b7ab8c');S.plant(h(x,1,8)<.6?'tree_small_02':'jacaranda_tree',x,239.7,5.6+h(x,2,8)*1.6,KERB_Y-.05);}
  S.flat('conc',rect(968.4,241.4,976.6,245.4),.03,4,'#a9a59b');S.flat('conc',rect(987.4,241.4,995.6,245.4),.03,4,'#a9a59b');S.flat('conc',rect(968.4,276.4,976.6,283),.03,4,'#a9a59b');S.flat('conc',rect(987.4,276.4,995.6,283),.03,4,'#a9a59b');
  // the scrapyard: bare trodden earth and oil; gravel under the substation; the railway land all stone
  S.flat('gravel',round(890,110.5,975.6,168.6,3),.006,3.4,'#7d7061');S.flat('gravel',rect(1054.6,186.6,1076.8,208.4),.012,2.2,'#a9a59b');S.flat('gravel',round(894,243.2,1096,277.6,2),-.0,3,'#837d72');S.flat('conc',round(1066,116,1150,160,8),.008,5,'#b9b6ad');S.flat('conc',round(1057.6,160,1150,217,3),.007,5,'#bdbab1');
  // the lane's crossing: panels between the rails, a hump either side
  {const b=S.b('conc'),y=humpY,Z=[];for(let z=244;z<=277;z+=.5)Z.push(z);for(let i=0;i<Z.length-1;i++){const a=Z[i],c=Z[i+1];b.quad([L.x-L.hw,y(a)+.02,a],[L.x-L.hw,y(c)+.02,c],[L.x+L.hw,y(c)+.02,c],[L.x+L.hw,y(a)+.02,a],0,1,0,0,a/4,2.6,c/4,col('#8f8c85'));}
    for(const t of PT.tracks)for(const s of [-1,1]){const z=t+s*.7525;S.pr(L.x-L.hw,z-.11,L.x+L.hw,z+.11,col('#2c2b2a'),.226);S.pr(L.x-L.hw,z-.035,L.x+L.hw,z+.035,col('#b4b3b0'),.232);}
    for(const [z,s] of [[242.4,1],[278.6,-1]])S.pr(s>0?L.x-5.2:L.x+.3,z-.25,s>0?L.x-.3:L.x+5.2,z+.25,white);S.text('X',L.x-2.7,240.4,2.4,2.8);S.text('X',L.x+2.7,281.4,2.4,2.8,{yaw:PI});}
  // ---- paint
  const c=[[D.x0,D.z],[D.x1-9,D.z]];for(const d of [-.12,.12])S.ps(c.map(([x,z])=>[x,z+d]).filter((_,i)=>1),.12,yel);for(const s of [-1,1])for(const [a,b] of [[D.x0,L.x-12],[L.x+12,D.x1-6]])S.ps([[a,D.z+s*5.1],[b,D.z+s*5.1]],.12,white);
  S.dash([[L.x,116],[L.x,222]],.12,3,5,yel);S.zebra(L.x-5,D.z-9.8,L.x+5,D.z-7,'x');S.zebra(990.6,D.z-5.2,993.6,D.z+5.2);S.zebra(1118.5,D.z-5.2,1121.5,D.z+5.2);
  for(const x of [930,1035,1080])S.arrow(x,D.z+2.8,PI/2);for(const x of [945,1050,1095])S.arrow(x,D.z-2.8,-PI/2);
  for(let k=0;k<7;k++){const x=PT.ware.x-27.6+6.2*k;S.pr(x-.07,203,x+.07,219,yel);}S.text('LORRIES ONLY',1021,222.8,9,1.8);
  for(const [x0,x1,z0,z1,n] of [[1001.6,1034.6,119,124,12],[1001.6,1034.6,131,136,12],[1001.6,1034.6,136.2,141.2,12],[1001.6,1034.6,148,153,12],[1098.6,1142.6,274.2,279.4,16]])S.bays(x0,x1,z0,z1,n);S.access(1100,277.6);S.access(1102.75,277.6);
  // the gate's lanes, then the terminal: roads round the blocks, slot numbers on the ground, a red line nobody on foot should cross
  for(const x of [975,982,989]){S.pr(x-3.1,284.6,x+3.1,285.1,white);S.arrow(x,302,x===989?0:PI);}S.text('ALL VISITORS REPORT',L.x,306.6,12,1.9,{c:'#e0a21c'});S.text('10',972.6,311,1.6,2);S.text('MPH',972.6,313.2,2.2,1.4);
  for(const B of BLOCKS){const za=rowZ(B.b,0)-1.5,zb=rowZ(B.b,5)+1.5,xa=B.x0-6.35,xb=B.x0+(B.n-1)*SLOT+6.35;for(let i=0;i<B.n;i++){const x=B.x0+i*SLOT;for(const d of [-6.2,6.2])S.pr(x+d-.05,za,x+d+.05,zb,white,.026);S.text(String.fromCharCode(64+B.k)+(i+1),x,zb+.75,1.8,1);}for(let r=0;r<=6;r++)S.pr(xa,za+r*ROW-.0,xb,za+r*ROW+.08,white,.026);S.ps([[xa,zb+1.5],[xb,zb+1.5]],.12,yel);S.ps([[xa,zb+5],[xb,zb+5]],.12,yel);}
  for(const z of [330.6,335.2])for(const [a,b] of [[909,960],[1004,1084]])S.dash([[a,z],[b,z]],.14,2,2,white);
  S.pr(T[0]+2,369.6,T[2]-2,369.8,red,.026);S.pr(T[0]+2,369.1,T[2]-2,369.3,white,.026);for(const [x,t] of [[948,'BERTH 1'],[1110,'BERTH 2']])S.text(t,x,388,10,2.6);S.text('KEEP CLEAR · SUSPENDED LOADS',1024,370.9,15,1.3,{c:'#d8b02c'});
  for(let x=T[0]+1;x<T[2]-1;x+=2)S.pr(x,398.35,x+1,398.75,h(x,1,2)<2&&(Math.round((x-T[0])/2)%2)?yel:col('#26272a'),.03);
  // oil and rust where the lorries and the scrap stand
  // ---- green: a hedge and trees at the western edge, along the car parks, between the back buildings
  for(let z=172;z<226;z+=1.9)S.plant(h(1,z,9)<.7?'shrub_02':'shrub_01',890.2+(h(2,z,9)-.5)*.4,z,.95+h(3,z,9)*.3,.02);
  for(let i=0;i<12;i++){const x=998+i*4.9;S.plant(['tree_small_02','oak_live','pine_stone'][i%3],x,114.6+(h(i,1,12)-.5)*1.2,6.5+h(i,2,12)*2.4,0);if(x>1036)continue;S.plant('shrub_02',x+2.2,156.4,.9+h(i,3,12)*.4,0);}
  for(const [x,z] of [[1041,143],[1046,150],[1058,146],[1062,118],[1040,122],[1064,158]])S.plant(h(x,z,1)<.5?'oak_live':'tree_small_02',x,z,6+h(x,z,2)*2,0);
  // poplars between the railway and the fence, and by the gate
  for(let x=908;x<966;x+=6.4)S.plant(h(x,3,21)<.7?'cypress_italian':'tree_small_02',x,285+(h(x,4,21)-.5)*3,6.5+h(x,5,21)*2.5,0);for(let x=1004;x<1084;x+=7)S.plant(h(x,3,22)<.5?'tree_small_02':'oak_live',x,285+(h(x,4,22)-.5)*4,5.5+h(x,5,22)*2.4,0);for(let x=907;x<967;x+=2.3)S.plant('shrub_02',x,291.2,.9+h(x,6,21)*.3,0);for(let x=999;x<1092;x+=2.3)S.plant('shrub_02',x,291.2,.9+h(x,6,22)*.3,0);
  for(let x=1100;x<1145;x+=5.6)S.plant('tree_small_02',x,291.3,4.8+h(x,1,14)*1,0);for(let x=1099;x<1146;x+=2)S.plant('shrub_02',x,290.7,.8,0);
  S.rail=railway(S);S.fence(FENCES);S.finish(stalls());return S;}
export function portLamps(){const o=[],add=(x,z,dx,dz)=>o.push({x,z,dir:[dx,dz],style:'airport'});for(const x of [903,930,957,1008,1040,1072])add(x,238.6,0,-1);for(const x of [918,968,1070,1100,1138])add(x,225.7,0,1);for(const z of [128,150,172,196])add(975.8,z,1,0);for(const x of [1008,1029])add(x,117.2,0,1);for(const x of [1108,1134])add(x,290.4,0,-1);for(const z of [246,264])add(1097.8,z,-1,0);return o;}
