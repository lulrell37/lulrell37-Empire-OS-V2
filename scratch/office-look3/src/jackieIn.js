// The inside of Jackie's hillside house (REQUESTS 0c2; owner's two pictures and his words: "modern, not a box, give it some shape… black, red and grey…
// the pool and the view"). Jackie, Jaquan and their baby girl. It stands on the edge of the slope off Summit Lane: he comes in from the road on the middle floor,
// the floor under it walks out to the pool, and upstairs hangs out over the living room and the drop. Plans as data like the other homes, so
// test-jackie-in.mjs proves every room and piece can be walked to. The glass is where the model outside has it (tools/city/jackie.py FACES).
// Written with the front door at +z (going in: the living room is on the right, −x… +x is his right as he comes in), then turned half round to face the road (north), the pool side looking south over the hills to the city.
import {walls,Floor} from './neighborPlans.js';
import {facade,kit,turn} from './dionIn.js';
import {half,robe} from './stephIn.js';
const PI=Math.PI,E=PI/2;
export const JLEVEL=[0,3.7,7.6],JCLEAR=[3.3,3.4,3.3];
const kw={w:1.9,sill:1.12,h:1.84};                      // the two wide windows over the kitchen counter (tools/interiors/jackie.py WINS)
export const JFACE=[
  {S:{at:5,k:[]},N:{at:-8,k:[[-12.6,-5.4,'g'],[-4.6,3,'g'],[3.6,8,'g'],[8.8,12.6,'g']]},W:{at:-13,k:[[-7.6,-3,'g']]},E:{at:13,k:[[-7.6,-3,'g']]}},
  {S:{at:8,k:[[3.8,6.6,'g'],[7,9.8,'g'],[10.2,12.8,'g']]},S2:{at:5.6,k:[[-1.6,1.6,'g'],[-10.9,-9.5,'s']]},N:{at:-8,k:[[-12.7,-3.8,'g'],[-3.1,.7,'g'],[1.1,3.4,'s',kw],[3.45,5.75,'s',kw],[10.6,12,'s']]},
    W:{at:-13,k:[[-7.6,1.4,'g']]},W2:{at:3.4,k:[]},E:{at:13,k:[[-1.8,1.4,'g'],[3,4.4,'s'],[5.4,6.8,'s'],[-5.6,-4.2,'s']]}},
  {S:{at:9.2,k:[[8.8,14,'g'],[4.4,7,'s',{w:1.8,sill:1.5,h:2.3}]]},S2:{at:5.6,k:[[-8.6,-3,'g'],[-1.2,2.2,'s',{w:1.8,sill:1.5,h:2.3}]]},N:{at:-8,k:[[-8.6,-2.4,'g'],[-1.6,8,'g'],[8.8,14,'g']]},
    W:{at:-9,k:[[-7.4,-4.4,'g'],[2.6,4,'s']]},W2:{at:3.4,k:[]},E:{at:14.4,k:[[-7.6,-3.2,'g'],[4,8.8,'g']]}}];
const OUTER=[{x:[13],z:[-8,5]},{x:[13],z:[-8,8,5.6]},{x:[-9,14.4],z:[-8,9.2,5.6]}];
class JFloor extends Floor{constructor(i,e){super(i,e);}
  off(x,z,f){const L=OUTER[this.i],n=(v,q)=>q.some(k=>Math.abs(v-k)<.01||(this.i<2&&Math.abs(v+k)<.01&&k===13)),o=(f==='e'||f==='w'?n(x,L.x):n(z,L.z))?.13:.075;return [x+(f==='e'?o:f==='w'?-o:0),z+(f==='s'?o:f==='n'?-o:0)];}}

export function jackiePlan(){const [H0,H1,H2]=JCLEAR,L=new JFloor(0,[13,-8,5]),G=new JFloor(1,[13,-8,8]),U=new JFloor(2,[14.4,-8,9.2]);
  const W='#cdced1',DK='#3a3b40',o={trim:'#e9e9ea',crown:false,door:'#17181b'},r=(id,name,x0,z0,x1,z1,floor,wall,e={})=>({id,name,x0,z0,x1,z1,floor,wall,...o,trim:e.trim||wall,...e});
  const slats=(e={})=>({style:'slats',mat:'walnut',y1:2.8,back:'#101012',...e}),fr=(fill,rail,e={})=>({style:'frames',fill,rail,...e});
  // ============================================================ the lower floor: it walks out to the pool
  const l=[r('lounge','Pool lounge',-5.5,-8,8.4,-2.2,'concrete',W,{g:'low',lamp:18}),r('lhall','Hall',-5.5,-2.2,3.4,1.2,'concrete',W,{g:'low',lamp:9}),r('lst','Stair',3.4,-2.2,8.4,1.2,'concrete',W,{g:'low',under:true,lamp:false}),
    r('gym','Gym',-13,-8,-5.5,1.2,'rubber',DK,{lamp:14,trim:'#25262a'}),r('lbath','Shower room',-13,1.2,-5.5,5,'blackmarble','#d4d5d8',{lamp:9}),r('laundry','Laundry',-5.5,1.2,-1.5,5,'tile',W,{lamp:8}),
    r('media','The movie room',-1.5,1.2,13,5,'blackcarpet','#2a1417',{lamp:9,lampColor:0xffa58a,trim:'#1a0d0f',finish:slats({y1:2.6})}),r('guest','Guest room',8.4,-8,13,1.2,'oak','#c3c5c9',{lamp:12})];
  const lo=[['p',-5.5,-1.6,1.1],['d',-7.4,1.2,.95],['d',-3.5,1.2,.95],['p',.8,1.2,1.6],['d',8.4,-5.2,.95]],ld=[['N',-1,3.2],['N',10.6,2]];
  {const {put,blk,use,wall,art,pot,drape}=kit(L);
    // the lounge: a pool table, a bar for after a swim, the couch at the glass
    put('dnPool',-2.8,-4.4,E);blk(-2.8,-4.2,1.75,2.95);use('dnpool','Pool table',-2.8,-4.2,-1.2,-4.2,1.5,2.7,1);for(const q of [-.6,.6])put('xPend',-2.8,-4.2+q,0,1.75);
    put('jkSofa',5.4,-3.4,PI);blk(5.4,-3.45,2.65,1.0);use('nap','The red couch',5.4,-3.4,5.4,-4.55,2.5,.95,1);put('jkTable',5.4,-5.4);blk(5.4,-5.4,1.55,.8);put('jkRugpat',5.4,-5.3);put('jkArm',2.9,-5.2,E);blk(2.9,-5.2,1,1.15);use('mlread','Red armchair',2.9,-5.2,2.9,-4.2,1,1.1,1);wall('xTV',8.4,-3.55,'w',1.9,.1,1.0,false);
    wall('mkWine',-5.5,-3.6,'e',.5,.6);wall('jkConsole',-5.5,-5.7,'e',2,.48);art('mlArt3',-5.5,-5.7,'e',1.35);use('jkpool','Out to the pool',-1,-7.9,-1,-6.9,3,.4,2.6);pot(7.7,-7.3);pot(-4.8,-7.3,'fern');for(const x of [-4,2.4])drape(x,-8,'s');art('mlArt1',-4.6,1.2,'n',1.35);pot(-1.0,.6,'pplant1',.3);
    // the gym
    put('dnRack',-11.2,-1.3,E);blk(-11.2,-1.3,2.7,2.6);use('dnrack','Power rack',-11.2,-1.3,-9.2,-1.3,2.4,2.4,2.4);for(let k=0;k<2;k++){put('dnTread',-11.8+k*1.35,-6.0,PI);blk(-11.8+k*1.35,-6,1.05,2.05);}use('dntread','Treadmill',-11.8,-6,-11.8,-4.5,1,1.9,1.6);put('dnBike',-8.7,-6.2,PI);blk(-8.7,-6.2,.75,1.4);use('dnbike','Spin bike',-8.7,-6.2,-8.7,-4.9,.7,1.3,1.5);
    wall('mlWeights',-5.5,-4.4,'w',1.9,.6).use('mllift','Dumbbells',0,.3,0,1.3,[-.9,0,.9,.6],0,1.3);wall('mlMirror',-10.6,1.2,'n',1.6,.1,.1,false);
    // the shower room, the laundry
    L.shower(-12.2,5,'n');L.shower(-10.8,5,'n');L.toilet(-13,2.2,'e');L.sink(-5.5,3.4,'w',true);L.towel(-9.4,5,'n');wall('mlBench',-7.4,5,'n',1.8,.5).use('mlsit','Bench',0,.25,0,1.1,[-.9,0,.9,.5],0,.7);
    wall('dnLaundry',-3.5,5,'n',3.4,1.18).use('unwash','Washer and dryer',-1,.5,-1,1.8,[-1.7,0,1.7,1.1],0,1.4);put('basket',-5.0,2.0,0,0,{w:.6});
    // the movie room
    {const s=L.set(13,3.1,'w');s.p('xTV',0,.09,0,.8,{w:3});s.p('jkConsole',0,.28);s.b(-1,0,1,.55);}for(const x of [4.2,7.4]){put('jkSofa',x,3.15,E);blk(x,3.15,1.0,2.65);}use('dnfilm','The movie couch',7.4,3.15,8.55,3.15,.95,2.5,1);wall('mcab',-1.5,3.4,'e',2.4,.5);art('mlPoster1',4.2,5,'n',1);art('mlPoster2',7.4,5,'n',1);art('mlPoster1',10.4,5,'n',1);pot(12.4,1.8,'pplant1',.3);
    // the guest room looks out at the pool
    L.bed(13,-2.0,'w',{light:'alamp',rug:false});put('xRugO',10.2,-2.0);robe(L,9.75,1.2,'n');put('xArm',12,-6.6,-.5);blk(12,-6.6,.9,.9);use('mlread','Armchair',12,-6.6,11,-6.0,.9,.9,1);art('mlArt4',8.4,-2.2,'e',1.35);drape(9.35,-8,'s');}
  // ============================================================ the middle floor: he comes in here
  const g=[r('entry','Entrance',-3.4,1.2,3.4,5.6,'oak',W,{g:'open',lamp:14}),r('living','Living room',3.4,1.9,13,8,'oak',W,{g:'open',lamp:20}),r('livb','Reading corner',8.4,-2.2,13,1.9,'oak',W,{g:'open',lamp:10}),
    r('mid','Hall',-3.4,-2.2,3.4,1.2,'oak',W,{g:'open',lamp:10}),r('kitchen','Kitchen',-3.4,-8,13,-2.2,'oak',W,{g:'open',lamp:20}),r('dining','Dining room',-13,-8,-3.4,2,'oak',W,{g:'open',lamp:18}),
    r('tvw','The TV wall',4,1.2,8.4,1.9,'oak','#26272b',{under:true,lamp:false,ceil:true}),r('tvs','Hall',3.4,1.2,4,1.9,'oak',W,{g:'open',lamp:false,under:true}),r('stv','Stair',3.4,-2.2,8.4,1.2,'oak',W,{void:'open'}),
    r('bath','Bathroom',-7.4,2,-3.4,5.6,'blackmarble','#d2d3d6',{lamp:9}),r('office',"Jackie's office",-13,2,-7.4,5.6,'oak','#5a5c62',{lamp:11,trim:'#3b3c41'})];
  const go=[['d',-3.4,3.2,.95],['d',-8.6,2,.95]],gd=[['S2',0,1.5],['N',-1.2,2.2],['N',-9,2.6]];
  g.push(r('deck1','Lower deck',-13,-12.5,13,-8,'oak',W,{deck:true,ceil:false,lamp:false,edge:'none'}));
  {const {put,blk,use,wall,art,pot,drape}=kit(G);
    // ---- coming in: a bench, a mirror, coats
    wall('mlBench',-3.4,4.7,'e',1.3,.5).use('mlsit','The bench by the door',0,.25,0,1.0,[-.65,0,.65,.5],0,.7);wall('mlMirror',-3.4,1.9+.2,'e',.8,.12,.05,false);pot(2.9,5.0);
    // ---- the living room, on the right: his picture. The red sofa under the three tall windows, the black table, the TV on the wall that juts out
    {const s=G.set(6.2,1.9,'s');s.p('jkConsole',0,.26);s.b(-1,0,1,.52);s.p('xTV',0,.08,0,1.0,{w:2.4});s.use('tv','The TV wall',0,.3,0,1.3,[-1.2,0,1.2,.6],0,2.4);}
    put('jkRug',7.6,4.9);put('jkSofa',7.2,6.75,PI);blk(7.2,6.8,2.65,1.05);use('nap','The red sofa',7.2,6.75,7.2,5.65,2.5,.95,1);put('jkTable',7.2,4.75);blk(7.2,4.75,1.55,.8);put('jkArm',10.0,5.2,-E-.15);blk(10.0,5.2,1.0,1.15);use('mlread','The red armchair',10,5.2,9.7,4.1,1,1.1,1);
    put('stable',9.0,6.9);put('alamp',9.0,6.9,PI,.7);blk(9,6.9,.5,.5);put('xArc',5.2,6.92,E);blk(5.2,6.92,.5,.5);pot(12.3,7.3);pot(4,7.3,'pplant1',.3);for(const x of [6.8,10])drape(x,8,'n');
    // the reading corner past the stair, at the side glass
    wall('unBookwall',13,2.45,'w',3.05,1.1);use('mlread','The books',12.5,2.45,11.4,2.45,.5,3,2.6);put('xArm',11.6,-.9,-E+.4);blk(11.6,-.9,.95,.95);use('mlread','Reading chair',11.6,-.9,10.5,-.7,.9,.9,1);put('stable',11.9,.1);blk(11.9,.1,.45,.45);put('alamp',11.9,.1,0,.7);
    // ---- the kitchen along the back: black fronts, a black counter, long brick and two wide windows over it, the red coffee maker
    wall('jkBrick',4.6,-8,'s',7.2,.05,0,false);{const s=G.set(4.6,-8,'s');let a=-3.45;s.b(-3.5,0,3.5,.7);
      for(const [k,w,u] of [['jkBase',.9],['jkSink',.9,'sink'],['jkDish',.6],['jkBase',.9],['jkBase',.9],['jkBase',.9],['jkCook',.9,'stove'],['jkBase',.9]]){const m=a+w/2;s.p(k,m,.345);if(u)s.use(u,u==='sink'?'Kitchen sink':'Stove',m,.33,m,1.15,[m-.43,0,m+.43,.7],0,1.4);if(k==='jkCook')s.p('jkHood',m,.0,0,1.5);a+=w;}
      s.p('jkCoffee',.15,.24,0,.915);s.p('mkSet',2.0-.9,.3,0,.915,{w:1.5});s.use('coffee','The red coffee maker',.15,.24,.15,1.15,[-.05,.9,.35,.45],.9,1.4);}
    {const s=G.set(8.72,-8,'s');s.p('jkFridge',0,.345);s.b(-.48,0,.48,.75);s.use('fridge','Fridge',0,.33,0,1.25,[-.45,0,.45,.75],0,2);}{const s=G.set(9.52,-8,'s');s.p('jkOven',0,.345);s.b(-.32,0,.32,.7);}
    put('jkIsland',4.4,-4.95);blk(4.4,-4.75,2.6,1.6);for(const q of [-.8,0,.8])put('jkStool',4.4+q,-4.15,PI);use('hwait','The island',4.4,-4.95,4.4,-3.4,2.5,1,1.1);for(const q of [-.7,0,.7])put('xPend',4.4+q,-4.95,0,1.85);put('jkRugpat',3.4,-6.4);
    wall('mcab',13,-3.4,'w',2.4,.5);art('mlArt2',13,-3.3,'w',1.35);pot(12.3,-7.3);pot(10.9,-7.4,'anthurium',.25);
    // the lower deck, off the dining room and the kitchen, over the pool
    put('patio',-8.4,-10.7,0,0,{w:1.9});blk(-8.4,-10.7,2,1.6);use('dnview','The hills from the deck',3,-12.2,3,-11.5,3,.4,1.2);use('dnview','The pool from the deck',-2.6,-12.2,-2.6,-11.5,2,.4,1.2);pot(12.3,-11.9,'planter',.3);pot(-12.3,-8.7,'planter',.3);pot(6.4,-8.7,'planter',.3);
    // ---- the dining room, on the left, over the view
    put('jkRug',-8.4,-3.6);put('jkDtable',-8.4,-3.6);blk(-8.4,-3.6,2.5,2.3);use('dndine','The dining table',-8.4,-3.6,-8.4,-1.8,2.2,2,1.1);for(const q of [-.6,.6])put('mlPend1',-8.4+q,-3.6,0,1.95);wall('jkConsole',-10.9,2,'n',2,.48);art('mlArt5',-10.9,2,'n',1.4);pot(-12.3,-7.3);pot(-4.3,-7.3,'pplant1');for(const x of [-12.05,-4.4])drape(x,-8,'s');art('mlArt3',-5.4,2,'n',1.4);
    use('dnview','The view down the hill',-6.2,-7.9,-6.2,-7.0,2,.4,2.4);
    // ---- the bathroom, Jackie's office
    G.shower(-6.7,5.6,'n');G.toilet(-4.6,5.6,'n');G.sink(-7.4,3.2,'e',false);G.towel(-5.4,2,'s');
    G.desk(-13,3.8,'e',{k:'xDesk'});wall('jkShelf',-10.9,2,'s',2.4,.36);art('jkArt3',-13,3.8,'e',1.35);for(const x of [-11.3,-9.1])drape(x,5.6,'n');pot(-12.45,5.05,'pplant1',.25);wall('jkRecords',-7.4,4.2,'w',1.6,.1,1.2,false);put('jkArm',-8.35,4.75,PI+.6);blk(-8.35,4.75,1.05,1.05);use('mlread','The red armchair',-8.35,4.75,-9.5,4.0,1,1,1);put('xRugO',-10.2,3.95);}
  // ============================================================ upstairs
  const u=[r('hall','Upstairs hall',-9,-2.2,3.4,1.2,'oak',W,{g:'up',lamp:14}),r('loft','The loft',-1.8,-8,8.4,-2.2,'oak',W,{g:'up',lamp:18}),r('ustv','Stair',3.4,-2.2,8.4,1.2,'oak',W,{void:'up',top:true}),
    r('guestb','Spare bedroom',-9,-8,-1.8,-2.2,'carpetw','#c4c6ca',{lamp:14}),r('nursery','The nursery',-9,1.2,-2.4,5.6,'oak','#ead7da',{lamp:13,trim:'#f4eced'}),r('ubath','Hall bathroom',-2.4,1.2,3.4,5.6,'tile','#d2d3d6',{lamp:10}),
    r('main',"Jackie's bedroom",8.4,-8,14.4,2.4,'oak','#c9cacd',{lamp:18,finish:slats({y1:2.75,face:[0,1]})}),r('sit','The sitting end',8.4,2.4,14.4,9.2,'oak','#c9cacd',{lamp:15}),
    r('dress','Dressing room',3.4,1.2,8.4,5.0,'oak','#d6d6d8',{lamp:11}),r('ens','Main bathroom',3.4,5.0,8.4,9.2,'blackmarble',W,{lamp:12}),
    r('balu','Upper balcony',-1.6,-10.6,14.4,-8,'travertine',W,{deck:true,ceil:false,lamp:false,edge:'none'})];
  const uo=[['d',-5.4,-2.2,.95],['d',-5.4,1.2,.95],['d',.4,1.2,.95],['d',8.4,-4.6,1.05],['p',9.5,2.4,1.5],['d',8.4,3.4,1.0],['d',5.9,5.0,1.0]],ud=[['N',1.2,2.6],['N',11.6,2.6]];
  {const {put,blk,use,wall,art,pot,drape}=kit(U);
    // ---- the hall and the loft over the view
    wall('jkConsole',-7.9+.4,1.2,'n',2,.48);art('mlArt1',-7.5,1.2,'n',1.4);art('mlArt4',-2.0,1.2,'n',1.4);pot(-8.4,-1.6);art('mlArt2',-3.2,-2.2,'s',1.4);
    put('jkRugpat',3.2,-5.6);put('xSect',3.2,-3.6,PI);blk(3.2,-3.6,3.1,1.7);use('nap','The loft couch',3.2,-3.6,3.2,-4.9,3,1.6,1);put('jkTable',3.2,-5.9);blk(3.2,-5.9,1.55,.8);put('xArm',6.4,-5.6,-E);blk(6.4,-5.6,.95,.95);use('mlread','Armchair',6.4,-5.6,6.4,-4.6,.9,.9,1);pot(-1.1,-7.3);pot(7.7,-7.3,'pplant1');
    for(const x of [-1,7.6])drape(x,-8,'s');
    // ---- her bedroom: the biggest, over the living room; the bed looks at the hills through the back glass
    {const s=U.set(12.0,2.4,'n');s.p('jkBed',0,1.22+.13);s.b(-1.9,0,1.9,2.5);for(const q of [-1.55,1.55]){s.p('night',q,.4);s.p('alamp',q,.38,0,.58);}U.bedAt={f:2};U.uses.push({use:'bed',label:"Jackie's bed",x:12,z:1.0,go:[10.2,-.9],box:[10.9,0,-.4,13.1,1.2,2.2]});}
    put('jkRug',11.6,-2.6,E);wall('jkConsole',8.4,-1.4,'e',2,.48);art('xTV',8.4,-1.4,'e',1.1);use('tv','TV',8.6,-1.4,9.8,-1.4,.5,2,2.2);for(const z of [-4.1,-6.1]){put('jkArm',13.1,z,-E);blk(13.1,z,1.1,1.15);}put('rtable',13.2,-5.1,0,0,{w:.6});blk(13.2,-5.1,.6,.6);use('mlread','The red armchair',13.1,-4.1,11.9,-4.1,1,1.1,1);
    put('mlBench',12,-.45);blk(12,-.45,1.8,.5);U.dresser(14.4,-1.9,'w',null);art('jkArt1',14.4,-1.9,'w',1.05);pot(13.7,-7.3);pot(9.1,-7.3,'pplant1');for(const x of [9.35,13.45])drape(x,-8,'s');
    // the sitting end, over the drive
    put('jkSofa',11.7,7.6,PI);blk(11.7,7.65,2.65,1.05);use('nap','Her sofa',11.7,7.6,11.7,6.45,2.5,.95,1);put('mtable2',11.7,5.6,0,0,{w:1.1});blk(11.7,5.6,1.15,.75);put('xRugO',11.7,5.8);wall('stVanity',14.4,3.6+.2,'w',1.35,1.3).use('stvanity','Her vanity',0,.3,0,1.6,[-.65,0,.65,.5],.4,1.7);pot(13.7,8.5);pot(9.1,8.5,'fern');for(const x of [9.4,13.4])drape(x,9.2,'n');art('jkArt2',8.4,6.6,'e',1.5);
    // ---- the dressing room, their bathroom
    robe(U,4.8,1.2,'s');robe(U,7.0,1.2,'s');wall('mlShoes',3.4,3.4,'e',2.4,.45);put('mlJewel',5.9,3.35);blk(5.9,3.35,2.1,.9);use('dnwatch','Her jewellery',5.9,3.35,5.9,2.45,2,.8,1.2);
    {const t=U.set(5.0,7.9,'s');t.p('xTub',0,0);t.b(-.95,-.5,.95,.5);U.uses.push({use:'shower',label:'Bathtub',x:5,z:7.9,go:[5,6.8],box:[4.05,0,7.4,5.95,.7,8.4]});}U.shower(7.7,9.2,'n');U.toilet(8.4,5.8,'w');U.sink(3.4,6.2,'e',false);U.towel(8.4,7.4,'w');
    // ---- the nursery: the baby girl's crib, a chair to feed her in, the bear, her things
    U.crib(-8.0,5.6,'n');put('xArm',-3.4,4.55,PI+.6);blk(-3.4,4.55,.95,.95);use('mlread','The feeding chair',-3.4,4.7,-4.4,4.0,.9,.9,1);put('mlBigbear',-8.2,2.0,E-.4);blk(-8.2,2.0,1.2,1.1);use('mlbear','The big bear',-8.2,2,-7.0,2.2,1.2,1.1,1.6);wall('dresser',-2.4,2.6,'w',1.55,.6);put('xRugO',-5.6,3.6);wall('shelves3',-5.15,5.6,'n',1.3,.4);use('jkcrib',"The baby's crib",-8,5.0,-8,3.9,1.6,.9,1.1);drape(-6.6,5.6,'n');
    // ---- the hall bathroom, the spare bedroom
    U.tub(-1.3,5.6,'n');U.sink(3.4,3.6,'w',true);U.toilet(2.2,5.6,'n');U.towel(-2.4,3.4,'e');
    U.bed(-9,-5.9+.4,'e',{light:'alamp'});U.dresser(-1.8,-5.6,'w','mlArt3');robe(U,-7.6,-2.2,'n');pot(-2.4,-7.4);pot(-8.4,-7.4,'pplant1',.25);for(const x of [-8.05,-2.8])drape(x,-8,'s');
    // the balcony
    put('patio',4.6,-9.3,0,0,{w:1.5});blk(4.6,-9.3,1.6,1.3);use('dnview','The hills',11.6,-10.4,11.6,-9.7,3,.4,1.2);use('dnview','The pool from above',-.4,-10.4,-.4,-9.7,1.6,.4,1.2);pot(13.7,-8.7,'planter',.3);pot(8.4,-10.1,'planter',.3);}
  // ============================================================ the stairs turn: up, a landing, up again
  const st=to=>({x:3.9,z:.25,dir:'e',turn:'l',w:1.2,to,steps:22,run:.27,rail:'both',tread:'floor:oak'});
  const heads=[[],[[3.4,-1.25,1.5],[3.4,.25,1.5]],[[3.4,-1.25,1.5]]],lost=[];
  const F=[[L,l,lo,ld,[st(1)]],[G,g,go,gd,[st(2)]],[U,u,uo,ud,[]]].map(([f,rooms,op,doors,stairs],i)=>{const q=walls(rooms,op);lost.push(...q.lost);const ws=facade(i,rooms,q.walls,doors,JFACE,'#d9dadc');for(const d of doors)if(!d.used)lost.push(d);
    for(const [x,z,w] of heads[i]){const h=ws.find(k=>k.rail&&Math.abs(k.a[0]-k.b[0])<.01&&Math.abs(k.a[0]-x)<.02&&z>k.a[1]&&z<k.b[1]);if(!h){lost.push(['rail',x,z,w]);continue;}(h.open=h.open||[]).push({at:z-h.a[1],w});}
    return {y:JLEVEL[i],h:JCLEAR[i],rooms,walls:ws,stairs,items:f.items,blocks:f.blocks,uses:f.uses,rods:f.rods||[]};});
  return half({name:'jackie',title:"Jackie's house",cell:.25,floors:F,lost,spawn:[0,4.4,1],door:[0,5.5,1,0,-1.1],bed:[12,1.0,2,-1.8,-1.9,[2.4,2.6,1.3]],
    spots:{jackie:[2.2,-6.4,1,PI],jaquan:[7.2,5.65,1,PI],baby:[-8,5.0,2,0],sleepA:[11.5,1.0,2,0],sleepB:[12.5,1.0,2,0]}});}
