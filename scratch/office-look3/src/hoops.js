// Real basketball (owner, 2026-12-22: "outdoor basketball court top floor"; "I dont want it to be a cut scene, I want to actually go and do the
// activities"). He dribbles wherever he walks, holds SHOOT and lets go at the top; the ball flies, hits the board, the rim or the net, bounces, and he goes
// and gets it. Hoops1 = the shot's own sums, no browser (test-hoops.mjs).
export const G=9.8,BR=.12,RIM=.23,RIMY=3.05,THREE_PT=6.6;
// the throw that drops through a ring h above and d away; miss = how far off his timing was (-1..1), side = radians off line
export function aimShot(d,h,miss=0,side=0){const th=(d<2.2?68:d<4?60:54)*Math.PI/180,v=Math.sqrt(G*d*d/(2*Math.cos(th)**2*Math.max(.05,d*Math.tan(th)-h)));const k=1+miss*.17;return {fwd:v*k*Math.cos(th)*Math.cos(side),side:v*k*Math.cos(th)*Math.sin(side),up:v*k*Math.sin(th)};}
// one ball. court {x0,z0,x1,z1,y}, hoops [{x,z,dx,dz}] (dx,dz = from the ring toward its board). step() returns what it touched.
export class Ball{constructor(court,hoops){this.c=court;this.h=hoops;this.p=[0,0,0];this.v=[0,0,0];this.live=false;this.spin=0;}
  throw(p,v){this.p=[...p];this.v=[...v];this.live=true;this.hit=0;this.made=null;}
  step(dt){const out=[];let left=Math.min(dt,.1);while(left>1e-6){const h=Math.min(left,1/240);left-=h;const {p,v,c}=this,y0=p[1];v[1]-=G*h;for(let i=0;i<3;i++)p[i]+=v[i]*h;
      if(p[1]<c.y+BR&&v[1]<0){p[1]=c.y+BR;const s=-v[1];v[1]=s*.74;if(s<.5){v[1]=0;}const f=s<.5?1-h*.55:.985;v[0]*=f;v[2]*=f;if(s>.7)out.push(['floor',s]);}
      for(const [i,a,b] of [[0,c.x0,c.x1],[2,c.z0,c.z1]]){if(p[i]<a+BR){p[i]=a+BR;v[i]=Math.abs(v[i])*.5;out.push(['net',1]);}else if(p[i]>b-BR){p[i]=b-BR;v[i]=-Math.abs(v[i])*.5;out.push(['net',1]);}}
      for(const H of this.h){const ry=c.y+RIMY,rx=p[0]-H.x,rz=p[2]-H.z,d=Math.hypot(rx,rz);
        // through the ring, downward
        if(y0>=ry&&p[1]<ry&&d<RIM-.05&&v[1]<0){this.made=H;v[0]*=.25;v[2]*=.25;v[1]*=.55;out.push(['made',H,this.hit]);}
        // the ring: a thin circle
        if(d>1e-4&&Math.abs(p[1]-ry)<BR+.02){const qx=H.x+rx/d*RIM,qz=H.z+rz/d*RIM,nx=p[0]-qx,ny=p[1]-ry,nz=p[2]-qz,l=Math.hypot(nx,ny,nz);if(l<BR+.011&&l>1e-6){const a=[nx/l,ny/l,nz/l],s=v[0]*a[0]+v[1]*a[1]+v[2]*a[2];p[0]=qx+a[0]*(BR+.0111);p[1]=ry+a[1]*(BR+.0111);p[2]=qz+a[2]*(BR+.0111);
            if(s<0){for(let i=0;i<3;i++)v[i]-=1.56*s*a[i];if(-s>.5)out.push(['rim',-s]);this.hit++;}}}
        // the board: a pane .375 behind the ring, 1.8 wide, from 2.9 to 3.95
        const f=rx*H.dx+rz*H.dz-.375,w=Math.abs(-rx*H.dz+rz*H.dx);if(w<.9+BR*.5&&p[1]>c.y+2.86&&p[1]<c.y+3.98&&Math.abs(f)<BR){const s=v[0]*H.dx+v[2]*H.dz,side=f<0?-1:1;if(s*side<0){v[0]-=1.68*s*H.dx;v[2]-=1.68*s*H.dz;out.push(['board',Math.abs(s)]);this.hit++;}const k=side*BR-f;p[0]+=k*H.dx;p[2]+=k*H.dz;}}}
    return out;}}
// what the letting-go was worth: m = where the bar was (0..1), window wider with skill
export const SWEET=.74;
export function timing(m,skill=0){const w=.045+Math.min(10,skill)*.006,e=m-SWEET;return Math.abs(e)<=w?0:(e-Math.sign(e)*w)/.5;}
