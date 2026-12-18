// Gameplay recording of the life round, played like a person would, against preview-server.mjs (his real data, read only).
//   node gameplay.mjs <outdir> [fps] [port of preview-server]
// Writes <outdir>/<NN-scene>/NNNN.png + title.txt (stitch.sh turns them into one titled video) and a still per scene.
import {launch} from './lib.mjs';import fs from 'fs';
const OUT=process.argv[2]||'out/gameplay',FPS=+(process.argv[3]||6),SP=+(process.argv[4]||9600),ONLY=(process.argv[5]||'').split(',').filter(Boolean);fs.mkdirSync(OUT,{recursive:true});
const b=await launch({w:1280,h:720,port:+(process.env.PORT||9494)});
await b.open(`http://127.0.0.1:${SP}/city/#token=preview`);
await b.ev(`new Promise(r=>{const w=()=>window.__ready?r():setTimeout(w,300);w();})`);
await b.ev(`(()=>{const g=window.__game;g.pause(true);document.getElementById('help').style.display='none';document.getElementById('load').style.display='none';})()`);
let dir='',n=0;
const want=(id)=>!ONLY.length||ONLY.some(o=>id.startsWith(o));
const scene=(id,title)=>{dir=`${OUT}/${id}`;fs.mkdirSync(dir,{recursive:true});fs.writeFileSync(dir+'/title.txt',title);n=0;console.log('scene',id);};
const dt=1/FPS;
// advance the game `sec` seconds, one frame per step; js runs before each frame (camera moves etc.)
const run=async(sec,js='')=>{for(let i=0;i<Math.round(sec*FPS);i++){await b.ev(`(()=>{const g=window.__game;${js};g.step(${dt});g.render(${dt});})()`);await b.shot(`${dir}/${String(++n).padStart(4,'0')}.png`);}};
const ev=(js)=>b.ev(`(async()=>{const g=window.__game;${js}})()`);
const sleep=(ms)=>new Promise(r=>setTimeout(r,ms));
// keep recording until a condition holds (max sec): actions finish in game time, not real time
const until=async(cond,max=12)=>{for(let i=0;i<max*FPS;i++){if(await b.ev(`(()=>{const g=window.__game;return !!(${cond});})()`))return true;await run(1/FPS);}return false;};
const click=(re)=>ev(`const x=[...document.querySelectorAll('#pie .pi, #dlg button')].find(b=>${re}.test(b.textContent));if(x)x.click();return !!x;`);

// 1. the city, his status (mood, money), the tasks widget from his real tasks
if(want('01')){
scene('01-city','Empire City — you, your mood and money, your real tasks on screen');
await ev(`g.ui.loadTasks();g.ui.poll();g.P.x=25;g.P.z=-4;g.snapCam();g.cam.dist=26;g.cam.pitch=.7;g.cam.yaw=.4;`);await sleep(4000);
await run(5,`g.cam.yaw+=.004`);
}
// 2. needs: bladder low -> walk to the public restroom -> use it
if(want('02')){
scene('02-needs','Needs and moods — he needs the bathroom, so he walks to the public restroom');
await ev(`g.life.fill({bladder:-95,hunger:-30});g.ui.renderStatus();document.getElementById('lifePill').click();`);
await run(1.5);
await ev(`const t=g.amen.spots.find(s=>s.use==='restroom'&&s.x<20);g.walkTo(t.go[0],t.go[1],()=>g.act('use',t));`);
await run(7,`g.cam.dist=Math.max(18,g.cam.dist-.03)`);
await run(3);
}
// 3. the phone: home screen, alerts (his real desk notifications), money, tasks
if(want('03')){
scene('03-phone','The phone — real alerts from the Empire, your money, your tasks');
await ev(`document.getElementById('needs').style.display='none';g.ui.openPhone('home');`);await sleep(1500);await run(2.5);
await ev(`g.ui.show('alerts')`);await sleep(800);await run(3.5);
await ev(`g.ui.show('money');const s=document.querySelector('#phone .scr');s.querySelector('#mP').value='120';s.querySelector('#mB').value='2500';s.querySelector('#mN').value='matched my real balance';`);await run(2);
await ev(`document.querySelector('#phone #mS').click()`);await sleep(500);await run(2.5);
await ev(`g.ui.show('tasks')`);await sleep(800);await run(3);
await ev(`g.ui.show('msgs')`);await sleep(300);await run(2);
await ev(`g.ui.chat('ara')`);await sleep(4000);await run(3.5);
}
// 4. the Empire HUD (his real numbers)
if(want('04')){
scene('04-hud','The Empire HUD — score, tasks, routine, business vs target, T.A.L.O.N., workers');
await ev(`g.ui.closePhone();g.ui.toggleHud();`);await sleep(9000);await run(5);
await ev(`document.getElementById('hudP').scrollTop=400`);await run(3);
}
// 5. up the tower: social with A.R.A.
if(want('05')){
scene('05-social','The social menu — compliment A.R.A., friendship and romance bars');
await ev(`g.ui.toggleHud();g.setMode('office');g.P.x=g.office.elev.go[0];g.P.z=g.office.elev.go[1];g.snapCam();g.cam.dist=16;`);await run(1.5);
await ev(`g.talkToPersona('ara')`);await until(`g.dlg`,15);await run(1.5);
await click('/Social/');await run(2.5);
await click('/Friendly/');await run(1);await click('/Compliment/');await run(3);
await click('/Social/');await run(1);await click('/Friendly/');await run(1);await click('/Chat/');await run(2.5);
await click('/Social/');await run(1);await click('/Friendly/');await run(1);await click('/joke/');await run(3);
}
// 6. the office restroom and coffee
if(want('06')){
scene('06-office','Office break room and restroom — coffee for energy');
await ev(`g.closeDialogue&&0;document.getElementById('dlg').style.display='none';const t=g.amen.spots.find(s=>s.use==='coffee');g.walkTo(t.go[0],t.go[1],()=>g.act('use',t));`);await run(6);
}
// 7. play as Dion: his house across the street
if(want('07')){
scene('07-dion','Play as Dion — his house across the street from yours');
await until(`!g.busy`,10);await ev(`document.getElementById('dlg').style.display='none';if(g.life.s.player!=='tarell'){g.life.s.player='tarell';}g.setMode('city');g.P.x=25;g.P.z=-4;g.snapCam();`);await run(.5);
await ev(`g.switchPlayer()`);await until(`g.life.s.player==='dion'&&!g.busy`,8);
await ev(`g.cam.dist=16;g.cam.pitch=.55;g.cam.yaw=Math.PI;`);await run(3,`g.cam.yaw+=.006`);
await ev(`g.act('dion')`);await until(`g.P.mode==='home'&&!g.busy`,8);await run(1);
await ev(`g.cam.dist=13;g.cam.pitch=.9;const t=g.amen.spots.find(s=>s.use==='shower'&&s.area==='home:dion');g.walkTo(t.go[0],t.go[1],()=>g.act('use',t));`);await run(7);
}
// 8. notifications as they land
if(want('08')){
scene('08-alerts','Live notifications — desk alerts, your Telegram, your phone, as they happen');
await until(`!g.busy`,10);await ev(`g.switchPlayer()`);await until(`g.life.s.player==='tarell'&&!g.busy`,8);
await ev(`await g.ui.poll();g.P.x=25;g.P.z=-4;g.snapCam();g.cam.dist=26;`);
await ev(`const f=(g.ui.feed.length?g.ui.feed:[{title:'A.R.A.',text:'Your 3 PM is in 20 minutes.',source:'persona'}]).slice(-1);g.ui.banner(f[0]);`);await run(1.5,`g.cam.yaw+=.004`);
await ev(`const f=g.ui.feed.slice(-2,-1);if(f[0])g.ui.banner(f[0]);`);await run(1.5,`g.cam.yaw+=.004`);
await ev(`const f=g.ui.feed.slice(-3,-2);if(f[0])g.ui.banner(f[0]);`);await run(3,`g.cam.yaw+=.004`);
}
console.log('errors',b.errors.length,b.errors.slice(0,3).map(e=>e.slice(0,200)));
b.close();process.exit(0);
