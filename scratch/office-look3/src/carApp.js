// The phone's Car app (owner, 2026-12-27: "lets take car from the top menu and make it an app on people phone. but i cost a fee to hace it delived .
// something reasonable"). On every character's phone: their own cars, each brought to the nearest kerb for DELIVERY dollars (drive.js deliver takes the
// money, and only when a car is really brought).
import {CARS} from './sim.js';
import {DELIVERY} from './drive.js';import {firstCar,FIRST_SPEED} from './heroCars.js';
const e=v=>String(v).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const mph=(rec,who)=>Math.round((firstCar(rec,who)?FIRST_SPEED:(CARS[rec.model]||{}).speed||0)*2.237);
// h: {head, sim, drive, close()}
export function carPage(scr,h){const S=h.sim,D=h.drive,me=S.me;
  const draw=(msg='')=>{const c=S.car(me),L=S.carsOf(me),p=c&&D.parked(),row=(rec,i,now,label)=>`<div class="li" style="display:flex;align-items:center;gap:8px"><span style="flex:1"><b>🚗 ${e((CARS[rec.model]||{}).name||'Car')}</b><small>${now}${mph(rec,me)?`${now?' · ':''}top speed ${mph(rec,me)} mph`:''}</small></span>${label?`<button data-c="${i}">${label}</button>`:''}</div>`;
    const free=D.beside()||D.h.P.mode==='home'&&D.inGarage(),now=D.driving?'You are in it':D.coming?'On its way':free?'Right here':p&&p.garage?'In the garage':p?'Parked':'';
    scr.innerHTML=h.head+(msg?`<div class="li"><b>${e(msg)}</b></div>`:'')+(c||L.length?`<div class="note">Brought to the nearest road for $${DELIVERY}. You have $${Math.round(S.cash(me)).toLocaleString('en-US')}.</div>`:'<div class="note">No car yet. Empire Motorcars in Midtown and Westgate Motors by the mall sell them.</div>')+
      (c?row(c,-1,now,D.driving||D.coming?'':free?'Get in':`$${DELIVERY}`):'')+L.map((r,i)=>row(r,i,'',D.driving||D.coming?'':`$${DELIVERY}`)).join('');
    scr.querySelectorAll('[data-c]').forEach(b=>b.onclick=()=>{const i=+b.dataset.c;if(D.driving||D.coming)return draw();
      if(!(i<0&&(D.beside()||D.h.P.mode==='home'&&D.inGarage()))&&S.cash(me)<DELIVERY)return draw(`Delivery is $${DELIVERY}. You have $${Math.round(S.cash(me)).toLocaleString('en-US')}.`);
      if(i<0){if(D.toggle())return h.close();return draw(D.said||'It can’t come here. Walk closer to a road.');}
      // another of theirs: it becomes the one they use; if no road is near enough they keep the one they had
      const had=!!S.car(me);S.useCar(i,me);if(D.deliver())return h.close();if(had)S.useCar(i,me);draw(D.said||'It can’t come here. Walk closer to a road.');});};
  draw();}
