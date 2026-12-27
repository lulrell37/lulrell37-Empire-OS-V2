// Clothes that fit every body (owner, 2026-12-27: "The clothes need to fit all body types correctly"). Pushing each point of cloth by its own nearest bit of skin tore and rippled it on any body
// but the one it was made for. Here a body gets one smooth outer form (its skin with the hollows bridged, the way cloth spans them), slid along itself so that what was level stays level; a garment
// is bound once to the form of the plain body it was made on, and laid on another body's form at the same distance. Sums only, no three.js (fit-check.mjs runs it in node).
// Steps are written as generators, so a body can be dressed while the game runs (human.js slow()).
import {NB,all} from './humanMesh.js';
const cl=(v,a,b)=>v<a?a:v>b?b:v,sm=(a,b,v)=>{v=cl((v-a)/(b-a),0,1);return v*v*(3-2*v);};
export const BOTTOM=/pant|jean|short|skirt$|legging/;

// what never changes for one base body
export function* baseG(H){if(H._cloth)return H._cloth;const S=H.A.rest,{wi,ww}=H.A,part=H.B.map(b=>/clavicle|shoulder/i.test(b.n)?0:/upperarm|lowerarm/i.test(b.n)?1:/wrist|hand|finger|metacarpal/i.test(b.n)?2:/neck|head|jaw|eye|tongue|levator|oculi|oris|risorius|temporalis|special/i.test(b.n)?3:/foot|toe/i.test(b.n)?4:0);
  const ring=Array.from({length:NB},()=>new Set()),T=H.tri;for(let i=0;i<T.length;i+=3){if(T[i]>=NB||T[i+1]>=NB||T[i+2]>=NB)continue;for(let k=0;k<3;k++){ring[T[i+k]].add(T[i+(k+1)%3]).add(T[i+(k+2)%3]);}}yield;
  const at=Array.from({length:NB},()=>[]);for(let i=0;i<T.length;i+=3)if(T[i]<NB&&T[i+1]<NB&&T[i+2]<NB)for(let k=0;k<3;k++)at[T[i+k]].push(i);yield;
  const arm=new Float32Array(NB),still=new Float32Array(NB);for(let i=0;i<NB;i++)for(let k=0;k<8;k++){const w=ww[i*8+k],p=part[wi[i*8+k]];if(p===1||p===2)arm[i]+=w;if(p>=2)still[i]+=w;}
  const j=n=>H.mean(S,H.B[H.name[n]].h),hip=j('upperleg01.L')[1],sho=j('upperarm01.L')[1],ank=j('foot.L')[1];let crotch=1e9;for(let i=0;i<NB;i++)if(Math.abs(S[i*3])<.004&&S[i*3+1]>hip-.25&&S[i*3+1]<hip+.05)crotch=Math.min(crotch,S[i*3+1]);
  const C={H,S,T,ring:ring.map(s=>Int32Array.from(s)),at,arm,still,hip,sho,ank,crotch,waist:hip+(sho-hip)*.37,binds:new Map()};
  // how much a point keeps its height: trunk and legs do, arms, feet and the slope of the shoulders do not
  C.lev=new Float32Array(NB);for(let i=0;i<NB;i++){const y=S[i*3+1];C.lev[i]=(1-sm(.05,.4,arm[i]))*(1-sm(sho-.13+.09*(1-sm(.07,.12,Math.abs(S[i*3]))),sho-.05+.11*(1-sm(.07,.12,Math.abs(S[i*3]))),y))*sm(ank,ank+.05,y);}
  // where cloth spans the deepest hollows: between the two sides of the backside and of the chest, and under it
  C.span=[];C.trunk=[];for(let i=0;i<NB;i++){const x=Math.abs(S[i*3]),y=S[i*3+1],z=S[i*3+2];if(arm[i]>.3||still[i]>.05||y<crotch-.05||y>sho)continue;C.trunk.push(i);if(y<hip+.17&&z<-.01&&x<.12||y>sho-.30&&z>.01&&x<.15)C.span.push(i);}
  const F=yield* formG(C,S);C.E=F.E;C.N=F.N;return H._cloth=C;}

// the outer form: skin with its hollows bridged
function* formG(C,X){const {H,ring,still}=C,N=H.normals(X,0),E=new Float32Array(NB*3),Q=new Float32Array(NB*3);E.set(X.subarray(0,NB*3));const mv=new Float32Array(NB);for(let i=0;i<NB;i++)mv[i]=.75*(1-sm(.1,.6,still[i]));
  const go=[];for(let i=0;i<NB;i++)if(mv[i])go.push(i);
  for(let r=0;r<200;r++){if(r%5===4)yield;const l=r<44?go:r<84?C.trunk:C.span;for(const i of l){const m=mv[i],i3=i*3;if(!m){Q[i3]=E[i3];Q[i3+1]=E[i3+1];Q[i3+2]=E[i3+2];continue;}const a=ring[i];let x=0,y=0,z=0;for(const j of a){x+=E[j*3];y+=E[j*3+1];z+=E[j*3+2];}const n=a.length||1;
      x=E[i3]+(x/n-E[i3])*m-X[i3];y=E[i3+1]+(y/n-E[i3+1])*m-X[i3+1];z=E[i3+2]+(z/n-E[i3+2])*m-X[i3+2];const d=x*N[i3]+y*N[i3+1]+z*N[i3+2],h=cl(d,0,.06),t=sm(0,.005,h);
      Q[i3]=X[i3]+N[i3]*h+(x-N[i3]*d)*t;Q[i3+1]=X[i3+1]+N[i3+1]*h+(y-N[i3+1]*d)*t;Q[i3+2]=X[i3+2]+N[i3+2]*h+(z-N[i3+2]*d)*t;}for(const i of l){E[i*3]=Q[i*3];E[i*3+1]=Q[i*3+1];E[i*3+2]=Q[i*3+2];}}
  yield;const M=H.normals(E,0).slice(0,NB*3);evenN(C,M,5);return{E,N:M,skinN:N};}
function evenN(C,M,rounds){const Q=new Float32Array(NB*3);for(let r=0;r<rounds;r++){for(let i=0;i<NB;i++){let x=M[i*3],y=M[i*3+1],z=M[i*3+2];for(const j of C.ring[i]){x+=M[j*3]*.5;y+=M[j*3+1]*.5;z+=M[j*3+2]*.5;}const l=Math.hypot(x,y,z)||1;Q[i*3]=x/l;Q[i*3+1]=y/l;Q[i*3+2]=z/l;}M.set(Q);}}

// nearest point on the faces round vertex v (and its neighbours) of form E to (x,y,z) -> [d2, a,b,c, u,v,w]
const _o=new Float64Array(7);
function onFaces(C,E,v,x,y,z){const T=C.T;_o[0]=1e9;for(const f of C.at[v])near3(E,T[f],T[f+1],T[f+2],x,y,z);return _o;}
function near3(E,ia,ib,ic,x,y,z){const a=ia*3,b=ib*3,c=ic*3,abx=E[b]-E[a],aby=E[b+1]-E[a+1],abz=E[b+2]-E[a+2],acx=E[c]-E[a],acy=E[c+1]-E[a+1],acz=E[c+2]-E[a+2],px=x-E[a],py=y-E[a+1],pz=z-E[a+2];
  const d1=abx*px+aby*py+abz*pz,d2=acx*px+acy*py+acz*pz,aa=abx*abx+aby*aby+abz*abz,bb=acx*acx+acy*acy+acz*acz,ab=abx*acx+aby*acy+abz*acz,D=aa*bb-ab*ab;let u=0,w=0;if(D>1e-16){u=(bb*d1-ab*d2)/D;w=(aa*d2-ab*d1)/D;}
  if(D<=1e-16||u<0||w<0||u+w>1){let best=1e9,bu=0,bw=0;const tr=(p,q)=>{const X=px-abx*p-acx*q,Y=py-aby*p-acy*q,Z=pz-abz*p-acz*q,d=X*X+Y*Y+Z*Z;if(d<best){best=d;bu=p;bw=q;}};tr(cl(d1/(aa||1),0,1),0);tr(0,cl(d2/(bb||1),0,1));const ex=acx-abx,ey=acy-aby,ez=acz-abz,s=cl(((px-abx)*ex+(py-aby)*ey+(pz-abz)*ez)/((ex*ex+ey*ey+ez*ez)||1),0,1);tr(1-s,s);u=bu;w=bw;}
  const X=px-abx*u-acx*w,Y=py-aby*u-acy*w,Z=pz-abz*u-acz*w,d=X*X+Y*Y+Z*Z;if(d<_o[0]){_o[0]=d;_o[1]=ia;_o[2]=ib;_o[3]=ic;_o[4]=1-u-w;_o[5]=u;_o[6]=w;}}
function walk(C,E,v,x,y,z){let m=(E[v*3]-x)**2+(E[v*3+1]-y)**2+(E[v*3+2]-z)**2;for(let go=0;go<60;go++){let b=-1;for(const j of C.ring[v]){const d=(E[j*3]-x)**2+(E[j*3+1]-y)**2+(E[j*3+2]-z)**2;if(d<m){m=d;b=j;}}if(b<0)break;v=b;}return v;}

// this body's form, with the points of the plain body slid along it to where they belong: a waistband stays level, however far the seat or the belly stands out
export function* bodyG(H,X){const C=yield* baseG(H);const {S,lev,ring}=C,F=yield* formG(C,X),E=F.E,Z=E.slice();
  // the height each level of the plain body came to on this one
  const n=120,y0=C.ank-.02,dy=(C.sho-y0)/n,a=new Float64Array(n+1),b=new Float64Array(n+1);for(let i=0;i<NB;i++){const w=lev[i];if(w<.5)continue;const k=(S[i*3+1]-y0)/dy;if(k<0||k>n)continue;const q=k|0,u=k-q;a[q]+=X[i*3+1]*(1-u);b[q]+=1-u;if(q<n){a[q+1]+=X[i*3+1]*u;b[q+1]+=u;}}
  const L=new Float64Array(n+1);for(let k=0;k<=n;k++)L[k]=b[k]?a[k]/b[k]-(y0+k*dy):NaN;for(let k=1;k<=n;k++)if(isNaN(L[k]))L[k]=L[k-1];for(let k=n-1;k>=0;k--)if(isNaN(L[k]))L[k]=L[k+1];for(let r=0;r<14;r++){const q=L.slice();for(let k=0;k<=n;k++)L[k]=(q[Math.max(0,k-1)]+2*q[k]+q[Math.min(n,k+1)])/4;}
  const high=y=>{const k=cl((y-y0)/dy,0,n-1e-6),q=k|0;return y+L[q]+(L[q+1]-L[q])*(k-q);};yield;
  const at=new Int32Array(NB),D=new Float32Array(NB*3),Q=new Float32Array(NB*3);for(let i=0;i<NB;i++)at[i]=i;
  for(let r=0;r<16;r++){yield;for(let i=0;i<NB;i++){const i3=i*3;D[i3]=Z[i3]-E[i3];D[i3+1]=Z[i3+1]-E[i3+1];D[i3+2]=Z[i3+2]-E[i3+2];if(!lev[i])continue;const v=at[i]*3,nx=F.N[v],ny=F.N[v+1],nz=F.N[v+2],uu=1-ny*ny,w=lev[i]*sm(.06,.35,uu);if(!w)continue;const s=cl((high(S[i3+1])-Z[i3+1])/uu,-.02,.02)*w;D[i3]-=ny*nx*s;D[i3+1]+=uu*s;D[i3+2]-=ny*nz*s;}
    const e=r<13?.45:0;if(e){for(let i=0;i<NB;i++){const i3=i*3,g=ring[i];let x=0,y=0,z=0;for(const j of g){x+=D[j*3];y+=D[j*3+1];z+=D[j*3+2];}const m=g.length||1;Q[i3]=D[i3]+(x/m-D[i3])*e;Q[i3+1]=D[i3+1]+(y/m-D[i3+1])*e;Q[i3+2]=D[i3+2]+(z/m-D[i3+2])*e;}D.set(Q);}
    for(let i=0;i<NB;i++){const i3=i*3,x=E[i3]+D[i3],y=E[i3+1]+D[i3+1],z=E[i3+2]+D[i3+2];if(D[i3]*D[i3]+D[i3+1]*D[i3+1]+D[i3+2]*D[i3+2]<1e-10){Z[i3]=E[i3];Z[i3+1]=E[i3+1];Z[i3+2]=E[i3+2];at[i]=i;continue;}const v=at[i]=walk(C,E,at[i],x,y,z),o=onFaces(C,E,v,x,y,z);for(let k=0;k<3;k++)Z[i3+k]=E[o[1]*3+k]*o[4]+E[o[2]*3+k]*o[5]+E[o[3]*3+k]*o[6];}}
  yield;const N=H.normals(Z,0).slice(0,NB*3);evenN(C,N,5);
  // the other way about: which place of the plain body each bit of this skin has under it now (for what is hidden, and where a cut goes)
  const from=new Int32Array(NB),R=new Float32Array(NB*3);for(let i=0;i<NB;i++){const x=E[i*3],y=E[i*3+1],z=E[i*3+2],v=from[i]=walk(C,Z,i,x,y,z),o=onFaces(C,Z,v,x,y,z);for(let k=0;k<3;k++)R[i*3+k]=S[o[1]*3+k]*o[4]+S[o[2]*3+k]*o[5]+S[o[3]*3+k]*o[6];}
  return{C,X,E,Z,N,skinN:F.skinN,from,R};}

// a garment on the plain body: where each point sits on the form, how far off it, and what skin it covers. Once a garment, a sex.
export function* bindG(H,id,w,kind){const C=yield* baseG(H),K=id+kind;if(C.binds.has(K))return C.binds.get(K);const {S,E,N,ring}=C,P=H.wear(w,S),n=P.length/3,c=.03,G=new Map(),kk=(a,b,d)=>a*4194304+b*2048+d,f=v=>Math.floor(v/c)+512;for(let i=0;i<NB;i++){const k=kk(f(E[i*3]),f(E[i*3+1]),f(E[i*3+2]));let a=G.get(k);if(!a)G.set(k,a=[]);a.push(i);}yield;
  const nearest=(x,y,z,far=.36)=>{let m=1e9,o=-1;const a=f(x),b=f(y),d=f(z);for(let r=0;r<=Math.ceil(far/c);r++){if(o>=0&&(r-1)*c>Math.sqrt(m))break;for(let i=-r;i<=r;i++)for(let j=-r;j<=r;j++)for(let k=-r;k<=r;k++){if(Math.max(Math.abs(i),Math.abs(j),Math.abs(k))!==r)continue;const l=G.get(kk(a+i,b+j,d+k));if(l)for(const v of l){const q=(E[v*3]-x)**2+(E[v*3+1]-y)**2+(E[v*3+2]-z)**2;if(q<m){m=q;o=v;}}}}return o;};
  const A=yield* ringOf(w.T,w.S,n),I=new Int32Array(n*3),B=new Float32Array(n*3),h=new Float32Array(n),off=new Float32Array(n*3),far=new Float32Array(n);
  const put=(i,keep)=>{const x=P[i*3],y=P[i*3+1],z=P[i*3+2],v=nearest(x,y,z);const o=onFaces(C,E,v<0?0:v,x,y,z);let q=[0,0,0],m=[0,0,0];for(let k=0;k<3;k++){I[i*3+k]=o[1+k];B[i*3+k]=o[4+k];}for(let k=0;k<3;k++)for(let j=0;j<3;j++){q[k]+=E[I[i*3+j]*3+k]*B[i*3+j];m[k]+=N[I[i*3+j]*3+k]*B[i*3+j];}const l=Math.hypot(...m)||1,r=[x-q[0],y-q[1],z-q[2]];const d=(r[0]*m[0]+r[1]*m[1]+r[2]*m[2])/l;if(keep===undefined){h[i]=d;for(let k=0;k<3;k++)off[i*3+k]=r[k]-m[k]/l*d;far[i]=sm(.045,.10,Math.hypot(...r));}else for(let k=0;k<3;k++)P[i*3+k]=q[k]+m[k]/l*h[i]+off[i*3+k];};
  for(let i=0;i<n;i++){if(i%150===149)yield;put(i);}
  // trousers and skirts come up to one height all the way round, the back as high as the front, and hold on there
  const top=C.hip+(C.sho-C.hip)*.235;/* where a waistband sits */
  if(kind==='bottom'){const m=24,hi=new Float32Array(m).fill(-9),ang=i=>{const a=(Math.atan2(P[i*3],P[i*3+2])/Math.PI+1)/2*m;return a;};for(let i=0;i<n;i++){const a=Math.floor(ang(i))%m;hi[a]=Math.max(hi[a],P[i*3+1]);}for(let k=0;k<m;k++)if(hi[k]<0)hi[k]=Math.max(hi[(k+1)%m],hi[(k+m-1)%m]);for(let r=0;r<2;r++){const q=hi.slice();for(let k=0;k<m;k++)hi[k]=(q[(k+m-1)%m]+2*q[k]+q[(k+1)%m])/4;}
    const lo=C.crotch+.02;for(let i=0;i<n;i++){const a=ang(i),k=Math.floor(a)%m,u=a-Math.floor(a),e=Math.abs(a-Math.floor(a)-.5),t=hi[k]*(1-Math.abs(u-.5))+hi[(k+(u>.5?1:m-1))%m]*Math.abs(u-.5);void e;const q=cl((P[i*3+1]-lo)/(t-lo),0,1.1),want=top+.012*Math.cos((a/m*2-1)*Math.PI)*-1;P[i*3+1]+=(want-t)*q*q;}
    for(let i=0;i<n;i++){if(i%150===149)yield;if(far[i]<.5){const s=sm(top-.20,top-.14,P[i*3+1]);h[i]=h[i]+(Math.min(h[i],.006)-h[i])*s;for(let k=0;k<3;k++)off[i*3+k]*=1-s;put(i,1);put(i);}}}
  // a top that ends just at the waistband comes down over it, or it would show a strip of skin
  if(kind==='top'){let y0=9;for(let i=0;i<n;i++)if(C.arm[I[i*3]]<.4)y0=Math.min(y0,P[i*3+1]);const d=y0-(top-.055);if(d>0&&d<.085){for(let i=0;i<n;i++){const q=1-sm(y0,y0+.26,P[i*3+1]);if(q>0&&C.arm[I[i*3]]<.4&&far[i]<.5){P[i*3+1]-=d*q;put(i,1);put(i);}}}}
  const over=new Float32Array(n);
  // a top lies over what is worn below it
  if(kind==='top')for(let i=0;i<n;i++){const s=(1-sm(top-.005,top+.05,P[i*3+1]))*(1-far[i])*(1-sm(.2,.5,C.arm[I[i*3]]));if(s){h[i]+=Math.max(0,.0155-h[i])*s;over[i]=s;}}
  // loose cloth (a skirt, a wide sleeve) has no skin of its own: it goes with a wide average of the body near it
  const some=[];for(let i=0;i<NB;i+=9)if(C.still[i]<.5)some.push(i);const wide=[];for(let i=0;i<n;i++){if(i%60===59)yield;if(!far[i]){wide.push(null);continue;}const x=P[i*3],y=P[i*3+1],z=P[i*3+2],l=[];let m=9;for(const v of some){const d=Math.hypot(S[v*3]-x,S[v*3+1]-y,S[v*3+2]-z);m=Math.min(m,d);l.push([v,d]);}const o=l.map(([v,d])=>[v,Math.exp(-(d-m)/(m*.3+.012))]).sort((a,b)=>b[1]-a[1]).slice(0,20),s=o.reduce((a,b)=>a+b[1],0);wide.push(o.map(([v,q])=>[v,q/s]));}
  // a skirt: cloth that closes in front of the space between the legs
  let gap=0;for(let i=0;i<n;i++)if(P[i*3]>=0&&P[i*3+1]<C.crotch-.09)for(const j of A[i])if(P[j*3]<0&&P[j*3+1]<C.crotch-.09)gap++;const skirt=gap>3;
  yield;// what it covers: every bit of the form with cloth over it, drawn in from the edges so skin still shows under a hem
  const on=new Uint8Array(NB),q=[0,0,0],s=(a,b,d,u,v)=>{for(let k=0;k<3;k++)q[k]=P[a*3+k]*(1-u-v)+P[b*3+k]*u+P[d*3+k]*v;const st=[I[a*3],I[b*3],I[d*3]][u>.5?1:v>.5?2:0],t=walk(C,E,st,...q);if((E[t*3]-q[0])**2+(E[t*3+1]-q[1])**2+(E[t*3+2]-q[2])**2<.0036)on[t]=1;};
  for(let i=0;i<w.T.length;i+=3){if(i%900===0)yield;const a=w.S[w.T[i]],b=w.S[w.T[i+1]],d=w.S[w.T[i+2]];if(a===b||b===d||a===d)continue;const m=Math.max(Math.hypot(P[a*3]-P[b*3],P[a*3+1]-P[b*3+1],P[a*3+2]-P[b*3+2]),Math.hypot(P[a*3]-P[d*3],P[a*3+1]-P[d*3+1],P[a*3+2]-P[d*3+2]),Math.hypot(P[d*3]-P[b*3],P[d*3+1]-P[b*3+1],P[d*3+2]-P[b*3+2])),k=Math.min(14,Math.ceil(m/.005));for(let u=0;u<=k;u++)for(let v=0;v<=k-u;v++)s(a,b,d,u/k,v/k);}
  // small gaps between the samples are closed, then two rows of skin are kept along every edge
  let cov=on;for(const grow of [1,1,0,0,0,0]){const o=cov.slice();for(let i=0;i<NB;i++){if(grow?cov[i]:!cov[i])continue;for(const j of ring[i])if(!!cov[j]===!!grow){o[i]=grow;break;}}cov=o;}
  const D=[];for(let i=0;i<NB;i++)if(cov[i])D.push(i);
  // it bends as the skin under it does; loose cloth as its maker had it
  const WI=new Uint16Array(n*6),WK=new Float32Array(n*6);for(let i=0;i<n;i++)for(let k=0;k<3;k++){WI[i*6+k]=I[i*3+k];WK[i*6+k]=B[i*3+k]*(1-far[i]);WI[i*6+3+k]=w.I[i*3+k];WK[i*6+3+k]=Math.max(0,w.W[i*3+k])*far[i];}
  const K0={id,kind,n,over,P,A,I,B,h,off,far,wide,skirt,D:Uint16Array.from(D),WI,WK};C.binds.set(K,K0);return K0;}
function* ringOf(T,S,n){const o=Array.from({length:n},()=>new Set());for(let i=0;i<T.length;i+=3){if(i%6000===0)yield;const t=[S[T[i]],S[T[i+1]],S[T[i+2]]];for(let k=0;k<3;k++)if(t[k]!==t[(k+1)%3])o[t[k]].add(t[(k+1)%3]),o[t[(k+1)%3]].add(t[k]);}return o.map(v=>Int32Array.from(v));}

// the garment on this body
export function* layG(K,Y,o={}){const {C,X,Z,N,skinN}=Y,{n,I,B,h,off,far,wide,A}=K,E0=C.E,P=new Float32Array(n*3);
  for(let i=0;i<n;i++){let x=0,y=0,z=0,a=0,b=0,c=0;for(let j=0;j<3;j++){const v=I[i*3+j]*3,w=B[i*3+j];x+=Z[v]*w;y+=Z[v+1]*w;z+=Z[v+2]*w;a+=N[v]*w;b+=N[v+1]*w;c+=N[v+2]*w;}const l=Math.hypot(a,b,c)||1;P[i*3]=x+a/l*h[i]+off[i*3];P[i*3+1]=y+b/l*h[i]+off[i*3+1];P[i*3+2]=z+c/l*h[i]+off[i*3+2];
    const f=far[i];if(f){let dx=0,dy=0,dz=0;for(const [v,w] of wide[i]){dx+=(Z[v*3]-E0[v*3])*w;dy+=(Z[v*3+1]-E0[v*3+1])*w;dz+=(Z[v*3+2]-E0[v*3+2])*w;}P[i*3]+=(K.P[i*3]+dx-P[i*3])*f;P[i*3+1]+=(K.P[i*3+1]+dy-P[i*3+1])*f;P[i*3+2]+=(K.P[i*3+2]+dz-P[i*3+2])*f;}}
  yield;if(K.skirt)hang(K,Y,P);
  // never through the skin: whatever still is comes out, and its neighbours with it, so nothing dents
  const at=new Int32Array(n);for(let i=0;i<n;i++){let b=0;for(let k=1;k<3;k++)if(B[i*3+k]>B[i*3+b])b=k;at[i]=I[i*3+b];}const U=new Float32Array(n*3),V=new Float32Array(n*3);
  for(let r=0;r<4;r++){yield;let any=0;U.fill(0);for(let i=0;i<n;i++){const x=P[i*3],y=P[i*3+1],z=P[i*3+2],v=at[i]=walk(C,X,at[i],x,y,z),d=(x-X[v*3])*skinN[v*3]+(y-X[v*3+1])*skinN[v*3+1]+(z-X[v*3+2])*skinN[v*3+2],g=.0045+.0085*K.over[i];if(d<g&&d>-.12){any=1;for(let k=0;k<3;k++)U[i*3+k]=skinN[v*3+k]*(g-d);}}if(!any)break;
    V.set(U);if(r<3)for(let q=0;q<3;q++){const W=V.slice();for(let i=0;i<n;i++){const a=A[i];if(!a.length)continue;for(let k=0;k<3;k++){let m=0;for(const j of a)m+=W[j*3+k];m/=a.length;const u=U[i*3+k];V[i*3+k]=Math.abs(u)>Math.abs(m)?u:m*.9;}}}for(let i=0;i<n*3;i++)P[i]+=V[i];}
  K.at=at;return P;}
// a skirt falls from the widest place above it; it never tucks back in under the seat or the belly
function hang(K,Y,P){const C=Y.C,{n}=K,m=32,rows=60,y1=C.hip+.10;let y0=9;for(let i=0;i<n;i++)y0=Math.min(y0,K.P[i*3+1]);const dy=(y1-y0)/rows;if(dy<=0)return;const G=new Float32Array((rows+1)*m),R=i=>Math.hypot(P[i*3],P[i*3+2])-Math.hypot(K.P[i*3],K.P[i*3+2]),pos=i=>[cl((y1-K.P[i*3+1])/dy,0,rows),(Math.atan2(K.P[i*3],K.P[i*3+2])/Math.PI+1)/2*m];
  for(let i=0;i<n;i++){if(K.P[i*3+1]>y1)continue;const [r,a]=pos(i),k=Math.round(r)*m+Math.round(a)%m;G[k]=Math.max(G[k],R(i));}
  for(let r=0;r<=rows;r++){if(r)for(let a=0;a<m;a++)G[r*m+a]=Math.max(G[r*m+a],G[(r-1)*m+a]*.997);const row=G.slice(r*m,r*m+m);for(let a=0;a<m;a++)G[r*m+a]=(row[(a+m-1)%m]+2*row[a]+row[(a+1)%m])/4;}
  for(let i=0;i<n;i++){if(K.P[i*3+1]>y1)continue;const [r,a]=pos(i),q=Math.min(rows-1,r|0),u=r-q,b=(a|0)%m,v=a-(a|0),e=(x,y)=>G[x*m+y%m],g=(e(q,b)*(1-v)+e(q,b+1)*v)*(1-u)+(e(q+1,b)*(1-v)+e(q+1,b+1)*v)*u,d=(g-R(i))*sm(0,.06,y1-K.P[i*3+1]);if(d<=0)continue;const l=Math.hypot(P[i*3],P[i*3+2])||1;P[i*3]+=P[i*3]/l*d;P[i*3+2]+=P[i*3+2]/l*d;}}
// the finer points of the same garment (wearSmooth.js laySplit): a wide triangle can cut into a round place though its corners are clear of it
export function* clearG(K,Y,F,sub){const {C,X,skinN}=Y,n=F.length/3,at=new Int32Array(n),g=new Float32Array(n);at.set(K.at);for(let i=0;i<K.n;i++)g[i]=.0032+.008*K.over[i];let m=K.n;for(const L of sub)for(let i=0;i<L.open.length;i++,m++){const a=L.A[i*4],b=L.A[i*4+1];at[m]=at[a];g[m]=(g[a]+g[b])/2;}
  for(let i=K.n;i<n;i++){if(i%3000===0)yield;const x=F[i*3],y=F[i*3+1],z=F[i*3+2],v=at[i]=walk(C,X,at[i],x,y,z),d=(x-X[v*3])*skinN[v*3]+(y-X[v*3+1])*skinN[v*3+1]+(z-X[v*3+2])*skinN[v*3+2];if(d<g[i]&&d>-.06)for(let k=0;k<3;k++)F[i*3+k]+=skinN[v*3+k]*(g[i]-d);}K.atFine=at;return F;}
export const clear=(...a)=>all(clearG(...a)),lay=(...a)=>all(layG(...a)),bind=(...a)=>all(bindG(...a)),bodyOf=(...a)=>all(bodyG(...a));
