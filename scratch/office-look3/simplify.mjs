// node simplify.mjs <in> <out> <triangles> [prune] : thins one welded mesh for tools/vehicles/real.py (meshoptimizer: keeps edges and flat panels whole,
// where Blender's own collapse crumples them). in = u32 vertices, u32 triangles, f32 xyz…, u32 abc…; out = u32 triangles, f32 worst error in metres, u32 abc…
import fs from 'fs';import {MeshoptSimplifier as S} from 'meshoptimizer';await S.ready;
const [,,i,o,want,prune]=process.argv,b=fs.readFileSync(i),d=new Uint8Array(b).buffer,[nv,nt]=new Uint32Array(d,0,2),P=new Float32Array(d,8,nv*3),F=new Uint32Array(d,8+nv*12,nt*3),N=d.byteLength>8+nv*12+nt*12?new Float32Array(d,8+nv*12+nt*12,nv*3):null;   // f32 normals per vertex, when the shading counts too

// a part it can't thin that far without spoiling it (a chain's links, a knobbly tyre) keeps more; one that still won't is thinned by blocks, never lost
const k=S.getScale(P,3),flag=prune?['Prune']:[];let R,e;for(const m of [1,1.5,2.2,3.2]){const n=Math.min(nt,Math.max(1,want*m|0))*3;[R,e]=N?S.simplifyWithAttributes(F,P,3,N,3,[.35,.35,.35],null,n,1,flag):S.simplify(F,P,3,n,1,flag);if(N)break;if(e*k<.0035)break;}
if((!N&&e*k>.02)||!R.length)[R,e]=S.simplifySloppy(F,P,3,null,Math.max(1,want|0)*3,1);
const h=Buffer.alloc(8);h.writeUInt32LE(R.length/3,0);h.writeFloatLE(e*k,4);
fs.writeFileSync(o,Buffer.concat([h,Buffer.from(R.buffer,R.byteOffset,R.byteLength)]));
