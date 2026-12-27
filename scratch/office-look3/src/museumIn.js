// The Empire City Museum on Press Row (outside: tools/city/museum.py; exhibits: tools/interiors/museum_in.py mz…; what happens in it: museumAct.js). A great hall with the hunter's
// skeleton under its lamps, our painters in the west front, the ironclad in the east, sculpture and the sky behind, a shop and coffee. Front is +z. Checked by test-venues.mjs.
import {walls} from './neighborPlans.js';import {ClubFloor} from './clubIn.js';import {kit} from './dionIn.js';
const PI=Math.PI,E=PI/2,r=(id,name,x0,z0,x1,z1,floor,wall,o={})=>({id,name,x0,z0,x1,z1,floor,wall,trim:'#ece7dc',crown:'#ece7dc',door:'#3b2a1d',...o});
class Hall extends ClubFloor{constructor(R){super(R);this.over=[];}hang(k,x,z,d,yaw=0){this.over.push({key:k,x,z,y:-d,yaw});}}
// the paintings: which, the wall it hangs on, the height of its canvas's middle is always 1.5 m; w = its canvas
export const PAINTINGS=[['mzArt1',-19.5,9.2,'e',1.20],['mzArt5',-19.5,5.5,'e',1.24],['mzArt3',-19.5,1.8,'e',1.07],['mzArt2',-14.3,12,'n',1.20],['mzArt4',-17.3,-1,'s',.96],['mzArt6',-9.3,-1,'s',.96],['mzArt7',-7,1.4,'w',1.0],['mzArt8',-7,9.7,'w',1.07]];
export const SKY={x0:-7,z0:-12,x1:7,z1:-3.5,ch:5.6};
export function museumPlan(){const H=7.6,G={ch:5.6,lights:false},spot=(x,z,k=9,r=6.4,c=0xffe6c4,y=5.2)=>[x,y,z,k,r,c];
  const R=[r('hall','The great hall',-7,-3.5,7,12,'travertine','#e6ddca',{lamp:34,lampColor:0xffe9cc,lights:false,coffer:'#efe8d8',band:{floor:'blackmarble',w:.35,in:.6},finish:{style:'frames',fill:'#e6ddca',rail:'#f1ebdd',step:1.9},spots:[spot(0,1.4,26,10,0xffe2b8,7),spot(-2.4,5.4,22,9.5,0xffe2b8,7),spot(2.4,-1.2,16,9.5,0xffd9a6,7),spot(-5.2,9.2,14,9,0xffe6c4,6.6),spot(4.8,9,13,9,0xffe6c4,6.6)]}),
    r('paint','Painters of the Bay',-19.5,-1,-7,12,'herring','#39463f',{...G,lamp:26,lampColor:0xffe3bd,trim:'#d9cdb2',crown:'#d9cdb2',band:{floor:'walnut',w:.35,in:.5},spots:[spot(-18.1,9.2),spot(-18.1,5.5),spot(-18.1,1.8),spot(-14.3,10.6),spot(-17.3,.4,7),spot(-9.3,.4,7),spot(-8.4,1.4,7),spot(-8.4,9.7,7),spot(-13.2,5.5,8,5)]}),
    r('iron','The Ironclads',7,-1,19.5,12,'oak','#22303b',{...G,lamp:22,lampColor:0xffe3bd,trim:'#8f8878',crown:'#8f8878',spots:[spot(13.2,6.6,16,5),spot(9.4,1.6,9),spot(17.6,1.4,11),spot(17.8,8.4,9),spot(9.2,10,8),spot(13.2,1.6,7,5)]}),
    r('sculpt','Sculpture',-19.5,-12,-7,-1,'marble','#dcd7cb',{...G,lamp:26,lampColor:0xfff0dc,spots:[spot(-16.4,-4.4,13),spot(-16.2,-9.2,13),spot(-10.4,-9.4,12),spot(-12.6,-5.6,8,5)]}),
    r('sky','The night sky',-7,-12,7,-3.5,'blackmarble','#0a0d16',{...G,lamp:7,lampColor:0x7f9cff,trim:'#141824',crown:false,ceilCol:'#05070d',spots:[spot(-3.4,-6.2,15,4.6,0xffe2c0),spot(-4.6,-10,9,4.4,0x86a4ff),spot(3.6,-7.8,8,4.6,0xffc98a,3.6),spot(5.8,-10.9,6,3,0xdfe8ff)]}),
    r('shop','The museum shop and coffee',7,-7.5,19.5,-1,'oak','#e2dccd',{...G,ch:4.2,lamp:24,lampColor:0xffe3bd,spots:[spot(9.4,-6.3,8,4.4,0xffe6c4,3.9),spot(12.6,-6.3,8,4.4,0xffe6c4,3.9),spot(17,-5.4,10,4.6,0xffd9a6,3.9),spot(11.2,-2.6,6,4.4,0xffe6c4,3.9)]}),
    r('wc1','Gentlemen',7,-12,11.2,-7.5,'marblehome','#c9cfc9',{ch:3.2,lamp:9}),r('wc2','Ladies',11.2,-12,15.4,-7.5,'marblehome','#dcd0c6',{ch:3.2,lamp:9}),r('work','The conservation room',15.4,-12,19.5,-7.5,'oak','#d5d9d6',{ch:3.2,lamp:16})];
  const op=[['D',0,12,2.0],['a',-7,6.2,3],['a',7,6.2,3],['a',0,-3.5,3.2],['a',-13.3,-1,2.6],['a',13.2,-1,2.6],['a',-7,-7.6,2.2],['a',7,-5.3,1.8],['d',9.1,-7.5,.95],['d',13.3,-7.5,.95],['d',17.4,-7.5,.95],...[-4.35,4.35].map(x=>['w',x,12,2,.05,4.2]),...[-17,-11.6,11.6,17].map(x=>['w',x,12,1.9,1,5.4])];
  const F=new Hall(R),{put,blk,use,pot}=kit(F);
  // ---- the great hall: the hunter walking towards the doors, the desk to the left of them, two hangings, somewhere to sit and look up
  put('mzDino',.2,2.2,0);blk(.2,2.3,3.35,8);use('mzbones','Bones of the Bay',.2,2.2,3.1,4.4,3.1,7.4,3.4);
  put('mzDesk',-5.0,9.6,E);blk(-4.95,9.6,1.5,3.0);use('mzdesk','The ticket desk',-4.9,9.6,-3.2,9.6,1.4,2.8,1.4);
  for(const s of [-1,1])F.hang('mzHang',s*5.2,-1.4,3.6);for(const [x,z,y] of [[5.9,1.2,E],[-5.9,1.2,E]]){put('mzBench',x,z,y);blk(x,z,.7,1.9);use('mzsit','A bench',x,z,x-Math.sign(x)*1.1,z,.7,1.8,.8);}
  put('mzCards',5.6,10.6);blk(5.6,10.6,.6,.6);pot(-5.9,3.4);pot(5.9,3.4);pot(2.3,11.2);
  // picture lights on tracks round the galleries, turned to what is on the walls
  for(const [x,z,y] of [[-17.5,8.8,-E],[-17.5,3.2,-E],[-13.2,10,0],[-15.4,1,PI],[-11,1,PI],[-9,2.8,E],[-9,8.6,E], [9,9,-E],[9,2.6,-E],[17.5,9,E],[17.5,2.6,E],[13.2,7.4,0],[13.2,5.4,PI], [-16.6,-6.2,PI],[-11,-6.4,PI],[-15,-3.4,0],[-17.6,-7,-E]])F.hang('mzTrack',x,z,2.0,y);
  // ---- the paintings, and two benches in the middle to look at them from
  PAINTINGS.forEach(([k,x,z,f,h],i)=>{F.set(x,z,f).p(k,.12,.14,0,1.5-(h/2+.13));const a=f==='e'?1:f==='w'?-1:0,b=f==='n'?-1:f==='s'?1:0;F.uses.push({use:'mzart',label:'Painting '+(i+1),x:x+a*.2,z:z+b*.2,go:[x+a*1.9,z+b*1.9],box:[x+(a?Math.min(0,a*.4):-1.3),.6,z+(b?Math.min(0,b*.4):-1.3),x+(a?Math.max(0,a*.4):1.3),2.6,z+(b?Math.max(0,b*.4):1.3)]});});
  for(const z of [3.7,7.9]){put('mzBench',-13.2,z,E);blk(-13.2,z,.7,1.9);}use('mzsketch','A bench to draw from',-13.2,3.7,-14.4,3.7,.7,1.8,.8);use('mzsit','A bench',-13.2,7.9,-14.4,7.9,.7,1.8,.8);
  // ---- the ironclads
  put('mzShip',13.2,6.6,E);blk(13.2,6.6,1.1,3.0);use('mzship','The ironclad',13.2,6.6,11.7,6.6,1.1,3,2);put('mzCannon',17.4,1.6,-E*.94);blk(17.4,1.6,3.0,1.8);use('mzgun','Harbor gun No. 3',17.4,1.6,15.1,1.6,2.9,1.6,1.3);
  put('mzHelmet',9.3,1.4);blk(9.3,1.4,.75,.75);use('mzhelm','The deep diver',9.3,1.4,9.3,2.7,.7,.7,1.8);put('mzBell',17.7,8.6,-E);blk(17.7,8.6,.75,1.3);use('mzbell','The ship’s bell',17.7,8.6,16.3,8.6,.7,1.2,1.9);put('mzBench',9.0,10,0);blk(9,10,1.9,.7);use('mzsit','A bench',9,10,9,8.9,1.8,.7,.8);
  // ---- sculpture
  put('mzSail',-16.4,-4.4,.5);blk(-16.4,-4.4,1.6,1.6);use('mzsculpt','Three Sails',-16.4,-4.4,-14.7,-4.4,1.4,1.4,2.4);put('mzKnot',-16.2,-9.2,E);blk(-16.2,-9.2,1.1,1.1);use('mzsculpt','Tide Knot',-16.2,-9.2,-14.7,-9.2,1,1,2.2);
  put('mzStack',-10.4,-9.4,.3);blk(-10.4,-9.4,1.15,1.15);use('mzsculpt','Holding Still',-10.4,-9.4,-10.4,-7.9,1.1,1.1,2);put('mzBench',-12.9,-6.6,E);blk(-12.9,-6.6,.7,1.9);use('mzsit','A bench',-12.9,-6.6,-11.8,-6.6,.7,1.8,.8);pot(-18.7,-11.2);pot(-7.9,-1.8);
  // ---- the sky: the capsule on its stand, the planets turning over the floor, one stone from up there
  put('mzCapsule',-3.0,-8.4,0);blk(-3.0,-8.4,3.9,3.9);use('mzcap','The capsule',-3,-8.4,-2.6,-5.5,3.6,3.6,3.2);F.hang('mzPlanets',3.7,-7.8,2.05);use('mzplanets','The planets',3.7,-7.8,3.7,-5.8,1.4,1.4,1.2);put('mzMoonrock',5.9,-11);blk(5.9,-11,.65,.65);use('mzmoon','Stone from the Moon',5.9,-11,5.0,-10.2,.6,.6,1.8);
  // ---- the shop, and coffee at the far end
  F.set(11.2,-7.5,'s').p('mzShop',0,.2);F.set(11.2,-7.5,'s').b(-.6,0,.6,.4);use('mzshop','The museum shop',11.2,-7.3,11.2,-6.2,2.4,.5,2.3);put('mzCards',8.2,-2.2);blk(8.2,-2.2,.6,.6);
  put('apCafe',16.9,-2.3,PI,0);blk(16.9,-2.2,4.2,2.3);use('mzcafe','Coffee',16.9,-3.3,16.9,-4.2,4,.9,1.5);for(const x of [15.4,18.4]){put('nlTable',x,-6.0);blk(x,-6,.56,.56);}
  F.toilet(7,-11,'e');F.toilet(7,-9.4,'e');F.sink(11.2,-10.4,'w',true);F.towel(11.2,-9,'w');F.toilet(15.4,-11,'w');F.toilet(15.4,-9.4,'w');F.sink(11.2,-10.4,'e',true);F.towel(11.2,-9,'e');
  put('nlCrates',17.8,-11.2);blk(17.8,-11.2,1.6,1.1);
  const {walls:w,lost}=walls(R,op),plan={name:'museum',title:'Empire City Museum',cell:.25,floors:[{y:0,h:H,rooms:R,walls:w,stairs:[],items:F.items,over:F.over,blocks:F.blocks,uses:F.uses}],lost,spawn:[0,10.9,PI],door:[0,11.9,0,0,-.9],moves:(home,X,Z)=>show(home,X,Z,plan)};return plan;}
let show=()=>null;export const setMuseum=f=>{show=f;};
