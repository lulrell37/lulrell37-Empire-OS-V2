// The light of the real-look street after dark: its lamps, wall lights, shop windows and signs, worked out where each point stands
// (owner's street, 2026-12-25: the lamps glowed but the stone, the paving and the leaves beside them stayed black). Only the materials
// handed to rsLight() carry it, only near this block, only at night: elsewhere the loop is never entered.
import * as THREE from 'three';
const L=[],add=(x,y,z,c,i,r)=>L.push({p:[x,y,z],c,i,r}),WARM=[1,.70,.40],SHOP=[1,.84,.62],SPOT=[1,.74,.44];
for(const [x,z] of [[93.5,-86.4],[93.5,-67.2],[106.5,-83.6],[106.5,-63.6],[106.5,-57.2]])add(x,3.95,z,WARM,46,17);
for(const z of [-82.82,-77.91,-73,-68.09,-63.18])add(111.9,3.5,z,SHOP,z===-73?26:34,8.5);
for(const z of [-83.55,-79.8,-70.2,-66.45])add(91.7,2.6,z,SHOP,7,5);
add(91.6,3.5,-75,SHOP,9,6);add(109.3,3.3,-73,SHOP,9,5.5);
for(let k=0;k<6;k++)add(109.95,3.35,-85.275+k*4.91,SPOT,3.2,4.2);
for(const u of [-10.35,-6.75,-2.85,2.85,6.75,10.35])add(91.45,3.2,-75-u,SPOT,3.2,4.2);
const N=L.length,U={rsK:{value:0},rsP:{value:L.map(l=>new THREE.Vector4(...l.p,l.r))},rsC:{value:L.map(l=>new THREE.Vector3(...l.c).multiplyScalar(l.i))}};
const BOX=[84,-104,124,-46];let night=0,near=false;
const set=()=>{U.rsK.value=near&&night>.02?night:0;};
export function rsNight(k){night=k;set();}
export function rsNear(x,z){const n=x>BOX[0]-70&&x<BOX[2]+70&&z>BOX[1]-70&&z<BOX[3]+70;if(n!==near){near=n;set();}}
// a whole figure standing here (people): each of its materials, once
export function rsLightAll(o){o.traverse(q=>{if(q.material)for(const m of [].concat(q.material))rsLight(m);});}
export const rsHere=(x,z)=>x>BOX[0]-6&&x<BOX[2]+6&&z>BOX[1]-6&&z<BOX[3]+6;
export function rsLight(m){if(!m||m.userData.rsLight===m.uuid||!m.isMeshStandardMaterial)return m;m.userData.rsLight=m.uuid;const was=m.onBeforeCompile,key=m.customProgramCacheKey.bind(m);
  m.onBeforeCompile=(s,r)=>{if(was)was.call(m,s,r);Object.assign(s.uniforms,U);
    s.fragmentShader=s.fragmentShader.replace('#include <common>',`#include <common>
uniform float rsK;uniform vec4 rsP[${N}];uniform vec3 rsC[${N}];`).replace('#include <lights_fragment_begin>',`#include <lights_fragment_begin>
{if(rsK>0.){vec3 wq=(inverse(viewMatrix)*vec4(geometryPosition,1.)).xyz;if(wq.x>${BOX[0]}.&&wq.x<${BOX[2]}.&&wq.z>${BOX[1]}.&&wq.z<${BOX[3]}.){IncidentLight rl;rl.visible=true;
for(int i=0;i<${N};i++){vec3 d=rsP[i].xyz-wq;float q=dot(d,d),R=rsP[i].w;if(q<R*R){float w=1.-q/(R*R);rl.direction=normalize((viewMatrix*vec4(d,0.)).xyz);rl.color=rsC[i]*(rsK*w*w/(q+.35));
RE_Direct(rl,geometryPosition,geometryNormal,geometryViewDir,geometryClearcoatNormal,material,reflectedLight);
// what the paving and the walls throw back: a face turned from the lamp is dim, not blue
reflectedLight.indirectDiffuse+=rl.color*material.diffuseColor*.045;}}}}}`);};
  m.customProgramCacheKey=()=>key()+'|rsl';m.needsUpdate=true;return m;}
