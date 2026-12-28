// A job that works like a career in the Sims (owner, 2026-12-27: "for careers it should work like sism carerrs"), on top of the jobs sim.js has: what the next step up asks for, one thing to do before
// the shift, how he works the day, two ways up after the fourth step, five days a week with any two off, days off and sick days, a shift nobody turned up for. Rules only; the page is bizTab.js.
// sim.js calls ladder, canGoUp, dayWorked, worked, bonus, offToday and careerTick.
import {ON} from './pageSwitch.js';
const DAY=864e5,cl=(v,a=0,b=100)=>Math.max(a,Math.min(b,v)),dayOf=sim=>Math.floor(sim.now()/DAY);
export const SKILL_FOR=[1,3,5,6,8,9],TASK=12,SICK_MAX=3,MISS=6,FLOOR=15,FREE=2,FORK=3;   // the skill each step up wants; what a done task is worth; sick days in thirty; a missed shift; it never falls below this by staying away; days off in any seven; the step where the road splits
// after the fourth step he picks one of two ways up: [name, what it is, [title, pay] x3]
export const WAYS={
  office:[['The top floor','Run the whole company',[['Vice president',600],['Chief operating officer',840],['Chief executive',1250]]],['The creative side','Make the work people remember',[['Creative lead',580],['Creative director',860],['Head of the studio',1180]]]],
  barista:[['A chain of your own','More shops, more keys',[['Two shops',400],['Regional owner',590],['Coffee king',880]]],['The roastery','Your beans in everybody’s cup',[['Roaster',390],['Master roaster',610],['Roastery founder',850]]]],
  mechanic:[['Race team','Pit lane, fast hands',[['Race mechanic',560],['Crew chief',800],['Team boss',1150]]],['Classics','Old cars, brought back',[['Restorer',540],['Master restorer',820],['Name on the door',1120]]]],
  security:[['Close protection','One person, kept safe',[['Bodyguard',520],['Lead bodyguard',760],['Head of detail',1080]]],['The control room','See it before it happens',[['Systems lead',510],['Risk director',780],['Security firm owner',1100]]]],
  lab:[['Medicine','Things that make people well',[['Principal investigator',720],['Head of medicine',1000],['Prize winner',1450]]],['Machines','Things that move by themselves',[['Robotics lead',710],['Chief engineer',1020],['Inventor of the year',1420]]]],
  chef:[['Your own table','Twelve seats, a year’s wait',[['Chef patron',540],['Starred chef',800],['A legend',1200]]],['On screen','Cook for a million at once',[['Guest judge',530],['Show host',820],['Household name',1180]]]],
  docks:[['The union hall','Speak for all of them',[['Shop steward',640],['Local president',880],['National president',1250]]],['The harbor office','Every ship asks you first',[['Berth planner',630],['Harbor master',900],['Port director',1230]]]],
  plant:[['The design floor','What gets built next',[['Process engineer',600],['Chief designer',860],['Head of engineering',1200]]],['The front office','What it costs, who buys it',[['Operations manager',590],['Director of works',870],['President of the works',1220]]]],
  army:[['Command','Hundreds answer to you',[['Major',620],['Colonel',880],['General',1300]]],['Special service','The ones nobody talks about',[['Team leader',630],['Mission commander',890],['Director of special service',1280]]]],
  ware:[['The whole network','Every truck, every door',[['Site manager',500],['Network manager',730],['Head of logistics',1050]]],['Your own trucks','Your name down the side',[['Owner-driver',490],['Fleet owner',750],['Freight boss',1080]]]]};
export const ways=k=>WAYS[k]||[];
// all the steps of the job he has: four everybody climbs, three more on the way he picked (none until he picks)
export function ladder(c,j){const w=j&&j.way!=null&&ways(j.career)[j.way];return w?[...c.levels,...w[2]]:c.levels;}
// how he works the day; it stays until he picks another
export const HOWS={usual:{icon:'🙂',name:'As usual',say:'A normal day.',perf:0,fill:{}},hard:{icon:'🔥',name:'Work hard',say:'Performance climbs faster. You come home worn out.',perf:9,fill:{energy:-14,fun:-10}},easy:{icon:'🧃',name:'Take it easy',say:'You come home with something left. Performance climbs slower.',perf:-9,fill:{energy:14,fun:12}},people:{icon:'🗣',name:'Get to know people',say:'Good for company and charm. A little less gets done.',perf:-4,fill:{social:20,fun:5}}};
export const howOf=j=>ON.career&&HOWS[j&&j.how]?j.how:'usual';
export function setHow(sim,k,who=sim.me){const j=sim.job(who);if(!j||!HOWS[k])return {ok:false,text:'No such way to work.'};j.how=k;sim.save();return {ok:true,text:`${HOWS[k].icon} ${HOWS[k].name}.`};}
export const dayWorked=(sim,c,who)=>!ON.career?0:taskBonus(sim,c,who)+(c.real?0:HOWS[howOf(sim.job(who))].perf);
export const homeFrom=j=>HOWS[howOf(j)].fill;
// the last seven days: w worked, o day off, s sick, f a free day, m missed
export const mark=(j,d,k)=>{j.week=[...(j.week||[]).filter(x=>x[0]>d-7&&x[0]!==d),[d,k]].sort((a,b)=>a[0]-b[0]);};
export const weekOf=(sim,who=sim.me)=>{const j=sim.job(who),d=dayOf(sim);return j?Array.from({length:7},(_,i)=>{const x=(j.week||[]).find(q=>q[0]===d-6+i);return {day:d-6+i,k:x?x[1]:''};}):[];};
// something to do before the shift: one a day, the same all day
export const TASKS=[{k:'skill',icon:'📘',say:c=>`Practise your ${c.skill} today`,done:(n,b,s)=>s-b.skill>=.15},{k:'fresh',icon:'🚿',say:()=>'Turn up washed and fed',done:n=>n.hygiene>=70&&n.hunger>=60},{k:'rest',icon:'🛏️',say:()=>'Get a proper night’s sleep first',done:n=>n.energy>=75},{k:'mood',icon:'😊',say:()=>'Go in with a smile: have some fun first',done:n=>n.fun>=70},{k:'people',icon:'💬',say:()=>'Talk to people today',done:n=>n.social>=70}];
const needsOf=(sim,who)=>{const L=sim.life,c=L&&L.s&&L.s.chars&&L.s.chars[who];return (c&&c.needs)||{};},skillOf=(sim,who,k)=>{const p=sim.person(who);return (p&&p.skills&&p.skills[k])||0;};
export function task(sim,c,who=sim.me){const j=sim.job(who);if(!j)return null;const d=dayOf(sim);if(!j.task||j.task.day!==d)j.task={day:d,k:(d*7+(j.shifts||0)*3+String(who).length)%TASKS.length,skill:skillOf(sim,who,c.skill),done:false};const T=TASKS[j.task.k];
  if(!j.task.done&&j.lastDay!==d&&T.done(needsOf(sim,who),j.task,skillOf(sim,who,c.skill)))j.task.done=true;return {icon:T.icon,text:T.say(c),done:j.task.done,used:j.lastDay===d};}
export const taskBonus=(sim,c,who)=>{const t=task(sim,c,who);return t&&t.done?TASK:0;};
// the next step: what it asks for and what he has of it
const fork=(c,j)=>j.level===FORK&&j.way==null&&c.levels.length===FORK+1&&ways(j.career).length>0;
export function next(sim,c,who=sim.me){const j=sim.job(who);if(!ON.career){const L=j&&ladder(c,j),n=L&&L[j.level+1];return n?{title:n[0],pay:n[1],perf:Math.round(j.perf),perfOk:j.perf>=100,skill:c.skill,want:0,have:0,part:100,skillOk:true}:null;}if(!j||j.level>=ladder(c,j).length-1&&!fork(c,j))return null;if(fork(c,j)){const want=SKILL_FOR[FORK],have=skillOf(sim,who,c.skill);return {fork:true,title:'the next step',pay:0,perf:Math.round(j.perf),perfOk:j.perf>=100,skill:c.skill,want,have:Math.floor(have),part:cl(have/want*100),skillOk:have>=want};}const L=ladder(c,j),want=SKILL_FOR[j.level]||0,have=skillOf(sim,who,c.skill);return {title:L[j.level+1][0],pay:L[j.level+1][1],perf:Math.round(j.perf),perfOk:j.perf>=100,skill:c.skill,want,have:Math.floor(have),part:want?cl(have/want*100):100,skillOk:have>=want};}
export const canGoUp=(sim,c,who)=>{const n=next(sim,c,who);return !!n&&!n.fork&&n.perfOk&&n.skillOk;};
// up a step: a new title, more a shift, and something extra with it
export function goUp(sim,c,who=sim.me){const j=sim.job(who),L=ladder(c,j);j.level++;j.perf=20;const [title,n]=L[j.level],extra=n*2;if(!ON.career){sim.stat(who,'promos');return ` 🎉 Promoted to ${title}!`;}sim.pay(who,extra,'bank');sim.stat(who,'promos');if(j.level>=FORK&&sim.stand)sim.stand.deed('promo',j.level-FORK+1,who);return ` 🎉 Promoted to ${title}! $${extra.toLocaleString('en-US')} extra with it.`;}
export function pickWay(sim,c,i,who=sim.me){const j=sim.job(who),w=j&&ways(j.career)[+i];if(!w)return {ok:false,text:'No such way.'};if(!fork(c,j))return {ok:false,text:j.way!=null?'You picked your way already.':'Not yet.'};j.way=+i;let text=`${w[0]}: ${w[1].toLowerCase()}.`;if(canGoUp(sim,c,who))text+=goUp(sim,c,who);sim.save();return {ok:true,text:sim.note(text,who)};}
// ---- away from work: five shifts earn a paid day off (three saved at most), three sick days in thirty days at half pay
export const daysOff=j=>cl(Math.floor((j.shifts||0)/5)-(j.took||0),0,3);
export const offToday=(sim,who=sim.me)=>{if(!ON.career)return false;const j=sim.job(who);return !!j&&j.off===dayOf(sim);};
export function callOff(sim,c,kind,who=sim.me,roll=Math.random()){const j=sim.job(who),d=dayOf(sim),no=text=>({ok:false,text});if(!j)return no('No job to call.');if(j.lastDay===d)return no('You already worked today.');if(j.off===d)return no('You are off today already.');const day=sim.name?sim.name(who):who;
  const pay=(n)=>{const p=Math.round(ladder(c,j)[j.level][1]*n);sim.pay(who,p,'bank');return p;};
  if(kind==='day'){if(daysOff(j)<1)return no('No days off saved. Every five shifts earns one.');j.took=(j.took||0)+1;j.off=d;mark(j,d,'o');const p=pay(1);sim.save();return {ok:true,text:sim.note(`🏖 ${day} has the day off, paid: $${p}.`,who)};}
  j.sick=(j.sick||[]).filter(x=>d-x<30);if(j.sick.length>=SICK_MAX)return no(`${SICK_MAX} sick days in thirty days is all they allow.`);j.sick.push(d);j.off=d;mark(j,d,'s');const p=pay(.5),n=needsOf(sim,who),ill=n.energy<30||n.hunger<20||sim.days&&sim.days.ill&&sim.days.ill(who);let text=`🤒 ${day} called in sick: $${p}, half pay.`;if(!ill&&roll<.25){j.perf=cl(j.perf-10);text+=' Somebody saw you out. Performance down.';}sim.save();return {ok:true,text:sim.note(text,who)};}
// when the next shift is, in plain words
export const hour12=h=>`${h%12||12} ${h%24<12?'AM':'PM'}`;
export function shiftWhen(sim,c,hour,who=sim.me){const j=sim.job(who);if(!j)return '';const d=dayOf(sim),t=`${hour12(c.start)} to ${hour12(c.end)}`;if(j.lastDay===d||j.off===d)return `Tomorrow, ${t}`;if(sim.onShift(hour,who))return 'Now, until '+hour12(c.end);return (hour<c.start?'Today, ':'Tomorrow, ')+t;}
// a day gone by with no shift and no call: any two in seven are his own, after that it shows. Three at most after a long time away, and nobody is let go for it here
export function careerTick(sim,all){const out=[],d=dayOf(sim);for(const [who,j] of Object.entries(sim.s.jobs||{})){const c=all[j.career];if(!c)continue;if(!ON.career){if(j.seen!=null)j.seen=d;continue;}if(j.seen==null){j.seen=j.from=d;continue;}if(d<=j.seen)continue;let miss=0;for(let x=Math.max(j.seen,d-3);x<d;x++)if(j.lastDay!==x&&j.off!==x&&x>(j.from??-1)){if((j.week||[]).filter(q=>q[0]>x-7&&q[1]==='f').length<FREE)mark(j,x,'f');else{mark(j,x,'m');miss++;}}j.seen=d;
    if(miss&&j.perf>FLOOR&&(j.shifts||0)>0){const was=j.perf;j.perf=Math.max(FLOOR,j.perf-miss*MISS);if(who===sim.me&&was-j.perf>=1)out.push(sim.note(`⏰ ${miss===1?'A missed shift':miss+' missed shifts'} at ${c.name}: performance ${Math.round(j.perf)}%.`,who));}}return out;}
