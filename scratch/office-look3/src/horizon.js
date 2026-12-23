// What you see far off (owner, 2026-12-23, Jackie's house: "have a great view of the distance and see the city in the distance, mountains and all"):
//   - the mountains: worldPlan.js RIDGES, until now only on the phone's map, as real ranges: ridged peaks, gullies, forest up to the tree line, rock, snow;
//   - downtown from outside it: an area hides its neighbours (areas.js), so the towers' own walls are drawn again, from the same geometry, when he is elsewhere;
//   - the air: Miami's haze lies low. The higher he stands the further he sees (sky.js multiplies its fog by sky.air).
import * as THREE from 'three';
import {RIDGES} from './worldPlan.js';import {surface} from './pbr.js';import {hillY} from './hills.js';import {hash,plantFixed} from './trees.js';
import {sm,noise,peakY,massifY,cragY,MASSIF} from './massif.js';
export {peakY} from './massif.js';
const C=h=>new THREE.Color(h),WOOD=C('#3f5a34'),WOOD2=C('#5b7341'),MEAD=C('#8b9a5c'),ROCK=C('#8a8178'),ROCK2=C('#6d6762'),SNOW=C('#f3f6fb');
const boxOf=L=>{const f=(k,s)=>L.map(r=>s*Math.max(...r.line.map(q=>s*q[k]))+s*r.w*1.5);return [Math.min(...f(0,-1)),Math.min(...f(1,-1)),Math.max(...f(0,1)),Math.max(...f(1,1))];};
// a height field as a mesh. Y(x,z): the height, or lower than `under` where nothing is drawn; bare: stone everywhere (the crags)
function field(Yf,[x0,z0,x1,z1],cell,{under=-2.9,bare=false,crag=null}={}){const nx=Math.ceil((x1-x0)/cell),nz=Math.ceil((z1-z0)/cell),id=new Int32Array((nx+1)*(nz+1)).fill(-1),P=[],N=[],K=[],I=[],U=[],Y=new Float32Array((nx+1)*(nz+1)),Q=crag&&new Float32Array(Y.length),O=(i,j)=>Q[j*(nx+1)+i],t=new THREE.Color();
  for(let j=0;j<=nz;j++)for(let i=0;i<=nx;i++){const x=x0+i*cell,z=z0+j*cell,q=j*(nx+1)+i;if(crag){Q[q]=crag(x,z);Y[q]=Yf(x,z)+Q[q];}else Y[q]=Yf(x,z);}
  const at=(i,j)=>Y[Math.max(0,Math.min(nz,j))*(nx+1)+Math.max(0,Math.min(nx,i))];
  const vert=(i,j)=>{const q=j*(nx+1)+i;if(id[q]>=0)return id[q];const x=x0+i*cell,z=z0+j*cell,y=Y[q],gx=(at(i+1,j)-at(i-1,j))/(2*cell),gz=(at(i,j+1)-at(i,j-1))/(2*cell),l=Math.hypot(gx,1,gz),steep=1-1/l,n=noise(x/34,z/34),n2=noise(x/11+5,z/11);
    if(bare)t.copy(ROCK).lerp(ROCK2,n2*.6).multiplyScalar(1.3);else t.copy(WOOD).lerp(WOOD2,n2).lerp(MEAD,sm(.62,.8,n)*.7).lerp(n2<.5?ROCK:ROCK2,sm(.2,.36,steep+(n-.5)*.12)*.85).lerp(ROCK,sm(150,215,y+n*40)).lerp(SNOW,sm(190,240,y+n*44)*(1-sm(.36,.52,steep)*.75));
    P.push(x,y,z);U.push(x/7,-z/7);N.push(-gx/l,1/l,-gz/l);K.push(t.r,t.g,t.b);return id[q]=P.length/3-1;};
  for(let j=0;j<nz;j++)for(let i=0;i<nx;i++){if(crag?Math.max(O(i,j),O(i+1,j),O(i,j+1),O(i+1,j+1))<=-1.38:Math.max(at(i,j),at(i+1,j),at(i,j+1),at(i+1,j+1))<=under)continue;const a=vert(i,j),b=vert(i+1,j),c=vert(i,j+1),d=vert(i+1,j+1);if((i+j)%2)I.push(a,c,b,b,c,d);else I.push(a,c,d,a,d,b);}
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(P,3));g.setAttribute('normal',new THREE.Float32BufferAttribute(N,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(U,2));g.setAttribute('color',new THREE.Float32BufferAttribute(K,3));g.setIndex(I);g.computeBoundingSphere();return g;}
// woods and stone finer than the mesh, drawn in the shader; the air between takes less of a mountain than of a street
function skin({photo=false,air=.42,face=.15}={}){const m=photo?surface('rock',{envMapIntensity:.3}):new THREE.MeshStandardMaterial({vertexColors:true,roughness:1,metalness:0,envMapIntensity:.35});if(photo){m.roughnessMap=null;if(!m.map||!m.normalMap)photo=false;}const cut=m.onBeforeCompile;m.onBeforeCompile=(s,re)=>{if(cut)cut(s,re);
    s.vertexShader=s.vertexShader.replace('#include <common>','#include <common>\nvarying vec3 vW;varying vec3 vWN;').replace('#include <begin_vertex>','#include <begin_vertex>\nvW=position;vWN=normal;');
    s.fragmentShader=s.fragmentShader.replace('#include <common>',`#include <common>
varying vec3 vW;varying vec3 vWN;float h2(vec2 p){p=fract(p*vec2(.1031,.1030));p+=dot(p,p.yx+33.33);return fract((p.x+p.y)*p.x);}
float n2(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h2(i),h2(i+vec2(1,0)),f.x),mix(h2(i+vec2(0,1)),h2(i+vec2(1,1)),f.x),f.y);}${photo?`
float bulk(vec3 p){return n2(vec2(p.x+p.z,p.y*1.7)/2.7)*.8+n2(vec2(p.x-p.z,p.y*1.5)/9.)*2.4+n2(vec2(p.x*.8-p.z*.6,p.y*2.6)/1.1)*.22;}
#define NX(q) vec3(texture2D(normalMap,q).xy*2.-1.,0.)`:''}`)
      .replace('#include <map_fragment>',photo?`vec3 tw=pow(abs(normalize(vWN)),vec3(5.));tw/=tw.x+tw.y+tw.z;
#define TRI(k) (texture2D(map,vW.zy/k).rgb*tw.x+texture2D(map,vW.xz/k).rgb*tw.y+texture2D(map,vW.xy/k).rgb*tw.z)
vec3 stone=TRI(6.5)*.6+TRI(27.)*.4;`:'')
      .replace('#include <color_fragment>',`#include <color_fragment>
{float g=diffuseColor.g-max(diffuseColor.r,diffuseColor.b);float wood=smoothstep(.0,.05,g);vec2 q=vW.xz+vW.y*.6;float a=n2(q/5.),b=n2(q/13.+7.),c=n2(vec2(vW.x+vW.z*.4,vW.y*1.3+vW.z*.5)/17.+3.*b);
diffuseColor.rgb*=mix(.70+.34*c+.20*a,.5+.62*a*a+.36*b,wood);${photo?'float lum=dot(stone,vec3(.3,.59,.11))/.32;float bed=n2(vec2(vW.y*.55+n2(vW.xz/19.)*5.,(vW.x+vW.z)/60.));float crack=smoothstep(.0,.16,abs(n2(vec2((vW.x-vW.z)/5.5,vW.y/14.)+3.)-.5));diffuseColor.rgb*=mix(clamp(.45+.5*lum+.25*lum*lum,.4,2.2)*(.80+.42*bed)*mix(.72,1.,crack),1.,wood*.8);':''}}`)
      .replace('#include <normal_fragment_maps>',photo?`#include <normal_fragment_maps>
{vec3 nw=normalize(vWN),fc=normalize(cross(dFdx(vW),dFdy(vW)));if(dot(fc,nw)<0.)fc=-fc;nw=normalize(mix(nw,fc,${face.toFixed(2)}));
#define TRN(k) (vec3(0.,NX(vW.zy/k).yx)*tw.x+NX(vW.xz/k).xzy*tw.y+NX(vW.xy/k)*tw.z)
vec3 dn=TRN(6.5)+TRN(27.)*.8;float h0=bulk(vW);const float ep=.2;vec3 gr=vec3(bulk(vW+vec3(ep,0.,0.))-h0,bulk(vW+vec3(0.,ep,0.))-h0,bulk(vW+vec3(0.,0.,ep))-h0)/ep;
normal=normalize((viewMatrix*vec4(normalize(nw+dn*.9-(gr-nw*dot(gr,nw))*(.75-.5*smoothstep(70.,300.,length(vViewPosition)))),0.)).xyz);}`:'#include <normal_fragment_maps>')
      .replace('#include <fog_fragment>',`#ifdef USE_FOG
float fd=fogDensity*${air.toFixed(2)};float fogFactor=min(.86,1.-exp(-fd*fd*vFogDepth*vFogDepth));gl_FragColor.rgb=mix(gl_FragColor.rgb,fogColor,fogFactor);
#endif`);};const key=m.customProgramCacheKey?m.customProgramCacheKey():'';m.customProgramCacheKey=()=>'mountain'+photo+air+(cut?key:'');return m;}
export class Horizon{
  constructor(scene,world,{low=false}={}){const root=this.root=new THREE.Group();root.name='horizon';root.userData.areaShared=true;root.userData.noMerge=true;const mat=skin();
    this.peaks=RIDGES.map((r,i)=>{const m=new THREE.Mesh(field((x,z)=>peakY(r,x,z),boxOf([r]),(i?13:10)*(low?1.5:1)),mat);m.name='mountains-'+i;m.userData.areaShared=true;m.userData.noMerge=true;root.add(m);return m;});
    // the massif over Empire Hills, close enough to need its photo and a finer cut, and the same stone coming through the hill's grass
    const c=low?6.5:4.5,near=new THREE.Mesh(field(massifY,boxOf(MASSIF),c),skin({photo:true,air:.6}));near.name='mountains-hills';near.userData.areaShared=true;near.userData.noMerge=true;near.receiveShadow=true;root.add(near);this.peaks.push(near);
    const cr=new THREE.Mesh(field(hillY,[-1186,-1236,-880,-930],low?1.5:1.1,{bare:true,crag:(x,z)=>cragY(world.net,x,z)}),skin({photo:true,air:1,face:.6}));cr.name='crags';cr.userData.areaFixed='empirewood';cr.userData.noMerge=true;cr.castShadow=!low;cr.receiveShadow=true;scene.add(cr);
    // he walks round the stone, not into it
    {const n=world.nav,s=n.cell;for(let x=-1150;x<-912;x+=s)for(let z=-1194;z<-930;z+=s)if(cragY(world.net,x,z)>.3||massifY(x,z)>hillY(x,z)-.2)n.block(x-.1,z-.1,x+.1,z+.1,0);}
    // conifers up to the tree line on the side he sees
    this.pines=0;for(let gx=-1330;gx<-740;gx+=8.5)for(let gz=-1470;gz<-1010;gz+=8.5){const x=gx+(hash(gx,gz,5)-.5)*7.5,z=gz+(hash(gx,gz,6)-.5)*7.5,y=massifY(x,z);if(y<Math.max(hillY(x,z)+1.5,2)||y>150-40*noise(x/50,z/50))continue;
      const sl=Math.hypot(massifY(x+3,z)-y,massifY(x,z+3)-y)/3;if(sl>1.25||noise(x/42,z/42)+hash(gx,gz,7)*.3<.42+.18*sl)continue;const k=hash(gx,gz,8);if(plantFixed('empirewood',k<.45?'spruce_alpine':k<.85?'spruce_alpine_b':'fir_tree_01',x,z,(9+10*hash(gx,gz,9))*(1-.35*sm(80,150,y)),y-.5))this.pines++;}
    // downtown and Midtown's own walls and roofs (world.js, before the areas are split: the arrays are shared, not copied)
    const sky=this.town=new THREE.Group();sky.name='far-downtown';sky.userData.areaShared=true;sky.visible=false;root.add(sky);
    for(const o of world.farTown||[]){const c=new THREE.Mesh(o.geometry,o.material);c.matrixAutoUpdate=false;o.updateWorldMatrix(true,false);c.matrix.copy(o.matrixWorld);c.name='far:'+o.name;c.userData.areaShared=true;c.userData.noMerge=true;sky.add(c);}
    scene.add(root);}
  setArea(a){this.town.visible=!!a&&a!=='city'&&a!=='midtown';}
  // how clear the air is at this height: 1 on the street, about a third of the haze up on the hills
  air(y){return 1-.80*sm(14,52,y);}
}
