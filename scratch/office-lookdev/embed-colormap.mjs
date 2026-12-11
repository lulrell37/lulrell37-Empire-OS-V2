// Kenney's GLBs point at Textures/colormap.png (not embedded, so the app would render them white).
// Packs the PNG into each GLB's binary chunk. Usage: node embed-colormap.mjs <colormap.png> <dir>
import fs from 'fs';import path from 'path';
const [png,dir]=process.argv.slice(2);const img=fs.readFileSync(png);
for(const f of fs.readdirSync(dir).filter(f=>f.endsWith('.glb'))){
  const b=fs.readFileSync(path.join(dir,f));
  const jl=b.readUInt32LE(12);const json=JSON.parse(b.slice(20,20+jl).toString());
  if(json.images?.[0]?.bufferView!==undefined)continue; // already embedded
  const binStart=20+jl;const bl=b.readUInt32LE(binStart);const bin=b.slice(binStart+8,binStart+8+bl);
  const pad=(4-bin.length%4)%4;const newBin=Buffer.concat([bin,Buffer.alloc(pad),img,Buffer.alloc((4-img.length%4)%4)]);
  json.bufferViews.push({buffer:0,byteOffset:bin.length+pad,byteLength:img.length});
  json.images[0]={bufferView:json.bufferViews.length-1,mimeType:'image/png',name:'colormap'};
  json.buffers[0].byteLength=newBin.length;
  let js=Buffer.from(JSON.stringify(json));js=Buffer.concat([js,Buffer.alloc((4-js.length%4)%4,0x20)]);
  const total=12+8+js.length+8+newBin.length;
  const h=Buffer.alloc(12);h.writeUInt32LE(0x46546C67,0);h.writeUInt32LE(2,4);h.writeUInt32LE(total,8);
  const jh=Buffer.alloc(8);jh.writeUInt32LE(js.length,0);jh.writeUInt32LE(0x4E4F534A,4);
  const bh=Buffer.alloc(8);bh.writeUInt32LE(newBin.length,0);bh.writeUInt32LE(0x004E4942,4);
  fs.writeFileSync(path.join(dir,f),Buffer.concat([h,jh,js,bh,newBin]));console.log('embedded',f);
}
