// Mirror Lake, behind S.T.E.P.H.A.N.I.E.'s land (hills.js LAKE: its outline and bed are the ground itself). Here: the water, the pebble strand,
// the reeds standing in the shallows, the lily pads, the trees and shrubs round it. The boulders are front pieces (lakeRocks).
import * as THREE from 'three';
import {LAKE,lakeEdge,lakeIn,hillY,hillNormal} from './hills.js';
import {waterSkin} from './hillsHomes.js';
import {surface} from './pbr.js';
import {hash,plantFixed} from './trees.js';
const PI=Math.PI,N=168,AREA='empirewood';
// which stretch of the shore is what: her garden and jetty side (north) is kept open, the rest is wild
export const lakeWild=a=>{const n=Math.cos(a+PI/2);return n>.72?0:n>.5?(.72-n)/.22:1;};
const mesh=(scene,P,N3,U,I,C,mat,name)=>{const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(P,3));g.setAttribute('normal',new THREE.Float32BufferAttribute(N3,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(U,2));
  if(C)g.setAttribute('color',new THREE.Float32BufferAttribute(C,3));g.setIndex(I);const m=new THREE.Mesh(g,mat);m.name=AREA+'-'+name;m.userData.areaFixed=AREA;m.receiveShadow=true;scene.add(m);return m;};
// reeds standing at the spots [x,z]; yAt(x,z) = the bottom there (lakeside.js uses these two as well)
export function reedBed(scene,area,spots,yAt){
  // ---- reeds: each a bent, tapering blade folded down its middle; stands of them, thickest in the coves
  {const P=[],Q=[],I=[],C=[],S=5;for(let b=0;b<9;b++){const a=hash(b,1,51)*6.28,r=hash(b,2,51)*.16,h=.85+hash(b,3,51)*.75,lean=.1+hash(b,4,51)*.34,w=.009+hash(b,5,51)*.007,x0=Math.cos(a)*r,z0=Math.sin(a)*r,d=a+hash(b,6,51)-.5,cx=Math.cos(d),cz=Math.sin(d);
      for(let s=0;s<=S;s++){const t=s/S,o=lean*h*t*t,ww=w*(1-t*.92),x=x0+cx*o,z=z0+cz*o,y=h*t*(1-.14*lean*t);const g=.55+.45*t;for(const k of [-1,0,1]){P.push(x-cz*ww*k+(k?0:cx*ww*.6),y,z+cx*ww*k+(k?0:cz*ww*.6));Q.push(cx*.5-cz*k*.5,.45,cz*.5+cx*k*.5);C.push(.52*g+.1*t,.6*g,.26*g);}}
      const o=P.length/3-(S+1)*3;for(let s=0;s<S;s++)for(let k=0;k<2;k++){const q=o+s*3+k;I.push(q,q+1,q+3,q+1,q+4,q+3);}
      // some carry a seed head: a soft spindle, brown
      if(b%3===0){const c=P.length/3,hx=x0+cx*lean*h*.86,hz=z0+cz*lean*h*.86,hy=h*.94,R=[.004,.013,.016,.015,.011,.003];R.forEach((rr,i)=>{for(let k=0;k<7;k++){const q=k/7*6.283;P.push(hx+Math.cos(q)*rr+cx*i*.004,hy+i*.032,hz+Math.sin(q)*rr+cz*i*.004);Q.push(Math.cos(q),.1,Math.sin(q));C.push(.3,.17,.08);}});for(let i=0;i<R.length-1;i++)for(let k=0;k<7;k++){const u=c+i*7+k,v=c+i*7+(k+1)%7;I.push(u,u+7,v,v,u+7,v+7);}}}
    const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(P,3));g.setAttribute('normal',new THREE.Float32BufferAttribute(Q,3));g.setAttribute('color',new THREE.Float32BufferAttribute(C,3));g.setIndex(I);g.normalizeNormals();
    const m=new THREE.InstancedMesh(g,new THREE.MeshStandardMaterial({vertexColors:true,roughness:.75,side:THREE.DoubleSide}),spots.length),M=new THREE.Matrix4(),q=new THREE.Quaternion(),up=new THREE.Vector3(0,1,0);
    spots.forEach(([x,z],i)=>{const s=.8+hash(i,10,53)*.75;q.setFromAxisAngle(up,hash(i,11,53)*6.28);m.setMatrixAt(i,M.compose(new THREE.Vector3(x,yAt(x,z)-.03,z),q,new THREE.Vector3(s,s,s)));});
    m.name=area+'-lake-reeds';m.userData.areaFixed=area;m.castShadow=true;m.receiveShadow=true;m.computeBoundingSphere();scene.add(m);return spots.length;}}
// lily pads [x,z,radius] and flowers [x,z,size] on water at height `water`
export function lilyPads(scene,area,water,L,B){
  // ---- lily pads: a leaf with its notch, the rim lifted and wavy; a few open flowers
  {const P=[0,.004,0],Q=[0,1,0],C=[.25,.4,.17],I=[],K=22;for(const [r,y] of [[.55,.004],[1,.028]])for(let k=0;k<=K;k++){const a=.2+k/K*(2*PI-.4),e=r===1?1+.03*Math.sin(a*9):1;P.push(Math.cos(a)*r*e,y+(r===1?.012*Math.sin(a*6):0),Math.sin(a)*r*e);Q.push(0,1,0);const s=r===1?.8:1.05;C.push(.24*s,.42*s,.17*s);}
    for(let k=0;k<K;k++){I.push(0,2+k,1+k);const a=1+k,b=a+K+1;I.push(a,a+1,b,a+1,b+1,b);}
    const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(P,3));g.setAttribute('normal',new THREE.Float32BufferAttribute(Q,3));g.setAttribute('color',new THREE.Float32BufferAttribute(C,3));g.setIndex(I);g.computeVertexNormals();
    const F=[],FI=[],FC=[];for(const [n,r,t,c] of [[9,.17,.35,[.97,.72,.82]],[8,.13,.85,[1,.86,.92]],[6,.075,1.25,[1,.95,.75]]])for(let k=0;k<n;k++){const a=k/n*6.283+t,o=F.length/3;for(const [u,w,y] of [[0,0,0],[.5,1,.1],[.5,-1,.1],[1,0,0],[.5,0,-.03]]){const l=u*r,h=l*Math.sin(t)+y*.12,f=l*Math.cos(t);F.push(Math.cos(a)*f-Math.sin(a)*w*r*.24,.03+h,Math.sin(a)*f+Math.cos(a)*w*r*.24);FC.push(...c);}FI.push(o,o+1,o+4,o,o+4,o+2,o+4,o+1,o+3,o+4,o+3,o+2);}
    const fg=new THREE.BufferGeometry();fg.setAttribute('position',new THREE.Float32BufferAttribute(F,3));fg.setAttribute('color',new THREE.Float32BufferAttribute(FC,3));fg.setIndex(FI);fg.computeVertexNormals();
    const M=new THREE.Matrix4(),q=new THREE.Quaternion(),up=new THREE.Vector3(0,1,0),make=(geo,list,name,y)=>{const m=new THREE.InstancedMesh(geo,new THREE.MeshStandardMaterial({vertexColors:true,roughness:.45,side:THREE.DoubleSide}),Math.max(1,list.length));m.count=list.length;list.forEach(([x,z,s],i)=>{q.setFromAxisAngle(up,hash(i,3,67)*6.28);m.setMatrixAt(i,M.compose(new THREE.Vector3(x,water+y,z),q,new THREE.Vector3(s,s,s)));});m.name=area+'-'+name;m.userData.areaFixed=area;m.receiveShadow=true;m.renderOrder=4;m.computeBoundingSphere();scene.add(m);};
    make(g,L,'lake-lilies',.006);make(fg,B,'lake-flowers',.01);return L.length;}}
export function buildLake(scene){const out={reeds:0,pads:0,plants:0};
  // ---- the water: a fan to the shoreline, a hand past it so the bank cuts it and no edge shows
  {const P=[LAKE.x,LAKE.water,LAKE.z],Q=[0,1,0],U=[0,0],I=[];for(let i=0;i<N;i++){const [x,z]=lakeEdge(i/N*2*PI,.9);P.push(x,LAKE.water,z);Q.push(0,1,0);U.push((x-LAKE.x)/3,(z-LAKE.z)/3);I.push(0,1+(i+1)%N,1+i);}
    const w=mesh(scene,P,Q,U,I,null,waterSkin({color:0x2c5a5a,roughness:.09,opacity:.8,envMapIntensity:1.15},.1),'lake-water');w.userData.noMerge=true;w.renderOrder=3;out.water=w;}
  // ---- the strand: pebbles from the grass down under the water, its width wandering, darker where it is wet
  {const D=[4.6,3.4,2.2,1.2,.5,0,-.8,-2,-3.6,-6],P=[],Q=[],U=[],C=[],I=[],n=[0,1,0];
    for(let i=0;i<=N;i++){const a=i/N*2*PI,k=.55+.6*hash(Math.floor(i%N/4),3,41)*.5+.28*Math.sin(a*7+1)*.5;D.forEach((d,j)=>{const [x,z]=lakeEdge(a,d>0?d*k:d);hillNormal(x,z,n);P.push(x,hillY(x,z)+(j===0?-.03:.05),z);Q.push(...n);U.push(x/2.4,z/2.4);const c=d>1?1:d>-.1?.72:.5;C.push(c,c*.98,c*.93);});}
    const m=D.length;for(let i=0;i<N;i++)for(let j=0;j<m-1;j++){const a=i*m+j,b=a+m;I.push(a,b,a+1,b,b+1,a+1);}
    const g=surface('gravel',{envMapIntensity:.4});g.vertexColors=true;g.side=THREE.DoubleSide;mesh(scene,P,Q,U,I,C,g,'lake-strand');}
  {const spots=[];for(let i=0;i<1500;i++){const a=hash(i,7,52)*2*PI,cove=.5+.5*Math.sin(a*5+.8)*Math.sin(a*2.3+2);if(hash(i,8,52)>lakeWild(a)*cove*1.25)continue;const [x,z]=lakeEdge(a,.5-hash(i,9,52)**1.4*3.4);spots.push([x,z]);}out.reeds=reedBed(scene,AREA,spots,hillY);}
  {const L=[],B=[];for(let c=0;c<9;c++){const a=hash(c,1,61)*2*PI;if(lakeWild(a)<.6)continue;for(let i=0;i<26;i++){const [x,z]=lakeEdge(a+(hash(c,i,62)-.5)*.34,-3.2-hash(c,i,63)*4.6),r=.16+hash(c,i,64)*.2;if(L.some(q=>Math.hypot(q[0]-x,q[1]-z)<(q[2]+r)*.93))continue;L.push([x,z,r]);if(hash(c,i,65)<.16)B.push([x+r*.4,z,.8+hash(c,i,66)*.6]);}}out.pads=lilyPads(scene,AREA,LAKE.water,L,B);}
  // ---- what stands round it
  for(let i=0;i<64;i++){const a=(i+hash(i,1,71)*.8)/64*2*PI,w=lakeWild(a);if(hash(i,2,71)>w*.8)continue;const [x,z]=lakeEdge(a,7+hash(i,3,71)*11),t=hash(i,4,71);plantFixed(AREA,t<.4?'oak_live':t<.75?'tree_small_02':'pine_stone',x,z,t<.4?9+hash(i,5,71)*4:t<.75?6+hash(i,5,71)*3:10+hash(i,5,71)*4,hillY(x,z)-.1);out.plants++;}
  for(let i=0;i<120;i++){const a=(i+hash(i,1,72)*.8)/120*2*PI;if(hash(i,2,72)>lakeWild(a)*.75)continue;const [x,z]=lakeEdge(a,4.2+hash(i,3,72)*4);plantFixed(AREA,['shrub_01','shrub_02','shrub_04'][Math.floor(hash(i,4,72)*3)],x,z,.8+hash(i,5,72)*1.3,hillY(x,z)-.08);out.plants++;}
  return out;}
// boulders along the wild shore, half sunk, for fronts.js
export function lakeRocks(){const o=[];for(let i=0;i<46;i++){const a=hash(i,1,81)*2*PI;if(lakeWild(a)<.5)continue;const s=.3+hash(i,2,81)**2*1.05,[x,z]=lakeEdge(a,(hash(i,3,81)-.45)*3.6);o.push({id:'lat_rock',x,y:hillY(x,z)-.3*s,z,yaw:hash(i,4,81)*6.28,s,area:AREA});}return o;}
