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
export function hornStats(){return {ready:!!ctx&&ctx.state==='running',playing};}
