// node test-cave-plan.mjs : the Batcave's plan on its walking map, no browser: everything stands on the floor, every use can be reached,
// nothing stands in anything else, the rail follows the drop. PRINT=1 draws the map.
import {readFileSync,existsSync} from 'fs';
let n=0,bad=0;const ok=(v,s)=>{n++;if(!v){bad++;console.log('FAIL',s);}};
const src=readFileSync('src/caveIn.js','utf8').replace(/import \* as THREE.*\n/,'const THREE={};\n').replace("import {place} from './estateProps.js';import {cv,CT,rng} from './util.js';","const place=0,cv=0,CT=0,rng=0;").replace(/from '\.\//g,`from '${new URL('./src/',import.meta.url).href}`);
const C=await import('data:text/javascript;base64,'+Buffer.from(src).toString('base64'));
class Nav{constructor(){this.x0=320;this.z0=-110;this.w=144;this.h=128;this.walk=new Uint8Array(144*128).fill(1);}block(a,b,c,d,v=0){for(let j=Math.max(0,Math.floor((b-this.z0)/.5));j<=Math.min(127,Math.floor((d-this.z0)/.5));j++)for(let i=Math.max(0,Math.floor((a-this.x0)/.5));i<=Math.min(143,Math.floor((c-this.x0)/.5));i++)this.walk[j*144+i]=v;}}
const nav=new Nav();C.layCave(nav);const raw=await import('./src/caveNav.js');const I=u=>Math.floor((u+36)/.5),J=v=>Math.floor((v+32)/.5);
{const W=C.WC;for(let u=W.x0-.2;u<=W.x1+.2;u+=.25)for(const v of [W.z0,W.z1])nav.walk[J(v)*144+I(u)]=Math.abs(u-(W.x0+W.x1)/2)<.55&&v===W.z0?1:0;for(let v=W.z0;v<=W.z1;v+=.25)for(const u of [W.x0,W.x1])nav.walk[J(v)*144+I(u)]=0;
 let shut=0;for(let u=W.x0;u<=W.x1;u+=.5)for(let v=W.z0;v<=W.z1;v+=.5)if(!raw.caveOpen(I(u),J(v)))shut++;ok(!shut,'the washroom stands on open floor ('+shut+' squares in the rock)');}
const seen=new Uint8Array(144*128),st=[[I(C.LIFT.spawn[0]),J(C.LIFT.spawn[1])]];while(st.length){const [i,j]=st.pop(),k=j*144+i;if(i<0||j<0||i>143||j>127||seen[k]||!nav.walk[k])continue;seen[k]=1;st.push([i+1,j],[i-1,j],[i,j+1],[i,j-1]);}
const reach=(u,v)=>!!seen[J(v)*144+I(u)];ok(reach(...C.LIFT.spawn),'he can step out of the lift');
for(const [k,,u,v,gu,gv] of C.USE)ok(reach(gu,gv),`${k}: he can reach it (${gu}, ${gv})`);
for(const r of C.RESTERS)ok(reach(r[0],r[1]),'whoever rests at '+r+' stands on open floor');
for(const [s,p] of [['lift',C.LIFT.go],['computer',C.CONSOLE.go],['where Batman stands',C.CONSOLE.bat],['the washroom door',[(C.WC.x0+C.WC.x1)/2,C.WC.z0-.8]],['inside the washroom',[(C.WC.x0+C.WC.x1)/2,C.WC.z0+1.5]],['the tunnel',[34,15.5]]])ok(reach(...p),'reach: '+s);
const cat=readFileSync('src/estateCatalog.js','utf8');for(const [k,u,v,yaw,h] of C.PIECES){ok(new RegExp('\\b'+k+': ?').test(cat),k+' is in the catalog');if(!h)continue;const c=Math.cos(yaw),s=Math.sin(yaw);let out=0;for(const a of [-1,-.5,0,.5,1])for(const b of [-1,0,1]){const x=u+a*h[0]*c+b*h[1]*s,z=v-a*h[0]*s+b*h[1]*c;if(!raw.caveOpen(I(x),J(z)))out++;}ok(out<=6,`${k} at ${u.toFixed(1)}, ${v.toFixed(1)} is in the rock or over the drop (${out} of 15)`);}
const S=C.PIECES.filter(p=>p[4]);for(let i=0;i<S.length;i++)for(let j=i+1;j<S.length;j++){const a=S[i],b=S[j],d=Math.hypot(a[1]-b[1],a[2]-b[2]);ok(d>Math.min(...a[4])+Math.min(...b[4])+.1,`${a[0]} and ${b[0]} stand in each other (${d.toFixed(2)} m)`);}
ok(C.RAILS.length>10&&C.RAILS.length<30,'the rail runs down the drop: '+C.RAILS.length+' lengths');for(const [u,v] of C.RAILS)ok(C.edge(u,v)>.3&&C.edge(u,v)<1.4,`a rail at the edge (${u.toFixed(1)}, ${v.toFixed(1)}: ${C.edge(u,v).toFixed(2)})`);
if(existsSync('../../assets/models/interior'))for(const id of new Set([...cat.matchAll(/bc[A-Z]\w*: LIB\('(bc_\w+)'/g)].map(m=>m[1])))ok(existsSync(`../../assets/models/interior/${id}.glb`)&&existsSync(`../../assets/models/interior/${id}_lod.glb`),id+' is baked');
if(process.env.PRINT){const m=[...Array(128)].map((_,j)=>[...Array(144)].map((_,i)=>seen[j*144+i]?'.':raw.caveOpen(i,j)?'o':' '));for(const [k,u,v] of C.PIECES)m[J(v)][I(u)]=k[2];for(const [u,v] of C.RAILS)m[J(v)][I(u)]='=';for(const q of C.USE)m[J(q[5])][I(q[4])]='*';console.log(m.filter((_,j)=>j%2===0).map(r=>r.join('')).join('\n'));}
console.log(bad?`${bad} of ${n} failed`:`ALL PASS (${n})`);process.exitCode=bad?1:0;
