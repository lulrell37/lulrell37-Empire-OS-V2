// Real hair (owner, 2026-12-26: "Go all out with the realism"): a few hundred guide hairs are combed, dropped and laid over THIS head, neck and shoulders, then thousands of thin locks
// follow them, each curling, twisting or braiding as the style asks. Every lock is a flat ribbon turned to the eye and split into single hairs by the shader. No pictures.
import * as THREE from 'three';
const TAU=Math.PI*2,cl=(v,a=0,b=1)=>v<a?a:v>b?b:v,sm=(a,b,v)=>{const t=cl((v-a)/(b-a));return t*t*(3-2*t);};
export {STYLES,isStrand} from './hairStyles.js';import {STYLES} from './hairStyles.js';
const rng=seed=>{let a=seed>>>0;return()=>{a=(a+0x6D2B79F5)>>>0;let t=a;t=Math.imul(t^(t>>>15),t|1);t^=t+Math.imul(t^(t>>>7),t|61);return((t^(t>>>14))>>>0)/4294967296;};};
// H: the sums (humanMesh.js); V,N: this body's points and which way they face; len: how long he set it (1 = as made); detail 0 = far away
export function growStrands(H,V,N,id,{len=1,seed=7,detail=1}={}){
  const S=STYLES[id],R=rng(seed),NB=N.length/3,T=H.tri,reg=H.reg,sc=i=>reg[i*8+7]/255,gi=H.gi;
  // the head: its middle, how high, how wide, where the ears and the front of the hair are
  let top=-9,ti=0;for(let i=0;i<NB;i++)if(V[i*3+1]>top){top=V[i*3+1];ti=i;}let ex=0,ey=0,ez=0,x0=9,z0=9,z1=-9,hz=-9,hy=0,lowS=9;for(let i=0;i<NB;i++){const y=V[i*3+1],z=V[i*3+2],x=V[i*3];if(y>top-.13&&Math.abs(x)<.12){z0=Math.min(z0,z);z1=Math.max(z1,z);}if(y>top-.15&&y<top-.08&&x>ex&&x<.13){ex=x;ey=y;ez=z;}if(sc(i)>.5&&Math.abs(x)<.014&&z>hz){hz=z;hy=y;}if(sc(i)>.5)lowS=Math.min(lowS,y);}
  const C=[0,top-.092,(z0+Math.min(z1,z0+.21))/2-.004],HW=ex-.014;
  // nearest body point, quickly
  const c=.026,G=new Map(),kk=(a,b,d)=>a*1048576+b*1024+d,f=v=>Math.floor(v/c)+512;for(let i=0;i<NB;i++){if(V[i*3+1]<top-.62||Math.abs(V[i*3])>.27)continue;const k=kk(f(V[i*3]),f(V[i*3+1]),f(V[i*3+2]));let a=G.get(k);if(!a)G.set(k,a=[]);a.push(i);}
  const near=(x,y,z)=>{let b=-1,m=.0011;const a=f(x),e=f(y),d=f(z);for(let i=-1;i<2;i++)for(let j=-1;j<2;j++)for(let k=-1;k<2;k++){const L=G.get(kk(a+i,e+j,d+k));if(L)for(const v of L){const q=(V[v*3]-x)**2+(V[v*3+1]-y)**2+(V[v*3+2]-z)**2;if(q<m){m=q;b=v;}}}return b;};
  const out=new Float32Array(3),push=(p,off)=>{const v=near(p[0],p[1],p[2]);if(v<0){const a=[p[0]-C[0],p[1]-C[1],p[2]-C[2]],l=Math.hypot(...a)||1;out[0]=a[0]/l;out[1]=a[1]/l;out[2]=a[2]/l;return false;}const a=N[v*3],b=N[v*3+1],d=N[v*3+2],q=(p[0]-V[v*3])*a+(p[1]-V[v*3+1])*b+(p[2]-V[v*3+2])*d;out[0]=a;out[1]=b;out[2]=d;if(q<off){p[0]+=a*(off-q);p[1]+=b*(off-q);p[2]+=d*(off-q);return true;}return false;};
  // where hair can start: spread evenly by area
  const tris=[],acc=[];let area=0;for(let t=0;t<T.length;t+=3){const a=T[t],b=T[t+1],d=T[t+2];if(a>=NB||b>=NB||d>=NB)continue;const w=(sc(a)+sc(b)+sc(d))/3;if(w<.12)continue;const u=[0,1,2].map(k=>V[b*3+k]-V[a*3+k]),v=[0,1,2].map(k=>V[d*3+k]-V[a*3+k]);area+=Math.hypot(u[1]*v[2]-u[2]*v[1],u[2]*v[0]-u[0]*v[2],u[0]*v[1]-u[1]*v[0])/2;tris.push(t);acc.push(area);}
  const topOnly=S.top||S.cut;const root=()=>{for(let tries=0;tries<60;tries++){const q=R()*area;let lo=0,hi=acc.length-1;while(lo<hi){const m=(lo+hi)>>1;if(acc[m]<q)lo=m+1;else hi=m;}const t=tris[lo];let u=R(),v=R();if(u+v>1){u=1-u;v=1-v;}const w=1-u-v,A=[T[t],T[t+1],T[t+2]],W=[w,u,v];const s=A.reduce((z,i,k)=>z+sc(i)*W[k],0);if(R()>sm(.22,.62,s))continue;const p=[0,1,2].map(k=>A.reduce((z,i,j)=>z+V[i*3+k]*W[j],0)),n=[0,1,2].map(k=>A.reduce((z,i,j)=>z+N[i*3+k]*W[j],0)),l=Math.hypot(...n);
      if(topOnly){const up=(p[1]-(ey+.012))/(top-ey-.012);if(R()>sm(.26,.50,up))continue;}return{p,n:n.map(v=>v/l),e:s};}return null;};
  const many=(n,gap)=>{const L=[],g2=new Map(),k3=(a,b,d)=>a+','+b+','+d;let fail=0;while(L.length<n&&fail<n*14){const r=root();if(!r)break;if(gap){const a=Math.floor(r.p[0]/gap),b=Math.floor(r.p[1]/gap),d=Math.floor(r.p[2]/gap);let ok=true;for(let i=-1;i<2&&ok;i++)for(let j=-1;j<2&&ok;j++)for(let k=-1;k<2&&ok;k++)for(const o of g2.get(k3(a+i,b+j,d+k))||[])if(Math.hypot(o.p[0]-r.p[0],o.p[1]-r.p[1],o.p[2]-r.p[2])<gap){ok=false;break;}if(!ok){fail++;continue;}const key=k3(a,b,d);if(!g2.has(key))g2.set(key,[]);g2.get(key).push(r);}L.push(r);}return L;};
  const SEG=Math.max(6,Math.round(S.seg*(detail?1:.5))),lenOf=S.len*len,partX=S.part||0;
  // ---- guides
  const guides=[],P3=SEG+1;const mk=(r,L,want,off,stiff=.55)=>{const g={r,x:new Float32Array(P3*3),n:new Float32Array(P3*3),L,side:r.p[0]>=partX?1:-1};const st=L/SEG,p=r.p.slice(),d=r.n.slice();for(let s=0;s<=SEG;s++){const t=s/SEG;push(p,s?off(t,r)+.017*sm(top-.235,top-.27,p[1]):-.001);g.x.set(p,s*3);g.n.set(out,s*3);const w=want(p,t,d,r,g),l=Math.hypot(...w)||1;for(let k=0;k<3;k++)d[k]+=(w[k]/l-d[k])*stiff;const q=Math.hypot(...d)||1;for(let k=0;k<3;k++){d[k]/=q;p[k]+=d[k]*st;}}guides.push(g);return g;};
  if(S.how==='rows'){// neat rows from the front of the hair over the head to the nape, then hanging
    const N_=S.g;for(let i=0;i<N_;i++){const an=((i+.5)/N_*2-1)*1.86,x=Math.sin(an)*HW,sx=Math.sign(an),ca=Math.cos(an),sa=Math.sin(an);let best=-1,bz=-9;for(let v=0;v<NB;v++){const a=V[v*3],b=V[v*3+1]-C[1];if(sc(v)>.42&&Math.abs(a*ca-b*sa)<.008&&a*sa+b*ca>.02&&V[v*3+2]>bz){bz=V[v*3+2];best=v;}}if(best<0)continue;const r={p:[x,V[best*3+1],V[best*3+2]],n:[N[best*3],N[best*3+1],N[best*3+2]],e:1};
      mk(r,S.len*.62+lenOf*.5,(p,t,d)=>{const over=p[1]>lowS+.004&&p[2]>C[2]-.2&&!(p[2]<C[2]-.03&&p[1]<lowS+.03);if(!over)return[sx*.02,-1,-.10];const n=[out[0],out[1],out[2]],off_=p[0]*ca-(p[1]-C[1])*sa,late=sm(-.02,-.09,p[2]-C[2]),b=[-ca*off_*26*(1-late)-p[0]*4*late,sa*off_*26*(1-late)-late*1.3,-1],k=b[0]*n[0]+b[1]*n[1]+b[2]*n[2];return[b[0]-n[0]*k,b[1]-n[1]*k,b[2]-n[2]*k];},()=>.0042,.8);}
  }else{
    const gap=S.grid?Math.sqrt(area/S.g)*.80:0,L0=many(S.g,gap),tie=S.tie&&(()=>{const a=S.tie,l=Math.hypot(...a),d=a.map(v=>v/l),p=[C[0]+d[0]*.1,C[1]+d[1]*.1,C[2]+d[2]*.1];push(p,.012);const v=near(...p);return{p:p.map((q,k)=>q+d[k]*.004),d,v};})();
    for(const r of L0){const sd=r.p[0]>=partX?1:-1,h=cl((r.p[1]-lowS)/(top-lowS)),v=.9+R()*.2;
      if(S.how==='out'){const o=[r.p[0]-C[0],(r.p[1]-C[1])*1.05+.01,r.p[2]-C[2]],l=Math.hypot(...o),e=lenOf*(.62+.38*sm(.0,.35,h))*mixE(r.e)*(.93+R()*.1);mk(r,e,(p,t)=>[o[0]/l,o[1]/l-S.fall*t,o[2]/l],()=>.002,.5);}
      else if(S.how==='comb'){const b=S.comb,s0=b[0]?1:0,e=lenOf*v*(S.cut?mixT(h):.75+.25*h);mk(r,e,(p,t,d)=>{const n=[out[0],out[1],out[2]],w=[b[0]*s0*(id==='pixie'?-1:1),b[1]+(1-t)*.0,b[2]],k=(w[0]*n[0]+w[1]*n[1]+w[2]*n[2])*.8;return[w[0]-n[0]*k,w[1]-n[1]*k-t*.25,w[2]-n[2]*k];},(t,q)=>.0015+S.lift*Math.sin(Math.min(1,t*1.5)*1.57)*sm(.2,.8,h)*(id==='quiff'?sm(C[2]-.05,C[2]+.06,q.p[2])*.9+.2:1),.42);}
      // a messy bun lets some go: at the temples and the nape, falling by themselves
      else if(S.strays&&R()<S.strays*sm(.030,.055,Math.abs(r.p[0]))*(r.p[2]>C[2]+.012&&h<.75?1:h<.16?.5:0)){const L=S.strayLen*(.55+R()*.6),k1=R()*6,bow=.5+R();mk(r,L,(p,t)=>{const s_=Math.sign(r.p[0]);return[s_*(.55*(1-t)+.22*Math.sin(t*5+k1)*bow),-1,.10*Math.cos(t*4+k1)+(r.p[2]>C[2]?.12*(1-t):-.2)];},()=>.006,.35);guides[guides.length-1].stray=1;}
      else if(S.how==='tie'){// pulled flat to the tie, through it, then free
        const q=tie.p,dist=Math.hypot(q[0]-r.p[0],q[1]-r.p[1],q[2]-r.p[2])*1.12+.004,e=dist+lenOf*v,g={r,x:new Float32Array(P3*3),n:new Float32Array(P3*3),L:e,side:1,tie:dist/e};const a1=R()*TAU,a2=Math.acos(1-2*R()*(S.puff?.92:1)),K=S.puff||S.bun?0:1;const p=r.p.slice(),n1=Math.max(4,Math.round(SEG*(K?.42:.45)));
        for(let s=0;s<=n1;s++){const t=s/n1,z=t*t*(3-2*t)*.35+t*.65,m=[0,1,2].map(k=>r.p[k]+(q[k]-r.p[k])*z);if(s&&s<n1)push(m,.0035+.004*t);else if(!s)push(m,-.001);g.x.set(m,s*3);g.n.set(out,s*3);}
        const D=tie.d,u=[-D[1],D[0],0],ul=Math.hypot(...u);if(ul<.1){u[0]=1;u[1]=0;}else for(let k=0;k<3;k++)u[k]/=ul;const w=[D[1]*u[2]-D[2]*u[1],D[2]*u[0]-D[0]*u[2],D[0]*u[1]-D[1]*u[0]];
        const m=q.slice(),d=D.slice(),L=lenOf*v,st=L/(SEG-n1),jr=[(R()-.5),(R()-.5),(R()-.5)];
        for(let s=n1+1;s<=SEG;s++){const t=(s-n1)/(SEG-n1);let y;if(S.puff){const rr=lenOf*.82,cz=Math.cos(a2),sz=Math.sin(a2),o=[0,1,2].map(k=>D[k]*cz+(u[k]*Math.cos(a1)+w[k]*Math.sin(a1))*sz),mid=q.map((z,k)=>z+D[k]*rr*.62);y=mid.map((z,k)=>z-D[k]*rr*.62*(1-sm(0,.4,t))+o[k]*rr*t*(.9+R()*.03));g.n.set(o,s*3);}
          else if(S.bun){const RR=S.bun,ms=S.mess||0,ph=a1+t*TAU*(1.6+ms*Math.cos(a2)*.7),th=a1*2+t*TAU*2.4+ms*a2,rr=RR*(.40+.12*Math.sin(a2*3)+ms*.16*Math.sin(t*9+a1*5)+ms*.10*Math.cos(a1*3)),o=[0,1,2].map(k=>(u[k]*Math.cos(ph)+w[k]*Math.sin(ph))),mid=q.map((z,k)=>z+D[k]*RR*.55);const nn=o.map((z,k)=>z*Math.cos(th)+D[k]*Math.sin(th));y=mid.map((z,k)=>z+(o[k]*RR*.62+nn[k]*rr*1.)*sm(0,.12,t));g.n.set(nn,s*3);}
          else{for(let k=0;k<3;k++)d[k]+=((k===1?-1:D[k]*.18+jr[k]*.18)-d[k])*(t<.12?.10:.30);const l=Math.hypot(...d);for(let k=0;k<3;k++)m[k]+=d[k]/l*st;push(m,.024);y=m;const o=[0,1,2].map(k=>jr[k]*2+D[k]*.7),ol=Math.hypot(...o);g.n.set(o.map(z=>z/ol),s*3);const fat=.026*Math.sin(Math.min(1,t*3)*1.57)*(1-t*.55);y=m.map((z,k)=>z+jr[k]*2*fat);}
          g.x.set(y,s*3);}guides.push(g);}
      // baby hairs brushed down onto the forehead and swept back up
      else if(S.edges&&r.p[2]>C[2]+.045&&r.e<.80&&Math.abs(r.p[0])>.018&&Math.abs(r.p[0])<.062&&R()<S.edges){const k1=.8+R()*.4;mk(r,.046*k1,(p,t)=>{const n=[out[0],out[1],out[2]],a=-1.45+3.5*t,w=[sd*(Math.cos(a)*.9+.25),Math.sin(a),0],k=w[0]*n[0]+w[1]*n[1];return[w[0]-n[0]*k,w[1]-n[1]*k,-n[2]*k];},()=>.0011,.75);guides[guides.length-1].stray=2;}
      else{const e=lenOf*(id==='curls'||id==='tapered'?.78+R()*.4:.94+R()*.12)*(S.cut?mixT(h):1),fr=sm(C[2]+.035,C[2]+.075,r.p[2]),back=1-fr;
        mk(r,e,(p,t)=>{const y=p[1],n=[out[0],out[1],out[2]],ax=Math.abs(p[0]-partX);let w=[sd*(1.1*(1-t)*sm(.09,.0,ax)+.16)*sm(C[2]-.075,C[2]+.03,p[2])-p[0]*2.2*sm(C[2]-.01,C[2]-.07,p[2]),-S.fall-.05,-.32*back-.28*(1-t)*fr];
          // off the face: it parts like a curtain, never over the eyes
          const face=sm(C[2]+.02,C[2]+.06,p[2])*sm(hy+.02,hy-.03,y)*sm(top-.33,top-.27,y);w[0]+=Math.sign(p[0]||sd)*Math.max(0,HW*.92-Math.abs(p[0]))*70*face;w[2]-=face*.5;
          if(S.fall<.9&&t<.45){w[0]+=n[0]*(1-S.fall)*1.2;w[1]+=n[1]*(1-S.fall)*1.2;w[2]+=n[2]*(1-S.fall)*1.2;}
          if(S.under&&t>.72){w[0]-=n[0]*1.1;w[2]-=n[2]*1.1;}
          if(S.front&&r.p[2]>C[2]-.035){const k=sm(top-.13,top-.20,y);w[2]+=k*(p[2]<C[2]+.075?1.3:.12);if(y<top-.25)w[0]-=Math.sign(p[0])*.35*sm(.05,.10,Math.abs(p[0]));}else if(y<top-.24)w[2]+=(p[2]<C[2]?-.05:.12);return w;},(t,q)=>.0022+(S.lift||0)*Math.sin(Math.min(1,t*2.4)*1.57)*(.4+.6*h)+(S.braid||S.rope?.003:0),S.fall<.6?.4:.5);}}}
  // hair hangs together: each guide takes most of its shape from those growing round it on its own side of the part, so no lone lock splits off and leaves the temple bare
  if(S.how==='fall'&&!S.grid)for(let it=0;it<3;it++){const nx=guides.map(g=>{if(g.stray)return g.x;const o=new Float32Array(P3*3);let W=0;const rp=g.r.p;for(const h of guides){if(h.side!==g.side||h.stray)continue;const d2=(h.r.p[0]-rp[0])**2+(h.r.p[1]-rp[1])**2+(h.r.p[2]-rp[2])**2;if(d2>.0016)continue;const w=Math.exp(-d2/.00036);W+=w;for(let s=0;s<P3;s++)for(let k=0;k<3;k++)o[s*3+k]+=w*(h.x[s*3+k]-h.r.p[k]);}for(let s=0;s<P3;s++)for(let k=0;k<3;k++)o[s*3+k]=g.x[s*3+k]+(rp[k]+o[s*3+k]/W-g.x[s*3+k])*.75*sm(0,.12,s/SEG);return o;});
    guides.forEach((g,i)=>{if(g.stray)return;for(let s=1;s<P3;s++){const p=[nx[i][s*3],nx[i][s*3+1],nx[i][s*3+2]];{const fc=sm(C[2]+.015,C[2]+.05,p[2])*sm(hy+.012,hy-.035,p[1])*sm(top-.33,top-.27,p[1]),w=HW*(.99+.05*sm(hy-.03,hy-.09,p[1])),ax=Math.abs(p[0]);if(fc>0&&ax<w){p[0]+=g.side*(w-g.side*p[0])*fc;p[2]-=.012*fc;}}push(p,.0022+(S.lift||0)*Math.sin(Math.min(1,s/SEG*2.4)*1.57)*.7+.017*sm(top-.235,top-.27,p[1]));g.x.set(p,s*3);g.n.set(out,s*3);}});}
  function mixE(e){return .35+.65*sm(.35,.95,e);}function mixT(h){return .22+.78*sm(.42,.80,h);}
  // which way out is, evened along each guide: a wave keeps its own plane where the hair leaves the shoulder, instead of jumping about
  if(S.wave)for(const g of guides)for(let it=0;it<8;it++){const o=g.n.slice();for(let s=1;s<P3;s++){const e=Math.min(P3-1,s+1),v=[0,1,2].map(k=>o[(s-1)*3+k]+o[s*3+k]*2+o[e*3+k]),l=Math.hypot(...v)||1;for(let k=0;k<3;k++)g.n[s*3+k]=v[k]/l;}}
  // ---- the locks
  const kids=S.how==='rows'||S.grid,per=kids?Math.round(S.n/S.g):0,nn=Math.round((kids?guides.length*per:S.n)*(detail?1:.4)),RG=2*(SEG+1),x=new Float32Array(nn*RG*3),tg=new Float32Array(nn*RG*4),no=new Float32Array(nn*RG*3),da=new Float32Array(nn*RG*4),si=new Uint16Array(nn*RG*4),sw=new Float32Array(nn*RG*4),ix=new Uint32Array(nn*SEG*6);let q=0,qi=0,made=0;
  // guides by place, for the nearest one
  const near3=(r,tied)=>{let b=null,m=9,b2=null,m2=9;const sd=r.p[0]>=partX?1:-1;for(const g of guides){if(S.how==='fall'&&g.side!==sd||tied&&g.stray)continue;const d=(g.r.p[0]-r.p[0])**2+(g.r.p[1]-r.p[1])**2+(g.r.p[2]-r.p[2])**2;if(d<m){b2=b;m2=m;b=g;m=d;}else if(d<m2){b2=g;m2=d;}}return[b,b2,Math.sqrt(m)/(Math.sqrt(m)+Math.sqrt(m2)+1e-9)];};
  const Y=new Float32Array(P3*3),hd=gi.Head,nk=gi.neck_01??hd,sp=gi.spine_03??nk,clump=S.clump||0,fz=S.frizz||0;
  for(let i=0;i<nn;i++){let g,g2=null,mx=0,rx=[0,0,0],k3=0,layer=R();if(kids){g=guides[Math.floor(i/per)];if(!g)break;k3=i%per;}else{const r=root();if(!r)break;[g,g2,mx]=near3(r,S.strays?R()>.10:S.edges?R()>.5:false);if(!g)break;if(!g2||S.how==='tie')mx=0;rx=[r.p[0]-g.r.p[0],r.p[1]-g.r.p[1],r.p[2]-g.r.p[2]];if(S.how==='tie'){const D=Math.hypot(...rx);if(D>.03){i--;continue;}}}
    const ph=(kids?0:S.loose?R()*TAU:guides.indexOf(g)*2.399+(R()-.5)*.9),own=[R()-.5,R()-.5,R()-.5],lk=.80+.2*R(),dir=guides.indexOf(g)%2?1:-1,rad=.5+R();
    for(let s=0;s<=SEG;s++){const t=s/SEG,o=s*3;const nxt=Math.min(SEG,s+1)*3,prv=Math.max(0,s-1)*3;let T0=[g.x[nxt]-g.x[prv],g.x[nxt+1]-g.x[prv+1],g.x[nxt+2]-g.x[prv+2]];const tl=Math.hypot(...T0)||1;T0=T0.map(v=>v/tl);const nn_=[g.n[o],g.n[o+1],g.n[o+2]];let U=[T0[1]*nn_[2]-T0[2]*nn_[1],T0[2]*nn_[0]-T0[0]*nn_[2],T0[0]*nn_[1]-T0[1]*nn_[0]];const ul=Math.hypot(...U)||1;U=U.map(v=>v/ul);const B=[U[1]*T0[2]-U[2]*T0[1],U[2]*T0[0]-U[0]*T0[2],U[0]*T0[1]-U[1]*T0[0]];
      let a=0,b=0,dx=0,dy=0,dz=0;const S_=t*g.L;
      if(S.braid&&kids){// three ropes over and under, each a few locks
        const w=k3%3,th=S_/S.braid[1]*TAU+w*TAU/3,A=S.braid[0]*(S.how==='rows'?(.72+.28*sm(0,.12,t))*(1-.35*t):1-.3*t)*sm(1.02,.93,t),j=Math.floor(k3/3),sub=(j+.5)/Math.max(1,per/3)*TAU+th*.5;a=A*Math.sin(th)+A*.42*Math.cos(sub);b=A*.5*Math.sin(2*th)+A*.36*Math.sin(sub)+(S.how==='rows'?A*.1:0);}
      else if(S.rope&&kids){const A=S.rope*(1-.25*t)*(.9+.16*Math.sin(S_*260+i%7+guides.indexOf(g)*3))*sm(1.01,.95,t),z=k3/per*TAU+S_*70*dir;a=A*.72*Math.cos(z);b=A*.72*Math.sin(z);}
      else{const k=(1-clump*sm(.04,.45,t));dx=rx[0]*k;dy=rx[1]*k;dz=rx[2]*k;if(S.curl){const e=S.curl[0]*sm(0,.16,t)*(S.loose?rad:.82+.3*rad),z=ph+S_/S.curl[1]*TAU*dir;a+=e*Math.cos(z);b+=e*Math.sin(z);}
        if(S.wave&&!g.stray){const z=S.front?(top-g.x[o+1])/S.wave[1]*TAU+g.x[o]*g.side*9+own[0]*.5:S_/S.wave[1]*TAU+(S.how==='tie'?0:g.r.p[0]*5+g.r.p[2]*4),e=S.wave[0]*sm(.12,.4,t);a+=e*Math.sin(z);b+=e*.4*Math.cos(z);}
        if(S.thick)b+=layer*S.thick*sm(0,.22,t);else if(S.how==='tie'&&!S.puff)b+=layer*.0030;if(g.stray===1){a+=(.006+.010*own[0])*Math.sin(t*g.L/(.075+.03*own[1])*TAU+ph)*sm(.1,.4,t)+own[2]*.030*t;b+=own[1]*.022*t;}a+=own[0]*fz*.010*t*t;b+=own[1]*fz*.010*t*t;}
      if(kids){a+=own[0]*fz*.0016;b+=own[1]*fz*.0016;}
      for(let c_=0;c_<3;c_++){let v=g.x[o+c_];if(mx&&!S.curl)v+=(g2.x[o+c_]-v)*mx*.5*(1-clump);Y[o+c_]=v+U[c_]*a+B[c_]*b+(c_===0?dx:c_===1?dy:dz);}
      // never inside the neck or a shoulder
      if(!S.braid&&!S.rope&&s>1&&t>.3){const p=[Y[o],Y[o+1],Y[o+2]],v=near(...p);if(v>=0){const m0=.003+.013*sm(top-.235,top-.27,p[1]),d=(p[0]-V[v*3])*N[v*3]+(p[1]-V[v*3+1])*N[v*3+1]+(p[2]-V[v*3+2])*N[v*3+2];if(d<m0){Y[o]+=N[v*3]*(m0-d);Y[o+1]+=N[v*3+1]*(m0-d);Y[o+2]+=N[v*3+2]*(m0-d);}}}}
    const v0=q,rn=R(),shade=S.loose||S.puff?0:layer;for(let s=0;s<=SEG;s++){const t=s/SEG,o=s*3,nx=Math.min(SEG,s+1)*3,pv=Math.max(0,s-1)*3;let a=Y[nx]-Y[pv],b=Y[nx+1]-Y[pv+1],c_=Y[nx+2]-Y[pv+2];const l=Math.hypot(a,b,c_)||1;a/=l;b/=l;c_/=l;
      // which way the light sees it: outward from the head, or round its own braid
      let m=[Y[o]-g.x[o],Y[o+1]-g.x[o+1],Y[o+2]-g.x[o+2]],ml=Math.hypot(...m),r3=[g.n[o],g.n[o+1],g.n[o+2]];if((S.braid||S.rope)&&ml>1e-5)r3=r3.map((v,k)=>v*.45+m[k]/ml*.8);const dk=r3[0]*a+r3[1]*b+r3[2]*c_;r3=[r3[0]-a*dk,r3[1]-b*dk,r3[2]-c_*dk];const rl=Math.hypot(...r3)||1;
      const y=Y[o+1],k=cl((lowS-.03-y)/.14),inner=S.loose||S.puff?sm(.25,.95,t)*.75+.25:(S.braid||S.rope)?(.55+.45*cl((m[0]*g.n[o]+m[1]*g.n[o+1]+m[2]*g.n[o+2])/.004*.5+.5)):.42+.58*shade;
      for(const e of [-1,1]){x.set([Y[o],Y[o+1],Y[o+2]],q*3);tg.set([a,b,c_,e],q*4);no.set([r3[0]/rl,r3[1]/rl,r3[2]/rl],q*3);da.set([t*lk<1?t:1,rn,inner,S.w*(.8+.4*rn)*(S.braid||S.rope?1:(1-.35*t)*(S.mess||S.front?(.22+.78*sm(0,.07,t))*(S.front?1-.45*sm(.7,1,t):1):1))],q*4);si.set([hd,nk,sp,0],q*4);sw.set([1-k*.95,k*.35,k*.6,0],q*4);q++;}
      if(s<SEG){const u=v0+s*2;ix.set([u,u+1,u+2,u+1,u+3,u+2],qi);qi+=6;}}made++;}
  const geo=new THREE.BufferGeometry(),A=(n,a,k)=>geo.setAttribute(n,new THREE.BufferAttribute(a.subarray(0,q*k),k));A('position',x,3);A('normal',no,3);A('aT',tg,4);A('aH',da,4);A('skinIndex',si,4);A('skinWeight',sw,4);geo.setIndex(new THREE.BufferAttribute(ix.subarray(0,qi),1));geo.boundingSphere=new THREE.Sphere(new THREE.Vector3(...C),.7);geo.userData={locks:made,guides:guides.length,scalp:S.scalp??.85,cut:S.cut||null};return geo;}

const VERT=`attribute vec4 aT;attribute vec4 aH;varying vec4 vH;varying float vS;varying vec3 vT;varying float vFade;varying float vW;uniform float uPx;
`,WIDE=`{vec3 tt=aT.xyz;
#ifdef USE_SKINNING
tt=mat3(boneMatX)*tt*skinWeight.x+mat3(boneMatY)*tt*skinWeight.y+mat3(boneMatZ)*tt*skinWeight.z;
#endif
tt=normalize((modelViewMatrix*vec4(tt,0.)).xyz);vT=tt;vH=aH;vS=aT.w;vec2 sd=vec2(-tt.y,tt.x);float sl=length(sd);sd=sl>1e-4?sd/sl:vec2(1.,0.);float px=-mvPosition.z*uPx/projectionMatrix[1][1];if(projectionMatrix[2][3]==0.)px=0.;float w=aH.w*.5*mix(.45,1.,smoothstep(0.,.10,aH.x)),W=max(w,px*.75);vFade=clamp(w/W,.12,1.);vW=W/max(px,1e-6);mvPosition.xy+=sd*W*aT.w;gl_Position=projectionMatrix*mvPosition;}`;
const FRAG=`varying vec4 vH;varying float vS;varying vec3 vT;varying float vFade;varying float vW;uniform float uFine;
float hq(float p){return fract(sin(p*127.1)*43758.5453);}
float hairA(out float shade){float t=vH.x,r=vH.y,n=uFine,wob=.18*sin(t*(18.+r*30.)+r*40.)*smoothstep(0.,.4,t);float u=(vS*.5+.5)*n+wob*1.4,i=floor(u),f=fract(u)-.5,h=hq(i+r*91.7),e=.72+.28*hq(i*3.1+r*17.);float a=(1.-smoothstep(.26,.50,abs(f)))*(1.-smoothstep(e-.05,e+.01,t))*step(0.,i)*step(i,n-1.);shade=.70+.6*h;float many=smoothstep(2.4,.9,vW/n);return mix(a,(1.-smoothstep(.72,1.,t))*(1.-.35*abs(vS)),many);}
`;
export function strandMaterial(S){const U={uPx:{value:2/1000},uFine:{value:S.braid||S.rope?5:4},uRoot:{value:new THREE.Color('#0b0807')},uTip:{value:new THREE.Color('#0b0807')},uDull:{value:S.dull||0},uShine:{value:S.loose||S.puff?.45:S.curl?.75:1}};
  const m=new THREE.MeshStandardMaterial({color:0xffffff,roughness:.55,metalness:0,envMapIntensity:.5,side:THREE.DoubleSide,alphaToCoverage:true});m.name='hair3';m.userData.U=U;
  m.onBeforeCompile=s=>{Object.assign(s.uniforms,U);s.vertexShader=VERT+s.vertexShader.replace('#include <project_vertex>','#include <project_vertex>\n'+WIDE);
    s.fragmentShader=FRAG+'uniform vec3 uRoot,uTip;uniform float uDull,uShine;float gHs;\n'+s.fragmentShader.replace('#include <map_fragment>',`{float hs;float a=hairA(hs)*vFade*smoothstep(-.02+.05*fract(vH.y*7.),.035+.07*fract(vH.y*7.),vH.x+.018);if(a<.06)discard;gHs=hs;vec3 c=mix(uRoot,uTip,smoothstep(.15,.95,vH.x));c*=hs*mix(.30,1.,vH.z)*mix(.55,1.,smoothstep(0.,.10,vH.x));c+=vec3(.006,.0046,.0038)*hs*vH.z;diffuseColor=vec4(c,min(1.,a*1.25));}`)
      .replace('#include <normal_fragment_begin>','#include <normal_fragment_begin>\nnormal=normalize(vNormal);if(dot(normal,normalize(vViewPosition))<0.)normal=normalize(normal-1.6*dot(normal,normalize(vViewPosition))*normalize(vViewPosition));')
      .replace('#include <lights_physical_pars_fragment>',`#include <lights_physical_pars_fragment>
void RE_Direct_Hair(const in IncidentLight directLight,const in vec3 geometryPosition,const in vec3 geometryNormal,const in vec3 geometryViewDir,const in vec3 geometryClearcoatNormal,const in PhysicalMaterial material,inout ReflectedLight reflectedLight){
 vec3 L=directLight.direction,T=normalize(vT),H=normalize(L+geometryViewDir);float nl=dot(geometryNormal,L),tl=dot(T,L),wrap=clamp(nl*.72+.28,0.,1.),jit=(gHs-1.)*.22;
 vec3 t1=normalize(T+geometryNormal*(-.10+jit)),t2=normalize(T+geometryNormal*(.16+jit));float a=dot(t1,H),b=dot(t2,H),s1=pow(max(0.,1.-a*a),mix(70.,24.,uDull)),s2=pow(max(0.,1.-b*b),mix(16.,8.,uDull));float vis=smoothstep(-.15,.45,nl)*vH.z;
 reflectedLight.directDiffuse+=directLight.color*material.diffuseColor*(wrap*sqrt(max(0.,1.-tl*tl))*.42);
 reflectedLight.directSpecular+=directLight.color*vis*uShine*(1.-uDull*.8)*(vec3(.030)*s1+(material.diffuseColor*1.6+.004)*s2*.55);
 float back=pow(max(0.,dot(-geometryViewDir,L)),5.);reflectedLight.directSpecular+=directLight.color*(material.diffuseColor*.8+.003)*back*.6;}
#undef RE_Direct
#define RE_Direct RE_Direct_Hair`).replace('#include <opaque_fragment>',`reflectedLight.indirectSpecular*=vH.z*.35*(1.-uDull*.7);{// in shade there is no sun to shine on it: the open sky lays a long soft band on the strands that lie across it
 vec3 sky=reflectedLight.indirectDiffuse/max(material.diffuseColor*RECIPROCAL_PI,vec3(1e-5)),V=normalize(vViewPosition),Up=normalize((viewMatrix*vec4(0.,1.,0.,0.)).xyz),T=normalize(vT),Hs=normalize(Up*1.1+V);float jit=(gHs-1.)*.30;
 float c1=dot(normalize(T+normal*(.05+jit)),Hs),c2=dot(normalize(T+normal*(.22+jit)),Hs),b1=pow(max(0.,1.-c1*c1),mix(20.,9.,uDull)),b2=pow(max(0.,1.-c2*c2),5.),up=.30+.70*smoothstep(-.45,.75,dot(normal,Up));
 reflectedLight.indirectSpecular+=sky*(vec3(.034,.0325,.031)*b1*(.55+.9*hq(gHs*37.))+vec3(.0060,.0056,.0053)+vec3(.0135,.0128,.0122)*(.35+1.1*hq(gHs*53.))*pow(max(0.,1.-pow(dot(normalize(T+normal*(.30+jit*1.6)),V),2.)),7.)*smoothstep(.25,.95,dot(normal,V))+material.diffuseColor*.22*b2)*uShine*(1.-uDull*.75)*up*vH.z;}
outgoingLight=reflectedLight.directDiffuse+reflectedLight.indirectDiffuse*mix(.35,1.,vH.z)+reflectedLight.directSpecular+reflectedLight.indirectSpecular;\n#include <opaque_fragment>`);};
  m.customProgramCacheKey=()=>'strand4';
  const d=new THREE.MeshDepthMaterial({depthPacking:THREE.RGBADepthPacking,side:THREE.DoubleSide});d.onBeforeCompile=s=>{Object.assign(s.uniforms,U);s.vertexShader=VERT+s.vertexShader.replace('#include <project_vertex>','#include <project_vertex>\n'+WIDE);s.fragmentShader=FRAG+s.fragmentShader.replace('#include <map_fragment>','{float hs;if(hairA(hs)<.4)discard;}');};d.customProgramCacheKey=()=>'strandD1';return{m,d};}
// how tall a pixel is, for the thinnest hair to stay whole: call when the picture's size changes (h = its real pixels)
export const pixelTall=(mat,h)=>{mat.userData.U.uPx.value=2/Math.max(200,h);};
