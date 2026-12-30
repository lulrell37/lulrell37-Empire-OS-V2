// The ground of the wider Marches (marchesPlan.js has the heights): sixty-metre squares made only round him and let go behind him, fine under his feet and coarse
// where the mist takes it, so a country a kilometre across never sits in memory whole. One material for all of it: dead grass, mud, gravel and rock as before; the
// fen's black mud, wet where it is low; snow lying on what is level; ash with the fire still in its cracks. And the water, the ice, the iron still running.
import {GROW as CIRCLE,inCircle} from './centre.js';import * as THREE from 'three';
import {surface,blends} from './pbr.js';import {col} from './util.js';
import {MR,SITES,PIT,FEN,MERE,MOLTEN,mereR,lands,roadD,marchY,pitY,fbm} from './marchesPlan.js';
const PI=Math.PI,cl=(v,a,b)=>v<a?a:v>b?b:v,sm=t=>{t=cl(t,0,1);return t*t*(3-2*t);},[X0,Z0,X1,Z1]=MR.box;
export const T=60,NEAR=CIRCLE,FAR=230;
const N2='float gh(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}float gn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(gh(i),gh(i+vec2(1,0)),f.x),mix(gh(i+vec2(0,1)),gh(i+vec2(1,1)),f.x),f.y);}';
export const CLOCK={value:0};
function material(){const m=surface('grass',{envMapIntensity:.25,raw:true}),Q={d:surface('render').map,g:surface('gravel').map,r:surface('rock').map};if(!m.map||!Q.g||!Q.r||!Q.d)return m;for(const k in Q)Q[k].wrapS=Q[k].wrapT=THREE.RepeatWrapping;blends(m,...Object.values(Q));
  const was=m.onBeforeCompile;m.onBeforeCompile=(s,r)=>{if(was)was.call(m,s,r);for(const k in Q)s.uniforms['mr_'+k]={value:Q[k]};s.uniforms.uClock=CLOCK;
    s.vertexShader=s.vertexShader.replace('#include <common>','#include <common>\nattribute vec3 mix3;attribute vec3 land3;varying vec3 vMix;varying vec3 vLand;varying vec3 vMP;').replace('#include <begin_vertex>','#include <begin_vertex>\nvMix=mix3;vLand=land3;vMP=(modelMatrix*vec4(position,1.)).xyz;');
    s.fragmentShader=s.fragmentShader.replace('#include <common>','#include <common>\nuniform float uClock;uniform sampler2D mr_d,mr_g,mr_r;varying vec3 vMix;varying vec3 vLand;varying vec3 vMP;float mSn=0.,mWet=0.;vec3 mEm=vec3(0.);\n'+N2).replace('#include <map_fragment>',`#include <map_fragment>
    { vec2 q=vMP.xz; vec3 gr=texture2D(map,q*.23).rgb*.55+texture2D(map,q*.061).rgb*.45; float l=dot(gr,vec3(.33)); vec3 base=mix(vec3(l)*vec3(1.05,.98,.72),gr,.32)*.86;
      vec3 mud=texture2D(mr_d,q*.19).rgb; float ml=dot(mud,vec3(.33)); mud=ml*vec3(.34,.27,.20); vec3 gv=texture2D(mr_g,q*.31).rgb*.62;
      vec3 n=abs(normalize(cross(dFdx(vMP),dFdy(vMP)))); vec3 rk=(texture2D(mr_r,vMP.xz*.13).rgb*n.y+texture2D(mr_r,vMP.xy*.13).rgb*n.z+texture2D(mr_r,vMP.zy*.13).rgb*n.x)/(n.x+n.y+n.z)*.62;
      float h=l*1.4-.35; vec3 w=clamp((vMix-.5+h*.35)*2.6+.5,0.,1.); float pn=gn(q*.55)*.6+gn(q*1.7)*.4;
      // the fen: sour green over black peat, shining where it is low
      float fen=vLand.x; base=mix(base,l*vec3(.62,.74,.34),fen*.85); mud=mix(mud,ml*vec3(.17,.15,.10),fen); gv=mix(gv,gv*vec3(.62,.58,.46),fen);
      float low=1.-smoothstep(${(FEN.y+.08).toFixed(2)},${(FEN.y+.62).toFixed(2)},vMP.y+(pn-.5)*.3); w.x=max(w.x,fen*low); mWet=fen*max(low,w.x*.45);
      // the burnt country: ash, clinker, black rock
      float ci=vLand.z; vec3 ash=ml*vec3(.30,.275,.262)*(.55+.75*gn(q*.13)); base=mix(base,ash,smoothstep(.15,.7,ci+(pn-.5)*.4)); mud=mix(mud,ash*.7,ci); gv=mix(gv,gv*vec3(.42,.38,.36),ci); rk=mix(rk,dot(rk,vec3(.33))*vec3(.40,.35,.34),ci);
      vec3 c=mix(base,mud,w.x);c=mix(c,gv,w.y);c=mix(c,rk,w.z); c*=mix(1.,.62,mWet);
      if(ci>.4){ vec2 u=q+vec2(gn(q*.6),gn(q*.6+7.))*1.7; float a=abs(gn(u*.42)-.5),b=abs(gn(u*1.15+9.)-.5),reg=smoothstep(.56,.74,gn(q*.045+3.))*(1.-w.y)*smoothstep(.4,.8,ci); float k=(1.-smoothstep(.0,.020,a))+.55*(1.-smoothstep(.0,.030,b))*(1.-smoothstep(.05,.16,a)); c*=1.-.75*reg*min(1.,(1.-smoothstep(.02,.075,a))); mEm=vec3(1.,.23,.035)*k*reg*(1.5+.7*sin(uClock*1.1+gn(q*.3)*9.)); }
      // snow: on what is level, thin on the road, drifted into the lee of things
      float road=vMix.y; mSn=smoothstep(.36,.60,vLand.y+(pn-.5)*.42-smoothstep(.30,.02,n.y-.52)*.9-road*.30+(gn(q*.09)-.5)*.35); float tr=road*smoothstep(.25,.75,gn(q*vec2(1.3,1.3)));
      vec3 sn=mix(vec3(.70,.76,.84),vec3(.86,.89,.93),gn(q*.21)*.6+.4*pn)*(.90+.16*ml); sn=mix(sn,vec3(.42,.39,.36),tr*.55); c=mix(c,sn,mSn*.97);
      diffuseColor.rgb=c*mix(vColor.rgb,vec3(1.),mSn)*(.86+.28*texture2D(map,q*.017).g*(1.-mSn*.5)); }`).replace('#include <color_fragment>','').replace('#include <roughnessmap_fragment>','#include <roughnessmap_fragment>\nroughnessFactor=mix(mix(roughnessFactor,.78,mSn),.20,mWet*.85);')
      .replace('#include <emissivemap_fragment>','#include <emissivemap_fragment>\ntotalEmissiveRadiance+=mEm;');};
  m.customProgramCacheKey=()=>'marches-ground2';return m;}
// what lies where: [mud, gravel, bare rock]. sl = how steep it is there
export function weights(x,z,y,sl){const r=roadD(x,z)+(fbm(x/3.1,z/3.1,91)-.5)*2.2;let mud=0,gr=sm((3.1-r)/1.5),rk=sm((sl-.42)/.34)+sm((fbm(x/13,z/13,93)-.70)/.08)*.8;
  for(const k in SITES){const S=SITES[k],dx=x-S.x,dz=z-S.z,R=S.r*1.3;if(dx>R||dx<-R||dz>R||dz<-R)continue;const d=Math.hypot(dx,dz)/S.r+(fbm(x/6,z/6,95)-.5)*.5,w=sm((1.02-d)/.35);if(k==='village'||k==='cross'||k==='holt'||S.land==='fen')mud=Math.max(mud,w*(k==='ring'?.35:.95));else if(k==='quarry')rk=Math.max(rk,w*.9);else if(k==='abbey')mud=Math.max(mud,w*.75);else if(k==='foundry'||k==='floor'){rk=Math.max(rk,w*.45);gr=Math.max(gr,w*.5);}else if(k!=='mere')gr=Math.max(gr,w*(S.land==='white'?.35:.62));}
  mud=Math.max(mud,sm((fbm(x/18,z/18,97)-.60)/.1)*.8,sm((5.4-r)/2.4)*.7);return [cl(mud,0,1),cl(gr,0,1),cl(rk,0,1)];}
const A1=col('#d9d4bd'),B1=col('#b4b49c'),BURNT=col('#77716a');
// one square of it, a row at a time: work() says whether there is more to do
class Tile{
  constructor(i,j,c){this.i=i;this.j=j;this.c=c;this.n=T/c;this.x=X0+i*T;this.z=Z0+j*T;this.row=-1;const n=this.n+3;this.H=new Float32Array(n*n);const v=(this.n+1)**2;this.P=new Float32Array(v*3);this.Nn=new Float32Array(v*3);this.C=new Float32Array(v*3);this.W=new Float32Array(v*3);this.L=new Float32Array(v*3);this.U=new Float32Array(v*2);this.pit=Math.hypot(cl(PIT.x,this.x,this.x+T)-PIT.x,cl(PIT.z,this.z,this.z+T)-PIT.z)<PIT.r+PIT.rl+3;}
  h(x,z){let y=marchY(x,z);if(this.pit&&pitY(x,z)!=null)y-=.42;return y;}
  work(){const {n,c}=this,m=n+3;if(this.row<n+2){const j=++this.row;for(let i=0;i<m;i++)this.H[j*m+i]=this.h(this.x+(i-1)*c,this.z+(j-1)*c);if(j<2)return true;
      const v=j-2,t=TMP;if(v>n)return true;for(let i=0;i<=n;i++){const k=(j-1)*m+i+1,q=v*(n+1)+i,x=this.x+i*c,z=this.z+v*c,y=this.H[k],dx=(this.H[k+1]-this.H[k-1])/(2*c),dz=(this.H[k+m]-this.H[k-m])/(2*c),l=1/Math.hypot(dx,1,dz);this.P.set([x,y,z],q*3);this.Nn.set([-dx*l,l,-dz*l],q*3);this.U.set([x/4,-z/4],q*2);this.W.set(weights(x,z,y,Math.hypot(dx,dz)),q*3);this.L.set(lands(x,z),q*3);
        t.copy(A1).lerp(B1,fbm(x/27,z/27,99));const S=SITES.abbey,d=Math.hypot(x-S.x,z-S.z);if(d<S.r+14)t.lerp(BURNT,sm((S.r+14-d)/26)*.8);this.C.set([t.r,t.g,t.b],q*3);}
      return true;}
    return false;}
  // its triangles, and a hem all round so no light shows between a fine square and a coarse one
  mesh(mat){const {n,c}=this,I=[],w=n+1;for(let j=0;j<n;j++)for(let i=0;i<n;i++){const q=j*w+i;if(this.pit){let cut=false;for(let k=0;k<4&&!cut;k++){const X=this.x+(i+(k&1))*c,Z=this.z+(j+(k>>1))*c;cut=Math.hypot(X-PIT.x,Z-PIT.z)<PIT.r+.2||(X<PIT.x&&PIT.x-X<PIT.r+PIT.rl-.8&&Math.abs(Z-PIT.z)<PIT.rw+.1);}if(cut)continue;}I.push(q,q+w,q+1,q+1,q+w,q+w+1);}
    const e=[];for(let i=0;i<n;i++)e.push([i,i+1],[n*w+i+1,n*w+i],[(i+1)*w,i*w],[i*w+n,(i+1)*w+n]);const g=new THREE.BufferGeometry(),v=w*w,ext=(A,s)=>{const o=new Float32Array((v+e.length*2)*s);o.set(A);e.forEach((p,k)=>p.forEach((a,b)=>{for(let d=0;d<s;d++)o[(v+k*2+b)*s+d]=A[a*s+d];}));return o;},P=ext(this.P,3);for(let k=0;k<e.length*2;k++)P[(v+k)*3+1]-=c*.5;e.forEach(([a,b],k)=>{const p=v+k*2;I.push(a,b,p,b,p+1,p);});
    for(const [k,A,s] of [['position',P,3],['normal',ext(this.Nn,3),3],['uv',ext(this.U,2),2],['color',ext(this.C,3),3],['mix3',ext(this.W,3),3],['land3',ext(this.L,3),3]])g.setAttribute(k,new THREE.BufferAttribute(A,s));g.setIndex(I);const m=new THREE.Mesh(g,mat);m.receiveShadow=true;this.H=this.P=this.Nn=this.C=this.W=this.L=this.U=null;return m;}
}
const TMP=new THREE.Color();
export class Ground{
  constructor(scene,fix){this.scene=scene;this.fix=fix;this.mat=material();this.on=new Map();this.jobs=[];this.nx=Math.ceil((X1-X0)/T);this.nz=Math.ceil((Z1-Z0)/T);}
  gap(i,j,x,z){return Math.hypot(x-cl(x,X0+i*T,X0+(i+1)*T),z-cl(z,Z0+j*T,Z0+(j+1)*T));}
  // which squares he needs from here, the nearest first; what he has left behind goes
  want(x,z){this.px=x;this.pz=z;const L=[];for(let i=Math.max(0,Math.floor((x-X0-FAR)/T));i<=Math.min(this.nx-1,(x-X0+FAR)/T);i++)for(let j=Math.max(0,Math.floor((z-Z0-FAR)/T));j<=Math.min(this.nz-1,(z-Z0+FAR)/T);j++){const d=this.gap(i,j,x,z);if(d>FAR)continue;const k=i+','+j,o=this.on.get(k),c=inCircle(d,o&&o.c<2)?1.5:6;if(!o||o.c!==c)L.push([d+(c<2?0:40),i,j,c]);}
    for(const [k,o] of this.on)if(this.gap(o.i,o.j,x,z)>FAR+45){this.drop(o);this.on.delete(k);}
    this.jobs=this.jobs.filter(q=>L.some(l=>l[1]===q.i&&l[2]===q.j&&l[3]===q.c));for(const [d,i,j,c] of L.sort((a,b)=>a[0]-b[0]))if(!this.jobs.some(q=>q.i===i&&q.j===j&&q.c===c)){const t=new Tile(i,j,c);t.d=d;this.jobs.push(t);}else this.jobs.find(q=>q.i===i&&q.j===j&&q.c===c).d=d;this.jobs.sort((a,b)=>a.d-b.d);}
  drop(o){this.scene.remove(o.m);if(o.m.parent)o.m.parent.remove(o.m);o.m.geometry.dispose();}
  // a few thousandths of a second of it each frame; all = everything under his feet at once (he has just come out of the dark)
  step(ms=3,all=false){const t0=performance.now();while(this.jobs.length){const q=this.jobs[0];if(all&&q.d>=NEAR+40+60)break;while(q.work())if(!all&&performance.now()-t0>ms)return;this.jobs.shift();const m=this.fix(q.mesh(this.mat),'ground'),k=q.i+','+q.j,o=this.on.get(k);const host=o&&o.m.parent||this.host||this.scene;host.add(m);if(o)this.drop(o);this.on.set(k,{i:q.i,j:q.j,c:q.c,m});if(!all&&performance.now()-t0>ms)return;}}
  at(x,z){this.want(x,z);this.step(0,true);}
  get size(){let v=0;for(const o of this.on.values())v+=o.m.geometry.attributes.position.count;return v;}
}
// ---- the fen's water: black, a little wind on it, gone to nothing at the edge; and the ice of the Glass Mere, clear enough to see how deep it goes
export function fenWater(){const c=3,x0=X0+4,x1=880,z0=-3420,z1=-2906,nx=Math.round((x1-x0)/c),nz=Math.round((z1-z0)/c),P=[],D=[],I=[],id=new Int32Array((nx+1)*(nz+1)).fill(-1),dep=new Float32Array((nx+1)*(nz+1));for(let j=0;j<=nz;j++)for(let i=0;i<=nx;i++){const x=x0+i*c,z=z0+j*c;dep[j*(nx+1)+i]=lands(x,z)[0]>.02?FEN.y-marchY(x,z):-1;}
  const v=(i,j)=>{const k=j*(nx+1)+i;if(id[k]<0){id[k]=P.length/3;P.push(x0+i*c,FEN.y,z0+j*c);D.push(dep[k]);}return id[k];};for(let j=0;j<nz;j++)for(let i=0;i<nx;i++){const k=j*(nx+1)+i;if(Math.max(dep[k],dep[k+1],dep[k+nx+1],dep[k+nx+2])<=0)continue;const a=v(i,j),b=v(i+1,j),e=v(i,j+1),f=v(i+1,j+1);I.push(a,e,b,b,e,f);}
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(P,3));g.setAttribute('deep',new THREE.Float32BufferAttribute(D,1));g.setIndex(I);g.computeVertexNormals();
  const m=new THREE.MeshStandardMaterial({color:0x10140d,roughness:.07,metalness:.05,envMapIntensity:1.15,transparent:true});m.onBeforeCompile=s=>{s.uniforms.uClock=CLOCK;s.vertexShader=s.vertexShader.replace('#include <common>','#include <common>\nattribute float deep;varying float vDeep;varying vec3 vWP;').replace('#include <begin_vertex>','#include <begin_vertex>\nvDeep=deep;vWP=position;');
    s.fragmentShader=s.fragmentShader.replace('#include <common>','#include <common>\nuniform float uClock;varying float vDeep;varying vec3 vWP;\n'+N2+'\nfloat wv(vec2 p){return gn(p*.9+uClock*.22)*.5+gn(p*2.3-uClock*.31)*.3+gn(p*5.1+uClock*.5)*.14;}').replace('#include <color_fragment>',`#include <color_fragment>
      float scum=smoothstep(.60,.72,gn(vWP.xz*.16)*.65+gn(vWP.xz*.9)*.35)*smoothstep(1.3,.2,vDeep); diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.085,.115,.030)*(.6+.8*gn(vWP.xz*7.)),scum*.85); diffuseColor.a=smoothstep(-.01,.16,vDeep)*mix(.80,.97,smoothstep(.1,.8,vDeep));`)
      .replace('#include <roughnessmap_fragment>','#include <roughnessmap_fragment>\nroughnessFactor=mix(roughnessFactor,.75,scum);').replace('#include <normal_fragment_maps>','#include <normal_fragment_maps>\n{vec2 p=vWP.xz;float e=.09,h=wv(p),f=.075*exp(-vFogDepth*.03);normal=normalize(normal+(viewMatrix*vec4((h-wv(p+vec2(e,0.)))*f/e,0.,(h-wv(p+vec2(0.,e)))*f/e,0.)).xyz*(1.-scum));}');};m.customProgramCacheKey=()=>'fen-water';const o=new THREE.Mesh(g,m);o.receiveShadow=true;return o;}
export function mereIce(){const n=96,k=26,P=[],E=[],I=[];P.push(MERE.x,MERE.y+.035,MERE.z);E.push(0);for(let j=1;j<=k;j++)for(let i=0;i<n;i++){const a=i/n*2*PI;let r=1.12*j/k;const x=MERE.x+Math.cos(a)*MERE.rx*r,z=MERE.z+Math.sin(a)*MERE.rz*r;P.push(x,MERE.y+.035,z);E.push(mereR(x,z));}for(let i=0;i<n;i++)I.push(0,1+(i+1)%n,1+i);for(let j=0;j<k-1;j++)for(let i=0;i<n;i++){const a=1+j*n+i,b=1+j*n+(i+1)%n;I.push(a,b,a+n,b,b+n,a+n);}
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(P,3));g.setAttribute('edge',new THREE.Float32BufferAttribute(E,1));g.setIndex(I);g.computeVertexNormals();const m=new THREE.MeshStandardMaterial({color:0xffffff,roughness:.06,metalness:0,envMapIntensity:1.25,transparent:true});
  m.onBeforeCompile=s=>{s.vertexShader=s.vertexShader.replace('#include <common>','#include <common>\nattribute float edge;varying float vEdge;varying vec3 vWP;').replace('#include <begin_vertex>','#include <begin_vertex>\nvEdge=edge;vWP=position;');
    // cracks at three depths, each seen through the ice above it, so they slide under one another as he walks
    s.fragmentShader=s.fragmentShader.replace('#include <common>','#include <common>\nvarying float vEdge;varying vec3 vWP;\n'+N2+`
      vec2 g2(vec2 p){return vec2(gh(p),gh(p+17.3));} float crack(vec2 p){vec2 i=floor(p),f=fract(p);float a=9.,b=9.;for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){vec2 o=vec2(float(x),float(y)),d=o+g2(i+o)-f;float q=dot(d,d);if(q<a){b=a;a=q;}else if(q<b)b=q;}return sqrt(b)-sqrt(a);}`).replace('#include <color_fragment>',`#include <color_fragment>
      vec3 vd=normalize(vWP-cameraPosition);vec2 sl=vd.xz/max(.25,-vd.y);vec2 wp=vWP.xz+vec2(gn(vWP.xz*.7),gn(vWP.xz*.7+5.))*.8;vec3 ice=mix(vec3(.012,.050,.066),vec3(.055,.155,.180),gn(vWP.xz*.05+sl*.05));
      float c1=1.-smoothstep(.0,.028,crack(wp*.16)),c2=1.-smoothstep(.0,.05,crack((wp+sl*.35)*.42+3.)),c3=1.-smoothstep(.0,.06,crack((wp+sl*.9)*.27+9.));ice+=vec3(.36,.46,.50)*c1*.75+vec3(.16,.26,.30)*c2*.5*gn(wp*.2)+vec3(.05,.12,.15)*c3;
      float bub=smoothstep(.83,.90,gn((vWP.xz+sl*.5)*3.1))*smoothstep(.5,.7,gn(vWP.xz*.12));ice+=bub*.16;float dust=smoothstep(.50,.74,gn(vWP.xz*.11)*.6+gn(vWP.xz*vec2(.9,.35))*.4+smoothstep(.72,1.,vEdge)*.45);ice=mix(ice,vec3(.80,.85,.91),dust*.88);diffuseColor.rgb=ice;diffuseColor.a=1.-smoothstep(.93,1.03,vEdge);`).replace('#include <roughnessmap_fragment>','#include <roughnessmap_fragment>\nroughnessFactor=mix(roughnessFactor+c1*.3,.85,dust);');};m.customProgramCacheKey=()=>'mere-ice';const o=new THREE.Mesh(g,m);o.receiveShadow=true;return o;}
// ---- iron still running in its channels: a skin of slag breaking and closing over the bright, moving the way it was poured
export function molten(){const G=[];for(const {line,w} of MOLTEN){const P=[],U=[],I=[];let L=0;line.forEach(([x,z],i)=>{const p=line[Math.max(0,i-1)],q=line[Math.min(line.length-1,i+1)],d=Math.hypot(q[0]-p[0],q[1]-p[1]),nx=-(q[1]-p[1])/d,nz=(q[0]-p[0])/d;if(i)L+=Math.hypot(x-p[0],z-p[1]);const y=marchY(x,z)+.045;for(const s of [-1,1]){P.push(x+nx*s*w,y,z+nz*s*w);U.push(s,L);}if(i){const b=i*2;I.push(b-2,b-1,b,b,b-1,b+1);}});const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(P,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(U,2));g.setIndex(I);G.push(g);}
  const m=new THREE.ShaderMaterial({uniforms:{uClock:CLOCK},side:THREE.DoubleSide,transparent:true,depthWrite:false,vertexShader:'varying vec2 vU;varying vec3 vP;varying float vD;void main(){vU=uv;vP=position;vec4 q=modelViewMatrix*vec4(position,1.);vD=-q.z;gl_Position=projectionMatrix*q;}',
    fragmentShader:'uniform float uClock;varying vec2 vU;varying vec3 vP;varying float vD;\n'+N2+`void main(){float e=abs(vU.x);vec2 p=vP.xz*1.4;float f=gn(vec2(vU.x*1.6,vU.y*.8-uClock*.35)+gn(p*.7))*.6+gn(vec2(vU.x*4.,vU.y*2.4-uClock*.7))*.4;float skin=smoothstep(.42,.62,f+e*.30);vec3 c=mix(vec3(3.2,1.25,.22),vec3(.30,.035,.006),skin);c*=.85+.15*sin(uClock*2.+vU.y);float a=1.-smoothstep(.80,1.,e+(gn(p*2.)-.5)*.25);a*=exp(-vD*vD*2.6e-5);gl_FragColor=vec4(c,a);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}`});
  return G.map(g=>new THREE.Mesh(g,m));}
