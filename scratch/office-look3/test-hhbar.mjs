// The household bar (householdBar.js) and switching inside one house with no black screen (main.js switchPlayer).
import {launch} from './lib.mjs';
const SH=process.env.SHOTS;let fails=0;const ok=(c,m,x='')=>{console.log((c?'PASS ':'FAIL ')+m,x);if(!c)fails++;};
const b=await launch({w:760,h:420,port:9498}),E=b.ev,w=ms=>new Promise(r=>setTimeout(r,ms));
const run=async(s)=>{for(let i=0;i<s*4;i++){await E('for(let i=0;i<5;i++)__game.step(.05);1');await w(60);}};
await b.open('http://folder/?t=20&q=low');await E('__game.pause(true);document.getElementById("help").style.display="none";1');await run(3);
const bar0=JSON.parse(await E("JSON.stringify([...document.querySelectorAll('#hhbar .m')].map(m=>({n:m.textContent,me:m.classList.contains('me')})))"));
ok(bar0.length>=1&&bar0.some(m=>m.me),'the bar shows his household, him outlined',JSON.stringify(bar0));
await E("__game.switchPlayer('dion');1");await run(8);
const who=await E("__game.life.s.player");ok(who==='dion','playing Dion (another place: loading screen)',who);
// put the family home with him, then tap Joanne
await E("(()=>{const g=__game;g.enterHome&&0;return 1})()");
let bar=[];for(let k=0;k<20;k++){await run(1);bar=JSON.parse(await E("JSON.stringify([...document.querySelectorAll('#hhbar .m')].map(m=>({n:m.querySelector('span').textContent,me:m.classList.contains('me'),away:m.classList.contains('away'),pic:/url/.test(m.querySelector('.f').style.backgroundImage)})))"));if(bar.length>=3&&bar.every(m=>m.pic))break;}
ok(bar.length>=4,"Dion's household along the bottom",JSON.stringify(bar));
ok(bar.every(m=>m.pic),'each one shows their own portrait');
const pos=JSON.parse(await E("JSON.stringify({me:{mode:__game.P.mode,home:__game.P.home},elisa:__game.posFor?__game.posFor('elisa'):null})"));console.log('  ',JSON.stringify(pos));
const el=bar.find(m=>/Joanne/.test(m.n));
if(el&&!el.away){let maxFade=0;for(let i=0;i<60&&await E('__game.busy');i++)await run(.5);await E("window.__fmax=0;document.querySelectorAll('#hhbar .m').forEach(m=>{if(/Joanne/.test(m.textContent))m.dispatchEvent(new PointerEvent('pointerdown',{bubbles:true}))});1");
  for(let i=0;i<8;i++){await run(.25);maxFade=Math.max(maxFade,+(await E("+getComputedStyle(document.getElementById('fade')).opacity")));}
  for(let i=0;i<20&&await E("__game.life.s.player")!=='elisa';i++)await run(.5);
  ok(await E("__game.life.s.player")==='elisa','tapping Joanne plays her');ok(maxFade<.05,'no black screen: same house, the camera just moves to her',maxFade);
  const cam=JSON.parse(await E("JSON.stringify({d:Math.hypot(__game.cam.tx-__game.P.x,__game.cam.tz-__game.P.z)})"));ok(cam.d<.5,'the camera is on her now',JSON.stringify(cam));
  if(SH){await E("__game.render();__game.render();1");await b.shot(SH+'/hhbar.png');}}
else console.log('  (Joanne is somewhere else right now:',JSON.stringify(el),')');
ok(!b.errors.length,'no errors',b.errors.slice(0,3).join(' / '));
await b.close();console.log(fails?'FAILED '+fails:'ALL PASS');process.exit(fails?1:0);
