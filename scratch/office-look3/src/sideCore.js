// Side activities with the personas, the rules only (owner, 2026-12-13: "Maybe I can fight crime with Batman… Do experiments in
// the lab with S.T.E.P.H.A.N.I.E."). No three.js or DOM, so node tests it (test-drive-side.mjs). side.js puts it in the game.
// Everything takes a random source R() so a test can pin the dice. Nothing here touches his money (it mirrors real life).
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const pickR=(R,a)=>a[Math.floor(R()*a.length)%a.length];

// ---- crime fighting with Batman
export const HERO_RANKS=[[0,'Rookie'],[60,'Vigilante'],[180,"Batman's partner"],[400,'Gotham-grade'],[800,"The Dark Knight's equal"]];
export const heroRank=xp=>{let r=0;for(let i=0;i<HERO_RANKS.length;i++)if((xp||0)>=HERO_RANKS[i][0])r=i;return {i:r,name:HERO_RANKS[r][1],next:HERO_RANKS[r+1]?HERO_RANKS[r+1][0]:null};};
export const CRIMES=[
  {id:'mugging',label:'Mugging',where:'Someone is being robbed on the street.',diff:0,rank:0},
  {id:'breakin',label:'Car break-in',where:'A guy is smashing car windows.',diff:-.05,rank:0},
  {id:'purse',label:'Purse snatcher',where:'A purse snatcher is working the block.',diff:0,rank:0},
  {id:'fight',label:'Street fight',where:'A fight broke out and it is getting ugly.',diff:.05,rank:0},
  {id:'store',label:'Store robbery',where:'Armed robbery at a corner store.',diff:.12,rank:1},
  {id:'gang',label:'Gang of thugs',where:'A crew of thugs is shaking down a shop owner.',diff:.2,rank:2},
];
export const APPROACHES=[
  {k:'fight',label:'👊 Take him down',base:.6,xp:30,energy:-14},
  {k:'talk',label:'🗣 Talk him down',base:.5,xp:25,energy:-4},
  {k:'batman',label:'🦇 Let Batman lead',base:.88,xp:12,energy:-6},
];
export const crimesFor=xp=>CRIMES.filter(c=>c.rank<=heroRank(xp).i);
export const pickCrime=(R,xp)=>pickR(R,crimesFor(xp));
// the odds of one approach: rank, energy, mood, and the night (Batman's hours) all count
export function chanceOf(approach,crime,{xp=0,energy=70,moodScore=0,night=false}={}){const a=APPROACHES.find(x=>x.k===approach)||APPROACHES[0];
  let c=a.base-crime.diff+heroRank(xp).i*.05+(night?.06:0);
  if(a.k==='fight')c+=(energy-60)/250;
  if(a.k==='talk')c+=clamp(moodScore,-6,6)*.025;
  return clamp(c,.08,.97);}
export function resolveCall(R,approach,crime,ctx){const a=APPROACHES.find(x=>x.k===approach)||APPROACHES[0],p=chanceOf(a.k,crime,ctx),ok=R()<p;
  const xp=ok?Math.round(a.xp*(1+crime.diff+(ctx&&ctx.night?.25:0))):5;
  const line=ok?pickR(R,LINES[a.k].ok):pickR(R,LINES[a.k].no);
  return {ok,xp,chance:p,line,energy:a.energy,fun:ok?25:8,social:10,moodlet:ok?'hero':'gotaway',friend:ok?5:2};}
// the record a call leaves (life.s.side.hero)
export function heroAfter(st,res){st=st&&typeof st==='object'?st:{};const before=heroRank(st.xp).i;
  const o={xp:(st.xp||0)+res.xp,cases:(st.cases||0)+(res.ok?1:0),lost:(st.lost||0)+(res.ok?0:1),streak:res.ok?(st.streak||0)+1:0};
  o.best=Math.max(st.best||0,o.streak);o.rankUp=heroRank(o.xp).i>before;return o;}
const LINES={
  fight:{ok:['One clean takedown. Batman cuffs him: "GCPD will pick him up."','He swings, you duck, he hits the pavement. Batman nods. "Not bad."','Two hits, done. Batman: "You hold back. Good."'],
    no:['He slips your grab and bolts down an alley. Batman: "Next time, watch his feet."','He catches you with a cheap shot and gets away. Batman: "Shake it off."']},
  talk:{ok:['You talk him down. He drops it and puts his hands up. Batman: "Words can work too."','"It is not worth it, man." He believes you. Batman cuffs him quietly.'],
    no:['He is not listening. He shoves past you and runs.','"Mind your business." He is gone before you finish the sentence.']},
  batman:{ok:['Batman drops from above. It is over in a second. You handle the victim.','A batarang, a cape, a cuffed suspect. You keep the crowd back.'],
    no:['Even Batman loses one sometimes. The suspect got into a car and was gone.']},
};

// ---- experiments in the lab with S.T.E.P.H.A.N.I.E.
export const LAB_LEVELS=[0,80,200,380,620,950];
export const labLevel=xp=>{let l=1;for(let i=1;i<LAB_LEVELS.length;i++)if((xp||0)>=LAB_LEVELS[i])l=i+1;return l;};
export const EXPERIMENTS=[
  {id:'glow',name:'Glow serum',field:'Chemistry',lvl:1,steps:[
    {q:'Heat the base. How hot?',opts:['Low simmer','Medium','Full boil'],best:1,hint:'"Medium. Boil it and it goes cloudy."'},
    {q:'Add the reagent. How?',opts:['All at once','Drop by drop','Stir it in fast'],best:1,hint:'"Drop by drop. Patience is half of chemistry."'},
    {q:'Cool it down.',opts:['Ice bath','Leave it on the bench','Put it in the freezer'],best:0,hint:'"Ice bath, quick, before it settles."'}]},
  {id:'robot',name:'Teach the pink robot a new trick',field:'Robotics',lvl:1,steps:[
    {q:'What should she learn?',opts:['Fetch a beaker','Dance','Sort the samples'],best:2,hint:'"Sorting. She is wasted on fetching."'},
    {q:'How do you train her?',opts:['Show her a hundred times','Write the code by hand','Let her watch the clones do it'],best:0,hint:'"Show her. She learns by example, like you."'},
    {q:'Test run.',opts:['Full speed','Half speed first','Blindfold her'],best:1,hint:'"Half speed first. Always."'}]},
  {id:'clone',name:'Clone stability check',field:'Biology',lvl:2,steps:[
    {q:'Which clone goes first?',opts:['The blue one','The green one','Both at once'],best:1,hint:'"The green one. The blue one thinks she is the original."'},
    {q:'Take a sample from…',opts:['A hair','A cheek swab','A blood draw'],best:1,hint:'"A swab. No need to make anyone bleed."'},
    {q:'Read the results with…',opts:['The microscope','The sequencer','Your gut'],best:1,hint:'"The sequencer. Your gut is not peer-reviewed."'}]},
  {id:'alien',name:'Alien sample analysis',field:'Xenobiology',lvl:3,steps:[
    {q:'Open the sample in…',opts:['The fume hood','The sealed glovebox','Your hands'],best:1,hint:'"The glovebox. I am not losing you to space mould."'},
    {q:'It moved. Now what?',opts:['Poke it','Feed it sugar','Lower the temperature'],best:2,hint:'"Cool it down. Slower means safer."'},
    {q:'Log it as…',opts:['Alive','Not alive','We need more data'],best:2,hint:'"More data. Science does not guess."'}]},
  {id:'shrink',name:'Shrink-ray prototype',field:'Physics',lvl:4,steps:[
    {q:'Power source?',opts:['The lab battery','The reactor tap','A car battery'],best:1,hint:'"The reactor tap. Anything less just tickles."'},
    {q:'Aim it at…',opts:['A coffee mug','A clone','The pink robot'],best:0,hint:'"The mug. Nobody we love."'},
    {q:'Fire for…',opts:['One second','Ten seconds','Hold it down'],best:0,hint:'"One second. Then we look."'}]},
  {id:'serum',name:'Super-soldier serum (safe version)',field:'Medicine',lvl:5,steps:[
    {q:'Base compound?',opts:['Protein isolate','Adrenaline','Mystery vial'],best:0,hint:'"Protein. H.A.V.E.N. would kill us otherwise."'},
    {q:'Test it on…',opts:['Yourself','Lab mice','A computer model first'],best:2,hint:'"Model it first. Then mice. Never you."'},
    {q:'Dose?',opts:['Tiny','Standard','Double'],best:0,hint:'"Tiny. We can always go up."'}]},
];
export const experimentsFor=lvl=>EXPERIMENTS.filter(e=>e.lvl<=lvl);
// one step: following her hint is the safe bet, the others are a gamble that gets better as he levels up
export const stepChance=(lvl,choice,best)=>clamp(choice===best?.82+lvl*.03:.3+lvl*.05,.05,.97);
export function labStep(R,lvl,step,choice){const ok=R()<stepChance(lvl,choice,step.best);return {ok,line:ok?pickR(R,STEP_OK):pickR(R,STEP_NO)};}
// three steps, scored 0-3
export function labGrade(score){return score>=3?{k:'breakthrough',label:'Breakthrough!',xp:55,fun:35,moodlet:'eureka',friend:6,line:'S.T.E.P.H.A.N.I.E.: "That is going in a paper. Your name is on it."'}
  :score===2?{k:'success',label:'It worked.',xp:35,fun:28,moodlet:'eureka',friend:4,line:'S.T.E.P.H.A.N.I.E.: "Clean result. I will take it."'}
  :score===1?{k:'fizzle',label:'It fizzled.',xp:18,fun:18,moodlet:null,friend:2,line:'S.T.E.P.H.A.N.I.E.: "Fizzled. That is still data. We go again."'}
  :{k:'boom',label:'Small explosion.',xp:12,fun:22,moodlet:'labmishap',friend:3,line:'*poof* A puff of pink smoke. S.T.E.P.H.A.N.I.E. is laughing too hard to be mad.'};}
export function labAfter(st,exp,grade){st=st&&typeof st==='object'?st:{};const before=labLevel(st.xp);
  const done={...(st.done||{})};done[exp.id]=(done[exp.id]||0)+1;
  const o={xp:(st.xp||0)+grade.xp,runs:(st.runs||0)+1,done,breakthroughs:(st.breakthroughs||0)+(grade.k==='breakthrough'?1:0)};
  o.levelUp=labLevel(o.xp)>before;o.unlocked=o.levelUp?EXPERIMENTS.filter(e=>e.lvl===labLevel(o.xp)).map(e=>e.name):[];return o;}
const STEP_OK=['The mix turns exactly the colour she said it would.','Steady readings. She gives you a thumbs up.','Smooth. The robots stop to watch.'];
const STEP_NO=['Hmm. That bubbled more than it should.','The readout spikes. She raises an eyebrow.','Something smells like burnt toast.'];
// the moodlets these add (life.js MOODLETS): name, feeling, strength, game hours
export const SIDE_MOODLETS={hero:['Saved the day','confident',3,5],gotaway:['He got away','tense',-1,2],eureka:['Eureka!','inspired',3,5],labmishap:['Lab mishap','embarrassed',1,2]};
