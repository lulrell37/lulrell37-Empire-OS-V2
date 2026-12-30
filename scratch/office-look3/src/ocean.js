// The ocean south of Empire Beach. One sheet, fine where he can be and coarse to the horizon, moved on the graphics card by oceanSim.js's own
// formulas (GLSL), so what he swims in, surfs on and rides over is what is drawn. The colour comes from the depth under each point: clear over the
// sand, turquoise on the bar, blue beyond. Foam: along the breaking crests, dragged out behind them, and in the lace the wash leaves on the sand.
import * as THREE from 'three';
import {SEA,shoreZ,GLSL,SW} from './oceanSim.js';import {HIM} from './centre.js';import {FULL} from './full.js';
const T={value:0},WAVE={value:new THREE.Vector4(0,0,0,0)};
export const oceanTime=()=>T.value,oceanWave=WAVE.value;
// the surfer's wave (beachSim.js Surf.wave), for the picture and for whatever floats
export function setWave(w){w&&w.H>.02?WAVE.value.set(w.u,w.H,w.x,w.brk):WAVE.value.set(0,0,0,0);}
export const liveWave=()=>{const v=WAVE.value;return v.y>.02?{u:v.x,H:v.y,x:v.z}:null;};
// the rows (metres seaward) and the columns (x)
export function rows(){const o=[];for(let u=-4.5;u<20;u+=.5)o.push(u);for(let u=20;u<78;u+=.62)o.push(u);for(let u=78,d=.9;u<2600;u+=d){o.push(u);d=u<180?1.3:d*1.16;}o.push(2700);return o;}
export function cols(){const o=[];const side=(x,s)=>{const l=[];for(let d=3,q=x;Math.abs(q-x)<2900;q+=s*d){l.push(q);d=Math.min(160,d*1.13);}return l;};o.push(...side(118,-1).reverse());for(let x=120.4;x<540;x+=2.4)o.push(x);o.push(...side(542,1));return o;}
export function buildOcean(scene){const U=rows(),X=cols(),P=[],A=[],I=[],n=U.length;
  for(const x of X){const s=shoreZ(x),k=(shoreZ(x+.5)-shoreZ(x-.5));for(const u of U){P.push(x,SEA,s+u);A.push(u,Math.max(-1.5,Math.min(1.5,k)));}}
  for(let i=0;i<X.length-1;i++)for(let j=0;j<n-1;j++){const a=i*n+j,b=a+n;I.push(a,a+1,b,b,a+1,b+1);}
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(P,3));g.setAttribute('aU',new THREE.Float32BufferAttribute(A,2));g.setAttribute('normal',new THREE.Float32BufferAttribute(P.map((_,i)=>i%3===1?1:0),3));g.setIndex(I);
  const m=new THREE.MeshPhysicalMaterial({color:0xffffff,roughness:.09,metalness:0,transparent:true,envMapIntensity:1.15,ior:1.33,specularIntensity:1});
  m.onBeforeCompile=s=>{s.uniforms.uT=T;s.uniforms.uWave=WAVE;
    s.vertexShader='attribute vec2 aU;varying vec4 vO;varying vec3 vW;\n'+GLSL+s.vertexShader
      .replace('#include <beginnormal_vertex>',`float w0=waveO(aU.x,position.x),fd=.35;float wu=(waveO(aU.x+fd,position.x)-waveO(aU.x-fd,position.x))/(2.*fd),wx=(waveO(aU.x,position.x+1.)-waveO(aU.x,position.x-1.))*.5;
vec3 objectNormal=normalize(vec3(-(wx-wu*aU.y),1.,-wu));`)
      .replace('#include <begin_vertex>','vec3 transformed=position;transformed.y+=w0;vO=vec4(aU.x,w0,surfO(aU.x,position.x),wu);vW=(modelMatrix*vec4(transformed,1.)).xyz;');
    s.fragmentShader='varying vec4 vO;varying vec3 vW;\n'+GLSL+`
float oh(vec2 p){p=fract(p*vec2(.1031,.1030));p+=dot(p,p.yx+33.33);return fract((p.x+p.y)*p.x);}
float on(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(oh(i),oh(i+vec2(1.,0.)),f.x),mix(oh(i+vec2(0.,1.)),oh(i+vec2(1.,1.)),f.x),f.y);}
// the net of foam: cells pulled apart, their edges left white
float lace(vec2 p){p+=vec2(on(p*.7+uT*.12),on(p*.7+9.-uT*.1))*.9;vec2 i=floor(p),f=fract(p);float a=9.,b=9.;for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){vec2 g=vec2(float(x),float(y)),q=g+vec2(oh(i+g),oh(i+g+17.))-f;float d=dot(q,q);if(d<a){b=a;a=d;}else if(d<b)b=d;}return 1.-smoothstep(.02,.24,sqrt(b)-sqrt(a));}
vec2 orip(vec2 p,float k){vec2 g=vec2(0.);vec2 d=vec2(.94,.34);float f=.9,a=.05;for(int i=0;i<6;i++){d=mat2(.36,.93,-.93,.36)*d;float w=dot(p,d)*f+uT*(1.+f*.42)+sin(dot(p,vec2(-d.y,d.x))*f*.41+uT*.5)*1.1;g+=d*cos(w)*a*exp(-k*f*.012);f*=1.62;a*=.80;}return g;}
`+s.fragmentShader
      .replace('#include <map_fragment>',`#include <map_fragment>
 float u=vO.x,dep=vO.y+(u<0.?.078*u:min(5.5,.07*u)),dist=length(vW-cameraPosition);if(dep<.004)discard;
 float ph=phaseO(u,vW.x),se=setsO(u),behind=mod(ph-1.5708,6.2831853),front=6.2831853-behind;
 vec3 clearC=vec3(.42,.80,.74),mid=vec3(.045,.47,.52),deepC=vec3(.012,.13,.24);
 vec3 wc=mix(clearC,mid,smoothstep(.15,1.9,dep));wc=mix(wc,deepC,smoothstep(1.7,5.6,dep));wc*=.86+.28*on(vW.xz*.021+uT*.008);
 // light through the top of a standing wave
 float lift=clamp((vO.y-.12)*1.3,0.,1.);wc=mix(wc,vec3(.10,.62,.56),lift*.55*smoothstep(80.,20.,u));
 float al=clamp(1.-exp(-dep*1.55),0.,1.)*.985+.015;
 // foam
 float brk=smoothstep(54.,38.,u)*smoothstep(3.,9.,u),roll=brk*smoothstep(.55,.92,se)*(exp(-behind*behind*3.4)+exp(-front*front*2.2));
 float drag=brk*smoothstep(.5,.9,se)*exp(-behind*.62)*.62,wash=smoothstep(16.,1.,u)*.5*(.55+.45*sin(ph*.5+vW.x*.1));
 float line=(1.-smoothstep(.015,.11,dep))*(.75+.25*on(vW.xz*3.));
 float sf=0.;if(uWave.y>.02){float e=u-uWave.x,q=abs(vW.x-uWave.z);float past=smoothstep(1.5,-2.5,vW.x-uWave.w)*smoothstep(46.,40.,q);sf=past*(exp(-pow((e+1.2)*.42,2.))*1.25+smoothstep(-1.,2.,e)*exp(-max(e,0.)*.17)*.75)*smoothstep(.1,.6,uWave.y)+(1.-past)*.42*exp(-pow((e+.25)*1.9,2.))*smoothstep(46.,40.,q);}
 float cover=clamp(roll+drag+wash+sf,0.,1.4),L=lace(vW.xz*1.15+vec2(0.,uT*.35)),L2=lace(vW.xz*3.1-vec2(0.,uT*.2)),nz=on(vW.xz*5.5+uT*.3);
 float fo=smoothstep(.62,1.05,cover+.35*nz)+smoothstep(.12,.7,cover)*max(L*.75,L2*.45)*(.6+.4*nz);fo=clamp(max(fo,line*.85),0.,1.)*(1.-smoothstep(300.,700.,dist));
 // white horses far out
 fo=max(fo,.65*smoothstep(.80,.9,on(vec2(vW.x*.05,vW.z*.12+uT*.16)))*smoothstep(.62,.8,on(vW.xz*.9+uT*.2))*smoothstep(80.,160.,u));
 diffuseColor.rgb=mix(wc,vec3(.93,.96,.96),fo);diffuseColor.a=max(al,fo*.96);`)
      .replace('#include <roughnessmap_fragment>','#include <roughnessmap_fragment>\n roughnessFactor=mix(mix(.07,.24,smoothstep(60.,900.,dist)),.75,fo);')
      .replace('#include <normal_fragment_maps>','#include <normal_fragment_maps>\n {vec2 g=orip(vW.xz,dist)*mix(1.,.35,smoothstep(3.,0.,u))*(1.-smoothstep(200.,1500.,dist)*.7);normal=normalize(normal-(viewMatrix*vec4(g.x,0.,g.y,0.)).xyz);if(!gl_FrontFacing)normal=-normal;}');};
  m.side=THREE.DoubleSide;m.customProgramCacheKey=()=>'empire-ocean';
  const o=new THREE.Mesh(g,m);o.name='beach-ocean';o.userData.areaFixed='beach';o.userData.noMerge=true;o.receiveShadow=true;o.renderOrder=3;o.frustumCulled=false;scene.add(o);
  // the same sheet with one row and one column in five, for when he is a good way inland: all 135,000 of its fine shapes used to be drawn from anywhere in the country (2026-12-28, "Take care of the triangles")
  {const pick=(L)=>{const k=[];for(let i=0;i<L-1;i+=5)k.push(i);k.push(L-1);return k;},R=pick(n),K=pick(X.length),J=[];for(let i=0;i<K.length-1;i++)for(let j=0;j<R.length-1;j++){const a=K[i]*n+R[j],b=K[i+1]*n+R[j],c=K[i]*n+R[j+1],d=K[i+1]*n+R[j+1];J.push(a,c,b,b,c,d);}
    const g3=new THREE.BufferGeometry();for(const k in g.attributes)g3.setAttribute(k,g.attributes[k]);g3.setIndex(J);const f=new THREE.Mesh(g3,m);f.name='beach-ocean-far';f.userData.areaFixed='beach';f.userData.noMerge=true;f.receiveShadow=true;f.renderOrder=3;f.frustumCulled=false;f.visible=false;scene.add(f);SHEET=[o,f];}
  // seen from everywhere else (and the sea bed under the waves here): one dark sheet far below, so the hole in the land is never a hole
  {const g2=new THREE.BufferGeometry(),p=[],q=[];const xs=[-4000,-2600,-1800,-1100,-600,-200,60,140,240,330,420,520,640,850,1050,1250,1480,1800,2300,2900,3400,4000];xs.forEach((x,i)=>{const z=shoreZ(x);p.push(x,SEA-1.2,z+16,x,-6.6,z+82,x,-6.6,4000);if(i){const b=i*3,a=b-3;q.push(a,a+1,b,b,a+1,b+1,a+1,a+2,b+1,b+1,a+2,b+2);}});
    g2.setAttribute('position',new THREE.Float32BufferAttribute(p,3));g2.setIndex(q);g2.computeVertexNormals();const f=new THREE.Mesh(g2,new THREE.MeshStandardMaterial({color:0x173f52,roughness:.35,side:THREE.DoubleSide}));f.name='ocean-floor';f.userData.areaShared=true;scene.add(f);}
  return o;}
let SHEET=null;
export function tickOcean(t){T.value=t%7200;if(SHEET&&!FULL){const far=shoreZ(HIM.x)-HIM.z>(SHEET[1].visible?230:250);SHEET[0].visible=!far;SHEET[1].visible=far;}}
// the water's outline for the hole in the grass: a little up the beach where there is sand, right at the shore elsewhere
export function oceanRing(){const o=[];for(let x=-4000;x<=4000;x+=x>-700&&x<1300?20:80)o.push([x,shoreZ(x)-(x>-560&&x<1180?18:1)]);o.push([4000,4001],[-4000,4001]);o.push(o[0].slice());return o;}
