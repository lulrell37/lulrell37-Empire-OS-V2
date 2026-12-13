// Stephanie's villa, her lab under it and Abraham's chapel, rebuilt for realism (owner, 2026-12-13: "i forgot to tell you about
// stepahnie house and lab and abraham chaple, can we do those also"). Original designs in real-world styles:
//  - the villa: a contemporary modernist house (white render, walnut cladding, floor-to-ceiling glazing in thin dark frames, flat
//    roof slabs with deep overhangs, a set-back upper storey, a travertine pool terrace). Inside: travertine floors, a walnut gallery
//    with a glass balustrade, a terrazzo kitchen island, a lounge facing a walnut media wall, a dining table under pendants.
//  - the lab: the same rooms and sci-fi kit (reactor, clone tubes, robots) fitted out like a real research lab: epoxy floor, white
//    wall panels, steel benches, desks with microscopes, shelving, tool chests, industrial lamps.
//  - the chapel: an English Gothic Revival parish church: coursed stone, steep slate roof, buttresses, paired lancets with stained
//    glass, a west tower with angle buttresses, belfry, battlements and a broach spire, a gabled porch, a lychgate and a churchyard.
//    Inside: stone flags, a red aisle runner, oak pews with ends and kneelers, a raised chancel with a rail, altar, pulpit, lectern, font.
// What lifts off while he is inside: the villa's roof and upper storey (_hv), the chapel's roof and gables (_hc) (main.js).
import {col} from './util.js';
import {place,tint} from './estateProps.js';
import {block,top,drum,lathe,spire,gable,merlons,window_,q} from './arch.js';

const PI=Math.PI,W='#ffffff',BR='#2a2b2f';
// a slab with an underside, so an overhang reads from below
const under=(b,x0,z0,x1,z1,y,t,c)=>q(b,[x0,y,z0],[x1,y,z0],[x1,y,z1],[x0,y,z1],[[x0/t,z0/t],[x1/t,z0/t],[x1/t,z1/t],[x0/t,z1/t]],c);
const slab=(b,x0,z0,x1,z1,y0,y1,t,c,shade=.9)=>{block(b,x0,z0,x1,z1,y0,y1,t,c,{shade});under(b,x0,z0,x1,z1,y0,t,c);};
// a band round a footprint's outer faces (walls are 0.6 m thick on the footprint line), o out from the wall
const ring=(b,x0,z0,x1,z1,y0,y1,o,t,c)=>{const X0=x0-.3,X1=x1+.3,Z0=z0-.3,Z1=z1+.3;
  slab(b,X0-o,Z0-o,X1+o,Z0,y0,y1,t,c);slab(b,X0-o,Z1,X1+o,Z1+o,y0,y1,t,c);slab(b,X0-o,Z0,X0,Z1,y0,y1,t,c);slab(b,X1,Z0,X1+o,Z1,y0,y1,t,c);};
const cord=(b,x,z,y0,y1)=>block(b,x-.012,z-.012,x+.012,z+.012,y0,y1,1,'#1a1a1c');

// ---------------- Stephanie's villa ----------------
export function villaExterior(c,M){const {K,nav}=c,G=c.gCity;
  const R=K.b('render'),Wn=K.b('walnut'),Gl=K.b('winglass'),L=K.b('solid'),Tv=K.b('travertine'),Hd=K.b('hedge'),Gv=K.b('gravel'),Wt=K.b('glass'),E=K.b('emit'),Tl=K.b('labwall');
  const R2=K.b('render_hv'),Wn2=K.b('walnut_hv'),Gl2=K.b('winglass_hv'),L2=K.b('solid_hv');
  const {X0,X1,Z0,Z1,door}=M,H=7.6,N=Z0-.3,S=Z1+.3,WX=X0-.3,EX=X1+.3;
  const win=(side,cc,a0,a1,y0,y1,mull=0,hi=false)=>window_(hi?Gl2:Gl,hi?L2:L,side,cc,a0,a1,y0,y1,{tile:2,frame:BR,fw:.1,depth:.12,sill:false,mull,trans:0});
  // dark stone plinth, the first-floor slab line round the house, the thin flat roof with a deep overhang
  ring(L,X0,Z0,X1,Z1,0,.32,.05,1,'#3c3d40');ring(R,X0,Z0,X1,Z1,3.95,4.3,1.1,4,W);
  slab(R2,WX-1.6,N-1.6,EX+1.6,S+1.6,H,H+.45,4,W);
  // set-back upper storey: walnut-clad box, glass to the front and the garden, its own overhanging roof; glass balustrade round the roof terrace
  { const ux0=416,ux1=450,uz0=27,uz1=50,y0=H+.45,y1=H+3.9;block(Wn2,ux0,uz0,ux1,uz1,y0,y1,2.4,W,{noTop:true});
    win('n',uz0,419,447,y0+.3,y1-.35,6,true);win('s',uz1,419,447,y0+.3,y1-.35,6,true);win('w',ux0,30,47,y0+.3,y1-.35,3,true);
    slab(R2,ux0-1.4,uz0-1.4,ux1+1.4,uz1+1.4,y1,y1+.38,4,W);
    for(const [ax,az,bx,bz] of[[WX-1.5,N-1.5,EX+1.5,N-1.45],[WX-1.5,S+1.45,EX+1.5,S+1.5],[WX-1.5,N-1.5,WX-1.45,S+1.5],[EX+1.45,N-1.5,EX+1.5,S+1.5]]){
      block(Wt,ax,az,bx,bz,H+.45,H+1.45,1,'#cfe6ee');block(L2,ax-.03,az-.03,bx+.03,bz+.03,H+1.45,H+1.52,1,BR);}}
  // glazing: ribbons top and bottom on the front, floor-to-ceiling to the garden, the pool side and the east
  for(const [a0,a1] of[[403.2,417.6],[434.4,450.8]]){win('n',N,a0,a1,.45,3.6,3);win('n',N,a0,a1,4.75,7.05,3);}
  win('s',S,404,450,.3,7.15,9);
  for(const [a0,a1] of[[22,35],[39,52]]){win('w',WX,a0,a1,.45,3.6,2);win('w',WX,a0,a1,4.75,7.05,2);}
  for(const [a0,a1] of[[22,34],[38,52]]){win('e',EX,a0,a1,.45,3.6,2);win('e',EX,a0,a1,4.75,7.05,2);}
  // walnut-clad entrance bay round the door, a dark pivot-door frame, a floating canopy on two slim posts, a travertine landing
  for(const [a0,a1,y0,y1] of[[419,door-2,0,H],[door+2,433,0,H],[door-2,door+2,4.6,H]])block(Wn,a0,N-.1,a1,N,y0,y1,2.4,W);
  block(L,door-2.12,N-.2,door-2,N,0,4.6,1,BR);block(L,door+2,N-.2,door+2.12,N,0,4.6,1,BR);block(L,door-2.12,N-.2,door+2.12,N,4.6,4.72,1,BR);
  slab(R,418.4,N-5.4,433.6,N,4.05,4.35,4,W);for(const x of[420,432]){drum(L,x,N-4.8,.09,0,4.05,1,'#1e1f22',8);nav.block(x-.3,N-5.1,x+.3,N-4.5,0);}
  slab(Tv,418,N-6.2,434,N,0,.12,2,W);
  // forecourt: gravel, stepping-stone path from the road, clipped hedges, low bollard lights
  top(Gv,415,4.5,437,N-6.2,.02,3,W);for(let z=5;z<N-6.6;z+=1.6)slab(Tv,423,z,429,z+1.2,0,.06,2,W);
  for(const [a,b] of[[415.5,418],[434,436.5]]){block(Hd,a,5,b,N-6.6,0,1.1,2,W);nav.block(a,5,b,N-6.6,0);}
  for(const z of[6,9,12])for(const x of[421.6,430.4]){drum(L,x,z,.09,0,.75,1,'#26272a',8);block(E,x-.08,z-.08,x+.08,z+.08,.62,.7,1,'#fff0c8');}
  // pool terrace on the west: travertine deck, coping, a tiled basin under clear water, sun loungers, a dining set, planters
  for(const [a,b,cc,d] of[[383,21,400.6,24],[383,48,400.6,62],[383,24,386,48],[398,24,400.6,48]])slab(Tv,a,b,cc,d,0,.14,2,W);
  top(Tl,386,24,398,48,.03,1.2,'#9fdcec');top(Wt,386,24,398,48,.11,4,'#3aa6c8');nav.block(385.8,23.8,398.2,48.2,0);
  for(const x of[385.4,388.6,391.8,395]){slab(Wn,x-.38,49.4,x+.38,51.4,.14,.4,1,W);block(L,x-.34,49.5,x+.34,51.3,.4,.5,1,'#f1efe9');block(L,x-.34,51.0,x+.34,51.35,.5,.95,1,'#f1efe9');nav.block(x-.45,49.3,x+.45,51.5,0);}
  place(G,'patio',392,.14,57.5,0);nav.block(390.6,56.1,393.4,58.9,0);
  for(const [x,z] of[[384,22.4],[399.6,22.4],[384,60.8],[399.6,60.8]])place(G,'plant4',x,.14,z,0);
}

export function villaInterior(c,M){const {K,nav}=c,G=c.gCity;
  const Tv=K.b('travertine'),Tz=K.b('terrazzo'),Wn=K.b('walnut'),L=K.b('solid'),Vv=K.b('velvet'),Wt=K.b('glass');
  const {X0,X1,Z0,Z1,door}=M,x0=X0+.3,x1=X1-.3,z0=Z0+.3,z1=Z1-.3,GX=X0+7;
  top(Tv,x0,z0,x1,z1,.05,2.4,W);   // above the estate lawn (.02), or the two flicker
  // gallery on the west: walnut floor (seen as a soffit from below), glass balustrade, slim steel rail; a lounge chair and plants up there
  slab(Wn,x0,z0+.6,GX,z1-.6,3.75,4.05,2.4,W);
  block(Wt,GX-.03,z0+.6,GX+.03,z1-.6,4.05,5.05,1,'#d6eef4');block(L,GX-.05,z0+.6,GX+.05,z1-.6,5.05,5.11,1,BR);
  place(G,'lounge',404.6,4.05,40,PI/2);place(G,'plant4',403.2,4.05,23.2,0);place(G,'fern',403.2,4.05,52,0);
  // her bedroom on the gallery (owner, 2026-12-13): a double bed against the west wall, nightstands with lamps, a rug, an ottoman
  tint(place(G,'rugK',404.6,4.06,29.5,PI/2,{w:3.0}),{carpet:'#f2b4c8',carpetDarker:'#c07a96'});tint(place(G,'bedD',403.1,4.05,29.5,-PI/2,{w:1.75}),{carpet:'#e58bb0'});place(G,'pillows',402.3,4.62,29.5,PI/2,{w:.9});
  for(const z of[28.1,30.9]){place(G,'nstand',401.75,4.05,z,PI/2);place(G,'tlamp',401.75,4.05+.58,z,0);}   // nstand's fit is .58 m tall
  place(G,'ottoman',405.3,4.05,29.5,PI/2,{h:.42});
  // kitchen under the gallery: walnut base and wall units with a terrazzo worktop, tall larder units; terrazzo island with stools, pendants
  slab(Wn,x0,36,x0+.75,z1-.2,0,.88,1.2,W);slab(Tz,x0,35.9,x0+.8,z1-.1,.88,.93,1.2,W);block(Wn,x0,36,x0+.42,z1-.2,2.0,3.5,1.2,W);
  block(L,x0,36,x0+.02,z1-.2,.93,2.0,1,'#e9e6e0');block(Wn,x0,29,x0+.75,35.8,0,3.6,1.2,W);
  for(let z=36.6;z<z1-.5;z+=.9)block(L,x0+.75,z-.02,x0+.77,z+.02,.35,.85,1,BR);
  nav.block(x0-.1,29,x0+.9,z1,0);
  slab(Wn,409.8,39.6,414.2,45.4,0,.86,1.2,W);slab(Tz,409.6,39.4,414.4,45.6,.86,.92,1.2,W);nav.block(409.4,39.2,414.6,45.8,0);
  for(const z of[40.6,42.5,44.4])place(G,'stool',415.3,0,z,-PI/2);
  for(const z of[40.6,42.5,44.4]){place(G,'pendant',412,2.7,z,0);cord(L,412,z,3.25,H(c));}
  // foyer: plants either side of the door, a walnut console with a vase
  for(const x of[door-3.8,door+3.8])place(G,'plant',x,0,z0+.9,0);
  slab(Wn,410,z0,418,z0+.45,0,.8,1.2,W);place(G,'cvase',412,.8,z0+.22,0);place(G,'cvase',416,.8,z0+.22,0,{h:.3});
  // dining (north-east): walnut table on steel legs, eight chairs, two pendants, a sideboard and a big pink canvas
  slab(Wn,438,25,446,28.2,.72,.78,1.6,W);for(const [x,z] of[[438.3,25.3],[445.7,25.3],[438.3,27.9],[445.7,27.9]])block(L,x-.04,z-.04,x+.04,z+.04,0,.72,1,BR);
  for(const x of[439.4,442,444.6]){place(G,'wchair',x,0,24.3,0);place(G,'wchair',x,0,28.9,PI);}place(G,'wchair',437.2,0,26.6,PI/2);place(G,'wchair',446.8,0,26.6,-PI/2);
  for(const x of[440,444]){place(G,'pendant',x,2.6,26.6,0);cord(L,x,26.6,3.15,H(c));}
  nav.block(436.6,23.6,447.4,29.6,0);
  place(G,'mcab',442,0,z0+.45,0);block(L,438.4,z0,445.6,z0+.06,1.6,3.6,1,'#1d1d20');block(L,438.6,z0+.06,445.4,z0+.08,1.8,3.4,1,'#f08ab4');
  // lounge: rug, a big sofa facing a walnut media wall, two armchairs, coffee table, side tables, plants
  top(K.b('render'),417,45.4,435,53.4,.075,1.2,'#f2b4c8');block(Wn,416.5,z1-.24,435.5,z1,0,6.8,2.4,W);
  slab(Wn,421,z1-.8,431,z1-.24,0,.5,1.2,W);place(G,'tv',426,.5,z1-.55,PI);nav.block(420.8,z1-.9,431.2,z1,0);
  place(G,'sofa3',426,.04,47.1,0);place(G,'mtable2',426,.04,50.2,0);place(G,'mchair',419.6,.04,50.4,PI/2);place(G,'mchair',432.4,.04,50.4,-PI/2);
  for(const x of[422.6,429.4]){place(G,'side',x,.04,47,0);place(G,'cvase',x,.6,47,0,{h:.3});}
  nav.block(418.8,46.3,433.2,51.4,0);
  for(const x of[417.2,434.8])place(G,'plant',x,0,z1-.9,0);place(G,'plant',x1-.8,0,z0+.9,0);place(G,'fern',x1-.8,0,33,0);
}
const H=()=>7.5;   // ceiling the pendant cords hang from

// ---------------- the lab (under the villa) ----------------
// buildLab keeps the rooms, the reactor, the clone tubes, the robots and the nav; this adds the working kit. Everything is in c.gLab
// (its own y), so heights here are from the lab floor.
export function labDress(c){const {K,nav}=c,G=c.gLab;const L=K.b('solid');
  const desk=(x,z,yaw,{scope=false,lamp=true}={})=>{place(G,'desk',x,0,z,yaw);place(G,'mstool',x+Math.sin(yaw)*.9,0,z+Math.cos(yaw)*.9,0);
    if(scope)place(G,'scope',x-Math.cos(yaw)*.35,.76,z+Math.sin(yaw)*.35,yaw+PI);if(lamp)place(G,'dlamp',x+Math.cos(yaw)*.6,.76,z-Math.sin(yaw)*.6,yaw+PI);};
  // atrium: three work stations round the reactor, each two desks with microscopes; lamps on cords over them
  for(const [x,z,yaw] of[[412.6,26,0],[415.4,26,0],[412.6,54,PI],[415.4,54,PI],[446,24.6,-PI/2],[446,27.4,-PI/2]])desk(x,z,yaw,{scope:x<440});
  nav.block(411.4,25.4,416.6,27.2,0);nav.block(411.4,52.8,416.6,54.6,0);nav.block(444.8,23.6,446.6,28.4,0);
  for(const [x,z] of[[414,26],[414,54],[446,26]]){place(G,'hlamp',x,3.4,z,0);cord(L,x,z,3.9,8.8);}
  // science lab (north): desks along the room, shelving on the back wall, drawer cabinets
  for(const x of[413,416,444,447])desk(x,6.0,0,{scope:true});nav.block(411.8,5.3,417.4,7.4,0);nav.block(442.8,5.3,448.4,7.4,0);
  for(const x of[418.5,421,439,441.5])place(G,'shelves',x,0,5.8,0);for(const x of[423.5,436.5])place(G,'drawers',x,0,6,0);
  nav.block(417,5.2,425,6.6,0);nav.block(435,5.2,443,6.6,0);
  // robotics bay: tool chests by the arms, racks of parts at the ends
  for(const z of[16,30,48,64]){place(G,'toolchest',388.6,0,z,PI/2);nav.block(387.9,z-.6,389.3,z+.6,0);}
  for(const z of[10,70])for(const x of[398,402,406])place(G,'rack',x,0,z,0);nav.block(396.8,9,407.2,11,0);nav.block(396.8,69,407.2,71,0);
  // island lab benches in every room: white steel base units, black resin top, a reagent shelf on posts with glassware, microscopes, stools, lamps
  const Sp=K.b('steelplate'),Wt=K.b('glass'),E=K.b('emit');const LIQ=['#3ad0ff','#7bf07b','#ff6fae','#ffd24a'];
  const bench=(x0,z0,x1,z1)=>{block(Sp,x0,z0,x1,z1,0,.86,1.2,'#eef1f4');block(L,x0-.05,z0-.05,x1+.05,z1+.05,.86,.92,1,'#1c1e21');
    const zm=(z0+z1)/2;for(const x of[x0+.1,x1-.1])block(L,x-.03,zm-.03,x+.03,zm+.03,.92,1.95,1,'#9aa2aa');
    block(L,x0+.05,zm-.18,x1-.05,zm+.18,1.5,1.53,1,'#c8d0d8');block(L,x0+.05,zm-.03,x1-.05,zm+.03,1.92,1.95,1,'#9aa2aa');
    let k=0;for(let x=x0+.5;x<x1-.3;x+=.42){const h=.14+(k%3)*.06,cc=LIQ[k++%4];drum(Wt,x,zm,.06,1.53,1.53+h,1,'#e8f6ff',8);drum(E,x,zm,.05,1.53,1.53+h*.55,1,cc,8);}
    for(let x=x0+1.2;x<x1-.6;x+=3){place(G,'scope',x,.92,z0+.3,PI);place(G,'mstool',x,0,z0-.55,0);place(G,'mstool',x+1.3,0,z1+.55,0);place(G,'scope',x+1.3,.92,z1-.3,0);}
    for(let x=x0+2;x<x1-1;x+=4){place(G,'hlamp',x,3.3,zm,0);cord(L,x,zm,3.8,8.8);}
    place(G,'chem',x0+2.75,.92,z0+.3,0,{w:.85});place(G,'bunsen',x0+3.7,.92,z1-.28,0);place(G,'vscope',x0+4.6,.92,z1-.3,PI);
    if(x1-x0>8.5){place(G,'meter',x0+6.6,.92,z0+.3,0);place(G,'bunsen',x0+7.6,.92,z1-.28,0);}
    nav.block(x0-.1,z0-.9,x1+.1,z1+.9,0);};
  bench(412,32.4,421,33.8);bench(412,46.4,421,47.8);bench(439,32.4,448,33.8);bench(439,39.8,448,41.2);
  bench(411.5,12.2,421.5,13.6);bench(438.5,12.2,448.5,13.6);bench(412,63.4,422,64.8);bench(399,38.6,407,40);
  for(const x of[453.5,456])place(G,'shelves3',x,0,6.2,0);nav.block(452.4,5.3,457.2,7,0);
  // electronics on the atrium's robotics desks; tool and storage carts in the robotics bay
  for(const z of[24.6,27.4]){place(G,'pcb',446.1,.76,z,-PI/2);place(G,'meter',445.8,.76,z+.55,-PI/2);}
  for(const z of[23,39,57]){place(G,'tcart',391.4,0,z,PI/2);nav.block(390.6,z-.7,392.2,z+.7,0);}
  for(const x of[398,406])place(G,'scart',x,0,72.6,0);nav.block(397,71.9,407,73.3,0);
}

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
