// node test-eastside.mjs: Eastside played (q=low): there by the loading screen, a FOR SALE sign walked to, a house bought, the shell bought,
// fixed up and sold, the street showing it each time; no page errors.
import {launch,pageUrl} from './lib.mjs';
let fails=0;const ok=(c,m)=>{console.log((c?'PASS ':'FAIL ')+m);if(!c)fails++;};
const b=await launch({w:640,h:360,port:9531}),E=b.ev;
const J=async js=>JSON.parse(await E(`(async()=>{const g=window.__game,P=g.P,wait=ms=>new Promise(r=>setTimeout(r,ms)),steps=async(n,dt=1/30)=>{for(let i=0;i<n;i++){g.step(dt);if(i%10===9)await wait(5);}},
 go=async id=>{for(let i=0;i<60&&!g.travel(id);i++)await wait(100);for(let i=0;i<500&&g.busy;i++){await steps(2,.05);await wait(60);}await steps(20,.05);},
 pick=async l=>{const q=[...document.querySelectorAll('button,.opt')].filter(e=>e.offsetParent).find(e=>e.textContent.includes(l));if(!q)return false;q.click();await steps(6);await wait(60);return true;};
 return JSON.stringify(await (async()=>{${js}})());})()`));
try{ok(await b.open(pageUrl()+'?q=low&capture=1&stream=1'),'page loads');await E('window.__game.pause(true);1');
 const t=await J(`await go('eastside');const A=g.agent,n=g.navFor(),L=A.items('eastside');return {area:g.areas&&g.areas.cur,n:L.length,far:L.filter(i=>!n.path(P.x,P.z,...i.go)).map(i=>i.key)}`);
 ok(t.n===12&&!t.far.length,'there, and every house for sale can be walked to '+JSON.stringify(t));
 const D=`const A=g.agent,sim=g.playRef().sim,me=sim.me,F=()=>Object.values(g.fronts().items).flat(),it=k=>A.items('eastside').find(i=>i.key===k),sign=k=>F().filter(i=>i.sale===k),cash=()=>sim.cash(me),at=async k=>{const i=it(k);P.path=null;[P.x,P.z]=i.go;await steps(4);A.menu(i);await steps(6);};`;
 const r=await J(D+`sim.pay(me,200000);const o={},K='es_linden_n',H='es_cooper_shell';o.sign0=sign(K).length>0&&sign(K).every(i=>!i.hidden);let c=cash();await at(K);o.buy=await pick('Buy it');o.paid=c-cash();o.gone=sign(K).every(i=>i.hidden);await pick('Good');g.closeDialogue();
  await at(H);o.shell=await pick('Buy it');await pick('Good');g.closeDialogue();const st=()=>F().filter(i=>i.shell===H||i.fixes===H).map(i=>!!i.hidden).join();o.before=st();await at(H);o.fix=await pick('Fix it up');o.after=st();await pick('Good');g.closeDialogue();
  c=cash();await at(H);o.sell=await pick('Sell it');o.got=cash()-c;o.back=sign(H).every(i=>!i.hidden);await pick('Good');g.closeDialogue();return o;`);
 ok(r.sign0&&r.buy&&r.paid>0&&r.gone,'a house bought at its sign, and the sign is gone '+JSON.stringify(r));
 ok(r.shell&&r.fix&&r.before!==r.after,'the boarded house bought and fixed up, and the street shows it');ok(r.sell&&r.got>0&&r.back,'sold again, the sign is back');
 const w=await J(`await go('tower');return {x:P.x,z:P.z}`);ok(Math.abs(w.x)<200,'home again '+JSON.stringify(w));
 ok(!b.errors.length,'no page errors '+b.errors.slice(0,3).join(' | '));
}catch(e){console.log('FAIL threw',e.message.slice(0,500));fails++;}
console.log(fails?fails+' FAILED':'ALL PASS');b.close();process.exit(fails?1:0);
