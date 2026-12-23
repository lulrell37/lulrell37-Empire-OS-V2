// Castle Doom, the rules (doomPlay.js puts bodies on them; test-doom-sim.mjs plays them): where Doom is at each hour, what Doom thinks of him, the forge
// (heat, hammer, quench), the rune lessons. Owner, 2026-12-17: an audience AS EQUALS (he never kneels or bows), favours, chess, sorcery and science, the state
// dinner, the forge, Doom's moods. No drawing here.
const cl=(v,a,b)=>v<a?a:v>b?b:v;
// ---- Doom's day: [from hour, spot of castleIn.js, sits, what he is at]
export const DAY=[[0,'doomLab',0,'at his instruments'],[4,'doomLib',1,'at his desk, writing'],[8,'doom',0,'in the throne hall, hearing petitions'],[12,'doomWar',1,'at the war table'],[15,'doomForge',0,'in the armoury'],[17,'doomLab',0,'in the laboratory'],[19,'doomFeast',1,'at table'],[21,'doomChess',1,'at the chess table']];
export const doomAt=h=>{h=((h%24)+24)%24;let r=DAY[0];for(const d of DAY)if(h>=d[0])r=d;return {spot:r[1],sit:!!r[2],what:r[3]};};
// ---- his standing with Doom, 0..100, kept in his Latveria record
export const RANKS=[[0,'A guest'],[15,'A respected guest'],[35,'A friend of Latveria'],[60,'Trusted'],[85,"Doom's equal"]];
export const rankOf=n=>RANKS.filter(r=>n>=r[0]).pop()[1];
export const standing=r=>r.standing==null?(r.standing=12):r.standing;
export function esteem(r,n){const was=rankOf(standing(r));r.standing=cl(r.standing+n,0,100);const now=rankOf(r.standing);return now!==was&&n>0?now:null;}
// an insult sends him out of the gates until this hour tomorrow; `now` = hours since the start of the game's clock
export const insult=(r,now)=>{esteem(r,-14);r.outTill=now+24;return r.outTill;};
export const banished=(r,now)=>!!r.outTill&&now<r.outTill&&r.outTill-now<=24;
// favours: what he may ask for, from which standing, and how many days until he may ask again
export const FAVOURS={coin:{name:'A purse from the treasury',from:15,days:3,text:'“Latveria pays what it values. Take it.”',crowns:120},ore:{name:'Star iron from the vaults',from:35,days:4,text:'“It fell on my mountains. Now it is yours. Use it.”',mats:{ore:3,star:1}},
  guard:{name:'A doombot to fight beside you',from:35,days:2,text:'“One will walk with you beyond the wall. Bring it back in one piece.”',flag:'botAid'},embassy:{name:'An embassy for the Empire',from:60,days:9999,text:'“There will be a house on the square with your crest over the door. No other nation has been given this.”',flag:'embassy'},time:{name:'The time platform',from:60,days:0,text:'“You may look. You may not touch what you see. You understand why.”',flag:'timeOk'}};
export function favour(r,k,day){const F=FAVOURS[k];if(!F)return {no:'“Speak plainly.”'};if(standing(r)<F.from)return {no:`“You ask for what I give to ${rankOf(F.from)==='Trusted'?'those I trust':'friends'}. Earn it.”`};const L=r.asked||(r.asked={});if(L[k]!=null&&day-L[k]<F.days)return {no:F.days>999?'“It is done already.”':'“You have had that of me lately. Ask again another day.”'};
  L[k]=day;if(F.crowns)r.crowns+=F.crowns;for(const m in F.mats||{})r.mats[m]=(r.mats[m]||0)+F.mats[m];if(F.flag)r[F.flag]=1;return {ok:F.text};}
// ---- the forge. Heat 0..1: works between .55 and .86 (orange to yellow); past .97 the steel burns. A blow lands when the hammer's swing meets the mark.
export const HOT=[.55,.86],BLOWS=12;
export class Forge{constructor(){this.heat=.05;this.shape=0;this.good=0;this.bad=0;this.burnt=0;this.at='fire';this.pump=false;this.sw=0;this.t=0;this.done=null;}
  get colour(){const h=this.heat;return h<.3?'grey':h<.55?'dull red':h<.72?'orange':h<.87?'yellow':'white';}
  get works(){return this.heat>=HOT[0]&&this.heat<=HOT[1]+.05;}
  step(dt){if(this.done)return;this.t+=dt;if(this.at==='fire'){this.heat=cl(this.heat+dt*(this.pump?.17:this.heat>.5?-.012:.03),0,1);if(this.heat>.97){this.burnt+=dt*.12;}}else this.heat=Math.max(0,this.heat-dt*.034);
    if(this.at==='anvil')this.sw=(this.sw+dt/1.15)%1;}          // the hammer's swing: up, and down onto the mark at .5
  mark(){return Math.abs(this.sw-.5);}
  hit(){if(this.at!=='anvil'||this.done)return null;const m=this.mark(),ok=m<.09,near=m<.18;this.sw=.62;if(!this.works){this.bad+=1;return 'cold';}
    this.shape=Math.min(1,this.shape+(ok?1:near?.6:.25)/BLOWS);if(ok)this.good++;else if(!near)this.bad+=.5;return ok?'true':near?'fair':'glance';}
  move(to){if(!this.done)this.at=to;}
  // into the water: only a shaped blade still hot takes an edge
  quench(){if(this.done)return this.done;const n=Math.max(1,this.good+this.bad),q=cl(this.shape*(.55+.45*this.good/Math.max(BLOWS*.6,n))-this.burnt-(this.heat<.42?.25:0)-this.bad*.02,0,1);return this.done={q,made:this.shape>=.8&&q>=.45,word:q>.86?'A masterwork':q>.68?'Fine work':q>=.45?'Sound work':'Scrap'};}}
// ---- the lessons: Doom draws a rune in the air, point by point, and he draws it back. The runes grow longer; three wrong and the light goes out.
export const PTS=[[0,1],[.87,.5],[.87,-.5],[0,-1],[-.87,-.5],[-.87,.5],[0,0]];
export class Runes{constructor(lv=0,rnd=Math.random){this.lv=lv;this.rnd=rnd;this.round=0;this.miss=0;this.won=0;this.next();}
  next(){const n=3+Math.min(5,Math.floor((this.lv+this.round)*.7)),S=[Math.floor(this.rnd()*7)];while(S.length<n){const p=Math.floor(this.rnd()*7);if(p!==S[S.length-1]&&!S.some((q,i)=>i&&(S[i-1]===S[S.length-1]&&q===p||q===S[S.length-1]&&S[i-1]===p)))S.push(p);}this.seq=S;this.show=0;this.t=0;this.said=[];this.state='show';this.round++;}
  step(dt){if(this.state!=='show')return;this.t+=dt;this.show=Math.min(this.seq.length,Math.floor(this.t/.62)+1);if(this.t>this.seq.length*.62+.7){this.state='draw';}}
  touch(i){if(this.state!=='draw')return null;if(i===this.said[this.said.length-1])return null;const want=this.seq[this.said.length];if(i!==want){this.miss++;this.said=[];if(this.miss>=3){this.state='over';return 'over';}this.state='show';this.t=0;this.show=0;return 'wrong';}
    this.said.push(i);if(this.said.length<this.seq.length)return 'on';this.won++;if(this.won>=4){this.state='over';return 'mastered';}this.next();return 'drawn';}}
export const LESSONS=[{id:'ward',name:'The first ward',from:0,says:'“Sorcery is discipline. Watch my hand. Then show me.”'},{id:'flame',name:'Cold fire',from:12,says:'“Fire that does not burn the hand that holds it. Begin.”'},{id:'gate',name:'The mathematics of doors',from:30,says:'“Every door is an equation. Solve it and it opens.”'},{id:'time',name:'What time is made of',from:55,says:'“Four men alive could follow this. Let us see if there are five.”'}];
// ---- the time platform: the castle's own years, seen from where he stands
export const TIMES=[{id:'first',name:'The first stones, 1340',sky:'#c9b48a',text:'Scaffolding where the great hall will be. Oxen on the ridge. A mason looks up, straight at you, and goes back to work.'},{id:'siege',name:'The long siege, 1571',sky:'#a8553a',text:'Smoke over the river. The gate holds. Someone on the wall is singing.'},{id:'boy',name:'A winter, long ago',sky:'#8ea6c4',text:'Snow. A boy with a satchel of books walks up the road alone, and does not look back once.'},{id:'dawn',name:'Tomorrow morning',sky:'#ffd9a0',text:'The same hall. The same window. You, at the war table, already arguing with him. He is losing.'}];
