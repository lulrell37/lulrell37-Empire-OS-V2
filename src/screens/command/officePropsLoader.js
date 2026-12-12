// Expo-side loader for the office's real furniture models (see officeProps.js).
// Each GLB is small (<0.5 MB, textures capped at 512px) and loaded one at a
// time; a failure only drops that prop, the box version stays.
import{GLTFLoader}from 'three/examples/jsm/loaders/GLTFLoader';
import{Asset}from 'expo-asset';
import*as FileSystem from 'expo-file-system';
import{b64ToArrayBuffer}from './holoMaterial';
import{PROP_SPECS,fitPropLod}from './officeProps';

const FILES={
  metal_office_desk:require('../../../assets/models/props/metal_office_desk.glb'),
  metal_office_desk_far:require('../../../assets/models/props/metal_office_desk_far.glb'),
  modern_arm_chair_01:require('../../../assets/models/props/modern_arm_chair_01.glb'),
  modern_arm_chair_01_far:require('../../../assets/models/props/modern_arm_chair_01_far.glb'),
  classic_laptop:require('../../../assets/models/props/classic_laptop.glb'),
  desk_lamp_arm_01:require('../../../assets/models/props/desk_lamp_arm_01.glb'),
  sofa_02:require('../../../assets/models/props/sofa_02.glb'),
  sofa_02_far:require('../../../assets/models/props/sofa_02_far.glb'),
  modern_coffee_table_01:require('../../../assets/models/props/modern_coffee_table_01.glb'),
  modern_coffee_table_01_far:require('../../../assets/models/props/modern_coffee_table_01_far.glb'),
  wooden_bookshelf_worn:require('../../../assets/models/props/wooden_bookshelf_worn.glb'),
  wooden_bookshelf_worn_far:require('../../../assets/models/props/wooden_bookshelf_worn_far.glb'),
  wall_clock:require('../../../assets/models/props/wall_clock.glb'),
  wall_clock_far:require('../../../assets/models/props/wall_clock_far.glb'),
  kenney_pottedPlant:require('../../../assets/models/props/kenney_pottedPlant.glb'),
  kenney_lampRoundFloor:require('../../../assets/models/props/kenney_lampRoundFloor.glb'),
  kenney_bookcaseClosed:require('../../../assets/models/props/kenney_bookcaseClosed.glb'),
  kenney_rugRectangle:require('../../../assets/models/props/kenney_rugRectangle.glb'),
  kenney_sideTableDrawers:require('../../../assets/models/props/kenney_sideTableDrawers.glb'),
  kenney_coatRackStanding:require('../../../assets/models/props/kenney_coatRackStanding.glb'),
  kenney_kitchenCoffeeMachine:require('../../../assets/models/props/kenney_kitchenCoffeeMachine.glb'),
  kenney_chairDesk:require('../../../assets/models/props/kenney_chairDesk.glb'),
  kenney_computerScreen:require('../../../assets/models/props/kenney_computerScreen.glb'),
  kenney_computerKeyboard:require('../../../assets/models/props/kenney_computerKeyboard.glb'),
  kenney_kitchenCabinet:require('../../../assets/models/props/kenney_kitchenCabinet.glb'),
  kenney_kitchenCabinetUpper:require('../../../assets/models/props/kenney_kitchenCabinetUpper.glb'),
  kenney_kitchenFridgeSmall:require('../../../assets/models/props/kenney_kitchenFridgeSmall.glb'),
  kenney_trashcan:require('../../../assets/models/props/kenney_trashcan.glb'),
  kenney_loungeChairRelax:require('../../../assets/models/props/kenney_loungeChairRelax.glb'),
  kenney_pillow:require('../../../assets/models/props/kenney_pillow.glb'),
  kenney_bookcaseOpen:require('../../../assets/models/props/kenney_bookcaseOpen.glb'),
  metal_stool_01:require('../../../assets/models/props/metal_stool_01.glb'),
  round_wooden_table_01:require('../../../assets/models/props/round_wooden_table_01.glb'),
  planter_box_01:require('../../../assets/models/props/planter_box_01.glb'),
  steel_frame_shelves_01:require('../../../assets/models/props/steel_frame_shelves_01.glb'),
  kaykit_pictureframe_large_A:require('../../../assets/models/props/kaykit_pictureframe_large_A.glb'),
  kaykit_book_set:require('../../../assets/models/props/kaykit_book_set.glb'),
  kaykit_cactus_medium_A:require('../../../assets/models/props/kaykit_cactus_medium_A.glb'),
};

async function loadScene(mod){
  const asset=Asset.fromModule(mod);
  await asset.downloadAsync();
  const b64=await FileSystem.readAsStringAsync(asset.localUri||asset.uri,{encoding:FileSystem.EncodingType.Base64});
  const gltf=await new Promise((res,rej)=>new GLTFLoader().parse(b64ToArrayBuffer(b64),'',res,rej));
  return gltf.scene;
}
let cache=null,pending=null;
export function loadOfficeProps(){
  if(cache)return Promise.resolve(cache);
  if(pending)return pending;
  pending=(async()=>{
    const out={};
    for(const [name,spec] of Object.entries(PROP_SPECS)){
      try{
        const near=await loadScene(FILES[spec.file]);
        const far=FILES[spec.file+'_far']?await loadScene(FILES[spec.file+'_far']):null;
        out[name]=fitPropLod(near,far,spec.w,spec.yaw,{cut:spec.cut||0});
      }catch(e){console.warn(`OFFICE: prop "${name}" failed to load, keeping the plain version`,e?.message||e);}
    }
    cache=out;return out;
  })();
  pending.catch(()=>{pending=null;});
  return pending;
}
