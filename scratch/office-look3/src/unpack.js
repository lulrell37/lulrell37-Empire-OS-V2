// A model file is fetched and made ready on another thread (owner, 2026-12-27: "In the circle no matter how fast it needs to be at full"). The files keep a point's place, facing and picture
// coordinates side by side, the coordinates as 16-bit fractions; the batches (merge.js) want each by itself and the coordinates as plain numbers. Pulling them apart, number by number, was done
// on the page's one thread while he drove: a shop front has up to 900,000 points. Now the worker hands the page the same file already laid out that way.
// unpack(buffer) -> buffer, the same .glb with every list of its own in one piece. Anything it doesn't know comes back as it was.
import {patient,air,ear} from './patient.js';
export function unpack(b){const D=new DataView(b);if(b.byteLength<20||D.getUint32(0,true)!==0x46546C67)return b;const jl=D.getUint32(12,true),J=JSON.parse(new TextDecoder().decode(new Uint8Array(b,20,jl))),at=20+jl+8;
  if(!J.accessors||!J.bufferViews||at>b.byteLength||(J.buffers||[]).length!==1||J.buffers[0].uri||J.bufferViews.some(v=>v.extensions)||J.accessors.some(a=>a.sparse||a.bufferView===undefined))return b;
  const SZ={5120:1,5121:1,5122:2,5123:2,5125:4,5126:4},N={SCALAR:1,VEC2:2,VEC3:3,VEC4:4,MAT2:4,MAT3:9,MAT4:16},T={5120:Int8Array,5121:Uint8Array,5122:Int16Array,5123:Uint16Array,5125:Uint32Array,5126:Float32Array},ONE={5120:127,5121:255,5122:32767,5123:65535};
  const uv=new Set();for(const m of J.meshes||[])for(const p of m.primitives){if(p.extensions&&(p.extensions.KHR_draco_mesh_compression||p.extensions.EXT_meshopt_compression))return b;for(const k in p.attributes)if(k.startsWith('TEXCOORD'))uv.add(p.attributes[k]);}
  const V=[],put=[];let len=0;const room=n=>{const o=len;len+=(n+3)&~3;return o;};
  J.accessors.forEach((a,i)=>{const v=J.bufferViews[a.bufferView],n=N[a.type],wide=uv.has(i)&&a.normalized&&ONE[a.componentType],sz=wide?4:SZ[a.componentType],bytes=a.count*n*sz,o=room(bytes);
    put.push({o,from:at+(v.byteOffset||0)+(a.byteOffset||0),st:v.byteStride||SZ[a.componentType]*n,n,c:a.count,t:a.componentType,wide});const w={buffer:0,byteOffset:o,byteLength:bytes};if(v.target)w.target=v.target;V.push(w);a.bufferView=V.length-1;delete a.byteOffset;
    if(wide){a.componentType=5126;delete a.normalized;delete a.min;delete a.max;}});
  for(const im of J.images||[])if(im.bufferView!==undefined){const v=J.bufferViews[im.bufferView],o=room(v.byteLength);put.push({o,raw:v.byteLength,from:at+(v.byteOffset||0)});V.push({buffer:0,byteOffset:o,byteLength:v.byteLength});im.bufferView=V.length-1;}
  J.bufferViews=V;J.buffers=[{byteLength:len}];let js=new TextEncoder().encode(JSON.stringify(J));const jn=(js.length+3)&~3,out=new ArrayBuffer(28+jn+len),H=new DataView(out),U=new Uint8Array(out);
  H.setUint32(0,0x46546C67,true);H.setUint32(4,2,true);H.setUint32(8,out.byteLength,true);H.setUint32(12,jn,true);H.setUint32(16,0x4E4F534A,true);U.fill(32,20,20+jn);U.set(js,20);H.setUint32(20+jn,len,true);H.setUint32(24+jn,0x004E4942,true);
  const S=new Uint8Array(b),base=28+jn;
  for(const p of put){const o=base+p.o;if(p.raw){U.set(S.subarray(p.from,p.from+p.raw),o);continue;}const z=SZ[p.t],row=p.n*z;
    if(!p.wide&&p.st===row){U.set(S.subarray(p.from,p.from+p.c*row),o);continue;}
    if(p.from%z||p.st%z){// not on a whole number: byte by byte
      const tmp=new Uint8Array(p.c*row);for(let i=0;i<p.c;i++)for(let k=0;k<row;k++)tmp[i*row+k]=S[p.from+i*p.st+k];if(!p.wide){U.set(tmp,o);continue;}const s=new T[p.t](tmp.buffer),d=new Float32Array(out,o,p.c*p.n),q=ONE[p.t],neg=p.t===5120||p.t===5122;for(let i=0;i<d.length;i++)d[i]=neg?Math.max(s[i]/q,-1):s[i]/q;continue;}
    const st=p.st/z,n=p.n,s=new T[p.t](b,p.from,(p.c-1)*st+n);
    if(p.wide){const d=new Float32Array(out,o,p.c*n),q=ONE[p.t],neg=p.t===5120||p.t===5122;for(let i=0,j=0;i<p.c;i++)for(let k=0;k<n;k++){const x=s[i*st+k]/q;d[j++]=neg&&x<-1?-1:x;}}
    else{const d=new T[p.t](out,o,p.c*n);for(let i=0,j=0;i<p.c;i++)for(let k=0;k<n;k++)d[j++]=s[i*st+k];}}
  return out;}
function serve(make,patient){const A=patient(fetch.bind(self),()=>self.postMessage({tick:1}));self.onmessage=async e=>{if(e.data.heard)return A.heard();const {n,u}=e.data;try{const r=await A.fetch(u);if(!r.ok&&r.status!==0)throw new Error('HTTP '+r.status);const b=make(await r.arrayBuffer());self.postMessage({n,b},[b]);}catch(x){self.postMessage({n,err:String(x&&x.message||x)});}};}
// two of them side by side; a page that can't start them (or a file that fails there) reads it the old way
let W;const asks=new Map();let id=0,turn=0;
function threads(){if(W!==undefined)return W;W=null;if(typeof Worker==='undefined'||typeof Blob==='undefined'||!/^http/.test(location.protocol))return W;
  try{const u=URL.createObjectURL(new Blob(['('+serve+')('+unpack+','+patient+')'],{type:'text/javascript'}));
    W=[0,1].map(()=>{const w=new Worker(u);w.onmessage=e=>{if(e.data.tick){air.heard();for(const o of W||[])if(o!==w)o.postMessage({heard:1});return;}const a=asks.get(e.data.n);if(!a)return;asks.delete(e.data.n);e.data.err?a.no(new Error(e.data.err)):a.ok(e.data.b);};w.onerror=()=>{W=null;for(const a of asks.values())a.no(new Error('model thread'));asks.clear();};return w;});ear.push(()=>{for(const w of W||[])w.postMessage({heard:1});});}catch(e){W=null;}return W;}
// the ready file at this address, or null = read it the old way
export function fetchModel(u){const w=threads();if(!w)return null;const n=++id;return new Promise((ok,no)=>{asks.set(n,{ok,no});w[turn++%w.length].postMessage({n,u:new URL(u,location.href).href});});}
