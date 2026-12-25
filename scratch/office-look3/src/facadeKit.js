// The downtown facade kit (tools/city/facade_kit.py, Blender): real modelled facade bays (windows with frames, sashes and sills,
// eyebrow ledges, cast-iron storefronts, curtain-wall mullions, fluted fins, cornices) in four styles: deco, brick, modern, glass.
// world.js still draws every downtown building as a photo-textured box (that is what is seen from afar). Within NEAR metres of
// the camera a building is dressed with the kit: each face gets a storefront floor, floors of bays, corner strips and a cornice,
// one InstancedMesh per piece per material per building (so a building behind the camera is culled whole). The kit sits a few
// centimetres in front of the box, so the box is never seen through it. Over KIT_FLOORS floors a tall tower goes on as its photo
// facade above a kit cornice, which reads as a podium.
import * as THREE from 'three';
import {gltfLoader} from './gltf.js';
import {manager as mgr} from './stream.js';
import {share} from './matCache.js';
import {behindFront} from './realStreet.js';
export const KIT_URL='assets/models/city/facade_kit.glb';
export const BAY=3.0,FLOOR=3.6,NEAR=55,HYST=10,OUT=.36;   // the kit's back (wall depth 0.3) stands 6 cm proud of the building box, so the box never shows through
// modelled floors per style: a glass tower's curtain wall reads well as its photo facade, so the kit gives it its street-level
// storefronts and a podium cornice; masonry styles get their first six floors modelled (what is seen from the street)
export const KIT_FLOORS={glass:1,deco:6,brick:6,modern:6};
export const STYLES=['deco','brick','modern','glass'];
// the bay designs per style (facade_kit.py): each building picks its own mix, so no two streets repeat one window
export const VARIANTS={deco:{shop:['deco_shop','deco_awning'],bay:['deco_bay','deco_balcony','deco_port']},
  brick:{shop:['brick_shop','brick_awning'],bay:['brick_bay','brick_arch']},
  modern:{shop:['modern_shop'],bay:['modern_bay','modern_balcony']},glass:{shop:['glass_shop'],bay:['glass_bay']}};
const hashXZ=(x,z)=>{let h=Math.imul(Math.round(x*10)|0,73856093)^Math.imul(Math.round(z*10)|0,19349663);h=Math.imul(h^h>>>13,1274126177);return (h^h>>>16)>>>0;};
// which piece goes at floor f, bay i of a building with seed h: one shop design per building; the upper floors are plain,
// alternate in a checker, go floor by floor (balcony floors), or put the feature bays at the ends
export function pieceFor(st,kind,f,i,n,h){const V=VARIANTS[st]||{shop:[st+'_shop'],bay:[st+'_bay']};
  if(kind==='shop')return V.shop[h%V.shop.length];const B=V.bay,L=B.length;if(L<2)return B[0];
  switch((h>>>4)%4){case 0:return B[0];case 1:return B[(i+f)%L];case 2:return B[(f+(h>>>8))%L];
    default:return (i===0||i===n-1)?B[1+((h>>>8)%(L-1))]:B[0];}}
const PAINT=n=>{n=(n||'').toLowerCase();return n.startsWith('paint_wall')?'wall':n.startsWith('paint_accent')?'acc':n.startsWith('paint_trim')?'trim':null;};
let kitP=null;
// name -> [{geo, mat, key}]
export function loadKit(){return kitP||(kitP=gltfLoader(mgr).loadAsync(KIT_URL).then(g=>{const out={};g.scene.updateMatrixWorld(true);
  g.scene.traverse(o=>{if(!o.isMesh)return;let n=o;while(n.parent&&n.parent!==g.scene)n=n.parent;const name=n.name||o.name;
    const geo=o.geometry,local=o.matrixWorld.clone();   // kept quantized; the node matrix goes into each instance
    for(const m of [].concat(o.material))if(m.map)m.map.colorSpace=THREE.SRGBColorSpace;
    const mat=share(o.material);(out[name]||(out[name]=[])).push({geo,mat,local,key:PAINT(mat.name)});});
  return out;}));}

// The pieces of one building. job: {style, tiers:[[a0,b0,a1,b1,h]...] in the lot's frame, xf(x,z)->[x,z] the lot transform,
// pal:{wall,acc,trim} colours}. Returns {piece: [Matrix4...]} in world space.
export function layout(job){const out={},add=(k,m)=>{const e=m.elements;if(!behindFront(e[12],e[13],e[14]))(out[k]||(out[k]=[])).push(m);};const st=job.style;
  const p0=job.xf(0,0),px=job.xf(1,0),ex=[px[0]-p0[0],px[1]-p0[1]];const yaw=Math.atan2(-ex[1],ex[0]);   // lot x axis in world
  const M=(x,y,z,face,sx,sy)=>{// a piece at lot-frame (x,z) on a face whose outward normal is `face` (radians in the lot frame)
    const [wx,wz]=job.xf(x,z),q=new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0,1,0),yaw+face);
    return new THREE.Matrix4().compose(new THREE.Vector3(wx,y,wz),q,new THREE.Vector3(sx,sy,1));};
  let below=0;const seed=job.seed!=null?job.seed:hashXZ(p0[0],p0[1]);
  job.tiers.forEach(([a0,b0,a1,b1,h],ti)=>{const nf=Math.max(1,Math.round(h/FLOOR)),sy=h/(nf*FLOOR),f0=ti===0?0:Math.min(nf,Math.ceil(below/(FLOOR*sy)-1e-6)),f1=Math.min(nf,KIT_FLOORS[st]||6);
    // faces: [start corner, end corner, outward angle] walking each wall with the outside on its +z side (piece frame: +z out, +x along)
    const faces=[[[a0,b1],[a1,b1],0],[[a1,b1],[a1,b0],Math.PI/2],[[a1,b0],[a0,b0],Math.PI],[[a0,b0],[a0,b1],-Math.PI/2]];
    for(const [s,e,ang] of faces){if(ang===Math.PI)continue;   // the back wall faces the lot behind
      const L=Math.hypot(e[0]-s[0],e[1]-s[1]);if(L<2)continue;const dx=(e[0]-s[0])/L,dz=(e[1]-s[1])/L,nx=Math.sin(ang),nz=Math.cos(ang);
      const inner=L-.6,n=Math.max(1,Math.round(inner/BAY)),bw=inner/n,sx=bw/BAY;
      const at=(t,f)=>[s[0]+dx*t+nx*OUT,s[1]+dz*t+nz*OUT,f];
      for(let f=f0;f<f1;f++){const y=f*FLOOR*sy,kind=f===0&&ti===0?'shop':'bay';
        for(let i=0;i<n;i++){const [x,z]=at(.3+bw*(i+.5));if(kind==='shop'&&ang===0&&job.front&&x+bw/2>job.front[0]&&x-bw/2<job.front[1])continue;   // a modelled entrance stands here (fronts.js)
          add(pieceFor(st,kind,f,i,n,seed),M(x,y,z,ang,sx,sy));}
        for(const t of [0,L]){const [x,z]=at(t);add(`${st}_corner`,M(x,y,z,ang,1,sy));}}
      if(f1>f0){const y=f1*FLOOR*sy;for(let i=0;i<n;i++){const [x,z]=at(.3+bw*(i+.5));add(`${st}_cornice`,M(x,y,z,ang,sx,1));}}}
    below=h;});
  return out;}

const WHITE=new THREE.Color(1,1,1);
export class FacadeKit{
  constructor(parent,jobs,{shadows=true,area='city'}={}){this.group=new THREE.Group();this.group.name='facade-kit';this.group.userData.areaFixed=area;parent.add(this.group);
    this.jobs=jobs;this.shadows=shadows;this.kit=null;this.built=new Map();this.cam=null;
    for(const j of jobs){let x=0,z=0,n=0;for(const [a0,b0,a1,b1] of j.tiers.slice(0,1)){for(const [px,pz] of [[a0,b0],[a1,b1]]){const w=j.xf(px,pz);x+=w[0];z+=w[1];n++;}}
      j.cx=x/n;j.cz=z/n;const t=j.tiers[0];j.r=Math.hypot(t[2]-t[0],t[3]-t[1])/2;}
    this.ready=loadKit().then(k=>{this.kit=k;if(this.cam)this.update(...this.cam,true);}).catch(e=>{console.warn('facade kit',e&&e.message);});}
  update(cx,cz,force){this.cam=[cx,cz];if(!this.kit)return;
    for(const j of this.jobs){const d=Math.hypot(j.cx-cx,j.cz-cz)-j.r,on=this.built.has(j);
      if(!on&&d<NEAR)this.build(j);else if(on&&d>NEAR+HYST)this.drop(j);}}
  build(j){const g=new THREE.Group();g.name='kit-building';g.userData.areaFixed=this.group.userData.areaFixed;const L=layout(j);
    for(const [piece,ms] of Object.entries(L)){const parts=this.kit[piece];if(!parts)continue;
      for(const p of parts){const im=new THREE.InstancedMesh(p.geo,p.mat,ms.length);im.name=piece;im.castShadow=this.shadows;im.receiveShadow=true;im.userData.areaFixed=g.userData.areaFixed;
        const c=p.key&&j.pal[p.key]?j.pal[p.key]:WHITE;const T=new THREE.Matrix4();ms.forEach((m,i)=>{im.setMatrixAt(i,T.multiplyMatrices(m,p.local));im.setColorAt(i,c);});im.computeBoundingSphere();g.add(im);}}
    this.group.add(g);this.built.set(j,g);}
  drop(j){const g=this.built.get(j);if(!g)return;g.removeFromParent();for(const m of g.children)m.dispose();this.built.delete(j);}
  // which designs the whole of downtown uses (every building's layout, built or not)
  variety(){const used={};for(const j of this.jobs)for(const [k,ms] of Object.entries(layout(j)))used[k]=(used[k]||0)+ms.length;return used;}
  stats(){let inst=0,meshes=0;for(const g of this.built.values())for(const m of g.children){meshes++;inst+=m.count;}return {jobs:this.jobs.length,built:this.built.size,meshes,inst};}
}
