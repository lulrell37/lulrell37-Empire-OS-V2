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
  apply(base,W,out,quick){const W1=W,h=this.short(base,W);W=this.wide(this.less(W,h));out.set(base);for(const key in W)this.add(out,key,W[key]);if(h<1)this.squat(base,W,out,h);for(const s of ['m','f']){const m=W[s+':muscle']||0,f=W[s+':fat']||0;if(m>0&&f<0){const e=this.S.get(`${s}:mf-`);if(e)this.put(out,e,Math.min(1.5,m*Math.abs(f)));}}for(const e of ['breast/l','breast/r','buttocks/l','buttocks/r']){const v=k=>W[`${e}-${k}`]||0,z=Math.max(0,v('size')),two=(k,w)=>{const q=z*w>0&&this.S.get(`${e}-${k}`);if(q)this.put(out,q,z*w);};two('round~size',Math.max(0,v('round')));two('firm-~size',Math.max(0,-v('firm')));
    if(W[THIGHS_FOLLOW]>0)for(const k of ['size','thick']){const q=v(k)>0&&this.S.get(`${e}-${k}~leg`);if(q)this.put(out,q,v(k));}}   // the thighs fill out with a bigger ass, when he switches that on
      // round or hanging on a big one: more than the two apart
  this.traps(base,W,out);this.stack(base,W,out,quick,W1,h);return this.press(base,out);}
  // the slope from the neck to the shoulder: full muscle lifted it 18 cm, two flaps standing free behind the head. Thick traps rise about 5 cm, so past TRAP.from the lift there eases off (the rest of the muscle goes on)
  traps(base,W,out){for(const s of ['f','m']){const w=W[s+':muscle']||0;if(w<=TRAP.from)continue;const e=this.end(s+':muscle',1),A=this.slope(base),q=(w-trap(w))*e.k;for(let j=0;j<e.I.length;j++){const i=e.I[j],a=A[i];if(!a)continue;for(let c=0;c<3;c++)out[i*3+c]-=e.V[j*3+c]*q*a;}}return out;}
  slope(base){if(this.A)return this.A;const n=Math.min(13380,base.length/3),A=new Float32Array(Math.max(n,65536));let lo=9,hi=-9;for(let i=0;i<n;i++){lo=Math.min(lo,base[i*3+1]);hi=Math.max(hi,base[i*3+1]);}const H=hi-lo,t=(a,b,v)=>{v=Math.min(1,Math.max(0,(v-a)/(b-a)));return v*v*(3-2*v);};
    for(let i=0;i<n;i++)A[i]=t(.765,.82,(base[i*3+1]-lo)/H)*(1-t(.08,.13,Math.abs(base[i*3])/H));return this.A=A;}
  // weight, muscle and the sizes are sculpted on somebody of usual height: on a very short person as many centimetres of them folded the skin through itself, so there they shrink with the height (not the small amounts of the ready builds)
  less(W,h){if(h>=1)return W;const o={...W};for(const k in W)if(W[k]&&(WIDE.includes(k)||fills(k))){const e=this.end(k,W[k]);if(e)o[k]*=1-(1-h)*step(.17,.45,Math.abs(W[k])/Math.max(1.5,e.lim));}return o;}
  // on short legs what weight and muscle do up and down laid the thigh flat on the knee (a step all round): there it shrinks with the legs too
  squat(base,W,out,h){const H=this.tall(base);for(const s of ['m','f'])for(const q of ['fat','muscle']){const w=W[s+':'+q];if(!(w>0))continue;const e=this.end(s+':'+q,w);if(!e)continue;const c=w*e.k*(1-h*h);for(let j=0;j<e.I.length;j++){const i=e.I[j]*3+1,y=(base[i]-H.lo)/H.h;if(y<.56)out[i]-=e.V[j*3+1]*c*(1-step(.46,.56,y));}}}
  short(base,W){let h=1;for(const s of ['f','m']){const w=W[s+':height'];if(w<0){const e=this.end(s+':height',w);if(e){let a=0,b=0;for(let j=1;j<e.V.length;j+=3){a=Math.min(a,e.V[j]);b=Math.max(b,e.V[j]);}h+=w*(b-a)*e.k/this.tall(base).h;}}}return Math.max(.3,h);}
  // the three that set how wide the shoulders stand carry the whole arm along: together they stop where the widest (or narrowest) one of them does, and a little further
  wide(W){const slim=W[WIDE[0]];if(slim<-SLIM)W={...W,[WIDE[0]]:-ease(-slim,SLIM,.22)};for(const k in FULL)if(W[k]>FULL[k])W={...W,[k]:ease(W[k],FULL[k],.52)};let d=0,p=0,c=0;for(const k of WIDE){const w=W[k];if(!w)continue;const e=this.end(k,w);if(!e)continue;let x=0;for(let j=0;j<e.I.length;j++)x=Math.max(x,Math.abs(e.V[j*3]));x*=e.k*w;d+=x;p+=x**6;c++;}if(c<2)return W;
    const m=Math.cbrt(Math.sqrt(p)),s=Math.abs(d),over=s-m-.01;if(!(over>0))return W;const q=(m+.01+over/(1+over/(d>0?.02:.005)))/s,o={...W};for(const k of WIDE)if(o[k])o[k]*=q;return o;}
  // Several sliders that fill out (or thin) the SAME place never simply add up: weight, muscle, chest, hips and thighs all at the top came to 440 kg, with the shoulders standing up as two flaps
  // behind the neck, a shelf at the hips and ball calves. There the biggest of them counts whole and each other one gives less and less; and weight covers muscle (cover). One slider by itself, and
  // a small sum (every ready build, everybody saved), come out exactly as they were (test-stack.mjs).
  stack(base,W,out,quick,W1=W,h=1){let any=0;const G=new Map(),n=Math.min(13380,out.length/3),put=(g,e,w)=>{if(e&&w){let q=G.get(g);if(!q)G.set(g,q=[]);q.push(e,w);}};
    for(const key in W)if(W[key]&&fills(key))put(part(key),this.end(key,W[key]),Math.abs(W[key]));if(!G.size)return out;const far=new Map();for(const key in W)if(W[key]&&fills(key)){const e=this.end(key,W[key]);if(e)far.set(part(key),Math.max(far.get(part(key))||0,(W1[key]/Math.max(1.5,e.lim))**2));}
    for(const s of ['m','f']){const m=W[s+':muscle']||0,f=W[s+':fat']||0;if(m>0&&f<0)put(s+':muscle',this.S.get(s+':mf-'),Math.min(1.5,-m*f));}
    const {F,U}=this.room(base,n),K=new Float32Array(n),own=new Float32Array(n),all=new Float32Array(n),Q=new Float32Array(n),P=new Float32Array(n),D=new Float32Array(n*3),T=new Float32Array(n*3);
    let rest=0;for(const [g,v] of far)if(!/^(breast|buttocks)\//.test(g))rest+=v;const lone=1-step(0,.6,Math.sqrt(rest));   // is the chest or the backside up by itself, or on a body whose other parts are up too?
    // a big chest on a heavy body rests on the belly: less out to the front and the side, lower (lie)
    for(const [g,L] of G){T.fill(0);for(let j=0;j<L.length;j+=2){const {I,V,k}=L[j],q=L[j+1]*k;for(let a=0;a<I.length;a++){const i=I[a];if(i>=n)break;T[i*3]+=V[a*3]*q;T[i*3+1]+=V[a*3+1]*q;T[i*3+2]+=V[a*3+2]*q;}}
      const go=far.get(g)||0,bump=/^breast\//.test(g)?.45+.55*lone:/^buttocks\//.test(g)?.15+.85*lone:/shoulder|^neck/.test(g)?.6:0,lie=g==='breast/size'?step(.9,2.4,Math.max(W['f:fat']||0,W['m:fat']||0))*step(.02,.22,go):0,s=g.slice(0,2),mus=/^[mf]:muscle$/.test(g),c=mus?cover(W[s+'fat']||0,W[g]):1;if(mus&&W[g]>TRAP.from){const A=this.slope(base),e=1-trap(W[g])/W[g];for(let i=0;i<n;i++)if(A[i])for(let j=0;j<3;j++)T[i*3+j]*=1-A[i]*e;}
      for(let i=0;i<n*3;i+=3){let x=T[i],y=T[i+1],z=T[i+2];if(!x&&!y&&!z)continue;if(lie){const dx=-.55*lie*x,dz=-.4*lie*z,dy=-.38*lie*Math.abs(z)-.3*lie*Math.max(0,y);out[i]+=dx;out[i+1]+=dy;out[i+2]+=dz;x+=dx;y+=dy;z+=dz;}if(c<1){out[i]-=x*(1-c);out[i+1]-=y*(1-c);out[i+2]-=z*(1-c);x*=c;y*=c;z*=c;}const m=x*x+y*y+z*z;const m4=m*m;P[i/3]+=m4*m4*m4*1e12;const l=Math.sqrt(m);all[i/3]+=l;own[i/3]+=l*bump;Q[i/3]+=(1-bump)*go*Math.min(1,4*Math.sqrt(m)/F[i/3]/h);D[i]+=x;D[i+1]+=y;D[i+2]+=z;}}
    for(let i=0;i<n;i++){const x=D[i*3],y=D[i*3+1],z=D[i*3+2],d=Math.hypot(x,y,z);if(d<1e-5)continue;let u=(x*U[i*3]+y*U[i*3+1]+z*U[i*3+2])/d;u=Math.min(1,Math.max(0,u*1.5+.5));const f=h*F[i]*(LESS+(1-LESS)*u*u*(3-2*u)),m=Math.pow(P[i]/1e12,1/12);{const e=step(.33,.85,Q[i])*step(SOFT,SOFT*2,d/f);if(e>0){K[i]=e;any=1;}}let t=Math.min(1,Math.max(0,(m/f-.4)/.6));t=t*t*(3-2*t);const free=FREE*(h*F[i]*(1-t)+Math.min(.2*f,.009+.02*f)*t),over=d-m-free;if(!(over>0))continue;
      const q=(m+free+over/(1+over/(MORE*f)))/d-1;out[i*3]+=x*q;out[i*3+1]+=y*q;out[i*3+2]+=z*q;D[i*3]=x*(1+q);D[i*3+1]=y*(1+q);D[i*3+2]=z*(1+q);}
    // weight alone rolled up into a collar behind the neck from about 1 on: that slope is evened out from there
    const roll=step(1,1.6,Math.max(W1['f:fat']||0,W1['m:fat']||0));if(roll>0){const A=this.slope(base);any=1;for(let i=0;i<n;i++)if(A[i])K[i]=Math.max(K[i],roll*A[i]);}
    // weight on somebody very short ended in a step at the knee (and at the elbow): there it runs on too
    const low=step(0,.12,1-h)*step(.6,1.6,Math.max(W['f:fat']||0,W['m:fat']||0));if(low>0){const H=this.tall(base);any=1;for(let i=0;i<n;i++){const y=(base[i*3+1]-H.lo)/H.h,x=Math.abs(base[i*3])/H.h;K[i]=Math.max(K[i],low*Math.max(step(.17,.23,y)*(1-step(.33,.42,y)),step(.17,.2,x)*(1-step(.27,.31,x))));}}
    if(any&&!quick){for(let i=0;i<n;i++)if(own[i]){const q=1-own[i]/all[i];for(let c=0;c<3;c++)D[i*3+c]*=q;}this.soften(base,out,K,D);}return out;}
  // on a very big (or very thin) body one part's fullness runs on into the next one's (waist into hips into thighs, knee into calf) instead of ending in a step: how far the skin moved is evened out along it, more the further it moved. Nothing of it up to half of one slider's travel
  // (what the chest and backside sliders do by themselves is left out of it: those are meant to stand out. The more the parts around them are up too, the more they run into them)
  soften(base,out,K,D){const near=this.near;if(!near)return;const n=K.length,H=this.tall(base);let G=K;for(let r=0;r<10;r++){const q=G;G=new Float32Array(n);for(let i=0;i<n;i++){let t=0,c=0;for(const w of near[i])if(w<n){t+=q[w];c++;}G[i]=c?Math.max(q[i],t/c)*.5+.5*t/c:q[i];}}
    const L=[];for(let i=0;i<n;i++){const y=(base[i*3+1]-H.lo)/H.h,x=Math.abs(base[i*3])/H.h;G[i]*=.8*step(.03,.07,y)*(1-step(.84,.875,y))*(1-step(.29,.34,x));if(G[i]>.01)L.push(i);}
    const A=D,O=Float32Array.from(D),B=new Float32Array(A);for(let r=0;r<ROUNDS;r++){for(const i of L){let x=0,y=0,z=0,c=0;for(const w of near[i])if(w<n){x+=A[w*3];y+=A[w*3+1];z+=A[w*3+2];c++;}const g=G[i],j=i*3;B[j]=A[j]+g*(x/c-A[j]);B[j+1]=A[j+1]+g*(y/c-A[j+1]);B[j+2]=A[j+2]+g*(z/c-A[j+2]);}for(const i of L){const j=i*3;A[j]=B[j];A[j+1]=B[j+1];A[j+2]=B[j+2];}}
    for(const i of L)for(let c=0;c<3;c++)out[i*3+c]+=A[i*3+c]-O[i*3+c];}
  tall(base){if(this.H0)return this.H0;let lo=9,hi=-9;for(let i=1;i<Math.min(13380*3,base.length);i+=3){lo=Math.min(lo,base[i]);hi=Math.max(hi,base[i]);}return this.H0={lo,h:hi-lo};}
  // how much each place can fill out (what weight, or most of what muscle, gives there at the far end, evened out over the skin around it), and which way is out
  room(base,n){if(this.R&&this.R.F.length===n)return this.R;let F=new Float32Array(n);for(const [key,w] of [['f:fat+',3.5],['m:fat+',3.5],['f:muscle+',2.8],['m:muscle+',2.8]]){const e=this.S.get(key);if(e)for(let j=0;j<e.I.length;j++){const i=e.I[j];if(i<n)F[i]=Math.max(F[i],Math.hypot(e.V[j*3],e.V[j*3+1],e.V[j*3+2])*e.k*w);}}
    if(this.near)for(let r=0;r<12;r++){const q=F.slice();for(let i=0;i<n;i++){let t=0,c=0;for(const w of this.near[i])if(w<n){t+=q[w];c++;}if(c)F[i]=(q[i]+t/c)/2;}}
    const U=new Float32Array(n*3);if(this.tri){const q=[0,0,0];for(let i=0;i<this.tri.length;i+=3){this.normal(base,i,q,0);for(let j=0;j<3;j++){const v=this.tri[i+j]*3;if(v<n*3)for(let c=0;c<3;c++)U[v+c]+=q[c];}}}
    for(let i=0;i<n;i++){F[i]=Math.max(.02,F[i]);const j=i*3,l=Math.hypot(U[j],U[j+1],U[j+2])||1;for(let c=0;c<3;c++)U[j+c]/=l;}const R={F,U};if(this.near)this.R=R;return R;}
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
  pull(W0,i,d,{mirror=true,only=null}={}){const big=c=>Math.max(Math.hypot(...c.p),Math.hypot(...c.n)),W={...W0},far=Math.hypot(...d);const C0=this.at(i).filter(c=>!only||only(c.key));
    const C=(!mirror?C0:C0.filter(c=>{const t=twin(c.key),o=t&&C0.find(q=>q.key===t);return !o||big(c)>big(o)||big(c)===big(o)&&c.key<t;}).map(c=>{const t=twin(c.key),o=t&&C0.find(q=>q.key===t);return o?{key:c.key,p:c.p.map((v,k)=>v+o.p[k]),n:c.n.map((v,k)=>v+o.n[k])}:c;}));if(!C.length||far<1e-9)return W;
    const E=[];for(const c of C){const w=W[c.key]||0,[lo,hi]=this.range(c.key);for(const s of [1,-1]){const v=s>0?(w<0?c.n.map(x=>-x):c.p):(w>0?c.p.map(x=>-x):c.n),u=s>0?hi-w:w-lo,L=Math.hypot(...v),m=this.span(c.key,(w||s)<0?-1:1);if(u<1e-6||L<1e-7||!m)continue;E.push({key:c.key,s,v,u,a:(L/((this.reach.get(c.key+((w||s)<0?'-':'+'))||this.reach.get(c.key)||1)+.02))**.7/(m*m)*(/^(stomach|torso)\//.test(c.key)?.01+.99*Math.max(0,(v[0]*d[0]+v[1]*d[1]+v[2]*d[2])/L/far)**2:1)});}}
    if(!E.length)return W;let top=0;for(const e of E)top=Math.max(top,e.a*(e.v[0]**2+e.v[1]**2+e.v[2]**2));for(const e of E)e.a/=top;const soft=.04;
    const F=y=>{const r=[soft*y[0]-d[0],soft*y[1]-d[1],soft*y[2]-d[2]],A=[[soft,0,0],[0,soft,0],[0,0,soft]];for(const {v,u,a} of E){const g=a*(v[0]*y[0]+v[1]*y[1]+v[2]*y[2]);if(g<=0)continue;const q=Math.min(u,g);for(let b=0;b<3;b++){r[b]+=v[b]*q;if(g<u)for(let c=0;c<3;c++)A[b][c]+=a*v[b]*v[c];}}return[r,A,Math.hypot(...r)];};
    let y=[0,0,0],[r,A,e]=F(y);for(let it=0;it<30&&e>1e-6;it++){const g=solve3(it?A:F(d)[1],r);if(!g)break;let t=1,ok=false;for(let h=0;h<12;h++,t/=2){const z=y.map((v,k)=>v-g[k]*t),N=F(z);if(N[2]<e*(1-1e-4*t)){y=z;[r,A,e]=N;ok=true;break;}}if(!ok)break;}
    for(const {key,s,v,u,a} of E){const g=a*(v[0]*y[0]+v[1]*y[1]+v[2]*y[2]);if(g>0)W[key]=(W[key]||0)+s*Math.min(u,g);}
    if(mirror)for(const key in W){const o=twin(key);if(o&&W[key]!==(W0[key]||0)&&C.some(c=>c.key===key))W[o]=W[key];}this.calm(W0,W,far);for(const key in W)if(Math.abs(W[key])<1e-5)delete W[key];return W;}
  // the furthest any skin goes at one whole step of a slider
  span(key,s){const M=this.M||(this.M=new Map()),q=key+(s<0?'-':'+');let m=M.get(q);if(m===undefined){m=0;const e=this.end(key,s);if(e){for(let j=0;j<e.V.length;j+=3)m=Math.max(m,Math.hypot(e.V[j],e.V[j+1],e.V[j+2]));m*=e.k;}M.set(q,m);}return m;}
  // a tug where a shape hardly gives (sideways on the middle of the belly) would need the whole of it, and throw the flanks out like a plate: no skin anywhere goes more than twice as far as the hand did
  calm(W0,W,far){const K=[];for(const k in W)if(W[k]!==(W0[k]||0))K.push(k);if(!K.length)return W;const n=this.N||(this.N=1+[...this.S.values()].reduce((m,e)=>Math.max(m,e.I[e.I.length-1]||0),0)),D=this.D||(this.D=new Float32Array(n*3));
    const lay=(k,w,g)=>{const e=w&&this.end(k,w);if(!e)return;const q=Math.abs(w)*e.k*g;for(let j=0;j<e.I.length;j++){const i=e.I[j]*3;D[i]+=e.V[j*3]*q;D[i+1]+=e.V[j*3+1]*q;D[i+2]+=e.V[j*3+2]*q;}},most=t=>{D.fill(0);for(const k of K){const a=W0[k]||0;lay(k,a+(W[k]-a)*t,1);lay(k,a,-1);}let m=0;for(let i=0;i<D.length;i+=3)m=Math.max(m,D[i]*D[i]+D[i+1]*D[i+1]+D[i+2]*D[i+2]);return Math.sqrt(m);};
    let t=1,m=most(1);for(let r=0;r<3&&m>far*2;r++){t*=far*2/m;m=most(t);}if(t<1)for(const k of K){const a=W0[k]||0;W[k]=a+(W[k]-a)*t;}return W;}
}
// the sliders that make a place bigger or smaller round (not taller, longer, moved, tilted, and nothing of the face, hands or feet)
// upper body width: past this the chest came down to 48 cm round, the width of a neck; from here on it eases to what a very slim grown person has (about 68 cm, a man 76)
const SLIM=.9,FULL={'m:fat':1.9,'f:fat':3.2},ease=(w,a,r)=>a+r*(w-a)+(1-r)*.25*(1-Math.exp((a-w)/.25));   // FULL: weight past this goes on more slowly, so with everything else at the top too he stays a real very heavy person
const WIDE=['torso/torso-scale-horiz','torso/measure-shoulder-dist','torso/torso-vshape'],fills=k=>!WIDE.includes(k)&&/^([mf]:(fat|muscle)$|(neck|torso|stomach|hip|pelvis|breast|buttocks|thigh|arms|legs)\/)/.test(k)&&!/height|length|-vert|trans|angle|valgus|dist$|navel|waist-line|neck-double|arm-scale|leg-scale/.test(k),part=k=>k.replace(/\/[lr]-/,'/');
const FREE=.3,MORE=.06,SOFT=.35,ROUNDS=30,step=(a,b,v)=>{v=Math.min(1,Math.max(0,(v-a)/(b-a)));return v*v*(3-2*v);},LESS=.3;   // in shares of the room a place has: how much may simply add up, how much more all the rest together can give, and the room the other way, getting thinner
// weight lies over muscle: with much of both, or none of either, the muscle shows less (the shoulders of a full 4 on a full 4 stood up behind the neck). 1 = all of it
const TRAP={from:.7,more:.75},trap=w=>w<=TRAP.from?w:TRAP.from+(w-TRAP.from)/(1+(w-TRAP.from)/TRAP.more);
const cover=(fat,muscle)=>1/(1+COVER*Math.max(0,fat*muscle-.45)),COVER=.25;
export const THIGHS_FOLLOW='ass:thighs-follow';   // 1 = the thighs fill out with the ass (his switch); without it the ass sliders move the ass only
export const twin=k=>/\/l-/.test(k)?k.replace('/l-','/r-'):/\/r-/.test(k)?k.replace('/r-','/l-'):null;
function solve3(A,b){const [[a,c,e],[f,g,h],[i,j,k]]=A,D=a*(g*k-h*j)-c*(f*k-h*i)+e*(f*j-g*i);if(!(Math.abs(D)>1e-40))return null;const X=(p,q,r)=>p*(g*k-h*j)-c*(q*k-h*r)+e*(q*j-g*r);return [X(b[0],b[1],b[2])/D,(a*(b[1]*k-h*b[2])-b[0]*(f*k-h*i)+e*(f*b[2]-b[1]*i))/D,(a*(g*b[2]-b[1]*j)-c*(f*b[2]-b[1]*i)+b[0]*(f*j-g*i))/D];}
