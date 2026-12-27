// The hand on a body in Create a Sim (owner, 2026-12-27: "when i put my mouse to the character to drag body part i want the body oart to glow slightly and the drag should be smooth").
// Smooth: the skin itself is worked out again every frame (about 12 ms); everything worn rides on the skin points nearest to it, and is properly fitted again once the hand has stopped.
// Glow: every skin point has a weight for the part under the mouse, soft at its edge; what is worn over it takes the same weight.
import * as THREE from 'three';import {NB} from './humanMesh.js';
const GLOW={value:new THREE.Color(1,.72,.34)};
// the three skin points nearest to each point of P, and how much of each
export function ride(P,V){const n=P.length/3,c=.03,G=new Map(),f=v=>Math.floor(v/c)+512,kk=(a,b,d)=>a*4194304+b*2048+d,I=new Uint16Array(n*3),W=new Float32Array(n*3),seen=new Map();for(let i=0;i<NB;i++){const k=kk(f(V[i*3]),f(V[i*3+1]),f(V[i*3+2])),a=G.get(k);a?a.push(i):G.set(k,[i]);}
  for(let i=0;i<n;i++){const x=P[i*3],y=P[i*3+1],z=P[i*3+2],key=Math.round(x*1e4)+','+Math.round(y*1e4)+','+Math.round(z*1e4),o=seen.get(key);if(o!==undefined){for(let q=0;q<3;q++){I[i*3+q]=I[o*3+q];W[i*3+q]=W[o*3+q];}continue;}seen.set(key,i);
    let b=[-1,-1,-1],d=[9,9,9];for(let r=1;r<9&&b[2]<0;r+=r<3?1:3){b=[-1,-1,-1];d=[9,9,9];for(let u=-r;u<=r;u++)for(let v=-r;v<=r;v++)for(let w=-r;w<=r;w++){const a=G.get(kk(f(x)+u,f(y)+v,f(z)+w));if(!a)continue;for(const j of a){const q=(V[j*3]-x)**2+(V[j*3+1]-y)**2+(V[j*3+2]-z)**2;if(q<d[0]){d[2]=d[1];b[2]=b[1];d[1]=d[0];b[1]=b[0];d[0]=q;b[0]=j;}else if(q<d[1]){d[2]=d[1];b[2]=b[1];d[1]=q;b[1]=j;}else if(q<d[2]){d[2]=q;b[2]=j;}}}}
    let s=0;for(let q=0;q<3;q++){const w=b[q]<0?0:1/(d[q]+2e-5);I[i*3+q]=Math.max(0,b[q]);W[i*3+q]=w;s+=w;}for(let q=0;q<3;q++)W[i*3+q]/=s||1;}return {I,W};}
// which part of the list each skin point belongs to: the one whose shapes move it most. part(key) -> name or null
export function partsOf(kit,part){const best=new Float32Array(NB),of=new Array(NB).fill(null);for(const [k,e] of kit.S){const p=part(k.replace(/[+-]$/,''));if(!p)continue;for(let m=0;m<e.I.length;m++){const v=e.I[m];if(v>=NB)continue;const a=Math.hypot(e.V[m*3],e.V[m*3+1],e.V[m*3+2])*e.k;if(a>best[v]){best[v]=a;of[v]=p;}}}return of;}
function lit(m){if(m.userData.lit)return;m.userData.lit=true;const f=m.onBeforeCompile,key=m.customProgramCacheKey();m.onBeforeCompile=(s,r)=>{f.call(m,s,r);s.uniforms.uGlow=GLOW;s.vertexShader='attribute float aGlow;varying float vGlow;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nvGlow=aGlow;');
    s.fragmentShader='uniform vec3 uGlow;varying float vGlow;\n'+s.fragmentShader.replace('#include <emissivemap_fragment>','#include <emissivemap_fragment>\nif(vGlow>.002){float e=1.-clamp(dot(normalize(normal),normalize(vViewPosition)),0.,1.);totalEmissiveRadiance+=uGlow*vGlow*(.075+.42*e*e);}');};m.customProgramCacheKey=()=>key+'lit';m.needsUpdate=true;}
export class TouchBody{
  constructor(h,parts){this.h=h;this.parts=parts;this.on=null;this.now=new Float32Array(NB);this.to=new Float32Array(NB);this.masks=new Map();this.busy=null;this.maps=new WeakMap();}
  // everything but the skin that is on them now, each with the skin points it rides on
  worn(){const h=this.h;return h.own.filter(m=>m!==h.body&&m!==h.head&&m.geometry.attributes.position&&m.geometry.attributes.position.count);}
  map(m){const g=m.geometry;let q=this.maps.get(g);if(!q)this.maps.set(g,q=ride(g.attributes.position.array,this.h.V));return q;}
  // made ready before he needs it, so the first touch is not a wait: true when there is nothing left to do
  ready(){const h=this.h;if(!h.V)return true;for(const m of [h.body,h.head,...this.worn()]){const g=m.geometry;if(m!==h.body&&m!==h.head&&!this.maps.has(g)){this.map(m);return false;}if(!g.attributes.aGlow){g.setAttribute('aGlow',new THREE.BufferAttribute(new Float32Array(g.attributes.position.count),1));this.moved=true;}for(const x of [m.material].flat())if(x&&x.onBeforeCompile&&x.isMeshStandardMaterial)lit(x);}return true;}
  mask(p){let a=this.masks.get(p);if(a)return a;const T=this.h.H.tri,n=new Float32Array(NB);a=new Float32Array(NB);for(let i=0;i<NB;i++)a[i]=this.parts[i]===p?1:0;const s=new Float32Array(NB);for(let r=0;r<9;r++){s.fill(0);n.fill(0);for(let i=0;i<T.length;i+=3)for(let k=0;k<3;k++){const u=T[i+k],v=T[i+(k+1)%3];if(u>=NB||v>=NB)continue;s[u]+=a[v];n[u]++;s[v]+=a[u];n[v]++;}for(let i=0;i<NB;i++)if(n[i])a[i]+=(s[i]/n[i]-a[i])*.6;}this.masks.set(p,a);return a;}
  glow(p){if(this.on===p)return;this.on=p;if(p)this.to.set(this.mask(p));else this.to.fill(0);this.moved=true;}
  // one frame: the light comes and goes over about a sixth of a second
  tick(dt){if(!this.moved||!this.h.V)return;const a=this.now,b=this.to,k=1-Math.exp(-dt*13);let d=0;for(let i=0;i<NB;i++){const e=b[i]-a[i];if(Math.abs(e)<.004)a[i]=b[i];else{a[i]+=e*k;d=1;}}if(!d)this.moved=false;
    const h=this.h,H=h.H,x=new Float32Array(NB*3);for(let i=0;i<NB;i++)x[i*3]=a[i];const P=H.refine(x,h.L),lv=H.level(h.L);for(const [p,m] of [[lv.body,h.body],[lv.head,h.head]]){const g=m.geometry.attributes.aGlow;if(!g)continue;for(let i=0;i<p.P.length;i++)g.array[i]=P[p.P[i]*3];g.needsUpdate=true;}
    for(const m of this.worn()){const g=m.geometry.attributes.aGlow;if(!g)continue;const {I,W}=this.map(m);for(let i=0;i<g.count;i++)g.array[i]=a[I[i*3]]*W[i*3]+a[I[i*3+1]]*W[i*3+1]+a[I[i*3+2]]*W[i*3+2];g.needsUpdate=true;}}
  // the body in a new shape at once; what is worn goes with it
  shape(s){this.busy=null;const h=this.h,V=h.V.slice(),L=this.worn().map(m=>[m,this.map(m)]);h.bodyShape(s);const D=new Float32Array(NB*3);for(let i=0;i<D.length;i++)D[i]=h.V[i]-V[i];
    for(const [m,{I,W}] of L){const p=m.geometry.attributes.position,a=p.array;for(let i=0;i<p.count;i++)for(let q=0;q<3;q++){const w=W[i*3+q],j=I[i*3+q]*3;if(!w)continue;a[i*3]+=w*D[j];a[i*3+1]+=w*D[j+1];a[i*3+2]+=w*D[j+2];}p.needsUpdate=true;m.geometry.computeBoundingSphere();}}
  // the hand has stopped: everything is fitted properly, a few milliseconds a frame. Picked up again before it is through, it is left where it is
  async settle(done){const me=this.busy={},h=this.h,g=h.reshapeG(h.look.shape);for(;;){const t=performance.now();while(performance.now()-t<7){const q=g.next();if(this.busy!==me)return;if(q.done){this.busy=null;done&&done();return;}}await new Promise(r=>requestAnimationFrame(r));if(this.busy!==me)return;}}
}
