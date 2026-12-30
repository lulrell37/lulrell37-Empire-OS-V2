// Real hair (owner, 2026-12-26: "Go all out with the realism"): a few hundred guide hairs are combed, dropped and laid over THIS head, neck and shoulders, then thousands of thin locks
// follow them, each curling, twisting or braiding as the style asks. Every lock is a flat ribbon turned to the eye and split into single hairs by the shader. No pictures.
import * as THREE from 'three';
const TAU=Math.PI*2,cl=(v,a=0,b=1)=>v<a?a:v>b?b:v,sm=(a,b,v)=>{const t=cl((v-a)/(b-a));return t*t*(3-2*t);};
export {STYLES,isStrand} from './hairStyles.js';import {STYLES} from './hairStyles.js';
import {growHair} from './strandGrow.js';import {farIndex} from './hairFar.js';
// the ribbons of one head of hair, from the sums
export function hairMesh(d){const geo=new THREE.BufferGeometry();for(const [n,k] of [['position',3],['normal',3],['aT',4],['aH',4],['skinIndex',4],['skinWeight',4]])geo.setAttribute(n,new THREE.BufferAttribute(d[n],k));const F=farIndex(d.index,d.info.seg,d.position);geo.setIndex(new THREE.BufferAttribute(F.index,1));geo.setDrawRange(0,F.all);geo.boundingSphere=new THREE.Sphere(new THREE.Vector3(...d.centre),.7);geo.userData={...d.info,far:F};return geo;}
export const growStrands=(H,V,N,id,o)=>hairMesh(growHair(H,V,N,id,o));

const VERT=`attribute vec4 aT;attribute vec4 aH;varying vec4 vH;varying float vS;varying vec3 vT;varying float vFade;varying float vW;uniform float uPx;uniform float uWide;
`,WIDE=`{vec3 tt=aT.xyz;
#ifdef USE_SKINNING
tt=mat3(boneMatX)*tt*skinWeight.x+mat3(boneMatY)*tt*skinWeight.y+mat3(boneMatZ)*tt*skinWeight.z;
#endif
tt=normalize((modelViewMatrix*vec4(tt,0.)).xyz);vT=tt;vH=aH;vS=aT.w;vec2 sd=vec2(-tt.y,tt.x);float sl=length(sd);sd=sl>1e-4?sd/sl:vec2(1.,0.);float px=-mvPosition.z*uPx/projectionMatrix[1][1];if(projectionMatrix[2][3]==0.)px=0.;float w=aH.w*uWide*.5*mix(.45,1.,smoothstep(0.,.10,aH.x)),W=max(w,px*.75);vFade=clamp(w/W,.12,1.);vW=W/max(px,1e-6);mvPosition.xy+=sd*W*aT.w;gl_Position=projectionMatrix*mvPosition;}`;
const FRAG=`varying vec4 vH;varying float vS;varying vec3 vT;varying float vFade;varying float vW;uniform float uFine;
float hq(float p){return fract(sin(p*127.1)*43758.5453);}
float hairA(out float shade){float t=vH.x,r=vH.y,n=uFine,wob=.18*sin(t*(18.+r*30.)+r*40.)*smoothstep(0.,.4,t);float u=(vS*.5+.5)*n+wob*1.4,i=floor(u),f=fract(u)-.5,h=hq(i+r*91.7),e=.72+.28*hq(i*3.1+r*17.);float a=(1.-smoothstep(.26,.50,abs(f)))*(1.-smoothstep(e-.05,e+.01,t))*step(0.,i)*step(i,n-1.);shade=.70+.6*h;float many=smoothstep(2.4,.9,vW/n);return mix(a,(1.-smoothstep(.72,1.,t))*(1.-.35*abs(vS)),many);}
`;
export function strandMaterial(S){const U={uPx:{value:2/1000},uWide:{value:1},uFine:{value:S.braid||S.rope?5:4},uRoot:{value:new THREE.Color('#0b0807')},uTip:{value:new THREE.Color('#0b0807')},uDull:{value:S.dull||0},uShine:{value:S.loose||S.puff?.45:S.curl?.75:1}};
  const m=new THREE.MeshStandardMaterial({color:0xffffff,roughness:.55,metalness:0,envMapIntensity:.5,side:THREE.DoubleSide,alphaToCoverage:true});m.name='hair3';m.userData.U=U;
  m.onBeforeCompile=s=>{Object.assign(s.uniforms,U);s.vertexShader=VERT+s.vertexShader.replace('#include <project_vertex>','#include <project_vertex>\n'+WIDE);
    s.fragmentShader=FRAG+'uniform vec3 uRoot,uTip;uniform float uDull,uShine;float gHs;\n'+s.fragmentShader.replace('#include <map_fragment>',`{float hs;float a=hairA(hs)*vFade*smoothstep(-.02+.05*fract(vH.y*7.),.035+.07*fract(vH.y*7.),vH.x+.018);if(a<.06)discard;gHs=hs;vec3 c=mix(uRoot,uTip,smoothstep(.15,.95,vH.x));c*=hs*mix(.30,1.,vH.z)*mix(.55,1.,smoothstep(0.,.10,vH.x));c+=vec3(.006,.0046,.0038)*hs*vH.z;diffuseColor=vec4(c,min(1.,a*1.25));}`)
      .replace('#include <normal_fragment_begin>','#include <normal_fragment_begin>\nnormal=normalize(vNormal);if(dot(normal,normalize(vViewPosition))<0.)normal=normalize(normal-1.6*dot(normal,normalize(vViewPosition))*normalize(vViewPosition));')
      .replace('#include <lights_physical_pars_fragment>',`#include <lights_physical_pars_fragment>
void RE_Direct_Hair(const in IncidentLight directLight,const in vec3 geometryPosition,const in vec3 geometryNormal,const in vec3 geometryViewDir,const in vec3 geometryClearcoatNormal,const in PhysicalMaterial material,inout ReflectedLight reflectedLight){
 vec3 L=directLight.direction,T=normalize(vT),H=normalize(L+geometryViewDir);float nl=dot(geometryNormal,L),tl=dot(T,L),wrap=clamp(nl*.72+.28,0.,1.),jit=(gHs-1.)*.22;
 vec3 t1=normalize(T+geometryNormal*(-.10+jit)),t2=normalize(T+geometryNormal*(.16+jit));float a=dot(t1,H),b=dot(t2,H),s1=pow(max(0.,1.-a*a),mix(70.,24.,uDull)),s2=pow(max(0.,1.-b*b),mix(16.,8.,uDull));float vis=smoothstep(-.15,.45,nl)*vH.z;
 reflectedLight.directDiffuse+=directLight.color*material.diffuseColor*(wrap*sqrt(max(0.,1.-tl*tl))*.42);
 reflectedLight.directSpecular+=directLight.color*vis*uShine*(1.-uDull*.8)*(vec3(.030)*s1+(material.diffuseColor*1.6+.004)*s2*.55);
 float back=pow(max(0.,dot(-geometryViewDir,L)),5.);reflectedLight.directSpecular+=directLight.color*(material.diffuseColor*.8+.003)*back*.6;}
#undef RE_Direct
#define RE_Direct RE_Direct_Hair`).replace('#include <opaque_fragment>',`reflectedLight.indirectSpecular*=vH.z*.35*(1.-uDull*.7);{// in shade there is no sun to shine on it: the open sky lays a long soft band on the strands that lie across it
 vec3 sky=reflectedLight.indirectDiffuse/max(material.diffuseColor*RECIPROCAL_PI,vec3(1e-5)),V=normalize(vViewPosition),Up=normalize((viewMatrix*vec4(0.,1.,0.,0.)).xyz),T=normalize(vT),Hs=normalize(Up*1.1+V);float jit=(gHs-1.)*.30;
 float c1=dot(normalize(T+normal*(.05+jit)),Hs),c2=dot(normalize(T+normal*(.22+jit)),Hs),b1=pow(max(0.,1.-c1*c1),mix(20.,9.,uDull)),b2=pow(max(0.,1.-c2*c2),5.),up=.30+.70*smoothstep(-.45,.75,dot(normal,Up));
 reflectedLight.indirectSpecular+=sky*(vec3(.034,.0325,.031)*b1*(.55+.9*hq(gHs*37.))+vec3(.0060,.0056,.0053)+vec3(.0135,.0128,.0122)*(.35+1.1*hq(gHs*53.))*pow(max(0.,1.-pow(dot(normalize(T+normal*(.30+jit*1.6)),V),2.)),7.)*smoothstep(.25,.95,dot(normal,V))+material.diffuseColor*.22*b2)*uShine*(1.-uDull*.75)*up*vH.z;}
outgoingLight=reflectedLight.directDiffuse+reflectedLight.indirectDiffuse*mix(.35,1.,vH.z)+reflectedLight.directSpecular+reflectedLight.indirectSpecular;\n#include <opaque_fragment>`);};
  m.customProgramCacheKey=()=>'strand5';
  const fat={value:1},d=new THREE.MeshDepthMaterial({depthPacking:THREE.RGBADepthPacking,side:THREE.DoubleSide});d.onBeforeCompile=s=>{Object.assign(s.uniforms,U,{uFat:fat});s.vertexShader='uniform float uFat;\n'+VERT+s.vertexShader.replace('#include <project_vertex>','#include <project_vertex>\n'+WIDE.replace('W=max(w,px*.75);','W=max(w,px*.75)*uFat;'));s.fragmentShader=FRAG+s.fragmentShader.replace('#include <map_fragment>','{float hs;if(hairA(hs)<.4)discard;}');};d.customProgramCacheKey=()=>'strandD3';d.userData.fat=fat;return{m,d};}
// the sun's shadow map has one dot for every 2 cm of ground and a hair is a millimetre: a quarter of the locks at four times the width give the same shadow for a quarter of the drawing (2026-12-28).
// Any lamp close by (the Create-A-Sim studio) still gets every hair.
export function castLess(o){o.onBeforeShadow=function(r,ob,cam,sc,g,d){const n=g.userData.cast,f=d.userData.fat,w=sc.isOrthographicCamera&&sc.right-sc.left>40&&n>0;if(f)f.value=w?4:1;g.setDrawRange(0,w?n:g.userData.far.all);};o.onAfterShadow=function(r,ob,cam,sc,g){g.setDrawRange(0,g.userData.far.all);};}
// how tall a pixel is, for the thinnest hair to stay whole: call when the picture's size changes (h = its real pixels)
export const pixelTall=(mat,h)=>{mat.userData.U.uPx.value=2/Math.max(200,h);};
