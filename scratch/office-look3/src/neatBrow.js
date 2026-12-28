// Neat brows (owner, 2026-12-26: "they are too bushy they need to be neat"): one clean line, full from the inner end to the arch, then tapering to a fine tail; soft where it starts.
// look.browSame 0-1: one thickness from end to end instead of tapering. look.browNeat 0-1; look.browThick -1 thin to 1 thick.
// Measured on the resting face, millimetres; the painted shape under the hairs and the hairs themselves both follow it.
const sm=(a,b,v)=>{const t=Math.min(1,Math.max(0,(v-a)/(b-a)));return t*t*(3-2*t);},Y0=1542.7;
const mid=x=>{const a=.128*(x-8),b=4.3-.325*(x-37),k=1.4,h=Math.max(0,Math.min(1,.5+.5*(b-a)/k));return Y0+b*(1-h)+a*h-k*h*(1-h);},half=(x,e=0)=>(3.45-.45*sm(12,34,x)-2.35*sm(34,56,x))*(1-e)+2.9*e;
const wide=t=>t<0?1+t*.55:1+t*.8;export const browNeat=l=>Math.max(l.browNeat||0,l.browSame||0,Math.min(1,Math.abs(l.browThick||0)*5));
export const NEAT_GLSL=`uniform float uNeat,uThick,uSame;float neatBrow(vec3 p,float n){float x=abs(p.x)*1000.,y=p.y*1000.,a=.128*(x-8.),b=4.3-.325*(x-37.),h=clamp(.5+.5*(b-a)/1.4,0.,1.),m=${Y0}+mix(b,a,h)-1.4*h*(1.-h),t=3.45-.45*smoothstep(12.,34.,x)-2.35*smoothstep(34.,56.,x); t=mix(t,2.9,uSame);t*=uThick<0.?1.+uThick*.55:1.+uThick*.8;float d=t-abs(y-m)+n*.35;
return smoothstep(-.25,.55,d)*smoothstep(8.2,16.,x+n*1.5)*(1.-smoothstep(54.,56.5,x))*step(.03,p.z);}
`;
// the hairs: fewer, laid flat along the line, none outside it
export function neatHairs(P,T,k,thick=0,e=0){const wd=wide(thick);const n=P.length/3,p=Int32Array.from({length:n},(_,i)=>i),f=i=>{while(p[i]!==i)i=p[i]=p[p[i]];return i;};for(let i=0;i<T.length;i+=3){p[f(T[i])]=f(T[i+1]);p[f(T[i+1])]=f(T[i+2]);}
  const o=Float32Array.from(P),c=new Map();for(let i=0;i<n;i++){const r=f(i);let a=c.get(r);if(!a)c.set(r,a=[]);a.push(i);}let j=0;for(const L of c.values()){j++;let x=0,y=0,z=0;for(const i of L){x+=Math.abs(P[i*3]);y+=P[i*3+1];z+=P[i*3+2];}x=x/L.length*1e3;y=y/L.length*1e3;z/=L.length;const m=mid(x),h=half(x,e)*wd,off=y-m,gone=(Math.sin(j*78.233)*43758.5453%1+1)%1<.35*k||x<11,to=m+Math.max(-h*.62,Math.min(h*.62,off*.55));
    for(const i of L){if(gone){o[i*3]=P[L[0]*3];o[i*3+1]=P[L[0]*3+1];o[i*3+2]=P[L[0]*3+2];continue;}const q=to+(P[i*3+1]*1e3-y)*.38,X=Math.abs(P[i*3])*1e3,M=mid(X),H=half(X,e)*wd*.95;const w=M+(P[i*3+1]*1e3-M)*wd;/* not neat: as it grew, only thicker or thinner */o[i*3+1]=(w+(Math.max(M-H,Math.min(M+H,q))-w)*k)/1e3;}}return o;}
// one brow hair in every `each`, whole hairs with their own points, for the simple version of a person
export function fewBrows(A,each){const P=A.browP,T=A.browT,n=P.length/3,p=Int32Array.from({length:n},(_,i)=>i),f=i=>{while(p[i]!==i)i=p[i]=p[p[i]];return i;};for(let i=0;i<T.length;i+=3){p[f(T[i])]=f(T[i+1]);p[f(T[i+1])]=f(T[i+2]);}
  const hair=new Map(),to=new Int32Array(n).fill(-1),keep=[],t=[];for(let i=0;i<T.length;i+=3){const r=f(T[i]);let h=hair.get(r);if(h===undefined)hair.set(r,h=hair.size);if(h%each)continue;for(let k=0;k<3;k++){const v=T[i+k];if(to[v]<0){to[v]=keep.length;keep.push(v);}t.push(to[v]);}}
  const cut=(a,w)=>{const o=new a.constructor(keep.length*w);keep.forEach((v,i)=>{for(let k=0;k<w;k++)o[i*w+k]=a[v*w+k];});return o;};
  return {browP:cut(P,3),browU:cut(A.browU,2),browI:cut(A.browI,4),browK:cut(A.browK,4),browT:new T.constructor(t)};}
