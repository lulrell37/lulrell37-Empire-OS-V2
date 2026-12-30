// The new people, the sums (owner, 2026-12-26: "1 male and female base… every new character starts from there"): one base body (tools/characters/ara_hq/base_game.py) + the
// sculpted shapes (shapeKit.js) -> joints where THAT body has them, the body turned to the game skeleton's stance, smoothed to 4x the points, and everything on it (brows, lashes,
// eyes, teeth, hair, clothes) following. No three.js here, so test-human.mjs checks it in node.
const TY={float32:Float32Array,uint16:Uint16Array,uint8:Uint8Array,uint32:Uint32Array};
export function readBin(buf){const n=new DataView(buf).getUint32(0,true),M=JSON.parse(new TextDecoder().decode(new Uint8Array(buf,4,n))),A={};for(const k in M.arrays){const [t,o,c]=M.arrays[k];A[k]=new TY[t](buf.slice(4+n+o,4+n+o+c*TY[t].BYTES_PER_ELEMENT));}return{M,A};}
export function readWear(buf){const n=new DataView(buf).getUint32(0,true),M=JSON.parse(new TextDecoder().decode(new Uint8Array(buf,4,n))),W={scale:M.scale};const t={I:Uint16Array,W:Float32Array,O:Float32Array,S:Uint16Array,U:Float32Array,T:Uint32Array,D:Uint16Array};for(const k in t){const [o,c]=M.tab[k];W[k]=new t[k](buf.slice(4+n+o,4+n+o+c*t[k].BYTES_PER_ELEMENT));}if(M.tab.V){const [o,c]=M.tab.V;W.V=new Uint16Array(buf.slice(4+n+o,4+n+o+c*2));}if(M.tab.F){const [o,c]=M.tab.F;W.F=new Float32Array(buf.slice(4+n+o,4+n+o+c*4));W.made=M.made;}return W;}
const NB=13380,qrot=(q,v)=>{const [x,y,z,w]=q,ix=w*v[0]+y*v[2]-z*v[1],iy=w*v[1]+z*v[0]-x*v[2],iz=w*v[2]+x*v[1]-y*v[0],iw=-x*v[0]-y*v[1]-z*v[2];return [ix*w+iw*-x+iy*-z-iz*-y,iy*w+iw*-y+iz*-x-ix*-z,iz*w+iw*-z+ix*-y-iy*-x];};
const qmul=(a,b)=>[a[0]*b[3]+a[3]*b[0]+a[1]*b[2]-a[2]*b[1],a[1]*b[3]+a[3]*b[1]+a[2]*b[0]-a[0]*b[2],a[2]*b[3]+a[3]*b[2]+a[0]*b[1]-a[1]*b[0],a[3]*b[3]-a[0]*b[0]-a[1]*b[1]-a[2]*b[2]];
// written in steps (function*), so a body can be made while the game runs without holding the picture (human.js slow()); all() does it at once
export const all=g=>{let q;do q=g.next();while(!q.done);return q.value;};
export class HumanMesh{
  constructor(bin,kit){this.kit=kit;const {M,A}=this.bin=bin;this.M=M;this.A=A;this.n=A.rest.length/3;const Q=A.quads,t=new Uint32Array(Q.length/4*6);for(let i=0,j=0;i<Q.length;i+=4){t[j++]=Q[i];t[j++]=Q[i+1];t[j++]=Q[i+2];t[j++]=Q[i];t[j++]=Q[i+2];t[j++]=Q[i+3];}this.tri=t;if(kit)kit.faces(t,A.rest.slice(0,NB*3));
    this.B=M.bones;this.name={};this.B.forEach((b,i)=>this.name[b.n]=i);
    // the game's skeleton at rest: each bone's own turn in the world, and where it stands
    this.skel=M.skel;const S=this.sk={};for(const s of M.skel)S[s.n]=s;const W=n=>{const s=S[n];if(!s)return{q:[0,0,0,1],p:[0,0,0]};if(!s.w){const u=W(s.p),d=qrot(u.q,s.t);s.w={q:qmul(u.q,s.r),p:u.p.map((v,k)=>v+d[k])};}return s.w;};for(const s of M.skel)W(s.n);
    this.order=[];const go=p=>{for(const s of M.skel)if(p===null?!S[s.p]:s.p===p){this.order.push(s.n);go(s.n);}};go(null);this.gi={};this.order.forEach((n,i)=>this.gi[n]=i);this.levels=[];}
  // every point of the body for these shapes, in the library's own pose (metres)
  // who = somebody already sculpted (base_person.py): their own points instead of the base's, and every slider still works on top
  shape(W,who){const out=new Float32Array(this.n*3),me=who?this.people&&this.people[who]:null;if(who&&!me)throw new Error('no body for '+who);this.kit.apply(me||this.A.rest,W||{},out,false,true);
    const body=out.subarray(0,NB*3);if(this.mend)for(let i=0;i<body.length;i++)body[i]+=this.mend[i];else this.kit.unfold(body,60);
    if(this.kit.smooths(W))this.slope(W,out,me||this.A.rest);return out;}
  // under the backside, towards smooth: the body with no crease at all is worked out once for this shape, mended, and the slider goes evenly from the creased body to that one, so letting go of it changes nothing (2026-12-28)
  slope(W,out,base){const K=['thigh/l-fold','thigh/r-fold'],S={...W};for(const k of K)if(S[k]<0)S[k]=-9;const n=NB*3,k=this.kit,id=JSON.stringify(S),c=this.even;let T=c&&c.id===id&&c.base===base?c.T:null;
    if(!T){if(this.mend){/* another slider is being pulled: at once, and mended when he lets go */T=out.slice();k.fold(S,T,base);}else{T=k.apply(base,S,new Float32Array(out.length));k.unfold(T.subarray(0,n),60);this.even={id,base,T};}}
    for(let i=0;i<n;i+=3){const w=W[K[out[i]>0?0:1]]||0,q=w<0?Math.min(1,-w/3):0;if(q)for(let a=i;a<i+3;a++)out[a]+=(T[a]-out[a])*q;}}
  // while a hand pulls (touchBody.js): where the folds of the shape he took hold of were smoothed out, that same smoothing is kept all the way, or the skin there would settle anew every frame and shiver
  mending(W){return all(this.mendingG(W));}
  *mendingG(W){const b=this.A.rest.subarray(0,NB*3),a=this.kit.apply(b,W||{},new Float32Array(NB*3),false,true),o=Float32Array.from(a);yield;for(let r=0;r<20&&this.kit.folded(o).length;r++){yield;this.kit.unfold(o,3);yield;}for(let i=0;i<o.length;i++)o[i]-=a[i];return o;}
  addPerson(buf){const k=new DataView(buf).getUint32(0,true),M=JSON.parse(new TextDecoder().decode(new Uint8Array(buf,4,k))),d=new Int16Array(buf.slice(4+k)),R=this.A.rest;if(M.n!==this.n||M.sex!==this.sex)throw new Error('person '+M.id+' is not on this body');const ps=this.people||(this.people={});for(const [k,at] of [[M.id,0],...(M.heels?[[M.id+'+heels',R.length]]:[])]){const o=ps[k]=new Float32Array(R.length);for(let i=0;i<o.length;i++)o[i]=R[i]+d[at+i]/32767*M.scale;}return ps[M.id];}
  mean(X,I){let x=0,y=0,z=0;for(const i of I){x+=X[i*3];y+=X[i*3+1];z+=X[i*3+2];}const n=I.length;return[x/n,y/n,z/n];}
  // its joints, and the turn of each of its bones to the game's stance -> a 3x4 matrix per bone; the game's joints on this very body
  pose(X){const B=this.B,J=[],P=[],m=new Float32Array(B.length*12),mul=(r,v)=>r?[r[0]*v[0]+r[1]*v[1]+r[2]*v[2],r[3]*v[0]+r[4]*v[1]+r[5]*v[2],r[6]*v[0]+r[7]*v[1]+r[8]*v[2]]:v;
    B.forEach((b,i)=>{const j=J[i]=this.mean(X,b.h);if(b.p<0)P[i]=j;else{const d=mul(B[b.p].r,[0,1,2].map(k=>j[k]-J[b.p][k]));P[i]=[0,1,2].map(k=>P[b.p][k]+d[k]);}
      const o=mul(b.r,j),r=b.r||[1,0,0,0,1,0,0,0,1];for(let a=0;a<3;a++){m[i*12+a*4]=r[a*3];m[i*12+a*4+1]=r[a*3+1];m[i*12+a*4+2]=r[a*3+2];m[i*12+a*4+3]=P[i][a]-o[a];}});
    const at=L=>[0,1,2].map(k=>L.reduce((s,n)=>s+P[this.name[n]][k],0)/L.length),G=this.sk,w=n=>G[n].w.p,mid=(a,b)=>a.map((v,k)=>(v+b[k])/2);
    const hip=mid(at(this.M.where.thigh_l),at(this.M.where.thigh_r)),off=mid(w('thigh_l'),w('thigh_r')).map((v,k)=>v-w('pelvis')[k]),pel=hip.map((v,k)=>v-off[k]);
    // stood on the floor, its hips over the game's own spot
    const posed=this.skin(X,m,NB);let low=1e9;for(let i=1;i<posed.length;i+=3)if(posed[i]<low)low=posed[i];const sh=[-pel[0],-low,w('pelvis')[2]-pel[2]];for(let i=0;i<B.length;i++)for(let a=0;a<3;a++)m[i*12+a*4+3]+=sh[a];
    const JP={},mv={};for(const n of this.order){const p=G[n].p,W=this.M.where[n],T=this.M.tail[n];let q=null;if(n==='pelvis')q=pel;else if(W)q=at(W);else if(T){const i=this.name[T],b=B[i],t=this.mean(X,b.t),d=mul(b.r,t.map((v,k)=>v-J[i][k]));q=P[i].map((v,k)=>v+d[k]);}
      if(n==='root'){JP[n]=w(n).slice();mv[n]=[0,0,0];continue;}JP[n]=q?q.map((v,k)=>v+sh[k]):w(n).map((v,k)=>v+(mv[p]||[0,0,0])[k]);mv[n]=JP[n].map((v,k)=>v-w(n)[k]);}
    // the skin is hung on the bones as it was sculpted, arms down at the sides (2026-12-26: it used to be turned to the clips' arms-out pose first and back again every frame, and that second
    // bending of an already bent shoulder is what made them square and puffed). flat = only the body's place; un[n] = the game bone's turn from the sculpted pose to the clips' own
    const pv=this.name['pelvis.L'],flat=new Float32Array(B.length*12),t=[3,7,11].map(k=>m[pv*12+k]);for(let i=0;i<B.length;i++){flat[i*12]=flat[i*12+5]=flat[i*12+10]=1;for(let a=0;a<3;a++)flat[i*12+a*4+3]=t[a];}
    const un={};for(const n of this.order){const L=this.M.where[n]?this.M.where[n][0]:this.M.tail[n],i=L===undefined?-1:this.name[L];if(i<0){un[n]=un[G[n].p]||[1,0,0,0,0,1,0,0,0,0,1,0];continue;}const o=Array.from(m.subarray(i*12,i*12+12));for(let a=0;a<3;a++)o[a*4+3]-=o[a*4]*t[0]+o[a*4+1]*t[1]+o[a*4+2]*t[2];un[n]=o;}
    return{m:flat,turn:m,un,JP,hip:JP.pelvis[1]/w('pelvis')[1]};}
  skin(X,m,n=this.n){const o=new Float32Array(n*3),wi=this.A.wi,ww=this.A.ww;for(let i=0;i<n;i++){const x=X[i*3],y=X[i*3+1],z=X[i*3+2];let a=0,b=0,c=0;for(let k=0;k<8;k++){const w=ww[i*8+k];if(!w)continue;const j=wi[i*8+k]*12;a+=w*(m[j]*x+m[j+1]*y+m[j+2]*z+m[j+3]);b+=w*(m[j+4]*x+m[j+5]*y+m[j+6]*z+m[j+7]);c+=w*(m[j+8]*x+m[j+9]*y+m[j+10]*z+m[j+11]);}o[i*3]=a;o[i*3+1]=b;o[i*3+2]=c;}return o;}
  // points that ride on others: own = its library points, I/K = which four body points and how much of each
  ride(X,P,I,K){const R=this.A.rest,o=new Float32Array(P);for(let i=0;i<P.length/3;i++)for(let k=0;k<4;k++){const w=K[i*4+k],j=I[i*4+k]*3;for(let a=0;a<3;a++)o[i*3+a]+=w*(X[j+a]-R[j+a]);}return o;}
  // …and turned with them (the weights of the points they ride on)
  carry(P,m,I,K,step=4){const wi=this.A.wi,ww=this.A.ww,o=new Float32Array(P.length);for(let i=0;i<P.length/3;i++){const x=P[i*3],y=P[i*3+1],z=P[i*3+2];let a=0,b=0,c=0,s=0;for(let k=0;k<step;k++){const u=Math.max(0,K[i*step+k]);if(!u)continue;const v=I[i*step+k]*8;for(let q=0;q<8;q++){const w=u*ww[v+q];if(!w)continue;const j=wi[v+q]*12;s+=w;a+=w*(m[j]*x+m[j+1]*y+m[j+2]*z+m[j+3]);b+=w*(m[j+4]*x+m[j+5]*y+m[j+6]*z+m[j+7]);c+=w*(m[j+8]*x+m[j+9]*y+m[j+10]*z+m[j+11]);}}o[i*3]=a/s;o[i*3+1]=b/s;o[i*3+2]=c/s;}return o;}
  // the game's four bones per point, off the library's eight per body point
  bones4(mix){return all(this.bones4G(mix));}
  *bones4G(mix){const G=this.gi,B=this.B,wi=this.A.wi,ww=this.A.ww,n=mix.length,I=new Uint16Array(n*4),W=new Float32Array(n*4);for(let i=0;i<n;i++){if(i%500===499)yield;const s=new Map();for(const [v,u] of mix[i]){if(u<=0)continue;for(let q=0;q<8;q++){const w=u*ww[v*8+q];if(w){const g=G[B[wi[v*8+q]].g];s.set(g,(s.get(g)||0)+w);}}}const L=[...s].sort((a,b)=>b[1]-a[1]).slice(0,4),t=L.reduce((a,b)=>a+b[1],0)||1;L.forEach(([g,w],k)=>{I[i*4+k]=g;W[i*4+k]=w/t;});}return{I,W};}
  // the mesh the game draws: smoothed `L` times (Catmull-Clark: 13,380 points, 53,000, …), head and body apart (each has a picture of its own). Worked out once.
  level(L){return this.levels[L]||all(this.levelG(L));}
  *levelG(L){if(this.levels[L])return this.levels[L];let Q,U,H,src,mix,parent=null;
    if(!L){Q=Uint32Array.from(this.A.quads);U=this.A.quv;H=this.A.qhead;mix=Array.from({length:NB},(_,i)=>[[i,1]]);src=Uint32Array.from({length:Q.length/4},(_,i)=>i);var np=NB;}
    else{const p=parent=yield* this.levelG(L-1),q=p.Q,nq=q.length/4,E=new Map(),ev=[],ef=[];const eid=(a,b,f)=>{const k=a<b?a*4194304+b:b*4194304+a;let e=E.get(k);if(e===undefined){e=ev.length;E.set(k,e);ev.push([a,b]);ef.push([f]);}else ef[e].push(f);return e;};const qe=new Uint32Array(q.length);
      for(let f=0;f<nq;f++){if(f%2000===0)yield;for(let k=0;k<4;k++)qe[f*4+k]=eid(q[f*4+k],q[f*4+(k+1)%4],f);}yield;
      const n=p.np,ne=ev.length;np=n+ne+nq;const vf=Array.from({length:n},()=>[]),ve=Array.from({length:n},()=>[]);for(let f=0;f<nq;f++)for(let k=0;k<4;k++)vf[q[f*4+k]].push(f);ev.forEach(([a,b],e)=>{ve[a].push(e);ve[b].push(e);});yield;
      // each new point = a weighted sum of old ones
      const st=[];const face=(m,f,w)=>{for(let k=0;k<4;k++){const v=q[f*4+k];m.set(v,(m.get(v)||0)+w/4);}},add=(m,v,w)=>m.set(v,(m.get(v)||0)+w);
      for(let v=0;v<n;v++){if(v%500===499)yield;const m=new Map(),be=ve[v].filter(e=>ef[e].length<2),k=vf[v].length;if(!k)add(m,v,1);else if(be.length){if(be.length===2){add(m,v,.75);for(const e of be)add(m,ev[e][0]===v?ev[e][1]:ev[e][0],.125);}else add(m,v,1);}
        else{for(const f of vf[v])face(m,f,1/(k*k));for(const e of ve[v]){add(m,ev[e][0],1/(k*k));add(m,ev[e][1],1/(k*k));}add(m,v,(k-3)/k);}st.push(m);}
      for(let e=0;e<ne;e++){if(e%1500===0)yield;const [a,b]=ev[e],m=new Map();if(ef[e].length===2){add(m,a,.25);add(m,b,.25);face(m,ef[e][0],.25);face(m,ef[e][1],.25);}else{add(m,a,.5);add(m,b,.5);}st.push(m);}for(let f=0;f<nq;f++){if(f%2000===0)yield;const m=new Map();face(m,f,1);st.push(m);}yield;
      let c=0;for(const m of st)c+=m.size;const S0=new Uint32Array(np+1),SI=new Uint32Array(c),SW=new Float32Array(c);c=0;for(let i=0;i<st.length;i++){if(i%4000===0)yield;S0[i]=c;for(const [v,w] of st[i]){SI[c]=v;SW[c++]=w;}}S0[np]=c;this._st=null;
      Q=new Uint32Array(nq*16);U=new Float32Array(nq*32);H=new Uint8Array(nq*4);src=new Uint32Array(nq*4);const u=p.U;for(let f=0;f<nq;f++){if(f%500===0)yield;const cu=[0,1].map(a=>(u[f*8+a]+u[f*8+2+a]+u[f*8+4+a]+u[f*8+6+a])/4);for(let k=0;k<4;k++){const g=f*4+k,pr=(k+3)%4;Q.set([q[f*4+k],n+qe[f*4+k],n+ne+f,n+qe[f*4+pr]],g*4);
          const a=[u[f*8+k*2],u[f*8+k*2+1]],nx=[u[f*8+(k+1)%4*2],u[f*8+(k+1)%4*2+1]],pv=[u[f*8+pr*2],u[f*8+pr*2+1]];U.set([...a,(a[0]+nx[0])/2,(a[1]+nx[1])/2,...cu,(a[0]+pv[0])/2,(a[1]+pv[1])/2],g*8);H[g]=p.H[f];src[g]=p.src[f];}}
      mix=[];for(const m of st){if(mix.length%1500===0)yield;const o=new Map();for(const [v,w] of m)for(const [z,y] of p.mix[v])o.set(z,(o.get(z)||0)+w*y);mix.push([...o]);}var S={S0,SI,SW};}
    // drawn points: a body point is split where two places of the picture meet
    const parts=[];for(const h of [0,1]){const key=new Map(),P=[],uv=[],T=[],F=[];for(let f=0;f<Q.length/4;f++){if(f%800===0)yield;if(H[f]!==h)continue;const c=[0,1,2,3].map(k=>{const v=Q[f*4+k],a=U[f*8+k*2],b=U[f*8+k*2+1],z=v+'_'+Math.round(a*65536)+'_'+Math.round(b*65536);let i=key.get(z);if(i===undefined){i=P.length;key.set(z,i);P.push(v);uv.push(a,b);}return i;});T.push(c[0],c[1],c[2],c[0],c[2],c[3]);F.push(src[f]);}
      const b=yield* this.bones4G(P.map(v=>mix[v]));parts.push({P:Uint32Array.from(P),uv:Float32Array.from(uv),T:Uint32Array.from(T),F:Uint32Array.from(F),I:b.I,W:b.W});}
    if(this.levels[L])return this.levels[L];return this.levels[L]={np,Q,U,H,src,mix,parent,S,body:parts[0],head:parts[1]};}
  refine(P,L){const l=this.level(L);if(!L)return P.length===l.np*3?P:P.slice(0,l.np*3);const p=this.refine(P,L-1),{S0,SI,SW}=l.S,o=new Float32Array(l.np*3);for(let i=0;i<l.np;i++){let x=0,y=0,z=0;for(let j=S0[i];j<S0[i+1];j++){const w=SW[j],v=SI[j]*3;x+=w*p[v];y+=w*p[v+1];z+=w*p[v+2];}o[i*3]=x;o[i*3+1]=y;o[i*3+2]=z;}return o;}
  normals(P,L){const Q=this.level(L).Q,N=new Float32Array(P.length);for(let i=0;i<Q.length;i+=4){const a=Q[i]*3,b=Q[i+1]*3,c=Q[i+2]*3,d=Q[i+3]*3,ux=P[c]-P[a],uy=P[c+1]-P[a+1],uz=P[c+2]-P[a+2],vx=P[d]-P[b],vy=P[d+1]-P[b+1],vz=P[d+2]-P[b+2],x=uy*vz-uz*vy,y=uz*vx-ux*vz,z=ux*vy-uy*vx;N[a]+=x;N[a+1]+=y;N[a+2]+=z;N[b]+=x;N[b+1]+=y;N[b+2]+=z;N[c]+=x;N[c+1]+=y;N[c+2]+=z;N[d]+=x;N[d+1]+=y;N[d+2]+=z;}
    for(let i=0;i<N.length;i+=3){const l=Math.sqrt(N[i]*N[i]+N[i+1]*N[i+1]+N[i+2]*N[i+2])||1;N[i]/=l;N[i+1]/=l;N[i+2]/=l;}return N;}
  // a garment (or hair) on this body: each of its points held off three of the body's, the gap scaled with the body's own size there
  wear(w,X){
    // a shoe keeps its own form: the whole of it is made longer, wider or narrower to the foot (never bent by single points)
    if(w.scale.box){const b=w.scale.box,n=w.I.length/3,o=new Float32Array(n*3),F=[1,-1].map(s=>{const q=[9,-9,9,-9];for(const v of w.D){const x=X[v*3]*s,z=X[v*3+2];if(x<=0||X[v*3+1]>.06)continue;q[0]=Math.min(q[0],x);q[1]=Math.max(q[1],x);q[2]=Math.min(q[2],z);q[3]=Math.max(q[3],z);}return q;});for(let i=0;i<n;i++){const s=w.O[i*3]>0?1:-1,q=F[s>0?0:1],kx=(q[1]-q[0]+.006)/(b[1]-b[0]+.006),kz=(q[3]-q[2]+.006)/(b[3]-b[2]+.006),y=w.O[i*3+1];o[i*3]=s*((q[0]+q[1])/2+(w.O[i*3]*s-(b[0]+b[1])/2)*kx);o[i*3+1]=y>0?y*(.35+.65*kz):y;o[i*3+2]=(q[2]+q[3])/2+(w.O[i*3+2]-(b[2]+b[3])/2)*kz;}return o;}
    const s=k=>{const q=w.scale[k],a={x:0,y:1,z:2}[k];return q?Math.abs(X[q[0]*3+a]-X[q[1]*3+a])*10/q[2]*.1:.1;},S=[s('x'),s('y'),s('z')],n=w.I.length/3,o=new Float32Array(n*3);
    for(let i=0;i<n;i++)for(let a=0;a<3;a++){let v=w.O[i*3+a]*S[a];for(let k=0;k<3;k++)v+=w.W[i*3+k]*X[w.I[i*3+k]*3+a];o[i*3+a]=v;}return o;}
  // a shoe or the foot of a boot is stiff: made once on the plain foot, then only longer, wider or higher with this one. Its sole goes under the foot, not round it
  // how big these feet are: across, along, and how low
  feet(P){const R=this.A.rest,f=this._foot||(this._foot=[1,-1].map(s=>{const o=[];for(let i=0;i<NB;i++)if(R[i*3]*s>0&&R[i*3+1]<.05)o.push(i);return o;}));return f.map(l=>{const q=[9,-9,9,-9,9];for(const v of l){q[0]=Math.min(q[0],P[v*3]);q[1]=Math.max(q[1],P[v*3]);q[2]=Math.min(q[2],P[v*3+2]);q[3]=Math.max(q[3],P[v*3+2]);q[4]=Math.min(q[4],P[v*3+1]);}return q;});}
  shoe(w,X){const R=this.A.rest;
    const fm=w._stiff||(w._stiff=new Map());let P=fm.get(this);if(!P)fm.set(this,P=w.F||this.wear(w,R));const o=new Float32Array(P.length),A=w.made?w.made.box:this.feet(R),K=this.feet(X).map((b,s)=>{const a=A[s],kx=(b[1]-b[0])/(a[1]-a[0]),kz=(b[3]-b[2])/(a[3]-a[2]);return[(a[0]+a[1])/2,(b[0]+b[1])/2,kx,(a[2]+a[3])/2,(b[2]+b[3])/2,kz,.35+.65*kz,b[4]-a[4]];});
    for(let i=0;i<P.length;i+=3){const k=K[P[i]>0?0:1];o[i]=k[1]+(P[i]-k[0])*k[2];o[i+1]=P[i+1]*(P[i+1]>0?k[6]:1)+k[7];o[i+2]=k[4]+(P[i+2]-k[3])*k[5];}o.rest=P;return o;}
  // the same smoothing for four numbers a point (weights)
  refine4(V,L){const q=[0,1].map(k=>{const a=new Float32Array(V.length/4*3);for(let i=0;i<V.length/4;i++){a[i*3]=V[i*4+k*2];a[i*3+1]=V[i*4+k*2+1];}return this.refine(a,L);}),n=q[0].length/3,o=new Float32Array(n*4);for(let i=0;i<n;i++){o[i*4]=q[0][i*3];o[i*4+1]=q[0][i*3+1];o[i*4+2]=q[1][i*3];o[i*4+3]=q[1][i*3+1];}return o;}
  wearMix(w){return Array.from({length:w.I.length/3},(_,i)=>[0,1,2].map(k=>[w.I[i*3+k],Math.max(0,w.W[i*3+k])]));}
}
export {NB};
