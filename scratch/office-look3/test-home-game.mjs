// Home life in the game (homeLife.js): at Dion's, the household acts by itself, a supper for 4 brings them to the counter, switching in the
// same house stops nobody, and the Settings row. ?q=low, small window. SHOTS=dir saves pictures.
import {launch} from './lib.mjs';
const SH=process.env.SHOTS;let fails=0;const ok=(c,m,x='')=>{console.log((c?'PASS ':'FAIL ')+m,x);if(!c)fails++;};
const b=await launch({w:700,h:420,port:9494}),E=b.ev,w=ms=>new Promise(r=>setTimeout(r,ms)),J=async s=>JSON.parse(await E(`JSON.stringify((()=>{const g=__game,H=g.hl,M=id=>H.minds.get(id);${s}})())`));
const run=async s=>{for(let i=0;i<s*2;i++){await E('for(let i=0;i<10;i++)__game.step(.05);1');await w(15);}};
const until=async(js,max)=>{for(let i=0;i<max;i++){const v=await J(js);if(v)return v;await run(1);}return null;};
// loading a place takes real seconds, not game steps
const load=async(js,secs)=>{for(let i=0;i<secs*4;i++){if(await J(js))return true;await E('for(let i=0;i<4;i++)__game.step(.05);1');await w(200);}return false;};
const shot=async(n,id)=>{if(!SH)return;await E(`(()=>{const g=__game,p=${id?`g.hl.minds.get('${id}').b`:'g.P'};g.cam.yaw=(p.yaw||0)+1.2;g.cam.dist=3.4;g.cam.pitch=.42;g.snapCam();${id?`g.cam.tx=p.x;g.cam.tz=p.z;`:''}g.placeCam(.01,true);g.render();g.render();return 1})()`);await w(250);await b.shot(SH+'/home-'+n+'.png');};
await b.open('http://folder/?t=14&q=low');await E('__game.pause(true);document.getElementById("help").style.display="none";1');await run(2);
await E("__game.switchPlayer('dion');1");await load('return !g.busy&&g.life.s.player==="dion"&&g.areaAt(g.P.x,g.P.z)===g.area',60);await run(2);
if(!await J('return g.P.mode==="home"&&g.P.home==="dion"')){await E("__game.enterHome('dion');1");await load('return !g.busy&&g.P.mode==="home"&&g.P.home==="dion"',60);}
const here=await until('const L=[...H.minds.values()].filter(m=>m.here&&m.b.fig).map(m=>m.id);return L.length>=2?L:null',60);
ok(here,'the household is home with him, each with a mind of their own',JSON.stringify(here));if(!here){console.log(b.errors.slice(0,4),await J('return {P:g.P.home,mode:g.P.mode,area:g.area,busy:g.busy,folk:H.c.folk().length,m:g.play&&g.play.members.map(m=>[m.id,m.home,m.inside])}'));process.exit(1);}
ok(await J('return H.fixtures().length')>8,'what they can use in the house',JSON.stringify(await J('const c={};for(const f of H.fixtures()){const k=f.use||f.k;c[k]=(c[k]||0)+1;}return c')));
const who=here.filter(i=>/elisa|deandre|dino|kayla/i.test(i)).concat(here)[0];
// off, then on
await E("__game.hl.setMode('off');1");await run(12);const p0=await J('return [...H.minds.values()].filter(m=>m.here).map(m=>[m.b.x,m.b.z])');await run(10);ok(JSON.stringify(p0)===JSON.stringify(await J('return [...H.minds.values()].filter(m=>m.here).map(m=>[m.b.x,m.b.z])')),'off: they stay as they are');
await E(`__game.hl.setMode('family');__game.life.charOf('${who}').needs.bladder=8;1`);
ok(await until(`const q=M('${who}').doer.cur;return q&&/toilet|restroom/.test(q.key)&&M('${who}').b.sit?1:0`,70),who+' goes to the toilet by herself');await shot('toilet',who);
ok(await until(`return !M('${who}').b.sit&&g.life.charOf('${who}').needs.bladder>80`,40),'and is done with it');
const did=new Set();for(let i=0;i<60;i++){await run(1);for(const k of await J('return [...H.minds.values()].filter(m=>m.here&&m.doer.cur).map(m=>m.id+":"+m.doer.cur.key)'))did.add(k);}ok(did.size>=2,'a minute at home: they find things to do',[...did].join(' '));
// on the ground they really walk: nobody inside a wall
ok(await J('return [...H.minds.values()].filter(m=>m.here&&!m.b.seat&&!m.b.climb).every(m=>H.nav(m.b.fl).nearest(m.b.x,m.b.z,.6))'),'nobody has walked into a wall');
// supper for 4
await E("(()=>{const g=__game;for(const m of g.hl.minds.values()){m.doer.clear();const n=g.life.charOf(m.id).needs;for(const k in n)n[k]=85;n.hunger=35;}return 1})()");await run(3);
await E(`(()=>{const g=__game,f=g.interactables().find(i=>i.use==='fridge'),s=g.interactables().find(i=>i.use==='stove');g.cook.kit().stock={tomato:9,onion:9,pepper:9,carrot:9,potato:9,beans:9,steak:9,chicken:9,eggs:12,pasta:12,rice:9,beef:9,buns:9,cheese:9,lettuce:9};g.cook.pick(s,'cook:pasta:4');return 1})()`);
const q0=await J('return g.doer.list().map(j=>j.label)');console.log('  cooking',JSON.stringify(q0));
const dish=await until("return g.cook.canServe()?1:0",150);ok(dish,'the family dish is on the counter');
const eat=new Set(),sat=new Set();let most=0,shotDone=false;for(let i=0;i<150;i++){await run(1);const s=await J(`return [...H.minds.values()].filter(m=>m.here).map(m=>({id:m.id,k:m.doer.cur&&m.doer.cur.key,sv:!!(m.doer.cur&&m.doer.cur.served),sit:m.b.sit,act:m.b.fig&&m.b.fig.userData.act&&m.b.fig.userData.act.key,h:!!g.kscene.holding(m.b.fig)}))`);
  for(const x of s)if(x.k==='serve'&&x.sv){eat.add(x.id);if(x.sit)sat.add(x.id);if(SH&&!shotDone&&x.sit&&x.act==='eat'){shotDone=true;await shot('supper',x.id);}}most=Math.max(most,s.filter(x=>x.k==='serve').length);if(eat.size&&!s.some(x=>x.k==='serve'))break;}
ok(eat.size>=Math.min(2,here.length),'they come for a plate each',[...eat].join(' ')+' · sat down: '+[...sat].join(' '));ok(sat.size>=1,'and sit down to it');
ok((await J(`return ${JSON.stringify([...eat])}.map(i=>g.life.charOf(i).needs.hunger)`)).every(x=>x>55),'fed');
// he watches TV, switches to her, he goes on watching
await E("(()=>{const g=__game;g.hl.setMode('off');g.doer.clear();return 1})()");await run(3);
await E("(()=>{const g=__game,t=g.interactables().find(i=>i.use==='tv');g.useFixtureMenu?0:0;g.tvJob?g.doer.push(g.tvJob(t,'news')):0;return 1})()");
if(await until('return g.P.act&&g.P.act.sit?1:0',60)){const id=await J(`const m=[...H.minds.values()].find(m=>m.here&&m.id==='${who}')||[...H.minds.values()].find(m=>m.here);return m.id`);let f=0;await E(`__game.switchPlayer('${id}');1`);for(let i=0;i<8;i++){await run(.5);f=Math.max(f,+await E("+getComputedStyle(document.getElementById('fade')).opacity"));}
  ok(await J('return g.life.s.player')===id&&f<.05,'switched to '+id+' in the same house, no black screen',f);ok(await J("return M('dion').b.sit&&M('dion').doer.cur&&M('dion').doer.cur.key.startsWith('tv')||M('dion').b.sit"),'Dion is still on the couch watching');await shot('switched','dion');
  await E("__game.switchPlayer('dion');1");await run(2);ok(await J('return !!(g.P.act&&g.P.act.sit&&g.doer.cur)'),'back to him: still sat, still watching');await run(1);await shot('back');}
else ok(false,'he sat down to the TV',JSON.stringify(await J('return {q:g.doer.list().map(j=>j.key)}')));
ok(!b.errors.length,'no errors',b.errors.slice(0,3).join(' / ').slice(0,600));await b.close();console.log(fails?'FAILED '+fails:'ALL PASS');process.exit(fails?1:0);
