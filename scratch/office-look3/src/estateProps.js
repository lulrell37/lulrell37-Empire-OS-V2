// Loads the estates' furniture (estateCatalog.js) and places copies. Streamed (stream.js): each copy loads when he first comes
// within STREAM_R of where it stands (the model's files are fetched once and shared by every copy). Every material gets the cutaway, so a
// cabinet between the camera and the player fades like the walls do. Loads are tracked, so stills wait for them (pbr.js ready()).
import {shareTextures} from './matCache.js';
import * as THREE from 'three';
import {gltfLoader} from './gltf.js';
import {OBJLoader} from 'three/addons/loaders/OBJLoader.js';import {MTLLoader} from 'three/addons/loaders/MTLLoader.js';
import {ECAT} from './estateCatalog.js';
import {cutaway} from './textures.js';
import {manager as mgr,whenNear} from './stream.js';
const cache={};
function template(key){if(cache[key])return cache[key];const d=ECAT[key];
  // Kenney's pieces are OBJ + MTL (plain colours); everything else glTF
  const load=d.type==='obj'?new MTLLoader(mgr).setPath(d.url.replace(/[^/]+$/,'')).loadAsync(d.url.split('/').pop().replace(/\.obj$/,'.mtl'))
      .then(m=>{m.preload();return new OBJLoader(mgr).setMaterials(m).loadAsync(d.url);}).then(s=>({scene:s}))
    :gltfLoader(mgr).loadAsync(d.url);
  return cache[key]=load.then(g=>{const s=g.scene;
    s.traverse(o=>{if(!o.isMesh)return;o.castShadow=true;o.receiveShadow=true;for(const m of[].concat(o.material)){if(m.map)m.map.colorSpace=THREE.SRGBColorSpace;cutaway(m,d.part?{}:d.wall?{wall:true}:{prop:true});}});
    shareTextures(s);   // one copy of each photo texture across every fixture file
    const size=new THREE.Box3().setFromObject(s).getSize(new THREE.Vector3());return{s,size};});}
// place(group, key, x, y, z, yaw, {h|w|d}): bottom-centre at (x, y, z), front (+z in the model) turned by yaw
// Leaving its area (areas.js) takes the copy out of the scene; coming back puts the same object back (references held elsewhere stay good).
export function place(group,key,x,y,z,yaw=0,fit){let o=null,p=null;return new Promise(res=>whenNear(x,z,x,z,()=>{if(o){group.add(o);return o;}
    if(!p){p=put(group,key,x,y,z,yaw,fit).then(v=>{o=v||null;return v;});res(p);}return p;},()=>{if(o)o.removeFromParent();}));}
function put(group,key,x,y,z,yaw,fit){return template(key).then(({s,size})=>{const f=fit||ECAT[key].fit;
    const k=f.h?f.h/size.y:f.w?f.w/size.x:f.d/size.z;const inner=s.clone(true);inner.scale.setScalar(k);
    const b=new THREE.Box3().setFromObject(inner),c=b.getCenter(new THREE.Vector3());inner.position.set(-c.x,-b.min.y,-c.z);
    const o=new THREE.Group();o.userData.prop=key;o.add(inner);o.position.set(x,y,z);o.rotation.y=yaw;group.add(o);return o;})
  .catch(e=>{console.warn('estate prop',key,e&&e.message);});}
// hang(parent, key, wx, wz, {hinge, mirror}): a building part put into a parent that is already turned and placed (knock.js doors), streamed by
// the parent's place in the world. hinge: the model's -x edge sits at the parent's origin (a leaf on its pivot); mirror: the other half
export function hang(parent,key,wx,wz,{hinge=false,mirror=false}={}){let o=null;whenNear(wx,wz,wx,wz,()=>{if(o){parent.add(o);return o;}
  return template(key).then(({s})=>{const m=s.clone(true),b=new THREE.Box3().setFromObject(m);o=new THREE.Group();if(hinge)m.position.x-=b.min.x;m.position.y-=b.min.y;o.add(m);if(mirror)o.scale.x=-1;parent.add(o);return o;});},()=>{if(o)o.removeFromParent();});}
// tint(place(...), {materialName: colour}): recolour some of a copy's materials (Kenney's 'carpet' fabric, say) on a copy of each material,
// so other copies of the same model keep their colours. Resolves with the copy.
export function tint(pr,map){return Promise.resolve(pr).then(ob=>{if(!ob)return ob;ob.traverse(m=>{if(!m.isMesh)return;
  const ms=[].concat(m.material).map(mt=>{const c=mt&&map[mt.name];if(!c)return mt;const n=cutaway(mt.clone(),mt.userData.wall?{wall:true}:{prop:true});n.color=new THREE.Color(c);return n;});
  m.material=Array.isArray(m.material)?ms:ms[0];});return ob;});}
