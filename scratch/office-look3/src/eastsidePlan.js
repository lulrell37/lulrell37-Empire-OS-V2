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
export const HOUSE={es_brick2a:['h',1],es_brick2b:['h',-1],es_paint2a:['h',1],es_paint2b:['h',-1],es_paint2c:['h',1],es_form2a:['h',1],es_form2b:['h',-1],es_board_a:['h',1],es_board_b:['h',-1],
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
  ['linden',1,2,L('paint2c paint2c form2b form2a form2a form2b paint2a paint2a brick2b brick2b board_a brick2a brick2a brick2b')],
  ['linden',-1,0,L('19 porch_a porch_a porch_b porch_b porch_c porch_a porch_a porch_b porch_b')],
  ['linden',-1,1,L('porch_b porch_b porch_a porch_a porch_c porch_c porch_b porch_b porch_a porch_a porch_c porch_b')],
  ['linden',-1,2,L('porch_a porch_c porch_c porch_b porch_b porch_a porch_a porch_a porch_b porch_b porch_c porch_a')],
  ['cooper',-1,0,L('brick2b brick2a paint2b paint2b form2b form2b form2a form2a brick2a brick2a board_b brick2b brick2b brick2a')],
  ['cooper',-1,1,L('form2a form2b form2b form2a brick2a brick2a brick2b brick2b paint2c paint2c paint2b paint2a brick2a brick2b')],
  ['cooper',-1,2,L('brick2a brick2a board_a board_b brick2b 13.6 paint2a paint2b form2a form2a form2b')],
];
// for sale: [row, which house along it, key, price, rent a day]
export const SALES=[[6,1,'es_linden_n',26500,38],[6,10,'es_linden_w',31000,42],[8,1,'es_linden_e',29500,40],[0,3,'es_avenue_n',54000,74],[3,5,'es_avenue_bay',61000,82],[5,3,'es_avenue_e',52500,70],[9,3,'es_porch_w',42000,56],[10,4,'es_porch_plum',44500,58],[11,6,'es_porch_e',41000,55],[12,3,'es_cooper_blue',28500,39],[13,9,'es_cooper_sage',30500,41],[12,10,'es_cooper_shell',7500,0]];
const NO={linden:[1200,'Linden Street'],avenue:[300,'Eastside Avenue'],cooper:[400,'Cooper Street']};
let made=null;
// every house and shop, placed: {id,x,z,yaw,w,d,row,n,no (its number),street,key,price}
export function lots(){if(made)return made;made=[];ROWS.forEach(([st,sd,c,list],r)=>{const zs=ES.Z[st],x0=ES.X[c]+ES.line,x1=ES.X[c+1]-ES.line,W=list.reduce((a,q)=>a+(typeof q==='number'?q:dim(q).w),0);let x=x0+(list[0]==='es_market'&&sd>0?0:list[list.length-1]==='es_market'?x1-x0-W:(x1-x0-W)/2);
    list.forEach((id,n)=>{if(typeof id==='number'){made.push({gap:true,x:x+id/2,w:id,z:zs+sd*ES.line,sd,row:r,street:st});x+=id;return;}const q=dim(id),no=NO[st][0]+c*100+Math.round((x-x0)/2.2)*2+(sd<0?2:1);
      made.push({id,...q,x:x+q.w/2,z:zs+sd*(ES.line+q.back+q.d/2),yaw:sd<0?0:PI,sd,row:r,n,no,street:st,at:NO[st][1]});x+=q.w;});});
  for(const [r,n,key,price,rent] of SALES){const l=made.filter(q=>q.row===r)[n];if(l&&l.house)Object.assign(l,{key,price,rent});}return made;}
export const sales=()=>lots().filter(l=>l.key);
// the boarded-up shell and what it takes to make it a home again
export const SHELL={es_cooper_shell:{cost:9500,rent:46,as:'es_brick2b'}};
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
export function eastsideItems(){const o=[],put=(id,x,z,yaw=0,obb,y=KERB_Y,m={})=>o.push({id,x,y,z,yaw,...(obb?{obb}:{}),...m,area:'eastside'});const h=hash;
  for(const l of lots()){if(l.gap)continue;const D=l.d/2;put(l.id,l.x,l.z,l.yaw,[[0,0,l.w/2,D],...(l.back?[[0,D+.98,l.w/2,1]]:[])],KERB_Y,SHELL[l.key]?{shell:l.key}:{});
    if(!l.house){const [x,z]=spot(l,l.w/2-1.9,-D-1.4);if(h(l.x,l.z,3)<.8)put('es_dumpster',x,z,l.yaw+PI,[[0,0,1.1,.85]]);continue;}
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
  for(const run of poles())for(const p of run)put('es_pole',p.x,p.z,PI/2,[[0,0,.2,.2]]);
  for(const [x,z,y] of [[343,-243.6,PI],[452,-260.4,0],[541,-243.6,PI],[440,-321.4,0]])put('es_shelter',x,z,y,[[0,-.6,1.7,.2]]);
  return o;}
// what stands on the ground here is walked round; the yards, the alleys and the pavements are open
export const inR=(b,x,z)=>x>b[0]&&x<b[2]&&z>b[1]&&z<b[3];
