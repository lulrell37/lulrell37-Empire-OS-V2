// Takes the pictures out of the packed .glb files and stores each different one once (build.mjs; src/gltf.js loads them). files = the
// pack {path: {buf, ext, mime}}; changed in place: every .glb with embedded images gets image.uri = 'assets/tex/<hash>.<ext>' instead,
// and those pictures join the pack. Pixels are untouched (the same JPEG / PNG bytes). Returns what it saved.
import crypto from 'crypto';
const EXT={'image/jpeg':'.jpg','image/png':'.png','image/webp':'.webp'};
export function splitGlb(buf,put){if(buf.readUInt32LE(0)!==0x46546c67)return null;
  const jl=buf.readUInt32LE(12),j=JSON.parse(buf.subarray(20,20+jl).toString('utf8'));if(!(j.images||[]).some(i=>i.bufferView!=null))return null;
  const o=20+jl;if(buf.readUInt32LE(o+4)!==0x004e4942)return null;const bin=buf.subarray(o+8,o+8+buf.readUInt32LE(o));
  const views=j.bufferViews,gone=new Set();
  if(views.some(v=>v.buffer!==0||v.extensions))return null;   // compressed or split buffers: left as they are
  for(const im of j.images){if(im.bufferView==null)continue;const v=views[im.bufferView],b=Buffer.from(bin.subarray(v.byteOffset||0,(v.byteOffset||0)+v.byteLength));
    im.uri=put(b,EXT[im.mimeType]||'.jpg',im.mimeType||'image/jpeg');gone.add(im.bufferView);delete im.bufferView;}
  // the geometry that stays, packed again without the pictures
  const map=[],keep=[],parts=[];let at=0;views.forEach((v,i)=>{if(gone.has(i))return;map[i]=keep.length;const b=bin.subarray(v.byteOffset||0,(v.byteOffset||0)+v.byteLength);
    keep.push({...v,byteOffset:at});parts.push(b);at+=b.length;const pad=(4-at%4)%4;if(pad){parts.push(Buffer.alloc(pad));at+=pad;}});
  const fix=x=>{if(x&&x.bufferView!=null){if(map[x.bufferView]==null)throw new Error('a picture\'s bytes are also used as geometry');x.bufferView=map[x.bufferView];}};
  for(const a of j.accessors||[]){fix(a);if(a.sparse){fix(a.sparse.indices);fix(a.sparse.values);}}
  j.bufferViews=keep;j.buffers[0].byteLength=at;let js=Buffer.from(JSON.stringify(j));if(js.length%4)js=Buffer.concat([js,Buffer.alloc(4-js.length%4,32)]);
  const head=Buffer.alloc(20);head.writeUInt32LE(0x46546c67,0);head.writeUInt32LE(2,4);head.writeUInt32LE(28+js.length+at,8);head.writeUInt32LE(js.length,12);head.writeUInt32LE(0x4e4f534a,16);
  const bh=Buffer.alloc(8);bh.writeUInt32LE(at,0);bh.writeUInt32LE(0x004e4942,4);return Buffer.concat([head,js,bh,...parts]);}
// store (build.mjs): writes the bytes where they belong at once and gives back the entry that names them, so nothing waits in memory
export function splitGlbs(files,store=(b,o)=>({buf:b,...o})){const r={models:0,pictures:0,unique:0,before:0,after:0};
  const put=(b,ext,mime)=>{r.pictures++;const k='assets/tex/'+crypto.createHash('sha256').update(b).digest('hex').slice(0,16)+ext;if(!files[k]){files[k]=store(b,{ext,mime});r.unique++;r.after+=b.length;}return k;};
  for(const [k,f] of Object.entries(files)){if(f.ext!=='.glb')continue;const was=f.buf;r.before+=was.length;const b=splitGlb(was,put);if(b){const {ext,mime}=f;files[k]=store(b,{ext,mime});r.models++;}r.after+=(b||was).length;}return r;}
