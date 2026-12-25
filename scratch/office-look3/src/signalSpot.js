// Where a junction's signal mast stands for the leg g coming in (g2 = the road across the junction, if there is one): on the pavement at the far side, or the near
// corner of a T. Where two streets meet at a sharp angle that spot lay in the other street, on its crosswalk (2026-12-25): it then moves back along its own street until it
// stands clear of every road. Checked by out/dt/poles.mjs
const right=t=>[-t[1],t[0]];
const inP=(p,P)=>{let c=false;for(let i=0,j=P.length-1;i<P.length;j=i++){const a=P[i],b=P[j];if((a[1]>p[1])!==(b[1]>p[1])&&p[0]<(b[0]-a[0])*(p[1]-a[1])/(b[1]-a[1])+a[0])c=!c;}return c;};
const dist=(L,p)=>{let m=1e9;for(let i=1;i<L.length;i++){const a=L[i-1],b=L[i],dx=b[0]-a[0],dz=b[1]-a[1],q=dx*dx+dz*dz,t=q?Math.max(0,Math.min(1,((p[0]-a[0])*dx+(p[1]-a[1])*dz)/q)):0;m=Math.min(m,Math.hypot(p[0]-a[0]-dx*t,p[1]-a[1]-dz*t));}return m;};
export function signalSpot(k,g,g2){const m=[-g.t[0],-g.t[1]],q=g2||g,e=q.e,o=g2?.6:.3,t0=g2?g2.t:m;
  const at=d=>{const s=q.atA?q.s+o+d:q.s-o-d,base=e.line.at(s);let t=t0;if(d){const l=e.line.tan(s),w=l[0]*t0[0]+l[1]*t0[1]<0?-1:1;t=[l[0]*w,l[1]*w];}const r=right(t);return {x:base[0]+r[0]*(e.hw+.9),z:base[1]+r[1]*(e.hw+.9),t,d};};
  const clear=a=>{const p=[a.x,a.z];return !inP(p,k.poly)&&k.legs.every(h=>dist(h.e.line.p,p)>h.e.hw+.55);};
  const first=at(0);if(clear(first))return first;for(let d=.5;d<=16;d+=.5){const a=at(d);if(clear(a))return a;}return first;}
