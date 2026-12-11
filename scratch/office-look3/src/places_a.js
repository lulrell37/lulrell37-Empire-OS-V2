// Abraham's chapel, Wayne Manor (hall) and the Batcave under it.
import * as THREE from 'three';
import {col,cv,CT,Nav,rng,cyl} from './util.js';
import {box,tbox,floorQ,cone,roofX,roofZ,tower,wallLine,shell,pane,tree,cypress,deco,makeRobot} from './kit.js';

export const LY=-60;
export const CHAPEL={X0:255,X1:277,Z0:15,Z1:45,door:266};
export const WAYNE={X0:331,X1:381,Z0:-89,Z1:-59,door:356};
export const CAVE={x0:320,z0:-110,x1:392,z1:-46};

export function buildChapel(c){const {K,nav,sprite,person,actor}=c,{X0,X1,Z0,Z1,door}=CHAPEL;const S=K.b('stone'),W=K.b('wood'),Sd=K.b('solid'),E=K.b('emit');
  shell(S,nav,X0,Z0,X1,Z1,7.5,'#d9d2c4',{n:[door,4,4.6]},{tile:4});
  roofZ(K.b('roof_chapel'),X0-.3,Z0-.3,X1+.3,Z1+.3,7.5,4.6,'#4a5560','#3f4952',.7);
  // bell tower at the front-left corner, spire, cross
  tbox(S,251,0,8,261,16,17,'#e2dccf',4);nav.block(251,8,261,17,0);cone(Sd,256,12.5,6,16,24,8,'#4a5560');
  box(E,255.8,24,12.3,256.2,27.6,12.7,'#f2c230');box(E,255,26,12.3,257,26.4,12.7,'#f2c230');pane(E,'z',8,254,258,10,13,'#3a2a14',.05);
  for(const[zz,sd]of[[8,-1],[17,1]])pane(E,'z',zz,253.5,258.5,9.5,13.5,'#f2c27a',.06*sd+.02*sd);
  // porch over the door, steps
  tbox(S,263,0,9.5,269,.5,15,'#cfc8ba',2);roofZ(Sd,262.8,9,269.2,13,4.4,2.2,'#4a5560','#4a5560',.3);for(const x of[263.3,268.7])cyl(S,x,10,.28,0,4.4,8,col('#e8e2d6'),1,2,2);nav.block(262.7,9.6,263.9,10.4,0);nav.block(268.1,9.6,269.3,10.4,0);
  // stained glass along both long walls and over the altar
  const cols=['#d94a4a','#e0a82e','#3d8bd9','#4aa86a','#9b5ad9'];
  for(let i=0;i<5;i++){const z=20+i*5;pane(E,'x',X0,z,z+1.7,2.4,6.2,cols[i]);pane(E,'x',X1,z,z+1.7,2.4,6.2,cols[(i+2)%5]);}
  pane(E,'z',Z1,262,270,3,7,'#f2d98a',.32);box(E,264.6,2.2,44.6,267.4,2.6,44.9,'#f2c230');
  // floor, carpet, pews, altar, cross
  floorQ(W,X0+.3,Z0+.3,X1-.3,Z1-.3,.02,'#c9a77c',4);floorQ(Sd,264,Z0+2,268,40,.05,'#7a1f2a');
  for(let i=0;i<8;i++){const z=21+i*2.8;box(Sd,258,0,z,263.8,.95,z+1,'#6a4528');box(Sd,258,.95,z+.8,263.8,1.9,z+1,'#6a4528');box(Sd,268.2,0,z,274,.95,z+1,'#6a4528');box(Sd,268.2,.95,z+.8,274,1.9,z+1,'#6a4528');nav.block(258,z,263.9,z+1,0);nav.block(268.1,z,274,z+1,0);}
  tbox(S,258.5,0,40,273.5,.5,44.2,'#cfc8ba',2);box(Sd,262,.5,41.4,270,1.6,42.6,'#f4f1ea');box(Sd,262.2,1.6,41.5,269.8,1.66,42.5,'#7a1f2a');
  box(E,265.8,2.6,44.1,266.2,7.4,44.5,'#f2c230');box(E,264.6,5.6,44.1,267.4,6,44.5,'#f2c230');
  for(const x of[263.6,268.4])box(E,x-.08,1.6,41.9,x+.08,2.1,42.1,'#ffd9a0');
  box(Sd,259.5,.5,38.5,261.3,1.9,40,'#6a4528');box(Sd,271,0,16.6,272.4,1.1,18,'#aaa497');   // pulpit, font
  nav.block(259.4,38.4,261.4,40,0);nav.block(270.9,16.5,272.5,18.1,0);nav.block(262,41.3,270,42.7,0);
  // quiet garden outside: cobble path from the road, cypress and trees, benches
  floorQ(K.b('cobble'),263,5,269,Z0-.4,.03,'#ffffff',3);floorQ(K.b('cobble'),262,Z0-.4-.01,270,Z0+.3,.03,'#ffffff',3);
  for(const [x,z] of[[250,24],[250,36],[282,22],[282,34],[282,44],[250,48],[260,52],[272,52]])cypress(K,nav,x,z,1.1);
  for(const [x,z] of[[248,8],[284,10],[256,2],[278,2]])tree(K,nav,x,z,.95,'#5b9b4a');
  for(const [x,z] of[[259,7],[273,7]]){box(Sd,x-1.2,.4,z,x+1.2,.55,z+.6,'#7a5636');box(Sd,x-1.2,.4,z+.5,x+1.2,1.1,z+.6,'#7a5636');box(Sd,x-1.1,0,z+.1,x-.9,.4,z+.5,'#444');box(Sd,x+.9,0,z+.1,x+1.1,.4,z+.5,'#444');nav.block(x-1.3,z-.1,x+1.3,z+.8,0);}
  c.tags.push(sprite('✝ CHAPEL',266,9.2,Z0-3,'#ffe8b0'));
  const ab=person({id:'abraham',shirt:'#C89B3C',pants:'#8a6a28',skin:'#c58c5f',hair:'#e8e8e8',hairLong:true,label:'ABRAHAM',labelColor:'#e6c46a',sub:'Pastor & Spiritual Advisor',big:true});deco.robe(ab,'#e4d8b4','#C89B3C');deco.beard(ab);deco.staff(ab);
  actor({id:'abraham',name:'ABRAHAM',role:'Pastor & Spiritual Advisor',place:'chapel',mode:'city',fig:ab,x:266,z:37.5,yaw:Math.PI,color:'#C89B3C',
    lines:{hi:'Peace be with you, Mr. Burrus. Come in, sit a while.',a:'Start with what you can control today, and give the rest to God.',b:'The quiet here is the point. Nobody rushes you in this room.'}});
  return {doorstep:{x:266,z:11},inside:{x:266,z:33}};}

export function buildWayne(c){const {K,nav,sprite,person,actor}=c,{X0,X1,Z0,Z1,door}=WAYNE;const Wc=K.b('wconc'),Sd=K.b('solid'),Mb=K.b('marble'),E=K.b('emit'),Wd=K.b('wood'),St=K.b('stone');
  shell(Wc,nav,X0,Z0,X1,Z1,10.8,'#b3aea4',{s:[door,4,4.6]},{tile:24,tileH:28.8});
  roofX(K.b('roof_wayne'),X0-.4,Z0-.4,X1+.4,Z1+.4,10.8,4.6,'#383e4c','#323847',.8);
  for(const x of[X0+8,X1-8])for(const z of[Z0+7])box(K.b('roof_wayne'),x-.9,10.8,z-.9,x+.9,16.6,z+.9,'#5a4a42');
  for(const [x,z] of [[X0-.5,Z1+.5],[X1+.5,Z1+.5],[X0-.5,Z0-.5],[X1+.5,Z0-.5]]){tower(K,'wconc','solid',x,z,3.4,0,15,8,'#2b3040','#a9a59d');nav.block(x-3.4,z-3.4,x+3.4,z+3.4,0);}
  // portico
  tbox(St,346,0,Z1,366,.2,Z1+6,'#cfc8ba',2);box(Sd,346,4.6,Z1,366,5.2,Z1+6,'#d8d2c6');roofX(Sd,345.6,Z1-.2,366.4,Z1+6.2,5.2,1.8,'#383e4c','#383e4c',.1);
  for(const x of[347,351,361,365]){cyl(St,x,Z1+5,.4,0,4.6,10,col('#e8e2d6'),1,2,2);nav.block(x-.5,Z1+4.5,x+.5,Z1+5.5,0);}
  for(let i=0;i<4;i++)box(Sd,345-i*.2,0,Z1+6+i*.6,367+i*.2,.2*(4-i),Z1+6.6+i*.6,'#cfc8ba');
  // drive, lawn hedges, lamps
  floorQ(K.b('cobble'),351,-60,361,-6,.03,'#ffffff',3);floorQ(K.b('cobble'),351,-6,361,-6,.03,'#ffffff',3);
  for(const x of[338,344,368,374])for(const z of[-50,-40,-30]){box(Sd,x-2,0,z-.7,x+2,1.4,z+.7,'#3d7a3c');nav.block(x-2,z-.7,x+2,z+.7,0);}
  for(const [x,z] of[[326,-52],[386,-52],[326,-30],[386,-30],[336,-18],[376,-18]])tree(K,nav,x,z,1.15,'#3f7a3a');
  for(const z of[-58,-46,-34,-22]){for(const x of[349,363]){box(Sd,x-.1,0,z-.1,x+.1,3.6,z+.1,'#2d3036');box(E,x-.3,3.6,z-.3,x+.3,4.1,z+.3,'#ffe6a8');}}
  // ---- hall ----
  floorQ(Mb,X0+.3,Z0+.3,X1-.3,Z1-.3,.02,'#ffffff',8);floorQ(Sd,352,Z0+2,360,Z1-.3,.04,'#6a1f28');
  for(let i=0;i<8;i++){box(Sd,344,i*.5,Z0+.5+i*1.1,368,i*.5+.5,Z0+1.6+i*1.1,'#e2dccf');}nav.block(343.9,Z0+.4,368.1,Z0+9.4,0);
  box(Sd,331.4,0,-77,334,3.2,-71,'#6c6862');box(E,331.9,.3,-76.2,332.3,1.6,-71.8,'#ff9a3a');nav.block(331.3,-77,334.1,-71,0);              // fireplace
  box(Sd,339,.8,-76,350,1.05,-72,'#4a301c');for(let i=0;i<6;i++){box(Sd,339.2+i*1.9,0,-76.4,339.6+i*1.9,.8,-76,'#3a2412');box(Sd,339.2+i*1.9,0,-72,339.6+i*1.9,.8,-71.6,'#3a2412');}nav.block(338.8,-76.5,350.2,-71.5,0);
  for(const z of[-85,-80,-75,-70])box(Sd,378.5,0,z-1.6,380.6,3.6,z+1.6,'#4a301c');nav.block(378.4,-87,380.7,-67,0);
  for(const x of[336,342,370,376]){box(Sd,x-.5,0,-87.4,x+.5,.4,-86.4,'#8a8d94');cyl(Sd,x,-86.9,.35,.4,2.5,8,col('#9aa0a8'),1,1,1);box(Sd,x-.5,2.5,-87.4,x+.5,3.1,-86.4,'#8a8d94');nav.block(x-.8,-87.5,x+.8,-86.3,0);}
  for(const x of[340,347,365,372]){box(E,x-1.4,3.4,-88.6,x+1.4,6.2,-88.5,'#d4a017');box(Sd,x-1.2,3.6,-88.58,x+1.2,6,-88.52,'#2a1a14');}
  // chandelier
  { const ring=new THREE.Mesh(new THREE.TorusGeometry(2.6,.12,6,24),new THREE.MeshBasicMaterial({color:0xffe2a0}));ring.rotation.x=Math.PI/2;ring.position.set(356,8.2,-74);c.gWayne.add(ring);}
  // grandfather clock (the way down)
  box(Sd,372,0,-88.2,374.6,4.2,-86.6,'#5a3a22');box(E,372.4,2.6,-86.7,374.2,3.9,-86.6,'#f0e6c8');box(E,372.7,.6,-86.7,373.9,2.1,-86.6,'#3a2a18');nav.block(371.9,-88.5,374.7,-86.5,0);
  c.tags.push(sprite('🕰 THE CLOCK',373.3,5.2,-86,'#9fe8ff',.8));
  c.tags.push(sprite('WAYNE MANOR',356,12.5,Z1+7,'#d8d0f0',.8));
  const bm=person({id:'batman',shirt:'#4A4A8A',pants:'#1a1a24',skin:'#d9b08c',hair:'#0b0b12',label:'BATMAN',labelColor:'#b8b8ff',sub:'Tactical Strategist',big:true});deco.cape(bm,'#12121a',1.2);deco.cowl(bm,'#0b0b12');deco.bat(bm);
  actor({id:'batman',name:'BATMAN',role:'Tactical Strategist',place:'wayne',mode:'city',fig:bm,x:364,z:-74,yaw:0,color:'#4A4A8A',
    lines:{hi:'Mr. Burrus. Three moves ahead. Keep up.',a:'Plan first. Act once. Never twice for the same mistake.',b:'The clock opens the way down. Not everyone gets to see what is under this house.'}});
  return {doorstep:{x:356,z:-52},inside:{x:356,z:-70},clock:{x:373.3,z:-84.6}};}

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
  for(const x of[344,352,360,368]){box(Sd,x-2.4,0,-100,x+2.4,1.1,-97.4,'#23252d');box(E,x-2.2,1.1,-99.8,x+2.2,2.2,-99.7,'#1a6f9c');box(E,x-2.2,1.12,-99,x+2.2,1.16,-97.6,'#3ad0ff');}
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
