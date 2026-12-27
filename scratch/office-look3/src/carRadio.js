// His car's radio (radioSongs.js writes the music; this plays it): drums, sub, bass, keys, organ, guitars and leads made in code, through one desk (a little room, a compressor, the kick
// ducking the wide sound in the house tunes). Pressing T, or Radio on the car's own menu, goes round the stations; a station he left has moved on when he comes back. Heard in the car; from
// outside, by the car, only the low end gets through. Costs nothing when it is off.
export const RADIO_OPEN=false;   // until he has heard the samples and says yes (2026-12-27)
import {ctxOf} from './horns.js';import {STATIONS,onAir,notesAt} from './radioSongs.js';
const hz=m=>440*2**((m-69)/12);
export class Band{
  constructor(c,out){this.c=c;const g=(v,to)=>{const q=c.createGain();q.gain.value=v;if(to)q.connect(to);return q;};this.comp=c.createDynamicsCompressor();Object.assign(this.comp.threshold,{value:-16});this.comp.ratio.value=4;this.comp.attack.value=.004;this.comp.release.value=.16;const lid=c.createWaveShaper(),lc=new Float32Array(1025);for(let i=0;i<1025;i++){const x=(i/512-1)*1.6;lc[i]=Math.abs(x)<.6?x:Math.sign(x)*(.6+.36*Math.tanh((Math.abs(x)-.6)/.36));}lid.curve=lc;const lg=g(1/1.6,lid);this.comp.connect(lg);lid.connect(out);
    this.dry=g(.60,this.comp);this.duck=g(1,this.dry);
    // the room: a second and a bit of soft noise, darker as it goes
    const n=Math.floor(c.sampleRate*1.3),b=c.createBuffer(2,n,c.sampleRate);for(let k=0;k<2;k++){const d=b.getChannelData(k);let y=0;for(let i=0;i<n;i++){const u=i/n;y+=((Math.random()*2-1)-y)*(.55-.42*u);d[i]=y*(1-u)**2.6;}}const cv=c.createConvolver();cv.buffer=b;this.wet=g(.34,this.comp);cv.connect(this.wet);this.send=g(1,cv);
    const nb=c.createBuffer(1,c.sampleRate,c.sampleRate),D=nb.getChannelData(0);for(let i=0;i<D.length;i++)D[i]=Math.random()*2-1;this.noise=nb;
    this.fuzz=c.createWaveShaper();const w=new Float32Array(513);for(let i=0;i<513;i++){const x=i/256-1;w[i]=Math.tanh(5*x);}this.fuzz.curve=w;const cab=c.createBiquadFilter();cab.type='lowpass';cab.frequency.value=3100;const low=c.createBiquadFilter();low.type='highpass';low.frequency.value=90;this.amp=g(.17,this.dry);this.fuzz.connect(cab);cab.connect(low);low.connect(this.amp);this.ampS=g(.10,this.send);low.connect(this.ampS);
    this.warm=c.createWaveShaper();const s=new Float32Array(257);for(let i=0;i<257;i++){const x=i/128-1;s[i]=Math.tanh(1.7*x)/Math.tanh(1.7);}this.warm.curve=s;this.warm.connect(this.dry);}
  env(t,a,len,v,rel,to){const g=this.c.createGain(),p=g.gain;p.setValueAtTime(0,t);p.linearRampToValueAtTime(v,t+a);p.setTargetAtTime(v*.62,t+a,.12);p.setTargetAtTime(0,t+Math.max(a,len),rel);g.connect(to);return g;}
  pluck(t,v,dec,to){const g=this.c.createGain();g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(v,t+.004);g.gain.exponentialRampToValueAtTime(.0006,t+dec);g.connect(to);return g;}
  osc(type,f,t,end,to,det=0){const o=this.c.createOscillator();o.type=type;o.frequency.setValueAtTime(f,t);o.detune.value=det;o.connect(to);o.start(t);o.stop(end);return o;}
  air(t,len,type,f,q,v,to=this.dry,wet=0){const c=this.c,s=c.createBufferSource(),b=c.createBiquadFilter();s.buffer=this.noise;s.loop=true;b.type=type;b.frequency.value=f;b.Q.value=q;const g=this.pluck(t,v,len,to);if(wet){const w=c.createGain();w.gain.value=wet;g.connect(w);w.connect(this.send);}s.connect(b);b.connect(g);s.start(t,Math.random()*.6);s.stop(t+len+.02);}
  // one note. q: how long a sixteenth is
  play([w,m,l,v],t,q,kit){const len=l*q,c=this.c;
    if(w==='kick'){const trap=kit==='trap'||kit==='rnb',o=this.osc('sine',trap?150:170,t,t+.4,this.pluck(t,(kit==='jazz'?.24:.62)*v,trap?.22:.3,this.dry));o.frequency.exponentialRampToValueAtTime(trap?52:46,t+.07);this.air(t,.012,'highpass',2500,.5,.18*v);if(kit==='house'){const d=this.duck.gain;d.cancelScheduledValues(t);d.setValueAtTime(.22,t);d.linearRampToValueAtTime(1,t+q*3.2);}return;}
    if(w==='snare'){this.air(t,kit==='rock'?.2:.15,'bandpass',kit==='funk'?2300:1900,.6,.62*v,this.dry,.35);const o=this.osc('triangle',235,t,t+.14,this.pluck(t,.42*v,.12,this.dry));o.frequency.exponentialRampToValueAtTime(165,t+.06);return;}
    if(w==='clap'){for(const d of [0,.011,.023])this.air(t+d,d>.02?.17:.02,'bandpass',1500,1.1,.52*v,this.dry,.45);return;}
    if(w==='hat')return this.air(t,kit==='trap'?.035:.05,'highpass',7600,.7,.46*v);if(w==='open')return this.air(t,Math.min(1.6,.16+len*.9),'highpass',6000,.6,.40*v,this.dry,.12);
    if(w==='ride'){this.air(t,.3,'highpass',6800,.8,.26*v,this.dry,.1);for(const f of [3170,4310])this.osc('square',f,t,t+.3,this.pluck(t,.006*v,.26,this.dry));return;}
    if(w==='tom'){const o=this.osc('sine',hz(m),t,t+.4,this.pluck(t,.6*v,.34,this.dry));o.frequency.exponentialRampToValueAtTime(hz(m-7),t+.28);return;}
    const f=hz(m);
    if(w==='sub'){const e=this.env(t,.006,Math.max(.1,len*.92),.34*v,.07,this.warm),o=this.osc('sine',f*1.6,t,t+len+.4,e);o.frequency.exponentialRampToValueAtTime(f,t+.035);const e2=this.env(t,.006,len*.5,.07*v,.06,this.dry);this.osc('triangle',f*2,t,t+len+.4,e2);return;}
    if(w==='bass'){const b=c.createBiquadFilter();b.type='lowpass';b.Q.value=kit==='funk'||kit==='house'?6:1.2;const top={funk:1500,house:900,rock:1100,jazz:620,gospel:560}[kit]||700;b.frequency.setValueAtTime(top,t);b.frequency.setTargetAtTime(top*.34,t+.01,kit==='jazz'?.18:.09);const e=this.env(t,.006,len*.9,(kit==='jazz'||kit==='gospel'?.27:.24)*v,.05,this.dry);b.connect(e);this.osc(kit==='jazz'||kit==='gospel'?'triangle':'sawtooth',f,t,t+len+.35,b);this.osc('sine',f,t,t+len+.35,b);return;}
    if(w==='pad'){const e=this.env(t,.35,len,.075*v,.4,this.duck),b=c.createBiquadFilter(),s=c.createGain();s.gain.value=.5;b.type='lowpass';b.frequency.value=kit==='rock'?1500:1150;b.connect(e);e.connect(s);s.connect(this.send);for(const d of [-9,8])this.osc('sawtooth',f,t,t+len+1.8,b,d);return;}
    if(w==='keys'){if(kit==='rock'){const e=this.env(t,.004,len*.95,.42*v,.03,this.fuzz);for(const d of [-6,7])this.osc('sawtooth',f,t,t+len+.25,e,d);return;}
      if(kit==='gospel'){const e=this.env(t,.012,len,.11*v,.05,this.duck),s=c.createGain();s.gain.value=.4;e.connect(s);s.connect(this.send);[[.5,.5],[1,1],[1.5,.55],[2,.6],[3,.28],[4,.2]].forEach(([k,a])=>{const q2=c.createGain();q2.gain.value=a;q2.connect(e);const o=this.osc('sine',f*k,t,t+len+.4,q2),lf=c.createOscillator(),lg=c.createGain();lf.frequency.value=6.4;lg.gain.value=6;lf.connect(lg);lg.connect(o.detune);lf.start(t);lf.stop(t+len+.4);});return;}
      if(kit==='house'||kit==='funk'){const e=this.pluck(t,.24*v,.12+len*.9,this.duck),b=c.createBiquadFilter();b.type='lowpass';b.Q.value=2;b.frequency.setValueAtTime(3400,t);b.frequency.exponentialRampToValueAtTime(600,t+.16+len*.4);b.connect(e);const s=c.createGain();s.gain.value=kit==='house'?.5:.15;e.connect(s);s.connect(this.send);for(const d of kit==='house'?[-11,0,10]:[-4,5])this.osc(kit==='house'?'sawtooth':'square',f,t,t+len+.4,b,d);return;}
      // the electric piano: a tine that rings an octave and more over the note and dies away first
      const dec=.5+len*1.15,e=this.pluck(t,.44*v,dec,this.dry),s=c.createGain();s.gain.value=.4;e.connect(s);s.connect(this.send);const o=this.osc('sine',f,t,t+dec,e),md=c.createOscillator(),mg=c.createGain();md.frequency.value=f*(kit==='trap'?3.5:2);mg.gain.setValueAtTime(f*(kit==='trap'?1.7:1.1)*v,t);mg.gain.exponentialRampToValueAtTime(1,t+.42);md.connect(mg);mg.connect(o.frequency);md.start(t);md.stop(t+dec);return;}
    if(w==='lead'){const S=this.send,wet=(e,a)=>{const s=c.createGain();s.gain.value=a;e.connect(s);s.connect(S);},vib=(o,a,late)=>{const lf=c.createOscillator(),lg=c.createGain();lf.frequency.value=5.3;lg.gain.setValueAtTime(0,t);lg.gain.setTargetAtTime(a,t+late,.12);lf.connect(lg);lg.connect(o.detune);lf.start(t);lf.stop(t+len+.6);};
      if(kit==='trap'){const e=this.pluck(t,.30*v,.7,this.dry);wet(e,.8);this.osc('sine',f*2,t,t+.75,e);const q2=c.createGain();q2.gain.value=.25;q2.connect(e);this.osc('sine',f*5.4,t,t+.2,q2);return;}
      if(kit==='rock'){const e=this.env(t,.008,len,.30*v,.05,this.fuzz);vib(this.osc('sawtooth',f,t,t+len+.4,e),16,.18);return;}
      const b=c.createBiquadFilter();b.type=kit==='jazz'?'bandpass':'lowpass';b.Q.value=kit==='jazz'?1.1:1.4;b.frequency.setValueAtTime(kit==='jazz'?1250:500,t);b.frequency.linearRampToValueAtTime({jazz:1500,house:3200,funk:2600,rnb:1700,gospel:1900}[kit]||2000,t+.06);const e=this.env(t,kit==='house'?.006:.03,len*.95,(kit==='jazz'?.40:.20)*v,.07,this.dry);b.connect(e);wet(e,.6);
      vib(this.osc(kit==='funk'?'square':'sawtooth',f,t,t+len+.6,b,-3),kit==='house'?4:14,.16);if(kit!=='jazz')this.osc(kit==='gospel'||kit==='rnb'?'triangle':'sawtooth',f,t,t+len+.6,b,5);}}
  // a song from its step `s` on, at time t. Jazz and the slow jams sit a little behind; the off sixteenths swing
  step(S,s,t){const q=60/S.bpm/4,sw={jazz:.30,rnb:.22,funk:.14,trap:.06,gospel:.18}[S.kit]||0,at=t+(S.kit==='jazz'?(s%4===2?q*.62:s%4===3?q*.32:0):s%2?q*sw:0);for(const n of notesAt(S,s))this.play(n,at+(n[0]==='lead'||n[0]==='keys'?.006:0),q,S.kit);}
  // three notes and a sweep between two songs
  sting(t,k){[[0,72],[.16,76+(k%2)*3],[.32,79+(k%3)]].forEach(([d,m])=>{const e=this.pluck(t+d,.22,.9,this.dry),s=this.c.createGain();s.gain.value=.7;e.connect(s);s.connect(this.send);this.osc('triangle',hz(m),t+d,t+d+.95,e);});this.air(t,1.1,'bandpass',2400,.7,.05,this.dry,.5);}
}
export class CarRadio{
  // h: {toast(text,ms), now()}
  constructor(h){this.h=h;this.id=null;this.vol=.8;this.last='';this.k=0;try{const s=JSON.parse(localStorage.getItem('city-radio')||'{}');this.id=STATIONS.some(q=>q.id===s.id)?s.id:s.id===null?null:'crown';if(s.vol>=0&&s.vol<=1)this.vol=s.vol;}catch{this.id='crown';}}
  now(){return this.h.now?this.h.now():Date.now();}
  save(){try{localStorage.setItem('city-radio',JSON.stringify({id:this.id,vol:this.vol}));}catch{}}
  get station(){return STATIONS.find(s=>s.id===this.id)||null;}
  line(){const s=this.station;if(!s)return 'Radio off';const a=onAir(s.id,this.now());return a.talk?`${s.name} · ${s.ad}`:`${s.name} · ${a.song.title} · ${a.song.by}`;}
  tune(id){if(id!==null&&!STATIONS.some(s=>s.id===id))return;this.id=id;this.save();this.cut();this.last='';const c=ctxOf();if(c&&c.state==='running'&&this.k>.05)this.hiss(c);this.h.toast('📻 '+this.line(),2600);}
  next(d=1){const L=[...STATIONS.map(s=>s.id),null],i=L.indexOf(this.id);this.tune(L[(i+d+L.length)%L.length]);}
  louder(d){this.vol=Math.max(0,Math.min(1,Math.round((this.vol+d)*10)/10));this.save();this.h.toast(`📻 Volume ${Math.round(this.vol*10)}`,900);}
  menu(){const it=(k,l,h_)=>({key:'radio:'+k,label:l,hint:h_||''});return {key:'m:radio',label:'Radio',hint:this.station?this.station.name:'off',items:[...STATIONS.map(s=>it(s.id,s.name,this.id===s.id?'on now':s.sub)),it('off','Off',this.id?'':'now'),it('up','Louder',Math.round(this.vol*10)+''),it('down','Quieter')]};}
  pick(k){if(k==='up')this.louder(.1);else if(k==='down')this.louder(-.1);else this.tune(k==='off'?null:k);}
  // between two stations: a breath of static
  hiss(c){const n=c.createBuffer(1,c.sampleRate*.28,c.sampleRate),d=n.getChannelData(0);for(let i=0;i<d.length;i++)d[i]=(Math.random()*2-1)*(1-i/d.length)*(.6+.4*Math.sin(i*.013));const s=c.createBufferSource(),b=c.createBiquadFilter(),g=c.createGain();s.buffer=n;b.type='bandpass';b.frequency.value=2600;b.Q.value=.5;g.gain.value=.10*this.vol;s.connect(b);b.connect(g);g.connect(c.destination);s.start();}
  // everything that was written ahead goes with the band it was written for
  cut(){const o=this.out;if(o){const c=o.context;try{o.gain.cancelScheduledValues(c.currentTime);o.gain.setTargetAtTime(0,c.currentTime,.04);}catch{}setTimeout(()=>{try{o.disconnect();}catch{}},420);}this.out=this.band=null;this.song=null;}
  // each frame. k: how much of it reaches him (1 in the car, less beside it, 0 = nobody there); open: 1 in the car, 0 heard through its doors; talk: somebody is speaking, it goes down
  tick(k,open=1,talk=false){this.k=k;const c=ctxOf();if(!this.id||k<=.01||!c||c.state!=='running'){if(this.out)this.cut();return;}
    if(!this.out){this.out=c.createGain();this.out.gain.value=0;this.lp=c.createBiquadFilter();this.lp.type='lowpass';this.lp.frequency.value=open?17000:260;this.lp.connect(this.out);this.out.connect(c.destination);this.band=new Band(c,this.lp);this.song=null;}
    const T=c.currentTime;this.out.gain.setTargetAtTime(.55*this.vol*this.vol*k*(talk?.25:1),T,.15);this.lp.frequency.setTargetAtTime(260+(17000-260)*open**2,T,.12);
    let a=onAir(this.id,this.now());const id=a.song.title+(a.talk?'~':'');
    if(id!==this.last){const first=!this.last;this.last=id;if(a.talk)this.band.sting(T+.05,a.i);else if(!first)this.h.toast('📻 '+this.line(),2600);}
    if(a.talk){this.song=null;return;}
    // it keeps a third of a second written ahead; after a stall it takes up where the station has got to
    const q=60/a.song.bpm/4;if(this.song!==a.song||this.at<T-.25){this.song=a.song;this.s=Math.ceil(a.pos/q);this.at=T+(this.s*q-a.pos)+.04;}
    while(this.at<T+.34){this.band.step(this.song,this.s++,Math.max(T,this.at));this.at+=q;}}
}
