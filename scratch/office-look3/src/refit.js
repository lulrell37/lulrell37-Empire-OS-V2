// Clothes cut on one of the old bodies (fit_gotham.glb), laid on one of the new people (human.js). make-refit.mjs tied every point of the cloth to the skin it lay
// over; here it goes to the same skin on this body, whatever its shape, and bends as that skin does. What it covers of him is left out, so nothing comes through.
import * as THREE from 'three';
import {fetchBuf} from './stream.js';
const got=new Map(),NB=13380;
export const refitData=(id,far)=>{const u=`assets/sim/${id.replace('fit_','refit_')}${far?'_lod':''}.bin`;if(!got.has(u))got.set(u,fetchBuf(u).then(b=>{const n=new DataView(b).getUint32(0,true),j=JSON.parse(new TextDecoder().decode(new Uint8Array(b,4,n))),o=4+n;const P={};for(const p of j.parts)P[p.mat]={n:p.n,I:new Uint16Array(b,o+p.I[0],p.I[1]),W:new Float32Array(b,o+p.W[0],p.W[1]),D:new Float32Array(b,o+p.D[0],p.D[1]),R:new Uint16Array(b,o+p.R[0],p.R[1])};return{K:j.K,palm:j.palm,P};}));return got.get(u);};
export function refit(hm,F){const V=hm.VT,K=F.K,at=(p,i,c)=>{let v=p.D[i*3+c];for(let k=0;k<K;k++)v+=V[p.I[i*K+k]*3+c]*p.W[i*K+k];return v;};
  // the skin under cloth: any point a piece of it lies close over, and the feet inside the boots
  const near=new Uint8Array(NB);let sole=9,bare=9;for(const n in F.P){const p=F.P[n];if(/jersey|drill|boot|glove|rubber/.test(n))for(let i=0;i<p.n;i++){if(p.R[i]<600)for(let k=0;k<3;k++)near[p.I[i*K+k]]=1;if(/rubber|boot/.test(n))sole=Math.min(sole,at(p,i,1));}}
  for(let i=0;i<NB;i++)bare=Math.min(bare,V[i*3+1]);const B=hm.H.bones4(Array.from({length:NB},(_,i)=>[[i,1]])),name=hm.H.order,Q=hm.H.A.quads,open=new Uint8Array(NB),nb=new Map();
  for(let f=0;f<Q.length;f+=4)for(let a=0;a<4;a++){const u=Q[f+a],v=Q[f+(a+1)%4];if(u<NB&&v<NB){(nb.get(u)||nb.set(u,new Set()).get(u)).add(v);(nb.get(v)||nb.set(v,new Set()).get(v)).add(u);}}
  // small gaps between the cloth's points are filled; the last ring before bare skin stays, so a hem never shows a hole
  let on=near;for(let r=0;r<3;r++){const q=on.slice();for(const [v,s] of nb)if(!on[v]){let k=0;for(const u of s)k+=on[u];if(k>=2)q[v]=1;}on=q;}for(let r=0;r<4;r++){const q=on.slice();for(const [v,s] of nb)if(on[v])for(const u of s)if(!on[u]){q[v]=0;break;}on=q;}
  const covered=[];for(let i=0;i<NB;i++){const b=name[B.I[i*4]];if(on[i]||/^(foot|ball|toe)/.test(b)||F.P.me_glove&&/^(hand|thumb|index|middle|ring|pinky)_/.test(b))covered.push(i);}
  const mean=(m,x)=>{const p=F.P[m],o=[0,0,0];let n=0;if(!p)return o;for(let i=0;i<p.n;i++){let s=0;for(let k=0;k<K;k++)s+=V[p.I[i*K+k]*3]*p.W[i*K+k];if(s>x)for(let c=(n++,0);c<3;c++)o[c]+=at(p,i,c);}return o.map(v=>v/(n||1));};
  return{covered,lift:bare-sole,hand:new THREE.Vector3(...mean('me_glove',0)).sub(new THREE.Vector3(...F.palm)),
    // one piece laid on him, bent by his own bones
    lay(o,sk,own){const p=F.P[o.material.name],g=o.geometry;if(!p||p.n!==g.attributes.position.count){console.warn('refit: no pattern for',o.material.name,p&&p.n,g.attributes.position.count);return g;}const q=new THREE.BufferGeometry();for(const k in g.attributes)q.setAttribute(k,g.attributes[k]);q.setIndex(g.index);const P=new Float32Array(p.n*3),I=new Uint16Array(p.n*4),W=new Float32Array(p.n*4),foot=new Map(sk.bones.map((b,i)=>[b.name,i])),si=g.attributes.skinIndex,sw=g.attributes.skinWeight,ob=o.skeleton.bones;
      const TX=new Float32Array(p.n);for(let i=0;i<p.n;i++){const vs=[],ws=[];for(let k=0;k<K;k++)if(p.W[i*K+k]>0){vs.push(p.I[i*K+k]);ws.push(p.W[i*K+k]);}const at3=[0,1,2].map(c=>at(p,i,c));TX[i]=at3[0];P.set(vs.length?hm.toBind(at3,vs,ws):at3,i*3);const m=new Map();
        // a boot keeps the hold its maker gave it (it is stiffer than the foot in it)
        if(/rubber|boot/.test(o.material.name))for(let k=0;k<4;k++){const w=sw.getComponent(i,k);if(w>0){const b=foot.get(ob[si.getComponent(i,k)].name)||0;m.set(b,(m.get(b)||0)+w);}}
        else for(let k=0;k<K;k++){const v=p.I[i*K+k],u=p.W[i*K+k];for(let e=0;e<4;e++){const w=B.W[v*4+e]*u;if(w>0)m.set(B.I[v*4+e],(m.get(B.I[v*4+e])||0)+w);}}
        const L=[...m].sort((a,b)=>b[1]-a[1]).slice(0,4),t=L.reduce((a,b)=>a+b[1],0)||1;L.forEach(([b,w],k)=>{I[i*4+k]=b;W[i*4+k]=w/t;});}
      q.setAttribute('position',new THREE.BufferAttribute(P,3));q.setAttribute('skinIndex',new THREE.BufferAttribute(I,4));q.setAttribute('skinWeight',new THREE.BufferAttribute(W,4));q.computeBoundingSphere();q.userData.TX=TX;own.push(q);return q;}};}
