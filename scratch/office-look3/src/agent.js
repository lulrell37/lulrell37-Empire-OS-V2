// Buying a house on the street (owner, 2026-12-26: "some of the houses should be purchasable dont worry about interiors"): walk up to a FOR SALE sign or to the door
// of a house of his own. Bought, the sign is gone and it is rented out by the day; the boarded one can be fixed up, and then it stands there fixed.
import {PROPERTY} from './sim.js';import {sales,doorOf,spot,SHELL} from './eastsidePlan.js';
const $=n=>'$'+Math.round(n).toLocaleString();
export class Agent{
  // h: {sim(), who(), adult(), ask(def,fn), close(), fronts, status, look(x,z), cheer()}
  constructor(h){this.h=h;this.L=sales().map(l=>({key:l.key,l,sign:spot(l,-l.door*(l.w/2-.55),l.d/2+(l.back?2.75:.5)),door:doorOf(l)}));this.k='';}
  mine(key){const s=this.h.sim();return s&&s.owned(key);}
  // the street shows it: no sign once it is sold, new windows once the shell is fixed
  look(){const s=this.h.sim();if(!s)return;const k=s.s.property.map(p=>p.kind+(p.fixed?1:0)).join();if(k===this.k)return;this.k=k;const F=this.h.fronts;for(const list of Object.values(F.items))for(const it of list){if(it.sale)it.hidden=!!s.owned(it.sale);if(it.shell||it.fixes){const o=s.owned(it.shell||it.fixes),f=!!(o&&o.fixed);it.hidden=it.shell?f:!f;}}F.dirty=true;}
  items(area){if(area!=='eastside')return [];return this.L.map(q=>{const own=!!this.mine(q.key),[x,z]=own?q.door:q.sign,[gx,gz]=spot(q.l,own?(q.l.door*(q.l.w/2-.78)):-q.l.door*(q.l.w/2-.55),q.l.d/2+(q.l.back?3.8:1.9));return {k:'sale',key:q.key,name:own?'Your house':'For sale',x,z,r:own?3:2.4,go:[gx,gz],box:own?[x-.7,.3,z-.5,x+.7,3.6,z+.5]:[x-.7,0,z-.4,x+.7,2,z+.4]};});}
  menu(it,said=''){const h=this.h,s=h.sim(),d=PROPERTY[it.key],o=s.owned(it.key),me=s.me,mine=o&&o.owners.includes(me),L=[],pl=s.placeOf&&s.placeOf(me),lives=pl&&pl.kind===it.key;h.look(it.x,it.z);
    if(!h.adult())return h.ask({who:'Eastside Homes',text:'Come back with a grown-up.',options:[{label:'Bye',end:true}]},()=>({text:'',opts:[]}));
    if(!o){L.push({label:`🔑 Buy it, ${$(d.price)}`,k:'buy'});for(const p of s.partners(me).filter(p=>['steady','engaged','married'].includes(p.stage)))L.push({label:`💞 Buy it with ${s.name(p.id)}`,k:'buy',v:p.id});}
    if(lives||mine&&!(d.fix&&!o.fixed))L.push({label:'🚪 Go inside',k:'in'});
    if(o&&mine){if(d.fix&&!o.fixed)L.push({label:`🔨 Fix it up, ${$(d.fix.cost)}`,k:'fix'});L.push({label:`🏷️ Sell it, ${$(s.worth(it.key))}`,k:'sell'});}
    L.push({label:'Leave it',end:true});const rent=o&&o.fixed&&d.fix?d.fix.rent:d.income;
    const text=said||(lives?`Home. ${d.name}.`:'')||(!o?`${d.name}. ${$(d.price)}.<br>${d.fix?`It needs everything: roof, windows, pipes. About ${$(d.fix.cost)} of work, then it rents for ${$(d.fix.rent)} a day.`:`Rented out it brings in ${$(rent)} a day.`}<br><small>You have ${$(s.cash(me))}.</small>`:mine?`${d.name}. Yours${o.owners.length>1?', with '+s.name(o.owners.find(q=>q!==me)):''}.${rent?` It brings in ${$(rent)} a day.`:' Nobody can live in it the way it is.'}`:`${s.name(o.owners[0])} owns this one.`);
    h.ask({who:o?'Your house':'Eastside Homes',text,options:L},op=>{if(op.k==='in'){h.goIn(it.key);return {text:'',opts:[]};}const r=op.k==='buy'?s.buy(it.key,op.v||null):op.k==='fix'?s.fixUp(it.key):op.k==='sell'?s.sellHome(it.key):null;if(!r)return {text:'',opts:[]};this.look();if(r.ok&&op.k!=='sell')h.cheer();return {text:r.text,opts:[{label:'Good',end:true}]};});return true;}
}
