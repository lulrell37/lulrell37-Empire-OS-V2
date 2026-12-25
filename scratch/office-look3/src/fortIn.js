// Inside Fort Empire: headquarters, the enlisted barracks, the mess hall and the armoury. Outsides: tools/city/fort.py; furniture made for it:
// tools/interiors/fort_in.py (ft…), the rest is the precinct's, the school's and the port's. What happens here: fortPlay.js desk(). The front is +z.
// Checked by test-venues.mjs; played by test-fort.mjs.
import {walls} from './neighborPlans.js';import {ClubFloor} from './clubIn.js';import {kit} from './dionIn.js';
const PI=Math.PI,E=PI/2,OD='#56603f',OK='#3d452c';
const r=(id,name,x0,z0,x1,z1,floor,wall,o={})=>({id,name,x0,z0,x1,z1,floor,wall,trim:'#d9d5c8',crown:false,door:OK,...o});
class Post extends ClubFloor{constructor(R,h){super(R);this.h=h;this.over=[];this.paint=[];}
  hang(k,x,z,d,yaw=0){this.over.push({key:k,x,z,y:-d,yaw});}
  lines(x0,z0,x1,z1,c='#d8a319',w=.08){this.paint.push([x0,z0,x1,z0+w,c],[x0,z1-w,x1,z1,c],[x0,z0+w,x0+w,z1-w,c],[x1-w,z0+w,x1,z1-w,c]);}}
const done=(F,R,op,p)=>{const {walls:w,lost}=walls(R,op);for(const q of w)for(const o of q.open||[])if(o.kind==='pass')o.h=p.pass||2.5;
  return {cell:.25,floors:[{y:0,h:F.h,rooms:R,walls:w,stairs:[],items:F.items,over:F.over,paint:F.paint,blocks:F.blocks,uses:F.uses}],lost,...p};};
// ---------------------------------------------------------------- headquarters
// a row of toilet compartments along a wall (s: 's' = the wall is north of them, 'n' = south); end = where the closing panel goes when the row stops short
function stalls(F,blk,X,z,s,end){const d=s==='s'?1:-1,zc=z+d*.91;for(const x of X){F.toilet(x,z,s);F.uses[F.uses.length-1].go=[x,z+d*2.25];F.put('ftStall',x,zc,d>0?0:PI);}
  if(end!=null)F.put('ftStallend',end,zc,d>0?0:PI);const a=Math.min(...X)-.76,b=Math.max(...X)+.76;blk((a+b)/2,zc-d*.05,b-a,1.68);}
export function fortHqPlan(){const H=4,C='#e3dcc8',W={style:'frames',fill:'#3b2415',rail:'#4b2f1c',step:1.1},R=[
    r('hall','Headquarters',-5,-1,5,7.8,'checker',C,{lamp:26,lampColor:0xffe6c0,dado:OD,rail:OK,g:'main'}),r('hist','The hall of honor',-5,-7.8,5,-1,'checker',C,{lamp:22,lampColor:0xffe6c0,dado:OD,rail:OK,g:'main'}),
    r('brief','The briefing room',-14.8,-1,-5,7.8,'oak','#cfd0bd',{lamp:26,dado:OD,rail:OK}),r('radio','The radio room',-14.8,-7.8,-5,-1,'rubber','#a9b0a0',{lamp:18}),
    r('col',"The Colonel's office",5,-1,14.8,7.8,'walnut','#4d5a44',{lamp:20,lampColor:0xffd9ae,trim:'#4b2f1c',finish:W}),r('adj',"The adjutant's office",9,-7.8,14.8,-1,'oak',C,{lamp:14,dado:OD,rail:OK}),r('wc','Washroom',5,-7.8,9,-1,'publictile','#c3ccc6',{lamp:8})],
  F=new Post(R,H),{put,blk,use,art,pot}=kit(F),op=[['D',0,7.8,2.4],['d',-5,2.6,1.1],['d',5,2.6,1.1],['d',-5,-4.6,1],['d',5,-2.2,.95],['d',12.6,-1,1],['w',-3.4,7.8,1.4,.9,3],['w',3.4,7.8,1.4,.9,3],
    ...[-12.6,-9.9,-7.2,7.2,9.9,12.6].map(x=>['w',x,7.8,1.4,.9,3]),...[-12.6,-9.9,-7.2,12].map(x=>['w',x,-7.8,1.4,.9,3]),['w',-14.8,1.4,1.4,.9,3],['w',-14.8,5.2,1.4,.9,3],['w',14.8,5.6,1.4,.9,3],['w',14.8,-4.6,1.4,.9,3]];
  // the hall: the castle seal on the wall behind the desk, flags, benches
  F.set(-5,5.4,'e').p('unSettle',0,.3);blk(-4.7,5.4,.6,2);F.set(5,5.4,'w').p('unSettle',0,.3);blk(4.7,5.4,.6,2);
  put('ftSeal',0,3.4);put('ftRunner',0,-1.15);
  put('pdDesk',-2.9,.35,0);blk(-2.9,.35,1.65,.8);put('pdChair',-2.9,-.4,0);use('ftdesk','The duty desk',-2.9,.35,-2.9,1.5,1.6,.8,1.3);
  put('pdFlags',4.3,-.55,0);blk(4.3,-.6,1.1,.45);F.set(-5,.7,'e').p('pdNotice',0,.03,0,1.25);pot(4.45,7.2,'pplant2',.35);pot(-4.45,7.2,'pplant2',.35);
  // the hall of honour
  F.set(0,-7.8,'s').p('ciHonours',0,.07,0,1.05);use('fthon','The honor roll',0,-7.7,0,-6.4,2,.3,2.7,.9);F.set(-3,-7.8,'s').p('scTrophy',0,.28);blk(-3,-7.5,2.55,.55);F.set(3,-7.8,'s').p('scTrophy',0,.28);blk(3,-7.5,2.55,.55);use('fthon','The trophy cases',3,-7.5,3,-6.3,2.5,.5,2.1);
  put('ciBench',0,-3.9);blk(0,-3.9,1.75,.45);art('unPaint3',5,-5.6,'w',1.5);art('unPaint1',-5,-2.6,'e',1.5);
  // the briefing room: the campaign table, chairs in ranks before the map
  put('ftMap',-9.9,1.35,0);blk(-9.9,1.35,2.7,1.7);use('ftmap','The map table',-9.9,1.35,-9.9,2.7,2.6,1.6,1.3);F.hang('pwLamp',-10.6,1.35,1.5);F.hang('pwLamp',-9.2,1.35,1.5);
  F.set(-9.9,-1,'s').p('pdMap',0,.03,0,1.25);F.set(-12.6,-1,'s').p('pdBoard',0,.05,0,1.2);put('pdLectern',-7.3,-.1,0);blk(-7.3,-.1,.65,.5);for(const x of [-11.9,-8.4]){put('pwRow',x,4.5,PI);blk(x,4.5,2.9,.55);put('pwRow',x,5.9,PI);blk(x,5.9,2.9,.55);}use('ftbrief','A seat at the briefing',-8.4,4.5,-8.4,3.7,2.8,.55,.95);
  // the radio room
  for(const x of [-12.9,-10.6,-8.3]){F.set(x,-7.8,'s').p('pdConsole',0,.35);blk(x,-7.45,1.85,.7);put('pdChair',x+.1,-6.55,PI);}use('ftradio','The radio desk',-10.6,-7.4,-10.6,-5.9,1.8,.65,1.3);
  F.set(-14.8,-4.4,'e').p('pdMap',0,.03,0,1.2);F.set(-13.2,-1,'n').p('pdFiles',0,.36);blk(-13.2,-1.36,.98,.72);F.set(-12.1,-1,'n').p('pdFiles',0,.36);blk(-12.1,-1.36,.98,.72);F.set(-9,-1,'n').p('pdBoard',0,.05,0,1.2);
  // the Colonel's office
  put('ciRug',10,3.1,0);put('ciDesk',10.4,4.7,PI);blk(10.4,4.7,2.75,.85);put('xOChair',10.4,5.9,PI);blk(10.4,5.95,.7,.7);use('ftcol',"The Colonel's desk",10.4,4.7,10.4,3.3,2.7,.8,1.4);
  for(const [x,t] of [[8.9,.35],[11.7,-.35]]){put('ciWing',x,1.7,t);blk(x,1.7,.95,.95);}put('unGlobe',6.1,6.6);blk(6.1,6.6,1.05,1.05);F.set(14.8,1.8,'w').p('ciCups',0,.28);blk(14.5,1.8,.58,2.1);put('pdFlags',13.7,6.95,PI);blk(13.7,7,1.1,.45);art('unPaint2',8.2,-1,'s',1.5);
  // the adjutant, the washroom
  put('pdDesk',12.3,-5.3,0);blk(12.3,-5.3,1.65,.8);put('xOChair',12.3,-6.4,0);blk(12.3,-6.45,.7,.7);F.set(9,-6,'e').p('pdFiles',0,.36);blk(9.36,-6,.72,.98);F.set(9,-4.9,'e').p('pdFiles',0,.36);blk(9.36,-4.9,.72,.98);F.set(14.8,-2.3,'w').p('pdNotice',0,.03,0,1.25);pot(14.2,-7.2,'pplant2',.35);
  stalls(F,blk,[5.85,7.35],-7.8,'s',8.85);F.sink(9,-4.9,'w');F.towel(9,-3.4,'w');
  return done(F,R,op,{name:'forthq',title:'Fort Empire Headquarters',spawn:[0,6.5,0],door:[0,7.7,0,0,-.9]});}
// ---------------------------------------------------------------- the barracks
export function fortBarracksPlan(){const H=3.3,C='#d6d2bf',R=[
    r('bay','The bunk room',-16.8,-6.3,-2.4,6.3,'sealed',C,{lamp:30,dado:OD,rail:OK}),r('day','The day room',-2.4,0,7.6,6.3,'oak',C,{lamp:24,lampColor:0xffe3bd,dado:OD,rail:OK}),r('sgt',"Sergeant Boone's room",-2.4,-6.3,2.6,0,'oak','#c3c6b2',{lamp:14}),
    r('laun','The laundry',2.6,-6.3,7.6,0,'publictile','#cfd8d6',{lamp:12}),r('wash','Washroom',7.6,0,16.8,6.3,'publictile','#c3ccc6',{lamp:18}),r('sho','Showers',7.6,-6.3,16.8,0,'publictile','#b9c8c4',{lamp:18})],
  F=new Post(R,H),{put,blk,use,art,pot}=kit(F),X=[0,1,2,3,4,5].map(i=>-15.7+i*2.3),op=[['D',0,6.3,1.9],['a',-2.4,2,1.8],['d',.1,0,.95],['d',5.1,0,1],['d',7.6,3,1],['d',12.2,0,1.1],...X.slice(0,-1).flatMap(x=>[['w',x+1.15,-6.3,.8,1.2,2.5],['w',x+1.15,6.3,.8,1.2,2.5]]),['w',-16.8,0,1.2,1.1,2.5],['w',4.4,6.3,1.6,.9,2.5],['w',5.1,-6.3,1.2,1.2,2.5],['w',0,-6.3,1.2,1.1,2.5],['w',10,6.3,1,1.7,2.6],['w',14.4,6.3,1,1.7,2.6]];
  // two ranks of bunks, heads to the walls, lockers at the end
  X.forEach((x,i)=>{for(const s of [-1,1]){put('ftBunk',x,s*4.9,s<0?0:PI);blk(x,s*4.86,1.02,2.65);}});use('sleep','Your bunk',X[1],-5.2,X[1]+1.12,-4.6,1,2.1,1.7);use('ftbunk','Make your bunk',X[4],5.2,X[4]-1.12,4.4,1,2.6,1.7);
  F.lines(-16,-2.6,-3.4,2.6);for(const z of [-4.8,-3.8])F.set(-2.4,z,'w').p('pdLock',0,.29);blk(-2.68,-4.3,.6,1.95);use('ftlock','Your locker',-2.7,-4.3,-3.7,-4.3,.55,1.9,2);
  F.set(-2.4,5.2,'w').p('pdNotice',0,.03,0,1.25);F.set(-16.8,3.2,'e').p('pdMap',0,.03,0,1.2);
  // the day room: a pool table, a television, two settles, letters home
  put('dnPool',3.6,2.9);blk(3.6,2.9,3.25,1.6);use('dnpool','The pool table',3.6,2.9,3.6,4.3,3.2,1.6,1);F.hang('pwLamp',2.9,2.9,1.2);F.hang('pwLamp',4.3,2.9,1.2);F.set(7.6,5,'w').p('xTV',0,.09,0,1.35);use('tv','The day room television',7.5,5,6.4,5,.3,1.9,2.4,1.2);
  F.set(-1.35,0,'s').p('unSettle',0,.3);blk(-1.35,.3,2,.6);F.set(2.6,0,'s').p('scBulletin',0,.03,0,1.2);pot(-1.88,5.72,'pplant2',.3);
  // the sergeant's room, squared away
  put('unBed',1.85,-5.1,0);blk(1.85,-5.1,1.2,2.25);put('pdDesk',-1.2,-3.2,E);blk(-1.2,-3.2,.85,1.65);put('pdChair',-.4,-3.2,-E);F.set(2.6,-2,'w').p('pdLock',0,.29);blk(2.3,-2,.6,.95);art('unPaint3',-2.4,-3.2,'e',1.5);
  F.set(7.6,-3.8,'w').p('dnLaundry',0,.6);blk(7,-3.8,1.2,3.45);use('ftwash','The washing machines',7,-3.8,5.7,-3.8,1.1,3.3,2.2);F.set(2.6,-3.4,'e').p('ciBench',0,.23);blk(2.83,-3.4,.46,1.75);
  // washroom and showers
  stalls(F,blk,[10,11.5,13,14.5],6.3,'n',8.5);for(const x of [9.3,14.4,16])F.sink(x,0,'s');F.towel(10.6,0,'s');for(let i=0;i<5;i++)F.shower(8.6+i*1.75,-6.3,'s');put('ciBench',9.7,-1.7);blk(9.7,-1.7,1.75,.45);put('ciBench',14.7,-1.7);blk(14.7,-1.7,1.75,.45);F.towel(16.8,-1.4,'w');
  return done(F,R,op,{name:'fortbarracks',title:'The barracks',spawn:[0,5,0],door:[0,6.2,0,0,-.9]});}
// ---------------------------------------------------------------- the mess hall
export function fortMessPlan(){const H=4.6,C='#dcd8c6',R=[r('mess','The mess hall',-14.8,-2.6,14.8,8.8,'station',C,{lamp:60,dado:OD,rail:OK}),r('kit','The kitchen',-14.8,-8.8,5.6,-2.6,'publictile','#d9ddd6',{lamp:34,ch:3.6}),r('wc1','Men',5.6,-8.8,10.2,-2.6,'publictile','#c3ccc6',{lamp:9,ch:3.2}),r('wc2','Women',10.2,-8.8,14.8,-2.6,'publictile','#d6c6bd',{lamp:9,ch:3.2})],
  F=new Post(R,H),{put,blk,use,art,pot}=kit(F),op=[['D',0,8.8,2.8],['w',-6.2,-2.6,4.8,1.5,2.7],['d',2.6,-2.6,1.1],['d',7.9,-2.6,1],['d',12.5,-2.6,1],...[-12.6,-8.3,-4.4,4.4,8.3,12.6].map(x=>['w',x,8.8,2.6,.9,3.6]),...[-1.2,5.4].flatMap(z=>[['w',-14.8,z,1.8,1.4,3.4],['w',14.8,z,1.8,1.4,3.4]]),['w',-10,-8.8,1.6,1.5,2.8],['w',-3,-8.8,1.6,1.5,2.8]];
  put('ftMessline',-6.2,-1.9,0);blk(-6.2,-1.95,4.7,1.1);use('ftmess','The mess line',-6.2,-1.95,-6.2,-.6,4.6,1,1.5);
  for(const z of [2.1,5.6])for(const x of [-11.9,-7.9,-3.9,3.9,7.9,11.9]){put('scLunch',x,z);blk(x,z,3.05,1.6);}use('ftsit','A seat at the table',3.9,2.1,3.9,.85,3,1.5,.9);use('ftsit','A seat at the table',-3.9,5.6,-3.9,4.35,3,1.5,.9);
  for(const x of [-9.9,-3.3,3.3,9.9])for(const z of [2.1,5.6])F.hang('pwLamp',x,z,1.5);
  F.set(-13.2,-2.6,'s').p('scMusic',0,.3);F.items.pop();F.set(-12.4,-2.6,'s').p('pdMap',0,.03,0,1.3);F.set(4.3,-2.6,'s').p('scBulletin',0,.03,0,1.2);art('unPaint1',10.2,-2.6,'s',1.35);put('pdFlags',14.1,-2.1);blk(14.1,-2.15,1.1,.5);pot(-14.2,8.2,'pplant2',.35);pot(14.2,8.2,'pplant2',.35);
  // the kitchen
  F.kitchen(-9.6,-8.8,'s','fhcdsbcbhd',{style:'k'});put('mkIsland',-10,-5.8);blk(-10,-5.8,3.05,1.2);put('mkIsland',-4.4,-5.8);blk(-4.4,-5.8,3.05,1.2);F.set(5.6,-6,'w').p('pwShelf',0,.32);blk(5.28,-6,.65,2.5);F.set(1.6,-8.8,'s').p('pwShelf',0,.32);blk(1.6,-8.5,2.5,.65);use('ftkp','The pot sink',-10,-5.8,-10,-4.8,3,1.1,1.2);
  stalls(F,blk,[6.4,7.9,9.4],-8.8,'s');F.sink(5.6,-5,'e');F.sink(5.6,-3.6,'e');F.towel(10.2,-5,'w');stalls(F,blk,[11.05,12.5,13.95],-8.8,'s');F.sink(14.8,-5,'w');F.sink(14.8,-3.6,'w');F.towel(10.2,-5,'e');
  return done(F,R,op,{name:'fortmess',title:'The mess hall',spawn:[0,7.3,0],door:[0,8.7,0,0,-.9],pass:3});}
// ---------------------------------------------------------------- the armoury
export function fortArmouryPlan(){const H=3.6,C='#c9c4b2',R=[r('front','The armory',-9.8,1.6,9.8,6.8,'sealed',C,{lamp:26,dado:OD,rail:OK}),r('vault','The rack room',-9.8,-6.8,3,1.6,'sealed','#b7b5a6',{lamp:26}),r('shop','The armorer’s bench',3,-6.8,9.8,1.6,'sealed','#b7b5a6',{lamp:20})],
  F=new Post(R,H),{put,blk,use,art}=kit(F),op=[['D',0,6.8,2.2],['w',-4.6,1.6,3.3,1.35,2.6],['d',1.2,1.6,1.1],['d',6.4,1.6,1.1],['d',3,-.6,1],...[-6.4,-3.9,3.9,6.4].map(x=>['w',x,6.8,.8,2.2,3.2]),['w',-9.8,-3,.8,2.2,3.2],['w',9.8,-3,.8,2.2,3.2]];
  put('scCounter',-4.6,2.08,0);blk(-4.6,2.08,3.5,.82);use('ftissue','The issue counter',-4.6,2.08,-4.6,3.2,3.5,.8,1.4);F.set(-9.8,4.2,'e').p('pwRow',0,.32);blk(-9.45,4.2,.6,2.9);F.set(9.8,4.2,'w').p('pdBoard',0,.05,0,1.2);F.set(3.8,1.6,'s').p('pdNotice',0,.03,0,1.25);F.set(-7.8,1.6,'s').p('pdMap',0,.03,0,1.2);
  // the racks, a painted lane between them
  for(const x of [-7.9,-6,-4.1,-2.2]){F.set(x,-6.8,'s').p('ftRack',0,.17);blk(x,-6.62,1.6,.36);}for(const z of [-4.4,-2.5])F.set(-9.8,z,'e').p('ftRack',0,.17);blk(-9.62,-3.45,.36,3.6);use('ftrack','The rifle racks',-5,-6.6,-5,-5.4,7,.4,1.5);
  for(const x of [-6.4,-3.3]){put('ftRack',x,-2.73,PI);put('ftRack',x,-2.4,0);blk(x,-2.56,1.6,.7);}F.set(.6,-6.8,'s').p('pdGuns',0,.25);blk(.6,-6.55,1.65,.5);F.set(3,-4.4,'w').p('pwShelf',0,.31);blk(2.69,-4.4,.63,2.45);F.lines(-8.9,-5.9,2,-3.3);
  F.set(-9.8,.2,'e').p('pdShelf',0,.26);blk(-9.54,.2,.53,2.15);
  // the bench: he strips and cleans a rifle here
  F.set(9.8,-2.6,'w').p('pwBench',0,.46);blk(9.34,-2.6,.93,2.45);use('ftclean','The cleaning bench',9.3,-2.6,8.2,-2.6,.9,2.4,1.5);F.set(6.4,-6.8,'s').p('pwBench',0,.46);blk(6.4,-6.34,2.45,.93);put('pdLBench',6.2,-3.1);blk(6.2,-3.1,2.05,.35);F.set(3,-5,'e').p('pdFiles',0,.36);blk(3.36,-5,.72,.98);
  return done(F,R,op,{name:'fortarmoury',title:'The armory',spawn:[0,5.4,0],door:[0,6.7,0,0,-.9]});}
