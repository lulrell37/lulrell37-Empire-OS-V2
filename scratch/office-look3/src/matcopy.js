// Copying a material, without turning its pictures into files (2026-12-27, the hitches). three copies a material's userData by writing it out as text and reading it back; ours keep pictures in
// there, and writing a picture out as text packs the whole of it as a PNG: 40 to 190 ms, thrown away at once, every time somebody on the street came close or walked off. Here a picture (or a
// material, or a mesh) in userData is simply shared by the copy; everything else is copied as before.
import * as THREE from 'three';
export function copyData(v){if(v===null||typeof v==='number'&&!Number.isFinite(v))return null;if(typeof v!=='object')return typeof v==='function'||typeof v==='symbol'?undefined:v;
  if(v.isTexture||v.isMaterial||v.isObject3D||v.isBufferGeometry)return v;if(Array.isArray(v))return v.map(q=>{const c=copyData(q);return c===undefined?null:c;});
  if(typeof v.toJSON==='function')return JSON.parse(JSON.stringify(v));const o={};for(const k of Object.keys(v)){const c=copyData(v[k]);if(c!==undefined)o[k]=c;}return o;}
const M=THREE.Material.prototype,copy=M.copy;
if(!M._plainCopy){M._plainCopy=true;M.copy=function(from){const u=from.userData;from.userData={};try{copy.call(this,from);}finally{from.userData=u;}this.userData=copyData(u);return this;};}
