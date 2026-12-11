// The office shell from his reference photo: a glass-walled box on top of a tower, a wood floor, black steel frame,
// a back row of partitioned bays (a name sign in the persona's colour over each, A.R.A.'s in the middle and widest),
// desks down both side walls, a lounge in the middle (couch, coffee table, armchairs, round tables), a coffee bar
// front-right, plants, a whiteboard, the progress board on the right wall and, the one thing the photo does not
// have, an ELEVATOR (front-left, doors on the wall). Pure three.js, no React / Expo imports, so the Chrome look-dev
// harness and the Node tests load it. Everything is merged per material so it stays cheap on a phone.
import*as THREE from 'three';
import{mergeGeometries}from 'three/examples/jsm/utils/BufferGeometryUtils';
import{getPersona}from '../../personas/personas';
import{ROOM,ZONES}from './officeLayout';

export const FLOOR_WOOD=0xB5653F,FLOOR_LINE=0x8E4A2B,FRAME=0x15161A,PARTITION=0xD9D6CF,GLASS=0xA9C7DB;
export const GLASS_H=2.7;
export const SIGN_H=0.34;

const std=(c,o={})=>new THREE.MeshStandardMaterial({color:new THREE.Color(c),roughness:0.7,metalness:0.05,...o});
const glow=(c,i=1.2)=>new THREE.MeshStandardMaterial({color:new THREE.Color(c),emissive:new THREE.Color(c),emissiveIntensity:i,roughness:0.4,toneMapped:false});
const glass=(o=0.14)=>new THREE.MeshStandardMaterial({color:new THREE.Color(GLASS),transparent:true,opacity:o,roughness:0.1,metalness:0.1,side:THREE.DoubleSide,depthWrite:false});
function box(w,h,d,x,y,z,ry){const g=new THREE.BoxGeometry(w,h,d);if(ry)g.rotateY(ry);g.translate(x,y,z);return g;}
function cyl(rt,rb,h,x,y,z,seg=10){return new THREE.CylinderGeometry(rt,rb,h,seg).translate(x,y,z);}
const merged=(list,m,name)=>{const mesh=new THREE.Mesh(mergeGeometries(list),m);if(name)mesh.name=name;return mesh;};

// a tiny canvas for screens and signs; null in Node (no document), where a flat colour stands in
function canvas(w,h,paint){
  if(typeof document==='undefined')return null;
  const c=document.createElement('canvas');c.width=w;c.height=h;paint(c.getContext('2d'),w,h);
  const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;return t;
}
function screenMat(tex,fallback){return tex?new THREE.MeshBasicMaterial({map:tex,toneMapped:false}):glow(fallback,0.8);}

// ---- the pure plan: where the bays, partitions, signs and boards go, from the desk list (tested without a GL context)
export function bayPlan(desks){
  const back=desks.filter(d=>Math.abs(d.facing)<1e-6&&d.z<=-6.5).sort((a,b)=>a.x-b.x);
  const bays=back.map((d,i)=>{
    const left=i===0?-ROOM.halfW:(back[i-1].x+d.x)/2,right=i===back.length-1?ROOM.halfW:(d.x+back[i+1].x)/2;
    return{id:d.id,x0:left,x1:right,cx:d.x,w:right-left,exec:!!d.exec};
  });
  const partitions=bays.slice(1).map(b=>b.x0);
  const sides=desks.filter(d=>Math.abs(Math.abs(d.facing)-Math.PI/2)<1e-6);
  return{bays,partitions,sides};
}

export function buildShell(g,desks,floor){
  const midZ=(ROOM.frontZ+ROOM.backZ)/2,spanZ=ROOM.frontZ-ROOM.backZ,W=ROOM.halfW*2;
  const plan=bayPlan(desks);

  // --- wood floor with plank lines, and the slab edge under it ---
  const fl=new THREE.Mesh(new THREE.PlaneGeometry(W,spanZ),std(FLOOR_WOOD,{roughness:0.55}));
  fl.rotation.x=-Math.PI/2;fl.position.set(0,0,midZ);fl.name='woodFloor';g.add(fl);
  const lines=[];
  for(let z=ROOM.backZ;z<=ROOM.frontZ+1e-6;z+=0.5)lines.push(box(W,0.004,0.014,0,0.003,z));
  for(let k=0,z=ROOM.backZ;z<ROOM.frontZ;z+=0.5,k++)for(let x=-ROOM.halfW+((k*1.7)%2.4);x<ROOM.halfW;x+=2.4)lines.push(box(0.014,0.004,0.5,x,0.003,z+0.25));
  g.add(merged(lines,std(FLOOR_LINE,{roughness:0.7}),'plankLines'));
  g.add(merged([box(W+0.5,0.5,0.25,0,-0.25,ROOM.frontZ+0.12),box(W+0.5,0.5,0.25,0,-0.25,ROOM.backZ-0.12),box(0.25,0.5,spanZ+0.5,-ROOM.halfW-0.12,-0.25,midZ),box(0.25,0.5,spanZ+0.5,ROOM.halfW+0.12,-0.25,midZ)],std(FRAME),'slabEdge'));

  // --- glass walls on all four sides with a black steel frame (posts every 3 m, top and bottom rail) ---
  const frame=[],panes=[];
  const wall=(x0,z0,x1,z1)=>{
    const len=Math.hypot(x1-x0,z1-z0),n=Math.max(1,Math.round(len/3.2)),ang=Math.atan2(x1-x0,z1-z0)-Math.PI/2;
    const mx=(x0+x1)/2,mz=(z0+z1)/2,dx=(x1-x0)/len,dz=(z1-z0)/len;
    const rail=(y,h)=>{const gm=new THREE.BoxGeometry(len,h,0.09);gm.rotateY(Math.atan2(-dz,dx));gm.translate(mx,y,mz);frame.push(gm);};
    rail(0.06,0.12);rail(GLASS_H,0.09);rail(1.05,0.05);
    for(let i=0;i<=n;i++){const t=i/n;frame.push(box(0.1,GLASS_H,0.1,x0+(x1-x0)*t,GLASS_H/2,z0+(z1-z0)*t));}
    const pane=new THREE.PlaneGeometry(len,GLASS_H-0.12);pane.rotateY(Math.atan2(-dz,dx)*-1+Math.PI);pane.rotateY(0);pane.translate(mx,GLASS_H/2,mz);panes.push(pane);
    void ang;
  };
  wall(-ROOM.halfW,ROOM.frontZ,ROOM.halfW,ROOM.frontZ);wall(-ROOM.halfW,ROOM.backZ,ROOM.halfW,ROOM.backZ);
  wall(-ROOM.halfW,ROOM.backZ,-ROOM.halfW,ROOM.frontZ);wall(ROOM.halfW,ROOM.backZ,ROOM.halfW,ROOM.frontZ);
  g.add(merged(frame,std(FRAME,{roughness:0.45,metalness:0.4}),'glassFrame'));
  const gm=merged(panes,glass(),'glassPanes');gm.renderOrder=2;g.add(gm);

  // --- back row: white partitions between the bays (taller than a desk, shorter than the glass), a name sign over each ---
  const part=[],partEdge=[];
  for(const x of plan.partitions){part.push(box(0.1,2.2,3.5,x,1.1,ROOM.backZ+1.75));partEdge.push(box(0.12,0.06,3.52,x,2.22,ROOM.backZ+1.75));}
  // low glass dividers between desks on a side wall
  const sideDiv=[];
  for(const side of[-1,1]){
    const col=plan.sides.filter(d=>Math.sign(d.x)===side).sort((a,b)=>a.z-b.z);
    for(let i=0;i<col.length-1;i++)sideDiv.push(box(1.6,1.05,0.04,col[i].x+side*-0.1,0.575,(col[i].z+col[i+1].z)/2));
    // a back panel behind each side desk, against the glass, carrying a board
  }
  if(part.length){g.add(merged(part,std(PARTITION,{roughness:0.8}),'partitions'));g.add(merged(partEdge,std(FRAME),'partitionEdge'));}
  if(sideDiv.length)g.add(merged(sideDiv,glass(0.3),'sideDividers'));
  for(const b of plan.bays){
    const p=getPersona(b.id);const label=p.name.replace(/\./g,'');
    const tex=canvas(256,64,(c,w,h)=>{c.fillStyle='#0b0d12';c.fillRect(0,0,w,h);c.fillStyle=p.color;c.fillRect(0,h-6,w,6);c.font='bold 34px monospace';c.textAlign='center';c.textBaseline='middle';c.fillStyle='#fff';c.fillText(label,w/2,h/2-2);});
    const sign=new THREE.Mesh(new THREE.PlaneGeometry(b.exec?2.4:1.7,b.exec?0.6:0.42),screenMat(tex,p.color));
    sign.position.set(b.cx,2.5,ROOM.backZ+3.4);sign.rotation.y=0;sign.name='baySign:'+b.id;sign.userData.baySign=b.id;g.add(sign);
    g.add(new THREE.Mesh(new THREE.BoxGeometry(b.exec?2.5:1.8,b.exec?0.7:0.5,0.05),std(FRAME)).translateX(b.cx).translateY(2.5).translateZ(ROOM.backZ+3.43));
    // the wall board in the bay: a whiteboard with the persona's accent strip
    const board=new THREE.Mesh(new THREE.PlaneGeometry(b.exec?3.4:2.2,1.1),std(0xF2F1EC,{roughness:0.6}));
    board.position.set(b.cx,1.65,ROOM.backZ+0.2);g.add(board);
    const strip=new THREE.Mesh(new THREE.PlaneGeometry(b.exec?3.4:2.2,0.07),glow(p.color,1.0));strip.position.set(b.cx,2.24,ROOM.backZ+0.21);g.add(strip);
  }

  // --- progress board on the right wall: dark panel, frame in white, a title strip; rows are drawn live by OfficeScene ---
  const B=ZONES.board;
  g.add(merged([box(0.06,B.h+0.16,B.w+0.16,B.x,B.y,B.z)],std(0xE8E8E8,{roughness:0.4}),'boardFrame'));
  const bm=new THREE.Mesh(new THREE.PlaneGeometry(B.w,B.h),std(0x10141C,{roughness:0.9}));
  bm.rotation.y=-Math.PI/2;bm.position.set(B.x-0.04,B.y,B.z);bm.name='progressBoard';bm.userData.progressBoard=true;g.add(bm);
  g.add(new THREE.Mesh(new THREE.PlaneGeometry(B.w,0.1),glow(0x2E86FF,1.4)).translateX(B.x-0.045).translateY(B.y+B.h/2-0.12).translateZ(B.z).rotateY(-Math.PI/2));

  // --- lounge (box fallback; officeProps swaps in the real sofa / table / chairs), rug, round tables ---
  const L=ZONES.lounge,rug=new THREE.Mesh(new THREE.PlaneGeometry(6.6,3.6),std(0xC9B8A0,{roughness:1}));
  rug.rotation.x=-Math.PI/2;rug.position.set(L.x,0.012,L.z);rug.name='loungeRug';rug.userData.primitive='lounge';g.add(rug);
  const sofaG=[box(2.4,0.45,0.9,L.x,0.23,L.z-1.3),box(2.4,0.55,0.2,L.x,0.6,L.z-1.7)];
  sofaG.forEach(x=>x);const sofa=merged(sofaG,std(0x1b1b20,{roughness:0.8}),'loungeSofa');sofa.userData.primitive='lounge';g.add(sofa);
  const tbl=merged([box(1.3,0.06,0.7,L.x,0.38,L.z-0.1),box(0.08,0.38,0.08,L.x-0.5,0.19,L.z-0.1),box(0.08,0.38,0.08,L.x+0.5,0.19,L.z-0.1)],std(0x8a6a48),'loungeTable');tbl.userData.primitive='lounge';g.add(tbl);
  const chairs=merged([box(0.7,0.4,0.7,L.x-1.8,0.2,L.z-0.1),box(0.7,0.4,0.7,L.x+1.8,0.2,L.z-0.1)],std(0x2a2a2e),'loungeChairs');chairs.userData.primitive='lounge';g.add(chairs);
  const rt=[],rtTop=[];
  for(const[x,z]of[[-6.4,2.2],[-3.4,5.4],[3.4,6.0]]){rt.push(cyl(0.05,0.05,0.74,x,0.37,z));rtTop.push(cyl(0.6,0.6,0.05,x,0.76,z,18));}
  g.add(merged(rt,std(FRAME),'roundTableLegs'));g.add(merged(rtTop,std(0xF1F1F1,{roughness:0.4}),'roundTables'));

  // --- coffee station / bar, front-right: dark counter, white top, a row of mugs and stools, an espresso machine ---
  const Bz=ZONES.bar;
  const counter=[box(Bz.w,1.0,0.7,Bz.x,0.5,Bz.z),box(0.7,1.0,2.4,Bz.x-Bz.w/2+0.35,0.5,Bz.z+1.1),box(Bz.w+0.1,0.06,0.8,Bz.x,1.03,Bz.z)];
  g.add(merged(counter,std(0x222731,{roughness:0.5}),'coffeeBar'));
  g.add(merged([box(Bz.w,0.9,0.5,Bz.x,2.0,Bz.z-0.6)],std(0x3b3128),'barCabinet'));
  const stools=[],seat=[];
  for(let i=0;i<5;i++){const x=Bz.x-2.2+i*1.1;stools.push(cyl(0.04,0.04,0.62,x,0.31,Bz.z+0.95));seat.push(cyl(0.2,0.2,0.07,x,0.64,Bz.z+0.95,12));}
  g.add(merged(stools,std(FRAME),'stoolLegs'));g.add(merged(seat,std(0x4a3426),'stoolSeats'));
  const mugs=[];for(let i=0;i<4;i++)mugs.push(cyl(0.05,0.045,0.1,Bz.x-1.5+i*0.5,1.11,Bz.z+0.05,10));
  g.add(merged(mugs,std(0xF4F4F4),'barMugs'));
  const em=merged([box(0.46,0.5,0.4,Bz.x+2.0,1.31,Bz.z)],std(0xB8BCC4,{metalness:0.8,roughness:0.3}),'espressoMachine');em.userData.primitive='coffee';g.add(em);
  const coffeeSign=new THREE.Mesh(new THREE.PlaneGeometry(1.5,0.3),screenMat(canvas(256,52,(c,w,h)=>{c.fillStyle='#14161b';c.fillRect(0,0,w,h);c.fillStyle='#ffd9a0';c.font='bold 30px monospace';c.textAlign='center';c.textBaseline='middle';c.fillText('COFFEE',w/2,h/2);}),0xffd9a0));
  coffeeSign.position.set(Bz.x,2.55,Bz.z-0.34);g.add(coffeeSign);
  g.userData.coffee={x:Bz.x,z:Bz.z+0.9};

  // --- elevator: front-left on the glass wall. A steel shaft with two sliding doors, a call panel and a lit arrow ---
  const E=ZONES.elevator,ex=-ROOM.halfW+0.6;
  g.add(merged([box(1.2,3.3,3.0,ex,1.65,E.z),box(0.08,0.15,3.2,ex+0.64,3.2,E.z)],std(0xb9bfc9,{metalness:0.5,roughness:0.4}),'elevatorShaft'));
  const doorM=std(0xC9CED6,{metalness:0.9,roughness:0.25});
  for(const s of[-1,1]){const d=new THREE.Mesh(new THREE.BoxGeometry(0.05,2.4,0.72),doorM);d.position.set(ex+0.64,1.2,E.z+s*0.38);d.name='elevatorDoor';g.add(d);}
  const callPad=new THREE.Mesh(new THREE.BoxGeometry(0.04,0.3,0.14),glow(0xFFD24A,1.6));callPad.position.set(ex+0.64,1.2,E.z+1.0);callPad.name='elevatorCall';g.add(callPad);
  const arrow=new THREE.Mesh(new THREE.PlaneGeometry(1.4,0.34),screenMat(canvas(256,64,(c,w,h)=>{c.fillStyle='#10141c';c.fillRect(0,0,w,h);c.fillStyle='#ffd24a';c.font='bold 30px monospace';c.textAlign='center';c.textBaseline='middle';c.fillText('ELEVATOR',w/2,h/2);}),0xffd24a));
  arrow.rotation.y=Math.PI/2;arrow.position.set(ex+0.66,2.9,E.z);g.add(arrow);
  const tap=new THREE.Mesh(new THREE.BoxGeometry(2.2,3.2,3.6),new THREE.MeshBasicMaterial({visible:false}));
  tap.position.set(ex+0.7,1.6,E.z);tap.userData.elevatorTarget=floor;tap.name='elevatorTap';g.add(tap);
  g.userData.elevator={x:E.x,z:E.z,stop:{x:-ROOM.halfW+2.6,z:E.z}};

  // --- whiteboard stand, plants, a few floor lamps ---
  const W0=ZONES.whiteboard;
  g.add(merged([box(1.6,1.0,0.04,W0.x,1.35,W0.z),box(0.05,0.9,0.05,W0.x-0.7,0.45,W0.z),box(0.05,0.9,0.05,W0.x+0.7,0.45,W0.z)],std(0xF4F4F2,{roughness:0.5}),'whiteboard'));
  const pots=[],leaf=[];
  for(const[x,z]of[[-11.3,-6],[11.3,-6.6],[-11.3,7.2],[11.3,7.2],[-1.2,6.8],[1.4,-4.6],[-7.2,4.4],[5.6,-4.2],[9,1]]){pots.push(cyl(0.2,0.16,0.3,x,0.15,z));leaf.push(new THREE.ConeGeometry(0.4,1.0,8).translate(x,0.8,z));}
  g.add(merged(pots,std(0x5a4a3a),'pots'));g.add(merged(leaf,std(0x3f6b45,{roughness:0.8}),'leaves'));
  return plan;
}

// The tower under the floor and the city around it, like the photo: window-grid facades, varied heights.
export function buildTower(){
  const g=new THREE.Group();g.name='tower';
  const tex=canvas(128,128,(c,w,h)=>{c.fillStyle='#2b3a58';c.fillRect(0,0,w,h);for(let y=6;y<h;y+=14)for(let x=6;x<w;x+=14){c.fillStyle=Math.random()<0.6?'#5f7fa8':'#9fc0e2';c.fillRect(x,y,8,9);}});
  if(tex){tex.wrapS=tex.wrapT=THREE.RepeatWrapping;tex.repeat.set(8,12);}
  const m=std(0xffffff,{map:tex||null,color:tex?0xffffff:0x2b3a58,roughness:0.6});
  const tw=ROOM.halfW*2+1,td=ROOM.frontZ-ROOM.backZ+1;
  const tower=new THREE.Mesh(new THREE.BoxGeometry(tw,60,td),m);tower.position.set(0,-30.5,(ROOM.frontZ+ROOM.backZ)/2);g.add(tower);
  const geos=[];let seed=11;const rnd=()=>{seed=(seed*16807)%2147483647;return seed/2147483647;};
  const cz0=(ROOM.frontZ+ROOM.backZ)/2;
  for(let i=0;i<60;i++){
    const a=rnd()*Math.PI*2,w=6+rnd()*7,d=6+rnd()*7;
    const near=rnd()<0.55;
    const dist=near?12+rnd()*14:28+rnd()*40;
    // start at the slab's edge along the ray and push out, so the ring never touches or blocks the floor
    const ex=ROOM.halfW+dist,ez=(ROOM.frontZ-ROOM.backZ)/2+dist;
    const x=Math.cos(a)*ex*(0.9+rnd()*0.3),z=cz0+Math.sin(a)*ez*(0.9+rnd()*0.3);
    const top=near?-4+rnd()*12:6+rnd()*34;
    const h=top+60,bg=new THREE.BoxGeometry(w,h,d);
    const uv=bg.attributes.uv;for(let k=0;k<uv.count;k++)uv.setXY(k,uv.getX(k)*w/7,uv.getY(k)*h/7);
    bg.translate(x,(top-60)/2,z);geos.push(bg);
  }
  const ftex=canvas(128,128,(c,w,h)=>{c.fillStyle='#c9d1e6';c.fillRect(0,0,w,h);for(let y=8;y<h;y+=32)for(let x=8;x<w;x+=32){c.fillStyle='#5a79b8';c.fillRect(x,y,18,24);c.fillStyle='#e6ebf7';c.fillRect(x,y+11,18,2);}});
  if(ftex)ftex.wrapS=ftex.wrapT=THREE.RepeatWrapping;
  const bm=std(0xffffff,{map:ftex||null,color:ftex?0xffffff:0x8d9bbd,roughness:0.7});
  g.add(merged(geos,bm,'cityRing'));
  return g;
}
