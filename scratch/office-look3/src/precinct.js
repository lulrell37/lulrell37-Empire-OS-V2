// The police precinct (owner's list: "Police: precinct downtown (front desk, offices, interrogation, cells, sally port)"). The plan of its two
// floors, as data like neighborPlans.js, so test-venues.mjs proves every room can be walked to. Metres, the origin is the building's centre,
// the street is to the south (+z). The inside is built when he walks in (venues.js); the outside, on its lot on
// Brickell Street (venueSites.js), is the Blender model `precinct` (tools/city/civic.py), whose windows are cut at the same places (WIN).
import {walls,Floor} from './neighborPlans.js';
const PI=Math.PI,E=PI/2;
export const PRECINCT={hw:13,z0:-8.5,z1:8.5,Y2:3.75,H:3.3};
// windows, the same list the model is cut from: [x, width, sill, head] on the south and north faces, [z, …] on the west and east
export const WIN=[{s:[-10.8,-7.2,-3.6,3.6,7.2,10.8].map(x=>[x,1.6,.9,2.6]),n:[[-10.6,1.6,.9,2.6],[-7,1.6,.9,2.6],[-3.4,1.6,.9,2.6],[0,1.6,.9,2.6],[4.67,1.1,2.25,2.7],[8,1.1,2.25,2.7],[11.33,1.1,2.25,2.7]],w:[[-5.4,1.6,.9,2.6],[6,1.6,.9,2.6]],e:[]},
  {s:[-10.8,-7.2,-3.6,0,3.6,7.2,10.8].map(x=>[x,1.6,.8,2.5]),n:[[-10.6,1.4,1.8,2.5],[-7,1.4,1.8,2.5],[-2.2,1,1.8,2.5],[7,1.6,.8,2.5],[10.6,1.6,.8,2.5]],w:[[2,1.6,.8,2.5],[6,1.6,.8,2.5]],e:[[-5.4,1.6,.8,2.5]]}];
// painted wainscot, two-tone like every old station house: navy out front, sage by the cells, oak-brown in the offices
const DADO={lobby:'#2b3d57',stairs:'#2b3d57',la:'#2b3d57',lb:'#2b3d57',lc:'#2b3d57',void:'#2b3d57',hall:'#51657a',uhall:'#51657a',report:'#3f5268',squad:'#3f5268',brief:'#3f5268',captain:'#5a3d28',interro:'#5d666a',observe:'#2c3238',
  booking:'#6f8478',cells:'#6f8478',evid:'#7a7f80',arms:'#5d666a',lock:'#3f5268',break:'#7c5a3c',labr:'#8b9aa0',wc:'#7d9196'};
const R=(id,name,x0,z0,x1,z1,floor,wall,o={})=>({id,name,x0,z0,x1,z1,floor,wall,trim:'#3c3a36',dado:DADO[id],...o});
export function precinctPlan(){const {hw,z0,z1,Y2,H}=PRECINCT,B='#c3ccd3',C='#d8d1c1',D='#a9b8c6',G='#b4bfb5',G0=new Floor(0,[hw,z0,z1]),U=new Floor(1,[hw,z0,z1]);
  const st={x:6.35,z:6.5,dir:'n',w:1.3,to:1,steps:20,run:.27,rail:'r',tread:'floor:station'},v0=6.5-20*.27-.05,v1=6.6;
  // ---- ground floor
  const g=[R('lobby','Front desk',-5.5,-.5,5.5,z1,'station',C,{lamp:14}),R('report','Report room',-hw,3.6,-5.5,z1,'navycarpet',D),
    R('interro','Interview room',-hw,-.5,-9.2,3.6,'sealed',G,{lamp:7}),R('observe','Observation',-9.2,-.5,-5.5,3.6,'navycarpet','#4b545e',{lamp:3}),
    R('stairs','Stair hall',5.5,-.5,8.6,z1,'station',C,{lamp:7}),R('booking','Booking',8.6,-.5,hw,z1,'sealed',G),
    R('hall','Corridor',-hw,-2.2,hw,-.5,'station',B,{lamp:8}),R('squad','Detectives',-hw,z0,2.7,-2.2,'navycarpet',D,{lamp:14}),
    R('cells','Cell block',2.7,z0,hw,-2.2,'sealed',G,{lamp:9})];
  const go=[['D',0,z1,1.8],['d',-5.5,6,1],['a',5.5,7.4,1.4],['d',0,-.5,1],['d',-11,-.5,.95],['d',-7.3,-.5,.95],['w',-9.2,1.6,2.2,1,2],['a',7.6,-.5,1.3],['d',8.6,7.4,1],['d',10.8,-.5,1.1],['a',-5.2,-2.2,1.7],['d',4,-2.2,1.05]];
  const win=(L,W)=>{for(const [x,w,s,h] of W.s)L.push(['w',x,z1,w,s,h]);for(const [x,w,s,h] of W.n)L.push(['w',x,z0,w,s,h]);for(const [z,w,s,h] of W.w)L.push(['w',-hw,z,w,s,h]);for(const [z,w,s,h] of W.e)L.push(['w',hw,z,w,s,h]);};
  win(go,WIN[0]);
  const put=(F,k,x,z,y=0,h=0)=>F.put(k,x,z,y,h),blk=(F,x,z,w,d)=>F.block(x-w/2,z-d/2,x+w/2,z+d/2);
  const use=(F,u,label,x,z,gx,gz,w,d,h,y0=0)=>F.uses.push({use:u,label,x,z,go:[gx,gz],box:[x-w/2,y0,z-d/2,x+w/2,h,z+d/2]});
  // the lobby: the long desk across it with a gate at its end, the city seal behind, flags, a bench each side, notices
  put(G0,'pdCounter',-.55,2.2);blk(G0,-.55,2.2,9.9,.95);put(G0,'pdSeal',-2.7,-.42,0,1.7);put(G0,'pdFlags',2.6,.05);blk(G0,2.6,.05,1.3,.5);
  put(G0,'xOChair',-2.6,1.05,0);put(G0,'xOChair',1.0,1.05,0);put(G0,'pdFiles',-4.9,.2,E);blk(G0,-4.95,.2,.75,1);
  use(G0,'pdesk','Front desk',-.55,2.3,-.55,3.35,9.6,.9,1.3);
  put(G0,'pdBench',4.95,5.3,-E);blk(G0,4.95,5.3,.75,2);put(G0,'pdBench',-4.95,3.9,E);blk(G0,-4.95,3.95,.75,1.9);put(G0,'pdNotice',5.42,4.0,-E,1.15);put(G0,'pdNotice',-5.42,7.5,E,1.15);
  put(G0,'fern',-4.7,7.75);blk(G0,-4.9,7.9,.6,.6);put(G0,'fern',2.9,7.75);blk(G0,2.9,7.9,.6,.6);
  use(G0,'pwanted','Wanted board',5.42,4.0,4.4,3.6,.2,1.3,2.2,1);
  // the report room: two statement desks with a visitor's chair, files
  for(const z of [5.0,7.2]){put(G0,'pdDesk',-9.6,z,0);put(G0,'xOChair',-9.6,z-.78,0);put(G0,'pdChair',-9.6,z+.8,PI);blk(G0,-9.6,z,1.7,.85);}
  put(G0,'pdFiles',-12.5,4.4,E);blk(G0,-12.6,4.4,.7,1);put(G0,'pdCooler',-6.0,4.1,PI);blk(G0,-6,4.1,.5,.5);put(G0,'pdBoard',-9.4,3.72,0,.95);
  use(G0,'preport','Give a statement',-9.6,7.2,-8.2,7.9,1.7,.9,1.2);
  // the interview room: a steel table bolted down, two chairs, the mirror; behind the glass, a desk with the recorder
  put(G0,'pdITable',-11.1,1.5,E);blk(G0,-11.1,1.5,.85,1.35);put(G0,'pdChair',-12.0,1.5,E);put(G0,'pdChair',-10.2,1.5,-E);
  put(G0,'pdConsole',-8.75,1.6,E);blk(G0,-8.8,1.6,.75,1.9);put(G0,'xOChair',-7.9,1.6,-E);put(G0,'pdFiles',-5.95,2.9,-E);blk(G0,-5.9,2.9,.75,1);
  // booking: the height wall, the camera, live-scan prints, the property counter, the cuff bench, the door in from the sally port
  put(G0,'pdHeight',12.84,2.2,-E);put(G0,'pdCamera',10.3,2.2,E);blk(G0,10.3,2.2,.5,.5);put(G0,'pdScan',9.05,.9,E);blk(G0,9.05,.9,.75,.8);
  put(G0,'pdProperty',10.8,4.6,0);blk(G0,10.8,4.6,2.1,.75);put(G0,'pdBench',9.05,5.0,E);blk(G0,9.05,5.0,.75,1.7);put(G0,'pdSally',12.77,6.7,-E);
  use(G0,'pmug','Height wall',12.8,2.2,12.2,2.2,.3,1.8,2.3);use(G0,'psally','Sally port',12.86,6.7,12.1,6.7,.3,1.3,2.3);
  // the squad room: three pairs of desks face to face, the case board, files, the printer
  for(const x of [-10.4,-6.2,-2.0]){for(const s of [-1,1]){put(G0,'pdDesk',x,-6.05+s*.4,s>0?0:PI);put(G0,'xOChair',x,-6.05+s*1.25,s>0?PI:0);}blk(G0,x,-6.05,1.7,1.65);}
  put(G0,'pdCase',-12.86,-3.6,E,.75);use(G0,'pcase','Case board',-12.86,-3.6,-11.9,-3.5,.2,2,2.1,.75);
  put(G0,'pdFiles',2.2,-7.6,-E);put(G0,'pdFiles',2.2,-6.55,-E);blk(G0,2.25,-7.1,.75,2.1);put(G0,'pdPrinter',2.2,-3.2,-E);blk(G0,2.25,-3.2,.75,.8);put(G0,'calathea',-12.3,-7.8,0);blk(G0,-12.4,-8,.5,.5);put(G0,'pdFlags',1.2,-8.1);blk(G0,1.2,-8.1,1.2,.5);
  // three cells: bars across the front with a sliding door, a wall between each, a steel bunk and the steel toilet-basin in every one
  const cw=(hw-2.7)/3,zb=-4.4,cells=[];for(let i=0;i<3;i++){const a=2.7+i*cw,m=a+cw/2;G0.put('pdBars',m,zb,0,0,{w:3.22});G0.block(a,zb-.12,m-.02,zb+.12);G0.block(m+.98,zb-.12,a+cw,zb+.12);
    put(G0,'pdBunk',a+.62,-6.9,E);blk(G0,a+.6,-6.9,1,2.1);put(G0,'pdCombi',a+cw-.52,-7.9,-E);blk(G0,a+cw-.4,-7.95,.8,.7);cells.push({x:m+.4,z:-6.2,door:[m+.5,zb]});
    use(G0,'pcell','Cell '+(i+1),m+.48,zb,m+.48,i===1?-3.3:-3.3,1,.3,2.4);use(G0,'nap','Bunk',a+.6,-6.9,a+1.55,-6.7,1,2,.9);use(G0,'toilet','Toilet',a+cw-.42,-7.9,a+cw-1.25,-7.55,.7,.6,1.3);}
  // ---- upstairs
  const u=[R('captain',"Captain's office",-hw,-.5,-5.7,z1,'walnut','#d9d2c2',{lamp:12}),R('brief','Briefing room',-5.7,-.5,1.9,z1,'navycarpet',D,{lamp:14}),R('break','Break room',1.9,-.5,5.6,z1,'publicporcelain',C),
    R('la','Landing',7.1,-.5,8.6,z1,'station',C,{g:'up',lamp:7}),R('lb','Landing',5.6,-.5,7.1,v0,'station',C,{g:'up',lamp:false}),R('lc','Landing',5.6,v1,7.1,z1,'station',C,{g:'up',lamp:false}),R('void','Stair',5.6,v0,7.1,v1,'station',C,{void:'up'}),
    R('evid','Evidence room',8.6,-.5,hw,z1,'sealed',G),R('uhall','Corridor',-hw,-2.2,hw,-.5,'station',B,{lamp:8}),
    R('lock','Locker room',-hw,z0,-4.2,-2.2,'publicporcelain',B),R('wc','Restroom',-4.2,z0,-.4,-2.2,'publictile','#cfd9dc',{lamp:6}),R('arms','Armoury',-.4,z0,4.2,-2.2,'sealed',G),R('labr','Crime lab',4.2,z0,hw,-2.2,'publicporcelain','#c9d3d6',{lamp:9})];
  const uo=[['d',-8.6,-.5,1],['d',-3.2,-.5,1],['d',3.7,-.5,1],['a',7.85,-.5,1.2],['d',10.8,-.5,1.05],['d',-6,-2.2,1],['d',-2.6,-2.2,.95],['d',1.9,-2.2,1.05],['d',8.6,-2.2,1]];win(uo,WIN[1]);
  // the captain: the big desk under the flags, books, a sofa for bad news, medals on the wall
  put(U,'xDesk',-9.3,2.6,0);put(U,'xOChair',-9.3,1.6,0);blk(U,-9.3,2.3,1.95,1.8);put(U,'laptop',-9.3,2.55,PI,.76);put(U,'alamp',-10.0,2.6,0,.76);put(U,'pdChair',-9.9,3.9,PI);put(U,'pdChair',-8.7,3.9,PI);put(U,'pdFlags',-11.6,.1);blk(U,-11.6,.1,1.3,.5);
  U.books(-5.7,1.6,'w',2);put(U,'sofa3',-9.2,7.0,PI);blk(U,-9.2,7,2.6,1);put(U,'pdSeal',-9.35,-.42,0,1.6);U.art(-5.7,5.2,'w','hframe2');put(U,'calathea',-12.3,7.8);blk(U,-12.45,7.9,.5,.5);use(U,'nap','Sofa',-9.2,7,-9.2,6,2.4,1,1);
  // the briefing room: rows of chairs, the lectern, the board
  for(const z of [3.6,4.8,6.0,7.2])for(const x of [-4.6,-3.9,-3.2,-.8,-.1,.6])put(U,'pdChair',x,z,PI);for(const z of [3.6,4.8,6.0,7.2])for(const x of [-3.9,-.1])blk(U,x,z,2,.5);
  put(U,'pdLectern',-1.0,1.7,0);blk(U,-1,1.7,.65,.55);put(U,'pdBoard',-.4,-.4,0,.95);put(U,'pdMap',-5.6,2,E,.9);
  // the break room
  U.kitchen(5.6,2.6,'w','bsb');put(U,'pdVend',2.46,1.0,E);blk(U,2.35,1,.9,1.05);put(U,'pdCooler',2.2,2.1,E);blk(U,2.2,2.1,.5,.5);U.nook(3.4,6.2,{t:'rtable2'});use(U,'pvend','Vending machine',2.35,1,3.3,1,.9,1,1.9);
  // evidence: caged steel shelving full of boxes, a sorting table
  for(const z of [1.6,3.8,6.0])put(U,'pdShelf',12.65,z,-E);blk(U,12.65,3.8,.65,6.4);for(const z of [2.4,4.6,6.8])put(U,'pdShelf',8.98,z,E);blk(U,9,4.6,.65,6.4);put(U,'pdProperty',10.8,7.6,PI);blk(U,10.8,7.6,2.1,.75);
  // lockers down both walls and a bench between; the restroom; the armoury's locked racks; the lab's benches
  for(let x=-12.4;x<-8.0;x+=.93)put(U,'pdLock',x,-2.55,PI);U.block(-12.9,-2.85,-7.9,-2.2);for(let x=-12.4;x<-4.6;x+=.93)put(U,'pdLock',x,-8.07,0);U.block(-12.9,z0,-4.4,-7.85);put(U,'pdLBench',-10.4,-5.4);put(U,'pdLBench',-7.2,-5.4);blk(U,-8.8,-5.4,5.2,.5);
  U.toilet(-4.2,-7.6,'e');U.toilet(-4.2,-6.3,'e');U.sink(-.4,-6.8,'w',true);U.towel(-.4,-4.9,'w');
  put(U,'pdGuns',1.0,-8.1,0);put(U,'pdGuns',2.7,-8.1,0);blk(U,1.85,-8.2,3.3,.7);put(U,'pdProperty',1.9,-5.2,0);blk(U,1.9,-5.2,2.1,.75);put(U,'pdLock',3.88,-4.2,-E);put(U,'pdLock',3.88,-3.27,-E);blk(U,3.9,-3.75,.65,1.95);
  put(U,'pdLab',6.7,-5.2,0);put(U,'pdLab',10.2,-5.2,0);blk(U,6.7,-5.2,2.5,.95);blk(U,10.2,-5.2,2.5,.95);put(U,'scope',6.2,-5.2,0,.92);put(U,'laptop',10.6,-5.2,PI,.92);put(U,'pdFiles',12.5,-7.4,-E);put(U,'pdFiles',12.5,-6.4,-E);blk(U,12.6,-6.9,.7,2);use(U,'plab','Lab bench',6.7,-5.2,6.7,-4.2,2.4,.9,1.5);
  const lost=[],floors=[[G0,0,g,go,[st]],[U,Y2,u,uo,[]]].map(([F,y,rooms,op,stairs])=>{const o=walls(rooms,op);lost.push(...o.lost);if(!y)for(let i=1;i<3;i++)o.walls.push({a:[2.7+i*cw,z0],b:[2.7+i*cw,zb],t:.13,open:[],l:G,r:G});
    return {y,h:H,rooms,walls:o.walls,stairs,items:F.items,blocks:F.blocks,uses:F.uses};});
  return {name:'precinct',title:'Empire City Police, 1st Precinct',cell:.25,floors,lost,cells,spawn:[0,z1-.9,0],door:[0,z1-.1,0,0,-.9]};}
