// The band at The Night Shift: the backing track of a karaoke song, played in code on the song's own clock, and whoever is singing over it (a plain sung tone, no words).
import {FestSound} from './festSound.js';import {ctxOf} from './horns.js';import {chord} from './karaokeSongs.js';
const hz=m=>440*2**((m-69)/12);
export class KaraSound extends FestSound{
  // song and its score; quiet = someone else is singing across the room
  start(S,K,vol=.5){this.end();this.S=S;this.K=K;const c=ctxOf(),on=c&&c.state==='running';this.real=on;this.c=on?c:null;this.t0=on?c.currentTime+.15:performance.now()/1000+.15;this.bt=0;this.ni=0;this.vol=vol;
    if(on){this.g=c.createGain();this.g.gain.value=vol;this.g.connect(c.destination);this.noise=null;}}
  get t(){return (this.real?this.c.currentTime:performance.now()/1000)-this.t0;}
  level(v){if(this.g&&Math.abs(v-this.vol)>.01){this.vol=v;this.g.gain.setTargetAtTime(v,this.c.currentTime,.2);}}
  // called every frame: writes a third of a second ahead. guide = how loud the tune is hinted
  play(guide=.05){if(!this.K)return;if(!this.real)return;const S=this.S,K=this.K,q=K.q,till=this.t+.35;while(this.bt*q/4<till&&this.bt*q/4<K.end-1){this.bar(S,this.t0+this.bt*q/4,this.bt);this.bt++;}
    while(this.ni<K.notes.length&&K.notes[this.ni].t<till){const n=K.notes[this.ni++];if(guide)this.n(hz(n.m+12),this.t0+n.t,Math.min(n.len,.5),guide,'sine');}}
  bar(S,t,s){const q=60/S.bpm/4,b=s%16,bar=Math.floor(s/16),C=chord(S,bar),k=S.kit,last=(bar+1)*4*this.K.q>=this.K.end-this.K.q*4;
    if(bar===0){if(b%4===0)this.hit(t,3200,.04,.22);if(b!==0||bar)return;}
    if(last&&b>0)return;
    const kick={funk:[0,6,10],hip:[0,3,8,10],soft:[0,8],rock:[0,8,10]}[k],snare=k==='soft'?[8]:[4,12];if(kick.includes(b))this.n(118,t,.2,.42,'sine',42);if(snare.includes(b)){this.hit(t,k==='soft'?3200:1500,k==='soft'?.05:.14,k==='soft'?.09:.2,'bandpass');if(k!=='soft')this.n(190,t,.09,.12,'triangle',140);}
    if(k==='soft'?b%4===2:b%2===0)this.hit(t,7000,.035,.05);
    if((k==='rock'?[0,2,4,6,8,10,12,14]:k==='soft'?[0,8]:[0,3,6,10,14]).includes(b))this.n(hz(C[0]-12+(b===10&&k!=='rock'?7:0)),t,q*(k==='soft'?7:2.2),.22,'triangle');
    if((k==='soft'?[0,6,8,14]:k==='hip'?[0,3,6,8,11]:k==='rock'?[0,8]:[2,7,10]).includes(b))for(const m of C)this.n(hz(m+(k==='soft'?0:12)),t,q*(k==='funk'?1.6:k==='rock'?7:5),k==='rock'?.035:.045,k==='funk'?'square':k==='rock'?'sawtooth':'triangle');}
  // the voice: starts when he opens his mouth, slides to the note, wobbles a little, goes sour when there is nothing to sing
  voice(m,f=false,vol=.13){if(!this.real)return;const c=this.c,T=c.currentTime;if(m==null){if(this.v){const v=this.v;this.v=null;v.g.gain.setTargetAtTime(0,T,.04);setTimeout(()=>{try{v.o.stop();v.p.stop();v.l.stop();v.out.disconnect();}catch{}},300);}return;}
    if(f)m+=12;if(!this.v){const o=c.createOscillator(),p=c.createOscillator(),l=c.createOscillator(),lg=c.createGain(),g=c.createGain(),a=c.createBiquadFilter(),b=c.createBiquadFilter(),out=c.createGain();o.type='sawtooth';p.type='triangle';l.frequency.value=5.4;lg.gain.value=3.2;l.connect(lg);lg.connect(o.frequency);lg.connect(p.frequency);
      a.type='bandpass';a.frequency.value=f?860:680;a.Q.value=3.5;b.type='bandpass';b.frequency.value=f?1500:1180;b.Q.value=5;o.connect(a);o.connect(b);p.connect(g);a.connect(g);b.connect(g);g.gain.value=0;g.connect(out);out.connect(this.g);o.frequency.value=p.frequency.value=hz(m)*.97;o.start();p.start();l.start();this.v={o,p,l,g,out,m:null};g.gain.setTargetAtTime(vol,T,.03);}
    if(this.v.m!==m){this.v.m=m;for(const o of [this.v.o,this.v.p])o.frequency.setTargetAtTime(hz(m),T,.035);}}
  claps(n=1){const c=ctxOf();if(!c||c.state!=='running')return;const g=c.createGain();g.gain.value=.5;g.connect(c.destination);const keep=[this.c,this.g,this.noise];this.c=c;this.g=g;for(let i=0;i<n*70;i++)this.hit(c.currentTime+Math.random()*(1.2+n*1.6),1100+Math.random()*900,.045,.05+Math.random()*.07,'bandpass');[this.c,this.g]=keep;setTimeout(()=>g.disconnect(),6000);}
  end(){this.voice(null);this.K=null;if(this.g){const g=this.g,c=this.c;g.gain.setTargetAtTime(0,c.currentTime,.15);setTimeout(()=>g.disconnect(),900);this.g=null;}}
}
