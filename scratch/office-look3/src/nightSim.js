// The money and the music of Dion's two houses downtown (nightAct.js plays them): what the club takes, what a record is worth. Numbers only.
// All of it is game money. Club: anyone grown can spend there; its till is Dion's. Label: anyone grown can cut a song, in order:
// words, a beat, the vocal, the mix, then it goes out from the desk and earns a little every game day until it cools off.
const DAY=864e5,clamp=(v,a,b)=>Math.min(b,Math.max(a,v));
export const STEPS=['words','beat','vocal','mix'];
export const TIPS=[20,50,100,500];
export const FEES=[10,20,40,80];
export const crownIsOpen=h=>h>=19||h<4;
// how full the room is for a door price: cheap fills it, dear empties it (the best take is in the middle)
export const crowdFor=fee=>clamp(260-fee*2.6,40,240);
export class NightSim{
  // s: the save's own corner {}, now(): ms
  constructor(s,now,rnd=Math.random){this.s=s;this.now=now;this.rnd=rnd;s.fee=FEES.includes(s.fee)?s.fee:20;s.till=s.till||0;s.since=s.since||now();s.songs=s.songs||{};s.out=s.out||[];}
  // the club earns by the night: whole nights since it was last counted, three at most (the safe is only so big)
  tally(){const n=Math.min(3,Math.floor((this.now()-this.s.since)/DAY));if(n>0){if(this.book)for(let i=n-1;i>=0;i--)this.s.till=Math.max(0,this.s.till+this.book.takings(Math.floor(this.now()/DAY)-i));else this.s.till+=n*Math.round(crowdFor(this.s.fee)*(this.s.fee+14)*.35);this.s.since+=Math.max(n,Math.floor((this.now()-this.s.since)/DAY))*DAY;}return this.s.till;}
  tip(n){if(this.book)this.book.take('tips',n*.3);else this.s.till+=Math.round(n*.3);return n;}               // the performers keep the rest
  collect(){const n=this.tally();this.s.till=0;return n;}
  setFee(f){if(!FEES.includes(f))return false;this.tally();this.s.fee=f;return true;}
  // ---- a song
  song(who){return this.s.songs[who]||null;}
  next(who){const g=this.song(who);return g?STEPS.find(k=>g[k]==null)||'release':'words';}
  // one step; skill 0..10 lifts it. Out of order = told what comes first
  step(who,k,skill=0,name){const want=this.next(who);if(k!==want)return {ok:false,want};if(k==='words')this.s.songs[who]={name:name||'Untitled'};
    const q=Math.round(clamp(38+skill*4+this.rnd()*30,0,100));this.s.songs[who][k]=q;return {ok:true,q,next:this.next(who)};}
  score(who){const g=this.song(who);return g?Math.round(STEPS.reduce((a,k)=>a+(g[k]||0),0)/STEPS.length):0;}
  release(who){if(this.next(who)!=='release')return {ok:false,want:this.next(who)};const g=this.song(who),q=this.score(who),r={who,name:g.name,q,at:this.now(),paid:0};this.s.out.push(r);if(this.s.out.length>40)this.s.out.shift();delete this.s.songs[who];return {ok:true,...r,worth:worth(q)};}
  // what a record has earned by now less what was paid: most of it in the first week, all of it in thirty days
  due(who){let n=0;for(const r of this.s.out)if(r.who===who)n+=Math.max(0,earned(r,this.now())-r.paid);return n;}
  payOut(who){let n=0;for(const r of this.s.out)if(r.who===who){const e=earned(r,this.now());n+=Math.max(0,e-r.paid);r.paid=Math.max(r.paid,e);}return n;}
  best(who){return this.s.out.filter(r=>r.who===who).sort((a,b)=>b.q-a.q)[0]||null;}
}
export const worth=q=>Math.round(40+Math.pow(q/100,3)*5200);
export const earned=(r,now)=>Math.floor(worth(r.q)*(1-Math.exp(-3*clamp((now-r.at)/(30*DAY),0,1)))/(1-Math.exp(-3)));
export const verdict=q=>q>=85?'That is a hit. Everybody in the room knows it.':q>=70?'That is the one people will play twice.':q>=55?'Solid. It will find its people.':'It is a first record. Make another.';
