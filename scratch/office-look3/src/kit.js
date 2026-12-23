// Shared building kit for the outlying places (Wayne Manor + Batcave, Latveria, Abraham's chapel, the mansion + lab).
import * as THREE from 'three';
import {Batch,sideBox,cyl,Nav,rng,col,cv,CT,clamp} from './util.js';
import {cutaway} from './textures.js';
import {surface} from './pbr.js';
import {plantOne,LEAFY,CONIFER} from './trees.js';

// ---------- textures (small, generated once) ----------
function tex(draw,s=256,rep=true){const [c,g]=cv(s,s);draw(g,s);const t=CT(c,8);if(rep)t.wrapS=t.wrapT=THREE.RepeatWrapping;return t;}
const T={};
export function textures(){if(T.stone)return T;const R=rng(404);
  T.stone=tex((g,s)=>{g.fillStyle='#8c8a84';g.fillRect(0,0,s,s);for(let y=0;y<s;y+=32){for(let x=(y/32%2)*32;x<s+64;x+=64){const v=Math.floor(R()*34-17);g.fillStyle=`rgb(${140+v},${137+v},${130+v})`;g.fillRect(x+2,y+2,60,28);}}g.fillStyle='rgba(40,38,34,.45)';for(let y=0;y<s;y+=32)g.fillRect(0,y,s,2);});
  T.plaster=tex((g,s)=>{g.fillStyle='#efe6d4';g.fillRect(0,0,s,s);for(let i=0;i<2600;i++){const v=Math.floor(R()*20-10);g.fillStyle=`rgba(${230+v},${222+v},${205+v},.5)`;g.fillRect(R()*s,R()*s,3,3);}});
  T.wood=tex((g,s)=>{g.fillStyle='#8a5e3a';g.fillRect(0,0,s,s);for(let x=0;x<s;x+=32){const v=Math.floor(R()*30-15);g.fillStyle=`rgb(${138+v},${94+v},${58+v})`;g.fillRect(x+1,0,30,s);g.fillStyle='rgba(30,16,6,.5)';g.fillRect(x,0,2,s);}});
  T.marble=tex((g,s)=>{for(let y=0;y<4;y++)for(let x=0;x<4;x++){g.fillStyle=(x+y)%2?'#e9e6df':'#3b3a40';g.fillRect(x*64,y*64,64,64);}g.strokeStyle='rgba(120,120,120,.3)';for(let i=0;i<14;i++){g.beginPath();g.moveTo(R()*s,R()*s);g.lineTo(R()*s,R()*s);g.stroke();}});
  T.cobble=tex((g,s)=>{g.fillStyle='#5d5a55';g.fillRect(0,0,s,s);for(let y=0;y<s;y+=22)for(let x=((y/22)%2)*11;x<s;x+=22){const v=Math.floor(R()*40-20);g.fillStyle=`rgb(${118+v},${112+v},${104+v})`;g.beginPath();g.ellipse(x+10,y+10,9.5,9.5,0,0,7);g.fill();}});
  T.tile=tex((g,s)=>{g.fillStyle='#d9dfe6';g.fillRect(0,0,s,s);g.strokeStyle='#9aa6b4';g.lineWidth=2;for(let i=0;i<=s;i+=64){g.beginPath();g.moveTo(i,0);g.lineTo(i,s);g.moveTo(0,i);g.lineTo(s,i);g.stroke();}for(let i=0;i<400;i++){g.fillStyle='rgba(120,140,160,.08)';g.fillRect(R()*s,R()*s,5,5);}});
  T.rock=tex((g,s)=>{g.fillStyle='#74748a';g.fillRect(0,0,s,s);for(let i=0;i<3200;i++){const v=Math.floor(R()*44-22);g.fillStyle=`rgba(${120+v},${120+v},${140+v},.6)`;g.fillRect(R()*s,R()*s,R()*10+2,R()*8+2);}});
  T.dark=tex((g,s)=>{g.fillStyle='#262a33';g.fillRect(0,0,s,s);g.strokeStyle='#3b4250';g.lineWidth=2;for(let i=0;i<=s;i+=64){g.beginPath();g.moveTo(i,0);g.lineTo(i,s);g.moveTo(0,i);g.lineTo(s,i);g.stroke();}});
  return T;}
export function materials(winMats){const t=textures(),m={};
  const mk=(map,rough=.85)=>cutaway(new THREE.MeshStandardMaterial({map,vertexColors:true,roughness:rough}));
  m.solid=cutaway(new THREE.MeshStandardMaterial({vertexColors:true,roughness:.8}));
  m.stone=mk(t.stone,.95);m.plaster=mk(t.plaster);m.wood=mk(t.wood,.6);m.marble=mk(t.marble,.35);m.cobble=mk(t.cobble,.95);m.tile=mk(t.tile,.4);m.rock=mk(t.rock,1);m.dark=mk(t.dark,.5);
  m.emit=cutaway(new THREE.MeshBasicMaterial({vertexColors:true,toneMapped:false}),{lot:true});
  m.glass=cutaway(new THREE.MeshStandardMaterial({vertexColors:true,transparent:true,opacity:.34,roughness:.08,metalness:.3,depthWrite:false}),{lot:true});
  m.wglass=winMats[0];m.wbrick=winMats[1];m.wconc=winMats[2];
  // the estates' photo materials (2026-12-12): Wayne Manor's limestone, Castle Doom's grey ashlar, copper-patina scale tiles, crag rock,
  // courtyard setts, clipped yew hedges, gravel; and a window glass that lights up at night (main.js drives everything in winMats)
  m.ashlar=surface('ashlar');m.castle=surface('castle');m.patina=surface('scales',{metalness:.3,roughness:.75});m.patina.map=null;m.patina.color.set(0x6fae92);   // copper patina: the tiles' relief + roughness, a verdigris colour
  m.crag=surface('rock');m.setts=surface('setts');
  // Latveria's streets and Castle Doom's courtyard: photo-scanned cobbles (they were circles drawn in code until 2026-12-23)
  m.cobbles=surface('cobbles',{envMapIntensity:.35});m.alp=surface('grass',{color:0xa09c80,envMapIntensity:.25});
  m.checker=surface('checker',{roughness:.25});m.parquet=surface('parquet');m.panel=surface('panel',{color:0x8a5a3a});m.velvet=surface('velvet');
  m.flags=surface('flags',{color:0xb4b0a6,envMapIntensity:.3});m.blackmarble=surface('blackmarble',{roughness:.2});m.cloth=surface('cloth',{color:0x8fd6a6});
  m.hedge=surface('lawn',{color:0x9ab08a});m.gravel=surface('gravel');m.slate=surface('slate');
  m.winglass=cutaway(new THREE.MeshStandardMaterial({color:0x2c3440,roughness:.06,metalness:.65,emissive:0xffc070,emissiveIntensity:0,envMapIntensity:1.4,vertexColors:true}),{lot:true});
  // Stephanie's villa: white render, walnut cladding, travertine, terrazzo; the lab: white wall panels, epoxy floor, steel plate; the chapel's dark oak
  m.render=surface('render',{color:0xf4f1ec});m.walnut=surface('walnut');m.travertine=surface('travertine',{roughness:.8,envMapIntensity:.35});m.terrazzo=surface('terrazzo',{roughness:.3});
  m.labwall=surface('labwall',{roughness:.35});m.epoxy=surface('epoxy',{color:0xd8dde2,roughness:.22});m.steelplate=surface('steelplate',{metalness:.6,roughness:.45});m.darkoak=surface('darkoak');
  // the parts that lift off while he is inside (main.js): Wayne's upper storeys (_hi), the villa's (_hv), the chapel's roof (_hc)
  for(const k of['ashlar','winglass','render','walnut','castle','slate'])for(const s of['_hi','_hv','_hc'])m[k+s]=m[k];
  for(const s of['_hi','_hv','_hc'])m['solid'+s]=m.solid;
  // leaded stained glass (the chapel): jewel-coloured quarries in a lead lattice round a gilt medallion; lit from behind, both faces drawn
  m.stained=new THREE.MeshBasicMaterial({map:stainedTex(),vertexColors:true,side:THREE.DoubleSide,toneMapped:false});cutaway(m.stained,{lot:true});
  if(!winMats.includes(m.winglass))winMats.push(m.winglass);return m;}
function stainedTex(){const W=128,H=256,cv=document.createElement('canvas');cv.width=W;cv.height=H;const g=cv.getContext('2d');let sd=7;const r=()=>(sd=(sd*16807)%2147483647)/2147483647;
  const P=['#a8202c','#1f4fa8','#c8901c','#2a7a44','#6a2c96','#b8402a','#2a68b8','#d8b048'];g.fillStyle='#1a1816';g.fillRect(0,0,W,H);
  const dw=26,dh=34;for(let j=-1;j<H/dh*2+2;j++)for(let i=-1;i<W/dw+2;i++){const x=i*dw+(j%2?dw/2:0),y=j*dh/2;
    g.beginPath();g.moveTo(x,y-dh/2+2);g.lineTo(x+dw/2-2,y);g.lineTo(x,y+dh/2-2);g.lineTo(x-dw/2+2,y);g.closePath();
    const c=P[Math.floor(r()*P.length)],gr=g.createLinearGradient(x,y-dh/2,x,y+dh/2);gr.addColorStop(0,c);gr.addColorStop(1,'#'+c.slice(1).replace(/../g,h=>Math.round(parseInt(h,16)*.72).toString(16).padStart(2,'0')));g.fillStyle=gr;g.fill();}
  g.lineWidth=3;g.strokeStyle='#1a1816';g.beginPath();g.arc(W/2,H*.45,34,0,Math.PI*2);g.fillStyle='#e0b850';g.fill();g.stroke();
  g.fillStyle='#f6ead0';g.fillRect(W/2-4,H*.45-24,8,48);g.fillRect(W/2-16,H*.45-12,32,8);
  g.lineWidth=7;g.strokeRect(3,3,W-6,H-6);const t=new THREE.CanvasTexture(cv);t.colorSpace=THREE.SRGBColorSpace;t.anisotropy=THREE.Texture.DEFAULT_ANISOTROPY;return t;}
export class Kit{
  constructor(M){this.M=M;this.B={};this.meshes={};}
  b(name){return this.B[name]||(this.B[name]=new Batch());}
  // build one mesh per used batch into group g
  flush(g){for(const k in this.B){const b=this.B[k];if(b.empty)continue;const me=new THREE.Mesh(b.geo(),this.M[k]||this.M.solid);this.meshes[k]=me;me.castShadow=k!=='glass'&&k!=='emit';me.receiveShadow=k!=='emit';me.name='place-'+k;g.add(me);}this.B={};}
}
// ---------- primitives ----------
export const box=(b,x0,y0,z0,x1,y1,z1,c)=>sideBox(b,b,x0,z0,x1,z1,y0,y1,col(c),col(c),1e9,1e9);
// textured box: tile = metres per texture repeat; top uses the same batch
export const tbox=(b,x0,y0,z0,x1,y1,z1,c,tile=4,tileH=tile)=>sideBox(b,b,x0,z0,x1,z1,y0,y1,col(c),col(c),tile,tileH);
export const floorQ=(b,x0,z0,x1,z1,y,c,t=4)=>b.quad([x0,y,z1],[x1,y,z1],[x1,y,z0],[x0,y,z0],0,1,0,x0/t,z0/t,x1/t,z1/t,col(c));
export function cone(b,cx,cz,r,y0,y1,seg,c,tile=4){c=col(c);for(let k=0;k<seg;k++){const a0=k/seg*Math.PI*2,a1=(k+1)/seg*Math.PI*2,am=(a0+a1)/2;
  b.quad([cx+Math.cos(a1)*r,y0,cz+Math.sin(a1)*r],[cx+Math.cos(a0)*r,y0,cz+Math.sin(a0)*r],[cx,y1,cz],[cx,y1,cz],Math.cos(am)*.8,.6,Math.sin(am)*.8,0,0,1,1,c);}}
// round tower: wall + conical roof
export function tower(k,wall,roof,cx,cz,r,y0,y1,rh,roofCol,wallCol='#ffffff'){cyl(k.b(wall),cx,cz,r,y0,y1,14,col(wallCol),1,4,5);cone(k.b('solid'),cx,cz,r+.6,y1,y1+rh,14,roofCol);}
// pitched roof, ridge along x (slopes toward +/-z) or along z
export function roofX(b,x0,z0,x1,z1,y,rh,c1,c2,o=.5){const xm=(x0+x1)/2,zm=(z0+z1)/2,nz=Math.hypot(rh,(z1-z0)/2),ny=((z1-z0)/2)/nz,nzz=rh/nz;c1=col(c1);c2=col(c2||c1);
  b.quad([x0-o,y,z1+o],[x1+o,y,z1+o],[x1+o,y+rh,zm],[x0-o,y+rh,zm],0,ny,nzz,0,0,1,1,c1);b.quad([x1+o,y,z0-o],[x0-o,y,z0-o],[x0-o,y+rh,zm],[x1+o,y+rh,zm],0,ny,-nzz,0,0,1,1,c2);
  b.quad([x1,y,z1],[x1,y,z0],[x1,y+rh,zm],[x1,y+rh,zm],1,0,0,0,0,1,1,c1);b.quad([x0,y,z0],[x0,y,z1],[x0,y+rh,zm],[x0,y+rh,zm],-1,0,0,0,0,1,1,c1);}
export function roofZ(b,x0,z0,x1,z1,y,rh,c1,c2,o=.5){const xm=(x0+x1)/2,nx=Math.hypot(rh,(x1-x0)/2),ny=((x1-x0)/2)/nx,nxx=rh/nx;c1=col(c1);c2=col(c2||c1);
  b.quad([x1+o,y,z1+o],[x1+o,y,z0-o],[xm,y+rh,z0-o],[xm,y+rh,z1+o],nxx,ny,0,0,0,1,1,c1);b.quad([x0-o,y,z0-o],[x0-o,y,z1+o],[xm,y+rh,z1+o],[xm,y+rh,z0-o],-nxx,ny,0,0,0,1,1,c2);
  b.quad([x0,y,z1],[x1,y,z1],[xm,y+rh,z1],[xm,y+rh,z1],0,0,1,0,0,1,1,c1);b.quad([x1,y,z0],[x0,y,z0],[xm,y+rh,z0],[xm,y+rh,z0],0,0,-1,0,0,1,1,c1);}
// a wall line (centre-line coordinates on odd metres so it fills exactly one nav cell row; door centres on even metres, 4 m wide)
// gaps: [[centre,width,height]]; draws on batch b, blocks nav (nav may be null)
export function wallLine(b,nav,xa,za,xb,zb,h,c,{gaps=[],t=.6,y0=0,tile=4,tileH=tile,lintel=true,block=true}={}){
  const horiz=za===zb,a=horiz?xa:za,e=horiz?xb:zb;const segs=[];let cur=a;
  for(const [gc,gw=4] of [...gaps].sort((p,q)=>p[0]-q[0])){segs.push([cur,gc-gw/2]);cur=gc+gw/2;}segs.push([cur,e]);
  const put=(s0,s1,ya,yb)=>{if(s1-s0<=.01)return;horiz?tbox(b,s0-(s0===a?t/2:0),ya,za-t/2,s1+(s1===e?t/2:0),yb,za+t/2,c,tile,tileH):tbox(b,xa-t/2,ya,s0-(s0===a?t/2:0),xa+t/2,yb,s1+(s1===e?t/2:0),c,tile,tileH);};
  for(const [s0,s1] of segs){put(s0,s1,y0,h);if(block&&nav){horiz?nav.block(s0-(s0===a?t/2:0),za-t/2,s1+(s1===e?t/2:0),za+t/2,0):nav.block(xa-t/2,s0-(s0===a?t/2:0),xa+t/2,s1+(s1===e?t/2:0),0);}}
  if(lintel)for(const [gc,gw=4,gh=3.8] of gaps){put(gc-gw/2,gc+gw/2,y0+gh,h);}}
// rectangular shell of four wall lines; doors: {n|s|e|w: [centre,width,height]}
export function shell(b,nav,X0,Z0,X1,Z1,h,c,doors={},o={}){const g=k=>doors[k]?[doors[k]]:[];
  wallLine(b,nav,X0,Z0,X1,Z0,h,c,{...o,gaps:g('n')});wallLine(b,nav,X0,Z1,X1,Z1,h,c,{...o,gaps:g('s')});
  wallLine(b,nav,X0,Z0,X0,Z1,h,c,{...o,gaps:g('w')});wallLine(b,nav,X1,Z0,X1,Z1,h,c,{...o,gaps:g('e')});}
// ---------- lights ----------
export function label(txt,x,y,z,labelSprite,color='#ffd24a',s=1.1){const l=labelSprite(txt,color,'',s);l.position.set(x,y,z);return l;}
// ---------- figure decorations (accessories on top of people.js's makeFigure) ----------
const MM=(hex,o={})=>new THREE.MeshStandardMaterial({color:hex,roughness:.6,...o});
const BX=(w,h,d,m)=>new THREE.Mesh(new THREE.BoxGeometry(w,h,d),m);
const CY=(rt,rb,h,m,s=12)=>new THREE.Mesh(new THREE.CylinderGeometry(rt,rb,h,s),m);
const CO=(r,h,m,s=8)=>new THREE.Mesh(new THREE.ConeGeometry(r,h,s),m);
const SP=(r,m,s=12)=>new THREE.Mesh(new THREE.SphereGeometry(r,s,s-2),m);
const P=f=>f.userData.P;
export const deco={
  cape(f,c,len=1.05){const cp=BX(.52,len,.05,MM(c,{side:THREE.DoubleSide,roughness:.9}));cp.position.set(0,.5-len/2+.2,-.2);cp.rotation.x=.1;P(f).hips.add(cp);return cp;},
  cowl(f,c){const h=P(f).head;for(const s of[-1,1]){const e=CO(.05,.16,MM(c),4);e.position.set(s*.09,.21,-.02);e.rotation.z=-s*.12;h.add(e);}const m=BX(.3,.1,.02,MM(c));m.position.set(0,.04,.155);h.add(m);},
  bat(f){const e=new THREE.Mesh(new THREE.CircleGeometry(.07,12),new THREE.MeshBasicMaterial({color:0xf2c230}));e.scale.set(1.6,.8,1);e.position.set(0,.5,.18);P(f).hips.add(e);const b=new THREE.Mesh(new THREE.TorusGeometry(.2,.025,6,16),MM('#f2c230'));b.rotation.x=Math.PI/2;b.position.set(0,.1,0);P(f).hips.add(b);},
  mask(f){const h=P(f).head,m=MM('#b9bec6',{metalness:.7,roughness:.25});const fc=SP(.165,m);fc.scale.set(1,1.08,.95);fc.position.z=.01;h.add(fc);for(const s of[-1,1]){const e=BX(.05,.012,.02,MM('#111'));e.position.set(s*.06,.03,.15);h.add(e);}const r=BX(.04,.09,.02,MM('#8c9199'));r.position.set(0,-.04,.16);h.add(r);
    const hood=SP(.19,MM('#2f5d2c'));hood.scale.set(1,1.05,1.05);hood.position.set(0,.04,-.03);hood.rotation.x=-.1;h.add(hood);for(const s of[-1,1]){const p=SP(.13,m);p.position.set(s*.26,.62,0);P(f).hips.add(p);}},
  robe(f,c,sash){const r=CY(.2,.36,1.0,MM(c,{roughness:.9}),14);r.position.set(0,-.4,0);P(f).hips.add(r);const s=BX(.42,.06,.3,MM(sash));s.position.set(0,.12,0);P(f).hips.add(s);},
  beard(f,c='#e6e6e6'){const b=SP(.11,MM(c,{roughness:1}));b.scale.set(1.1,1.3,.9);b.position.set(0,-.14,.1);P(f).head.add(b);},
  staff(f,c='#6b4a2a'){const s=CY(.025,.03,1.9,MM(c));s.position.set(.32,.3,.18);P(f).hips.add(s);const k=SP(.06,MM('#e0b02a',{emissive:'#a87a10',emissiveIntensity:.5}));k.position.set(.32,1.27,.18);P(f).hips.add(k);},
  ears(f,c){const h=P(f).head;for(const s of[-1,1]){const e=CO(.04,.17,MM(c),6);e.position.set(s*.165,.07,0);e.rotation.z=-s*1.05;h.add(e);}},
  brows(f,c='#0b0b0b'){const h=P(f).head;for(const s of[-1,1]){const b=BX(.07,.016,.02,MM(c));b.position.set(s*.065,.085,.15);b.rotation.z=s*.45;h.add(b);}},
  fringe(f,c='#0b0b0b'){const b=BX(.31,.07,.06,MM(c));b.position.set(0,.115,.12);P(f).head.add(b);},
  delta(f,c='#e0b02a'){const d=CO(.05,.1,new THREE.MeshBasicMaterial({color:c}),3);d.position.set(-.1,.5,.18);d.rotation.x=Math.PI/2;P(f).hips.add(d);},
  bigHead(f,sx=1.35,sy=1.5){P(f).head.scale.set(sx,sy,sx);P(f).head.position.y+=.05;},
  eyes(f,c='#05060a'){const h=P(f).head;for(const s of[-1,1]){const e=SP(.055,new THREE.MeshBasicMaterial({color:c}));e.scale.set(.8,1.5,.5);e.position.set(s*.065,.0,.14);e.rotation.z=s*.3;h.add(e);}},
  antennae(f,c='#7bf0c2'){const h=P(f).head;for(const s of[-1,1]){const a=CY(.008,.008,.2,MM('#7be07b'),4);a.position.set(s*.07,.28,0);a.rotation.z=-s*.3;h.add(a);const t=SP(.025,new THREE.MeshBasicMaterial({color:c}),6);t.position.set(s*.1,.38,0);h.add(t);}},
  coat(f,c='#f7f8fb',trim='#ff4d79'){const r=CY(.24,.36,.95,MM(c,{roughness:.8,side:THREE.DoubleSide}),14);r.position.set(0,-.18,0);P(f).hips.add(r);const l=CY(.245,.365,.05,MM(trim,{emissive:trim,emissiveIntensity:.35}),14);l.position.set(0,-.62,0);P(f).hips.add(l);
    for(const s of[-1,1]){const v=BX(.05,.5,.02,MM(trim));v.position.set(s*.06,.36,.19);v.rotation.z=s*.12;P(f).hips.add(v);}},
  cap(f,c='#101014',front='#f1f1f1'){const h=P(f).head;const d=new THREE.Mesh(new THREE.SphereGeometry(.18,14,10,0,Math.PI*2,0,Math.PI*.5),MM(c));d.position.y=.04;h.add(d);const fr=new THREE.Mesh(new THREE.SphereGeometry(.182,10,8,-.9,1.8,0,Math.PI*.5),MM(front));fr.position.y=.041;h.add(fr);const br=BX(.26,.02,.17,MM(c));br.position.set(0,.06,.2);h.add(br);},
  bow(f,c){const h=P(f).head;for(const s of[-1,1]){const b=CO(.05,.1,MM(c),3);b.position.set(s*.12,.14,-.06);b.rotation.z=s*1.6;h.add(b);}},
  boots(f,c){for(const side of[P(f).legL,P(f).legR]){const b=BX(.13,.16,.24,MM(c));b.position.set(0,-.38,.04);side.knee.add(b);}},
  scale(f,s){f.scale.setScalar(s);}
};
// ---------- robots ----------
export function makeRobot(color,{tall=1,label:lb,labelSprite}={}){const g=new THREE.Group(),m=MM(color,{roughness:.35,metalness:.3}),dk=MM('#2a2d36',{roughness:.5,metalness:.4});
  const body=BX(.6,.8*tall,.46,m);body.position.y=.75*tall+.1;g.add(body);const head=BX(.42,.34,.36,m);head.position.y=1.5*tall+.05;g.add(head);
  for(const s of[-1,1]){const e=new THREE.Mesh(new THREE.BoxGeometry(.1,.07,.02),new THREE.MeshBasicMaterial({color:0x7cf3ff}));e.position.set(s*.1,1.53*tall+.05,.185);g.add(e);const a=CY(.05,.05,.7*tall,dk,6);a.position.set(s*.4,.8*tall+.1,0);g.add(a);const w=CY(.16,.16,.1,dk,12);w.rotation.z=Math.PI/2;w.position.set(s*.25,.16,0);g.add(w);}
  const an=CY(.01,.01,.25,dk,4);an.position.y=1.8*tall+.05;g.add(an);const t=SP(.04,new THREE.MeshBasicMaterial({color:0xff5aa0}),6);t.position.y=1.95*tall+.05;g.add(t);
  const pnl=BX(.28,.2,.02,new THREE.MeshBasicMaterial({color:0x7cf3ff}));pnl.position.set(0,.85*tall,.235);g.add(pnl);
  g.traverse(o=>{if(o.isMesh)o.castShadow=true;});g.userData.robot=true;g.userData.bobBase=0;
  if(lb&&labelSprite){const s=labelSprite(lb,'#ffd0e6','',.5);s.position.y=2.35*tall;g.add(s);}return g;}

// the estates' trees: a real baked tree when the build has them (trees.js), else the cone tree
// k.shift: a place built on its own lot (places.js lot()) plants its trees at the real spot; they are not part of its moved group
export function tree(k,nav,x,z,sc=1,leaf='#4f8a42'){const d=k.shift||{dx:0,dz:0};if(plantOne([...LEAFY,...CONIFER],x+d.dx,z+d.dz,8*sc)){if(nav)nav.block(x-.5,z-.5,x+.5,z+.5,0);return;}cyl(k.b('solid'),x,z,.25*sc,0,2.4*sc,5,col('#5b4030'),1,1,1);cone(k.b('solid'),x,z,2*sc,1.4*sc,4.6*sc,8,leaf);cone(k.b('solid'),x,z,1.5*sc,3.2*sc,6.2*sc,8,col(leaf).multiplyScalar(1.12));if(nav)nav.block(x-.5,z-.5,x+.5,z+.5,0);}
export function cypress(k,nav,x,z,sc=1){const d=k.shift||{dx:0,dz:0};if(plantOne(['cypress_italian'],x+d.dx,z+d.dz,8.5*sc)){if(nav)nav.block(x-.5,z-.5,x+.5,z+.5,0);return;}cyl(k.b('solid'),x,z,.2*sc,0,1*sc,5,col('#4a3526'),1,1,1);cone(k.b('solid'),x,z,1.1*sc,.8*sc,7*sc,8,'#2f5a38');if(nav)nav.block(x-.5,z-.5,x+.5,z+.5,0);}
// vertical emissive rectangles on a wall (for stained glass / windows): axis 'x' = wall faces +-x at coordinate c, spanning z; 'z' = faces +-z, spanning x
export function pane(b,axis,c,a0,a1,y0,y1,color,both=.33){color=col(color);if(axis==='x'){for(const s of[-1,1])b.quad([c+s*both,y0,s>0?a1:a0],[c+s*both,y0,s>0?a0:a1],[c+s*both,y1,s>0?a0:a1],[c+s*both,y1,s>0?a1:a0],s,0,0,0,0,1,1,color);}
  else{for(const s of[-1,1])b.quad([s>0?a0:a1,y0,c+s*both],[s>0?a1:a0,y0,c+s*both],[s>0?a1:a0,y1,c+s*both],[s>0?a0:a1,y1,c+s*both],0,0,s,0,0,1,1,color);}}
