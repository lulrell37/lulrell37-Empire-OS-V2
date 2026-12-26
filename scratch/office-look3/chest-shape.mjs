// The chest for Create-A-Sim, drawn from how real ones are measured (owner, 2026-12-26: "I feel like theyre still off. do some research for referece").
// What the research says, and what every shape here keeps:
//  - it sits on the ribs from the 2nd to the 6th, breastbone edge to the front of the armpit, about 13 cm across (12.6 in the twenties, 15 later); the breastbone itself stays flat
//  - seen from the side the top half runs down from the collarbone nearly straight, never a shelf; the bottom half is the round part, a tight curve that ends in a fold
//  - about 45% above the nipple and 55% below; the nipple about 10 cm from the middle, turned a little outward and up to 20 degrees up
//  - more of it goes down and out to the side, not up; the notch-to-nipple length grows from 20 to 25 cm with size and age
// Every slider is this one shape with one thing about it changed, less the shape as it was, so they add up to something that is still the shape.
export function chestShapes(P,body,n=13380){      // body = the woman's own points (the raw mesh is nobody's); returns [[name, Map]...] for the left and the right
  const all=[],ss=(a,b,v)=>{const t=Math.min(1,Math.max(0,(v-a)/(b-a)));return t*t*(3-2*t);};
  for(const [e,s] of [['l',1],['r',-1]]){
    const X=i=>[body[i][0]*s,body[i][1],body[i][2]],I=[];for(let i=0;i<n;i++)if(P[i][0]*s>-1e-6&&body[i][2]>.0)I.push(i);
    let tip=-1;for(const i of I){const [x,y,z]=X(i);if(x>.04&&x<.13&&P[i][1]>.3&&P[i][1]<.46&&(tip<0||z>X(tip)[2]))tip=i;}const N=X(tip);
    const up=.11,down=.074,med=N[0]-.008,lat=.082,rho=(x,y)=>Math.hypot((x-N[0])/(x<N[0]?med:lat),(y-N[1])/(y>N[1]?up:down));
    // the ribs behind it: a smooth curve through the skin all round it
    const A=[],b=[];for(const i of I){const [x,y,z]=X(i),r=rho(x,y);if(r<1.02||r>1.55||x>.15||z<.03)continue;for(const m of [1,-1]){A.push([1,x*x,y-N[1],(y-N[1])**2,x*x*(y-N[1])]);b.push(z);}}
    const k=5,M=Array.from({length:k},()=>Array(k+1).fill(0));A.forEach((a,q)=>{for(let i=0;i<k;i++){for(let j=0;j<k;j++)M[i][j]+=a[i]*a[j];M[i][k]+=a[i]*b[q];}});for(let i=0;i<k;i++){let p=i;for(let j=i+1;j<k;j++)if(Math.abs(M[j][i])>Math.abs(M[p][i]))p=j;[M[i],M[p]]=[M[p],M[i]];for(let j=0;j<k;j++)if(j!==i){const f=M[j][i]/M[i][i];for(let c=i;c<=k;c++)M[j][c]-=f*M[i][c];}}
    const c=M.map((r,i)=>r[k]/r[i]),wall=(x,y)=>{const v=y-N[1];return c[0]+c[1]*x*x+c[2]*v+c[3]*v*v+c[4]*x*x*v;};
    const AVG={H:.05,R:1,wide:1,tall:1,sag:.12,top:0,under:0,ball:0,x:N[0]+Math.min(.016,Math.max(0,.094-N[0])),y:N[1],yaw:.2,pitch:.08};
    const at=(i,o)=>{const p=X(i),r=rho(p[0],p[1]);if(r>=1.12)return p;const q=Math.min(1,r),dx=p[0]-N[0],dy=p[1]-N[1],sd=r<1e-4?0:dy/(dy>0?up:down)/r,g=1-q*q,hang=Math.min(1,g*(1.75-.75*g));
      const ramp=1-(Math.sqrt(q*q+.06)-.245)/(1.0296-.245),th=Math.min(2.25,2*Math.atan(o.H/(.08*o.R))),an=q*th,dome=(Math.cos(an)-Math.cos(th))/(1-Math.cos(th)),belly=q<1e-3?th/Math.sin(th):Math.sin(an)/(Math.sin(th)*q),t0=Math.min(1,Math.max(0,.6-.5*sd)),t=Math.min(1.25,Math.max(-.5,t0+(1.05-t0)*o.ball+o.top*ss(-.2,.8,sd))),f=ramp+(dome-ramp)*t;
      const h=o.H*f*(1+o.under*.35*ss(-.1,.7,-sd)*ss(0,.55,q)),fill=4*q*(1-q),bx=dx*o.R*o.wide,by=dy*o.R*o.tall,m=1+(belly-1)*Math.max(0,t);
      let x=o.x+bx*m,y=o.y+by*m-Math.min(o.H,.05)*fill*.22*ss(.1,.9,-sd)*(1+o.under);const z0=wall(Math.max(0,p[0]+(o.x-N[0])*g),p[1]);
      x+=Math.sin(o.yaw)*h;y+=Math.sin(o.pitch)*h-o.sag*o.H*hang;const z=z0+h*Math.cos(o.yaw);
      const w=1-ss(.84,1.12,r);      // the edge runs into the body
      // the breastbone stays where it is: the two never fuse into one
      return [p[0]+(Math.max(p[0]<.004?0:.003,x)-p[0])*w,p[1]+(y-p[1])*w,p[2]+(z-p[2])*w];};
    const T=o=>({...AVG,...o}),make=(name,a,b,k=1)=>{const o=new Map();for(const i of I){const u=at(i,a),v=at(i,b),d=[(u[0]-v[0])*s*k,(u[1]-v[1])*k,(u[2]-v[2])*k];if(Math.hypot(...d)>2e-5)o.set(i,d);}all.push([`breast/${e}-${name}`,o]);};
    {const o=new Map();for(const i of I){const u=at(i,AVG),v=X(i),d=[(u[0]-v[0])*s,u[1]-v[1],u[2]-v[2]];if(Math.hypot(...d)>2e-5)o.set(i,d);}all.push([`breast/${e}-natural+`,o]);}
    const BIG={H:.2,R:1.45,sag:.12,ball:.8,x:AVG.x+.012,y:AVG.y-.006,yaw:.2};
    make('size+',T(BIG),AVG,1/6);make('size-',T({H:.006,R:.94,sag:0,x:N[0]}),AVG);
    const ROUND={ball:1,sag:.02,H:AVG.H*1.12,R:1.04,pitch:.03};make('round+',T(ROUND),AVG);make('round-',T({ball:-.35,H:AVG.H*1.02}),AVG);
    // round on a big one is a bigger ball: what the two sliders make together beyond each alone (ShapeKit multiplies the two)
    {const o=new Map(),RB=T({...BIG,...ROUND,H:BIG.H,R:1.45,sag:.06,y:AVG.y});for(const i of I){const a=at(i,RB),b_=at(i,T(BIG)),c_=at(i,T(ROUND)),d_=at(i,AVG),d=[0,1,2].map(q=>(a[q]-b_[q]-c_[q]+d_[q])/6*(q?1:s));if(Math.hypot(...d)>2e-5)o.set(i,d);}all.push([`breast/${e}-round~size`,o]);}
    make('thick+',T({H:.14,R:1.36,wide:1.08,ball:.85,sag:.08}),AVG,1/6);make('thick-',T({H:.036,R:.95,wide:.95}),AVG);
    make('apart+',T({x:AVG.x+.02,yaw:.28}),AVG);make('apart-',T({x:AVG.x-.018,yaw:.02}),AVG);make('height+',T({y:AVG.y+.024}),AVG);make('height-',T({y:AVG.y-.024,sag:.2}),AVG);
    make('wide+',T({wide:1.16}),AVG);make('wide-',T({wide:.86}),AVG);make('tall+',T({tall:1.14}),AVG);make('tall-',T({tall:.88}),AVG);
    make('top+',T({top:.4}),AVG);make('top-',T({top:-.3}),AVG);make('under+',T({under:.6}),AVG);make('under-',T({under:-.5}),AVG);
    make('turn+',T({yaw:.45}),AVG);make('turn-',T({yaw:-.05}),AVG);
    const HANG={sag:.68,H:AVG.H,top:-.1,under:.7,R:1.04,pitch:-.05};make('firm+',T({sag:0,pitch:.2,top:.12}),AVG);make('firm-',T(HANG),AVG);
    {const o=new Map(),HB=T({...BIG,...HANG,H:BIG.H*.9,sag:.5,R:1.45});for(const i of I){const a=at(i,HB),b_=at(i,T(BIG)),c_=at(i,T(HANG)),d_=at(i,AVG),d=[0,1,2].map(q=>(a[q]-b_[q]-c_[q]+d_[q])/6*(q?1:s));if(Math.hypot(...d)>2e-5)o.set(i,d);}all.push([`breast/${e}-firm-~size`,o]);}
    if(e==='l')console.log('chest: nipple',N.map(v=>+(v*100).toFixed(1))+'','->',(AVG.x*100).toFixed(1),'cm from the middle; ribs behind it',(wall(N[0],N[1])*100).toFixed(1),'cm; stands',((N[2]-wall(N[0],N[1]))*100).toFixed(1),'cm off them');}
  return all;}
