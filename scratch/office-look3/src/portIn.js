// The insides of the port (owner's map: the Industrial District): The Anchor, the Dockworkers' Hall, the Empire Works car plant and Warehouse 7.
// Outsides: tools/city/works.py; furniture: tools/interiors/works_in.py (pw…); the work done here: shifts.js. The front is +z in every plan.
// Checked by test-venues.mjs; played by test-port-in.mjs.
import {walls} from './neighborPlans.js';import {ClubFloor} from './clubIn.js';import {kit} from './dionIn.js';
const PI=Math.PI,E=PI/2,YEL='#d8a319',WHT='#d9dad6';
const r=(id,name,x0,z0,x1,z1,floor,wall,o={})=>({id,name,x0,z0,x1,z1,floor,wall,trim:'#c9c6bd',crown:false,door:'#2b3a4a',...o});
class Hall extends ClubFloor{constructor(R,h){super(R);this.h=h;this.over=[];this.paint=[];}
  hang(k,x,z,d,yaw=0){this.over.push({key:k,x,z,y:-d,yaw});}
  // a painted walkway or box: its outline, w wide
  lines(x0,z0,x1,z1,c=YEL,w=.1){this.paint.push([x0,z0,x1,z0+w,c],[x0,z1-w,x1,z1,c],[x0,z0+w,x0+w,z1-w,c],[x1-w,z0+w,x1,z1-w,c]);}}
const done=(F,R,op,p)=>{const {walls:w,lost}=walls(R,op);for(const q of w)for(const o of q.open||[])if(p.head&&o.kind!=='window'&&o.w>2)o.h=p.head;
  return {cell:.25,floors:[{y:0,h:F.h,rooms:R,walls:w,stairs:[],items:F.items,over:F.over,paint:F.paint,blocks:F.blocks,uses:F.uses}],lost,...p};};
// ---------------------------------------------------------------- The Anchor: the corner bar
export function anchorPlan(){const H=3.9,BK='#6b3327',R=[
    r('bar','The Anchor',-6.5,-3.5,6.5,8,'walnut','#31473f',{lamp:26,lampColor:0xffd2a0,lights:false,coffer:'#2b1b12',trim:'#3a2417',finish:{style:'frames',fill:'#31473f',rail:'#3a2417',step:1.4}}),
    r('kit','The kitchen',-6.5,-8,-.5,-3.5,'publictile','#d9ddd6',{lamp:14}),r('wc1','Gents',-.5,-8,3,-3.5,'publictile','#5b7f86',{lamp:8}),r('wc2','Ladies',3,-8,6.5,-3.5,'publictile','#a8655c',{lamp:8})],
  F=new Hall(R,H),{put,blk,use,wall,art}=kit(F),op=[['D',1.9,8,2],['d',-5.5,-3.5,.95],['d',2.35,-3.5,.95],['d',5.1,-3.5,.95],['w',-2.9,8,4.4,.9,3.4],['w',-6.5,5.6,2.6,.9,3.4],['w',-3.2,-8,1.3,1.4,3.2]];
  // the bar with its back wall, eight stools
  F.set(-1.2,-3.5,'s').p('pwBackbar',0,.3);blk(-1.2,-3.15,6.1,.56);put('pwBar',-1.2,-1.65);blk(-1.2,-1.65,6.2,.9);use('pwbar','The bar',-1.2,-1.65,-1.2,-.55,6.1,.9,1.5);
  for(let i=0;i<8;i++){if(i===3||i===4)continue;put('xStool',-3.9+i*.77,-.8,PI);blk(-3.9+i*.77,-.8,.44,.44);}
  for(const x of [-3.6,-1.2,1.2])F.hang('pwLamp',x,-1.5,1.3);
  // booths down the side wall under their own lamps
  [.75,3.4,6.05].forEach((z,i)=>{F.set(6.5,z,'w').p('pwBooth',0,.72);blk(5.72,z,1.48,2.44);F.hang('pwLamp',5.72,z,1.75);if(i<2)F.set(6.5,z,'w').p(i?'unPaint3':'unPaint1',0,.1,0,1.75);});
  use('pwbooth','A booth',5.7,3.4,4.7,3.4,1.4,2.4,1.3);use('pwbooth','A booth',5.7,.75,4.7,.75,1.4,2.4,1.3);
  // pool, darts, the jukebox, two cable-drum tables
  put('dnPool',-3.7,5.5);blk(-3.7,5.5,3.25,1.6);use('dnpool','Pool table',-3.7,5.5,-3.7,4.3,3.2,1.6,1);F.hang('pwLamp',-4.5,5.5,2.1);F.hang('pwLamp',-2.9,5.5,2.1);
  F.set(-6.5,.4,'e').p('pwDarts',0,.13,0,1.42);use('pwdarts','The dartboard',-6.4,.4,-4.4,.4,.3,1.2,2.2,1.3);
  F.set(-6.5,2.5,'e').p('pwJuke',0,.37);blk(-6.05,2.5,.8,.9);use('pwjuke','The jukebox',-6,2.5,-5.1,2.5,.7,.85,1.55);
  for(const [x,z,t] of [[.4,2.7,0],[2.9,1.2,1],[2.2,4.6,2.2]]){put('pwHigh',x,z,t);blk(x,z,1.5,1.5);}use('pwhigh','A standing table',.4,2.7,.4,1.6,1.1,1.1,1.3);
  F.set(3.9,8,'n').p('pwAnchor',0,.12,0,1.35);F.set(-6.5,-1.7,'e').p('xTV',0,.09,0,1.7);use('tv','The match',-6.4,-1.7,-5.2,-1.7,.3,1.9,2.8,1.5);
  // the kitchen and the washrooms
  F.kitchen(-3.1,-8,'s','fhsdbcb',{style:'k'});put('mkIsland',-3.1,-5.45,0);blk(-3.1,-5.45,3.1,1.25);
  F.toilet(.4,-8,'s');F.toilet(1.7,-8,'s');F.sink(-.5,-5.2,'e');F.towel(3,-5.1,'w');F.toilet(4,-8,'s');F.toilet(5.4,-8,'s');F.sink(6.5,-5.2,'w');F.towel(3,-5.1,'e');
  return done(F,R,op,{name:'anchor',title:'The Anchor',spawn:[1.9,6.8,0],door:[1.9,7.9,0,0,-.9]});}
// ---------------------------------------------------------------- the Dockworkers' Hall: hiring in front, the union's meeting room behind
export function dockhallPlan(){const H=4.1,W='#c8c2ae',N='#26405e',R=[
    r('hire','The hiring hall',-7.5,1,7.5,8,'station',W,{lamp:26,dado:N,rail:'#1a2c42'}),r('meet',"Local 214's meeting room",-7.5,-8,3,1,'oak','#b9b39c',{lamp:26,dado:N,rail:'#1a2c42'}),
    r('lock','Locker room',3,-4,7.5,1,'station',W,{lamp:12}),r('wc1','Gents',3,-8,5.25,-4,'publictile','#c3ccc6',{lamp:8}),r('wc2','Ladies',5.25,-8,7.5,-4,'publictile','#d6c6bd',{lamp:8})],
  F=new Hall(R,H),{put,blk,use,art,pot}=kit(F),op=[['D',-3.3,8,2.4],['a',-4.7,1,2.2],['d',3,.2,.95],['d',4.4,-4,.95],['d',6.4,-4,.95],['w',.4,8,2,.9,3.4],['w',4.4,8,2,.9,3.4],['w',-1.6,-8,1.3,1.4,3.2],['w',-6,-8,1.3,1.4,3.2]];
  F.set(4.4,1,'s').p('pwHire',0,.36);blk(4.4,1.36,4.3,.74);use('pwhire','The hiring window',4.4,1.4,4.4,2.6,4.2,.7,2.9);
  F.set(.45,1,'s').p('pwClock',0,.12,0,1);use('pwclock','The time clock',.45,1.1,.45,2.3,1.7,.3,2,.95);
  F.set(7.5,5.4,'w').p('pwShifts',0,.07,0,.85);use('pwboard','The shift board',7.4,5.4,6,5.4,.3,3.1,2.7,.8);
  F.set(-7.5,4.6,'e').p('pwVests',0,.18,0,1);use('pwvest','Vests and hats',-7.3,4.6,-6.4,4.6,.4,2.4,2.1,.9);
  for(const z of [4.7,6]){put('pwRow',2.5,z,PI);blk(2.5,z,2.9,.56);}use('pwwait','The chairs',2.5,4.7,2.5,3.8,2.8,.55,.95);put('pplant2',-6.9,7.4);blk(-6.9,7.4,.6,.6);put('pplant2',6.9,7.5);blk(6.9,7.5,.6,.6);
  art('unPaint1',-1.6,8,'n',1.5);art('unPaint2',-7.5,2.2,'e',1.55);
  // the meeting room
  F.set(-3.7,-8,'s').p('pwBanner',0,.07,0,1.75);put('pwLectern',-3.7,-6.1);blk(-3.7,-6.1,.75,.55);use('pwspeak','The lectern',-3.7,-6.1,-3.7,-7,.75,.5,1.5);
  for(const z of [-3.9,-2.75,-1.6])for(const x of [-5.75,-1.15]){put('pwRow',x,z,PI);blk(x,z,2.9,.56);}use('pwmeet','A seat at the meeting',-1.15,-3.9,-1.15,-4.75,2.8,.55,.95);
  F.set(3,-5.8,'w').p('pwAnchor',0,.12,0,1.4);art('unPaint3',-7.5,-3,'e',1.6);art('unPaint4',-7.5,-5.6,'e',1.6);art('unPaint1',3,-2.6,'w',1.6);art('unPaint2',.6,1,'n',1.6);
  F.set(7.5,-1.5,'w').p('pwLockers',-.8,.29);F.set(7.5,-1.5,'w').p('pwLockers',.8,.29);blk(7.16,-1.5,.66,3.25);use('pwlocker','Your locker',7.2,-1.5,6.2,-1.5,.6,3.2,1.9);put('ciBench',5.2,-1.6,E);blk(5.2,-1.6,.5,1.75);
  F.toilet(3.65,-8,'s');F.sink(5.25,-6.2,'w');F.toilet(6.85,-8,'s');F.sink(5.25,-6.2,'e');
  return done(F,R,op,{name:'dockhall',title:"The Dockworkers' Hall",spawn:[-3.3,6.8,0],door:[-3.3,7.9,0,0,-.9]});}
// ---------------------------------------------------------------- Empire Works: the car plant
export const LINE={z:-3,x0:-21,x1:21,step:6,y:.26};
export function worksPlan(){const H=8.4,W='#b9bcb8',O={lamp:14,ch:3.4,trim:'#8b8f8e'},R=[
    r('main','The assembly hall',-29,-20,29,11,'sealed',W,{lamp:60,lampColor:0xf3f3ea,lights:false,dado:'#3c5a5a',rail:'#2a3f40'}),
    r('lobby','Empire Works',-9,11,9,20,'terrazzo','#d8d5cb',{lamp:26,ch:4.4}),r('office',"The plant manager's office",9,11,17,20,'navycarpet','#c9c4b6',O),r('eat','The canteen',17,11,29,20,'station','#d5cdb4',{...O,lamp:20}),
    r('lock','Locker room',-19,11,-9,20,'station','#c2c9c6',O),r('wc1','Gents',-24,11,-19,15.5,'publictile','#c3ccc6',{...O,lamp:8}),r('wc2','Ladies',-24,15.5,-19,20,'publictile','#d6c6bd',{...O,lamp:8}),r('aid','First aid',-29,11,-24,20,'clinic','#cdd8d2',O)],
  F=new Hall(R,H),{put,blk,use,art,pot}=kit(F),op=[['D',0,20,2.6],['a',0,11,3],['d',9,16,1],['d',19,11,1],['d',-9,15.5,1],['d',-14,11,1.1],['d',-19,13,.95],['d',-19,17.5,.95],['d',-26.5,11,1],
    ['w',-5.6,20,3,.5,3.6],['w',5.6,20,3,.5,3.6],['w',13,20,3.4,.9,2.9],['w',20.5,20,3,.9,2.9],['w',25.6,20,3,.9,2.9],['w',-14,20,3.4,1.5,2.9],['w',-26.5,20,2.4,1.5,2.9]];
  for(const x of [-24,-16,-8,8,16,24])op.push(['w',x,-20,4.4,3.6,7.4]);for(const z of [-14,-5,4])op.push(['w',29,z,4.4,3.6,7.4]);
  // the line down the middle: three bodies being welded, the engine going in, paint, then trim and inspection
  for(let x=LINE.x0+3;x<LINE.x1;x+=6)put('pwLine',x,LINE.z);blk(0,LINE.z,42,3.3);
  for(const [x,s] of [[-18,1],[-18,-1],[-12,1],[-12,-1]]){const z=LINE.z+s*2.75;blk(x,z+s*.25,1.6,1.7);}
  for(const x of [-15,-9.2])for(const s of [1,-1]){put('pwGuard',x,LINE.z+s*4.35,s>0?0:PI);blk(x,LINE.z+s*4.35,2.05,.2);}put('pwGatein',-24,LINE.z);blk(-24,LINE.z,5.5,3.8);put('pwGateout',24,LINE.z);blk(24,LINE.z,5.5,3.8);
  put('pwHoist',-3,LINE.z);for(const s of [1,-1])blk(-3,LINE.z+s*2.6,1.55,.35);use('pwengine','The engine hoist',-3,LINE.z+1.8,-3,LINE.z+3.7,1.6,1.6,3.6);
  put('pwPaint',6,LINE.z);for(const s of [1,-1])blk(6,LINE.z+s*1.8,6.1,.3);
  put('pwConsole',-14.2,3.4);blk(-14.2,3.4,1.6,.75);use('pwweld','The weld cell',-14.2,3.4,-14.2,4.5,1.6,.7,1.6);use('pwinspect','The end of the line',18,LINE.z+1.2,18,LINE.z+2.6,4.6,1,1.9);
  put('pwConsole',11.6,1.6,PI);blk(11.6,1.6,1.6,.75);
  // the press shop and the coils along the back
  for(const x of [-15.5,-9.3]){put('pwPress',x,-17.9);blk(x-.35,-17.9,4.5,2.7);}use('pwpress','The stamping press',-9.3,-17.5,-9.3,-15.8,3.2,2.2,3);put('pwCoils',-22,-17.6);put('pwCoils',-25.6,-17.6);blk(-23.8,-17.6,6.6,1.4);put('pwPallet',-26.6,-13.8,.05);blk(-26.6,-13.8,1.25,1.05);
  // engines dressed at benches, parts in their bins
  for(const x of [-3.6,-.9,1.8]){F.set(x,-20,'s').p('pwBench',0,.46);blk(x,-19.4,2.5,1);}use('pwbench','A fitter\'s bench',-.9,-19.4,-.9,-18.1,2.4,.9,2.1);for(const x of [-2.4,.2,2.8]){put('pwEngine',x,-15.9,.4);blk(x,-15.9,1,1.25);}
  for(const x of [7,9.1,11.2,13.3,15.4,17.5]){F.set(x,-20,'s').p('pwBins',0,.27);blk(x,-19.6,2.05,.56);}use('pwbins','The parts bins',11.2,-19.6,11.2,-18.4,8,.55,2.2);
  for(const x of [8,10.1,14.4,16.5]){put('pwBins',x,-14.2);put('pwBins',x,-14.75,PI);blk(x,-14.48,2.05,1.1);}put('pwCart',12.3,-16.6,.5);blk(12.3,-16.6,1.05,1.15);
  // the loading door in the west wall, a forklift coming in from it
  F.set(-29,3.4,'e').p('pwDock',0,.93);blk(-28.75,3.4,.4,4.2);put('pwFork',-24.4,3.2,E*.94);blk(-24.4,3.2,3.4,1.5);for(const [x,z] of [[-27.6,7.6],[-26.2,7.6],[-27.6,8.9]]){put('pwPallet',x,z);blk(x,z,1.2,1);}
  // two finished cars waiting by the doors, columns, trusses, lamps
  for(const [x,t] of [[24.6,.25],[24.6,.25]].slice(0,1)){put('pwCar',x,-8.1,t);blk(x,-8.1,3,4.9);}put('pwCar',24.6,3.2,.15);blk(24.6,3.2,2.7,4.9);
  for(const x of [-19.4,-6.4,6.4,19.4]){for(const z of [6.6,-11.2]){put('pwColumn',x,z);blk(x,z,.55,.65);}}
  for(const z of [-17,-11.2,-5.4,.6,6.6])for(let i=0;i<6;i++)F.hang('pwTruss',-24.15+i*9.66,z,.95);
  for(const x of [-24,-14.4,-4.8,4.8,14.4,24])for(const z of [-14.2,-3,3.8])if(!(x===4.8&&z===-3))F.hang('pwHighbay',x,z,1.6+(z===-3?0:.3));
  // painted ways
  F.lines(-22.6,7.6,28.4,9.8,WHT);F.lines(-22.6,-10.2,22.6,-8.4,WHT);F.lines(22.2,-11,27.2,-5.3);F.lines(22.4,.3,26.9,6.1);F.lines(-28.4,6.6,-25,9.8);
  F.set(-11.3,11,'n').p('pwClock',0,.12,0,1);use('pwclock','The time clock',-11.3,10.9,-11.3,9.7,1.7,.3,2,.95);F.set(-17.2,11,'n').p('pwVests',0,.18,0,1);use('pwvest','Vests and hats',-17.2,10.8,-17.2,9.9,2.4,.4,2.1,.9);
  // the lobby: the car they build, the desk
  put('ciRug',-4.6,15.6,E,0,{w:5.6});put('pwCar',-4.6,15.6,.5);blk(-4.6,15.6,3.6,5);use('pwshow','The car they build',-4.6,15.6,-1.9,15.6,2.4,4.6,1.4);put('ciDesk',5.4,14,-E);blk(5.4,14,.86,2.75);put('officechair',6.6,14,-E);blk(6.6,14,.7,.7);use('pwdesk','Reception',5.4,14,4.1,14,.9,2.7,1.4);
  pot(8.3,19.3,'calathea',.42);pot(-8.3,19.3,'calathea',.42);pot(8.3,11.75,'calathea',.42);art('unPaint2',-9,18.4,'e',1.5);art('unPaint3',9,18.6,'w',1.5);
  // the manager's office, the canteen, the lockers, first aid
  F.desk(13,11,'s',{});F.books(17,17,'w',2);put('ciRug',12.6,16.6,E);for(const z of [15.8,17.4]){put('ciWing',10.6,z,E);blk(10.6,z,1,1);}use('mlread','Armchair',10.6,17.4,11.8,17.4,.95,.95,1.15);pot(16.4,19.4,'calathea',.42);
  F.kitchen(29,14,'w','fsdbcb',{style:'x'});for(const [x,z] of [[19.8,17.6],[24.2,17.6],[23,13.6]])F.dining(x,z,'x',{pend:false});use('pwlunch','The canteen',24.2,17.6,24.2,16.3,2.8,1.6,1);
  for(const x of [-17.6,-16,-12,-10.4])F.set(x,20,'n').p('pwLockers',0,.29);blk(-16.8,19.66,3.3,.66);blk(-11.2,19.66,3.3,.66);use('pwlocker','Your locker',-11.2,19.6,-11.2,18.7,3.2,.6,1.9);for(const x of [-16.4,-11.6]){put('ciBench',x,17.2);blk(x,17.2,1.75,.5);}F.shower(-17.6,11,'s');F.shower(-16.1,11,'s');
  F.toilet(-23.3,11,'s');F.toilet(-22,11,'s');F.sink(-24,14,'e');F.toilet(-23.3,20,'n');F.toilet(-22,20,'n');F.sink(-24,16.7,'e');
  F.sink(-29,13.4,'e');F.desk(-26.6,20,'n',{});put('ciBench',-28.4,16.4,E);blk(-28.5,16.4,.5,1.8);use('pwaid','First aid',-28.5,16.4,-27.4,16.4,.5,1.7,.9);
  return done(F,R,op,{name:'works',title:'Empire Works',spawn:[0,18.4,0],door:[0,19.9,0,0,-.9],head:3,moves:lineMoves});}
// ---------------------------------------------------------------- Warehouse 7
export function warePlan(){const H=8.6,W='#b7bcc0',O={lamp:14,ch:3.4,trim:'#8b8f8e'},R=[
    r('hall','Warehouse 7',-29,-21,29,11,'sealed',W,{g:'h',lamp:60,lampColor:0xf3f3ea,lights:false,dado:'#2d4a6b',rail:'#c98a1c'}),r('docks','The loading bay',-29,11,11,21,'sealed',W,{g:'h',lamp:44,lampColor:0xf3f3ea,lights:false,dado:'#2d4a6b',rail:'#c98a1c'}),
    r('entry','Warehouse 7',11,11,21,21,'station','#cfd2cf',{...O,lamp:20,ch:3.8}),r('eat','The break room',21,15.5,29,21,'station','#d5cdb4',O),r('wc1','Gents',21,11,25,15.5,'publictile','#c3ccc6',{...O,lamp:8}),r('wc2','Ladies',25,11,29,15.5,'publictile','#d6c6bd',{...O,lamp:8})],
  F=new Hall(R,H),{put,blk,use,art,pot}=kit(F),op=[['D',17.4,21,2.4],['a',14,11,2.2],['d',21,17,1],['d',23.4,15.5,.95],['d',27,15.5,.95],['w',13,21,1.8,.9,2.9],['w',25,21,3.4,.9,2.9]];
  for(const x of [-24,-12,0,12,24])op.push(['w',x,-21,4.4,5.2,7.8]);
  // the racking: against the back wall, then two double rows
  let n=0;const bay=(x,z,y)=>put(n++%3?'pwRackb':'pwRacka',x,z,y);
  for(let i=0;i<10;i++){const x=-26.4+i*2.84;bay(x,-20.25,0);for(const z of [-14,-7.2]){bay(x,z+.6,0);bay(x,z-.6,PI);}}
  blk(-13.62,-20.25,28.6,1.2);for(const z of [-14,-7.2])blk(-13.62,z,28.6,2.35);use('pwrack','The racking',-13.6,-6.6,-13.6,-5.2,6,1.2,3);
  // the picking shelves
  for(let i=0;i<5;i++){const x=6.4+i*2.42;F.set(x,-21,'s').p('pwShelf',0,.32);for(const z of [-16.6,-12]){put('pwShelf',x,z+.32);put('pwShelf',x,z-.32,PI);}}blk(11.24,-20.55,12.2,.7);for(const z of [-16.6,-12])blk(11.24,z,12.2,1.3);
  use('pwpick','The picking shelves',11.24,-11.7,11.24,-10.7,12,.7,2.2);use('pwpick','The picking shelves',11.24,-16.3,11.24,-15.2,12,.7,2.2);put('pwCart',9,-9.9,E*.9);blk(9,-9.9,1.25,.8);put('pwCart',14.6,-14.5,-E);blk(14.6,-14.5,1.2,.7);
  // the packing line: a belt with its benches, running out toward the docks
  for(let i=0;i<5;i++)put('pwBelt',6.4+i*4.02,-6.6);blk(14.44,-6.6,20.3,.85);for(const x of [6.6,11,15.4,19.8]){put('pwPack',x,-5.35);blk(x,-5.35,2.25,.95);}use('pwpack','A packing bench',11,-5.3,11,-4.2,2.2,.9,2);use('pwpack','A packing bench',15.4,-5.3,15.4,-4.2,2.2,.9,2);
  // dispatch: pallets in painted boxes, two forklifts, the six doors
  for(let k=0;k<6;k++){const x=-24.5+6.2*k;F.set(x,21,'n').p('pwDock',0,.93);blk(x,20.75,4.2,.45);F.lines(x-1.9,11.4,x+1.9,16.6);for(const [a,b] of [[-.7,12.4],[.7,12.4],[-.7,13.6],[.7,13.6]])if((k*3+a*10+b*7)%5>1.2){put('pwPallet',x+a,b,k%2?PI:0);blk(x+a,b,1.22,1.02);}}
  use('pwload','Dock 6',6.5,20.2,6.5,18.6,2.9,.6,3.2);use('pwload','Dock 5',.3,20.2,.3,18.6,2.9,.6,3.2);put('pwFork',3.4,8.2,E*.8);blk(3.4,8.2,3.3,1.9);use('pwfork','The forklift',3.4,8.2,3.6,6.6,3,1.6,2.3);put('pwFork',-17,2.4,-E);blk(-17,2.4,3.45,1.35);
  for(const [x,z] of [[24.4,-15],[25.8,-15],[24.4,-13.7],[25.8,-13.7],[27.4,-3],[27.4,-1.6],[27.4,-.2]]){put('pwPallet',x,z);blk(x,z,1.22,1.02);}F.lines(23.4,-15.8,26.8,-12.9);F.lines(-28.4,-3.8,28.4,-1.4,WHT);F.lines(-28.4,4.2,28.4,6,WHT);
  for(const x of [-19.4,-6.4,6.4,19.4]){put('pwColumn',x,.8);blk(x,.8,.55,.65);}for(const x of [-21.4,-9,3.4]){put('pwColumn',x,11.2);blk(x,11.2,.55,.65);}
  for(const z of [-17.4,-10.6,-4.4,.8,6])for(let i=0;i<6;i++)F.hang('pwTruss',-24.15+i*9.66,z,.95);for(let i=0;i<4;i++)F.hang('pwTruss',-24.15+i*9.66,15,.95);
  for(const x of [-24,-14.4,-4.8,4.8,14.4,24])for(const z of [-17.2,-10.6,-2.6,5])F.hang('pwHighbay',x,z,1.7);for(const x of [-24,-14.4,-4.8,4.8])F.hang('pwHighbay',x,17,1.7);
  // the way in: the time clock, vests, lockers, the shift desk
  F.set(11,17,'e').p('pwClock',0,.12,0,1);use('pwclock','The time clock',11.1,17,12.3,17,.3,1.7,2,.95);F.set(11,13.6,'e').p('pwVests',0,.18,0,1);use('pwvest','Vests and hats',11.2,13.6,12.1,13.6,.4,2.4,2.1,.9);
  for(const x of [17.2,18.8,20.3].slice(0,2))F.set(x,11,'s').p('pwLockers',0,.29);blk(18,11.34,3.25,.66);use('pwlocker','Your locker',18,11.4,18,12.4,3.2,.6,1.9);put('ciDesk',19.2,19.2,-E);blk(19.2,19.2,.86,2.75);use('pwforeman','The shift office',19.2,19.2,18,18.6,.9,2.7,1.4);pot(20.28,12,'calathea',.42);
  F.kitchen(29,18.2,'w','fsdb',{style:'x'});F.dining(24.6,18.6,'x',{pend:false});use('pwlunch','The break room',24.6,18.6,24.6,17.3,2.8,1.6,1);F.toilet(21.8,11,'s');F.toilet(23.2,11,'s');F.sink(25,13.6,'w');F.toilet(26.8,11,'s');F.toilet(28.2,11,'s');F.sink(25,13.6,'e');
  return done(F,R,op,{name:'ware7',title:'Warehouse 7',spawn:[17.4,19.6,0],door:[17.4,20.9,0,0,-.9]});}
// ---------------------------------------------------------------- what moves in the plant: every 14 s the line steps on one place (6 m in 4 s); while it stands, the robots weld.
// A body goes into the paint tunnel in bare steel and comes out painted; both ends of its run are inside a booth. Pure: where body i is at time t, and whether the line stands.
const PAINT=[null,'#8d1f26','#274b86','#1b1c1f',null,'#24503c','#9a9da1','#d9a93a'];
export const BEAT=14,GO=4,BODIES=8;
export function lineAt(t,i){const k=Math.floor(t/BEAT),u=Math.min(1,(t-k*BEAT)/GO),s=u*u*(3-2*u),n=(i+k)%BODIES,x=LINE.x0-3+(n+s)*LINE.step;return {x,painted:x>=6,still:u>=1};}
function lineMoves(home,X,Z,stand){const F=home.floors[0].furniture,y=home.floors[0].y,B=[],R=[],Q=PI/2;let t=GO+1;
  for(let i=0;i<BODIES;i++){const a=lineAt(t,i);B.push([stand(F,'pwShell',X(a.x),y+LINE.y,Z(LINE.z),0),stand(F,'pwPainted',X(a.x),y+LINE.y,Z(LINE.z),0)]);B[i][1].dye(PAINT[i%PAINT.length]);}
  for(const [x,s] of [[-18,1],[-18,-1],[-12,1],[-12,-1]])R.push({r:stand(F,'pwRobot',X(x),y,Z(LINE.z+s*2.75),s>0?PI:0),x,s,yaw:s>0?PI:0});
  home.sparks={list:R.map(q=>({x:X(q.x),y:y+1.5,z:Z(LINE.z+q.s*1.35)})),on:false,t:0};
  return dt=>{t+=Math.min(dt,.1);let still=false;for(let i=0;i<BODIES;i++){const a=lineAt(t,i);still=a.still;B[i].forEach((r,k)=>{r.move(X(a.x),y+LINE.y,Z(LINE.z),0);if(r.o)r.o.visible=(k===1)===a.painted;});}
    R.forEach((q,i)=>{const w=still?Math.sin(t*.9+i*1.7)*.22:.42*(i%2?1:-1);q.a=(q.a||0)+(w-(q.a||0))*Math.min(1,dt*2.2);q.r.move(X(q.x),y,Z(LINE.z+q.s*2.75),q.yaw+q.a);});
    const S=home.sparks;S.on=still&&Math.sin(t*2.1)>-.2;S.t=t;};}
