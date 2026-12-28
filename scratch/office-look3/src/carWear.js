// Old cars look their age (owner, 2026-12-27, the car plan: "wear on old ones"): road dirt thrown up the sills and behind the wheels, clear coat gone
// chalky on the roof and hood, rust along the sills and round the arches. Drawn by the paint itself, no extra pictures and no extra mesh. How much is by
// model (WEAR, 0..1); which patch where, and a little more or less of it, is by each car's own colour, so two of a kind never match.
import * as THREE from 'three';
export const WEAR={mainstay:.95,vireo:.8,pico:.45,hachi:.35,k3evo:.3,k3s:.4,brougham:.4,montclair:.3,homestead66:.7,metro:.35,courier:.5,hauler:.4,civitas:.2,mirage:.25,altis:.2,homestead:.35,cab:.45,boxer:.6,bastion:.35};
// everything on the road carries a little dust; a showroom car (h_) only what its age gave it
export const wearOf=id=>{const w=WEAR[String(id).slice(2)]||0;return String(id)[0]==='h'?w*.55:Math.max(.12,w);};
const FN=`varying vec3 vWp;varying vec3 vWn;uniform vec4 uWax;uniform float uWear;
float wh(vec3 p){p=fract(p*.3183099+.1);p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
float wn(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);return mix(mix(mix(wh(i),wh(i+vec3(1,0,0)),f.x),mix(wh(i+vec3(0,1,0)),wh(i+vec3(1,1,0)),f.x),f.y),mix(mix(wh(i+vec3(0,0,1)),wh(i+vec3(1,0,1)),f.x),mix(wh(i+vec3(0,1,1)),wh(i+vec3(1,1,1)),f.x),f.y),f.z);}
float wRust,wDust,wChalk;`;
const BODY=`{float sd=fract(dot(diffuseColor.rgb,vec3(17.13,31.7,53.9)));vec3 q=vWp+sd*37.;float a=uWear*(.7+.6*sd);
  float n1=wn(q*3.1),n2=wn(q*9.),n3=wn(q*31.),f=n1*.5+n2*.32+n3*.18;
  float arch=1.;arch=min(abs(distance(vWp.yz,vec2(uWax.y,uWax.x))-uWax.y*1.2),abs(distance(vWp.yz,vec2(uWax.w,uWax.z))-uWax.w*1.2));
  float low=1.-smoothstep(.2,.62,vWp.y),near=max(low*.9,(1.-smoothstep(.0,.13,arch))*step(vWp.y,uWax.y*2.5));
  wRust=smoothstep(0.,.07,f-(1.02-.42*near-.17*a))*smoothstep(.25,.5,a);
  float behind=max(smoothstep(.55,.0,abs(vWp.z-(uWax.x-uWax.y*1.5))),smoothstep(.55,.0,abs(vWp.z-(uWax.z-uWax.w*1.5))));
  wDust=clamp((1.-smoothstep(.12,.55+.3*behind,vWp.y-.16*n1))*(.35+.75*a)*(.55+.6*n2),0.,.85);
  wChalk=smoothstep(.55,.95,vWn.y)*smoothstep(.3,.62,n1*.7+n2*.3)*smoothstep(.3,.9,a)*.75;
  float g=dot(diffuseColor.rgb,vec3(.3,.59,.11));
  diffuseColor.rgb=mix(diffuseColor.rgb,mix(vec3(g),diffuseColor.rgb,.55)*1.12+.05,wChalk);
  diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.23,.185,.135)*(.8+.4*n3),wDust*.8);
  diffuseColor.rgb=mix(diffuseColor.rgb,mix(vec3(.085,.032,.014),vec3(.30,.115,.035),n3)*(.6+.8*n2),wRust);}`;
export function wearMat(src,id,axles,local){const w=wearOf(id);if(!w||!axles||axles.length<2)return src;const m=src.clone();m.name=src.name;const old=src.onBeforeCompile,key=src.customProgramCacheKey.call(src);
  const U={uWear:{value:w},uWax:{value:new THREE.Vector4(axles[0][1],axles[0][2],axles[1][1],axles[1][2])},uWloc:{value:(local||new THREE.Matrix4()).clone()}};m.userData={...src.userData,wear:w};
  m.onBeforeCompile=function(s,r){if(old)old.call(src,s,r);Object.assign(s.uniforms,U);
    s.vertexShader=s.vertexShader.replace('#include <common>','#include <common>\nvarying vec3 vWp;varying vec3 vWn;uniform mat4 uWloc;').replace('#include <begin_vertex>','#include <begin_vertex>\n  vWp=(uWloc*vec4(position,1.)).xyz;vWn=normalize(mat3(uWloc)*normal);');
    s.fragmentShader=s.fragmentShader.replace('#include <common>','#include <common>\n'+FN).replace('#include <color_fragment>','#include <color_fragment>\n'+BODY)
      .replace('#include <roughnessmap_fragment>','#include <roughnessmap_fragment>\n  roughnessFactor=mix(mix(mix(roughnessFactor,.62,wChalk),.85,wDust),.95,wRust);')
      .replace('#include <metalnessmap_fragment>','#include <metalnessmap_fragment>\n  metalnessFactor*=1.-max(wRust,wDust);')
      .replace('#include <lights_physical_fragment>','#include <lights_physical_fragment>\n#ifdef USE_CLEARCOAT\n  material.clearcoat*=1.-max(max(wRust,wDust),wChalk*.8);\n#endif');};
  m.customProgramCacheKey=()=>'wear|'+key;return m;}
// a copy that keeps the wear (three's own clone() leaves a material's shader changes behind)
export function copyMat(m){const c=m.clone();c.onBeforeCompile=m.onBeforeCompile;c.customProgramCacheKey=m.customProgramCacheKey;return c;}
// paint is on the outside only: through a window the inside of a door, a pillar or the roof is dark trim, not the body's colour
export function darkInside(m){if(m.userData.darkIn)return m;m.userData.darkIn=true;const old=m.onBeforeCompile,key=m.customProgramCacheKey.call(m);m.onBeforeCompile=function(s,r){if(old)old.call(m,s,r);s.fragmentShader=s.fragmentShader.replace('#include <color_fragment>','#include <color_fragment>\n  if(!gl_FrontFacing)diffuseColor.rgb=vec3(.018,.018,.02);');};m.customProgramCacheKey=()=>key+'|in';return m;}
