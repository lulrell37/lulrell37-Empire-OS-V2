// node test-stadium-plan.mjs: Empire Stadium in numbers: seats, steps, walks, what stands where, that every aisle can be climbed and nothing stands in the river, a road or anything else.
import * as C from './src/stadiumPlan.js';import {FRONTS_GLB} from './src/frontsCatalog.js';import {Nav} from './src/util.js';import {wayDist} from './src/highways.js';import {riverDist} from './src/river.js';
let fails=0;const ok=(c,m)=>{console.log((c?'PASS ':'FAIL ')+m);if(!c)fails++;};
const {EM,W,F,ring}=C,I=C.stadiumItems(),S=C.seats(),B=[],[x0,z0,x1,z1]=EM.box;
ok(S.length>14000&&S.length<17000,'seats: '+S.length);ok(S.filter(C.brass).length>700,'EMPIRE in brass seats: '+S.filter(C.brass).length);
ok(S.every(s=>{const [a,b]=F(s.x,s.z),q=ring(a,b);return q&&q.s>0&&q.s<EM.southDeep;}),'every seat is in the stands');
ok(S.every(s=>{const fx=Math.sin(s.yaw),fz=Math.cos(s.yaw),[a,b]=F(s.x,s.z),d=Math.hypot(a,b),e=Math.hypot(a+fx,b+fz);return s.k!=='w'?Math.sign(fz)!==Math.sign(b):e<d;}),'every seat looks at the field');
{const g=new Map();let bad=0;for(const s of S){const k=Math.floor(s.x)+','+Math.floor(s.z);for(let i=-1;i<2;i++)for(let j=-1;j<2;j++)for(const t of g.get((Math.floor(s.x)+i)+','+(Math.floor(s.z)+j))||[])if(Math.hypot(t.x-s.x,t.z-s.z)<.46&&Math.abs(t.y-s.y)<1.2)bad++;(g.get(k)||g.set(k,[]).get(k)).push(s);}ok(!bad,'no two seats share a place '+bad);}
const add=(it,id,x,z,yaw,[cx,cz,hw,hd])=>{const s=Math.sin(yaw),c=Math.cos(yaw);B.push({it,id,x:x+cx*c+cz*s,z:z-cx*s+cz*c,ux:c,uz:-s,hw,hd});};
for(const i of I)for(const o of i.obb||[])add(i,i.id,i.x,i.z,i.yaw,o);for(const s of C.lotCars())add(s,'stall',s.x,s.z,s.yaw,[0,0,1.05,2.3]);
const corners=b=>[[1,1],[1,-1],[-1,-1],[-1,1]].map(([a,d])=>[b.x+b.ux*b.hw*a-b.uz*b.hd*d,b.z+b.uz*b.hw*a+b.ux*b.hd*d]);
const hit=(a,b)=>{const A=corners(a),K=corners(b);for(const q of [a,b])for(const [x,z] of [[q.ux,q.uz],[-q.uz,q.ux]]){const p=V=>{const v=V.map(k=>k[0]*x+k[1]*z);return [Math.min(...v),Math.max(...v)];},m=p(A),n=p(K);if(m[1]<n[0]+.06||n[1]<m[0]+.06)return false;}return true;};
const bad=[];for(let i=0;i<B.length;i++)for(let j=i+1;j<B.length;j++)if(B[i].it!==B[j].it&&hit(B[i],B[j]))bad.push(`${B[i].id}@${B[i].x|0},${B[i].z|0} ${B[j].id}@${B[j].x|0},${B[j].z|0}`);
ok(!bad.length,`${B.length} footprints clear of each other ${bad.slice(0,10).join(' | ')}`);
const st=B.filter(b=>corners(b).some(([x,z])=>{const q=ring(...F(x,z));return q&&q.s<C.outer(q.k)+.4;}));ok(!st.length,'nothing stands in the stands '+st.map(b=>b.id+'@'+(b.x|0)+','+(b.z|0)));
const wet=B.filter(b=>corners(b).some(([x,z])=>riverDist(x,z)<4||wayDist(x,z,null,20)<1));ok(!wet.length,'nothing in the river or a road '+wet.map(b=>b.id+'@'+(b.x|0)+','+(b.z|0)));
const out=B.filter(b=>corners(b).some(([x,z])=>x<x0||x>x1||z<z0||z>z1));ok(!out.length,'all inside the area '+out.map(b=>b.id+'@'+(b.x|0)+','+(b.z|0)));
const miss=[...new Set(I.map(i=>i.id))].filter(i=>!FRONTS_GLB[i]);ok(!miss.length,'every piece has its model '+miss.join(' '));
// the steps: no jump over a foot, up any aisle from the grass to the top
let jump=0;for(let k=0;k<=EM.wedges;k++){const u=-Math.PI/2+k*Math.PI/EM.wedges;let y=null;for(let s=-3;s<C.sTop+3;s+=.1){const r=EM.wall+s,h=C.stadiumY(...W(EM.x0-Math.cos(u)*r,Math.sin(u)*r));if(y!=null)jump=Math.max(jump,Math.abs(h-y));y=h;}}ok(jump<.3,'the steps rise evenly: '+jump.toFixed(2));
ok(Math.abs(C.stadiumY(...W(EM.x0+10,EM.wall+C.sTop+2))-C.top)<.01,'the top walk is '+C.top+' m up');
const nav=new Nav(x0-20,z0-20,(x1-x0)/2+20|0,(z1-z0)/2+20|0,2);nav.walk.fill(1);C.stadiumNav(nav);for(const b of B)if(b.id!=='stall')for(let u=-b.hw-.2;u<=b.hw+.2;u+=.4)for(let v=-b.hd-.2;v<=b.hd+.2;v+=.4){const x=b.x+b.ux*u-b.uz*v,z=b.z+b.uz*u+b.ux*v;nav.block(x-.01,z-.01,x+.01,z+.01,0);}
const go=(x,z)=>{const q=nav.nearest(x,z,1.7);return q&&nav.path(-546,17,q[0],q[1]);};
const A=[];for(let a=EM.x0;a<=EM.x1;a+=10)for(const s of [-1,1])for(const d of [.8,10,21])A.push([a,s*(EM.wall+d)]);for(let k=1;k<EM.wedges;k++)for(const d of [.8,10,21]){const t=-Math.PI/2+k*Math.PI/EM.wedges;A.push([EM.x0-Math.cos(t)*(EM.wall+d),Math.sin(t)*(EM.wall+d)]);}
const no=A.filter(([a,b])=>!go(...W(a,b)));ok(!no.length,`${A.length} places up the aisles reached `+no.slice(0,8).join(' | '));
ok([[-640,26],[-722,-78],[-748,20],[-777,20],[-640,-44],[-640,98]].every(p=>go(...p)),'the field, the amphitheatre, the lot, both sides reached '+[[-640,26],[-722,-78],[-748,20],[-777,20],[-640,-44],[-640,98]].filter(p=>!go(...p)));
{const p={x:0,z:0};let far=0;for(let i=0;i<400;i++){const a=-44+i%100,s=1+(i*7%180)/10;[p.x,p.z]=W(a,EM.wall+s);C.holdAisle(p);const t=(p.x-EM.cx-EM.x0)/10;far=Math.max(far,Math.abs(t-Math.round(t))*10);}ok(far<.4,'his feet stay on the aisle: '+far.toFixed(2));}
const N=C.lotCars();ok(N.length>40,N.length+' cars in the lot');
console.log(fails?fails+' FAILED':'ALL PASS');process.exit(fails?1:0);
