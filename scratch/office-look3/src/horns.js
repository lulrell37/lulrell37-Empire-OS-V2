// Car horns for the traffic's honks (traffic.js `events`): a synthesized two-tone horn (two detuned square voices through a body
// filter, the way real dual horns sound), loud near the camera and fading with distance, at most a few at once. WebAudio starts
// only after his first tap or key (browsers require it); until then horns are silent, and never an error.
let ctx=null,master=null,playing=0;
function audio(){if(ctx)return ctx;try{const A=window.AudioContext||window.webkitAudioContext;if(!A)return null;ctx=new A();master=ctx.createGain();master.gain.value=.5;master.connect(ctx.destination);}catch(e){ctx=null;}return ctx;}
for(const ev of ['pointerdown','keydown','touchstart'])window.addEventListener(ev,()=>{const c=audio();if(c&&c.state==='suspended')c.resume();},{passive:true});
export function honk(dist,{long=false,pitch=1}={}){const c=ctx;if(!c||c.state!=='running'||playing>=3||dist>90)return false;
  const t=c.currentTime,dur=long?.75:.22+Math.random()*.15,vol=Math.min(.6,6/(dist+6))*(.7+Math.random()*.3);
  const g=c.createGain(),f=c.createBiquadFilter();f.type='bandpass';f.frequency.value=900;f.Q.value=.9;g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(vol,t+.015);
  g.gain.setValueAtTime(vol,t+dur);g.gain.linearRampToValueAtTime(0,t+dur+.05);f.connect(g);g.connect(master);
  for(const hz of [415*pitch,500*pitch]){const o=c.createOscillator();o.type='square';o.frequency.value=hz;o.detune.value=(Math.random()-.5)*12;o.connect(f);o.start(t);o.stop(t+dur+.06);}
  playing++;setTimeout(()=>playing--,(dur+.1)*1000);return true;}
// his phone ringing: two soft double chimes
export function ringTone(){const c=ctx;if(!c||c.state!=='running')return false;const t=c.currentTime;
  for(const [dt,hz] of [[0,784],[.16,988],[.6,784],[.76,988]]){const o=c.createOscillator(),g=c.createGain();o.type='sine';o.frequency.value=hz;g.gain.setValueAtTime(0,t+dt);g.gain.linearRampToValueAtTime(.35,t+dt+.02);g.gain.exponentialRampToValueAtTime(.001,t+dt+.38);o.connect(g);g.connect(master);o.start(t+dt);o.stop(t+dt+.4);}return true;}
// knuckles on a door: three quick thumps
export function knockSound(){const c=ctx;if(!c||c.state!=='running')return false;const t=c.currentTime;
  for(const at of [0,.2,.4]){const o=c.createOscillator(),g=c.createGain();o.type='triangle';o.frequency.setValueAtTime(190,t+at);o.frequency.exponentialRampToValueAtTime(85,t+at+.07);
    g.gain.setValueAtTime(0,t+at);g.gain.linearRampToValueAtTime(.9,t+at+.004);g.gain.exponentialRampToValueAtTime(.001,t+at+.11);o.connect(g);g.connect(master);o.start(t+at);o.stop(t+at+.13);}
  return true;}
// a crash: the thump of the bodies meeting, the crunch of metal, and above a fair speed glass. v = m/s they met at
export function crunch(dist,v){const c=ctx;if(!c||c.state!=='running'||dist>110)return false;const t=c.currentTime,vol=Math.min(.9,(.15+v*.045)*10/(dist+10));
  const noise=(dur,type,hz,q,g0,at=0)=>{const n=Math.floor(c.sampleRate*dur),b=c.createBuffer(1,n,c.sampleRate),d=b.getChannelData(0);for(let i=0;i<n;i++)d[i]=(Math.random()*2-1)*Math.pow(1-i/n,2.4)*(.55+.45*Math.sin(i*.013+Math.sin(i*.0031)*4));
    const s=c.createBufferSource(),f=c.createBiquadFilter(),g=c.createGain();s.buffer=b;f.type=type;f.frequency.value=hz;f.Q.value=q;g.gain.value=g0*vol;s.connect(f);f.connect(g);g.connect(master);s.start(t+at);};
  noise(.28,'lowpass',160,.8,2.2);noise(.45+Math.min(.5,v*.03),'bandpass',900,.6,1.1,.01);if(v>6){noise(.7,'highpass',4200,.5,.5,.06);noise(.35,'highpass',6500,.6,.35,.22);}
  return true;}
export function hornStats(){return {ready:!!ctx&&ctx.state==='running',playing};}
// a ball: on the boards, off the iron, through the net. k = how hard, 0..1
const tone=(type,f0,f1,dur,vol)=>{const c=ctx;if(!c||c.state!=='running')return false;const t=c.currentTime,o=c.createOscillator(),g=c.createGain();o.type=type;o.frequency.setValueAtTime(f0,t);o.frequency.exponentialRampToValueAtTime(f1,t+dur);g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(vol,t+.003);g.gain.exponentialRampToValueAtTime(.001,t+dur);o.connect(g);g.connect(master);o.start(t);o.stop(t+dur+.02);return true;};
// golf: the strike (a click with the air behind it), the ball on turf, into the water, into the cup
const puff=(hz,type,dur,vol,q=.8)=>{const c=ctx;if(!c||c.state!=='running')return;const t=c.currentTime,n=Math.floor(c.sampleRate*dur),b=c.createBuffer(1,n,c.sampleRate),d=b.getChannelData(0);for(let i=0;i<n;i++)d[i]=(Math.random()*2-1)*Math.pow(1-i/n,2.4);const s=c.createBufferSource(),f=c.createBiquadFilter(),g=c.createGain();s.buffer=b;f.type=type;f.frequency.value=hz;f.Q.value=q;g.gain.value=vol;s.connect(f);f.connect(g);g.connect(master);s.start(t);};
export const golfSound={hit(k,sand){if(sand)return puff(1500,'bandpass',.22,.7);tone('triangle',2100+k*900,900,.05,.5*k+.08);puff(3200,'highpass',.05,.5*k+.05);},land(k,lie){puff(lie==='sand'?1100:320,'lowpass',.09,.6*k+.05);},splash(){puff(900,'bandpass',.5,.9,.5);tone('sine',420,130,.22,.2);},cup(){tone('sine',300,210,.07,.4);setTimeout(()=>tone('sine',250,190,.06,.25),90);}};
// tennis: the strings, the bounce on a hard court, the tape
export const tennisSound={hit(k,far){const v=(far?.55:1)*(.35+k*.5);tone('triangle',620+k*260,240,.06,v);puff(1700+k*900,'bandpass',.05,v*.9,1.2);},bounce(){tone('sine',330,150,.05,.22);puff(900,'bandpass',.04,.22);},net(){puff(420,'lowpass',.16,.5);}};
export const ballSound={thump:k=>tone('sine',150,62,.13,.55*k+.06),rim:k=>{tone('triangle',620,560,.28,.22*k+.04);tone('sine',1460,1390,.2,.09*k);},
  swish(){const c=ctx;if(!c||c.state!=='running')return;const t=c.currentTime,n=Math.floor(c.sampleRate*.3),b=c.createBuffer(1,n,c.sampleRate),d=b.getChannelData(0);for(let i=0;i<n;i++)d[i]=(Math.random()*2-1)*Math.sin(Math.PI*Math.pow(i/n,.6));const s=c.createBufferSource(),f=c.createBiquadFilter(),g=c.createGain();s.buffer=b;f.type='bandpass';f.frequency.value=3300;f.Q.value=.8;g.gain.value=.4;s.connect(f);f.connect(g);g.connect(master);s.start(t);}};
