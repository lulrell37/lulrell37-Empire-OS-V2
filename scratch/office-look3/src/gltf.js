// The game's model loader: three's GLTFLoader plus shared pictures. The build (split-glb.mjs) takes every photo out of the .glb files
// and stores each different one once as assets/tex/<hash>.<ext> (2026-12-18: 4,564 embedded pictures, 227 MB, were only 550 different
// ones, 46 MB; the concrete's relief map alone sat in nearly every car). Here a picture is downloaded and decoded once however many
// models use it: each model still gets its own THREE.Texture (its own wrap / colour settings, safe to dispose on its own), but they all
// hang on one THREE.Source, and three keeps one GPU copy per source, freed when the last texture using it is disposed.
import * as THREE from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {manager,url} from './stream.js';
const FILTER={9728:THREE.NearestFilter,9729:THREE.LinearFilter,9984:THREE.NearestMipmapNearestFilter,9985:THREE.LinearMipmapNearestFilter,9986:THREE.NearestMipmapLinearFilter,9987:THREE.LinearMipmapLinearFilter};
const WRAP={33071:THREE.ClampToEdgeWrapping,33648:THREE.MirroredRepeatWrapping,10497:THREE.RepeatWrapping};
// address -> {p: the load in flight, ref: WeakRef to its Source}. Weak, so a picture nothing on the map uses any more leaves memory;
// coming back loads it again from the browser's cache.
const sources=new Map();export const pictureStats={loads:0,shared:0};
const bitmaps=typeof createImageBitmap!=='undefined';
function source(u){const have=sources.get(u),alive=have&&(have.p||have.ref.deref());if(alive){pictureStats.shared++;return Promise.resolve(alive);}
  pictureStats.loads++;const e={ref:null,p:null};sources.set(u,e);
  const L=bitmaps?new THREE.ImageBitmapLoader(manager):new THREE.ImageLoader(manager);   // the same decode settings GLTFLoader uses
  e.p=L.loadAsync(u).then(img=>{const s=new THREE.Source(img);s.needsUpdate=true;s.shared=true;e.ref=new WeakRef(s);e.p=null;return s;});
  e.p.catch(()=>sources.delete(u));return e.p;}
class SharedPictures{constructor(parser){this.parser=parser;this.name='EMPIRE_shared_pictures';}
  loadTexture(i){const P=this.parser,J=P.json,def=J.textures[i],im=def.source!=null&&J.images[def.source];
    const u=im&&im.uri&&/^assets\/tex\//.test(im.uri)&&url(im.uri);if(!u)return null;   // embedded or ordinary pictures: three's own way
    return source(u).then(src=>{const t=new THREE.Texture();t.source=src;t.version=1;   // not needsUpdate: that would re-upload the shared picture
      t.flipY=false;t.name=def.name||im.name||im.uri;const s=(J.samplers||[])[def.sampler]||{};
      t.magFilter=FILTER[s.magFilter]||THREE.LinearFilter;t.minFilter=FILTER[s.minFilter]||THREE.LinearMipmapLinearFilter;
      t.wrapS=WRAP[s.wrapS]||THREE.RepeatWrapping;t.wrapT=WRAP[s.wrapT]||THREE.RepeatWrapping;P.associations.set(t,{textures:i});return t;})
      .catch(e=>{console.warn('model picture failed',im.uri,e&&e.message);return null;});}}
// Glass that refracts (KHR_materials_transmission: glass block, shower and pendant glass) makes three.js draw the WHOLE scene a second
// time whenever one piece of it is in view. Found 2026-12-18 with draws.mjs: one glass-block house doubled the suburbs, 541 draws to
// 1,082. Here it becomes ordinary see-through glass: same tint, gloss and reflections, no second drawing.
export function plainGlass(m){if(!m||!(m.transmission>0))return m;const rough=m.roughness||0,frosted=rough>.2;m.transmission=0;m.transparent=true;
  m.opacity=/water/i.test(m.name)?.5:frosted?.72:.26;m.depthWrite=false;if(!frosted)m.roughness=Math.min(rough,.08);m.envMapIntensity=Math.max(m.envMapIntensity||1,1.3);m.needsUpdate=true;return m;}
class PlainGlass{constructor(){this.name='EMPIRE_plain_glass';}
  afterRoot(g){for(const s of g.scenes||[])s.traverse(o=>{if(o.material)[].concat(o.material).forEach(plainGlass);});}}
export const gltfLoader=(mgr=manager)=>new GLTFLoader(mgr).register(p=>new SharedPictures(p)).register(()=>new PlainGlass());
if(typeof window!=='undefined')window.__pictures=pictureStats;
