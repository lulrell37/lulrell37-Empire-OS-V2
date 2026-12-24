// Build mode inside a home, the sums (owner, 2026-12-22: "i want the ability to go into build mode and edit the houses… sims 4 build mode as the
// reference"). A home is its plan (rooms, walls, openings: interior.js) plus its furniture; what he changes is kept as a short list of edits on
// top, one per home, in the game save: E = {floors:{<floor>:{move:{id:[x,z,yaw,y]},gone:[id],add:[{id,key,x,z,yaw,y}],rooms,walls}}}. Nothing here
// touches three.js, so test-home-edit.mjs proves it in a second; houseBuild.js draws it and takes his taps.
// All numbers are the plan's own metres. A piece = {id,key,x,z,yaw,y,fit?}; its front looks along +z before it is turned.
import {SIZES} from './pieceSizes.js';
import {shopItem,nameOf} from './homeShop.js';
const PI=Math.PI,r2=v=>Math.round(v*100)/100+0,set=s=>new Set(s.split(' '));
// ---- what kind of thing it is: hung on a wall, hung from the ceiling, lying flat, small enough to stand on something, or standing on the floor
const HUNG=set('xMirR xMirO xTowel xTV hframe1 hframe2 hframe3 frame mirror wclock jkArt1 jkArt2 jkArt3 jkRecords dnRecords dnJerseys dnAcoustic ciHonours stNeonblue stNeongreen lion shield estoc xCurtain mkUp50 mkUp60 mkUp80 mkHood jkHood mkShelf jkBrick xmasWreath gEV gPeg gReel gLetters mlArt1 mlArt2 mlArt3 mlArt4 mlArt5'),
  CEIL=set('xPend pendant hlamp dnChand ciChand chand1 chand2 chand3 lchand fan gBatten'),
  TOP=set('alamp dlamp candles oillamp lantern xBar console2 laptop aclock cvase1 cvase cvase3 cvase4 vase ebooks goblets teaset chess sframe2 pframe ray whale horse bust mclock pillows bowl board kettle jkCoffee mkSet scope vscope chem bunsen meter pcb anthurium'),
  FLAT=set('xRug xRugO jkRug jkRugpat dnRug ciRug wmRugHall wmRugDraw wmRugBed wmRugG wmRugP stRugblue stRuggreen gDrain');
export const kindOf=k=>HUNG.has(k)?'wall':CEIL.has(k)?'ceil':FLAT.has(k)?'flat':TOP.has(k)?'top':'floor';
// the height a new piece hangs at (its lowest point); others hang with their middle at eye height
const HANG={mkUp50:1.45,mkUp60:1.45,mkUp80:1.45,mkHood:1.45,jkHood:1.5,mkShelf:1.6,xCurtain:0,jkBrick:0,dnAcoustic:.35,xTowel:.95,xTV:1,mirror:0,stNeonblue:1.6,stNeongreen:1.5,ciHonours:.9};
// where things stand on it, when that isn't its highest point (a splashback, a monitor, chairs round it)
const TOPS={xBase:.92,xDrw:.92,xSink:.92,mkBase:.89,mkDrw:.89,mkDish:.89,mkSink:.89,jkBase:.92,jkSink:.92,jkDish:.92,xIsland:.92,mkIsland:.92,jkIsland:.92,xDesk:.76,ciDesk:.78,dnDtable:.77,jkDtable:.76,ciDtable:.76,rwtable:.93,dnConsole:.9,jkConsole:.86,xFire:.52,ciLow:.45,dnCtable:.42};
// a few models look along +x instead of +z
const SIDEWAYS=set('dshelf sframe2 pframe');
const SEAT=/hair|tool$|Stool|stool|Bench|ottoman/,TABLE=/table|Table|Desk|desk|sland|console|Console|dnBar/;
export const isSeat=k=>SEAT.test(k)||k==='xArm';
export function sizeOf(key,fit){const s=SIZES[key]||[.6,.6,.6];if(!fit)return s;const k=fit.w?fit.w/s[0]:fit.h?fit.h/s[1]:fit.d?fit.d/s[2]:1;return k===1?s:s.map(v=>v*k);}
export const pieceId=(key,x,z,y=0)=>`${key}@${r2(x)},${r2(z)},${r2(y)}`;
// ---- turned rectangles: {x,z,hx,hz,yaw}
export const foot=(p,pad=0)=>{const s=sizeOf(p.key,p.fit);return {x:p.x,z:p.z,hx:Math.max(.01,s[0]/2+pad),hz:Math.max(.01,s[2]/2+pad),yaw:p.yaw||0};};
const axes=f=>{const c=Math.cos(f.yaw),s=Math.sin(f.yaw);return [[c,-s],[s,c]];};   // its own x and z in the plan (three.js: rotation.y)
export function corners(f){const [u,v]=axes(f);return [[-1,-1],[1,-1],[1,1],[-1,1]].map(([a,b])=>[f.x+u[0]*a*f.hx+v[0]*b*f.hz,f.z+u[1]*a*f.hx+v[1]*b*f.hz]);}
export function inside(f,x,z){const [u,v]=axes(f),dx=x-f.x,dz=z-f.z;return Math.abs(dx*u[0]+dz*u[1])<=f.hx&&Math.abs(dx*v[0]+dz*v[1])<=f.hz;}
export function hits(a,b){const A=axes(a),B=axes(b),d=[b.x-a.x,b.z-a.z],R=(f,X,n)=>f.hx*Math.abs(X[0][0]*n[0]+X[0][1]*n[1])+f.hz*Math.abs(X[1][0]*n[0]+X[1][1]*n[1]);
  for(const n of [...A,...B])if(Math.abs(d[0]*n[0]+d[1]*n[1])>=R(a,A,n)+R(b,B,n))return false;return true;}
const box=(x0,z0,x1,z1)=>({x:(x0+x1)/2,z:(z0+z1)/2,hx:Math.abs(x1-x0)/2,hz:Math.abs(z1-z0)/2,yaw:0});
// ---- the plan
export const roomAt=(F,x,z)=>F.rooms.find(r=>!r.void&&x>=r.x0&&x<=r.x1&&z>=r.z0&&z<=r.z1)||null;
export function wallInfo(W){const [ax,az]=W.a,[bx,bz]=W.b,L=Math.hypot(bx-ax,bz-az)||1e-6,ux=(bx-ax)/L,uz=(bz-az)/L;return {ax,az,L,ux,uz,nx:-uz,nz:ux,t:W.t||.14,at:(s,o=0)=>[ax+ux*s-uz*o,az+uz*s+ux*o]};}
const strip=(I,s0,s1,o)=>{const [x,z]=I.at((s0+s1)/2);return {x,z,hx:(s1-s0)/2,hz:o,yaw:-Math.atan2(I.uz,I.ux)};};   // along a wall, o metres to either side
const opW=o=>o.w||(o.kind?.9:1.8),walkable=o=>o.kind!=='window'&&o.kind!=='elevator';
// a wall with nothing on one side of it at this spot is an outside wall
export function outsideWall(F,W,s){const I=wallInfo(W);s=s??I.L/2;const o=I.t/2+.25;return !roomAt(F,...I.at(s,o))||!roomAt(F,...I.at(s,-o));}
// the solid stretches of a wall (windows count: their sill is in the way of furniture)
function solids(W,I){const ops=(W.open||[]).filter(walkable).map(o=>[o.at-opW(o)/2,o.at+opW(o)/2]).sort((a,b)=>a[0]-b[0]),out=[];let c=0;for(const [a,b] of ops){if(a-c>.02)out.push([c,a]);c=b;}if(I.L-c>.02)out.push([c,I.L]);return out;}
// ---- the furniture as it stands now: the plan's own pieces with his changes on them
export function pieces(base,e){const out=[],mv=e&&e.move||{},gone=new Set(e&&e.gone||[]);
  for(const b of base){if(gone.has(b.id))continue;const m=mv[b.id];out.push(m?{...b,x:m[0],z:m[1],yaw:m[2],y:m[3]}:b);}
  for(const a of e&&e.add||[])out.push(a);
  const D=e&&e.dye;return D?out.map(p=>D[p.id]?{...p,dye:D[p.id]}:p):out;}   // dye: {id:'#colour'} (dye.js)
const span=p=>{const h=sizeOf(p.key,p.fit)[1];return [p.y||0,(p.y||0)+h];};
// what a small thing would stand on at this spot: the highest top under it (a table, a counter), or the floor
export function surfaceAt(list,x,z,not){let y=0,on=null;for(const p of list){if(p===not||p.id===not||kindOf(p.key)!=='floor'||p.y>.05)continue;const c=shopItem(p.key);if(isSeat(p.key)||c&&(c.cat==='seats'||c.cat==='beds'&&!/night|nstand|dresser|commode/.test(p.key)))continue;
    const top=TOPS[p.key]??sizeOf(p.key,p.fit)[1];if(top>1.25||top<=y||!inside(foot(p),x,z))continue;y=top;on=p;}return {y,on};}
// what rides on it when it is picked up: the vase on the table, the lamp on the nightstand
export function riders(list,p){if(kindOf(p.key)!=='floor')return [];const f=foot(p),h=sizeOf(p.key,p.fit)[1];return list.filter(q=>q!==p&&q.id!==p.id&&q.y>.15&&q.y<=h+.05&&!['wall','ceil','floor'].includes(kindOf(q.key))&&inside(f,q.x,q.z));}
export function carry(q,from,to){const a=to.yaw-from.yaw,c=Math.cos(a),s=Math.sin(a),dx=q.x-from.x,dz=q.z-from.z;return {...q,x:to.x+dx*c+dz*s,z:to.z-dx*s+dz*c,yaw:q.yaw+a};}
// ---- where it goes: the grid, a wall behind it, the wall it hangs on
export const snap=(v,g)=>Math.round(v/g)*g;
// a wall that was cut (paint stops where a room ends) is still one wall to hang things on: the pieces in one line, joined again
const JOINED=new WeakMap();
function joined(F){let L=JOINED.get(F.walls);if(L)return L;L=[...F.walls];for(let i=0;i<L.length;i++)for(let j=0;j<L.length;j++){const A=L[i],B=L[j];if(i===j||!A||!B||(A.t||.14)!==(B.t||.14)||['glass','rail','half'].some(k=>A[k]||B[k]))continue;const I=wallInfo(A),J=wallInfo(B);if(I.ux*J.ux+I.uz*J.uz<.99||!near(A.b[0],B.a[0],.03)||!near(A.b[1],B.a[1],.03))continue;
    L[i]={...A,b:B.b,open:[...(A.open||[]),...(B.open||[]).map(o=>({...o,at:o.at+I.L}))]};L.splice(j,1);i=Math.max(-1,i-2);break;}JOINED.set(F.walls,L);return L;}
export function nearWall(F,x,z,reach){let best=null;joined(F).forEach((W,wi)=>{if(W.rail||W.half)return;const I=wallInfo(W),s=(x-I.ax)*I.ux+(z-I.az)*I.uz,o=(x-I.ax)*I.nx+(z-I.az)*I.nz,d=Math.abs(o)-I.t/2;if(s<-.05||s>I.L+.05||d>reach||best&&d>=best.d)return;
    const side=o>=0?1:-1;if(!roomAt(F,...I.at(Math.min(I.L-.05,Math.max(.05,s)),side*(I.t/2+.2))))return;best={wi,W,I,s,side,d};});return best;}
export function settle(F,p,{grid=.25,list=[],reach}={}){const k=kindOf(p.key),[w,h,d]=sizeOf(p.key,p.fit),q={...p};
  if(k==='wall'){const n=nearWall(F,p.x,p.z,3);if(!n)return {...q,floating:true};return against(F,q,n,grid,.004);}
  if(k==='floor'&&!isSeat(p.key)||k==='flat'&&false){const n=reach===0?null:nearWall(F,p.x,p.z,d/2+(reach??.3));if(n&&n.d<d/2+(reach??.3))return against(F,q,n,grid,.02);}
  if(k==='top'){const s=surfaceAt(list,p.x,p.z,p.id);q.y=r2(s.y);if(s.y>0)grid=Math.min(grid,.05);}
  if(k==='ceil')q.y=r2((F.h||3)-h);
  q.x=r2(snap(p.x,grid));q.z=r2(snap(p.z,grid));return q;}
function against(F,p,n,grid,gap){const [w,h,d]=sizeOf(p.key,p.fit),sw=SIDEWAYS.has(p.key),W=sw?d:w,D=sw?w:d,{I,side}=n,s=Math.min(I.L-W/2,Math.max(W/2,W>I.L?I.L/2:snap(n.s,grid))),[x,z]=I.at(s,side*(I.t/2+D/2+gap));
  return {...p,x:r2(x),z:r2(z),yaw:Math.atan2(I.nx*side,I.nz*side)-(sw?PI/2:0),wall:{wi:n.wi,side,s}};}
export const hangY=(key,H)=>{const h=sizeOf(key)[1];return r2(HANG[key]??Math.max(.1,Math.min(1.6-h/2,H-h-.15)));};
// ---- may it stand there? null = yes, else why not, in his words
export function whyNot(F,list,p,{stairs=[]}={}){const k=kindOf(p.key),H=F.h||3,[w,h]=sizeOf(p.key,p.fit),f=foot(p,-.035),cs=corners(foot(p,-.05));
  if(p.floating)return 'It hangs on a wall: move it to one';
  if(k==='wall'){const n=nearWall(F,p.x,p.z,.7);if(!n)return 'It hangs on a wall: move it to one';if(p.y+h>H+.03)return 'Too tall for this wall';const s=(p.x-n.I.ax)*n.I.ux+(p.z-n.I.az)*n.I.uz,hw=(SIDEWAYS.has(p.key)?sizeOf(p.key,p.fit)[2]:w)/2-.03;if(s-hw<-.05||s+hw>n.I.L+.05)return 'The wall is too short there';
    if(n.W.glass&&p.key!=='xCurtain')return "It can't hang on glass";
    for(const o of n.W.open||[]){const a=o.at-opW(o)/2,b=o.at+opW(o)/2;if(s+hw<=a||s-hw>=b)continue;if(o.kind==='window'){if(p.key==='xCurtain'||p.y>=(o.h||2.2)||p.y+h<=(o.sill||.9))continue;return "There's a window there";}if(p.y<(o.h||2.1))return "There's a doorway there";}
    for(const q of list){if(q.id===p.id||kindOf(q.key)==='flat'||kindOf(q.key)==='top')continue;const [a,b]=span(q);if(p.y+h<=a+.05||p.y>=b-.05)continue;if(kindOf(q.key)==='wall'&&hits(foot(p,.02),foot(q,.0)))return nameOf(q.key)+' is in the way';}
    return null;}
  if(cs.some(c=>!roomAt(F,...c)))return 'It has to be inside the house';
  if(k==='ceil'||k==='flat')return null;
  for(const W of F.walls){const I=wallInfo(W);if(!hits(f,strip(I,0,I.L,I.t/2+.9)))continue;for(const [a,b] of solids(W,I))if(hits(f,strip(I,a,b,I.t/2-.01)))return "It's in the wall";
    if(k==='floor')for(const o of W.open||[])if(o.kind!=='window'&&hits(f,strip(I,o.at-opW(o)/2+.06,o.at+opW(o)/2-.06,I.t/2+.72)))return o.kind==='elevator'?'That would block the elevator':'That would block the doorway';}
  for(const s of stairs)if(hits(f,box(...s)))return 'The stairs are there';
  if(k==='top')return null;
  const [y0,y1]=span(p);if(y1>H+.45)return 'Too tall for this room';
  for(const q of list){if(q.id===p.id)continue;const kq=kindOf(q.key);if(kq==='flat'||kq==='ceil'||kq==='top')continue;const [a,b]=span(q);if(y1<=a+.04||y0>=b-.04)continue;if(isSeat(p.key)&&TABLE.test(q.key)||isSeat(q.key)&&TABLE.test(p.key))continue;if(hits(f,foot(q,-.035)))return nameOf(q.key)+' is in the way';}
  return null;}
// ---- the walking map of a floor. G = {x0,z0,cell,w,h} in plan metres; shell = the empty rooms, full = as it was first furnished
export const solid=k=>kindOf(k)==='floor';
function paint(G,out,f,fn){const c=corners(f),xs=c.map(q=>q[0]),zs=c.map(q=>q[1]),i0=Math.max(0,Math.floor((Math.min(...xs)-G.x0)/G.cell)),i1=Math.min(G.w-1,Math.floor((Math.max(...xs)-G.x0)/G.cell)),j0=Math.max(0,Math.floor((Math.min(...zs)-G.z0)/G.cell)),j1=Math.min(G.h-1,Math.floor((Math.max(...zs)-G.z0)/G.cell));
  for(let j=j0;j<=j1;j++)for(let i=i0;i<=i1;i++)if(inside(f,G.x0+(i+.5)*G.cell,G.z0+(j+.5)*G.cell))fn(j*G.w+i);}
export function walkMap(G,{shell0,full0,shell},base,now){const held=new Uint8Array(full0.length);for(let i=0;i<held.length;i++)held[i]=shell0[i]&&!full0[i]?1:0;   // held = the squares the first furniture took
  const at=new Map(now.map(p=>[p.id,p])),same=[],moved=[];for(const b of base){const n=at.get(b.id);if(n&&n.x===b.x&&n.z===b.z&&n.yaw===b.yaw)same.push(b);else if(solid(b.key))moved.push(b);}
  for(const b of moved)paint(G,held,foot(b,.36),i=>{held[i]=0;});
  if(moved.length)for(const b of same)if(solid(b.key))paint(G,held,foot(b,.08),i=>{if(shell0[i]&&!full0[i])held[i]=1;});
  const was=new Map(base.map(b=>[b.id,b]));for(const p of now){const b=was.get(p.id);if(b&&b.x===p.x&&b.z===p.z&&b.yaw===p.yaw)continue;if(solid(p.key))paint(G,held,foot(p,.1),i=>{held[i]=1;});}
  const out=new Uint8Array(shell.length);for(let i=0;i<out.length;i++)out[i]=shell[i]&&!held[i]?1:0;return out;}
export function flood(G,walk,starts){const seen=new Uint8Array(walk.length),q=[];for(const [x,z] of starts){const i=Math.floor((x-G.x0)/G.cell),j=Math.floor((z-G.z0)/G.cell);let done=false;for(let r=0;r<5&&!done;r++)for(let b=-r;b<=r&&!done;b++)for(let a=-r;a<=r;a++){const u=i+a,v=j+b,k=v*G.w+u;if(u<0||v<0||u>=G.w||v>=G.h||!walk[k])continue;if(!seen[k]){seen[k]=1;q.push(k);}done=true;break;}}
  while(q.length){const k=q.pop(),i=k%G.w;for(const [n,ok] of [[k-1,i>0],[k+1,i<G.w-1],[k-G.w,k>=G.w],[k+G.w,k<walk.length-G.w]])if(ok&&walk[n]&&!seen[n]){seen[n]=1;q.push(n);}}return seen;}
const seenNear=(G,seen,x,z,R)=>{const n=Math.ceil(R/G.cell),i=Math.floor((x-G.x0)/G.cell),j=Math.floor((z-G.z0)/G.cell);for(let b=-n;b<=n;b++)for(let a=-n;a<=n;a++){const u=i+a,v=j+b;if(u>=0&&v>=0&&u<G.w&&v<G.h&&seen[v*G.w+u])return true;}return false;};
// what he could reach before and couldn't any more: a room, or something he uses. uses: [{name,go:[x,z],was:[x,z]}]
export function cutOff(G,F0,before,F1,after,starts,uses=[]){const A=flood(G,before,starts),B=flood(G,after,starts),count=(S,r)=>{let n=0;for(let j=0;j<G.h;j++){const z=G.z0+(j+.5)*G.cell;if(z<r.z0||z>r.z1)continue;for(let i=0;i<G.w;i++){const x=G.x0+(i+.5)*G.cell;if(x>r.x0&&x<r.x1&&S[j*G.w+i])n++;}}return n;};
  const openIn=(W,r)=>count(W,r)>0;for(const r of F1.rooms){if(r.void||(r.x1-r.x0)*(r.z1-r.z0)<1)continue;const old=F0.rooms.find(q=>q.id===r.id),n=count(B,r);if(n)continue;if(!old||count(A,old)||openIn(after,r)&&!count(A,r)&&!F0.rooms.includes(r))return `Nobody could get into the ${(r.name||'room').toLowerCase()}`;}
  for(const u of uses){const w=u.was||u.go;if(seenNear(G,A,w[0],w[1],.6)&&!seenNear(G,B,u.go[0],u.go[1],.6))return `Nobody could get to the ${u.name.toLowerCase()}`;}
  return null;}
// ---- what a new piece can be used for (amenities.js USES): [use, name, distance he stands in front of it (or beside: 'side')]
const USE={xToilet:['toilet','Toilet'],xVan1:['sink','Sink'],xVan2:['sink','Sink'],xSink:['sink','Kitchen sink'],mkSink:['sink','Kitchen sink'],jkSink:['sink','Kitchen sink'],xShower:['shower','Shower'],xTub:['shower','Bathtub'],
  mkFridge:['fridge','Fridge'],xFridge:['fridge','Fridge'],jkFridge:['fridge','Fridge'],mkCook:['stove','Stove'],xRange:['stove','Stove'],jkCook:['stove','Stove'],xTV:['tv','TV'],tv1:['tv','TV'],stMedia:['tv','TV'],jkCoffee:['coffee','Coffee machine'],
  bedK:['bed','Bed'],bedQ:['bed','Bed'],jkBed:['bed','Bed'],dnBed3:['bed','Bed'],gbed:['bed','Bed'],stBedblue:['bed','Bed'],stBedgreen:['bed','Bed'],dnBedDino:['bed','Bed'],
  xSect:['nap','Sofa'],sofa3:['nap','Sofa'],sofa2:['nap','Sofa'],stSofa:['nap','Sofa'],jkSofa:['nap','Sofa'],dnSofa:['nap','Sofa'],ciSofa:['nap','Sofa'],sofa:['nap','Sofa']};
export const useOf=k=>USE[k]||null;
export function useSpot(p){const u=USE[p.key];if(!u)return null;const [w,h,d]=sizeOf(p.key,p.fit),bed=u[0]==='bed',tv=u[0]==='tv',a=bed?w/2+.45:0,b=bed?0:d/2+(tv?1.9:.6),c=Math.cos(p.yaw),s=Math.sin(p.yaw),cs=corners(foot(p)),xs=cs.map(q=>q[0]),zs=cs.map(q=>q[1]);
  return {use:u[0],name:u[1],x:p.x,z:p.z,go:[p.x+a*c+b*s,p.z-a*s+b*c],box:[Math.min(...xs),p.y,Math.min(...zs),Math.max(...xs),p.y+Math.min(h,2.2),Math.max(...zs)]};}
// the piece a spot the home came with belongs to
const OWNER={tv:/TV$|tv1|^tv|Media/,nap:/Sect|ofa/,relax:/Sect|ofa|rm$/,fridge:/ridge/,stove:/Cook$|Range$/,sink:/Sink$|Van\d/,toilet:/oilet/,shower:/hower|Tub$/,bed:/^bed|[Bb]ed(3|Dino|blue|green)?$/,pc:/[Dd]esk$/};
export function ownerOf(list,s){const cx=s.box?(s.box[0]+s.box[3])/2:s.x,cz=s.box?(s.box[2]+s.box[5])/2:s.z,re=OWNER[s.use||s.k];let best=null,bd=1.9;
  if(re)for(const p of list)if(re.test(p.key)){const d=Math.hypot(p.x-cx,p.z-cz);if(d<bd){bd=d;best=p;}}if(best||re)return best;
  let a=1e9;for(const p of list){const k=kindOf(p.key);if(k!=='floor'&&k!=='wall')continue;const f=foot(p,.12);if(inside(f,cx,cz)&&f.hx*f.hz<a){a=f.hx*f.hz;best=p;}}return best;}
export function carrySpot(s,from,to){const g=carry({x:s.go?s.go[0]:s.x,z:s.go?s.go[1]:s.z,yaw:0},from,to),c=carry({x:s.x,z:s.z,yaw:0},from,to),o={x:c.x,z:c.z,go:[g.x,g.z]};if(s.box){const b=s.box,q=[[b[0],b[2]],[b[3],b[2]],[b[3],b[5]],[b[0],b[5]]].map(([x,z])=>carry({x,z,yaw:0},from,to)),dy=(to.y||0)-(from.y||0);o.box=[Math.min(...q.map(v=>v.x)),b[1]+dy,Math.min(...q.map(v=>v.z)),Math.max(...q.map(v=>v.x)),b[4]+dy,Math.max(...q.map(v=>v.z))];}return o;}
// ================================================================ walls and rooms. Each returns {rooms,walls} (new arrays) or {why}
const near=(a,b,e=.02)=>Math.abs(a-b)<e;
const along=(I,x,z)=>[(x-I.ax)*I.ux+(z-I.az)*I.uz,(x-I.ax)*I.nx+(z-I.az)*I.nz];
// where other walls meet this one (metres along it)
export function joints(F,W){const I=wallInfo(W),out=[0,I.L];for(const V of F.walls){if(V===W)continue;const J=wallInfo(V);if(Math.abs(J.ux*I.ux+J.uz*I.uz)>.9){for(const p of [V.a,V.b]){const [s,o]=along(I,...p);if(Math.abs(o)<.05&&s>.05&&s<I.L-.05)out.push(s);}continue;}
    const [s0,o0]=along(I,...V.a),[s1,o1]=along(I,...V.b);if(Math.min(o0,o1)>.12||Math.max(o0,o1)<-.12)continue;const s=(s0+s1)/2;if(s>.05&&s<I.L-.05)out.push(s);}
  return [...new Set(out.map(r2))].sort((a,b)=>a-b);}
// one wall cut in two at s (its openings go to the side they stand on)
function cutWall(W,s){const I=wallInfo(W),m=I.at(s).map(v=>Math.round(v*1000)/1000),A={...W,b:m},B={...W,a:m};if(W.open){A.open=W.open.filter(o=>o.at<s);B.open=W.open.filter(o=>o.at>=s).map(o=>({...o,at:o.at-s}));}return [A,B];}
const crossing=(W,s)=>(W.open||[]).some(o=>Math.abs(o.at-s)<opW(o)/2+.02);
export function tapWall(F,x,z,reach=.4){let best=null;F.walls.forEach((W,wi)=>{const I=wallInfo(W),[s,o]=along(I,x,z);if(s<-.1||s>I.L+.1)return;const d=Math.abs(o)-I.t/2;if(d<reach&&(!best||d<best.d))best={wi,s:Math.min(I.L,Math.max(0,s)),d,side:o>=0?1:-1};});
  if(best){const W=F.walls[best.wi];best.oi=(W.open||[]).findIndex(o=>Math.abs(o.at-best.s)<opW(o)/2);}return best;}
export function removeWall(F,wi,s){const W=F.walls[wi],J=joints(F,W);let i=0;while(i<J.length-2&&J[i+1]<=s)i++;const s0=J[i],s1=J[i+1],I=wallInfo(W);if(outsideWall(F,W,(s0+s1)/2))return {why:"That's an outside wall: it holds the house up"};
  if((W.open||[]).some(o=>o.kind==='elevator'&&o.at>s0&&o.at<s1))return {why:'The elevator is in that wall'};
  const out=[];if(s0>.02)out.push(cutWall(W,s0)[0]);if(s1<I.L-.02)out.push(cutWall(W,s1)[1]);const walls=[...F.walls];walls.splice(wi,1,...out);return {rooms:F.rooms,walls,cost:0,len:s1-s0};}
export function addWall(F,a,b,like={}){if(!near(a[0],b[0])&&!near(a[1],b[1]))return {why:'Walls run straight along the grid'};const L=Math.hypot(b[0]-a[0],b[1]-a[1]);if(L<.5)return {why:'Drag to draw a wall'};
  const I=wallInfo({a,b});for(let s=.1;s<L;s+=.2)if(!roomAt(F,...I.at(s)))return {why:'Walls go inside the house'};
  let runs=[[0,L]];for(const W of F.walls){const J=wallInfo(W);if(Math.abs(J.ux*I.ux+J.uz*I.uz)<.9)continue;const [s0,o]=along(I,...W.a),[s1]=along(I,...W.b);if(Math.abs(o)>.12){if(Math.abs(o)<.45&&Math.min(s0,s1)<L-.05&&Math.max(s0,s1)>.05)return {why:'Too close to another wall'};continue;}const lo=Math.min(s0,s1),hi=Math.max(s0,s1);runs=runs.flatMap(([p,q])=>[[p,Math.min(q,lo)],[Math.max(p,hi),q]].filter(([u,v])=>v-u>.05));}
  if(!runs.length)return {why:"There's a wall there already"};
  for(const W of F.walls){const J=wallInfo(W);if(Math.abs(J.ux*I.ux+J.uz*I.uz)>.9)continue;for(const o of W.open||[]){const [x,z]=J.at(o.at),[s,d]=along(I,x,z);if(s>-.15&&s<L+.15&&Math.abs(d)<opW(o)/2+.08)return {why:o.kind==='window'?"It would run into a window":"It would run into a doorway"};}}
  return {rooms:F.rooms,walls:[...F.walls,...runs.map(([p,q])=>({a:I.at(p).map(r2),b:I.at(q).map(r2),t:.14,open:[],...like}))],len:runs.reduce((t,[p,q])=>t+q-p,0)};}
// a room's side pulled: the stretch of inside wall at s moves d metres along its own normal, the rooms on both sides grow and shrink, the walls that end on it follow
export function slideWall(F,wi,s,d){const W=F.walls[wi],I=wallInfo(W),J=joints(F,W);if(outsideWall(F,W,s))return {why:"That's an outside wall: it holds the house up"};d=snap(d,.25);if(!d)return {rooms:F.rooms,walls:F.walls};
  const ax=Math.abs(I.ux)>.5?'z':'x',al=ax==='z'?'x':'z',c=ax==='z'?W.a[1]:W.a[0],n=c+d*(ax==='z'?I.nz:I.nx),at=v=>(ax==='z'?W.a[0]+I.ux*v:W.a[1]+I.uz*v);
  let i=0;while(i<J.length-2&&J[i+1]<=s)i++;const k=i+1,lo=Math.min(at(J[i]),at(J[k])),hi=Math.max(at(J[i]),at(J[k])),rooms=[],mid=[];
  // the rooms on it: one that runs on past the stretch is cut there (still one open space: g), and only the piece along the stretch moves
  for(const r of F.rooms){const side=near(r[ax+'0'],c)?ax+'0':near(r[ax+'1'],c)?ax+'1':null;if(!side||r[al+'0']>hi-.05||r[al+'1']<lo+.05){rooms.push(r);continue;}if(r.void||r.well)return {why:'The floor is open there'};
    const cut=r[al+'0']<lo-.05||r[al+'1']>hi+.05,g=cut?{g:r.g||r.id}:{},p=r[al+'0'],q=r[al+'1'],mk=o=>({...r,...g,id:newId({rooms:[...F.rooms,...rooms]}),lamp:false,...o});
    const m={...r,...g,[al+'0']:Math.max(p,lo),[al+'1']:Math.min(q,hi),[side]:r2(n)};if(cut)delete m.band;rooms.push(m);mid.push(m);if(p<lo-.05)rooms.push(mk({[al+'1']:lo}));if(q>hi+.05)rooms.push(mk({[al+'0']:hi}));if(m[ax+'1']-m[ax+'0']<1.2)return {why:'That room would be too small'};}
  const s0=J[i],s1=J[k];if([s0,s1].some(v=>crossing(W,v)))return {why:'A doorway is in the way'};const mine={...W,a:I.at(s0).map(r2),b:I.at(s1).map(r2),open:(W.open||[]).filter(o=>o.at>s0&&o.at<s1).map(o=>({...o,at:o.at-s0}))},walls=[];
  const put=p=>{const q=[...p];q[ax==='x'?0:1]=r2(n);return q;};
  F.walls.forEach((V,vi)=>{if(vi===wi){if(s0>.02)walls.push(cutWall(W,s0)[0]);walls.push({...mine,a:put(mine.a),b:put(mine.b)});if(s1<I.L-.02)walls.push(cutWall(W,s1)[1]);return;}
    const K=wallInfo(V);if(Math.abs(K.ux*I.ux+K.uz*I.uz)>.5){walls.push(V);return;}const v=al==='x'?V.a[0]:V.a[1],e=p=>near(ax==='x'?p[0]:p[1],c,.09);if(v<lo-.05||v>hi+.05||!e(V.a)&&!e(V.b)){walls.push(V);return;}
    // a wall that ends here at the edge of the stretch, where something else carries on, stays; one that ends on it follows
    const U={...V};if(e(V.a)){U.a=put(V.a);const m=(U.a[0]-V.a[0])*K.ux+(U.a[1]-V.a[1])*K.uz;U.open=(V.open||[]).map(o=>({...o,at:r2(o.at-m)}));}else U.b=put(V.b);walls.push(U);});
  const G={...F,rooms,walls};for(const V of walls){const K=wallInfo(V);if(V.open&&V.open.some(o=>o.at-opW(o)/2<.05||o.at+opW(o)/2>K.L-.05))return {why:'A doorway is in the way'};}
  // the ends must still meet a wall: a gap is closed with a short piece
  for(const e of [lo,hi]){const P=v=>ax==='x'?[v,e]:[e,v],a=P(Math.min(c,n)),b=P(Math.max(c,n)),mid=P((c+n)/2);if(!onLine(G,a,mid)||!G.walls.some(V=>{const K=wallInfo(V),[t,o]=along(K,...mid);return Math.abs(o)<.1&&t>-.02&&t<K.L+.02;})){const side=.3,A=roomAt(G,...(ax==='x'?[mid[0],e-side]:[e-side,mid[1]])),B=roomAt(G,...(ax==='x'?[mid[0],e+side]:[e+side,mid[1]]));if(A!==B&&!(A&&B&&A.g&&A.g===B.g))G.walls.push({a:a.map(r2),b:b.map(r2),t:.14,open:[]});}}
  return {rooms:G.rooms,walls:G.walls,len:s1-s0};}
let nid=0;const newId=(F)=>{let k;do k='new'+(++nid);while(F.rooms.some(r=>r.id===k));return k;};
export function addRoom(F,x0,z0,x1,z1,name='New room'){[x0,x1]=[Math.min(x0,x1),Math.max(x0,x1)].map(r2);[z0,z1]=[Math.min(z0,z1),Math.max(z0,z1)].map(r2);if(x1-x0<1.5||z1-z0<1.5)return {why:'A room is at least 1.5 m each way'};
  const mid=roomAt(F,(x0+x1)/2,(z0+z1)/2);if(!mid)return {why:'Rooms go inside the house'};if(F.rooms.some(r=>r.void&&r.x0<x1-.05&&r.x1>x0+.05&&r.z0<z1-.05&&r.z1>z0+.05))return {why:'The floor is open there'};
  const nr={...mid,id:newId(F),name,x0,z0,x1,z1};delete nr.well;delete nr.g;delete nr.void;delete nr.band;delete nr.g;const rooms=[];
  for(const r of F.rooms){if(r.void||r.x0>=x1-.01||r.x1<=x0+.01||r.z0>=z1-.01||r.z1<=z0+.01){rooms.push(r);continue;}if(r.well)return {why:'The floor is open there'};
    const a=Math.max(r.x0,x0),b=Math.min(r.x1,x1),c=Math.max(r.z0,z0),d=Math.min(r.z1,z1);let first=true;for(const [p,q,u,v] of [[r.x0,r.z0,r.x1,c],[r.x0,d,r.x1,r.z1],[r.x0,c,a,d],[b,c,r.x1,d]])if(u-p>.05&&v-q>.05){rooms.push({...r,g:r.g||r.id,x0:p,z0:q,x1:u,z1:v,...(first?{}:{id:newId({rooms:[...F.rooms,...rooms]})}),...(first?{}:{lamp:false})});first=false;}}
  rooms.push(nr);let G={...F,rooms,walls:F.walls},len=0,added=0;
  for(const [a,b] of [[[x0,z0],[x1,z0]],[[x1,z0],[x1,z1]],[[x0,z1],[x1,z1]],[[x0,z0],[x0,z1]]]){const o=addWall({...G,rooms:F.rooms},a,b);if(o.why){if(/already/.test(o.why))continue;if(/inside the house/.test(o.why)&&onLine(F,a,b))continue;return o;}added+=o.walls.length-G.walls.length;len+=o.len;G={...G,walls:o.walls};}
  if(!added)return {why:'That is a room already'};
  // a way in: a door in the longest new wall that another room lies behind
  if(![...G.walls].some(W=>{const I=wallInfo(W);return (W.open||[]).some(o=>{if(!walkable(o))return false;const [x,z]=I.at(o.at);return x>x0-.1&&x<x1+.1&&z>z0-.1&&z<z1+.1&&(near(x,x0,.1)||near(x,x1,.1)||near(z,z0,.1)||near(z,z1,.1));});})){
    const N=G.walls.slice(-added).filter(W=>!outsideWall(G,W)).sort((p,q)=>wallInfo(q).L-wallInfo(p).L);let done=false;for(const W of N){const wi=G.walls.indexOf(W),L=wallInfo(W).L;for(const s of [L/2,L*.3,L*.7]){const o=addOpening(G,wi,s,'door');if(!o.why){G={...G,walls:o.walls};done=true;break;}}if(done)break;}if(!done)return {why:'There is no wall for a door into it'};}
  return {rooms:G.rooms,walls:G.walls,len,room:nr.id};}
const onLine=(F,a,b)=>F.walls.some(W=>{const I=wallInfo(W),[,o0]=along(I,...a),[,o1]=along(I,...b);return Math.abs(o0)<.1&&Math.abs(o1)<.1;});
export const OPENINGS=[{kind:'door',name:'Door',w:.9,h:2.1,price:320},{kind:'arch',name:'Arch',w:1.6,h:2.5,price:260},{kind:'pass',name:'Wide opening',w:2.6,h:2.55,price:240},{kind:'window',name:'Window',w:1.4,h:2.35,sill:.8,price:380}];
export function addOpening(F,wi,s,kind,skip=-1,size){const W=F.walls[wi],I=wallInfo(W),D=size||OPENINGS.find(o=>o.kind===kind),w=opW(D);s=snap(s,.05);
  if(W.glass||W.rail){if(kind==='window')return {why:'A window goes in a solid wall'};if(outsideWall(F,W,s))return {why:"That's the outside edge of the house"};if(s<.75||s>I.L-.75||(W.open||[]).some((o,i)=>i!==skip&&Math.abs(o.at-s)<opW(o)/2+.8))return {why:'No room for a way through there'};
    const open=(W.open||[]).filter((_,i)=>i!==skip);open.push(skip>=0?{...W.open[skip],at:r2(s)}:{at:r2(s),w:1.2});const walls=[...F.walls];walls[wi]={...W,open};return {rooms:F.rooms,walls,oi:open.length-1};}
  const out=outsideWall(F,W,s);if(kind!=='window'&&out)return {why:"That's an outside wall: windows only"};if(kind==='window'&&!out)return {why:'Windows go in outside walls'};
  const J=joints(F,W);for(const j of J)if(Math.abs(j-s)<w/2+.09)return {why:'Too close to a corner'};for(let i=0;i<(W.open||[]).length;i++)if(i!==skip&&Math.abs(W.open[i].at-s)<(opW(W.open[i])+w)/2+.12)return {why:'Too close to another opening'};
  const o=skip>=0?{...W.open[skip],at:r2(s)}:{at:r2(s),w,kind,h:Math.min(D.h,(F.h||3)-.25),...(D.sill?{sill:D.sill}:{})},open=(W.open||[]).filter((_,i)=>i!==skip);open.push(o);const walls=[...F.walls];walls[wi]={...W,open};return {rooms:F.rooms,walls,oi:open.length-1};}
export function removeOpening(F,wi,oi){const W=F.walls[wi],o=W.open[oi];if(o.kind==='elevator')return {why:'The elevator stays'};if((W.glass||W.rail)&&outsideWall(F,W,o.at))return {why:'That way out stays'};const walls=[...F.walls];walls[wi]={...W,open:W.open.filter((_,i)=>i!==oi)};return {rooms:F.rooms,walls};}
// paint: a whole room's walls, or just the one wall he tapped; a room's floor. A long wall is cut where the room ends, so the colour stops there
export function paintWalls(F,x,z,color,one){const r=roomAt(F,x,z);if(!r)return {why:'Tap inside a room'};let walls=[...F.walls];
  for(let i=0;i<walls.length;i++){const W=walls[i],I=wallInfo(W);if(W.rail||W.glass)continue;const horiz=Math.abs(I.ux)>.5,c=horiz?I.az:I.ax;if(!(horiz?near(c,r.z0,.1)||near(c,r.z1,.1):near(c,r.x0,.1)||near(c,r.x1,.1)))continue;
    for(const e of horiz?[r.x0,r.x1]:[r.z0,r.z1]){const s=horiz?(e-I.ax)*I.ux:(e-I.az)*I.uz;if(s>.12&&s<I.L-.12&&!crossing(W,s)){walls.splice(i,1,...cutWall(W,s));i--;break;}}}
  const mine=W=>{const I=wallInfo(W);for(const side of [1,-1])if(roomAt(F,...I.at(I.L/2,side*(I.t/2+.2)))===r)return side;return 0;};
  if(one){const t=tapWall({...F,walls},x,z,1.2);if(!t)return {why:'Tap the wall itself'};const W=walls[t.wi];walls[t.wi]={...W,[t.side>0?'l':'r']:color};return {rooms:F.rooms,walls};}
  walls=walls.map(W=>{const m=mine(W);if(!m||!(m>0?W.l:W.r))return W;const o={...W};delete o[m>0?'l':'r'];return o;});
  return {rooms:F.rooms.map(q=>q===r||r.g&&q.g===r.g?{...q,wall:color}:q),walls};}
export function layFloor(F,x,z,kind){const r=roomAt(F,x,z);if(!r)return {why:'Tap inside a room'};return {rooms:F.rooms.map(q=>q===r||r.g&&q.g===r.g?{...q,floor:kind,band:undefined}:q),walls:F.walls};}
export const PAINTS=['#f4f1ea','#ece6dc','#ddd6cb','#d9d2c6','#c9cfc4','#b9c4c9','#a9b7a3','#e3c9b4','#e6b8a8','#c98f7a','#8c5a48','#6b2f35','#7d8fa6','#4d6b8a','#2f3f5c','#2f3a33','#4a5a45','#5d4a6e','#3b4049','#2a2d33','#17181b'];
export const FLOORS=[['oak','Oak boards'],['herring','Herringbone'],['walnut','Walnut'],['parquet','Parquet'],['marble','White marble'],['calacatta','Calacatta'],['travertine','Travertine'],['blackmarble','Black marble'],['tile','Bath tile'],['porcelain','Porcelain'],['terrazzo','Terrazzo'],['carpet','Grey carpet'],['carpetw','Cream carpet'],['navycarpet','Navy carpet'],['toyblue','Sky carpet'],['rosecarpet','Rose carpet'],['cinemared','Red carpet'],['epoxy','Epoxy'],['concrete','Concrete']];
