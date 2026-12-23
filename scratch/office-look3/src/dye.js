// Any piece in another colour (owner, 2026-12-22: build mode "design (every finish of a piece)"). The cloth, leather, paint or wood that covers most of the
// piece takes the colour; its weave, grain and shading stay, taken from its own photo. Metal, glass and lights keep theirs. Every copy in one colour shares a material.
import * as THREE from 'three';import {cutaway} from './textures.js';
export const DYES=[['#f3efe6','Ivory'],['#cdbfa8','Sand'],['#a07a55','Camel'],['#6b4a32','Walnut'],['#3a2a22','Espresso'],['#9a9da1','Dove grey'],['#4b5056','Slate'],['#1b1c1f','Black'],['#8d1f26','Red'],['#5a1a2a','Burgundy'],['#c76b3f','Terracotta'],['#d9a93a','Mustard'],['#7d8f6a','Sage'],['#24503c','Emerald'],['#2f6f7a','Teal'],['#8fb0cc','Sky'],['#274b86','Royal blue'],['#1c2740','Navy'],['#6d4a86','Plum'],['#dba0a8','Blush']];
const made=new Map(),mean=new Map(),pick=new Map();
// how bright a photo is on average (0..1, linear)
function bright(tx){const im=tx&&tx.image;if(!im)return 1;if(mean.has(tx.uuid))return mean.get(tx.uuid);let v=.4;try{const c=document.createElement('canvas');c.width=c.height=16;const g=c.getContext('2d',{willReadFrequently:true});g.drawImage(im,0,0,16,16);const d=g.getImageData(0,0,16,16).data;let s=0,n=0;const L=q=>{q/=255;return q<=.04045?q/12.92:((q+.055)/1.055)**2.4;};
    for(let i=0;i<d.length;i+=4)if(d[i+3]>120){s+=.2126*L(d[i])+.7152*L(d[i+1])+.0722*L(d[i+2]);n++;}if(n)v=s/n;}catch(_){}mean.set(tx.uuid,v);return v;}
// the material names that cover the piece: the biggest, by area (metal, glass and lights left out)
function main(root,key){const A=new Map(),a=new THREE.Vector3(),b=new THREE.Vector3(),c=new THREE.Vector3();root.updateMatrixWorld(true);root.traverse(o=>{if(!o.isMesh||!o.geometry.attributes.position)return;const P=o.geometry.attributes.position,I=o.geometry.index,ms=[].concat(o.material),G=o.geometry.groups.length&&ms.length>1?o.geometry.groups:[{start:0,count:I?I.count:P.count,materialIndex:0}],step=Math.max(1,Math.floor((I?I.count:P.count)/9000))*3;
    for(const g of G){const m=ms[g.materialIndex||0];if(!m||m.transparent||m.transmission>0||(m.metalness>.6&&!m.metalnessMap)||(m.emissive&&m.emissive.getHex()&&m.emissiveIntensity>0&&!m.map))continue;let s=0;for(let i=g.start;i+2<g.start+g.count;i+=step){const v=k=>I?I.getX(k):k;a.fromBufferAttribute(P,v(i));b.fromBufferAttribute(P,v(i+1)).sub(a);c.fromBufferAttribute(P,v(i+2)).sub(a);s+=b.cross(c).length();}
      A.set(m.name,(A.get(m.name)||0)+s*step/3*o.matrixWorld.getMaxScaleOnAxis()**2);}});
  let n=null,t=0;for(const [k,s] of A)if(s>t){n=k;t=s;}return n;}
function dyed(m,hex){const k=m.uuid+hex;let n=made.get(k);if(n)return n;n=m.clone();n.userData={...m.userData};cutaway(n,{[m.userData.cutaway==='cut'?'x':m.userData.cutaway||'prop']:true});
  if(n.sheen>0){n.sheen*=.35;n.sheenColor=new THREE.Color(hex);}   // cloth's pale sheen would wash a dark colour out
  const c0=m.color||new THREE.Color(1,1,1),l=Math.max(.012,bright(m.map)*(.2126*c0.r+.7152*c0.g+.0722*c0.b)),U={dyeC:{value:new THREE.Color(hex)},dyeL:{value:l}},was=n.onBeforeCompile,key=n.customProgramCacheKey();
  n.onBeforeCompile=(sh,r)=>{was(sh,r);Object.assign(sh.uniforms,U);sh.fragmentShader=sh.fragmentShader.replace('#include <common>','#include <common>\nuniform vec3 dyeC;uniform float dyeL;').replace('#include <color_fragment>','#include <color_fragment>\n{float dl=dot(diffuseColor.rgb,vec3(.2126,.7152,.0722))/dyeL;diffuseColor.rgb=min(vec3(1.),dyeC*mix(1.,clamp(dl,.2,2.2),.75));}');};
  n.customProgramCacheKey=()=>key+'+dye';made.set(k,n);return n;}
// dye(root, key, hex|null): root = a copy of the piece (light or full); null = its own colour again
export function dye(root,key,hex){if(!root)return;root.traverse(o=>{if(o.isMesh&&o.userData.plain)o.material=o.userData.plain;});if(!hex)return;let n=pick.get(key);if(n===undefined)pick.set(key,n=main(root,key));if(n==null)return;
  root.traverse(o=>{if(!o.isMesh)return;const ms=[].concat(o.material);if(!ms.some(m=>m.name===n))return;o.userData.plain=o.material;const out=ms.map(m=>m.name===n?dyed(m,hex):m);o.material=Array.isArray(o.material)?out:out[0];});}
