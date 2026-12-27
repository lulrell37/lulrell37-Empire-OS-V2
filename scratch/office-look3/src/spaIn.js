// The Ice House, the baths on Press Row (outside: tools/city/icehouse.py; furniture: tools/interiors/spa_in.py sp…; what happens in it: spaAct.js). The old ice works: three pools under one tall
// brick room, a cedar sauna and a tiled steam room behind it, four treatment rooms, a room for a class, the boiler kept as the fire. Front is +z. Checked by test-venues.mjs and test-spa.mjs.
import {walls} from './neighborPlans.js';import {ClubFloor} from './clubIn.js';import {kit} from './dionIn.js';
const PI=Math.PI,E=PI/2,CED='#6b3d22',LIME='#cdbfa9',DK='#2c2119',r=(id,name,x0,z0,x1,z1,floor,wall,o={})=>({id,name,x0,z0,x1,z1,floor,wall,trim:DK,crown:false,door:CED,...o});
class Hall extends ClubFloor{constructor(R){super(R);this.over=[];}hang(k,x,z,d,yaw=0){this.over.push({key:k,x,z,y:-d,yaw});}}
export const H=6.4,SKY=[-8.6,-.2,7.6,3.6];   // the roof light over the hot pool: middle, width, depth
// where the water is: middle, half sizes of the water itself, its height, warm or cold; where he sits in it, how high the ledge is, which way he looks
export const POOLS={hot:{x:-8.6,z:-.2,w:3.2,d:1.95,y:.71,steam:26,seat:[-7.4,-1.78,0,.41]},warm:{x:2.4,z:.3,w:1.25,d:1.25,y:.53,steam:7,seat:[1.5,-.4,.5,.10]},cold:{x:-2.4,z:-.6,w:1,d:1,y:.96,steam:0,seat:[-2.4,-.6,0,.06]}};
// where he is put for each thing: x, z, yaw, height off the floor, the pose
export const SPOTS={hot:[...POOLS.hot.seat,'sitground'],warm:[...POOLS.warm.seat,'sitground'],cold:[...POOLS.cold.seat,'lookaround'],sauna:[-10.6,-9.44,0,.84,'sitground'],steam:[-4.6,-10.28,0,.44,'sitground'],yoga:[8.32,-.05,E,.01,'meditate']};
export const BEDS=[['t1','The River Room',-.6],['t2','The Moss Room',3.4]];
export function spaPlan(){const low={ch:3.0},spot=(x,z,k=8,rr=5,c=0xffc88e,y=2.7)=>[x,y,z,k,rr,c],brick={style:'tile',mat:'bricks',y1:6.3,tile:2.2,tint:'#cfc4b6'};
  const R=[r('hall','The baths',-14,-4,5,6,'travertine','#8d7663',{lamp:20,lampColor:0xffd3a0,lights:false,ceilCol:'#2a241f',coffer:'#3a2a1e',finish:brick,spots:[spot(-8.6,-.2,20,8,0x9fe6d8,2.4),spot(-12.6,4.6,9,6,0xffbd7c,2.6),spot(-3.2,4.6,9,6,0xffbd7c,2.6),spot(2.4,.3,12,5.6,0xffb878,2.4),spot(-2.4,-.6,9,4.4,0x8fc0ff,2.4),spot(-8.6,3.6,10,7,0xffcf9c,4.4),spot(2.2,4.4,9,6,0xffc88e,3)]}),
    r('lobby','The front desk',-5,6,5,11,'travertine',LIME,{ch:3.6,lamp:16,lampColor:0xffd6a4,lights:false,coffer:'#4a3222',spots:[spot(-3.2,7.4,10,5,0xff9a5c,2.2),spot(1.6,9.6,9,5,0xffd9ac,3.2),spot(-3.2,9.6,7,4.4,0xffd9ac,3.2)]}),
    r('change','The changing room',-11.4,6,-5,11,'travertine','#b9a98f',{...low,lamp:15,lampColor:0xffd6a4,lights:false,spots:[spot(-10,9.4,7,4.4),spot(-7.3,9.2,7,4.4),spot(-6,7.4,7,4)]}),r('wc1','Washroom',-14,6,-11.4,8.5,'publictile','#3d5148',{...low,lamp:8}),r('wc2','Washroom',-14,8.5,-11.4,11,'publictile','#3d5148',{...low,lamp:8}),
    r('lounge','The boiler room',5,3,14,11,'oak','#75604d',{ch:4.4,lamp:16,lampColor:0xffc084,lights:false,ceilCol:'#2a221c',coffer:'#3a2a1e',finish:{...brick,y1:4.3},spots:[spot(12.2,7,17,7,0xff8a3c,1.5),spot(11.6,4.8,9,4.6,0xffc88e,2.8),spot(7.2,9.4,8,5,0xffc88e,2.4),spot(8.4,5.4,7,5,0xffc88e,3.2)]}),
    r('yoga','The quiet room',5,-4,14,3,'lightoak','#d3c8b4',{ch:4.4,lamp:18,lampColor:0xffe2bd,lights:false,coffer:'#5a3f2b',spots:[spot(7,-.4,8,5.4,0xffe2bd,3.6),spot(10.4,-.4,8,5.4,0xffe2bd,3.6),spot(13,-.4,8,4,0xffb878,2.4)]}),
    r('sauna','The great sauna',-14,-11,-6.6,-4,'deck','#6b4327',{ch:2.9,lamp:11,lampColor:0xff9c50,lights:false,ceilCol:CED,finish:{style:'slats',mat:'walnut',y1:2.7,tint:'#a5683c'},spots:[spot(-10.4,-9.2,10,5,0xff9c50,2.2),spot(-12.7,-5.6,8,3.6,0xff6a24,1.2),spot(-9,-6,6,4.4,0xffa860,2.4)]}),
    r('steam','The steam room',-6.6,-11,-2.6,-6.6,'publictile','#0f2a35',{ch:2.9,lamp:9,lampColor:0x8fd0ff,lights:false,ceilCol:'#123039',finish:{style:'tile',mat:'bathtile',y1:2.8,tile:1.0,tint:'#2f6577'},spots:[spot(-4.6,-9.2,11,4.4,0x86c4ff,2.2),spot(-4.6,-7.2,5,3.4,0xffc890,2.4)]}),
    r('rain','The showers',-6.6,-6.6,-2.6,-4,'publictile','#24483e',{ch:2.9,lamp:9,lampColor:0xffd6a4,lights:false,spots:[spot(-4.6,-5.3,8,4,0xffdcb0,2.5)]}),
    r('cor','The corridor',-2.6,-5.6,14,-4,'oak',LIME,{...low,lamp:8,lampColor:0xffb878,lights:false,spots:[-.6,3.4,7.5,11.8].map(x=>spot(x,-4.8,4.5,3.4))}),
    ...[['t1','The River Room',-2.6,1.4,'#7f8a83'],['t2','The Moss Room',1.4,5.4,'#6d7657'],['mud','The mud bath',5.4,9.7,'#8c5f45'],['nails','Hands and feet',9.7,14,'#a58d75']].map(([id,n,a,b,w])=>r(id,n,a,-11,b,-5.6,id==='mud'?'station':'oak',w,{...low,lamp:9,lampColor:0xffb878,lights:false,spots:[spot((a+b)/2,-8.6,7,4.4,0xffc48a,2.4),spot((a+b)/2,-10.4,6,3.4,0xffa860,2.0)]}))];
  const op=[['D',1.6,11,1.9],['a',1.6,6,2.2],['d',-5,9.25,.95],['a',5,8.4,1.9],['d',-7,6,1.0],['a',5,4.7,1.8],['d',5,-2.9,1.0],['d',-11.4,7.4,.9],['d',-11.4,9.0,.9],['d',-9,-4,1.0],['a',-4.6,-4,1.5],['d',-4.6,-6.6,.95],['a',-1.2,-4,1.6],['d',-.6,-5.6,.95],['d',3.4,-5.6,.95],['d',7.5,-5.6,.95],['d',11.8,-5.6,.95],
    ...[-2.4,.9,4.2].map(z=>['w',-14,z,2.2,1.7,5.3]),...[-1.6,4.1].map(x=>['w',x,11,1.7,.8,3.0]),...[7.4,11.4].map(x=>['w',x,11,2.2,.8,3.6]),...[-2.6,1.8].map(z=>['w',14,z,1.6,.8,3.6])];
  const F=new Hall(R),{put,blk,use,pot}=kit(F);
  // ---- the lobby: the salt wall lit behind the desk
  F.set(-3.2,6,'s').p('spSalt',0,.01);put('spDesk',-3.2,8.1);blk(-3.2,8.1,2.9,.85);use('spdesk','The front desk',-3.2,8.1,-3.2,9.1,2.8,.8,1.2);pot(4.4,10.4);pot(-4.4,10.5);pot(4.4,6.7);
  // ---- where he changes
  for(const x of [-9.5,-7.0]){F.set(x,11,'n').p('spLockers',0,.01);blk(x,10.72,2.65,.56);blk(x,9.88,2.45,.4);}use('splocker','The lockers',-9.5,10.6,-9.5,9.3,2.4,.6,2.1);F.set(-9.7,6,'s').p('spTowels',0,.01);blk(-9.7,6.25,2.05,.46);use('sprobe','Towels and robes',-9.7,6.25,-9.7,7.2,2,.5,2);F.set(-5,7.5,'w').p('spVanity',0,.01);blk(-5.3,7.5,.58,2.45);use('spvanity','The washstand',-5.3,7.5,-6.3,7.5,.6,2.4,1.9);
  F.toilet(-13.3,6,'s');F.sink(-12.2,6,'s',true);F.toilet(-13.3,11,'n');F.sink(-12.2,11,'n',true);
  // ---- the baths
  {const p=POOLS.hot;put('spPool',p.x,p.z);blk(p.x,p.z,7.1,4.6);blk(p.x,p.z+2.75,1.8,1.0);use('sphot','The hot pool',p.x,p.z,p.x,3.5,6.8,4.3,.85);}
  {const p=POOLS.cold;put('spPlunge',p.x,p.z);blk(p.x,p.z,2.6,2.6);blk(p.x,p.z+1.5,.6,.6);use('spcold','The cold plunge',p.x,p.z,p.x,1.7,2.3,2.3,1.1);}
  {const p=POOLS.warm;put('spWarm',p.x,p.z);blk(p.x,p.z-.15,3.2,3.5);blk(p.x-.6,p.z+1.85,1.3,.7);use('spwarm','The warm pool',p.x,p.z,p.x-.6,3.0,3,3,.7);}
  for(const x of [-12.9,-11.3,-9.7,-4.9,-3.3])blk(x,4.95,.76,2.05),put('spLounger',x,4.95,PI);use('sprest','A lounger',-11.3,4.95,-11.3,3.45,.7,1.9,1);use('sprest','A lounger',-3.3,4.95,-3.3,3.45,.7,1.9,1);
  for(const [x,z] of [[-12.6,2.6],[-2.6,3.0],[-2.6,-2.6]])F.hang('spLantern',x,z,.02);F.hang('spLantern',2.4,.3,.02);F.hang('spLantern',2.6,4.6,.02);pot(-13.2,3.0);pot(3.9,-3.4);pot(-13.2,-3.2);
  // ---- heat and steam
  F.set(-10.3,-11,'s').p('spSauna',0,.01);blk(-10.3,-9.95,6.95,2.0);use('spsauna','The great sauna',-10.3,-10,-10.3,-8.4,6.8,1.9,1.4);put('spStove',-12.75,-5.3,PI);blk(-12.75,-5.3,1.15,1.15);blk(-13.6,-5.6,.5,.5);use('spstove','The stove',-12.75,-5.3,-11.4,-5.6,1.1,1.1,1.1);
  F.set(-4.6,-11,'s').p('spSteam',0,.01);blk(-4.6,-10.4,3.8,1.1);for(const s of [-1,1])blk(-4.6+s*1.38,-9.5,1.05,2.75);blk(-4.6,-9.0,.85,.85);use('spsteam','The steam room',-4.6,-10.4,-4.6,-7.7,3.6,1,.9);
  F.set(-6.6,-5.3,'e').p('spShower',0,.01);F.set(-2.6,-5.3,'w').p('spShower',0,.01);use('spbucket','The bucket shower',-6.2,-5.3,-5.3,-5.3,.7,1.1,2.6);use('spbucket','The bucket shower',-3.0,-5.3,-3.9,-5.3,.7,1.1,2.6);
  // ---- the treatment rooms
  for(const [id,name,x] of BEDS){put('spBed',x,-8.5);blk(x,-8.6,.95,2.3);F.set(x,-11,'s').p('spOils',0,.01);blk(x,-10.8,1.35,.5);use('spbed',name,x,-8.5,x+.95,-8.2,.9,2.1,.9);}
  put('spMudbath',7.5,-8.7);blk(7.5,-8.7,1.0,2.0);blk(8.1,-8.8,.25,.4);F.set(6.1,-11,'s').p('spOils',.1,.01);blk(6.2,-10.8,1.35,.5);use('spmud','The mud bath',7.5,-8.7,6.5,-8.3,.9,1.9,.8);
  for(const x of [10.8,12.8]){put('spNails',x,-9.7);blk(x,-9.45,.95,1.15);blk(x,-10.0+.0,.95,.3);}blk(11.8,-9.6,.5,.5);use('spnails','Hands and feet',10.8,-9.6,10.8,-8.2,.9,1.2,1.2);
  // ---- the quiet room
  put('spMats',9.0,-.4);use('spyoga','The mats',8.3,-.05,6.0,-.4,4.4,4,.3);put('spGong',13.3,-.4,-E);blk(13.3,-.4,.7,1.7);use('spgong','The gong',13.3,-.4,12.3,1.2,.6,1.5,1.8);pot(13.3,2.4);pot(13.3,-3.4);
  // ---- the boiler room: the fire, tea, somewhere to come down slowly
  F.set(14,7,'w').p('spHearth',0,.01);blk(13.5,7,1.0,3.35);use('spfire','The boiler',13.5,7,12.2,7,1,3,3);F.set(11.4,3,'s').p('spTea',0,.01);blk(11.4,3.2,3.2,.45);blk(11.4,4.15,3.3,.8);use('sptea','Tea',11.4,4.1,11.4,5.1,3.2,.8,1.2);
  for(const z of [6.3,7.7,9.1])put('spLounger',10.3,z,E),blk(10.3,z,2.05,.76);use('sprest','A lounger',10.3,7.7,8.9,7.7,1.9,.7,1);put('nlTable',6.9,9.6);blk(6.9,9.6,.56,.56);for(const a of [2.4,3.9]){const x=6.9+1.02*Math.sin(a),z=9.6+1.02*Math.cos(a);put('nlChair',x,z,a+PI);blk(x,z,.86,.86);}F.hang('spLantern',7.4,7.2,H-4.4);pot(9.0,3.7);pot(13.3,10.4);
  const {walls:w,lost}=walls(R,op),plan={name:'spa',title:'The Ice House',cell:.25,floors:[{y:0,h:H,rooms:R,walls:w,stairs:[],items:F.items,over:F.over,blocks:F.blocks,uses:F.uses}],lost,spawn:[1.6,9.9,PI],door:[1.6,10.9,0,0,-.9],moves:(home,X,Z)=>show(home,X,Z,plan)};return plan;}
let show=()=>null;export const setSpa=f=>{show=f;};
