// Inside Wayne Manor (rebuilt 2026-12-24): a two-storey great hall with the long stair, the study with the clock that opens the way down to the cave, library,
// drawing room, state dining room, billiard room, kitchens and Alfred's pantry below; the family's rooms round the gallery above.
// Outside: tools/city/wayne.py; its own furniture: tools/interiors/wayne_in.py (wm…). The front is +z. Checked by test-wayne-in.mjs.
import {walls} from './neighborPlans.js';import {ClubFloor} from './clubIn.js';import {kit} from './dionIn.js';
const PI=Math.PI,E=PI/2,X=24,Z=14.4;
export const WAYNE_H=[4.9,3.9],WAYNE_Y=[0,5.5];
class OldFloor extends ClubFloor{off(x,z,f){const [u,v]=super.off(x,z,f),k=q=>Math.abs(q)>.1?q*.26/.13:q*.105/.075;return [x+k(u-x),z+k(v-z)];}
  // Wayne Manor's own bathrooms, desks and curtains
  toilet(x,z,f){const s=this.set(x,z,f);s.p('wmWc',0,.38);s.b(-.3,0,.36,.75);s.use('toilet','The water closet',0,.4,0,1.15,[-.3,0,.35,.75],0,1);}
  sink(x,z,f){const s=this.set(x,z,f);s.p('wmWash',0,.29);s.b(-.62,0,.62,.58);s.use('sink','The washstand',0,.3,0,1.05,[-.6,0,.6,.58],0,1.9);}
  shower(x,z,f){const s=this.set(x,z,f);s.p('wmShower',0,.52);s.b(-.66,0,.66,1.02);s.use('shower','The needle shower',0,.5,0,1.4,[-.65,0,.65,1],0,2.3);}
  tub(x,z,f){const s=this.set(x,z,f);s.p('wmTub',0,.55);s.b(-.97,0,.97,1.02);s.use('shower','The roll-top bath',0,.5,0,1.4,[-.95,0,.95,1],0,1);}
  desk(x,z,f){const s=this.set(x,z,f);s.p('wmBureau',0,.63);s.b(-.76,0,.76,1.28);}
  over_(k,x,z,d,fit){(this.over||(this.over=[])).push({key:k,x,z,y:-d,yaw:0,fit});}}
const OAK='#3a2416',DARK='#2a1a11',IV='#d8cfba';
export function waynePlan(){const [H,HU]=WAYNE_H,r=(id,name,x0,z0,x1,z1,floor,wall,e={})=>({id,name,x0,z0,x1,z1,floor,wall,trim:OAK,crown:OAK,door:DARK,...e});
  const fr=(fill,rail=OAK,step=1.6)=>({style:'frames',fill,rail,step}),oak=(o={})=>({finish:fr('#432b1b',DARK,1.5),coffer:DARK,lampColor:0xffcf9a,...o});
  const st={x:5.45,z:-5.9,dir:'w',w:2.1,to:1,steps:30,run:.3,rail:'r',tread:'floor:walnut'},sx0=-3.65,sx1=5.5,sz0=-7.05,sz1=-4.75;
  // ============================================================ the ground floor
  const g=[r('hall','The great hall',-7.5,-7.1,7.5,Z,'checker','#4a3121',{well:[-7.5,-3.2,7.5,Z],lamp:30,lampColor:0xffd2a0,finish:fr('#432b1b',DARK,1.5)}),
    r('study','The study',-15.8,-Z,-7.5,-4.6,'walnut','#432b1b',oak({lamp:18})),r('lib','The library',-X,-Z,-15.8,1.4,'walnut','#432b1b',oak({lamp:24})),
    r('draw','The drawing room',-X,1.4,-7.5,Z,'herring','#35493f',{lamp:26,lampColor:0xffdcb4,coffer:'#cfc5ae',crown:IV,finish:fr('#35493f','#c3b795',1.8)}),
    r('ante','Music lobby',-15.8,-4.6,-7.5,1.4,'parquet','#6b2f2a',{lamp:14,lampColor:0xffdcb4,finish:fr('#5a2925',OAK,1.7)}),
    r('garden','The garden hall',-7.5,-Z,7.5,-7.1,'checker',IV,{lamp:16,finish:fr('#cfc5ae','#b3a88d',1.6)}),
    r('dine','The state dining room',7.5,2.4,X,Z,'parquet','#3a1f22',{lamp:26,lampColor:0xffd2a0,coffer:DARK,finish:fr('#4a2427',OAK,1.7)}),
    r('bill','The billiard room',7.5,-6.2,15.6,2.4,'walnut','#24382c',{lamp:16,lampColor:0xffcf9a,coffer:DARK,finish:fr('#24382c',OAK,1.5)}),
    r('kit','The kitchens',15.6,-Z,X,-3.4,'castleflags','#cbbf9f',{lamp:22,lampColor:0xffd9a8,coffer:'#6b5a42',finish:{style:'tile',mat:'subway',y1:2.2,tile:1.5,tint:'#dcd6c2'}}),r('pantry',"The butler's pantry",15.6,-3.4,X,2.4,'publictile','#5d6b60',{lamp:14,finish:fr('#5d6b60','#46524a',1.4)}),
    r('boot','The boot room',7.5,-Z,12,-6.2,'castleflags','#6f6a5c',{lamp:12}),r('wc','Cloakroom',12,-Z,15.6,-6.2,'marblehome','#35493f',{lamp:10,finish:fr('#35493f','#c3b795',1.4)})],
   go=[['D',0,Z,2.4],['a',-7.5,8,3],['a',7.5,8,3],['d',-7.5,-5.9,1.2],['a',-7.5,-1.4,2.0],['a',-11.6,1.4,2.4],['d',-11.6,-4.6,1.3],['d',-15.8,-8.6,1.3],['a',-20,1.4,2.2],['a',-5.8,-7.1,2.2],['a',7.5,-1.6,1.9],['a',11.4,2.4,1.9],
     ['a',7.5,-10.6,1.5],['d',12,-11.8,1.0],['d',15.6,.2,1.1],['d',20,2.4,1.1],['a',20,-3.4,1.8],['D',0,-Z,2.4]];
  for(const x of [-5,5,-10.6,-20.6,-15.7,10.6,15.7,20.8])go.push(['w',x,Z,1.7,.7,3.9]);for(const z of [5,10.6,-3.4,-10.8])go.push(['w',-X,z,1.7,.7,3.9]);for(const z of [6,11])go.push(['w',X,z,1.7,.7,3.9]);go.push(['w',X,-11.2,1.5,1.1,3.3],['w',X,-.4,1.4,1.1,3.3]);
  for(const x of [-19.9,-13.8,-9.6])go.push(['w',x,-Z,1.6,.7,3.9]);for(const x of [-4.9,4.9])go.push(['w',x,-Z,1.7,.7,3.9]);go.push(['w',19.8,-Z,2.0,1.15,3.3]);
  const G=new OldFloor(g);{const {put,blk,use,art,pot}=kit(G),rnd=(k,x,z,h,y=0)=>{put(k,x,z,y);blk(x,z,h,h);};
    // curtains at the windows, each room its own velvet
    for(const [k,L] of [['wmDrRed',[[-5,Z,'n'],[5,Z,'n'],[10.6,Z,'n'],[15.7,Z,'n'],[20.8,Z,'n'],[X,6,'w'],[X,11,'w']]],['wmDrGreen',[[-10.6,Z,'n'],[-20.6,Z,'n'],[-15.7,Z,'n'],[-X,5,'e'],[-X,10.6,'e'],[-X,-3.4,'e'],[-X,-10.8,'e'],[-19.9,-Z,'s'],[-13.8,-Z,'s'],[-9.6,-Z,'s']]],['wmDrGold',[[-4.9,-Z,'s'],[4.9,-Z,'s']]]])for(const [x,z,f] of L)G.set(x,z,f).p(k,0,.18);
    // the great hall: the fire with the house's arms over it, a long table, armour by the stair, portraits, two chandeliers
    {const s=G.set(7.5,3.4,'w');s.p('wmFire',0,.62);s.b(-1.9,0,1.9,1.2);s.use('mlread','The great fire',0,.6,0,2.2,[-1.8,0,1.8,1.2],0,2.6);}
    put('wmRugHall',0,6.2);put('wmTable',0,6.2);blk(0,6.2,1.9,1.9);put('cvase1',0,6.2,0,.8);for(const [x,z,a] of [[4.4,1.7,-E-.35],[4.4,5.1,-E+.35]]){put('unWing',x,z,a);blk(x,z,.95,.95);}use('hwait','A chair by the fire',4.4,1.7,3.3,1.9,.9,.9,1.2);
    rnd('wmArmour',-6.75,-3.4,.85,E);rnd('wmArmour',6.75,-2.9-.7,.85,-E);G.set(-7.5,3.4,'e').p('wmClockcase',0,.3);blk(-7.05,3.4,.6,.9);
    for(const [k,z] of [['unPaint1',1.4],['unPaint3',11.6]])art(k,-7.5,z+.4,'e',1.75);art('unPaint2',7.5,12.0,'w',1.75);for(const x of [-6.6,6.6]){put('wmTorch',x,13.6);blk(x,13.6,.5,.5);}pot(-3.2,13.5);pot(3.2,13.5);
    G.over_('wmChand',0,6.2,-1.9);
    // the study: his desk, a wall of books, his parents' portrait over the fire, the clock
    G.set(-7.5,-10.6,'w').p('wmClock',0,.36);blk(-7.95,-10.6,.85,1.1);use('wmclock','The grandfather clock',-7.95,-10.6,-9.4,-10.6,.8,1.1,2.6);
    put('unPdesk',-12.0,-10.2,PI,0);blk(-12.0,-10.2,2.15,1.1);put('alamp',-11.2,-10.2,0,.8);put('wmShakes',-12.72,-10.32,-.35,.8);put('unWing',-12,-11.7,0);blk(-12,-11.75,.9,.85);use('pc',"Bruce's desk",-12,-10.2,-12,-8.8,2.1,1.1,1.2);
    {const s=G.set(-15.8,-11.6,'e');s.p('wmFireS',0,.42);s.b(-1.15,0,1.15,.85);s.p('wmPortrait',0,.15,0,1.62);s.use('mlread','The study fire',0,.4,0,1.6,[-1.1,0,1.1,.85],0,3.2);}
    put('unChester',-11.2,-7.1,PI);blk(-11.2,-7.1,2.15,.95);use('nap','Leather sofa',-11.2,-7.1,-11.2,-8.1,2.1,.9,.9);put('ciRug',-11.8,-8.6);{const s=G.set(-14.4,-4.6,'n');s.p('unBookwall',-.72,.57);s.b(-2.27,0,.83,1.1);}G.over_('wmLight',-11.6,-9.4,1.25);
    // the library: books to the ceiling, a ladder, the globe, a table to read at
    for(const z of [-7.3,-.55])G.set(-X,z,'e').p('wmBooks',0,.27),blk(-X+.55,z,.6,3.1);for(const z of [-12.6,-4.9,-1.7])G.set(-15.8,z,'w').p('wmBooks',0,.27,0,0,z<-12?{w:2.4}:undefined),blk(-16.2,z,.6,z<-12?2.5:3.1);
    use('dmbooks','The library shelves',-X+.6,-7.3,-22.2,-7.3,.6,3,3);G.set(-22.4,-Z,'s').p('wmBooks',0,.27,0,0,{w:1.9});blk(-22.4,-Z+.5,2,.6);G.set(-17.4,-Z,'s').p('wmBooks',0,.27,0,0,{w:1.9});blk(-17.4,-Z+.5,2,.6);
    put('unRtable',-20,-7.2,E);blk(-20,-7.2,2.2,3.3);use('mlread','The reading table',-20,-7.2,-20,-5.0,2.1,3.1,1.1);rnd('unGlobe',-20,-11.6,1.05);use('unglobe','The globe',-20,-11.6,-18.7,-11.3,1,1,1.3);put('ciRug',-20,-2.4);for(const [x,a] of [[-21.2,.9],[-18.8,-.9]]){put('unWing',x,-2.7,a);blk(x,-2.7,.95,.95);}use('mlread','A chair in the library',-21.2,-2.7,-20.6,-1.4,.9,.9,1.2);
    for(const z of [-7.2,-2.4])G.over_('wmLight',-20,z,1.25);
    // the music lobby: the piano and the way between
    put('xPiano',-13.7,-1.5,E*.6);blk(-13.7,-1.5,2.3,2.3);use('scpiano','The grand piano',-13.7,-1.5,-11.8,-1.0,1.9,1.9,1.4);art('unPaint4',-9.4,-4.6,'s',1.6);G.set(-15.8,.3,'e').p('commode',0,.28);blk(-15.4,.3,.6,1.05);G.over_('wmLight',-11.6,-1.6,1.25);
    // the drawing room: two sofas at a marble fire, a chess table in the bay, commodes and pictures
    {const s=G.set(-15.8,1.4,'s');s.p('wmFireM',0,.45);s.b(-1.35,0,1.35,.9);s.p('mirror',0,.08,0,1.5);s.use('mlread','The drawing room fire',0,.4,0,1.8,[-1.3,0,1.3,.9],0,1.4);}
    put('wmRugDraw',-15.8,5.4);for(const [x,a] of [[-18.0,E],[-13.6,-E]]){put('sofa',x,5.4,a);blk(x,5.4,1.05,2.4);}use('nap','A drawing room sofa',-13.6,5.4,-14.8,5.4,1,2.3,1.2);put('gtable',-15.8,5.4);blk(-15.8,5.4,1.3,1.3);put('teaset',-15.8,5.4,0,.5);
    put('rtable2',-20.8,11.2);put('chess',-20.8,11.2,0,.76);for(const s of [-1,1]){put('armchair',-20.8+s*1.05,11.2,-s*E);}blk(-20.8,11.2,2.9,1.0);use('mlchess','The chess table',-20.8,11.2,-20.8,12.4,1,1,1);
    for(const [x,a] of [[-12.6,.5],[-10.2,-.5]]){put('armchair',x,11.0,a);blk(x,11,.95,.95);}put('gtable',-11.4,12.3);blk(-11.4,12.3,1.3,1.3);use('hwait','A chair in the bay',-10.2,11,-10.0,9.8,.9,.9,1.1);G.set(-X,7.8,'e').p('commode',0,.28);blk(-X+.5,7.8,.65,1.05);put('bust',-X+.5,7.8,E,1.0);art('unPaint2',-7.5,4.4,'w',1.7);art('unPaint4',-7.5,12.2,'w',1.7);pot(-23.3,13.6);pot(-8.3,13.6);
    G.over_('wmChandS',-15.8,6.6,2.3);
    // the garden hall: stone benches, palms, the way out to the terrace
    for(const x of [-2.9,2.9]){put('statue',x,-13.2,0,0,{h:2.3});blk(x,-13.3,1.3,1.1);}for(const x of [-6.6,6.6])pot(x,-13.6,'pplant1');G.set(1.2,-7.1,'n').p('unSettle',0,.3);blk(1.2,-7.6,2.0,.65);use('hwait','The settle',1.2,-7.6,1.2,-8.8,1.9,.6,1.2);art('unPaint1',4.4,-7.1,'n',1.6);art('unPaint3',-2.2,-7.1,'n',1.6);use('dnback','Out to the terrace',0,-Z+.1,0,-12.9,2.2,.4,2.6);for(const x of [-4,4])G.over_('wmLight',x,-10.8,1.25);
    // the state dining room: the long table under two chandeliers, a sideboard, the second great fire
    put('wmDine',15.8,8.6);blk(15.8,8.6,8.6,3.2);use('dndine','The dining table',15.8,8.6,15.8,6.4,8.4,3,1.2);{const s=G.set(X,8.5,'w');s.p('wmFireM',0,.45);s.b(-1.35,0,1.35,.9);s.p('unCrest',0,.09,0,1.7);s.use('mlread','The dining room fire',0,.4,0,1.7,[-1.3,0,1.3,.9],0,1.4);}
    G.set(15.8,2.4,'s').p('wmSide',0,.32);blk(15.8,2.95,2.8,.75);art('unPaint4',17.8+.2,2.4,'s',1.7);art('unPaint1',13.4,2.4,'s',1.7);for(const x of [8.4,23.2])pot(x,13.6);for(const x of [13.6,18])G.over_('wmChandS',x,8.6,2.3);G.set(7.5,4.4,'e').p('commode',0,.28);blk(7.95,4.4,.65,1.05);
    // the billiard room: the table, a bar for whiskey, two chairs, trophies
    put('dnPool',11.5,-2.4,E);blk(11.5,-2.4,1.75,3.3);use('dnpool','The billiard table',11.5,-2.4,9.9,-2.4,1.6,3.2,1);for(const z of [-2.4])G.over_('wmLampB',11.5,z,1.9);
    G.set(15.6,-3.9,'w').p('gcab',0,.64);blk(14.9,-3.9,1.3,1.95);G.set(10.0,-6.2,'s').p('wmBooks',0,.27,0,0,{w:2.6});blk(10,-5.7,2.7,.6);for(const [x,z,a] of [[14.5,1.3,PI+.5],[14.6,-1.0,-E]]){put('unWing',x,z,a);blk(x,z,.95,.95);}use('mlread','A chair by the table',14.6,-1,13.5,-.3,.9,.9,1.2);art('unPaint2',9.2,2.4,'n',1.6);
    // Alfred's side of the house
    {const s=G.set(X,-7.2,'w');s.p('wmRange',0,.42);s.b(-1.32,0,1.32,.86);s.use('stove','The range',0,.4,0,1.35,[-1.3,0,1.3,.85],0,2);}
    {const s=G.set(19.8,-Z,'s');s.p('wmKsink',0,.36);s.b(-1.22,0,1.22,.72);s.use('sink','The kitchen sinks',0,.35,0,1.2,[-1.2,0,1.2,.7],0,1.35);}
    {const s=G.set(17.0,-Z,'s');s.p('wmIcebox',0,.38);s.b(-.77,0,.77,.76);s.use('fridge','The ice chest',0,.38,0,1.25,[-.76,0,.76,.75],0,2.15);}
    {const s=G.set(15.6,-9.4,'e');s.p('wmDresser',0,.32);s.b(-1.3,0,1.3,.66);}G.set(22.7,-Z,'s').p('wmBooks',0,.27,0,0,{w:1.7});blk(22.7,-Z+.45,1.8,.6);
    put('wmKtable',19.8,-9.0);blk(19.8,-9,3.0,1.15);use('cook','The kitchen table',19.8,-9,19.8,-7.6,3,1.1,1.1);G.over_('wmCopper',19.8,-9.0,2.85);pot(23.4,-4.1,'pplant1',.3);for(const x of [17.3,22.3])G.over_('wmLight',x,-8.6,1.25);
    {const s=G.set(X,.2-1.6,'w');s.p('wmSilver',0,.28);s.b(-1.2,0,1.2,.6);s.use('hwait','The silver',0,.3,0,1.4,[-1.2,0,1.2,.6],0,2.4);}put('unPdesk',19.6,-.6,E);blk(19.6,-.6,1.1,2.15);put('unWing',18.3,-.6,E);blk(18.3,-.6,.9,.9);use('pc',"Alfred's desk",19.6,-.6,20.9,.2,1.1,2.1,1.1);G.set(17.2,2.4,'n').p('shelves3',0,.35);blk(17.2,1.95,2.1,.7);
    // boots and coats
    G.set(7.5,-13.0,'e').p('unSettle',0,.3);blk(7.95,-13,.7,2.0);G.set(9.8,-6.2,'n').p('scCubby',0,.24);blk(9.8,-6.6,2,.55);G.set(12,-8.4,'w').p('wmCoats',0,.2);blk(11.7,-8.4,.45,1.9);use('hwait','Coats',11.7,-8.4,10.6,-8.4,.5,1.8,2);
    G.toilet(15.6,-12.9,'w');G.sink(13.8,-6.2,'n',true);G.towel(15.6,-8.6,'w');}
  // ============================================================ upstairs
  const UP={g:'up',finish:fr('#432b1b',DARK,1.5),lampColor:0xffcf9a},wal=(c,o={})=>[c,{lamp:18,lampColor:0xffdcb4,...o}],
   u=[r('void','Over the hall',-7.5,-3.2,7.5,Z,'walnut','#4a3121',{void:'up',top:DARK}),r('gal','The gallery',-7.5,sz1,7.5,-3.2,'walnut','#4a3121',{...UP,lamp:18}),r('gb','The gallery',-7.5,-8.6,7.5,sz0,'walnut','#4a3121',{...UP,lamp:12}),
     r('gw','The gallery',-7.5,sz0,sx0,sz1,'walnut','#4a3121',{...UP,lamp:false}),r('ge','The gallery',sx1,sz0,7.5,sz1,'walnut','#4a3121',{...UP,lamp:false}),r('sv','Stair',sx0,sz0,sx1,sz1,'walnut','#4a3121',{void:'up'}),
     r('cw','West corridor',-X,-6.4,-7.5,-3.6,'walnut','#5a2925',{lamp:16,lampColor:0xffcf9a,finish:fr('#5a2925',OAK,1.7)}),r('ce','East corridor',7.5,-6.4,X,-3.6,'walnut','#5a2925',{lamp:16,lampColor:0xffcf9a,finish:fr('#5a2925',OAK,1.7)}),
     r('main','The master bedroom',-X,3,-7.5,Z,'parquet',...wal('#3b4650',{lamp:24,coffer:'#cfc5ae',finish:fr('#3b4650','#8d8a7c',1.8)})),r('dress','The dressing room',-13.6,-3.6,-7.5,3,'walnut',...wal('#cfc5ae',{lamp:14,finish:fr('#cfc5ae','#b3a88d',1.6)})),r('mbath','The master bath',-X,-3.6,-13.6,3,'blackmarble',...wal('#5b6a62',{lamp:16,finish:{style:'tile',mat:'subway',y1:2.0,tile:1.5,tint:'#e2ddcc'}})),
     r('robin',"Damian's room",7.5,-3.6,15.7,Z-6,'walnut',...wal('#3f4a3a',{finish:fr('#3f4a3a','#6b6a4c',1.7)})),r('hel',"Helena's room",15.7,-3.6,X,Z-6,'walnut',...wal('#4b3a55',{finish:fr('#4b3a55','#7a6680',1.7)})),r('train','The long room',7.5,Z-6,X,Z,'oak',...wal(IV,{lamp:22,finish:fr('#cfc5ae','#b3a88d',1.8)})),
     r('gu1','The blue bedroom',-X,-Z,-15.8,-6.4,'parquet',...wal('#4c5f73',{finish:fr('#4c5f73','#b3a88d',1.7)})),r('b1','Bathroom',-15.8,-Z,-11.8,-6.4,'marblehome',...wal('#5f7078',{lamp:10,finish:{style:'tile',mat:'subway',y1:2.0,tile:1.5,tint:'#e2ddcc'}})),r('cass',"Cassandra's room",-11.8,-Z,-3,-8.6,'walnut',...wal('#4a4a52',{finish:fr('#4a4a52','#6d6b6c',1.7)})),r('cc','The gallery',-11.8,-8.6,-7.5,-6.4,'walnut','#5a2925',{lamp:8,lampColor:0xffcf9a}),
     r('nur','The old nursery',-3,-Z,5,-8.6,'oak',...wal('#8c9a86',{finish:fr('#8c9a86','#b9b796',1.7)})),r('b2','Bathroom',5,-Z,9.6,-8.6,'marblehome',...wal('#5f7078',{lamp:10,finish:{style:'tile',mat:'subway',y1:2.0,tile:1.5,tint:'#e2ddcc'}})),r('cd','East corridor',7.5,-8.6,9.6,-6.4,'walnut','#5a2925',{lamp:false}),r('gu2','The green bedroom',9.6,-Z,17,-6.4,'parquet',...wal('#3f5a4a',{finish:fr('#3f5a4a','#b3a88d',1.7)})),r('alf',"Alfred's rooms",17,-Z,X,-6.4,'walnut',...wal('#5c5146',{finish:fr('#5c5146','#3a2416',1.7)}))],
   uo=[['p',-7.5,-4.4,1.3],['p',7.5,-4.4,1.3],['d',-10.4,-3.6,1.1],['p',-7.5,-7.8,1.2],['p',7.5,-7.8,1.2],['p',-9.6,-6.4,2.4],['p',8.55,-6.4,1.5],['a',-10.4,3,1.7],['d',-13.6,-.4,1.1],['d',11.4,-3.6,1.0],['d',19.8,-3.6,1.0],['a',11.4,Z-6,1.9],['d',20,Z-6,1.0],
     ['d',-19.8,-6.4,1.1],['d',-15.8,-9,.95],['d',-9.4,-8.6,1.0],['d',1,-8.6,1.0],['d',6.4,-8.6,.95],['d',12.6,-6.4,1.0],['d',20,-6.4,1.0]];
  for(const x of [-20.6,-15.7,-10.6,10.6,15.7,20.8])uo.push(['w',x,Z,1.6,.6,3.1]);for(const z of [6,11,-.6,-10.6])uo.push(['w',-X,z,1.5,.6,3.1]);for(const z of [11.4,3,-10.6])uo.push(['w',X,z,1.5,.6,3.1]);uo.push(['w',-X,-5,1.2,.6,3.1],['w',X,-5,1.2,.6,3.1]);for(const x of [-19.9,-13.8,-7.4,1,7.3,13.3,20.4])uo.push(['w',x,-Z,x===-13.8||x===7.3?1.1:1.6,.8,3.1]);
  const F=new OldFloor(u);{const {put,blk,use,art,pot}=kit(F),bed=(k,x,z,f,label,w=2.45,d=2.5,nd=.26)=>{const s=F.set(x,z,f);s.p(k,0,d/2+.02);s.b(-w/2,0,w/2,d+.05);for(const q of [-1,1]){s.p('wmNight',q*(w/2+.36),nd);s.b(q*(w/2+.06),0,q*(w/2+.66),nd+.3);}s.use('sleep',label,0,d/2,w/2+1.0,d*.6,[-w/2,0,w/2,d],0,1.2);return s;};
    for(const [k,L] of [['wmUpBlue',[[-20.6,Z,'n'],[-15.7,Z,'n'],[-10.6,Z,'n'],[-X,6,'e'],[-X,11,'e'],[-X,-10.6,'e'],[-19.9,-Z,'s'],[-7.4,-Z,'s'],[20.4,-Z,'s'],[X,-10.6,'w']]],['wmUpRed',[[10.6,Z,'n'],[15.7,Z,'n'],[20.8,Z,'n'],[X,11.4,'w'],[X,3,'w']]],['wmUpGreen',[[1,-Z,'s'],[13.3,-Z,'s']]]])for(const [x,z,f] of L)F.set(x,z,f).p(k,0,.18);
    for(const [x,z] of [[11.6,2.4],[19.8,2.4],[-19.8,-10.4],[-7.4,-11.4],[1,-11.4],[13.3,-10.4],[20.4,-10.4],[-10.6,-.4],[-18.8,-.4],[-16.5,-5],[-11.5,-5],[13,-5],[19.6,-5]])F.over_('wmLight',x,z,1.25);
    // the gallery looks down into the hall
    use('mlview','The gallery rail',2,-3.4,2,-4.1,4,.3,1.2);art('unPaint3',-5.4,-8.6,'s',1.35);art('unPaint2',3.6,-8.6,'s',1.35);
    for(const [k,x] of [['unPaint1',-17.4],['unPaint4',-13]])art(k,x,-6.4,'s',1.35);art('unPaint3',16,-6.4,'s',1.35);art('unPaint1',14.6,-3.6,'n',1.35);for(const x of [-22,22.2]){put('bust',x,-5,x<0?E:-E,1.0);put('wmPlinth',x,-5);blk(x,-5,.55,.55);}
    F.over_('wmChand',0,6.2,2.6);   // the hall's great light again: the ground floor's ceiling is put away while he is up here
    // Bruce and Selina's room
    bed('wmBed',-X,8.5,'e','The master bed',2.6,2.7,.58);put('wmRugBed',-20.0,8.5,E);{const s=F.set(-7.5,8.6,'w');s.p('wmFireM',0,.45);s.b(-1.35,0,1.35,.9);s.p('mirror',0,.08,0,1.4);s.use('mlread','The bedroom fire',0,.4,0,1.7,[-1.3,0,1.3,.9],0,1.4);}
    for(const [x,z,a] of [[-10.6,6.9,E-.5],[-10.6,10.4,E+.5]]){put('unWing',x,z,a);blk(x,z,.95,.95);}use('mlread','A chair by the fire',-10.6,6.9,-11.8,7.1,.9,.9,1.2);put('unChester',-15.7,12.7,PI);blk(-15.7,12.7,2.15,1);use('nap','The window sofa',-15.7,12.7,-15.7,11.5,2.1,.9,1);{const s=F.set(-18.6,3,'s');s.p('dresser',0,.3);s.b(-.78,0,.78,.6);s.p('cvase3',-.4,.3,0,.82);}art('unPaint4',-15.6,3,'s',1.45);F.over_('wmLight',-15.7,8.6,1.25);pot(-23.3,13.6);
    // dressing room, bath
    for(const z of [-1.9,.5])F.set(-7.5,z,'w').p('wmWard',0,.36),blk(-7.95,z,.8,2.2);F.set(-13.6,1.7,'e').p('mlMirror',0,.14);blk(-13.2,1.7,.4,.9);put('ottoman',-10.6,-.4);blk(-10.6,-.4,.7,.6);use('dress','The wardrobes',-8,-1.9,-9.3,-1.9,.7,2.1,2.2);
    F.tub(-18.8,3,'n');F.sink(-16.6,-3.6,'s',true);F.sink(-19,-3.6,'s',true);F.toilet(-X,-2.8,'e');F.shower(-22.6,3,'n');F.towel(-13.6,1.7,'w');put('ciRug',-18.8,-.4,0,0,{w:2.4});
    // the children's rooms
    bed('wmBedG',15.7,4.4,'w',"Damian's bed",2.0,2.5);F.desk(7.5,3.6,'e',{k:'xDesk'});F.set(7.5,-.6,'e').p('wmBlades',0,.12,0,1.0);F.closet(14.2,-3.6,'s',1.8);put('wmRugG',11.6,1.0);art('unPaint2',9.4,Z-6,'n',1.4);
    bed('wmBedP',X,.0,'w',"Helena's bed",2.0,2.5);F.desk(15.7,3.4,'e',{k:'xDesk'});F.closet(17.4,-3.6,'s',1.8);F.set(17.6,Z-6,'n').p('shelves3',0,.35);blk(17.6,Z-6.45,2.1,.7);put('wmRugP',19.6,4.0);F.set(15.7,.2,'e').p('wmBows',0,.1,0,1.15);put('unWing',22.6,6.6,-E-.6);blk(22.6,6.6,.95,.95);use('mlread','Armchair',22.6,6.6,21.4,6.4,.9,.9,1);
    // the long room: mats, a rack of staves, a bar and mirrors, a bench
    for(const x of [12.2,17.0])put('wmMat',x,11.6);F.set(X,11.4-2.0,'w').p('wmStaves',0,.2);blk(X-.4,9.4,.6,1.7);use('mllift','The staves',X-.4,9.4,22.4,9.4,.6,1.6,2);F.set(7.5,11.4,'e').p('wmBarre',0,.2);blk(7.9,11.4,.5,3.4);put('mlBench',15.6,Z-5.4+.1);blk(15.6,Z-5.3,1.9,.65);put('wmDummy',21.4,12.4,-E);blk(21.4,12.4,.8,.8);use('sctrophy2','The training post',21.4,12.4,20.2,12.2,.8,.8,1.9);
    // the guest rooms and the rest
    bed('gbed',-X+.34,-10.6,'e','The blue bed',2.0,2.7);put('ciRug',-19.6,-10.4);F.set(-15.8,-11.8,'w').p('wmWard',0,.36);blk(-16.25,-11.8,.8,2.2);put('armchair',-17.2,-7.4,-2.4);blk(-17.2,-7.4,.95,.95);
    F.tub(-13.8,-Z,'s');F.toilet(-11.8,-9.0,'w');F.sink(-13.4,-6.4,'n',true);F.towel(-11.8,-10.8,'w');
    bed('wmBedN',-3,-11.6,'w',"Cassandra's bed",2.0,2.5);F.desk(-11.8,-11.6,'e',{k:'xDesk'});put('wmMat',-8.2,-11.4,E,0,{w:2.6});F.closet(-6,-8.6,'n',1.8);
    F.crib(5,-12.6,'w');put('horse',2.6,-10,-.6,0,{h:.95});blk(2.6,-10,1.0,.7);put('mlBigbear',-1.9,-13.2,.6);blk(-1.9,-13.2,1.3,1.2);use('mlbear','An old bear',-1.9,-13.2,-1.0,-12.0,1.2,1.1,1.6);put('unWing',3.6,-9.6,-2.6);blk(3.8,-9.5,.9,.9);put('wmRugG',1.4,-11.8,0,0,{w:3.4});F.set(-3,-10.2,'e').p('shelves3',0,.35);blk(-2.5,-10.2,.7,2.1);
    F.tub(7.3,-Z,'s');F.toilet(9.6,-10.2,'w');F.sink(5,-10.6,'e');F.towel(9.6,-12.6,'w');
    bed('gbed',17,-10.6,'w','The green bed',2.0,2.7);F.set(9.6,-10.6,'e').p('wmWard',0,.36);blk(10.05,-10.6,.8,2.2);put('armchair',11.0,-13.2,.6);blk(11,-13.2,.95,.95);put('ciRug',13,-10.4);
    bed('wmBedN',X-.34,-11.6,'w',"Alfred's bed",2.0,2.5);F.desk(17,-11.6,'e',{k:'xDesk'});F.set(22.4,-6.4,'n').p('wmBooks',0,.27,0,0,{w:1.9});blk(22.4,-6.9,2,.6);put('unWing',18.2,-7.6,2.4);blk(18.2,-7.5,.9,.9);use('mlread',"Alfred's chair",18.2,-7.6,19.2,-8.4,.9,.9,1.2);}
  const mk=(R,op,Fl,h,y,s=[])=>{const {walls:w,lost}=walls(R,op);for(const q of w){if(q.t)q.t=q.ext?.5:.2;for(const k of q.open||[]){if(k.kind==='arch')k.h=y?2.7:3.3;if(k.kind==='door')k.h=y?2.35:k.w>2?3.3:2.6;}}return [{y,h,rooms:R,walls:w,stairs:s,items:Fl.items,over:Fl.over||[],blocks:Fl.blocks,uses:Fl.uses,rods:[]},lost];};
  const [f0,l0]=mk(g,go,G,H,0,[st]),[f1,l1]=mk(u,uo,F,HU,WAYNE_Y[1]);
  return {cell:.25,floors:[f0,f1],lost:[...l0,...l1],name:'wayne',title:'Wayne Manor',spawn:[0,12.9,0],door:[0,Z-.1,0,0,-1.0],rail:'#2a1a11',bed:[-22.6,8.5,1,1.9,2.2,[-19.9,10.6,1]],
    spots:{batman:[-9.6,-12.2,0,-E],batmanDesk:[-12,-11.65,0,0],alfred:[1.6,10.6,0,0],alfredPantry:[21.2,.6,0,-E],selina:[-14.8,3.9,0,0],damian:[13.6,11.4,1,E],helena:[18.8,11.6,1,-E],cass:[-8.2,-10.6,1,0],dick:[13.2,-2.6,0,-E],kate:[-18.6,-10.4,0,-E],clock:[-9.4,-10.6,0,E]}};}
