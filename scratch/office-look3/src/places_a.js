// Abraham's chapel, Wayne Manor (hall) and the Batcave under it.
import {layWayne} from './wayneLot.js';import * as THREE from 'three';
import {col,cv,CT,Nav,rng,cyl} from './util.js';
import {box,tbox,floorQ,cone,roofX,roofZ,tower,wallLine,shell,pane,tree,cypress,deco,makeRobot} from './kit.js';
import {layChapel} from './chapelLot.js';
import {place,tint} from './estateProps.js';import {buildCaveIn} from './caveIn.js';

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
  // the building, its furniture and the churchyard are Blender models (chapelLot.js, drawn by fronts.js); here: what blocks walking, the path
  for(const [a,b,d,e] of [[X0-.3,Z0-.3,door-1.8,Z0+.3],[door+1.8,Z0-.3,X1+.3,Z0+.3],[X0-.3,Z1-.3,X1+.3,Z1+.3],[X0-.3,Z0,X0+.3,Z1],[X1-.3,Z0,X1+.3,Z1]])nav.block(a,b,d,e,0);
  layChapel(nav);floorQ(K.b('flags'),264,-.6,268,Z0-4.9,.03,'#ffffff',1.6);
  for(const [x,z] of[[250,24],[250,36],[282,22],[282,34],[282,44],[250,48],[260,52],[272,52]])cypress(K,nav,x,z,1.1);
  for(const [x,z] of[[248,8],[284,10],[256,2],[278,2]])tree(K,nav,x,z,.95,'#5b9b4a');
  c.tags.push(sprite('✝ CHAPEL',266,8.6,Z0-5.4,'#ffe8b0'));
  const ab=person({shirt:'#C89B3C',pants:'#8a6a28',skin:'#c58c5f',hair:'#e8e8e8',hairLong:true,label:'ABRAHAM',labelColor:'#e6c46a',sub:'Pastor & Spiritual Advisor',big:true});deco.robe(ab,'#e4d8b4','#C89B3C');deco.beard(ab);deco.staff(ab);
  actor({id:'abraham',name:'ABRAHAM',role:'Pastor & Spiritual Advisor',place:'chapel',mode:'city',fig:ab,x:266,z:37.5,yaw:Math.PI,color:'#C89B3C',
    lines:{hi:'Peace be with you, Mr. Burrus. Come in, sit a while.',a:'Start with what you can control today, and give the rest to God.',b:'The quiet here is the point. Nobody rushes you in this room.'}});
  return {doorstep:{x:266,z:11},inside:{x:266,z:33}};}

// Wayne Manor: the house, gates, terrace and gardens are Blender models (wayneLot.js, drawn by fronts.js); its rooms are wayneIn.js and the
// people in them buildWaynePeople. Here: the gravel, the garden paths and what blocks walking.
export function buildWayne(c){const {K,nav,sprite}=c,Gv=K.b('gravel'),X=356,Z=-74,g='#b4aa98',f=(x0,z0,x1,z1,y=.03)=>floorQ(Gv,X+x0,Z+z0,X+x1,Z+z1,y,g,3);
  f(-27,14.4,27,42.4);f(-6.6,42.4,6.6,72);f(-3,-52.6,3,-19.8);f(-24,-25.4,24,-20.8,.028);f(-16.4,-41.4,16.4,-36.6,.028);f(-34.6,-32,-24,-24.4,.026);
  layWayne({block:(x0,z0,x1,z1,v)=>nav.block(x0-WAYNE_SHIFT.dx,z0-WAYNE_SHIFT.dz,x1-WAYNE_SHIFT.dx,z1-WAYNE_SHIFT.dz,v)});
  c.tags.push(sprite('WAYNE MANOR',356,21,Z+17,'#d8d0f0',1));
  return {doorstep:{x:356,z:Z+19.9}};}
// who lives there (wayneIn.js spots)
export function buildWaynePeople(c){const {person,actor}=c;
  const bm=person({shirt:'#4A4A8A',pants:'#1a1a24',skin:'#d9b08c',hair:'#0b0b12',label:'BATMAN',labelColor:'#b8b8ff',big:true});deco.cape(bm,'#12121a',1.2);deco.cowl(bm,'#0b0b12');deco.bat(bm);
  Object.assign(bm.userData.look,{base:'wm_bruce',skin:null,hair:null,body:{height:1.05},clothes:{}});
  actor({id:'batman',name:'BATMAN',role:'',place:'wayne',at:['wayne','batman'],fig:bm,color:'#4A4A8A',
    lines:{hi:'Mr. Burrus. Three moves ahead. Keep up.',a:'Plan first. Act once. Never twice for the same mistake.',b:'The clock opens the way down. Not everyone gets to see what is under this house.'}});
  for(const p of WAYNE_FOLK){const f=person({shirt:p.top,pants:p.low,skin:p.skin,hair:p.hair,hairLong:p.g==='f',label:p.name,labelColor:'#cfc6e6',sub:p.sub});Object.assign(f.userData.look,{base:p.base,body:p.body,clothes:{},skin:null,hair:null});   // their own bodies, in their own clothes (tools/characters: wm_*)
    actor({id:p.id,name:p.name,role:p.role,place:'wayne',at:['wayne',p.id],fig:f,color:p.top,gender:p.g==='f'?'female':'male',kid:p.kid,lines:p.lines});}}
export const WAYNE_FOLK=[
  {id:'alfred',base:'wm_alfred',body:{height:1.02},name:'ALFRED',g:'m',top:'#17181c',low:'#1c1d22',skin:'#e6c0a0',hair:'#b9b6b0',sub:'Butler',role:'Butler · has run this house for forty years',h:1.0,
    lines:{hi:'“Good to see you, sir. Tea, or something with a little more conviction?”',a:'“The usual, sir. Master Bruce has not slept, Miss Cassandra is on the roof, and dinner is at eight whether anyone attends or not.”',b:'“Only that the study clock runs slow. One has to set it by hand. Eleven twenty-four, if you were curious.”'}},
  {id:'selina',base:'wm_selina',body:{height:1.0},name:'SELINA',g:'f',top:'#1b1b22',low:'#1b1b22',skin:'#e0b596',hair:'#17110c',sub:'Catwoman',role:'Lady of the house · Catwoman after dark',h:1.0,
    lines:{hi:'“Mr. Burrus. You came in by the front door. How refreshing.”',a:'“He broods, I shop, Alfred disapproves of both. It is a very happy home.”',b:'“If anything small and expensive goes missing downtown tonight, you and I had supper.”'}},
  {id:'damian',base:'wm_damian',body:{height:.88},name:'DAMIAN',g:'m',top:'#28402f',low:'#22242a',skin:'#c98f68',hair:'#17110c',sub:'Robin',role:'The youngest · Robin',h:.88,kid:true,
    lines:{hi:'“You again. Pennyworth said I must be civil. This is me being civil.”',a:'“Blade work. Forty minutes, then the staves, then Latin. Father does it in thirty.”',b:'“I have named the cow in the paddock. You may not know what.”'}},
  {id:'helena',base:'wm_helena',body:{height:1.01},name:'HELENA',g:'f',top:'#3c2235',low:'#3c2235',skin:'#d9b08c',hair:'#2b1b10',sub:'Huntress',role:'Schoolteacher by day · Huntress by night',h:1.0,
    lines:{hi:'“Tarell. Mind the bolts on the bench, some of those are sharp.”',a:'“Marking essays until nine. After that I teach a different class of people a different class of lesson.”',b:'“Ask the family along when you go out on patrol. We cover more roofs than he admits.”'}},
  {id:'cass',base:'wm_cass',body:{height:.95},name:'CASSANDRA',g:'f',top:'#383a42',low:'#1f2026',skin:'#d2a987',hair:'#121214',sub:'Batgirl',role:'Adopted, and entirely his daughter · Batgirl',h:.95,
    lines:{hi:'She looks you over, once, and nods. “Good shoulder now. Last week, bad.”',a:'“Reading. Alfred gives me a book, I give him a day off.” She thinks. “He does not take the day.”',b:'“You telegraph the left.” She taps your arm where it starts. “Here. Come upstairs, I will show you.”'}},
  {id:'dick',base:'wm_dick',body:{height:1.01},name:'DICK',g:'m',top:'#3c4454',low:'#3c4454',skin:'#cfa07c',hair:'#0e0c0c',sub:'Nightwing',role:'The eldest · Nightwing',h:1.01,
    lines:{hi:'“There he is. Grab a cue, I need somebody to beat who will not brood about it.”',a:'“Home for supper. If I miss two in a row Alfred sends a casserole. By courier.”',b:'“He taught us all to fall. I am the only one who enjoys it.”'}},
  {id:'kate',base:'wm_kate',body:{height:1.02},name:'KATE',g:'f',top:'#1d1d21',low:'#1d1d21',skin:'#e0bfa6',hair:'#7a1410',sub:'Batwoman',role:'Bruce’s cousin · Batwoman',h:1.02,
    lines:{hi:'“Mr. Burrus. Stand easy.”',a:'“Borrowing his library. He files by date of crime. I am putting it right, one shelf at a time.”',b:'“I do not take orders from my cousin. I take his coffee, his roof and, on Thursdays, his car.”'}}];

// ---------------- the Batcave (own nav, floor at y = LY) ----------------
// the cavern, everything in it and what moves: caveIn.js
export const buildCave=c=>buildCaveIn(c,CAVE,c.hooks);
