import {slim} from './slimProps.js';
// One mixed catalog (all CC0): Poly Haven (ph), Kenney Furniture Kit (ken), KayKit Furniture Bits (kay).
// fit: {h|w|d: meters} scales uniformly; rot: extra Y rotation (radians)
const K='assets/kenney/', Y='assets/kaykit/', P='assets/ph/';
const ken=(n,fit,rot=0)=>({url:K+n+'.obj',type:'obj',fit,rot,src:'Kenney Furniture Kit'});
const kay=(n,fit,rot=0)=>({url:Y+n+'.gltf',type:'gltf',fit,rot,src:'KayKit Furniture Bits'});
const ph=(n,fit,rot=0)=>({url:P+n+'/'+n+'.gltf',type:'gltf',fit,rot,src:'Poly Haven'});
export const CAT={
 desk:ph('metal_office_desk',{w:1.7}), chair:ken('chairDesk',{h:.95}), screen:ken('computerScreen',{h:.5}), kb:ken('computerKeyboard',{w:.45}),
 laptop:ken('laptop',{w:.36}), sofa:ph('sofa_02',{w:2.3}), coffee:ph('modern_coffee_table_01',{w:1.1}), shelf:ph('steel_frame_shelves_01',{h:2.0}),
 bookcase:ken('bookcaseOpen',{h:2.0}), bookcaseC:ken('bookcaseClosed',{h:1.9}), woodshelf:ph('wooden_bookshelf_worn',{h:2.0}),
 plant:ken('pottedPlant',{h:1.2}), plant2:ph('potted_plant_02',{h:1.1}), planter:ph('planter_box_01',{w:1.0}), lamp:ken('lampRoundFloor',{h:1.6}),
 stool:ph('metal_stool_01',{h:.78}), table:ph('round_wooden_table_01',{w:1.2}), rug:ken('rugRectangle',{w:3.2}), armchair:ph('modern_arm_chair_01',{h:.85}),
 relax:ken('loungeChairRelax',{h:.95}), speaker:ken('speaker',{h:.8}), art:kay('pictureframe_large_A',{w:1.1}), books:ken('books',{w:.3}),
 bookset:kay('book_set',{w:.4}), encyc:ph('book_encyclopedia_set_01',{w:.5}), chalk:ph('standing_chalkboard_01',{h:1.5}), camera:ph('Camera_01',{h:.32}),
 rack:ph('worn_metal_rack',{h:1.9}), drawer:ph('drawer_cabinet',{h:1.0}), filing:ken('sideTableDrawers',{h:1.1}), deskLamp:ph('desk_lamp_arm_01',{h:.5}),
 clock:ph('wall_clock',{w:.4}), dart:ph('dartboard',{w:.45}), cab:ken('kitchenCabinet',{w:1.0}), cabD:ken('kitchenCabinetDrawer',{w:1.0}),
 cabUp:ken('kitchenCabinetUpper',{w:1.0}), coffeeMachine:ken('kitchenCoffeeMachine',{h:.42}), fridge:ken('kitchenFridgeSmall',{h:1.0}),
 trash:ken('trashcan',{h:.5}), coatrack:ken('coatRackStanding',{h:1.7}), box:ken('cardboardBoxClosed',{w:.5}), radio:ken('radio',{w:.3}),
 tv:ken('televisionModern',{w:1.0}), kmicro:ken('kitchenMicrowave',{w:.5}), blender:ken('kitchenBlender',{h:.35}), cactus:kay('cactus_medium_A',{h:.5}),
 pillow:ken('pillow',{w:.4}), sideTable:ken('sideTable',{w:.55}),
 // bathrooms + kitchens everywhere (amenities.js, owner 2026-12-12)
 toilet:ken('toilet',{h:.8}), bathSink:ken('bathroomSink',{h:.92}), shower:ken('shower',{h:2.1}), bathtub:ken('bathtub',{w:1.7}),
 mirror:ken('bathroomMirror',{h:.8}), bathCab:ken('bathroomCabinet',{h:.85}), fridgeBig:ken('kitchenFridge',{h:1.9}),
 stove:ken('kitchenStove',{h:.92}), kSink:ken('kitchenSink',{h:.92}), washer:ken('washer',{h:.9})};
// the heaviest Poly Haven props use their slim copies (slimProps.js)
slim(CAT);
