// Golf's own sums, no browser (test-golf.mjs): a real ball in the air (drag, the lift of its backspin), its bounce and roll on whatever it lands on, the cup.
// ground = {h(x,z), lie(x,z)}. golfPlay.js is the game on top.
export const BR=.0214,CUP=.054,M=.0459,G=9.81;
// speed off the face (m/s, full swing), launch angle, backspin (rad/s)
export const CLUBS={driver:{name:'Driver',v:58,up:13,spin:270},iron5:{name:'5 iron',v:43,up:17,spin:520},iron7:{name:'7 iron',v:37,up:21,spin:680},iron9:{name:'9 iron',v:32,up:27,spin:840},
  wedge:{name:'Wedge',v:26.5,up:34,spin:960},sandw:{name:'Sand wedge',v:20.5,up:43,spin:1000},putter:{name:'Putter',v:7.5,up:0,spin:0}};
// how the ball takes each surface: e = bounce, f = what a bounce leaves of its run, r = rolling drag (m/s²), hit = what the lie leaves of a swing
export const LIE={tee:{e:.38,f:.72,r:1.3,hit:1},fairway:{e:.36,f:.7,r:1.5,hit:1},fringe:{e:.33,f:.66,r:1.1,hit:.98},green:{e:.3,f:.66,r:.62,hit:1},rough:{e:.22,f:.5,r:3.4,hit:.86},sand:{e:.05,f:.18,r:7,hit:.68},water:{e:0,f:0,r:99,hit:0}};
const K=.5*1.225*Math.PI*BR*BR/M;
export class GolfBall{constructor(ground,cup){this.g=ground;this.cup=cup;this.p=[0,0,0];this.v=[0,0,0];this.state='rest';}
  place(x,z){this.p=[x,this.g.h(x,z)+BR,z];this.v=[0,0,0];this.state='rest';return this;}
  // yaw = the line (0 = +z), k = power 0..1, face = degrees the face is open (+ curves right)
  hit(club,yaw,k,face=0){const c=CLUBS[club],lie=this.g.lie(this.p[0],this.p[2]),q=club==='putter'?1:club==='sandw'&&lie==='sand'?.92:LIE[lie].hit,v=c.v*Math.max(.02,Math.min(1.05,k))*q,a=c.up*Math.PI/180,y=yaw-face*.55*Math.PI/180;
    this.from=[this.p[0],this.p[2]];this.v=[Math.sin(y)*Math.cos(a)*v,Math.sin(a)*v,Math.cos(y)*Math.cos(a)*v];this.w=c.spin*Math.max(.35,k)*(lie==='rough'?.6:1);this.side=face*.045;this.state=club==='putter'?'roll':'air';this.hops=0;this.lieFrom=lie;}
  slope(x,z){const e=.35;return [(this.g.h(x+e,z)-this.g.h(x-e,z))/(2*e),(this.g.h(x,z+e)-this.g.h(x,z-e))/(2*e)];}
  // → what happened: ['land',lie,speed] ['splash'] ['lip'] ['cup'] ['rest',lie]
  step(dt){const out=[];let left=Math.min(dt,.1);while(left>1e-6&&(this.state==='air'||this.state==='roll')){const t=Math.min(left,1/240);left-=t;this.state==='air'?this.fly(t,out):this.roll(t,out);}return out;}
  fly(t,out){const {p,v}=this,s=Math.hypot(...v)||1e-6,S=Math.min(.35,this.w*BR/s),cd=.23+.25*S,cl=Math.min(.27,.9*S),hx=Math.hypot(v[0],v[2])||1e-6;
    // lift stands square to the flight, leaned over by the side spin
    const ux=v[0]/hx,uz=v[2]/hx,lx=-ux*v[1]/s,ly=hx/s,lz=-uz*v[1]/s,b=this.side;
    v[0]+=(-K*cd*s*v[0]+K*cl*s*s*(lx-uz*b))*t;v[1]+=(-G-K*cd*s*v[1]+K*cl*s*s*ly)*t;v[2]+=(-K*cd*s*v[2]+K*cl*s*s*(lz+ux*b))*t;this.w*=1-.04*t;
    for(let i=0;i<3;i++)p[i]+=v[i]*t;const lie=this.g.lie(p[0],p[2]),gy=this.g.h(p[0],p[2]);if(p[1]>gy+BR)return;
    if(lie==='water'){this.state='wet';out.push(['splash']);return;}
    p[1]=gy+BR;const [a,c]=this.slope(p[0],p[2]),n=Math.hypot(a,1,c),N=[-a/n,1/n,-c/n],vn=v[0]*N[0]+v[1]*N[1]+v[2]*N[2],L=LIE[lie];
    if(vn<0){const spinBack=this.hops?0:Math.min(.45,this.w/2600)*(lie==='green'||lie==='fairway'||lie==='fringe'?1:.4),f=L.f-spinBack,e=L.e*(-vn>14?.75:1);out.push(['land',lie,-vn]);this.hops++;
      for(let i=0;i<3;i++){const tan=v[i]-vn*N[i];v[i]=tan*f-vn*e*N[i];}if(-vn*e<.55)this.state='roll';}}
  roll(t,out){const {p,v}=this,lie=this.g.lie(p[0],p[2]);if(lie==='water'){this.state='wet';out.push(['splash']);return;}
    const [a,c]=this.slope(p[0],p[2]),s=Math.hypot(v[0],v[2]),r=LIE[lie].r;let ax=-G*a*5/7,az=-G*c*5/7;const pull=Math.hypot(ax,az);
    if(s<.03&&pull<=r){v[0]=v[1]=v[2]=0;this.state='rest';out.push(['rest',lie]);return;}
    if(s>1e-4){ax-=v[0]/s*Math.min(r,s/t);az-=v[2]/s*Math.min(r,s/t);}v[0]+=ax*t;v[2]+=az*t;v[1]=0;const x0=p[0],z0=p[2];p[0]+=v[0]*t;p[2]+=v[2]*t;p[1]=this.g.h(p[0],p[2])+BR;
    if(this.cup){const [cx,cz]=this.cup,dx=p[0]-x0,dz=p[2]-z0,q=Math.max(0,Math.min(1,((cx-x0)*dx+(cz-z0)*dz)/(dx*dx+dz*dz||1))),d=Math.hypot(x0+dx*q-cx,z0+dz*q-cz);
      // it drops if there is time to fall in: straight over the middle at up to 1.6 m/s, less toward the edge
      if(d<CUP){const lim=1.6*Math.sqrt(Math.max(0,1-(d/CUP)**2))+.12;if(s<lim){p[0]=cx;p[2]=cz;p[1]=this.g.h(cx,cz)-.06;v.fill(0);this.state='in';out.push(['cup']);}
        else if(!this.lipT){this.lipT=1;const k=d/CUP*.5*Math.sign((cx-x0)*dz-(cz-z0)*dx||1),C=Math.cos(k),S=Math.sin(k),vx=v[0];v[0]=(vx*C-v[2]*S)*.7;v[2]=(vx*S+v[2]*C)*.7;out.push(['lip']);}}else if(d>.3)this.lipT=0;}}
  run(max=40){const ev=[];for(let t=0;t<max&&(this.state==='air'||this.state==='roll');t+=1/60)ev.push(...this.step(1/60));return ev;}}
// how far a club carries and stops on level ground: the numbers beside its name, and what the caddie goes by
const flat={h:()=>0,lie:()=>'fairway'};const REACH={};
export function reach(club,k=1){const id=club+k.toFixed(2);if(REACH[id])return REACH[id];const b=new GolfBall(flat).place(0,0);b.hit(club,0,k);let carry=0;for(let t=0;t<40&&(b.state==='air'||b.state==='roll');t+=1/60)for(const e of b.step(1/60))if(e[0]==='land'&&!carry)carry=b.p[2];return REACH[id]={carry,total:b.p[2]};}
// the caddie: the shortest club that gets there, and how hard
export function caddie(d,lie){if(lie==='green'||(lie==='fringe'&&d<12))return {club:'putter',k:Math.min(1,Math.sqrt(2*LIE.green.r*(d+.35))/CLUBS.putter.v)};
  const list=lie==='sand'?['sandw','wedge','iron9']:['sandw','wedge','iron9','iron7','iron5','driver'],q=club=>club==='sandw'&&lie==='sand'?.92:LIE[lie].hit;
  for(const club of list){if(reach(club,1).total*q(club)**1.6<d&&club!==list.at(-1))continue;let a=.08,b=1;for(let i=0;i<14;i++){const m=(a+b)/2;reach(club,+(m*q(club)).toFixed(2)).total<d?a=m:b=m;}return {club,k:(a+b)/2};}}
export const scoreName=(shots,par)=>shots===1?'Hole in one':({'-3':'Albatross','-2':'Eagle','-1':'Birdie','0':'Par','1':'Bogey','2':'Double bogey'})[shots-par]||`${shots-par} over`;
