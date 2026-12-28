// Fewer draw calls, the same picture (owner, 2026-12-18: "fix the slowness"). The street kit, shop fronts, neon, marina, homes and
// downtown's facades each make one InstancedMesh per material per model per detail level, hundreds of them, most holding a few copies.
// They all load through homeModels.loadParts, whose materials are shared by name, so everything wearing the same material can be drawn
// in ONE call. The kits stay exactly as they are and keep writing to their InstancedMeshes; this file reads those (count, matrices,
// colours, visible), copies them into one mesh per material and stops the originals from drawing themselves. Every copy is also
// tested against the view on its own, so what is behind the camera costs nothing. ?merge=0 = off (each kit draws itself, as before).
import * as THREE from 'three';import {REACH,LIMIT} from './reach.js';

const M=new THREE.Matrix4();
const KEEP=25,PARTS=6;let now=1;   // seconds of play
let ask=0;   // is everything above it shown: worked out once per parent per picture, not once per piece
const up=p=>{if(!p)return false;if(p.isScene)return p.visible;if(p._askT===ask)return p._askV;p._askT=ask;return p._askV=p.visible&&up(p.parent);};
const _pl=new Float64Array(24);
const shown=(o)=>o.visible&&(o.isScene||up(o.parent));   // taken out of the scene = not shown
const attrs=(g)=>Object.keys(g.attributes).filter(k=>!g.attributes[k].isInstancedBufferAttribute);
const layout=(g)=>attrs(g).sort().map(k=>{const a=g.attributes[k];return k+a.itemSize+(k.startsWith('uv')?'f':(a.array||a.data.array).constructor.name+(a.normalized?'n':''));}).join();
// some models keep their texture coordinates as 16-bit fractions, most as floats: one batch needs one kind
function even(g){const own={};let same=true;
  for(const k of attrs(g)){const a=g.attributes[k],uv=k.startsWith('uv')&&a.normalized;if(!uv&&!a.isInterleavedBufferAttribute){own[k]=a;continue;}
    same=false;const n=a.itemSize,T=uv?Float32Array:a.data.array.constructor,out=new T(a.count*n);
    if(uv){const get=[a.getX,a.getY,a.getZ,a.getW];for(let i=0;i<a.count;i++)for(let c=0;c<n;c++)out[i*n+c]=get[c].call(a,i);}
    else{const src=a.data.array,st=a.data.stride,of=a.offset;for(let i=0;i<a.count;i++)for(let c=0;c<n;c++)out[i*n+c]=src[i*st+of+c];}   // packed side by side: pulled apart, same numbers
    own[k]=new THREE.BufferAttribute(out,n,uv?false:a.normalized);}
  if(same&&g.index&&attrs(g).length===Object.keys(g.attributes).length)return g;const o=new THREE.BufferGeometry();o.index=g.index||new THREE.BufferAttribute(Uint32Array.from({length:verts(g)},(_,i)=>i),1);for(const k in own)o.setAttribute(k,own[k]);return o;}
// the ball round a shape, straight from its numbers (three's own way made some 60 MB of garbage in a few seconds of walking; 2026-12-27)
function ballOf(g){const p=g.attributes.position,a=p.array;if(p.isInterleavedBufferAttribute||p.normalized||p.itemSize!==3||!a.length)return g.computeBoundingSphere();const n=p.count*3;let x0=1/0,y0=1/0,z0=1/0,x1=-1/0,y1=-1/0,z1=-1/0;
  for(let i=0;i<n;i+=3){const x=a[i],y=a[i+1],z=a[i+2];if(x<x0)x0=x;if(x>x1)x1=x;if(y<y0)y0=y;if(y>y1)y1=y;if(z<z0)z0=z;if(z>z1)z1=z;}const X=(x0+x1)/2,Y=(y0+y1)/2,Z=(z0+z1)/2;let r=0;
  for(let i=0;i<n;i+=3){const x=a[i]-X,y=a[i+1]-Y,z=a[i+2]-Z,d=x*x+y*y+z*z;if(d>r)r=d;}g.boundingSphere=new THREE.Sphere(new THREE.Vector3(X,Y,Z),Math.sqrt(r));}
const verts=(g)=>g.attributes.position.count,idx=(g)=>g.index?g.index.count:verts(g);

// ---- one draw for many different shapes. three's own BatchedMesh (r160) can't draw the same shape twice or colour a copy, so this is a
// small one of our own on the same path of the renderer (isBatchedMesh, WEBGL_multi_draw). Every copy has a fixed number, its place in the
// list of draws; the shader finds the copy's matrix in a texture by gl_DrawID, and its colour in the matrix's spare bottom row. A copy
// that is hidden or out of view is a draw of 0 triangles.
let patched=false;
export function canMerge(renderer){const gl=renderer.getContext();if(!gl.getExtension('WEBGL_multi_draw'))return false;if(gl.copyBufferSubData)GL=gl;if(patched)return true;patched=true;
  // a batch of which this camera (or the sun) sees nothing: no draw, no shader or picture switched for it. 720 draws in a look across the campus
  // had some 200 of them, the office's and the penthouse's furniture across town, once for the picture and once for its shadows (2026-12-25)
  const draw=renderer.renderBufferDirect;renderer.renderBufferDirect=function(cam,sc,geo,mat,o,gr){if(o.isBatchedMesh&&o._multiDrawCount===0&&o.n!==undefined&&o.on)return;return draw.call(this,cam,sc,geo,mat,o,gr);};
  const C=THREE.ShaderChunk;
  C.batching_pars_vertex=`#ifdef USE_BATCHING
    uniform highp sampler2D batchingTexture;
    vec4 batchTexel(const in int c){int s=textureSize(batchingTexture,0).x,j=gl_DrawID*4+c;return texelFetch(batchingTexture,ivec2(j%s,j/s),0);}
    vec3 batchTint(){return vec3(batchTexel(0).w,batchTexel(1).w,batchTexel(2).w);}
    vec2 batchRoll(){float p=batchTexel(3).w,a=floor(p);return vec2(a/1000.-7.,(p-a)*1.5-.7);}   // a car's wheels: rolled, steered
  #endif`;
  C.batching_vertex=`#ifdef USE_BATCHING
    mat4 batchingMatrix=mat4(vec4(batchTexel(0).xyz,0.),vec4(batchTexel(1).xyz,0.),vec4(batchTexel(2).xyz,0.),vec4(batchTexel(3).xyz,1.));
  #endif`;
  C.color_vertex=`#if defined(USE_BATCHING)&&(defined(USE_COLOR)||defined(USE_COLOR_ALPHA))
    #if defined(USE_COLOR_ALPHA)
      vColor=color*vec4(batchTint(),1.);
    #elif defined(BATCH_PLAIN)
      vColor=batchTint();
    #else
      vColor=color*batchTint();
    #endif
  #else
${C.color_vertex}
  #endif`;
  // gl_DrawID has to be asked for on the shader's first line, which three has no setting for
  const put=gl.shaderSource.bind(gl);gl.shaderSource=(sh,t)=>put(sh,/gl_DrawID/.test(t)&&/USE_BATCHING\b/.test(t)&&/#define USE_BATCHING/.test(t)?t.replace(/^(#version 300 es\s*\n)?/,'$1#extension GL_ANGLE_multi_draw : require\n'):t);
  return true;}

// ---- a shape lives in one place. A batch's points are written straight into the graphics chip's memory, piece by piece (no second copy of the whole batch in the page on the way), and a kit piece
// marked mgGo (its simple shop fronts, the far cars: nobody reads their points again) then lets the page's copy go. A batch that is made again copies such a shape from the old one, chip to
// chip; if the last batch that holds it goes while the piece still stands, its points are read back first. (2026-12-28: the page held some 350 MB of shapes the chip had as well)
let GL=null,lost=false;const TYPE=new Map([[Float32Array,5126],[Int16Array,5122],[Uint16Array,5123],[Int8Array,5120],[Uint8Array,5121],[Uint32Array,5125],[Int32Array,5124]]);const R_=36662,W_=36663;   // COPY_READ_BUFFER, COPY_WRITE_BUFFER: three keeps no note of those two
export const gone={bytes:0,shapes:0,back:0};
function letGo(g,e,mesh,id){const own={};for(const k of attrs(e)){const a=e.attributes[k],s=new THREE.BufferAttribute(new a.array.constructor(0),a.itemSize,a.normalized);s.count=a.count;own[k]=s;gone.bytes+=a.array.byteLength;}
  g.index=e.index;for(const k of attrs(g))g.deleteAttribute(k);for(const k in own)g.setAttribute(k,own[k]);if(!g.boundingSphere)g.boundingSphere=e.boundingSphere.clone();if(!g.boundingBox){const s=g.boundingSphere;g.boundingBox=new THREE.Box3().setFromCenterAndSize(s.center,new THREE.Vector3().setScalar(s.radius*2));}
  g.userData.at=new Map([[mesh,id]]);gone.shapes++;}
// the points of a shape that was let go, in the page again (it stays there from now on)
export function back(g){const at=g.userData.at;if(!at)return true;const it=at.entries().next().value;if(!it||!GL||lost)return false;const [m,id]=it,s=m.shapes[id];for(const k of attrs(g)){const b=m.geometry.attributes[k],a=g.attributes[k],z=b.elementSize*b.itemSize,arr=new a.array.constructor(s.nv*a.itemSize);
    GL.bindBuffer(R_,b.buffer);GL.getBufferSubData(R_,s.v*z,arr);const n=new THREE.BufferAttribute(arr,a.itemSize,a.normalized);g.setAttribute(k,n);gone.bytes-=arr.byteLength;}
  GL.bindBuffer(R_,null);for(const q of at.keys())q.held.delete(g);g.userData.at=null;g.userData.mgStay=true;gone.shapes--;gone.back++;return true;}

const _f=new THREE.Frustum(),_pm=new THREE.Matrix4(),_s=new THREE.Sphere();
const LOW_Y=-12;   // below the lowest ground (the river beds)
export class Many extends THREE.Mesh{
  constructor(maxN,maxV,maxI,mat){super(new THREE.BufferGeometry(),mat);this.isBatchedMesh=true;this.frustumCulled=false;this.maxN=maxN;this.maxV=maxV;this.maxI=maxI;this.n=this.v=this.i=0;
    const w=Math.max(4,Math.ceil(Math.sqrt(maxN*4)/4)*4);this.data=new Float32Array(w*w*4);this._matricesTexture=new THREE.DataTexture(this.data,w,w,THREE.RGBAFormat,THREE.FloatType);
    this._multiDrawStarts=new Int32Array(maxN);this._multiDrawCounts=new Int32Array(maxN);this._multiDrawCount=0;this.on=new Uint8Array(maxN);this.of=new Int32Array(maxN);this.ball=new Float32Array(maxN*4);this.shapes=[];this.held=new Set();this.pm=new Float64Array(16);this.asked=false;this.nr=-1;}
  addShape(g){if(!this.n&&!this.shapes.length){for(const k of attrs(g)){const a=g.attributes[k];if(GL){const B=a.array.BYTES_PER_ELEMENT,b=GL.createBuffer();GL.bindBuffer(W_,b);GL.bufferData(W_,this.maxV*a.itemSize*B,GL.STATIC_DRAW);const t=new THREE.GLBufferAttribute(b,TYPE.get(a.array.constructor),a.itemSize,B,this.maxV);t.normalized=a.normalized;this.geometry.setAttribute(k,t);continue;}this.geometry.setAttribute(k,new THREE.BufferAttribute(new a.array.constructor(this.maxV*a.itemSize),a.itemSize,a.normalized));}
      this.geometry.setIndex(new THREE.BufferAttribute(this.maxV>65535?new Uint32Array(this.maxI):new Uint16Array(this.maxI),1));this.bytes=this.geometry.index.array.BYTES_PER_ELEMENT;}
    const nv=verts(g),ni=idx(g);if(this.v+nv>this.maxV||this.i+ni>this.maxI)throw new Error('no room');
    if(this.lean)throw new Error('lean');const at=g.userData.at,from=at&&at.entries().next().value;if(at&&!from)throw new Error('shape lost');
    for(const k of attrs(g)){const t=this.geometry.attributes[k];if(t.isGLBufferAttribute){const z=t.elementSize*t.itemSize;GL.bindBuffer(W_,t.buffer);if(from){const [m,id]=from,s=m.shapes[id];GL.bindBuffer(R_,m.geometry.attributes[k].buffer);GL.copyBufferSubData(R_,W_,s.v*z,this.v*z,nv*z);}else GL.bufferSubData(W_,this.v*z,g.attributes[k].array);continue;}t.array.set(g.attributes[k].array,this.v*t.itemSize);t.needsUpdate=true;}if(GL){GL.bindBuffer(W_,null);GL.bindBuffer(R_,null);}
    const t=this.geometry.index,a=g.index.array;for(let i=0;i<ni;i++)t.array[this.i+i]=a[i]+this.v;t.needsUpdate=true;
    if(!g.boundingSphere)ballOf(g);this.shapes.push({v:this.v,i:this.i,nv,ni,ball:g.boundingSphere.clone()});this.v+=nv;this.i+=ni;return this.shapes.length-1;}
  // the graphics card has every shape now: our own copy of them goes (the kits still hold theirs; Batch.make builds it again if needed)
  slim(){this.geometry.boundingSphere=new THREE.Sphere(new THREE.Vector3(),1e6);const L=[...Object.values(this.geometry.attributes),this.geometry.index];for(const a of L)if(!a.isGLBufferAttribute)a.onUpload(function(){this.array=new this.array.constructor(0);});this.lean=true;}
  addCopy(shape){const q=this.n++;if(q>=this.maxN)throw new Error('no room');this.setShape(q,shape);for(let c=0;c<4;c++)this.data[q*16+c*5]=1;this.setTint(q,1,1,1);return q;}
  setShape(q,s){this.asked=false;this.of[q]=s;this._multiDrawStarts[q]=this.shapes[s].i*this.bytes;}
  show(q,v){this.on[q]=v;this.asked=false;}
  setAt(q,m){this.asked=false;const e=m.elements,d=this.data,o=q*16;for(let c=0;c<4;c++)for(let r=0;r<3;r++)d[o+c*4+r]=e[c*4+r];this._matricesTexture.needsUpdate=true;
    _s.copy(this.shapes[this.of[q]].ball).applyMatrix4(m);const b=this.ball;b[q*4]=_s.center.x;b[q*4+1]=_s.center.y;b[q*4+2]=_s.center.z;b[q*4+3]=_s.radius;}
  setRoll(q,roll,steer){this.data[q*16+15]=Math.round((roll+7)*1000)+(Math.max(-.6,Math.min(.6,steer))+.7)/1.5;this._matricesTexture.needsUpdate=true;}
  setTint(q,r,g,b){const d=this.data,o=q*16;d[o+3]=r;d[o+7]=g;d[o+11]=b;this._matricesTexture.needsUpdate=true;}
  // what this camera (or the sun's) can see
  // The same view and the same pieces as last time it was asked: the answer still stands (it was worked out twice for every picture, and again for every picture he stood still; 2026-12-27, the lag)
  cull(cam){_pm.multiplyMatrices(cam.projectionMatrix,cam.matrixWorldInverse);{const e=_pm.elements,w=this.pm;const lx=LIMIT.on?LIMIT.x:1e9,lz=LIMIT.on?LIMIT.z:1e9;let same=this.asked&&this.nr===Many.rooms.length&&this.lx===lx&&this.lz===lz;this.lx=lx;this.lz=lz;for(let i=0;i<16;i++)if(w[i]!==e[i]){w[i]=e[i];same=false;}if(same)return;this.asked=true;this.nr=Many.rooms.length;}
    _f.setFromProjectionMatrix(_pm);const b=this.ball,P=_f.planes,E=cam.matrixWorld.elements,cx=E[12],cy=E[13],cz=E[14],K=cam.isPerspectiveCamera&&Many.speck?(Many.speck/cam.projectionMatrix.elements[5])**2:0,R=Many.rooms;let last=0;
    // the six sides of the view as plain numbers, left and right first (most of what is out is out to the side): 30,000 copies are asked on every picture he turns in (2026-12-27, the lag)
    for(let i=0;i<6;i++){const p=P[i],n=p.normal;_pl[i*4]=n.x;_pl[i*4+1]=n.y;_pl[i*4+2]=n.z;_pl[i*4+3]=p.constant;}
    const a0=_pl[0],a1=_pl[1],a2=_pl[2],a3=_pl[3],b0=_pl[4],b1=_pl[5],b2=_pl[6],b3=_pl[7],c0=_pl[8],c1=_pl[9],c2=_pl[10],c3=_pl[11],d0=_pl[12],d1=_pl[13],d2=_pl[14],d3=_pl[15],e0=_pl[16],e1=_pl[17],e2=_pl[18],e3=_pl[19],f0=_pl[20],f1=_pl[21],f2=_pl[22],f3=_pl[23];
    const N=this.n,on=this.on,of=this.of,sh=this.shapes,out=this._multiDrawCounts,nR=K?R.length:0,FAR=LIMIT.on&&!this.stays;
    for(let q=0,o=0;q<N;q++,o+=4){if(!on[q]){out[q]=0;continue;}const x=b[o],y=b[o+1],z=b[o+2],rr=b[o+3],r=-rr;
      if(a0*x+a1*y+a2*z+a3<r||b0*x+b1*y+b2*z+b3<r||c0*x+c1*y+c2*z+c3<r||d0*x+d1*y+d2*z+d3<r||e0*x+e1*y+e2*z+e3<r||f0*x+f1*y+f2*z+f3<r){out[q]=0;continue;}
      if(FAR){const h=x-LIMIT.x,k=z-LIMIT.z,m=REACH+rr;if(h*h+k*k>m*m){out[q]=0;continue;}}   // past his 100 m (reach.js)
      const X=x-cx,Y=y-cy,Z=z-cz,D=X*X+Y*Y+Z*Z;if(rr*rr<D*K){out[q]=0;continue;}
      let c=sh[of[q]].ni;if(nR&&rr<3)for(let i=0;i<nR;i++){const I=R[i];if((D>14400||cy<I.y0-9)&&y>I.y0&&y<I.y1&&x>I.x0&&x<I.x1&&z>I.z0&&z<I.z1){c=0;break;}}
      out[q]=c;if(c)last=q+1;}
    this._multiDrawCount=last;}
  onBeforeRender(r,s,cam){this.cull(cam);}
  onBeforeShadow(r,o,cam,shadowCam){this.cull(shadowCam);if(Many.sweep)this.unseen(cam,shadowCam);}
  // of what the sun can reach: the copies whose shadow can't be in the picture are left out. A copy's shadow lies somewhere along its ball
  // pushed down the light to below the lowest ground; if all of that is past one edge of the view, or too small to make a dot, it's skipped
  // (owner, 2026-12-19: "look for more ways to cut the lag": shadows were 3.7 of a downtown picture's 5.1 million triangles)
  unseen(cam,sun){this.asked=false;_f.setFromProjectionMatrix(_pm.multiplyMatrices(cam.projectionMatrix,cam.matrixWorldInverse));const b=this.ball,P=_f.planes,e=sun.matrixWorld.elements,lx=-e[8],ly=-e[9],lz=-e[10],R=Many.rooms,C=cam.matrixWorld.elements,cx=C[12],cy=C[13],cz=C[14];let last=0;
    for(let q=0;q<this._multiDrawCount;q++){if(!this._multiDrawCounts[q])continue;const x=b[q*4],y=b[q*4+1],z=b[q*4+2],r=b[q*4+3],T=ly<-.02?Math.min(260,Math.max(0,(y+r-LOW_Y)/-ly)):260;let out=false;
      for(let i=0;i<6&&!out;i++){const p=P[i],n=p.normal,d=n.x*x+n.y*y+n.z*z+p.constant,m=(n.x*lx+n.y*ly+n.z*lz)*T;if(d+Math.max(0,m)<-r)out=!(Many.skip&1);}
      if(!out&&!(Many.skip&2)&&r<3)for(const I of R)if(cy<I.y0&&y>I.y0&&y<I.y1&&x>I.x0&&x<I.x1&&z>I.z0&&z<I.z1){out=true;break;}
      if(!out&&!(Many.skip&4)&&r<.5){const t=Math.max(0,Math.min(T,(cx-x)*lx+(cy-y)*ly+(cz-z)*lz)),D=Math.hypot(x+lx*t-cx,y+ly*t-cy,z+lz*t-cz);if(r<D*.0016)out=true;}
      if(out)this._multiDrawCounts[q]=0;else last=q+1;}this._multiDrawCount=last;}
  raycast(){}
  // the shapes only this batch has, while their pieces still stand: read back before it goes
  dispose(){for(const g of [...this.held]){const at=g.userData.at;if(!at)continue;if(at.size===1&&!g.userData.dead&&!lost)back(g);else at.delete(this);}this.held.clear();const A=this.geometry.attributes;
    for(const k in A)if(A[k].isGLBufferAttribute)GL.deleteBuffer(A[k].buffer);this.geometry.dispose();this._matricesTexture.dispose();}}
// speck: a copy smaller than about a dot and a half on a 1000-line screen isn't drawn. rooms: furnished floors high in a building; from 120 m off, behind
// their glass, nobody can make out a chair (on campus the office's desks, books and lamps downtown were a third of the picture, 2026-12-25)
Many.speck=.0015;Many.rooms=[];Many.sweep=true;Many.skip=0;Many.inside=null;   // inside: a furnished floor high in a building; seen from below it, its furniture casts no shadow anyone sees
// the same material, live (what the game changes on the real one shows here), with room for a colour per copy
function tinted(m){const t=Object.create(m);if(!m.vertexColors)t.defines={...m.defines,BATCH_PLAIN:''};t.vertexColors=true;t.uuid=THREE.MathUtils.generateUUID();return t;}

const need=(s)=>!s.isInstancedMesh?1:Math.max(s.count,s.instanceMatrix.count<=40?s.instanceMatrix.count:s.count+2);   // traffic keeps room for hundreds of each car; a batch only for those out now
// Plain furniture and people are painted with hundreds of one-off materials that differ only by colour: those are one material here, with the
// colour carried by each copy. null = a material with pictures or effects of its own, which only goes with itself.
const PLAIN=THREE.Material.prototype,SIG=['roughness','metalness','side','flatShading','vertexColors','envMapIntensity','emissiveIntensity','fog','toneMapped','depthTest','depthWrite','alphaTest','wireframe','polygonOffset','visible','blending','dithering'];
export function look(m){if(m.type!=='MeshStandardMaterial'||m.transparent||m.opacity!==1||m.userData.live)return null;for(const k in m)if(m[k]&&m[k].isTexture)return null;
  if(m.onBeforeCompile!==PLAIN.onBeforeCompile&&!m.userData.cutaway)return null;if(m.defines&&Object.keys(m.defines).some(k=>k!=='STANDARD'))return null;
  return 'plain:'+SIG.map(k=>+m[k]).join()+m.emissive.getHexString()+(m.userData.cutaway||'');}
// one mesh painted with several materials (geometry groups) → one part per material, cut once per shape and shared by every copy of it
const CUTS=new WeakMap();
function cuts(g){let c=CUTS.get(g);if(c)return c;c=g.groups.map(gr=>{const ids=[],map=new Map(),out=[];const end=Math.min(gr.start+gr.count,g.index?g.index.count:g.attributes.position.count);
    for(let i=gr.start;i<end;i++){const v=g.index?g.index.getX(i):i;let q=map.get(v);if(q===undefined){q=ids.length;map.set(v,q);ids.push(v);}out.push(q);}
    const o=new THREE.BufferGeometry();for(const k of attrs(g)){const a=g.attributes[k],n=a.itemSize,T=(a.array||a.data.array).constructor,src=a.isInterleavedBufferAttribute?a.data.array:a.array,st=a.isInterleavedBufferAttribute?a.data.stride:n,of=a.offset||0,d=new T(ids.length*n);
      ids.forEach((v,i)=>{for(let c=0;c<n;c++)d[i*n+c]=src[v*st+of+c];});o.setAttribute(k,new THREE.BufferAttribute(d,n,a.normalized));}
    o.setIndex(out);return {g:o,mi:gr.materialIndex||0};});CUTS.set(g,c);return c;}

const white=(m)=>{const w=m.clone();w.onBeforeCompile=m.onBeforeCompile;w.customProgramCacheKey=m.customProgramCacheKey;w.color.setRGB(1,1,1);const t=tinted(w);t.name='plain';return t;};
// a stand-in with what the renderer keys a batch's shader on (its material as the batch paints it, drawn as a batch), so the shader
// can be built in the background before the batch is first drawn (Merge.warm)
export function batchTwin(s){const p=s.isInstancedMesh?null:look(s.material);const m=p?white(s.material):s.instanceColor?tinted(s.material):s.material;
  const t=new THREE.Mesh(s.geometry,m);t.isBatchedMesh=true;t.castShadow=s.castShadow;t.receiveShadow=s.receiveShadow;return t;}
const FULL=/-near-|-near$/;   // what is in full only while he is near goes into batches of its own, so they end when he leaves (owner, 2026-12-27: "Nothing should be in memeory unless im there")
const EVEN=new Map();   // shapes ready for the next make()
class Batch{
  constructor(scene,key,like){this.scene=scene;this.key=key;this.src=new Set();this.mesh=null;this.look=!!like.userData.mgP;this.mat=this.look?white(like.material):like.instanceColor?tinted(like.material):like.material;this.cast=like.castShadow;this.recv=like.receiveShadow;}
  // room for everything in it now plus a quarter, so a building coming into range usually fits without starting over
  drop(){this.off=0;this.end();this.gone=true;for(const s of this.src)this.hold(s);}
  hold(s){s.userData.mg={b:this,slots:[],on:0,mv:-1,cv:-1,rv:-1};s.layers.mask=0;}
  make(){this.gone=false;this.makes=(this.makes||0)+1;const old=this.mesh;this.mesh=null;const geos=new Set();let n=0,v=0,i=0;for(const s of this.src){n+=need(s);if(!geos.has(s.geometry)){geos.add(s.geometry);v+=verts(s.geometry);i+=idx(s.geometry);}}
    this.geo=new Map();this.used=new Map();this.dead=0;this.free=[];const b=this.mesh=new Many(Math.ceil(n*1.4)+8,v,i,this.mat);b.name='merged-'+(this.mat.name||this.mat.type);b.castShadow=this.cast;b.receiveShadow=this.recv;
    b.matrixAutoUpdate=false;b.userData.areaShared=true;b.visible=false;this.scene.add(b);
    try{for(const s of this.src)this.put(s);}finally{if(old){old.removeFromParent();old.dispose();}}this.sent=b.v*28+b.i*b.bytes;b.slim();}
  // the slow part of make(), its shapes put in one form and measured, done beforehand a few milliseconds a picture: what it draws now stays up until then (2026-12-27, the hitches)
  *prepare(){const geos=new Set();for(const s of this.src)geos.add(s.geometry);let n=0;for(const g of geos){if(EVEN.has(g)||g.userData.at)continue;const e=even(g);if(!e.boundingSphere)ballOf(e);EVEN.set(g,e);n+=verts(g);if(n>1500){n=0;yield;}}}
  end(){this.geo=new Map();if(this.mesh){this.mesh.removeFromParent();this.mesh.dispose();this.mesh=null;}}
  fits(s){const g=s.geometry,b=this.mesh,nw=!this.geo.has(g);return b.n-this.free.length+need(s)<=b.maxN&&!nw;}
  put(s){const g=s.geometry,b=this.mesh;let id=this.geo.get(g);if(id===undefined){const e=g.userData.at?g:EVEN.get(g)||even(g);id=b.addShape(e);EVEN.delete(g);this.geo.set(g,id);if(GL&&!g.userData.at&&s.userData.mgGo&&!g.userData.mgStay)letGo(g,e,b,id);if(g.userData.at){g.userData.at.set(b,id);b.held.add(g);}}
    this.used.set(id,(this.used.get(id)||0)+1);const u=s.userData.mg={b:this,id,g,slots:[],on:0,mv:-1,cv:-1,rv:-1};this.room(u,need(s));s.layers.mask=0;g.dispose();}   // its own copy on the graphics card isn't needed any more (the arrays stay)
  // places for n copies of this piece; false = the batch is full
  room(u,n){const b=this.mesh;while(u.slots.length<n){let q=this.free.pop();if(q===undefined){if(b.n>=b.maxN)return false;q=b.addCopy(u.id);}else{b.setShape(q,u.id);b.setTint(q,1,1,1);}b.show(q,0);u.slots.push(q);}return true;}
  take(s){const u=s.userData.mg;this.src.delete(s);if(u&&u.b===this){if(this.mesh)for(const q of u.slots){this.mesh.show(q,0);this.free.push(q);}if(this.mesh&&u.g&&this.geo.get(u.g)===u.id){const n=this.used.get(u.id)-1;this.used.set(u.id,n);if(n<=0){this.geo.delete(u.g);this.dead+=this.mesh.shapes[u.id].nv;}}   // nobody wears this shape any more: it isn't held on to, and a batch that is half such shapes is made again without them (Merge.tick)
    s.userData.mg=null;s.layers.mask=1;}}
  sync(cam,again){let b=this.mesh;if(!b&&!this.gone)return;let any=false;
    if(this.gone){let some=false;for(const s of this.src)if((!s.isInstancedMesh||s.count>0)&&shown(s)){some=true;break;}if(!some)return;this.make();b=this.mesh;}   // back in an area it was dropped from
    // once over its pieces, the cheap questions first (it went over all 4,300 of them twice a picture; 2026-12-27, the lag)
    for(const s of this.src){const u=s.userData.mg;if(!u)continue;const one=!s.isInstancedMesh,q=one?1:s.count;if(q===0&&u.on===0)continue;const n=q>0&&s.visible&&shown(s)?q:0;
      if(n>u.slots.length&&!this.room(u,n)){if(again)throw new Error('full');this.make();return this.sync(cam,true);}
      if(n!==u.on){for(let k=Math.min(n,u.on);k<Math.max(n,u.on);k++)b.show(u.slots[k],k<n?1:0);if(n>u.on){u.mv=u.cv=u.rv=-1;u.r=undefined;}u.on=n;}
      if(!n)continue;any=true;
      if(one){const e=s.matrixWorld.elements,w=u.w||(u.w=new Float32Array(16));let same=u.mv===1;if(same)for(let i=0;i<15;i++)if(Math.abs(w[i]-e[i])>1e-5){same=false;break;}   // a piece of furniture: redone only when it moves
        if(!same){w.set(e);u.mv=1;b.setAt(u.slots[0],s.matrixWorld);}
        if(this.look){const c=s.material.color;if(u.r!==c.r||u.g!==c.g||u.bl!==c.b){b.setTint(u.slots[0],u.r=c.r,u.g=c.g,u.bl=c.b);}}continue;}
      if(u.mv!==s.instanceMatrix.version){u.mv=s.instanceMatrix.version;for(let k=0;k<n;k++){s.getMatrixAt(k,M);b.setAt(u.slots[k],s.userData.mgW?M.premultiply(s.matrixWorld):M);}}
      const c=s.instanceColor;if(c&&u.cv!==c.version){u.cv=c.version;for(let k=0;k<n;k++){const a=c.array,o=k*3;b.setTint(u.slots[k],a[o],a[o+1],a[o+2]);}}
      const ro=s.userData.roll;if(ro&&u.rv!==ro.version){u.rv=ro.version;for(let k=0;k<n;k++)b.setRoll(u.slots[k],ro.getX(k),ro.getY(k));}}
    // nothing of it shown: not drawn, and after KEEP seconds of that its memory goes back. It used to go back at once: the batch of all far cars (176,000 points) was thrown away
    // whenever no far car happened to be in view and built and sent again a picture later, a freeze every time he looked away from the traffic and back (2026-12-27, the lag)
    if(!any){b.visible=false;if(!this.off)this.off=now;else if(now-this.off>KEEP&&!this.mesh.held.size)this.drop();return;}this.off=0;
    // behind the camera (and nothing of it casts a shadow): not drawn, and its pictures aren't loaded until he turns round
    b.visible=!this.warming&&(b.castShadow||!cam||(b.cull(cam),b._multiDrawCount>0));}   // warming: its shader is still being built (Merge.warm)
}

// can these pieces be on screen right away? Not while the batch that draws them is still building its shader: a kit that swaps a far model
// for its near one keeps the far one up until then (2026-12-22: Latveria's cathedral vanished for a moment when he came near it)
export const batchReady=ms=>ms.every(m=>m.userData.mg?!m.userData.mg.b.warming:m.layers.mask!==0);
// everything under g, top down, as it is when each is reached
function* walk(g){const L=[g];while(L.length){const o=L.pop();yield o;if(o.userData.parked)continue;for(let i=o.children.length-1;i>=0;i--)L.push(o.children[i]);}}
export class Merge{
  constructor(scene,{on=true}={}){this.scene=scene;this.on=on;this.groups=[];this.loose=[];this.by=new Map();this.wait=new Set();this.t=0;this.failed=new Set();this.todo=new Set();this.row=new Map();this.uid=0;this.fresh=[];this.look1=0;}
  // a piece added to a watched group doesn't draw itself in the meantime: before the next scan (up to a quarter second) it would, and
  // the phone would build a shader for it alone, then another for its batch, each a freeze (owner, 2026-12-19: "still laggy")
  watch(...gs){for(const g of gs)if(g&&!this.groups.includes(g)){this.groups.push(g);const add=g.add.bind(g),me=this;
    g.add=function(...os){if(me.on)for(const o of os)if(o)o.traverse(m=>{if(me.ok(m)&&!m.userData.mg){m.layers.mask=0;me.fresh.push(m);}});return add(...os);};}}
  // what has just been put up goes into its batch on the next picture; it waited for the next look round (up to a second at speed; owner, 2026-12-27: "In the circle no matter how fats i needs to eb at full")
  newcomers(){const L=this.fresh,grow=new Set();this.fresh=[];for(const s of L)if(!s.userData.mg&&s.parent&&this.ok(s))this.place(s,grow);for(const b of grow)this.todo.add(b);}
  // places whose furniture is ordinary meshes (the office, Wayne Manor…): pieces of one material are drawn together when there are 2 or more
  watchLoose(...gs){for(const g of gs)if(g&&!this.loose.includes(g))this.loose.push(g);}
  okLoose(m){const t=m.material,g=m.geometry;if(!m.isMesh||m.isInstancedMesh||m.isSkinnedMesh||m.isBatchedMesh||Array.isArray(t)||t.transparent||!t.visible||this.failed.has(m))return false;
    if(!g||!g.attributes.position||m.renderOrder!==0||m.customDepthMaterial||m.userData.noMerge||g.drawRange.start!==0||g.drawRange.count!==Infinity||Object.keys(g.morphAttributes).length||m.onBeforeRender!==THREE.Object3D.prototype.onBeforeRender)return false;
    if(!m.userData.mg&&t.side===THREE.FrontSide&&m.matrixWorld.determinant()<0)return false;   // a mirrored piece: drawn with others, its faces would point inward
    return !!(m.layers.mask===1||m.userData.mg);}
  // pieces painted with several materials, not cut yet (or painted again since)
  split(g){const L=[];const go=o=>{if(o.userData.parked)return;see(o);for(const c of o.children)go(c);},see=m=>{if(m.isMesh&&Array.isArray(m.material)&&!m.isInstancedMesh&&!m.isSkinnedMesh&&m.geometry.groups.length&&!m.userData.noMerge&&!m.customDepthMaterial&&m.renderOrder===0&&m.userData.mgCut!==m.material)L.push(m);};go(g);return L;}
  parts(m){if(m.userData.mgKids)for(const k of m.userData.mgKids)k.removeFromParent();
    m.userData.mgKids=cuts(m.geometry).filter(c=>m.material[c.mi]).map(c=>{const k=new THREE.Mesh(c.g,m.material[c.mi]);k.name=m.name;k.castShadow=m.castShadow;k.receiveShadow=m.receiveShadow;k.raycast=()=>{};k.userData.mgPart=true;m.add(k);k.updateMatrixWorld(true);return k;});
    m.userData.mgCut=m.material;m.layers.mask=0;}
  key(s){const p=s.isInstancedMesh?null:look(s.material);s.userData.mgP=!!p;return [p||s.material.uuid,!!s.instanceColor,s.castShadow,s.receiveShadow,s.userData.areaFixed||'',FULL.test(s.name)?'full':'',s.geometry.userData.mgL||(s.geometry.userData.mgL=layout(s.geometry))].join('|');}
  ok(m){return m.isInstancedMesh&&m.geometry.index&&!m.userData.noMerge&&!Array.isArray(m.material)&&!m.customDepthMaterial&&!m.morphTexture&&m.renderOrder===0&&!this.failed.has(m);}
  // look for pieces that have come or gone (4 times a second), then keep every batch in step with its pieces (each frame)
  tick(dt=.016,cam=null){ask++;now+=dt;if(cam)cam.updateMatrixWorld();if(!this.on)return;this.t-=dt;if(this.look0){const t0=performance.now();let q;do q=this.look0.next();while(!q.done&&performance.now()-t0<Math.max(2,dt*120));if(q.done){this.look0=null;this.t=this.new0?.25:.7;}}else if(this.t<=0)this.look0=this.scanG();if(!this.todo.size)for(const b of this.by.values())if(b.mesh&&b.dead>3000&&b.dead*2>b.mesh.v){this.todo.add(b);break;}if(this.fresh.length)this.newcomers();if(this.todo.size)this.build(false,Math.max(3,dt*180));
    for(const b of this.by.values())this.safe(b,()=>b.sync(cam));}
  // a batch is sent to the graphics card whole, up to tens of MB; when a block came into range they all went in one picture, a freeze (2026-12-27: 34 MB in one). Now some 4 MB a picture;
  // until its turn a batch draws what it had. all = behind a loading screen
  build(all=false,ms=3){let mb=0;const t0=performance.now();for(const b of this.todo){if(!all&&b.src.size&&!b.gone){const p=b.pg||(b.pg=b.prepare());let q;try{do q=p.next();while(!q.done&&performance.now()-t0<ms);}catch(e){q={done:true};}if(!q.done)return;}
      b.pg=null;this.todo.delete(b);if(!b.src.size||b.gone)continue;this.safe(b,()=>b.make());if(b.mesh)mb+=b.sent;if(!all&&(mb>4e6||performance.now()-t0>ms+1))break;}if(!this.todo.size)EVEN.clear();}
  // (a slow device, few pictures a second, does more in each: it is through as soon as ever)
  // the search goes a couple of milliseconds a picture until it is through (every piece of furniture and street kit was looked at in one picture, twice a second; 2026-12-27); scan() = all at once
  scan(){this.look0=null;for(const _ of this.scanG());}
  // one piece into the batch that draws it
  place(s,grow){const key=this.key(s);s.userData.mgAt=this.look1;
      // a batch already on the graphics card stays as it is: a shape it hasn't got goes into a small batch beside it (up to PARTS). Adding one planter used to copy and send all the
      // planters again, 129 times in a two-block walk (2026-12-27, the lag)
      const C=this.row.get(key)||[];let b=C.find(q=>q.gone||!q.mesh||grow.has(q)||this.todo.has(q)||q.fits(s));
      if(!b&&C.length>=PARTS)b=C.reduce((a,q)=>q.mesh.v<a.mesh.v?q:a);
      if(!b&&C.length){b=new Batch(this.scene,key,s);b.mat=C[0].mat;b.warming=C[0].warming;if(b.warming)(C[0].kin||(C[0].kin=[])).push(b);C.push(b);this.by.set(key+'~'+(++this.uid),b);}
      if(!b){this.by.set(key,b=new Batch(this.scene,key,s));this.row.set(key,[b]);
        // a material never drawn as a batch before: its shader is built in the background and the batch stays hidden until it's ready
        // (a few frames) instead of the picture freezing while the phone builds it at first sight (owner, 2026-12-19: "still laggy")
        if(this.warm){const w=this.warm([batchTwin(s)]);if(w){b.warming=true;const done=()=>{b.warming=false;for(const k of b.kin||[])k.warming=false;};Promise.resolve(w).then(done,done);}}}
      s.updateWorldMatrix(true,false);if(s.isInstancedMesh)s.userData.mgW=!s.matrixWorld.equals(I);
      b.src.add(s);if(b.gone)b.hold(s);else if(b.mesh&&!grow.has(b)&&b.fits(s))this.safe(b,()=>b.put(s));else grow.add(b);}
  *scanG(){this.look1++;const seen=new Set();let n=0;for(const g of this.groups)for(const m of walk(g)){if(++n%300===0)yield;if(this.ok(m))seen.add(m);}yield;
    const lots=new Map();for(const g of this.loose){for(const m of this.split(g)){this.parts(m);yield;}yield;}
    for(const g of this.loose)for(const m of walk(g)){if(++n%150===0)yield;if(!this.okLoose(m))continue;const k=this.key(m);if(m.userData.mg&&m.userData.mg.b.key!==k){m.userData.mg.b.take(m);if((m.userData.mgN=(m.userData.mgN||0)+1)>3){m.userData.noMerge=true;continue;}}let l=lots.get(k);if(!l)lots.set(k,l=[]);l.push(m);}   // one whose material was swapped starts again
    for(const l of lots.values())if(l.length>1)for(const m of l)seen.add(m);
    yield;for(const b of [...this.by.values()])for(const s of b.src){if(++n%400===0)yield;if(!seen.has(s)&&s.userData.mgAt!==this.look1)b.take(s);}   // (one put up since this look round began stays)
    const grow=new Set();this.new0=false;
    for(const s of seen){if(++n%400===0)yield;if(s.userData.mg||!s.parent)continue;if(n%16===0)yield;this.new0=true;this.place(s,grow);}
    for(const b of grow)this.todo.add(b);
    for(const [k,b] of this.by)if(!b.src.size){b.end();this.by.delete(k);const C=(this.row.get(b.key)||[]).filter(q=>q!==b);if(C.length)this.row.set(b.key,C);else this.row.delete(b.key);}}
  // a batch that can't be made leaves its pieces drawing themselves, and says so
  safe(b,f){try{f();}catch(e){console.warn('merge',b.mat.name,e&&e.message);for(const s of [...b.src]){back(s.geometry);this.failed.add(s);b.src.delete(s);s.userData.mg=null;s.layers.mask=1;}b.end();}}
  bytes(){const L=[];for(const b of this.by.values())if(b.mesh){const m=b.mesh;let n=m.data.byteLength+(m.geometry.index?m.geometry.index.array.byteLength:0);for(const k in m.geometry.attributes)n+=(m.geometry.attributes[k].array||{byteLength:0}).byteLength;L.push([b.mat.name,+(n/1e6).toFixed(1),b.src.size,b.makes]);}return L.sort((x,y)=>y[1]-x[1]);}
  // the phone took the graphics away (another app) and gave them back: everything is built again from the kits
  // (the pieces whose points were let go have to be read in again from their files: again() does that)
  restored(again){lost=true;for(const b of this.by.values()){for(const s of [...b.src])if(s.geometry.userData.at){b.take(s);s.geometry.userData.dead=true;}if(b.mesh)b.drop();}lost=false;if(again)again();}
  stats(){let pieces=0,drawn=0;for(const b of this.by.values()){pieces+=b.src.size;if(b.mesh&&b.mesh.visible)drawn++;}return {on:this.on,batches:this.by.size,drawn,pieces,failed:this.failed.size};}
}
const I=new THREE.Matrix4();

// the small loose things of a furnished floor high in a building (a cup, a lamp, a screen: what no batch draws) aren't drawn from 130 m off, or from the street below
export class FarRooms{constructor(roots){this.roots=roots;this.out=null;this.t=0;}
  tick(dt,cam,box){this.t-=dt;if(this.t>0)return;this.t=.4;const e=cam.matrixWorld.elements,d=e[13]<box.y0-9?999:Math.hypot(e[12]-(box.x0+box.x1)/2,e[13]-box.y0,e[14]-(box.z0+box.z1)/2);
    if(this.out&&d<115){for(const m of this.out)if(!m.userData.mg)m.layers.mask=1;this.out=null;}
    else if(!this.out&&d>130){this.out=[];for(const r of this.roots)r.traverse(m=>{if(!(m.isMesh||m.isSprite)||m.layers.mask!==1||m.userData.mg||m.isBatchedMesh||m.isInstancedMesh)return;
      let r=1;if(m.isMesh){if(!m.geometry.boundingSphere)m.geometry.computeBoundingSphere();r=m.geometry.boundingSphere.radius*m.matrixWorld.getMaxScaleOnAxis();}if(r<2.2){m.layers.mask=0;this.out.push(m);}});}}}
