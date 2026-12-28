// Short hair and beards as real strands (owner, 2026-12-26: "Go all out with the realism"): thin layers stacked off the skin of the head itself, each strand a dot that narrows
// from layer to layer, leans, curls and hangs. It grows wherever the regions say (humanMesh regs: beard, scalp), so it fits any face he makes, and moves with the mouth.
import * as THREE from 'three';import {STYLES} from './hairStyles.js';
export const SHORT={buzz:'Buzz cut',waves:'Waves',fade:'Low fade',highfade:'High fade',twists:'Sponge twists',flat:'Flat top',taper:'Low taper',burst:'Burst fade'};
export const BEARDS={none:'Clean shaven',tache:'Moustache',goatee:'Goatee',van:'Van Dyke',strap:'Chin strap',boxed:'Short boxed',full:'Full beard',long:'Long beard'};
const CUTS=Object.keys(SHORT),BRD=Object.keys(BEARDS);
export const isShort=id=>Object.hasOwn(SHORT,id);
// how long the hair is at a point of the head (rest shape, metres), for the cut and the beard picked. Shared by the strands and the skin under them.
export const CUT_GLSL=`uniform vec4 uCut;/* hair cut, hair length, beard, beard length (1 = as made) */uniform vec2 uUn;/* under longer hair: how far it may stand off the skin, how far up braids and their partings begin (9 = none) */uniform vec4 uLm;/* lips y, lips z, lip half width, chin y */uniform vec4 uHd;/* ear y, top y, ear z, crown z */
float cutHair(vec3 r,float k){if(uCut.x<.5)return 0.;float up=clamp((r.y-uHd.x)/(uHd.y-uHd.x),-.6,1.),bk=smoothstep(uHd.z+.01,uHd.z-.05,r.z),e=smoothstep(.22,.86,k),l;float u=up-bk*.02;
 if(uCut.x<1.5)l=.0034;
 else if(uCut.x<2.5){vec3 d=r-vec3(.012,uHd.y-.012,uHd.w);float w=sin(length(d*vec3(1.,.8,1.))*620.+1.4*sin(atan(d.x,d.z)*5.));l=mix(.0008,.0040+.0021*w,smoothstep(.02,.32,u));}
 else if(uCut.x<3.5)l=mix(.0003,.0085,pow(smoothstep(-.42,.56,u),1.25));
 else if(uCut.x<4.5)l=mix(.0002,.0105,pow(smoothstep(.02,.72,u),1.5));
 else if(uCut.x<5.5)l=mix(.0002,.0230,smoothstep(.34,.70,u));
 else if(uCut.x<6.5){float flat_=uHd.y+.030-r.y;l=mix(.0002,clamp(flat_,.004,.052),smoothstep(.36,.66,u));}
 else if(uCut.x<7.5)l=mix(.0002,.0100,smoothstep(-.44,.02,u+.10*smoothstep(uHd.z+.03,uHd.z-.02,r.z)*(1.-bk)));/* only the sideburns and the nape run out to skin */
 else l=mix(.0002,.0105,smoothstep(.026,.074,length(vec2(r.y-uHd.x,(r.z-uHd.z)*mix(1.,.8,step(uHd.z,r.z))))));/* a half ring of skin round the ear, the nape left on */
 l=mix(l,min(l,.0007),smoothstep(uUn.y,uUn.y+.14,up));return l*e*uCut.y;}
float cutBeard(vec3 r,float k){if(uCut.z<.5)return 0.;float x=abs(r.x)/uLm.z,y=(r.y-uLm.x)/uLm.z,dn=(uLm.x-uLm.w)/uLm.z,e=smoothstep(.02,.75,k),l=.0062;
 float yd=y+.75*max(0.,x-.72)*max(0.,x-.72)*1.6;float ta=smoothstep(.06,.26,yd)*(1.-smoothstep(.50-.10*x,.80-.12*x,yd))*(1.-smoothstep(1.12,1.52,x))*mix(.45,1.,smoothstep(.02,.2,x)),side=smoothstep(.90,1.08,x)*(1.-smoothstep(1.16,1.48,x))*smoothstep(-1.5,-1.1,y)*(1.-smoothstep(.0,.5,y)),chin=(1.-smoothstep(.78,1.28,x+.16*max(0.,-y-1.)))*smoothstep(-.30,-.62,y),soul=(1.-smoothstep(.16,.3,x))*step(y,-.2);
 float cheek=1.,neck=1.;
 if(uCut.z<1.5){l=.0075;e*=ta;}
 else if(uCut.z<2.5)e*=max(max(ta,side),max(chin,soul));
 else if(uCut.z<3.5){l=.009;e*=max(ta,max(chin*(1.-smoothstep(.6,.95,x)),soul));}
 else if(uCut.z<4.5){l=.005;e*=smoothstep(.0,.30,(-dn+.66+max(0.,x-1.)*.62)-y)*neck;}
 else if(uCut.z<5.5){l=.0085;e*=cheek*neck;}
 else if(uCut.z<6.5){l=mix(.011,.026,smoothstep(.3,-1.2,y));e*=cheek*neck;}
 else {l=mix(.012,.062,smoothstep(.2,-1.5,y)*(1.-.5*smoothstep(1.3,2.8,x)));e*=cheek*neck;}
 return l*e*uCut.w;}
`;
export function cutUniforms(){return{uCut:{value:new THREE.Vector4(0,1,0,1)},uUn:{value:new THREE.Vector2(9,9)},uLm:{value:new THREE.Vector4(0,0,.026,-.06)},uHd:{value:new THREE.Vector4(0,.12,0,0)}};}
// where the mouth, chin, ears and crown are on the plain head: P rest points, r regions (0-1, 8 per point)
export function landmarks(X,reg,n,U){let ly=0,lz=0,lw=0,w=0,x1=0,top=-1e9,tz=0,chin=1e9;for(let i=0;i<n;i++){const l=reg[i*8+5]/255;if(l>.6){ly+=X[i*3+1]*l;lz+=X[i*3+2]*l;w+=l;x1=Math.max(x1,Math.abs(X[i*3]));}if(X[i*3+1]>top){top=X[i*3+1];tz=X[i*3+2];}}ly/=w||1;lz/=w||1;
  // the chin: the lowest point of the front of the face, near the middle
  for(let i=0;i<n;i++)if(Math.abs(X[i*3])<.012&&X[i*3+2]>lz-.022&&X[i*3+1]<ly&&X[i*3+1]>ly-.09)chin=Math.min(chin,X[i*3+1]);let ex=0,ey=0,ez=0;for(let i=0;i<n;i++)if(X[i*3+1]>ly&&X[i*3+1]<top&&X[i*3]>ex){ex=X[i*3];ey=X[i*3+1];ez=X[i*3+2];}
  U.uLm.value.set(ly,lz,x1,chin);U.uHd.value.set(ey+.012,top,ez,tz-.02);return{ly,lz,x1,chin,top,ear:[ex,ey,ez],crown:tz};}
export function setCut(U,look,under){const h=under?{id:under}:look.hair||{},b=look.beard||{};const S=under&&STYLES[look.hair.id]||{};U.uUn.value.set(S.make==='tie'||S.make==='french'?.0010:9,S.make==='ropes'||S.make==='rows'?(Array.isArray(S.from)?S.from[0]:S.from||0)-.04:9);U.uCut.value.set(CUTS.indexOf(h.id)+1,h.len??1,Math.max(0,BRD.indexOf(b.id)),b.len??1);}
export function fuzzMaterial(U,look){const m=new THREE.MeshStandardMaterial({color:0xffffff,roughness:.62,metalness:0,envMapIntensity:.3,side:THREE.FrontSide,alphaTest:.02,alphaToCoverage:true});m.name='fuzz';const F=m.userData.U={uHair:{value:new THREE.Color('#0b0807')},uBeard:{value:new THREE.Color('#0b0807')},uDen:{value:1},uN:{value:20}};
  m.onBeforeCompile=s=>{Object.assign(s.uniforms,U,F);
    s.vertexShader='attribute vec4 aB;attribute vec3 aRest;attribute float aLay;varying vec3 vR;varying vec2 vU;varying vec2 vLen;varying float vH;varying float vE;\n'+CUT_GLSL+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nvR=aRest;vU=uv;vE=smoothstep(.22,.86,aB.w);vH=aLay;vLen=vec2(cutHair(aRest,aB.w),cutBeard(aRest,aB.z));')
      .replace('#include <skinning_vertex>',`{float L=max(vLen.x,vLen.y),hang=step(vLen.x,vLen.y);float top_=step(5.5,uCut.x)*step(uCut.x,6.5)*(1.-hang);vec3 dir=normalize(mix(objectNormal,mix(vec3(0.,1.,0.),objectNormal,.15),top_)+vec3(0.,-aLay*hang*clamp(L/.018,0.,1.9),hang*aLay*.25));transformed+=dir*(min(L,mix(uUn.x,9.,hang))*aLay+.00012);}
#include <skinning_vertex>`).replace('#include <uv_pars_vertex>','#include <uv_pars_vertex>\n#ifndef USE_UV\n#define FZ_UV\n#endif');
    s.fragmentShader='varying vec3 vR;varying vec2 vU;varying vec2 vLen;varying float vH;varying float vE;uniform vec3 uHair,uBeard;uniform float uDen;uniform float uN;\n'+CUT_GLSL.split('\n')[0]+`
vec3 fzH(vec2 p){vec3 q=fract(vec3(p.xyx)*vec3(.1031,.1030,.0973));q+=dot(q,q.yxz+33.33);return fract((q.xxy+q.yzz)*q.zyx);}
float fzN(vec2 x){vec2 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);return mix(mix(fzH(i).x,fzH(i+vec2(1,0)).x,f.x),mix(fzH(i+vec2(0,1)).x,fzH(i+vec2(1,1)).x,f.x),f.y);}
uniform vec3 uTone;float gFz;vec3 gHv;float gFd;
`+s.fragmentShader.replace('#include <map_fragment>',`
{float L=max(vLen.x,vLen.y),bd=step(vLen.x,vLen.y);if(L<.0002)discard;float h=vH;vec2 u=vU*uDen;float px=max(length(dFdx(u)),length(dFdy(u)));
 // twists: strands gather into little locks as they grow
 float tw=(1.-bd)*step(4.5,uCut.x)*(1.-step(5.5,uCut.x))*smoothstep(.004,.016,L);float lock=1.;
 if(tw>.01){vec2 c=u/13.,ci=floor(c);float bdst=9.;vec2 bc=vec2(0.);for(int a=-1;a<=1;a++)for(int b=-1;b<=1;b++){vec2 q=ci+vec2(float(a),float(b));vec2 o=q+.5+(fzH(q).xy-.5)*.7;float an=h*7.+fzH(q+3.).z*6.28;o+=vec2(cos(an),sin(an))*.16*h;float d=length(c-o);if(d<bdst){bdst=d;bc=o;}}lock=1.-smoothstep(mix(.62,.20,h*h),mix(.80,.34,h),bdst);if(lock<.05&&tw>.5)discard;}
 // two sizes of strand on top of each other, each leaning and curling its own way
 float cov=0.,cl=0.;for(int k=0;k<2;k++){vec2 v=u*(k==0?1.:1.37)+float(k)*17.3;vec2 cell=floor(v);vec3 rn=fzH(cell);float curl=mix(.10,.42,clamp(L/.02,0.,1.));float an=rn.z*6.28+h*mix(2.,9.,clamp(L/.025,0.,1.));vec2 c=cell+.5+(rn.xy-.5)*.5+vec2(cos(an),sin(an))*curl*h;
  float len=.55+.45*rn.y;float rad=mix(.46,.10,pow(clamp(h/len,0.,1.),1.4));float d=length(v-c),aa=max(px,.12);float a=(1.-smoothstep(rad-aa*.5,rad+aa*.5,d))*step(h,len);
  float far=3.14*rad*rad*step(h,len);a=mix(a,far*1.25,smoothstep(.55,1.5,px));if(a>cov){cov=a;cl=rn.x;}}
 gFd=1.;float edge=smoothstep(.0002,.0016,L);float fd=(1.-bd)*(step(2.5,uCut.x)*(1.-step(4.5,uCut.x))+step(6.5,uCut.x));if(fd>.5){float P=pow(smoothstep(.0003,.0088,L/max(vE,.12)),2.5);/* a fade: shorter, thinner and finer hair by hair, never an edge */if(fzH(floor(u/max(1.,px*.8))+5.).z>P*1.2+.015)discard;gFd=smoothstep(.02,.85,P);cov*=mix(.18,1.,smoothstep(.0,.70,P));}if(bd>.5&&fzH(floor(u/max(1.,px))+9.).z>pow(smoothstep(.0004,.0060,L),1.25))discard;cov*=mix(edge,1.,step(.0024,L))*mix(1.,lock,tw);if(cov<.03)discard;gFz=h;
 vec3 col=mix(uHair,uBeard,bd);col*=.72+.62*cl;col+=vec3(.012,.009,.007)*cl;col*=mix(.30,1.,smoothstep(0.,.75,h));/* hair cut to nothing lets the skin through */col=mix(mix(uTone*.52,col,.40),col,gFd);diffuseColor=vec4(col,clamp(cov,0.,1.));}`)
     .replace('#include <roughnessmap_fragment>','float roughnessFactor=mix(1.,mix(.95,.74,gFz),gFd);');};
  m.customProgramCacheKey=()=>'fuzz12';return m;}
// the strands over a head: one draw, `layers` copies of the skin where something can grow, sharing the head's own points (so its shape and its talking carry over)
export function growFuzz(head,U,{layers=20,T}){const g=new THREE.InstancedBufferGeometry(),H=head.geometry;for(const k of ['position','normal','uv','aRest','aB','skinIndex','skinWeight'])g.setAttribute(k,H.attributes[k]);g.morphAttributes=H.morphAttributes;g.morphTargetsRelative=true;
  const L=new Float32Array(layers);for(let i=0;i<layers;i++)L[i]=(i+.35)/layers;g.setAttribute('aLay',new THREE.InstancedBufferAttribute(L,1));g.instanceCount=layers;const B=H.attributes.aB.array,o=[];for(let f=0;f<T.length;f+=3){let k=0;for(let j=0;j<3;j++){const v=T[f+j];k=Math.max(k,B[v*4+2],B[v*4+3]);}if(k>.12)o.push(T[f],T[f+1],T[f+2]);}g.setIndex(o);g.boundingSphere=new THREE.Sphere(new THREE.Vector3(),1e3);return g;}
// where a beard can grow at all, 0-1: down from the sideburn in front of the ear, along the cheek to the corner of the mouth, over the lip, round the chin and under the jaw; never on the lips, the
// nose or the ear. (The painted region had gaps along the jaw, so a full beard came out as patches, 2026-12-26.) Metres on the plain head.
export function beardArea(x,y,z,lips,nose,M){const s=(a,b,v)=>{const t=Math.min(1,Math.max(0,(v-a)/(b-a)));return t*t*(3-2*t);},ax=Math.abs(x),[ex,ey,ez]=M.ear;
  const front=s(ez+.021,ez+.030,z);                                             // in front of the ear
  const k=Math.min(1,Math.max(0,(ax-M.x1)/(ex-M.x1))),up=M.ly+.016+(ey+.030-M.ly-.016)*(k*.35+.65*Math.pow(k,4));   // the cheek line: low by the mouth, up to the sideburn
  const top=ax<M.x1*1.02?1-s(M.ly+.0155,M.ly+.0195,y):1-s(up-.013,up+.005,y);
  const low=M.chin-.010+.052*k*k,neck=s(low-.010,low+.012,y);                     // the neck line, higher toward the ear
  return front*top*neck*(1-s(.12,.5,lips))*(1-s(.5,.95,nose)*(y>M.ly+.012?1:0));}
// strands across the picture's width so one is about .55 mm apart on this head
export function density(X,uv,T,B){let a=0,u=0;for(let f=0;f<T.length;f+=3){const [p,q,r]=[T[f],T[f+1],T[f+2]];if(Math.max(B[p*4+2],B[p*4+3])<.5)continue;const e=[0,1,2].map(k=>X[q*3+k]-X[p*3+k]),d=[0,1,2].map(k=>X[r*3+k]-X[p*3+k]);a+=Math.hypot(e[1]*d[2]-e[2]*d[1],e[2]*d[0]-e[0]*d[2],e[0]*d[1]-e[1]*d[0]);u+=Math.abs((uv[q*2]-uv[p*2])*(uv[r*2+1]-uv[p*2+1])-(uv[q*2+1]-uv[p*2+1])*(uv[r*2]-uv[p*2]));}return Math.sqrt(a/Math.max(u,1e-9))/.00062;}
