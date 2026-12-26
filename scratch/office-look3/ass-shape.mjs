// The backside for Create-A-Sim, the way the chest was done (owner, 2026-12-26: "check all those for ass too. these are important").
// What the research says: seen from the side it stands out furthest at the middle of its height, slopes in from the waist and tucks under into a fold; seen
// from behind it is a round pair with the cleft between, waist about .65-.7 of the hips. Every slider is one drawn cheek with one thing changed, less the cheek as
// it was, laid over the real sculpted one. A big one is a true ball: past its widest point when it stands further out than it is wide.
export function assShapes(P,body,n=13380){
  const all=[],ss=(a,b,v)=>{const t=Math.min(1,Math.max(0,(v-a)/(b-a)));return t*t*(3-2*t);};
  for(const [e,s] of [['l',1],['r',-1]]){
    const X=i=>[body[i][0]*s,body[i][1],-body[i][2]],I=[];for(let i=0;i<n;i++)if(P[i][0]*s>-1e-6&&body[i][2]<.03&&Math.abs(P[i][1]-.03)<.3&&Math.abs(P[i][0])<.26)I.push(i);
    let tip=-1;for(const i of I){const [x,y,z]=X(i);if(x>.05&&x<.11&&P[i][1]>-.04&&P[i][1]<.12&&(tip<0||z>X(tip)[2]))tip=i;}const N=X(tip);
    const up=.125,down=.105,med=N[0]-.002,lat=.1,rho=(x,y)=>Math.hypot((x-N[0])/(x<N[0]?med:lat),(y-N[1])/(y>N[1]?up:down));
    const AVG={H:.065,R:1,wide:1,tall:1,sag:0,top:0,under:0,ball:0,x:N[0],y:N[1],yaw:.12};
    const at=(i,o)=>{const p=X(i),r=rho(p[0],p[1]);if(r>=1.25)return p;const q=Math.min(1,r),dx=p[0]-N[0],dy=p[1]-N[1],sd=r<1e-4?0:dy/(dy>0?up:down)/r,g=1-q*q,hang=Math.min(1,g*(1.75-.75*g));
      const th=Math.min(2.2,2*Math.atan(o.H/(.1*o.R))),an=q*th,dome=(Math.cos(an)-Math.cos(th))/(1-Math.cos(th)),belly=q<1e-3?th/Math.sin(th):Math.sin(an)/(Math.sin(th)*q),soft=(1-q*q)**1.5;
      const t0=.55-.25*sd,t=Math.min(1.1,Math.max(-.4,t0+(1-t0)*o.ball+o.top*ss(-.2,.8,sd))),f=soft+(dome-soft)*t,h=o.H*f*(1+o.under*.4*ss(-.1,.7,-sd)*ss(0,.55,q)),m=1+(belly-1)*Math.max(0,t);
      const x=o.x+dx*o.R*o.wide*m+Math.sin(o.yaw)*h,y=o.y+dy*o.R*o.tall*m-o.sag*o.H*hang,z=h*Math.cos(o.yaw),w=1-ss(.86,1.25,r);
      return [p[0]+(Math.max(p[0]<.004?0:.002,x)-p[0])*w,p[1]+(y-p[1])*w,p[2]+z*w];};      // z: how much further back than the sculpted skin; only differences are used
    const T=o=>({...AVG,...o}),put=(name,f)=>{const o=new Map();for(const i of I){const d=f(i);d[0]*=s;d[2]*=-1;if(Math.hypot(...d)>2e-5)o.set(i,d);}all.push([`buttocks/${e}-${name}`,o]);},
      make=(name,a,k=1)=>put(name,i=>{const u=at(i,a),v=at(i,AVG);return [0,1,2].map(q=>(u[q]-v[q])*k);}),both=(name,ab,a,b,k)=>put(name,i=>{const u=at(i,ab),v=at(i,a),w=at(i,b),z=at(i,AVG);return [0,1,2].map(q=>(u[q]-v[q]-w[q]+z[q])*k);});
    const hip=(i,k)=>{const [x,y,z]=X(i),r=Math.hypot((x-.16)/.095,(y-(N[1]-.01))/.21);return r>=1?0:k*(1-r*r)**1.5*ss(-.03,.03,z+.02);};
    const BIG={H:.38,R:1.56,ball:.85,sag:.05,yaw:.16};make('size+',T(BIG),1/8);make('size-',T({H:.012,R:.96}));
    // thicker is meat all over, not further out alone: wider, taller, down into the thigh and out to the hip
    {const a=T({H:.37,R:1.56,wide:1.2,tall:1.12,ball:.6,under:.3,sag:.1,yaw:.24});put('thick+',i=>{const u=at(i,a),v=at(i,AVG),d=[0,1,2].map(q=>(u[q]-v[q])/9);d[0]+=hip(i,.0085);return d;});}
    make('thick-',T({H:.035,R:.94,wide:.94}));
    const ROUND={H:.14,R:1.14,ball:1,top:.1,y:AVG.y+.008};make('round+',T(ROUND),1/3);make('round-',T({ball:-.6,H:.058}));
    both('round~size',T({...BIG,ball:1,H:.4,R:1.58,y:AVG.y+.01,sag:0}),T(BIG),T(ROUND),1/24);
    make('apart+',T({x:AVG.x+.024,yaw:.2}));make('apart-',T({x:AVG.x-.016,yaw:0}));make('height+',T({y:AVG.y+.03}));make('height-',T({y:AVG.y-.03}));
    make('wide+',T({wide:1.16}));make('wide-',T({wide:.86}));make('tall+',T({tall:1.16}));make('tall-',T({tall:.86}));
    make('top+',T({top:.55,H:.075}));make('top-',T({top:-.45}));make('under+',T({under:.8}));make('under-',T({under:-.6}));
    const HANG={sag:.42,H:.066,top:-.15,under:.6,R:1.04};make('firm+',T({sag:-.22,top:.25,H:.07}));make('firm-',T(HANG));both('firm-~size',T({...BIG,...HANG,H:.33,sag:.24,ball:.8,R:1.56,top:-.1}),T(BIG),T(HANG),1/8);
    for(const [q,k] of [['+',1],['-',-1]])put('side'+q,i=>[hip(i,k*.022),0,0]);
    if(e==='l')console.log('backside: furthest out at',N.map(v=>+(v*100).toFixed(1))+'');}
  return all;}
