// Streaming, the way GTA loads (owner 2026-12-13): the city shows fast, far detail comes in as he gets close.
// build.mjs writes every model / texture / sky as its own hashed file (dist/city/a/<hash>.<ext>) and puts a manifest in the page:
//   window.__PACK      asset path -> URL (the one-file SINGLE=1 build puts data URIs here instead, so the same code runs on both)
//   window.__PACKINFO  asset path -> [bytes, mean colour] (folder build only: progress, and the plain stand-in a photo
//                      material shows until its photo arrives)
// What loads when:
//   start   - near the spawn (or wherever his saved position is), behind the progress bar: the office (on the tower at the spawn),
//             the animation library, the office personas' light bodies, the city's facades / roads / ground and any material
//             whose meshes are within STREAM_R of him
//   later   - right after the start set: the office's photo skies (or at once if he rides up first)
//   near    - whenever he comes within the circle (STREAM_R, centre.js) of them: the estates' furniture (every place()
//             copy is its own zone), every photo material by the bounding boxes of the meshes that use it (Wayne Manor's
//             ashlar, Doom's castle stone, the villa's travertine, the lab's epoxy...), and the city residents' light bodies
//   people, buildings, cars and kits: levels.js, the same circle
// ...and it all unloads again, GTA style, once he has been outside the circle
// for UNLOAD_S (3 s): furniture leaves the scene and its geometries / materials / textures are disposed, a
// streamed material goes back to its swatch, a full body back to the light one. The browser's HTTP cache keeps the files (the
// server sends hashed files as immutable), so coming back reloads from the phone, not the network. Never unloaded: the office and
// the tower, the city's shared look (facades, roads, ground: pinned), the skies, the office personas' light bodies.
// The one-file build already holds everything in memory, so there every zone fires at once (the old behaviour); so do stills
// (?capture) unless they ask for streaming with &stream=1, and anyone can force it with ?stream=all.
import {CIRCLE} from './centre.js';import * as THREE from 'three';import {isDrawn} from './areas.js';
const W=typeof window!=='undefined'?window:{};
export const PACK=W.__PACK||{};const INFO=W.__PACKINFO||null;
export const STREAMED=!!INFO;
export const STREAM_R=CIRCLE;   // the one circle round him (centre.js)
const q=typeof location!=='undefined'?new URLSearchParams(location.search):new URLSearchParams();
export const EAGER=!STREAMED||q.get('stream')==='all'||(q.has('capture')&&!q.has('stream'));
// asset path ('assets/…' or '../../assets/…', as the code names it) -> URL
export const url=k=>PACK[k]||PACK[decodeURI(k)];
export const avg=k=>{const i=INFO&&(INFO[k]||INFO[decodeURI(k)]);return i&&i[1];};
// the managers' URL modifier: any path ending in assets/… maps through the manifest
export const mapURL=u=>{if(/^(data|blob):/.test(u))return u;const k=u.replace(/^\.?\//,'').replace(/^.*?(?=assets\/)/,'');return PACK[k]||PACK[decodeURI(k)]||u;};

// ---- progress of the start set (bytes, from the manifest)
const BYTES=new Map();if(INFO)for(const k in INFO)if(PACK[k])BYTES.set(PACK[k],INFO[k][0]);
const prog={on:true,total:0,done:0,shown:0,seen:new Set()};
const weight=u=>STREAMED?(BYTES.get(u)||0):1;
export function itemStart(u){if(prog.on&&!prog.seen.has(u)){prog.seen.add(u);prog.total+=weight(u);}}
export function itemEnd(u){if(prog.seen.has(u)){prog.seen.delete(u);prog.done+=weight(u);}}
// count a LoadingManager's items (three's loaders report the resolved URL to the manager)
export let onWay=0;   // files being fetched right now
export function counted(mgr){const s=mgr.itemStart.bind(mgr),e=mgr.itemEnd.bind(mgr);mgr.itemStart=u=>{onWay++;itemStart(u);s(u);};mgr.itemEnd=u=>{onWay--;itemEnd(u);e(u);};return mgr;}
// one shared manager for the office, the estates' furniture and the skies
export const manager=counted(new THREE.LoadingManager());manager.setURLModifier(mapURL);
// fetch an asset by path as an ArrayBuffer, counted
export async function fetchBuf(k){const u=url(k)||k;itemStart(u);try{const r=await fetch(u);if(!r.ok)throw new Error(r.status+' '+k);return await r.arrayBuffer();}finally{itemEnd(u);}}
// rough size of the start set before anything has asked for it, so the bar doesn't sit at 90% while the office is still coming
const START_GUESS=/^(assets\/(kenney|kaykit|ph\/(?!hdri))|\.\.\/\.\.\/assets\/models\/(officeWorker|characters\/(haven|ara|selene|stephanie|aisha)_lod)|assets\/city\/facade)/;
const guess=INFO?Object.entries(INFO).reduce((s,[k,v])=>s+(START_GUESS.test(k)&&!k.includes('@')?v[0]:0),0):0;
export function percent(){if(!prog.total&&!guess)return 0;const p=Math.min(70,Math.floor(70*prog.done/Math.max(prog.total,guess,1)));prog.shown=Math.max(prog.shown,p);return prog.shown;}
// the first part of the bar; the rest is the circle round him being put up in full (main.js opening)
let bar=null;
export function showProgress(el){if(!el||!STREAMED)return;bar=setInterval(()=>{el.textContent=`Loading the city… ${percent()}%`;},200);}

// ---- loads in flight (stills wait on them: pbr.ready / window.__pbrReady)
const pending=[];
export function track(p){pending.push(p);return p;}
export async function ready(){let n;do{n=pending.length;await Promise.all(pending.slice());}while(pending.length!==n);}

// ---- zones, GTA style: load when the player or the camera comes within rIn of the box (x0,z0)-(x1,z1); unload once both have
// been beyond rOut for UNLOAD_S seconds (hysteresis: walking back and forth along one edge never thrashes). load() may return a
// promise; unload() runs only after the load finished and only if he is still away.
export const R_IN=STREAM_R,R_OUT=STREAM_R+1.5,UNLOAD_S=3;
const zones=[];
export function whenNear(x0,z0,x1,z1,load,unload=null,rIn=R_IN,rOut=R_OUT){const z={x0:Math.min(x0,x1),z0:Math.min(z0,z1),x1:Math.max(x0,x1),z1:Math.max(z0,z1),rIn,rOut,load,unload,
    state:'out',loaded:false,outT:0,p:null};z.area=areaOfZone(z);
  if(rec)rec.push(z);if(EAGER)fire(z);else zones.push(z);return z;}
// scope(fn): the zones made while fn runs belong together (a neighbour's furnished house, built when he goes in); the function it returns
// takes them all out again: loaded things leave the scene and the zones are forgotten, so a hundred visits leave nothing behind
let rec=null;
export function scope(fn){const old=rec,mine=rec=[];try{fn();}finally{rec=old;}
  return()=>{for(const z of mine){const i=zones.indexOf(z);if(i>=0)zones.splice(i,1);if(z.state==='in')drop(z);}mine.length=0;};}
// ---- areas (areas.js, owner 2026-12-13): a zone inside one area loads only while he is in that area, and unloads (photos released,
// furniture out of the scene) once he has left it, however close the other area is. Zones spanning areas (or none) keep the distance rule.
let areaOf=null,curArea=null;
function areaOfZone(z){if(!areaOf)return undefined;const a=areaOf(z.x0,z.z0);return a&&areaOf(z.x1-1e-3,z.z1-1e-3)===a&&areaOf(z.x0,z.z1-1e-3)===a&&areaOf(z.x1-1e-3,z.z0)===a?a:null;}
export function setAreas(fn){areaOf=fn;for(const z of zones)z.area=areaOfZone(z);}
export function setArea(a){curArea=a;}
const away=z=>{if(z.area===undefined&&areaOf)z.area=areaOfZone(z);return !!(curArea&&z.area&&!isDrawn(z.area));};
function fire(z){z.state='in';z.outT=0;if(z.loaded)return;z.loaded=true;z.p=track(Promise.resolve().then(z.load).catch(e=>console.warn('stream load failed',e&&e.message)));}
function drop(z){z.state='out';if(!z.unload)return;const p=z.p;Promise.resolve(p).then(()=>{if(z.state==='out'&&z.loaded){z.loaded=false;stats.unloads++;
  try{z.unload();}catch(e){console.warn('stream unload failed',e&&e.message);}}});}
const d2=(s,x,z)=>{const dx=Math.max(s.x0-x,0,x-s.x1),dz=Math.max(s.z0-z,0,z-s.z1);return dx*dx+dz*dz;};
export const stats={unloads:0};
// pts = [[x,z], …] (where he is), dt = seconds since the last call. The nearest to him first.
export function update(pts,dt){const go=[];for(const s of zones){let m=Infinity;if(!away(s))for(const [x,z] of pts)m=Math.min(m,d2(s,x,z));
    if(m<s.rIn*s.rIn){if(s.state==='in')s.outT=0;else go.push([m,s]);}
    else if(s.state==='in'&&m>s.rOut*s.rOut&&s.unload){s.outT+=dt;if(s.outT>=UNLOAD_S)drop(s);}
    else s.outT=0;}
  if(go.length>1)go.sort((a,b)=>a[0]-b[0]);for(const [,s] of go)fire(s);}
// load what's within rIn of a point now (stills, tests); never unloads
export function near(x,z){for(const s of zones)if(s.state!=='in'&&!away(s)&&d2(s,x,z)<s.rIn*s.rIn)fire(s);}
// every zone now (?stream=all, or a test)
export function all(){for(const s of zones)fire(s);}
// how many things within rad of a point are not there yet (tests)
export const lacking=(x,z,rad)=>zones.filter(s=>!away(s)&&!s.loaded&&d2(s,x,z)<Math.min(rad,s.rIn)**2).length;
export const loadedZones=()=>zones.filter(s=>s.loaded).length;

// ---- streamed photo maps: an entry is one texture, reference-counted over the zones that need it (acquire / release); the photo
// is put on the texture at the first acquire and taken back off (texture disposed, the swatch put back) at the last release.
// A material whose maps are streamed carries userData.stream = [entries]; register() makes one zone per mesh that uses it (its world
// bounding box). Entries no mesh in the scene uses (made but never drawn, or drawn later) are acquired for good after the start
// set (loadOrphans), as are pinned ones (the city's shared look), so those never unload.
const lazyTex=new Set();
export function lazy(entry,pinned){lazyTex.add(entry);if(EAGER||pinned){entry.used=true;entry.acquire();}return entry;}
export function register(root){root.updateMatrixWorld(true);const box=new THREE.Box3();
  root.traverse(o=>{if(!o.isMesh&&!o.isPoints&&!o.isLine)return;const ms=[].concat(o.material||[]);const es=new Set();
    for(const m of ms)if(m&&Array.isArray(m.userData.stream))for(const e of m.userData.stream)if(e&&typeof e.acquire==='function'&&!e.pinned)es.add(e);
    if(!es.size)return;if(!o.geometry.boundingBox)o.geometry.computeBoundingBox();box.copy(o.geometry.boundingBox).applyMatrix4(o.matrixWorld);if(box.isEmpty())return;
        for(const e of es){e.used=true;whenNear(box.min.x,box.min.z,box.max.x,box.max.z,()=>e.acquire(),()=>e.release());}});}
export function loadOrphans(){for(const e of lazyTex)if(!e.used&&!(e.late&&e.late>=e.mats)){e.used=true;e.acquire();}}

// free a loaded object's GPU resources (geometries, materials, their textures, skeletons)
export function disposeTree(root){const seen=new Set();root.traverse(o=>{if(o.geometry&&!seen.has(o.geometry)){seen.add(o.geometry);o.geometry.dispose();}
  if(o.skeleton&&!seen.has(o.skeleton)){seen.add(o.skeleton);o.skeleton.dispose();}
  for(const m of [].concat(o.material||[])){if(!m||seen.has(m))continue;seen.add(m);for(const k in m){const v=m[k];if(v&&v.isTexture&&!seen.has(v)){seen.add(v);v.dispose();}}m.dispose();}});}

// ---- the start set and what follows it
const afterStart=[];let started=false;
export function later(fn){if(started)track(Promise.resolve().then(fn));else afterStart.push(fn);}
// the start set is everything asked for so far; wait for it (cap: the city shows anyway after maxMs, the rest keeps streaming)
export async function finishStart(maxMs=45000){await Promise.race([ready(),new Promise(r=>setTimeout(r,maxMs))]);prog.on=false;started=true;if(bar)clearInterval(bar);
  for(const f of afterStart.splice(0))track(Promise.resolve().then(f));loadOrphans();}
export const areaZones=a=>zones.filter(z=>z.area===a);
if(typeof window!=='undefined')window.__stream={near,all,update,ready,percent,stats,areaZones,get area(){return curArea;},get zones(){return zones.length;},get loaded(){return loadedZones();},STREAMED,EAGER};
