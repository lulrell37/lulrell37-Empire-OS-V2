// The one circle for everything that stands in copies (centre.js; owner, 2026-12-27: "There is one vircle. if its in the circle it loads if it isnt it doesnt"): which copies are drawn in full and
// which as their simpler version, the full model loading when the first copy comes inside, nearest to him first, and leaving memory when the last one is outside.
import {url} from './stream.js';import {unloadParts} from './homeModels.js';import {CIRCLE,HIM,LEAST,near,edgeOf} from './centre.js';
export const tinyUrl=gl=>{const u=gl.lod.replace(/_lod\.glb$/,'_tiny.glb');return u!==gl.lod&&url(u)?u:null;};
export const simpler=gl=>LEAST&&tinyUrl(gl)||gl.lod;
// how long each thing took from entering the circle to standing there in full: [kind, id, ms, metres he covered], ms below 0 = it was outside again before it was there (test-drive-circle.mjs reads it)
export const TOOK=[],ASKED=new Set();
// how many things inside the circle still stand there as their simpler version (a thing nobody asked about for a second and a half has gone, or its file never came)
export function notFull(){const t=performance.now();let n=0;for(const it of ASKED){if(!it._ask||t-it._ask[3]>1500)ASKED.delete(it);else n++;}return n;}
export function waited(it,inside,shown,kind,id){if(!inside){if(it._ask){took(it,kind,id,-1);it._ask=null;}return;}if(!shown){if(!it._ask){it._ask=[performance.now(),HIM.x,HIM.z];ASKED.add(it);}it._ask[3]=performance.now();return;}if(it._ask){took(it,kind,id,1);it._ask=null;}}
const took=(it,kind,id,k)=>{if(TOOK.length<9000)TOOK.push([kind,id,k*Math.max(1,Math.round(performance.now()-it._ask[0])),+Math.hypot(HIM.x-it._ask[1],HIM.z-it._ask[2]).toFixed(1)]);};
export function levels(vis,cam,gl,d,id,kind='kit'){const o={near:[],far:[],want:false};if(!cam){o.far=vis;return o;}for(const it of vis){const i=near(it,gl,cam[0],cam[1]);if(i)o.want=true;waited(it,i,!!d.near,kind,id);(i&&d.near?o.near:o.far).push(it);}return o;}
// ---- full models load a few at a time, the nearest to him first
// LOADS: [ms in line, ms being read in and unpacked] of each (test-drive-circle.mjs)
export const LOADS=[];const Q=[],LANES=12;let on=0,soon=false;
// dist: how far off it is now, asked when its turn comes (he may have left it behind by then: null); load: () => a promise
export function full(dist,load){return new Promise((ok,no)=>{Q.push({dist,load,ok,no,t:performance.now()});if(!soon){soon=true;queueMicrotask(pump);}});}
// the simpler versions of all that stands further off come behind them, a few at a time: 1,150 files were asked for at once when the game opened, ahead of what he stands in front of
const FAR=[];export function further(load){return new Promise((ok,no)=>{FAR.push({load,ok,no});if(!soon){soon=true;queueMicrotask(pump);}});}
function pump(){soon=false;while(on<LANES&&Q.length){let b=0,bd=Infinity;for(let i=0;i<Q.length;i++){const e=Q[i].dist();if(e<bd){bd=e;b=i;}}const [j]=Q.splice(b,1);if(bd>CIRCLE+4){j.ok(null);continue;}on++;const t=performance.now(),end=()=>{on--;if(LOADS.length<4000)LOADS.push([t-j.t|0,performance.now()-t|0]);pump();};j.load().then(v=>{j.ok(v);end();},e=>{j.no(e);end();});}
  while(on<LANES&&!Q.length&&FAR.length){const j=FAR.shift(),end=()=>{on--;pump();};on++;j.load().then(v=>{j.ok(v);end();},e=>{j.no(e);end();});}}
export const queued=()=>Q.length+on+FAR.length;
export const nearest=(items,gl)=>{let m=Infinity;const o=gl.anchors&&gl.anchors.origin;for(const it of items){const s=it.s||1,sx=s*(it.sx||1),e=edgeOf(HIM.x,HIM.z,it.x,it.z,it.yaw,gl.size[0]*Math.abs(sx),gl.size[2]*s,o?-o[0]*sx:0,o?-o[2]*s:0);if(e<m)m=e;}return m;};
// ---- nobody is inside any more: the full one leaves memory a moment later, so turning round on the spot doesn't fetch it again
const going=new Map();
export function leave(d,fn,ms=3000){if(!going.has(d)){const e=[setTimeout(()=>{going.delete(d);fn();},ms),fn];going.set(d,e);}}
// everything on its way out goes now (the lift's doors have closed on the street: it is gone before the floor comes)
export function dropNow(){for(const [d,[t,fn]] of [...going]){clearTimeout(t);going.delete(d);fn();}}
export function stay(d){const t=going.get(d);if(t!==undefined){clearTimeout(t[0]);going.delete(d);}}
export function letGo(d,gl,k='near'){if(!d[k])return;for(const m of d[k]){m.count=0;m.visible=false;m.removeFromParent();m.dispose();}d[k]=null;d[k+'P']=null;unloadParts(k==='near'?gl.url:simpler(gl));}
// one kind of model, every time its copies are sorted: load the full one, or let it go
export function keep(d,want,load,free){if(want){stay(d);load();}else if(d.near)leave(d,free);}
// models that stand nowhere in the places drawn leave memory (owner, 2026-12-27: "Nothing should be in memeory unless im there"); they load again when he goes back
export function freeGone(items,models,GLB,here){for(const [id,list] of Object.entries(items)){const d=models[id];if(!d||!(d.near||d.far)||list.some(here))continue;letGo(d,GLB[id],'near');letGo(d,GLB[id],'far');}}
