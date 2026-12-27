// What a sim carries and what is in each car's trunk (owner, 2026-12-25: "you can store stuff and weapons in your trunk also", "the characters
// hold 2 guns they have out and one goes on their back hanging off their shoulder"). Rules and numbers only (no three.js): the wheel, the
// models and the shooting read this. On the body: two handguns, two long guns (one in the hands, the other slung on the back), one melee,
// throwables, and small things in the pockets, more with a bag on. Everything else lives in a trunk or at home. Each car's trunk belongs to that car and
// travels with it (it is saved on the car itself), holds only what fits, and only opens to somebody standing at the back of it.
const W=(name,type,price,size,o)=>({name,type,price,size,...o}),T=(name,type,size,o={})=>({name,type,size,...o});
// makers are ours. dmg a hit, rate shots a second, mag, reach in metres it still hits hard, kick = how far it climbs a shot (degrees)
export const ITEMS={
  g_vesper:W('Vesper 9','handgun',650,1,{maker:'Halloran',dmg:18,rate:5,mag:15,reach:28,kick:1.1,ammo:'9mm',auto:false}),
  g_stagg:W('Stagg .45','handgun',980,1,{maker:'Brannock',dmg:28,rate:3.6,mag:8,reach:30,kick:2,ammo:'45',auto:false}),
  g_sheriff:W('Marshal six-shooter','handgun',1400,1,{maker:'Brannock',dmg:46,rate:1.7,mag:6,reach:36,kick:4,ammo:'45',auto:false}),
  g_wasp:W('Wasp','long',2600,3,{maker:'Halloran',dmg:15,rate:13,mag:30,reach:26,kick:.8,ammo:'9mm',auto:true}),
  g_porter:W('Porter pump','long',1900,4,{maker:'Brannock',dmg:11,pellets:8,rate:1.1,mag:7,reach:11,kick:6,ammo:'shell',auto:false,single:true}),
  g_ranger:W('Ranger carbine','long',4200,4,{maker:'Kestrel',dmg:26,rate:10,mag:30,reach:60,kick:1.2,ammo:'rifle',auto:true}),
  g_longview:W('Longview','long',7800,5,{maker:'Kestrel',dmg:95,rate:.9,mag:5,reach:220,kick:7,ammo:'rifle',auto:false,scope:4}),
  m_bat:W('Baseball bat','melee',45,3,{dmg:22,rate:1.4,reach:1.3}),m_crowbar:W('Crowbar','melee',38,2,{dmg:20,rate:1.5,reach:1.1,opens:true}),m_torch:W('Long torch','melee',55,1,{dmg:14,rate:1.8,reach:.9,light:true}),
  t_smoke:W('Smoke can','throw',60,1,{carry:4}),t_flash:W('Flash can','throw',110,1,{carry:4}),
  t_slim:T('Slim bar','item',1,{price:120}),t_cloner:T('Key copier','item',1,{price:4800}),
  a_vest:T('Body armour','gear',3,{price:1200}),a_med:T('First aid kit','item',1,{price:80,heal:60,carry:4}),a_mask:T('Ski mask','gear',.5,{price:15}),
  b_duffel:T('Duffel bag','bag',2,{price:70,adds:10}),b_pack:T('Backpack','bag',1.5,{price:90,adds:7}),
  o_cash:T('Bundle of cash','goods',.2),o_jewels:T('Jewellery','goods',.4),
  s_cigarette:T('Cigarettes','item',.02,{price:1.2,carry:40}),s_cigar:T('Cigars','item',.06,{price:14,carry:10}),
  ...Object.fromEntries([['weed','Weed'],['cocaine','Cocaine'],['meth','Meth'],['pills','Pills'],['lsd','LSD'],['mushrooms','Mushrooms']].map(([k,n])=>['p_'+k,T(n,'goods',.04)])),
};
export const AMMO={'9mm':{name:'9 mm rounds',max:180,price:.6},'45':{name:'.45 rounds',max:96,price:.9},shell:{name:'Shells',max:40,price:1.4},rifle:{name:'Rifle rounds',max:180,price:1.2}};
const POCKETS=6,SLOTS={handgun:['h1','h2'],long:['l1','l2'],melee:['m']};
// trunk room, in the same units as size (a handgun is 1, a rifle 4, a duffel 2)
const ROOM={h_fiamma:6,h_seraph:14,h_skyliner:38,h_sixtythree:44,h_nomad:34,h_granite:44,h_aurel:40,h_k3s:26,h_consul:32,h_metro:36,h_altis:30,h_pico:18,h_vireo:26,h_mainstay:34,h_courier:80,h_hauler:160,h_vento:7,h_rosso:10,h_neun:9,h_mako:26,h_raijin:26,h_k3evo:24,h_ronin:22,h_mirage:9,h_senator:36,h_brougham:42,h_montclair:32,h_homestead66:58,h_zenith:7,h_tempesta:8,h_serrano:14,h_sovereign:34,h_bastion:46,h_eldora:40,h_marauder:26,h_kaiser:32,h_vandal:26,h_ion:34,h_summit:52,h_homestead:60,h_pepper:20,h_hachi:18,h_civitas:30,sedan:30,coupe:16,suv:46};
export const roomOf=model=>ROOM[model]||26;
const MAX=999,num=(v,hi=MAX)=>Math.max(0,Math.min(hi,Math.floor(+v||0)));
// a stack: {id,n} for loose things; a gun is its own entry {id,clip}. A thing that isn't in ITEMS (bought at the mall) is {name,n,size}
const def=e=>e&&(ITEMS[e.id]||(e.name?{name:String(e.name).slice(0,60),type:'goods',size:Math.max(.2,Math.min(12,+e.size||1))}:null));
const isGun=d=>!!(d&&d.mag),one=d=>!!SLOTS[d.type];
export const sizeOf=e=>{const d=def(e);return d?d.size*(e.n||1):0;};
export const nameOf=e=>{const d=def(e);return d?d.name+((e.n||1)>1?` ×${e.n}`:''):'';};
const total=L=>Math.round(L.reduce((a,e)=>a+sizeOf(e),0)*100)/100;
function clean(L){return (Array.isArray(L)?L:[]).filter(e=>e&&def(e)&&(e.n===undefined||e.n>0)).map(e=>{const d=def(e),o=ITEMS[e.id]?{id:e.id}:{name:d.name,size:d.size};if(isGun(d))o.clip=num(e.clip,d.mag);else if(!one(d))o.n=num(e.n===undefined?1:e.n)||1;return o;});}
// put into a list: loose things stack, guns never do
function drop(L,e){const d=def(e);if(!one(d)){const f=L.find(q=>e.id?q.id===e.id:!q.id&&q.name===e.name&&q.size===e.size);if(f){f.n+=e.n||1;return;}}L.push(e);}
const split=(L,i,n)=>{const e=L[i],have=e.n||1;n=Math.max(1,Math.min(have,Math.floor(n)||1));if(n>=have){L.splice(i,1);return e;}e.n-=n;return {...e,n};};
export class Bag{
  // s = the life sim's state (it holds the save), save() after a change
  constructor(s,save=()=>{}){this.s=s;this.save=save;if(!s.bags||typeof s.bags!=='object'||Array.isArray(s.bags))s.bags={};}
  of(who){let b=this.s.bags[who];if(!b||b.v!==1){const o=b&&typeof b==='object'?b:{};b=this.s.bags[who]={v:1,on:{},hand:null,items:clean(o.items),ammo:{}};}
    return b;}
  // --- on the body
  gun(who,slot=this.of(who).hand){return slot&&this.of(who).on[slot]||null;}
  // what is seen on him: in the hands, and slung on the back (every long gun he isn't holding; the second one crosses the first)
  shown(who){const b=this.of(who);return {hand:this.gun(who),back:['l1','l2'].filter(k=>k!==b.hand&&b.on[k]).map(k=>b.on[k]),open:!!b.hand&&b.hand!=='m'};}
  // the wheel: every slot, in a fixed order, fists first
  wheel(who){const b=this.of(who);return [{slot:null,name:'Fists',on:!b.hand},...['h1','h2','l1','l2','m'].map(k=>({slot:k,...(b.on[k]?{id:b.on[k].id,name:def(b.on[k]).name,clip:b.on[k].clip,left:this.ammo(who,ITEMS[b.on[k].id].ammo)}:{name:null}),on:b.hand===k}))];}
  draw(who,slot){const b=this.of(who);if(slot&&!b.on[slot])return false;b.last=b.hand||b.last;b.hand=slot||null;this.save();return true;}
  // the quick swap: the long gun in his hands goes on his back and the slung one comes round; otherwise what he had before
  swap(who){const b=this.of(who),o=b.hand==='l1'?'l2':b.hand==='l2'?'l1':b.last;return !!(o&&o!==b.hand&&b.on[o])&&this.draw(who,o);}
  holster(who){return this.draw(who,null);}
  pocketRoom(who){const b=this.of(who);return POCKETS+Math.max(0,...b.items.map(e=>(def(e).adds||0)));}
  pocketUsed(who){return total(this.of(who).items.filter(e=>!def(e).adds));}
  // can he carry it? '' = yes, else why not
  cant(who,e){const d=def(e),b=this.of(who);if(!d)return 'There is no such thing.';
    if(one(d))return SLOTS[d.type].some(k=>!b.on[k])?'':{handgun:'Two handguns is all he can carry.',long:'Two long guns is all he can carry: one in his hands, one on his back.',melee:'One of those at a time.'}[d.type];
    if(d.type==='bag')return b.items.some(q=>def(q).adds)?'He has a bag on already.':'';
    if(d.carry){const have=(b.items.find(q=>q.id===e.id)||{n:0}).n;if(have+(e.n||1)>d.carry)return `${d.carry} of those is all he can carry.`;}
    return this.pocketUsed(who)+sizeOf(e)>this.pocketRoom(who)+1e-6?'His pockets are full.':'';}
  give(who,e){const L=clean([e]);if(!L.length)return {ok:false,text:'There is no such thing.'};e=L[0];const why=this.cant(who,e);if(why)return {ok:false,text:why};
    const d=def(e),b=this.of(who);if(one(d)){const k=SLOTS[d.type].find(q=>!b.on[q]);b.on[k]=e;}else drop(b.items,e);this.save();return {ok:true};}
  // take something off him: a slot ('l1') or a number in his pockets
  remove(who,at,n=1e9){const b=this.of(who);if(typeof at==='string'){const e=b.on[at];if(!e)return null;delete b.on[at];if(b.hand===at)b.hand=null;if(b.last===at)b.last=null;this.save();return e;}
    const e=b.items[at];if(!e)return null;
    if(def(e).adds){const rest=total(b.items.filter(q=>q!==e));if(rest>POCKETS+1e-6)return null;}   // the bag stays on while it is needed
    const out=split(b.items,at,n);this.save();return out;}
  // --- rounds
  ammo(who,k){return k?num(this.of(who).ammo[k],AMMO[k].max):0;}
  addAmmo(who,k,n){if(!AMMO[k])return 0;const was=this.ammo(who,k),now=num(was+n,AMMO[k].max);this.of(who).ammo[k]=now;this.save();return now-was;}
  fire(who){const e=this.gun(who);if(!e||!isGun(ITEMS[e.id])||e.clip<1)return false;e.clip--;return true;}
  reload(who){const e=this.gun(who),d=e&&ITEMS[e.id];if(!isGun(d))return 0;const have=this.ammo(who,d.ammo),n=Math.min(d.single?1:d.mag-e.clip,d.mag-e.clip,have);if(n<1)return 0;e.clip+=n;this.of(who).ammo[d.ammo]=have-n;this.save();return n;}
  // --- a trunk: L = the car record ({model,trunk}) from the life sim
  trunk(car){if(!Array.isArray(car.trunk))car.trunk=[];return car.trunk;}
  trunkRoom(car){return {used:total(this.trunk(car)),max:roomOf(car.model)};}
  putIn(who,car,at,n=1e9){const b=this.of(who),src=typeof at==='string'?b.on[at]:b.items[at];if(!src)return {ok:false,text:'He is not carrying that.'};const r=this.trunkRoom(car),d=def(src);
    if(!one(d)){const fit=Math.floor((r.max-r.used+1e-6)/d.size);n=Math.min(n,src.n||1,fit);if(n<1)return {ok:false,text:'The trunk is full.'};}
    else if(r.used+d.size>r.max+1e-6)return {ok:false,text:'The trunk is full.'};
    const e=this.remove(who,at,n);if(!e)return {ok:false,text:'He needs the bag for what is in it.'};drop(this.trunk(car),e);this.save();return {ok:true,name:nameOf(e)};}
  takeOut(who,car,i,n=1e9){const L=this.trunk(car),src=L[i];if(!src)return {ok:false,text:'It is not in there.'};const d=def(src);let e={...src};if(!one(d))e.n=Math.min(n,src.n||1);
    while(this.cant(who,e)){if(one(d)||e.n<=1)return {ok:false,text:this.cant(who,e)};e.n--;}
    e=split(L,i,e.n||1);const r=this.give(who,e);if(!r.ok){drop(L,e);return r;}this.save();return {ok:true,name:nameOf(e)};}
}
// is he standing at the back of the car? c = {x,z,yaw} (its nose looks along yaw), len = its length
export function atTrunk(c,len,x,z){const dx=x-c.x,dz=z-c.z,s=Math.sin(c.yaw),k=Math.cos(c.yaw),along=dx*s+dz*k,across=dx*k-dz*s;return along<-len/2+.35&&along>-len/2-1.7&&Math.abs(across)<1.15;}
export const trunkSpot=(c,len,d=.75)=>({x:c.x-Math.sin(c.yaw)*(len/2+d),z:c.z-Math.cos(c.yaw)*(len/2+d),yaw:c.yaw});
