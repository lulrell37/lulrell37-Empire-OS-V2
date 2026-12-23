// S.T.E.P.H.A.N.I.E.'s laboratory, under the house (REQUESTS "STEPHANIE'S HOUSE: REDO FROM SCRATCH"; owner, 2026-12-22: "big lab with different rooms
// testing area, work station, debriefing changing area, shower, food court. the clones, spock and alien should have bedrooms in the lab… the clones are like
// the powerpuff girls, one likes blue the other likes green, that should show in their bedrooms"). The hidden elevator (stephIn.js) is the only way in.
// Plan as data like the other homes, so test-lab-in.mjs proves every room and piece can be walked to. Metres; the elevator is at +z.
import {robe} from './stephIn.js';
import {walls,Floor} from './neighborPlans.js';
import {kit} from './dionIn.js';
const PI=Math.PI,E=PI/2;
export const LAB_H=4.7;
export function labPlan(){const F=new Floor(0,[30,-20,20]);
  const W='#d9dde3',D='#3a3f4a',o={trim:'#aab0ba',crown:false,door:'#c4cad3'},r=(id,name,x0,z0,x1,z1,floor,wall,e={})=>({id,name,x0,z0,x1,z1,floor,wall,...o,trim:e.trim||wall,...e});
  const panel=(fill='#eceff3',low='#d5dae2',e={})=>({style:'flush',fill,low,step:1.5,...e});
  const rooms=[r('atrium','The core',-10,-9,10,11,'labresin',W,{lamp:26,lampColor:0xffc4e0,finish:panel()}),r('lobby','The elevator lobby',-4,11,4,20,'labresin',W,{lamp:12,lampColor:0xffd0e6,finish:panel()}),
    r('change','The changing area',-17,11,-4,20,'publicporcelain','#cfd8dc',{lamp:14}),r('wet','The showers',-30,11,-17,20,'publictile','#dfe7ea',{lamp:14,finish:{style:'tile',mat:'bathtile',tile:1.2,y1:2.6,tint:'#b9d3dc'}}),
    r('brief','The debriefing room',4,11,16,20,'navycarpet','#30343f',{lamp:12,lampColor:0xcfe4ff,trim:'#23262e'}),r('food','The food court',16,11,30,20,'foodtile','#e8dccb',{lamp:18,lampColor:0xfff0d6}),
    r('work','The work station',-30,1,-10,11,'labresin',W,{lamp:22,finish:panel('#e3e7ed','#c9d0da')}),r('sci','The science lab',-30,-9,-10,1,'clinic',W,{lamp:20,finish:panel('#e4ecec','#c6d5d6')}),
    r('test','The testing area',10,-4,30,11,'labdark',D,{lamp:22,lampColor:0xe8f2ff,trim:'#2b2f38',finish:panel('#3a4250','#2c333f',{line:'#ff86b8'})}),r('ctrl','The control room',10,-9,30,-4,'labresin',D,{lamp:12,lampColor:0xbfe0ff,trim:'#2b2f38',finish:panel('#3a4250','#2c333f')}),
    r('cor','The bedroom corridor',-30,-11.4,30,-9,'labresin',W,{lamp:16,finish:panel()}),
    r('blue',"Blue's bedroom",-30,-20,-21,-11.4,'carpetw','#a9cdf2',{lamp:13,lampColor:0xdcecff,trim:'#f3f7fc'}),r('green',"Green's bedroom",-21,-20,-12,-11.4,'carpetw','#b2dcae',{lamp:13,lampColor:0xe2ffe0,trim:'#f4fbf3'}),
    r('common','The common room',-12,-20,12,-11.4,'oak','#dcd7d0',{lamp:20}),r('alien',"The alien's room",12,-20,21,-11.4,'sealed','#31473c',{lamp:11,lampColor:0xa6ffc0,trim:'#22332b'}),r('spock',"Spock's quarters",21,-20,30,-11.4,'vulcanrug','#7a5348',{lamp:12,lampColor:0xffc890,trim:'#4d342e',finish:panel('#8a6152','#5f4038',{line:'#ffb070'})})];
  const op=[['p',0,11,4],['a',-4,15.4,2],['a',-17,15.4,2.4],['a',4,14,2],['p',10,8.6,3],['p',10,-1,3],['a',22,11,3],['p',-10,6,4],['p',-10,-4,4],['a',-20,1,3],['p',20,-4,4],['p',-6,-9,3],['p',6,-9,3],
    ['d',-25.5,-11.4,1.1],['d',-16.5,-11.4,1.1],['p',0,-11.4,5],['d',16.5,-11.4,1.1],['d',25.5,-11.4,1.1]];
  const {put,blk,use,wall,art,pot}=kit(F);
  // ---- the elevator; a desk where you sign in; lockers for visitors
  put('stLift',0,18.4,PI);use('stlift','The elevator up',0,18.4,0,16.6,1.9,1.9,2.6);blk(0,18.6,2.1,2.0);wall('unSettle',-4,18.6-6,'e',1.96,.6);wall('mlTech',4,17.6,'w',2.4,.6);pot(3.3,12);pot(-3.3,19.3);
  // ---- the core
  put('stCore',0,.6);blk(0,.6,4.9,4.9);use('stcore','The core and its pink button',0,2.7,0,4.0,1.3,.8,1.4);for(const [x,z] of [[-7.6,-7],[7.6,-7],[-7.6,9],[7.6,9]]){put('stTank',x,z);blk(x,z,1.5,1.5);}use('sttank','A growing tank',-7.6,9,-6.3,8,1.5,1.5,2.7);
  put('stHolo',5.6,3.4);blk(5.6,3.4,1.9,1.9);use('stholo','The hologram table',5.6,3.4,5.6,5,1.8,1.8,1.6);wall('stServer',-2.7,-9,'s',2.6,.9);wall('stServer',0,-9,'s',2.6,.9);wall('stServer',2.7,-9,'s',2.6,.9).use('stserver','The lab computers',0,.45,0,1.6,[-1.25,0,1.25,.9],0,2.3);
  // ---- the work station: four building stations in a row, parts and cloth behind
  for(const [i,x] of [-27.6,-22.8,-18,-13.2].entries()){put('stStation',x,9.7,PI);blk(x,9.55,3.35,2.5);use('ststation','Robot station '+(i+1),x,9.6,x,7.7,3.2,2.3,2.8);}
  wall('gChest',-28.6,1,'s',1.21,.6);wall('gPeg',-25.6,1,'s',2.44,.12,1.0,false);wall('gBench',-25.6,1,'s',2.42,.8).use('stbench','The workbench',0,.4,0,1.5,[-1.2,0,1.2,.8],0,1.3);wall('stDock',-16.4,1,'s',1.15,1);wall('stDock',-14.8,1,'s',1.15,1);wall('stDock',-13.2,1,'s',1.15,1).use('stdock','The charging docks',0,.5,0,1.7,[-.55,0,.55,1],0,2.4);wall('hsMedshelf',-30,4.4,'e',1.2,.5);wall('mlHomeShelf',-30,6.6,'e',2.44,.5);
  // ---- the science lab
  put('unDemoLab',-20,-4,0);blk(-20,-4,3.5,1.2);use('undemo','The demonstration bench',-20,-4,-20,-2.7,3.4,1.1,1.6);for(const x of [-28.1,-25.9])wall('unFume',x,-9,'s',1.82,.95).use('unfume','Fume cupboard',0,.45,0,1.6,[-.9,0,.9,.9],0,2.4);wall('scPeriodic',-22.2,-9,'s',2.03,.1,1.4,false);wall('pdLBench',-22.2,-9,'s',2,.8);wall('unSpecimens',-17.6,-9,'s',1.86,.5);wall('hsPharm',-14,-9,'s',3.46,.7);
  wall('pdLab',-30,-5.6,'e',2.4,.9);wall('unStill',-30,-2.6,'e',1.16,.8);put('stTank',-28.7,-.0);blk(-28.7,0,1.5,1.5);put('scLab',-25,-4,E);blk(-25,-4,1.2,2.5);use('undemo','The microscope bench',-25,-4,-23.7,-4,1.2,2.4,1.4);put('vscope',-25,-4.6,E,.92);put('chem',-25,-3.4,E,.92);put('stTank',-14.4,-3.4);blk(-14.4,-3.4,1.5,1.5);use('sttank','A growing tank',-14.4,-3.4,-15.8,-3,1.5,1.5,2.7);
  // ---- the testing area: two chambers, a scanner, a control row behind glass
  put('stChamber',25.8,3.6,-E);blk(25.6,3.6,4.7,6.2);use('stchamber','The test chamber',23.8,3.6,22.6,3.6,.7,2,1.4);put('stVr',15,8);blk(15,8,2.1,2.1);use('stvr','The movement rig',15,8,15,6.2,2,2,2.4);put('hsCT',15.4,2.2);blk(15.4,2.2,2.3,3.2);use('stscan','The body scanner',15.4,2.2,17.2,2.2,2.1,3,2);wall('mlWeights',12.4,11,'n',1.96,.7);put('dnTread',18.4,8.6,PI);blk(18.4,8.6,1.05,2.05);use('dntread','Treadmill',18.4,8.6,18.4,7,1,2,1.5);wall('hsVitals',17.6,11,'n',.58,.5);
  for(const x of [12.6,15.2])wall('hsControl',x,-9,'s',1.9,.9);wall('pdConsole',24.6,-9,'s',1.8,1);wall('pdConsole',27,-9,'s',1.8,1).use('stserver','The test controls',0,.5,0,1.7,[-.9,0,.9,1],0,1.7);wall('stServer',18.6,-9,'s',2.6,.9);wall('stServer',21.4,-9,'s',2.6,.9);
  // ---- the changing area, through the arch to the showers
  for(const x of [-15.6,-13.7,-11.8])wall('scLockers',x,20,'n',1.83,.5);use('stchange','The lockers',-13.7,19.7,-13.7,18.5,5.5,.6,1.9);for(const x of [-13.7,-9.2]){put('mlBench',x,16.6);blk(x,16.6,1.8,.5);}use('mlsit','Bench',-9.2,16.6,-9.2,15.5,1.8,.5,.7);wall('mlRack3',-9.2,20,'n',1.76,.6).use('stchange','The lab coats',0,.3,0,1.3,[-.85,0,.85,.6],0,1.8);wall('mlMirror',-6.8,20,'n',1.6,.12,0,false);wall('mlMirror',-5.6,20,'n',1.6,.12,0,false);wall('hsScrub',-8,11,'s',2.01,.7).use('sink','The wash basin',0,.35,0,1.4,[-1,0,1,.7],0,1.5);wall('mlHomeShelf',-12,11,'s',2.44,.5);
  put('stDecon',-18.6,15.4,E);blk(-18.6,14.2,1,.35);blk(-18.6,16.6,1,.35);use('stdecon','The clean-off arch',-18.6,15.4,-20.2,15.4,1,2.2,2.6);
  for(const x of [-28.8,-27.3,-25.8,-24.3,-22.8])F.shower(x,20,'n');for(const x of [-28.9,-27.5,-26.1])F.toilet(x,11,'s');for(const x of [-23.6,-21.8])F.sink(x,11,'s',true);F.towel(-30,15.0,'e');F.towel(-30,16.2,'e');put('mlBench',-25.6,15.6);blk(-25.6,15.6,1.8,.5);
  // ---- the debriefing room: the table of light, the board, a wall of what is known
  put('stScan',10,15.6);blk(10,15.6,3.9,1.7);use('stbrief','The debriefing table',10,15.6,10,13.7,3.8,1.6,1.2);for(const [x,z,y] of [[8.6,14.2,0],[11.4,14.2,0],[8.6,17,PI],[10,17,PI],[11.4,17,PI],[7.5,15.6,E],[12.5,15.6,-E]]){put('xOChair',x,z,y);blk(x,z,.6,.6);}
  wall('stMedia',10,20,'n',5.2,.5).use('tv','The big screen',0,.3,0,1.3,[-2.4,0,2.4,.5],0,2.7);wall('pdBoard',16,15.4,'w',2.2,.2,.9,false);wall('pdMap',4,17.8,'e',1.9,.1,1.1,false);wall('pdLectern',15,18.8,'w',.7,.6);wall('mcab',12.6,11,'s',2.4,.5);wall('kcoffee',12.6,11,'s',.4,.3,.68,false);use('coffee','Coffee',12.6,11.3,12.6,12.4,.6,.5,1.2);pot(4.8,11.8);pot(15.2,11.9,'fern');
  // ---- the food court: two counters, a cake case, tables, machines
  wall('mlFood3',18.8,20,'n',4.26,2.4).use('food','Golden Wok, lab branch',0,1.1,0,3.1,[-2.1,0,2.1,2.4],0,2.6);wall('mlFood4',23.6,20,'n',4.26,2.4).use('food','Sweet Court, lab branch',0,1.1,0,3.1,[-2.1,0,2.1,2.4],0,2.6);wall('pdVend',27.2,20,'n',.98,.85).use('food','Vending machine',0,.4,0,1.5,[-.5,0,.5,.8],0,2);wall('pdVend',28.6,20,'n',.98,.85);
  for(const [x,z] of [[18.6,13.6],[22.4,15],[26.6,13.4],[27,16.6]]){put('mlFtable',x,z);blk(x,z,1.7,1.7);}use('stsit','A table',22.4,15,22.4,13.6,1.6,1.6,1);wall('hsSinkcab',29.0-0,11,'s',1.84,.6);pot(17,11.9);pot(16.8,16.8,'pplant1');
  // ---- the common room: a big sofa, table football, books; where everyone down here meets
  wall('stMedia',-6,-20,'s',5.2,.5).use('tvgames','Games',0,.3,0,1.6,[-2.4,0,2.4,.55],0,2.7);put('dnRug',-6,-16.8);put('dnSofa',-6,-14.6,PI);blk(-6,-14.65,4.5,1.6);use('nap','The big sofa',-6,-14.6,-6,-16,4.4,1.5,1);put('dnCtable',-6.15,-17.1);blk(-5.95,-17.15,1.9,1.3);put('unFoos',2.6,-16.6);blk(2.6,-16.6,.95,1.6);use('unfoos','Table football',2.6,-16.6,1.5,-16.4,.9,1.5,1);
  F.nook(7.4,-14.6,{t:'rtable2'});F.kitchen(8.2,-20,'s','fsdchb',{style:'k'});wall('unBookwall',2.6,-20,'s',3.05,1.1);wall('mlArt2',-12,-15.6,'e',2.7,.08,1.4,false);pot(-11.2,-19.2);pot(-11.2,-12.2);pot(11.2,-12.2,'pplant1');put('chess',10.4,-16.6,0,.5);put('mctable1',10.4,-16.6,0,0,{h:.5});blk(10.4,-16.6,.8,.8);put('dnArcade',-.8,-19.3);blk(-.8,-19.4,.9,.9);use('dnarcade','Hilltop Hoops',-.8,-19.4,-.8,-18.2,.8,.9,1.9);
  // ---- the blue clone: hearts and bubbles, everything soft, a mirror with lights ("the pretty one")
  {const s=F.set(-25.5,-20,'s');s.p('stBedblue',0,1.12);s.b(-.85,0,.85,2.3);for(const q of [-1,1]){s.p('night',q*1.2,.32);s.p('alamp',q*1.2,.3,0,.58);s.b(q*.85,0,q*1.5,.55);}F.uses.push({use:'bed',label:"Blue's bed",x:-25.5,z:-18.8,go:[-24.0,-18.0],box:[-26.4,0,-19.9,-24.6,1.4,-17.6]});}
  wall('stNeonblue',-25.5,-20,'s',2.1,.06,2.3,false);put('stRugblue',-25.5,-15.7);wall('stVanity',-30,-17.4,'e',1.35,1.3).use('stvanity',"Blue's mirror",0,.3,0,1.6,[-.65,0,.65,.5],.4,1.7);robe(F,-30,-14.2,'e');wall('mlRack2',-21,-14.0,'w',1.76,.6).use('dnrack2',"Blue's clothes",0,.3,0,1.3,[-.85,0,.85,.6],0,1.8);put('ottoman',-27.4,-12.8);blk(-27.4,-12.8,.6,.6);wall('mlShoes',-21,-17.4,'w',2.6,.45);pot(-29.3,-12.1,'anthurium',.25);
  // ---- the green clone: stars and a bolt, a punch of a room; weights, a hoop, a desk ("the quiet one")
  {const s=F.set(-16.5,-20,'s');s.p('stBedgreen',0,1.12);s.b(-.85,0,.85,2.3);for(const q of [-1,1]){s.p('night',q*1.2,.32);s.p('alamp',q*1.2,.3,0,.58);s.b(q*.85,0,q*1.5,.55);}F.uses.push({use:'bed',label:"Green's bed",x:-16.5,z:-18.8,go:[-15.0,-18.0],box:[-17.4,0,-19.9,-15.6,1.4,-17.6]});}
  wall('stNeongreen',-16.5,-20,'s',1.9,.06,2.3,false);put('stRuggreen',-16.5,-15.7);wall('mlWeights',-21,-17.4,'e',1.96,.7).use('dnrack',"Green's weights",0,.35,0,1.5,[-.95,0,.95,.7],0,1.5);wall('dnBike',-21,-13.6,'e',.7,1.3).use('dntread',"Green's bike",0,.6,0,1.9,[-.35,0,.35,1.25],0,1.4);F.desk(-12,-13.6,'w',{k:'xDesk'});wall('xBooks',-12,-17.4,'w',1.24,.44);pot(-12.7,-19.4,'fern',.3);
  // ---- the alien: a pod to sleep in, tanks of home, dark walls
  put('stPod',16.5,-17.6);blk(16.5,-17.6,1.8,2.9);F.uses.push({use:'bed',label:"The alien's pod",x:16.5,z:-17.6,go:[18.0,-17.4],box:[15.7,0,-19,17.3,1.4,-16.2]});for(const [x,z] of [[13.1,-18.8],[19.9,-18.8],[13.1,-13.0]]){put('stTank',x,z);blk(x,z,1.5,1.5);}use('sttank','Plants from home',13.1,-13,14.4,-13.4,1.5,1.5,2.7);wall('unSpecimens',21,-16.2,'w',1.86,.5);for(const x of [14.9,18.1])pot(x,-19.3,'fern',.35);
  // ---- Spock: a hard bed, a flame to sit in front of, an instrument, a desk with nothing on it that isn't used
  put('stSpockbed',28.9,-17.8,-0);blk(28.9,-17.8,1.4,2.5);F.uses.push({use:'bed',label:"Spock's bed",x:28.9,z:-17.8,go:[27.6,-17.4],box:[28.3,0,-18.9,29.5,1,-16.7]});put('stFirebowl',23.4,-18.7);blk(23.4,-18.9,1.6,1.3);use('stmeditate','The flame',23.4,-18.7,23.4,-17,1.5,1.2,2);wall('unBookwall',21,-13.6,'e',3.05,1.1);F.desk(30,-13.9,'w',{k:'xDesk'});wall('unStill',26,-20,'s',1.16,.8);
  // a chart of the stars, planets turning over the middle of the floor, his telescope, a chessboard with a game half played, his robes
  put('unPlanets',25.5,-15.2,0,LAB_H-1.46,{w:2.8});put('rtable1',25.5,-15.3);put('chess',25.5,-15.3,.3,.74,{w:.42});put('xDChair',25.5,-14.4,PI);put('xDChair',25.5,-16.2);blk(25.5,-15.3,1.3,2.5);use('mlread','The chessboard',25.5,-15.3,24.1,-15.3,1,1,1.2);art('scPeriodic',30,-16,'w',1.5);art('unPoster1',21,-17.2,'e',1.5);robe(F,28.2,-11.4,'n');
  // ---- the corridor
  for(const x of [-21,21])art('mlArt3',x,-9,'n',1.4);use('stview','Down the corridor',-29.6,-10.2,-28.4,-10.2,.3,2,2);
  put('unPlanets',16.5,-14.2,0,1.9,{w:2.4});
  const q=walls(rooms,op),ws=q.walls;
  return {name:'steph-lab',title:"Stephanie's lab",cell:.25,floors:[{y:0,h:LAB_H,rooms,walls:ws,stairs:[],items:F.items,blocks:F.blocks,uses:F.uses,rods:[]}],lost:q.lost,spawn:[0,16.4,0],door:[0,16.4,0,0,1],bed:[-25.5,-18.8,0,1.5,.8,[1.7,2.3,1.3]],
    spots:{spock:[-20,-2.6,0,PI],alien:[2.4,-13.4,0,PI*.9],stephanie:[-1.3,4.4,0,PI],clone_blue:[-24.2,-14.6,0,.6],clone_green:[-15.4,-13.4,0,-.5],lift:[0,16.4,0,PI],holo:[5.6,3.4,0,0],bot1:[-20,5,0,0],bot2:[-5,6,0,0],bot3:[18,-1,0,0]}};}
