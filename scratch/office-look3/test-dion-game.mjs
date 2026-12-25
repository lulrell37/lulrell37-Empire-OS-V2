// node test-dion-game.mjs : Dion's house played in the real game (?q=low, small window, guards in lib.mjs): the four floors, the butler, a game on the roof, the
// pool door, the robot shop. The sums are in test-hoops.mjs and test-robots.mjs, the plan in test-dion-in.mjs.
// (the ball is moved by render(), which a stepped test never calls: step() below moves it.)
import {launch,pageUrl} from './lib.mjs';
let fails=0;const ok=(c,m)=>{console.log((c?'PASS ':'FAIL ')+m);if(!c)fails++;};
const b=await launch({w:480,h:270,port:9541});
ok(await b.open(pageUrl().replace(/\?.*$/,'')+'?q=low&t=14&capture=1&stream=1'),'page loads '+b.errors.join(' | '));
const J=async js=>JSON.parse(await b.ev(`(async()=>{const g=window.__game,P=g.P,H=g.homeById('dion'),wait=ms=>new Promise(r=>setTimeout(r,ms)),step=dt=>{g.step(dt);const h=g.hoops();if(h&&h.on)h.update(dt);},run=async(n,dt=.05)=>{for(let i=0;i<n;i++){step(dt);if(i%10===9)await wait(4);}};
  const until=async(f,s=30,dt=.05)=>{for(let i=0;i<s/dt;i++){if(f())return true;step(dt);if(i%10===9)await wait(4);}return !!f();};
  const at=(k)=>{const q=H.at(k);P.floor=q.floor;H.setFloor(q.floor);P.x=q.x;P.z=q.z;P.path=null;};
  const out=await(async()=>{${js}})();return JSON.stringify(out===undefined?null:out);})()`));
await b.ev('window.__game.pause(true);1');
{const r=await J(`for(let i=0;i<60;i++){if(g.travel('dion'))break;await run(4,.1);}let inn=false;for(let i=0;i<400&&!inn;i++){step(.1);await wait(50);inn=P.mode==='home'&&P.home==='dion'&&!g.busy;}await run(20,.1);await wait(2500);return {inn,mode:P.mode,home:P.home,title:H.title}`);
  if(!r.inn){const q=await J(`for(let i=0;i<900&&g.busy;i++){step(.1);await wait(100);}g.enterHome('dion');for(let i=0;i<600&&!(P.mode==='home'&&P.home==='dion');i++){step(.1);await wait(50);}await run(20,.1);return {mode:P.mode,home:P.home}`);r.mode=q.mode;r.home=q.home;}
  ok(r.mode==='home'&&r.home==='dion','he is inside Dion\'s house ('+r.mode+'/'+r.home+')');}
{const r=await J(`const o=[];for(let i=0;i<4;i++){P.floor=i;H.setFloor(i);const s=H.floors[i];const u=H.plan.floors[i].items.length;let n=0;for(let k=0;k<60&&n<u*.9;k++){await run(3);await wait(200);n=0;s.furniture.traverse(m=>{if(m.isMesh)n++;});}o.push([u,n]);}return o`);
  r.forEach(([u,n],i)=>ok(n>0,`floor ${i}: ${u} pieces planned, ${n} meshes in`));}
{const r=await J(`at('butler');const B=()=>g.butler();await until(()=>B(),6);const b=B();if(!b)return{none:1};P.x+=1.5;b.hop(0);b.tell('drink');const f0=g.lifeRef().s.chars;const got=await until(()=>!b.job,60);const d=Math.hypot(P.x-b.x,P.z-b.z),act=P.act&&(P.act.k||P.act.id||1);
    b.tell('follow');P.x=H.spawn.x;P.z=H.spawn.z;const came=await until(()=>Math.hypot(P.x-b.x,P.z-b.z)<2.6,45);H.setFloor(1);P.floor=1;const [x,z]=H.floors[1].nav.nearest(P.x,P.z+0,40)||[P.x,P.z];P.x=x;P.z=z;const up=await until(()=>b.floor===1,12);b.tell('wait');P.floor=0;H.setFloor(0);await run(80,.1);const stay=b.floor===1;b.tell('free');return{got,d,came,up,stay}`);
  ok(!r.none,'the butler is there');ok(r.got&&r.d<2.2,'"bring me a drink": it fetches it and brings it to him ('+(r.d||0).toFixed(1)+' m)');ok(r.came,'"come with me": it follows');ok(r.up,'it comes upstairs with him');ok(r.stay,'"wait here": it stays where it was told');}
{const r=await J(`at('court');await run(10);const F=g.fronts();let s=null;for(let k=0;k<60;k++){await run(2);await wait(150);F.dirty=true;F.update();s=F.stats().loaded.dion_court;if(s&&(s.near>0))break;}
    const it=F.items.dion_court[0];const seen=o=>{for(;o;o=o.parent)if(!o.visible)return o.name||o.type;return '';};return{hidden:!!it.hidden,s,y:P.floor,off:seen(F.group)}`);ok(!r.off,'the terrace, the water and the court are drawn while he is indoors'+(r.off?' (switched off: '+r.off+')':''));ok(!r.hidden&&(r.s.near>0||r.s.far>0),'the court is on the roof: '+JSON.stringify(r));}
{const r=await J(`const N=H.floors[3];const u=N?H.plan.floors[3].uses.find(q=>q.use==='dncourt'):0;g.dionAct('dncourt');const h=g.hoops();if(!h)return{none:1};at('court');await run(5);const q=h.target();P.yaw=Math.atan2(q.x-P.x,q.z-P.z);const A=h.hoops[0];const d=Math.hypot(A.x-P.x,A.z-P.z),ux=(P.x-A.x)/d,uz=(P.z-A.z)/d;P.x=A.x+ux*3.5;P.z=A.z+uz*3.5;P.yaw=Math.atan2(-ux,-uz);
    let shots=0,made=0,back=0;for(let k=0;k<5;k++){if(!h.has){h.press();await until(()=>h.has,20);if(h.has)back++;P.path=null;P.x=A.x+ux*3.5;P.z=A.z+uz*3.5;P.yaw=Math.atan2(-ux,-uz);await run(3);}
      h.press();for(let i=0;i<200&&h.bar&&h.bar.t/.95<window.SW;i++)step(.01);h.release();await until(()=>h.told||h.lost||h.has,6);await run(20);}
    const o={on:h.on,shots:h.shots,made:h.madeN,score:h.score,back,vis:h.mesh.visible};H.setFloor(2);P.floor=2;await run(5);o.off=!h.on;return o`.replace('window.SW',(await import('./src/hoops.js')).SWEET||.72));
  ok(!r.none&&r.shots===5,'five shots taken at the hoop');ok(r.made>=3,`timed well they go in: ${r.made} of 5, ${r.score} points`);ok(r.back>=3,'he gets his own ball back');ok(r.off,'leaving the roof ends the game');}
{const r=await J(`const s=g.playRef().sim;const me=g.lifeRef().s.player;const R=g.Robots,m=R.MODELS?R.MODELS[0]:R.offers()[0];const c0=s.cash(me);if(c0<m.price)s.pay(me,m.price*2);const c1=s.cash(me);g.robotShop();await run(3);const d=document.getElementById('dlg'),op=[...d.querySelectorAll('.opts button')].map(b=>b.textContent);const click=async t=>{const b=[...d.querySelectorAll('.opts button')].find(b=>b.textContent.includes(t));if(b)b.click();await run(3);return !!b;};
    const a=await click(m.name),e=await click('pay');const c2=s.cash(me);await click('Thank you');return{op,a,e,paid:c1-c2,price:m.price}`).catch(e=>({err:String(e).slice(0,300)}));
  ok(r.op&&r.op.length>=4,'Stephanie\'s robot shop opens: '+JSON.stringify(r.op||r.err));ok(r.paid===r.price,'the price leaves his pocket ('+r.paid+')');}
ok(!b.errors.length,'no errors: '+b.errors.slice(0,3).join(' | '));
console.log(fails?fails+' FAILED':'ALL PASS',Math.round(process.uptime())+'s');b.close();process.exit(fails?1:0);
