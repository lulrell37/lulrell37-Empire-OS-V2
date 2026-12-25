// What happens in Empire Arms (armoryIn.js is the building's plan): the guns on the wall and in the cases, buying them, rounds and gear with the
// sim's own money, and the range: pick a distance, ten shots at the paper, holes where they land, a score, the best one kept. Nobody under
// eighteen buys or shoots here. Everything he picks from is the pie menu (openDialogue).
import * as THREE from 'three';
import {ITEMS,AMMO} from './bag.js';import {ARMS_GLB} from './armsCatalog.js';
import {WALLS,WALL_Z,PEGS,CASES,CASE_Z,LANES,STAND_X,PAPER_Y,RAIL_Y} from './armoryIn.js';
const PI=Math.PI,usd=n=>'$'+(n%1?n.toFixed(2):Math.round(n).toLocaleString('en-US')),FEE=25,LOAN=45,SHOTS=10,DIST=[5,8,12];
const BLURB={g_vesper:'Fifteen rounds, light, hard to miss with. Most people start here and plenty never leave.',g_stagg:'Eight fat rounds and an all-steel frame. It lets you know when it goes off.',g_sheriff:'Six shots, no hurry. Hits like a door.',
  g_wasp:'Short, quick, thirty in the stick. Empties faster than your wallet.',g_porter:'Pump gun. Two seconds a shot and nobody asks for the second one.',g_ranger:'The one that does everything. Flat to sixty metres.',g_longview:'Four-power glass and a heavy barrel. For things a long way off.',
  m_bat:'Ash, thirty-four inches. We sell the ball too.',m_crowbar:'Opens crates. That is what it is for.',m_torch:'A foot of aluminium with a light in it.',t_smoke:'Pull, throw, walk the other way.',t_flash:'Loud and bright. Look away first.'};
export const isArm=id=>!!(ITEMS[id]&&ITEMS[id].mag);
// where a hole landed on the paper (u right, v up, from its middle): the rings on tools/interiors/armory.py's target
export function scoreAt(u,v){const h=Math.hypot(u/.045,(v-.315)/.055);if(h<=1)return 10;const d=Math.hypot(u,(v+.06)/1.25);for(const [r,s] of [[.04,10],[.08,9],[.125,8],[.17,7]])if(d<=r)return s;
  const body=v>-.4&&v<.15&&Math.abs(u)<.2||v>=.15&&v<.4&&Math.abs(u)<.075;return body?5:Math.abs(u)<=.28&&Math.abs(v)<=.44?2:0;}
export class Armory{
  // h: {P, load(url), url(key), sim(), bag(), who(), ask(d,f), status(t,ms), later(f,ms), arms(), open(), adult(), fun(n)}
  constructor(h){this.h=h;this.run=null;this.papers=[];}
  here(){const o=this.h.open();return !!(o&&o.id==='arms'&&this.h.P.home==='vn');}
  // he may have a gun out: he has paid for a lane and is standing in it
  on(){return !!this.run&&this.here()&&!this.run.done;}
  open(home,X,Z){const y=home.floors[0].y,root=new THREE.Group();root.name='armory';home.root.add(root);this.home=home;this.X=X;this.Z=Z;this.y=y;this.root=root;this.run=null;this.back();
    const set=(id,x,h,z,rot)=>{const c=ARMS_GLB[id];if(!c)return;this.h.load(c.url).then(g=>{if(this.root!==root)return;const m=(g.scene||g).clone(true),mid=c.at.muzzle?c.at.muzzle[2]-c.size[2]/2:c.at.tip&&c.size[2]>.2?c.at.tip[2]-c.size[2]/2:0;m.traverse(o=>{if(o.isMesh)o.castShadow=o.receiveShadow=true;});m.rotation.order='YXZ';rot(m);m.position.set(X(x)+mid,y+h,Z(z));root.add(m);}).catch(e=>console.warn('armory gun failed',id,e&&e.message));};
    for(const [x,L] of WALLS)L.forEach((id,i)=>set(id,x,PEGS[i]+(isArm(id)?.04:-.0),WALL_Z+.135,m=>{m.rotation.y=-PI/2;}));
    for(const [x,L] of CASES)L.forEach((id,i)=>{const can=id[0]==='t';set(id,x-.78+i*.52,can?.716:.733,CASE_Z-.06,m=>{if(!can){m.rotation.y=-PI/2;m.rotation.z=PI/2;}});});
    this.papers=LANES.map((z,i)=>{const g=new THREE.Group();g.position.set(X(STAND_X-6),y+PAPER_Y,Z(z));g.rotation.y=PI/2;root.add(g);return {g,x:STAND_X-6,want:STAND_X-6,z,holes:[],i};});
    this.h.load(this.h.url('eaTarget')).then(g=>{if(this.root!==root)return;for(const p of this.papers){const m=(g.scene||g).clone(true);p.g.add(m);}}).catch(e=>console.warn('target failed',e&&e.message));
    return dt=>this.tick(dt);}
  tick(dt){for(const p of this.papers){const d=p.want-p.x;if(Math.abs(d)>.002){p.x+=Math.sign(d)*Math.min(Math.abs(d),dt*3.2);p.g.position.x=this.X(p.x);p.g.rotation.x=Math.sin(performance.now()/160)*.03;}else p.g.rotation.x*=Math.exp(-dt*4);}
    const r=this.run;if(!r)return;const P=this.h.P,z=this.Z(LANES[r.lane]);if(!r.done&&(Math.abs(P.z-z)>1.1||Math.abs(P.x-this.X(STAND_X))>2.2))this.end('You stepped out of the lane. It is somebody else’s now.');}
  // the papers a bullet can meet (arms.js trace): planes that face him
  boards(){return this.on()?this.papers.map(p=>({x:this.X(p.x),y:this.y+PAPER_Y,z:this.Z(p.z),w:.28,h:.44,hit:(u,v)=>this.hit(p,u,v)})):[];}
  // the rubber behind the papers and the side walls stop everything
  walls(){const X=this.X,Z=this.Z;return this.on()?[[X(-10.7),X(-9.3),Z(-10.8),Z(-4.4),4],[X(-10.7),X(7),Z(-11.2),Z(-10.8),4],[X(-10.7),X(7),Z(-4.4),Z(-4.1),4]]:[];}
  hole(p,u,v){this.hg=this.hg||new THREE.CircleGeometry(.0085,14);this.hm=this.hm||new THREE.MeshBasicMaterial({color:0x050505,polygonOffset:true,polygonOffsetFactor:-2});this.rg=this.rg||new THREE.RingGeometry(.0085,.0125,14);this.rm=this.rm||new THREE.MeshBasicMaterial({color:0x8d8778,polygonOffset:true,polygonOffsetFactor:-2});
    for(const [g,m] of [[this.hg,this.hm],[this.rg,this.rm]]){const q=new THREE.Mesh(g,m);q.position.set(u,v,.0062);p.g.add(q);p.holes.push(q);}if(p.holes.length>160)p.holes.shift().removeFromParent();}
  hit(p,u,v){this.hole(p,u,v);const r=this.run;if(r&&r.lane===p.i&&r.now)r.now.push(scoreAt(u,v));}
  // arms.js calls this once for every shot he fires; the pellets of one shell count as their best
  fired(){const r=this.run;if(!r||r.done)return;r.now=[];}
  landed(){const r=this.run;if(!r||r.done||!r.now)return;const s=Math.max(0,...r.now);r.now=null;r.shots.push(s);const t=r.shots.reduce((a,b)=>a+b,0);this.h.status(`${s?s===10?'Ten!':s:'Miss'}  ·  ${t} from ${r.shots.length}`,1600);if(r.shots.length>=SHOTS){r.done=true;const P=this.papers[r.lane];P.want=STAND_X-1.6;this.h.later(()=>this.result(),1500);}}
  s(){const S=this.h.sim().s;return S.range||(S.range={best:{}});}
  result(){const r=this.run;if(!r)return;const t=r.shots.reduce((a,b)=>a+b,0),me=this.h.who(),S=this.s(),k=me+':'+r.dist,was=S.best[k]||0,best=t>was;if(best)S.best[k]=t;this.h.fun(12);this.holster();this.h.sim().save();
    const say=t>=90?'Boyd whistles through the glass.':t>=70?'Tight enough to frame.':t>=45?'It would have been a bad day for the paper.':'The rubber took most of that.';
    this.menu(`${t} out of 100 at ${r.dist} metres. ${say} ${best?was?`Your best yet; it was ${was}.`:'That goes on the board.':`Your best at this distance is ${was}.`}`);}
  menu(text){const lane=this.run.lane;this.h.ask({who:'Lane '+(lane+1),text,options:[...DIST.map(d=>({label:`🎯 Again at ${d} m, ${usd(FEE)}`,k:'go',d})),{label:'Hand the lane back',k:'end'}]},op=>{if(op.k==='go'){const e=this.start(lane,op.d);return {text:e.text,opts:[{label:e.ok?'Ready':'All right',end:true}]};}this.end();return {text:'You leave the lane tidy.',opts:[{label:'Thanks',end:true}]};});}
  holster(){const b=this.h.bag();b.holster(this.h.who());}
  // the range's own pistol goes back with what is left of its rounds
  back(){const h=this.h,S=h.sim&&h.sim();if(!S||!S.s.range||!S.s.range.loan)return;const L=S.s.range.loan,b=h.bag();const on=b.of(L.who).on;if(on[L.slot]&&on[L.slot].loan!==false&&on[L.slot].id==='g_vesper')b.remove(L.who,L.slot);const a=b.of(L.who).ammo;a['9mm']=Math.min(a['9mm']||0,L.had);S.s.range.loan=null;S.save();}
  end(text){const r=this.run;if(!r)return;this.run=null;this.holster();this.back();const p=this.papers[r.lane];if(p){p.want=STAND_X-6;for(const q of p.holes)q.removeFromParent();p.holes=[];}if(text)this.h.status(text,3000);}
  start(lane,dist){const h=this.h,me=h.who(),sim=h.sim(),b=h.bag();if(!h.adult())return {ok:false,text:'Eighteen to shoot. House rule and the law.'};if(!sim.spend(me,FEE))return {ok:false,text:`A lane is ${usd(FEE)} and you have ${usd(sim.cash(me))}.`};
    const same=this.run&&this.run.lane===lane;if(this.run&&!same)this.end();const on=b.of(me).on,own=['h1','h2','l1','l2'].filter(k=>on[k]&&!(this.s().loan&&this.s().loan.slot===k)),armed=own.find(k=>on[k].clip+b.ammo(me,ITEMS[on[k].id].ammo)>=SHOTS);let slot=armed,lent=false;
    if(!slot){const L=this.s().loan;if(L){slot=L.slot;on[slot].clip=15;b.of(me).ammo['9mm']=L.had+LOAN-15;lent=true;}
      else{const had=b.ammo(me,'9mm');slot=['h1','h2'].find(k=>!on[k]);if(!slot){sim.pay(me,FEE);return {ok:false,text:'Your own guns are dry. Buy a box of rounds first; I can’t hand you a third pistol.'};}b.give(me,{id:'g_vesper',clip:15});this.s().loan={who:me,slot,had};b.of(me).ammo['9mm']=had+LOAN-15;lent=true;}}
    const p=this.papers[lane];for(const q of p.holes)q.removeFromParent();p.holes=[];p.want=STAND_X-dist;this.run={lane,dist,shots:[],done:false};const P=h.P;P.path=null;P.x=this.X(STAND_X);P.z=this.Z(LANES[lane]);P.yaw=-PI/2;b.draw(me,slot);sim.save();
    return {ok:true,text:`${lent?'That is the house Vesper on the bench, with a box of rounds. ':''}Ears on. Ten shots at ${dist} metres: the black counts ten. AIM, then FIRE.`};}
  // ---- the shop
  buy(id){const h=this.h,sim=h.sim(),me=h.who(),b=h.bag(),d=ITEMS[id],e=isArm(id)?{id,clip:d.mag}:{id,n:1};if(!h.adult())return 'Come back when you are eighteen.';const why=b.cant(me,e);if(why)return why+' Put something in your trunk first.';
    if(!sim.spend(me,d.price))return `That is ${usd(d.price)} and you have ${usd(sim.cash(me))}.`;b.give(me,e);sim.save();return `${d.name}, ${usd(d.price)}. ${isArm(id)?'It is loaded, so mind where it points.':'All yours.'} You have ${usd(sim.cash(me))} left.`;}
  rounds(k,n){const h=this.h,sim=h.sim(),me=h.who(),b=h.bag(),a=AMMO[k];if(!h.adult())return 'Come back when you are eighteen.';n=Math.min(n,a.max-b.ammo(me,k));if(n<1)return `You can’t carry any more ${a.name}.`;const c=Math.ceil(n*a.price);if(!sim.spend(me,c))return `That is ${usd(c)} and you have ${usd(sim.cash(me))}.`;b.addAmmo(me,k,n);sim.save();return `${n} ${a.name}, ${usd(c)}. You carry ${b.ammo(me,k)}.`;}
  sell(id){const d=ITEMS[id],k=d.ammo,{ask}=this.h,box=k&&{'9mm':50,'45':32,shell:12,rifle:40}[k],opts=()=>[{label:`💵 Buy it, ${usd(d.price)}`,k:'buy'},...(k?[{label:`📦 ${box} ${AMMO[k].name}, ${usd(Math.ceil(box*AMMO[k].price))}`,k:'box'}]:[]),{label:'Keep looking',end:true}];
    const facts=d.mag?` Holds ${d.mag}, ${d.pellets?'close work':'good to '+d.reach+' m'}, takes ${AMMO[k].name}.`:'';ask({who:(d.maker?d.maker+' ':'')+d.name,text:BLURB[id]+facts,options:opts()},op=>({text:op.k==='buy'?this.buy(id):this.rounds(k,box),opts:opts()}));}
  use(it,key){const h=this.h,me=h.who(),bye={label:'Thanks',end:true};
    if(key==='eagun')return this.sell(it.item);
    if(key==='eaammo'){const O=()=>[...Object.entries(AMMO).map(([k,a])=>{const n={'9mm':50,'45':32,shell:12,rifle:40}[k];return {label:`📦 ${n} ${a.name}, ${usd(Math.ceil(n*a.price))}`,k,n};}),{label:'That will do',end:true}];return h.ask({who:'The rounds',text:'Boxed by calibre: ask for what your gun takes.',options:O()},op=>({text:this.rounds(op.k,op.n),opts:O()}));}
    if(key==='eagear'){const O=()=>[...['a_vest','a_med','a_mask','b_pack','b_duffel'].map(id=>({label:`${ITEMS[id].name}, ${usd(ITEMS[id].price)}`,id})),{label:'That will do',end:true}];return h.ask({who:it.name||'The gear rack',text:'Armour, first aid, bags to carry it in.',options:O()},op=>({text:this.buy(op.id),opts:O()}));}
    if(key==='eabench')return h.ask({who:"The gunsmith's bench",text:'A slide on a green mat, a loupe, forty years of screwdrivers. Boyd has this apart before breakfast most days.',options:[bye]},()=>({text:''}));
    if(key==='ealane'){if(this.run&&this.run.lane!==it.lane)this.end();const B=this.s().best;return h.ask({who:'Lane '+(it.lane+1),text:`Ten shots for ${usd(FEE)}. ${DIST.map(d=>`${d} m: ${B[me+':'+d]||'no score'}`).join(', ')}.`,options:[...DIST.map(d=>({label:`🎯 ${d} metres`,k:'go',d})),{label:'Not now',end:true}]},op=>{const e=this.start(it.lane,op.d);return {text:e.text,opts:[{label:e.ok?'Ready':'All right',end:true}]};});}
    return h.ask({who:'Boyd, behind the counter',text:h.adult()?`Morning. Long guns on the wall, handguns under the glass, rounds on your left. The range is through the two doors at the back, ${usd(FEE)} a lane.`:'You can look. Hands in your pockets, and come back when you are eighteen.',options:[bye]},()=>({text:''}));}
}
