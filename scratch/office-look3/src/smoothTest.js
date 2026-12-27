// "How smooth is it?" on his own device (owner, 2026-12-24: "i need everything we can do about lag done so we dont have to question if what we do works or not").
// Phone › Settings › Test how smooth it runs: the view turns once round where he stands, 12 seconds, and every picture is timed. The result is kept in the save with the
// build it was measured on, so the same spot can be tested after a change and the two set side by side. Pure sums here (test-smooth-test.mjs); main.js turns the view.
// where a picture's time goes: game = its own work, send = putting the picture together and handing it to the graphics chip, and what is left of the picture is the chip drawing it (2026-12-27, "way too laggy")
export function parts(W,ms){if(!W||!W.length)return {};const m=k=>W.reduce((a,w)=>a+w[k],0)/W.length,game=m(0),send=m(1),avg=ms.reduce((a,b)=>a+b,0)/Math.max(1,ms.length),chip=Math.max(0,avg-game-send);
  return {game:+game.toFixed(1),send:+send.toFixed(1),chipMs:+chip.toFixed(1),draws:Math.round(m(2)),tris:Math.round(m(3)),slowest:avg<18?'':game>=send&&game>=chip?'game':send>=chip?'send':'chip'};}
export const why=r=>r.game==null?'':`Game ${r.game} ms, sending ${r.send} ms, graphics chip ${r.chipMs} ms; ${r.draws} draws, ${(r.tris/1e6).toFixed(1)}M triangles, ${r.px||''} at ${r.sharp}. ${r.chip||''}`;
export const SECONDS=12,KEEP=20;
export function sums(ms){const L=ms.filter(x=>x>0&&x<5000);if(L.length<5)return null;const s=[...L].sort((a,b)=>a-b),tot=L.reduce((a,b)=>a+b,0),n=Math.max(1,Math.round(L.length*.05)),slow=s.slice(-n).reduce((a,b)=>a+b,0)/n;
  return {fps:Math.round(1000*L.length/tot),low:Math.round(1000/slow),freeze:Math.round(s[s.length-1]),hitches:L.filter(x=>x>100).length,n:L.length};}
export const word=r=>r.fps>=50&&r.low>=30?'Smooth':r.fps>=30&&r.low>=18?'Good, with small dips':r.fps>=20?'Choppy':'Laggy';
export function line(r){return `${r.fps} pictures a second, ${r.low} in the slowest moments, longest freeze ${(r.freeze/1000).toFixed(2)} s`;}
// against the last test at the same place on another build (else the same build)
export function against(r,list){const L=list.filter(o=>o!==r&&o.place===r.place),o=[...L].reverse().find(o=>o.build!==r.build)||L[L.length-1];if(!o)return '';const d=r.fps-o.fps;return `Last time here${o.build!==r.build?' (an earlier version)':''}: ${o.fps} a second, ${o.low} at the slowest. ${Math.abs(d)<=2?'About the same.':d>0?`${d} faster now.`:`${-d} slower now.`}`;}
export class SmoothTest{
  constructor({save,info,say}){Object.assign(this,{save,info,say,on:false});}
  start(cam,place){if(this.on)return false;this.on=true;this.t=0;this.ms=[];this.w=[];this.y0=cam.yaw;this.cam=cam;this.place=place;return true;}
  work(game,send,draws,tris){if(this.on&&this.t>.5)this.w.push([game,send,draws,tris]);}
  // once a picture, with how long the last one took; the first half second is thrown away (the phone closing)
  tick(ms){if(!this.on)return;this.t+=ms/1000;const u=this.t-.5;if(u>0){this.ms.push(ms);this.cam.yaw=this.y0+Math.min(1,u/SECONDS)*2*Math.PI;}if(u>=SECONDS)this.end();}
  end(){this.on=false;this.cam.yaw=this.y0;const s=sums(this.ms);if(!s)return this.say('The test could not run. Try it again.',null);const r={at:Date.now(),place:this.place,...s,...parts(this.w,this.ms),...this.info()},L=this.save();L.push(r);if(L.length>KEEP)L.splice(0,L.length-KEEP);this.last=r;this.say(`${word(r)}: ${line(r)}. ${against(r,L)}`.trim(),r);}
}
