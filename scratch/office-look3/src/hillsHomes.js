// The ground of Empire Hills' estates and the water in their pools (hillsLayout.js has the numbers; the buildings are fronts.js items).
import * as THREE from 'three';
import {Site,round,smooth,strip,close} from './sitekit.js';
import {fillPolys} from './roadmesh.js';
import {polygonClipping} from './roads.js';
import {hash} from './trees.js';import {buildLake} from './lake.js';import {buildClub} from './club.js';
import {Batch,col} from './util.js';
import {hillY,drapeBatch} from './hills.js';import {DION as D,STEPH as H,JACKIE as J,spin,dionStalls,stephStalls,jackieStalls,jackieWalk} from './hillsLayout.js';
const PI=Math.PI,h=hash;
const oval=(cx,cz,rx,rz,n=64)=>close(Array.from({length:n},(_,i)=>[cx+rx*Math.cos(i/n*2*PI),cz+rz*Math.sin(i/n*2*PI)]));
const box=(a,b,c,d,r=.02)=>round(a,b,c,d,r,6);
export function buildHillsHomes(scene){const S=new Site(scene,'empirewood',.14),W=p=>p.map(q=>spin(D,...q)),{white}=S.C,C=D.court;
  // ---- Dion's drive: up from the gate, round the fountain, a spur to the garage and a row of guest bays, a broad walk to the steps
  const shapes=e=>[oval(0,C.lz,C.rx+e,C.rz+e),box(-D.drive/2-e,C.lz+C.rz-2,D.drive/2+e,D.road+.7),box(-5.6-e,D.steps[3]-.6,5.6+e,C.lz-C.rz+2,.4),
    box(-33.9,C.lz-13.6-e,-15,C.lz+13.6+e,1.2),box(15,D.stalls.lz[0]-2.6-e,D.stalls.lx1+e,D.stalls.lz[4]+2.6+e,1.2),
    ...[-1,1].map(s=>{const o=[[0,D.road+.7],[0,D.road-5]];for(let i=0;i<=9;i++){const a=i/9*PI/2;o.push([s*(D.drive/2+e+5*(1-Math.cos(a))),D.road-4.4+5*Math.sin(a)+.1]);}return close(o);})].map(W).map(p=>[p]);
  const top=polygonClipping.union(...shapes(0)),out=polygonClipping.union(...shapes(.42)),bed=[W(oval(0,C.lz,6.5,6.5))];
  fillPolys(S.b('stone'),polygonClipping.difference(out,top),.034,1.5,col('#cfc3ab'));
  // two bands of darker stone through the paving, round the fountain and along the walk
  const band=[[W(oval(0,C.lz,8.1,8.1)),W(oval(0,C.lz,7.5,7.5))],[W(oval(0,C.lz,C.rx-1.4,C.rz-1.4)),W(oval(0,C.lz,C.rx-1.9,C.rz-1.9))],[W(box(-4.6,33,-4.2,C.lz-C.rz+.2))],[W(box(4.2,33,4.6,C.lz-C.rz+.2))]];
  fillPolys(S.b('pave'),polygonClipping.difference(top,bed,...band),.03,1.5,col('#cdbfa6'));fillPolys(S.b('stone'),polygonClipping.intersection(top,band),.033,1.1,col('#5f584f'));
  // the bed round the basin
  S.raised(W(oval(0,C.lz,6.5,6.5)),{top:'soil',inner:W(oval(0,C.lz,6.28,6.28)),holes:[W(oval(0,C.lz,4.3,4.3))],y:.2});
  for(let i=0;i<40;i++){const a=i/40*2*PI,[x,z]=spin(D,Math.cos(a)*5.35,C.lz+Math.sin(a)*5.35);S.plant(i%5===0?'shrub_01':i%2?'shrub_04':'shrub_02',x,z,.5+h(i,1,7)*.3,-.16);}
  // guest bays
  for(let i=0;i<=5;i++){const z=D.stalls.lz[0]-2.4+i*4.8,p=W([[D.stalls.lx0,z-.05],[D.stalls.lx1-.5,z+.05]]);S.pr(Math.min(p[0][0],p[1][0]),Math.min(p[0][1],p[1][1]),Math.max(p[0][0],p[1][0]),Math.max(p[0][1],p[1][1]),white,.04);}
  // ---- planting
  const P=(k,lx,lz,t,sink=.05)=>S.plant(k,...spin(D,lx,lz),t,sink);
  for(const lz of [73.6,79.8,86])for(const s of [-1,1])P('palm_royal',s*6.6,lz,11.6+h(lz,s,2));
  for(const s of [-1,1]){for(let lx=9.8;lx<D.lot[2]-1;lx+=1.05)P(h(lx,s,3)<.85?'shrub_02':'shrub_01',s*lx,D.gate-1+(h(lx,s,4)-.5)*.2,1.55+h(lx,s,5)*.3);
    for(let lz=-52;lz<88;lz+=3.3)P('cypress_italian',s*(D.lot[2]-2),lz,7.6+h(lz,s,6)*1.8);                          // a wall of cypress down each side
    for(const lz of [-29,-19.5,-10,-.5,9,18.5])P(h(lz,s,8)<.5?'palm_coconut':'palm_coconut_b',s*(37.4+h(lz,s,9)*2),lz,8.6+h(lz,s,10)*2.4);
    for(let lz=-27;lz<23;lz+=1.35)P(h(lz,s,11)<.6?'shrub_04':'shrub_02',s*33,lz+(h(lz,s,12)-.5)*.3,.9+h(lz,s,13)*.4);
    for(let lx=7.4;lx<27;lx+=1.3)P(h(lx,s,14)<.55?'shrub_01':'shrub_04',s*lx,28.2,.85+h(lx,s,15)*.4);
    for(let lz=33.6;lz<C.lz-C.rz+1;lz+=1.2)P('shrub_02',s*6.6,lz,.6+h(lz,s,16)*.15);
    P('jacaranda_tree',s*17,34.5,7.2);P('jacaranda_tree',s*33,79,8);P('oak_live',s*43,68+s*3,9.6);P('oak_live',s*22,82,9);P('oak_live',s*45,-40,11);P('jacaranda_tree',s*46,30,7.6);}
  for(let lx=-48;lx<=48;lx+=8)P(h(lx,3,17)<.5?'oak_live':'pine_stone',lx,-49+h(lx,4,17)*5,10+h(lx,5,17)*3);
  for(let lx=-26;lx<27;lx+=1.35)P('shrub_02',lx,-33.1,.95+h(lx,6,17)*.3);
  stephGround(S);
  S.finish([...dionStalls(),...stephStalls()]);for(const m of S.meshes)m.position.y=.02;   // above the grass, which isn't cut in the hills (roadmesh.js)
  S.water=poolWater(scene,S);S.lake=buildLake(scene);jackieGround(scene);S.club=buildClub(scene);return S;}

// ---- S.T.E.P.H.A.N.I.E.'s: a court of pale stone with a pink ring let into it, a bay for her cars, and behind the house a walk between the
// money trees down to the jetty; round it all long grasses and pines, open where the lake is
function stephGround(S){const W=p=>p.map(q=>spin(H,...q)),C=H.court,J=H.jetty;
  const mouth=e=>[-1,1].map(s=>{const o=[[0,H.road],[0,H.road-5.6]];for(let i=0;i<=9;i++){const a=i/9*PI/2;o.push([s*(H.drive/2+e+4.4*(1-Math.cos(a))),H.road-4.4+4.4*Math.sin(a)]);}return close(o);});
  const shapes=e=>[oval(0,C.lz,C.rx+e,C.rz+e),box(-H.drive/2-e,C.lz,H.drive/2+e,H.road,.02),box(-5.6-e,15.9,5.6+e,C.lz,.4),box(12,18-e,25+e,28+e,1.4),...mouth(e)].map(W).map(p=>[p]);
  const top=polygonClipping.union(...shapes(0)),out=polygonClipping.union(...shapes(.36)),ringp=[[W(oval(0,C.lz,4.7,4.7)),W(oval(0,C.lz,4.45,4.45))]],slabs=[W(oval(0,C.lz,4.45,4.45))];
  fillPolys(S.b('stone'),polygonClipping.difference(out,top),.034,1.5,col('#8d9097'));
  fillPolys(S.b('stone'),polygonClipping.difference(top,...ringp,slabs),.03,2.4,col('#dfe1e4'));fillPolys(S.b('stone'),[slabs],.03,1.2,col('#5a5f69'));fillPolys(S.b('paint'),ringp,.034,1,col('#ff86b8'));
  // the garden: a terrace behind the house, the walk, a round where the kennel stands, a path to it
  const wob=lz=>1.15*Math.sin((lz+18)*.13),line=[];for(let lz=-15.8;lz>J.lz-.9;lz-=.8){const t=Math.min(1,(-15.8-lz)/9);line.push([J.lx*(t*t*(3-2*t))+wob(lz)*Math.sin(Math.min(1,(-lz-15.8)/46)*PI)*.5,lz]);}line.push([J.lx,J.lz-.9]);
  const back=[W(box(-15,-20,15,-15.8,1.8)),W(strip(line,2.5)),W(oval(H.kennel[0],H.kennel[1]+.4,3.6,3))].map(p=>[p]),bk=polygonClipping.union(...back),bo=polygonClipping.union([W(box(-15.3,-20.3,15.3,-15.6,2))],[W(strip(line,2.95))],[W(oval(H.kennel[0],H.kennel[1]+.4,3.9,3.3))]);
  fillPolys(S.b('stone'),polygonClipping.difference(bo,bk),.034,1.5,col('#8d9097'));fillPolys(S.b('stone'),bk,.03,2,col('#d6d4cf'));
  // steps from the back door
  for(let i=0;i<3;i++){const y=H.floor-.12-i*.15,ring=W(box(-5.1,-14.35-i*.6,5.1,-13.4,.25));S.raised(ring,{top:'stone',y,inner:W(box(-4.95,-14.2-i*.6,4.95,-13.4,.2))});}
  const P=(k,lx,lz,t,sink=.05)=>S.plant(k,...spin(H,lx,lz),t,sink);
  // the front: low hedge by the road, clipped grasses round the court, two jacarandas
  for(const s of [-1,1]){for(let lx=10.8;lx<34;lx+=1.05)P(h(lx,s,23)<.85?'shrub_02':'shrub_01',s*lx,H.gate+2+(h(lx,s,24)-.5)*.2,1.2+h(lx,s,25)*.25);
    P('jacaranda_tree',s*20-(s<0?0:-9),31,6.6);P('jacaranda_tree',s*31,17,7.4);P('pine_stone',s*33,4,10);P('pine_stone',s*34,-12,11.5);
    for(let i=0;i<9;i++)if(s<0||i<2)P(i%2?'shrub_04':'shrub_01',s*(8+i*1.25),16.6+Math.abs(i-4)*.12,.6+h(i,s,26)*.3);
    for(let lx=7;lx<21;lx+=1.3)if(!(s>0&&lx>10))P(h(lx,s,27)<.5?'shrub_04':'shrub_01',s*lx,-20.9,.6+h(lx,s,28)*.35);}
  // flowers and low green down both sides of the walk
  for(const s of [-1,1])for(let k=9;k<line.length-9;k++){const [x,z]=line[k];if(h(k,s,29)<.8)P(['shrub_01','shrub_04','shrub_02'][Math.floor(h(k,s,30)*3)],x+s*(2.1+h(k,s,31)*.35),z,.42+h(k,s,32)*.28);}
  // the edges of the garden, thinning toward the water
  for(let lz=-22;lz>-60;lz-=5.2){P(h(lz,1,33)<.5?'pine_stone':'oak_live',33+h(lz,2,33)*3,lz,9+h(lz,3,33)*3);P(h(lz,4,33)<.5?'pine_stone':'jacaranda_tree',-32-h(lz,5,33)*3,lz,8+h(lz,6,33)*3);
    for(const s of [-1,1])P('shrub_02',s>0?29.5:-29.6,lz-2+h(lz,s,34),1+h(lz,s,35)*.5);}}

// ---- Jackie's: a winding drive of grey-blue pavers down from Summit Lane to the garage, the patio along the living room, a path between them past the pond;
// hedges, palms and lawn in front, and the natural hillside, pines and grasses, below the pool. Everything lies on the slope (hills.js drapeBatch).
function jackieGround(scene){const S=new Site(scene,'empirewood',.14),W=p=>p.map(q=>spin(J,...q)),{white}=S.C;
  const line=smooth([[0,J.road+.7],[0,J.gate-1],[-1.2,24.4],[-6.2,20.6],[-13,18.8],[-18.6,16.6],[-20.6,12.4]],1.1);
  const mouth=e=>[-1,1].map(s=>{const o=[[0,J.road+.7],[0,J.road-4.2]];for(let i=0;i<=9;i++){const a=i/9*PI/2;o.push([s*(J.drive/2+e+3.4*(1-Math.cos(a))),J.road-3.4+3.4*Math.sin(a)+.1]);}return close(o);});
  const path=smooth([[-.6,12.4],[-1.6,15],[-1.5,18.2],[-3.4,21.4]],.9);
  const drv=e=>[strip(line,J.drive+e*2),box(-26.6-e,10.3-e,-15.2+e,17.4+e,1.4),...mouth(e)].map(W).map(p=>[p]),pat=e=>[box(-4.2-e,9.35,18.9+e,13.4+e,.7),box(16.35-e,8.4,18.85+e,10,.05),strip(path,2.3+e*2)].map(W).map(p=>[p]);
  const bed=[W(box(3.25,7,16.38,10.66,.02))],D0=polygonClipping.union(...drv(0)),D1=polygonClipping.union(...drv(.34)),P0=polygonClipping.difference(polygonClipping.union(...pat(0)),bed,D1),P1=polygonClipping.difference(polygonClipping.union(...pat(.26)),bed,D1);
  const st=S.b('stone'),pv=S.b('pave');
  fillPolys(st,polygonClipping.difference(D1,D0),.036,1.5,col('#4a4e57'));fillPolys(st,polygonClipping.difference(P1,P0),.036,1.5,col('#4a4e57'));
  fillPolys(pv,D0,.03,1.6,col('#a9b0bd'));fillPolys(pv,P0,.03,1.2,col('#b9c0cd'));
  for(const k in S.B)drapeBatch(S.B[k],{maxEdge:2});
  S.finish([]);for(const m of S.meshes)m.position.y=.03;
  // ---- planting
  const P=(k,lx,lz,t,sink=.06)=>{const [x,z]=spin(J,lx,lz);S.plant(k,x,z,t,hillY(x,z)-sink);};
  const free=(lx,lz,m=.8)=>jackieWalk(lx,lz)==null&&!line.some(q=>Math.hypot(q[0]-lx,q[1]-lz)<J.drive/2+m)&&!path.some(q=>Math.hypot(q[0]-lx,q[1]-lz)<1.2+m)&&!(lx>-27.4-m&&lx<-14.6+m&&lz>9&&lz<18+m)&&!(lx>-4.6-m&&lx<19.2+m&&lz>8&&lz<13.8+m);
  for(const s of [-1,1])for(let lx=9.8;lx<27;lx+=1.0)P(h(lx,s,41)<.8?'shrub_02':'shrub_01',s*lx,J.gate+.4+(h(lx,s,42)-.5)*.2,1.25+h(lx,s,43)*.25);      // the hedge along the road
  for(const [lx,lz,t] of [[7.4,24.6,8.4],[14.8,23.4,9.6],[20.6,16.4,8.8],[-9.4,25.2,9.2],[-13.6,11.6,7.8],[22.6,9.2,9.4]])P(h(lx,lz,44)<.5?'palm_coconut':'palm_coconut_b',lx,lz,t);
  P('jacaranda_tree',-22,24,7.2);P('oak_live',24.6,24.6,8.6);P('jacaranda_tree',17.4,20.4,5.8);
  for(let i=0;i<=6;i++){P('shrub_04',-6.2+i*.02,14.2+i*.7,.5+h(i,1,45)*.2);P('shrub_01',2.2+i*1.15,14.6+Math.sin(i*1.4)*.25,.5+h(i,2,45)*.25);}
  for(let k=4;k<line.length-5;k+=1){const [x,z]=line[k],s=k%2?1:-1,a=line[k-1],b=line[k+1],l=Math.hypot(b[0]-a[0],b[1]-a[1]),nx=-(b[1]-a[1])/l,nz=(b[0]-a[0])/l,q=[x+nx*s*(J.drive/2+.95),z+nz*s*(J.drive/2+.95)];if(q[1]<J.gate-1.4&&free(...q,.2))P(k%3?'shrub_04':'shrub_01',...q,.45+h(k,3,46)*.2);}
  // the wild hillside: thick at the sides and under the pool, kept low where the view is
  for(let i=0;i<150;i++){const lx=-41+h(i,1,47)*78,lz=-39+h(i,2,47)*62,[x,z]=spin(J,lx,lz);if(x<-1114||!free(lx,lz,1.6)||(Math.abs(lx-1.5)<19.5&&lz>-29.5))continue;const below=lz<-29,tree=h(i,3,47);if(lz>6&&Math.abs(lx)<27)continue;
    if(below&&Math.abs(lx-1)<17){if(tree<.7)P(tree<.35?'shrub_02':'shrub_04',lx,lz,.7+h(i,4,47)*.6);}
    else if(tree<.42)P(tree<.16?'palm_royal':tree<.30?'cypress_italian':'oak_live',lx,lz,(tree<.16?10:7.5)+h(i,4,47)*4);else P(tree<.7?'shrub_01':'shrub_02',lx,lz,.8+h(i,4,47)*.8);}
  // ---- the pool and the round spa
  const b=new Batch(),[px,pz]=spin(J,J.spa[0],J.spa[1]),R=J.spa[2]-.03;fillPolys(b,[[round(...J.pool,J.poolR,10).map(p=>spin(J,...p))]],J.T+J.water,1,col('#ffffff'));fillPolys(b,[[oval(px,pz,R,R,48)]],J.T+J.water+.12,1,col('#ffffff'));
  const m=waterSkin({color:0x2f9fc4,roughness:.06,opacity:.5,envMapIntensity:1.25,emissive:0x1787b8,emissiveIntensity:0}),o=new THREE.Mesh(b.geo(),m);o.name='empirewood-jackie-water';o.userData.areaFixed='empirewood';o.userData.noMerge=true;o.renderOrder=3;o.receiveShadow=true;scene.add(o);WATERS.push(m);return S;}

// ---- the pool's water: clear over the mosaic, moving ripples, the light they throw. t = seconds (update)
const TIME={value:0},NIGHT={value:0},WATERS=[];
// moving ripples on still water; web = how strong the net of light on the bottom is
export function waterSkin(o,web=.34){const m=new THREE.MeshPhysicalMaterial({metalness:0,transparent:true,depthWrite:false,...o});
  m.onBeforeCompile=s=>{s.uniforms.uT=TIME;s.vertexShader='varying vec3 vPW;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nvPW=(modelMatrix*vec4(position,1.)).xyz;');
    s.fragmentShader='uniform float uT;varying vec3 vPW;\nvec2 rip(vec2 p){vec2 g=vec2(0.);vec2 d=vec2(1.,0.);float f=1.9,a=.034,sp=1.1;for(int i=0;i<5;i++){d=mat2(.36,.93,-.93,.36)*d;float w=dot(p,d)*f+uT*sp+sin(dot(p,vec2(-d.y,d.x))*f*.37+uT*.6);g+=d*cos(w)*a;f*=1.55;a*=.82;sp*=1.17;}return g;}\n'+
      'float web(vec2 p){vec2 q=p*1.35;float c=0.;for(int i=0;i<3;i++){float k=float(i);q+=vec2(sin(q.y*1.7+uT*.7+k),cos(q.x*1.6-uT*.6+k*2.))*.55;c+=abs(sin(q.x+k)*cos(q.y-k));}return pow(1.-clamp(c/2.1,0.,1.),5.);}\n'+
      s.fragmentShader.replace('#include <normal_fragment_maps>','#include <normal_fragment_maps>\n{vec2 g=rip(vPW.xz);normal=normalize(normal+(viewMatrix*vec4(-g.x,0.,-g.y,0.)).xyz);}')
      .replace('#include <opaque_fragment>','outgoingLight+=vec3(.75,.95,1.)*web(vPW.xz)*'+(web).toFixed(2)+'*(.25+.75*clamp(dot(outgoingLight,vec3(1.)),0.,1.));\n#include <opaque_fragment>');};
  m.customProgramCacheKey=()=>'pool-water'+web;
  return m;}
function poolWater(scene,S){const b=new Batch(),ring=(r,q)=>round(...r,q,14).map(p=>spin(D,...p));
  fillPolys(b,[[ring(D.pool,D.poolR),ring(D.island,D.islandR)]],D.water,1,col('#ffffff'));
  const m=waterSkin({color:0x3fb4c6,roughness:.06,opacity:.5,envMapIntensity:1.25,emissive:0x1d9fb8,emissiveIntensity:0});
  const o=new THREE.Mesh(b.geo(),m);o.name='empirewood-pool-water';o.userData.areaFixed='empirewood';o.userData.noMerge=true;o.renderOrder=3;o.receiveShadow=true;scene.add(o);return o;}
export function tickPools(t,night,S){TIME.value=t%3600;if(S&&S.water)S.water.material.emissiveIntensity=night*.55;for(const m of WATERS)m.emissiveIntensity=night*.55;}
