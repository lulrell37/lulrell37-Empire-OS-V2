// Smart sharpness (owner, 2026-12-18: "Lagging like crazy", then "sure all 4"): the picture is drawn at full sharpness while he stands
// still and, while he moves, at whatever his device can keep smooth. Pure numbers, no three.js, so test-smooth.mjs can check it.
//   k = the share of full width/height the scene is drawn at (the last pass stretches it over the whole screen, edges kept by the sharpener)
//   moving: aims for 40+ pictures a second, never under MIN_MOVE; still: full sharpness unless even that falls under ~16 a second
//   (then touches would feel stuck), never under MIN_STILL. What it learns is remembered for the next visit.
// If drawing smaller doesn't make it faster, the pictures aren't what is slow: it goes back to sharp instead of blurring for nothing.
export const STEPS=[1,.9,.8,.7,.6,.5],MOVE_MS=25,STILL_MS=62,UP_MS=19,CALM=2.5;
const snap=(k,lo)=>{let b=lo;for(const s of STEPS)if(s<=k+.001&&s>=lo){b=s;break;}return b;};
export class Smooth{
  constructor({ratio=1,saved=null}={}){
    this.minMove=Math.min(1,Math.max(.5,snap(1.15/ratio,.5)));this.minStill=Math.min(1,Math.max(.7,snap(1.6/ratio,.7)));   // never coarser than the screen's own points, about
    const ok=saved&&STEPS.includes(saved.move)&&STEPS.includes(saved.still);
    this.move=Math.max(this.minMove,ok?saved.move:ratio>2?.7:ratio>1.4?.8:1);this.still=Math.max(this.minStill,ok?saved.still:1);
    this.moving=false;this.calm=0;this.k=this.still;this.reset();this.hold=0;this.trial=null;this.good=0;}
  reset(){this.n=0;this.sum=0;this.skip=3;}   // the first pictures after a change pay for the change itself
  // ms = time since the last picture, moving = he or the view is moving. Returns the new k when it changes, else 0.
  tick(ms,moving){if(!(ms>0)||ms>1000){this.reset();return 0;}   // the app was in the background
    this.calm=moving?0:this.calm+ms/1000;this.hold=Math.max(0,this.hold-ms/1000);
    const was=this.moving;this.moving=moving||(was&&this.calm<CALM);
    if(was!==this.moving){this.trial=null;this.good=0;return this.go(this.moving?this.move:this.still);}
    if(this.skip>0){this.skip--;return 0;}
    this.sum+=ms;this.n++;if(this.n<10&&this.sum<500)return 0;if(this.n<4)return 0;
    const avg=this.sum/this.n;this.n=this.sum=0;const key=this.moving?'move':'still',lo=this.moving?this.minMove:this.minStill,goal=this.moving?MOVE_MS:STILL_MS,cur=this[key];
    if(this.trial){const t=this.trial;this.trial=null;if(avg>t.ms*.94){this.hold=20;this[key]=t.k;return this.go(t.k);}}   // smaller didn't help
    if(avg>goal&&cur>lo&&!this.hold){this.good=0;this.trial={k:cur,ms:avg};const want=Math.min(STEPS[STEPS.indexOf(cur)+1]||lo,cur*Math.sqrt(goal/avg));this[key]=snap(want,lo);return this.go(this[key]);}
    if(avg<(this.moving?UP_MS:STILL_MS*.55)&&cur<1){if(++this.good>=(this.moving?10:2)){this.good=0;this[key]=STEPS[STEPS.indexOf(cur)-1];return this.go(this[key]);}}else this.good=0;
    return 0;}
  go(k){this.reset();if(k===this.k)return 0;this.k=k;return k;}
  save(){return {move:this.move,still:this.still};}
}
