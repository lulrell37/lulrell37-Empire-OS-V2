// The mansion (Stephanie + Malaysia), Latveria (Doom), and the big underground lab.
import * as THREE from 'three';
import {col,cv,CT,Nav,rng,cyl} from './util.js';
import {box,tbox,floorQ,cone,roofX,roofZ,tower,wallLine,shell,pane,tree,cypress,deco,makeRobot} from './kit.js';
import {LY} from './places_a.js';

export const MANSION={X0:401,X1:453,Z0:19,Z1:55,door:426};
export const LATV={X0:489,X1:591,Z0:-163,Z1:-95,gate:540};
export const KEEP={X0:521,X1:559,Z0:-151,Z1:-121,door:540};
export const LAB={x0:380,z0:4,x1:480,z1:76};

export function buildMansion(c){const {K,nav,sprite,person,actor}=c,{X0,X1,Z0,Z1,door}=MANSION;const Wc=K.b('wconc'),Sd=K.b('solid'),Mb=K.b('marble'),E=K.b('emit'),G=K.b('glass'),St=K.b('stone');
  shell(Wc,nav,X0,Z0,X1,Z1,7.6,'#fff0d8',{n:[door,4,4.6]},{tile:24,tileH:28.8});
  roofX(K.b('roof_mansion'),X0-.5,Z0-.5,X1+.5,Z1+.5,7.6,3.6,'#7a4636','#6e3f31',.9);for(const x of[410,442])box(K.b('roof_mansion'),x-.8,7.6,28-.8,x+.8,12,28+.8,'#8a5a46');
  // portico with columns, balcony, entry steps
  tbox(St,416,0,Z0-6,436,.2,Z0,'#e2dccf',2);box(Sd,416,4.4,Z0-6,436,5,Z0,'#ece6da');roofX(Sd,415.6,Z0-6.2,436.4,Z0+.2,5,1.8,'#7a4636','#7a4636',.1);
  for(const x of[417,421,431,435]){cyl(St,x,Z0-5,.4,0,4.4,10,col('#f1ece2'),1,2,2);nav.block(x-.5,Z0-5.5,x+.5,Z0-4.5,0);}
  box(Sd,423,5,Z0-6,429,6,Z0-5.8,'#e8e2d6');
  // pool (west), gardens, drive
  floorQ(G,386,24,398,48,.12,'#4ab4e0',100);box(Sd,385,0,23,399,.2,24,'#efe8d8');box(Sd,385,0,48,399,.2,49,'#efe8d8');box(Sd,385,0,24,386,.2,48,'#efe8d8');box(Sd,398,0,24,399,.2,48,'#efe8d8');nav.block(384.5,22.5,399.5,49.5,0);
  floorQ(K.b('cobble'),420,5,432,Z0-6,.03,'#ffffff',3);
  for(const [x,z] of[[404,8],[448,8],[396,60],[458,60],[408,66],[444,66],[462,32],[462,44]])tree(K,nav,x,z,1.2,'#4f8a42');
  for(const x of[408,414,438,444]){box(Sd,x-2,0,10,x+2,1.2,11.4,'#3d7a3c');nav.block(x-2,10,x+2,11.4,0);}
  for(const z of[8,14]){for(const x of[419,433]){box(Sd,x-.1,0,z-.1,x+.1,3.4,z+.1,'#2d3036');box(E,x-.3,3.4,z-.3,x+.3,3.9,z+.3,'#ffe6a8');}}
  // ---- ground floor (marble), gallery on the west, glass lift ----
  floorQ(Mb,X0+.3,Z0+.3,X1-.3,Z1-.3,.02,'#a89f92',8);floorQ(Sd,404,Z0+2,448,Z1-.3,.04,'#b79fb0');
  box(Sd,X0+.3,3.7,Z0+1,X0+7,4,Z1-1,'#d8ccb8');box(Sd,X0+6.8,4,Z0+1,X0+7,5.1,Z1-1,'#8a7a62');nav.block(X0+.2,Z0+1,X0+7.1,Z1-1,0);
  { const sh=new THREE.Mesh(new THREE.CylinderGeometry(1.8,1.8,7.2,18,1,true),new THREE.MeshStandardMaterial({color:0xaee4ff,transparent:true,opacity:.3,roughness:.05,metalness:.3,depthWrite:false,side:THREE.DoubleSide}));sh.position.set(412,3.6,33);c.gCity.add(sh);
    cyl(Sd,412,33,1.9,0,.25,18,col('#cfd4da'),1,1,1);nav.block(409.8,30.8,414.2,35.2,0);
    const hb=makeRobot('#ff6fae',{labelSprite:c.labelSprite,label:'HOUSEBOT'});hb.scale.setScalar(.8);hb.position.set(412,.1,33);c.gCity.add(hb);c.anim.push((dt,t)=>{if(c.mode()==='lab')return;const u=(Math.sin(t*.45)+1)/2;hb.position.y=.1+u*3.8;hb.rotation.y=Math.sin(t*.3)*.9;});c.hooks.houseBot=hb;}
  // lounge: sofas, rug, TV, plants; dining; kitchen island
  floorQ(Sd,416,34,438,48,.05,'#a97f88');
  box(Sd,416.5,0,46,426,.9,48,'#d86b8c');box(Sd,416.5,.9,47.4,426,1.9,48,'#d86b8c');box(Sd,416,0,34.5,418,.9,45,'#d86b8c');box(Sd,416,.9,34.5,416.6,1.9,45,'#d86b8c');nav.block(416.4,45.9,426.1,48.1,0);nav.block(415.9,34.4,418.1,45.1,0);
  box(Sd,423,.2,38.5,430,.7,42,'#6a4528');nav.block(422.9,38.4,430.1,42.1,0);
  box(Sd,430,0,Z1-1.8,442,2.4,Z1-.6,'#2a2a30');box(E,430.3,.4,Z1-1.75,441.7,2.2,Z1-1.7,'#2a4a7a');nav.block(429.9,Z1-1.9,442.1,Z1-.5,0);
  box(Sd,436,.1,24,448,.9,30,'#7a5636');for(let i=0;i<4;i++){box(Sd,437+i*3,0,22.5,438.2+i*3,.7,23.7,'#d8c8a0');box(Sd,437+i*3,0,30.3,438.2+i*3,.7,31.5,'#d8c8a0');}nav.block(435.9,22.4,448.1,31.6,0);
  box(Sd,408,0,40,414,1.1,46,'#e8e2d6');box(Sd,408,1.1,40,414,1.2,46,'#2a2a30');nav.block(407.9,39.9,414.1,46.1,0);
  for(const [x,z] of[[428,24],[446,36],[410,52],[444,52]]){cyl(Sd,x,z,.5,0,.7,8,col('#a06a42'),1,1,1);cone(Sd,x,z,1,.7,2.8,7,'#3a8a44');nav.block(x-.6,z-.6,x+.6,z+.6,0);}
  { const ring=new THREE.Mesh(new THREE.TorusGeometry(3,.12,6,24),new THREE.MeshBasicMaterial({color:0xffe2a0}));ring.rotation.x=Math.PI/2;ring.position.set(426,6.6,38);c.gCity.add(ring);}
  // hatch down to the lab
  const hp=new THREE.Mesh(new THREE.CylinderGeometry(2.6,2.6,.2,24),new THREE.MeshBasicMaterial({color:0xff4d79,toneMapped:false}));hp.position.set(446,.1,48);c.gCity.add(hp);c.anim.push((dt,t)=>{hp.material.color.setHSL(.96,1,.5+Math.sin(t*3)*.1);});
  c.tags.push(sprite('▼ LAB — go downstairs',446,4.6,48,'#ffb0cc',.9));c.tags.push(sprite('THE MANSION',426,10,Z0-8,'#ffd0e6'));
  // Stephanie (photo outfit: white zip-up, pink boots, pink bag) + Malaysia (placeholder look)
  const st=person({id:'stephanie',shirt:'#f4f4f8',pants:'#f1f1f4',skin:'#e6b894',hair:'#ff7eb6',hairLong:true,collar:'#ff4d79',label:'S.T.E.P.H.A.N.I.E.',labelColor:'#ff8ab4',sub:'Scientist',big:true});deco.boots(st,'#ff8ac0');
  { const bag=new THREE.Mesh(new THREE.BoxGeometry(.2,.17,.08),new THREE.MeshStandardMaterial({color:0xff9ccb,roughness:.5}));bag.position.set(.36,-.1,.05);st.userData.P.hips.add(bag);}
  actor({id:'stephanie_home',name:'S.T.E.P.H.A.N.I.E.',role:'Scientist · lives here with Malaysia',place:'mansion',mode:'city',fig:st,x:431,z:44,yaw:0,color:'#ff6fa8',
    lines:{hi:'Welcome to the mansion! Malaysia and I just got settled.',a:'The lab is the whole basement. Do not touch the pink button.',b:'I do whatever I want, and somehow it works out.'}});
  const my=person({id:'malaysia',shirt:'#b9a4ff',pants:'#24242c',skin:'#c58c5f',hair:'#2a1a14',hairLong:true,label:'MALAYSIA',labelColor:'#d8c8ff',sub:'(placeholder look)',big:true});
  actor({id:'malaysia',name:'MALAYSIA',role:"Stephanie's girlfriend · placeholder look until a photo arrives",place:'mansion',mode:'city',fig:my,x:434.5,z:44,yaw:0,color:'#b9a4ff',
    lines:{hi:'Hi, Mr. Burrus. Make yourself at home.',a:'Steph says the lab is safe. I am not so sure about the alien.',b:'We used to dream about a place like this.'}});
  return {doorstep:{x:426,z:13},inside:{x:426,z:36},hatch:{x:446,z:48}};}

// ---------------- Latveria ----------------
export function buildLatveria(c){const {K,nav,sprite,person,actor}=c,{X0,X1,Z0,Z1,gate}=LATV;const St=K.b('stone'),Sd=K.b('solid'),Cb=K.b('cobble'),E=K.b('emit'),Pl=K.b('plaster'),Wd=K.b('wood');const R=rng(5150);
  const green='#2c6a44',gold='#d4a017',slate='#2d3a38';
  // courtyard cobbles and curtain wall with gate, merlons, corner towers
  floorQ(Cb,X0,Z0,X1,Z1,.03,'#ffffff',3);
  wallLine(St,nav,X0,Z0,X1,Z0,9,'#9a9a98',{});wallLine(St,nav,X0,Z0,X0,Z1,9,'#9a9a98',{});wallLine(St,nav,X1,Z0,X1,Z1,9,'#9a9a98',{});wallLine(St,nav,X0,Z1,X1,Z1,9,'#9a9a98',{gaps:[[gate,6,5.2]]});
  for(let x=X0;x<=X1;x+=3){if(Math.abs(x-gate)>4)box(St,x-.6,9,Z1-.4,x+.6,10,Z1+.4,'#9a9a98');box(St,x-.6,9,Z0-.4,x+.6,10,Z0+.4,'#9a9a98');}
  for(let z=Z0;z<=Z1;z+=3){box(St,X0-.4,9,z-.6,X0+.4,10,z+.6,'#9a9a98');box(St,X1-.4,9,z-.6,X1+.4,10,z+.6,'#9a9a98');}
  for(const [x,z,r,h] of[[X0,Z0,6,17],[X1,Z0,6,17],[X0,Z1,6,17],[X1,Z1,6,17],[gate-9,Z1,4,13],[gate+9,Z1,4,13]]){cyl(St,x,z,r,0,h,14,col('#8e8e8c'),1,4,5);cone(Sd,x,z,r+.8,h,h+r*1.9,14,green);box(E,x-.1,h+r*1.9,z-.1,x+.1,h+r*1.9+2.5,z+.1,gold);nav.block(x-r,z-r,x+r,z+r,0);}
  for(const dx of[-2.6,0,2.6])box(Sd,gate+dx-.12,.5,Z1-.2,gate+dx+.12,5.2,Z1+.2,'#1a1a1c');box(Sd,gate-3,3.6,Z1-.2,gate+3,3.8,Z1+.2,'#1a1a1c');
  for(const dx of[-13,13])for(const dz of[-.5]){box(E,gate+dx-.7,2.5,Z1+.5,gate+dx+.7,8,Z1+.55,green);box(E,gate+dx-.1,2.5,Z1+.56,gate+dx+.1,8,Z1+.6,gold);}
  // the keep (throne hall inside) -- stone, roof, towers, warm slit windows
  shell(St,nav,KEEP.X0,KEEP.Z0,KEEP.X1,KEEP.Z1,18,'#8d8f90',{s:[KEEP.door,4,5]},{tile:4});
  roofX(K.b('roof_keep'),KEEP.X0-.8,KEEP.Z0-.8,KEEP.X1+.8,KEEP.Z1+.8,18,9,slate,'#243030',1);
  for(const [x,z] of[[KEEP.X0,KEEP.Z0],[KEEP.X1,KEEP.Z0],[KEEP.X0,KEEP.Z1],[KEEP.X1,KEEP.Z1]]){cyl(St,x,z,3.6,0,23,12,col('#8d8f90'),1,4,5);cone(Sd,x,z,4.4,23,32,12,green);nav.block(x-3.6,z-3.6,x+3.6,z+3.6,0);}
  cyl(St,540,-156,6,0,30,14,col('#838587'),1,4,5);cone(Sd,540,-156,7,30,44,14,green);box(E,539.8,44,-156.2,540.2,48,-155.8,gold);nav.block(534,-162,546,-150,0);
  for(let i=0;i<7;i++){const x=525+i*5;pane(E,'z',KEEP.Z1,x,x+1,6,11,'#ffc86a',.3);pane(E,'z',KEEP.Z1,x,x+1,12.5,16,'#ffc86a',.3);}
  for(const dx of[-12,12]){box(E,540+dx-1.2,3.5,KEEP.Z1+.3,540+dx+1.2,14,KEEP.Z1+.34,green);box(E,540+dx-.15,3.5,KEEP.Z1+.35,540+dx+.15,14,KEEP.Z1+.38,gold);}
  // throne hall interior
  floorQ(K.b('marble'),KEEP.X0+.3,KEEP.Z0+.3,KEEP.X1-.3,KEEP.Z1-.3,.04,'#8a8a90',8);floorQ(Sd,538,KEEP.Z0+8,542,KEEP.Z1-.4,.07,'#7a1f2a');
  for(let i=0;i<3;i++)box(Sd,533+i*0,i*.4,-151+i*1.6,547,i*.4+.4,-149.4+i*1.6,'#3a3a40');
  box(Sd,538,1.2,-150.6,542,2.4,-149.6,'#26262c');box(Sd,537.4,2.4,-150.8,538.4,6.4,-149.6,'#26262c');box(Sd,541.6,2.4,-150.8,542.6,6.4,-149.6,'#26262c');box(Sd,538.4,2.4,-150.8,541.6,5,-150.2,'#1c1c22');box(E,539.4,4,-150.15,540.6,4.8,-150.1,gold);
  for(const x of[527,533,547,553])for(const z of[-142,-133,-126]){cyl(St,x,z,.9,0,15,10,col('#9a9a9c'),1,3,3);nav.block(x-1,z-1,x+1,z+1,0);}
  for(const x of[528,552])for(const z of[-146]){box(E,x-1.4,4,-150.7,x+1.4,12,-150.65,green);box(E,x-.12,4,-150.64,x+.12,12,-150.6,gold);}
  for(const [x,z] of[[535,-124],[545,-124],[524,-148],[556,-148]]){cyl(Sd,x,z,.5,0,1.2,8,col('#3a3a3e'),1,1,1);box(E,x-.35,1.2,z-.35,x+.35,1.9,z+.35,'#ff8a2a');}
  nav.block(536,-151,544,-148.6,0);
  // courtyard: well, stalls, two doombots at the gate
  cyl(St,510,-110,2.1,0,1.2,10,col('#8e8e8c'),1,2,2);nav.block(507.8,-112.2,512.2,-107.8,0);
  for(const [x,col2] of[[570,'#b0452a'],[578,'#2c6a44']]){box(Sd,x-3,0,-108,x+3,1.1,-105,'#6a4528');box(E,x-3.3,3.2,-109,x+3.3,3.4,-104.4,col2);box(Sd,x-3.1,0,-108.1,x-2.9,3.2,-107.9,'#4a301c');box(Sd,x+2.9,0,-108.1,x+3.1,3.2,-107.9,'#4a301c');nav.block(x-3.2,-108.2,x+3.2,-104.4,0);}
  for(const dx of[-4.5,4.5]){const d=makeRobot('#4a5a52',{labelSprite:c.labelSprite,label:'DOOMBOT'});d.scale.setScalar(1.15);d.position.set(gate+dx,0,Z1-3);d.rotation.y=0;c.gCity.add(d);c.guards.push(d);}
  // the town: cobbled main street, half-timbered houses, plaza with Doom's statue
  floorQ(Cb,gate-6,Z1,gate+6,-10,.03,'#ffffff',3);floorQ(Cb,gate-18,-76,gate+18,-52,.035,'#ffffff',3);
  const house=(cx,cz,w,d,h,roof,face)=>{const x0=cx-w/2,x1=cx+w/2,z0=cz-d/2,z1=cz+d/2;tbox(Pl,x0,0,z0,x1,h,z1,'#f2e8d2',4);
    for(const x of[x0,x1-.4,cx-.2]){box(Wd,x,0,z1,x+.4,h,z1+.12,'#3a2616');box(Wd,x,0,z0-.12,x+.4,h,z0,'#3a2616');}box(Wd,x0,h*.5,z1,x1,h*.5+.35,z1+.12,'#3a2616');box(Wd,x0,h*.5,z0-.12,x1,h*.5+.35,z0,'#3a2616');
    roofZ(Sd,x0-.2,z0-.5,x1+.2,z1+.5,h,5.2,roof,roof,.5);box(Sd,x1-2,h,z0+1,x1-1.2,h+6.3,z0+1.8,'#5a4a42');
    box(Wd,cx-.8,0,face>0?z1:z0-.1,cx+.8,2.2,face>0?z1+.1:z0,'#4a2a16');pane(E,'z',face>0?z1:z0,x0+1.2,x0+2.6,1.6,3,'#ffd890',.1);pane(E,'z',face>0?z1:z0,x1-2.6,x1-1.2,1.6,3,'#ffd890',.1);
    nav.block(x0-.2,z0-.2,x1+.2,z1+.2,0);};
  let k=0;for(let z=-20;z>=-92;z-=10){if(z<-52&&z>-79)continue;const w=8+R()*3,d=8+R()*2,h=5+R()*2;const rc=['#8b3a2a','#6b4a3a','#3d4a48'][k++%3];house(gate-14-w/2,z,w,d,h,rc,1);house(gate+14+w/2,z-2,w,d,h+(R()-.5),['#6b4a3a','#8b3a2a','#3d4a48'][k%3],-1);}
  cyl(St,gate,-64,2.4,0,.8,14,col('#8e8e8c'),1,2,2);cyl(Sd,gate,-64,.5,.8,3.4,8,col('#6a6e70'),1,1,1);nav.block(gate-2.5,-66.5,gate+2.5,-61.5,0);
  box(St,gate-1.4,0,-78.4,gate+1.4,1.3,-75.6,'#8e8e8c');nav.block(gate-1.5,-78.5,gate+1.5,-75.5,0);
  { const sf=person({shirt:'#8d949c',pants:'#8d949c',skin:'#9aa1a9',hair:'#8d949c'});sf.scale.setScalar(1.7);deco.mask(sf);sf.position.set(gate,1.3,-77);sf.rotation.y=Math.PI;c.gCity.add(sf);}
  for(let z=-14;z>=-90;z-=12){for(const x of[gate-7,gate+7]){box(Sd,x-.1,0,z-.1,x+.1,4.2,z+.1,'#2d3036');box(E,x-.3,4.2,z-.3,x+.3,4.7,z+.3,'#ffd890');}}
  for(const [x,z] of[[498,-38],[582,-36],[500,-78],[580,-84],[492,-58],[588,-62]])tree(K,nav,x,z,1.05,'#3f7a3a');
  c.tags.push(sprite('LATVERIA',gate,12,-10,'#8fe0a8',1.6));c.tags.push(sprite('👑 DOOM\'S KEEP',gate,50,-156,'#8fe0a8',1.2));
  const dm=person({id:'doom',shirt:'#3F6B3A',pants:'#2a3a2a',skin:'#9aa1a9',hair:'#2f5d2c',label:'DOOM',labelColor:'#8fe0a8',sub:'Monarch of Latveria',big:true});deco.mask(dm);deco.cape(dm,'#2c5a2a',1.3);
  actor({id:'doom',name:'DOOM',role:'Monarch of Latveria',place:'latveria',mode:'city',fig:dm,x:540,z:-146.3,yaw:0,color:'#3F6B3A',
    lines:{hi:'You stand before Doom. Speak, Mr. Burrus, and be brief.',a:'Latveria does not ask. It decides. So should you.',b:'Every kingdom is built on one man who refused to be small.'}});
  return {doorstep:{x:540,z:-88},inside:{x:540,z:-136},gate:{x:540,z:-98}};}

// ---------------- the underground lab ----------------
export function buildLab(c){const {K,sprite,person,actor,mkNav,labelSprite}=c;const nav=mkNav(LAB.x0,LAB.z0,50,36,2);const R=rng(808);
  const Tl=K.b('tile'),Dk=K.b('dark'),Sd=K.b('solid'),E=K.b('emit'),G=K.b('glass');
  const X0=381,X1=479,Z0=5,Z1=75;
  floorQ(Tl,X0+.3,Z0+.3,X1-.3,Z1-.3,0,'#ffffff',6);
  shell(Dk,nav,X0,Z0,X1,Z1,9,'#cfd6e0',{},{tile:4});
  const inner='#e6ebf2',opt={tile:4};
  wallLine(Dk,nav,409,Z0,409,Z1,5.6,inner,{...opt,gaps:[[40,6,4.4]]});wallLine(Dk,nav,451,Z0,451,Z1,5.6,inner,{...opt,gaps:[[40,6,4.4]]});
  wallLine(Dk,nav,409,19,451,19,5.6,inner,{...opt,gaps:[[430,6,4.4]]});wallLine(Dk,nav,409,61,451,61,5.6,inner,{...opt,gaps:[[430,6,4.4]]});
  // glowing trim along every wall + floor guide strips
  for(const [a,b,z] of[[X0,X1,Z0+.5],[X0,X1,Z1-.5]])box(E,a,5.6,z-.05,b,5.75,z+.05,'#3ad0ff');box(E,X0+.5,5.6,Z0,X0+.55,5.75,Z1,'#3ad0ff');box(E,X1-.55,5.6,Z0,X1-.5,5.75,Z1,'#3ad0ff');
  for(const x of[409,451])box(E,x-.35,4.9,Z0+1,x-.3,5.05,Z1-1,'#ff4d79');
  box(E,410,.02,40-.15,450,.06,40+.15,'#3ad0ff');box(E,430-.15,.02,20,430+.15,.06,60,'#3ad0ff');
  // ---- core atrium: reactor under the mansion, bench ring
  tbox(Dk,424,0,34,436,.7,46,'#ffffff',4);cyl(Sd,430,40,5,0,.8,20,col('#8a96a8'),1,2,2);
  const core=new THREE.Mesh(new THREE.CylinderGeometry(1.6,1.6,11,16),new THREE.MeshBasicMaterial({color:0xff4d9a,toneMapped:false}));core.position.set(430,6.2,40);c.gLab.add(core);
  const tube=new THREE.Mesh(new THREE.CylinderGeometry(2.6,2.6,12,20,1,true),new THREE.MeshStandardMaterial({color:0xcff4ff,transparent:true,opacity:.28,roughness:.05,depthWrite:false,side:THREE.DoubleSide}));tube.position.set(430,6.4,40);c.gLab.add(tube);
  c.anim.push((dt,t)=>{core.scale.set(1+Math.sin(t*2)*.08,1,1+Math.sin(t*2)*.08);core.material.color.setHSL(.93+Math.sin(t)*.03,1,.55);});nav.block(423,33,437,47,0);
  for(const [x,z,w,d] of[[414,26,6,2],[414,54,6,2],[446,26,2,6]]){box(Sd,x-w/2,0,z-d/2,x+w/2,1.1,z+d/2,'#aab4c4');box(E,x-w/2+.2,1.1,z-d/2+.2,x+w/2-.2,1.7,z-d/2+.3,'#3a9bd0');nav.block(x-w/2-.1,z-d/2-.1,x+w/2+.1,z+d/2+.1,0);}
  // lift back up to the mansion
  const pad=new THREE.Mesh(new THREE.CylinderGeometry(2.8,2.8,.2,24),new THREE.MeshBasicMaterial({color:0xff4d79,toneMapped:false}));pad.position.set(444,.1,52);c.gLab.add(pad);
  const shaft=new THREE.Mesh(new THREE.CylinderGeometry(2.8,2.8,10,20,1,true),new THREE.MeshBasicMaterial({color:0xff9cc4,transparent:true,opacity:.16,depthWrite:false,side:THREE.DoubleSide}));shaft.position.set(444,5,52);c.gLab.add(shaft);c.anim.push((dt,t)=>{pad.material.color.setHSL(.96,1,.5+Math.sin(t*3)*.1);});
  c.tags.push(sprite('▲ UP TO THE MANSION',444,7.5,52,'#ffb0cc',1,c.gLab));c.tags.push(sprite('THE LAB',430,12,40,'#9fe8ff',1.6,c.gLab));
  // ---- west wing: robotics bay
  c.tags.push(sprite('ROBOTICS BAY',395,7.5,40,'#ffd0e6',1,c.gLab));
  box(Sd,390,0,12,394,.9,68,'#3a3f4a');box(E,390.3,.9,12,393.7,1.0,68,'#ff9a3a');nav.block(389.9,11.9,394.1,68.1,0);
  for(const z of[22,40,58]){beam3(c,[392,.9,z],[392,4.4,z],.5);beam3(c,[392,4.4,z],[396,3.2,z+1],.35);box(Sd,389,0,z-1,391,.9,z+1,'#8a96a8');}
  for(const z of[12,24,36,48,60,70]){box(Sd,383,0,z-1.4,386,.4,z+1.4,'#2a2d36');box(E,383.2,.4,z-1.2,383.5,3.4,z+1.2,'#3ad0ff');nav.block(382.9,z-1.5,386.1,z+1.5,0);}
  for(const x of[398,402,406])for(const z of[10,70]){box(Sd,x-.8,0,z-1,x+.8,3,z+1,'#aab4c4');nav.block(x-.9,z-1.1,x+.9,z+1.1,0);}
  // ---- east wing: clone bay (blue + green tubes)
  c.tags.push(sprite('CLONE BAY',465,7.5,40,'#cfe8ff',1,c.gLab));
  for(const [z,hex,hex2] of[[26,0x4aa8ff,'#4aa8ff'],[54,0x4ade80,'#4ade80']]){cyl(Sd,468,z,3.4,0,.7,18,col('#8a96a8'),1,2,2);
    const liq=new THREE.Mesh(new THREE.CylinderGeometry(2.3,2.3,8.5,18),new THREE.MeshBasicMaterial({color:hex,transparent:true,opacity:.55,toneMapped:false,depthWrite:false}));liq.position.set(468,5,z);c.gLab.add(liq);
    const gl=new THREE.Mesh(new THREE.CylinderGeometry(2.5,2.5,9,18,1,true),new THREE.MeshStandardMaterial({color:0xdff6ff,transparent:true,opacity:.22,roughness:.05,depthWrite:false,side:THREE.DoubleSide}));gl.position.set(468,5.2,z);c.gLab.add(gl);cyl(Sd,468,z,3,9.4,9.8,18,col('#8a96a8'),1,2,2);
    box(Sd,474,0,z-4,478,1.1,z+4,'#aab4c4');box(E,474.2,1.1,z-3.5,477.8,2.4,z-3.4,hex2);nav.block(464.4,z-3.6,471.6,z+3.6,0);nav.block(473.9,z-4,478.1,z+4,0);}
  box(E,455,3,10,455.2,5,70,'#3a9bd0');
  // ---- north room: Spock's science lab
  c.tags.push(sprite('SCIENCE LAB',430,7.5,12,'#cfe8ff',1,c.gLab));
  tbox(Dk,425,0,9.5,435,.8,14.5,'#ffffff',4);const holo=new THREE.Mesh(new THREE.IcosahedronGeometry(1.6,1),new THREE.MeshBasicMaterial({color:0x7cf3ff,wireframe:true,toneMapped:false}));holo.position.set(430,3.2,12);c.gLab.add(holo);const hr=new THREE.Mesh(new THREE.TorusGeometry(2.4,.06,6,32),new THREE.MeshBasicMaterial({color:0xffd24a,toneMapped:false}));hr.position.copy(holo.position);hr.rotation.x=1.2;c.gLab.add(hr);
  c.anim.push((dt)=>{holo.rotation.y+=dt*.7;holo.rotation.x+=dt*.3;hr.rotation.z+=dt*.5;});nav.block(424.8,9.4,435.2,14.6,0);
  for(const x of[414,446]){box(Sd,x-3,0,6,x+3,1.1,8,'#aab4c4');box(E,x-2.8,1.1,6.1,x+2.8,3.4,6.2,'#1f6fb0');nav.block(x-3.1,5.9,x+3.1,8.1,0);}
  // ---- south room: specimen bay (alien)
  c.tags.push(sprite('SPECIMEN BAY',430,7.5,68,'#d8ffd8',1,c.gLab));
  for(let x=412;x<=448;x+=4){box(Sd,x-1.4,0,73.4,x+1.4,4.4,74.8,'#23262e');for(let y=.8;y<4.2;y+=.8)box(E,x-1.2,y,73.3,x+1.2,y+.08,73.35,(x/4+y)%2<1?'#3ad0ff':'#7bf07b');nav.block(x-1.5,73.2,x+1.5,74.9,0);}
  { const gl=new THREE.Mesh(new THREE.CylinderGeometry(3.2,3.2,7,20,1,true),new THREE.MeshStandardMaterial({color:0xcfffd8,transparent:true,opacity:.25,roughness:.05,depthWrite:false,side:THREE.DoubleSide}));gl.position.set(444,3.6,68);c.gLab.add(gl);cyl(Sd,444,68,3.4,0,.4,18,col('#8a96a8'),1,2,2);nav.block(440.5,64.5,447.5,71.5,0);}
  box(Sd,414,0,66,420,1,69,'#aab4c4');box(E,414.2,1,66.2,419.8,1.3,68.8,'#7bf07b');nav.block(413.9,65.9,420.1,69.1,0);
  // ---- people
  const spock=person({shirt:'#2a62c9',pants:'#0e0e12',skin:'#e7d6ac',hair:'#0b0b0b',collar:'#101018',label:'SPOCK',labelColor:'#8fb8ff',sub:'Science Officer',big:true});deco.ears(spock,'#e7d6ac');deco.brows(spock);deco.fringe(spock);deco.delta(spock);
  actor({id:'spock',name:'SPOCK',role:'Science Officer · works in the lab',place:'lab',mode:'lab',fig:spock,x:430,z:7,yaw:0,color:'#2a62c9',lines:{hi:'Mr. Burrus. Fascinating. Your arrival was ninety-one percent probable.',a:'Logic dictates you rest before the next decision. I merely observe.',b:'The core runs on a source Doctor Stephanie refuses to explain. I have stopped asking.'}});
  const al=person({shirt:'#3a3a52',pants:'#3a3a52',skin:'#7be07b',hair:'#7be07b',label:'ALIEN',labelColor:'#a8ffa8',sub:'Lab resident',big:true});deco.bigHead(al);deco.eyes(al);deco.antennae(al);al.userData.P.hips.children[0].scale.multiplyScalar(.9);
  actor({id:'alien',name:'ALIEN',role:'Lab resident',place:'lab',mode:'lab',fig:al,x:430,z:66,yaw:0,color:'#7be07b',lines:{hi:'Bzzt. Hello, earth-man. (He waves a thin green hand.)',a:'Your planet has... good snacks. Spock says that is not science.',b:'I live here now. Doctor Stephanie says it is not a cage.'}});
  const stl=person({id:'stephanieLab',shirt:'#f7f8fb',pants:'#15151a',skin:'#e6b894',hair:'#ff7eb6',hairLong:true,collar:'#ff4d79',label:'S.T.E.P.H.A.N.I.E.',labelColor:'#ff8ab4',sub:'Lab outfit',big:true});deco.coat(stl,'#f7f8fb','#ff4d79');deco.cap(stl);deco.boots(stl,'#17171c');
  actor({id:'stephanie_lab',name:'S.T.E.P.H.A.N.I.E.',role:'Scientist · lab outfit',place:'lab',mode:'lab',fig:stl,x:420,z:40,yaw:Math.PI/2,color:'#ff6fa8',lines:{hi:'Lab coat on, trucker hat on. Welcome to the real work.',a:'The clones are my backups. The blue one thinks she is the pretty one.',b:'Everything down here answers to me. Mostly.'}});
  const clone=(hex,name,z,label)=>{const f=person({shirt:'#f7f8fb',pants:'#15151a',skin:'#e6b894',hair:'#ff7eb6',hairLong:true,collar:hex,label,labelColor:hex,sub:name,big:false});deco.coat(f,'#f7f8fb',hex);deco.bow(f,hex);deco.boots(f,hex);return f;};
  const cb=clone('#4aa8ff','the pretty one',26,'BLUE CLONE');actor({id:'clone_blue',name:'BLUE CLONE',role:'Stephanie clone · "the pretty one"',place:'lab',mode:'lab',fig:cb,x:461,z:26,yaw:-Math.PI/2,color:'#4aa8ff',lines:{hi:'Hi! Yes, I am the pretty one. It is in the paperwork.',a:'Same coat, better heels. Blue is just my colour.',b:'The original does the science. I do the looking good.'}});
  const cg=clone('#4ade80','the quiet one',54,'GREEN CLONE');actor({id:'clone_green',name:'GREEN CLONE',role:'Stephanie clone',place:'lab',mode:'lab',fig:cg,x:461,z:54,yaw:-Math.PI/2,color:'#4ade80',lines:{hi:'Hello. Do not mind the green. It is a good green.',a:'Blue talks. I listen. That is how we split the work.',b:'We are both a little bit Stephanie. Be careful with that.'}});
  // robots: pink one + three more patrolling the lab on their own
  const bots=[['#ff6fae','PINKY',394,20],['#8fa4c0','R-7',400,50],['#ff9a3a','SPARK',412,66],['#3ad0b0','TEAL',444,30]];
  for(const [hex,nm,x,z] of bots){const r=makeRobot(hex,{labelSprite,label:nm});r.position.set(x,0,z);c.gLab.add(r);c.bots.push({m:r,x,z,path:null,wait:R()*3,nav,speed:2+R(),name:nm});}
  return {nav,spawn:{x:444,z:47},pad:{x:444,z:52}};}
function beam3(c,p,q,t){const g=new THREE.Mesh(new THREE.CylinderGeometry(t/2,t/2,Math.hypot(q[0]-p[0],q[1]-p[1],q[2]-p[2]),6),new THREE.MeshStandardMaterial({color:0xc7ccd2,metalness:.6,roughness:.4}));g.position.set((p[0]+q[0])/2,(p[1]+q[1])/2,(p[2]+q[2])/2);g.lookAt(new THREE.Vector3(...q));g.rotateX(Math.PI/2);c.gLab.add(g);}
