// Sims-style relationship bars (Mr. Burrus, 2026-12-11): EVERY character gets BOTH bars. FRIENDSHIP and ROMANCE each run
// from -100 to +100 with a label that changes as it moves. Joking, complimenting and helping raise friendship; flirting
// raises romance; insults or ignoring lower them; both fade toward 0 when he doesn't keep in touch. Each person's bars
// are saved separately. Pure (no React, no storage): the app saves `serialize(state)` through app_settings.
export const MIN=-100,MAX=100;
export const FRIEND_LABELS=[[-100,'enemy'],[-60,'disliked'],[-20,'stranger'],[0,'acquaintance'],[25,'friend'],[55,'good friend'],[85,'best friend']];
export const ROMANCE_LABELS=[[-100,'repulsed'],[-40,'turned off'],[-10,'nothing'],[10,'spark'],[30,'crush'],[60,'partner'],[90,'soulmate']];
export const clamp=v=>Math.max(MIN,Math.min(MAX,Number.isFinite(v)?v:0));
function pick(table,v){let out=table[0][1];for(const[t,l]of table)if(v>=t)out=l;return out;}
export const friendLabel=v=>pick(FRIEND_LABELS,clamp(v));
export const romanceLabel=v=>pick(ROMANCE_LABELS,clamp(v));

// what an action does: [friendship, romance]
export const ACTIONS={
  chat:[1,0],joke:[4,0],compliment:[5,1],help:[8,0],gift:[6,2],flirt:[1,7],
  insult:[-12,-8],ignore:[-3,-2],argue:[-6,-1],apologize:[5,0],
};
// per day without contact, once he has been away 1 day: a fixed slow slide toward 0 (never past it)
export const FADE_PER_DAY=2,GRACE_DAYS=1;

export const blank=(now=0)=>({friendship:0,romance:0,last:now,met:false});
export function apply(rel,action,now=Date.now()){
  const a=ACTIONS[action];if(!a)return rel||blank(now);
  const r=fade(rel||blank(now),now);
  return{friendship:clamp(r.friendship+a[0]),romance:clamp(r.romance+a[1]),last:now,met:true};
}
export function fade(rel,now=Date.now()){
  if(!rel)return blank(now);
  const days=(now-(rel.last||now))/86400000-GRACE_DAYS;
  if(!(days>0))return rel;
  const slide=v=>v>0?Math.max(0,v-days*FADE_PER_DAY):Math.min(0,v+days*FADE_PER_DAY);
  return{...rel,friendship:slide(rel.friendship),romance:slide(rel.romance)};
}
export function view(rel,now=Date.now()){
  const r=fade(rel||blank(now),now);
  return{friendship:Math.round(r.friendship),romance:Math.round(r.romance),friendLabel:friendLabel(r.friendship),romanceLabel:romanceLabel(r.romance),
    // bar fill 0..1 with 0.5 as the middle (negative left of it)
    friendFill:(clamp(r.friendship)+100)/200,romanceFill:(clamp(r.romance)+100)/200};
}

// his words -> an action, by code (no AI). Questions, quotes and reported speech never count; one action per message.
const RX=[
  ['insult',/\b(you(?:'re| are)? (?:stupid|useless|trash|garbage|worthless|an idiot|dumb)|shut up|i hate you|fuck you|piss(?:ing)? me off)\b/i],
  ['apologize',/\b(i'?m sorry|my bad|i apologi[sz]e|sorry about)\b/i],
  ['flirt',/\b(you(?:'re| are) (?:so )?(?:sexy|hot|beautiful|gorgeous|cute)|i (?:like|love|want) you|be mine|date me|kiss|you look (?:so )?(?:good|amazing|stunning)|wanna go out)\b/i],
  ['compliment',/\b(good job|great job|nice work|well done|thank you|thanks|appreciate (?:you|it)|you(?:'re| are) (?:the best|amazing|awesome|great|smart|brilliant))\b/i],
  ['joke',/\b(lol|lmao|haha|just kidding|jk|funny)\b/i],
  ['help',/\b(let me help|i'?ll help|need a hand|i got you|i'?ve got you|i'?ll cover|i'?ll handle)\b/i],
];
export function classify(text){
  const t=String(text||'').trim();
  if(!t||t.length>600)return 'chat';
  const body=t.replace(/"[^"]*"|“[^”]*”/g,' ').replace(/\b(he|she|they|someone) (said|says|told)\b[^.!?]*/gi,' ');
  if(/\?\s*$/.test(body)&&!/\b(you|u) (are|r)\b/i.test(body))return 'chat';
  for(const[a,re]of RX)if(re.test(body))return a;
  return 'chat';
}

// ---- the saved shape: { [personId]: rel }
export function parse(json){try{const o=JSON.parse(json||'{}');return o&&typeof o==='object'&&!Array.isArray(o)?o:{};}catch{return{};}}
export const serialize=state=>JSON.stringify(state||{});
export function bump(state,id,action,now=Date.now()){return{...(state||{}),[id]:apply((state||{})[id],action,now)};}
