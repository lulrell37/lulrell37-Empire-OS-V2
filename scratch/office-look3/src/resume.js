// Back exactly where he was (owner, 2026-12-19: "I would like if the game didn't reset after connecting multi control or switching between
// screens"). The app keeps the page alive through most of that; when Android still throws the page away (memory, a new graphics
// context), this makes the reload land on the same spot: his place is written to the device every 2 s and the moment the page is
// hidden, with the camera and whether he was at the wheel, and a lost graphics context that doesn't come back reloads by itself.
const KEY='ec.resume',FRESH=30*60e3;   // the wheel and the camera are picked up again for half an hour; the place itself always is
export const readResume=(now=Date.now())=>{try{const r=JSON.parse(localStorage.getItem(KEY)||'null');return r&&now-r.t<FRESH&&now>=r.t-5e3?r:null;}catch(e){return null;}};
export class Resume{
  constructor({life,drive,cam,P,canvas,reload}){Object.assign(this,{life,drive,cam,P,t:0});
    const away=()=>{this.snap();try{life.touch();const r=life.save(true);if(r&&r.catch)r.catch(()=>{});}catch(e){}};
    document.addEventListener('visibilitychange',()=>{if(document.hidden)away();});addEventListener('pagehide',away);
    this.lost=0;canvas.addEventListener('webglcontextlost',()=>{this.lost++;this.snap();clearTimeout(this.lt);this.lt=setTimeout(()=>{if(this.lost)(reload||(()=>location.reload()))();},4000);});
    canvas.addEventListener('webglcontextrestored',()=>{const gl=canvas.getContext('webgl2');if(gl)for(const e of ['WEBGL_multi_draw','KHR_parallel_shader_compile'])gl.getExtension(e);   // the merged buildings' and cars' shaders need it on the new context
      this.lost=0;clearTimeout(this.lt);});}
  snap(now=Date.now()){const {life,drive,cam,P}=this;try{
    if(drive.driving&&drive.car&&drive.put)drive.put(drive.owner||drive.who,{x:drive.car.x,z:drive.car.z,yaw:drive.car.yaw,area:drive.areaFor(drive.car)},false);
    localStorage.setItem(KEY,JSON.stringify({t:now,who:life.s.player,driving:!!drive.driving,pos:{...life.me.pos},cam:{yaw:cam.yaw,pitch:cam.pitch,dist:cam.dist}}));}catch(e){}}
  tick(dt){if((this.t-=dt)<=0){this.t=2;this.snap();}}
  // after the game has put him at his saved place
  back(r){if(!r||r.who!==this.life.s.player)return false;const {cam,drive,P}=this;
    for(const k of ['yaw','pitch','dist'])if(Number.isFinite(r.cam&&r.cam[k]))cam[k]=r.cam[k];
    if(r.driving&&P.mode==='city'){const c=drive.parked();if(c&&Math.hypot(c.x-P.x,c.z-P.z)<6){drive.started=true;drive.getIn(c);}}return true;}
}
