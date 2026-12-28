// The Velvet Crown and Lyman Records when he uses them (plans nightIn.js, money nightSim.js): the show, tipping, the bar, the booths, the DJ, the cameras;
// a song from the first line to the release. Performers wear full stage costumes and dance ordinary dances; nobody under 18 gets past the rope.
// h: what main.js owns (see the hook there).
import * as THREE from 'three';
import {NightSim,TIPS,FEES,STEPS,verdict,worth} from './nightSim.js';
import {crownPlan} from './nightIn.js';import {Guests,seated} from './guests.js';import {beamMat,CLOCK} from './glowAct.js';import {clubOf} from './clubStaff.js';import {ClubFloor} from './clubFloor.js';
const PI=Math.PI;
const COL=[0xff2f8e,0x7a3cff,0xffb03a,0x2fb8ff];
const DRINKS=[['Old Fashioned',18],['The Velvet Crown',24],['Ginger beer, no alcohol',8],['Sparkling water',6]],BOTTLES=[['Champagne, with sparklers',400],['Cognac, the old one',900],['Every bottle in the crown',2500]];
const usd=n=>'$'+Math.round(n).toLocaleString('en-US');
export const NAMES=['Crown Heavy','Harbor Lights Out','East Avenue','Nobody Told Me','Gold on the Wall','Midnight Paper','Two Phones','Sunday Suit','Still Here','Ring Road'];
export class NightAct{
  constructor(h){this.h=h;this.t=0;this.bills=null;this.floor=new ClubFloor({...h,use:(it,k)=>this.use(it,k),seats:()=>this.seats(crownPlan(),x=>x,z=>z,0)});}
  // who is on the stages right now (clubFloor.js)
  get cast(){return this.floor.stage;}
  isUp(){return clubOf(this.h.sim()).open(this.h.hour());}
  get sim(){return clubOf(this.h.sim()).night;}
  say(who,text,label='Step back'){this.h.dialog({who,text,options:[{label,end:true}]},()=>({text:''}));}
  // ---- the room goes up (venues.js plan.moves): the lights and the cast; gives back what moves them
  open(home,X,Z,plan){const g=new THREE.Group(),y=home.floors[0].y,H=this.h;g.name='crown-show';g.userData.noMerge=true;home.root.add(g);this.close();
    // the light of the show: soft cones from the truss, a pool of colour on the stage and the floor. Drawn, not lit: no extra lamps to pay for
    const cone=new THREE.CylinderGeometry(.10,1.15,5,28,1,true).translate(0,-2.5,0),cones=COL.flatMap((c,i)=>[0,1].map(k=>{const m=new THREE.Mesh(cone,beamMat(c,5));m.position.set(X(-7+i*2+k*.9),y+5.1,Z(-3.2+k*4));m.userData.p=i*1.7+k;g.add(m);return m;}));
    const dot=dotMap(),pool=COL.map((c,i)=>{const m=new THREE.Mesh(new THREE.PlaneGeometry(4.6,4.6).rotateX(-Math.PI/2),new THREE.MeshBasicMaterial({color:c,map:dot,transparent:true,opacity:.3,blending:THREE.AdditiveBlending,depthWrite:false}));m.position.y=y+(i<2?1.05:.65);m.userData.i=i;g.add(m);return m;});
    // the carpet of the big room: fans and crowns in old gold and wine, repeated wall to wall inside its marble border
    const cp=new THREE.Mesh(new THREE.PlaneGeometry(28.6,14.1).rotateX(-Math.PI/2),new THREE.MeshStandardMaterial({map:carpetMap(28.6/1.7,14.1/1.7),roughness:1}));cp.position.set(X(-4),y+.004,Z(.75));cp.receiveShadow=true;g.add(cp);
    // the room's guests: round the stages, at the bar, in the booths, a few on their feet by the tables. Two chairs at the big stage, one at the round one, a booth and the middle of the bar stay his
    const L=this.seats(plan,X,Z,y);this.crowd=new Guests(g,this.h.anims,L,9,'crownIn');
    this.on={home,X,Z,y,g,cones,pool};this.floor.open(this.on,this.crowd);return dt=>this.show(dt);}
  // the chairs that are taken on a night, the same every night
  seats(plan,X,Z,y){const own=[[-1.5,4.7],[-6.5,4.7],[-7.5,2.2],[6.7,3.6],[-15.8,-1.2],[-15.8,1.2]],f=plan.floors[0],L=seated(f.items,X,Z,y,{fill:.93,seed:17,act:'watch',keep:(x,z,t)=>z<-7||z>8.5||(t.key==='nlBooth'&&Math.abs(t.z-2.7)<.1)||own.some(q=>Math.hypot(q[0]-x,q[1]-z)<.7)});
    for(const [x,z,w] of [[-12.7,-3.75,PI],[-11.6,-5.4,-1.9],[-13.8,-5.4,1.9],[-13.75,6.8,1.9],[-12.4,7.4,PI],[1.0,5.6,-2.3],[1.5,6.4,-2.2],[-10.2,.6,1.4],[13.1,5.4,2.2],[-2.6,7.4,PI],[-5.0,7.6,PI]])L.push({x:X(x),y,z:Z(z),yaw:w,do:'stand'});return L;}
  close(){this.floor.close();if(this.crowd)this.crowd.close();this.crowd=null;if(this.bills){this.bills.m.removeFromParent();this.bills=null;}this.on=null;}
  show(dt){const o=this.on;if(!o)return;this.t+=Math.min(dt,.1);const t=this.t,up=this.isUp();CLOCK.value=t;
    for(const m of o.cones){m.visible=up;m.rotation.x=.34*Math.sin(t*.55+m.userData.p);m.rotation.z=.42*Math.sin(t*.41+m.userData.p*2);}
    for(const m of o.pool){const i=m.userData.i,a=t*(.35+i*.07)+i*1.6;m.visible=up;m.position.x=o.X(i<2?-4+2.2*Math.sin(a):4.9+.7*Math.sin(a));m.position.z=o.Z(i<2?-.8+3*Math.cos(a*.8):1.6+.7*Math.cos(a*.9));m.material.opacity=.24+.10*Math.sin(t*4.2+i);}
    this.floor.tick(dt);
    if(this.crowd){this.crowd.up=up;this.crowd.tick(dt);}this.rain(dt);}
  // money in the air: paper that tumbles, slides sideways and settles
  rain(dt){const b=this.bills;if(!b)return;b.t+=dt;const M=new THREE.Matrix4(),Q=new THREE.Quaternion(),E=new THREE.Euler(),one=new THREE.Vector3(1,1,1),v=new THREE.Vector3();let live=0;
    b.p.forEach((p,i)=>{const s=b.t-p.d;if(s<0){M.makeScale(0,0,0);live++;}else{const y=s<.9?p.y+1.9*s-1.05*s*s:Math.max(p.y1,p.y+.86-(s-.9)*.85);const down=y<=p.y1+.001;if(!down)live++;else p.s=p.s??s;const k=p.s??s;v.set(p.x+p.vx*Math.min(k,1.4)+.13*Math.sin(k*5+p.a),y+.004*(i%5),p.z+p.vz*Math.min(k,1.4)+.10*Math.cos(k*4+p.a));E.set(down?0:k*p.a,p.a*3+k,down?0:k*2.1);Q.setFromEuler(E);M.compose(v,Q,one);}b.m.setMatrixAt(i,M);});
    b.m.instanceMatrix.needsUpdate=true;if(!live&&b.t>14){b.m.removeFromParent();b.m.dispose();this.bills=null;}}
  throwMoney(n){const o=this.on;if(!o)return;if(this.bills)this.bills.m.removeFromParent();const N=Math.min(90,14+Math.round(n/6)),m=new THREE.InstancedMesh(new THREE.PlaneGeometry(.155,.066,3,1).rotateX(-Math.PI/2),new THREE.MeshStandardMaterial({map:billMap(),roughness:.8,side:THREE.DoubleSide}),N);m.frustumCulled=false;m.userData.noMerge=true;o.g.add(m);
    const P=this.h.P,to=this.cast.reduce((a,c)=>{const d=Math.hypot(P.x-c.fig.position.x,P.z-c.fig.position.z);return d<a[1]?[c,d]:a;},[null,1e9])[0],dx=(to?to.fig.position.x:o.X(-4))-P.x,dz=(to?to.fig.position.z:o.Z(2))-P.z,L=Math.hypot(dx,dz)||1;
    this.bills={m,t:0,p:Array.from({length:N},(_,i)=>{const s=(Math.random()-.5)*1.3,v=.55+Math.random()*1.25;return {d:.35+i*.045,x:P.x+dx/L*.4,z:P.z+dz/L*.4,y:o.y+1.45,y1:o.y+(to?to.y:0)+.012,vx:dx/L*v*Math.min(1.5,L/2)+dz/L*s,vz:dz/L*v*Math.min(1.5,L/2)-dx/L*s,a:1+Math.random()*4};})};this.rain(0);return to;}
  // ---- taps
  use(it,key){const h=this.h,s=h.sim(),me=s.me,N=this.sim,bye=[{label:'Nice',end:true}],up=this.isUp(),mine=me==='dion',buy=(c,fill,mood)=>{if(!s.spend(me,c))return false;h.life.fill(fill,mood);h.life.save();return true;};h.face(it);
    if(key==='nltip'||key==='nlseat'||key==='nlstage'||key==='nlpodium'){if(!up)return this.say('The stage','House lights on, chairs up. The show runs from seven at night to four in the morning.');
      const who=this.cast.length?this.cast.reduce((a,c)=>{const d=Math.hypot(h.P.x-c.fig.position.x,h.P.z-c.fig.position.z);return d<a[1]?[c,d]:a;},[null,1e9])[0]:null;
      return h.dialog({who:who?who.name:'The stage',text:'Lights down, bass up, sequins everywhere. The house rule is on a brass plate: look, clap, tip, hands to yourself.',options:[...TIPS.map(n=>({label:n>=100?`💸 Make it rain, ${usd(n)}`:`💵 Tip ${usd(n)}`,k:n})),{label:'👏 Clap',k:'clap'},{label:'Enjoy the show',end:true}]},op=>{
        if(op.k==='clap'){h.life.fill({fun:8});h.act('cheer',2.4);return {text:'You clap with the room. She takes a bow without missing a beat.',opts:bye};}
        if(!buy(op.k,{fun:Math.min(30,6+op.k/12),social:6},'laugh'))return {text:`That is ${usd(op.k)} and you have ${usd(s.cash(me))}.`,opts:bye};N.tip(op.k);h.life.save();h.close();h.act('offer',1.4);this.throwMoney(op.k);h.status(op.k>=500?'💸 Five hundred in the air. The whole room turns round.':op.k>=100?'💸 It comes down like confetti.':'💵 Tucked under the edge of the stage. A wink back.',3200);return {text:'',opts:[]};});}
    if(key==='nlbar')return this.order('The bar','What are you drinking?',DRINKS,c=>({fun:10,social:5,bladder:-10}));
    if(key==='nlbottle'||key==='nlbooth')return this.order(key==='nlbooth'?'The booth host':'Bottle service','Velvet rope, your own table, and the sparklers come with it.',BOTTLES,c=>({fun:34,social:22,bladder:-12}),'cheer');
    if(key==='nlcigar')return this.say('The humidor','Cedar drawers, brass labels, sixty-eight percent on the dial. Dion’s own shelf has a lock.');
    if(key==='nldance'){h.life.fill({fun:18,energy:-6,social:8});h.life.save();h.act('dance',7);return h.status(up?'🕺 The floor lights up under you.':'🕺 No music, no crowd, all yours.',2800);}
    if(key==='nldj')return h.dialog({who:'The DJ booth',text:up?'Two decks, four faders and a hand up for silence. What do you want to hear?':'The decks are under a cloth until seven.',options:up?[...NAMES.slice(0,4).map(n=>({label:'🎵 '+n,k:n})),{label:'Leave it',end:true}]:[{label:'Step back',end:true}]},op=>{h.life.fill({fun:9});h.close();h.act('dance',5);h.status('🎵 '+op.k,2800);return {text:'',opts:[]};});
    if(key==='nlcoat')return this.say('Coat check','Number forty-one. Lose the ticket and you go home in someone else’s coat.');
    if(key==='nlcams')return this.say('Security','Nine screens: the door, the floor, the bar, the vault, the alley. Two people who never smile watch all nine.');
    if(key==='nlvanity')return this.say('A mirror with lights','Pins, powder, a needle and thread, three good-luck cards tucked in the frame. Knock before you come in.');
    if(key==='nlcost')return this.say('The costume rail','Sequins, feathers, tailcoats and capes, each with a name tag and a mended seam. Every one weighs more than it looks.');
    if(key==='nldesk'||key==='nlcount'){if(!mine)return this.say(key==='nldesk'?"Dion's desk":'The counting room',key==='nldesk'?'A ledger, closed. A gold pen on top of it. Not yours.':'Counters whirring, bands snapping. The guard clears his throat.');
      const main=()=>[{label:`💰 Take the money home, ${usd(N.tally())}`,k:'take'},{label:'🚪 The price at the door',k:'fee'},{label:'Close the book',end:true}],text=()=>{const C=clubOf(s);return `${usd(N.tally())} in the safe. `+(C.s.shut?'The club is closed, so nobody is paying.':`The door is ${usd(N.s.fee)}, which brings about ${C.lines().heads} people a night with who you have on.`);};
      return h.dialog({who:'The Velvet Crown, the books',text:text(),options:main()},op=>{if(op.k==='take'){const n=N.collect();if(n)s.pay(me,n);h.life.save();return {text:n?`${usd(n)}, banded and counted twice.`:'The safe is empty. Give it a night.',opts:main()};}if(op.k==='fee')return {text:'What do they pay to get in?',opts:[...FEES.map(f=>({label:usd(f)+(f===N.s.fee?' · now':''),k:'f'+f})),{label:'Back',k:'b'}]};if(/^f\d/.test(op.k)){N.setFee(+op.k.slice(1));h.life.save();}return {text:text(),opts:main()};});}
    return this.label(it,key,s,me,N,mine);}
  order(who,text,list,fill,act='drink'){const h=this.h,s=h.sim(),up=this.isUp(),free=list===DRINKS&&!!(s.stand&&s.stand.perks().free);if(!up)return this.say(who,'We open at seven. Water I can do.');const opts=()=>[...list.map(([n,c],i)=>({label:`${n} · ${free?'on the house':usd(c)}`,k:i})),{label:'Nothing, thanks',end:true}];
    h.dialog({who,text,options:opts()},op=>{const [n,c0]=list[op.k],c=free?0:c0;if(c&&!s.spend(s.me,c))return {text:`That is ${usd(c)} and you have ${usd(s.cash(s.me))}.`,opts:opts()};clubOf(s).take(list===DRINKS?'drinks':'bottles',c*.5);h.life.fill(fill(c),'laugh');h.life.save();h.act(act,3);return {text:c>=400?`${n}. Sparklers, a parade, and everybody looking to see who it is.`:`${n}. Cold glass, heavy napkin.`,opts:opts()};});}
  // ---- Lyman Records
  label(it,key,s,me,N,mine){const h=this.h,bye=[{label:'Got it',end:true}],WHERE={words:'the keyboard in the writing room upstairs',beat:'the beat desk in Studio B',vocal:'the microphone in the booth',mix:'the big desk in Studio A',release:'the front desk'},DO={words:['lbwrite','✍️ Write the words','Four lines crossed out, one kept, and then it comes all at once.'],beat:['lbbeat','🥁 Build the beat','Joaquin le Chien leans over, moves one snare, nods.'],vocal:['lbmic','🎤 Cut the vocal','Red light on. Third take, eyes shut. That is the one.'],mix:['lbmix','🎚️ Mix it','Up a hair, down a hair, then you play it in the car park to be sure.']},g=N.song(me),nx=N.next(me);
    const line=()=>g?`“${g.name}” so far: ${STEPS.filter(k=>g[k]!=null).join(', ')}. Next: ${WHERE[N.next(me)]}.`:'Every song starts at the keyboard in the writing room upstairs.';
    const step=STEPS.find(k=>DO[k][0]===key);
    if(step){if(step!==nx)return this.say(it.name,line());return h.dialog({who:it.name,text:step==='words'?'A blank page and a good chair. What is it called?':`“${g.name}” is on the desk.`,options:[...(step==='words'?[...NAMES].sort(()=>Math.random()-.5).slice(0,4).map(n=>({label:'✍️ '+n,k:n})):[{label:DO[step][1],k:'go'}]),{label:'Not now',end:true}]},op=>{const r=N.step(me,step,s.skillLv?s.skillLv(me,step==='mix'||step==='beat'?'mechanical':'charisma')||0:0,step==='words'?op.k:undefined);if(!r.ok)return {text:line(),opts:bye};h.life.fill({fun:14,energy:-8});h.life.save();h.act(step==='vocal'?'talk':'use',4);return {text:`${DO[step][2]} ${r.q>=80?'It is special.':r.q>=55?'It works.':'It will do.'} Next: ${WHERE[r.next]}.`,opts:bye};});}
    if(key==='lbdesk'){const due=N.due(me),opts=[...(nx==='release'?[{label:`💿 Put out “${g.name}”`,k:'out'}]:[]),...(due?[{label:`💵 Pick up royalties, ${usd(due)}`,k:'pay'}]:[]),{label:'🧭 How do I make a record?',k:'how'},{label:'Just looking',end:true}];
      return h.dialog({who:'Reception, Lyman Records',text:nx==='release'?`“${g.name}” came back from the mix this morning. Say the word.`:'Welcome to Lyman Records. The gold on the walls is real.',options:opts},op=>{if(op.k==='out'){const r=N.release(me);h.life.fill({fun:30,social:12},'laugh');h.life.save();h.act('cheer',3);return {text:`“${r.name}” is out. ${r.q} out of 100. ${verdict(r.q)} It should bring in about ${usd(r.worth)} over the month; pick it up here.`,opts:bye};}
        if(op.k==='pay'){const n=N.payOut(me);s.pay(me,n);h.life.save();return {text:`${usd(n)}. Sign here, and here.`,opts:bye};}return {text:line(),opts:bye};});}
    if(key==='lbboss'){if(!mine)return this.say("Dion's desk",'A photograph of Payton and Kasey, a gold record used as a coaster, and a chair you do not sit in.');const all=N.s.out;return this.say("Dion's desk",all.length?`${all.length} record${all.length===1?'':'s'} out on the label. The best so far: “${[...all].sort((a,b)=>b.q-a.q)[0].name}”. ${line()}`:'No records out yet this year. The studios are downstairs, and they are paid for.');}
    if(key==='lbdrum'||key==='lbguitar'){h.life.fill({fun:14});h.life.save();h.act('use',3);return h.status(key==='lbdrum'?'🥁 Loud, wrong, and very satisfying.':'🎸 Three chords. The amp does the rest.',2800);}
    if(key==='lblisten'){const b=N.best(me);h.life.fill({fun:12,energy:4});h.life.save();return this.say('The turntable',b?`The needle drops on your own record, “${b.name}”. It sounds bigger in here.`:'First pressings, floor to ceiling. The needle drops and the room goes quiet round it.');}
    if(key==='lbwall')return this.say(it.name,`Gold, gold, platinum. ${N.s.out.filter(r=>r.q>=85).slice(-3).map(r=>`“${r.name}”`).join(', ')||'There is an empty hook at the end with a small brass plate under it: next.'}`);
    if(key==='lbmerch')return this.say('The merch wall','Hoodies, caps and a tour jacket, all with the crowned L. Friends of the label get a discount. You know who is not a friend of the label? People who ask.');
    if(key==='lbmeet')return this.say('The board table','Twelve chairs, one gold record in a frame, one stain nobody talks about.');
    if(key==='lbdemo')return this.say('The demo pile',`Four hundred drives and one tape. ${Math.random()<.5?'The one you try is terrible.':'The one you try is actually good. You write the number on your hand.'}`);
    if(key==='lbvideo'){h.life.fill({fun:14});h.life.save();h.act('dance',6);return h.status('🎥 “Playback! And… action!”',2800);}
    if(key==='lbprod')return this.say('Joaquin’s couch','Headphones on the arm, a coffee going cold. “Sit, sit. Listen to this kick drum.”');
    return this.say(it.name,'Everything in here costs more than it looks, and it looks expensive.');}
}
let _d,_b;
function dotMap(){if(_d)return _d;const c=document.createElement('canvas');c.width=c.height=128;const x=c.getContext('2d'),g=x.createRadialGradient(64,64,4,64,64,63);g.addColorStop(0,'rgba(255,255,255,1)');g.addColorStop(.55,'rgba(255,255,255,.45)');g.addColorStop(1,'rgba(255,255,255,0)');x.fillStyle=g;x.fillRect(0,0,128,128);return _d=new THREE.CanvasTexture(c);}
// Empire City's own paper: a tower in an oval, a number, no real currency's design
function billMap(){if(_b)return _b;const c=document.createElement('canvas');c.width=256;c.height=109;const x=c.getContext('2d');x.fillStyle='#cfd8c0';x.fillRect(0,0,256,109);x.strokeStyle='#3f6148';x.lineWidth=5;x.strokeRect(8,8,240,93);x.lineWidth=1;for(let i=0;i<30;i++){x.beginPath();x.moveTo(12,12+i*3);x.bezierCurveTo(80,2+i*3.4,170,26+i*2.4,244,12+i*3);x.strokeStyle='rgba(63,97,72,.22)';x.stroke();}x.fillStyle='#b9c7a8';x.beginPath();x.ellipse(128,54,34,40,0,0,7);x.fill();x.fillStyle='#3f6148';x.fillRect(118,28,20,56);x.fillRect(124,16,8,14);x.fillRect(106,48,44,36);x.font='bold 24px Georgia';x.fillText('E20',20,38);x.fillText('E20',196,94);x.font='8px Georgia';x.fillText('EMPIRE CITY',98,100);_b=new THREE.CanvasTexture(c);_b.colorSpace=THREE.SRGBColorSpace;return _b;}

let _c;function carpetMap(u,v){if(!_c){const S=512,c=document.createElement('canvas');c.width=c.height=S;const x=c.getContext('2d');x.fillStyle='#1f0711';x.fillRect(0,0,S,S);
    const fan=(cx,cy)=>{for(const [r,f] of [[128,'#7d5a24'],[122,'#3d0b1c'],[98,'#7d5a24'],[93,'#160409'],[66,'#7d5a24'],[62,'#560e22'],[30,'#8f6a2c']]){x.beginPath();x.arc(cx,cy,r,Math.PI,2*Math.PI);x.closePath();x.fillStyle=f;x.fill();}x.strokeStyle='#8f6a2c';x.lineWidth=2.4;for(let k=1;k<8;k++){const a=Math.PI+Math.PI*k/8;x.beginPath();x.moveTo(cx+66*Math.cos(a),cy+66*Math.sin(a));x.lineTo(cx+94*Math.cos(a),cy+94*Math.sin(a));x.stroke();}};
    for(let r=-1;r<6;r++)for(let k=-1;k<4;k++)fan(k*256+(r&1?128:0)+0,r*128+128);   // rows overlap like scales, half a step over
    const d=x.getImageData(0,0,S,S);let q=7;for(let i=0;i<d.data.length;i+=4){q=(q*1103515245+12345)&0x7fffffff;const n=.72+.42*((q>>16)%100)/100*(((i>>2)%3)?1:.8);for(let j=0;j<3;j++)d.data[i+j]*=n;}x.putImageData(d,0,0);   // the pile
    _c=new THREE.CanvasTexture(c);_c.colorSpace=THREE.SRGBColorSpace;_c.wrapS=_c.wrapT=THREE.RepeatWrapping;_c.anisotropy=8;}_c.repeat.set(u,v);return _c;}
