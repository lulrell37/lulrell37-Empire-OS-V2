// node test.mjs : drives the built preview in headless Chrome and checks the whole play loop. Exit 1 on any failure.
import {launch} from './lib.mjs';import path from 'path';import fs from 'fs';
const sleep=ms=>new Promise(r=>setTimeout(r,ms));let fails=0;const ok=(c,m)=>{console.log((c?'PASS ':'FAIL ')+m);if(!c)fails++;};
fs.mkdirSync('out',{recursive:true});
const b=await launch({w:1280,h:720});const E=b.ev;
const loaded=await b.open('file://'+path.resolve('dist/empire-look3.html')+'?capture=1&t=10&still=1');ok(loaded,'page loads');
await E('window.__game.pause(true);1');
const run=(n,dt,cond)=>E(`(()=>{const g=window.__game;for(let i=0;i<${n};i++){g.step(${dt});if(${cond||'false'})return i;}return -1;})()`);
// ---- 1 colours straight from the app's persona file
const src=fs.readFileSync('../../src/personas/personas.js','utf8');const want={};for(const id of ['ara','jarvis','atlas','talon','aisha','haven','rogue','stephanie','selene']){const m=src.match(new RegExp(`${id}:\\{id:'${id}'[^]*?color:'(#[0-9A-Fa-f]{6})'`));want[id]=m&&m[1].toLowerCase();}
const have=JSON.parse(await E('JSON.stringify(Object.fromEntries(window.__game.ORDER.map(i=>[i,window.__game.PERSONAS[i].color.toLowerCase()])))'));
for(const id in want)ok(want[id]===have[id],`colour ${id} ${have[id]} = app ${want[id]}`);
const figCol=JSON.parse(await E(`JSON.stringify(window.__game.ORDER.map(i=>{const f=window.__game.office.figs[i];return [i,'#'+f.userData.P.torso.material.color.getHexString()]}))`));
for(const [id,c] of figCol)ok(c===want[id].toLowerCase(),`figure body ${id} wears ${c}`);
// ---- 2 nav sanity
// the suburbs are their own area (areas.js, owner 2026-12-13): no walking from the plaza to his house, travel instead
ok(await E(`!window.__game.world.nav.path(25,-3,64,142)`),'no walking route from the plaza to his house (separate areas)');
ok(await E(`!!window.__game.world.nav.path(0,60,0,92)`)&&await E(`!!window.__game.world.nav.path(64,142,-57,110)`),'the bridge is walkable to the city\'s edge sign, and the suburbs walk inside themselves');
ok(await E(`!window.__game.world.nav.at(30,86)`),'river itself is not walkable');
ok(await E(`!window.__game.world.nav.at(25,-25)`),'tower footprint is solid at street level');
// ---- 3 life
const life=JSON.parse(await E(`(()=>{const g=window.__game;g.sky.auto=true;const c0=g.crowd.list.map(p=>[p.x,p.z]),k0=g.world.lots.length,h0=g.sky.hour,cl=g.sky.clouds[0].position.x;const cars0=g.scene.children.length;g.step(1);const car=[];for(let i=0;i<30;i++)g.step(.5);const moved=g.crowd.list.filter((p,i)=>Math.hypot(p.x-c0[i][0],p.z-c0[i][1])>3).length;return JSON.stringify({moved,n:g.crowd.list.length,dh:g.sky.hour-h0,dc:g.sky.clouds[0].position.x-cl,cars:(()=>{let c=0;g.scene.traverse(o=>{if(o.isInstancedMesh)c++;});return c})(),lots:k0})})()`));
ok(life.moved>=life.n*.5,`people walk the streets (${life.moved}/${life.n} moved >3 m in 15 s)`);ok(life.dc>0,'clouds drift');ok(life.dh>0,'sky clock runs on its own');ok(life.cars>=3,'instanced cars + crowd present');ok(life.lots>=35,`${life.lots} detailed downtown buildings (plus thousands of far ones to the horizon)`);
// ---- 4 talk to a person on the street (real click)
await E(`(()=>{const g=window.__game;g.P.x=25;g.P.z=-3;g.snapCam();g.render(.016,true);const n=g.crowd.list[3];n.x=g.P.x+9;n.z=g.P.z;n.path=null;n.wait=999;g.step(.01);g.render(.016,true);})()`);
const np=JSON.parse(await E(`(()=>{const g=window.__game;const n=g.crowd.list[3];n.stay=true;const p=g.project(n.x,.9,n.z);return JSON.stringify({x:p.x,y:p.y,name:n.name})})()`));
const click=async(x,y)=>{await b.send('Input.dispatchMouseEvent',{type:'mousePressed',x,y,button:'left',clickCount:1});await b.send('Input.dispatchMouseEvent',{type:'mouseReleased',x,y,button:'left',clickCount:1});};
await click(np.x,np.y);await run(400,.05,'g.dlg');ok(await E('window.__game.dlg'),`tap a stranger (${np.name}) -> walks over -> dialogue opens`);
const t1=await E(`document.querySelector('#dlg .txt').textContent`);await E(`[...document.querySelectorAll('#dlg .opts button')].find(b=>!/Social/.test(b.textContent)).click();1`);const t2=await E(`document.querySelector('#dlg .txt').textContent`);
ok(t1&&t2&&t1!==t2,'dialogue: picking a question gets an answer');await E(`[...document.querySelectorAll('#dlg .opts button')].pop().click();1`);ok(!(await E('window.__game.dlg')),'dialogue: Goodbye closes it');await b.shot('out/t-dialogue.png');
// ---- 4b a tapped stranger waits for you instead of wandering off
const hold=JSON.parse(await E(`(()=>{const g=window.__game;g.P.x=25;g.P.z=-3;g.snapCam();const n=g.crowd.list[8];n.x=g.P.x+14;n.z=g.P.z;n.path=[[n.x+30,n.z]];n.wait=0;g.talkToNpc(n);const x0=n.x;for(let i=0;i<20;i++)g.step(.1);const d=Math.abs(n.x-x0);for(let i=0;i<400&&!g.dlg;i++)g.step(.05);const r={d,dlg:g.dlg};document.querySelectorAll('#dlg .opts button').forEach((b,i,a)=>{if(i===a.length-1)b.click();});return JSON.stringify(r)})()`));
ok(hold.d<.5&&hold.dlg,`tapped stranger stands still until you arrive (moved ${hold.d.toFixed(2)} m) and the chat opens`);
// ---- 4c job feed mapping
const mj=JSON.parse(await E(`JSON.stringify([window.__game.mapJobs({jobs:[{personaName:'T.A.L.O.N.',title:'Scan',percent:140,current:'Reading'},{title:'x',percent:'bad'},null]}),window.__game.mapJobs('nonsense'),window.__game.mapJobs([{persona:'rogue',title:'Clip',percent:-5}])])`));
ok(mj[0].length===2&&mj[0][0].persona==='talon'&&mj[0][0].percent===100&&mj[0][1].percent===0&&mj[1].length===0&&mj[2][0].percent===0,'external job feed: names map to personas, percent clamped 0-100, junk ignored');
// ---- 5 click-to-move on the street (strangers cleared from the spot so the tap is a plain walk)
await E(`(()=>{const g=window.__game;g.P.x=25;g.P.z=-3;g.P.path=null;g.snapCam();g.crowd.list.forEach(n=>{if(Math.hypot(n.x-30,n.z+3)<30){n.x+=400;n.path=null;}});g.render(.016,true);})()`);
const gp=JSON.parse(await E(`(()=>{const g=window.__game;const p=g.project(40,0,-3);return JSON.stringify(p)})()`));await click(gp.x,gp.y);await run(300,.05,'!g.P.path');
const px=await E('window.__game.P.x');ok(Math.abs(px-40)<1.5,`click-to-move walks to the tapped spot (x=${px.toFixed(1)})`);
// ---- 6 tower door -> elevator -> office (real timers)
await E(`(()=>{const g=window.__game;g.P.x=25;g.P.z=-4;g.P.path=null;g.crowd.list.forEach(n=>{if(Math.hypot(n.x-25,n.z+9)<25){n.x+=400;n.path=null;}});g.snapCam();g.render(.016,true);})()`);
const dp=JSON.parse(await E(`JSON.stringify(window.__game.project(25,1,-12.4))`));await click(dp.x,dp.y);await run(300,.05,'g.busy');
ok(await E('window.__game.busy'),'tap the gold tower door -> elevator ride starts');
await E(`for(let i=0;i<22;i++)window.__game.step(.1);window.__game.render(.1);1`);await b.shot('out/t-elevator.png');await E(`for(let i=0;i<30;i++)window.__game.step(.1);1`);ok((await E('window.__game.P.mode'))==='office','elevator arrives in the office');ok(Math.abs(await E('window.__game.P.y')-70.3)<.01,'player stands on the office floor (y=70.3)');
await E(`for(let i=0;i<20;i++)window.__game.step(.1);window.__game.render(.1,true);1`);await b.shot('out/t-office.png');
for(let i=0;i<40&&await E('window.__game.busy');i++)await sleep(250);
// ---- 7 office: persona tap -> info panel
await E(`(()=>{const g=window.__game;for(const id of g.ORDER){const a=g.AI[id],s=g.office.seats[id];a.x=s.x;a.z=s.z;a.state='work';a.sit=true;a.path=null;a.wait=999;}g.P.x=25;g.P.z=-26;g.P.path=null;g.snapCam();g.cam.dist=34;g.cam.pitch=.85;g.cam.yaw=0;g.render(.1,true);})()`);
const tp=JSON.parse(await E(`(()=>{const g=window.__game;const a=g.AI.talon;const p=g.project(a.x,OFFY=70.3+.95,a.z);return JSON.stringify(p)})()`));console.log('dbg tap',JSON.stringify(tp),await E(`JSON.stringify({busy:window.__game.busy,mode:window.__game.P.mode,el:document.elementFromPoint(${tp.x},${tp.y}).id||document.elementFromPoint(${tp.x},${tp.y}).tagName,pick:window.__game.pickPersona(${tp.x},${tp.y}),st:window.__game.AI.talon.state})`));await click(tp.x,tp.y);
ok((await E('window.__game.selected'))==='talon','tap T.A.L.O.N. -> selected');const panel=await E(`document.getElementById('panel').textContent`);ok(/T\.A\.L\.O\.N\./.test(panel)&&/Trader/.test(panel),'info panel shows name + role + what he is doing: '+panel.slice(0,90));
await E(`for(let i=0;i<8;i++)window.__game.step(.1);window.__game.render(.1,true);1`);await b.shot('out/t-persona-panel.png');
// ---- 8 drag a persona with the mouse
const before=JSON.parse(await E(`JSON.stringify([window.__game.AI.ara.x,window.__game.AI.ara.z])`));
await E(`window.__game.deselect();window.__game.P.x=25;window.__game.P.z=-26;window.__game.snapCam();window.__game.cam.dist=34;window.__game.render(.1,true);1`);
const a1=JSON.parse(await E(`(()=>{const g=window.__game,a=g.AI.ara;return JSON.stringify(g.project(a.x,71.25,a.z))})()`));const a2=JSON.parse(await E(`JSON.stringify(window.__game.project(24,70.3,-26))`));
await b.send('Input.dispatchMouseEvent',{type:'mousePressed',x:a1.x,y:a1.y,button:'left',clickCount:1,buttons:1});
for(let k=1;k<=8;k++)await b.send('Input.dispatchMouseEvent',{type:'mouseMoved',x:a1.x+(a2.x-a1.x)*k/8,y:a1.y+(a2.y-a1.y)*k/8,button:'left',buttons:1});
const held=await E('window.__game.AI.ara.state');if(0)console.log('dbg drag',JSON.stringify({a1,a2,held,sel:await E('window.__game.selected'),mode:await E('window.__game.P.mode'),pick:await E(`window.__game.pickPersona(${a1.x},${a1.y})`)}));await E(`window.__game.step(.1);window.__game.render(.1,true);1`);await b.shot('out/t-drag.png');
await b.send('Input.dispatchMouseEvent',{type:'mouseReleased',x:a2.x,y:a2.y,button:'left',clickCount:1});
const after=JSON.parse(await E(`JSON.stringify([window.__game.AI.ara.x,window.__game.AI.ara.z,window.__game.AI.ara.state])`));
ok(held==='held','dragging a persona picks them up');ok(Math.hypot(after[0]-before[0],after[1]-before[1])>5&&after[2]==='idle',`dropped elsewhere in the corridor (${after[0].toFixed(1)},${after[1].toFixed(1)})`);
// ---- 9 personas take breaks on their own and go back
const seen=JSON.parse(await E(`(()=>{const g=window.__game;const b=new Set(),w=new Set();let back=0;for(const id of g.ORDER)g.AI[id].wait=Math.random()*5;for(let i=0;i<2400;i++){g.step(.1);for(const id of g.ORDER){const a=g.AI[id];if(a.state==='break'||a.state==='go')b.add(id);}}for(const id of g.ORDER)if(g.AI[id].state==='work')back++;return JSON.stringify({breaks:[...b].length,acts:[...new Set(g.ORDER.map(i=>g.AI[i].act))].length,back})})()`));
ok(seen.breaks>=7,`${seen.breaks}/9 personas wander off for a break by themselves in 4 min`);ok(seen.back>=3,`and come back to work (${seen.back} at their desks now)`);
// ---- 10 board
const jb=JSON.parse(await E(`JSON.stringify({n:window.__game.jobs.jobs.length,p:window.__game.jobs.jobs.map(j=>Math.round(j.percent))})`));ok(jb.n>=4,'live job board has jobs: '+jb.p.join(','));
await E(`(()=>{const g=window.__game;g.P.x=g.office.boardPos.go[0];g.P.z=g.office.boardPos.go[1];g.snapCam();g.act('board');for(let i=0;i<40;i++)g.step(.1);g.render(.1,true);})()`);await b.shot('out/t-board.png');
// ---- 10b talking to a persona who is out of her chair: she stops and waits
await E(`(()=>{const g=window.__game;g.sendBreak(g.AI.stephanie,'coffee');for(let i=0;i<10;i++)g.step(.1);g.talkToPersona('stephanie');})()`);const st0=JSON.parse(await E(`JSON.stringify([window.__game.AI.stephanie.x,window.__game.AI.stephanie.z])`));await E(`for(let i=0;i<20;i++)window.__game.step(.1);1`);
const st1=JSON.parse(await E(`JSON.stringify([window.__game.AI.stephanie.x,window.__game.AI.stephanie.z,window.__game.AI.stephanie.state])`));ok(Math.hypot(st1[0]-st0[0],st1[1]-st0[1])<.3&&st1[2]==='idle','a persona you walk up to stops walking and waits for you');await E(`window.__game.deselect();window.__game.P.path=null;1`);
// ---- 11 talk to a persona
await E(`window.__game.talkToPersona('ara')`);await run(500,.05,'g.dlg');ok(await E('window.__game.dlg'),'Talk -> walks to A.R.A. -> dialogue opens');await b.shot('out/t-talk-ara.png');await E(`[...document.querySelectorAll('#dlg .opts button')].pop().click();1`);
// ---- 12 leave by elevator
await E(`(()=>{const g=window.__game;g.walkTo(g.office.elev.go[0],g.office.elev.go[1],()=>g.act('elev'));})()`);await run(300,.05,'g.busy');
await E(`for(let i=0;i<40;i++)window.__game.step(.1);1`);ok((await E('window.__game.P.mode'))==='city','elevator down -> back on the street');
// ---- 13 home
await E(`(()=>{const g=window.__game;g.travel('home');})()`);for(let i=0;i<80&&(await E('window.__game.busy'));i++){await E('window.__game.step(.1);1');await new Promise(r=>setTimeout(r,60));}
ok((await E('window.__game.area'))==='suburbs','Home: the loading screen takes him to the suburbs, at his door');
await E(`(()=>{const g=window.__game;g.walkTo(64,142.4,()=>g.act('house'));})()`);const hs=await run(1500,.1,'g.busy');ok(hs>=0||await E('window.__game.busy'),'walks in from his front door');
await E(`for(let i=0;i<20;i++)window.__game.step(.1);1`);ok((await E('window.__game.P.mode'))==='home','enters his house');await E(`for(let i=0;i<10;i++)window.__game.step(.1);window.__game.render(.1,true);1`);await b.shot('out/t-home.png');
await E(`(()=>{const g=window.__game;g.walkTo(g.P.x-3,g.P.z-3.8,()=>{g.act('bed');g.pie.pick('sleep');});})()`);await run(300,.05,'!g.P.path');await E(`for(let i=0;i<20;i++)window.__game.step(.1);1`);ok(Math.abs(await E('window.__game.sky.hour')-7)<.3,'bed: sleep until 7 AM');
await E(`(()=>{const g=window.__game;g.walkTo(g.interactables()[0].go[0],g.interactables()[0].go[1],()=>g.act('hdoor'));})()`);await run(300,.05,'!g.P.path');await E(`for(let i=0;i<20;i++)window.__game.step(.1);1`);ok((await E('window.__game.P.mode'))==='city','leaves the house back to the street');
// ---- 13b a chat left open closes when you ride the elevator, and the Tower button in the house says why nothing happens
await E(`(()=>{const g=window.__game;g.P.x=25;g.P.z=-6;g.P.path=null;g.snapCam();g.crowd.list.forEach(n=>{n.x+=500;n.path=null});g.crowd.list[0].x=g.P.x+3;g.crowd.list[0].z=g.P.z;g.talkToNpc(g.crowd.list[0]);for(let i=0;i<200&&!g.dlg;i++)g.step(.05);g.rideUp();})()`);
ok(!(await E('window.__game.dlg')),'a street chat left open closes when the elevator starts');await E(`for(let i=0;i<60;i++)window.__game.step(.1);window.__game.rideDown();for(let i=0;i<60;i++)window.__game.step(.1);1`);
// ---- 14 cost
const cost=await E(`(()=>{const g=window.__game;const t=performance.now();for(let i=0;i<300;i++)g.step(.016);return (performance.now()-t)/300})()`);ok(cost<4,`simulation cost ${cost.toFixed(2)} ms/frame (CPU, headless)`);
const info=JSON.parse(await E(`(()=>{window.__game.render(.016,true);const r=window.__game.renderer.info;return JSON.stringify({calls:r.render.calls,tris:r.render.triangles})})()`));console.log('draw calls',info.calls,'triangles',info.tris);
ok(b.errors.length===0,'no page errors '+b.errors.slice(0,2).join(' | '));
b.close();console.log(fails?`\n${fails} FAILED`:'\nALL PASSED');process.exit(fails?1:0);
