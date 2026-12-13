import * as THREE from 'three';
import {Batch,sideBox,Nav,col} from './util.js';
import {labelSprite} from './textures.js';
import {surface} from './pbr.js';
import {top,block} from './arch.js';
import {place,tint} from './estateProps.js';
export const HX=2000,HZ=2000;
// One interior per playable household (owner, 2026-12-12: Dion playable): o = {ox, oz, sign, floor, wall, bed, rug}.
// Furnished with real models (owner, 2026-12-13: "inside the homes is still blocky ... use those packs inside of the homes"): the office's
// packs (Kenney Furniture Kit, KayKit, Poly Haven) plus more Poly Haven pieces, all CC0, through estateProps.place (streamed, like the
// estates' furniture). Photo floors and plaster walls (the estates' ambientCG materials). Everything is placed relative to (HX, HZ),
// so the whole interior moves with the house. The bathroom (front-left corner) and the fridge / stove come from amenities.js.
// Rooms (local metres, door on the front wall at z +5): bedroom north-west, living room north-centre facing the TV, kitchen north-east,
// dining table east, the computer desk on the east wall, the entry by the door.
export const LAYOUT={
  bed:{x:-5.2,z:-3.7}, bedTap:{x:-4.3,z:-2.4},           // bed against the north wall, headboard north; tap point at its foot corner
  tv:{x:.8,z:-4.62}, sofa:{x:.8,z:-1.0},                  // amenities.js: TV spot (.8, -4.6), couch spot (.8, -.9) / go (.8, .5)
  sink:{x:4.38,z:-4.55}, drawer:{x:6.42,z:-4.55},         // between amenities' fridge (3.3) and stove (5.4) on the north wall
  table:{x:5.4,z:.55}, desk:{x:6.38,z:2.5}, pc:{x:6.1,z:2.5,go:[4.7,2.5]}};
export function buildHome(scene,o={}){const HX=o.ox??2000,HZ=o.oz??2000,c0=o.colors||{};
  // Dion's house gets its own finishes (walnut floor, the rugs swapped) without main.js passing anything new
  if(/DION/i.test(o.sign||''))o={floorTex:'walnut',bedRug:'rugRound',livingRug:'rugK',...o};const B=new Batch(),E=new Batch(),nav=new Nav(HX-7,HZ-5,14,10,1);
  const box=(x0,y0,z0,x1,y1,z1,c,b=B)=>sideBox(b,b,HX+x0,HZ+z0,HX+x1,HZ+z1,y0,y1,col(c),col(c),1e9,1e9);
  // the shell: a photo floor (oak parquet, a tile kitchen), plaster walls tinted to the household's colours, the low front wall, a door mat
  const Fl=new Batch(),Kt=new Batch(),Wl=new Batch(),X=x=>HX+x,Z=z=>HZ+z;
  box(-7.2,-.3,-5.2,7.2,-.01,5.2,c0.floor||'#6b4a30');top(Fl,X(-7.2),Z(-5.2),X(7.2),Z(5.2),0,2.4,c0.floorTint||'#ffffff');
  top(Kt,X(2.6),Z(-5),X(7),Z(-2.9),.012,1.6,'#ffffff');
  block(Wl,X(-7.2),Z(-5.2),X(7.2),Z(-5),0,3.2,2.4,c0.wall||'#e8dcc6');block(Wl,X(-7.2),Z(-5.2),X(-7),Z(5.2),0,3.2,2.4,c0.wall2||'#e2d6c0');block(Wl,X(7),Z(-5.2),X(7.2),Z(5.2),0,3.2,2.4,c0.wall2||'#e2d6c0');
  block(Wl,X(-7.2),Z(5),X(-1.4),Z(5.2),0,.4,2.4,c0.wall||'#e8dcc6');block(Wl,X(1.4),Z(5),X(7.2),Z(5.2),0,.4,2.4,c0.wall||'#e8dcc6');
  // skirting along the three full walls
  box(-7,0,-5,7,.12,-4.96,'#f4f1ea');box(-7,0,-5,-6.96,.12,5,'#f4f1ea');box(6.96,0,-5,7,.12,5,'#f4f1ea');
  box(-1.4,0,5,1.4,.1,5.4,'#e0b02a',E);// door mat
  const G=new THREE.Group();G.name='home-furniture';scene.add(G);
  const p=(k,x,y,z,yaw=0,fit)=>place(G,k,X(x),y,Z(z),yaw,fit);
  // a piece on top of another once both have loaded (the base's real height, whatever the model's scale came out at)
  const on=(base,k,x,z,yaw=0,fit,dy=0)=>base.then(b=>{if(!b)return null;const y=new THREE.Box3().setFromObject(b).max.y;return place(G,k,X(x),y+dy,Z(z),yaw,fit);});
  // Kenney's fabrics are tinted to the household's own colours (estateProps.tint: a copy of the material, the other copies keep theirs)
  const L_=LAYOUT;
  // ---- bedroom (north-west): a double bed, a nightstand and lamp each side, a picture over it, a rug, a wardrobe on the west wall
  tint(p(o.bedRug||'rugK',L_.bed.x,.015,L_.bed.z+.9,0,{w:2.6}),{carpet:c0.rug||'#7a3a3a',carpetDarker:'#3a2a24'});
  tint(p('bedD',L_.bed.x,0,L_.bed.z,Math.PI),{carpet:c0.bed||'#3a6ab8'});   // Kenney's bed has its headboard at +z: turned so it's against the north wallnav.block(X(L_.bed.x-1),Z(-5),X(L_.bed.x+1),Z(L_.bed.z+1.2),0);
  for(const dx of[-1.35,1.35]){on(p('nstand',L_.bed.x+dx,0,-4.62,0),'tlamp',L_.bed.x+dx,-4.62);nav.block(X(L_.bed.x+dx-.35),Z(-5),X(L_.bed.x+dx+.35),Z(-4.2),0);}
  p('art',L_.bed.x,1.3,-4.97,0,{w:1.3});p('pillows',L_.bed.x,.62,-4.2,0,{w:.9});
  p('wardrobe',-6.62,0,-.7,PI2);nav.block(X(-7),Z(-1.7),X(-6.2),Z(.3),0);
  // ---- living room: a media cabinet with the TV, the sofa facing it, a coffee table, an armchair, a floor lamp, shelves, a plant
  on(p('mcab',L_.tv.x,0,L_.tv.z,0,{w:2.0}),'tvK',L_.tv.x,L_.tv.z-.05,0);nav.block(X(L_.tv.x-1.1),Z(-5),X(L_.tv.x+1.1),Z(-4.2),0);
  tint(p(o.livingRug||'rugRound',L_.sofa.x,.015,-2.6,0,{w:3.0}),{carpet:c0.rug2||'#c8b49a',carpetDarker:'#8a7a66'});
  p('sofa2',L_.sofa.x,0,L_.sofa.z,Math.PI,{w:2.3});nav.block(X(L_.sofa.x-1.2),Z(L_.sofa.z-.5),X(L_.sofa.x+1.2),Z(L_.sofa.z+.5),0);
  p('mtable',L_.sofa.x,0,-2.6,0,{w:1.1});nav.block(X(L_.sofa.x-.6),Z(-2.9),X(L_.sofa.x+.6),Z(-2.3),0);
  p('mchair',-1.5,0,-2.6,PI2);nav.block(X(-1.95),Z(-3.05),X(-1.05),Z(-2.15),0);
  p('flamp',2.45,0,-.6,0);p('dshelf',-1.25,0,-4.75,PI2,{h:1.9});nav.block(X(-1.95),Z(-5),X(-.55),Z(-4.4),0);
  p('plant',-2.7,0,-4.5,0,{h:1.4});nav.block(X(-3.05),Z(-4.85),X(-2.35),Z(-4.15),0);
  // ---- kitchen (north-east): a sink unit and a drawer unit between the fridge and the stove, wall cabinets, a microwave and coffee maker
  p('ksink',L_.sink.x,0,L_.sink.z,0);on(p('kcabD',L_.drawer.x,0,L_.drawer.z,0),'kcoffee',L_.drawer.x+.15,L_.drawer.z-.1,0);
  for(const x of[L_.sink.x,L_.drawer.x])p('kup',x,1.5,-4.78,0);
  nav.block(X(2.8),Z(-5),X(7),Z(-4.0),0);
  // ---- dining: a round table with three chairs
  p('rwtable',L_.table.x,0,L_.table.z,0,{w:1.15});nav.block(X(L_.table.x-.62),Z(L_.table.z-.62),X(L_.table.x+.62),Z(L_.table.z+.62),0);
  p('wchair',L_.table.x-.95,0,L_.table.z,PI2);p('wchair',L_.table.x+.95,0,L_.table.z,-PI2);p('wchair',L_.table.x,0,L_.table.z-.95,0);
  p('art',6.97,1.55,L_.table.z,-PI2,{w:1.0});
  // ---- the computer (owner, 2026-12-13): a desk on the right wall, monitor, keyboard, mouse and desk chair; tapping it opens the web
  // full screen (tarellbempire.com first). The tap point and where he stands (pc, pc.go) are unchanged.
  const dk=p('desk',L_.desk.x,0,L_.desk.z,-PI2,{w:1.6});
  on(dk,'monitor',L_.desk.x+.22,L_.desk.z,-PI2);on(dk,'kbd',L_.desk.x-.12,L_.desk.z,-PI2);on(dk,'mouse',L_.desk.x-.12,L_.desk.z+.38,-PI2);
  tint(p('deskChair',L_.desk.x-.95,0,L_.desk.z,-PI2),{carpet:'#2a2c30'});nav.block(X(L_.desk.x-.45),Z(L_.desk.z-.85),X(7),Z(L_.desk.z+.85),0);
  // ---- entry: a coat stand and a bench by the door, a plant in the corner
  p('coat',2.3,0,4.55,0);nav.block(X(2),Z(4.25),X(2.6),Z(4.85),0);
  tint(p('benchC',-2.4,0,4.6,0),{carpet:c0.bed||'#3a6ab8'});nav.block(X(-3),Z(4.35),X(-1.8),Z(4.85),0);
  p('plantK',6.3,0,4.1,0);nav.block(X(5.95),Z(3.75),X(6.65),Z(4.45),0);
  const mk=(b,m)=>{const me=new THREE.Mesh(b.geo(),m);me.receiveShadow=true;me.castShadow=true;scene.add(me);return me;};
  const m1=mk(B,new THREE.MeshStandardMaterial({vertexColors:true,roughness:.7})),m2=mk(E,new THREE.MeshBasicMaterial({vertexColors:true,toneMapped:false}));
  const m3=mk(Fl,surface(o.floorTex||'parquet')),m4=mk(Kt,surface('terrazzo',{roughness:.3})),m5=mk(Wl,surface('render',{color:0xffffff}));m3.castShadow=m4.castShadow=false;
  const L=new THREE.PointLight(0xffe2b0,40,22,1.5);L.position.set(HX,2.6,HZ-1);scene.add(L);
  const L2=new THREE.PointLight(0xfff0d8,18,16,1.5);L2.position.set(HX-4,2.4,HZ+2);scene.add(L2);
  const sign=labelSprite(o.sign||'HOME','#e0b02a','',.9);sign.position.set(HX,3.3,HZ-4.8);scene.add(sign);
  // hit boxes (job #425: a tap anywhere on the bed / desk / door counts) around the real furniture (job #426's LAYOUT)
  const bx=(x0,y0,z0,x1,y1,z1)=>[HX+x0,y0,HZ+z0,HX+x1,y1,HZ+z1];
  return{ox:HX,oz:HZ,nav,meshes:[m1,m2,m3,m4,m5,G,sign,L,L2],furniture:G,door:{x:HX,z:HZ+4.3,box:bx(-1.4,0,4.9,1.4,.5,5.5)},
  pc:{x:HX+L_.pc.x,z:HZ+L_.pc.z,go:[HX+L_.pc.go[0],HZ+L_.pc.go[1]],box:bx(L_.desk.x-.95,0,L_.desk.z-.85,7,1.5,L_.desk.z+.85)},
  bed:{x:HX+L_.bedTap.x,z:HZ+L_.bedTap.z,go:[HX+L_.bedTap.x+.7,HZ+L_.bedTap.z],box:bx(L_.bed.x-1.1,0,-5,L_.bed.x+1.1,1,L_.bed.z+1.3)},spawn:{x:HX,z:HZ+3.2},lights:[L,L2]};}
const PI2=Math.PI/2;
