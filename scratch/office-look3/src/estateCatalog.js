// The estates' furniture: Poly Haven models (CC0, 1k glTF), fetched by fetch-city-assets.mjs into assets/city/ph, packed by pack-city.mjs.
// Plain data (no three.js) so the Node scripts can read it. fit: the default size in metres (h / w / d); place() can override it per copy.
const P=n=>`assets/city/ph/${n}/${n}.gltf`,O=n=>`assets/ph/${n}/${n}.gltf`;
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
  candlestick:{url:P('wooden_candlestick'),fit:{h:1.4}}, oillamp:{url:P('vintage_oil_lamp'),fit:{h:.4}}};
// the ones this pack fetches (O() models come with the office's pack)
export const INTERIOR=[...new Set(Object.values(ECAT).filter(d=>d.url.startsWith('assets/city/')).map(d=>d.url.split('/')[3]))];
