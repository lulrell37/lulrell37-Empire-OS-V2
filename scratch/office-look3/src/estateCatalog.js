import {slim} from './slimProps.js';
// The estates' furniture: Poly Haven models (CC0, 1k glTF), fetched by fetch-city-assets.mjs into assets/city/ph, packed by pack-city.mjs.
// Plain data (no three.js) so the Node scripts can read it. fit: the default size in metres (h / w / d); place() can override it per copy.
const P=n=>`assets/city/ph/${n}/${n}.gltf`,O=n=>`assets/ph/${n}/${n}.gltf`;
// Kenney Furniture Kit (CC0, OBJ + MTL; fetched with the office's pack by fetch-office-assets.mjs, packed by pack-city.mjs)
const KN=(n,fit)=>({url:`assets/kenney/${n}.obj`,type:'obj',fit}),KY=(n,fit)=>({url:`assets/kaykit/${n}.gltf`,fit});
export const ECAT={
  clock:{url:P('vintage_grandfather_clock_01'),fit:{h:2.5}}, chand1:{url:P('Chandelier_01'),fit:{h:1.6}}, chand2:{url:P('Chandelier_02'),fit:{h:2}},
  chand3:{url:P('Chandelier_03'),fit:{h:2.4}}, gcab:{url:P('GothicCabinet_01'),fit:{h:2.6}}, commode:{url:P('GothicCommode_01'),fit:{h:1}},
  gtable:{url:P('gothic_coffee_table'),fit:{h:.5}}, armchair:{url:P('ArmChair_01'),fit:{h:1.05}}, sofa:{url:P('Sofa_01'),fit:{w:2.3}},
  console:{url:P('ClassicConsole_01'),fit:{h:.85}}, dtable:{url:P('dining_table'),fit:{h:.78}}, dchair:{url:P('dining_chair_02'),fit:{h:1.0}},
  mirror:{url:P('ornate_mirror_01'),fit:{h:2.2}}, frame:{url:P('fancy_picture_frame_01'),fit:{h:1.8}}, bust:{url:P('marble_bust_01'),fit:{h:.75}},
  statue:{url:P('gothic_statue'),fit:{h:2.4}}, horse:{url:P('horse_statue_01'),fit:{h:.6}}, candles:{url:P('brass_candleholders'),fit:{h:.45}},
  vase:{url:P('antique_ceramic_vase_01'),fit:{h:.6}}, mclock:{url:P('mantel_clock_01'),fit:{h:.45}}, lantern:{url:P('Lantern_01'),fit:{h:.7}},
  wchair:{url:P('WoodenChair_01'),fit:{h:1}},
  // Stephanie's villa (the office's own Poly Haven models are reused from its pack: O())
  sofa2:{url:O('sofa_02'),fit:{w:2.3}}, sofa3:{url:P('sofa_03'),fit:{w:2.6}}, mchair:{url:O('modern_arm_chair_01'),fit:{h:.85}}, lounge:{url:P('mid_century_lounge_chair'),fit:{h:.9}},
  mtable:{url:O('modern_coffee_table_01'),fit:{w:1.1}}, mtable2:{url:P('modern_coffee_table_02'),fit:{w:1.6}}, rtable:{url:P('coffee_table_round_01'),fit:{w:.9}},
  side:{url:P('side_table_01'),fit:{h:.55}}, stool:{url:P('bar_chair_round_01'),fit:{h:1.0}}, cvase:{url:P('ceramic_vase_02'),fit:{h:.45}},
  plant:{url:O('potted_plant_02'),fit:{h:1.4}}, plant4:{url:P('potted_plant_04'),fit:{h:1.1}}, fern:{url:P('fern_02'),fit:{h:.9}}, planter:{url:O('planter_box_01'),fit:{w:1.2}},
  patio:{url:P('outdoor_table_chair_set_01'),fit:{w:2.2}}, mcab:{url:P('modern_wooden_cabinet'),fit:{w:2.4}}, tv:{url:P('television_02'),fit:{w:2.4}},
  pendant:{url:P('modern_ceiling_lamp_01'),fit:{h:.6}}, rwtable:{url:O('round_wooden_table_01'),fit:{w:1.3}},
  // the lab
  desk:{url:O('metal_office_desk'),fit:{w:1.7}}, mstool:{url:O('metal_stool_01'),fit:{h:.75}}, shelves:{url:O('steel_frame_shelves_01'),fit:{h:2.0}}, shelves3:{url:P('steel_frame_shelves_03'),fit:{h:2.0}},
  drawers:{url:O('drawer_cabinet'),fit:{h:1.0}}, rack:{url:O('worn_metal_rack'),fit:{h:1.9}}, dlamp:{url:O('desk_lamp_arm_01'),fit:{h:.5}},
  scope:{url:P('industrial_microscope'),fit:{h:.5}}, toolchest:{url:P('metal_tool_chest'),fit:{h:1.0}}, hlamp:{url:P('hanging_industrial_lamp'),fit:{h:.5}},
  // the chapel
  candlestick:{url:P('wooden_candlestick'),fit:{h:1.4}}, oillamp:{url:P('vintage_oil_lamp'),fit:{h:.4}},
  // the homes (his house, Dion's house; owner 2026-12-13: "inside the homes is still blocky... use those packs inside of the homes")
  bedD:KN('bedDouble',{w:1.75}), nstand:{url:P('ClassicNightstand_01'),fit:{h:.58}}, tlamp:KN('lampRoundTable',{h:.5}), wardrobe:{url:P('vintage_cabinet_01'),fit:{w:1.8}},
  rugK:KN('rugRectangle',{w:2.6}), rugRound:KN('rugRound',{w:2.4}), flamp:KN('lampSquareFloor',{h:1.6}),
  kcab:KN('kitchenCabinet',{w:.9}), kcabD:KN('kitchenCabinetDrawer',{w:.9}), ksink:KN('kitchenSink',{w:.95}), kup:KN('kitchenCabinetUpper',{w:.9}),
  kmicro:KN('kitchenMicrowave',{w:.5}), kcoffee:KN('kitchenCoffeeMachine',{h:.4}), monitor:KN('computerScreen',{h:.5}), kbd:KN('computerKeyboard',{w:.45}),
  mouse:KN('computerMouse',{w:.07}), deskChair:KN('chairDesk',{h:.95}), coat:KN('coatRackStanding',{h:1.75}), benchC:KN('benchCushion',{w:1.2}),
  tvK:KN('televisionModern',{w:1.4}), booksK:KN('books',{w:.3}), bookcase:KN('bookcaseOpen',{h:2.0}), plantK:KN('pottedPlant',{h:1.2}), art:KY('pictureframe_large_A',{w:1.1}),
  pillows:{url:P('throw_pillows_01'),fit:{w:1.0}}, ottoman:{url:P('Ottoman_01'),fit:{h:.45}},
  // more for the estates: a study and a bedroom at Wayne Manor, arms and treasure in Doom's hall, lab glassware and instruments, the chapel
  gbed:{url:P('GothicBed_01'),fit:{w:2.0}}, chess:{url:P('chess_set'),fit:{w:.5}}, wtable:{url:P('WoodenTable_03'),fit:{w:1.6}}, teaset:{url:P('tea_set_01'),fit:{w:.55}},
  shield:{url:P('kite_shield'),fit:{h:1.4}}, estoc:{url:P('antique_estoc'),fit:{h:1.5}}, lion:{url:P('lion_head'),fit:{h:.6}}, chest:{url:P('treasure_chest'),fit:{w:1.1}},
  lchand:{url:P('lantern_chandelier_01'),fit:{h:1.2}}, chem:{url:P('chemistry_set'),fit:{w:.9}}, bunsen:{url:P('bunsen_burner'),fit:{h:.2}},
  vscope:{url:P('vintage_microscope'),fit:{h:.4}}, meter:{url:P('retro_multimeter'),fit:{h:.22}}, pcb:{url:P('circuit_board'),fit:{w:.35}},
  tcart:{url:P('tool_cart'),fit:{w:1.2}}, scart:{url:P('industrial_storage_cart'),fit:{w:1.5}}, goblets:{url:P('brass_goblets'),fit:{w:.35}},
  pframe:{url:P('standing_picture_frame_01'),fit:{h:.25}}, dshelf:{url:P('wooden_display_shelves_01'),fit:{h:1.9}}};
// the ones this pack fetches (O() models come with the office's pack)
// the homes (2026-12-17: the penthouse, Dion's mansion, the city apartments): modern Poly Haven pieces (CC0, 1k glTF). The big
// fixtures (beds, kitchens, bathrooms, sectional, piano) are our own Blender models in assets/models/interior (interiorCatalog).
Object.assign(ECAT,{
  marm:{url:P('modern_arm_chair_01'),fit:{h:.8}}, mctable1:{url:P('modern_coffee_table_01'),fit:{h:.4}}, ctable1:{url:P('CoffeeTable_01'),fit:{h:.45}},
  stable:{url:P('side_table_tall_01'),fit:{h:.7}}, odesk:{url:P('metal_office_desk'),fit:{h:.76}}, alamp:{url:P('desk_lamp_arm_01'),fit:{h:.55}},
  rtable1:{url:P('round_wooden_table_01'),fit:{h:.76}}, rtable2:{url:P('round_wooden_table_02'),fit:{h:.76}}, drawers:{url:P('drawer_cabinet'),fit:{h:1.1}},
  shelf1:{url:P('Shelf_01'),fit:{h:1.8}}, tv1:{url:P('Television_01'),fit:{w:1.4}}, fan:{url:P('ceiling_fan'),fit:{w:1.3}}, console2:{url:P('gaming_console'),fit:{w:.3}},
  pplant1:{url:P('potted_plant_01'),fit:{h:1.2}}, pplant2:{url:P('potted_plant_02'),fit:{h:.9}}, cvase1:{url:P('ceramic_vase_01'),fit:{h:.4}},
  cvase3:{url:P('ceramic_vase_03'),fit:{h:.35}}, cvase4:{url:P('ceramic_vase_04'),fit:{h:.5}},
  ebooks:{url:P('book_encyclopedia_set_01'),fit:{w:.6}}, hframe1:{url:P('hanging_picture_frame_01'),fit:{w:1.0}}, hframe2:{url:P('hanging_picture_frame_02'),fit:{w:.8}},
  hframe3:{url:P('hanging_picture_frame_03'),fit:{w:1.2}}, sframe2:{url:P('standing_picture_frame_02'),fit:{h:.25}}, wclock:{url:P('wall_clock'),fit:{w:.45}},
  aclock:{url:P('alarm_clock_01'),fit:{h:.12}}, ray:{url:P('bronze_ray_statue'),fit:{h:.5}}, whale:{url:P('bronze_whale_statue'),fit:{w:.6}},
  basket:{url:P('wicker_basket_01'),fit:{h:.35}}, planter:{url:P('planter_box_01'),fit:{w:1.0}}, laptop:{url:P('classic_laptop'),fit:{w:.34}},
  calathea:{url:P('calathea_orbifolia_01'),fit:{h:.9}}, anthurium:{url:P('anthurium_botany_01'),fit:{h:.6}}, kettle:{url:P('vintage_electric_kettle'),fit:{h:.25}},
  bowl:{url:P('wooden_bowl_01'),fit:{w:.35}}, board:{url:P('wooden_cutting_board'),fit:{w:.45}},
});
export const INTERIOR=[...new Set(Object.values(ECAT).filter(d=>d.url.startsWith('assets/city/')).map(d=>d.url.split('/')[3]))];

// the Blender fixture library (tools/interiors, catalog.json): beds, nightstands, dressers, crib… (a LOD copy beside each)
const LIB = (n, fit) => ({url: `assets/models/interior/${n}.glb`, lod: `assets/models/interior/${n}_lod.glb`, fit});
const DOOR = (n) => ({...LIB(n), part: true});   // part of the building: it is cut away with the house's walls, at its own size
// the kitchenware library (tools/interiors/kitchenware.py; owner, 2026-12-21: cooking you can see): pans, food, plates, bags.
// Real size as modelled (fit: none), placed and carried by kitchenScene.js.
export const KW = ['kw_skillet','kw_saucepan','kw_stockpot','kw_lid','kw_knife','kw_board','kw_plate','kw_bowl','kw_serving','kw_container','kw_spoon',
  'kw_spatula','kw_tomato','kw_onion','kw_pepper','kw_carrot','kw_steak_raw','kw_chicken_raw','kw_eggs','kw_plate_pasta','kw_plate_steak','kw_plate_stirfry',
  'kw_pan_stirfry','kw_pot_pasta','kw_board_chopped','kw_grocery_bag','kw_potato','kw_pasta_box','kw_rice_bag','kw_beans_bag','kw_plate_eggs','kw_bowl_salad',
  'kw_pan_steak','kw_pan_eggs','kw_serving_pasta','kw_serving_stirfry','kw_serving_steak','kw_container_full','kw_bread','kw_bacon','kw_milk','kw_pancake_mix','kw_oats','kw_cheese','kw_lettuce','kw_beef','kw_buns','kw_tortillas','kw_bananas','kw_salmon_raw','kw_pan_pancakes','kw_pan_bacon','kw_pot_oatmeal','kw_pan_grilledcheese','kw_pan_chicken','kw_pan_burger','kw_pan_salmon','kw_plate_pancakes','kw_plate_bacon','kw_bowl_oatmeal','kw_plate_blt','kw_plate_grilledcheese','kw_plate_wrap','kw_plate_burger','kw_plate_salmon','kw_serving_pancakes','kw_serving_bacon','kw_serving_oatmeal','kw_serving_blt','kw_serving_grilledcheese','kw_serving_wraps','kw_serving_burgers','kw_serving_salmon','kw_serving_salad'];
Object.assign(ECAT, {
  bedK: LIB('bed_king_modern', {w: 2.45}), bedQ: LIB('bed_queen_modern', {w: 2.06}), crib: LIB('crib_modern', {h: 1.0}),
  night: LIB('nightstand_modern', {h: .58}), dresser: LIB('dresser_modern', {h: .82}),
  // the rest of the library at its own size (w = its modelled width): kitchen, baths, living, study, dining
  xBase: LIB('kitchen_base_60', {w: 0.6}),
  xDrw: LIB('kitchen_base_drawers_60', {w: 0.6}),
  xSink: LIB('kitchen_sink_base_90', {w: 0.9}),
  xRange: LIB('kitchen_range_76', {w: 0.76}),
  xFridge: LIB('kitchen_fridge_built_in_90', {w: 0.9}),
  xPantry: LIB('kitchen_tall_pantry_60', {w: 0.6}),
  xIsland: LIB('kitchen_island_240', {w: 2.4}),
  xStool: LIB('bar_stool_modern', {w: 0.472}),
  xToilet: LIB('toilet_modern', {w: 0.415}),
  xVan2: LIB('vanity_double_150', {w: 1.5}),
  xVan1: LIB('vanity_single_80', {w: 0.8}),
  xShower: LIB('shower_walkin_120', {w: 1.2}),
  xTub: LIB('bathtub_freestanding', {w: 1.896}),
  xMirR: LIB('mirror_rect_120', {w: 1.215}),
  xMirO: LIB('mirror_round_80', {w: 0.84}),
  xTowel: LIB('towel_bar_with_towels', {w: 0.672}),
  xSect: LIB('sofa_sectional_modern', {w: 3.02}),
  xArm: LIB('armchair_modern', {w: 0.86}),
  xRug: LIB('rug_large_300x200', {w: 3.015}),
  xRugO: LIB('rug_round_200', {w: 2.012}),
  xPiano: LIB('piano_grand', {w: 1.608}),
  xFire: LIB('fireplace_modern_linear', {w: 2.8}),
  xBooks: LIB('bookshelf_builtin_120', {w: 1.24}),
  xDesk: LIB('desk_executive', {w: 1.8}),
  xOChair: LIB('office_chair_executive', {w: 0.705}),
  xDTable: LIB('dining_table_8', {w: 2.4}),
  xDChair: LIB('dining_chair_upholstered', {w: 0.472}),
  xPend: LIB('pendant_light_cluster', {w: 0.48}),
  xArc: LIB('floor_lamp_arc', {w: 2.068}),
  xCurtain: LIB('curtain_panel_280', {w: 1.736}),
  xTV: LIB('tv_flat_85', {w: 1.892}), xBar: LIB('soundbar', {w: 1.18}),   // made in Blender (tools/interiors/electronics.py)
  // the modern kitchen (tools/interiors/kitchen_modern.py; owner 2026-12-17): handleless walnut, marble, uppers to the ceiling
  mkBase: LIB('mk_base_60', {w: .6}), mkDrw: LIB('mk_drawers_60', {w: .6}), mkDish: LIB('mk_dish_60', {w: .6}), mkSink: LIB('mk_sink_90', {w: .9}),
  mkCook: LIB('mk_cook_90', {w: .9}), mkUp50: LIB('mk_up_50', {w: .496}), mkUp60: LIB('mk_up_60', {w: .596}), mkUp80: LIB('mk_up_80', {w: .796}),
  mkHood: LIB('mk_hood_90', {w: .896}), mkOven: LIB('mk_oven_60', {w: .6}), mkFridge: LIB('mk_fridge_90', {w: .9}), mkPantry: LIB('mk_pantry_60', {w: .6}),
  // the bare Poly Haven plant scans (several plants side by side, no pot) put into planters (tools/interiors/planters.py)
  xmasTree: LIB('xmas_tree', {h: 2.78}), xmasGifts: LIB('xmas_gifts', {w: 1.1}), xmasWreath: LIB('xmas_wreath', {w: .78}),   // tools/interiors/holiday.py
  fern: LIB('potted_fern', {h: 1.15}), calathea: LIB('potted_calathea', {h: .95}), anthurium: LIB('potted_anthurium', {h: .55}),
  // his private garage under the tower (tools/interiors/garage.py; owner 2026-12-17: "a private garage for his cars at street level")
  gDoor: LIB('garage_door_sectional', {w: 3.15}), gEV: LIB('ev_charger', {w: .699}), gChest: LIB('tool_chest', {w: 1.211}),
  gTyres: LIB('tyre_rack', {w: 1.592}), gStop: LIB('wheel_stop', {w: 1.8}), gColumn: LIB('garage_column', {h: 3.6}),
  gPeg: LIB('pegboard_tools', {w: 2.44}), gReel: LIB('hose_reel', {w: .4}), gBench: LIB('workbench_run', {w: 2.42}),
  gDrain: LIB('trench_drain', {w: 2.42}), gLetters: LIB('empire_letters', {w: 1.251}),
  gPortal: LIB('garage_portal', {w: 4.6}), gBollard: LIB('bollard_steel', {h: .985}), gBatten: LIB('led_batten', {w: 1.5}),
  // the front doors he knocks at (tools/interiors/estate_doors.py; knock.js hangs them): a frame with its transom, and one leaf, mirrored
  dMansionL: DOOR('door_mansion_leaf'), dMansionF: DOOR('door_mansion_frame'), dWayneL: DOOR('door_wayne_leaf'), dWayneF: DOOR('door_wayne_frame'),
  dKeepL: DOOR('door_keep_leaf'), dKeepF: DOOR('door_keep_frame'),
  // Empire General Hospital (tools/interiors/hospital.py)
  mlBay1: LIB('ml_bay1', {w: 2.6}), mlBay2: LIB('ml_bay2', {w: 2.6}), mlBags: LIB('ml_bags', {w: 1.72}), mlSforms: LIB('ml_sforms', {w: 1.56}), mlTrack: LIB('ml_track', {w: 1.76}), mlHoop: LIB('ml_hoop', {w: 1.86}), mlTtable: LIB('ml_ttable', {w: 2.1}), mlBigbear: LIB('ml_bigbear', {w: 1.3}), mlAcc: LIB('ml_acc', {w: 2.6}), mlArt1: LIB('ml_art1', {w: 2.3}), mlArt2: LIB('ml_art2', {w: 2.7}), mlArt3: LIB('ml_art3', {w: 2.3}), mlArt4: LIB('ml_art4', {w: 2.3}), mlArt5: LIB('ml_art5', {w: 2.3}), mlPend1: LIB('ml_pend1', {w: 0.64}), mlPend2: LIB('ml_pend2', {w: 1.3}), mlMedal: LIB('ml_medal', {w: 5.5}), mlKiosk: LIB('ml_kiosk', {w: 3.1}), mlRope: LIB('ml_rope', {w: 3.92}), mlSconce: LIB('ml_sconce', {w: 0.44}), mlBooth: LIB('ml_booth', {w: 1.4}), mlTray: LIB('ml_tray', {w: 1.54}), mlStalls: LIB('ml_stalls', {w: 6.08}), mlBookwall: LIB('ml_bookwall', {w: 3}), mlVault: LIB('ml_vault', {w: 11.44}), mlScent: LIB('ml_scent', {h: 2.11}), mlColumn: LIB('ml_column', {h: 4.39}), mlFigures: LIB('ml_figures', {w: 2.16}), mlChina: LIB('ml_china', {w: 2.4}), mlVanity: LIB('ml_vanity', {w: 4.6}), mlDryers: LIB('ml_dryers', {w: 2.8}),
  mlBench: LIB('ml_bench', {w: 1.8}), mlBooks: LIB('ml_bookt', {w: 1.4}), mlScreen: LIB('ml_cscreen', {w: 7.74}), mlSeats: LIB('ml_cseats', {w: 3.21}), mlDir: LIB('ml_dir', {w: 1.0}), mlEsc: LIB('ml_escalator', {w: 1.637}), mlFit: LIB('ml_fit', {w: 3.72}), mlFood1: LIB('ml_food1', {w: 4.26}), mlFood2: LIB('ml_food2', {w: 4.26}), mlFood3: LIB('ml_food3', {w: 4.26}), mlFood4: LIB('ml_food4', {w: 4.26}), mlForms: LIB('ml_forms', {w: 1.592}), mlFountain: LIB('ml_fountain', {w: 3.16}), mlFtable: LIB('ml_ftable', {w: 1.663}), mlHomeShelf: LIB('ml_home', {w: 2.44}), mlJewel: LIB('ml_jewel', {w: 2.01}), mlMirror: LIB('ml_mirror', {w: 0.86}), mlPoster1: LIB('ml_mposter1', {w: 1.06}), mlPoster2: LIB('ml_mposter2', {w: 1.06}), mlPoster3: LIB('ml_mposter3', {w: 1.096}), mlBeauty: LIB('ml_perfume', {w: 2.06}), mlPlanter: LIB('ml_planter', {w: 3.142}), mlPopcorn: LIB('ml_popcorn', {w: 3.46}), mlRack1: LIB('ml_rack1', {w: 1.76}), mlRack2: LIB('ml_rack2', {w: 1.76}), mlRack3: LIB('ml_rack3', {w: 1.76}), mlShoes: LIB('ml_shoewall', {w: 2.6}), mlSign1: LIB('ml_sign1', {w: 4.4}), mlSign10: LIB('ml_sign10', {w: 4.4}), mlSign11: LIB('ml_sign11', {w: 4.4}), mlSign2: LIB('ml_sign2', {w: 4.4}), mlSign3: LIB('ml_sign3', {w: 4.4}), mlSign4: LIB('ml_sign4', {w: 4.4}), mlSign5: LIB('ml_sign5', {w: 4.4}), mlSign6: LIB('ml_sign6', {w: 4.4}), mlSign7: LIB('ml_sign7', {w: 5.6}), mlSign8: LIB('ml_sign8', {w: 4.4}), mlSign9: LIB('ml_sign9', {w: 4.4}), mlSport: LIB('ml_sport', {w: 3.0}), mlTable: LIB('ml_table', {w: 1.9}), mlTech: LIB('ml_tech', {w: 2.4}), mlTicket: LIB('ml_ticket', {w: 3.376}), mlTill: LIB('ml_till', {w: 2.28}), mlToys: LIB('ml_toys', {w: 2.81}), mlTv: LIB('ml_tvwall', {w: 4.4}), mlWeights: LIB('ml_weights', {w: 1.96}),   // Westgate Mall (tools/interiors/mall_in.py)
  apArch: LIB('ap_arch', {w: 1.05}), apArr: LIB('ap_arr', {w: 4.26}), apBags: LIB('ap_bags', {w: 1.099}), apCafe: LIB('ap_cafe', {w: 4.1}), apCarousel: LIB('ap_carousel', {w: 7.379}), apCheckin: LIB('ap_checkin', {w: 3.78}), apDep: LIB('ap_dep', {w: 4.26}), apGate: LIB('ap_gate', {w: 2.14}), apGdoor: LIB('ap_gdoor', {w: 2.23}), apGsign1: LIB('ap_gsign1', {w: 2.55}), apGsign2: LIB('ap_gsign2', {w: 2.55}), apGsign3: LIB('ap_gsign3', {w: 2.55}), apGsign4: LIB('ap_gsign4', {w: 2.55}), apKiosk: LIB('ap_kiosk', {w: 1.2}), apPlane: LIB('ap_plane', {w: 2.84}), apRope: LIB('ap_rope', {w: 4.386}), apScan: LIB('ap_scan', {w: 6.0}), apSeats: LIB('ap_seats', {w: 3.06}), apShop: LIB('ap_shop', {w: 2.401}), apTrolley: LIB('ap_trolley', {w: 0.634}), apWay1: LIB('ap_way1', {w: 2.6}), apWay2: LIB('ap_way2', {w: 2.6}), apWay3: LIB('ap_way3', {w: 2.6}), apWay4: LIB('ap_way4', {w: 2.6}), apClub: LIB('ap_club', {w: 2.1}), apPanel: LIB('ap_panel', {w: 3.02}), apPoster1: LIB('ap_poster1', {w: 1.45}), apPoster2: LIB('ap_poster2', {w: 1.45}), apPoster3: LIB('ap_poster3', {w: 1.45}), apPoster4: LIB('ap_poster4', {w: 1.45}),   // Empire International
  unStack: LIB('un_stack', {w: 2.46}), unBookwall: LIB('un_bookwall', {w: 3.06}), unRtable: LIB('un_rtable', {w: 3.2}), unCirc: LIB('un_circ', {w: 3.65}), unCard: LIB('un_card', {w: 1.56}), unGlobe: LIB('un_globe', {w: 1.04}), unCarrel: LIB('un_carrel', {w: 1.05}), unSeal: LIB('un_seal', {w: 3.8}), unSettle: LIB('un_settle', {w: 1.96}), unPdesk: LIB('un_pdesk', {w: 2.1}), unChester: LIB('un_chester', {w: 2.09}), unAeasel1: LIB('un_aeasel1', {w: 1.06}), unAeasel2: LIB('un_aeasel2', {w: 1.06}), unAeasel3: LIB('un_aeasel3', {w: 1.06}), unAstool: LIB('un_astool', {w: .4}), unStill: LIB('un_still', {w: 1.16}), unArack: LIB('un_arack', {w: 1.9}), unWing: LIB('un_wing', {w: 0.86}), unCase: LIB('un_case', {w: 1.5}), unPaint1: LIB('un_paint1', {w: 1.6}), unPaint2: LIB('un_paint2', {w: 1.6}), unPaint3: LIB('un_paint3', {w: 1.6}), unPaint4: LIB('un_paint4', {w: 1.6}), unAdmit: LIB('un_admit', {w: 5.06}), unAmmonite: LIB('un_ammonite', {w: 0.966}), unBanner1: LIB('un_banner1', {w: 1.53}), unBanner2: LIB('un_banner2', {w: 1.53}), unBanner3: LIB('un_banner3', {w: 1.53}), unBanner4: LIB('un_banner4', {w: 1.53}), unBed: LIB('un_bed', {w: 1.143}), unBoards: LIB('un_boards', {w: 4.62}), unCrest: LIB('un_crest', {w: 1.87}), unDdesk: LIB('un_ddesk', {w: 1.16}), unDemo: LIB('un_demo', {w: 3.4}), unDino: LIB('un_dino', {w: 5.162}), unDome: LIB('un_dome', {w: 6.84}), unFoos: LIB('un_foos', {w: 1.428}), unFume: LIB('un_fume', {w: 1.82}), unGlassroof: LIB('un_glassroof', {w: 5.07}), unHightable: LIB('un_hightable', {w: 9.4}), unLongtable: LIB('un_longtable', {w: 1.89}), unPlanets: LIB('un_planets', {w: 4.406}), unPost: LIB('un_post', {w: 2.26}), unPoster1: LIB('un_poster1', {w: 0.642}), unPoster2: LIB('un_poster2', {w: 0.642}), unPoster3: LIB('un_poster3', {w: 0.642}), unPotting: LIB('un_potting', {w: 2.4}), unRobe: LIB('un_robe', {w: 1.006}), unScope: LIB('un_scope', {w: 1.748}), unSpecimens: LIB('un_specimens', {w: 1.86}), unTheatre: LIB('un_theatre', {w: 4.13}), unWash: LIB('un_wash', {w: 0.68}),   // Empire University (tools/interiors/university.py)
  scAbc: LIB('sc_abc', {w: 3.686}), scBallrack: LIB('sc_ballrack', {w: 1.24}), scBleach: LIB('sc_bleach', {w: 4.2}), scBulletin: LIB('sc_bulletin', {w: 2.46}), scCounter: LIB('sc_counter', {w: 3.46}), scCourt: LIB('sc_court', {w: 9.45}), scCubby: LIB('sc_cubby', {w: 1.94}), scDesk: LIB('sc_desk', {w: 0.66}), scEasel: LIB('sc_easel', {w: 0.66}), scFountain: LIB('sc_fountain', {w: 1}), scHoop: LIB('sc_hoop', {w: 1.87}), scKtable: LIB('sc_ktable', {w: 1.798}), scLab: LIB('sc_lab', {w: 2.4}), scLibdesk: LIB('sc_libdesk', {w: 3.46}), scLibshelf: LIB('sc_libshelf', {w: 1.83}), scLockers: LIB('sc_lockers', {w: 1.83}), scLtable: LIB('sc_ltable', {w: 1.8}), scLunch: LIB('sc_lunch', {w: 3}), scMusic: LIB('sc_music', {w: 0.541}), scPeriodic: LIB('sc_periodic', {w: 2.03}), scScore: LIB('sc_score', {w: 2.6}), scSrug: LIB('sc_srug', {w: 3.4}), scStage: LIB('sc_stage', {w: 7.02}), scTdesk: LIB('sc_tdesk', {w: 1.6}), scTrophy: LIB('sc_trophy', {w: 2.5}), scWhite: LIB('sc_white', {w: 3.644}), scWkids: LIB('sc_wkids', {w: 3.644}), scWsci: LIB('sc_wsci', {w: 3.644}),   // the schools (tools/interiors/school.py)
  hsBed: LIB('hs_bed', {w: 1.02}), hsBirth: LIB('hs_birth', {w: 1.212}), hsGurney: LIB('hs_gurney', {w: 0.669}), hsExam: LIB('hs_exam', {w: 0.735}), hsIV: LIB('hs_iv', {w: 0.581}), hsVitals: LIB('hs_vitals', {w: 0.581}), hsHeadwall: LIB('hs_headwall', {w: 1.7}), hsCurtain: LIB('hs_curtain', {w: 2.4}), hsSeats: LIB('hs_seats', {w: 2.45}), hsSeats2: LIB('hs_seats2', {w: 1.25}), hsReception: LIB('hs_reception', {w: 4.699}), hsNurse: LIB('hs_nurse', {w: 3.66}), hsSinkcab: LIB('hs_sinkcab', {w: 1.84}), hsCrash: LIB('hs_crash', {w: 0.874}), hsWheelchair: LIB('hs_wheelchair', {w: 0.686}), hsCT: LIB('hs_ct', {w: 2.1}), hsControl: LIB('hs_control', {w: 1.9}), hsORTable: LIB('hs_ortable', {w: 1.594}), hsORLight: LIB('hs_orlight', {w: 2.194}), hsAnes: LIB('hs_anes', {w: 0.74}), hsMayo: LIB('hs_mayo', {w: 0.66}), hsScrub: LIB('hs_scrub', {w: 2.012}), hsBassinet: LIB('hs_bassinet', {w: 0.5}), hsWarmer: LIB('hs_warmer', {w: 0.7}), hsRecliner: LIB('hs_recliner', {w: 0.8}), hsPharm: LIB('hs_pharm', {w: 3.46}), hsMedshelf: LIB('hs_medshelf', {w: 1.2}), hsServe: LIB('hs_serve', {w: 4.44}), hsCTable: LIB('hs_ctable', {w: 1.587}), hsElev: LIB('hs_elev', {w: 1.9}), hsSign: LIB('hs_sign', {w: 1.5}), hsXray: LIB('hs_xray', {w: 0.98}), hsOverbed: LIB('hs_overbed', {w: 0.441}), hsScale: LIB('hs_scale', {w: 0.475}), hsEyechart: LIB('hs_eyechart', {w: 0.5}), hsAmbdoor: LIB('hs_ambdoor', {w: 2.78}),
  // Dion's mansion (tools/interiors/dion.py; dionIn.js)
  dnAcoustic: LIB('dn_acoustic', {w: 3}), dnArcade: LIB('dn_arcade', {w: 0.726}), dnBar: LIB('dn_bar', {w: 4.42}), dnBed3: LIB('dn_bed3', {w: 3.72}), dnBedDino: LIB('dn_bed_dino', {w: 1.91}), dnBike: LIB('dn_bike', {w: 0.56}), dnBolts: LIB('dn_bolts', {w: 3}), dnButler: LIB('dn_butler', {w: 0.701}), dnConsole: LIB('dn_console', {w: 2.9}), dnCtable: LIB('dn_ctable', {w: 1.672}), dnCut: LIB('dn_cut', {w: 2.8}), dnDtable: LIB('dn_dtable', {w: 4.6}), dnJerseys: LIB('dn_jerseys', {w: 2.86}), dnLaundry: LIB('dn_laundry', {w: 3.4}), dnMassage: LIB('dn_massage', {w: 0.8}), dnMic: LIB('dn_mic', {w: 1.113}), dnPool: LIB('dn_pool', {w: 3.166}), dnRack: LIB('dn_rack', {w: 2.5}), dnRecords: LIB('dn_records', {w: 3.12}), dnRug: LIB('dn_rug', {w: 5.2}), dnSauna: LIB('dn_sauna', {w: 2.64}), dnSew: LIB('dn_sew', {w: 1.5}), dnSofa: LIB('dn_sofa', {w: 4.665}), dnTread: LIB('dn_tread', {w: 0.89}), dnTub: LIB('dn_tub', {w: 2.98}), dnChand: LIB('dn_chand', {h: 3.55}),
  // S.T.E.P.H.A.N.I.E.'s house and lab (tools/interiors/steph.py; stephIn.js, labIn.js)
  stSofa: LIB('st_sofa', {}), stWardrobe: LIB('st_wardrobe', {}), stBedblue: LIB('st_bedblue', {}), stBedgreen: LIB('st_bedgreen', {}), stCase: LIB('st_case', {}), stChamber: LIB('st_chamber', {}), stCore: LIB('st_core', {}), stDecon: LIB('st_decon', {}), stDock: LIB('st_dock', {}), stFirebowl: LIB('st_firebowl', {}), stHolo: LIB('st_holo', {}), stLift: LIB('st_lift', {}), stMedia: LIB('st_media', {}), stNeonblue: LIB('st_neonblue', {}), stNeongreen: LIB('st_neongreen', {}), stPod: LIB('st_pod', {}), stPupbed: LIB('st_pupbed', {}), stPupbody: LIB('st_pupbody', {}), stPupbowl: LIB('st_pupbowl', {}), stPuphead: LIB('st_puphead', {}), stPupleg: LIB('st_pupleg', {}), stPuptail: LIB('st_puptail', {}), stPuptoys: LIB('st_puptoys', {}), stRugblue: LIB('st_rugblue', {}), stRuggreen: LIB('st_ruggreen', {}), stScan: LIB('st_scan', {}), stServer: LIB('st_server', {}), stSpockbed: LIB('st_spockbed', {}), stStation: LIB('st_station', {}), stTank: LIB('st_tank', {}), stVanity: LIB('st_vanity', {}), stVr: LIB('st_vr', {}),
  // Jackie's hillside house (tools/interiors/jackie.py; jackieIn.js)
  // the port (portIn.js; tools/interiors/works_in.py)
  // the Boathouse: its own furniture, and the lake's boats and oars hung up inside
  ftSeal: LIB('ft_seal', {}), ftRunner: LIB('ft_runner', {}), ftStall: LIB('ft_stall', {}), ftStallend: LIB('ft_stallend', {}), ftBunk: LIB('ft_bunk', {}), ftMap: LIB('ft_map', {}), ftRack: LIB('ft_rack', {}), ftMessline: LIB('ft_messline', {}),
  bhDesk: LIB('bh_desk', {}), bhBait: LIB('bh_bait', {}), bhBarrel: LIB('bh_barrel', {}), bhRods: LIB('bh_rods', {}), bhJackets: LIB('bh_jackets', {}), bhTrestle: LIB('bh_trestle', {}),
  ...Object.fromEntries([['lkCanoe', 'lk_canoe'], ['lkKayak', 'lk_kayak'], ['lkOar', 'lk_oar'], ['lkPaddle', 'lk_paddle']].map(([k, n]) => [k, {url: `assets/models/fronts/${n}.glb`, lod: `assets/models/fronts/${n}_lod.glb`, fit: {}}])),
  pwBar: LIB('pw_bar', {}), pwBackbar: LIB('pw_backbar', {}), pwBooth: LIB('pw_booth', {}), pwHigh: LIB('pw_high', {}), pwDarts: LIB('pw_darts', {}), pwJuke: LIB('pw_juke', {}), pwLamp: LIB('pw_lamp', {}), pwAnchor: LIB('pw_anchor', {}), pwHire: LIB('pw_hire', {}), pwShifts: LIB('pw_shifts', {}), pwRow: LIB('pw_row', {}), pwLectern: LIB('pw_lectern', {}), pwBanner: LIB('pw_banner', {}), pwVests: LIB('pw_vests', {}), pwLockers: LIB('pw_lockers', {}), pwClock: LIB('pw_clock', {}), pwLine: LIB('pw_line', {}), pwShell: LIB('pw_shell', {}), pwPainted: LIB('pw_painted', {}), pwRobot: LIB('pw_robot', {}), pwPress: LIB('pw_press', {}), pwCoils: LIB('pw_coils', {}), pwEngine: LIB('pw_engine', {}), pwBench: LIB('pw_bench', {}), pwBins: LIB('pw_bins', {}), pwConsole: LIB('pw_console', {}), pwHoist: LIB('pw_hoist', {}), pwGuard: LIB('pw_guard', {}), pwHighbay: LIB('pw_highbay', {}), pwTruss: LIB('pw_truss', {}), pwColumn: LIB('pw_column', {}), pwPaint: LIB('pw_paint', {}), pwGatein: LIB('pw_gatein', {}), pwGateout: LIB('pw_gateout', {}), pwRacka: LIB('pw_racka', {}), pwRackb: LIB('pw_rackb', {}), pwShelf: LIB('pw_shelf', {}), pwFork: LIB('pw_fork', {}), pwPack: LIB('pw_pack', {}), pwBelt: LIB('pw_belt', {}), pwPallet: LIB('pw_pallet', {}), pwDock: LIB('pw_dock', {}), pwCart: LIB('pw_cart', {}),
  pwCar: {url: 'assets/models/vehicles/f_coupe_02.glb', lod: 'assets/models/vehicles/f_coupe_02_lod.glb', fit: {}},
  ciFire: LIB('ci_fire', {}), ciSofa: LIB('ci_sofa', {}), ciWing: LIB('ci_wing', {}), ciLow: LIB('ci_low', {}), ciRug: LIB('ci_rug', {}), ciChand: LIB('ci_chand', {}), ciHonours: LIB('ci_honours', {}), ciCups: LIB('ci_cups', {}), ciDesk: LIB('ci_desk', {}), ciDtable: LIB('ci_dtable', {}), ciHost: LIB('ci_host', {}), ciLock: LIB('ci_lock', {}), ciBench: LIB('ci_bench', {}), ciClubs: LIB('ci_clubs', {}), ciShirts: LIB('ci_shirts', {}), ciTill: LIB('ci_till', {}), ciBags: LIB('ci_bags', {}),
  jkSofa: LIB('jk_sofa', {}), jkArm: LIB('jk_arm', {}), jkTable: LIB('jk_table', {}), jkConsole: LIB('jk_console', {}), jkRug: LIB('jk_rug', {}), jkRugpat: LIB('jk_rugpat', {}), jkBrick: LIB('jk_brick', {}), jkBase: LIB('jk_base', {}), jkSink: LIB('jk_sink', {}), jkDish: LIB('jk_dish', {}), jkCook: LIB('jk_cook', {}), jkHood: LIB('jk_hood', {}), jkCoffee: LIB('jk_coffee', {}), jkFridge: LIB('jk_fridge', {}), jkOven: LIB('jk_oven', {}), jkIsland: LIB('jk_island', {}), jkStool: LIB('jk_stool', {}), jkDtable: LIB('jk_dtable', {}), jkRecords: LIB('jk_records', {}), jkBed: LIB('jk_bed', {}), jkArt1: LIB('jk_art1', {}), jkArt2: LIB('jk_art2', {}), jkArt3: LIB('jk_art3', {}), jkShelf: LIB('jk_shelf', {}),
  // the police precinct (tools/interiors/police.py)
  pdBars: LIB('pd_bars', {w: 3.43}), pdBench: LIB('pd_bench', {w: 1.808}), pdBoard: LIB('pd_board', {w: 2.2}), pdBunk: LIB('pd_bunk', {w: 1.98}), pdCamera: LIB('pd_camera', {w: 0.403}), pdCase: LIB('pd_case', {w: 2.301}), pdChair: LIB('pd_chair', {w: 0.454}), pdCombi: LIB('pd_combi', {w: 0.62}), pdConsole: LIB('pd_console', {w: 1.8}), pdCooler: LIB('pd_cooler', {w: 0.32}), pdCounter: LIB('pd_counter', {w: 9.73}), pdDesk: LIB('pd_desk', {w: 1.608}), pdFiles: LIB('pd_files', {w: 0.932}), pdFlags: LIB('pd_flags', {w: 1.108}), pdGuns: LIB('pd_guns', {w: 1.6}), pdHeight: LIB('pd_height', {w: 1.3}), pdITable: LIB('pd_itable', {w: 1.25}), pdLBench: LIB('pd_lbench', {w: 2.0}), pdLab: LIB('pd_lab', {w: 2.4}), pdLectern: LIB('pd_lectern', {w: 0.64}), pdLock: LIB('pd_lock', {w: 0.915}), pdMap: LIB('pd_map', {w: 1.9}), pdNotice: LIB('pd_notice', {w: 1.5}), pdPrinter: LIB('pd_printer', {w: 0.6}), pdProperty: LIB('pd_property', {w: 2.0}), pdSally: LIB('pd_sally', {w: 1.375}), pdScan: LIB('pd_scan', {w: 0.64}), pdSeal: LIB('pd_seal', {w: 1.252}), pdShelf: LIB('pd_shelf', {w: 2.103}), pdVend: LIB('pd_vend', {w: 0.98}),
  mkWine: LIB('mk_wine_50', {w: .5}), mkShelf: LIB('mk_shelves_120', {w: 1.2}), mkIsland: LIB('mk_island_300', {w: 3.0}), mkSet: LIB('mk_counter_set', {w: 2.38}),
});
// hung on a wall: these drop with the walls inside a home (Sims walls cutaway / down) instead of floating
for (const k of ['jkBrick', 'jkHood', 'jkRecords', 'dnRecords', 'dnJerseys', 'dnAcoustic', 'hsHeadwall', 'hsSign', 'hsXray', 'hsEyechart', 'gLetters', 'gEV', 'gReel', 'gPeg', 'gTyres', 'xMirR', 'xMirO', 'mkHood', 'mkShelf', 'mkUp50', 'mkUp60', 'mkUp80', 'xTowel', 'xmasWreath'])
  if (ECAT[k]) ECAT[k].wall = true;
for (const k of KW) ECAT[k] = {url: `assets/models/interior/${k}.glb`, fit: {scale: 1}};
// the heaviest Poly Haven props use their slim copies (slimProps.js)
slim(ECAT);
