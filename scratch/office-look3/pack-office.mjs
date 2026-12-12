// Packs the office's models + textures into {path: data URI} for build.mjs to inline (so the preview stays one file).
// Textures are downsized (256 px jpeg) to keep the file small; run `node fetch-office-assets.mjs` first.
import fs from 'fs';import path from 'path';import {execFileSync} from 'child_process';
import {CAT} from './src/officeCatalog.js';
const MIME={'.obj':'text/plain','.mtl':'text/plain','.gltf':'model/gltf+json','.bin':'application/octet-stream','.jpg':'image/jpeg','.png':'image/png'};
export function packOffice(){
  const files=new Set();
  for(const d of Object.values(CAT)){files.add(d.url);
    if(d.type==='obj')files.add(d.url.replace(/\.obj$/,'.mtl'));
    else{const dir=path.dirname(d.url),j=JSON.parse(fs.readFileSync(d.url,'utf8'));for(const x of[...(j.buffers||[]),...(j.images||[])])if(x.uri&&!x.uri.startsWith('data:'))files.add(path.join(dir,decodeURI(x.uri)));}}
  for(const n of['wood_floor_deck','plaster_grey_04','concrete_floor_02'])for(const k of['Diffuse','nor_gl','Rough'])files.add(`assets/ph/tex/${n}_${k}.jpg`);
  const tmp=fs.mkdtempSync('/tmp/pack-office-');const pack={};let bytes=0;
  for(const f of files){if(!fs.existsSync(f))throw new Error('missing asset '+f+' (run node fetch-office-assets.mjs)');
    let p=f;if(/\.(jpg|png)$/.test(f)){p=path.join(tmp,f.replace(/[\/]/g,'_'));execFileSync('convert',[f,'-resize','256x256>','-quality','70',p]);}
    const b=fs.readFileSync(p);bytes+=b.length;pack[f]=`data:${MIME[path.extname(f)]||'application/octet-stream'};base64,${b.toString('base64')}`;}
  return{pack,files:files.size,bytes};}
