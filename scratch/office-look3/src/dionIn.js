// The inside of Dion's mansion (REQUESTS 0d; owner, 2026-12-22: "4 levels huge, outdoor basketball court top floor. make a 3 person bed because
// he has 2 wives. they also have a robot butler"). Dion, Dina and Joanne, their boy Dino and Joanne's girl Stephanie when she stays. Plans as data like the
// other homes (neighborPlans.js), so test-dion-in.mjs proves every room and every piece can be walked to, and build mode can edit it.
// It stands inside the real house (hillsLayout.js DION), on its hill: what he sees through the glass is the real pool, terrace and hills. The glass is where the
// model outside has it (tools/city/hills.py FACES). Written in the house's own metres (front = +z), then turned to face west with it (turn()).
import {walls,Floor} from './neighborPlans.js';
import {DION} from './hillsLayout.js';
const PI=Math.PI,E=PI/2;
export const LEVEL=[0,4.2,8.2,12.2],CLEAR=[3.72,3.55,3.5,3.3];
// ---- the glass, level by level: g floor to ceiling glass, s a tall slot, anything else is solid
const FACE=[
  {S:{at:13,k:[[-16.4,-6.4,'g'],[-4.6,4.6,'g'],[6.4,16.4,'g']]},N:{at:-13,k:[[-16.8,-8,'g'],[-8,7.2,'g'],[8.4,16.8,'g']]},W:{at:-18,k:[[-8,-5.6,'s'],[-5.6,1.4,'g'],[3,11.8,'g']]},E:{at:18,k:[[4,11.8,'g'],[-4.4,-2,'s'],[-6.8,-4.4,'s']]}},
  {S:{at:13,k:[[-17,-6.4,'g'],[-4.6,4.6,'g'],[6.4,17,'g']]},N:{at:-13,k:[[-17,-3.4,'g'],[-1,7,'g'],[9.4,17,'g']]},W:{at:-18,k:[[-12,-3,'g'],[3,12,'g']]},E:{at:18,k:[[6,12,'g'],[-12,-3,'g']]}},
  {S:{at:6,k:[[-17,-7.6,'g'],[-5,5,'g'],[7.6,17,'g']]},N:{at:-13,k:[[-17,-9,'s'],[-7,1,'s'],[3,17,'g']]},W:{at:-18,k:[[-12,-6,'s'],[-2,5,'g']]},E:{at:18,k:[[-2.4,5,'g'],[-12,-8,'g']]}},
  {S:{at:6,k:[[12.2,18,'g']]},N:{at:-13,k:[]},W:{at:12.2,k:[[-13,6,'g']]},E:{at:18,k:[[-13,6,'g']]}}];
const OUT='#e4e0d7';
// the outer walls as the house has them; the edge of a terrace gets a glass rail, except where the model outside has its own
export function facade(fi,rooms,ws,doors,FC=FACE,OUTC=OUT){const out=[],at=(x,z)=>rooms.find(r=>x>r.x0&&x<r.x1&&z>r.z0&&z<r.z1);
  for(const w of ws){if(w.rail){out.push(w);continue;}const [ax,az]=w.a,[bx,bz]=w.b,vert=Math.abs(ax-bx)<.001,c=vert?ax:az,s0=vert?az:ax,s1=vert?bz:bx,mx=(ax+bx)/2,mz=(az+bz)/2,
      A=vert?at(mx-.1,mz):at(mx,mz-.1),B=vert?at(mx+.1,mz):at(mx,mz+.1),deck=(A&&A.deck)||(B&&B.deck);
    if(deck&&(!A||!B)){const d=(A||B);if(d.edge!=='none')out.push({a:w.a,b:w.b,rail:true});continue;}
    const side=Object.keys(FC[fi]).find(k=>/^[WE]/.test(k)===vert&&Math.abs(FC[fi][k].at-c)<.02);
    if(!side||(!w.ext&&!deck)){out.push(w);continue;}
    const cut=new Set([s0,s1]);for(const [p,q] of FC[fi][side].k){if(p>s0&&p<s1)cut.add(p);if(q>s0&&q<s1)cut.add(q);}const K=[...cut].sort((p,q)=>p-q),flip=side[0]==='S'||side[0]==='W';   // the left of a wall is the inside
    for(let i=0;i<K.length-1;i++){const p=K[i],q=K[i+1],m=(p+q)/2,seg=FC[fi][side].k.find(k=>m>k[0]&&m<k[1]),P=v=>vert?[c,v]:[v,c],o={a:P(flip?q:p),b:P(flip?p:q)},pos=v=>flip?q-v:v-p;
      if(seg&&seg[2]==='g'){out.push({...o,glass:true,noTransom:true,ext:true,open:doors.filter(d=>d[0]===side&&d[1]>p&&d[1]<q).map(d=>{d.used=true;return {at:pos(d[1]),w:d[2]};}).sort((u,v)=>u.at-v.at)});}
      else out.push({...o,t:.24,ext:true,r:OUTC,open:seg?[{at:(q-p)/2,w:Math.min(1.1,q-p-.3),kind:'window',sill:.14,h:3.1,...seg[3]}]:[]});}}
  return out;}
// everything a quarter turn: (x,z) → (-z,x)
const T2=(x,z)=>[-z,x],TR=([a,b,c,d])=>[-d,a,-b,c],DIR={n:'e',e:'s',s:'w',w:'n'};
export function turn(p){for(const f of p.floors){f.rooms=f.rooms.map(r=>({...r,x0:-r.z1,x1:-r.z0,z0:r.x0,z1:r.x1,...(r.well?{well:TR(r.well)}:{})}));f.walls=f.walls.map(w=>({...w,a:T2(...w.a),b:T2(...w.b)}));
    f.stairs=f.stairs.map(s=>{const [x,z]=T2(s.x,s.z);return {...s,x,z,dir:DIR[s.dir]};});f.items=f.items.map(i=>{const [x,z]=T2(i.x,i.z);return {...i,x,z,yaw:i.yaw-E};});f.blocks=f.blocks.map(TR);f.rods=(f.rods||[]).map(r=>{const [x,z]=T2(r.x,r.z);return {...r,x,z};});
    f.uses=f.uses.map(u=>{const [x,z]=T2(u.x,u.z),[a,y0,b,c,y1,d]=u.box,q=TR([a,b,c,d]);return {...u,x,z,go:T2(...u.go),box:[q[0],y0,q[1],q[2],y1,q[3]]};});}
  const [sx,sz]=T2(p.spawn[0],p.spawn[1]);p.spawn=[sx,sz,p.spawn[2]];const D=p.door,[dx,dz]=T2(D[0],D[1]),[gx,gz]=T2(D[3],D[4]);p.door=[dx,dz,D[2],gx,gz];
  const b=p.bed;{const [x,z]=T2(b[0],b[1]),[u,v]=T2(b[3],b[4]);p.bed=[x,z,b[2],u,v];p.bedBox=[b[5][1],b[5][0],b[5][2]];}
  p.spots=Object.fromEntries(Object.entries(p.spots).map(([k,[x,z,f]])=>[k,[...T2(x,z),f]]));return p;}
export const kit=F=>{const put=(k,x,z,y=0,h=0,fit)=>F.put(k,x,z,y,h,fit),blk=(x,z,w,d)=>F.block(x-w/2,z-d/2,x+w/2,z+d/2),
  use=(u,label,x,z,gx,gz,w,d,h,y0=0)=>F.uses.push({use:u,label,x,z,go:[gx,gz],box:[x-w/2,y0,z-d/2,x+w/2,h,z+d/2]}),
  wall=(k,x,z,f,w,dp,h=0,floor=!h)=>{const s=F.set(x,z,f);s.p(k,0,dp/2+.01,0,h);if(floor)s.b(-w/2,0,w/2,dp);return s;},
  art=(k,x,z,f,h=1.35)=>F.set(x,z,f).p(k,0,/^unPaint/.test(k)?.067*h/1.322+.02:.05,0,h),   // unPaint: its picture light sticks out in front, so its middle stands further off the wall
 
  // no two corners alike: a fiddle fig, or one of the two scanned plants (the kentia is wide and needs open floor: put it by name)
  pot=(x,z,k,r=.35)=>{const n=Math.abs(Math.round(x*13+z*29))%3;put(k&&!/^pplant/.test(k)?k:n===0?'grFig':n===1?'pplant1':'pplant2',x,z,n*2+x);blk(x,z,r*2,r*2);},
  // a sheer curtain and its pole beside a stretch of glass
  drape=(x,z,f)=>F.set(x,z,f).p('xCurtain',0,.2);
  return {put,blk,use,wall,art,pot,drape};};

export function dionPlan(){const hw=18,[H0,H1,H2,H3]=CLEAR,
  G=new Floor(0,[hw,-13,13]),U=new Floor(1,[hw,-13,13]),V=new Floor(2,[hw,-13,6]),R=new Floor(3,[hw,-13,6]);
  const W='#cfc8ba',ST='#b5ad9f',o={trim:'#f3f0e9',crown:false,door:'#4a3222'},r=(id,name,x0,z0,x1,z1,floor,wall,e={})=>({id,name,x0,z0,x1,z1,floor,wall,...o,trim:e.trim||wall,...e});
  const slats=(mat='walnut',e={})=>({style:'slats',mat,y1:2.9,...e}),fr=(fill,rail,e={})=>({style:'frames',fill,rail,...e});
  // ============================================================ the ground floor
  const g=[r('foyer','Entrance hall',-4.6,1.8,4.6,13,'marblehome',W,{ceil:true,well:[-4.6,4.5,4.6,13],lights:false,lamp:10,band:{floor:'blackmarble',w:.3,in:.5}}),
    r('living','Living room',-18,1.8,-4.6,13,'walnut','#d9d2c4',{lamp:20,finish:fr('#d3cbbb','#e6dfd0',{step:1.7})}),
    r('trophy','Trophy room',-18,-5.6,-8,1.8,'walnut','#3b3a3c',{lamp:12,trim:'#2c2b2d',finish:slats('walnut',{y1:3.0})}),
    r('kitchen','Kitchen',-18,-13,-8,-5.6,'marblehome',W,{g:'back',lamp:16}),
    r('great','Great room',-8,-13,7.8,-2.6,'marblehome',W,{g:'back',lamp:20,finish:slats('oak',{y1:3.0})}),
    r('hall','Hall',-8,-2.6,5.2,1.8,'marblehome',W,{g:'hall',lamp:10}),r('hallb','Hall',5.2,-2.6,7.8,-1,'marblehome',W,{g:'hall',lamp:false}),
    r('powder','Powder room',5.2,-1,7.8,1.8,'blackmarble','#26302e',{lamp:5,trim:'#1f2725'}),
    r('dining','Dining room',4.6,1.8,18,13,'herring','#33393d',{lamp:16,trim:'#2a2f33',finish:fr('#383f44','#4a5258',{step:1.6})}),
    r('studio','The studio',7.8,-6.6,18,1.8,'navycarpet','#2a2b30',{lamp:10,lampColor:0xffb98a,trim:'#1e1f23',finish:slats('walnut',{y1:2.6})}),
    r('gym','Gym',7.8,-13,18,-6.6,'concrete','#c9c6c0',{lamp:14})];
  const go=[['p',-4.6,3.15,2.3],['p',4.6,8.6,3.6],['p',0,1.8,4.4],['a',-8,-.4,1.7],['p',-1.4,-2.6,6.4],['a',-15.4,1.8,2.2],['a',-9.3,-5.6,1.7],['d',6.4,-1,.9],['d',7.8,-1.9,1.05],['a',7.8,-9.4,2.2],['a',12.6,1.8,1.6]],gd=[['S',0,2.4],['N',-4,2.6],['N',4.2,2.6],['N',-12.6,2.2],['W',7.4,2.2],['N',14.8,2]];
  {const {put,blk,use,wall,art,pot,drape}=kit(G);
    // ---- the entrance hall: two storeys, the chandelier falling through it, a table with flowers under it, the stair up the left side
    put('dnChand',.6,8.2,0,3.75);put('rtable2',.6,8.2,0,0);put('cvase1',.6,8.2,0,.76);put('ebooks',.9,8.45,.4,.76);blk(.6,8.2,1.3,1.3);
    wall('console',4.6,11.6,'w',1.4,.42);art('mlArt3',4.6,11.7,'w',1.2);pot(4.05,5.9);pot(4.05,2.35,'pplant1');art('mlArt1',4.6,4.2,'w',1.25);art('mlArt5',-4.6,12.2,'e',1.3);
    // ---- the living room: two curved sofas round the fire
    wall('xFire',-11.6,1.8,'s',2.84,.86).use('mlread','The fire',0,.4,0,1.7,[-1.4,0,1.4,.9],0,1.2);put('xTV',-11.6,1.94,0,1.42);use('tv','TV',-11.6,1.95,-11.6,3.5,2.2,.4,2.4,1.25);
    put('dnRug',-11.6,6.1);put('dnSofa',-11.6,8.1,PI);blk(-11.6,8.05,4.5,1.6);use('nap','Sofa',-11.6,8,-11.6,6.75,4.4,1.5,1);put('dnCtable',-11.75,5.5);blk(-11.55,5.4,1.9,1.4);
    put('xArm',-15.2,5,E+.25);put('xArm',-15.2,6.7,E-.1);blk(-15.2,5.85,1,2.6);put('stable',-15.35,5.85);use('mlread','Armchair',-15.2,6.7,-14.2,6.9,.9,.9,1);put('lounge',-8.1,5.6,-E);blk(-8.1,5.6,1,1);use('hwait','Lounge chair',-8.1,5.6,-9.1,5.9,1,1,1);
    put('xPiano',-7.3,11,.5);blk(-7.3,11,2.3,2.5);use('scpiano','The grand piano',-7.3,11,-8.75,11.2,1.8,1.9,1.4);put('xArc',-15.9,8.8,E);blk(-15.9,8.8,.6,.6);put('mcab',-11.6,9.5,0);put('cvase4',-12.4,9.5,0,.78);put('sframe2',-10.9,9.5,0,.78);blk(-11.6,9.5,2.4,.55);
    pot(-17.3,12.3);pot(-5.2,5.3,'pplant1');for(const x of [-16.7,-6.1])drape(x,13,'n');art('mlArt2',-6.3,1.8,'s',1.3);
    // ---- the trophy room: his records, his jerseys, a pool table under two lamps
    wall('dnRecords',-13.4,-5.6,'s',3.12,.2,.75,false).use('dnrecords','His records',0,.1,0,1.4,[-1.6,0,1.6,.3],.7,2.6);art('dnJerseys',-11.2,1.8,'n',1.15);
    wall('scTrophy',-8.75+.72,-3.6,'w',2.0,.5).use('sctrophy2','Championship trophies',0,.25,0,1.4,[-1,0,1,.5],0,2.1);
    put('dnPool',-13.8,-2.1);blk(-13.6,-2.1,2.95,1.75);use('dnpool','Pool table',-13.6,-2.1,-13.6,-.65,2.7,1.5,1);for(const q of [-.6,.6])put('xPend',-13.6+q,-2.1,0,1.72);
    put('unChester',-10.4,.95,PI);blk(-10.4,1.0,2.15,1);use('nap','Leather sofa',-10.4,.95,-10.4,-.2,2,.9,1);wall('mkWine',-17.1,-5.6,'s',.5,.6);
    // ---- the kitchen: a long run of walnut and stone, an island for four, breakfast by the pool window
    G.kitchen(-14.1,-5.6,'n','opfdscbhb',{style:'k'});G.island(-14.2,-9.05,'n',{k:'mkIsland',stools:4});
    G.nook(-9.9,-10.6,{t:'rtable2'});wall('mkShelf',-18,-11.3,'e',1.2,.35,1.5,false);pot(-17.4,-12.4,'fern');
    // ---- the great room: sofas to the terrace, the bar cabinet, a long console
    put('xRug',-1.2,-8.6);put('xSect',-1.2,-7.0,PI);blk(-1.2,-7.0,3.1,1.7);use('nap','Couch',-1.2,-7,-1.2,-8.25,3,1.6,1);put('mtable2',-1.2,-9.1,0,0,{w:1.2});blk(-1.2,-9.1,1.3,.8);put('bowl',-1,-9.1,0,.33);
    put('lounge',-4.0,-9.4,E);put('lounge',1.7,-9.4,-E);blk(-4,-9.4,.95,.95);blk(1.7,-9.4,.95,.95);use('hwait','Lounge chair',1.7,-9.4,.6,-10.1,1,1,1);
    wall('mcab',7.8,-5.2,'w',2.4,.5);art('xTV',7.8,-5.2,'w',1);use('tv','TV',7.6,-5.2,6.4,-5.2,.6,2.3,2.2);put('unGlobe',5.8,-11.9);blk(5.8,-11.9,1.1,1.1);use('unglobe','The globe',5.8,-11.9,4.6,-11.7,1.1,1.1,1.4);
    pot(-6.9,-3.4);pot(3.9,-3.3,'pplant1');art('mlArt3',-6.1,-2.6,'n',1.45);art('mlArt4',5.6,-2.6,'n',1.45);for(const q of [-.72,.72])put('mlPend2',-1.2+q,-9.1,0,2.1);wall('shelves3',-8,-6.7,'e',1.3,.4);put('dnRug',-5.6,-6.6,0,0,{w:3.4});put('xArm',4.9,-6.6,-E);blk(4.9,-6.6,.9,.9);put('ottoman',3.8,-6.6);blk(3.8,-6.6,.6,.6);use('mlread','Reading chair',4.9,-6.6,4.8,-7.7,.9,.9,1);for(const x of [-7.4,6.9])drape(x,-13,'s');use('dnback','Out to the pool',-4,-12.9,-4,-11.9,2.4,.4,2.6);
    // ---- the hall, the powder room
    wall('console',-6.2,-2.6,'s',1.4,.42);art('mlArt4',-6.2,-2.6,'s',1.25);art('mlArt5',3.6,-2.6,'s',1.3);pot(4.7,1.3,'anthurium',.25);
    G.toilet(7.8,1.0,'w');G.sink(5.2,.5,'e');G.towel(7.8,-.2,'w');
    // ---- the dining room: twelve round black marble
    put('dnDtable',11.4,7.3);blk(11.4,7.3,6.1,2.9);for(let k=0;k<5;k++)for(const s of [-1,1])put('xDChair',11.4-1.72+k*.86,7.3+s*.98,s<0?0:PI);put('xDChair',8.75,7.3,E);put('xDChair',14.05,7.3,-E);
    for(const q of [-1.3,0,1.3])put('mlPend2',11.4+q,7.3,0,2.05);use('dndine','The dining table',11.4,7.3,11.4,5.5,5.8,2.6,1.1);wall('mcab',7.2,1.8,'s',2.4,.5);put('teaset',7.2,2.1,0,.78);art('mlArt3',7.2,1.8,'s',1.35);
    {const s=G.set(18,2.75,'w');s.p('dshelf',0,.25,E);s.b(-.7,0,.7,.5);};pot(17.3,12.3);pot(5.3,12.3,'pplant1');for(const x of [6.7,16])drape(x,13,'n');
    // ---- the rap studio: the desk faces the booth end, sound walls, a couch for whoever is waiting on a verse
    put('dnConsole',12.9,-4.9);blk(12.9,-4.95,3,1.15);put('xOChair',12.3,-3.9,PI);put('xOChair',13.6,-3.85,PI+.3);use('dnconsole','The mixing desk',12.9,-4.9,12.9,-3.6,2.9,1,1.7);
    wall('dnAcoustic',12.9,-6.6,'s',3,.18,.35,false);put('dnMic',16.6,-4.6,-.5);blk(16.5,-4.6,1.1,.9);use('dnmic','The microphone',16.5,-4.6,16.3,-3.5,1.2,1.1,1.9);
    put('unChester',15.6,.9,PI);blk(15.6,1.0,2.15,1);use('nap','Studio couch',15.6,.95,15.6,-.2,2,.9,1);put('mtable2',15.6,-.95,0,0,{w:1});put('xRug',13.6,-1.6);
    wall('dnAcoustic',9.5,1.8,'n',3,.18,.35,false);wall('shelves3',7.8,-4.4,'e',1.3,.4);pot(17.4,-6.0,'fern');
    // ---- the gym
    put('dnRack',10.0,-11.0,E);blk(10.0,-11,2.7,2.6);use('dnrack','Power rack',10,-11,12.1,-10.6,2.4,2.4,2.4);for(let k=0;k<2;k++){put('dnTread',14.6+k*1.35,-9.0,PI);blk(14.6+k*1.35,-9,1.05,2.05);}use('dntread','Treadmill',14.6,-9,14.6,-10.6,1,1.9,1.6);
    put('dnBike',17.2,-9.2,PI);blk(17.2,-9.2,.75,1.4);use('dnbike','Spin bike',17.2,-9.2,17.1,-10.5,.7,1.3,1.5);wall('mlWeights',11.6,-6.6,'n',1.9,.6).use('mllift','Dumbbells',0,.3,0,1.3,[-.9,0,.9,.6],0,1.3);wall('mlMirror',14.6,-6.6,'n',1.6,.1,.1,false);}
  // ============================================================ upstairs
  const u=[r('dino',"Dino's room",-18,3,-9.6,13,'oak','#c9d3da',{lamp:12}),r('play','Playroom',-9.6,3,-4.6,13,'oak','#e6dcc8',{lamp:10}),r('void','Over the hall',-4.6,4.5,4.6,13,'marblehome',W,{void:'up',top:'#5a4030'}),
    r('landing','Landing',-4.6,3,4.6,4.5,'walnut',W,{g:'up',lamp:false}),r('gal','Gallery',-12.6,-.9,12.4,3,'walnut',W,{g:'up',lamp:14}),r('gal2','Gallery',.7,-2.6,12.4,-.9,'walnut',W,{g:'up',lamp:false}),r('gal3','Gallery',-12.6,-2.6,-5.6,-.9,'walnut',W,{g:'up',lamp:false}),
    r('stu','The gallery stair',-5.6,-2.6,.7,-.9,'walnut',W,{g:'up',lamp:false,under:true}),
    r('elisa',"Joanne's studio",4.6,3,18,13,'oak','#efe9e2',{lamp:18}),r('kbath',"Dino's bathroom",-18,-2.6,-12.6,3,'terrazzo','#cfe0df',{lamp:8}),
    r('suitea',"Stephanie's room",-18,-13,-9,-2.6,'carpetw','#d8c9cb',{lamp:13}),r('batha','Bathroom',-9,-13,-3.2,-7,'terrazzo','#e2dcd4',{lamp:8}),r('laundry','Laundry',-9,-7,-3.2,-2.6,'tile',W,{lamp:8}),
    r('cinema','Home cinema',-3.2,-13,8.2,-2.6,'cinemared','#241f24',{lamp:9,lampColor:0xffb27a,trim:'#1a171b',finish:slats('walnut',{y1:2.7})}),
    r('suiteb','Guest suite',8.2,-13,18,-2.6,'carpetw','#c9ccc2',{lamp:13}),r('bathb','Guest bathroom',12.4,-2.6,18,3,'marble','#e7e4dc',{lamp:8}),
    r('balf','Front balcony',-17.6,13,17.6,15.1,'travertine',W,{deck:true,ceil:false,lamp:false}),r('balb','Back balcony',-17.6,-15.1,17.6,-13,'travertine',W,{deck:true,ceil:false,lamp:false})];
  const uo=[['d',-11.4,3,.95],['d',-6.4,3,.95],['p',9,3,2.4],['d',-12.6,1.3,.9],['d',-10.8,-2.6,.95],['d',-9,-9,.9],['d',-7.4,-2.6,.95],['p',5.6,-2.6,1.7],['d',10.4,-2.6,.95],['d',15.4,-2.6,.9]],ud=[['S',-13.4,2.2],['S',11.4,2.4],['N',-13.4,2.2],['N',13.4,2.2]];
  {const {put,blk,use,wall,art,pot,drape}=kit(U);
    // Dino's room: his bed, his own hoop, a desk under the window wall
    const s=U.set(-18,8,'e');s.p('dnBedDino',0,1.24);s.b(-.78,0,.78,2.5);U.uses.push({use:'bed',label:"Dino's bed",x:-16.7,z:8,go:[-15.0,8],box:[-17.95,0,7.2,-15.5,1.2,8.8]});s.p('night',1.2,.32);s.p('alamp',1.2,.3,0,.58);s.p('night',-1.2,.32);s.b(.8,0,1.5,.55);s.b(-1.5,0,-.8,.55);
    {const s=U.set(-9.6,9.6,'w');s.p('scHoop',0,.96);s.b(-.6,0,.6,1.1);}wall('scBallrack',-9.6,12.2,'w',1.25,.5);use('mlhoop',"Dino's hoop",-10.5,9.6,-12.2,9.6,1.9,1.9,3.2);U.desk(-13.6,3,'s',{k:'xDesk'});wall('dresser',-18,4.4,'e',1.55,.6);put('mlTrack',-13.1,11.3);blk(-13.1,11.3,1.9,1.2);use('mltrain','The race track',-13.1,11.3,-13.1,10.1,1.8,1.1,.8);put('xRugO',-14,8);art('mlArt4',-15.7,3,'s',1.35);wall('mlShoes',-9.6,5.6,'w',1.6,.4);
    // the playroom
    put('dnArcade',-8.9,12.3,E+.3);blk(-8.9,12.3,1,.95);use('dnarcade','Hilltop Hoops',-8.9,12.3,-7.7,12,1,.9,1.9);wall('shelves3',-9.6,8.4,'e',1.3,.4);put('unFoos',-6.7,9);blk(-6.7,9,.95,1.6);use('unfoos','Table football',-6.7,9,-7.75,9.3,.9,1.5,1);put('mlBigbear',-5.4,12.2,PI);blk(-5.4,12.2,1.2,1.1);use('mlbear','The big bear',-5.4,12.2,-6.5,11.7,1.2,1.1,1.6);
    put('xSect',-7.6,5.4,0,0,{w:2.2});blk(-7.6,5.4,2.3,1.25);use('nap','Beanbag couch',-7.6,5.4,-7.6,6.6,2.2,1.2,1);
    // the gallery: paintings all along, seats at the rail to look down into the hall
    for(const [k,x] of [['mlArt1',-10.4],['mlArt5',-4.6+7.4]])art(k,x,k==='mlArt1'?3:-2.6,k==='mlArt1'?'n':'s',1.3);put('unSettle',1.45,2.1,0);blk(1.45,2.1,2,.65);use('hwait','A seat over the hall',1.45,2.1,1.45,1.2,1.9,.6,1);use('mlview','The rail',2,4.4,2,3.7,3,.4,1.3);pot(-3.9,3.5);pot(4.05,3.55);pot(-12.1,-2.1,'pplant1');pot(11.9,-2.1);
    wall('unBookwall',-1.5,3,'n',3.05,.42,0,false);
    // Joanne's studio: the cutting table, the wall of cloth, her machine, forms, a rack of the new season, a fitting stand by the mirror
    put('dnCut',11.2,8.2);blk(11.2,8.2,2.95,1.55);use('dncut','The cutting table',11.2,8.2,11.2,6.8,2.8,1.5,1.2);wall('dnBolts',18,4.75,'w',3.0,.46).use('dnbolts','The wall of cloth',0,.2,0,1.3,[-1.5,0,1.5,.45],0,2.5);
    put('dnSew',6.4,9.2,E);blk(6.4,9.2,.9,1.6);put('xOChair',7.45,9.2,-E);use('dnsew','The sewing machine',6.4,9.2,7.6,10.2,.8,1.5,1.3);for(const [x,z,y] of [[15.2,11.4,PI],[8.6,11.9,PI]]){put('mlForms',x,z,y);blk(x,z,1.7,.7);}
    wall('mlRack1',6.1,3,'s',1.5,.6).use('dnrack2','The new season',0,.3,0,1.4,[-.8,0,.8,.6],0,1.7);wall('mlRack2',12.2,3,'s',1.5,.6);wall('mlMirror',14.6,3,'s',1.6,.12,0,false);put('xRugO',14.6,4.6);wall('xDesk',18,9.4,'w',1.8,.8);for(const q of [-.9,.9])put('mlPend1',11.2+q,8.2,0,2.1);
    put('xArm',16.4,7.4,-E-.4);blk(16.4,7.3,.9,.9);use('mlread','Armchair',16.4,7.4,15.3,7.4,.9,.9,1);art('mlArt3',4.6,10.8,'e',1.3);
    // Dino's bathroom
    U.tub(-15.4,-2.6,'s');U.sink(-18,.2,'e',true);U.toilet(-18,2.2,'e');U.shower(-14,3,'n');U.towel(-12.6,-.6,'w');
    // Stephanie's room and its bathroom
    U.bed(-13.5,-2.6,'n',{light:'alamp'});U.dresser(-18,-4.4,'e','mlArt4');U.desk(-18,-8.4+.2,'e',{k:'xDesk'});U.closet(-9,-11.6,'w',2.2);wall('xMirR',-9,-6.6,'w',1.2,.1,.9,false);put('xArm',-11.2,-11.9,.4);blk(-11.2,-11.9,.9,.9);use('mlread','Armchair',-11.2,-11.9,-11.6,-10.8,.9,.9,1);pot(-17.3,-12.3);for(const x of [-16,-10.6])drape(x,-13,'s');
    U.tub(-6.2,-7,'n');U.sink(-3.2,-9.4,'w',true);U.toilet(-9,-12.1,'e');U.shower(-4.1,-7,'n');U.towel(-9,-7.7,'e');
    // the laundry
    wall('dnLaundry',-5.0,-7,'s',3.4,1.18).use('unwash','Washer and dryer',-1,.5,-1,1.8,[-1.7,0,1.7,1.1],0,1.4);put('basket',-8.3,-3.4,0,0,{w:.6});wall('mlHomeShelf',-9,-5.2,'e',1.6,.45);
    // the home cinema: a screen across the glass wall's curtain, two rows
    {const s=U.set(2.5,-13,'s');s.p('mlScreen',0,.32,0,.1,{w:6.6});s.b(-3.5,0,3.5,.6);}for(const x of [-2.25,-1.4,6.4,7.25])drape(x,-13,'s');for(const [z,k] of [[-7.6,0],[-5.3,1]])for(const x of [.7,4.2]){put('mlSeats',x,z,PI);blk(x,z,3.3,1);}use('dnfilm','Cinema seats',2.4,-7.6,2.45,-8.75,6.6,.95,1.2);wall('mlPopcorn',8.2,-4.5,'w',3.5,.82).use('dnpop','The popcorn counter',0,.4,0,1.6,[-1.7,0,1.7,.8],0,1.9);art('mlPoster1',-3.2,-9.4,'e',1);art('mlPoster2',-3.2,-6.6,'e',1);
    // the guest suite and its bathroom
    U.bed(18,-7.4,'w',{light:'alamp'});U.dresser(8.2,-7.6,'e','mlArt5');U.closet(13.4,-2.6,'n',2);put('lounge',9.4,-11.8,.6);blk(9.4,-11.8,1,1);use('hwait','Lounge chair',9.4,-11.8,10.5,-11.2,1,1,1);pot(17.3,-12.4);for(const x of [9.9,16.6])drape(x,-13,'s');
    U.shower(17.1,3,'n');U.sink(18,-.4,'w',true);U.toilet(13.3,3,'n');U.towel(12.4,.9,'e');
    // the balconies
    put('patio',-9,14.1,0,0,{w:1.5});blk(-9,14.1,1.6,1.3);use('dnview','The view to the city',-13,14.7,-13,14.2,3,.6,1.2);pot(6,14.4,'planter',.3);pot(-6,14.4,'planter',.3);use('dnview','The pool from above',-13,-14.8,-13,-14.2,3,.6,1.2);use('dnview','The pool from above',13.4,-14.8,13.4,-14.2,3,.6,1.2);}
  // ============================================================ the top floor: Dion, Joanne and Dina
  const v=[r('main','The main bedroom',-18,-4.4,-6.3,6,'carpetw','#b9b0a2',{lamp:15,finish:slats('walnut',{y1:2.7,back:'#1c1713'})}),r('mbath','Main bathroom',-18,-13,-8,-4.4,'marblehome',W,{lamp:14,finish:{style:'tile',mat:'calacatta',tile:1.8,y1:2.75,tint:'#cdc6ba'}}),
    r('dress','Dressing room',-8,-13,2,-4.4,'herring','#d6cdbf',{lamp:14}),r('spa','The spa',2,-13,12.2,-4.4,'travertine','#cbbfa9',{lamp:12,finish:slats('lightoak',{y1:2.8,back:'#2a2018'})}),
    r('lounge','Upstairs lounge',-6.3,-.9,6.3,6,'walnut',W,{g:'top',lamp:14}),r('lb','Landing',.7,-2.6,6.3,-.9,'walnut',W,{g:'top',lamp:false}),r('cor','Corridor',-6.3,-4.4,12.2,-2.6,'walnut',W,{g:'top',lamp:10}),r('void','Stair',-6.3,-2.6,.7,-.9,'walnut',W,{void:'top'}),
    r('office',"Dion's office",6.3,-2.6,18,6,'walnut','#2f3136',{lamp:12,trim:'#26282c',finish:slats('walnut',{y1:2.7,back:'#14100d'})}),r('core','The wine room',12.2,-13,18,-2.6,'blackmarble','#3a2f2a',{lamp:9,trim:'#2c2420',finish:slats('walnut',{y1:2.8})}),
    r('terr','The front terrace',-17.6,6,17.6,15.3,'travertine',W,{deck:true,ceil:false,lamp:false})];
  const vo=[['d',-6.3,1.5,1.1],['d',-10,-4.4,1.1],['d',-7.15,-4.4,.9],['p',-2.6,-4.4,1.8],['d',6.6,-4.4,1],['p',6.3,1.5,2],['a',12.2,-3.5,1.4]],vd=[['S',-12.3,2.4],['S',0,2.8],['S',12.3,2.4]];
  {const {put,blk,use,wall,art,pot,drape}=kit(V);
    // the bed for three, against the corridor wall, looking out over the terrace
    {const s=V.set(-14.4,-4.4,'s');s.p('dnBed3',0,1.35);s.b(-1.9,0,1.9,2.55);for(const q of [-1,1]){s.p('night',q*2.2,.32);s.p('alamp',q*2.2,.3,0,.58);}s.b(1.9,0,2.5,.55);s.b(-2.5,0,-1.9,.55);s.p('dnRug',0,2.4);
      V.uses.push({use:'bed',label:'The big bed',x:-14.4,z:-3,go:[-14.4,-1.4],box:[-16.3,0,-4.4,-12.5,1.5,-1.8]});}
    put('sofa3',-14.4,3.3);blk(-14.4,3.3,2.7,1.05);use('nap','The sofa at the window',-14.4,3.3,-14.4,4.4,2.6,1,1);put('mtable2',-14.4,4.75+.2,0,0,{w:.9});art('xTV',-6.3,3.6,'w',1.1);use('tv','TV',-6.5,3.6,-8,3.2,.4,2,2.2,1);put('xArm',-10.2,4.9,E+.5);blk(-10.2,4.9,.95,.95);use('mlread','Armchair',-10.2,4.9,-10.2,3.8,.9,.9,1);wall('dresser',-6.3,-2.5,'w',1.55,.6);pot(-17.3,1.3+3.9);for(const x of [-16.8,-7.9])drape(x,6,'n');
    // the sitting end: a rug, a long cabinet under the screen; and a breakfast table for three in the middle of the floor
    put('xRug',-13.4,3.9);wall('mcab',-6.3,3.6,'w',2.4,.5);put('xRugO',-9.7,-.6,0,0,{w:2.9});put('rtable1',-9.7,-.6);blk(-9.7,-.6,1.1,1.1);for(const a of [0,2.094,4.189])put('xDChair',-9.7+Math.sin(a)*.95,-.6+Math.cos(a)*.95,a+PI);put('cvase1',-9.7,-.6,0,.76);use('hwait','Breakfast table',-9.7,-.6,-9.7,-2.2,1.8,1.8,1.1);for(const [q,w,h] of [[-.4,.3,1.8],[.4,-.3,2.0]])put('mlPend1',-9.7+q,-.6+w,0,h);
    // the main bathroom: three basins, a bath at the window, a shower for two
    {const t=V.set(-13.2,-8.9,'s');t.p('xTub',0,0);t.b(-.95,-.5,.95,.5);V.uses.push({use:'shower',label:'Bathtub',x:-13.2,z:-8.9,go:[-13.2,-7.7],box:[-14.1,0,-9.3,-12.3,.7,-8.5]});}put('dnRug',-13.2,-8.5,0,0,{w:4.4});for(const [q,h] of [[-.68,2.0],[0,1.8],[.68,2.0]])put('mlPend1',-13.2+q,-8.9,0,h);put('rtable2',-11.85,-9.0,0,0,{h:.5});put('candles',-11.95,-9.0,0,.5);put('cvase3',-11.7,-8.9,0,.5,{h:.26});blk(-11.85,-9,.7,.7);
    V.sink(-18,-10.4,'e',true);V.sink(-18,-7.4,'e',true);V.shower(-9.3,-13,'s');V.shower(-10.8,-13,'s');V.toilet(-8,-6.2,'w');V.towel(-8,-11.6,'w');V.towel(-8,-10.7,'w');wall('mlHomeShelf',-13.6,-4.4,'n',2.45,.5);wall('mlBench',-16.4,-4.4,'n',1.8,.5).use('mlsit','Bench',0,.25,0,1.1,[-.9,0,.9,.5],0,.7);art('mlArt4',-8,-8.6,'w',1.3);
    pot(-17.3,-12.3);pot(-12.3,-12.3,'fern');pot(-17.4,-5.6,'calathea',.25);drape(-16.2,-13,'s');drape(-14.0,-13,'s');put('mlBeauty',-15.1,-12.75+.35,0,0,{w:1.5});blk(-15.1,-12.4,1.6,.6);
    // the dressing room: three people's clothes, an island of watches and jewels, a mirror
    for(const [k,x] of [['mlRack1',-6.4],['mlRack2',-4.6],['mlRack3',-2.8],['mlRack1',-1]])wall(k,x,-13,'s',1.5,.6);V.closet(-8,-10.6,'e',2.2);V.closet(-8,-8,'e',2.2);wall('mlShoes',2,-11.5,'w',2.6,.45);wall('mlShoes',2,-8.75,'w',2.6,.45);wall('mlMirror',-5.4,-4.4,'n',1.6,.12,0,false);
    put('mlJewel',-3.2,-8.8);blk(-3.2,-8.8,2.2,1.1);use('dnwatch','The watches',-3.2,-8.8,-3.2,-7.6,2,1,1.2);use('dnrack2','The clothes',-4.6,-12.6,-4.6,-11.4,3.4,.7,1.8);V.dresser(.9,-4.4,'n',null);wall('mlMirror',2,-6.4,'w',1.6,.12,0,false);put('ottoman',.6,-6.6);blk(.6,-6.6,.6,.6);
    // the spa: the whirlpool at the glass, the sauna, the table
    put('dnTub',5.3,-10.05,0);blk(5.3,-10.05,3,3.75);use('dntub','The whirlpool',5.3,-10.6,5.3,-7.75,2.9,2.9,1.2);put('dnSauna',10.75,-11.9);blk(10.75,-11.95,2.75,2.1);use('dnsauna','The sauna',10.75,-11.9,10.75,-10.4,2.6,1.9,2.3);put('dnMassage',10.4,-7.2,E);blk(10.4,-7.2,2.5,.9);use('dnmassage','The massage table',10.4,-7.2,10.4,-6.1,2.3,.8,1);
    pot(2.65,-12.3);pot(8.6,-12.4,'fern');pot(2.5,-5.0,'calathea',.25);V.towel(12.2,-9.4,'w');wall('mlHomeShelf',2,-7.0,'e',2.45,.5);put('rtable2',8.85,-8.9,0,0,{h:.46});put('candles',8.85,-8.9,0,.46);blk(8.85,-8.9,.6,.6);for(const [q,h] of [[-.45,2.0],[.25,1.85]])put('mlPend1',8.7+q,-8.9,0,h);wall('mlBench',4.5,-4.4,'n',1.8,.5).use('mlsit','Bench',0,.25,0,1.1,[-.9,0,.9,.5],0,.7);
    // the lounge
    put('dnSofa',-1.2,1.2);blk(-1.2,1.25,4.5,1.55);use('nap','Curved sofa',-1.2,1.3,-1.2,2.75,4.4,1.5,1);put('dnCtable',-1.5,3.55);blk(-1.3,3.5,1.9,1.3);put('xRug',-1.2,3.1);put('lounge',2.6,3.4,-E);blk(2.6,3.4,1,1);use('hwait','Lounge chair',2.6,3.4,2.5,4.5,1,1,1);wall('mcab',-6.3,4.2,'e',2.4,.5);art('mlArt2',-6.3,4.2,'e',1.35);pot(5.7,5.4);pot(-5.7,-.35,'pplant1');use('mlview','The rail',-1.5,-.8,-1.9,-.15,3,.3,1.2);art('mlArt3',9.4,-4.4,'s',1.3);
    // his office: the desk to the view, the wall of sneakers, a chesterfield
    put('unPdesk',12.2,2.3,PI);blk(12.2,2.3,2.3,1.2);put('dnRug',12.2,2.2,0,0,{w:5});for(const q of [-.72,.72])put('mlPend1',12.2+q,2.3,0,2.05);put('xOChair',12.2,3.4,PI);put('xDChair',11.6,1.1);put('xDChair',12.9,1.1);use('pc','His desk',12.2,2.3,13.9,3.5,2.2,1.1,1.2);for(const x of [8.7,11.4])wall('mlShoes',x,-2.6,'s',2.6,.45);use('dnsneaker','The sneaker wall',10.2,-2.4,10.2,-1.2,5,.5,2.2);
    put('unChester',17.2,-1.2,-E);blk(17.2,-1.2,1,2.15);use('nap','Leather sofa',17.2,-1.2,16,-1.2,.9,2,1);wall('scTrophy',6.3,4.3,'e',2,.5).use('sctrophy2','Plaques',0,.25,0,1.4,[-1,0,1,.5],0,2.1);pot(17.3,5.3);art('mlArt4',14.6,-2.6,'s',1.35);
    for(const z of [2.3,3.6])wall('xBooks',18,z,'w',1.24,.42);put('xArm',8.1,5.0,PI-.45);put('xArm',9.9,5.0,PI+.45);blk(8.1,5,.9,.9);blk(9.9,5,.9,.9);put('stable',9,5.2);use('mlread','Armchair at the window',8.1,5,8.3,3.9,.9,.9,1);put('mtable2',15.9,-1.2,E,0,{w:.9});
    // the wine room and the stair to the roof
    for(let i=0;i<4;i++)wall('mkWine',18,-11.6+i*.56,'w',.5,.6);{const s=V.set(18,-7.4,'w');s.p('dshelf',0,.25,E);s.b(-.7,0,.7,.5);};use('dnwine','The wine wall',17.7,-10.8,16.5,-10.8,.6,2.2,2);put('rtable1',16.2,-5.2);blk(16.2,-5.2,1,1);put('goblets',16.2,-5.2,0,.76);for(const [a,b,y] of [[-.8,0,E],[.8,0,-E]])put('xDChair',16.2+a,-5.2+b,y);use('hwait','Tasting table',16.2,-5.2,16.2,-4.1,1.9,1,1.1);
    // the front terrace: sofas, a long table, planters
    put('sofa3',-10,9.2,PI);blk(-10,9.2,2.7,1.05);put('mtable2',-10,8,0,0,{w:1.1});blk(-10,8,1.1,.7);use('nap','Terrace sofa',-10,9.2,-8.2,8.6,2.6,1,1);put('xDTable',9.5,10.6);blk(9.5,10.6,3.1,2.1);for(const q of [-.8,0,.8])for(const s of [-1,1])put('xDChair',9.5+q,10.6+s*.78,s<0?0:PI);use('dndine','Terrace table',9.5,10.6,9.5,8.9,3,1.9,1);
    for(const x of [-16.8,-4.2,4.2,16.8])pot(x,14.5,'planter',.32);use('dnview','The view to the city',0,14.9,0,14.3,5,.6,1.2);}
  // ============================================================ the roof: the court (its floor, hoops and nets are the dion_court model) and the bar
  const R0=[r('court','The court',-20.2,-14.2,12.2,7.6,'roofdeck',W,{deck:true,edge:'none',ceil:false,lamp:false}),r('court2','The court',12.2,6,18.8,7.6,'roofdeck',W,{deck:true,edge:'none',ceil:false,lamp:false,g:'c2'}),
    r('bar','The roof bar',12.2,-4.8,18,6,'walnut','#3a332d',{g:'rb',lamp:12}),r('barb','The roof bar',14.1,-10.9,18,-4.8,'walnut','#3a332d',{g:'rb',lamp:8}),r('barc','The roof bar',12.2,-13,18,-10.9,'walnut','#3a332d',{g:'rb',lamp:false}),r('void','Stair',12.2,-10.9,14.1,-4.8,'walnut','#3a332d',{void:'rb'})];
  R0[0].g=R0[1].g='court';const ro=[],rd=[['W',1.2,2.2],['S',15.6,2]];
  {const {put,blk,use,wall,pot}=kit(R);put('dnBar',16.9,1.4,-E);blk(16.95,1.4,1.95,4.55);use('dnbar','The bar',16.6,1.4,15.1,1.4,1.9,4.4,1.3);for(const z of [-.3,.7,1.7,2.7]){put('xStool',15.35,z,E);}
    put('sofa3',16.0,-12.3);blk(16,-12.3,2.7,1.05);use('nap','Bar sofa',16,-12.3,16,-11.2,2.6,1,1);put('mtable2',16,-10.6,0,0,{w:1});wall('scBallrack',12.2+.1,-3.4,'e',1.25,.5);put('unFoos',16.6,-7.4);blk(16.6,-7.4,.95,1.6);use('unfoos','Table football',16.6,-7.4,15.4,-7.4,.9,1.5,1);pot(17.4,5.4,'fern');
    use('dncourt','The rooftop court',-4.6,-3.4,-4.6,.4,9,5,.4);for(const x of [-13,-4.6,3.8]){blk(x,6.9,2.9,.6);}use('mlsit','Courtside bench',-4.6,6.9,-4.6,6,2.8,.5,.7);use('dnview','The view from the top',-16,7.3,-16,6.9,4,.5,1.2);}
  const st=[{x:-3.72,z:11.3,dir:'n',w:1.5,to:1,steps:24,run:.28,rail:'r',tread:'floor:walnut'},{x:-5.5,z:-1.72,dir:'e',w:1.45,to:2,steps:22,run:.28,rail:'r',tread:'floor:walnut'},{x:13.15,z:-4.9,dir:'n',w:1.5,to:3,steps:22,run:.27,rail:'r',tread:'floor:walnut'}];
  const heads=[[],[[-3.72,4.5,1.6]],[[.7,-1.72,1.4]],[[13.15,-10.9,1.6]]];   // where a flight comes up through a rail
  const lost=[],F=[[G,g,go,gd,[st[0]]],[U,u,uo,ud,[st[1]]],[V,v,vo,vd,[st[2]]],[R,R0,ro,rd,[]]].map(([f,rooms,op,doors,stairs],i)=>{const q=walls(rooms,op);lost.push(...q.lost);const ws=facade(i,rooms,q.walls,doors);for(const d of doors)if(!d.used)lost.push(d);
    for(const [x,z,w] of heads[i]){const h=ws.find(k=>k.rail&&(Math.abs(k.a[1]-k.b[1])<.01?Math.abs(k.a[1]-z)<.02&&x>k.a[0]&&x<k.b[0]:Math.abs(k.a[0]-x)<.02&&z>k.a[1]&&z<k.b[1]));if(!h){lost.push(['rail',x,z,w]);continue;}const L=Math.abs(h.b[0]-h.a[0])+Math.abs(h.b[1]-h.a[1]),at=Math.abs(h.a[1]-h.b[1])<.01?x-h.a[0]:z-h.a[1];
      const s0=Math.max(0,at-w/2),s1=Math.min(L,at+w/2);h.open=[{at:(s0+s1)/2,w:s1-s0}];}
    return {y:LEVEL[i],h:[H0,H1,H2,H3][i],rooms,walls:ws,stairs,items:f.items,blocks:f.blocks,uses:f.uses,rods:f.rods||[]};});
  return turn({name:'dion',title:"Dion's mansion",cell:.25,floors:F,lost,spawn:[0,11.4,0],door:[0,12.9,0,0,-1.1],bed:[-14.4,-3,2,0,1.6,[3.6,2.6,1.4]],spots:{butler:[-8.9,-7.4,0],bar:[15.1,1.4,3],hoopA:[-4.6-12.425,-3.4,3],hoopB:[-4.6+12.425,-3.4,3],court:[-4.6,-3.4,3]}});}
