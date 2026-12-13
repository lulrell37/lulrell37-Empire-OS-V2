// Fetches the free (CC0) model packs the office uses into ./assets (gitignored; build.mjs inlines what the office needs).
// Kenney Furniture Kit (OpenGameArt zip), KayKit Furniture Bits (GitHub), Poly Haven models + textures (public API).
import fs from 'fs';import path from 'path';import {execFileSync} from 'child_process';
const A='assets';const get=async u=>{const r=await fetch(u);if(!r.ok)throw new Error(u+' '+r.status);return r;};
const save=async(u,p)=>{fs.mkdirSync(path.dirname(p),{recursive:true});fs.writeFileSync(p,Buffer.from(await(await get(u)).arrayBuffer()));};
if(!fs.existsSync(A+'/kenney/chairDesk.obj')){const tmp=fs.mkdtempSync('/tmp/kenney-');await save('https://opengameart.org/sites/default/files/kenney_furniturePack.zip',tmp+'/k.zip');
  execFileSync('unzip',['-q','-o',tmp+'/k.zip','Models/*.obj','Models/*.mtl','-d',tmp]);fs.mkdirSync(A+'/kenney',{recursive:true});
  for(const f of fs.readdirSync(tmp+'/Models'))fs.copyFileSync(tmp+'/Models/'+f,A+'/kenney/'+f);}
const KK='https://raw.githubusercontent.com/KayKit-Game-Assets/KayKit-Furniture-Bits-1.0/main/addons/kaykit_furniture_bits/Assets/gltf/';
for(const f of ['pictureframe_large_A.gltf','pictureframe_large_A.bin','book_set.gltf','book_set.bin','cactus_medium_A.gltf','cactus_medium_A.bin','furniturebits_texture.png'])if(!fs.existsSync(`${A}/kaykit/${f}`))await save(KK+f,`${A}/kaykit/${f}`);
const MODELS=['metal_office_desk','plastic_monobloc_chair_01','sofa_02','modern_coffee_table_01','steel_frame_shelves_01','metal_stool_01','round_wooden_table_01','modern_arm_chair_01','Camera_01','standing_chalkboard_01','book_encyclopedia_set_01','wooden_bookshelf_worn','drawer_cabinet','worn_metal_rack','classic_laptop','potted_plant_02','planter_box_01','desk_lamp_arm_01','wall_clock','dartboard'];
for(const n of MODELS){if(fs.existsSync(`${A}/ph/${n}/${n}.gltf`))continue;const f=await(await get(`https://api.polyhaven.com/files/${n}`)).json();const g=f.gltf['1k'].gltf;
  await save(g.url,`${A}/ph/${n}/${n}.gltf`);for(const[rel,v]of Object.entries(g.include||{}))await save(v.url,`${A}/ph/${n}/${rel}`);}
for(const n of['wood_floor_deck','plaster_grey_04','concrete_floor_02']){if(fs.existsSync(`${A}/ph/tex/${n}_Diffuse.jpg`))continue;const f=await(await get(`https://api.polyhaven.com/files/${n}`)).json();
  for(const k of['Diffuse','nor_gl','Rough'])await save(f[k]['1k'].jpg.url,`${A}/ph/tex/${n}_${k}.jpg`);}
// the two photo skies look test 2 lit the office with (sky.js uses them inside the office)
for(const[k,n]of[['day','kloofendal_48d_partly_cloudy_puresky'],['night','dikhololo_night']]){if(fs.existsSync(`${A}/ph/hdri/${k}.hdr`))continue;const f=await(await get(`https://api.polyhaven.com/files/${n}`)).json();await save(f.hdri['1k'].hdr.url,`${A}/ph/hdri/${k}.hdr`);}
console.log('assets ready');
