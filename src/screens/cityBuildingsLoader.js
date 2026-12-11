// Expo-side loader for the city's real building models (see cityBuildings.js).
// Each GLB is 12-440 KB; loaded one at a time, a failed one is just left out.
import{GLTFLoader}from 'three/examples/jsm/loaders/GLTFLoader';
import{Asset}from 'expo-asset';
import*as FileSystem from 'expo-file-system';
import{b64ToArrayBuffer}from './command/holoMaterial';
import{ALL_NAMES}from './cityBuildings';

const FILES={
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
};

async function loadScene(mod){
  const asset=Asset.fromModule(mod);
  await asset.downloadAsync();
  const b64=await FileSystem.readAsStringAsync(asset.localUri||asset.uri,{encoding:FileSystem.EncodingType.Base64});
  const gltf=await new Promise((res,rej)=>new GLTFLoader().parse(b64ToArrayBuffer(b64),'',res,rej));
  return gltf.scene;
}
let cache=null,pending=null;
export function loadCityBuildings(){
  if(cache)return Promise.resolve(cache);
  if(pending)return pending;
  pending=(async()=>{
    const out={};
    for(const n of ALL_NAMES){
      try{out[n]=await loadScene(FILES[n]);}
      catch(e){console.warn(`CITY: building "${n}" failed to load, skipping it`,e?.message||e);}
    }
    cache=out;return out;
  })();
  pending.catch(()=>{pending=null;});
  return pending;
}
