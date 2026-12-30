// Grass that looks like grass (2026-12-25; the owner on the real-look pictures: "go all out all entire game"). Every lawn was one bright flat photo.
//   turf()   the ground's own photo, less neon, never repeating: a second look at it turned another way, dry patches, clover, darker growth, by position
//   Blades   real blades round him wherever such ground shows, in every place that has it, swaying a little. No list of lawns: a small picture is taken
//            straight down on the ground near him (what is grass, how high, what colour) and the blades stand where it says grass, so paths, beds, floors,
//            parked cars and anything built later stay clear by themselves. The picture is retaken when he has walked a few metres; nothing per frame.
import {GROW as CIRCLE} from './centre.js';import * as THREE from 'three';
const GL=`float tH(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
float tN(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(tH(i),tH(i+vec2(1.,0.)),f.x),mix(tH(i+vec2(0.,1.)),tH(i+vec2(1.,1.)),f.x),f.y);}
vec3 turf(vec3 c,vec2 p){float l=dot(c,vec3(.25,.6,.15)),n1=tN(p*.061),n2=tN(p*.37+9.),n3=tN(p*1.9+4.);c=mix(l*vec3(1.02,1.,.60),c,.55);
c=mix(c,l*vec3(1.38,1.13,.56),smoothstep(.50,.86,n1*.6+n2*.4)*.5);c*=mix(vec3(1.),vec3(.66,.80,.60),smoothstep(.60,.80,n2*.55+n3*.45)*.75);return c*(.80+.24*n3+.16*n1);}
`;
export function turf(m){m.userData.turf=true;const was=m.onBeforeCompile,key=m.customProgramCacheKey;
  m.onBeforeCompile=(s,r)=>{was.call(m,s,r);s.fragmentShader=s.fragmentShader.replace('#include <map_pars_fragment>','#include <map_pars_fragment>\n'+GL).replace('#include <map_fragment>',`
#ifdef USE_MAP
{vec4 c0=texture2D(map,vMapUv),c1=texture2D(map,vec2(vMapUv.y,-vMapUv.x)*.37+vec2(.37,.61));c0.rgb=mix(c0.rgb,c1.rgb,smoothstep(.35,.65,tN(vWP.xz*.21+11.7))*.75);diffuseColor*=c0;}
#endif`).replace('#include <color_fragment>','#include <color_fragment>\ndiffuseColor.rgb=turf(diffuseColor.rgb,vWP.xz);');};
  m.customProgramCacheKey=()=>key.call(m)+'|turf';return m;}

const W=2*CIRCLE+32,RES=1704;   // metres and dots of the picture
const PASS={vertexShader:'varying float vY;\n#include <common>\nvoid main(){vec4 w=modelMatrix*vec4(position,1.);vY=w.y;gl_Position=projectionMatrix*viewMatrix*w;}',fragmentShader:'uniform vec3 uC;uniform float uB;varying float vY;void main(){gl_FragColor=vec4(vY-uB,uC);}'};
export class Blades{
  constructor(scene,renderer,{low=false}={}){this.scene=scene;this.r=renderer;this.R=CIRCLE;this.G=.30;this.at=null;this.wait=0;this.cam=new THREE.OrthographicCamera(-W/2,W/2,W/2,-W/2,.01,9);this.cam.up.set(0,0,-1);
    this.rt=new THREE.WebGLRenderTarget(RES,RES,{type:THREE.HalfFloatType,minFilter:THREE.NearestFilter,magFilter:THREE.NearestFilter,generateMipmaps:false});this.rt.texture.name='grass-map';
    this.flat=new THREE.MeshBasicMaterial({color:0,side:THREE.DoubleSide,fog:false,toneMapped:false});this.flat.colorWrite=false;this.set=new THREE.Scene();this.set.matrixWorldAutoUpdate=false;this.mats=new Map();
    const V=[],T=[],I=[],n=13,H=(a,b)=>{const s=Math.sin(a*12.99+b*78.23)*43758.545;return s-Math.floor(s);};
    for(let k=0;k<n;k++){const a=H(k,1)*6.283,r=Math.sqrt((k+.5)/n)*.25,x=Math.cos(k*2.399)*r,z=Math.sin(k*2.399)*r,h=.05+.065*H(k,4),l=.015+.06*H(k,5),w=.0030+.0024*H(k,6),c=Math.cos(a),s=Math.sin(a),b=V.length/3;
      for(const [t,ww] of [[0,1],[.55,.8],[1,0]])for(const e of ww?[-1,1]:[0]){V.push(x+c*l*t*t-s*w*ww*e,h*t,z+s*l*t*t+c*w*ww*e);T.push(x+c*l*t*t,z+s*l*t*t);}I.push(b,b+1,b+2,b+1,b+3,b+2,b+2,b+3,b+4);}
    const g=new THREE.InstancedBufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(V,3));g.setAttribute('normal',new THREE.Float32BufferAttribute(V.map((_,i)=>i%3===1?1:0),3));g.setAttribute('mid',new THREE.Float32BufferAttribute(T,2));g.setIndex(I);
    const N=Math.ceil(this.R/this.G),cells=[];for(let i=-N;i<=N;i++)for(let j=-N;j<=N;j++){const d=Math.hypot(i,j)*this.G;if(d<this.R)cells.push([i,j,d]);}cells.sort((p,q)=>p[2]-q[2]);// laid out in squares some 15 m wide, so the grass behind him is never sent to be drawn
    const SQ=Math.ceil(this.R/3/this.G),squares=new Map();for(const c of cells){const k=Math.floor(c[0]/SQ)+','+Math.floor(c[1]/SQ);let L=squares.get(k);if(!L)squares.set(k,L=[]);L.push(c);}
    const parts=[...squares.values()].map(L=>{const A=new Int16Array(L.length*4);let x0=1e9,x1=-1e9,z0=1e9,z1=-1e9;L.forEach((c,i)=>{A[i*4]=c[0];A[i*4+1]=c[1];x0=Math.min(x0,c[0]);x1=Math.max(x1,c[0]+1);z0=Math.min(z0,c[1]);z1=Math.max(z1,c[1]+1);});
      const p=new THREE.InstancedBufferGeometry();for(const k in g.attributes)p.setAttribute(k,g.attributes[k]);p.setIndex(g.index);p.setAttribute('cell',new THREE.InstancedBufferAttribute(A,4));p.instanceCount=L.length;
      p.boundingSphere=new THREE.Sphere(new THREE.Vector3(),Math.hypot(x1-x0,z1-z0)*this.G/2+2.5);p.userData.mid=[(x0+x1)/2*this.G,(z0+z1)/2*this.G];return p;});
    const U=this.U={uMap:{value:this.rt.texture},uC:{value:new THREE.Vector4()},uO:{value:new THREE.Vector2()},uP:{value:new THREE.Vector3()},uT:{value:0},uR:{value:this.R}};
    const m=new THREE.MeshStandardMaterial({roughness:1,metalness:0,side:THREE.DoubleSide,envMapIntensity:1});
    m.onBeforeCompile=s=>{Object.assign(s.uniforms,U);s.vertexShader=s.vertexShader.replace('#include <common>',`#include <common>
attribute vec4 cell;attribute vec2 mid;uniform sampler2D uMap;uniform vec4 uC;uniform vec2 uO;uniform vec3 uP;uniform float uT,uR;varying vec3 vG;varying float vUp;
${GL}
vec4 gAt(vec2 p){vec2 u=(p-uC.xy)/uC.z+.5;return texture2D(uMap,vec2(u.x,1.-u.y));}`).replace('#include <begin_vertex>',`
vec2 id=uO+cell.xy,sd=mod(id,911.);float h1=tH(sd+.5),h2=tH(sd.yx+37.5),h3=tH(sd+71.5);vec2 o=(id+vec2(h1,h2))*${this.G.toFixed(2)};
float an=h3*6.2832,ca=cos(an),sa=sin(an);mat2 ro=mat2(ca,sa,-sa,ca);vec2 md=ro*mid+o,of=ro*(position.xz-mid);
vec4 g=gAt(md);float ok=step(-90.,g.x);for(int i=0;i<4;i++){vec2 e=i==0?vec2(.09,0.):i==1?vec2(-.09,0.):i==2?vec2(0.,.09):vec2(0.,-.09);ok*=step(-90.,gAt(md+e).x);}
float ds=distance(o,uP.xz),k=ok*(1.-smoothstep(uR-4.,uR-.3,ds))*(.62+.75*tN(o*.55+3.)*h2+.35*tN(o*.11));k*=step(.08,k);
float wd=(1.+min(ds,14.)*.16)*step(.001,k);vec2 sw=vec2(sin(uT*1.6+o.x*.6+o.y*.4),cos(uT*1.3+o.y*.7))*.35*position.y*position.y*6.;
vUp=clamp(position.y/.075,0.,1.);vG=turf(g.yzw,md)*(.88+.3*h1)*(1.+.16*smoothstep(4.,13.,ds));vec3 transformed=vec3(md.x+of.x*wd+sw.x,g.x*ok+uC.w+position.y*k-.004,md.y+of.y*wd+sw.y);if(ok<.5)transformed=vec3(uP.x,-500.,uP.z);`);
      s.fragmentShader=s.fragmentShader.replace('#include <common>','#include <common>\nvarying vec3 vG;varying float vUp;').replace('#include <color_fragment>','diffuseColor.rgb=vG*mix(.85,1.85,vUp);').replace('#include <normal_fragment_begin>','vec3 normal=normalize((viewMatrix*vec4(0.,1.,0.,0.)).xyz);vec3 nonPerturbedNormal=normal;');};
    m.customProgramCacheKey=()=>'blades';
    const all=this.mesh=new THREE.Group();all.name='grass-blades';all.visible=false;all.matrixAutoUpdate=false;all.userData.noMerge=true;all.userData.areaShared=true;
    for(const p of parts){const b=new THREE.Mesh(p,m);b.name='grass-square';b.receiveShadow=true;b.castShadow=false;b.matrixAutoUpdate=false;b.userData.noMerge=true;b.userData.areaShared=true;b.raycast=()=>{};all.add(b);}scene.add(all);}
  // one plain copy of each piece of grass near him, painted with its colour and height
  mat(m){let q=this.mats.get(m);if(!q){q=new THREE.ShaderMaterial({...PASS,uniforms:{uC:{value:new THREE.Color()},uB:{value:0}},side:THREE.DoubleSide,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-2});this.mats.set(m,q);}
    const c=m.userData.turfC;if(c)q.uniforms.uC.value.set(c).multiply(m.color);else q.uniforms.uC.value.setRGB(.10,.13,.045);return q;}
  look(x,y,z,hide){const r=this.r,cam=this.cam,S=this.scene,box=new THREE.Sphere(new THREE.Vector3(x,y,z),W*.75),B=new THREE.Sphere();this.set.children.length=0;
    const go=o=>{if(!o.visible)return;const m=o.material;if(o.isMesh&&m&&m.userData&&m.userData.turf&&!o.isInstancedMesh&&!o.isBatchedMesh){const g=o.geometry;if(!g.boundingSphere)g.computeBoundingSphere();B.copy(g.boundingSphere).applyMatrix4(o.matrixWorld);if(B.intersectsSphere(box)){const p=new THREE.Mesh(g,this.mat(m));p.material.uniforms.uB.value=y;p.matrixAutoUpdate=false;p.matrixWorldAutoUpdate=false;p.matrixWorld.copy(o.matrixWorld);p.frustumCulled=false;this.set.children.push(p);}}for(const c of o.children)go(c);};go(S);
    this.found=this.set.children.length;if(!this.found)return false;
    cam.position.set(x,y+.55,z);cam.lookAt(x,y-5,z);cam.updateMatrixWorld();
    const was={t:r.getRenderTarget(),c:r.getClearColor(new THREE.Color()).clone(),a:r.getClearAlpha(),ac:r.autoClear,s:r.shadowMap.autoUpdate,n:r.shadowMap.needsUpdate,bg:S.background,f:S.fog,o:S.overrideMaterial,x:r.xr.enabled},hv=hide.map(o=>o.visible);
    try{r.shadowMap.autoUpdate=false;r.shadowMap.needsUpdate=false;S.background=null;S.fog=null;S.overrideMaterial=this.flat;hide.forEach(o=>o.visible=false);this.mesh.visible=false;r.setRenderTarget(this.rt);r.setClearColor(new THREE.Color(-99,0,0),1);r.autoClear=true;r.render(S,cam);S.overrideMaterial=null;r.autoClear=false;r.render(this.set,cam);}
    finally{r.setRenderTarget(was.t);r.setClearColor(was.c,was.a);r.autoClear=was.ac;r.shadowMap.autoUpdate=was.s;r.shadowMap.needsUpdate=was.n;S.background=was.bg;S.fog=was.f;S.overrideMaterial=was.o;hide.forEach((o,i)=>o.visible=hv[i]);this.set.children.length=0;}
    this.U.uC.value.set(x,z,W,y);return true;}
  // on: outdoors in a place whose grass is this grass. y: the ground under him. hide: what moves and shouldn't leave a bare patch
  update(dt,on,x,y,z,hide=[]){this.wait-=dt;if(!on){this.mesh.visible=false;this.at=null;return;}
    const far=!this.at||Math.hypot(x-this.at[0],z-this.at[2])>W/2-this.R-.6||Math.abs(y-this.at[1])>.35;
    if(far&&this.wait<=0||this.wait<-20){this.wait=.25;this.at=[x,y,z];this.ok=this.look(x,y,z,hide);if(!this.ok)this.wait=1.5;}
    this.mesh.visible=!!this.ok;if(!this.ok)return;const U=this.U;U.uT.value+=dt;U.uP.value.set(x,y,z);U.uO.value.set(Math.floor(x/this.G),Math.floor(z/this.G));
    for(const b of this.mesh.children){const q=b.geometry.userData.mid;b.geometry.boundingSphere.center.set(U.uO.value.x*this.G+q[0],y,U.uO.value.y*this.G+q[1]);}}
}
