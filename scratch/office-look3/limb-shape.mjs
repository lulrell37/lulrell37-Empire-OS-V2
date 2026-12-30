// The arms and legs of Create-A-Sim, each slider drawn along the whole limb (owner, 2026-12-28: "thigh sliders dont look realistic at all", "no way to make [the arms] flow", "no regular forearm option", "calf only do
// upper portion so ankles are tiny all the time", "study black women ratios"). Before, a slider pumped up one stretch and stopped dead at the joint. Shares are how real people grow from slim to biggest, 656 Black women of
// ANSUR II: thigh +23 cm, just above the knee +13, calf +9.4, ankle +3.1; upper arm +10.7, forearm +5.9, wrist +1.9. Names, both ends and the strength at the fullest point stay as they were.
const ss=(a,b,v)=>{const t=Math.min(1,Math.max(0,(v-a)/(b-a)));return t*t*(3-2*t);};
const curve=K=>{const a=-.4,b=2.4,N=280,at=t=>{if(t<=K[0][0])return K[0][1];for(let i=1;i<K.length;i++)if(t<=K[i][0]){const [p,x]=K[i-1],[q,y]=K[i];return x+(y-x)*(t-p)/(q-p);}return K.at(-1)[1];};let T=Float64Array.from({length:N+1},(_,i)=>at(a+(b-a)*i/N));
  for(let r=0;r<40;r++){const q=T.slice();for(let i=1;i<N;i++)T[i]=(q[i-1]+2*q[i]+q[i+1])/4;}return t=>{const v=Math.min(N-1e-6,Math.max(0,(t-a)/(b-a)*N)),i=v|0;return T[i]+(T[i+1]-T[i])*(v-i);};};
// t: 0 = hip or shoulder joint, 1 = knee or elbow, 2 = ankle or wrist. how(c) = share by side: c = {o: outer, i: inner, f: front, b: back}
const even=()=>1,TOP=(t,c)=>c.o*c.o*ss(-.12,.56,t)+c.i*c.i*ss(.2,.4,t)+c.f*c.f*(.82*ss(.05,.62,t))+c.b*c.b*ss(.15,.46,t);
export const LIMBS=[
  ['leg','thigh/*-size',[[.25,.94],[.45,1],[.62,.9],[.85,.6],[1,.41],[1.38,0]],c=>1-.25*c.i],
  ['leg','legs/*-upperleg-muscle',[[.3,.86],[.42,1],[.6,.9],[.85,.42],[1,.2],[1.2,0]],c=>.62+.38*Math.max(c.f,.8*c.b)-.2*c.i],
  ['leg','legs/*-upperleg-fat',[[.25,.94],[.45,1],[.62,.92],[.85,.64],[1,.44],[1.34,0]],c=>.85+.1*c.i],
  ['leg','thigh/*-inner',[[.2,.7],[.36,1],[.6,.75],[.85,.4],[1,.18],[1.2,0]],c=>c.i**1.2],
  ['leg','thigh/*-outer',[[.1,.8],[.3,1],[.5,.78],[.85,.32],[1.12,0]],c=>c.o**1.2],
  ['leg','thigh/*-front',[[.1,.6],[.42,1],[.65,.8],[.85,.42],[1.08,0]],c=>c.f**1.1],
  ['leg','thigh/*-back',[[.15,.6],[.44,1],[.65,.85],[.88,.45],[1.18,0]],c=>c.b**1.1],
  ['leg','thigh/*-high',[[.25,.94],[.42,1],[.6,.76],[.8,.32],[1.02,0]],c=>1-.2*c.i],
  ['leg','thigh/*-low',[[.2,0],[.45,.42],[.72,1],[.86,.94],[1,.56],[1.16,.2],[1.36,0]],even],
  ['leg','legs/measure-calf-circ',[[.84,0],[1,.17],[1.26,1],[1.4,.98],[1.7,.55],[1.92,.33],[2.02,.2],[2.12,0]],c=>.85+.15*c.b],
  ['leg','legs/*-lowerleg-muscle',[[.88,0],[1,.1],[1.26,1],[1.36,.92],[1.6,.44],[1.85,.2],[2.1,0]],c=>.45+.55*Math.max(c.b,.75*c.i,.6*c.o)],
  ['leg','legs/*-lowerleg-fat',[[.82,0],[1,.22],[1.26,1],[1.5,.95],[1.8,.62],[1.95,.42],[2.03,.25],[2.13,0]],even],
  ['arm','arms/measure-upperarm-circ',[[-.02,0],[.14,.42],[.36,.93],[.58,1],[.84,.68],[1,.38],[1.3,0]],even],
  ['arm','arms/*-upperarm-muscle',[[-.02,0],[.16,.36],[.4,.92],[.58,1],[.8,.55],[1,.22],[1.25,0]],c=>.42+.58*Math.max(c.f,c.b)],
  ['arm','arms/*-upperarm-fat',[[-.06,0],[.14,.55],[.34,.98],[.6,.96],[.86,.64],[1,.4],[1.33,0]],c=>.88+.12*c.b],
  ['arm','arms/*-lowerarm-muscle',[[.74,0],[1,.28],[1.16,.78],[1.3,1],[1.44,.82],[1.66,.42],[1.86,.18],[2.08,0]],c=>.6+.4*Math.max(c.o,c.i)],
  ['arm','arms/*-lowerarm-fat',[[.7,0],[1,.38],[1.16,.78],[1.32,1],[1.52,.88],[1.8,.55],[1.98,.36],[2.2,0]],even],
  ['arm','arms/measure-lowerarm-circ',[[.7,0],[1,.36],[1.16,.8],[1.3,1],[1.46,.88],[1.7,.56],[1.92,.36],[2.02,.28],[2.18,0]],even],   // the plain forearm slider: the whole of it, elbow to wrist
];
export const NEWKEY='arms/measure-lowerarm-circ',FOLD='-fold';
// body = {R rest points, J(name) joint, wi, ww, names, near: neighbours}; all = [[key, Map]] changed in place; keep(key) = nothing. Adds the forearm and the fold under the backside
export function limbShapes(all,{R,J,wi,ww,names},quads,n=13380){const by=new Map(all),near=Array.from({length:n},()=>new Set());for(const q of quads)for(let k=0;k<q.length;k++){const a=q[k],b=q[(k+1)%q.length];if(a<n&&b<n){near[a].add(b);near[b].add(a);}}
  const share=(i,re)=>{let w=0;for(let q=0;q<8;q++)if(re.test(names[wi[i*8+q]]))w+=ww[i*8+q];return w;};
  const at={};for(const e of ['l','r'])for(const [k,B] of [['arm',['upperarm01','lowerarm01','wrist']],['leg',['upperleg01','lowerleg01','foot']]]){const S=e.toUpperCase(),P=B.map(b=>J(b+'.'+S)),re=new RegExp((k==='arm'?'^(upperarm|lowerarm|wrist|metacarpal|finger)':'^(upperleg|lowerleg|foot)')+'.*'+S+'$'),s=e==='l'?1:-1,L=[];
    for(let i=0;i<n;i++){const p=[R[i*3],R[i*3+1],R[i*3+2]];if(p[0]*s<=0)continue;const arm=share(i,/^(upperarm|lowerarm|wrist|metacarpal|finger)/);let m=1;if(k==='arm'){m=ss(.25,.9,share(i,re));if(m<=0)continue;}else if(arm>.05)continue;
      let b=null;for(let g=0;g<2;g++){const A=P[g],Z=P[g+1],d=Z.map((v,c)=>v-A[c]),l2=d.reduce((x,v)=>x+v*v,0);let t=p.reduce((x,v,c)=>x+(v-A[c])*d[c],0)/l2;t=Math.max(g?0:-.4,Math.min(g?1.3:1,t));const v=p.map((q,c)=>q-A[c]-d[c]*t),r=Math.hypot(...v);if(!b||r<b.r-1e-9)b={r,t:g+t,d:d.map(q=>q/Math.sqrt(l2))};}
      if(k==='leg'&&(b.t<-.22))continue;L.push({i,t:b.t,m,s});}
    // the middle of the limb at each height, off the skin itself (the bone runs near the front of the shin and the back of the thigh)
    const N=46,C=Array.from({length:N+1},()=>[0,0,0,0]);for(const q of L){const v=(q.t+.3)/2.6*N;for(let o=-2;o<=2;o++){const j=Math.round(v)+o;if(j<0||j>N)continue;const w=Math.exp(-((v-j)**2)/2),c=C[j];for(let a=0;a<3;a++)c[a]+=R[q.i*3+a]*w;c[3]+=w;}}
    const bone=t=>{const g=t<1?0:1,A=P[g],Z=P[g+1];return A.map((v,c)=>v+(Z[c]-v)*(t-g));};let M=C.map((c,j)=>{const t=j/N*2.6-.3;return c[3]>4&&!(k==='leg'&&t<.3)?c.slice(0,3).map(v=>v/c[3]):null;});const f=M.findIndex(Boolean),z=M.findLastIndex(Boolean);
    M=M.map((c,j)=>{if(c)return c;const q=j<f?f:z,o=bone(q/N*2.6-.3),h=bone(j/N*2.6-.3);return M[q].map((v,a)=>v-o[a]+h[a]);});for(let r=0;r<4;r++)M=M.map((c,j)=>j&&j<N?c.map((v,a)=>(M[j-1][a]+2*v+M[j+1][a])/4):c);
    for(const q of L){const v=Math.min(N-1e-6,Math.max(0,(q.t+.3)/2.6*N)),j=v|0,h=v-j,c=M[j].map((x,a)=>x+(M[j+1][a]-x)*h),B2=P[q.t<1?0:1],E=P[q.t<1?1:2],d=E.map((x,a)=>x-B2[a]),l=Math.hypot(...d);let u=[0,1,2].map(a=>R[q.i*3+a]-c[a]);const g=u.reduce((x,w,a)=>x+w*d[a]/l,0);u=u.map((w,a)=>w-g*d[a]/l);const r=Math.hypot(...u)||1e-6;q.r=r;q.u=u.map(w=>w/r);
      const X=q.u[0]*s,Z=q.u[2];q.c={o:Math.max(0,X),i:Math.max(0,-X),f:Math.max(0,Z),b:Math.max(0,-Z)};}
    // the usual thickness at each height, so thinner takes the same share off all round and never turns the skin inside out
    const G=new Float64Array(47),g=new Float64Array(47);for(const q of L){const j=Math.max(0,Math.min(46,Math.round((q.t+.3)/2.6*46)));G[j]+=q.r;g[j]++;}for(const q of L){const j=Math.max(0,Math.min(46,Math.round((q.t+.3)/2.6*46)));q.mean=G[j]/g[j];}
    at[e+k]=L;}
  // strength of a slider: how much thicker the limb gets all round where it gets thickest
  const ring=(m,L)=>{const S=new Float64Array(30),c=new Float64Array(30);for(const p of L){const j=Math.max(0,Math.min(29,Math.round((p.t+.3)*11)));c[j]++;const d=m.get(p.i);if(d)S[j]+=d[0]*p.u[0]+d[1]*p.u[1]+d[2]*p.u[2];}let t=0;for(let j=0;j<30;j++)if(c[j]>12)t=Math.max(t,Math.abs(S[j]/c[j]));return t;};
  const top=m=>{let t=0;for(const [i,d] of m)if(i<n)t=Math.max(t,Math.hypot(...d));return t;},calm=(o,R0)=>{let A=o;for(let r=0;r<R0;r++){const B=new Map(),S=new Set(A.keys());for(const i of A.keys())for(const j of near[i])S.add(j);for(const i of S){let x=0,y=0,z=0;for(const j of near[i]){const d=A.get(j);if(d){x+=d[0];y+=d[1];z+=d[2];}}const k=near[i].size||1,d=A.get(i)||[0,0,0];B.set(i,[(d[0]+x/k)/2,(d[1]+y/k)/2,(d[2]+z/k)/2]);}A=B;}return A;};
  const put=(key,m)=>{const e=all.find(q=>q[0]===key);if(e)e[1]=m;else all.push([key,m]);};
  for(const [limb,key,K,how] of LIMBS){const f=curve(K),one=!key.includes('*'),was=key===NEWKEY?'arms/measure-upperarm-circ':key;for(const [q,sg] of [['+',1],['-',-1]]){const sides=['l','r'].map(e=>{const o=new Map();for(const p of at[e+limb]){let a=f(p.t)*how(p.c)*p.m;if(limb==='leg'&&p.t<.64&&!key.includes('lower')&&!key.includes('calf'))a*=TOP(p.t,p.c);if(a<.003)continue;const g=sg>0?1:-Math.min(1.35,p.r/p.mean);o.set(p.i,p.u.map(v=>v*a*g));}return calm(o,6);});
      const m=one?new Map([...sides[0],...sides[1]]):null;for(const [e,o] of one?[['',m]]:[['l',sides[0]],['r',sides[1]]]){const k=key.replace('*',e)+q,old=by.get(was.replace('*',e)+q);if(!old)continue;let h;if(/inner|outer|front|back/.test(key))h=top(old)/(top(o)||1);else{const Lm=at[(e||'l')+limb];h=ring(old,Lm)/(ring(o,Lm)||1);}if(key===NEWKEY)h*=.72;if(/-low$/.test(key))h*=1.3;const y=new Map();for(const [i,d] of o){const v=d.map(x=>x*h);if(Math.hypot(...v)>2e-5)y.set(i,v);}put(k,y);}}}
  const nat=e=>new Map([...all.find(a=>a[0]===`thigh/${e}-size+`)[1]].map(([i,d])=>[i,d.map(v=>v*1.35)]));for(const e of ['l','r'])put(`thigh/${e}-natural+`,nat(e));
  // where the backside meets the back of the thigh: + tucks the crease in deeper with the cheek resting over it, - lets one run into the other (ShapeKit.fold evens the skin out there on the finished body, whatever its size)
  for(const e of ['l','r']){const s=e==='l'?1:-1,L=at[e+'leg'],o=new Map(),z=new Map();for(const p of L){const x=R[p.i*3]*s,back=ss(.25,.75,p.c.b);if(!back)continue;const inn=ss(.012,.04,x)*(1-ss(.115,.165,x)),c=p.t-.225-.05*ss(.08,.15,x)*-1,line=Math.exp(-((c/.055)**2)),lip=Math.exp(-(((c+.1)/.075)**2));const a=back*inn;const d=[0,-.006*lip*a,.0075*line*a-.0035*lip*a];if(Math.hypot(...d)>2e-5)o.set(p.i,d);
      }for(const p of L){const x=R[p.i*3]*s;/* the sheet of skin that is laid anew (.05 = in it), and how firmly each spot is held to the tight line */if(p.t>-.21&&p.t<.9&&p.c.b>.1&&x>.002)z.set(p.i,[0,0,(.05+.95*ss(-.2,.02,p.t)*(1-ss(.35,.65,p.t))*ss(.1,.75,p.c.b)*ss(-.01,.015,x))*.001]);}put(`thigh/${e}${FOLD}+`,o);put(`thigh/${e}${FOLD}-`,z);}
  return at;}
