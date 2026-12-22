// Slim copies of the heaviest Poly Haven props (2026-12-21, the lag work): tools/interiors/slim_ph.py writes
// assets/models/interior/ph_<name>.glb (+ _lod.glb) with only the meshes nobody can see the detail of reduced (potted_plant_02's soil
// was 54,000 triangles, the candlestick 213,000). slim(catalog) points those entries at the slim file and its low-detail version,
// keeping the original as orig (the loaders fall back to it if the slim file isn't in the build). Plain data, no three.js.
export const SLIM=new Set(['potted_plant_02','potted_plant_01','wooden_candlestick','treasure_chest','brass_candleholders',
  'Lantern_01','lion_head','vintage_cabinet_01']);
export function slim(cat){for(const d of Object.values(cat)){const m=d&&d.url&&/\/([^/]+)\.gltf$/.exec(d.url);
    if(m&&SLIM.has(m[1])&&!d.lod){d.orig=d.url;d.url=`assets/models/interior/ph_${m[1]}.glb`;d.lod=`assets/models/interior/ph_${m[1]}_lod.glb`;}}
  return cat;}
