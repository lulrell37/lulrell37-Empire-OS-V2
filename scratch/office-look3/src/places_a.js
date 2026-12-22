// Abraham's chapel, Wayne Manor (hall) and the Batcave under it.
import * as THREE from 'three';
import {col,cv,CT,Nav,rng,cyl} from './util.js';
import {box,tbox,floorQ,cone,roofX,roofZ,tower,wallLine,shell,pane,tree,cypress,deco,makeRobot} from './kit.js';
import {wayneExterior,wayneInterior} from './estates.js';
import {chapelExterior,chapelInterior} from './estates2.js';
import {place,tint} from './estateProps.js';

export const LY=-60;
export const CHAPEL={X0:255,X1:277,Z0:15,Z1:45,door:266};   // where its builders lay it out (their own frame)
// Moved to its own hilltop lot north-west of the city (owner, 2026-12-22, the world plan: worldPlan.js PINS "Chapel on the hill" -560,-430).
// The builders keep their numbers; places.js builds it in a group shifted by this, its walls go on the nav shifted the same way.
export const CHAPEL_SHIFT={dx:-826,dz:-460};
export const CHAPEL_W={X0:CHAPEL.X0+CHAPEL_SHIFT.dx,X1:CHAPEL.X1+CHAPEL_SHIFT.dx,Z0:CHAPEL.Z0+CHAPEL_SHIFT.dz,Z1:CHAPEL.Z1+CHAPEL_SHIFT.dz,door:CHAPEL.door+CHAPEL_SHIFT.dx};
export const WAYNE={X0:331,X1:381,Z0:-89,Z1:-59,door:356};
export const CAVE={x0:320,z0:-110,x1:392,z1:-46};
// Wayne Manor and the Batcave under it moved to the wooded hills above Gotham (owner, 2026-12-22: "wayne mannor should be in gotham";
// the world plan's pin 2260,-170). Same pattern as the chapel: their builders keep their numbers, places.js shifts them.
export const WAYNE_SHIFT={dx:1904,dz:-96};
export const WAYNE_W={X0:WAYNE.X0+WAYNE_SHIFT.dx,X1:WAYNE.X1+WAYNE_SHIFT.dx,Z0:WAYNE.Z0+WAYNE_SHIFT.dz,Z1:WAYNE.Z1+WAYNE_SHIFT.dz,door:WAYNE.door+WAYNE_SHIFT.dx};
export const CAVE_W={x0:CAVE.x0+WAYNE_SHIFT.dx,z0:CAVE.z0+WAYNE_SHIFT.dz,x1:CAVE.x1+WAYNE_SHIFT.dx,z1:CAVE.z1+WAYNE_SHIFT.dz};

export function buildChapel(c){const {K,nav,sprite,person,actor}=c,{X0,X1,Z0,Z1,door}=CHAPEL;
  // coursed stone shell; roof, tower, porch, windows and the furnishings are estates2.js (Gothic Revival parish church, 2026-12-13)
  shell(K.b('castle'),nav,X0,Z0,X1,Z1,7.5,'#efe6d6',{n:[door,4,4.6]},{tile:2.6});
  chapelExterior(c,CHAPEL);chapelInterior(c,CHAPEL);
  for(const [x,z] of[[250,24],[250,36],[282,22],[282,34],[282,44],[250,48],[260,52],[272,52]])cypress(K,nav,x,z,1.1);
  for(const [x,z] of[[248,8],[284,10],[256,2],[278,2]])tree(K,nav,x,z,.95,'#5b9b4a');
  c.tags.push(sprite('✝ CHAPEL',266,9.2,Z0-3,'#ffe8b0'));
  const ab=person({shirt:'#C89B3C',pants:'#8a6a28',skin:'#c58c5f',hair:'#e8e8e8',hairLong:true,label:'ABRAHAM',labelColor:'#e6c46a',sub:'Pastor & Spiritual Advisor',big:true});deco.robe(ab,'#e4d8b4','#C89B3C');deco.beard(ab);deco.staff(ab);
  actor({id:'abraham',name:'ABRAHAM',role:'Pastor & Spiritual Advisor',place:'chapel',mode:'city',fig:ab,x:266,z:37.5,yaw:Math.PI,color:'#C89B3C',
    lines:{hi:'Peace be with you, Mr. Burrus. Come in, sit a while.',a:'Start with what you can control today, and give the rest to God.',b:'The quiet here is the point. Nobody rushes you in this room.'}});
  return {doorstep:{x:266,z:11},inside:{x:266,z:33}};}

export function buildWayne(c){const {K,nav,sprite,person,actor}=c,{X0,X1,Z0,Z1,door}=WAYNE;const Wc=K.b('wconc'),Sd=K.b('solid'),Mb=K.b('marble'),E=K.b('emit'),Wd=K.b('wood'),St=K.b('stone');
  // limestone shell (the hall inside is unchanged); the house around it is estates.js (Elizabethan prodigy house, 2026-12-12)
  shell(K.b('ashlar'),nav,X0,Z0,X1,Z1,12.6,'#f2ead8',{s:[door,4,4.6]},{tile:2.6});
  wayneExterior(c,WAYNE);
  for(const [x,z] of[[326,-52],[386,-52],[326,-30],[386,-30],[336,-18],[376,-18]])tree(K,nav,x,z,1.15,'#3f7a3a');
  for(const z of[-58,-46,-34,-22]){for(const x of[349,363]){box(Sd,x-.1,0,z-.1,x+.1,3.6,z+.1,'#2d3036');box(E,x-.3,3.6,z-.3,x+.3,4.1,z+.3,'#ffe6a8');}}
  // ---- the hall: estates.js (2026-12-12, real furniture and materials) ----
  wayneInterior(c,WAYNE);
  c.tags.push(sprite('🕰 THE CLOCK',373.3,3.6,-86,'#9fe8ff',.8));
  c.tags.push(sprite('WAYNE MANOR',356,12.5,Z1+7,'#d8d0f0',.8));
  const bm=person({shirt:'#4A4A8A',pants:'#1a1a24',skin:'#d9b08c',hair:'#0b0b12',label:'BATMAN',labelColor:'#b8b8ff',sub:'Tactical Strategist',big:true});deco.cape(bm,'#12121a',1.2);deco.cowl(bm,'#0b0b12');deco.bat(bm);
  actor({id:'batman',name:'BATMAN',role:'Tactical Strategist',place:'wayne',mode:'city',fig:bm,x:364,z:-74,yaw:0,color:'#4A4A8A',
    lines:{hi:'Mr. Burrus. Three moves ahead. Keep up.',a:'Plan first. Act once. Never twice for the same mistake.',b:'The clock opens the way down. Not everyone gets to see what is under this house.'}});
  return {doorstep:{x:356,z:-56},inside:{x:356,z:-70},clock:{x:373.3,z:-84.6}};}

// ---------------- the Batcave (own nav, floor at y = LY) ----------------
export function buildCave(c){const {K,sprite,person,actor,mkNav}=c;const nav=mkNav(CAVE.x0,CAVE.z0,36,32,2);const R=rng(77);
  const Rk=K.b('rock'),Dk=K.b('dark'),Sd=K.b('solid'),E=K.b('emit'),G=K.b('glass');
  floorQ(Rk,CAVE.x0+2,CAVE.z0+2,CAVE.x1-2,CAVE.z1-2,0,'#d8d8ea',8);
  // rock walls: tall irregular blocks along all four edges (nav-blocked ring four metres deep)
  nav.block(CAVE.x0,CAVE.z0,CAVE.x1,CAVE.z0+5,0);nav.block(CAVE.x0,CAVE.z1-5,CAVE.x1,CAVE.z1,0);nav.block(CAVE.x0,CAVE.z0,CAVE.x0+5,CAVE.z1,0);nav.block(CAVE.x1-5,CAVE.z0,CAVE.x1,CAVE.z1,0);
  const rock=(x,z,w,d,h,j)=>tbox(Rk,x-w/2,0,z-d/2,x+w/2,h,z+d/2,'#cfcade',5);
  for(let x=CAVE.x0+2;x<CAVE.x1;x+=4.5){rock(x,CAVE.z0+2.5+R()*1.8,5.5,5+R()*3,9+R()*8);rock(x,CAVE.z1-2.5-R()*1.8,5.5,5+R()*3,8+R()*7);}
  for(let z=CAVE.z0+6;z<CAVE.z1-4;z+=4.5){rock(CAVE.x0+2.5+R()*1.8,z,5+R()*3,5.5,9+R()*8);rock(CAVE.x1-2.5-R()*1.8,z,5+R()*3,5.5,8+R()*7);}
  for(let i=0;i<26;i++){const x=CAVE.x0+7+R()*(CAVE.x1-CAVE.x0-14),z=CAVE.z0+7+R()*(CAVE.z1-CAVE.z0-14);if(R()<.5)cone(Rk,x,z,.5+R()*.7,0,1+R()*2.5,6,'#7d7a88');}  // stalagmites
  // glowing floor strips + platforms
  for(const z of[-100,-88,-76,-64])box(E,326,.02,z,386,.07,z+.25,'#3ad0ff');
  tbox(Dk,340,0,-104,372,.5,-94,'#ffffff',4);                                          // computer platform
  // batcomputer: huge screen + consoles
  const [sc,g]=cv(768,192);g.fillStyle='#04131f';g.fillRect(0,0,768,192);g.strokeStyle='#27d9ff';g.lineWidth=2;for(let i=0;i<14;i++){g.beginPath();g.moveTo(20+i*54,8);g.lineTo(20+i*54,184);g.stroke();}for(let j=0;j<4;j++){g.beginPath();g.moveTo(8,30+j*46);g.lineTo(760,30+j*46);g.stroke();}
  g.fillStyle='#ffcc33';for(let i=0;i<9;i++)g.fillRect(40+R()*680,20+R()*150,14,10);g.fillStyle='#ff4a4a';g.beginPath();g.arc(380,96,18,0,7);g.fill();g.font='bold 20px monospace';g.fillStyle='#27d9ff';g.fillText('GOTHAM · THREAT MAP',24,28);
  const scr=new THREE.Mesh(new THREE.PlaneGeometry(30,7.5),new THREE.MeshBasicMaterial({map:CT(sc,2),toneMapped:false}));scr.position.set(356,5.5,CAVE.z0+5.6);c.gCave.add(scr);
  box(Sd,336,0,CAVE.z0+5,376,.8,CAVE.z0+5.8,'#2a2c34');
  // the Batcomputer's work stations (owner, 2026-12-13: no more box consoles): steel desks on the platform, two monitors, a keyboard and a
  // desk chair each, facing the big screen; real models (estateCatalog.js), streamed like the estates' furniture
  for(const x of[344,352,360,368]){const G=c.gCave,y=.5;place(G,'desk',x,y,-99.4,0,{w:2.0});
    for(const dx of[-.45,.45])place(G,'monitor',x+dx,y+.79,-99.7,0,{h:.5});place(G,'kbd',x,y+.79,-99.15,0);tint(place(G,'deskChair',x,y,-98.2,0),{carpet:'#1c1d22'});}
  // a workshop by the Batmobile: a workbench with electronics, a tool chest, a tool cart, shelving and a storage cart
  // (east of the restroom, amenities.js 344..352 x -67..-60, and west of the Batmobile's turntable)
  { const G=c.gCave,z=-61;place(G,'scart',354.4,0,z,0);place(G,'desk',357.2,0,z,0,{w:2.0});place(G,'pcb',356.8,.79,z-.1,.2);place(G,'meter',357.7,.79,z-.2,0);
    place(G,'dlamp',356.2,.79,z-.3,0);place(G,'toolchest',360.2,0,z+.2,0);place(G,'tcart',362.6,0,z-.2,0);place(G,'shelves3',365.2,0,z+.4,0);
    nav.block(353.4,z-.9,366,z+.9,0);}   // the cave nav is a 2 m grid: this is one row of cells
  nav.block(341,-101,371.6,-96.8,0);
  // the Batmobile on a turntable
  { const bx=372,bz=-72;floorQ(E,bx-5,bz-5,bx+5,bz+5,.05,'#12384a',100);
    box(Sd,bx-3.2,.3,bz-1.2,bx+3.2,1.1,bz+1.2,'#0c0c12');box(Sd,bx-1.2,1.1,bz-.9,bx+1.3,1.7,bz+.9,'#14141c');box(E,bx-1.1,1.2,bz-.8,bx+1.2,1.6,bz+.8,'#1a3a4a');
    box(Sd,bx-3.9,.5,bz-.3,bx-3.2,1.6,bz+.3,'#0c0c12');box(Sd,bx-3.9,1.6,bz-1.9,bx-3.2,2.6,bz-1.1,'#0c0c12');box(Sd,bx-3.9,1.6,bz+1.1,bx-3.2,2.6,bz+1.9,'#0c0c12');box(Sd,bx+2.4,.3,bz-1.5,bx+3.3,.9,bz+1.5,'#16161e');
    for(const [wx,wz] of[[-2,-1.3],[-2,1.3],[2,-1.3],[2,1.3]])cyl(Sd,bx+wx,bz+wz,.55,0,.5,10,col('#15151a'),1,1,1);
    box(E,bx+3.2,.55,bz-1.1,bx+3.3,.8,bz-.5,'#ff3a3a');box(E,bx+3.2,.55,bz+.5,bx+3.3,.8,bz+1.1,'#ff3a3a');nav.block(bx-4.2,bz-2.4,bx+3.6,bz+2.4,0);}
  // suit cases on the west wall
  for(const z of[-96,-90,-84,-78]){box(Sd,327,0,z-1.3,330,.6,z+1.3,'#2a2c34');box(G,327.2,.6,z-1.2,329.8,5,z+1.2,'#a8e0ff');box(Sd,328.2,.6,z-.4,328.8,4.4,z+.4,'#101018');box(E,328,4.4,z-.5,329,4.8,z+.5,'#3ad0ff');nav.block(326.9,z-1.3,330.1,z+1.3,0);}
  // water pool + giant penny + signal
  floorQ(G,366,-56,388,-50,.1,'#3a8fd0',100);nav.block(366,-56,388,-50,0);
  { const penny=new THREE.Mesh(new THREE.CylinderGeometry(3.4,3.4,.7,28),new THREE.MeshStandardMaterial({color:0xb9703a,metalness:.7,roughness:.35}));penny.rotation.z=Math.PI/2;penny.position.set(386,3.6,-93);penny.rotation.y=.4;c.gCave.add(penny);box(Sd,384.6,0,-95,387.6,.5,-91,'#2a2c34');nav.block(384.5,-95.5,388,-90.5,0);
    const beam=new THREE.Mesh(new THREE.CylinderGeometry(1.4,5,26,16,1,true),new THREE.MeshBasicMaterial({color:0x9fe8ff,transparent:true,opacity:.16,depthWrite:false,side:THREE.DoubleSide}));beam.position.set(380,13,-62);c.gCave.add(beam);box(Sd,378.4,0,-63.6,381.6,1.1,-60.4,'#23252d');nav.block(378.2,-63.8,381.8,-60.2,0);c.anim.push(dt=>{beam.rotation.y+=dt*.3;});}
  // training dummy + lift pad back up to the manor
  box(Sd,338,0,-80,342,.4,-76,'#3a3a44');box(Sd,339.6,.4,-78.4,340.4,2.6,-77.6,'#6a4a2a');nav.block(337.9,-80.1,342.1,-75.9,0);
  const pad=new THREE.Mesh(new THREE.CylinderGeometry(3,3,.25,24),new THREE.MeshBasicMaterial({color:0x35d0ff,toneMapped:false}));pad.position.set(334,.12,-56);c.gCave.add(pad);c.anim.push((dt,t)=>{pad.material.color.setHSL(.53,1,.45+Math.sin(t*3)*.12);});
  c.tags.push(sprite('▲ UP TO THE MANOR',334,5,-56,'#9fe8ff',1,c.gCave));c.tags.push(sprite('BATCAVE',356,10,-102,'#b8b8ff',1.4,c.gCave));
  // bats
  const bats=[];for(let i=0;i<12;i++){const b=new THREE.Mesh(new THREE.ConeGeometry(.3,.5,3),new THREE.MeshBasicMaterial({color:0x0a0a10}));b.scale.set(2.2,.4,1);c.gCave.add(b);bats.push({b,r:8+R()*22,y:9+R()*7,ph:R()*6,sp:.4+R()*.5,cx:356+(R()-.5)*14,cz:-76+(R()-.5)*14});}
  c.anim.push((dt,t)=>{for(const o of bats){const a=o.ph+t*o.sp;o.b.position.set(o.cx+Math.cos(a)*o.r,o.y+Math.sin(t*3+o.ph)*.6,o.cz+Math.sin(a)*o.r*.6);o.b.rotation.y=-a;o.b.rotation.z=Math.sin(t*14+o.ph)*.5;}});
  return {nav,spawn:{x:334,z:-61},pad:{x:334,z:-56},computer:{x:356,z:-95}};}
