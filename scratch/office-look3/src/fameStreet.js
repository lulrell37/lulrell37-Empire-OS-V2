// What people on the street do because he is known (owner, 2026-12-27: "add a fame tab like sims also"): standing.js has always worked out how likely it is (perks()), nothing used it. Somebody passing
// knows his face, comes over for a picture, a camera goes off; when his name is bad they say so. One look round every two and a half seconds, at one person, never at everybody every frame.
import {ON} from './pageSwitch.js';import {LIVE} from './clubLive.js';
export const DEED_WORD={post:'A post people shared',karaoke:'Sang at The Night Shift',contest:'Did well in a contest',concert:'Played a concert',charity:'Gave to charity',saved:'Saved somebody',party:'Threw a good party',wedding:'The wedding',match:'Won in front of a crowd',book:'A book out',interview:'An interview',photo:'Stopped for a picture',snub:'Walked past a fan',arrest:'Got arrested',fight:'A fight in public',crash:'A crash',helped:'Helped somebody out',promo:'A big promotion'};
export const PERKS=['','Some people on the street know your face.','People stop you for a picture. More dates say yes, and your shops sell more.','Photographers turn up, and more people want a picture.',(LIVE.club?'Drinks are on the house at The Velvet Crown. ':'')+'Heads turn wherever you go.','Everybody knows you. A picture on every corner, cameras all day.'];
const KNOW=['Hey! It is really you!','No way. Is that who I think it is?','I know you from somewhere. I KNOW you.','You are even taller in person.'],BAD=['Look who it is. Hold on to your bag.','I read about you. Keep walking.','You have some nerve showing your face.'],pick=(a,r)=>a[Math.floor(r()*a.length)%a.length];
export class FameStreet{
  // h: {P,crowd,sim,fig(p),act(fig,k,s),dialog,close,status,busy(),city(),life:{fill,save},flash(),rnd}
  constructor(h){this.h=h;this.t=0;this.rest=8;this.fan=null;}
  // somebody near enough, on their feet and free
  near(r=9){const P=this.h.P,C=this.h.crowd;let best=null,bd=r;for(const p of C.list){if(p.hidden||p.gone||p.downT>0||p.fly||p.police||p.calling||p.talking>0||p.crew||!C.inArea(p.x,p.z))continue;const d=Math.hypot(p.x-P.x,p.z-P.z);if(d<bd&&d>1.2){bd=d;best=p;}}return best;}
  free(){return this.h.city()&&!this.h.busy();}
  tick(dt){if(!ON.fame)return;this.t+=dt;this.rest-=dt;if(this.t<(this.fan?.25:2.5))return;this.t=0;if(this.fan)return this.come();if(this.rest>0||!this.free())return;const s=this.h.sim();if(!s||!s.stand)return;const f=s.stand.fame(),k=s.stand.perks(),R=this.h.rnd||Math.random;if(!f.level)return;const r=R(),p=this.near();if(!p)return;
    if(k.boo&&r<k.boo)return this.say(p,pick(BAD,R),'no',30,{social:-3});if(r<k.photo)return this.ask(p);if(!f.low&&k.snappers&&r<k.photo+k.snappers*.04){this.rest=22;this.look(p);this.act(p,'show',2);this.h.flash();return this.h.status('📸 A camera goes off. Tomorrow’s pictures.',2600);}
    if(r<k.photo+k.stare)return this.say(p,pick(KNOW,R),'wave',24,{social:4});}
  look(p){p.talking=3.2;p.path=null;p.yaw=Math.atan2(this.h.P.x-p.x,this.h.P.z-p.z);}
  act(p,k,s){const f=this.h.fig(p);if(f)this.h.act(f,k,s);}
  say(p,t,a,rest,fx){this.rest=rest;this.look(p);this.act(p,a,2.4);this.h.life.fill(fx);this.h.status(`${p.name}: “${t}”`,3400);}
  // a fan walks up to him and asks
  ask(p){const P=this.h.P,w=this.h.crowd.nav.path(p.x,p.z,P.x,P.z);if(!w||!w.length)return;this.fan={p,t:0};p.wait=0;p.path=w;this.rest=60;}
  come(){const f=this.fan,p=f.p,P=this.h.P;f.t+=.25;const d=Math.hypot(p.x-P.x,p.z-P.z);if(f.t>14||d>16||p.gone||p.hidden||!this.h.city()){this.fan=null;return;}if(d>2.1){if(!p.path||!p.path.length){const w=this.h.crowd.nav.path(p.x,p.z,P.x,P.z);if(w)p.path=w;}return;}if(!this.free())return;this.fan=null;this.look(p);p.talking=12;this.h.P.yaw=Math.atan2(p.x-P.x,p.z-P.z);this.act(p,'surprise',2);
    const s=this.h.sim(),h=this.h;h.dialog({who:p.name,text:'It IS you. Can I get a picture? One picture, I promise.',options:[{label:'📸 Take the picture',k:'yes'},{label:'Not today',k:'no'}]},op=>{h.close();if(op.k==='yes'){p.talking=5;this.act(p,'cheer',3);h.act(h.me(),'cheer',2.6);h.flash();s.stand.deed('photo');h.life.fill({social:10,fun:6},'compliment');h.status(`📸 ${p.name} is already posting it.`,3000);}else{p.talking=1;this.act(p,'no',2);s.stand.deed('snub');h.status(`${p.name} walks off. They will tell people.`,3000);}h.life.save();return {text:'',opts:[]};});}
}
