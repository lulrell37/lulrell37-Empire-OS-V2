// node pack-crowd.mjs [id…] : the people of the street seen from further off (owner, 2026-12-25: "make them not block figures anymore").
// Each is one of the real bodies' light copy made lighter still: one mesh, one picture (all its photos on one sheet), about 5,000
// triangles, on the same skeleton. crowdFar.js bakes their walk once and draws them all as instances.
//   ../../assets/models/crowd/<id>.glb ; _TINT 1 = the top, 2 = the trousers / skirt (each person has their own colour)
import {createRequire} from 'module';import fs from 'fs';
const req=createRequire('/home/runner/workspace/.tools/gltf/package.json');
const {NodeIO,Document}=req('@gltf-transform/core'),{ALL_EXTENSIONS}=req('@gltf-transform/extensions'),{MeshoptSimplifier}=req('meshoptimizer'),sharp=req('sharp');
await MeshoptSimplifier.ready;
export const WHO=['deandre','wm_bruce','wm_dick','wm_alfred','dina','elisa','resident1','resident2','resident4','wm_helena','wm_kate','haven','st_marcus','st_otis','st_ray','st_kenji','st_luis','st_walter','st_darnell','st_james','st_arjun','st_cruz','st_naomi','st_mei','st_claire','st_gloria','st_hannah','st_imani','st_rosa'];
const io=new NodeIO().registerExtensions(ALL_EXTENSIONS),dir='../../assets/models/',T=256,GX=4,GY=2;fs.mkdirSync(dir+'crowd',{recursive:true});
const s2=c=>c<=.0031308?c*12.92:1.055*Math.pow(c,1/2.4)-.055;
// how many triangles a part keeps
const keep=n=>/^skin/.test(n)?1900:/^hair/.test(n)?900:/shoe|flat|boot|sneaker/.test(n)?420:/eyes/.test(n)?60:/brow/.test(n)?60:1300;
for(const id of process.argv.slice(2).length?process.argv.slice(2):WHO){const d=await io.read(`${dir}characters/${id}_lod.glb`),R=d.getRoot(),parts=[],tiles=[];let skin=null,skinNode=null;
  for(const n of R.listNodes()){const m=n.getMesh();if(!m)continue;if(!skin){skin=n.getSkin();skinNode=n;}else if(n.getSkin()!==skin){const a=n.getSkin().listJoints(),b=skin.listJoints();if(a.length!==b.length||a.some((j,i)=>j!==b[i]))throw Error(id+': another joint list on '+n.getName());}
    for(const p of m.listPrimitives()){const mat=p.getMaterial(),nm=mat.getName();if(/lash/.test(nm))continue;parts.push({p,nm,mat});}}
  const V={p:[],n:[],u:[],j:[],w:[],t:[]},I=[];let k=0;
  for(const {p,nm,mat} of parts){const g=s=>p.getAttribute(s),P=g('POSITION'),N=g('NORMAL'),U=g('TEXCOORD_0'),J=g('JOINTS_0'),W=g('WEIGHTS_0');let idx=new Uint32Array(p.getIndices().getArray());
    // vertices split for seams are joined first by place, so the shape can be thinned across them
    const pos=new Float32Array(P.getCount()*3),e=[];for(let i=0;i<P.getCount();i++){P.getElement(i,e);pos.set(e.slice(0,3),i*3);}
    const want=keep(nm)*3;if(idx.length>want){let [r]=MeshoptSimplifier.simplify(idx,pos,3,want,.02,[]);if(r.length>want*1.35){const [q]=MeshoptSimplifier.simplifySloppy(idx,pos,3,null,Math.floor(want/3)*3,.03);if(q.length>want*.4)r=q;}idx=r;}
    const map=new Map(),tx=k%GX,ty=Math.floor(k/GX);if(k>=GX*GY)throw Error(id+': too many parts');k++;
    const wr=x=>{const f=x-Math.floor(x);return x!==0&&f===0?1:f;},top=/shirt|tee|top|blouse|sweater|cardigan|dress/.test(nm)&&!/suit/.test(nm)?1:/jeans|pants|skirt|shorts/.test(nm)?2:0;
    for(const i of idx){let q=map.get(i);if(q===undefined){q=V.t.length;map.set(i,q);P.getElement(i,e);V.p.push(...e.slice(0,3));N.getElement(i,e);V.n.push(...e.slice(0,3));U.getElement(i,e);const m=1.5/T;V.u.push((tx+m+wr(e[0])*(1-2*m))/GX,(ty+m+wr(e[1])*(1-2*m))/GY);J.getElement(i,e);V.j.push(...e);W.getElement(i,e);V.w.push(...e);V.t.push(top);}I.push(q);}
    const f=mat.getBaseColorFactor().slice(0,3).map(s2),tex=mat.getBaseColorTexture();let im=tex?sharp(Buffer.from(tex.getImage())).resize(T,T,{fit:'fill'}).ensureAlpha():sharp({create:{width:T,height:T,channels:4,background:'#ffffff'}});
    const {data}=await im.raw().toBuffer({resolveWithObject:true});for(let i=0;i<data.length;i+=4)for(let c=0;c<3;c++)data[i+c]=Math.min(255,data[i+c]*f[c]);const op=mat.getAlphaMode()==='OPAQUE';if(op)for(let i=3;i<data.length;i+=4)data[i]=255;
    tiles.push({input:await sharp(data,{raw:{width:T,height:T,channels:4}}).png().toBuffer(),left:tx*T,top:ty*T});}
  // everything into the first mesh; the rest goes
  const buf=R.listBuffers()[0],acc=(t,a)=>d.createAccessor().setType(t).setArray(a).setBuffer(buf),nv=V.t.length;
  const png=await sharp({create:{width:T*GX,height:T*GY,channels:4,background:{r:90,g:70,b:60,alpha:1}}}).composite(tiles.map(t=>({...t,blend:'over'}))).webp({quality:88}).toBuffer();
  // alpha of hair: composite 'over' an opaque sheet loses it, so it is put back from the tiles
  const {data:out}=await sharp(png).ensureAlpha().raw().toBuffer({resolveWithObject:true});for(const t of tiles){const {data}=await sharp(t.input).raw().toBuffer({resolveWithObject:true});for(let y=0;y<T;y++)for(let x=0;x<T;x++)out[((t.top+y)*T*GX+t.left+x)*4+3]=data[(y*T+x)*4+3];}
  const sheet=await sharp(out,{raw:{width:T*GX,height:T*GY,channels:4}}).webp({quality:86,alphaQuality:80}).toBuffer();
  const tex=d.createTexture('people').setMimeType('image/webp').setImage(sheet),mat=d.createMaterial('person').setBaseColorTexture(tex).setRoughnessFactor(.78).setMetallicFactor(0).setAlphaMode('MASK').setAlphaCutoff(.42);
  const wa=new Float32Array(V.w);for(let i=0;i<nv;i++){const s=wa[i*4]+wa[i*4+1]+wa[i*4+2]+wa[i*4+3]||1;for(let c=0;c<4;c++)wa[i*4+c]/=s;}
  const prim=d.createPrimitive().setMaterial(mat).setIndices(acc('SCALAR',nv<65536?new Uint16Array(I):new Uint32Array(I))).setAttribute('POSITION',acc('VEC3',new Float32Array(V.p))).setAttribute('NORMAL',acc('VEC3',new Float32Array(V.n))).setAttribute('TEXCOORD_0',acc('VEC2',new Float32Array(V.u))).setAttribute('JOINTS_0',acc('VEC4',new Uint16Array(V.j))).setAttribute('WEIGHTS_0',acc('VEC4',wa)).setAttribute('_TINT',acc('SCALAR',new Float32Array(V.t)));
  const mesh=d.createMesh('body').addPrimitive(prim);for(const n of R.listNodes())if(n.getMesh()){if(n===skinNode)n.setMesh(mesh);else n.dispose();}
  d.createExtension(ALL_EXTENSIONS.find(E=>E.EXTENSION_NAME==='EXT_texture_webp')).setRequired(true);for(const a of R.listAnimations())a.dispose();
  const {prune}=req('@gltf-transform/functions');await d.transform(prune({keepAttributes:true,keepLeaves:true}));await io.write(`${dir}crowd/${id}.glb`,d);
  console.log(id,I.length/3|0,'triangles',nv,'points',(fs.statSync(`${dir}crowd/${id}.glb`).size/1024|0)+' KB');}
