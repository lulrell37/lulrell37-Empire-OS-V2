// Expo-side loader for THE EMPIRE city's real models (kitCity.js): Kenney City Kit Commercial / Roads / Suburban, the
// Castle Kit and the Car Kit, all CC0 (assets/models/LICENSE.md). Each GLB is 5-440 KB; loaded one at a time, a failed one is just left out.
import{GLTFLoader}from 'three/examples/jsm/loaders/GLTFLoader';
import{Asset}from 'expo-asset';
import*as FileSystem from 'expo-file-system';
import{b64ToArrayBuffer}from './command/holoMaterial';

export const FILES={
  'building-a':require('../../assets/models/city/building-a.glb'),
  'building-b':require('../../assets/models/city/building-b.glb'),
  'building-c':require('../../assets/models/city/building-c.glb'),
  'building-d':require('../../assets/models/city/building-d.glb'),
  'building-e':require('../../assets/models/city/building-e.glb'),
  'building-f':require('../../assets/models/city/building-f.glb'),
  'building-g':require('../../assets/models/city/building-g.glb'),
  'building-h':require('../../assets/models/city/building-h.glb'),
  'building-i':require('../../assets/models/city/building-i.glb'),
  'building-k':require('../../assets/models/city/building-k.glb'),
  'building-l':require('../../assets/models/city/building-l.glb'),
  'building-m':require('../../assets/models/city/building-m.glb'),
  'building-skyscraper-a':require('../../assets/models/city/building-skyscraper-a.glb'),
  'building-skyscraper-b':require('../../assets/models/city/building-skyscraper-b.glb'),
  'building-skyscraper-c':require('../../assets/models/city/building-skyscraper-c.glb'),
  'building-skyscraper-d':require('../../assets/models/city/building-skyscraper-d.glb'),
  'building-skyscraper-e':require('../../assets/models/city/building-skyscraper-e.glb'),
  'low-detail-building-a':require('../../assets/models/city/low-detail-building-a.glb'),
  'low-detail-building-b':require('../../assets/models/city/low-detail-building-b.glb'),
  'low-detail-building-c':require('../../assets/models/city/low-detail-building-c.glb'),
  'low-detail-building-g':require('../../assets/models/city/low-detail-building-g.glb'),
  'low-detail-building-h':require('../../assets/models/city/low-detail-building-h.glb'),
  'low-detail-building-m':require('../../assets/models/city/low-detail-building-m.glb'),
  'low-detail-building-wide-a':require('../../assets/models/city/low-detail-building-wide-a.glb'),
  'low-detail-building-wide-b':require('../../assets/models/city/low-detail-building-wide-b.glb'),
  'road-straight':require('../../assets/models/city/roads/road-straight.glb'),
  'road-crossroad':require('../../assets/models/city/roads/road-crossroad.glb'),
  'road-intersection':require('../../assets/models/city/roads/road-intersection.glb'),
  'road-bend-square':require('../../assets/models/city/roads/road-bend-square.glb'),
  'road-end':require('../../assets/models/city/roads/road-end.glb'),
  'road-square':require('../../assets/models/city/roads/road-square.glb'),
  'light-curved':require('../../assets/models/city/roads/light-curved.glb'),
  'traffic-light':require('../../assets/models/city/roads/traffic-light.glb'),
  'sedan':require('../../assets/models/city/cars/sedan.glb'),
  'sedan-sports':require('../../assets/models/city/cars/sedan-sports.glb'),
  'suv':require('../../assets/models/city/cars/suv.glb'),
  'taxi':require('../../assets/models/city/cars/taxi.glb'),
  'hatchback-sports':require('../../assets/models/city/cars/hatchback-sports.glb'),
  'delivery':require('../../assets/models/city/cars/delivery.glb'),
  'police':require('../../assets/models/city/cars/police.glb'),
  'building-type-a':require('../../assets/models/city/suburb/building-type-a.glb'),
  'building-type-c':require('../../assets/models/city/suburb/building-type-c.glb'),
  'building-type-e':require('../../assets/models/city/suburb/building-type-e.glb'),
  'building-type-g':require('../../assets/models/city/suburb/building-type-g.glb'),
  'building-type-i':require('../../assets/models/city/suburb/building-type-i.glb'),
  'building-type-k':require('../../assets/models/city/suburb/building-type-k.glb'),
  'building-type-m':require('../../assets/models/city/suburb/building-type-m.glb'),
  'building-type-o':require('../../assets/models/city/suburb/building-type-o.glb'),
  'tree-large':require('../../assets/models/city/suburb/tree-large.glb'),
  'tree-small':require('../../assets/models/city/suburb/tree-small.glb'),
  'fence':require('../../assets/models/city/suburb/fence.glb'),
  'road-straight-barrier':require('../../assets/models/city/roads/road-straight-barrier.glb'),
  'bridge-pillar':require('../../assets/models/city/roads/bridge-pillar.glb'),
  'wall':require('../../assets/models/city/castle/wall.glb'),
  'wall-corner':require('../../assets/models/city/castle/wall-corner.glb'),
  'wall-doorway':require('../../assets/models/city/castle/wall-doorway.glb'),
  'gate':require('../../assets/models/city/castle/gate.glb'),
  'tower-square-base':require('../../assets/models/city/castle/tower-square-base.glb'),
  'tower-square-mid':require('../../assets/models/city/castle/tower-square-mid.glb'),
  'tower-square-mid-windows':require('../../assets/models/city/castle/tower-square-mid-windows.glb'),
  'tower-square-top-roof':require('../../assets/models/city/castle/tower-square-top-roof.glb'),
  'tower-square-top-roof-high':require('../../assets/models/city/castle/tower-square-top-roof-high.glb'),
  'tower-hexagon-base':require('../../assets/models/city/castle/tower-hexagon-base.glb'),
  'tower-hexagon-mid':require('../../assets/models/city/castle/tower-hexagon-mid.glb'),
  'tower-hexagon-roof':require('../../assets/models/city/castle/tower-hexagon-roof.glb'),
  'flag-wide':require('../../assets/models/city/castle/flag-wide.glb'),
  'flag-banner-long':require('../../assets/models/city/castle/flag-banner-long.glb'),
  'rocks-large':require('../../assets/models/city/castle/rocks-large.glb'),
  'rocks-small':require('../../assets/models/city/castle/rocks-small.glb'),
  'stairs-stone':require('../../assets/models/city/castle/stairs-stone.glb'),
  'door':require('../../assets/models/city/castle/door.glb'),
  'tower-square-arch':require('../../assets/models/city/castle/tower-square-arch.glb'),
  'wall-pillar':require('../../assets/models/city/castle/wall-pillar.glb'),
};

async function loadScene(mod){
  const asset=Asset.fromModule(mod);
  await asset.downloadAsync();
  const b64=await FileSystem.readAsStringAsync(asset.localUri||asset.uri,{encoding:FileSystem.EncodingType.Base64});
  const gltf=await new Promise((res,rej)=>new GLTFLoader().parse(b64ToArrayBuffer(b64),'',res,rej));
  return gltf.scene;
}
let cache=null,pending=null;
export function loadKitScenes(){
  if(cache)return Promise.resolve(cache);
  if(pending)return pending;
  pending=(async()=>{
    const out={};
    for(const n of Object.keys(FILES)){
      try{out[n]=await loadScene(FILES[n]);}
      catch(e){console.warn(`CITY: model "${n}" failed to load, skipping it`,e?.message||e);}
    }
    cache=out;return out;
  })();
  pending.catch(()=>{pending=null;});
  return pending;
}
