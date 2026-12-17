// Surface detail for the photo-built people's FULL-DETAIL copies (tools/characters/pbr_upgrade.py puts a normal map and a
// roughness map on the skin and the garments of every <id>.glb; the far-camera <id>_lod.glb copies carry none).
// three's GLTFLoader already turns glTF's normalTexture / metallicRoughnessTexture into normalMap / roughnessMap on the
// MeshStandardMaterial; this makes sure they are set up right and reports what was found, so a GLB rebuilt without the
// maps shows up as `normal: 0` instead of quietly rendering flat. Pure three.js: the app (officeCharacter.js) and the
// render viewer (tools/characters/viewer) use the same code.
import*as THREE from 'three';

const mats=(o)=>Array.isArray(o.material)?o.material:[o.material];

// root: a loaded GLTF scene (or a clone). Returns {meshes, normal, rough, dropped} counts (dropped = maps over maxTextureSize).
export function prepareDetailMaterials(root,{anisotropy=4,maxTextureSize=Infinity}={}){
  const seen=new Set();let meshes=0,normal=0,rough=0,dropped=0;
  const tooBig=(t)=>{const im=t&&t.image;return!!im&&Math.max(im.width||0,im.height||0)>maxTextureSize;};
  root.traverse(o=>{
    if(!o.isMesh||!o.material)return;
    meshes++;
    mats(o).forEach(m=>{
      if(!m||seen.has(m))return;seen.add(m);
      // bigger than the GPU can take: without this the map uploads as nothing and the normals point the wrong way
      if(m.normalMap&&tooBig(m.normalMap)){m.normalMap=null;dropped++;}
      if(m.roughnessMap&&tooBig(m.roughnessMap)){
        if(m.metalnessMap===m.roughnessMap)m.metalnessMap=null;
        m.roughnessMap=null;dropped++;
        const r=m.userData&&m.userData.pbr_rough_factor;if(r!=null)m.roughness=r; // the material's roughness before the map
      }
      if(m.normalMap){
        normal++;
        m.normalMap.colorSpace=THREE.NoColorSpace;       // data, not colour (the loader does this too; a rebuilt GLB might not)
        m.normalMap.anisotropy=Math.max(m.normalMap.anisotropy||1,anisotropy);
        if(!m.normalScale)m.normalScale=new THREE.Vector2(1,1);
      }
      if(m.roughnessMap){
        rough++;
        m.roughnessMap.colorSpace=THREE.NoColorSpace;
        m.roughnessMap.anisotropy=Math.max(m.roughnessMap.anisotropy||1,anisotropy);
      }
      if(m.map)m.map.anisotropy=Math.max(m.map.anisotropy||1,anisotropy);
      m.needsUpdate=true;
    });
  });
  return{meshes,normal,rough,dropped};
}

// Frees the GPU copies of a full-detail body's textures when the camera has moved away. three keeps each texture's
// image, so if the camera comes back they are uploaded again on the next frame that draws them. This is what keeps
// the bigger maps to the ONE person in close-up instead of everyone the camera has ever visited.
export function releaseDetailTextures(root){
  const seen=new Set();let n=0;
  root.traverse(o=>{
    if(!o.isMesh||!o.material)return;
    mats(o).forEach(m=>{
      if(!m)return;
      ['map','normalMap','roughnessMap','metalnessMap','alphaMap'].forEach(k=>{const t=m[k];if(t&&!seen.has(t)){seen.add(t);t.dispose();n++;}});
    });
  });
  return n;
}

// Detail maps on / off for ONE body's full-detail copy, without touching any other body: the body's materials are cloned
// once (a cached GLTF shares its materials between every body made from it), the normal / roughness maps are kept in
// userData and put back or taken off. Off = the body still draws its full-detail geometry and colour texture, just without
// the relief maps. Returns the textures it took off (so the caller can free their GPU copies when nobody else uses them).
const MAP_KEYS=['normalMap','roughnessMap','metalnessMap'];
export function ownMaterials(root){
  if(root.userData.ownMaterials)return;
  const done=new Map();
  root.traverse(o=>{
    if(!o.isMesh||!o.material)return;
    const one=(m)=>{if(!m)return m;if(!done.has(m)){const c=m.clone();c.userData={...(m.userData||{})};done.set(m,c);}return done.get(m);};
    o.material=Array.isArray(o.material)?o.material.map(one):one(o.material);
  });
  root.userData.ownMaterials=true;
}
export function setDetailMaps(root,on){
  on=!!on;
  if(root.userData.detailMaps===on)return[];
  ownMaterials(root);
  const off=new Set(),seen=new Set();
  root.traverse(o=>{
    if(!o.isMesh||!o.material)return;
    mats(o).forEach(m=>{
      if(!m||seen.has(m))return;seen.add(m);
      const ud=m.userData;
      if(!ud.detailSaved){ud.detailSaved={};MAP_KEYS.forEach(k=>{ud.detailSaved[k]=m[k]||null;});ud.detailRough=m.roughness;}
      const has=MAP_KEYS.some(k=>ud.detailSaved[k]);
      if(!has)return;
      if(on){MAP_KEYS.forEach(k=>{m[k]=ud.detailSaved[k];});m.roughness=ud.detailRough;}
      else{
        MAP_KEYS.forEach(k=>{if(m[k])off.add(m[k]);m[k]=null;});
        // with no roughness map the factor alone sets the surface: the material's own roughness from before the map
        const r=ud.pbr_rough_factor;if(r!=null)m.roughness=r;
      }
      m.needsUpdate=true;
    });
  });
  root.userData.detailMaps=on;
  return[...off];
}

// Which bodies may wear the detail maps: the nearest `max` of those showing their full-detail copy. Pure bookkeeping
// (no three), so it is tested on its own. A body is {lastDist, lastSeen}; `drop(b)` is called for one that loses its place.
export function makeDetailBudget(max,{staleMs=2000,now=()=>Date.now()}={}){
  const holders=new Set();
  return{
    holders,
    has:(b)=>holders.has(b),
    release(b){holders.delete(b);},
    claim(b,drop){
      if(holders.has(b))return true;
      const t=now();
      for(const h of [...holders])if(t-(h.lastSeen||0)>staleMs){holders.delete(h);drop&&drop(h);}  // its place hidden, nobody updates it
      if(holders.size<max){holders.add(b);return true;}
      let far=null;for(const h of holders)if(!far||h.lastDist>far.lastDist)far=h;
      if(far&&far.lastDist>b.lastDist+0.5){holders.delete(far);drop&&drop(far);holders.add(b);return true;}
      return false;
    },
  };
}
