// The inside of Empire International (REQUESTS: "a terminal (check-in, gates, waiting lounges)"), a plan as data like schools.js and
// hospital.js, so test-venues.mjs proves every room can be walked to. Metres; the street is to the south (+z), the apron to the north.
// West: arrivals and the baggage hall. Middle and east: the departures hall. Between them and the gates: customs, the Crown Club, security.
// Furniture: tools/interiors/airport_in.py (ap…).
import {walls,Floor} from './neighborPlans.js';
const PI=Math.PI,E=PI/2;
export const TERM={hw:30,z0:-20,z1:14,H:4.7};
// what flies (the boards show the same; `to` = a place in the game he can really land in)
export const FLIGHTS_OUT=[{no:'EA 108',to:'latveria',city:'Latveria',gate:3,at:'09:15'},{no:'EA 221',to:'wayne',city:'Gotham',gate:1,at:'09:40'}];
export const GATE_X=[-22.5,-7.5,7.5,22.5];
export function airportPlan(){const {hw,z0,z1,H}=TERM,G=new Floor(0,[hw,z0,z1]),put=(k,x,z,y=0,h=0,fit)=>G.put(k,x,z,y,h,fit),blk=(x,z,w,d)=>G.block(x-w/2,z-d/2,x+w/2,z+d/2);
  const use=(u,label,x,z,gx,gz,w,d,h,y0=0)=>G.uses.push({use:u,label,x,z,go:[gx,gz],box:[x-w/2,y0,z-d/2,x+w/2,h,z+d/2]});
  const a=-2,b=-9.5,W='#d9d5cb',N='#ccd3da',B='#cfd6df',o={trim:'#f4f2ec'};
  const r=(id,name,x0,z0,x1,z1,floor,wall,e={})=>({id,name,x0,z0,x1,z1,floor,wall,...o,...e});
  const rooms=[r('bags','Baggage claim',-hw,a,-14,z1,'station',N,{lamp:26}),r('hall','Departures hall',-14,a,1,z1,'concourse',W,{lamp:26,g:'hall'}),r('hall2','Departures hall',1,a,16,z1,'concourse',W,{lamp:26,g:'hall'}),r('hall3','Ticketing',16,a,hw,z1,'concourse',W,{lamp:26,g:'hall'}),
    r('customs','Arrivals corridor',-hw,b,-20,a,'station',N,{lamp:16}),r('wcw','Restrooms',-20,b,-14,a,'publictile','#cfdade',{lamp:12}),r('club','Crown Club',-14,b,1,a,'navycarpet','#262b36',{lamp:20,trim:'#caa24a'}),
    r('sec','Security',1,b,19,a,'station',B,{lamp:24}),r('duty','Empire Travel Shop',19,b,hw,a,'oak',W,{lamp:18}),
    r('g1','Gate 1',-hw,z0,-15,b,'navycarpet',W,{lamp:24,g:'gates'}),r('g2','Gate 2',-15,z0,0,b,'navycarpet',W,{lamp:24,g:'gates'}),r('g3','Gate 3',0,z0,15,b,'navycarpet',W,{lamp:24,g:'gates'}),r('g4','Gate 4',15,z0,hw,b,'navycarpet',W,{lamp:24,g:'gates'})];
  const op=[['D',0,z1,3],['D',22,z1,2.2],['D',-22,z1,2.2],['a',-14,9,3],['a',4.6,a,3],['a',12.6,a,3],['a',-26.5,a,2.2],['d',-17,a,1.1],['a',4.6,b,3],['a',12.6,b,3],['a',-26.5,b,2.2],['d',-17,b,1.1],['d',-1.2,b,1.2],['a',24.5,b,3.4]];
  for(const x of [-28,-17.5,-11.5,-8,-4.6,4.6,8,11.5,14.8,18.1,26,28.6])op.push(['w',x,z1,x===-28||x===28.6?1.8:2.8,.12,4.2]);
  for(const g of GATE_X)for(const d of [-5.5,-2.9,2.9,5.5])op.push(['w',g+d,z0,2.3,.12,4.2]);
  for(const s of [-1,1])for(const z of [-17.6,-12])op.push(['w',s*hw,z,3,.12,4.2]);op.push(['w',-hw,3,3,.8,4.2],['w',-hw,9,3,.8,4.2],['w',hw,1.5,3,.8,4.2],['w',hw,6,3,.8,4.2],['w',hw,10.5,3,.8,4.2]);
  // ---- the departures hall: four pairs of desks along the back wall's ends, kiosks in the middle, the model aeroplane, the board
  for(const x of [-11.4,-7.4,-3.4]){put('apCheckin',x,-.93);blk(x,-.9,3.75,2.6);use('apcheck','Check-in',x,.1,x,1.5,3.7,1.2,1.3);}
  for(const x of [18.6,22.6,26.6]){put('apCheckin',x,-.93);blk(x,-.9,3.75,2.6);use('apcheck','Ticket desk',x,.1,x,1.5,3.7,1.2,1.3);}
  for(const [x,z] of [[-9.4,4.4],[-5.4,4.4],[20.6,4.4],[24.6,4.4]]){put('apRope',x,z,E);blk(x,z,.4,4.4);}
  for(const [x,z] of [[-4.4,8.2],[-7,8.2],[4.4,8.2],[7,8.2]]){put('apKiosk',x,z);blk(x,z,1.25,.6);use('apkiosk','Self check-in',x,z,x,z+1.05,1.2,.6,1.8);}
  put('apPlane',8.6,3.4,-.6);blk(8.6,3.4,2.5,2.7);use('applane','The Flagship',8.6,3.4,8.6,5.4,2.6,2.8,2.6);
  put('apDep',.2,1.0,0,2.75);use('apfids','Departures board',.2,1,.2,3.6,4.2,.3,4.6,2.6);
  for(const x of [-10.6,12]){put('apSeats',x,12.4,PI);blk(x,12.4,3.1,.75);use('apseat','Seats',x,12.4,x,11.3,3,.7,1);}
  for(const [x,z] of [[-2.7,12.9],[2.7,12.9],[18.2,12.9],[-13.1,12.9],[29.2,12.9]]){put(x%2?'fern':'calathea',x,z);blk(x,z,.8,.8);}
  put('apBags',14.6,12.2,.4);blk(14.5,12.1,.95,1);put('apWay4',4.6,-.9,0,3.35);put('apWay4',12.6,-.9,0,3.35);put('apWay2',-12.2,9,-E,3.35);put('apWay3',14.4,7,E,3.35);
  // ---- the baggage hall
  put('apCarousel',-22,4.6);blk(-22,4.6,6.9,3.75);use('apbag','Baggage belt 1',-22,4.6,-22,7.35,6.8,3.7,1.3);put('apArr',-22,-1.35,0,2.75);use('apfids','Arrivals board',-22,-1.35,-22,1.2,4.2,.3,4.6,2.6);
  put('apTrolley',-15.3,3.1,-E);blk(-15.25,3.1,1.9,.8);put('apTrolley',-15.3,4.4,-E);blk(-15.25,4.4,1.9,.8);use('aptrolley','Luggage trolleys',-15.1,3.75,-16.9,3.75,1.8,2,1.1);
  for(const x of [-26.6,-17.4]){put('apSeats',x,12.6,PI);blk(x,12.6,3.1,.75);}use('apseat','Seats',-26.6,12.6,-26.6,11.4,3,.7,1);put('calathea',-29.3,7);blk(-29.3,7,.8,.9);
  // ---- the corridor in from the gates, the restrooms
  G.set(-hw,-5.7,'e').p('pdMap',0,.03,0,1.3);G.set(-20,-5.7,'w').p('apPoster4',0,.07,0,1.25);put('fern',-29,-8.6);blk(-29.3,-8.8,.8,.8);put('apWay2',-26.5,-8.3,PI,3.35);
  G.toilet(-20,-8.2,'e');G.toilet(-20,-6.7,'e');G.toilet(-20,-5.2,'e');G.sink(-14,-7.8,'w',true);G.sink(-14,-6,'w',true);G.sink(-14,-4.2,'w',true);G.towel(-20,-3.4,'e');
  // ---- the Crown Club: sofas round low tables, the bar, a wall of books, a view into the gates
  for(const [x,z] of [[-11.2,-6.4],[-6.4,-6.4]]){put('xRug',x,z);put('mtable2',x,z);put('sofa3',x,z+1.55,PI);blk(x,z+1.55,2.5,1);for(const s of [-1,1]){put('xArm',x+s*.75,z-1.35,s*-.14);blk(x+s*.75,z-1.35,.95,.95);}blk(x,z,1.15,.75);put('cvase1',x+.2,z,0,.4);}
  use('nap','Club sofa',-11.2,-4.85,-11.2,-5.75,2.5,1,.9);use('nap','Club sofa',-6.4,-4.85,-6.4,-5.75,2.5,1,.9);
  put('hsServe',-1.7,-3.2,0);blk(-1.7,-3.2,4.5,1.15);use('food','Club buffet',-1.7,-3.1,-1.7,-4.6,4.4,1.1,1.4);G.items[G.items.length-1].yaw=PI;
  G.books(-14,-5.8,'e',2);put('calathea',-13.3,-8.8);blk(-13.4,-8.9,.8,.8);put('fern',.1,-8.6);blk(.4,-8.9,.7,.7);G.set(-8.8,a,'n').p('xTV',0,.09,0,1.7);G.set(-8.8,a,'n').use('tv','News',0,.2,0,1.5,[-.9,0,.9,.3],1.4,2.7);
  // ---- security: two lanes, each with its arch beside it; people walk north
  for(const [x,g] of [[7.7,4.6],[15.7,12.6]]){put('apScan',x,-5.75,E);blk(x+.15,-5.75,1.6,6.2);put('apArch',g+.4,-5.75);blk(g-.1,-5.75,.16,.7);blk(g+.9,-5.75,.16,.7);use('apsec','Security lane',x,-5.75,g+.4,-3.6,1.2,6,1.5);
    put('apRope',g-1.9,-4.4,E);blk(g-1.9,-4.4,.35,4.2);}
  put('xOChair',9.25,-5.6,-E);put('xOChair',17.25,-5.6,-E);put('apWay1',4.6,-8.9,PI,3.35);put('apWay1',12.6,-8.9,PI,3.35);
  // ---- the travel shop
  for(const x of [20.9,23.5]){put('apShop',x,-2.42,PI);blk(x,-2.45,2.45,.7);}for(const z of [-4.6,-7.2]){put('apShop',29.55,z,-E);blk(29.5,z,.75,2.45);}
  use('apshop','Newsstand',23.5,-2.45,23.5,-3.6,2.4,.7,2.3);use('apshop','Snacks',29.5,-4.6,28.3,-4.6,.7,2.4,2.3);put('scCounter',21.4,-7.2,E);blk(21.4,-7.2,.85,3.5);use('apshop','Till',21.4,-7.2,22.6,-7.2,.8,3.4,1.4);put('apBags',26.6,-2.8,PI);blk(26.6,-2.8,1.1,.9);
  // ---- the gates: a desk and a door each, seats facing the glass, coffee in the middle
  GATE_X.forEach((x,i)=>{const s=G.set(x,z0,'s');s.p('apGdoor',0,.53);s.b(-1.15,0,1.15,.34);s.p('apGsign'+(i+1),0,.09,0,3.0);put('apGate',x+3.3,-17.6);blk(x+3.3,-17.75,2.3,1.35);
    use('apgate','Gate '+(i+1),x,z0+.2,x,z0+1.5,2.2,.4,2.6);use('apdesk','Gate '+(i+1)+' desk',x+3.3,-17.6,x+3.3,-16.3,2.2,1.2,1.4);
    for(const [dx,z,y] of [[-4.6,-16.2,PI],[-4.6,-15.25,0],[4.4,-14.6,PI],[4.4,-13.65,0]]){put('apSeats',x+dx,z,y);blk(x+dx,z,3.1,.72);}use('apseat','Gate seats',x-4.6,-16.2,x-4.6,-17.1,3,.7,1);use('apwindow','The apron',x-3.4,z0+.1,x-3.4,-18.9,4.6,.3,4.2,.2);});
  put('apCafe',-6.4,-10.6,PI);blk(-6.4,-10.75,4.1,2.5);use('apcafe','Empire Coffee',-6.4,-11.6,-6.4,-12.75,4,.9,1.5);
  put('apDep',4.6,-12.6,PI,2.75);use('apfids','Departures board',4.6,-12.6,4.6,-14.1,4.2,.3,4.6,2.6);put('apBags',16.6,-14.4,.3);blk(16.6,-14.5,1,1);put('calathea',-29.3,-10.3);blk(-29.3,-10.3,.8,.8);put('fern',29,-10.4);blk(29.3,-10.3,.8,.8);put('fern',-14.8,-19.2);blk(-14.8,-19.3,.8,.7);put('calathea',15,-19.2);blk(15,-19.3,.8,.7);
  // ---- what hangs on the walls: walnut panels, the travel posters, the club's name (yaw: s faces +z, n faces -z)
  const S=(k,x,z,f,y=0)=>G.set(x,z,f).p(k,0,.07,0,y);for(const x of [-7.4,9.1,19.7,23,26.3])S('apPanel',x,a,'s');
  S('apClub',-6.4,b,'s',2.75);S('apClub',-1.2,b,'n',2.95);[[-28.4,a,'s',2],[-18.9,a,'s',4],[-24,b,'s',1],[-22,a,'n',3],[-20.6,b,'n',2],[-10.6,b,'n',4],[8.6,b,'n',1],[18.4,b,'n',3],[21.4,b,'n',2],[27.6,b,'n',4],[8.6,a,'n',4],[17.4,a,'n',1]].forEach(q=>S('apPoster'+q[3],q[0],q[1],q[2],1.25));
  for(const [x,z,f,n] of [[-14,-.2,'w',1],[-14,4.4,'e',3],[-14,12.4,'e',4],[hw,8.2,'w',2]])S('apPoster'+n,x,z,f,1.25);
  const w=walls(rooms,op);return {name:'airport',title:'Empire International',cell:.25,apron:true,floors:[{y:0,h:H,rooms,walls:w.walls,stairs:[],items:G.items,blocks:G.blocks,uses:G.uses}],lost:w.lost,spawn:[0,z1-1.2,0],door:[0,z1-.1,0,0,-.9]};}
