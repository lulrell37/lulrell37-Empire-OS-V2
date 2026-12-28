// The game's model loader: three's GLTFLoader plus shared pictures. The build (split-glb.mjs) takes every photo out of the .glb files
// and stores each different one once as assets/tex/<hash>.<ext> (2026-12-18: 4,564 embedded pictures, 227 MB, were only 550 different
// ones, 46 MB; the concrete's relief map alone sat in nearly every car). Here a picture is downloaded and decoded once however many
// models use it: each model still gets its own THREE.Texture (its own wrap / colour settings, safe to dispose on its own), but they all
// hang on one THREE.Source, and three keeps one GPU copy per source, freed when the last texture using it is disposed.
import * as THREE from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {manager,url} from './stream.js';
import {fetchModel} from './unpack.js';
import {plainMarks} from './plainMarks.js';
import {hasKtx,loadKtx,wear,photo,leanSource} from './ktx.js';
const FILTER={9728:THREE.NearestFilter,9729:THREE.LinearFilter,9984:THREE.NearestMipmapNearestFilter,9985:THREE.LinearMipmapNearestFilter,9986:THREE.NearestMipmapLinearFilter,9987:THREE.LinearMipmapLinearFilter};
const WRAP={33071:THREE.ClampToEdgeWrapping,33648:THREE.MirroredRepeatWrapping,10497:THREE.RepeatWrapping};
// address -> {p: the load in flight, ref: WeakRef to its Source}. Weak, so a picture nothing on the map uses any more leaves memory;
// coming back loads it again from the browser's cache.
const sources=new Map();export const pictureStats={loads:0,shared:0};
const bitmaps=typeof createImageBitmap!=='undefined';
function source(u,key){const have=sources.get(u),alive=have&&(have.p||have.ref.deref());if(alive){pictureStats.shared++;return Promise.resolve(alive);}
  pictureStats.loads++;const e={ref:null,p:null};sources.set(u,e);
  const L=bitmaps?new THREE.ImageBitmapLoader(manager):new THREE.ImageLoader(manager);   // the same decode settings GLTFLoader uses
  const plain=()=>L.loadAsync(u).then(img=>{const s=new THREE.Source(img);if(bitmaps)leanSource(s,()=>new THREE.ImageBitmapLoader(manager).loadAsync(u));return s;});
  e.p=(hasKtx(key)?loadKtx(key).then(d=>{if(!d)return plain();const s=new THREE.Source(photo(d));s.ktx=d;return s;}):plain()).then(s=>{s.needsUpdate=true;s.shared=true;s.at=u;e.ref=new WeakRef(s);e.p=null;return s;});
  e.p.catch(()=>sources.delete(u));return e.p;}
class SharedPictures{constructor(parser){this.parser=parser;this.name='EMPIRE_shared_pictures';}
  loadTexture(i){const P=this.parser,J=P.json,def=J.textures[i],im=def.source!=null&&J.images[def.source];
    if(!im||!im.uri||/^(data|blob):/.test(im.uri))return null;   // embedded pictures: three's own way
    // a model's own files (assets/city/ph/…/textures/x.jpg) are shared the same way once the build holds them compressed
    const key=/^assets\//.test(im.uri)?im.uri:(P.options.path||'').replace(/^.*?(?=assets\/)/,'')+decodeURI(im.uri),u=url(key);
    if(!u||!(/^assets\/tex\//.test(key)||hasKtx(key)))return null;
    return source(u,key).then(src=>{const t=new THREE.Texture();t.source=src;t.version=1;   // not needsUpdate: that would re-upload the shared picture
      t.flipY=false;if(src.ktx)wear(t,src.ktx);t.name=def.name||im.name||im.uri;const s=(J.samplers||[])[def.sampler]||{};
      t.magFilter=FILTER[s.magFilter]||THREE.LinearFilter;t.minFilter=FILTER[s.minFilter]||THREE.LinearMipmapLinearFilter;
      t.wrapS=WRAP[s.wrapS]||THREE.RepeatWrapping;t.wrapT=WRAP[s.wrapT]||THREE.RepeatWrapping;P.associations.set(t,{textures:i});return t;})
      .catch(e=>{console.warn('model picture failed',im.uri,e&&e.message);return null;});}}
// Glass that refracts (KHR_materials_transmission: glass block, shower and pendant glass) makes three.js draw the WHOLE scene a second
// time whenever one piece of it is in view. Found 2026-12-18 with draws.mjs: one glass-block house doubled the suburbs, 541 draws to
// 1,082. Here it becomes ordinary see-through glass: same tint, gloss and reflections, no second drawing.
export function plainGlass(m){if(!m||!(m.transmission>0))return m;const rough=m.roughness||0,frosted=rough>.2;m.transmission=0;m.transparent=true;
  m.opacity=/water/i.test(m.name)?.5:frosted?.72:.26;m.depthWrite=false;if(!frosted)m.roughness=Math.min(rough,.08);m.envMapIntensity=Math.max(m.envMapIntensity||1,1.3);m.needsUpdate=true;return m;}
// a file's bytes are copied out as it is read; what is left of them goes at once (58 MB of files already read were still in the page on the street, 2026-12-28)
const empty=b=>{try{if(b instanceof ArrayBuffer&&b.byteLength)b.transfer?b.transfer(0):structuredClone(b,{transfer:[b]});}catch(e){}};
class PlainGlass{constructor(){this.name='EMPIRE_plain_glass';}
  afterRoot(g){setTimeout(()=>{const p=g.parser;if(p){const x=p.extensions&&p.extensions.KHR_binary_glTF;if(x){empty(x.body);x.body=null;}p.cache.removeAll();p.extensions={};p.sourceCache={};p.textureCache={};p.nodeCache={};g.parser=null;}},0);   // the whole file was kept beside the model made from it
    for(const s of g.scenes||[])s.traverse(o=>{if(o.material)[].concat(o.material).forEach(plainGlass);});}}
// the file is fetched and laid out on another thread (unpack.js); where that can't be, three's own way
class ModelLoader extends GLTFLoader{
  load(u,then,step,no){const ok=g=>{plainMarks(g.scene,u);then(g);},M=this.manager,at=M.resolveURL(u),p=this.path||this.resourcePath?null:fetchModel(at);if(!p)return super.load(u,ok,step,no);const fail=e=>{(no||console.error)(e);M.itemError(at);M.itemEnd(at);};M.itemStart(at);
    p.then(b=>{this.parse(b,THREE.LoaderUtils.extractUrlBase(u),g=>{ok(g);M.itemEnd(at);},fail);empty(b);},()=>{super.load(u,ok,step,no);M.itemEnd(at);}).catch(fail);}}
export const gltfLoader=(mgr=manager)=>new ModelLoader(mgr).register(p=>new SharedPictures(p)).register(()=>new PlainGlass());
if(typeof window!=='undefined')window.__pictures=pictureStats;
