// The insides of Empire University (REQUESTS section 16; owner, 2026-12-22: "keep going on the campus insides"), plans as data like
// schools.js, so test-venues.mjs proves every room can be walked to. Metres; the origin is the building's middle, its front is +z. The
// windows are the ones the models outside have (tools/city/university.py). Furniture: tools/interiors/university.py (un…).
import {walls,Floor} from './neighborPlans.js';
const PI=Math.PI,E=PI/2;
export const UNI={library:{hw:20,z0:-11,z1:11,H:4.05,Y2:4.35},science:{hw:22,z0:-9,z1:9,H:4.05,Y2:4.35,Y3:8.7},founders:{hw:26,z0:-10,z1:10,H:4.05,Y2:4.35},hall:{hw:20,z0:-7,z1:7,H:3.05,Y2:3.35,Y3:6.7}};
const fr=(fill,rail,e={})=>({style:'frames',fill,rail,...e});
// what every plan writes with: put a piece, block floor, a thing to use, a piece with its back to a wall, one hung high on a wall
const kit=F=>{const put=(k,x,z,y=0,h=0,fit)=>F.put(k,x,z,y,h,fit),blk=(x,z,w,d)=>F.block(x-w/2,z-d/2,x+w/2,z+d/2),
  use=(u,label,x,z,gx,gz,w,d,h,y0=0)=>F.uses.push({use:u,label,x,z,go:[gx,gz],box:[x-w/2,y0,z-d/2,x+w/2,h,z+d/2]}),
  wall=(k,x,z,f,w,dp,h=0,floor=!h)=>{const s=F.set(x,z,f);s.p(k,0,dp/2+.01,0,h);if(floor)s.b(-w/2,0,w/2,dp);return s;};
  const klass=(x0,z0,x1,z1,{board='scWhite',rows=3,cols=4,label='Lesson',key='unlect',step=1.38}={})=>{const zc=(z0+z1)/2;wall(board,x0,zc,'e',3.65,.13,.85).use(key,label,0,.1,0,1.1,[-1.8,0,1.8,.3],.8,2.1);
    put('scTdesk',x0+1.75,z0+1.6,E);blk(x0+1.75,z0+1.6,.8,1.65);put('xOChair',x0+.95,z0+1.6,E);const xs=x0+3.75,zs=zc-(cols-1)*step/2;for(let i=0;i<rows;i++)for(let j=0;j<cols;j++){const x=xs+i*1.6,z=zs+j*step;put('scDesk',x,z,-E);blk(x,z,1.04,.68);}
    use('scseat','A desk',xs+(rows-1)*1.6,zs,xs+(rows-1)*1.6,zs+step/2,1.04,.7,.85);};
  return {put,blk,use,wall,klass};};
// a chandelier in a double-height hall: on a long brass rod from the ceiling, over the tables rather than up among the beams
const lamp=(F,x,z,y=5.6,top=8.4)=>{F.put('mlPend2',x,z,0,y);(F.rods||(F.rods=[])).push({x,z,y0:y+1.4,y1:top});};
const done=(id,title,p,F,spawn,zd=p.z1)=>{const lost=[],floors=F.map(([f,y,rooms,op,stairs=[]])=>{const o=walls(rooms,op);lost.push(...o.lost);return {y,h:p.H,rooms,walls:o.walls,stairs,items:f.items,blocks:f.blocks,uses:f.uses,rods:f.rods};});
  return {name:id,title,cell:.25,floors,lost,spawn,door:[0,zd-.1,0,0,-.9],rail:'#4a2f1e'};};

// ---------------------------------------------------------------- the library: a reading hall two storeys high, the stacks behind it
export function libraryPlan(){const p=UNI.library,{hw,z0,z1,H,Y2}=p,G=new Floor(0,[hw,z0,z1]),U=new Floor(1,[hw,z0,z1]);
  const c=-1,g1=-4.3,s0=-6.6,s1=-2,sv=-4.95,st={x:-5.76,z:-3.3,dir:'n',w:1.4,to:1,steps:20,run:.27,rail:'r',tread:'floor:oak'},v0=st.z-20*.27-.05,v1=st.z+.1;
  const W='#d8cbb0',D='#5d4028',o={trim:'#5a3d26',dado:D,rail:'#4a3120',door:'#5a3a25'},r=(id,name,x0,a,x1,b,floor,wall,e={})=>({id,name,x0,z0:a,x1,z1:b,floor,wall,...o,...e});
  const oak=fr('#d8cbb0','#6a4a2f',{pilasters:true,step:1.6});
  const g=[r('hall','The reading hall',-hw,c,hw,z1,'herring',W,{lamp:30,ceil:false,well:true,crown:false,band:{floor:'walnut',w:.4,in:.5},finish:oak}),
    r('stack','The stacks',-hw,z0,s0,c,'oak',W,{lamp:18,finish:oak}),r('stairs','Stair hall',s0,z0,s1,c,'herring',W,{lamp:10,finish:oak}),
    r('wc','Restroom',s1,z0,2.6,c,'publictile','#cfd8d6',{lamp:9,trim:'#eef0ec',dado:'#7d9490',rail:'#eef0ec'}),
    r('work',"Librarian's office",2.6,z0,8,c,'navycarpet','#cfc6b2',{lamp:12}),r('rare','Special collections',8,z0,hw,c,'carpet','#6e2f2c',{lamp:20,trim:'#4b3120',dado:'#3f2617',band:{floor:'walnut',w:.35},finish:fr('#7a3631','#4b3120',{step:1.5})})];
  const go=[['D',0,z1,2.2],['a',-13.3,c,2.6],['a',-4.3,c,2.2],['d',.3,c,1.05],['d',5.4,c,1.05],['a',14,c,2],['w',-hw,5.4,4.6,1.5,H-.02],['w',hw,5.4,4.6,1.5,H-.02]],uo=[['w',-hw,5.4,4.6,.04,3.75],['w',hw,5.4,4.6,.04,3.75],['w',0,z1,2.6,.5,3.2]];
  for(const x of [-16.4,-11.2,-6,6,11.2,16.4]){go.push(['w',x,z1,3,1.5,H-.02]);uo.push(['w',x,z1,3,.04,3.75]);}
  for(const x of [-17.5,-13.3,-9.1,4.9,9.1,13.3,17.5]){go.push(['w',x,z0,1.8,.9,3]);uo.push(['w',x,z0,1.8,.85,3.05]);}go.push(['w',-4.9,z0,1.8,.9,3]);uo.push(['w',-4,z0,1.7,.85,3.05]);
  for(const s of [-1,1]){go.push(['w',s*hw,-8.2,1.8,.9,3]);uo.push(['w',s*hw,-8.2,1.8,.85,3.05]);}
  {const {put,blk,use,wall}=kit(G);
    // ---- the reading hall: the desk facing the doors, two rows of long tables either side of it, a wall of books at each end
    put('unCirc',0,4.3);blk(0,4.3,4.1,2.1);use('unlibdesk','Library desk',0,4.6,0,6.4,3.8,1.6,1.5);put('xOChair',-.6,2.75,0);put('xOChair',.7,2.7,.2);blk(.05,2.75,2,.7);
    for(const s of [-1,1])for(const x of [6.3,11.1])for(const z of [3.1,7.1]){put('unRtable',s*x,z);blk(s*x,z,3.3,2.35);use('unread','Reading table',s*x,z,s*x,z+(z>5?-1.95:1.95),3.2,2.1,1.2);}
    for(const s of [-1,1]){const f=s<0?'e':'w';wall('unBookwall',s*hw,1.45,f,3.05,1.12).use('scbook','The wall of books',0,.4,0,1.6,[-1.5,0,1.5,.5],0,3.3);
      for(const z of [4.3,6.5]){put('unWing',s*18.4,z,s<0?E:-E);blk(s*18.4,z,.85,.95);}use('mlread','Wing chair',s*18.4,6.5,s*17.3,6.5,.8,.9,1.1);put('stable',s*18.6,5.4);put('alamp',s*18.6,5.4,0,.7);blk(s*18.6,5.4,.5,.5);put('xRug',s*17.6,5.4,E);put('calathea',s*19.1,10.1);blk(s*19.2,10.2,.8,.8);}
    wall('unBookwall',-9.3,c,'s',3.05,1.12).use('scbook','The wall of books',0,.4,0,1.6,[-1.5,0,1.5,.5],0,3.3);wall('unBookwall',-17.1,c,'s',3.05,1.12);wall('unBookwall',9.6,c,'s',3.05,1.12).use('scbook','The wall of books',0,.4,0,1.6,[-1.5,0,1.5,.5],0,3.3);wall('unBookwall',17.4,c,'s',3.05,1.12);
    wall('unCard',2.75,c,'s',1.6,.7).use('uncard','Card catalogue',0,.3,0,1.35,[-.75,0,.75,.6],.5,1.5);
    put('unGlobe',-3.1,8.4);blk(-3.1,8.4,1.1,1.1);use('unglobe','The globe',-3.1,8.4,-1.9,8.4,1.1,1.1,1.4);put('unCase',3.3,8.4,E);blk(3.3,8.4,.85,1.55);use('uncase','The Burrus Bible',3.3,8.4,2.2,8.4,.9,1.6,1.3);
    for(const x of [-8.7,-3.4,3.4,8.7])lamp(G,x,5);for(const x of [-14,14])lamp(G,x,5);
    // ---- the stacks: five double ranges end to end, carrels under the windows
    for(const x of [-18.5,-16.2,-13.3+2.7,-8.3]){put('unStack',x,-4.5,E);blk(x,-4.5,.75,2.55);put('unStack',x,-7.05,E);blk(x,-7.05,.75,2.55);}
    use('scbook','Library stacks',-10.6,-4.5,-11.8,-4.5,.7,2.4,2.4);use('scbook','Library stacks',-16.2,-4.5,-15,-4.5,.7,2.4,2.4);
    for(const x of [-15.4,-13.3,-11.2]){put('unCarrel',x,z0+.93,PI);blk(x,z0+.95,1.1,1.7);}use('unread','Study carrel',-13.3,z0+.6,-13.3,z0+2.35,1.05,1.2,1.4);wall('scBulletin',s0,-9.6,'w',2.0,.04,1.05,false);
    S(G,'unPaint4',s1,-5.2,'w',1.35);put('unWing',s1-.6,-8.8,-E);blk(s1-.6,-8.8,.95,.85);put('calathea',s1-.6,-10.35);blk(s1-.6,-10.35,.7,.7);   // the stair hall
    // ---- the restroom, the librarian's office
    for(const z of [-10,-8.5,-7])G.toilet(s1,z,'e');G.sink(2.6,-8.8,'w',true);G.sink(2.6,-6.4,'w',true);G.towel(2.6,-4,'w');put('fern',-1.25,-1.75);blk(-1.35,-1.7,.7,.7);
    put('scTdesk',5.4,-7.2);blk(5.4,-7.2,1.65,.8);put('xOChair',5.4,-8.1);put('xDChair',4.9,-6,PI);put('xDChair',5.9,-6,PI);blk(5.4,-6,1.6,.55);use('hwait','A chair',4.9,-6,4.9,-5.1,.6,.6,1);G.books(2.6,-7.5,'e',2);wall('pdFiles',8,-9.6,'w',1,.65);wall('hsSeats2',8,-4.2,'w',1.35,.68);S(G,'mlArt4',2.6,-3.8,'e',1.7);
    // ---- special collections: the cases down the middle, books to the ceiling, a table to read at, the presidents on the wall
    for(const x of [11.2,16.6]){put('unCase',x,-4.2);blk(x,-4.2,1.55,.85);}use('uncase','Rare books',11.2,-4.2,11.2,-3.1,1.5,.8,1.3);use('uncase','Maps and seals',16.6,-4.2,16.6,-3.1,1.5,.8,1.3);
    put('unRtable',13.9,-7.6);blk(13.9,-7.6,3.3,2.35);use('unread','Reading table',13.9,-7.6,13.9,-5.8,3.2,2.1,1.2);wall('unBookwall',8,-7.3,'e',3.05,1.12);wall('unBookwall',hw,-5.2,'w',3.05,1.12);use('scbook','Rare books',8.4,-7.3,9.8,-7.3,.5,3,3.3);
    S(G,'unPaint1',10.6,c,'n',1.35);S(G,'unPaint2',17.4,c,'n',1.35);put('unGlobe',18.4,-9.4);blk(18.4,-9.4,1.1,1.1);}
  // ---- upstairs: the gallery looks down over the hall
  const u=[r('gal','The gallery',-hw,g1,hw,c,'oak',W,{g:'up',lamp:16,finish:oak,crown:false}),r('ust','The upper stacks',-hw,z0,s0,g1,'oak',W,{lamp:17,finish:oak}),
    r('la','Landing',sv,z0,s1,g1,'oak',W,{g:'up',lamp:8}),r('lb','Landing',s0,z0,sv,v0,'oak',W,{g:'up',lamp:false}),r('void2','Stair',s0,v0,sv,g1,'oak',W,{void:'up',top:true,crown:false,finish:oak}),
    r('sem','Study room',s1,z0,2.6,g1,'navycarpet','#cfc6b2',{lamp:11}),r('maps','The map room',2.6,z0,11.2,g1,'herring',W,{lamp:15,finish:oak}),r('quiet','Quiet study',11.2,z0,hw,g1,'schoolgreen','#c9c3ab',{lamp:15}),
    r('void','Over the reading hall',-hw,c,hw,z1,'oak',W,{void:'up',top:'#4a3120',crown:false,dado:undefined,finish:oak})];
  uo.push(['a',-13.3,g1,2.4],['d',.3,g1,1.05],['a',6.9,g1,2],['d',14.6,g1,1.1]);
  {const {put,blk,use,wall}=kit(U);
    for(const [i,x] of [[3,-9.2],[4,9.6]])S(U,'unPaint'+i,x,g1,'s',1.3);
    for(const x of [-18.6,-16.6]){put('unCarrel',x,g1+.95);blk(x,g1+.95,1.1,1.75);}for(const x of [17,19]){put('unCarrel',x,g1+.95);blk(x,g1+.95,1.1,1.75);}use('unread','Study carrel',17,g1+.7,15.7,g1+1.6,1.05,1.2,1.4);
    wall('unCard',-1.6,g1,'s',1.6,.7);put('unWing',3,g1+.75);blk(3,g1+.75,.85,.95);put('unWing',4.6,g1+.75);blk(4.6,g1+.75,.85,.95);use('mlread','Wing chair',3,g1+.75,3,g1+1.9,.8,.9,1.1);use('unview','The reading hall, from above',0,c-.1,0,c-.95,5,.3,1.2);
    for(const x of [-18.5,-16.2,-10.6,-8.3]){put('unStack',x,-7.3,E);blk(x,-7.3,.75,2.55);}use('scbook','The upper stacks',-10.6,-7.3,-11.8,-7.3,.7,2.4,2.4);put('unRtable',-13.4,-8.9);blk(-13.4,-8.9,3.3,2.35);use('unread','Reading table',-13.4,-8.9,-13.4,-7.0,3.2,2.1,1.2);
    wall('scWhite',s1,-7.6,'e',3.65,.13,.85);put('scLtable',.9,-7.6);blk(.9,-7.6,1.85,2);use('unread','Study table',.9,-7.6,.9,-6,1.8,1.9,1.1);
    put('unGlobe',9.9,-9.7);blk(9.9,-9.7,1.1,1.1);use('unglobe','The globe',9.9,-9.7,8.7,-9.1,1.1,1.1,1.4);put('xRug',6.6,-7.2);put('unRtable',6.6,-7.2);blk(6.6,-7.2,3.3,2.35);use('unread','The map table',6.6,-7.2,6.6,-5.5,3.2,2.1,1.2);wall('unCase',9.4,-4.3,'n',1.5,.8).use('uncase','Old maps',0,.4,0,1.35,[-.75,0,.75,.8],0,1.3);for(const x of [3.9,9]){put('unWing',x,-9.9,x<5?.5:-.4);blk(x,-9.9,.95,.95);}use('mlread','Wing chair',3.9,-9.9,4.7,-9,.9,.9,1.1);wall('unBookwall',2.6,-7.6,'e',3.05,1.12);S(U,'pdMap',11.2,-6.6,'w',1.1);
    for(const x of [12.4,14.3,16.2,18.1]){put('unCarrel',x,z0+.95,PI);blk(x,z0+.95,1.1,1.75);}use('unread','Study carrel',14.3,z0+.6,14.3,z0+2.35,1.05,1.2,1.4);put('unWing',19,-5.4,-E);blk(19,-5.4,.95,.85);U.books(11.2,-6.4,'e',2);}
  return done('library','Empire University Library',p,[[G,0,g,go,[st]],[U,Y2,u,uo]],[0,z1-1,0]);}
// ---------------------------------------------------------------- the science hall: a dinosaur in a lobby two storeys high, a lecture
// theatre, laboratories on two floors, and up on the roof the glasshouse and the observatory under its dome
export function sciencePlan(){const p=UNI.science,{hw,z0,z1,H,Y2,Y3}=p,G=new Floor(0,[hw,z0,z1]),U=new Floor(1,[hw,z0,z1]),T=new Floor(2,[hw,z0,z1]);
  const c0=-1.2,c1=1,sx=[7,8.65,10.35,12],sz=-2.2,v0=sz-20*.27-.05,v1=-3.2,gz=3.4,B=[-22,-11.7,-6.9,2.3,7,12,22];
  const st=x=>({x,z:sz,dir:'n',w:1.4,to:1,steps:20,run:.27,rail:'r',tread:'floor:oak'}),st1=st(7.85),st2={...st(9.5),to:2};
  const W='#d9d2c0',o={trim:'#5a3d26',dado:'#5d4028',rail:'#4a3120',door:'#5a3a25'},r=(id,name,x0,a,x1,b,floor,wall,e={})=>({id,name,x0,z0:a,x1,z1:b,floor,wall,...o,...e});
  const oak=fr('#d9d2c0','#6a4a2f',{step:1.6}),wc={lamp:9,trim:'#eef0ec',dado:'#7d9490',rail:'#eef0ec'},lab={trim:'#e9ebe6',dado:'#6f8a86',rail:'#e9ebe6'};
  const wins=(L,up)=>{for(const x of [-10.2,-14.6,-19,10.2,14.6,18.6].concat(up?[0,-5.8,5.8]:[-5.8,5.8]))L.push(['w',x,z1,2.9,.9,3.3]);for(const x of [4.6,9.4,14.2,19])for(const q of [-1,1])L.push(['w',q*x,z0,2.9,.9,3.3]);return L;};
  // ---- the ground floor
  const g=[r('lobby','The lobby',-8,c1,8,z1,'terrazzo',W,{lamp:24,ceil:false,well:true,crown:false,band:{floor:'blackmarble',w:.35,in:.45},finish:oak}),
    r('lec','The lecture theatre',-hw,c1,-8,z1,'carpet','#c9b79b',{lamp:20,finish:fr('#c9b79b','#5a3d26',{step:1.5})}),r('bio','Biology laboratory',8,c1,hw,z1,'clinic','#d3dfd4',{lamp:19,...lab}),
    r('corr','The corridor',-hw,c0,hw,c1,'terrazzo',W,{lamp:18}),r('chem','Chemistry laboratory',B[0],z0,B[1],c0,'clinic','#d5dfe2',{lamp:18,...lab}),r('wc','Restroom',B[1],z0,B[2],c0,'publictile','#cfd8d6',wc),
    r('comm','The commons',B[2],z0,B[3],c0,'herring',W,{lamp:15}),r('off',"The dean's office",B[3],z0,B[4],c0,'navycarpet','#cfc6b2',{lamp:11}),r('stairs','Stair hall',B[4],z0,B[5],c0,'terrazzo',W,{lamp:11}),
    r('coll','The collections',B[5],z0,hw,c0,'herring','#3f5a52',{lamp:17,finish:fr('#486459','#4b3120',{step:1.5})})];
  const go=wins([['D',0,z1,2.2],['a',-5,c1,2.2],['a',0,c1,2.8],['a',5,c1,2.2],['d',-20.7,c1,1.2],['d',-9.4,c1,1.2],['d',9.4,c1,1.1],['d',-13,c0,1.1],['d',-9.3,c0,1],['a',-2.3,c0,2.4],['d',4.6,c0,1.05],['a',9.5,c0,3.4],['a',14.6,c0,2]],0);
  for(const q of [-1,1])go.push(['w',q*hw,-4.6,2.6,.9,3.3]);
  {const {put,blk,use,wall}=kit(G);
    // the lobby: the dinosaur, the ammonite, the planets turning overhead
    put('unDino',-3.6,5.2,.12);blk(-3.6,5.2,4.6,1.9);use('undino','The dinosaur',-3.6,5.2,-3.6,7.1,4.6,1.7,2.3);put('unAmmonite',4.6,5.4,-.4);blk(4.6,5.4,1.2,1);use('unammo','The ammonite',4.6,5.4,3.2,5.4,1,.8,1.95);
    put('unPlanets',1.2,6.3,0,Y2+H-1.46);for(const q of [-1,1]){put('calathea',q*7.4,8.4);blk(q*7.4,8.4,.8,.8);}wall('hsSeats2',8,4,'w',1.35,.68).use('hwait','A seat',0,.3,0,1.2,[-.65,0,.65,.65],0,1);wall('scTrophy',-8,3.6,'e',2.5,.55).use('sctrophy','Prizes and medals',0,.3,0,1.2,[-1.25,0,1.25,.55],0,2.1);S(G,'unCrest',2.5,c1,'s',2.45,.09);
    for(const x of [-13.9,16.5])wall('scBulletin',x,c1,'n',2.46,.04,1.05);wall('scFountain',-6.2,c0,'s',1,.42).use('scdrink','Drinking fountain',0,.2,0,.95,[-.5,0,.5,.45],0,1.5);wall('hsSeats',18.9,c0,'s',2.45,.68);S(G,'unPoster3',1.2,c0,'s',1.2,.02);S(G,'unPaint3',-17.4,c0,'s',1.35);
    // the lecture theatre: two banks of stepped seats, the bench and the sliding boards
    wall('unBoards',-15,c1,'s',4.62,.26,0,false).use('unboard','Lecture on the boards',0,.1,0,.85,[-2.3,0,2.3,.3],.8,3.3);put('unDemo',-15,3,0);blk(-15,3,3.5,.95);use('undemo','The demonstration bench',-15,3,-12.6,3,3.4,.9,1.5);
    for(const q of [-1,1]){put('unTheatre',-15+q*2.12,6.95,PI);blk(-15+q*2.12,6.95,4.15,3.8);}use('unhallc','A seat in the front row',-15,5.4,-15,4.6,8,.8,1.2);
    // biology
    for(const x of [12,15.6])for(const z of [3.4,6.6]){put('scLab',x,z);blk(x,z,2.45,1.95);}use('sclab','Biology bench',12,6.6,13.8,6.6,2.4,1.9,1.3);use('sclab','Biology bench',15.6,3.4,13.8,3.4,2.4,1.9,1.3);
    wall('scWsci',hw,4.9,'w',3.65,.13,.85).use('unlect','Biology lecture',0,.1,0,1.0,[-1.8,0,1.8,.3],.8,2.1);put('scTdesk',19.4,4.9,-E);blk(19.4,4.9,.8,1.65);wall('unSpecimens',8,4.2,'e',1.86,.5).use('unspec','Specimen cabinet',0,.25,0,1.3,[-.9,0,.9,.5],0,2.1);S(G,'unPoster2',8,6.6,'e',1.2,.02);put('calathea',21.3,8.3);blk(21.3,8.3,.7,.7);
    // chemistry: the fume cupboards down the inner wall
    for(const x of [-19.6,-16.3])for(const z of [-7.1,-4.1]){put('scLab',x,z);blk(x,z,2.45,1.95);}use('sclab','Chemistry bench',-16.3,-4.1,-14.4,-4.1,2.4,1.9,1.3);use('sclab','Chemistry bench',-19.6,-7.1,-17.95,-7.1,2.4,1.9,1.3);
    for(const z of [-7.6,-5.3])wall('unFume',B[1],z,'w',1.85,.86).use('unfume','Fume cupboard',0,.4,0,1.45,[-.9,0,.9,.84],0,2.7);wall('scWsci',-18,c0,'n',3.65,.13,.85).use('unlect','Chemistry lecture',0,.1,0,1.0,[-1.8,0,1.8,.3],.8,2.1);wall('scPeriodic',B[1],-3.1,'w',2.03,.03,1.05);
    for(const z of [-7.9,-6.4,-4.9])G.toilet(B[1],z,'e');G.sink(B[2],-6.9,'w',true);G.sink(B[2],-4.6,'w',true);G.towel(B[2],-2.7,'w');
    // the commons, the dean, the collections
    put('unRtable',-4.6,-5.6);blk(-4.6,-5.6,3.3,2.35);put('unRtable',.3,-5.6);blk(.3,-5.6,3.3,2.35);use('unread','Study table',.3,-5.6,.3,-3.7,3.2,2.1,1.2);use('unread','Study table',-4.6,-5.6,-4.6,-3.7,3.2,2.1,1.2);wall('scBulletin',B[3],-5.4,'w',2.46,.04,1.05);G.books(B[2],-2.7,'e',2);wall('hsSeats2',B[3],-2.6,'w',1.35,.68);
    put('scTdesk',4.65,-6.2);blk(4.65,-6.2,1.65,.8);put('xOChair',4.65,-7.1);put('xDChair',4.15,-5,PI);put('xDChair',5.15,-5,PI);blk(4.65,-5,1.6,.55);use('undean','The dean',4.65,-6.2,3.3,-5.4,1.6,.8,1.4);G.books(B[4],-5.4,'w',2);wall('pdFiles',B[3],-7.6,'e',1,.65);S(G,'unPaint2',B[3],-3.4,'e',1.35);
    wall('unSpecimens',12,-6.6,'e',1.86,.5).use('unspec','Crystals and geodes',0,.25,0,1.3,[-.9,0,.9,.5],0,2.1);wall('unSpecimens',12,-4,'e',1.86,.5);wall('unSpecimens',hw,-7.6,'w',1.86,.5);wall('unSpecimens',18.2,c0,'n',1.86,.5).use('unspec','Fossils and eggs',0,.25,0,1.3,[-.9,0,.9,.5],0,2.1);
    put('unCase',16.9,-6);blk(16.9,-6,1.55,.85);use('uncase','Field notebooks',16.9,-6,16.9,-4.9,1.5,.8,1.3);put('unGlobe',20,-4.6);blk(20,-4.6,1.1,1.1);use('unglobe','The globe',20,-4.6,18.8,-4.6,1.1,1.1,1.4);S(G,'unPaint1',12.95,c0,'n',1.35);}
  // ---- upstairs
  const u=[r('gal','The gallery',-8,c1,8,gz,'oak',W,{g:'up',lamp:14,crown:false}),r('void','Over the lobby',-8,gz,8,z1,'oak',W,{void:'up',top:'#4a3120',crown:false,dado:undefined,finish:oak}),r('ucorr','The upper corridor',-hw,c0,hw,c1,'oak',W,{g:'up',lamp:16}),
    r('phys','Physics laboratory',-hw,c1,-8,z1,'clinic','#dcd6c6',{lamp:19,...lab}),r('res','Research laboratory',8,c1,hw,z1,'clinic','#d5dfe2',{lamp:19,...lab}),r('ast','Astronomy',B[0],z0,B[1],c0,'navycarpet','#b9c3d2',{lamp:16}),r('uwc','Restroom',B[1],z0,B[2],c0,'publictile','#cfd8d6',wc),
    r('sem','Seminar room',B[2],z0,B[3],c0,'schoolgreen','#c9c3ab',{lamp:14}),r('prof',"The professor's study",B[3],z0,B[4],c0,'carpet','#7a3b34',{lamp:11}),
    r('la','Landing',sx[1],z0,sx[3],c0,'oak',W,{g:'up',lamp:9}),r('lb','Landing',sx[0],z0,sx[1],v0,'oak',W,{g:'up',lamp:false}),r('sv','Stair',sx[0],v0,sx[1],v1,'oak',W,{void:'up',top:true,crown:false}),r('lc','Landing',sx[0],v1,sx[1],c0,'oak',W,{g:'up',lamp:false}),
    r('map','Earth sciences',B[5],z0,hw,c0,'herring',W,{lamp:16})];
  const uo=wins([['d',-13,c0,1.1],['d',-9.3,c0,1],['d',-2.3,c0,1.1],['d',4.6,c0,1.05],['d',14.6,c0,1.1],['d',-9.4,c1,1.1],['d',9.4,c1,1.1]],1);for(const q of [-1,1])uo.push(['w',q*hw,-4.6,2.6,.9,3.3]);
  {const {put,blk,use,wall}=kit(U);
    use('unview','The lobby, from above',0,gz+.1,0,gz-.75,6,.3,1.2);for(const q of [-1,1]){put('calathea',q*7.4,1.9);blk(q*7.4,1.9,.7,.7);}for(const x of [-15,14.6])wall('scBulletin',x,c1,'n',2.46,.04,1.05);S(U,'unPaint4',1.2,c0,'s',1.35);S(U,'unPoster3',6.3,c0,'s',1.2,.02);wall('hsSeats',-17.4,c0,'s',2.45,.68);wall('scFountain',-6.2,c0,'s',1,.42).use('scdrink','Drinking fountain',0,.2,0,.95,[-.5,0,.5,.45],0,1.5);
    // physics
    wall('unBoards',-hw,5,'e',4.62,.26,0,false).use('unphysc','Physics on the boards',0,.1,0,.9,[-2.3,0,2.3,.3],.8,3.3);put('unDemo',-19.7,5,E);blk(-19.7,5,.95,3.5);use('undemo','The demonstration bench',-19.7,5,-18.6,5,.9,3.4,1.5);for(const x of [-16.4,-12.8])for(const z of [3.4,6.7]){put('scLab',x,z);blk(x,z,2.45,1.95);}use('sclab','Physics bench',-12.8,3.4,-14.6,3.4,2.4,1.9,1.3);wall('pdFiles',-8,3.2,'w',1,.65);U.books(-8,5.8,'w',2);
    // research: cupboards, two benches, the cold end by the windows
    for(const z of [3.2,5.5])wall('unFume',hw,z,'w',1.85,.86).use('unfume','Fume cupboard',0,.4,0,1.45,[-.9,0,.9,.84],0,2.7);for(const x of [12.6,16.8])for(const z of [3.5,6.7]){put('scLab',x,z);blk(x,z,2.45,1.95);}use('sclab','Research bench',12.6,6.7,14.7,6.7,2.4,1.9,1.3);use('sclab','Research bench',16.8,3.5,14.7,3.5,2.4,1.9,1.3);wall('hsSinkcab',8,5.6,'e',1.86,.6);wall('scPeriodic',8,3,'e',2.03,.03,1.05);wall('hsMedshelf',hw,7.8,'w',1.25,.45);
    // astronomy: chairs and a board; the sky on the wall
    wall('unBoards',-17.6,c0,'n',4.62,.26,0,false).use('unboard','Astronomy on the boards',0,.1,0,.9,[-2.3,0,2.3,.3],.8,3.3);for(let i=0;i<4;i++)for(let j=0;j<3;j++){const x=-20.2+i*1.7,z=-4.4-j*1.5;put('scDesk',x,z,0);blk(x,z,.68,1.04);}use('scseat','A desk',-15.1,-4.4,-14.3,-4.4,.7,1.04,.85);put('unPlanets',-17.6,-5.4,0,H-1.46);put('unGlobe',-12.7,-7.9);blk(-12.7,-7.9,1.1,1.1);
    for(const z of [-7.9,-6.4,-4.9])U.toilet(B[1],z,'e');U.sink(B[2],-6.9,'w',true);U.sink(B[2],-4.6,'w',true);U.towel(B[2],-2.7,'w');
    // the seminar room, the professor, earth sciences
    put('unRtable',-2.3,-5.4);blk(-2.3,-5.4,3.3,2.35);use('unread','Seminar table',-2.3,-5.4,-2.3,-3.5,3.2,2.1,1.2);wall('scWhite',B[2],-5.2,'e',3.65,.13,.85).use('unboard','Seminar notes',0,.1,0,1.0,[-1.8,0,1.8,.3],.8,2.1);U.books(B[3],-6.6,'w',2);wall('unCard',B[3],-3.4,'w',1.6,.72).use('uncard','Index cards',0,.3,0,1.35,[-.75,0,.75,.6],.5,1.5);
    put('scTdesk',4.65,-6.4);blk(4.65,-6.4,1.65,.8);put('xOChair',4.65,-7.3);put('unWing',3.1,-3.6,.6);blk(3.1,-3.6,.95,.95);use('mlread','Wing chair',3.1,-3.6,4.3,-3.2,.8,.9,1.1);wall('unBookwall',B[4],-5.2,'w',3.05,1.12).use('scbook','The wall of books',0,.4,0,1.6,[-1.5,0,1.5,.5],0,3.3);S(U,'unPaint1',B[3],-5.9,'e',1.35);
    for(const x of [15,19]){put('scLtable',x,-5);blk(x,-5,1.85,2);}use('unread','Map table',15,-5,13.6,-5,1.8,1.9,1.1);wall('unSpecimens',12,-7,'e',1.86,.5).use('unspec','Rocks and minerals',0,.25,0,1.3,[-.9,0,.9,.5],0,2.1);S(U,'pdMap',18,c0,'n',1.1);wall('unSpecimens',hw,-7.6,'w',1.86,.5);wall('scBulletin',12,-3.6,'e',2.46,.04,1.05);put('unGlobe',21,-2.2);blk(21,-2.2,1.1,1.1);}
  // ---- up on the roof: the landing, the glasshouse one way, the observatory the other
  const ox=15.72,oz=2.2,R=3.6,q0=-3.5,q1=3.5,t=[r('ra','The roof landing',sx[0],c0,sx[3],5.8,'oak',W,{g:'top',lamp:14}),r('rb','Landing',sx[2],z0,sx[3],c0,'oak',W,{g:'top',lamp:7}),r('rc','Landing',sx[0],z0,sx[1],c0,'oak',W,{g:'top',lamp:7}),r('rd','Landing',sx[1],z0,sx[2],v0,'oak',W,{g:'top',lamp:false}),r('sv2','Stair',sx[1],v0,sx[2],v1,'oak',W,{void:'top',top:true,crown:false}),r('re','Landing',sx[1],v1,sx[2],c0,'oak',W,{g:'top',lamp:false}),
    r('glass','The glasshouse',-8,q0,sx[0],q1,'concrete','#eef1ea',{ceil:false,crown:false,lamp:16,trim:'#ffffff',dado:undefined,rail:undefined,door:'#f2f4ee'}),r('obs','The observatory',sx[3],oz-R,sx[3]+2*R+.24,oz+R,'oak','#1b2545',{ceil:false,crown:false,lamp:9,dado:undefined,rail:undefined})];
  const to=[['d',sx[0],0,1.3],['a',sx[3],oz,1.3],['w',9.5,5.8,3,.9,3.3],['w',9.5,z0,2.9,.9,3.3],['w',-8,0,5.6,.55,3.5]];for(const x of [-5.5,-.5,4.5])for(const z of [q0,q1])to.push(['w',x,z,4.4,.55,3.5]);
  {const {put,blk,use,wall}=kit(T);
    for(const x of [-5.5,-.5,4.5])put('unGlassroof',x,0,0,H);
    for(const [x,z,y] of [[-6.1,-2.95,0],[-3.3,-2.95,0],[-.5,-2.95,0],[2.3,-2.95,0],[-6.1,2.95,PI],[-3.3,2.95,PI],[2.3,2.95,PI]]){put('unPotting',x,z,y);blk(x,z,2.45,.85);}use('unpot','Potting bench',-.5,-2.95,-.5,-1.9,2.4,.8,1.5);use('unpot','Seedlings',-3.3,2.95,-3.3,1.9,2.4,.8,1.5);
    for(const [x,z] of [[-7.2,-1.1],[-7.2,1.1],[-1.2,2.8],[.2,2.8],[4.6,-2.8],[5.8,-2.8],[4.6,2.8],[5.8,2.8]]){put('calathea',x,z,x);blk(x,z,.8,.8);}put('unCarrel',-4.9,0,E);blk(-4.9,0,1.3,1.1);use('unread','A desk among the plants',-4.9,0,-3.5,0,1.2,1.05,1.4);
    wall('scBulletin',sx[0],3.6,'e',2.46,.04,1.05);wall('hsSeats2',sx[0],2,'e',1.35,.68);S(T,'unPaint2',sx[3],4.6,'w',1.35);S(T,'unPaint3',sx[3],-.3,'w',1.35);
    put('unDome',ox,oz,-E);put('unScope',ox+.35,oz,E);blk(ox+.35,oz,1.7,1.5);use('unscope','The great telescope',ox+.35,oz,ox-1.35,oz,1.8,1.6,3);
    {const n=8,d=2*R/n;for(let i=0;i<n;i++)for(let j=0;j<n;j++){const x=ox-R+(i+.5)*d,z=oz-R+(j+.5)*d;if(Math.hypot(x-ox,z-oz)>3.25&&!(x<ox&&Math.abs(z-oz)<.9))blk(x,z,d,d);}}   // the drum is round, its room is square
    }
  return done('science','Empire University Science Hall',p,[[G,0,g,go,[st1]],[U,Y2,u,uo,[st2]],[T,Y3,t,to]],[0,z1-1,0]);}
// ---------------------------------------------------------------- Founders Hall: the clock tower's porch, admissions under the arms, the
// Great Hall in the west wing two storeys high, offices and lecture rooms in the east, the trustees and the seminars upstairs
export function foundersPlan(){const p=UNI.founders,{hw,z0,z1,H,Y2}=p,G=new Floor(0,[hw,z0,z1]),U=new Floor(1,[hw,z0,z1]);
  const c0=-1.2,c1=1.2,zt=13.8,zw=12,W='#dccfb4',o={trim:'#523522',dado:'#4b2f1e',rail:'#44291a',door:'#4b2f1e'},r=(id,name,x0,a,x1,b,floor,wall,e={})=>({id,name,x0,z0:a,x1,z1:b,floor,wall,...o,...e});
  const oak=fr('#dccfb4','#5d3d27',{step:1.6}),wc={lamp:9,trim:'#eef0ec',dado:'#7d9490',rail:'#eef0ec'},sz=-2.4,v0=sz-20*.27-.05,v1=-3.4,sv=-6.35,sx=-2.4,mx=-11.3;
  const st={x:-7.15,z:sz,dir:'n',w:1.4,to:1,steps:20,run:.27,rail:'r',tread:'floor:oak'};
  // ---- the ground floor
  const g=[r('porch','Under the clock tower',-4,z1,4,zt,'terrazzo',W,{g:'lob',lamp:11,finish:oak}),r('lobby','The front hall',-8,c0,8,z1,'terrazzo',W,{g:'lob',lamp:24,band:{floor:'blackmarble',w:.35,in:.45},finish:oak,coffer:'#e4dac4'}),
    r('great','The Great Hall',-hw,z0,-8,z1,'herring',W,{g:'gr',lamp:30,ceil:false,well:true,crown:false,finish:fr('#dccfb4','#4b2f1e',{pilasters:true,step:1.8})}),r('bay','The bay',-24,z1,-18,zw,'herring',W,{g:'gr',lamp:9,crown:false}),
    r('stairs','Stair hall',-8,z0,sx,c0,'terrazzo',W,{lamp:11,finish:oak}),r('wc','Restroom',sx,z0,2.6,c0,'publictile','#cfd8d6',wc),r('rec','Records',2.6,z0,8,c0,'navycarpet','#cfc6b2',{lamp:11}),
    r('corr','East corridor',8,c0,hw,c1,'terrazzo',W,{lamp:14}),r('adm','Admissions office',8,c1,17,z1,'navycarpet','#cfc6b2',{lamp:15}),r('pres',"The president's office",17,c1,hw,z1,'carpet','#6e2f2c',{g:'pr',lamp:15,band:{floor:'walnut',w:.35},finish:fr('#7a3631','#4b2f1e',{step:1.5}),coffer:'#4b2f1e'}),r('pbay','The bay',18,z1,24,zw,'carpet','#6e2f2c',{g:'pr',lamp:8}),
    r('lect','Lecture room',8,z0,17,c0,'oak','#d5c9ad',{lamp:15}),r('fac','The faculty lounge',17,z0,hw,c0,'oak','#5d6f5a',{lamp:14,finish:fr('#66785f','#4b2f1e',{step:1.5})})];
  const n=(L,s0,s1)=>{for(const x of [-23,-18.6,-13.4,9.2+1.2,13.4,18.6,23])L.push(['w',x,z0,2.7,s0,s1]);return L;},front=(L,s0,s1)=>{for(const [x,z,w] of [[-21,zw,4.6],[-13.4,z1,2.7],[-9.9,z1,2.4],[-6,z1,1.7],[6,z1,1.7],[9.9,z1,2.4],[13.4,z1,2.7],[21,zw,4.6]])L.push(['w',x,z,w,s0,s1]);return L;};
  const ends=(L)=>{for(const q of [-1,1])for(const z of [-5.6,5.6])L.push(['w',q*hw,z,2.4,.9,3.2]);return L;};
  const go=ends(front(n([['D',0,zt,2.4],['a',-8,3.2,3],['a',-5.1,c0,3.8],['d',.1,c0,1.05],['d',5.3,c0,1.05],['a',8,0,2],['d',9.4,c1,1.1],['d',18.2,c1,1.1],['d',9.4,c0,1.1],['d',18.2,c0,1.1]],.9,3.2),.9,3.2));
  {const {put,blk,use,wall,klass}=kit(G);
    // the front hall: the admissions counter faces the doors, the arms over it
    put('unAdmit',0,2.5);blk(0,2.5,5.2,1);use('unadmit','Admissions',0,2.5,0,3.9,5,.9,1.5);put('xOChair',-1,1.35,0);put('xOChair',1.1,1.3,.2);blk(.05,1.3,3,.6);wall('unCrest',0,c0,'s',1.87,.13,2.05);S(G,'unPaint1',-3.05,c0,'s',1.35);S(G,'unPaint2',3.1,c0,'s',1.35);
    for(const q of [-1,1]){put('calathea',q*3.35,13.1);blk(q*3.35,13.1,.8,.8);}put('unSeal',0,6.7);wall('unSettle',8,3.2,'w',1.96,.58).use('hwait','The oak settle',0,.3,0,1.2,[-.9,0,.9,.6],0,1.6);wall('unSettle',8,6,'w',1.96,.58);for(const [x,z] of [[-7.3,-.6],[7.3,1.5],[-7.3,9.4],[-5.6,.1]]){put('calathea',x,z);blk(x,z,.75,.75);}wall('clock',6.55,c0,'s',.62,.4);wall('scTrophy',-8,7.4,'e',2.5,.55).use('sctrophy','A hundred years of cups',0,.3,0,1.2,[-1.25,0,1.25,.55],0,2.1);put('unGlobe',6.4,8.6);blk(6.4,8.6,1.1,1.1);use('unglobe','The globe',6.4,8.6,5.2,8.6,1.1,1.1,1.4);
    for(const x of [-4.4,4.4])put('mlPend2',x,5.4,0,H-1.42);S(G,'unPaint3',-4,11.9,'e',1.35);S(G,'unPaint4',4,11.9,'w',1.35);
    // the Great Hall: High Table across the west end, four rows of long tables, the four houses' banners
    put('unHightable',-24.25,0,E);blk(-24.3,0,2.85,9.5);use('unhigh','High Table',-24.3,0,-22.2,0,2.7,9,1.8);
    for(const x of [-18.6,-12.6])for(const z of [-7.6,-3.2,3.2,7.6]){put('unLongtable',x,z,E);blk(x,z,5.65,1.95);}use('undine','The long tables',-12.6,3.2,-12.6,1.7,5.6,1.8,1.1);use('undine','The long tables',-18.6,-3.2,-18.6,-1.7,5.6,1.8,1.1);
    [['unBanner1',-20.8,z0,'s'],['unBanner2',-16,z0,'s'],['unBanner3',-hw,2.6,'e'],['unBanner4',-hw,-2.6,'e']].forEach(([k,x,z,f])=>S(G,k,x,z,f,3.45,.09));wall('unCrest',-hw,0,'e',1.87,.13,5.1);for(const x of [-21.5,-17.2,-12.9])lamp(G,x,0);
    wall('hsServe',-8,-7.2,'w',4.5,1.15).use('food','The servery',0,.6,0,1.75,[-2.2,0,2.2,1.1],0,1.4);put('unWing',-22.6,11.2,PI*.75);blk(-22.6,11.2,.95,.95);put('unWing',-19.4,11.2,-PI*.75);blk(-19.4,11.2,.95,.95);use('mlread','The bay window',-19.4,11.2,-20.4,10.4,.9,.9,1.1);put('stable',-21,11.4);blk(-21,11.4,.55,.55);put('alamp',-21,11.4,0,.7);
    S(G,'unPaint3',sx,-6.2,'w',1.35);wall('scBulletin',sx,-3.4,'w',2.46,.04,1.05);
    for(const z of [-9,-7.5,-6])G.toilet(sx,z,'e');G.sink(2.6,-8,'w',true);G.sink(2.6,-5.6,'w',true);G.towel(2.6,-3.2,'w');
    for(const z of [-8.8,-7.7,-6.6])wall('pdFiles',8,z,'w',1,.65);for(const z of [-8.3,-6.5])wall('unCard',2.6,z,'e',1.6,.72);use('uncard','Student records',3,-6.5,4.35,-6.5,.6,1.5,1.5);put('scTdesk',5.4,-3.6);blk(5.4,-3.6,1.65,.8);put('xOChair',5.4,-4.5);
    // the east corridor and its rooms
    for(const x of [12,15])S(G,'unPaint'+(x===12?1:2),x,c1,'n',1.35);wall('scBulletin',22.6,c1,'n',2.46,.04,1.05);wall('hsSeats',13.4,c0,'s',2.45,.68);wall('scFountain',22,c0,'s',1,.42).use('scdrink','Drinking fountain',0,.2,0,.95,[-.5,0,.5,.45],0,1.5);put('calathea',25.3,.5);blk(25.3,.5,.7,.7);
    for(const x of [11,14.8]){put('scTdesk',x,5.6);blk(x,5.6,1.65,.8);put('xOChair',x,4.7);put('xDChair',x-.45,6.8,PI);put('xDChair',x+.45,6.8,PI);blk(x,6.85,1.5,.55);}use('unenrol','An admissions counsellor',11,5.6,12.9,6.1,1.6,.8,1.4);wall('pdFiles',17,3,'w',1,.65);wall('pdFiles',17,4.2,'w',1,.65);G.books(8,5.4,'e',2);wall('pdNotice',12.4,c1,'s',1.2,.06,1.15);
    put('xRug',21.6,5.9);put('unPdesk',21.6,4.9);blk(21.6,4.9,2.15,1.1);put('unWing',21.6,3.75,0);blk(21.6,3.75,.95,.9);put('unWing',20.8,6.75,PI);put('unWing',22.4,6.75,PI);blk(21.6,6.75,2.5,.85);use('unpres','The president',21.6,4.9,19.9,5.4,2,1,1.4);wall('unChester',hw,8.1,'w',2.12,.95).use('mlread','The chesterfield',0,.4,0,1.35,[-1,0,1,.9],0,1);S(G,'unPaint2',hw,8.1,'w',1.55);put('stable',25.55,9.7);blk(25.55,9.7,.55,.55);put('alamp',25.55,9.7,0,.7);for(const x of [18.6,24.9]){put('calathea',x,x<20?11.3:2);blk(x,x<20?11.3:2,.75,.75);}wall('unBookwall',22.6,c1,'s',3.05,1.12).use('scbook','The wall of books',0,.4,0,1.6,[-1.5,0,1.5,.5],0,3.3);S(G,'unPaint1',17,5.4,'e',1.35);put('unGlobe',23.2,11);blk(23.2,11,1.1,1.1);wall('unCase',17,7.8,'e',1.5,.8).use('uncase','The university charter',0,.4,0,1.35,[-.75,0,.75,.8],0,1.3);
    klass(8,z0,17,c0,{rows:3,cols:4,label:'Introductory lecture'});wall('scBulletin',17,-4,'w',2.46,.04,1.05);
    put('unRtable',21.6,-6.2);blk(21.6,-6.2,3.3,2.35);use('unread','The long table',21.6,-6.2,21.6,-4.2,3.2,2.1,1.2);for(const z of [-3,-8.3]){put('unWing',25.2,z,-E);blk(25.2,z,.95,.95);}use('mlread','Wing chair',25.2,-3,24,-3,.8,.9,1.1);G.books(17,-6.4,'e',2);wall('unCrest',22.3,c0,'n',1.87,.13,1.7);}
  // ---- upstairs
  const u=[r('min',"The minstrels' gallery",mx,z0,-8,z1,'oak',W,{g:'min',lamp:9,crown:false}),r('void','Over the Great Hall',-hw,z0,mx,z1,'oak',W,{void:'min',top:'#44291a',crown:false,dado:undefined,finish:oak}),r('void3','Over the bay',-24,z1,-18,zw,'oak',W,{void:'min',top:'#44291a',crown:false,dado:undefined}),
    r('long','The long gallery',-8,c0,8,z1,'oak',W,{g:'up',lamp:22,finish:oak,coffer:'#e4dac4'}),r('clock','The clock room',-4,z1,4,zt,'oak',W,{g:'up',lamp:10}),r('la','Landing',sv,z0,sx,c0,'oak',W,{g:'up',lamp:9}),r('lb','Landing',-8,z0,sv,v0,'oak',W,{g:'up',lamp:false}),r('sv','Stair',-8,v0,sv,v1,'oak',W,{void:'up',top:true,crown:false}),r('lc','Landing',-8,v1,sv,c0,'oak',W,{g:'up',lamp:false}),
    r('uwc','Restroom',sx,z0,2.6,c0,'publictile','#cfd8d6',wc),r('poet','The poetry room',2.6,z0,8,c0,'carpet','#7a3b34',{lamp:11}),r('ucorr','Upper corridor',8,c0,hw,c1,'oak',W,{lamp:14}),
    r('biz','School of business',8,c1,17,z1,'navycarpet','#c3cbd6',{lamp:15}),r('trus',"The trustees' room",17,c1,hw,z1,'carpet','#3f4d5e',{g:'tr',lamp:15,band:{floor:'walnut',w:.35},finish:fr('#485870','#4b2f1e',{step:1.5}),coffer:'#4b2f1e'}),r('tbay','The bay',18,z1,24,zw,'carpet','#3f4d5e',{g:'tr',lamp:8}),
    r('law','School of law',8,z0,17,c0,'schoolgreen','#c9c3ab',{lamp:15}),r('art','School of arts',17,z0,hw,c0,'oak','#dfd6c4',{lamp:15})];
  const uo=ends(front(n([['a',-8,4.4,2],['a',8,0,2],['d',.1,c0,1.05],['d',5.3,c0,1.05],['d',9.4,c1,1.1],['d',18.2,c1,1.1],['d',9.4,c0,1.1],['d',18.2,c0,1.1],['w',0,zt,3.4,1.2,3.4]],.9,3.2),.9,3.2));
  {const {put,blk,use,wall,klass}=kit(U);
    for(const x of [-5,0,5])put('xRug',x,4.6);wall('unSettle',8,3,'w',1.96,.58).use('hwait','The oak settle',0,.3,0,1.2,[-.9,0,.9,.6],0,1.6);wall('unSettle',-8,2.38,'e',1.96,.58);S(U,'unPaint3',8,8.8,'w',1.35);wall('clock',-1.2,c0,'s',.62,.4);for(const [x,z] of [[-7.3,.2],[7.3,1.48],[-4.9,9.4],[4.9,9.4]]){put('calathea',x,z);blk(x,z,.75,.75);}
    use('unview','The Great Hall, from above',mx-.1,2,mx+.8,2,.3,5,1.2);S(U,'unPaint4',-8,-4,'w',1.35);S(U,'unPaint2',-8,7.6,'w',1.35);
    for(const [i,x] of [[1,-3.3],[2,2],[3,-6]])if(i<3)S(U,'unPaint'+i,x+.9,c0,'s',1.35);for(const x of [-5,0,5]){put('unCase',x,4.6);blk(x,4.6,1.55,.85);}use('uncase','The first diploma',0,4.6,0,5.8,1.5,.8,1.3);use('uncase','Letters home',-5,4.6,-5,5.8,1.5,.8,1.3);use('uncase','The founders’ Bible',5,4.6,5,5.8,1.5,.8,1.3);
    for(const q of [-1,1]){put('unWing',q*2.7,12.6,PI+q*.6);blk(q*2.7,12.6,.95,.95);}use('mlread','The clock room',2.7,12.6,1.7,11.8,.9,.9,1.1);wall('unCard',8,6.4,'w',1.6,.72).use('uncard','Every graduate, by name',0,.3,0,1.35,[-.75,0,.75,.6],.5,1.5);put('unGlobe',-6.6,8.6);blk(-6.6,8.6,1.1,1.1);
    for(const z of [-9,-7.5,-6])U.toilet(sx,z,'e');U.sink(2.6,-8,'w',true);U.sink(2.6,-5.6,'w',true);U.towel(2.6,-3.2,'w');
    wall('unBookwall',8,-5.6,'w',3.05,1.12).use('scbook','The wall of books',0,.4,0,1.6,[-1.5,0,1.5,.5],0,3.3);put('unWing',4,-7.6,.5);blk(4,-7.6,.95,.95);put('unWing',4,-4.2,1.9);blk(4,-4.2,.95,.95);use('mlread','Wing chair',4,-4.2,5.1,-4.2,.9,.9,1.1);put('xRug',5,-5.9,E);
    wall('hsSeats',13.4,c0,'s',2.45,.68);S(U,'unPaint3',22.4,c0,'s',1.35);for(const x of [13.6,22.6])wall('scBulletin',x,c1,'n',2.46,.04,1.05);
    klass(8,c1,17,z1,{rows:3,cols:4,label:'Business lecture',key:'unbizc'});klass(8,z0,17,c0,{rows:3,cols:4,label:'Law lecture',key:'unlawc'});
    put('unRtable',21.6,6);blk(21.6,6,3.3,2.35);for(const q of [-1,1]){put('xDChair',21.6+q*2,6,-q*E);blk(21.6+q*2,6,.6,.6);}use('unread',"The trustees' table",21.6,6,21.6,8,3.2,2.1,1.2);wall('unCrest',22.3,c1,'s',1.87,.13,1.7);wall('unCase',17,7,'e',1.5,.8);S(U,'unPaint1',17,4.2,'e',1.35);put('unGlobe',18.9,11);blk(18.9,11,1.1,1.1);
    // the life circle: five easels round the still life, each painter's back to the wall, a stool in front of every canvas
    put('unStill',20.9,-6.1);blk(20.9,-6.1,1.1,1.1);for(const [i,a] of [[2,-2.25],[1,-1.12],[3,0],[1,1.12],[2,2.25]]){const x=20.9+2.35*Math.sin(a),z=-6.1-2.35*Math.cos(a)*1.02;put('unAeasel'+i,x,z,PI-a+.0);blk(x,z,.95,.8);put('unAstool',20.9+3.15*Math.sin(a+.06),-6.1-3.15*Math.cos(a+.06),a);}use('unartc','The School of Arts',20.9,-6.1,20.9,-4.6,1.1,1.1,1.2);wall('unArack',hw,-5.6,'w',1.9,.6);S(U,'unPaint4',hw,-8.3,'w',1.35);S(U,'unPaint1',17,-3.2,'e',1.35);put('xPiano',24.4,-2.7,-2.6);blk(24.4,-2.7,1.9,1.7);use('scpiano','Piano',24.4,-2.7,22.9,-3.2,1.6,1.6,1.1);}
  return done('founders','Empire University Founders Hall',p,[[G,0,g,go,[st]],[U,Y2,u,uo]],[0,zt-1.2,0],zt);}

// ---------------------------------------------------------------- a residence hall: the common room, post and laundry below, students'
// rooms on every floor (both halls have this inside)
export function hallPlan(){const p=UNI.hall,{hw,z0,z1,H,Y2,Y3}=p,F=[0,1,2].map(i=>new Floor(i,[hw,z0,z1]));
  const c0=-1,c1=1,W='#e4dac6',o={trim:'#e9e3d4',dado:'#7a8f8a',rail:'#c9a36a',door:'#8a5a34'},r=(id,name,x0,a,x1,b,floor,wall,e={})=>({id,name,x0,z0:a,x1,z1:b,floor,wall,...o,...e});
  const wc={lamp:8,trim:'#eef0ec',dado:'#7d9490'},X=[7.2,11.3,15.5,hw],tone=['#cbd6dc','#dccfb4','#cddac6','#dcc6bd'],rug=['schoolgreen','navycarpet','carpet'];
  // stairs: the flight up from each floor stands beside the one that came from below
  const A=-7.2,L1=-5.55,L2=-3.9,R=-2.4,sz=-1.6,v0=-5.4,v1=-2.6,st=(x,to)=>({x,z:sz,dir:'n',w:1.4,to,steps:16,run:.235,rail:'r',tread:'floor:oak'}),s1=st(-6.35,1),s2=st(-4.7,2);
  const win=(L,skip=()=>0)=>{for(const x of [5,9.25,13.4,17.7])for(const q of [-1,1])for(const z of [z0,z1])if(!skip(q*x,z))L.push(['w',q*x,z,1.7,.85,2.6]);for(const q of [-1,1])L.push(['w',q*hw,0,1.5,.85,2.6]);return L;};
  // one room for two: a bed each under the window, a desk, a wardrobe, their own posters
  const names=i=>`Room ${i}`,rooms=[],doors=[[],[],[]];
  const dorm=(f,x0,x1,front,no)=>{const U=F[f],{put,blk,use,wall}=kit(U),zw=front?z1:z0,s=front?-1:1,zc=front?c1:c0,xm=(x0+x1)/2,k=no%4;rooms[f].push(r('d'+no,names(no),x0,front?c1:z0,x1,front?z1:c0,['oak','oak','schoolgreen','oak'][k],tone[k],{lamp:9,dado:undefined}));doors[f].push(['d',xm,zc,.95]);
    for(const [x,q] of [[x0+.68,-1],[x1-.68,1]]){put('unBed',x,zw+s*1.25,front?PI:0);blk(x,zw+s*1.25,1.2,2.25);wall('unDdesk',q<0?x0:x1,zw+s*3.12,q<0?'e':'w',1.2,1.12);}
    use('sleep','A dorm bed',x0+.68,zw+s*1.25,xm-.05,zw+s*1.6,1.1,2.1,1.1);use('unddesk','A desk',x1-.4,zw+s*3.12,xm-.1,zw+s*2.55,.7,1.1,1.5);wall('unRobe',x0,zw+s*4.45,'e',1.02,1.05).use('unrobe','The wardrobe',0,.3,0,1.3,[-.5,0,.5,.6],0,2.1);
    S(U,'unPoster'+(1+no%3),x1,zw+s*4.75,'w',1.15,.02);S(U,'unPoster'+(1+(no+1)%3),x0,zw+s*1.6,'e',1.45,.02);put('xRugO',xm,zw+s*2.1);};
  const base=(f)=>{rooms[f]=[r('corr'+f,'The corridor',-hw,c0,hw,c1,'oak',W,{g:f?'up':undefined,lamp:15})];};
  [0,1,2].forEach(base);
  // ---- the ground floor
  const G=F[0];rooms[0].push(r('common','The common room',-X[0],c1,X[0],z1,'herring',W,{lamp:22}),r('stairs','Stair hall',A,z0,R,c0,'terrazzo',W,{lamp:9}),r('laun','Laundry',R,z0,2.6,c0,'publictile','#cfd8d6',{...wc,lamp:10}),r('wc','Restroom',2.6,z0,X[0],c0,'publictile','#cfd8d6',wc));
  doors[0].push(['D',0,z1,2.2],['a',-3.4,c1,2.2],['a',3.4,c1,2.2],['a',-5.5,c0,3.1],['d',.1,c0,1],['d',4.9,c0,1]);
  {const {put,blk,use,wall}=kit(G);
    wall('unPost',0,c1,'s',2.26,.46).use('unpost','Your post box',0,.25,0,1.2,[-1.1,0,1.1,.45],0,1.95);
    G.tv(-X[0],4.2,'e',{d:3.6,sofa:'sofa3',chairs:false});
    // the middle of it: a chesterfield with its back to the doors, two wing chairs and a low table on a rug
    put('xRug',.2,3.95);put('unChester',.2,4.95,PI);blk(.2,4.95,2.1,.95);use('mlread','The chesterfield',.2,4.95,-1.35,5,2,.9,.9);put('ctable1',.2,3.75);blk(.2,3.75,1.35,.85);for(const q of [-1,1]){put('unWing',.2+q*1.75,3.75,-q*E);blk(.2+q*1.75,3.75,.85,.95);}
    wall('unPaint4',X[0],4.9,'w',1.35,.05,1.35);put('unFoos',4.6,4.6);blk(4.6,4.6,1.55,1.3);use('unfoos','Table football',4.6,4.6,4.6,5.8,1.5,1.1,1);put('unPoster3',X[0]-.03,2.1,-E,1.15);wall('vend',X[0],6.2,'w',1,.85).use('snack','The vending machine',0,.4,0,1.5,[-.5,0,.5,.8],0,1.9);put('calathea',-1.9,6.35);blk(-1.9,6.35,.75,.75);put('calathea',1.9,6.35);blk(1.9,6.35,.75,.75);S(G,'unBanner3',X[0],3.6,'w',.02,.09);
    for(const x of [-1.5,-.75])wall('unWash',x,z0,'s',.7,.78);for(const x of [1.1,1.85])wall('unWash',x,z0,'s',.7,.78);use('unwash','The washers',-.75,z0+.4,-.75,z0+1.5,.7,.75,1.75);wall('hsSeats2',R,-2.9,'e',1.35,.68);wall('scBulletin',2.6,-3.6,'w',2.46,.04,1.05);
    G.toilet(2.6,-6.2,'e');G.toilet(2.6,-4.7,'e');G.shower(X[0]-.75,z0,'s');G.sink(X[0],-4.4,'w',true);G.towel(X[0],-2.6,'w');}
  // ---- the rooms: six on the ground floor's two ends, more above
  let no=101;for(const q of [-1,1])for(const front of [true,false])for(let i=0;i<3;i++){const a=q<0?-X[3-i]:X[i],b=q<0?-X[2-i]:X[i+1];dorm(0,a,b,front,no++);}
  for(const f of [1,2]){no=f*100+101;for(const q of [-1,1])for(const front of [true,false])for(let i=0;i<3;i++){const a=q<0?-X[3-i]:X[i],b=q<0?-X[2-i]:X[i+1];dorm(f,a,b,front,no++);}
    dorm(f,-X[0],-2.6,true,no++);dorm(f,2.6,X[0],true,no++);const U=F[f],{put,blk,use,wall}=kit(U);
    rooms[f].push(r('nook'+f,'The oriel window',-2.6,c1,2.6,z1,'carpet','#7a3b34',{g:'up',lamp:12}),r('bath'+f,'Bathroom',R,z0,X[0],c0,'publictile','#cfd8d6',wc));doors[f].push(['d',2.4,c0,1],['w',0,z1,3,.7,2.7]);
    for(const q of [-1,1]){put('unWing',q*1.7,5.9,PI+q*.7);blk(q*1.7,5.9,.95,.95);}use('mlread','The window seat',1.7,5.9,.75,5,.9,.9,1.1);put('stable',0,6.3);blk(0,6.3,.5,.5);put('alamp',0,6.3,0,.7);U.books(-2.6,3.2,'e',1);
    for(const x of [-1.4,.1,1.6])U.toilet(x,z0,'s');U.shower(3.6,z0,'s');U.shower(5.4,z0,'s');U.sink(X[0],-3.9,'w',true);U.towel(X[0],-2.4,'w');U.sink(R,-2.9,'e',true);wall('scBulletin',10.8,c0,'s',2.46,.04,1.05);wall('scBulletin',-10.8,c1,'n',2.46,.04,1.05);}
  // the stairs' landings
  const land=(f,x0,a,x1,b,id,lamp=false)=>rooms[f].push(r(id,'Landing',x0,a,x1,b,'oak',W,{g:'up',lamp})),hole=(f,x0,x1)=>rooms[f].push(r('sv','Stair',x0,v0,x1,v1,'oak',W,{void:'up',top:true,crown:false}));
  land(1,A,z0,R,v0,'lb',7);land(1,L1,v0,R,c0,'la');land(1,A,v1,L1,c0,'lc');hole(1,A,L1);
  land(2,A,z0,R,v0,'lb',7);land(2,L2,v0,R,c0,'la');land(2,A,v0,L1,c0,'lc');land(2,L1,v1,L2,c0,'ld');hole(2,L1,L2);
  const skip0=(x,z)=>z===z0&&Math.abs(x)<7;
  return done('hall','Empire University Residence Hall',p,[[F[0],0,rooms[0],win(doors[0],skip0),[s1]],[F[1],Y2,rooms[1],win(doors[1],skip0),[s2]],[F[2],Y3,rooms[2],win(doors[2],skip0)]],[0,z1-1,0]);}
// something flat hung on a wall at height y
function S(F,k,x,z,f,y=0,off=.05){F.set(x,z,f).p(k,0,off,0,y);}
