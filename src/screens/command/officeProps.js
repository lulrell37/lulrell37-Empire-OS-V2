// Real 3D furniture / props for THE OFFICE (Poly Haven CC0 models, see
// assets/models/LICENSE.md) that replace the hand-coded box desks and chairs.
// Pure three.js after the loader: `dressRoom` takes already-loaded GLTF scenes,
// so this file's logic runs in the Node/Chrome preview with no Expo imports
// (the loader lives in officePropsLoader.js).
import*as THREE from 'three';
import{getPersona}from '../../personas/personas';
import{ROOM,ZONES}from './officeLayout';
import{CEIL_H,DESK_W,DESK_D}from './officeRoom';
import{buildExecutiveDesk,EXEC_TOP_Y}from './officeExec';
import{chairPose,laptopYaw}from './officeSeat';

// name -> target size (and `cut`: tiny props vanish at that distance) in metres (the longest horizontal side is scaled to
// `w`; height follows) and a yaw so each model's front faces +Z.
export const PROP_SPECS={
  desk:{file:'metal_office_desk',w:2.0,yaw:0},
  chair:{file:'modern_arm_chair_01',w:0.68,yaw:0},
  laptop:{file:'classic_laptop',w:0.36,yaw:0,cut:9},
  lamp:{file:'desk_lamp_arm_01',w:0.42,yaw:0,cut:9},
  sofa:{file:'sofa_02',w:2.0,yaw:0},
  coffeeTable:{file:'modern_coffee_table_01',w:1.1,yaw:0},
  bookshelf:{file:'wooden_bookshelf_worn',w:1.3,yaw:0},
  clock:{file:'wall_clock',w:0.5,yaw:0},
  // Kenney Furniture Kit (CC0), approved as part of the three-pack mix (Poly Haven + Kenney + Quaternius)
  plant:{file:'kenney_pottedPlant',w:0.7,yaw:0},
  floorLamp:{file:'kenney_lampRoundFloor',w:0.45,yaw:0},
  bookcaseK:{file:'kenney_bookcaseClosed',w:1.0,yaw:0},
  rug:{file:'kenney_rugRectangle',w:3.2,yaw:0},
  sideTable:{file:'kenney_sideTableDrawers',w:0.7,yaw:0},
  coatRack:{file:'kenney_coatRackStanding',w:0.5,yaw:0},
  coffeeMachine:{file:'kenney_kitchenCoffeeMachine',w:0.32,yaw:0,cut:9},
};

// Fit a loaded scene: origin at bottom-centre, longest horizontal side = w.
export function fitProp(scene,w,yaw=0){
  const holder=new THREE.Group();
  const inner=scene.clone(true);
  inner.rotation.y=yaw;
  holder.add(inner);
  const box=new THREE.Box3().setFromObject(holder);
  const size=box.getSize(new THREE.Vector3());
  const s=w/Math.max(size.x,size.z,1e-6);
  inner.scale.setScalar(s);
  const b2=new THREE.Box3().setFromObject(holder);
  const c=b2.getCenter(new THREE.Vector3());
  inner.position.set(-c.x,-b2.min.y,-c.z);
  const out=new THREE.Group();
  out.add(holder);
  out.userData.size=b2.getSize(new THREE.Vector3());
  return out;
}

// A prop with a far version swaps by camera distance (GTA-style LOD): near
// = ~25% of the original triangles, far = 2-5%; tiny props (laptop, lamp)
// vanish past `cut` metres. Both versions share one fit transform.
export function fitPropLod(nearScene,farScene,w,yaw=0,{cut=0,farAt=12}={}){
  const near=fitProp(nearScene,w,yaw);
  const lod=new THREE.LOD();
  lod.addLevel(near,0);
  if(cut)lod.addLevel(new THREE.Group(),cut);
  else if(farScene){
    // same fit as the near version: scale/offset copied from its inner group
    const hn=near.children[0].children[0];
    const far=new THREE.Group(),h=new THREE.Group(),inner=farScene.clone(true);
    inner.rotation.y=yaw;inner.scale.copy(hn.scale);inner.position.copy(hn.position);
    h.add(inner);far.add(h);far.userData.size=near.userData.size;
    lod.addLevel(far,farAt);
  }
  lod.userData.size=near.userData.size;
  lod.autoUpdate=true;
  return lod;
}

function place(g,prop,x,y,z,facing,tag){
  const m=prop.clone(true);
  m.position.set(x,y,z);
  m.rotation.y=facing;
  m.traverse(o=>{if(o.isMesh){o.castShadow=false;o.receiveShadow=false;}});
  m.userData.dressed=tag;
  g.add(m);
  return m;
}

// Replace the box desk/chair meshes (tagged `primitive` by buildRoom) with real
// models and add real lounge furniture. `props` = {desk,chair,...} fitted
// groups. Missing props are skipped, so a failed load keeps the box room.
export function dressRoom(room,props){
  const g=room.group;
  if(g.userData.dressed)return;
  let swapped=false;
  const needDesk=props.desk&&props.chair;
  if(needDesk){
    g.children.forEach(o=>{if(o.userData&&o.userData.primitive==='desk')o.visible=false;});
    swapped=true;
  }
  for(const d of room.desks){
    const persona=getPersona(d.id);
    const depth=DESK_D*d.scale;
    const cx=d.x+Math.sin(d.facing)*depth*0.55,cz=d.z+Math.cos(d.facing)*depth*0.55;
    if(needDesk){
      const cp=chairPose(d);
      const chair=place(g,props.chair,cp.x,0,cp.z,cp.yaw,'chair');
      chair.scale.setScalar(d.exec?1.2:d.scale);
      // a laptop faces the person sitting at the desk (-Z side at facing 0): the model's screen side is +Z
      const lyaw=laptopYaw(d);
      if(d.exec){
        // her own desk: the executive set instead of the metal one, no colour mat (the set carries her colour)
        g.add(buildExecutiveDesk(d,persona.color));
        if(props.laptop){const l=place(g,props.laptop,d.x+1.65,EXEC_TOP_Y,d.z+0.55,lyaw,'laptop');l.scale.setScalar(d.scale);}
        if(props.lamp){const l=place(g,props.lamp,d.x-1.1,EXEC_TOP_Y,d.z+0.85,d.facing,'lamp');l.scale.setScalar(d.scale);}
        continue;
      }
      const k=d.scale*DESK_W/2.0;
      const desk=place(g,props.desk,cx,0,cz,d.facing,'desk');desk.scale.setScalar(k);
      const top=props.desk.userData.size.y*k;
      if(props.laptop){const l=place(g,props.laptop,cx+0.35*d.scale*Math.cos(d.facing),top,cz-0.35*d.scale*Math.sin(d.facing),lyaw,'laptop');l.scale.setScalar(d.scale);}
      if(props.lamp){const l=place(g,props.lamp,cx-0.7*d.scale*Math.cos(d.facing),top,cz+0.7*d.scale*Math.sin(d.facing)-0.1*d.scale*Math.cos(d.facing),d.facing,'lamp');l.scale.setScalar(d.scale);}
      // a desk mat in the persona's own colour so each desk still reads as theirs
      const mat=new THREE.Mesh(new THREE.PlaneGeometry(0.9*d.scale,0.4*d.scale),
        new THREE.MeshStandardMaterial({color:new THREE.Color(persona.color),roughness:0.7}));
      mat.rotation.x=-Math.PI/2;mat.rotation.z=-d.facing;
      mat.position.set(cx+Math.sin(d.facing)*0.12*d.scale,top+0.004,cz+Math.cos(d.facing)*0.12*d.scale);
      g.add(mat);
    }
  }
  // the lounge in the middle of the floor (the box stand-ins tagged 'lounge' / 'coffee' hide once the real ones are in)
  const L=ZONES.lounge,Bz=ZONES.bar;
  if(props.sofa||props.coffeeTable||props.chair)g.children.forEach(o=>{if(o.userData&&o.userData.primitive==='lounge')o.visible=false;});
  if(props.sofa)place(g,props.sofa,L.x,0,L.z-1.3,0,'sofa');
  if(props.coffeeTable)place(g,props.coffeeTable,L.x,0,L.z-0.1,0,'table');
  if(props.chair){place(g,props.chair,L.x-1.8,0,L.z-0.1,Math.PI/2,'armchair');place(g,props.chair,L.x+1.8,0,L.z-0.1,-Math.PI/2,'armchair');}
  if(props.rug)place(g,props.rug,L.x,0.016,L.z,0,'rug');
  if(props.coffeeMachine){g.children.forEach(o=>{if(o.userData&&o.userData.primitive==='coffee')o.visible=false;});place(g,props.coffeeMachine,Bz.x+2.0,1.06,Bz.z,Math.PI,'coffee');}
  if(props.floorLamp){place(g,props.floorLamp,L.x+3.6,0,L.z-0.4,0,'lamp');place(g,props.floorLamp,L.x-3.6,0,L.z-0.4,0,'lamp');}
  if(props.plant){for(const[x,z]of[[ROOM.halfW-0.8,ROOM.frontZ-0.8],[-ROOM.halfW+1.0,ROOM.backZ+0.9],[-8.4,2.6],[8.6,-1.2]])place(g,props.plant,x,0,z,0,'plant');}
  if(props.bookcaseK){place(g,props.bookcaseK,-ROOM.halfW+0.5,0,-6.0+0,Math.PI/2,'shelf');place(g,props.bookcaseK,ROOM.halfW-0.5,0,-6.0,-Math.PI/2,'shelf');}
  if(props.sideTable)place(g,props.sideTable,ROOM.halfW-0.7,0,ROOM.frontZ-3.0,-Math.PI/2,'side');
  if(props.clock)place(g,props.clock,0,CEIL_H-1.0,ROOM.backZ+0.12,0,'clock');
  g.userData.dressed=true;
  return swapped;
}

// A city skyline behind the window wall: merged boxes with a lit-window
// texture (one draw call, one 256px texture). `night` 0..1 dims the facade
// and lights the windows.
export function buildSkyline(){
  const g=new THREE.Group();
  const cv=typeof document!=='undefined'?document.createElement('canvas'):null;
  let tex=null;
  if(cv){
    cv.width=cv.height=128;const c=cv.getContext('2d');
    c.fillStyle='#232a33';c.fillRect(0,0,128,128);
    for(let y=4;y<128;y+=10)for(let x=4;x<128;x+=10){
      c.fillStyle=Math.random()<0.55?'#ffd98a':'#39434f';c.fillRect(x,y,5,6);
    }
    tex=new THREE.CanvasTexture(cv);tex.wrapS=tex.wrapT=THREE.RepeatWrapping;
  }
  const m=new THREE.MeshStandardMaterial({color:0xffffff,map:tex,emissive:0xffffff,emissiveMap:tex,emissiveIntensity:0.55,roughness:0.9});
  const geos=[];
  let seed=7;const rnd=()=>{seed=(seed*16807)%2147483647;return seed/2147483647;};
  for(let row=0;row<3;row++){
    for(let x=-110;x<=110;x+=6+rnd()*4){
      const w=4+rnd()*4,h=20+rnd()*(40-row*8)+row*4,d=4+rnd()*4;
      const geo=new THREE.BoxGeometry(w,h,d);
      const uv=geo.attributes.uv;
      for(let i=0;i<uv.count;i++)uv.setXY(i,uv.getX(i)*w/6,uv.getY(i)*h/6);
      geo.translate(x,h/2-2,ROOM.backZ-30-row*18-rnd()*6);
      geos.push(geo);
    }
  }
  const merged=mergeSimple(geos);
  g.add(new THREE.Mesh(merged,m));
  return g;
}
function mergeSimple(geos){
  // tiny local merge so this file needs no BufferGeometryUtils import path
  let pos=0,idx=0;
  const total=geos.reduce((a,x)=>a+x.attributes.position.count,0);
  const itotal=geos.reduce((a,x)=>a+x.index.count,0);
  const P=new Float32Array(total*3),N=new Float32Array(total*3),U=new Float32Array(total*2),I=new Uint32Array(itotal);
  let vo=0;
  for(const x of geos){
    P.set(x.attributes.position.array,vo*3);N.set(x.attributes.normal.array,vo*3);U.set(x.attributes.uv.array,vo*2);
    for(let i=0;i<x.index.count;i++)I[idx++]=x.index.array[i]+vo;
    vo+=x.attributes.position.count;pos+=0;
  }
  const out=new THREE.BufferGeometry();
  out.setAttribute('position',new THREE.BufferAttribute(P,3));
  out.setAttribute('normal',new THREE.BufferAttribute(N,3));
  out.setAttribute('uv',new THREE.BufferAttribute(U,2));
  out.setIndex(new THREE.BufferAttribute(I,1));
  return out;
}

// Time of day 0..24 -> sky/light settings. Returns plain values so the scene
// (and the preview) apply them however they hold their lights.
export function timeOfDay(hour){
  const h=((hour%24)+24)%24;
  const sun=Math.max(0,Math.sin((h-6)/12*Math.PI)); // 0 at 6h/18h, 1 at noon
  const night=1-Math.min(1,sun*2.2);
  const lerp=(a,b,t)=>a+(b-a)*t;
  const c=(a,b)=>new THREE.Color(a).lerp(new THREE.Color(b),night);
  return{
    night,
    sky:c(0x9fd0ee,0x080c18),
    keyColor:c(0xfff1d6,0x5a6fa8),
    keyIntensity:lerp(1.15,0.25,night),
    ambient:lerp(0.9,0.35,night),
    windowGlow:lerp(0.8,1.4,night),
    skylineGlow:lerp(0.05,0.9,night),
  };
}
