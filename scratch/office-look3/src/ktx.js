// The big photos in the graphics chip's own compressed form (2026-12-19: "game is crashing when i go into city"). At full quality the
// city's photos took 1.5 GB of graphics memory and another 0.6-0.8 GB as decoded copies, more than a tablet gives one page. The build
// (ktx-pack.mjs) adds a .ktx2 next to each big photo; here it becomes ASTC / BC7 / ETC2, a quarter of the memory with no decoded copy.
// ?q=low (the build machine's checks) and a device whose chip reads none of the three keep the ordinary pictures; ?ktx=0 / ?ktx=1 forces it.
import {KTX2Loader} from 'three/addons/loaders/KTX2Loader.js';
import {url,manager} from './stream.js';
const q=typeof location!=='undefined'?new URLSearchParams(location.search):new URLSearchParams();
const WANT=q.get('ktx')==='1'||(q.get('ktx')!=='0'&&q.get('q')!=='low');
let loader=null;export const ktxStats={loads:0,failed:0,on:false};
export function startKtx(renderer){if(loader||!WANT||!url('assets/basis/basis_transcoder.js'))return false;
  const l=new KTX2Loader(manager).setTranscoderPath('assets/basis/').detectSupport(renderer),c=l.workerConfig;
  if(!(c.astcSupported||c.bptcSupported||c.etc2Supported)){l.dispose();return false;}
  l.setWorkerLimit(Math.min(4,Math.max(2,(navigator.hardwareConcurrency||4)>>1)));loader=l;return ktxStats.on=true;}
const path=k=>k&&url(k+'@ktx');
export const hasKtx=k=>!!(loader&&path(k));
// {mipmaps,format,type,width,height} of a photo, or null (then the caller loads the ordinary picture)
export async function loadKtx(k){const u=loader&&path(k);if(!u)return null;ktxStats.loads++;
  try{const t=await loader.loadAsync(u);return {mipmaps:t.mipmaps,format:t.format,type:t.type,width:t.image.width,height:t.image.height};}
  catch(e){ktxStats.failed++;console.warn('compressed picture failed, using the ordinary one:',k,e&&e.message);return null;}}
// put a compressed photo on an existing texture (its wrap, colour and filter settings stay), and take it off again
export function wear(t,d){t.isCompressedTexture=true;t.mipmaps=d.mipmaps;t.format=d.format;t.type=d.type;t.generateMipmaps=false;t.unpackAlignment=4;t.flipY=false;
  t.clone=function(){return wear(Object.getPrototypeOf(this).clone.call(this),d);};return t;}   // three's own copy forgets it is compressed
export function unwear(t,o){if(!t.isCompressedTexture)return;t.isCompressedTexture=false;delete t.clone;t.mipmaps=[];Object.assign(t,o);}
if(typeof window!=='undefined')window.__ktx=ktxStats;
