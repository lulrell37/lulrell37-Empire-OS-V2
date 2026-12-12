// Office model catalog: every entry is a real model file from one of the approved CC0 packs.
//   kenney     = Kenney "Furniture Kit" (OBJ+MTL)            https://kenney.nl  (opengameart.org/content/furniture-kit)
//   quaternius = Quaternius "Ultimate House Interior Pack" + "Modular Sci-Fi" props (GLB)  https://quaternius.com
//   ph         = Poly Haven models (glTF + 1k textures)      https://polyhaven.com
//   kaykit     = KayKit Furniture Bits (glTF) -- part of the 380/381 approved mix, kept
// fit: {h|w|d} metres, uniform scale to that size.
const K=(n,fit)=>({pack:'kenney',file:n,fit});
const Q=(d,n,fit)=>({pack:'quaternius',dir:d,file:n,fit});
const P=(n,fit)=>({pack:'ph',file:n,fit});
const Y=(n,fit)=>({pack:'kaykit',file:n,fit});
export const CAT={
 // Kenney
 desk:K('desk',{w:1.8}),chairDesk:K('chairDesk',{h:.98}),screen:K('computerScreen',{h:.5}),kb:K('computerKeyboard',{w:.45}),laptopK:K('laptop',{w:.38}),
 bookcaseOpen:K('bookcaseOpen',{h:2.0}),bookcaseClosed:K('bookcaseClosed',{h:1.9}),pottedPlant:K('pottedPlant',{h:1.2}),lampFloor:K('lampRoundFloor',{h:1.65}),
 loungeSofa:K('loungeSofa',{w:2.3}),tableCoffeeK:K('tableCoffee',{w:1.1}),stoolBar:K('stoolBar',{h:.78}),rugRect:K('rugRectangle',{w:3.2}),rugRound:K('rugRound',{w:2.4}),
 coffeeMachine:K('kitchenCoffeeMachine',{h:.42}),cabinet:K('kitchenCabinet',{w:1.0}),cabinetUp:K('kitchenCabinetUpper',{w:1.0}),fridge:K('kitchenFridgeSmall',{h:1.0}),
 speaker:K('speaker',{h:.8}),tv:K('televisionModern',{w:1.4}),booksK:K('books',{w:.3}),coatRack:K('coatRackStanding',{h:1.7}),sideDrawers:K('sideTableDrawers',{h:1.1}),
 relax:K('loungeChairRelax',{h:.95}),sideTable:K('sideTable',{w:.55}),lampSq:K('lampSquareTable',{h:.5}),radio:K('radio',{w:.3}),
 // Quaternius
 qBookshelf:Q('house_interior_pack','Bookshelf',{h:2.1}),qShelfLarge:Q('house_interior_pack','Shelf_Large',{h:1.9}),qChair1:Q('house_interior_pack','Chair_1',{h:.95}),
 qChair3:Q('house_interior_pack','Chair_3',{h:.95}),qCouch:Q('house_interior_pack','Couch_Medium1',{w:2.0}),qCouchL:Q('house_interior_pack','Couch_L',{w:2.6}),
 qTableRound:Q('house_interior_pack','Table_RoundSmall',{w:1.1}),qStool:Q('house_interior_pack','Stool',{h:.7}),qDrawer:Q('house_interior_pack','Drawer_3',{w:1.1}),
 qCarpetRound:Q('house_interior_pack','Carpet_Round',{w:2.6}),qCarpet:Q('house_interior_pack','Carpet_1',{w:3.0}),
 qPlant1:Q('house_interior_pack','Houseplant_1',{h:1.3}),qPlant2:Q('house_interior_pack','Houseplant_2',{h:1.6}),qPlant3:Q('house_interior_pack','Houseplant_3',{h:1.0}),
 qPlant4:Q('house_interior_pack','Houseplant_4',{h:1.2}),qPlant5:Q('house_interior_pack','Houseplant_5',{h:1.5}),qPlant6:Q('house_interior_pack','Houseplant_6',{h:1.1}),
 qPlant7:Q('house_interior_pack','Houseplant_7',{h:1.4}),qPlant8:Q('house_interior_pack','Houseplant_8',{h:1.0}),
 qLightFloor:Q('house_interior_pack','Light_Floor1',{h:1.6}),qLightDesk:Q('house_interior_pack','Light_Desk',{h:.45}),qLightPend:Q('house_interior_pack','Light_Ceiling3',{w:.8}),
 qColumn:Q('house_interior_pack','Column_Round2',{h:3.4}),qCurtains:Q('house_interior_pack','Curtains_Double',{h:2.6}),qTrash:Q('house_interior_pack','Trashcan_Cylindric',{h:.5}),
 qComputer:Q('modular_sci_fi','Props_Computer',{h:1.2}),qComputerS:Q('modular_sci_fi','Props_ComputerSmall',{h:.9}),qRackTall:Q('modular_sci_fi','Props_Shelf_Tall',{h:2.2}),
 qShelfSci:Q('modular_sci_fi','Props_Shelf',{h:1.4}),qTele:Q('modular_sci_fi','Props_Teleporter_1',{h:1.5}),qCrate:Q('modular_sci_fi','Props_Crate',{w:.8}),qPod:Q('modular_sci_fi','Props_Pod',{h:1.6}),
 // Poly Haven
 phDesk:P('metal_office_desk',{w:1.8}),phSofa:P('sofa_02',{w:2.3}),phCoffeeT:P('modern_coffee_table_01',{w:1.1}),phShelf:P('steel_frame_shelves_01',{h:2.0}),
 phStool:P('metal_stool_01',{h:.78}),phRoundT:P('round_wooden_table_01',{w:1.2}),phArm:P('modern_arm_chair_01',{h:.85}),phCamera:P('Camera_01',{h:.3}),
 phChalk:P('standing_chalkboard_01',{h:1.6}),phEncyc:P('book_encyclopedia_set_01',{w:.55}),phWoodShelf:P('wooden_bookshelf_worn',{h:2.1}),phDrawer:P('drawer_cabinet',{h:1.0}),
 phRack:P('worn_metal_rack',{h:1.9}),phPlant:P('potted_plant_02',{h:1.1}),phPlanter:P('planter_box_01',{w:1.1}),phDeskLamp:P('desk_lamp_arm_01',{h:.5}),
 phClock:P('wall_clock',{w:.45}),phLaptop:P('classic_laptop',{w:.36}),phTV:P('Television_01',{w:.6}),phSecCam:P('security_camera_01',{w:.35}),phCircuit:P('circuit_board',{w:.3}),
 phPower:P('power_box_01',{h:.9}),phChair:P('plastic_monobloc_chair_01',{h:.85}),phCabLong:P('wood_cabinet_worn_long',{w:1.8}),phPlant1:P('potted_plant_01',{h:1.0}),
 // KayKit
 kayFrame:Y('pictureframe_large_A',{w:1.1}),kayFrameB:Y('pictureframe_large_B',{w:1.0}),kayFrameS:Y('pictureframe_medium',{w:.7}),kayBooks:Y('book_set',{w:.4}),kayRug:Y('rug_rectangle_stripes_A',{w:3.2}),kayCactus:Y('cactus_medium_A',{h:.5}),
};
export const PH_TEXTURES=['marble_01','brown_leather','wood_floor_deck','concrete_floor_02'];
