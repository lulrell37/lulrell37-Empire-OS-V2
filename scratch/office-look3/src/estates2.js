// Abraham's chapel, rebuilt for realism (owner, 2026-12-13: "i forgot to tell you about stepahnie house and lab and abraham chaple, can
// we do those also"; S.T.E.P.H.A.N.I.E.'s house and lab were here too until 2026-12-22, now stephIn.js / labIn.js):
//  - the chapel: an English Gothic Revival parish church: coursed stone, steep slate roof, buttresses, paired lancets with stained
//    glass, a west tower with angle buttresses, belfry, battlements and a broach spire, a gabled porch, a lychgate and a churchyard.
//    Inside: stone flags, a red aisle runner, oak pews with ends and kneelers, a raised chancel with a rail, altar, pulpit, lectern, font.
// What lifts off while he is inside: the chapel's roof and gables (_hc) (main.js).
import {place} from './estateProps.js';
import {block,top,drum,lathe,spire,gable,merlons,window_,q} from './arch.js';

const PI=Math.PI,W='#ffffff',BR='#2a2b2f';
// a slab with an underside, so an overhang reads from below
const under=(b,x0,z0,x1,z1,y,t,c)=>q(b,[x0,y,z0],[x1,y,z0],[x1,y,z1],[x0,y,z1],[[x0/t,z0/t],[x1/t,z0/t],[x1/t,z1/t],[x0/t,z1/t]],c);
const slab=(b,x0,z0,x1,z1,y0,y1,t,c,shade=.9)=>{block(b,x0,z0,x1,z1,y0,y1,t,c,{shade});under(b,x0,z0,x1,z1,y0,t,c);};

// ---------------- Abraham's chapel ----------------
export function chapelExterior(c,CH){const {K,nav}=c,G=c.gCity;
  const Cs=K.b('castle'),E=K.b('emit'),L=K.b('solid'),Sl=K.b('slate'),Ok=K.b('darkoak'),Fl=K.b('flags'),Cs2=K.b('castle_hc'),Sl2=K.b('slate_hc');
  const {X0,X1,Z0,Z1,door}=CH,H=7.5,N=Z0-.3,S=Z1+.3,WX=X0-.3,EX=X1+.3,ST='#efe6d6',TR='#e4dccb',SLC='#8a9098';
  // steep slate roof, stone gable ends (both lift off inside), a stone cross on the east gable
  gable(Sl2,X0-.3,Z0-.3,X1+.3,Z1+.3,H,7.2,3,SLC,{axis:'z',o:.75,endB:Cs2,endTile:2.6,endColor:ST});
  block(Cs2,265.8,S-.2,266.2,S+.2,H+7.2,H+8.8,1,ST);block(Cs2,265.3,S-.2,266.7,S+.2,H+7.9,H+8.25,1,ST);
  // buttresses between the bays, stepped twice
  for(const z of[17.4,22.5,27.5,32.5,37.5,42.6])for(const [a,sg] of[[WX,-1],[EX,1]]){const xa=a,xb=a+sg*1.1,xc=a+sg*.65;
    block(Cs,Math.min(xa,xb),z-.45,Math.max(xa,xb),z+.45,0,3.6,2.6,ST);block(Cs,Math.min(xa,xc),z-.42,Math.max(xa,xc),z+.42,3.6,6.4,2.6,ST);
    block(Cs,Math.min(xa,xb)-.05,z-.5,Math.max(xa,xb)+.05,z+.5,0,.45,2.6,TR);nav.block(Math.min(xa,xb),z-.5,Math.max(xa,xb),z+.5,0);}
  // paired lancets with stained glass in every bay (outside and in), a three-light east window over the altar, a lancet over the door
  const Sg=K.b('stained'),OUT='#7a7672',IN='#c9c1b8';
  for(let i=0;i<5;i++){const zc=20+i*5;
    for(const [side,cc,gg] of[['w',WX,OUT],['e',EX,OUT],['e',X0+.3,IN],['w',X1-.3,IN]])
      window_(Sg,Cs,side,cc,zc-1.05,zc+1.05,2.3,5.0,{tile:2.6,frame:TR,fw:.18,depth:.16,pointed:true,mull:1,glass:gg});}
  for(const [side,cc,gg] of[['s',S,OUT],['n',Z1-.3,IN]])window_(Sg,Cs,side,cc,263.8,268.2,2.6,4.9,{tile:2.6,frame:TR,fw:.2,depth:.18,pointed:true,mull:2,glass:gg});
  window_(Sg,Cs,'n',N,265.2,266.8,5.15,6.2,{tile:2.6,frame:TR,fw:.18,depth:.16,pointed:true,glass:OUT});
  // gabled porch over the door with a stone bench each side
  for(const x of[262.6,268.6]){block(Cs,x,N-4.6,x+.8,N,0,3.3,2.6,ST);nav.block(x,N-4.6,x+.8,N,0);}
  gable(Sl,262.4,N-4.8,269.6,N,3.3,2.7,3,SLC,{axis:'z',o:.35,endB:Cs,endTile:2.6,endColor:ST});
  for(const x of[263.4,267.9])block(Cs,x,N-4.2,x+.7,N-.4,0,.48,2.6,TR);
  top(Fl,263.4,N-4.6,268.6,N,.04,1.6,W);
  // west tower at the north-west corner: angle buttresses, string courses, belfry openings, battlements, a slate broach spire, gilt cross
  { const tx0=247.6,tx1=254.6,tz0=8,tz1=15,TH=17,tc=(tx0+tx1)/2,tzc=(tz0+tz1)/2;
    block(Cs,tx0,tz0,tx1,tz1,0,TH,2.6,ST);nav.block(tx0-.9,tz0-.9,tx1+.9,tz1+.9,0);
    for(const [lo,hi] of[[[246.7,8,247.6,8.9],[247.1,8,247.6,8.9]],[[247.6,7.1,248.5,8],[247.6,7.5,248.5,8]],[[253.7,7.1,254.6,8],[253.7,7.5,254.6,8]],
      [[254.6,8,255.5,8.9],[254.6,8,255.1,8.9]],[[246.7,14.1,247.6,15],[247.1,14.1,247.6,15]],[[247.6,15,248.5,15.9],[247.6,15,248.5,15.4]]]){
      block(Cs,...lo,0,9,2.6,ST);block(Cs,...hi,9,13,2.6,ST);}
    for(const y of[6.5,12.2]){block(Cs,tx0-.15,tz0-.15,tx1+.15,tz0,y,y+.28,2.6,TR);block(Cs,tx0-.15,tz0,tx0,tz1,y,y+.28,2.6,TR);block(Cs,tx1,tz0,tx1+.15,tz1,y,y+.28,2.6,TR);}
    for(const [side,cc,a] of[['n',tz0,tc],['w',tx0,tzc],['e',tx1,tzc],['s',tz1,tc]]){
      window_(L,Cs,side,cc,a-.9,a+.9,13.1,15.4,{tile:2.6,frame:TR,fw:.2,depth:.2,pointed:true,mull:1,glass:'#1c1d20'});
      if(side!=='s')window_(Sg,Cs,side,cc,a-.35,a+.35,7.6,9.6,{tile:2.6,frame:TR,fw:.16,depth:.14,pointed:true,glass:OUT});}
    block(Cs,tx0-.2,tz0-.2,tx1+.2,tz1+.2,TH,TH+.3,2.6,TR);
    for(const [ax,az,bx,bz] of[[tx0,tz0,tx1,tz0],[tx0,tz1,tx1,tz1],[tx0,tz0,tx0,tz1],[tx1,tz0,tx1,tz1]])merlons(Cs,ax,az,bx,bz,TH+.3,1.1,.45,2.6,ST,.9,.7);
    spire(Sl,tc,tzc,2.6,TH+.3,12,3,SLC,8,{eave:.2});
    block(E,tc-.1,tzc-.1,tc+.1,tzc+.1,TH+12.1,TH+14.3,1,'#f2c230');block(E,tc-.6,tzc-.1,tc+.6,tzc+.1,TH+13.3,TH+13.55,1,'#f2c230');}
  // lychgate where the path leaves the road: oak posts and braces under a small slate roof
  { const lz0=3.2,lz1=6.2;for(const x of[263,269])for(const z of[lz0,lz1]){block(Ok,x-.14,z-.14,x+.14,z+.14,0,2.5,1,W);nav.block(x-.25,z-.25,x+.25,z+.25,0);}
    for(const z of[lz0,lz1])block(Ok,262.8,z-.12,269.2,z+.12,2.5,2.72,1,W);for(const x of[263,269])block(Ok,x-.12,lz0,x+.12,lz1,2.5,2.72,1,W);
    gable(Sl,262.8,lz0,269.2,lz1,2.72,1.8,3,SLC,{axis:'x',o:.45,endB:Ok,endTile:1,endColor:W});}
  // flagstone path to the porch, a low churchyard wall with coping along the road, a few weathered headstones
  top(Fl,264,1.5,268,N-4.6,.03,1.6,W);
  for(const [a,b] of[[244,262.6],[269.4,288]]){block(Cs,a,1.8,b,2.4,0,1.0,2.6,ST);block(Cs,a-.05,1.75,b+.05,2.45,1.0,1.12,2.6,TR);nav.block(a,1.8,b,2.4,0);}
  for(const [x,z,r] of[[281.5,22,.05],[284,22.6,-.04],[281.8,27,.02],[284.2,27.4,.06],[282,32,-.03],[284.5,32.3,0],[281.6,37,.04],[284.1,37.6,-.05]]){
    const h=.85+(Math.round(x*7+z)%3)*.12;block(Cs,x-.4,z-.09,x+.4,z+.09,0,h,1.3,'#d8d2c6');block(Cs,x-.3,z-.09,x+.3,z+.09,h,h+.1,1.3,'#d8d2c6');
    block(Cs,x-.5,z-.25,x+.5,z+.25,0,.08,1.3,'#cfc8ba');nav.block(x-.5,z-.25,x+.5,z+.25,0);}
  // oak benches by the porch
  for(const [x,z] of[[259,7],[273,7]]){block(Ok,x-1.2,z,x+1.2,z+.55,.42,.5,1,W);block(Ok,x-1.2,z+.48,x+1.2,z+.56,.5,1.0,1,W);
    for(const dx of[-1.05,1.05])block(Ok,x+dx-.08,z,x+dx+.08,z+.56,0,.42,1,W);nav.block(x-1.3,z-.1,x+1.3,z+.8,0);}
}

export function chapelInterior(c,CH){const {K,nav}=c,G=c.gCity;
  const Cs=K.b('castle'),Fl=K.b('flags'),Ok=K.b('darkoak'),Vv=K.b('velvet'),L=K.b('solid'),E=K.b('emit');
  const {X0,X1,Z0,Z1}=CH,x0=X0+.3,x1=X1-.3,z0=Z0+.3,z1=Z1-.3,ST='#efe6d6',GOLD='#d4a017',W='#c89c70';   // W here: a warm oak tint on the grey planks
  top(Fl,x0,z0,x1,z1,.05,1.8,'#ffffff');top(Vv,264.5,z0+1.4,267.5,39.6,.075,1.4,'#ffffff');
  // oak dado round the nave
  for(const [a,b,cc,d] of[[x0,z0,x0+.08,39.4],[x1-.08,z0,x1,39.4]]){block(Ok,a,b,cc,d,0,1.15,1.2,W);block(Ok,a-.03,b,cc+.03,d,1.15,1.22,1,W);}
  // pews: back, seat, ends with rounded tops, a kneeler in front of each; facing the altar (+z)
  for(let i=0;i<8;i++){const z=21+i*2.8;for(const [xa,xb] of[[258.1,263.8],[268.2,273.9]]){
    block(Ok,xa,z,xb,z+.08,.42,1.0,1.2,W);block(Ok,xa,z-.05,xb,z+.1,1.0,1.06,1,W);block(Ok,xa,z+.08,xb,z+.56,.4,.46,1.2,W);
    for(const x of[xa,xb-.07]){block(Ok,x,z-.08,x+.07,z+.62,0,.98,1.2,W);block(Ok,x-.02,z-.1,x+.09,z+.64,.98,1.04,1,W);}
    block(Ok,xa+.1,z+.95,xb-.1,z+1.1,.06,.17,1,'#7a2a30');}}
  // chancel: two steps, an oak communion rail with balusters, the altar with its frontal, cross and candles, candlesticks either side
  block(Fl,257.6,39.6,274.4,z1,0,.2,1.8,'#ffffff');block(Fl,259,40.6,273,z1,.2,.4,1.8,'#ffffff');
  for(const [a,b] of[[258,264.4],[267.6,274]]){block(Ok,a,39.45,b,39.6,.86,.96,1,W);for(let x=a+.15;x<b;x+=.32)block(Ok,x-.03,39.5,x+.03,39.56,.2,.86,1,W);nav.block(a,39.3,b,39.7,0);}
  block(Cs,262.6,42.4,269.4,43.5,.4,1.4,2.6,ST);block(L,262.5,42.3,269.5,42.36,.6,1.42,1,'#f4f1ea');block(L,265.4,42.28,266.6,42.3,.6,1.42,1,'#8a1f2a');
  block(L,262.5,42.3,269.5,43.6,1.4,1.44,1,'#f4f1ea');
  block(E,265.94,43.0,266.06,43.1,1.44,2.4,1,GOLD);block(E,265.62,43.0,266.38,43.1,2.0,2.1,1,GOLD);
  place(G,'candles',263.4,1.44,42.95,PI);place(G,'candles',268.6,1.44,42.95,PI);
  for(const x of[261.4,270.6])place(G,'candlestick',x,.4,42.8,0);
  place(G,'goblets',266,1.44,42.75,PI,{w:.32});place(G,'pframe',264.6,1.44,42.95,PI,{h:.22});
  for(const z of[24.5,33.5]){place(G,'lchand',266,5.0,z,0,{h:1.1});block(L,265.97,z-.03,266.03,z+.03,6.05,9.5,1,'#26282a');}
  nav.block(257.5,40.4,274.5,z1,0);
  // pulpit (six-sided, on a stem, with steps) and an oak lectern with a Bible
  { const px=260.4,pz=37.6;drum(Ok,px,pz,.28,0,1.1,1,W,6);drum(Ok,px,pz,.85,1.1,2.25,1.2,W,6);drum(Ok,px,pz,.95,2.25,2.33,1.2,W,6);
for(let i=0;i<4;i++)block(Ok,px+.9+i*.35,pz-.4,px+1.25+i*.35,pz+.4,0,1.1-i*.27,1,W);nav.block(px-1,pz-1,px+2.4,pz+1,0);}
  { const lx=271.6,lz=37.8;drum(Ok,lx,lz,.32,0,.12,1,W,8);drum(Ok,lx,lz,.07,.12,1.05,1,W,8);
    q(Ok,[lx-.35,1.0,lz+.22],[lx+.35,1.0,lz+.22],[lx+.35,1.22,lz-.22],[lx-.35,1.22,lz-.22],[[0,0],[1,0],[1,1],[0,1]],W);
    block(L,lx-.22,lz-.12,lx+.22,lz+.12,1.12,1.17,1,'#5a1a1e');nav.block(lx-.4,lz-.4,lx+.4,lz+.4,0);}
  // stone font by the door
  lathe(Cs,271.7,17.3,[[.42,0],[.42,.14],[.2,.24],[.18,.72],[.5,.82],[.56,1.04],[.5,1.08],[.38,1.0],[0,.95]],1.2,ST,8);nav.block(271,16.6,272.4,18,0);
  // oil lamps on small stone brackets between the windows
  for(const z of[22.5,27.5,32.5,37.5])for(const [x,sg] of[[x0,1],[x1,-1]]){block(Cs,Math.min(x,x+sg*.3),z-.18,Math.max(x,x+sg*.3),z+.18,2.05,2.15,1,ST);place(G,'oillamp',x+sg*.17,2.15,z,0);}
}
