// Wayne Manor and Castle Doom, rebuilt for realism (owner, 2026-12-12: "I hate the block and cylinder concept, need more realism ...
// look up a better version of Castle Doom and Wayne Manor"). Original designs in the real buildings' styles, not copies of any film set:
//  - Wayne Manor: an Elizabethan "prodigy house" like the real stand-ins (Wollaton Hall, Mentmore Towers): honey limestone, grids of
//    mullioned windows, four square corner pavilions, a raised central hall with turrets, balustraded flat roofs, clustered chimneys.
//  - Castle Doom: a 16th-century Central-European fortress (the comics put it in a 16th-century castle above Doomstadt; Latveria sits where
//    Hungary, Romania and Serbia meet, so Corvin / Hunyad-style): grey ashlar curtain wall on a battered plinth, machicolated wall-walk,
//    round towers with tall copper-patina spires, a twin-tower gatehouse, a great square donjon with corner bartizans, lancet windows.
// Interiors, nav, doors and actors are unchanged (places_a.js / places_b.js); this only dresses the outside.
import {col,rng} from './util.js';
import {place} from './estateProps.js';
import {block,top,drum,disc,lathe,spire,hip,merlons,ringMerlons,window_,balustrade,face,q} from './arch.js';

const STONE='#fff4e2',STONE2='#efe2c8',LEAD='#5d6166',PAT='#6fa08a',PAT2='#5c8c78',GOLD='#d4a017';
// a moulded band round a footprint: four strips on the wall line (a full block would lay a floor across the house)
const band=(b,x0,z0,x1,z1,y0,y1,o,T,c)=>{block(b,x0-o,z0-o,x1+o,z0+.1,y0,y1,T,c,{shade:.95});block(b,x0-o,z1-.1,x1+o,z1+o,y0,y1,T,c,{shade:.95});block(b,x0-o,z0+.1,x0+.1,z1-.1,y0,y1,T,c,{shade:.95});block(b,x1-.1,z0+.1,x1+o,z1-.1,y0,y1,T,c,{shade:.95});};
const ogee=(r,y,h)=>[[r*1.15,y],[r*1.1,y+h*.12],[r*.95,y+h*.3],[r*.55,y+h*.55],[r*.22,y+h*.78],[r*.1,y+h*.9],[r*.14,y+h*.94],[0,y+h]];

// ---------------- Wayne Manor ----------------
export function wayneExterior(c,W){const {K,nav}=c;const A=K.b('ashlar'),Gl=K.b('winglass'),L=K.b('solid'),A2=K.b('ashlar_hi'),Gl2=K.b('winglass_hi'),L2=K.b('solid_hi'),Hd=K.b('hedge'),Gv=K.b('gravel'),Wt=K.b('glass');
  const {X0,X1,Z0,Z1,door}=W,H=12.6,T=2.6;     // main cornice height; ashlar repeats every 2.6 m
  const win=(side,cc,a,y0,y1,w=2.4,o={})=>window_(y0>=H?Gl2:Gl,y0>=H?A2:A,side,cc,a-w/2,a+w/2,y0,y1,{tile:T,frame:STONE2,fw:.26,depth:.16,mull:2,trans:1,...o});
  // string courses + cornice round the main block, balustrade on the roof edge, lead roof
  for(const y of[4.9,9.6])band(A,X0,Z0,X1,Z1,y,y+.32,.18,T,STONE2);
  band(A2,X0,Z0,X1,Z1,H-.55,H,.45,T,STONE2);top(L2,X0,Z0,X1,Z1,H-.02,4,LEAD);
  for(const [ax,az,bx,bz] of[[X0,Z1,X1,Z1],[X0,Z0,X1,Z0],[X0,Z0,X0,Z1],[X1,Z0,X1,Z1]])balustrade(A2,ax,az,bx,bz,H,T,STONE);
  // windows: two storeys + a low attic row between the pavilions, every 4.6 m; the ground floor leaves the frontispiece clear
  const bays=(a0,a1,step=4.6)=>{const out=[],n=Math.floor((a1-a0)/step);for(let i=0;i<n;i++)out.push(a0+(a1-a0)*(i+.5)/n);return out;};
  for(const a of bays(X0+6.5,X1-6.5)){const front=Math.abs(a-door)<5.5;
    if(!front)win('s',Z1,a,1.5,4.3);win('s',Z1,a,5.9,8.9);if(!front)win('s',Z1,a,10.3,11.7,1.8,{trans:0});
    win('n',Z0,a,1.5,4.3);win('n',Z0,a,5.9,8.9);win('n',Z0,a,10.3,11.7,1.8,{trans:0});}
  for(const a of bays(Z0+6.5,Z1-6.5)){for(const [s,x] of[['w',X0],['e',X1]]){win(s,x,a,1.5,4.3);win(s,x,a,5.9,8.9);win(s,x,a,10.3,11.7,1.8,{trans:0});}}
  // four corner pavilions, a storey taller, each with corner turrets and ogee caps
  const PH=19.8;
  for(const [px,pz,sx,sz] of[[X0-3,Z0-3,'w','n'],[X1-6,Z0-3,'e','n'],[X0-3,Z1-6,'w','s'],[X1-6,Z1-6,'e','s']]){const x0=px,x1=px+9,z0=pz,z1=pz+9,cx=px+4.5,cz=pz+4.5;
    block(A,x0,z0,x1,z1,0,H,T,STONE,{noTop:true});block(A2,x0,z0,x1,z1,H,PH,T,STONE,{noTop:true});top(L2,x0,z0,x1,z1,PH,4,LEAD);nav.block(x0-.2,z0-.2,x1+.2,z1+.2,0);
    block(A,x0-.25,z0-.25,x1+.25,z1+.25,0,.9,T,STONE2,{shade:.9});                                   // plinth
    for(const y of[4.9,9.6,14.4])band(y>H?A2:A,x0,z0,x1,z1,y,y+.32,.2,T,STONE2);
    band(A2,x0,z0,x1,z1,PH-.6,PH,.5,T,STONE2);
    for(const [ax,az,bx,bz] of[[x0,z1,x1,z1],[x0,z0,x1,z0],[x0,z0,x0,z1],[x1,z0,x1,z1]])balustrade(A2,ax,az,bx,bz,PH,T,STONE);
    const rows=[[1.5,4.3],[5.9,8.9],[10.6,13.6],[15.4,18.4]];
    for(const [y0,y1] of rows){for(const a of[cx-2.2,cx+2.2]){win(sz,sz==='n'?z0:z1,a,y0,y1,2.2);}for(const a of[cz-2.2,cz+2.2])win(sx,sx==='w'?x0:x1,a,y0,y1,2.2);}
    for(const [tx,tz] of[[x0,z0],[x1,z0],[x0,z1],[x1,z1]]){drum(A2,tx,tz,.95,PH,PH+3.2,T,STONE,10);lathe(L2,tx,tz,ogee(.95,PH+3.2,3.4),2,LEAD,12);block(L2,tx-.05,tz-.05,tx+.05,tz+.05,PH+6.5,PH+7.4,1,GOLD);}}
  // the raised hall in the middle (Wollaton's "prospect room"): tall windows all round, turrets at the corners
  const hx0=X0+12,hx1=X1-12,hz0=Z0+6,hz1=Z1-6,HH=22;
  block(A2,hx0,hz0,hx1,hz1,H,HH,T,STONE,{noTop:true});top(L2,hx0,hz0,hx1,hz1,HH,4,LEAD);
  band(A2,hx0,hz0,hx1,hz1,HH-.6,HH,.45,T,STONE2);
  for(const [ax,az,bx,bz] of[[hx0,hz1,hx1,hz1],[hx0,hz0,hx1,hz0],[hx0,hz0,hx0,hz1],[hx1,hz0,hx1,hz1]])balustrade(A2,ax,az,bx,bz,HH,T,STONE);
  for(const a of bays(hx0+1,hx1-1,3.6)){win('s',hz1,a,14.2,20.2,2.4,{trans:2});win('n',hz0,a,14.2,20.2,2.4,{trans:2});}
  for(const a of bays(hz0+1,hz1-1,3.6)){win('w',hx0,a,14.2,20.2,2.4,{trans:2});win('e',hx1,a,14.2,20.2,2.4,{trans:2});}
  for(const [tx,tz] of[[hx0,hz0],[hx1,hz0],[hx0,hz1],[hx1,hz1]]){drum(A2,tx,tz,1.5,H,HH+3.4,T,STONE,12);ringMerlons(A2,tx,tz,1.7,HH+3.4,.9,T,STONE,12);
    lathe(L2,tx,tz,ogee(1.5,HH+3.4,5),2,LEAD,14);block(L2,tx-.06,tz-.06,tx+.06,tz+.06,HH+8.2,HH+9.6,1,GOLD);
    for(const y of[15,19])window_(Gl2,A2,'s',tz+1.5,tx-.35,tx+.35,y,y+1.6,{tile:T,frame:STONE2,fw:.12,depth:.1,sill:false});}
  // clustered chimneys (tall Elizabethan stacks with moulded caps)
  for(const [x,z] of[[X0+9,Z0+3],[X1-9,Z0+3],[X0+9,Z1-3],[X1-9,Z1-3],[X0+3,(Z0+Z1)/2],[X1-3,(Z0+Z1)/2]]){
    block(A2,x-1.6,z-.7,x+1.6,z+.7,H,H+1.2,T,STONE2);for(const dx of[-1,0,1]){block(A2,x+dx*1-.38,z-.38,x+dx*1+.38,z+.38,H+1.2,H+5.6,1.4,'#c9a98a');block(A2,x+dx*1-.5,z-.5,x+dx*1+.5,z+.5,H+5.6,H+6,1.4,STONE2);}}
  // frontispiece: paired columns either side of the door, an entablature, a storey of windows and a strapwork crest
  const fz=Z1+.9;block(A,door-4.6,Z1,door-2.2,fz,0,H,T,STONE);block(A,door+2.2,Z1,door+4.6,fz,0,H,T,STONE);block(A,door-2.2,Z1,door+2.2,fz,4.9,H,T,STONE);
  for(const x of[door-3.4,door+3.4]){for(const dx of[-.55,.55])drum(A,x+dx,fz+.45,.32,.9,4.4,T,STONE2,12);block(A,x-1.1,fz-.1,x+1.1,fz+1,.0,.9,T,STONE2);}
  block(A,door-4.8,Z1,door+4.8,fz+1.1,4.4,4.95,T,STONE2,{shade:.95});
  window_(Gl,A,'s',fz,door-1.4,door+1.4,6,9,{tile:T,frame:STONE2,fw:.26,depth:.16,mull:2,trans:1});
  block(A2,door-4.8,Z1,door+4.8,fz+.4,H-.6,H,T,STONE2);
  { const cy=H,cx=door;q(A2,[cx-4,cy,fz+.01],[cx+4,cy,fz+.01],[cx,cy+3.4,fz+.01],[cx,cy+3.4,fz+.01],[[0,0],[8/T,0],[4/T,3.4/T],[4/T,3.4/T]],STONE);
    q(A2,[cx+4,cy,Z1-.4],[cx-4,cy,Z1-.4],[cx,cy+3.4,Z1-.4],[cx,cy+3.4,Z1-.4],[[0,0],[8/T,0],[4/T,3.4/T],[4/T,3.4/T]],STONE);
    for(const s of[-1,1])q(A2,[cx+s*4,cy,s>0?fz:Z1-.4],[cx+s*4,cy,s>0?Z1-.4:fz],[cx,cy+3.4,s>0?Z1-.4:fz],[cx,cy+3.4,s>0?fz:Z1-.4],[[0,0],[1,0],[1,1],[0,1]],STONE);
    lathe(L2,cx,(fz+Z1)/2,[[.45,cy+3.3],[.35,cy+3.9],[0,cy+4.6]],1,GOLD,10);}
  nav.block(door-4.7,Z1,door-2.1,fz+1.2,0);nav.block(door+2.1,Z1,door+4.7,fz+1.2,0);
  // forecourt: gravel, a round fountain the drive turns round, clipped yew hedges, stone balustrade on the forecourt edge
  top(Gv,X0-6,Z1+1,X1+6,Z1+19,.03,3,'#b4aa98');top(Gv,door-5,-41,door+5,-6,.03,3,'#b4aa98');
  for(let i=0;i<3;i++)block(A,door-5.5+i*.4,Z1+1+i*.55,door+5.5-i*.4,Z1+1.55+i*.55,0,.42-i*.14,T,STONE2,{shade:.92});
  { const fx=door,fz2=Z1+11;drum(A,fx,fz2,4.2,0,.75,T,STONE2,28);disc(A,fx,fz2,4.2,.75,T,STONE2,28);disc(Wt,fx,fz2,3.8,.62,2,'#5aa8c8',28);drum(A,fx,fz2,3.8,.3,.76,T,STONE2,28,{shade:.6});
    lathe(A,fx,fz2,[[.7,.6],[.45,1.6],[1.9,1.9],[1.9,2.2],[.35,2.3],[.3,3.2],[.9,3.4],[.9,3.6],[.15,3.7],[0,4.2]],T,STONE2,18);disc(Wt,fx,fz2,1.75,2.15,2,'#6ab8d8',18);nav.block(fx-4.4,fz2-4.4,fx+4.4,fz2+4.4,0);}
  for(const sd of[-1,1]){const x0=sd<0?X0-6:door+6,x1=sd<0?door-6:X1+6;balustrade(A,x0,Z1+19,x1,Z1+19,0,T,STONE,.9);nav.block(Math.min(x0,x1),Z1+18.8,Math.max(x0,x1),Z1+19.3,0);
    for(const z of[-50,-40,-30,-20])block(Hd,door+sd*9-2.2,z-.8,door+sd*9+2.2,z+.8,0,1.5,1.5,'#6a8a5a');}
  for(const [x0,z0,x1,z1] of[[X0-6,Z0-6,X0-4.5,Z1+1],[X1+4.5,Z0-6,X1+6,Z1+1],[X0-6,Z0-6,X1+6,Z0-4.5]]){block(Hd,x0,z0,x1,z1,0,1.8,1.5,'#5d7d50');nav.block(x0,z0,x1,z1,0);}
}

// ---------------- Castle Doom (Latveria) ----------------
export function doomExterior(c,LV,KP){const {K,nav}=c;const S=K.b('castle'),Pt=K.b('patina'),Gl=K.b('winglass'),L=K.b('solid'),Rk=K.b('crag'),St=K.b('setts');
  const {X0,X1,Z0,Z1,gate}=LV,T=3.2,WH=12.5,GR='#d6d4ce',GR2='#c4c1ba';const R=rng(1601);
  const lancet=(side,cc,a,y0,y1,w=1.2,o={})=>window_(Gl,S,side,cc,a-w/2,a+w/2,y0,y1,{tile:T,frame:'#b8b5ae',fw:.3,depth:.25,pointed:true,mull:w>1.6?1:0,...o});
  const spireAt=(x,z,r,y,h,seg=24)=>{spire(Pt,x,z,r,y,h,2.2,PAT,seg,{eave:.9});lathe(L,x,z,[[.25,y+h-.2],[.4,y+h+.4],[.2,y+h+.9],[.05,y+h+2.4],[0,y+h+2.6]],1,GOLD,8);};
  // curtain wall: battered plinth, wall, machicolation band, crenellated parapet (the old wall's nav stays; this is its skin)
  const wall=(ax,az,bx,bz,gapC)=>{const horiz=az===bz,segs=gapC!=null?[[horiz?ax:az,gapC-3],[gapC+3,horiz?bx:bz]]:[[horiz?ax:az,horiz?bx:bz]];
    for(const [s0,s1] of segs){const p=v=>horiz?[v,az]:[ax,v];const [x0,z0]=p(s0),[x1,z1]=p(s1),t=1.4;
      const bx0=horiz?x0:x0-t,bx1=horiz?x1:x0+t,bz0=horiz?z0-t:z0,bz1=horiz?z0+t:z1;
      block(S,bx0,bz0,bx1,bz1,0,WH,T,GR,{noTop:true});top(S,bx0,bz0,bx1,bz1,WH,T,GR2);
      // battered (sloping) plinth on both faces
      for(const sg of[-1,1]){const o=2.2;if(horiz){const z=z0+sg*t,zo=z+sg*o;sg>0?q(S,[x0,0,zo],[x1,0,zo],[x1,3.4,z],[x0,3.4,z],[[x0/T,0],[x1/T,0],[x1/T,1.2],[x0/T,1.2]],GR2):q(S,[x1,0,zo],[x0,0,zo],[x0,3.4,z],[x1,3.4,z],[[x1/T,0],[x0/T,0],[x0/T,1.2],[x1/T,1.2]],GR2);}
        else{const x=x0+sg*t,xo=x+sg*o;sg>0?q(S,[xo,0,z1],[xo,0,z0],[x,3.4,z0],[x,3.4,z1],[[z1/T,0],[z0/T,0],[z0/T,1.2],[z1/T,1.2]],GR2):q(S,[xo,0,z0],[xo,0,z1],[x,3.4,z1],[x,3.4,z0],[[z0/T,0],[z1/T,0],[z1/T,1.2],[z0/T,1.2]],GR2);}}
      // machicolation: a corbelled gallery projecting outward, then the parapet with merlons on its outer edge
      const out=horiz?(az>(Z0+Z1)/2?1:-1):(ax>(X0+X1)/2?1:-1);
      const mx0=horiz?x0:(out>0?x0+t:x0-t-.9),mx1=horiz?x1:(out>0?x0+t+.9:x0-t),mz0=horiz?(out>0?z0+t:z0-t-.9):z0,mz1=horiz?(out>0?z0+t+.9:z0-t):z1;
      block(S,mx0,mz0,mx1,mz1,WH-1.4,WH+1.1,T,GR);
      const L2=horiz?x1-x0:z1-z0;for(let s=.6;s<L2;s+=1.8){const a=(horiz?x0:z0)+s;horiz?block(S,a-.3,Math.min(mz0,mz1),a+.3,Math.max(mz0,mz1),WH-2.4,WH-1.4,T,GR2):block(S,Math.min(mx0,mx1),a-.3,Math.max(mx0,mx1),a+.3,WH-2.4,WH-1.4,T,GR2);}
      const ex=horiz?[x0,(out>0?mz1:mz0)-out*.35,x1,(out>0?mz1:mz0)-out*.35]:[(out>0?mx1:mx0)-out*.35,z0,(out>0?mx1:mx0)-out*.35,z1];merlons(S,ex[0],ex[1],ex[2],ex[3],WH+1.1,1.5,.7,T,GR,1.4,.9);
      // arrow slits
      for(let s=4;s<L2-3;s+=7){const a=(horiz?x0:z0)+s,side=horiz?(out>0?'s':'n'):(out>0?'e':'w'),cc=horiz?z0+out*t:x0+out*t;window_(Gl,S,side,cc,a-.18,a+.18,5,7.6,{tile:T,frame:GR2,fw:.2,depth:.2,sill:false});}}};
  wall(X0,Z0,X1,Z0);wall(X0,Z0,X0,Z1);wall(X1,Z0,X1,Z1);wall(X0,Z1,X1,Z1,gate);
  // corner towers: battered drum, machicolated crown, tall copper-patina spire
  const tower=(x,z,r,h,sp)=>{drum(S,x,z,r+1.4,0,4,T,GR2,24,{r1:r});drum(S,x,z,r,4,h,T,GR,24);drum(S,x,z,r+.7,h-1.2,h+.4,T,GR,24);
    for(let k=0;k<16;k++){const a=k/16*Math.PI*2,cx=x+Math.cos(a)*(r+.35),cz=z+Math.sin(a)*(r+.35);block(S,cx-.25,cz-.25,cx+.25,cz+.25,h-2.2,h-1.2,T,GR2);}
    drum(S,x,z,r+.7,h+.4,h+1.6,T,GR,24);spireAt(x,z,r+.5,h+1.6,sp);nav.block(x-r-1.4,z-r-1.4,x+r+1.4,z+r+1.4,0);
    for(const [a,y] of[[.6,7],[2.2,11],[3.9,15],[5.1,9]]){const wx=x+Math.cos(a)*r,wz=z+Math.sin(a)*r,side=Math.abs(Math.cos(a))>Math.abs(Math.sin(a))?(Math.cos(a)>0?'e':'w'):(Math.sin(a)>0?'s':'n');
      if(y<h-3)window_(Gl,S,side,(side==='e'||side==='w')?wx:wz,(side==='e'||side==='w')?wz-.3:wx-.3,(side==='e'||side==='w')?wz+.3:wx+.3,y,y+1.8,{tile:T,frame:GR2,fw:.22,depth:.3,pointed:true,sill:false});}};
  for(const [x,z] of[[X0,Z0],[X1,Z0],[X0,Z1],[X1,Z1]])tower(x,z,6.5,22,17);
  for(const x of[(X0+gate)/2,(gate+X1)/2]){tower(x,Z0,4.4,17,11);}
  for(const z of[(Z0+Z1)/2]){tower(X0,z,4.4,17,11);tower(X1,z,4.4,17,11);}
  // gatehouse: twin drum towers, a block over the gate with a lancet window and the Doom banner niches
  for(const x of[gate-8,gate+8])tower(x,Z1+1,3.6,20,12);   // battered base reaches gate +-3, the opening stays 6 m
  block(S,gate-4,Z1-1.6,gate+4,Z1+2.4,5.2,17,T,GR,{noTop:true});top(S,gate-4,Z1-1.6,gate+4,Z1+2.4,17,T,GR2);merlons(S,gate-4,Z1+2.1,gate+4,Z1+2.1,17,1.5,.6,T,GR,1.2,.8);
  lancet('s',Z1+2.4,gate,9.5,13.5,2.2);block(S,gate-3.6,Z1+2.4,gate+3.6,Z1+2.9,4.9,5.6,T,GR2);
  for(let i=0;i<5;i++){const a=Math.PI*i/4,r=3.2;block(S,gate+Math.cos(a)*r-.35,Z1+2.4,gate+Math.cos(a)*r+.35,Z1+2.8,5.2-0+Math.sin(a)*0,5.2+.5,T,GR2);}
  for(const x of[gate-8,gate+8]){q(L,[x-1.1,6,Z1+5.05],[x+1.1,6,Z1+5.05],[x+1.1,14,Z1+5.05],[x-1.1,14,Z1+5.05],[[0,0],[1,0],[1,1],[0,1]],'#2c6a44');q(L,[x-.15,6,Z1+5.1],[x+.15,6,Z1+5.1],[x+.15,14,Z1+5.1],[x-.15,14,Z1+5.1],[[0,0],[1,0],[1,1],[0,1]],GOLD);}
  // the keep (throne hall): taller walls, buttresses, two rows of lancets, a steep patina roof with corner bartizans
  const {X0:k0,X1:k1,Z0:kz0,Z1:kz1,door:kd}=KP,KH=24;
  block(S,k0-.6,kz0-.6,k1+.6,kz1+.6,18,KH,T,GR,{noTop:true});band(S,k0,kz0,k1,kz1,KH-.8,KH,.9,T,GR2);
  for(let x=k0+4;x<k1-2;x+=5.2){if(Math.abs(x-kd)<4)continue;block(S,x-.6,kz1,x+.6,kz1+1.8,0,KH-3,T,GR2);q(S,[x-.6,KH-3,kz1+1.8],[x+.6,KH-3,kz1+1.8],[x+.6,KH-1,kz1],[x-.6,KH-1,kz1],[[0,0],[.4,0],[.4,.7],[0,.7]],GR2);nav.block(x-.7,kz1,x+.7,kz1+1.9,0);
    lancet('s',kz1,x+2.6,5.6,10.6,1.6);lancet('s',kz1,x+2.6,13.4,19.6,1.6);}
  for(let z=kz0+5;z<kz1-2;z+=6){for(const [s,x] of[['w',k0],['e',k1]]){lancet(s,x,z,6,10.8,1.3);lancet(s,x,z,14,20,1.3);}}
  hip(Pt,k0-.9,kz0-.9,k1+.9,kz1+.9,KH,15,2.2,PAT,.6);
  for(let x=k0+6;x<k1-4;x+=8){q(Pt,[x-1.2,KH+2,kz1+.4],[x+1.2,KH+2,kz1+.4],[x,KH+5,kz1-1.6],[x,KH+5,kz1-1.6],[[0,0],[1,0],[.5,1],[.5,1]],PAT2);window_(Gl,S,'s',kz1-.6,x-.5,x+.5,KH+1.2,KH+2.4,{tile:T,frame:GR2,fw:.15,depth:.1,sill:false});}
  for(const [x,z] of[[k0,kz0],[k1,kz0],[k0,kz1],[k1,kz1]]){lathe(S,x,z,[[.6,13],[2.6,17],[2.6,KH+4]],T,GR2,16);drum(S,x,z,2.9,KH+3.4,KH+4.4,T,GR,16);spireAt(x,z,2.6,KH+4.4,11,18);}
  // the great tower (Doom's donjon) behind the hall: square, machicolated, four bartizans and the tallest spire in Latveria
  const tx0=534,tx1=546,tz0=-165,tz1=-153,TH=50,tc=-159;
  block(S,tx0-1.4,tz0-1.4,tx1+1.4,tz1+1.4,0,5,T,GR2,{noTop:true});block(S,tx0,tz0,tx1,tz1,5,TH,T,GR,{noTop:true});
  block(S,tx0-1,tz0-1,tx1+1,tz1+1,TH-1.5,TH+.6,T,GR);for(let s=tx0-.6;s<=tx1+.6;s+=1.6){block(S,s-.25,tz1,s+.25,tz1+1,TH-2.6,TH-1.5,T,GR2);block(S,s-.25,tz0-1,s+.25,tz0,TH-2.6,TH-1.5,T,GR2);}
  merlons(S,tx0-.7,tz1+.7,tx1+.7,tz1+.7,TH+.6,1.6,.6,T,GR,1.2,.8);merlons(S,tx0-.7,tz0-.7,tx1+.7,tz0-.7,TH+.6,1.6,.6,T,GR,1.2,.8);merlons(S,tx0-.7,tz0-.7,tx0-.7,tz1+.7,TH+.6,1.6,.6,T,GR,1.2,.8);merlons(S,tx1+.7,tz0-.7,tx1+.7,tz1+.7,TH+.6,1.6,.6,T,GR,1.2,.8);
  for(let y=26;y<TH-4;y+=6.5){lancet('s',tz1,540,y,y+3.6,1.6);lancet('e',tx1,tc,y,y+3.6,1.4);lancet('w',tx0,tc,y,y+3.6,1.4);}
  for(const [x,z] of[[tx0,tz0],[tx1,tz0],[tx0,tz1],[tx1,tz1]]){lathe(S,x,z,[[.4,TH-8],[2.2,TH-4],[2.2,TH+3]],T,GR2,16);drum(S,x,z,2.5,TH+2.6,TH+3.6,T,GR,16);spireAt(x,z,2.3,TH+3.6,10,18);}
  block(S,536,tc-4,544,tc+4,TH,TH+6,T,GR);spireAt(540,tc,5.4,TH+6,26,24);
  nav.block(tx0-1.5,tz0-1.5,tx1+1.5,tz1+1.5,0);
  // the crag the castle stands on: grey rock outcrops round the walls (outside the walk-in area)
  const boulder=(x,z,r,h)=>{const n=7,prof=[];for(let i=0;i<=n;i++){const t=i/n;prof.push([r*(1-.85*t*t)*(.85+R()*.3),h*t]);}prof.push([0,h*1.02]);lathe(Rk,x,z,prof,4,'#c8c6c0',9);nav.block(x-r,z-r,x+r,z+r,0);};
  for(let i=0;i<46;i++){const side=i%4,t=R();let x,z;if(side===0){x=X0-4+t*(X1-X0+8);z=Z0-6-R()*10;}else if(side===1){x=X0-6-R()*9;z=Z0+t*(Z1-Z0);}else if(side===2){x=X1+6+R()*9;z=Z0+t*(Z1-Z0);}else{x=X0+t*(X1-X0);z=Z1+7+R()*4;if(Math.abs(x-gate)<24)continue;}
    boulder(x,z,2.5+R()*4.5,2+R()*7);}
  // courtyard setts instead of the flat cobble
  top(St,X0+1.5,Z0+1.5,X1-1.5,Z1-1.5,.012,2.4,'#ffffff');   // under the throne hall's own floor (.02+)
}

// ---------------- interiors (owner, 2026-12-12: "I need interiors done too") ----------------
const PI=Math.PI;

// Wayne Manor's great hall: chequered marble down the middle, parquet in the wings, oak panelling, a real staircase with a red runner,
// a stone fireplace with a mirror over it, a sitting area, the dining table, the library wall, statues, paintings, a crystal chandelier.
export function wayneInterior(c,W){const {K,nav}=c,G=c.gWayne;const A=K.b('ashlar'),Pq=K.b('parquet'),Ck=K.b('checker'),Pn=K.b('panel'),Vv=K.b('velvet'),L=K.b('solid'),E=K.b('emit');
  const {X0,X1,Z0,Z1,door}=W,x0=X0+.3,x1=X1-.3,z0=Z0+.3,z1=Z1-.3,OAK='#ffffff',GOLD='#d4a017';
  // floors
  top(Pq,x0,z0,x1,z1,.02,3,'#ffffff');top(Ck,346,-79.6,366,z1,.035,2.4,'#ffffff');
  for(const x of[345.8,366])block(L,x,-79.6,x+.2,z1,0,.045,1,'#3a2414');
  top(Vv,353.6,-79.6,358.4,z1,.05,1.4,'#ffffff');for(const x of[353.45,358.4])block(L,x,-79.6,x+.15,z1,0,.055,1,GOLD);
  // panelling to 3.2 m with stiles and a dado rail; the door and the fireplace left clear
  const panel=(ax,az,bx,bz)=>{block(Pn,ax,az,bx,bz,0,3.2,2.4,OAK,{shade:.85});const horiz=Math.abs(bz-az)<.5,L2=horiz?bx-ax:bz-az;
    for(let s=0;s<=L2+.01;s+=1.5){const a=(horiz?ax:az)+Math.min(s,L2);horiz?block(Pn,a-.06,az-.05,a+.06,bz+.05,.2,3,1,'#c8a88a'):block(Pn,ax-.05,a-.06,bx+.05,a+.06,.2,3,1,'#c8a88a');}
    block(Pn,ax-.08,az-.08,bx+.08,bz+.08,3.2,3.38,1,'#c8a88a');block(Pn,ax-.04,az-.04,bx+.04,bz+.04,0,.25,1,'#6a4a32');};
  panel(x0,z0,x1,z0+.14);panel(x0,z1-.14,door-2,z1);panel(door+2,z1-.14,x1,z1);panel(x1-.14,z0,x1,z1);panel(x0,z0,x0+.14,-77.6);panel(x0,-70.4,x0+.14,z1);
  // grand staircase up to the north landing: solid steps, red runner on treads and risers, oak balusters, newel posts
  for(let i=0;i<8;i++){const zf=-79.6-i*1.1,y=(i+1)*.5;block(A,344,z0,368,zf,i*.5,y,2.6,'#fff8ec',{shade:.86});
    top(Vv,352,zf-1.1,360,zf,y+.006,1.4,'#ffffff');face(Vv,352,zf+.006,360,zf+.006,i*.5,y,1.4,'#ffffff',{shade:.85});
    for(const x of[344.25,367.75]){lathe(Pn,x,zf-.55,[[.07,y],[.09,y+.15],[.045,y+.3],[.06,y+.7],[.04,y+.9],[0,y+.92]],1,'#c8a88a',6);block(Pn,x-.07,zf-1.12,x+.07,zf+.02,y+.9,y+1.02,1,'#a07a5a');}}
  for(const x of[344.25,367.75]){block(Pn,x-.22,-79.95,x+.22,-79.4,0,1.3,1,'#a07a5a');lathe(Pn,x,-79.68,[[.2,1.3],[.24,1.4],[.12,1.5],[.16,1.62],[0,1.75]],1,'#c8a88a',10);}
  nav.block(343.8,Z0,368.2,-79.3,0);
  // fireplace on the west wall: stone surround, firebox, fire, mantel, overmantel with a gilt mirror, clock and candlesticks
  { const fx=x0,zc=-74;block(A,fx,zc-3.4,fx+1.1,zc-2.2,0,2.7,2.6,'#fff8ec');block(A,fx,zc+2.2,fx+1.1,zc+3.4,0,2.7,2.6,'#fff8ec');
    block(A,fx,zc-3.4,fx+1.2,zc+3.4,2.7,3.35,2.6,'#fff8ec');block(A,fx,zc-3.6,fx+1.45,zc+3.6,3.35,3.55,2.6,'#efe2c8');
    block(L,fx,zc-2.2,fx+.35,zc+2.2,0,2.7,1,'#16110d');block(A,fx+1.1,zc-3.7,fx+2.5,zc+3.7,0,.08,2.6,'#e6dcc6');
    for(const dz of[-.6,0,.6])block(L,fx+.5,zc+dz-.12,fx+1.3,zc+dz+.12,.12,.36,1,'#3a2414');
    for(const [dz,h] of[[-.5,.9],[0,1.25],[.45,.8],[-.2,.6],[.25,1]])lathe(E,fx+.85,zc+dz,[[.22,.3],[.12,.3+h*.6],[0,.3+h]],1,'#ff8a2a',6);
    block(A,fx,zc-2.5,fx+.45,zc+2.5,3.55,8,2.6,'#fff8ec');place(G,'mirror',fx+.5,4.3,zc,PI/2);
    place(G,'mclock',fx+1.05,3.55,zc,PI/2);for(const dz of[-2.6,2.6])place(G,'candles',fx+1.05,3.55,zc+dz,PI/2);
    nav.block(fx,zc-3.8,fx+2.6,zc+3.8,0);}
  // sitting area by the fire
  top(K.b('cloth'),333.8,-79.2,341.4,-68.8,.06,2,'#c8a088');
  place(G,'sofa',339.8,.06,-74,-PI/2);place(G,'armchair',336.6,.06,-78,0);place(G,'armchair',336.6,.06,-70,PI);place(G,'gtable',336.8,.06,-74,0,{w:1.3});
  nav.block(333.9,-79.2,341.2,-68.8,0);
  // dining table (east wing, between the library corner and the bathroom) with eight chairs and a chandelier over it
  { const tx=372.4,tz=-69.6;place(G,'dtable',tx,0,tz,0,{w:3.6});for(const dx of[-1.2,0,1.2]){place(G,'dchair',tx+dx,0,tz+1.25,PI);place(G,'dchair',tx+dx,0,tz-1.25,0);}
    place(G,'dchair',tx-2.3,0,tz,PI/2);place(G,'dchair',tx+2.3,0,tz,-PI/2);place(G,'chand1',tx,5.6,tz);block(L,tx-.03,tz-.03,tx+.03,tz+.03,7.2,12.6,1,'#2a2418');
    for(const dx of[-.9,.9])place(G,'candles',tx+dx,.79,tz);nav.block(tx-2.9,tz-1.9,tx+2.9,tz+1.9,0);}
  // library wall (east): gothic bookcases, a reading corner
  for(const z of[-85.6,-81.6,-77.6,-73.6,-69.6])place(G,'gcab',x1-.35,0,z,-PI/2);nav.block(x1-1.2,-87.2,x1,-68,0);
  top(K.b('velvet'),371.6,-84.6,377.2,-75.6,.06,1.6,'#a08070');place(G,'armchair',375,.06,-83,0);place(G,'armchair',375,.06,-77.4,PI);place(G,'gtable',375,.06,-80.2,0,{w:1.1});
  place(G,'lantern',375,.56,-80.2,0,{h:.45});nav.block(373.6,-84.2,376.4,-76.4,0);
  // statues and busts flanking the stairs, the grandfather clock (the way down), consoles by the door, paintings
  block(A,336.4,z0,338.6,z0+2,0,.9,2.6,'#efe2c8');place(G,'statue',337.5,.9,z0+1,0);nav.block(336.3,z0,338.7,z0+2.1,0);
  for(const x of[341.6,377.4]){lathe(A,x,z0+.8,[[.42,0],[.42,.15],[.26,.3],[.2,1],[.34,1.15],[.34,1.25],[0,1.25]],2.6,'#efe2c8',12);place(G,'bust',x,1.25,z0+.8,0);nav.block(x-.5,z0,x+.5,z0+1.3,0);}
  place(G,'clock',373.3,0,z0+.45,0);nav.block(371.9,Z0,374.7,-86.5,0);
  for(const x of[door-8,door+8]){place(G,'console',x,0,z1-.45,PI,{w:1.7});nav.block(x-1,z1-.9,x+1,z1,0);}
  place(G,'horse',door-8,.85,z1-.45,PI);place(G,'vase',door+8,.85,z1-.45,PI);
  for(const x of[349,356,363])place(G,'frame',x,5.4,z0+.05,0,{h:2.2});
  for(const z of[-84,-64])place(G,'frame',x0+.05,4.1,z,PI/2,{h:1.6});for(const z of[-83.6,-75.6])place(G,'frame',x1-.05,4.3,z,-PI/2,{h:1.5});
  place(G,'chand3',356,8.2,-71);block(L,355.97,-71.03,356.03,-70.97,10.5,12.6,1,'#2a2418');
  // the study (owner, 2026-12-13: "the manor's study"), west of the stairs: an oak writing desk with his chair behind it, a lamp, books,
  // a chess game on a side table between two armchairs, a gothic cabinet on the wall, a rug under it all
  { top(K.b('velvet'),332.4,-86.2,343.4,-79.8,.06,1.6,'#8a6a5a');
    place(G,'wtable',337.6,.06,-84.2,0,{w:1.7});place(G,'wchair',337.6,.06,-85.3,0);
    place(G,'lantern',336.9,.86,-84.3,0,{h:.4});place(G,'booksK',338.3,.86,-84.3,.4,{w:.3});place(G,'pframe',338.0,.86,-84.55,0);
    nav.block(336.5,-86.2,338.7,-83.6,0);
    place(G,'gcab',x0+.35,0,-83.4,PI/2);nav.block(x0,-84.8,x0+1,-82,0);
    place(G,'gtable',340.4,.06,-81.4,0,{w:.9});place(G,'chess',340.4,.56,-81.4,.3,{w:.42});
    place(G,'armchair',339.1,.06,-81.4,PI/2);place(G,'armchair',341.7,.06,-81.4,-PI/2);nav.block(338.5,-82.1,342.3,-80.7,0);
    place(G,'teaset',337.6,.86,-83.75,0,{w:.4});}}

// Doom's throne hall: flagstones, a black marble aisle with a green runner, a stepped dais and a high gothic throne, stone columns,
// lancet windows glowing on the inside walls, green banners, iron chandeliers, braziers, gothic statues.
export function doomInterior(c,KP){const {K,nav}=c,G=c.gCity;const S=K.b('castle'),F=K.b('flags'),Bm=K.b('blackmarble'),Cl=K.b('cloth'),L=K.b('solid'),E=K.b('emit'),Gl=K.b('winglass');
  const {X0,X1,Z0,Z1,door}=KP,x0=X0+.3,x1=X1-.3,z0=Z0+.3,z1=Z1-.3,GR='#d6d4ce',GR2='#c4c1ba',GOLD='#d4a017',IRON='#26282a';
  top(F,x0,z0,x1,z1,.02,3,'#e8e6e0');top(Bm,534,-145.6,546,z1,.035,2.4,'#ffffff');top(Cl,538.2,-145.6,541.8,z1,.05,1.4,'#ffffff');
  for(const x of[533.85,546])block(L,x,-145.6,x+.15,z1,0,.045,1,GOLD);
  // dais (three steps up to the throne)
  for(let i=0;i<3;i++){const zf=-145.6-i*1,y=(i+1)*.3;block(S,532-i*.6+1.2,z0,548+i*.6-1.2,zf,i*.3,y,3.2,GR2,{shade:.86});top(Cl,538.2,zf-1,541.8,zf,y+.006,1.4,'#ffffff');face(Cl,538.2,zf+.006,541.8,zf+.006,i*.3,y,1.4,'#ffffff',{shade:.85});}
  nav.block(532,z0,548,-145.4,0);
  // the throne: iron frame, green cloth, a tall pointed back, gold finials and Doom's gold disc
  { const tz=-149.4,y=.9;block(L,538.7,tz-.9,541.3,tz+.8,y,y+.55,1,IRON);top(Cl,538.9,tz-.7,541.1,tz+.7,y+.56,.8,'#ffffff');
    for(const x of[538.5,541.5]){block(L,x-.22,tz-.9,x+.22,tz+.8,y,y+1.25,1,IRON);lathe(E,x,tz+.7,[[.1,y+1.25],[.14,y+1.38],[0,y+1.55]],1,GOLD,8);}
    block(L,538.5,tz-1.15,541.5,tz-.85,y,y+5.2,1,IRON);face(Cl,538.75,tz-.84,541.25,tz-.84,y+.6,y+4.9,1,'#ffffff');
    q(L,[538.5,y+5.2,tz-.84],[541.5,y+5.2,tz-.84],[540,y+6.8,tz-.84],[540,y+6.8,tz-.84],[[0,0],[1,0],[.5,1],[.5,1]],IRON);
    q(L,[541.5,y+5.2,tz-1.16],[538.5,y+5.2,tz-1.16],[540,y+6.8,tz-1.16],[540,y+6.8,tz-1.16],[[0,0],[1,0],[.5,1],[.5,1]],IRON);
    for(const x of[538.5,541.5])lathe(E,x,tz-1,[[.12,y+5.2],[.18,y+5.45],[.05,y+5.8],[0,y+6.2]],1,GOLD,8);lathe(E,540,tz-1,[[.1,y+6.7],[.16,y+6.95],[0,y+7.5]],1,GOLD,8);
    { const r=.55,cy=y+4.1,n=16;for(let k=0;k<n;k++){const a0=k/n*PI*2,a1=(k+1)/n*PI*2;q(E,[540,cy,tz-.82],[540,cy,tz-.82],[540+Math.cos(a1)*r,cy+Math.sin(a1)*r,tz-.82],[540+Math.cos(a0)*r,cy+Math.sin(a0)*r,tz-.82],[[0,0],[0,0],[1,1],[0,1]],GOLD);}}}
  // columns: square plinth, round shaft, flared capital, abacus
  for(const x of[527,533,547,553])for(const z of[-142,-133,-126]){block(S,x-.95,z-.95,x+.95,z+.95,0,1,3.2,GR2);
    lathe(S,x,z,[[.78,1],[.7,1.25],[.68,12.4],[.78,12.7],[1.15,13.6],[1.15,13.7]],3.2,GR,16);block(S,x-1.25,z-1.25,x+1.25,z+1.25,13.7,14.2,3.2,GR2);nav.block(x-1,z-1,x+1,z+1,0);}
  // lancet windows glowing on the inside walls (they match the outside ones)
  const lan=(side,cc,a,y0,y1,w)=>window_(Gl,S,side,cc,a-w/2,a+w/2,y0,y1,{tile:3.2,frame:GR2,fw:.3,depth:.25,pointed:true,sill:true});
  for(let z=X0===521?Z0+5:Z0+5;z<Z1-2;z+=6){lan('e',x0,z,6,10.8,1.3);lan('e',x0,z,14,17.5,1.3);lan('w',x1,z,6,10.8,1.3);lan('w',x1,z,14,17.5,1.3);}
  for(let x=X0+4;x<X1-2;x+=5.2){if(Math.abs(x-door)<4)continue;lan('n',z1,x+2.6,5.6,10.6,1.6);lan('n',z1,x+2.6,13.4,17.5,1.6);}
  // banners: two tall ones behind the throne, one between each pair of side windows
  const banner=(side,cc,a,y0,y1,w=1.8)=>{const h=(side==='s')?[a-w/2,cc,a+w/2,cc]:side==='e'?[cc,a+w/2,cc,a-w/2]:[cc,a-w/2,cc,a+w/2];
    face(Cl,h[0],h[1],h[2],h[3],y0,y1,1.6,'#ffffff',{shade:1});const g=w*.1,hh=side==='s'?[a-g/2,cc+.01,a+g/2,cc+.01]:side==='e'?[cc+.01,a+g/2,cc+.01,a-g/2]:[cc-.01,a-g/2,cc-.01,a+g/2];face(E,hh[0],hh[1],hh[2],hh[3],y0,y1,1,GOLD,{shade:1});
    lathe(L,(h[0]+h[2])/2,(h[1]+h[3])/2,[[.06,y1+.05],[.06,y1+.2],[0,y1+.25]],1,IRON,6);};
  for(const x of[534,546])banner('s',z0+.02,x,3,13.5,2.4);
  for(let z=Z0+8;z<Z1-2;z+=6){banner('e',x0+.02,z,4,12.5);banner('w',x1-.02,z,4,12.5);}
  // braziers: iron tripods with fire
  for(const [x,z] of[[535,-124.5],[545,-124.5],[530.5,-146.6],[549.5,-146.6]]){for(let k=0;k<3;k++){const a=k/3*PI*2;block(L,x+Math.cos(a)*.35-.04,z+Math.sin(a)*.35-.04,x+Math.cos(a)*.35+.04,z+Math.sin(a)*.35+.04,0,1.1,1,IRON);}
    lathe(L,x,z,[[.15,.95],[.55,1.15],[.6,1.35],[0,1.36]],1,IRON,12);for(const [dx,dz,h] of[[0,0,1],[.2,.1,.7],[-.18,.14,.6],[.05,-.2,.75]])lathe(E,x+dx,z+dz,[[.2,1.3],[.1,1.3+h*.6],[0,1.3+h]],1,'#ff8a2a',6);nav.block(x-.7,z-.7,x+.7,z+.7,0);}
  // iron chandeliers on chains, statues by the dais, cabinets by the door
  for(const z of[-138.5,-128.5]){place(G,'chand2',540,9.5,z,0,{h:2.4});block(L,539.97,z-.03,540.03,z+.03,11.8,18,1,IRON);}
  for(const x of[530.6,549.4]){block(S,x-1,z0+1,x+1,z0+3,0,1.1,3.2,GR2);place(G,'statue',x,1.1,z0+2,0,{h:2.8});nav.block(x-1.1,z0+.9,x+1.1,z0+3.1,0);}
  // arms on the side walls under the banners (a kite shield between two swords), lion heads either side of the throne, treasure chests
  // by the door, lantern chandeliers over the side aisles (owner, 2026-12-13: "a throne room for Latveria")
  for(const z of[Z0+8,Z0+20])for(const [x,yaw,sg] of[[x0+.08,PI/2,1],[x1-.08,-PI/2,-1]]){place(G,'shield',x+sg*.05,2.2,z,yaw);
    for(const dz of[-.7,.7])place(G,'estoc',x+sg*.05,2.0,z+dz,yaw);}
  for(const x of[537.2,542.8])place(G,'lion',x,6.4,z0+.05,0);
  for(const [x,yaw] of[[523.6,PI/2],[556.4,-PI/2]]){place(G,'chest',x,0,-131.2,yaw);nav.block(x-.7,-132,x+.7,-130.4,0);}   // south of the keep's bathroom / kitchen (amenities.js, from -128.5)
  for(const x of[530,550]){place(G,'lchand',x,9.2,-134,0);block(L,x-.03,-134.03,x+.03,-133.97,10.4,18,1,IRON);}
  // (moved 2026-12-13 from z -124.6, where they stood inside the keep's bathroom and kitchen, amenities.js)
  for(const [x,yaw] of[[x0+.4,PI/2],[x1-.4,-PI/2]]){place(G,'gcab',x,0,-137,yaw);nav.block(x<540?x0:x1-1.4,-138.2,x<540?x0+1.4:x1,-135.8,0);}   // each cabinet blocks only its own wall (it used to span the hall and seal the throne room off)
}
