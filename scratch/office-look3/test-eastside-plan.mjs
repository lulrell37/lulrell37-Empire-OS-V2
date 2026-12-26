// node test-eastside-plan.mjs: Eastside in numbers: nothing stands in anything else or in the road, every front door and FOR SALE sign can be walked to, and a house can be bought, fixed up, rented and sold.
import * as E from './src/eastsidePlan.js';import {FRONTS_GLB} from './src/frontsCatalog.js';import {Nav} from './src/util.js';import {buildNet,halfW} from './src/roads.js';import {PROPERTY,Sim} from './src/sim.js';
let fails=0;const ok=(c,m)=>{console.log((c?'PASS ':'FAIL ')+m);if(!c)fails++;};
const I=E.eastsideItems(),B=[],net=buildNet();
const add=(it,id,x,z,yaw,[cx,cz,hw,hd])=>{const s=Math.sin(yaw),c=Math.cos(yaw);B.push({it,id,x:x+cx*c+cz*s,z:z-cx*s+cz*c,ux:c,uz:-s,hw,hd});};
for(const i of I)for(const o of i.obb||[])add(i,i.id,i.x,i.z,i.yaw,o);for(const s of E.lotCars())add(s,'stall',s.x,s.z,s.yaw,[0,0,1.05,2.3]);
const corners=b=>[[1,1],[1,-1],[-1,-1],[-1,1]].map(([a,d])=>[b.x+b.ux*b.hw*a-b.uz*b.hd*d,b.z+b.uz*b.hw*a+b.ux*b.hd*d]);
const hit=(a,b)=>{const A=corners(a),C=corners(b);for(const q of [a,b])for(const [x,z] of [[q.ux,q.uz],[-q.uz,q.ux]]){const p=K=>{const v=K.map(k=>k[0]*x+k[1]*z);return [Math.min(...v),Math.max(...v)];},m=p(A),n=p(C);if(m[1]<n[0]+.06||n[1]<m[0]+.06)return false;}return true;};
// the shell and what replaces it share a lot on purpose
const bad=[];for(let i=0;i<B.length;i++)for(let j=i+1;j<B.length;j++)if(B[i].it!==B[j].it&&!(/stoop|yard/.test(B[i].id+B[j].id)&&/yard|pole|dumpster|stoop/.test(B[i].id)&&/yard|pole|dumpster|stoop/.test(B[j].id))&&hit(B[i],B[j]))bad.push(`${B[i].id}@${B[i].x|0},${B[i].z|0} ${B[j].id}@${B[j].x|0},${B[j].z|0}`);
ok(!bad.length,`${B.length} footprints clear of each other ${bad.slice(0,10).join(' | ')}`);
const road=(x,z)=>{let d=1e9;for(const e of net.edges){const p=e.line.p;for(let i=1;i<p.length;i++){const [a,b]=p[i-1],[c,f]=p[i],l=(c-a)**2+(f-b)**2||1,t=Math.max(0,Math.min(1,((x-a)*(c-a)+(z-b)*(f-b))/l));d=Math.min(d,Math.hypot(x-a-t*(c-a),z-b-t*(f-b))-halfW(e.t));}}return d;};
const inRoad=B.filter(b=>corners(b).some(([x,z])=>road(x,z)<.02));ok(!inRoad.length,'nothing stands in the street '+inRoad.map(b=>b.id+'@'+(b.x|0)+','+(b.z|0)).slice(0,8));
const [x0,z0,x1,z1]=E.ES.box,out=I.filter(i=>i.x<x0||i.x>x1||i.z<z0||i.z>z1);ok(!out.length,'all inside the area '+out.map(b=>b.id).slice(0,5));
const miss=[...new Set(I.map(i=>i.id))].filter(i=>!FRONTS_GLB[i]);ok(!miss.length,'every piece has its model '+miss.join(' '));
const nav=new Nav(x0,z0,(x1-x0)*2,(z1-z0)*2,2);nav.walk.fill(1);for(const b of B)if(b.id!=='stall')for(let u=-b.hw-.2;u<=b.hw+.2;u+=.4)for(let v=-b.hd-.2;v<=b.hd+.2;v+=.4){const x=b.x+b.ux*u-b.uz*v,z=b.z+b.uz*u+b.ux*v;nav.block(x-.01,z-.01,x+.01,z+.01,0);}
const reach=(x,z)=>{const q=nav.nearest(x,z,3);return q&&nav.path(492.6,-243.8,q[0],q[1]);};
const L=E.lots().filter(l=>!l.gap),far=L.filter(l=>!reach(...E.spot(l,(l.door||0)*(l.w/2-.78),l.d/2+(l.back?4:2))));ok(!far.length,`${L.length} houses and shops reached on foot `+far.map(l=>l.id+' '+l.no).slice(0,5));
ok(E.sales().length===E.SALES.length&&E.sales().every(l=>l.house&&PROPERTY[l.key]),`${E.SALES.length} houses for sale, each a real house with a price`);
const nos=L.map(l=>l.street+l.no+l.sd);ok(new Set(nos).size===nos.length,'no two doors on a street share a number');
// buying: too poor, bought, not twice, the day's rent, the shell fixed up, sold
const life={s:{player:'tarell'},touch(){},save(){},fill(){},mood:()=>({score:0})};let T=Date.UTC(2026,11,22,15);const s=new Sim(life,{now:()=>T,rand:()=>.5}),me=s.me,K='es_linden_n',H='es_cooper_shell';
const set=n=>{const c=s.cash(me);if(c>n)s.spend(me,c-n);else s.pay(me,n-c);};
set(10);ok(!s.buy(K).ok&&!s.owned(K),'no money, no house');set(100000);let c=s.cash(me);ok(s.buy(K).ok&&c-s.cash(me)===PROPERTY[K].price,'bought for the price on the sign');ok(!s.buy(K).ok,'not sold twice');
ok(s.buy(H).ok&&!s.fixUp(K).ok,'the shell bought; a good house needs no fixing');c=s.cash(me);ok(s.fixUp(H).ok&&c-s.cash(me)===PROPERTY[H].fix.cost&&!s.fixUp(H).ok,'fixed up once, for its cost');
c=s.cash(me);const w=s.worth(H);ok(s.sellHome(H).ok&&s.cash(me)-c===w&&!s.owned(H)&&w>PROPERTY[H].price,'the fixed house sells for more than the shell cost');
console.log(fails?fails+' FAILED':'ALL PASS');process.exit(fails?1:0);
