// The port's places when he uses them (portIn.js): the bar, the hiring window, the time clock, the machines. The work itself is shifts.js; this is who
// says what, the ring that shows where the next job is, and the welders' sparks. h: what main.js owns (see the hook there).
import * as THREE from 'three';
import {CAREERS,hr} from './sim.js';import {ladder} from './career.js';import {ON} from './pageSwitch.js';
import {Shift,OUT,JOBS,SHIFTS,STEPS} from './shifts.js';
const HIRE={pwhire:['docks','Hiring window'],pwdesk:['plant','Reception'],pwforeman:['ware','Shift office']};
const AT={dockhall:'docks',works:'plant',ware7:'ware'};
const TUNES=['Harbor Lights','Long Way Down the River','Two Left Boots','Midnight in Westgate','The Ballad of Crane Six'];
export class PortAct{
  constructor(h){this.h=h;this.shift=new Shift({...h,clock:u=>this.clock(u)});this.t=0;}
  say(who,text,label='Step back'){this.h.dialog({who,text,options:[{label,end:true}]},()=>({text:''}));}
  use(it,key){const h=this.h,S=this.shift;h.face(it);
    if(key==='pwbar'){h.act('use',1);return h.food(it,key);}
    if(HIRE[key])return this.hire(...HIRE[key]);if(key==='pwclock')return this.clock(it);if(key==='pwboard')return this.board();
    if(key==='pwdarts')return S.darts(tot=>{h.life.fill({fun:14,social:4});h.life.save();h.status(tot>=100?`🎯 ${tot} with three darts. The whole bar saw that.`:tot>=45?`🎯 ${tot} with three darts. Respectable.`:`🎯 ${tot} with three darts. Stand a bit closer next time.`,3600);});
    if(key==='pwjuke')return h.dialog({who:'The jukebox',text:'A quarter a song. The buttons are sticky.',options:[...TUNES.map(n=>({label:'🎵 '+n,k:n})),{label:'Leave it',end:true}]},op=>{if(!op.k)return {text:''};h.life.fill({fun:10});h.life.save();h.close();h.act('dance',6);h.status('🎵 '+op.k,3000);return {text:'',opts:[]};});
    if(key==='pwvest'){h.act('use',1.2);return h.status(S.on?'🦺 Vest on, hat on. You look the part.':'🦺 Hi-vis vests and hard hats, every size but yours.',2800);}
    if(key==='pwshow'){h.act('lookaround',2);return this.say('The car they build','The Empire Coupé, straight off the line behind that wall. The paint is still curing; you can smell it. One comes off every few minutes, all day long.');}
    if(S.wants(key))return S.open(it);
    h.act('lookaround',2);if(S.on)return h.status(S.next?`Not this one. ${JOBS[S.next].icon} ${JOBS[S.next].do} first.`:'All your jobs are done. Clock out.',3000);
    const j=h.sim().job(),mine=j&&AT[h.venue()&&h.venue().id]===j.career;return h.status(mine?'Clock in first. The time clock is by the way in.':`${it.name}. That is for the people on shift. They are hiring.`,3200);}
  hire(career,who){const h=this.h,S=h.sim(),c=CAREERS[career],j=S.job(),mine=j&&j.career===career,L=mine?j.level:0;h.act('talk',1.6);
    const info=`${c.levels.map(([n,p])=>`${n}, $${p} a shift`).join('; ')}. ${hr(c.start)} to ${hr(c.end)}. You clock in, you do ${STEPS} jobs with your own hands, you clock out.`;
    h.dialog({who,text:mine?`${ladder(c,j)[L][0]}, ${L<ladder(c,j).length-1?`${Math.round(j.perf)}% of the way to ${ladder(c,j)[L+1][0].toLowerCase()}`:L===3&&ON.career?'and the road splits from here: pick your way up on the Career page':'and there is nobody above you'}. ${j.shifts} shift${j.shifts===1?'':'s'} so far.`:j?`You already work for ${CAREERS[j.career].name}. You would be leaving that.`:'We can always use another pair of hands.',
      options:[...(mine?[{label:'🚪 I quit',k:'quit'}]:[{label:`💼 Take the job: ${c.levels[0][0]}`,k:'take'}]),{label:'📋 What is the work?',k:'info'},{label:'Not today',end:true}]},op=>{const bye=[{label:'Thanks',end:true}];
      if(op.k==='take'){const r=S.apply(career);if(r.ok)h.act('nod',1.4);return {text:r.ok?r.text+' The time clock is right there when your shift starts.':r.text,opts:bye};}
      if(op.k==='quit'){if(this.shift.on)return {text:'Finish the shift first.',opts:bye};S.quit();return {text:'Sorry to lose you. Leave the vest.',opts:bye};}
      return {text:info,opts:mine?bye:[{label:'💼 Take the job',k:'take'},{label:'Not today',end:true}]};});}
  clock(){const h=this.h,S=this.shift,sim=h.sim(),j=sim.job(),career=AT[h.venue()&&h.venue().id];h.act('use',1.2);
    if(S.on&&S.career!==career)return this.say('The time clock','You are clocked in somewhere else.');
    if(S.on){const left=S.left;return h.dialog({who:'The time clock',text:left?`${left} job${left===1?'':'s'} still to do. Clock out now and you are paid for what you did.`:'Every job done. Punch out.',options:[{label:left?'🕐 Clock out early':'🕐 Clock out',k:'out'},...(left?[{label:'Back to work',end:true}]:[])]},()=>{const r=S.finish();h.life.save();if(r.ok)h.act(/Promoted/.test(r.text)?'cheer':'nod',2);return {text:r.text,opts:[{label:'Good shift',end:true}]};});}
    if(!j||j.career!==career)return this.say('The time clock',`A slot for a card with your name on it. There is no card with your name on it.${career?' Ask about a job first.':''}`);
    const r=S.start(career);this.say('The time clock',r.ok?`Clunk. ${r.text}`:r.text,r.ok?'🦺 To work':'Step back');}
  board(){const h=this.h,j=h.sim().job();this.say('The shift board',j&&j.career==='docks'?`Your name is up for ${hr(CAREERS.docks.start)}. Under it: ${SHIFTS.docks.tasks.map(t=>JOBS[t].do.toLowerCase()).join(', ')}.`:'Gangs, berths and names on brass hooks. Every name has a ship next to it.');}
  // every frame: the panel, the ring on the floor where the next job is, the sparks in the weld cell
  update(dt){const h=this.h,S=this.shift;S.update(dt);this.t+=dt;const V=h.venue(),O=V&&V.id==='works'&&V.home.sparks;if(O||this.sp)this.spark(dt,O);
    let m=null;if(S.on&&!S.job&&!(h.P.path&&h.P.path.length)){const J=S.next&&JOBS[S.next],o=J&&OUT[J.at];if(o){if(!V&&h.inPort())m=o.at;}else if(V&&V.id===SHIFTS[S.career].venue){const u=h.useOf(J?J.at:'pwclock');if(u)m=u.go;}}
    if(!m){if(this.ring)this.ring.visible=false;return;}
    if(!this.ring){const mk=(a,b,o)=>{const q=new THREE.Mesh(new THREE.RingGeometry(a,b,40),new THREE.MeshBasicMaterial({color:0xffd24a,transparent:true,opacity:o,depthWrite:false,side:THREE.DoubleSide}));q.rotation.x=-Math.PI/2;return q;};this.ring=new THREE.Group();this.ring.name='shift-ring';this.ring.userData.noMerge=true;this.ring.add(mk(.42,.5,.9),mk(.2,.24,.7));h.scene.add(this.ring);}
    this.ring.visible=true;this.ring.position.set(m[0],h.ground(m[0],m[1])+.03,m[1]);this.ring.scale.setScalar(1+.12*Math.sin(this.t*3.4));}
  spark(dt,O){const N=240;if(!this.sp){const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.BufferAttribute(new Float32Array(N*6),3));const m=new THREE.LineSegments(g,new THREE.LineBasicMaterial({color:0xffc56a,transparent:true,opacity:.95,depthWrite:false,blending:THREE.AdditiveBlending}));m.frustumCulled=false;m.userData.noMerge=true;m.name='sparks';const d=new THREE.Points(g,new THREE.PointsMaterial({color:0xffe2a8,size:.045,transparent:true,opacity:.9,depthWrite:false,blending:THREE.AdditiveBlending}));d.frustumCulled=false;d.userData.noMerge=true;m.add(d);this.h.scene.add(m);this.sp={m,p:[],i:0};}
    const s=this.sp,a=s.m.geometry.attributes.position;s.m.visible=!!O;if(!O){s.p.length=0;return;}
    if(O.on)for(let n=0;n<5;n++){const q=O.list[Math.floor(Math.random()*O.list.length)],k=Math.random()*6.283,v=1+Math.random()*2.6;s.p[s.i++%N]={x:q.x,y:q.y,z:q.z,vx:Math.cos(k)*v,vy:.6+Math.random()*2.4,vz:Math.sin(k)*v,l:.35+Math.random()*.5};}
    for(let i=0;i<N;i++){const q=s.p[i];if(!q||q.l<=0){a.setXYZ(i*2,0,-99,0);a.setXYZ(i*2+1,0,-99,0);continue;}q.l-=dt;q.vy-=9.8*dt;q.x+=q.vx*dt;q.y+=q.vy*dt;q.z+=q.vz*dt;if(q.y<.03){q.y=.03;q.vy*=-.35;}a.setXYZ(i*2,q.x,q.y,q.z);a.setXYZ(i*2+1,q.x-q.vx*.05,q.y-q.vy*.05,q.z-q.vz*.05);}a.needsUpdate=true;}
}
