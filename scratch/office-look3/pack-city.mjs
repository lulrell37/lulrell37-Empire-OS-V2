// Packs the city's photo materials (ambientCG, CC0) into {path: data URI} for build.mjs. Run `node fetch-city-assets.mjs` first.
// Colour maps 1024 px (facades keep their windows sharp), normal / roughness / metal 512, night window emission 512. ?lean / LEAN=1: all 512.
import {INTERIOR} from './src/estateCatalog.js';
import fs from 'fs';import path from 'path';import {execFileSync} from 'child_process';
export const FACADES=['018','019','020','021','022','023','024','025'];
export const SURFACES=['asphalt','paving','grass','siding','shingles','gravel','concrete','bricks','castle','ashlar','slate','scales','rock','setts','lawn','checker','parquet','panel','velvet','flags','blackmarble','cloth','render','walnut','travertine','terrazzo','labwall','epoxy','steelplate','darkoak'];
export function packCity(){const files=[];
  for(const f of FACADES)for(const k of['color','normal','rough','metal','emission'])files.push(`assets/city/facade/${f}/${k}.jpg`);
  for(const s of SURFACES)for(const k of['color','normal','rough'])files.push(`assets/city/surf/${s}/${k}.jpg`);
  // the estates' furniture: glTF + .bin as they are, textures 512 px
  const MIME={'.gltf':'model/gltf+json','.bin':'application/octet-stream','.jpg':'image/jpeg','.png':'image/png'};const models=[];
  for(const n of INTERIOR){const g=`assets/city/ph/${n}/${n}.gltf`;if(!fs.existsSync(g))throw new Error('missing asset '+g+' (run node fetch-city-assets.mjs)');models.push(g);
    const j=JSON.parse(fs.readFileSync(g,'utf8'));for(const x of[...(j.buffers||[]),...(j.images||[])])if(x.uri&&!x.uri.startsWith('data:'))models.push(path.join(path.dirname(g),decodeURI(x.uri)));}
  const tmp=fs.mkdtempSync('/tmp/pack-city-');const pack={};let bytes=0,n=0;
  for(const f of files){if(!fs.existsSync(f)){if(/metal/.test(f))continue;throw new Error('missing asset '+f+' (run node fetch-city-assets.mjs)');}
    const px=process.env.LEAN||!/color/.test(f)?512:1024,p=path.join(tmp,f.replace(/[\/]/g,'_'));execFileSync('magick',[f,'-resize',`${px}x${px}>`,'-quality','84',p]);
    const b=fs.readFileSync(p);bytes+=b.length;n++;pack[f]='data:image/jpeg;base64,'+b.toString('base64');}
  for(const f of models){let p=f;if(/\.(jpg|png)$/.test(f)){p=path.join(tmp,f.replace(/[\/]/g,'_'));execFileSync('magick',[f,'-resize','512x512>','-quality','84',p]);}
    const b=fs.readFileSync(p);bytes+=b.length;n++;pack[f]=`data:${MIME[path.extname(f)]||'application/octet-stream'};base64,${b.toString('base64')}`;}
  fs.rmSync(tmp,{recursive:true,force:true});return{pack,files:n,bytes};}
