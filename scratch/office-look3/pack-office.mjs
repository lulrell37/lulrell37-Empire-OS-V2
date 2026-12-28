// Packs the office's models + textures into {path: {buf, ext}} for build.mjs (hashed files in dist/city/a, or data URIs with SINGLE=1).
// Textures (owner 2026-12-12: 415's office looked flat and blurry next to look test 2's): the room surfaces (floor, walls,
// carpet) and the big pieces you see up close stay at look test 2's full 1024 px; small props go to 512. Run
// `node fetch-office-assets.mjs` first. The two photo skies (assets/ph/hdri) light the office the way look test 2 did (sky.js).
import {onDisk} from './pack-lazy.mjs';import {ANY_IDS} from './src/simSpec.js';
import fs from 'fs';import path from 'path';import {execFileSync} from 'child_process';
import {CAT} from './src/officeCatalog.js';
// Full size (look test 2's 1024 px) for the room surfaces and the big furniture; everything else 512.
const FULL=/assets\/ph\/(tex|sofa_02|modern_coffee_table_01|metal_office_desk|round_wooden_table_01|modern_arm_chair_01|wooden_bookshelf_worn|steel_frame_shelves_01|drawer_cabinet)\//;
export const texSize=(f)=>FULL.test(f)?1024:512;
const MIME={'.hdr':'application/octet-stream','.obj':'text/plain','.mtl':'text/plain','.gltf':'model/gltf+json','.bin':'application/octet-stream','.jpg':'image/jpeg','.png':'image/png','.glb':'model/gltf-binary'};
export function packOffice(){
  const files=new Set();
  for(const d of Object.values(CAT)){files.add(d.url);
    if(d.type==='obj')files.add(d.url.replace(/\.obj$/,'.mtl'));
    else if(/\.glb$/.test(d.url)){if(d.lod&&fs.existsSync(d.lod))files.add(d.lod);}   // self-contained (the slim props, slimProps.js); it used to be read as JSON and stopped every full build
    else{const dir=path.dirname(d.url),j=JSON.parse(fs.readFileSync(d.url,'utf8'));for(const x of[...(j.buffers||[]),...(j.images||[])])if(x.uri&&!x.uri.startsWith('data:'))files.add(path.join(dir,decodeURI(x.uri)));}}
  for(const n of['wood_floor_deck','plaster_grey_04','concrete_floor_02'])for(const k of['Diffuse','nor_gl','Rough'])files.add(`assets/ph/tex/${n}_${k}.jpg`);
  for(const k of['day','night'])files.add(`assets/ph/hdri/${k}.hdr`);
  // photo-built characters (full + lighter copy) and the shared animation library; ?lean=1 build skips the full-detail copies
  const CH=[...new Set(['haven','ara','selene','muse1','stephanie','aisha','resident1','resident2','resident3','resident4','elisa','dina','deandre','dino','atlas','sim_ara','fit_gotham',
    // everybody the game can put on somebody (simSpec.js BASES): the manor family and their suits were left out of a full build, 2026-12-24
    ...ANY_IDS.map(id=>id==='ara'?'sim_ara':id)])];   // + Dion's family (2026-12-13), A.T.L.A.S. (2026-12-18)
  files.add('../../assets/models/officeWorker.glb');files.add('../../assets/models/socialAnims.glb');files.add('../../assets/models/combatAnims.glb');files.add('../../assets/models/walkBack.glb');for(const c of CH){files.add(`../../assets/models/characters/${c}_lod.glb`);if(!process.env.LEAN)files.add(`../../assets/models/characters/${c}.glb`);}
  const tmp=fs.mkdtempSync('/tmp/pack-office-');const pack={};let bytes=0;
  for(const f of files){if(!fs.existsSync(f))throw new Error('missing asset '+f+' (run node fetch-office-assets.mjs)');
    let p=f;if(/\.(jpg|png)$/.test(f)){p=path.join(tmp,f.replace(/[\/]/g,'_'));const px=texSize(f);execFileSync('convert',[f,'-resize',`${px}x${px}>`,'-quality','85',p]);}
    const o={ext:path.extname(f),mime:MIME[path.extname(f)]||'application/octet-stream'};if(p===f)pack[f]=onDisk(p,o);else{const b=fs.readFileSync(p);fs.rmSync(p);pack[f]={buf:b,size:b.length,...o};}bytes+=pack[f].size;}
  fs.rmSync(tmp,{recursive:true,force:true});return{pack,files:files.size,bytes};}
