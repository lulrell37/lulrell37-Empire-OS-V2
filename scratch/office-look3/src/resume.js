// Back exactly where he was (owner, 2026-12-19: "I would like if the game didn't reset after connecting multi control or switching between
// screens"). The app keeps the page alive through most of that; when Android still throws the page away (memory, a new graphics
// context), this makes the reload land on the same spot: his place is written to the device every 2 s and the moment the page is
// hidden, with the camera and whether he was at the wheel, and a lost graphics context that doesn't come back reloads by itself.
const KEY='ec.resume',FRESH=30*60e3;   // the wheel and the camera are picked up again for half an hour; the place itself always is
export const readResume=(now=Date.now())=>{try{const r=JSON.parse(localStorage.getItem(KEY)||'null');return r&&now-r.t<FRESH&&now>=r.t-5e3?r:null;}catch(e){return null;}};
// Every restart leaves a line saying why (owner, 2026-12-24: "game just randomly had a loading screen"): 'gpu' = the graphics chip dropped the picture,
// 'killed' = the page died while he was looking at it (memory), 'away' = it was in the background. The last 30 go in the save, with where and how much was loaded.
const LIVE='ec.live';
export function lastEnd(now=Date.now()){try{const L=JSON.parse(localStorage.getItem(LIVE)||'null');localStorage.removeItem(LIVE);if(!L||now-L.t>10*60e3)return null;return {at:L.t,why:L.gpu?'gpu':L.closed?null:L.hidden?'away':'killed',area:L.area,x:L.x,z:L.z,min:L.min,mem:L.mem,down:Math.round((now-L.t)/1000)};}catch(e){return null;}}
export class Resume{
  constructor({life,drive,cam,P,canvas,reload}){Object.assign(this,{life,drive,cam,P,t:0,born:Date.now(),info:null});{const e=lastEnd();if(e&&e.why){const L=life.s.restarts=Array.isArray(life.s.restarts)?life.s.restarts:[];L.push(e);if(L.length>30)L.splice(0,L.length-30);this.last=e;}}
    addEventListener('pagehide',()=>this.alive({closed:true}));
    const away=()=>{this.snap();try{life.touch();const r=life.save(true);if(r&&r.catch)r.catch(()=>{});}catch(e){}};
    document.addEventListener('visibilitychange',()=>{if(document.hidden)away();});addEventListener('pagehide',away);
    this.lost=0;canvas.addEventListener('webglcontextlost',()=>{this.lost++;this.snap();this.alive({gpu:true});clearTimeout(this.lt);this.lt=setTimeout(()=>{if(this.lost)(reload||(()=>location.reload()))();},4000);});
    canvas.addEventListener('webglcontextrestored',()=>{const gl=canvas.getContext('webgl2');if(gl)for(const e of ['WEBGL_multi_draw','KHR_parallel_shader_compile'])gl.getExtension(e);   // the merged buildings' and cars' shaders need it on the new context
      this.lost=0;clearTimeout(this.lt);});}
  snap(now=Date.now()){const {life,drive,cam,P}=this;try{
    if(drive.driving&&drive.car&&drive.put)drive.put(drive.owner||drive.who,{x:drive.car.x,z:drive.car.z,yaw:drive.car.yaw,area:drive.areaFor(drive.car)},false);
    localStorage.setItem(KEY,JSON.stringify({t:now,who:life.s.player,driving:!!drive.driving,pos:{...life.me.pos},cam:{yaw:cam.yaw,pitch:cam.pitch,dist:cam.dist}}));}catch(e){}}
  alive(more={}){try{const i=this.info?this.info():{};localStorage.setItem(LIVE,JSON.stringify({t:Date.now(),hidden:document.hidden,min:Math.round((Date.now()-this.born)/6e4),x:Math.round(this.P.x),z:Math.round(this.P.z),...i,...more}));}catch(e){}}
  tick(dt){if((this.t-=dt)<=0){this.t=2;this.snap();this.alive();}}
  // after the game has put him at his saved place
  back(r){if(!r||r.who!==this.life.s.player)return false;const {cam,drive,P}=this;
    for(const k of ['yaw','pitch','dist'])if(Number.isFinite(r.cam&&r.cam[k]))cam[k]=r.cam[k];
    if(r.driving&&P.mode==='city'){const c=drive.parked();if(c&&Math.hypot(c.x-P.x,c.z-P.z)<6){drive.started=true;drive.getIn(c);}}return true;}
}
