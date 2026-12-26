// The backside for Create-A-Sim, the way the chest was done (owner, 2026-12-26: "check all those for ass too. these are important").
// What the research says: seen from the side it stands out furthest at the middle of its height, slopes in from the waist and tucks under into a fold; seen
// from behind it is a round pair with the cleft between, waist about .65-.7 of the hips. Every slider is one drawn cheek with one thing changed, less the cheek as
// it was, laid over the real sculpted one. A big one is a true ball: past its widest point when it stands further out than it is wide.
// The fold underneath only runs along the inner two thirds of the thigh: the outer side goes smoothly into the hip and leg. Above the cleft the two part in a V over
// the tailbone. From 1,986 measured women (ANSUR II): from the smallest tenth to the biggest hundredth the hips get 12 cm wider and 10 cm deeper and the thigh goes
// from 53 to 78 cm round, so a bigger one is wider with fuller legs, never only further back. Shape types: round, square, A (heart, full low), V (full high).
import {legAt,full} from './leg-shape.mjs';
export function assShapes(P,body,n=13380){
  const all=[],ss=(a,b,v)=>{const t=Math.min(1,Math.max(0,(v-a)/(b-a)));return t*t*(3-2*t);};
  for(const [e,s] of [['l',1],['r',-1]]){
    const X=i=>[body[i][0]*s,body[i][1],-body[i][2]],I=[];for(let i=0;i<n;i++)if(P[i][0]*s>-1e-6&&body[i][2]<.2&&P[i][1]>-.7&&P[i][1]<.24&&Math.abs(P[i][0])<.26)I.push(i);
    const N=[.077,.032],up=.125,med=N[0]-.002,lat=.098;
    const foot=(x,y)=>{const u=x-N[0],v=y-N[1],out=ss(.1,.9,u/lat),vee=ss(.3,1,v/up);return [u<0?med*(1-.42*vee):lat,v>0?up:.105+.1*out];},rho=(x,y)=>{const f=foot(x,y);return Math.hypot((x-N[0])/f[0],(y-N[1])/f[1]);};
    const AVG={H:.065,R:1,wide:1,tall:1,sag:0,top:0,under:0,ball:0,x:N[0],y:N[1],yaw:.12};
    const at=(i,o)=>{const p=X(i),r=rho(p[0],p[1]);if(r>=1.25)return p;const q=Math.min(1,r),dx=p[0]-N[0],dy=p[1]-N[1],sd=r<1e-4?0:dy/foot(p[0],p[1])[1]/r,g=1-q*q,hang=Math.min(1,g*(1.75-.75*g));
      const th=Math.min(2.2,2*Math.atan(o.H/(.1*o.R))),an=q*th,dome=(Math.cos(an)-Math.cos(th))/(1-Math.cos(th)),belly=q<1e-3?th/Math.sin(th):Math.sin(an)/(Math.sin(th)*q),soft=(1-q*q)**1.5;
      const t0=.55-.25*sd,smooth=ss(.15,.95,dx/lat/Math.max(.25,r))*(dy<0?1:.75),t=Math.min(1.1,Math.max(-.4,t0+(1-t0)*o.ball+o.top*ss(-.2,.8,sd)))*(1-.8*smooth),f=soft+(dome-soft)*t,h=o.H*f*(1+o.under*.4*ss(-.1,.7,-sd)*ss(0,.55,q)),m=1+(belly-1)*Math.max(0,t);
      const low=smooth*ss(-.15,.6,-sd),gr=v=>1+(v-1)*(1-.85*Math.min(1,low)),x=o.x+dx*gr(o.R*o.wide)*m+Math.sin(o.yaw)*h,y=o.y+dy*gr(o.R*o.tall)*m-o.sag*o.H*hang,z=h*Math.cos(o.yaw),w=(1-ss(.86,1.25,r))*ss(-.045,.0,p[2]);
      return [p[0]+(Math.max(p[0]<.004?0:.002,x)-p[0])*w,p[1]+(y-p[1])*w,p[2]+z*w];};      // z: how much further back than the sculpted skin; only differences are used
    const T=o=>({...AVG,...o}),put=(name,f)=>{const o=new Map();for(const i of I){const d=f(i);d[0]*=s;d[2]*=-1;if(Math.hypot(...d)>2e-5)o.set(i,d);}all.push([`buttocks/${e}-${name}`,o]);},
      make=(name,a,k=1)=>put(name,i=>{const u=at(i,a),v=at(i,AVG);return [0,1,2].map(q=>(u[q]-v[q])*k);}),both=(name,ab,a,b,k)=>put(name,i=>{const u=at(i,ab),v=at(i,a),w=at(i,b),z=at(i,AVG);return [0,1,2].map(q=>(u[q]-v[q]-w[q]+z[q])*k);});
    // the side of the hip, all the way round to the front of it; the leg under it, pushed out from its own middle
    const side=(i,y0,h,k)=>{const [x,y,z]=X(i),r=Math.abs(y-y0)/(y<y0?h*1.5:h);return r>=1||x>.24?0:k*(1-r*r)**2*ss(.075,.165,x)*(1-ss(.0,.1,-z));};
    const leg=(i,k)=>{const [x,y,z]=X(i),L=legAt(x,y,-z);if(!L)return [0,0,0];const g=k*L[2]*full(y)*(1-.25*L[3]);return [L[0]*g,0,-L[1]*g];};
    const hipOnly=i=>ss(-.17,-.03,X(i)[1]),down=(i,h,k)=>{const t=leg(i,k);return [t[0]+side(i,-.02,.2,h)*(1-hipOnly(i)),0,t[2]];};   // the hip's lower end is thigh, so it goes with the thighs' switch
    const body3=(i,a,k,h,l)=>{const u=at(i,a),v=at(i,AVG),t=leg(i,l);return [(u[0]-v[0])*k+side(i,-.02,.2,h)*hipOnly(i)+t[0],(u[1]-v[1])*k,(u[2]-v[2])*k+t[2]];};
    const BIG={H:.44,R:1.56,ball:.95,sag:.03,yaw:.16};put('size+',i=>body3(i,T(BIG),1/8,.0095,0));put('size~leg',i=>down(i,.0095,.0165));   // the thighs' own share is a shape by itself, so it can be switched off
    make('size-',T({H:.012,R:.96}));
    // thicker is meat all over, not further out alone: wider, taller, down into the thigh and out to the hip
    put('thick+',i=>body3(i,T({H:.38,R:1.5,wide:1.1,tall:1.12,ball:.75,under:.1,sag:.05,yaw:.26}),1/9,.0115,0));put('thick~leg',i=>down(i,.0115,.0185));
    make('thick-',T({H:.035,R:.94,wide:.94}));
    const ROUND={H:.14,R:1.14,ball:1,top:.1,y:AVG.y+.008};make('round+',T(ROUND),1/3);make('round-',T({ball:-.6,H:.058}));
    both('round~size',T({...BIG,ball:1,H:.46,R:1.58,y:AVG.y+.01,sag:0}),T(BIG),T(ROUND),1/24);
    make('apart+',T({x:AVG.x+.024,yaw:.2}));make('apart-',T({x:AVG.x-.016,yaw:0}));make('height+',T({y:AVG.y+.042}));make('height-',T({y:AVG.y-.042}));
    make('wide+',T({wide:1.16}));make('wide-',T({wide:.86}));make('tall+',T({tall:1.16}));make('tall-',T({tall:.86}));
    make('top+',T({top:.55,H:.075}));make('top-',T({top:-.45}));make('under+',T({under:.8}));make('under-',T({under:-.6}));
    const HANG={sag:.5,H:.068,top:-.12,under:.2,R:1.03};make('firm+',T({sag:-.22,top:.25,H:.07}));make('firm-',T(HANG));both('firm-~size',T({...BIG,...HANG,H:.4,sag:.3,ball:.9,under:.1,R:1.5,top:-.1}),T(BIG),T(HANG),1/8);
    for(const [q,k] of [['+',1],['-',-1]]){put('side'+q,i=>[side(i,-.03,.17,k*.02),0,0]);put('hip'+q,i=>[side(i,.1,.12,k*.018),0,0]);put('dip'+q,i=>{const d=side(i,.045,.075,-k*.017);return [d,0,d*.35];});}
    if(e==='l')console.log('backside: made');}
  return all;}
