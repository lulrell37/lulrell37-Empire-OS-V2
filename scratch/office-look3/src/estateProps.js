// Loads the estates' furniture (estateCatalog.js) from the inlined pack and places copies. Every material gets the cutaway, so a
// cabinet between the camera and the player fades like the walls do. Loads are tracked, so stills wait for them (pbr.js ready()).
import * as THREE from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {ECAT} from './estateCatalog.js';
import {cutaway} from './textures.js';
import {track} from './pbr.js';
const PACK=(typeof window!=='undefined'&&window.__PACK)||{};
const mgr=new THREE.LoadingManager();mgr.setURLModifier(u=>{const k=u.replace(/^.*?(?=assets\/)/,'');return PACK[k]||PACK[decodeURI(k)]||u;});
const cache={};
function template(key){if(cache[key])return cache[key];const d=ECAT[key];
  return cache[key]=new GLTFLoader(mgr).loadAsync(d.url).then(g=>{const s=g.scene;
    s.traverse(o=>{if(!o.isMesh)return;o.castShadow=true;o.receiveShadow=true;for(const m of[].concat(o.material)){if(m.map)m.map.colorSpace=THREE.SRGBColorSpace;cutaway(m);}});
    const size=new THREE.Box3().setFromObject(s).getSize(new THREE.Vector3());return{s,size};});}
// place(group, key, x, y, z, yaw, {h|w|d}): bottom-centre at (x, y, z), front (+z in the model) turned by yaw
export function place(group,key,x,y,z,yaw=0,fit){const p=template(key).then(({s,size})=>{const f=fit||ECAT[key].fit;
    const k=f.h?f.h/size.y:f.w?f.w/size.x:f.d/size.z;const inner=s.clone(true);inner.scale.setScalar(k);
    const b=new THREE.Box3().setFromObject(inner),c=b.getCenter(new THREE.Vector3());inner.position.set(-c.x,-b.min.y,-c.z);
    const o=new THREE.Group();o.add(inner);o.position.set(x,y,z);o.rotation.y=yaw;group.add(o);return o;})
  .catch(e=>{console.warn('estate prop',key,e&&e.message);});track(p);return p;}
