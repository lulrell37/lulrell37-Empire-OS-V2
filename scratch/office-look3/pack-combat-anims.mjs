// node pack-combat-anims.mjs : the sword, shield, spell and grave-husk clips the Marches need (src/combatSim.js names them), from the same CC0 libraries as
// pack-social-anims.mjs. A file of their own, loaded only when he goes there: ../../assets/models/combatAnims.glb.
import fs from 'fs';import path from 'path';import {readGlb,pack} from './pack-social-anims.mjs';import {MOVES} from './src/combatSim.js';import {WALKS,WILDCLIPS} from './src/fightBody.js';
const DIR=process.env.UAL_CACHE||'/tmp/ual',libs={ual1:readGlb(fs.readFileSync(path.join(DIR,'UAL1.glb'))),ual2:readGlb(fs.readFileSync(path.join(DIR,'UAL2.glb')))};
const BEAST=new Set(Object.keys(MOVES).filter(k=>/^c(nip|bite|jaws|pounce|swipe|charge|butt|stomp|roar)$/.test(k)));   // animals move by code (src/dinoBody.js)
const has=(l,n)=>libs[l].json.animations.some(a=>a.name===n||a.name==='Armature|'+n),names=[...new Set([...Object.entries(MOVES).filter(([k])=>!BEAST.has(k)).flatMap(([,m])=>m.seq.map(s=>s[0])),...WALKS,...WILDCLIPS])];
const pick=names.map(n=>{const l=has('ual1',n)?'ual1':has('ual2',n)?'ual2':null;if(!l)throw new Error('no clip '+n);return [l,n];});const out=pack(libs,pick),f='../../assets/models/combatAnims.glb';fs.writeFileSync(f,out);console.log(`wrote ${f} (${(out.length/1e6).toFixed(2)} MB, ${pick.length} clips)`);
