// The cars he can buy (owner, 2026-12-24: "we need dealerships, real cars but chage them like gta, cars of all times"; "all types … put som
// ld  cool  ars  oo"). Our own shapes, makers and names, modelled in tools/vehicles/hero.py + hero_specs.py at showroom detail. This file:
// what each costs and how fast it is, the colours it comes in, and the model made ready to drive: painted, the wheels cut loose so they
// roll and steer, the lamps named the way his car's controls expect (carControls.js lampKit). Each is downloaded the first time it is seen.
import * as THREE from 'three';
import {HERO_GLB as SHOW_GLB} from './heroCatalog.js';import {VEH_GLB} from './vehicleCatalog.js';
import {HERO_CARS,WORK_CARS} from './heroList.js';
import {wearMat,darkInside} from './carWear.js';import {MOVES,rigSusp} from './crawler.js';
export {HERO_CARS};
const HERO_GLB={...SHOW_GLB};for(const id of Object.keys(WORK_CARS))if(VEH_GLB[id])HERO_GLB[id]=VEH_GLB[id];   // a cab or a van he took off the street is drawn with its street model
const LAMPS={lamp_head:'Headlight',lamp_tail:'Brakelight',lamp_amber:'Signallight'};
// one mesh cut in two or more by a rule on each triangle's middle point: pick(x,y,z) => a bucket's name
function split(o,pick){const g=o.geometry,P=g.attributes.position,ix=g.index,n=ix?ix.count:P.count,v=new THREE.Vector3(),by=new Map(),M=o.matrixWorld,C=[[0,0,0],[0,0,0],[0,0,0]];
  for(let i=0;i<n;i+=3){let x=0,y=0,z=0;const t=[];for(let j=0;j<3;j++){const q=ix?ix.getX(i+j):i+j;t.push(q);v.fromBufferAttribute(P,q).applyMatrix4(M);C[j]=[v.x,v.y,v.z];x+=v.x/3;y+=v.y/3;z+=v.z/3;}
    const k=pick(x,y,z,C);let a=by.get(k);if(!a)by.set(k,a=[]);a.push(t[0],t[1],t[2]);}
  return by;}
// the triangles of one bucket as their own small geometry, laid out about `at` in the car's own space
function cut(o,idx,at){const g=o.geometry,map=new Map(),order=[],I=[];for(const q of idx){let k=map.get(q);if(k===undefined){k=order.length;map.set(q,k);order.push(q);}I.push(k);}
  const out=new THREE.BufferGeometry(),v=new THREE.Vector3(),N=new THREE.Matrix3().getNormalMatrix(o.matrixWorld);
  for(const [name,a] of Object.entries(g.attributes)){const s=a.itemSize,arr=new Float32Array(order.length*s);
    order.forEach((q,i)=>{if(name==='position'){v.fromBufferAttribute(a,q).applyMatrix4(o.matrixWorld);if(at)v.sub(at);v.toArray(arr,i*3);}else if(name==='normal'){v.fromBufferAttribute(a,q).applyMatrix3(N).normalize();v.toArray(arr,i*3);}else for(let c=0;c<s;c++)arr[i*s+c]=a.getComponent(q,c);});
    out.setAttribute(name,new THREE.BufferAttribute(arr,s));}
  out.setIndex(I);return out;}
// what turns with the wheel: tyre, rim and brake whole; of the paint only a painted wheel (the fender's skin beside the tyre is body), of chrome and rubber what lies inside the tyre, of the black parts only the tread's blocks
const WHOLE=/^(tyre|whitewall|rim|brake|caliper|bike)/,ofWheel=(nm,k)=>WHOLE.test(nm)?k<1.012:nm==='paint_body'?k<.64:nm==='underbody'?k>.88&&k<1.004:k<.84;
// (a piece with a corner outside the tyre is body: the long pieces of a wheel arch lie in the tread's ring by their middle, and swung round with the wheel like a black spike)
const inWheel=(W,x,y,z,nm='tyre',C=null)=>{for(const w of W)if((!C||C.every(c=>Math.hypot(c[1]-w.y,c[2]-w.z)<w.r*1.03))&&ofWheel(nm,Math.hypot(y-w.y,z-w.z)/w.r)&&Math.abs(Math.abs(x)-w.x)<w.hw)return w.n+(x>0?'L':'R');return '';};
// a loaded car, ready to draw: {root}. Nose +z, wheels on the ground, its real size
// a plain cap over the middle of the wheel where a model came with a real maker's mark on its steering wheel (our own cars only): [x, y, z, radius, how far it leans]
const HUB={h_senator:[.36,.869,.4425,.034,.51],h_mako:[.427,.773,.2235,.033,.34]};   // (the raised marks go in plainMarks.js)
function plainHub(root,id,list){const h=HUB[id];if(h){const o=list.find(o=>/^cabin_dark/.test(o.material.name||''));if(o){const [x,y,z,r,t]=h,g=new THREE.CylinderGeometry(r*.93,r,.004,40);g.rotateX(-Math.PI/2+t);const q=new THREE.Mesh(g,o.material);q.position.set(x,y,z);q.name='cabin_hub';q.receiveShadow=true;root.add(q);}}}
const BIKE_ROLL=/^(tyre|bike_rim|brake_disc|whitewall)$/;   // on a bike only these turn: fork, chain and calipers sit inside the same circle
export function fitHero(scene,id){const d=HERO_GLB[id],bike=!!(HERO_CARS[id]||{}).bike,root=new THREE.Group();scene.updateMatrixWorld(true);
  const W=d.axles.map(([y,z,r,x,hw],i)=>({n:i?'WheelRear':'WheelFront',y,z,r,x,hw:hw+.05})),wheel={};
  for(const w of W)for(const s of ['L','R']){const g=new THREE.Group();g.name=w.n+s;g.position.set(s==='L'?w.x:-w.x,w.y,w.z);root.add(g);wheel[w.n+s]=g;}
  const list=[];scene.traverse(o=>{if(o.isMesh)list.push(o);});plainHub(root,id,list);const susp=list.some(o=>MOVES.test(o.material.name||''))?rigSusp(root,W):null;
  // the trunk lid is a piece of its own, hung on its front edge
  for(const o of list)if((o.material.name||'')==='paint_lid'){const b=new THREE.Box3().setFromObject(o,true),at=new THREE.Vector3(0,b.max.y,b.max.z),g=new THREE.Group();g.name='TrunkLid';g.position.copy(at);root.add(g);
    const N=(o.geometry.index||o.geometry.attributes.position).count,q=new THREE.Mesh(cut(o,Array.from({length:N},(_,i)=>o.geometry.index?o.geometry.index.getX(i):i),at),o.material);o.material.name='PaintLid';q.name='lid';q.castShadow=q.receiveShadow=true;g.add(q);o.userData.hung=true;}
  for(const o of list){if(o.userData.hung){o.geometry.dispose();continue;}const nm=o.material.name||'',m=nm==='paint_body'?wearMat(o.material,id,d.axles):o.material,lamp=LAMPS[nm];
    if(susp&&MOVES.test(nm)){const at=new Map();for(const [n,idx] of split(o,(x,y,z)=>{const g=susp(nm,x,y,z);at.set(g.name,g);return g.name;})){const g=at.get(n),q=new THREE.Mesh(cut(o,idx,g.position),m);q.name=nm;q.castShadow=q.receiveShadow=true;g.add(q);}o.geometry.dispose();continue;}
    if(lamp)m.name=lamp;if(nm==='paint_body')m.name='Paint';
    // both faces are drawn: a wheel arch, the inside of a rim or a tail pipe is only its back from outside, and one-sided it was a hole you saw the road through
    if(!/^(glass|lens)/.test(nm)){m.side=THREE.DoubleSide;m.shadowSide=THREE.BackSide;}if((nm==='paint_body'||nm==='paint_lid')&&id!=='h_eldora'||nm==='chrome'&&id==='h_civitas')darkInside(m);   // (the convertible's fins have their edge inside out and no cabin behind glass; the compact's tail lamp bowls show through its side windows)
    if(nm==='glass_hero'){m.transparent=true;m.depthWrite=false;m.side=THREE.DoubleSide;}
    const add=(to,geo,name)=>{const q=new THREE.Mesh(geo,m);q.name=name;q.castShadow=nm!=='glass_hero';q.receiveShadow=true;to.add(q);};
    for(const [k,idx] of split(o,(x,y,z,C)=>bike?(BIKE_ROLL.test(nm)?inWheel(W,x,y,z):''):/^(glass|lens|lamp)/.test(nm)?'':inWheel(W,x,y,z,nm,C)))
      if(k)add(wheel[k],cut(o,idx,wheel[k].position),nm==='caliper'?'BrakePad-'+nm:nm);else add(root,cut(o,idx,null),nm);
    o.geometry.dispose();}
  root.updateMatrixWorld(true);return root;}
const protos={};
export function heroProto(id,load){if(!protos[id])protos[id]=load(HERO_GLB[id].url).then(g=>fitHero(g.scene||g,id)).catch(e=>{delete protos[id];throw e;});return protos[id];}
// his first car keeps its id in every save (sedan); this is what it looks like and how fast it goes (owner, 2026-12-27; CARS.md). His alone: anybody else's sedan, and one
// stolen off the street, is the plain one (owner, 2026-12-28)
export const FIRST_SPEED=94.77;
export const firstCar=(rec,who)=>!!rec&&rec.model==='sedan'&&who==='tarell'&&!rec.hot&&!!HERO_GLB.h_supercar;
export const bodyOf=(rec,who)=>firstCar(rec,who)?'h_supercar':rec.model;
export const heroLod=id=>HERO_GLB[id]&&HERO_GLB[id].lod;
export const heroSize=id=>HERO_GLB[id]&&HERO_GLB[id].size;
