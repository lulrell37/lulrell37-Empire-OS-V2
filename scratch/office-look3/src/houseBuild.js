// Build mode inside a home, what he sees and touches (owner, 2026-12-22: "go into build mode and edit the houses… sims 4 build mode as the reference"). The Build
// button while he's in a home stops time, drops the walls and lets the camera go anywhere over the floor. Tools along the bottom: the hand (drag a thing, or tap it
// and tap where it goes), the catalogue, copy, sell, paint, floors, walls, rooms, doors and windows; undo and redo. What fits is outlined green; what doesn't, red,
// with why. Prices are Empire City dollars, never his real money. The sums are homeEdit.js, the home itself is homeLive.js.
import * as THREE from 'three';
import * as H from './homeEdit.js';import {SHOP,shopItem,nameOf,priceOf,RESALE} from './homeShop.js';import {withFloor,place1,drop1,dye1} from './homeLive.js';import {DYES} from './dye.js';
import {svg} from './icons.js';import {url as assetURL} from './stream.js';
const PI=Math.PI,$$=n=>'$'+Math.round(n).toLocaleString('en-US'),COST={wall:70,paint:6,floor:22};
const TOOLS=[['hand','Move','bhand'],['buy','Catalogue','bshop'],['copy','Copy','bcopy'],['sell','Sell','bsell'],['dye','Recolour','bdye'],['paint','Paint','bpaint'],['floor','Floors','bfloor'],['wall','Walls','bwall'],['room','Room','broom'],['door','Doors','bdoor']];
const WALLK=[['draw','Wall'],['half','Half wall'],['glass','Glass wall'],['rail','Railing'],['pull','Pull a side'],['gone','Take out']];
const HINT={hand:'Drag a thing to move it, or tap it. Drag the floor to look around.',buy:'Pick something, then tap where it goes.',copy:'Tap a thing to get another one like it.',sell:'Tap a thing to sell it.',dye:'Pick a colour, then tap a thing.',paint:'Pick a colour, then tap a room.',floor:'Pick a floor, then tap a room.',
  wall:'Drag along the floor to draw a wall.',half:'Drag along the floor to draw a half wall.',glass:'Drag along the floor to draw a glass wall.',rail:'Drag along the floor to draw a railing.',pull:'Drag an inside wall: the rooms on both sides follow.',gone:'Tap an inside wall to take it out.',room:'Drag a rectangle to make a room. It gets a door.',door:'Pick one, then tap a wall. Tap one already there to slide it or close it up.'};
const CSS=`
body.hbuild .hud:not(#side):not(#levels):not(#toast):not(.hbk),body.hbuild #dock,body.hbuild #bottomL,body.hbuild #callPill,body.hbuild #hhbar,body.hbuild #queue,body.hbuild #bJarvis{display:none!important}
#hbar{position:fixed;left:50%;bottom:max(10px,env(safe-area-inset-bottom));transform:translateX(-50%);z-index:26;display:none;flex-direction:column;gap:8px;width:min(860px,calc(100vw - 20px));color:#fff;font:600 13px system-ui,sans-serif;pointer-events:none}
#hbar>*{pointer-events:auto}
#hbar .row{display:flex;align-items:center;gap:4px;padding:6px;border-radius:20px;background:var(--glass2,rgba(16,20,28,.88));border:1px solid rgba(255,255,255,.12);box-shadow:0 10px 30px rgba(0,0,0,.45);overflow-x:auto;scrollbar-width:none}
#hbar .row::-webkit-scrollbar{display:none}
#hbar button{color:#fff;background:transparent;border:1px solid transparent;border-radius:14px;min-height:46px;cursor:pointer;font:inherit}
#hbar .tl{display:flex;flex-direction:column;align-items:center;justify-content:center;gap:2px;min-width:64px;flex:1 0 auto;font-size:11px;padding:5px 4px}
#hbar .tl svg{width:22px;height:22px}#hbar button.on{background:rgba(242,201,76,.2);border-color:rgba(242,201,76,.65)}#hbar button:disabled{opacity:.35}
#hbar .sep{width:1px;align-self:stretch;margin:6px 3px;background:rgba(255,255,255,.14);flex:none}
#hbar .say{align-self:center;max-width:100%;padding:8px 14px;border-radius:14px;background:rgba(14,18,25,.86);font-weight:600;text-align:center;pointer-events:none}#hbar .say.no{background:rgba(150,34,30,.92)}
#hbar .pick{padding:6px 8px;gap:6px}#hbar .chip{padding:0 14px;white-space:nowrap;border-color:rgba(255,255,255,.14);flex:none}
#hbar .sw{width:40px;min-width:40px;height:40px;min-height:40px;border-radius:50%;border:2px solid rgba(255,255,255,.35);padding:0}#hbar .sw.on{box-shadow:0 0 0 3px #f2c94c;background-clip:padding-box}
#hbar .cat{display:none;flex-direction:column;border-radius:20px;background:var(--glass2,rgba(16,20,28,.94));border:1px solid rgba(255,255,255,.12);box-shadow:0 10px 30px rgba(0,0,0,.5);max-height:min(46vh,430px)}
#hbar .tabs{display:flex;gap:4px;overflow-x:auto;padding:8px 8px 0;scrollbar-width:none;flex:none}#hbar .tabs button{padding:0 12px;min-height:40px;white-space:nowrap;flex:none}
#hbar .cat input{flex:none;width:150px;min-height:40px;border-radius:12px;border:1px solid rgba(255,255,255,.18);background:rgba(255,255,255,.08);color:#fff;padding:0 12px;font:inherit}
#hbar .grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(112px,1fr));grid-auto-rows:max-content;align-content:start;gap:8px;min-height:0;overflow:auto;padding:8px;overscroll-behavior:contain}
#hbar .it{display:flex;flex-direction:column;align-items:stretch;padding:6px;gap:4px;text-align:left;background:rgba(255,255,255,.05);border-color:rgba(255,255,255,.09)}
#hbar .it i{display:block;aspect-ratio:1;border-radius:10px;background:#dfe3e8 center/cover no-repeat}#hbar .it.dk i{background-color:#1b2029}#hbar .it b{font-size:12px;line-height:1.2;font-weight:700}#hbar .it small{color:#f2c94c;font-size:12px}#hbar .it.dear small{color:#ff9a8f}
#htop{position:fixed;left:50%;top:max(10px,env(safe-area-inset-top));transform:translateX(-50%);z-index:26;display:none;align-items:center;gap:12px;padding:6px 6px 6px 16px;border-radius:18px;background:var(--glass2,rgba(16,20,28,.88));border:1px solid rgba(242,201,76,.45);color:#fff;font:600 13.5px system-ui,sans-serif;box-shadow:0 10px 30px rgba(0,0,0,.45);white-space:nowrap;max-width:calc(100vw - 20px)}
#htop b{color:#f2c94c}#htop button{min-height:42px;padding:0 18px;border-radius:13px;font:inherit;font-weight:800;color:#1a1406;background:#f2c94c;border:0;cursor:pointer}
@media (max-width:560px){#htop .nm{display:none}#hbar .tl{min-width:56px}}`;
export class HouseBuild{
  // h: {scene,camera,canvas,planeHit(px,py,y),rayAt(px,py),cam,P,sim,home() -> the home he's in,walls (WALLS),toast,busy(),onStart(),onStop(),shade (cutaway uniforms)}
  constructor(h){this.h=h;this.on=false;this.tool='hand';this.held=null;this.wallK='draw';this.open='door';this.color=H.PAINTS[2];this.oneWall=false;this.floorK='oak';this.hue=DYES[8][0];this.fine=false;this.past=[];this.next=[];this.catId='seats';this.q='';
    const st=document.createElement('style');st.textContent=CSS;document.head.appendChild(st);const mk=(id,html)=>{const d=document.createElement('div');d.id=id;d.className='hbk';d.innerHTML=html;document.body.appendChild(d);for(const e of ['pointerdown','wheel','touchstart'])d.addEventListener(e,v=>v.stopPropagation());return d;};
    this.top=mk('htop','<span><b>Build mode</b> <span class="nm"></span> · <span class="cash"></span></span><button data-done>Done</button>');this.top.querySelector('[data-done]').onclick=()=>this.stop();
    const b=this.bar=mk('hbar','<div class="say"></div><div class="cat"><div class="tabs"></div><div class="grid"></div></div><div class="row pick"></div><div class="row tools"></div>');this.el={say:b.querySelector('.say'),cat:b.querySelector('.cat'),tabs:b.querySelector('.tabs'),grid:b.querySelector('.grid'),pick:b.querySelector('.pick'),tools:b.querySelector('.tools')};
    for(const [id,name,ic] of TOOLS){const t=document.createElement('button');t.className='tl';t.dataset.t=id;t.innerHTML=svg(ic)+'<span>'+name+'</span>';t.onclick=()=>this.use(id);this.el.tools.append(t);}
    const s=document.createElement('i');s.className='sep';this.el.tools.append(s);for(const [id,name,ic] of [['undo','Undo','bundo'],['redo','Redo','bredo']]){const t=document.createElement('button');t.className='tl';t.dataset.a=id;t.innerHTML=svg(ic)+'<span>'+name+'</span>';t.onclick=()=>this[id]();this.el.tools.append(t);}
    // the drawing on the floor: the outline of what he holds, a wall or a room being drawn, and a fill
    const L=new THREE.LineBasicMaterial({color:0x6fe08a,depthTest:false,transparent:true}),M=new THREE.MeshBasicMaterial({color:0x6fe08a,transparent:true,opacity:.22,depthTest:false,side:THREE.DoubleSide});this.line=new THREE.LineSegments(new THREE.BufferGeometry(),L);this.fillM=new THREE.Mesh(new THREE.BufferGeometry(),M);
    this.g=new THREE.Group();this.g.name='build-marks';this.g.userData.areaShared=true;this.g.add(this.fillM,this.line);this.line.renderOrder=999;this.fillM.renderOrder=998;this.line.frustumCulled=this.fillM.frustumCulled=false;this.g.visible=false;h.scene.add(this.g);
    addEventListener('keydown',e=>{if(this.on&&!/INPUT|TEXTAREA/.test(e.target&&e.target.tagName||''))this.key(e);},true);}
  get live(){const o=this.h.home();return o&&o.edits;}
  get fi(){return this.h.home().viewFloor||0;}
  get ox(){return this.h.home().ox;} get oz(){return this.h.home().oz;} get y(){return this.h.home().floors[this.fi].y;}
  get F(){const L=this.live;return {...L.plan2(this.fi)};} get list(){return this.live.pieces(this.fi);} get stairs(){return this.live.fl[this.fi].stairs;}
  me(){return this.h.sim.me;} cash(){return this.h.sim.cash(this.me());}
  // ---- in and out
  start(){if(this.on||!this.live||this.h.busy())return false;const {cam,walls,P}=this.h;this.on=true;this.was={walls:walls.mode,pitch:cam.pitch,dist:cam.dist};this.past=[];this.next=[];this.h.onStart();document.body.classList.add('hbuild');this.top.style.display=this.bar.style.display='flex';
    cam.loose=true;cam.px=P.x;cam.pz=P.z;cam.pitch=1.02;cam.dist=Math.max(13,Math.min(17,cam.max));walls.set(2,true);this.g.visible=true;this.top.querySelector('.nm').textContent=this.live.name||'';this.use('hand');return true;}
  stop(){if(!this.on)return;this.let();this.on=false;document.body.classList.remove('hbuild');this.top.style.display=this.bar.style.display='none';this.g.visible=false;const {cam,walls}=this.h;walls.set(this.was.walls,true);cam.pitch=this.was.pitch;cam.dist=this.was.dist;this.live&&this.live.save();this.h.onStop();}
  use(id){this.let();this.tool=id;this.sel=null;this.draw0=null;this.marks();for(const b of this.el.tools.querySelectorAll('[data-t]'))b.classList.toggle('on',b.dataset.t===id);this.el.cat.style.display=id==='buy'?'flex':'none';if(id==='buy')this.shop();this.options();this.say();}
  // a line over the tools: the hint, or why not
  say(why){const e=this.el.say;clearTimeout(this.sayT);e.classList.toggle('no',!!why);e.textContent=why||(this.held?`${nameOf(this.held.p.key)}: ${this.held.fresh?$$(this.held.cost)+' · tap where it goes':'drag it, or tap where it goes'}`:HINT[this.tool==='wall'&&this.wallK!=='draw'?this.wallK:this.tool]);if(why)this.sayT=setTimeout(()=>this.say(),3200);
    this.top.querySelector('.cash').textContent=$$(this.cash())+' to spend';const [u,r]=['undo','redo'].map(a=>this.el.tools.querySelector(`[data-a=${a}]`));u.disabled=!this.past.length;r.disabled=!this.next.length;}
  // the row of choices for the tool he has out
  options(){const R=this.el.pick;R.innerHTML='';const chip=(t,f,on,cls='chip')=>{const b=document.createElement('button');b.className=cls+(on?' on':'');b.innerHTML=t;b.onclick=f;R.append(b);return b;},again=f=>()=>{f();this.options();this.say();};
    if(this.held){chip(svg('rotl'),()=>this.turn(-1)).title='Turn left';chip(svg('rotr'),()=>this.turn(1)).title='Turn right';chip('✓ Place',()=>this.put());chip('✕ Cancel',()=>this.let());if(!this.held.fresh)chip('Sell '+$$(priceOf(this.held.p.key)*RESALE),()=>this.sellHeld());chip('Fine',again(()=>{this.fine=!this.fine;}),this.fine).title='Off the grid, turning 15° at a time';}
    else if(this.tool==='paint'){chip('Whole room',again(()=>this.oneWall=false),!this.oneWall);chip('One wall',again(()=>this.oneWall=true),this.oneWall);for(const c of H.PAINTS){const b=chip('',again(()=>this.color=c),this.color===c,'sw');b.style.backgroundColor=c;b.ariaLabel='Colour '+c;}}
    else if(this.tool==='dye'){chip('Its own colour',again(()=>this.hue=null),!this.hue);for(const [c,n] of DYES){const b=chip('',again(()=>this.hue=c),this.hue===c,'sw');b.style.backgroundColor=c;b.title=b.ariaLabel=n;}}
    else if(this.tool==='floor')for(const [k,n] of H.FLOORS)chip(n,again(()=>this.floorK=k),this.floorK===k);
    else if(this.tool==='wall')for(const [k,n] of WALLK)chip(n,again(()=>{this.wallK=k;}),this.wallK===k);
    else if(this.tool==='door'){for(const o of H.OPENINGS)chip(`${o.name} · ${$$(o.price)}`,again(()=>{this.open=o.kind;this.sel=null;}),this.open===o.kind);if(this.sel){chip('◀ Slide',()=>this.slide(-.25));chip('Slide ▶',()=>this.slide(.25));chip('Close it up',()=>this.closeUp());}}
    else if(this.tool==='hand')chip('Fine',again(()=>{this.fine=!this.fine;}),this.fine).title='Off the grid, turning 15° at a time';
    R.style.display=R.children.length?'flex':'none';}
  // ---- the catalogue
  shop(){const T=this.el.tabs,G=this.el.grid;if(!T.children.length){const i=document.createElement('input');i.type='search';i.placeholder='Search';i.ariaLabel='Search the catalogue';i.oninput=()=>{this.q=i.value.trim().toLowerCase();this.shop();};T.append(i);
      for(const c of SHOP){const b=document.createElement('button');b.dataset.c=c.id;b.textContent=c.icon+' '+c.name;b.onclick=()=>{this.catId=c.id;this.q=i.value='';this.shop();G.scrollTop=0;};T.append(b);}
      const all=this.all=SHOP.flatMap(c=>c.items);let n=0;for(const it of all)it.n=n++;}
    for(const b of T.querySelectorAll('[data-c]'))b.classList.toggle('on',!this.q&&b.dataset.c===this.catId);const L=this.q?this.all.filter(i=>(i.name+' '+i.key).toLowerCase().includes(this.q)||SHOP.some(c=>c.items.includes(i)&&c.name.toLowerCase().includes(this.q))):SHOP.find(c=>c.id===this.catId).items,cash=this.cash();
    const src=assetURL(SHEET.src),rows=Math.ceil(this.all.length/SHEET.cols);G.innerHTML='';for(const it of L){const b=document.createElement('button');b.className='it'+(it.price>cash?' dear':'')+(/^stNeon/.test(it.key)?' dk':'');b.dataset.key=it.key;b.innerHTML=`<i style="background-image:url('${src}');background-size:${SHEET.cols*100}% ${rows*100}%;background-position:${it.n%SHEET.cols/(SHEET.cols-1)*100}% ${Math.floor(it.n/SHEET.cols)/(rows-1)*100}%"></i><b>${it.name}</b><small>${$$(it.price)}</small>`;b.onclick=()=>this.fetch(it.key);G.append(b);}
    if(!L.length)G.innerHTML='<b style="padding:14px">Nothing by that name.</b>';}
  // a new one in his hand, in the middle of what he's looking at
  fetch(key,like){const price=priceOf(key);if(this.cash()<price)return this.say(`That's ${$$(price)}. You have ${$$(this.cash())}`);this.let();const {cam}=this.h,x=cam.px-this.ox,z=cam.pz-this.oz,h=this.h.home().floors[this.fi].h;
    const p={id:'n'+Date.now().toString(36)+(this.n=(this.n||0)+1),key,x,z,yaw:like?like.yaw:Math.round(cam.yaw/(PI/2))*(PI/2),y:H.kindOf(key)==='wall'?(like?like.y:H.hangY(key,h)):0,...(like&&like.fit?{fit:like.fit}:{}),...(like&&like.dye?{dye:like.dye}:{})};this.hold(p,{fresh:true,cost:price,turned:!!like});if(this.tool==='buy')this.el.cat.style.display='none';}
  // ---- holding a thing
  hold(p,o={}){const L=this.live,list=this.list,R=o.fresh?[]:H.riders(list,p);this.toldWhy='';this.held={p,from:o.fresh?null:p,riders:R,fresh:!!o.fresh,cost:o.cost||0,turned:!!o.turned,off:o.off||[0,0]};const q=o.fresh?this.fit(p.x,p.z):p;if(o.fresh){L.put(this.fi,q);this.held.p=q;}this.options();this.say();this.check();}
  rest(){const h=this.held,no=new Set([h.p.id,...h.riders.map(r=>r.id)]);return this.list.filter(q=>!no.has(q.id));}
  fit(x,z){const h=this.held;return H.settle(this.F,{...h.p,x,z},{grid:this.fine?.02:.25,list:this.rest(),reach:h.turned||this.fine?0:undefined});}
  move(x,z){const h=this.held,q=this.fit(x+h.off[0],z+h.off[1]);if(q.x===h.p.x&&q.z===h.p.z&&q.yaw===h.p.yaw&&q.y===h.p.y&&q.floating===h.p.floating)return;h.p=q;this.live.move(this.fi,q);this.carry();this.check();}
  carry(){const h=this.held;h.now=h.riders.map(r=>H.carry(r,h.from,h.p));for(const r of h.now)this.live.move(this.fi,r);}
  turn(k){const h=this.held;if(!h)return;if(H.kindOf(h.p.key)==='wall')return this.say('It faces out from its wall');h.turned=true;const s=this.fine?PI/12:PI/4;h.p={...h.p,yaw:Math.round((h.p.yaw+(k>0?-s:s))/s)*s};delete h.p.wall;const q=H.settle(this.F,h.p,{grid:this.fine?.02:.25,list:this.rest(),reach:0});h.p=q;this.live.move(this.fi,q);this.carry();this.check();}
  edits(){const h=this.held,b=this.live.fl[this.fi].base;let e=place1(this.live.e(this.fi),b,h.p);for(const r of h.now||[])e=place1(e,b,r);if(h.fresh&&h.p.dye)e=dye1(e,h.p.id,h.p.dye);return e;}
  check(){const h=this.held,f=h.from;h.why=f&&f.x===h.p.x&&f.z===h.p.z&&f.yaw===h.p.yaw&&f.y===h.p.y?null:H.whyNot(this.F,this.rest(),h.p,{stairs:this.stairs})||(H.solid(h.p.key)?this.live.shut(this.fi,this.edits()):null);this.marks();const w=h.why||'';if(w!==this.toldWhy){this.toldWhy=w;this.say();if(w){this.el.say.textContent=w;this.el.say.classList.add('no');}}return h.why;}
  put(){const h=this.held;if(!h)return;if(h.why)return this.say(h.why);const e=this.edits();this.held=null;if(h.fresh||h.p.x!==h.from.x||h.p.z!==h.from.z||h.p.yaw!==h.from.yaw||h.p.y!==h.from.y)this.commit(e,h.cost,h.fresh?`${nameOf(h.p.key)} · ${$$(h.cost)}`:null);this.marks();this.options();this.say();if(this.tool==='buy')this.shop(),this.el.cat.style.display='flex';}
  // let go without placing: back where it was (or back to the shop)
  let(){const h=this.held;if(!h)return;this.held=null;if(h.fresh)this.live.take(this.fi,h.p.id);else for(const p of [h.from,...h.riders])this.live.move(this.fi,p);this.marks();this.options();this.say();if(this.tool==='buy'&&this.on)this.el.cat.style.display='flex';}
  sellHeld(){const h=this.held;if(!h)return;this.let();if(!h.fresh)this.sell(h.from);}
  sell(p){const L=this.live,b=L.fl[this.fi].base,R=H.riders(this.list,p);let e=drop1(L.e(this.fi),b,p.id),got=priceOf(p.key)*RESALE;for(const r of R){e=drop1(e,b,r.id);got+=priceOf(r.key)*RESALE;}if(this.commit(e,-Math.round(got)))this.h.toast(`Sold: ${nameOf(p.key)}${R.length?' and what stood on it':''} · +${$$(got)}`,2000);this.options();this.say();}
  // ---- one change made: checked, paid for, kept for undo, saved
  commit(e,cost=0,msg){const L=this.live,fi=this.fi;if(cost>0&&this.cash()<cost){this.say(`That's ${$$(cost)}. You have ${$$(this.cash())}`);return false;}const was=L.E,E=withFloor(was,fi,{move:null,gone:null,add:null,dye:null,rooms:null,walls:null,...e});L.set(E);
    // walls: does everything still stand, and can everybody still get everywhere? If not, back to how it was
    this.past.push({E:was,cost,fi});if(this.past.length>80)this.past.shift();this.next=[];this.h.sim.pay(this.me(),-cost);L.save();if(msg)this.h.toast(msg,1800);this.marks();return true;}
  // a change to rooms or walls (o = what homeEdit gave back)
  rebuild(o,cost,msg){if(o.why){this.say(o.why);return false;}const L=this.live,fi=this.fi,e={...L.e(fi),rooms:o.rooms,walls:o.walls},F={...this.F,...o},list=this.list;
    for(const p of list){const w=H.whyNot(F,[],p,{stairs:[]});if(w&&!H.whyNot(this.F,[],p,{stairs:[]})){this.say(`${nameOf(p.key)} is in the way`);return false;}}
    const was=L.E,F0=L.plan2(fi),W0=L.home.floors[fi].nav.walk.slice(),uses=L.where(fi,list).filter(u=>!u.gone);if(cost>0&&this.cash()<cost){this.say(`That's ${$$(cost)}. You have ${$$(this.cash())}`);return false;}
    if(!this.commit(e,cost,msg))return false;const S=L.fl[fi],why=S.starts.length&&H.cutOff(S.G,F0,W0,L.plan2(fi),L.home.floors[fi].nav.walk,S.starts,uses);if(why){this.undo(true);this.next=[];this.say(why);return false;}this.say();return true;}
  undo(quiet){this.let();const s=this.past.pop();if(!s)return;const L=this.live;this.next.push({E:L.E,cost:s.cost,fi:s.fi});L.set(s.E);this.h.sim.pay(this.me(),s.cost);L.save();this.sel=null;if(this.fi!==s.fi)this.h.home().setView(s.fi);this.options();this.marks();this.say();if(quiet!==true)this.h.toast('Undone',900);}
  redo(){this.let();const s=this.next.pop();if(!s)return;const L=this.live;if(s.cost>0&&this.cash()<s.cost){this.next.push(s);return this.say(`That's ${$$(s.cost)}. You have ${$$(this.cash())}`);}this.past.push({E:L.E,cost:s.cost,fi:s.fi});L.set(s.E);this.h.sim.pay(this.me(),-s.cost);L.save();this.sel=null;this.options();this.marks();this.say();}
  // ---- what is under his finger
  at(px,py){const h=this.h.planeHit(px,py,this.y+.02);return h&&[h.x-this.ox,h.z-this.oz];}
  pick(px,py){const R=this.live.fl[this.fi].recs,ray=this.h.rayAt(px,py).clone(),o=new THREE.Vector3(),d=new THREE.Vector3(),B=new THREE.Box3(),hit=new THREE.Vector3(),C=[];
    for(const {p} of R.values()){const s=H.sizeOf(p.key,p.fit),pad=Math.max(0,.08-Math.min(s[0],s[2])/2),c=Math.cos(p.yaw),n=Math.sin(p.yaw),wx=ray.origin.x-this.ox-p.x,wz=ray.origin.z-this.oz-p.z;o.set(wx*c-wz*n,ray.origin.y-this.y-p.y,wx*n+wz*c);d.set(ray.direction.x*c-ray.direction.z*n,ray.direction.y,ray.direction.x*n+ray.direction.z*c);
      B.min.set(-s[0]/2-pad,0,-s[2]/2-pad);B.max.set(s[0]/2+pad,Math.max(.03,s[1]),s[2]/2+pad);if(new THREE.Ray(o,d).intersectBox(B,hit))C.push({p,t:hit.distanceTo(o)});}
    C.sort((a,b)=>a.t-b.t);const rc=new THREE.Raycaster(ray.origin,ray.direction);let best=null,bt=1e9;for(const c of C){if(c.t>bt)break;const ob=R.get(c.p.id).rec.o;if(!ob)continue;const h=rc.intersectObject(ob,true)[0];if(h&&h.distance<bt){bt=h.distance;best=c.p;}}
    return best||(C.length?C.reduce((a,b)=>{const v=q=>{const s=H.sizeOf(q.p.key);return s[0]*s[1]*s[2];};return v(b)<v(a)?b:a;}).p:null);}
  // ---- fingers and the mouse. down(): true = this drag is ours, not the camera's
  down(px,py){if(!this.on)return false;const q=this.at(px,py);this.moved=false;if(!q)return false;
    if(this.held){const p=this.held.p,f=H.foot(p,.25);if(!H.inside(f,...q))return false;this.held.off=[p.x-q[0],p.z-q[1]];this.drag='held';return true;}
    if(this.tool==='hand'){const p=this.pick(px,py);if(!p)return false;this.drag='maybe';this.cand={p,q};return true;}
    if(this.tool==='wall'&&this.wallK==='pull'){const t=H.tapWall(this.F,...q,.35);if(!t)return false;this.drag='pull';this.pull={...t,q,d:0};return true;}
    if(this.tool==='room'||this.tool==='wall'&&this.wallK!=='gone'){this.drag='draw';this.draw0=this.corner(...q);return true;}
    if(this.tool==='door'&&this.sel){const t=H.tapWall(this.F,...q,.5);if(t&&t.wi===this.sel.wi&&t.oi===this.sel.oi){this.drag='slide';return true;}}return false;}
  drag1(px,py){this.moved=true;const q=this.at(px,py);if(!q)return;if(this.drag==='maybe'){const c=this.cand;this.hold(c.p,{off:[c.p.x-c.q[0],c.p.z-c.q[1]]});this.drag='held';}
    if(this.drag==='held')return this.move(...q);if(this.drag==='draw'){this.draw1=this.end(...q);return this.marks();}
    if(this.drag==='pull'){const I=H.wallInfo(this.F.walls[this.pull.wi]);this.pull.d=H.snap((q[0]-this.pull.q[0])*I.nx+(q[1]-this.pull.q[1])*I.nz,.25);return this.marks();}
    if(this.drag==='slide'){const t=H.tapWall(this.F,...q,2);if(t&&t.wi===this.sel.wi)this.slide(0,t.s);}}
  up(px,py){const d=this.drag;this.drag=null;if(!this.moved)return this.tap(px,py);if(d==='held'){this.held.off=[0,0];if(!this.held.why)this.put();else this.say(this.held.why);return;}
    if(d==='draw'){const a=this.draw0,b=this.draw1;this.draw0=this.draw1=null;this.marks();if(!a||!b)return;if(this.tool==='room'){const o=H.addRoom(this.F,...a,...b);return void this.rebuild(o,o.why?0:Math.round(o.len*COST.wall)+320,o.why?null:`New room · ${$$(o.len*COST.wall+320)}`);}
      const like={half:{half:true},glass:{glass:true},rail:{rail:true}}[this.wallK]||{},o=H.addWall(this.F,a,b,like);return void this.rebuild(o,o.why?0:Math.round(o.len*COST.wall),o.why?null:`${o.len.toFixed(1)} m · ${$$(o.len*COST.wall)}`);}
    if(d==='pull'){const p=this.pull;this.pull=null;this.marks();if(p.d)this.rebuild(H.slideWall(this.F,p.wi,p.s,p.d),0);}}
  corner(x,z){let b=[H.snap(x,.25),H.snap(z,.25)];for(const W of this.F.walls){const I=H.wallInfo(W);if(Math.abs(I.ux)>.5&&Math.abs(z-I.az)<.3)b[1]=I.az;else if(Math.abs(I.uz)>.5&&Math.abs(x-I.ax)<.3)b[0]=I.ax;}return b;}
  end(x,z){const a=this.draw0,b=this.corner(x,z);if(this.tool==='room')return b;return Math.abs(b[0]-a[0])>=Math.abs(b[1]-a[1])?[b[0],a[1]]:[a[0],b[1]];}
  hover(px,py){if(!this.on||this.drag||!this.held)return;const q=this.at(px,py);if(q){this.held.off=[0,0];this.move(...q);}}
  tap(px,py){if(!this.on)return false;const q=this.at(px,py);if(this.held){if(q){this.held.off=[0,0];this.move(...q);if(!this.held.why)this.put();else this.say(this.held.why);}return true;}
    if(this.tool==='hand'||this.tool==='copy'||this.tool==='sell'||this.tool==='dye'){const p=this.pick(px,py);if(!p){if(this.tool!=='hand')this.say();return true;}if(this.tool==='hand')this.hold(p);else if(this.tool==='sell')this.sell(p);else if(this.tool==='dye'){if((p.dye||null)!==this.hue)this.commit(dye1(this.live.e(this.fi),p.id,this.hue));this.say();}else this.fetch(p.key,p);return true;}
    if(!q)return true;const F=this.F,r=H.roomAt(F,...q);
    if(this.tool==='paint'){const o=H.paintWalls(F,...q,this.color,this.oneWall),m=r?((r.x1-r.x0)+(r.z1-r.z0))*2*F.h:0,c=Math.round((this.oneWall?m/4:m)*COST.paint);this.rebuild(o,o.why?0:c,o.why?null:`Painted · ${$$(c)}`);}
    else if(this.tool==='floor'){const o=H.layFloor(F,...q,this.floorK),c=r?Math.round((r.x1-r.x0)*(r.z1-r.z0)*COST.floor):0;this.rebuild(o,o.why?0:c,o.why?null:`New floor · ${$$(c)}`);}
    else if(this.tool==='wall'&&this.wallK==='gone'){const t=H.tapWall(F,...q,.45);if(!t)this.say('Tap a wall');else this.rebuild(H.removeWall(F,t.wi,t.s),0,'Wall taken out');}
    else if(this.tool==='door'){const t=H.tapWall(F,...q,.5);if(!t){this.sel=null;this.options();this.say('Tap a wall');}else if(t.oi>=0){this.sel={wi:t.wi,oi:t.oi};this.options();this.say();}
      else{const D=H.OPENINGS.find(o=>o.kind===this.open),o=H.addOpening(F,t.wi,t.s,this.open);if(this.rebuild(o,o.why?0:D.price,o.why?null:`${D.name} · ${$$(D.price)}`)){this.sel={wi:t.wi,oi:o.oi};this.options();}}}
    this.marks();return true;}
  slide(d,to){const s=this.sel;if(!s)return;const o0=this.F.walls[s.wi].open[s.oi],n=to??o0.at+d;if(Math.abs(n-o0.at)<.05)return;const o=H.addOpening(this.F,s.wi,n,o0.kind,s.oi,o0);if(o.why)return this.say(o.why);if(this.rebuild(o,0)){this.sel={wi:s.wi,oi:o.oi};this.marks();}}
  closeUp(){const s=this.sel;if(!s)return;this.sel=null;this.rebuild(H.removeOpening(this.F,s.wi,s.oi),0,'Closed up');this.options();this.marks();}
  key(e){const k=e.key,z=e.ctrlKey||e.metaKey;let used=true;if(k==='Escape'){if(this.held)this.let();else if(this.sel){this.sel=null;this.options();this.marks();}else this.stop();}else if(z&&/^z$/i.test(k)){e.shiftKey?this.redo():this.undo();}else if(z&&/^y$/i.test(k))this.redo();else if(k===','||k==='<')this.turn(-1);else if(k==='.'||k==='>'||/^r$/i.test(k)&&!z)this.turn(1);else if((k==='Delete'||k==='Backspace')&&this.held)this.sellHeld();else if(k==='Enter'&&this.held)this.put();else used=false;if(used){e.preventDefault();e.stopImmediatePropagation();}}
  // the controller: the left stick moves the view (and whatever he holds), ✕ picks up / puts down, ○ lets go / leaves, L1 R1 turn, □ sells, △ the catalogue
  pad(b,lx,ly,dt){const {cam}=this.h;if(lx||ly){const s=cam.dist*.75*dt,c=Math.cos(cam.yaw),n=Math.sin(cam.yaw);cam.px+=(c*lx+n*ly)*s;cam.pz+=(-n*lx+c*ly)*s;this.bound();if(this.held){this.held.off=[0,0];this.move(cam.px-this.ox,cam.pz-this.oz);}}
    const r=this.h.canvas.getBoundingClientRect(),x=r.left+r.width/2,y=r.top+r.height/2;if(b==='use')this.held?this.put():this.tap(x,y);else if(b==='back'){if(this.held)this.let();else if(this.el.cat.style.display==='flex')this.use('hand');else this.stop();}else if(b==='left')this.turn(-1);else if(b==='right')this.turn(1);else if(b==='sell'){if(this.held)this.sellHeld();}else if(b==='shop')this.use('buy');}
  bound(){const {cam}=this.h,R=this.live.plan.floors[this.fi].rooms,m=3,x0=Math.min(...R.map(r=>r.x0)),x1=Math.max(...R.map(r=>r.x1)),z0=Math.min(...R.map(r=>r.z0)),z1=Math.max(...R.map(r=>r.z1));cam.px=Math.max(this.ox+x0-m,Math.min(this.ox+x1+m,cam.px));cam.pz=Math.max(this.oz+z0-m,Math.min(this.oz+z1+m,cam.pz));}
  // ---- the outlines
  marks(){const V=[],T=[],y=this.on?this.y+.03:0,ox=this.on?this.ox:0,oz=this.on?this.oz:0;let bad=false;const quad=(c,h=0)=>{const P=c.map(([x,z])=>[ox+x,y+h,oz+z]);for(let i=0;i<4;i++)V.push(...P[i],...P[(i+1)%4]);T.push(...P[0],...P[1],...P[2],...P[0],...P[2],...P[3]);},strip=(a,b,t=.07)=>{const L=Math.hypot(b[0]-a[0],b[1]-a[1])||1,nx=-(b[1]-a[1])/L*t,nz=(b[0]-a[0])/L*t;quad([[a[0]-nx,a[1]-nz],[b[0]-nx,b[1]-nz],[b[0]+nx,b[1]+nz],[a[0]+nx,a[1]+nz]]);};
    if(this.held){const p=this.held.p;bad=!!this.held.why;quad(H.corners(H.foot(p,.02)));if(p.y>.3){const C=H.corners(H.foot(p,.02)).map(([x,z])=>[ox+x,y,oz+z]);for(const c of C)V.push(...c,c[0],c[1]+p.y,c[2]);}if(H.kindOf(p.key)==='floor'){const f=H.foot(p),s=Math.sin(p.yaw),c=Math.cos(p.yaw),a=[p.x+s*(f.hz+.1),p.z+c*(f.hz+.1)],b=[p.x+s*(f.hz+.4),p.z+c*(f.hz+.4)];for(const k of [-1,1])V.push(ox+b[0],y,oz+b[1],ox+a[0]+c*.16*k,y,oz+a[1]-s*.16*k);}}   // the arrow: which way it faces
    else if(this.draw0&&this.draw1){const [a,b]=[this.draw0,this.draw1];if(this.tool==='room'){bad=Math.abs(a[0]-b[0])<1.5||Math.abs(a[1]-b[1])<1.5;quad([[a[0],a[1]],[b[0],a[1]],[b[0],b[1]],[a[0],b[1]]]);this.el.say.textContent=`${Math.abs(b[0]-a[0]).toFixed(2)} × ${Math.abs(b[1]-a[1]).toFixed(2)} m`;}else{strip(a,b);const L=Math.hypot(b[0]-a[0],b[1]-a[1]);this.el.say.textContent=`${L.toFixed(2)} m · ${$$(L*COST.wall)}`;}}
    else if(this.pull){const o=H.slideWall(this.F,this.pull.wi,this.pull.s,this.pull.d),I=H.wallInfo(this.F.walls[this.pull.wi]),J=H.joints(this.F,this.F.walls[this.pull.wi]);let i=0;while(i<J.length-2&&J[i+1]<=this.pull.s)i++;bad=!!o.why;strip(I.at(J[i],this.pull.d),I.at(J[i+1],this.pull.d));}
    else if(this.sel&&this.on){const W=this.F.walls[this.sel.wi],o=W&&(W.open||[])[this.sel.oi];if(o){const I=H.wallInfo(W),w=o.w||.9;strip(I.at(o.at-w/2),I.at(o.at+w/2),.14);}}
    for(const [m,a] of [[this.line,V],[this.fillM,T]]){m.geometry.dispose();m.geometry=new THREE.BufferGeometry();m.geometry.setAttribute('position',new THREE.Float32BufferAttribute(a,3));m.material.color.set(bad?0xff5a4d:0x6fe08a);m.visible=a.length>0;}}
}
export const SHEET={src:'assets/city/shop/home-shop.webp',cols:15}   // bake-shop.mjs;
