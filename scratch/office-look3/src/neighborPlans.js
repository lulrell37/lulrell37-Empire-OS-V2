// The insides of the neighbours' houses (owner, 2026-12-21: "in sims you knock but you can go in anyones house"): a floor plan for each of
// the nine designs (houses.js DESIGNS), furnished. Pure data and maths, no three.js, so test-neighbor-plans.mjs proves in a second that
// every room, bed, toilet and stove can be walked to. Metres; the origin is the house's centre; the street is to the south (+z).
// Rooms are listed, the walls are worked out from them (walls()): every edge of a room is a wall, shared edges are one wall, rooms of the
// same `g` (group) are one open space. Openings: [kind, x, z, width]: d door, D front door, a arch, p wide opening, w window (sill, head).
const PI=Math.PI,S=0,N=PI,E=PI/2,W=-PI/2;const FACE={s:S,n:N,e:E,w:W};
const r3=v=>Math.round(v*1000)/1000;
export function walls(rooms,opens){const out=[],at=(x,z)=>rooms.find(r=>x>r.x0&&x<r.x1&&z>r.z0&&z<r.z1);
  for(const ax of ['x','z']){const lines=new Map();const [a0,a1,b0,b1]=ax==='x'?['x0','x1','z0','z1']:['z0','z1','x0','x1'];   // ax x: walls that run along z at a fixed x
    for(const r of rooms)for(const k of [a0,a1])(lines.get(r[k])||lines.set(r[k],new Set()).get(r[k])).add(r[b0]).add(r[b1]);
    for(const [c,set] of lines){for(const r of rooms)if(r[a0]<c&&r[a1]>c)continue;const cuts=[...set].sort((p,q)=>p-q);let cur=null;
      for(let i=0;i<cuts.length-1;i++){const m=(cuts[i]+cuts[i+1])/2,A=ax==='x'?at(c-.02,m):at(m,c-.02),B=ax==='x'?at(c+.02,m):at(m,c+.02);
        const same=A===B||(A&&B&&A.g&&A.g===B.g),kind=same?null:(A&&A.void&&B&&!B.void&&B.g===A.void)||(B&&B.void&&A&&!A.void&&A.g===B.void)?'rail':'wall';
        const nm=q=>!q?'':q.g&&!q.void?q.g+q.wall+q.floor:q.id,key=kind&&kind+'|'+nm(A)+'|'+nm(B);if(cur&&cur.key===key&&key){cur.b=cuts[i+1];continue;}
        if(cur&&cur.key)out.push(cur);cur={key,kind,ax,c,a:cuts[i],b:cuts[i+1],ext:!A||!B};}
      if(cur&&cur.key)out.push(cur);}}
  const res=out.map(w=>({a:w.ax==='x'?[w.c,w.a]:[w.a,w.c],b:w.ax==='x'?[w.c,w.b]:[w.b,w.c],ext:w.ext,...(w.kind==='rail'?{rail:true}:{t:w.ext?.24:.13,open:[]}),_:w}));
  const lost=[];for(const [k,x,z,w,sill,head] of opens){const hit=res.find(q=>!q.rail&&(q._.ax==='x'?Math.abs(q._.c-x)<.02&&z>q._.a+w/2-.01&&z<q._.b-w/2+.01:Math.abs(q._.c-z)<.02&&x>q._.a+w/2-.01&&x<q._.b-w/2+.01));
    if(!hit){lost.push([k,x,z,w]);continue;}const at2=r3((hit._.ax==='x'?z:x)-hit._.a);
    hit.open.push(k==='w'?{at:at2,w,kind:'window',sill:sill??.75,h:head??2.35}:k==='a'?{at:at2,w,kind:'arch',h:2.5}:k==='p'?{at:at2,w,kind:'pass',h:2.55}:{at:at2,w,kind:'door',h:k==='D'?2.2:2.08,color:k==='D'?'#3a2a20':undefined,ajar:k==='D'?0:12});}
  for(const q of res)delete q._;return {walls:res,lost};}

// ---- furniture. A set is laid out against a wall: (x,z) = the point on the wall, face = the way it looks into the room (n/s/e/w).
// Local: lx along the wall (to the right when you stand facing the wall's front… its own +x), lz out from the wall.
export class Floor{constructor(i,[hx,z0,z1]){this.ext=[hx,z0,z1];this.i=i;this.items=[];this.blocks=[];this.uses=[];this.keep=[];}
  put(key,x,z,yaw=0,y=0,fit){this.items.push({key,x:r3(x),z:r3(z),yaw,y,fit});}
  block(x0,z0,x1,z1){this.blocks.push([Math.min(x0,x1),Math.min(z0,z1),Math.max(x0,x1),Math.max(z0,z1)]);}
  off(x,z,face){const [hx,z0,z1]=this.ext,out=face==='e'||face==='w'?Math.abs(Math.abs(x)-hx)<.01:Math.abs(z-z0)<.01||Math.abs(z-z1)<.01,o=out?.13:.075;return [x+(face==='e'?o:face==='w'?-o:0),z+(face==='s'?o:face==='n'?-o:0)];}
  set(x,z,face){[x,z]=this.off(x,z,face);const t=FACE[face],c=Math.round(Math.cos(t)),s=Math.round(Math.sin(t)),P=(a,b)=>[x+a*c+b*s,z-a*s+b*c],F=this;
    return {p:(key,a,b,turn=0,y=0,fit)=>{const [u,v]=P(a,b);F.put(key,u,v,t+turn,y,fit);},b:(a0,b0,a1,b1)=>{const [u,v]=P(a0,b0),[q,w]=P(a1,b1);F.block(u,v,q,w);},
      use:(use,label,a,b,ga,gb,[a0,b0,a1,b1],y0,y1)=>{const [u,v]=P(a,b),[gx,gz]=P(ga,gb),[p,q]=P(a0,b0),[r,o]=P(a1,b1);
        F.uses.push({use,label,x:r3(u),z:r3(v),go:[r3(gx),r3(gz)],box:[Math.min(p,r),y0,Math.min(q,o),Math.max(p,r),y1,Math.max(q,o)]});}};}
  // -- the sets
  bed(x,z,f,{k='bedQ',light='alamp',rug=true,side=0}={}){const s=this.set(x,z,f),w=k==='bedK'?1.25:1.05,n=w+.36;s.p(k,0,1.38);const qs=side?[side]:[-1,1];for(const q of qs){s.p('night',q*n,.32);s.p(light,q*n,.3,0,.58);}s.p('aclock',(side||1)*(n-.15),.4,0,.58);
    if(rug)s.p(side?'xRugO':'xRug',0,2.1,0);for(const q of qs)s.b(q*w,0,q*(n+.28),.55);s.b(-w,0,w,2.62);if(!this.bedAt||k==='bedK')this.bedAt={f:this.i,p:[...this.pt(x,z,f,0,1.38)],go:[[w+.45,1.7],[-w-.45,1.7],[0,3.05],[w*.7,3.05],[-w*.7,3.05]].map(q=>this.pt(x,z,f,...q))};}
  pt(x,z,f,a,b){[x,z]=this.off(x,z,f);const t=FACE[f],c=Math.round(Math.cos(t)),s=Math.round(Math.sin(t));return [r3(x+a*c+b*s),r3(z-a*s+b*c)];}
  crib(x,z,f){const s=this.set(x,z,f);s.p('crib',0,.5);s.b(-.8,0,.8,.95);s.p('basket',1.4,.5,0,0,{w:.6});}
  dresser(x,z,f,art='hframe2'){const s=this.set(x,z,f);s.p('dresser',0,.3);s.b(-.78,0,.78,.6);s.p('cvase3',-.55,.3,0,.82);s.p('sframe2',.5,.3,.2,.82);if(art)s.p(art,0,.05,0,1.35);}
  closet(x,z,f,w=1.8){const s=this.set(x,z,f);s.p('wardrobe',0,.33,0,0,{w});s.b(-w/2,0,w/2,.66);}
  // TV wall and the sofa that faces it, d metres away (its back)
  tv(x,z,f,{d=4.1,sofa='xSect',tb='mtable2',chairs=true,fire=false}={}){const s=this.set(x,z,f),deep=sofa==='xSect'?1.66:.95,hw=sofa==='xSect'?1.52:1.32,sz=d-deep/2;
    if(fire){s.p('xFire',0,.43);s.b(-1.42,0,1.42,.88);s.p('xTV',0,.12,0,1.42);}else{s.p('mcab',0,.28);s.b(-1.22,0,1.22,.56);s.p('xTV',0,.09,0,.95);s.p('xBar',0,.28,0,.67);s.p('ebooks',-.95,.28,0,.67);s.p('cvase4',1,.28,0,.67);}
    s.p('xRug',0,sz-1.35);s.p(sofa,0,sz,PI);s.b(-hw,sz-deep/2,hw,sz+deep/2);const tz=sz-deep/2-.95;s.p(tb,0,tz,0,0,{w:1.05});s.b(-.5,tz-.42,.5,tz+.42);s.p('bowl',.1,tz,0,.33);
    s.p('stable',hw+.28,sz+.1);s.p('alamp',hw+.28,sz+.1,PI,.7);
    if(chairs)for(const q of [-1])s.p('xArm',q*(hw+.35),sz-deep/2-.75,-q*E*.8);if(chairs)s.b(-hw-.85,sz-deep/2-1.2,-hw+.1,sz-deep/2-.3);
    s.use('tv','TV',0,.3,0,1.15,[-1,0,1,.6],0,2.1);s.use('nap','Couch',0,sz,0,sz-deep/2-.32,[-hw,sz-deep/2,hw,sz+deep/2],0,1);}
  dining(x,z,along='x',{pend=true,n=3}={}){const t=along==='x'?0:E,q=(a,b)=>along==='x'?[x+a,z+b]:[x+b,z-a];this.put('xRug',x,z,t);this.put('xDTable',x,z,t);
    const xs=n===3?[-.78,0,.78]:[-.5,.5];for(const a of xs)for(const k of [-1,1]){const [u,v]=q(a,k*.78);this.put('xDChair',u,v,t+(k<0?S:N));}
    for(const k of [-1,1]){const [u,v]=q(k*1.42,0);this.put('xDChair',u,v,t+(k<0?E:W));}
    const [a0,b0]=q(-1.55,-.95),[a1,b1]=q(1.55,.95);this.block(a0,b0,a1,b1);this.put('cvase4',x,z,0,.77);if(pend)for(const k of [-.55,.55]){const [u,v]=q(k,0);this.put('xPend',u,v,0,1.9);}}
  nook(x,z,{t='rtable1'}={}){this.put('xRugO',x,z);this.put(t,x,z);for(const [a,b,y] of [[0,-.82,S],[0,.82,N],[-.82,0,E],[.82,0,W]])this.put('xDChair',x+a,z+b,y);this.put('cvase1',x,z,0,.76);this.put('xPend',x,z,0,1.9);this.block(x-1,z-1,x+1,z+1);}
  // a run of kitchen along a wall, starting at its left end; mod: k modern (walnut, uppers), c classic. list = cabinet letters
  kitchen(x,z,f,list,{style='k'}={}){const s=this.set(x,z,f),M=style==='k';const D={b:[M?'mkBase':'xBase',.6],d:[M?'mkDrw':'xDrw',.6],s:[M?'mkSink':'xSink',.9],h:['mkDish',.6],c:M?['mkCook',.9]:['xRange',.76],f:M?['mkFridge',.9]:['xFridge',.9],p:M?['mkPantry',.6]:['xPantry',.6],o:['mkOven',.6]};
    const L=[...list].reduce((t,q)=>t+D[q][1],0);let a=-L/2;s.b(-L/2,0,L/2,.68);const ups=M?{b:'mkUp60',d:'mkUp60',h:'mkUp60'}:{};
    for(const q of list){const [k,w]=D[q],m=a+w/2;s.p(k,m,k==='xRange'?.345:.325);if(ups[q])s.p(ups[q],m,.19,0,1.45);if(q==='c'&&M)s.p('mkHood',m,.19,0,1.45);
      if(q==='s')s.use('sink','Kitchen sink',m,.33,m,1.15,[m-.45,0,m+.45,.68],0,1.3);if(q==='c')s.use('stove','Stove',m,.33,m,1.15,[m-.42,0,m+.42,.7],0,1.4);if(q==='f')s.use('fridge','Fridge',m,.33,m,1.2,[m-.45,0,m+.45,.7],0,2.2);a+=w;}}
  island(x,z,f,{k='xIsland',stools=3}={}){const s=this.set(x,z,f),hw=k==='mkIsland'?1.5:1.2;s.p(k,0,0,PI);s.b(-hw,-.56,hw,.98);for(let i=0;i<stools;i++)s.p('xStool',(i-(stools-1)/2)*.68,.74,PI);s.p('bowl',-.5,0,0,.92);for(const q of [-.55,.55])s.p('xPend',q,0,0,1.9);}
  // bathroom pieces, each on its own wall point
  toilet(x,z,f){const s=this.set(x,z,f);s.p('xToilet',0,.37);s.b(-.24,0,.24,.75);s.use('toilet','Toilet',0,.4,0,1.15,[-.3,0,.3,.8],0,1);}
  sink(x,z,f,two=false){const s=this.set(x,z,f),w=two?.76:.41;s.p(two?'xVan2':'xVan1',0,.29);s.p(two?'xMirR':'xMirO',0,.03,0,two?0:0);s.b(-w,0,w,.58);s.use('sink','Sink',0,.3,0,1.05,[-w,0,w,.6],0,1.9);}
  shower(x,z,f){const s=this.set(x,z,f);s.p('xShower',0,.47);s.b(-.62,0,.62,.95);s.use('shower','Shower',0,.5,0,1.35,[-.62,0,.62,.95],0,2.2);}
  tub(x,z,f){const s=this.set(x,z,f);s.p('xTub',0,.5);s.b(-.97,0,.97,.95);s.use('shower','Bathtub',0,.5,0,1.35,[-.97,0,.97,.95],0,1);}
  towel(x,z,f){this.set(x,z,f).p('xTowel',0,.07);}
  desk(x,z,f,{k='odesk'}={}){const s=this.set(x,z,f);s.p(k,0,.5);s.p('laptop',0,.5,0,.76);s.p('alamp',-.75,.35,0,.76);s.p('xOChair',0,1.25,PI);s.b(-1,0,1,1.55);}
  books(x,z,f,n=1){const s=this.set(x,z,f);for(let i=0;i<n;i++)s.p('xBooks',(i-(n-1)/2)*1.25,.22);s.b(-n*.63,0,n*.63,.46);}
  console(x,z,f,{art='mirror',k='console'}={}){const s=this.set(x,z,f);s.p(k,0,.3);s.b(-.7,0,.7,.58);s.p('cvase4',-.4,.3,0,.85);s.p('pframe',.35,.3,0,.85);if(art)s.p(art,0,.06,0,art==='mirror'?1.05:1.25,art==='mirror'?{h:1.1}:undefined);}
  chair(x,z,yaw,k='marm'){this.put(k,x,z,yaw);this.block(x-.4,z-.4,x+.4,z+.4);}
  plant(x,z,k='calathea'){this.put(k,x,z,0,0,k==='calathea'?{h:.82}:undefined);this.block(x-.25,z-.25,x+.25,z+.25);}
  art(x,z,f,k='hframe3',y=1.35){this.set(x,z,f).p(k,0,.06,0,y);}
  rug(x,z,k='xRug',t=0){this.put(k,x,z,t);}
}
const R=(id,name,x0,z0,x1,z1,floor,wall,o={})=>({id,name,x0,z0,x1,z1,floor,wall,...o});
const H=2.75,Y2=3.05;

// ================================================================= the plans. P = the household's paints: main, accent, soft, wet
// two storeys round a centre hall with the stair (Georgian colonial; the farmhouse opens the kitchen to the family room, and is mirrored)
function centreHall({w,front,back,open,style,P,hall:hf='oak',kid='crib'}){const hw=w/2,m=-1,G=new Floor(0,[hw,-back,front]),U=new Floor(1,[hw,-back,front]);   // z = m: the line between the front and back rooms
  const g=[R('living','Living room',-hw,m,-1.6,front,'oak',P.main,open?{}:{}),R('hall','Hall',-1.6,m,1.6,front,hf,P.soft,{lamp:7}),R('dining','Dining room',1.6,m,hw,front,'oak',P.accent),
    R('kitchen','Kitchen',-hw,-back,1.2,m,'porcelain',P.soft,{g:open?'fam':undefined}),R('family',open?'Family room':'Study',1.2,-back,hw-1.9,m,'oak',open?P.soft:P.accent,{g:open?'fam':undefined}),R('powder','Powder room',hw-1.9,-back,hw,m,'tile',P.wet,{lamp:4})];
  const go=[['D',-.55,front,1],['a',-1.6,2.6,1.6],['a',1.6,front-.8,1.1],['a',-.6,m,1.3],['d',hw-.9,m,.85],['w',-hw,2,1.6],['w',-4.1,front,1.8],['w',hw,2,1.6],['w',4.1,front,1.8],['w',-3.6,-back,1.5,1.2],['w',-hw,-back/2-.5,1],['w',hw-.9,-back,.7,1.4],['w',(1.2+hw-1.9)/2,-back,1.4]];
  if(!open)go.push(['d',1.2,m-1.2,.95]);
  G.tv(-hw,2.1,'e',{d:3.75,sofa:'sofa3',fire:true,chairs:false});G.plant(-hw+.58,front-.58,'anthurium');G.chair(-3.3,-.35,.25);G.art(-4.2,m,'s');
  G.console(-1.6,.2,'e');G.dining((1.6+hw)/2+.2,2.0,'z');G.books(hw,-.3+.1,'w',1);G.plant(hw-.5,front-.5);G.art(3.4,m,'s','hframe1');
  G.kitchen(-hw+3.0,-back,'s',style==='k'?'pfdscbhb':'pfdscbdb',{style});G.island(-hw+3.0,-back+2.2,'s',{k:style==='k'?'mkIsland':'xIsland',stools:3});
  if(open){G.chair(1.75,-back+1,.6);G.put('stable',1.75,-back+1.9);G.books(hw-1.9,-back+1.9,'w',1);}else{G.desk((1.2+hw-1.9)/2,-back,'s');G.books(hw-1.9,-back+2.6,'w',1);}
  G.toilet(hw,-back+1.0,'w');G.sink(hw-1.9,-back+2.2,'e');
  const st={x:.95,z:3.5,dir:'n',w:1.05,to:1,steps:16,run:.26,rail:'l',tread:'floor:oak'},vz0=3.5-16*.26-.05,vz1=3.6;
  const u=[R('bed1','Main bedroom',-hw,-.2,-1.6,front,'carpetw',P.accent),R('bath1','Main bathroom',-hw,-back,-3.3,-.2,'tile',P.wet),R('bath2','Bathroom',-3.3,-back,-1.0,-2.2,'tile',P.wet,{lamp:5}),
    R('hallA','Landing',-1.6,-2.2,.4,front,'oak',P.soft,{g:'up',lamp:7}),R('lnk','Landing',-3.3,-2.2,-1.6,-.2,'oak',P.soft,{g:'up'}),R('hallB','Landing',.4,-2.2,1.6,vz0,'oak',P.soft,{g:'up',lamp:false}),R('hallC','Landing',.4,vz1,1.6,front,'oak',P.soft,{g:'up',lamp:false}),R('void','Stair',.4,vz0,1.6,vz1,'oak',P.soft,{void:'up'}),
    R('bed2','Bedroom',1.6,.6,hw,front,'carpet',P.kid),R('bed3',kid==='crib'?'Nursery':'Bedroom',-1.0,-back,hw,-2.2,'carpetw',P.main),R('shut','Dressing room',1.6,-2.2,hw,.6,'oak',P.soft)];
  const uo=[['d',-1.6,1.2,.9],['d',-4.6,-.2,.85],['d',-2.3,-2.2,.8],['d',-.3,-2.2,.9],['d',1.6,front-.6,.85],['d',3.4,.6,.85],['w',-hw,2.6,1.6],['w',-4.1,front,1.6],['w',hw,2.8,1.5],['w',4.1,front,1.6],['w',-hw,-back/2-.8,.8,1.4],['w',-.6,front,1.2],['w',2.4,-back,1.6],['w',-2.2,-back,.6,1.4]];
  U.bed(-hw,2.4,'e',{k:'bedK'});U.dresser(-1.6,3.6,'w');U.plant(-2.2,front-.62,'calathea');U.closet(-2.9,-.2,'s',1.7);
  U.tub(-hw+1.2,-back,'s');U.sink(-3.3,-back+1.2,'w',true);U.toilet(-hw,-1.6,'e');U.towel(-3.3,-1.3,'w');
  U.toilet(-3.3,-back+.5,'e');U.sink(-1.0,-back+1.55,'w');U.shower(-1.75,-back,'s');
  U.bed(hw,2.45,'w',{light:'cvase3'});U.dresser(4.4,front,'n',null);
  if(kid==='crib'){U.crib(hw-2.3,-back,'s');U.dresser(hw,-back+2.1,'w','hframe2');U.chair(.0,-back+.7,.5);U.rug(1.6,-3.6,'xRugO');}else{U.bed(hw-1.95,-back,'s');U.dresser(-1.0,-back+1.6,'e');}
  U.closet(hw,-.8,'w',2.2);U.closet(3.4,-2.2,'s',2.2);U.console(-1.6,-.9+.6,'e',{art:null});U.uses.push();
  return {w,floors:[{F:G,y:0,rooms:g,opens:go,stairs:[st]},{F:U,y:Y2,rooms:u,opens:uo}],spawn:[-.55,front-.8,0],door:[-.55,front-.12,0,0,-.9]};}

// one floor: the ranch (long, open living and kitchen, a bedroom wing) and the bungalow (porch front, dining between)
function oneFloor({w,d,porch,style,P,study}){const hw=w/2,hd=d/2,x=porch?0:-1.4,G=new Floor(0,[hw,-hd,hd]);   // x = where the bedroom wing starts
  const h0=-.7,h1=.6;
  const g=[R('living','Living room',-hw,h0,x,hd,'oak',P.main,{g:'open'}),R('kitchen','Kitchen',-hw,-hd,x,h0,porch?'oak':'porcelain',P.main,{g:'open'}),
    R('hall','Hall',x,h0,hw-3.6,h1,'oak',P.soft,{lamp:6}),R('bed2','Bedroom',x,h1,x+3.4,hd,'carpet',P.kid),R('bath','Bathroom',x,-hd,x+2.4,h0,'tile',P.wet),
    R('bed1','Main bedroom',hw-3.6,-1.6,hw,hd,'carpetw',P.accent),R('bath1','Main bathroom',hw-3.6,-hd,hw,-1.6,'tile',P.wet)];
  const gap=[x+3.4,h1,hw-3.6,hd],gap2=[x+2.4,-hd,hw-3.6,h0];
  if(gap[2]-gap[0]>1.5)g.push(R('study','Study',gap[0],gap[1],gap[2],gap[3],'oak',P.accent));else g[3].x1=hw-3.6;
  if(gap2[2]-gap2[0]>1.2)g.push(R('laundry','Bedroom',gap2[0],gap2[1],gap2[2],gap2[3],'carpet',P.main));else g[4].x1=hw-3.6;
  const hasS=gap[2]-gap[0]>1.5,hasL=gap2[2]-gap2[0]>1.2,dx=x-1.1;
  const go=[['D',dx,hd,1],['a',x,-.05,1.05],['d',x+.7,h1,.85],['d',x+(hasL?1.2:1.4),h0,.85],['d',hw-3.6,-.05,.9],['d',hw-2.7,-1.6,.85],
    ['w',-hw/2-.6,hd,2.4,.5],['w',-hw,2,1.5],['w',-hw,-2.6,1.2,1.2],['w',-hw/2-1,-hd,1.5,1.2],['w',x+1.9,hd,1.4],['w',hw-1.8,hd,1.8],['w',hw,1.6,1.4],['w',hw,-hd+1.4,.7,1.4],['w',x+1.2,-hd,.7,1.4]];
  if(hasS){go.push(['d',gap[0]+.75,h1,.85],['w',(gap[0]+gap[2])/2,hd,1.2]);G.desk((gap[0]+gap[2])/2,hd,'n');}
  if(hasL){go.push(['d',gap2[2]-.75,h0,.85],['w',gap2[2]-.6,-hd,.8,1.3]);G.bed(gap2[0]+1.2,-hd,'s',{light:'cvase3',side:1});G.dresser(gap2[0],h0-1.0,'e');}
  G.tv(-hw,2.0,'e',{d:Math.min(4.4,hw+x-2.4),sofa:porch?'sofa3':'xSect',fire:porch,chairs:false});G.plant(-hw+.58,hd-.58,'anthurium');G.console(x,1.75,'w');G.plant(x-.45,hd-.5);
  const kx=-hw+2.42;G.kitchen(kx,-hd,'s','pfdscb',{style});G.island(kx,-hd+2.05,'s',{stools:3});G.nook(x-1.35,-hd+1.45,{t:'rtable2'});
  G.bed(x+1.2,hd,'n',{light:'cvase3',side:-1});G.dresser(g[3].x1,1.75,'w');
  G.toilet(x+.5,-hd,'s');G.sink(x,-hd+2,'e');G.shower(x+(hasL?1.66:Math.max(1.7,(hw-3.6-x)-.8)),-hd,'s');
  G.bed(hw,1.9,'w',{k:'bedK'});G.dresser(hw-2.6,hd,'n',null);G.closet(hw-1.1,-1.6,'s',1.8);G.plant(hw-.62,hd-.64,'calathea');
  G.tub(hw-1.2,-hd,'s');G.sink(hw-3.6,-hd+1.3,'e',true);G.toilet(hw,-2.6+.35,'w');G.towel(hw-2.5,-hd,'s');
  return {w,floors:[{F:G,y:0,rooms:g,opens:go}],spawn:[dx,hd-.8,0],door:[dx,hd-.12,0,0,-.9]};}

// two storeys with the stair along one side (Key West conch, art deco): front living room, dining in the middle, kitchen at the back
function sideHall({w,d,style,P,deco}){const hw=w/2,hd=d/2,sx=hw-2.4,G=new Floor(0,[hw,-hd,hd]),U=new Floor(1,[hw,-hd,hd]),f=deco?'terrazzo':'oak';
  const g=[R('living','Living room',-hw,.8,sx,hd,f,P.main,{g:'open'}),R('dining','Dining room',-hw,-2.2+.2,sx,.8,f,P.main,{g:'open'}),R('kitchen','Kitchen',-hw,-hd,sx,-2,'porcelain',P.accent),
    R('hall','Stair hall',sx,-1.6,hw,hd,f,P.soft,{lamp:8}),R('powder','Powder room',sx,-hd,hw,-1.6,'tile',P.wet,{lamp:4})];
  const go=[['D',sx+.65,hd,1],['a',sx,hd-1.4,1.5],['p',sx-1.45,-2,2.3],['d',sx+.6,-1.6,.85],['w',-hw/2-.2,hd,2.4,.5],['w',-hw,2.6,1.4],['w',-hw,-.6,1.4],['w',-hw/2+.1,-hd,1.5,1.2],['w',hw,-hd+1.1,.6,1.4],['w',hw,hd-.8,.8]];
  G.tv(-hw,2.7,'e',{d:Math.min(4.3,hw+sx-1.2),sofa:'sofa3',chairs:false});G.plant(sx-.45,1.3,'anthurium');G.dining(-hw/2+.4,-.55,'x');G.art(-hw,.4+.1,'e','hframe2',1.4);
  const kl=style==='k'?'pfdscbh':'fdscbd';G.kitchen((-hw+sx)/2,-hd,'s',kl,{style});G.toilet(hw,-hd+.6,'w');G.sink(sx,-hd+1.5,'e');
  const st={x:hw-.75,z:hd-1.6,dir:'n',w:1.05,to:1,steps:16,run:.26,rail:'l',tread:'floor:oak'},v1=hd-1.5,v0=hd-1.6-16*.26-.05,vx=hw-1.35;
  const u=[R('bed1','Main bedroom',-hw,.4,sx,hd,'carpetw',P.accent),R('bath1','Bathroom',-hw,-2.2,-hw+3,.4,'tile',P.wet),R('land','Landing',-hw+3,-2.2,sx,.4,f,P.soft,{g:'up'}),R('bed2',deco?'Studio':'Bedroom',-hw,-hd,.2,-2.2,'carpet',P.kid),R('bed3','Bedroom',.2,-hd,hw,-2.2,'carpetw',P.main),
    R('la','Landing',sx,-2.2,vx,hd,f,P.soft,{g:'up',lamp:7}),R('lb','Landing',vx,-2.2,hw,v0,f,P.soft,{g:'up',lamp:false}),R('lc','Landing',vx,v1,hw,hd,f,P.soft,{g:'up',lamp:false}),R('void','Stair',vx,v0,hw,v1,f,P.soft,{void:'up'})];
  const uo=[['d',sx,1.3,.9],['d',-hw+3,-.9,.85],['d',-hw+3.6,-2.2,.85],['d',sx-.6,-2.2,.85],['w',-hw,2.6,1.4],['w',-hw/2,hd,2,.5],['w',-hw,-.4,.7,1.4],['w',-hw/2-.3,-hd,1.4],['w',hw/2,-hd,1.4],['w',sx+.6,hd,.9]];
  if(sx-.6<.65)uo[3]=['d',sx+.5,-2.2,.85];
  U.bed(-hw,2.4,'e',{k:'bedK'});U.dresser(sx,3.0,'w');U.closet(-hw+3.4,.4,'s',1.8);U.toilet(-hw+.6,-2.2,'s');U.sink(-hw+1.65,-2.2,'s');U.shower(-hw+.75,.4,'n');U.towel(-hw+2,.4,'n');
  if(deco){U.desk(-hw,-hd+1.4,'e');U.books(.2,-hd+1.0,'w',1);}else{U.bed(-hw,-hd+1.2,'e',{light:'cvase3',rug:false,side:-1});}
  U.bed(hw,-hd+1.2,'w',{rug:false,side:1});U.dresser(1.25,-hd,'s',null);
  return {w,floors:[{F:G,y:0,rooms:g,opens:go,stairs:[st]},{F:U,y:Y2,rooms:u,opens:uo}],spawn:[sx+.65,hd-.8,0],door:[sx+.65,hd-.12,0,0,-.9]};}

// two storeys, one great room (the glass modern, the Spanish villa): living, dining and kitchen in the open, a study by the door
function greatRoom({w,d,P,villa}){const hw=w/2,hd=d/2,G=new Floor(0,[hw,-hd,hd]),U=new Floor(1,[hw,-hd,hd]),f=villa?'travertine':'marble',sx=hw-3.6;
  const g=[R('great','Great room',-hw,-1.2,sx,hd,f,P.main,{g:'open'}),R('kitchen','Kitchen',-hw,-hd,sx,-1.2,f,P.main,{g:'open'}),R('hall','Entry',sx,-.9,hw-1.3+.1,hd,f,P.main,{g:'open',lamp:8}),
    R('study','Study',sx,-hd,sx+2.1,-.9,'walnut',P.accent),R('powder','Powder room',sx+2.1,-hd,hw,-.9,'blackmarble',P.deep,{lamp:4}),R('st','Stair hall',hw-1.2,-.9,hw,hd,f,P.main,{g:'open',lamp:false})];
  const go=[['D',sx+1.1,hd,1.1],['d',sx+1,-.9,.9],['d',hw-.77,-.9,.8],['w',-hw/2-.4,hd,3.4,.15,2.5],['w',-hw,2.4,2.4,.15,2.5],['w',-hw,-2.8,1.2,1.2],['w',sx+1.05,-hd,1.2,.6],['w',hw-.7,-hd,.6,1.5]];
  G.tv(-hw,1.9,'e',{d:4.9,sofa:'xSect',fire:villa,chairs:false,tb:'rtable'});G.plant(-hw+.58,hd-.58,'anthurium');G.plant(sx-.5,hd-.5);G.dining(sx-1.5+.1,-.1,'z');
  G.kitchen(-hw+3.1,-hd,'s','ofpdscbhb'.slice(0,8),{style:'k'});G.island(-hw+3.1,-hd+2.15,'s',{k:'mkIsland'});
  G.desk(sx+1.05,-hd,'s',{k:'xDesk'});G.toilet(hw,-hd+.6,'w');G.sink(hw,-hd+1.75,'w');G.art(sx+1.05+.75,-.9,'s','hframe2',1.4);
  const st={x:hw-.68,z:hd-1.4,dir:'n',w:1.05,to:1,steps:16,run:.26,rail:'l',tread:villa?'floor:oak':'floor:walnut'},v1=hd-1.3,v0=hd-1.4-16*.26-.05,vx=hw-1.28;
  const lx=vx-1.35,u=[R('bed1','Main suite',-hw,-.2,lx-2.6,hd,'carpetw',P.accent),R('dress','Dressing room',lx-2.6,2.2,lx,hd,'oak',P.soft),R('bath1','Main bathroom',lx-2.6,-.2,lx,2.2,f,P.wet),
    R('bed2','Bedroom',-hw,-hd,-hw+4.1,-1.4,'carpet',P.kid),R('bath2','Bathroom',-hw+4.1,-hd,-hw+6.4,-1.4,'tile',P.wet,{lamp:5}),R('bed3','Bedroom',-hw+6.4,-hd,hw,-1.4,'carpetw',P.main),R('cor','Landing',-hw,-1.4,lx,-.2,'oak',P.soft,{g:'up',lamp:6}),
    R('la','Landing',lx,-1.4,vx,hd,'oak',P.soft,{g:'up',lamp:6}),R('lb','Landing',vx,-1.4,hw,v0,'oak',P.soft,{g:'up',lamp:false}),R('lc','Landing',vx,v1,hw,hd,'oak',P.soft,{g:'up',lamp:false}),R('void','Stair',vx,v0,hw,v1,'oak',P.soft,{void:'up'})];
  const uo=[['d',-hw+3.6,-.2,.9],['d',lx-2.6,2.85,.85],['d',lx-2.6,1.5,.85],['d',-hw+3.4,-1.4,.85],['d',-hw+5.3,-1.4,.8],['d',lx-.4,-1.4,.85],['w',-hw,2.2,2,.4],['w',(-hw+lx-2.6)/2,hd,2.6,.3],['w',lx-1.3,hd,1,1.2],['w',-hw+2,-hd,1.6],['w',-hw+5.3,-hd,.6,1.4],['w',hw-1.6,-hd,1.6],['w',lx+.7,hd,.9]];
  U.bed(-hw,2.0,'e',{k:'bedK'});U.dresser(lx-2.6,hd-1.1,'w');U.closet(lx-1.3,hd,'n',2.2);U.closet(lx,3.3,'w',1.8);
  U.sink(lx-2.1,-.2,'s');U.toilet(lx-1.35,-.2,'s');U.shower(lx,1.5,'w');
  U.bed(-hw,-hd+1.2,'e',{light:'cvase3',rug:false,side:-1});U.toilet(-hw+4.55,-hd,'s');U.sink(-hw+4.1,-hd+2.2,'e');U.shower(-hw+5.7,-hd,'s');U.bed(hw,-hd+1.2,'w',{rug:false,side:1});U.dresser(hw-4.4,-hd,'s',null);
  return {w,floors:[{F:G,y:0,rooms:g,opens:go,stairs:[st]},{F:U,y:Y2,rooms:u,opens:uo}],spawn:[sx+1.1,hd-.8,0],door:[sx+1.1,hd-.12,0,0,-.9]};}

// the brownstone: narrow, three floors, the stair up the party wall
function townhouse({P}){const w=7.6,d=13,hw=w/2,hd=d/2,[G,U,T]=[0,1,2].map(i=>new Floor(i,[hw,-hd,hd])),sx=hw-1.3;
  const st=(z,to)=>({x:hw-.66,z,dir:'n',w:1.05,to,steps:16,run:.26,rail:'l',tread:'floor:walnut'});const za=3.6,v1=za+.1,v0=za-16*.26-.05;
  const flights=(id,g)=>[R(id+'c','Stair hall',sx,v1,hw,hd,'herring',P.soft,{g,lamp:6}),R(id+'v','Stair',sx,v0,hw,v1,'herring',P.soft,{void:g}),R(id+'n','Landing',sx,v0-1.4,hw,v0,'herring',P.soft,{g,lamp:false})];
  const g=[R('parlour','Parlour',-hw,1.2,sx,hd,'herring',P.main,{g:'open'}),R('dining','Dining room',-hw,-2.4,sx,1.2,'herring',P.main,{g:'open'}),R('st','Stair hall',sx,-2.4,hw,hd,'herring',P.main,{g:'open'}),R('kitchen','Kitchen',-hw,-hd,hw-1.6,-2.4,'calacatta',P.accent),R('powder','Powder room',hw-1.6,-hd,hw,-2.4,'blackmarble',P.deep,{lamp:4})];
  const go=[['D',sx-.45,hd,1],['p',-1.4,-2.4,2.6],['d',hw-.75,-2.4,.8],['w',-hw/2-.4,hd,2.2,.4,2.5],['w',-1,-hd,2,1.2]];
  G.tv(-hw,3.6,'e',{d:4.0,sofa:'sofa3',fire:true,chairs:false});G.plant(-hw+.55,hd-.55,'anthurium');G.dining(-1.2,-.6,'x');G.books(-hw,1.35,'e',1);G.kitchen(-.85,-hd,'s','pfdscbh',{style:'k'});G.island(-.85,-hd+2.05,'s',{stools:3});G.toilet(hw,-hd+.6,'w');G.sink(hw-1.6,-hd+2.0,'e');
  const u=[R('bed1','Main bedroom',-hw,1.8,sx-1.2,hd,'carpetw',P.accent),R('bath1','Bathroom',-hw,-1.0,-hw+3,1.8,'tile',P.wet),R('la','Landing',-hw+3,-1.0,sx-1.2,1.8,'herring',P.soft,{g:'up'}),R('lh','Landing',sx-1.2,v0-1.4,sx,hd,'herring',P.soft,{g:'up',lamp:7}),...flights('u','up'),R('lib','Library',-hw,-hd,hw,v0-1.4,'walnut',P.deep),R('ls','Landing',-hw,v0-1.4,sx-1.2,-1.0,'herring',P.soft,{g:'up'})];
  const uo=[['d',sx-1.2,2.6,.9],['d',-hw+3,.9,.85],['a',-.4,v0-1.4,1.4],['w',-hw/2-.4,hd,2],['w',-1.6,-hd,1.4],['w',1.9,-hd,1.4],['w',sx-.6,hd,.8]];
  U.bed(-hw,3.9,'e',{k:'bedK'});U.dresser(sx-1.2,5.2,'w');U.tub(-hw+1.1,1.8,'n');U.toilet(-hw+.6,-1,'s');U.sink(-hw+1.75,-1,'s',false);U.towel(-hw,.4,'e');
  U.books(-hw,-hd+1.9,'e',2);U.desk(0,-hd,'s',{k:'xDesk'});U.books(hw,-hd+1.9,'w',2);U.chair(-1.9,-hd+3.2,2.4);U.chair(1.9,-hd+3.2,-2.4);
  // the second flight rises over the first, in the same well
  const t=[R('bed2','Bedroom',-hw,2.0,sx-1.2,hd,'carpet',P.kid),R('bath2','Bathroom',-hw,-1.0,-hw+3,2.0,'tile',P.wet),R('ta','Landing',-hw+3,-1.0,sx-1.2,2.0,'herring',P.soft,{g:'top'}),R('th','Landing',sx-1.2,v0-1.4,sx,hd,'herring',P.soft,{g:'top',lamp:7}),...flights('t','top'),R('bed3','Bedroom',-hw,-hd,hw,v0-1.4,'carpetw',P.main),R('ts','Landing',-hw,v0-1.4,sx-1.2,-1.0,'herring',P.soft,{g:'top'})];
  const to=[['d',sx-1.2,2.6,.9],['d',-hw+3,.9,.85],['d',.6,v0-1.4,.9],['w',-hw/2-.4,hd,2],['w',-1.6,-hd,1.4],['w',1.9,-hd,1.4],['w',sx-.6,hd,.8]];
  T.bed(-hw,4.1,'e',{light:'cvase3'});T.closet(sx-1.2,5.2,'w',1.6);T.shower(-hw+.8,2,'n');T.toilet(-hw+.6,-1,'s');T.sink(-hw+1.75,-1,'s');T.bed(-hw,-hd+1.85,'e');T.dresser(hw,-hd+1.6,'w');T.desk(1.2,-hd,'s');
  const U2=u.slice();return {w,floors:[{F:G,y:0,rooms:g,opens:go,stairs:[st(za,1)]},{F:U,y:Y2,rooms:U2,opens:uo,stairs:[st(za,2)]},{F:T,y:2*Y2,rooms:t,opens:to}],spawn:[sx-.45,hd-.8,0],door:[sx-.45,hd-.12,0,0,-.9]};}

// the lake houses (lakePlan.js): everything that matters looks at the water, which is behind the house (-z). A great room, dining and kitchen
// along the glass, the stair hall in the middle, a den and a boot room to the drive; upstairs the two best bedrooms have the lake
function lakeHouse({P,style,f='oak',up='oak',fire=true,den='library',sofa='xSect',tall=.12}){const hw=6.5,hd=5.3,bk=5.4,m=-.2,c=-1.3,G=new Floor(0,[hw,-bk,hd]),U=new Floor(1,[hw,-bk,hd]);
  const g=[R('great','Great room',-hw,-bk,2.4,m,f,P.main,{g:'open',lamp:14}),R('kitchen','Kitchen',2.4,-bk,hw,m,f,P.main,{g:'open'}),R('hall','Hall',-1.3,m,1.7,hd,f,P.main,{g:'open',lamp:8}),
    R('den',den==='library'?'Library':den==='office'?'Study':'Den',-hw,m,-1.3,hd,style==='k'?'walnut':'oak',P.accent),R('powder','Powder room',1.7,m,4.1,2,'tile',P.wet,{lamp:4}),
    R('boot','Boot room',4.1,m,hw,hd,'porcelain',P.soft,{g:'boot'}),R('boot2','Boot room',1.7,2,4.1,hd,'porcelain',P.soft,{g:'boot',lamp:4})];
  const go=[['D',-.45,hd,1],['d',-1.3,2.2,.95],['d',3.3,m,.8],['d',5,m,.9],['w',-4.35,-bk,3.9,tall,2.55],['w',-.05,-bk,3.6,tall,2.55],['w',3.9,-bk,2.6,.95,2.4],['w',-hw,3.95,1.1],['w',-3.8,hd,2,.7],['w',2.9,hd,1.2,.9],['w',hw,3.6,1.1,1.2],['w',.95,hd,.8,1.2]];
  G.tv(-hw,-2.8,'e',{d:4.65,sofa,fire,chairs:false});G.plant(-hw+.58,-bk+.58,'anthurium');G.dining(.55,-2.6,'z');G.console(-3.6,m,'n',{art:'hframe2'});
  G.kitchen(hw,-2.95,'w','fdscbh',{style});G.island(hw-2.2,-3.0,'w',{k:style==='k'?'mkIsland':'xIsland'});
  G.toilet(4.1,.75,'w');G.sink(1.7,1.0,'e');G.towel(2.5,2,'n');G.closet(hw,1.5,'w',2.2);G.console(2.9,2,'s',{art:'mirror'});G.plant(hw-.5,hd-.5);
  if(den==='library'){G.books(-hw,1.9,'e',3);G.desk(-3.7,hd,'n',{k:'xDesk'});G.chair(-2.2,.55,-2.5);G.rug(-3.4,1.7,'xRugO');}
  else if(den==='office'){G.desk(-hw,1.7,'e',{k:'xDesk'});G.books(-3.2,m,'s',2);G.chair(-3.1,3.9,2.7);G.plant(-1.85,hd-.55);G.art(-1.3,3.7,'w','hframe1');}
  else{G.tv(-3.8,m,'s',{d:4.0,sofa:'sofa3',chairs:false});G.books(-hw,1.6,'e',1);}
  const st={x:1.1,z:4,dir:'n',w:1.05,to:1,steps:16,run:.26,rail:'l',tread:style==='k'?'floor:walnut':'floor:oak'},v1=4.1,v0=4-16*.26-.05,vx=.48;
  const u=[R('bed1','Main suite',-hw,-bk,-.2,c,'carpetw',P.accent),R('bed2','Lake bedroom',-.2,-bk,hw,c,up,P.main),R('bath1','Main bathroom',-hw,c,-1.3,1.8,'tile',P.wet),R('bed3','Bedroom',-hw,1.8,-1.3,hd,'carpet',P.kid),
    R('la','Landing',-1.3,c,vx,hd,up,P.soft,{g:'up',lamp:7}),R('lb','Landing',vx,c,1.7,v0,up,P.soft,{g:'up',lamp:false}),R('lc','Landing',vx,v1,1.7,hd,up,P.soft,{g:'up',lamp:false}),R('void','Stair',vx,v0,1.7,v1,up,P.soft,{void:'up'}),
    R('lnk','Landing',1.7,c,2.9,1.4,up,P.soft,{g:'up',lamp:4}),R('bath2','Bathroom',2.9,c,hw,1.4,'tile',P.wet,{lamp:5}),R('bunk','Bunk room',1.7,1.4,hw,hd,'carpet',P.kid)];
  const uo=[['d',-.75,c,.9],['d',1.05,c,.9],['d',-3.15,c,.85],['d',-1.3,4,.85],['d',2.9,-.1,.85],['d',2.3,1.4,.85],['w',-3,-bk,3.6,tall+.2,2.5],['w',2.7,-bk,3.6,tall+.2,2.5],['w',-hw,.45,.8,1.4],['w',-hw,3.4,1.4],['w',-3.6,hd,1.6],['w',hw,.2,.7,1.5],['w',hw,3.2,1.3,.9],['w',3.4,hd,1.4],['w',-.4,hd,1.1]];
  U.bed(-hw,-3.35,'e',{k:'bedK'});U.dresser(-.2,-3.8,'w');U.plant(-2.3,-bk+.6,'calathea');U.bed(hw,-3.35,'w',{light:'cvase3'});U.dresser(-.2,-3.6,'e');U.chair(1.6,-4.7,.5);
  U.tub(-hw,.45,'e');U.sink(-3.9,1.8,'n',true);U.toilet(-2.3,1.8,'n');U.shower(-1.3,-.45,'w');U.towel(-1.3,1.1,'w');
  U.bed(-hw,3.15,'e',{light:'cvase3',side:-1});U.closet(-2.7,1.8,'s',1.8);U.shower(5.0,1.4,'n');U.toilet(3.75,1.4,'n');U.sink(hw,.0,'w');
  U.bed(hw,3.15,'w',{light:'alamp',side:-1});U.desk(3.0,hd,'n');
  return {w:13,floors:[{F:G,y:0,rooms:g,opens:go,stairs:[st]},{F:U,y:Y2,rooms:u,opens:uo}],spawn:[-.45,hd-.8,0],door:[-.45,hd-.12,0,0,-.9]};}

const PAINTS=[{main:'#ece6dc',accent:'#c3cfc4',soft:'#f0ebe2',wet:'#dfe8ea',kid:'#d9dfec',deep:'#343c46'},{main:'#e9ded0',accent:'#b9c4d2',soft:'#efe9df',wet:'#e6ece4',kid:'#efdcd6',deep:'#2f3a33'},{main:'#e4e5e2',accent:'#d6bfa8',soft:'#efeeea',wet:'#d9e6e2',kid:'#e9e2c8',deep:'#3a2f33'},{main:'#efe8d8',accent:'#a9bdb8',soft:'#f3eee4',wet:'#e2e6ee',kid:'#d5e4dc',deep:'#33373f'}];
const MAKE={colonial:P=>centreHall({w:13,front:5,back:5.6,style:'c',P}),farmhouse:P=>centreHall({w:12.6,front:4.8,back:5.6,open:true,style:'k',P,kid:'bed'}),ranch:P=>oneFloor({w:15.6,d:10,style:'k',P}),craftsman:P=>oneFloor({w:13.4,d:10.4,porch:true,style:'c',P,study:true}),
  conch:P=>sideHall({w:10.4,d:11.6,style:'c',P}),deco:P=>sideHall({w:10.8,d:11.4,style:'k',P,deco:true}),modern:P=>greatRoom({w:13.6,d:10.6,P}),mediterranean:P=>greatRoom({w:14,d:11,P,villa:true}),townhouse:P=>townhouse({P}),
  lk_shingle:P=>lakeHouse({P,style:'c',sofa:'sofa3'}),lk_lodge:P=>lakeHouse({P,style:'c',f:'herring',den:'den'}),lk_glass:P=>lakeHouse({P,style:'k',f:'travertine',up:'walnut',den:'office',tall:.04})};
const FLIP={lk_lodge:1,farmhouse:1,deco:1,mediterranean:1};
export const PLAN_IDS=Object.keys(MAKE);
// the whole plan for one household: interior.js's shape plus the furniture (items, blocks, uses) of each floor
export function neighborPlan(design,seed=1){const s=seed>>>0,q=(MAKE[design]||MAKE.ranch)(PAINTS[s%PAINTS.length]),flip=!!FLIP[design]!==!!((s>>3)&1),fx=v=>flip?-v:v;const lost=[];
  const floors=q.floors.map(f=>{const rooms=f.rooms.map(r=>flip?{...r,x0:-r.x1,x1:-r.x0}:{...r});const o=walls(rooms,f.opens.map(([k,x,...t])=>[k,fx(x),...t]));lost.push(...o.lost);
    const F=f.F,X=([a,b,c,d])=>flip?[-c,b,-a,d]:[a,b,c,d];
    return {y:f.y,h:H,rooms,walls:o.walls,stairs:(f.stairs||[]).map(t=>({...t,x:fx(t.x),rail:flip?(t.rail==='l'?'r':'l'):t.rail})),
      items:F.items.map(i=>({...i,x:fx(i.x),yaw:flip?-i.yaw:i.yaw})),blocks:F.blocks.map(X),uses:F.uses.map(u=>({...u,x:fx(u.x),go:[fx(u.go[0]),u.go[1]],box:flip?[-u.box[3],u.box[1],u.box[2],-u.box[0],u.box[4],u.box[5]]:u.box}))};});
  let bed=null;for(const f of q.floors)if(!bed&&f.F.bedAt){const b=f.F.bedAt,free=([x,z])=>f.rooms.some(r=>x>r.x0+.38&&x<r.x1-.38&&z>r.z0+.38&&z<r.z1-.38)&&!f.F.blocks.some(k=>x>k[0]-.12&&x<k[2]+.12&&z>k[1]-.12&&z<k[3]+.12);bed={...b,go:b.go.find(free)||b.go[0]};}
  return {name:'neighbor-'+design,design,cell:.25,floors,lost,spawn:[fx(q.spawn[0]),q.spawn[1],0],door:[fx(q.door[0]),...q.door.slice(1)],bed:bed&&[fx(bed.p[0]),bed.p[1],bed.f,fx(bed.go[0])-fx(bed.p[0]),bed.go[1]-bed.p[1]],bedBox:[2.4,2.6,1]};}
