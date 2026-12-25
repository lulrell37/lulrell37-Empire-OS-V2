// The crews on the street (gangs.js has the rules): their people stand on their corners in the crew's colour, he can buy from them, sell to people he
// walks up to, run a crew of his own, and light up alone or with somebody. All of it in the pie menus already there. Kobe and Mook themselves
// are not drawn until their faces are picked.
import * as THREE from 'three';import {Gangs,Habits,PRODUCTS,CORNERS,SMOKES} from './gangs.js';import {fenceOffer,cleaned} from './holdup.js';import {reachTo,bonesOf} from './contact.js';import {play as act} from './anim.js';
const V=(x=0,y=0,z=0)=>new THREE.Vector3(x,y,z),wp=o=>o.getWorldPosition(V()),cap=s=>s[0].toUpperCase()+s.slice(1);
const LINES={hi:['What do you need?','You lost?','Keep it moving or say something.'],city:'These streets? They belong to somebody. Remember that.',tip:'Mind your business. That is the tip.'};
export class GangPlay{
  // h: {scene, P, crowd, bodies(), nav, ground, sim(), bag(), who(), life(), player(), patrol(), toast, status, later, runs(p), area(), camera}
  constructor(h){this.h=h;this.men=[];this.t=0;this.uid=950;this.lit=[];this.g=new THREE.Group();this.g.name='smoke';this.g.userData.areaShared=true;h.scene.add(this.g);this.puffs=[...Array(14)].map(()=>{const s=new THREE.Sprite(new THREE.SpriteMaterial({map:puffMap(),transparent:true,depthWrite:false,opacity:0,color:'#d9dce0'}));s.visible=false;s.userData.t=9;this.g.add(s);return s;});}
  get G(){const S=this.h.sim();if(!S)return null;if(this._s!==S.s){this._s=S.s;this._g=new Gangs(S.s,{save:()=>S.save(),day:()=>Math.floor(S.now()/864e5)});this._h=new Habits(S.s,{save:()=>S.save(),now:()=>S.now()});}return this._g;}
  get H(){return this.G&&this._h;}
  me(){const S=this.h.sim();return S.person(S.me);}
  grown(){const p=this.me();return !!p&&['youngadult','adult','elder'].includes(p.stage);}
  stock(p){const e=this.h.bag().of(this.h.who()).items.find(q=>q.id==='p_'+p);return e?e.n:0;}
  dirty(n){const S=this.h.sim(),st=S.street();if(n<0&&(st.dirty||0)<-n)return false;st.dirty=(st.dirty||0)+n;if(n>0)st.earned+=n;S.save();return true;}
  // dirty cash first, then his game wallet
  spend(n){const S=this.h.sim(),st=S.street(),d=Math.min(st.dirty||0,n);if(S.cash(S.me)<n-d)return false;st.dirty=(st.dirty||0)-d;if(n>d)S.pay(S.me,-(n-d));S.save();return true;}
  // ---- what is added to somebody's pie (a crew's man, or anyone)
  options(p){if(p.police||p.age<18||!this.grown()||!this.G)return [];const o=[],mine=this.G.his(this.h.who());
    if(p.crew){const g=this.G.of(p.crew);if(!g)return [];o.push({label:g===mine?'📦 Take product':'📦 Buy product',k:'g:buy'},{label:'🗺 Who runs what?',k:'g:map'});if(this.goods()||(this.h.sim().street().dirty||0)>=50)o.push({label:'💰 Clean money, sell goods',k:'g:fence'});if(g!==mine)o.push({label:'🕊 Talk peace',k:'g:peace'});else o.push({label:'📋 Put them to work',k:'g:work'},{label:'💵 Pay them $200',k:'g:pay'});}
    else{for(const k of Object.keys(PRODUCTS))if(this.stock(k))o.push({label:`${PRODUCTS[k].icon} Offer ${PRODUCTS[k].name.toLowerCase()}`,k:'g:offer',p:k});if(mine)o.push({label:'🤝 Ask them to join',k:'g:join'});}
    if(this.smokes().length)o.push({label:'🚬 Smoke together',k:'g:smoke'});return o;}
  smokes(){const L=this.h.bag().of(this.h.who()).items;return Object.keys(SMOKES).filter(k=>k!=='hookah').filter(k=>L.some(e=>e.id==='s_'+k)||k==='weed'&&this.stock('weed')>0);}
  // the vendors sell them too
  buySmokes(k){const n=k==='cigar'?1:20,c=Math.ceil(SMOKES[k].price*n),B=this.h.bag(),me=this.h.who();if(!this.grown())return 'Not to a kid.';const why=B.cant(me,{id:'s_'+k,n});if(why)return why;if(!this.spend(c))return `That is $${c}.`;B.give(me,{id:'s_'+k,n});return k==='cigar'?'One cigar. Enjoy it.':'There you go.';}
  goods(){const e=this.h.bag().of(this.h.who()).items.find(q=>q.id==='o_jewels');return e?e.n||1:0;}
  // he brings what was taken: goods for part of their worth, dirty cash back as the game's own clean money, less their cut; both better the longer they know him
  fence(op){const S=this.h.sim(),st=S.street(),B=this.h.bag(),me=this.h.who(),rep=Math.min(100,(st.fence||0)*4+(st.rep||0)*.3),seed=Math.floor(S.now()/864e5),n=this.goods(),bid=n?fenceOffer([{id:'o_jewels',n}],rep,seed):0,d=Math.floor(st.dirty||0),out=d>=50?cleaned(d,rep):0;
    if(op.w==='goods'&&n){const i=B.of(me).items.findIndex(e=>e.id==='o_jewels');B.remove(me,i,n);S.pay(S.me,bid);st.fence=(st.fence||0)+1;S.save();return {text:`$${bid.toLocaleString()}, clean. Pleasure.`,opts:[...(out?[{label:`Clean $${d.toLocaleString()} for $${out.toLocaleString()}`,k:'g:fence',w:'cash'}]:[]),{label:'Leave',end:true}]};}
    if(op.w==='cash'&&out){st.dirty-=d;S.pay(S.me,out);st.fence=(st.fence||0)+1;S.save();return {text:`$${out.toLocaleString()} you can spend anywhere.`,opts:[...(n?[{label:`Sell the jewellery, $${bid.toLocaleString()}`,k:'g:fence',w:'goods'}]:[]),{label:'Leave',end:true}]};}
    return {text:n||out?'Let me see it.':'You have nothing I want.',opts:[...(n?[{label:`Sell the jewellery (${n}), $${bid.toLocaleString()}`,k:'g:fence',w:'goods'}]:[]),...(out?[{label:`Clean $${d.toLocaleString()} for $${out.toLocaleString()}`,k:'g:fence',w:'cash'}]:[]),{label:'Leave',end:true}]};}
  // a pick in the pie: returns {text, opts} to stay in it
  pick(p,op){const G=this.G,k=op.k.slice(2),S=this.h.sim(),end=[{label:'Leave',end:true}],g=p.crew&&G.of(p.crew),me=this.h.who(),B=this.h.bag(),mine=G.his(me);
    if(k==='map')return {text:G.list().map(q=>`${q.name}: ${q.products.map(x=>PRODUCTS[x].name.toLowerCase()).join(' and ')}, ${q.corners.length} corner${q.corners.length===1?'':'s'}`).join('. ')+'.',opts:end};
    if(k==='buy'){const L=g.products.flatMap(x=>[5,20].map(n=>({label:`${PRODUCTS[x].icon} ${n} ${PRODUCTS[x].name.toLowerCase()}, $${this.cost(g,x,n)}`,k:'g:get',p:x,n})));return {text:g===mine?'It comes out of what the crew has.':'Cash first.',opts:[...L,...end]};}
    if(k==='get'){const c=this.cost(g,op.p,op.n),why=B.cant(me,{id:'p_'+op.p,n:op.n});if(why)return {text:why,opts:end};if(!this.spend(c))return {text:`That is $${c}. You do not have it.`,opts:end};B.give(me,{id:'p_'+op.p,n:op.n});g.cash+=c;act(this.h.player(),'use',1);const f=this.fig(p);if(f)act(f,'offer',1.2);this.h.patrol().crime('deal',{});return {text:`${op.n} ${PRODUCTS[op.p].name.toLowerCase()}. Be careful out there.`,opts:end};}
    if(k==='fence')return this.fence(op);
    if(k==='peace'){const o=mine||G.of('lyman'),ok=G.peace(o.id,g.id,me);return {text:ok?`All right. ${o.name} and ${g.name} leave each other alone for now.`:'We are done talking.',opts:end};}
    if(k==='pay'){const i=mine.members.findIndex(q=>q.name===p.name);if(i<0||!this.spend(200))return {text:'Not enough on you.',opts:end};mine.members[i].loyal=Math.min(100,mine.members[i].loyal+5);S.save();return {text:'Appreciate it, boss.',opts:end};}
    if(k==='work'){const open=CORNERS.filter(c=>{const q=G.holder(c.id);return q!==mine;}).slice(0,5);return {text:'Where do you want them?',opts:[...open.map(c=>({label:`📍 ${cap(c.name)}${G.holder(c.id)?' ('+G.holder(c.id).name+')':''}`,k:'g:send',job:'corner',at:c.id})),{label:'🔫 Send them on a stick-up',k:'g:send',job:'rob'},{label:'🛡 Stay with me',k:'g:send',job:'with'},...end]};}
    if(k==='send'){const i=mine.members.findIndex(q=>q.name===p.name),r=G.send(mine.id,i,op.job,op.at);p.with=op.job==='with'&&r.ok;return {text:r.text,opts:end};}
    if(k==='join'){const r=G.recruit(mine.id,{name:p.name,age:30,nerve:p.nerve},S.skillLv(S.me,'charisma')||0);return {text:r.text,opts:end};}
    if(k==='offer'){const d=PRODUCTS[op.p],mid=Math.round((d.sell[0]+d.sell[1])/2);return {text:`How much for ${d.name.toLowerCase()}?`,opts:[d.sell[0],Math.round((d.sell[0]+mid)/2),mid,d.sell[1]].map(n=>({label:`$${n}`,k:'g:ask',p:op.p,n})).concat(end)};}
    if(k==='ask'||k==='deal'){const q=k==='deal'?{act:'buy',price:op.n,text:'Deal.'}:G.offer(p,op.p,op.n,{skill:S.skillLv(S.me,'street')||0,charm:S.skillLv(S.me,'charisma')||0});
      if(q.act==='buy'){B.remove(me,B.of(me).items.findIndex(e=>e.id==='p_'+op.p),1);this.dirty(G.sold(p,op.p,q.price));S.skill(S.me,'street',.2);const st=S.street();st.rep=Math.min(100,(st.rep||0)+.25);act(this.h.player(),'offer',1.2);const f=this.fig(p);if(f)act(f,'use',1.2);this.h.patrol().crime('deal',{on:p});this.turf(op.p);return {text:`${q.text} +$${q.price}. ${this.stock(op.p)} left.`,opts:end};}
      if(q.act==='haggle')return {text:q.text,opts:[{label:`Take $${q.price}`,k:'g:deal',p:op.p,n:q.price},{label:'No deal',end:true}]};
      if(q.act==='cop'){this.h.patrol().law.report('deal',this.h.P.x,this.h.P.z,this.h.patrol().h.me(),true);return {text:q.text,opts:[{label:'Run',end:true}]};}
      if(q.act==='report')this.h.patrol().crime('deal',{on:null});return {text:q.text,opts:end};}
    if(k==='smoke'){const L=this.smokes();if(!op.s&&L.length>1)return {text:'What are you having?',opts:[...L.map(s=>({label:`${SMOKES[s].icon} ${SMOKES[s].name}`,k:'g:smoke',s})),...end]};this.h.later(()=>this.light(op.s||L[0],p),30);return {text:'',opts:[],close:true};}
    return {text:'',opts:end};}
  cost(g,x,n){const own=g===this.G.his(this.h.who());return Math.round(PRODUCTS[x].buy*n*(own?.55:1)*(n>=20?.9:1));}
  // selling on somebody else's corner gets noticed
  turf(p){const G=this.G,P=this.h.P,c=CORNERS.find(q=>Math.hypot(q.at[0]-P.x,q.at[1]-P.z)<45),h=c&&G.holder(c.id),mine=G.his(this.h.who());if(!h||h===mine||h.id==='lyman'&&this.h.who()==='dion')return;const S=this.h.sim(),st=S.street();st.turf=(st.turf||0)+1;if(mine)G.anger(mine.id,h.id,4,`He sells on ${c.name}`);
    const m=this.men.find(q=>q.crew===h.id&&Math.hypot(q.x-P.x,q.z-P.z)<40);if(m&&st.turf%3===0)this.h.status(`${m.name}, ${h.name}: This is our corner. Last time I say it.`,3600);}
  fig(p){const b=this.h.bodies();return b&&b.figOf(p);}
  // ---- each frame: the day's news, the crews' people near him, whoever is smoking
  update(dt){this.t-=dt;if(this.t<=0){this.t=1.2;this.look();}for(const p of this.men)if(p.with)this.follow(p,dt);this.smokeStep(dt);}
  look(){const G=this.G,h=this.h,P=h.P;if(!G)return;for(const t of G.tick().slice(-2))h.toast(t,4200,{title:'On the street'});if(P.mode!=='city')return;const L=h.crowd.list;
    const want=[];for(const g of G.list())for(const c of g.corners){const q=CORNERS.find(x=>x.id===c),d=Math.hypot(q.at[0]-P.x,q.at[1]-P.z);if(d<95&&h.area()==='city'||d<95&&h.area()==='midtown'&&q.at[1]<-200){const k=g.corners.indexOf(c);for(let i=0;i<2;i++){const m=g.members[(k*2+i)%g.members.length];if(m&&!(m.hurt>G.g.day)&&!want.some(w=>w.m===m)&&want.length<6)want.push({g,m,q,i});}}}
    for(const p of [...this.men])if(!p.with&&!want.some(w=>w.m.name===p.name&&w.g.id===p.crew)&&Math.hypot(p.x-P.x,p.z-P.z)>45)this.drop(p);
    for(const w of want){if(this.men.some(p=>p.name===w.m.name&&p.crew===w.g.id))continue;const a=w.i*2.2+w.q.at[0],n=h.nav.nearest(w.q.at[0]+Math.sin(a)*2.2,w.q.at[1]+Math.cos(a)*2.2,14);if(!n||h.areaAt(n[0],n[1])!==h.area()||Math.hypot(n[0]-P.x,n[1]-P.z)<14)continue;
      const i=this.uid++,p={i,x:n[0],z:n[1],sx:n[0],sz:n[1],yaw:Math.atan2(w.q.at[0]-n[0],w.q.at[1]-n[1]),speed:1.5,path:null,wait:1e9,stay:true,kind:{job:w.g.name,stay:true,lines:LINES},name:w.m.name,phase:0,talking:0,hp:100,crew:w.g.id,nerve:w.m.nerve/100,shirt:w.g.color,skin:['#7a4a30','#5c3724','#a8734c'][i%3],far:h.crowd.far&&h.crowd.far.crewBody,who:{nerve:w.m.nerve/100,temper:.8,honest:0,armed:w.m.nerve>60,cash:120+i%7*40,jewel:i%3===0,mood:0,robbed:0,met:0}};L.unshift(p);this.men.push(p);}}
  drop(p){this.men=this.men.filter(q=>q!==p);const L=this.h.crowd.list,i=L.indexOf(p);if(i>=0)L.splice(i,1);const b=this.h.bodies();if(b)b.drop(p);}
  follow(p,dt){const P=this.h.P,d=Math.hypot(P.x-p.x,P.z-p.z);p.re=(p.re||0)-dt;if(d>60)return this.drop(p);if(d<2.6){p.path=null;p.wait=.5;return;}if(p.re<=0){p.re=.8;p.speed=d>7?4.2:2;const w=this.h.nav.path(p.x,p.z,P.x-Math.sin(P.yaw)*1.4,P.z-Math.cos(P.yaw)*1.4);p.path=w&&w.length?w:null;}}
  // ---- lighting up. k = SMOKES; p = who with (a crowd person) or null
  light(k,p=null){const h=this.h,me=h.who(),B=h.bag(),L=B.of(me).items;let i=L.findIndex(e=>e.id==='s_'+k);if(i<0&&k==='weed')i=L.findIndex(e=>e.id==='p_weed');if(i<0)return h.status('Nothing on you to smoke.',2200);const r=this.H.smoke(me,this.me(),k,{withFriend:!!p});if(!r.ok)return h.status(r.text,2200);B.remove(me,i,1);
    const F=h.life();F.fill({fun:r.fun,social:r.social,energy:k==='weed'?-6:2,hunger:-r.hungry,comfort:r.ease},'smoked');F.save();const secs=k==='cigarette'?16:22;h.P.path=null;this.lit.push({fig:()=>h.player(),t:0,secs,m:stick(k),cough:r.cough,own:true});if(p){p.path=null;p.wait=secs+4;p.talking=secs;p.yaw=Math.atan2(h.P.x-p.x,h.P.z-p.z);this.lit.push({fig:()=>this.fig(p),t:-2.2,secs,m:stick(k),cough:.1});if(p.who)p.who.mood=Math.min(1,p.who.mood+.25);}
    if(k==='weed')h.patrol().crime('smoking',{});h.status(`${SMOKES[k].icon} ${r.mood}.`,2600);return r;}
  // how much he misses one, for the moods (0-100), said once a while
  crave(){const H=this.H;if(!H)return;for(const k of Object.keys(SMOKES)){const v=H.craving(this.h.who(),k);if(v>45&&(this.said||0)<performance.now()){this.said=performance.now()+240000;this.h.life().addMoodlet('craving');this.h.status(`Could use a ${SMOKES[k].name.toLowerCase()}.`,2600);}}}
  smokeStep(dt){this.ct=(this.ct||20)-dt;if(this.ct<0){this.ct=30;this.crave();}
    for(const o of [...this.lit]){const f=o.fig();if(!f&&!o.own&&(o.late=(o.late||0)+dt)<6)continue;o.t+=dt;const stop=o.t>o.secs||!f||o.own&&(this.h.P.moving&&o.t>2&&this.h.P.speed>3||this.h.P.mode==='away');if(stop){if(o.m.parent)o.m.parent.remove(o.m);this.lit.splice(this.lit.indexOf(o),1);continue;}if(o.t<0)continue;const b=bonesOf(f);if(!b||b.simple)continue;
      // a drag every five seconds: hand up, a pause, down, then the breath out
      const c=o.t%5,up=c<.7?c/.7:c<1.6?1:c<2.2?1-(c-1.6)/.6:0,e=up*up*(3-2*up),y=f.rotation.y,head=wp(b.Head),sh=wp(b.upperarm_r),mouth=head.clone().add(V(Math.sin(y)*.115-Math.cos(y)*.015,.015,Math.cos(y)*.115+Math.sin(y)*.015)),rest=sh.clone().add(V(Math.sin(y)*.26-Math.cos(y)*.05,-.36,Math.cos(y)*.26+Math.sin(y)*.05));
      reachTo(f,rest.lerp(mouth,e).add(V(0,-.03*e,0)),1,'r');const hd=b.hand_r;if(!hd)continue;if(!o.m.parent)this.h.scene.add(o.m);f.updateMatrixWorld(true);const fi=f.getObjectByName('index_02_r')||hd,tip=wp(fi),d=mouth.clone().sub(tip);o.m.position.copy(tip);
      const dir=e>.6?V(Math.sin(y),-.12,Math.cos(y)):V(Math.sin(y)*.75-Math.cos(y)*.4,.25,Math.cos(y)*.75+Math.sin(y)*.4);o.m.quaternion.setFromUnitVectors(V(0,0,1),dir.normalize());if(e>.9&&d.length()<.12)o.m.position.copy(mouth);const em=o.m.userData.ember;if(em)em.emissiveIntensity=e>.9?5:1.3;
      o.pt=(o.pt||0)-dt;if(o.pt<0){o.pt=c>2&&c<2.9?.09:.55;const at=c>2&&c<2.9?mouth:o.m.localToWorld(V(0,0,o.m.userData.len));this.puff(at,c>2&&c<2.9?V(Math.sin(y)*.5,.12,Math.cos(y)*.5):V(0,.22,0),c>2&&c<2.9?.09:.03);}
      if(o.cough>.3&&!o.did&&o.t>o.secs*.5){o.did=true;act(f,'hit',.7);}}
    for(const s of this.puffs){const u=s.userData;if(u.t>2.2){s.visible=false;continue;}u.t+=dt;u.v.multiplyScalar(1-dt*.9);u.v.y+=dt*.06;s.position.addScaledVector(u.v,dt);const q=u.t/2.2;s.scale.setScalar(u.r*(1+q*6));s.material.opacity=.34*(1-q)*Math.min(1,u.t*8);s.material.rotation=u.a+q;}}
  puff(p,v,r){const s=this.puffs.reduce((a,b)=>b.userData.t>a.userData.t?b:a);Object.assign(s.userData,{t:0,v:v.clone(),r,a:Math.random()*6});s.position.copy(p);s.visible=true;}
  // ---- Life › Street: his crew at a glance, start one, quit smoking
  start(product){const S=this.h.sim(),p=this.me();const r=this.G.start(S.me,p,`${p.name}'s crew`,product);if(r.ok)this.h.toast(r.text,3600,{title:'On the street'});return r;}
}
let PM=null;function puffMap(){if(PM)return PM;const c=document.createElement('canvas');c.width=c.height=128;const x=c.getContext('2d');for(let i=0;i<26;i++){const a=i*2.4,r=6+i*1.3,X=64+Math.cos(a)*r,Y=64+Math.sin(a)*r,R=30-i*.5,g=x.createRadialGradient(X,Y,0,X,Y,R);g.addColorStop(0,'rgba(255,255,255,.12)');g.addColorStop(1,'rgba(255,255,255,0)');x.fillStyle=g;x.fillRect(0,0,128,128);}return PM=new THREE.CanvasTexture(c);}
// a cigarette, a cigar or a joint: paper, filter or band, ash and ember, z along it from the mouth end
const MADE={};function stick(k){if(!MADE[k]){const g=new THREE.Group(),S={cigarette:[.0039,.0039,.084,'#f4f1ea'],cigar:[.0072,.0085,.128,'#4a2c18'],weed:[.0028,.0048,.082,'#ece6d6'],hookah:[.0045,.0045,.16,'#a8872f']}[k],[r0,r1,L,col]=S,pts=[];for(let i=0;i<=12;i++){const u=i/12,r=(r0+(r1-r0)*u)*(k==='cigar'?Math.min(1,.55+Math.sin(Math.min(1,u*5)*1.57)*.45):1);pts.push(new THREE.Vector2(r,u*L));}
    const add=(p,m)=>{const o=new THREE.Mesh(new THREE.LatheGeometry(p,16),m);o.rotation.x=Math.PI/2;g.add(o);return o;},M=(c,r=.85,o={})=>new THREE.MeshStandardMaterial({color:c,roughness:r,...o});add([new THREE.Vector2(0,0),...pts],M(col));
    if(k==='cigarette')add([new THREE.Vector2(r0*1.03,.0005),new THREE.Vector2(r0*1.03,.025)],M('#c98a4b'));if(k==='cigar')add([new THREE.Vector2(.0083,.034),new THREE.Vector2(.0088,.036),new THREE.Vector2(.0088,.052),new THREE.Vector2(.0084,.054)],M('#b8922e',.35,{metalness:.7}));
    if(k!=='hookah'){add([new THREE.Vector2(r1*.98,L),new THREE.Vector2(r1*.96,L+.004),new THREE.Vector2(r1*.6,L+.008),new THREE.Vector2(0,L+.009)],M('#8d8a86',1));}g.userData.len=L;MADE[k]=g;}
  const m=MADE[k].clone(),em=new THREE.MeshStandardMaterial({color:'#3a0d04',emissive:'#ff5a1c',emissiveIntensity:1.3}),L=m.userData.len,r=m.children[0].geometry.parameters.points.at(-1).x;if(k!=='hookah'){const e=new THREE.Mesh(new THREE.TorusGeometry(r*.93,r*.12,6,18),em);e.position.z=L+.001;m.add(e);m.userData.ember=em;}return m;}
