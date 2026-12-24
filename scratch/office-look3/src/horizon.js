// What you see far off (owner, 2026-12-23, Jackie's house: "have a great view of the distance and see the city in the distance"; "hollywood rich beverly hills vibe… not the actual mountains"):
//   - the hills next door, green and gold, an estate with its palms and cypresses on each (hillsAround.js), and behind them the low hazy line of hills on the map (RIDGES);
//   - downtown from outside it: an area hides its neighbours (areas.js), so the towers' own walls are drawn again, from the same geometry, when he is elsewhere;
//   - the air: Miami's haze lies low. The higher he stands the further he sees (sky.js multiplies its fog by sky.air).
import * as THREE from 'three';import {addField} from './land.js';
import {RIDGES} from './worldPlan.js';import {AREAS,DRAWN} from './areas.js';import {surface} from './pbr.js';import {hash,plantFixed} from './trees.js';
import {sm,noise,peakY,aroundY,AROUND,ESTATES,LANES,LANE_W,laneAt} from './hillsAround.js';
const C=h=>new THREE.Color(h),SCRUB=C('#4d6038'),SCRUB2=C('#6b7746'),GOLD=C('#b3a468'),DRY=C('#e6dcae'),LUSH=C('#c3d6a9'),WOOD=C('#a5ba8c');
// the far line goes down before it reaches a place with land of its own: it came up through a farmyard in Latveria (2026-12-24)
const LOTS=Object.entries(AREAS).filter(([k])=>k!=='empirewood').map(([,a])=>a.box),clear=(x,z)=>{let k=1;for(const [a,b,c,d] of LOTS){const q=Math.hypot(Math.max(a-x,0,x-c),Math.max(b-z,0,z-d));if(q<190)k=Math.min(k,sm(40,190,q));}return k;},farY=(r,x,z)=>{const y=peakY(r,x,z);return y<=-2.9?y:-3+(y+3)*clear(x,z);};
const boxOf=r=>{const f=(k,s)=>s*Math.max(...r.line.map(q=>s*q[k]))+s*r.w*1.5;return [f(0,-1),f(1,-1),f(0,1),f(1,1)];};
// a height field as a mesh. tint(colour, x, z, y, steepness)
function field(Yf,[x0,z0,x1,z1],cell,tint){const nx=Math.ceil((x1-x0)/cell),nz=Math.ceil((z1-z0)/cell),id=new Int32Array((nx+1)*(nz+1)).fill(-1),P=[],N=[],K=[],I=[],U=[],Y=new Float32Array((nx+1)*(nz+1)),t=new THREE.Color();
  for(let j=0;j<=nz;j++)for(let i=0;i<=nx;i++)Y[j*(nx+1)+i]=Yf(x0+i*cell,z0+j*cell);
  const at=(i,j)=>Y[Math.max(0,Math.min(nz,j))*(nx+1)+Math.max(0,Math.min(nx,i))];
  const vert=(i,j)=>{const q=j*(nx+1)+i;if(id[q]>=0)return id[q];const x=x0+i*cell,z=z0+j*cell,y=Y[q],gx=(at(i+1,j)-at(i-1,j))/(2*cell),gz=(at(i,j+1)-at(i,j-1))/(2*cell),l=Math.hypot(gx,1,gz);
    tint(t,x,z,y,1-1/l);P.push(x,y,z);U.push(x/4,-z/4);N.push(-gx/l,1/l,-gz/l);K.push(t.r,t.g,t.b);return id[q]=P.length/3-1;};
  for(let j=0;j<nz;j++)for(let i=0;i<nx;i++){if(Math.max(at(i,j),at(i+1,j),at(i,j+1),at(i+1,j+1))<=-2.9)continue;const a=vert(i,j),b=vert(i+1,j),c=vert(i,j+1),d=vert(i+1,j+1);if((i+j)%2)I.push(a,c,b,b,c,d);else I.push(a,c,d,a,d,b);}
  addField({x0,z0,cx:cell,cz:cell,nx,nz,Y,alt:true});
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(P,3));g.setAttribute('normal',new THREE.Float32BufferAttribute(N,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(U,2));g.setAttribute('color',new THREE.Float32BufferAttribute(K,3));g.setIndex(I);g.computeBoundingSphere();return g;}
// brush and dry grass finer than the mesh, drawn in the shader; the air between takes less of a far hill than of a street
function skin(){const m=new THREE.MeshStandardMaterial({vertexColors:true,roughness:1,metalness:0,envMapIntensity:.35});m.onBeforeCompile=s=>{
    s.vertexShader=s.vertexShader.replace('#include <common>','#include <common>\nvarying vec3 vW;').replace('#include <begin_vertex>','#include <begin_vertex>\nvW=position;');
    s.fragmentShader=s.fragmentShader.replace('#include <common>',`#include <common>
varying vec3 vW;float h2(vec2 p){p=fract(p*vec2(.1031,.1030));p+=dot(p,p.yx+33.33);return fract((p.x+p.y)*p.x);}
float n2(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h2(i),h2(i+vec2(1,0)),f.x),mix(h2(i+vec2(0,1)),h2(i+vec2(1,1)),f.x),f.y);}`)
      .replace('#include <color_fragment>',`#include <color_fragment>
{vec2 q=vW.xz+vW.y*.6;float a=n2(q/6.),b=n2(q/15.+7.);diffuseColor.rgb*=.62+.42*a+.34*b;}`)
      .replace('#include <fog_fragment>',`#ifdef USE_FOG
float fd=fogDensity*.62;float fogFactor=min(.88,1.-exp(-fd*fd*vFogDepth*vFogDepth));gl_FragColor.rgb=mix(gl_FragColor.rgb,fogColor,fogFactor);
#endif`);};m.customProgramCacheKey=()=>'far-hills';return m;}
export class Horizon{
  constructor(scene,world,{low=false}={}){const root=this.root=new THREE.Group();root.name='horizon';root.userData.areaShared=true;root.userData.noMerge=true;const mat=skin(),keep=m=>{m.userData.areaShared=true;m.userData.noMerge=true;root.add(m);return m;};
    this.far=RIDGES.map((r,i)=>{const m=new THREE.Mesh(field((x,z)=>farY(r,x,z),boxOf(r),(i?14:11)*(low?1.5:1),(t,x,z,y,s)=>{t.copy(SCRUB).lerp(SCRUB2,noise(x/19,z/19)).lerp(GOLD,sm(.42,.75,noise(x/70,z/70))*(1-sm(.05,.2,s)*.6)*.7);}),mat);m.name='far-hills-'+i;return keep(m);});
    // the hills next door, in the same grass as the area's own edges (landscape.js), burnt gold on the crowns, lawns round the houses
    const g0=surface('grass'),gm=g0.map?g0:new THREE.MeshStandardMaterial({vertexColors:true,roughness:1,metalness:0,envMapIntensity:.3});
    const near=keep(new THREE.Mesh(field(aroundY,AROUND,low?8:6,(t,x,z,y)=>{t.copy(LUSH).lerp(DRY,sm(.45,.72,noise(x/58,z/58)*.7+y/130)).lerp(WOOD,sm(.55,.8,noise(x/33+3,z/33))*.8);for(const e of ESTATES){const d=Math.hypot(x-e.x,z-e.z);if(d<44)t.lerp(LUSH,1-sm(28,44,d));}}),gm));near.name='hills-around';near.receiveShadow=true;
    // the lanes between the drives: a strip of worn asphalt with a pale verge either side, laid on the land cut for it
    {const P=[],K=[],U=[],I=[],S=[[-3.3,-.5,.36,.31,.22],[-2.75,.13,.50,.45,.35],[-LANE_W,.17,.50,.45,.35],[-LANE_W,.175,.115,.115,.12],[0,.21,.14,.14,.142],[LANE_W,.175,.115,.115,.12],[LANE_W,.17,.50,.45,.35],[2.75,.13,.50,.45,.35],[3.3,-.5,.36,.31,.22]];
      for(const l of LANES){let u=0;l.forEach((p,k)=>{const a=l[Math.max(0,k-1)],b=l[Math.min(l.length-1,k+1)],m=Math.hypot(b[0]-a[0],b[2]-a[2])||1,nx=-(b[2]-a[2])/m,nz=(b[0]-a[0])/m,o=P.length/3;if(k)u+=Math.hypot(p[0]-l[k-1][0],p[2]-l[k-1][2]);
        for(const [w,h,r,g,c] of S){P.push(p[0]+nx*w,p[1]+h,p[2]+nz*w);K.push(r,g,c);U.push(w/4,u/4);}if(k)for(let q=0;q<S.length-1;q++){const A=o-S.length+q;I.push(A,A+1,o+q,A+1,o+q+1,o+q);}});}
      const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(P,3));g.setAttribute('color',new THREE.Float32BufferAttribute(K,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(U,2));g.setIndex(I);g.computeVertexNormals();
      const m=keep(new THREE.Mesh(g,new THREE.MeshStandardMaterial({vertexColors:true,roughness:.95,metalness:0,envMapIntensity:.3,side:THREE.DoubleSide})));m.name='hill-lanes';m.receiveShadow=true;}
    // round each house a ring of palms and cypresses, over the rest loose oaks and jacarandas
    this.trees=0;const P=(k,x,z,t)=>{const y=aroundY(x,z);if(y>1&&laneAt(x,z)[0]>5&&plantFixed('empirewood',k,x,z,t,y-.3))this.trees++;};
    ESTATES.forEach((e,n)=>{for(let i=0;i<17;i++){const a=i/17*6.283+hash(n,i,21)*.25,d=29+hash(n,i,22)*9,off=Math.abs(Math.sin(a-Math.PI/2+e.yaw));if(off<.55||laneAt(e.x+Math.cos(a)*d,e.z+Math.sin(a)*d)[0]<5)continue;P(i%3===0?'palm_royal':i%3===1?'cypress_italian':hash(n,i,24)<.6?'palm_coconut':'jacaranda_tree',e.x+Math.cos(a)*d,e.z+Math.sin(a)*d,(i%3===2?7:10.5)+hash(n,i,23)*3.5);}});
    for(let gx=AROUND[0];gx<AROUND[2];gx+=15)for(let gz=AROUND[1];gz<AROUND[3];gz+=15){const x=gx+hash(gx,gz,5)*13,z=gz+hash(gx,gz,6)*13;if(x<-1480||x>-680||z<-1560||noise(x/60+8,z/60)+hash(gx,gz,7)*.25<.66||ESTATES.some(e=>Math.hypot(x-e.x,z-e.z)<44)||laneAt(x,z)[0]<6)continue;
      const k=hash(gx,gz,8);P(k<.5?'oak_live':k<.72?'cypress_italian':k<.86?'palm_royal':'jacaranda_tree',x,z,8+hash(gx,gz,9)*4.5);}
    // downtown and Midtown's own walls and roofs (world.js, before the areas are split: the arrays are shared, not copied)
    const sky=this.town=new THREE.Group();sky.name='far-downtown';sky.userData.areaShared=true;sky.visible=false;root.add(sky);
    for(const o of world.farTown||[]){const c=new THREE.Mesh(o.geometry,o.material);c.matrixAutoUpdate=false;o.updateWorldMatrix(true,false);c.matrix.copy(o.matrixWorld);c.name='far:'+o.name;c.userData.areaShared=true;c.userData.noMerge=true;sky.add(c);}
    scene.add(root);}
  setArea(a){this.town.visible=!!a&&!DRAWN.has('city')&&!DRAWN.has('midtown');}
  // how clear the air is at this height: 1 on the street, about a third of the haze up on the hills
  air(y){return 1-.80*sm(14,52,y);}
}
