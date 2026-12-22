// Latveria (Doom), and the people of S.T.E.P.H.A.N.I.E.'s house and lab.
import {LATV_SHIFT} from './latvShift.js';import {layTown} from './latveriaTown.js';
import * as THREE from 'three';
import {col,cv,CT,Nav,rng,cyl} from './util.js';
import {box,tbox,floorQ,cone,roofX,roofZ,tower,wallLine,shell,pane,tree,cypress,deco,makeRobot} from './kit.js';
import {doomExterior,doomInterior} from './estates.js';
import {Batch} from './util.js';

export const LATV={X0:489,X1:591,Z0:-163,Z1:-95,gate:540};
export const KEEP={X0:521,X1:559,Z0:-151,Z1:-121,door:540};
// Latveria moved to its own country beyond the northern range (owner, 2026-12-22: "Latveria can not be next to the wealthy part of the
// map"); its builder keeps its numbers, places.js shifts them
export {LATV_SHIFT};
export const KEEP_W={X0:KEEP.X0+LATV_SHIFT.dx,X1:KEEP.X1+LATV_SHIFT.dx,Z0:KEEP.Z0+LATV_SHIFT.dz,Z1:KEEP.Z1+LATV_SHIFT.dz,door:KEEP.door+LATV_SHIFT.dx};

// ---------------- S.T.E.P.H.A.N.I.E.'s household and the people of the lab ----------------
// Her house and the lab are real interiors now (stephHome.js); these are the people in them. at: [home, spot of its plan]
export function buildStephPeople(c){const {person,actor,labelSprite}=c,R=rng(808);
  // Stephanie (photo outfit: white zip-up, pink boots, pink bag) + Malaysia (placeholder look)
  const st=person({shirt:'#f4f4f8',pants:'#f1f1f4',skin:'#e6b894',hair:'#ff7eb6',hairLong:true,collar:'#ff4d79',label:'S.T.E.P.H.A.N.I.E.',labelColor:'#ff8ab4',sub:'Scientist',big:true});deco.boots(st,'#ff8ac0');
  { const bag=new THREE.Mesh(new THREE.BoxGeometry(.2,.17,.08),new THREE.MeshStandardMaterial({color:0xff9ccb,roughness:.5}));bag.position.set(.36,-.1,.05);st.userData.P.hips.add(bag);}
  actor({id:'stephanie_home',name:'S.T.E.P.H.A.N.I.E.',role:'Scientist · lives here with Malaysia',place:'mansion',at:['mansion','stephanie'],fig:st,color:'#ff6fa8',
    lines:{hi:'Welcome to the mansion! Malaysia and I just got settled.',a:'The lab is the whole basement. Do not touch the pink button.',b:'I do whatever I want, and somehow it works out.'}});
  const my=person({shirt:'#b9a4ff',pants:'#24242c',skin:'#c58c5f',hair:'#2a1a14',hairLong:true,label:'MALAYSIA',labelColor:'#d8c8ff',sub:'(placeholder look)',big:true});
  actor({id:'malaysia',name:'MALAYSIA',role:"Stephanie's girlfriend · placeholder look until a photo arrives",place:'mansion',at:['mansion','malaysia'],fig:my,color:'#b9a4ff',
    lines:{hi:'Hi, Mr. Burrus. Make yourself at home.',a:'Steph says the lab is safe. I am not so sure about the alien.',b:'We used to dream about a place like this.'}});
  // ---- people
  const spock=person({shirt:'#2a62c9',pants:'#0e0e12',skin:'#e7d6ac',hair:'#0b0b0b',collar:'#101018',label:'SPOCK',labelColor:'#8fb8ff',sub:'Science Officer',big:true});deco.ears(spock,'#e7d6ac');deco.brows(spock);deco.fringe(spock);deco.delta(spock);
  actor({id:'spock',name:'SPOCK',role:'Science Officer · works in the lab',place:'lab',fig:spock,at:['lab','spock'],color:'#2a62c9',lines:{hi:'Mr. Burrus. Fascinating. Your arrival was ninety-one percent probable.',a:'Logic dictates you rest before the next decision. I merely observe.',b:'The core runs on a source Doctor Stephanie refuses to explain. I have stopped asking.'}});
  const al=person({shirt:'#3a3a52',pants:'#3a3a52',skin:'#7be07b',hair:'#7be07b',label:'ALIEN',labelColor:'#a8ffa8',sub:'Lab resident',big:true});deco.bigHead(al);deco.eyes(al);deco.antennae(al);al.userData.P.hips.children[0].scale.multiplyScalar(.9);
  actor({id:'alien',name:'ALIEN',role:'Lab resident',place:'lab',fig:al,at:['lab','alien'],color:'#7be07b',lines:{hi:'Bzzt. Hello, earth-man. (He waves a thin green hand.)',a:'Your planet has... good snacks. Spock says that is not science.',b:'I live here now. Doctor Stephanie says it is not a cage.'}});
  const stl=person({shirt:'#f7f8fb',pants:'#15151a',skin:'#e6b894',hair:'#ff7eb6',hairLong:true,collar:'#ff4d79',label:'S.T.E.P.H.A.N.I.E.',labelColor:'#ff8ab4',sub:'Lab outfit',big:true});deco.coat(stl,'#f7f8fb','#ff4d79');deco.cap(stl);deco.boots(stl,'#17171c');
  actor({id:'stephanie_lab',name:'S.T.E.P.H.A.N.I.E.',role:'Scientist · lab outfit',place:'lab',fig:stl,at:['lab','stephanie'],color:'#ff6fa8',lines:{hi:'Lab coat on, trucker hat on. Welcome to the real work.',a:'The clones are my backups. The blue one thinks she is the pretty one.',b:'Everything down here answers to me. Mostly.'}});
  const clone=(hex,name,z,label)=>{const f=person({shirt:'#f7f8fb',pants:'#15151a',skin:'#e6b894',hair:'#ff7eb6',hairLong:true,collar:hex,label,labelColor:hex,sub:name,big:false});deco.coat(f,'#f7f8fb',hex);deco.bow(f,hex);deco.boots(f,hex);return f;};
  const cb=clone('#4aa8ff','the pretty one',26,'BLUE CLONE');actor({id:'clone_blue',name:'BLUE CLONE',role:'Stephanie clone · "the pretty one"',place:'lab',fig:cb,at:['lab','clone_blue'],color:'#4aa8ff',lines:{hi:'Hi! Yes, I am the pretty one. It is in the paperwork.',a:'Same coat, better heels. Blue is just my colour.',b:'The original does the science. I do the looking good.'}});
  const cg=clone('#4ade80','the quiet one',54,'GREEN CLONE');actor({id:'clone_green',name:'GREEN CLONE',role:'Stephanie clone',place:'lab',fig:cg,at:['lab','clone_green'],color:'#4ade80',lines:{hi:'Hello. Do not mind the green. It is a good green.',a:'Blue talks. I listen. That is how we split the work.',b:'We are both a little bit Stephanie. Be careful with that.'}});
  // robots: Kayla up in the house, three more about the lab on their own (their new bodies come when the robots do)
  for(const [hex,nm,home,k,sc] of [['#ff6fae','KAYLA','mansion','kaylaStart',.8],['#8fa4c0','R-7','lab','bot1',1],['#ff9a3a','SPARK','lab','bot2',1],['#3ad0b0','TEAL','lab','bot3',1]]){const r=makeRobot(hex,{labelSprite,label:nm});r.scale.setScalar(sc);c.bot({m:r,home,k,speed:1.3+R()*.8,wait:R()*3,name:nm});}}

// ---------------- Latveria ----------------
export function buildLatveria(c){const {K,nav,sprite,person,actor}=c,{X0,X1,Z0,Z1,gate}=LATV;const St=K.b('stone'),Sd=K.b('solid'),Cb=K.b('cobble'),E=K.b('emit'),Pl=K.b('plaster'),Wd=K.b('wood');const R=rng(5150);
  const green='#2c6a44',gold='#d4a017',slate='#2d3a38';
  // courtyard cobbles and curtain wall with gate, merlons, corner towers
  // the walls' walk-blocking stays exactly as before; what you see is estates.js (2026-12-12: real-style fortress, photo stone)
  const NB=new Batch(),wo={t:2.8};wallLine(NB,nav,X0,Z0,X1,Z0,9,'#9a9a98',wo);wallLine(NB,nav,X0,Z0,X0,Z1,9,'#9a9a98',wo);wallLine(NB,nav,X1,Z0,X1,Z1,9,'#9a9a98',wo);wallLine(NB,nav,X0,Z1,X1,Z1,9,'#9a9a98',{...wo,gaps:[[gate,6,5.2]]});
  doomExterior(c,LATV,KEEP);
  for(const dx of[-2.6,0,2.6])box(Sd,gate+dx-.12,.5,Z1-.2,gate+dx+.12,5.2,Z1+.2,'#1a1a1c');box(Sd,gate-3,3.6,Z1-.2,gate+3,3.8,Z1+.2,'#1a1a1c');
  // the keep (throne hall inside) -- stone, roof, towers, warm slit windows
  shell(K.b('castle'),nav,KEEP.X0,KEEP.Z0,KEEP.X1,KEEP.Z1,18,'#d6d4ce',{s:[KEEP.door,4,5]},{tile:3.2});
  for(const [x,z] of[[KEEP.X0,KEEP.Z0],[KEEP.X1,KEEP.Z0],[KEEP.X0,KEEP.Z1],[KEEP.X1,KEEP.Z1]])nav.block(x-2.6,z-2.6,x+2.6,z+2.6,0);
  for(const dx of[-12,12]){box(E,540+dx-1.2,3.5,KEEP.Z1+.3,540+dx+1.2,14,KEEP.Z1+.34,green);box(E,540+dx-.15,3.5,KEEP.Z1+.35,540+dx+.15,14,KEEP.Z1+.38,gold);}
  // throne hall interior: estates.js (2026-12-12)
  doomInterior(c,KEEP);
  // courtyard: two doombots at the gate (its well and stalls are the town's models, latveriaTown.js)
  for(const dx of[-4.5,4.5]){const d=makeRobot('#4a5a52',{labelSprite:c.labelSprite,label:'DOOMBOT'});d.scale.setScalar(1.15);d.position.set(gate+dx,0,Z1-3);d.rotation.y=0;c.gCity.add(d);c.guards.push(d);}
  // the town below the gate: real modelled houses, square, cathedral, fountain and statue (latveriaTown.js, 2026-12-22)
  const boxes=layTown({nav,Cb,St,floorQ});
  for(const [x,z,s] of[[497,-58,1.1],[494,-72,1.2],[592,-52,1.05],[588,-24,1.1],[590,-4,1],[494,-14,1.05],[493,-38,1.15]])tree(K,nav,x,z,s,'#3f7a3a');
  c.tags.push(sprite('LATVERIA',gate,12,-10,'#8fe0a8',1.6));c.tags.push(sprite('👑 DOOM\'S KEEP',gate,50,-156,'#8fe0a8',1.2));
  const dm=person({shirt:'#3F6B3A',pants:'#2a3a2a',skin:'#9aa1a9',hair:'#2f5d2c',label:'DOOM',labelColor:'#8fe0a8',sub:'Monarch of Latveria',big:true});deco.mask(dm);deco.cape(dm,'#2c5a2a',1.3);
  actor({id:'doom',name:'DOOM',role:'Monarch of Latveria',place:'latveria',mode:'city',fig:dm,x:540,z:-144.6,yaw:0,color:'#3F6B3A',
    lines:{hi:'You stand before Doom. Speak, Mr. Burrus, and be brief.',a:'Latveria does not ask. It decides. So should you.',b:'Every kingdom is built on one man who refused to be small.'}});
  return {boxes,doorstep:{x:540,z:-88},inside:{x:540,z:-136},gate:{x:540,z:-98}};}
