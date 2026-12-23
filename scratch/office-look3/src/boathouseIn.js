// Inside the Boathouse on Lake Serene: the hire desk, the bait fridge and the root beer barrel, rods and life jackets, a corner by the stove looking
// out at the water, the workshop with a canoe being varnished, and the doors to the launching dock. Outside: tools/city/lakeside.py; furniture:
// tools/interiors/boathouse_in.py (bh…); what happens here: lakePlay.js desk(). The front is +z. Checked by test-venues.mjs, played by test-lakeside.mjs.
import {walls} from './neighborPlans.js';import {ClubFloor} from './clubIn.js';import {kit} from './dionIn.js';
const PI=Math.PI,E=PI/2;
export function boathousePlan(){const H=3.7,o={trim:'#e9e6dc',crown:false,door:'#5a1512'},r=(id,name,x0,z0,x1,z1,floor,wall,e={})=>({id,name,x0,z0,x1,z1,floor,wall,...o,...e}),PL={style:'frames',fill:'#dfe3dc',rail:'#eef0ea',step:.62},R=[
    r('shop','The Boathouse',-5.2,-5.4,2.9,5,'oak','#d6dbd3',{g:'open',lamp:24,lampColor:0xffe2bd,lights:false,coffer:'#8d6a45',finish:PL}),r('shopb','The Boathouse',-7.5,-5.4,-5.2,2.7,'oak','#d6dbd3',{g:'open',lamp:8,lampColor:0xffe2bd,lights:false,coffer:'#8d6a45',finish:PL}),r('snug','By the stove',2.9,-5.4,7.5,.4,'oak','#d6dbd3',{g:'open',lamp:14,lampColor:0xffd9ae,lights:false,coffer:'#8d6a45',finish:PL}),
    r('work','The workshop',2.9,.4,7.5,5,'concrete','#b9b6a8',{lamp:14}),r('wc','Washroom',-7.5,2.7,-5.2,5,'tile','#5f8a8d',{lamp:6})],
  F=new ClubFloor(R),{put,blk,use,art,pot}=kit(F),op=[['D',0,5,1.7],['d',-6.35,2.7,.85],['p',2.9,1.9,1.9],['p',0,-5.4,2.2],['w',-4.7,-5.4,3.6,.12,2.7],['w',4.9,-5.4,3.6,.12,2.7],['w',-7.5,0,1.3,.85,2.35],['w',-7.5,-3.2,1.3,.85,2.35],['w',7.5,-3.2,1.3,.85,2.35],['w',7.5,2.9,1.3,.85,2.35],['w',5.2,5,2.4,.75,2.35],['w',-3.6,5,1.9,1,2.3]];
  F.h=H;F.over=[];const hang=(k,x,y,z,yaw=0)=>F.over.push({key:k,x,z,y:y-H,yaw});
  // the desk with the oars behind it on the wall of the washroom
  put('bhDesk',-3.7,1.4,0);blk(-3.7,1.4,3.2,.9);use('bhhire','The hire desk',-3.7,1.4,-3.7,.35,3.1,.9,1.3);put('xStool',-3.4,2.35,PI);blk(-3.4,2.35,.45,.45);
  // the wall by the water: bait and root beer, the barrel
  F.set(-7.5,-1.6,'e').p('bhBait',0,.36);blk(-7.12,-1.6,.75,1.35);use('bhbait','Bait and root beer',-7.1,-1.6,-6,-1.6,.7,1.3,2);
  F.set(-7.5,1.65,'e').p('bhBarrel',0,.5);blk(-7,1.65,.95,.95);use('bhbeer','The root beer barrel',-7,1.6,-5.9,1.3,.9,.9,1.4);
  // jackets by the way out, rods on the dividing wall
  F.set(1.75,5,'n').p('bhJackets',0,.15);use('bhjacket','Life jackets',1.95,4.9,1.8,3.9,2.1,.35,1.9,.9);
  art('unPaint2',-2.0,5,'n',1.7);
  F.set(-7.5,-4.55,'e').p('sframe2',0,.06,0,1.5);
  // the corner by the stove
  F.set(7.5,-1.1,'w').p('bhRods',0,.14);blk(7.4,-1.1,.2,2.4);use('bhrods','The rod wall',7.35,-1.1,6.3,-1.1,.35,2.3,2.7,.2);
  put('ciRug',4.9,-3.1,E);put('ciWing',3.6,-4.3,.55);blk(3.6,-4.3,.95,.95);put('ciWing',6.4,-4.3,-.55);blk(6.4,-4.3,.95,.95);put('ciLow',5,-3.35);blk(5,-3.35,1.25,.8);use('bhsit','A chair with a view',3.6,-4.3,3.75,-3.2,.9,.9,1.1);
  put('pwHigh',-3.6,-3.2,.4);blk(-3.6,-3.2,1.4,1.4);use('bhlog','The lake log',-3.6,-3.2,-3.6,-2,1.1,1.1,1.3);
  // the workshop
  put('bhTrestle',5.2,2.6,0);put('lkKayak',5.2,2.6,0,.9);blk(5.2,2.6,1.2,3.4);use('bhcanoe','The kayak on the trestles',5.2,2.6,3.9,2.6,1.1,4.2,1.5,.7);
  F.set(7.5,1.25,'w').p('toolchest',0,.35);blk(7.12,1.25,.75,.8);F.set(3.5,.4,'s').p('shelves3',0,.28);
  // overhead: a canoe and a kayak in slings, lamps
  hang('lkCanoe',-4.4,2.72,-3.6,E);hang('lkCanoe',.2,2.66,1.9,E*.98);for(const [x,z] of [[-3.7,1.2],[-5.6,-3],[4.9,-3],[.4,-2.6]])hang('pwLamp',x,H-1.05,z);
  hang('lkOar',-2.9,2.8,-2.2,.06);hang('lkOar',-2.6,2.8,-2.3,PI-.05);hang('lkPaddle',2.2,2.75,-2.7,.1);
  // the washroom
  F.toilet(-7.5,4.35,'e');F.sink(-5.2,3.55,'w');F.towel(-6.9,5,'n');
  use('bhout','The doors to the dock',0,-5.35,0,-4.4,2.2,.4,2.5);pot(-1.75,-4.95,'pplant2',.28);pot(1.75,-4.95,'pplant2',.28);
  const {walls:w,lost}=walls(R,op);for(const q of w)for(const k of q.open||[])if(k.kind==='pass')k.h=2.7;
  return {cell:.25,floors:[{y:0,h:H,rooms:R,walls:w,stairs:[],items:F.items,over:F.over,paint:[],blocks:F.blocks,uses:F.uses}],lost,name:'boathouse',title:'The Boathouse',spawn:[0,3.9,0],door:[0,4.9,0,0,-.9]};}
