// The four city apartments (owner, 2026-12-23: "Dont have them all in the sam building but they all can have fancy apartments"): A.R.A., A.I.S.H.A., Kobe (India,
// Liz, Isaiah) and DeAndre (Payton, Kasey), each in its own building downtown with its own lobby. Floor 0 is the lobby off the street, floor 1 the apartment high up in the
// same building; the elevator stands in the same spot on both, so it only changes the floor (main.js aptLift). Plans as data like the other homes, so
// test-apts.mjs proves every room and piece can be walked to. The glass is where the model outside has it (tools/city/apts.py). Front = +z, the street.
import {walls,Floor} from './neighborPlans.js';
import {facade,kit} from './dionIn.js';
import {robe} from './stephIn.js';import {dress} from './dress.js';
const PI=Math.PI,E=PI/2;
export {HX,HZ,LOBBY_H,APT_H,APTS,APT_IDS} from './aptSites.js';import {HX,HZ,LOBBY_H,APT_H,APTS,APT_IDS} from './aptSites.js';
const FC=A=>A.glass.map(f=>({S:{at:HZ,k:f.S},N:{at:-HZ,k:f.N},W:{at:-HX,k:f.W},E:{at:HX,k:f.E}}));
const rooms=o=>(id,name,x0,z0,x1,z1,floor,wall,e={})=>({id,name,x0,z0,x1,z1,floor,wall,crown:false,...o,trim:e.trim||o.trim||wall,...e});
const slats=(mat='walnut',e={})=>({style:'slats',mat,y1:2.7,back:'#0f0e0f',...e}),frames=(fill,rail,e={})=>({style:'frames',fill,rail,...e});
const closed={lamp:false,under:true,lights:false};

// put a home together: walls, glass, the elevator in its wall on both floors
function home(id,F,extra){const A=APTS[id],fc=FC(A),lost=[];
  const floors=F.map(([f,rs,op,doors],i)=>{const q=walls(rs,op);lost.push(...q.lost);const [lx,lz,face]=A.lift,vert=face==='e'||face==='w',w=q.walls.find(k=>!k.rail&&(vert?Math.abs(k.a[0]-lx)<.02&&Math.abs(k.b[0]-lx)<.02&&lz>k.a[1]+.7&&lz<k.b[1]-.7:Math.abs(k.a[1]-lz)<.02&&Math.abs(k.b[1]-lz)<.02&&lx>k.a[0]+.7&&lx<k.b[0]-.7));
    if(w)w.open.push({at:vert?lz-w.a[1]:lx-w.a[0],w:1.3,kind:'elevator',h:2.35});else lost.push(['lift',i]);
    const t=f.set(lx,lz,face);t.use('aplift',i?'Elevator: down to the lobby':'Elevator: up to the apartment',0,.05,0,1.1,[-.75,0,.95,.3],0,2.4);
    const ws=facade(i,rs,q.walls,doors,fc,extra.out);for(const d of doors)if(!d.used)lost.push(d);
    return {y:i?A.y:0,h:i?APT_H:LOBBY_H,rooms:rs,walls:ws,stairs:[],items:f.items,blocks:f.blocks,uses:f.uses,rods:f.rods||[]};});
  return dress({name:id,title:A.title,cell:.25,floors,lost,spawn:[0,9.2,0],door:[A.door,HZ-.1,0,0,-1.1],bed:extra.bed.slice(0,5),bedBox:extra.bed[5],spots:extra.spots},{floors:F.map(q=>q[0]),seed:id.length});}
// a big bed with nightstands: k piece, d its length, w half its width
const bigbed=(F,x,z,f,label,{k='bedK',w=1.25,d=2.5,mid=1.38,night='night',lamp='alamp'}={})=>{const q=F.set(x,z,f);q.p(k,0,mid);q.b(-w-.05,0,w+.05,d);for(const v of [-w-.38,w+.38]){q.p(night,v,.36);q.p(lamp,v,.34,0,.58);q.b(v-.3,0,v+.3,.6);}
  const p=F.pt(x,z,f,0,mid),go=F.pt(x,z,f,w+.55,1.5),a=F.pt(x,z,f,-w,0),b=F.pt(x,z,f,w,d);F.uses.push({use:'bed',label,x:p[0],z:p[1],go,box:[Math.min(a[0],b[0]),0,Math.min(a[1],b[1]),Math.max(a[0],b[0]),1.2,Math.max(a[1],b[1])]});F.bedAt={f:F.i};
  return [p[0],p[1],1,go[0]-p[0],go[1]-p[1],[Math.abs(b[0]-a[0]),Math.abs(b[1]-a[1]),1.3]];};
const seat=(K,k,label,x,z,yaw,w,d,gx,gz,use='mlread')=>{K.put(k,x,z,yaw);K.blk(x,z,w,d);K.use(use,label,x,z,gx,gz,w,d,1);};

// ================================================================================ A.R.A.: The Obsidian. Black marble, gold, wine velvet, the whole skyline
export function araPlan(){const L=new Floor(0,[HX,-HZ,HZ]),U=new Floor(1,[HX,-HZ,HZ]),BK='#1b1a1c',WN='#3a1420',GD='#b98f45',r=rooms({trim:GD,door:'#141314'});
  const l=[r('core','Elevator shaft',-3,-11,3,-7.4,'sealed',BK,closed),r('svl','Service stair',-6,-11,-3,-7.4,'sealed',BK,closed),r('svr','Plant room',3,-11,6,-7.4,'sealed',BK,closed),
    r('hall','The lobby',-6,-3,6,11,'blackmarble',BK,{g:'lob',lamp:20,lampColor:0xffd9a0,finish:frames('#201e20',GD,{step:1.6})}),r('lifts','Elevator hall',-6,-7.4,6,-3,'blackmarble',BK,{g:'lob',lamp:12,lampColor:0xffd9a0}),
    r('lounge','The wine lounge',-14,1.5,-6,11,'walnut',WN,{lamp:13,lampColor:0xffb98a,finish:slats('walnut',{y1:3.0})}),r('bar','The residents’ bar',-14,-11,-6,1.5,'walnut','#241a1b',{lamp:12,lampColor:0xffb27a}),
    r('mail','Mail and parcels',6,3.4,14,11,'blackmarble','#242225',{lamp:12}),r('wc','Restroom',6,-1.2,14,3.4,'blackmarble','#2a2528',{lamp:9}),r('gym','Residents’ gym',6,-11,14,-1.2,'rubber','#29282b',{lamp:14})];
  const lo=[['p',-6,6,4.4],['a',-10,1.5,2],['p',-6,-5,2.2],['p',6,8,2.4],['d',6,.8,.95],['a',6,-4.6,1.7]],ld=[['S',0,2.4]];
  {const K=kit(L),{put,blk,use,wall,art,pot,drape}=K;
    put('dnChand',0,4.6,0,.55);put('cxCtable',0,4.6,0,0,{w:1.5});blk(0,4.6,1.5,1.5);put('cvase1',0,4.6,0,.76);
    put('fdDesk',3.7,1.2,-E,0,{w:2.8});blk(3.7,1.2,1.2,2.9);use('hwait','The doorman’s desk',3.7,1.2,2.2,1.2,1.1,2.8,1.2);
    wall('unSettle',-6,.2,'e',1.96,.6);use('hwait','Bench',-5.6,.2,-4.6,.2,.6,1.9,1);art('jkArt1',-6,2.6,'e',1.5);art('hframe1',6,4.6,'w',1.5);for(const x of [-5.3,5.3])pot(x,10.2);for(const x of [-5.2,5.2])pot(x,-3.6,'pplant1');
    wall('console',3.6,-7.4,'s',1.4,.42);art('mirror',3.6,-7.4,'s',1.1);wall('console',-3.6,-7.4,'s',1.4,.42);art('mirror',-3.6,-7.4,'s',1.1);
    // the wine lounge
    put('dnRug',-10,6.3);put('unChester',-10,8.3,PI,0,{w:2.4});blk(-10,8.3,2.5,1.1);use('nap','Leather sofa',-10,8.3,-10,7.1,2.4,1,1);put('mtable2',-10,6.2,0,0,{w:1.3});blk(-10,6.2,1.35,.8);seat(K,'unWing','Wing chair',-12.4,5.8,E,.9,.9,-12.4,4.8);seat(K,'unWing','Wing chair',-7.8,5.2,-E,.9,.9,-7.8,4.2);
    wall('mkWine',-14,9.6,'e',.6,.6);wall('mkWine',-14,3.2,'e',.6,.6);wall('unBookwall',-12.2,1.5,'s',3.05,1.1);pot(-6.7,10.3);for(const x of [-13.2,-6.9])drape(x,11,'n');
    // the bar
    put('dnBar',-10.4,-9.2,0,0);blk(-10.4,-9.3,4.5,2.4);use('clbar','The residents’ bar',-10.4,-9,-10.4,-7.2,4.3,1.8,1.3);for(const [x,z] of [[-12,-3.2],[-8.4,-3.2]]){L.nook(x,z,{t:'rtable2'});}pot(-6.8,-10.3);pot(-13.3,.8);art('jkArt2',-14,-1.4,'e',1.35);
    // mail
    wall('pwLockers',9,3.4,'s',1.9,.6);wall('pwLockers',11.2,3.4,'s',1.9,.6);use('hwait','Your mailbox',9,3.9,9,4.9,1.8,.6,2);wall('mlBench',14,8,'w',1.8,.5).use('mlsit','Bench',0,.25,0,1.1,[-.9,0,.9,.5],0,.7);put('mtable2',10,8.2,0,0,{w:1.4});blk(10,8.2,1.5,.9);pot(13.2,10.2);art('hframe3',14,5.4,'w',1.4);
    // restroom, gym
    L.toilet(13.2,-1.2,'s');L.toilet(11.6,-1.2,'s');L.sink(9.6,3.4,'n',true);L.towel(7.6,3.4,'n');pot(13.3,2.7,'pplant1',.3);
    for(let k=0;k<3;k++){put('dnTread',8.1+k*1.5,-9.4,PI);blk(8.1+k*1.5,-9.4,1.05,2.05);}use('dntread','Treadmill',8.1,-9.4,8.1,-7.9,1,1.9,1.6);put('dnRack',12.2,-4.2,-E);blk(12.2,-4.2,2.6,2.7);use('dnrack','Power rack',12.2,-4.2,10.4,-4.2,2.4,2.4,2.4);put('dnBike',13,-9.4,PI);blk(13,-9.4,.75,1.4);use('dnbike','Spin bike',13,-9.4,13,-8.2,.7,1.3,1.5);wall('mlWeights',8.4,-1.2,'n',1.9,.6).use('mllift','Dumbbells',0,.3,0,1.3,[-.9,0,.9,.6],0,1.3);}
  // ---- her apartment
  const o={g:'open',finish:undefined},u=[r('core','Elevator shaft',-3,-11,3,-7.4,'sealed',BK,closed),
    r('foyer','Entrance',-3,-7.4,3,-2.6,'blackmarble',BK,{lamp:11,lampColor:0xffd9a0,finish:frames('#201e20',GD,{step:1.5})}),r('hallw','Hall',-7,-7.4,-3,-2.6,'blackmarble',BK,{lamp:8,lampColor:0xffd9a0}),r('powder','Powder room',-7,-11,-3,-7.4,'blackmarble',WN,{lamp:6}),
    r('office','Her office',-14,-11,-7,-2.6,'walnut','#26232a',{lamp:13,finish:slats('walnut',{face:[1,0]})}),
    r('gallery','The gallery',-4,-2.6,14,2.6,'herring','#2b2829',{...o,lamp:15}),r('living','Living room',-4,2.6,8,11,'herring','#2b2829',{...o,lamp:20,lampColor:0xffe2b8}),r('dining','Dining room',8,2.6,14,11,'herring','#2b2829',{...o,lamp:13,lampColor:0xffe2b8}),
    r('kitchen','Kitchen',3,-11,14,-2.6,'blackmarble','#242224',{lamp:18}),
    r('bath','Her bathroom',-14,-2.6,-9,2.6,'blackmarble','#321721',{lamp:11,lampColor:0xffd2b0}),r('closet','Her dressing room',-9,-2.6,-4,2.6,'blackcarpet','#2c2023',{lamp:11,lampColor:0xffe0c4}),
    r('bed','Her bedroom',-14,2.6,-4,11,'blackcarpet',WN,{lamp:15,lampColor:0xffb88c,finish:slats('walnut',{face:[1,0]})})];
  const uo=[['p',0,-2.6,3.6],['p',-3,-5,2.4],['d',-7,-5,.95],['d',-5,-7.4,.9],['p',8.4,-2.6,4.6],['d',-6.4,2.6,.95],['d',-11.4,2.6,.95],['d',-4,5.4,1.05]];let bed;
  {const K=kit(U),{put,blk,use,wall,art,pot,drape}=K;
    wall('console',3,-5,'w',1.4,.42);art('mirror',3,-5,'w',1.1);put('mlPend2',0,-5,0,1.7);pot(2.4,-3.2);wall('unCard',-7,-3.4,'e',.1,.1,0,false);
    // living: the wine velvet sofa facing the fire, the piano in the corner of the glass
    put('dnRug',1.8,6.2);put('dnSofa',1.8,8.4,PI);blk(1.8,8.35,4.5,1.6);use('nap','Her sofa',1.8,8.3,1.8,7,4.4,1.5,1);put('dnCtable',1.7,5.7);blk(1.85,5.65,1.9,1.3);seat(K,'jkArm','Velvet armchair',-1.8,6,E,1.05,1.05,-1.8,4.9);seat(K,'jkArm','Velvet armchair',5.4,6,-E,1.05,1.05,5.4,4.9);
    put('xPiano',-2.4,9.6,.6);blk(-2.4,9.6,2.1,2.1);use('scpiano','Her piano',-2.4,9.6,-2.7,8.0,1.7,1.7,1.4);pot(7.3,10.2);put('xArc',5.2,9.0,-E);blk(5.2,9,.6,.6);for(const x of [-3.0,7.6])drape(x,11,'n');
    // gallery: the fire, the television, paintings
    wall('xFire',4.4,-2.6,'s',2.84,.86).use('mlread','The fire',0,.4,0,1.7,[-1.4,0,1.4,.9],0,1.2);put('xTV',4.4,-2.44,0,1.42);use('tv','TV',4.4,-2.4,4.4,-.7,2.2,.4,2.4,1.3);
    wall('mcab',-4,0,'e',2.4,.5);art('jkArt2',-4,0,'e',1.4);art('jkArt3',14,-2.2,'w',1.4);pot(13.3,2.1,'pplant1');use('dnview','The skyline',13.6,0,12.6,0,.4,3,2.6);
    // dining
    put('jkRug',11,6.6);put('dnDtable',11,6.6,E,0,{w:3.6});blk(11,6.6,2.5,4);use('dndine','The dining table',11,6.6,9.2,6.6,2.2,3.6,1.1);for(const q of [-.9,0,.9])put('mlPend1',11,6.6+q,0,1.95);for(const x of [9.2,13.1])drape(x,11,'n');pot(13.3,3.4);
    // kitchen: black and gold, the island
    U.kitchen(14,-6.8,'w','opfdschb');U.island(8.2,-6.9,'w',{k:'mkIsland',stools:4});wall('mkWine',3,-9.6,'e',.6,.6);wall('mcab',3,-5.2,'e',2.4,.5);put('kcoffee',3.34,-5.2,E,.7);use('coffee','The espresso machine',3.35,-5.2,4.5,-5.2,.5,.6,1.2,.7);pot(3.7,-10.3);pot(12.9,-10.4,'anthurium',.25);
    // office
    U.desk(-14,-6.8,'e',{k:'unPdesk'});wall('unBookwall',-11.6,-2.6,'n',3.05,1.1);use('mlread','Her books',-11.6,-3.2,-11.6,-4.6,3,1,2.6);wall('jkConsole',-7,-8.6,'w',2,.48);art('hframe3',-7,-8.6,'w',1.4);seat(K,'unWing','Reading chair',-8.2,-3.8,PI+.6,.9,.9,-8.9,-4.8);pot(-13.3,-10.3);pot(-7.7,-10.3,'pplant1');
    U.toilet(-6.2,-11,'s');U.sink(-3,-9.4,'w',false);U.towel(-4.4,-11,'s');art('hframe1',-7,-3.4,'e',1.4);
    // bathroom: the tub in the middle, a rain shower, two basins
    {const t=U.set(-11.5,.2,'s');t.p('xTub',0,0);t.b(-.95,-.5,.95,.5);U.uses.push({use:'shower',label:'Her bathtub',x:-11.5,z:.2,go:[-11.5,1.3],box:[-12.45,0,-.3,-10.55,.8,.7]});}U.shower(-13.1,-2.6,'s');U.toilet(-9.6,-2.6,'s');U.sink(-14,1.2,'e',false);U.towel(-9,1.2,'w');put('mlPend2',-11.5,.2,0,2.1,{w:.8});
    // dressing room
    robe(U,-7.8,-2.6,'s');robe(U,-5.4,-2.6,'s');wall('mlShoes',-9,.8,'e',2.4,.45);put('mlJewel',-6.4,.3);blk(-6.4,.3,2.1,.9);use('dnwatch','Her jewellery',-6.4,.3,-6.4,1.2,2,.8,1.2);wall('stVanity',-4,1.0,'w',1.35,1.3).use('stvanity','Her vanity',0,.3,0,1.6,[-.65,0,.65,.5],.4,1.7);
    // bedroom
    bed=bigbed(U,-14,6.8,'e','Her bed',{k:'jkBed',w:1.25,d:2.6,mid:1.35});put('dnRug',-10.8,6.8,E,0,{w:4.6});wall('jkConsole',-4,8.4,'w',2,.48);put('xTV',-4.2,8.4,-E,1.1);use('tv','TV',-4.3,8.4,-5.6,8.4,.5,2,2.2);seat(K,'unChaise','Chaise',-7.4,9.6,PI,1,1,-7.4,8.3);U.items.pop();put('jkArm',-7.4,9.6,PI);wall('dresser',-9,2.6,'s',1.55,.6);art('mirror',-9,2.6,'s',1.0);pot(-13.3,10.3);pot(-13.3,3.3,'pplant1');for(const x of [-12.9,-5.1])drape(x,11,'n');}
  U.items=U.items.filter(i=>i.key!=='unCard');L.items=L.items.filter(i=>i.key);
  return home('apt_ara',[[L,l,lo,ld],[U,u,uo,[]]],{out:'#1a1a1d',bed,spots:{ara:[1.8,7,1,0],sleepA:[bed[0],bed[1],1,E]}});}

// ================================================================================ Kobe, India, Liz and Isaiah: Harbor White
export function kobyPlan(){const L=new Floor(0,[HX,-HZ,HZ]),U=new Floor(1,[HX,-HZ,HZ]),W='#eceae5',r=rooms({trim:'#ffffff',door:'#f1efea'});
  const l=[r('core','Elevator shaft',10.4,-3,14,3,'sealed',W,closed),r('hall','The lobby',-6,-3,10.4,11,'calacatta',W,{lamp:22,finish:frames('#efede8','#ffffff',{step:1.8})}),
    r('lounge','The residents’ living room',-14,-1,-6,11,'oak','#dfe4e4',{lamp:14}),r('kids','The playroom',-14,-11,-4,-1,'oak','#cfe0e8',{lamp:15}),r('nook','Corridor',-6,-3,-4,-1,'oak',W,{under:true,lamp:false}),
    r('mail','Mail room',-4,-11,3,-3,'tile',W,{lamp:12}),r('gym','Residents’ gym',3,-11,14,-3,'rubber','#d5dadb',{lamp:15}),r('wc','Restroom',10.4,3,14,7,'tile','#dbe4e5',{lamp:8}),r('mgr','Manager’s office',10.4,7,14,11,'oak','#dfe4e4',{lamp:8})];
  l[1].x0=-6;l.splice(4,1);const lo=[['p',-6,6,4.2],['p',-5,-3,1.4],['a',-.4,-3,1.8],['a',6.6,-3,2],['d',10.4,5,.95],['d',10.4,9,.95],['a',-10,-1,2]],ld=[['S',0,2.6]];
  l[3]={...l[3],x1:-6};l[4]={...l[4],x0:-6};lo[1]=['a',-3,-3,1.6];lo[2]=null;
  {const K=kit(L),{put,blk,use,wall,art,pot,drape}=K;
    put('dnRug',5.6,6.4,0,0,{w:6});put('stSofa',5.6,8.4,PI);blk(5.6,8.4,3,1.2);use('nap','Lobby sofa',5.6,8.4,5.6,7.1,2.8,1.1,1);put('mtable2',5.6,6.4);blk(5.6,6.4,1.7,.9);seat(K,'xArm','Armchair',2.8,6.2,E,.9,.9,2.8,5.2,'hwait');seat(K,'xArm','Armchair',8.4,6.2,-E,.9,.9,8.4,5.2,'hwait');
    put('hsReception',2.6,-.6,0,0,{w:3.6});blk(2.6,-.7,3.7,1.4);use('hwait','The front desk',2.6,-.6,2.6,.9,3.5,1.1,1.2);put('dnChand',1.4,3.2,0,.6);for(const [x,z] of [[-5.3,10.2],[9.6,10.2],[-5.3,.2],[9.6,-2.2]])pot(x,z);art('jkArt3',10.4,2.6,'w',1.5);art('hframe1',-6,1.4,'e',1.5);put('cvase1',3.6,-.6,0,1.05);
    put('dnSofa',-10,8.9,PI);blk(-10,8.85,4.5,1.6);use('nap','Sofa',-10,8.8,-10,7.4,4.4,1.5,1);put('jkRugpat',-10,6.4);put('dnCtable',-10,6.2);blk(-9.9,6.2,1.9,1.4);wall('unBookwall',-12.3,-1,'s',3.05,1.1);wall('mcab',-7.4,-1,'s',2.4,.5);art('jkArt1',-7.4,-1,'s',1.4);pot(-13.3,10.2);pot(-6.8,3.2,'pplant1');drape(-13.2,11,'n');drape(-6.9,11,'n');
    // the playroom
    put('scSrug',-10,-6);put('mlBigbear',-13,-10,.7);blk(-13,-10,1.2,1.1);use('mlbear','The big bear',-13,-10,-11.8,-9,1.2,1.1,1.6);wall('scCubby',-14,-5,'e',1.94,.5);put('scKtable',-8.4,-8.8);blk(-8.4,-8.8,2.6,2.6);use('hwait','The craft table',-8.4,-8.8,-8.4,-7,1.8,1.7,.8);wall('scEasel',-6,-5.4,'w',.7,.6);wall('mlToys',-10.6,-11,'s',2.8,.6).use('jkcrib','The toy wall',0,.3,0,1.4,[-1.3,0,1.3,.6],0,2.2);put('stPuptoys',-11.6,-3.4);pot(-13.3,-1.7,'pplant1');
    // mail, gym
    wall('pwLockers',-3.2,-11,'s',1.9,.6);wall('pwLockers',-.9,-11,'s',1.9,.6);wall('pwLockers',1.4,-11,'s',1.9,.6);use('hwait','Your mailbox',-.9,-10.6,-.9,-9.4,1.8,.6,2);wall('mlBench',3,-7.4,'w',1.8,.5);put('mtable2',-3.2,-6.6,E,0,{w:1.4});blk(-3.2,-6.6,.9,1.5);pot(2.3,-3.7);art('hframe3',-6,-6.5,'e',1.4);
    for(let k=0;k<3;k++){put('dnTread',4.4+k*1.5,-9.4,PI);blk(4.4+k*1.5,-9.4,1.05,2.05);}use('dntread','Treadmill',4.4,-9.4,4.4,-7.9,1,1.9,1.6);put('dnRack',12.3,-9.2);blk(12.3,-9.3,2.7,2.7);use('dnrack','Power rack',12.3,-9.2,12.3,-7.2,2.4,2.4,2.4);put('dnBike',10,-9.6,PI);blk(10,-9.6,.75,1.4);use('dnbike','Spin bike',10,-9.6,10,-8.2,.7,1.3,1.5);wall('mlWeights',11.6,-3,'n',1.9,.6).use('mllift','Dumbbells',0,.3,0,1.3,[-.9,0,.9,.6],0,1.3);
    L.toilet(14,4,'w');L.sink(12.2,7,'n',false);L.towel(14,5.8,'w');L.desk(14,9,'w',{k:'xDesk'});}
  const u=[r('core','Elevator shaft',10.4,-3,14,3,'sealed',W,closed),r('foyer','Entrance',5,-3,10.4,3,'calacatta',W,{g:'hall',lamp:12}),r('hall','Hall',-14,-1.5,5,1.5,'calacatta',W,{g:'hall',lamp:11}),r('hallb','Hall',-5,1.5,5,3,'calacatta',W,{g:'hall',lamp:false}),r('hallc','Hall',3,-3,5,-1.5,'calacatta',W,{g:'hall',lamp:false}),
    r('living','Living room',-5,3,14,11,'oak',W,{lamp:24}),r('kitchen','Kitchen',3,-11,14,-3,'calacatta','#e4e6e4',{lamp:20}),
    r('isaiah','Isaiah’s room',-14,-11,-8.5,-1.5,'oak','#cfe0ea',{lamp:13}),r('bath','Bathroom',-8.5,-11,-5,-1.5,'tile','#dfe8e9',{lamp:10}),r('imani','Liz’s room',-5,-11,3,-1.5,'carpetw','#dcd3ea',{lamp:14,lampColor:0xf3ddff}),
    r('ens','Their bathroom',-14,1.5,-9.5,5.5,'calacatta','#e6e8e7',{lamp:10}),r('closet','Walk-in closet',-9.5,1.5,-5,5.5,'oak','#e8e6e1',{lamp:9}),r('main','Kobe and India’s bedroom',-14,5.5,-5,11,'carpetw','#d5dadd',{lamp:15,finish:slats('lightoak',{face:[1,0],back:'#3a2c22'})})];
  const uo=[['p',0,3,5],['p',8,3,4],['p',8,-3,3.6],['d',-11.2,-1.5,.95],['d',-6.8,-1.5,.95],['d',-1,-1.5,.95],['d',-12,5.5,.95],['d',-7.2,5.5,.95],['d',-5,8.4,1.05]];let bed;
  {const K=kit(U),{put,blk,use,wall,art,pot,drape}=K;
    wall('console',10.4,-2.0,'w',1.4,.42);put('mlPend2',7.6,0,0,1.7);pot(9.7,2.3);art('jkArt1',-3.2,-1.5,'s',1.4);art('jkArt3',2.0,-1.5,'s',1.4);wall('mcab',-9.5,1.5,'n',2.4,.4);art('hframe3',-9.5,1.5,'n',1.35);
    // the living room: white sectional, the TV wall, the table for six by the glass
    {const q=U.set(-5,5.4,'e');q.p('stMedia',0,.26);q.b(-2.2,0,2.2,.52);q.use('tv','The smart wall',0,.3,0,1.6,[-2.2,0,2.2,.55],0,2.7);}U.items.pop();U.blocks.pop();U.uses.pop();
    
    put('dnRug',.2,7.2);put('dnSofa',.2,9.4,PI);blk(.2,9.35,4.5,1.6);use('nap','The big sofa',.2,9.3,.2,8,4.4,1.5,1);put('dnCtable',.1,6.8);blk(.25,6.75,1.9,1.3);{const q=U.set(3.9,3,'s');q.p('mcab',0,.28);q.b(-1.1,0,1.1,.56);q.p('xTV',0,.09,0,.95);q.use('tv','TV',0,.3,0,1.3,[-1.1,0,1.1,.6],0,2.2);}
    seat(K,'xArm','Armchair',3.2,8.6,-E-.3,.95,.95,3.2,7.4);put('stPuptoys',-3.0,5.0);seat(K,'lounge','Lounge chair',-3.4,7,E,1,1,-3.4,5.9);
    U.dining(10,7.4,'x',{n:3});use('dndine','The dining table',10,7.4,10,5.8,2.4,1.5,1.1);pot(13.3,3.7);pot(13.3,10.3);pot(-4.3,10.3);pot(6,10.3,'pplant1');for(const x of [-3.6,12.6])drape(x,11,'n');use('dnview','The harbor side',5.6,10.6,5.6,9.6,2,.4,2.4);
    U.kitchen(8.6,-11,'s','opfdbschbd');U.island(8.6,-6.9,'s',{k:'mkIsland',stools:4});put('kcoffee',4.3,-10.6,0,.92);use('coffee','Coffee maker',4.6,-10.6,4.6,-9.4,.5,.5,1.3,.9);wall('mkShelf',14,-5,'w',1.2,.35,1.5,false);wall('mcab',14,-5,'w',2.4,.5);pot(3.7,-3.8);
    // Isaiah: a toddler's bed, the bear, blocks
    U.crib(-12.9,-11,'s');wall('scCubby',-14,-3.6,'e',1.94,.5);put('scSrug',-11.2,-6.4,0,0,{w:3});put('mlBigbear',-9.5,-10.1,-.7);blk(-9.5,-10.1,1.2,1.1);use('mlbear','Isaiah’s bear',-9.5,-10.1,-10.6,-9.2,1.2,1.1,1.6);use('jkcrib','Isaiah’s bed',-12.9,-10.5,-12.9,-9.3,1.6,.9,1.1);seat(K,'xArm','The story chair',-9.3,-6.2,-E,.95,.95,-10.4,-6.2);wall('dresser',-8.5,-3.8,'w',1.55,.6);put('stPuptoys',-11.6,-5.4);
    U.tub(-6.8,-11,'s');U.sink(-5,-7.6,'w',true);U.toilet(-8.5,-6.6,'e');U.towel(-8.5,-4,'e');pot(-5.6,-2.2,'pplant1',.25);
    // Liz: 18, her own corner of it: desk, vanity, records, a chair by the window
    U.bed(-5,-8,'e',{light:'alamp'});U.desk(3,-8.4,'w',{k:'xDesk'});robe(U,1.7,-1.5,'n');wall('stVanity',-3.6,-1.5,'n',1.35,1.3).use('stvanity','Liz’s vanity',0,.3,0,1.6,[-.65,0,.65,.5],.4,1.7);art('mlPoster1',-5,-4.4,'e',1);art('mlPoster2',3,-5.2,'w',1);pot(-4.3,-10.3);drape(-3.2,-11,'s');
    // their bathroom, the closet, the bedroom
    U.shower(-13.1,1.5,'s');U.toilet(-11.2,1.5,'s');U.sink(-9.5,3.6,'w',true);U.towel(-14,4.4,'e');robe(U,-8.1,1.5,'s');robe(U,-6.2,1.5,'s');wall('mlShoes',-5,4.0,'w',2.4,.45);
    bed=bigbed(U,-14,8.3,'e','Kobe and India’s bed');put('dnRug',-10.8,8.3,E,0,{w:4});art('xTV',-5,6.7,'w',1.2);use('tv','TV',-5.2,6.7,-6.4,6.7,.3,1.7,2.2,1);wall('dresser',-9.6,5.5,'s',1.55,.6);art('mirror',-9.6,5.5,'s',1);seat(K,'lounge','Lounge chair',-6.6,10,PI+.5,.9,.9,-7.4,8.9);pot(-13.3,10.3);drape(-12.9,11,'n');}
  return home('apt_koby',[[L,l,lo.filter(Boolean),ld],[U,u,uo,[]]],{out:'#eeebe4',bed,spots:{koby:[.2,8,1,0],india:[8.6,-8.8,1,PI],imani:[-1,-5,1,0],isaiah:[-11.4,-7.4,1,0],sleepA:[bed[0],bed[1]-.45,1,E],sleepB:[bed[0],bed[1]+.45,1,E]}});}

// ================================================================================ A.I.S.H.A.: The Lexington. Limestone deco, a law library, quiet and exact
export function aishaPlan(){const L=new Floor(0,[HX,-HZ,HZ]),U=new Floor(1,[HX,-HZ,HZ]),W='#e2d9c8',GR='#26382f',r=rooms({trim:'#c8a55e',door:'#3b2718',crown:true});
  const l=[r('core','Elevator shaft',-14,-3,-10.4,3,'sealed',W,closed),r('hall','The lobby',-10.4,-3,5,11,'marblehome',W,{lamp:22,lampColor:0xffe6bd,finish:frames('#dcd2bf','#c8a55e',{step:1.7})}),
    r('lib','The reading lounge',5,0,14,11,'walnut',GR,{lamp:14,lampColor:0xffd9a6,finish:slats('walnut',{y1:3.0})}),r('wc','Restroom',-14,3,-10.4,7,'marblehome','#d8cdb9',{lamp:8}),r('store','Porter’s room',-14,7,-10.4,11,'oak',W,{lamp:7}),
    r('mail','Mail room',-14,-11,-5,-3,'marblehome',W,{lamp:12}),r('conf','Residents’ meeting room',-5,-11,5,-3,'walnut','#3a3026',{lamp:14,finish:slats('walnut',{y1:3.0})}),r('garden','The winter garden',5,-11,14,0,'marblehome','#dfe3d4',{lamp:14,finish:frames('#d3dcc6','#c8a55e',{step:1.5})})];
  const lo=[['p',5,6,3.4],['d',-10.4,5,.95],['d',-10.4,9,.95],['a',-7.6,-3,2],['d',0,-3,1.2],['a',9.5,0,2.2]],ld=[['S',-.8,2.4]];
  {const K=kit(L),{put,blk,use,wall,art,pot,drape}=K;
    put('fdChand',-2.4,3.6,0,2.2);put('unSeal',-2.4,3.6,0,.0,{w:3.6});put('fdDesk',-2.6,-1.3);blk(-2.6,-1.4,2.9,1.1);use('hwait','The concierge',-2.6,-1.3,-2.6,.2,2.7,.9,1.2);
    seat(K,'fdChair','Lobby chair',-8.6,6.2,E,1.1,1.1,-7.4,6.2,'hwait');seat(K,'fdChair','Lobby chair',-8.6,8.4,E,1.1,1.1,-7.4,8.4,'hwait');put('fdTable',-8.6,7.3,0,0,{w:.7});blk(-8.6,7.3,.7,.7);put('fdTorch',-9.7,10.2);blk(-9.7,10.2,.45,.45);put('fdTorch',4.3,10.2);blk(4.3,10.2,.45,.45);pot(4.2,-2.2);art('unPaint1',5,1.4,'w',1.5);
    put('unChester',9.5,8.6,PI,0,{w:2.4});blk(9.5,8.6,2.5,1.1);use('nap','Leather sofa',9.5,8.6,9.5,7.4,2.4,1,1);put('wmRugDraw',9.5,6.4);put('mtable2',9.5,6.5,0,0,{w:1.3});blk(9.5,6.5,1.4,.8);seat(K,'unWing','Wing chair',7,6,E,.9,.9,7,4.9);seat(K,'unWing','Wing chair',12,6,-E,.9,.9,12,4.9);wall('unBookwall',12.4,0,'s',3.05,1.1);wall('unBookwall',6.7,0,'s',3.05,1.1);use('mlread','The books',12.4,.6,12.4,1.9,3,1.1,2.6);put('unGlobe',13,10);blk(13,10,1.1,1.1);
    L.toilet(-14,4,'e');L.sink(-12.2,7,'n',false);L.towel(-14,5.8,'e');L.desk(-14,9,'e',{k:'xDesk'});
    wall('pwLockers',-12.6,-11,'s',1.9,.6);wall('pwLockers',-10.3,-11,'s',1.9,.6);wall('pwLockers',-8,-11,'s',1.9,.6);use('hwait','Your mailbox',-10.3,-10.6,-10.3,-9.4,1.8,.6,2);put('rtable2',-9.6,-6.4);blk(-9.6,-6.4,1.3,1.3);put('cvase1',-9.6,-6.4,0,.76);wall('unSettle',-14,-6.6,'e',1.96,.6);pot(-5.8,-10.3);
    put('unRtable',0,-7.2);blk(0,-7.2,3.4,2.3);for(const x of [-1,0,1])for(const k of [-1,1])put('fdChair',x*1.1,-7.2+k*1.5,k>0?PI:0,0,{w:.7});blk(0,-7.2,3.6,3.8);use('hwait','The meeting table',0,-7.2,0,-4.6,3.2,2.2,1);wall('unCase',-5,-9.4,'e',1.5,.8);art('unPaint4',5,-7,'w',1.4);pot(4.3,-10.3);pot(-4.3,-3.8);
    put('cxCtable',9.5,-5.6,0,0,{w:1.6});blk(9.5,-5.6,1.6,1.6);put('grBed',9.5,-9.9);blk(9.5,-9.9,3.1,1.3);put('grBed',13.1,-5.6,-E);blk(13.1,-5.6,1.3,3.1);for(const [x,z] of [[6.3,-9.8],[13,-9.8],[6.4,-1.4],[12.9,-1.3]]){put('grPalm',x,z,x);blk(x,z,.7,.7);}put('grTrough',5.45,-5.6,E);blk(5.45,-5.6,.5,1.6);for(const [x,z] of [[7.6,-7.6],[11.2,-7.7],[7.7,-3.3],[11.3,-3.3]])put('grHang',x,z,x,LOBBY_H-1.52);seat(K,'marm','Garden chair',11.6,-5.6,-E,.9,.9,11.6,-4.4,'hwait');seat(K,'marm','Garden chair',7.4,-5.6,E,.9,.9,7.4,-4.4,'hwait');}
  const u=[r('core','Elevator shaft',-14,-3,-10.4,3,'sealed',W,closed),r('foyer','Entrance',-10.4,-3,-5,3,'marblehome',W,{lamp:11,lampColor:0xffe6bd}),r('gallery','The gallery',-5,-3,5,3,'marblehome',W,{lamp:14,lampColor:0xffe6bd,finish:frames('#dcd2bf','#c8a55e',{step:1.6})}),
    r('living','Living room',-14,3,2,11,'parquet','#d9ceb9',{lamp:21,lampColor:0xffe6bd}),r('library','The law library',2,3,14,11,'walnut',GR,{lamp:17,lampColor:0xffd9a6,finish:slats('walnut',{y1:2.9})}),
    r('dining','Dining room',-14,-11,-4,-3,'parquet','#2f4238',{lamp:16,lampColor:0xffe0b0,finish:frames('#2b3d33','#c8a55e',{step:1.6})}),r('kitchen','Kitchen',-4,-11,2,-3,'marblehome',W,{lamp:15}),r('pantry','Pantry and laundry',2,-11,5,-6.5,'tile',W,{lamp:7}),r('powder','Powder room',2,-6.5,5,-3,'blackmarble',GR,{lamp:6}),
    r('bed','Her bedroom',5,-11,14,-.6,'parquet','#cfc3cf',{lamp:16,lampColor:0xffe3cc}),r('bath','Her bathroom',5,-.6,9.5,3,'marblehome','#d9cfdb',{lamp:10}),r('closet','Her closet',9.5,-.6,14,3,'oak','#e4dccd',{lamp:9})];
  const uo=[['p',-5,0,3.6],['p',-7.6,3,3],['p',-1.4,3,2.8],['d',3.5,3,1.1],['a',2,8.4,1.6],['p',-7.6,-3,2.4],['p',-1,-3,2.4],['p',-4,-7,2.6],['d',2,-8.7,.95],['d',3.5,-3,.9],['d',5,-1.8,.95],['d',7.2,-.6,.95],['d',11.7,-.6,.95]];let bed;
  {const K=kit(U),{put,blk,use,wall,art,pot,drape}=K;
    put('fdChand',0,0,0,1.75,{w:1.1});put('rtable2',0,0);blk(0,0,1.3,1.3);put('cvase1',0,0,0,.76);art('unPaint1',5,1.2,'w',1.4);wall('console',-4,3,'n',1.4,.42);art('mirror',-4,3,'n',1.1);pot(-9.7,-2.3);pot(-9.7,2.3,'pplant1');pot(4.3,2.3);
    // living: the deco suite, the fire, the grand piano's place taken by paintings and flowers
    put('fdRug',-7.4,7.0,0,0,{w:4.4});put('fdSofa',-7.4,9.3,PI,0,{w:2.7});blk(-7.4,9.3,2.8,1.2);use('nap','Her sofa',-7.4,9.3,-7.4,8,2.7,1.1,1);put('fdTable',-7.4,7,0,0,{w:1.2});blk(-7.4,7,1.2,1.2);seat(K,'fdChair','Deco armchair',-10.2,7.4,E,1.05,1.05,-10.2,6.2);seat(K,'fdChair','Deco armchair',-4.6,7.4,-E,1.05,1.05,-4.6,6.2);
    wall('wmFireM',-11.8,3,'s',1.9,.7).use('mlread','The fire',0,.35,0,1.5,[-1,0,1,.7],0,1.2);art('unPaint2',-11.8,3,'s',1.7);wall('mcab',2,5.4,'w',2.4,.5);put('xTV',1.82,5.4,-E,.95);use('tv','TV',1.7,5.4,.4,5.4,.5,2,2.2);put('fdTorch',-13.3,10.2);blk(-13.3,10.2,.45,.45);pot(1.3,10.3);for(const x of [-12.6,-1.1])drape(x,11,'n');U.items.pop();
    // the law library: a partners' desk, the case files, ladders of books
    put('unPdesk',8,7.4,PI);blk(8,7.4,2.2,1.2);put('laptop',7.8,7.5,PI,.77);put('alamp',8.8,7.3,PI,.77);put('xOChair',8,8.7,PI);blk(8,8.7,.7,.7);use('pc','Her desk',8,7.4,9.3,8.6,2.1,1.1,1.4);for(const x of [6.4,9.6,12.4])wall('unBookwall',x,3,'s',3.05,1.1);use('mlread','The law books',9.6,3.6,9.6,5,3,1.1,2.6);seat(K,'unWing','Client’s chair',6.8,5.7,.3,.85,.85,5.6,5.7);seat(K,'unWing','Client’s chair',10.3,5.9,-.5,.85,.85,11.4,6);wall('unCase',14,9.6,'w',1.5,.8);put('unGlobe',3.2,10);blk(3.2,10,1.1,1.1);wall('unCard',2,5.4,'e',1.56,.7);pot(13.3,6.6,'pplant1',.3);
    // dining, kitchen
    put('wmRugDraw',-9,-7.2,0,0,{w:5});put('xDTable',-9,-7.2,0,0,{w:2.6});for(const x of [-.85,0,.85])for(const k of [-1,1])put('fdChair',-9+x*1.15,-7.2+k*1.25,k>0?PI:0,0,{w:.66});blk(-9,-7.2,3.6,3.2);use('dndine','The dining table',-9,-7.2,-9,-5,2.6,1.3,1.1);put('cvase1',-9,-7.2,0,.78);put('fdChand',-9,-7.2,0,1.8,{w:1});wall('wmSide',-14,-7.2,'e',2,.6);pot(-13.3,-10.3);pot(-4.7,-10.3);
    U.kitchen(-1,-11,'s','pfdscbhdb'.slice(0,8),{style:'c'});U.island(-1,-7.2,'s',{k:'xIsland',stools:3});wall('mcab',2,-5,'w',2.4,.5);put('kcoffee',1.6,-5,-E,.7);use('coffee','Her coffee',1.6,-5,.4,-5,.5,.5,1.2,.7);
    {const q=U.set(5,-9.2,'w');q.p('hh',0,0);}U.items.pop();wall('unWash',3.1,-11,'s',.7,.75);wall('unWash',3.9,-11,'s',.7,.75);use('unwash','Washer and dryer',3.5,-10.6,3.5,-9.4,1.4,.7,1.4);wall('xBooks',5,-8.2,'w',1.2,.4);U.toilet(2.9,-6.5,'s');U.sink(5,-4.4,'w',false);U.towel(2,-4,'e');
    // bedroom, bath, closet
    bed=bigbed(U,14,-7.0,'w','Her bed',{k:'fdBed',w:1.1,d:2.3,mid:1.2,night:'fdNight'});put('fdRug',10.6,-7,0,0,{w:4});wall('fdDresser',5,-6.2,'e',1.4,.6);art('xTV',5,-6.2,'e',1.3);use('tv','TV',5.3,-6.2,6.7,-6.2,.5,1.6,2.2,1);seat(K,'fdChair','Reading chair',6.6,-9.6,.6,1,1,7.8,-8.7);put('fdTorch',5.6,-10.4);blk(5.6,-10.4,.4,.4);art('unPaint4',9.4,-.6,'n',1.4);pot(13.3,-1.3);
    U.tub(8.4,3,'n');U.sink(5,1.6,'e',false);U.toilet(5.7,3,'n');U.shower(8.8,-.6,'s');U.towel(9.5,1.6,'w');robe(U,10.9,3,'n');robe(U,12.8,3,'n');wall('mlShoes',14,1.0,'w',2.2,.45,0,true);}
  return home('apt_aisha',[[L,l,lo,ld],[U,u,uo,[]]],{out:'#d8cdb8',bed,spots:{aisha:[8,5.4,1,0],sleepA:[bed[0],bed[1],1,-E]}});}

// ================================================================================ DeAndre, Payton and baby Kasey: The Foundry Lofts. Brick, steel, his stream room
export function deandrePlan(){const L=new Floor(0,[HX,-HZ,HZ]),U=new Floor(1,[HX,-HZ,HZ]),BR='#7c4a38',CH='#3d3c3e',r=rooms({trim:'#2a2a2c',door:'#232325'});
  const l=[r('core','Elevator shaft',-14,-11,-8,-7.4,'sealed',CH,closed),r('hall','The lobby',-14,-7.4,4,11,'concrete',BR,{lamp:24,lampColor:0xffdcb0}),r('mail','Mail and bikes',-8,-11,4,-7.4,'concrete',CH,{lamp:12}),
    r('cafe','The coffee bar',4,1,14,11,'oak',BR,{lamp:15,lampColor:0xffcf98}),r('games','The game room',4,-11,14,1,'oak','#2b2f3c',{lamp:14,lampColor:0xc9c4ff})];
  const lo=[['p',-2,-7.4,3],['p',4,7.6,3.6],['p',4,-3,2.4],['a',9,1,2]],ld=[['S',-3.8,2.6]];
  {const K=kit(L),{put,blk,use,wall,art,pot,drape}=K;
    put('dnRug',-8.6,5.4);put('unChester',-8.6,7.6,PI,0,{w:2.4});blk(-8.6,7.6,2.5,1.1);use('nap','Leather sofa',-8.6,7.6,-8.6,6.4,2.4,1,1);put('unChester',-11.6,5.2,E);blk(-11.6,5.2,1,2.2);use('hwait','Leather sofa',-11.6,5.2,-10.4,5.2,.9,2,1);put('mtable2',-8.6,5.2);blk(-8.6,5.2,1.7,.9);
    put('pwBar',-3,-1.6,0,0,{w:3});blk(-3,-1.7,3.1,1.1);use('hwait','The front desk',-3,-1.6,-3,-.1,2.9,.9,1.2);art('jkArt2',-14,-2.8,'e',1.5);art('hframe3',4,1.2,'w',1.5);for(const z of [-5,0,5])put('pwLamp',-3.4,z,0,2.7);for(const [x,z] of [[-13.2,10.2],[3.2,10.2],[-13.2,2.2],[3.2,-6.6]])pot(x,z);wall('unSettle',4,3.6,'w',1.96,.6);put('stNeonblue',-13.86,.4,E,2.0);
    wall('pwLockers',-6.6,-11,'s',1.9,.6);wall('pwLockers',-4.4,-11,'s',1.9,.6);use('hwait','Your mailbox',-5.5,-10.6,-5.5,-9.4,3,.6,2);for(const x of [0,1,2,3])put('dnBike',x+.1,-10.0,0);blk(1.6,-10,4.2,1.5);
    put('pwBar',11.6,5.2,-E,0,{w:3.6});blk(11.6,5.2,1.1,3.7);wall('pwBackbar',14,5.2,'w',3,.5);use('clbar','The coffee bar',11.6,5.2,10.2,5.2,1,3.5,1.3);put('kcoffee',11.7,6.2,-E,1.08);for(const z of [4,5.2,6.4])put('fdStool',10.6,z,E);for(const [x,z] of [[6.4,3.6],[6.6,9]])L.nook(x,z,{t:'rtable1'});pot(13.2,10.2);pot(4.8,10.3,'pplant1');
    put('dnPool',9,-6.6,E);blk(9,-6.4,1.75,3.1);use('dnpool','Pool table',9,-6.4,7.4,-6.4,1.5,2.9,1);for(const q of [-.7,.7])put('xPend',9,-6.4+q,0,2.2);wall('dnArcade',14,-8.8,'w',.8,.8);wall('dnArcade',14,-7.6,'w',.8,.8);use('dnarcade','Arcade machines',13.6,-8.2,12.4,-8.2,.9,2.2,1.9);put('unFoos',12.2,-3.2,E);blk(12.2,-3.2,1.4,1.7);use('unfoos','Foosball',12.2,-3.2,12.2,-4.9,1.2,1.5,1);wall('pwJuke',5.2,-11,'s',1,.8);wall('mlBench',4,-7.6,'e',1.8,.5);pot(13.2,.2);}
  const o={g:'open'},u=[r('core','Elevator shaft',-14,-11,-8,-7.4,'sealed',CH,closed),r('entry','Entrance',-14,-7.4,-8,-3,'lightoakf',BR,{...o,lamp:9}),r('kitchen','Kitchen',-8,-11,1,-3,'lightoakf',BR,{...o,lamp:17}),r('dining','Dining',-14,-3,1,2,'lightoakf',BR,{...o,lamp:15}),r('living','The loft',-14,2,1,11,'lightoakf',BR,{...o,lamp:21,lampColor:0xffe2bd}),
    r('hall','Hall',1,-1.4,14,1.4,'lightoakf','#d8d3ca',{lamp:9}),r('stream','The stream room',1,1.4,7,11,'blackcarpet','#1f1d2b',{lamp:9,lampColor:0xa184ff}),
    r('bedn','Their bedroom',7,1.4,11,5,'lightoakf','#5b6a66',{g:'bed',lamp:false}),r('bed','Their bedroom',7,5,14,11,'lightoakf','#5b6a66',{g:'bed',lamp:15}),r('ens','Bathroom',11,1.4,14,5,'tile','#c9d2ce',{lamp:8}),
    r('laundry','Laundry',1,-11,4.6,-7,'tile','#d8d3ca',{lamp:7}),r('bath','Bathroom',1,-7,4.6,-1.4,'blackmarble','#b9c3bf',{lamp:9}),r('nursery','Kasey’s nursery',4.6,-11,9,-1.4,'oak','#f0d9dd',{lamp:13,lampColor:0xffe6e0,trim:'#ffffff'}),r('green','Payton’s green room',9,-11,14,-1.4,'oak','#c6d3bb',{lamp:12})];
  for(const q of u)if(q.floor==='lightoakf')q.floor='oak';
  const uo=[['p',1,0,2.2],['d',4,1.4,.95],['d',9,1.4,.95],['d',11,3.2,.9],['d',1,-9,.95],['d',2.8,-1.4,.95],['d',6.8,-1.4,.95],['d',11.5,-1.4,.95]];let bed;
  {const K=kit(U),{put,blk,use,wall,art,pot,drape}=K;
    wall('mlBench',-14,-5.2,'e',1.8,.5).use('mlsit','Bench',0,.25,0,1.1,[-.9,0,.9,.5],0,.7);pot(-13.3,-3.6);
    // the loft: a big sectional, the projector wall, his neon
    put('dnRug',-7.4,6.4);put('dnSofa',-7.4,8.8,PI);blk(-7.4,8.75,4.5,1.6);use('nap','The big couch',-7.4,8.7,-7.4,7.3,4.4,1.5,1);put('dnCtable',-7.5,6.2);blk(-7.35,6.15,1.9,1.3);{const q=U.set(1,6.4,'w');q.p('stMedia',0,.26);q.b(-2.6,0,2.6,.52);q.use('tv','The TV wall',0,.3,0,1.6,[-2.4,0,2.4,.55],0,2.7);}seat(K,'jkArm','Red armchair',-3.4,6.4,E,1.05,1.05,-3.4,5.2);seat(K,'xArm','Armchair',-11.2,6.4,E,.95,.95,-11.2,5.3);put('xArc',-10.4,9,E);blk(-10.4,9,.6,.6);pot(-13.3,10.3);pot(.3,10.3);pot(-13.3,2.4,'pplant1');
    U.dining(-6.6,-.4,'x',{n:3});use('dndine','The dining table',-6.6,-.4,-6.6,-1.9,2.4,1.5,1.1);
    U.kitchen(-3.6,-11,'s','opfdbschb');U.island(-3.6,-6.8,'s',{k:'mkIsland',stools:4});wall('jkConsole',1,-5,'w',2,.48);put('jkCoffee',.7,-5,-E,.78);use('coffee','Coffee maker',.7,-5,-.5,-5,.5,.5,1.2,.7);pot(-7.3,-10.3,'pplant1',.3);
    art('hframe1',14,0,'w',1.3);
    // his stream room: three screens, the ring light, the mic, foam on the walls, a couch for guests
    put('dnConsole',2.35,6.2,E,0,{w:2.6});blk(2.3,6.2,1.3,2.7);for(const z of [5.5,6.2,6.9])put('monitor',2.2,z,E,.9);put('dnMic',3.0,7.7,-E);blk(3,7.7,.7,.6);put('xOChair',3.7,6.2,-E);use('pc','His streaming setup',2.6,6.2,3.9,6.4,1.6,2.6,1.7);art('dnAcoustic',1,6.2,'e',1.5);art('dnAcoustic',7,8.6,'w',1.4);put('stNeonblue',6.86,3.6,-E,1.7);put('unChester',5.9,8.2,-E);blk(5.9,8.2,1.0,2.2);use('nap','The guests’ couch',5.9,8.2,4.7,8.2,.9,2,1);wall('dnArcade',6.3,1.4,'s',.8,.8);pot(1.7,10.3,'pplant1',.3);drape(6.0,11,'n');
    // their bedroom, bathroom
    bed=bigbed(U,14,7.9,'w','DeAndre and Payton’s bed');put('dnRug',11,8,E,0,{w:3.8});robe(U,8.2,11,'n');U.dresser(7,7.2,'e',null);art('xTV',7,7.2,'e',1.2);use('tv','TV',7.3,7.2,8.7,7.2,.4,1.6,2.2,1);robe(U,7,3.0,'e');U.shower(13.1,1.4,'s');U.toilet(14,4.2,'w');U.sink(12.2,5,'n',false);pot(13.4,10.5,'pplant1',.25);
    U.sink(1,-4,'e',true);U.tub(2.8,-7,'s');U.toilet(4.6,-3,'w');U.towel(4.6,-4.6,'w');wall('unWash',2.2,-11,'s',.7,.75);wall('unWash',3.1,-11,'s',.7,.75);use('unwash','Washer and dryer',2.6,-10.6,2.6,-9.4,1.6,.7,1.4);wall('mkShelf',4.6,-9,'w',1.2,.35,1.5,false);
    // Kasey's nursery
    U.crib(6.0,-11,'s');use('jkcrib','Kasey’s crib',6,-10.5,6,-9.3,1.6,.9,1.1);seat(K,'xArm','The feeding chair',8.1,-6.6,-E,.95,.95,7,-6.6);put('mlBigbear',5.4,-4.9,E-.3);blk(5.4,-4.9,1.2,1.1);use('mlbear','The big bear',5.4,-4.9,6.7,-4.9,1.2,1.1,1.6);wall('dresser',4.6,-7.8,'e',1.55,.6);put('xRugO',6.9,-7.6);wall('shelves3',9,-3.2,'w',1.3,.4);drape(8.2,-11,'s');
    // Payton's green room: plants, her desk, the maps
    U.desk(14,-6.5,'w',{k:'xDesk'});wall('unPotting',9,-8.6,'e',2.4,.9).use('unpot','Her potting bench',0,.4,0,1.6,[-1.1,0,1.1,.9],0,1.4);for(const [x,z,k] of [[9.7,-10.4,'pplant1'],[13.3,-10.3,'pplant2'],[13.3,-9.3,'pplant1'],[13.3,-2.1,'pplant2'],[9.7,-5.6,'pplant2'],[9.7,-4.7,'pplant1']])pot(x,z,k,.3);seat(K,'xArm','Her chair',11.6,-9.6,.2,.95,.95,11.6,-8.4);}
  return home('apt_deandre',[[L,l,lo,ld],[U,u,uo,[]]],{out:'#6e3f30',bed,spots:{deandre:[3.9,6.4,1,-E],kiara:[-3.6,-9.3,1,PI],amara:[6,-10.4,1,0],sleepA:[bed[0],bed[1]-.45,1,-E],sleepB:[bed[0],bed[1]+.45,1,-E]}});}
export const APT_PLANS={apt_ara:araPlan,apt_koby:kobyPlan,apt_aisha:aishaPlan,apt_deandre:deandrePlan};
