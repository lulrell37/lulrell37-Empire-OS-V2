// node tools/interiors/cap_textures.mjs <dir> [max=1024]: shrinks every texture inside each .glb in <dir> to at most max px
// (ImageMagick), keeping its format. A tablet never needs more for furniture, and 2048 px maps across 37 models ran the
// headless game out of memory (2026-12-17).
import {NodeIO} from '/home/runner/workspace/node_modules/@gltf-transform/core/dist/index.js';
import {ALL_EXTENSIONS} from '/home/runner/workspace/node_modules/@gltf-transform/extensions/dist/index.js';
import fs from 'fs';import path from 'path';import os from 'os';import {execFileSync} from 'child_process';
const [dir,maxS]=process.argv.slice(2);const MAX=+(maxS||1024);const io=new NodeIO().registerExtensions(ALL_EXTENSIONS);
for(const f of fs.readdirSync(dir).filter(n=>n.endsWith('.glb'))){const p=fs.realpathSync(path.join(dir,f));const doc=await io.read(p);let n=0;
  for(const t of doc.getRoot().listTextures()){const img=t.getImage(),size=t.getSize();if(!img||!size||Math.max(...size)<=MAX)continue;
    const ext=t.getMimeType()==='image/png'?'.png':'.jpg',a=path.join(os.tmpdir(),'cap-in'+ext),b=path.join(os.tmpdir(),'cap-out'+ext);
    fs.writeFileSync(a,img);execFileSync('magick',[a,'-resize',`${MAX}x${MAX}>`,...(ext==='.jpg'?['-quality','88']:[]),b]);
    t.setImage(new Uint8Array(fs.readFileSync(b)));n++;}
  if(n){await io.write(p,doc);console.log(f,'textures capped',n);}}
