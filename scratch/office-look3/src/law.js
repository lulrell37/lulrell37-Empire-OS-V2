// Witnesses and the police (owner, 2026-12-22: "I want robberies, NPC interaction, police, etc. to be like GTA 6"). Rules only, no drawing: patrol.js
// puts the cars and officers on the street, main.js feeds it. What makes it different from a plain wanted level:
//  - nothing is known until somebody SEES it (or an alarm / camera has it). A witness gets clear, takes the phone out and calls: that takes
//    time, and he can stop it (talk them round, scare them) or be gone before it lands;
//  - the police know only what was seen: face, clothes, car, a gun. They look for THAT. Change it and they walk past him;
//  - stars show how hard they are after him; `mode` shows what they have: chase (they see him), search (lost him), clear;
//  - hitting back at somebody who came at him is not a crime.
export const CRIMES={gunout:{p:5,name:'a gun in the open',see:16,soft:true},shots:{p:18,name:'shots fired',see:60,hear:90},assault:{p:14,name:'an assault',see:32},shooting:{p:45,name:'a shooting',see:60},killing:{p:75,name:'a killing',see:60},
  carhit:{p:16,name:'a hit and run',see:45},cartheft:{p:20,name:'a stolen car',see:30},threat:{p:16,name:'a man threatening people with a gun',see:30},robbery:{p:40,name:'a robbery',see:30},copshot:{p:95,name:'shots at an officer',see:99},copdown:{p:130,name:'an officer down',see:99},flee:{p:12,name:'running from an officer',see:99},deal:{p:10,name:'dealing on the street',see:14},smoking:{p:3,name:'smoking in the open',see:8}};
export const STARS=[0,8,32,80,150,250,380],SEARCH=[0,22,32,48,66,90,120],TEAM=[0,2,4,6,8,10,12],CARS=[0,1,2,3,4,5,6];
export const starsOf=p=>{let n=0;for(let i=1;i<STARS.length;i++)if(p>=STARS[i])n=i;return n;};
const GET_CLEAR=[2.2,4.5],CALL=[6,9];
export class Law{
  // see(ax,az,bx,bz) = nothing solid between the two; rand = 0..1
  constructor({see=()=>true,rand=Math.random}={}){Object.assign(this,{see,rand,points:0,mode:'clear',known:{},calls:[],last:null,lostT:0,events:[],zones:[],fights:new Map(),t:0});}
  get stars(){return starsOf(this.points);}
  say(kind,o={}){this.events.push({kind,...o});if(this.events.length>40)this.events.shift();}
  // somebody went for him first: for a minute, what he does to them is self-defence
  cameAt(who){this.fights.set(who,this.t+60);}
  // what he looks like right now against what they were told: 0 = a stranger, 1 = him. me: {face (not masked), clothes, car (or null), gun}
  match(me){const k=this.known;let m=0,of=0;const add=(w,yes)=>{of+=w;if(yes)m+=w;};
    if(k.car)add(me.car?.9:.35,me.car===k.car);if(me.car&&!k.car&&!k.face)return .1;
    if(k.clothes)add(me.car?.15:.45,me.clothes===k.clothes);if(k.face)add(me.car?.3:.7,me.face);if(me.gun&&k.gun)add(.4,true);
    return of?m/of:0;}
  // how far off an officer still knows him: 48 m for a dead ringer, nose to nose for a stranger
  knowsAt(me){const m=this.match(me);return m<.2?0:m<.45?7:8+40*(m-.4)/.6;}
  learn(me){const k=this.known,had=JSON.stringify(k);if(me.face)k.face=true;k.clothes=me.clothes;if(me.car)k.car=me.car;if(me.gun)k.gun=true;return JSON.stringify(k)!==had;}
  // something happened at x,z. people = who could have seen it ({x,z,id, police, down, nerve 0..1}); on = who it was done to
  crime(kind,{x,z,me,people=[],on=null,alarm=false,inside=false}={}){const C=CRIMES[kind];if(!C||!me)return {seen:0};if(on&&(this.fights.get(on)||0)>this.t&&kind!=='robbery')return {seen:0,self:true};
    let seen=0,cop=false;for(const p of people){if(p.down||p===on&&/killing|copdown/.test(kind))continue;const d=Math.hypot(p.x-x,p.z-z),saw=d<C.see&&this.see(p.x,p.z,x,z),heard=!saw&&C.hear&&d<C.hear;if(!saw&&!heard)continue;
      if(p.police){if(saw)cop=true;else this.point(x,z);continue;}
      if(C.soft&&this.rand()>.3||heard&&this.rand()>.25)continue;seen++;if(this.calls.some(c=>c.who===p)||this.calls.length>=4)continue;
      const nerve=p.nerve??.5;if(this.rand()>.35+.55*nerve)continue;   // some only run
      this.calls.push({who:p,kind,x,z,st:'clear',t:GET_CLEAR[0]+this.rand()*(GET_CLEAR[1]-GET_CLEAR[0]),of:CALL[0]+this.rand()*(CALL[1]-CALL[0]),me:heard?null:{...me}});this.say('witness',{who:p,crime:kind});}
    if(cop||/^cop/.test(kind)){this.report(kind,x,z,me,true);}else if(alarm)this.report(kind,x,z,inside?me:null,false);
    return {seen,cop};}
  // it reaches the police
  report(kind,x,z,me,live){const was=this.stars;if(CRIMES[kind].soft&&this.points>=STARS[1]&&!live)return;this.points=Math.min(460,this.points+CRIMES[kind].p);if(me)this.learn(me);this.point(x,z);
    if(this.stars&&this.mode==='clear')this.mode='search';if(live&&this.stars){this.mode='chase';}this.lostT=0;this.say('report',{crime:kind,stars:this.stars,up:this.stars>was,who:me?'described':'unknown'});if(this.stars>was)this.say('stars',{n:this.stars});}
  point(x,z){this.last={x,z,t:this.t};}
  // a caller who is stopped: talked round (his charm, how scared they are) or frightened off the phone
  stopCall(who,{scare=false,charm=0}={}){const i=this.calls.findIndex(c=>c.who===who);if(i<0)return null;const c=this.calls[i],nerve=who.nerve??.5,ok=this.rand()<(scare?.92-.5*nerve:.35+.08*charm+.25*(1-nerve));
    if(ok){this.calls.splice(i,1);this.say('hungup',{who});return true;}if(!scare)c.t=Math.max(.8,c.t-1);return false;}
  // the officers' eyes: every one of them who can see him and tell it is him. cops: [{x,z,yaw,down,air}]
  spotted(me,cops){const R=this.knowsAt(me);if(!R)return null;let best=null,bd=1e9;for(const c of cops){if(c.down)continue;const dx=me.x-c.x,dz=me.z-c.z,d=Math.hypot(dx,dz),r=c.air?Math.max(R,45)*1.3:R;if(d>r||d>=bd)continue;
      if(!c.air&&d>5&&c.yaw!=null){const a=Math.atan2(dx,dz)-c.yaw;if(Math.cos(a)<.05)continue;}if(!c.air&&!this.see(c.x,c.z,me.x,me.z))continue;best=c;bd=d;}return best;}
  step(dt,me,cops=[]){this.t+=dt;
    for(let i=this.calls.length-1;i>=0;i--){const c=this.calls[i],w=c.who;if(w.down||w.downT>0||w.gone>0||w.ko){this.calls.splice(i,1);this.say('hungup',{who:w,down:true});continue;}c.t-=dt;if(c.t>0)continue;
      if(c.st==='clear'){c.st='call';c.t=c.of;this.say('calling',{who:w,s:c.of});}else{this.calls.splice(i,1);this.report(c.kind,c.x,c.z,c.me,false);this.say('called',{who:w});}}
    for(let i=this.zones.length-1;i>=0;i--)if((this.zones[i].t-=dt)<=0)this.zones.splice(i,1);
    if(!this.stars){this.mode='clear';this.points=Math.max(0,this.points-dt*.12);if(!this.points)this.known={};return;}
    const s=this.spotted(me,cops);
    if(s){if(this.mode!=='chase'){this.mode='chase';this.say('seen',{by:s});}this.point(me.x,me.z);this.lostT=0;const d=Math.hypot(me.x-s.x,me.z-s.z);if(d<14&&this.learn(me))this.say('learned');}
    else{if(this.mode==='chase'){this.lostT+=dt;if(this.lostT>2.2){this.mode='search';this.lostT=0;this.say('lost');}}
      else{// hidden from them = the search runs down; right by where they are looking it does not
        const near=this.last&&Math.hypot(me.x-this.last.x,me.z-this.last.z)<14;this.lostT+=dt*(near?.45:1)*(this.match(me)<.45?1.7:1);if(this.lostT>=SEARCH[this.stars])this.lose();}}}
  get left(){return this.mode==='search'?Math.max(0,1-this.lostT/SEARCH[this.stars]):1;}
  // they give up: the block stays hot for a while (an officer there knows him sooner), and what they know is on file
  lose(){const n=this.stars;if(this.last)this.zones.push({x:this.last.x,z:this.last.z,r:45+12*n,t:90+60*n});this.say('gone',{n});this.points=0;this.mode='clear';this.lostT=0;this.calls.length=0;}
  hot(x,z){return this.zones.some(q=>Math.hypot(x-q.x,z-q.z)<q.r);}
  // caught (or he gave up): what it costs him. hours in the cells, a fine
  arrest(gaveUp=false){const n=Math.max(1,this.stars),r={stars:n,hours:Math.max(1,Math.round(n*2.2*(gaveUp?.6:1))),fine:Math.round([0,150,400,1200,3000,7500,15000][n]*(gaveUp?.6:1))};this.points=0;this.mode='clear';this.known={};this.calls.length=0;this.zones.length=0;this.lostT=0;this.say('arrest',r);return r;}
  // how the officers should act now: hands-up first at one or two stars when he has shown no gun
  force(me){const n=this.stars;return n<=0?'none':(n<=2&&!this.known.gun&&!me.gun)||me.handsUp?'arrest':n===1?'arrest':'shoot';}
}
// one officer, walking his own way: where to be and what to do next. o: {x,z,hold,t,aimT,cuff}; returns {go:[x,z]|null, face:[x,z]|null, act}
export function officer(o,law,me,i,dt,canSee){const d=Math.hypot(me.x-o.x,me.z-o.z),chase=law.mode==='chase',f=law.force(me);o.aimT=Math.max(0,(o.aimT??1.2)-dt);
  if(!chase){o.cuff=0;const L=law.last;if(!L)return {go:null,face:null,act:'stand'};const a=i*2.4+Math.floor(law.t/9)*1.1,r=4+((i*5+Math.floor(law.t/9)*7)%22);return {go:[L.x+Math.sin(a)*r,L.z+Math.cos(a)*r],face:null,act:'look'};}
  if(f==='arrest'){if(d<1.5&&!me.car){o.cuff=(o.cuff||0)+dt*(me.moving&&!me.handsUp?-.6:1);return {go:null,face:[me.x,me.z],act:o.cuff>1.3?'cuff':'grab'};}o.cuff=Math.max(0,(o.cuff||0)-dt);
    if(i>1&&d<7)return {go:null,face:[me.x,me.z],act:'cover'};return {go:[me.x,me.z],face:d<9?[me.x,me.z]:null,act:d<9?'shout':'run'};}
  o.cuff=0;const want=8+(i*3.7)%9;if(d<want+9&&canSee){if(o.aimT<=0){o.aimT=.55+((i*13)%7)*.09;return {go:null,face:[me.x,me.z],act:'fire'};}return {go:d>want+4?[me.x,me.z]:null,face:[me.x,me.z],act:'aim'};}
  return {go:[me.x,me.z],face:null,act:'run'};}
// does an officer's shot land? further, him moving, or in a car = less often; more stars shoot better
export function copHit(d,{moving=false,car=false,cover=false}={},stars=2,r=Math.random()){const p=Math.max(.04,(.5-.011*d)*(moving?.55:1)*(car?.45:1)*(cover?.3:1)*(.8+.07*stars));return r<p?5+Math.round(r/p*5):0;}
