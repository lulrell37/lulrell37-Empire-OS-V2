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
  // the rest of the approved mix (worker #408): Kenney Furniture Kit, KayKit Furniture Bits and Poly Haven, all CC0
  deskChair:{file:'kenney_chairDesk',w:0.62,yaw:Math.PI},
  screen:{file:'kenney_computerScreen',w:0.52,yaw:0,cut:30},
  keyboard:{file:'kenney_computerKeyboard',w:0.42,yaw:0,cut:9},
  cabinet:{file:'kenney_kitchenCabinet',w:1.0,yaw:0},
  cabinetUpper:{file:'kenney_kitchenCabinetUpper',w:1.0,yaw:0},
  fridge:{file:'kenney_kitchenFridgeSmall',w:0.62,yaw:0},
  trash:{file:'kenney_trashcan',w:0.34,yaw:0,cut:14},
  relaxChair:{file:'kenney_loungeChairRelax',w:0.85,yaw:0},
  pillow:{file:'kenney_pillow',w:0.4,yaw:0,cut:12},
  bookcaseOpen:{file:'kenney_bookcaseOpen',w:1.0,yaw:0},
  stool:{file:'metal_stool_01',w:0.4,yaw:0},
  roundTable:{file:'round_wooden_table_01',w:1.2,yaw:0},
  planter:{file:'planter_box_01',w:1.0,yaw:0},
  steelShelf:{file:'steel_frame_shelves_01',w:1.1,yaw:0},
  frame:{file:'kaykit_pictureframe_large_A',w:0.9,yaw:0,cut:16},
  bookSet:{file:'kaykit_book_set',w:0.3,yaw:0,cut:9},
  cactus:{file:'kaykit_cactus_medium_A',w:0.3,yaw:0,cut:12},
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


// The monitor, keyboard, books and a cactus on one desk: the box monitor (tagged 'monitor') is hidden and the real
// Kenney screen goes in its place, with the persona's colour glowing on its display. A missing model keeps the box.
function deskKit(g,props,d,cx,cz,top,persona){
  const s=d.scale,depth=DESK_D*s,sinF=Math.sin(d.facing),cosF=Math.cos(d.facing);
  if(props.screen){
    // on the desk's far edge, turned to face the person in the chair (who is on the -Z side at facing 0)
    const monX=cx+sinF*(depth*0.3),monZ=cz+cosF*(depth*0.3);
    const m=place(g,props.screen,monX,top,monZ,d.facing+Math.PI,'screen');m.scale.setScalar(s);
    const sz=props.screen.userData.size||{x:0.52,y:0.5};
    // the display: a colour plane just in front of the screen's face (toward the person at the desk, which is -Z at facing 0)
    const disp=new THREE.Mesh(new THREE.PlaneGeometry(sz.x*0.78*s,sz.y*0.5*s),new THREE.MeshStandardMaterial({color:new THREE.Color(persona.color),emissive:new THREE.Color(persona.color),emissiveIntensity:1.1,toneMapped:false}));
    disp.position.set(monX-sinF*0.03*s,top+sz.y*0.62*s,monZ-cosF*0.03*s);disp.rotation.y=d.facing+Math.PI;disp.userData.dressed='display';g.add(disp);
    g.children.forEach(o=>{if(o.userData&&o.userData.primitive==='monitor')o.visible=false;});
  }
  if(props.keyboard){const k=place(g,props.keyboard,cx-sinF*0.2*s,top,cz-cosF*0.2*s,d.facing+Math.PI,'keyboard');k.scale.setScalar(s);}
  if(props.bookSet){const b=place(g,props.bookSet,cx-0.55*s*cosF,top,cz+0.55*s*sinF,d.facing+0.4,'books');b.scale.setScalar(s);}
  if(props.cactus&&d.id.charCodeAt(0)%3===0){const c=place(g,props.cactus,cx+0.6*s*cosF,top,cz-0.6*s*sinF,0,'cactus');c.scale.setScalar(s);}
}


// The coffee bar, round tables, plants, wall frames and a few extras, all from the approved packs. Each part checks
// its own models: a model that failed to load keeps the box version of just that part.
function dressFloor(g,room,props){
  const Bz=ZONES.bar,hide=tag=>g.children.forEach(o=>{if(o.userData&&o.userData.primitive===tag)o.visible=false;});
  const sc=(m,k)=>{m.scale.multiplyScalar(k);return m;};
  // coffee bar: Kenney kitchen cabinets (counter along x, a return along z), upper cabinets, small fridge, Poly Haven stools
  if(props.cabinet){
    hide('bar');
    const n=5,step=Bz.w/n,x0=Bz.x-Bz.w/2+step/2;
    for(let i=0;i<n;i++)sc(place(g,props.cabinet,x0+i*step,0,Bz.z,0,'bar'),step/1.0);
    const rx=Bz.x-Bz.w/2-0.05;
    for(const z of[Bz.z+0.95,Bz.z+1.95])sc(place(g,props.cabinet,rx,0,z,Math.PI/2,'bar'),1.0);
    if(props.cabinetUpper)for(let i=0;i<4;i++)place(g,props.cabinetUpper,Bz.x-2.2+i*1.1+0.3,1.55,Bz.z-0.62,0,'bar');
    if(props.fridge)place(g,props.fridge,Bz.x+Bz.w/2+0.55,0,Bz.z,0,'bar');
    if(props.stool)for(let i=0;i<5;i++)place(g,props.stool,Bz.x-2.2+i*1.1,0,Bz.z+0.95,0,'bar');
  }
  // round tables with two stools each
  if(props.roundTable){
    hide('roundTable');
    for(const[x,z]of[[-6.4,2.2],[-3.4,5.4],[3.4,6.0]]){
      place(g,props.roundTable,x,0,z,0,'table');
      if(props.stool){place(g,props.stool,x-0.85,0,z,0,'stool');place(g,props.stool,x+0.85,0,z,0,'stool');}
    }
  }
  // plants: Kenney pot plants, Poly Haven planters and KayKit cacti instead of the cone stand-ins
  if(props.plant||props.planter||props.cactus){
    hide('plantBox');
    const spots=[[-11.3,-6],[11.3,-6.6],[11.3,7.2],[-1.2,6.8],[1.4,-4.6],[-7.2,4.4],[5.6,-4.2],[9,1]];
    spots.forEach(([x,z],i)=>{
      const kind=i%3===1&&props.planter?props.planter:(i%3===2&&props.cactus?props.cactus:props.plant);
      if(!kind)return;
      sc(place(g,kind,x,0,z,i*0.9,'plant'),kind===props.cactus?2.2:(kind===props.planter?0.8:1));
      // a planter box with nothing in it looks like a crate: a real plant grows out of it
      if(kind===props.planter&&props.plant)sc(place(g,props.plant,x,0.2,z,i,'plant'),0.9);
    });
  }
  // KayKit picture frames on the bay partitions (facing the bay to their right)
  if(props.frame&&room.plan)for(const x of room.plan.partitions)place(g,props.frame,x+0.07,1.55,ROOM.backZ+1.4,Math.PI/2,'frame');
  if(props.steelShelf)place(g,props.steelShelf,ROOM.halfW-0.5,0,5.2,-Math.PI/2,'shelf');
  if(props.relaxChair)place(g,props.relaxChair,-7.6,0,6.5,0.5,'relax');
  if(props.trash){place(g,props.trash,4.0,0,3.0,0,'trash');place(g,props.trash,-5.2,0,-0.2,0,'trash');}
  if(props.pillow){const L=ZONES.lounge;place(g,props.pillow,L.x-0.8,0.44,L.z-1.35,0.2,'pillow');place(g,props.pillow,L.x+0.8,0.44,L.z-1.35,-0.2,'pillow');}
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
      const chair=place(g,props.deskChair||props.chair,cp.x,0,cp.z,cp.yaw,'chair');
      chair.scale.setScalar(d.exec?1.2:d.scale);
      // a laptop faces the person sitting at the desk (-Z side at facing 0): the model's screen side is +Z
      const lyaw=laptopYaw(d);
      if(d.exec){
        // her own desk: the executive set instead of the metal one, no colour mat (the set carries her colour)
        g.add(buildExecutiveDesk(d,persona.color));
        if(props.laptop){const l=place(g,props.laptop,d.x+1.65,EXEC_TOP_Y,d.z+0.55,lyaw,'laptop');l.scale.setScalar(d.scale);}
        if(props.lamp){const l=place(g,props.lamp,d.x-1.1,EXEC_TOP_Y,d.z+0.85,d.facing,'lamp');l.scale.setScalar(d.scale);}
        if(props.bookSet)place(g,props.bookSet,d.x-1.5,EXEC_TOP_Y,d.z+0.6,d.facing+0.3,'books');
        if(props.cactus)place(g,props.cactus,d.x+1.0,EXEC_TOP_Y,d.z+0.9,0,'cactus');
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
      deskKit(g,props,d,cx,cz,top,persona);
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
  dressFloor(g,room,props);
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
