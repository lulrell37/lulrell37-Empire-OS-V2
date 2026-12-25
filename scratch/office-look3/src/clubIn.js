// The inside of the Empire Hills country club (owner's list, 2026-12-23): one floor behind the same windows the model outside has
// (tools/city/club.py OPEN; the building's front is +z here). Furniture: tools/interiors/clubin.py (ci…). Checked by test-venues.mjs club.
import {walls,Floor} from './neighborPlans.js';import {kit} from './dionIn.js';
const PI=Math.PI,E=PI/2,FACE={s:[0,1],n:[0,-1],e:[1,0],w:[-1,0]};
export const CLUBIN={H:4.4,hw:20};
// a wall with nothing behind it is an outside wall, thicker than one between two rooms, wherever on the plan it stands
export class ClubFloor extends Floor{constructor(rooms){super(0,[20,-11,11]);this.rooms=rooms;}
  off(x,z,f){const [a,b]=FACE[f],in_=(p,q)=>this.rooms.some(r=>p>r.x0&&p<r.x1&&q>r.z0&&q<r.z1),o=in_(x-a*.3+Math.abs(b)*.02,z-b*.3+Math.abs(a)*.02)?.075:.13;return [x+a*o,z+b*o];}}
export function clubPlan(){const H=CLUBIN.H,W='#efe6d3',OAK='#5b3c26',r=(id,name,x0,z0,x1,z1,floor,wall,o={})=>({id,name,x0,z0,x1,z1,floor,wall,trim:'#f3ecdd',crown:'#f3ecdd',door:'#5b3c26',...o});
  const panel=(fill,rail,e={})=>({style:'frames',fill,rail,...e});
  const R=[r('hall','The entrance hall',-8,4,8,11,'travertine','#eadfc8',{lamp:20,coffer:OAK,band:{floor:'blackmarble',w:.3,in:.5},finish:panel('#eadfc8',OAK,{step:1.6})}),
    r('lounge','The great lounge',-8,-8,8,4,'herring','#e9dcc2',{lamp:24,coffer:OAK,band:{floor:'walnut',w:.4,in:.5},finish:panel('#e9dcc2',OAK,{step:1.6})}),
    r('dine','The Terrace Room',-20,-11,-8,2,'parquet','#8fa58c',{lamp:24,coffer:'#efe6d3',band:{floor:'walnut',w:.35,in:.45},finish:panel('#8fa58c','#efe6d3',{step:1.7})}),
    r('kit','The kitchen',-20,2,-12.6,8,'publictile','#e8ebe8',{lamp:20,trim:'#eef0ec'}),
    r('cloak','The cloakroom',-12.6,5,-8,8,'marblehome','#cfd6c4',{lamp:10}),
    r('wc1','Gentlemen',-12.6,2,-10.3,5,'marblehome','#c3ccba',{lamp:8}),r('wc2','Ladies',-10.3,2,-8,5,'marblehome','#e2cfc4',{lamp:8}),
    r('bar','The Nineteenth Hole',8,-11,20,-3,'walnut','#264234',{lamp:20,coffer:'#3b2618',trim:OAK,crown:OAK,finish:panel('#264234','#4b3120',{step:1.5})}),
    r('corr','Locker corridor',8,-3,20,-1.4,'herring',W,{lamp:12,finish:panel(W,OAK,{step:1.5})}),
    r('his',"Gentlemen's lockers",8,-1.4,14,3,'travertine','#c9cdb8',{lamp:14,trim:OAK,crown:OAK,finish:panel('#c9cdb8',OAK,{step:1.4})}),r('hers',"Ladies' lockers",14,-1.4,20,3,'travertine','#dcc9bb',{lamp:14,trim:OAK,crown:OAK,finish:panel('#dcc9bb',OAK,{step:1.4})}),
    r('shop','The golf shop',8,3,20,8,'oak','#a9b79c',{lamp:20,coffer:OAK,band:{floor:'walnut',w:.3,in:.4},finish:panel('#a9b79c','#f3ecdd',{step:1.5})})];
  const op=[['D',0,11,2.3],['a',0,4,4.2],['a',-8,.4,2],['a',-8,6.5,1.5],['a',8,5.9,1.9],['a',8,-6,2],['a',8,-2.2,1.2],
    ['d',-15.6,2,1.1],['d',-11.5,5,.95],['d',-9.1,5,.95],['d',9.1,-1.4,1],['d',18.9,-1.4,1]];
  // the model's own windows: [x,z,w,sill,head]
  for(const x of [-5.4,5.4])op.push(['w',x,11,1.7,.75,3.6]);for(const x of [-17.6,-14.2])op.push(['w',x,8,1.2,1.15,3.2]);for(const x of [10.4,14,17.6])op.push(['w',x,8,1.9,.6,3.55]);
  for(const x of [-6,-3,0,3,6])op.push(['w',x,-8,1.9,.06,3.6]);for(const x of [-17.6,-14,-10.4,10.4,14,17.6])op.push(['w',x,-11,2.3,.06,3.7]);
  op.push(['w',-20,5,1.1,1.3,3.15],['w',20,5.6,1.9,.6,3.55]);for(const z of [-.6,-4.4,-8.2])op.push(['w',-20,z,1.9,.75,3.55]);for(const z of [-5.2,-8.6])op.push(['w',20,z,1.9,.75,3.55]);
  const F=new ClubFloor(R),{put,blk,use,wall,art,pot}=kit(F);
  const chand=(x,z)=>put('ciChand',x,z,0,H-1.76);
  // ---- the entrance hall: the reception desk to the right of the doors, the cups and the champions on either side of the arch
  {const s=F.set(5.9,4,'s');s.p('ciHonours',0,.075,0,1.15);use('clhon','Club champions',5.9,4.2,5.9,5.3,2,.3,2.8,1.1);}
  wall('ciCups',-5.4,4,'s',2.1,.56).use('clcups','The trophy cabinet',0,.3,0,1.35,[-1.02,0,1.02,.56],0,2.35);
  put('ciDesk',5.6,8.4,-E);blk(5.6,8.4,.86,2.75);use('cldesk','Reception',5.6,8.4,4.3,8.4,.9,2.7,1.5);put('officechair',6.75,8.4,-E);blk(6.75,8.4,.7,.7);
  put('ciRug',0,7.5,E);chand(0,7.5);for(const s of [-1,1])pot(s*2.1,10.3,'calathea',.42);
  put('ciWing',-6.7,8.1,E);put('ciWing',-6.7,10.0,E*1.2);blk(-6.75,8.1,.95,.95);blk(-6.75,10,1,1);put('stable',-6.95,9.05);put('alamp',-6.95,9.05,E,.7);blk(-6.95,9.05,.5,.5);use('mlread','Wing chair',-6.7,8.1,-5.5,8.1,.9,.9,1.15);
  // ---- the great lounge: the fire with two sofas and four wing chairs round it, a second circle by the garden doors, the grand piano
  {const s=F.set(-8,-3.9,'e');s.p('ciFire',0,.535,0,0);s.b(-1.62,0,1.62,1.08);s.use('clfire','The fire',0,.5,0,1.7,[-1.4,0,1.4,1],0,2);}
  put('ciRug',-4.0,-3.9,E);put('ciSofa',-4.1,-2.05,PI);put('ciSofa',-4.1,-5.75,0);blk(-4.1,-2.05,2.4,1);blk(-4.1,-5.75,2.4,1);put('ciLow',-4.1,-3.9,0);blk(-4.1,-3.9,1.4,.85);
  use('nap','Sofa',-4.1,-2.05,-4.1,-3.05,2.3,1,.9);use('nap','Sofa',-4.1,-5.75,-4.1,-4.75,2.3,1,.9);
  put('ciWing',-1.75,-3.25,-E*1.1);put('ciWing',-1.75,-4.6,-E*.9);blk(-1.72,-3.92,1.05,2.4);use('mlread','Wing chair',-1.75,-3.9,-2.75,-3.9,.9,2,1.15);
  put('ciRug',4.2,-4.3,E);for(const [a,b,q] of [[2.9,-5.6,.75],[5.5,-5.6,-.75],[2.9,-3,2.4],[5.5,-3,-2.4]]){put('ciWing',a,b,q);blk(a,b,1.05,1.05);}put('ciLow',4.2,-4.3,E);blk(4.2,-4.3,.85,1.4);use('mlread','Wing chair',5.5,-5.6,4.3,-6.2,.9,.9,1.15);
  put('ciRug',-3.6,1.0,0);for(const [a,b,q] of [[-5.1,.1,.75],[-2.1,.1,-.75],[-5.1,1.9,2.4],[-2.1,1.9,-2.4]]){put('ciWing',a,b,q);blk(a,b,1.05,1.05);}put('ciLow',-3.6,1.0,0);blk(-3.6,1,1.4,.85);use('mlread','Wing chair',-2.1,.1,-3.4,-.3,.9,.9,1.15);
  pot(-7.25,-7.2,'calathea',.42);pot(7.22,-7.32,'calathea',.42);
  put('xPiano',5.7,1.6,-E*.7);blk(5.9,1.7,2.3,2.3);use('scpiano','The grand piano',5.8,1.6,4.2,2.3,1.9,1.9,1.4);
  for(const [x,z] of [[-4,-3.9],[4.2,-4.3],[-3.6,1.0],[4.4,1.2]])chand(x,z);
  put('stable',-5.75,-2.0);put('alamp',-5.75,-2.0,0,.7);blk(-5.75,-2,.5,.5);put('stable',-5.75,-5.8);put('alamp',-5.75,-5.8,0,.7);blk(-5.75,-5.8,.5,.5);
  wall('ciCups',-5.2,4,'n',2.1,.56).use('clcups','The trophy cabinet',0,.3,0,1.35,[-1.02,0,1.02,.56],0,2.35);art('unPaint1',8,-3.9,'w',1.5);art('unPaint2',-8,-6.9,'e',1.5);
  use('clview','The terrace and the first tee',0,-7.8,0,-6.9,1.9,.3,3.2);
  // ---- the Terrace Room: nine white-clothed tables under three rings of candles, the host by the arch
  for(const x of [-17.6,-14,-10.4])for(const z of [-8.2,-4.6]){put('ciDtable',x,z,.4);blk(x,z,2.35,2.35);}
  for(const x of [-17.6,-14]){put('ciDtable',x,-1,.4);blk(x,-1,2.35,2.35);}
  for(const z of [-8.2,-4.6])use('mlclubdine','Table for four',-10.4,z,-12.15,z,2.2,2.2,1.05);use('mlclubdine','Table for four',-14,-1,-12.2,-1.2,2.2,2.2,1.05);use('mlclubdine','Table for four',-17.6,-4.6,-15.85,-4.6,2.2,2.2,1.05);
  put('ciHost',-9.3,-1.4,E);blk(-9.3,-1.4,.55,.7);use('mlclubdine','The host',-9.3,-1.4,-8.95,-.3,.6,.7,1.4);
  for(const x of [-17.6,-14,-10.4])chand(x,-6.4);chand(-14,-1);art('unPaint3',-8,-4.6,'w',1.45);art('unPaint4',-8,-8.6,'w',1.45);pot(-19.3,1.3,'calathea',.42);pot(-8.7,-10.3,'calathea',.42);pot(-19.3,-10.3,'calathea',.42);
  // ---- the kitchen: two ranges on the garden side, cold store and sinks, the pass in the middle
  F.kitchen(-16.3,8,'n','hsdbcbcbf',{style:'k'});F.kitchen(-20,5,'e','dbdsb',{style:'x'});
  put('mkIsland',-15.9,4.75,0);blk(-15.9,4.75,3.1,1.25);
  // ---- the cloakroom and the two washrooms off it
  F.sink(-10.3,8,'n',true);art('unPaint2',-12.6,6.5,'e',1.3);pot(-12.05,7.45,'anthurium',.3);
  F.toilet(-11.0,2,'s');F.sink(-12.6,3.0,'e');F.toilet(-9.6,2,'s');F.sink(-8,3.0,'w');F.towel(-10.3,3.9,'w');F.towel(-10.3,3.9,'e');
  // ---- the Nineteenth Hole: the long bar on the inside wall, the pool table, deep chairs by the garden doors
  put('dnBar',14,-3-.075-.99,PI);blk(14,-4.05,4.6,1.96);use('mlclubbar','The bar',14,-4.1,14,-5.95,4.4,1.9,1.35);for(const q of [-1.5,-.5,.5,1.5])put('xStool',14+q,-5.6,0);blk(14,-5.55,3.6,.42);
  put('dnPool',11.4,-8.6,E);blk(11.4,-8.6,1.6,3.25);use('dnpool','Pool table',11.4,-8.6,12.75,-8.2,1.6,3.2,1);
  put('ciRug',17,-8.5,0,0,{w:4});for(const [a,b,q] of [[15.6,-9.4,.9],[18.4,-9.4,-.9],[15.6,-7.6,2.2],[18.4,-7.6,-2.2]]){put('ciWing',a,b,q);blk(a,b,1,1);}put('ciLow',17,-8.5,0);blk(17,-8.5,1.4,.85);use('mlread','Wing chair',18.4,-7.6,17.2,-7.4,.9,.9,1.15);
  chand(11.4,-8.6);chand(17,-8.5);F.set(18.2,-3,'n').p('xTV',0,.09,0,1.45);use('tv','The big match',18.2,-3.2,18.2,-4.9,1.9,.3,2.6,1.3);pot(8.75,-10.3,'calathea',.42);
  // ---- the corridor and the two locker rooms
  art('unPaint1',12,-3,'s',1.4);art('unPaint3',16,-3,'s',1.4);
  for(const [a,m] of [[8,1],[20,-1]]){const X=q=>a+m*q,f=m>0?'e':'w',g=m>0?'w':'e';
    F.set(X(3.05),3,'n').p('ciLock',0,.53);blk(X(3.05),2.47,3.15,1);use('cllock','Your locker',X(3.05),2.5,X(3.05),1.45,3,.8,2.2);
    put('ciBench',X(3.0),.45,0);blk(X(3.0),.45,1.75,.5);use('clsit','The bench',X(3),.45,X(3),1.2,1.7,.45,.6);
    F.shower(X(6),.2,g);F.sink(X(0),.8,f,true);F.towel(X(6),1.45,g);}
  // ---- the golf shop: irons and woods along the back, shirts by the door, bags in the window, the till
  F.set(14.6,3,'s').p('ciClubs',0,.22);blk(14.6,3.3,3.2,.5);use('mlproshop','Irons and woods',14.6,3.3,14.6,4.5,3.1,.5,2.5);
  F.set(11.6,3,'s').p('ciShirts',0,.27);blk(11.6,3.35,2.2,.56);use('mlproshop','Shirts and caps',11.6,3.3,11.6,4.5,2.1,.5,2.3);
  put('ciTill',18.55,4.9,-E);blk(18.55,4.9,.7,2.15);use('mlproshop','The till',18.55,4.9,17.6,4.9,.7,2.1,1.4);
  for(const x of [12.2,15.8]){put('ciBags',x,7.2,PI);blk(x,7.2,1.15,.85);}use('mlproshop','Golf bags',12.2,7.2,12.2,6.2,1.1,.8,1.35);
  put('mlMirror',19.35,7.3,-E*1.5);blk(19.4,7.3,.75,.75);chand(14,5.6);
  const {walls:w,lost}=walls(R,op);
  for(const q of w)for(const o of q.open||[]){if(o.kind==='window'){o.round=true;if(o.w<1.3)o.bars=2;}else if(o.kind==='arch')o.h=o.w>3?3.3:2.8;else if(o.w>2)o.h=2.6;}
  return {name:'club',title:'Empire Hills Country Club',cell:.25,floors:[{y:0,h:H,rooms:R,walls:w,stairs:[],items:F.items,blocks:F.blocks,uses:F.uses}],lost,spawn:[0,9.6,0],door:[0,10.9,0,0,-.9],rail:OAK};}
