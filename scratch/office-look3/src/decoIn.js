// Inside the Flamingo on Ocean Drive, Empire Beach: the terrazzo lobby with its desk and its own flamingos, the Pink Room (a bar and a piano), the breakfast
// room, and upstairs a corridor of rooms, one of them his for the night. Outside: tools/city/deco.py; furniture: tools/interiors/deco_in.py (fd…). What
// happens here: beachPlay.js desk(). The front is +z. Checked by test-venues.mjs, played by test-beach.mjs.
import {walls} from './neighborPlans.js';import {ClubFloor} from './clubIn.js';import {kit} from './dionIn.js';
const PI=Math.PI,E=PI/2;
export function flamingoPlan(){const H=3.86,U2=4.2,HU=2.95,X=14,Z=11,B=7.75,W='#f3dcd2',MINT='#cfe3d8',o={trim:'#fbf6ec',crown:'#fbf6ec',door:'#e9e2d2'},r=(id,name,x0,z0,x1,z1,floor,wall,e={})=>({id,name,x0,z0,x1,z1,floor,wall,...o,...e}),fr=(fill,rail,e={})=>({style:'frames',fill,rail,step:1.5,...e});
  const st={x:-5.4,z:-4.6,dir:'n',w:1.4,to:1,steps:20,run:.25,rail:'r',tread:'floor:terrazzo'},v0=st.z-20*.25-.05,v1=st.z-1.15,sx0=st.x-.8,sx1=st.x+.8;
  // ============================================================ the ground floor
  const g=[r('lobby','The Flamingo',-B,-3.6,B,Z,'terrazzo',W,{lamp:26,lampColor:0xffdcc4,band:{floor:'blackmarble',w:.28,in:.5},coffer:'#fbf6ec',finish:fr('#f1d5ca','#fbf6ec')}),
      r('cafe','The breakfast room',-X,-3.6,-B,Z,'terrazzo',MINT,{lamp:22,coffer:'#fbf6ec',finish:fr('#c9dfd3','#fbf6ec')}),r('pink','The Pink Room',B,-3.6,X,Z,'herring','#9b3f4f',{lamp:16,lampColor:0xff9fa8,trim:'#2a1b17',crown:'#2a1b17',coffer:'#5a2030',finish:fr('#a4465a','#2a1b17')}),
      r('stairs','The stair hall',-6.4,-Z,-1.2,-3.6,'terrazzo',W,{lamp:12,finish:fr('#f1d5ca','#fbf6ec')}),r('kit','The kitchen',-X,-Z,-6.4,-3.6,'publictile','#e8ebe8',{lamp:18,trim:'#eef0ec',crown:false}),r('back','The office',-1.2,-Z,4.4,-3.6,'oak','#d9cdb8',{lamp:12,crown:false}),
      r('wc1','Gentlemen',4.4,-Z,9.2,-3.6,'publictile','#bcd6cf',{lamp:12,crown:false}),r('wc2','Ladies',9.2,-Z,X,-3.6,'publictile','#eccac4',{lamp:12,crown:false})],
    go=[['D',0,Z,2.3],['a',-B,5.2,2.4],['a',B,5.2,2.4],['a',-4.3,-3.6,3.6],['d',-9.6,-3.6,1.05],['d',3.6,-3.6,.95],['d',5.4,-3.6,.95],['d',11.6,-3.6,.95]];
  for(const k of [0,1,2])for(const q of [-1,1])go.push(['w',q*(1.7+3.033*(k+.5)),Z,2.3,.56,3.3]);
  const G=new ClubFloor(g);{const {put,blk,use,wall,art,pot}=kit(G);
    // the desk faces the doors, the key rack behind it on the back wall
    put('fdDesk',1.6,-1.1,0);blk(1.6,-1.1,3.7,.95);use('fldesk','The front desk',1.6,-1.1,1.6,.2,3.6,.95,1.5);G.set(1.6,-3.6,'s').p('fdKeys',0,.16);blk(1.6,-3.38,3.3,.35);
    put('fdRug',0,5.4);put('fdBird',0,5.4);blk(0,5.4,1.75,1.75);use('flbird','The two flamingos',0,5.4,1.35,6.6,1.7,1.7,2.1);
    put('fdSofa',-3.75,4.0,E*.0+PI);put('fdSofa',3.75,4.0,PI);for(const q of [-1,1]){blk(q*3.75,4.0,2.9,1.05);put('fdTable',q*3.75,2.55);blk(q*3.75,2.55,1,1);put('fdChair',q*3.1,1.2,q*.2);blk(q*3.1,1.2,.8,.8);}
    use('flsit','A velvet sofa',-3.75,4,-3.75,3.25,2.8,.9,.95);
    for(const q of [-1,1]){put('fdTorch',q*7.3,-.4);blk(q*7.3,-.4,.42,.42);put('fdTorch',q*7.3,10.4);blk(q*7.3,10.4,.42,.42);pot(q*1.95,10.35,'pplant2',.32);}
    art('fdFan',-1.75,-3.6,'s',1.75);art('unPaint2',-B,1.0,'e',1.5);art('unPaint3',B,1.0,'w',1.5);art('unPaint1',-B,8.9,'e',1.5);art('unPaint4',B,8.9,'w',1.5);put('fdChand',0,5.4,0,H-1.15);put('fdChand',1.6,0,0,H-1.15);
    // the breakfast room: tables for four, the buffet along the kitchen wall
    for(const [x,z] of [[-12.45,8.9],[-9.15,8.9],[-12.45,5.5],[-12.45,2.1],[-9.15,1.6]]){put('xRugO',x,z);put('rtable1',x,z);put('cvase1',x,z,0,.76);for(const [a,b,y] of [[0,-.8,0],[0,.8,PI],[-.8,0,E],[.8,0,-E]])put('fdChair',x+a*1.12,z+b*1.12,y+PI*0,0);blk(x,z,2.3,2.3);}
    use('flbreak','A table by the window',-9.15,8.9,-10.75,8.9,2.2,2.2,1.1);G.set(-12,-3.6,'s').p('hsServe',0,.6,0,0,{w:3.4});blk(-12,-3.0,3.5,1);use('flbuffet','The buffet',-12,-3.05,-12,-1.95,3.4,.9,1.4);art('fdFan',-X,3.6,'e',1.7);art('unPaint4',-X,7.0,'e',1.5);pot(-8.35,-3.0);pot(-13.45,10.45);
    // the Pink Room: the bar down the east wall, the piano by the window, sofas in the curve
    put('fdBar',11.9,2.2,-E);blk(11.9,2.2,.95,4.95);G.set(X,2.2,'w').p('fdBackbar',0,.27);blk(X-.3,2.2,.62,4.6);use('flbar','The Pink Room bar',11.9,2.2,10.4,2.2,.9,4.8,1.3);for(const z of [.4,1.6,2.8,4.0]){put('fdStool',11.0,z,E);blk(11.0,z,.36,.36);}
    put('xPiano',9.7,9.0,PI*.75);blk(9.7,9.0,1.75,1.75);use('scpiano','The piano',9.7,9.0,8.45,7.7,1.7,1.7,1.2);put('fdSofa',9.5,-1.6,.0);blk(9.5,-1.75,2.9,1.05);put('fdTable',9.5,-.2);blk(9.5,-.2,1,1);use('flsit','A sofa in the dark',9.5,-1.7,8.5,-.7,2.8,.9,.95);
    put('fdTorch',13.5,10.45);blk(13.5,10.45,.42,.42);put('fdTorch',13.5,-3.05);blk(13.5,-3.05,.42,.42);art('fdFan',B,2.0,'e',1.7);art('unPaint3',X,8.2,'w',1.5);
    // the stairs, the office, the washrooms, the kitchen
    art('unPaint1',-1.2,-7,'w',1.5);pot(-1.75,-10.4);put('fdTorch',-1.7,-4.2);blk(-1.7,-4.2,.42,.42);G.desk(1.4,-Z,'s');wall('pdFiles',-1.2,-6.2,'e',1,.65);G.books(4.4,-7.4,'w',1);
    for(const [x0,x1,k] of [[4.4,9.2,0],[9.2,X,1]]){for(const z of [-10.2,-8.7,-7.2])G.toilet(x0,z,'e');G.sink(x1,-9.4,'w',true);G.sink(x1,-7.2,'w',true);G.towel(x1,-5.5,'w');pot(x1-.6,-4.2,'pplant2',.3);}
    G.kitchen(-10.2,-Z,'s','pfbschdop',{style:'k'});put('mkIsland',-10.4,-7.2);blk(-10.4,-7.2,3.1,1.2);}
  // ============================================================ upstairs: the corridor, the landing, five rooms
  const c0=-1.1,c1=1.1,CAR='carpet',cw='#f3ded6',tl=(k)=>({lamp:7,trim:'#fbf6ec',crown:false}),
    u=[r('corr','The corridor',-X,c0,X,c1,CAR,cw,{g:'up',lamp:17,lampColor:0xffdcc4}),r('r1','Room 201',-4.6,c1,4.6,Z,'oak','#e9d6e4',{lamp:15}),r('r2','Room 202',-X,c1,-4.6,Z,'oak','#cfe3d8',{lamp:15}),r('r3','Room 203',4.6,c1,X,Z,'oak','#f4d9c4',{lamp:15}),r('r4','Room 204',-X,-Z,-7.4,c0,'oak','#d3dfe8',{lamp:13}),r('r5','Room 205',3.2,-Z,X,c0,'oak','#efe0b9',{lamp:13}),
      r('la','The landing',sx1,-Z,-1.6,c0,'terrazzo',cw,{g:'up',lamp:10}),r('lb','The landing',-7.4,-Z,sx1,v0,'terrazzo',cw,{g:'up',lamp:false}),r('lc','The landing',-7.4,v1,sx1,c0,'terrazzo',cw,{g:'up',lamp:false}),r('ld','The landing',-7.4,v0,sx0,v1,'terrazzo',cw,{g:'up',lamp:false}),r('sv','Stair',sx0,v0,sx1,v1,'terrazzo',cw,{void:'up',top:true,crown:false}),r('lin','The linen room',-1.6,-Z,3.2,c0,'publictile','#e8ebe8',{lamp:9,crown:false})];
  // a bath in the corner of each: cut out of the room it belongs to
  const bath=(id,x0,z0,x1,z1,wall='#bcd6cf')=>u.push(r('b'+id,'Bathroom',x0,z0,x1,z1,'publictile',wall,tl()));
  const cut=(id,x0,z0,x1,z1,parts)=>{const i=u.findIndex(q=>q.id===id),q=u[i];u.splice(i,1,...parts.map((p,k)=>({...q,id:k?id+k:id,g:id,lamp:k?false:q.lamp,x0:p[0],z0:p[1],x1:p[2],z1:p[3]})));bath(id,x0,z0,x1,z1);};
  cut('r1',1.7,c1,4.6,4.3,[[-4.6,4.3,4.6,Z],[-4.6,c1,1.7,4.3]]);cut('r2',-X,c1,-11,4.3,[[-X,4.3,-4.6,Z],[-11,c1,-4.6,4.3]]);cut('r3',11,c1,X,4.3,[[4.6,4.3,X,Z],[4.6,c1,11,4.3]]);cut('r4',-X,-4.2,-11,c0,[[-X,-Z,-7.4,-4.2],[-11,-4.2,-7.4,c0]]);cut('r5',11,-4.2,X,c0,[[3.2,-Z,X,-4.2],[3.2,-4.2,11,c0]]);
  const uo=[['d',-1.4,c1,1],['d',-6.2,c1,1],['d',6.2,c1,1],['d',-8.4,c0,1],['d',5.0,c0,1],['d',.8,c0,1],['d',1.7,2.0,.85],['d',-11,2.0,.85],['d',11,2.0,.85],['d',-11,-2.0,.85],['d',11,-2.0,.85],['w',-X,0,1.2,.95,2.62],['w',X,0,1.2,.95,2.62]];
  for(const x of [2.8,6,9.2])for(const q of [-1,1])uo.push(['w',q*x,Z,2.4,.95,2.62]);for(const q of [-1,1]){uo.push(['w',q*X,7.4,1.4,.95,2.62],['w',q*X,-7.4,1.4,.95,2.62]);for(const x of [5.6,9.6])if(q>0||x>8)uo.push(['w',q*x,-Z,1.2,.95,2.62]);}
  const F=new ClubFloor(u);{const {put,blk,use,wall,art,pot}=kit(F);
    // a bed by the wall with its two tables; f: the wall its head is on
    const T={n:PI,s:0,e:E,w:-E},bed=(x,z,f)=>{const s=F.set(x,z,f);s.p('fdBed',0,1.12,0);s.b(-.95,0,.95,2.2);for(const q of [-1,1]){s.p('fdNight',q*1.3,.24);s.b(q*1.05,0,q*1.58,.48);}return s;},
      suite=(id,{b,d,w,c,t,rug})=>{const s=bed(...b);s.use('flbed'+(id==='r1'?'':'x'),id==='r1'?'Your bed':'A made bed',0,1.1,1.35,1.6,[-.9,0,.9,2.1],0,.9);wall('fdDresser',...d,1.5,.75);wall('fdWardrobe',...w,1.34,.62);if(c){put('fdChair',c[0],c[1],c[2]);blk(c[0],c[1],.8,.8);}if(t){put('fdTable',...t);blk(t[0],t[1],1,1);}if(rug)put('fdRug',...rug);};
    suite('r1',{b:[-4.6,7.2,'e'],d:[4.6,8.6,'w'],w:[4.6,5.6,'w'],c:[-1.9,10.2,PI*.9],t:[-.6,9.9],rug:[.3,7.2]});{put('fdChair',.7,10.2,-PI*.9);blk(.7,10.2,.8,.8);use('flview','The window on the ocean',-.6,10.3,-.6,8.9,2.4,.8,1.2);F.uses.push({use:'fldress',label:'The dressing table',x:4.2,z:8.6,go:[3.0,8.6],box:[3.85,0,7.9,4.6,1.6,9.3]});}
    suite('r2',{b:[-4.6,8.0,'w'],d:[-X,9.6,'e'],w:[-X,5.4,'e'],c:[-9.8,9.9,PI],rug:[-9,7.4]});suite('r3',{b:[4.6,8.0,'e'],d:[X,9.6,'w'],w:[X,5.4,'w'],c:[9.8,9.9,PI],rug:[9,7.4]});suite('r4',{b:[-7.4,-8.2,'w'],d:[-X,-9.6,'e'],w:[-X,-5.2,'e'],rug:[-10.8,-7.6]});suite('r5',{b:[3.2,-8,'e'],d:[X,-9.6,'w'],w:[X,-5.2,'w'],c:[9.4,-9.9,0],rug:[8.2,-7.4]});
    // the baths: a tub under the wall, basin, toilet
    for(const [x0,x1,z0,z1,q] of [[1.7,4.6,c1,4.3,1],[-X,-11,c1,4.3,-1],[11,X,c1,4.3,1],[-X,-11,-4.2,c0,-1],[11,X,-4.2,c0,1]]){const far=z0>0?z1:z0,ff=z0>0?'n':'s',nr=z0>0?z0:z1;F.tub((x0+x1)/2+q*.3,far,ff);F.toilet(q>0?x1:x0,z0>0?2.2:-2.2,q>0?'w':'e');F.sink(q>0?x1-.6:x0+.6,nr,z0>0?'s':'n');}
    art('fdFan',0,c1,'n',1.25);for(const x of [-9.6,9.6]){art('unPaint'+(x<0?2:3),x,c1,'n',1.1);}for(const [x,z,f] of [[-12.4,c0,'s'],[2.4,c0,'s'],[12,c0,'s']])art('unPaint1',x,z,f,1.1);wall('console',-10.6,c0,'s',1.3,.45);
    F.set(-1.6,-7,'w').p('unPaint4',0,.05,0,1.1);put('fdTorch',-2.0,-10.5);blk(-2,-10.5,.42,.42);put('fdChair',-3.2,-10.35,.15);blk(-3.2,-10.35,.8,.8);
    for(const x of [-.55,1.3])wall('shelves3',x,-Z,'s',1.1,.55);wall('unWash',3.2,-3.4,'w',.7,.78);wall('unWash',3.2,-4.2,'w',.7,.78);}
  const mk=(R,op,Fl,h,y,s=[])=>{const {walls:w,lost}=walls(R,op);for(const q of w)for(const k of q.open||[])if(k.kind==='pass'&&y===0)k.h=3.1;return [{y,h,rooms:R,walls:w,stairs:s,items:Fl.items,blocks:Fl.blocks,uses:Fl.uses},lost];},[f0,l0]=mk(g,go,G,H,0,[st]),[f1,l1]=mk(u,uo,F,HU,U2);
  return {cell:.25,floors:[f0,f1],lost:[...l0,...l1],name:'flamingo',title:'The Flamingo',spawn:[0,9.6,0],door:[0,10.9,0,0,-.9],rail:'#d9c9a8'};}
