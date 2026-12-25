import {slim} from './slimProps.js';import {ECAT} from './estateCatalog.js';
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
// The toy furniture is out (2026-12-25): the office, the public restrooms and the staff kitchens use the same modelled pieces the homes do. fit.box = [w,h,d] stretches a
// cabinet to the place it has to fill; anything the game no longer asks for is not loaded.
const est=(k,fit,rot=0)=>({...ECAT[k],type:'gltf',fit:fit||(ECAT[k].fit&&Object.keys(ECAT[k].fit).length?ECAT[k].fit:{k:1}),rot,src:ECAT[k].src||'ours'});
Object.assign(CAT,{chair:est('xOChair',null,Math.PI),laptop:est('laptop'),sofa:est('jkSofa',{w:2.4}),armchair:est('jkArm',{w:1.1}),coffee:est('jkTable',{w:1.3}),rug:est('xRug',{w:3.2}),bookcase:est('xBooks',{h:2.2}),bookcaseC:est('xBooks',{h:2.2}),
 plant:est('grFig',{h:1.9}),lamp:est('fdTorch'),relax:est('unWing',null,Math.PI),books:est('ebooks',{w:.34}),bookset:est('ebooks',{w:.42}),filing:est('pdFiles',{h:1.1}),coffeeMachine:est('jkCoffee',{h:.42}),kmicro:est('kettle',{h:.27}),
 fridge:est('jkFridge'),fridgeBig:est('jkFridge'),cab:est('jkBase',{box:[1,.92,.66]}),cabD:est('jkBase',{box:[1,.92,.66]}),kSink:est('jkSink',{box:[1,1.215,.66]}),stove:est('xRange'),stool:est('jkStool'),cactus:est('anthurium',{h:.36}),pillow:est('pillows',{w:.5}),
 safe:est('nlSafe',{h:.95}),print:est('pdPrinter'),cooler:est('pdCooler'),globe:est('unGlobe',{h:.5}),camrig:est('lbCam'),pend:est('mlPend1'),cabinet:est('mcab',{w:2}),paint1:est('unPaint2',{w:1.3}),paint2:est('mlArt4',{w:1.8}),trough:est('grTrough'),
 toilet:est('xToilet'),bathSink:est('xVan1'),mirror:est('xMirO'),shower:est('xShower')});
for(const k of ['screen','kb','speaker','trash','box','radio','blender','tv','sideTable','cabUp','washer','bathCab','bathtub','art','shelf','dart','coatrack'])delete CAT[k];
// the heaviest Poly Haven props use their slim copies (slimProps.js)
slim(CAT);
