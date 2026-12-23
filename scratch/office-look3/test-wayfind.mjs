// node test-wayfind.mjs: the way there (wayfind.js): streets preferred, walls never crossed, turns called right, every area reachable
import {field,trace,legs,nextTurn,lengthOf,far,cellAt,costs} from './src/wayfind.js';import {EXITS,AREAS} from './src/areas.js';
let bad=0;const ok=(c,m)=>{console.log((c?'PASS ':'FAIL ')+m);if(!c)bad++;};
// a town: 240 x 240 m, 8 m roads every 60 m, a building in every block, pavements round it
const g={x0:-120,z0:-120,c:2,w:120,h:120,road:new Uint8Array(14400),walk:new Uint8Array(14400)};
for(let j=0;j<120;j++)for(let i=0;i<120;i++){const a=i%30,b=j%30,r=a<4||b<4;g.road[j*120+i]=r?1:0;g.walk[j*120+i]=r||a<6||a>27||b<6||b>27?1:0;}
{const t0=performance.now(),F=field(g,64,63),ms=performance.now()-t0,p=trace(g,F,-116,-116);ok(p&&ms<250,'the whole field in '+ms.toFixed(0)+' ms');
 ok(p[0][0]===-116&&p.at(-1)[0]===64&&p.at(-1)[1]===63,'starts on him, ends on the spot');
 let on=0,n=0,wall=0;for(let i=1;i<p.length;i++){const d=Math.hypot(p[i][0]-p[i-1][0],p[i][1]-p[i-1][1]),k=Math.ceil(d);for(let s=0;s<k;s++){const x=p[i-1][0]+(p[i][0]-p[i-1][0])*s/k,z=p[i-1][1]+(p[i][1]-p[i-1][1])*s/k,q=cellAt(g,x,z);n++;on+=g.road[q];wall+=costs(g)[q]===Infinity?1:0;}}
 ok(on/n>.93&&!wall,'on the road '+(100*on/n).toFixed(0)+'%, through a wall '+wall);const L=lengthOf(p);ok(L>300&&L<385,'no detour: '+L.toFixed(0)+' m');}
{// turns: heading north (-z) then east = right; then west = left
 const R=nextTurn([[0,100],[0,0],[100,0]]),L=nextTurn([[0,100],[0,0],[-100,0]]),S=nextTurn([[0,100],[0,0]]),H=nextTurn([[0,100],[0,40],[2,30],[2,-60]]);
 ok(R.turn==='right'&&Math.abs(R.in-100)<8,'right in '+R.in);ok(L.turn==='left','left');ok(S.turn===null&&S.in===100,'straight on');ok(H.turn===null,'a lane shift is not a turn');}
const ent=a=>[AREAS[a].entry.x,AREAS[a].entry.z],ids=Object.keys(AREAS).filter(a=>a!=='marches');let miss=[];
for(const a of ids.filter(a=>a!=='savage'))for(const b of ids){if(a===b)continue;const r=legs(EXITS,a,ent(a),b,ent(b),ent);if(!r||r.at(-1).to!==b||r[0].exit.area!==a||r.some((l,i)=>i&&l.exit.area!==r[i-1].to))miss.push(a+'>'+b);}
ok(!miss.length,'a way from every area to every other '+miss.join(' '));
console.log('  city > Gotham: '+(legs(EXITS,'city',[25,-9],'gothcity',ent('gothcity'),ent)||[]).map(l=>l.to).join(' > '));
ok(far(30)==='100 ft'&&far(1609.34)==='1.0 mi','distances '+far(30)+', '+far(90)+', '+far(1609.34));
{const W=await import('./src/worldPlan.js'),{overRoads}=await import('./src/wayfind.js');const t=performance.now();let far=0,worst='';const to={hills:[-1108,-778],port:[1140,232],mall:[-977,17],beach:[330,1560],fort:[1200,-1236]};
 for(const [k,b] of Object.entries(to)){const L=overRoads(W.ROADS,[25,-9],b);let max=0;for(let i=1;i<L.length;i++)max=Math.max(max,Math.hypot(L[i][0]-L[i-1][0],L[i][1]-L[i-1][1]));if(max>far){far=max;worst=k;}}
 ok(far<420,'the big map follows its roads (longest stretch off them '+far.toFixed(0)+' m, '+worst+', '+(performance.now()-t).toFixed(0)+' ms)');}
console.log(bad?bad+' FAILED':'ALL PASS');process.exit(bad?1:0);
