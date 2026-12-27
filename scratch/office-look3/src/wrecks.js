// What a crash looks like (owner, 2026-12-19: "cars need to be able to collide and take damage"; rules in crashCore.js): the bodywork
// crumples where it was hit, lamps on that end go out, sparks and bits of glass fly, and a badly hurt engine smokes. The crumple is done
// in the vertex shader, in the car's own metres, so any model takes it: his car and the traffic's close-up models alike. A dented street
// car is taken out of the shared batches and drawn by itself while it's near (at most MAX of them); everything undamaged costs nothing.
import * as THREE from 'three';
import {tagWheels,isWheelMat} from './wheels.js';
const MAX=6;
const DENT=`uniform mat4 uCarI,uCarW;uniform vec4 uDent;uniform vec3 uHalf;
// folds about half a metre apart with a finer ripple: sheet metal buckles in broad creases, it doesn't turn to foil
float dn(vec3 p){return .5+.34*sin(p.x*3.1+p.y*2.3+1.7)*sin(p.y*4.1+p.z*2.2+.6)+.16*sin(p.x*6.1-p.z*4.7+p.y*5.3);}
vec3 crush(vec3 p){float L=uHalf.x,f=smoothstep(L-min(1.25,L*.5),L,p.z)*uDent.x,r=smoothstep(L-min(.95,L*.42),L,-p.z)*uDent.y,n=dn(p),hi=smoothstep(.6,1.,p.y);
  float mid=1.-smoothstep(L*.4,L*.8,abs(p.z)),l=smoothstep(uHalf.y-.35,uHalf.y,p.x)*mid*uDent.z,q=smoothstep(uHalf.y-.35,uHalf.y,-p.x)*mid*uDent.w;
  p.z+=-f*(.12+.34*n)+r*(.1+.3*n);p.y+=(f+r)*hi*(.11*sin(p.z*4.6+p.x*1.3)+.04)-(f+r)*(1.-hi)*.04*n;p.x+=(f+r)*.035*sin(p.y*5.+p.z*3.);
  p.x+=-l*(.05+.17*n)+q*(.05+.17*n);return p;}
void dentAt(inout vec3 p,inout vec3 n){mat4 A=uCarI*modelMatrix;mat4 B=inverse(A);vec3 c=(A*vec4(p,1.)).xyz,m=normalize(transpose(inverse(mat3(A)))*n),d=crush(c);
  vec3 t=normalize(abs(m.y)<.9?cross(m,vec3(0.,1.,0.)):cross(m,vec3(1.,0.,0.))),b=cross(m,t);vec3 w=cross(crush(c+t*.04)-d,crush(c+b*.04)-d);
  if(dot(w,w)>1e-12){w=normalize(w);n=normalize(mix(normalize(n),normalize(transpose(mat3(A))*w),.8));}p=(B*vec4(d,1.)).xyz;}
`;
const ROLL=`attribute vec4 aWheel;uniform vec2 uRoll;vec3 wturn(vec3 p){float c=cos(uRoll.x),s=sin(uRoll.x);p=vec3(p.x,p.y*c-p.z*s,p.y*s+p.z*c);if(aWheel.w>1.5){c=cos(uRoll.y);s=sin(uRoll.y);p=vec3(p.x*c+p.z*s,p.y,-p.x*s+p.z*c);}return p;}
`;
// a copy of a material that dents with U (one set of numbers per car); wheel = its tagged wheel vertices roll and never dent
// mud on everything but the wheels of a car he drives (mudCore.js coat): up from the sills as it thickens, thrown in gobs above that, wet and then dull
const MUDV='varying vec3 vMud;',MUDF=`varying vec3 vMud;uniform float uMud;float mdh(vec3 p){p=fract(p*.3183099+.1);p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
float mdn(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);return mix(mix(mix(mdh(i),mdh(i+vec3(1,0,0)),f.x),mix(mdh(i+vec3(0,1,0)),mdh(i+vec3(1,1,0)),f.x),f.y),mix(mix(mdh(i+vec3(0,0,1)),mdh(i+vec3(1,0,1)),f.x),mix(mdh(i+vec3(0,1,1)),mdh(i+vec3(1,1,1)),f.x),f.y),f.z);}
float mdK;`;
export function dentMat(src,U,wheel=false,mud=false){const m=src.clone();m.name=src.name;const old=src.onBeforeCompile,key=src.customProgramCacheKey.call(src);m.onBeforeCompile=function(s,r){if(old)old.call(src,s,r);Object.assign(s.uniforms,U);
    s.vertexShader=s.vertexShader.replace('#include <common>','#include <common>\n'+DENT+(wheel?ROLL:''))
      .replace('#include <beginnormal_vertex>',`#include <beginnormal_vertex>\n  vec3 dentP=position;${wheel?'if(aWheel.w>.5){objectNormal=wturn(objectNormal);dentP=aWheel.xyz+wturn(position-aWheel.xyz);}else ':''}if(dot(uDent,uDent)>0.)dentAt(dentP,objectNormal);`)
      .replace('#include <begin_vertex>','#include <begin_vertex>\n  transformed=dentP;'+(mud?'vMud=(uCarI*modelMatrix*vec4(position,1.)).xyz;':''));
    if(mud){s.vertexShader=MUDV+'\n'+s.vertexShader;s.fragmentShader=s.fragmentShader.replace('#include <common>','#include <common>\n'+MUDF).replace('#include <color_fragment>',`#include <color_fragment>
  mdK=0.;if(uMud>.01){float a=mdn(vMud*3.3),b=mdn(vMud*11.),c=mdn(vMud*33.),h=vMud.y-.15*(a-.5)-.10*b;mdK=1.-smoothstep(.12+.62*uMud,.42+.95*uMud,h);mdK=smoothstep(.12,.55,mdK*(.55+.7*b)+.25*(c-.5)*step(.02,mdK));
   mdK=max(mdK,smoothstep(.80-.16*uMud,.86-.16*uMud,mdn(vMud*vec3(15.,15.,8.)+7.)*(1.-.30*vMud.y))*smoothstep(.15,.6,uMud));mdK*=smoothstep(0.,.12,uMud);diffuseColor.rgb=mix(diffuseColor.rgb,mix(vec3(.105,.066,.038),vec3(.235,.165,.105),c*.6+a*.4),mdK);diffuseColor.a=mix(diffuseColor.a,1.,mdK*.92);}`)
      .replace('#include <roughnessmap_fragment>','#include <roughnessmap_fragment>\n  roughnessFactor=mix(roughnessFactor,.72,mdK);').replace('#include <metalnessmap_fragment>','#include <metalnessmap_fragment>\n  metalnessFactor*=1.-mdK;').replace('#include <emissivemap_fragment>','#include <emissivemap_fragment>\n  totalEmissiveRadiance*=1.-.8*mdK;')
      .replace('#include <lights_physical_fragment>','#include <lights_physical_fragment>\n#ifdef USE_CLEARCOAT\n  material.clearcoat*=1.-mdK;\n#endif');}};
  m.customProgramCacheKey=()=>'dent|'+(wheel?1:0)+(mud?'m':'')+key;return m;}
export const dentUniforms=(hl=2.1,hw=.95)=>({uCarI:{value:new THREE.Matrix4()},uCarW:{value:new THREE.Matrix4()},uDent:{value:new THREE.Vector4()},uHalf:{value:new THREE.Vector3(hl,hw,0)},uRoll:{value:new THREE.Vector2()},uMud:{value:0}});
export function setDent(U,world,dmg,roll=0,steer=0){U.uCarW.value.copy(world);U.uCarI.value.copy(world).invert();const d=dmg?dmg.d:null;d?U.uDent.value.set(d[0],d[1],d[2],d[3]):U.uDent.value.set(0,0,0,0);U.uRoll.value.set(roll,steer);}

function puffTex(){const c=document.createElement('canvas');c.width=c.height=128;const x=c.getContext('2d');
  for(let i=0;i<26;i++){const a=i*2.4,r=34*Math.sqrt(i/26),px=64+Math.cos(a)*r,py=64+Math.sin(a)*r,s=16+((i*37)%14),g=x.createRadialGradient(px,py,0,px,py,s);g.addColorStop(0,'rgba(255,255,255,.2)');g.addColorStop(1,'rgba(255,255,255,0)');x.fillStyle=g;x.fillRect(0,0,128,128);}
  const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;return t;}
const gone=W=>!!W.off;
export class Wrecks{
  // h: {scene, groundY, catalog (VEH_GLB), parts(type) -> close-up parts or null, pal(c), warm, lamp: {name: key}}
  constructor(h){this.h=h;this.g=new THREE.Group();this.g.name='wrecks';this.g.userData.areaShared=true;h.scene.add(this.g);this.by=new Map();this.puffs=[];this.bits=null;this.smokeT=0;}
  make(c,parts){const gl=this.h.catalog[c.type],U=dentUniforms(gl.size[2]/2,gl.size[0]/2),g=new THREE.Group();g.matrixAutoUpdate=false;g.visible=false;const pal=this.h.pal(c),W={g,U,type:c.type,mats:[],lamps:[],ready:false};
    for(const p of parts){const wheel=isWheelMat(p.mat.name)&&(p.geo.attributes.aWheel?true:tagWheels(p.geo,p.local,gl.axles,{name:p.mat.name,bike:/bike/.test(gl.family)})>0);
      const m=dentMat(p.mat,U,wheel),col=pal[p.key];if(col&&m.color)m.color.multiply(col);if(p.mat.name==='lamp_tail'||p.mat.name==='lamp_head')W.lamps.push({m,tail:p.mat.name==='lamp_tail'});W.mats.push(m);
      const o=new THREE.Mesh(p.geo,m);o.matrixAutoUpdate=false;o.matrix.copy(p.local);o.castShadow=false;o.receiveShadow=true;o.frustumCulled=false;o.userData.noMerge=true;o.userData.rider=/^(rider|helmet|visor)/.test(p.mat.name);g.add(o);}
    this.by.set(c,W);const put=()=>{if(this.by.get(c)===W){this.g.add(g);W.ready=true;}};const w=this.h.warm&&this.h.warm(g.children.slice());if(w)Promise.resolve(w).then(put,put);else put();return W;}
  drop(c){const W=this.by.get(c);if(!W)return;W.g.removeFromParent();for(const m of W.mats)m.dispose();this.by.delete(c);c.wreckOn=false;}
  // each picture, before the traffic is drawn: which dented cars draw themselves (c.wreckOn), and where
  update(all,cam,night=0,blink=false){const want=all.filter(c=>(c.dmg||c.opens)&&c.near).sort((a,b)=>!a.opens!==!b.opens?(a.opens?-1:1):cam?Math.hypot(a.x-cam[0],a.z-cam[1])-Math.hypot(b.x-cam[0],b.z-cam[1]):0).slice(0,MAX),keep=new Set(want);
    for(const c of [...this.by.keys()])if(!keep.has(c)||this.by.get(c).type!==c.type)this.drop(c);
    for(const c of want){let W=this.by.get(c);if(!W){const parts=this.h.parts(c.type);if(!parts)continue;W=this.make(c,parts);}
      c.wreckOn=W.ready;W.g.visible=W.ready&&(c.vis!==false||!!c.opens);if(!W.g.visible)continue;{const o1=!!(c.down||c.empty);if(gone(W)!==o1){W.off=o1;for(const o of W.g.children)if(o.userData.rider)o.visible=!o1;}}W.g.matrix.copy(c.m);W.g.matrixWorldNeedsUpdate=true;setDent(W.U,c.m,c.dmg,c.roll||0,c.steer||0);
      const hd=c.dmg?c.dmg.d:[0,0];for(const L of W.lamps)L.m.emissiveIntensity=L.tail?(hd[1]>.55?0:14*(c.brake||(c.hazard&&blink)?1:.06+night*.3)):(hd[0]>.45?0:6*(.02+night*.9));}}
  // ---- sparks, glass, smoke
  burst(x,y,z,v){const N=160;if(!this.bits){const geo=new THREE.BufferGeometry(),P=new THREE.BufferAttribute(new Float32Array(N*3).fill(-999),3),C=new THREE.BufferAttribute(new Float32Array(N*3),3);geo.setAttribute('position',P);geo.setAttribute('color',C);
      const m=new THREE.Points(geo,new THREE.PointsMaterial({size:.055,vertexColors:true,transparent:true,depthWrite:false}));m.frustumCulled=false;m.userData.noMerge=true;this.g.add(m);this.bits={m,P,C,next:0,live:new Map(),N};}
    const b=this.bits,n=Math.min(60,Math.round(8+v*3));for(let i=0;i<n;i++){const q=b.next++%b.N,a=Math.random()*6.283,s=(.8+Math.random()*2.2)*(1+v*.12),spark=Math.random()<.45;
      b.live.set(q,{x,y:y+Math.random()*.3,z,vx:Math.cos(a)*s,vy:1+Math.random()*(2+v*.12),vz:Math.sin(a)*s,t:spark?.35+Math.random()*.4:1.6+Math.random()*1.6,spark});
      spark?b.C.setXYZ(q,4,2.1,.6):b.C.setXYZ(q,.62,.72,.76);}b.C.needsUpdate=true;}
  puff(x,y,z,dark){let s=this.puffs.find(s=>!s.visible);if(!s){if(this.puffs.length>=30)return;this.tex=this.tex||puffTex();s=new THREE.Sprite(new THREE.SpriteMaterial({map:this.tex,transparent:true,depthWrite:false}));this.g.add(s);this.puffs.push(s);}
    s.visible=true;s.position.set(x+(Math.random()-.5)*.5,y,z+(Math.random()-.5)*.5);s.material.color.setScalar(dark?.07:.55);s.material.rotation=Math.random()*6.28;s.userData={t:0,life:2.2+Math.random()*1.2,k:dark?.75:.4};}
  // hurt: [{x,z,yaw,hl,dmg}] cars near the camera. Light steam under 45% health, dark smoke under 20%
  effects(dt,hurt){this.smokeT-=dt;if(this.smokeT<=0){this.smokeT=.16;for(const c of hurt)if(c.dmg&&c.dmg.hp<45)this.puff(c.x+Math.sin(c.yaw)*c.hl*.65,this.h.groundY(c.x,c.z)+.95,c.z+Math.cos(c.yaw)*c.hl*.65,c.dmg.hp<20);}
    for(const s of this.puffs){if(!s.visible)continue;const u=s.userData;u.t+=dt;const k=u.t/u.life;if(k>=1){s.visible=false;continue;}s.position.y+=dt*(1.1-.5*k);s.position.x+=dt*.25;s.scale.setScalar(.45+2*k);s.material.opacity=u.k*Math.min(1,k*6)*(1-k);}
    const b=this.bits;if(b&&b.live.size){for(const [q,p] of b.live){p.t-=dt;if(p.t<=0){b.live.delete(q);b.P.setXYZ(q,0,-999,0);continue;}p.vy-=9.8*dt;p.x+=p.vx*dt;p.z+=p.vz*dt;p.y+=p.vy*dt;const g=this.h.groundY(p.x,p.z)+.02;if(p.y<g){p.y=g;p.vy*=-.25;p.vx*=.5;p.vz*=.5;}b.P.setXYZ(q,p.x,p.y,p.z);}b.P.needsUpdate=true;b.m.visible=true;}else if(b)b.m.visible=false;}
  stats(){return {wrecks:this.by.size,shown:[...this.by.values()].filter(w=>w.g.visible).length,puffs:this.puffs.filter(s=>s.visible).length,bits:this.bits?this.bits.live.size:0};}
}
