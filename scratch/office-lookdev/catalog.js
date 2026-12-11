// Per-option model catalog. fit: {h|w|d: meters} scales uniformly; rot: extra Y rotation (radians)
const K='/assets/kenney/', Y='/assets/kaykit/', P='/assets/ph/';
const ken=(n,fit,rot=0)=>({url:K+n+'.obj',type:'obj',fit,rot});
const kay=(n,fit,rot=0)=>({url:Y+n+'.gltf',type:'gltf',fit,rot});
const ph=(n,fit,rot=0)=>({url:P+n+'/'+n+'.gltf',type:'gltf',fit,rot});
export const OPTIONS={
 kenney:{label:'Kenney Furniture Kit',pbr:false,cat:{
  desk:ken('desk',{w:1.7}),chair:ken('chairDesk',{h:.95}),screen:ken('computerScreen',{h:.5}),kb:ken('computerKeyboard',{w:.45}),
  sofa:ken('loungeSofa',{w:2.3}),coffee:ken('tableCoffee',{w:1.1}),shelf:ken('bookcaseOpen',{h:2.0}),plant:ken('pottedPlant',{h:1.2}),
  lamp:ken('lampRoundFloor',{h:1.6}),stool:ken('stoolBar',{h:.78}),table:ken('tableRound',{w:1.2}),rug:ken('rugRectangle',{w:3.2}),armchair:ken('loungeChair',{h:.85}),
  speaker:ken('speaker',{h:.8})}},
 kaykit:{label:'KayKit Furniture Bits',pbr:false,cat:{
  desk:kay('table_medium',{w:1.7}),chair:kay('chair_A',{h:.95}),sofa:kay('couch',{w:2.3}),coffee:kay('table_low',{w:1.1}),
  shelf:kay('shelf_B_large_decorated',{h:2.0}),plant:kay('cactus_medium_A',{h:.9}),lamp:kay('lamp_standing',{h:1.6}),stool:kay('chair_stool',{h:.78}),
  table:kay('table_medium',{w:1.2}),rug:kay('rug_rectangle_stripes_A',{w:3.2}),armchair:kay('armchair',{h:.85}),art:kay('pictureframe_large_A',{w:1.1})}},
 polyhaven:{label:'Poly Haven (models + HDRI + PBR textures)',pbr:true,cat:{
  desk:ph('metal_office_desk',{w:1.7}),chair:ph('plastic_monobloc_chair_01',{h:.85}),sofa:ph('sofa_02',{w:2.3}),coffee:ph('modern_coffee_table_01',{w:1.1}),
  shelf:ph('steel_frame_shelves_01',{h:2.0}),stool:ph('metal_stool_01',{h:.78}),table:ph('round_wooden_table_01',{w:1.2}),armchair:ph('modern_arm_chair_01',{h:.85})}},
 mixed:{label:'Mixed best-of (Poly Haven + Kenney + KayKit)',pbr:true,cat:{
  desk:ph('metal_office_desk',{w:1.7}),chair:ken('chairDesk',{h:.95}),screen:ken('computerScreen',{h:.5}),kb:ken('computerKeyboard',{w:.45}),
  sofa:ph('sofa_02',{w:2.3}),coffee:ph('modern_coffee_table_01',{w:1.1}),shelf:ph('steel_frame_shelves_01',{h:2.0}),plant:ken('pottedPlant',{h:1.2}),
  lamp:ken('lampRoundFloor',{h:1.6}),stool:ph('metal_stool_01',{h:.78}),table:ph('round_wooden_table_01',{w:1.2}),rug:ken('rugRectangle',{w:3.2}),
  armchair:ph('modern_arm_chair_01',{h:.85}),art:kay('pictureframe_large_A',{w:1.1}),speaker:ken('speaker',{h:.8})}}};
