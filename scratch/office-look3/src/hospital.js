// Empire General Hospital (owner's list: "Hospital"; owner, 2026-12-17: "you should go to the hospital to give birth or do a home birth").
// The plan of its two public floors as data, like precinct.js, so test-venues.mjs proves every room can be walked to. Metres, the origin is
// the building's centre line, the street is to the south (+z). Venues.js builds it when he walks in; the outside, on General Avenue in
// Midtown (venueSites.js), is the Blender model `hospital` (tools/city/civic.py), whose windows are cut at the same places (WIN).
//   ground: lobby, cafeteria, emergency with four bays and the ambulance doors, pharmacy, two exam rooms, the CT scanner, staff room
//   above:  the ward (where he wakes up), intensive care, the operating room, maternity: birthing room, nursery, a mothers' suite
import {walls,Floor} from './neighborPlans.js';
const PI=Math.PI,E=PI/2;
export const HOSPITAL={hw:20,z0:-9,z1:11,Y2:3.75,H:3.3};
// [x, width, sill, head] on the south and north faces, [z, …] on the west and east
export const WIN=[{s:[...[-17.7,-14.7,-11.7,-8.7].map(x=>[x,2.2,.5,2.75]),[-4.4,3.2,.15,2.9],[4.4,3.2,.15,2.9],...[8.7,11.7,14.7,17.7].map(x=>[x,2.2,1.95,2.75])],
    n:[[-11.35,1.8,1.3,2.7],[-7.05,1.8,1.3,2.7],[-1.6,1.8,1.3,2.7],[1.7,1,2,2.7],[5.4,1.6,1.3,2.7],[17.3,2.2,1.1,2.7]],w:[[8.2,2.2,.5,2.75]],e:[]},
  {s:[-17.7,-14.7,-11.7,-8.7,-4.4,0,4.4,8.7,11.7,14.7,17.7].map(x=>[x,2.2,.8,2.7]),n:[[-17.4,2.2,.8,2.7],[-14.4,2.2,.8,2.7],[-10,1.8,.8,2.7],[-7.05,1.8,.8,2.7],[-1.6,1.8,.8,2.7],[14.2,2.2,.8,2.7],[17.3,2.2,.8,2.7]],w:[[3.4,1.4,.8,2.7],[-2.2,1.6,.8,2.7]],e:[]}];
const TEAL='#4f8f92',SEA='#8fb7b3',BLUE='#6f94ad',ROSE='#c79a9f',SAND='#b9a383';
const DADO={lobby:TEAL,corr:TEAL,ucorr:TEAL,stairs:TEAL,la:TEAL,lb:TEAL,lc:TEAL,void:TEAL,cafe:SAND,er:SEA,pharm:'#6d9a86',exam1:SEA,exam2:SEA,wc:'#8aa3a8',control:'#56707c',ct:BLUE,staff:SAND,
  birth:ROSE,nursery:ROSE,ward:SEA,icu:BLUE,suite:ROSE,docs:SAND,scrub:'#8aa3a8',or:'#7fb0a8',recov:SEA};
const R=(id,name,x0,z0,x1,z1,floor,wall,o={})=>({id,name,x0,z0,x1,z1,floor,wall,trim:'#d2d6d4',dado:DADO[id],...o});
export function hospitalPlan(){const {hw,z0,z1,Y2,H}=HOSPITAL,W='#c6d0d0',C='#d3ccbd',G=new Floor(0,[hw,z0,z1]),U=new Floor(1,[hw,z0,z1]),c0=-.4,c1=2;
  const st={x:-4.05,z:-1.6,dir:'n',w:1.4,to:1,steps:20,run:.27,rail:'r',tread:'floor:station'},v0=-1.6-20*.27-.05,v1=-1.5;
  // ---- ground floor
  const g=[R('cafe','Cafeteria',-hw,c1,-7,z1,'publicporcelain',C,{lamp:15}),R('lobby','Lobby',-7,c1,7,z1,'station',W,{lamp:17}),R('er','Emergency',7,c1,hw,z1,'clinic',W,{lamp:16}),
    R('corr','Corridor',-hw,c0,hw,c1,'station',W,{lamp:12}),R('pharm','Pharmacy',-hw,z0,-13.5,c0,'publicporcelain',W,{lamp:11}),R('exam1','Exam room 1',-13.5,z0,-9.2,c0,'clinic',W,{lamp:10}),
    R('exam2','Exam room 2',-9.2,z0,-4.9,c0,'clinic',W,{lamp:10}),R('stairs','Stair hall',-4.9,z0,-.2,c0,'station',W,{lamp:9}),R('wc','Restroom',-.2,z0,3.6,c0,'publictile','#bccaca',{lamp:7}),
    R('control','Scan control',3.6,z0,7.2,c0,'navycarpet','#b9c6cc',{lamp:5}),R('ct','CT scanner',7.2,z0,14.6,c0,'clinic',W,{lamp:11}),R('staff','Staff room',14.6,z0,hw,c0,'oak',C,{lamp:9})];
  const go=[['D',0,z1,2.2],['a',-7,4.6,1.9],['a',7,4.6,1.7],['a',-4.7,c1,1.7],['a',4.7,c1,1.7],['d',-9.4,c1,1.1],['d',9.4,c1,1.3],['a',-16.6,c0,2.2],['d',-11.35,c0,1.05],['d',-7.05,c0,1.05],['a',-1.7,c0,2],['d',1.7,c0,1],
    ['d',5.4,c0,1],['w',7.2,-4.2,2.4,1.05,2.2],['d',7.2,-1.5,.95],['d',11,c0,1.4],['d',17.3,c0,1]];
  const win=(L,Q)=>{for(const [x,w,s,h] of Q.s)L.push(['w',x,z1,w,s,h]);for(const [x,w,s,h] of Q.n)L.push(['w',x,z0,w,s,h]);for(const [z,w,s,h] of Q.w)L.push(['w',-hw,z,w,s,h]);for(const [z,w,s,h] of Q.e)L.push(['w',hw,z,w,s,h]);};
  win(go,WIN[0]);
  const put=(F,k,x,z,y=0,h=0,fit)=>F.put(k,x,z,y,h,fit),blk=(F,x,z,w,d)=>F.block(x-w/2,z-d/2,x+w/2,z+d/2);
  const use=(F,u,label,x,z,gx,gz,w,d,h,y0=0)=>F.uses.push({use:u,label,x,z,go:[gx,gz],box:[x-w/2,y0,z-d/2,x+w/2,h,z+d/2]});
  // a piece with its back to a wall: hw/dp = half its width, its depth; h = how high it hangs (hung pieces take no floor)
  const wall=(F,k,x,z,f,w,dp,h=0,floor=!h)=>{const s=F.set(x,z,f);s.p(k,0,dp/2+.01,0,h);if(floor)s.b(-w/2,0,w/2,dp);return s;};
  // a bed with its head to the wall: the panel over it, the monitor on one side, the drip on the other
  const bed=(F,x,z,f,label,{vit=true,iv=true,over=false,k='hsBed',u='nap'}={})=>{const s=F.set(x,z,f);s.p('hsHeadwall',0,.1,0,.93);s.p(k,0,1.3);s.b(-.56,0,.56,2.42);
    if(vit){s.p('hsVitals',-.98,.42);s.b(-1.22,.1,-.56,.7);}if(iv){s.p('hsIV',.98,.42);s.b(.56,.1,1.22,.7);}if(over)s.p('hsOverbed',-.38,1.62,PI);
    s.use(u,label,0,1.3,1.05,1.7,[-.52,.1,.52,2.4],0,1.1);return F.pt(x,z,f,1.05,1.7);};
  // the lobby: the bowed desk under the department signs, linked chairs down both sides, wheelchairs waiting by the doors
  put(G,'hsReception',0,4.75);blk(G,0,4.7,4.75,1.4);put(G,'xOChair',-1.3,3.35);put(G,'xOChair',.75,3.35);wall(G,'hsSign',0,c1,'s',1.5,.05,1.35);use(G,'hdesk','Front desk',0,4.75,0,6.15,4.7,1.4,1.3);
  wall(G,'hsSeats',-7,8.0,'e',2.45,.68);wall(G,'hsSeats',7,8.0,'w',2.45,.68);put(G,'hsSeats',-3.5,8.2,E);blk(G,-3.5,8.2,.7,2.5);put(G,'hsSeats',3.5,8.2,-E);blk(G,3.5,8.2,.7,2.5);use(G,'hwait','Waiting chairs',-3.5,8.2,-2.6,8.2,.7,2.4,1);
  put(G,'hsWheelchair',5.6,10.3,PI);blk(G,5.6,10.3,.75,1.05);put(G,'fern',-6.2,10.2);blk(G,-6.5,10.5,.6,.6);put(G,'fern',-6.25,2.8);blk(G,-6.5,2.5,.6,.6);put(G,'fern',6.25,2.8);blk(G,6.5,2.5,.6,.6);
  for(const x of [-2.5,2.5])wall(G,'pdNotice',x,c1,'s',1.2,.06,1.15);put(G,'pdCooler',-6.7,6.2,E);blk(G,-6.72,6.2,.5,.5);
  // the cafeteria: the hot line with a cook's aisle behind it, five round tables by the windows, the snack machines
  put(G,'hsServe',-15.2,3.95);blk(G,-15.2,3.95,4.5,1.15);use(G,'food','Cafeteria line',-15.2,3.9,-15.2,5.15,4.4,1.1,1.4);
  for(const [x,z] of [[-17.9,6.9],[-14.1,6.9],[-10.3,6.9],[-16,9.6],[-12.2,9.6]]){put(G,'hsCTable',x,z,.2);blk(G,x,z,1.65,1.65);}
  for(const z of [3.0,4.05])wall(G,'pdVend',-hw,z,'e',1,.85);use(G,'pvend','Snack machine',-19.45,4.05,-18.5,4.6,.9,1,1.9);put(G,'calathea',-7.6,10.4);blk(G,-7.6,10.4,.5,.5);wall(G,'pdNotice',-11.6,c1,'s',1.2,.06,1.15);
  // emergency: four curtained bays along the south wall, the station between them and the ambulance doors
  [8.7,11.7,14.7,17.7].forEach((x,i)=>{bed(G,x,z1,'n','ER bay '+(i+1));if(i){put(G,'hsCurtain',x-1.5,z1-1.3,E,.32);G.block(x-1.53,z1-2.5,x-1.47,z1-.1);}});
  put(G,'hsNurse',13.4,5.6);blk(G,13.4,5.6,3.75,.95);for(const x of [12.2,13.4,14.6])put(G,'xOChair',x,4.75);use(G,'hnurse','ER station',13.4,5.6,13.4,6.65,3.6,.9,1.4);
  wall(G,'hsAmbdoor',hw,4.6,'w',2.9,.25);wall(G,'hsCrash',7,7.4,'e',.95,.7);wall(G,'hsSinkcab',13.2,c1,'s',1.86,.6);wall(G,'hsXray',15.6,c1,'s',1,.11,1.25);wall(G,'hsMedshelf',11.4,c1,'s',1.25,.38);
  put(G,'hsGurney',18.0,2.75,E);blk(G,18,2.75,2.25,.75);use(G,'hambu','Ambulance doors',19.8,4.6,18.6,4.6,.4,2.8,2.4);
  // the pharmacy: counter with its window, rows of stock behind
  put(G,'hsPharm',-16.5,-3.2);blk(G,-16.5,-3.2,3.5,.7);use(G,'hpharm','Pharmacy',-16.5,-3.2,-16.5,-2.2,3.4,.7,1.4);wall(G,'hsSeats2',-hw,-1.6,'e',1.3,.68);
  for(let i=0;i<5;i++)wall(G,'hsMedshelf',-19.25+i*1.22,z0,'s',1.22,.38);for(const x of [-17.6,-16.38,-15.16]){put(G,'hsMedshelf',x,-6.02,PI);put(G,'hsMedshelf',x,-5.64,0);}blk(G,-16.38,-5.83,3.75,.82);
  // two exam rooms, one the mirror of the other
  for(const [x0,x1,m] of [[-13.5,-9.2,1],[-9.2,-4.9,-1]]){const a=m>0?x0:x1,b=m>0?x1:x0,fa=m>0?'e':'w',fb=m>0?'w':'e',tx=a+m*1.35;put(G,'hsExam',tx,-6.9);blk(G,tx,-6.9,.8,2.05);put(G,'hsVitals',tx-m*.85,-7.6);blk(G,tx-m*.8,-7.6,.6,.6);
    wall(G,'hsSinkcab',b,-6.4,fb,1.86,.6);wall(G,'hsEyechart',b,-3.6,fb,.5,.06,1.15);wall(G,'hsScale',b,-2.1,fb,.45,.55);G.desk(a,-2.4,fa);wall(G,'hsXray',a,-4.4,fa,1,.11,1.25);
    use(G,'hexam','Exam table',tx,-6.9,tx+m*.95,-5.9,.8,2,1.1);use(G,'hscale','Scale',b-m*.3,-2.1,b-m*1.0,-2.1,.5,.5,1.9);}
  // the elevators, the restroom
  for(const z of [-3.4,-6.4]){const s=wall(G,'hsElev',-.2,z,'w',1.9,.12,0,false);s.use('helev','Elevator',0,.1,0,.8,[-.75,0,.75,.3],0,2.3);}put(G,'calathea',-.85,-8.25);blk(G,-.6,-8.5,.5,.5);
  G.toilet(-.2,-8.1,'e');G.toilet(-.2,-6.7,'e');G.toilet(-.2,-5.3,'e');G.sink(3.6,-6.8,'w',true);G.sink(3.6,-4.4,'w',true);G.towel(3.6,-2.6,'w');
  // the scanner and its control room, a window between them
  put(G,'hsControl',6.72,-4.2,-E);blk(G,6.72,-4.2,.78,1.95);put(G,'xOChair',5.75,-4.2,E);wall(G,'hsXray',3.6,-4.2,'e',1,.11,1.25);wall(G,'pdFiles',3.6,-7.8,'e',1,.65);use(G,'hview','Scans',6.7,-4.2,5.4,-3.3,.7,1.9,1.5);
  put(G,'hsCT',10.9,-5.4);blk(G,10.9,-6.45,2.15,1);blk(G,10.9,-4.9,.7,2.05);use(G,'hct','CT scanner',10.9,-5.4,11.9,-4.4,2.1,3,2);wall(G,'hsMedshelf',14.6,-7.6,'w',1.25,.38);wall(G,'hsMedshelf',14.6,-6.3,'w',1.25,.38);put(G,'hsGurney',13.9,-2.9);blk(G,13.9,-2.9,.75,2.25);
  // the staff room
  G.kitchen(hw,-5.6,'w','fbsb');G.nook(17.6,-3.4,{t:'rtable2'});for(const x of [15.2,16.13])put(G,'pdLock',x,-8.55,0);blk(G,15.57,-8.72,1.95,.6);wall(G,'pdVend',14.6,-6.7,'e',1,.85);use(G,'pvend','Snack machine',15.05,-6.7,16.0,-6.6,.9,1,1.9);
  // ---- upstairs
  const u=[R('birth','Birthing room',-hw,c1,-13.5,z1,'oak','#d8c6c0',{lamp:11}),R('nursery','Nursery',-13.5,c1,-7,z1,'clinic','#dccbc6',{lamp:11}),R('ward','The ward',-7,c1,7,z1,'clinic',W,{lamp:16}),R('icu','Intensive care',7,c1,hw,z1,'clinic',W,{lamp:14}),
    R('ucorr','Corridor',-hw,c0,hw,c1,'station',W,{lamp:12}),R('suite',"Mothers' suite",-hw,z0,-12,c0,'oak','#d8c6c0',{lamp:10}),R('docs',"Doctors' office",-12,z0,-4.9,c0,'navycarpet',C,{lamp:11}),
    R('la','Landing',-3.25,z0,-.2,c0,'station',W,{g:'up',lamp:8}),R('lb','Landing',-4.9,z0,-3.25,v0,'station',W,{g:'up',lamp:false}),R('lc','Landing',-4.9,v1,-3.25,c0,'station',W,{g:'up',lamp:false}),R('void','Stair',-4.9,v0,-3.25,v1,'station',W,{void:'up'}),
    R('scrub','Scrub room',-.2,z0,3.6,c0,'publictile','#bccaca',{lamp:7}),R('or','Operating room',3.6,z0,11.5,c0,'theatre','#b2c8c2',{lamp:13}),R('recov','Recovery',11.5,z0,hw,c0,'clinic',W,{lamp:11})];
  const uo=[['d',-16.6,c1,1.3],['w',-11.2,c1,2.8,.9,2.3],['d',-8.2,c1,1.1],['a',-3.6,c1,1.7],['a',3.6,c1,1.7],['d',9.6,c1,1.4],['d',-15.8,c0,1.2],['d',-8.4,c0,1.05],['a',-1.7,c0,2],['d',1.7,c0,1.1],['d',3.6,-6.9,1.1],['d',9.9,c0,1.4],['d',13.2,c0,1.3]];win(uo,WIN[1]);
  // the ward: three beds down each side, curtains between, the nurses' station by the doors
  const beds=[];for(const [x,f,s] of [[-7,'e',1],[7,'w',-1]])[4.0,6.75,9.5].forEach((z,i)=>{const p=bed(U,x,z,f,'Ward bed '+(s>0?i+1:i+4),{over:i===1});beds.push({x:p[0],z:p[1],floor:1});if(i){put(U,'hsCurtain',x+s*1.3,z-1.375,0,.32);U.block(Math.min(x,x+s*2.5),z-1.4,Math.max(x,x+s*2.5),z-1.35);}});
  put(U,'hsNurse',0,4.1);blk(U,0,4.1,3.75,.95);for(const x of [-1.2,0,1.2])put(U,'xOChair',x,3.25);use(U,'hnurse',"Nurses' station",0,4.1,0,5.15,3.6,.9,1.4);put(U,'hsRecliner',-1.6,10.2,PI);blk(U,-1.6,10.2,.9,1);put(U,'hsRecliner',1.6,10.2,PI);blk(U,1.6,10.2,.9,1);put(U,'calathea',0,10.25);blk(U,0,10.5,.5,.5);
  put(U,'hsWheelchair',0,7.6,.4);blk(U,0,7.6,.9,1.1);
  // intensive care: five beds, machines at every one, the monitors watched from the middle
  for(const z of [4.0,6.75,9.5])bed(U,hw,z,'w','ICU bed');for(const z of [6.75,9.5])bed(U,7,z,'e','ICU bed');for(const z of [5.375,8.125]){put(U,'hsCurtain',hw-1.3,z,0,.32);U.block(hw-2.5,z-.03,hw,z+.03);}put(U,'hsCurtain',8.3,8.125,0,.32);U.block(7,8.1,9.5,8.15);
  put(U,'hsControl',13.5,6.6,PI);blk(U,13.5,6.6,1.95,.78);put(U,'xOChair',13.5,5.6,0);use(U,'hview','Monitors',13.5,6.6,13.5,5.0,1.9,.7,1.5);put(U,'hsAnes',13.4,9.9,PI);blk(U,13.4,9.9,.8,1);wall(U,'hsCrash',12.4,c1,'s',.95,.7);wall(U,'hsSinkcab',15.2,c1,'s',1.86,.6);
  // the operating room under its lamps, and the scrub sink you pass on the way in
  put(U,'hsORTable',7.6,-4.9);blk(U,7.6,-4.9,1.6,2.1);put(U,'hsORLight',7.6,-4.7,.3,H-1.13);put(U,'hsAnes',7.1,-7.3,0);blk(U,7.1,-7.3,.8,1);put(U,'hsMayo',9.1,-4.3,E);blk(U,9.1,-4.3,.55,.75);put(U,'hsVitals',8.6,-6.6);blk(U,8.6,-6.6,.6,.6);
  wall(U,'hsMedshelf',11.5,-7.6,'w',1.25,.38);wall(U,'hsMedshelf',11.5,-6.3,'w',1.25,.38);wall(U,'hsXray',11.5,-4.2,'w',1,.11,1.25);wall(U,'hsCrash',3.6,-3.2,'e',.95,.7);wall(U,'hsSinkcab',6.2,c0,'n',1.86,.6);use(U,'hor','Operating table',7.6,-4.9,6.3,-4.9,1.4,2,1.2);
  {const s=wall(U,'hsScrub',-.2,-4.2,'e',2.05,.57,.32,true);s.use('hscrub','Scrub sink',0,.3,0,1.1,[-1,0,1,.6],0,1.5);}wall(U,'hsMedshelf',3.6,-2.4,'w',1.25,.38);for(const x of [.4,1.33])put(U,'pdLock',x,-8.55,0);blk(U,.8,-8.72,1.95,.6);
  // recovery: two beds and a chair for whoever waits
  bed(U,hw,-7.1,'w','Recovery bed');bed(U,hw,-3.6,'w','Recovery bed');put(U,'hsCurtain',hw-1.3,-5.35,0,.32);U.block(hw-2.5,-5.38,hw,-5.32);put(U,'hsRecliner',12.3,-6.8,E);blk(U,12.3,-6.8,1,.9);put(U,'hsRecliner',12.3,-5.3,E);blk(U,12.3,-5.3,1,.9);wall(U,'hsSinkcab',16.2,c0,'n',1.86,.6);
  // the birthing room: the bed, the warmer waiting beside it, a recliner for the one holding a hand
  const bp=bed(U,-hw,6.7,'e','Birthing bed',{k:'hsBirth',u:'hbirth'});put(U,'hsWarmer',-18.9,9.9,E);blk(U,-19,9.9,.8,.8);put(U,'hsRecliner',-16.9,4.2,-.5);blk(U,-16.9,4.2,1,1);wall(U,'hsSinkcab',-13.5,7.8,'w',1.86,.6);put(U,'hsSeats',-15.6,10.2,PI);blk(U,-15.6,10.3,2.6,1);wall(U,'hsCrash',-13.5,4.4,'w',.95,.7);
  // the nursery, seen from the corridor through its window
  for(const z of [4.6,6.9])for(let i=0;i<4;i++){const x=-12.5+i*1.15;put(U,'hsBassinet',x,z,PI);blk(U,x,z,.52,1.02);}use(U,'hbabies','Bassinets',-10.8,4.6,-10.8,5.75,4,1,1.1);
  for(const x of [-12.7,-11.3]){put(U,'hsWarmer',x,10.4,PI);blk(U,x,10.4,.75,.8);}put(U,'hsRecliner',-7.7,7.6,-E);blk(U,-7.65,7.6,1,.9);wall(U,'hsSinkcab',-7,9.8,'w',1.86,.6);put(U,'calathea',-10,10.25);blk(U,-10,10.5,.5,.5);
  // the mothers' suite and the doctors' office
  bed(U,-hw,-5.6,'e','Suite bed',{vit:false,over:true});put(U,'hsBassinet',-18.6,-3.5,E);blk(U,-18.6,-3.5,1.05,.55);put(U,'hsRecliner',-17.9,-8.2,0);blk(U,-17.9,-8.3,.9,1);put(U,'hsSeats',-12.65,-5.6,-E);blk(U,-12.55,-5.6,1,2.6);U.dresser(-13.9,z0,'s',null);put(U,'xRug',-15.6,-5.4,E);put(U,'fern',-12.75,-8.15);blk(U,-12.5,-8.5,.6,.6);
  U.desk(-12,-6.6,'e');U.desk(-12,-3.6,'e');U.books(-4.9,-6.4,'w',2);put(U,'hsSeats',-8.4,-8.35,0);blk(U,-8.4,-8.45,2.6,1);wall(U,'hsXray',-4.9,-3.4,'w',1,.11,1.25);put(U,'rtable2',-8.2,-4.6);blk(U,-8.2,-4.6,1.3,1.3);put(U,'laptop',-8.2,-4.6,0,.75);
  for(const z of [-3.4,-6.4]){const s=wall(U,'hsElev',-.2,z,'w',1.9,.12,0,false);s.use('helev','Elevator',0,.1,0,.8,[-.75,0,.75,.3],0,2.3);}
  const lost=[],floors=[[G,0,g,go,[st]],[U,Y2,u,uo,[]]].map(([F,y,rooms,op,stairs])=>{const o=walls(rooms,op);lost.push(...o.lost);return {y,h:H,rooms,walls:o.walls,stairs,items:F.items,blocks:F.blocks,uses:F.uses};});
  return {name:'hospital',title:'Empire General Hospital',cell:.25,floors,lost,beds,birth:{x:bp[0],z:bp[1],floor:1},spawn:[0,z1-1,0],door:[0,z1-.1,0,0,-.9]};}
