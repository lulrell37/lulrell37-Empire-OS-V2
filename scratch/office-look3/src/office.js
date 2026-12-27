import * as THREE from 'three';
import {shareTextures} from './matCache.js';
import {SHADOWS} from './quality.js';
import {gltfLoader} from './gltf.js';
import {OBJLoader} from 'three/addons/loaders/OBJLoader.js';
import {MTLLoader} from 'three/addons/loaders/MTLLoader.js';
import {Nav,col,cv,CT,rng,lerp,clamp} from './util.js';
import {makeFigure} from './people.js';
import {labelSprite} from './textures.js';
import {cutaway} from './textures.js';import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {wallMap} from './wallCut.js';
import {CAT} from './officeCatalog.js';import {surface} from './pbr.js';import {OFFICE_PLAN,OFFICE_TOP} from './officePlan.js';import {track,scope,register} from './stream.js';

// The screens, name plates and door signs, some 55 painted cards each with a picture of its own, on one sheet: one draw a kind, not one a card.
// Same pixels: each picture is copied as it is, with its edge drawn out PAD px so the small versions of the sheet don't mix neighbours.
const PAD=16;
function onePaper(root,live){root.updateMatrixWorld(true);const I=root.matrixWorld.clone().invert(),K=new Map();
  root.traverse(o=>{const m=o.material;if(!o.isMesh||o.children.length||!m||!m.isMeshBasicMaterial||!m.map||m.map===live||!m.map.isCanvasTexture||o.geometry.type!=='PlaneGeometry'||m.side!==THREE.FrontSide||!m.toneMapped||m.color.getHex()!==0xffffff||m.opacity!==1||!o.visible||o.renderOrder)return;
    const k=[m.transparent,m.userData.cutaway||'',m.map.anisotropy].join();if(!K.has(k))K.set(k,[]);K.get(k).push(o);});
  for(const L of K.values()){if(L.length<3)continue;L.sort((a,b)=>b.material.map.image.height-a.material.map.image.height);const W=2048;let x=0,y=0,h=0;const at=[];
    for(const o of L){const c=o.material.map.image,w=c.width+PAD*2,q=c.height+PAD*2;if(x+w>W){x=0;y+=h;h=0;}at.push([x+PAD,y+PAD]);x+=w;h=Math.max(h,q);}
    const H=y+h;if(H>4096)continue;const [c,g]=cv(W,H),G=[];
    L.forEach((o,i)=>{const s=o.material.map.image,[X,Y]=at[i],w=s.width,q=s.height,P=PAD;g.drawImage(s,X,Y);
      g.drawImage(s,0,0,1,q,X-P,Y,P,q);g.drawImage(s,w-1,0,1,q,X+w,Y,P,q);g.drawImage(c,X-P,Y,w+2*P,1,X-P,Y-P,w+2*P,P);g.drawImage(c,X-P,Y+q-1,w+2*P,1,X-P,Y+q,w+2*P,P);
      const e=o.geometry.clone().applyMatrix4(new THREE.Matrix4().multiplyMatrices(I,o.matrixWorld)),u=e.attributes.uv;for(let j=0;j<u.count;j++)u.setXY(j,(X+u.getX(j)*w)/W,1-(Y+(1-u.getY(j))*q)/H);G.push(e);});
    const m=L[0].material;for(const o of L){o.removeFromParent();o.geometry.dispose();o.material.map.dispose();}
    m.map=CT(c,m.map.anisotropy);const M=new THREE.Mesh(mergeGeometries(G),m);M.name='office-cards';root.add(M);}}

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
 selene:{id:'selene',name:'S.E.L.E.N.E.',role:'Marketing',color:'#FF69B4',skin:'#c58c5f',hair:'#2a1030',hairLong:true,work:['Designing an Instagram post','Picking a music track','Sketching a logo','Reviewing the content board'],screens:['hud','timeline','docs'],jobs:['Design render','Instagram watch']}};
// The office people (bodies, seats, the job board). J.A.R.V.I.S. is not one of them since 2026-12-17: he lives on the phone and
// the on-screen button (main.js bJarvis), not as a person in the game; PERSONAS.jarvis stays for his chat and the phone.
// the desk avatars (W.I.R.E., S.C.R.I.B.E., …): main.js gives each a rigged body once the animations are loaded
export const AVATARS=[];
const AV=[['W.I.R.E.',0x7fb8ff,-6,.5,.6],['W.O.K.E.',0xd9a6ff,-3,-1.2,2.5],['S.C.R.I.B.E.',0xffd24a,1.5,0.8,-1.2],['S.C.O.U.T.',0xffb35c,4.5,5.6,3.0],['S.A.G.E.',0x9fe3ff,7.5,0,1.8],['N.O.V.A.',0xff9fd0,-1,1.8,-.4],['H.O.O.K.',0xff6b6b,8,5.2,-2.4],['P.U.L.S.E.',0x7ee0a8,-9.3,5.8,1.2]];
export const ORDER=['atlas','talon','aisha','haven','rogue','ara','stephanie','selene'];
export const OFFY=70.3;
// The office is the one from look test 2 (free CC0 model packs: Kenney, KayKit, Poly Haven), moved onto the tower roof.
// Models and textures come through window.__PACK (stream.js): hashed files in the folder build, data URIs in the one-file build.
// The office stands on the tower at the spawn, so it is all in the start set.
export const OC={x:25,z:-26}; // office centre in the city
const FX=14,FZ=9,WALL=3.2;
export const ROOMMAP={};
import {manager as mgr,disposeTree} from './stream.js';
const mkr=s=>()=>(s=(s*16807)%2147483647)/2147483647; let rnd=mkr(42);

// ---- what there is of the office while nobody is up there (owner, 2026-12-27: "No insides should be loaded at all hile im on the street"): where the team
// sits, stands and walks (officePlan.js: their day goes on, as numbers), the people as names without bodies, the lamps (switched off: a lamp less would make
// every material in the city compile again), and the floor as the street sees it: its glass, walls and lift shaft, with a small picture of the furnished
// floor for whoever looks down on it. show() builds the real one, hide() takes it down again: models, pictures, people and all.
function topPic(){const t=new THREE.TextureLoader().load(OFFICE_TOP);t.colorSpace=THREE.SRGBColorSpace;t.anisotropy=4;return t;}
// the shell's glass, frames and walls: one piece a material
function onePiece(root){root.updateMatrixWorld(true);const I=root.matrixWorld.clone().invert(),K=new Map();root.traverse(o=>{if(!o.isMesh||o.material.map)return;if(!K.has(o.material))K.set(o.material,[]);K.get(o.material).push(o);});
  for(const [m,L] of K){const g=mergeGeometries(L.map(o=>o.geometry.clone().applyMatrix4(new THREE.Matrix4().multiplyMatrices(I,o.matrixWorld))));if(!g)continue;for(const o of L){o.removeFromParent();o.geometry.dispose();}
    const q=new THREE.Mesh(g,m);q.name='office-shell';q.receiveShadow=true;q.castShadow=L.some(o=>o.castShadow);if(m.transparent)q.renderOrder=1;root.add(q);}}
export async function buildOffice(scene,mobile){
  const root=new THREE.Group();root.name='office-floor';scene.add(root);const crew=new THREE.Group();crew.name='office-crew';
  const P=OFFICE_PLAN,nav=new Nav(6,-38,95,60,.4),bits=atob(P.nav);for(let i=0;i<nav.walk.length;i++)nav.walk[i]=bits.charCodeAt(i>>3)>>(i&7)&1;
  const out={root,crew,nav,open:false,figs:{},seats:{},spots:{},lights:[],holoMeshes:[],inst:null,board:null,doors:null,wallMap:null,gen:0};
  for(const k in P.seats){const [x,z,yaw]=P.seats[k];out.seats[k]={x,z,yaw};}for(const k in P.spots)out.spots[k]={...P.spots[k]};
  out.elev=out.elevator={...P.elev};out.boardPos={...P.board};
  const lamp=(x,y,z,c,k,d,e)=>{const l=new THREE.PointLight(c,k,d,e);l.position.set(x,y,z);root.add(l);return l;};
  const n=mobile?2:4;for(let i=0;i<n;i++)out.lights.push(lamp(OC.x-10+i*(mobile?20:6.6),OFFY+3.4,OC.z,0xfff0d0,0,34,1.6));lamp(OC.x+12.2,OFFY+1.6,OC.z+2.5,0x2fe08a,2,6,2);   // T.A.L.O.N.'s screens' glow
  for(const id of ORDER){const p=PERSONAS[id],seat=out.seats[id];const f=makeFigure({shirt:p.color,glow:true,collar:p.color,skin:p.skin,hair:p.hair,hairLong:p.hairLong,label:p.name,labelColor:p.color,sub:'',big:false});
    f.position.set(seat.x,OFFY,seat.z);f.rotation.y=seat.yaw;crew.add(f);out.figs[id]=f;}
  for(const [t,c,x,z,r] of AV){const h='#'+c.toString(16).padStart(6,'0'),f=makeFigure({shirt:h,label:t,labelColor:h,sub:'',big:false});f.position.set(OC.x+x,OFFY,OC.z+z);f.rotation.y=r;f.userData.setPose({moving:false,sit:false,typing:false,look:0},1);crew.add(f);AVATARS.push([t.replace(/\./g,'').toLowerCase(),f]);}
  out.shell=(await buildRooms(root,mobile,true)).root;
  // up=false once somebody has asked for it to go again while it was still coming
  let real=null,coming=null,up=false,photos=null,away=null;   // away: the plan's own squares, back in place while the floor isn't there (up there the true shapes of the furniture count)
  out.show=()=>{up=true;out.gen++;if(coming)return coming;return coming=track(buildRooms(new THREE.Group(),mobile).then(async R=>{if(!up){bin(R.root);coming=null;return;}
    real=R;for(const k of ['inst','board','doors','wallMap','rooms','holoMeshes'])out[k]=R[k];away=nav.walk.slice();nav.walk.set(R.nav.walk);nav.shape=R.nav.shape;root.add(R.root,crew);out.shell.visible=false;out.open=true;photos=scope(()=>register(R.root));if(out.onShow)await out.onShow(R.root);}).catch(e=>{coming=null;console.warn('office failed',e&&e.message);}));};
  out.hide=()=>{up=false;out.gen++;if(!real)return;if(photos){photos();photos=null;}if(out.onHide)out.onHide(real.root);out.open=false;out.shell.visible=true;crew.removeFromParent();bin(real.root);real=coming=null;out.inst=out.board=out.doors=out.wallMap=null;nav.walk.set(away);nav.shape=new Map();out.holoMeshes=[];};
  return out;}
function bin(g){g.removeFromParent();disposeTree(g);}

// ---------- model loading ----------
async function loadRaw(def){
    if(def.type==='gltf') return shareTextures((await gltfLoader(mgr).loadAsync(def.url).catch(e=>{if(!def.orig)throw e;return gltfLoader(mgr).loadAsync(def.orig);})).scene);
    const base=def.url.replace(/[^/]+$/,''), name=decodeURIComponent(def.url.split('/').pop()).replace('.obj','');
    const mats=await new MTLLoader(mgr).setPath(base).loadAsync(name+'.mtl'); mats.preload();
    return new OBJLoader(mgr).setMaterials(mats).loadAsync(def.url); }
async function model(key){
    const def=CAT[key]; const raw=await loadRaw(def); const inner=new THREE.Group(); inner.add(raw); inner.rotation.y=def.rot||0;
    const s0=new THREE.Box3().setFromObject(inner).getSize(new THREE.Vector3()); const f=def.fit;
    if(f.box)inner.scale.set(f.box[0]/s0.x,f.box[1]/s0.y,f.box[2]/s0.z);else inner.scale.setScalar(f.k||(f.h?f.h/s0.y:f.w?f.w/s0.x:f.d/s0.z));
    const b=new THREE.Box3().setFromObject(inner), c=b.getCenter(new THREE.Vector3()); inner.position.set(-c.x,-b.min.y,-c.z);
    const g=new THREE.Group(); g.add(inner);
    g.traverse(o=>{if(o.isMesh){o.castShadow=SHADOWS;o.receiveShadow=true; if(o.material&&o.material.map) o.material.map.colorSpace=THREE.SRGBColorSpace;}});
    if(key==='rug')g.traverse(o=>{if(o.isMesh&&o.material){const ms=(Array.isArray(o.material)?o.material:[o.material]).map(m=>{m=m.clone();m.polygonOffset=true;m.polygonOffsetFactor=-4;m.polygonOffsetUnits=-4;return m;});o.material=Array.isArray(o.material)?ms:ms[0];}});
    g.userData.size=b.getSize(new THREE.Vector3()); return g; }
// some of the catalog's models: inst(key) -> a copy to stand somewhere
export async function officeModels(keys){const M={};await Promise.all(keys.map(async k=>{try{M[k]=await model(k);}catch(e){console.warn('model missing',k,e&&e.message);}}));return k=>{if(!M[k])return null;const c=M[k].clone(true);c.userData.size=M[k].userData.size;c.userData.key=k;return c;};}

async function buildRooms(scene,mobile,shell=false){rnd=mkr(42);
  const texLoader=new THREE.TextureLoader(mgr);
  const solids=[],extras=[],signs=[],plaques=[]; let wbRef=null;
  const root=new THREE.Group(); root.name=shell?'office-shell':'office-rooms'; root.position.set(OC.x,OFFY,OC.z); scene.add(root);
  const missing=[],M={};
  if(!shell)await Promise.all(Object.keys(CAT).map(async k=>{try{M[k]=await model(k);}catch(e){missing.push(k+': '+e.message);}}));
  if(missing.length)console.warn('office models missing',missing);
  // small things made here: a keyboard with its keys and a mouse, a studio speaker, a wire bin
  {const st=(c,rr,m=0)=>new THREE.MeshStandardMaterial({color:c,roughness:rr,metalness:m}),AL=st(0xaeb3b9,.35,.8),BK=st(0x15171b,.55),CONE=st(0x24272c,.75),RIM=st(0x8c939c,.3,.8),WD=st(0x5a3a22,.5);
    const kbG=new THREE.Group(),keys=[];const bx=(w,h,d,x,y,z,m,G)=>{const o=new THREE.Mesh(new THREE.BoxGeometry(w,h,d),m);o.position.set(x,y,z);o.castShadow=SHADOWS;o.receiveShadow=true;G.add(o);return o;};
    bx(.44,.012,.135,0,.008,0,AL,kbG);for(let r=0;r<5;r++){const n=r===4?7:14;for(let i=0;i<n;i++){const w=r===4?(i===3?.168:.034):.0255,x=r===4?(i<3?-.192+i*.039:i===3?.0-.013:.093+(i-4)*.045):-.197+i*.0303,q=new THREE.BoxGeometry(w,.007,.021);q.translate(x,.0175,-.05+r*.025);keys.push(q);}}
    const km=new THREE.Mesh(mergeGeometries(keys),BK);km.receiveShadow=true;kbG.add(km);const ms=new THREE.Mesh(new THREE.SphereGeometry(.05,20,12),BK);ms.scale.set(.62,.42,1.05);ms.position.set(-.31,.008,.01);ms.castShadow=SHADOWS;kbG.add(ms);kbG.userData.size=new THREE.Vector3(.45,.02,.14);M.kb=kbG;
    const sp=new THREE.Group();bx(.4,.66,.36,0,.33,0,WD,sp);bx(.38,.64,.01,0,.33,.182,BK,sp);for(const [y,R] of [[.22,.135],[.5,.062]]){const rim=new THREE.Mesh(new THREE.TorusGeometry(R,.012,10,36),RIM);rim.position.set(0,y,.19);sp.add(rim);const c=new THREE.Mesh(new THREE.SphereGeometry(R*1.15,28,12,0,Math.PI*2,0,.95),CONE);c.rotation.x=-Math.PI/2;c.position.set(0,y,.19+R*.67);c.scale.y=1;sp.add(c);const d=new THREE.Mesh(new THREE.SphereGeometry(R*.34,18,10),BK);d.position.set(0,y,.19);sp.add(d);}
    sp.userData.size=new THREE.Vector3(.4,.66,.38);M.speaker=sp;
    const bn=new THREE.Group();const wall=new THREE.Mesh(new THREE.CylinderGeometry(.15,.12,.34,28,1,true),new THREE.MeshStandardMaterial({color:0x2a2d32,roughness:.4,metalness:.7,side:THREE.DoubleSide}));wall.position.y=.17;wall.castShadow=SHADOWS;bn.add(wall);const lip=new THREE.Mesh(new THREE.TorusGeometry(.15,.006,8,32),AL);lip.rotation.x=Math.PI/2;lip.position.y=.34;bn.add(lip);const bt=new THREE.Mesh(new THREE.CircleGeometry(.12,24),BK);bt.rotation.x=-Math.PI/2;bt.position.y=.01;bn.add(bt);bn.userData.size=new THREE.Vector3(.31,.35,.31);M.trash=bn;}
  function inst(k){ if(!M[k]) return null; const c=M[k].clone(true); c.userData.size=M[k].userData.size; c.userData.key=k; return c; }
  const NIGHT=false;
  const boardCanvas=cv(1024,512), boardTexLive=CT(boardCanvas[0],8);
  function screenTex(kind,seed=1,label=''){
  const [c,g]=cv(512,320); const r=mkr(seed*977+13);
  const bg={code:'#0d1117',chart:'#07101c',calendar:'#f4f6fa',portfolio:'#0b1520',timeline:'#15161c',vitals:'#02100a',docs:'#eef0f4',hud:'#08121e',ticker:'#050a10'}[kind]||'#0b1520';
  g.fillStyle=bg; g.fillRect(0,0,512,320);
  if(kind==='chart'){ g.strokeStyle='#14283f'; for(let i=0;i<10;i++){g.beginPath();g.moveTo(0,i*32);g.lineTo(512,i*32);g.stroke();g.beginPath();g.moveTo(i*52,0);g.lineTo(i*52,320);g.stroke();}
    let y=170; for(let i=0;i<34;i++){const o=y,cl=y+(r()-0.5)*34; y=cl+(r()-0.55)*6; const up=cl<o; g.strokeStyle=g.fillStyle=up?'#21d07a':'#ff4d5e'; g.beginPath();g.moveTo(20+i*14,Math.min(o,cl)-10-r()*8);g.lineTo(20+i*14,Math.max(o,cl)+10+r()*8);g.stroke(); g.fillRect(16+i*14,Math.min(o,cl),8,Math.max(3,Math.abs(cl-o)));}
    g.fillStyle='#ffd24a'; g.font='bold 26px sans-serif'; g.fillText(label,16,32); g.fillStyle='#8fb4d8'; g.font='16px sans-serif'; g.fillText('15m  •  EMA20  •  BOS',16,56); }
  else if(kind==='code'){ const cols=['#7ee0a8','#7fb8ff','#ffd24a','#ff9db0','#c9d1d9','#d9a6ff']; for(let i=0;i<22;i++){let x=20+Math.floor(r()*4)*24; g.fillStyle='#4a5260'; g.font='13px monospace'; g.fillText(String(i+1).padStart(2),2,26+i*13); for(let k=0;k<1+Math.floor(r()*4);k++){const w=20+r()*90; g.fillStyle=cols[Math.floor(r()*6)]; g.fillRect(x,18+i*13,w,7); x+=w+8;}}
    g.fillStyle='#ffd24a'; g.font='bold 20px monospace'; g.fillText(label,300,300); }
  else if(kind==='calendar'){ g.fillStyle='#d33'; g.fillRect(0,0,512,44); g.fillStyle='#fff'; g.font='bold 28px sans-serif'; g.fillText(label||'DECEMBER',16,32); g.strokeStyle='#cdd3dc'; g.fillStyle='#223';
    for(let i=0;i<7;i++){g.font='13px sans-serif'; g.fillText('SMTWTFS'[i],30+i*70,62);} for(let i=0;i<35;i++){const x=10+(i%7)*70,y=70+Math.floor(i/7)*48; g.strokeRect(x,y,66,44); g.font='13px sans-serif'; g.fillText(String(i%31+1),x+4,y+14); if(r()>.6){g.fillStyle=['#ffd24a','#7ee0a8','#7fb8ff','#ff9db0'][Math.floor(r()*4)]; g.fillRect(x+3,y+20,60,10); g.fillStyle='#223';}} }
  else if(kind==='portfolio'){ g.fillStyle='#ffd24a'; g.font='bold 24px sans-serif'; g.fillText('PORTFOLIO  $—',16,32); const cols=['#ffb35c','#7ee0a8','#7fb8ff','#d9a6ff'];
    let a0=0; [.38,.27,.22,.13].forEach((p,i)=>{g.fillStyle=cols[i]; g.beginPath(); g.moveTo(110,150); g.arc(110,150,70,a0,a0+p*Math.PI*2); g.fill(); a0+=p*Math.PI*2;});
    for(let i=0;i<12;i++){const h=20+r()*110; g.fillStyle=i%3?'#21d07a':'#2fa8ff'; g.fillRect(220+i*24,260-h,16,h);} g.fillStyle='#8fb4d8'; g.font='15px monospace'; ['AAPL  +1.2%','NVDA  +0.8%','MSFT  -0.3%','SPY   +0.4%'].forEach((t,i)=>g.fillText(t,20,250+i*18)); }
  else if(kind==='timeline'){ g.fillStyle='#000'; g.fillRect(14,12,300,170); const gr=g.createLinearGradient(14,12,314,182); gr.addColorStop(0,'#ff8a5c'); gr.addColorStop(1,'#3a4a8a'); g.fillStyle=gr; g.fillRect(18,16,292,162);
    g.fillStyle='#fff'; g.font='bold 22px sans-serif'; g.fillText(label||'REEL 04',330,40); const cols=['#4a8fff','#ff6b6b','#7ee0a8','#ffd24a'];
    for(let t=0;t<4;t++){let x=10; while(x<490){const w=30+r()*80; g.fillStyle=cols[(t+Math.floor(r()*2))%4]; g.fillRect(x,200+t*26,Math.min(w,500-x),20); x+=w+4;}} g.fillStyle='#fff'; g.fillRect(250,192,3,120); }
  else if(kind==='vitals'){ g.strokeStyle='#21d07a'; g.lineWidth=3; g.beginPath(); for(let x=0;x<512;x++){const p=x%128; let y=110; if(p>50&&p<56)y=110-8; if(p>=56&&p<62)y=110+55-((p-56)*20); if(p>=62&&p<66)y=40; if(p>=66&&p<70)y=150; y+=Math.sin(x*.2)*1.5; x?g.lineTo(x,y):g.moveTo(x,y);} g.stroke();
    g.fillStyle='#21d07a'; g.font='bold 56px sans-serif'; g.fillText('72',20,230); g.font='16px sans-serif'; g.fillText('HR bpm',20,252); g.fillStyle='#7fd8ff'; g.font='bold 56px sans-serif'; g.fillText('98',250,230); g.font='16px sans-serif'; g.fillText('SpO2 %',250,252); g.fillStyle='#ffd24a'; g.font='bold 40px sans-serif'; g.fillText('118/76',380,300); }
  else if(kind==='docs'){ g.fillStyle='#223'; g.font='bold 24px serif'; g.fillText(label||'AGREEMENT',20,38); for(let i=0;i<18;i++){g.fillStyle='#aab'; g.fillRect(20,60+i*14,r()>.2?470:300,5);} }
  else if(kind==='hud'){ g.fillStyle='#7fd8ff'; g.font='bold 24px sans-serif'; g.fillText(label||'EMPIRE OS',16,32); const cols=['#ffd24a','#7ee0a8','#7fb8ff','#ff9db0'];
    for(let i=0;i<6;i++){g.strokeStyle=cols[i%4]; g.lineWidth=2; g.strokeRect(16+(i%3)*160,60+Math.floor(i/3)*120,148,108); g.fillStyle=cols[i%4]; g.fillRect(24+(i%3)*160,100+Math.floor(i/3)*120,40+r()*90,8);} }
  return CT(c); }
const lum=h=>{const c=new THREE.Color(h);return .2126*c.r+.7152*c.g+.0722*c.b;};
function labelTex(txt,sub,col){ const dk=lum(col)>.18; const ink=dk?'#0b1018':'#ffffff';
  const [c,g]=cv(512,128); g.fillStyle=col; g.fillRect(0,0,512,128); g.strokeStyle=ink; g.globalAlpha=.55; g.lineWidth=4; g.strokeRect(6,6,500,116); g.globalAlpha=1;
  g.fillStyle=ink; g.textAlign='center'; let fs=52; g.font='bold '+fs+'px sans-serif'; while(g.measureText(txt).width>480&&fs>20){fs-=2; g.font='bold '+fs+'px sans-serif';} g.fillText(txt,256,66); g.font='24px sans-serif'; g.fillText(sub,256,102); return CT(c,2); }
function plaqueTex(txt,sub,col){ const dk=lum(col)>.18; const ink=dk?'#0b1018':'#ffffff'; const [c,g]=cv(256,128); g.fillStyle=col; g.fillRect(0,0,256,128); g.strokeStyle=ink; g.globalAlpha=.55; g.lineWidth=4; g.strokeRect(5,5,246,118); g.globalAlpha=1;
  g.fillStyle=ink; g.textAlign='center'; let fs=34; g.font='bold '+fs+'px serif'; while(g.measureText(txt).width>226&&fs>12){fs-=1; g.font='bold '+fs+'px serif';} g.fillText(txt,128,62); g.font='20px serif'; g.fillText(sub.toUpperCase(),128,96); return CT(c,2); }
function boardTex(){ const [c,g]=cv(768,480); g.fillStyle='#f4f6f4'; g.fillRect(0,0,768,480); g.fillStyle='#223'; g.font='bold 40px sans-serif'; g.fillText('EMPIRE OS — THIS WEEK',30,60);
  const cols=['#ffd24a','#7ee0a8','#7fb8ff','#ff9db0']; for(let i=0;i<8;i++){g.fillStyle=cols[i%4]; g.fillRect(30+(i%4)*180,100+Math.floor(i/4)*130,160,110); g.fillStyle='#223'; g.font='20px sans-serif'; g.fillText(['Ship APK','Scout leads','Reels x7','Brief 7am','Etsy drafts','Talon recap','Drill','Review'][i],42+(i%4)*180,150+Math.floor(i/4)*130);}
  g.strokeStyle='#d33'; g.lineWidth=5; g.beginPath(); g.moveTo(40,400); g.bezierCurveTo(200,300,300,450,520,330); g.lineTo(700,300); g.stroke(); return CT(c); }
function moodTex(seed){ const [c,g]=cv(512,512); const r=mkr(seed); g.fillStyle='#f1ece4'; g.fillRect(0,0,512,512);
  const pal=['#e85d75','#f4a259','#5b8e7d','#bc4b51','#8cb369','#2d4059','#f2d0a9','#7b6d8d','#ffd166','#06d6a0'];
  for(let i=0;i<9;i++){const x=20+(i%3)*165,y=20+Math.floor(i/3)*165,w=140+r()*10,h=140; const gr=g.createLinearGradient(x,y,x+w,y+h); gr.addColorStop(0,pal[Math.floor(r()*10)]); gr.addColorStop(1,pal[Math.floor(r()*10)]); g.fillStyle=gr; g.save(); g.translate(x+w/2,y+h/2); g.rotate((r()-.5)*.1); g.fillRect(-w/2,-h/2,w,h); g.restore();
    g.fillStyle='rgba(255,255,255,.55)'; g.beginPath(); g.arc(x+30+r()*80,y+30+r()*80,10+r()*30,0,7); g.fill();} return CT(c); }
function chalkTex(){ const [c,g]=cv(768,384); g.fillStyle='#1f2a24'; g.fillRect(0,0,768,384); g.strokeStyle='#e8efe8'; g.fillStyle='#e8efe8'; g.lineWidth=3; g.font='italic 46px "Comic Sans MS",cursive'; g.fillText('Lesson 4: Compound Interest',30,64);
  g.font='40px cursive'; g.fillText('A = P (1 + r/n)^nt',50,140); g.font='34px cursive'; g.fillText('x² + y² = z²',50,210); g.fillText('7 × 8 = 56',420,210); g.beginPath(); g.moveTo(40,260); g.lineTo(360,260); g.moveTo(40,260); g.lineTo(40,350); g.stroke(); g.beginPath(); g.moveTo(40,340); g.bezierCurveTo(120,330,200,280,350,270); g.stroke(); g.fillText('Homework: p. 42',420,330); return CT(c); }
function tickerTex(){ const [c,g]=cv(1024,64); g.fillStyle='#04070c'; g.fillRect(0,0,1024,64); g.font='bold 30px monospace'; let x=10; [['AAPL 232.1','#21d07a'],['NVDA 141.8','#21d07a'],['MSFT 428.0','#ff4d5e'],['SPY 603.2','#21d07a'],['TSLA 351.6','#ff4d5e'],['AMZN 220.4','#21d07a'],['META 612.7','#21d07a'],['BRK.B 456.9','#ff4d5e']].forEach(([t,col])=>{g.fillStyle=col; g.fillText((col==='#21d07a'?'▲ ':'▼ ')+t,x,42); x+=250;}); const t=CT(c,2); return t; }
function calWallTex(){ return screenTex('calendar',3,'DECEMBER 2026'); }
function globeTex(){ const [c,g]=cv(512,256); g.fillStyle='#2a6fb0'; g.fillRect(0,0,512,256); g.fillStyle='#4a9a52'; const r=mkr(7);
  [[110,80,60,40],[130,160,26,44],[250,70,40,26],[270,150,34,48],[360,70,70,32],[400,170,24,16]].forEach(([x,y,w,h])=>{g.beginPath(); for(let a=0;a<6.3;a+=.5){const rr=.7+r()*.5; g.lineTo(x+Math.cos(a)*w*rr,y+Math.sin(a)*h*rr);} g.fill();}); g.fillStyle='#f4f8ff'; g.fillRect(0,0,512,14); g.fillRect(0,242,512,14); return CT(c,2); }

  // ---------- materials ----------
  const pbrTex=(n,rep)=>{const f=(k,srgb)=>{const t=texLoader.load(`assets/ph/tex/${n}_${k}.jpg`);t.wrapS=t.wrapT=THREE.RepeatWrapping;t.repeat.set(...rep);if(srgb)t.colorSpace=THREE.SRGBColorSpace;t.anisotropy=THREE.Texture.DEFAULT_ANISOTROPY;return t;}; return {map:f('Diffuse',1),normalMap:f('nor_gl'),roughnessMap:f('Rough')};};
  const floorMat=shell?new THREE.MeshStandardMaterial({roughness:.7,map:topPic()}):surface('herring',{roughness:.5,vertexColors:false});
  const wallMat=new THREE.MeshStandardMaterial(shell?{color:0x9c9a96,roughness:1}:{...pbrTex('plaster_grey_04',[3,1]),roughness:1});
  const carpetMat=shell?null:surface('carpet',{roughness:1,vertexColors:false,color:0x6f7b92});
  // one photo repeat is so many metres, whatever the size of the piece
  const tiled=(w,h,t)=>{const g=new THREE.PlaneGeometry(w,h),u=g.attributes.uv;for(let i=0;i<u.count;i++)u.setXY(i,u.getX(i)*w/t,u.getY(i)*h/t);return g;};
  const glassMat=new THREE.MeshStandardMaterial({color:0xa8d4e8,transparent:true,opacity:.12,roughness:.05,metalness:.2,depthWrite:false});
  const frameMat=new THREE.MeshStandardMaterial({color:0x14181f,roughness:.4,metalness:.8});
  const glowMat=new THREE.MeshBasicMaterial({color:0xfff6e0});
  // the office's own walls, glass partitions, their frames and what hangs on them drop with the walls button (textures.js)
  const WL=m=>cutaway(m,{wall:true});const wallFrame=WL(frameMat.clone()),wallGlass=WL(glassMat.clone());WL(wallMat);
  const S=(c,r=.6,m=0)=>new THREE.MeshStandardMaterial({color:c,roughness:r,metalness:m});
  const GOLD=S(0xd9ad3c,.3,.9), WOOD=S(0x8a5a32,.7), DARK=S(0x1a1d24,.5,.4), WHITE=S(0xeeeeee,.5), STEEL=S(0x8c939c,.35,.8);
  const box=(w,h,d,mat,x=0,y=0,z=0)=>{const m=new THREE.Mesh(new THREE.BoxGeometry(w,h,d),mat); m.position.set(x,y,z); m.receiveShadow=true; return m;};
  const cyl=(rt,rb,h,mat,seg=16,x=0,y=0,z=0)=>{const m=new THREE.Mesh(new THREE.CylinderGeometry(rt,rb,h,seg),mat); m.position.set(x,y,z); m.castShadow=!mobile; return m;};
  floorMat.polygonOffset=true; floorMat.polygonOffsetFactor=-2; floorMat.polygonOffsetUnits=-2; /* the tower's roof top is at the same height: win the depth tie */ if(carpetMat){carpetMat.polygonOffset=true; carpetMat.polygonOffsetFactor=-2; carpetMat.polygonOffsetUnits=-2;}
  const floor=new THREE.Mesh(shell?new THREE.PlaneGeometry(FX*2,FZ*2):tiled(FX*2,FZ*2,1.1),floorMat); floor.rotation.x=-Math.PI/2; floor.receiveShadow=true; root.add(floor);
  const walls=[];
  function curtain(x0,z0,x1,z1){ const len=Math.hypot(x1-x0,z1-z0), ang=Math.atan2(z1-z0,x1-x0); const g=new THREE.Group(); g.position.set((x0+x1)/2,0,(z0+z1)/2); g.rotation.y=-ang;
    const gl=box(len,WALL+.6,.04,wallGlass); gl.position.y=(WALL+.6)/2; g.add(gl); const n=Math.round(len/3.5);
    for(let i=0;i<=n;i++) g.add(box(.12,WALL+.6,.14,wallFrame,-len/2+i*len/n,(WALL+.6)/2,0));
    g.add(box(len,.18,.3,wallFrame,0,.09,0)); g.add(box(len,.18,.3,wallFrame,0,WALL+.55,0)); root.add(g); }
  curtain(-FX,-FZ,FX,-FZ); curtain(-FX,-FZ,-FX,FZ); curtain(FX,-FZ,FX,FZ); curtain(-FX,FZ,FX,FZ);
  // ---------- helpers ----------
function put(o,x,y,z,ry=0){ if(!o) return null; o.position.set(x,y,z); o.rotation.y=ry; root.add(o); if(y<.3) solids.push(o); return o; }
function put2(g,o,x,y,z,ry=0){ if(!o) return null; o.position.set(x,y,z); o.rotation.y=o.userData.key==='relax'?Math.atan2(x,z):ry; /* lounge chairs face the middle of their room (their front is -z) */ g.add(o); if(y<.3) solids.push(o); return o; }
const lights=[];
function glowLight(x,y,z,color,intensity,dist){ if(!NIGHT) return; const l=new THREE.PointLight(color,intensity,dist,2); l.position.set(x,y,z); root.add(l); lights.push(l); }
const BLK=S(0x101216,.35,.3),ALU=S(0xb4b9bf,.32,.85);const put0=(m,x,y,z)=>{m.position.set(x,y,z);return m;};
const slabGeo=(w,h,d,r)=>{const a=w/2,b=h/2,p=new THREE.Shape();p.moveTo(-a+r,-b);p.lineTo(a-r,-b);p.quadraticCurveTo(a,-b,a,-b+r);p.lineTo(a,b-r);p.quadraticCurveTo(a,b,a-r,b);p.lineTo(-a+r,b);p.quadraticCurveTo(-a,b,-a,b-r);p.lineTo(-a,-b+r);p.quadraticCurveTo(-a,-b,-a+r,-b);
  const g=new THREE.ExtrudeGeometry(p,{depth:d,bevelEnabled:true,bevelSize:.002,bevelThickness:.002,bevelSegments:2,curveSegments:5});g.translate(0,0,-d/2);return g;};
function monitor(parent,x,y,z,tex,w=.62,ry=0){ const g=new THREE.Group(),h=w*.58,cy=h/2+.12;const add=(geo,m,a,b,c)=>{const o=put0(new THREE.Mesh(geo,m),a,b,c);o.castShadow=o.receiveShadow=true;g.add(o);return o;};
  add(slabGeo(w,h,.014,.008),BLK,0,cy,0);add(slabGeo(w*.42,h*.5,.022,.02),BLK,0,cy-.01,-.018);
  const sc=new THREE.Mesh(new THREE.PlaneGeometry(w-.018,h-.026),new THREE.MeshBasicMaterial({map:tex})); sc.position.set(0,cy+.004,.0105); g.add(sc);
  add(slabGeo(.052,cy,.012,.01),ALU,0,cy/2,-.05).rotation.x=.06;const ft=add(slabGeo(.24,.17,.007,.03),ALU,0,.006,-.02);ft.rotation.x=-Math.PI/2;
  g.position.set(x,y,z); g.rotation.y=ry; parent.add(g); return g; }
function wallScreen(parent,x,y,z,tex,w,h,ry=0){ const m=new THREE.Mesh(new THREE.PlaneGeometry(w,h),WL(new THREE.MeshBasicMaterial({map:tex}))); m.position.set(x,y,z); m.rotation.y=ry; parent.add(m); const f=box(w+.08,h+.08,.04,wallFrame,x,y,z-.025*Math.cos(ry)); f.rotation.y=ry; parent.add(f); return m; }
function deskSet(g,o){ const d=inst('desk'), ds=d.userData.size, dz=o.dz, dx=o.dx||0; put2(g,d,dx,0,dz,0); const top=ds.y;
  const ch=inst('chair'); put2(g,ch,dx,0,dz+ds.z/2+.55,(o.chairRot||0)); g.userData.seat=[dx,dz+ds.z/2+.55]; g.userData.desk=[dx,dz]; g.userData.chair=ch;
  const n=o.screens||1; for(let i=0;i<n;i++){ const sx=dx+(n===1?0:(i-(n-1)/2)*.64); monitor(g,sx,top,dz-.12,screenTex(o.kind||'hud',(o.seed||1)+i,o.label),o.w||.62); }
  if(o.kb!==false) put2(g,inst('kb'),dx,top,dz+.3,Math.PI); return {top,ds}; }
function featureWall(rg,Wd,Dp,side,frac,col=0xd9d4cc){ const w=Wd*frac; const m=box(w,WALL,.1,WL(new THREE.MeshStandardMaterial({color:col,roughness:.9})),side*(Wd/2-w/2-.05),WALL/2,-Dp/2+.08); m.castShadow=false; rg.add(m); return {cx:side*(Wd/2-w/2-.05),w,z:-Dp/2+.14}; }
function pot(g,x,z,s=1){ put2(g,inst(rnd()>.5?'plant':'plant2'),x,0,z); }

// ---------- custom props ----------
function rackUnit(h=1.9){ const g=new THREE.Group(); g.add(box(.6,h,.8,DARK,0,h/2,0)); const [c,cx]=cv(64,256); cx.fillStyle='#0a0d12'; cx.fillRect(0,0,64,256); const r=mkr(5);
  for(let i=0;i<22;i++){cx.fillStyle='#1b2230'; cx.fillRect(4,4+i*11,56,9); for(let k=0;k<4;k++){cx.fillStyle=r()>.3?(r()>.5?'#2cff9a':'#38a8ff'):'#ff9a2c'; cx.fillRect(8+k*7,7+i*11,3,3);}}
  const f=new THREE.Mesh(new THREE.PlaneGeometry(.56,h-.1),new THREE.MeshBasicMaterial({map:CT(c,2)})); f.position.set(0,h/2,.405); g.add(f); g.traverse(o=>{if(o.isMesh)o.castShadow=true;}); return g; }
function scales(){ const g=new THREE.Group(); g.add(cyl(.14,.18,.04,GOLD,20,0,.02,0)); g.add(cyl(.02,.02,.5,GOLD,10,0,.27,0)); g.add(box(.56,.02,.03,GOLD,0,.53,0));
  [-.26,.26].forEach(x=>{ g.add(cyl(.001,.001,.2,GOLD,3,x,.43,0)); const pan=cyl(.09,.06,.015,GOLD,16,x,.33,0); g.add(pan); [[-.07,0],[.07,0],[0,.07],[0,-.07]].forEach(([a,b])=>{const l=cyl(.002,.002,.22,GOLD,3,x+a*.8,.44,b*.8); l.rotation.z=a*2.2; l.rotation.x=-b*2.2; g.add(l);}); }); return g; }
function globe(){ {const o=inst('globe');if(o)return o;} const g=new THREE.Group(); const tex=globeTex(); const s=new THREE.Mesh(new THREE.SphereGeometry(.22,24,16),new THREE.MeshStandardMaterial({map:tex,roughness:.5})); s.position.y=.55; s.rotation.z=.4; s.castShadow=true; g.add(s);
  g.add(cyl(.02,.03,.35,GOLD,8,0,.17,0)); g.add(cyl(.12,.14,.03,WOOD,16,0,.015,0)); const ring=new THREE.Mesh(new THREE.TorusGeometry(.25,.008,6,32),GOLD); ring.position.y=.55; ring.rotation.y=Math.PI/2; g.add(ring); return g; }
function safe(){ {const o=inst('safe');if(o)return o;} const g=new THREE.Group(); g.add(box(.7,.8,.65,S(0x2c3138,.45,.7),0,.4,0)); g.add(box(.56,.66,.04,S(0x1c2025,.4,.8),0,.42,.33)); g.add(cyl(.09,.09,.03,STEEL,20,0,.46,.355)).rotation.x=Math.PI/2; const h=cyl(.012,.012,.2,GOLD,8,.17,.4,.36); h.rotation.z=Math.PI/2; g.add(h); g.add(box(.08,.04,.01,S(0xffd24a,.4),-.18,.62,.35)); g.traverse(o=>{if(o.isMesh)o.castShadow=true;}); return g; }
function mannequin(){ const g=new THREE.Group(); const sk=S(0xd8d2c8,.6); g.add(cyl(.02,.02,1.0,STEEL,8,0,.5,0)); g.add(cyl(.16,.2,.03,STEEL,16,0,.015,0));
  const torso=new THREE.Mesh(new THREE.CapsuleGeometry(.15,.5,6,14),sk); torso.position.y=1.15; torso.scale.set(1,1,.7); g.add(torso); const hd=new THREE.Mesh(new THREE.SphereGeometry(.085,16,12),sk); hd.position.y=1.62; hd.scale.y=1.2; g.add(hd);
  const dress=new THREE.Mesh(new THREE.CylinderGeometry(.16,.3,.5,18,1,true),new THREE.MeshStandardMaterial({color:0xc03a68,roughness:.7,side:THREE.DoubleSide})); dress.position.y=.85; g.add(dress);
  const top=new THREE.Mesh(new THREE.CylinderGeometry(.15,.17,.3,18,1,true),new THREE.MeshStandardMaterial({color:0xc03a68,roughness:.7,side:THREE.DoubleSide})); top.position.y=1.2; g.add(top); g.traverse(o=>{if(o.isMesh)o.castShadow=true;}); return g; }
function easel(){ const g=new THREE.Group(); [[-.35,.2],[.35,.2],[0,-.35]].forEach(([x,z],i)=>{const l=box(.04,1.9,.04,WOOD,x*.5,.95,z*.5); l.rotation.z=-x*.35; l.rotation.x=z*.2; g.add(l);});
  g.add(box(.72,.04,.05,WOOD,0,.55,.18)); const cv0=box(.7,.92,.025,WHITE,0,1.2,.2); g.add(cv0); const [c,x]=cv(256,340); const gr=x.createLinearGradient(0,0,256,340); gr.addColorStop(0,'#ff8a5c'); gr.addColorStop(.5,'#c04a8a'); gr.addColorStop(1,'#2d3a8c'); x.fillStyle=gr; x.fillRect(0,0,256,340); x.fillStyle='rgba(255,255,255,.7)'; x.beginPath(); x.arc(170,110,48,0,7); x.fill();
  const p=new THREE.Mesh(new THREE.PlaneGeometry(.66,.88),new THREE.MeshBasicMaterial({map:CT(c,2)})); p.position.set(0,1.2,.215); g.add(p); g.traverse(o=>{if(o.isMesh)o.castShadow=true;}); return g; }
function tablet(){ const g=new THREE.Group(); g.add(box(.46,.015,.3,DARK,0,.008,0)); const [c,x]=cv(256,160); x.fillStyle='#10151c'; x.fillRect(0,0,256,160); x.strokeStyle='#7fd8ff'; x.lineWidth=4; x.beginPath(); x.moveTo(30,110); x.bezierCurveTo(80,20,140,150,220,50); x.stroke();
  const s=new THREE.Mesh(new THREE.PlaneGeometry(.4,.25),new THREE.MeshBasicMaterial({map:CT(c,2)})); s.rotation.x=-Math.PI/2; s.position.y=.018; g.add(s); const pen=cyl(.006,.006,.18,WHITE,8,.2,.02,.1); pen.rotation.z=Math.PI/2; pen.rotation.y=.5; g.add(pen); return g; }
function swatches(n=10){ const g=new THREE.Group(); const pal=[0xe85d75,0xf4a259,0x5b8e7d,0xbc4b51,0x8cb369,0x2d4059,0xf2d0a9,0x7b6d8d,0xffd166,0x06d6a0];
  for(let i=0;i<n;i++){ const b=box(.12,.5,.02,S(pal[i%10],.6),(i-(n-1)/2)*.14,0,0); g.add(b);} g.add(box(n*.14+.06,.62,.015,WHITE,0,0,-.012)); return g; }
function tripod(){ {const o=inst('camrig');if(o)return o;} const g=new THREE.Group(); [0,2.1,4.2].forEach(a=>{const l=cyl(.012,.018,1.25,DARK,6,Math.cos(a)*.22,.58,Math.sin(a)*.22); l.rotation.z=Math.cos(a)*.3; l.rotation.x=-Math.sin(a)*.3; g.add(l);}); g.add(cyl(.05,.05,.06,STEEL,12,0,1.2,0)); const cam=inst('camera'); if(cam){cam.position.set(0,1.23,0); cam.scale.multiplyScalar(1.2); g.add(cam);} else g.add(box(.2,.14,.1,DARK,0,1.3,0)); return g; }
function ringLight(){ const g=new THREE.Group(); g.add(cyl(.015,.03,1.7,DARK,8,0,.85,0)); [0,2.1,4.2].forEach(a=>{const l=cyl(.01,.012,.5,DARK,6,Math.cos(a)*.15,.12,Math.sin(a)*.15); l.rotation.z=Math.cos(a)*.7; l.rotation.x=-Math.sin(a)*.7; g.add(l);});
  const ring=new THREE.Mesh(new THREE.TorusGeometry(.26,.035,10,40),new THREE.MeshBasicMaterial({color:0xfff6e8})); ring.position.y=1.7; g.add(ring); const rim=new THREE.Mesh(new THREE.TorusGeometry(.26,.045,6,40),DARK); rim.position.set(0,1.7,-.02); g.add(rim); return g; }
function yogaMat(c=0x2fa38c){ const g=new THREE.Group(); g.add(box(.62,.02,1.7,S(c,.9),0,.011,0)); const roll=cyl(.06,.06,.62,S(0x7a5fd6,.9),16,0,.06,0); roll.rotation.z=Math.PI/2; roll.position.set(0,.06,1.25); g.add(roll); return g; }
function waterStation(){ {const o=inst('cooler');if(o)return o;} const g=new THREE.Group(); g.add(box(.42,.95,.42,S(0xdfe5ea,.4,.2),0,.475,0)); const bot=cyl(.14,.14,.4,new THREE.MeshStandardMaterial({color:0x78c8ff,transparent:true,opacity:.55,roughness:.1}),20,0,1.15,0); g.add(bot); g.add(cyl(.05,.12,.08,WHITE,12,0,.92+.0,0)).position.y=.97;
  g.add(box(.1,.04,.06,S(0x3a8ad8),-.07,.62,.22)); g.add(box(.1,.04,.06,S(0xd8453a),.07,.62,.22)); g.add(box(.24,.015,.14,STEEL,0,.4,.25)); for(let i=0;i<3;i++) g.add(cyl(.032,.026,.08,WHITE,10,-.08+i*.08,.82,.26)); g.traverse(o=>{if(o.isMesh)o.castShadow=true;}); return g; }
function phoneHeadset(){ const g=new THREE.Group(); g.add(box(.2,.05,.24,DARK,0,.025,0)); const hs=box(.14,.025,.06,S(0x20252d,.4),0,.07,-.02); g.add(hs); g.add(box(.18,.02,.1,S(0x20252d,.4),0,.055,.1));
  const band=new THREE.Mesh(new THREE.TorusGeometry(.1,.012,8,24,Math.PI),DARK); band.position.set(.36,.1,0); band.rotation.set(0,0,0); g.add(band); [-.1,.1].forEach(x=>g.add(cyl(.035,.035,.03,DARK,12,.36+x,.1,0)).rotation.z=Math.PI/2); const mic=cyl(.004,.004,.1,DARK,6,.46,.07,.05); mic.rotation.x=Math.PI/2; g.add(mic); return g; }
function diploma(){ const g=new THREE.Group(); g.add(box(.62,.46,.03,GOLD,0,0,0)); const [c,x]=cv(310,230); x.fillStyle='#f4eed8'; x.fillRect(0,0,310,230); x.strokeStyle='#8a6a1a'; x.lineWidth=4; x.strokeRect(10,10,290,210); x.fillStyle='#2a1c04'; x.textAlign='center'; x.font='bold 22px serif'; x.fillText('JURIS DOCTOR',155,60); x.font='15px serif'; x.fillText('A.I.S.H.A. — Counsel to the Empire',155,100); x.fillRect(60,170,80,2); x.fillStyle='#b8860b'; x.beginPath(); x.arc(230,165,22,0,7); x.fill();
  const p=new THREE.Mesh(new THREE.PlaneGeometry(.56,.4),new THREE.MeshBasicMaterial({map:CT(c,2)})); p.position.z=.02; g.add(p); return g; }
function printer(){ {const o=inst('print');if(o)return o;} const g=new THREE.Group(); g.add(box(.5,.25,.4,S(0xd9dde2,.5),0,.125,0)); g.add(box(.36,.01,.2,WHITE,0,.26,-.02)); return g; }
function ledStrip(w,tex){ const m=new THREE.Mesh(new THREE.PlaneGeometry(w,w/16),new THREE.MeshBasicMaterial({map:tex})); return m; }

  // ---------- offices ----------
const ROOMS=[
 {id:'haven',pid:'haven',n:'H.A.V.E.N.',s:'wellness',x0:-14,x1:-10,z0:-9,z1:-4.5,face:'z'},
 {id:'jarvis',pid:'jarvis',n:'J.A.R.V.I.S.',s:'engineering · COO',x0:-10,x1:-6,z0:-9,z1:-4.5,face:'z'},
 {id:'ara',pid:'ara',n:'A.R.A.',s:'executive assistant',x0:-6,x1:3.5,z0:-9,z1:-3.5,face:'z',big:true},
 {id:'selene',pid:'selene',n:'S.E.L.E.N.E.',s:'Marketing',x0:3.5,x1:8.5,z0:-9,z1:-4.5,face:'z'},
 {id:'steph',pid:'stephanie',n:'S.T.E.P.H.A.N.I.E.',s:'teacher',x0:8.5,x1:14,z0:-9,z1:-4.5,face:'z'},
 {id:'atlas',pid:'atlas',n:'A.T.L.A.S.',s:'wealth strategy',x0:-14,x1:-10,z0:-4.5,z1:-0.5,face:'x'},
 {id:'rogue',pid:'rogue',n:'R.O.G.U.E.',s:'video editing',x0:-14,x1:-10,z0:-0.5,z1:3.5,face:'x'},
 {id:'aisha',pid:'aisha',n:'A.I.S.H.A.',s:'legal counsel',x0:10,x1:14,z0:-4.5,z1:-0.5,face:'-x'},
 {id:'talon',pid:'talon',n:'T.A.L.O.N.',s:'trading desk',x0:10,x1:14,z0:-0.5,z1:5.5,face:'-x',talon:true}];
// the coloured wall behind each desk, as the rooms below ask for it (side, share of the width, colour): the street sees these through the glass
const BACK={ara:[[-1,.42,0xe6dfd6],[1,.3,0xd9d4cc]],selene:[[-1,.62,0xe9e2ee]],steph:[[-1,.5,0xdcd4c4]],atlas:[[1,.7,0xd6d0c6]],haven:[[1,.4,0xdfe9e0]],rogue:[[-1,.5,0x2b2d36]],aisha:[[1,.65,0xd8d0c0]]};
const roomGroups={};
function wallSeg(g,len,x,solid){ const m=solid?box(len,WALL,.1,wallMat):box(len,WALL,.04,wallGlass); m.position.set(x,WALL/2,0); g.add(m); g.add(box(len,.08,.14,wallFrame,x,WALL,0)); }
function buildRoom(r){
  const rg=new THREE.Group(); const cx=(r.x0+r.x1)/2, cz=(r.z0+r.z1)/2; rg.position.set(cx,0,cz); let Wd,Dp;
  if(r.face==='z'){Wd=r.x1-r.x0;Dp=r.z1-r.z0;} else if(r.face==='x'){rg.rotation.y=Math.PI/2;Wd=r.z1-r.z0;Dp=r.x1-r.x0;} else {rg.rotation.y=-Math.PI/2;Wd=r.z1-r.z0;Dp=r.x1-r.x0;}
  root.add(rg); roomGroups[r.id]={rg,Wd,Dp};
  if(!shell){const cp=new THREE.Mesh(tiled(Wd-.2,Dp-.2,1.2),carpetMat); cp.rotation.x=-Math.PI/2; cp.position.y=.01; cp.receiveShadow=true; rg.add(cp);}
  const dg=1.2, half=(Wd-dg)/2; const f=new THREE.Group(); f.position.z=Dp/2-.02; rg.add(f);
  wallSeg(f,half,-(dg/2+half/2),false); wallSeg(f,half,(dg/2+half/2),false);
  f.add(box(dg+.2,.12,.14,wallFrame,0,2.4,0)); [-dg/2,dg/2].forEach(x=>f.add(box(.1,2.4,.14,wallFrame,x,1.2,0))); f.add(box(dg,WALL-2.4,.04,wallGlass,0,2.4+(WALL-2.4)/2,0));
  [-1,1].forEach(s=>{ const sw=new THREE.Group(); sw.position.set(s*(Wd/2-.02),0,0); sw.rotation.y=Math.PI/2; rg.add(sw); wallSeg(sw,Dp,0,!!r.big); });
  if(shell){for(const a of BACK[r.id]||[])featureWall(rg,Wd,Dp,...a);return rg;}
  // door nameplates: sign over the door + brass plaque at eye height beside it
  const sign=new THREE.Mesh(new THREE.PlaneGeometry(1.5,.375),WL(new THREE.MeshBasicMaterial({map:labelTex(r.n,r.s,PERSONAS[r.pid].color),transparent:true}))); sign.position.set(0,2.8,Dp/2+.05); rg.add(sign); signs.push({id:r.pid,mesh:sign});
  const pl=new THREE.Mesh(new THREE.PlaneGeometry(.5,.25),WL(new THREE.MeshBasicMaterial({map:plaqueTex(r.n,r.s,PERSONAS[r.pid].color)}))); pl.position.set(dg/2+.3,1.45,Dp/2+.085); rg.add(pl); plaques.push({id:r.pid,mesh:pl});
  const pl2=box(.54,.29,.02,wallFrame,dg/2+.3,1.45,Dp/2+.065); rg.add(pl2);
  ({talon:talonRoom,ara:araRoom,haven:havenRoom,jarvis:jarvisRoom,selene:seleneRoom,steph:stephRoom,atlas:atlasRoom,rogue:rogueRoom,aisha:aishaRoom}[r.id])(rg,Wd,Dp,r);
  glowLight(cx,2.6,cz,r.talon?0x58ffb0:0xffe2b8,r.big?22:9,r.big?12:7); return rg; }

function araRoom(rg,Wd,Dp){ const bz=-Dp/2; // executive assistant: calendar wall, tidy desk, back-office feel
  const rug=inst('rug'); if(rug){rug.scale.multiplyScalar(2.3); put2(rg,rug,0,.015,.6);}
  const fw=featureWall(rg,Wd,Dp,-1,.42,0xe6dfd6); wallScreen(rg,fw.cx,1.7,fw.z,calWallTex(),2.9,1.9);
  const fw2=featureWall(rg,Wd,Dp,1,.3,0xd9d4cc); wallScreen(rg,fw2.cx,1.75,fw2.z,screenTex('hud',9,'A.R.A. • TODAY'),1.8,1.1);
  const d=deskSet(rg,{dz:bz+1.8,dx:-.2,seed:50,kind:'hud',screens:2,label:'INBOX • TASKS'}); // tidy: laptop, headset, books, one lamp
  put2(rg,phoneHeadset(),1.0,d.top,bz+1.6,-.4); put2(rg,inst('laptop'),-1.2,d.top,bz+1.95,.2); put2(rg,inst('deskLamp'),-1.15,d.top,bz+1.5,.6); put2(rg,inst('books'),1.1,d.top,bz+2.05,0);
  const sf=inst('sofa'); put2(rg,sf,-2.4,0,Dp/2-1.3,Math.PI); put2(rg,inst('coffee'),-2.4,0,Dp/2-2.4,0); put2(rg,inst('armchair'),.2,0,Dp/2-2.4,-Math.PI/2);
  put2(rg,inst('filing'),3.3,0,bz+.7,0); put2(rg,inst('filing'),3.3,0,bz+1.5,0); put2(rg,inst('bookcaseC'),-4.3,0,bz+.4,0); put2(rg,printer(),3.7,0,Dp/2-1.0,0);
  // the two solid walls: a long low cabinet with a picture over it on each
  for(const q of [-1,1]){const c=put2(rg,inst('cabinet'),q*(Wd/2-.36),0,.1,-q*Math.PI/2);if(c){const h=c.userData.size.y;put2(rg,inst('encyc'),q*(Wd/2-.36),h,-.5,-q*Math.PI/2);put2(rg,inst('cactus'),q*(Wd/2-.36),h,.75,q);}const p=inst(q<0?'paint1':'paint2');if(p)put2(rg,p,q*(Wd/2-.17),1.25,.1,-q*Math.PI/2);}
  [[Wd/2-.5,Dp/2-.6],[-Wd/2+.6,Dp/2-.7]].forEach(([x,z])=>put2(rg,inst('plant'),x,0,z)); put2(rg,inst('lamp'),2.6,0,Dp/2-.9,0); put2(rg,inst('clock'),.9,2.5,bz+.2,0).rotation.x=0; }
function jarvisRoom(rg,Wd,Dp){ const bz=-Dp/2; // engineer, COO: racks, code screens, electronics bench
  [-1.5,-.8,-.1].forEach((x,i)=>put2(rg,rackUnit(),x,0,bz+.55,0)); const rk=inst('rack'); put2(rg,rk,1.6,0,bz+.45,0);
  const d=deskSet(rg,{dz:bz+2.3,dx:.6,seed:30,kind:'code',screens:3,label:'jarvis ~ $',w:.55});
  const bench=box(1.8,.06,.7,S(0x3a3f47,.5,.5),-.9,.85,Dp/2-.9); bench.castShadow=true; rg.add(bench); [-1.7,.1].forEach(x=>[Dp/2-1.15,Dp/2-.65].forEach(z=>rg.add(box(.06,.85,.06,STEEL,x,.43,z))));
  const pcb=new THREE.Mesh(new THREE.PlaneGeometry(.4,.28),new THREE.MeshStandardMaterial({color:0x0e6b3a,roughness:.5})); pcb.rotation.x=-Math.PI/2; pcb.position.set(-1.2,.885,Dp/2-.9); rg.add(pcb); for(let i=0;i<6;i++) rg.add(box(.05,.02,.05,DARK,-1.32+i*.05,.9,Dp/2-.95+(i%2)*.1));
  const sc=box(.34,.26,.22,S(0xc9ccd2,.5),-.55,1.0,Dp/2-.8); rg.add(sc); const [c,x]=cv(128,96); x.fillStyle='#021'; x.fillRect(0,0,128,96); x.strokeStyle='#4dff9a'; x.lineWidth=3; x.beginPath(); for(let i=0;i<128;i++){const y=48+Math.sin(i*.25)*26; i?x.lineTo(i,y):x.moveTo(i,y);} x.stroke();
  const scr=new THREE.Mesh(new THREE.PlaneGeometry(.24,.17),new THREE.MeshBasicMaterial({map:CT(c,2)})); scr.position.set(-.55,1.03,Dp/2-.685); rg.add(scr); put2(rg,inst('deskLamp'),-1.6,.88,Dp/2-.9,1); put2(rg,inst('stool'),-.9,0,Dp/2-.2,0); put2(rg,inst('box'),Wd/2-.4,0,Dp/2-.5,.3); put2(rg,inst('plant2'),-Wd/2+.4,0,Dp/2-.4); }
function seleneRoom(rg,Wd,Dp){ const bz=-Dp/2; // creative director: mood boards, swatches, tablet, easel + mannequin
  const fw=featureWall(rg,Wd,Dp,-1,.62,0xe9e2ee); [-.9,.3,1.5].forEach((dx,i)=>{ const m=wallScreen(rg,fw.cx-.8+dx,1.75+(i%2)*.15,fw.z,moodTex(i+3),1.05,1.05); });
  const sw=swatches(10); sw.position.set(fw.cx-.8,.95,fw.z+.02); rg.add(sw);
  const d=deskSet(rg,{dz:bz+1.9,dx:1.0,seed:70,kind:'hud',screens:1,label:'BRAND • BLESSED VISIONARY',w:.8,kb:false}); put2(rg,tablet(),1.0,d.top,bz+2.25,0); put2(rg,inst('deskLamp'),1.7,d.top,bz+1.7,-.7);
  put2(rg,easel(),-1.2,0,Dp/2-1.5,.5); put2(rg,mannequin(),Wd/2-.5,0,Dp/2-1.2,-.5); put2(rg,inst('plant2'),Wd/2-.4,0,bz+.5); const rug=inst('rug'); if(rug){rug.scale.multiplyScalar(.7); put2(rg,rug,.4,.015,.7);} put2(rg,inst('relax'),-Wd/2+.8,0,Dp/2-.5,Math.PI*.8); put2(rg,inst('pillow'),-1.7,.0,Dp/2-1.0,0); }
function stephRoom(rg,Wd,Dp){ const bz=-Dp/2; // teacher: bookshelves, chalkboard, globe, reading chair
  const fw=featureWall(rg,Wd,Dp,-1,.5,0xdcd4c4); wallScreen(rg,fw.cx,1.75,fw.z,chalkTex(),2.2,1.1); put2(rg,inst('woodshelf'),Wd/2-.7,0,bz+.4,0); put2(rg,inst('bookcase'),Wd/2-1.9,0,bz+.35,0);
  const d=deskSet(rg,{dz:bz+2.0,dx:-.2,seed:80,kind:'docs',screens:1,label:'LESSON PLAN',w:.55,kb:false}); put2(rg,globe(),-1.0,d.top,bz+1.9,0); put2(rg,inst('encyc'),.6,d.top,bz+1.85,0); put2(rg,inst('books'),.9,d.top,bz+2.1,.3);
  put2(rg,inst('relax'),Wd/2-1.1,0,Dp/2-1.1,-Math.PI*.75); put2(rg,inst('lamp'),Wd/2-.45,0,Dp/2-.55,0); put2(rg,inst('chalk'),-Wd/2+.7,0,Dp/2-1.0,.4); put2(rg,inst('plant'),-Wd/2+.4,0,bz+.3); const rug=inst('rug'); if(rug){rug.scale.multiplyScalar(.6); put2(rg,rug,Wd/2-1.1,.015,Dp/2-1.1);} }
function atlasRoom(rg,Wd,Dp){ const bz=-Dp/2; // wealth strategist: ticker strip, safe, ledger / portfolio screen
  const fw=featureWall(rg,Wd,Dp,1,.7,0xd6d0c6); const tk=ledStrip(Wd*.64,tickerTex()); tk.position.set(fw.cx,2.55,fw.z); rg.add(tk); const tk2=ledStrip(Wd*.64,tickerTex()); tk2.position.set(fw.cx,2.35,fw.z); tk2.material.map.offset.x=.37; rg.add(tk2);
  wallScreen(rg,fw.cx,1.5,fw.z,screenTex('portfolio',11),1.5,.94);
  const d=deskSet(rg,{dz:bz+1.3,dx:-.1,seed:90,kind:'portfolio',screens:2,label:'',w:.6,kb:true}); put2(rg,inst('bookset'),.9,d.top,bz+1.4,.2); const lg=box(.34,.04,.24,S(0x6a1f1f,.6),-.9,d.top+.02,bz+1.55); rg.add(lg);
  put2(rg,safe(),-Wd/2+.55,0,bz+.55,.3); put2(rg,inst('filing'),Wd/2-.4,0,bz+1.9,-Math.PI/2); put2(rg,inst('plant2'),-Wd/2+.4,0,Dp/2-.5); }
function havenRoom(rg,Wd,Dp){ const bz=-Dp/2; // doctor / wellness: plants, yoga mat, vitals monitor, water station
  const fw=featureWall(rg,Wd,Dp,1,.4,0xdfe9e0); wallScreen(rg,fw.cx,1.7,fw.z,screenTex('vitals',4),1.4,.88);
  const d=deskSet(rg,{dz:bz+1.4,dx:-.7,seed:100,kind:'docs',screens:1,label:'PATIENT: MR. BURRUS',w:.5}); put2(rg,inst('plant2'),-Wd/2+.3,d.top,bz+1.2).scale.multiplyScalar(.4);
  const ym=yogaMat(); put2(rg,ym,.45,0,.3,.1); put2(rg,waterStation(),Wd/2-.4,0,bz+.45,0); [[-Wd/2+.35,bz+.4],[Wd/2-.4,Dp/2-.5],[-Wd/2+.4,Dp/2-.5]].forEach(([x,z])=>put2(rg,inst('plant'),x,0,z)); put2(rg,inst('planter'),-.2,0,bz+.35,0); put2(rg,inst('plant2'),Wd/2-1.0,0,Dp/2-.4); put2(rg,inst('cactus'),-.9,d.top,bz+1.2); }
function rogueRoom(rg,Wd,Dp){ const bz=-Dp/2; // video editor: editing bay with timeline monitors, camera on tripod, ring light
  const fw=featureWall(rg,Wd,Dp,-1,.5,0x2b2d36); wallScreen(rg,fw.cx,1.7,fw.z,screenTex('timeline',12,'REEL 07'),1.8,1.12);
  const d=deskSet(rg,{dz:bz+1.4,dx:.5,seed:110,kind:'timeline',screens:3,label:'EDIT • 9:16',w:.62}); put2(rg,inst('speaker'),-.45,d.top,bz+1.2,.3).scale.multiplyScalar(.55); put2(rg,inst('speaker'),1.45,d.top,bz+1.2,-.3).scale.multiplyScalar(.55);
  put2(rg,tripod(),-Wd/2+.55,0,Dp/2-.9,.8); put2(rg,ringLight(),-Wd/2+1.3,0,Dp/2-.4,.2); put2(rg,inst('plant2'),Wd/2-.45,0,Dp/2-.55,.2); }
function aishaRoom(rg,Wd,Dp){ const bz=-Dp/2; // legal counsel: law books, scales of justice, filing cabinets, diploma
  const fw=featureWall(rg,Wd,Dp,1,.65,0xd8d0c0); const dp=diploma(); dp.position.set(fw.cx,1.75,fw.z+.02); rg.add(dp); put2(rg,inst('woodshelf'),fw.cx-.9,0,bz+.35,0);
  const d=deskSet(rg,{dz:bz+1.6,dx:-.3,seed:120,kind:'docs',screens:1,label:'CONTRACT — DRAFT',w:.55,kb:true}); put2(rg,scales(),.6,d.top,bz+1.45,.2); put2(rg,inst('encyc'),-1.0,d.top,bz+1.7,.1); put2(rg,inst('bookset'),.1,d.top,bz+1.95,.5);
  [0,.55].forEach(i=>put2(rg,inst('drawer'),-Wd/2+.4+i,0,Dp/2-.5,Math.PI/2)); put2(rg,inst('filing'),-Wd/2+.4,0,Dp/2-1.4,Math.PI/2); put2(rg,inst('plant'),Wd/2-.4,0,Dp/2-.5); put2(rg,inst('lamp'),Wd/2-.5,0,bz+.5); }
function talonRoom(rg,Wd,Dp,r){ const bz=-Dp/2; const dsz=inst('desk').userData.size; [-1.8,0,1.8].forEach(x=>put2(rg,inst('desk'),x,0,bz+1.1,0)); const top=dsz.y;
  const labels=['XAUUSD 15m','BTCUSD 15m','NAS100 15m','EURUSD 1H','GBPUSD 1H','USDJPY 1H'];
  [-1.3,0,1.3].forEach((x,i)=>{ monitor(rg,x*1.35,top,bz+.95,screenTex('chart',10+i,labels[i]),1.05); monitor(rg,x*1.35,top+.62,bz+.9,screenTex('chart',20+i,labels[i+3]),.95); });
  rg.userData.chair=put2(rg,inst('chair'),0,0,bz+2.0,0); rg.userData.seat=[0,bz+2.0]; rg.userData.desk=[0,bz+1.1]; put2(rg,inst('stool'),2.3,0,bz+2.3,0);
  const tk=new THREE.Mesh(new THREE.PlaneGeometry(Wd-.4,.18),new THREE.MeshBasicMaterial({map:screenTex('chart',99,'XAU 3,568.11 ▲ +0.4%   BTC 98,420 ▲ +1.2%   NAS 21,540 ▼ -0.2%')})); tk.position.set(0,2.55,bz+.06); rg.add(tk);
  put2(rg,inst('lamp'),Wd/2-.5,0,Dp/2-.8); put2(rg,inst('plant'),-Wd/2+.5,0,bz+.5); }

  function buildFloor(){
  // coffee station: counter run on the right side of the open floor, with stools
  const cx0=6.0, cz=3.2; const coffeeBar=new THREE.Group(); coffeeBar.position.set(cx0,0,cz); root.add(coffeeBar);
  [-1.5,-.5,.5,1.5].forEach((x,i)=>{ const c=inst(i==1?'cabD':'cab'); put2(coffeeBar,c,x,0,0,0); });
  const top=.92; put2(coffeeBar,inst('coffeeMachine'),-1.45,top,-.06,0); put2(coffeeBar,inst('coffeeMachine'),-1.05,top,-.06,0); put2(coffeeBar,inst('kmicro'),-.55,top,-.08,.5); put2(coffeeBar,inst('cactus'),1.72,top,-.12,0);
  // the wall behind it: timber battens to the shelves, two thick shelves with a warm strip under each, cups, saucers and jars
  {const bat=[],W0=4.1,DKW=S(0x4a3120,.55),PALE=S(0xf0ece4,.35);for(let i=0;i<46;i++){const q=new THREE.BoxGeometry(.045,1.62,.03);q.translate(-W0/2+.045+i*(W0-.09)/45,1.73,-.36);bat.push(q);}const bm=new THREE.Mesh(mergeGeometries(bat),DKW);bm.castShadow=!mobile;bm.receiveShadow=true;coffeeBar.add(bm);coffeeBar.add(box(W0,2.54,.05,S(0x15120f,.9),0,1.27,-.41));
    for(const y of [1.5,1.95]){coffeeBar.add(box(3.6,.045,.26,DKW,0,y,-.22));coffeeBar.add(box(3.5,.008,.012,glowMat,0,y-.028,-.11));}
    const cup=new THREE.LatheGeometry([[0,.004],[.026,.004],[.03,.012],[.04,.05],[.043,.085],[.04,.085],[.036,.05],[.024,.014],[0,.012]].map(p=>new THREE.Vector2(...p)),24),hd=new THREE.TorusGeometry(.024,.006,8,16),sau=new THREE.LatheGeometry([[0,.003],[.04,.003],[.072,.014],[.07,.017],[.038,.008],[0,.008]].map(p=>new THREE.Vector2(...p)),28),jar=new THREE.LatheGeometry([[0,0],[.055,0],[.062,.01],[.062,.15],[.05,.17],[.05,.185],[0,.185]].map(p=>new THREE.Vector2(...p)),24);
    const G={w:[],b:[],j:[],l:[]},at=(g,x,y,z,k,ry=0)=>{const q=g.clone();if(ry)q.rotateY(ry);q.translate(x,y,z);G[k].push(q.index?q.toNonIndexed():q);};
    const mug=(x,y,z,k,a)=>{at(cup,x,y,z,k);const h=hd.clone();h.translate(.048,.045,0);at(h,x,y,z,k,a);};
    for(let i=0;i<12;i++)mug(-1.6+i*.13,1.523,-.2+(i%2)*.05,i%4===3?'b':'w',i*.9);for(let i=0;i<4;i++)for(let k=0;k<5;k++)at(sau,.35+i*.2,1.523+k*.012,-.21,'w');for(let i=0;i<4;i++){at(jar,1.2+i*.16,1.523,-.21,'j');const c=new THREE.CylinderGeometry(.053,.053,.02,24);at(c,1.2+i*.16,1.718,-.21,'l');}
    for(let i=0;i<7;i++){at(jar,-1.6+i*.17,1.973,-.21,i%3?'j':'b');at(new THREE.CylinderGeometry(.053,.053,.02,24),-1.6+i*.17,2.168,-.21,'l');}for(let i=0;i<9;i++)mug(.1+i*.15,1.973,-.2,i%3?'w':'b',i*1.3);
    for(let i=0;i<5;i++){at(sau,.2+i*.17,top,.1+(i%2)*.06,'w');mug(.2+i*.17,top+.012,.1+(i%2)*.06,i%2?'b':'w',i);}
    for(const [k,m] of [['w',PALE],['b',S(0x2d4a4f,.35)],['j',new THREE.MeshPhysicalMaterial({color:0x7a4a26,roughness:.12,clearcoat:1})],['l',S(0xb08d4a,.3,.9)]]){const o=new THREE.Mesh(mergeGeometries(G[k].map(q=>{for(const n of Object.keys(q.attributes))if(!['position','normal','uv'].includes(n))q.deleteAttribute(n);return q;})),m);o.castShadow=!mobile;o.receiveShadow=true;coffeeBar.add(o);}}
  for(const x of [-1.2,0,1.2]){const p=inst('pend');if(p)put2(coffeeBar,p,x,2.1,.35,0);}
  const sg=[[-1.2,1.0],[-.2,1.0],[.8,1.0],[1.8,1.0]]; sg.forEach(([x,z])=>put2(coffeeBar,inst('stool'),x,0,z,0));
  put2(coffeeBar,inst('fridge'),2.55,0,-.1,Math.PI*.0); put2(coffeeBar,inst('trash'),-2.3,0,.1);
  // lounge in the middle (kept from look test 1)
  const bx=-1,bz=4.2; const rug=inst('rug'); if(rug){rug.scale.multiplyScalar(1.2); put(rug,bx,.015,bz,0);} put(inst('sofa'),bx,0,bz+1.6,Math.PI); put(inst('sofa'),bx,0,bz-1.6,0); put(inst('coffee'),bx,0,bz,0); put(inst('armchair'),bx-2.4,0,bz,Math.PI/2); put(inst('armchair'),bx+2.4,0,bz,-Math.PI/2);
  put(inst('plant'),-4.2,0,3.2); put(inst('plant2'),3.0,0,3.4); put(inst('lamp'),-3.8,0,5.4);
  // whiteboard (+ a second one on a stand), plants, clutter
  const wb=new THREE.Group(); {const bd=new THREE.Mesh(new THREE.PlaneGeometry(3.2,1.6),new THREE.MeshBasicMaterial({map:boardTexLive,toneMapped:false})); bd.position.set(0,1.6,.01); wb.add(bd);} wb.add(box(3.3,1.7,.06,frameMat,0,1.6,-.04)); [-1.4,1.4].forEach(x=>wb.add(box(.06,1.3,.06,frameMat,x,.65,-.04)));
  
  wb.position.set(-8.5,0,3.5); wb.rotation.y=Math.PI/2+.5; root.add(wb); wbRef=wb; glowLight(-8,2.8,3.5,0xfff0d0,6,7);
  put(inst('cooler'),-13.5,0,5.8,Math.PI/2); put(inst('trough'),-11.2,0,8.3,Math.PI); put(printer(),-9.3,0,8.3,Math.PI); put(inst('plant'),7.4,0,8.2); put(inst('plant2'),-12.9,0,8.2); put(inst('plant'),-1.6,0,8.2);
  const pt=inst('table'); put(pt,-6.4,0,6.6); put(inst('laptop'),-6.4,.7,6.6,.4); put(inst('books'),-6.1,.72,6.8); [[-7.1,6.6,1.4],[-5.7,6.6,-1.4]].forEach(([x,z,r])=>put(inst('stool'),x,0,z,r));
  put(inst('trash'),.8,0,-1.6); put(inst('plant2'),9.1,0,-1.4);
  for(const [,,x,z] of AV)extras.push([x,z]);
  [[-1,2.9,4.2],[5.5,2.9,3.4],[-8,2.9,3.5]].forEach(([x,y,z])=>{const d=cyl(.5,.5,.06,glowMat,24,x,y,z); root.add(d); glowLight(x,y-.3,z,0xffd9a0,10,9);});
}


  ROOMS.forEach(buildRoom); if(!shell)buildFloor();
  ROOMS.forEach(r=>{ROOMMAP[r.id]=r;});
  // ---------- the elevator (east wall, doors facing into the office) ----------
  const EXC=12.45, EZC=7.35; const metal=S(0x9aa3ad,.35,.8), core=S(0x1c2027,.6,.3);
  root.add(box(1.7,3.7,.3,core,EXC+.85+.1,1.85,EZC-1.15)); root.add(box(1.7,3.7,.3,core,EXC+.85+.1,1.85,EZC+1.15)); root.add(box(.2,3.7,2.6,core,13.9,1.85,EZC));
  root.add(box(.3,.5,2.6,metal,EXC-.05,3.45,EZC)); root.add(box(.25,3.7,.12,metal,EXC-.05,1.85,EZC-1.0)); root.add(box(.25,3.7,.12,metal,EXC-.05,1.85,EZC+1.0)); root.add(box(1.8,.12,2.6,core,EXC+.9+.1,0.06,EZC));
  const dMat=new THREE.MeshStandardMaterial({color:0xc9ced4,metalness:.8,roughness:.3});
  const doorL=new THREE.Mesh(new THREE.BoxGeometry(.1,3.1,.95),dMat), doorR=doorL.clone(); doorL.castShadow=doorR.castShadow=!mobile;
  doorL.position.set(EXC+.1,1.55,EZC-.47); doorR.position.set(EXC+.1,1.55,EZC+.47); root.add(doorL,doorR);
  if(shell){onePiece(root);return{root};}
  const arrow=labelSprite('▼ ELEVATOR','#ffd24a','',.8); arrow.position.set(EXC-.4,4.0,EZC); root.add(arrow);
  // ---------- world positions, seats, nav ----------
  root.updateMatrixWorld(true);
  const W=(rg,x,z)=>{const v=new THREE.Vector3(x,0,z); rg.localToWorld(v); return [v.x,v.z];};
  const nav=new Nav(6,-38,95,60,.4);
  const wb4=(x0,z0,x1,z1,v=0)=>nav.block(x0,z0,x1,z1,v);
  // outside the glass is not floor
  wb4(5,-39,45,OC.z-FZ+.1,0); wb4(5,OC.z+FZ-.1,45,-13,0); wb4(5,-39,OC.x-FX+.1,-13,0); wb4(OC.x+FX-.1,-39,45,-13,0);
  const blockBox=(o,pad=0)=>{const b=new THREE.Box3().setFromObject(o); if(!isFinite(b.min.x)) return; wb4(b.min.x+pad,b.min.z+pad,b.max.x-pad,b.max.z-pad,0);};
  // walls and furniture
  root.traverse(o=>{ if(o.isMesh&&o.geometry&&o.geometry.type==='BoxGeometry'&&Math.abs(o.geometry.parameters.y-WALL)<1e-6) blockBox(o,-.1); });
  for(const o of solids){ const k=o.userData.key; if(['chair','stool','rug','pillow'].includes(k)) continue; blockBox(o,.06); }
  for(const f of extras) wb4(f[0]+OC.x-.35,f[1]+OC.z-.35,f[0]+OC.x+.35,f[1]+OC.z+.35,0);
  wb4(OC.x+EXC-.3,OC.z+EZC-1.5,OC.x+FX,OC.z+EZC+1.5,0);
  // the 47 panes of glass are one piece (one draw, not 47): same glass, so which is drawn first can't be told. After the signs, which hide what is behind them
  {root.updateMatrixWorld(true);const I=root.matrixWorld.clone().invert(),P=[];root.traverse(o=>{if(o.isMesh&&o.material===wallGlass)P.push(o);});
    const g=mergeGeometries(P.map(o=>o.geometry.clone().applyMatrix4(new THREE.Matrix4().multiplyMatrices(I,o.matrixWorld))));
    if(g){for(const o of P){o.removeFromParent();o.geometry.dispose();}const m=new THREE.Mesh(g,wallGlass);m.name='office-glass';m.receiveShadow=true;m.renderOrder=1;root.add(m);}}
  onePaper(root,boardTexLive);
  // cutaway: the glass round the floor, and each office's front and sides (wallCut.js), in world metres
  let WM=null;const wm=()=>{if(WM)return WM;const w=[],S=(a,b,c,d)=>w.push({a:[OC.x+a,OC.z+b],b:[OC.x+c,OC.z+d]});S(-FX,-FZ,FX,-FZ);S(-FX,FZ,FX,FZ);S(-FX,-FZ,-FX,FZ);S(FX,-FZ,FX,FZ);
    for(const r of ROOMS){if(r.face==='z'){S(r.x0,r.z1,r.x1,r.z1);S(r.x0,r.z0,r.x0,r.z1);S(r.x1,r.z0,r.x1,r.z1);}else{const x=r.face==='x'?r.x1:r.x0;S(x,r.z0,x,r.z1);S(r.x0,r.z0,r.x1,r.z0);S(r.x0,r.z1,r.x1,r.z1);}}
    return WM=wallMap([{x0:OC.x-FX,z0:OC.z-FZ,x1:OC.x+FX,z1:OC.z+FZ}],w);};
  const out={root,nav,wallMap:wm,rooms:ROOMS,figs:{},seats:{},lights:[],spots:{},holoMeshes:[],extras,missing,roomGroups,inst,signs,plaques};
  for(const r of ROOMS){ const rg=roomGroups[r.id].rg; const [sx,sz]=W(rg,...rg.userData.seat),[dx,dz]=W(rg,...rg.userData.desk); const sid=r.pid;
    out.seats[sid]={x:sx,z:sz,yaw:Math.atan2(dx-sx,dz-sz)}; const [gx,gz]=W(rg,0,roomGroups[r.id].Dp/2+1.4); out.spots[sid]={door:[gx,gz]}; }
  const at=(lx,lz)=>[OC.x+lx,OC.z+lz];
  const sp=(k,lx,lz,yaw,act,emoji,sit=false)=>{const[x,z]=at(lx,lz);out.spots[k]={x,z,yaw,act,emoji,sit};};
  sp('coffee',4.8,4.7,Math.PI,'Getting a coffee','☕'); sp('lounge',-1,5.7,Math.PI,'Resting on the lounge sofa','🛋',true);
  sp('gaze',-12.8,4.6,-Math.PI/2,'Looking out over the city','🏙'); sp('gaze2',9.6,8.2,0,'Looking out over the city','🏙'); sp('stretch',0,-1.2,0,'Stretching legs','🚶');
  wb4(OC.x-1.9,OC.z+5.35,OC.x-.1,OC.z+6.0,1); // the seat of the lounge sofa is sittable
  out.elev={x:OC.x+EXC,z:OC.z+EZC,go:[OC.x+EXC-1.5,OC.z+EZC]};
  out.elevator=out.elev; out.doors={l:doorL,r:doorR,lx:doorL.position.z,rx:doorR.position.z,axis:'z'};
  const wbp=wbRef.position,wy=wbRef.rotation.y; out.boardPos={x:OC.x+wbp.x,z:OC.z+wbp.z,go:[OC.x+wbp.x+Math.sin(wy)*2.3,OC.z+wbp.z+Math.cos(wy)*2.3]};
  out.board={ctx:boardCanvas[1],tex:boardTexLive,w:1024,h:512};
  for(const o of root.children)if(o.userData&&o.userData.base)o.userData.base=0;
  return out;}

// ---- live job board
// `note`: why there is nothing true to show yet (not linked, can't reach the server). The board never shows made-up jobs.
export function drawBoard(b,jobs,note='',names={}){const g=b.ctx,W=b.w,H=b.h;g.fillStyle='#070b12';g.fillRect(0,0,W,H);g.strokeStyle='#d4a017';g.lineWidth=5;g.strokeRect(8,8,W-16,H-16);
  g.fillStyle='#d4a017';g.font='bold 44px system-ui,sans-serif';g.textAlign='left';g.fillText('EMPIRE OS · LIVE JOBS',34,66);g.fillStyle='#7fa0c4';g.font='28px system-ui,sans-serif';g.textAlign='right';g.fillText(note?'':`${jobs.length} running`,W-34,62);g.textAlign='left';
  g.strokeStyle='#1d2a3b';g.lineWidth=2;g.beginPath();g.moveTo(30,84);g.lineTo(W-30,84);g.stroke();
  if(!jobs.length){g.fillStyle='#7fa0c4';g.font='36px system-ui,sans-serif';g.fillText(note||'Nothing running right now.',40,200);}
  jobs.slice(0,6).forEach((j,i)=>{const y=108+i*66,p=PERSONAS[j.persona],c=p?p.color:'#8fb4d8';g.fillStyle=c;g.beginPath();g.arc(52,y+14,12,0,7);g.fill();
    g.fillStyle='#e8f4ff';g.font='bold 30px system-ui,sans-serif';g.fillText(`${p?p.name:names[j.persona]||j.persona}  ·  ${j.title}`.slice(0,46),80,y+8);g.fillStyle='#7fa0c4';g.font='22px system-ui,sans-serif';g.fillText((j.step||'').slice(0,60),80,y+36);
    const bx=640,bw=270;g.fillStyle='#16202e';g.fillRect(bx,y+2,bw,24);g.fillStyle=c;g.fillRect(bx,y+2,bw*Math.max(.02,j.percent/100),24);g.fillStyle='#fff';g.font='bold 26px system-ui,sans-serif';g.textAlign='right';g.fillText(j.planning?'…':Math.round(j.percent)+'%',W-34,y+24);g.textAlign='left';});
  b.tex.needsUpdate=true;}

// ---- simulated live jobs (same shape the server's GET /jobs would feed: persona, title, percent, current step)
const STEPS=['Reading sources','Working','Checking results','Writing it up','Finishing'];
export class JobSim{
  constructor(pretend=false){this.r=rng(4);this.jobs=[];this.note='';this.ext=!pretend;if(pretend)for(let i=0;i<5;i++)this.spawn(i);this.url=null;}
  spawn(i){const id=ORDER[Math.floor(this.r()*ORDER.length)],p=PERSONAS[id];const j={id:Math.random(),persona:id,title:p.jobs[Math.floor(this.r()*p.jobs.length)],percent:this.r()*60,step:STEPS[0],v:1.2+this.r()*2.2};if(i!=null&&this.jobs[i])this.jobs[i]=j;else this.jobs.push(j);}
  tick(dt){if(this.ext)return;this.jobs.forEach((j,i)=>{j.percent+=j.v*dt;j.step=STEPS[Math.min(4,Math.floor(j.percent/20))];if(j.percent>=100){j.percent=100;j.hold=(j.hold||0)+dt;if(j.hold>2)this.spawn(i);}});}
  setExternal(arr){this.ext=true;this.jobs=arr;}
  forPersona(id){return this.jobs.filter(j=>j.persona===id);}
}
