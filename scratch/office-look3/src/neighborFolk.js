// Who lives in each house of the Suburbs (owner, 2026-12-21: he knocks, and he can go in anyone's house). Pure data, no three.js
// (test-neighbors.mjs): the household comes from the lot, so the same people always live at the same address. Fictional people; no
// names from his family, his team or his real life. Under-18s are `kid`: they only ever get their own short chat (main.js kidMenu),
// never the social menu, a contact card or texts.
const F=['Camille','Renee','Imani','Tamika','Lydia','Naomi','Simone','Vanessa','Adaeze','Carmen','Monique','Yolanda','Brianna','Corinne','Leila','Pilar','Jocelyn','Farah','Whitney','Odessa'];
const M=['Terrence','Malik','Jerome','Desmond','Curtis','Isaiah','Reggie','Kwame','Hector','Wendell','Quincy','Emmett','Darnell','Rashad','Victor','Elliott','Nathaniel','Clifton','Ernesto','Lamont'];
const KF=['Layla','Maya','Jada','Nyla','Skye','Aaliyah'],KM=['Jaylen','Micah','Caleb','Elijah','Tyson','Miles'];
const LAST=['Whitfield','Okafor','Prescott','Delgado','Hargrove','Mensah','Bellamy','Castillo','Everett','Fontaine','Grayson','Holloway','Ibarra','Kingsley','Lattimore','Merriweather','Nwosu','Pendleton','Rutledge','Sinclair','Tolliver','Vaughn','Winslow','Yarborough','Abernathy','Beaumont','Calloway','Dawson','Eastman','Fairchild','Gallagher','Hollis','Irving','Jefferson','Kendrick','Langston','Mayfield','Northrup','Osborne','Pettway','Quarles','Ramsey','Sheffield','Thornton','Underwood','Valdez','Wakefield','Ximenez','Yates','Zamora','Archer','Baptiste','Crenshaw','Dupree','Ellison','Freeman','Goodwin','Hightower','Isley','Jessup','Kimbrough','Ledbetter','Montoya','Nichols','Oyelaran','Paxton','Rivers','Stallworth','Tillman','Upshaw','Villareal','Westbrook','Youngblood'];
// what they do, and what they say: hi = when he walks up, a = what's going on here, b = anything for me
const JOBS=[
 {job:'Nurse',home:.35,hi:'“Hey neighbor. Just got off a double, so forgive the scrubs on the chair.”',a:'“I work nights over at Empire General. The house is quiet when I sleep and loud when I cook.”',b:'“Take some food with you. I always make too much.”'},
 {job:'Contractor',home:.3,hi:'“Come in, come in. Don’t look at the trim, I’m redoing it this weekend.”',a:'“I build other people’s kitchens all week, then come home and look at mine.”',b:'“If you ever put another floor on that tower, call me first.”'},
 {job:'Teacher',home:.3,hi:'“Oh, hi! I was just grading papers. Please, save me.”',a:'“Twenty-six fourth graders. This is the only quiet room in my life.”',b:'“Read something today. Even one page. I tell everybody that.”'},
 {job:'Software engineer',home:.85,hi:'“Hey! Good timing, my meeting just ended.”',a:'“I work from home, so the kitchen table is basically my office.”',b:'“Is it true your whole team at Empire Tower is A.I.? I’ve got questions.”'},
 {job:'Chef',home:.45,hi:'“You came at the right time. Smell that? That’s garlic and thyme.”',a:'“I run a kitchen downtown. On my day off I… cook. I know.”',b:'“Sit down, taste this and tell me the truth.”'},
 {job:'Barber',home:.4,hi:'“What’s good, Mr. Burrus. Who’s got you looking that sharp?”',a:'“Chair’s been busy all week. I hear everything in that shop, everything.”',b:'“Come by on a Tuesday. No wait on a Tuesday.”'},
 {job:'Real estate agent',home:.55,hi:'“Hello, hello! You’re not selling, are you? Because I could sell yours in a day.”',a:'“This street moves fast. Two offers on the corner house already.”',b:'“If you want another lot out here, tell me before you tell anyone else.”'},
 {job:'Truck driver',home:.4,hi:'“Hey, man. Three days on the road, I’m just happy to sit on something that isn’t moving.”',a:'“I’m home till Sunday, then it’s down to Atlanta and back.”',b:'“You need something hauled, you know where I live.”'},
 {job:'Musician',home:.75,hi:'“Oh hey! Was I too loud? Everybody says it’s fine, but I never know.”',a:'“Working on a new record. The bathroom has the best echo in the house.”',b:'“Come back when it’s done. You’ll be the first to hear it.”'},
 {job:'Accountant',home:.5,hi:'“Come on in. Shoes are fine, they’re all fine.”',a:'“Quiet season. In the spring you wouldn’t recognize me.”',b:'“Keep your receipts. That’s free, from me to you.”'}];
const RETIRED=[{job:'Retired postal worker',home:1,hi:'“Well, look who came to visit. Sit, sit.”',a:'“Thirty-one years carrying mail. I know every door on this street.”',b:'“Slow down now and then, young man. The money will still be there.”'},
 {job:'Retired principal',home:1,hi:'“Hello, dear. I was hoping somebody would knock today.”',a:'“We bought this place when there was nothing out here but trees.”',b:'“I made a pound cake. You are not leaving without a slice.”'}];
const KIDL={child:[{hi:'“Hi! Are you the guy from the big tower?”',a:'“I’m building a fort. You can’t come in it, it’s kids only.”',b:'“What do you call a sleeping dinosaur? A dino-snore!”'},{hi:'“Hey! I lost a tooth. Look!”',a:'“I have a spelling test. I already know all of them except one.”',b:'“Do you have a fast car? How fast? That fast?!”'}],
 teen:[{hi:'“Oh. Hey, Mr. Burrus.”',a:'“Homework. Then practice. Then more homework.”',b:'“I’m saving up for a car. A used one. For now.”'},{hi:'“Hey. They’re in the kitchen, I think.”',a:'“I’m trying to learn to edit videos. It takes forever.”',b:'“You really started all that from nothing? That’s kind of crazy.”'}]};
export const hashKey=k=>{let h=2166136261;for(const c of String(k)){h^=c.charCodeAt(0);h=Math.imul(h,16777619);}return h>>>0;};
const rng=s=>()=>{s=(s+0x6D2B79F5)|0;let t=Math.imul(s^s>>>15,1|s);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296;};
// key = the lot (houses.js lotKey); beds = bedrooms of the design, so a one-floor house isn't given five people
export const LASTS=LAST.length;
// n = the lot's place on the map: no two houses out there share a last name
export function household(key,beds=3,n=null){const R=rng(hashKey('home:'+key)),pick=L=>L[Math.floor(R()*L.length)],used=new Set(),name=L=>{for(;;){const n=pick(L);if(!used.has(n)){used.add(n);return n;}}};
  const last0=pick(LAST),last=n==null?last0:LAST[(n*29+7)%LAST.length],slug=String(key).replace(/-/g,'m').replace(/\W/g,'_'),out=[],add=(gender,stage,o={})=>{const kid=stage==='child'||stage==='teen',i=out.length,p={id:`nb_${slug}_${i}`,name:name(kid?(gender==='f'?KF:KM):(gender==='f'?F:M)),last,gender,stage,kid,...o};
    const J=kid?pick(KIDL[stage]):stage==='elder'?RETIRED[i%2]:(()=>{for(;;){const j=pick(JOBS);if(!out.some(q=>q.job===j.job))return j;}})();p.job=kid?(stage==='child'?'Kid':'Teenager'):J.job;p.lines={hi:J.hi,a:J.a,b:J.b};p.stay=kid?0:J.home;p.roll=R();out.push(p);return p;};
  const k=R(),g=()=>R()<.5?'f':'m';
  if(k<.46){add('f','adult');add('m','adult');const n=beds>3&&R()<.5?2:1;for(let i=0;i<n;i++)add(g(),R()<.6?'child':'teen');}
  else if(k<.6){add('f','elder');add('m','elder');}else if(k<.74){add('f','youngadult');add('m','youngadult');}
  else if(k<.86){add(g(),'adult');add(g(),R()<.5?'child':'teen');}else add(g(),'adult');
  return {key,last,title:`The ${last} house`,people:out};}
// in the house now? Weekdays: work about 9 to 5 (some work from home), school 8 to 3; everyone is home in the evening and at night
export function isHome(p,hour,day=1){const wk=day>0&&day<6;if(p.kid)return !(wk&&hour>=8&&hour<15);
  if(p.stay>=1)return !(hour>=10&&hour<12&&p.roll<.3);if(wk)return !(hour>=8.5&&hour<17.5&&p.roll>p.stay);return !(hour>=11&&hour<16&&p.roll>.6);}
