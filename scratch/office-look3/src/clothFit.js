// Clothes that fit every body (owner, 2026-12-27: "The clothes need to fit all body types correctly"). Pushing each point of cloth by its own nearest bit of skin tore and rippled it on any body
// but the one it was made for. Here a body gets one smooth outer form (its skin with the hollows bridged, the way cloth spans them), slid along itself so that what was level stays level; a garment
// is bound once to the form of the plain body it was made on, and laid on another body's form at the same distance. Sums only, no three.js (fit-check.mjs runs it in node).
// Steps are written as generators, so a body can be dressed while the game runs (human.js slow()).
import {NB,all} from './humanMesh.js';
const cl=(v,a,b)=>v<a?a:v>b?b:v,sm=(a,b,v)=>{v=cl((v-a)/(b-a),0,1);return v*v*(3-2*v);};
export const BOTTOM=/pant|jean|short|skirt$|legging/;

// worked out once and shared: whoever comes first starts it, anyone else who needs it meanwhile helps it along instead of starting again
export function* once(M,k,make){let f=M.get(k);if(!f)M.set(k,f={g:make()});while(!f.ok){const q=f.g.next();if(q.done){f.v=q.value;f.ok=true;f.g=null;}else yield;}return f.v;}
// what never changes for one base body
export function* baseG(H){const M=H._cloth||(H._cloth=new Map());return yield* once(M,'c',()=>makeBase(H));}
function* makeBase(H){const S=H.A.rest,{wi,ww}=H.A,part=H.B.map(b=>/clavicle|shoulder/i.test(b.n)?0:/upperarm|lowerarm/i.test(b.n)?1:/wrist|hand|finger|metacarpal/i.test(b.n)?2:/neck|head|jaw|eye|tongue|levator|oculi|oris|risorius|temporalis|special/i.test(b.n)?3:/foot|toe/i.test(b.n)?4:0);
  const ring=Array.from({length:NB},()=>new Set()),T=H.tri;for(let i=0;i<T.length;i+=3){if(T[i]>=NB||T[i+1]>=NB||T[i+2]>=NB)continue;for(let k=0;k<3;k++){ring[T[i+k]].add(T[i+(k+1)%3]).add(T[i+(k+2)%3]);}}yield;
  const at=Array.from({length:NB},()=>[]);for(let i=0;i<T.length;i+=3)if(T[i]<NB&&T[i+1]<NB&&T[i+2]<NB)for(let k=0;k<3;k++)at[T[i+k]].push(i);yield;
  const arm=new Float32Array(NB),still=new Float32Array(NB);for(let i=0;i<NB;i++)for(let k=0;k<8;k++){const w=ww[i*8+k],p=part[wi[i*8+k]];if(p===1||p===2)arm[i]+=w;if(p>=2)still[i]+=w;}
  const j=n=>H.mean(S,H.B[H.name[n]].h),hip=j('upperleg01.L')[1],sho=j('upperarm01.L')[1],ank=j('foot.L')[1];let crotch=1e9;for(let i=0;i<NB;i++)if(Math.abs(S[i*3])<.004&&S[i*3+1]>hip-.25&&S[i*3+1]<hip+.05)crotch=Math.min(crotch,S[i*3+1]);
  const C={H,S,T,ring:ring.map(s=>Int32Array.from(s)),at,arm,still,hip,sho,ank,crotch,waist:hip+(sho-hip)*.37,binds:new Map()};
  // how much a point keeps its height: trunk and legs do, arms, feet and the slope of the shoulders do not
  C.lev=new Float32Array(NB);for(let i=0;i<NB;i++){const y=S[i*3+1];C.lev[i]=(1-sm(.05,.4,arm[i]))*(1-sm(sho-.13+.09*(1-sm(.07,.12,Math.abs(S[i*3]))),sho-.05+.11*(1-sm(.07,.12,Math.abs(S[i*3]))),y))*sm(ank,ank+.05,y);}
  // where cloth spans the deepest hollows: between the two sides of the backside and of the chest, and under it
  C.span=[];C.trunk=[];for(let i=0;i<NB;i++){const x=Math.abs(S[i*3]),y=S[i*3+1],z=S[i*3+2];if(arm[i]>.3||still[i]>.05||y<crotch-.05||y>sho)continue;C.trunk.push(i);if(y<hip+.17&&z<-.01&&x<.12||y>sho-.30&&z>.01&&x<.15)C.span.push(i);}
  {const on=new Uint8Array(NB);for(const i of C.trunk)on[i]=1;C.trunkT=[];for(let i=0;i<T.length;i+=3)if(T[i]<NB&&on[T[i]]&&on[T[i+1]]&&on[T[i+2]])C.trunkT.push(i);}
  const F=yield* formG(C,S);C.E=F.E;C.N=F.N;C.sp=spanOf(C,C.E);return C;}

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
// how far cloth stands off the form where the body goes in: straight across a cleft or between two sides, across a fold from roll to roll, and (loose pieces, a little) over the small of the back
const RO=56,CO=48;
// how much each bit of the plain body is its side: neither front nor back
function sidesOf(C){const {S}=C,o=new Float32Array(NB),n=24,y0=C.crotch-.06,dy=(C.sho-y0)/n,a=new Float64Array(n+1).fill(9),b=new Float64Array(n+1).fill(-9),at=i=>cl(Math.round((S[i*3+1]-y0)/dy),0,n);for(const i of C.trunk){const r=at(i);a[r]=Math.min(a[r],S[i*3+2]);b[r]=Math.max(b[r],S[i*3+2]);}for(const i of C.trunk){const r=at(i),z=S[i*3+2]-(a[r]+b[r])/2;o[i]=sm(.86,.97,Math.abs(S[i*3])/(Math.hypot(S[i*3],z)||1));}return o;}
function spanOf(C,Z,HO){C.side??=sidesOf(C);const {S}=C,y0=C.crotch-.03,y1=C.sho-.02;let lo=9,hi=-9;for(const i of C.trunk){const y=S[i*3+1];if(y>y0&&y<y0+.03)lo=Math.min(lo,Z[i*3+1]);if(y<y1&&y>y1-.03)hi=Math.max(hi,Z[i*3+1]);}
  const dy=(hi-lo)/RO,cz=new Float64Array(RO+1),R=new Float64Array((RO+1)*CO).fill(-1),mn=new Float64Array(RO+1).fill(9),mx=new Float64Array(RO+1).fill(-9);const row=y=>Math.round((y-lo)/dy);for(const i of C.trunk){const r=row(Z[i*3+1]);if(r<0||r>RO)continue;mn[r]=Math.min(mn[r],Z[i*3+2]);mx[r]=Math.max(mx[r],Z[i*3+2]);}/* the middle is where the sides are, on the plain body and on this one: a big seat or belly moves the back or the front, never the middle (it used to push the other side out too) */const sd=new Float64Array(RO+1),sn=new Float64Array(RO+1);for(const i of C.trunk){const r=row(Z[i*3+1]);if(r<0||r>RO)continue;const w=C.side[i];sd[r]+=Z[i*3+2]*w;sn[r]+=w;}for(let r=0;r<=RO;r++)cz[r]=sn[r]>.5?Math.max(mn[r]+.03,Math.min(mx[r]-.03,sd[r]/sn[r])):NaN;for(let r=1;r<=RO;r++)if(isNaN(cz[r]))cz[r]=cz[r-1];for(let r=RO-1;r>=0;r--)if(isNaN(cz[r]))cz[r]=cz[r+1];for(let q=0;q<12;q++){const c=cz.slice();for(let r=0;r<=RO;r++)cz[r]=(c[Math.max(0,r-1)]+2*c[r]+c[Math.min(RO,r+1)])/4;}
  // the form as a map of how far out it goes at each height and angle (sampled over its faces, so there are no holes)
  const T=C.T,put=(x,y,z)=>{const r=row(y);if(r<0||r>RO)return;const a=Math.round((Math.atan2(x,z-cz[r])/Math.PI+1)/2*CO)%CO,k=r*CO+a;R[k]=Math.max(R[k],Math.hypot(x,z-cz[r]));};
  for(const t of C.trunkT){const a=T[t]*3,b=T[t+1]*3,c=T[t+2]*3;for(let u=0;u<=3;u++)for(let v=0;v<=3-u;v++){const p=u/3,q=v/3,w=1-p-q;put(Z[a]*w+Z[b]*p+Z[c]*q,Z[a+1]*w+Z[b+1]*p+Z[c+1]*q,Z[a+2]*w+Z[b+2]*p+Z[c+2]*q);}}
  for(let r=0;r<=RO;r++)for(let a=0;a<CO;a++){const k=r*CO+a;if(R[k]>=0)continue;let s=0,n=0;for(let d=1;d<8&&!n;d++)for(const v of [R[r*CO+(a+d)%CO],R[r*CO+(a+CO-d)%CO],r>=d?R[k-d*CO]:-1,r+d<=RO?R[k+d*CO]:-1])if(v>=0){s+=v;n++;}R[k]=n?s/n:.1;}
  const V=R.slice(),ca=Array.from({length:CO},(_,a)=>(a/CO*2-1)*Math.PI);
  for(let r=0;r<=RO;r++){const p=ca.map((t,a)=>[R[r*CO+a]*Math.sin(t),R[r*CO+a]*Math.cos(t)]);for(let a=0;a<CO;a++){const dx=Math.sin(ca[a]),dz=Math.cos(ca[a]);let m=R[r*CO+a];for(let i=1;i<=12;i++)for(let j=1;j<=12;j++){if(i+j>16)continue;const A=p[(a+CO-i)%CO],B=p[(a+j)%CO],D=(B[0]-A[0])*dz-(B[1]-A[1])*dx;if(Math.abs(D)<1e-6)continue;const t=(A[1]*dx-A[0]*dz)/D;if(t<0||t>1)continue;const q=(A[0]+(B[0]-A[0])*t)*dx+(A[1]+(B[1]-A[1])*t)*dz;if(q>m)m=q;}V[r*CO+a]=m;}}
  const col=(F,win)=>{const o=F.slice();for(let a=0;a<CO;a++)for(let r=0;r<=RO;r++){let m=F[r*CO+a];for(let i=1;i<=win&&r-i>=0;i++)for(let j=1;j<=win-i+1&&r+j<=RO;j++){const u=F[(r-i)*CO+a],v=F[(r+j)*CO+a],q=(u*j+v*i)/(i+j);if(q>m)m=q;}o[r*CO+a]=m;}return o;},near=col(V,Math.round(.17/dy)),all=col(near,RO);
  const fall=near.slice();for(let r=Math.min(RO-1,Math.round(RO*.62));r>=0;r--)for(let a=0;a<CO;a++)fall[r*CO+a]=Math.max(fall[r*CO+a],fall[(r+1)*CO+a]-dy*.22);
  const even=F=>{for(let q=0;q<3;q++){const c=F.slice();for(let r=0;r<=RO;r++)for(let a=0;a<CO;a++)F[r*CO+a]=(c[r*CO+(a+1)%CO]+c[r*CO+(a+CO-1)%CO]+c[Math.max(0,r-1)*CO+a]+c[Math.min(RO,r+1)*CO+a]+2*c[r*CO+a])/6;}return F;};
  return{lo,dy,cz,near:even(near.slice()),all:even(all.map((v,i)=>v-near[i])),fall:even(fall.map((v,i)=>v-near[i])),skin:even(R.slice())};}
// what that is at one place: [how far out close cloth lies, how much more a loose piece may, the middle of the body there, the form itself, how much further a loose hem hangs from the belly or the seat above it]
const _s=[0,0,0,0,0];function spanAt(M,x,y,z){const q=(y-M.lo)/M.dy,r=cl(q,0,RO-1e-6)|0,u=cl(q,0,RO)-r,c=M.cz[r]*(1-u)+M.cz[Math.min(RO,r+1)]*u,a=(Math.atan2(x,z-c)/Math.PI+1)/2*CO,b=(a|0)%CO,v=a-(a|0),g=F=>(F[r*CO+b]*(1-v)+F[r*CO+(b+1)%CO]*v)*(1-u)+(F[Math.min(RO,r+1)*CO+b]*(1-v)+F[Math.min(RO,r+1)*CO+(b+1)%CO]*v)*u;_s[0]=g(M.near);_s[1]=g(M.all);_s[2]=c;_s[3]=g(M.skin);_s[4]=g(M.fall);return _s;}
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
  // what the body did to each place, evened out over the skin: every layer of a suit gets the same, so none comes through another
  yield;const W=new Float32Array(NB*3);for(let i=0;i<NB*3;i++)W[i]=Z[i]-C.E[i];for(let r=0;r<22;r++){if(r%6===5)yield;Q.set(W);for(let i=0;i<NB;i++){const g=ring[i],m=g.length||1;for(let k=0;k<3;k++){let v=0;for(const j of g)v+=Q[j*3+k];W[i*3+k]=Q[i*3+k]*.4+v/m*.6;}}}
  yield;return{sp:spanOf(C,Z),W,C,X,E,Z,N,skinN:F.skinN,from,R,up:upOf(C,X)};}

// a seat that stands far out takes the place where a waistband sits out with it, and trousers would end on top of it: there they come up at the back until they meet the back again. How far up, by angle.
const UPN=24,topOf=C=>C.hip+(C.sho-C.hip)*.235;
function upOf(C,X){const {S}=C,top=topOf(C),a=new Float64Array(UPN),b=new Float64Array(UPN),c=new Float64Array(UPN),d=new Float64Array(UPN);for(const i of C.trunk){const y=S[i*3+1]-top,x=S[i*3],z=S[i*3+2];if(y<-.03||y>.20||z>0)continue;const k=Math.floor((Math.atan2(x,z)/Math.PI+1)/2*UPN)%UPN,e=S[i*3+2]-X[i*3+2];if(y<.015){a[k]+=e;b[k]++;}else if(y>.10){c[k]+=e;d[k]++;}}
  let o=new Float32Array(UPN),any=0;for(let k=0;k<UPN;k++)if(b[k]&&d[k]){const e=a[k]/b[k]-c[k]/d[k];o[k]=UPMAX*sm(.02,.12,e)+UPMORE*sm(.14,.34,e);if(o[k])any=1;}if(!any)return null;for(let r=0;r<3;r++){const q=o.slice();for(let k=0;k<UPN;k++)o[k]=Math.max(r<1?q[k]:0,(q[(k+UPN-1)%UPN]+2*q[k]+q[(k+1)%UPN])/4);}/* the middle of the back lies between the two sides, not down in the cleft */for(let r=0;r<3;r++){const q=o.slice();for(const k of [0,1,2,UPN-3,UPN-2,UPN-1])o[k]=Math.max(q[k],.92*Math.max(q[(k+UPN-1)%UPN],q[(k+1)%UPN]));}return o;}
export const upAt=(U,x,z)=>{const a=(Math.atan2(x,z)/Math.PI+1)/2*UPN-.5,k=(Math.floor(a)+UPN)%UPN,u=a-Math.floor(a);return U[k]*(1-u)+U[(k+1)%UPN]*u;};
const UPMAX=.075,UPMORE=.055;
// the same for what is cut out of the skin itself (leggings, fitted shorts): how far up the back the cut goes
export function* raised(H,X){const o=upOf(yield* baseG(H),X);if(!o)return o;/* a little further round to the hips, where a hair-thin cut has no waistband to hide the skin */for(let r=0;r<2;r++){const q=o.slice();for(let k=0;k<UPN;k++)o[k]=Math.max(q[k],.8*Math.max(q[(k+UPN-1)%UPN],q[(k+1)%UPN]));}return o;}
// the same trousers with their upper back drawn up that far
function drawnUp(K,Y){const {C}=K,{S,E,N}=C,{n}=K,top=topOf(C),P=K.P.slice(),I=K.I.slice(),B=K.B.slice(),lo=top-.16;let any=0;for(let i=0;i<n;i++){const t=(P[i*3+1]-lo)/.16;if(t<=0||K.far[i]>.5)continue;const u=upAt(Y.up,P[i*3],P[i*3+2])*Math.min(1.1,t)*Math.min(1,t);if(u<5e-4)continue;any=1;P[i*3+1]+=u;const x=P[i*3]-(K.P[i*3]-foot(E,I,B,i,0)),y=P[i*3+1]-(K.P[i*3+1]-foot(E,I,B,i,1)),z=P[i*3+2]-(K.P[i*3+2]-foot(E,I,B,i,2)),v=walk(C,E,I[i*3],x,y,z),o=onFaces(C,E,v,x,y,z),q=[0,0,0],m=[0,0,0];
    for(let k=0;k<3;k++){I[i*3+k]=o[1+k];B[i*3+k]=o[4+k];}for(let j=0;j<3;j++)for(let k=0;k<3;k++){q[k]+=E[I[i*3+j]*3+k]*B[i*3+j];m[k]+=N[I[i*3+j]*3+k]*B[i*3+j];}const l=Math.hypot(...m)||1;for(let k=0;k<3;k++)P[i*3+k]=q[k]+m[k]/l*K.h[i]+K.off[i*3+k];}
  if(!any)return K;const D=[];for(const i of C.trunk){const y=S[i*3+1]-top;if(S[i*3+2]<0&&y>-.04&&y<upAt(Y.up,S[i*3],S[i*3+2])-.024)D.push(i);}return Object.assign(Object.create(K),{P,I,B,more:D});}
// a shirt over such a seat: cloth has only its own length, so its back rides up and rests on the top of the seat, over the waistband, where it would otherwise be drawn out to the rim like a shelf
function ridden(K,Y){const {C}=K,{S,E,N}=C,{n}=K,top=topOf(C),hi=top+.22,P=K.P.slice(),I=K.I.slice(),B=K.B.slice(),low=new Float32Array(UPN).fill(9),at=(x,z)=>Math.floor((Math.atan2(x,z)/Math.PI+1)/2*UPN)%UPN;
  for(let i=0;i<n;i++)if(K.far[i]<.5&&C.arm[K.I[i*3]]<.3){const k=at(P[i*3],P[i*3+2]);low[k]=Math.min(low[k],P[i*3+1]);}
  const rise=low.map((y,k)=>y<9?Math.max(0,top+.046+Math.max(0,Y.up[k]-UPMAX)*.9-y)*Math.min(1,Y.up[k]/UPMAX*1.4):0),lift=(x,y,z)=>{const k=at(x,z),l=low[k];if(l>8)return 0;const u=upAt(rise,x,z);return u*sm(0,1,cl((hi-y)/(hi-l),0,1));};let any=0;
  for(let i=0;i<n;i++){if(K.far[i]>.5||C.arm[K.I[i*3]]>=.3)continue;const u=lift(P[i*3],P[i*3+1],P[i*3+2]);if(u<5e-4)continue;any=1;const x=foot(E,I,B,i,0),y=foot(E,I,B,i,1)+u,z=foot(E,I,B,i,2),v=walk(C,E,I[i*3],x,y,z),o=onFaces(C,E,v,x,y,z),q=[0,0,0],m=[0,0,0];
    for(let k=0;k<3;k++){I[i*3+k]=o[1+k];B[i*3+k]=o[4+k];}for(let j=0;j<3;j++)for(let k=0;k<3;k++){q[k]+=E[I[i*3+j]*3+k]*B[i*3+j];m[k]+=N[I[i*3+j]*3+k]*B[i*3+j];}const l=Math.hypot(...m)||1;for(let k=0;k<3;k++)P[i*3+k]=q[k]+m[k]/l*K.h[i]+K.off[i*3+k];}
  if(!any)return K;/* what it no longer covers */const less=new Set();for(const i of C.trunk){const x=S[i*3],y=S[i*3+1],z=S[i*3+2],l=low[at(x,z)];if(l<9&&y<l+upAt(rise,x,z)+.022&&upAt(rise,x,z)>.004)less.add(i);}return Object.assign(Object.create(K),{P,I,B,less});}
const foot=(E,I,B,i,k)=>E[I[i*3]*3+k]*B[i*3]+E[I[i*3+1]*3+k]*B[i*3+1]+E[I[i*3+2]*3+k]*B[i*3+2];

// a top in several pieces: the big one and the small ones sewn on. A hem band that zigzags is laid straight (in P itself) and the big piece's raw edge tucked behind it
function* loosePieces(w,n,P){const own=Int32Array.from({length:n},(_,i)=>i),f=i=>{while(own[i]!==i)i=own[i]=own[own[i]];return i;};for(let i=0;i<w.T.length;i+=3)for(let k=1;k<3;k++)own[f(w.S[w.T[i]])]=f(w.S[w.T[i+k]]);const c=new Map();for(let i=0;i<n;i++){const o=f(i);if(!c.has(o))c.set(o,[]);c.get(o).push(i);}const L=[...c.values()].filter(q=>q.length>2).sort((a,b)=>b.length-a.length);if(L.length<2)return null;yield;
  const big=L[0],small=L.slice(1).flat(),y=i=>P[i*3+1],an=i=>Math.atan2(P[i*3],P[i*3+2]),gap=(a,b)=>{const g=Math.abs(a-b);return g>Math.PI?2*Math.PI-g:g;};let lo=9;for(const i of small)lo=Math.min(lo,y(i));
  for(const b of L.slice(1)){if(b.length<100||Math.max(...b.map(y))>lo+.09)continue;{const X=b.map(i=>P[i*3]);if(Math.max(...X)-Math.min(...X)<.15)continue;/* a zip or a pocket, not a band round him */}const a=b.map(an),R=i=>Math.hypot(P[i*3],P[i*3+2]),r0=b.map(R),y0=b.map(y);yield;
    const mn=a.map(t=>{let m=9;a.forEach((q,k)=>{if(gap(q,t)<.1)m=Math.min(m,y0[k]);});return m;}),mx=a.map(t=>{let m=-9;a.forEach((q,k)=>{if(gap(q,t)<.1)m=Math.max(m,y0[k]);});return m;});yield;
    let s=0,cs=0;mn.forEach((m,k)=>{s+=m;cs+=m*Math.cos(a[k]);});const base=s/b.length,cc=mn.reduce((q,m,k)=>q+(m-base)*Math.cos(a[k]),0)/b.length*2,low=t=>base+cc*Math.cos(t);void cs;
    // the edge of the big piece: up behind the band
    const near=big.filter(i=>y(i)<base+.16&&Math.abs(P[i*3])<.27),na=near.map(an),ny=near.map(y),dy=near.map((i,k)=>{let m=0,q=0;for(let u=0;u<36;u++){const t=u/36*2*Math.PI-Math.PI,g=gap(t,na[k]);if(g>.5)continue;let l=9;for(let e=0;e<near.length;e++)if(gap(na[e],t)<.1&&ny[e]<l)l=ny[e];if(l>8)continue;const v=Math.exp(-g*g/.006);m+=v;q+=v*(low(t)+.011-l);}return m?q/m:0;});
    near.forEach((i,k)=>{P[i*3+1]=Math.max(low(na[k])+.011,ny[k]+dy[k]*(1-sm(base+.03,base+.16,ny[k])));});yield;
    // the band: straight, one height, as far out as the shirt is there
    const rm=a.map(t=>{let m=0,q=0;near.forEach((i,k)=>{if(y(i)>base+.05)return;const g=gap(na[k],t);if(g>.4)return;const v=Math.exp(-g*g/.008);m+=v;q+=v*R(i);});return m?q/m:0;}),rb=a.map(t=>{let m=0,q=0;a.forEach((u,k)=>{const g=gap(u,t);if(g>.4)return;const v=Math.exp(-g*g/.002);m+=v;q+=v*r0[k];});return q/m;});
    b.forEach((i,k)=>{const t=cl((y0[k]-mn[k])/Math.max(.01,mx[k]-mn[k]),0,1);P[i*3+1]=low(a[k])+t*.026;const r=(rm[k]||rb[k])+.0055+cl(r0[k]-rb[k],-.002,.003);P[i*3]=Math.sin(a[k])*r;P[i*3+2]=Math.cos(a[k])*r;});}
  return {big,small,Q:P.slice()};}

// a garment on the plain body: where each point sits on the form, how far off it, and what skin it covers. Once a garment, a sex.
export function* bindG(H,id,w,kind){const C=yield* baseG(H);return yield* once(C.binds,id+kind,()=>makeBind(H,C,id,w,kind));}
function* makeBind(H,C,id,w,kind){const {S,E,N,ring}=C,P=H.wear(w,S),n=P.length/3,c=.03,G=new Map(),kk=(a,b,d)=>a*4194304+b*2048+d,f=v=>Math.floor(v/c)+512;for(let i=0;i<NB;i++){const k=kk(f(E[i*3]),f(E[i*3+1]),f(E[i*3+2]));let a=G.get(k);if(!a)G.set(k,a=[]);a.push(i);}yield;
  const nearest=(x,y,z,far=.36)=>{let m=1e9,o=-1;const a=f(x),b=f(y),d=f(z);for(let r=0;r<=Math.ceil(far/c);r++){if(o>=0&&(r-1)*c>Math.sqrt(m))break;for(let i=-r;i<=r;i++)for(let j=-r;j<=r;j++)for(let k=-r;k<=r;k++){if(Math.max(Math.abs(i),Math.abs(j),Math.abs(k))!==r)continue;const l=G.get(kk(a+i,b+j,d+k));if(l)for(const v of l){const q=(E[v*3]-x)**2+(E[v*3+1]-y)**2+(E[v*3+2]-z)**2;if(q<m){m=q;o=v;}}}}return o;};
  const sew=kind==='top'?yield* loosePieces(w,n,P):null;
  const A=yield* ringOf(w.T,w.S,n),I=new Int32Array(n*3),B=new Float32Array(n*3),h=new Float32Array(n),off=new Float32Array(n*3),far=new Float32Array(n);
  const put=(i,keep)=>{const x=P[i*3],y=P[i*3+1],z=P[i*3+2],v=nearest(x,y,z);const o=onFaces(C,E,v<0?0:v,x,y,z);let q=[0,0,0],m=[0,0,0];for(let k=0;k<3;k++){I[i*3+k]=o[1+k];B[i*3+k]=o[4+k];}for(let k=0;k<3;k++)for(let j=0;j<3;j++){q[k]+=E[I[i*3+j]*3+k]*B[i*3+j];m[k]+=N[I[i*3+j]*3+k]*B[i*3+j];}const l=Math.hypot(...m)||1,r=[x-q[0],y-q[1],z-q[2]];const d=(r[0]*m[0]+r[1]*m[1]+r[2]*m[2])/l;if(keep===undefined){h[i]=d;for(let k=0;k<3;k++)off[i*3+k]=r[k]-m[k]/l*d;far[i]=sm(.045,.10,Math.hypot(...r));}else for(let k=0;k<3;k++)P[i*3+k]=q[k]+m[k]/l*h[i]+off[i*3+k];};
  for(let i=0;i<n;i++){if(i%150===149)yield;put(i);}
  // trousers and skirts come up to one height all the way round, the back as high as the front, and hold on there
  const top=C.hip+(C.sho-C.hip)*.235;/* where a waistband sits */
  if(kind==='bottom'){const m=24,hi=new Float32Array(m).fill(-9),ang=i=>{const a=(Math.atan2(P[i*3],P[i*3+2])/Math.PI+1)/2*m;return a;};for(let i=0;i<n;i++){const a=Math.floor(ang(i))%m;hi[a]=Math.max(hi[a],P[i*3+1]);}for(let k=0;k<m;k++)if(hi[k]<0)hi[k]=Math.max(hi[(k+1)%m],hi[(k+m-1)%m]);for(let r=0;r<2;r++){const q=hi.slice();for(let k=0;k<m;k++)hi[k]=(q[(k+m-1)%m]+2*q[k]+q[(k+1)%m])/4;}
    const lo=C.crotch+.02;for(let i=0;i<n;i++){const a=ang(i),k=Math.floor(a)%m,u=a-Math.floor(a),e=Math.abs(a-Math.floor(a)-.5),t=hi[k]*(1-Math.abs(u-.5))+hi[(k+(u>.5?1:m-1))%m]*Math.abs(u-.5);void e;const q=cl((P[i*3+1]-lo)/(t-lo),0,1.1),want=top+.012*Math.cos((a/m*2-1)*Math.PI)*-1;P[i*3+1]+=(want-t)*q*q;}
    for(let i=0;i<n;i++){if(i%150===149)yield;if(far[i]<.5){const s=sm(top-.20,top-.14,P[i*3+1]);h[i]=h[i]+(Math.min(h[i],.006)-h[i])*s;for(let k=0;k<3;k++)off[i*3+k]*=1-s;put(i,1);put(i);}}}
  // a top that ends just at the waistband comes down over it, or it would show a strip of skin
  if(kind==='top'){const m=24,lo=new Float32Array(m).fill(9),at=i=>(Math.atan2(P[i*3],P[i*3+2])/Math.PI+1)/2*m,ok=i=>C.arm[I[i*3]]<.4&&far[i]<.5;for(let i=0;i<n;i++)if(ok(i)&&A[i].length){const k=Math.floor(at(i))%m;lo[k]=Math.min(lo[k],P[i*3+1]);}for(let r=0;r<m;r++)for(let k=0;k<m;k++)if(lo[k]>8)lo[k]=Math.min(lo[(k+1)%m],lo[(k+m-1)%m]);
    const dr=lo.map(v=>{const d=v-(top-.055);return d>0&&d<.115?d:0;});for(let r=0;r<2;r++){const c=dr.slice();for(let k=0;k<m;k++)dr[k]=Math.max(c[k],(c[(k+m-1)%m]+2*c[k]+c[(k+1)%m])/4);}
    for(let i=0;i<n;i++){if(!ok(i))continue;const a=at(i)-.5,k=(Math.floor(a)+m)%m,u=a-Math.floor(a),d=dr[k]*(1-u)+dr[(k+1)%m]*u,y=lo[k]*(1-u)+lo[(k+1)%m]*u;if(d<.002)continue;const q=1-sm(y,y+.26,P[i*3+1]);if(q>0){P[i*3+1]-=d*q;put(i,1);put(i);}}}
  const over=new Float32Array(n);
  // a top lies over what is worn below it
  if(kind==='top')for(let i=0;i<n;i++){const s=(1-sm(top+.035,top+.10,P[i*3+1]))*(1-far[i])*(1-sm(.2,.5,C.arm[I[i*3]]));if(s){h[i]+=Math.max(0,.0155-h[i])*s;over[i]=s;put(i,1);}}
  // loose cloth (a skirt, a wide sleeve) has no skin of its own: it goes with a wide average of the body near it
  const some=[];for(let i=0;i<NB;i+=9)if(C.still[i]<.5)some.push(i);const wide=[];for(let i=0;i<n;i++){if(i%60===59)yield;if(!far[i]){wide.push(null);continue;}const x=P[i*3],y=P[i*3+1],z=P[i*3+2],l=[];let m=9;for(const v of some){const d=Math.hypot(S[v*3]-x,S[v*3+1]-y,S[v*3+2]-z);m=Math.min(m,d);l.push([v,d]);}const o=l.map(([v,d])=>[v,Math.exp(-(d-m)/(m*.3+.012))]).sort((a,b)=>b[1]-a[1]).slice(0,20),s=o.reduce((a,b)=>a+b[1],0);wide.push(o.map(([v,q])=>[v,q/s]));}
  // a skirt: cloth that closes in front of the space between the legs
  let gap=0,yb=9;for(let i=0;i<n;i++)yb=Math.min(yb,P[i*3+1]);{const y=(C.crotch+Math.max(yb,.12))/2;for(let i=0;i<n;i++)if(P[i*3]>=0)for(const j of A[i])if(P[j*3]<0&&Math.min(P[i*3+1],P[j*3+1])<=y+.03&&P[i*3+1]<C.crotch-.03&&P[i*3+2]>.05)gap++;}const skirt=gap>3&&!/short|boxer|swim|trunk|pant|jean/.test(id);/* very short shorts close just as high, and are not one */
  yield;// what it covers: every bit of the form with cloth over it, drawn in from the edges so skin still shows under a hem
  const on=new Uint8Array(NB),q=[0,0,0],s=(a,b,d,u,v)=>{for(let k=0;k<3;k++)q[k]=P[a*3+k]*(1-u-v)+P[b*3+k]*u+P[d*3+k]*v;const st=[I[a*3],I[b*3],I[d*3]][u>.5?1:v>.5?2:0],t=walk(C,E,st,...q);if((E[t*3]-q[0])**2+(E[t*3+1]-q[1])**2+(E[t*3+2]-q[2])**2<.0036)on[t]=1;};
  for(let i=0;i<w.T.length;i+=3){if(i%900===0)yield;const a=w.S[w.T[i]],b=w.S[w.T[i+1]],d=w.S[w.T[i+2]];if(a===b||b===d||a===d)continue;const m=Math.max(Math.hypot(P[a*3]-P[b*3],P[a*3+1]-P[b*3+1],P[a*3+2]-P[b*3+2]),Math.hypot(P[a*3]-P[d*3],P[a*3+1]-P[d*3+1],P[a*3+2]-P[d*3+2]),Math.hypot(P[d*3]-P[b*3],P[d*3+1]-P[b*3+1],P[d*3+2]-P[b*3+2])),k=Math.min(14,Math.ceil(m/.005));for(let u=0;u<=k;u++)for(let v=0;v<=k-u;v++)s(a,b,d,u/k,v/k);}
  // small gaps between the samples are closed, then two rows of skin are kept along every edge
  let cov=on;for(const grow of [1,1,0,0,0,0]){const o=cov.slice();for(let i=0;i<NB;i++){if(grow?cov[i]:!cov[i])continue;for(const j of ring[i])if(!!cov[j]===!!grow){o[i]=grow;break;}}cov=o;}
  const D=[];for(let i=0;i<NB;i++)if(cov[i])D.push(i);
  const bits=[],leg=new Uint8Array(n),seen=new Uint8Array(n);for(let i=0;i<n;i++){if(seen[i])continue;const g=[i];seen[i]=1;for(let q=0;q<g.length;q++)for(const j of A[g[q]])if(!seen[j]){seen[j]=1;g.push(j);}const a=[9,9,9],b=[-9,-9,-9];for(const v of g)for(let k=0;k<3;k++){a[k]=Math.min(a[k],P[v*3+k]);b[k]=Math.max(b[k],P[v*3+k]);}if(Math.hypot(b[0]-a[0],b[1]-a[1],b[2]-a[2])<.06)bits.push(g);if(kind==='bottom'||!skirt&&a[1]<C.crotch-.25)for(const v of g)leg[v]=1;}
  // it bends as the skin under it does; loose cloth as its maker had it
  const WI=new Uint16Array(n*6),WK=new Float32Array(n*6);for(let i=0;i<n;i++)for(let k=0;k<3;k++){WI[i*6+k]=I[i*3+k];WK[i*6+k]=B[i*3+k]*(1-far[i]);WI[i*6+3+k]=w.I[i*3+k];WK[i*6+3+k]=Math.max(0,w.W[i*3+k])*far[i];}
  // small loose pieces of a top (a hem band, a collar, a button) are sewn to the big one: they go where it goes
  let sewn=null;if(sew){const {big,small,Q}=sew;sewn=[];for(const [c,i] of small.entries()){if(c%50===49)yield;const l=big.map(j=>[j,Math.hypot(Q[i*3]-Q[j*3],Q[i*3+1]-Q[j*3+1],Q[i*3+2]-Q[j*3+2])]).sort((a,b)=>a[1]-b[1]).slice(0,4);if(l[0][1]>.03)continue;const t=l.map(([j,d])=>[j,1/(d+.004)]),q=t.reduce((a,b)=>a+b[1],0),m=[0,0,0];for(const e of t){e[1]/=q;for(let k=0;k<3;k++)m[k]+=Q[e[0]*3+k]*e[1];}sewn.push([i,t,Q[i*3]-m[0],Q[i*3+1]-m[1],Q[i*3+2]-m[2]]);}}
  // a waistband that is a piece of its own is sewn to the trousers under it: their raw top edge stays behind it however far the seat pushes out
  let band=null;if(kind==='bottom'&&w.S.length){const own=Int32Array.from({length:n},(_,i)=>i),f=i=>{while(own[i]!==i)i=own[i]=own[own[i]];return i;};for(let i=0;i<w.T.length;i+=3)for(let k=1;k<3;k++)own[f(w.S[w.T[i]])]=f(w.S[w.T[i+k]]);const c=new Map();for(let i=0;i<n;i++){const o=f(i);let g=c.get(o);if(!g)c.set(o,g=[]);g.push(i);}yield;
    const L=[...c.values()].sort((a,b)=>b.length-a.length),big=L[0],bd=L.slice(1).find(g=>{let a=9,b=-9,y=9,z=-9;for(const i of g){a=Math.min(a,P[i*3]);b=Math.max(b,P[i*3]);y=Math.min(y,P[i*3+1]);z=Math.max(z,P[i*3+1]);}return b-a>.2&&z-y<.16&&y>C.crotch+.06;});
    if(bd){const cnt=new Map(),ek=(a,b)=>a<b?a*65536+b:b*65536+a;for(let i=0;i<w.T.length;i+=3)for(let k=0;k<3;k++){const e=ek(w.S[w.T[i+k]],w.S[w.T[i+(k+1)%3]]);cnt.set(e,(cnt.get(e)||0)+1);}const rim=new Set();for(const [e,q] of cnt)if(q===1){rim.add(e>>>16);rim.add(e&65535);}const inBig=new Set(big),near=(i,g,most)=>{const l=g.map(j=>[j,Math.hypot(P[i*3]-P[j*3],P[i*3+1]-P[j*3+1],P[i*3+2]-P[j*3+2])]).sort((a,b)=>a[1]-b[1]).slice(0,3);if(!l.length||l[0][1]>most)return null;const t=l.map(([j,d])=>[j,1/(d+.003)]),q=t.reduce((a,b)=>a+b[1],0),m=[0,0,0];for(const e of t){e[1]/=q;for(let k=0;k<3;k++)m[k]+=P[e[0]*3+k]*e[1];}return[i,t,P[i*3]-m[0],P[i*3+1]-m[1],P[i*3+2]-m[2]];};
      const r0=[...rim].filter(i=>inBig.has(i)&&P[i*3+1]>C.crotch+.08).map(i=>near(i,bd,.03)).filter(Boolean);if(r0.length){const ri=r0.map(q=>q[0]),mid=j=>{const v=near(j,ri,.09);return v?P[j*3+1]-v[1].reduce((a,[i,q])=>a+P[i*3+1]*q,0):1;},edge=[],free=[],low=new Uint8Array(n);for(const j of bd){const y=mid(j);if(y<.014){edge.push([j,near(j,ri,.09)[1]]);low[j]=1;}else if(rim.has(j))free.push(j);}band={rim:r0,edge,free,low};
        // pockets and loops lie on the trousers: they go where those go
        const s0=[],both=[...big,...bd];for(const g of L.slice(1)){if(g===bd||g.length<20)continue;for(const i of g){const q=near(i,both,.03);if(q){q.lift=1;s0.push(q);}}}if(s0.length)sewn=s0;}}}
  if(w.V){const see=new Set(w.V);for(let i=D.length;i--;)if(see.has(D[i]))D.splice(i,1);}   // skin seen through a rip or a mesh stays
  const K0={T:Uint32Array.from(w.T,v=>w.S[v]),band,leg,C,id,kind,n,over,bits,P,A,I,B,h,off,far,wide,skirt,D:Uint16Array.from(D),WI,WK,sewn};return K0;}
function* ringOf(T,S,n){const o=Array.from({length:n},()=>new Set());for(let i=0;i<T.length;i+=3){if(i%6000===0)yield;const t=[S[T[i]],S[T[i+1]],S[T[i+2]]];for(let k=0;k<3;k++)if(t[k]!==t[(k+1)%3])o[t[k]].add(t[(k+1)%3]),o[t[(k+1)%3]].add(t[k]);}return o.map(v=>Int32Array.from(v));}

// along a cut edge a point's neighbours are the two on that edge, so a hem keeps its line
function rimOf(K){const o=[],{T}=K,c=new Map();for(let i=0;i<T.length;i+=3)for(let k=0;k<3;k++){const a=T[i+k],b=T[i+(k+1)%3];if(a===b)continue;const q=a<b?a*65536+b:b*65536+a;c.set(q,(c.get(q)||0)+1);}for(const [q,m] of c)if(m===1){const a=Math.floor(q/65536),b=q%65536;(o[a]??=[]).push(b);(o[b]??=[]).push(a);}return o;}
// the garment on this body
const LOOSE=[[/suit|jacket|kimono/,.42,1],[/sweater|crude|flapper|shift/,.28,.9],[/shirt|tee|polo|camisole|blouse|tunic|long_sleeve/,.14,.75]];
export function* layG(K,Y){if(Y.up&&K.kind==='bottom'&&!K.skirt)K=drawnUp(K,Y);else if(Y.up&&K.kind==='top')K=ridden(K,Y);const {C,X,Z,W,skinN}=Y,[,loose,drops]=LOOSE.find(([q])=>q.test(K.id))||[0,0,.35],{n,I,B,h,far,wide,A}=K,E0=C.E,P=new Float32Array(n*3),D=new Float32Array(n*3);
  for(let i=0;i<n;i++){for(let j=0;j<3;j++){const v=I[i*3+j]*3,w=B[i*3+j];for(let k=0;k<3;k++)D[i*3+k]+=W[v+k]*w;}const f=far[i];if(f){const d=[0,0,0];for(const [v,w] of wide[i])for(let k=0;k<3;k++)d[k]+=W[v*3+k]*w;for(let k=0;k<3;k++)D[i*3+k]+=(d[k]-D[i*3+k])*f;}}
  yield;// round the trunk the cloth lies on what spans it, as far off it as it was made to lie on the plain body
  const G=new Float32Array(n),X1=new Float32Array(n),Z1=new Float32Array(n);
  for(let i=0;i<n;i++){const q=K.P,x=q[i*3]+D[i*3],y=q[i*3+1]+D[i*3+1],z=q[i*3+2]+D[i*3+2],leg=K.leg[i],tight=leg?.55:1,w=(1-sm(.1,.45,C.arm[I[i*3]]))*(leg||K.skirt?sm(C.crotch-.01,C.crotch+.08,q[i*3+1]):1)*(1-sm(C.sho-.14,C.sho-.04,q[i*3+1]))*(1-far[i]);if(!w)continue;let s=spanAt(C.sp,q[i*3],q[i*3+1],q[i*3+2]);const r0=Math.hypot(q[i*3],q[i*3+2]-s[2])-(s[3]+(s[0]-s[3])*tight),l0=s[1],f0=s[4],/* the seat keeps its shape under a jacket or a tee: less slack behind than in front */back=1-.6*sm(0,.07,s[2]-q[i*3+2]);s=spanAt(Y.sp,x,y,z);const l=Math.hypot(x,z-s[2])||1;G[i]=(1-sm(.012,.04,-r0))*((s[3]+(s[0]-s[3])*tight)+r0+(leg?0:(Math.max(0,s[1]-l0)*loose+Math.max(0,s[4]-f0)*drops)*back)-l)*w;X1[i]=x/l;Z1[i]=(z-s[2])/l;}
  for(let r=0;r<4;r++){const c=G.slice();for(let i=0;i<n;i++){const a=A[i];if(!a.length||!X1[i]&&!Z1[i])continue;let m=0;for(const j of a)m+=c[j];G[i]=c[i]*.5+m/a.length*.5;}}
  for(let i=0;i<n;i++){D[i*3]+=X1[i]*G[i];D[i*3+2]+=Z1[i]*G[i];}
  // buttons, knots, a pocket square: a small piece moves whole, it never stretches
  for(const g of K.bits){const m=[0,0,0];for(const i of g)for(let k=0;k<3;k++)m[k]+=D[i*3+k]/g.length;for(const i of g)for(let k=0;k<3;k++)D[i*3+k]=m[k];}
  for(let i=0;i<n*3;i++)P[i]=K.P[i]+D[i];
  // where the body has grown a lot the cloth's own faces are wide: layers of a suit stand a little further apart there
  const gr=new Float32Array(n);for(let i=0;i<n;i++)gr[i]=.6+1.5*sm(.02,.09,Math.hypot(D[i*3],D[i*3+1]*.3,D[i*3+2]))*sm(C.sho-.17,C.sho-.08,K.P[i*3+1])*(1-sm(.1,.4,C.arm[I[i*3]]));
  // the same for a top over trousers: where the seat has pushed it far out, it lies further off what is under it
  const ov=new Float32Array(n);for(let i=0;i<n;i++)if(K.over[i])ov[i]=K.over[i]*(.0085+.012*sm(.05,.3,Math.hypot(D[i*3],D[i*3+2])));
  // and a suit's jacket over the suit's own trousers
  if(!K.over.some(v=>v)&&K.leg.some(v=>v)&&K.leg.some(v=>!v))for(let i=0;i<n;i++)if(!K.leg[i])ov[i]=.026*sm(.05,.3,Math.hypot(D[i*3],D[i*3+2]))*(1-sm(C.hip+.10,C.hip+.22,K.P[i*3+1]))*(1-sm(.1,.4,C.arm[I[i*3]]));
  if(K.band){const M=new Float32Array(n*3),fix=new Uint8Array(n),{rim,edge,free}=K.band;let much=0;for(const [i,t,...d] of rim){fix[i]=1;for(let k=0;k<3;k++){let m=d[k];for(const [j,q] of t)m+=P[j*3+k]*q;M[i*3+k]=(m-P[i*3+k])*.8;}much=Math.max(much,Math.hypot(M[i*3],M[i*3+1],M[i*3+2]));}
    if(much>.002){for(const [j,l] of edge){fix[j]=1;for(const [i,q] of l)for(let k=0;k<3;k++)M[j*3+k]-=M[i*3+k]*q*.45/.8;}for(const j of free)fix[j]=1;for(let r=0;r<16;r++){const c=M.slice();for(let i=0;i<n;i++){const a=A[i];if(fix[i]||!a.length)continue;for(let k=0;k<3;k++){let m=0;for(const j of a)m+=c[j*3+k];M[i*3+k]=m/a.length*.985;}}}for(let i=0;i<n*3;i++)P[i]+=M[i];}}
  yield;if(K.skirt)hang(K,Y,P);
  const T0=P.slice();
  // the hem of a trouser leg goes all the way round at one height: between heavy thighs its inner side is not dragged down into a tail
  /* long trousers keep the hem they have */const brief=K.kind==='bottom'&&!K.skirt&&shortLeg(K);if(brief){yield;levelHem(K,P);}
  // never through the skin: whatever still is comes out, and its neighbours with it, so nothing dents
  const at=new Int32Array(n);for(let i=0;i<n;i++){let b=0;for(let k=1;k<3;k++)if(B[i*3+k]>B[i*3+b])b=k;at[i]=I[i*3+b];}const U=new Float32Array(n*3),V=new Float32Array(n*3);
  for(let r=0;r<4;r++){yield;let any=0;U.fill(0);for(let i=0;i<n;i++){const x=P[i*3],y=P[i*3+1],z=P[i*3+2],v=at[i]=walk(C,X,at[i],x,y,z),d=(x-X[v*3])*skinN[v*3]+(y-X[v*3+1])*skinN[v*3+1]+(z-X[v*3+2])*skinN[v*3+2],g=Math.max(.0045+ov[i],Math.min(.03,h[i])*gr[i]);if(d<g&&d>-.12){any=1;for(let k=0;k<3;k++)U[i*3+k]=skinN[v*3+k]*(g-d);}}if(!any)break;
    V.set(U);if(r<3)for(let q=0;q<3;q++){const W=V.slice();for(let i=0;i<n;i++){const a=A[i];if(!a.length)continue;for(let k=0;k<3;k++){let m=0;for(const j of a)m+=W[j*3+k];m/=a.length;const u=U[i*3+k];V[i*3+k]=Math.abs(u)>Math.abs(m)?u:m*.9;}}}for(let i=0;i<n*3;i++)P[i]+=V[i];}
  // cloth pulled to half as wide again or more is taut: no dents or ridges of the skin show through it there (anything less is left as it is)
  {const w=new Float32Array(n);let any=0;for(let i=0;i<n;i++){const a=A[i];if(!a.length)continue;let p=0,q=0;for(const j of a){p+=Math.hypot(P[i*3]-P[j*3],P[i*3+1]-P[j*3+1],P[i*3+2]-P[j*3+2]);q+=Math.hypot(K.P[i*3]-K.P[j*3],K.P[i*3+1]-K.P[j*3+1],K.P[i*3+2]-K.P[j*3+2]);}w[i]=sm(1.45,2.3,p/(q||1))*(1-far[i]);if(w[i])any=1;}
    if(any){yield;const loop=K.rim??=rimOf(K);for(let r=0;r<2;r++){const c=w.slice();for(let i=0;i<n;i++){let m=0;for(const j of A[i])m+=c[j];if(A[i].length)w[i]=(c[i]+m/A[i].length)/2;}}
      const N2=new Float32Array(n);for(let go=0;go<3;go++){yield;for(let r=0;r<8;r++){V.set(P);const lm=r%2?-.52:.5;for(let i=0;i<n;i++){const a=loop[i]||A[i];if(!w[i]||!a.length)continue;const e=lm*w[i];for(let k=0;k<3;k++){let m=0;for(const j of a)m+=V[j*3+k];P[i*3+k]+=(m/a.length-V[i*3+k])*e;}}}
        // what the skin still needs is given to the whole neighbourhood, evenly, so it stays one smooth sheet over it
        N2.fill(0);for(let i=0;i<n;i++){if(!w[i])continue;const x=P[i*3],y=P[i*3+1],z=P[i*3+2],v=at[i]=walk(C,X,at[i],x,y,z),d=(x-X[v*3])*skinN[v*3]+(y-X[v*3+1])*skinN[v*3+1]+(z-X[v*3+2])*skinN[v*3+2],g=Math.max(.0045+ov[i],Math.min(.03,h[i])*gr[i]);if(d<g&&d>-.2)N2[i]=g-d;}
        const own=N2.slice();for(let r=0;r<5;r++){const c=N2.slice();for(let i=0;i<n;i++){if(!A[i].length||!w[i])continue;let m=0,b=c[i];for(const j of A[i]){m+=c[j];b=Math.max(b,c[j]);}N2[i]=r<1?b:(c[i]+m/A[i].length)/2;}}
        for(let i=0;i<n;i++){const t=Math.max(N2[i]*w[i],go===2?own[i]:0);if(t){const v=at[i]*3;for(let k=0;k<3;k++)P[i*3+k]+=skinN[v+k]*t;}}}}}
  for(const g of K.bits){let b=-1,m=0;for(const i of g){const d=(P[i*3]-T0[i*3])**2+(P[i*3+1]-T0[i*3+1])**2+(P[i*3+2]-T0[i*3+2])**2;if(d>m){m=d;b=i;}}if(b<0)continue;const d=[0,1,2].map(k=>P[b*3+k]-T0[b*3+k]);for(const i of g)for(let k=0;k<3;k++)P[i*3+k]=T0[i*3+k]+d[k];}
  if(brief)for(let r=0;r<2;r++){levelHem(K,P);for(let i=0;i<n;i++){if(K.P[i*3+1]>C.crotch+.06||far[i]>.9)continue;const x=P[i*3],y=P[i*3+1],z=P[i*3+2],v=at[i]=walk(C,X,at[i],x,y,z),d=(x-X[v*3])*skinN[v*3]+(y-X[v*3+1])*skinN[v*3+1]+(z-X[v*3+2])*skinN[v*3+2],g=.0045+ov[i];if(d<g&&d>-.05){const l=Math.max(.5,Math.hypot(skinN[v*3],skinN[v*3+2]));P[i*3]+=skinN[v*3]/l*(g-d);P[i*3+2]+=skinN[v*3+2]/l*(g-d);}}}
  // a long hem rests on the floor, never in it: the last hand's width is taken up evenly
  let fl=9,lw=9;for(let i=0;i<NB;i++)fl=Math.min(fl,X[i*3+1]);for(let i=0;i<n;i++)lw=Math.min(lw,P[i*3+1]);fl+=.014;if(lw<fl)for(let i=0;i<n;i++){const y=P[i*3+1],t=fl+.30;if(y<t)P[i*3+1]=fl+(y-lw)/(t-lw)*(t-fl);}
  if(K.band)for(let i=0;i<n;i++)if(K.band.low[i]){const v=at[i]*3;for(let k=0;k<3;k++)P[i*3+k]+=skinN[v+k]*(.006*sm(.02,.25,Math.hypot(P[i*3]-K.P[i*3],P[i*3+2]-K.P[i*3+2])));gr[i]=Math.max(gr[i],1.2);}
  if(K.sewn)for(const e of K.sewn){const [i,t,...d]=e;for(let k=0;k<3;k++){let m=d[k];for(const [j,q] of t)m+=P[j*3+k]*q;P[i*3+k]=m;}at[i]=at[t[0][0]];gr[i]=Math.min(gr[i],.5);if(ov)ov[i]=ov[t[0][0]];if(e.lift){const j=t[0][0]*3,v=at[i]*3,wide=q=>{let a=0,b=0;for(const o of A[q]){a+=Math.hypot(P[q*3]-P[o*3],P[q*3+1]-P[o*3+1],P[q*3+2]-P[o*3+2]);b+=Math.hypot(K.P[q*3]-K.P[o*3],K.P[q*3+1]-K.P[o*3+1],K.P[q*3+2]-K.P[o*3+2]);}return b?a/b:1;},u=sm(1.06,1.85,wide(t[0][0])),g=.0125*u;for(let k=0;k<3;k++)P[i*3+k]+=skinN[v+k]*g;gr[i]=.6+1.4*u;}}
  P.at=at;P.gr=gr;P.ov=ov;P.more=K.more||null;P.less=K.less||null;return P;}
function shortLeg(K){if(K.brief===undefined){let y=9;for(let i=0;i<K.n;i++)y=Math.min(y,K.P[i*3+1]);K.brief=y>K.C.crotch-.38;}return K.brief;}
function levelHem(K,P){const {C,A,n}=K,rim=K.rim??=rimOf(K);for(const sd of [1,-1]){const L=[];for(let i=0;i<n;i++)if(rim[i]&&K.P[i*3]*sd>0&&K.P[i*3+1]<C.crotch+.01)L.push(i);if(L.length<8)continue;const dy=i=>P[i*3+1]-K.P[i*3+1],m=L.map(dy).sort((a,b)=>a-b)[L.length>>1];let u=new Float32Array(n),any=0;for(const i of L){const d=m-.006-dy(i);if(d>0){u[i]=d;any=1;}}
    if(any)for(let r=0;r<14;r++){const c=u.slice();for(let i=0;i<n;i++)if(K.P[i*3]*sd>-.02&&K.P[i*3+1]<C.crotch+.05)for(const j of A[i])if(c[j]*.82>u[i]&&dy(i)+c[j]*.82<m+.004)u[i]=c[j]*.82;}for(let i=0;i<n;i++)P[i*3+1]+=u[i];}}
// a skirt falls from the widest place above it; it never tucks back in under the seat or the belly
function hang(K,Y,P){const C=Y.C,{n}=K,m=32,rows=60,y1=C.hip+.10;let y0=9;for(let i=0;i<n;i++)y0=Math.min(y0,K.P[i*3+1]);const dy=(y1-y0)/rows;if(dy<=0)return;const G=new Float32Array((rows+1)*m),R=i=>Math.hypot(P[i*3],P[i*3+2])-Math.hypot(K.P[i*3],K.P[i*3+2]),pos=i=>[cl((y1-K.P[i*3+1])/dy,0,rows),(Math.atan2(K.P[i*3],K.P[i*3+2])/Math.PI+1)/2*m];
  for(let i=0;i<n;i++){if(K.P[i*3+1]>y1)continue;const [r,a]=pos(i),k=Math.round(r)*m+Math.round(a)%m;G[k]=Math.max(G[k],R(i));}
  for(let r=0;r<=rows;r++){if(r)for(let a=0;a<m;a++)G[r*m+a]=Math.max(G[r*m+a],G[(r-1)*m+a]*.997);const row=G.slice(r*m,r*m+m);for(let a=0;a<m;a++)G[r*m+a]=(row[(a+m-1)%m]+2*row[a]+row[(a+1)%m])/4;}
  for(let i=0;i<n;i++){if(K.P[i*3+1]>y1)continue;const [r,a]=pos(i),q=Math.min(rows-1,r|0),u=r-q,b=(a|0)%m,v=a-(a|0),e=(x,y)=>G[x*m+y%m],g=(e(q,b)*(1-v)+e(q,b+1)*v)*(1-u)+(e(q+1,b)*(1-v)+e(q+1,b+1)*v)*u,d=(g-R(i))*sm(0,.06,y1-K.P[i*3+1]);if(d<=0)continue;const l=Math.hypot(P[i*3],P[i*3+2])||1;P[i*3]+=P[i*3]/l*d;P[i*3+2]+=P[i*3+2]/l*d;}}
// the finer points of the same garment (wearSmooth.js laySplit): a wide triangle can cut into a round place though its corners are clear of it
export function* clearG(K,Y,F,sub,at0,whole,gr,ov){const {C,X,skinN}=Y,n=F.length/3,at=new Int32Array(n),g=new Float32Array(n);at.set(at0);for(let i=0;i<K.n;i++)g[i]=Math.max(.0032+.008*K.over[i],Math.min(.03,K.h[i])*(gr?gr[i]*.92:.7))+(ov?Math.max(0,ov[i]-.0085*K.over[i])*.85:0);let m=K.n;for(const L of sub)for(let i=0;i<L.open.length;i++,m++){const a=L.A[i*4],b=L.A[i*4+1];at[m]=at[a];g[m]=(g[a]+g[b])/2;}
  for(let i=whole?0:K.n;i<n;i++){if(i%3000===0)yield;const x=F[i*3],y=F[i*3+1],z=F[i*3+2],v=at[i]=walk(C,X,at[i],x,y,z),d=(x-X[v*3])*skinN[v*3]+(y-X[v*3+1])*skinN[v*3+1]+(z-X[v*3+2])*skinN[v*3+2];if(d<g[i]&&d>-.06)for(let k=0;k<3;k++)F[i*3+k]+=skinN[v*3+k]*(g[i]-d);}F.at=at;return F;}
// trousers under a shirt: what lies well inside the shirt is never seen, so it is left out and can never come through it (F.at: the bit of skin under each point; the shirt's edge keeps a hand's breadth of trousers behind it)
const BINS=48,binOf=(x,z)=>Math.min(BINS-1,Math.floor((Math.atan2(x,z)/Math.PI+1)/2*BINS));
// where a shirt covers the body: the skin its points lie on, and how low its edge hangs all the way round
export function hiddenBelow(at,F,Y){const {ring:R,arm}=Y.C;let o=new Uint8Array(NB);for(const v of at)o[v]=1;const go=(n,to)=>{for(let r=0;r<n;r++){const c=o.slice();for(let i=0;i<NB;i++)if(c[i]!==to)for(const j of R[i])if(c[j]===to){o[i]=to;break;}}};go(3,1);go(4,0);
  const low=new Float32Array(BINS).fill(9),l2=low.slice();for(let i=0;i<at.length;i++){if(arm[at[i]]>.3)continue;const b=binOf(F[i*3],F[i*3+2]);low[b]=Math.min(low[b],F[i*3+1]);}
  for(let b=0;b<BINS;b++){const q=[-2,-1,0,1,2].map(k=>low[(b+k+BINS)%BINS]).filter(y=>y<9);l2[b]=q.length?Math.max(...q)+.025:9;}return {o,low:l2};}
export function without(F,S,T,at,D){const h=new Uint8Array(at.length),o=[];for(let i=0;i<at.length;i++)h[i]=D.o[at[i]]&&F[i*3+1]>D.low[binOf(F[i*3],F[i*3+2])]?1:0;for(let i=0;i<T.length;i+=3)if(!(h[S[T[i]]]&&h[S[T[i+1]]]&&h[S[T[i+2]]]))o.push(T[i],T[i+1],T[i+2]);return o;}
// a shirt's edge clears what is worn under it: where a waistband or a skirt stands further out than the hem, the hem is eased out over it, evenly round. Gives the moved points, or null if it clears already
export function overEdge(TF,tat,BF,D,Y){const {arm}=Y.C,M=96,HB=16,DY=.01,ang=(x,z)=>(Math.atan2(x,z)/Math.PI+1)/2*M,rb=new Float32Array(M*HB),need=new Float32Array(M),lowOf=(x,z)=>D.low[binOf(x,z)]-.025;
  for(let i=0;i<BF.length;i+=3){const x=BF[i],z=BF[i+2],h=Math.floor((BF[i+1]-lowOf(x,z)+.05)/DY);if(h<0||h>=HB)continue;const k=Math.floor(ang(x,z))%M,r=Math.hypot(x,z);for(let a=-1;a<2;a++)for(let b=-1;b<2;b++){const v=h+b;if(v<0||v>=HB)continue;const q=((k+a+M)%M)*HB+v;if(r>rb[q])rb[q]=r;}}
  let any=0;const near=i=>arm[tat[i/3]]<=.3;for(let i=0;i<TF.length;i+=3){if(!near(i))continue;const x=TF[i],z=TF[i+2],y=TF[i+1]-lowOf(x,z);if(y>.045||y<-.05)continue;const h=Math.floor((y+.05)/DY),k=Math.floor(ang(x,z))%M,d=rb[k*HB+h]+.004-Math.hypot(x,z);if(d>0&&d<.03){any=1;if(d>need[k])need[k]=d;}}
  if(!any)return null;let q=need;for(let r=0;r<3;r++){const n=q.slice();for(let k=0;k<M;k++)n[k]=Math.max(need[k],(q[(k+1)%M]+q[k]*2+q[(k+M-1)%M])/4);q=n;}
  const o=Float32Array.from(TF);for(let i=0;i<TF.length;i+=3){if(!near(i))continue;const x=TF[i],z=TF[i+2],y=TF[i+1]-lowOf(x,z),f=1-sm(.045,.10,y);if(f<=0)continue;const u=ang(x,z)-.5,k=Math.floor(u),t=u-k,p=(q[(k+M)%M]*(1-t)+q[(k+1)%M]*t)*f,l=Math.hypot(x,z)||1;o[i]+=x/l*p;o[i+2]+=z/l*p;}return o;}
export const clear=(...a)=>all(clearG(...a)),lay=(...a)=>all(layG(...a)),bind=(...a)=>all(bindG(...a)),bodyOf=(...a)=>all(bodyG(...a));
