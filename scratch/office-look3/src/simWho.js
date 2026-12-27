// Who a sim IS (Create-A-Sim; owner, 2026-12-26: "everything the sims creat a sim allows too, name, walk, personality, etc."): names, pronouns, age, who they are
// drawn to, voice, walk, traits that change how they live, a life goal, likes, family and a child / sibling / parent made from two people. Data and sums only
// (test-sim-who.mjs). Everything saved goes through cleanWho. The people made here are adults; children come from the family side of the game.
export const AGES={young:{label:'Young adult',years:'18-29',age:0},adult:{label:'Adult',years:'30-59',age:.45},elder:{label:'Elder',years:'60+',age:1}};   // age = where the ageing shape and skin start
export const PRONOUNS={he:['he','him','his','his','himself'],she:['she','her','her','hers','herself'],they:['they','them','their','theirs','themself']};
export const pronounsOf=w=>Array.isArray(w.pronouns)?w.pronouns:PRONOUNS[w.pronouns]||PRONOUNS.they;
// label, needs that run faster or slower, skills learned faster or slower, how much friendship / romance each talk is worth, and what it can't sit with
const t=(label,o={})=>({label,needs:{},skills:{},...o});
export const TRAITS={
  funny:t('Funny',{skills:{charisma:1.25},friend:1.15}),ambitious:t('Ambitious',{needs:{fun:1.15},work:1.25,not:['lazy']}),fit:t('Athletic',{needs:{energy:.8},skills:{fitness:1.5},not:['lazy']}),
  creative:t('Creative',{skills:{cooking:1.2},needs:{fun:.85}}),kind:t('Kind',{friend:1.3,not:['mean']}),confident:t('Confident',{skills:{charisma:1.35},romance:1.15,not:['shy']}),
  stylish:t('Stylish',{romance:1.1,needs:{hygiene:1.15},not:['slob']}),smart:t('Smart',{skills:{logic:1.5,science:1.4}}),adventurous:t('Adventurous',{needs:{fun:1.2,energy:.9},not:['homebody']}),
  homebody:t('Homebody',{needs:{social:.75,fun:.9},not:['adventurous','party']}),romantic:t('Romantic',{romance:1.35,not:['loner']}),faithful:t('Loyal',{friend:1.15,romance:1.1,not:['player']}),
  neat:t('Neat',{needs:{hygiene:.8},not:['slob']}),slob:t('Messy',{needs:{hygiene:.55},friend:.9,not:['neat','stylish']}),lazy:t('Lazy',{needs:{energy:1.3,fun:.8},skills:{fitness:.6},work:.85,not:['ambitious','fit']}),
  foodie:t('Food lover',{needs:{hunger:1.15},skills:{cooking:1.5}}),outgoing:t('Outgoing',{needs:{social:1.35},friend:1.25,not:['loner','shy']}),loner:t('Loner',{needs:{social:.45},friend:.8,not:['outgoing','party','romantic']}),
  shy:t('Shy',{skills:{charisma:.75},friend:.85,not:['confident','outgoing']}),hothead:t('Hot-headed',{friend:.9,fight:1.25,not:['calm']}),calm:t('Calm',{needs:{fun:.85},not:['hothead']}),
  handy:t('Handy',{skills:{mechanical:1.6}}),street:t('Street smart',{skills:{street:1.5}}),nightowl:t('Night owl',{night:.7,day:1.15,not:['earlybird']}),earlybird:t('Early bird',{night:1.25,day:.85,not:['nightowl']}),
  party:t('Party animal',{needs:{fun:1.3,social:1.15},friend:1.1,not:['homebody','loner']}),mean:t('Mean',{friend:.7,fight:1.15,not:['kind']}),player:t('Heartbreaker',{romance:1.2,not:['faithful']}),
  frugal:t('Careful with money',{spend:.9}),brave:t('Brave',{fight:1.15}),music:t('Music lover',{needs:{fun:.85}}),faith:t('Faithful to God',{needs:{social:.9,fun:.95}}),
};
export const MAX_TRAITS=5;
const mul=(w,f)=>(w&&w.traits||[]).reduce((a,k)=>{const v=TRAITS[k]&&f(TRAITS[k]);return a*(v||1);},1);
export const needRate=(w,need,hour=12)=>mul(w,x=>x.needs[need])*(need==='energy'?mul(w,x=>hour>=21||hour<5?x.night:hour<11?x.day:1):1);
export const skillRate=(w,sk)=>mul(w,x=>x.skills[sk]);
export const rate=(w,k)=>mul(w,x=>x[k]);   // friend, romance, work, fight, spend
export const clash=(L,k)=>L.filter(q=>(TRAITS[k].not||[]).includes(q)||(TRAITS[q].not||[]).includes(k));
// ---- the walk: laid over the walking clip. pace (steps to ground), swing (arms), sway (hips side to side, degrees), roll (shoulders), bob, lean (forward +), chin (up +), wide (feet apart), limp
const g=(label,o)=>({label,pace:1,swing:1,sway:0,roll:0,bob:0,lean:0,chin:0,wide:0,limp:0,...o});
// sexy (owner, 2026-12-26: "i need a female sexy walk"; grown women only, WALK_FOR): shift = hips over the standing leg (m), twist = hips turned with the step, arch = the small of the back, cross = one foot in front of the other as it lands (m)
export const WALKS={natural:g('Natural',{}),swagger:g('Swagger',{pace:.86,swing:1.25,sway:3,roll:7,bob:.012,lean:-3,chin:4,wide:.03}),confident:g('Confident',{pace:1.04,swing:1.15,roll:3,lean:-2,chin:5}),
  sexy:g('Sexy',{pace:.88,swing:1.08,sway:10,roll:5,lean:-2,chin:4,wide:-.03,shift:.034,twist:8,arch:7,cross:.115,elbow:5}),
  runway:g('Runway',{pace:.96,swing:.85,sway:9,roll:3,lean:-3,chin:5,wide:-.05}),smooth:g('Smooth',{pace:.88,swing:.9,sway:5,roll:4,lean:-2}),tough:g('Tough',{pace:.92,swing:1.1,roll:9,lean:2,chin:-3,wide:.07}),
  bouncy:g('Bouncy',{pace:1.12,swing:1.3,sway:2,bob:.03,chin:4}),relaxed:g('Relaxed',{pace:.82,swing:.75,sway:2,lean:-2}),hurried:g('In a hurry',{pace:1.28,swing:1.2,lean:6}),shy:g('Shy',{pace:.93,swing:.45,lean:4,chin:-11,wide:-.03}),
  proud:g('Proud',{pace:.94,swing:.8,roll:2,lean:-5,chin:9}),tired:g('Tired',{pace:.74,swing:.6,sway:2,roll:2,lean:8,chin:-9}),goofy:g('Goofy',{pace:1.08,swing:1.7,sway:6,roll:6,bob:.035,wide:.05}),
  soldier:g('Soldier',{pace:1.05,swing:.95,lean:-3,chin:5}),old:g('Older',{pace:.68,swing:.5,sway:3,lean:11,chin:-3,wide:.03}),limp:g('Limp',{pace:.76,swing:.8,sway:4,roll:4,limp:1})};
// how they stand (stance.js works each one out on the body); nothing picked = one that suits them, chosen once
export const STANDS={easy:'Easy',hip:'Hip out',poised:'Poised',handhip:'Hand on hip',both:'Both hands on hips',crossed:'Arms crossed',pockets:'Hands in pockets',one:'One hand in pocket',front:'Hands together',behind:'Hands behind back',proud:'Tall and proud',wide:'Feet apart',slouch:'Slouched',shy:'Shy'};
export const WALK_FOR={sexy:(sex,child)=>sex==='f'&&!child},walkOk=(k,sex,child)=>!WALK_FOR[k]||WALK_FOR[k](sex,child);
export const RUNS={natural:'Natural',long:'Long strides',quick:'Quick steps',heavy:'Heavy'};
export const VOICES={warm:'Warm',deep:'Deep',smooth:'Smooth',bright:'Bright',raspy:'Raspy',soft:'Soft',bold:'Bold',sharp:'Sharp'};
export const OUTFITS={everyday:'Everyday',formal:'Formal',work:'Work',gym:'Gym',sleep:'Sleep',party:'Party',swim:'Swim',cold:'Cold weather',hot:'Hot weather'};
export const LIKES={music:['Hip hop','R&B','Gospel','Jazz','Soul','Rock','House','Reggae','Classical','Country'],food:['Soul food','Seafood','Steak','Pizza','Tacos','Sushi','Salads','Desserts','Spicy food'],
  doing:['Cooking','Fitness','Reading','Gaming','Dancing','Fishing','Golf','Cars','Fashion','Church','Travel','Painting','Movies','Swimming','Shooting range'],colour:['Black','White','Gold','Red','Blue','Green','Purple','Pink','Orange','Grey'],
  look:['Streetwear','Suits','Sporty','Vintage','Simple','Flashy']};
export const KIN={partner:'partner',parent:'child',child:'parent',sibling:'sibling',grandparent:'grandchild',grandchild:'grandparent',cousin:'cousin',friend:'friend',roommate:'roommate'};   // what they are to me -> what I am to them
const str=(v,n)=>String(v==null?'':v).replace(/[\u0000-\u001f<>]/g,'').trim().slice(0,n),has=(o,k,d)=>typeof k==='string'&&Object.hasOwn(o,k)?k:d,num=(v,a,b,d)=>Number.isFinite(+v)&&v!==null&&v!==''?Math.min(b,Math.max(a,+v)):d;
export function cleanWho(w){w=w&&typeof w==='object'&&!Array.isArray(w)?w:{};const o={first:str(w.first,40),last:str(w.last,40),bio:str(w.bio,400)};
  if(w.nick)o.nick=str(w.nick,40);
  o.pronouns=Array.isArray(w.pronouns)&&w.pronouns.length===5&&w.pronouns.every(q=>str(q,14))?w.pronouns.map(q=>str(q,14)):has(PRONOUNS,w.pronouns,'they');
  o.age=has(AGES,w.age,'young');o.into=['men','women','everyone'].filter(k=>Array.isArray(w.into)&&w.into.includes(k));o.exploring=!!w.exploring;
  o.voice={kind:has(VOICES,w.voice&&w.voice.kind,'warm'),pitch:num(w.voice&&w.voice.pitch,-1,1,0),pace:num(w.voice&&w.voice.pace,-1,1,0)};
  o.walk=has(WALKS,w.walk,'natural');o.run=has(RUNS,w.run,'natural');if(w.feel!=null)o.feel=num(w.feel,0,2,1);   // how strongly the walk shows
  if(has(STANDS,w.stance,null))o.stance=w.stance;
  o.stanceBy={};for(const k in w.stanceBy&&typeof w.stanceBy==='object'?w.stanceBy:{})if(Object.hasOwn(OUTFITS,k)&&has(STANDS,w.stanceBy[k],null))o.stanceBy[k]=w.stanceBy[k];
  o.walkBy={};for(const k in w.walkBy&&typeof w.walkBy==='object'?w.walkBy:{})if(Object.hasOwn(OUTFITS,k)&&has(WALKS,w.walkBy[k],null))o.walkBy[k]=w.walkBy[k];   // a walk of its own per outfit
  o.traits=[];for(const k of Array.isArray(w.traits)?w.traits:[])if(has(TRAITS,k,null)&&!o.traits.includes(k)&&!clash(o.traits,k).length&&o.traits.length<MAX_TRAITS)o.traits.push(k);
  o.goal=str(w.goal,20)||null;const pick=(L,not=[])=>[...new Set((Array.isArray(L)?L:[]).filter(q=>Object.entries(LIKES).some(([k,v])=>typeof q==='string'&&q.startsWith(k+':')&&v.includes(q.slice(k.length+1)))&&!not.includes(q)))];
  o.likes=pick(w.likes);o.dislikes=pick(w.dislikes,o.likes);const tr=L=>[...new Set((Array.isArray(L)?L:[]).filter(k=>has(TRAITS,k,null)))].slice(0,5);o.turnOn=tr(w.turnOn);o.turnOff=tr(w.turnOff).filter(k=>!o.turnOn.includes(k));
  o.kin={};for(const [id,k] of Object.entries(w.kin&&typeof w.kin==='object'?w.kin:{}))if(/^[\w-]{2,60}$/.test(id)&&has(KIN,k,null)&&id!=='__proto__')o.kin[id]=k;return o;}
export const fullName=w=>[w.first,w.last].filter(Boolean).join(' ');
// their type for the romance side (romance.js appeal): only the traits it knows, filled from what was picked; null = nothing picked, the game rolls one
export function appealFrom(w,known){const f=L=>(L||[]).filter(k=>known.includes(k));const h=f(w&&w.traits),l=f(w&&w.turnOn),d=f(w&&w.turnOff);return h.length||l.length||d.length?{has:h,likes:l,dislikes:d,style:h.includes('funny')?'playful':h.includes('smart')?'nerdy':h.includes('confident')?'bold':h.includes('stylish')?'smooth':'sweet',hate:null}:null;}
// a family tie goes on both people
export function tie(whoA,idA,whoB,idB,k){if(!KIN[k]||idA===idB)return false;(whoA.kin??={})[idB]=k;(whoB.kin??={})[idA]=KIN[k];return true;}
// Relatives off two people's shapes: each feature comes whole from one of them or a bit of both, a pair (left / right) together, plus a small change of its own.
export function blend(A,B,rand=Math.random,own=.12){const o={},keys=new Set([...Object.keys(A),...Object.keys(B)].map(k=>k.replace('/r-','/l-').replace(/^[mf]:/,'*:')));
  for(const k of keys){const both=k.startsWith('*:')?['m'+k.slice(1),'f'+k.slice(1)]:k.includes('/l-')?[k,k.replace('/l-','/r-')]:[k],at=(P,q)=>k[0]==='*'?(P[both[0]]||0)+(P[both[1]]||0):P[q]||0,r=rand(),m=r<.38?0:r<.76?1:rand(),j=(rand()-.5)*2*own;
    for(const q of both){const v=at(A,q)*(1-m)+at(B,q)*m+j;if(Math.abs(v)>1e-3)o[q]=v;}}return o;}
// a parent (or a child) of ONE person: mostly theirs, the rest their own
export const kinOf=(A,rand=Math.random)=>blend(A,Object.fromEntries(Object.entries(A).map(([k,v])=>[k,v*(rand()*.9)])),rand,.3);
// The family page asks one thing: "this Sim is their …" (owner, 2026-12-27: "its difficult to understnd. i need simplicity"). What THEY are to this Sim (KIN) -> what this Sim is to them, said the way the person is.
const SAID={parent:['Daughter','Son','Child'],sibling:['Sister','Brother','Sibling'],child:['Mother','Father','Parent'],grandchild:['Grandmother','Grandfather','Grandparent'],grandparent:['Granddaughter','Grandson','Grandchild'],cousin:['Cousin'],partner:['Partner'],friend:['Friend'],roommate:['Roommate']};
export const BLOOD=['parent','sibling','child','grandchild','grandparent','cousin'];
export const said=(k,w)=>{const q=SAID[k];return q?q[q.length<2?0:w&&w.pronouns==='she'?0:w&&w.pronouns==='he'?1:2]:'';};
// a relative's shape for this Sim: off one person or two, on this Sim's own sex, at this Sim's own age and height; a switch is never passed on
export function alike(own,sex,A,B){const o=B?blend(A,B):kinOf(A),r={};const keep=k=>/^[mf]:(age|height)$/.test(k)||k.startsWith('ass:');for(const k in o)if(!keep(k))r[k.replace(/^[mf]:/,sex+':')]=o[k];for(const k in own)if(keep(k))r[k]=own[k];return r;}
