// node test-drive-side.mjs : his car (driveCore.js, drive.js) and the side activities with Batman and S.T.E.P.H.A.N.I.E.
// (sideCore.js, side.js), with no browser (owner, 2026-12-13: "Have a car, drive." / "fight crime with Batman… experiments in the
// lab with Stephanie"). The real game is checked at ?q=low by test-drive-side-game.mjs.
import * as THREE from 'three';
import {CAR,stepCar,pursue,exitSpot,parkSpot,fits,fwd,right,wrap} from './src/driveCore.js';
import {HERO_RANKS,heroRank,CRIMES,crimesFor,APPROACHES,chanceOf,resolveCall,heroAfter,LAB_LEVELS,labLevel,EXPERIMENTS,experimentsFor,stepChance,labStep,labGrade,labAfter,SIDE_MOODLETS} from './src/sideCore.js';
import {Drive} from './src/drive.js';import {Side} from './src/side.js';import {Life,MOODLETS} from './src/life.js';
let fails=0;const ok=(c,m)=>{console.log((c?'PASS ':'FAIL ')+m);if(!c)fails++;};
const open=()=>true;
const run=(car,inp,secs,free=open,dt=1/30)=>{let hits=0;for(let t=0;t<secs;t+=dt){const r=stepCar(car,inp,dt,free);if(r.hit)hits++;}return hits;};

// ================= driveCore =================
{const c={x:0,z:0,yaw:0,v:0};run(c,{throttle:1,steer:0},2);ok(c.z>10&&Math.abs(c.x)<1e-6&&c.v>10,`gas drives straight ahead along yaw (z ${c.z.toFixed(1)}, v ${c.v.toFixed(1)})`);
  run(c,{throttle:1,steer:0},20);ok(c.v<=CAR.maxF+1e-9&&c.v>CAR.maxF-.5,'top speed is capped ('+c.v.toFixed(1)+' m/s)');
  run(c,{throttle:0,steer:0},30);ok(c.v===0,'let go of the gas: it rolls to a stop');}
{const c={x:0,z:0,yaw:.7,v:10},y0=c.yaw;run(c,{throttle:0,steer:1},.6);const [rx,rz]=right(y0),dx=c.x,dz=c.z;ok(dx*rx+dz*rz>.3,'steering right turns toward the screen-right of a camera behind the car');
  const c2={x:0,z:0,yaw:.7,v:10};run(c2,{throttle:0,steer:-1},.6);ok(c2.x*rx+c2.z*rz<-.3,'steering left turns to the left');}
{const c={x:0,z:0,yaw:1,v:0};stepCar(c,{throttle:0,steer:1},.1,open);ok(c.yaw===1,'a parked car does not spin on the spot when steered');}
{const c={x:0,z:0,yaw:0,v:-4};run(c,{throttle:0,steer:1},.3);const c2={x:0,z:0,yaw:0,v:4};run(c2,{throttle:0,steer:1},.3);ok(Math.sign(wrap(c.yaw))===-Math.sign(wrap(c2.yaw))&&c.yaw!==0,'reversing with the wheel turned swings the other way, like a real car');}
{const c={x:0,z:0,yaw:0,v:0};run(c,{throttle:-1,steer:0},3);ok(c.v<0&&c.v>=-CAR.maxR&&c.z<0,'brake-then-reverse backs up, capped at '+CAR.maxR+' m/s');}
{const wall=(x,z)=>z<20;const c={x:0,z:0,yaw:0,v:0};const hits=run(c,{throttle:1,steer:0},6,wall);ok(c.z+CAR.hitLen/2<20&&hits>0,`a wall stops it: never through (nose at ${(c.z+CAR.hitLen/2).toFixed(2)} < 20, ${hits} bumps)`);
  const r=stepCar({x:0,z:17.9,yaw:0,v:15},{throttle:1},.1,wall);ok(r.hit&&r.hard,'a fast hit is reported as a hard one');}
{const narrow=(x,z)=>Math.abs(x)<.5;ok(!fits(0,0,0,narrow),'a gap narrower than the car is not drivable');ok(fits(0,0,0,open),'open ground fits the car');}
{const c={x:0,z:0,yaw:0,v:0},path=[[0,10],[0,30],[30,30],[30,60]];let done=false;for(let i=0;i<30*60&&!done;i++){const a=pursue(c,path);done=a.done;stepCar(c,a,1/30,open);}
  ok(done&&Math.hypot(c.x-30,c.z-60)<4,`autopilot follows a path with a corner to its end (${c.x.toFixed(1)},${c.z.toFixed(1)})`);}
{const c={x:0,z:0,yaw:0,v:0};const a=pursue(c,[[0,-20]]);ok(a.throttle<0,'a target behind it: autopilot backs up and swings round');}
{const c={x:0,z:0,yaw:0,v:0};const a=pursue(c,[]);ok(a.done&&a.throttle===0,'an empty path: autopilot is done, no gas');}
{const car={x:0,z:0,yaw:0,v:0};const [x,z]=exitSpot(car,open);ok(Math.hypot(x,z)>1.5,'he steps out beside the car, not inside it');
  const onlyRight=(x,z)=>x<-1.5;const [x2]=exitSpot(car,onlyRight);ok(x2<-1.5,'the driver side blocked: he steps out the side that is free');}
{const sp=parkSpot(0,0,0,open);ok(sp&&fits(sp.x,sp.z,sp.yaw,open),'the car pulls up on a spot its whole footprint fits');ok(parkSpot(0,0,0,()=>false)===null,'nowhere to put it: no car, no crash');
  const road=(x,z)=>Math.abs(x-10)<1.4;const sp2=parkSpot(0,0,Math.PI/2,road);ok(sp2&&fits(sp2.x,sp2.z,sp2.yaw,road),'on a narrow road it turns the car to fit along it');}
{const c={x:0,z:0,yaw:0,v:5};stepCar(c,{throttle:0,steer:0},5,open);ok(c.z>.4&&c.z<.55,'a long frame (tab in the background) is cut to a tenth of a second, no teleport');}

// ================= Drive (the class, fake game around it) =================
const fakeNav=(free)=>({at:free,path:(x0,z0,x1,z1)=>free(x1,z1)?[[x1,z1]]:null,nearest:(x,z)=>[x,z]});
function game(over={}){const toasts=[];const P={x:0,z:0,yaw:0,mode:'city',path:null,onArrive:null,act:null};const life=new Life({linked:false},()=>{});
  const free=over.free||((x,z)=>Math.abs(x)<200&&Math.abs(z)<200);let area='city';const exits=[];
  const h={scene:new THREE.Scene(),world:{nav:fakeNav(free)},groundY:()=>0,areaAt:(x,z)=>x<150?'city':'chapel',area:()=>area,P,cam:{yaw:0,pitch:.9,dist:30,loose:false},life,toast:m=>toasts.push(m),
    walkTo:(x,z,cb)=>{P.x=x;P.z=z;if(cb)cb();return true;},exits,busy:()=>false,onExit:e=>{h.exited=e;},...over};
  return {h,P,life,toasts,setArea:a=>area=a,exits};}
const getIn=(d,g)=>{d.toggle();const c=d.parked();if(!d.driving&&c){d.coming=null;g.P.x=c.x+2;g.P.z=c.z;d.toggle();}return d.driving;};
{const g=game();const d=new Drive(g.h);g.P.mode='office';d.toggle();ok(!d.driving,'🚗 indoors: he is never put in the car');d.coming=null;
  g.P.mode='city';ok(getIn(d,g)&&g.P.act&&g.P.act.hide&&g.P.act.drive,'🚗 outside: the car pulls up and he gets in (his figure is hidden in it)');
  d.keys.w=true;for(let i=0;i<60;i++)d.update(1/30);d.keys.w=false;ok(Math.hypot(g.P.x,g.P.z)>3&&g.P.x===d.car.x&&g.P.z===d.car.z,'W drives the car and he goes with it');
  const park=g.life.s.side.cars.tarell;ok(park&&isFinite(park.x),'the car is saved with the game while he drives');
  d.toggle();{const pk=g.life.s.side.cars.tarell;ok(!d.driving&&!g.P.act&&Math.hypot(g.P.x-pk.x,g.P.z-pk.z)<4&&Math.hypot(g.P.x-pk.x,g.P.z-pk.z)>1.5,'🚗 again: parked, he steps out beside it');}
  const saved=g.life.s.side.cars.tarell;g.P.x+=30;ok(getIn(d,g)&&Math.abs(d.car.x-saved.x)<1e-9,'🚗 later: he walks back to where it is parked and gets in');}
{const g=game();const d=new Drive(g.h);getIn(d,g);const cx=d.car.x;g.P.x+=50;d.update(1/30);ok(!d.driving&&g.P.x===cx+50&&g.life.s.side.cars.tarell.x===cx,'moved away by something else (travel, the Places menu): the car stays parked, he stays where he was put');}
{const g=game();const d=new Drive(g.h);getIn(d,g);g.P.mode='home';d.update(1/30);ok(!d.driving,'going indoors while in the car parks it');}
{const g=game();const d=new Drive(g.h);getIn(d,g);g.life.s.player='dion';g.P.x+=10;d.update(1/30);getIn(d,g);ok(d.driving&&g.life.s.side.cars.dion&&g.life.s.side.cars.tarell&&g.life.s.side.cars.dion!==g.life.s.side.cars.tarell,'Dion has his own car; Mr. Burrus\'s stays where he left it');}
{const g=game();const d=new Drive(g.h);getIn(d,g);g.exits.push({area:'city',to:'suburbs',x:d.car.x,z:d.car.z+8,go:[d.car.x,d.car.z+4]});d.keys.w=true;for(let i=0;i<120&&d.driving;i++)d.update(1/30);
  ok(g.h.exited&&g.h.exited.to==='suburbs'&&!d.driving,'driving up to an edge sign takes him on to the next area (car parked at the edge)');}
{const g=game();const d=new Drive(g.h);ok(d.onTap({x:5,z:5})===false,'a tap on foot is not taken by the car');getIn(d,g);ok(d.onTap({x:d.car.x,z:d.car.z+40})===true&&d.path,'a tap while driving sets the car driving there');
  for(let i=0;i<30*20&&d.path;i++)d.update(1/30);ok(!d.path&&Math.hypot(d.car.x-g.P.x,0)<1e-9,'it drives there by itself and stops');
  ok(d.onTap(null)===true,'a tap on the sky while driving is ignored, not a walk');}
{const g=game({free:(x,z)=>Math.abs(x)<1&&Math.abs(z)<1});const d=new Drive(g.h);ok(d.toggle()===false&&!d.driving&&g.toasts.some(t=>/No road near/.test(t)),'no room for the car anywhere near: it says so, nothing breaks');}
{const g=game();const d=new Drive(g.h);getIn(d,g);g.life.s.side.cars.tarell={x:'oops'};d.getOut();ok(isFinite(g.life.s.side.cars.tarell.x),'a broken saved spot is replaced when he parks');
  g.life.s.side='junk';ok(d.parked()===null&&typeof g.life.s.side==='object','a save with a broken side record does not crash the car');}

// what can go wrong (round 1)
{const g=game({inside:(x,z)=>z>20&&z<60});const d=new Drive(g.h);getIn(d,g);d.keys.w=true;for(let i=0;i<200;i++)d.update(1/30);d.keys.w=false;ok(d.car.z+CAR.hitLen/2<=20.01,'he can\'t drive into a walk-in building (Wayne Manor\'s hall, the chapel): it stops at the door');}
{const g=game();g.life.s.side={cars:{tarell:{x:0,z:0,yaw:0,area:'city'}}};g.P.x=.3;g.P.z=.2;const d=new Drive(g.h);d.update(1/30);ok(Math.hypot(g.P.x,g.P.z)>1.5&&!d.driving,'saved while sitting in the car: he loads in beside it, not inside it');
  const g2=game();g2.life.s.side={cars:{tarell:{x:0,z:0,yaw:0,area:'city'}}};g2.P.x=30;const d2=new Drive(g2.h);d2.update(1/30);ok(g2.P.x===30,'standing anywhere else he is not moved');}
{const L=new Life({linked:false});L.me.moodlets.push({k:'from_a_newer_build',left:3},null);let m;try{m=L.mood();}catch(e){m=null;}ok(m&&m.feel,'a moodlet this build does not know (an older or newer save) is skipped, never a crash');}
{const g=game();const d=new Drive(g.h);getIn(d,g);d.keys.w=true;d.update(1/30);d.getOut();ok(!d.keys.w&&!d.pad.throttle,'getting out lets go of the pedals and keys (no runaway car next time)');}

// ================= sideCore: the patrol =================
ok(heroRank(0).name==='Rookie'&&heroRank(59).i===0&&heroRank(60).i===1&&heroRank(10000).i===HERO_RANKS.length-1&&heroRank(undefined).i===0,'hero ranks by XP (Rookie → '+HERO_RANKS.at(-1)[1]+')');
ok(!crimesFor(0).some(c=>c.id==='gang'||c.id==='store')&&crimesFor(60).some(c=>c.id==='store')&&crimesFor(180).some(c=>c.id==='gang'),'harder calls unlock with rank (store robbery at Vigilante, gangs at partner)');
{const cr=CRIMES[0],ctx={xp:0,energy:70,moodScore:0,night:false};ok(chanceOf('batman',cr,ctx)>chanceOf('fight',cr,ctx)&&chanceOf('fight',cr,ctx)>chanceOf('talk',cr,ctx)-.2,'letting Batman lead is the safe bet');
  ok(chanceOf('fight',cr,{...ctx,energy:10})<chanceOf('fight',cr,{...ctx,energy:95}),'tired = worse in a fight');ok(chanceOf('talk',cr,{...ctx,moodScore:6})>chanceOf('talk',cr,{...ctx,moodScore:-6}),'a good mood talks people down better');
  ok(chanceOf('fight',cr,{...ctx,night:true})>chanceOf('fight',cr,ctx),'night (Batman\'s hours) helps');
  for(const a of APPROACHES)for(const c of CRIMES)for(const e of[0,100])for(const xp of[0,5000]){const p=chanceOf(a.k,c,{xp,energy:e,moodScore:e?9:-9,night:!!e});if(!(p>=.08&&p<=.97)){ok(false,'odds stay between 8% and 97% ('+a.k+' '+c.id+' '+p+')');}}
  const win=resolveCall(()=>0,'fight',cr,ctx),lose=resolveCall(()=>.999,'fight',cr,ctx);ok(win.ok&&win.xp>lose.xp&&!lose.ok&&lose.xp>0&&win.moodlet==='hero'&&lose.moodlet==='gotaway','a call: a win gives more XP than a loss, both give something');
  const h1=heroAfter(undefined,win),h2=heroAfter(h1,win),h3=heroAfter(h2,lose);ok(h1.cases===1&&h2.streak===2&&h3.streak===0&&h3.best===2&&h3.lost===1&&h3.xp===win.xp*2+lose.xp,'the record counts closed cases, losses, streaks and XP');
  ok(heroAfter({xp:55},win).rankUp,'crossing a rank says so');}
// ================= sideCore: the lab =================
ok(labLevel(0)===1&&labLevel(LAB_LEVELS[1])===2&&labLevel(1e6)===LAB_LEVELS.length,'science levels by XP');
ok(experimentsFor(1).every(e=>e.lvl===1)&&experimentsFor(5).length===EXPERIMENTS.length,'experiments unlock by level');
ok(EXPERIMENTS.every(e=>e.steps.length===3&&e.steps.every(s=>s.opts.length===3&&s.best>=0&&s.best<3&&/^"/.test(s.hint))),'every experiment: three steps, three choices, her hint, a right answer in range');
ok(new Set(EXPERIMENTS.map(e=>e.id)).size===EXPERIMENTS.length,'experiment ids are unique');
ok(stepChance(1,1,1)>stepChance(1,0,1)&&stepChance(5,0,1)>stepChance(1,0,1),'her hint is the safe choice; level makes the gambles better');
ok(labStep(()=>0,1,EXPERIMENTS[0].steps[0],1).ok&&!labStep(()=>.999,1,EXPERIMENTS[0].steps[0],0).ok,'a step succeeds or fails on the dice');
ok([0,1,2,3].map(s=>labGrade(s).k).join()==='boom,fizzle,success,breakthrough'&&labGrade(3).xp>labGrade(0).xp,'grades: explosion, fizzle, success, breakthrough');
{const a=labAfter(undefined,EXPERIMENTS[0],labGrade(3));ok(a.runs===1&&a.done.glow===1&&a.breakthroughs===1,'the lab record counts runs and breakthroughs');
  const b=labAfter({xp:LAB_LEVELS[1]-5},EXPERIMENTS[0],labGrade(2));ok(b.levelUp&&b.unlocked.includes('Clone stability check'),'a level up names what it unlocked');}
ok(Object.keys(SIDE_MOODLETS).every(k=>MOODLETS[k]===SIDE_MOODLETS[k]||MOODLETS[k]),'the new moodlets are in the game\'s table');
{const L=new Life({linked:false});for(const k of Object.keys(SIDE_MOODLETS))L.addMoodlet(k);let m;try{m=L.mood();}catch(e){m=null;}ok(m&&m.items.length>=4,'his mood works with the new moodlets on ('+(m&&m.feel)+')');}

// ================= Side (the class, fake game around it) =================
function sgame(over={}){const g=game(over);const dlg={open:false,d:null,f:null};const P=g.P;
  const fig=()=>{const o=new THREE.Group();o.userData.setPose=()=>{};return o;};
  Object.assign(g.h,{makeFigure:fig,labelSprite:()=>new THREE.Object3D(),deco:{cape(){},cowl(){},bat(){}},places:{byId:id=>id==='stephanie_lab'?{id,x:420,z:40}:id==='batman'?{id:'batman'}:null},
    later:(f)=>f(),openDialogue:(d,f)=>{dlg.open=true;dlg.d=d;dlg.f=f;dlg.view=null;},closeDialogue:()=>{dlg.open=false;},dlgOpen:()=>dlg.open,night:()=>false,advance:()=>{},
    goTo:(x,z)=>{P.x=x;P.z=z;},wayTo:id=>{g.h.traveled=id;},lift:()=>{g.h.traveled='lift';},stopCar:()=>{},driving:()=>false});
  const pick=(label)=>{const o=(dlg.view||dlg.d.options).find(o=>o.label.includes(label));if(!o)return null;if(o.end){dlg.open=false;return null;}const r=dlg.f(o);if(r&&r.opts&&r.opts.length)dlg.view=r.opts;return r;};
  return {...g,dlg,pick};}
{const g=sgame();const s=new Side(g.h);const mk=who=>({who,text:'hi',options:[{label:'What?'},{label:'Goodbye',end:true}]});
  const d=s.dress(mk('BATMAN — Tactical Strategist'));ok(d.options[1].k==='side:patrol'&&d.options.at(-1).end,'Batman\'s dialogue: "Go on patrol" goes in before Goodbye');
  s.dress(d);ok(d.options.filter(o=>o.k==='side:patrol').length===1,'dressing twice never doubles it');
  g.P.mode='home';g.P.home='lab';ok(s.dress(mk('S.T.E.P.H.A.N.I.E. — Scientist · lab outfit')).options.some(o=>o.k==='side:lab'),'S.T.E.P.H.A.N.I.E. in the lab: "Run an experiment"');
  g.P.mode='office';ok(!s.dress(mk('S.T.E.P.H.A.N.I.E. — Scientist')).options.some(o=>o.k),'in the office she is at work: no lab option there');
  g.P.mode='city';for(const who of['Batman Jones — jogger','Ms. Batmanova — dog walker','A.R.A. — Chief of Staff','S.T.E.P.H.A.N.I.E.\'s robot — helper','🚨 Mugging','Wayne — builder'])ok(!s.dress(mk(who)).options.some(o=>o.k),'no activity for "'+who+'"');
  ok(s.dress(null)===null&&s.dress({who:'BATMAN — x'}).options===undefined,'a dialogue with no options is left alone');
  ok(s.pick({label:'Goodbye',end:true})===false&&s.pick({k:'speak'})===false&&s.pick({k:'app:lab'})===false,'other picks (Speak, the app, Goodbye) are not taken');}
// patrol, start to finish
{const g=sgame();const s=new Side(g.h);g.P.x=0;g.P.z=0;g.setArea('city');s.pick({k:'side:patrol'});ok(s.patrol&&s.patrol.state==='travel'&&!g.h.traveled,'patrol downtown: it starts where he is');
  s.update(.1);const c=s.patrol.call;ok(c&&s.patrol.state==='call'&&Math.hypot(c.x,c.z)>=34&&g.h.scene.children.includes(c.g),'a call comes in, somewhere he has to go to ('+Math.round(Math.hypot(c.x,c.z))+' m), on the map');
  ok(s.bat&&s.bat.visible,'Batman rides along');
  g.P.x=c.x+1;g.P.z=c.z;s.update(.1);ok(g.dlg.open&&s.patrol.state==='confront'&&g.dlg.d.options.length===4,'getting there opens the choice: fight, talk, let Batman lead, back off');
  const before=g.life.me.needs.fun;const r=g.pick('Let Batman lead');ok(r&&/hero XP/.test(r.text)&&s.hero.xp>0&&(s.hero.cases+(s.hero.lost||0))===1,'handling it writes the record: '+r.text.split('\n').pop());
  ok(g.life.me.needs.fun>before,'a call is fun');ok(g.life.rel('batman').friend>0,'it builds his friendship with Batman');
  const again=g.pick('Next call');ok(s.patrol&&s.patrol.call&&s.patrol.call!==c&&!g.scene?.children?.includes?.(c.g),'"Next call": the old one is cleared, a new one comes in');
  ok(!g.h.scene.children.includes(c.g),'the finished call\'s beacon is gone from the map');
  g.P.x=s.patrol.call.x+1;g.P.z=s.patrol.call.z;s.update(.1);g.pick('Back off');ok(!g.dlg.open&&s.patrol.state==='call','backing off: the dialogue closes, the call stays');
  s.update(.1);ok(!g.dlg.open,'and it does not pop straight back up while he stands there');for(let i=0;i<90;i++)s.update(.1);ok(g.dlg.open,'after a few seconds there, he is asked again');g.dlg.open=false;s.patrol.state='call';
  g.P.x=0;g.P.z=0;const lost=s.hero.lost||0;s.patrol.call.left=.05;s.update(.1);ok((s.hero.lost||0)===lost+1&&!s.patrol.call,'the timer runs out: the suspect got away, it counts as lost');
  g.setArea('suburbs');s.update(.1);ok(!s.patrol&&!s.bat.visible,'leaving the city ends the patrol, Batman goes home');}
{const g=sgame();const s=new Side(g.h);g.P.mode='cave';g.setArea('empirewood');s.startPatrol();ok(g.h.traveled==='tower'&&s.patrol.state==='travel','in the Batcave: a waypoint downtown first');
  s.update(.1);ok(s.patrol.state==='travel','no call until he is there');g.P.mode='city';g.setArea('city');s.update(.1);ok(s.patrol.state==='call','in the city: the first call');}
{const g=sgame({free:(x,z)=>Math.abs(x)<5&&Math.abs(z)<5});const s=new Side(g.h);g.setArea('city');s.startPatrol();s.update(.1);ok(s.patrol.state==='idle'&&!s.patrol.call,'nowhere reachable for a call: it waits, nothing breaks');}
// the lab, start to finish
{const g=sgame();const s=new Side(g.h);g.P.mode='home';g.P.home='lab';g.setArea('empirewood');s.pick({k:'side:lab'});ok(g.dlg.open&&/S\.T\.E\.P\.H\.A\.N\.I\.E\./.test(g.dlg.d.who)&&g.dlg.d.options.some(o=>o.sideExp==='glow')&&!g.dlg.d.options.some(o=>o.sideExp==='alien'),'the lab: he walks to her bench, picks from the experiments his level allows');
  const fun=g.life.me.needs.fun;g.pick('Glow serum');ok(g.P.act&&g.P.act.emote==='interact','he works at the bench (his character plays it)');
  let r;for(let i=0;i<3;i++){const step=EXPERIMENTS[0].steps[i];r=g.pick(step.opts[step.best]);}
  ok(r&&/science XP/.test(r.text)&&s.labState.runs===1&&s.labState.xp>0&&!g.P.act,'three steps, then the result and the XP; he steps back from the bench');
  ok(g.life.me.needs.fun>fun&&g.life.rel('stephanie_lab').friend>0,'it is fun and builds his friendship with her');
  g.pick('Another one');ok(g.dlg.open&&s.lab&&s.lab.state==='choose','"Another one": back to the list');
  g.pick('Robot');g.dlg.open=false;s.update(.1);ok(!s.lab&&!g.P.act&&s.labState.runs===1,'walking away mid-experiment shelves it: nothing half-done is saved');}
{const g=sgame();const s=new Side(g.h);g.P.mode='city';s.startLab();ok(g.h.traveled==='lab'&&s.lab.state==='travel','away from the lab: a waypoint to her house first');g.P.mode='home';g.P.home='lab';s.update(.1);ok(g.dlg.open&&s.lab&&s.lab.state==='choose','in the lab: the experiment list');}
{const g=sgame();const s=new Side(g.h);g.life.s.side=5;ok(s.hero&&s.labState&&typeof g.life.s.side==='object','a broken side record in the save is replaced, not a crash');ok(/Rookie/.test(s.summary()),'summary: '+s.summary());}

// what can go wrong (round 2)
{const g=game();const d=new Drive(g.h);getIn(d,g);const t0={...g.life.s.side.cars.tarell};g.life.s.player='dion';g.P.x+=40;d.update(1/30);
  ok(!g.life.s.side.cars.dion&&Math.abs(g.life.s.side.cars.tarell.x-t0.x)<1e-9,'switching to Dion mid-drive: Mr. Burrus\'s car stays his, parked where he left it; Dion gets none by accident');}
{let ppl=[];const g=game({people:()=>ppl});const d=new Drive(g.h);getIn(d,g);const c=d.car;ppl=[[c.x+Math.sin(c.yaw)*4,c.z+Math.cos(c.yaw)*4]];const z0=[c.x,c.z];d.keys.w=true;for(let i=0;i<60;i++)d.update(1/30);
  ok(Math.hypot(d.car.x-z0[0],d.car.z-z0[1])<.5,'someone standing in front: the car waits instead of driving through them');ppl=[];for(let i=0;i<60;i++)d.update(1/30);d.keys.w=false;ok(Math.hypot(d.car.x-z0[0],d.car.z-z0[1])>2,'they move: it goes');}
{const g=game();const s=new Side(sgame().h);const d0={who:'BATMAN — x',options:[{label:'Goodbye',end:true}]};s.dress(d0);s.patrol={state:'call'};s.dress(d0);ok(d0.options.filter(o=>o.k&&o.k.startsWith('side:')).length===1&&d0.options[0].k==='side:endpatrol','the same dialogue shown again mid-patrol: one option, the right one (End the patrol)');}

// what can go wrong (round 3)
{const g=sgame();g.h.exits=[{area:'city',x:0,z:0}];const s=new Side(g.h);g.setArea('city');let near=0;for(let i=0;i<40;i++){const sp=s.callSpot();if(sp&&Math.hypot(sp[0],sp[1])<18)near++;}ok(near===0,'a call never comes in next to an edge sign');}
{const g=sgame();const s=new Side(g.h);g.setArea('city');s.startPatrol();s.update(.1);const c=s.patrol.call;let disposed=0;c.g.traverse(o=>{if(o.material)o.material.addEventListener('dispose',()=>disposed++);});s.clearCall();ok(disposed===2&&!g.h.scene.children.includes(c.g),'a finished call frees its beacon (its own ring and beam materials only)');}

console.log(fails?`\n${fails} FAILED`:'\nALL PASS');process.exit(fails?1:0);
