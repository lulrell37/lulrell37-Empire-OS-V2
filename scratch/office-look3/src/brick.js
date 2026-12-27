// Eastside's walls (2026-12-27). Every brick and painted-brick material in the rowhouse models (tools/city/eastside.py) carried its own copy of one brick photo,
// shrunk to 512 and squeezed: up close it read as noise. Here all of them are drawn from ONE sharp photo: the bricks take the wall's colour, the mortar stays
// mortar on a bare wall, and a painted wall is paint over both, thin on the arrises and flaking to the brick where the rain gets at it. Fewer pictures in
// memory than before. The cast "form" stone is pale buff, rose and grey blocks in the photos of the real thing, not dark boulders.
import * as THREE from 'three';
import {surface,whenDrawn} from './pbr.js';
// [colour of the brick or the paint (linear), painted]
const WALL={es_brick_red:[.265,.085,.058],es_brick_deep:[.205,.070,.047],es_brick_orange:[.30,.150,.095],es_brick_iron:[.265,.190,.130],es_brick_back:[.285,.125,.083],
  es_paint_white:[.70,.68,.61,1],es_paint_sage:[.27,.34,.255,1],es_paint_blue:[.125,.205,.30,1],es_paint_gold:[.50,.415,.26,1],es_paint_plum:[.225,.060,.075,1],es_paint_grey:[.27,.275,.28,1]};
const CAST={es_formstone_a:[.62,.555,.455],es_formstone_b:[.56,.455,.37],es_formstone_c:[.50,.485,.45]};
const HEAD=`
float brH(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
float brN(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(brH(i),brH(i+vec2(1.,0.)),f.x),mix(brH(i+vec2(0.,1.)),brH(i+vec2(1.,1.)),f.x),f.y);}
float brF(vec2 p){return brN(p)*.55+brN(p*2.13+7.1)*.29+brN(p*4.37+3.7)*.16;}`;
// what the weather does to any of them: broad light and dark, soot running down from ledges, splash and damp at the foot
const WEAR=`{float big=brF(q*.23),run=brF(vec2(q.x*1.9,q.y*.11+5.)),foot=1.-smoothstep(.1,1.1+1.2*brN(q*.7),vWP.y);c*=mix(.86,1.08,big);c*=1.-.26*smoothstep(.55,.82,run);c*=1.-.30*foot*(.5+.5*big);}`;
const at='vec2 q=vec2(vWP.x+vWP.z*.97,vWP.y);';
const hook=(m,key,f)=>{const old=m.onBeforeCompile,k0=m.customProgramCacheKey;m.onBeforeCompile=(s,r)=>{old.call(m,s,r);if(!/varying vec3 vWP/.test(s.fragmentShader))return;f(s);};m.customProgramCacheKey=()=>(k0?k0.call(m):'')+key;m.needsUpdate=true;return m;};
const v3=a=>`vec3(${a.slice(0,3).map(v=>v.toFixed(4)).join(',')})`,MADE=new Map();
function brick(name){let m=MADE.get(name);if(m)return m;const W=WALL[name],p=!!W[3];m=whenDrawn(surface('es_brick',{vertexColors:false,envMapIntensity:p?.45:.35,normalScale:p?.8:1.15}));m.name=name;m.userData.es=1;
  for(const k of ['map','normalMap','roughnessMap'])if(m[k])m[k].repeat.set(1,-1);   // a glTF's v runs down the picture, these photos' runs up
  hook(m,'br'+name,s=>{s.fragmentShader=s.fragmentShader.replace('#include <common>','#include <common>'+HEAD).replace('#include <map_fragment>',`
#ifdef USE_MAP
{vec3 t=texture2D(map,vMapUv).rgb;${at}float L=dot(t,vec3(.30,.59,.11)),B=smoothstep(.34,.62,(t.r-t.b)/max(t.r,.02));
vec3 paint=${v3(W)};vec3 br=${p?'vec3(.32,.105,.064)':'paint'}*clamp(mix(1.,L/.135,.72),.34,1.75);br*=mix(vec3(.93,.98,1.05),vec3(1.07,1.0,.92),brN(q*vec2(4.6,13.3)));
vec3 mo=vec3(.36,.325,.27)*clamp(L/.40,.55,1.25);vec3 c=mix(mo,br,B);
${p?`{float w=brF(q*.62+3.),e=w+(brN(q*9.)-.5)*.16+(1.-B)*-.03;float off=smoothstep(.715,.735,e)*.8;vec3 co=paint*(1.-.10*(1.-B))*mix(1.,clamp(L/mix(.40,.135,B),.6,1.4),.22);co*=.93+.12*brN(q*2.3);c=mix(co,c*.95,off);}`:''}
${WEAR}diffuseColor.rgb*=c;}
#endif`);});MADE.set(name,m);return m;}
function cast(m){if(m.userData.es)return m;m.userData.es=1;const c=CAST[m.name];if(m.normalScale)m.normalScale.multiplyScalar(.16);m.envMapIntensity=.35;
  return hook(m,'fs'+m.name,s=>{s.fragmentShader=s.fragmentShader.replace('#include <common>','#include <common>'+HEAD).replace('#include <map_fragment>',`
#ifdef USE_MAP
{vec3 t=texture2D(map,vMapUv).rgb;${at}float L=dot(t,vec3(.30,.59,.11));vec3 c=${v3(c)}*(.88+.20*smoothstep(.02,.30,L));c*=mix(vec3(1.05,.98,.93),vec3(.95,1.0,1.04),brN(q*vec2(2.1,4.3)+40.));c*=.90+.20*brN(q*31.);${WEAR}diffuseColor.rgb*=c;}
#endif`);});}
// the material to draw instead of the model's own (or the same one, dressed); its photos are fetched when the first model that wears it is built
export function wall(m){if(!m)return m;if(m.name==='es_marble'&&!m.userData.es){m.userData.es=1;m.color.setRGB(1.42,1.42,1.46);m.envMapIntensity=.5;return m;}   // the steps are scrubbed white marble
  if(CAST[m.name])return cast(m);if(!WALL[m.name]||!m.map)return m;const b=brick(m.name);return b&&b.map?b:m;}
export const wallPhotos=parts=>{const o=[];for(const p of parts)if(p.mat&&p.mat.userData.es&&p.mat.userData.stream)o.push(...p.mat.userData.stream);return o;};
