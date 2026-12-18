// node compare-model.mjs: before / after pictures of the 4K pass on one model or surface at a time, drawn by the game's own
// renderer settings without the city (light enough for the 8 GB build machine). Writes out/compare4k/<name>-before|after.png.
//   colonial house: the old export (textures 256-512 px, out/compare4k/colonial-old.glb) vs the new (1024), close and wide
//   pavement / asphalt: the old texture copies (1024 colour, 512 relief) vs the new 2048, at eye level looking along the ground
// Before = texture filtering 4x, no sharpening; after = 16x and the sharpening pass.
import {launch,serveDir} from './lib.mjs';import {execFileSync} from 'child_process';import fs from 'fs';import path from 'path';
const HERE=path.dirname(new URL(import.meta.url).pathname);fs.mkdirSync(path.join(HERE,'out/compare4k'),{recursive:true});
execFileSync('npx',['esbuild','src/previewModel.js','--bundle','--format=esm','--outfile=preview/model.js','--log-level=error'],{cwd:HERE,stdio:'inherit'});
fs.writeFileSync(path.join(HERE,'preview/model.html'),'<!doctype html><html><head><meta charset="utf-8"><style>html,body{margin:0;overflow:hidden}</style></head><body><script type="module" src="/preview/model.js"></script></body></html>');
const base=(await serveDir(HERE)).replace(/city\/$/,'');
const BEFORE='aniso=4&sharp=0',AFTER='aniso=16&sharp=.3';
const JOBS=[
  ['house-close',`glb=/out/compare4k/colonial-old.glb&${BEFORE}`,`glb=/assets/models/homes/colonial.glb&${AFTER}`,[[5.5,2.2,11],[1.2,2.6,4.5]]],
  ['house-wide',`glb=/out/compare4k/colonial-old.glb&${BEFORE}`,`glb=/assets/models/homes/colonial.glb&${AFTER}`,[[-11,5.5,17],[0,3.2,0]]],
  ['pavement',`surf=paving&tile=2&q=low&${BEFORE}`,`surf=paving&tile=2&${AFTER}`,[[0,1.6,6],[0,0,-6]]],
  ['asphalt',`surf=asphalt&tile=3&q=low&${BEFORE}`,`surf=asphalt&tile=3&${AFTER}`,[[0,1.6,6],[0,0,-10]]],
];
const only=process.env.ONLY;
for(const [name,bq,aq,[p,t]] of JOBS){if(only&&only!==name)continue;
  for(const [mode,qs] of [['before',bq],['after',aq]]){const b=await launch({w:+(process.env.W||960),h:+(process.env.H||600)});
    try{await b.send('Page.navigate',{url:base+'preview/model.html?'+qs});
      for(let i=0;i<120&&!(await b.ev('!!window.__ready'));i++){await new Promise(r=>setTimeout(r,500));if(b.errors.length)break;}
      if(b.errors.length){console.log('FAIL',name,mode,b.errors.slice(0,3));continue;}
      await b.ev(`window.__view(${p},${t})`);await new Promise(r=>setTimeout(r,500));await b.ev(`window.__view(${p},${t})`);
      const f=path.join(HERE,`out/compare4k/${name}-${mode}.png`);await b.shot(f);console.log('wrote',f);
    }finally{b.close();}}}
