// The big photos in the graphics chip's own compressed form (2026-12-19: "game is crashing when i go into city"). At full quality the
// city's photos took 1.5 GB of graphics memory and another 0.6-0.8 GB as decoded copies, more than a tablet gives one page. The build
// (ktx-pack.mjs) adds a .ktx2 next to each big photo; here it becomes ASTC / BC7 / ETC2, a quarter of the memory with no decoded copy.
// ?q=low (the build machine's checks) and a device whose chip reads none of the three keep the ordinary pictures; ?ktx=0 / ?ktx=1 forces it.
import {KTX2Loader} from 'three/addons/loaders/KTX2Loader.js';
import {url,manager,track} from './stream.js';
const q=typeof location!=='undefined'?new URLSearchParams(location.search):new URLSearchParams();
const ONLY=q.get('ktx')==='sim';   // the test page: only what people wear, so the build machine can hold it
const WANT=ONLY||q.get('ktx')==='1'||(q.get('ktx')!=='0'&&q.get('q')!=='low');
let loader=null,chip=null;export const ktxStats={loads:0,failed:0,on:false};
export function startKtx(renderer,force=false){chip=renderer;if(loader||!(WANT||force)||!url('assets/basis/basis_transcoder.js'))return false;
  const l=new KTX2Loader(manager).setTranscoderPath('assets/basis/').detectSupport(renderer),c=l.workerConfig;
  if(!(c.astcSupported||c.bptcSupported||c.etc2Supported)){l.dispose();return false;}
  l.setWorkerLimit(Math.min(4,Math.max(2,(navigator.hardwareConcurrency||4)>>1)));loader=l;return ktxStats.on=true;}
// The unpacking is done by up to four helpers beside the page, and each keeps the most memory it ever needed for as long as it lives: with a 4096 skin that was some hundreds of MB for good
// (the ride up to the office, 2026-12-28). Nothing asked for in 5 s: they are sent home, and start again with the next picture. What people wear comes one picture after the other, never several at once
let asked=0,rest=0,skins=0;const line=[];
// A .ktx2 holds its picture in every size, the small ones first. What somebody wears is read only as far as the size he can see: a 4096 skin seen from across the room is the first tenth of the
// file, unpacked at 1024, and the other nine tenths never come into memory (A.R.A.'s six were 45 MB on disk and several times that unpacked, all at once: the ride up, 2026-12-28)
async function part(u,want){const r=await fetch(u);if(!r.ok)throw new Error(r.status+' '+u);const R=r.body&&r.body.getReader();if(!R){const b=await r.arrayBuffer();return cutTo(new Uint8Array(b),want);}
  let b=new Uint8Array(65536),n=0,end=Infinity,all=false;while(n<end){const {done,value}=await R.read();if(done){all=true;break;}if(n+value.length>b.length){const c=new Uint8Array(Math.max(n+value.length,end<Infinity?end:b.length*2));c.set(b.subarray(0,n));b=c;}b.set(value,n);n+=value.length;
    if(end===Infinity&&n>=80){const v=new DataView(b.buffer),L=v.getUint32(40,true);if(n>=80+24*L)end=reach(v,L,skipOf(v,want));}}
  // the rest of the file is read on and dropped piece by piece, nobody waits for it: a download stopped half way leaves the file open on his server for good, and read to its end it is in
  // the device's own store for the bigger size (keep.js)
  if(!all)(async()=>{try{while(!(await R.read()).done);}catch(e){}})();return cutTo(b.slice(0,Math.min(n,end)),want);}
const skipOf=(v,want)=>{const m=Math.max(v.getUint32(20,true),v.getUint32(24,true)),L=v.getUint32(40,true);if(want<1)return Math.min(-want,L-1);let k=0;while(m>>k>want&&k<L-1)k++;return k;};
const reach=(v,L,k)=>{let e=80+24*L;for(let i=k;i<L;i++)e=Math.max(e,Number(v.getBigUint64(80+24*i,true))+Number(v.getBigUint64(88+24*i,true)));for(const o of [48,56])e=Math.max(e,v.getUint32(o,true)+v.getUint32(o+4,true));return e;};
// the same file with its biggest sizes left out: only the head and the list of sizes change, every size stays where it lies
function cutTo(b,want){const v=new DataView(b.buffer,b.byteOffset),L=v.getUint32(40,true),k=skipOf(v,want);b.skip=k;if(!k)return b;v.setUint32(20,Math.max(1,v.getUint32(20,true)>>k),true);v.setUint32(24,Math.max(1,v.getUint32(24,true)>>k),true);v.setUint32(40,L-k,true);b.copyWithin(80,80+24*k,80+24*L);return b;}
// want: the biggest side to unpack, or 0, -1, -2… = leave out that many of the biggest sizes
const read=(u,want)=>{if(want===0)return loader.loadAsync(u);const p=part(u,want).then(async b=>{const t=await loader._createTexture(b.buffer);t.skip=b.skip||0;return t;});track(p.then(()=>{},()=>{}));return p;};
async function get(u,skin,want=0){if(skin&&skins>0)await new Promise(r=>line.push(r));if(skin)skins++;asked++;clearTimeout(rest);
  try{return await read(u,want);}finally{if(skin){skins--;const n=line.shift();if(n)n();}if(!--asked)rest=setTimeout(()=>{if(!asked)loader.workerPool.dispose();},5000);}}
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
function need(d){if(!d.gone)return true;if(!d.busy)d.busy=get(d.u,d.skin,-(d.skip||0)).then(t=>{d.mipmaps.forEach((m,i)=>{m.data=t.mipmaps[i].data;});d.gone=false;d.at=0;lean.back++;}).catch(e=>{console.warn('photo did not come back',d.u,e&&e.message);}).finally(()=>{d.busy=null;});return false;}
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
export async function loadKtx(k,want=0){const u=loader&&path(k);if(!u)return null;ktxStats.loads++;
  const skin=k.startsWith('assets/sim');try{const t=await get(u,skin,want);return {mipmaps:t.mipmaps,format:t.format,type:t.type,width:t.image.width,height:t.image.height,u,skin,skip:t.skip||0};}
  catch(e){ktxStats.failed++;console.warn('compressed picture failed, using the ordinary one:',k,e&&e.message);return null;}}
// put a compressed photo on an existing texture (its wrap, colour and filter settings stay), and take it off again
export function wear(t,d){t.photo=d;t.isCompressedTexture=true;t.mipmaps=d.mipmaps;t.format=d.format;t.type=d.type;t.generateMipmaps=false;t.unpackAlignment=4;t.flipY=false;
  t.clone=function(){return wear(Object.getPrototypeOf(this).clone.call(this),d);};return t;}   // three's own copy forgets it is compressed
export function unwear(t,o){if(!t.isCompressedTexture)return;t.isCompressedTexture=false;t.photo=null;delete t.clone;t.mipmaps=[];Object.assign(t,o);}
if(typeof window!=='undefined'){window.__ktx=ktxStats;ktxStats.part=part;}   // keep-part.mjs
