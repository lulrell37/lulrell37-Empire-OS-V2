// node test-courts-plan.mjs: Linwood Courts in numbers: nothing stands in anything else or in a road, every front door, the centre and the shops can be walked to, the streets join up.
import * as C from './src/courtsPlan.js';import {FRONTS_GLB} from './src/frontsCatalog.js';import {Nav} from './src/util.js';import {buildNet,halfW} from './src/roads.js';import {wayDist,WAYS} from './src/highways.js';
let fails=0;const ok=(c,m)=>{console.log((c?'PASS ':'FAIL ')+m);if(!c)fails++;};
const I=C.courtsItems(),B=[],net=buildNet();
const add=(it,id,x,z,yaw,[cx,cz,hw,hd])=>{const s=Math.sin(yaw),c=Math.cos(yaw);B.push({it,id,x:x+cx*c+cz*s,z:z-cx*s+cz*c,ux:c,uz:-s,hw,hd});};
for(const i of I)for(const o of i.obb||[])add(i,i.id,i.x,i.z,i.yaw,o);for(const s of C.lotCars())add(s,'stall',s.x,s.z,s.yaw,[0,0,1.05,2.3]);
const corners=b=>[[1,1],[1,-1],[-1,-1],[-1,1]].map(([a,d])=>[b.x+b.ux*b.hw*a-b.uz*b.hd*d,b.z+b.uz*b.hw*a+b.ux*b.hd*d]);
const hit=(a,b)=>{const A=corners(a),K=corners(b);for(const q of [a,b])for(const [x,z] of [[q.ux,q.uz],[-q.uz,q.ux]]){const p=V=>{const v=V.map(k=>k[0]*x+k[1]*z);return [Math.min(...v),Math.max(...v)];},m=p(A),n=p(K);if(m[1]<n[0]+.06||n[1]<m[0]+.06)return false;}return true;};
const bad=[];for(let i=0;i<B.length;i++)for(let j=i+1;j<B.length;j++)if(B[i].it!==B[j].it&&hit(B[i],B[j]))bad.push(`${B[i].id}@${B[i].x|0},${B[i].z|0} ${B[j].id}@${B[j].x|0},${B[j].z|0}`);
ok(!bad.length,`${B.length} footprints clear of each other ${bad.length} ${bad.slice(0,12).join(' | ')}`);
const road=(x,z)=>{let d=1e9;for(const e of net.edges){const p=e.line.p;for(let i=1;i<p.length;i++){const [a,b]=p[i-1],[c,f]=p[i],l=(c-a)**2+(f-b)**2||1,t=Math.max(0,Math.min(1,((x-a)*(c-a)+(z-b)*(f-b))/l));d=Math.min(d,Math.hypot(x-a-t*(c-a),z-b-t*(f-b))-halfW(e.t));}}return Math.min(d,wayDist(x,z,null,20));};
const inRoad=B.filter(b=>corners(b).some(([x,z])=>road(x,z)<.02));ok(!inRoad.length,'nothing stands in a road '+inRoad.map(b=>b.id+'@'+(b.x|0)+','+(b.z|0)).slice(0,8));
const [x0,z0,x1,z1]=C.HC.box,out=B.filter(b=>corners(b).some(([x,z])=>x<x0||x>x1||z<z0||z>z1));ok(!out.length,'all inside the area '+out.map(b=>b.id+'@'+(b.x|0)+','+(b.z|0)).slice(0,5));
const miss=[...new Set(I.map(i=>i.id))].filter(i=>!FRONTS_GLB[i]);ok(!miss.length,'every piece has its model '+miss.join(' '));
const nav=new Nav(x0,z0,(x1-x0)*2,(z1-z0)*2,2);nav.walk.fill(1);for(const b of B)if(b.id!=='stall')for(let u=-b.hw-.2;u<=b.hw+.2;u+=.4)for(let v=-b.hd-.2;v<=b.hd+.2;v+=.4){const x=b.x+b.ux*u-b.uz*v,z=b.z+b.uz*u+b.ux*v;nav.block(x-.01,z-.01,x+.01,z+.01,0);}
const reach=(x,z)=>{const q=nav.nearest(x,z,1.5);return q&&nav.path(458.4,-46.2,q[0],q[1]);};
const D=C.COURTS.flatMap(c=>C.homes(c).flatMap(h=>C.doorsOf(h).map(p=>[c.name+' '+h.id,...p]))),far=D.filter(([,x,z])=>!reach(x,z));ok(!far.length,`${D.length} front doors reached on foot `+far.map(f=>f[0]).slice(0,5));
ok([[458.4,-90.6],[548.4,-3],[C.GARDEN[0][0],C.GARDEN[0][1]-8.4],[458,15]].every(p=>reach(...p)),'the centre, the shops, the gardens and the boiler house reached');
const seam=(n,x,z)=>WAYS.some(w=>w.name===n&&w.pts.some(p=>Math.hypot(p.x-x,p.z-z)<.6));ok(seam('Marsh Street',486,44)&&seam('Linwood Drive',290,-36)&&net.edges.some(e=>e.name==='Linwood Drive'||e.road==='Linwood Drive')!==null,'the streets meet the roads out');
console.log(fails?fails+' FAILED':'ALL PASS');process.exit(fails?1:0);
