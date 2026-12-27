// Backbone Ridge drawn (trailPlan.js has the numbers, tools/city/trail.py the pieces): the hill and its meadow, the way round it in dirt, gravel, mud and bare rock,
// the water in the bog and the ford, and the woods. Two meshes share one height: grass alone (blades grow on it, turf.js) and everything that has soil in it.
import * as THREE from 'three';
import {surface,blends} from './pbr.js';import {register} from './stream.js';import {hash as th,plantFixed,have} from './trees.js';import {wayDist} from './highways.js';
import {TR,LOOP,PARTS,CREEK,MUDY,FORDY,YARD,LANE,trailY,soils,onLoop,creekAt,inTrail,off,fbm,noise,slopeAt} from './trailPlan.js';
const fix=(o,n)=>{o.name='trail-'+n;o.userData.areaFixed='trail';o.userData.noMerge=true;return o;},cl=(v,a,b)=>v<a?a:v>b?b:v,sm=t=>{t=cl(t,0,1);return t*t*(3-2*t);};
const T={value:0},GN=`float tg(vec2 p){p=fract(p*vec2(.1031,.1030));p+=dot(p,p.yx+33.33);return fract((p.x+p.y)*p.x);}
float tn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(tg(i),tg(i+vec2(1.,0.)),f.x),mix(tg(i+vec2(0.,1.)),tg(i+vec2(1.,1.)),f.x),f.y);}`;
// grass as everywhere else, giving way to the four soils (attribute soil4: dirt, gravel, mud, rock)
function soilMaterial(){const m=surface('grass',{envMapIntensity:.5}),F=surface('junglefloor'),G=surface('gravel'),R=surface('rock'),K={f:F.map,g:G.map,r:R.map,fn:F.normalMap,gn:G.normalMap,rn:R.normalMap};m.userData.turf=false;if(!m.map||!K.f||!K.g||!K.r)return m;blends(m,...Object.values(K));const was=m.onBeforeCompile,key=m.customProgramCacheKey;
  m.onBeforeCompile=(s,r)=>{was.call(m,s,r);for(const k in K)s.uniforms['tr_'+k]={value:K[k]};
    s.vertexShader=s.vertexShader.replace('#include <common>','#include <common>\nattribute vec4 soil4;varying vec4 vSoil;varying vec3 vTP;').replace('#include <begin_vertex>','#include <begin_vertex>\nvSoil=soil4;vTP=position;');
    s.fragmentShader=s.fragmentShader.replace('#include <common>','#include <common>\nuniform sampler2D tr_f,tr_g,tr_r,tr_fn,tr_gn,tr_rn;varying vec4 vSoil;varying vec3 vTP;vec4 tw;float tWet;\n'+GN)
     .replace('diffuseColor.rgb=turf(diffuseColor.rgb,vWP.xz);',`diffuseColor.rgb=turf(diffuseColor.rgb,vWP.xz);
  {vec2 q=vTP.xz,t=mat2(.7986,.6018,-.6018,.7986)*q;vec3 L=vec3(.30,.55,.15);float a=tn(q*.37)*.6+tn(q*1.4+7.)*.4,b=tn(q*.06+3.),sw=smoothstep(.4,.6,tn(q*.21+11.)),fine=tn(q*7.)*.6+tn(q*19.)*.4;
   vec3 f=mix(texture2D(tr_f,q*.31).rgb,texture2D(tr_f,t*.24+.37).rgb,sw),g=mix(texture2D(tr_g,q*.34).rgb,texture2D(tr_g,t*.27).rgb,sw);float fl=dot(f,L),gl=dot(g,L);
   vec3 wn=abs(normalize(cross(dFdx(vTP),dFdy(vTP))));wn/=wn.x+wn.y+wn.z;vec3 k=texture2D(tr_r,vTP.xz*.42).rgb*wn.y+texture2D(tr_r,vTP.xy*.42).rgb*wn.z+texture2D(tr_r,vTP.zy*.42).rgb*wn.x;float kl=dot(k,L);
   // clay with stones showing through it; damp in the low places; grey grit in the yard; sandstone, rust in its cracks, tyre black on its crowns
   vec3 dirt=mix(vec3(.33,.215,.130),vec3(.50,.37,.245),a)*(.55+fl*1.35);dirt=mix(dirt,gl*vec3(1.05,.93,.78),smoothstep(.60,.78,gl*.8+tn(q*2.7)*.42)*.8);
   vec3 grit=gl*mix(vec3(1.02,.97,.90),vec3(.86,.78,.66),b)*(.86+.24*a);
   vec3 mud=mix(vec3(.105,.066,.038),vec3(.21,.142,.086),fine*.5+a*.5);
   vec3 rk=mix(k,vec3(kl),.55)*mix(vec3(1.22,1.06,.86),vec3(1.0,.95,.88),b);rk=mix(rk,rk*vec3(1.12,.76,.52),smoothstep(.55,.8,tn(q*.8+5.)));rk*=.80+.35*smoothstep(.12,.5,kl);
   tw=vec4(vSoil.x+(fl-.3)*.5,vSoil.y+(gl-.35)*.55,vSoil.z+(a-.5)*.4,vSoil.w+(kl-.25)*.4);tw=clamp((tw-.5)*3.2+.5,0.,1.);
   vec3 c=mix(mix(mix(diffuseColor.rgb,dirt,tw.x),grit,tw.y),mud,tw.z);c=mix(c,rk,tw.w);tWet=clamp(tw.z*(.55+.6*tn(q*1.1+20.)),0.,1.)*(1.-tw.w);diffuseColor.rgb=c*mix(1.,.8,tWet);}`)
     .replace('#include <roughnessmap_fragment>','#include <roughnessmap_fragment>\n roughnessFactor=mix(mix(.96,.80,tw.w),.16,tWet*tWet);')
     .replace('#include <normal_fragment_maps>',`{vec2 q=vTP.xz;vec3 wn=abs(normalize(cross(dFdx(vTP),dFdy(vTP))));wn/=wn.x+wn.y+wn.z;vec2 a=texture2D(normalMap,vNormalMapUv).xy*2.-1.,b=texture2D(tr_fn,q*.31).xy*2.-1.,c=texture2D(tr_gn,q*.34).xy*2.-1.,d=texture2D(tr_rn,q*.42).xy*2.-1.,e=texture2D(tr_rn,vTP.zy*.42).xy*2.-1.,h=texture2D(tr_rn,vTP.xy*.42).xy*2.-1.;
   vec2 u=mix(mix(mix(a*.6,b*1.1,tw.x),c*1.25,tw.y),b*.5,tw.z);vec3 n=mix(vec3(u.x,0.,u.y),(vec3(d.x,0.,d.y)*wn.y+vec3(0.,e.y,e.x)*wn.x+vec3(h.x,h.y,0.)*wn.z)*1.3,tw.w);normal=normalize(normal+(viewMatrix*vec4(n*(1.-.7*tWet)*(1.-.6*smoothstep(20.,70.,length(vViewPosition))),0.)).xyz);}`);};
  m.customProgramCacheKey=()=>key.call(m)+'|trail';return m;}
// standing water, brown in the bog and tea in the creek: clear at its edge, dark where it is deep, wind on it, and a ring wherever a wheel goes in
export const RINGS=Array.from({length:6},()=>new THREE.Vector4(0,0,9,0));
function waterMaterial(){const m=new THREE.MeshPhysicalMaterial({color:0xffffff,vertexColors:true,transparent:true,roughness:.07,metalness:0,envMapIntensity:1.15,depthWrite:false});m.onBeforeCompile=s=>{s.uniforms.uT=T;s.uniforms.uR={value:RINGS};
    s.vertexShader='varying vec3 vWW;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nvWW=(modelMatrix*vec4(position,1.)).xyz;');
    s.fragmentShader='varying vec3 vWW;uniform float uT;uniform vec4 uR[6];\n'+GN+'\n'+s.fragmentShader.replace('#include <normal_fragment_maps>',`{vec2 p=vWW.xz,e=vec2(.03,0.);
  #define WH(q) (tn((q)*2.1+uT*.22)*.5+tn((q)*5.3-uT*.35)*.22)
  float h=WH(p);vec2 g=vec2(WH(p+e.xy)-h,WH(p+e.yx)-h)*.9;for(int i=0;i<6;i++){vec2 d=p-uR[i].xy;float l=length(d)+.001,a=uR[i].z,w=l-a*1.5;g+=d/l*cos(w*15.)*exp(-w*w*5.)*exp(-a*1.7)*uR[i].w*.5;}
  normal=normalize(normal+(viewMatrix*vec4(-g.x*5.,0.,-g.y*5.,0.)).xyz);}`);};return m;}

export function buildTrail(scene){const grass=surface('grass',{envMapIntensity:.4}),soil=soilMaterial(),[X0,Z0,X1,Z1]=TR.box,out={meshes:0,tris:0};
  // one piece of ground: its points in rows, only the squares `keep` wants, its triangles shared out between the grass and the soil
  const sheet=(rows,cols,at,name,keep=null)=>{const n=rows*cols,P=new Float32Array(n*3),N=new Float32Array(n*3),U=new Float32Array(n*2),W=new Float32Array(n*4),C=new Float32Array(n*3).fill(1),A=[],B=[];
    for(let i=0;i<rows;i++)for(let j=0;j<cols;j++){const k=i*cols+j,[x,z,e]=at(i,j),y=trailY(x,z),a=(trailY(x+e,z)-trailY(x-e,z))/(2*e),b=(trailY(x,z+e)-trailY(x,z-e))/(2*e),l=Math.hypot(a,1,b),s=soils(x,z);P.set([x,y,z],k*3);N.set([-a/l,1/l,-b/l],k*3);U.set([x/4,-z/4],k*2);W.set(s,k*4);
      // the light that never gets down into a rut or between the rocks
      let h=0;for(const [u,v] of [[1,0],[-1,0],[0,1],[0,-1]])h+=trailY(x+u*.45,z+v*.45);const o=cl(1-(h/4-y)*2.1,.42,1.06);C.fill(o,k*3,k*3+3);}
    for(let i=0;i<rows-1;i++)for(let j=0;j<cols-1;j++){if(keep&&!keep(i,j))continue;const a=i*cols+j,b=a+cols,d=(P[a*3]-P[(b+1)*3])*(P[(a+1)*3+2]-P[b*3+2])-(P[a*3+2]-P[(b+1)*3+2])*(P[(a+1)*3]-P[b*3]),q=d>0?[a,a+1,b,b,a+1,b+1]:[a,b,a+1,b,b+1,a+1];
      let w=0;for(const k of [a,a+1,b,b+1])for(let c=0;c<4;c++)w=Math.max(w,W[k*4+c]);(w<.06?A:B).push(...q);}
    for(const [I,mat,nm] of [[A,grass,'grass'],[B,soil,'soil']]){if(!I.length)continue;const g=new THREE.BufferGeometry();for(const [k,arr,s] of [['position',P,3],['normal',N,3],['uv',U,2],['color',C,3],['soil4',W,4]])g.setAttribute(k,new THREE.BufferAttribute(arr,s));g.setIndex(I);const m=fix(new THREE.Mesh(g,mat),`${nm}-${name}`);m.receiveShadow=true;m.castShadow=true;scene.add(m);register(m);out.meshes++;out.tris+=I.length/3;}};
  // the hill, a metre a square, in four; no squares where the way is laid finer
  const G=1,nx=(X1-X0)/G,nz=(Z1-Z0)/G,core=2.7+1.1,inn=(x,z)=>{const q=onLoop(x,z);return q&&q.d<core-.75&&q.s>1&&q.s<LOOP.len-1;};
  for(const [a,b] of [[0,0],[1,0],[0,1],[1,1]]){const i0=a*nx/2,j0=b*nz/2;sheet(nz/2+1,nx/2+1,(i,j)=>[X0+(i0+j)*G,Z0+(j0+i)*G,.5],`hill${a}${b}`,(i,j)=>{const x=X0+(i0+j)*G,z=Z0+(j0+i)*G;return ![[0,0],[1,0],[0,1],[1,1],[.5,.5]].every(([u,v])=>inn(x+u*G,z+v*G));});}
  // the way itself: a hand's breadth between its points in the rocks and the ruts
  const fine=s=>{for(const k of ['rocks','logs']){const p=PARTS[k];if(s>p.s0-1&&s<p.s1+1)return .13;}const m=PARTS.mud;return s>m.s0-1&&s<m.s1+1?.2:.34;};
  {const S=[0];while(S[S.length-1]<LOOP.len)S.push(Math.min(LOOP.len,S[S.length-1]+fine(S[S.length-1])));let a=0,part=0;while(a<S.length-1){const f=fine(S[a]+.01),cap=Math.round(46/f);let b=a+1;while(b<S.length-1&&b-a<cap&&fine(S[b]+.01)===f)b++;
      const w=f<.15?.15:f<.25?.2:.27,cols=Math.round(core*2/w)+1;sheet(b-a+1,cols,(i,j)=>{const t=-core+j*core*2/(cols-1);return [...off(S[a+i],t),f*.7];},'way'+part++);a=b;}}
  // ---- the water
  const water=waterMaterial(),pool=(pts,I,y,c,name)=>{const P=[],C=[];for(const [x,z] of pts){const d=y-trailY(x,z);P.push(x,y,z);const k=sm(d/.32);C.push(...c.map((v,i)=>v*(1.25-.45*k)),d<0?0:.25+.68*k);}const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(P,3));g.setAttribute('normal',new THREE.Float32BufferAttribute(P.map((_,i)=>i%3===1?1:0),3));g.setAttribute('color',new THREE.Float32BufferAttribute(C,4));g.setIndex(I);const m=fix(new THREE.Mesh(g,water),name);m.receiveShadow=true;m.renderOrder=2;scene.add(m);return m;};
  const grid=(x0,z0,x1,z1,g,y,near)=>{const c=Math.round((x1-x0)/g)+1,r=Math.round((z1-z0)/g)+1,p=[],I=[];for(let i=0;i<r;i++)for(let j=0;j<c;j++)p.push([x0+j*g,z0+i*g]);for(let i=0;i<r-1;i++)for(let j=0;j<c-1;j++){const a=i*c+j;if([a,a+1,a+c,a+c+1].some(k=>near(...p[k])&&trailY(...p[k])<y))I.push(a,a+c,a+1,a+1,a+c,a+c+1);}return [p,I];};
  {const M=PARTS.mud,[x,z]=off((M.s0+M.s1)/2,0),near=(a,b)=>{const q=onLoop(a,b);return q&&q.s>M.s0-3&&q.s<M.s1+3&&q.d<5.5;};pool(...grid(x-13,z-13,x+13,z+13,.35,MUDY,near),MUDY,[.150,.096,.056],'bog');}
  pool(...grid(-1211,-262,-1163,-236,.4,FORDY,(x,z)=>creekAt(x,z)<1.6),FORDY,[.085,.092,.060],'creek');
  out.trees=woods();return out;}
// hill oak, stone pine and spruce on the high ground, thinning to the meadow; brush round the feet of them. Nothing on the way, by the yard or on bare rock
const MIX=[['pine_stone',.30,8,13],['spruce_alpine',.26,9,16],['oak_live',.26,6.5,10],['tree_small_02',.18,5,8]],BUSH=['bush_mixed','shrub_mixed','fern_02'];
function woods(){let n=0;const [a,b,c,d]=TR.box,S=7.4,L=MIX.filter(m=>have(m[0]));if(!L.length)return 0;const tot=L.reduce((s,m)=>s+m[1],0);
  for(let gx=a+6;gx<c-5;gx+=S)for(let gz=b+6;gz<d-5;gz+=S){const x=gx+(th(gx,gz,91)-.5)*S*.95,z=gz+(th(gx,gz,92)-.5)*S*.95,q=onLoop(x,z),y=trailY(x,z);if(q&&q.d<7.2||x>YARD.x0-6&&x<YARD.x1+4&&z>YARD.z0-3&&z<YARD.z1+7||creekAt(x,z)<2||slopeAt(x,z)>.95||Math.abs(z-LANE.z)<8&&x>YARD.x1-4)continue;
    if(Math.hypot(x+1217,z+230)<9||fbm(x/26,z/26,93)<.37-.02*Math.min(6,y))continue;let t=th(x,z,94)*tot,m=L[0];for(const k of L){t-=k[1];if(t<=0){m=k;break;}}if(plantFixed('trail',m[0],x,z,m[2]+(m[3]-m[2])*th(x,z,95),y-.16))n++;
    const B=BUSH.filter(have);if(B.length)for(let i=0;i<2;i++)if(th(x,z,96+i)<.55){const u=th(x,z,98+i)*6.283,r=1.6+2.4*th(x,z,100+i),bx=x+Math.cos(u)*r,bz=z+Math.sin(u)*r,w=onLoop(bx,bz);if(w&&w.d<4.6||creekAt(bx,bz)<.8)continue;plantFixed('trail',B[Math.floor(th(bx,bz,102)*B.length)%B.length],bx,bz,.7+1.1*th(bx,bz,103),trailY(bx,bz)-.08);}}
  return n;}
export const trailTick=dt=>{T.value=(T.value+dt)%3600;for(const r of RINGS)if(r.w)r.z+=dt;};
