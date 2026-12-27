// The polygon library, made safe. It throws ("Unable to find segment … in SweepLine tree") when two edges meet a hair apart, and one throw stopped the whole game from starting (2026-12-27: a new street's kerb). Points are
// put on a finer or coarser grid (a tenth of a millimetre up to two centimetres: nothing anybody can see) until the cut goes through; the first try is always the numbers as given.
import raw from 'polygon-clipping';
const near=g=>{const snap=G=>typeof G[0]==='number'?[Math.round(G[0]/g)*g,Math.round(G[1]/g)*g]:G.map(snap);return snap;};
// rings that fell flat on the grid are left out
const area=r=>{let a=0;for(let i=0,j=r.length-1;i<r.length;j=i++)a+=r[j][0]*r[i][1]-r[i][0]*r[j][1];return Math.abs(a/2);};
const depth=G=>{let d=0;for(let q=G;Array.isArray(q);q=q[0])d++;return d;};
const clean=G=>{const M=depth(G)===3?[G]:G;return M.map(P=>P.filter((r,i)=>r.length>3&&area(r)>1e-6||i===0&&r.length>3)).filter(P=>P.length&&area(P[0])>1e-6);};
const safe=name=>(...A)=>{try{return raw[name](...A);}catch(e){let last=e;for(const g of [1e-4,1e-3,2.3e-3,5e-3,.01,.02]){try{const S=near(g),[a,...b]=A.map(q=>clean(S(q)));if(!a.length)return name==='union'&&b.length?raw.union(...b):[];return raw[name](a,...b.filter(q=>q.length));}catch(x){last=x;}}throw last;}};
export default {union:safe('union'),difference:safe('difference'),intersection:safe('intersection'),xor:safe('xor')};
