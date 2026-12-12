// The playable layer of the Empire City (Mr. Burrus, 2026-12-11): the places beyond the city (Wayne Manor over the Batcave,
// Latveria, Abraham's chapel, Jackie's studio, Stephanie and Malaysia's mansion over the BIG underground lab, Dion's
// mansion, and Mr. Burrus's bare box), a river with a bridge, a park with a playground, suburbs, the people living in them,
// and the player: Mr. Burrus (or Dion) who walks the streets, talks to whoever he passes and rides the elevator in the tower.
// Pure three.js (no canvas / DOM textures, so it runs in expo-gl), merged per material so it stays a few dozen draw calls.
// Logic (paths, relationships, family, money) lives in src/game/*, tested in Node.
import*as THREE from 'three';
import{mergeGeometries}from 'three/examples/jsm/utils/BufferGeometryUtils';
import{PLACES,placeById}from '../game/places';
import{path as roadPath}from '../game/cityPath';
import{WORLD_PEOPLE}from '../game/roster';
import{getPersona}from '../personas/personas';

const std=(c,o={})=>new THREE.MeshStandardMaterial({color:new THREE.Color(c),roughness:0.75,metalness:0.05,...o});
const glow=(c,i=1.2)=>new THREE.MeshStandardMaterial({color:new THREE.Color(c),emissive:new THREE.Color(c),emissiveIntensity:i,roughness:0.5,toneMapped:false});
function box(w,h,d,x,y,z,ry){const g=new THREE.BoxGeometry(w,h,d);if(ry)g.rotateY(ry);g.translate(x,y,z);return g;}
function cyl(rt,rb,h,x,y,z,seg=10){return new THREE.CylinderGeometry(rt,rb,h,seg).translate(x,y,z);}
function cone(r,h,x,y,z,seg=8){return new THREE.ConeGeometry(r,h,seg).translate(x,y,z);}
const mesh=(geos,mat,name)=>{const m=new THREE.Mesh(mergeGeometries(geos),mat);if(name)m.name=name;return m;};

// ---- people ------------------------------------------------------------------------------------------------------
// A figure is a proper little human: legs and arms that swing, torso, neck, head, hair; `look` picks colours and extras.
export function makeFigure(look={}){
  const g=new THREE.Group();const h=look.height||1.75;
  const skin=std(look.skin||0xC68E6B,{roughness:0.6}),cloth=std(look.shirt||0x445577),pants=std(look.pants||0x222833),hair=std(look.hair||0x1a1410,{roughness:0.5});
  const legL=new THREE.Group(),legR=new THREE.Group(),armL=new THREE.Group(),armR=new THREE.Group();
  const lh=h*0.47;
  for(const[lg,sx]of[[legL,-1],[legR,1]]){lg.position.set(sx*0.1*h/1.75,lh,0);lg.add(new THREE.Mesh(new THREE.BoxGeometry(0.15,lh,0.17).translate(0,-lh/2,0),look.dress?skin:pants));g.add(lg);
    const shoe=new THREE.Mesh(new THREE.BoxGeometry(0.17,0.08,0.27).translate(0,-lh+0.04,0.04),std(look.shoes||0x15151a));lg.add(shoe);}
  const th=h*0.34;
  const torso=new THREE.Mesh(new THREE.BoxGeometry(0.42*h/1.75,th,0.24).translate(0,lh+th/2,0),cloth);g.add(torso);
  if(look.dress){const sk=new THREE.Mesh(new THREE.CylinderGeometry(0.2,0.3,lh*0.7,10).translate(0,lh*0.65,0),cloth);g.add(sk);}
  for(const[ar,sx]of[[armL,-1],[armR,1]]){ar.position.set(sx*0.27*h/1.75,lh+th-0.06,0);ar.add(new THREE.Mesh(new THREE.BoxGeometry(0.11,th*0.95,0.12).translate(0,-th*0.47,0),look.longSleeve===false?skin:cloth));
    ar.add(new THREE.Mesh(new THREE.SphereGeometry(0.06,8,6).translate(0,-th*0.97,0),skin));g.add(ar);}
  const headY=lh+th+0.17;
  g.add(new THREE.Mesh(new THREE.CylinderGeometry(0.05,0.06,0.1,8).translate(0,lh+th+0.03,0),skin));
  const head=new THREE.Mesh(new THREE.SphereGeometry(look.bigHead?0.27:0.15,14,12).translate(0,headY+(look.bigHead?0.08:0),0),look.alien?std(look.skin||0x7BC47F):skin);g.add(head);
  const style=look.hairStyle||'short';
  if(style!=='bald'){
    const cap=new THREE.Mesh(new THREE.SphereGeometry(0.162,12,10,0,Math.PI*2,0,Math.PI*0.55).translate(0,headY+0.01,-0.005),hair);g.add(cap);
    if(style==='long'){g.add(new THREE.Mesh(new THREE.BoxGeometry(0.3,0.5,0.1).translate(0,headY-0.22,-0.1),hair));}
    if(style==='buns'){for(const sx of[-1,1])g.add(new THREE.Mesh(new THREE.SphereGeometry(0.08,8,6).translate(sx*0.1,headY+0.17,-0.02),hair));}
    if(style==='bowl'){g.add(new THREE.Mesh(new THREE.CylinderGeometry(0.17,0.17,0.07,12).translate(0,headY+0.07,0),hair));}
    if(style==='bob'){g.add(new THREE.Mesh(new THREE.BoxGeometry(0.34,0.22,0.3).translate(0,headY-0.04,-0.02),hair));}
  }
  if(look.ears)for(const sx of[-1,1]){const e=new THREE.Mesh(new THREE.ConeGeometry(0.04,0.14,6).translate(sx*0.16,headY+0.02,0),skin);e.rotation.z=-sx*0.35;g.add(e);} // pointed ears
  if(look.brows)for(const sx of[-1,1]){const b=new THREE.Mesh(new THREE.BoxGeometry(0.08,0.015,0.02).translate(sx*0.06,headY+0.07,0.14),hair);b.rotation.z=sx*0.4;g.add(b);}
  if(look.cape){const c=new THREE.Mesh(new THREE.BoxGeometry(0.5,h*0.55,0.04).translate(0,lh+th-h*0.2,-0.17),std(look.cape));g.add(c);}
  if(look.cowl){g.add(new THREE.Mesh(new THREE.SphereGeometry(0.17,10,8,0,Math.PI*2,0,Math.PI*0.75).translate(0,headY,0),std(look.cowl)));
    for(const sx of[-1,1])g.add(new THREE.Mesh(new THREE.ConeGeometry(0.04,0.14,4).translate(sx*0.1,headY+0.2,0),std(look.cowl)));}
  if(look.sunglasses)g.add(new THREE.Mesh(new THREE.BoxGeometry(0.26,0.05,0.04).translate(0,headY+0.02,0.14),std(0x050505)));
  if(look.hat)g.add(new THREE.Mesh(new THREE.CylinderGeometry(0.17,0.17,0.08,12).translate(0,headY+0.13,0),std(look.hat)));
  if(look.coat){g.add(new THREE.Mesh(new THREE.BoxGeometry(0.48*h/1.75,th*1.3,0.28).translate(0,lh+th/2-0.1,0),std(look.coat)));}
  if(look.collar){g.add(new THREE.Mesh(new THREE.BoxGeometry(0.32,0.04,0.2).translate(0,lh+th,0),std(look.collar)));}
  g.userData={legL,legR,armL,armR,phase:Math.random()*6.28,h};
  g.userData.pose=(t,moving,speed=1)=>{
    const sw=moving?Math.sin(t*9*speed+g.userData.phase)*0.7:0;
    legL.rotation.x=sw;legR.rotation.x=-sw;armL.rotation.x=-sw*0.8;armR.rotation.x=sw*0.8;
    g.children[0].parent.position.y=moving?Math.abs(Math.sin(t*9*speed+g.userData.phase))*0.03:0;
  };
  return g;
}
// what each person looks like (colours and extras from his notes; the real faces come from his photos on the next pass)
const rc=id=>{try{return parseInt(getPersona(id).color.replace('#',''),16);}catch{return 0x888888;}};
export const LOOKS={
  burrus:{shirt:0x1c2233,pants:0x1c2233,collar:0xd4a017,skin:0x8a5a3a,hair:0x0e0b09,height:1.82},
  dion:{shirt:0x2a3f6a,pants:0x20242c,skin:0x7a4a30,hair:0x0e0b09,height:1.85,coat:0x1a1f2b},
  elisa:{dress:true,shirt:0xc9a0b8,skin:0xe3bd9c,hair:0xe6c35c,hairStyle:'long',height:1.68},
  dina:{dress:true,shirt:0x7a3b6e,skin:0x9a6a4a,hair:0x120d0a,hairStyle:'bob',height:1.68},
  diondre:{shirt:0x2d7a4f,pants:0x2a2f3a,skin:0x7a4a30,hair:0x0e0b09,height:1.62},
  dino:{shirt:0xe0a030,pants:0x3a5a9a,skin:0x7a4a30,hair:0x0e0b09,height:0.95},
  malaysia:{shirt:0x7a5ab0,pants:0x20242c,skin:0xb98363,hair:0x1a1410,hairStyle:'long',height:1.7},
  spock:{shirt:0x2f6fd0,pants:0x15151a,skin:0xe2c9a0,hair:0x070707,hairStyle:'bowl',ears:true,brows:true,height:1.83},
  alien:{shirt:0x2a2a40,pants:0x1c1c2a,skin:0x7BC47F,alien:true,bigHead:true,hairStyle:'bald',height:1.6},
  cloneBlue:{shirt:0xffffff,pants:0x15151a,coat:0xf2f6ff,skin:0xf0b9a8,hair:0x3a8bff,hairStyle:'long',height:1.7},
  cloneGreen:{shirt:0xffffff,pants:0x15151a,coat:0xf2fff2,skin:0xf0b9a8,hair:0x3adf6a,hairStyle:'long',height:1.7},
  batman:{shirt:0x2a2a40,pants:0x15151a,cape:0x12121a,cowl:0x0b0b12,skin:0xd9b08c,height:1.9},
  doom:{shirt:0x3F6B3A,pants:0x20301e,cape:0x2a3a28,skin:0x777777,hair:0x222222,hairStyle:'bald',height:1.85},
  abraham:{shirt:0x8a6a48,pants:0x3a2e22,coat:0x6a5236,skin:0x8a5a3a,hair:0x2a2018,height:1.78},
  muse1:{shirt:0x111114,pants:0x111114,hat:0x111114,skin:0xb98363,hair:0x120d0a,hairStyle:'long',coat:0x111114,height:1.68},
  resident1:{dress:true,shirt:0x8ec5f0,skin:0xc99a7a,hair:0x120d0a,hairStyle:'long',height:1.68},
  resident2:{shirt:0xf4f4f4,pants:0x20242c,skin:0xb98363,hair:0x120d0a,hairStyle:'buns',height:1.66},
  resident3:{dress:true,shirt:0xff5fa8,skin:0xc99a7a,hair:0x120d0a,sunglasses:true,hairStyle:'long',height:1.7},
  resident4:{shirt:0xf2a0c0,pants:0x15151a,skin:0xb98363,hair:0x120d0a,hairStyle:'long',height:1.68},
};
export function lookFor(id){return LOOKS[id]||{shirt:rc(id),pants:0x20242c};}

// ---- places ------------------------------------------------------------------------------------------------------
const STONE=0x8a8a92,BRICK=0x8a5d4a,WHITE=0xe8e4da,SLATE=0x3a3f4a,GOLD=0xd9b45a;
function buildPlaceGeos(){
  const M={stone:[],roof:[],white:[],glass:[],wood:[],green:[],dark:[],gold:[],grass:[],glow:{}};
  const P=id=>placeById(id).at;
  const add=(k,...g)=>M[k].push(...g);
  // Wayne Manor: a long gothic house, two towers, a gate, the lit window of the Batcave cave-mouth in the hill behind
  {const[x,z]=P('wayne');add('grass',box(26,0.06,22,x,0.03,z));
    add('stone',box(16,7,8,x,3.5,z),box(5,11,5,x-9,5.5,z),box(5,13,5,x+9,6.5,z-1),box(4,1.2,1,x,0.6,z+4.6));
    add('roof',cone(4.2,4,x-9,13,z,4),cone(4.2,5,x+9,15.5,z-1,4),box(16.6,1,8.6,x,7.5,z));
    add('dark',box(1.6,3,0.2,x,1.5,z+4.05),box(0.1,5,0.1,x+9,18,z-1));
    for(let i=-3;i<=3;i++)if(i)add('gold',box(0.9,1.4,0.1,x+i*2.1,4.2,z+4.05));
    add('stone',box(0.5,2,0.5,x-3,1,z+8),box(0.5,2,0.5,x+3,1,z+8)); add('dark',box(5.5,0.1,0.15,x,2.2,z+8));
    M.glow.bat=[cone(1.4,0.1,x+9,19.2,z-1)];}
  // Latveria: castle keep, four corner towers, curtain wall, green banners, Doom's own gate
  {const[x,z]=P('latveria');add('grass',box(28,0.06,24,x,0.03,z));
    add('stone',box(9,12,9,x,6,z),box(24,3,0.8,x,1.5,z+10),box(24,3,0.8,x,1.5,z-10),box(0.8,3,20,x-12,1.5,z),box(0.8,3,20,x+12,1.5,z));
    for(const[sx,sz]of[[-12,10],[12,10],[-12,-10],[12,-10]])add('stone',cyl(1.8,2,7,x+sx,3.5,z+sz,10));
    for(const[sx,sz]of[[-12,10],[12,10],[-12,-10],[12,-10]])add('roof',cone(2.3,3,x+sx,8.5,z+sz,10));
    add('roof',cone(6.5,5,x,14.5,z,4));add('green',box(0.1,4,2,x-4.6,7,z+4.6),box(0.1,4,2,x+4.6,7,z+4.6));
    add('dark',box(3,3,0.3,x,1.5,z+10.1));M.glow.latv=[box(0.8,1.4,0.2,x,9,z+4.6)];}
  // Abraham's chapel
  {const[x,z]=P('chapel');add('grass',box(14,0.06,14,x,0.03,z));
    add('white',box(6,5,10,x,2.5,z),box(2.6,9,2.6,x,4.5,z+4.4));add('roof',box(6.4,0.5,10.4,x,5.2,z),cone(2,3.5,x,10.7,z+4.4,4));
    add('gold',box(0.18,1.6,0.18,x,13,z+4.4),box(0.9,0.18,0.18,x,13.3,z+4.4));add('dark',box(1.4,2.4,0.2,x,1.2,z+5.05));
    for(const sx of[-1,1])add('glass',box(0.1,2,1.2,x+sx*3.05,3,z));}
  // Jackie's studio: a low modern block with a big window wall and light panels
  {const[x,z]=P('studio');add('grass',box(14,0.06,12,x,0.03,z));
    add('white',box(10,4,7,x,2,z));add('glass',box(8,2.4,0.1,x,2,z+3.55));add('dark',box(10.4,0.4,7.4,x,4.2,z));
    M.glow.studio=[box(1.2,2.4,0.1,x-5.05,2.4,z+1,Math.PI/2),box(1.2,2.4,0.1,x+5.05,2.4,z+1,Math.PI/2),box(6,0.5,0.1,x,4.5,z+3.75)];}
  // the mansion (Stephanie + Malaysia): three floors, a wide glass front, a roof terrace, and the hatch down to the lab
  {const[x,z]=P('mansion');add('grass',box(26,0.06,22,x,0.03,z));
    add('white',box(14,9,9,x,4.5,z),box(6,3,5,x-2,10.5,z));add('glass',box(10,6,0.1,x+0.5,4,z+4.55),box(0.1,6,6,x+7.05,4,z));
    add('dark',box(14.6,0.4,9.6,x,9.1,z),box(6.6,0.4,5.6,x-2,12.1,z));add('stone',box(1.4,0.6,6,x+11,0.3,z+2));
    M.glow.hatch=[box(3.4,0.12,3.4,x+9.5,0.08,z+7)];M.glow.mans=[box(0.2,5,0.2,x+7.1,3.5,z+2.2)];
    add('white',box(1.2,3.4,1.2,x+9.5,1.7,z+7));} // a lift shaft down to the lab, pink robot rides it
  // Dion's mansion: bigger, with columns
  {const[x,z]=P('dionMansion');add('grass',box(30,0.06,24,x,0.03,z));
    add('white',box(16,9,10,x,4.5,z),box(7,12,6,x,6,z-2));
    for(let i=-3;i<=3;i++)add('stone',cyl(0.4,0.4,7,x+i*2.1,3.5,z+5.4,10));
    add('roof',box(17,0.8,11,x,9.4,z),cone(5.5,4,x,14,z-2,4));add('dark',box(2.2,3.4,0.2,x,1.7,z+5.05));add('gold',box(18,0.4,12,x,0.2,z));}
  // Mr. Burrus's place: a small bare box, a computer glowing inside, a phone on the floor
  {const[x,z]=P('box');add('grass',box(8,0.06,8,x,0.03,z));add('stone',box(4,3,4,x,1.5,z),box(4.4,0.3,4.4,x,3.15,z));
    add('dark',box(1,2,0.15,x+2.02,1,z));M.glow.burrus=[box(0.8,0.5,0.05,x-1,1.4,z-1.8)];}
  return M;
}
const MATS={stone:()=>std(STONE,{roughness:0.9}),roof:()=>std(SLATE,{roughness:0.8}),white:()=>std(WHITE,{roughness:0.7}),glass:()=>new THREE.MeshStandardMaterial({color:0x9fd0e8,transparent:true,opacity:0.5,roughness:0.1,metalness:0.2,emissive:0x2a5a78,emissiveIntensity:0.35}),
  wood:()=>std(0x7a5236),green:()=>std(0x3F6B3A),dark:()=>std(0x15161a,{roughness:0.5}),gold:()=>glow(GOLD,0.6),grass:()=>std(0x3c6b3c,{roughness:1})};
export function buildWorldExtras(){
  const g=new THREE.Group();g.name='worldExtras';
  const M=buildPlaceGeos();
  for(const k of Object.keys(MATS))if(M[k].length)g.add(mesh(M[k],MATS[k](),'places_'+k));
  const colours={bat:0xffe27a,latv:0x6cff6c,studio:0xffe0f0,hatch:0x6fe7ff,mans:0xfff0d8,burrus:0x6fe7ff};
  for(const[k,list]of Object.entries(M.glow))g.add(mesh(list,glow(colours[k]||0xffffff,1.5),'glow_'+k));
  // river along the south, a bridge on the tower avenue; a park with a playground; a ring of suburb houses beyond the river
  const rv=new THREE.Mesh(new THREE.PlaneGeometry(220,10),new THREE.MeshStandardMaterial({color:0x2f6fa0,roughness:0.15,metalness:0.3,transparent:true,opacity:0.92,emissive:0x0a2a44,emissiveIntensity:0.5}));
  rv.rotation.x=-Math.PI/2;rv.position.set(0,0.04,46);rv.name='river';g.add(rv);
  g.add(mesh([box(5,0.5,14,0,0.35,46),box(0.3,1,14,-2.4,0.9,46),box(0.3,1,14,2.4,0.9,46)],std(0x9a8f7a),'bridge'));
  const park=[box(18,0.05,14,-6,0.03,-40)],trees=[],trunks=[],play=[];
  let seed=5;const r=()=>{seed=(seed*16807)%2147483647;return seed/2147483647;};
  for(let i=0;i<22;i++){const x=-14+r()*16,z=-46+r()*12;trunks.push(cyl(0.12,0.16,1.4,x,0.7,z,6));trees.push(cone(0.9,2.4,x,2.4,z,8));}
  play.push(box(0.2,2,0.2,-2,1,-38),box(0.2,2,0.2,0.4,1,-38),box(2.8,0.15,0.2,-0.8,2,-38),box(3,0.1,1.2,-9,0.8,-38.5),box(0.12,1.6,0.12,-6.2,0.8,-37.4),box(0.12,1.6,0.12,-6.2,0.8,-39.6));
  g.add(mesh(park,std(0x3f8a45,{roughness:1}),'park'),mesh(trunks,std(0x5a4030),'treeTrunks'),mesh(trees,std(0x2f7a3a,{roughness:0.9}),'trees'),mesh(play,std(0xe05a3a),'playground'));
  const walls=[],roofs=[],doors=[];
  for(let i=0;i<30;i++){const x=-44+(i%10)*9.5+r()*2,z=56+Math.floor(i/10)*9+r()*2,w=4+r()*2,d=4+r()*1.5;
    walls.push(box(w,2.8,d,x,1.4,z));roofs.push(cone(Math.max(w,d)*0.72,1.8,x,3.7,z,4));doors.push(box(0.7,1.5,0.1,x,0.75,z+d/2+0.03));}
  g.add(mesh(walls,std(0xd8c8a8,{roughness:0.9}),'houses'),mesh(roofs,std(0x9a4a3a),'houseRoofs'),mesh(doors,std(0x3a2a20),'houseDoors'));
  return g;
}

// ---- interiors under the ground: the Batcave under Wayne Manor and the BIG laboratory under the mansion ---------------
export const UNDER_Y=-60;
export function buildUnderground(){
  const g=new THREE.Group();g.name='underground';g.position.y=UNDER_Y;g.visible=false;
  const lab=placeById('lab').at,cave=placeById('batcave').at;
  // the lab: a full level, wide and long, with pods, consoles, a lift and walkways
  {const[x,z]=lab;
    const fl=[box(46,0.3,34,x,0,z)],wl=[box(46,9,0.5,x,4.5,z-17),box(0.5,9,34,x-23,4.5,z),box(0.5,9,34,x+23,4.5,z),box(46,0.3,34,x,9,z)];
    const con=[],pods=[],lights=[];
    for(let i=-3;i<=3;i++){con.push(box(4,1,1.4,x+i*5.5,0.8,z-14));lights.push(box(3,0.15,0.5,x+i*5.5,8.8,z-8),box(3,0.15,0.5,x+i*5.5,8.8,z+8));}
    for(const[px,col]of[[-8,0x3a8bff],[8,0x3adf6a]]){pods.push(cyl(2,2,6,x+px,3,z+2,16));}
    g.add(mesh(fl,std(0xcfd8e0,{roughness:0.3}),'labFloor'),mesh(wl,std(0xe8eef4,{roughness:0.7}),'labWalls'),mesh(con,std(0x2a3340),'labConsoles'),mesh(lights,glow(0xcfe8ff,1.6),'labLights'));
    for(const[px,col]of[[-8,0x3a8bff],[8,0x3adf6a]]){const pod=new THREE.Mesh(new THREE.CylinderGeometry(2,2,6,16),new THREE.MeshStandardMaterial({color:col,transparent:true,opacity:0.35,emissive:col,emissiveIntensity:0.4}));pod.position.set(x+px,3,z+2);g.add(pod);}
    // the pink household robot
    const bot=new THREE.Group();bot.add(new THREE.Mesh(new THREE.BoxGeometry(0.7,1,0.6).translate(0,0.9,0),std(0xff6fae)),new THREE.Mesh(new THREE.SphereGeometry(0.28,10,8).translate(0,1.7,0),std(0xff9ac8)));bot.position.set(x+15,0,z+10);bot.name='pinkRobot';g.add(bot);g.userData.bot=bot;}
  // the cave: dark rock, the batcomputer wall, a car, a platform
  {const[x,z]=cave;
    g.add(mesh([box(34,0.3,28,x,0,z)],std(0x1a1b22,{roughness:0.9}),'caveFloor'),mesh([box(34,10,0.5,x,5,z-14),box(0.5,10,28,x-17,5,z),box(0.5,10,28,x+17,5,z)],std(0x23242c,{roughness:1}),'caveWalls'));
    g.add(mesh([box(8,3,0.2,x,3.4,z-13.6),box(3,1.8,0.2,x-6,2.4,z-13.6),box(3,1.8,0.2,x+6,2.4,z-13.6)],glow(0x4ab0ff,1.3),'batScreens'));
    g.add(mesh([box(4.4,1,2,x+10,0.8,z+2),box(2.4,0.7,1.8,x+10.4,1.55,z+2)],std(0x0b0b10,{roughness:0.3}),'batmobile'));}
  return g;
}

// ---- the game -----------------------------------------------------------------------------------------------------
export const TOWER={door:[0,22.5],at:[0,25]};
export class CityGame{
  constructor(parent,onState){
    this.parent=parent;this.onState=onState;this.t=0;this.acc=0;
    this.extras=buildWorldExtras();parent.add(this.extras);
    this.under=buildUnderground();parent.add(this.under);
    this.who='burrus';this.mode='city';this.elevator=null;
    this.people=[];this.figs={};
    this.player=makeFigure(lookFor('burrus'));this.player.scale.setScalar(1.15);parent.add(this.player);
    this.me={x:PLACES.find(p=>p.id==='box').door[0],z:PLACES.find(p=>p.id==='box').door[1],yaw:Math.PI/2,path:null,speed:4.2,moving:false,onArrive:null};
    this.player.position.set(this.me.x,0,this.me.z);
    this._spawnPeople();
  }
  setPlaying(id){ // switch between Mr. Burrus and Dion; each starts from their own front door
    this.who=id==='dion'?'dion':'burrus';
    const old=this.player;this.parent.remove(old);
    this.player=makeFigure(lookFor(this.who));this.player.scale.setScalar(1.15);this.parent.add(this.player);
    const home=PLACES.find(p=>p.id===(this.who==='dion'?'dionMansion':'box'));
    this.me.x=home.door[0];this.me.z=home.door[1];this.me.path=null;this.player.position.set(this.me.x,this.mode==='city'?0:UNDER_Y,this.me.z);
    this.mode='city';this.under.visible=false;
  }
  _spawnPeople(){
    const at=(id)=>{const p=PLACES.find(q=>q.owners.includes(id));return p?{x:p.door?p.door[0]:p.at[0],z:p.door?p.door[1]:p.at[1]}:{x:0,z:0};};
    for(const w of WORLD_PEOPLE){
      if(w.id==='burrus'||(w.id==='dion'&&false))continue;
      const home=w.id==='spock'||w.id==='alien'||w.id==='cloneBlue'||w.id==='cloneGreen';
      const fig=makeFigure(lookFor(w.id));const underground=home;
      const base=at(w.persona||w.id);const o={id:w.id,name:w.name,x:base.x+(Math.random()-0.5)*3,z:base.z+(Math.random()-0.5)*3,fig,under:underground,roam:/^resident/.test(w.id),wait:Math.random()*4,path:null,home:w.home};
      if(underground){const lab=placeById('lab').at;const idx=['spock','alien','cloneBlue','cloneGreen'].indexOf(w.id);o.x=lab[0]-10+idx*6;o.z=lab[1]-6+Math.random()*4;}
      fig.position.set(o.x,underground?UNDER_Y:0,o.z);this.parent.add(fig);this.people.push(o);this.figs[w.id]=o;
    }
    for(const id of['batman','doom','abraham']){ // persona residents outside the office
      const home=PLACES.find(p=>p.owners.includes(id));if(!home)continue;
      const fig=makeFigure(lookFor(id));const o={id,name:getPersona(id).name,persona:id,x:home.door[0],z:home.door[1]+1.6,fig,under:false,roam:false,wait:0,path:null,home:home.id};
      fig.position.set(o.x,0,o.z);this.parent.add(fig);this.people.push(o);this.figs[id]=o;}
  }
  // ---- control
  walkTo(x,z,onArrive){
    const from={x:this.me.x,z:this.me.z};
    this.me.path=this.mode==='city'?roadPath(from,{x,z}):[{x,z}];this.me.onArrive=onArrive||null;
  }
  walkToDoor(placeId,onArrive){const p=placeById(placeId);if(p&&p.door)this.walkTo(p.door[0],p.door[1],onArrive);}
  nearest(r=3.2){
    let best=null,bd=r;
    for(const p of this.people){if((p.under?'under':'city')!==(this.mode==='city'?'city':'under'))continue;const d=Math.hypot(p.x-this.me.x,p.z-this.me.z);if(d<bd){bd=d;best=p;}}
    return best;
  }
  nearDoor(r=3.4){
    if(this.mode!=='city')return null;
    if(Math.hypot(this.me.x-TOWER.door[0],this.me.z-TOWER.door[1])<r)return{kind:'elevator',id:'tower',name:'The Empire tower — elevator up'};
    for(const p of PLACES){if(!p.door||p.id==='tower')continue;if(Math.hypot(this.me.x-p.door[0],this.me.z-p.door[1])<r)return{kind:'place',id:p.id,name:p.name,under:p.under};}
    return null;
  }
  goUnder(placeId){ // the hatch / lift: Wayne Manor down to the Batcave, the mansion down to the lab
    const lab=placeId==='mansion';const dest=placeById(lab?'lab':'batcave').at;
    this.mode=lab?'lab':'cave';this.under.visible=true;this.me.x=dest[0]+(lab?-14:-8);this.me.z=dest[1]+(lab?6:6);this.me.path=null;
    for(const p of this.people)p.fig.visible=p.under?lab:(p.id==='batman'&&!lab?false:p.fig.visible);
  }
  goUp(){const id=this.mode==='lab'?'mansion':'wayne';const p=placeById(id);this.mode='city';this.under.visible=false;this.me.x=p.door[0]+2;this.me.z=p.door[1]+2;this.me.path=null;for(const q of this.people)q.fig.visible=true;}
  update(dt){
    this.t+=dt;const me=this.me;
    const y0=this.mode==='city'?0:UNDER_Y;
    if(me.path&&me.path.length){
      const t=me.path[0],dx=t.x-me.x,dz=t.z-me.z,d=Math.hypot(dx,dz);
      if(d<0.15){me.path.shift();if(!me.path.length){me.path=null;const f=me.onArrive;me.onArrive=null;f&&f();}}
      else{const s=Math.min(me.speed*dt,d);me.x+=dx/d*s;me.z+=dz/d*s;me.yaw=Math.atan2(dx,dz);me.moving=true;}
    }else me.moving=false;
    this.player.position.set(me.x,y0,me.z);this.player.rotation.y=me.yaw;this.player.userData.pose(this.t,me.moving);
    // everybody else: residents stroll the streets, the rest stand near their door, turning to face him when he is close
    for(const p of this.people){
      const f=p.fig;
      if(p.roam){
        if(p.path&&p.path.length){const t=p.path[0],dx=t.x-p.x,dz=t.z-p.z,d=Math.hypot(dx,dz);if(d<0.2)p.path.shift();else{const s=Math.min(1.5*dt,d);p.x+=dx/d*s;p.z+=dz/d*s;f.rotation.y=Math.atan2(dx,dz);}f.userData.pose(this.t,true,0.7);}
        else{p.wait-=dt;f.userData.pose(this.t,false);if(p.wait<=0){p.wait=3+Math.random()*6;const R=[-18,-9,0,9,18];p.path=roadPath({x:p.x,z:p.z},{x:R[Math.floor(Math.random()*R.length)]+(Math.random()<0.5?1.2:-1.2),z:R[Math.floor(Math.random()*R.length)]});}}
      }else{
        f.userData.pose(this.t,false);
        const d=Math.hypot(me.x-p.x,me.z-p.z);if(d<8)f.rotation.y=Math.atan2(me.x-p.x,me.z-p.z);
      }
      f.position.set(p.x,p.under?UNDER_Y:0,p.z);
    }
    const b=this.under.userData.bot;if(b)b.position.y=Math.abs(Math.sin(this.t*0.4))*8; // the pink robot rides between the floors
    this.acc+=dt;
    if(this.acc>0.2){this.acc=0;const n=this.nearest(),dr=this.nearDoor();this.onState&&this.onState({x:me.x,z:me.z,mode:this.mode,who:this.who,talker:n&&{id:n.id,name:n.name,persona:n.persona},door:dr});}
  }
  dispose(){this.parent.remove(this.extras,this.under,this.player);for(const p of this.people)this.parent.remove(p.fig);}
}
