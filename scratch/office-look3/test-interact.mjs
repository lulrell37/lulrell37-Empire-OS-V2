// node test-interact.mjs : what a tap does (owner, 2026-12-13: "I click the top of the bed, it doesn't work… the bathrooms don't
// work… the tasks stay open at the top… the residents that walk by, I can't click on them"; and the computer opens his browser).
// Checked the safe way (AGENTS.md rule 5): ?q=low, a small window, state through window.__game, a memory watchdog.
import {launch,pageUrl} from './lib.mjs';import os from 'os';
let fails=0;const ok=(c,m)=>{console.log((c?'PASS ':'FAIL ')+m);if(!c)fails++;};
const W=640,H=360;const b=await launch({w:W,h:H,port:9481});
// memory watchdog: the machine must keep at least 1.2 GB free, or the run stops before it takes the session down
const dog=setInterval(()=>{if(os.freemem()<1.2e9){console.log('FAIL memory watchdog: under 1.2 GB free, stopping');b.close();process.exit(2);}},1000);dog.unref();
const E=b.ev;const J=async js=>JSON.parse(await E(`JSON.stringify((()=>{const g=window.__game;${js}})())`));
ok(await b.open(pageUrl().replace(/\?.*$/,'')+'?q=low&t=10&capture=1'),'page loads (q=low, 640x360), no errors'+(b.errors.length?': '+b.errors.join(' | '):''));
await E('window.__game.pause(true);localStorage.clear();1');
const adv=(n,dt=.1)=>E(`(()=>{for(let i=0;i<${n};i++)window.__game.step(${dt});return 1})()`);
// screen point of a world point, through the game's own camera (after a render so the matrices are current)
const proj=`const sp=(x,y,z)=>{g.render(0);const v=new g.camera.position.constructor(x,y,z).project(g.camera);const r=g.renderer.domElement.getBoundingClientRect();return [(v.x+1)/2*r.width+r.left,(1-v.y)/2*r.height+r.top,v.z];};`;
const goHome=`g.P.home='tarell';g.setMode('home');const h=g.home;g.P.x=h.spawn.x;g.P.z=h.spawn.z;g.P.path=null;g.P.act=null;g.snapCam();`;
// the pie menu (pie.js): its choices, and a click on one by its words
const pie=`const pe=document.getElementById('pie');const pl=pe?[...pe.querySelectorAll('.pi')].map(b=>b.textContent):null;const pick=w=>{const b=[...document.querySelectorAll('#pie .pi')].find(b=>b.textContent.includes(w));if(b)b.click();return !!b;};`;
const dlg=`const d=document.getElementById('dlg');const dl=d.style.display==='block'?[...d.querySelectorAll('.opts button')].map(b=>b.textContent):null;`;

// ---- 1 the bed: the top of it, its far side, its foot all count (the bed's point used to sit past its foot corner)
for(const [name,fx,fy,fz] of [['top middle',0,1,0],['head end, on top',0,.95,-1.0],['far side',-.95,.6,0],['foot',0,.5,1.2]]){
  const r=await J(`${proj}${goHome}const B=g.home.bed.box,bx=(B[0]+B[3])/2,bz=(B[2]+B[5])/2;const bg=g.home.bed.go;const p=sp(bx+(${fx}),${fy},bz+(${fz}));g.tap(p[0],p[1]);${pie}const menu=pl;const picked=pick('Sleep');g.step(.05);const pa=g.P.path||[];const end=pa[pa.length-1];return {p,menu,picked,going:!!g.P.onArrive,end,bg}`);
  ok(r.menu&&r.menu.some(x=>/Sleep/.test(x))&&r.menu.some(x=>/nap/i.test(x))&&r.menu.some(x=>/Relax/.test(x)),`bed: a tap on its ${name} opens its pie menu (${(r.menu||[]).join(' / ')})`);
  ok(r.picked&&r.going&&r.end&&Math.hypot(r.end[0]-r.bg[0],r.end[1]-r.bg[1])<1.6,`bed: Sleep from that menu walks to the bed (screen ${r.p.map(n=>n.toFixed(0)).join(',')})`);}
{const r=await J(`${proj}${goHome}g.life.me.needs.energy=10;const B=g.home.bed.box;const p=sp((B[0]+B[3])/2,1,(B[2]+B[5])/2);g.tap(p[0],p[1]);${pie}pick('nap');for(let i=0;i<200;i++)g.step(.1);return {e:g.life.me.needs.energy,act:g.P.act}`);
  ok(r.e>=40&&r.act===null,'bed: Take a nap walks there and naps (energy '+Math.round(r.e)+')');}
{const r=await J(`${goHome}g.life.me.needs.energy=10;const bx=g.home.ox-5.6,bz=g.home.oz-3.2;g.hitThing(g.interactables().find(i=>i.k==='bed'));for(let i=0;i<300;i++)g.step(.1);return {e:g.life.me.needs.energy}`);
  ok(r.e>=90,'bed: walking there and sleeping fills energy ('+Math.round(r.e)+')');}
// a tap on the empty floor still just walks, not into the bed
{const r=await J(`${proj}${goHome}const p=sp(g.home.ox+1,0,g.home.oz+2.5);g.tap(p[0],p[1]);return {going:!!g.P.onArrive,path:!!g.P.path}`);
  ok(r.path&&!r.going,'an empty patch of floor still just walks there (nothing triggered)');}

// ---- 2 the computer opens the browser full screen: a start page and an address bar, not the Empire website
{const r=await J(`${proj}${goHome}const p=sp(g.home.ox+6.6,1.2,g.home.oz+2.5);g.tap(p[0],p[1]);${pie}window.__pcMenu=pl;pick('Browse');g.step(.05);for(let i=0;i<200&&g.P.path;i++)g.step(.1);const w=document.getElementById('webfull');
    return {shown:w.style.display,page:w.dataset.page,addr:!!w.querySelector('#wA'),tiles:w.querySelectorAll('.tiles button').length,iframe:!!w.querySelector('iframe'),full:(()=>{const b=w.getBoundingClientRect();return [b.width,b.height]})()}`);
  {const m=await J('return window.__pcMenu');ok(m&&m.some(x=>/Browse/.test(x))&&m.some(x=>/games/.test(x))&&m.some(x=>/work/.test(x)),'computer: a tap opens its pie menu ('+(m||[]).join(' / ')+')');}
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
// Sims-style (owner, 2026-12-13): a tap on the toilet or the shower uses it straight away, no menu first
for(const use of ['toilet','shower']){const r=await J(`${proj}${goHome}const t=g.amen.here('home','tarell').find(s=>s.use==='${use}');const p=sp(t.x,.9,t.z);g.tap(p[0],p[1]);${dlg}${pie}
    const pa=g.P.path||[],e=pa[pa.length-1];return {dl,pl,going:!!g.P.onArrive,d:e?Math.hypot(e[0]-t.go[0],e[1]-t.go[1]):99}`);
  ok(!r.dl&&!r.pl&&r.going&&r.d<1.6,`a tap on the ${use} heads straight there to use it: no menu, no pie (menu ${JSON.stringify(r.dl||r.pl)})`);}
// the sink has more than one use: a pie of its own uses (never the toilet or the shower)
{const r=await J(`${proj}${goHome}g.P.onArrive=null;const t=g.amen.here('home','tarell').find(s=>s.use==='sink');const p=sp(t.x,.9,t.z);g.tap(p[0],p[1]);${pie}const v={pl,going:!!g.P.onArrive};document.getElementById('pie')&&document.getElementById('pie').click();return v`);
  ok(r.pl&&r.pl.some(x=>/Wash up/.test(x))&&r.pl.some(x=>/Brush teeth/.test(x))&&!r.pl.some(x=>/toilet|shower/i.test(x))&&!r.going,'a tap on the sink opens its own pie menu ('+(r.pl||[]).join(' / ')+')');}
for(const [use,need,label] of [['toilet','bladder',null],['shower','hygiene',null],['sink','hygiene','Wash up'],['sink','hygiene','Brush teeth']]){
  const r=await J(`${goHome}g.life.me.needs.bladder=5;g.life.me.needs.hygiene=5;const t=g.amen.here('home','tarell').find(s=>s.use==='${use}');g.hitThing(t,320,180);${pie}
    ${label?`if(!pick('${label}'))return {err:'no option'};`:`if(pl)return {err:'a menu opened'};`}
    let sat=false,emote=false,inside=false,top=0;const spot=t;
    for(let i=0;i<400;i++){g.step(.1);top=Math.max(top,g.life.me.needs.${need});if(g.P.act){sat=sat||g.P.act.sit;emote=emote||!!g.P.act.emote;inside=inside||Math.hypot(g.P.x-spot.x,g.P.z-spot.z)<.9;}}
    return {v:top,sat,emote,inside,act:g.P.act,busy:false}`);
  ok(!r.err&&r.v>=(use==='sink'?18:95)&&r.act===null,`${label||use}: he walks into the bathroom and does it, ${need} goes up (${Math.round(r.v)})${r.err?' '+r.err:''}`);
  ok(use==='toilet'?r.sat&&r.inside:r.emote,`${label||use}: his character plays it (${use==='toilet'?'sits on the toilet':use==='shower'?'stands in the shower scrubbing':'washes at the sink'})`);}
// every fixture in every home and place: a route from where you come in, ending where you stand to use it
{const r=await J(`const P=g.places.places,out=[];const entry={wayne:P.wayne.inside,mansion:P.mansion.inside,chapel:P.chapel.inside,keep:P.latveria.inside,office:{x:g.office.elev.go[0],z:g.office.elev.go[1]},cave:P.cave.spawn,lab:P.lab.spawn,city:{x:25,z:-3}};
    const navOf=(s)=>s.area.startsWith('home:')?g.homes[s.area.slice(5)].nav:s.area==='office'?g.office.nav:(s.area==='cave'||s.area==='lab')?g.places.navFor(s.area):g.world.nav;
    for(const s of g.amen.spots){const n=navOf(s);let e=entry[s.area];
      // areas.js (job #428): the city is cut into walled areas, so an outdoor fixture is walked to from the entrance of the area it stands in
      if(s.area==='city'){const A=g.AREAS[g.areaAt(s.go[0],s.go[1])];if(A)e=A.entry;}if(s.area.startsWith('home:')){const hm=g.homes[s.area.slice(5)];e=hm.spawn;}
      const pa=g.routeTo(n,e.x,e.z,s);const end=pa&&pa[pa.length-1];out.push({a:s.area,u:s.use,ok:!!pa&&Math.hypot(end[0]-s.go[0],end[1]-s.go[1])<.8,via:!!s.via});}return out`);
  const bad=r.filter(x=>!x.ok);ok(!bad.length,`every fixture (${r.length}) has a walking route${bad.length?': none for '+bad.map(x=>x.a+' '+x.u).join(', '):''}`);
  ok(r.filter(x=>['toilet','shower','sink'].includes(x.u)).every(x=>x.via),'every bathroom fixture knows its room\'s doorway');
  const homes=[...new Set(r.filter(x=>x.a.startsWith('home:')&&x.u==='shower'&&x.ok).map(x=>x.a))];ok(homes.length>=2,'both homes (his, Dion\'s) have a shower he can get to: '+homes.join(', '));}
// a real walk in an estate (Wayne Manor's bathroom, on the city's 2 m grid) ends at the toilet and uses it
{const r=await J(`g.setMode('city');const P0=g.places.places.wayne.inside;g.P.x=P0.x;g.P.z=P0.z;g.P.path=null;g.P.act=null;g.snapCam();g.life.me.needs.bladder=5;const t=g.amen.spots.find(s=>s.area==='wayne'&&s.use==='toilet');
    const went=g.walkToFixture(t);let top=0;for(let i=0;i<900;i++){g.step(.1);top=Math.max(top,g.life.me.needs.bladder);}return {went,top}`);
  ok(r.went&&r.top>=95,'Wayne Manor: walks into the bathroom and uses the toilet (bladder '+Math.round(r.top)+')');}
// the walk from the front door into his bathroom (it was sealed: 1 m nav cells and a 1.1 m doorway)
{const r=await J(`${goHome}const hh=g.home,t=g.amen.here('home','tarell').find(s=>s.use==='toilet');const pa=hh.nav.path(hh.spawn.x,hh.spawn.z,t.go[0],t.go[1]);return {pa:!!pa}`);
  ok(r.pa,'his home: there is a path from the front door into the bathroom');}

// ---- 4 the task list collapses and stays collapsed
{const r=await J(`const u=g.ui;u.api.linked=true;Object.defineProperty(u.api,'linked',{value:true,configurable:true});u.tasks=[{sync_id:'a',title:'Call the bank'},{sync_id:'b',title:'Gym'}];u.opts.tasksWidget=true;u.renderTasks();
    const w=document.getElementById('tasksW');const open1=w.querySelectorAll('.t').length;w.querySelector('.th').click();const shut=w.querySelectorAll('.t').length;const saved=JSON.parse(localStorage.getItem('empire-ui')).tasksCollapsed;
    u.opts=JSON.parse(localStorage.getItem('empire-ui'));u.renderTasks();const after=w.querySelectorAll('.t').length;const hdr=w.querySelector('.th').textContent;w.querySelector('.th').click();const open2=w.querySelectorAll('.t').length;
    return {open1,shut,saved,after,hdr,open2,tapDone:u.tasks.length}`);
  ok(r.open1===2&&r.shut===0,'tapping the TASKS header folds the list away');ok(r.saved===true&&r.after===0&&/2 open/.test(r.hdr),'folded stays folded after a reload (kept in this browser), the header still says how many are open');
  ok(r.open2===2&&r.tapDone===2,'tapping it again opens it; folding never completes a task');}

// ---- 5 people on the street: photo residents and the crowd open the talk / social menu from a tap anywhere on them
{await J(`g.setMode('city');g.P.x=25;g.P.z=-3;g.P.path=null;g.P.act=null;g.snapCam();return 1`);await adv(5);
  const r=await J(`${proj}${dlg}const L=(g.residents&&g.residents.list)||[];return L.map(p=>({id:p.id,name:p.name,x:p.x,z:p.z,y:p.y,body:!!p.body}))`);
  ok(r.length===5,'the five photo residents are in the city ('+r.map(p=>p.name).join(', ')+')');
  for(const p of r.slice(0,5)){const q=await J(`${proj}document.getElementById('dlg').style.display='none';const p=g.residents.list.find(x=>x.id==='${p.id}');p.path=null;p.wait=99;
      g.P.x=p.x+3;g.P.z=p.z+3;g.P.path=null;g.snapCam();g.cam.dist=10;for(let i=0;i<3;i++)g.step(.05);const s=sp(p.x,p.y+1.4,p.z);if(s[2]>1||s[0]<0||s[0]>${W}||s[1]<0||s[1]>${H})return {off:true};
      g.tap(s[0],s[1]);for(let i=0;i<80;i++)g.step(.1);${dlg}return {dl,who:document.querySelector('#dlg .who')&&document.querySelector('#dlg .who').textContent}`);
    ok(!q.off&&q.dl&&q.dl.some(x=>/Social/.test(x))&&q.who&&q.who.includes(p.name),`resident ${p.name}: a tap on the chest walks over and opens the talk / 💬 Social menu${q.off?' (off screen)':''}`);}
  const c=await J(`${proj}document.getElementById('dlg').style.display='none';const n=g.crowd.list.find(n=>!n.stay);n.path=null;n.wait=99;g.P.x=n.x+3;g.P.z=n.z+3;g.P.path=null;g.snapCam();g.cam.dist=10;for(let i=0;i<3;i++)g.step(.05);
    const s=sp(n.x,1.65,n.z);g.tap(s[0],s[1]);for(let i=0;i<80;i++)g.step(.1);${dlg}return {dl,name:n.name,who:document.querySelector('#dlg .who')&&document.querySelector('#dlg .who').textContent}`);
  ok(c.dl&&c.dl.some(x=>/Social/.test(x))&&c.who.includes(c.name),'a crowd person: a tap on the head opens the talk menu');}
// (areas.js, job #428) a resident walking in another area isn't drawn, so a tap can't reach them: he stands in the city by the border,
// the resident is just over it in the suburbs; the same resident back in the city is picked
{const r=await J(`${proj}document.getElementById('dlg').style.display='none';const p=g.residents.list[0];const keep=[p.x,p.z,p.path,p.wait];p.path=null;p.wait=99;
    const shot=(rx,rz)=>{p.x=rx;p.z=rz;g.P.x=0;g.P.z=92;g.P.path=null;g.snapCam();g.cam.dist=12;for(let i=0;i<3;i++)g.step(.05);const s=sp(p.x,(p.y||0)+1.2,p.z);if(s[2]>1)return 'off';const w=g.pickWalker(g.rayAt(s[0],s[1]));return w&&w.p===p?'picked':'not'};
    const over=shot(0,104),back=shot(0,96);p.x=keep[0];p.z=keep[1];p.path=keep[2];p.wait=keep[3];return {over,back,area:g.area}`);
  ok(r.over==='not'&&r.back==='picked','a resident over the border in another area can\'t be tapped ('+r.over+'), one in his area can ('+r.back+', area '+r.area+')');}
// the bathroom menu lists only that room's fixtures (never a kitchen or another room's)
{const r=await J(`const bad=[];for(const s of g.amen.spots){const m=g.menuFor(s,g.amen.spots);for(const o of m)if(o.area!==s.area||o.via!==s.via)bad.push(s.area+' '+s.use+'->'+o.use);}return bad`);
  ok(!r.length,'every tap menu offers only fixtures of the same room'+(r.length?': '+r.join(', '):''));}
// the other playable character: a tap on his head talks to him (it used to need the floor under his feet)
{const r=await J(`${proj}document.getElementById('dlg').style.display='none';g.setMode('city');g.P.x=60;g.P.z=152;g.P.path=null;g.snapCam();g.cam.dist=10;for(let i=0;i<3;i++)g.step(.05);
    const id=g.life.s.player==='tarell'?'dion':'tarell',pos=g.life.s.chars[id].pos||{x:64,z:158.6};const vis=g.figs[id].visible;const s=sp(pos.x,1.75+g.yFor('city',pos.x,pos.z),pos.z);g.tap(s[0],s[1]);
    const pa=g.P.path||[],e=pa[pa.length-1];return {vis,going:!!g.P.onArrive,d:e?Math.hypot(e[0]-pos.x,e[1]-pos.z):99}`);
  ok(!r.vis||(r.going&&r.d<2.5),'the other playable character: a tap on his head walks over to talk'+(r.vis?'':' (not in view here, skipped)'));}
// city fixtures in estates don't steal a far-away tap
// (areas.js, job #428: outdoors the list holds only the area he is in) estate rooms are in the list inside their estate's area, never from downtown
{const r=await J(`g.setMode('city');const P0=g.places.places.wayne.inside;g.P.x=P0.x;g.P.z=P0.z;g.P.path=null;g.step(.1);const inW=g.interactables().filter(i=>i.area==='wayne').length;
    g.P.x=25;g.P.z=-3;g.P.path=null;g.step(.1);const down=g.interactables().filter(i=>i.area&&i.area!=='city').length;return {inW,down,area:g.area}`);
  ok(r.inW>0&&r.down===0,'estate rooms: in the list inside Wayne Manor ('+r.inW+'), none from downtown ('+r.down+', area '+r.area+')');}
ok(!b.errors.length,'no page errors'+(b.errors.length?': '+b.errors.slice(0,3).join(' | '):''));
b.close();clearInterval(dog);console.log(fails?`${fails} FAILED`:'ALL PASS');process.exit(fails?1:0);
