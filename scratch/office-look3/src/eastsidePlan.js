// Eastside, the working-class blocks between downtown and the Beltway (owner, 2026-12-26: "Go allout on eeast side so we can do it first try. some of the houses should be
// purchasable"), numbers only: tests, the map and the walking grid read it. North is -z. The streets are part of the one road network (roads.js: Eastside Avenue, Linden and
// Cooper Streets across it; Carver, Delia, Marsh and Ropewalk down it), so it has the city's traffic, signals and parked cars. Rows stand wall to wall on the pavement, a yard
// behind each house, an alley between the yards. Models: tools/city/eastside.py. eastside.js draws the ground, the wires and the numbers over the doors.
const hash=(x,z,k=0)=>{const v=Math.sin(x*12.9898+z*78.233+k*37.719)*43758.5453;return v-Math.floor(v);};
const PI=Math.PI;
export const ES={box:[290,-366,594,-128],X:[318,402,486,570],Z:{linden:-313,avenue:-252,cooper:-191},line:10,yard:6.4};
export const KERB_Y=.15;
// what each house measures: width, depth, floor above the pavement, which side the door is on, how far it stands back, what sticks out in front
const T={b3:[5.2,12.5,.95],h:[4.3,11,.72],p:[5,11,.72]};
export const HOUSE={es_brick2a:['h',1],es_brick2b:['h',-1],es_paint2a:['h',1],es_paint2b:['h',-1],es_paint2c:['h',1],es_form2a:['h',1],es_form2b:['h',-1],es_board_a:['h',1],es_board_b:['h',-1],es_board_c:['b3',1],
  es_brick3a:['b3',1],es_brick3b:['b3',-1],es_brick3c:['b3',1],es_porch_a:['p',1],es_porch_b:['p',-1],es_porch_c:['p',1]};
const SHOP={es_market:[8,12],es_carryout:[6,11],es_laundry:[9,12],es_barber:[4.8,11],es_pawn:[6,11]};
const dim=id=>{const h=HOUSE[id];return h?{w:T[h[0]][0],d:T[h[0]][1],base:T[h[0]][2],door:h[1],back:h[0]==='p'?2.4:0,house:true}:{w:SHOP[id][0],d:SHOP[id][1],back:0};};
// ---- the rows. [street, side (-1 its north side, 1 its south), column, what stands there from west to east]; a number is a gap left open
const L=s=>s.split(' ').map(q=>/^\d/.test(q)?+q:'es_'+q);
export const ROWS=[
  ['avenue',-1,0,L('barber carryout brick3a brick3a brick3b brick3b brick3c brick3a brick3a brick3b market')],
  ['avenue',-1,1,L('laundry pawn brick3c brick3a brick3a brick3b brick3b brick3b brick3c brick3a brick3a')],
  ['avenue',-1,2,L('carryout brick3b brick3b brick3a brick3a brick3a brick3c brick3b brick3b brick3a market')],
  ['avenue',1,0,L('market brick3a brick3a brick3b brick3c brick3c brick3b brick3b brick3a brick3a brick3b')],
  ['avenue',1,1,L('market barber brick3b brick3b brick3a brick3c brick3a brick3a brick3b brick3b pawn')],
  ['avenue',1,2,L('13.5 brick3a brick3a brick3b brick3b brick3c brick3c brick3a brick3b carryout')],
  ['linden',1,0,L('brick2a brick2a brick2b brick2b brick2a board_a brick2a brick2b brick2b paint2a paint2a brick2a brick2b brick2b')],
  ['linden',1,1,L('form2a form2a form2b form2b form2a paint2b 13.6 brick2b brick2a brick2a board_b brick2a')],
  ['linden',1,2,L('paint2c paint2c form2b form2a form2a form2b paint2a paint2a brick2b brick2b board_a brick2a 8.6')],
  ['linden',-1,0,L('19 porch_a porch_a porch_b porch_b porch_c porch_a porch_a porch_b porch_b')],
  ['linden',-1,1,L('porch_b porch_b porch_a porch_a porch_c porch_c porch_b porch_b porch_a porch_a porch_c porch_b')],
  ['linden',-1,2,L('porch_a porch_c porch_c porch_b porch_b porch_a porch_a porch_a porch_b porch_b porch_c porch_a')],
  ['cooper',-1,0,L('brick2b brick2a paint2b paint2b form2b form2b form2a form2a brick2a brick2a board_b brick2b 8.6')],
  ['cooper',-1,1,L('form2a form2b form2b form2a brick2a brick2a brick2b brick2b paint2c paint2c paint2b paint2a brick2a brick2b')],
  ['cooper',-1,2,L('brick2a brick2a board_a board_b brick2b 13.6 paint2a paint2b form2a form2a form2b')],
];
// for sale: [row, which house along it, key, price, rent a day]
export const SALES=[[6,1,'es_linden_n',14600,23],[6,10,'es_linden_w',17000,25],[8,1,'es_linden_e',16200,24],[0,3,'es_avenue_n',29700,44],[3,5,'es_avenue_bay',33600,49],[5,3,'es_avenue_e',28900,42],[9,3,'es_porch_w',23100,34],[10,4,'es_porch_plum',24500,35],[11,6,'es_porch_e',22600,33],[12,3,'es_cooper_blue',15700,23],[13,9,'es_cooper_sage',16800,25],[12,10,'es_cooper_shell',4100,0]];
// boarded up, besides those named above: [row, which along it]; none of the ones for sale
const EMPTY=[[0,5],[1,3],[1,7],[1,8],[2,6],[3,7],[4,5],[4,8],[5,5],[6,4],[6,7],[6,8],[7,2],[7,9],[8,3],[8,4],[8,9],[12,6],[12,8],[13,5],[13,12],[14,1],[14,9]];
const NO={linden:[1200,'Linden Street'],avenue:[300,'Eastside Avenue'],cooper:[400,'Cooper Street']};
ROWS.forEach(([,,,l],r)=>EMPTY.forEach(([q,n])=>{if(q===r&&HOUSE[l[n]])l[n]=HOUSE[l[n]][0]==='b3'?'es_board_c':(n%3?'es_board_a':'es_board_b');}));
let made=null;
// every house and shop, placed: {id,x,z,yaw,w,d,row,n,no (its number),street,key,price}
export function lots(){if(made)return made;made=[];ROWS.forEach(([st,sd,c,list],r)=>{const zs=ES.Z[st],x0=ES.X[c]+ES.line,x1=ES.X[c+1]-ES.line,W=list.reduce((a,q)=>a+(typeof q==='number'?q:dim(q).w),0);let x=x0+(list[0]==='es_market'&&sd>0?0:list[list.length-1]==='es_market'?x1-x0-W:(x1-x0-W)/2);
    list.forEach((id,n)=>{if(typeof id==='number'){made.push({gap:true,x:x+id/2,w:id,z:zs+sd*ES.line,sd,row:r,street:st});x+=id;return;}const q=dim(id),no=NO[st][0]+c*100+Math.round((x-x0)/2.2)*2+(sd<0?2:1);
      made.push({id,...q,x:x+q.w/2,z:zs+sd*(ES.line+q.back+q.d/2),yaw:sd<0?0:PI,sd,row:r,n,no,street:st,at:NO[st][1]});x+=q.w;});});
  for(const [r,n,key,price,rent] of SALES){const l=made.filter(q=>q.row===r)[n];if(l&&l.house)Object.assign(l,{key,price,rent});}return made;}
export const sales=()=>lots().filter(l=>l.key);
// the boarded-up shell and what it takes to make it a home again
export const SHELL={es_cooper_shell:{cost:5200,rent:28,as:'es_brick2b'}};
export const PROPERTIES=Object.fromEntries(sales().map(l=>[l.key,{name:`${l.d>12?'Three-storey rowhouse':l.back?'Porch-front rowhouse':SHELL[l.key]?'Boarded-up rowhouse':'Rowhouse'}, ${l.no} ${l.at}, Eastside`,price:l.price,area:'eastside',income:l.rent,...(SHELL[l.key]?{fix:SHELL[l.key]}:{})}]));
// a point in front of (or behind) a lot: a = to the right as you face out of its door, b = out from the middle of the building
export const spot=(l,a,b)=>[l.x+(l.yaw?-a:a),l.z+(l.yaw?-b:b)];
export const doorOf=l=>spot(l,(l.door||0)*(l.w/2-.78),l.d/2);
// ---- the public pieces
export const CHURCH={x:337.4,z:-335.6},SCHOOL={x:350,z:-170.9},REC={x:429,z:-174},COURT=[449.5,-178.6,466.7,-147],FLATS=[[509,-171.6],[543,-171.6]],METRO={x:501.6,z:-239},GARDENS=[];
// the cars that stand behind the rec centre and the flats, in their bays
export const lotCars=()=>{const o=[],w=17.6/7;for(let i=0;i<7;i++)for(const [z,yaw] of [[-146.7,0],[-169.2,PI]])o.push({x:396.6+(i+.5)*w,z,yaw});for(let i=0;i<23;i++)o.push({x:497.4+(i+.5)*60/23,z:-161,yaw:hash(i,2,6)<.8?0:PI});return o;};
export const alleys=()=>{const y=ES.yard,o=[];const A=(z0,z1)=>{for(let c=0;c<3;c++)o.push([ES.X[c]+5.9,z0,ES.X[c+1]-5.9,z1]);};
  A(ES.Z.linden+ES.line+11+y,ES.Z.avenue-ES.line-12.5-y);A(ES.Z.avenue+ES.line+12.5+y,ES.Z.cooper-ES.line-11-y);A(ES.Z.linden-ES.line-2.4-11-y-4.6,ES.Z.linden-ES.line-2.4-11-y);return o;};
export const poles=()=>alleys().map(([x0,z0,x1,z1],k)=>[8,29.5,51,x1-x0-3].map(d=>({x:x0+d,z:k>5?z0+.4:z1-.35,run:k})));
export const vacant=()=>lots().filter(l=>l.gap&&l.w<9).map(l=>{const a=l.z,b=l.z+l.sd*16;return {l,r:[l.x-l.w/2+.15,Math.min(a,b),l.x+l.w/2,Math.max(a,b)]};});
// the side and back walls, each its own: old red brick, sooty brown, tan, brick painted cream or white long ago, grey stucco (times the baked brick's colour)
export const BACKS=[[1,1,1],[.82,.74,.68],[.72,.8,.78],[.6,.6,.62],[1.35,1.75,1.6],[1.15,1.35,1.2],[1.8,3.0,3.0],[1.25,2.25,2.6],[1.05,1.9,2.2]];
// which one: never the same as next door's; a house at the end of a row, seen from the side street, is one of the painted or paler ones
export function backOf(l){const h=hash,n=l.n||0,k=q=>Math.floor(h(q*7.3+l.x-l.x%60,l.z,91)*BACKS.length),L=lots().filter(o=>o.row===l.row&&!o.gap),e=l.x===L[0].x||l.x===L[L.length-1].x;
  if(e)return [2,4,5,7,8,3][Math.floor(h(l.x,l.z,94)*6)];const v=k(n);return v===k(n-1)?(v+2+n%3)%BACKS.length:v;}
// what the lamps of the alleys and the shops' back doors light on the ground
export const eastsideLights=()=>[...poles().flat().map(p=>({x:p.x+1.7,y:.15,z:p.z,r:9,k:8})),...lots().filter(l=>!l.gap&&!l.house).map(l=>{const [x,z]=spot(l,0,-l.d/2-1.1);return {x,y:.15,z,r:4.6,k:6};})];
export function eastsideItems(){const o=[],put=(id,x,z,yaw=0,obb,y=KERB_Y,m={})=>o.push({id,x,y,z,yaw,...(obb?{obb}:{}),...m,area:'eastside'});const h=hash;
  for(const l of lots()){if(l.gap)continue;const D=l.d/2;put(l.id,l.x,l.z,l.yaw,[[0,0,l.w/2,D],...(l.back?[[0,D+.98,l.w/2,1]]:[])],KERB_Y,{tint:BACKS[backOf(l)],...(SHELL[l.key]?{shell:l.key}:{})});
    if(!l.house){const [x,z]=spot(l,l.w/2-1.9,-D-1.4);if(h(l.x,l.z,3)<.8)put('es_dumpster',x,z,l.yaw+PI,[[0,0,1.1,.85]]);const at=(id,a,b,r,c)=>{const [x,z]=spot(l,a,-D-b);put(id,x,z,l.yaw+PI+r,[[0,0,...c]]);},q=i=>h(l.x+i,l.z,17);if(q(1)<.6)at('gt_crates',-l.w/2+.95,.95,(q(2)-.5)*.3,[.72,.45]);else at('gt_bags',-l.w/2+.95,.95,0,[.7,.42]);if(l.w>7)at('gt_bags',-l.w/2+2.9,.95,PI,[.7,.42]);continue;}
    const t=Math.floor(h(l.x,l.z,11)*5),[x,z]=spot(l,0,-D);if(!/board/.test(l.id))put('es_yard_'+'abcde'[t],x,z,l.yaw,[[0,-ES.yard/2,l.w/2,ES.yard/2]],KERB_Y,{sx:l.w/4.3});
    else put('es_yard_d',x,z,l.yaw,[[0,-ES.yard/2,l.w/2,ES.yard/2]],KERB_Y,{sx:l.w/4.3});
    if(!l.back&&!l.key&&h(l.x,l.z,13)<.13){const [a,b]=spot(l,-l.door*.9,D+.75);put('es_stoop',a,b,l.yaw,[[0,.2,1,.7]]);}
    if(SHELL[l.key])put(SHELL[l.key].as,l.x,l.z,l.yaw,null,KERB_Y,{hidden:true,fixes:l.key});
    if(l.key){const [a,b]=spot(l,-l.door*(l.w/2-.55),D+(l.back?2.75:.5));put('es_sale',a,b,l.yaw,null,KERB_Y,{sale:l.key});}}
  put('es_church',CHURCH.x,CHURCH.z,0,[[0,0,6.6,10.4],[-6.6,8.1,2.1,2.1],[0,11,3.1,1.2],[4.3,12.1,1.3,.4]]);
  put('es_school',SCHOOL.x,SCHOOL.z,PI,[[0,0,17,7.5]]);put('playground',383,-168,.0,[[0,0,3,2.6]]);
  put('es_rec',REC.x,REC.z,PI,[[0,0,13,5.6],[3,-13.4,10,8]]);for(const [x,z] of FLATS)put('es_flats',x,z,PI,[[0,0,12,5.6]]);
  put('es_metro',METRO.x,METRO.z,PI/2,[[-1.45,0,.2,3.6],[1.45,0,.2,3.6],[0,-3.35,1.5,.2],[2.2,3.2,.4,.4]]);
  for(const g of lots())if(g.gap&&g.w<14&&g.w>13.55){put('es_garden',g.x,g.z+g.sd*8.6,g.sd<0?0:PI,[[-3.6,2.2,1.9,5.9],[3.6,2.2,1.9,5.9],[-4.6,-6.2,1.3,1]],KERB_Y-.02);
    const wall=lots().filter(l=>!l.gap&&l.row===g.row&&l.x<g.x).pop();put('es_mural',wall.x+wall.w/2+.03,wall.z,PI/2,null,KERB_Y,{sx:.98});}
  // the bare end walls of the rows: a painting on two, an old sign worn back to the brick on others, the rest plain brick
  ROWS.forEach((_,r)=>{const R=lots().filter(l=>l.row===r&&!l.gap);[R[0],R[R.length-1]].forEach((l,e)=>{if(l.id==='es_market'||l.id==='es_laundry')return;const q=h(l.x,l.z,41);if(q>.72)return;const s=e?1:-1;
    put(q<.16?'es_mural':q<.44?'es_ghost_a':'es_ghost_b',l.x+s*(l.w/2+.03),l.z,s*PI/2,null,KERB_Y,{sx:.98});});});
  // benches and a bin along the green and by the ball court
  for(const [x,z,y] of [[502,-142.2,0],[517,-142.2,0],[536,-142.2,0],[551,-142.2,0],[470,-158,PI/2],[470,-166,PI/2],[447.7,-160,-PI/2]])put('pz_bench',x,z,y,[[0,0,1,.45]],KERB_Y+(z===-142.2?.09:0));
  for(const [x,z] of [[524,-142.1],[470,-162]])put('pz_bin',x,z,0,[[0,0,.35,.35]],KERB_Y+(z<-150?0:.09));
  // what is left lying about: bags at the kerb and by the alley dumpsters, litter blown along the gutters, furniture put out and never fetched, trainers on the wires
  const kind=l=>/board/.test(l.id);
  for(const l of lots()){if(l.gap)continue;const D=l.d/2+l.back,q=h(l.x,l.z,51),at=(a,b)=>spot(l,a,b);
    if(kind(l)||q<.2){const [x,z]=at((l.door||1)*-(l.w/2-1.0),-l.d/2-(kind(l)?.75:ES.yard+.75));put('gt_bags',x,z,q*6);}
    if(q>.86&&!l.key){const [x,z]=at(-(l.door||1)*.8,D+2.6-Math.min(l.back,1.2));put('gt_bags',x,z,q*9,[[0,0,.7,.42]]);}
    if(kind(l)&&!l.key&&q<.55&&h(l.x,l.z,13)>=.13){const [x,z]=at(-(l.door||1)*.95,D+.62);put(q<.28?'es_sofa':'es_mattress',x,z,l.yaw,[[0,-.1,1.0,.55]]);}
    if(h(l.x,l.z,52)<.42){const [x,z]=at(0,D+6.4-l.back);put('rs_litter',x,z,l.yaw,null,.02);}}
  alleys().forEach(([x0,z0,x1,z1],k)=>{for(let i=0;i<4;i++){const x=x0+7+i*(x1-x0-14)/3,z=(z0+z1)/2;if(h(x,z,53)<.75)put('rs_litter',x,z+(h(x,z,54)-.5)*2,0,null,KERB_Y+.01);if(h(x,z,55)<.3)put('es_sofa',x+2.4,k>5?z1-.75:z0+.75,k>5?0:PI,[[0,-.1,1.0,.55]]);}
    const run=poles()[k];for(let i=1;i<run.length;i++)if(h(run[i].x,k,56)<.5)put('es_shoes',run[i-1].x*.42+run[i].x*.58,run[i].z-1.05,h(k,i,57)*3,null,9.42-(run[i].x-run[i-1].x)*.0175);});
  // the torn-down corners: rubble, tyres, a couch in the weeds (the ground and the fence are eastside.js)
  for(const g of vacant()){const [x0,z0,x1,z1]=g.r,xm=(x0+x1)/2;put('es_mattress',xm-1.6,z0+2.2,0,[[0,-.1,1.4,.6]]);put('es_sofa',xm+1.5,z1-3.2,2.5,[[0,0,1.0,1.0]]);put('gt_bags',x1-1.2,(z0+z1)/2,1,[[0,0,.6,.6]]);put('gt_bags',x0+1.3,z1-2,2.2,[[0,0,.6,.6]]);put('rs_litter',xm,(z0+z1)/2+1.5,.3,null,KERB_Y+.08);}
  for(const run of poles())for(const p of run)put('es_pole',p.x,p.z,PI/2,[[0,0,.2,.2]]);
  for(const [x,z,y] of [[343,-243.6,PI],[452,-260.4,0],[541,-243.6,PI],[440,-321.4,0]])put('es_shelter',x,z,y,[[0,-.6,1.7,.2]]);
  return o;}
// what stands on the ground here is walked round; the yards, the alleys and the pavements are open
export const inR=(b,x,z)=>x>b[0]&&x<b[2]&&z>b[1]&&z<b[3];
