// The big photos in the graphics chip's own compressed form (2026-12-19: "game is crashing when i go into city"). At full quality the
// city's photos took 1.5 GB of graphics memory and another 0.6-0.8 GB as decoded copies, more than a tablet gives one page. The build
// (ktx-pack.mjs) adds a .ktx2 next to each big photo; here it becomes ASTC / BC7 / ETC2, a quarter of the memory with no decoded copy.
// ?q=low (the build machine's checks) and a device whose chip reads none of the three keep the ordinary pictures; ?ktx=0 / ?ktx=1 forces it.
import {KTX2Loader} from 'three/addons/loaders/KTX2Loader.js';
import {url,manager} from './stream.js';
const q=typeof location!=='undefined'?new URLSearchParams(location.search):new URLSearchParams();
const ONLY=q.get('ktx')==='sim';   // the test page: only what people wear, so the build machine can hold it
const WANT=ONLY||q.get('ktx')==='1'||(q.get('ktx')!=='0'&&q.get('q')!=='low');
let loader=null,chip=null;export const ktxStats={loads:0,failed:0,on:false};
export function startKtx(renderer,force=false){chip=renderer;if(loader||!(WANT||force)||!url('assets/basis/basis_transcoder.js'))return false;
  const l=new KTX2Loader(manager).setTranscoderPath('assets/basis/').detectSupport(renderer),c=l.workerConfig;
  if(!(c.astcSupported||c.bptcSupported||c.etc2Supported)){l.dispose();return false;}
  l.setWorkerLimit(Math.min(4,Math.max(2,(navigator.hardwareConcurrency||4)>>1)));loader=l;return ktxStats.on=true;}
const path=k=>k&&(!ONLY||k.startsWith('assets/sim'))&&url(k+'@ktx');
// put a picture on the graphics chip now, before what wears it is shown. The page's copy of a photo is let go 12 s after nobody drew it, and fetching it back takes a moment: a wall can
// be dull grey that long, a person can't (2026-12-26: A.R.A. stood there pale for a blink)
export const onChip=t=>{const q=chip&&chip.properties.get(t);return !!(q&&q.__webglTexture&&q.__version===t.version);};
export const putUp=t=>{if(chip)chip.initTexture(t);return t;};
export const hasKtx=k=>!!(loader&&path(k));
// ---- one copy, not two (2026-12-24, "still very laggy", "game just randomly had a loading screen"): once a photo is on the graphics chip the page's own copy of it is
// let go (it was held for good: some 900 MB at full quality, and a tablet closes a page that size). three asks an image whether it is `complete` just before it sends it to
// the chip; a photo that was let go answers no, is fetched again from the browser's own cache, and goes up a moment later.
export const lean={dropped:0,back:0,mb:0};
class Photo{constructor(w,h,ask){this.width=w;this.height=h;this.ask=ask;}get complete(){const ok=this.ask();owed=!ok;return ok;}}
function need(d){if(!d.gone)return true;if(!d.busy)d.busy=loader.loadAsync(d.u).then(t=>{d.mipmaps.forEach((m,i)=>{m.data=t.mipmaps[i+(d.skip||0)].data;});d.gone=false;d.at=0;lean.back++;}).catch(e=>{console.warn('photo did not come back',d.u,e&&e.message);}).finally(()=>{d.busy=null;});return false;}
// ...and what is drawn for that moment. A picture that isn't on the chip yet is read as plain black: black colour and roughness 0, a black mirror (seen on the clubs' walls).
// It reads as a dull mid grey instead (see-through where the material is), until the real one is up. `complete` is asked right before the empty slot is bound.
let owed=false;
export function softWait(renderer){const gl=renderer.getContext(),st=renderer.state,bind=st.bindTexture,T=gl.TEXTURE_2D;let grey=null;const make=()=>{grey=gl.createTexture();bind(T,grey);gl.texParameteri(T,gl.TEXTURE_MIN_FILTER,gl.NEAREST);gl.texParameteri(T,gl.TEXTURE_MAG_FILTER,gl.NEAREST);gl.texImage2D(T,0,gl.RGBA,1,1,0,gl.RGBA,gl.UNSIGNED_BYTE,new Uint8Array([128,128,150,0]));};
  renderer.domElement.addEventListener('webglcontextrestored',()=>{grey=null;});
  st.bindTexture=(type,tex,slot)=>{if(owed){owed=false;if(!tex&&type===T){if(!grey)make();lean.soft=(lean.soft||0)+1;tex=grey;}}return bind(type,tex,slot);};}
export const back=d=>need(d)?null:d.busy;   // waits for a photo that was let go
export const photo=d=>d.img||(d.img=new Photo(d.width,d.height,()=>need(d)));
// a picture the ordinary way (a decoded bitmap on a shared source, gltf.js): the same
export function leanSource(s,again){s.again=again;}
function dropBitmap(s){const im=s.data,w=im.width,h=im.height;let busy=false;s.data=new Photo(w,h,()=>{if(!busy){busy=true;s.again().then(q=>{s.data=q;s.up=0;lean.back++;}).catch(e=>{busy=false;console.warn('picture did not come back',e&&e.message);});}return false;});lean.dropped++;lean.mb+=w*h*4/1e6;im.close();}
const isBitmap=typeof ImageBitmap!=='undefined'?x=>x instanceof ImageBitmap:()=>false;
// now and then: whatever has been on the chip for a few seconds lets its copy go
// All 12,000 things on the map in one go was a hitch every 4 s and 16 MB to clean up after (2026-12-27, the lag): it is walked a millisecond at a time instead; the next round starts 4 s after the last ended
let walk=null,walkSeen=null,walkRest=0;
export function sweepPhotos(renderer,scene,now=performance.now(),ms=1){const P=renderer.properties;if(!walk){if(now<walkRest)return;walk=[scene];walkSeen=new Set();}const seen=walkSeen,t0=performance.now();
  while(walk.length){if(performance.now()-t0>ms)return;const o=walk.pop();for(const c of o.children)walk.push(c);const M=o.material;if(M)for(const m of Array.isArray(M)?M:[M]){if(seen.has(m))continue;seen.add(m);for(const k in m){const t=m[k];if(!t||!t.isTexture)continue;const d=t.photo,s=t.source;if(d&&d.keep)continue;if(!d&&!(s&&s.again))continue;const q=P.get(t);
      // one that is not on the chip is in a room or a place nobody is looking at: 12 s of that and it goes too (it comes when it is first drawn)
      const up=q.__webglTexture&&q.__version===t.version,wait=up?3000:12000;if(d&&d.up!==up||!d&&s.on!==up){if(d){d.up=up;d.at=now;}else{s.on=up;s.up=now;}continue;}
      if(d){if(!d.gone){if(!d.at)d.at=now;else if(now-d.at>wait){let n=0;for(const x of d.mipmaps){n+=x.data?x.data.byteLength:0;x.data=null;}d.gone=true;lean.dropped++;lean.mb+=n/1e6;}}}
      else if(isBitmap(s.data)){if(!s.up)s.up=now;else if(now-s.up>wait)dropBitmap(s);}}}}
  walk=walkSeen=null;walkRest=now+4000;}
// ask for whatever this part of the map needs; true once it is all there
export function photosReady(root){let ok=true;root.traverse(o=>{const M=o.material;if(M)for(const m of Array.isArray(M)?M:[M])for(const k in m){const t=m[k];if(t&&t.isTexture&&t.image instanceof Photo&&!t.image.complete)ok=false;}});owed=false;return ok;}
if(typeof window!=='undefined'){window.__lean=lean;const w=console.warn;console.warn=function(m,...a){if(typeof m==='string'&&m.endsWith('but image is incomplete'))return;return w.call(console,m,...a);};}   // three says so on every frame meanwhile
// {mipmaps,format,type,width,height} of a photo, or null (then the caller loads the ordinary picture)
export async function loadKtx(k){const u=loader&&path(k);if(!u)return null;ktxStats.loads++;
  try{const t=await loader.loadAsync(u);return {mipmaps:t.mipmaps,format:t.format,type:t.type,width:t.image.width,height:t.image.height,u};}
  catch(e){ktxStats.failed++;console.warn('compressed picture failed, using the ordinary one:',k,e&&e.message);return null;}}
// put a compressed photo on an existing texture (its wrap, colour and filter settings stay), and take it off again
export function wear(t,d){t.photo=d;t.isCompressedTexture=true;t.mipmaps=d.mipmaps;t.format=d.format;t.type=d.type;t.generateMipmaps=false;t.unpackAlignment=4;t.flipY=false;
  t.clone=function(){return wear(Object.getPrototypeOf(this).clone.call(this),d);};return t;}   // three's own copy forgets it is compressed
export function unwear(t,o){if(!t.isCompressedTexture)return;t.isCompressedTexture=false;t.photo=null;delete t.clone;t.mipmaps=[];Object.assign(t,o);}
if(typeof window!=='undefined')window.__ktx=ktxStats;
