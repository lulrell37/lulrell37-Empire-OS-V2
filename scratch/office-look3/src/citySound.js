// What the world sounds like where he stands: the hum of the traffic, wind in the trees, birds by day and crickets by night, the sea, voices where there are people, rain on the street or on
// the roof over him, thunder after the flash, far-off sirens and trains, and his own feet on whatever he walks on. All made here from noise and tones (horns.js has the audio), nothing recorded.
// hear() is plain sums, so it can be checked without ears: test-city-sound.mjs. The rest turns six loops up and down and now and then plays one small thing.
export const SOUND_OPEN=false;   // until he has heard the samples and says yes (2026-12-27)
import {ctxOf} from './horns.js';
// what each part of the world is made of, 0 to 1: town = streets round about, tree = leaves and birds, sea = open water, folk = people about, bugs = summer nights
export const PLACES={city:[1,.25,0,1],midtown:[.85,.3,0,.7],press:[.6,.3,0,.7],eastside:[.6,.35,0,.6],courts:[.5,.45,0,.5],alder:[.5,.5,0,.6],suburbs:[.22,.9,0,.25],empirewood:[.08,1,0,.05],chapel:[.12,1,0,.05],university:[.3,.8,0,.6],airport:[.7,.1,0,.4],
  westgate:[.55,.25,0,.6],port:[.6,.05,.55,.3],lakeside:[.12,.95,.35,.2],stadium:[.45,.4,.25,.5],trail:[.06,1,0,.05],beach:[.3,.2,1,.7],marina:[.3,.2,.8,.4],fort:[.15,.7,0,.2],gotham:[.05,.9,0,0],gothcity:[.8,.05,.2,.3],latveria:[.08,.7,0,.3],marches:[0,.8,0,0],savage:[0,1,.2,0]};
const c1=v=>Math.max(0,Math.min(1,v)),up=(a,b,x)=>{const t=c1((x-a)/(b-a));return t*t*(3-2*t);};
// s: {area, hour, night 0-1, rain, snow, wind (mph), cars: nearest few [[m, m/s]], folk: people within 25 m, sea: m to open water or null, inside, below, month 0-11, high: camera height over the ground}
export function hear(s){const [town,tree,sea0,folk0]=PLACES[s.area]||[.3,.5,0,.2],out=s.inside?0:1,h=s.hour,wet=c1(s.rain||0),snow=c1(s.snow||0),cold=s.month<2||s.month>10,wake=.35+.65*up(5.5,8,h)*(1-up(19.5,25,h<4?h+24:h)),hi=c1((s.high||0)/90);
  const wind=c1((s.wind??6)/28),dawn=up(4.8,6.2,h)*(1-up(8.5,11,h)),day=up(5.5,7,h)*(1-up(18.5,20,h));let near=0;for(const [d,v] of s.cars||[])if(d<45)near+=(1-d/45)**2*c1(Math.abs(v)/13);
  const sea=s.sea==null?sea0*.55:Math.max(sea0*.25,c1(1-s.sea/130)**1.3),L={
    hum:town*(.42+.58*wake)*(1-.45*snow)*(1-.25*hi),pass:c1(near)*(1-hi*.8),wind:c1(.10+wind*.55+hi*.45+snow*.12),leaves:tree*(cold?.35:1)*c1(.12+wind)*(1-hi*.6),
    sea,folk:c1(Math.min(1,(s.folk||0)/14)*.8+folk0*.12*wake)*(1-hi*.9),rain:wet*(1-.2*hi),
    birds:tree*(cold?.45:1)*Math.max(dawn,day*.45)*(1-wet)*(1-hi*.5)*(1-snow*.6),bugs:cold||snow>0||s.month<4||s.month>9?0:tree*up(19.5,21.5,h<4?h+24:h)*(h<4.6||h>19?1:0)*(1-wet*.8)};
  if(s.below)for(const k in L)L[k]=0;else if(!out){for(const k in L)L[k]*={hum:.16,pass:.10,wind:.10,rain:.42,sea:.12,folk:0}[k]??.05;}
  L.muffle=out?1:0;return L;}
// what is underfoot: names the ground so his steps sound right. k comes from main.js (what he is standing on), snow and rain change it
export const stepKind=(k,snow,rain)=>k==='indoor'||k==='wood'||k==='carpet'||k==='metal'?k:snow>.25?'snow':k==='sand'||k==='grass'||k==='gravel'?k:rain>.25?'wet':'stone';
const STEP={stone:[['bandpass',1500,.9,.030,.20],['lowpass',190,.7,.05,.34]],wet:[['bandpass',1500,.9,.030,.17],['bandpass',3600,.6,.10,.13]],snow:[['bandpass',2100,1.6,.13,.26],['bandpass',900,1,.09,.16]],grass:[['bandpass',2900,.5,.10,.10],['lowpass',150,.7,.06,.22]],
  gravel:[['bandpass',3300,.8,.09,.24],['bandpass',1700,1.4,.12,.16]],sand:[['bandpass',1300,.5,.13,.13]],wood:[['bandpass',420,2.2,.05,.40],['bandpass',1800,.9,.018,.12]],indoor:[['bandpass',760,1.3,.04,.24],['lowpass',170,.7,.05,.24]],carpet:[['lowpass',300,.7,.07,.20]],metal:[['bandpass',1150,9,.16,.30],['bandpass',2600,6,.09,.12]]};
export class CitySound{
  constructor(){this.vol=1;this.walk=0;this.t={};this.foot=0;this.flash=0;try{const v=JSON.parse(localStorage.getItem('city-sound')||'1');if(v>=0&&v<=1)this.vol=v;}catch{}}
  set(v){this.vol=Math.max(0,Math.min(1,v));try{localStorage.setItem('city-sound',JSON.stringify(this.vol));}catch{}}
  build(c,to){const gain=(v,d)=>{const g=c.createGain();g.gain.value=v;g.connect(d);return g;},flt=(ty,f,q,d)=>{const b=c.createBiquadFilter();b.type=ty;b.frequency.value=f;b.Q.value=q;b.connect(d);return b;};this.c=c;this.out=gain(0,to);
    // two long loops of noise, one bright and one that rumbles; long enough that nobody hears them come round
    const n=c.sampleRate*7,mk=brown=>{const b=c.createBuffer(2,n,c.sampleRate);for(let k=0;k<2;k++){const d=b.getChannelData(k);let y=0;for(let i=0;i<n;i++){const w=Math.random()*2-1;if(brown){y=(y+.02*w)/1.02;d[i]=y*3.4;}else d[i]=w*.5;}const m=c.sampleRate*.25|0;for(let i=0;i<m;i++){const u=i/m;d[i]=d[i]*Math.sqrt(u)+d[n-m+i]*Math.sqrt(1-u);}}return b;};
    const bright=mk(false),deep=mk(true);this.noise=bright;this.L={};const loop=(k,buf,rate,...chain)=>{const g=gain(0,this.out);let d=g;for(const [ty,f,q] of chain.reverse())d=flt(ty,f,q,d);const s=c.createBufferSource();s.buffer=buf;s.loop=true;s.loopEnd=n/c.sampleRate-.25;s.playbackRate.value=rate;s.connect(d);s.start(0,Math.random()*5);this.L[k]={g,f:d,s};return g;};
    const slow=(p,hz_,a)=>{const o=c.createOscillator(),g=c.createGain();o.frequency.value=hz_;g.gain.value=a;o.connect(g);g.connect(p);o.start();(this.lfo=this.lfo||[]).push(o);};
    loop('hum',deep,.9,['lowpass',210,.6],['highpass',34,.7]);loop('pass',deep,1.6,['bandpass',430,.45]);loop('wind',bright,.6,['bandpass',340,.55]);slow(this.L.wind.f.frequency,.083,120);loop('leaves',bright,1,['highpass',1900,.5],['lowpass',6200,.5]);
    loop('sea',bright,.8,['lowpass',780,.4]);const sw=c.createGain();this.L.sea.g.disconnect();this.L.sea.g.connect(sw);sw.connect(this.out);sw.gain.value=.55;slow(sw.gain,.105,.30);slow(sw.gain,.067,.13);
    loop('folk',bright,.7,['bandpass',520,1.1]);const fw=c.createGain();this.L.folk.g.disconnect();this.L.folk.g.connect(fw);fw.connect(this.out);fw.gain.value=.6;for(const [f,a] of [[2.9,.16],[4.3,.14],[1.7,.12]])slow(fw.gain,f,a);
    loop('rain',bright,1.15,['highpass',900,.4],['lowpass',7800,.4]);loop('roof',deep,2.2,['bandpass',620,.6]);}
  stop(){for(const k in this.L||{})try{this.L[k].s.stop();}catch{}for(const o of this.lfo||[])try{o.stop();}catch{}if(this.out)this.out.disconnect();this.out=this.L=this.lfo=null;}
  puff(ty,f,q,len,v,at=0,pan=0){const c=this.c,t=c.currentTime+at,s=c.createBufferSource(),b=c.createBiquadFilter(),g=c.createGain(),p=c.createStereoPanner();s.buffer=this.noise;b.type=ty;b.frequency.value=f;b.Q.value=q;g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(v,t+Math.min(.004,len*.2));g.gain.exponentialRampToValueAtTime(.0004,t+len);p.pan.value=pan;s.connect(b);b.connect(g);g.connect(p);p.connect(this.out);s.start(t,Math.random()*6);s.stop(t+len+.02);}
  tone(F,len,v,at=0,pan=0,type='sine'){const c=this.c,t=c.currentTime+at,o=c.createOscillator(),g=c.createGain(),p=c.createStereoPanner();o.type=type;F.forEach((f,i)=>i?o.frequency.linearRampToValueAtTime(f,t+len*i/(F.length-1)):o.frequency.setValueAtTime(f,t));g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(v,t+len*.2);g.gain.linearRampToValueAtTime(0,t+len);p.pan.value=pan;o.connect(g);g.connect(p);p.connect(this.out);o.start(t);o.stop(t+len+.02);}
  // one footfall. fast: running is harder and brighter
  step(kind,fast,left){const j=.9+Math.random()*.2;for(const [ty,f,q,len,v] of STEP[kind]||STEP.stone){this.puff(ty,f*j,q,len,v*(fast?4.2:2.5),0,left?-.12:.12);if(kind==='stone'||kind==='wood'||kind==='indoor')this.puff(ty,f*j*1.12,q,len*.7,v*(fast?1.5:1.0),fast?.045:.085,left?-.12:.12);}}
  // small things that happen, each about as often as they would
  bird(v){const pan=Math.random()*1.6-.8,k=Math.random()*4|0,f=2300+Math.random()*2400;if(k===0)for(let i=0;i<3+Math.random()*4;i++)this.tone([f,f*1.28,f*.96],.07,.035*v,i*.115,pan);else if(k===1){this.tone([f*.8,f*.8],.28,.03*v,0,pan);this.tone([f*.64,f*.62],.42,.03*v,.36,pan);}else if(k===2)for(let i=0;i<9;i++)this.tone([f*1.1,f*.9],.035,.026*v,i*.052,pan);else for(let i=0;i<2;i++)this.tone([f*.7,f*1.05,f*.75],.19,.032*v,i*.34,pan);}
  bug(v){const pan=Math.random()*1.8-.9,f=4100+Math.random()*700;for(let i=0;i<3;i++)this.tone([f,f],.038,.017*v,i*.056,pan,'triangle');}
  far(k,v){if(k==='siren'){const pan=Math.random()*1.6-.8;for(let i=0;i<5;i++)this.tone([560,1050,560],1.7,.012*v*(1-Math.abs(i-2)/3.4),i*1.7,pan+(i-2)*.12);}else if(k==='train')for(let i=0;i<3;i++)for(const f of [277,349,415])this.tone([f,f*.995],i===1?.5:1.5,.010*v,[0,1.8,2.6][i],-.5,'triangle');
    else if(k==='dog')for(let i=0;i<3;i++){this.tone([430,300],.11,.018*v,i*.42,.6,'sawtooth');this.puff('bandpass',800,2,.1,.03*v,i*.42,.6);}else if(k==='truck'){for(let i=0;i<5;i++)this.tone([1050,1050],.42,.008*v,i*.95,.5,'square');}else if(k==='plane')this.puff('lowpass',330,.5,6.5,.20*v,0,-.3);else if(k==='ship')this.tone([98,96],2.6,.06*v,0,.4,'sawtooth');else if(k==='owl')for(const [a,l] of [[0,.2],[.34,.16],[.6,.5]])this.tone([390,380],l,.03*v,a,-.6);}
  thunder(v){this.puff('lowpass',900,.5,.5,.35*v,0,.2);for(let i=0;i<5;i++)this.puff('lowpass',130+i*25,.6,1.6+Math.random()*1.6,.95*v*(1-i*.13),.12+i*.33,Math.random()-.5);}
  // each frame. s as in hear(), plus {step: metres he walked this frame, fast, ground, flash 0-1, quiet: something of its own is playing}
  tick(dt,s){const c=ctxOf();if(!c||c.state!=='running'||!this.vol){if(this.out)this.stop();return;}if(!this.out)this.build(c,c.destination);const T=c.currentTime,L=this.now=hear(s),S=this.L,q=s.quiet?.35:1;this.out.gain.setTargetAtTime(this.vol*q,T,.4);
    const go=(k,v)=>S[k].g.gain.setTargetAtTime(v,T,.6);go('hum',L.hum*.34);S.pass.g.gain.setTargetAtTime(L.pass*.30,T,.18);go('wind',L.wind**1.6*.34);go('leaves',L.leaves*.075);go('sea',L.sea*.30);go('folk',L.folk*.15);go('rain',L.muffle?L.rain*.20:0);go('roof',L.rain*(L.muffle?.10:.55));
    // his feet: a step every stride, longer when he runs
    if(s.step>0&&s.step<1.5){this.walk+=s.step;const st=s.fast?1.35:.80;if(this.walk>=st){this.walk%=st;this.foot^=1;this.step(stepKind(s.ground,s.snow||0,s.rain||0),s.fast,this.foot);}}else this.walk=Math.min(this.walk,.6);
    const ev=(k,every,f)=>{if(this.t[k]==null)this.t[k]=every*(.3+Math.random());this.t[k]-=dt;if(this.t[k]<=0){this.t[k]=every*(.45+Math.random()*1.1);f();}};
    if(L.birds>.03)ev('bird',1.5/L.birds,()=>this.bird(.5+L.birds*.7));if(L.bugs>.03)ev('bug',.42/L.bugs,()=>this.bug(.6+L.bugs*.5));
    if(L.muffle){const [town,tree,sea]=PLACES[s.area]||[0,0,0];if(town>.4){ev('siren',95/town,()=>this.far('siren',1));ev('truck',130,()=>this.far('truck',1));}if(town>0&&town<.75)ev('train',230,()=>this.far('train',1));if(tree>.4&&town>.1)ev('dog',75,()=>this.far('dog',1));if(s.area==='airport')ev('plane',55,()=>this.far('plane',1.6));else if(town)ev('plane',260,()=>this.far('plane',.7));if(sea>.5)ev('ship',170,()=>this.far('ship',1));if(tree>.8&&s.night>.7)ev('owl',60,()=>this.far('owl',1));}
    // thunder comes after the flash, as far behind as the storm is away
    if(s.flash>.4&&this.flash<=.4&&!s.below){const d=.5+Math.random()*3.4;setTimeout(()=>{if(this.out)this.thunder((s.inside?.35:1)*(1-d/6));},d*1000);}this.flash=s.flash||0;}
}
