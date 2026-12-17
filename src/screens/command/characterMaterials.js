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
