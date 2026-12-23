import fs from 'fs';
// node test-interact.mjs : what a tap does (owner, 2026-12-13: "I click the top of the bed, it doesn't work… the bathrooms don't
// work… the tasks stay open at the top… the residents that walk by, I can't click on them"; and the computer opens his browser).
// Checked the safe way (AGENTS.md rule 5): ?q=low, a small window, state through window.__game, a memory watchdog.
import {launch,pageUrl} from './lib.mjs';import os from 'os';
let fails=0;const ok=(c,m)=>{console.log((c?'PASS ':'FAIL ')+m);if(!c)fails++;};
const W=640,H=360;const b=await launch({w:W,h:H,port:9481});
// memory watchdog: the machine must keep at least 1.2 GB free, or the run stops before it takes the session down
const availMB=()=>{try{const m=/MemAvailable:\s+(\d+)/.exec(fs.readFileSync('/proc/meminfo','utf8'));return m?+m[1]/1024:os.freemem()/1048576;}catch(e){return os.freemem()/1048576;}};   // available, not just free
const dog=setInterval(()=>{if(availMB()<(+process.env.LOOK3_GUARD_MB||1000)){console.log('FAIL memory watchdog: too little memory available, stopping');b.close();process.exit(2);}},1000);dog.unref();
const E=b.ev;const J=async js=>JSON.parse(await E(`JSON.stringify((()=>{const g=window.__game;${js}})())`));
ok(await b.open(pageUrl().replace(/\?.*$/,'')+'?q=low&t=10&capture=1'),'page loads (q=low, 640x360), no errors'+(b.errors.length?': '+b.errors.join(' | '):''));
await E('window.__game.pause(true);localStorage.clear();1');
const adv=(n,dt=.1)=>E(`(()=>{for(let i=0;i<${n};i++)window.__game.step(${dt});return 1})()`);
// screen point of a world point, through the game's own camera (after a render so the matrices are current)
const proj=`const sp=(x,y,z)=>{g.render(0);const v=new g.camera.position.constructor(x,y,z).project(g.camera);const r=g.renderer.domElement.getBoundingClientRect();return [(v.x+1)/2*r.width+r.left,(1-v.y)/2*r.height+r.top,v.z];};`;
// his home is the two-floor penthouse (2026-12-17): goHome(f) puts him on floor f by its stairs (the spawn on the main floor); FY = that floor's height
// (what he was told before is dropped first: a new pick joins the queue behind it since 2026-12-21, doing.js)
const goHome=(f=0)=>`if(g.pie.open)g.pie.close();g.doer.clear();for(let i=0;i<40&&g.doer.cur;i++)g.step(.1);g.P.home='tarell';const h=g.homes.tarell;h.setFloor(${f});g.setMode('home');const st=h.stairPoints().find(s=>s.floor===${f});const at=${f}===0?[h.spawn.x,h.spawn.z]:st.go;g.P.x=at[0];g.P.z=at[1];g.P.path=null;g.P.act=null;g.snapCam();const FY=h.floorY;`;
const dlg=`const d=document.getElementById('dlg');const dl=d.style.display==='block'?[...d.querySelectorAll('.opts button')].map(b=>b.textContent):null;`;

// PART=1 (his home, fixtures, phone) or PART=2 (people) or PART=3 (areas, menus) runs a third in its own browser: both in one run outgrow this machine
const PART=process.env.PART||'';
if(!PART||PART==='1'){
// ---- 1 the bed: the top of it, its far side, its foot all count (the bed's point used to sit past its foot corner)
for(const [name,fx,fy,fz] of [['top middle',0,1,0],['head end, on top',0,.95,-1.0],['far side',-.95,.6,0],['foot',0,.5,1.2]]){
  const r=await J(`${proj}${goHome(1)}const B=g.home.bed.box,bx=(B[0]+B[3])/2,bz=(B[2]+B[5])/2;const bg=g.home.bed.go;const p=sp(bx+(${fx}),FY+(${fy}),bz+(${fz}));g.tap(p[0],p[1]);const L=g.pie.open?g.pie.labels():[];g.pie.pick('sleep');const pa=g.P.path||[];const end=pa[pa.length-1];return {p,L,going:!!g.P.onArrive,end,bg}`);
  // 2026-12-13: the bed has several things to do, so a tap opens its pie menu (Sleep, Nap, Relax); picking one walks there
  ok(r.L.length===3&&r.going&&r.end&&Math.hypot(r.end[0]-r.bg[0],r.end[1]-r.bg[1])<1.6,`bed: a tap on its ${name} opens its pie menu (${r.L.join(' / ')}) and Sleep walks to the bed (screen ${r.p.map(n=>n.toFixed(0)).join(',')})`);}
{const r=await J(`${goHome(1)}g.life.me.needs.energy=10;const bx=g.home.ox-5.6,bz=g.home.oz-3.2;g.hitThing(g.interactables().find(i=>i.k==='bed'));g.pie.pick('sleep');for(let i=0;i<300;i++)g.step(.1);return {e:g.life.me.needs.energy}`);
  ok(r.e>=90,'bed: walking there and sleeping fills energy ('+Math.round(r.e)+')');}
// a tap on the empty floor still just walks, not into the bed
{const r=await J(`${proj}${goHome()}const p=sp(g.home.ox+1,FY,g.home.oz+8);g.tap(p[0],p[1]);return {going:!!g.P.onArrive,path:!!g.P.path}`);
  ok(r.path&&!r.going,'an empty patch of floor still just walks there (nothing triggered)');}

// ---- 2 the computer opens the browser full screen: a start page and an address bar, not the Empire website
{const r=await J(`${proj}${goHome()}const B=g.home.pc.box,p=sp((B[0]+B[3])/2,FY+.9,(B[2]+B[5])/2);g.tap(p[0],p[1]);window.__pcMenu=g.pie.open?g.pie.labels():null;g.pie.pick('pcweb');for(let i=0;i<200&&g.P.path;i++)g.step(.1);const w=document.getElementById('webfull');
    return {shown:w.style.display,page:w.dataset.page,addr:!!w.querySelector('#wA'),tiles:w.querySelectorAll('.tiles button').length,iframe:!!w.querySelector('iframe'),full:(()=>{const b=w.getBoundingClientRect();return [b.width,b.height]})()}`);
  {const m=await J('return window.__pcMenu');ok(m&&m.some(x=>/Browse/.test(x))&&m.some(x=>/games/.test(x))&&m.some(x=>/work/i.test(x)),'computer: a tap opens its pie menu ('+(m||[]).join(' / ')+')');}
  ok(r.shown==='flex'&&r.page==='start'&&r.addr&&r.tiles>=3&&!r.iframe,`computer (Browse the web from its menu) opens the browser's start page with an address bar (${r.tiles} bookmarks), no site loaded`);
  ok(r.full[0]===W&&r.full[1]===H,'the browser covers the whole screen ('+r.full.join('x')+')');}
{const r=await J(`const w=document.getElementById('webfull');const a=w.querySelector('#wA');a.value='wikipedia.org';w.querySelector('#wG').click();const f=w.querySelector('iframe');const page=w.dataset.page;
    const still=w.querySelector('#wA')&&w.querySelector('#wA').value;w.querySelector('#wH').click();const back=w.dataset.page;
    w.querySelector('#wA').value='best pizza near me';w.querySelector('#wG').click();const srch=w.dataset.page;w.querySelector('#wX').click();return {page,f:!!f&&f.src,still,back,srch,closed:w.style.display}`);
  ok(r.page==='https://wikipedia.org'&&r.f==='https://wikipedia.org/'&&r.still==='https://wikipedia.org','typing an address and Go opens that page, the address bar stays on top');
  ok(r.back==='start','⌂ goes back to the start page');
  ok(/^https:\/\/www\.google\.com\/search\?q=best%20pizza/.test(r.srch),'words that aren\'t an address become a search');
  ok(r.closed==='none','✕ closes the browser');}
{const r=await J(`g.ui.openPhone('web');const w=document.getElementById('webfull');const v={shown:w.style.display,page:w.dataset.page,phone:document.getElementById('phone').style.display};g.ui.closeWeb();return v`);
  ok(r.shown==='flex'&&r.page==='start'&&r.phone==='none','the phone\'s Browser app opens the same full-screen browser');}
{const r=await J(`g.ui.app_site();const w=document.getElementById('webfull');const v={page:w.dataset.page};g.ui.closeWeb();return v`);
  ok(/tarellbempire\.com/.test(r.page),'the Tarell B. app still opens the website');}

// ---- 3 bathrooms: tap the toilet / shower, pick it, he walks in, plays it, the need goes up. Every bathroom.
{const r=await J(`${proj}${goHome()}const t=g.amen.here('home','tarell').find(s=>s.use==='toilet');const p=sp(t.x,FY+.9,t.z);g.tap(p[0],p[1]);${dlg}const pa=g.P.path||[],end=pa[pa.length-1];return {dl,pie:g.pie.open,going:!!g.P.onArrive,end,go:t.go}`);
  // 2026-12-13 ("tapping the toilet uses the toilet… with no menu"): no menu, he heads straight there
  ok(!r.dl&&!r.pie&&r.going&&r.end&&Math.hypot(r.end[0]-r.go[0],r.end[1]-r.go[1])<.8,'a tap on the toilet (its tank, up top) walks straight there to use it, no menu');}
{const r=await J(`${proj}${goHome(1)}const t=g.amen.here('home','tarell').find(s=>s.use==='shower');const p=sp(t.x,FY+1.2,t.z);g.tap(p[0],p[1]);${dlg}return {dl,pie:g.pie.open,going:!!g.P.onArrive}`);
  ok(!r.dl&&!r.pie&&r.going,'a tap on the shower walks straight there to shower, no menu');}
for(const [use,need,label] of [['toilet','bladder','Use the toilet'],['shower','hygiene','Take a shower'],['sink','hygiene','Wash up']]){
  const r=await J(`${goHome(use==='shower'?1:0)}g.life.me.needs.bladder=5;g.life.me.needs.hygiene=5;const t=g.amen.here('home','tarell').find(s=>s.use==='${use}');g.hitThing(t);if(g.pie.open&&!g.pie.pick('wash'))return {err:'no option'};
    let sat=false,emote=false,inside=false,top=0;const spot=g.amen.here('home','tarell').find(s=>s.use==='${use}');
    for(let i=0;i<400;i++){g.step(.1);top=Math.max(top,g.life.me.needs.${need});if(g.P.act){sat=sat||g.P.act.sit;emote=emote||!!g.P.act.emote||!!g.figs[g.life.s.player].userData.act;inside=inside||Math.hypot(g.P.x-spot.x,g.P.z-spot.z)<.9;}}
    return {v:top,sat,emote,inside,act:g.P.act,busy:false}`);
  ok(!r.err&&r.v>=(use==='sink'?18:95)&&r.act===null,`${label||use}: he walks into the bathroom and does it, ${need} goes up (${Math.round(r.v)})${r.err?' '+r.err:''}`);
  ok(use==='toilet'?r.sat&&r.inside:r.emote,`${label||use}: his character plays it (${use==='toilet'?'sits on the toilet':use==='shower'?'stands in the shower scrubbing':'washes at the sink'})`);}
// every fixture in every home and place: a route from where you come in, ending where you stand to use it
{const r=await J(`const P=g.places.places,out=[];const entry={wayne:P.wayne.inside,chapel:P.chapel.inside,keep:P.latveria.inside,office:{x:g.office.elev.go[0],z:g.office.elev.go[1]},cave:P.cave.spawn,city:{x:25,z:-9}};
    const navOf=(s)=>s.area.startsWith('home:')?(g.homes[s.area.slice(5)].floors&&s.floor!=null?g.homes[s.area.slice(5)].floors[s.floor].nav:g.homes[s.area.slice(5)].nav):s.area==='office'?g.office.nav:s.area==='cave'?g.places.navFor(s.area):g.world.nav;
    g.homes.mansion.secret.toggle(true,1e9);   // the bookcase open, or the elevator behind it can't be walked to (test-steph-game.mjs)
    for(const s of g.amen.spots){const n=navOf(s);let e=entry[s.area];
      // areas.js (job #428): the city is cut into walled areas, so an outdoor fixture is walked to from the entrance of the area it stands in
      if(s.area==='city'){const A=g.AREAS[g.areaAt(s.go[0],s.go[1])];if(A)e=A.entry;}if(s.area.startsWith('home:')){const hm=g.homes[s.area.slice(5)];e=hm.spawn;if(hm.floors&&s.floor){const st=hm.stairPoints().find(q=>q.floor===s.floor);e={x:st.go[0],z:st.go[1]};}}
      const pa=g.routeTo(n,e.x,e.z,s);const end=pa&&pa[pa.length-1];out.push({a:s.area,u:s.use,n:s.name,f:s.floor,ok:!!pa&&Math.hypot(end[0]-s.go[0],end[1]-s.go[1])<.8,via:!!s.via});}return out`);
  const g_fine=['home:dion','home:mansion','home:lab'];   // planned rooms on a 0.25 m grid: the doorways are in the grid itself
  const bad=r.filter(x=>!x.ok);ok(!bad.length,`every fixture (${r.length}) has a walking route${bad.length?': none for '+bad.map(x=>x.a+' '+x.u).join(', '):''}`);
  ok(r.filter(x=>['toilet','shower','sink'].includes(x.u)&&!/Kitchen/.test(x.n)&&!g_fine.includes(x.a)).every(x=>x.via),'every bathroom fixture on a coarse walking grid knows its room\'s doorway');
  const homes=[...new Set(r.filter(x=>x.a.startsWith('home:')&&x.u==='shower'&&x.ok).map(x=>x.a))];ok(homes.length>=2,'both homes (his, Dion\'s) have a shower he can get to: '+homes.join(', '));}
// a real walk in an estate (Wayne Manor's bathroom, on the city's 2 m grid) ends at the toilet and uses it
{const r=await J(`g.setMode('city');const P0=g.places.places.wayne.inside;g.P.x=P0.x;g.P.z=P0.z;g.P.path=null;g.P.act=null;g.snapCam();g.life.me.needs.bladder=5;const t=g.amen.spots.find(s=>s.area==='wayne'&&s.use==='toilet');
    const went=g.walkToFixture(t);let top=0;for(let i=0;i<900;i++){g.step(.1);top=Math.max(top,g.life.me.needs.bladder);}return {went,top}`);
  ok(r.went&&r.top>=95,'Wayne Manor: walks into the bathroom and uses the toilet (bladder '+Math.round(r.top)+')');}
// the walk from the front door into his bathroom (it was sealed: 1 m nav cells and a 1.1 m doorway)
{const r=await J(`${goHome()}const hh=g.home,t=g.amen.here('home','tarell').find(s=>s.use==='toilet');const pa=hh.nav.path(hh.spawn.x,hh.spawn.z,t.go[0],t.go[1]);return {pa:!!pa}`);
  ok(r.pa,'his home: there is a path from the front door into the bathroom');}

// ---- 4 the task list is a widget on the phone's home screen, never on the game screen (owner, 2026-12-13: "it's supposed
// to be a widget on the phone, not a widget on the screen"); tapping a task there completes it, the ＋ opens Tasks
{const r=await J(`const u=g.ui;Object.defineProperty(u.api,'linked',{value:true,configurable:true});u.tasks=[{sync_id:'a',title:'Call the bank'},{sync_id:'b',title:'Gym'}];u.tasksLoaded=true;
    u.openPhone('home');const w=document.querySelector('#phone #wTasks');const rows=w?w.querySelectorAll('[data-tid]').length:0;const onScreen=!!document.getElementById('tasksW');
    w.querySelector('[data-wopen]').click();const app=u.app;u.closePhone();return {rows,onScreen,app,txt:w.textContent}`);
  ok(!r.onScreen,'no task list on the game screen');ok(r.rows===2&&/2 open/.test(r.txt),'the phone\'s home screen has the tasks widget with every open task on it');
  ok(r.app==='tasks','the widget\'s ＋ opens the Tasks app');}

}
if(!PART||PART==='2'){
// ---- 5 people on the street: photo residents and the crowd open the talk / social menu from a tap anywhere on them
{await J(`g.setMode('city');g.P.x=25;g.P.z=-3;g.P.path=null;g.P.act=null;g.snapCam();return 1`);await adv(5);
  const r=await J(`${proj}${dlg}const L=(g.residents&&g.residents.list)||[];return L.map(p=>({id:p.id,name:p.name,x:p.x,z:p.z,y:p.y,body:!!p.body}))`);
  ok(r.length===5,'the five photo residents are in the city ('+r.map(p=>p.name).join(', ')+')');
  for(const p of r.slice(0,5)){const q=await J(`${proj}document.getElementById('dlg').style.display='none';const p=g.residents.list.find(x=>x.id==='${p.id}');p.path=null;p.wait=99;
      g.P.x=p.x+3;g.P.z=p.z+3;g.P.path=null;g.snapCam();g.cam.dist=10;for(let i=0;i<3;i++)g.step(.05);const s=sp(p.x,p.y+1.4,p.z);if(s[2]>1||s[0]<0||s[0]>${W}||s[1]<0||s[1]>${H})return {off:true};
      g.tap(s[0],s[1]);for(let i=0;i<80;i++)g.step(.1);${dlg}return {dl,who:document.querySelector('#dlg .who')&&document.querySelector('#dlg .who').textContent}`);
    ok(!q.off&&q.dl&&q.dl.some(x=>/Social/.test(x))&&q.who&&q.who.includes(p.name),`resident ${p.name}: a tap on the chest walks over and opens the talk / 💬 Social menu${q.off?' (off screen)':''}`);}
  const c=await J(`${proj}document.getElementById('dlg').style.display='none';const near=(n,o)=>o!==n&&Math.hypot(o.x-n.x,o.z-n.z)<6,n=g.crowd.list.find(n=>!n.stay&&!g.crowd.list.some(o=>near(n,o))&&!g.residents.list.some(o=>near(n,o)))||g.crowd.list.find(n=>!n.stay);n.path=null;n.wait=99;g.P.x=n.x+3;g.P.z=n.z+3;g.P.path=null;g.snapCam();g.cam.dist=10;for(let i=0;i<3;i++)g.step(.05);
    const s=sp(n.x,1.65,n.z);g.tap(s[0],s[1]);for(let i=0;i<80;i++)g.step(.1);${dlg}return {dl,name:n.name,who:document.querySelector('#dlg .who')&&document.querySelector('#dlg .who').textContent}`);
  ok(c.dl&&c.dl.some(x=>/Social/.test(x))&&c.who.includes(c.name),'a crowd person: a tap on the head opens the talk menu');}
}
if(!PART||PART==='3'){
// (areas.js, job #428) a resident walking in another area isn't drawn, so a tap can't reach them: he stands in the city by the border,
// the resident is just over it in the suburbs; the same resident back in the city is picked
{const r=await J(`${proj}document.getElementById('dlg').style.display='none';const p=g.residents.list[0];const keep=[p.x,p.z,p.path,p.wait];p.path=null;p.wait=99;
    const shot=(rx,rz)=>{p.x=rx;p.z=rz;g.P.x=0;g.P.z=92;g.P.path=null;g.snapCam();g.cam.yaw=Math.PI;g.cam.pitch=.6;g.cam.dist=12;for(let i=0;i<3;i++)g.step(.05);const s=sp(p.x,(p.y||0)+1.2,p.z);if(s[2]>1)return 'off';const w=g.pickWalker(g.rayAt(s[0],s[1]));return w&&w.p===p?'picked':'not'};
    const over=shot(0,104),back=shot(0,96);p.x=keep[0];p.z=keep[1];p.path=keep[2];p.wait=keep[3];return {over,back,area:g.area}`);
  ok(r.over==='not'&&r.back==='picked','a resident over the border in another area can\'t be tapped ('+r.over+'), one in his area can ('+r.back+', area '+r.area+')');}
// the bathroom menu lists only that room's fixtures (never a kitchen or another room's)
{const r=await J(`const bad=[];for(const s of g.amen.spots){const m=g.menuFor(s,g.amen.spots);for(const o of m)if(o.area!==s.area||o.via!==s.via)bad.push(s.area+' '+s.use+'->'+o.use);}return bad`);
  ok(!r.length,'every tap menu offers only fixtures of the same room'+(r.length?': '+r.join(', '):''));}
// the other playable character: a tap on his head talks to him (it used to need the floor under his feet)
{const r=await J(`${proj}document.getElementById('dlg').style.display='none';g.setMode('city');g.P.x=60;g.P.z=152;g.P.path=null;g.snapCam();g.cam.yaw=Math.PI;g.cam.pitch=.6;g.cam.dist=10;for(let i=0;i<3;i++)g.step(.05);
    const id=g.life.s.player==='tarell'?'dion':'tarell',pos=g.life.s.chars[id].pos||{x:64,z:158.6};const vis=g.figs[id].visible;const s=sp(pos.x,1.75+g.yFor('city',pos.x,pos.z),pos.z);g.tap(s[0],s[1]);
    const pa=g.P.path||[],e=pa[pa.length-1];return {vis,going:!!g.P.onArrive,d:e?Math.hypot(e[0]-pos.x,e[1]-pos.z):99}`);
  ok(!r.vis||(r.going&&r.d<2.5),'the other playable character: a tap on his head walks over to talk'+(r.vis?'':' (not in view here, skipped)'));}
// city fixtures in estates don't steal a far-away tap
// (areas.js, job #428: outdoors the list holds only the area he is in) estate rooms are in the list inside their estate's area, never from downtown
{const r=await J(`g.setMode('city');const P0=g.places.places.wayne.inside;g.P.x=P0.x;g.P.z=P0.z;g.P.path=null;g.step(.1);const inW=g.interactables().filter(i=>i.area==='wayne').length;
    g.P.x=25;g.P.z=-3;g.P.path=null;g.step(.1);const down=g.interactables().filter(i=>i.area&&i.area!=='city').length;return {inW,down,area:g.area}`);
  ok(r.inW>0&&r.down===0,'estate rooms: in the list inside Wayne Manor ('+r.inW+'), none from downtown ('+r.down+', area '+r.area+')');}
}
ok(!b.errors.length,'no page errors'+(b.errors.length?': '+b.errors.slice(0,3).join(' | '):''));
b.close();clearInterval(dog);console.log(fails?`${fails} FAILED`:'ALL PASS');process.exit(fails?1:0);
