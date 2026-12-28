// The downtown facade kit (tools/city/facade_kit2.py, Blender): real modelled facade bays (windows in deep reveals with frames, sashes and
// sills, eyebrow ledges, balconies, cast-iron and stone shopfronts, curtain-wall mullions, cornices) in four styles: deco, brick, modern, glass.
// Every tower's walls are the "skin" (windows.js): the same bays, photographed, on four quads a building, drawn at any distance. Inside
// the circle round him (centre.js) the real pieces, every edge chamfered, stand in for the skin's lower floors, one InstancedMesh per piece per material per building
// (so a building behind the camera is culled whole); outside it the skin alone.
import * as THREE from 'three';
import {gltfLoader} from './gltf.js';
import {manager as mgr} from './stream.js';
import {share} from './matCache.js';
import {Batch} from './util.js';
import {behindFront} from './realStreet.js';import {edgeOf,inCircle,gapY} from './centre.js';import {leave,stay,waited} from './levels.js';
import {shopOf,shopsOn,signAt,signGeo,signMat} from './shopSigns.js';
import {LAYER,skin,setNear,roomPane,coatPane,shopPane,wallNo} from './windows.js';
export const KIT_URL='assets/models/city/facade_kit2.glb';
export const BAY=3.0,FLOOR=3.6,OUT=.36;   // the kit's back (wall depth 0.3) stands 6 cm proud of the building's core
export const KIT_FLOORS={glass:5,deco:8,brick:8,modern:8};   // modelled floors; above them the skin goes on in the same plane
export const STYLES=['deco','brick','modern','glass'];
// the bay designs per style: each building picks its own mix, so no two streets repeat one window (windows.js skin() does the same sum)
export const VARIANTS={deco:{shop:['deco_shop','deco_awning'],bay:['deco_bay','deco_balcony','deco_port']},
  brick:{shop:['brick_shop','brick_awning'],bay:['brick_bay','brick_arch','brick_ac']},
  modern:{shop:['modern_shop'],bay:['modern_bay','modern_balcony']},glass:{shop:['glass_shop'],bay:['glass_bay']}};
const hashXZ=(x,z)=>{let h=Math.imul(Math.round(x*10)|0,73856093)^Math.imul(Math.round(z*10)|0,19349663);h=Math.imul(h^h>>>13,1274126177);return (h^h>>>16)>>>0;};
// which piece goes at floor f, bay i of a building with seed h: one shop design per building; the upper floors are plain,
// alternate in a checker, go floor by floor (balcony floors), or put the feature bays at the ends
export function pieceFor(st,kind,f,i,n,h){const V=VARIANTS[st]||{shop:[st+'_shop'],bay:[st+'_bay']};
  if(kind==='shop')return V.shop[h%V.shop.length];const B=V.bay,L=B.length;if(L<2)return B[0];
  switch((h>>>4)%4){case 0:return B[0];case 1:return B[(i+f)%L];case 2:return B[(f+(h>>>8))%L];
    default:return (i===0||i===n-1)?B[1+((h>>>8)%(L-1))]:B[0];}}
const PAINT=n=>{n=(n||'').toLowerCase();return n==='kit_fin'||n==='kit_spandrel'?'trim':n.startsWith('paint_wall')?'wall':n.startsWith('paint_accent')?'acc':n.startsWith('paint_trim')?'trim':null;};
// The curtain walls' metal is painted, as it is on real ones: charcoal, bronze, champagne or black by building. Bare polished metal gave back nothing but the
// open sky, so every such building was bright blue (2026-12-25). What little it does mirror is a street, dimmer and greyer than the sky
function frame(m){if(!m||m.userData.street||!/^kit_(fin|alu|bronze|spandrel)$/.test(m.name||''))return m;m.userData.street=true;
  if(m.name==='kit_spandrel'){m.color.setRGB(.30,.31,.32);m.roughness=.22;}else{m.metalness=m.name==='kit_bronze'?.55:.22;if(m.name==='kit_alu')m.color.setRGB(.62,.62,.62);}
  const old=m.onBeforeCompile,key=m.customProgramCacheKey();m.onBeforeCompile=(s,r)=>{old.call(m,s,r);s.fragmentShader=s.fragmentShader.replace('#include <lights_fragment_end>','#include <lights_fragment_end>\nreflectedLight.indirectSpecular=mix(vec3(dot(reflectedLight.indirectSpecular,vec3(.3,.59,.11))),reflectedLight.indirectSpecular,.3)*.6;');};
  m.customProgramCacheKey=()=>key+'st';m.needsUpdate=true;return m;}
// The stone's photo is one stained slab, and it came again on every storey: big dark blotches up a whole tower (2026-12-25). Its large stains are evened out against
// a blurred copy of itself, its grain kept, and it is the pale limestone those buildings are painted as
const stone=m=>m&&m.name==='paint_wall_stone'?even(m,1.75):m;
export function even(m,gain=1,keep=.15){if(!m||m.userData.even||!m.map)return m;m.userData.even=true;const old=m.onBeforeCompile,key=m.customProgramCacheKey();
  m.onBeforeCompile=(s,r)=>{old.call(m,s,r);s.fragmentShader=s.fragmentShader.replace('#include <map_fragment>',`#include <map_fragment>
{float L=log2(float(textureSize(map,0).x));vec3 b=textureLod(map,vMapUv,max(L-3.,0.)).rgb,a=textureLod(map,vMapUv,L).rgb;diffuseColor.rgb*=mix(vec3(1.),a/max(b,vec3(.02)),${(1-keep).toFixed(2)});diffuseColor.rgb=mix(vec3(dot(diffuseColor.rgb,vec3(.3,.59,.11))),diffuseColor.rgb,.7)*${gain.toFixed(2)}*vec3(1.07,1.,.89);}`);};
  m.customProgramCacheKey=()=>key+'even'+gain+keep;m.needsUpdate=true;return m;}
let kitP=null;
// name -> [{geo, mat, key}]
export function loadKit(){return kitP||(kitP=gltfLoader(mgr).loadAsync(KIT_URL).then(g=>{const out={};g.scene.updateMatrixWorld(true);
  g.scene.traverse(o=>{if(!o.isMesh)return;let n=o;while(n.parent&&n.parent!==g.scene)n=n.parent;const name=n.name||o.name;
    const geo=o.geometry,local=o.matrixWorld.clone();   // kept quantized; the node matrix goes into each instance
    for(const m of [].concat(o.material))if(m.map)m.map.colorSpace=THREE.SRGBColorSpace;
    const nm=o.material.name||'',pane=/^kit_(room|shop)/.exec(nm),mat=pane?(pane[1]==='shop'?shopPane():name.startsWith('glass')?coatPane():roomPane()):stone(frame(share(o.material)));(out[name]||(out[name]=[])).push({geo,mat,local,key:PAINT(nm),pane:!!pane});});
  return out;}));}

// a building's walls, tier by tier: which floors each shows and its four faces walked with the outside on their +z side
const FACES=(a0,b0,a1,b1)=>[[[a0,b1],[a1,b1],0],[[a1,b1],[a1,b0],Math.PI/2],[[a1,b0],[a0,b0],Math.PI],[[a0,b0],[a0,b1],-Math.PI/2]];
function floors(tiers,ti){const [a0,b0,a1,b1,h]=tiers[ti],nf=Math.max(1,Math.round(h/FLOOR)),sy=h/(nf*FLOOR),q=tiers[ti-1],on=q&&a0>=q[0]-.01&&b0>=q[1]-.01&&a1<=q[2]+.01&&b1<=q[3]+.01;   // stands on the tier below it, or beside it (an L)
  return {nf,sy,f0:on?Math.min(nf,Math.ceil(q[4]/(FLOOR*sy)-1e-6)):0,base:!on};}
const bays=L=>{const inner=L-.6,n=Math.max(1,Math.round(inner/BAY));return [n,inner/n];};
const turn=job=>{const p0=job.xf(0,0),px=job.xf(1,0);return Math.atan2(-(px[1]-p0[1]),px[0]-p0[0]);};   // lot x axis in world
const seedOf=job=>job.seed!=null?job.seed:hashXZ(...job.xf(0,0));
// The pieces of one building. job: {style, tiers:[[a0,b0,a1,b1,h]...] in the lot's frame, xf(x,z)->[x,z] the lot transform,
// pal:{wall,acc,trim} colours}. Returns {piece: [Matrix4...]} in world space, each with .bay = the number its window's room is drawn from.
export function layout(job,fine=true){const out={},st=job.style,yaw=turn(job),seed=seedOf(job),no=job.no||0;
  const add=(k,m,bay)=>{const e=m.elements;if(behindFront(e[12],e[13],e[14]))return;m.bay=bay;(out[k]||(out[k]=[])).push(m);};
  const M=(x,y,z,face,sx,sy)=>{// a piece at lot-frame (x,z) on a face whose outward normal is `face` (radians in the lot frame)
    const [wx,wz]=job.xf(x,z),q=new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0,1,0),yaw+face);
    return new THREE.Matrix4().compose(new THREE.Vector3(wx,y,wz),q,new THREE.Vector3(sx,sy,1));};
  const signs=[];Object.defineProperty(out,'signs',{value:signs});   // (not a piece: shopSigns.js)
  job.tiers.forEach(([a0,b0,a1,b1],ti)=>{const {nf,sy,f0,base}=floors(job.tiers,ti),f1=Math.min(nf,KIT_FLOORS[st]||6);
    for(const [s,e,ang] of FACES(a0,b0,a1,b1)){if(ang===Math.PI)continue;   // the back wall faces the lot behind
      const L=Math.hypot(e[0]-s[0],e[1]-s[1]);if(L<2)continue;const dx=(e[0]-s[0])/L,dz=(e[1]-s[1])/L,nx=Math.sin(ang),nz=Math.cos(ang),[n,bw]=bays(L),sx=bw/BAY;
      const wn=wallNo(Math.sin(yaw+ang),Math.cos(yaw+ang))*64,at=t=>[s[0]+dx*t+nx*OUT,s[1]+dz*t+nz*OUT];
      for(let f=f0;f<f1;f++){const y=f*FLOOR*sy,kind=f===0&&base?'shop':'bay',lo=fine?'':'_lo';
        for(let i=0;i<n;i++){const [x,z]=at(.3+bw*(i+.5));if(kind==='shop'&&ang===0&&job.front&&x+bw/2>job.front[0]&&x-bw/2<job.front[1])continue;   // a modelled entrance stands here (fronts.js)
          add(pieceFor(st,kind,f,i,n,seed)+lo,M(x,y,z,ang,sx,sy),[i+wn,f,no]);}
        if(kind==='shop'){const gone=i=>{const [x]=at(.3+bw*(i+.5));return ang===0&&job.front&&x+bw/2>job.front[0]&&x-bw/2<job.front[1];},sp=pieceFor(st,'shop',0,0,n,seed);
          for(const r of shopsOn(n,wn,i=>!gone(i))){const d=r.a+(r.b-r.a>1?1:0),[x,z]=at(.3+bw*(d+.5)),k=shopOf(r.id,no),c=.3+bw*((r.a+r.b)/2+.5),[X,Z]=at(c);
            add(`${st}_door${lo}`,M(x,y,z,ang,1,sy),[d+wn,0,no]);if(!behindFront(...(q=>[q[0],1,q[1]])(job.xf(X,Z))))signs.push({m:M(X,y,Z,ang,1,sy),w:Math.min(3.1,(r.b-r.a+1)*bw-.5),k,v:(no*5+r.id)&3,at:signAt(st,sp)});}}
        for(const t of [0,L]){const [x,z]=at(t);add(`${st}_corner${lo}`,M(x,y,z,ang,1,sy));}}
      if(!job.noTop){const y=nf*FLOOR*sy;for(let i=0;i<n;i++){const [x,z]=at(.3+bw*(i+.5));add(`${st}_cornice${fine?'':'_lo'}`,M(x,y,z,ang,sx,1));}}}});
  return out;}

// Every tower's walls (skin), its core (casts the shadow, and is the dark behind the pieces) and the back of its parapet
export function towerSkins(jobs){const P=[],N=[],U=[],C=[],S=[],F=[],A=[],T=[],I=[],core=new Batch(),cap=new Batch(),dark=new THREE.Color(.05,.05,.055),W=new THREE.Color(1,1,1);let count=0;
  for(const job of jobs){const st=job.style,V=VARIANTS[st],seed=seedOf(job),yaw=turn(job),no=job.no,h8=(seed>>>8)%6,pal=job.pal||{};count++;
    const shop=LAYER[V.shop[seed%V.shop.length]],bay=LAYER[V.bay[0]],nb=V.bay.length,mode=(seed>>>4)%4;
    const wall=pal.wall||W,acc=pal.acc||W,trim=pal.trim||W;
    job.tiers.forEach(([a0,b0,a1,b1],ti)=>{const {nf,sy,f0,base}=floors(job.tiers,ti),H=nf*FLOOR*sy;
      for(const [s,e,ang] of FACES(a0,b0,a1,b1)){const L=Math.hypot(e[0]-s[0],e[1]-s[1]);if(L<.5)continue;const dx=(e[0]-s[0])/L,dz=(e[1]-s[1])/L,nx=Math.sin(ang),nz=Math.cos(ang),wx=Math.sin(yaw+ang),wz=Math.cos(yaw+ang),[n]=bays(L),near=ang===Math.PI||L<2?0:1;
        const pt=(t,o)=>job.xf(s[0]+dx*t+nx*o,s[1]+dz*t+nz*o);
        const q=(t0,t1,y0,y1,u0,u1,v0,v1,aS,nr=near,o=OUT)=>{const k=P.length/3,a=pt(t0,o),b=pt(t1,o);P.push(a[0],y0,a[1],b[0],y0,b[1],b[0],y1,b[1],a[0],y1,a[1]);U.push(u0,v0,u1,v0,u1,v1,u0,v1);
          for(let j=0;j<4;j++){N.push(wx,0,wz);C.push(wall.r,wall.g,wall.b);A.push(acc.r,acc.g,acc.b);T.push(trim.r,trim.g,trim.b);S.push(...aS);F.push(h8,n,no,nr);}I.push(k,k+1,k+2,k,k+2,k+3);};
        const body=[base?shop:-1,bay,nb,mode],cor=[-1,LAYER[st+'_corner'],1,0],y0=f0*FLOOR*sy,e_=1e-3;let lo=f0,yl=y0;
        if(base&&ang===0&&job.front){const [fa,fb]=job.front,u=x=>Math.min(n,Math.max(0,(x-a0-.3)/((L-.6)/n))),ua=Math.floor(u(fa)),ub=Math.ceil(u(fb)),t=k=>.3+k*(L-.6)/n,h=FLOOR*sy;   // his doors: the wall there stands back, as it did
          if(ua>0)q(.3,t(ua),0,h,0,ua,0,1-e_,body);if(ub<n)q(t(ub),L-.3,0,h,ub,n,0,1-e_,body);q(t(ua),t(ub),0,h,ua,ub,0,1-e_,body,0,.01);lo=1;yl=h;}
        if(nf>lo)q(.3,L-.3,yl,H,0,n,lo,nf,body);
        if(nf>f0){q(-OUT,.3,y0,H,0,1,f0,nf,cor);q(L-.3,L+OUT,y0,H,0,1,f0,nf,cor);
          const a=pt(0,0),b=pt(L,0);core.quad([a[0],y0,a[1]],[b[0],y0,b[1]],[b[0],H,b[1]],[a[0],H,a[1]],wx,0,wz,0,0,1,1,dark);}
        if(!job.noTop){const c=1.2,tc=(st==='brick'||st==='glass'?trim:wall).clone().multiplyScalar(.62);q(-OUT,L+OUT,H,H+c,0,n,0,c/FLOOR,[-1,LAYER[st+'_cornice'],1,0]);
          const a=pt(-OUT,OUT),b=pt(L+OUT,OUT),g=pt(-OUT,-.3),d=pt(L+OUT,-.3);cap.quad([a[0],H+c,a[1]],[b[0],H+c,b[1]],[d[0],H+c,d[1]],[g[0],H+c,g[1]],0,1,0,0,0,1,1,tc);
          cap.quad([d[0],H-.05,d[1]],[g[0],H-.05,g[1]],[g[0],H+c,g[1]],[d[0],H+c,d[1]],-wx,0,-wz,0,0,1,1,tc);}
        else{const a=pt(-OUT,OUT),b=pt(L+OUT,OUT),g=pt(-OUT,-.1),d=pt(L+OUT,-.1);cap.quad([a[0],H,a[1]],[b[0],H,b[1]],[d[0],H,d[1]],[g[0],H,g[1]],0,1,0,0,0,1,1,dark);}
      }});}
  const g=new THREE.BufferGeometry(),set=(k,a,n)=>g.setAttribute(k,new THREE.Float32BufferAttribute(a,n));set('position',P,3);set('normal',N,3);set('uv',U,2);set('color',C,3);set('aS',S,4);set('aF',F,4);set('aAcc',A,3);set('aTrim',T,3);g.setIndex(I);g.computeBoundingSphere();
  return {geo:g,mat:skin(),core,cap,count};}

const WHITE=new THREE.Color(1,1,1),BC=new THREE.Color();
export class FacadeKit{
  constructor(parent,jobs,{shadows=true,area='city'}={}){this.group=new THREE.Group();this.group.name='facade-kit';this.group.userData.areaFixed=area;parent.add(this.group);
    this.jobs=jobs;this.shadows=shadows;this.kit=null;this.built=new Map();this.cam=null;
    for(const j of jobs){let x=0,z=0,n=0;for(const [a0,b0,a1,b1] of j.tiers.slice(0,1)){for(const [px,pz] of [[a0,b0],[a1,b1]]){const w=j.xf(px,pz);x+=w[0];z+=w[1];n++;}}
      j.cx=x/n;j.cz=z/n;const t=j.tiers[0];j.w=t[2]-t[0];j.d=t[3]-t[1];j.yaw=turn(j);j.top=Math.max(...j.tiers.map(t=>t[4]||0));}
    this.ready=loadKit().then(k=>{this.kit=k;if(this.cam)this.update(...this.cam,true);}).catch(e=>{console.warn('facade kit',e&&e.message);});}
  // nearest to him first, for as long as a picture can spare (called every picture): standing a building's pieces up takes a few milliseconds
  update(cx,cz,force){this.cam=[cx,cz];if(!this.kit)return;const L=[];
    for(const j of this.jobs){const e=edgeOf(cx,cz,j.cx,j.cz,j.yaw,j.w,j.d),on=this.built.get(j),i=inCircle(Math.hypot(e,gapY(null,j.top)),!!on);waited(j,i,!!on,'facade',j.style);if(i){if(on)stay(j);else L.push([e,j]);}else if(on)leave(j,()=>this.drop(j));}
    if(!L.length)return;L.sort((a,b)=>a[0]-b[0]);const t0=performance.now();for(const [,j] of L){this.build(j,true);if(!force&&performance.now()-t0>3)break;}}
  build(j,fine){const old=this.built.get(j);const g=new THREE.Group();g.name='kit-building';g.userData.areaFixed=this.group.userData.areaFixed;const L=layout(j,fine);
    for(const [piece,ms] of Object.entries(L)){const parts=this.kit[piece];if(!parts)continue;
      for(const p of parts){const im=new THREE.InstancedMesh(p.geo,p.mat,ms.length);im.name=piece;im.castShadow=this.shadows&&!p.pane;im.receiveShadow=true;im.userData.areaFixed=g.userData.areaFixed;
        const c=p.key&&j.pal[p.key]?j.pal[p.key]:WHITE;const T=new THREE.Matrix4();ms.forEach((m,i)=>{im.setMatrixAt(i,T.multiplyMatrices(m,p.local));im.setColorAt(i,p.pane&&m.bay?BC.setRGB(...m.bay):c);});im.computeBoundingSphere();g.add(im);}}
    if(L.signs.length){const m=new THREE.Mesh(signGeo(L.signs),signMat());m.name='shop-signs';m.castShadow=this.shadows;m.receiveShadow=true;m.userData.own=true;m.userData.areaFixed=g.userData.areaFixed;g.add(m);}
    this.group.add(g);if(old){old.g.removeFromParent();this.free(old.g);}
    this.built.set(j,{g,fine});setNear(j.no,KIT_FLOORS[j.style]||6);}
  free(g){for(const m of g.children)if(m.userData.own)m.geometry.dispose();else m.dispose();}
  drop(j){const o=this.built.get(j);if(!o)return;o.g.removeFromParent();this.free(o.g);this.built.delete(j);setNear(j.no,0);}
  // which designs the whole of downtown uses (every building's layout, built or not)
  variety(){const used={};for(const j of this.jobs)for(const [k,ms] of Object.entries(layout(j)))used[k]=(used[k]||0)+ms.length;return used;}
  stats(){let inst=0,meshes=0,tris=0;for(const o of this.built.values())for(const m of o.g.children){meshes++;inst+=m.count||1;tris+=(m.count||1)*(m.geometry.index?m.geometry.index.count:m.geometry.attributes.position.count)/3;}return {jobs:this.jobs.length,built:this.built.size,meshes,inst,tris};}
}
