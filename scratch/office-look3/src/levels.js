// Which copies are drawn in full, as their far model, as their speck (the _tiny.glb that bake-tiny.mjs makes from the far one) and not at all
// (owner, 2026-12-25: "do everything possible there is to do for lag"). Street furniture, neon and the marina: 3,000 triangles for a street lamp
// 400 m away, 28,000 for a boat, whole harbours and avenues of them in one look.
import {url} from './stream.js';
export const tinyUrl=gl=>{const u=gl.lod.replace(/_lod\.glb$/,'_tiny.glb');return u!==gl.lod&&url(u)?u:null;};
export function levels(vis,cam,{near,tiny=1e9,max=1e9}){const o={near:[],far:[],tiny:[]};if(!cam){o.far=vis;return o;}
  for(const it of vis){const d=Math.hypot(it.x-cam[0],it.z-cam[1]);if(d<near)o.near.push(it);else if(d<tiny)o.far.push(it);else if(d<max)o.tiny.push(it);}return o;}
// a kind that isn't loaded yet is drawn as the next one that is
export function ready(o,d){if(!d.near&&o.near.length){o.far=o.far.concat(o.near);o.near=[];}if(!d.tiny&&o.tiny.length){o.far=o.far.concat(o.tiny);o.tiny=[];}return o;}
