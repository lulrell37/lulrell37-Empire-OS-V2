// The two schools (owner's list: "elementary, middle, high: classrooms, gym, cafeteria, library, fields, buses"), on School Lane south of the
// Suburbs. The plans as data, like precinct.js and hospital.js, so test-venues.mjs proves every room can be walked to. Metres, the origin is
// the building's centre line, the street is to the south (+z). The outsides are the Blender models `elementary` and `highschool`
// (tools/city/schools.py), whose windows are cut at the same places (EWIN, HWIN). Furniture: tools/interiors/school.py (sc…).
import {walls,Floor} from './neighborPlans.js';
const PI=Math.PI,E=PI/2,FACES={s:0,n:PI,e:E,w:-E};
export const ELEM={hw:22,z0:-9,z1:11,H:3.4,Y2:3.8};
export const HIGH={hw:26,z0:-10,z1:12,H:3.6,Y2:3.95};
// [centre, width, sill, head] per floor: south and north faces by x, west and east by z
export const EWIN=[{s:[[-20,2.6,.8,2.7],[-17.5,1.6,.8,2.7],[-10.9,2.4,.8,2.7],[-7.4,2.4,.8,2.7],[-2.75,1.7,.15,2.85],[2.75,1.7,.15,2.85],[7,2.6,.8,2.7],[12,2.4,1,2.8],[15.6,2.4,1,2.8]],
  n:[[-19.6,2.4,1.75,2.8],[-16,2.4,1.75,2.8],[-10.9,2.4,.8,2.7],[-7.4,2.4,.8,2.7],[-2,1.2,2,2.75],[2.2,2.2,.9,2.7],[5.8,2.2,.9,2.7],[10.3,1.6,1.2,2.7],[15,2.4,.8,2.7],[19,2.4,.8,2.7]],w:[],e:[[-4.8,2.4,.8,2.7]]}];
export const HWIN=[{s:[[-23.6,2.6,.8,2.8],[-19.4,2.6,.8,2.8],[-14.9,2.6,.8,2.8],[-9.9,2.4,.8,2.7],[-6.3,2.4,.8,2.7],[-2.75,1.7,.15,2.9],[2.75,1.7,.15,2.9],[7,2.6,.8,2.7]],
    n:[[-23.2,2.4,.8,2.7],[-18.4,2.4,.8,2.7],[-13.4,2.4,.8,2.7],[-9.4,2.4,.8,2.7],[-3.3,1.4,.8,2.7],[.6,1.2,2,2.8]],w:[[8.2,2.4,.8,2.8]],e:[]},
  {s:[[-23.6,2.6,.8,2.8],[-19.4,2.6,.8,2.8],[-14.9,2.6,.8,2.8],[-7.7,2.4,.8,2.7],[-3.8,2.4,.8,2.7],[1.2,2.4,1.45,2.7],[4.8,2.4,1.45,2.7],[8.1,1.6,1.45,2.7],[14,2.6,.6,2.9],[18,2.6,.6,2.9],[22,2.6,.6,2.9]],
    n:[[-23.2,2.4,.8,2.7],[-18.4,2.4,.8,2.7],[-13.4,2.4,.8,2.7],[-9.4,2.4,.8,2.7],[-3.3,1.4,.8,2.7],[1.1,1.6,1.45,2.7],[7,2.2,.8,2.7],[14,2.6,.6,2.9],[18,2.6,.6,2.9],[22,2.6,.6,2.9]],w:[[7.4,2.4,.8,2.8]],e:[[-5,2.6,.6,2.9],[.9,2.6,.6,2.9],[6.8,2.6,.6,2.9]]}];
const R=(dado,trim)=>(id,name,x0,z0,x1,z1,floor,wall,o={})=>({id,name,x0,z0,x1,z1,floor,wall,trim,dado:dado[id],...o});
// the little tools both plans use
function kit(F){const put=(k,x,z,y=0,h=0,fit)=>F.put(k,x,z,y,h,fit),blk=(x,z,w,d)=>F.block(x-w/2,z-d/2,x+w/2,z+d/2);
  const use=(u,label,x,z,gx,gz,w,d,h,y0=0)=>F.uses.push({use:u,label,x,z,go:[gx,gz],box:[x-w/2,y0,z-d/2,x+w/2,h,z+d/2]});
  const wall=(k,x,z,f,w,dp,h=0,floor=!h)=>{const s=F.set(x,z,f);s.p(k,0,dp/2+.01,0,h);if(floor)s.b(-w/2,0,w/2,dp);return s;};
  // a room of desks looking at the board on its west wall: teacher's desk off to one side, `cols` across by `rows` deep
  const klass=(x0,z0,x1,z1,{board='scWhite',rows=4,cols=4,label='Blackboard lesson',step=1.38,abc=false}={})=>{const zc=(z0+z1)/2;const s=wall(board,x0,zc,'e',3.65,.13,.85);s.use('scclass',label,0,.1,0,1.1,[-1.8,0,1.8,.3],.8,2.1);if(abc)wall('scAbc',x0,zc,'e',3.7,.01,2.36);
    put('scTdesk',x0+1.75,z0+1.5,E);blk(x0+1.75,z0+1.5,.8,1.65);put('xOChair',x0+.95,z0+1.5,E);
    const xs=x0+3.75,zs=zc-(cols-1)*step/2;for(let i=0;i<rows;i++)for(let j=0;j<cols;j++){const x=xs+i*1.5,z=zs+j*step;put('scDesk',x,z,-E);blk(x,z,1.04,.68);}
    use('scseat','A desk',xs+(rows-1)*1.5,zs,xs+(rows-1)*1.5,zs+step/2,1.04,.7,.85);};
  return {put,blk,use,wall,klass};}
const cut=(L,Q,p)=>{for(const [x,w,s,h] of Q.s)L.push(['w',x,p.z1,w,s,h]);for(const [x,w,s,h] of Q.n)L.push(['w',x,p.z0,w,s,h]);for(const [z,w,s,h] of Q.w)L.push(['w',-p.hw,z,w,s,h]);for(const [z,w,s,h] of Q.e)L.push(['w',p.hw,z,w,s,h]);return L;};

// ---------------------------------------------------------------- Riverside Elementary: one floor
export function elementaryPlan(){const {hw,z0,z1,H}=ELEM,c0=-.6,c1=2.2,G=new Floor(0,[hw,z0,z1]),{put,blk,use,wall,klass}=kit(G);
  const W='#e9dfc6',S='#c9dde2',M='#cfe0c4',C='#efd9b4',r=R({lobby:'#7f9fb4',corr:'#7f9fb4',kinder:'#cfa777',grade2:'#8fab8c',grade4:'#8aa5b8',lib:'#b08d6e',art:'#c49584',nurse:'#9dbab4',music:'#a199b8',hall:'#7f9fb4',office:'#a8683c',princ:'#a8683c',wc:'#7f9aa8'},'#f3efe4');
  const rooms=[r('kinder','Kindergarten',-hw,c1,-13,z1,'schoolred',C,{lamp:14}),r('grade2','Second grade',-13,c1,-4,z1,'schoolblue',M,{lamp:14}),r('lobby','Lobby',-4,c1,4,z1,'school',W,{lamp:15}),
    r('office','Main office',4,c1,10,6.8,'navycarpet',W,{lamp:11}),r('princ',"Principal's office",4,6.8,10,z1,'navycarpet',C,{lamp:10}),r('hall','The hall',10,c1,hw,z1,'court',S,{lamp:17}),
    r('corr','Corridor',-hw,c0,hw,c1,'school',W,{lamp:13}),r('lib','Library',-hw,z0,-13,c0,'schoolgreen',C,{lamp:13}),r('grade4','Fourth grade',-13,z0,-4,c0,'schoolblue',S,{lamp:14}),r('wc','Restroom',-4,z0,0,c0,'publictile','#cfdade',{lamp:8}),
    r('art','Art room',0,z0,8,c0,'school',M,{lamp:13}),r('nurse',"Nurse's office",8,z0,12.6,c0,'clinic','#d4e2df',{lamp:10}),r('music','Music room',12.6,z0,hw,c0,'schoolred',S,{lamp:13})];
  const op=cut([['D',0,z1,2.2],['a',-2.75,c1,1.7],['a',2.75,c1,1.7],['d',4,4,1.1],['d',5.4,6.8,1],['d',-14.3,c1,1.1],['d',-5.3,c1,1.1],['a',11.6,c1,2],['d',-14.3,c0,1.1],['d',-5.3,c0,1.1],['d',-2,c0,1],['d',1.4,c0,1.1],['d',9.4,c0,1.05],['d',14,c0,1.1]],EWIN[0],ELEM);
  // the lobby: the children's work, a bench of small chairs, plants, flags by the doors
  wall('scTrophy',0,c1,'s',2.5,.55).use('sctrophy','Trophy case',0,.3,0,1.2,[-1.25,0,1.25,.55],0,2.1);put('pdFlags',-3.2,9.6,.6);blk(-3.3,9.7,.9,.9);put('fern',3.05,10.1);blk(3.5,10.4,.7,.7);
  wall('scBulletin',-4,6.6,'e',2.46,.04,1.05);put('hsSeats',-3.5,6.6,E);blk(-3.55,6.6,.75,2.5);use('hwait','Waiting chairs',-3.5,6.6,-2.5,6.6,.7,2.4,1);wall('scBulletin',4,8.6,'w',2.46,.04,1.05);
  // the main office and the principal
  put('scCounter',7.2,4.75,PI/1);blk(7.2,4.75,3.46,.8);use('scdesk','Main office',7.2,4.75,7.2,3.7,3.4,.8,1.4);put('xOChair',7.9,5.75,PI);wall('pdFiles',10,5.9,'w',1,.65);wall('pdNotice',7.2,c1,'s',1.2,.06,1.15);
  put('scTdesk',7.4,8.9,0);blk(7.4,8.9,1.65,.8);put('xOChair',7.4,8.0,0);put('xDChair',6.9,10.1,PI);put('xDChair',7.9,10.1,PI);blk(6.9,10.15,.6,.6);blk(7.9,10.15,.6,.6);use('scprinc','Principal',7.4,8.9,5.9,9.4,1.6,.8,1.4);G.books(10,8.9,'w',1);
  // kindergarten: the story rug under the alphabet, round tables, cubbies, an easel
  {const s=wall('scWkids',-hw,6.6,'e',3.65,.13,.7);s.use('scstory','Story corner',0,.1,0,1.6,[-1.8,0,1.8,.4],.6,2);}wall('scAbc',-hw,6.6,'e',3.7,.01,2.22);put('scSrug',-19.55,6.6);
  for(const [x,z] of [[-15.9,4.8],[-15.9,8.9],[-19.2,9.75]]){put('scKtable',x,z,.3);blk(x,z,1.85,1.85);}put('scTdesk',-20.4,3.7,E);blk(-20.4,3.7,.8,1.65);put('xOChair',-21.2,3.7,E);
  wall('scCubby',-13,6.85,'w',1.94,.37);put('scEasel',-17.9,3.3,.25);blk(-17.9,3.3,.75,.75);use('scart','Easel',-17.9,3.3,-18.2,4.4,.7,.7,1.2);
  klass(-13,c1,-4,z1,{board:'scWkids',rows:3,cols:4,label:'Second grade lesson',abc:true});wall('scCubby',-4,8.6,'w',1.94,.37);
  // the hall: the lunch line, tables, the stage at the far end
  put('hsServe',15.6,c1+1.95);blk(15.6,c1+1.95,4.5,1.15);use('food','Lunch line',15.6,c1+1.9,15.6,c1+3.1,4.4,1.1,1.4);for(const [x,z] of [[12.1,7.0],[15.8,7.0],[12.1,9.55],[15.8,9.55]]){put('scLunch',x,z);blk(x,z,3,1.6);}use('scsit','Lunch table',12.1,7,12.1,5.8,3,1.5,.9);
  put('scStage',hw-.13-1.73,6.6,-E);blk(hw-1.35,6.6,2.6,7.05);blk(hw-3.2,3.55,.95,.95);blk(hw-3.2,9.65,.95,.95);use('scstage','The stage',hw-1.8,6.6,17.95,5.3,2.6,7,3);
  // the corridor
  for(const x of [-20.6,-18.5,-11.6,-9.5])wall('scCubby',x,c0,'s',1.94,.37);for(const x of [-19,-9.2,7.2])wall('scBulletin',x,c1,'n',2.46,.04,1.05);wall('scFountain',4.6,c0,'s',1,.42).use('scdrink','Drinking fountain',0,.2,0,.95,[-.5,0,.5,.45],0,1.5);
  wall('scBulletin',18.4,c0,'s',2.46,.04,1.05);wall('hsSeats',18.8,c1,'n',2.45,.68);put('calathea',21.4,1.6);blk(21.5,1.7,.6,.6);
  // the library: low stacks, two tables, a reading rug
  for(const x of [-20.6,-18.6])put('scLibshelf',x,-7.6,E),blk(x,-7.6,.62,1.85);put('scLibshelf',-16.6,-7.6,E);blk(-16.6,-7.6,.62,1.85);use('scbook','Library shelves',-18.6,-7.6,-17.6,-7.2,.6,1.8,1.5);put('scLtable',-19.9,-4.4);blk(-19.9,-4.4,1.85,2);put('scLtable',-16.6,-4.4);blk(-16.6,-4.4,1.85,2);
  put('scLibdesk',-19.6,-1.75,PI);blk(-19.6,-1.75,3.46,.8);wall('scBulletin',-13,-5,'w',2.46,.04,1.05);G.books(-hw,-4.6,'e',2);
  klass(-13,z0,-4,c0,{rows:3,cols:4,label:'Fourth grade lesson'});wall('scPeriodic',-4,-6.6,'w',2.03,.03,1.05);
  G.toilet(-4,-7.9,'e');G.toilet(-4,-6.4,'e');G.toilet(-4,-4.9,'e');G.sink(0,-6.9,'w',true);G.sink(0,-4.6,'w',true);G.towel(0,-2.8,'w');
  // art: four easels, two worktables, the sink bench; music: chairs in a half circle round the piano
  for(const [x,y] of [[1.3,.3],[3.1,0],[4.9,-.2],[6.7,.2]]){put('scEasel',x,-7.7,y);blk(x,-7.7,.75,.75);}use('scart','Easel',3.1,-7.7,3.1,-6.7,.7,.7,1.2);put('scLab',5.9,-3.6);blk(5.9,-3.6,2.45,1.95);put('scKtable',2.4,-4.6,.2);blk(2.4,-4.6,1.85,1.85);wall('scBulletin',0,-4.4,'e',2.46,.04,1.05);
  G.set(8,-6.6,'e').p('hsExam',.0,1.1);blk(9.2,-6.6,.85,2.05);use('scnurse',"Nurse's couch",9.2,-6.6,10.2,-5.9,.8,2,1.1);wall('hsSinkcab',12.6,-6.4,'w',1.86,.6);wall('hsScale',12.6,-4.3,'w',.45,.55).use('hscale','Scale',0,.3,0,1,[-.25,0,.25,.55],0,1.9);wall('hsEyechart',12.6,-3.0,'w',.5,.06,1.15);G.desk(8,-3.1,'e');
  put('xPiano',20.2,-6.9,-2.2);blk(20.2,-7,2.1,2.1);use('scpiano','Piano',20.2,-6.9,18.7,-6.1,1.6,1.6,1.1);for(let i=0;i<7;i++){const a=.35+i*.4,x=17.4-2.9*Math.cos(a-.35+.0)*.95,z=-5.2+2.6*Math.sin(a-1.55);if(x<13.4)continue;put('scMusic',x,z,Math.atan2(18.6-x,-6.2-z));blk(x,z,.9,.9);}
  wall('scWhite',hw,-2.6,'w',3.65,.13,.85);
  const w=walls(rooms,op);return {name:'elementary',title:'Riverside Elementary',cell:.25,floors:[{y:0,h:H,rooms,walls:w.walls,stairs:[],items:G.items,blocks:G.blocks,uses:G.uses}],lost:w.lost,spawn:[0,z1-1,0],door:[0,z1-.1,0,0,-.9]};}

// ---------------------------------------------------------------- Empire High: two floors and a gym the height of both
export function highPlan(){const {hw,z0,z1,Y2,H}=HIGH,c0=-1,c1=2.6,gx=10,G=new Floor(0,[hw,z0,z1]),U=new Floor(1,[hw,z0,z1]);
  const W='#d9dbe0',C='#e2d8c4',S='#c8d3e0',B='#5a6f98',Y='#c2a468',r=R({lobby:B,corr:B,ucorr:B,stairs:B,la:B,lb:B,lc:B,void:B,cafe:Y,math:B,eng:'#6a7f5a',lab:'#4f8f92',wc:'#7f8c98',lock:B,gym:B,gymv:B,office:'#8a6238',princ:'#8a6238',lib:'#8a6238',hist:'#8f4f3e',comp:'#4a5a78',band:'#7a4a6a',artr:'#6a7f5a',lounge:'#8a6238',couns:'#6a7f5a'},'#eceae4');
  const sx0=-6.5,sx1=-1.8,sv=-4.85,st={x:-5.65,z:c0-1.2,dir:'n',w:1.4,to:1,steps:20,run:.27,rail:'r',tread:'floor:station'},v0=st.z-20*.27-.05,v1=st.z+.1;
  const g=[r('cafe','Cafeteria',-hw,c1,-12,z1,'school',C,{lamp:17}),r('math','Math room',-12,c1,-4,z1,'schoolblue',S,{lamp:14}),r('lobby','Lobby',-4,c1,4,z1,'station',W,{lamp:15}),r('office','Main office',4,c1,gx,7.8,'navycarpet',W,{lamp:11}),r('princ',"Principal's office",4,7.8,gx,z1,'navycarpet',C,{lamp:10}),
    r('corr','Main hall',-hw,c0,gx,c1,'station',W,{lamp:13}),r('lab','Science lab',-hw,z0,-15.5,c0,'clinic',W,{lamp:15}),r('eng','English room',-15.5,z0,sx0,c0,'schoolgreen',C,{lamp:14}),r('stairs','Stair hall',sx0,z0,sx1,c0,'station',W,{lamp:9}),r('wc','Restroom',sx1,z0,3,c0,'publictile','#c4ccd2',{lamp:8}),
    r('lock','Locker room',3,z0,gx,c0,'publictile',S,{lamp:11}),r('gym','The gym',gx,z0,hw,z1,'court',C,{lamp:24})];
  const go=cut([['D',0,z1,2.2],['a',-2.75,c1,1.7],['a',2.75,c1,1.7],['d',4,4.4,1.1],['d',5.4,7.8,1],['d',-5.3,c1,1.1],['a',-14.4,c1,2.2],['d',-16.8,c0,1.2],['d',-7.7,c0,1.1],['a',-3.3,c0,2],['d',.6,c0,1],['d',4.3,c0,1.1],['d',gx,-5,1.2],['a',gx,.8,2.4]],HWIN[0],HIGH);
  {const {put,blk,use,wall,klass}=kit(G);
    wall('scTrophy',0,c1,'s',2.5,.55).use('sctrophy','Trophy case',0,.3,0,1.2,[-1.25,0,1.25,.55],0,2.1);put('pdFlags',-3.2,10.6,.6);blk(-3.3,10.7,.9,.9);put('fern',3.05,11.1);blk(3.5,11.4,.7,.7);put('hsSeats',-3.5,7.4,E);blk(-3.55,7.4,.75,2.5);use('hwait','Waiting chairs',-3.5,7.4,-2.5,7.4,.7,2.4,1);wall('pdNotice',4,9.4,'w',1.2,.06,1.15);wall('pdNotice',-4,4.6,'e',1.2,.06,1.15);
    put('scCounter',7.2,5.3,PI);blk(7.2,5.3,3.46,.8);use('scdesk','Main office',7.2,5.3,7.2,4.2,3.4,.8,1.4);put('xOChair',7.9,6.3,PI);wall('pdFiles',gx,6.9,'w',1,.65);wall('pdNotice',7.6,c1,'s',1.2,.06,1.15);
    put('scTdesk',7.4,9.9,0);blk(7.4,9.9,1.65,.8);put('xOChair',7.4,9.0,0);put('xDChair',6.9,11.1,PI);put('xDChair',7.9,11.1,PI);blk(6.9,11.15,.6,.6);blk(7.9,11.15,.6,.6);use('scprinc','Principal',7.4,9.9,5.9,10.3,1.6,.8,1.4);G.books(gx,9.9,'w',1);
    // the cafeteria
    put('hsServe',-20.6,c1+1.95);blk(-20.6,c1+1.95,4.5,1.15);use('food','Lunch line',-20.6,c1+1.9,-20.6,c1+3.1,4.4,1.1,1.4);for(const x of [-23.2,-18.9,-14.6])for(const z of [7.6,10.3]){put('scLunch',x,z);blk(x,z,3,1.6);}use('scsit','Lunch table',-18.9,7.6,-18.9,6.4,3,1.5,.9);
    for(const z of [3.6,4.65])wall('pdVend',-hw,z,'e',1,.85);use('pvend','Snack machine',-25.45,4.65,-24.4,4.9,.9,1,1.9);wall('scBulletin',-12,6.4,'w',2.46,.04,1.05);
    klass(-12,c1,-4,z1,{rows:3,cols:5,label:'Math lesson',step:1.4});klass(-15.5,z0,sx0,c0,{rows:3,cols:5,label:'English lesson',step:1.4});wall('pdNotice',sx0,-6,'w',1.2,.06,1.15);
    // the lab
    {const s=wall('scWsci',-hw,-5.5,'e',3.65,.13,.85);s.use('scclass','Science lesson',0,.1,0,1.0,[-1.8,0,1.8,.3],.8,2.1);}put('scTdesk',-24.1,-5.5,E);blk(-24.1,-5.5,.8,1.65);for(const x of [-21,-17.6])for(const z of [-3.2,-5.75,-8.3]){put('scLab',x,z);blk(x,z,2.45,1.95);}use('sclab','Science bench',-21,-5.75,-19.3,-5.75,2.4,1.1,1.3);
    wall('scPeriodic',-15.5,-6.2,'w',2.03,.03,1.05);wall('hsMedshelf',-hw,-2.2,'e',1.25,.38);wall('hsMedshelf',-hw,-8.9,'e',1.25,.38);
    G.toilet(sx1,-9.0,'e');G.toilet(sx1,-7.5,'e');G.toilet(sx1,-6.0,'e');G.sink(3,-7.6,'w',true);G.sink(3,-5.2,'w',true);G.towel(3,-3.2,'w');
    // the locker room and the hall of lockers
    for(const x of [4.2,6.05,7.9])wall('scLockers',x,z0,'s',1.83,.44);for(const z of [-7.9,-6.05])wall('scLockers',3,z,'e',1.83,.44);put('pdLbench',6.8,-7.2);blk(6.8,-7.2,1.6,.45);put('pdLbench',6.8,-4.4);blk(6.8,-4.4,1.6,.45);use('sclocker','Lockers',6.05,-9.7,6.05,-8.8,1.8,.5,2);
    for(const x of [-24.6,-22.75,-20.9,-19.05,-14.4,-12.55,-10.7])wall('scLockers',x,c0,'s',1.83,.44);wall('scLockers',7.1,c0,'s',1.83,.44);for(const x of [-23.6,-21.75,-19.9,-18.05,-10.9,-9.05])wall('scLockers',x,c1,'n',1.83,.44);use('sclocker','Lockers',-10.9,c1-.25,-10.9,c1-1.1,1.8,.45,2);
    wall('scFountain',4.7,c1,'n',1,.42).use('scdrink','Drinking fountain',0,.2,0,.95,[-.5,0,.5,.45],0,1.5);wall('scBulletin',7.9,c1,'n',2.46,.04,1.05);
    // the gym: a court end to end, bleachers down the east side
    put('scCourt',17.2,1);G.set(17.2,z0,'s').p('scHoop',0,.92,0,2.65);G.set(17.2,z1,'n').p('scHoop',0,.92,0,2.65);use('schoop','Hoop',17.2,z0+1.5,17.2,z0+4.2,2.4,3,3.9);use('schoop','Hoop',17.2,z1-1.5,17.2,z1-4.2,2.4,3,3.9);
    for(const z of [-3.3,1,5.3]){put('scBleach',hw-.13-1.41,z,-E);blk(hw-1.45,z,2.85,4.25);}use('scsit2','Bleachers',hw-2.2,1,hw-3.4,1,1.4,4,1.6);wall('scScore',gx,7,'e',2.6,.14,2.2);put('scBallrack',10.75,-8.2,E);blk(10.75,-8.2,.5,1.35);}
  // ---- upstairs
  const u=[r('lib','Library',-hw,c1,-10,z1,'schoolgreen',C,{lamp:17}),r('hist','History room',-10,c1,-1,z1,'schoolred',C,{lamp:14}),r('comp','Computer room',-1,c1,gx,z1,'navycarpet',S,{lamp:14}),r('ucorr','Upper hall',-hw,c0,gx,c1,'station',W,{g:'up',lamp:13}),
    r('band','Band room',-hw,z0,-15.5,c0,'oak',C,{lamp:15}),r('artr','Art room',-15.5,z0,sx0,c0,'school',W,{lamp:14}),r('la','Landing',sv,z0,sx1,c0,'station',W,{g:'up',lamp:8}),r('lb','Landing',sx0,z0,sv,v0,'station',W,{g:'up',lamp:false}),r('lc','Landing',sx0,v1,sv,c0,'station',W,{g:'up',lamp:false}),r('void','Stair',sx0,v0,sv,v1,'station',W,{void:'up'}),
    r('lounge',"Teachers' lounge",sx1,z0,4,c0,'oak',C,{lamp:11}),r('couns','Counselor',4,z0,gx,c0,'navycarpet',C,{lamp:11}),r('gymv','Over the gym',gx,z0,hw,z1,'court',C,{void:'up'})];
  const uo=cut([['a',-12,c1,2],['d',-2.3,c1,1.1],['d',.4,c1,1.1],['d',-16.8,c0,1.2],['d',-7.7,c0,1.1],['d',-.6,c0,1.05],['d',5.3,c0,1.05]],HWIN[1],HIGH);
  {const {put,blk,use,wall,klass}=kit(U);
    // the library: the desk by the door, four stacks, tables by the windows
    put('scLibdesk',-14.9,5.0,0);blk(-14.9,5.0,3.46,.8);use('scbook','Library desk',-14.9,5,-14.9,6.1,3.4,.8,1.4);put('xOChair',-15.6,4.1,0);for(const x of [-24.4,-22.3,-20.2,-18.1])for(const z of [4.3,6.2]){put('scLibshelf',x,z,E);blk(x,z,.62,1.85);}use('scbook','Library shelves',-20.2,6.2,-19.2,6.2,.6,1.8,1.6);
    for(const x of [-23.4,-19.4,-15.4]){put('scLtable',x,9.9);blk(x,9.9,1.85,2);}put('scLtable',-12.0,8.3,E);blk(-12,8.3,2,1.85);wall('scBulletin',-10,5.2,'w',2.46,.04,1.05);
    klass(-10,c1,-1,z1,{rows:3,cols:5,label:'History lesson',step:1.4});for(const x of [1.2,3.6,6,8.4])U.desk(x,z1,'n');for(const z of [6,8.4])U.desk(gx,z,'w');for(const x of [3.8,6.2])U.desk(x,c1,'s');put('scTdesk',2.6,7.4,E);blk(2.6,7.4,.8,1.65);
    // the band room: two rows round the conductor, the piano; the art room; the lounge; the counselor
    {const cx=-24,cz=-5.5;for(const [rr,n,a0] of [[3.1,5,1.15],[4.7,6,1.0]])for(let i=0;i<n;i++){const a=-a0+2*a0*i/(n-1),x=cx+rr*Math.cos(a),z=cz+rr*.86*Math.sin(a);put('scMusic',x,z,Math.atan2(cx-x,cz-z));blk(x,z,.85,.85);}put('pdLectern',cx-.5,cz,E);blk(cx-.5,cz,.6,.7);use('scmusic','Band chair',cx+3.1,cz,cx+2,cz,.9,.9,1.3);}put('xPiano',-24.4,-8.4,.9);blk(-24.4,-8.4,1.9,1.8);use('scpiano','Piano',-24.4,-8.4,-22.9,-7.4,1.6,1.6,1.1);
    for(const x of [-14.4,-12.6,-10.8,-9]){put('scEasel',x,-8.7,.2);blk(x,-8.7,.75,.75);}use('scart','Easel',-12.6,-8.7,-12.6,-7.7,.7,.7,1.2);put('scLab',-13.4,-5.2);blk(-13.4,-5.2,2.45,1.95);put('scLab',-9.6,-5.2);blk(-9.6,-5.2,2.45,1.95);wall('scBulletin',-11.4,c0,'n',2.46,.04,1.05);
    U.kitchen(1.1,z0,'s','fbsdb');U.nook(2.5,-5.4,{t:'rtable2'});put('hsSeats',-1.3,-5.2,E);blk(-1.35,-5.2,.75,2.5);U.desk(gx,-7.6,'w');put('hsSeats2',4.5,-5.6,E);blk(4.45,-5.6,.75,1.35);U.books(gx,-4.6,'w',1);wall('pdNotice',4,-7.8,'e',1.2,.06,1.15);
    for(const x of [-24.6,-22.75,-20.9,-19.05,-14.4,-12.55,-10.7])wall('scLockers',x,c0,'s',1.83,.44);for(const x of [-24.6,-22.75,-20.9,-19.05,-17.2,-8.9,-7.05,-5.2])wall('scLockers',x,c1,'n',1.83,.44);wall('scFountain',2.6,c0,'s',1,.42).use('scdrink','Drinking fountain',0,.2,0,.95,[-.5,0,.5,.45],0,1.5);wall('scBulletin',4.4,c1,'n',2.46,.04,1.05);
    use('scview','The gym, from above',gx-.1,.8,gx-.9,.8,.3,3,1.2);}
  const lost=[],floors=[[G,0,g,go,[st]],[U,Y2,u,uo,[]]].map(([F,y,rooms,op,stairs])=>{const o=walls(rooms,op);lost.push(...o.lost);return {y,h:H,rooms,walls:o.walls,stairs,items:F.items,blocks:F.blocks,uses:F.uses};});
  return {name:'high',title:'Empire High School',cell:.25,floors,lost,spawn:[0,z1-1,0],door:[0,z1-.1,0,0,-.9]};}
