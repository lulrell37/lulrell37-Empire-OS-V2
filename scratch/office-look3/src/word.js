// Word gets round (REQUESTS "After": his household, friends and the people he knows hear about it and react). An arrest, or a chase the
// police gave up after seeing his face, is news: the people he lives with know by the time he is home, family the same day, friends the next.
// The next time he talks to one of them they bring it up first, once, in their own way, and it moves how they feel about him.
// No imports; test-word.mjs plays it without a browser. h: {sim(), rel(id), now() game ms, crew(id) a gang member, street(id) used to all this}
const H=36e5,KEEP=6*24*H;
const TINY=new Set(['newborn','infant','baby','toddler']),KIDS=new Set(['child','kid']),TEEN=new Set(['preteen','teen']);
export const SAY={
  arrest:{
    home:['They had you in a cell for {h} hours. I sat up the whole time. Do not do that to me again.','You could have called. I found out from a neighbour that you were locked up.'],
    parent:['I did not raise you to be sitting in a cell. Look at me when I am talking to you.','Locked up. {h} hours. Tell me that is the last time.'],
    kid:['Did you really go to jail? Are you in trouble?'],teen:['Everybody at school knows you got arrested. Everybody.'],
    street:['Heard they picked you up. You kept your mouth shut, though. Respect.','{h} hours is nothing. Next time, call me before you run.'],
    friend:['I heard you got arrested. Are you all right?','So it is true, they locked you up? What happened out there?'],
    foe:['Heard they put you in a cell. Good.'],work:['I heard about the arrest. Your calendar is clear until you tell me otherwise.']},
  news:{
    home:['Your face was on the news. Cars, sirens, everything. Were you going to tell me?','I turned on the television and there you were, running from the police.'],
    parent:['My phone has been ringing all day about you. What were you thinking?'],
    kid:['I saw you on TV! Why were the police chasing you?'],teen:['You are all over everybody’s phone. That was you, right?'],
    street:['That was you on the news? You got away clean. Lay low a few days.'],
    friend:['Tell me that was not you on the news last night.','You were on the news. I am not asking. But be careful.'],
    foe:['The police were that close to you. Maybe next time.'],work:['You were on the news. I have not said a word to anyone.']}};
// how much it moves them, by who they are, for one star; the worst it can do is three times that
const MOVES={home:-4,parent:-4,kid:-2,teen:-2,street:3,friend:-2,foe:0,work:0};
export class Word{
  constructor(h,rand=Math.random){this.h=h;this.rand=rand;}
  log(){const S=this.h.sim(),st=S.street();return Array.isArray(st.word)?st.word:(st.word=[]);}
  // something happened that people will talk about
  add(kind,{stars=1,hours=0}={}){if(!SAY[kind])return null;const L=this.log(),t=this.h.now(),e={kind,stars,hours,t,told:[]};
    L.push(e);while(L.length>6||L.length&&t-L[0].t>KEEP)L.shift();this.h.sim().save();return e;}
  // who someone is to him, for this
  who(id){const S=this.h.sim(),me=S.me,p=S.person(id),q=S.person(me),r=this.h.rel(id)||{friend:0};if(!p){return this.h.crew(id)?'work':r.friend>=20?'friend':r.friend<=-30?'foe':null;}
    if(TINY.has(p.stage))return null;if(KIDS.has(p.stage))return p.home&&q&&p.home===q.home||S.relation(id,me)?'kid':null;const home=!!(p.home&&q&&p.home===q.home),k=String(S.relation(id,me)||'');
    if(r.friend<=-30)return 'foe';if(/^(mother|father|mom|dad|parent|step(mother|father|mom|dad)|grand(mother|father|ma|pa))/i.test(k))return 'parent';
    if(this.h.street(id))return 'street';if(TEEN.has(p.stage))return home||k?'teen':r.friend>=20?'friend':null;if(home)return 'home';return k||r.friend>=20?'friend':null;}
  // how long until it reaches them, in game hours
  lag(w,id){const p=this.h.sim().person(id),q=this.h.sim().person(this.h.sim().me),home=p&&q&&p.home&&p.home===q.home;return home||w==='street'||w==='work'?0:w==='friend'||w==='foe'?14:5;}
  // the first thing they say to him about the newest news they have not spoken about, or null. Said once each
  line(id){const L=this.log();if(!L.length||id===this.h.sim().me)return null;const w=this.who(id);if(!w)return null;const now=this.h.now(),lag=this.lag(w,id)*H;
    const e=[...L].reverse().find(q=>!q.told.includes(id)&&now-q.t>=lag&&now-q.t<KEEP);if(!e)return null;
    for(const q of L)if(q.t<=e.t&&!q.told.includes(id))q.told.push(id);   // older news is old by now
    const T=SAY[e.kind][w],text=T[Math.floor(this.rand()*T.length)%T.length].replace('{h}',Math.max(1,e.hours)).replace('1 hours','1 hour');
    const d=MOVES[w]*Math.min(3,Math.max(1,e.stars*.6));if(d){const r=this.h.rel(id);r.friend=Math.max(-100,Math.min(100,Math.round((r.friend||0)+d)));}this.h.sim().save();return {text,w,d,kind:e.kind};}
}
