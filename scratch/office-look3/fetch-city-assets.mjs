// Fetches the free (CC0) photo materials and street props the city uses into ./assets/city (gitignored; pack-city.mjs packs them).
// ambientCG (public API, CC0): building facades (A = day photo; B's Emission = its lit windows at night), asphalt, paving, grass,
// house siding, roof shingles, roof gravel. Poly Haven (CC0): street lamps, hydrant, bin, bench, aircon units, trees and shrubs
// (the trees are far too heavy to draw: bake-trees.mjs renders each into a photo billboard).
import {INTERIOR} from './src/estateCatalog.js';
import fs from 'fs';import path from 'path';import {execFileSync} from 'child_process';
const A='assets/city';const get=async u=>{for(let i=0;i<3;i++){const r=await fetch(u);if(r.ok)return r;if(i===2)throw new Error(u+' '+r.status);await new Promise(r=>setTimeout(r,2000));}};
const save=async(u,p)=>{fs.mkdirSync(path.dirname(p),{recursive:true});fs.writeFileSync(p,Buffer.from(await(await get(u)).arrayBuffer()));};
// facade families: [day photo, night photo]
export const FACADES=['023','024','025','018','020','022','019','021'];
const MAPS={Color:'color',NormalGL:'normal',Roughness:'rough',Metalness:'metal'};
// Resolution (owner, 2026-12-18: "make everything look 4k"): 2K photo materials and 2k Poly Haven models by default (were 1K); ACG_RES=4K / PH_RES=4k
// for more. A folder fetched at another resolution is fetched again (its .res marker says which it holds).
const RES=process.env.ACG_RES||'2K',PH_RES=process.env.PH_RES||'2k';
const resOk=(dir,r)=>{try{return fs.readFileSync(`${dir}/.res`,'utf8').trim()===r;}catch(e){return false;}};
async function acg(id,want,dir){if(resOk(dir,RES)&&want.every(k=>fs.existsSync(`${dir}/${MAPS[k]||k.toLowerCase()}.jpg`)))return;
  const tmp=fs.mkdtempSync(path.join(process.env.TMPDIR||'/tmp','acg-'));await save(`https://ambientcg.com/get?file=${id}_${RES}-JPG.zip`,tmp+'/z.zip');
  const names=want.map(k=>`${id}_${RES}-JPG_${k}.jpg`);try{execFileSync('unzip',['-q','-o',tmp+'/z.zip',...names,'-d',tmp]);}catch(e){/* a map the pack lacks (no Metalness on most) */}
  fs.mkdirSync(dir,{recursive:true});for(const k of want){const f=`${tmp}/${id}_${RES}-JPG_${k}.jpg`;if(fs.existsSync(f))fs.copyFileSync(f,`${dir}/${MAPS[k]||k.toLowerCase()}.jpg`);}
  fs.writeFileSync(`${dir}/.res`,RES);fs.rmSync(tmp,{recursive:true,force:true});}
for(const f of FACADES){await acg(`Facade${f}A`,['Color','NormalGL','Roughness','Metalness'],`${A}/facade/${f}`);
  const d=`${A}/facade/${f}`;if(!fs.existsSync(`${d}/emission.jpg`)||!resOk(d+'/em',RES)){fs.mkdirSync(d+'/em',{recursive:true});await acg(`Facade${f}B`,['Emission'],`${d}/b`);fs.renameSync(`${d}/b/emission.jpg`,`${d}/emission.jpg`);fs.rmSync(`${d}/b`,{recursive:true});fs.writeFileSync(`${d}/em/.res`,RES);}
  console.log('facade',f);}
// ground, houses, roofs
export const SURFACES={asphalt:'Asphalt025C',paving:'PavingStones128',grass:'Grass004',siding:'WoodSiding009',shingles:'RoofingTiles003',gravel:'Gravel023',concrete:'Concrete034',bricks:'Bricks105',
  // the estates (2026-12-12): Castle Doom's grey ashlar, crag rock, slate, scale tiles (tinted to copper patina), Wayne Manor's honey limestone, courtyard setts
  castle:'Bricks008',ashlar:'Bricks084',slate:'RoofingTiles013A',scales:'RoofingTiles001',rock:'Rock030',setts:'PavingStones046',lawn:'Grass005',
  // the estates' interiors: Wayne Manor's chequered marble, parquet, oak panelling, red velvet; Doom's flagstones, black marble, green cloth
  checker:'Tiles074',parquet:'WoodFloor064',panel:'Wood049',velvet:'Fabric026',flags:'Tiles141',blackmarble:'Marble016',cloth:'Fabric028',
  // Stephanie's villa (white render, walnut cladding, travertine, terrazzo), the lab (epoxy floor, white wall panels, steel plate), the chapel's dark oak
  render:'Plaster001',walnut:'Wood066',travertine:'Travertine009',terrazzo:'Terrazzo013',labwall:'Tiles105',epoxy:'PaintedPlaster017',steelplate:'MetalPlates006',darkoak:'Planks023A',
  // the homes (2026-12-17: penthouse, mansion, apartments): white and Calacatta marble, light oak planks, herringbone, carpet, bath / kitchen tile, porcelain
  whitemarble:'Marble012',calacatta:'Marble021',lightoak:'WoodFloor051',herring:'WoodFloor034',carpet:'Carpet016',carpetw:'Carpet014',bathtile:'Tiles133A',subway:'Tiles136A',porcelain:'Tiles107',
  // the Bayshore beach (2026-12-18): pale fine sand
  sand:'Ground093C',
  // the Savage Land's forest floor (2026-12-23)
  junglefloor:'Ground037',
  // the suburb home designs (houses.js, 2026-12-18): Spanish clay barrel tile, seamed metal roofing, porch deck planks
  clay:'RoofingTiles006',metalroof:'CorrugatedSteel005',deck:'Planks037A'};
for(const[k,id]of Object.entries(SURFACES)){await acg(id,['Color','NormalGL','Roughness'],`${A}/surf/${k}`);console.log('surface',k,id);}
// photo grounds scanned by Poly Haven (CC0): Latveria's streets and Castle Doom's courtyard (2026-12-23, were a pattern drawn in code)
export const PH_SURFACES={cobbles:'cobblestone_floor_08',brickway:'herringbone_brick_03'};
for(const[k,id]of Object.entries(PH_SURFACES)){const dir=`${A}/surf/${k}`;if(resOk(dir,PH_RES)&&['color','normal','rough'].every(m=>fs.existsSync(`${dir}/${m}.jpg`)))continue;
  const f=await(await get(`https://api.polyhaven.com/files/${id}`)).json();for(const[m,n]of[['Diffuse','color'],['nor_gl','normal'],['Rough','rough']])await save((f[m][PH_RES]||f[m]['1k']).jpg.url,`${dir}/${n}.jpg`);
  fs.writeFileSync(`${dir}/.res`,PH_RES);console.log('surface',k,id);}
// street props + plants (Poly Haven 1k glTF)
export const PROPS=['street_lamp_01','street_lamp_02','fire_hydrant','metal_trash_can','painted_wooden_bench','exterior_aircon_unit','concrete_road_barrier',
  'jacaranda_tree','tree_small_02','fir_tree_01','island_tree_02','shrub_01','shrub_02','shrub_04'];
// the estates' furniture (Poly Haven 1k glTF, CC0): list in src/estateCatalog.js
PROPS.push(...INTERIOR);
for(const n of PROPS){const dir=`${A}/ph/${n}`;if(fs.existsSync(`${dir}/${n}.gltf`)&&resOk(dir,PH_RES))continue;const f=await(await get(`https://api.polyhaven.com/files/${n}`)).json();const g=(f.gltf[PH_RES]||f.gltf['1k']).gltf;fs.rmSync(dir,{recursive:true,force:true});
  await save(g.url,`${dir}/${n}.gltf`);for(const[rel,v]of Object.entries(g.include||{}))await save(v.url,`${dir}/${rel}`);fs.writeFileSync(`${dir}/.res`,PH_RES);console.log('model',n);}
// the drivable car (life sim, 2026-12-13): Khronos glTF sample "Car Concept" (CC-BY 4.0, Eric Chadwick / DGG, from a CC0 model by
// Unity Fan). Not in the repo; downloaded here like every other pack.
if(!fs.existsSync(`${A}/car/CarConcept.glb`)){await save('https://raw.githubusercontent.com/KhronosGroup/glTF-Sample-Assets/main/Models/CarConcept/glTF-Binary/CarConcept.glb',`${A}/car/CarConcept.glb`);console.log('model car');}
console.log('city assets ready');
