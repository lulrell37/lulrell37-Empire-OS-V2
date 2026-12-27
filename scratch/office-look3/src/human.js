// The new people in the game (owner, 2026-12-26: "I need real characters… GTa 6 level realism", "1 male and female base… every new character starts from there"). humanMesh.js works out
// the body for any shape; here it gets the game's skeleton, its skin, eyes, hair and clothes, and the soft parts that follow through (women only, adults only).
import {cullBody} from './bodyCull.js';
import {simTex,readable} from './simTex.js';import {live,gone} from './nearPics.js';
import * as THREE from 'three';
import {fetchBuf,url} from './stream.js';
import {readShapes} from './shapeKit.js';
import {HumanMesh,readBin,readWear,NB,all} from './humanMesh.js';
import {SoftBody} from './softBody.js';
import {splitWear,laySplit,normalsOf,spread,spreadBones} from './wearSmooth.js';
import {ownParts,layOwn,layOwnG} from './ownWear.js';
import {STYLES,isStrand,hairMesh,strandMaterial} from './strands.js';import {hairFor} from './hairFor.js';
import {NEAT_GLSL,neatHairs,browNeat} from './neatBrow.js';
import {beardArea,CUT_GLSL,cutUniforms,landmarks,setCut,fuzzMaterial,growFuzz,density,isShort} from './fuzz.js';
const D='assets/sim/',tl=()=>new THREE.TextureLoader();
const once=new Map(),get=(k,f)=>{if(!once.has(k)){const p=f();once.set(k,p);p.catch(()=>once.delete(k));}return once.get(k);};
export const shapes=()=>get('shapes',async()=>readShapes(await fetchBuf(D+'shapes.bin')));
export const mesh=sex=>get('mesh'+sex,async()=>{const [b,k,r]=await Promise.all([fetchBuf(D+`human_${sex}.bin`),shapes(),fetchBuf(D+'regions.bin')]);const B=readBin(b);k.waistLine(B.A.rest);const kit=Object.assign(Object.create(Object.getPrototypeOf(k)),k,{mid:null}),h=new HumanMesh(B,kit);h.sex=sex;h.reg=new Uint8Array(r);return h;});
export const wearList=()=>get('wear',async()=>JSON.parse(new TextDecoder().decode(await fetchBuf(D+'wear.json'))));
const garment=id=>get('g:'+id,async()=>readWear(await fetchBuf(D+`wear/${id}.bin`)));
const tex=(f,srgb)=>get('t:'+f,()=>simTex(D+f,srgb));
// a picture's own average colour, where it isn't empty
// the usual colour of a piece, taken only where this piece uses its picture (a shirt and trousers can share one)
const avgs=new Map();function average(t,uv,id=t){if(avgs.has(id))return avgs.get(id);if(!uv){uv=[];for(let y=0;y<64;y++)for(let x=0;x<64;x++)uv.push((x+.5)/64,(y+.5)/64);}const c=document.createElement('canvas');c.width=c.height=64;const g=c.getContext('2d',{willReadFrequently:true});g.drawImage(readable(t),0,0,64,64);c.width=c.height=256;g.drawImage(readable(t),0,0,256,256);const d=g.getImageData(0,0,256,256).data,s=[0,0,0];let n=0,k=new THREE.Color();const step=Math.max(1,Math.floor(uv.length/2/4000)),fr=v=>v-Math.floor(v);for(let q=0;q<uv.length/2;q+=step){const x=Math.min(255,Math.floor(fr(uv[q*2])*256)),y=Math.min(255,Math.floor((1-fr(uv[q*2+1]))*256)),i=(y*256+x)*4;if(d[i+3]<128||id===t&&d[i]+d[i+1]+d[i+2]<30)continue;k.setRGB(d[i]/255,d[i+1]/255,d[i+2]/255,THREE.SRGBColorSpace);s[0]+=k.r;s[1]+=k.g;s[2]+=k.b;n++;}const o=new THREE.Color(...s.map(v=>v/(n||1)));avgs.set(id,o);return o;}

// ---- skin: light goes in and comes out red a little way on (soft edge to every shadow), two layers of shine (skin and the oil on it), any tone, make-up and beard shadow
const NOISE='float hh(vec3 p){p=fract(p*.3183099+.1);p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}float n3(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);return mix(mix(mix(hh(i),hh(i+vec3(1,0,0)),f.x),mix(hh(i+vec3(0,1,0)),hh(i+vec3(1,1,0)),f.x),f.y),mix(mix(hh(i+vec3(0,0,1)),hh(i+vec3(1,0,1)),f.x),mix(hh(i+vec3(0,1,1)),hh(i+vec3(1,1,1)),f.x),f.y),f.z);}';
// the soft parts' offsets this frame, laid on after the bones: aSoft = how much of chest / backside / belly / limb a point is; left and right by which side it is on
const SOFT_V='attribute vec4 aSoft;uniform vec3 uSo[9];\n';
const softly=(s,U)=>{if(!U)return;s.uniforms.uSo=U;s.vertexShader=SOFT_V+s.vertexShader.replace('#include <skinning_vertex>',`#include <skinning_vertex>
{float lf=smoothstep(-.012,.012,position.x),leg=step(position.y,uSoLeg);float lim=abs(aSoft.w);vec3 so=mix(uSo[1],uSo[0],lf)*aSoft.x+mix(uSo[3],uSo[2],lf)*aSoft.y+uSo[4]*aSoft.z+mix(mix(uSo[8],uSo[7],lf),mix(uSo[6],uSo[5],lf),leg)*lim;transformed+=so;}`).replace('#include <common>','#include <common>\nuniform float uSoLeg;');s.uniforms.uSoLeg=U.leg;};
const SOFT_KEYS=['breast-l','breast-r','butt-l','butt-r','belly','thigh-l','thigh-r','arm-l','arm-r'];
// the head's picture and the body's meet at the neck: the body's is balanced so both give the same colour there
function pixels(t){const c=document.createElement('canvas');c.width=c.height=512;const g=c.getContext('2d',{willReadFrequently:true});g.drawImage(readable(t),0,0,512,512);const d=g.getImageData(0,0,512,512).data,k=new THREE.Color();return(u,v)=>{const x=Math.min(511,Math.max(0,Math.round(u*512-.5))),y=Math.min(511,Math.max(0,Math.round((1-v)*512-.5)));/* the seam runs along the edge of the picture's island, where black is mixed in: the clean skin just inside it is what counts */let i=(y*512+x)*4,m=-1;for(let a=-4;a<5;a++)for(let b=-4;b<5;b++){const X=x+a,Y=y+b;if(X<0||Y<0||X>511||Y>511)continue;const j=(Y*512+X)*4,l=d[j]+d[j+1]+d[j+2];if(l>m){m=l;i=j;}}k.setRGB(d[i]/255,d[i+1]/255,d[i+2]/255,THREE.SRGBColorSpace);return[k.r,k.g,k.b];};}
const seams=new Map();function seamAverage(key,lv,hm,bm,rest){if(seams.has(key))return seams.get(key);let zf=-9;for(const v of lv.head.P)zf=Math.max(zf,rest[v*3+2]);const h=pixels(hm),b=pixels(bm),at=new Map();lv.head.P.forEach((v,i)=>at.set(v,i));const s=[0,0,0],q=[0,0,0];let n=0;lv.body.P.forEach((v,i)=>{const j=at.get(v);if(j===undefined||rest[v*3+2]>zf-.055)return;/* the mouth and the eye sockets meet the body's sheet too: only the ring round the neck counts */const x=h(lv.head.uv[j*2],lv.head.uv[j*2+1]),y=b(lv.body.uv[i*2],lv.body.uv[i*2+1]);n++;for(let k=0;k<3;k++){s[k]+=x[k];q[k]+=y[k];}});const a=average(hm),o=n?new THREE.Color(q[0]/s[0]*a.r,q[1]/s[1]*a.g,q[2]/s[2]*a.b):average(bm);
  // for even skin: the neck's own tone, the face's (forehead, cheeks, chin; no lips or lids), and how high the neck is
  const F=[];let ny=0,nk=0;lv.body.P.forEach(v=>{if(at.has(v)&&rest[v*3+2]<=zf-.055){ny+=rest[v*3+1];nk++;}});lv.head.P.forEach((v,j)=>{if(rest[v*3+2]<zf-.060||rest[v*3+2]>zf-.01)return;F.push(h(lv.head.uv[j*2],lv.head.uv[j*2+1]));});/* lips, lids, nostrils and under the chin are darker than her face is: the clear skin is the lighter part of what is left */F.sort((p,q)=>p[0]+p[1]+p[2]-q[0]-q[1]-q[2]);const clear=F.slice(F.length*.6|0,Math.max(1,F.length*.95|0)),md=k=>clear.reduce((z,p)=>z+p[k],0)/clear.length,av=[a.r,a.g,a.b];
  o.even={low:lowTex(bm),seam:new THREE.Vector3(...s.map((v,k)=>n?v/n/av[k]:1)),face:new THREE.Vector3(...av.map((w,k)=>F.length?md(k)/w:1)),neck:nk?ny/nk:1.5};seams.set(key,o);return o;}
// the wide patches of a skin picture without its marks (black outside the skin and the red insides left out): divided away, legs, knees and arms are one tone and every pore stays
function lowTex(t){const M=128,c=document.createElement('canvas');c.width=c.height=512;const g=c.getContext('2d',{willReadFrequently:true});g.drawImage(readable(t),0,0,512,512);const d=g.getImageData(0,0,512,512).data,k=new THREE.Color();let A=new Float32Array(M*M*4);for(let y=0;y<512;y++)for(let x=0;x<512;x++){const i=(y*512+x)*4;if(d[i]+d[i+1]+d[i+2]<150||d[i]>d[i+1]*2.4)continue;k.setRGB(d[i]/255,d[i+1]/255,d[i+2]/255,THREE.SRGBColorSpace);const o=((y>>2)*M+(x>>2))*4;A[o]+=k.r;A[o+1]+=k.g;A[o+2]+=k.b;A[o+3]++;}
  const blur=(S,r)=>{for(const [sx,sy] of [[1,0],[0,1]]){const B=new Float32Array(S.length);for(let y=0;y<M;y++)for(let x=0;x<M;x++)for(let j=-r;j<=r;j++){const X=x+j*sx,Y=y+j*sy;if(X<0||Y<0||X>=M||Y>=M)continue;const w=Math.exp(-2*j*j/(r*r)),a=(y*M+x)*4,b=(Y*M+X)*4;for(let q=0;q<4;q++)B[a+q]+=S[b+q]*w;}S=B;}return S;};
  const near=blur(A,3),far=blur(A,14),g2=c.getContext('2d');c.width=c.height=M;const im=g2.createImageData(M,M);for(let i=0;i<M*M;i++){const S=near[i*4+3]>.5?near:far,w=S[i*4+3]||1;k.setRGB(S[i*4]/w,S[i*4+1]/w,S[i*4+2]/w).convertLinearToSRGB();im.data[i*4]=k.r*255;im.data[i*4+1]=k.g*255;im.data[i*4+2]=k.b*255;im.data[i*4+3]=255;}g2.putImageData(im,0,0);const o=new THREE.CanvasTexture(c);o.colorSpace=THREE.SRGBColorSpace;o.generateMipmaps=false;o.minFilter=o.magFilter=THREE.LinearFilter;return o;}
export function skinLook(){const c=h=>({value:new THREE.Color(h)});return{uTone:c('#8a5a3c'),uAvg:c('#808080'),uLip:c('#7a2a2a'),uLipK:{value:0},uLipGloss:{value:0},uLid:c('#4a2a30'),uLidK:{value:0},uBlush:c('#b0453a'),uBlushK:{value:0},uLiner:{value:0},uBrowK:{value:0},uNeat:{value:0},uThick:{value:0},uSame:{value:0},uEven:{value:0},uStub:c('#120c08'),uStubK:{value:0},uScalpK:{value:0},uCover:{value:0},uFreckle:{value:0},uAge:{value:0},uOil:{value:.35},uNail:c('#a03040'),uBrow:c('#0d0907'),uNailK:{value:0},...cutUniforms()};}
export function skinMaterial(maps,look,part,soft){const m=new THREE.MeshStandardMaterial({map:maps.map,normalMap:maps.n,aoMap:maps.o,roughnessMap:maps.o,roughness:1,metalness:0,envMapIntensity:.9});m.name='skin';m.normalScale.set(part==='head'?.85:.9,part==='head'?.85:.9);m.aoMapIntensity=.8;
  const uA={value:maps.avg||average(maps.map)};m.userData.look=look;m.onBeforeCompile=s=>{const ev=uA.value.even;if(ev)s.defines={...s.defines,EVEN:1};Object.assign(s.uniforms,look,ev?{uLow:{value:ev.low},uSeam:{value:ev.seam},uFace:{value:ev.face},uNeck:{value:ev.neck}}:{},{uAvg:uA,uHeadPart:{value:part==='head'?1:0}});softly(s,soft);
    s.vertexShader='attribute vec4 aA;attribute vec4 aB;attribute vec3 aRest;attribute float aLine;varying float vLn;varying vec4 vA;varying vec4 vB;varying vec3 vR;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nvA=aA;vB=aB;vR=aRest;vLn=aLine;');
    s.fragmentShader=s.fragmentShader.replace('#include <common>',`#include <common>
varying float vLn;uniform float uBrowK,uEven;varying vec4 vA;varying vec4 vB;varying vec3 vR;uniform vec3 uTone,uAvg,uLip,uLid,uBlush,uStub,uNail;uniform float uLipK,uLipGloss,uLidK,uBlushK,uLiner,uStubK,uScalpK,uFreckle,uAge,uOil,uNailK,uHeadPart,uCover;uniform vec3 uBrow;
#ifdef EVEN
uniform sampler2D uLow;uniform vec3 uSeam,uFace;uniform float uNeck;
#endif
vec3 gSoftN;float gLip;
${CUT_GLSL}${NOISE}${NEAT_GLSL}`).replace('#include <map_fragment>',`#include <map_fragment>
{vec3 raw=diffuseColor.rgb;float lum=dot(uTone,vec3(.2126,.7152,.0722)),light=smoothstep(.05,.5,lum);
// the picture's own marks, laid on the tone he picked; on light skin the same marks are fainter and redder
vec3 f=clamp(raw/uAvg,.05,4.);
#ifdef EVEN
vec3 q=clamp(raw/max(texture2D(uLow,vMapUv).rgb,vec3(.02)),.3,2.);float ql=dot(q,vec3(.3333));/* pores stay; red knees and dark patches do not */q=mix(vec3(ql),q,.25)*pow(max(ql,.05),-.35);
f=mix(f,q*mix(uSeam,uFace,smoothstep(uNeck-.03,uNeck-.13,vR.y)),uEven);
#endif
f=pow(f,vec3(mix(1.,.62,light)));vec3 c=uTone*f;float lipM=smoothstep(.35,.8,vB.y);gLip=lipM;
c=mix(c,c*vec3(1.16,.86,.86),light*.5*(vA.x*.7+vA.y*.8));                                        // blood in the nose and cheeks
c=mix(c,mix(c*vec3(1.05,.72,.72),uTone*vec3(1.02,.62,.6),.35),lipM*light*.85);
float fk=smoothstep(.62,.7,n3(vR*430.))*smoothstep(.35,.6,n3(vR*90.+7.));c=mix(c,c*vec3(.62,.46,.36),fk*uFreckle*clamp(vA.x+vA.y*1.1+.12,0.,1.));
c=mix(c,uBlush*(.35+.65*lum/.2)*.6+c*.4,uBlushK*vA.y*.55);
float lid=smoothstep(.2,.8,vA.w);c=mix(c,uLid*(.7+.6*n3(vR*600.)),uLidK*lid*.75);
c=mix(c,uLip*(.55+.45*clamp(dot(raw/uAvg,vec3(.333)),0.,1.6)),uLipK*lipM*.9);
float g1=n3(vR*vec3(1900.,1500.,1900.)),st=smoothstep(.5,.75,g1);c=mix(c,mix(c*vec3(.72,.74,.78),uStub,st*.8),uStubK*smoothstep(.15,.7,vB.z)*.72);
c=mix(c,uTone*(.86+.10*st),smoothstep(.04,.55,vB.w)*.88);float hl=cutHair(vR,vB.w),bl=cutBeard(vR,vB.z);c=mix(c,mix(c*.6,uStub,.5+.45*st),max(uScalpK*smoothstep(.1,.75,vB.w)*step(uCut.x,.5)*.92,max(pow(clamp((hl-.0003)/.0056,0.,1.),.45)*.94,smoothstep(.0,.004,bl)*.85)));
c=mix(c,mix(c*.55,uBrow,.55),uHeadPart*smoothstep(.12,.8,vB.x)*(.62+.3*st)*(1.-uBrowK));
// filled brows: a soft even base with fine strokes lying outward and up, crisp below, feathered at the inner end
{float sx=vR.x<0.?-1.:1.,sk=n3(vec3((vR.x*sx*.55-vR.y)*2600.,(vR.x*sx+vR.y*.5)*240.,3.)),bk=smoothstep(.14,.50,vB.x+(sk-.5)*.12);if(uNeat>0.)bk=mix(bk,neatBrow(vR,(sk-.5)*2.)*.96,uNeat);c=mix(c,mix(c*.30,uBrow,.70),uHeadPart*uBrowK*bk*(.80+.16*sk));}
// liner: a dark line along the roots of the lashes, smudged a little outward
{float ln=smoothstep(.30,.78,vLn);c=mix(c,vec3(.010,.007,.007),uHeadPart*uLiner*ln*.94);c=mix(c,c*vec3(.50,.40,.38),uHeadPart*uLiner*smoothstep(.02,.4,vLn)*(1.-ln)*.8);}c=mix(c,uNail,uNailK*step(.5,vB.x)*(1.-uHeadPart));diffuseColor.rgb=c;}`)
    .replace('#include <roughnessmap_fragment>',`#include <roughnessmap_fragment>
roughnessFactor=clamp(roughnessFactor*mix(1.42,.72,uOil),.2,1.);roughnessFactor=mix(roughnessFactor,.2,uLipGloss*gLip);roughnessFactor=mix(roughnessFactor,.95,clamp(uScalpK,0.,1.)*vB.w);roughnessFactor=mix(roughnessFactor,.18,uNailK*step(.5,vB.x)*(1.-uHeadPart));`)
    .replace('#include <normal_fragment_maps>','gSoftN=normal;\n#include <normal_fragment_maps>')
    .replace('#include <lights_physical_pars_fragment>',`#include <lights_physical_pars_fragment>
void RE_Direct_Skin(const in IncidentLight directLight,const in vec3 geometryPosition,const in vec3 geometryNormal,const in vec3 geometryViewDir,const in vec3 geometryClearcoatNormal,const in PhysicalMaterial material,inout ReflectedLight reflectedLight){
 vec3 L=directLight.direction;float nl=dot(geometryNormal,L),ns=dot(gSoftN,L);vec3 w=vec3(.27,.12,.075),d=vec3(mix(nl,ns,.75),mix(nl,ns,.35),mix(nl,ns,.2));
 vec3 irr=clamp((d+w)/((1.+w)*(1.+w)),0.,1.)*directLight.color;float sp=saturate(nl);
 PhysicalMaterial mA=material;mA.specularColor*=.75;mA.specularF90=1.;vec3 s1=BRDF_GGX(L,geometryViewDir,geometryNormal,mA);mA.roughness=max(.12,material.roughness*.58);vec3 s2=BRDF_GGX(L,geometryViewDir,normalize(mix(geometryNormal,gSoftN,.5)),mA);
 reflectedLight.directSpecular+=sp*directLight.color*(s1*.56+s2*.20);reflectedLight.directDiffuse+=irr*BRDF_Lambert(material.diffuseColor);}
#undef RE_Direct
#define RE_Direct RE_Direct_Skin`).replace('#include <opaque_fragment>',`{// shade: light from the open sky falls from above, so brow, cheek and nose stay lit and what is under them goes warm and dark; the sky lies on the skin as a soft sheen
 vec3 Up=normalize((viewMatrix*vec4(0.,1.,0.,0.)).xyz),V=normalize(vViewPosition),amb=reflectedLight.indirectDiffuse/max(material.diffuseColor,vec3(.004));float u=dot(gSoftN,Up)*.5+.5,nv=saturate(dot(normal,V)),up=smoothstep(.12,.95,dot(normal,Up)*.5+.5);
 vec3 dif=reflectedLight.indirectDiffuse*mix(vec3(.74,.64,.60),vec3(1.13),smoothstep(.10,.85,u)),sh=amb*(.030+.30*pow(1.-nv,4.))*up*mix(.7,1.35,uOil);
 float un=uHeadPart*max(max(vA.z,uBrowK*.55*(uNeat>0.?neatBrow(vR,0.):smoothstep(.14,.5,vB.x))),uCover*smoothstep(.02,.5,vB.w));outgoingLight+=dif-reflectedLight.indirectDiffuse+sh;
 // under hair, and in the seam of the lips, no light glances off: what is covered goes soft and dark
 vec3 lit=reflectedLight.directSpecular+reflectedLight.indirectSpecular+sh;outgoingLight-=lit*un*.96;outgoingLight*=mix(vec3(1.),mix(vec3(.66,.60,.57),vec3(.20,.10,.09),step(uCover*smoothstep(.02,.5,vB.w),vA.z)),un);}
#include <opaque_fragment>`);};m.customProgramCacheKey=()=>'skin22'+(uA.value.even?'e':'')+(soft?'s':'');return m;}

// ---- eyes: iris fibres, the dark ring, a white that is never white, veins, pink corners; clear and wet over it
export function eyeMaterial(o={}){const U={uIris:{value:new THREE.Color(o.color||'#5a3015')},uPupil:{value:.135},uRed:{value:0}};const m=new THREE.MeshPhysicalMaterial({color:0xffffff,roughness:.5,metalness:0,clearcoat:1,clearcoatRoughness:.04,envMapIntensity:.32});m.name='eyes2';m.userData.U=U;
  m.onBeforeCompile=s=>{Object.assign(s.uniforms,U);s.vertexShader='attribute vec3 aEye;varying vec3 vE;varying vec3 vEV;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nvE=aEye;');
    s.fragmentShader=s.fragmentShader.replace('#include <common>',`#include <common>\nvarying vec3 vE;uniform vec3 uIris;uniform float uPupil,uRed;${NOISE}`).replace('#include <map_fragment>',`
{vec3 e=vE;float r=length(e.xy),a=atan(e.y,e.x);vec3 dir=vec3(e.xy/max(r,.001),0.);
float fib=n3(vec3(dir.xy*11.,r*9.)),fi2=n3(vec3(dir.xy*26.,r*5.+3.)),wob=(n3(vec3(dir.xy*3.,1.))-.5)*.035;
vec3 ir=mix(uIris*.75,uIris*3.4+vec3(.035,.018,.007),smoothstep(.3,.75,fib*.6+fi2*.4));ir=mix(ir,uIris*3.9+vec3(.07,.034,.011),.5*(1.-smoothstep(0.,.075,abs(r+wob-uPupil-.07))));
ir=mix(ir,vec3(.012,.007,.005),smoothstep(.28,.378,r));ir=mix(vec3(.0015),ir,smoothstep(uPupil-.014,uPupil+.014,r+wob*.2));
float v=1.-smoothstep(0.,.03,abs(n3(e*5.5)*.6+n3(e*13.)*.4-.5));vec3 wh=mix(vec3(.52,.475,.44),vec3(.42,.30,.255),smoothstep(.5,1.,r));wh=mix(wh,vec3(.45,.13,.09),v*smoothstep(.42,.8,r)*(.35+uRed));wh=mix(wh,vec3(.46,.20,.165),smoothstep(.55,.75,-e.x)*.8);
diffuseColor.rgb=mix(ir,wh,smoothstep(.365,.42,r));diffuseColor.rgb*=mix(1.,.52,smoothstep(.16,.62,e.y))*mix(1.,.8,smoothstep(.3,.75,-e.y));}`);};m.customProgramCacheKey=()=>'eye5';return m;}

// ---- cloth cut out of the body itself, a hair's width off it: underwear, swimwear, leggings, tanks. It fits every shape there is.
const CUT={briefs:0,bra:1,tank:2,leggings:3,shorts:4,socks:5};
function clothMaterial(kind,o,M,soft){const U={uKind:{value:CUT[kind]},uCol:{value:new THREE.Color(o.color||'#1b1b1e')},uHip:{value:M.hip},uCr:{value:M.crotch},uWa:{value:M.waist},uCh:{value:M.chest},uSh:{value:M.shoulder},uKn:{value:M.knee},uAn:{value:M.ankle},uF:{value:M.f}};
  const m=new THREE.MeshPhysicalMaterial({roughness:.82,metalness:0,side:THREE.FrontSide,sheen:.35,sheenRoughness:.6,sheenColor:new THREE.Color(o.color||'#1b1b1e').lerp(new THREE.Color('#fff'),.25)});m.name='cloth-'+kind;m.userData.U=U;
  m.onBeforeCompile=s=>{Object.assign(s.uniforms,U);softly(s,soft);s.vertexShader='attribute vec3 aRest;varying vec3 vR;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nvR=aRest;');
    s.fragmentShader=s.fragmentShader.replace('#include <common>',`#include <common>
varying vec3 vR;uniform vec3 uCol;uniform float uKind,uHip,uCr,uWa,uCh,uSh,uKn,uAn,uF;
float cutd(){float x=abs(vR.x),y=vR.y,z=vR.z,arm=x-.27;float d;
 if(uKind<.5)d=max(y-(uHip+.055),mix(uCr-.10,uCr-.012+max(0.,x-.03)*mix(1.05,.55,step(0.,-z)),uF)-y);
 else if(uKind<1.5){float neck=uCh+.035+x*x*3.;float strap=abs(x-.083)-.021;d=max(uCh-.105-y,min(y-neck-.03,max(strap,y-uSh-.2)));d=max(d,min(x-(.135+max(0.,uCh+.05-y)*.9),strap));}
 else if(uKind<2.5){float hole=min(y-(uCh+.055+x*x*5.),.060-x),armh=x-(.122+max(0.,uCh+.075-y)*.55+max(0.,uCh-.02-y)*3.);d=max(uHip-.02-y,max(hole,armh));}
 else if(uKind<3.5)d=max(y-(uWa+.01),uAn+.03-y);else if(uKind<4.5)d=max(y-(uWa+.0),uCr-.17-y);else d=y-(uAn+.07);
 if(uKind>.5&&uKind<2.5)d=max(d,x-.30);else if(uKind<4.5)d=max(d,step(.36,x)*step(uCr-.35,y)*1.);return d;}`).replace('#include <map_fragment>',`float cd=cutd();if(cd>0.)discard;float hem=smoothstep(-.012,-.0105,cd);vec2 wv=vec2(vR.x+vR.z,vR.y)*2600.;float kn=.5+.5*sin(wv.x)*sin(wv.y);diffuseColor.rgb=uCol*(.82+.26*kn)*mix(1.,.74,hem*step(-.0115,cd)*(1.-smoothstep(-.0105,-.0085,cd)))*mix(1.,1.12,smoothstep(-.010,-.004,cd));`);
    };m.customProgramCacheKey=()=>'skincloth4'+(soft?'s':'');return m;}

// ---- what cloth does on a body (2026-12-26): folds that drag from the armpits, gather where a top meets the waist and stack above the hem of a trouser leg, hollows a little darker,
// and no cloth brighter than cloth is (white cotton gives back about two thirds of the light: any more and it glowed in the sun)
const FOLD=`varying vec3 vFo;uniform vec4 uFm;uniform vec4 uFl;uniform float uFk;
float rdg(vec3 p){float d=2.*n3(p)-1.;float a=1.-sqrt(d*d+.035);return max(a,0.)*max(a,0.)*1.5;}
float foldH(vec3 p){float x=sqrt(p.x*p.x+.0006),h=0.;vec3 s=vec3(p.x*7.,p.y+p.x*.05,p.z*7.);
 if(uFk<1.5){vec2 a=vec2(x-.175,p.y-(uFm.y+.075));float r=length(a);vec2 u=a/max(r,.02);
  h+=rdg(vec3(u*2.1+p.x*2.,r*3.5+p.z*6.))*.0085*smoothstep(.30,.10,r)*smoothstep(.03,.12,r)*smoothstep(.205,.150,x)*smoothstep(.07,-.05,a.y);
  float w=exp(-pow((p.y-(uFm.x-.05))/.10,2.));h+=rdg(vec3(s.x*.75,p.y*15.+x*7.+n3(p*7.)*2.4,s.z*.8+3.))*.0100*w;
  h+=rdg(vec3(p.x*11.+p.y*4.+n3(p*4.5)*3.,p.y*3.2-x*3.,p.z*10.+9.))*.0075*(1.-w*.6)*smoothstep(uFm.y+.10,uFm.y-.10,p.y);
  float sl=smoothstep(.17,.22,x);h+=rdg(vec3(p.x*13.,p.y*12.+x*9.,p.z*9.+5.))*.0065*sl;}
 else{vec2 a=vec2(x,p.y-uFm.z);float r=length(a);vec2 u=a/max(r,.015);h+=rdg(vec3(u*2.6+p.x*2.,r*4.+p.z*6.))*.0075*smoothstep(.25,.06,r)*smoothstep(.0,.05,r);
  float hipc=exp(-pow((p.y-uFm.z-.055)/.05,2.))*smoothstep(.03,.09,x);h+=rdg(vec3(s.x*.7,p.y*22.-x*15.,s.z))*.0055*hipc;
  float kn=exp(-pow((p.y-uFl.x)/.075,2.));h+=rdg(vec3(s.x*.9,p.y*22.+n3(p*9.)*2.,s.z*.9))*.0075*kn*(.5+.5*smoothstep(.03,-.03,p.z));
  float an2=smoothstep(uFl.y+.20,uFl.y+.02,p.y);h+=rdg(vec3(s.x*.6+n3(p*6.),p.y*27.+n3(p*10.)*2.,s.z*.6))*.0100*an2;}
 return h;}`;
function folded(m,kind,M){const U={uFm:{value:new THREE.Vector4(M.waist,M.chest,M.crotch,M.hip)},uFl:{value:new THREE.Vector4(M.knee,M.ankle,0,0)},uFk:{value:kind},uFa:{value:1}};m.userData.fold=U;const f=m.onBeforeCompile,key=m.customProgramCacheKey();
  m.onBeforeCompile=s=>{f.call(m,s);Object.assign(s.uniforms,U);s.vertexShader='attribute vec3 aFo;varying vec3 vFo;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nvFo=aFo;');
    s.fragmentShader=s.fragmentShader.replace('#include <common>',`#include <common>
uniform float uFa;${NOISE}
${FOLD}`).replace('#include <alphamap_fragment>',`{${kind?'float fo=foldH(vFo);diffuseColor.rgb*=mix(1.,mix(.80,1.04,smoothstep(.0002,uFk<1.5?.0036:.0050,fo)),uFa);':''}float mx=max(diffuseColor.r,max(diffuseColor.g,diffuseColor.b));diffuseColor.rgb*=1./(1.+max(0.,mx-.42)*1.05);}
#include <alphamap_fragment>`).replace('#include <normal_fragment_maps>',`#include <normal_fragment_maps>
${kind?'{float fq=uFa*(uFk<1.5?2.5:1.),fh=foldH(vFo),hX=(foldH(vFo+dFdx(vFo))-fh)*fq,hY=(foldH(vFo+dFdy(vFo))-fh)*fq;vec3 fX=dFdx(-vViewPosition),fY=dFdy(-vViewPosition),fA=cross(fY,normal),fB=cross(normal,fX);float fT=dot(fX,fA);vec3 fG=sign(fT)*(hX*fA+hY*fB);normal=normalize(abs(fT)*normal-fG*.9);}':''}`);};
  m.customProgramCacheKey=()=>key+'fold3'+(kind?1:0);return m;}

const _bm=new THREE.Matrix4(),_bv=new THREE.Vector3(),_bq=new THREE.Quaternion();
const FACE=['smile','open','wide','round','press','blink','brows'];
// what never changes from one person to the next of the same base body: worked out once, kept (every walk up to somebody used to do it all again: over half a second of held picture)
function baseSums(H,L,LM,softW){const K=H._sums||(H._sums={}),id=L+(softW?'s':'');if(K[id])return K[id];K[id]=(async()=>{
    const lv=tempo.easy?await slow(H.levelG(L)):H.level(L);await moment();const rest=H.refine(H.A.rest,L),reg=k=>{const o=new Float32Array(lv.np);for(let i=0;i<lv.np;i++)for(const [v,w] of lv.mix[i])o[i]+=w*H.reg[v*8+k]/255;return o;},R=[],nail=new Float32Array(lv.np);for(let k=0;k<8;k++){R.push(reg(k));await moment();}{const N=new Set(H.M.groups.fingernails);for(let i=0;i<lv.np;i++)for(const [v,w] of lv.mix[i])if(N.has(v))nail[i]+=w;}
    for(let v=0;v<lv.np;v++)R[6][v]=beardArea(rest[v*3],rest[v*3+1],rest[v*3+2],R[5][v],R[0][v],LM);
    // how much brow hair stands over each point of the face (a soft shade under the brows' own strands)
    const brow=new Float32Array(lv.np);{const P=H.A.browP,c=.004,G=new Map(),kk=(x,y,z)=>`${Math.floor(x/c)},${Math.floor(y/c)},${Math.floor(z/c)}`;for(let i=0;i<P.length;i+=3){const k=kk(P[i],P[i+1],P[i+2]);let a=G.get(k);if(!a)G.set(k,a=[]);a.push(i);}let top=0;for(let v=0;v<lv.np;v++){if(v%1000===0)await moment();let s=0;const x=rest[v*3],y=rest[v*3+1],z=rest[v*3+2];for(let a=-1;a<2;a++)for(let b=-1;b<2;b++)for(let d=-1;d<2;d++)for(const i of G.get(kk(x+a*c,y+b*c,z+d*c))||[]){const q=Math.hypot(P[i]-x,P[i+1]-y,P[i+2]-z)/.0042;if(q<1)s+=(1-q*q)**2;}brow[v]=s;top=Math.max(top,s);}for(let v=0;v<lv.np;v++)brow[v]=Math.min(1,brow[v]/(top*.45||1));}
    await moment();
    // how close each point lies to the roots of the lashes (the line of liner)
    const line=new Float32Array(lv.np);if(L){const P=H.A.lashP,c=.004,G=new Map(),kk=(x,y,z)=>`${Math.floor(x/c)},${Math.floor(y/c)},${Math.floor(z/c)}`;for(let i=0;i<P.length;i+=3){const k=kk(P[i],P[i+1],P[i+2]);let a=G.get(k);if(!a)G.set(k,a=[]);a.push(i);}for(let v=0;v<lv.np;v++){if(v%1000===0)await moment();let m=1;const x=rest[v*3],y=rest[v*3+1],z=rest[v*3+2];if(z<0)continue;for(let a=-1;a<2;a++)for(let b=-1;b<2;b++)for(let d=-1;d<2;d++)for(const i of G.get(kk(x+a*c,y+b*c,z+d*c))||[])m=Math.min(m,Math.hypot(P[i]-x,P[i+1]-y,P[i+2]-z)/.0036);line[v]=1-m;}}
    await moment();
    // the seam of the lips and the inside of the mouth: how far a point lies behind the front of the lips there
    const cav=new Float32Array(lv.np);{const c=.0035,G=new Map(),kk=(x,y)=>Math.floor(x/c)*4096+Math.floor(y/c),L5=R[5],near=v=>rest[v*3+2]>0&&Math.abs(rest[v*3])<.04;let y0=9,y1=-9;for(let v=0;v<lv.np;v++)if(L5[v]>.5){y0=Math.min(y0,rest[v*3+1]);y1=Math.max(y1,rest[v*3+1]);}
      const inn=v=>near(v)&&rest[v*3+1]>y0-.004&&rest[v*3+1]<y1+.004;for(let v=0;v<lv.np;v++)if(inn(v)){const k=kk(rest[v*3],rest[v*3+1]);G.set(k,Math.max(G.get(k)??-9,rest[v*3+2]));}
      for(let v=0;v<lv.np;v++)if(inn(v)){let z=-9;for(let a=-1;a<2;a++)for(let b=-1;b<2;b++)z=Math.max(z,G.get(kk(rest[v*3]+a*c,rest[v*3+1]+b*c))??-9);const t=Math.max(0,Math.min(1,(z-rest[v*3+2]-.0035)/.005));cav[v]=t*t*(3-2*t)*Math.max(0,Math.min(1,(L5[v]-.4)*1.7))*.8;}}
    await moment();
    const S1=softW&&H.refine4(softW,L),arr=(p,head)=>{const c=p.P.length,rr=new Float32Array(c*3),a=new Float32Array(c*4),b=new Float32Array(c*4);for(let i=0;i<c;i++){const v=p.P[i];for(let k=0;k<3;k++)rr[i*3+k]=rest[v*3+k];a.set([R[0][v],R[1][v],cav[v],R[3][v]],i*4);b.set([head?brow[v]:nail[v],R[5][v],R[6][v],R[7][v]],i*4);}
      let o=null;if(S1){o=new Float32Array(c*4);for(let i=0;i<c;i++)for(let k=0;k<4;k++)o[i*4+k]=S1[p.P[i]*4+k];}return{rr,a,b,o,line:head?Float32Array.from(p.P,v=>line[v]):null};};
    // the moving face: how far each point goes for a smile, an 'oh', a blink
    const faceMoves={},morph={},hc=lv.head.P.length;for(const k of FACE){const d=new Float32Array(NB*3),I=H.A['fi_'+k],F=H.A['fv_'+k];for(let j=0;j<I.length;j++)if(I[j]<NB)for(let q=0;q<3;q++)d[I[j]*3+q]=F[j*3+q];faceMoves[k]=[I,F];const r=H.refine(d,L),o=new Float32Array(hc*3);for(let i=0;i<hc;i++)for(let q=0;q<3;q++)o[i*3+q]=r[lv.head.P[i]*3+q];morph[k]=o;await moment();}
    return{rest,R,body:arr(lv.body,false),head:arr(lv.head,true),faceMoves,morph};})();K[id].catch(()=>delete K[id]);return K[id];}
// a moment for the picture between two pieces of work (not a timer: those wait a whole second in a window behind another)
const ch=typeof MessageChannel!=='undefined'&&typeof window!=='undefined'?new MessageChannel():null,wait=[];if(ch)ch.port1.onmessage=()=>{const f=wait.shift();if(f)f();};
const moment=()=>tempo.easy?pace():breath();
const breath=()=>ch?new Promise(r=>{wait.push(r);ch.port2.postMessage(0);}):Promise.resolve();
// The long pieces of work on a body are written in steps (function*, a yield wherever it may pause). all() does the lot at once, as the sliders need it. slow() is for somebody built while the game is
// being played: about 5 ms of work a picture, then the next picture goes first (owner, 2026-12-27: "as smooth as possible"; one passer-by used to hold the picture 100 to 200 ms). Same numbers either way.
// tempo.easy: main.js says so while he is playing (not behind a loading screen or in Create-A-Sim, where it should simply be done soonest)
export const tempo={easy:false};let t0=0;const SLICE=5,pace=()=>performance.now()-t0<SLICE?null:new Promise(r=>{let d=false;const f=()=>{if(d)return;d=true;breath().then(()=>{t0=performance.now();r();});};requestAnimationFrame(f);setTimeout(f,80);});
export const slow=async g=>{for(;;){const q=g.next();if(q.done)return q.value;const w=pace();if(w)await w;}};
// clothes move with the body under them, a little less, by what they are made of (owner, 2026-12-26: "the clothes should jiggle with the jigle ohysics but reduced ny a little
// depending on the clothes"): close-fitting knits nearly all of it, a loose piece less, denim and tailoring least. On top of how much each holds the body itself (softBody.js HOLD)
export const give=id=>/boot|shoe|flat|bootie|hat|fedora|sneaker/.test(id)?0:/suit|jacket/.test(id)?.62:/jean|denim/.test(id)?.7:/sweater|wool|kimono|harem/.test(id)?.8:/fitted|crop|tank|tee|t-shirt|camisole|legging|tube|halter|bodice/.test(id)?.95:.88;
export class Human{
  // look: {sex:'m'|'f', shape:{…}, skin:'#…', eyes, hair:{id,color}, brows, clothes:{…}, face:{…}}. detail 1 = close up (smoothed), 0 = far
  constructor(H,look,{detail=1,gentle=false}={}){live(this);this.gentle=gentle||tempo.easy;this.H=H;this.look=look;this.L=detail;this.root=new THREE.Group();this.root.name='human';const arm=this.arm=new THREE.Group();arm.name='Armature';this.root.add(arm);this.B={};
    this.bones=H.order.map(n=>{const b=new THREE.Bone();b.name=n;b.quaternion.fromArray(H.sk[n].r);this.B[n]=b;return b;});H.order.forEach(n=>(this.B[H.sk[n].p]||arm).add(this.B[n]));this.own=[];this.worn={};this.so=H.sex==='f'&&look.adult!==false&&detail?{value:SOFT_KEYS.map(()=>new THREE.Vector3()),leg:{value:0}}:null;this.skel=new THREE.Skeleton(this.bones,this.bones.map(()=>new THREE.Matrix4()));}
  marks(){if(this._mk)return this._mk;const H=this.H,X=H.A.rest,j=n=>H.mean(X,H.B[H.name[n]].h),hip=j('upperleg01.L')[1];let cr=0;/* the lowest point between the legs */{let lo=1e9;for(let i=0;i<NB;i++)if(Math.abs(X[i*3])<.004&&X[i*3+1]>hip-.25&&X[i*3+1]<hip+.05)lo=Math.min(lo,X[i*3+1]);cr=lo;}
    return this._mk={hip:hip,crotch:cr,waist:j('spine04')[1]+.02,chest:H.sex==='f'?j('breast.L')[1]-.02:j('spine02')[1]+.02,shoulder:j('upperarm01.L')[1],knee:j('lowerleg01.L')[1],ankle:j('foot.L')[1],f:H.sex==='f'?1:0};}
  rest(){return this.gentle?pace():breath();}
  async build(){const H=this.H,s=PEOPLE[this.look.person]?this.look.person:H.sex,[hm,hn,ho,bm,bn,bo]=await Promise.all([tex(`skin_${s}_head.jpg`,true),tex(`skin_${s}_head_n.png`),tex(`skin_${s}_head_o.jpg`),tex(`skin_${s}_body.jpg`,true),tex(`skin_${s}_body_n.png`),tex(`skin_${s}_body_o.jpg`)]);
    const lv=this.gentle?await slow(H.levelG(this.L)):H.level(this.L),lk=this.skin=skinLook();this.lm=landmarks(H.A.rest,H.reg,NB,lk);await this.rest();
    if(this.so){this.so.leg.value=this.marks().crotch+.02;this.softW=H._softW||(H._softW=this.softWeights());}const Q=await baseSums(H,this.L,this.lm,this.so&&this.softW),rest=Q.rest;this.regs=Q.R;await this.rest();
    const part=(p,n,mat)=>{const g=new THREE.BufferGeometry(),c=p.P.length,q=Q[n],A=(k,a,s)=>g.setAttribute(k,new THREE.BufferAttribute(a,s));if(q.line)A('aLine',q.line,1);A('position',new Float32Array(c*3),3);A('normal',new Float32Array(c*3),3);A('uv',p.uv,2);A('aRest',q.rr,3);A('aA',q.a,4);A('aB',q.b,4);if(q.o)A('aSoft',q.o,4);A('skinIndex',p.I,4);A('skinWeight',p.W,4);g.setIndex(new THREE.BufferAttribute(p.T,1));return this.add(g,mat,n);};
    this.body=part(lv.body,'body',skinMaterial({map:bm,n:bn,o:bo,avg:seamAverage(s+this.L,lv,hm,bm,rest)},lk,'body',this.so));this.head=part(lv.head,'head',skinMaterial({map:hm,n:hn,o:ho},lk,'head',this.so));
    this.body.userData.fitted=this.head.userData.fitted=true;   // its bones are already inside its limbs (relaxedStand.js leaves them alone)
    const g=this.head.geometry;this.faceMoves=Q.faceMoves;g.morphAttributes.position=[];g.morphTargetsRelative=true;for(const k of FACE){const at=new THREE.BufferAttribute(Q.morph[k],3);at.name=k;g.morphAttributes.position.push(at);}this.head.updateMorphTargets();if(this.head.morphTargetInfluences)this.head.morphTargetInfluences.lidRest=.09;
    await this.rest();if(this.gentle){await slow(this.extrasG());await this.rest();await slow(this.reshapeG(this.look.shape||{}));}else{this.extras();await breath();this.reshape(this.look.shape||{});}await this.rest();await this.dress();await this.rest();this.colour();this.gentle=false;return this;}
  add(g,mat,n){const m=new THREE.SkinnedMesh(g,mat);m.name=n;cullBody(m);m.castShadow=m.receiveShadow=true;this.arm.add(m);m.bind(this.skel,new THREE.Matrix4());this.own.push(m);return m;}
  // short cuts and beards: strands off the head's own skin (fuzz.js), made the first time they are asked for
  fuzz(){const l=this.look,under=l.hair&&isStrand(l.hair.id)&&STYLES[l.hair.id].cut,short=l.hair&&isShort(l.hair.id)||!!under,b=l.beard&&l.beard.id&&l.beard.id!=='none';setCut(this.skin,l,under);if(!short&&!b){if(this.fz)this.fz.visible=false;return;}
    if(!this.fz){const T=this.H.level(this.L).head.T,g=growFuzz(this.head,this.skin,{layers:this.L?24:9,T}),m=fuzzMaterial(this.skin);const A=this.head.geometry.attributes;m.userData.U.uDen.value=density(A.aRest.array,A.uv.array,T,A.aB.array)*(this.L?1:.6);this.fz=this.add(g,m,'fuzz');this.fz.castShadow=false;this.fz.morphTargetInfluences=this.head.morphTargetInfluences;this.fz.morphTargetDictionary=this.head.morphTargetDictionary;}
    this.fz.visible=true;const U=this.fz.material.userData.U;U.uHair.value.set(l.hair&&l.hair.color||'#0b0807');U.uBeard.value.set(l.beard&&l.beard.color||l.hair&&l.hair.color||'#0b0807');}
  // everything longer: real strands laid over this very head (strands.js). A new shape grows them again once he stops pulling
  // moving the brows, eyes, nose or mouth never rearranges the hair: it grows as if those were untouched
  // (hair.set: the face it was set on, when somebody's hair is to stay just as it was approved)
  hairShape(){const o={...(this.look.hair&&this.look.hair.set)};for(const [k,v] of Object.entries(this.look.shape||{}))if(!/^(eyebrows|eyes|nose|mouth)\//.test(k)&&!(k in o&&/^(cheek|chin)\//.test(k)))o[k]=v;return o;}
  hairSkin(){const H=this.H,at=q=>{const X=H.shape(q,this.stands());return H.skin(X,H.pose(X).m,NB);},same=(a,b)=>Object.keys({...a,...b}).every(k=>(a[k]||0)===(b[k]||0)),q=this.hairShape(),s=this.look.shape||{},set=this.look.hair&&this.look.hair.set;
    const V=same(q,s)?this.V:at(q);if(!set||same(q,set))return[V,H.normals(V,0)];const V0=at(set);return[V0,H.normals(V0,0),V];}
  // the arms of her glasses, where they lie now: how far out they reach at each depth, and between what heights
  glassArms(){const O=this.mine;if(!O||!O.outfit)return null;const hd=this.H.gi.Head,ln=O.parts.find(q=>q.p.kind==='lens'),pt=O.parts.find(q=>q.p.kind==='outfit');if(!ln||!pt)return null;const L=ln.m.geometry.attributes.position.array;let lo=9,up=-9,zf=-9;for(let i=0;i<L.length;i+=3){lo=Math.min(lo,L[i+1]);up=Math.max(up,L[i+1]);zf=Math.max(zf,L[i+2]);}if(up<0)return null;
    const g=pt.m.geometry.attributes,P=g.position.array,I=g.skinIndex.array,W=g.skinWeight.array,m=new Map();for(let i=0;i<P.length/3;i++){let a=0;for(let k=0;k<4;k++)if(I[i*4+k]===hd)a+=W[i*4+k]>1?W[i*4+k]/255:W[i*4+k];const x=Math.abs(P[i*3]),y=P[i*3+1],z=P[i*3+2];if(a<.9||x<.05||y<lo-.004||y>up+.012)continue;const k=Math.round(z/.004);const e=m.get(k)||[0,9,-9];e[0]=Math.max(e[0],x);e[1]=Math.min(e[1],y);e[2]=Math.max(e[2],y);m.set(k,e);}return m.size?m:null;}
  strands(){const h=this.look.hair||{},id=isStrand(h.id)?h.id:null;if(!id){this._hk=null;if(this.st){this.arm.remove(this.st);this.own=this.own.filter(q=>q!==this.st);this.st.geometry.dispose();this.st=null;}return;}
    const len=h.len??1,arms=this.glassArms(),key=[id,len,h.out||0,h.side??1].join()+(arms?'g':'')+JSON.stringify(this.hairShape());const paint=()=>{if(!this.st)return;const h=this.look.hair||{},U=this.st.material.userData.U;U.uRoot.value.set(h.color||'#0b0807');U.uTip.value.set(h.tips||h.color||'#0b0807');};
    if(this.st&&this.st.userData.key===key)this._hk=key;else if(this._hk!==key){this._hk=key;const [hv,hn,to]=this.hairSkin(),d=hairFor(this.H,hv,hn,id,{len,detail:this.L,arms,out:h.out||0,side:h.side??1},to,this);
      const put=d=>{if(!d||this.dead||this._hk!==key)return;const g=hairMesh(d);if(this.st&&this.st.userData.id===id){this.st.geometry.dispose();this.st.geometry=g;}else{if(this.st){this.arm.remove(this.st);this.own=this.own.filter(q=>q!==this.st);this.st.geometry.dispose();}const {m,d}=strandMaterial(STYLES[id]);this.st=this.add(g,m,'hair_strands');this.st.customDepthMaterial=d;this.st.userData.id=id;const v=new THREE.Vector2();this.st.onBeforeRender=r=>{r.getDrawingBufferSize(v);m.userData.U.uPx.value=2/Math.max(200,v.y);};}this.st.userData.key=key;paint();};
      if(d.then)this.hairDone=d.then(put);else put(d);}
    paint();}
  // brows, lashes, eyes, teeth, tongue
  extras(){return all(this.extrasG());}
  *extrasG(){const H=this.H,A=H.A;this.ex={};for(const n of ['brow','lash','eyes','teeth','tongue']){yield;if(!this.L&&n==='lash')continue;let T=A[n+'T'];const P=A[n+'P'],N=P.length/3;if(n==='eyes'){const mt=A.eyesM,o=[];for(let i=0;i<mt.length;i++)if(mt[i]===1)o.push(T[i*3],T[i*3+1],T[i*3+2]);T=Uint32Array.from(o);}
      const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.BufferAttribute(new Float32Array(P.length),3));g.setAttribute('uv',new THREE.BufferAttribute(A[n+'U'],2));g.setIndex(new THREE.BufferAttribute(T,1));const hi=H.gi.Head,I=new Uint16Array(N*4),W=new Float32Array(N*4);for(let i=0;i<N;i++){I[i*4]=hi;W[i*4]=1;}g.setAttribute('skinIndex',new THREE.BufferAttribute(I,4));g.setAttribute('skinWeight',new THREE.BufferAttribute(W,4));
      let m;if(n==='brow'||n==='lash')m=new THREE.MeshLambertMaterial({color:0x0d0907,side:THREE.DoubleSide});else if(n==='eyes')m=eyeMaterial();else if(n==='teeth')m=new THREE.MeshStandardMaterial({color:0xcfc4ae,roughness:.28});else m=new THREE.MeshStandardMaterial({color:0x7a3a35,roughness:.4});
      m.name=n==='brow'?'brow2':n==='lash'?'lash2':m.name||n;const M=this.add(g,m,n==='eyes'?'eyes_2':n==='brow'?'eyebrows_2':n==='lash'?'eyelashes_2':n);M.castShadow=false;this.ex[n]={m:M};
      // behind closed lips it is dark: teeth and tongue only take light as the mouth opens
      if(n==='teeth'||n==='tongue'){const c0=m.color.clone(),r0=m.roughness,e0=m.envMapIntensity??1,mo=this.head.morphTargetInfluences;M.onBeforeRender=()=>{const o=mo?Math.max(0,Math.min(1,((mo[1]||0)+(mo[0]||0)*.7+(mo[2]||0)*.6+(mo[3]||0)*.6)*5)):0;m.color.copy(c0).multiplyScalar(.03+.97*o);m.roughness=r0+(1-r0)*(1-o);m.envMapIntensity=e0*o;};}
      if(n==='eyes'){const E=new Float32Array(N*3);this.eyeSide=new Int8Array(N);for(const s of [1,-1]){const q=[];const used=new Set(T);for(const i of used)if(P[i*3]*s>0)q.push(i);const lo=[9,9,9],up=[-9,-9,-9];for(const i of q)for(let k=0;k<3;k++){lo[k]=Math.min(lo[k],P[i*3+k]);up[k]=Math.max(up[k],P[i*3+k]);}const c=lo.map((v,k)=>(v+up[k])/2),r=(up[0]-lo[0])/2;c[2]=lo[2]+r;for(const i of q){this.eyeSide[i]=s;for(let k=0;k<3;k++)E[i*3+k]=(P[i*3+k]-c[k])/r*(k===0?s:1);}}g.setAttribute('aEye',new THREE.BufferAttribute(E,3));}}}
  // a new shape: everything follows. fast = while he drags (no smoothing of the light until he lets go isn't needed: it is quick enough)
  // whose body it starts from: the base, or somebody's own, and theirs in their own heels when those are on
  stands(){const w=PEOPLE[this.look.person]&&this.look.person;return w?w+(this.mine&&this.mine.outfit?'+heels':''):null;}
  reshape(shape){return all(this.reshapeG(shape));}
  *reshapeG(shape){const H=this.H;this.look.shape=shape;const X=this.X=H.shape(shape,this.stands());yield;const po=this.po=H.pose(X);yield;const V=this.V=H.skin(X,po.m,NB);yield;const P=H.refine(V,this.L);yield;const N=H.normals(P,this.L),lv=H.level(this.L);yield;this.P=P;this.N=N;this.N0=null;
    for(const [p,m] of [[lv.body,this.body],[lv.head,this.head]]){const a=m.geometry.attributes.position.array,b=m.geometry.attributes.normal.array;for(let i=0;i<p.P.length;i++){const v=p.P[i]*3;a[i*3]=P[v];a[i*3+1]=P[v+1];a[i*3+2]=P[v+2];b[i*3]=N[v];b[i*3+1]=N[v+1];b[i*3+2]=N[v+2];}m.geometry.attributes.position.needsUpdate=m.geometry.attributes.normal.needsUpdate=true;m.geometry.computeBoundingSphere();}
    // bones where this body's joints are
    const inv=new THREE.Matrix4(),q=new THREE.Quaternion(),one=new THREE.Vector3(1,1,1),v=new THREE.Vector3();H.order.forEach((n,i)=>{const b=this.B[n],s=H.sk[n],p=po.JP[s.p]||[0,0,0],pq=H.sk[s.p]?H.sk[s.p].w.q:[0,0,0,1];v.set(...po.JP[n].map((x,k)=>x-p[k])).applyQuaternion(q.fromArray(pq).invert());b.position.copy(v);b.quaternion.fromArray(s.r);b.scale.set(1,1,1);const T=(this.skel.tInverses||(this.skel.tInverses=[]))[i]||(this.skel.tInverses[i]=new THREE.Matrix4()),u=po.un[n];T.copy(inv.compose(v.set(...po.JP[n]),q.fromArray(s.w.q),one)).invert();this.skel.boneInverses[i].copy(T).multiply(inv.set(...u,0,0,0,1));});this._VT=null;this.root.updateMatrixWorld(true);
    yield;for(const n in this.ex){yield* this.placeExtraG(n);yield;}for(const k in this.worn)yield* this.fitG(this.worn[k]);if(this.mine)yield* layOwnG(this,this.mine);if(this.st){clearTimeout(this._gt);this._gt=setTimeout(()=>this.st&&this.strands(),140);}this.height=(()=>{let t=0;for(let i=1;i<V.length;i+=3)t=Math.max(t,V[i]);return t;})();this.hip=po.hip;this.softPlaces();return this;}
  // how tall this shape would stand, without building it
  tallAt(shape){const H=this.H,X=H.shape(shape,this.stands()),V=H.skin(X,H.pose(X).m,NB);let t=0;for(let i=1;i<V.length;i+=3)t=Math.max(t,V[i]);return t;}
  // the same skin with the arms straight out, as the clips' skeleton stands (what clothes cut elsewhere are measured against), and a point of that taken back to the sculpted pose with the skin at v
  get VT(){return this._VT||(this._VT=this.H.skin(this.X,this.po.turn,NB));}
  // the same, for something hung on the game's own bones: b = up to four of them, w = how much of each
unboneM(b,w){const L=this._ub||(this._ub=new Float64Array(12)),un=this.po.un,O=this.H.order;L.fill(0);let s=0;for(let k=0;k<b.length;k++){if(!(w[k]>0))continue;s+=w[k];const m=un[O[b[k]]];for(let e=0;e<12;e++)L[e]+=w[k]*m[e];}for(let e=0;e<12;e++)L[e]/=s;return _bm.set(L[0],L[1],L[2],L[3],L[4],L[5],L[6],L[7],L[8],L[9],L[10],L[11],0,0,0,1).invert().elements;}
  unbone(p,b,w){this.unboneM(b,w);const q=_bv.set(...p).applyMatrix4(_bm);return[q.x,q.y,q.z];}
  toBind(p,vs,ws){const {wi,ww}=this.H.A,m=this.po.turn,t=this.po.m,L=new Float64Array(12);let s=0;vs.forEach((v,j)=>{for(let k=0;k<8;k++){const q=ww[v*8+k]*ws[j];if(!q)continue;s+=q;for(let e=0;e<12;e++)L[e]+=q*m[wi[v*8+k]*12+e];}});for(let e=0;e<12;e++)L[e]/=s;const M=_bm.set(...L,0,0,0,1).invert(),q=_bv.set(...p).applyMatrix4(M);return[q.x+t[3],q.y+t[7],q.z+t[11]];}
  browKey(){return (this.look.browNeat||0)+'/'+(this.look.browSame||0)+'/'+(this.look.browThick||0);}
  placeExtra(n){return all(this.placeExtraG(n));}
  *placeExtraG(n){const H=this.H,A=H.A,e=this.ex[n],g=e.m.geometry,I=A[n+'I'],K=A[n+'K'];const nt=n==='brow'&&(this.look.browNeat||this.look.browThick||this.look.browSame);if(n==='brow')this._bk=this.browKey();let P=H.ride(this.X,nt?neatHairs(A.browP,A.browT,this.look.browNeat||0,this.look.browThick||0,this.look.browSame||0):A[n+'P'],I,K);
    if(n==='eyes'){// an eye stays round: one size for the whole ball
      const R=A.rest,X=this.X;P=new Float32Array(A.eyesP);for(const s of [1,-1]){const G=H.M.groups[s>0?'helper-l-eye':'helper-r-eye'],c0=H.mean(R,G),c1=H.mean(X,G);let a=0,b=0;for(const i of G){a+=Math.hypot(R[i*3]-c0[0],R[i*3+1]-c0[1],R[i*3+2]-c0[2]);b+=Math.hypot(X[i*3]-c1[0],X[i*3+1]-c1[1],X[i*3+2]-c1[2]);}const f=b/a;for(let i=0;i<P.length/3;i++)if(P[i*3]*s>0)for(let k=0;k<3;k++)P[i*3+k]=c1[k]+(A.eyesP[i*3+k]-c0[k])*f;}}
    g.attributes.position.array.set(H.carry(P,this.po.m,I,K));g.attributes.position.needsUpdate=true;g.computeVertexNormals();g.computeBoundingSphere();
    yield;// what the face does, these do too
    if(!e.morphs){e.morphs=true;g.morphTargetsRelative=true;g.morphAttributes.position=[];if(n==='eyes'){const N=P.length/3,Q=g.attributes.position.array,E=g.attributes.aEye.array;for(const [k,ax] of [['lookX',0],['lookY',1]]){const o=new Float32Array(N*3);const r=.0165;for(let i=0;i<N;i++){const x=E[i*3]*this.eyeSide[i],y=E[i*3+1],z=E[i*3+2],a=.38,c=Math.cos(a),s=Math.sin(a);if(ax===0){o[i*3]=(x*c+z*s-x)*r;o[i*3+2]=(-x*s+z*c-z)*r;}else{o[i*3+1]=(y*c+z*s-y)*r;o[i*3+2]=(-y*s+z*c-z)*r;}}const at=new THREE.BufferAttribute(o,3);at.name=k;g.morphAttributes.position.push(at);}}
      else for(const k of FACE){yield;const [fi,fv]=this.faceMoves[k],d=new Map();for(let j=0;j<fi.length;j++)d.set(fi[j],j);const N=I.length/4,o=new Float32Array(N*3);let any=0;for(let i=0;i<N;i++)for(let q=0;q<4;q++){const j=d.get(I[i*4+q]);if(j!==undefined){any=1;for(let c=0;c<3;c++)o[i*3+c]+=K[i*4+q]*fv[j*3+c];}}const at=new THREE.BufferAttribute(o,3);at.name=k;g.morphAttributes.position.push(at);}e.m.updateMorphTargets();if(e.m.morphTargetInfluences)e.m.morphTargetInfluences.lidRest=.09;}}
  // ---- clothes and hair
  // one change of clothes at a time: tapped fast, the last pick wins and nothing is worn twice
  dress(){if(this._next)return this._next;const p=this._next=(this._now||Promise.resolve()).catch(()=>{}).then(()=>{this._next=null;return this._now=this._dress();});return p;}
  async _dress(){const c={...this.look.clothes},want={},who=PEOPLE[this.look.person]&&this.look.person,own=who?[c.own&&'outfit',c.own&&'lens',this.look.hair&&this.look.hair.id==='own'&&'hair'].filter(Boolean):[];delete c.own;
    if((this._ownK||'')!==own.join()){const was=this.stands();if(this.mine)for(const q of this.mine.parts)this.drop(q);this.mine=null;this._ownK=own.join();if(own.length){const o=await ownParts(this,who,own,!this.L);this.mine=o;if(this.stands()===was){if(this.gentle)await slow(layOwnG(this,o));else layOwn(this,o);}}if(this.stands()!==was){if(this.gentle)await slow(this.reshapeG(this.look.shape||{}));else this.reshape(this.look.shape||{});}}
    if(this.look.hair&&this.look.hair.id&&this.look.hair.id!=='own'&&!/^(none|afro)$/.test(this.look.hair.id)&&!isShort(this.look.hair.id)&&!isStrand(this.look.hair.id))want.hair={id:this.look.hair.id,color:this.look.hair.color,hair:true};for(const k in c)if(c[k]&&c[k].id)want[k]=c[k];
    const dressed=this.mine&&this.mine.outfit;if(!want.under&&!dressed)want.under={id:'@briefs',color:'#17171a'};if(this.H.sex==='f'&&!want.bra&&!dressed)want.bra={id:'@bra',color:want.under.color};
    for(const k in this.worn)if(!want[k]||want[k].id!==this.worn[k].id){this.drop(this.worn[k]);delete this.worn[k];}
    const slowly=this.gentle;await Promise.all(Object.entries(want).map(async([k,o])=>{let w=this.worn[k];if(!w){if(slowly)await pace();w=o.id[0]==='@'?this.layer(k,o):await this.garment(k,o);if(!w)return;this.worn[k]=w;if(slowly){await pace();await slow(this.fitG(w));await pace();}else this.fit(w);}w.o=o;this.tint(w,o);}));if(slowly){await pace();await slow(this.hideG());}else this.hide();}
  drop(w){this.arm.remove(w.m);this.own=this.own.filter(q=>q!==w.m);w.m.geometry.dispose();w.m.material.dispose();}
  layer(k,o){const lv=this.H.level(this.L),p=lv.body,g=new THREE.BufferGeometry(),s=this.body.geometry;for(const a of ['uv','aRest','skinIndex','skinWeight',...(this.so?['aSoft']:[])])g.setAttribute(a,s.attributes[a]);g.setAttribute('position',new THREE.BufferAttribute(new Float32Array(p.P.length*3),3));g.setAttribute('normal',s.attributes.normal);const kind=o.id.slice(1),M=this.marks(),rest=s.attributes.aRest.array;
    // only the part of the body it can cover (nothing cut for the trunk is ever drawn on an arm)
    let limb=null;if(/bra|tank|briefs/.test(kind)){const arm=this.H.order.map(n=>/^(upperarm|lowerarm|hand|index|middle|ring|pinky|thumb)/.test(n));limb=new Float32Array(p.P.length);for(let i=0;i<limb.length;i++)for(let q=0;q<4;q++)if(arm[p.I[i*4+q]])limb[i]+=p.W[i*4+q];}
    const y0={briefs:M.crotch-.16,bra:M.chest-.16,tank:M.hip-.08,leggings:-1,shorts:M.crotch-.24,socks:-1}[kind],y1={briefs:M.hip+.12,bra:M.shoulder+.12,tank:M.shoulder+.12,leggings:M.waist+.06,shorts:M.waist+.06,socks:M.ankle+.12}[kind],T=p.T,o2=[];for(let i=0;i<T.length;i+=3){const y=rest[T[i]*3+1];if(y>y0&&y<y1&&!(limb&&limb[T[i]]>.55&&limb[T[i+1]]>.55&&limb[T[i+2]]>.55))o2.push(T[i],T[i+1],T[i+2]);}g.setIndex(o2);
    const m=this.add(g,clothMaterial(kind,o,M,this.so),'clothes_'+kind);return{id:o.id,m,layer:true,off:{briefs:.0016,bra:.0018,tank:.0032,leggings:.0014,shorts:.003,socks:.0014}[kind]};}
  async garment(k,o){const L=(await wearList()).find(q=>q.id===o.id);if(!L)return null;const [w,t,n]=await Promise.all([garment(o.id),tex(`wear/${o.id}.${L.ext||'png'}`,true),L.n?tex(`wear/${o.id}_n.jpg`):null]);const easy=this.gentle;if(easy)await pace();const g=new THREE.BufferGeometry();
    // close up, a coarse piece is cut finer once or twice
    const sub=[];if(this.L&&!o.hair&&!w.scale.box){let q=w,nP=w.I.length/3;w._sub=w._sub||(()=>{const l=[];while(q.T.length/3<(l.length?5200:14000)&&l.length<2){q=splitWear(q.S,q.U,q.T,nP);nP=q.nP;l.push(q);}return l;})();sub.push(...w._sub);}const fin=sub.length?sub[sub.length-1]:w,c=fin.S.length,c0=w.S.length;g.setAttribute('position',new THREE.BufferAttribute(new Float32Array(c*3),3));g.setAttribute('uv',new THREE.BufferAttribute(fin.U,2));g.setIndex(new THREE.BufferAttribute(fin.T,1));if(easy)await pace();const mix=this.H.wearMix(w);const b=easy?await slow(this.H.bones4G(mix)):this.H.bones4(mix);if(easy)await pace();if(easy&&!o.hair&&!w.scale.box)await slow(this.nearestG(o.id,w));let I=new Uint16Array(c0*4),W=new Float32Array(c0*4);for(let i=0;i<c0;i++)for(let q=0;q<4;q++){I[i*4+q]=b.I[w.S[i]*4+q];W[i*4+q]=b.W[w.S[i]*4+q];}for(const L of sub){const e=spreadBones(I,W,L.pair);I=e.I;W=e.W;}g.setAttribute('skinIndex',new THREE.BufferAttribute(I,4));g.setAttribute('skinWeight',new THREE.BufferAttribute(W,4));
    const m=new THREE.MeshStandardMaterial({map:t,normalMap:n,roughness:o.hair?.5:.86,side:THREE.DoubleSide,alphaTest:.42,alphaToCoverage:true});m.name=(o.hair?'hair2-':'wear-')+o.id;if(this.so&&!o.hair){let o4=new Float32Array(c0*4);for(let i=0;i<c0;i++)for(const [v,u] of mix[w.S[i]])if(v<NB)for(let q=0;q<4;q++)o4[i*4+q]+=u*this.softW[v*4+q];{const nr=this.nearest(o.id,w),g=give(o.id);for(let i=0;i<c0;i++){const v=nr[w.S[i]];for(let q=0;q<4;q++){if(v>=0)o4[i*4+q]=Math.max(o4[i*4+q],this.softW[v*4+q]);o4[i*4+q]*=g;}}}for(const L of sub)o4=spread(o4,L.pair);g.setAttribute('aSoft',new THREE.BufferAttribute(o4,4));m.onBeforeCompile=s=>softly(s,this.so);m.customProgramCacheKey=()=>'wear-s';}
    // dyed cloth takes the new colour whole: the picture gives only its light and dark, never its old tint (a white dye on a blue shirt stayed blue)
    if(!o.hair&&o.id!=='sneakers'){const f=m.onBeforeCompile,key=m.customProgramCacheKey(),D=m.userData.dye={value:new THREE.Vector4(0,0,0,0)};m.onBeforeCompile=s=>{f.call(m,s);s.uniforms.uDye=D;s.fragmentShader='uniform vec4 uDye;\n'+s.fragmentShader.replace('#include <map_fragment>','#include <map_fragment>\nif(uDye.w>0.){float l=dot(diffuseColor.rgb,vec3(.2126,.7152,.0722))/uDye.w;diffuseColor.rgb=uDye.rgb*min(l,1.6);}');};m.customProgramCacheKey=()=>key+'dye';}
    // the city's own sneaker: his colour goes on the leather, the sole and laces stay white
    if(o.id==='sneakers'){const f=m.onBeforeCompile;m.roughness=.52;m.normalScale.set(.8,.8);m.onBeforeCompile=s=>{f.call(m,s);s.fragmentShader=s.fragmentShader.replace('#include <map_fragment>','if(vMapUv.y<.292)diffuseColor.rgb=vec3(.86,.855,.84);\n#include <map_fragment>').replace('#include <roughnessmap_fragment>','#include <roughnessmap_fragment>\nif(vMapUv.y<.292)roughnessFactor=.72;');};m.customProgramCacheKey=()=>'wear-shoe'+(this.so?1:0);}if(!o.hair){let F=this.H.wear(w,this.H.A.rest),sS=w.S,sT=w.T;for(const L of sub){F=laySplit(F,normalsOf(F,sS,sT),L);sS=L.S;sT=L.T;}const q=new Float32Array(sS.length*3);for(let i=0;i<sS.length;i++)for(let c=0;c<3;c++)q[i*3+c]=F[sS[i]*3+c];g.setAttribute('aFo',new THREE.BufferAttribute(q,3));
      folded(m,/shoe|sneak|boot|heel|hat|cap|fedora|sock|glass/.test(o.id)||k==='shoes'||k==='hat'?0:/pant|jean|trouser|short|skirt|legging/.test(o.id)||k==='bottom'?2:1,this.marks());}const M=this.add(g,m,(o.hair?'hair_':'clothes_')+o.id);const WI=new Uint16Array(w.I.length),WK=new Float32Array(w.W.length);for(let i=0;i<w.I.length;i++){WI[i]=w.I[i];WK[i]=Math.max(0,w.W[i]);}return{id:o.id,m:M,w,sub,WI,WK,hair:!!o.hair,near:o.hair||w.scale.box?null:this.nearest(o.id,w),gap:/pants|jean|skirt|short|legging/.test(o.id)?.006:k==='shoes'?.0015:k==='under'?.002:.0115};}
  // each point of a garment and the point of the plain body nearest to it (worked out once a garment, a sex)
  nearest(id,w){return all(this.nearestG(id,w));}
  *nearestG(id,w){const H=this.H,K=H._near||(H._near=new Map());if(K.has(id))return K.get(id);const X=H.A.rest,P=H.wear(w,X),c=.03,G=new Map(),kk=(a,b,d)=>a*4194304+b*2048+d,f=v=>Math.floor(v/c)+512;for(let i=0;i<NB;i++){const k=kk(f(X[i*3]),f(X[i*3+1]),f(X[i*3+2]));let a=G.get(k);if(!a)G.set(k,a=[]);a.push(i);}yield;const o=new Int32Array(P.length/3).fill(-1);for(let i=0;i<o.length;i++){if(i%200===199)yield;const x=P[i*3],y=P[i*3+1],z=P[i*3+2];let m=.0036;for(let a=-2;a<3;a++)for(let b=-2;b<3;b++)for(let d=-2;d<3;d++)for(const v of G.get(kk(f(x)+a,f(y)+b,f(z)+d))||[]){const q=(X[v*3]-x)**2+(X[v*3+1]-y)**2+(X[v*3+2]-z)**2;if(q<m){m=q;o[i]=v;}}}K.set(id,o);return o;}
  // how a garment lies on a body of another shape (2026-12-26: on a heavy body the cloth crumpled into plates, each point being pushed by its own bit of skin). What the shape does to the
  // cloth is evened out over the cloth itself, then it is lifted off the body wherever it went in, a few times over: it hangs across a hollow and lies smooth over a belly
  drape(w){return all(this.drapeG(w));}
  *drapeG(w){const H=this.H,X=this.X,W=w.w,n=W.I.length/3,W1=H.wear(W,X);w.nv=w.near;if(!w.near)return W1;let W0=W._r0||(W._r0=H.wear(W,H.A.rest));
    yield;const ring=function*(T,m,S){const o=Array.from({length:m},()=>new Set());for(let i=0;i<T.length;i+=3){if(i%6000===0)yield;const t=[T[i],T[i+1],T[i+2]].map(v=>S?S[v]:v);if(t[0]>=m||t[1]>=m||t[2]>=m)continue;for(let k=0;k<3;k++){o[t[k]].add(t[(k+1)%3]).add(t[(k+2)%3]);}}return o.map(v=>Int32Array.from(v));};
    const A=W._ring||(W._ring=yield* ring(W.T,n,W.S)),D=new Float32Array(n*3);let rough=0;for(let i=0;i<D.length;i++)D[i]=W1[i]-W0[i];
    // much of the cloth is hung on the library's own dress form, not on skin, and that form does not grow with the bigger sliders: where the skin beneath has gone further than the form, the cloth goes with the skin
    {const S=H.A.rest,far=[];let un=0;for(let i=0;i<n;i++){const v=w.near[i];if(v<0){far.push(i);continue;}const q=[0,1,2].map(k=>X[v*3+k]-S[v*3+k]),d=Math.hypot(q[0]-D[i*3],q[1]-D[i*3+1],q[2]-D[i*3+2]),u=Math.min(1,Math.max(0,(d-.006)/.024));if(u){un++;for(let k=0;k<3;k++)D[i*3+k]+=(q[k]-D[i*3+k])*u;}}
      // cloth with no skin near it (a full skirt) follows the cloth around it
      if(un>20)for(let r=0;r<24;r++){yield;for(const i of far){const a=A[i];if(a.length)for(let k=0;k<3;k++){let m=0;for(const j of a)m+=D[j*3+k];D[i*3+k]=m/a.length;}}}}yield;
    for(let i=0;i<n;i++){const a=A[i];if(!a.length)continue;for(let k=0;k<3;k++){let m=0;for(const j of a)m+=D[j*3+k];rough=Math.max(rough,Math.abs(m/a.length-D[i*3+k]));}}if(rough<.004)return W1;
    // how far off the skin each point was made to sit: a jacket stays over its own shirt, a loose piece stays loose
    const ease=W._ease||(W._ease=(()=>{const S=H.A.rest,N=H.normals(S,0),o=new Float32Array(n);for(let i=0;i<n;i++){const v=w.near[i];if(v>=0)o[i]=Math.max(0,Math.min(.058,(W0[i*3]-S[v*3])*N[v*3]+(W0[i*3+1]-S[v*3+1])*N[v*3+1]+(W0[i*3+2]-S[v*3+2])*N[v*3+2]));}return o;})());
    yield;// a top on a bigger belly is cut longer, so its hem still covers the waistband
    const fk=w.m.material.userData.fold;let grown=0;if(fk&&fk.uFk.value===1){let y0=9,big=0,c=0,front=0,fc=0;for(let i=0;i<n;i++)y0=Math.min(y0,W0[i*3+1]);for(let i=0;i<n;i++)if(W0[i*3+1]<y0+.10&&Math.abs(W0[i*3])<.24){const l=Math.hypot(W0[i*3],W0[i*3+2])||1;big+=(D[i*3]*W0[i*3]+D[i*3+2]*W0[i*3+2])/l;c++;if(W0[i*3+2]>0&&Math.abs(W0[i*3])<.1){front+=Math.max(0,D[i*3+2]);fc++;}}big=c?big/c:0;if(fc)big=Math.max(big,front/fc*.8);grown=Math.max(0,Math.min(1,big/.05));const drop=Math.min(.13,Math.max(0,big-.012)*.85);if(drop>.002){W0=W0.slice();for(let i=0;i<n;i++){const q=Math.max(0,Math.min(1,(y0+.30-W0[i*3+1])/.30));W0[i*3+1]-=drop*q*q*(3-2*q);}}}
    yield;const B=H._ring||(H._ring=yield* ring(H.tri,NB)),N=H.normals(X,0),nv=w.nv=new Int32Array(n);for(let i=0;i<n;i++){let b=0;for(let k=1;k<3;k++)if(W.W[i*3+k]>W.W[i*3+b])b=k;const v=w.near[i]>=0?w.near[i]:W.I[i*3+b];nv[i]=v<NB?v:-1;}
    const top=!!(fk&&fk.uFk.value===1),hip=this.po.JP&&this.po.JP.pelvis?this.po.JP.pelvis[1]:1;
    // a top lies over the waistband wherever the body under it has grown, the seat as much as the belly
    const coat=/suit|jacket/.test(w.id)?.058:0,over=new Float32Array(n);if(top)for(let i=0;i<n;i++)over[i]=Math.min(1,Math.max(0,Math.hypot(D[i*3],D[i*3+1],D[i*3+2])-.015)/.05);
    const P=new Float32Array(n*3),Q=new Float32Array(n*3),even=(F,l)=>{for(let i=0;i<n;i++){const a=A[i];for(let k=0;k<3;k++){if(!a.length){Q[i*3+k]=F[i*3+k];continue;}let m=0;for(const j of a)m+=F[j*3+k];Q[i*3+k]=F[i*3+k]*(1-l)+m/a.length*l;}}F.set(Q);};
    const out=()=>{for(let i=0;i<n;i++){const x=P[i*3],y=P[i*3+1],z=P[i*3+2];let v=nv[i];if(v<0)continue;let m=(X[v*3]-x)**2+(X[v*3+1]-y)**2+(X[v*3+2]-z)**2;for(let go=0;go<40;go++){let b=-1;for(const j of B[v]){if(j>=NB)continue;const d=(X[j*3]-x)**2+(X[j*3+1]-y)**2+(X[j*3+2]-z)**2;if(d<m){m=d;b=j;}}if(b<0)break;v=b;}nv[i]=v;
        const d=(x-X[v*3])*N[v*3]+(y-X[v*3+1])*N[v*3+1]+(z-X[v*3+2])*N[v*3+2],g=Math.max(w.gap*1.5+.004,Math.min(ease[i],coat))+(top?.027*Math.max(grown,over[i])*Math.max(0,Math.min(1,(hip+.16-y)/.06)):0);if(d<g)for(let k=0;k<3;k++)P[i*3+k]+=N[v*3+k]*(g-d);}};
    // a little evening out at a time and straight back onto the outside of the body each time: a point never gets so deep that the nearest skin is on the wrong side of it
    // (2026-12-26, "the clothes dont fit onto character": on a big chest or backside the cloth was pulled right through the body and came out in plates)
    const nv0=nv.slice(),most=D.reduce((m,v)=>Math.max(m,Math.abs(v)),0),R=Math.round(Math.min(46,24+most*110));for(let i=0;i<P.length;i++)P[i]=W0[i]+D[i];
    for(let r=0;r<R;r++){yield;for(let i=0;i<P.length;i++)D[i]=P[i]-W0[i];even(D,r<R-3?.55:.25);for(let i=0;i<P.length;i++)P[i]=W0[i]+D[i];if(r%6===0)nv.set(nv0);out();}
    return P;}
  fit(w){return all(this.fitG(w));}
  *fitG(w){const g=w.m.geometry,a=g.attributes.position.array;if(w.layer){const p=this.body.geometry.attributes.position.array,n=this.body.geometry.attributes.normal.array;for(let i=0;i<a.length;i++)a[i]=p[i]+n[i]*w.off;}
    else{const P0=yield* this.drapeG(w);yield;const P=this.H.carry(P0,this.po.m,w.WI,w.WK,3),S=w.w.S;yield;
      // nothing of him comes through: a point under the skin, or too close to it, is lifted off it
      if(w.nv){const V=this.V,N=this.N0||(this.N0=this.H.normals(this.V,0));for(let i=0;i<w.nv.length;i++){const v=w.nv[i]*3;if(v<0)continue;const d=(P[i*3]-V[v])*N[v]+(P[i*3+1]-V[v+1])*N[v+1]+(P[i*3+2]-V[v+2])*N[v+2];if(d<w.gap&&d>-.05){const q=w.gap-d;for(let k=0;k<3;k++)P[i*3+k]+=N[v+k]*q;}}}let F=P,sS=S,sT=w.w.T;for(const L of w.sub||[]){yield;F=laySplit(F,normalsOf(F,sS,sT),L);sS=L.S;sT=L.T;}yield;const N=normalsOf(F,sS,sT),o=new Float32Array(sS.length*3);
      // one smooth surface: the light is worked out on the joined points, not where the picture is split
      for(let i=0;i<sS.length;i++)for(let k=0;k<3;k++){a[i*3+k]=F[sS[i]*3+k];o[i*3+k]=N[sS[i]*3+k];}g.setAttribute('normal',new THREE.BufferAttribute(o,3));}
    g.attributes.position.needsUpdate=true;g.computeBoundingSphere();}
  tint(w,o){const m=w.m.material;if(w.layer){m.userData.U.uCol.value.set(o.color||'#1b1b1e');return;}const D=m.userData.dye;if(!o.color){m.color.set(0xffffff);if(D)D.value.w=0;return;}const a=average(m.map,w.m.geometry.attributes.uv.array,w.id),c=new THREE.Color(o.color);if(D){m.color.set(0xffffff);D.value.set(c.r,c.g,c.b,Math.max(.004,a.r*.2126+a.g*.7152+a.b*.0722));return;}m.color.setRGB(...['r','g','b'].map(k=>Math.min(12,c[k]/Math.max(.01,a[k]))));}
  // skin under clothes is left out, so it can never come through
  hide(){return all(this.hideG());}
  *hideG(){this.arm.position.y=this.worn.shoes&&this.worn.shoes.id==='sneakers'?.0195:this.mine&&this.mine.outfit?this.mine.sole:0;const D=new Set(this.covered||this.mine&&this.mine.covered||[]);if(!this.covered)for(const k in this.worn)if(this.worn[k].w&&k!=='hair')for(const v of this.worn[k].w.D)D.add(v);const lv=this.H.level(this.L),Q=this.H.A.quads;for(const [p,m] of [[lv.body,this.body],[lv.head,this.head]]){if(!D.size){m.geometry.setIndex(new THREE.BufferAttribute(p.T,1));continue;}const o=[];for(let f=0;f<p.F.length;f++){if(f%3000===0)yield;const q=p.F[f]*4;if(D.has(Q[q])&&D.has(Q[q+1])&&D.has(Q[q+2])&&D.has(Q[q+3]))continue;for(let k=0;k<6;k++)o.push(p.T[f*6+k]);}m.geometry.setIndex(o);}
    // underwear, socks and tights too: only where no garment is over them
    for(const k in this.worn){const w=this.worn[k];if(!w.layer)continue;const g=w.m.geometry,T=w.T||(w.T=Array.from(g.index.array));yield;if(!D.size){g.setIndex(T);continue;}const f=this.under(D),p=lv.body.P,o=[];for(let i=0;i<T.length;i+=3)if(!(f[p[T[i]]]&&f[p[T[i+1]]]&&f[p[T[i+2]]]))o.push(T[i],T[i+1],T[i+2]);g.setIndex(o);}
    for(const k in this.worn)if(this.worn[k].layer)this.worn[k].m.visible=!(k==='bra'||k==='under')||!D.size||!Object.keys(this.worn).some(q=>this.worn[q].w&&q!=='hair'&&q!=='shoes'&&(k==='bra'?/top|full|dress/:/bottom|full|dress/).test(q));}
  // the smoothed points whose every parent is left out
  under(D){const lv=this.H.level(this.L),o=new Uint8Array(lv.np);for(let i=0;i<lv.np;i++)o[i]=lv.mix[i].every(([v])=>D.has(v))?1:0;return o;}
  colour(){const l=this.look,k=this.skin,f=l.face||{};k.uTone.value.set(l.skin||'#8d5b3e');if(l.lip){k.uLip.value.set(l.lip.color||'#7a2a2a');k.uLipK.value=l.lip.much??0;k.uLipGloss.value=l.lip.gloss??0;}else k.uLipK.value=k.uLipGloss.value=0;const set=(u,o)=>{k[u].value.set(o&&o.color||'#5a2a2a');k[u+'K'].value=o?o.much??0:0;};set('uLid',l.lid);set('uBlush',l.blush);set('uNail',l.nail);k.uStub.value.set(l.hair&&l.hair.color||'#120c08').multiplyScalar(.5);k.uStubK.value=l.stubble||0;k.uLiner.value=l.liner||0;k.uBrowK.value=l.browFill||0;k.uNeat.value=browNeat(l);k.uThick.value=l.browThick||0;k.uSame.value=l.browSame||0;if(this.ex&&this.ex.brow&&this.X&&this._bk!==this.browKey())this.placeExtra('brow');k.uEven.value=l.evenSkin||0;k.uScalpK.value=l.hair&&isShort(l.hair.id)?0:l.hair&&isStrand(l.hair.id)?STYLES[l.hair.id].cut?0:STYLES[l.hair.id].scalp??.85:l.hair&&l.hair.id&&l.hair.id!=='none'?.85:0;k.uCover.value=l.hair&&isStrand(l.hair.id)&&!isShort(l.hair.id)&&!STYLES[l.hair.id].cut?(STYLES[l.hair.id].how==='fall'?.9:.5):0;k.uFreckle.value=l.freckles||0;k.uOil.value=l.oil??.35;
    if(this.ex.eyes)this.ex.eyes.m.material.userData.U.uIris.value.set(l.eyes||'#4a2812');if(this.ex.brow){const q=l.brows||l.hair&&l.hair.color||'#0d0907';this.ex.brow.m.material.color.set(q);k.uBrow.value.set(q);}this.strands();this.fuzz();}
  // ---- the soft parts
  // how much of each soft part a point of the body is, off the shapes that make those parts bigger
  softWeights(){const K=this.H.kit,o=new Float32Array(NB*4),put=(key,ch,cut=.08)=>{const e=K.end(key,1);if(!e)return;const {I,V}=e;let m=0;const L=new Float32Array(I.length);for(let j=0;j<I.length;j++)m=Math.max(m,L[j]=Math.hypot(V[j*3],V[j*3+1],V[j*3+2]));for(let j=0;j<I.length;j++){if(I[j]>=NB)continue;const w=Math.max(0,(L[j]/m-cut)/(1-cut)),q=I[j]*4+ch;o[q]=Math.max(o[q],w*w*(3-2*w));}};
    for(const s of ['l','r']){put(`breast/${s}-size`,0);put(`buttocks/${s}-size`,1);put(`thigh/${s}-size`,3,.2);put(`arms/${s}-upperarm-fat`,3,.2);}put('stomach/stomach-pregnant',2,.25);
    for(let i=0;i<NB;i++){const b=o[i*4]+o[i*4+1];o[i*4+2]*=Math.max(0,1-b*1.5);o[i*4+3]*=.8*Math.max(0,1-b*1.5);}return o;}
  // where each part's middle is on THIS body, how big it came out, how firm it is and what holds it
  softPlaces(){if(!this.so)return;const W=this.look.shape||{},V=this.V,X=this.X,j=this.look.jiggle||{};if(!this.soft)this.soft=new SoftBody(this.root,{adult:true,female:true});
    const c=(ch,side,leg)=>{const p=new THREE.Vector3();let n=0;for(let i=0;i<NB;i++){const w=this.softW[i*4+ch];if(!w||(side&&X[i*3]*side<=0)||(leg!==undefined&&(X[i*3+1]<this.po_leg())!==leg))continue;p.x+=V[i*3]*w;p.y+=V[i*3+1]*w;p.z+=V[i*3+2]*w;n+=w;}return n?p.divideScalar(n):null;};
    const w=k=>W[k]||0,fat=Math.max(0,w('f:fat')),size=(b,k)=>Math.max(.05,1+w(`${b}/${k}-size`)*.9+w(`${b}/${k}-thick`)*.35+w(`${b}/${k}-round`)*.15+fat*.35),cl=Object.values(this.look.clothes||{}).filter(Boolean).map(o=>o.id||''),top=cl.some(q=>/suit|sweater|jacket/.test(q))?'suit':cl.some(q=>/shirt|top|dress|kimono/.test(q))?'shirt':'bra',low=cl.some(q=>/pants|suit|jean/.test(q))?'jeans':cl.some(q=>/dress|skirt|kimono/.test(q))?'dress':'loose',spec={};
    for(const [i,s] of [['l',1],['r',-1]]){spec['breast-'+i]={size:size('breast',i),firm:w(`breast/${i}-firm`)*.6-w(`breast/${i}-natural`)*.3,much:j.chest??1,hold:top};spec['butt-'+i]={size:size('buttocks',i),firm:w(`buttocks/${i}-firm`)*.6-.1,much:j.butt??1,hold:low};spec['thigh-'+i]={size:Math.max(.2,.7+w(`thigh/${i}-size`)*.6+fat*.4),much:j.butt??1,hold:low};spec['arm-'+i]={size:.5+fat*.8,much:j.body??1};
      for(const [k,ch,leg] of [['breast-',0],['butt-',1],['thigh-',3,true],['arm-',3,false]]){const p=c(ch,s,leg),b=this.soft.parts.find(q=>q.k===k+i);if(p&&b)this.soft.place(k+i,p.applyMatrix4(this.skel.boneInverses[this.H.order.indexOf(b.b.name)]));}}
    spec.belly={size:.35+fat*1.1+Math.max(0,-w('stomach/stomach-tone'))*.4+Math.max(0,w('stomach/stomach-pregnant'))*.5,much:j.body??1,hold:cl.length>2?'shirt':'none'};{const p=c(2,0),b=this.soft.parts.find(q=>q.k==='belly');if(p&&b)this.soft.place('belly',p.applyMatrix4(this.skel.boneInverses[this.H.order.indexOf(b.b.name)]));}this.soft.set(spec);}
  po_leg(){return this.marks().crotch+.02;}
  // where on the screen each of the body's own points is now, and which one he touched (nearest to the eye within reach of the finger); -1 = he missed
  pick(cam,x,y,w,h,reach=16){if(!this.b4)this.b4=this.H.bones4(Array.from({length:NB},(_,i)=>[[i,1]]));this.root.updateMatrixWorld(true);const M=this.H.order.map((n,i)=>new THREE.Matrix4().multiplyMatrices(this.bones[i].matrixWorld,this.skel.boneInverses[i]).elements),{I,W}=this.b4,V=this.V,e=new THREE.Matrix4().multiplyMatrices(cam.projectionMatrix,cam.matrixWorldInverse).elements;let best=-1,bs=1e9;
    for(let i=0;i<NB;i++){const a=V[i*3],b=V[i*3+1],c=V[i*3+2];let X=0,Y=0,Z=0;for(let k=0;k<4;k++){const q=W[i*4+k];if(!q)continue;const m=M[I[i*4+k]];X+=q*(m[0]*a+m[4]*b+m[8]*c+m[12]);Y+=q*(m[1]*a+m[5]*b+m[9]*c+m[13]);Z+=q*(m[2]*a+m[6]*b+m[10]*c+m[14]);}
      const q=e[3]*X+e[7]*Y+e[11]*Z+e[15];if(q<=0)continue;const sx=((e[0]*X+e[4]*Y+e[8]*Z+e[12])/q*.5+.5)*w,sy=(.5-(e[1]*X+e[5]*Y+e[9]*Z+e[13])/q*.5)*h,d=Math.hypot(sx-x,sy-y);if(d>reach)continue;const sc=q+d*.004*q/3;if(sc<bs){bs=sc;best=i;this.touch={i,d:q,at:new THREE.Vector3(X,Y,Z)};}}return best;}
  // a pull in the world, as the same pull on the unposed body (what the shapes are written in)
  pullOf(i,v){const m=new THREE.Matrix4(),t=new THREE.Matrix4(),s=new Float32Array(16),{I,W}=this.b4;for(let k=0;k<4;k++){const q=W[i*4+k];if(!q)continue;t.multiplyMatrices(this.bones[I[i*4+k]].matrixWorld,this.skel.boneInverses[I[i*4+k]]);for(let j=0;j<16;j++)s[j]+=q*t.elements[j];}
    const wi=this.H.A.wi,ww=this.H.A.ww,L=new Float32Array(12);for(let k=0;k<8;k++){const q=ww[i*8+k];if(q)for(let j=0;j<12;j++)L[j]+=q*this.po.m[wi[i*8+k]*12+j];}m.fromArray(s);t.set(L[0],L[1],L[2],0,L[4],L[5],L[6],0,L[8],L[9],L[10],0,0,0,0,1);m.multiply(t).setPosition(0,0,0).invert();return v.clone().transformDirection?new THREE.Vector3(v.x,v.y,v.z).applyMatrix4(m):v;}
  // the shoulder joint isn't a hinge: as an arm comes down the ball of it rolls in and under, and lifted past level it rides up. A plain hinge pushes the muscle outward and squares them off (2026-12-26)
  shoulders(){const J=this.po.JP,S=this.H.sk;for(const [e,g] of [['l',1],['r',-1]]){const u=this.B['upperarm_'+e],c=this.B['clavicle_'+e],r=u.userData;if(r.of!==this.V){r.of=this.V;r.at=u.position.clone();const q=new THREE.Quaternion(...S.spine_03.w.q).invert();r.up=new THREE.Vector3(0,1,0).applyQuaternion(q);r.out=new THREE.Vector3(g,0,0).applyQuaternion(q);r.k=Math.abs(J['upperarm_'+e][0])/.152*(this.H.sex==='f'?1:.8);}
      const v=_bv.copy(this.B['lowerarm_'+e].position).applyQuaternion(u.quaternion).applyQuaternion(c.quaternion).normalize(),h=v.dot(r.up),a=Math.max(0,Math.min(1,(-h-.35)/.6)),b=Math.max(0,Math.min(1,h)),dn=a*a*(3-2*a);
      u.position.copy(r.out).multiplyScalar((-.024*dn-.018*b)*r.k).addScaledVector(r.up,(-.006*dn+.016*b)*r.k).applyQuaternion(_bq.copy(c.quaternion).invert()).add(r.at);}}
  // after the pose for this frame is final
  // the lowest point of the feet as they are now, in the world: a few points of sole at heel, ball and toe (shoes when they are on), carried by the foot's own bones
  soles(){const key=this.V,sh=this.worn.shoes&&this.worn.shoes.m,out=this.mine&&this.mine.outfit?this.mine.parts.find(q=>q.p.kind==='outfit').m:null,k2=sh||out||this.body;if(this._so&&this._so.key===key&&this._so.of===k2)return this._so.L;
    const O=this.H.order,L=[],D=[-.75,-.35,0,.35,.75].map(a=>[Math.cos(a),Math.sin(a)]);for(const n of ['foot_l','foot_r','ball_l','ball_r']){const b=O.indexOf(n);if(b<0)continue;const best=D.map(()=>[9,null]);
      const g=k2.geometry.attributes,P=g.position,I=g.skinIndex,W=g.skinWeight;for(let i=0;i<P.count;i++){let a=0;for(let k=0;k<4;k++)if(I.array[i*4+k]===b)a+=W.array[i*4+k];if(a<=(W.array instanceof Float32Array?.5:128))continue;const y=P.getY(i),z=P.getZ(i);D.forEach(([c,s],k)=>{const v=y*c+z*s;if(v<best[k][0])best[k]=[v,i];});}
      for(const i of new Set(best.map(q=>q[1])))if(i!==null)L.push([this.bones[b],new THREE.Vector3().fromBufferAttribute(P,i).applyMatrix4(this.skel.boneInverses[b])]);}
    this._so={key,of:k2,L};return L;}
  lowest(){let y=Infinity;for(const [b,p] of this.soles()){const e=b.matrixWorld.elements;y=Math.min(y,e[1]*p.x+e[5]*p.y+e[9]*p.z+e[13]);}return y;}
  tick(dt){this.shoulders();if(!this.soft)return;this.soft.update(dt);SOFT_KEYS.forEach((k,i)=>{const v=this.soft.get(k);if(v)this.so.value[i].copy(v);});}
  dispose(){this.dead=true;gone(this);for(const m of this.own){m.geometry.dispose();m.material.dispose();}this.own=[];}
}
// people sculpted by hand (A.R.A., A.T.L.A.S.): their own points and their own skin, on the same body as everybody
export const PEOPLE={ara:{sex:'f'},atlas:{sex:'f'}};
export async function human(look,o){const who=PEOPLE[look.person]?look.person:null;const M=await mesh(look.sex==='m'?'m':'f');if(who&&!(M.people&&M.people[who]))await get('person:'+who,async()=>M.addPerson(await fetchBuf(D+`person_${who}.bin`)));const h=new Human(M,look,o);await h.build();await h.hairDone;return h;}
