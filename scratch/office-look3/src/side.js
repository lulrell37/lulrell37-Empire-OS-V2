// Side activities in the game (owner, 2026-12-13): fight crime with Batman, run experiments with S.T.E.P.H.A.N.I.E. in her lab.
// Rules and numbers: sideCore.js. This file: the dialogue options, Batman riding along, the call on the map, the lab bench.
//   Patrol: talk to Batman (Wayne Manor or the Batcave) → "🦇 Go on patrol". He goes downtown with you; a call comes in (a red
//   🚨 beacon and a suspect somewhere in Empire City, a timer at the top). Get there (walk, or drive), pick how to handle it,
//   then take the next call or call it a night. Your record and rank: life.s.side.hero.
//   Lab: talk to S.T.E.P.H.A.N.I.E. in the lab (or at the mansion, she takes you down) → "🧪 Run an experiment". Pick one,
//   three steps, her hint each time; the grade, science level and unlocks: life.s.side.lab.
// Both fill fun / social, add a moodlet, and raise friendship with the persona they were done with. Neither touches money.
import * as THREE from 'three';
import {MOODLETS} from './life.js';
import {SIDE_MOODLETS,HERO_RANKS,heroRank,pickCrime,APPROACHES,chanceOf,resolveCall,heroAfter,labLevel,experimentsFor,EXPERIMENTS,labStep,labGrade,labAfter} from './sideCore.js';

for(const [k,v] of Object.entries(SIDE_MOODLETS))if(!MOODLETS[k])MOODLETS[k]=v;   // added once, before the save loads
const CALL_SECS=150;
export class Side{
  // h: {scene, world, groundY, areaAt, area(), P, life, toast, walkTo, goTo(x,z), travel(id), openDialogue, closeDialogue, dlgOpen(),
  //     later, makeFigure, deco, labelSprite, places, busy(), night(), advance(mins), stopCar(), driving()}
  constructor(h){this.h=h;this.patrol=null;this.lab=null;
    // the results and steps have line breaks (the dialogue box drew them as one run-on line)
    if(typeof document!=='undefined'&&!document.getElementById('sideCss')){const st=document.createElement('style');st.id='sideCss';st.textContent='#dlg .txt{white-space:pre-line}';document.head.appendChild(st);}}
  store(){const s=this.h.life.s;if(!s.side||typeof s.side!=='object')s.side={};return s.side;}
  get hero(){return this.store().hero||{};}
  get labState(){return this.store().lab||{};}
  // ---- the persona's dialogue gets the activity (main.js wraps openDialogue with this). Mutated in place, so "Back" keeps it.
  dress(d){if(!d||!Array.isArray(d.options)||typeof d.who!=='string')return d;const who=d.who,{P}=this.h;let op=null;
    for(let i=d.options.length-1;i>=0;i--)if(d.options[i]&&typeof d.options[i].k==='string'&&d.options[i].k.startsWith('side:'))d.options.splice(i,1);   // a reused dialogue never keeps a stale one
    if(/^BATMAN\b/.test(who))op=this.patrol?{label:'🦇 End the patrol',k:'side:endpatrol'}:{label:'🦇 Go on patrol with Batman',k:'side:patrol'};
    else if(/^S\.T\.E\.P\.H\.A\.N\.I\.E\. —/.test(who)&&(P.mode==='city'||P.mode==='home'&&(P.home==='lab'||P.home==='mansion')))op={label:P.home==='lab'&&P.mode==='home'?'🧪 Run an experiment together':'🧪 Go down to the lab and run an experiment',k:'side:lab'};
    if(op&&!d.options.some(o=>o.k===op.k)){const end=d.options.findIndex(o=>o.end);d.options.splice(end<0?d.options.length:end,0,op);}return d;}
  // a pick on one of those options: true if it was ours (the dialogue then closes)
  pick(op){if(!op||typeof op.k!=='string'||!op.k.startsWith('side:'))return false;const k=op.k.slice(5);
    this.h.later(()=>{this.h.closeDialogue();if(k==='patrol')this.startPatrol();else if(k==='endpatrol')this.endPatrol('Batman: "Good work tonight. Go get some sleep."');else if(k==='lab')this.startLab();},10);return true;}

  // ================= PATROL =================
  startPatrol(){const {P,toast}=this.h;if(this.patrol)return;this.patrol={state:'travel',t0:performance.now(),calls:0};this.buddy();
    if(P.mode==='city'&&this.h.area()==='city'){toast('Batman: "Stay close. The scanner is already lit up."',3200);}
    else{toast('Batman: "Meet me downtown. Empire City."',3000);this.h.wayTo('tower');}}
  endPatrol(msg){const p=this.patrol;if(!p)return;this.clearCall();this.patrol=null;if(this.bat)this.bat.visible=false;if(this.hud)this.hud.style.display='none';
    if(msg)this.h.toast(msg,3200);this.h.life.save&&this.h.life.save();}
  buddy(){if(this.bat)return;const f=this.h.makeFigure({shirt:'#4A4A8A',pants:'#1a1a24',skin:'#d9b08c',hair:'#0b0b12',label:'BATMAN',labelColor:'#b8b8ff',big:true});
    try{const D=this.h.deco;D.cape(f,'#12121a',1.2);D.cowl(f,'#0b0b12');D.bat(f);}catch(e){}f.visible=false;this.h.scene.add(f);this.bat=f;this.bx=null;}
  // a spot for the call: on the city's walk grid, in Empire City, far enough to go to, reachable from him
  callSpot(){const {P,world,areaAt}=this.h;for(let i=0;i<80;i++){const a=Math.random()*Math.PI*2,r=35+Math.random()*75,x=P.x+Math.sin(a)*r,z=P.z+Math.cos(a)*r;
      if(!world.nav.at(x,z)||areaAt(x,z)!=='city')continue;
      if((this.h.exits||[]).some(e=>Math.hypot(e.x-x,e.z-z)<18))continue;   // not by an edge sign: driving up to it would take him to another area
      const pa=world.nav.path(P.x,P.z,x,z);if(pa&&pa.length)return [x,z];}return null;}
  newCall(){const {scene,makeFigure,labelSprite,groundY,toast}=this.h,p=this.patrol;const sp=this.callSpot();if(!sp){toast('Batman: "Quiet night so far." (No reachable call right now; try another street.)');p.state='idle';p.idleT=8;return;}
    const crime=pickCrime(Math.random,this.hero.xp);const g=new THREE.Group();
    const perp=makeFigure({shirt:'#7a1f1f',pants:'#202020',skin:'#a87250',hair:'#111',label:'SUSPECT',labelColor:'#ff6b6b',big:true});g.add(perp);if(this.h.rig)this.h.rig(perp,'suspect'+p.calls,{gender:'m',base:'deandre',now:1,clothes:{clothes_elvs_male_logo_tshirt1:{color:'#7a1f1f'},clothes_punkduck_male_classic_jeans:{color:'#202020'}}});
    const ring=new THREE.Mesh(new THREE.TorusGeometry(2.2,.12,8,32),new THREE.MeshBasicMaterial({color:0xff3030,transparent:true,opacity:.9,depthTest:false,fog:false}));ring.rotation.x=Math.PI/2;ring.position.y=.15;ring.renderOrder=15;g.add(ring);
    const beam=new THREE.Mesh(new THREE.CylinderGeometry(.25,.25,40,8,1,true),new THREE.MeshBasicMaterial({color:0xff3030,transparent:true,opacity:.28,depthWrite:false,fog:false}));beam.position.y=23.5;g.add(beam);
    const tag=labelSprite('🚨 '+crime.label.toUpperCase(),'#ff6b6b','',1.4);tag.position.y=4.2;g.add(tag);
    g.position.set(sp[0],groundY(sp[0],sp[1]),sp[1]);scene.add(g);
    p.call={crime,x:sp[0],z:sp[1],left:CALL_SECS,g,perp,ring,beam};p.state='call';p.calls++;
    toast('🚨 '+crime.label+'. '+crime.where+' Batman: "Go. I\'m right behind you."',3800);this.drawHud();}
  clearCall(){const p=this.patrol;if(p&&p.call){this.h.scene.remove(p.call.g);p.call.g.traverse(o=>{if(o.geometry)o.geometry.dispose();});for(const m of [p.call.ring,p.call.beam])if(m&&m.material)m.material.dispose();/* only the call's own beacon materials: figure materials may be shared */p.call=null;}}
  // he got there: how does he handle it?
  confront(){const {P,life,openDialogue}=this.h,p=this.patrol,c=p.call;p.state='confront';if(this.h.driving())this.h.stopCar();P.path=null;P.yaw=Math.atan2(c.x-P.x,c.z-P.z);
    const ctx={xp:this.hero.xp,energy:life.me.needs.energy,moodScore:life.mood().score,night:this.h.night()};
    const opts=APPROACHES.map(a=>({label:`${a.label} (${Math.round(chanceOf(a.k,c.crime,ctx)*100)}%)`,sideApproach:a.k}));
    openDialogue({who:'🚨 '+c.crime.label,text:c.crime.where+' The suspect sees you coming.',options:[...opts,{label:'Back off',sideBack:true}]},op=>{
      if(op.sideBack){p.state='call';p.backT=8;this.h.later(()=>this.h.closeDialogue(),10);return {text:'You step back. The clock is still running.',opts:[]};}
      if(this.after(op))return {text:'',opts:[]};if(!op.sideApproach||p.state!=='confront')return {text:'',opts:[]};return this.settle(op.sideApproach,ctx);});}
  settle(approach,ctx){const {P,life}=this.h,p=this.patrol,c=p.call,res=resolveCall(Math.random,approach,c.crime,ctx);
    P.act={emote:'interact'};this.h.later(()=>{if(P.act&&P.act.emote==='interact'&&!P.act.drive)P.act=null;},1600);
    // the confrontation plays on both: a fight is punches and the suspect taking them; talking him down is talk / listen (and his
    // no if it fails); with Batman leading he stands back, arms folded. A win drops the suspect (knocked back, then on the ground).
    if(this.h.act){const me={fight:'punch',talk:'talk',batman:'foldarms'}[approach]||'talk',them={fight:res.ok?'knockback':'hit',talk:res.ok?'listen':'no',batman:res.ok?'knockback':'surprise'}[approach]||'listen';
      this.h.act(me,1.8);if(c.perp)this.h.act(them,1.6,c.perp);}
    const hero=heroAfter(this.hero,res);this.store().hero={xp:hero.xp,cases:hero.cases,lost:hero.lost,streak:hero.streak,best:hero.best};
    life.fill({energy:res.energy,fun:res.fun,social:res.social},res.moodlet);const r=life.rel(this.batId());r.friend=Math.max(-100,Math.min(100,r.friend+res.friend));r.name='Batman';life.save&&life.save();
    if(res.ok){this.h.later(()=>{if(c.perp&&c.perp.userData.setPose)c.perp.userData.setPose({sit:true},1);},1700);}else c.flee=1;
    p.state='done';p.doneT=res.ok?2.5:4;
    const rank=heroRank(hero.xp);const up=hero.rankUp?`\n⭐ New rank: ${rank.name}.`:'';
    const text=`${res.line}\n\n${res.ok?'✅ Case closed':'❌ He got away'} · +${res.xp} hero XP · ${rank.name} (${hero.cases} closed${hero.streak>1?', '+hero.streak+' in a row':''})${up}`;
    return {text,opts:[{label:'📻 Next call',sideNext:true},{label:'🌙 Call it a night',sideEnd:true}]};}
  batId(){const a=this.h.places&&this.h.places.byId&&this.h.places.byId('batman');return a?a.id:'batman';}
  // picks after a call (the same dialogue keeps going)
  after(op){if(op.sideNext){this.h.later(()=>{this.h.closeDialogue();if(this.patrol){this.clearCall();this.newCall();}},10);return true;}
    if(op.sideEnd){this.h.later(()=>{this.h.closeDialogue();this.endPatrol('Batman: "Good work tonight. Same time tomorrow."');},10);return true;}return false;}
  updatePatrol(dt){const p=this.patrol;if(!p)return;const {P}=this.h,a=this.h.area();
    const inCity=P.mode==='city'&&a==='city';
    if(p.state==='travel'){if(inCity&&!this.h.busy()){this.newCall();}}
    else if(!inCity&&P.mode!=='office'){this.endPatrol('Batman: "You left the city. I\'ll take it from here."');return;}
    else if(p.state==='idle'){p.idleT-=dt;if(p.idleT<=0&&inCity)this.newCall();}
    else if(p.state==='call'&&p.call){const c=p.call;c.left-=dt;c.ring.material.opacity=.55+Math.sin(performance.now()*.008)*.35;
      if(c.left<=0){this.store().hero={...this.hero,lost:(this.hero.lost||0)+1,streak:0};this.h.life.touch();this.h.toast('Too late. The suspect got away. Batman: "Next one, we move faster."',3200);this.clearCall();p.state='idle';p.idleT=10;}
      else if((p.backT=(p.backT||0)-dt)<=0&&P.mode==='city'&&Math.hypot(P.x-c.x,P.z-c.z)<(this.h.driving()?9:4.5)&&!this.h.dlgOpen()&&!this.h.busy())this.confront();}
    else if(p.state==='done'&&p.call){const c=p.call;p.doneT-=dt;if(c.flee){c.g.position.x+=Math.sin(c.flee)*7*dt;c.g.position.z+=Math.cos(c.flee)*7*dt;c.perp.userData.setPose&&c.perp.userData.setPose({moving:true,speed:7},dt);}
      if(p.doneT<=0){this.clearCall();if(!this.h.dlgOpen())p.state='idle',p.idleT=6;}}
    else if(p.state==='done'&&!p.call&&!this.h.dlgOpen()){p.state='idle';p.idleT=6;}
    else if(p.state==='confront'&&!this.h.dlgOpen()){p.state='call';}
    // Batman walks a step behind him (in the car he rides along, out of sight)
    const b=this.bat;if(b){const show=inCity&&!this.h.driving();b.visible=show;if(show){const bx=P.x-Math.sin(P.yaw)*2.2+Math.cos(P.yaw)*1.1,bz=P.z-Math.cos(P.yaw)*2.2-Math.sin(P.yaw)*1.1;
      if(!this.bx||Math.hypot(this.bx[0]-P.x,this.bx[1]-P.z)>25)this.bx=[bx,bz];const dx=bx-this.bx[0],dz=bz-this.bx[1],d=Math.hypot(dx,dz),mv=d>.4;
      if(mv){const s=Math.min(d,Math.max(4.6,d*2)*dt);this.bx[0]+=dx/d*s;this.bx[1]+=dz/d*s;}b.position.set(this.bx[0],this.h.groundY(this.bx[0],this.bx[1]),this.bx[1]);
      b.rotation.y=mv?Math.atan2(dx,dz):P.yaw;b.userData.setPose&&b.userData.setPose({moving:mv,speed:d>3?7:4.6},dt);}}
    this.drawHud();}
  drawHud(){if(typeof document==='undefined')return;if(!this.hud){const e=document.createElement('div');e.id='patrolHud';e.className='hud pill';e.style.cssText='top:calc(max(8px,env(safe-area-inset-top)) + 46px);left:8px;font-size:13px;cursor:pointer;display:none;pointer-events:auto;max-width:70vw';
      e.onclick=()=>{const p=this.patrol;if(p&&p.call&&p.state==='call'){this.h.goTo(p.call.x,p.call.z);}};document.body.appendChild(e);this.hud=e;}
    const p=this.patrol;if(!p){this.hud.style.display='none';return;}
    {const tb=document.getElementById('top'),y=tb?Math.round(tb.getBoundingClientRect().bottom+6)+'px':'';if(y&&this.hud.style.top!==y)this.hud.style.top=y;}   // under the top bar, however many rows it wraps to
    const {P}=this.h,rank=heroRank(this.hero.xp).name;let t;
    if(p.call&&p.state==='call'){const d=Math.round(Math.hypot(P.x-p.call.x,P.z-p.call.z)),s=Math.max(0,Math.ceil(p.call.left));t=`🚨 ${p.call.crime.label} · ${d} m · ${Math.floor(s/60)}:${String(s%60).padStart(2,'0')} · tap to go`;}
    else t=`🦇 On patrol with Batman · ${rank}`+(p.state==='travel'?' · heading downtown':'');
    this.hud.style.display='block';if(this.hud.textContent!==t)this.hud.textContent=t;}

  // ================= LAB =================
  inLab(){const {P}=this.h;return P.mode==='home'&&P.home==='lab';}
  stephLab(){const pl=this.h.places;return pl&&pl.byId?pl.byId('stephanie_lab'):null;}
  startLab(){const {P,toast}=this.h;if(this.lab&&this.lab.state!=='travel')return;
    // from her house the elevator behind the bookcase takes them down; from anywhere else it's a waypoint to her door, and she waits
    if(!this.inLab()){this.lab={state:'travel'};const up=P.mode==='home'&&P.home==='mansion';toast(up?'S.T.E.P.H.A.N.I.E.: "Lab coat on. Follow me down."':'S.T.E.P.H.A.N.I.E.: "Meet me at my house. The elevator is behind the bookcase."',3000);if(up)this.h.lift();else this.h.wayTo('lab');return;}
    this.lab={state:'walk'};const s=this.stephLab();if(s&&this.h.walkTo(s.x,s.z,()=>this.chooseExperiment(),1.7)){toast('Heading over to her bench…');}else this.chooseExperiment();}
  chooseExperiment(){const {openDialogue}=this.h,st=this.labState,lvl=labLevel(st.xp);this.lab={state:'choose'};
    const list=experimentsFor(lvl),locked=EXPERIMENTS.filter(e=>e.lvl>lvl);
    const text=`Science level ${lvl}${st.runs?' · '+st.runs+' experiments run':''}. What are we testing today?`+(locked.length?`\n(Level ${locked[0].lvl} unlocks: ${locked[0].name}.)`:'');
    openDialogue({who:'🧪 S.T.E.P.H.A.N.I.E.\'s lab',text,options:[...list.map(e=>({label:`${e.name} · ${e.field}`+(st.done&&st.done[e.id]?' ✓':''),sideExp:e.id})),{label:'Not today',end:true}]},op=>this.labPick(op));}
  labPick(op){const L=this.lab;if(!L)return {text:'',opts:[]};const {P,life}=this.h;
    if(op.sideExp){const e=EXPERIMENTS.find(x=>x.id===op.sideExp);if(!e)return {text:'',opts:[]};this.lab={state:'show',exp:e,i:0,score:0,log:[]};const S=this.h.labScene,L2=this.lab;if(!S){this.lab.state='run';P.act={emote:'interact'};return this.labStepView();}
      this.h.later(()=>{this.h.closeDialogue();S.begin(e,()=>this.labAsk(L2));},10);return {text:'',opts:[]};}
    if(op.sideChoice!=null&&L.state==='run'){const e=L.exp,step=e.steps[L.i],r=labStep(Math.random,labLevel(this.labState.xp),step,op.sideChoice);if(r.ok)L.score++;L.log.push((r.ok?'✓ ':'✗ ')+r.line);this.h.advance(20);const at=L.i++;if(this.h.labScene){L.state='show';this.h.later(()=>{this.h.closeDialogue();this.h.labScene.step(at,op.sideChoice,r.ok,()=>L.i<e.steps.length?this.labAsk(L,r.line):this.labDone(L,e,r));},10);return {text:'',opts:[]};}
      if(L.i<e.steps.length)return this.labStepView(r.line);
      return this.labEnd(L,e,r);}
    if(op.sideAgain){const S=this.h.labScene;this.h.later(()=>{this.h.closeDialogue();S&&S.end();this.lab=null;this.chooseExperiment();},10);return {text:'',opts:[]};}
    return {text:'',opts:[]};}
  // the next choice, once the last one has been played out at the bench (he may have walked off meanwhile)
  labAsk(L,prev){if(this.lab!==L)return;L.state='run';const v=this.labStepView(prev);this.h.openDialogue({who:'🧪 '+L.exp.name,text:v.text,options:[...v.opts,{label:'Stop here',end:true}]},op=>this.labPick(op));}
  // what came of it: seen first, then said
  labDone(L,e,r){if(this.lab!==L)return;const v=this.labEnd(L,e,r);L.state='show';this.lab=L;this.h.labScene.finish(v.grade,()=>{if(this.lab!==L)return;L.state='done';this.h.openDialogue({who:'🧪 '+e.name,text:v.text,options:v.opts},op=>this.labPick(op));});}
  labEnd(L,e,r){const {P,life}=this.h;const g=labGrade(L.score),after=labAfter(this.labState,e,g);this.store().lab={xp:after.xp,runs:after.runs,done:after.done,breakthroughs:after.breakthroughs};
      life.fill({fun:g.fun,energy:-8,social:8},g.moodlet);const s=this.stephLab(),rel=life.rel(s?s.id:'stephanie_lab');rel.friend=Math.max(-100,Math.min(100,rel.friend+g.friend));rel.name='S.T.E.P.H.A.N.I.E.';life.save&&life.save();
      this.lab={state:'done'};if(P.act&&P.act.emote==='interact')P.act=null;
      const lvl=labLevel(after.xp);const up=after.levelUp?`\n⭐ Science level ${lvl}!`+(after.unlocked.length?' Unlocked: '+after.unlocked.join(', ')+'.':''):'';
      return {grade:g.k,text:`${r.line}\n\n${g.label} ${g.line}\n+${g.xp} science XP · level ${lvl}${up}`,opts:[{label:'🧪 Another one',sideAgain:true},{label:'Done for now',end:true}]};}
  labStepView(prev){const L=this.lab,e=L.exp,step=e.steps[L.i];
    return {text:(prev?prev+'\n\n':'')+`${e.name} · step ${L.i+1} of ${e.steps.length}\n${step.q}\nS.T.E.P.H.A.N.I.E.: ${step.hint}`,opts:step.opts.map((o,i)=>({label:o,sideChoice:i}))};}
  updateLab(){const L=this.lab;if(!L)return;const {P}=this.h;
    if(L.state==='travel'){if(this.inLab()&&!this.h.busy()){this.lab=null;this.startLab();}return;}
    if(L.state==='walk'){if(!this.inLab()||(!P.path&&!P.onArrive&&!this.h.dlgOpen()))this.lab=null;return;}
    if(L.state==='show'){if(!this.inLab()){this.h.labScene.end();this.lab=null;}return;}
    // he closed the dialogue or left: the bench is put away, nothing half-done is kept
    if((L.state==='run'||L.state==='choose'||L.state==='done')&&!this.h.dlgOpen()){if(L.state==='run')this.h.toast('You step away from the bench. The experiment is shelved.');if(P.act&&P.act.emote==='interact')P.act=null;this.lab=null;if(this.h.labScene)this.h.labScene.end();}}
  update(dt){this.updatePatrol(dt);this.updateLab(dt);}
  // the answer a dialogue pick gets when it is one of ours after the first screen (patrol results)
  onPick(op){return this.after(op);}
  // a one-line summary for anywhere that lists his activities
  summary(){const h=this.hero,l=this.labState;return `Hero: ${heroRank(h.xp).name} (${h.cases||0} closed) · Science level ${labLevel(l.xp)} (${l.runs||0} experiments)`;}
}
export {HERO_RANKS};
