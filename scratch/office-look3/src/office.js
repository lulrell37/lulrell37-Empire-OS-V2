import * as THREE from 'three';
import {Batch,sideBox,Nav,col,cv,CT,rng,lerp,clamp} from './util.js';
import {beam} from './world.js';
import {makeFigure} from './people.js';
import {labelSprite} from './textures.js';

// Persona colours: read from src/personas/personas.js (`color:`) -- see test.mjs, which fails if these drift.
export const PERSONAS={
 ara:{id:'ara',name:'A.R.A.',role:'Chief of Staff',color:'#00CED1',skin:'#d9a273',hair:'#1a1210',hairLong:true,work:['Reading your calendar and email','Triaging Telegram pass-offs','Writing the morning brief','Checking W.I.R.E. headlines'],screens:['calendar','hud','docs'],jobs:['Morning brief','Weather read']},
 jarvis:{id:'jarvis',name:'J.A.R.V.I.S.',role:'Engineer & Builder',color:'#FF7A00',skin:'#e8c4a0',hair:'#3a3a40',work:['Reviewing a pull request','Running the test suite','Watching the build queue','Fixing a server bug'],screens:['code','code','hud'],jobs:['Office look test 3','Server health check']},
 atlas:{id:'atlas',name:'A.T.L.A.S.',role:'Money & Targets',color:'#D4A017',skin:'#b57a52',hair:'#222',work:['Logging revenue','Checking subscriptions','Reviewing stock picks','Updating monthly targets'],screens:['portfolio','chart','docs'],jobs:['Money watch','Stock desk scan']},
 talon:{id:'talon',name:'T.A.L.O.N.',role:'Trader',color:'#17C08B',skin:'#8a5a3a',hair:'#111',work:['Watching XAUUSD on the 15m','Marking BTC liquidity','Reading Nasdaq structure','Waiting on the retest'],screens:['chart','chart','ticker'],jobs:['Quick scalp scan','Market update']},
 aisha:{id:'aisha',name:'A.I.S.H.A.',role:'Legal & Politics',color:'#7B2FBE',skin:'#c58c5f',hair:'#150f12',hairLong:true,work:['Reading a contract','Breaking down a new bill','Checking a terms page','Drafting a plain-English summary'],screens:['docs','docs','calendar'],jobs:['Political brief','Contract review']},
 haven:{id:'haven',name:'H.A.V.E.N.',role:'Health',color:'#F0F0F0',skin:'#f1c8a0',hair:'#b08a50',hairLong:true,work:['Reading your watch data','Planning meals and protein','Checking sleep trends','Writing the weekly health review'],screens:['vitals','vitals','docs'],jobs:['Health sync','Meal log']},
 rogue:{id:'rogue',name:'R.O.G.U.E.',role:'Video Editor',color:'#4A9E7A',skin:'#d9a273',hair:'#262626',work:['Cutting a reel','Scanning a long video for clips','Syncing captions','Rendering a 9:16 export'],screens:['timeline','timeline','hud'],jobs:['Clip scan','Raw edit']},
 stephanie:{id:'stephanie',name:'S.T.E.P.H.A.N.I.E.',role:'Teacher',color:'#B05A5A',skin:'#e0b08a',hair:'#4a2a20',hairLong:true,work:['Planning the next lesson','Grading the multiplication drill','Writing a spelling word','Updating the course tracker'],screens:['docs','calendar','hud'],jobs:['Lesson plan','Drill grading']},
 selene:{id:'selene',name:'S.E.L.E.N.E.',role:'Brand & Design',color:'#FF69B4',skin:'#c58c5f',hair:'#2a1030',hairLong:true,work:['Designing an Instagram post','Picking a music track','Sketching a logo','Reviewing the content board'],screens:['hud','timeline','docs'],jobs:['Design render','Instagram watch']}};
export const ORDER=['jarvis','atlas','talon','aisha','haven','rogue','ara','stephanie','selene'];
export const OFFY=70.3;
const XE=[6,13,20,30,37,44],NZ0=-38,NZ1=-30,CZ0=-30,CZ1=-22,SZ0=-22,SZ1=-14;
const ROOMS=[['jarvis','jarvis'],['atlas'],['lobby'],['talon'],['aisha']].map((r,i)=>({id:r[0],x0:XE[i],x1:XE[i+1],z0:NZ0,z1:NZ1,north:true}))
 .concat(['haven','rogue','ara','stephanie','selene'].map((id,i)=>({id,x0:XE[i],x1:XE[i+1],z0:SZ0,z1:SZ1,north:false})));
for(const r of ROOMS){r.cx=(r.x0+r.x1)/2;r.cz=(r.z0+r.z1)/2;}
export const ROOMMAP=Object.fromEntries(ROOMS.map(r=>[r.id,r]));

function screenTex(kind,seed,label){const[c,g]=cv(512,320);const r=rng(seed*977+13);const bg={code:'#0d1117',chart:'#07101c',calendar:'#f4f6fa',portfolio:'#0b1520',timeline:'#15161c',vitals:'#02100a',docs:'#eef0f4',hud:'#08121e',ticker:'#050a10'}[kind]||'#0b1520';g.fillStyle=bg;g.fillRect(0,0,512,320);
  if(kind==='chart'||kind==='ticker'){g.strokeStyle='#14283f';for(let i=0;i<10;i++){g.beginPath();g.moveTo(0,i*32);g.lineTo(512,i*32);g.stroke();}let y=170;for(let i=0;i<34;i++){const o=y,cl=y+(r()-.5)*34;y=cl+(r()-.55)*6;const up=cl<o;g.strokeStyle=g.fillStyle=up?'#21d07a':'#ff4d5e';g.beginPath();g.moveTo(20+i*14,Math.min(o,cl)-10);g.lineTo(20+i*14,Math.max(o,cl)+10);g.stroke();g.fillRect(16+i*14,Math.min(o,cl),8,Math.max(3,Math.abs(cl-o)));}g.fillStyle='#ffd24a';g.font='bold 26px sans-serif';g.fillText(label||'XAUUSD 15m',16,32);}
  else if(kind==='code'){const cs=['#7ee0a8','#7fb8ff','#ffd24a','#ff9db0','#c9d1d9'];for(let i=0;i<22;i++){let x=20+Math.floor(r()*4)*24;for(let k=0;k<1+Math.floor(r()*4);k++){const w=20+r()*90;g.fillStyle=cs[Math.floor(r()*5)];g.fillRect(x,18+i*13,w,7);x+=w+8;}}}
  else if(kind==='calendar'){g.fillStyle='#d33';g.fillRect(0,0,512,44);g.fillStyle='#fff';g.font='bold 28px sans-serif';g.fillText('DECEMBER',16,32);g.fillStyle='#223';for(let i=0;i<35;i++){const x=10+(i%7)*70,y=60+Math.floor(i/7)*48;g.strokeStyle='#cdd3dc';g.strokeRect(x,y,66,44);if(r()>.6){g.fillStyle=['#ffd24a','#7ee0a8','#7fb8ff','#ff9db0'][Math.floor(r()*4)];g.fillRect(x+3,y+20,60,10);g.fillStyle='#223';}}}
  else if(kind==='portfolio'){g.fillStyle='#ffd24a';g.font='bold 24px sans-serif';g.fillText('REVENUE  MTD',16,32);for(let i=0;i<12;i++){const h=20+r()*130;g.fillStyle=i%3?'#21d07a':'#2fa8ff';g.fillRect(40+i*36,280-h,24,h);}}
  else if(kind==='timeline'){const cs=['#4a8fff','#ff6b6b','#7ee0a8','#ffd24a'];g.fillStyle='#000';g.fillRect(14,12,300,170);const gr=g.createLinearGradient(14,12,314,182);gr.addColorStop(0,'#ff8a5c');gr.addColorStop(1,'#3a4a8a');g.fillStyle=gr;g.fillRect(18,16,292,162);for(let t=0;t<4;t++){let x=10;while(x<490){const w=30+r()*80;g.fillStyle=cs[(t+Math.floor(r()*2))%4];g.fillRect(x,200+t*26,Math.min(w,500-x),20);x+=w+4;}}g.fillStyle='#fff';g.fillRect(250,192,3,120);}
  else if(kind==='vitals'){g.strokeStyle='#21d07a';g.lineWidth=3;g.beginPath();for(let x=0;x<512;x++){const p=x%128;let y=110;if(p>=56&&p<62)y=165-(p-56)*20;if(p>=62&&p<66)y=40;if(p>=66&&p<70)y=150;x?g.lineTo(x,y):g.moveTo(x,y);}g.stroke();g.fillStyle='#21d07a';g.font='bold 56px sans-serif';g.fillText('72',20,230);g.fillStyle='#7fd8ff';g.fillText('98',250,230);}
  else if(kind==='docs'){g.fillStyle='#223';g.font='bold 24px serif';g.fillText(label||'DOCUMENT',20,38);for(let i=0;i<18;i++){g.fillStyle='#aab';g.fillRect(20,60+i*14,r()>.2?470:300,5);}}
  else{g.fillStyle='#7fd8ff';g.font='bold 24px sans-serif';g.fillText('EMPIRE OS',16,32);const cs=['#ffd24a','#7ee0a8','#7fb8ff','#ff9db0'];for(let i=0;i<6;i++){g.strokeStyle=cs[i%4];g.lineWidth=2;g.strokeRect(16+(i%3)*160,60+Math.floor(i/3)*120,148,108);g.fillStyle=cs[i%4];g.fillRect(24+(i%3)*160,100+Math.floor(i/3)*120,40+r()*90,8);}}
  return CT(c,4);}

export function buildOffice(scene,mobile,opts={}){const real=!!opts.real;
  const OB=new Batch(),OE=new Batch(),nav=new Nav(6,-38,38,24,1);const R=rng(8);const out={nav,rooms:ROOMS,figs:{},seats:{},lights:[],spots:{},furn:[]};let curR=null;
  const box=(x0,y0,z0,x1,y1,z1,c,b=OB)=>sideBox(b,b,x0,z0,x1,z1,y0+OFFY,y1+OFFY,c,c,1e9,1e9);
  const C=h=>col(h),glassM=new THREE.MeshStandardMaterial({color:0xcfe9ff,transparent:true,opacity:.13,roughness:.05,metalness:.2,depthWrite:false,side:THREE.DoubleSide,envMapIntensity:1.5});
  const glassGeo=[];const pane=(x0,z0,x1,z1,h=3.6)=>{const g=new THREE.PlaneGeometry(Math.hypot(x1-x0,z1-z0),h);const m=new THREE.Mesh(g,glassM);m.position.set((x0+x1)/2,OFFY+h/2,(z0+z1)/2);m.rotation.y=-Math.atan2(z1-z0,x1-x0);scene.add(m);};
  const dark=C('#20242b'),metal=C('#9aa3ad'),wood=C('#8a5a35'),white=C('#e9e9e4');
  // ---- floor
  box(5.7,-.3,-38.3,44.3,0,-13.7,C('#23272e'));
  // corridor polished + room rugs
  const rug=(r,c)=>{const cc=C(c).multiplyScalar(.55);box(r.x0+.5,0,r.z0+.5,r.x1-.5,.04,r.z1-.5,cc);};
  for(const r of ROOMS){const p=PERSONAS[r.id];if(p)rug(r,p.color);else box(r.x0+.5,0,r.z0+.5,r.x1-.5,.04,r.z1-.5,C('#3a3f48'));}
  box(6.2,0,CZ0+.2,43.8,.03,CZ1-.2,C('#2f343c'));box(6.2,.03,-26.2,43.8,.05,-25.8,C('#9a7b2c'),OE);
  // ---- outer glass walls with frames
  const frame=C('#1b1f25'),F=(x0,z0,x1,z1)=>{box(x0,0,z0,x1,.12,z1,frame);box(x0,3.55,z0,x1,3.7,z1,frame);};
  pane(6,-38,44,-38);pane(44,-38,44,-14);pane(44,-14,6,-14);pane(6,-14,6,-38);
  box(5.9,0,-38.1,44.1,.12,-37.9,frame);box(5.9,0,-14.1,44.1,.12,-13.9,frame);box(5.9,0,-38.1,6.1,.12,-13.9,frame);box(43.9,0,-38.1,44.1,.12,-13.9,frame);
  box(5.9,3.55,-38.1,44.1,3.7,-37.9,frame);box(5.9,3.55,-14.1,44.1,3.7,-13.9,frame);box(5.9,3.55,-38.1,6.1,3.7,-13.9,frame);box(43.9,3.55,-38.1,44.1,3.7,-13.9,frame);
  for(let x=6;x<=44;x+=3.8){box(x-.05,0,-38.1,x+.05,3.6,-37.9,frame);box(x-.05,0,-14.1,x+.05,3.6,-13.9,frame);}
  for(let z=-38;z<=-14;z+=3){box(5.9,0,z-.05,6.1,3.6,z+.05,frame);box(43.9,0,z-.05,44.1,3.6,z+.05,frame);}
  // nav boundary walls
  nav.block(5,-39,45,-37.4,0);nav.block(5,-14.6,45,-13,0);nav.block(5,-39,6.6,-13,0);nav.block(43.4,-39,45,-13,0);
  // ---- partitions (glass) with doors
  const gap=(cx,w)=>[cx-w/2,cx+w/2];
  const wallZ=(z,x0,x1,pc)=>{pane(x0,z,x1,z);const f=C(pc||'#2a2f36');box(x0,0,z-.05,x1,.12,z+.05,f);box(x0,3.5,z-.05,x1,3.6,z+.05,f);nav.block(x0,z-.35,x1,z+.35,0);};
  const wallX=(x,z0,z1,pc)=>{pane(x,z0,x,z1);const f=C(pc||'#2a2f36');box(x-.05,0,z0,x+.05,.12,z1,f);box(x-.05,3.5,z0,x+.05,3.6,z1,f);nav.block(x-.35,z0,x+.35,z1,0);};
  for(const x of XE.slice(1,-1)){wallX(x,NZ0,NZ1);wallX(x,SZ0,SZ1);}
  for(const r of ROOMS){if(r.id==='lobby')continue;const z=r.north?NZ1:SZ0,w=r.id==='ara'?3.4:2.4,[g0,g1]=gap(r.cx,w);const pc=PERSONAS[r.id].color;wallZ(z,r.x0,g0,pc);wallZ(z,g1,r.x1,pc);
    // glowing door frame in persona colour
    box(g0-.06,0,z-.08,g0+.06,3.4,z+.08,C(pc),OE);box(g1-.06,0,z-.08,g1+.06,3.4,z+.08,C(pc),OE);box(g0,3.3,z-.08,g1,3.45,z+.08,C(pc),OE);
    // sign above the door (plane facing the corridor)
    const sg=labelSprite(PERSONAS[r.id].name,pc,PERSONAS[r.id].role,.7);sg.position.set(r.cx,OFFY+3.9,z+(r.north?1.2:-1.2));sg.material.depthTest=true;scene.add(sg);
    out.spots[r.id]={door:[r.cx,r.north?z+1.3:z-1.3]};}
  // ---- lobby: solid north wall with elevator + live board
  box(20,0,-38.1,30,3.7,-37.8,C('#1c2027'));box(19.9,0,-38.1,20.1,3.7,-30,C('#1c2027'));
  box(20.2,0,-38,21.6,3.7,-37.7,metal);box(23.4,0,-38,24.6,3.7,-37.7,metal);box(20.2,3.2,-38,24.6,3.7,-37.7,metal);
  const doorL=new THREE.Mesh(new THREE.BoxGeometry(.85,3.1,.12),new THREE.MeshStandardMaterial({color:0xc9ced4,metalness:.8,roughness:.3})),doorR=doorL.clone();
  doorL.position.set(21.6+.43,OFFY+1.55,-37.72);doorR.position.set(23.4-.43,OFFY+1.55,-37.72);scene.add(doorL,doorR);out.doors={l:doorL,r:doorR,lx:22.03,rx:22.97};
  const arrow=labelSprite('▼ ELEVATOR','#ffd24a','',.8);arrow.position.set(22.5,OFFY+4.3,-36.6);scene.add(arrow);
  out.elevator={x:22.5,z:-36.4};
  // board
  const bc=cv(1024,512);const board=new THREE.Mesh(new THREE.PlaneGeometry(6.2,3.1),new THREE.MeshBasicMaterial({map:CT(bc[0],8),toneMapped:false}));board.position.set(26.6,OFFY+2.0,-37.64);scene.add(board);
  box(23.4,.3,-37.8,29.8,3.65,-37.7,C('#0b0e12'));box(23.5,3.55,-37.66,29.7,3.62,-37.6,C('#d4a017'),OE);
  out.board={ctx:bc[1],tex:board.material.map,w:1024,h:512};
  // lobby seating
  if(real){out.furn.push({t:'sofa',x:22.5,z:-30.9,yaw:Math.PI},{t:'sofa',x:27.5,z:-30.9,yaw:Math.PI},{t:'table',x:25,z:-30.3},{t:'clock',x:25,z:-37.5},{t:'coat',x:30.6,z:-37.2});}else{box(21,0,-31.5,24,.45,-30.6,C('#3a3f48'));box(21,.45,-31.5,24,1,-31.2,C('#3a3f48'));box(26,0,-31.5,29,.45,-30.6,C('#3a3f48'));box(26,.45,-31.5,29,1,-31.2,C('#3a3f48'));}
  nav.block(21,-31.6,24,-30.5,0);nav.block(26,-31.6,29,-30.5,0);
  // ---- room furniture
  const desk=(r,x,z,w,color,cw=0)=>{if(real){out.furn.push({t:'desk',x,z,w,color,id:r.id});nav.block(x-w/2,z-.5,x+w/2,z+.5,0);return;}box(x-w/2,.72,z-.45,x+w/2,.78,z+.45,C(color));box(x-w/2+.05,0,z-.4,x-w/2+.12,.72,z+.4,C('#2a2f36'));box(x+w/2-.12,0,z-.4,x+w/2-.05,.72,z+.4,C('#2a2f36'));nav.block(x-w/2,z-.5,x+w/2,z+.5,0);};
  const chair=(x,z,c)=>{if(real){out.furn.push({t:'chair',x,z,color:c,id:curR&&curR.id});return;}box(x-.28,.45,z-.28,x+.28,.52,z+.28,C(c));box(x-.28,.52,z-.3,x+.28,1.05,z-.22,C(c));box(x-.04,0,z-.04,x+.04,.45,z+.04,C('#222'));box(x-.3,0,z-.04,x+.3,.06,z+.04,C('#222'));box(x-.04,0,z-.3,x+.04,.06,z+.3,C('#222'));};
  const shelf=(x0,z0,x1,z1,h,c,books=true)=>{box(x0,0,z0,x1,h,z1,C(c));if(books){const zf=(z0+z1)/2;for(let y=.4;y<h-.2;y+=.55){let x=x0+.1;while(x<x1-.2){const bw=.07+R()*.1;box(x,y,z0+.05,x+bw,y+.35+R()*.12,z1-.05,C(['#b04040','#4060b0','#d0a030','#408060','#8040a0','#ddd'][Math.floor(R()*6)]));x+=bw+.01;}}}nav.block(x0,z0,x1,z1,0);};
  const plant=(x,z,s=1)=>{if(real){out.furn.push({t:'plant',x,z,s});nav.block(x-.3*s,z-.3*s,x+.3*s,z+.3*s,0);return;}box(x-.2*s,0,z-.2*s,x+.2*s,.4*s,z+.2*s,C('#6a4a38'));for(const[dx,dy,dz,r] of[[0,.9,0,.4],[.15,1.25,.1,.3],[-.15,1.1,-.1,.3]])box(x+dx*s-r*s,dy*s-r*s*.6,z+dz*s-r*s,x+dx*s+r*s,dy*s+r*s,z+dz*s+r*s,C('#3f8a45'));nav.block(x-.3*s,z-.3*s,x+.3*s,z+.3*s,0);};
  const monitor=(x,z,w,kind,seed,label,y=.78,faceS=true)=>{const h=w*.58;box(x-.03,y,z-.03,x+.03,y+.2,z+.03,C('#222'));box(x-w/2,y+.2,z-.025,x+w/2,y+.2+h,z+.025,C('#0c0e12'));
    const t=screenTex(kind,seed,label);const m=new THREE.Mesh(new THREE.PlaneGeometry(w-.06,h-.06),new THREE.MeshBasicMaterial({map:t,toneMapped:false,side:THREE.DoubleSide}));m.position.set(x,OFFY+y+.2+h/2,z+.03*(faceS?1:-1));if(!faceS)m.rotation.y=Math.PI;scene.add(m);return m;};
  const wallScreen=(x,y,z,w,kind,seed,label,rotY=0)=>{const h=w*.56;const t=screenTex(kind,seed,label);const m=new THREE.Mesh(new THREE.PlaneGeometry(w,h),new THREE.MeshBasicMaterial({map:t,toneMapped:false}));m.position.set(x,OFFY+y,z);m.rotation.y=rotY;scene.add(m);return m;};
  const strip=(x0,z0,x1,z1,c)=>box(x0,3.1,z0,x1,3.16,z1,C(c),OE);
  for(const r of ROOMS){if(r.id==='lobby')continue;curR=r;const p=PERSONAS[r.id],cx=r.cx,cz=r.cz,back=r.north?r.z0+.5:r.z0+.5,pc=p.color;
    const deskZ=cz+1.0,deskW=r.id==='ara'?3.4:2.4;
    desk(r,cx,deskZ,deskW,r.id==='ara'?'#3a2a20':'#5a4030');chair(cx,cz-.15,pc==='#F0F0F0'?'#b8bcc2':pc);
    if(!(real&&r.id==='ara'))p.screens.forEach((k,i)=>{const n=p.screens.length;const w=.62;const x=cx+(i-(n-1)/2)*(w+.06);monitor(x,deskZ-.1,w,k,i+(p.id.length*3),k==='chart'?(p.id==='talon'?['XAUUSD 15m','BTCUSD 1H','NAS100 5m'][i]||'XAUUSD':'GOLD'):'',.78,!real);});
    if(!real){box(cx+deskW/2-.5,.78,deskZ+.1,cx+deskW/2-.3,.86,deskZ+.3,C('#aaa'));}
    if(!real){box(cx-deskW/2+.2,.78,deskZ+.05,cx-deskW/2+.24,1.2,deskZ+.09,C('#222'));box(cx-deskW/2+.1,1.15,deskZ+.0,cx-deskW/2+.38,1.25,deskZ+.14,C(pc),OE);}
    // glowing accent strip along the back wall + base
    const bz=r.north?r.z0+.15:r.z0+.15;if(r.north)strip(r.x0+.4,r.z0+.12,r.x1-.4,r.z0+.2,pc);else strip(r.x0+.4,r.z0+.12,r.x1-.4,r.z0+.2,pc);
    box(r.x0+.4,.05,r.z1-.25,r.x1-.4,.1,r.z1-.2,C(pc),OE);
    // persona props
    const bx0=r.x0+.5,bx1=r.x1-.5,zb=r.z0+.6;
    if(p.id==='jarvis'){for(let i=0;i<3;i++){const x=bx0+i*.95;box(x,0,zb-.3,x+.8,2.2,zb+.5,C('#262b33'));for(let k=0;k<9;k++)box(x+.08,.2+k*.22,zb+.5,x+.72,.2+k*.22+.07,zb+.52,C(['#ff7a00','#3cd06a','#2fa8ff'][(k+i)%3]),OE);nav.block(x,zb-.3,x+.8,zb+.5,0);}
      wallScreen(bx1-.9,2.2,r.z0+.1,1.4,'code',3,'',0);}
    if(p.id==='atlas'){for(let k=0;k<3;k++)box(bx0+.1+k*.5,0,zb,bx0+.55+k*.5,.2,zb+.7,C('#d4a017'));box(bx0+.3,.2,zb,bx0+.75,.4,zb+.7,C('#e8c040'));nav.block(bx0,zb,bx0+1.6,zb+.8,0);wallScreen(bx1-1,2.1,r.z0+.1,1.8,'portfolio',4,'',0);box(bx1-1.8,0,zb-.3,bx1-.3,1.3,zb+.4,C('#3a3a40'));nav.block(bx1-1.8,zb-.3,bx1-.3,zb+.4,0);}
    if(p.id==='talon'){wallScreen(r.cx-1.5,2.1,r.z0+.1,1.5,'chart',5,'BTCUSD 1H');wallScreen(r.cx,2.1,r.z0+.1,1.5,'chart',6,'XAUUSD 15m');wallScreen(r.cx+1.5,2.1,r.z0+.1,1.5,'ticker',7,'NAS100');box(bx0,0,zb,bx0+.5,1,zb+.5,C('#2a2f36'));nav.block(bx0,zb,bx0+.5,zb+.5,0);}
    if(p.id==='aisha'){shelf(bx0,zb-.3,bx1,zb+.3,2.3,'#4a3550');box(bx1-.7,0,zb+.9,bx1-.1,1,zb+1.5,C('#5a4a60'));box(bx1-.65,1,zb+1.05,bx1-.15,1.07,zb+1.45,C('#d4a017'));}
    if(p.id==='haven'){plant(bx0+.3,zb);plant(bx1-.3,zb,1.2);box(r.cx-1,0,r.z1-1.4,r.cx+1,.04,r.z1-.5,C('#8fbf9f'));box(bx1-.8,0,zb-.1,bx1-.3,1.1,zb+.4,C('#9bc7e8'));nav.block(bx1-.8,zb-.1,bx1-.3,zb+.4,0);wallScreen(r.cx,2.2,r.z0+.1,1.8,'vitals',9,'');}
    if(p.id==='rogue'){wallScreen(r.cx-.9,2.1,r.z0+.1,1.7,'timeline',11,'');wallScreen(r.cx+.9,2.1,r.z0+.1,1.7,'timeline',12,'');box(bx0,0,zb,bx0+.5,1.4,zb+.4,C('#222'));out.holo=out.holo||[];out.holo.push([r.cx+1.9,OFFY+1.4,r.cz+.1,'#4A9E7A']);
      box(bx1-.5,0,zb,bx1-.1,1.6,zb+.4,C('#222'));nav.block(bx1-.6,zb,bx1,zb+.5,0);}
    if(p.id==='stephanie'){shelf(bx0,zb-.3,r.cx-.5,zb+.3,2.2,'#6a4a3a');box(r.cx+.4,.9,zb-.1,bx1,2.5,zb+.05,C('#16301f'));box(r.cx+.4,.85,zb-.1,bx1,.9,zb+.1,C('#8a6a3a'));nav.block(r.cx+.4,zb-.2,bx1,zb+.3,0);}
    if(p.id==='selene'){beam(OB,[bx0+.3,OFFY,zb+.8],[bx0+.8,OFFY+1.7,zb+.55],.06,C('#8a5a35'));beam(OB,[bx0+1.3,OFFY,zb+.8],[bx0+.8,OFFY+1.7,zb+.55],.06,C('#8a5a35'));box(bx0+.25,1.0,zb+.5,bx0+1.35,1.9,zb+.58,C('#f4f0e8'));nav.block(bx0,zb+.3,bx0+1.6,zb+1.1,0);
      for(let i=0;i<8;i++)box(bx1-1.9+(i%4)*.46,1.6+Math.floor(i/4)*.5,r.z0+.1,bx1-1.5+(i%4)*.46,2.0+Math.floor(i/4)*.5,r.z0+.13,C(['#ff69b4','#ffd24a','#7fd8ff','#a070e0','#fff'][i%5]));}
    if(p.id==='ara'){wallScreen(r.cx-1.9,2.1,r.z0+.1,1.4,'calendar',21,'');wallScreen(r.cx+1.9,2.1,r.z0+.1,1.4,'hud',22,'');box(bx0,0,zb,bx0+2.2,.5,zb+.8,C('#2d5a5c'));box(bx0,.5,zb,bx0+2.2,1,zb+.2,C('#2d5a5c'));nav.block(bx0,zb,bx0+2.2,zb+.8,0);box(bx1-1,0,zb,bx1,1.3,zb+.5,C('#3a2a20'));nav.block(bx1-1,zb,bx1,zb+.5,0);plant(bx1-.3,r.z1-.6,1.2);}
    // seat
    out.seats[r.id]={x:cx,z:cz-.15,yaw:0};
  }
  // ---- corridor: coffee bar west, lounge east, plants
  box(6.3,0,-29,9.4,1.05,-24.6,C('#5a4030'));box(6.3,1.05,-29,9.4,1.12,-24.6,C('#d8d4cc'));box(6.6,1.12,-27.8,7.6,1.62,-26.8,C('#222'));box(6.8,1.4,-27.6,7.4,1.45,-27.55,C('#ff4040'),OE);nav.block(6.3,-29,9.4,-24.6,0);
  if(real){out.furn.push({t:'sofa',x:42.6,z:-27.2,yaw:-Math.PI/2},{t:'table',x:40.4,z:-27.2},{t:'floorLamp',x:43.2,z:-24.6},{t:'coffeeMachine',x:7.1,z:-27.3,y:1.12});}else{box(41.2,0,-29,43.7,.5,-25.5,C('#4a4f5a'));box(43.3,.5,-29,43.7,1.2,-25.5,C('#4a4f5a'));box(40,0,-28,40.8,.35,-26.5,C('#2a2f36'));}nav.block(41.2,-29,43.8,-25.4,0);
  plant(10.2,-23.3,1.3);plant(40.5,-23.3,1.3);plant(18.5,-29.3,1.1);plant(31.5,-29.3,1.1);
  out.spots.coffee={x:10.6,z:-26.7,yaw:-Math.PI/2,act:'Getting a coffee',emoji:'☕'};out.spots.lounge={x:40.9,z:-27.2,yaw:Math.PI/2,sit:true,act:'Resting on the lounge sofa',emoji:'🛋'};
  out.spots.gaze={x:7.4,z:-23.2,yaw:-Math.PI/2,act:'Looking out over the city',emoji:'🏙'};out.spots.gaze2={x:42.4,z:-23.0,yaw:Math.PI/2,act:'Looking out over the city',emoji:'🏙'};out.spots.stretch={x:24,z:-26,yaw:0,act:'Stretching legs',emoji:'🚶'};
  // roof edge sky-lights (corner posts)
  // ---- build meshes
  const mkb=(b,m)=>{const me=new THREE.Mesh(b.geo(),m);me.castShadow=!mobile;me.receiveShadow=true;scene.add(me);return me;};
  mkb(OB,new THREE.MeshStandardMaterial({vertexColors:true,roughness:.55,metalness:.1}));mkb(OE,new THREE.MeshBasicMaterial({vertexColors:true,toneMapped:false}));
  // holo for rogue
  out.holoMeshes=[];for(const h of out.holo||[]){const m=new THREE.Mesh(new THREE.ConeGeometry(.55,1.0,16,1,true),new THREE.MeshBasicMaterial({color:h[3],transparent:true,opacity:.35,blending:THREE.AdditiveBlending,depthWrite:false,side:THREE.DoubleSide}));m.position.set(h[0],h[1]+.5,h[2]);m.scale.y=-1;scene.add(m);const b=new THREE.Mesh(new THREE.CylinderGeometry(.5,.55,.08,16),new THREE.MeshBasicMaterial({color:h[3]}));b.position.set(h[0],h[1]-.05,h[2]);scene.add(b);out.holoMeshes.push(m);}
  // lights
  const n=mobile?2:4;for(let i=0;i<n;i++){const l=new THREE.PointLight(0xfff0d0,0,34,1.6);l.position.set(12+i*(mobile?20:8),OFFY+3.4,-26);scene.add(l);out.lights.push(l);}
  // ---- figures
  for(const id of ORDER){const p=PERSONAS[id],seat=out.seats[id];const f=makeFigure({id:p.id,shirt:p.color,glow:true,collar:p.color,skin:p.skin,hair:p.hair,hairLong:p.hairLong,label:p.name,labelColor:p.color,sub:'',big:false});
    f.position.set(seat.x,OFFY,seat.z);scene.add(f);out.figs[id]=f;}
  return out;}

// ---- live job board
export function drawBoard(b,jobs){const g=b.ctx,W=b.w,H=b.h;g.fillStyle='#070b12';g.fillRect(0,0,W,H);g.strokeStyle='#d4a017';g.lineWidth=5;g.strokeRect(8,8,W-16,H-16);
  g.fillStyle='#d4a017';g.font='bold 44px system-ui,sans-serif';g.textAlign='left';g.fillText('EMPIRE OS · LIVE JOBS',34,66);g.fillStyle='#7fa0c4';g.font='28px system-ui,sans-serif';g.textAlign='right';g.fillText(`${jobs.length} running`,W-34,62);g.textAlign='left';
  g.strokeStyle='#1d2a3b';g.lineWidth=2;g.beginPath();g.moveTo(30,84);g.lineTo(W-30,84);g.stroke();
  if(!jobs.length){g.fillStyle='#7fa0c4';g.font='36px system-ui,sans-serif';g.fillText('Nothing running right now.',40,200);}
  jobs.slice(0,6).forEach((j,i)=>{const y=108+i*66,p=PERSONAS[j.persona],c=p?p.color:'#8fb4d8';g.fillStyle=c;g.beginPath();g.arc(52,y+14,12,0,7);g.fill();
    g.fillStyle='#e8f4ff';g.font='bold 30px system-ui,sans-serif';g.fillText(`${p?p.name:j.persona}  ·  ${j.title}`.slice(0,46),80,y+8);g.fillStyle='#7fa0c4';g.font='22px system-ui,sans-serif';g.fillText((j.step||'').slice(0,60),80,y+36);
    const bx=640,bw=270;g.fillStyle='#16202e';g.fillRect(bx,y+2,bw,24);g.fillStyle=c;g.fillRect(bx,y+2,bw*Math.max(.02,j.percent/100),24);g.fillStyle='#fff';g.font='bold 26px system-ui,sans-serif';g.textAlign='right';g.fillText(Math.round(j.percent)+'%',W-34,y+24);g.textAlign='left';});
  b.tex.needsUpdate=true;}

// ---- simulated live jobs (same shape the server's GET /jobs would feed: persona, title, percent, current step)
const STEPS=['Reading sources','Working','Checking results','Writing it up','Finishing'];
export class JobSim{
  constructor(){this.r=rng(4);this.jobs=[];for(let i=0;i<5;i++)this.spawn(i);this.url=null;}
  spawn(i){const id=ORDER[Math.floor(this.r()*ORDER.length)],p=PERSONAS[id];const j={id:Math.random(),persona:id,title:p.jobs[Math.floor(this.r()*p.jobs.length)],percent:this.r()*60,step:STEPS[0],v:1.2+this.r()*2.2};if(i!=null&&this.jobs[i])this.jobs[i]=j;else this.jobs.push(j);}
  tick(dt){if(this.ext)return;this.jobs.forEach((j,i)=>{j.percent+=j.v*dt;j.step=STEPS[Math.min(4,Math.floor(j.percent/20))];if(j.percent>=100){j.percent=100;j.hold=(j.hold||0)+dt;if(j.hold>2)this.spawn(i);}});}
  setExternal(arr){this.ext=true;this.jobs=arr;}
  forPersona(id){return this.jobs.filter(j=>j.persona===id);}
}
