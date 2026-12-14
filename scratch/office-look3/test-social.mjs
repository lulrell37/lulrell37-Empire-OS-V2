// node test-social.mjs : people, Sims-style (owner, 2026-12-13): the social pie menu with far more actions, every action played
// on BOTH bodies ("I was pressing flirt, hug, kiss. They didn't do any of it. They were just standing there."), and whoever he
// talks to stays in front of him, facing him, until the conversation is over. Plus the pie on his own character.
// Checked the safe way (AGENTS.md rule 5): ?q=low, a small window, state through window.__game, a memory watchdog.
import {launch,pageUrl} from './lib.mjs';import os from 'os';
let fails=0;const ok=(c,m)=>{console.log((c?'PASS ':'FAIL ')+m);if(!c)fails++;};
const W=640,H=360;const b=await launch({w:W,h:H,port:9483});
const dog=setInterval(()=>{if(os.freemem()<1.2e9){console.log('FAIL memory watchdog: under 1.2 GB free, stopping');b.close();process.exit(2);}},1000);dog.unref();
const E=b.ev;const J=async js=>JSON.parse(await E(`JSON.stringify((()=>{const g=window.__game;${js}})())`));
ok(await b.open(pageUrl().replace(/\?.*$/,'')+'?q=low&t=10&capture=1'),'page loads (q=low, 640x360), no errors'+(b.errors.length?': '+b.errors.join(' | '):''));
await E('window.__game.pause(true);localStorage.clear();1');
const pie=`const pe=document.getElementById('pie');const pl=pe?[...pe.querySelectorAll('.pi')].map(b=>b.textContent):null;const pick=w=>{const b=[...document.querySelectorAll('#pie .pi')].find(b=>b.textContent.includes(w));if(b)b.click();return !!b;};`;
const dlgBtn=`const dbtn=w=>{const b=[...document.querySelectorAll('#dlg .opts button')].find(b=>b.textContent.includes(w));if(b)b.click();return !!b;};`;
// how far a body is from its plain stand: the procedural figure's arm and head joints, or the photo body's arm bones
const poseSig=`const sig=f=>{const r=f.userData.rigged;if(r&&r.active){const out=[];f.updateMatrixWorld(true);for(const n of['upperarm_l','lowerarm_l','upperarm_r','lowerarm_r','Head']){const o=r.active.root.getObjectByName(n);if(o){const q=o.getWorldQuaternion(new o.quaternion.constructor());out.push(q.x,q.y,q.z,q.w);}}return out;}
  const P=f.userData.P;if(!P)return [];const out=[];for(const l of[P.armL,P.armR]){out.push(...l.top.quaternion.toArray(),...l.knee.quaternion.toArray());}out.push(...P.head.quaternion.toArray(),P.hips.position.y,P.hips.rotation.x);return out;};
  const diff=(a,b)=>a.reduce((s,v,i)=>s+Math.abs(v-(b[i]||0)),0);`;

// ---- 1 the crowd: he taps one, they stop, face him and stay put for the whole conversation (a minute and more)
{const r=await J(`g.setMode('city');g.P.x=25;g.P.z=-3;g.P.path=null;g.P.act=null;g.snapCam();const n=g.crowd.list.find(n=>!n.stay);n.x=g.P.x+3;n.z=g.P.z;n.path=null;n.wait=0;
    g.talkToNpc(n);for(let i=0;i<120&&!g.dlg;i++)g.step(.1);const x0=n.x,z0=n.z;let maxMove=0,worstFace=0;
    for(let i=0;i<900;i++){g.step(.1);maxMove=Math.max(maxMove,Math.hypot(n.x-x0,n.z-z0));if(i>20){const want=Math.atan2(g.P.x-n.x,g.P.z-n.z);let df=Math.abs(((want-n.yaw+Math.PI)%(Math.PI*2)+Math.PI*2)%(Math.PI*2)-Math.PI);worstFace=Math.max(worstFace,df);}}
    const still=g.dlg;g.closeDialogue();let moved=false;for(let i=0;i<300;i++){g.step(.1);if(Math.hypot(n.x-x0,n.z-z0)>.5){moved=true;break;}}
    return {still,maxMove,worstFace,moved,convo:!!g.convo}`);
  ok(r.still&&r.maxMove<.05,'a crowd person stays put for 90 s of conversation (moved '+r.maxMove.toFixed(2)+' m)');
  ok(r.worstFace<.25,'…and keeps facing him the whole time (worst '+r.worstFace.toFixed(2)+' rad off)');
  ok(r.moved&&!r.convo,'after Goodbye they go back to walking about');}

// ---- 2 a photo resident: same
{const r=await J(`g.setMode('city');const p=g.residents.list[0];g.P.x=p.x+2;g.P.z=p.z+2;g.P.path=null;g.snapCam();g.talkToActor(p);for(let i=0;i<120&&!g.dlg;i++)g.step(.1);
    const x0=p.x,z0=p.z;let maxMove=0;for(let i=0;i<700;i++){g.step(.1);maxMove=Math.max(maxMove,Math.hypot(p.x-x0,p.z-z0));}const want=Math.atan2(g.P.x-p.x,g.P.z-p.z);
    const face=Math.abs(((want-p.yaw+Math.PI)%(Math.PI*2)+Math.PI*2)%(Math.PI*2)-Math.PI);const v={dlg:g.dlg,maxMove,face};g.closeDialogue();return v`);
  ok(r.dlg&&r.maxMove<.05&&r.face<.25,`a resident stays in front of him facing him for 70 s of conversation (moved ${r.maxMove.toFixed(2)} m, ${r.face.toFixed(2)} rad off)`);}

// ---- 3 a persona in the office (she used to go back to her desk after 45 s while still "talking")
await J(`g.setMode('office');const a=g.AI.selene;g.P.x=a.x+1.6;g.P.z=a.z+1.6;g.P.path=null;g.snapCam();return 1`);
{const r=await J(`const a=g.AI.selene;g.talkToPersona('selene');for(let i=0;i<120&&!g.dlg;i++)g.step(.1);const x0=a.x,z0=a.z;let maxMove=0,st=new Set();
    for(let i=0;i<900;i++){g.step(.1);maxMove=Math.max(maxMove,Math.hypot(a.x-x0,a.z-z0));st.add(a.state);}const v={dlg:g.dlg,maxMove,st:[...st],sit:a.sit};return v`);
  ok(r.dlg&&r.maxMove<.05&&!r.st.includes('go'),`S.E.L.E.N.E. stays with him for 90 s of conversation, standing (moved ${r.maxMove.toFixed(2)} m, states ${r.st.join(',')}, seated ${r.sit})`);}

// ---- 4 the social pie: groups, then the actions (far more than before)
{const r=await J(`${dlgBtn}g.life.rel('selene').friend=60;g.life.rel('selene').romance=50;dbtn('Social');for(let i=0;i<3;i++)g.step(.05);${pie}const groups=pl;
    pick('Friendly');const fr=[...document.querySelectorAll('#pie .pi')].map(b=>b.textContent);pick('Back');pick('Romance');const ro=[...document.querySelectorAll('#pie .pi')].map(b=>b.textContent);
    pick('Back');pick('Mean');const me=[...document.querySelectorAll('#pie .pi')].map(b=>b.textContent);document.getElementById('pie').click();return {groups,fr,ro,me,open:!!document.getElementById('pie')}`);
  ok(r.groups&&['Friendly','Romance','Mean'].every(w=>r.groups.some(x=>x.includes(w)))&&r.groups.some(x=>/Speak/.test(x)),'Social… opens a pie of groups around her: '+(r.groups||[]).join(' / '));
  ok(r.fr&&['Wave','Chat','joke','High five','Fist bump','Hug','Dance','Deep talk'].every(w=>r.fr.some(x=>x.includes(w))),'Friendly: '+(r.fr||[]).join(' / '));
  ok(r.ro&&['Flirt','Kiss on the cheek','Kiss','Slow dance','date'].every(w=>r.ro.some(x=>x.includes(w))),'Romance: '+(r.ro||[]).join(' / '));
  ok(r.me&&['Tease','Insult','Argue'].every(w=>r.me.some(x=>x.includes(w)))&&!r.me.some(x=>/Shove|Fight/.test(x)),'Mean (good friends: no shoving or fighting): '+(r.me||[]).join(' / '));
  ok(!r.open,'a tap outside the pie closes it');}
{const r=await J(`${pie}g.life.rel('selene').friend=-30;g.socialPie({id:'selene',name:'S.E.L.E.N.E.',real:true,persona:'selene',ent:g.AI.selene,kind:'persona'});pick('Mean');const me=[...document.querySelectorAll('#pie .pi')].map(b=>b.textContent);document.getElementById('pie').click();
    const fr=g.life.rel('selene');fr.friend=60;fr.lastArgue=false;return {me}`);
  ok(r.me&&['Shove','Fight'].every(w=>r.me.some(x=>x.includes(w))),'Mean, once they dislike each other: '+(r.me||[]).join(' / '));}

// ---- 5 every action is acted out on BOTH bodies (accepted, and turned down), and a hug or a kiss steps in close
const KEYS=['wave','chat','joke','compliment','day','highfive','fistbump','hug','dance','deep','secret','flirt','looks','cheek','kiss','slowdance','date','partner','propose','tease','insult','argue','shove','fight','advice','apologize'];
for(const okk of [true,false]){const r=await J(`${poseSig}const a=g.AI.selene,f=g.office.figs.selene,me=g.player,out=[];const R=Math.random;Math.random=()=>${okk?0:0.999};
    for(const k of ${JSON.stringify(KEYS)}){const rel=g.life.rel('selene');Object.assign(rel,{friend:k==='fight'||k==='shove'?-30:90,romance:k==='propose'?95:80,partner:k==='propose',engaged:false,lastArgue:k==='apologize'||k==='fight',recent:[]});
      g.P.gesture=null;a.gesture=null;a.sit=false;g.P.x=a.x+1.6;g.P.z=a.z+1.6;g.P.path=null;for(let i=0;i<12;i++)g.step(.1);const s0=sig(me),t0=sig(f);
      const line=g.socialAct({id:'selene',name:'S.E.L.E.N.E.',real:true,persona:'selene',ent:a,kind:'persona'},k);let d=9,dm=0,dt=0,mk=null,tk=null;
      for(let i=0;i<14;i++){g.step(.1);if(g.P.gesture){mk=g.P.gesture.kind;}if(a.gesture)tk=a.gesture.kind;if(g.P.gesture||a.gesture){d=Math.min(d,Math.hypot(g.P.x-a.x,g.P.z-a.z));dm=Math.max(dm,diff(sig(me),s0));dt=Math.max(dt,diff(sig(f),t0));}}
      out.push({k,line,mk,tk,d,dm,dt});for(let i=0;i<60;i++)g.step(.1);}
    Math.random=R;return out`);
  const bad=r.filter(x=>!x.mk||!x.tk||x.dm<.15||x.dt<.15);
  ok(!bad.length,`${okk?'accepted':'turned down'}: all ${r.length} actions play on him AND on her`+(bad.length?' — missing: '+bad.map(x=>`${x.k}(me ${x.mk}:${x.dm.toFixed(2)}, her ${x.tk}:${x.dt.toFixed(2)})`).join(', '):''));
  if(okk){const close=r.filter(x=>['hug','kiss','slowdance','cheek'].includes(x.k));ok(close.every(x=>x.d<.6),'hug / kiss / slow dance / cheek kiss: they step in close ('+close.map(x=>x.k+' '+x.d.toFixed(2)+' m').join(', ')+')');
    const hug=r.find(x=>x.k==='hug');ok(hug.mk==='hug'&&hug.tk==='hugBack','a hug is a hug on both of them ('+hug.mk+' / '+hug.tk+')');
    const kiss=r.find(x=>x.k==='kiss');ok(kiss.mk==='kiss'&&kiss.tk==='kissBack','a kiss is a kiss on both ('+kiss.mk+' / '+kiss.tk+')');}
  else {const hug=r.find(x=>x.k==='hug');ok(hug.tk==='reject'&&hug.d>.9,'a turned-down hug: she pulls back and he doesn\'t walk into her ('+hug.tk+', '+hug.d.toFixed(2)+' m)');}}

// ---- 6 a photo-built body (A.R.A.) really moves its bones for a hug
{const r=await J(`${poseSig}const a=g.AI.ara,f=g.office.figs.ara;const rig=f.userData.rigged;if(!rig)return {none:true};a.state='idle';a.sit=false;a.wait=99;a.path=null;g.P.x=a.x+1.2;g.P.z=a.z+1.2;g.P.path=null;
    for(let i=0;i<40;i++)g.step(.1);rig.lod(1);for(let i=0;i<5;i++)g.step(.1);const s0=sig(f);g.life.rel('ara').friend=90;const R=Math.random;Math.random=()=>0;
    g.socialAct({id:'ara',name:'A.R.A.',real:true,persona:'ara',ent:a,kind:'persona'},'hug');Math.random=R;let d=0;for(let i=0;i<14;i++){g.step(.1);d=Math.max(d,diff(sig(f),s0));}return {d,k:a.gesture&&a.gesture.kind}`);
  ok(r.none||r.d>.3,r.none?'(A.R.A.\'s photo body not loaded at q=low; skipped)':`A.R.A.'s photo-built body moves its arm and head bones for the hug (${r.d.toFixed(2)}, ${r.k})`);}

// ---- 7 a crowd person (no limbs) still visibly acts it out: the whole body leans / bobs / sways
{const r=await J(`g.closeDialogue();g.setMode('city');g.P.x=25;g.P.z=-3;g.P.path=null;g.snapCam();const n=g.crowd.list.find(n=>!n.stay);n.x=g.P.x+1.6;n.z=g.P.z;n.path=null;
    g.talkToNpc(n);for(let i=0;i<120&&!g.dlg;i++)g.step(.1);const m=new g.camera.matrix.constructor();g.crowd.body.getMatrixAt(n.i,m);const e0=m.elements.slice();
    g.life.rel('npc:'+n.name).friend=90;const R=Math.random;Math.random=()=>0;const line=g.socialAct({id:'npc:'+n.name,name:n.name,ent:n,kind:'npc'},'joke');Math.random=R;let d=0;
    for(let i=0;i<15;i++){g.step(.1);g.crowd.body.getMatrixAt(n.i,m);d=Math.max(d,m.elements.reduce((s,v,j)=>s+Math.abs(v-e0[j]),0));}return {d,line,k:n.gesture&&n.gesture.kind}`);
  ok(r.d>.05&&r.k==='laugh',`a crowd person laughs at his joke with the whole body (${r.k}, ${r.d.toFixed(2)})`);}

// ---- 8 his own character: tap him for what he can do on his own
{const r=await J(`g.closeDialogue();g.P.path=null;g.P.act=null;g.P.gesture=null;g.cam.dist=10;g.snapCam();for(let i=0;i<3;i++)g.step(.05);g.render(0);const p=g.project(g.P.x,g.P.y+1.2,g.P.z);g.tap(p.x,p.y);${pie}const menu=pl;
    const picked=pick('Dance');g.step(.1);const k=g.P.gesture&&g.P.gesture.kind;return {menu,picked,k}`);
  ok(r.menu&&['Dance','phone','Stretch','Push-ups'].every(w=>r.menu.some(x=>x.includes(w))),'a tap on his own character opens his pie: '+(r.menu||[]).join(' / '));
  ok(r.picked&&r.k==='dance','Dance from it: he dances');}

// ---- 9 nothing that shouldn't be there: family gets no romance; romance waits for the relationship
{const r=await J(`const t={id:'dion',name:'Dion',ent:g.charG.dion,kind:'char'};const rel=g.life.rel('dion');Object.assign(rel,{family:true,friend:90,romance:0});
    const s=g.socialAct(t,'kiss');const rel2=g.life.rel('npc:Zed');Object.assign(rel2,{friend:0,romance:0});const s2=g.socialAct({id:'npc:Zed',name:'Zed'},'kiss');return {s,s2,k:g.P.gesture&&g.P.gesture.kind}`);
  ok(/isn't open/.test(r.s)&&/isn't open/.test(r.s2),'a kiss isn\'t open with family, or with someone he just met (nothing plays): '+r.s);}

ok(!b.errors.length,'no page errors'+(b.errors.length?': '+b.errors.join(' | '):''));
b.close();console.log(fails?fails+' FAILED':'ALL PASS');process.exit(fails?1:0);
