// node test-tennis.mjs : the tennis (src/tennis.js) played by bots: the ball, the shots, the scoring, and matches that end
import {Match,Score,shot,lands,clears,COURT,HW,HL} from './src/tennis.js';
let bad=0;const ok=(c,m)=>{if(!c)bad++;console.log((c?'PASS ':'FAIL ')+m);};const rngOf=s=>()=>{s=(s*1664525+1013904223)>>>0;return s/4294967296;};
{let worst=0,low=9,fast=0;const R=rngOf(5);for(let i=0;i<300;i++){const p=[(R()-.5)*8,.5+R()*1.4,HL-2+R()*4],x=(R()-.5)*7.4,z=-(4+R()*7),b=shot(p,x,z,.8+R()*.5,.6),l=lands(b);worst=Math.max(worst,Math.hypot(l.x-x,l.z-z));low=Math.min(low,clears(b));fast=Math.max(fast,Math.hypot(...b.v));}
  ok(worst<.35,`a shot comes down where it was aimed (worst ${worst.toFixed(2)} m)`);ok(low>.15,`and clears the tape (lowest ${low.toFixed(2)} m)`);ok(fast<48,`no faster than a real one (${(fast*2.237).toFixed(0)} mph)`);}
{const s=new Score(3);for(let i=0;i<3;i++){s.point(0);s.point(1);}ok(s.call()==='Deuce','three points each is deuce');s.point(1);ok(s.call()==='Advantage, receiver','then advantage');s.point(0);ok(s.call()==='Deuce','back to deuce');s.point(0);ok(s.point(0)==='game'&&s.gm[0]===1&&s.server===1,'two clear points take the game and the serve changes');}
// a player who presses at the moment the ball comes, with his error spread `sd` (seconds)
function play(level,sd,seed,rally=false,secs=3000){const R=rngOf(seed),g=()=>(R()+R()+R()+R()-2)*1.0,m=new Match({level,rng:R,rally,games:3}),st={hits:0,pts:0,win:0,why:{},faults:0,aces:0,longest:0,whiff:0};let want=null,key=null,t=0;
  for(;t<secs&&m.sc.over==null;t+=1/60){for(const e of m.step(1/60)){if(e[0]==='hit'){st.hits++;}else if(e[0]==='point'){st.pts++;if(e[1]===0)st.win++;const k=(e[1]?'his ':'my ')+e[2];st.why[k]=(st.why[k]||0)+1;}else if(e[0]==='fault')st.faults++;else if(e[0]==='whiff')st.whiff++;}st.longest=Math.max(st.longest,m.run);
    if(m.state==='ready'&&m.srv===0&&m.t>.6)m.press();else if(m.state==='toss'&&m.srv===0){if(key!==m.toss){key=m.toss;want=.62+g()*sd;m.aim=R()*1.4-.7;}if(m.toss.t>=want)m.press();}
    else if(m.state==='play'&&m.last===1&&m.m&&!m.serving&&!m.pl[0].sw){if(key!==m.b.v){key=m.b.v;want=g()*sd;m.aim=R()*1.6-.8;}if(m.T-m.m.t>=want-.13)m.press();}}
  st.t=t;st.over=m.sc.over;st.gm=m.sc.gm;return st;}
const run=(L,sd,n=24)=>{let w=0,h=0,p=0,o=0,long=0,why={},f=0,wp=0,wh=0;for(let i=0;i<n;i++){const r=play(L,sd,100+i*7);if(r.over===0)w++;if(r.over!=null)o++;h+=r.hits;p+=r.pts;wp+=r.win;f+=r.faults;wh+=r.whiff;long=Math.max(long,r.longest);for(const k in r.why)why[k]=(why[k]||0)+r.why[k];}return {w,o,n,avg:h/p,p:p/n,wp:wp/p,long,why,f:f/n,wh};};
const good=run(.5,.05),fair=run(.5,.11),poor=run(.5,.2),easy=run(.2,.11),hard=run(.9,.05);
for(const [k,r] of Object.entries({good,fair,poor,easy,hard}))console.log(' ',k,`won ${r.w}/${r.n}, points ${Math.round(r.wp*100)}%, ${r.avg.toFixed(1)} shots a point, longest ${r.long}, faults ${r.f.toFixed(1)}, missed swings ${r.wh}`,JSON.stringify(r.why));
ok([good,fair,poor,easy,hard].every(r=>r.o===r.n),'every match comes to an end');ok(good.wp>fair.wp&&fair.wp>poor.wp,'better timing wins more points');ok(good.wp>.5&&good.wp<.85,'a well-timed player beats the club pro at middle level, not every time');ok(poor.wp<.45,'poor timing loses');ok(easy.wp>hard.wp-.2&&hard.w<=good.w,'the levels matter');ok(fair.avg>3&&fair.avg<14,'points are rallies, not one shot');
const r=play(.5,.07,9,true,240);ok(r.hits>60&&r.over==null,`a friendly hit just keeps going (${r.hits} shots in four minutes, longest rally ${r.longest})`);
console.log(bad?bad+' FAILED':'ALL PASS');process.exit(bad?1:0);
