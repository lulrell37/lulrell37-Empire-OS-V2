// The Marches: the wild country behind Castle Doom (owner, 2026-12-17: "when i go to Latveria, i kinda want it to feel like a different game, like an elden ring
// type game, i can go on missions, fight bosses, Doom can come too… But i dont want it to be an end to the game"). Numbers only: tests, the map and the walking
// grid read it. North is -z. He comes out of the postern gate in the south; the road forks at the hanged bell. West: the Ashen Abbey. East: the quarry. North:
// the Bell Pit, then the old fortress Mother Thorn has grown over. Models: tools/city/marches.py; marches.js draws the ground; questPlay.js is what he does here.
// 2026-12-24, three times the country: the Weeping Fen past Drowned Hallow, the White Reach past Thornhold, the Cinder Waste past the quarry, joined in two
// loops of road; and the Ossuary under the abbey, a lot of its own (OSS) reached by the crypt. Their models: tools/city/marches2.py.
import {hash} from './trees.js';
const PI=Math.PI,E=PI/2,cl=(v,a,b)=>v<a?a:v>b?b:v,sm=t=>{t=cl(t,0,1);return t*t*(3-2*t);};
export const MR={box:[440,-3800,1640,-2900],entry:[1040,-2914]};
// which country a place is in: [fen, white, cinder], 0 to 1 each, never more than 1 together. They wander where they meet
export function lands(x,z){const w=Math.sin(x/37)*9+Math.sin(z/29+x/71)*8,white=sm((-3338+w-z)/70),k=1-white;return [k*sm((822+w-x)/64),white,k*sm((x-1256+w)/64)];}
// each site: its middle, how far it reaches, the height it is levelled to
export const SITES={postern:{name:'The postern gate',x:1040,z:-2910,r:13,y:0},village:{name:'Drowned Hallow',x:966,z:-3018,r:30,y:.4},cross:{name:'The hanged bell',x:1060,z:-3098,r:10,y:1.6},quarry:{name:'The Marcher quarry',x:1182,z:-3040,r:27,y:-.6},
  abbey:{name:'The Ashen Abbey',x:900,z:-3142,r:31,y:3.2},pit:{name:'The Bell Pit',x:1166,z:-3168,r:23,y:2.2},fort:{name:'Thornhold',x:1052,z:-3282,r:35,y:4.6},
  eel:{name:'Eelwater',x:694,z:-3076,r:27,y:-.42,land:'fen'},sunken:{name:'The Sunken Chapel',x:556,z:-3004,r:23,y:-.25,land:'fen'},ring:{name:'The Drowned Ring',x:548,z:-3206,r:27,y:.55,land:'fen'},
  toll:{name:'The Toll Tower',x:1040,z:-3428,r:20,y:6.4,land:'white'},last:{name:'Lastlight',x:806,z:-3506,r:29,y:8.6,land:'white'},mere:{name:'The Glass Mere',x:992,z:-3622,r:52,ease:36,y:9.2,land:'white'},pass:{name:'The Closed Pass',x:1336,z:-3566,r:26,y:12.4,land:'white'},
  holt:{name:'Cinderholt',x:1346,z:-3176,r:28,y:3.2,land:'cinder'},foundry:{name:'The Black Foundry',x:1452,z:-3052,r:36,y:2.4,land:'cinder'},floor:{name:'The Casting Floor',x:1530,z:-3214,r:28,y:5.2,land:'cinder'}};
export const PIT={x:1166,z:-3168,r:13.5,d:5.2,ramp:[-1,0],rw:2.3,rl:13};   // a round court cut into the hill; one ramp down, from the west
export const ROADS=[[[1040,-2900],[1038,-2935],[1012,-2972],[985,-3000],[978,-3030],[1008,-3068],[1060,-3098]],[[1060,-3098],[1010,-3126],[962,-3138],[926,-3142]],[[1060,-3098],[1108,-3078],[1150,-3052],[1172,-3042]],[[1060,-3098],[1078,-3138],[1112,-3166],[1138,-3168]],[[1078,-3138],[1070,-3190],[1050,-3226],[1052,-3252]],
  [[978,-3030],[930,-2994],[880,-2992],[828,-3012],[770,-3048],[722,-3068]],[[694,-3076],[640,-3052],[598,-3020],[566,-3010]],[[694,-3076],[668,-3118],[628,-3150],[590,-3186],[562,-3202]],
  [[1070,-3190],[1106,-3222],[1118,-3282],[1098,-3340],[1058,-3384],[1040,-3414]],[[1040,-3414],[1030,-3424],[1022,-3446],[1016,-3480],[1000,-3530],[994,-3578]],[[1016,-3480],[950,-3476],[884,-3486],[834,-3500]],[[1098,-3340],[1166,-3412],[1236,-3482],[1290,-3540],[1322,-3560]],
  [[806,-3506],[762,-3440],[716,-3366],[676,-3286],[640,-3214],[628,-3150]],[[1108,-3078],[1144,-3106],[1206,-3116],[1270,-3110],[1312,-3136],[1338,-3166]],[[1312,-3136],[1368,-3100],[1420,-3064],[1446,-3054]],[[1346,-3176],[1404,-3190],[1462,-3208],[1512,-3214]],
  [[1336,-3566],[1372,-3470],[1376,-3370],[1362,-3270],[1350,-3196]]];
const segD=(x,z,[a,b],[c,d])=>{const u=c-a,v=d-b,t=cl(((x-a)*u+(z-b)*v)/(u*u+v*v),0,1);return Math.hypot(x-a-u*t,z-b-v*t);};
// the nearest road, right to 30 m and 30 past that: only the pieces of road by a place are measured (it is asked for every blade of grass)
const RG=new Map(),RC=30;for(const R of ROADS)for(let i=1;i<R.length;i++){const [a,b]=R[i-1],[c,d]=R[i];for(let u=Math.floor((Math.min(a,c)-RC)/RC);u<=Math.floor((Math.max(a,c)+RC)/RC);u++)for(let v=Math.floor((Math.min(b,d)-RC)/RC);v<=Math.floor((Math.max(b,d)+RC)/RC);v++){const k=u+','+v;(RG.get(k)||RG.set(k,[]).get(k)).push([R[i-1],R[i]]);}}
export const roadD=(x,z)=>{let m=RC;const L=RG.get(Math.floor(x/RC)+','+Math.floor(z/RC));if(L)for(const [p,q] of L)m=Math.min(m,segD(x,z,p,q));return m;};
const n2=(x,z,k)=>{const i=Math.floor(x),j=Math.floor(z),u=sm(x-i),v=sm(z-j);return (hash(i,j,k)*(1-u)+hash(i+1,j,k)*u)*(1-v)+(hash(i,j+1,k)*(1-u)+hash(i+1,j+1,k)*u)*v;};
export const fbm=(x,z,k=0)=>n2(x,z,k)*.56+n2(x*2.07,z*2.07,k+1)*.28+n2(x*4.2,z*4.2,k+2)*.16;
const inM=(x,z)=>x>MR.box[0]&&x<MR.box[2]&&z>MR.box[1]&&z<MR.box[3];
// the pit's floor, its ramp, or null
export function pitY(x,z){const dx=x-PIT.x,dz=z-PIT.z,d=Math.hypot(dx,dz),top=SITES.pit.y;if(d<PIT.r)return top-PIT.d;const a=-dx;if(Math.abs(dz)<PIT.rw&&a>0&&a<PIT.r+PIT.rl)return top-PIT.d*(1-sm((a-PIT.r)/PIT.rl));return null;}
// the fen lies on its water; its deep pools are too deep to wade
export const FEN={y:-.34,deep:-1.15};
export const MERE={x:992,z:-3622,rx:49,rz:45,y:9.2};   // the ice he fights on
export const mereR=(x,z)=>Math.hypot((x-MERE.x)/MERE.rx,(z-MERE.z)/MERE.rz)+(fbm(x/19,z/19,31)-.5)*.16;
export function marchY(x,z){const u=under(x,z);if(u)return OSS.y;if(!inM(x,z))return 0;const p=pitY(x,z);if(p!=null)return p;
  const [f,w,c]=lands(x,z),l=fbm(x/46,z/46,71),d1=fbm(x/15,z/15,75)-.5;let hill=(l-.36)*13+d1*1.5+2.2*sm((-2950-z)/260);
  if(f>0){const pool=fbm(x/24,z/24,111),fy=-.12+(pool-.5)*4.2-1.1*sm((pool*-1+.44)/.1)+d1*.7;hill+=(fy-hill)*f;hill=Math.max(hill,.35-3.4*sm(f*1.35-.2)-4*cl(1-f/.05,0,1));}   // a bank all along its shore holds the water in
  if(w>0)hill+=(4.4+(l-.4)*20+d1*2+11*sm((-3360-z)/300)-hill)*w;
  if(c>0){const s=(l-.34)*17+2.4,t=Math.floor(s/1.9)*1.9+1.9*sm((s/1.9-Math.floor(s/1.9)-.62)/.38);hill+=(s*.45+t*.55+d1*1.8-hill)*c;}   // the burnt rock lies in steps
  const south=Math.abs(x-1040)>120?(-2900-z)/26:9,edge=Math.min((x-MR.box[0])/30,(MR.box[2]-x)/30,(z-MR.box[1])/30,south);if(edge<1)hill+=13*sm(1-edge);if(Math.abs(x-1040)<160)hill*=1-(1-sm((-2903-z)/34))*sm((160-Math.abs(x-1040))/40);
  const r=roadD(x,z);let y=hill;if(r<15){const m=Math.max(hill*.62,.16*f-9*(1-f)),e=m+(hill*.7+2.6-m)*sm((w-.15)/.7);y=e+(hill-e)*sm((r-2.6)/12.4);}
  const M=w>0?mereR(x,z):9;if(M<1.5)y=MERE.y+(y-MERE.y)*sm((M-1)/.5);
  for(const k in SITES){const S=SITES[k],dx=x-S.x,dz=z-S.z,E_=S.ease||16,R=S.r+E_;if(dx>R||dx<-R||dz>R||dz<-R)continue;const d=Math.hypot(dx,dz);if(d<R)y=S.y+(y-S.y)*sm((d-S.r)/E_);}
  return y;}
// iron still running: a ring round the Casting Floor with a bridge at its mouth, and a channel from each furnace of the foundry. Nobody walks through it
export const MOLTEN=[];{const S=SITES.floor,L=[];for(let i=0;i<=64;i++){const a=PI+.17+i/64*(PI*2-.34);L.push([S.x+Math.cos(a)*22,S.z+Math.sin(a)*22]);}MOLTEN.push({line:L,w:.62});
 for(const L of [[[1437.6,-3067],[1438.6,-3063.4],[1441.6,-3060.8],[1447,-3059.6]],[[1454,-3072.6],[1454.2,-3067.4],[1452.6,-3062.6]]])MOLTEN.push({line:L.flatMap((p,i)=>i?[0,1,2,3,4].map(k=>[L[i-1][0]+(p[0]-L[i-1][0])*(k+1)/5,L[i-1][1]+(p[1]-L[i-1][1])*(k+1)/5]):[p]),w:.42});}
const running=(x,z,m)=>MOLTEN.some(({line,w})=>{for(let i=1;i<line.length;i++)if(segD(x,z,line[i-1],line[i])<w+m)return true;return false;});
// ---- the Ossuary: passages on a 4 m plan in a lot of its own, north of everything. '+' = where passages meet (8 m), '.' = a bay along z, '-' = along x, 'H' the hall
export const OSS={x:560,z:-4040,y:0,hall:{x:560,z:-4040,r:12},links:[[560,-4028,560,-4004],[560,-3996,560,-3976],[556,-4000,528,-4000],[564,-4000,592,-4000],[524,-3996,524,-3976],[524,-3968,524,-3956],[528,-3972,556,-3972],[564,-3972,592,-3972],[596,-3976,596,-3996],[596,-4004,596,-4020],[524,-4004,524,-4016],[600,-3972,612,-3972]],
  cross:[[560,-4000],[524,-4000],[596,-4000],[524,-3972],[596,-3972],[560,-3972]],ends:[[524,-3956,0,'plug'],[596,-4020,1,'plug'],[524,-4016,1,'plug'],[612,-3972,2,'plug'],[560,-3968,0,'door']],box:[500,-4070,640,-3940],entry:[560,-3970.5]};
// inside its walls (m = how far from them)
export function inOss(x,z,m=0){const H=OSS.hall;if(Math.hypot(x-H.x,z-H.z)<H.r+.4-m)return true;for(const [a,b] of OSS.cross){const u=Math.abs(x-a),v=Math.abs(z-b);if(u<4.01&&v<4.01&&(u<2-m||v<2-m))return true;}for(const [a,b,c,d] of OSS.links)if(a===c?Math.abs(x-a)<2-m&&z>Math.min(b,d)-.4&&z<Math.max(b,d)+.4:Math.abs(z-b)<2-m&&x>Math.min(a,c)-.4&&x<Math.max(a,c)+.4)return true;return false;}
export const under=(x,z)=>z<OSS.box[3]&&z>OSS.box[1]&&x>OSS.box[0]&&x<OSS.box[2];
// ---- what stands here: [model, x, z, yaw, blocks (half sizes in its own turn: dx,dz,hx,hz)…]
const OSSPIERS=[],O=[],put=(id,x,z,yaw=0,obb=null,m={})=>O.push({id,x,z,yaw,...(obb?{obb}:{}),y:m.y!=null?m.y:marchY(x,z)-(m.sink||0),...m,area:'marches'});
const WALL=[[0,0,2.6,.5]],TREE=[[0,0,.45,.45]];
// the postern: the castle's back wall, a small iron-bound door in it
put('mr_postern',1040,-2901.5,PI,[[0,0,13,1.6]]);
// and Castle Doom over it, from behind: the curtain wall running off both ways between its towers, the great hall's roofs, and his own tower
for(const x of [1022.5,1057.5])put('cd_tower_s',x,-2901,PI,[[0,0,5.2,5.2]],{y:0});for(const x of [971,1124])put('cd_tower',x,-2900,PI,[[0,0,7.4,7.4]],{y:0});
for(let i=0;i<5;i++)put('cd_curtain',1014-i*8.2,-2901,PI,[[0,0,4.1,2.6]],{y:0});for(let i=0;i<7;i++)put('cd_curtain',1066-.1+i*8.2,-2901,PI,[[0,0,4.1,2.6]],{y:0});
put('cd_donjon',1078,-2888,PI,null,{y:0});put('cd_keep',1050,-2858,PI,null,{y:0});
// Drowned Hallow: six houses without roofs round a black pond, a church stump, carts and fences
{const S=SITES.village;[[950,-3002,.5],[995,-3014,-1.4],[947,-3030,1.2],[964,-3043,PI-.2],[1002,-3037,-2.0]].forEach(([x,z,y],i)=>put(i%2?'mr_house2':'mr_house',x,z,y,[[0,-3.1,4.1,.5],[-3.7,0,.5,3.4],[3.7,0,.5,3.4],[-2.6,3.1,1.5,.5],[2.6,3.1,1.5,.5]]));put('mr_well',965,-3030.5,.3,[[0,0,1.2,1.2]]);put('mr_cart',961,-3009.5,.9,[[0,0,1.1,1.9]]);put('mr_cart',991,-3029,-2.2,[[0,0,1.1,1.9]]);
 for(const [x,z,y] of [[940,-3014,1.5],[941,-3019,1.6],[977,-3050,.1],[982.4,-3050.6,.05],[1007,-3022,1.4]])put('mr_fence',x,z,y,[[0,0,2.6,.2]]);for(const [x,z] of [[944,-3040],[955,-3052],[1009,-3004]])put('mr_deadtree',x,z,x*1.3,TREE);}
// the crossroads: a bell hung in a dead oak, wayside crosses
put('mr_belltree',1064,-3103,.4,[[0,0,.9,.9]]);put('mr_cross',1053,-3092,.9,[[0,0,.6,.6]]);put('mr_cross',1033,-2958,-.6,[[0,0,.6,.6]]);
// the quarry: cut faces of rock on three sides, a treadwheel crane, blocks, iron ore
{const S=SITES.quarry;for(let i=0;i<9;i++){const a=-2.25+i*.56,x=S.x+Math.sin(a+E)*23.5,z=S.z-Math.cos(a+E)*21;put('mr_cliff',x,z,Math.atan2(S.x-x,S.z-z),[[0,-1.2,5.4,2.4]],{sink:.4,s:.95+hash(i,3,9)*.2});}put('mr_crane',1188,-3052,-.7,[[0,0,2.0,2.4]]);for(const [x,z,y] of [[1176,-3029,.3],[1193,-3034,1.1],[1183,-3046.5,2.2],[1172,-3050,.8]])put('mr_blocks',x,z,y,[[0,0,1.6,1.1]]);put('mr_forge',1196,-3044,-1.9,[[0,0,1.6,1.1]]);}
// the abbey: a nave without a roof (its long axis east-west, the west front gone), a crossing where Aldric stands, graves
{const S=SITES.abbey,L=[-22,-15.6,-9.2,-2.8,3.6,10,16.4];for(const u of L)for(const s of [-1,1])put(hash(u,s,4)>.3?'mr_nave':'mr_nave_b',S.x+u,S.z+s*8.6,s<0?0:PI,[[-3.2,0,.8,.9],[3.2,0,.8,.9],[0,-.1,3,.35]]);put('mr_apse',S.x-28.2,S.z,E,[[0,-1.2,8.6,1.2]]);put('mr_altar',S.x-22.8,S.z,E,[[0,0,1.8,.7]]);
 for(let i=0;i<22;i++){const x=S.x-18+(i%11)*3.6+hash(i,1,3)*1.1,z=S.z+(i<11?15.6:-15.4)+(hash(i,2,3)-.5)*4;put(['mr_grave','mr_grave_b','mr_cross'][i%3],x,z,(i<11?PI:0)+(hash(i,5,3)-.5)*.5,[[0,0,.55,.3]]);}put('mr_rubble',S.x+4,S.z+3.4,.4,[[0,0,1.5,1.1]]);put('mr_rubble',S.x-6,S.z-4.6,2.1,[[0,0,1.5,1.1]]);}
// the Bell Pit: the ring wall with its niches, the great cracked bell on the floor, broken stairs
put('mr_pit',PIT.x,PIT.z,0,null,{y:SITES.pit.y-PIT.d});put('mr_bell',PIT.x+7.8,PIT.z-6.2,.6,[[0,0,1.9,1.9]],{y:SITES.pit.y-PIT.d});for(const s of [-1,1])put('mr_guard',PIT.x-PIT.r-PIT.rl-.6,PIT.z+s*3.6,-E,[[0,0,.7,.7]]);
// Thornhold: a square of walls with four towers, the gate broken in, thorns through all of it
{const S=SITES.fort,W=25;for(let i=0;i<8;i++){const u=-W+3.1+i*6.26;if(!(i===3||i===4))put(hash(i,1,8)>.45?'mr_wall':'mr_wall_b',S.x+u,S.z+W,0,[[0,0,3.2,.95]]);put(hash(i,2,8)>.45?'mr_wall':'mr_wall_b',S.x+u,S.z-W,PI,[[0,0,3.2,.95]]);put(hash(i,3,8)>.45?'mr_wall':'mr_wall_b',S.x-W,S.z+u,-E,[[0,0,3.2,.95]]);put(hash(i,4,8)>.45?'mr_wall':'mr_wall_b',S.x+W,S.z+u,E,[[0,0,3.2,.95]]);}
 for(const [a,b] of [[-1,-1],[1,-1],[-1,1],[1,1]])put(a*b>0?'mr_tower':'mr_tower_b',S.x+a*W,S.z+b*W,Math.atan2(a,b),[[0,0,3.6,3.6]]);put('mr_gate',S.x,S.z+W,0,[[-4.4,0,1.9,1.6],[4.4,0,1.9,1.6]]);
 for(const [x,z,y] of [[-15,-13,.2],[14,-15,1.4],[-17,7,2.3],[17,9,3.6],[0,-19,.1]])put('mr_thorns',S.x+x,S.z+z,y,[[0,0,2.2,1.6]]);put('mr_throne',S.x,S.z-14.4,0,[[0,0,1.5,1.2]]);put('mr_rubble',S.x+9,S.z+11,1,[[0,0,1.5,1.1]]);put('mr_rubble',S.x-9,S.z-3,2.6,[[0,0,1.5,1.1]]);}
// the open country: boulders, dead trees, old boundary stones and broken wall, never on a road or a site
export const free=(x,z,m=3)=>roadD(x,z)>m+2&&Object.values(SITES).every(S=>Math.hypot(x-S.x,z-S.z)>S.r+m);
for(let i=0,n=0;i<900&&n<86;i++){const x=844+hash(i,11,1)*392,z=-3316+hash(i,12,1)*396;if(!free(x,z,4)||O.some(o=>Math.hypot(o.x-x,o.z-z)<8))continue;const q=hash(i,13,1),s=.7+hash(i,14,1)*.7;n++;if(q<.5)put(q<.25?'mr_boulder':'mr_boulder_b',x,z,q*25,[[0,0,1.5*s,1.2*s]],{s,sink:.25});else if(q<.86)put('mr_deadtree',x,z,q*40,TREE,{s:.8+s*.3});else put('mr_wall_low',x,z,q*31,WALL,{sink:.2});}
// ==== the Weeping Fen
const DECK=[[-2.55,.375,.05,2.07],[2.55,.375,.05,2.07]],HUT=[[0,-.1,3.3,3.2]];
{const S=SITES.eel;[[670,-3095,2.7],[703,-3094,-2.8],[715,-3080,-1.5],[671,-3055.5,.9],[698,-3056,.1]].forEach(([x,z,y])=>put('mr_stilt',x,z,y,HUT,{y:S.y+.1}));for(const [x,z,y] of [[697.5,-3084,.5],[710,-3066,2.2],[684,-3055,-.7],[574,-2992,1.3],[566,-3192,.2],[737,-3085,2.6]])put('mr_punt',x,z,y,[[0,0,.6,2.2]]);
 for(const [x,z] of [[707,-3086],[688,-3069]])put('mr_well',x,z,x,[[0,0,1.2,1.2]]);for(const [x,z,y] of [[720,-3092,.4],[668,-3078,1.6]])put('mr_fence',x,z,y,[[0,0,2.6,.2]]);}
{const S=SITES.sunken;put('mr_sunken',S.x-3,S.z-8,.42,[[-2.7,0,1.5,.6],[2.7,0,1.5,.6],[-3.75,-4,.5,3.7],[3.75,-4,.5,3.7]],{y:S.y-.35});for(let i=0;i<11;i++){const a=i*.62+.4,q=11+hash(i,2,71)*8;put(['mr_grave','mr_cross','mr_grave_b'][i%3],S.x+Math.cos(a)*q,S.z+Math.sin(a)*q,hash(i,3,71)*1.2-.6,[[0,0,.55,.3]],{sink:.25});}put('mr_belltree',S.x+13,S.z+9,1.2,[[0,0,.9,.9]]);}
// a ring of standing stones on the one dry island
{const S=SITES.ring;for(let i=0;i<13;i++){if(i===4)continue;const a=i/13*PI*2+.27,q=21.5;put(i%3?'mr_menhir':'mr_menhir_b',S.x+Math.cos(a)*q,S.z+Math.sin(a)*q,E-a,[[0,0,.75,.55]],{s:.9+hash(i,4,73)*.4});}put('mr_menhir',S.x-6,S.z+14,2,[[0,0,.75,.55]],{s:1.2});}
// ==== the White Reach
put('mr_toll',SITES.toll.x-1,SITES.toll.z-6,.12,[[0,0,3.9,3.9],[0,4.6,.9,1.9]]);for(const [x,z,y] of [[1052,-3420,1.9],[1023.5,-3411,-.5]])put('mr_wall_low',x,z,y,WALL,{sink:.25});put('mr_wagon',1053,-3437,2.5,[[0,0,1.1,2.2]]);
{const S=SITES.last;[[790,-3520,.35],[808,-3526,0],[826,-3518,-.6],[786,-3500,1.5],[822,-3490,-2.4]].forEach(([x,z,y])=>put('mr_logs',x,z,y,[[0,0,3.5,3.0],[-2.3,3.2,.9,.4]]));put('mr_well',804,-3508,.3,[[0,0,1.2,1.2]]);put('mr_wagon',799,-3489,1.2,[[0,0,1.1,2.2]]);for(const [x,z,y] of [[780,-3511,1.5],[815,-3480,.1],[793,-3480,-.1]])put('mr_fence',x,z,y,[[0,0,2.6,.2]]);put('mr_cross',835,-3496,-1.6,[[0,0,.6,.6]]);}
for(let i=0;i<17;i++){const a=i/17*PI*2+hash(i,1,75)*.2,x=MERE.x+Math.cos(a)*(MERE.rx+1),z=MERE.z+Math.sin(a)*(MERE.rz+1);if(roadD(x,z)>4)put(i%3===1?'mr_snowrock':'mr_iceblock',x,z,a*3,[[0,0,1.6,1.3]],{s:.9+hash(i,2,75)*.5});}
{const S=SITES.pass;for(const [x,z,y] of [[1325,-3575,.6],[1339,-3580,-.4],[1350,-3570,1.7],[1344,-3553,2.8],[1326,-3553,-2.2]])put('mr_wagon',x,z,y,[[0,0,1.1,2.2]]);for(let i=0;i<7;i++){const a=PI+.25+i*.44,r=(hash(i,5,77)-.5)*3.2;put('mr_cliff',S.x-Math.cos(a)*(25+r),S.z+Math.sin(a)*(24+r),Math.atan2(Math.cos(a),-Math.sin(a))+(hash(i,7,77)-.5)*.6,[[0,-1.2,5.4,2.4]],{sink:.4+hash(i,9,77)*2.2,s:1.1+hash(i,3,77)*.5});}}
// ==== the Cinder Waste
{const S=SITES.holt;[[1328,-3186,.7],[1340,-3196,.1],[1362,-3186,-.9],[1321,-3163,2.3],[1366,-3166,-1.8]].forEach(([x,z,y])=>put('mr_burnthouse',x,z,y,[[0,2.7,3.3,.3],[0,-2.7,3.3,.3],[-3.05,0,.3,2.7],[3.05,0,.3,2.7]]));put('mr_well',1349,-3170,1,[[0,0,1.2,1.2]]);put('mr_cart',1339,-3178,.7,[[0,0,1.1,1.9]]);for(const [x,z] of [[1322,-3174],[1356,-3200],[1370,-3178]])put('mr_burntree',x,z,x,TREE);}
{const S=SITES.foundry;[[1436,-3072,.35],[1454,-3078,0],[1472,-3070,-.4]].forEach(([x,z,y])=>put('mr_furnace',x,z,y,[[0,0,3.5,3.5],[0,-4.6,1.1,1.3]]));for(const [x,z] of [[1425,-3058],[1481,-3055],[1463,-3088]])put('mr_stack',x,z,x*.7,[[0,0,1.4,1.4]]);for(const [x,z,y] of [[1446,-3040,.8],[1466,-3044,-1.1],[1474,-3034,2.4]])put('mr_crucible',x,z,y,[[0,0,1.5,1.2]]);
 for(const [x,z,k] of [[1432,-3036,0],[1486,-3042,0],[1457,-3026,1],[1432,-3063,1]])put(k?'mr_slag_b':'mr_slag',x,z,x,[[0,0,k?1.3:2.3,k?1.6:1.8]]);put('mr_forge',1478,-3048,-1.4,[[0,0,1.6,1.1]]);}
{const S=SITES.floor;for(let i=0;i<10;i++){const a=i/10*PI*2+.62;if(Math.abs(Math.atan2(Math.sin(a-PI),Math.cos(a-PI)))<.3)continue;const id=['mr_stack','mr_crucible','mr_glass','mr_slag'][i%4],h={mr_stack:[1.4,1.4],mr_crucible:[1.5,1.2],mr_glass:[1,1],mr_slag:[2.3,1.8]}[id];put(id,S.x+Math.cos(a)*24,S.z+Math.sin(a)*23,E-a,[[0,0,...h]]);}}
// the open country of the three: never on a road, a site or in deep water
{const kinds=[[['mr_deadtree',TREE,.6,.5],['mr_reeds',null,.85,.5],['mr_reeds',null,.9,.4],['mr_menhir_b',[[0,0,.75,.55]],.8,.4],['mr_deadtree',TREE,.7,.4]],[['mr_snowrock',[[0,0,2,1.6]],.7,.7],['mr_snowrock',[[0,0,2,1.6]],.6,.6],['mr_boulder',[[0,0,1.5,1.2]],.8,.6],['mr_deadtree',TREE,.8,.3]],[['mr_burntree',TREE,.8,.4],['mr_slag_b',[[0,0,1.3,1.6]],.7,.6],['mr_glass',[[0,0,.9,.9]],.7,.6],['mr_boulder_b',[[0,0,1.5,1.2]],.7,.7],['mr_burntree',TREE,.7,.5]]];let n=0;
 for(let i=0;i<3400&&n<420;i++){const x=MR.box[0]+16+hash(i,11,41)*1168,z=MR.box[1]+16+hash(i,12,41)*868,L=lands(x,z),q=L.findIndex(v=>v>.75);if(q<0||!free(x,z,4)||mereR(x,z)<1.25||O.some(o=>Math.abs(o.x-x)<8&&Math.hypot(o.x-x,o.z-z)<8))continue;const [id,b,s0,ds]=kinds[q][Math.floor(hash(i,13,41)*kinds[q].length)],s=s0+hash(i,14,41)*ds;n++;put(id,x,z,hash(i,15,41)*6.28,b&&b.map(([a,c,hx,hz])=>[a*s,c*s,hx*s,hz*s]),{s,sink:id==='mr_reeds'?.05:.2});}
 // reeds stand thickest along the water's edge
 for(let i=0,m=0;i<2600&&m<230;i++){const x=462+hash(i,21,43)*330,z=-3330+hash(i,22,43)*400,y=marchY(x,z);if(lands(x,z)[0]<.8||y>FEN.y+.12||y<FEN.y-.5||roadD(x,z)<4)continue;m++;put('mr_reeds',x,z,i,null,{s:.8+hash(i,23,43)*.6});}}
// the causeway: boards wherever the fen road is low
export const CAUSEWAY=[];for(const R of ROADS)for(let i=1;i<R.length;i++){const [a,b]=R[i-1],[c,d]=R[i],L=Math.hypot(c-a,d-b),n=Math.round(L/4);for(let k=0;k<n;k++){const t=(k+.5)/n,x=a+(c-a)*t,z=b+(d-b)*t;if(lands(x,z)[0]<.9||Object.values(SITES).some(S=>Math.hypot(x-S.x,z-S.z)<S.r-6))continue;const yaw=Math.atan2(c-a,d-b);put('mr_plank',x,z,yaw,null,{y:-.16,sz:1});CAUSEWAY.push([x,z,yaw]);}}
// ==== the way down, and what is down there
put('mr_crypt',SITES.abbey.x-9,SITES.abbey.z-23.5,0,[[0,-1.9,2,1.9]]);export const CRYPT=[SITES.abbey.x-9,SITES.abbey.z-21.6];
{const P=(id,x,z,yaw,obb=null)=>put(id,x,z,yaw,obb,{y:OSS.y,oss:1});P('mr_oss_hall',OSS.hall.x,OSS.hall.z,0);for(const [x,z] of OSS.cross)P('mr_oss_cross',x,z,0);let k=0;for(const [a,b,c,d] of OSS.links){const L=Math.hypot(c-a,d-b),n=Math.round(L/4);for(let i=0;i<n;i++){const t=(i+.5)/n;P(['mr_oss','mr_oss_b','mr_oss_c'][k++%3],a+(c-a)*t,b+(d-b)*t,a===c?0:E);}}
 for(const [x,z,q,id] of OSS.ends)P(id==='door'?'mr_oss_door':'mr_oss_plug',x,z,[PI,0,-E][q]);for(const [x,z,y] of [[552.6,-4046,.5],[567.8,-4045,-.5],[551.4,-4036.5,1.4],[568.6,-4035.5,-1.4]])P('mr_tomb',x,z,y,[[0,0,.7,1.3]]);
 for(let i=0;i<16;i++){const a=(i+.5)/16*PI*2;OSSPIERS.push([OSS.hall.x+Math.cos(a)*9.4,OSS.hall.z+Math.sin(a)*9.4]);}}
export const marchItems=()=>O;
// the candles down there: where the light comes from [x, y, z, how strong, how far]
export const LAMPS=[...OSS.cross.map(([x,z])=>[x+1.1,1.35,z+1.1,9,14]),...O.filter(o=>o.id==='mr_oss_b').map(o=>[o.x,1.25,o.z,7,12]),...[[552.6,-4046],[567.8,-4045],[551.4,-4036.5],[568.6,-4035.5]].map(([x,z])=>[x+(560-x)*.12,1.5,z+(-4040-z)*.12,13,17])];
// ---- lit braziers: where he rests, and where he wakes when he falls. [id, x, z, name]
export const BRAZIERS=[['postern',1046.5,-2915.5,'The postern gate'],['village',974,-3012,'Drowned Hallow'],['cross',1057.5,-3105.5,'The hanged bell'],['quarry',1160.5,-3040.5,'The quarry'],['abbey',929,-3136.5,'The abbey door'],['pit',1133.5,-3174.5,'Above the Bell Pit'],['fort',1045.4,-3247,'Before Thornhold'],
  ['eel',704,-3073,'Eelwater'],['sunken',573,-3003,'The Sunken Chapel'],['ring',574,-3185,'Before the Drowned Ring'],['toll',1047,-3411,'The Toll Tower'],['last',811,-3500,'Lastlight'],['mere',1001,-3561,'The shore of the Glass Mere'],['pass',1318,-3550,'The Closed Pass'],
  ['holt',1353,-3180,'Cinderholt'],['foundry',1436,-3048,'The Black Foundry'],['floor',1499,-3205,'Above the Casting Floor'],['oss',563.2,-3974.6,'The Ossuary']].map(([id,x,z,name])=>({id,x,z,name,y:marchY(x,z)}));
for(const b of BRAZIERS)put('mr_brazier',b.x,b.z,0,[[0,0,.5,.5]],{y:b.y,brazier:b.id});
// ---- who is about: [kind, x, z, the way he looks, site]. They are all back whenever he rests.
export const FOLK=[['husk',958,-3009,.4,'village'],['husk',975,-3033,2,'village'],['husk',952,-3041,-1,'village'],['levy',984,-3024,-1.8,'village'],['levy',970,-3040,.2,'village'],['spear',998,-3058,-.6,'village'],
  ['levy',1042,-3082,-.9,'cross'],['levy',1074,-3090,-1.6,'cross'],['hexer',1078,-3110,-.8,'cross'],['levy',1118,-3072,-1.4,'quarry'],['brute',1178,-3036,-E,'quarry'],['brute',1187,-3046,-1.2,'quarry'],['levy',1170,-3033,-1.4,'quarry'],['spear',1174,-3048,-1.8,'quarry'],['levy',1192,-3039,-1.7,'quarry'],
  ['levy',985,-3130,1.2,'abbey'],['spear',948,-3136,E,'abbey'],['spear',948,-3146,E,'abbey'],['husk',912,-3126.6,.6,'abbey'],['husk',896,-3158,2.6,'abbey'],['husk',886,-3126.6,1,'abbey'],['levy',912,-3142,E,'abbey'],
  ['hexer',1098,-3150,-.4,'pit'],['levy',1122,-3163,-1.4,'pit'],['spear',1129,-3162,-E,'pit'],['husk',1070,-3174,.1,'fort'],['husk',1066,-3196,.3,'fort'],['spear',1048,-3240,0,'fort'],['spear',1057,-3240,0,'fort'],['hexer',1040,-3268,.4,'fort'],['brute',1064,-3270,-.4,'fort'],
  // the fen: the drowned get up out of the water; reed-men with eel spears
  ['drowned',724,-3062,1,'eel'],['drowned',700,-3078,.4,'eel'],['reedman',686,-3074,1.6,'eel'],['reedman',708,-3060,2.2,'eel'],['drowned',690,-3096,0,'eel'],['bogwitch',696,-3066,1.2,'eel'],
  ['drowned',562,-2996,1.4,'sunken'],['drowned',548,-3000,.6,'sunken'],['bogwitch',553,-3018,.9,'sunken'],['reedman',570,-3014,1.6,'sunken'],['drowned',566,-3022,2.4,'sunken'],
  ['reedman',632,-3146,1,'ring'],['drowned',606,-3172,.8,'ring'],['reedman',582,-3194,.9,'ring'],['bogwitch',592,-3180,.9,'ring'],['drowned',648,-3228,-.4,'ring'],
  // the north: toll-men gone feral, frost-bitten dead, the great ones that carry a tree for a club
  ['tollman',1034,-3418,0,'toll'],['tollman',1050,-3426,.8,'toll'],['frozen',1026,-3432,.5,'toll'],['tollman',1048,-3398,.3,'toll'],['frozen',1012,-3480,.2,'toll'],
  ['frozen',798,-3500,1.2,'last'],['frozen',814,-3514,.4,'last'],['frozen',802,-3518,.6,'last'],['ogre',816,-3506,1,'last'],['tollman',830,-3504,1.5,'last'],['frozen',790,-3508,1.4,'last'],
  ['frozen',984,-3580,.4,'mere'],['tollman',1008,-3548,.3,'mere'],['ogre',990,-3556,.2,'mere'],
  ['tollman',1312,-3556,-1.6,'pass'],['tollman',1334,-3566,-1.8,'pass'],['ogre',1338,-3572,-2,'pass'],['frozen',1346,-3562,-1.4,'pass'],['frozen',1330,-3546,-1,'pass'],['frozen',1290,-3536,-1.2,'pass'],
  // the burnt country: foundrymen who never put the hammer down, ember priests
  ['charred',1332,-3172,-.8,'holt'],['charred',1350,-3188,.3,'holt'],['cinderman',1344,-3184,.2,'holt'],['ember',1358,-3174,-1,'holt'],['charred',1318,-3150,-.6,'holt'],
  ['cinderman',1440,-3058,-1.6,'foundry'],['cinderman',1458,-3062,-1.2,'foundry'],['hammerer',1452,-3048,-1.6,'foundry'],['ember',1470,-3052,-1.6,'foundry'],['cinderman',1466,-3034,-2,'foundry'],['charred',1424,-3044,-1.4,'foundry'],
  ['hammerer',1474,-3204,-1.6,'floor'],['ember',1492,-3214,-1.6,'floor'],['cinderman',1484,-3216,-1.6,'floor'],['charred',1440,-3202,-1.5,'floor'],
  // under the abbey
  ['bones',560,-3984,PI-PI,'oss'],['bones',540,-3972,E,'oss'],['bones',524,-3982,.2,'oss'],['bones',524,-3960,PI,'oss'],['bonepriest',524,-4000,E,'oss'],['bones',540,-4000,E,'oss'],['bones',580,-3972,-E,'oss'],['ossguard',596,-3984,0,'oss'],['bones',596,-4014,0,'oss'],['bonepriest',596,-4000,-E,'oss'],['bones',606,-3972,-E,'oss'],['ossguard',560,-4008,0,'oss']].map(([kind,x,z,yaw,site])=>({kind,x,z,yaw,site}));
export const BOSSES={aldric:{x:887,z:-3142,yaw:E,r:15,door:[917,-3142],site:'abbey'},warden:{x:PIT.x+3,z:PIT.z,yaw:-E,r:PIT.r-1,door:[PIT.x-PIT.r+1,PIT.z],site:'pit'},thorn:{x:1052,z:-3291,yaw:0,r:20,door:[1052,-3260],site:'fort'},
  maren:{x:545,z:-3209,yaw:.9,r:18.5,door:[559,-3199.5],site:'ring'},ysolt:{x:990,z:-3632,yaw:0,r:24,door:[992,-3610],site:'mere'},brannoc:{x:1536,z:-3214,yaw:-E,r:19.5,door:[1518,-3214],site:'floor'},ossian:{x:560,z:-4043,yaw:0,r:8.6,door:[560,-4032.6],site:'oss'}};
// ---- the mission board: never the last one. Three at a time, new ones each day and whenever one is done; harder as he rises.
export const WORK=[{id:'clear',icon:'⚔️',sites:['village','cross','quarry','abbey','pit','fort','eel','sunken','toll','last','pass','holt','foundry','oss'],t:s=>`Clear ${s}`,why:['The road past it is closed after dark. Open it.','Three farms have gone quiet there. See to it.','My captains want it empty by morning.']},{id:'ore',icon:'⛏',sites:['quarry','foundry'],t:s=>s.includes('Foundry')?'Star-black iron from the foundry':'Iron for the forge',why:['Bring back the good iron that is lying there. What is standing on it is your concern.']},
  {id:'light',icon:'🔥',sites:['village','cross','quarry','abbey','pit','fort','eel','sunken','ring','toll','last','mere','pass','holt','foundry','floor','oss'],t:s=>`Light the brazier at ${s}`,why:['A lit brazier is a border. Move mine.']},{id:'lost',icon:'📜',sites:['village','abbey','fort','sunken','last','pass','holt','oss'],t:s=>`What was left at ${s}`,why:['A courier did not come back. I want what she carried.','There is a book there with my family’s name in it.']},
  {id:'boss',icon:'👑',sites:['abbey','pit','fort','ring','mere','floor','oss'],t:s=>`The master of ${s}`,why:['No one I sent came back to describe it. You will.','It has stood up again. Put it down.']}];
const siteName=k=>k==='oss'?'the Ossuary':SITES[k].name.replace(/^The /,'the ');
// how far out a place is: it is offered once he is ready for it, and pays for the walk
export const HARD={village:0,cross:.5,quarry:1,abbey:1.5,pit:2,fort:2.5,oss:2,eel:1.5,sunken:2,ring:3,toll:2.5,last:3,mere:4,pass:3.5,holt:2.5,foundry:3,floor:4};
export const READY={abbey:3,pit:6,fort:9,oss:5,ring:8,floor:12,mere:14};
export function board(rec,day,rnd=null){let s=Math.floor(day)*7919+(rec.jobs||0)*131+17;const R=rnd||(()=>(s=(s*16807+11)%2147483647)/2147483647);for(let i=0;i<4;i++)R();const o=[],used=new Set();for(let g=0;o.length<3&&g<400;g++){const W=WORK[Math.floor(R()*WORK.length)],site=W.sites[Math.floor(R()*W.sites.length)];
    if(used.has(W.id)||used.has(site)||W.id==='light'&&rec.lit[site]||W.id==='boss'&&rec.lvl<READY[site]||W.id!=='boss'&&rec.lvl<HARD[site]*3-3)continue;used.add(W.id);used.add(site);const tier=Math.floor((rec.lvl-1)/4),k=1+.3*tier+(W.id==='boss'?1.4:0)+HARD[site]*.28;
    o.push({id:`${W.id}:${site}:${Math.floor(day)}:${rec.jobs||0}`,kind:W.id,site,tier,icon:W.icon,title:W.t(siteName(site)),why:W.why[Math.floor(R()*W.why.length)],pay:{crowns:Math.round(70*k/5)*5,xp:Math.round(110*k/5)*5,ore:W.id==='ore'?4:1+Math.floor(k/1.6),star:W.id==='boss'?1:0},n:0,need:W.id==='ore'?4:1});}return o;}
// where the thing asked for lies: iron on the quarry floor, the courier's satchel
export const FINDS={ore:[[1180,-3030.5],[1189.5,-3040],[1179,-3043],[1170.5,-3045]],lost:{village:[966,-3036],abbey:[879.8,-3138.4],fort:[1057,-3294],sunken:[553,-3010],last:[812,-3518],pass:[1331,-3570],holt:[1350,-3183],oss:[524,-4012]},foundry:[[1444,-3046],[1461,-3052],[1470,-3040],[1450,-3064]]};
// what blocks walking, on a grid of this country's own (finer than the city's): used by the walking grid and by a fight
export function solid(x,z,m=0){if(under(x,z)){if(!inOss(x,z,m+.18))return true;for(const [a,b] of OSSPIERS)if(Math.hypot(x-a,z-b)<.66+m)return true;}else if(!inM(x,z)||x<MR.box[0]+7||x>MR.box[2]-7||z<MR.box[1]+7||z>-2903.6||deep(x,z)||x>1430&&running(x,z,m+.12))return true;const dx=x-PIT.x,dz=z-PIT.z,d=Math.hypot(dx,dz),onR=Math.abs(dz)<PIT.rw-.35-m&&dx<0;if(d>PIT.r-.7-m&&d<PIT.r+1.1+m&&!onR)return true;if(dx<0&&-dx<PIT.r+PIT.rl&&d>=PIT.r&&Math.abs(dz)>PIT.rw-.35-m&&Math.abs(dz)<PIT.rw+.6+m)return true;
  for(const o of near(x,z)){const c=Math.cos(o.yaw),s=Math.sin(o.yaw),u=(x-o.x)*c-(z-o.z)*s,v=(x-o.x)*s+(z-o.z)*c;for(const [a,b,hx,hz] of o.obb)if(Math.abs(u-a)<hx+m&&Math.abs(v-b)<hz+m)return true;}return false;}
// water over his chest: only out in the fen, and never where the causeway runs
const deep=(x,z)=>x<822&&z>-3400&&roadD(x,z)>2.2&&marchY(x,z)<FEN.deep;
const GRID=new Map(),gk=(i,j)=>i*4096+j+2048;for(const o of O)if(o.obb){const R=Math.max(...o.obb.map(([a,b,p,q])=>Math.hypot(Math.abs(a)+p,Math.abs(b)+q)))+1;for(let i=Math.floor((o.x-R)/8);i<=Math.floor((o.x+R)/8);i++)for(let j=Math.floor((o.z-R)/8);j<=Math.floor((o.z+R)/8);j++){const k=gk(i,j);(GRID.get(k)||GRID.set(k,[]).get(k)).push(o);}}
const NONE=[];const near=(x,z)=>GRID.get(gk(Math.floor(x/8),Math.floor(z/8)))||NONE;
