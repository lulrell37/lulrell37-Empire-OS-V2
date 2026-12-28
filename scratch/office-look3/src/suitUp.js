// The family changes in and out (owner, 2026-12-24: "lwt me see picture of the batfamily in their suits too. they should be able to change in a nd out too").
// One person, two bodies: the house clothes (wm_*) and the same person in the suit (wb_* with what harness.js hangs on it). Asked to change, they turn once on
// the spot, and halfway round they have the other on. What he asked for is kept in his Gotham record (rec.worn) until day turns to night or back; left alone,
// two of them are suited in the house on any night hour, and whoever rests in the cave gets out of the suit for the middle of it. A suit someone in the house or
// the cave has on is not in its case (caveSuits.js).
import {HIM} from './centre.js';import {Harness} from './harness.js';import {attachBody} from './rigged.js';
// who in the manor is whose suit (gothamPlay.js W)
export const SUIT_OF={batman:'batman',selina:'selina',helena:'huntress',damian:'robin',cass:'batgirl',dick:'nightwing',kate:'batwoman'};
export const HOUSE_OF={batman:'wm_bruce',selina:'wm_selina',huntress:'wm_helena',robin:'wm_damian',batgirl:'wm_cass',nightwing:'wm_dick',batwoman:'wm_kate'};
const ORDER=['selina','nightwing','huntress','batwoman','robin','batgirl'];
export const night=h=>h>=21||h<5;
// left alone in the house: two of the six are suited each hour of the night
export const alone=(id,h,day)=>{const i=ORDER.indexOf(id);if(i<0||!night(h))return false;const k=Math.floor(h)+Math.floor(day);return i===k%6||i===(k+3)%6;};
// what he asked of them, while it still counts
export const asked=(rec,id,h)=>{const w=rec&&rec.worn&&rec.worn[id];return w&&w.n===night(h)?!!w.on:null;};
const SAY={on:{batman:'“Give me a moment.” He does not need one.',selina:'“You only had to ask.”',huntress:'“Lessons are over, then.”',robin:'“Finally.”',batgirl:'She nods. She was hoping you would say it.',nightwing:'“Say no more. Actually, say it again.”',batwoman:'“Two minutes. I can do it in one.”'},
  off:{batman:'“For an hour.”',selina:'“Something more comfortable. Eyes front, Mr. Burrus.”',huntress:'“Thank God. That collar.”',robin:'“I was not tired of it.”',batgirl:'“Softer,” she says, and goes.',nightwing:'“Back to being merely handsome.”',batwoman:'“Standing down.”'}};
const TURN=.9;
export class SuitUp{
  // h: {W, places (the actors), make(o) -> a built body, rec(), save(), hour(), day(), drawn(fig), camera}
  constructor(h){this.h=h;this.list=[];this.busy=false;for(const a of h.places.actors){const id=a.home==='wayne'&&SUIT_OF[a.id];if(id)this.add(a.fig,id,{home:true,first:'house',auto:()=>alone(id,h.hour(),h.day())});}}
  // first: which body the figure is given by whoever made it; ha: the harness already on it
  add(f,id,o={}){const e={f,id,on:o.first==='suit',ha:o.ha||null,auto:o.auto||(()=>false),house:null,suit:null,t:0,home:!!o.home};this.list.push(e);return e;}
  want(e){const h=this.h,q=asked(h.rec(),e.id,h.hour());return q==null?!!e.auto():q;}
  // his word for it, wherever that person is standing
  ask(id,on){const r=this.h.rec();(r.worn||(r.worn={}))[id]={on:on?1:0,n:night(this.h.hour())};this.h.save();return SAY[on?'on':'off'][id];}
  of(f){return this.list.find(e=>e.f===f);}
  opt(f){const e=this.of(f);if(!e||!f.userData.rigged)return [];const on=this.want(e);return [{label:on?'👕 Change out of the suit':'🦇 Suit up',k:on?'suit:off':'suit:on'}];}
  worn(id){return this.list.some(e=>e.id===id&&e.on&&(e.home||this.h.drawn(e.f)));}
  async build(e,on){this.busy=true;try{const W=this.h.W[e.id],b=await this.h.make({key:`${on?'suit':'house'}-${e.id}`,base:on?W.base:HOUSE_OF[e.id],gender:W.g||'m',body:W.body});b.group.visible=false;e.f.add(b.group);e[on?'suit':'house']=b;}catch(q){e.bad=(e.bad||0)+1;console.warn('change failed',e.id,q&&q.message);}this.busy=false;}
  swap(e,on){const f=e.f,was=f.userData.rigged,b=on?e.suit:e.house,proc=f.userData.setPoseProcedural;if(e.ha){e.ha.off();e.ha=null;}attachBody(f,b);f.userData.setPoseProcedural=proc;was.group.rotation.y=0;b.group.visible=true;e.on=on;
    if(on){e.ha=new Harness(f);const w=this.h.W[e.id].wear;e.ha.wear({...w,r:null,l:null}).catch(q=>console.warn('suit failed',e.id,q&&q.message));}b.setPose({moving:false,sit:false,speed:0},.4);e[on?'house':'suit']=null;was.group.visible=false;if(was.dispose)was.dispose();if(was.group.parent)was.group.parent.remove(was.group);}   // one body at a time in memory: the other is built again when it is wanted
  step(dt){const h=this.h;for(const e of this.list){const f=e.f,b=f.userData.rigged;if(!b||!b.ready||!h.drawn(f))continue;const k=e.on?'suit':'house';if(!e[k])e[k]=b;const on=this.want(e),next=on?'suit':'house';
      if(e.t>0){const was=e.t;e.t=Math.max(0,e.t-dt);if(was>TURN/2&&e.t<=TURN/2)this.swap(e,e.to);const u=1-e.t/TURN;f.userData.rigged.group.rotation.y=e.t?u*u*(3-2*u)*Math.PI*2:0;}
      else if(on!==e.on){if(e[next]){e.t=TURN;e.to=on;}else if(!this.busy&&(e.bad||0)<3)this.build(e,on);}
      const now=f.userData.rigged;now.lod&&now.lod(HIM.distanceTo(f.getWorldPosition(this.v||(this.v=f.position.clone()))));if(e.ha)e.ha.after(dt,0);}}
}
