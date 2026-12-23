// What you see far off (owner, 2026-12-23, Jackie's house: "have a great view of the distance and see the city in the distance, mountains and all"):
//   - the mountains: worldPlan.js RIDGES, until now only on the phone's map, as real ranges: ridged peaks, gullies, forest up to the tree line, rock, snow;
//   - downtown from outside it: an area hides its neighbours (areas.js), so the towers' own walls are drawn again, from the same geometry, when he is elsewhere;
//   - the air: Miami's haze lies low. The higher he stands the further he sees (sky.js multiplies its fog by sky.air).
import * as THREE from 'three';
import {RIDGES} from './worldPlan.js';import {riverDist} from './river.js';import {wayDist} from './highways.js';
const sm=(a,b,v)=>{const t=Math.max(0,Math.min(1,(v-a)/(b-a)));return t*t*(3-2*t);};
const hs=(i,j)=>{let h=Math.imul(i|0,374761393)^Math.imul(j|0,668265263);h=Math.imul(h^(h>>>13),1274126177);return ((h^(h>>>16))>>>0)/4294967296;};
const noise=(x,z)=>{const i=Math.floor(x),j=Math.floor(z),u=sm(0,1,x-i),v=sm(0,1,z-j);return (hs(i,j)*(1-u)+hs(i+1,j)*u)*(1-v)+(hs(i,j+1)*(1-u)+hs(i+1,j+1)*u)*v;};
const near=(L,x,z)=>{let best=1e9;for(let i=1;i<L.length;i++){const [ax,az]=L[i-1],[bx,bz]=L[i],dx=bx-ax,dz=bz-az,t=Math.max(0,Math.min(1,((x-ax)*dx+(z-az)*dz)/(dx*dx+dz*dz)));best=Math.min(best,Math.hypot(x-ax-dx*t,z-az-dz*t));}return best;};
// the height of range r at a point: sharp crests (ridged noise in five sizes, each finer one stronger where the last stood high), sinking to its feet
export function peakY(r,x,z){const wx=x+70*(noise(x/210,z/210)-.5),wz=z+70*(noise(x/210+9,z/210+4)-.5),d=near(r.line,wx,wz),W=r.w*1.35;if(d>=W)return -3;
  let a=0,f=1/250,amp=.5,w=1;for(let k=0;k<5;k++){let n=1-Math.abs(2*noise(wx*f+k*17.3,wz*f-k*9.1)-1);n*=n*w;w=Math.min(1,n*1.9);a+=n*amp;amp*=.5;f*=2.07;}
  const body=Math.pow(1-d/W,1.15),open=sm(16,150,riverDist(x,z))*sm(10,58,wayDist(x,z));return -3+(body*(150+330*a)+a*34*sm(0,.25,body))*open*(r.h||1);}
const C=h=>new THREE.Color(h),WOOD=C('#3f5a34'),WOOD2=C('#5b7341'),MEAD=C('#8b9a5c'),ROCK=C('#8a8178'),ROCK2=C('#6d6762'),SNOW=C('#f3f6fb');
function range(r,cell){const xs=r.line.map(q=>q[0]),zs=r.line.map(q=>q[1]),m=r.w*1.5,x0=Math.min(...xs)-m,x1=Math.max(...xs)+m,z0=Math.min(...zs)-m,z1=Math.max(...zs)+m,nx=Math.ceil((x1-x0)/cell),nz=Math.ceil((z1-z0)/cell),id=new Int32Array((nx+1)*(nz+1)).fill(-1),P=[],N=[],K=[],I=[],Y=new Float32Array((nx+1)*(nz+1)),t=new THREE.Color();
  for(let j=0;j<=nz;j++)for(let i=0;i<=nx;i++)Y[j*(nx+1)+i]=peakY(r,x0+i*cell,z0+j*cell);
  const at=(i,j)=>Y[Math.max(0,Math.min(nz,j))*(nx+1)+Math.max(0,Math.min(nx,i))];
  const vert=(i,j)=>{const q=j*(nx+1)+i;if(id[q]>=0)return id[q];const x=x0+i*cell,z=z0+j*cell,y=Y[q],gx=(at(i+1,j)-at(i-1,j))/(2*cell),gz=(at(i,j+1)-at(i,j-1))/(2*cell),l=Math.hypot(gx,1,gz),steep=1-1/l,n=noise(x/34,z/34),n2=noise(x/11+5,z/11);
    t.copy(WOOD).lerp(WOOD2,n2).lerp(MEAD,sm(.62,.8,n)*.7).lerp(n2<.5?ROCK:ROCK2,sm(.2,.36,steep+(n-.5)*.12)*.85).lerp(ROCK,sm(150,215,y+n*40)).lerp(SNOW,sm(190,240,y+n*44)*(1-sm(.36,.52,steep)*.75));
    P.push(x,y,z);N.push(-gx/l,1/l,-gz/l);K.push(t.r,t.g,t.b);return id[q]=P.length/3-1;};
  for(let j=0;j<nz;j++)for(let i=0;i<nx;i++){if(Math.max(at(i,j),at(i+1,j),at(i,j+1),at(i+1,j+1))<=-2.9)continue;const a=vert(i,j),b=vert(i+1,j),c=vert(i,j+1),d=vert(i+1,j+1);if((i+j)%2)I.push(a,c,b,b,c,d);else I.push(a,c,d,a,d,b);}
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(P,3));g.setAttribute('normal',new THREE.Float32BufferAttribute(N,3));g.setAttribute('color',new THREE.Float32BufferAttribute(K,3));g.setIndex(I);g.computeBoundingSphere();return g;}
// woods and stone finer than the mesh, drawn in the shader; the air between takes less of a mountain than of a street
function skin(){const m=new THREE.MeshStandardMaterial({vertexColors:true,roughness:1,metalness:0,envMapIntensity:.35});m.onBeforeCompile=s=>{
    s.vertexShader=s.vertexShader.replace('#include <common>','#include <common>\nvarying vec3 vW;').replace('#include <begin_vertex>','#include <begin_vertex>\nvW=position;');
    s.fragmentShader=s.fragmentShader.replace('#include <common>',`#include <common>
varying vec3 vW;float h2(vec2 p){p=fract(p*vec2(.1031,.1030));p+=dot(p,p.yx+33.33);return fract((p.x+p.y)*p.x);}
float n2(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h2(i),h2(i+vec2(1,0)),f.x),mix(h2(i+vec2(0,1)),h2(i+vec2(1,1)),f.x),f.y);}`)
      .replace('#include <color_fragment>',`#include <color_fragment>
{float g=diffuseColor.g-max(diffuseColor.r,diffuseColor.b);float wood=smoothstep(.0,.05,g);vec2 q=vW.xz+vW.y*.6;float a=n2(q/5.),b=n2(q/13.+7.),c=n2(vec2(vW.x+vW.z*.4,vW.y*1.3+vW.z*.5)/17.+3.*b);
diffuseColor.rgb*=mix(.70+.34*c+.20*a,.5+.62*a*a+.36*b,wood);}`)
      .replace('#include <fog_fragment>',`#ifdef USE_FOG
float fd=fogDensity*.42;float fogFactor=min(.86,1.-exp(-fd*fd*vFogDepth*vFogDepth));gl_FragColor.rgb=mix(gl_FragColor.rgb,fogColor,fogFactor);
#endif`);};m.customProgramCacheKey=()=>'mountain';return m;}
export class Horizon{
  constructor(scene,world,{low=false}={}){const root=this.root=new THREE.Group();root.name='horizon';root.userData.areaShared=true;root.userData.noMerge=true;const mat=skin();
    this.peaks=RIDGES.map((r,i)=>{const m=new THREE.Mesh(range(r,(i?13:10)*(low?1.5:1)),mat);m.name='mountains-'+i;m.userData.areaShared=true;m.userData.noMerge=true;root.add(m);return m;});
    // downtown and Midtown's own walls and roofs (world.js, before the areas are split: the arrays are shared, not copied)
    const sky=this.town=new THREE.Group();sky.name='far-downtown';sky.userData.areaShared=true;sky.visible=false;root.add(sky);
    for(const o of world.farTown||[]){const c=new THREE.Mesh(o.geometry,o.material);c.matrixAutoUpdate=false;o.updateWorldMatrix(true,false);c.matrix.copy(o.matrixWorld);c.name='far:'+o.name;c.userData.areaShared=true;c.userData.noMerge=true;sky.add(c);}
    scene.add(root);}
  setArea(a){this.town.visible=!!a&&a!=='city'&&a!=='midtown';}
  // how clear the air is at this height: 1 on the street, about a third of the haze up on the hills
  air(y){return 1-.80*sm(14,52,y);}
}
