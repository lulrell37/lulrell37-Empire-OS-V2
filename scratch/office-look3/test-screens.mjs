// node test-screens.mjs : screens in the game (owner, 2026-12-19): the office keeps its restroom and laptop walkers while the city is put
// away and its view isn't its own tower; chats open on the newest message and stay there until he scrolls up; a tap on a screen, its edge,
// a double tap on its ✕ or the strip under the app's chat window never walks him. Light: ?q=low, 640x360.
import {launch,pageUrl} from './lib.mjs';
let fails=0;const ok=(c,m)=>{console.log((c?'PASS ':'FAIL ')+m);if(!c)fails++;};
const b=await launch({w:900,h:506,port:9488});
ok(await b.open(pageUrl()+'?q=low&stream=1&t=12&still=1'),'page loads '+b.errors.slice(0,2).join(' | '));
const A=async js=>JSON.parse(await b.ev(`(async()=>{const g=window.__game;const w=async n=>{for(let i=0;i<n;i++){g.step(.1);await new Promise(r=>setTimeout(r,30));}};return JSON.stringify(await (async()=>{${js}})()??null);})()`));
await b.ev('window.__game.pause(true);document.getElementById("hClose").click();1');
// ---- the office
const of=await A(`g.setMode('office');g.P.x=16;g.P.z=-20;await w(20);await new Promise(r=>setTimeout(r,2500));await w(10);
  const vis=o=>{for(;o;o=o.parent)if(!o.visible)return false;return true;};let rest=0,n=0;
  g.scene.traverse(o=>{if(o.isMesh&&vis(o)){n++;o.geometry.computeBoundingBox&&0;const p=o.getWorldPosition(new g.camera.position.constructor());}});
  const og=g.amen.groups&&g.amen.groups.office;let parts=0;if(og)og.traverse(o=>{if(o.isMesh)parts++;});
  return {shown:og?vis(og):null,parts,uses:g.amen.here('office').map(s=>s.use)}`);
ok(of.shown&&of.parts>3,'the restroom and its fixtures are drawn inside the office '+JSON.stringify(of));
ok(of.uses.includes('toilet')&&of.uses.includes('sink'),'toilet and sink can be used there');
// ---- taps
const tap=async(x,y)=>{for(const type of['mousePressed','mouseReleased'])await b.send('Input.dispatchMouseEvent',{type,x,y,button:'left',clickCount:1});};
const still=async(what,x,y)=>{await b.ev('window.__game.P.path=null;window.__game.P.moving=false;1');await tap(x,y);const r=await A('return {p:!!(g.P.path&&g.P.path.length)}');ok(!r.p,what);};
await A(`g.setMode('city');g.P.x=25;g.P.z=-6;g.P.path=null;await w(25);return 1`);
await b.ev('document.getElementById("bPhone").click();1');
const ph=await A(`await new Promise(r=>setTimeout(r,1500));const r=document.getElementById('phone').getBoundingClientRect();return [r.left,r.top,r.right,r.bottom]`);
await still('a tap inside the phone does not walk him',(ph[0]+ph[2])/2,(ph[1]+ph[3])/2);
if(ph[0]>20)await still('a tap on the edge of the phone does not walk him',ph[0]-5,(ph[1]+ph[3])/2);
await b.ev('window.__appEvent({type:"chatOpened",frac:.45});1');await still("the app's chat window strip does not walk him",820,300);await b.ev('window.__appEvent({type:"chatClosed"});1');
await b.ev('(()=>{const g=window.__game;const web=document.getElementById("webfull");if(web)web.style.display="none";if(g.ui.phoneOpen())g.ui.closePhone();return 1})()');await b.ev('new Promise(r=>setTimeout(r,900))');
let walked=false;for(const [x,y] of[[300,380],[420,400],[520,330],[250,300]]){await b.ev('window.__game.P.path=null;1');await tap(x,y);if(await A('return !!(g.P.path&&g.P.path.length)||!!g.P.moving')){walked=true;break;}}
ok(walked,'with nothing open a tap on the ground still walks him'+(walked?'':' '+await b.ev(`JSON.stringify({el:(e=>e.id||e.className)(document.elementFromPoint(420,400)),phone:getComputedStyle(document.getElementById('phone')).display,big:[...document.querySelectorAll('body *')].filter(e=>{const r=e.getBoundingClientRect(),c=getComputedStyle(e);return r.width>150&&r.height>100&&c.display!='none'}).map(e=>(e.id||e.className)+'@'+Math.round(e.getBoundingClientRect().left))})`)));
// ---- chats open at the newest message
const chat=await A(`const ui=g.ui;ui.onTalk=null;
  const msgs=[...Array(40)].map((_,i)=>({role:i%2?'user':'assistant',content:'Message '+i+' '+'words '.repeat(12),ts:Date.now()-i*1000}));
  ui.api.setLink('http://127.0.0.1:9','k');ui.api.get=async()=>({messages:msgs});
  if(!ui.phoneOpen())ui.openPhone('home');await ui.chat('ara');await new Promise(r=>setTimeout(r,250));
  const s=document.querySelector('#phone .scr'),gap=()=>Math.round(s.scrollHeight-s.scrollTop-s.clientHeight),o={open:gap(),tall:s.scrollHeight>s.clientHeight+50};
  const pic=document.createElement('div');pic.style.height='300px';s.querySelector('.msgs').appendChild(pic);await new Promise(r=>setTimeout(r,250));o.grew=gap();
  s.dispatchEvent(new WheelEvent('wheel'));s.scrollTop=100;await new Promise(r=>setTimeout(r,200));ui.drawThread('ara',msgs);await new Promise(r=>setTimeout(r,200));o.readingUp=Math.round(s.scrollTop);
  await ui.chat('ara');await new Promise(r=>setTimeout(r,250));o.again=gap();return o`);
ok(chat.tall&&chat.open<4,'a chat opens on its newest message '+JSON.stringify(chat));ok(chat.grew<4,'it stays there when something in it gets taller');
ok(chat.readingUp===100,'scrolled up to read, a refresh leaves him where he is');ok(chat.again<4,'opened again, it is at the newest message');
ok(!b.errors.length,'no page errors '+b.errors.slice(0,2).join(' | '));
b.close();console.log(fails?fails+' FAILED':'ALL PASS');process.exit(fails?1:0);
