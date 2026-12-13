// Architecture kit for the photo-material city and estates (2026-12-12): every surface gets world-scale UVs (metres / tile), so the
// stone, slate and facade photos come out life-size. Draws into util.js Batches (one batch per material).
import * as THREE from 'three';
import {col} from './util.js';
const V=THREE.Vector3;const C=c=>c&&c.isColor?c:col(c||'#ffffff');
// quad with its normal worked out from the corners (a,b,c,d counter-clockwise seen from outside); uv given per corner
export function q(b,a,bb,c,d,uv,color,top){const A=new V(...a),e1=new V(...bb).sub(A);let n=e1.clone().cross(new V(...d).sub(A));if(n.lengthSq()<1e-10)n=e1.clone().cross(new V(...c).sub(A));if(n.lengthSq()<1e-10)n=new V(...c).sub(A).cross(new V(...d).sub(A));n.normalize();
  const base=b.p.length/3;b.p.push(...a,...bb,...c,...d);const c0=C(color),c1=top?C(top):c0;for(let k=0;k<4;k++){b.n.push(n.x,n.y,n.z);const cc=k<2?c0:c1;b.c.push(cc.r,cc.g,cc.b);}
  b.u.push(...uv[0],...uv[1],...uv[2],...uv[3]);b.i.push(base,base+1,base+2,base,base+2,base+3);}
// vertical wall face from (x0,z0) to (x1,z1), outward normal to the right of the direction of travel... a->b seen from outside goes left to right
export function face(b,x0,z0,x1,z1,y0,y1,tile,color,{u0=0,shade=.78}={}){const L=Math.hypot(x1-x0,z1-z0),c=C(color),c0=c.clone().multiplyScalar(shade);
  q(b,[x0,y0,z0],[x1,y0,z1],[x1,y1,z1],[x0,y1,z0],[[u0/tile,y0/tile],[(u0+L)/tile,y0/tile],[(u0+L)/tile,y1/tile],[u0/tile,y1/tile]],c0,c);}
export function top(b,x0,z0,x1,z1,y,tile,color){q(b,[x0,y,z1],[x1,y,z1],[x1,y,z0],[x0,y,z0],[[x0/tile,-z1/tile],[x1/tile,-z1/tile],[x1/tile,-z0/tile],[x0/tile,-z0/tile]],color);}
// solid block: 4 faces + optional top, all life-size UVs
export function block(b,x0,z0,x1,z1,y0,y1,tile,color,{topB=b,shade=.78,noTop=false}={}){
  face(b,x0,z1,x1,z1,y0,y1,tile,color,{shade});face(b,x1,z0,x0,z0,y0,y1,tile,color,{shade});face(b,x1,z1,x1,z0,y0,y1,tile,color,{shade});face(b,x0,z0,x0,z1,y0,y1,tile,color,{shade});
  if(!noTop&&topB)top(topB,x0,z0,x1,z1,y1,tile,color);}
// round wall
export function drum(b,cx,cz,r,y0,y1,tile,color,seg=20,{r1=r,shade=.78}={}){const c=C(color),c0=c.clone().multiplyScalar(shade);
  for(let k=0;k<seg;k++){const a0=k/seg*Math.PI*2,a1=(k+1)/seg*Math.PI*2,u0=a0*r/tile,u1=a1*r/tile;
    q(b,[cx+Math.cos(a1)*r,y0,cz+Math.sin(a1)*r],[cx+Math.cos(a0)*r,y0,cz+Math.sin(a0)*r],[cx+Math.cos(a0)*r1,y1,cz+Math.sin(a0)*r1],[cx+Math.cos(a1)*r1,y1,cz+Math.sin(a1)*r1],
      [[-u1,y0/tile],[-u0,y0/tile],[-u0,y1/tile],[-u1,y1/tile]],c0,c);}}
export function disc(b,cx,cz,r,y,tile,color,seg=20){for(let k=0;k<seg;k++){const a0=k/seg*Math.PI*2,a1=(k+1)/seg*Math.PI*2,P=a=>[cx+Math.cos(a)*r,y,cz+Math.sin(a)*r],uv=p=>[p[0]/tile,-p[2]/tile];
  const p0=P(a0),p1=P(a1),m=[cx,y,cz];q(b,m,P(a1),P(a0),m,[uv(m),uv(p1),uv(p0),uv(m)],color);}}
// cone / spire roof with a slight bell flare at the eaves (flare = extra radius at the eave, over the bottom 25%)
export function spire(b,cx,cz,r,y,h,tile,color,seg=20,{flare=.12,eave=.6}={}){const rings=[[r+eave,y-h*.04],[r*(1-flare*.0),y+h*.18],[r*.55,y+h*.5],[r*.2,y+h*.82],[0,y+h]];
  lathe(b,cx,cz,rings,tile,color,seg);}
// surface of revolution through [[radius,y],...] bottom to top (domes, finials, spires, onion caps)
export function lathe(b,cx,cz,prof,tile,color,seg=20){let v=0;for(let i=0;i<prof.length-1;i++){const [ra,ya]=prof[i],[rb,yb]=prof[i+1],sl=Math.hypot(rb-ra,yb-ya),v0=v/tile,v1=(v+sl)/tile;v+=sl;
  for(let k=0;k<seg;k++){const a0=k/seg*Math.PI*2,a1=(k+1)/seg*Math.PI*2,rm=Math.max(ra,rb);
    q(b,[cx+Math.cos(a1)*ra,ya,cz+Math.sin(a1)*ra],[cx+Math.cos(a0)*ra,ya,cz+Math.sin(a0)*ra],[cx+Math.cos(a0)*rb,yb,cz+Math.sin(a0)*rb],[cx+Math.cos(a1)*rb,yb,cz+Math.sin(a1)*rb],
      [[a1*rm/tile,v0],[a0*rm/tile,v0],[a0*rm/tile,v1],[a1*rm/tile,v1]],color);}}}
// hipped roof (or a pyramid when the rectangle is square); o = overhang
export function hip(b,x0,z0,x1,z1,y,h,tile,color,o=.5){x0-=o;z0-=o;x1+=o;z1+=o;const w=x1-x0,d=z1-z0,r=Math.min(w,d)/2,xm=(x0+x1)/2,zm=(z0+z1)/2,Y=y+h,sl=Math.hypot(r,h);
  const s=(p0,p1,p2,p3,L)=>q(b,p0,p1,p2,p3,[[0,0],[L/tile,0],[L/tile,sl/tile],[0,sl/tile]],color);
  if(w>=d){const A=[x0+r,Y,zm],B=[x1-r,Y,zm];s([x0,y,z1],[x1,y,z1],B,A,w);s([x1,y,z0],[x0,y,z0],A,B,w);s([x1,y,z1],[x1,y,z0],B,B,d);s([x0,y,z0],[x0,y,z1],A,A,d);}
  else{const A=[xm,Y,z0+r],B=[xm,Y,z1-r];s([x1,y,z1],[x1,y,z0],A,B,d);s([x0,y,z0],[x0,y,z1],B,A,d);s([x0,y,z1],[x1,y,z1],B,B,w);s([x1,y,z0],[x0,y,z0],A,A,w);}}
// gable roof, ridge along x (axis 'x') or z; gable end triangles go to endB (wall material) when given
export function gable(b,x0,z0,x1,z1,y,h,tile,color,{axis='x',o=.5,endB=null,endTile=tile,endColor='#ffffff'}={}){
  if(axis==='x'){const zm=(z0+z1)/2,sl=Math.hypot((z1-z0)/2+o,h),L=x1-x0+2*o;
    q(b,[x0-o,y,z1+o],[x1+o,y,z1+o],[x1+o,y+h,zm],[x0-o,y+h,zm],[[0,0],[L/tile,0],[L/tile,sl/tile],[0,sl/tile]],color);
    q(b,[x1+o,y,z0-o],[x0-o,y,z0-o],[x0-o,y+h,zm],[x1+o,y+h,zm],[[0,0],[L/tile,0],[L/tile,sl/tile],[0,sl/tile]],color);
    if(endB){const E=endB,t=endTile;q(E,[x1,y,z1],[x1,y,z0],[x1,y+h,zm],[x1,y+h,zm],[[z1/t,y/t],[z0/t,y/t],[zm/t,(y+h)/t],[zm/t,(y+h)/t]],endColor);q(E,[x0,y,z0],[x0,y,z1],[x0,y+h,zm],[x0,y+h,zm],[[z0/t,y/t],[z1/t,y/t],[zm/t,(y+h)/t],[zm/t,(y+h)/t]],endColor);}}
  else{const xm=(x0+x1)/2,sl=Math.hypot((x1-x0)/2+o,h),L=z1-z0+2*o;
    q(b,[x1+o,y,z1+o],[x1+o,y,z0-o],[xm,y+h,z0-o],[xm,y+h,z1+o],[[0,0],[L/tile,0],[L/tile,sl/tile],[0,sl/tile]],color);
    q(b,[x0-o,y,z0-o],[x0-o,y,z1+o],[xm,y+h,z1+o],[xm,y+h,z0-o],[[0,0],[L/tile,0],[L/tile,sl/tile],[0,sl/tile]],color);
    if(endB){const E=endB,t=endTile;q(E,[x0,y,z1],[x1,y,z1],[xm,y+h,z1],[xm,y+h,z1],[[x0/t,y/t],[x1/t,y/t],[xm/t,(y+h)/t],[xm/t,(y+h)/t]],endColor);q(E,[x1,y,z0],[x0,y,z0],[xm,y+h,z0],[xm,y+h,z0],[[x1/t,y/t],[x0/t,y/t],[xm/t,(y+h)/t],[xm/t,(y+h)/t]],endColor);}}}
// crenellations along a straight wall top (centre line a->b), merlon width mw, gap gw
export function merlons(b,ax,az,bx,bz,y,h,t,tile,color,mw=1.2,gw=.8){const L=Math.hypot(bx-ax,bz-az),ux=(bx-ax)/L,uz=(bz-az)/L,nx=-uz*t/2,nz=ux*t/2;
  for(let s=0;s+mw<=L+.01;s+=mw+gw){const e=Math.min(L,s+mw),p0=[ax+ux*s,az+uz*s],p1=[ax+ux*e,az+uz*e];
    const xs=[p0[0]+nx,p1[0]+nx,p1[0]-nx,p0[0]-nx],zs=[p0[1]+nz,p1[1]+nz,p1[1]-nz,p0[1]-nz];
    block(b,Math.min(...xs),Math.min(...zs),Math.max(...xs),Math.max(...zs),y,y+h,tile,color);}}
export function ringMerlons(b,cx,cz,r,y,h,tile,color,n=16){for(let k=0;k<n;k+=1){if(k%2)continue;const a0=k/n*Math.PI*2,a1=(k+1)/n*Math.PI*2;
  for(const [ri,ro] of[[r-.7,r]]){const P=(a,rr)=>[cx+Math.cos(a)*rr,cz+Math.sin(a)*rr];const o0=P(a0,ro),o1=P(a1,ro),i0=P(a0,ri),i1=P(a1,ri);
    q(b,[o1[0],y,o1[1]],[o0[0],y,o0[1]],[o0[0],y+h,o0[1]],[o1[0],y+h,o1[1]],[[0,y/tile],[1/tile*ro*(a1-a0),y/tile],[1/tile*ro*(a1-a0),(y+h)/tile],[0,(y+h)/tile]],color);
    q(b,[i0[0],y,i0[1]],[i1[0],y,i1[1]],[i1[0],y+h,i1[1]],[i0[0],y+h,i0[1]],[[0,y/tile],[1/tile*ri*(a1-a0),y/tile],[1/tile*ri*(a1-a0),(y+h)/tile],[0,(y+h)/tile]],color);
    q(b,[o0[0],y+h,o0[1]],[o1[0],y+h,o1[1]],[i1[0],y+h,i1[1]],[i0[0],y+h,i0[1]],[[0,0],[.2,0],[.2,.2],[0,.2]],color);
    q(b,[o0[0],y,o0[1]],[i0[0],y,i0[1]],[i0[0],y+h,i0[1]],[o0[0],y+h,o0[1]],[[0,0],[.2,0],[.2,.2],[0,.2]],color);q(b,[i1[0],y,i1[1]],[o1[0],y,o1[1]],[o1[0],y+h,o1[1]],[i1[0],y+h,i1[1]],[[0,0],[.2,0],[.2,.2],[0,.2]],color);}}}
// window on a wall plane. side: 'n','s','e','w' = the wall's outward direction; c = the wall's coordinate (outer face); a0..a1 along the wall.
// glass pane in glassB (dark reflective, lit at night), stone surround + mullions/transoms in frameB. pointed = lancet (gothic) head.
export function window_(glassB,frameB,side,c,a0,a1,y0,y1,{tile=2,frame='#d8d2c4',fw=.22,depth=.12,mull=0,trans=0,pointed=false,glass='#ffffff',sill=true}={}){
  const out={n:[0,-1],s:[0,1],e:[1,0],w:[-1,0]}[side],along=side==='n'||side==='s';const sg=out[0]+out[1];
  const P=(a,y,off)=>along?[a,y,c+sg*off]:[c+sg*off,y,a];
  // pane faces outward, a little proud of the wall so it never z-fights
  const L=sg>0?[a0,a1]:[a1,a0];const pt=pointed?(a1-a0)*.55:0;
  q(glassB,P(L[0],y0,.03),P(L[1],y0,.03),P(L[1],y1,.03),P(L[0],y1,.03),[[0,0],[1,0],[1,1],[0,1]],glass);
  if(pointed){const am=(a0+a1)/2;q(glassB,P(L[0],y1,.03),P(L[1],y1,.03),P(am,y1+pt,.03),P(am,y1+pt,.03),[[0,0],[1,0],[.5,1],[.5,1]],glass);}
  // surround: jambs, sill, head (a raked head over a lancet)
  const bx=(a,b2,ya,yb,dd)=>{const p0=P(a,ya,0),p1=P(b2,yb,dd);block(frameB,Math.min(p0[0],p1[0]),Math.min(p0[2],p1[2]),Math.max(p0[0],p1[0]),Math.max(p0[2],p1[2]),ya,yb,tile,frame);};
  bx(a0-fw,a0,y0-.05,y1,depth+.05);bx(a1,a1+fw,y0-.05,y1,depth+.05);
  if(sill)bx(a0-fw-.1,a1+fw+.1,y0-.22,y0,depth+.18);
  if(!pointed)bx(a0-fw-.05,a1+fw+.05,y1,y1+fw*1.3,depth+.08);
  else{const am=(a0+a1)/2,n=6;for(let i=0;i<n;i++){const t0=i/n,t1=(i+1)/n,f=t=>[a0-fw+(am-(a0-fw))*t,y1+(pt+fw)*Math.sin(t*Math.PI/2)],g=t=>[a1+fw-((a1+fw)-am)*t,y1+(pt+fw)*Math.sin(t*Math.PI/2)];
    for(const h of[f,g]){const [pa,ya]=h(t0),[pb,yb]=h(t1);bx(Math.min(pa,pb)-.06,Math.max(pa,pb)+.06,Math.min(ya,yb),Math.max(ya,yb)+fw*.6,depth+.05);}}}
  for(let i=1;i<=mull;i++){const a=a0+(a1-a0)*i/(mull+1);bx(a-.06,a+.06,y0,y1+(pointed?pt*.6:0),depth*.8);}
  for(let i=1;i<=trans;i++){const y=y0+(y1-y0)*i/(trans+1);bx(a0,a1,y-.06,y+.06,depth*.8);}}
// balustrade along a line at height y (rail + balusters)
export function balustrade(b,ax,az,bx,bz,y,tile,color,h=1){const L=Math.hypot(bx-ax,bz-az),ux=(bx-ax)/L,uz=(bz-az)/L,nx=-uz*.18,nz=ux*.18,pt=(s,e,y0,y1,w=1)=>{const xs=[ax+ux*s+nx*w,ax+ux*e+nx*w,ax+ux*e-nx*w,ax+ux*s-nx*w],zs=[az+uz*s+nz*w,az+uz*e+nz*w,az+uz*e-nz*w,az+uz*s-nz*w];
    block(b,Math.min(...xs),Math.min(...zs),Math.max(...xs),Math.max(...zs),y0,y1,tile,color);};
  pt(0,L,y,y+.14,1.2);pt(0,L,y+h-.14,y+h,1.4);for(let s=.25;s<L-.1;s+=.42)pt(s-.07,s+.07,y+.14,y+h-.14,.55);for(let s=0;s<=L;s+=3)pt(Math.max(0,s-.2),Math.min(L,s+.2),y,y+h+.12,1.5);}
