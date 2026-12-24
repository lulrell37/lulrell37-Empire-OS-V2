// What Doom does when he comes along to the Marches (owner, 2026-12-23: "make sure doom can actually use his abilities… Not to spar just if i take him with me to
// the marches"). His armour: the gauntlet ray, the force field, the shock to whoever lays a hand on him, the jets. His sorcery: lightning, the hold, stepping
// from one place to another. And his doombots. Rules only: combatSim.js calls these for a fighter with F.powers on his side; doomFx.js draws them.
const wrap=a=>Math.atan2(Math.sin(a),Math.cos(a)),hyp=Math.hypot;
export const POWERS={ward:22,bot:80,hold:13,storm:17,blink:9,ray:6.5};   // seconds before he does the same again
export const BOTLIFE=26,WARDLIFE=8;
const spare=(F,f)=>F.alive(1-f.side);
// a free spot by somebody, `d` metres off, tried round him from angle a
function by(F,x,z,a,d){for(const o of [0,.6,-.6,1.2,-1.2,2.2,-2.2,PI]){const X=x+Math.sin(a+o)*d,Z=z+Math.cos(a+o)*d;if(F.open(X,Z)&&F.f.every(q=>q.hp<=0||hyp(q.x-X,q.z-Z)>q.R+.4))return [X,Z];}return null;}
const PI=Math.PI;
export function blink(F,f,x,z,face){const a=[f.x,f.z];f.x=x;f.z=z;f.ox=x;f.oz=z;if(face)f.yaw=Math.atan2(face.x-x,face.z-z);F.say('blink',{f,from:a});}
// nobody to fight: he keeps up, and a stride of his can be thirty metres
export function keepUp(F,f){const h=F.hero;if(!h||h.hp<=0||F.dist(f,h)<17||f.m)return false;const q=by(F,h.x,h.z,h.yaw+2.4,2.2);if(!q)return false;blink(F,f,q[0],q[1],h);return true;}
// true when he has begun something
export function powers(F,f,T,D,to,dt){const C=f.cd||(f.cd={ward:0,bot:1.5,hold:3,storm:1.5,blink:4,ray:0}),h=F.hero;for(const k in C)C[k]=Math.max(0,C[k]-dt);f.gcd=Math.max(0,(f.gcd||0)-dt);if(f.m||f.gcd)return false;
  const foes=spare(F,f).filter(e=>F.dist(e,f)<17&&F.sight(f,e)),boss=foes.some(e=>e.boss),up=h&&h.hp>0,cast=(k,at=to)=>{C[k]=POWERS[k];f.gcd=1.1;f.spell=k;F.go(f,'dcast',at);f.ai.t=1.5;return true;};if(!foes.length)return false;
  const at=e=>Math.atan2(e.x-f.x,e.z-f.z);
  if(!C.ward&&up&&!(h.wardT>0)&&F.dist(f,h)<20&&(h.hp<h.max*.5||foes.filter(e=>F.dist(e,h)<4).length>=3))return cast('ward',at(h));
  if(!C.bot&&(boss||foes.length>=4))return cast('bot');
  if(!C.hold){const e=foes.filter(e=>!e.heldT&&!e.boss&&e.m!=='stagger').sort((a,b)=>(up?F.dist(a,h)-F.dist(b,h):0))[0]||(boss&&foes.find(e=>e.boss&&!e.heldT));if(e&&F.dist(e,f)<14){f.mark=e;return cast('hold',at(e));}}
  if(!C.storm&&(boss||foes.length>=3))return cast('storm');
  if(!C.blink&&D>8.5){const q=by(F,T.x,T.z,T.yaw+PI,1.5+T.R);if(q){C.blink=POWERS.blink;f.gcd=.25;blink(F,f,q[0],q[1],T);F.go(f,'s12',at(T));f.ai.t=1.8;return true;}}
  if(!C.blink&&f.hp<f.max*.35&&D<3){const q=by(F,f.x,f.z,to+PI,7);if(q){C.blink=POWERS.blink;f.gcd=.4;blink(F,f,q[0],q[1],T);return true;}}
  if(!C.ray&&D>2.4&&D<15&&F.sight(f,T))return cast('ray');
  return false;}
// the moment his hand opens
export function loose(F,f){const k=f.spell,h=F.hero;f.spell=null;
  if(k==='ray'){const T=f.tgt&&f.tgt.hp>0?f.tgt:F.ahead(f),y=T?Math.atan2(T.x-f.x,T.z-f.z):f.yaw,s=Math.sin(y),c=Math.cos(y);f.yaw=y;let L=1;while(L<16&&F.open(f.x+s*L,f.z+c*L))L+=.4;for(const e of spare(F,f)){const u=(e.x-f.x)*s+(e.z-f.z)*c,v=Math.abs((e.x-f.x)*c-(e.z-f.z)*s);if(u>0&&u<L+e.R&&v<e.R+.45)F.strike(f,e,{dmg:1.7,poise:38,ring:1,heavy:1});}F.say('ray',{f,yaw:y,len:L});}
  else if(k==='storm'){f.hovT=1.5;const E=spare(F,f).filter(e=>F.dist(e,f)<17).sort((a,b)=>a.hp-b.hp).slice(0,4);E.forEach((e,i)=>{const n=e.boss?3:1;for(let j=0;j<n;j++){const t=.55+i*.16+j*.5;F.lay(f,e.x+(e.vx||0)*t*.6,e.z+(e.vz||0)*t*.6,{r:1.7,wait:t,dmg:1.5,poise:34,heavy:1,kind:'storm'});}});F.say('storm',{f});}
  else if(k==='ward'){for(const q of [h,f])if(q&&q.hp>0){q.ward=q.max*.3+60;q.wardT=WARDLIFE;}F.say('ward',{f});}
  else if(k==='hold'){const e=f.mark;f.mark=null;if(e&&e.hp>0){if(e.boss){F.strike(f,e,{dmg:.5,poise:e.poiseMax*.6,ring:1});if(e.hp>0){e.heldT=.9;}}else{F.stop(e,'stagger');e.heldT=2.4;}F.say('held',{f:e,by:f});}}
  else if(k==='bot')F.say('summon',{f});}
// a hand laid on that armour
export function shock(F,b,a){if(b.sh>F.t||a.hp<=0||F.dist(a,b)>4)return;b.sh=F.t+1.7;F.say('zap',{f:a,by:b});F.strike(b,a,{dmg:.45,poise:26,ring:1});}
