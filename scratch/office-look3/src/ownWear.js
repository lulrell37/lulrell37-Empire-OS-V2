// What A.R.A. and A.T.L.A.S. wear that was made for them (make-person.mjs): their outfit with its shoes, their glasses and their hair, each point held by the skin of theirs it lies over,
// so it follows whatever their shape is changed to.
import * as THREE from 'three';
import {fetchBuf} from './stream.js';import {simTex} from './simTex.js';
const got=new Map(),D='assets/sim/',tex=(f,srgb)=>{if(!got.has(f))got.set(f,simTex(D+f,srgb,false));return got.get(f);};
export const ownData=(id,far)=>{const u=`${D}refit_${id}${far?'_lod':''}.bin`;if(!got.has(u))got.set(u,fetchBuf(u).then(b=>{const n=new DataView(b).getUint32(0,true),j=JSON.parse(new TextDecoder().decode(new Uint8Array(b,4,n))),o=4+n,t=(q,T)=>new T(b,o+q[0],q[1]);
  return{...j,parts:j.parts.map(p=>({kind:p.kind,n:p.n,I:t(p.I,Uint16Array),W:t(p.W,Uint8Array),D:t(p.D,Float32Array),N:t(p.N,Int8Array),J:t(p.J,Uint8Array),JW:t(p.JW,Uint8Array),U:t(p.U,Float32Array),T:t(p.T,p.big?Uint32Array:Uint16Array)}))};}));return got.get(u);};
async function material(id,kind,far){
  if(kind==='lens'){const m=new THREE.MeshPhysicalMaterial({color:0xf2f2f5,transparent:true,opacity:.1,roughness:.03,envMapIntensity:1.4,depthWrite:false});m.name='own-lens';return m;}
  if(kind==='hair'){const m=new THREE.MeshPhysicalMaterial({map:await tex(`own_${id}_hair.png`,true),roughness:.5,specularIntensity:.45,side:THREE.DoubleSide,alphaTest:.34,alphaToCoverage:true});m.name='own-hair';return m;}
  const m=new THREE.MeshStandardMaterial({map:await tex(`own_${id}_outfit.jpg`,true),roughnessMap:far?null:await tex(`own_${id}_outfit_r.png`),roughness:far?.6:1,metalness:0,side:THREE.DoubleSide});m.name='own-outfit';return m;}
// h: the Human (human.js). kinds: which of outfit / lens / hair she has on
export async function ownParts(h,id,kinds,far){const F=await ownData(id,far),L=[];for(const p of F.parts)if(kinds.includes(p.kind)){const g=new THREE.BufferGeometry(),n=p.n,ix=F.bones.map(b=>h.H.order.indexOf(b)),I=new Uint16Array(n*4),W=new Float32Array(n*4);
    for(let i=0;i<n;i++){let t=0;for(let k=0;k<4;k++)t+=p.JW[i*4+k];for(let k=0;k<4;k++){const b=ix[p.J[i*4+k]];I[i*4+k]=Math.max(0,b);W[i*4+k]=b<0?0:p.JW[i*4+k]/(t||1);}}
    g.setAttribute('position',new THREE.BufferAttribute(new Float32Array(n*3),3));g.setAttribute('normal',new THREE.BufferAttribute(new Float32Array(n*3),3));g.setAttribute('uv',new THREE.BufferAttribute(p.U,2));g.setAttribute('skinIndex',new THREE.BufferAttribute(I,4));g.setAttribute('skinWeight',new THREE.BufferAttribute(W,4));g.setIndex(new THREE.BufferAttribute(p.T,1));
    const m=h.add(g,await material(id,p.kind,far),(p.kind==='hair'?'hair_own':'clothes_own_')+p.kind);if(p.kind==='lens')m.castShadow=false;L.push({m,p,K:F.K});}
  return{id,parts:L,covered:kinds.includes('outfit')?F.covered:null,sole:F.sole,outfit:kinds.includes('outfit')};}
// laid on the shape she has now, and hung on the very bones it was made for
// glasses are stiff: whatever a slider does to the face, frame and lenses keep their shape and only move with it (h0 = the same person with no slider moved)
function stiff(h,O){const S=h.look.shape||{};if(!Object.keys(S).some(k=>S[k]))return null;const H=h.H,X=H.shape({},h.stands()),V0=H.skin(X,H.pose(X).turn),V=h.VT,hd=H.gi.Head,d=[0,0,0];let n=0;const L=[];
  for(const {m,p,K} of O.parts){if(p.kind==='hair')continue;const I=m.geometry.attributes.skinIndex.array,W=m.geometry.attributes.skinWeight.array;for(let i=0;i<p.n;i++){let a=0;for(let k=0;k<4;k++)if(I[i*4+k]===hd)a+=W[i*4+k]>1?W[i*4+k]/255:W[i*4+k];if(a<.9)continue;L.push(1);for(let k=0;k<K;k++){const u=p.W[i*K+k]/255,v=p.I[i*K+k];for(let c=0;c<3;c++)d[c]+=(V[v*3+c]-V0[v*3+c])*u;}n++;}}
  return n?{V0,hd,d:[0,d[1]/n,d[2]/n]}:null;}
export function layOwn(h,O){for(const _ of layOwnG(h,O));}
export function* layOwnG(h,O){const V=h.VT,b=[0,0,0,0],w=[0,0,0,0],G=stiff(h,O);let low=9;for(const {m,p,K} of O.parts){const g=m.geometry.attributes,P=g.position.array,N=g.normal.array,I=g.skinIndex.array,W=g.skinWeight.array;for(let i=0;i<p.n;i++){if(i%700===0)yield;const at=[p.D[i*3],p.D[i*3+1],p.D[i*3+2]];let Q=V;if(G&&p.kind!=='hair'){let a=0;for(let k=0;k<4;k++)if(I[i*4+k]===G.hd)a+=W[i*4+k]>1?W[i*4+k]/255:W[i*4+k];if(a>=.9){Q=G.V0;for(let c=0;c<3;c++)at[c]+=G.d[c];}}for(let k=0;k<K;k++){const u=p.W[i*K+k]/255,v=p.I[i*K+k];for(let c=0;c<3;c++)at[c]+=Q[v*3+c]*u;}if(p.kind==='outfit')low=Math.min(low,at[1]);for(let k=0;k<4;k++){b[k]=I[i*4+k];w[k]=W[i*4+k];}
      const M=h.unboneM(b,w),nx=p.N[i*3]/127,ny=p.N[i*3+1]/127,nz=p.N[i*3+2]/127;for(let c=0;c<3;c++){P[i*3+c]=M[c]*at[0]+M[4+c]*at[1]+M[8+c]*at[2]+M[12+c];N[i*3+c]=M[c]*nx+M[4+c]*ny+M[8+c]*nz;}}
    g.position.needsUpdate=g.normal.needsUpdate=true;m.geometry.computeBoundingSphere();}
  if(low<9){O.sole=Math.max(0,-low);if(O.outfit&&h.arm)h.arm.position.y=O.sole;}}   // how far the shoes reach under the skin as it stands now: that much she is lifted (human.js hide), so the soles are on the floor
