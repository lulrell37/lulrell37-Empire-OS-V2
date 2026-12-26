// The sculpted shapes behind Create-A-Sim (pack-shapes.mjs): a slider moves one; grabbing any spot and pulling it finds the shapes that move THAT spot the way he
// pulls, so a pulled face is always anatomy, never a dent. Sums only, no three.js (test-shape-kit.mjs). W = {key:-1..1}: below 0 uses key-, above 0 key+.
export function readShapes(buf){const n=new DataView(buf).getUint32(0,true),h=JSON.parse(new TextDecoder().decode(new Uint8Array(buf,4,n))),S=new Map();
  for(const [key,c,o] of h.T){const at=4+n+o,I=new Uint16Array(buf.slice(at,at+c*2)),V=new Int16Array(buf.slice(at+c*2,at+c*8));S.set(key,{I,V});}return new ShapeKit(S,h.k);}
export class ShapeKit{
  constructor(S,k){this.S=S;this.k=k;this.keys=[...new Set([...S.keys()].map(q=>q.replace(/[+-]$/,'')))].filter(q=>!/:mf$/.test(q));this.reach=new Map();
    for(const [key,{I,V}] of S){let s=0;for(let j=0;j<I.length;j++)s+=Math.hypot(V[j*3],V[j*3+1],V[j*3+2]);this.reach.set(key,s*k);}}
  // the two ends of a slider; a shape with no opposite only goes one way
  end(key,s){return this.S.get(key+(s<0?'-':'+'))||(s>0?this.S.get(key):null)||null;}
  range(key){return [this.end(key,-1)?-1:0,this.end(key,1)?1:0];}
  // out (Float32Array of the mesh's points) = base moved by every shape in W. sex picks the big ones (muscle, fat, age, ancestry)
  apply(base,W,out){out.set(base);for(const key in W)this.add(out,key,W[key]);for(const s of ['m','f']){const m=W[s+':muscle']||0,f=W[s+':fat']||0;if(m>0&&f){const e=this.S.get(`${s}:mf${f<0?'-':'+'}`);if(e)this.put(out,e,m*Math.abs(f));}}return out;}
  add(out,key,w){if(!w)return;const e=this.end(key,w);if(e)this.put(out,e,Math.abs(w));}
  put(out,{I,V},w){const q=w*this.k,n=out.length/3;for(let j=0;j<I.length;j++){const i=I[j];if(i>=n)continue;out[i*3]+=V[j*3]*q;out[i*3+1]+=V[j*3+1]*q;out[i*3+2]+=V[j*3+2]*q;}}
  // which shapes can move point i, and how: [{key,neg,pos}] (metres at the slider's ends)
  at(i){const o=[];const find=e=>{if(!e)return null;let a=0,b=e.I.length-1;while(a<=b){const m=(a+b)>>1,v=e.I[m];if(v===i)return [0,1,2].map(c=>e.V[m*3+c]*this.k);v<i?a=m+1:b=m-1;}return null;};
    for(const key of this.keys){if(/^asym|:|^(torso|hip|head)\/.*trans|measure-.*(height|length|dist)/.test(key))continue;const p=find(this.end(key,1)),n=find(this.end(key,-1));if(p||n)o.push({key,p:p||[0,0,0],n:n||[0,0,0]});}return o;}
  // he holds point i and has pulled it by d (metres, the body's own axes) since he took hold: new weights from W0. mirror = the other side does the same.
  // The smallest change that does it, small local shapes before ones that move half the head; stops at the sliders' ends.
  pull(W0,i,d,{mirror=true,only=null}={}){const big=c=>Math.max(Math.hypot(...c.p),Math.hypot(...c.n));const C0=this.at(i).filter(c=>!only||only(c.key)),C=!mirror?C0:C0.filter(c=>{const t=twin(c.key),o=t&&C0.find(q=>q.key===t);return !o||big(c)>=big(o);}).map(c=>{const t=twin(c.key),o=t&&C0.find(q=>q.key===t);return o?{key:c.key,p:c.p.map((v,k)=>v+o.p[k]),n:c.n.map((v,k)=>v+o.n[k])}:c;}),W={...W0};if(!C.length)return W;let left=[...d];
    for(let it=0;it<40;it++){if(Math.hypot(...left)<1e-4)break;const J=[];for(const c of C){const w=W[c.key]||0,[lo,hi]=this.range(c.key);for(const s of [1,-1]){if(s>0?w>=hi-1e-6:w<=lo+1e-6)continue;const v=(w>0||w===0&&s>0)?c.p:c.n.map(x=>-x),g=v[0]*left[0]+v[1]*left[1]+v[2]*left[2];if(g*s<=0)continue;
          const e=this.reach.get(c.key+(w<0||w===0&&s<0?'-':'+'))||this.reach.get(c.key)||1,L=Math.hypot(...v);J.push({key:c.key,v,a:(L/(e+.02))**.7});break;}}
      if(!J.length)break;const A=[[0,0,0],[0,0,0],[0,0,0]];for(const {v,a} of J)for(let r=0;r<3;r++)for(let c=0;c<3;c++)A[r][c]+=v[r]*v[c]*a;const t=(A[0][0]+A[1][1]+A[2][2])*.0004+1e-14;for(let r=0;r<3;r++)A[r][r]+=t;const y=solve3(A,left);if(!y)break;let moved=0;
      for(const {key,v,a} of J){const w=W[key]||0,[lo,hi]=this.range(key);let q=w+a*(v[0]*y[0]+v[1]*y[1]+v[2]*y[2]);if(w*q<0)q=0;q=Math.min(hi,Math.max(lo,q));const dw=q-w;if(Math.abs(dw)<1e-5)continue;W[key]=q;moved=1;for(let r=0;r<3;r++)left[r]-=v[r]*dw;}if(!moved)break;}
    if(mirror)for(const key in W){const o=twin(key);if(o&&W[key]!==(W0[key]||0))W[o]=W[key];}for(const key in W)if(Math.abs(W[key])<1e-4)delete W[key];return W;}
}
export const twin=k=>/\/l-/.test(k)?k.replace('/l-','/r-'):/\/r-/.test(k)?k.replace('/r-','/l-'):null;
function solve3(A,b){const [[a,c,e],[f,g,h],[i,j,k]]=A,D=a*(g*k-h*j)-c*(f*k-h*i)+e*(f*j-g*i);if(!(Math.abs(D)>1e-40))return null;const X=(p,q,r)=>p*(g*k-h*j)-c*(q*k-h*r)+e*(q*j-g*r);return [X(b[0],b[1],b[2])/D,(a*(b[1]*k-h*b[2])-b[0]*(f*k-h*i)+e*(f*b[2]-b[1]*i))/D,(a*(g*b[2]-b[1]*j)-c*(f*b[2]-b[1]*i)+b[0]*(f*j-g*i))/D];}
