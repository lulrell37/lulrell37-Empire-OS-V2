// The new people in the game (owner, 2026-12-26: "I need real characters… GTa 6 level realism", "1 male and female base… every new character starts from there"). humanMesh.js works out
// the body for any shape; here it gets the game's skeleton, its skin, eyes, hair and clothes, and the soft parts that follow through (women only, adults only).
import * as THREE from 'three';
import {fetchBuf,url} from './stream.js';
import {readShapes} from './shapeKit.js';
import {HumanMesh,readBin,readWear,NB} from './humanMesh.js';
import {SoftBody} from './softBody.js';
import {CUT_GLSL,cutUniforms,landmarks,setCut,fuzzMaterial,growFuzz,density,isShort} from './fuzz.js';
const D='assets/sim/',tl=()=>new THREE.TextureLoader();
const once=new Map(),get=(k,f)=>{if(!once.has(k)){const p=f();once.set(k,p);p.catch(()=>once.delete(k));}return once.get(k);};
export const shapes=()=>get('shapes',async()=>readShapes(await fetchBuf(D+'shapes.bin')));
export const mesh=sex=>get('mesh'+sex,async()=>{const [b,k,r]=await Promise.all([fetchBuf(D+`human_${sex}.bin`),shapes(),fetchBuf(D+'regions.bin')]);const kit=Object.assign(Object.create(Object.getPrototypeOf(k)),k,{mid:null}),h=new HumanMesh(readBin(b),kit);h.sex=sex;h.reg=new Uint8Array(r);return h;});
export const wearList=()=>get('wear',async()=>JSON.parse(new TextDecoder().decode(await fetchBuf(D+'wear.json'))));
const garment=id=>get('g:'+id,async()=>readWear(await fetchBuf(D+`wear/${id}.bin`)));
const tex=(f,srgb)=>get('t:'+f,()=>new Promise((res,rej)=>tl().load(url(D+f)||D+f,t=>{t.colorSpace=srgb?THREE.SRGBColorSpace:THREE.NoColorSpace;t.wrapS=t.wrapT=THREE.RepeatWrapping;t.anisotropy=8;res(t);},undefined,()=>rej(new Error('no picture '+f)))));
// a picture's own average colour, where it isn't empty
const avgs=new WeakMap();function average(t){if(avgs.has(t))return avgs.get(t);const c=document.createElement('canvas');c.width=c.height=64;const g=c.getContext('2d',{willReadFrequently:true});g.drawImage(t.image,0,0,64,64);const d=g.getImageData(0,0,64,64).data,s=[0,0,0];let n=0,k=new THREE.Color();for(let i=0;i<d.length;i+=4){if(d[i+3]<128||d[i]+d[i+1]+d[i+2]<30)continue;k.setRGB(d[i]/255,d[i+1]/255,d[i+2]/255,THREE.SRGBColorSpace);s[0]+=k.r;s[1]+=k.g;s[2]+=k.b;n++;}const o=new THREE.Color(...s.map(v=>v/(n||1)));avgs.set(t,o);return o;}

// ---- skin: light goes in and comes out red a little way on (soft edge to every shadow), two layers of shine (skin and the oil on it), any tone, make-up and beard shadow
const NOISE='float hh(vec3 p){p=fract(p*.3183099+.1);p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}float n3(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);return mix(mix(mix(hh(i),hh(i+vec3(1,0,0)),f.x),mix(hh(i+vec3(0,1,0)),hh(i+vec3(1,1,0)),f.x),f.y),mix(mix(hh(i+vec3(0,0,1)),hh(i+vec3(1,0,1)),f.x),mix(hh(i+vec3(0,1,1)),hh(i+vec3(1,1,1)),f.x),f.y),f.z);}';
// the soft parts' offsets this frame, laid on after the bones: aSoft = how much of chest / backside / belly / limb a point is; left and right by which side it is on
const SOFT_V='attribute vec4 aSoft;uniform vec3 uSo[9];\n';
const softly=(s,U)=>{if(!U)return;s.uniforms.uSo=U;s.vertexShader=SOFT_V+s.vertexShader.replace('#include <skinning_vertex>',`#include <skinning_vertex>
{float lf=smoothstep(-.012,.012,position.x),leg=step(position.y,uSoLeg);float lim=abs(aSoft.w);vec3 so=mix(uSo[1],uSo[0],lf)*aSoft.x+mix(uSo[3],uSo[2],lf)*aSoft.y+uSo[4]*aSoft.z+mix(mix(uSo[8],uSo[7],lf),mix(uSo[6],uSo[5],lf),leg)*lim;transformed+=so;}`).replace('#include <common>','#include <common>\nuniform float uSoLeg;');s.uniforms.uSoLeg=U.leg;};
const SOFT_KEYS=['breast-l','breast-r','butt-l','butt-r','belly','thigh-l','thigh-r','arm-l','arm-r'];
export function skinLook(){const c=h=>({value:new THREE.Color(h)});return{uTone:c('#8a5a3c'),uAvg:c('#808080'),uLip:c('#7a2a2a'),uLipK:{value:0},uLipGloss:{value:0},uLid:c('#4a2a30'),uLidK:{value:0},uBlush:c('#b0453a'),uBlushK:{value:0},uLiner:{value:0},uStub:c('#120c08'),uStubK:{value:0},uScalpK:{value:0},uFreckle:{value:0},uAge:{value:0},uOil:{value:.35},uNail:c('#a03040'),uNailK:{value:0},...cutUniforms()};}
export function skinMaterial(maps,look,part,soft){const m=new THREE.MeshStandardMaterial({map:maps.map,normalMap:maps.n,aoMap:maps.o,roughnessMap:maps.o,roughness:1,metalness:0,envMapIntensity:.9});m.name='skin';m.normalScale.set(part==='head'?.85:.9,part==='head'?.85:.9);m.aoMapIntensity=.8;
  const uA={value:average(maps.map)};m.userData.look=look;m.onBeforeCompile=s=>{Object.assign(s.uniforms,look,{uAvg:uA});softly(s,soft);
    s.vertexShader='attribute vec4 aA;attribute vec4 aB;attribute vec3 aRest;varying vec4 vA;varying vec4 vB;varying vec3 vR;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nvA=aA;vB=aB;vR=aRest;');
    s.fragmentShader=s.fragmentShader.replace('#include <common>',`#include <common>
varying vec4 vA;varying vec4 vB;varying vec3 vR;uniform vec3 uTone,uAvg,uLip,uLid,uBlush,uStub,uNail;uniform float uLipK,uLipGloss,uLidK,uBlushK,uLiner,uStubK,uScalpK,uFreckle,uAge,uOil,uNailK;vec3 gSoftN;float gLip;
${CUT_GLSL}${NOISE}`).replace('#include <map_fragment>',`#include <map_fragment>
{vec3 raw=diffuseColor.rgb;float lum=dot(uTone,vec3(.2126,.7152,.0722)),light=smoothstep(.05,.5,lum);
// the picture's own marks, laid on the tone he picked; on light skin the same marks are fainter and redder
vec3 f=clamp(raw/uAvg,.05,4.);f=pow(f,vec3(mix(1.,.62,light)));vec3 c=uTone*f;float lipM=smoothstep(.35,.8,vB.y);gLip=lipM;
c=mix(c,c*vec3(1.16,.86,.86),light*.5*(vA.x*.7+vA.y*.8));                                        // blood in the nose and cheeks
c=mix(c,mix(c*vec3(1.05,.72,.72),uTone*vec3(1.02,.62,.6),.35),lipM*light*.85);
float fk=smoothstep(.62,.7,n3(vR*430.))*smoothstep(.35,.6,n3(vR*90.+7.));c=mix(c,c*vec3(.62,.46,.36),fk*uFreckle*clamp(vA.x+vA.y*1.1+.12,0.,1.));
c=mix(c,uBlush*(.35+.65*lum/.2)*.6+c*.4,uBlushK*vA.y*.55);
float lid=smoothstep(.2,.8,vA.w);c=mix(c,uLid*(.7+.6*n3(vR*600.)),uLidK*lid*.75);
c=mix(c,uLip*(.55+.45*clamp(dot(raw/uAvg,vec3(.333)),0.,1.6)),uLipK*lipM*.9);
float g1=n3(vR*vec3(1900.,1500.,1900.)),st=smoothstep(.5,.75,g1);c=mix(c,mix(c*vec3(.72,.74,.78),uStub,st*.8),uStubK*smoothstep(.15,.7,vB.z)*.72);
float hl=cutHair(vR,vB.w),bl=cutBeard(vR,vB.z);c=mix(c,mix(c*.6,uStub,.5+.45*st),max(uScalpK*smoothstep(.1,.75,vB.w)*step(uCut.x,.5)*.92,max(smoothstep(.0,.0032,hl)*.9,smoothstep(.0,.004,bl)*.85)));
c=mix(c,uNail,uNailK*step(.5,vB.x));diffuseColor.rgb=c;}`)
    .replace('#include <roughnessmap_fragment>',`#include <roughnessmap_fragment>
roughnessFactor=clamp(roughnessFactor*mix(1.12,.8,uOil),.2,1.);roughnessFactor=mix(roughnessFactor,.2,uLipGloss*gLip);roughnessFactor=mix(roughnessFactor,.18,uNailK*step(.5,vB.x));`)
    .replace('#include <normal_fragment_maps>','gSoftN=normal;\n#include <normal_fragment_maps>')
    .replace('#include <lights_physical_pars_fragment>',`#include <lights_physical_pars_fragment>
void RE_Direct_Skin(const in IncidentLight directLight,const in vec3 geometryPosition,const in vec3 geometryNormal,const in vec3 geometryViewDir,const in vec3 geometryClearcoatNormal,const in PhysicalMaterial material,inout ReflectedLight reflectedLight){
 vec3 L=directLight.direction;float nl=dot(geometryNormal,L),ns=dot(gSoftN,L);vec3 w=vec3(.34,.13,.07),d=vec3(mix(nl,ns,.75),mix(nl,ns,.35),mix(nl,ns,.2));
 vec3 irr=clamp((d+w)/((1.+w)*(1.+w)),0.,1.)*directLight.color;float sp=saturate(nl);
 vec3 s1=BRDF_GGX(L,geometryViewDir,geometryNormal,material.specularColor*.75,1.,material.roughness);vec3 s2=BRDF_GGX(L,geometryViewDir,normalize(mix(geometryNormal,gSoftN,.5)),material.specularColor*.75,1.,max(.12,material.roughness*.58));
 reflectedLight.directSpecular+=sp*directLight.color*(s1*.72+s2*.28);reflectedLight.directDiffuse+=irr*BRDF_Lambert(material.diffuseColor);}
#undef RE_Direct
#define RE_Direct RE_Direct_Skin`);};m.customProgramCacheKey=()=>'skin5'+(soft?'s':'');return m;}

// ---- eyes: iris fibres, the dark ring, a white that is never white, veins, pink corners; clear and wet over it
export function eyeMaterial(o={}){const U={uIris:{value:new THREE.Color(o.color||'#5a3015')},uPupil:{value:.135},uRed:{value:0}};const m=new THREE.MeshPhysicalMaterial({color:0xffffff,roughness:.5,metalness:0,clearcoat:1,clearcoatRoughness:.03,envMapIntensity:1});m.name='eyes2';m.userData.U=U;
  m.onBeforeCompile=s=>{Object.assign(s.uniforms,U);s.vertexShader='attribute vec3 aEye;varying vec3 vE;varying vec3 vEV;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nvE=aEye;');
    s.fragmentShader=s.fragmentShader.replace('#include <common>',`#include <common>\nvarying vec3 vE;uniform vec3 uIris;uniform float uPupil,uRed;${NOISE}`).replace('#include <map_fragment>',`
{vec3 e=vE;float r=length(e.xy),a=atan(e.y,e.x);vec3 dir=vec3(e.xy/max(r,.001),0.);
float fib=n3(vec3(dir.xy*11.,r*9.)),fi2=n3(vec3(dir.xy*26.,r*5.+3.)),wob=(n3(vec3(dir.xy*3.,1.))-.5)*.035;
vec3 ir=mix(uIris*.32,uIris*1.7+vec3(.02,.012,.006),smoothstep(.3,.75,fib*.6+fi2*.4));ir=mix(ir,uIris*2.1+vec3(.05,.025,.008),.5*(1.-smoothstep(0.,.075,abs(r+wob-uPupil-.07))));
ir=mix(ir,vec3(.012,.007,.005),smoothstep(.28,.378,r));ir=mix(vec3(.0015),ir,smoothstep(uPupil-.014,uPupil+.014,r+wob*.2));
float v=1.-smoothstep(0.,.03,abs(n3(e*5.5)*.6+n3(e*13.)*.4-.5));vec3 wh=mix(vec3(.74,.69,.645),vec3(.60,.45,.39),smoothstep(.5,1.,r));wh=mix(wh,vec3(.45,.13,.09),v*smoothstep(.42,.8,r)*(.35+uRed));wh=mix(wh,vec3(.46,.20,.165),smoothstep(.55,.75,-e.x)*.8);
diffuseColor.rgb=mix(ir,wh,smoothstep(.365,.42,r));diffuseColor.rgb*=mix(1.,.52,smoothstep(.16,.62,e.y))*mix(1.,.8,smoothstep(.3,.75,-e.y));}`);};m.customProgramCacheKey=()=>'eye4';return m;}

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
 else if(uKind<2.5){float strap=abs(x-.088)-.030;d=max(uHip-.02-y,min(y-(uCh+.06+x*x*4.),strap));d=max(d,min(x-(.145+max(0.,uCh+.03-y)*1.2),strap));}
 else if(uKind<3.5)d=max(y-(uWa+.01),uAn+.03-y);else if(uKind<4.5)d=max(y-(uWa+.0),uCr-.17-y);else d=y-(uAn+.07);
 if(uKind>.5&&uKind<2.5)d=max(d,x-.30);else if(uKind<4.5)d=max(d,step(.36,x)*step(uCr-.35,y)*1.);return d;}`).replace('#include <map_fragment>',`float cd=cutd();if(cd>0.)discard;float hem=smoothstep(-.012,-.0105,cd);vec2 wv=vec2(vR.x+vR.z,vR.y)*2600.;float kn=.5+.5*sin(wv.x)*sin(wv.y);diffuseColor.rgb=uCol*(.82+.26*kn)*mix(1.,.74,hem*step(-.0115,cd)*(1.-smoothstep(-.0105,-.0085,cd)))*mix(1.,1.12,smoothstep(-.010,-.004,cd));`);
    };m.customProgramCacheKey=()=>'skincloth3'+(soft?'s':'');return m;}

const FACE=['smile','open','wide','round','press','blink','brows'];
export class Human{
  // look: {sex:'m'|'f', shape:{…}, skin:'#…', eyes, hair:{id,color}, brows, clothes:{…}, face:{…}}. detail 1 = close up (smoothed), 0 = far
  constructor(H,look,{detail=1}={}){this.H=H;this.look=look;this.L=detail;this.root=new THREE.Group();this.root.name='human';const arm=this.arm=new THREE.Group();arm.name='Armature';this.root.add(arm);this.B={};
    this.bones=H.order.map(n=>{const b=new THREE.Bone();b.name=n;b.quaternion.fromArray(H.sk[n].r);this.B[n]=b;return b;});H.order.forEach(n=>(this.B[H.sk[n].p]||arm).add(this.B[n]));this.own=[];this.worn={};this.so=H.sex==='f'&&look.adult!==false&&detail?{value:SOFT_KEYS.map(()=>new THREE.Vector3()),leg:{value:0}}:null;this.skel=new THREE.Skeleton(this.bones,this.bones.map(()=>new THREE.Matrix4()));}
  marks(){if(this._mk)return this._mk;const H=this.H,X=H.A.rest,j=n=>H.mean(X,H.B[H.name[n]].h),hip=j('upperleg01.L')[1];let cr=0;/* the lowest point between the legs */{let lo=1e9;for(let i=0;i<NB;i++)if(Math.abs(X[i*3])<.004&&X[i*3+1]>hip-.25&&X[i*3+1]<hip+.05)lo=Math.min(lo,X[i*3+1]);cr=lo;}
    return this._mk={hip:hip,crotch:cr,waist:j('spine04')[1]+.02,chest:H.sex==='f'?j('breast.L')[1]-.02:j('spine02')[1]+.02,shoulder:j('upperarm01.L')[1],knee:j('lowerleg01.L')[1],ankle:j('foot.L')[1],f:H.sex==='f'?1:0};}
  async build(){const H=this.H,s=H.sex,[hm,hn,ho,bm,bn,bo]=await Promise.all([tex(`skin_${s}_head.jpg`,true),tex(`skin_${s}_head_n.png`),tex(`skin_${s}_head_o.jpg`),tex(`skin_${s}_body.jpg`,true),tex(`skin_${s}_body_n.png`),tex(`skin_${s}_body_o.jpg`)]);
    const lv=H.level(this.L),lk=this.skin=skinLook(),rest=H.refine(H.A.rest,this.L),reg=k=>{const o=new Float32Array(lv.np);for(let i=0;i<lv.np;i++)for(const [v,w] of lv.mix[i])o[i]+=w*H.reg[v*8+k]/255;return o;},R=[0,1,2,3,4,5,6,7].map(reg),nail=new Float32Array(lv.np);{const N=new Set(H.M.groups.fingernails);for(let i=0;i<lv.np;i++)for(const [v,w] of lv.mix[i])if(N.has(v))nail[i]+=w;}this.regs=R;
    if(this.so){this.so.leg.value=this.marks().crotch+.02;this.softW=this.softWeights();}const S1=this.so&&H.refine4(this.softW,this.L);
    const part=(p,n,mat)=>{const g=new THREE.BufferGeometry(),c=p.P.length,rr=new Float32Array(c*3),a=new Float32Array(c*4),b=new Float32Array(c*4);for(let i=0;i<c;i++){const v=p.P[i];for(let k=0;k<3;k++)rr[i*3+k]=rest[v*3+k];a.set([R[0][v],R[1][v],R[2][v],R[3][v]],i*4);b.set([nail[v],R[5][v],R[6][v],R[7][v]],i*4);}
      g.setAttribute('position',new THREE.BufferAttribute(new Float32Array(c*3),3));g.setAttribute('normal',new THREE.BufferAttribute(new Float32Array(c*3),3));g.setAttribute('uv',new THREE.BufferAttribute(p.uv,2));g.setAttribute('aRest',new THREE.BufferAttribute(rr,3));g.setAttribute('aA',new THREE.BufferAttribute(a,4));g.setAttribute('aB',new THREE.BufferAttribute(b,4));
      if(S1){const o=new Float32Array(c*4);for(let i=0;i<c;i++)for(let k=0;k<4;k++)o[i*4+k]=S1[p.P[i]*4+k];g.setAttribute('aSoft',new THREE.BufferAttribute(o,4));}g.setAttribute('skinIndex',new THREE.BufferAttribute(p.I,4));g.setAttribute('skinWeight',new THREE.BufferAttribute(p.W,4));g.setIndex(new THREE.BufferAttribute(p.T,1));return this.add(g,mat,n);};
    this.body=part(lv.body,'body',skinMaterial({map:bm,n:bn,o:bo},lk,'body',this.so));this.head=part(lv.head,'head',skinMaterial({map:hm,n:hn,o:ho},lk,'head',this.so));
    // the moving face: how far each point goes for a smile, an 'oh', a blink
    const g=this.head.geometry,c=lv.head.P.length;this.faceMoves={};g.morphAttributes.position=[];g.morphTargetsRelative=true;for(const k of FACE){const d=new Float32Array(NB*3),I=H.A['fi_'+k],F=H.A['fv_'+k];for(let j=0;j<I.length;j++)if(I[j]<NB)for(let q=0;q<3;q++)d[I[j]*3+q]=F[j*3+q];this.faceMoves[k]=[I,F];const r=H.refine(d,this.L),o=new Float32Array(c*3);for(let i=0;i<c;i++)for(let q=0;q<3;q++)o[i*3+q]=r[lv.head.P[i]*3+q];const at=new THREE.BufferAttribute(o,3);at.name=k;g.morphAttributes.position.push(at);}this.head.updateMorphTargets();
    landmarks(H.A.rest,H.reg,NB,lk);this.extras();this.reshape(this.look.shape||{});await this.dress();this.colour();return this;}
  add(g,mat,n){const m=new THREE.SkinnedMesh(g,mat);m.name=n;m.frustumCulled=false;m.castShadow=m.receiveShadow=true;this.arm.add(m);m.bind(this.skel,new THREE.Matrix4());this.own.push(m);return m;}
  // short cuts and beards: strands off the head's own skin (fuzz.js), made the first time they are asked for
  fuzz(){const l=this.look,short=l.hair&&isShort(l.hair.id),b=l.beard&&l.beard.id&&l.beard.id!=='none';setCut(this.skin,l);if(!short&&!b){if(this.fz)this.fz.visible=false;return;}
    if(!this.fz){const T=this.H.level(this.L).head.T,g=growFuzz(this.head,this.skin,{layers:this.L?24:9,T}),m=fuzzMaterial(this.skin);const A=this.head.geometry.attributes;m.userData.U.uDen.value=density(A.aRest.array,A.uv.array,T,A.aB.array)*(this.L?1:.6);this.fz=this.add(g,m,'fuzz');this.fz.castShadow=false;this.fz.morphTargetInfluences=this.head.morphTargetInfluences;this.fz.morphTargetDictionary=this.head.morphTargetDictionary;}
    this.fz.visible=true;const U=this.fz.material.userData.U;U.uHair.value.set(l.hair&&l.hair.color||'#0b0807');U.uBeard.value.set(l.beard&&l.beard.color||l.hair&&l.hair.color||'#0b0807');}
  // brows, lashes, eyes, teeth, tongue
  extras(){const H=this.H,A=H.A;this.ex={};for(const n of ['brow','lash','eyes','teeth','tongue']){if(!this.L&&n==='lash')continue;let T=A[n+'T'];const P=A[n+'P'],N=P.length/3;if(n==='eyes'){const mt=A.eyesM,o=[];for(let i=0;i<mt.length;i++)if(mt[i]===1)o.push(T[i*3],T[i*3+1],T[i*3+2]);T=Uint32Array.from(o);}
      const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.BufferAttribute(new Float32Array(P.length),3));g.setAttribute('uv',new THREE.BufferAttribute(A[n+'U'],2));g.setIndex(new THREE.BufferAttribute(T,1));const hi=H.gi.Head,I=new Uint16Array(N*4),W=new Float32Array(N*4);for(let i=0;i<N;i++){I[i*4]=hi;W[i*4]=1;}g.setAttribute('skinIndex',new THREE.BufferAttribute(I,4));g.setAttribute('skinWeight',new THREE.BufferAttribute(W,4));
      let m;if(n==='brow'||n==='lash')m=new THREE.MeshStandardMaterial({color:0x0d0907,roughness:.55,metalness:0,side:THREE.DoubleSide});else if(n==='eyes')m=eyeMaterial();else if(n==='teeth')m=new THREE.MeshStandardMaterial({color:0xcfc4ae,roughness:.28});else m=new THREE.MeshStandardMaterial({color:0x7a3a35,roughness:.4});
      m.name=n==='brow'?'brow2':n==='lash'?'lash2':m.name||n;const M=this.add(g,m,n==='eyes'?'eyes_2':n==='brow'?'eyebrows_2':n==='lash'?'eyelashes_2':n);M.castShadow=false;this.ex[n]={m:M};
      if(n==='eyes'){const E=new Float32Array(N*3);this.eyeSide=new Int8Array(N);for(const s of [1,-1]){const q=[];const used=new Set(T);for(const i of used)if(P[i*3]*s>0)q.push(i);const lo=[9,9,9],up=[-9,-9,-9];for(const i of q)for(let k=0;k<3;k++){lo[k]=Math.min(lo[k],P[i*3+k]);up[k]=Math.max(up[k],P[i*3+k]);}const c=lo.map((v,k)=>(v+up[k])/2),r=(up[0]-lo[0])/2;c[2]=lo[2]+r;for(const i of q){this.eyeSide[i]=s;for(let k=0;k<3;k++)E[i*3+k]=(P[i*3+k]-c[k])/r*(k===0?s:1);}}g.setAttribute('aEye',new THREE.BufferAttribute(E,3));}}}
  // a new shape: everything follows. fast = while he drags (no smoothing of the light until he lets go isn't needed: it is quick enough)
  reshape(shape){const H=this.H;this.look.shape=shape;const X=this.X=H.shape(shape),po=this.po=H.pose(X),V=this.V=H.skin(X,po.m,NB),P=H.refine(V,this.L),N=H.normals(P,this.L),lv=H.level(this.L);this.P=P;this.N=N;
    for(const [p,m] of [[lv.body,this.body],[lv.head,this.head]]){const a=m.geometry.attributes.position.array,b=m.geometry.attributes.normal.array;for(let i=0;i<p.P.length;i++){const v=p.P[i]*3;a[i*3]=P[v];a[i*3+1]=P[v+1];a[i*3+2]=P[v+2];b[i*3]=N[v];b[i*3+1]=N[v+1];b[i*3+2]=N[v+2];}m.geometry.attributes.position.needsUpdate=m.geometry.attributes.normal.needsUpdate=true;m.geometry.computeBoundingSphere();}
    // bones where this body's joints are
    const inv=new THREE.Matrix4(),q=new THREE.Quaternion(),one=new THREE.Vector3(1,1,1),v=new THREE.Vector3();H.order.forEach((n,i)=>{const b=this.B[n],s=H.sk[n],p=po.JP[s.p]||[0,0,0],pq=H.sk[s.p]?H.sk[s.p].w.q:[0,0,0,1];v.set(...po.JP[n].map((x,k)=>x-p[k])).applyQuaternion(q.fromArray(pq).invert());b.position.copy(v);b.quaternion.fromArray(s.r);b.scale.set(1,1,1);this.skel.boneInverses[i].copy(inv.compose(v.set(...po.JP[n]),q.fromArray(s.w.q),one)).invert();});this.root.updateMatrixWorld(true);
    for(const n in this.ex)this.placeExtra(n);for(const k in this.worn)this.fit(this.worn[k]);this.height=(()=>{let t=0;for(let i=1;i<V.length;i+=3)t=Math.max(t,V[i]);return t;})();this.hip=po.hip;this.softPlaces();return this;}
  placeExtra(n){const H=this.H,A=H.A,e=this.ex[n],g=e.m.geometry,I=A[n+'I'],K=A[n+'K'];let P=H.ride(this.X,A[n+'P'],I,K);
    if(n==='eyes'){// an eye stays round: one size for the whole ball
      const R=A.rest,X=this.X;P=new Float32Array(A.eyesP);for(const s of [1,-1]){const G=H.M.groups[s>0?'helper-l-eye':'helper-r-eye'],c0=H.mean(R,G),c1=H.mean(X,G);let a=0,b=0;for(const i of G){a+=Math.hypot(R[i*3]-c0[0],R[i*3+1]-c0[1],R[i*3+2]-c0[2]);b+=Math.hypot(X[i*3]-c1[0],X[i*3+1]-c1[1],X[i*3+2]-c1[2]);}const f=b/a;for(let i=0;i<P.length/3;i++)if(P[i*3]*s>0)for(let k=0;k<3;k++)P[i*3+k]=c1[k]+(A.eyesP[i*3+k]-c0[k])*f;}}
    g.attributes.position.array.set(H.carry(P,this.po.m,I,K));g.attributes.position.needsUpdate=true;g.computeVertexNormals();g.computeBoundingSphere();
    // what the face does, these do too
    if(!e.morphs){e.morphs=true;g.morphTargetsRelative=true;g.morphAttributes.position=[];if(n==='eyes'){const N=P.length/3,Q=g.attributes.position.array,E=g.attributes.aEye.array;for(const [k,ax] of [['lookX',0],['lookY',1]]){const o=new Float32Array(N*3);const r=.0165;for(let i=0;i<N;i++){const x=E[i*3]*this.eyeSide[i],y=E[i*3+1],z=E[i*3+2],a=.38,c=Math.cos(a),s=Math.sin(a);if(ax===0){o[i*3]=(x*c+z*s-x)*r;o[i*3+2]=(-x*s+z*c-z)*r;}else{o[i*3+1]=(y*c+z*s-y)*r;o[i*3+2]=(-y*s+z*c-z)*r;}}const at=new THREE.BufferAttribute(o,3);at.name=k;g.morphAttributes.position.push(at);}}
      else for(const k of FACE){const [fi,fv]=this.faceMoves[k],d=new Map();for(let j=0;j<fi.length;j++)d.set(fi[j],j);const N=I.length/4,o=new Float32Array(N*3);let any=0;for(let i=0;i<N;i++)for(let q=0;q<4;q++){const j=d.get(I[i*4+q]);if(j!==undefined){any=1;for(let c=0;c<3;c++)o[i*3+c]+=K[i*4+q]*fv[j*3+c];}}const at=new THREE.BufferAttribute(o,3);at.name=k;g.morphAttributes.position.push(at);}e.m.updateMorphTargets();}}
  // ---- clothes and hair
  async dress(){const c=this.look.clothes||{},want={};if(this.look.hair&&this.look.hair.id&&!/^(none|afro)$/.test(this.look.hair.id)&&!isShort(this.look.hair.id))want.hair={id:this.look.hair.id,color:this.look.hair.color,hair:true};for(const k in c)if(c[k]&&c[k].id)want[k]=c[k];
    if(!want.under)want.under={id:'@briefs',color:'#17171a'};if(this.H.sex==='f'&&!want.bra)want.bra={id:'@bra',color:want.under.color};
    for(const k in this.worn)if(!want[k]||want[k].id!==this.worn[k].id){this.drop(this.worn[k]);delete this.worn[k];}
    await Promise.all(Object.entries(want).map(async([k,o])=>{let w=this.worn[k];if(!w){w=o.id[0]==='@'?this.layer(k,o):await this.garment(k,o);if(!w)return;this.worn[k]=w;this.fit(w);}w.o=o;this.tint(w,o);}));this.hide();}
  drop(w){this.arm.remove(w.m);this.own=this.own.filter(q=>q!==w.m);w.m.geometry.dispose();w.m.material.dispose();}
  layer(k,o){const lv=this.H.level(this.L),p=lv.body,g=new THREE.BufferGeometry(),s=this.body.geometry;for(const a of ['uv','aRest','skinIndex','skinWeight',...(this.so?['aSoft']:[])])g.setAttribute(a,s.attributes[a]);g.setAttribute('position',new THREE.BufferAttribute(new Float32Array(p.P.length*3),3));g.setAttribute('normal',s.attributes.normal);const kind=o.id.slice(1),M=this.marks(),rest=s.attributes.aRest.array;
    // only the part of the body it can cover
    const y0={briefs:M.crotch-.16,bra:M.chest-.16,tank:M.hip-.08,leggings:-1,shorts:M.crotch-.24,socks:-1}[kind],y1={briefs:M.hip+.12,bra:M.shoulder+.12,tank:M.shoulder+.12,leggings:M.waist+.06,shorts:M.waist+.06,socks:M.ankle+.12}[kind],T=p.T,o2=[];for(let i=0;i<T.length;i+=3){const y=rest[T[i]*3+1];if(y>y0&&y<y1)o2.push(T[i],T[i+1],T[i+2]);}g.setIndex(o2);
    const m=this.add(g,clothMaterial(kind,o,M,this.so),'clothes_'+kind);return{id:o.id,m,layer:true,off:{briefs:.0016,bra:.0018,tank:.0032,leggings:.0014,shorts:.003,socks:.0014}[kind]};}
  async garment(k,o){const L=(await wearList()).find(q=>q.id===o.id);if(!L)return null;const [w,t,n]=await Promise.all([garment(o.id),tex(`wear/${o.id}.${L.ext||'png'}`,true),L.n?tex(`wear/${o.id}_n.jpg`):null]);const g=new THREE.BufferGeometry(),c=w.S.length;g.setAttribute('position',new THREE.BufferAttribute(new Float32Array(c*3),3));g.setAttribute('uv',new THREE.BufferAttribute(w.U,2));g.setIndex(new THREE.BufferAttribute(w.T,1));const mix=this.H.wearMix(w),b=this.H.bones4(mix),I=new Uint16Array(c*4),W=new Float32Array(c*4);for(let i=0;i<c;i++)for(let q=0;q<4;q++){I[i*4+q]=b.I[w.S[i]*4+q];W[i*4+q]=b.W[w.S[i]*4+q];}g.setAttribute('skinIndex',new THREE.BufferAttribute(I,4));g.setAttribute('skinWeight',new THREE.BufferAttribute(W,4));
    const m=new THREE.MeshStandardMaterial({map:t,normalMap:n,roughness:o.hair?.5:.86,side:THREE.DoubleSide,alphaTest:.42,alphaToCoverage:true});m.name=(o.hair?'hair2-':'wear-')+o.id;if(this.so&&!o.hair){const o4=new Float32Array(c*4);for(let i=0;i<c;i++)for(const [v,u] of mix[w.S[i]])if(v<NB)for(let q=0;q<4;q++)o4[i*4+q]+=u*this.softW[v*4+q];g.setAttribute('aSoft',new THREE.BufferAttribute(o4,4));m.onBeforeCompile=s=>softly(s,this.so);m.customProgramCacheKey=()=>'wear-s';}const M=this.add(g,m,(o.hair?'hair_':'clothes_')+o.id);const WI=new Uint16Array(w.I.length),WK=new Float32Array(w.W.length);for(let i=0;i<w.I.length;i++){WI[i]=w.I[i];WK[i]=Math.max(0,w.W[i]);}return{id:o.id,m:M,w,WI,WK};}
  fit(w){const g=w.m.geometry,a=g.attributes.position.array;if(w.layer){const p=this.body.geometry.attributes.position.array,n=this.body.geometry.attributes.normal.array;for(let i=0;i<a.length;i++)a[i]=p[i]+n[i]*w.off;}
    else{const P=this.H.carry(this.H.wear(w.w,this.X),this.po.m,w.WI,w.WK,3),S=w.w.S;for(let i=0;i<S.length;i++)for(let k=0;k<3;k++)a[i*3+k]=P[S[i]*3+k];
      // one smooth surface: the light is worked out on the joined points, not where the picture is split
      const T=w.w.T,N=new Float32Array(P.length);for(let i=0;i<T.length;i+=3){const x=S[T[i]]*3,y=S[T[i+1]]*3,z=S[T[i+2]]*3,ux=P[y]-P[x],uy=P[y+1]-P[x+1],uz=P[y+2]-P[x+2],vx=P[z]-P[x],vy=P[z+1]-P[x+1],vz=P[z+2]-P[x+2],nx=uy*vz-uz*vy,ny=uz*vx-ux*vz,nz=ux*vy-uy*vx;for(const v of [x,y,z]){N[v]+=nx;N[v+1]+=ny;N[v+2]+=nz;}}const o=new Float32Array(S.length*3);for(let i=0;i<S.length;i++){const v=S[i]*3,l=Math.hypot(N[v],N[v+1],N[v+2])||1;o[i*3]=N[v]/l;o[i*3+1]=N[v+1]/l;o[i*3+2]=N[v+2]/l;}g.setAttribute('normal',new THREE.BufferAttribute(o,3));}
    g.attributes.position.needsUpdate=true;g.computeBoundingSphere();}
  tint(w,o){const m=w.m.material;if(w.layer){m.userData.U.uCol.value.set(o.color||'#1b1b1e');return;}if(!o.color){m.color.set(0xffffff);return;}const a=average(m.map),c=new THREE.Color(o.color);m.color.setRGB(...['r','g','b'].map(k=>Math.min(12,c[k]/Math.max(.01,a[k]))));}
  // skin under clothes is left out, so it can never come through
  hide(){const D=new Set();for(const k in this.worn)if(this.worn[k].w&&k!=='hair')for(const v of this.worn[k].w.D)D.add(v);const lv=this.H.level(this.L),Q=this.H.A.quads;for(const [p,m] of [[lv.body,this.body],[lv.head,this.head]]){if(!D.size){m.geometry.setIndex(new THREE.BufferAttribute(p.T,1));continue;}const o=[];for(let f=0;f<p.F.length;f++){const q=p.F[f]*4;if(D.has(Q[q])&&D.has(Q[q+1])&&D.has(Q[q+2])&&D.has(Q[q+3]))continue;for(let k=0;k<6;k++)o.push(p.T[f*6+k]);}m.geometry.setIndex(o);}
    for(const k in this.worn)if(this.worn[k].layer)this.worn[k].m.visible=!(k==='bra'||k==='under')||!D.size||!Object.keys(this.worn).some(q=>this.worn[q].w&&q!=='hair'&&q!=='shoes'&&(k==='bra'?/top|full|dress/:/bottom|full|dress/).test(q));}
  colour(){const l=this.look,k=this.skin,f=l.face||{};k.uTone.value.set(l.skin||'#8d5b3e');if(l.lip){k.uLip.value.set(l.lip.color||'#7a2a2a');k.uLipK.value=l.lip.much??0;k.uLipGloss.value=l.lip.gloss??0;}else k.uLipK.value=k.uLipGloss.value=0;const set=(u,o)=>{k[u].value.set(o&&o.color||'#5a2a2a');k[u+'K'].value=o?o.much??0:0;};set('uLid',l.lid);set('uBlush',l.blush);set('uNail',l.nail);k.uStub.value.set(l.hair&&l.hair.color||'#120c08').multiplyScalar(.5);k.uStubK.value=l.stubble||0;k.uScalpK.value=l.hair&&isShort(l.hair.id)?0:l.hair&&l.hair.id&&l.hair.id!=='none'?.85:0;k.uFreckle.value=l.freckles||0;k.uOil.value=l.oil??.35;
    if(this.ex.eyes)this.ex.eyes.m.material.userData.U.uIris.value.set(l.eyes||'#4a2812');if(this.ex.brow)this.ex.brow.m.material.color.set(l.brows||l.hair&&l.hair.color||'#0d0907');this.fuzz();}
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
  // after the pose for this frame is final
  tick(dt){if(!this.soft)return;this.soft.update(dt);SOFT_KEYS.forEach((k,i)=>{const v=this.soft.get(k);if(v)this.so.value[i].copy(v);});}
  dispose(){for(const m of this.own){m.geometry.dispose();m.material.dispose();}this.own=[];}
}
export async function human(look,o){const h=new Human(await mesh(look.sex==='m'?'m':'f'),look,o);return h.build();}
