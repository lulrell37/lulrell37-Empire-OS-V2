// The Savage Land (owner, 2026-12-18: "add an island called savage lands and when you go here it turns into an ark style game"), numbers only: a jungle island out
// to sea, reached by boat. -z is north. West: the landing beach and the river mouth. Middle: jungle round a lake, open grassland where the herds graze. South-east:
// swamp. North-east: the volcano. savage.js draws it, savageSim.js is what lives and grows on it, savagePlay.js is his hands. Everything on it is ours or older than names.
import {hash} from './trees.js';
const PI=Math.PI,cl=(v,a,b)=>v<a?a:v>b?b:v,sm=t=>{t=cl(t,0,1);return t*t*(3-2*t);},hyp=Math.hypot;
const n2=(x,z,k)=>{const i=Math.floor(x),j=Math.floor(z),u=sm(x-i),v=sm(z-j);return (hash(i,j,k)*(1-u)+hash(i+1,j,k)*u)*(1-v)+(hash(i,j+1,k)*(1-u)+hash(i+1,j+1,k)*u)*v;};
export const fbm=(x,z,k=0)=>n2(x,z,k)*.56+n2(x*2.07,z*2.07,k+1)*.28+n2(x*4.2,z*4.2,k+2)*.16;
export const SV={box:[2230,2060,3070,2700],c:[2650,2380],rx:352,rz:262,sea:0};
export const VOLCANO={x:2806,z:2266,r:142,h:112,crater:21},LAKE={x:2648,z:2332,r:29,y:5.4},SWAMP={x:2792,z:2482,r:78,y:.55},PLAIN={x:2616,z:2464,r:92,y:6.4};
// the river: out of the lake and down to the west beach, [x, z, water height, half width]
export const RIVER=[[2632,2338,5.4,5],[2590,2352,5.1,4.6],[2546,2340,4.4,4.6],[2496,2364,3.2,5],[2436,2358,1.9,5.5],[2382,2374,.8,6.5],[2330,2380,.05,9],[2286,2384,0,14]];
// how far in from the shore, 0 at the water's edge, 1 in the middle, below 0 out at sea
export function inland(x,z){const dx=(x-SV.c[0])/SV.rx,dz=(z-SV.c[1])/SV.rz,a=Math.atan2(dz,dx),d=hyp(dx,dz);const e=.93+.075*Math.sin(a*3+1.1)+.05*Math.sin(a*5+.4)+.035*Math.sin(a*8+2.6)+.03*Math.sin(a*13);return 1-d/e;}
// distance to the river's middle, its water height and half width there
export function river(x,z){let b=null,bd=1e9;for(let i=1;i<RIVER.length;i++){const [ax,az,ay,aw]=RIVER[i-1],[cx,cz,cy,cw]=RIVER[i],u=cx-ax,v=cz-az,t=cl(((x-ax)*u+(z-az)*v)/(u*u+v*v),0,1),d=hyp(x-ax-u*t,z-az-v*t);if(d<bd){bd=d;b={d,y:ay+(cy-ay)*t,w:aw+(cw-aw)*t};}}return b;}
export function savageY(x,z){const s=inland(x,z);if(s<-.02)return Math.max(-9,s*46);
  // the beach climbs slowly, then the land behind it
  let y=s<.075?s*34:2.55+(fbm(x/74,z/74,31)-.30)*19*sm((s-.075)/.2)+(fbm(x/21,z/21,35)-.5)*2.6*sm((s-.09)/.1);y=Math.max(y,Math.min(s*34,1.5));
  const P=PLAIN,p=hyp(x-P.x,(z-P.z)*1.25)/P.r;if(p<1.4)y=(P.y+(fbm(x/40,z/40,41)-.5)*2.2)+(y-P.y-(fbm(x/40,z/40,41)-.5)*2.2)*sm((p-.72)/.62);
  const S=SWAMP,w=hyp(x-S.x,z-S.z)/S.r;if(w<1.35){const b=S.y-.35+(fbm(x/9,z/9,43)-.42)*2.3;y=b+(y-b)*sm((w-.76)/.55);}
  const V=VOLCANO,d=hyp(x-V.x,z-V.z);if(d<V.r){const k=1-d/V.r,rib=1+.12*Math.sin(Math.atan2(z-V.z,x-V.x)*9+fbm(x/30,z/30,47)*7)*sm(k*4)*(1-sm((k-.7)/.2)),c=d<V.crater?-13*sm((V.crater-d)/10):0;y+=V.h*Math.pow(k,1.75)*rib+c;}
  const L=LAKE,l=hyp(x-L.x,(z-L.z)*1.12)*(1+.12*Math.sin(Math.atan2(z-L.z,x-L.x)*4));if(l<L.r+16)y=l<L.r?L.y-.05-3.6*sm((L.r-l)/9):L.y+.05+(y-L.y)*sm((l-L.r)/16);
  const R=river(x,z);if(R.d<R.w+13){const bank=R.y+.35,bed=R.y-1.1;const v=R.d<R.w?bed+(R.y-.02-bed)*sm((R.d-R.w*.35)/(R.w*.65)):bank-.37+.37*sm((R.d-R.w)/1.5);y=R.d<R.w?Math.min(y,v):Math.min(y,v+(Math.max(y,v)-v)*sm((R.d-R.w-.6)/12.4));if(R.d>=R.w)y=Math.max(y,Math.min(v,y+1));}
  return y;}
// the water's height over a place, or null on dry ground
export function waterY(x,z){const y=savageY(x,z),L=LAKE;if(hyp(x-L.x,z-L.z)<L.r+4&&y<L.y)return L.y;const R=river(x,z);if(R.d<R.w+.5&&y<R.y)return R.y;if(hyp(x-SWAMP.x,z-SWAMP.z)<SWAMP.r+12&&y<SWAMP.y)return SWAMP.y;return y<SV.sea?SV.sea:null;}
export const depth=(x,z)=>{const w=waterY(x,z);return w==null?0:w-savageY(x,z);};
export const fresh=(x,z)=>{const L=LAKE,R=river(x,z);return hyp(x-L.x,z-L.z)<L.r+3||R.d<R.w+1.4&&R.y>.6;};   // the swamp and the sea are not to drink
export function biome(x,z){const s=inland(x,z);if(s<0)return 'sea';if(waterY(x,z)!=null&&hyp(x-SWAMP.x,z-SWAMP.z)>SWAMP.r+10)return 'water';const v=hyp(x-VOLCANO.x,z-VOLCANO.z);if(v<VOLCANO.r*.70+(fbm(x/16,z/16,51)-.5)*26)return 'volcano';if(hyp(x-SWAMP.x,z-SWAMP.z)<SWAMP.r+(fbm(x/14,z/14,53)-.5)*18)return 'swamp';if(s<.082+(fbm(x/12,z/12,55)-.5)*.03)return 'beach';if(hyp(x-PLAIN.x,(z-PLAIN.z)*1.25)<PLAIN.r+(fbm(x/20,z/20,57)-.5)*34)return 'plain';return 'jungle';}
export const slope=(x,z)=>{const e=1.1,y=savageY(x,z);return hyp(savageY(x+e,z)-y,savageY(x,z+e)-y)/e;};
// ---- where he comes ashore, and the places with a name
export const LANDING={x:2329,z:2440,yaw:PI/2};
export const PLACES=[{id:'landing',name:'Landing Beach',x:2338,z:2436,r:34},{id:'mouth',name:'The river mouth',x:2350,z:2378,r:30},{id:'lake',name:'Mirror Lake',x:2648,z:2332,r:46},{id:'plain',name:'The Long Grass',x:2616,z:2464,r:80},{id:'swamp',name:'The Drowned Trees',x:2792,z:2482,r:74},{id:'volcano',name:'Old Ember',x:2806,z:2266,r:96},{id:'jungle',name:'The Green Dark',x:2470,z:2262,r:80},{id:'point',name:'Bone Point',x:2690,z:2160,r:46}];
// ---- what there is to gather. Trees and rocks stand where they always stood; a grid gives each its place
// tool: what it takes to work it well. bare: what bare hands get. give: with the tool. n = how many good blows are in it. r = what it blocks
export const NODES={tree:{name:'Tree',tool:'axe',bare:{wood:1},give:{wood:4},also:{bark:.35},n:7,r:.42,back:30},palm:{name:'Palm',tool:'axe',bare:{wood:1,fibre:1},give:{wood:3,fibre:2},n:5,r:.26,back:24},giant:{name:'Old giant',tool:'axe',bare:{wood:1},give:{wood:7},also:{resin:.4},n:14,r:1.15,back:70},
  dead:{name:'Dead tree',tool:'axe',bare:{wood:1},give:{wood:3},n:4,r:.32,back:30},rock:{name:'Rock',tool:'pick',bare:{stone:1},give:{stone:4,flint:1},n:7,r:1.0,back:40},boulder:{name:'Boulder',tool:'pick',bare:{stone:1},give:{stone:6,flint:2},n:12,r:1.8,back:70},
  obsidian:{name:'Obsidian',tool:'pick',bare:{},give:{obsidian:2,stone:1},n:6,r:.9,back:90},ironrock:{name:'Rust-streaked rock',tool:'pick',bare:{stone:1},give:{iron:2,stone:2},n:7,r:1.1,back:90},
  bush:{name:'Berry bush',bare:{berries:4,fibre:2},give:{berries:4,fibre:2},n:1,r:0,back:9},fern:{name:'Fern',bare:{fibre:4},give:{fibre:4},n:1,r:0,back:7},loose:{name:'Loose stones',bare:{stone:2,flint:1},give:{stone:2,flint:1},n:1,r:0,back:10},drift:{name:'Driftwood',bare:{wood:3},give:{wood:3},n:1,r:0,back:10},reed:{name:'Reeds',bare:{fibre:5},give:{fibre:5},n:1,r:0,back:8}};
const GROW={jungle:[['tree',.50],['giant',.045],['bush',.13],['fern',.20],['rock',.03],['loose',.05]],beach:[['palm',.13],['drift',.07],['loose',.07],['rock',.02]],plain:[['tree',.045],['bush',.06],['rock',.035],['loose',.04],['boulder',.008]],swamp:[['dead',.17],['reed',.24],['tree',.07],['fern',.05]],volcano:[['obsidian',.075],['ironrock',.085],['boulder',.07],['rock',.11],['dead',.03]]};
const CELL=6.4;
export function nodeAt(i,j){const x=(i+.5+(hash(i,j,101)-.5)*.84)*CELL,z=(j+.5+(hash(i,j,102)-.5)*.84)*CELL;if(x<SV.box[0]||x>SV.box[2]||z<SV.box[1]||z>SV.box[3])return null;const b=biome(x,z),L=GROW[b];if(!L||hyp(x-LANDING.x,z-LANDING.z)<7||waterY(x,z)!=null&&b!=='swamp')return null;const q0=hash(i,j,103);let q=q0*(b==='jungle'?1/(.55+.75*fbm(x/33,z/33,61)):1);for(const [k,p] of L){if((q-=p)<0){if(slope(x,z)>(b==='volcano'?1.1:.8))return null;return {id:i+','+j,k,x,z,s:.78+hash(i,j,104)*.5,yaw:hash(i,j,105)*6.283,v:Math.floor(hash(i,j,106)*4),b};}}return null;}
const memo=new Map();
export function nodesNear(x,z,r){const o=[],n=Math.ceil(r/CELL),ci=Math.floor(x/CELL),cj=Math.floor(z/CELL);for(let i=ci-n;i<=ci+n;i++)for(let j=cj-n;j<=cj+n;j++){const id=i+','+j;let q=memo.get(id);if(q===undefined)memo.set(id,q=nodeAt(i,j));if(q&&hyp(q.x-x,q.z-z)<r)o.push(q);}return o;}
export function allNodes(){const o=[];for(let i=Math.floor(SV.box[0]/CELL);i<=SV.box[2]/CELL;i++)for(let j=Math.floor(SV.box[1]/CELL);j<=SV.box[3]/CELL;j++){const id=i+','+j;let q=memo.get(id);if(q===undefined)memo.set(id,q=nodeAt(i,j));if(q)o.push(q);}return o;}
// ---- who lives where: a herd or a pack has a home ground it wanders in. [kind, how many, x, z, how far they roam]
export const HERDS=[['compy',5,2362,2402,38],['compy',5,2560,2300,46],['compy',4,2712,2196,40],['para',5,2572,2446,52],['para',4,2470,2392,44],['trike',4,2640,2492,48],['trike',3,2560,2502,42],['stego',2,2524,2286,40],['stego',2,2694,2402,40],
  ['brachio',2,2636,2430,54],['raptor',3,2462,2246,54],['raptor',4,2596,2238,58],['raptor',3,2720,2440,56],['spino',1,2796,2488,52],['rex',1,2700,2300,96],['ptera',4,2690,2164,60],['ptera',3,2816,2264,70]].map(([kind,n,x,z,r],i)=>({id:i,kind,n,x,z,r}));
export const hardAt=(x,z,m=.3)=>{if(savageY(x,z)<-1.5||inland(x,z)<-.075)return true;return false;};
