// Empire Bay (bayPlan.js has the shoreline): the water 2.4 m below the quay, the quay's wall of sheet piles under its concrete cap, rock
// slopes along the natural shore, and across the water Gotham's towers in the haze, until Gotham itself is built.
import * as THREE from 'three';
import {Batch,col} from './util.js';import {surface} from './pbr.js';import {hash} from './trees.js';import {fillPolys} from './roadmesh.js';
import {BAY,SHORES,QUAY,WATER_Y,RIVER_END} from './bayPlan.js';
const W=col('#ffffff');
export function buildBay(scene,waterTex,waterMat,mats){const out={meshes:[]};const add=(m,name,fixed)=>{m.name=name;if(fixed)m.userData.areaFixed=fixed;else m.userData.areaShared=true;m.receiveShadow=true;scene.add(m);out.meshes.push(m);return m;};
  // the water: one sheet, its waves counted in metres, sliding with the river's
  {const b=new Batch();fillPolys(b,[[BAY]],0,18,W);const t=waterTex.clone();t.wrapS=t.wrapT=THREE.RepeatWrapping;t.repeat.set(1,1);t.needsUpdate=true;out.tex=t;const m=waterMat.clone();m.map=t;m.vertexColors=false;m.color=col('#7fb4cc');const g=b.geo();const o=add(new THREE.Mesh(g,m),'bay-water');o.position.y=WATER_Y;out.water=o;}
  // the quay: a cap beam, then interlocked steel piles, rust-red at the tide line and green under it
  {const cap=new Batch(),pile=new Batch(),{x0,x1,z}=QUAY,c=col('#d3cfc4'),dk=col('#8d897f');const y1=-1.15,zz=z+.35;
    cap.quad([x0,y1,zz],[x1,y1,zz],[x1,.012,zz],[x0,.012,zz],0,0,1,0,0,(x1-x0)/2.4,.5,dk,c);cap.quad([x0,.012,zz],[x1,.012,zz],[x1,.012,z-1.7],[x0,.012,z-1.7],0,1,0,0,0,(x1-x0)/2.4,.85,c);cap.quad([x0,y1,z-.3],[x1,y1,z-.3],[x1,y1,zz],[x0,y1,zz],0,-1,0,0,0,40,.3,dk);
    const st=col('#5b4f49'),rs=col('#7a4a33'),gr=col('#39443a'),S=[[0,0],[.42,0],[.6,-.36],[1.02,-.36],[1.2,0]];
    for(let x=x0;x<x1;x+=1.2)for(let i=0;i<4;i++){const a=S[i],d=S[i+1],l=Math.hypot(d[0]-a[0],d[1]-a[1]),nx=-(d[1]-a[1])/l,nz=(d[0]-a[0])/l;for(const [u,v,p,q] of [[-2.1,y1,rs,st],[-4.6,-2.1,gr,rs]])pile.quad([x+a[0],u,z+.05+a[1]],[x+d[0],u,z+.05+d[1]],[x+d[0],v,z+.05+d[1]],[x+a[0],v,z+.05+a[1]],nx,0,nz,0,0,.3,.5,p,q);}
    const cm=surface('concrete',{envMapIntensity:.35});add(new THREE.Mesh(cap.geo(),cm),'quay-cap','port');add(new THREE.Mesh(pile.geo(),new THREE.MeshStandardMaterial({vertexColors:true,roughness:.7,metalness:.35})),'quay-piles','port');}
  // natural shore: grass lip, broken stone down into the water
  {const P=[],U=[],C=[],I=[],T=new THREE.Color(),peb=col('#b3aa99'),wet=col('#4c4a42'),sod=col('#8a8a66');
    for(const L of SHORES){let s=0,area=0;const base=P.length/3;L.forEach((p,i)=>{const a=L[Math.max(0,i-1)],b=L[Math.min(L.length-1,i+1)],l=Math.hypot(b[0]-a[0],b[1]-a[1])||1,nx=-(b[1]-a[1])/l,nz=(b[0]-a[0])/l;if(i)s+=Math.hypot(p[0]-L[i-1][0],p[1]-L[i-1][1]);   // BAY runs clockwise on the map (z down): the water is on the right hand, +n
        [[-1.6,.06],[.1,.1],[1.5,-.7],[3.3,-1.75],[5.2,-2.6],[8,-4.2]].forEach(([o,y],j)=>{const j1=j>0&&j<5?(hash(i,j,11)-.5)*.7:0,j2=j>1&&j<5?(hash(i,j,12)-.5)*.55:0;P.push(p[0]+nx*(o+j1),y+j2,p[1]+nz*(o+j1));U.push(s/2.6,o/2.6);T.copy(j<1?sod:peb).lerp(wet,j<3?0:j<4?.6:1).multiplyScalar(.82+hash(i,j,13)*.3);C.push(T.r,T.g,T.b);});
        if(i)for(let j=0;j<5;j++){const q=base+(i-1)*6+j;I.push(q,q+6,q+1,q+1,q+6,q+7);}});}
    for(let t=0;t<I.length;t+=3){const a=I[t]*3,b=I[t+1]*3,c=I[t+2]*3;if((P[b+2]-P[a+2])*(P[c]-P[a])-(P[b]-P[a])*(P[c+2]-P[a+2])<0){const q=I[t+1];I[t+1]=I[t+2];I[t+2]=q;}}
    const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(P,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(U,2));g.setAttribute('color',new THREE.Float32BufferAttribute(C,3));g.setIndex(I);g.computeVertexNormals();add(new THREE.Mesh(g,surface('gravel',{envMapIntensity:.3})),'bay-shore');}
  gotham(add,mats);return out;}
// boulders along the shore near the port, for fronts.js
export function bayRocks(){const o=[];SHORES.forEach((L,n)=>L.forEach((p,i)=>{if(p[0]<840||p[0]>1330||p[1]>460)return;const a=L[Math.max(0,i-1)],b=L[Math.min(L.length-1,i+1)],l=Math.hypot(b[0]-a[0],b[1]-a[1])||1,nx=-(b[1]-a[1])/l,nz=(b[0]-a[0])/l;
    for(let k=0;k<5;k++){const d=.4+hash(i,k,21+n)*4.6,t=(hash(i,k,23)-.5)*5,s=.45+hash(i,k,25)**2*1.1;o.push({id:hash(i,k,26)<.5?'lat_rock':'lat_rock_b',x:p[0]+nx*d+nz*t,y:-.62*d-.35*s,z:p[1]+nz*d-nx*t,yaw:hash(i,k,27)*6.28,s,area:'port'});}}));return o;}
// Gotham from across the bay: stepped towers with setbacks, corner buttresses, steep roofs and spires, crowded on the far shore
function gotham(add,mats){const S=new Batch(),R=new Batch(),r=k=>hash(k,7,61);const tint=['#6a6f7c','#5d6270','#777a80','#625a58','#4f5563'];
  const wall=(x,z,w,d,y0,y1,c)=>{const q=(a,b,nx,nz,l)=>S.quad([a[0],y0,a[1]],[b[0],y0,b[1]],[b[0],y1,b[1]],[a[0],y1,a[1]],nx,0,nz,0,y0/14.4,l/14.4,y1/14.4,c);q([x-w,z+d],[x+w,z+d],0,1,2*w);q([x+w,z-d],[x-w,z-d],0,-1,2*w);q([x+w,z+d],[x+w,z-d],1,0,2*d);q([x-w,z-d],[x-w,z+d],-1,0,2*d);R.quad([x-w,y1,z+d],[x+w,y1,z+d],[x+w,y1,z-d],[x-w,y1,z-d],0,1,0,0,0,w,d,c);};
  const spire=(x,z,w,y0,h,c)=>{const n=w/Math.hypot(w,h),m=h/Math.hypot(w,h);for(const [a,b,nx,nz] of [[[-w,w],[w,w],0,1],[[w,w],[w,-w],1,0],[[w,-w],[-w,-w],0,-1],[[-w,-w],[-w,w],-1,0]])R.quad([x+a[0],y0,z+a[1]],[x+b[0],y0,z+b[1]],[x,y0+h,z],[x,y0+h,z],nx*m,n,nz*m,0,0,1,1,c);};
  let n=0;for(let i=0;i<190;i++){const a=r(i),x=1700+r(i+400)*560,z=330+a*880,core=Math.exp(-(((z-720)/230)**2)-(((x-1930)/170)**2)),h=(26+r(i+800)*46)+core*(90+r(i+900)*170);if(x<1800||z<860&&x<2076&&z>780||z>786&&x<2100)continue;n++;
    const c=col(tint[i%5]),w0=9+r(i+1000)*9,d0=9+r(i+1100)*9;let y=0,w=w0,d=d0;const k=h>120?4:h>70?3:h>45?2:1;for(let s=0;s<k;s++){const y1=h*[[1],[.62,1],[.5,.8,1],[.42,.68,.88,1]][k-1][s];wall(x,z,w,d,y,y1,c);if(k>1)for(const sx of [-1,1])for(const sz of [-1,1]){const px=x+sx*(w-.6),pz=z+sz*(d-.6);wall(px,pz,1.3,1.3,y,y1+5,c);spire(px,pz,1.5,y1+5,8,c);}y=y1;w*=.74;d*=.74;}
    if(r(i+1200)<.62){const q=Math.min(w,d);spire(x,z,q*1.1,y,12+r(i+1300)*(h>110?52:18),c);}}
  if(mats&&mats.concrete){add(new THREE.Mesh(S.geo(),mats.concrete),'gotham-far','port');add(new THREE.Mesh(R.geo(),mats.roof),'gotham-far-roofs','port');}return n;}
void RIVER_END;
