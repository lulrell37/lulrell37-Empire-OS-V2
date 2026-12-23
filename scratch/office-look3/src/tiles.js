// Ground that covers the whole map, drawn only where he's looking (owner, 2026-12-23: "the most we can do about lag"). The grass was one
// sheet of 576,000 triangles sent to the screen every frame, behind him and over the hills included: a quarter of the picture's work.
// Each sheet is cut into tiles that share the same points (nothing copied, nothing moved, the same triangles), and the engine skips the
// tiles out of view. The first tile stays the mesh itself, the others hang under it, so whatever knows the mesh still finds it.
import * as THREE from 'three';
// triangle lists of at most max triangles each, cut at the middle of the longer side
export function cut(pos,idx,max){const n=idx.length/3,cx=new Float32Array(n),cz=new Float32Array(n);
  for(let t=0;t<n;t++){let x=0,z=0;for(let k=0;k<3;k++){const i=idx[t*3+k];x+=pos.getX(i);z+=pos.getZ(i);}cx[t]=x/3;cz[t]=z/3;}
  const out=[],go=(T)=>{if(T.length<=max){out.push(T);return;}let a=1e9,b=-1e9,c=1e9,d=-1e9;for(const t of T){a=Math.min(a,cx[t]);b=Math.max(b,cx[t]);c=Math.min(c,cz[t]);d=Math.max(d,cz[t]);}
    const K=b-a>d-c?cx:cz;T.sort((p,q)=>K[p]-K[q]);const h=T.length>>1;go(T.slice(0,h));go(T.slice(h));};
  go(Uint32Array.from({length:n},(_,i)=>i));return out;}
export function tile(m,max=20000){const g=m.geometry,pos=g&&g.attributes.position,ix=g&&g.index;if(!m.isMesh||m.isInstancedMesh||m.isSkinnedMesh||!pos||!ix||Array.isArray(m.material)||ix.count/3<=max*1.4||m.userData.tiled)return 0;
  const src=ix.array,A=src.constructor,parts=cut(pos,src,max),v=new THREE.Vector3(),geos=parts.map(T=>{const I=new A(T.length*3),box=new THREE.Box3();T.forEach((t,i)=>{for(let k=0;k<3;k++){const j=I[i*3+k]=src[t*3+k];box.expandByPoint(v.fromBufferAttribute(pos,j));}});
    const q=new THREE.BufferGeometry();for(const k in g.attributes)q.setAttribute(k,g.attributes[k]);q.setIndex(new THREE.BufferAttribute(I,1));q.boundingBox=box;q.boundingSphere=box.getBoundingSphere(new THREE.Sphere());q.name=g.name;return q;});
  m.userData.tiled=geos.length;m.frustumCulled=true;m.geometry=geos[0];g.setIndex(null);
  for(const q of geos.slice(1)){const c=new THREE.Mesh(q,m.material);c.name=m.name;c.receiveShadow=m.receiveShadow;c.castShadow=m.castShadow;c.renderOrder=m.renderOrder;c.matrixAutoUpdate=false;Object.assign(c.userData,m.userData);m.add(c);}
  return geos.length;}
export const WIDE=/^(grass-land|way-|beach$|hills-around|river-bank)/;
export function tileWorld(root,max){const L=[];root.traverse(o=>{if(o.isMesh&&WIDE.test(o.name))L.push(o);});return L.reduce((a,o)=>a+tile(o,max),0);}
