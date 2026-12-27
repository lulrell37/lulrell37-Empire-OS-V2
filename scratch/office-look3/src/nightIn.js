// Dion's two businesses downtown, inside (owner, 2026-12-25: "finish the city, we need record lable and strp club"): Lyman Records on Harbor Boulevard's
// corner (two floors: the studios down, the offices up; Joaquin le Chien produces there) and the Velvet Crown, his club. The performers wear full stage
// costumes. Outsides: tools/city/night.py; furniture: tools/interiors/night_in.py (lb…, nl…); what happens in them: nightAct.js. The front is +z in both.
// Checked by test-venues.mjs, played by test-night.mjs.
import {walls} from './neighborPlans.js';import {ClubFloor} from './clubIn.js';import {kit} from './dionIn.js';import {dress} from './dress.js';
const PI=Math.PI,E=PI/2,GOLD='#b98f45';
const r=(id,name,x0,z0,x1,z1,floor,wall,o={})=>({id,name,x0,z0,x1,z1,floor,wall,trim:'#1b1719',crown:false,door:'#241a1c',...o});
class Hall extends ClubFloor{constructor(R){super(R);this.over=[];}hang(k,x,z,d,yaw=0){this.over.push({key:k,x,z,y:-d,yaw});}}
const face=(x,z,cx,cz)=>Math.atan2(cx-x,cz-z);
// ---------------------------------------------------------------- the Velvet Crown
// the pictures on the walls: [which, x, z, faces, height]; each has its own small lamp. And the key lights: warm, high, out in front of whoever is on
const D4={n:[0,-1],s:[0,1],e:[1,0],w:[-1,0]},lit=(P,h)=>P.map(([,x,z,d,y])=>[x+D4[d][0]*.75,Math.min(h,y+1.35),z+D4[d][1]*.75,3.2,3.2,0xffcf96]);
const HANG=[['jkArt1',-19,-5.4,'e',2.35],['jkArt3',-19,5.9,'e',2.35],['jkArt3',8.6,-7,'s',2.7],['jkArt1',-7.9,8.5,'n',2.35],['jkArt2',-4.9,8.5,'n',2.35],['jkArt1',5.4,8.5,'n',2.35]],
  HANGV=[['jkArt3',11,4.3,'e',2.0],['jkArt1',19,6.9,'w',2.1],['jkArt2',12.9,8.5,'n',2.0]];
// the brass wall lamps [x, z, faces]: each really lights the wall and the floor by it; the chandeliers over the floor [x, z] (2026-12-26)
const SCON=[[-19,-4.15,'e'],[-19,4.3,'e'],[-14.4,-7,'s'],[-10.95,-7,'s'],[3.55,-7,'s'],[-9.45,8.5,'n'],[-6.4,8.5,'n'],[6.75,8.5,'n'],[9.15,8.5,'n'],[11,-3.05,'w'],[11,.8,'w'],[11,4.75,'w']],SCONV=[[11,-.3,'e'],[11,3.3,'e'],[13.0,-1,'s'],[17.6,-1,'s'],[19,1.1,'w'],[14.3,8.5,'n']],
  glow=(P,y)=>P.map(([x,z,d])=>[x+D4[d][0]*.34,y,z+D4[d][1]*.34,1.7,3.0,0xffbd78]),CHAN=[[-11.6,.1],[1.5,6.3],[7.4,.9]];
const KEYS=[[-4,4.7,5.0,17,7.5,0xffdcb4],[-6.3,4.7,-2.3,15,6.5,0xffd2b0],[-1.7,4.7,-2.3,15,6.5,0xffd2b0],[4.9,4.5,3.7,14,6.5,0xffdcb4]];
export const CROWN={stage:[-4,2,1.02],pole:[[-7.2,-4.9],[-.8,-4.9],[-4,2]],dj:[7.2,-5.3],vip:[15,3.4]};
export function crownPlan(){const H=6.4,low={ch:3.3},PL='#3a1424',NV='#171a2c',fr=(fill,rail,s=1.6)=>({style:'frames',fill,rail,step:s}),R=[
    r('ent','The entrance',-3.5,8.5,3.5,13,'blackmarble',PL,{...low,lamp:16,lampColor:0xffc9a0,finish:fr(PL,GOLD)}),r('coat','Coat check',-8.5,8.5,-3.5,13,'walnut','#2a2024',{...low,lamp:10}),
    r('wc1','Gents',-19,8.5,-13.75,13,'publictile','#2c3a44',{...low,lamp:9}),r('wc2','Ladies',-13.75,8.5,-8.5,13,'publictile','#5b2c40',{...low,lamp:9}),r('sec','Security',3.5,8.5,9,13,'station','#2b2f36',{...low,lamp:10}),
    r('cig','The cigar lounge',9,8.5,19,13,'herring','#33231b',{...low,lamp:14,lampColor:0xffc88a,finish:fr('#33231b','#6d4a2a')}),
    r('main','The Velvet Crown',-19,-7,11,8.5,'plumcarpet',NV,{band:{floor:'blackmarble',w:.7,in:0},lamp:60,lampColor:0xffa6c4,lights:false,wash:{i:30,c:['#ff5fa8','#8a6bff']},ceilCol:'#120d16',coffer:'#2a1a24',spots:[...KEYS,...lit(HANG,5),...glow(SCON,2.3),...CHAN.map(([x,z])=>[x,3.5,z,6,6.5,0xffd9a6])],finish:fr(NV,GOLD,2.2)}),r('vip','The Crown Room',11,-1,19,8.5,'plumcarpet','#401226',{ch:4.2,lamp:20,lampColor:0xffa070,lights:false,wash:{i:13,c:['#ff8a4a','#ff4f8a']},ceilCol:'#1a0f16',coffer:'#3a1a26',spots:[[13.4,3.7,5.0,9,6,0xffdcb4],[15,2.4,.4,2.6,3.2,0xffb070],[17.6,2.4,3.4,2.6,3.2,0xffb070],[16.4,2.4,7.2,2.6,3.2,0xffb070],...lit(HANGV,3.8),...glow(SCONV,2.2)],finish:fr('#401226',GOLD)}),
    r('art',"The artists' lounge",11,-7,19,-1,'navycarpet','#20263c',{...low,lamp:14}),
    r('kit','The kitchen',-19,-13,-13,-7,'publictile','#d9ddd6',{...low,lamp:14}),r('stock','The stockroom',-13,-13,-9.5,-7,'station','#55534e',{...low,lamp:8}),r('dress','The dressing room',-9.5,-13,1.2,-7,'oak','#6b3a4c',{...low,lamp:18,lampColor:0xfff0dc}),
    r('dwc','Dressing room bath',1.2,-13,3.6,-9.6,'publictile','#b98a98',{...low,lamp:7}),r('cor2','Backstage',1.2,-9.6,3.6,-7,'oak','#2a2024',{...low,lamp:6,g:'bk'}),r('cor','Backstage',3.6,-13,5.4,-7,'oak','#2a2024',{...low,lamp:8,g:'bk'}),
    r('off',"Dion's office",5.4,-13,12.5,-7,'walnut','#1f2a2a',{...low,lamp:16,finish:fr('#1f2a2a',GOLD)}),r('cash','The counting room',12.5,-13,19,-7,'sealed','#4c4f52',{...low,lamp:12})],
  F=new Hall(R),{put,blk,use,wall,art,pot}=kit(F);
  const op=[['D',0,13,2.6],['a',0,8.5,3.2],['d',-3.5,10.2,1.1],['d',3.5,10.2,1],['d',-16.4,8.5,1],['d',-11.1,8.5,1],['d',10,8.5,1.2],['a',11,6.9,1.9],['d',11,-4.4,1],['d',-16,-7,1.1],['d',-13,-9.8,1],['d',4.5,-7,1.1],['d',1.2,-8.3,1],['d',2.0,-9.6,.85],['d',5.4,-10,1],['d',12.5,-9.4,1]];
  // the entrance: the door fee, the rope, two bouncers' spots
  put('nlRope',-2.2,12.0);put('nlRope',2.2,12.0);blk(-2.2,12,1.3,.4);blk(2.2,12,1.3,.4);F.set(3.5,11.85,'w').p('nlSign',0,.09,0,1.35);F.set(-3.5,11.85,'e').p('nlSign',0,.09,0,1.35);
  F.set(-6,8.5,'s').p('nlCoat',0,.34);blk(-6,8.9,4.6,.75);put('nlTill',-5.0,11.6,E);blk(-5.0,11.6,.8,2.0);use('nlcoat','Coat check',-5,11.6,-4.1,11.6,.7,1.9,1.4);
  for(const x of [-18.4,-17.0,-15.6])F.toilet(x+.1,13,'n');F.sink(-19,10.2,'e',true);F.towel(-13.75,10.5,'w');for(const x of [-13.05,-11.65,-10.25])F.toilet(x,13,'n');F.sink(-8.5,10.4,'w',true);F.towel(-13.75,10.4,'e');
  F.desk(6.4,13,'n');F.set(9,10.6,'w').p('nlCams',0,.09,0,1.05);use('nlcams','The cameras',8.8,10.6,7.8,10.6,.4,2.4,2.4,1);
  // the cigar lounge
  F.set(14,13,'n').p('xFire',0,.43);blk(14,12.55,2.9,.95);use('clfire','The fire',14,12.6,14,11.4,2.6,.9,1.4);put('dnCtable',14,10.7);blk(14,10.7,1.7,1.1);put('unChester',11.6,10.7,E);blk(11.55,10.7,1.0,2.15);put('unChester',16.4,10.7,-E);blk(16.45,10.7,1.0,2.15);use('nlcigar','The humidor',17.9,8.95,17.9,9.9,1.3,.5,2.2);F.set(17.9,8.5,'s').p('nlHumidor',0,.24);blk(17.9,8.85,1.35,.6);use('nap','Chesterfield',11.6,10.7,12.55,10.0,.9,2.1,.9);pot(18.4,12.4);
  // the room: the stage and its screen, the chairs round it
  F.set(-4,-7,'s').p('nlScreen',0,.17,0,.98);put('nlStage',-4,-1.36);blk(-4,-5.1,10.1,3.65);blk(-4,-.8,2.7,5.1);blk(-4,2,4.2,4.2);use('nlstage','The stage',-4,2,-4,4.75,4,4,1.3);
  for(const x of [-10.1,2.1]){put('nlSpeaker',x,-6.35);blk(x,-6.35,1.0,.95);}
  for(const [x,z] of [[-7.5,2.2],[-6.5,4.7],[-1.5,4.7],[-.5,2.2],[-6.9,-1.1],[-1.1,-1.1]]){put('nlChair',x,z,z<0?(x<-4?E:-E):face(x,z,-4,2));blk(x,z,.86,.86);}
  for(const [x,z] of [[-8.1,3.55],[.1,3.55],[-7.2,.2],[-.8,.2]]){put('nlTable',x,z);blk(x,z,.56,.56);}
  use('nltip','A seat by the stage',-1.5,4.7,-2.5,5.3,.85,.85,1.1);use('nltip','A seat by the stage',-6.5,4.7,-5.5,5.3,.85,.85,1.1);use('nlseat','A chair at the runway',-7.5,2.2,-8.4,2.4,.85,.85,1.1);
  put('nlBar',-16.6,0,E);blk(-16.6,0,.95,7.15);F.set(-19,0,'e').p('nlBackbar',0,.32);blk(-18.6,0,.66,7.0);use('nlbar','The bar',-16.6,0,-15.45,0,.9,7,1.35);for(const z of [-3,-2.1,-1.2,1.2,2.1,3]){put('nlStool',-15.8,z,-E);blk(-15.8,z,.44,.44);}
  for(const z of [-4.9,6.3]){put('nlHigh',-12.7,z);blk(-12.7,z,1.6,1.6);}use('pwhigh','A standing table',-12.7,6.3,-11.4,6.3,1.2,1.2,1.3);
  put('nlDj',7.2,-5.3,-.5);blk(7.2,-5.3,2.9,2.3);use('nldj','The DJ booth',7.2,-5.3,6.1,-3.5,2.6,2,1.7);
  // the second stage: a round one with its own pole, its chairs and tables (the dance floor went to Afterglow, 2026-12-25)
  put('nlPodium',4.9,1.6);blk(4.9,1.6,2.5,2.5);use('nlpodium','The round stage',4.9,1.6,4.9,3.4,2.4,2.4,1);
  const seat=(x,z,a,b)=>{put('nlChair',x,z,face(x,z,a,b));blk(x,z,.86,.86);},group=(x,z,A)=>{put('nlTable',x,z);blk(x,z,.56,.56);for(const a of A)seat(x+1.12*Math.sin(a),z+1.12*Math.cos(a),x,z);};
  for(const [x,z] of [[2.7,3.0],[2.6,.4],[4.2,-1.0],[6.7,3.6]])seat(x,z,4.9,1.6);for(const [x,z] of [[2.0,1.7],[5.4,4.2]]){put('nlTable',x,z);blk(x,z,.56,.56);}use('nlseat','A chair at the round stage',6.7,3.6,6.0,4.6,.85,.85,1.1);
  group(-10.4,-4.2,[-2.4,-.3,1.6]);group(-10.6,3.2,[-1.9,.3,2.4]);group(4.0,6.8,[-1.57,1.57,3.14]);group(-9.4,6.6,[-1.7,.2,1.9]);group(3.2,-3.9,[-1.9,.2,1.7]);
  for(const z of [-1.1,2.7]){F.set(11,z,'w').p('nlBooth',0,1.24);blk(9.72,z,2.42,3.25);}use('nlbooth','A VIP booth',9.7,2.7,7.95,2.7,2.3,3.2,1.2);use('nlbooth','A VIP booth',9.7,-1.1,7.95,-1.1,2.3,3.2,1.2);
  for(const [k,x,z,d,y] of [...HANG,...HANGV])art(k,x,z,d,y);
  F.hang('nlTruss',-4,-1.2,1.35);for(const z of [-2.2,0,2.2])F.hang('nlPend',-16.6,z,3.6);
  // the walls and the ceiling (2026-12-26): tufted velvet, brass lamps, crystal, smoked-mirror columns, heavy curtains at the way in
  F.set(-12.65,-7,'s').p('nlTuft',0,.05,0,1.0);F.set(6.35,-7,'s').p('nlTuft',0,.05,0,1.0);F.set(-13.75,8.5,'n').p('nlTuft',0,.05,0,1.0);F.set(7.95,8.5,'n').p('nlTuft',0,.05,0,1.0);for(const z of [-1.1,2.7])F.set(11,z,'w').p('nlTuft',0,.05,0,1.5);
  for(const [x,z,d] of SCON)F.set(x,z,d).p('nlSconce',0,.03,0,2.0);for(const [x,z,d] of SCONV)F.set(x,z,d).p('nlSconce',0,.03,0,1.9);
  for(const [x,z] of [[-13.4,-2.4],[-13.4,2.4],[-2.75,8.0],[2.75,8.0]]){put('nlColumn',x,z);blk(x,z,.76,.76);}F.set(0,8.5,'n').p('nlDrapes',0,.09);for(const [x,z] of CHAN)F.hang('nlChand',x,z,2.75);
  F.set(15,-1,'s').p('nlTuftr',0,.05,0,1.35);F.set(19,3.4,'w').p('nlTuftr',0,.05,0,1.35);F.set(16.4,8.5,'n').p('nlTuftr',0,.05,0,1.35);
  // the Crown Room: a round stage of its own, three booths, bottle service
  put('nlPodium',15,3.4);blk(15,3.4,2.5,2.5);use('nlpodium','The small stage',15,3.4,13.2,3.4,2.4,2.4,1);F.set(15,-1,'s').p('nlBooth',0,1.24);blk(15,.28,3.25,2.42);F.set(19,3.4,'w').p('nlBooth',0,1.24);blk(17.72,3.4,2.42,3.25);F.set(16.4,8.5,'n').p('nlBooth',0,1.24);blk(16.4,7.22,3.25,2.42);
  use('nlbottle','Bottle service',16.4,7.2,14.2,6.6,3.2,2.3,1.2);F.set(11,1.6,'e').p('nlSign',0,.09,0,1.7);F.hang('nlPend',15,.4,1.9);F.hang('nlPend',17.6,3.4,1.9);F.hang('nlPend',16.4,7.2,1.9);
  // the artists' lounge
  put('dnSofa',16.5,-5.75,0);blk(16.5,-5.85,4.5,1.75);put('dnCtable',16.4,-3.9);blk(16.4,-3.9,1.7,1.1);F.set(16.4,-1,'n').p('xTV',0,.09,0,1.1);use('tv','TV',16.4,-1.1,16.4,-2.3,1.9,.3,2.3,1);F.set(13.2,-7,'s').p('mkFridge',0,.36);blk(13.2,-6.6,.95,.75);use('fridge','The rider fridge',13.2,-6.6,13.2,-5.5,.9,.7,2.1);F.set(12.6,-1,'n').p('lbAward3',0,.10,0,1.05);
  // backstage
  F.kitchen(-16.2,-13,'s','fhsdcbp',{style:'k'});put('mkIsland',-16.4,-9.9);blk(-16.4,-9.9,3.1,1.2);for(const x of [-12.1,-10.5]){F.set(x,-13,'s').p('nlCrates',0,.42);blk(x,-12.55,1.45,.8);}
  [-8.2,-6.1,-4,-1.9].forEach((x,i)=>{F.set(x,-13,'s').p('nlVanity',0,.3);blk(x,-12.6,1.7,.72);put('nlPouf',x,-11.75);blk(x,-11.75,.5,.5);if(i===1)use('nlvanity','A mirror with lights',x,-12.6,x,-11.0,1.6,.6,1.9);});F.set(-5.6,-7,'n').p('nlCostumes',0,.4);blk(-5.6,-7.45,3.1,.85);use('nlcost','The costume rail',-5.6,-7.4,-5.6,-8.6,3,.7,2);F.set(-2.2,-7,'n').p('nlCostumes',0,.4);blk(-2.2,-7.45,3.1,.85);F.set(-9.5,-9.9,'e').p('fdSofa',0,.55);blk(-8.85,-9.9,1.15,2.9);F.set(1.2,-11.4,'w').p('xTV',0,.09,0,1.3);
  F.toilet(3.0,-13,'s');F.shower(1.85,-13,'s');F.sink(3.6,-10.9,'w');
  // Dion's office over a one-way window's worth of screens; the counting room behind it
  F.set(9,-13,'s').p('lbAward1',0,.10,0,1.0);put('xDesk',9,-10.6,0);put('xOChair',9,-11.6,0);blk(9,-10.9,1.95,1.9);use('nldesk',"Dion's desk",9,-10.6,9,-9.4,1.8,.9,1.2);for(const x of [8.2,9.8]){put('nlChair',x,-8.7,PI);blk(x,-8.7,.86,.86);}F.set(12.5,-11.8,'w').p('nlSafe',0,.4);blk(12.05,-11.8,.8,1.0);F.set(6.6,-7,'n').p('nlCams',0,.09,0,1.05);pot(6.0,-12.4);
  put('nlCount',15.8,-10);blk(15.8,-10,2.5,1.3);use('nlcount','The counting table',15.8,-10,15.8,-8.8,2.4,1.2,1.2);F.set(19,-10,'w').p('nlSafe',0,.4);blk(18.5,-10,.85,1.0);F.set(16,-13,'s').p('nlCrates',0,.42);blk(16,-12.55,1.45,.8);
  const w=walls(R,op);for(const q of w.walls)for(const o of q.open||[])if(o.kind!=='window'&&o.w>2.4)o.h=2.9;
  const plan={name:'crown',title:'The Velvet Crown',cell:.25,floors:[{y:0,h:H,lamps:[[-4,4.3,1.6,46,13,'#ff9a78'],[-4,4.2,-4.2,30,10,'#ff7fa8'],[4.9,3.9,1.6,36,11,'#ffb27a'],[-15.6,3.6,-1.8,18,8,'#ffb468'],[-14.6,3.6,4.6,16,9,'#ff9a78'],[4.2,3.8,6.6,14,8,'#ff9a78'],[15,3.7,3.4,22,9,'#ff9a68'],[0,3.0,10.8,14,8,'#ffc9a0'],[14,2.9,10.7,12,8,'#ffc88a']],rooms:R,walls:w.walls,stairs:[],items:F.items,over:F.over,blocks:F.blocks,uses:F.uses}],lost:w.lost,spawn:[0,11.4,0],door:[0,12.9,0,0,-.9],moves:(home,X,Z)=>show(home,X,Z,plan)};return dress(plan,{floors:[F],seed:4,kinds:{art:'living',kit:'works'},leave:['main','vip','ent','coat','stock','cor','cor2','cash']});}
// ---------------------------------------------------------------- Lyman Records
export function labelPlan(){const H=3.8,U=4.1,HU=3.42,W='#d9d2c6',DK='#23262b',o={trim:'#1d1d20',crown:false,door:'#2a2320'},R=(...a)=>({...r(...a.slice(0,8),a[8]||{}),...o}),fr=(fill,rail)=>({style:'frames',fill,rail,step:1.6});
  const st={x:7.7,z:7.6,dir:'n',w:1.4,to:1,steps:20,run:.25,rail:'r',tread:'floor:oak'},v0=st.z-5.05,v1=st.z-1.15,s0=st.x-.8,s1=st.x+.8;
  const g=[R('lobby','Lyman Records',-6,1,6,9,'blackmarble',W,{lamp:26,lampColor:0xffe2bd,band:{floor:'walnut',w:.3,in:.5}}),R('lounge',"The artists' lounge",-15,1,-6,9,'herring','#4a2f2a',{lamp:20,lampColor:0xffd4a4}),R('st','The stairs',6,1,9.4,9,'oak',W,{lamp:10}),R('listen','The listening room',9.4,1,15,9,'navycarpet',DK,{lamp:15,lampColor:0xffcf9a}),
      R('hall','The hall of records',-15,-1.2,15,1,'herring','#2f2527',{lamp:16,lampColor:0xffdcb0}),
      R('ctl','Studio A, the control room',-15,-9,-7,-1.2,'walnut',DK,{lamp:17,lampColor:0xffc48a}),R('booth','The vocal booth',-7,-9,-3.4,-5.1,'oak','#3b2a4a',{lamp:9,lampColor:0xffb98a}),R('drum','The drum room',-7,-5.1,-3.4,-1.2,'oak','#5a3b22',{lamp:9}),R('live','The live room',-3.4,-9,5.5,-1.2,'parquet','#6a4a30',{lamp:20,lampColor:0xffdcae}),R('b','Studio B, Joaquin le Chien',5.5,-9,15,-1.2,'walnut','#1f3036',{lamp:17,lampColor:0xffc99a})],
    G=new Hall(g);{const {put,blk,use,wall,art,pot}=kit(G);
    // the lobby
    G.set(0,1,'s').p('lbLogo',0,.06,0,1.75);put('lbRecept',0,3.4);blk(0,3.4,3.7,1.0);use('lbdesk','Reception',0,3.4,0,4.7,3.5,.9,1.2);put('officechair',.7,2.35);blk(.7,2.35,.6,.6);
    for(const q of [-1,1]){put('nlChair',q*4.9,6.9,-q*E);blk(q*4.9,6.9,.86,.86);pot(q*5.4,q<0?8.4:2.2);}put('fdTable',-4.9,5.7);blk(-4.9,5.7,1,1);put('nlChair',-4.9,4.5,E);blk(-4.9,4.5,.86,.86);G.set(-6,2.6,'e').p('lbAward1',0,.10,0,1.0);G.set(6,4.6,'w').p('lbAward2',0,.10,0,1.0);use('lbwall','The plaques',5.9,4.6,4.8,4.6,.2,3,2.4,1);
    // the lounge: the bar, the pool table, a machine
    G.set(-15,6.6,'e').p('dnBar',0,1.0);put('dnPool',-10.2,6.9);blk(-10.2,6.9,3.25,1.6);use('dnpool','Pool table',-10.2,6.9,-10.2,5.6,3.2,1.6,1);put('dnArcade',-7.3,1.75);blk(-7.3,1.72,1.7,1.2);use('dnarcade','The arcade machines',-7.3,1.7,-7.3,3.1,1.6,1.1,1.9);
    blk(-14.05,6.6,1.75,3.1);use('dnbar','The bar',-14.0,6.6,-12.75,5.0,1.7,3,1.3);G.set(-11.6,1,'s').p('xTV',0,.09,0,1.15);use('tv','TV',-11.6,1.1,-11.6,2.3,1.9,.3,2.3,1);
    // the listening room: the first press of everything
    G.set(12.2,1,'s').p('dnRecords',0,.25);blk(12.2,1.4,2.5,.7);use('lblisten','The turntable',12.2,1.4,12.2,2.6,2.4,.6,1.6);G.set(12.2,9,'n').p('fdSofa',0,.58);blk(12.2,8.4,2.9,1.15);put('dnCtable',12.2,6.2);blk(12.2,6.2,1.7,1.1);G.set(15,4.9,'w').p('lbMerch',0,.36);blk(14.6,4.9,.75,2.7);use('lbmerch','The merch wall',14.6,4.9,13.4,4.9,.7,2.6,2.2);
    // the hall of records
    for(const [x,k] of [[-12.6,'lbAward2'],[-4.4,'lbAward3'],[12.2,'lbAward1']])G.set(x,1,'n').p(k,0,.10,0,.95);for(const [x,k] of [[-9,'lbAward1'],[1.0,'lbAward2'],[9.4,'lbAward3']])G.set(x,-1.2,'s').p(k,0,.10,0,.95);use('lbwall','The hall of records',1,-1.1,1,-.1,3,.2,2.4,1);
    // Studio A: the desk looks at the booth, the two rooms through its glass
    put('lbSsl',-9.6,-5.1,-E);blk(-9.55,-5.1,1.6,4.3);put('xOChair',-11.3,-5.1,E);blk(-11.3,-5.1,.7,.7);use('lbmix','The mixing desk',-9.6,-5.1,-11.2,-4.1,1.5,4.2,1.3);G.set(-15,-5.1,'e').p('dnAcoustic',0,.09);G.set(-11.5,-9,'s').p('dnAcoustic',0,.09);put('fdSofa',-14.1,-5.1,E);blk(-14.0,-5.1,1.15,2.9);use('nap','The producer’s couch',-14.1,-5.1,-13,-5.1,1,2.8,.9);G.set(-13.9,-1.2,'n').p('lbRack',0,.36);blk(-13.9,-1.6,1.6,.72);
    G.set(-5.2,-9,'s').p('dnAcoustic',0,.09);put('dnMic',-5.2,-7.6,-E);blk(-5.2,-7.6,.8,.8);use('lbmic','The microphone',-5.2,-7.6,-5.2,-6.6,.8,.8,1.9);
    put('lbDrums',-5.35,-3.2,-E);blk(-5.4,-3.25,2.0,2.0);use('lbdrum','The drums',-5.35,-3.2,-5.2,-1.95,2,2,1.3);
    put('xPiano',-1.5,-7.3,.3);blk(-1.5,-7.3,1.9,1.9);use('scpiano','The piano',-1.5,-7.3,-1.4,-5.9,1.8,1.8,1.2);G.set(2.6,-9,'s').p('lbGuitars',0,.3);blk(2.6,-8.6,2.3,.7);use('lbguitar','The guitars',2.6,-8.6,2.6,-7.4,2.2,.6,1.4);G.set(5.5,-6.6,'w').p('lbAmps',0,.35);blk(5.05,-6.6,.8,2.1);put('lbStand',1.2,-4.2);blk(1.2,-4.2,.7,.7);put('lbStand',3.0,-4.6,-.5);blk(3,-4.6,.7,.7);G.set(-3.4,-7.5,'e').p('hframe3',0,.06,0,1.35);
    // Studio B: Joaquin's
    G.set(10.4,-9,'s').p('dnConsole',0,.72);blk(10.4,-8.25,3.1,1.35);put('xOChair',10.4,-6.8,PI);blk(10.4,-6.8,.7,.7);use('lbbeat','The beat desk',10.4,-8.2,11.6,-6.8,3,1.2,1.5);G.set(5.5,-6.4,'e').p('dnAcoustic',0,.09);G.set(15,-6.4,'w').p('dnAcoustic',0,.09);put('fdSofa',10.6,-3.1,PI);blk(10.6,-3.1,2.9,1.15);use('lbprod','Joaquin’s couch',10.6,-3.1,10.6,-4.2,2.8,1,.95);put('dnMic',13.8,-3.6,-E);blk(13.8,-3.6,.8,.8);G.set(6.75,-1.2,'n').p('lbGuitars',0,.3);blk(6.75,-1.6,2.3,.7);}
  const go=[['D',0,9,2.4],['a',-6,3.6,1.9],['a',6,8.1,1.5],['a',-3.4,1,1.8],['d',9.4,1.8,1],['d',-11.6,-1.2,1.05],['d',-3.4,-6.1,.95],['d',-3.4,-2.2,.95],['a',3.8,-1.2,1.7],['d',9.2,-1.2,1.05],['w',-7,-7,2.4,.95,2.3],['w',-7,-3.2,2.4,.95,2.3]];
  for(const x of [-3.7,3.7])go.push(['w',x,9,2.6,.3,3.3]);for(const x of [-13,-10.5,-8])go.push(['w',x,9,1.7,.7,3.1]);for(const x of [11,13.4])go.push(['w',x,9,1.7,.7,3.1]);
  // ---- upstairs
  const c0=-1.2,c1=1,u=[R('corr','The upstairs hall',-15,c0,15,c1,'herring','#2f2527',{lamp:15,lampColor:0xffdcb0}),R('off',"Dion's office",-15,c1,-6,9,'walnut','#1f2a2a',{lamp:20,lampColor:0xffd7a8,finish:fr('#1f2a2a',GOLD)}),R('board','The boardroom',-6,c1,6,9,'navycarpet',W,{lamp:22}),
      R('la','The landing',s1,c1,9.4,9,'oak',W,{g:'up',lamp:8}),R('lb','The landing',6,c1,s1,v0,'oak',W,{g:'up',lamp:false}),R('lc','The landing',6,v1,s1,9,'oak',W,{g:'up',lamp:false}),R('ld','The landing',6,v0,s0,v1,'oak',W,{g:'up',lamp:false}),R('sv','Stair',s0,v0,s1,v1,'oak',W,{void:'up',top:true}),
      R('ar','The A&R office',9.4,c1,15,9,'oak','#6d7a6a',{lamp:14}),R('vid','The video stage',-15,-9,-3,c0,'sealed','#3a3d42',{lamp:24}),R('c','The writing room',-3,-9,4,c0,'carpet','#44304e',{lamp:15,lampColor:0xffc99a}),R('wc1','Gents',4,-9,7,c0,'publictile','#39484c',{lamp:8}),R('wc2','Ladies',7,-9,10,c0,'publictile','#7b4a55',{lamp:8}),R('eat','The canteen',10,-9,15,c0,'oak','#c9b48e',{lamp:14})],
    F=new Hall(u);{const {put,blk,use,wall,art,pot}=kit(F);
    put('xDesk',-10.6,4.4,-E*0+PI*0);put('xOChair',-10.6,3.35,0);blk(-10.6,4.1,1.95,1.9);use('lbboss',"Dion's desk",-10.6,4.4,-10.6,5.7,1.8,.9,1.2);for(const q of [-1,1]){put('nlChair',-10.6+q*.95,6.5,PI);blk(-10.6+q*.95,6.5,.86,.86);}F.set(-10.6,1,'s').p('lbLogo',0,.06,0,1.35,{w:2.4});F.set(-15,5.4,'e').p('lbAward1',0,.10,0,1.0);F.set(-6,5.4,'w').p('unChester',0,.5);blk(-6.6,5.4,1.05,2.2);F.set(-15,2.3,'e').p('nlSafe',0,.4);blk(-14.55,2.3,.85,1);pot(-14.4,8.4);pot(-6.7,8.4);
    put('lbBoard',0,5);blk(0,5,5.9,2.9);use('lbmeet','The board table',0,5,0,7.2,5.6,2.6,1.2);F.set(0,1,'s').p('xTV',0,.09,0,1.1);F.set(6,5,'w').p('lbAward2',0,.10,0,.95);F.set(-6,5,'e').p('lbAward3',0,.10,0,.95);pot(5.4,8.4);pot(-5.4,8.4);
    F.desk(12.2,1,'s');F.set(15,5.2,'w').p('xBooks',0,.22);blk(14.75,5.2,.46,1.3);use('lbdemo','The demo pile',12.2,1.6,13.6,2.0,2,1.1,1.2);put('nlChair',11,7.8,2.6);blk(11,7.8,.86,.86);pot(14.3,8.3);
    put('lbCyc',-9.4,-6.1);blk(-9.4,-7.0,6.2,3.6);use('lbvideo','The video stage',-9.4,-6.4,-9.4,-3.6,6,3,2.6);put('lbCam',-7.4,-3.1,PI);blk(-7.4,-3.1,1.1,1.1);put('lbCam',-11.6,-3.1,PI*.93);blk(-11.6,-3.1,1.1,1.1);F.set(-13.9,-1.2,'n').p('nlVanity',0,.3);blk(-13.9,-1.6,1.7,.72);F.set(-3,-6.6,'w').p('nlCostumes',0,.4);blk(-3.45,-6.6,.85,3.1);
    put('dnSofa',.5,-8.0,0);blk(.5,-8.05,4.5,1.7);put('dnCtable',.4,-5.9);blk(.4,-5.9,1.7,1.1);F.set(-3,-3.7,'e').p('lbGuitars',0,.3);blk(-2.6,-3.7,.7,2.3);put('lbKeys',2.6,-3.8,-E);blk(2.7,-3.8,.7,1.6);use('lbwrite','The keyboard',2.6,-3.8,1.6,-3.8,.6,1.5,1.2);
    for(const [x0,x1] of [[4,7],[7,10]]){F.toilet(x0+.6,-9,'s');F.toilet(x0+2.0,-9,'s');F.sink(x1,-5.4,'w',true);F.towel(x0,-4,'e');}
    F.kitchen(12.5,-9,'s','fsdcbh',{style:'k'});F.nook(12.4,-4.6);}
  const uo=[['d',-7.4,c1,1.1],['D',0,c1,1.8],['a',7.7,c1,1.6],['d',10.2,c1,1],['d',-5,c0,1.1],['d',.4,c0,1],['d',5.2,c0,.95],['d',8.2,c0,.95],['d',11.2,c0,1]];
  for(const x of [-13,-10.5,-8,-4,-1.35,1.35,4,11,13.4])uo.push(['w',x,9,1.7,.7,2.75]);uo.push(['w',7.7,9,1.4,.7,2.75]);
  const a=walls(g,go),b=walls(u,uo);
  return dress({name:'label',title:'Lyman Records',cell:.25,floors:[{y:0,h:H,rooms:g,walls:a.walls,stairs:[st],items:G.items,over:G.over,blocks:G.blocks,uses:G.uses},{y:U,h:HU,rooms:u,walls:b.walls,stairs:[],items:F.items,over:F.over,blocks:F.blocks,uses:F.uses}],lost:[...a.lost,...b.lost],spawn:[0,7.4,0],door:[0,8.9,0,0,-.9]},{floors:[G,F],seed:5});}
let show=()=>null;export const setShow=f=>{show=f;};
