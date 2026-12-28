// What people wear is as big on the graphics chip as it can be seen, and no bigger (2026-12-26, "games just crashed tablet and its still laggy"): somebody's skin is six pictures, up to 4096 across,
// some 100 MB packed, and all of it was up for everyone about, across the street too. The chip itself reads the small copies inside each picture from there (its mip levels), so the big ones can
// stay off it until somebody is near: all of it within ARM of the camera, half size to ROOM, 1024 beyond. The picture on the screen is the same one.
import * as THREE from 'three';
import {photo,wear,back} from './ktx.js';
export const ARM=3.2,ROOM=9,SMALL=1024;const L=new Set(),people=new Set();export const nearStats={swaps:0,saved:0,failed:0};
export const live=h=>people.add(h),gone=h=>people.delete(h);
const cut=(d,n)=>({mipmaps:d.mipmaps.slice(n),format:d.format,type:d.type,width:Math.max(1,d.width>>n),height:Math.max(1,d.height>>n),u:d.u,skin:d.skin,skip:n});
// a packed picture of 2048 or more: it starts at half and is made bigger or smaller by who is wearing it
export function near(t,d){if(d&&d.skip){const n=d.skip,e={t,n,at:n,busy:false,D:[]};d.keep=true;e.D[n]=d;
    for(let i=0;i<n;i++){const k=n-i,w=d.width<<k,h=d.height<<k,m=[];for(let a=w,b=h;;a>>=1,b>>=1){m.push({data:null,width:Math.max(1,a),height:Math.max(1,b)});if(a<=1&&b<=1)break;}e.D[i]={mipmaps:m,format:d.format,type:d.type,width:w,height:h,u:d.u,skin:true,skip:i,gone:true};}
    t.userData.near=e;L.add(e);return t;}
  if(!d||Math.max(d.width,d.height)<=SMALL||d.mipmaps.length<4)return t;let n=0;while(Math.max(d.width,d.height)>>n>SMALL)n++;const low=cut(d,n);low.keep=true;low.mipmaps=low.mipmaps.map(m=>({data:m.data.slice(),width:m.width,height:m.height}));
  const e={t,n,at:0,busy:false,D:[]};e.D[n]=low;for(let i=0;i<n;i++)e.D[i]=i?cut(d,i):d;
  // each size holds its own list, so one can let its data go and fetch it again without the other
  for(let i=1;i<n;i++)e.D[i].mipmaps=e.D[i].mipmaps.map(m=>({data:m.data,width:m.width,height:m.height}));d.at=0;t.userData.near=e;put(e,Math.min(1,n));if(n>1)drop(d);L.add(e);return t;}
const drop=d=>{for(const m of d.mipmaps)m.data=null;d.gone=true;};
function put(e,i){const {t}=e,d=e.D[i],small=t.userData.small;t.dispose();t.source=new THREE.Source(photo(d));wear(t,d);if(small)t.userData.small=small;e.at=i;t.needsUpdate=true;}
const bytes=(d,i)=>d.D[i].mipmaps.reduce((a,m)=>a+Math.ceil(m.width/4)*Math.ceil(m.height/4)*16,0)/1e6;
const size=(i,n)=>Math.min(i,n);
function worn(h,f){for(const m of h.own)for(const M of Array.isArray(m.material)?m.material:[m.material]){if(!M)continue;for(const k in M){const t=M[k];if(t&&t.isTexture&&t.userData.near)f(t.userData.near);}const U=M.userData&&M.userData.U;if(U)for(const k in U){const t=U[k]&&U[k].value;if(t&&t.isTexture&&t.userData.near)f(t.userData.near);}}}
// does anybody about still wear t? If not it is taken off the list here and may leave memory (human.js)
export function letGo(t){for(const h of people)for(const m of h.own)for(const M of [m.material,m.customDepthMaterial].flat()){if(!M)continue;for(const k in M)if(M[k]===t)return false;const U=M.userData&&M.userData.U;if(U)for(const k in U)if(U[k]&&U[k].value===t)return false;}
  const e=t.userData.near;if(e){if(e.busy)return false;L.delete(e);}return true;}
const p=new THREE.Vector3(),c=new THREE.Vector3();
// a few times a second: who is how near. close: bodies in a picture of their own (Create-A-Sim), always all of it
export function nearTick(camera,scene,close=[]){if(!L.size)return;c.setFromMatrixPosition(camera.matrixWorld);const zoom=Math.min(1,Math.tan(camera.fov*Math.PI/360)/.49)/(camera.zoom||1),want=new Map();
  for(const h of people){let far=Infinity;if(close.includes(h))far=0;else{let q=h.root,on=true;while(q){if(!q.visible){on=false;break;}if(!q.parent)break;q=q.parent;}if(on&&q===scene){p.setFromMatrixPosition(h.root.matrixWorld);p.y+=1;far=p.distanceTo(c)*zoom;}}
    worn(h,e=>{const w=want.get(e);if(w===undefined||far<w)want.set(e,far);});}
  // one picture a time, the nearest first; it keeps the one it has until the other is all there
  // of what is equally near the colour comes first, then the relief
  nearStats.owed=0;let best=null;for(const e of L){if(e.busy){nearStats.owed=1;return;}const far=want.get(e);if(far===undefined&&!want.size)continue;const f=far===undefined?Infinity:far,k=e.at===0?1.25:1,k1=e.at<=1?1.25:1,i=size(f<ARM*k?0:f<ROOM*k1?1:9,e.n);const g=f+(e.t.colorSpace===THREE.SRGBColorSpace?0:.01);if(i!==e.at&&(!best||g<best.f))best={e,i,f:g};}
  if(!best)return;nearStats.owed=1;const {e,i}=best,d=e.D[i];const go=()=>{const was=bytes(e,e.at),o=e.D[e.at];put(e,i);if(!o.keep&&!o.busy&&o!==e.D[i])drop(o);nearStats.swaps++;nearStats.saved=+(nearStats.saved+was-bytes(e,i)).toFixed(1);};
  const w=d.keep?null:back(d);if(!w){if(d.gone){nearStats.failed++;return;}go();return;}e.busy=true;w.then(()=>{e.busy=false;if(!d.gone){go();nearTick(camera,scene,close);}else nearStats.failed++;},()=>{e.busy=false;nearStats.failed++;});}
export const nearLook=()=>{const o={n:L.size,people:people.size,mb:0,full:0,...nearStats};for(const e of L){o.mb+=bytes(e,e.at);o.full+=bytes(e,0);}o.mb|=0;o.full|=0;return o;};
