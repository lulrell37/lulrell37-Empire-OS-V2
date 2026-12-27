// The sculpted shapes behind Create-A-Sim (pack-shapes.mjs): a slider moves one; grabbing any spot and pulling it finds the shapes that move THAT spot the way he
// pulls, so a pulled face is always anatomy, never a dent. Sums only, no three.js (test-shape-kit.mjs). W = {key:weight}: below 0 uses key-, above 0 key+; 1 = as
// sculpted, and it goes on past that to where the skin would fold through itself (lim, measured in pack-shapes.mjs): no size is refused for being big or small.
export function readShapes(buf){const n=new DataView(buf).getUint32(0,true),h=JSON.parse(new TextDecoder().decode(new Uint8Array(buf,4,n))),S=new Map();
  for(const [key,c,o,lim=1,k] of h.T){const at=4+n+o,I=new Uint16Array(buf.slice(at,at+c*2)),V=new Int16Array(buf.slice(at+c*2,at+c*8));S.set(key,{I,V,lim,k});}return new ShapeKit(S);}
// Waist height (owner, 2026-12-26: "raising waist pushes rib cage forward"): the sculpted one lifts everything above the hips, ribs and head included. This one is made from the body itself:
// the narrow of the waist slides up or down between the hips and the bust, and the hips, bust, shoulders and head stay exactly where they are.
export const WAIST='torso/waist-line';
// Belly width (owner, 2026-12-26: "there no belly width"): the belly side to side, between the ribs and the hip bones; how far it sticks out is the Belly slider's
export const BELLYW='stomach/belly-width';
// Torso width (owner, 2026-12-26: "i think a torso widen slidder is what i meant but you van put both"): the whole trunk side to side, hips to under the arms
export const TORSOW='torso/torso-width';
export class ShapeKit{
  constructor(S){this.S=S;this.keys=[...new Set([...S.keys()].map(q=>q.replace(/[+-]$/,'')))].filter(q=>!/:mf$|~/.test(q));this.reach=new Map();
    for(const [key,{I,V,k}] of S){let s=0;for(let j=0;j<I.length;j++)s+=Math.hypot(V[j*3],V[j*3+1],V[j*3+2]);this.reach.set(key,s*k);}}
  waistLine(rest){if(this.S.has(WAIST+'+'))return this;const n=Math.min(13380,rest.length/3);let lo=9,hi=-9;for(let i=0;i<n;i++){lo=Math.min(lo,rest[i*3+1]);hi=Math.max(hi,rest[i*3+1]);}const H=hi-lo,s=(a,b,v)=>{v=Math.min(1,Math.max(0,(v-a)/(b-a)));return v*v*(3-2*v);},I=[],D=[];
    for(let i=0;i<n;i++){const y=(rest[i*3+1]-lo)/H,x=Math.abs(rest[i*3])/H;if(x>.145||x>.12&&y>.68)continue;/* an arm */const d=s(.56,.62,y)*(1-s(.635,.685,y))*(1-s(.108,.12,x)*s(.6,.7,y));if(d>.004){I.push(i);D.push(d);}}
    // the line of the back and of the belly at each height: skin that slides to a new height takes on the line that was there, or the hollow of the back would ride up and tip the ribs forward
    const N=90,a=.47*H+lo,z=.3*H/N,F=new Float64Array(N+1).fill(-9),B=new Float64Array(N+1).fill(9);for(let i=0;i<n;i++)if(Math.abs(rest[i*3])<.035*H)for(const o of [-2,-1,0,1,2]){const k=Math.round((rest[i*3+1]-a)/z)+o;if(k<0||k>N)continue;F[k]=Math.max(F[k],rest[i*3+2]);B[k]=Math.min(B[k],rest[i*3+2]);}
    const calm=A=>{for(let r=0;r<6;r++){const q=A.slice();for(let k=1;k<N;k++)A[k]=(q[k-1]+2*q[k]+q[k+1])/4;}return y=>{const v=Math.min(N-1e-6,Math.max(0,(y-a)/z)),k=v|0;return A[k]+(A[k+1]-A[k])*(v-k);};},f=calm(F),b=calm(B),up=.03*H/1.67,k=up/15000;
    for(const [e,g] of [['+',1],['-',-1]]){const V=[];I.forEach((i,j)=>{const y=rest[i*3+1],q=y+D[j]*g*up*2,t=Math.min(1,Math.max(0,(rest[i*3+2]-b(y))/(f(y)-b(y))));V.push(0,Math.round(D[j]*g*up/k),Math.round(((b(q)-b(y))*(1-t)+(f(q)-f(y))*t)/2/k));});this.S.set(WAIST+e,{I:Uint16Array.from(I),V:Int16Array.from(V),k,lim:2});this.reach.set(WAIST+e,I.length*.015);}if(!this.keys.includes(WAIST))this.keys.push(WAIST);
    for(const [KEY,a0,a1,b0,b1,by] of [[BELLYW,.562,.592,.612,.66,.02],[TORSOW,.47,.575,.67,.775,.02]]){const J=[],X=[];for(let i=0;i<n;i++){const y=(rest[i*3+1]-lo)/H,x=rest[i*3]/H;if(Math.abs(x)>.125)continue;const d=s(a0,a1,y)*(1-s(b0,b1,y))*(1-s(.108,.124,Math.abs(x))*s(.69,.73,y))*Math.sin(Math.min(1,Math.abs(x)/.085)*Math.PI/2)*Math.sign(x);if(Math.abs(d)>.004){J.push(i);X.push(Math.round(d*30000),0,0);}}
      for(const [e,g,lim] of [['+',1,3],['-',-1,1.6]]){this.S.set(KEY+e,{I:Uint16Array.from(J),V:Int16Array.from(X,v=>v*g),k:by*H/1.67/30000,lim});this.reach.set(KEY+e,J.length*.01);}if(!this.keys.includes(KEY))this.keys.push(KEY);}return this;}
  // the two ends of a slider; a shape with no opposite only goes one way
  end(key,s){return this.S.get(key+(s<0?'-':'+'))||(s>0?this.S.get(key):null)||null;}
  range(key){const a=this.end(key,-1),b=this.end(key,1);return [a?-a.lim:0,b?b.lim:0];}
  // out (Float32Array of the mesh's points) = base moved by every shape in W. sex picks the big ones (muscle, fat, age, ancestry)
  apply(base,W,out){out.set(base);for(const key in W)this.add(out,key,W[key]);for(const s of ['m','f']){const m=W[s+':muscle']||0,f=W[s+':fat']||0;if(m>0&&f<0){const e=this.S.get(`${s}:mf-`);if(e)this.put(out,e,Math.min(1.5,m*Math.abs(f)));}}for(const e of ['breast/l','breast/r','buttocks/l','buttocks/r']){const v=k=>W[`${e}-${k}`]||0,z=Math.max(0,v('size')),two=(k,w)=>{const q=z*w>0&&this.S.get(`${e}-${k}`);if(q)this.put(out,q,z*w);};two('round~size',Math.max(0,v('round')));two('firm-~size',Math.max(0,-v('firm')));
    if(W[THIGHS_FOLLOW]>0)for(const k of ['size','thick']){const q=v(k)>0&&this.S.get(`${e}-${k}~leg`);if(q)this.put(out,q,v(k));}}   // the thighs fill out with a bigger ass, when he switches that on
      // round or hanging on a big one: more than the two apart
  return this.press(base,out);}
  // the two sides of the chest, and of the backside, press together at the middle, never through each other
  press(base,out){if(!this.mid){const q=new Set();for(const [key,{I}] of this.S)if(/^(breast|buttocks)\/[lr]-/.test(key))for(const i of I)q.add(i);this.mid=[...q];}
    for(const i of this.mid){const x=base[i*3];if(x>1e-4&&out[i*3]<.0008)out[i*3]=.0008;else if(x<-1e-4&&out[i*3]>-.0008)out[i*3]=-.0008;}return out;}
  // the mesh's faces (triangles, flat list), once: then unfold() can find skin that turned inside out against the base and ease only those spots
  faces(tri,base){const n=base.length/3,N=Array.from({length:n},()=>new Set());for(let i=0;i<tri.length;i+=3){const [a,b,c]=[tri[i],tri[i+1],tri[i+2]];N[a].add(b).add(c);N[b].add(a).add(c);N[c].add(a).add(b);}
    this.tri=tri;this.near=N.map(s=>[...s]);this.ref=new Float32Array(tri.length);for(let i=0;i<tri.length;i+=3)this.normal(base,i,this.ref,i);return this;}
  normal(p,i,o,at){const a=this.tri[i]*3,b=this.tri[i+1]*3,c=this.tri[i+2]*3,ux=p[b]-p[a],uy=p[b+1]-p[a+1],uz=p[b+2]-p[a+2],vx=p[c]-p[a],vy=p[c+1]-p[a+1],vz=p[c+2]-p[a+2];o[at]=uy*vz-uz*vy;o[at+1]=uz*vx-ux*vz;o[at+2]=ux*vy-uy*vx;}
  folded(p){const q=[0,0,0],o=[];for(let i=0;i<this.tri.length;i+=3){this.normal(p,i,q,0);if(q[0]*this.ref[i]+q[1]*this.ref[i+1]+q[2]*this.ref[i+2]<0)o.push(i);}return o;}
  unfold(p,rounds=250){for(let r=0;r<rounds;r++){const L=this.folded(p);if(!L.length)break;const S=new Set();for(const i of L)for(let j=0;j<3;j++){const v=this.tri[i+j];S.add(v);for(const w of this.near[v])S.add(w);}
      const M=[];for(const v of S){let x=0,y=0,z=0;const E=this.near[v];for(const w of E){x+=p[w*3];y+=p[w*3+1];z+=p[w*3+2];}const n=E.length;M.push(v,x/n,y/n,z/n);}for(let j=0;j<M.length;j+=4){const v=M[j]*3;for(let c=0;c<3;c++)p[v+c]+=(M[j+1+c]-p[v+c])*.6;}}return p;}
  add(out,key,w){if(!w)return;const e=this.end(key,w);if(e)this.put(out,e,Math.abs(w));}
  put(out,{I,V,k},w){const q=w*k,n=out.length/3;for(let j=0;j<I.length;j++){const i=I[j];if(i>=n)continue;out[i*3]+=V[j*3]*q;out[i*3+1]+=V[j*3+1]*q;out[i*3+2]+=V[j*3+2]*q;}}
  // which shapes can move point i, and how: [{key,neg,pos}] (metres at the slider's ends)
  at(i){const o=[];const find=e=>{if(!e)return null;let a=0,b=e.I.length-1;while(a<=b){const m=(a+b)>>1,v=e.I[m];if(v===i)return [0,1,2].map(c=>e.V[m*3+c]*e.k);v<i?a=m+1:b=m-1;}return null;};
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
export const THIGHS_FOLLOW='ass:thighs-follow';   // 1 = the thighs fill out with the ass (his switch); without it the ass sliders move the ass only
export const twin=k=>/\/l-/.test(k)?k.replace('/l-','/r-'):/\/r-/.test(k)?k.replace('/r-','/l-'):null;
function solve3(A,b){const [[a,c,e],[f,g,h],[i,j,k]]=A,D=a*(g*k-h*j)-c*(f*k-h*i)+e*(f*j-g*i);if(!(Math.abs(D)>1e-40))return null;const X=(p,q,r)=>p*(g*k-h*j)-c*(q*k-h*r)+e*(q*j-g*r);return [X(b[0],b[1],b[2])/D,(a*(b[1]*k-h*b[2])-b[0]*(f*k-h*i)+e*(f*b[2]-b[1]*i))/D,(a*(g*b[2]-b[1]*j)-c*(f*b[2]-b[1]*i)+b[0]*(f*j-g*i))/D];}
