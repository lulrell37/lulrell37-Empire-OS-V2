// The mansion (Stephanie + Malaysia), Latveria (Doom), and the big underground lab.
import * as THREE from 'three';
import {col,cv,CT,Nav,rng,cyl} from './util.js';
import {box,tbox,floorQ,cone,roofX,roofZ,tower,wallLine,shell,pane,tree,cypress,deco,makeRobot} from './kit.js';
import {LY} from './places_a.js';
import {doomExterior,doomInterior} from './estates.js';
import {villaExterior,villaInterior,labDress} from './estates2.js';
import {Batch} from './util.js';

export const MANSION={X0:401,X1:453,Z0:19,Z1:55,door:426};
export const LATV={X0:489,X1:591,Z0:-163,Z1:-95,gate:540};
export const KEEP={X0:521,X1:559,Z0:-151,Z1:-121,door:540};
// Latveria moved to its own country beyond the northern range (owner, 2026-12-22: "Latveria can not be next to the wealthy part of the
// map"); its builder keeps its numbers, places.js shifts them
export const LATV_SHIFT={dx:400,dz:-2500};
export const KEEP_W={X0:KEEP.X0+LATV_SHIFT.dx,X1:KEEP.X1+LATV_SHIFT.dx,Z0:KEEP.Z0+LATV_SHIFT.dz,Z1:KEEP.Z1+LATV_SHIFT.dz,door:KEEP.door+LATV_SHIFT.dx};
export const LAB={x0:380,z0:4,x1:480,z1:76};

export function buildMansion(c){const {K,nav,sprite,person,actor}=c,{X0,X1,Z0,Z1,door}=MANSION;const Wc=K.b('wconc'),Sd=K.b('solid'),Mb=K.b('marble'),E=K.b('emit'),G=K.b('glass'),St=K.b('stone');
  // modernist villa (2026-12-13): white render shell; facade, roofs, upper storey, pool and the furnishings are estates2.js
  shell(K.b('render'),nav,X0,Z0,X1,Z1,7.6,'#ffffff',{n:[door,4,4.6]},{tile:4});
  villaExterior(c,MANSION);villaInterior(c,MANSION);
  { const sh=new THREE.Mesh(new THREE.CylinderGeometry(1.8,1.8,7.2,18,1,true),new THREE.MeshStandardMaterial({color:0xaee4ff,transparent:true,opacity:.3,roughness:.05,metalness:.3,depthWrite:false,side:THREE.DoubleSide}));sh.position.set(412,3.6,33);c.gCity.add(sh);
    cyl(Sd,412,33,1.9,0,.25,18,col('#cfd4da'),1,1,1);nav.block(409.8,30.8,414.2,35.2,0);
    const hb=makeRobot('#ff6fae',{labelSprite:c.labelSprite,label:'HOUSEBOT'});hb.scale.setScalar(.8);hb.position.set(412,.1,33);c.gCity.add(hb);c.anim.push((dt,t)=>{if(c.mode()==='lab')return;const u=(Math.sin(t*.45)+1)/2;hb.position.y=.1+u*3.8;hb.rotation.y=Math.sin(t*.3)*.9;});c.hooks.houseBot=hb;}
  { const ring=new THREE.Mesh(new THREE.TorusGeometry(3,.12,6,24),new THREE.MeshBasicMaterial({color:0xffe2a0}));ring.rotation.x=Math.PI/2;ring.position.set(426,6.6,38);c.gCity.add(ring);}
  // hatch down to the lab
  const hp=new THREE.Mesh(new THREE.CylinderGeometry(2.6,2.6,.2,24),new THREE.MeshBasicMaterial({color:0xff4d79,toneMapped:false}));hp.position.set(446,.1,48);c.gCity.add(hp);c.anim.push((dt,t)=>{hp.material.color.setHSL(.96,1,.5+Math.sin(t*3)*.1);});
  c.tags.push(sprite('▼ LAB — go downstairs',446,4.6,48,'#ffb0cc',.9));c.tags.push(sprite('THE MANSION',426,10,Z0-8,'#ffd0e6'));
  // Stephanie (photo outfit: white zip-up, pink boots, pink bag) + Malaysia (placeholder look)
  const st=person({shirt:'#f4f4f8',pants:'#f1f1f4',skin:'#e6b894',hair:'#ff7eb6',hairLong:true,collar:'#ff4d79',label:'S.T.E.P.H.A.N.I.E.',labelColor:'#ff8ab4',sub:'Scientist',big:true});deco.boots(st,'#ff8ac0');
  { const bag=new THREE.Mesh(new THREE.BoxGeometry(.2,.17,.08),new THREE.MeshStandardMaterial({color:0xff9ccb,roughness:.5}));bag.position.set(.36,-.1,.05);st.userData.P.hips.add(bag);}
  actor({id:'stephanie_home',name:'S.T.E.P.H.A.N.I.E.',role:'Scientist · lives here with Malaysia',place:'mansion',mode:'city',fig:st,x:431,z:44,yaw:0,color:'#ff6fa8',
    lines:{hi:'Welcome to the mansion! Malaysia and I just got settled.',a:'The lab is the whole basement. Do not touch the pink button.',b:'I do whatever I want, and somehow it works out.'}});
  const my=person({shirt:'#b9a4ff',pants:'#24242c',skin:'#c58c5f',hair:'#2a1a14',hairLong:true,label:'MALAYSIA',labelColor:'#d8c8ff',sub:'(placeholder look)',big:true});
  actor({id:'malaysia',name:'MALAYSIA',role:"Stephanie's girlfriend · placeholder look until a photo arrives",place:'mansion',mode:'city',fig:my,x:434.5,z:44,yaw:0,color:'#b9a4ff',
    lines:{hi:'Hi, Mr. Burrus. Make yourself at home.',a:'Steph says the lab is safe. I am not so sure about the alien.',b:'We used to dream about a place like this.'}});
  return {doorstep:{x:426,z:13},inside:{x:426,z:36},hatch:{x:446,z:48}};}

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
  // courtyard: well, stalls, two doombots at the gate
  cyl(St,510,-110,2.1,0,1.2,10,col('#8e8e8c'),1,2,2);nav.block(507.8,-112.2,512.2,-107.8,0);
  for(const [x,col2] of[[570,'#b0452a'],[578,'#2c6a44']]){box(Sd,x-3,0,-108,x+3,1.1,-105,'#6a4528');box(E,x-3.3,3.2,-109,x+3.3,3.4,-104.4,col2);box(Sd,x-3.1,0,-108.1,x-2.9,3.2,-107.9,'#4a301c');box(Sd,x+2.9,0,-108.1,x+3.1,3.2,-107.9,'#4a301c');nav.block(x-3.2,-108.2,x+3.2,-104.4,0);}
  for(const dx of[-4.5,4.5]){const d=makeRobot('#4a5a52',{labelSprite:c.labelSprite,label:'DOOMBOT'});d.scale.setScalar(1.15);d.position.set(gate+dx,0,Z1-3);d.rotation.y=0;c.gCity.add(d);c.guards.push(d);}
  // the town: cobbled main street, half-timbered houses, plaza with Doom's statue
  floorQ(Cb,gate-6,Z1,gate+6,-10,.03,'#ffffff',3);floorQ(Cb,gate-18,-76,gate+18,-52,.035,'#ffffff',3);
  const boxes=[];const house=(cx,cz,w,d,h,roof,face)=>{const x0=cx-w/2,x1=cx+w/2,z0=cz-d/2,z1=cz+d/2;boxes.push({x0,x1,z0,z1,h:h+5.2});tbox(Pl,x0,0,z0,x1,h,z1,'#f2e8d2',4);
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
  const dm=person({shirt:'#3F6B3A',pants:'#2a3a2a',skin:'#9aa1a9',hair:'#2f5d2c',label:'DOOM',labelColor:'#8fe0a8',sub:'Monarch of Latveria',big:true});deco.mask(dm);deco.cape(dm,'#2c5a2a',1.3);
  actor({id:'doom',name:'DOOM',role:'Monarch of Latveria',place:'latveria',mode:'city',fig:dm,x:540,z:-144.6,yaw:0,color:'#3F6B3A',
    lines:{hi:'You stand before Doom. Speak, Mr. Burrus, and be brief.',a:'Latveria does not ask. It decides. So should you.',b:'Every kingdom is built on one man who refused to be small.'}});
  return {boxes,doorstep:{x:540,z:-88},inside:{x:540,z:-136},gate:{x:540,z:-98}};}

// ---------------- the underground lab ----------------
export function buildLab(c){const {K,sprite,person,actor,mkNav,labelSprite}=c;const nav=mkNav(LAB.x0,LAB.z0,100,72,1); /* 1 m cells: the 2 m grid closed the 2 m aisles between the benches and the core and sealed rooms off */const R=rng(808);
  const Tl=K.b('epoxy'),Dk=K.b('labwall'),Sd=K.b('steelplate'),E=K.b('emit'),G=K.b('glass');   // real lab finishes (2026-12-13): epoxy floor, white wall panels, steel plate
  const X0=381,X1=479,Z0=5,Z1=75;
  floorQ(Tl,X0+.3,Z0+.3,X1-.3,Z1-.3,0,'#ffffff',4);
  shell(Dk,nav,X0,Z0,X1,Z1,9,'#f2f4f6',{},{tile:4});
  const inner='#ffffff',opt={tile:4};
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
  // lift back up to the mansion
  const pad=new THREE.Mesh(new THREE.CylinderGeometry(2.8,2.8,.2,24),new THREE.MeshBasicMaterial({color:0xff4d79,toneMapped:false}));pad.position.set(444,.1,52);c.gLab.add(pad);
  const shaft=new THREE.Mesh(new THREE.CylinderGeometry(2.8,2.8,10,20,1,true),new THREE.MeshBasicMaterial({color:0xff9cc4,transparent:true,opacity:.16,depthWrite:false,side:THREE.DoubleSide}));shaft.position.set(444,5,52);c.gLab.add(shaft);c.anim.push((dt,t)=>{pad.material.color.setHSL(.96,1,.5+Math.sin(t*3)*.1);});
  c.tags.push(sprite('▲ UP TO THE MANSION',444,7.5,52,'#ffb0cc',1,c.gLab));c.tags.push(sprite('THE LAB',430,12,40,'#9fe8ff',1.6,c.gLab));
  // ---- west wing: robotics bay
  c.tags.push(sprite('ROBOTICS BAY',395,7.5,40,'#ffd0e6',1,c.gLab));
  box(Sd,390,0,12,394,.9,68,'#3a3f4a');box(E,390.3,.9,12,393.7,1.0,68,'#ff9a3a');nav.block(389.9,11.9,394.1,68.1,0);
  for(const z of[22,40,58]){beam3(c,[392,.9,z],[392,4.4,z],.5);beam3(c,[392,4.4,z],[396,3.2,z+1],.35);box(Sd,389,0,z-1,391,.9,z+1,'#8a96a8');}
  for(const z of[12,24,36,48,60,70]){box(Sd,383,0,z-1.4,386,.4,z+1.4,'#2a2d36');box(E,383.2,.4,z-1.2,383.5,3.4,z+1.2,'#3ad0ff');nav.block(382.9,z-1.5,386.1,z+1.5,0);}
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
  // ---- south room: specimen bay (alien)
  c.tags.push(sprite('SPECIMEN BAY',430,7.5,68,'#d8ffd8',1,c.gLab));
  for(let x=412;x<=448;x+=4){box(Sd,x-1.4,0,73.4,x+1.4,4.4,74.8,'#23262e');for(let y=.8;y<4.2;y+=.8)box(E,x-1.2,y,73.3,x+1.2,y+.08,73.35,(x/4+y)%2<1?'#3ad0ff':'#7bf07b');nav.block(x-1.5,73.2,x+1.5,74.9,0);}
  { const gl=new THREE.Mesh(new THREE.CylinderGeometry(3.2,3.2,7,20,1,true),new THREE.MeshStandardMaterial({color:0xcfffd8,transparent:true,opacity:.25,roughness:.05,depthWrite:false,side:THREE.DoubleSide}));gl.position.set(444,3.6,68);c.gLab.add(gl);cyl(Sd,444,68,3.4,0,.4,18,col('#8a96a8'),1,2,2);nav.block(440.5,64.5,447.5,71.5,0);}
  // ---- people
  const spock=person({shirt:'#2a62c9',pants:'#0e0e12',skin:'#e7d6ac',hair:'#0b0b0b',collar:'#101018',label:'SPOCK',labelColor:'#8fb8ff',sub:'Science Officer',big:true});deco.ears(spock,'#e7d6ac');deco.brows(spock);deco.fringe(spock);deco.delta(spock);
  actor({id:'spock',name:'SPOCK',role:'Science Officer · works in the lab',place:'lab',mode:'lab',fig:spock,x:430,z:7,yaw:0,color:'#2a62c9',lines:{hi:'Mr. Burrus. Fascinating. Your arrival was ninety-one percent probable.',a:'Logic dictates you rest before the next decision. I merely observe.',b:'The core runs on a source Doctor Stephanie refuses to explain. I have stopped asking.'}});
  const al=person({shirt:'#3a3a52',pants:'#3a3a52',skin:'#7be07b',hair:'#7be07b',label:'ALIEN',labelColor:'#a8ffa8',sub:'Lab resident',big:true});deco.bigHead(al);deco.eyes(al);deco.antennae(al);al.userData.P.hips.children[0].scale.multiplyScalar(.9);
  actor({id:'alien',name:'ALIEN',role:'Lab resident',place:'lab',mode:'lab',fig:al,x:430,z:66,yaw:0,color:'#7be07b',lines:{hi:'Bzzt. Hello, earth-man. (He waves a thin green hand.)',a:'Your planet has... good snacks. Spock says that is not science.',b:'I live here now. Doctor Stephanie says it is not a cage.'}});
  const stl=person({shirt:'#f7f8fb',pants:'#15151a',skin:'#e6b894',hair:'#ff7eb6',hairLong:true,collar:'#ff4d79',label:'S.T.E.P.H.A.N.I.E.',labelColor:'#ff8ab4',sub:'Lab outfit',big:true});deco.coat(stl,'#f7f8fb','#ff4d79');deco.cap(stl);deco.boots(stl,'#17171c');
  actor({id:'stephanie_lab',name:'S.T.E.P.H.A.N.I.E.',role:'Scientist · lab outfit',place:'lab',mode:'lab',fig:stl,x:420,z:40,yaw:Math.PI/2,color:'#ff6fa8',lines:{hi:'Lab coat on, trucker hat on. Welcome to the real work.',a:'The clones are my backups. The blue one thinks she is the pretty one.',b:'Everything down here answers to me. Mostly.'}});
  const clone=(hex,name,z,label)=>{const f=person({shirt:'#f7f8fb',pants:'#15151a',skin:'#e6b894',hair:'#ff7eb6',hairLong:true,collar:hex,label,labelColor:hex,sub:name,big:false});deco.coat(f,'#f7f8fb',hex);deco.bow(f,hex);deco.boots(f,hex);return f;};
  const cb=clone('#4aa8ff','the pretty one',26,'BLUE CLONE');actor({id:'clone_blue',name:'BLUE CLONE',role:'Stephanie clone · "the pretty one"',place:'lab',mode:'lab',fig:cb,x:461,z:26,yaw:-Math.PI/2,color:'#4aa8ff',lines:{hi:'Hi! Yes, I am the pretty one. It is in the paperwork.',a:'Same coat, better heels. Blue is just my colour.',b:'The original does the science. I do the looking good.'}});
  const cg=clone('#4ade80','the quiet one',54,'GREEN CLONE');actor({id:'clone_green',name:'GREEN CLONE',role:'Stephanie clone',place:'lab',mode:'lab',fig:cg,x:461,z:54,yaw:-Math.PI/2,color:'#4ade80',lines:{hi:'Hello. Do not mind the green. It is a good green.',a:'Blue talks. I listen. That is how we split the work.',b:'We are both a little bit Stephanie. Be careful with that.'}});
  // robots: pink one + three more patrolling the lab on their own
  const bots=[['#ff6fae','PINKY',394,20],['#8fa4c0','R-7',400,50],['#ff9a3a','SPARK',412,66],['#3ad0b0','TEAL',444,30]];
  for(const [hex,nm,x,z] of bots){const r=makeRobot(hex,{labelSprite,label:nm});r.position.set(x,0,z);c.gLab.add(r);c.bots.push({m:r,x,z,path:null,wait:R()*3,nav,speed:2+R(),name:nm});}
  labDress({...c,nav});
  return {nav,spawn:{x:444,z:47},pad:{x:444,z:52},holo:{ico:holo,ring:hr,at:[430,12]}};}   // holo: the table holotable.js puts his newest Blender hologram on
function beam3(c,p,q,t){const g=new THREE.Mesh(new THREE.CylinderGeometry(t/2,t/2,Math.hypot(q[0]-p[0],q[1]-p[1],q[2]-p[2]),6),new THREE.MeshStandardMaterial({color:0xc7ccd2,metalness:.6,roughness:.4}));g.position.set((p[0]+q[0])/2,(p[1]+q[1])/2,(p[2]+q[2])/2);g.lookAt(new THREE.Vector3(...q));g.rotateX(Math.PI/2);c.gLab.add(g);}
