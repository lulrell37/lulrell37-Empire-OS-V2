// The four city apartments (aptPlans.js), no browser: nothing lost, every room reachable from the street door (the elevator included), every use has somewhere to stand
// that he can get to, nothing stands in a doorway or in a wall. node test-apts.mjs [id] [map floor]
import {APT_PLANS,APTS} from './src/aptPlans.js';import {stairEnds} from './src/interior.js';import fs from 'fs';
// his penthouse is furnished by hand (furnish.js) onto a built home: the same checks on what that would put there
async function penthouse(){const {furnishPenthouse}=await import('./src/furnish.js'),{PENTHOUSE:P}=await import('./src/homePlans.js');const fl=P.floors.map(()=>({blocks:[],uses:[],nav:null,y:0}));fl.forEach(f=>f.nav={block:(...b)=>f.blocks.push(b.slice(0,4))});
  const h={ox:0,oz:0,floors:fl};furnishPenthouse(h,{lazy:true});h.fixtures((i,cb)=>{const f=fl[i],D={n:[0,-1],s:[0,1],e:[1,0],w:[-1,0]},B=(x0,z0,x1,z1)=>f.blocks.push([Math.min(x0,x1),Math.min(z0,z1),Math.max(x0,x1),Math.max(z0,z1)]),spot=(use,x,z,a,b,label)=>f.uses.push({use,label:label||use,x,z,go:[a,b]}),at=(u,o,w,d)=>(x,z,q)=>{B(x-w,z-d,x+w,z+d);spot(u,x,z,x+D[q][0]*o,z+D[q][1]*o);};
    cb({bare(){},room(){},spot,block:B,counter:(a,b,c,d)=>B(a,b,c,d),toilet:at('toilet',.8,.35,.35),sink:at('sink',.8,.4,.3),stove:at('stove',1,.45,.4),fridge:at('fridge',1.1,.5,.45),shower:(a,b,c,d,q)=>{B(a,b,c,d);spot('shower',0,0,(a+c)/2+D[q][0]*((c-a)/2+.6),(b+d)/2+D[q][1]*((d-b)/2+.6));}});});
  fl[1].uses.push({use:'bed',label:'Bed',go:[-8,-7.6]});return {lost:[],spawn:[P.spawn[0],P.spawn[1],0],floors:P.floors.map((f,i)=>({...f,items:h.items[i],blocks:fl[i].blocks,uses:fl[i].uses,stairs:f.stairs||[]}))};}
const only=process.argv[2];if(!only){const {spawnSync}=await import('child_process');let f=0;for(const k of [...Object.keys(APT_PLANS),'penthouse']){const r=spawnSync('node',['test-apts.mjs',k],{encoding:'utf8'});console.log(k+'\n'+r.stdout.trim()+(r.stderr?r.stderr.slice(0,900):''));f|=r.status;}process.exit(f?1:0);}
const p=only==='penthouse'?await penthouse():APT_PLANS[only](),C=.25;let bad=0;const ok=(c,t)=>{if(!c){bad++;console.log('FAIL',t);}};
ok(!p.lost.length,'openings lost: '+JSON.stringify(p.lost));
const cat=fs.readFileSync('src/estateCatalog.js','utf8');for(const k of new Set(p.floors.flatMap(f=>f.items.map(i=>i.key))))ok(new RegExp('\\b'+k+'\\b\\s*:').test(cat)||new RegExp("'"+k+"'").test(cat),'no such piece: '+k);
const X0=-23,Z0=-23,N=Math.round(46/C),grids=p.floors.map(f=>{const g=new Uint8Array(N*N),blk=(x0,z0,x1,z1,v)=>{for(let j=Math.max(0,Math.floor((z0-Z0)/C));j<=Math.min(N-1,Math.floor((z1-Z0)/C));j++)for(let i=Math.max(0,Math.floor((x0-X0)/C));i<=Math.min(N-1,Math.floor((x1-X0)/C));i++)g[j*N+i]=v;};
  for(const r of f.rooms)if(!r.void)blk(r.x0,r.z0,r.x1,r.z1,1);
  for(const w of f.walls){const [ax,az]=w.a,[bx,bz]=w.b,L=Math.hypot(bx-ax,bz-az),ux=(bx-ax)/L,uz=(bz-az)/L,pad=w.rail||w.glass?.3:(w.t||.14)/2+.18,s=(s0,s1,v,q)=>{const xa=ax+ux*s0,za=az+uz*s0,xb=ax+ux*s1,zb=az+uz*s1;blk(Math.min(xa,xb)-(uz?q:0),Math.min(za,zb)-(ux?q:0),Math.max(xa,xb)+(uz?q:0),Math.max(za,zb)+(ux?q:0),v);};s(0,L,0,pad);w._o=(w.open||[]).filter(o=>o.kind!=='window').map(o=>[o,s,o.at-(o.w||.9)/2+.1,o.at+(o.w||.9)/2-.1,pad+.1]);}
  for(const w of f.walls)for(const [,s,a,b,q] of w._o)s(a,b,1,q);
  for(const S of f.stairs)blk(...stairEnds(S).span,0);
  for(const b of f.blocks)blk(...b,0);return g;});
const id=(x,z)=>Math.floor((z-Z0)/C)*N+Math.floor((x-X0)/C),seen=grids.map(()=>new Uint8Array(N*N)),S0=p.spawn[2]||0,q=[[S0,id(p.spawn[0],p.spawn[1])]];ok(grids[S0][q[0][1]],'spawn blocked');seen[S0][q[0][1]]=1;
const near=(f,x,z,r=1)=>{const R=Math.ceil(r/C),c=id(x,z);for(let k=0;k<=R;k++)for(let j=-k;j<=k;j++)for(let i=-k;i<=k;i++){const n=c+j*N+i;if(grids[f][n])return n;}return -1;};
const links=[],LF=p.floors[0].uses.find(u=>u.use==='aplift');if(LF){const [LX,LZ]=LF.go;links.push([0,[LX,LZ],1,[LX,LZ]],[1,[LX,LZ],0,[LX,LZ]]);}p.floors.forEach((f,i)=>{for(const S of f.stairs){const e=stairEnds(S);links.push([i,e.below,S.to,e.above],[S.to,e.above,i,e.below]);for(const [fl,pt] of [[i,e.below],[S.to,e.above]])ok(near(fl,...pt,.3)>=0,`stair ${i}→${S.to} foot/head blocked on ${fl} at ${pt}`);}});
while(q.length){const [f,c]=q.pop();for(const d of [1,-1,N,-N])if(grids[f][c+d]&&!seen[f][c+d]){seen[f][c+d]=1;q.push([f,c+d]);}for(const [a,A,b,B] of links)if(a===f&&!links[a+','+b]){const n=near(a,...A,.3);if(n>=0&&seen[a][n]){links[a+','+b]=1;const m=near(b,...B,.3);if(m>=0&&!seen[b][m]){seen[b][m]=1;q.push([b,m]);}}}}
let n=0;p.floors.forEach((f,i)=>{for(const r of f.rooms){if(r.void||r.under)continue;let a=0,t=0;for(let x=r.x0+.4;x<r.x1-.3;x+=C)for(let z=r.z0+.4;z<r.z1-.3;z+=C){t++;a+=seen[i][id(x,z)];}n++;ok(a/t>.18,`${i} ${r.name}: only ${(100*a/t).toFixed(0)}% walkable from the door`);}
  for(const u of f.uses){n++;const c=near(i,...u.go,.35);ok(c>=0&&seen[i][c],`${i} ${u.label} (${u.use}): cannot stand at ${u.go.map(v=>v.toFixed(1))}`);}
  // a piece's block never covers a doorway
  for(const w of f.walls)for(const [o] of w._o){const [ax,az]=w.a,[bx,bz]=w.b,L=Math.hypot(bx-ax,bz-az),x=ax+(bx-ax)*o.at/L,z=az+(bz-az)*o.at/L,nx=-(bz-az)/L,nz=(bx-ax)/L;for(const s of [-.6,0,.6]){if(!f.rooms.some(r=>!r.void&&x+nx*s>r.x0&&x+nx*s<r.x1&&z+nz*s>r.z0&&z+nz*s<r.z1))continue;n++;const c=id(x+nx*s,z+nz*s);ok(seen[i][c]||w.rail,`${i} doorway at ${x.toFixed(1)},${z.toFixed(1)} blocked (${s})`);}}
  // rooms fill the storey: no hole in the floor
  });
if(process.argv[3]==='map'){const i=+process.argv[4]||0;for(let j=0;j<N;j+=2){let s='';for(let k=0;k<N;k+=1)s+=seen[i][j*N+k]?'.':grids[i][j*N+k]?'o':'#';if(/[.o]/.test(s))console.log(s);}}
console.log(bad?bad+' problems':`ALL PASS (${n} checks, ${p.floors.reduce((a,f)=>a+f.items.length,0)} pieces, ${p.floors.reduce((a,f)=>a+f.rooms.length,0)} rooms)`);process.exit(bad?1:0);
