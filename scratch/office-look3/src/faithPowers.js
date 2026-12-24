// His own powers in the Marches, from scripture (owner, 2026-12-23: "Now i want you to give me christian powers for the marches. Look them up also"; the list he was
// given is the Drive note "Christian Powers for the Marches"). God's power given to him, never sorcery: gold and white, never Doom's green, and he stands for all of
// it. Rules only: combatSim.js calls these for a hero with `faith`; faithFx.js draws them. fp = what it asks of him, cd = seconds before the same again.
const PI=Math.PI,hyp=Math.hypot;
export const FAITH={
  sword:{n:1,icon:'🗡️',name:'Sword of the Spirit',ref:'Ephesians 6:17',verse:'“…the sword of the Spirit, which is the word of God.”',does:'A cut of light goes out from the blade.',fp:12,cd:0},
  shield:{n:2,icon:'🛡️',name:'Shield of Faith',ref:'Ephesians 6:16',verse:'“…you can extinguish all the flaming arrows of the evil one.”',does:'Arrows, bolts and fire go out before they reach you.',fp:18,cd:20},
  fire:{n:3,icon:'🔥',name:'Fire from Heaven',ref:'1 Kings 18:38',verse:'“Then the fire of the LORD fell…”',does:'Fire falls on the enemies before you.',fp:26,cd:14},
  shout:{n:4,icon:'📯',name:'Shout of Jericho',ref:'Joshua 6:20',verse:'“…when the men gave a loud shout, the wall collapsed…”',does:'Everyone close goes down. Shields break.',fp:24,cd:18},
  strength:{n:5,icon:'💪',name:'Strength of Samson',ref:'Judges 15:14',verse:'“The Spirit of the LORD came powerfully upon him.”',does:'Breaks any hold. You hit much harder.',fp:22,cd:30},
  part:{n:6,icon:'🌊',name:'Part the Way',ref:'Exodus 14:21',verse:'“…the LORD drove the sea back with a strong east wind…”',does:'A wind opens the way and throws them aside.',fp:18,cd:12},
  prayer:{n:7,icon:'🙏',name:'Prayer of Faith',ref:'James 5:15',verse:'“…the prayer offered in faith will make the sick person well; the Lord will raise them up.”',does:'Heals you and whoever is with you.',fp:32,cd:30},
  wings:{n:8,icon:'🦅',name:'Wings like Eagles',ref:'Isaiah 40:31',verse:'“They will soar on wings like eagles; they will run and not grow weary…”',does:'Faster, and you do not tire.',fp:14,cd:26},
  power:{n:9,icon:'✝️',name:'Power over the Enemy',ref:'Luke 10:19',verse:'“I have given you authority… to overcome all the power of the enemy…”',does:'The dead and the cursed back away, weaker.',fp:22,cd:22},
  chariots:{n:10,icon:'🐎',name:'Chariots of Fire',ref:'2 Kings 6:17',verse:'“…the hills full of horses and chariots of fire…”',does:'They ride round you and through the enemy.',fp:44,cd:90}};
export const ORDER=Object.keys(FAITH);
const CURSED=new Set(['husk','hexer','aldric','warden','thorn','drowned','bogwitch','frozen','charred','ember','bones','bonepriest','ossguard','maren','brannoc','ysolt','ossian']),BURNS=new Set(['fire','ember','firework','storm']);
export const LAST={shield:9,strength:13,wings:15,power:8,chariots:7},HOST_R=7.5,WAY=[14,2.8];
export const cursed=e=>!!e&&(CURSED.has(e.kind)||!!(e.F&&e.F.cursed));
// all of it is his from the start; it grows with him
export const newFaith=lvl=>({sel:'sword',cd:{},k:1+.035*(Math.max(1,lvl)-1),spared:false});
const foes=(F,f,r)=>F.alive(1-f.side).filter(e=>F.dist(e,f)-e.R<r);
export function ready(f,k){const P=FAITH[k],Q=f.faith;return !!(P&&Q)&&!(Q.cd[k]>0)&&f.fp>=P.fp;}
// the button: true when his hand is on its way up
export function ask(F,k,dir){const f=F.hero,Q=f&&f.faith,P=FAITH[k];if(!Q||!P||f.hp<=0)return false;if(Q.cd[k]>0){F.say('wait',{f,p:k,s:Math.ceil(Q.cd[k])});return false;}if(f.fp<P.fp){F.say('nofocus',{f});return false;}
  // "the ropes on his arms became like charred flax": this one comes from inside any hold
  if(k==='strength'&&(f.heldT>0||f.held||!F.can(f))&&f.m!=='die'){f.heldT=0;f.held=0;f.slowT=0;f.m=null;f.t=0;F.say('loosed',{f});}
  if(!F.can(f)){f.want=['faith:'+k,dir,.32];return false;}
  f.want=null;f.grace=k;const T=f.lock;return F.go(f,k==='sword'?'witness':'pray',dir!=null?dir:T?Math.atan2(T.x-f.x,T.z-f.z):f.yaw);}
// the moment his hand opens. What it asks is paid here, so a blow that stops him costs nothing
export function pour(F,f){const k=f.grace,P=FAITH[k],Q=f.faith;f.grace=null;if(!P||!Q||f.fp<P.fp)return;f.fp-=P.fp;if(P.cd)Q.cd[k]=P.cd;const s=Math.sin(f.yaw),c=Math.cos(f.yaw),spell=f.stats.spell/f.dmg*Q.k;
  if(k==='sword')F.bolts.push({id:'w'+F.t,x:f.x+s*.8,z:f.z+c*.8,yaw:f.yaw,by:f,to:f.lock||F.ahead(f),v:20,t:0,dmg:spell*1.5,cut:[],life:1.05});
  else if(k==='shield'){for(const a of F.alive(f.side))if(F.dist(a,f)<9)a.quenchT=LAST.shield;}
  else if(k==='fire'){const E=F.alive(1-f.side).filter(e=>F.dist(e,f)<17&&F.sight(f,e)&&(e===f.lock||(e.x-f.x)*s+(e.z-f.z)*c>-1.5)).sort((a,b)=>(b===f.lock)-(a===f.lock)||F.dist(a,f)-F.dist(b,f)).slice(0,5);
    if(!E.length)F.lay(f,f.x+s*6,f.z+c*6,{r:2.2,wait:.6,dmg:spell*2.4,poise:44,heavy:1,kind:'heaven'});
    E.forEach((e,i)=>{for(let j=0;j<(e.boss?3:1);j++){const t=.55+i*.14+j*.42;F.lay(f,e.x+(e.vx||0)*t*.6,e.z+(e.vz||0)*t*.6,{r:2.1,wait:t,dmg:spell*(e.boss?1.7:2.4),poise:44,heavy:1,kind:'heaven'});}});}
  else if(k==='shout'){for(const e of foes(F,f,8)){e.bare=12;F.strike(f,e,{dmg:.45*Q.k,poise:e.boss?e.poiseMax*.55:4,ring:1,heavy:1});if(e.hp>0&&!e.boss)F.stop(e,'knock');shove(e,Math.atan2(e.x-f.x,e.z-f.z),e.boss?1.2:4.5);}}
  else if(k==='strength')f.mightT=LAST.strength;
  else if(k==='part'){const [L,W]=WAY;for(const e of F.alive(1-f.side)){const u=(e.x-f.x)*s+(e.z-f.z)*c,v=(e.x-f.x)*c-(e.z-f.z)*s;if(u<-.6||u>L||Math.abs(v)>W+e.R)continue;const d=v>=0?1:-1;F.strike(f,e,{dmg:.35*Q.k,poise:e.boss?30:4,ring:1});if(e.hp>0&&!e.boss)F.stop(e,'knock');shove(e,Math.atan2(c*d,-s*d),e.boss?1.8:W+3.4-Math.abs(v));}
    F.bolts=F.bolts.filter(b=>b.by.side===f.side||!(((b.x-f.x)*s+(b.z-f.z)*c)>-.6&&hyp(b.x-f.x,b.z-f.z)<L));}
  else if(k==='prayer'){for(const a of F.alive(f.side))if(F.dist(a,f)<14||a===f){const h=Math.min(a.max-a.hp,a.max*Math.min(.8,.5*Q.k));a.hp+=h;F.say('raised',{f:a,h:Math.round(h)});}}
  else if(k==='wings')f.wingT=LAST.wings;
  else if(k==='power'){for(const e of foes(F,f,13))if(cursed(e)){e.cowT=LAST.power;if(!e.boss&&e.m&&e.m!=='die')F.stop(e,'hit');}}
  else if(k==='chariots'){f.hostT=LAST.chariots;f.hostN=0;}
  F.say('faith',{f,p:k,yaw:f.yaw});}
function shove(e,a,d){if(e.hp<=0)return;e.shX=Math.sin(a)*d;e.shZ=Math.cos(a)*d;e.shT=.42;}
// what runs down, once a step
export function keep(F,dt){for(const f of F.f){for(const k of ['quenchT','mightT','wingT','cowT','bare'])if(f[k]>0)f[k]=Math.max(0,f[k]-dt);if(f.shT>0&&f.hp>0){const k=Math.min(dt,f.shT)/.42;f.shT-=dt;F.move(f,f.shX*k,f.shZ*k);}}
  const f=F.hero,Q=f&&f.faith;if(!Q||f.hp<=0)return;for(const k in Q.cd)Q.cd[k]=Math.max(0,Q.cd[k]-dt);f.fp=Math.min(f.fpMax,f.fp+dt*1.5);if(f.wingT>0)f.sp=f.spMax;
  if(f.hostT>0){f.hostT-=dt;f.hostN-=dt;if(f.hostN<=0){f.hostN=.62;for(const e of foes(F,f,HOST_R)){F.strike(f,e,{dmg:f.stats.spell/f.dmg*Q.k*.85,poise:e.boss?26:40,ring:1,heavy:1});if(e.hp>0)shove(e,Math.atan2(e.x-f.x,e.z-f.z),e.boss?.3:1.4);}}}}
// the three that are always with him, and what the others do to a blow. Returns the damage that is left
export function temper(F,a,b,d){if(a.mightT>0)d*=1.65;if(a.cowT>0)d*=.55;if(b.cowT>0)d*=1.35;const Q=b.faith;if(!Q)return d;if(b.hp<b.max*.3)d*=.6;   // Psalm 91:11
  if(d>=b.hp&&!Q.spared){Q.spared=true;d=Math.max(0,b.hp-b.max*.25);if(b.hp<b.max*.25)b.hp=b.max*.25;b.poise=b.poiseMax;F.say('spared',{f:b,by:a});}return d;}   // Isaiah 54:17: once between rests
export const fireproof=(e,h)=>!!e.faith&&BURNS.has(h.kind)||e.quenchT>0&&BURNS.has(h.kind);   // Daniel 3:25
// the dead and the cursed, while it is on them: they give ground and will not strike. True = that is all he does this step
export function cower(F,f,dt){if(!(f.cowT>0)||f.boss||f.m)return false;const h=F.hero;if(!h||h.hp<=0)return false;const a=Math.atan2(f.x-h.x,f.z-h.z);F.turn(f,a+PI,dt*4);if(F.dist(f,h)<13)F.move(f,Math.sin(a)*f.speed*1.15*dt,Math.cos(a)*f.speed*1.15*dt);f.ai.t=Math.max(f.ai.t,.5);return true;}
