// Fetches CC0 assets into ./assets (gitignored). Kenney zips come from /tmp/dl (see README); Poly Haven via its public API.
import fs from 'fs'; import path from 'path';
const A='assets/ph'; const get=async u=>{const r=await fetch(u); if(!r.ok) throw new Error(u+' '+r.status); return r;};
const save=async(u,p)=>{fs.mkdirSync(path.dirname(p),{recursive:true}); fs.writeFileSync(p,Buffer.from(await (await get(u)).arrayBuffer()));};
const MODELS=process.argv.slice(2).length?process.argv.slice(2):['metal_office_desk','plastic_monobloc_chair_01','sofa_02','modern_coffee_table_01','steel_frame_shelves_01','metal_stool_01','round_wooden_table_01','modern_arm_chair_01','Camera_01','standing_chalkboard_01','book_encyclopedia_set_01','wooden_bookshelf_worn','drawer_cabinet','worn_metal_rack','classic_laptop','potted_plant_02','planter_box_01','desk_lamp_arm_01','wall_clock','dartboard'];
for(const n of MODELS){ if(fs.existsSync(`${A}/${n}/${n}.gltf`)) continue; try{
  const f=await (await get(`https://api.polyhaven.com/files/${n}`)).json(); const g=f.gltf['1k'].gltf; await save(g.url,`${A}/${n}/${n}.gltf`);
  for(const [rel,v] of Object.entries(g.include||{})) await save(v.url,`${A}/${n}/${rel}`); console.log('ok',n);}catch(e){console.log('FAIL',n,e.message);} }
if(!fs.existsSync(A+'/hdri/day.hdr')){ for(const [k,n] of [['day','kloofendal_48d_partly_cloudy_puresky'],['night','dikhololo_night']]){ const f=await (await get(`https://api.polyhaven.com/files/${n}`)).json(); await save(f.hdri['1k'].hdr.url,`${A}/hdri/${k}.hdr`);} }
for(const n of ['wood_floor_deck','plaster_grey_04','concrete_floor_02']){ if(fs.existsSync(`${A}/tex/${n}_Diffuse.jpg`)) continue; const f=await (await get(`https://api.polyhaven.com/files/${n}`)).json();
  for(const [k,key] of [['Diffuse','Diffuse'],['nor_gl','nor_gl'],['Rough','Rough']]) await save(f[key]['1k'].jpg.url,`${A}/tex/${n}_${k}.jpg`); }
console.log('done');
