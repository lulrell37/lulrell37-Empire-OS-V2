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
  pulls(key){return !/^asym|:|^(torso|hip|head)\/.*trans|measure-.*(height|length|dist)/.test(key);}
  // which shapes can move point i, and how: [{key,neg,pos}] (metres at the slider's ends)
  at(i){const o=[];const find=e=>{if(!e)return null;let a=0,b=e.I.length-1;while(a<=b){const m=(a+b)>>1,v=e.I[m];if(v===i)return [0,1,2].map(c=>e.V[m*3+c]*e.k);v<i?a=m+1:b=m-1;}return null;};
    for(const key of this.keys){if(!this.pulls(key))continue;const p=find(this.end(key,1)),n=find(this.end(key,-1));if(p||n)o.push({key,p:p||[0,0,0],n:n||[0,0,0]});}return o;}
  // he holds point i and has pulled it by d (metres, the body's own axes) since he took hold: new weights from W0. mirror = the other side does the same.
  // The smallest change that does it, small local shapes before ones that move half the head; stops at the sliders' ends.
  // One answer for every place of the hand, and a near place has a near answer: what each shape gives is its push on the point times one common pull y (found by a few Newton steps), no more than its
  // slider has left. (Solved shape by shape it hopped from one set of shapes to another in the middle of a drag, up to 17 times as far as the hand: that was the hitch, 2026-12-28.)
  pull(W0,i,d,{mirror=true,only=null,base=null,slack=0,go=null}={}){const big=c=>Math.max(Math.hypot(...c.p),Math.hypot(...c.n)),W={...W0},far=Math.hypot(...d);const C0=this.at(i).filter(c=>!only||only(c.key));
    const C=(!mirror?C0:C0.filter(c=>{const t=twin(c.key),o=t&&C0.find(q=>q.key===t);return !o||big(c)>big(o)||big(c)===big(o)&&c.key<t;}).map(c=>{const t=twin(c.key),o=t&&C0.find(q=>q.key===t);return o?{key:c.key,p:c.p.map((v,k)=>v+o.p[k]),n:c.n.map((v,k)=>v+o.n[k])}:c;}));if(!C.length||far<1e-9)return W;
    const E=[];for(const c of C){const w=W[c.key]||0,[lo,hi]=PULL_ENDS[c.key]||this.range(c.key);for(const s of [1,-1]){const v=s>0?(w<0?c.n.map(x=>-x):c.p):(w>0?c.p.map(x=>-x):c.n),u=s>0?hi-w:w-lo,L=Math.hypot(...v),m=this.span(c.key,(w||s)<0?-1:1);if(u<1e-6||L<1e-7||!m)continue;E.push({key:c.key,s,v,u,a:(L/((this.reach.get(c.key+((w||s)<0?'-':'+'))||this.reach.get(c.key)||1)+.02))**.7/(m*m)*(/^(stomach|torso)\//.test(c.key)?.01+.99*Math.max(0,(v[0]*d[0]+v[1]*d[1]+v[2]*d[2])/L/far)**2:1)});}}
    if(!E.length)return W;let top=0;for(const e of E)top=Math.max(top,e.a*(e.v[0]**2+e.v[1]**2+e.v[2]**2));for(const e of E)e.a/=top;const soft=.04;
    const F=y=>{const r=[soft*y[0]-d[0],soft*y[1]-d[1],soft*y[2]-d[2]],A=[[soft,0,0],[0,soft,0],[0,0,soft]];for(const {v,u,a} of E){const g=a*(v[0]*y[0]+v[1]*y[1]+v[2]*y[2]);if(g<=0)continue;const q=Math.min(u,g);for(let b=0;b<3;b++){r[b]+=v[b]*q;if(g<u)for(let c=0;c<3;c++)A[b][c]+=a*v[b]*v[c];}}return[r,A,Math.hypot(...r)];};
    let y=[0,0,0],[r,A,e]=F(y);for(let it=0;it<30&&e>1e-6;it++){const g=solve3(it?A:F(d)[1],r);if(!g)break;let t=1,ok=false;for(let h=0;h<12;h++,t/=2){const z=y.map((v,k)=>v-g[k]*t),N=F(z);if(N[2]<e*(1-1e-4*t)){y=z;[r,A,e]=N;ok=true;break;}}if(!ok)break;}
    for(const {key,s,v,u,a} of E){const g=a*(v[0]*y[0]+v[1]*y[1]+v[2]*y[2]);if(g>0)W[key]=(W[key]||0)+s*Math.min(u,g);}
    if(mirror)for(const key in W){const o=twin(key);if(o&&W[key]!==(W0[key]||0)&&C.some(c=>c.key===key))W[o]=W[key];}this.calm(W0,W,far);if(base&&this.tri)this.whole(W0,W,base,slack,go);for(const key in W)if(Math.abs(W[key])<1e-5)delete W[key];return W;}
  // he can pull until skin would start to turn over itself, and there it stops: past that the mending of folds (unfold) would throw it about, and take long over it
  // (go = how much of the pull was let through the frame before: that share only ever slides, it never leaps, though the skin may be free again a hair further on)
  whole(W0,W,base,slack,go){const n=base.length/3,P=this.P0&&this.P0.length===n*3?this.P0:(this.P0=new Float32Array(n*3)),K=[];for(const k in W)if(W[k]!==(W0[k]||0))K.push([k,W0[k]||0,W[k]-(W0[k]||0)]);if(!K.length)return W;const at=t=>{const X={...W};for(const [k,a,d] of K)X[k]=a+d*t;return this.folded(this.apply(base,X,P)).length;};
    if(this.W0!==W0){this.W0=W0;this.f0=at(0);}const most=this.f0+slack;const was=go?go.t:undefined;let a=0,b=1,r=0;if(at(1)<=most)a=1;else{if(was!==undefined){const hi=Math.min(1,was+.05),lo=Math.max(0,was-.08);if(at(hi)<=most){a=b=hi;}else{b=hi;a=lo;}r=4;}for(;r<8&&a<b;r++){const t=(a+b)/2;at(t)<=most?a=t:b=t;}}
    if(go){const w=was??a,t=Math.max(w-.08,Math.min(w+.05,a));go.more=t!==a;a=go.t=t;}if(a<1)for(const [k,w,d] of K)W[k]=w+d*a;return W;}
  // the furthest any skin goes at one whole step of a slider
  span(key,s){const M=this.M||(this.M=new Map()),q=key+(s<0?'-':'+');let m=M.get(q);if(m===undefined){m=0;const e=this.end(key,s);if(e){for(let j=0;j<e.V.length;j+=3)m=Math.max(m,Math.hypot(e.V[j],e.V[j+1],e.V[j+2]));m*=e.k;}M.set(q,m);}return m;}
  // a tug where a shape hardly gives (sideways on the middle of the belly) would need the whole of it, and throw the flanks out like a plate: no skin anywhere goes more than twice as far as the hand did
  calm(W0,W,far){const K=[];for(const k in W)if(W[k]!==(W0[k]||0))K.push(k);if(!K.length)return W;const n=this.N||(this.N=1+[...this.S.values()].reduce((m,e)=>Math.max(m,e.I[e.I.length-1]||0),0)),D=this.D||(this.D=new Float32Array(n*3));
    const lay=(k,w,g)=>{const e=w&&this.end(k,w);if(!e)return;const q=Math.abs(w)*e.k*g;for(let j=0;j<e.I.length;j++){const i=e.I[j]*3;D[i]+=e.V[j*3]*q;D[i+1]+=e.V[j*3+1]*q;D[i+2]+=e.V[j*3+2]*q;}},most=t=>{D.fill(0);for(const k of K){const a=W0[k]||0;lay(k,a+(W[k]-a)*t,1);lay(k,a,-1);}let m=0;for(let i=0;i<D.length;i+=3)m=Math.max(m,D[i]*D[i]+D[i+1]*D[i+1]+D[i+2]*D[i+2]);return Math.sqrt(m);};
    let t=1,m=most(1);for(let r=0;r<3&&m>far*2;r++){t*=far*2/m;m=most(t);}if(t<1)for(const k of K){const a=W0[k]||0;W[k]=a+(W[k]-a)*t;}return W;}
}
// how far a pull by hand takes a shape whose far end is only for the slider: a tug sideways on the belly used the last of these to get there and left a round hollow in it. The shapes of the waist also answer only to a pull that goes their way, never against it to make up for one another
const PULL_ENDS={'stomach/stomach-pregnant':[-1.4,2.25],'stomach/stomach-tone':[-1.5,1.5],'stomach/belly-width':[-1.5,1.5],'torso/torso-width':[-1.6,2]};
export const THIGHS_FOLLOW='ass:thighs-follow';   // 1 = the thighs fill out with the ass (his switch); without it the ass sliders move the ass only
export const twin=k=>/\/l-/.test(k)?k.replace('/l-','/r-'):/\/r-/.test(k)?k.replace('/r-','/l-'):null;
function solve3(A,b){const [[a,c,e],[f,g,h],[i,j,k]]=A,D=a*(g*k-h*j)-c*(f*k-h*i)+e*(f*j-g*i);if(!(Math.abs(D)>1e-40))return null;const X=(p,q,r)=>p*(g*k-h*j)-c*(q*k-h*r)+e*(q*j-g*r);return [X(b[0],b[1],b[2])/D,(a*(b[1]*k-h*b[2])-b[0]*(f*k-h*i)+e*(f*b[2]-b[1]*i))/D,(a*(g*b[2]-b[1]*j)-c*(f*b[2]-b[1]*i)+b[0]*(f*j-g*i))/D];}
