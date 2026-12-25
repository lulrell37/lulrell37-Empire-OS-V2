// Loads the estates' furniture (estateCatalog.js) and places copies. Streamed (stream.js): each copy loads when he first comes
// within STREAM_R of where it stands (the model's files are fetched once and shared by every copy). Every material gets the cutaway, so a
// cabinet between the camera and the player fades like the walls do. Loads are tracked, so stills wait for them (pbr.js ready()).
import {shareTextures} from './matCache.js';
import * as THREE from 'three';
import {gltfLoader} from './gltf.js';
import {OBJLoader} from 'three/addons/loaders/OBJLoader.js';import {MTLLoader} from 'three/addons/loaders/MTLLoader.js';
import {ECAT} from './estateCatalog.js';
import {cutaway} from './textures.js';
import {manager as mgr,whenNear,EAGER,url as packed} from './stream.js';
import {dye} from './dye.js';import {silver} from './mirrors.js';import {footOf,touch,underfoot} from './underfoot.js';
const cache={};
// Light and full (owner, 2026-12-21: the lag): the Blender-made pieces (estateCatalog.js LIB) come in two versions, and the light one, about
// a fifth of the triangles and a quarter of the photos, is what stands in a room. The full one is swapped in when the camera is within
// NEAR_FULL of a piece and goes again past FAR_FULL, its geometry freed once nobody is close to any copy of it. ?props=full = always full.
export const NEAR_FULL=6.5,FAR_FULL=8.5;const twoWay=k=>{const d=ECAT[k];return !!(d.lod&&/\.glb$/.test(d.url)&&packed(d.lod)&&!EAGER&&!FULL);};
const FULL=typeof location!=='undefined'&&new URLSearchParams(location.search).get('props')==='full';
const live=new Set(),used=new Map();export const propStats=()=>({two:live.size,full:[...live].filter(o=>o.userData.full).length});
const _c=new THREE.Vector3();
export function propDetail(camera){underfoot();for(const o of live){if(!o.parent){if(o.userData.full)lighten(o);continue;}o.getWorldPosition(_c);const d=camera.position.distanceTo(_c)-(o.userData.r||0),u=o.userData;
    if(!u.full&&!u.busy&&d<NEAR_FULL&&seen(o)){u.busy=true;const n=(used.get(u.prop)||0)+1;used.set(u.prop,n);template(u.prop).then(t=>{u.busy=false;u.full=true;const i=t.s.clone(true);i.scale.copy(u.light.scale);
        const b=new THREE.Box3().setFromObject(i),c=b.getCenter(new THREE.Vector3());i.position.set(-c.x,-b.min.y,-c.z);u.fullO=i;if(u.dye)dye(i,u.prop,u.dye);u.light.removeFromParent();o.add(i);}).catch(()=>{u.busy=false;u.never=true;});}
    else if(u.full&&d>FAR_FULL)lighten(o);}}
const seen=o=>{for(let p=o;p;p=p.parent)if(!p.visible)return false;return !o.userData.never;};
function lighten(o){const u=o.userData;u.fullO.removeFromParent();u.fullO=null;u.full=false;o.add(u.light);const n=used.get(u.prop)-1;used.set(u.prop,n);
  if(!n){const p=cache[u.prop];delete cache[u.prop];p&&p.then(t=>t.s.traverse(m=>{if(m.isMesh)m.geometry.dispose();}));}}
// a copy that is gone for good (a neighbour's house taken down)
export function forget(root){root.traverse(o=>{if(live.has(o)){if(o.userData.full)lighten(o);live.delete(o);}});
  for(let i=PLACED.length-1;i>=0;i--)if(PLACED[i].group===root)PLACED.splice(i,1);}   // and nobody is sent to sit on a chair that is gone
function template(key,light=false){const ck=light?key+'@light':key;if(cache[ck])return cache[ck];const d=light?{...ECAT[key],url:ECAT[key].lod}:ECAT[key];
  // Kenney's pieces are OBJ + MTL (plain colours); everything else glTF
  const load=d.type==='obj'?new MTLLoader(mgr).setPath(d.url.replace(/[^/]+$/,'')).loadAsync(d.url.split('/').pop().replace(/\.obj$/,'.mtl'))
      .then(m=>{m.preload();return new OBJLoader(mgr).setMaterials(m).loadAsync(d.url);}).then(s=>({scene:s}))
    :gltfLoader(mgr).loadAsync(d.url).catch(e=>{if(!d.orig)throw e;console.warn('slim prop missing, using the original',key);return gltfLoader(mgr).loadAsync(d.orig);});
  return cache[ck]=load.then(g=>{const s=g.scene;
    if(key==='xRugO')s.traverse(o=>{const n=o.isMesh&&o.geometry.attributes.normal;if(!n)return;for(let i=0;i<n.count;i++)if(n.getY(i)>.55)n.setXYZ(i,0,1,0);n.needsUpdate=true;});   // its scan's normals lean out from the middle: it shone like a dome
    
    s.traverse(o=>{if(!o.isMesh)return;o.castShadow=true;o.receiveShadow=true;for(const m of[].concat(o.material)){if(m.map)m.map.colorSpace=THREE.SRGBColorSpace;cutaway(m,d.part?{}:d.wall?{wall:true}:{prop:true});}});
    silver(s,key);shareTextures(s);   // mirrors get the shared glass (mirrors.js); one copy of each photo texture across every fixture file
    const size=new THREE.Box3().setFromObject(s).getSize(new THREE.Vector3());return{s,size};});}
// place(group, key, x, y, z, yaw, {h|w|d}): bottom-centre at (x, y, z), front (+z in the model) turned by yaw
// Leaving its area (areas.js) takes the copy out of the scene; coming back puts the same object back (references held elsewhere stay good).
// every piece placed, for the things you can use (main.js: dining chairs and tables for meals; later every item's pie menu)
export const PLACED=[];
// a group moved onto its own lot (places.js: the chapel) keeps its builders' numbers: the record and the streaming use the real spot
export const place=(...a)=>stand(...a).loaded;
// stand(): the same, giving back the piece's record: rec.move(x,y,z,yaw) shifts it (loaded or still loading), rec.remove() takes it away for good (homeLive.js)
export function stand(group,key,x,y,z,yaw=0,fit){const sh=group.userData.shift,sx=sh?sh.dx:0,sz=sh?sh.dz:0,wx=x+sx,wz=z+sz;let o=null,p=null;
  const rec={group,key,x:wx,y,z:wz,yaw,o:null,gone:false,hex:null,dye(h){h=h||null;if(h===rec.hex)return;rec.hex=h;if(o){o.userData.dye=h;dye(o.userData.light||o,key,h);if(o.userData.fullO)dye(o.userData.fullO,key,h);}},move(x,y,z,yaw){rec.x=x+sx;rec.y=y;rec.z=z+sz;rec.yaw=yaw;if(o){o.position.set(x,y,z);o.rotation.y=yaw;touch(group);}},
    remove(){rec.gone=true;const i=PLACED.indexOf(rec);if(i>=0)PLACED.splice(i,1);if(o){o.removeFromParent();forget(o);touch(group);}}};PLACED.push(rec);
  rec.loaded=new Promise(res=>whenNear(wx,wz,wx,wz,()=>{if(rec.gone)return null;if(o){group.add(o);touch(group);return o;}
    if(!p){p=put(group,key,x,y,z,yaw,fit).then(v=>{o=v||null;rec.o=o;if(o&&rec.gone){o.removeFromParent();forget(o);}else if(o){rec.move(rec.x-sx,rec.y,rec.z-sz,rec.yaw);if(rec.hex){const h=rec.hex;rec.hex=null;rec.dye(h);}}return v;});res(p);}return p;},()=>{if(o){o.removeFromParent();touch(group);}}));return rec;}
function put(group,key,x,y,z,yaw,fit){const two=twoWay(key);return template(key,two).then(({s,size})=>{const f=fit||ECAT[key].fit||{};
    const k=f.h?f.h/size.y:f.w?f.w/size.x:f.d?f.d/size.z:1;   // {} = the size it was modelled at
    const inner=s.clone(true);inner.scale.setScalar(k);
    const b=new THREE.Box3().setFromObject(inner),c=b.getCenter(new THREE.Vector3());inner.position.set(-c.x,-b.min.y,-c.z);
    const o=new THREE.Group();o.userData.prop=key;o.add(inner);o.position.set(x,y,z);o.rotation.y=yaw;group.add(o);if(!ECAT[key].wall&&!ECAT[key].part)o.userData.foot=footOf(b.getSize(new THREE.Vector3()),1);touch(group);
    if(two){o.userData.light=inner;o.userData.r=Math.max(b.max.x-b.min.x,b.max.z-b.min.z)/2;live.add(o);}return o;})
  .catch(e=>{console.warn('estate prop',key,e&&e.message);});}
// instance(key): a fresh copy of a catalog model at its own modelled size, bottom-centre on its origin (kitchenScene.js: pans, food,
// plates that move about the kitchen and sit in his hands). Not streamed: whoever asks for it is near it.
// origin: keep the model's own x/z origin (a skillet's middle, not the middle of pan + long handle), only stand it on the ground
export function instance(key,{origin=false}={}){if(!ECAT[key])return Promise.resolve(null);return template(key,false).then(({s})=>{const inner=s.clone(true);
    const b=new THREE.Box3().setFromObject(inner),c=b.getCenter(new THREE.Vector3());if(origin!=='raw')inner.position.set(origin?0:-c.x,-b.min.y,origin?0:-c.z);   // 'raw': exactly as modelled (a part that turns about its own origin)
    
    const o=new THREE.Group();o.userData.prop=key;o.userData.size=b.getSize(new THREE.Vector3());o.add(inner);return o;}).catch(e=>{console.warn('kitchen model',key,e&&e.message);return null;});}
// hang(parent, key, wx, wz, {hinge, mirror}): a building part put into a parent that is already turned and placed (knock.js doors), streamed by
// the parent's place in the world. hinge: the model's -x edge sits at the parent's origin (a leaf on its pivot); mirror: the other half
export function hang(parent,key,wx,wz,{hinge=false,mirror=false}={}){let o=null;whenNear(wx,wz,wx,wz,()=>{if(o){parent.add(o);return o;}
  return template(key).then(({s})=>{const m=s.clone(true),b=new THREE.Box3().setFromObject(m);o=new THREE.Group();if(hinge)m.position.x-=b.min.x;m.position.y-=b.min.y;o.add(m);if(mirror)o.scale.x=-1;parent.add(o);return o;});},()=>{if(o)o.removeFromParent();});}
// tint(place(...), {materialName: colour}): recolour some of a copy's materials (Kenney's 'carpet' fabric, say) on a copy of each material,
// so other copies of the same model keep their colours. Resolves with the copy.
export function tint(pr,map){return Promise.resolve(pr).then(ob=>{if(!ob)return ob;ob.traverse(m=>{if(!m.isMesh)return;
  const ms=[].concat(m.material).map(mt=>{const c=mt&&map[mt.name];if(!c)return mt;const n=cutaway(mt.clone(),mt.userData.wall?{wall:true}:{prop:true});n.color=new THREE.Color(c);return n;});
  m.material=Array.isArray(m.material)?ms:ms[0];});return ob;});}
