// A real game of football on the field of Empire Stadium: downs, drives, punts, kicks, a clock and a score, and where all twenty-two men, the ball and the officials are at every tenth of a second. The same day and the same
// slot always give the same game, so anybody who looks sees what everybody else sees. No drawing here (matchPlay.js draws it): numbers only, tested by test-match.mjs.
// Field metres: a runs east from the middle, b south; a team going east has d = 1.
const YD=.9144,PI=Math.PI;
export const HOME={id:'clads',name:'Ironclads',city:'Empire City',shirt:'#16264f',pants:'#c9cdd2',helmet:'#16264f',trim:'#c98f36'};
export const VISITORS=[{id:'garg',name:'Gargoyles',city:'Gotham',shirt:'#e6e4dd',pants:'#2b2d33',helmet:'#2b2d33',trim:'#7b1f2b'},{id:'riv',name:'Riveters',city:'Portside',shirt:'#ece8dc',pants:'#a8431f',helmet:'#a8431f',trim:'#2e2a26'},{id:'heron',name:'Herons',city:'Halden Bay',shirt:'#e8ecee',pants:'#2f7f86',helmet:'#e8ecee',trim:'#2f7f86'},
  {id:'mule',name:'Mules',city:'Stonecreek',shirt:'#efe9da',pants:'#5a3b22',helmet:'#5a3b22',trim:'#d6a63e'},{id:'keep',name:'Keepers',city:'Cape Merritt',shirt:'#e9e9e6',pants:'#1f5c3a',helmet:'#1f5c3a',trim:'#d9d3c0'},{id:'fox',name:'Greyfoxes',city:'Alderpoint',shirt:'#e4e5e8',pants:'#6d7480',helmet:'#6d7480',trim:'#c0392b'}];
export const rng=s=>{s=s|0||1;return()=>{s=Math.imul(s^s>>>15,2246822519)+0x9e3779b9|0;return((s^s>>>13)>>>0)/4294967296;};};
// ---- when: Friday night, Saturday and Sunday from noon, other nights from seven. A game is GAME minutes, a break after it
export const GAME=26,BREAK=4;
export function gameAt(date,hour){const w=date.getDay(),from=w===6||w===0?12:19,to=w===1?-1:22.5;if(hour<from||hour>=to)return null;const m=(hour-from)*60,k=Math.floor(m/(GAME+BREAK)),day=date.getFullYear()*400+date.getMonth()*32+date.getDate();if((k+1)*(GAME+BREAK)>(to-from)*60+.01)return null;
  return {seed:day*8+k,visitor:VISITORS[(day+k*5)%VISITORS.length],sec:(m-k*(GAME+BREAK))*60,k};}
export const nextGame=(date,hour)=>{const w=date.getDay(),from=w===6||w===0?12:19;for(let h=hour;h<24;h+=.05){const g=gameAt(date,h);if(g&&(g.sec<120))return h;}return w===1?null:hour<from?from:null;};
// ---- the plan of a game: every play with what comes of it
const QLEN=6.9*60;
export function plan(seed){const R=rng(seed),P=[],sc=[0,0];let q=1,clk=QLEN,pos=R()<.5?0:1,first=pos,y=25,down=1,dist=10,t=0,kick=true,after=null;const gain=()=>{const r=R();return r<.13?-Math.floor(R()*4):r<.78?1+Math.floor(R()*R()*13):r<.94?8+Math.floor(R()*15):20+Math.floor(R()*60);};
  // home (0) goes east in the odd quarters
  const dir=(tm,qq)=>(tm===0?1:-1)*(qq%2?1:-1),push=p=>{p.t=t;p.q=q;p.clk=clk;p.dir=dir(p.off,q);p.sc=[...sc];p.seed=seed*131+P.length;p.hash=(Math.floor(R()*3)-1)*2.97;P.push(p);return p;},spend=s=>{clk-=s;if(clk<=0){if(q===2||q===4){clk=0;return true;}q++;clk+=QLEN;}return false;};
  const score=(tm,n)=>{sc[tm]+=n;};
  for(let guard=0;guard<400;guard++){let p,over=false;
    if(kick){p=push({kind:'kickoff',off:pos,y:35,down:0,dist:0});const ret=18+Math.floor(R()*18),td=R()<.012;p.ret=td?100-3:ret;p.dur=td?21:13.5;pos=1-pos;if(td){score(pos,6);p.td=true;after='xp';}else{y=2+ret;down=1;dist=10;}kick=false;over=spend(6);}
    else if(after==='xp'){p=push({kind:'xp',off:pos,y:85,down:0,dist:0});p.good=R()<.94;p.dur=9;if(p.good)score(pos,1);after=null;kick=true;}
    else{const fg=100-y+17;if(down===4&&!(dist<=1&&y>45&&R()<.6)&&!(q===4&&clk<150&&sc[pos]<sc[1-pos]&&fg>52)){
        if(fg<=54){p=push({kind:'fg',off:pos,y,down,dist,len:fg});p.good=R()<(fg<35?.93:fg<45?.8:.6);p.dur=9.5;if(p.good){score(pos,3);kick=true;}else{pos=1-pos;y=Math.max(20,100-y+7);down=1;dist=10;}}
        else{p=push({kind:'punt',off:pos,y,down,dist});p.len=Math.min(36+Math.floor(R()*16),100-y-4);p.ret=Math.floor(R()*R()*18);p.dur=14;pos=1-pos;y=Math.max(4,100-(y+p.len)+p.ret);down=1;dist=10;}}
      else{const long=dist>6||clk<120&&q%2===0,pass=R()<(long?.7:.46);let g;p=push({kind:pass?'pass':'run',off:pos,y,down,dist});
        if(pass){const r=R();if(r<.065){p.res='sack';g=-4-Math.floor(R()*6);}else if(r<.35){p.res='inc';g=0;}else if(r<.373){p.res='int';g=8+Math.floor(R()*18);}else{p.res='catch';g=4+Math.floor(R()*R()*27)+(R()<.08?28:0);}p.air=p.res==='sack'?0:p.res==='catch'?Math.max(2,Math.round(g*.62)):Math.max(6,g||8+Math.floor(R()*12));}
        else{p.res='run';g=gain();if(R()<.012)p.res='fumble';}
        g=Math.min(g,100-y);g=Math.max(g,1-y);p.gain=g;p.dur=pass?(p.res==='catch'?4.6+Math.max(0,g-p.air)/6.5:p.res==='sack'?4.2:4.8):3+Math.max(0,g)/6.2;
        if(p.res==='int'||p.res==='fumble'){pos=1-pos;y=Math.max(3,Math.min(97,100-(y+g)));down=1;dist=10;p.turn=true;}
        else{y+=g;if(y>=100){p.td=true;score(pos,6);after='xp';}else if(g>=dist){down=1;dist=Math.min(10,100-y);p.fd=true;}else{down++;dist-=g;if(down>4){p.tod=true;pos=1-pos;y=100-y;down=1;dist=10;}}}
        over=spend(p.res==='inc'?7:25+Math.floor(R()*11));}}
    p.end=[...sc];p.total=p.pre=PRE;p.total=PRE+p.dur+POST+(p.td?4:0);t+=p.total;
    if(over){if(after==='xp'){const e=push({kind:'xp',off:pos,y:85,down:0,dist:0});e.good=R()<.94;e.dur=9;if(e.good)score(pos,1);e.end=[...sc];e.pre=PRE;e.total=PRE+9+POST;t+=e.total;after=null;}if(q===4){if(sc[0]!==sc[1]||P.some(p=>p.ot))break;q=4;clk=100;kick=true;P[P.length-1].ot=true;}else{q=3;clk=QLEN;P[P.length-1].half=true;pos=1-first;first=-1;pos=pos<0?0:pos;kick=true;}}}
  // the pace is set so the whole of it takes GAME minutes less a minute at the end for the bell
  const k=(GAME-1.2)*60/t;let u=0;for(const p of P){const idle=p.total*k-p.dur-POST-(p.td?4:0);p.pre=Math.max(4.2,idle);p.total=p.pre+p.dur+POST+(p.td?4:0);p.t=u;u+=p.total;}return {plays:P,len:u,final:sc,seed};}
const PRE=9,POST=2.2;
export const playAt=(G,sec)=>{let i=0;while(i<G.plays.length-1&&G.plays[i+1].t<=sec)i++;return {i,p:G.plays[i],u:sec-G.plays[i].t};};
// ---- one play, worked out: 25 people a tenth of a second at a time. 0..10 offence, 11..21 defence, 22..24 officials
export const DT=.1;
const OFF=[[-.75,0,'ol'],[-.85,1.35,'ol'],[-.85,-1.35,'ol'],[-1,2.7,'ol'],[-1,-2.7,'ol'],[-1.1,4.15,'te'],[-4.7,.1,'qb'],[-5,1.7,'rb'],[-.9,-18.5,'wr'],[-1.6,17.5,'wr'],[-1.9,-9.5,'wr']],DEF=[[.95,.75,'dl'],[.95,-.75,'dl'],[1,3.4,'dl'],[1,-3.4,'dl'],[4.6,0,'lb'],[4.4,4.4,'lb'],[4.4,-4.4,'lb'],[6.2,18,'cb'],[6.2,-18.2,'cb'],[11.5,6.5,'s'],[12.5,-6.5,'s']];
const cl=(v,a,b)=>Math.max(a,Math.min(b,v));
export function form(p){const d=p.dir,x=((p.y)-50)*YD*d,O=[],W=26.667*YD,add=(L,o)=>{for(const [a,b,r] of L)O.push({a:x+a*d,b:cl(p.hash+b,-W+1.2,W-1.2),r,o});};
  if(p.kind==='kickoff'){for(let i=0;i<10;i++)O.push({a:x-d*1.2,b:(i-4.5)*4.9,r:'cov',o:1});O.push({a:x-d*8,b:-2.4,r:'k',o:1});for(let i=0;i<11;i++)O.push(i<5?{a:x+d*(10.5*YD),b:(i-2)*8.5,r:'blk',o:0}:i<10?{a:x+d*(28*YD),b:(i-7)*9,r:'blk',o:0}:{a:x+d*(62*YD),b:1.5,r:'ret',o:0});}
  else if(p.kind==='punt'){add([...OFF.slice(0,6),[-1,-4.15,'ol'],[-5,1.8,'ol'],[-1,-19,'cov'],[-1,19,'cov'],[-13,.2,'p']],1);add([...DEF.slice(0,4),[1.1,5,'dl'],[1.1,-5,'dl'],[4.6,0,'lb'],[4,18.6,'cb'],[4,-18.6,'cb'],[14,4,'s']],0);O.push({a:x+d*(p.len+1)*YD,b:cl(p.hash,-9,9),r:'ret',o:0});}
  else if(p.kind==='fg'||p.kind==='xp'){add([...OFF.slice(0,6),[-1,-4.15,'ol'],[-1.6,5.4,'ol'],[-1.6,-5.4,'ol'],[-7*YD,0,'hold'],[-9.6*YD,-1.7,'k']],1);add([[1,.75,'dl'],[1,-.75,'dl'],[1,2.1,'dl'],[1,-2.1,'dl'],[1,3.5,'dl'],[1,-3.5,'dl'],[1.4,5.3,'dl'],[1.4,-5.3,'dl'],[4.5,1.8,'lb'],[4.5,-1.8,'lb'],[13,0,'s']],0);}
  else{add(OFF,1);add(DEF,0);}
  O.push({a:x-d*11,b:cl(p.hash+4,-20,20),r:'ref',o:2},{a:x+d*9,b:cl(p.hash-2,-20,20),r:'ref',o:2},{a:x,b:-W-.7,r:'ref',o:2});return {x,O};}
export function run(p,prev=null){const R=rng(p.seed),d=p.dir,F=form(p),N=25,pre=p.pre,T=Math.ceil(p.total/DT)+1,A=new Float32Array(T*N*2),B=new Float32Array(T*4),st=[],yd=v=>F.x+v*YD*d,W=26.667*YD,g=p.gain||0;
  const pos=F.O.map((o,i)=>prev?[prev[i*2],prev[i*2+1]]:[o.a-d*(o.o===1?7:-5),o.b*.7]),vel=pos.map(()=>[0,0]);
  // the man with the ball after the snap, and where he is brought down
  const S=pre,E=pre+p.dur,by=(r,k=0)=>F.O.findIndex((o,i)=>o.r===r&&(k--===0));let car=-1,ends=[yd(g),p.hash];const kick=p.kind==='kickoff'||p.kind==='punt',place=p.kind==='fg'||p.kind==='xp',goal=60*YD*d;
  const cut=(R()<.5?-1:1)*(1.5+R()*4.5);let tgt=-1,thr=0,cat=0,rec=null;
  if(p.kind==='run'){car=7;ends=[yd(g),cl(p.hash+cut+(g>9?cut*1.6:0),-W+.8,W-.8)];}
  if(p.kind==='pass'){thr=S+(p.res==='sack'?99:2.1+R()*.5);if(p.res==='sack'){car=6;ends=[yd(g),p.hash+cut*.6];}else{tgt=[8,9,10,5][Math.floor(R()*4)];const b0=F.O[tgt].b,br=cl(b0+(b0>0?-1:1)*(R()*9),-W+1,W-1);cat=thr+.45+p.air*YD/21;rec=[yd(p.air),br];car=p.res==='catch'?tgt:p.res==='int'?11+(tgt===9?7:tgt===8?8:9):-1;ends=p.res==='catch'?[yd(g),cl(br+(R()-.5)*5,-W+.7,W-.7)]:p.res==='int'?[yd(g)-d*(2+R()*4),br]:rec;}}
  let land=0,spot=null;if(kick){const r=21,L=p.kind==='punt'?p.len+1:62;land=S+(p.kind==='punt'?1.9:1.1)+(p.kind==='punt'?3.5:3.7);spot=[yd(L),F.O[r].b];car=r;const back=p.kind==='punt'?p.ret:p.td?97:p.ret;const from=p.kind==='punt'?yd(p.len):yd(63);ends=[from-d*back*YD,cl((R()-.5)*22,-20,20)];if(p.td)ends=[-goal*.99,ends[1]];}
  if(p.td&&!kick)ends[0]=goal+d*2.4;
  const catchT=kick?land:p.kind==='pass'&&p.res!=='sack'?cat:p.kind==='run'?S+.9:S,span=Math.max(.5,E-catchT);
  const chase=(i,q,v)=>{const dx=q[0]-pos[i][0],dz=q[1]-pos[i][1],l=Math.hypot(dx,dz);if(l<.12){vel[i][0]*=.5;vel[i][1]*=.5;return;}const s=Math.min(v,l/.32),k=.38;vel[i][0]+=(dx/l*s-vel[i][0])*k;vel[i][1]+=(dz/l*s-vel[i][1])*k;};
  const start={};let cpos=null;
  for(let f=0;f<T;f++){const t=f*DT;
    if(car>=0&&t>=catchT&&!start.p)start.p=[...pos[car]];
    // the carrier's own path is written: from where he has the ball to where it ends, with a cut in it
    if(car>=0&&t>=catchT){const u=cl((t-catchT)/span,0,1),e=u<1?u:1,w=Math.sin(PI*e)*Math.min(2.2,Math.abs(ends[0]-start.p[0])*.12)*Math.sign(cut),q=[start.p[0]+(ends[0]-start.p[0])*e,cl(start.p[1]+(ends[1]-start.p[1])*(e*e*(3-2*e))+w,-W-.2,W+.2)];vel[car]=[(q[0]-pos[car][0])/DT,(q[1]-pos[car][1])/DT];cpos=q;}
    for(let i=0;i<N;i++){const o=F.O[i];if(i===car&&t>=catchT)continue;const h=[o.a,o.b];
      if(o.r==='ref'){chase(i,t<S?h:[cl((cpos?cpos[0]:F.x)+(i===22?-d*9:i===23?d*8:0),-goal*d-6,goal*d+6),i===24?h[1]:h[1]*.6+(cpos?cpos[1]*.4:0)],t<S?2.6:5.2);continue;}
      if(t<S-1.2){const wait=t<pre*.42&&pre>7&&o.r!=='wr'&&o.r!=='cb'&&!kick&&!place;chase(i,wait?[F.x-(o.o===1?1:-1)*d*7+((i*37)%5-2)*.62,p.hash+((i*53)%7-3)*.7]:h,t<1.5?2.4:3.6);continue;}
      if(t<S){chase(i,h,4.5);continue;}
      if(t>E+.3){// it is over: up, a hand to the man down, back toward the ball
        if(p.td&&i<22&&(o.o===1)===!kick){chase(i,[ends[0]-d*(1+(i%4)*.8),ends[1]+((i*7)%5-2)*1.1],4.4);continue;}chase(i,[pos[i][0]+(F.x-pos[i][0])*.03,pos[i][1]*.99],1.2);continue;}
      const z=t-S,off=o.o===1;
      if(kick){if(i===car){chase(i,spot,6.6);continue;}if(o.r==='k'||o.r==='p'){if(z<1.1)chase(i,[F.x-(p.kind==='punt'?d*11.5:d*.4),h[1]],p.kind==='punt'?2.4:7);else chase(i,[F.x+d*8,h[1]*.5],4.4);continue;}
        if(off){const hold=p.kind==='punt'&&(o.r==='ol'||o.r==='te')?1.6:0;if(z<hold){chase(i,h,1);continue;}const q=cpos||spot,lead=t<land?[q[0]-d*3,o.b*.55]:q;chase(i,lead,7.1+((i*13)%5)*.16);}
        else{const m=pos[(i*7)%10];chase(i,t<land-1.2?[h[0]-0+(-d)*-1*Math.min(14,z*3)*d*d*(o.r==='dl'?0:1)*-1,h[1]]:[m[0]+d*.9,m[1]],5.6);}continue;}
      if(place){if(o.r==='hold'){chase(i,h,1);continue;}if(o.r==='k'){chase(i,z<.55?h:[F.x-d*6.9*YD,-.28+p.hash],z<.55?1:4.6);continue;}if(off)chase(i,[h[0],h[1]],1.4);else chase(i,o.r==='dl'?[F.x+d*(.3-Math.min(.5,z*.3)),h[1]]:h,2.2);continue;}
      if(off){if(o.r==='ol'||o.r==='te'&&tgt!==i){const m=pos[11+(i*3)%4],runp=p.kind==='run',L=runp?[h[0]+d*Math.min(3.4,z*1.25),h[1]+Math.sign(cut)*Math.min(1.4,z*.5)]:[h[0]-d*Math.min(2.6,z*1.0),h[1]*(1+Math.min(.22,z*.08))];chase(i,[L[0]*.8+(m[0]-d*.7)*.2,L[1]*.8+m[1]*.2],3);}
        else if(o.r==='qb'){if(p.kind==='run')chase(i,z<.85?[pos[7][0]*.35+h[0]*.65,pos[7][1]*.4+h[1]*.6]:[h[0]-d*2,h[1]-cut*.7],3.4);else chase(i,[h[0]-d*Math.min(2.6,z*1.7),h[1]+Math.sin(z*1.7)*.5],3);}
        else if(o.r==='rb'){if(p.kind==='run')chase(i,[pos[6][0]+d*.2,pos[6][1]+Math.sign(cut)*.55],4.2);else chase(i,[h[0]+d*1.6,h[1]*.6+p.hash*.4],3);}
        else{// routes
          if(i===tgt){const k=cl(z/(cat-S),0,1),s1=.55;chase(i,k<s1?[F.x+(rec[0]-F.x)*(k/s1+.12),h[1]]:rec,7.6);}else if(p.kind==='run')chase(i,[pos[h[1]>0?18:19][0]-d*.9,pos[h[1]>0?18:19][1]],4);else chase(i,[F.x+d*Math.min(26,z*6.4),h[1]+(h[1]>0?-1:1)*Math.max(0,z-1.4)*(i%2?3:-1)],7);}}
      else{const q=cpos,late=q&&t>catchT;// the defence reads it, then runs to the ball: the nearest get there as he goes down
        const k=q?Math.hypot(pos[i][0]-ends[0],pos[i][1]-ends[1])/Math.max(.35,E-t):0;
        if(late&&p.res!=='int'){const lead=[ends[0]*.55+q[0]*.45-0,ends[1]*.55+q[1]*.45];const push=o.r==='dl'&&z<1.5&&p.res!=='sack'&&g>1;if(push)chase(i,[h[0]-d*.3,h[1]],1.4);else chase(i,p.td?[q[0]-d*(1.2+(i%4)),q[1]+(i%3-1)*1.4]:E-t<1?q:lead,p.td?6.3:cl(k*1.05,3.4,7.7));}
        else if(o.r==='dl')chase(i,[F.x-d*Math.min(p.res==='sack'?6:2.1,z*(p.res==='sack'?1.7:.85)),h[1]*(1-Math.min(.35,z*.1))],3.1);
        else if(o.r==='cb'){const m=i===18?9:8;chase(i,[pos[m][0]+d*1.5,pos[m][1]*.985],7.4);}else if(o.r==='s'){const m=tgt>=0&&z>1.3?rec:h;chase(i,[m[0]+d*(tgt>=0?2.2:4),m[1]],6.4);}else chase(i,p.kind==='run'?[F.x+d*2,p.hash+cut*.6+(i-15.5)*1.2]:[h[0]+d*Math.min(5,z*2),h[1]],4.6);}}
    // nobody walks through anybody
    for(let i=0;i<N;i++){pos[i][0]+=vel[i][0]*DT;pos[i][1]+=vel[i][1]*DT;}
    for(let n=0;n<3;n++)for(let i=0;i<N;i++)for(let j=i+1;j<N;j++){const dx=pos[j][0]-pos[i][0],dz=pos[j][1]-pos[i][1],l=Math.hypot(dx,dz),m=.62;if(l<m&&l>1e-4){const k=(m-l)/l*.5,ci=i===car&&t>=catchT,cj=j===car&&t>=catchT;if(!ci){pos[i][0]-=dx*k*(cj?2:1);pos[i][1]-=dz*k*(cj?2:1);}if(!cj){pos[j][0]+=dx*k*(ci?2:1);pos[j][1]+=dz*k*(ci?2:1);}}}
    for(let i=0;i<22;i++)if(i!==car||t<catchT){pos[i][0]=cl(pos[i][0],-61.4,61.4);pos[i][1]=cl(pos[i][1],-26.4,26.4);}
    for(let i=0;i<N;i++){A[(f*N+i)*2]=pos[i][0];A[(f*N+i)*2+1]=pos[i][1];}
    // the ball: on the ground, in hands, in the air [a, b, y, 1 = flying]
    const o=f*4,put=(a,b,y,fl=0)=>{B[o]=a;B[o+1]=b;B[o+2]=y;B[o+3]=fl;},arc=(p0,p1,t0,t1,h,y0=1.7,y1=1.4)=>{const u=cl((t-t0)/(t1-t0),0,1);put(p0[0]+(p1[0]-p0[0])*u,p0[1]+(p1[1]-p0[1])*u,y0+(y1-y0)*u+4*h*u*(1-u),1);},hold=i=>put(pos[i][0]+d*.16,pos[i][1]+.18,1.12);
    if(t<S)put(F.x-(p.kind==='kickoff'?0:.0)*d,p.hash*(p.kind==='kickoff'?0:1),p.kind==='kickoff'?.2:.12);
    else if(kick){const kt=S+(p.kind==='punt'?1.9:1.1),k=p.kind==='punt'?10:9;if(t<kt){if(k===10){if(t<S+.75)arc([F.x,p.hash],pos[10],S,S+.75,.5,.2,1.1);else hold(10);}else put(F.x,0,.2);}else if(t<land){if(!start.k)start.k=k===10?[pos[10][0]+d*.6,pos[10][1]]:[F.x,0];arc(start.k,spot,kt,land,p.kind==='punt'?17:19,.5,1.3);}else hold(car);}
    else if(place){const at=[F.x-d*7*YD,p.hash],kt=S+1.35,L=(p.len||33)*YD,k1=kt+1.9;if(t<S+.7)arc([F.x,p.hash],at,S,S+.7,.3,.2,.25);else if(t<kt)put(at[0],at[1],.16);else{const e=[goal+d*(p.good?9.14+2:9.14+1),p.good?cl(p.hash*.25+(R()-.5)*.2,-2,2):(p.seed%2?4.6:-4.9)];void L;if(!start.e)start.e=e;arc(at,start.e,kt,k1,8.6,.2,p.good?6.4:5.2);if(t>k1+.1)put(start.e[0]+d*3,start.e[1],.16);}}
    else if(p.kind==='run')(t<S+.35)?arc([F.x,p.hash],pos[6],S,S+.35,.15,.3,1.1):hold(t<S+.9?6:7);
    else if(t<S+.35)arc([F.x,p.hash],pos[6],S,S+.35,.15,.3,1.1);else if(p.res==='sack'||t<thr)hold(6);else if(t<cat){if(!start.t)start.t=[pos[6][0]+d*.3,pos[6][1]];arc(start.t,rec,thr,cat,Math.max(.6,p.air*.11),1.95,p.res==='inc'?1.0:1.5);}else if(car>=0)hold(car);else put(rec[0]+d*Math.min(4,(t-cat)*3),rec[1]+Math.min(2,(t-cat)*1.4),Math.max(.14,1-(t-cat)*2.4));
    if(p.res==='fumble'&&t>E-.25){put(ends[0]+Math.min(1.4,(t-E+.25)*2),ends[1]+Math.min(.9,(t-E+.25)*1.2),Math.max(.14,.9-(t-E+.25)*2.6));}
    if(t>E+.4&&!place&&p.res!=='fumble'&&p.res!=='inc'&&car>=0)put(ends[0],ends[1],.14);}
  const last=[];for(let i=0;i<N;i++)last.push(pos[i][0],pos[i][1]);return {A,B,T,N,S,E,car,catchT,kicker:p.kind==='kickoff'||p.kind==='punt'||place?10:-1,thrower:p.kind==='pass'&&p.res!=='sack'?6:-1,thr,last,form:F,down:car>=0&&!p.td&&p.res!=='inc'?E:0};}
const sfx=['','1ST','2ND','3RD','4TH'];
export function words(p,G,who){const T=[HOME,who],t=T[p.off],y=p.y>50?`${T[1-p.off].name} ${100-p.y}`:p.y===50?'the 50':`${t.name} ${p.y}`;if(p.kind==='kickoff')return `${t.name} to kick off`;if(p.kind==='xp')return `Extra point, ${t.name}`;if(p.kind==='fg')return `${p.len}-yard field goal try, ${t.name}`;return `${sfx[p.down]} & ${p.y+p.dist>=100?'GOAL':p.dist}, ${y}`;}
export function call(p,who){const T=[HOME,who],t=T[p.off].name,o=T[1-p.off].name;if(p.kind==='kickoff')return p.td?`All the way back! Touchdown, ${o}!`:'';if(p.kind==='xp')return p.good?'The kick is good.':'The kick is no good!';if(p.kind==='fg')return p.good?`It is good! Three points, ${t}.`:'No good! Wide of the post.';if(p.kind==='punt')return '';
  if(p.td)return `TOUCHDOWN, ${t.toUpperCase()}!`;if(p.res==='int')return `Intercepted! ${o} ball.`;if(p.res==='fumble')return `Fumble! ${o} have it.`;if(p.res==='sack')return `Sacked for a loss of ${-p.gain}.`;if(p.tod)return `Turned over on downs. ${o} ball.`;if(p.res==='inc')return 'Incomplete.';return p.fd?`First down, ${t}!`:p.gain>14?`A big one: ${p.gain} yards.`:'';}
// how loud the crowd is, 0..1, at u seconds into a play: the home side up is good, and third down against the visitors is a wall of noise
export function roar(p,u){const S=p.pre,E=S+p.dur,home=p.off===0;let base=.16+(p.down>=3&&!home?.35:0)*(u<S+1.5?1:.4),k=0;if(u>S)k=.18;if(u>E-.4){const good=(p.td||p.fd||p.good||p.gain>12)&&home||(p.res==='int'||p.res==='fumble'||p.res==='sack'||p.tod||(p.kind==='fg'&&!p.good))&&!home||p.kind==='kickoff'&&p.td&&!home;k=good?(p.td||p.turn?1:.7)*Math.max(0,1-(u-E)/(p.td?9:4)):p.td?.06:.14;}return Math.min(1,base+k);}
