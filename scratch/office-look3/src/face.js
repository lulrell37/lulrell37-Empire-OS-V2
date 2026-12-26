// The moving face (owner, 2026-12-18: "when she talks does her mouth move or the smile stays?"). Bodies built by
// tools/characters/ara_hq/to_game.py carry face shapes as morph targets: smile, open, wide, round, press, blink, brows on the skin
// (and the teeth, lashes and brows that go with it), lookX / lookY on the eyes. Their built-in face is a soft closed mouth.
// One Face per person: say(text) moves the mouth along the actual words; voice(on, level) follows a real voice when something plays
// one; with neither, the mouth rests. Blinks, small eye movements and the smile run by themselves. Bodies without shapes: nothing.
const MOUTH=['open','wide','round','press'],ALL=[...MOUTH,'smile','blink','brows','lookX','lookY'];
// the look of each sound: [open, wide, round, press, seconds]
const V={a:[.85,.15,0,0,.11],e:[.42,.6,0,0,.10],i:[.32,.7,0,0,.09],o:[.55,0,.65,0,.12],u:[.22,0,.9,0,.11],y:[.2,.6,0,0,.08],w:[.12,0,.9,0,.07],
  m:[0,0,0,1,.08],b:[0,0,0,1,.065],p:[0,0,0,1,.065],f:[.06,.2,0,.55,.075],v:[.06,.2,0,.55,.075],l:[.35,.2,0,0,.06],r:[.2,0,.4,0,.065],
  s:[.07,.6,0,0,.08],z:[.07,.6,0,0,.08],c:[.12,.45,0,0,.065],t:[.16,.3,0,0,.05],d:[.18,.3,0,0,.055],n:[.16,.25,0,0,.06],h:[.35,.1,0,0,.05],
  j:[.15,.1,.5,0,.07],g:[.25,.2,0,0,.06],k:[.25,.2,0,0,.055],q:[.15,0,.7,0,.06],x:[.1,.5,0,0,.07]};
const DIGIT=['zero','one','two','three','four','five','six','seven','eight','nine'];
const REST=[0,0,0,0];
// text -> [{t, m:[open,wide,round,press]}], ending closed. Long replies stop at `max` seconds: nobody stands there reading for minutes.
export function visemes(text,max=40){
  const s=String(text||'').replace(/<[^>]*>/g,' ').replace(/https?:\S+/g,' ').replace(/[A-Z](?:\.[A-Z]){2,}\.?/g,m=>m.replace(/\./g,'')).replace(/\d/g,d=>DIGIT[+d]+' ').toLowerCase();
  const out=[];let t=0,last='';
  for(const c of s){
    if(t>max)break;
    const v=V[c];
    if(v){if(c===last&&!'aeiou'.includes(c))continue;out.push({t,m:v});t+=v[4];last=c;continue;}
    last='';
    if(/[.!?…\n]/.test(c)){if(out.length&&out[out.length-1].m!==REST){out.push({t,m:REST});t+=.34;}}
    else if(/[,;:—–]/.test(c)){if(out.length&&out[out.length-1].m!==REST){out.push({t,m:REST});t+=.17;}}
    else if(c===' ')t+=.025;
  }
  if(out.length){out.push({t,m:REST});}
  return out;
}
export class Face{
  constructor(rand=Math.random){this.R=rand;this.w={};for(const k of ALL)this.w[k]=0;this.seq=null;this.t=0;this.i=0;this.live=0;this.level=-1;this.babble=0;
    this.nextBlink=1+rand()*3;this.blinkT=-1;this.twice=false;this.gaze=[0,0];this.nextGaze=rand()*2;this.warm=0;this.emph=0;this.mood=.12;}
  say(text){const s=visemes(text);this.seq=s.length?s:null;this.t=0;this.i=0;this.warm=1.4;if(s.length)this.emph=.8;}
  hush(){this.seq=null;this.live=0;}
  // a real voice is playing (on) or over; level 0-1 = how loud it is right now, left out when nobody measures it
  voice(on,level){this.live=on?.6:0;this.level=on&&level!=null?Math.max(0,Math.min(1,+level||0)):-1;if(on)this.seq=null;}
  get talking(){return !!this.seq||this.live>0;}
  step(dt,o={}){
    dt=Math.min(.1,dt||0);const w=this.w,R=this.R;let m=REST,on=false;
    if(this.live>0){on=true;this.live-=o.hold?0:dt;this.babble-=dt;
      if(this.babble<=0){const k='aeiousmltwbn'[R()*12|0];this.bab=V[k];this.babble=V[k][4]*1.15;}
      m=this.level<0?this.bab:[this.bab[0]*(.15+1.1*this.level),this.bab[1]*Math.min(1,this.level*2),this.bab[2]*Math.min(1,this.level*2),this.bab[3]];}
    else if(this.seq){this.t+=dt;while(this.i+1<this.seq.length&&this.seq[this.i+1].t<=this.t)this.i++;m=this.seq[this.i].m;on=m!==REST;
      if(this.i===this.seq.length-1)this.seq=null;}
    const k=1-Math.exp(-dt*22);MOUTH.forEach((n,i)=>{w[n]+=((m[i]||0)*.9-w[n])*k;});
    // the smile: warm when he walks up or a reply begins, small at rest, and the words always win over it
    this.warm=Math.max(0,this.warm-dt);const busy=Math.min(1,w.open+w.round+w.press*1.2);
    const smile=Math.max(this.mood,o.near?.38:0,this.warm>0?.75:0,o.smile||0)*(this.talking?.55:1)*(1-.75*busy);
    w.smile+=(smile-w.smile)*(1-Math.exp(-dt*5));
    // blinks: shut in .07 s, open in .13 s, now and then two in a row
    if(this.blinkT>=0){this.blinkT+=dt;const b=this.blinkT;w.blink=b<.07?b/.07:b<.1?1:Math.max(0,1-(b-.1)/.13);if(b>.23){this.blinkT=-1;w.blink=0;this.nextBlink=this.twice?.08:1.8+R()*4.2;this.twice=!this.twice&&R()<.15;}}
    else if((this.nextBlink-=dt)<=0)this.blinkT=0;
    // eyes: quick small jumps; on him while they talk
    if((this.nextGaze-=dt)<=0){const a=o.near||this.talking?.22:.7;this.gaze=[(R()*2-1)*a,(R()*2-1)*a*.45];this.nextGaze=(o.near?.7:1.1)+R()*2.2;}
    const g=1-Math.exp(-dt*35);w.lookX+=(this.gaze[0]-w.lookX)*g;w.lookY+=(this.gaze[1]-w.lookY)*g;
    if(on&&R()<dt*.5)this.emph=.5+R()*.5;this.emph=Math.max(0,this.emph-dt*1.3);w.brows+=(Math.min(.6,this.emph)-w.brows)*(1-Math.exp(-dt*9));
    return w;}
}
// the meshes of one loaded body that have face shapes
export function faceMeshes(root){const out=[];root.traverse(o=>{const d=o.morphTargetDictionary;if(!d||!o.morphTargetInfluences)return;const k=ALL.filter(n=>d[n]!=null).map(n=>[n,d[n]]);if(k.length)out.push([o.morphTargetInfluences,k]);});return out.length?out:null;}
export function applyFace(meshes,w){for(const [inf,k] of meshes)for(const [n,i] of k)inf[i]=n==='blink'&&inf.lidRest?Math.max(inf.lidRest,w[n]):w[n];}
