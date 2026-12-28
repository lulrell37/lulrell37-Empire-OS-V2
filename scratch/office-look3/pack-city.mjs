// Packs the city's photo materials (ambientCG, CC0) into {path: {buf, ext, avg}} for build.mjs (avg = the texture's mean colour, the
// plain stand-in a streamed material shows until its photo arrives). Run `node fetch-city-assets.mjs` first.
// Sizes (owner, 2026-12-18: "make everything look 4k"; were colour 1024, the rest 512, model textures 512): colour and normal maps 2048
// (the surface's look and its relief), roughness / metal / night window emission 1024, the models' own textures 1024. LEAN=1: all 512.
import {onDisk} from './pack-lazy.mjs';import {INTERIOR,ECAT} from './src/estateCatalog.js';import {photoCaps} from './sizes.mjs';
import {HOME_GLB} from './src/homeCatalog.js';
import {VEH_GLB} from './src/vehicleCatalog.js';import {HERO_GLB} from './src/heroCatalog.js';
import {STREET_GLB} from './src/streetCatalog.js';
import {MARINE_GLB} from './src/marineCatalog.js';
import {FRONTS_GLB} from './src/frontsCatalog.js';
import {CREATURE_GLB} from './src/creatureCatalog.js';
import {NEON_GLB} from './src/neonCatalog.js';
import {BRIDGE_GLB} from './src/bridgeCatalog.js';
import {ARMS_GLB} from './src/armsCatalog.js';
import {BATHS_OPEN} from './src/pressPlan.js';import fs from 'fs';import path from 'path';import {execFileSync} from 'child_process';
// the third, smallest detail (bake-tiny.mjs), where one has been made
const tiny=d=>{const t=d.lod.replace(/_lod\.glb$/,'_tiny.glb');return fs.existsSync(t)?[t]:[];};
export const FACADES=['018','019','020','021','022','023','024','025'];
export const SURFACES=['cobbles','brickway','sand','clay','metalroof','deck','asphalt','rs_walk','rs_road','rs_wear','paving','grass','siding','shingles','gravel','concrete','bricks','castle','ashlar','slate','scales','rock','setts','lawn','checker','parquet','panel','velvet','flags','blackmarble','cloth','render','walnut','travertine','terrazzo','labwall','epoxy','epoxyflake','steelplate','darkoak','whitemarble','calacatta','lightoak','herring','carpet','carpetw','bathtile','subway','porcelain','junglefloor','es_brick'];
export function packCity(){const files=[];
  for(const s of SURFACES)for(const k of['color','normal','rough'])files.push(`assets/city/surf/${s}/${k}.jpg`);
  // the estates' furniture: glTF + .bin as they are, textures 512 px
  const MIME={'.glb':'model/gltf-binary','.obj':'text/plain','.mtl':'text/plain','.webp':'image/webp','.json':'application/json','.gltf':'model/gltf+json','.bin':'application/octet-stream','.jpg':'image/jpeg','.png':'image/png'};const models=[];
  for(const n of INTERIOR){const g=`assets/city/ph/${n}/${n}.gltf`;if(!fs.existsSync(g))throw new Error('missing asset '+g+' (run node fetch-city-assets.mjs)');models.push(g);
    const j=JSON.parse(fs.readFileSync(g,'utf8'));for(const x of[...(j.buffers||[]),...(j.images||[])])if(x.uri&&!x.uri.startsWith('data:'))models.push(path.join(path.dirname(g),decodeURI(x.uri)));}
  // the homes' Kenney (OBJ + MTL) and KayKit (glTF) pieces: from the office's pack folders (fetch-office-assets.mjs), as they are
  for(const d of Object.values(ECAT)){if(d.url.startsWith('assets/city/')||d.url.startsWith('assets/ph/'))continue;
    if(!fs.existsSync(d.url)&&!BATHS_OPEN&&/\/sp_/.test(d.url))continue;   // the baths' pieces, until they are open
    if(!fs.existsSync(d.url))throw new Error('missing asset '+d.url+' (run node fetch-office-assets.mjs)');models.push(d.url);
    if(d.type==='obj')models.push(d.url.replace(/\.obj$/,'.mtl'));
    else if(/\.glb$/.test(d.url)){if(d.lod&&fs.existsSync(d.lod))models.push(d.lod);}   // self-contained (the Blender fixtures, tools/interiors)
    else{const j=JSON.parse(fs.readFileSync(d.url,'utf8'));for(const x of[...(j.buffers||[]),...(j.images||[])])if(x.uri&&!x.uri.startsWith('data:'))models.push(path.join(path.dirname(d.url),decodeURI(x.uri)));}}
  // the modelled homes (tools/homes, Blender): full model + LOD, as they are
  for(const d of Object.values(HOME_GLB))for(const f of [d.url,d.lod,...(d.tiny?[d.tiny]:[]),...(d.thumb?[d.thumb]:[])]){if(!fs.existsSync(f))throw new Error('missing asset '+f+' (export it with tools/homes/homes.py)');models.push(f);}
  // the traffic vehicles (tools/vehicles/vehicles.py, Blender): full model + LOD
  for(const d of [...Object.values(VEH_GLB),...Object.values(HERO_GLB)])for(const f of [d.url,d.lod,...tiny(d)]){if(!fs.existsSync(f))throw new Error('missing asset '+f+' (export it with tools/vehicles/vehicles.py)');models.push(f);}
  // street furniture (tools/city/street.py, Blender): signals, lamps, bus shelters
  for(const d of Object.values(STREET_GLB))for(const f of [d.url,d.lod,...tiny(d)]){if(!fs.existsSync(f))throw new Error('missing asset '+f+' (export it with tools/city/street.py)');models.push(f);}
  // the marina (tools/city/marine.py, Blender): boats, docks, pilings
  for(const d of Object.values(MARINE_GLB))for(const f of [d.url,d.lod,...tiny(d)]){if(!fs.existsSync(f))throw new Error('missing asset '+f+' (export it with tools/city/marine.py)');models.push(f);}
  // the river bridges (tools/city/bridge.py, Blender)
  // the light bodies of the street's people (pack-crowd.mjs)
  for(const n of ['deandre','wm_bruce','wm_dick','wm_alfred','dina','elisa','resident1','resident2','resident4','wm_helena','wm_kate','haven','st_marcus','st_otis','st_ray','st_kenji','st_luis','st_walter','st_darnell','st_james','st_arjun','st_cruz','st_naomi','st_mei','st_claire','st_gloria','st_hannah','st_imani','st_rosa']){const f=`../../assets/models/crowd/${n}.glb`;if(!fs.existsSync(f))throw new Error('missing '+f+' (node pack-crowd.mjs)');models.push(f);}
  for(const d of Object.values(FRONTS_GLB))for(const f of [d.url,d.lod,d.imp].filter(Boolean)){if(!fs.existsSync(f))throw new Error('missing asset '+f+' (export it with tools/city/fronts.py)');models.push(f);}
  // the Savage Land's animals (tools/creatures/dinos.py, Blender)
  for(const d of Object.values(CREATURE_GLB))for(const f of [d.url,d.lod]){if(!fs.existsSync(f))throw new Error('missing asset '+f+' (export it with tools/creatures/dinos.py)');models.push(f);}
  for(const d of Object.values(BRIDGE_GLB))for(const f of [d.url,d.lod]){if(!fs.existsSync(f))throw new Error('missing asset '+f+' (export it with tools/city/bridge.py)');models.push(f);}
  // neon signs (tools/city/neon.py, Blender)
  for(const d of Object.values(ARMS_GLB))for(const f of [d.url,d.lod]){if(!fs.existsSync(f))throw new Error('missing asset '+f+' (export it with tools/weapons/arms.py)');models.push(f);}
  for(const d of Object.values(NEON_GLB))for(const f of [d.url,d.lod,...tiny(d)]){if(!fs.existsSync(f))throw new Error('missing asset '+f+' (export it with tools/city/neon.py)');models.push(f);}
  // the downtown facade kit (tools/city/facade_kit2.py, Blender), its bays photographed for the towers far off, and the rooms behind the glass
  {const f='assets/models/city/facade_kit2.glb';if(!fs.existsSync(f))throw new Error('missing asset '+f+' (export it with tools/city/facade_kit2.py)');models.push(f);}
  const kitPics=['rooms','shops','bay_col','bay_nrm','bay_rwp'].map(k=>`assets/city/kit/${k}.jpg`);for(const f of kitPics)if(!fs.existsSync(f))throw new Error('missing asset '+f+' (tools/city/kit_pack.sh)');
  // the baked trees (bake-trees.mjs): atlas + its numbers, as they are. None baked = the game draws its cone trees.
  if(fs.existsSync('assets/city/car/CarConcept.glb'))models.push('assets/city/car/CarConcept.glb');   // the drivable car (car.js); missing = no driving, never a box car
  const IMP='assets/city/impostor';if(fs.existsSync(IMP))for(const f of fs.readdirSync(IMP))if(/\.(webp|json)$/.test(f))models.push(IMP+'/'+f);
  const tmp=fs.mkdtempSync('/tmp/pack-city-');const pack={};let bytes=0,n=0;
  for(const f of files){if(!fs.existsSync(f)){if(/metal/.test(f))continue;throw new Error('missing asset '+f+' (run node fetch-city-assets.mjs)');}
    const px=process.env.LEAN?512:/(color|normal)\.jpg$/.test(f)?2048:1024,p=path.join(tmp,f.replace(/[\/]/g,'_'));execFileSync('magick',[f,'-resize',`${px}x${px}>`,'-quality','88',p]);
    const b=fs.readFileSync(p);bytes+=b.length;n++;const avg='#'+execFileSync('magick',[p,'-resize','1x1!','-format','%[fx:int(255*u.r+.5)],%[fx:int(255*u.g+.5)],%[fx:int(255*u.b+.5)]','info:']).toString().trim().split(',').map(v=>(+v).toString(16).padStart(2,'0')).join('');
    pack[f]={buf:b,ext:'.jpg',mime:'image/jpeg',avg};
    // a small copy for ?q=low (weak devices, the build machine's checks), so it never downloads or decodes the 2048 one: the old sizes
    if(!process.env.LEAN){const lo=/color\.jpg$/.test(f)?1024:512,pl=p+'.lo.jpg';execFileSync('magick',[p,'-resize',`${lo}x${lo}>`,'-quality','84',pl]);
      const bl=fs.readFileSync(pl);bytes+=bl.length;n++;pack[f+'@lo']={buf:bl,ext:'.jpg',mime:'image/jpeg',avg};}}
  // Create-A-Sim's man and woman, the wardrobe, its pictures and the inventory's: at their full size (base_bake.py, pack-shapes / pack-wear / sim-thumbs / goods-sheet .mjs)
  for(const d of ['assets/sim','assets/sim/wear','assets/sim/thumbs']){if(!fs.existsSync(d)){if(d!=='assets/sim/thumbs')throw new Error('missing '+d+' (tools/characters/ara_hq, pack-shapes.mjs, pack-wear.mjs)');continue;}
    for(const q of fs.readdirSync(d)){const f=d+'/'+q;if(fs.statSync(f).isDirectory())continue;pack[f]=onDisk(f,{ext:path.extname(f),mime:MIME[path.extname(f)]||'application/octet-stream'});bytes+=pack[f].size;n++;}}
  for(const f of kitPics){pack[f]=onDisk(f,{ext:'.jpg',mime:'image/jpeg'});bytes+=pack[f].size;n++;}
  const CAPS=photoCaps();   // small things need small photos (sizes.mjs)
  for(const f of models){let p=f;if(/\.(jpg|png)$/.test(f)){p=path.join(tmp,f.replace(/[\/]/g,'_'));const mp=process.env.LEAN?512:CAPS[f]||1024;execFileSync('magick',[f,'-resize',`${mp}x${mp}>`,'-quality','88',p]);}
    const o={ext:path.extname(f),mime:MIME[path.extname(f)]||'application/octet-stream'};if(p===f)pack[f]=onDisk(p,o);else{const b=fs.readFileSync(p);fs.rmSync(p);pack[f]={buf:b,size:b.length,...o};}bytes+=pack[f].size;n++;}
  fs.rmSync(tmp,{recursive:true,force:true});return{pack,files:n,bytes};}
