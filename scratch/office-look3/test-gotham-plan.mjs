// node test-gotham-plan.mjs [plan]: Gotham in numbers: nothing stands in anything else, every street, alley and lair can be walked to.
import {GT,BLOCKS,LOTS,LANDMARKS,landmarkAt,gothamItems,gothamNav,gothamY,ROGUES,WORKS,FAIR} from './src/gothamPlan.js';import {Nav} from './src/util.js';import {AREAS} from './src/areas.js';import fs from 'fs';
let n=0,bad=0;const ok=(v,m)=>{n++;if(!v){bad++;console.log('FAIL',m);}};
const L=gothamItems(),box=i=>i.obb?i.obb.map(([x,z,w,d])=>{const c=Math.cos(i.yaw),s=Math.sin(i.yaw),X=i.x+x*c+z*s,Z=i.z-x*s+z*c,W=Math.abs(w*c)+Math.abs(d*s),D=Math.abs(w*s)+Math.abs(d*c);return [X-W,Z-D,X+W,Z+D,i.id];}):[];
const B=L.flatMap((i,k)=>box(i).map(b=>[...b,k]));for(let i=0;i<B.length;i++)for(let j=i+1;j<B.length;j++){const a=B[i],b=B[j];if(a[5]!==b[5])ok(!(a[0]<b[2]-.05&&a[2]>b[0]+.05&&a[1]<b[3]-.05&&a[3]>b[1]+.05),`${a[4]} ${a.slice(0,2).map(v=>v.toFixed(1))} stands in ${b[4]} ${b.slice(0,2).map(v=>v.toFixed(1))}`);}
for(const b of B)if(!/^gt_(el|elstation|stack|statue)$/.test(b[4])&&b[0]>GT.quay)for(const a of GT.ave)ok(b[2]<a.x-a.hw+.01||b[0]>a.x+a.hw-.01||b[3]<392||b[1]>780,`${b[4]} in ${a.name}: ${b.slice(0,4).map(v=>v.toFixed(1))}`);
for(const b of B)if(!/^gt_(el|elstation|stack|statue)$/.test(b[4])&&b[0]>1852&&b[2]<2160)for(const a of GT.st)ok(b[3]<a.z-a.hw+.01||b[1]>a.z+a.hw-.01,`${b[4]} in ${a.name}: ${b.slice(0,4).map(v=>v.toFixed(1))}`);
for(const l of LOTS)ok(l.w>=23.4&&l.d>=23.4,`a lot too small: ${l.w.toFixed(1)} x ${l.d.toFixed(1)}`);
const cat=JSON.parse(fs.readFileSync('../../assets/models/fronts/catalog.json','utf8')),miss=[...new Set(L.map(i=>i.id))].filter(id=>!cat[id]);if(process.argv[2]!=='plan')ok(!miss.length,'models not built yet: '+miss.join(' '));
const ids=Object.keys(AREAS).filter(k=>k!=='gothcity');for(const k of ids){const a=AREAS[k].box,b=GT.box;ok(!(a[0]<b[2]&&a[2]>b[0]&&a[1]<b[3]&&a[3]>b[1]),'runs into '+k);}
const nav=new Nav(1600,340,300,280,2);gothamNav(nav);for(const b of B)nav.block(b[0],b[1],b[2],b[3],0);const E={x:2008,z:544},to=(x,z,why)=>{const q=nav.nearest(x,z,6),p=q&&nav.path(E.x,E.z,q[0],q[1]);ok(p&&p.length,'cannot walk to '+why);};
for(const b of BLOCKS){const [x0,z0,x1,z1]=b.kerb,w=!(b.i===0&&b.j>=3)&&!(LANDMARKS[b.i+','+b.j]||{}).whole;to(x0+1.6,z0+1.8,'a corner '+b.i+b.j);if(w)to((b.in[0]+b.in[2])/2,(b.in[1]+b.in[3])/2,'the alley cross '+b.i+b.j);}
for(const r of ROGUES)to(r.x,r.z,r.at);to(1790+3,480,'the causeway');to(1716,480,'the asylum yard');to(1972,800,'the pier');
console.log(L.length+' items, '+LOTS.length+' ordinary buildings, '+miss.length+' models to build');console.log(bad?`${bad} of ${n} FAILED`:`ALL PASS (${n} checks)`);process.exit(bad?1:0);
