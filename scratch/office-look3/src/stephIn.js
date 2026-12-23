// The inside of S.T.E.P.H.A.N.I.E.'s house (REQUESTS "STEPHANIE'S HOUSE: REDO FROM SCRATCH"; owner, 2026-12-22: "big big modern house with a lot of
// tech. she has a puppy… the lab should have a secret hidden elevator to go down… only stephanie malaysia, and robot can come upstairs to house").
// Plans as data like the other homes (neighborPlans.js), so test-steph-in.mjs proves every room and piece can be walked to. The glass is where the model
// outside has it (tools/city/steph.py FACES). Written with the front door at +z, then turned half round to face the road (half()).
import {walls,Floor} from './neighborPlans.js';
import {facade,kit} from './dionIn.js';
const PI=Math.PI,E=PI/2;
export const SLEVEL=[0,4.4,8.6],SCLEAR=[3.86,3.66,3.25];
const FACE=[
  {S:{at:12,k:[[-19.6,-6.4,'g'],[-5,5,'g'],[9.4,19.6,'g']]},N:{at:-12,k:[[-19.6,-8,'g'],[-6.6,6.6,'g'],[8,19.6,'g']]},W:{at:-21,k:[[1,10.8,'g'],[-10.8,-1,'g']]},E:{at:21,k:[[-10.8,-4.5,'g']]}},
  {S:{at:12,k:[[-19.6,-7,'g'],[-5,5,'g'],[7,19.6,'g']]},N:{at:-12,k:[[-19.6,-5,'g'],[-3,3,'g'],[5,19.6,'g']]},W:{at:-21,k:[[2,10.8,'g'],[-10.8,-2,'g']]},E:{at:21,k:[[2,10.8,'g'],[-10.8,-2,'g']]}},
  {S:{at:5,k:[[-9,9,'g']]},N:{at:-7,k:[[-9,9,'g']]},W:{at:-9,k:[[-7,5,'g']]},E:{at:9,k:[[-7,5,'g']]}}];
// everything half round: (x,z) → (−x,−z)
const HD={n:'s',s:'n',e:'w',w:'e'},TB=([a,b,c,d])=>[-c,-d,-a,-b];
export function half(p){for(const f of p.floors){f.rooms=f.rooms.map(r=>({...r,x0:-r.x1,x1:-r.x0,z0:-r.z1,z1:-r.z0,...(r.well?{well:TB(r.well)}:{})}));f.walls=f.walls.map(w=>({...w,a:[-w.a[0],-w.a[1]],b:[-w.b[0],-w.b[1]]}));
    f.stairs=f.stairs.map(s=>({...s,x:-s.x,z:-s.z,dir:HD[s.dir]}));f.items=f.items.map(i=>({...i,x:-i.x,z:-i.z,yaw:i.yaw+PI}));if(f.over)f.over=f.over.map(i=>({...i,x:-i.x,z:-i.z,yaw:(i.yaw||0)+PI}));f.blocks=f.blocks.map(TB);f.rods=(f.rods||[]).map(r=>({...r,x:-r.x,z:-r.z}));
    f.uses=f.uses.map(u=>{const [a,y0,b,c,y1,d]=u.box;return {...u,x:-u.x,z:-u.z,go:[-u.go[0],-u.go[1]],box:[-c,y0,-d,-a,y1,-b]};});}
  p.spawn=[-p.spawn[0],-p.spawn[1],p.spawn[2]];const D=p.door;p.door=[-D[0],-D[1],D[2],-D[3],-D[4]];const b=p.bed;p.bed=[-b[0],-b[1],b[2],-b[3],-b[4]];p.bedBox=b[5];
  p.spots=Object.fromEntries(Object.entries(p.spots).map(([k,[x,z,f,y=0]])=>[k,[-x,-z,f,y+PI]]));return p;}

// a modern wardrobe (tools/interiors/steph.py) on wall f
export function robe(F,x,z,f){const s=F.set(x,z,f);s.p('stWardrobe',0,.33);s.b(-1.1,0,1.1,.66);}
export function stephPlan(){const [H0,H1,H2]=SCLEAR,G=new Floor(0,[21,-12,12]),U=new Floor(1,[21,-12,12]),R=new Floor(2,[9,-7,5]);
  const W='#e6e5e3',o={trim:'#f3f2f0',crown:false,door:'#e9e7e4'},r=(id,name,x0,z0,x1,z1,floor,wall,e={})=>({id,name,x0,z0,x1,z1,floor,wall,...o,trim:e.trim||wall,...e});
  const slats=(mat='lightoak',e={})=>({style:'slats',mat,y1:2.9,...e}),fr=(fill,rail,e={})=>({style:'frames',fill,rail,...e});
  // ============================================================ the ground floor
  const g=[r('foyer','Entrance hall',-5,5.2,5,12,'marblehome',W,{ceil:false,lights:false,lamp:14}),
    r('living','Living room',-21,1,-5,12,'oak','#dedbd6',{lamp:22}),r('dining','Dining room',-21,-12,-7.5,1,'oak','#d5d2cf',{lamp:16,finish:slats('lightoak',{y1:3.1,back:'#3a2c22'})}),
    r('kitchen','Kitchen',-7.5,-12,7,-3.5,'marblehome',W,{lamp:18}),r('hall','Hall',-7.5,1,-5,5.2,'marblehome',W,{g:'hall',lamp:false}),r('hall2','Hall',-7.5,-3.5,7,1,'marblehome',W,{g:'hall',lamp:14}),r('hall3','Hall',-5,1,7,5.2,'marblehome',W,{g:'hall',lamp:10}),
    r('study',"Stephanie's study",7,3,21,12,'walnut','#33343c',{lamp:16,trim:'#25262c',finish:slats('walnut',{y1:3.0,back:'#15110e'})}),
    r('shaft','Behind the bookcase',7,.2,9.8,3,'sealed','#23252c',{lamp:6,lampColor:0xff8fc0,trim:'#1b1c21'}),
    r('powder','Powder room',9.8,.2,12.6,3,'blackmarble','#2d2a33',{lamp:5,trim:'#201e25'}),
    r('side','Side hall',7,-3.6,12.6,.2,'marblehome',W,{lamp:9}),
    r('brain','The brain room',12.6,-3.6,21,3,'labresin','#c9cdd4',{lamp:14,lampColor:0xe6f0ff,trim:'#8b919c',finish:{style:'flush',fill:'#e6e9ee',low:'#cfd5de',step:1.4,line:'#ff86b8'}}),
    r('play','The play room',7,-12,21,-3.6,'navycarpet','#2c2b38',{lamp:13,lampColor:0xffb4dc,trim:'#201f2a'})];
  const go=[['p',-5,8.6,3.4],['p',0,5.2,6],['p',-7.5,-1.6,2.6],['p',4,-3.5,4.4],['d',7,4.2,1.1],['p',7,-1.7,2],['d',11.2,.2,.9],['p',12.6,-1.4,1.7],['p',9.4,-3.6,2.4],['p',8.4,3,1.5],['a',-18.7,1,2.2]];
  const gd=[['S',0,2.6],['N',0,3.2]];
  {const {put,blk,use,wall,art,pot,drape}=kit(G);
    // ---- the entrance hall: two storeys of light, a hologram of the land under it
    put('stHolo',0,8.7);blk(0,8.7,1.9,1.9);use('stholo','The hologram table',0,8.7,0,7.2,1.8,1.8,1.6);pot(-4.3,11.2);pot(4.3,11.2);pot(-4.35,5.9,'pplant1');wall('console',5,9.6,'w',1.4,.42);art('mlArt5',5,9.6,'w',1.25);
    // ---- the living room: the smart wall, two curved sofas, the puppy's corner by the window
    wall('stMedia',-13,1,'s',5.2,.5).use('tv','The smart wall',0,.3,0,1.6,[-2.4,0,2.4,.55],0,2.7);put('dnRug',-13,5.0);put('dnSofa',-13,7.1,PI);blk(-13,7.05,4.5,1.6);use('nap','Sofa',-13,7.05,-13,5.75,4.4,1.5,1);put('dnCtable',-13.15,4.5);blk(-12.95,4.45,1.9,1.3);
    put('xArm',-16.6,4.4,E);put('xArm',-16.6,6.0,E);blk(-16.6,5.2,1,2.5);use('mlread','Armchair',-16.6,6,-15.5,6.2,.9,.9,1);put('lounge',-9.2,4.8,-E);blk(-9.2,4.8,1,1);use('hwait','Lounge chair',-9.2,4.8,-10.2,5,1,1,1);
    put('stPupbed',-19.6,10.2,E+.4);blk(-19.6,10.2,.95,.95);use('stpupbed',"The puppy's bed",-19.6,10.2,-18.5,9.8,1,1,.5);put('stPuptoys',-17.4,11.2);blk(-17.2,11.2,.9,.55);use('stpup',"The puppy's toys",-17.4,11.2,-17.2,10.1,1,.6,.5);
    put('xArc',-9.9,8.6,-E);blk(-9.9,8.6,.6,.6);wall('shelves3',-5,3.0,'w',1.3,.4);put('mcab',-13,8.35,0);blk(-13,8.35,2.4,.5);put('cvase4',-13.8,8.35,0,.78);put('sframe2',-12.3,8.35,0,.78);put('xPiano',-8.3,10.4,-.5);blk(-8.3,10.4,2.3,2.4);use('scpiano','The piano',-8.3,10.4,-9.9,9.9,1.9,1.9,1.4);
    pot(-20.3,1.8);pot(-20.3,6.6,'pplant1');for(const x of [-19,-6.9])drape(x,12,'n');
    // ---- dining for ten, the puppy's bowls along the wall
    put('xRug',-14.6,-6.2,E,0,{w:5});put('dnDtable',-14.6,-6.2);blk(-14.6,-6.2,5,2.9);use('dndine','The dining table',-14.6,-6.2,-14.6,-4.3,4.6,2.4,1.1);for(const q of [-1.3,0,1.3])put('mlPend1',-14.6+q,-6.2,0,2.0+.15*(q?1:0));
    wall('mcab',-13.4,1,'n',2.4,.5);art('mlArt1',-13.4,1,'n',1.35);wall('mkWine',-9.5,1,'n',.5,.6);put('stPupbowl',-8.1,-9.9,-E);blk(-8.05,-9.9,.5,.8);use('stpupfeed',"The puppy's bowls",-8.1,-9.9,-9.1,-9.9,.5,.8,.6);pot(-20.3,-11.3);pot(-8.2,-11.3,'fern');art('mlArt3',-7.5,-5.4,'w',1.35);for(const x of [-19.2,-9])drape(x,-12,'s');
    // ---- the kitchen: white and pale oak, an island for four, breakfast by the garden glass
    G.kitchen(7,-7.7,'w','opfdschb',{style:'k'});G.island(3.1,-7.7,'w',{k:'mkIsland',stools:4});G.nook(-4.4,-9.3,{t:'rtable2'});wall('mkShelf',-7.5,-5.4,'e',1.2,.35,1.5,false);wall('mcab',-7.5,-5.4,'e',2.4,.5);pot(-6.8,-11.3);pot(6.3,-11.3,'pplant1',.3);
    use('stback','Out to the garden',0,-11.9,0,-10.8,3,.4,2.6);for(const x of [-2.6,2.6])drape(x,-12,'s');
    // ---- the hall: the stair, art, a seat
    put('unSettle',5.9,4.7,PI);blk(5.9,4.7,1.9,.65);use('hwait','A seat in the hall',5.9,4.7,5.9,3.7,1.9,.6,1);pot(-6.9,4.6);pot(6.4,.0,'anthurium',.25);
    // ---- her study: a desk of screens, robots on the bench, books on every wall but one shelf that isn't quite straight
    put('scTdesk',14.4,7.4,PI);put('monitor',14.0,7.35,PI,.76);put('monitor',14.8,7.35,PI,.76);put('laptop',14.4,7.05,PI,.76);blk(14.4,7.4,1.7,.9);put('xOChair',14.4,8.5,PI);use('pc',"Stephanie's desk",14.4,7.4,14.4,8.3,1.6,.8,1.4);put('dnRug',14.4,7.6);
    wall('unBookwall',12.6,3,'s',3.05,1.1);wall('unBookwall',17.2,3,'s',3.05,1.1);use('mlread','Her books',12.6,3.6,12.6,4.8,3,1.1,2.6);wall('scWhite',21,7.4,'w',3.64,.12,.0,false);put('unPlanets',18.4,9.6,0,1.0,{w:2.6});put('rtable2',18.4,9.6);blk(18.4,9.6,1.3,1.3);use('unplanets','The planets',18.4,9.6,17.1,9.4,1.3,1.3,2);
    put('unChester',9.3,8.4,E);blk(9.3,8.4,1,2.2);use('nap','Leather sofa',9.3,8.4,10.4,8.4,.9,2,1);put('unGlobe',8.2,11);blk(8.2,11,1.1,1.1);use('unglobe','The globe',8.2,11,9.4,10.8,1.1,1.1,1.4);pot(20.2,11.2);pot(20.3,4,'pplant1');for(const x of [10.4,18.7])drape(x,12,'n');art('mlArt2',7,8.4,'e',1.5);
    use('stcase','The bookcase',8.4,3.2,8.4,4.5,1.7,.45,2.75);                        // the model swings (stephHome.js): it isn't one of the plan's own pieces
    put('stLift',8.4,1.5);use('stlift','The hidden elevator',8.4,1.5,8.4,2.5,1.8,1.8,2.7);
    // ---- the powder room, the brain of the house
    G.toilet(12.6,2.2,'w');G.sink(9.8,1.9,'e');G.towel(9.8,2.75,'e');
    wall('stServer',14.4,3,'n',2.6,.9).use('stserver',"The house's computers",0,.45,0,1.5,[-1.25,0,1.25,.9],0,2.3);wall('stServer',17.3,3,'n',2.6,.9);wall('stDock',20,3,'n',1.15,1.0).use('stdock',"Kayla's charging dock",0,.5,0,1.7,[-.55,0,.55,1],0,2.4);wall('pdConsole',21,-.6,'w',1.8,1.0).use('stserver','The house controls',0,.5,0,1.7,[-.9,0,.9,1],0,1.7);put('gBench',16.6,-3.15);blk(16.6,-3.15,2.5,.8);use('stbench','The workbench',16.6,-3.15,16.6,-2,2.4,.7,1.3);put('pcb',16.1,-3.1,.3,.95);put('meter',17.2,-3.15,0,.95);
    // ---- the play room: the running deck, arcade, pool, a big screen
    put('stVr',18.2,-9);blk(18.2,-9,2.1,2.1);use('stvr','The virtual world',18.2,-9,16.6,-8.6,2,2,2.4);put('dnPool',11.4,-7.4,E);blk(11.4,-7.2,1.75,2.95);use('dnpool','Pool table',11.4,-7.2,9.9,-7.2,1.5,2.7,1);for(const q of [-.6,.6])put('mlPend1',11.4,-7.2+q,0,2.0);
    for(const x of [14.4,15.3])put('dnArcade',x,-4.15,PI);blk(14.85,-4.15,1.8,.9);use('dnarcade','The arcade',14.85,-4.15,14.85,-5.4,1.8,.9,1.9);wall('xTV',20.1,-3.6,'n',1.9,.1,1.0,false);wall('mcab',18.9,-3.6,'n',2.4,.5);put('stSofa',14.6,-10.9);blk(14.6,-10.9,2.7,1.05);use('nap','Sofa',14.6,-10.9,14.6,-9.8,2.6,1,1);pot(7.8,-11.3);pot(20.3,-11.3,'pplant1');for(const x of [9,18.9])drape(x,-12,'s');}
  // ============================================================ upstairs
  const u=[r('main','The main bedroom',-21,1.5,-5,12,'carpetw','#dcd3d3',{lamp:16,finish:slats('lightoak',{y1:2.8,back:'#33261e'})}),r('void','Over the hall',-5,5.2,5,12,'marblehome',W,{void:'up',top:true}),
    r('dress','Dressing room',-21,-3,-9,1.5,'herring','#e3d8d6',{lamp:12}),r('mbath','Main bathroom',-21,-12,-9,-3,'marblehome',W,{lamp:14,finish:{style:'tile',mat:'calacatta',tile:1.8,y1:2.75,tint:'#d8d2ca'}}),
    r('lounge','Upstairs lounge',-9,-12,5,-3,'oak','#d9d6d1',{lamp:15}),
    r('gal','Gallery',-5,1.5,5,5.2,'oak',W,{g:'up',lamp:12}),r('cor','Landing',-9,-1.4,5,1.5,'oak',W,{g:'up',lamp:false,under:true}),r('corw','Landing',-9,-3,-6.2,-1.4,'oak',W,{g:'up',lamp:false,under:true}),r('stv','Stair',-6.2,-3,.7,-1.4,'oak',W,{void:'up'}),r('land','Landing',.7,-3,5,-1.4,'oak',W,{g:'up',lamp:false}),
    r('cor2','Corridor',5,-3,9,3,'oak',W,{lamp:9}),r('gbath','Guest bathroom',5,-12,9,-3,'terrazzo','#dfe2e4',{lamp:8}),r('guest','Guest bedroom',9,-12,21,-1.2,'carpetw','#cfd3d8',{lamp:14}),
    r('kayla',"Kayla's room",9,-1.2,21,3,'labresin','#ecc6d6',{lamp:12,lampColor:0xffd6e8,trim:'#d79fb8'}),r('ward','The fashion room',5,3,21,12,'herring','#ece2e0',{lamp:18}),
    r('balf','Front balcony',-20.6,12,20.6,14.3,'travertine',W,{deck:true,ceil:false,lamp:false,edge:'none'}),r('balb','Back balcony',-20.6,-14.9,20.6,-12,'travertine',W,{deck:true,ceil:false,lamp:false,edge:'none'})];
  const uo=[['d',-7.2,1.5,1.1],['d',-15,1.5,1.2],['d',-15,-3,1.1],['p',2.9,-3,1.8],['p',5,2.25,1.3],['p',5,-2.2,1.2],['d',9,-2.1,1],['d',9,-6,.9],['d',9,1,1],['d',7,3,1.3],['d',-9,.2,.95]],ud=[['S',-13,2.6],['S',13,2.6],['N',0,2.6],['N',15,2.4]];
  {const {put,blk,use,wall,art,pot,drape}=kit(U);
    // ---- the main bedroom: the bed looks out through the balcony; a sitting end, a desk
    U.bed(-13,1.5,'s',{k:'bedK',light:'alamp'});put('dnRug',-13,4.2);put('stSofa',-13,8.3);blk(-13,8.3,2.7,1.05);use('nap','The sofa at the window',-13,8.3,-13,9.4,2.6,1,1);put('mtable2',-13,10.1,0,0,{w:1});blk(-13,10.1,1,.7);art('xTV',-5,8.4,'w',1.15);wall('mcab',-5,8.4,'w',2.4,.5);use('tv','TV',-5.3,8.4,-6.8,8.4,.5,2.2,2.3);
    U.desk(-21,8.6,'e',{k:'xDesk'});put('xArm',-8.4,4.4,-E-.4);blk(-8.4,4.4,.95,.95);use('mlread','Armchair',-8.4,4.4,-9.5,4.7,.9,.9,1);wall('dresser',-21,4.6,'e',1.55,.6);art('mlArt4',-18.3,1.5,'s',1.35);pot(-20.2,11.2);pot(-5.8,11.2);for(const x of [-18.8,-7.8])drape(x,12,'n');
    // ---- hers and Malaysia's dressing room, then the bathroom at the garden glass
    robe(U,-19.2,-3,'s');robe(U,-11.4,-3,'s');robe(U,-18.6,1.5,'n');wall('mlShoes',-11.3,1.5,'n',2.6,.45);wall('stVanity',-21,-.6,'e',1.35,1.3).use('stvanity','The vanity',0,.3,0,1.6,[-.65,0,.65,.5],.4,1.7);put('mlJewel',-14.9,-.7);blk(-14.9,-.7,2.1,1);use('dnwatch','Her jewellery',-14.9,-.7,-14.9,.4,2,.9,1.2);wall('mlMirror',-17.4,-3,'s',.9,.1,0,false);
    {const t=U.set(-15,-8.8,'s');t.p('xTub',0,0);t.b(-.95,-.5,.95,.5);U.uses.push({use:'shower',label:'Bathtub',x:-15,z:-8.8,go:[-15,-7.5],box:[-15.95,0,-9.3,-14.05,.7,-8.3]});}for(const [q,h] of [[-.6,2],[0,1.8],[.6,2]])put('mlPend1',-15+q,-8.8,0,h);put('xRug',-15,-7.6);
    U.sink(-21,-9.4,'e',true);U.sink(-21,-6.4,'e',true);U.shower(-10.2,-12,'s');U.shower(-11.6,-12,'s');U.toilet(-9,-8,'w');U.towel(-9,-10.2,'w');wall('mlHomeShelf',-18.6,-3,'n',2.45,.5);wall('mlBench',-11.6,-3,'n',1.8,.5).use('mlsit','Bench',0,.25,0,1.1,[-.9,0,.9,.5],0,.7);pot(-20.2,-11.3);pot(-9.7,-5.2,'fern');drape(-19,-12,'s');drape(-13.2,-12,'s');
    // ---- the lounge over the garden
    put('xRug',-2.2,-7.2,0,0,{w:4.2});put('xSect',-2.2,-5.6,PI);blk(-2.2,-5.6,3.1,1.7);use('nap','Couch',-2.2,-5.6,-2.2,-6.9,3,1.6,1);put('mtable2',-2.2,-7.8,0,0,{w:1.2});blk(-2.2,-7.8,1.3,.8);put('bowl',-2,-7.8,0,.33);wall('unBookwall',-9,-6.6,'e',3.05,1.1);use('mlread','The shelves',-8.6,-6.6,-7.3,-6.6,.4,3,2.6);put('chess',2.9,-8.6,0,.5);put('mctable1',2.9,-8.6,0,0,{h:.5});blk(2.9,-8.6,.8,.8);put('xArm',2.9,-9.9);put('xArm',2.9,-7.3,PI);blk(2.9,-9.9,.9,.9);blk(2.9,-7.3,.9,.9);use('mlread','The chess chairs',2.9,-7.3,1.8,-7.2,.9,.9,1);pot(-8.3,-11.3);pot(4.3,-11.3,'pplant1');for(const x of [-4,4])drape(x,-12,'s');art('mlArt2',-5.6,-3,'n',1.4);
    // ---- the gallery over the hall
    use('mlview','The rail over the hall',0,5.05,0,4.3,4,.3,1.3);put('unSettle',-3.6,2.1,0);blk(-3.6,2.1,1.9,.6);use('hwait','A seat over the hall',-3.6,2.1,-3.6,3.1,1.9,.6,1);pot(-4.4,4.4);pot(4.4,4.4);art('mlArt3',5,3.7,'w',1.35);art('mlArt5',-9,-2.2,'e',1.35);
    // ---- the guest rooms
    U.bed(21,-6.6,'w',{light:'alamp'});U.dresser(14.6,-1.2,'n','mlArt5');robe(U,18.4,-1.2,'n');put('lounge',11,-10.6,.6);blk(11,-10.6,1,1);use('hwait','Lounge chair',11,-10.6,12.1,-9.8,1,1,1);U.desk(9,-8.6+.1,'e',{k:'xDesk'});pot(20.3,-11.3);for(const x of [11.4,18.8])drape(x,-12,'s');
    U.shower(5.9,-12,'s');U.sink(5,-6.2,'e',true);U.toilet(9,-9.2,'w');U.towel(5,-8.8,'e');
    // ---- Kayla's room: her dock, a rail of bows and aprons, a chair she doesn't need and likes
    wall('stDock',19.8,-1.2,'s',1.15,1.0).use('stdock',"Kayla's charging dock",0,.5,0,1.7,[-.55,0,.55,1],0,2.4);wall('mlRack1',16.6,3,'n',1.5,.6);put('xArm',19.9,2.0,PI+.5);blk(19.9,2,.9,.9);use('mlread',"Kayla's chair",19.9,2,18.7,1.6,.9,.9,1);put('xRugO',17.4,.9);wall('stVanity',12.6,-1.2,'s',1.35,1.3).use('stvanity','The mirror',0,.3,0,1.6,[-.65,0,.65,.5],.4,1.7);art('mlArt3',13,3,'n',1.35);wall('dresser',10.6,3,'n',1.55,.6);
    // ---- the fashion room: rails, forms, a cutting table, a stage to stand on
    for(const [k,x] of [['mlRack1',10],['mlRack2',12.2],['mlRack3',14.4],['mlRack1',16.6]])wall(k,x,3,'s',1.7,.6);use('dnrack2','The new pieces',13.3,3.35,13.3,4.6,6,.6,1.8);wall('mlShoes',21,5.6,'w',2.6,.45);put('dnCut',13.2,7.6);blk(13.2,7.6,2.95,1.55);use('dncut','The cutting table',13.2,7.6,13.2,6.3,2.8,1.5,1.2);for(const [x,z] of [[8.6,10.8],[17.6,10.8]]){put('mlForms',x,z,PI);blk(x,z,1.7,.7);}
    put('dnSew',18.9,8,-E);blk(18.9,8,.9,1.6);put('xOChair',17.8,8,E);use('dnsew','The sewing machine',18.9,8,17.6,8.9,.8,1.5,1.3);wall('mlMirror',5,6.2,'e',1.6,.12,0,false);wall('mlMirror',5,7.2,'e',1.6,.12,0,false);use('stvanity','The long mirrors',5.1,6.7,6.4,6.7,.2,2,2);put('stSofa',8.2,7.6,-E);blk(8.2,7.6,1.05,2.7);use('nap','Sofa',8.2,7.6,7.1,7.6,1,2.6,1);wall('dnBolts',5,10.2,'e',3,.46).use('dnbolts','The wall of cloth',0,.2,0,1.3,[-1.5,0,1.5,.45],0,2.5);pot(20.3,11.2);for(const x of [8.2,18.8])drape(x,12,'n');for(const q of [-.8,.8])put('mlPend1',13.2+q,7.6,0,2.0);
    // ---- the balconies
    put('patio',-6.6,13.3,0,0,{w:1.4});blk(-6.6,13.3,1.5,1.2);put('patio',6.6,-13.6,0,0,{w:1.5});blk(6.6,-13.6,1.6,1.3);use('dnview','The money trees and the lake',-3,-14.4,-3,-13.6,4,.5,1.2);use('dnview','The valley road',13,13.9,13,13.2,4,.5,1.2);for(const x of [-17,17])pot(x,-14,'planter',.35);pot(-17,13.6,'planter',.3);}
  // ============================================================ the roof: the sky lounge, the observatory, the drones' pad
  const t=[r('sky','The sky lounge',-9,-7,9,5,'oak',W,{g:'top',lamp:18}),r('skv','Stair',-1.6,-.75,4.7,.95,'oak',W,{void:'top',top:true}),
    r('tw','Roof terrace',-20.4,-11.5,-9,11.5,'travertine',W,{deck:true,ceil:false,lamp:false,edge:'none',g:'roof'}),r('te','Roof terrace',9,-11.5,20.4,11.5,'travertine',W,{deck:true,ceil:false,lamp:false,edge:'none',g:'roof'}),
    r('ts','Roof terrace',-9,5,9,11.5,'travertine',W,{deck:true,ceil:false,lamp:false,edge:'none',g:'roof'}),r('tn','Roof terrace',-9,-11.5,9,-7,'travertine',W,{deck:true,ceil:false,lamp:false,edge:'none',g:'roof'})];
  // the lounge is four rooms round the hole the stair comes up through
  t.splice(0,1,r('sky','The sky lounge',-9,-7,9,-.75,'oak',W,{g:'top',lamp:18}),r('sky2','The sky lounge',-9,.95,9,5,'oak',W,{g:'top',lamp:14}),r('sky3','The sky lounge',-9,-.75,-1.6,.95,'oak',W,{g:'top',lamp:false}),r('sky4','The sky lounge',4.7,-.75,9,.95,'oak',W,{g:'top',lamp:false}));
  const td=[['S',0,3],['E',-1.8,2.2],['W',-1.8,2.2],['N',0,3]];
  {const {put,blk,use,wall,art,pot,drape}=kit(R);
    put('dnBar',-5.4,-5.0);blk(-5.4,-5.0,4.55,1.95);use('dnbar','The sky bar',-5.4,-4.8,-5.4,-3.2,4.4,1.9,1.3);for(const x of [-6.9,-5.9,-4.9,-3.9])put('xStool',x,-3.55,PI);
    put('dnSofa',4.6,3.6,PI);blk(4.6,3.55,4.5,1.6);use('nap','The sky sofa',4.6,3.5,4.6,2.2,4.4,1.5,1);put('stSofa',-5.2,3.9,PI);blk(-5.2,3.9,2.7,1.05);use('nap','Sofa',-5.2,3.9,-5.2,2.8,2.6,1,1);put('mtable2',-5.2,2.0,0,0,{w:1});blk(-5.2,2.0,1,.7);put('xArm',5.3,-4.8,.3);put('xArm',7.3,-4.5,-.5);blk(5.3,-4.8,.95,.95);blk(7.3,-4.5,.95,.95);use('mlread','Armchairs',5.3,-4.8,5.4,-3.7,.9,.9,1);pot(8.3,-6.3);pot(-8.3,4.3,'pplant1');
    // the observatory (the model on the roof has the walls and the telescope): he steps in through its door and looks
    for(let k=0;k<44;k++){const a=k/44*2*PI;if(Math.abs(Math.atan2(Math.sin(a-PI),Math.cos(a-PI)))<.25)continue;blk(15+3.7*Math.cos(a),-1+3.7*Math.sin(a),.62,.62);}blk(15.4,-1,2.4,2.2);use('unscope','The telescope',15.4,-1,13.4,-1,2.2,2.2,2.6);
    blk(-16.5,-1.5,3.6,3.6);use('stdrone','The drones',-16.5,-1.5,-13.9,-1.5,3.6,3.6,.8);blk(-19.4,-9,1.6,1.6);
    use('dnview','The lake and the golf course',0,-11.4,0,-10.6,7,.4,1.2);use('dnview','Empire Hills',0,11.4,0,10.6,7,.4,1.2);put('patio',-13.6,7.4,0,0,{w:1.8});blk(-13.6,7.4,1.9,1.6);put('patio',13.6,7.4,0,0,{w:1.8});blk(13.6,7.4,1.9,1.6);for(const [x,z] of [[-11,-10],[11,-10],[-5,9.6],[5,9.6]])pot(x,z,'planter',.5);}
  const st=[{x:-6.1,z:-2.2,dir:'e',w:1.45,to:1,steps:24,run:.28,rail:'r',tread:'floor:oak'},{x:4.6,z:.1,dir:'w',w:1.45,to:2,steps:22,run:.28,rail:'r',tread:'floor:oak'}];
  const heads=[[],[[.7,-2.2,1.4]],[[-1.6,.1,1.4]]],lost=[],pads=[[],[],[]];
  const F=[[G,g,go,gd,[st[0]]],[U,u,uo,ud,[st[1]]],[R,t,[],td,[]]].map(([f,rooms,op,doors,stairs],i)=>{const q=walls(rooms,op);lost.push(...q.lost);const ws=facade(i,rooms,q.walls,doors,FACE,'#eceae7');for(const d of doors)if(!d.used)lost.push(d);
    for(const [x,z,w] of heads[i]){const h=ws.find(k=>k.rail&&(Math.abs(k.a[1]-k.b[1])<.01?Math.abs(k.a[1]-z)<.02&&x>k.a[0]&&x<k.b[0]:Math.abs(k.a[0]-x)<.02&&z>k.a[1]&&z<k.b[1]));if(!h){lost.push(['rail',x,z,w]);continue;}const L=Math.abs(h.b[0]-h.a[0])+Math.abs(h.b[1]-h.a[1]),at=Math.abs(h.a[1]-h.b[1])<.01?x-h.a[0]:z-h.a[1];
      const s0=Math.max(0,at-w/2),s1=Math.min(L,at+w/2);h.open=[{at:(s0+s1)/2,w:s1-s0}];}
    return {y:SLEVEL[i],h:SCLEAR[i],rooms,walls:ws,stairs,items:f.items,blocks:f.blocks,uses:f.uses,rods:f.rods||[]};});
  return half({name:'steph',title:"Stephanie's house",cell:.25,floors:F,lost,spawn:[0,10.8,0],door:[0,11.9,0,0,-1.1],bed:[-13,2.9,1,0,1.6,[2.6,2.6,1.3]],
    spots:{stephanie:[-13.1,9.9,0,PI],malaysia:[1.2,-9.6,0,PI],kaylaStart:[-1.4,3.2,0,0],pupbed:[-19.6,10.2,0,E],bowl:[-8.75,-9.75,0,E],case:[8.4,3.22,0,0],caseFront:[8.4,4.5,0,PI],lift:[8.4,1.5,0,0]}});}
