// Everyone on the street as a real person at any distance (owner, 2026-12-25: "make them not block figures anymore"). Twelve real bodies
// made light (pack-crowd.mjs, about 5,000 triangles, one picture each). Their walk and their stand are baked ONCE into a small texture of
// positions, so the whole crowd is one draw a body with no skeletons to move: cheaper than the few skinned ones, and nobody is a block.
import * as THREE from 'three';
import {RiggedBody,loadGLB} from './rigged.js';
export const F={deandre:0,wm_bruce:0,wm_dick:0,wm_alfred:0,dina:1,elisa:1,resident1:1,resident2:1,resident4:1,wm_helena:1,wm_kate:1};
const SUIT=new Set(['wm_bruce','wm_dick','wm_alfred','wm_helena','wm_kate']);
export const FAR_IDS=Object.keys(F);
const W=16,IDLE=8,ROWS=W+IDLE;   // pictures of the walk, and of standing and breathing
const h=(i,k)=>{let x=Math.imul(i+1,2654435761)^Math.imul(k+7,1597334677);x=Math.imul(x^x>>>15,2246822519);return (x^x>>>16)>>>0;};
const LOW=['#1d2027','#2b3445','#4a3a2a','#3a3a3a','#20304a','#6a6a60','#8d7f66'];
// whose body a person of the crowd has: their own sex, suits for those who work in an office. Always the same one
export function farBody(p,id){const f=id.gender==='female'?1:0,office=/office/.test(id.job),L=FAR_IDS.filter(k=>F[k]===f&&SUIT.has(k)===(office||(!f&&h(p.i,9)%3===0)));return L[h(p.i,1)%L.length];}
class Baked extends RiggedBody{async _load(){return this._make(this.src);}}
const WALK=[{n:W,pose:{moving:true,speed:1.6}},{n:IDLE,pose:{moving:false},max:4}];
export async function bake(id,anims,clips=WALK){const ROWS=clips.reduce((a,c)=>a+c.n,0);const g=await loadGLB(`../../assets/models/crowd/${id}.glb`),b=new Baked(id,anims,{casual:!SUIT.has(id)});b.src=g;await b.init();
  let m=null;b.group.traverse(o=>{if(o.isSkinnedMesh)m=o;});const n=m.geometry.attributes.position.count,TW=1024,TH=Math.ceil(n/TW),P=new Uint16Array(TW*TH*ROWS*4),H=THREE.DataUtils.toHalfFloat,v=new THREE.Vector3();
  const take=r=>{b.group.updateMatrixWorld(true);m.skeleton.update();for(let i=0;i<n;i++){v.fromBufferAttribute(m.geometry.attributes.position,i);m.applyBoneTransform(i,v);v.applyMatrix4(m.matrixWorld);const o=(r*TH*TW+i)*4;P[o]=H(v.x);P[o+1]=H(v.y);P[o+2]=H(v.z);}};
  const idx=m.geometry.index;
  let row=0;for(const c of clips){for(let i=0;i<(c.pre||30);i++)b.setPose(c.pose,.05);const a=b.active.cur,D=Math.min(c.max||1e9,a.getClip().duration)/(c.scale||1);if(c.pose.moving)a.time=0;c.dur=D;c.row=row;
    for(let r=0;r<c.n;r++){b.setPose(c.pose,r||!c.pose.moving?D/c.n:0);take(row++);await new Promise(q=>setTimeout(q));}}
  const t=new THREE.DataTexture(P,TW,TH*ROWS,THREE.RGBAFormat,THREE.HalfFloatType);t.minFilter=t.magFilter=THREE.NearestFilter;t.needsUpdate=true;
  // the shape as it stands, for anything that reads the mesh itself, and normals from the bind pose turned with the body by the shader's own slopes
  const geo=new THREE.BufferGeometry(),pos=new Float32Array(n*3),nrm=new Float32Array(n*3);m.skeleton.update();const B=new THREE.Matrix4(),N=new THREE.Vector3(),q=new THREE.Vector3();
  for(let i=0;i<n;i++){v.fromBufferAttribute(m.geometry.attributes.position,i);N.fromBufferAttribute(m.geometry.attributes.normal,i).multiplyScalar(.01).add(v);m.applyBoneTransform(i,q.copy(v));m.applyBoneTransform(i,N);q.applyMatrix4(m.matrixWorld);N.applyMatrix4(m.matrixWorld).sub(q).normalize();pos.set([q.x,q.y,q.z],i*3);nrm.set([N.x,N.y,N.z],i*3);}
  const ids=new Float32Array(n);for(let i=0;i<n;i++)ids[i]=i;geo.setAttribute('position',new THREE.BufferAttribute(pos,3));geo.setAttribute('normal',new THREE.BufferAttribute(nrm,3));geo.setAttribute('uv',m.geometry.attributes.uv);geo.setAttribute('aV',new THREE.BufferAttribute(ids,1));geo.setAttribute('aTint',m.geometry.attributes._tint||new THREE.BufferAttribute(new Float32Array(n),1));geo.setIndex(idx.clone());
  const map=m.material.map;b.dispose();return{geo,tex:t,map,TH,clips:clips.map(c=>({row:c.row,n:c.n,dur:c.dur}))};}
const HEAD=`attribute float aV;attribute float aTint;attribute vec4 aGo;attribute vec3 aTop;attribute vec3 aLow;uniform sampler2D uPos;uniform float uTH;varying vec3 vTint;varying float vHas;
vec3 cp(float r){float y=floor(aV/1024.);return texelFetch(uPos,ivec2(int(aV-y*1024.),int(r*uTH+y)),0).xyz;}
vec3 cAt(){float w=aGo.x*${W}.,i=floor(w);vec3 a=mix(cp(mod(i,${W}.)),cp(mod(i+1.,${W}.)),w-i);float d=aGo.y*${IDLE}.,j=floor(d);vec3 b=mix(cp(${W}.+mod(j,${IDLE}.)),cp(${W}.+mod(j+1.,${IDLE}.)),d-j);return mix(b,a,aGo.z);}
`;
function patch(m,k){m.onBeforeCompile=s=>{s.uniforms.uPos={value:k.tex};s.uniforms.uTH={value:k.TH};
    s.vertexShader=HEAD+s.vertexShader.replace('#include <begin_vertex>','vec3 transformed=cAt();vTint=aTint>1.5?aLow:aTint>.5?aTop:vec3(1.);vHas=aTint>.5?1.:0.;');
    s.fragmentShader='varying vec3 vTint;varying float vHas;\n'+s.fragmentShader.replace('#include <map_fragment>','#include <map_fragment>\nif(vHas>.5){float g=dot(diffuseColor.rgb,vec3(.3,.59,.11));diffuseColor.rgb=vTint*(.55+.9*g);}');};
  m.customProgramCacheKey=()=>'crowdfar'+(m.isMeshDepthMaterial?1:0);return m;}
export class CrowdFar{
  constructor(scene,crowd,identity,shadows){this.kinds={};this.scene=scene;this.shadows=shadows;this.of=new Map();const L={};for(const p of crowd.list){const k=farBody(p,identity(p));p.far=k;(L[k]||(L[k]=[])).push(p);}this.lists=L;this.t=0;this.copBody=['deandre','wm_dick','wm_bruce',...Object.keys(L)].find(k=>L[k]);}   // copBody: officers called in later (patrol.js) are drawn as this one, in navy
  async load(anims){for(const [id,list] of Object.entries(this.lists)){try{const k=await bake(id,anims);const n=list.length+(id===this.copBody?14:0),mat=patch(new THREE.MeshStandardMaterial({map:k.map,roughness:.8,alphaTest:.42}),k);mat.name='crowd-'+id;
        const im=new THREE.InstancedMesh(k.geo,mat,n);im.name='crowd-far-'+id;im.frustumCulled=false;im.count=0;im.castShadow=this.shadows;im.receiveShadow=true;im.userData.areaShared=true;im.customDepthMaterial=patch(new THREE.MeshDepthMaterial({depthPacking:THREE.RGBADepthPacking,map:k.map,alphaTest:.42}),k);
        k.im=im;k.go=new THREE.InstancedBufferAttribute(new Float32Array(n*4),4);k.top=new THREE.InstancedBufferAttribute(new Float32Array(n*3),3);k.low=new THREE.InstancedBufferAttribute(new Float32Array(n*3),3);k.geo.setAttribute('aGo',k.go);k.geo.setAttribute('aTop',k.top);k.geo.setAttribute('aLow',k.low);
        this.scene.add(im);this.kinds[id]=k;}
      catch(e){console.warn('crowd person failed',id,e&&e.message);}}
    this.ready=true;return this;}
  begin(dt){this.t+=dt;for(const k in this.kinds)this.kinds[k].n=0;}
  // one person this frame: their matrix, whether they walk, and how far through their step they are
  put(p,M,moving,dt){const k=this.kinds[p.far];if(!k)return;p.go=(p.go||0)+((moving?1:0)-(p.go||0))*Math.min(1,dt*6);if(p.st===undefined){p.st=h(p.i,4)%100/100;const c=new THREE.Color(p.shirt);p.tc=[c.r,c.g,c.b];c.set(p.police?'#10141d':LOW[h(p.i,3)%LOW.length]);p.lc=[c.r,c.g,c.b];}
    if(moving)p.st=(p.st+dt*p.speed/1.55)%1;const i=k.n++;k.im.setMatrixAt(i,M);k.go.setXYZW(i,p.st,(this.t/4+h(p.i,6)%100/100)%1,p.go,0);k.top.setXYZ(i,...p.tc);k.low.setXYZ(i,...p.lc);}
  end(){for(const id in this.kinds){const k=this.kinds[id];k.im.count=k.n;k.im.visible=k.n>0;if(k.n){k.im.instanceMatrix.needsUpdate=k.go.needsUpdate=k.top.needsUpdate=k.low.needsUpdate=true;}}}
}
