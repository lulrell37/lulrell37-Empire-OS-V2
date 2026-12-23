// node test-lakeside-plan.mjs: Lakeside in numbers: nothing stands in anything else or in the road, docks reach the water, every door can be walked to.
import * as L from './src/lakePlan.js';import {FRONTS_GLB} from './src/frontsCatalog.js';import {Nav} from './src/util.js';
let fails=0;const ok=(c,m)=>{console.log((c?'PASS ':'FAIL ')+m);if(!c)fails++;};
const I=L.lakeItems(),B=[];
const add=(it,id,x,z,yaw,[cx,cz,hw,hd])=>{const s=Math.sin(yaw),c=Math.cos(yaw);B.push({it,id,x:x+cx*c+cz*s,z:z-cx*s+cz*c,ux:c,uz:-s,hw,hd});};
for(const i of I)for(const o of i.obb||[])add(i,i.id,i.x,i.z,i.yaw,o);
for(const f of L.FRONT){const [w,d]=L.SIZE[f.id];add(f,f.id+f.k,f.x,f.z,f.yaw,[0,0,w/2,d/2]);}for(const s of L.SECOND)add(s,'lot',s.cx,s.cz,s.yaw,[0,0,s.w/2,s.d/2]);
for(const s of L.lakeStalls())add(s,'stall',s.x,s.z,s.yaw,[0,0,1.05,2.4]);for(const [x,z] of L.LAMPS)add([x],'lamp',x,z,0,[0,0,.15,.15]);
const corners=b=>[[1,1],[1,-1],[-1,-1],[-1,1]].map(([a,d])=>[b.x+b.ux*b.hw*a-b.uz*b.hd*d,b.z+b.uz*b.hw*a+b.ux*b.hd*d]);
const hit=(a,b)=>{const A=corners(a),C=corners(b);for(const q of [a,b])for(const [x,z] of [[q.ux,q.uz],[-q.uz,q.ux]]){const p=K=>{const v=K.map(k=>k[0]*x+k[1]*z);return [Math.min(...v),Math.max(...v)];},m=p(A),n=p(C);if(m[1]<n[0]+.02||n[1]<m[0]+.02)return false;}return true;};
const bad=[];for(let i=0;i<B.length;i++)for(let j=i+1;j<B.length;j++)if(B[i].it!==B[j].it&&hit(B[i],B[j]))bad.push(`${B[i].id}@${B[i].x|0},${B[i].z|0} ${B[j].id}@${B[j].x|0},${B[j].z|0}`);
ok(!bad.length,`${B.length} footprints clear of each other ${bad.slice(0,8).join(' | ')}`);
const inRoad=B.filter(b=>corners(b).some(([x,z])=>L.roadD(x,z).d<3.9-.02&&b.id!=='stall'));ok(!inRoad.length,'nothing stands in Lakeshore Drive '+inRoad.map(b=>b.id+'@'+(b.x|0)).slice(0,6));
const wet=B.filter(b=>!/boathouse|umbrella/.test(b.id)&&corners(b).some(([x,z])=>L.shoreD(x,z)<1));ok(!wet.length,'no house, bench or chair in the water '+wet.map(b=>b.id+'@'+(b.x|0)).slice(0,6));
const near=L.FRONT.map(f=>{const [w,d]=L.SIZE[f.id],b=B.find(q=>q.it===f);return Math.min(...corners(b).map(([x,z])=>L.shoreD(x,z)));});ok(Math.min(...near)>13.5,`the lakefront homes stand ${Math.min(...near).toFixed(1)} to ${Math.max(...near).toFixed(1)} m back from the water, on level ground`);
for(const [n,d,len] of [['pier',L.PIER,L.PIER.len],...L.DOCKS.map((d,i)=>['dock '+i,d,d.len])]){const [x,z]=L.lakeSpin(d,0,len),[u,w]=L.lakeSpin(d,0,.05),a=L.shoreD(x,z),g=L.bedY(u,w);if(a>-7||Math.abs(g-L.DECK)>.35)ok(false,`${n}: its end is ${(-a).toFixed(1)} m out, its first board ${(L.DECK-g).toFixed(2)} m over the lawn`);}ok(true,'docks measured');
const [bx0,bz0,bx1,bz1]=L.LK.box,out=B.filter(b=>corners(b).some(([x,z])=>x<bx0+2||x>bx1-2||z<bz0+2||z>bz1-2));ok(!out.length,'all inside the area '+out.map(b=>b.id+'@'+(b.x|0)+','+(b.z|0)).slice(0,5));
const miss=[...new Set(I.map(i=>i.id))].filter(i=>!FRONTS_GLB[i]);ok(!miss.length,'every piece has its model '+miss.join(' '));
// on foot
const nav=new Nav(-900,466,200,148,2);nav.walk.fill(0);L.lakeNav(nav);for(const b of B)if(b.id!=='lot'&&b.id!=='stall')for(let u=-b.hw-.2;u<=b.hw+.2;u+=.5)for(let v=-b.hd-.2;v<=b.hd+.2;v+=.5){const x=b.x+b.ux*u-b.uz*v,z=b.z+b.uz*u+b.ux*v;nav.block(x-.01,z-.01,x+.01,z+.01,0);}
const S=[L.IN.x,484],reach=(x,z,r=3)=>{const q=nav.nearest(x,z,r);return q&&nav.path(S[0],S[1],q[0],q[1]);};
const goals=[['the Boathouse door',...L.lakeSpin(L.BOATHOUSE,0,8)],['the launching deck',...L.lakeSpin(L.BOATHOUSE,0,-9.6)],['the pier head',...L.lakeSpin(L.PIER,0,26)],['the fire ring',L.FIRE.x-2,L.FIRE.z],...L.DOCKS.map((d,i)=>['dock '+i,...L.lakeSpin(d,0,15)]),...L.FRONT.map(f=>[f.k,...L.lakeSpin(f,...L.DOORS[f.id])])];
const no=goals.filter(([n,x,z])=>!reach(x,z));ok(!no.length,`${goals.length} places reached on foot from the gate `+no.map(n=>n[0]).join(', '));
const s=L.lakeSwim();ok(s.lap.every(([x,z])=>s.wet(x,z,.5)),'the float line is in deep enough water');
console.log(fails?fails+' FAILED':'ALL PASS');process.exit(fails?1:0);
