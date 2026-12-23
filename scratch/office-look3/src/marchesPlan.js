// The Marches: the wild country behind Castle Doom (owner, 2026-12-17: "when i go to Latveria, i kinda want it to feel like a different game, like an elden ring
// type game, i can go on missions, fight bosses, Doom can come too… But i dont want it to be an end to the game"). Numbers only: tests, the map and the walking
// grid read it. North is -z. He comes out of the postern gate in the south; the road forks at the hanged bell. West: the Ashen Abbey. East: the quarry. North:
// the Bell Pit, then the old fortress Mother Thorn has grown over. Models: tools/city/marches.py; marches.js draws the ground; questPlay.js is what he does here.
import {hash} from './trees.js';
const PI=Math.PI,E=PI/2,cl=(v,a,b)=>v<a?a:v>b?b:v,sm=t=>{t=cl(t,0,1);return t*t*(3-2*t);};
export const MR={box:[830,-3330,1250,-2900],entry:[1040,-2914]};
// each site: its middle, how far it reaches, the height it is levelled to
export const SITES={postern:{name:'The postern gate',x:1040,z:-2910,r:13,y:0},village:{name:'Drowned Hallow',x:966,z:-3018,r:30,y:.4},cross:{name:'The hanged bell',x:1060,z:-3098,r:10,y:1.6},quarry:{name:'The Marcher quarry',x:1182,z:-3040,r:27,y:-.6},
  abbey:{name:'The Ashen Abbey',x:900,z:-3142,r:31,y:3.2},pit:{name:'The Bell Pit',x:1166,z:-3168,r:23,y:2.2},fort:{name:'Thornhold',x:1052,z:-3282,r:35,y:4.6}};
export const PIT={x:1166,z:-3168,r:13.5,d:5.2,ramp:[-1,0],rw:2.3,rl:13};   // a round court cut into the hill; one ramp down, from the west
export const ROADS=[[[1040,-2900],[1038,-2935],[1012,-2972],[985,-3000],[978,-3030],[1008,-3068],[1060,-3098]],[[1060,-3098],[1010,-3126],[962,-3138],[926,-3142]],[[1060,-3098],[1108,-3078],[1150,-3052],[1172,-3042]],[[1060,-3098],[1078,-3138],[1112,-3166],[1138,-3168]],[[1078,-3138],[1070,-3190],[1050,-3226],[1052,-3252]]];
const segD=(x,z,[a,b],[c,d])=>{const u=c-a,v=d-b,t=cl(((x-a)*u+(z-b)*v)/(u*u+v*v),0,1);return Math.hypot(x-a-u*t,z-b-v*t);};
export const roadD=(x,z)=>{let m=1e9;for(const R of ROADS)for(let i=1;i<R.length;i++)m=Math.min(m,segD(x,z,R[i-1],R[i]));return m;};
const n2=(x,z,k)=>{const i=Math.floor(x),j=Math.floor(z),u=sm(x-i),v=sm(z-j);return (hash(i,j,k)*(1-u)+hash(i+1,j,k)*u)*(1-v)+(hash(i,j+1,k)*(1-u)+hash(i+1,j+1,k)*u)*v;};
export const fbm=(x,z,k=0)=>n2(x,z,k)*.56+n2(x*2.07,z*2.07,k+1)*.28+n2(x*4.2,z*4.2,k+2)*.16;
const inM=(x,z)=>x>MR.box[0]&&x<MR.box[2]&&z>MR.box[1]&&z<MR.box[3];
// the pit's floor, its ramp, or null
export function pitY(x,z){const dx=x-PIT.x,dz=z-PIT.z,d=Math.hypot(dx,dz),top=SITES.pit.y;if(d<PIT.r)return top-PIT.d;const a=-dx;if(Math.abs(dz)<PIT.rw&&a>0&&a<PIT.r+PIT.rl)return top-PIT.d*(1-sm((a-PIT.r)/PIT.rl));return null;}
export function marchY(x,z){if(!inM(x,z))return 0;const p=pitY(x,z);if(p!=null)return p;
  let hill=(fbm(x/46,z/46,71)-.36)*13+(fbm(x/15,z/15,75)-.5)*1.5+2.2*sm((-2950-z)/260);const edge=Math.min(x-MR.box[0],MR.box[2]-x,z-MR.box[1])/26;if(edge<1)hill+=9*sm(1-edge);hill*=sm((-2903-z)/34);
  const r=roadD(x,z);let y=hill;if(r<15){const c=hill*.62;y=c+(hill-c)*sm((r-2.6)/12.4);}
  for(const k in SITES){const S=SITES[k],d=Math.hypot(x-S.x,z-S.z);if(d<S.r+16)y=S.y+(y-S.y)*sm((d-S.r)/16);}return y;}
// ---- what stands here: [model, x, z, yaw, blocks (half sizes in its own turn: dx,dz,hx,hz)…]
const O=[],put=(id,x,z,yaw=0,obb=null,m={})=>O.push({id,x,z,yaw,...(obb?{obb}:{}),y:m.y!=null?m.y:marchY(x,z)-(m.sink||0),...m,area:'marches'});
const WALL=[[0,0,2.6,.5]],TREE=[[0,0,.45,.45]];
// the postern: the castle's back wall, a small iron-bound door in it
put('mr_postern',1040,-2901.5,0,[[0,0,13,1.6]]);
// Drowned Hallow: six houses without roofs round a black pond, a church stump, carts and fences
{const S=SITES.village;[[950,-3002,.5],[995,-3014,-1.4],[947,-3030,1.2],[964,-3043,PI-.2],[1002,-3037,-2.0]].forEach(([x,z,y],i)=>put(i%2?'mr_house2':'mr_house',x,z,y,[[0,-3.1,4.1,.5],[-3.7,0,.5,3.4],[3.7,0,.5,3.4],[-2.6,3.1,1.5,.5],[2.6,3.1,1.5,.5]]));put('mr_well',969,-3021,.3,[[0,0,1.2,1.2]]);put('mr_cart',958,-3015,.9,[[0,0,1.1,1.9]]);put('mr_cart',991,-3029,-2.2,[[0,0,1.1,1.9]]);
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
for(let i=0,n=0;i<900&&n<86;i++){const x=MR.box[0]+14+hash(i,11,1)*392,z=MR.box[1]+14+hash(i,12,1)*396;if(!free(x,z,4)||O.some(o=>Math.hypot(o.x-x,o.z-z)<8))continue;const q=hash(i,13,1),s=.7+hash(i,14,1)*.7;n++;if(q<.5)put(q<.25?'mr_boulder':'mr_boulder_b',x,z,q*25,[[0,0,1.5*s,1.2*s]],{s,sink:.25});else if(q<.86)put('mr_deadtree',x,z,q*40,TREE,{s:.8+s*.3});else put('mr_wall_low',x,z,q*31,WALL,{sink:.2});}
export const marchItems=()=>O;
// ---- lit braziers: where he rests, and where he wakes when he falls. [id, x, z, name]
export const BRAZIERS=[['postern',1046.5,-2915.5,'The postern gate'],['village',974,-3012,'Drowned Hallow'],['cross',1057.5,-3105.5,'The hanged bell'],['quarry',1160.5,-3040.5,'The quarry'],['abbey',929,-3136.5,'The abbey door'],['pit',1133.5,-3174.5,'Above the Bell Pit'],['fort',1045.4,-3247,'Before Thornhold']].map(([id,x,z,name])=>({id,x,z,name,y:marchY(x,z)}));
for(const b of BRAZIERS)put('mr_brazier',b.x,b.z,0,[[0,0,.5,.5]],{y:b.y,brazier:b.id});
// ---- who is about: [kind, x, z, the way he looks, site]. They are all back whenever he rests.
export const FOLK=[['husk',958,-3009,.4,'village'],['husk',975,-3033,2,'village'],['husk',952,-3041,-1,'village'],['levy',984,-3024,-1.8,'village'],['levy',970,-3040,.2,'village'],['spear',998,-3058,-.6,'village'],
  ['levy',1042,-3082,-.9,'cross'],['levy',1074,-3090,-1.6,'cross'],['hexer',1078,-3110,-.8,'cross'],['levy',1118,-3072,-1.4,'quarry'],['brute',1178,-3036,-E,'quarry'],['brute',1187,-3046,-1.2,'quarry'],['levy',1170,-3033,-1.4,'quarry'],['spear',1174,-3048,-1.8,'quarry'],['levy',1192,-3039,-1.7,'quarry'],
  ['levy',985,-3130,1.2,'abbey'],['spear',948,-3136,E,'abbey'],['spear',948,-3146,E,'abbey'],['husk',912,-3126.6,.6,'abbey'],['husk',896,-3158,2.6,'abbey'],['husk',886,-3126.6,1,'abbey'],['levy',912,-3142,E,'abbey'],
  ['hexer',1098,-3150,-.4,'pit'],['levy',1122,-3163,-1.4,'pit'],['spear',1129,-3162,-E,'pit'],['husk',1070,-3174,.1,'fort'],['husk',1066,-3196,.3,'fort'],['spear',1048,-3240,0,'fort'],['spear',1057,-3240,0,'fort'],['hexer',1040,-3268,.4,'fort'],['brute',1064,-3270,-.4,'fort']].map(([kind,x,z,yaw,site])=>({kind,x,z,yaw,site}));
export const BOSSES={aldric:{x:887,z:-3142,yaw:E,r:15,door:[917,-3142],site:'abbey'},warden:{x:PIT.x+3,z:PIT.z,yaw:-E,r:PIT.r-1,door:[PIT.x-PIT.r+1,PIT.z],site:'pit'},thorn:{x:1052,z:-3291,yaw:0,r:20,door:[1052,-3260],site:'fort'}};
// ---- the mission board: never the last one. Three at a time, new ones each day and whenever one is done; harder as he rises.
export const WORK=[{id:'clear',icon:'⚔️',sites:['village','cross','quarry','abbey','pit','fort'],t:s=>`Clear ${s}`,why:['The road past it is closed after dark. Open it.','Three farms have gone quiet there. See to it.','My captains want it empty by morning.']},{id:'ore',icon:'⛏',sites:['quarry'],t:()=>'Iron for the forge',why:['Bring up the good iron from the quarry floor. What is standing on it is your concern.']},
  {id:'light',icon:'🔥',sites:['village','cross','quarry','abbey','pit','fort'],t:s=>`Light the brazier at ${s}`,why:['A lit brazier is a border. Move mine.']},{id:'lost',icon:'📜',sites:['village','abbey','fort'],t:s=>`What was left at ${s}`,why:['A courier did not come back. I want what she carried.','There is a book there with my family’s name in it.']},
  {id:'boss',icon:'👑',sites:['abbey','pit','fort'],t:s=>`The master of ${s}`,why:['No one I sent came back to describe it. You will.','It has stood up again. Put it down.']}];
const siteName=k=>SITES[k].name.replace(/^The /,'the ');
export function board(rec,day,rnd=null){let s=Math.floor(day)*7919+(rec.jobs||0)*131+17;const R=rnd||(()=>(s=(s*16807+11)%2147483647)/2147483647);for(let i=0;i<4;i++)R();const o=[],used=new Set();for(let g=0;o.length<3&&g<60;g++){const W=WORK[Math.floor(R()*WORK.length)],site=W.sites[Math.floor(R()*W.sites.length)];
    if(used.has(W.id)||used.has(site)||W.id==='light'&&rec.lit[site]||W.id==='boss'&&rec.lvl<({abbey:3,pit:6,fort:9})[site])continue;used.add(W.id);used.add(site);const tier=Math.floor((rec.lvl-1)/4),k=1+.3*tier+(W.id==='boss'?1.4:0)+['village','cross','quarry','abbey','pit','fort'].indexOf(site)*.14;
    o.push({id:`${W.id}:${site}:${Math.floor(day)}:${rec.jobs||0}`,kind:W.id,site,tier,icon:W.icon,title:W.t(siteName(site)),why:W.why[Math.floor(R()*W.why.length)],pay:{crowns:Math.round(70*k/5)*5,xp:Math.round(110*k/5)*5,ore:W.id==='ore'?4:1+Math.floor(k/1.6),star:W.id==='boss'?1:0},n:0,need:W.id==='ore'?4:1});}return o;}
// where the thing asked for lies: iron on the quarry floor, the courier's satchel
export const FINDS={ore:[[1180,-3030.5],[1189.5,-3040],[1179,-3043],[1170.5,-3045]],lost:{village:[966,-3036],abbey:[879.8,-3138.4],fort:[1057,-3294]}};
// what blocks walking, on a grid of this country's own (finer than the city's): used by the walking grid and by a fight
export function solid(x,z,m=0){if(!inM(x,z)||x<MR.box[0]+7||x>MR.box[2]-7||z<MR.box[1]+7||z>-2903.6)return true;const dx=x-PIT.x,dz=z-PIT.z,d=Math.hypot(dx,dz),onR=Math.abs(dz)<PIT.rw-.35-m&&dx<0;if(d>PIT.r-.7-m&&d<PIT.r+1.1+m&&!onR)return true;if(dx<0&&-dx<PIT.r+PIT.rl&&d>=PIT.r&&Math.abs(dz)>PIT.rw-.35-m&&Math.abs(dz)<PIT.rw+.6+m)return true;
  for(const o of near(x,z)){const c=Math.cos(o.yaw),s=Math.sin(o.yaw),u=(x-o.x)*c-(z-o.z)*s,v=(x-o.x)*s+(z-o.z)*c;for(const [a,b,hx,hz] of o.obb)if(Math.abs(u-a)<hx+m&&Math.abs(v-b)<hz+m)return true;}return false;}
const GRID=new Map(),gk=(i,j)=>i*1000+j;for(const o of O)if(o.obb){const R=Math.max(...o.obb.map(([a,b,p,q])=>Math.hypot(Math.abs(a)+p,Math.abs(b)+q)))+1;for(let i=Math.floor((o.x-R-800)/8);i<=Math.floor((o.x+R-800)/8);i++)for(let j=Math.floor((o.z+R+3400)/-8);j<=Math.floor((o.z-R+3400)/-8)+0||j<=Math.floor((o.z-R+3400)/-8);j++){const k=gk(i,j);(GRID.get(k)||GRID.set(k,[]).get(k)).push(o);}}
const NONE=[];const near=(x,z)=>GRID.get(gk(Math.floor((x-800)/8),Math.floor((z+3400)/-8)))||NONE;
